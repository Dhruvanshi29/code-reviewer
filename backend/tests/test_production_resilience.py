"""Regressions for the failures that took the hosted app down."""
from __future__ import annotations

from pathlib import Path
from types import SimpleNamespace

import pytest

import main
from models import FileEntry, ReviewResponse
from services import groq_config
from services.auto_fix_engine import generate_auto_fix
from services.groq_config import GROQ_URL, NVIDIA_URL, LLMUnavailableError
from services.security_foundation import mask_secrets, unmask_secrets
from services.static_graph import build_static_graph, dependents_of
from services.static_review import static_review


def _reply(content):
    return SimpleNamespace(choices=[SimpleNamespace(message=SimpleNamespace(content=content))], usage=None)


class _ApiError(Exception):
    def __init__(self, status_code, message):
        super().__init__(message)
        self.status_code = status_code


def _fake_provider(name, model, behaviour, available=()):
    """`behaviour(model)` returns a reply or raises, like a real endpoint."""
    provider = groq_config._Provider(name, "key", "https://example.invalid", model)
    provider._client = SimpleNamespace(
        chat=SimpleNamespace(completions=SimpleNamespace(create=lambda model, **_: behaviour(model))),
        models=SimpleNamespace(list=lambda: SimpleNamespace(data=[SimpleNamespace(id=m) for m in available])),
    )
    return provider


@pytest.fixture
def llm_env(monkeypatch):
    for prefix in ("NVIDIA", "LLM", "GROQ"):
        for suffix in ("API_KEY", "BASE_URL", "MODEL"):
            monkeypatch.delenv(f"{prefix}_{suffix}", raising=False)
    monkeypatch.delenv("USE_MOCK", raising=False)
    return monkeypatch


def test_groq_key_is_not_sent_to_nvidia(llm_env):
    llm_env.setenv("GROQ_API_KEY", "gsk_example")
    [provider] = groq_config.load_providers()
    assert provider.base_url == GROQ_URL
    assert provider.model == groq_config.GROQ_MODEL


def test_nvidia_key_in_groq_variable_uses_nvidia(llm_env):
    llm_env.setenv("GROQ_API_KEY", "nvapi-example")
    [provider] = groq_config.load_providers()
    assert provider.base_url == NVIDIA_URL


def test_placeholder_keys_are_ignored(llm_env):
    llm_env.setenv("NVIDIA_API_KEY", "your-nvidia-api-key-here")
    assert groq_config.load_providers() == []


def test_mock_mode_defaults_to_off_when_a_key_exists(llm_env):
    llm_env.setattr(groq_config, "PROVIDERS", [object()])
    assert groq_config._resolve_use_mock() is False
    llm_env.setattr(groq_config, "PROVIDERS", [])
    assert groq_config._resolve_use_mock() is True


def test_retired_model_is_replaced_and_remembered():
    calls = []

    def behaviour(model):
        calls.append(model)
        if model == "old":
            raise _ApiError(400, "The model `old` has been decommissioned")
        return _reply("ok")

    provider = _fake_provider("groq", "old", behaviour, ["whisper-large", "misc-chat", "openai/gpt-oss-120b"])
    completions = groq_config._FailoverCompletions([provider])
    assert completions.create(messages=[]).choices[0].message.content == "ok"
    completions.create(messages=[])
    assert calls == ["old", "openai/gpt-oss-120b", "openai/gpt-oss-120b"]


def test_failover_to_next_provider_then_clear_error():
    def rejected(_model):
        raise _ApiError(401, "Invalid API Key")

    good = _fake_provider("nvidia", "m", lambda _m: _reply("ok"))
    bad = _fake_provider("groq", "m", rejected)
    assert groq_config._FailoverCompletions([bad, good]).create(messages=[]).choices[0].message.content == "ok"
    with pytest.raises(LLMUnavailableError):
        groq_config._FailoverCompletions([bad]).create(messages=[])


def test_json_with_code_fences_inside_a_value():
    payload = groq_config.extract_json_payload('```json\n{"fixed_code": "```py\\nx\\n```"}\n```')
    assert payload == {"fixed_code": "```py\nx\n```"}


def _use_live_mode(monkeypatch, behaviour):
    completions = groq_config._FailoverCompletions([_fake_provider("nvidia", "m", behaviour)])
    fake = SimpleNamespace(chat=SimpleNamespace(completions=completions))
    monkeypatch.setattr(main, "USE_MOCK", False)
    monkeypatch.setattr(main, "client", fake)
    monkeypatch.setattr(main.LLM_BREAKER, "_failures", 0)


def _down(_model):
    raise _ApiError(401, "Invalid API Key")


def test_review_falls_back_to_labelled_static_checks(client, monkeypatch):
    _use_live_mode(monkeypatch, _down)
    body = client.post("/review", json={"code": "try:\n    x = eval(y)\nexcept:\n    pass\n", "language": "python"})
    assert body.status_code == 200
    data = body.json()
    assert data["engine"] == "static"
    assert {i["line"] for i in data["issues"]} == {2, 3}


def test_review_survives_untidy_model_output(client, monkeypatch):
    raw = (
        '{"overall_score": 14, "scores": {"bugs": "7"}, "issues": ['
        '{"line": "3", "category": "Security Vulnerability", "severity": "critical", "problem": "p"},'
        '{"category": "???"}, "junk"]}'
    )
    _use_live_mode(monkeypatch, lambda _m: _reply(raw))
    data = client.post("/review", json={"code": "print('untidy')", "language": "python"}).json()
    assert data["engine"] == "ai" and data["overall_score"] == 10
    assert [(i["line"], i["category"], i["severity"]) for i in data["issues"]] == [(3, "Security", "High")]


def test_repository_engine_reports_outage_instead_of_inventing(client, monkeypatch):
    _use_live_mode(monkeypatch, _down)
    files = [{"name": "a.py", "content": "x = 1"}]
    for route in ("/repo/architecture", "/repo/technical-debt", "/repo/roadmap"):
        response = client.post(route, json={"files": files, "intelligence": {}})
        assert response.status_code == 503, route
    fix = client.post("/apply-fix", json={"code": "x = 1", "issue": {"line": 1}})
    assert fix.status_code == 503


def test_auto_fix_keeps_the_users_secrets(monkeypatch):
    code = 'password = get_password()\napi_key = "abcd1234efgh"\nx = 1\n'
    seen = {}

    def create(**kwargs):
        seen["prompt"] = kwargs["messages"][0]["content"]
        masked, _ = mask_secrets(code)
        return _reply(f"COMMIT: fix\n```\n{masked.replace('x = 1', 'x = 2')}```")

    fake = SimpleNamespace(chat=SimpleNamespace(completions=SimpleNamespace(create=create)))
    result = generate_auto_fix(code, {"line": 3, "problem": "p"}, False, fake)
    assert "abcd1234efgh" not in seen["prompt"]
    assert result["fixed_code"] == code.replace("x = 1", "x = 2")


def test_mask_round_trip():
    code = "token = 'aaaaaaaa'\nurl = 'postgres://admin:hunter2@host/db'\n"
    masked, originals = mask_secrets(code)
    assert "aaaaaaaa" not in masked and "hunter2" not in masked
    assert unmask_secrets(masked, originals) == code


def test_static_graph_resolves_python_js_and_java():
    graph = build_static_graph([
        FileEntry(name="app/main.py", content="import os\nfrom app.db import get\nfrom . import util\n"),
        FileEntry(name="app/db.py", content="import sqlalchemy\n"),
        FileEntry(name="app/util.py", content="from .db import get\n"),
        FileEntry(name="web/index.ts", content="import { a } from './lib'\nimport React from 'react'\n"),
        FileEntry(name="web/lib/index.ts", content=""),
        FileEntry(name="src/game/Main.java", content="import game.Player;\n"),
        FileEntry(name="src/game/Player.java", content=""),
    ])
    assert graph["imports"] == {
        "app/main.py": ["app/db.py", "app/util.py"],
        "app/util.py": ["app/db.py"],
        "web/index.ts": ["web/lib/index.ts"],
        "src/game/Main.java": ["src/game/Player.java"],
    }
    assert "sqlalchemy" in graph["dependencies"]["app/db.py"]
    assert dependents_of("app/db.py", graph["imports"]) == ["app/main.py", "app/util.py"]


@pytest.mark.parametrize("language,code", [
    ("python", "def f(:\n"), ("javascript", "var a = `x`"), ("unknown", ""), ("rust", "// TODO: x"),
])
def test_static_review_always_fits_the_response_model(language, code):
    ReviewResponse(**static_review(code, language))


def test_static_review_does_not_flag_safe_code():
    code = "def total(items):\n    return sum(items)\n\ncur.execute('SELECT a FROM t WHERE id = ?', (x,))\n"
    assert static_review(code, "python")["issues"] == []


def test_sse_keeps_line_breaks():
    assert main._sse("a\n\nb") == "data: a\ndata: \ndata: b\n\n"


def test_knowledge_graph_and_search_need_no_ai(client, monkeypatch):
    from services import groq_config

    def refuse(*_args, **_kwargs):
        raise AssertionError("the knowledge graph must not call the AI")

    monkeypatch.setattr(groq_config.client.chat.completions, "create", refuse)
    files = [
        {"name": "app/db.py", "content": "def connect():\n    return 1\n"},
        {"name": "app/api.py", "content": "from app.db import connect\n\n@app.get('/users')\ndef users():\n    return connect()\n"},
        {"name": "java/A.java", "content": "import java.B;\nclass A {}\n"},
        {"name": "java/B.java", "content": "class B {}\n"},
    ]
    response = client.post("/platform/knowledge-graph/build", json={"repository_key": "no-ai", "files": files})
    assert response.status_code == 200, response.text
    summary = response.json()["summary"]
    assert summary["critical_files"] == ["app/db.py", "java/B.java"]
    assert summary["important_apis"] == ["GET /users"]
    assert summary["edge_counts"]["imports"] >= 2


def test_goal_driven_engines_see_the_files(monkeypatch):
    from types import SimpleNamespace

    from services import decision_analyzer, migration_planner, refactoring_simulator

    seen = []

    def create(**kwargs):
        seen.append(kwargs["messages"][0]["content"])
        return SimpleNamespace(choices=[SimpleNamespace(message=SimpleNamespace(content='{"ok": true}'))])

    fake = SimpleNamespace(chat=SimpleNamespace(completions=SimpleNamespace(create=create)))
    files = [SimpleNamespace(name="billing/invoice.py", content="TAX = 0.2\n")]
    for module, run in (
        (decision_analyzer, decision_analyzer.DecisionAnalyzerEngine.analyze_decision),
        (migration_planner, migration_planner.MigrationPlannerEngine.plan_migration),
        (refactoring_simulator, refactoring_simulator.RefactoringSimulatorEngine.simulate_refactoring),
    ):
        monkeypatch.setattr(module, "USE_MOCK", False)
        monkeypatch.setattr(module, "client", fake)
        run("Split the billing code", files)
    assert len(seen) == 3
    assert all("billing/invoice.py" in p and "TAX = 0.2" in p for p in seen)


def test_unreachable_database_uses_temporary_storage(monkeypatch):
    import platform_db

    monkeypatch.setattr(platform_db.time, "sleep", lambda _s: None)
    engine, fallback = platform_db.open_database("postgres://u:p@127.0.0.1:1/gone")
    assert fallback and engine.dialect.name == "sqlite"
    engine, fallback = platform_db.open_database("sqlite://")
    assert not fallback


def test_cors_origin_trailing_slash_is_ignored(monkeypatch):
    from app_config import AppSettings

    monkeypatch.setenv("CORS_ORIGINS", "https://app.example.com/, http://localhost:5173")
    assert AppSettings().cors_origins == ["https://app.example.com", "http://localhost:5173"]


@pytest.mark.parametrize("pasted", ['"nvapi-abc"', "NVIDIA_API_KEY=nvapi-abc", " 'nvapi-abc'\n", 'NVIDIA_API_KEY="nvapi-abc"'])
def test_pasted_key_is_cleaned(monkeypatch, pasted):
    for name in ("NVIDIA", "LLM", "GROQ"):
        for suffix in ("API_KEY", "BASE_URL", "MODEL"):
            monkeypatch.delenv(f"{name}_{suffix}", raising=False)
    monkeypatch.setenv("NVIDIA_API_KEY", pasted)
    (provider,) = groq_config.load_providers()
    assert (provider.api_key, provider.base_url) == ("nvapi-abc", NVIDIA_URL)


def _fix_client(*replies):
    queue = list(replies)
    create = lambda **_kwargs: _reply(queue.pop(0))  # noqa: E731
    return SimpleNamespace(chat=SimpleNamespace(completions=SimpleNamespace(create=create)))


@pytest.mark.parametrize("fixed", [
    'print("a \\"quoted\\" {x}")\n\nprint(\'\\n\')\n',
    "# Readme\n\n```bash\nrun\n```\n\nDone\n",
])
def test_auto_fix_reads_plain_text_files(fixed):
    reply = f"COMMIT: fix: quote it\n```python\n{fixed}```"
    result = generate_auto_fix("print(1)\n", {"problem": "p"}, False, _fix_client(reply))
    assert (result["fixed_code"], result["commit_message"]) == (fixed, "fix: quote it")


def test_auto_fix_retries_an_unusable_reply_once():
    cut_off = "COMMIT: fix\n```\nx = 2"
    good = cut_off + "\n```"
    assert generate_auto_fix("x = 1", {}, False, _fix_client(cut_off, good))["fixed_code"] == "x = 2"
    with pytest.raises(LLMUnavailableError):
        generate_auto_fix("x = 1", {}, False, _fix_client(cut_off, ""))


def test_review_asks_for_strict_json(monkeypatch):
    """Without it the model answers big projects with an essay instead of JSON."""
    seen = {}

    def create(**kwargs):
        seen.update(kwargs)
        return _reply('{"overall_score": 4, "language": "Python", "summary": "ok", "scores": {}, "issues": []}')

    monkeypatch.setattr(main, "client", SimpleNamespace(chat=SimpleNamespace(completions=SimpleNamespace(create=create))))
    monkeypatch.setattr(main, "cache_get", lambda _: None)
    monkeypatch.setattr(main, "cache_put", lambda *_: None)

    main.call_groq_review("print(1)", "Python", None, None)

    assert seen["response_format"] == {"type": "json_object"}


def test_every_json_analysis_sends_its_answer_shape():
    services = Path(groq_config.__file__).parent
    for path in services.glob("*.py"):
        source = path.read_text(encoding="utf-8")
        if path.name != "groq_config.py" and "extract_json_payload(" in source:
            assert source.count("completions.create(") == source.count("response_format=reply_format("), path.name


def test_answer_shape_is_only_sent_to_providers_that_support_it(monkeypatch):
    sent = {}
    for url in (NVIDIA_URL, GROQ_URL):
        provider = groq_config._Provider("p", "key", url, "m")
        create = lambda url=url, **kwargs: sent.update({url: kwargs["response_format"]["type"]}) or _reply("{}")
        provider._client = SimpleNamespace(chat=SimpleNamespace(completions=SimpleNamespace(create=create)))
        groq_config._FailoverCompletions([provider]).create(messages=[], response_format=groq_config.reply_format(ReviewResponse))

    assert sent == {NVIDIA_URL: "json_schema", GROQ_URL: "json_object"}


def test_wrong_shape_gives_a_readable_error():
    with pytest.raises(main.ValidationError) as caught:
        ReviewResponse(**{"nope": 1})

    error = main._service_http_exception(caught.value)

    assert error.status_code == 502
    assert error.detail == main.UNREADABLE_REPLY


def test_graph_points_at_the_definition_not_the_first_mention():
    from services.knowledge_graph import build_repository_knowledge_graph

    graph = build_repository_knowledge_graph(repository_key="k", repository_url=None, files=[
        FileEntry(name="a.py", content="def first():\n    return second()\n\n\ndef second():\n    return 1\n"),
        FileEntry(name="b.ts", content="run()\n\n\nexport function run() {}\n"),
    ])

    lines = {node.name: node.line_start for node in graph.nodes if node.type == "function"}
    assert lines == {"first": 1, "second": 5, "run": 4}
