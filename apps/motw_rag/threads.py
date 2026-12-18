"""Plot Threads.md: the YAML frontmatter is the data, the body is a readable rendering of it."""

import re

import yaml
from pydantic import ValidationError

from errors import AppError
from models import Thread


def parse(content: str) -> list[Thread]:
    """Raises on anything malformed: treating it as 'no threads' would let a save wipe the file."""
    if not content.strip():
        return []
    match = re.match(r"---\r?\n(.*?)\r?\n---(\r?\n|$)", content, re.DOTALL)
    try:
        if not match:
            raise ValueError("it has no YAML frontmatter")
        data = yaml.safe_load(match[1])
        if not isinstance(data, dict) or not isinstance(data.get("threads"), list):
            raise ValueError("its frontmatter has no 'threads' list")
        return [Thread(**t) for t in data["threads"]]
    except (ValueError, TypeError, yaml.YAMLError, ValidationError) as exc:
        raise AppError(f"Plot Threads.md can't be read: {exc}", "bad_threads_file", 422) from exc


def render(threads: list[Thread]) -> str:
    front = yaml.safe_dump(
        {"threads": [t.model_dump() for t in threads]}, allow_unicode=True, sort_keys=False
    )
    lines = [
        "---", front.strip(), "---", "",
        "%% Keeper's Files rewrites this note from the properties above. Edit those, not the text below. %%",
        "", "# Plot Threads", "",
    ]
    for t in threads:
        lines += [f"## {t.title} ({t.status.title()})", ""]
        if t.description:
            lines += [t.description, ""]
        if t.hunters:
            lines += ["**Hunters:**", *(f"- {h.name} ({h.role})" for h in t.hunters), ""]
    return "\n".join(lines)


def add(existing: list[Thread], new: list[Thread]) -> tuple[list[Thread], int]:
    """Append threads whose title isn't there yet. Returns the list and how many were added."""
    out = list(existing)
    titles = {t.title.casefold() for t in out}
    ids = {t.id for t in out}
    for thread in new:
        if thread.title.casefold() in titles:
            continue
        base = "thread-" + (re.sub(r"\W+", "-", thread.title.lower()).strip("-")[:40] or "untitled")
        uid, n = base, 2
        while uid in ids:
            uid, n = f"{base}-{n}", n + 1
        out.append(thread.model_copy(update={"id": uid}))
        ids.add(uid)
        titles.add(thread.title.casefold())
    return out, len(out) - len(existing)


def set_status(threads: list[Thread], thread_id: str, status: str) -> list[Thread]:
    if thread_id not in {t.id for t in threads}:
        raise AppError(f"Thread not found: {thread_id}", "not_found", 404)
    return [t.model_copy(update={"status": status}) if t.id == thread_id else t for t in threads]
