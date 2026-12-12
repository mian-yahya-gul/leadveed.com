"""Load the merged CSV into Postgres while the site stays up.

Upserts by LeadVeed id so a lead keeps its id, first_seen date, PageSpeed score
and everyone's unlocks across monthly releases. Suppressed records (removal
requests) are dropped before they reach the table. Leads missing from two
releases in a row are deleted.

The table is live: searches read it the whole time. So after the first load every
step runs in small committed batches with rests between them (see throttle.py), no
index is ever dropped, and progress is saved so a stopped load resumes where it was.
"""
from __future__ import annotations

import json
import logging
import time
from pathlib import Path

import psycopg

from .throttle import Pacer

log = logging.getLogger(__name__)

COLUMNS = ("id, name, name_norm, category, category_label, category_group, categories, brand, street, city, region, "
           "postcode, country, lat, lon, phones, websites, emails, socials, domain, opening_hours, "
           "operating_status, sources, source_count, quality_score, quality, phone_keys, release")

STAGING = """
DROP TABLE IF EXISTS places_staging;
CREATE UNLOGGED TABLE places_staging (
  id text, name text, name_norm text, category text, category_label text, category_group text, categories text[], brand text,
  street text, city text, region text, postcode text, country text, lat double precision, lon double precision,
  phones text[], websites text[], emails text[], socials text[], domain text, opening_hours text,
  operating_status text, sources jsonb, source_count smallint, quality_score smallint, quality jsonb,
  phone_keys text[], release text,
  n bigint GENERATED ALWAYS AS IDENTITY  -- batch position
);
"""

# Small summary tables behind autocomplete and the landing-page counters,
# so those never scan the whole places table.
# Only the countries this import covers are refreshed: the rest-of-world build (world.py)
# keeps its own rows in these tables.
REFRESH_STATS = """
DELETE FROM country_stats WHERE {scope};
DELETE FROM city_stats WHERE {scope};
DELETE FROM category_stats WHERE {scope};
INSERT INTO country_stats (country, n, with_website, with_phone, with_email, avg_quality)
  SELECT country, count(*), count(*) FILTER (WHERE cardinality(websites) > 0),
         count(*) FILTER (WHERE cardinality(phones) > 0), count(*) FILTER (WHERE cardinality(emails) > 0),
         avg(quality_score)
  FROM places WHERE country IS NOT NULL AND {scope} GROUP BY 1;
INSERT INTO city_stats (country, city, n)
  SELECT country, city, count(*) FROM places WHERE city IS NOT NULL AND country IS NOT NULL AND {scope}
  GROUP BY 1, 2 HAVING count(*) >= 3;
INSERT INTO category_stats (country, category, n)
  SELECT country, c, count(*) FROM places, unnest(categories) c WHERE country IS NOT NULL AND {scope} GROUP BY 1, 2;
"""


def _scope(countries: list[str] | None) -> tuple[str, tuple]:
    """SQL condition (and its parameters) for the countries an import owns; None = all."""
    if not countries:
        return "TRUE", ()
    return "country::text = ANY(%s)", ([c.upper() for c in countries],)


UPSERT = """
INSERT INTO places AS p (id, name, name_norm, category, category_label, category_group, categories, brand, street, city,
  region, postcode, country, lat, lon, phones, websites, emails, socials, domain, opening_hours,
  operating_status, sources, source_count, quality_score, quality, release, first_seen, last_seen, updated_at)
SELECT id, name, name_norm, category, category_label, category_group, categories, brand, street, city, region, postcode,
  country, lat, lon, phones, websites, emails, socials, domain, opening_hours, operating_status, sources,
  source_count, quality_score, quality, release, current_date, current_date, now()
FROM places_staging
WHERE n > %s AND n <= %s
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name, name_norm = EXCLUDED.name_norm, category = EXCLUDED.category,
  category_label = EXCLUDED.category_label, category_group = EXCLUDED.category_group,
  categories = EXCLUDED.categories, brand = EXCLUDED.brand,
  street = EXCLUDED.street, city = EXCLUDED.city, region = EXCLUDED.region, postcode = EXCLUDED.postcode,
  country = EXCLUDED.country, lat = EXCLUDED.lat, lon = EXCLUDED.lon, phones = EXCLUDED.phones,
  websites = EXCLUDED.websites, emails = EXCLUDED.emails, socials = EXCLUDED.socials,
  -- a new domain means the old PageSpeed score is about a different site
  pagespeed_checked_at = CASE WHEN p.domain IS DISTINCT FROM EXCLUDED.domain THEN NULL ELSE p.pagespeed_checked_at END,
  domain = EXCLUDED.domain, opening_hours = EXCLUDED.opening_hours,
  operating_status = EXCLUDED.operating_status, sources = EXCLUDED.sources,
  source_count = EXCLUDED.source_count, quality_score = EXCLUDED.quality_score, quality = EXCLUDED.quality,
  release = EXCLUDED.release, last_seen = current_date, missed_releases = 0, updated_at = now()
WHERE {changed}
RETURNING p.id, (p.xmax = 0) AS inserted
"""

# The columns that make a lead different. A refresh rewrites only rows where one of them changed:
# rewriting all 27M rows leaves a dead copy of each, ~60 GB more on a 200 GB disk.
CONTENT = ("name, name_norm, category, category_label, category_group, categories, brand, street, city, region, "
           "postcode, country, lat, lon, phones, websites, emails, socials, domain, opening_hours, operating_status, "
           "sources, source_count, quality_score, quality, missed_releases").split(", ")


def _changed(a: str, b: str) -> str:
    """SQL that is true when row `a` differs from row `b` in any content column (missed_releases: 0 for staging)."""
    left = ", ".join(f"{a}.{c}" for c in CONTENT)
    right = ", ".join("0" if c == "missed_releases" else f"{b}.{c}" for c in CONTENT)
    return f"({left}) IS DISTINCT FROM ({right})"


UPSERT = UPSERT.format(changed=_changed("p", "EXCLUDED"))


def _drop_indexes(cur) -> list[tuple[str, str]]:
    """Drop the secondary indexes of `places` (not the primary key); return (name, CREATE statement)."""
    cur.execute("""
      SELECT i.indexname, i.indexdef FROM pg_indexes i
      JOIN pg_class c ON c.relname = i.indexname
      JOIN pg_index x ON x.indexrelid = c.oid
      WHERE i.schemaname = current_schema() AND i.tablename = 'places' AND NOT x.indisprimary""")
    indexes = cur.fetchall()
    for name, _ in indexes:
        cur.execute(f'DROP INDEX "{name}"')
    return indexes


BATCH = 50_000          # rows per committed upsert batch
PRUNE_BATCH = 50_000    # existing rows checked per batch for "missing from this release"
COPY_PACE_BYTES = 64 << 20


class Progress:
    """What a load has finished, kept next to the CSV so a stopped load resumes instead of starting over.

    It also records the ids the load wrote and removed, for the incremental search-index refresh.
    """

    def __init__(self, csv_path: Path, release: str):
        self.path = csv_path.with_name(csv_path.stem + ".progress.json")
        self.ids_path = csv_path.with_name(csv_path.stem + ".written-ids.txt")
        self.gone_path = csv_path.with_name(csv_path.stem + ".removed-ids.txt")
        st = json.loads(self.path.read_text()) if self.path.exists() else {}
        if st.get("release") != release:
            st = {"release": release}
            self.ids_path.unlink(missing_ok=True)
            self.gone_path.unlink(missing_ok=True)
        self.st = st

    def get(self, key, default=None):
        return self.st.get(key, default)

    def set(self, **kw) -> None:
        self.st.update(kw)
        self.path.write_text(json.dumps(self.st, default=str))

    def add_ids(self, ids, gone: bool = False) -> None:
        if ids:
            with open(self.gone_path if gone else self.ids_path, "a") as f:
                f.write("".join(f"{i}\n" for i in ids))

    def reset(self, **kw) -> None:
        self.st = {"release": self.st["release"], "merged": self.st.get("merged", False)}
        self.ids_path.unlink(missing_ok=True)
        self.gone_path.unlink(missing_ok=True)
        self.set(**kw)

    def clear(self) -> None:
        for p in (self.path, self.ids_path, self.gone_path):
            p.unlink(missing_ok=True)


def _session(conn) -> None:
    # The leadveed role has a 60 s statement timeout so a slow disk can't pile up site queries.
    # Import statements are batched to finish well inside that, but COPY and index builds may not.
    conn.execute("SET statement_timeout = 0")
    # Never queue behind (and in front of) site queries for a lock: fail and retry instead.
    conn.execute("SET lock_timeout = '5s'")
    conn.execute("SET work_mem = '64MB'")
    conn.execute("SET application_name = 'leadveed-import'")


def _retry(fn, tries: int = 5):
    """Run fn(); retry on lock timeouts and serialization failures."""
    for attempt in range(tries):
        try:
            return fn()
        except (psycopg.errors.LockNotAvailable, psycopg.errors.SerializationFailure,
                psycopg.errors.DeadlockDetected) as e:
            if attempt == tries - 1:
                raise
            log.warning("load: %s, retrying", type(e).__name__)
            time.sleep(10 * (attempt + 1))


def _stage(conn, csv_path: Path, pacer: Pacer) -> int:
    conn.execute(STAGING)
    sent = 0
    with conn.cursor() as cur, open(csv_path, "rb") as f, \
            cur.copy(f"COPY places_staging ({COLUMNS}) FROM STDIN WITH (FORMAT csv, HEADER true)") as cp:
        while chunk := f.read(8 << 20):
            # Postgres text cannot hold NUL bytes; a few source records contain them.
            cp.write(chunk.replace(b"\x00", b""))
            sent += len(chunk)
            if sent >= COPY_PACE_BYTES:  # staging is a table of its own, so resting mid-COPY blocks nobody
                pacer.pace()
                sent = 0
    conn.execute("""
      DELETE FROM places_staging s USING suppressions x
      WHERE s.id = x.place_id
         OR (x.domain IS NOT NULL AND s.domain = x.domain)
         OR (x.phone_key IS NOT NULL AND x.phone_key = ANY (s.phone_keys))
    """)
    conn.execute("CREATE UNIQUE INDEX places_staging_id ON places_staging (id)")
    conn.execute("CREATE INDEX places_staging_n ON places_staging (n)")
    conn.execute("ANALYZE places_staging")
    return conn.execute("SELECT count(*) FROM places_staging").fetchone()[0]


def _first_load(conn) -> dict:
    """Empty table (a brand-new server): one pass without secondary indexes, then build them once."""
    with conn.transaction():
        indexes = _drop_indexes(conn.cursor())
        rows = conn.execute(UPSERT, (0, 2**62)).fetchall()
        conn.execute("SET LOCAL maintenance_work_mem = '1GB'")
        for name, ddl in indexes:
            log.info("load: building index %s", name)
            conn.execute(ddl)
    return {"new": len(rows), "updated": 0}


def _upsert_batches(conn, prog: Progress, pacer: Pacer, batch: int) -> tuple[int, int]:
    top = conn.execute("SELECT coalesce(max(n), 0) FROM places_staging").fetchone()[0]
    new, updated = prog.get("new", 0), prog.get("updated", 0)
    lo = prog.get("upserted_to", 0)
    while lo < top:
        hi = lo + batch

        def step():
            with conn.transaction():
                return conn.execute(UPSERT, (lo, hi)).fetchall()
        rows = _retry(step)
        n_new = sum(1 for _, ins in rows if ins)
        new, updated = new + n_new, updated + len(rows) - n_new
        prog.add_ids(r[0] for r in rows)
        prog.set(upserted_to=hi, new=new, updated=updated)
        if hi // batch % 20 == 0:
            log.info("load: upserted %s/%s staged rows (%s new, %s changed)", f"{min(hi, top):,}", f"{top:,}",
                     f"{new:,}", f"{updated:,}")
        lo = hi
        pacer.pace()
    return new, updated


def _prune_missing(conn, scope: str, scope_args: tuple, prog: Progress, pacer: Pacer, batch: int) -> int:
    """Count a missed release for leads this import didn't have; delete those missed twice."""
    after = prog.get("pruned_after", "")
    pruned = prog.get("pruned", 0)
    while after is not None:
        ids = [r[0] for r in conn.execute(
            f"SELECT id FROM places WHERE id > %s AND {scope} ORDER BY id LIMIT %s",
            (after, *scope_args, batch)).fetchall()]
        if not ids:
            break

        def step():
            with conn.transaction():
                conn.execute("""UPDATE places p SET missed_releases = missed_releases + 1
                                WHERE p.id = ANY(%s) AND NOT EXISTS (SELECT 1 FROM places_staging s WHERE s.id = p.id)""",
                             (ids,))
                return [r[0] for r in conn.execute(
                    "DELETE FROM places WHERE id = ANY(%s) AND missed_releases >= 2 RETURNING id", (ids,)).fetchall()]
        gone = _retry(step)
        prog.add_ids(gone, gone=True)
        pruned += len(gone)
        after = ids[-1] if len(ids) == batch else None
        prog.set(pruned_after=after, pruned=pruned)
        pacer.pace()
    prog.set(pruned_after=None, pruned=pruned)
    return pruned


def _drop_duplicates(conn, dups: Path, prog: Progress, pacer: Pacer) -> int:
    """Duplicates folded into another lead go straight away."""
    if not dups.exists() or prog.get("dups_done"):
        return prog.get("dups", 0)
    with open(dups) as f:
        ids = [ln.strip() for i, ln in enumerate(f) if i and ln.strip()]
    removed = 0
    for i in range(0, len(ids), 20_000):
        chunk = ids[i:i + 20_000]

        def step():
            with conn.transaction():
                return [r[0] for r in conn.execute(
                    """DELETE FROM places p WHERE p.id = ANY(%s)
                       AND NOT EXISTS (SELECT 1 FROM places_staging s WHERE s.id = p.id) RETURNING p.id""",
                    (chunk,)).fetchall()]
        gone = _retry(step)
        prog.add_ids(gone, gone=True)
        removed += len(gone)
        pacer.pace()
    prog.set(dups_done=True, dups=removed)
    return removed


def refresh_stats(conn, countries: list[str] | None, pacer: Pacer | None = None) -> None:
    """Rebuild the summary tables one at a time, each swapped in a single transaction."""
    scope, scope_args = _scope(countries)
    stmts = [s.strip() for s in REFRESH_STATS.format(scope=scope).split(";") if s.strip()]
    deletes, inserts = stmts[:3], stmts[3:]
    for d, i in zip(deletes, inserts):
        with conn.transaction():
            conn.execute(d, scope_args or None)
            conn.execute(i, scope_args or None)
        if pacer:
            pacer.pace()


def load_csv(dsn: str, csv_path: Path, release: str, countries: list[str] | None = None,
             pacer: Pacer | None = None, batch: int = BATCH) -> dict:
    pacer = pacer or Pacer()
    scope, scope_args = _scope(countries)
    prog = Progress(csv_path, release)
    with psycopg.connect(dsn, autocommit=True) as conn:
        _session(conn)
        import_id = prog.get("import_id")
        if not import_id:
            import_id = conn.execute("INSERT INTO imports (source, release) VALUES ('merged', %s) RETURNING id",
                                     (release,)).fetchone()[0]
            prog.set(import_id=import_id)
        staged = conn.execute("SELECT to_regclass('places_staging') IS NOT NULL").fetchone()[0] and \
            conn.execute("SELECT EXISTS (SELECT 1 FROM places_staging)").fetchone()[0]
        if not (prog.get("staged") and staged):
            # an unlogged table is emptied by a crash; start this load over from the CSV
            prog.reset(import_id=import_id)
            log.info("load: staging %s", csv_path)
            prog.set(rows_in=_stage(conn, csv_path, pacer), staged=True)
            pacer.pace()
        else:
            log.info("load: resuming %s (upserted to row %s)", release, f"{prog.get('upserted_to', 0):,}")
        rows_in = prog.get("rows_in")
        first = not conn.execute("SELECT EXISTS (SELECT 1 FROM places)").fetchone()[0]
        if first and not prog.get("upserted_to"):
            r = _first_load(conn)
            new, updated, pruned = r["new"], 0, 0
            prog.set(upserted_to=2**62, new=new, updated=0, pruned_after=None, first_load=True)
        else:
            new, updated = _upsert_batches(conn, prog, pacer, batch)
            pruned = 0 if prog.get("first_load") else _prune_missing(conn, scope, scope_args, prog, pacer, PRUNE_BATCH)
        pruned += _drop_duplicates(conn, csv_path.with_name(csv_path.stem + "-duplicates.csv"), prog, pacer)
        conn.execute("DROP TABLE IF EXISTS places_staging")
        conn.execute("""UPDATE imports SET finished_at = now(), status = 'done', rows_in = %s, rows_new = %s,
                        rows_updated = %s, notes = %s WHERE id = %s""",
                     (rows_in, new, updated, f"pruned={pruned}", import_id))
        conn.execute("ANALYZE places")
        refresh_stats(conn, countries, pacer)
    prog.set(done=True)
    stats = {"rows_in": rows_in, "new": new, "updated": updated, "pruned": pruned,
             "written_ids": str(prog.ids_path), "removed_ids": str(prog.gone_path)}
    log.info("load: %s", stats)
    return stats
