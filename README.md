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
cd apps/motw_rag
scripts/deploy_to_server.sh   # build the server image and deploy it to astroserver
scripts/build_desktop.sh      # build Keeper's Files.app
```

`deploy_to_server.sh` needs `apps/motw_rag/.env` and an index (`uv run ingest.py`) first.
