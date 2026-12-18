# Monster of the Week

| Folder | App |
|---|---|
| [`apps/web`](apps/web) | Campaign tracker web app (Next.js + Firebase) |
| [`apps/motw_rag`](apps/motw_rag) | Keeper's Files: ask questions of the campaign vault (FastAPI server and Tauri desktop app) |

Each app is self-contained: run its commands from its own folder.

## Deploying the web app

The Vercel project's **Root Directory** must be `apps/web`.

## Releasing Keeper's Files

```bash
scripts/release-motw-rag.sh            # deploy the server to astroserver, then build the desktop app
scripts/release-motw-rag.sh server     # only the server
scripts/release-motw-rag.sh desktop    # only the desktop app
```

It checks first that `docker`, `ssh`, `rsync`, `npm` and `cargo` are installed and that `apps/motw_rag/.env` and the index (`apps/motw_rag/data/chroma_db`, from `uv run ingest.py`) exist. After building, it asks whether to install the app into `/Applications` (and before replacing an existing copy). The desktop bundle is written to `apps/motw_rag/tauri-app/src-tauri/target/release/bundle/`.
