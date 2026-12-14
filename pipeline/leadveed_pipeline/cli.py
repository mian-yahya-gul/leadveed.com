"""LeadVeed data pipeline.

  leadveed-pipeline run                 # full monthly import: download, merge, load, index
  leadveed-pipeline run --skip-download # re-merge files already on disk
  leadveed-pipeline check               # print latest releases and whether an import is due
  leadveed-pipeline index               # rebuild Typesense from Postgres only
  leadveed-pipeline world               # rest-of-world Parquet files (countries not in LEADVEED_COUNTRIES)

Settings come from environment variables (see infra/oracle/leadveed.env.example):
  DATABASE_URL, TYPESENSE_URL, TYPESENSE_API_KEY, LEADVEED_DATA_DIR,
  LEADVEED_COUNTRIES (comma list, empty = whole world), LEADVEED_MIN_CONFIDENCE,
  DUCKDB_MEMORY_LIMIT
"""
from __future__ import annotations

import argparse
import json
import logging
import os
import shutil
import sys
from pathlib import Path

from . import alltheplaces, index, load, merge, overture, throttle, world

log = logging.getLogger("leadveed")


def env_countries() -> list[str] | None:
    raw = os.environ.get("LEADVEED_COUNTRIES", "").strip()
    return [c.strip().upper() for c in raw.split(",") if c.strip()] or None


def state_path(data_dir: Path) -> Path:
    return data_dir / "state.json"


def read_state(data_dir: Path) -> dict:
    p = state_path(data_dir)
    return json.loads(p.read_text()) if p.exists() else {}


def write_state(data_dir: Path, st: dict) -> None:
    state_path(data_dir).write_text(json.dumps(st, indent=2))


def update_index(load_stats: dict):
    """Refresh Typesense with what the load changed; build it from scratch only if there is none yet."""
    if not os.environ.get("TYPESENSE_URL"):
        return None
    dsn, url, key = os.environ["DATABASE_URL"], os.environ["TYPESENSE_URL"], os.environ["TYPESENSE_API_KEY"]
    written, removed = Path(load_stats["written_ids"]), Path(load_stats["removed_ids"])
    if index.has_index(url, key):
        out = index.refresh(dsn, url, key, written, removed, pacer=throttle.Pacer())
    else:
        out = index.rebuild(dsn, url, key)
    for p in (written, removed, written.with_name(written.name.replace(".written-ids.txt", ".progress.json"))):
        p.unlink(missing_ok=True)
    return out


def cmd_check(args) -> int:
    data_dir = Path(args.data_dir)
    st = read_state(data_dir)
    ov = overture.latest_release()
    print(json.dumps({"overture_latest": ov, "overture_imported": st.get("overture"),
                      "import_due": ov != st.get("overture")}, indent=2))
    return 0


def cmd_run(args) -> int:
    data_dir = Path(args.data_dir)
    data_dir.mkdir(parents=True, exist_ok=True)
    countries = env_countries()
    st = read_state(data_dir)

    release = args.release or overture.latest_release()
    if not args.force and st.get("overture") == release and not args.skip_download:
        log.info("Overture %s already imported; use --force to redo", release)
        return 0

    ov_file = Path(args.overture_file) if args.overture_file else data_dir / "overture" / f"{release}.parquet"
    csv_path = data_dir / "out" / f"leads-{release}.csv"
    if csv_path.exists() and load.Progress(csv_path, release).get("merged") and not args.force and not args.skip_load:
        # the merge finished on an earlier night and the load was stopped part way: carry on loading
        log.info("run: resuming the load of %s", csv_path)
        stats = {"load": load.load_csv(os.environ["DATABASE_URL"], csv_path, release, countries)}
        stats["indexed"] = update_index(stats["load"])
        return _finish(data_dir, st, release, None, csv_path, ov_file, stats)
    if not args.skip_download and not args.overture_file:
        if ov_file.exists() and not args.force:
            log.info("overture: reusing %s from an earlier, interrupted run", ov_file)
        else:
            overture.download(release, ov_file, countries)

    atp_file = Path(args.atp_file) if args.atp_file else None
    atp_run = None
    if not atp_file and not args.no_atp:
        try:
            atp_run, atp_file, _ = alltheplaces.download(data_dir, countries)
        except Exception as e:  # ATP is a bonus source; Overture alone is still a good import
            log.error("All The Places download failed, continuing with Overture only: %s", e)

    db = data_dir / "work.duckdb"
    # Merge one country (or band of a big one) at a time: the whole set at once needed more memory
    # than the import may use without starving the site (DuckDB ran out at 1 GB on 13 Dec).
    part_dir = data_dir / "out" / f"parts-{release}"
    part_dir.mkdir(parents=True, exist_ok=True)
    stats: dict = {}
    for i, (cc, band) in enumerate(merge.parts(countries)):
        part = part_dir / f"part{i:02d}.csv"
        done = part.with_suffix(".done")
        label = ",".join(cc or ["world"]) + (f" lon {band[0]}..{band[1]}" if band else "")
        if done.exists() and part.exists():
            log.info("merge: part %s (%s) already done", i, label)
            continue
        db.unlink(missing_ok=True)
        con = merge.connect(db, memory_limit=os.environ.get("DUCKDB_MEMORY_LIMIT", "1GB"))
        st = merge.run(con, [ov_file], atp_file, cc, float(os.environ.get("LEADVEED_MIN_CONFIDENCE", "0.3")),
                       lon_range=band)
        merge.export_csv(con, part, release)
        con.close()
        db.unlink(missing_ok=True)
        shutil.rmtree(data_dir / "duckdb_tmp", ignore_errors=True)
        done.write_text("ok")
        log.info("merge: part %s (%s) done: %s", i, label, st)
        for k, v in st.items():
            if isinstance(v, int):
                stats[k] = stats.get(k, 0) + v
    part_files = sorted(p for p in part_dir.glob("part??.csv"))
    _concat(part_files, csv_path)
    _concat([merge.dup_path(p) for p in part_files], merge.dup_path(csv_path))
    shutil.rmtree(part_dir, ignore_errors=True)
    load.Progress(csv_path, release).set(merged=True)
    db.unlink(missing_ok=True)
    shutil.rmtree(data_dir / "duckdb_tmp", ignore_errors=True)

    if args.skip_load:
        log.info("Skipping load (--skip-load). CSV at %s", csv_path)
        return 0
    stats["load"] = load.load_csv(os.environ["DATABASE_URL"], csv_path, release, countries)
    stats["indexed"] = update_index(stats["load"])
    return _finish(data_dir, st, release, atp_run, csv_path, ov_file, stats)


def _concat(parts: list[Path], out: Path) -> None:
    """Join CSV files that share a header line into one."""
    out.parent.mkdir(parents=True, exist_ok=True)
    with open(out, "wb") as w:
        for n, p in enumerate(p for p in parts if p.exists()):
            with open(p, "rb") as r:
                header = r.readline()
                if n == 0:
                    w.write(header)
                shutil.copyfileobj(r, w, 8 << 20)


def _finish(data_dir: Path, st: dict, release: str, atp_run, csv_path: Path, ov_file: Path, stats: dict) -> int:
    csv_path.unlink(missing_ok=True)
    merge.dup_path(csv_path).unlink(missing_ok=True)
    # keep only the newest Overture download to save disk
    for old in (data_dir / "overture").glob("*.parquet"):
        if old != ov_file:
            old.unlink()
    st.update({"overture": release, "alltheplaces": atp_run or st.get("alltheplaces"), "last_stats": stats})
    write_state(data_dir, st)
    log.info("Import finished: %s", json.dumps(stats, default=str))
    return 0


def cmd_world(args) -> int:
    """Every country outside LEADVEED_COUNTRIES, as Parquet files the API searches with DuckDB."""
    data_dir = Path(args.data_dir)
    main = env_countries()
    if not main:
        log.info("world: LEADVEED_COUNTRIES is empty, so every country is already in Postgres; nothing to do")
        return 0
    st = read_state(data_dir)
    release = args.release or overture.latest_release()
    if not args.force and st.get("world") == release:
        log.info("world: %s already built; use --force to redo", release)
        return 0
    atp_run, atp_file = (None, None) if args.no_atp else world.atp_world_file(data_dir)
    stats = world.build(
        data_dir, release, main,
        raw_file=Path(args.overture_file) if args.overture_file else None,
        atp_file=atp_file, dsn=os.environ.get("DATABASE_URL"), memory_limit=world.default_memory(),
        min_confidence=float(os.environ.get("LEADVEED_MIN_CONFIDENCE", "0.3")),
        keep_raw=bool(args.overture_file))
    if atp_file:
        atp_file.unlink(missing_ok=True)
    st = read_state(data_dir)  # the monthly import may have written it meanwhile
    st.update({"world": release, "world_alltheplaces": atp_run, "world_stats": stats})
    write_state(data_dir, st)
    return 0


def cmd_load(args) -> int:
    """Load an already merged CSV (e.g. after a failed load) without merging again."""
    data_dir = Path(args.data_dir)
    csv_path = Path(args.csv)
    release = args.release or csv_path.stem.removeprefix("leads-")
    stats = {"load": load.load_csv(os.environ["DATABASE_URL"], csv_path, release, env_countries())}
    stats["indexed"] = update_index(stats["load"])
    st = read_state(data_dir)
    st.update({"overture": release, "last_stats": stats})
    write_state(data_dir, st)
    log.info("Load finished: %s", json.dumps(stats, default=str))
    return 0


def cmd_index(args) -> int:
    index.rebuild(os.environ["DATABASE_URL"], os.environ["TYPESENSE_URL"], os.environ["TYPESENSE_API_KEY"])
    return 0


def main(argv: list[str] | None = None) -> int:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
    p = argparse.ArgumentParser(prog="leadveed-pipeline")
    p.add_argument("--data-dir", default=os.environ.get("LEADVEED_DATA_DIR", "/srv/leadveed/data"))
    sub = p.add_subparsers(dest="cmd", required=True)
    r = sub.add_parser("run", help="download, merge, load and index")
    r.add_argument("--release", help="Overture release, default latest")
    r.add_argument("--overture-file", help="use a local Overture parquet instead of downloading")
    r.add_argument("--atp-file", help="use a local flattened All The Places parquet")
    r.add_argument("--no-atp", action="store_true", help="skip All The Places")
    r.add_argument("--skip-download", action="store_true")
    r.add_argument("--skip-load", action="store_true")
    r.add_argument("--force", action="store_true")
    r.set_defaults(fn=cmd_run)
    ld = sub.add_parser("load", help="load a merged CSV into Postgres and Typesense")
    ld.add_argument("--csv", required=True)
    ld.add_argument("--release", help="default: taken from the file name leads-<release>.csv")
    ld.set_defaults(fn=cmd_load)
    w = sub.add_parser("world", help="build the rest-of-world Parquet files")
    w.add_argument("--release", help="Overture release, default latest")
    w.add_argument("--overture-file", help="use a local Overture parquet instead of downloading")
    w.add_argument("--no-atp", action="store_true", help="skip All The Places")
    w.add_argument("--force", action="store_true")
    w.set_defaults(fn=cmd_world)
    sub.add_parser("check").set_defaults(fn=cmd_check)
    sub.add_parser("index", help="full Typesense rebuild (needs twice the index RAM; the nightly run refreshes in place)").set_defaults(fn=cmd_index)
    args = p.parse_args(argv)
    return args.fn(args)


if __name__ == "__main__":
    sys.exit(main())
