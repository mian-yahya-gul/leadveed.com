"""Typesense import batches survive a dropped connection."""
import requests

from leadveed_pipeline import index


class FakeResp:
    status_code = 200
    text = "{}"


def test_req_retries_dropped_connection(monkeypatch):
    monkeypatch.setattr(index.time, "sleep", lambda s: None)
    ts = index.Typesense("http://ts", "k")
    calls = []

    def flaky(method, url, **kw):
        calls.append(url)
        if len(calls) < 3:
            raise requests.exceptions.ChunkedEncodingError("Response ended prematurely")
        return FakeResp()

    monkeypatch.setattr(ts.s, "request", flaky)
    assert ts.req("POST", "/x", retries=4).status_code == 200
    assert len(calls) == 3


def test_req_without_retries_raises(monkeypatch):
    ts = index.Typesense("http://ts", "k")

    def down(method, url, **kw):
        raise requests.exceptions.ConnectionError("down")

    monkeypatch.setattr(ts.s, "request", down)
    try:
        ts.req("GET", "/x")
    except requests.exceptions.ConnectionError:
        pass
    else:
        raise AssertionError("expected the error")
