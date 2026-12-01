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
