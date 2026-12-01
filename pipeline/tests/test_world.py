"""Rest-of-world build on the synthetic fixture (fake test businesses, not real data)."""
import subprocess
import sys
from pathlib import Path

import duckdb

from leadveed_pipeline import world


def test_batches_group_small_countries_and_split_big_ones():
    groups = world.batches({"BR": 5_000_000, "DE": 4_000_000, "NZ": 1_000_000, "FJ": 10_000, "MT": 50_000}, limit=3_000_000)
    assert groups[0] == ["BR"]
    assert groups[1] == ["DE"]
    assert sorted(groups[2]) == ["FJ", "MT", "NZ"]


def test_build_writes_only_rest_of_world(tmp_path: Path):
    fixture = tmp_path / "fixture.parquet"
    subprocess.run([sys.executable, str(Path(__file__).parent / "make_fixture.py"), str(fixture)], check=True)
    stats = world.build(tmp_path, "2026-11-18.0", ["PK"], raw_file=fixture, memory_limit="1GB", keep_raw=True)

    live = world.leads_dir(tmp_path)
    assert sorted(p.name for p in live.iterdir()) == ["country=AE"]
    assert stats["countries"] == 1 and stats["leads"] > 1000
    con = duckdb.connect()
    row = con.execute(f"""
      SELECT count(*), count(DISTINCT id), min(country), max(city), bool_and(starts_with(id, 'lv_')),
             max(json_extract_string(sources, '$[0].dataset')), max(release)
      FROM read_parquet('{live}/*/*.parquet', hive_partitioning = true)""").fetchone()
    assert row[0] == stats["leads"] and row[1] == row[0]
    assert row[2] == "AE" and row[3] == "Dubai" and row[4] is True
    assert row[5] == "overture" and row[6] == "2026-11-18.0"
    # temporary files are cleaned up
    assert not (tmp_path / "world" / "raw_by_country").exists()
    assert not (tmp_path / "world" / "leads.new").exists()
