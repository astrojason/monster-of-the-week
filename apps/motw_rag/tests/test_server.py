import json

import pytest
from fastapi.testclient import TestClient

import llm
import server
import tokens
from errors import AppError
from models import Questions


class FakeArchive:
    nodes = [1, 2, 3]

    def ask(self, question):
        return [{"title": "t", "category": "c", "rel_path": "t.md", "text": "x"}], iter(["The ", "glass", 42])

    def sample(self):
        return "notes"


@pytest.fixture
def client(monkeypatch):
    holder = server.ArchiveHolder()
    holder.archive = FakeArchive()
    monkeypatch.setattr(server, "holder", holder)
    return TestClient(server.app)  # not entered, so startup never loads the real index


def events(res):
    return [json.loads(line[6:]) for line in res.text.splitlines() if line.startswith("data: ")]


def test_query_streams_answer_sources_and_usage(client):
    got = events(client.post("/query", json={"question": "what broke?"}))
    assert "".join(e.get("token", "") for e in got) == "The glass"
    assert any("sources" in e for e in got) and {"tokens_total": 142} in got
    assert got[-1] == {"done": True}


def test_failure_mid_answer_reaches_the_client(client, monkeypatch):
    def broken():
        yield "The "
        raise AppError("OpenAI request failed", "openai", 502)

    monkeypatch.setattr(FakeArchive, "ask", lambda self, q: ([], broken()))
    got = events(client.post("/query", json={"question": "q"}))
    assert got[-1]["error"]["message"] == "OpenAI request failed"


def test_limit_blocks_until_overridden(client, monkeypatch):
    monkeypatch.setattr(tokens, "get_used", lambda: 250_000)
    res = client.post("/query", json={"question": "q"})
    assert res.status_code == 429
    assert res.json()["error"] | {"message": ""} == {
        "code": "limit_exceeded", "message": "", "used": 250_000, "limit": 250_000,
    }
    assert client.post("/query", json={"question": "q", "override_limit": True}).status_code == 200


def test_unreachable_tracker_warns_but_does_not_block(client, monkeypatch):
    def down():
        raise AppError("Token tracker unreachable: x", "tracker_unreachable", 502)

    monkeypatch.setattr(tokens, "get_used", down)
    got = events(client.post("/query", json={"question": "q"}))
    assert any("limit was not checked" in e.get("warning", "") for e in got) and got[-1] == {"done": True}
    assert client.get("/tokens").status_code == 502


def test_query_before_index_is_ready(client, monkeypatch):
    server.holder.archive = None
    assert client.post("/query", json={"question": "q"}).json()["error"]["code"] == "loading"
    server.holder.error = {"code": "not_indexed", "message": "Run ingest"}
    res = client.post("/query", json={"question": "q"})
    assert (res.status_code, res.json()["error"]["message"]) == (503, "Run ingest")


def test_invalid_requests_get_structured_errors(client):
    res = client.post("/query", json={"question": ""})
    assert res.status_code == 422 and res.json()["error"]["message"].startswith("question:")
    assert client.post("/generate/bystanders", json={"count": 99}).status_code == 422


def test_suggest(client, monkeypatch):
    monkeypatch.setattr(llm, "structured", lambda p, s: (Questions(questions=list("abcdef")), 5))
    assert client.post("/suggest", json={}).json() == {"questions": list("abcde"), "warnings": []}


def test_threads_add_then_change_status(client):
    new = [{"title": "The Church", "description": "", "hunters": []}]
    saved = client.post("/threads/add", json={"content": "", "new": new}).json()
    res = client.post(
        "/threads/status", json={"content": saved["markdown"], "id": "thread-the-church", "status": "dormant"}
    )
    assert "The Church (Dormant)" in res.json()["markdown"]
    assert client.post("/threads/parse", json={"content": "oops"}).status_code == 422


def test_other_websites_cannot_call_the_api(client):
    origin = lambda o: client.get("/status", headers={"Origin": o}).headers.get("access-control-allow-origin")
    assert origin("tauri://localhost") == "tauri://localhost"
    assert origin("https://example.com") is None


def test_load_failure_is_reported_in_status(monkeypatch):
    def fail():
        raise AppError("no index", "not_indexed", 503)

    monkeypatch.setattr(server, "Archive", fail)
    holder = server.ArchiveHolder()
    holder.started_at = 1.0
    holder._load()
    assert holder.error["message"] == "no index" and holder.started_at is None
