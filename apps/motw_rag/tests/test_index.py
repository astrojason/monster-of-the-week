import pytest
from llama_index.core.embeddings import MockEmbedding

from errors import AppError
from index import load_retriever, sync_index
from notes import prepare


def fake_embed(texts):
    return [[float(len(t)), 1.0, 0.5] for t in texts], len(texts)


def sync(db, notes, unreadable=(), embed=fake_embed, **kw):
    return sync_index(notes, list(unreadable), embed, db, "test", 512, 50, **kw)


def titles(db):
    _, nodes = load_retriever(db, "test", MockEmbedding(embed_dim=3))
    return sorted((n.metadata["title"], n.get_content().split("\n")[-1]) for n in nodes)


def test_sync_adds_updates_removes_and_skips_unchanged(tmp_path):
    a, b = prepare("a.md", "Amherst"), prepare("b.md", "Benny")
    assert sync(tmp_path, [a, b]).added == ["a.md", "b.md"]
    again = sync(tmp_path, [a, b])
    assert (again.added, again.changed, again.removed, again.tokens) == ([], [], [], 0)

    result = sync(tmp_path, [prepare("a.md", "Amherst is dead")])
    assert (result.changed, result.removed) == (["a.md"], ["b.md"])
    assert titles(tmp_path) == [("a", "Amherst is dead")]


def test_unreadable_notes_keep_their_old_entry(tmp_path):
    a, b = prepare("a.md", "Amherst"), prepare("b.md", "Benny")
    sync(tmp_path, [a, b])
    assert sync(tmp_path, [a], unreadable=["b.md"]).removed == []
    assert len(titles(tmp_path)) == 2


def test_failed_embedding_leaves_index_intact(tmp_path):
    a = prepare("a.md", "Amherst")
    sync(tmp_path, [a])

    def broken(_texts):
        raise AppError("down")

    with pytest.raises(AppError):
        sync(tmp_path, [a], embed=broken, rebuild=True)
    assert titles(tmp_path) == [("a", "Amherst")]


def test_retriever_returns_each_chunk_once(tmp_path):
    sync(tmp_path, [prepare("a.md", "Father Amherst preaches"), prepare("b.md", "Benny sneaks in")])
    retriever, _ = load_retriever(tmp_path, "test", MockEmbedding(embed_dim=3))
    hits = retriever.retrieve("Amherst")
    assert sorted(h.node.metadata["title"] for h in hits) == ["a", "b"]


def test_no_index_is_a_clear_error(tmp_path):
    with pytest.raises(AppError, match="ingest.py"):
        load_retriever(tmp_path / "none", "test", MockEmbedding(embed_dim=3))
