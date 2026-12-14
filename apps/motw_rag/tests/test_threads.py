import pytest

import threads
from errors import AppError
from models import Thread


def thread(title, **kw):
    return Thread(title=title, description="d: [x]", hunters=[{"name": "Alma", "role": "stake"}], **kw)


def test_round_trip():
    saved, added = threads.add([], [thread("The Church"), thread("The Glass")])
    assert added == 2 and threads.parse(threads.render(saved)) == saved


def test_add_skips_same_title_and_keeps_ids_unique():
    first, _ = threads.add([], [thread("The Church!")])
    merged, added = threads.add(first, [thread("the church!"), thread("The Church?")])
    assert added == 1
    assert [t.id for t in merged] == ["thread-the-church", "thread-the-church-2"]


def test_set_status():
    saved, _ = threads.add([], [thread("A")])
    assert threads.set_status(saved, "thread-a", "resolved")[0].status == "resolved"
    with pytest.raises(AppError, match="not found"):
        threads.set_status(saved, "nope", "resolved")


@pytest.mark.parametrize(
    "content", ["# my own notes", "---\nthreads: [\n---\n", "---\nfoo: 1\n---\n", "---\nthreads:\n- x\n---\n"]
)
def test_malformed_file_is_an_error_not_an_empty_list(content):
    with pytest.raises(AppError, match="can't be read"):
        threads.parse(content)


def test_empty_file_has_no_threads():
    assert threads.parse("") == []
