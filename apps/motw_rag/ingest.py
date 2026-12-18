"""Index the Obsidian vault. Only new, edited and deleted notes are processed.

    uv run ingest.py             bring the index up to date
    uv run ingest.py --rebuild   re-embed every note
"""

import sys

import config
import llm
import tokens
from errors import AppError
from index import sync_index, write_last_ingest
from notes import load_vault


def main() -> None:
    print(f"Reading {config.OBSIDIAN_VAULT}...")
    notes, locked = load_vault(config.OBSIDIAN_VAULT, config.EXCLUDE_DIRS)
    print(f"Found {len(notes)} notes. Updating the index...")
    result = sync_index(
        notes, locked, llm.embed, config.CHROMA_DB_PATH, config.COLLECTION,
        config.CHUNK_SIZE, config.CHUNK_OVERLAP, rebuild="--rebuild" in sys.argv[1:],
    )
    write_last_ingest(config.LAST_INGEST_PATH)
    print(
        f"{len(result.added)} added, {len(result.changed)} updated, {len(result.removed)} removed. "
        f"{result.chunks} chunks indexed, {result.tokens:,} embedding tokens used."
    )
    for warning in tokens.report(result.tokens) if result.tokens else []:
        print(f"Warning: {warning}", file=sys.stderr)
    if locked:
        raise AppError("iCloud kept these notes locked, so they were not indexed: " + ", ".join(locked))


if __name__ == "__main__":
    try:
        main()
    except AppError as exc:
        sys.exit(f"Error: {exc.message}")
