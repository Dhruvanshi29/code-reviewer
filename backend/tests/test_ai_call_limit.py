from types import SimpleNamespace

import pytest

import services.groq_config as llm


def test_ai_calls_stop_at_the_hourly_limit(monkeypatch):
    sent = []

    def create(**_):
        sent.append(1)
        return SimpleNamespace(choices=[SimpleNamespace(message=SimpleNamespace(content="ok"))])

    provider = llm._Provider("t", "k", "http://x", "m")
    provider._client = SimpleNamespace(chat=SimpleNamespace(completions=SimpleNamespace(create=create)))
    completions = llm._FailoverCompletions([provider])
    monkeypatch.setattr(llm, "MAX_CALLS_PER_HOUR", 3)
    clock = [0.0]
    monkeypatch.setattr(llm.time, "monotonic", lambda: clock[0])

    for _ in range(3):
        completions.create(messages=[])
    with pytest.raises(llm.LLMUnavailableError, match="limit for this hour"):
        completions.create(messages=[])
    assert len(sent) == 3

    clock[0] = 3600.0
    completions.create(messages=[])
    assert len(sent) == 4
