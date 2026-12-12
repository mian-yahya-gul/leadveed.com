"""Loader index handling. The database test needs TEST_DATABASE_URL (a Postgres with db/schema.sql)."""
import os

import pytest

from leadveed_pipeline import load
from leadveed_pipeline.throttle import Pacer

FAST = dict(duty=1.0, pressure=lambda: None)


@pytest.mark.skipif(not os.environ.get("TEST_DATABASE_URL"), reason="needs TEST_DATABASE_URL")
def test_drop_indexes_returns_recreatable_statements():
    import psycopg
    with psycopg.connect(os.environ["TEST_DATABASE_URL"]) as conn, conn.cursor() as cur:
        cur.execute("SELECT count(*) FROM pg_indexes WHERE tablename = 'places'")
        before = cur.fetchone()[0]
        dropped = load._drop_indexes(cur)
        assert dropped and all(ddl.startswith("CREATE") for _, ddl in dropped)
        cur.execute("SELECT count(*) FROM pg_indexes WHERE tablename = 'places'")
        assert cur.fetchone()[0] == 1                 # only the primary key is left
        for _, ddl in dropped:
            cur.execute(ddl)
        cur.execute("SELECT count(*) FROM pg_indexes WHERE tablename = 'places'")
        assert cur.fetchone()[0] == before
        conn.rollback()


@pytest.mark.skipif(not os.environ.get("TEST_DATABASE_URL"), reason="needs TEST_DATABASE_URL")
def test_refresh_rewrites_only_changed_rows(tmp_path):
    import csv

    import psycopg
    dsn = os.environ["TEST_DATABASE_URL"]
    cols = load.COLUMNS.split(", ")

    def write(rows):
        path = tmp_path / "leads-t.csv"
        with open(path, "w", newline="") as f:
            w = csv.writer(f)
            w.writerow(cols)
            for r in rows:
                w.writerow([r.get(c, "") for c in cols])
        return path

    base = {"name_norm": "x", "category": "dentist", "categories": "{dentist}", "city": "Funafuti", "country": "TV",
            "lat": "-8.52", "lon": "179.19", "phones": "{}", "websites": "{}", "emails": "{}", "socials": "{}",
            "phone_keys": "{}", "sources": "[]", "source_count": "1", "quality_score": "50", "quality": "{}",
            "release": "t1"}
    rows = [dict(base, id="tv-test-1", name="One"), dict(base, id="tv-test-2", name="Two")]
    try:
        assert load.load_csv(dsn, write(rows), "t1", ["TV"], pacer=Pacer(**FAST), batch=1)["new"] == 2
        assert load.load_csv(dsn, write(rows), "t1", ["TV"], pacer=Pacer(**FAST), batch=1)["updated"] == 0   # nothing changed, nothing rewritten
        rows[1]["name"] = "Two Dental"
        assert load.load_csv(dsn, write(rows), "t1", ["TV"], pacer=Pacer(**FAST), batch=1)["updated"] == 1
        with psycopg.connect(dsn) as conn:
            assert conn.execute("SELECT name FROM places WHERE id = 'tv-test-2'").fetchone()[0] == "Two Dental"
    finally:
        with psycopg.connect(dsn) as conn:
            conn.execute("DELETE FROM places WHERE country::text = 'TV'")


@pytest.mark.skipif(not os.environ.get("TEST_DATABASE_URL"), reason="needs TEST_DATABASE_URL")
def test_batched_load_prunes_resumes_and_lists_ids(tmp_path):
    import csv

    import psycopg
    dsn = os.environ["TEST_DATABASE_URL"]
    cols = load.COLUMNS.split(", ")
    base = {"name_norm": "x", "category": "dentist", "categories": "{dentist}", "city": "Funafuti", "country": "TV",
            "lat": "-8.52", "lon": "179.19", "phones": "{}", "websites": "{}", "emails": "{}", "socials": "{}",
            "phone_keys": "{}", "sources": "[]", "source_count": "1", "quality_score": "50", "quality": "{}"}

    def write(release, ids):
        path = tmp_path / f"leads-{release}.csv"
        with open(path, "w", newline="") as f:
            w = csv.writer(f)
            w.writerow(cols)
            for i in ids:
                w.writerow([dict(base, id=i, name=i, release=release).get(c, "") for c in cols])
        return path

    fast = Pacer(**FAST)
    try:
        with psycopg.connect(dsn) as conn:  # something else in the table, so this is not a first load
            conn.execute("INSERT INTO places (id, name, name_norm, country, lat, lon) VALUES ('nr-keep', 'k', 'k', 'NR', 0, 0)")
        st = load.load_csv(dsn, write("r1", [f"tv-{i}" for i in range(7)]), "r1", ["TV"], pacer=fast, batch=3)
        assert (st["new"], st["updated"]) == (7, 0)
        assert sorted(open(st["written_ids"]).read().split()) == sorted(f"tv-{i}" for i in range(7))
        # tv-0 and tv-1 vanish for two releases in a row
        load.load_csv(dsn, write("r2", [f"tv-{i}" for i in range(2, 7)]), "r2", ["TV"], pacer=fast, batch=3)
        st = load.load_csv(dsn, write("r3", [f"tv-{i}" for i in range(2, 7)]), "r3", ["TV"], pacer=fast, batch=3)
        assert st["pruned"] == 2
        assert sorted(open(st["removed_ids"]).read().split()) == ["tv-0", "tv-1"]

        # a load stopped after its first batch picks up from there
        path = write("r4", [f"tv-{i}" for i in range(2, 9)])

        class Stop(Exception):
            pass

        class StopAfter(Pacer):
            calls = 0

            def pace(self):
                self.calls += 1
                if self.calls == 3:  # after staging (2 paces: mid-copy check is skipped for tiny files) + batch 1
                    raise Stop
        try:
            load.load_csv(dsn, path, "r4", ["TV"], pacer=StopAfter(**FAST), batch=3)
            raise AssertionError("expected a stop")
        except Stop:
            pass
        with psycopg.connect(dsn) as conn:
            assert conn.execute("SELECT count(*) FROM places WHERE country = 'TV'").fetchone()[0] == 6
        st = load.load_csv(dsn, path, "r4", ["TV"], pacer=Pacer(**FAST), batch=3)
        assert st["new"] == 2
        with psycopg.connect(dsn) as conn:
            assert conn.execute("SELECT count(*) FROM places WHERE country = 'TV'").fetchone()[0] == 7
            assert conn.execute("SELECT max(missed_releases) FROM places WHERE country = 'TV'").fetchone()[0] == 0
            assert conn.execute("SELECT n FROM country_stats WHERE country = 'TV'").fetchone()[0] == 7
            assert conn.execute("SELECT to_regclass('places_staging')").fetchone()[0] is None
    finally:
        with psycopg.connect(dsn) as conn:
            conn.execute("DELETE FROM places WHERE country::text IN ('TV', 'NR')")
