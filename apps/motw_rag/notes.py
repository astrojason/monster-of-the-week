"""Reading the Obsidian vault and turning notes into plain prose for indexing."""

import errno
import hashlib
import re
import time
from dataclasses import dataclass
from pathlib import Path

from errors import AppError

RETRY_DELAYS = (2, 5, 15, 30)


@dataclass
class Note:
    rel_path: str
    title: str
    category: str
    text: str

    @property
    def content_hash(self) -> str:
        return hashlib.sha256(self.text.encode()).hexdigest()


def clean_obsidian_syntax(text: str) -> str:
    text = re.sub(r"!\[\[([^\]]+)\]\]", r"(embedded file: \1)", text)  # before links: shares [[ ]]
    text = re.sub(r"\[\[([^\]|]+)\|([^\]]+)\]\]", r"\2", text)
    text = re.sub(r"\[\[([^\]]+)\]\]", r"\1", text)
    text = re.sub(r"- \[ \]", "-", text)
    text = re.sub(r"- \[[xX]\]", "- (completed)", text)
    return re.sub(r"> \[!(\w+)\][+-]?", r"\1:", text)


_SEPARATOR = re.compile(r"^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$")


def _cells(row: str) -> list[str]:
    return [c.strip() for c in row.strip().strip("|").split("|")]


def table_to_prose(text: str) -> str:
    """Rewrite markdown tables as 'Header: cell | Header: cell' lines; leave other text alone."""
    lines = text.split("\n")
    out: list[str] = []
    i = 0
    while i < len(lines):
        is_table = (
            "|" in lines[i]
            and i + 1 < len(lines)
            and "|" in lines[i + 1]
            and _SEPARATOR.match(lines[i + 1])
        )
        if not is_table:
            out.append(lines[i])
            i += 1
            continue
        headers = _cells(lines[i])
        i += 2
        while i < len(lines) and "|" in lines[i]:
            pairs = [f"{h}: {c}" for h, c in zip(headers, _cells(lines[i])) if c]
            if pairs:
                out.append(" | ".join(pairs))
            i += 1
    return "\n".join(out)


def category_for(rel_path: str) -> str:
    """'03 Story/Sessions/Transcripts/x.md' -> 'Story / Sessions / Transcripts'."""
    parts = list(Path(rel_path).parts[:-1])
    if not parts:
        return "General"
    parts[0] = re.sub(r"^\d+\s+", "", parts[0])
    return " / ".join(parts)


def prepare(rel_path: str, raw: str) -> Note:
    title = Path(rel_path).stem
    category = category_for(rel_path)
    header = [] if raw.strip().startswith(f"# {title}") else [f"# {title}"]
    if category != "General":
        header.append(f"Category: {category}")
    body = table_to_prose(clean_obsidian_syntax(raw))
    return Note(rel_path, title, category, "\n".join(header) + "\n\n" + body)


def _read(path: Path, delays) -> str | None:
    """Read a note, waiting out iCloud locks. None when it is still locked at the end."""
    for delay in (*delays, None):
        try:
            return path.read_text(encoding="utf-8")
        except OSError as exc:
            if exc.errno != errno.EDEADLK:
                raise
            if delay is None:
                return None
            print(f"iCloud has {path.name} locked; retrying in {delay}s...")
            time.sleep(delay)


def load_vault(vault: Path, exclude_dirs: list[str], delays=RETRY_DELAYS) -> tuple[list[Note], list[str]]:
    """Every indexable note, plus the paths that stayed iCloud-locked and could not be read."""
    if not vault.is_dir():
        raise AppError(f"Obsidian vault not found at {vault}. Set OBSIDIAN_VAULT.", "vault_missing")
    notes, locked = [], []
    for path in sorted(vault.rglob("*.md")):
        rel = path.relative_to(vault)
        if any(part.startswith(".") for part in rel.parts):
            continue
        if any(rel.is_relative_to(d) for d in exclude_dirs):
            continue
        raw = _read(path, delays)
        if raw is None:
            locked.append(str(rel))
        elif raw.strip():
            notes.append(prepare(str(rel), raw))
    if not notes and not locked:
        raise AppError(f"No notes with any text found in {vault}.", "vault_empty")
    return notes, locked
