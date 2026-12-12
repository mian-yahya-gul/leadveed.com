from leadveed_pipeline import throttle


def test_rest_keeps_duty_cycle():
    assert throttle.rest_seconds(10, 0.5) == 10
    assert throttle.rest_seconds(10, 0.25) == 30
    assert throttle.rest_seconds(10, 1.0) == 0


def test_pacer_waits_out_disk_pressure():
    t = [0.0]
    slept = []
    readings = iter([80.0, 60.0, 10.0])

    def sleep(s):
        slept.append(s)
        t[0] += s
    p = throttle.Pacer(duty=0.5, max_psi=25, sleep=sleep, clock=lambda: t[0], pressure=lambda: next(readings))
    t[0] += 4  # four seconds of work
    p.pace()
    assert slept == [4.0, 15, 15]


def test_pacer_gives_up_waiting_after_max_wait():
    slept = []
    p = throttle.Pacer(duty=1.0, max_psi=25, max_wait=30, sleep=slept.append, clock=lambda: 0.0, pressure=lambda: 99.0)
    p.pace()
    assert slept == [15, 15]


def test_io_pressure_reads_psi(tmp_path):
    f = tmp_path / "io"
    f.write_text("some avg10=12.50 avg60=3.00 avg300=1.00 total=1\nfull avg10=2.00 avg60=0 avg300=0 total=1\n")
    assert throttle.io_pressure(f) == 12.5
    assert throttle.io_pressure(tmp_path / "missing") is None
