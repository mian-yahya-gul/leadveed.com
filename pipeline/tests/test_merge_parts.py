"""Merging country by country (and big countries in longitude bands) on the synthetic fixture."""
import csv
import subprocess
import sys
from argparse import Namespace
from pathlib import Path

from leadveed_pipeline import cli, merge


def test_parts_split_big_countries_into_bands():
    p = merge.parts(["PK", "US"])
    assert p[0] == (["PK"], None)
    bands = [b for _, b in p[1:]]
    assert bands[0] == (-180.0, -110.0) and bands[-1] == (-78.0, 180.0) and len(bands) == 6
    assert all(a[1] == b[0] for a, b in zip(bands, bands[1:]))  # no gaps or overlaps
    assert merge.parts(None) == [(None, None)]


def _ids(path: Path) -> set[str]:
    with open(path, newline="") as f:
        return {r["id"] for r in csv.DictReader(f)}


def test_parted_merge_matches_one_pass(tmp_path: Path, monkeypatch):
    fixture = tmp_path / "fixture.parquet"
    subprocess.run([sys.executable, str(Path(__file__).parent / "make_fixture.py"), str(fixture)], check=True)

    one = tmp_path / "one.csv"
    con = merge.connect(memory_limit="1GB")
    merge.run(con, [fixture], None, ["PK", "AE"])
    merge.export_csv(con, one, "r1")
    con.close()

    # split AE (lon 55.20..55.29) into two bands at 55.25 to exercise the band filter
    monkeypatch.setitem(merge.SPLIT, "AE", [-180.0, 55.25, 180.0])
    monkeypatch.setenv("LEADVEED_COUNTRIES", "PK,AE")
    args = Namespace(data_dir=str(tmp_path / "data"), release="r1", force=False, skip_download=True,
                     overture_file=str(fixture), atp_file=None, no_atp=True, skip_load=True)
    assert cli.cmd_run(args) == 0
    parted = tmp_path / "data" / "out" / "leads-r1.csv"
    assert _ids(parted) == _ids(one)
    with open(parted) as f:
        assert sum(1 for ln in f if ln.startswith("id,")) == 1   # one header
    assert not (tmp_path / "data" / "out" / "parts-r1").exists()
