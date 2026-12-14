"""Every setting in one place. Override any of them in the environment or .env."""

import os
from pathlib import Path

from dotenv import load_dotenv

PROJECT_ROOT = Path(__file__).parent
load_dotenv(PROJECT_ROOT / ".env")

OPENAI_API_KEY = os.getenv("OPENAI_API_KEY")
CHAT_MODEL = "gpt-4o-mini"
EMBED_MODEL = "text-embedding-3-small"

OBSIDIAN_VAULT = Path(
    os.getenv("OBSIDIAN_VAULT", "/Users/jasonsylvester/Documents/Obsidian/Monster of the Week")
)
# Scratch work and analysis of the Keeper's own performance: not campaign facts.
EXCLUDE_DIRS = [
    "ZZ_Workbench",
    "00 To Process/LLM Chats",
    "03 Story/Sessions/Keeper Reviews",
]

DATA_DIR = PROJECT_ROOT / "data"
CHROMA_DB_PATH = DATA_DIR / "chroma_db"
LAST_INGEST_PATH = DATA_DIR / "last_ingest.txt"
COLLECTION = "motw_campaign"
CHUNK_SIZE = 512
CHUNK_OVERLAP = 50

# 127.0.0.1 keeps the unauthenticated API on this machine; the Docker image sets 0.0.0.0.
HOST = os.getenv("HOST", "127.0.0.1")
PORT = int(os.getenv("PORT", "8766"))  # dnd_rag uses 8765

# Daily OpenAI budget, shared with dnd_rag and the other tools.
TRACKER_URL = "https://token-tracker-roan.vercel.app/api/tokens"
DAILY_LIMIT = 250_000
