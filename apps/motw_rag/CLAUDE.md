# CLAUDE.md

Keeper's Files: RAG over a Monster of the Week Obsidian vault. See README.md for how it fits together.

## Stack

Python (uv) + FastAPI + LlamaIndex + ChromaDB + OpenAI. Desktop UI in `tauri-app/`: vanilla JS, Vite, Tauri 2.

## Rules

- Work is not complete until `uv run pytest`, `npm test` and `cargo test` pass, the server starts
  cleanly, and queries return grounded answers. Write tests before new features.
- The desktop UI's tests (`apps/motw_rag/tauri-app`, `npm test`) run in Vitest with jsdom; Tauri's `invoke` and the API module are mocked. For real CRAP scores run `npm run coverage` there, then `fallow health --coverage coverage/coverage-final.json`.
- Tests never call OpenAI or the token tracker (`tests/conftest.py` blocks both).
- Nothing fails silently. Raise `AppError`; the server returns `{"error": {"code", "message"}}`.
  In the UI use `toastError`, `errorBlock` and `busy` from `tauri-app/src/ui.js`.
- The server never reads or writes the vault. Note text goes through the desktop app, and
  `saveNotes` asks before replacing a note.
- No inline `style` attributes in the UI: the packaged app's CSP blocks them.

## Look

After the book's interior: black torn-edge bands, off-white paper, rough condensed capitals in mixed
sizes, serif text, checkboxes, one red for actions. All artwork is original; don't add Evil Hat's
logo or art.

## Versioning

`VERSION` is the only place the version lives; the version link in the header and the bundle read it. Bump it in any
commit that changes the app, not for docs, scripts or tests alone.

## TODO.md

Add an entry before starting a bug, feature or enhancement. Remove it once committed.
