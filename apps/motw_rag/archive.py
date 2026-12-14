"""The loaded index, and answering questions from it. Shared by server.py and query.py."""

import random
from collections.abc import Iterator

from llama_index.core.schema import MetadataMode
from llama_index.embeddings.openai import OpenAIEmbedding

import config
import llm
import prompts
from index import load_retriever


class Archive:
    def __init__(self):
        llm.client()  # fail now, with a clear message, if the API key is missing
        embed_model = OpenAIEmbedding(model=config.EMBED_MODEL, api_key=config.OPENAI_API_KEY)
        self.retriever, self.nodes = load_retriever(
            config.CHROMA_DB_PATH, config.COLLECTION, embed_model
        )

    def ask(self, question: str) -> tuple[list[dict], Iterator[str | int]]:
        """The excerpts used, best first, and the answer as it streams (see llm.stream)."""
        hits = self.retriever.retrieve(question)
        context = "\n\n".join(h.node.get_content(MetadataMode.LLM) for h in hits)
        sources = [
            {
                "title": h.node.metadata["title"],
                "category": h.node.metadata["category"],
                "rel_path": h.node.metadata["rel_path"],
                "text": h.node.get_content(MetadataMode.NONE)[:300],
            }
            for h in hits
        ]
        return sources, llm.stream(prompts.question(context, question))

    def sample(self, count: int = 20) -> str:
        picked = random.sample(self.nodes, min(count, len(self.nodes)))
        return "\n\n---\n\n".join(n.get_content(MetadataMode.NONE)[:400] for n in picked)
