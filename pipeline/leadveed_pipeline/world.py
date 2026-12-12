"""Rest-of-world leads as compact Parquet files, searched directly by the API.

The main markets (LEADVEED_COUNTRIES) live in Postgres and Typesense. Every other
country goes through the same merge and quality scoring, then is written to

    <data_dir>/world/leads/country=XX/*.parquet

sorted by city and quality so DuckDB can skip most of a file for a city search.
The whole world outside the main markets is roughly 50M leads in ~10-15 GB, which
fits the free server's disk; Postgres would need ~70 GB more for the same rows.

The API reads these files with DuckDB and copies only the rows people actually
look at into Postgres, so unlocks, exports, lead pages and audits work unchanged.
"""
from __future__ import annotations

import logging
import os
import shutil
from pathlib import Path

import duckdb

from . import alltheplaces, merge, overture

log = logging.getLogger(__name__)

# Raw Overture rows per merge batch. Big countries (Brazil, Germany) get a batch of
# their own; small ones are grouped so the merge runs a few dozen times, not 200.
BATCH_ROWS = 3_000_000

OUT_COLUMNS = """
  id, name, name_norm, category, category_label, category_group, categories, brand, street, city, region,
  postcode, country, lat, lon, phones, websites, emails, socials, domain, opening_hours, operating_status,
  to_json([x FOR x IN [
    CASE WHEN ov_id IS NOT NULL THEN {'dataset': 'overture', 'id': ov_id, 'confidence': round(confidence, 3)}::JSON END,
    CASE WHEN atp_id IS NOT NULL THEN {'dataset': 'alltheplaces', 'spider': spider, 'ref': ref}::JSON END
  ] IF x IS NOT NULL])::VARCHAR AS sources,
  source_count, round(confidence, 3)::REAL AS confidence, quality_score, to_json(quality)::VARCHAR AS quality,
  pkeys AS phone_keys
"""


def world_dir(data_dir: Path) -> Path:
    return data_dir / "world"


def leads_dir(data_dir: Path) -> Path:
    """Where the API looks (LEADVEED_WORLD_DIR)."""
    return world_dir(data_dir) / "leads"


def _q(path: Path | str) -> str:
    return "'" + str(path).replace("'", "''") + "'"


def partition_raw(raw_file: Path, out_dir: Path, memory_limit: str) -> dict[str, int]:
    """Split the raw Overture download into one folder per country. Returns rows per country."""
    if out_dir.exists():
        shutil.rmtree(out_dir)
    con = duckdb.connect()
    con.execute(f"SET memory_limit = '{memory_limit}'")
    con.execute(f"SET threads = {int(os.environ.get('DUCKDB_THREADS', '1'))}")  # 2 cores; leave one for the site
    con.execute("SET preserve_insertion_order = false")
    con.execute(f"SET temp_directory = {_q(out_dir.parent / 'duckdb_tmp')}")
    # ~200 country folders: by default DuckDB keeps 100 files open, each buffering a 122k-row group of
    # wide nested rows, which ran out of a 3 GB limit. Fewer open files and small row groups keep it flat.
    for setting in ("SET partitioned_write_max_open_files = 16", "SET partitioned_write_flush_threshold = 50000"):
        try:
            con.execute(setting)
        except duckdb.Error:  # older DuckDB without the setting
            pass
    con.execute(f"""
      COPY (SELECT *, upper(addresses[1].country) AS cc FROM read_parquet({_q(raw_file)})
            WHERE addresses[1].country IS NOT NULL AND regexp_matches(upper(addresses[1].country), '^[A-Z]{{2}}$'))
      TO {_q(out_dir)} (FORMAT parquet, PARTITION_BY (cc), COMPRESSION zstd, ROW_GROUP_SIZE 20000)
    """)
    counts = dict(con.execute(f"""
      SELECT cc, count(*) FROM read_parquet({_q(str(out_dir) + '/*/*.parquet')}, hive_partitioning = true) GROUP BY 1
    """).fetchall())
    con.close()
    return counts


def batches(counts: dict[str, int], limit: int = BATCH_ROWS) -> list[list[str]]:
    """Group countries into merge batches of about `limit` rows, biggest first."""
    out: list[list[str]] = []
    cur: list[str] = []
    n = 0
    for cc, rows in sorted(counts.items(), key=lambda kv: (-kv[1], kv[0])):
        if cur and n + rows > limit:
            out.append(cur)
            cur, n = [], 0
        cur.append(cc)
        n += rows
    if cur:
        out.append(cur)
    return out


def load_suppressions(con: duckdb.DuckDBPyConnection, dsn: str | None) -> None:
    """Removal requests from Postgres, so removed businesses never reach the world files."""
    con.execute("CREATE OR REPLACE TABLE sup (place_id VARCHAR, phone_key VARCHAR, domain VARCHAR)")
    if not dsn:
        return
    import psycopg
    with psycopg.connect(dsn) as pg:
        rows = pg.execute("SELECT place_id, phone_key, domain FROM suppressions").fetchall()
    if rows:
        con.executemany("INSERT INTO sup VALUES (?, ?, ?)", rows)


def write_batch(con: duckdb.DuckDBPyConnection, out_dir: Path, release: str, n: int) -> None:
    """Write the merged `leads` table of one batch into the per-country folders."""
    con.execute("""
      DELETE FROM leads WHERE id IN (SELECT place_id FROM sup WHERE place_id IS NOT NULL)
         OR domain IN (SELECT domain FROM sup WHERE domain IS NOT NULL)
         OR list_has_any(pkeys, (SELECT coalesce(list(phone_key), []) FROM sup WHERE phone_key IS NOT NULL))
    """)
    # sorted files let DuckDB skip row groups on city searches
    con.execute("SET preserve_insertion_order = true")
    con.execute(f"""
      COPY (
        SELECT {OUT_COLUMNS}, {_q(release)} AS release
        FROM leads WHERE country IS NOT NULL
        ORDER BY country, lower(city) NULLS LAST, quality_score DESC
      ) TO {_q(out_dir)} (FORMAT parquet, PARTITION_BY (country), COMPRESSION zstd, ROW_GROUP_SIZE 50000,
                          FILENAME_PATTERN 'b{n}_{{i}}', OVERWRITE_OR_IGNORE true)
    """)
    con.execute("SET preserve_insertion_order = false")


def batch_stats(con: duckdb.DuckDBPyConnection) -> tuple[list, list, list]:
    countries = con.execute("""
      SELECT country, count(*), count(*) FILTER (WHERE len(websites) > 0), count(*) FILTER (WHERE len(phones) > 0),
             count(*) FILTER (WHERE len(emails) > 0), avg(quality_score)
      FROM leads WHERE country IS NOT NULL GROUP BY 1""").fetchall()
    cities = con.execute("""
      SELECT country, city, count(*) FROM leads WHERE city IS NOT NULL AND country IS NOT NULL
      GROUP BY 1, 2 HAVING count(*) >= 3""").fetchall()
    cats = con.execute("""
      SELECT country, c, count(*) FROM (SELECT country, unnest(categories) AS c FROM leads WHERE country IS NOT NULL)
      GROUP BY 1, 2""").fetchall()
    return countries, cities, cats


def save_stats(dsn: str, main: list[str], countries: list, cities: list, cats: list) -> None:
    """Replace the summary rows of every non-main country (country picker, autocomplete, counters)."""
    import psycopg
    with psycopg.connect(dsn) as pg, pg.cursor() as cur:
        for t in ("country_stats", "city_stats", "category_stats"):
            cur.execute(f"DELETE FROM {t} WHERE NOT (country::text = ANY(%s))", (main,))
        with cur.copy("COPY country_stats (country, n, with_website, with_phone, with_email, avg_quality) FROM STDIN") as cp:
            for r in countries:
                cp.write_row(r)
        with cur.copy("COPY city_stats (country, city, n) FROM STDIN") as cp:
            for r in cities:
                cp.write_row(r)
        with cur.copy("COPY category_stats (country, category, n) FROM STDIN") as cp:
            for r in cats:
                cp.write_row(r)
        pg.commit()


def build(data_dir: Path, release: str, main: list[str], *, raw_file: Path | None = None,
          atp_file: Path | None = None, dsn: str | None = None, memory_limit: str = "4GB",
          min_confidence: float = 0.3, keep_raw: bool = False) -> dict:
    """Download (unless raw_file is given), merge and write the rest-of-world files."""
    wd = world_dir(data_dir)
    wd.mkdir(parents=True, exist_ok=True)
    if raw_file is None:
        raw_file = wd / f"raw-{release}.parquet"
        if raw_file.exists():
            log.info("world: reusing %s from an earlier, interrupted run", raw_file)
        else:
            overture.download(release, raw_file, exclude=main)

    parts = wd / "raw_by_country"
    counts = partition_raw(raw_file, parts, memory_limit)
    for cc in main:
        counts.pop(cc, None)
    groups = batches(counts)
    log.info("world: %s countries, %s raw rows, %s merge batches", len(counts), f"{sum(counts.values()):,}", len(groups))

    staging = wd / "leads.new"
    if staging.exists():
        shutil.rmtree(staging)
    staging.mkdir(parents=True)
    all_countries: list = []
    all_cities: list = []
    all_cats: list = []
    total = 0
    db = wd / "work.duckdb"
    for n, group in enumerate(groups):
        db.unlink(missing_ok=True)
        con = merge.connect(db, memory_limit=memory_limit)
        files = [p for cc in group for p in sorted((parts / f"cc={cc}").glob("*.parquet"))]
        # the per-country folders carry an extra cc column; the merge ignores it
        merge.run(con, files, atp_file, group, min_confidence)
        load_suppressions(con, dsn)
        write_batch(con, staging, release, n)
        c, ci, ca = batch_stats(con)
        all_countries += c
        all_cities += ci
        all_cats += ca
        total += sum(r[1] for r in c)
        con.close()
        log.info("world: batch %s/%s (%s) done, %s leads so far", n + 1, len(groups), ",".join(group[:6]), f"{total:,}")
    db.unlink(missing_ok=True)
    shutil.rmtree(wd / "duckdb_tmp", ignore_errors=True)

    # Swap in the new files. The API opens files per query, so searches see either the old or the new set.
    live = leads_dir(data_dir)
    old = wd / "leads.old"
    shutil.rmtree(old, ignore_errors=True)
    if live.exists():
        live.rename(old)
    staging.rename(live)
    shutil.rmtree(old, ignore_errors=True)
    shutil.rmtree(parts, ignore_errors=True)
    if not keep_raw:
        raw_file.unlink(missing_ok=True)

    if dsn:
        save_stats(dsn, main, all_countries, all_cities, all_cats)
    size = sum(p.stat().st_size for p in live.rglob("*.parquet"))
    stats = {"countries": len(all_countries), "leads": total, "bytes": size}
    log.info("world: %s", stats)
    return stats


def atp_world_file(data_dir: Path) -> tuple[str | None, Path | None]:
    """All The Places for every country (the main import keeps only its own countries)."""
    try:
        run = alltheplaces.latest_run()
        run_id = run.get("run_id") or Path(run["output_url"]).parent.name
        zip_path = alltheplaces._download(run["output_url"], data_dir / "alltheplaces" / f"{run_id}.zip")
        out = data_dir / "alltheplaces" / f"{run_id}-world.parquet"
        if not out.exists():
            alltheplaces.flatten_zip(zip_path, out, None)
        return run_id, out
    except Exception as e:  # a bonus source; Overture alone still gives a good file
        log.error("world: All The Places failed, continuing with Overture only: %s", e)
        return None, None


def default_memory() -> str:
    return os.environ.get("DUCKDB_MEMORY_LIMIT", "1GB")
