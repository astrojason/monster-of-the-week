"""The ChromaDB index: keeping it in step with the vault, and hybrid retrieval over it."""

from collections.abc import Callable
from dataclasses import dataclass, field
from datetime import datetime, timezone
from pathlib import Path

import chromadb
from chromadb.api.shared_system_client import SharedSystemClient
from llama_index.core import VectorStoreIndex
from llama_index.core.llms import MockLLM
from llama_index.core.node_parser import SentenceSplitter
from llama_index.core.retrievers import QueryFusionRetriever
from llama_index.core.schema import Document, MetadataMode, TextNode
from llama_index.core.vector_stores.utils import metadata_dict_to_node
from llama_index.retrievers.bm25 import BM25Retriever
from llama_index.vector_stores.chroma import ChromaVectorStore

from errors import AppError
from notes import Note

EMBED_BATCH = 100
HIDDEN_METADATA = ["content_hash", "rel_path"]

Embed = Callable[[list[str]], tuple[list[list[float]], int]]


@dataclass
class SyncResult:
    added: list[str] = field(default_factory=list)
    changed: list[str] = field(default_factory=list)
    removed: list[str] = field(default_factory=list)
    chunks: int = 0
    tokens: int = 0


def to_nodes(notes: list[Note], chunk_size: int, chunk_overlap: int) -> list[TextNode]:
    docs = [
        Document(
            text=n.text,
            metadata={
                "title": n.title,
                "category": n.category,
                "rel_path": n.rel_path,
                "content_hash": n.content_hash,
            },
            excluded_embed_metadata_keys=HIDDEN_METADATA,
            excluded_llm_metadata_keys=HIDDEN_METADATA,
        )
        for n in notes
    ]
    splitter = SentenceSplitter(chunk_size=chunk_size, chunk_overlap=chunk_overlap)
    return splitter.get_nodes_from_documents(docs)


def sync_index(
    notes: list[Note],
    unreadable: list[str],
    embed: Embed,
    db_path: Path,
    collection_name: str,
    chunk_size: int,
    chunk_overlap: int,
    rebuild: bool = False,
) -> SyncResult:
    """Make the index match the notes. Unchanged notes are not re-embedded.

    Everything is embedded before anything is deleted, so a failed API call leaves
    the existing index intact. `unreadable` notes keep whatever was indexed before.
    """
    client = chromadb.PersistentClient(path=str(db_path))
    collection = client.get_or_create_collection(collection_name)
    stored = collection.get(include=["metadatas"])["metadatas"] or []
    indexed = {m["rel_path"]: m["content_hash"] for m in stored}
    current = {n.rel_path: n for n in notes}

    result = SyncResult(
        added=[p for p in current if p not in indexed],
        changed=[
            p for p, n in current.items()
            if p in indexed and (rebuild or indexed[p] != n.content_hash)
        ],
        removed=[p for p in indexed if p not in current and p not in unreadable],
    )

    nodes = to_nodes(
        [current[p] for p in result.added + result.changed], chunk_size, chunk_overlap
    )
    for i in range(0, len(nodes), EMBED_BATCH):
        batch = nodes[i : i + EMBED_BATCH]
        vectors, tokens = embed([n.get_content(MetadataMode.EMBED) for n in batch])
        result.tokens += tokens
        for node, vector in zip(batch, vectors, strict=True):
            node.embedding = vector

    stale = result.changed + result.removed
    if stale:
        collection.delete(where={"rel_path": {"$in": stale}})
    if nodes:
        ChromaVectorStore(chroma_collection=collection).add(nodes)
    result.chunks = collection.count()
    return result


def write_last_ingest(path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(datetime.now(timezone.utc).isoformat())


def read_last_ingest(path: Path) -> str | None:
    return path.read_text().strip() if path.exists() else None


def load_retriever(db_path: Path, collection_name: str, embed_model):
    """Vector + BM25 retrieval fused by reciprocal rank. Returns (retriever, nodes)."""
    not_indexed = AppError(
        "The vault has not been indexed yet. Run: uv run ingest.py", "not_indexed", 503
    )
    if not db_path.exists():
        raise not_indexed
    # ingest.py writes from another process; Chroma caches open databases per path.
    SharedSystemClient.clear_system_cache()
    client = chromadb.PersistentClient(path=str(db_path))
    if collection_name not in [c.name for c in client.list_collections()]:
        raise not_indexed
    collection = client.get_collection(collection_name)
    rows = collection.get(include=["documents", "metadatas"])
    if not rows["ids"]:
        raise not_indexed

    nodes = []
    for text, metadata in zip(rows["documents"], rows["metadatas"]):
        node = metadata_dict_to_node(metadata)
        node.set_content(text)
        nodes.append(node)

    vector_index = VectorStoreIndex.from_vector_store(
        ChromaVectorStore(chroma_collection=collection), embed_model=embed_model
    )
    top_k = min(10, len(nodes))
    retriever = QueryFusionRetriever(
        retrievers=[
            vector_index.as_retriever(similarity_top_k=top_k),
            BM25Retriever.from_defaults(nodes=nodes, similarity_top_k=top_k),
        ],
        llm=MockLLM(),  # only used to rewrite queries, which num_queries=1 turns off
        similarity_top_k=15,
        num_queries=1,
        mode="reciprocal_rerank",
        use_async=False,
    )
    return retriever, nodes
