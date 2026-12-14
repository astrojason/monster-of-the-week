"""FastAPI server behind the Keeper's Files desktop app. Start with: uv run server.py

The server never touches the vault, so it can run on another machine: the desktop app
sends it note text and writes back whatever it returns.
"""

import json
import subprocess
import threading
import time
from collections.abc import Iterator
from contextlib import asynccontextmanager
from typing import Literal

import uvicorn
from fastapi import FastAPI
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, StreamingResponse
from pydantic import BaseModel, Field

import config
import llm
import prompts
import threads
import tokens
import vault_notes
from archive import Archive
from errors import AppError
from index import read_last_ingest
from models import Bystander, Bystanders, Mystery, ProposedThread, ProposedThreads, Questions, Thread

# ── Index loading ───────────────────────────────────────────────────────────


class ArchiveHolder:
    """Loads the index in the background and says how that is going."""

    def __init__(self):
        self._lock = threading.Lock()
        self.archive: Archive | None = None
        self.error: dict | None = None
        self.started_at: float | None = None

    def load(self) -> bool:
        """Start loading. False if a load is already running."""
        with self._lock:
            if self.started_at is not None:
                return False
            self.started_at = time.monotonic()
            self.error = None
        threading.Thread(target=self._load, daemon=True).start()
        return True

    def _load(self) -> None:
        try:
            self.archive = Archive()
        except Exception as exc:  # a thread has no caller: /status carries the failure to the UI
            self.archive = None
            known = isinstance(exc, AppError)
            self.error = exc.to_dict() if known else {"code": "load_failed", "message": repr(exc)}
            print(f"Index load failed: {self.error['message']}")
        finally:
            self.started_at = None

    def get(self) -> Archive:
        if self.archive:
            return self.archive
        if self.error:
            raise AppError(self.error["message"], self.error["code"], 503)
        raise AppError("The case files are still loading.", "loading", 503)


holder = ArchiveHolder()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    holder.load()
    yield


app = FastAPI(title="Keeper's Files", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    # The desktop app (packaged, then dev server). Other sites must not reach a local API.
    allow_origins=["tauri://localhost", "http://tauri.localhost", "http://localhost:1430"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(AppError)
def app_error(_req, exc: AppError):
    return JSONResponse({"error": exc.to_dict()}, exc.status)


@app.exception_handler(RequestValidationError)
def invalid_request(_req, exc: RequestValidationError):
    message = "; ".join(f"{'.'.join(map(str, e['loc'][1:]))}: {e['msg']}" for e in exc.errors())
    return JSONResponse({"error": {"code": "invalid_request", "message": message}}, 422)


# ── Helpers ─────────────────────────────────────────────────────────────────


class LlmRequest(BaseModel):
    override_limit: bool = False


def run_structured(req_override: bool, prompt: str, schema):
    """Budget check, structured LLM call, usage report."""
    _, warnings = tokens.check_budget(req_override)
    result, used = llm.structured(prompt, schema)
    return result, warnings + tokens.report(used)


def sse(payload: dict) -> str:
    return f"data: {json.dumps(payload)}\n\n"


def stream_reply(
    parts: Iterator[str | int], used_before: int | None, warnings: list[str], sources: list | None = None
) -> StreamingResponse:
    """SSE: {token}..., {sources}?, {tokens_total}, {warning}..., then {done} or {error}."""

    def events():
        count = 0
        try:
            for part in parts:
                if isinstance(part, int):
                    count = part
                else:
                    yield sse({"token": part})
            if sources is not None:
                yield sse({"sources": sources})
            for warning in warnings + tokens.report(count):
                yield sse({"warning": warning})
            if used_before is not None:
                yield sse({"tokens_total": used_before + count})
            yield sse({"done": True})
        except AppError as exc:
            yield sse({"error": exc.to_dict()})
        except Exception as exc:  # the 200 is already sent, so the stream must carry the failure
            yield sse({"error": {"code": "error", "message": repr(exc)}})

    return StreamingResponse(events(), media_type="text/event-stream", headers={"Cache-Control": "no-cache"})


# ── Status ──────────────────────────────────────────────────────────────────


@app.get("/status")
def status():
    started = holder.started_at
    return {
        "loaded": holder.archive is not None,
        "loading": started is not None,
        "loading_elapsed": int(time.monotonic() - started) if started is not None else None,
        "error": holder.error,
        "chunks": len(holder.archive.nodes) if holder.archive else 0,
        "last_ingest": read_last_ingest(config.LAST_INGEST_PATH),
    }


@app.post("/reload")
def reload():
    """Pick up a new index after ingest.py has run. The old one keeps answering meanwhile."""
    return {"started": holder.load()}


@app.get("/tokens")
def token_usage():
    return {"used": tokens.get_used(), "limit": config.DAILY_LIMIT}


@app.get("/changelog")
def changelog():
    baked = config.PROJECT_ROOT / "changelog.txt"  # written by deploy_to_server.sh: no git in Docker
    if baked.exists():
        log = baked.read_text()
    else:
        cmd = ["git", "log", "--pretty=format:%h\t%ad\t%s", "--date=short", "-n", "50"]
        try:
            done = subprocess.run(cmd, capture_output=True, text=True, cwd=config.PROJECT_ROOT, check=True)
        except (OSError, subprocess.CalledProcessError) as exc:
            detail = getattr(exc, "stderr", None) or str(exc)
            raise AppError(f"Could not read the git log: {detail.strip()}", "no_changelog") from exc
        log = done.stdout
    entries = [dict(zip(("hash", "date", "message"), line.split("\t", 2))) for line in log.splitlines() if line]
    return {"version": (config.PROJECT_ROOT / "VERSION").read_text().strip(), "entries": entries}


# ── Asking the files ────────────────────────────────────────────────────────


class QueryRequest(LlmRequest):
    question: str = Field(min_length=1)


@app.post("/query")
def query(req: QueryRequest):
    archive = holder.get()
    used, warnings = tokens.check_budget(req.override_limit)
    try:
        sources, answer = archive.ask(req.question)
    except Exception as exc:
        raise AppError(f"Searching the case files failed: {exc}", "search_failed", 502) from exc
    return stream_reply(answer, used, warnings, sources)


@app.post("/suggest")
def suggest(req: LlmRequest):
    prompt = prompts.suggestions(holder.get().sample())
    result, warnings = run_structured(req.override_limit, prompt, Questions)
    return {"questions": result.questions[:5], "warnings": warnings}


# ── Generators ──────────────────────────────────────────────────────────────


class SeedRequest(LlmRequest):
    setting: str = ""
    setting_notes: str = ""
    hunters: str = ""


class BystandersRequest(SeedRequest):
    count: int = Field(default=5, ge=1, le=20)


class MysteryRequest(SeedRequest):
    idea: str = ""


@app.post("/generate/bystanders")
def generate_bystanders(req: BystandersRequest):
    prompt = prompts.bystanders(req.setting, req.setting_notes, req.hunters, req.count)
    result, warnings = run_structured(req.override_limit, prompt, Bystanders)
    return {"bystanders": result.bystanders, "warnings": warnings}


@app.post("/generate/mystery")
def generate_mystery(req: MysteryRequest):
    prompt = prompts.mystery(req.setting, req.setting_notes, req.hunters, req.idea)
    result, warnings = run_structured(req.override_limit, prompt, Mystery)
    return {"mystery": result, "warnings": warnings}


class BystanderNoteRequest(BaseModel):
    bystander: Bystander
    setting: str = ""


class MysteryNoteRequest(BaseModel):
    mystery: Mystery
    setting: str = ""


@app.post("/notes/bystander")
def bystander_note(req: BystanderNoteRequest):
    return {"files": [vault_notes.bystander_note(req.bystander, req.setting)]}


@app.post("/notes/mystery")
def mystery_notes(req: MysteryNoteRequest):
    return {"files": vault_notes.mystery_notes(req.mystery, req.setting)}


# ── Plot threads ────────────────────────────────────────────────────────────
# Each call takes the current text of Plot Threads.md, so nothing is saved from a stale copy.


class ThreadsFile(BaseModel):
    content: str


class ThreadsAddRequest(ThreadsFile):
    new: list[ProposedThread]


class ThreadStatusRequest(ThreadsFile):
    id: str
    status: Literal["active", "dormant", "resolved"]


class SessionRequest(LlmRequest):
    source: str = Field(min_length=1)
    keeper_notes: str = ""


@app.post("/threads/parse")
def parse_threads(req: ThreadsFile):
    return {"threads": threads.parse(req.content)}


@app.post("/threads/add")
def add_threads(req: ThreadsAddRequest):
    new = [Thread(**t.model_dump()) for t in req.new]
    merged, added = threads.add(threads.parse(req.content), new)
    return {"threads": merged, "markdown": threads.render(merged), "added": added}


@app.post("/threads/status")
def thread_status(req: ThreadStatusRequest):
    updated = threads.set_status(threads.parse(req.content), req.id, req.status)
    return {"threads": updated, "markdown": threads.render(updated)}


@app.post("/threads/extract")
def extract_threads(req: SessionRequest):
    prompt = prompts.extract_threads(req.source, req.keeper_notes)
    result, warnings = run_structured(req.override_limit, prompt, ProposedThreads)
    return {"proposed": result.proposed, "warnings": warnings}


@app.post("/session/next-steps")
def next_steps(req: SessionRequest):
    used, warnings = tokens.check_budget(req.override_limit)
    return stream_reply(llm.stream(prompts.next_steps(req.source, req.keeper_notes)), used, warnings)


if __name__ == "__main__":
    uvicorn.run(app, host=config.HOST, port=config.PORT, log_level="info")
