# Keeper's Files

Ask questions of a Monster of the Week campaign kept in Obsidian, and get answers drawn only from
your notes. The sibling of `dnd_rag`, with its own index, port (8766) and desktop app.

## Setup

```bash
cp .env.example .env        # add OPENAI_API_KEY
uv sync
uv run ingest.py            # index the vault; run again after adding or editing notes
uv run server.py            # http://localhost:8766
```

Then, in another terminal, the desktop app:

```bash
cd tauri-app && npm install && npm run tauri dev
```

`scripts/build_desktop.sh` builds `Keeper's Files.app`, which uses the server on astroserver.
One-off question from the command line: `uv run query.py "Who is Father Amherst?"`

## What it does

| Page | |
|---|---|
| **Ask** | Hybrid search (embeddings + BM25, fused by rank), answered by `gpt-4o-mini` from the 15 best excerpts. Sources open in Obsidian. |
| **Threads** | Finds open plot threads in the last session and tracks them by hunter in `03 Story/Plot Threads.md`. |
| **Session** | Shows the last session and writes prep for the next one. |
| **Vault** | Lists blank and stub notes that need finishing. |
| **New mystery** | Concept, hook, monster, locations, countdown and bystanders. Saves to `03 Story/Mysteries` and `02 Characters/Bystanders`. |
| **New bystanders** | 1-20 bystanders for a place. |

Threads and Session read the newest note in `03 Story/Sessions/Recap - Player`, or the newest
transcript when that session has no recap. Notes in `02 Characters/Hunters` and
`01 World/Locations` are used by the generators when they exist. Tag a hunter `#inactive`,
`#retired` or `#deceased` to leave them out.

## How it fits together

- `ingest.py` re-embeds only notes that are new or changed and drops deleted ones.
  `--rebuild` re-embeds everything. Settings and excluded folders are in `config.py`.
- `server.py` never touches the vault, so it can run on another machine. The desktop app
  (`tauri-app/`) reads and writes notes, only inside the vault, and asks before replacing one.
- After re-indexing, press **Reload index** in the app.
- Token use counts toward the same 250,000-a-day tracker as `dnd_rag`.

## Running the server on astroserver

`scripts/deploy_to_server.sh` builds and ships the container with the current index. The API has no
login: keep it on your network. The `motw-ingest` job in the `cron-jobs` repo re-indexes the vault
every night and syncs the index to the server.

## Tests

```bash
uv run pytest
cd tauri-app && npm test
cd tauri-app/src-tauri && cargo test
```
