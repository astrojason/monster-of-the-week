import pytest

import llm
import tokens


@pytest.fixture(autouse=True)
def no_network(monkeypatch):
    """Tests never reach OpenAI or add to the real token tracker."""

    def blocked(*_a, **_k):
        raise AssertionError("test tried to call OpenAI")

    monkeypatch.setattr(llm, "client", blocked)
    monkeypatch.setattr(tokens, "get_used", lambda: 100)
    monkeypatch.setattr(tokens, "report", lambda count: [])
