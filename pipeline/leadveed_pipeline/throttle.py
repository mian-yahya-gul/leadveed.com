"""Keep imports from starving the live site.

The free server has one slow boot disk (~17 MB/s random reads) shared by Postgres, Typesense,
the site and the import. On 12 Dec 2026 an import ground that disk for 8 hours and every search
timed out. Two things stop that now:

* systemd limits the import process itself (memory, CPU and disk bandwidth; see
  infra/oracle/systemd/leadveed-import.service).
* Work the import hands to Postgres runs as Postgres's own I/O, outside those limits. So the
  loader does it in small batches and calls `pace()` after each one: it rests at least as long
  as the batch took (a 50% duty cycle by default), and longer while the disk is under pressure.

Settings (environment):
  LEADVEED_IMPORT_DUTY        share of time the loader may work, 0.05-1 (default 0.5)
  LEADVEED_IMPORT_MAX_IO_PSI  pause while /proc/pressure/io "some avg10" is above this (default 25)
  LEADVEED_IMPORT_MAX_WAIT    longest single pause in seconds (default 900)
"""
from __future__ import annotations

import logging
import os
import time
from pathlib import Path

log = logging.getLogger(__name__)

PSI_IO = Path("/proc/pressure/io")


def _float_env(name: str, default: float, lo: float, hi: float) -> float:
    try:
        v = float(os.environ.get(name, default))
    except ValueError:
        v = default
    return min(max(v, lo), hi)


def io_pressure(path: Path = PSI_IO) -> float | None:
    """Percent of the last 10 s in which some task waited on disk I/O; None where PSI is unavailable."""
    try:
        for line in path.read_text().splitlines():
            if line.startswith("some "):
                fields = dict(kv.split("=") for kv in line.split()[1:])
                return float(fields["avg10"])
    except (OSError, KeyError, ValueError):
        return None
    return None


def rest_seconds(work_s: float, duty: float) -> float:
    """How long to rest after `work_s` seconds of work to keep to `duty` (share of wall time working)."""
    return max(work_s * (1 - duty) / duty, 0.0)


class Pacer:
    """Call `pace()` after each batch of database work."""

    def __init__(self, *, duty: float | None = None, max_psi: float | None = None, max_wait: float | None = None,
                 sleep=time.sleep, clock=time.monotonic, pressure=io_pressure):
        self.duty = duty if duty is not None else _float_env("LEADVEED_IMPORT_DUTY", 0.5, 0.05, 1.0)
        self.max_psi = max_psi if max_psi is not None else _float_env("LEADVEED_IMPORT_MAX_IO_PSI", 25, 1, 100)
        self.max_wait = max_wait if max_wait is not None else _float_env("LEADVEED_IMPORT_MAX_WAIT", 900, 1, 86400)
        self.sleep, self.clock, self.pressure = sleep, clock, pressure
        self.started = clock()
        self.rested = 0.0

    def pace(self) -> None:
        work = self.clock() - self.started
        rest = rest_seconds(work, self.duty)
        if rest:
            self.sleep(rest)
            self.rested += rest
        # then wait for the disk to calm down (the site's own queries count towards the pressure)
        waited = 0.0
        while waited < self.max_wait:
            psi = self.pressure()
            if psi is None or psi <= self.max_psi:
                break
            if waited == 0:
                log.info("throttle: disk busy (io pressure %.0f%% > %.0f%%), pausing", psi, self.max_psi)
            self.sleep(15)
            waited += 15
        self.rested += waited
        self.started = self.clock()
