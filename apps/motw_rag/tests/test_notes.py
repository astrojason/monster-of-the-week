import errno

import pytest

from errors import AppError
from notes import category_for, clean_obsidian_syntax, load_vault, prepare, table_to_prose


def test_wikilinks_embeds_and_callouts_become_plain_text():
    text = "[[Father Amherst|the preacher]] at [[Church]] ![[map.png]]\n> [!warning] Glass"
    assert clean_obsidian_syntax(text) == (
        "the preacher at Church (embedded file: map.png)\nwarning: Glass"
    )


def test_tables_become_prose_and_keep_columns_aligned_past_empty_cells():
    table = "before\n| Name | Type | Harm |\n|---|:---:|---|\n| Ghost | | 2 |\nafter"
    assert table_to_prose(table) == "before\nName: Ghost | Harm: 2\nafter"


def test_lone_pipe_is_not_mistaken_for_a_table():
    assert table_to_prose("roll 2d6 | +Sharp\nnext") == "roll 2d6 | +Sharp\nnext"


def test_category_drops_folder_number():
    assert category_for("03 Story/Sessions/x.md") == "Story / Sessions"
    assert category_for("x.md") == "General"


def test_prepare_adds_title_and_breadcrumb():
    note = prepare("03 Story/2026-12-06.md", "The glass broke.")
    assert note.text == "# 2026-12-06\nCategory: Story\n\nThe glass broke."


def test_load_vault_skips_hidden_and_excluded(tmp_path):
    for rel in ["a.md", ".obsidian/b.md", "ZZ_Workbench/c.md", "blank.md"]:
        (tmp_path / rel).parent.mkdir(exist_ok=True)
        (tmp_path / rel).write_text("" if rel == "blank.md" else "text")
    notes, locked = load_vault(tmp_path, ["ZZ_Workbench"])
    assert [n.rel_path for n in notes] == ["a.md"] and locked == []


def test_load_vault_reports_locked_files(tmp_path, monkeypatch):
    (tmp_path / "a.md").write_text("x")

    def locked(*_a, **_k):
        raise OSError(errno.EDEADLK, "locked")

    monkeypatch.setattr("pathlib.Path.read_text", locked)
    assert load_vault(tmp_path, [], delays=()) == ([], ["a.md"])


def test_missing_or_empty_vault_is_an_error(tmp_path):
    with pytest.raises(AppError, match="not found"):
        load_vault(tmp_path / "nope", [])
    with pytest.raises(AppError, match="No notes"):
        load_vault(tmp_path, [])
