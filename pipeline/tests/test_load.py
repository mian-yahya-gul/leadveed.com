"""Loader index handling. The database test needs TEST_DATABASE_URL (a Postgres with db/schema.sql)."""
import os

import pytest

from leadveed_pipeline import load


def test_big_load_rule():
    assert load._big_load(27_000_000, 0)
    assert load._big_load(600_000, 2_000_000)
    assert not load._big_load(100_000, 0)            # small loads keep their indexes
    assert load._big_load(27_000_000, 27_000_000)    # a full refresh rewrites every row
    assert not load._big_load(600_000, 27_000_000)   # a partial import keeps them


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
        assert load.load_csv(dsn, write(rows), "t1", ["TV"])["new"] == 2
        assert load.load_csv(dsn, write(rows), "t1", ["TV"])["updated"] == 0   # nothing changed, nothing rewritten
        rows[1]["name"] = "Two Dental"
        assert load.load_csv(dsn, write(rows), "t1", ["TV"])["updated"] == 1
        with psycopg.connect(dsn) as conn:
            assert conn.execute("SELECT name FROM places WHERE id = 'tv-test-2'").fetchone()[0] == "Two Dental"
    finally:
        with psycopg.connect(dsn) as conn:
            conn.execute("DELETE FROM places WHERE country::text = 'TV'")
