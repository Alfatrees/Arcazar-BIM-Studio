"""B0.29 R9; V4: each call carries the model, the thought and the length that were chosen, for the
team or for one agent, and the record of the run says which model worked."""

import pytest
from agent_kit import task
from provider_kit import choose, uses

pytestmark = pytest.mark.database


def carried(body):
    return body["model"], body["output_config"]["effort"], body["max_tokens"]


def test_each_call_carries_what_was_chosen_for_the_team(paid):
    paid.provider.content = uses("task.finish", summary="Done.")
    choose(paid.a, model="claude-sonnet-5-6", thought="high", reply_tokens=3000)
    shown = paid.run(task("rule-adviser", "What may be built"))
    assert [carried(m) for m in paid.provider.messages] == [("claude-sonnet-5-6", "high", 3000)]
    assert shown["usage"]["models"] == ["claude-sonnet-5-6"]


def test_what_is_not_chosen_is_as_the_server_has_it(paid):
    paid.provider.content = uses("task.finish", summary="Done.")
    choose(paid.a, model=None, thought=None, reply_tokens=None)
    paid.run(task("rule-adviser", "What may be built"))
    assert [carried(m) for m in paid.provider.messages] == [("claude-opus-5-6", "medium", 8000)]


def test_the_conversation_is_as_the_provider_wants_it(paid):
    answers = [uses("rules.table"), uses("task.finish", summary="Done.")]
    paid.provider.answers = answers
    paid.run(task("rule-adviser", "What may be built"))
    first, second = paid.provider.messages
    assert first["stream"] is True and "temperature" not in first and "tool_choice" not in first
    assert [m["role"] for m in first["messages"]] == ["user"]
    names = {t["name"] for t in first["tools"]}
    assert "rules-table" in names and not any("." in n for n in names)
    assert [m["role"] for m in second["messages"]] == ["user", "assistant", "user"]
    (use,) = [b for b in second["messages"][1]["content"] if b["type"] == "tool_use"]
    (result,) = second["messages"][2]["content"]
    assert (use["name"], result["type"]) == ("rules-table", "tool_result")
    assert result["tool_use_id"] == use["id"] and not result.get("is_error")


def test_a_result_goes_to_its_own_call_of_two_of_one_tool(paid):
    """The first of two calls of one tool left no result: the second's is not taken for its."""
    from api.gateway.claude_api import _messages

    calls = [{"tool": "rules.table", "arguments": {}}, {"tool": "rules.table", "arguments": {}}]
    said = [
        {"role": "user", "text": "Task"},
        {"role": "agent", "text": "", "calls": calls},
        {
            "role": "results",
            "results": [{"call": 2, "tool": "rules.table", "ok": True, "content": "of the second"}],
        },
    ]
    first, second = _messages(said)[2]["content"]
    assert first["is_error"] and first["content"] == "This was not carried out."
    assert second["content"] == "of the second" and "is_error" not in second


def test_two_calls_of_one_tool_each_have_their_own_result(paid):
    """As the engine hands them over: an unknown tool's refusal stands with its own call."""
    twice = uses("rules.table") + uses("rules.table", nonsense=1)
    paid.provider.answers = [twice, uses("task.finish", summary="Done.")]
    paid.run(task("rule-adviser", "What may be built"))
    first, second = paid.provider.messages[1]["messages"][2]["content"]
    assert not first.get("is_error") and second["is_error"]


def test_the_second_model_answers_when_the_first_is_down(paid):
    paid.provider.content = uses("task.finish", summary="Done.")
    choose(paid.a, spare="claude-sonnet-5-6")
    paid.provider.down_models = {"claude-opus-5-6"}
    shown = paid.run(task("rule-adviser", "What may be built"))
    assert [m["model"] for m in paid.provider.messages] == ["claude-opus-5-6", "claude-sonnet-5-6"]
    assert shown["tasks"][0]["error"] is None
    assert shown["usage"]["models"] == ["claude-sonnet-5-6"]
    rows = paid.env.admin("SELECT model, rupees::text AS r FROM app.ai_spending ORDER BY model")
    # (300 x 2 + 100 x 10) / 1,000,000 x 100 = 0.16; the first was not reached and used nothing.
    assert [(r["model"], float(r["r"])) for r in rows] == [
        ("claude-opus-5-6", 0.0),
        ("claude-sonnet-5-6", 0.16),
    ]


def test_a_long_question_to_haiku_has_its_own_price():
    from api.gateway import prices

    # Up to 100,000 tokens 0.10 and 0.50 dollars a million, beyond it 0.50 and 2.50.
    assert float(prices.dollars("claude-haiku-5-5", 100_000, 1000)) == pytest.approx(0.0105)
    assert float(prices.dollars("claude-haiku-5-5", 100_001, 1000)) == pytest.approx(0.0525005)


def test_the_page_is_told_which_models_there_are(paid):
    found = paid.a.ok("GET", "/ai/settings")
    models = {m["id"]: m for m in found["models"]}
    assert set(models) == {
        "claude-fable-5-2",
        "claude-opus-5-6",
        "claude-sonnet-5-6",
        "claude-haiku-5-5",
    }
    # Rupees for a million tokens: 4 and 20 dollars at 100 rupees.
    opus = models["claude-opus-5-6"]
    assert (opus["rupees_in"], opus["rupees_out"]) == (400, 2000)
    assert found["pays"] == "key" and found["caps"]["confirmed_at"] is not None


def test_one_agent_has_its_own_model_thought_and_length(paid):
    """In its workspace, with its versions; the others keep what is chosen for the team."""
    path = f"/projects/{paid.project}/agents/rule-adviser/workspace"
    now = paid.a.ok("GET", path)["agent"]
    kept = {k: now[k] for k in ("method", "rules", "tools", "steps", "tokens")}
    mine = {"model": "claude-haiku-5-5", "thought": "low", "reply_tokens": 2000}
    body = {**kept, "base": now["number"], "enabled": True}
    saved = paid.a.ok("PUT", path, json={**body, **mine})["agent"]
    assert {k: saved[k] for k in mine} == mine
    paid.provider.content = uses("task.finish", summary="Done.")
    paid.run(task("rule-adviser", "What may be built"))
    assert [carried(m) for m in paid.provider.messages] == [("claude-haiku-5-5", "low", 2000)]
    # A page that does not know these choices leaves them as they are.
    again = paid.a.ok("PUT", path, json={**body, "base": saved["number"], "method": "Another."})
    assert {k: again["agent"][k] for k in mine} == mine
    versions = paid.a.ok("GET", path)["versions"]
    assert [v["changed"] for v in versions] == [
        ["method"],
        ["model", "thought", "reply_tokens"],
        [],
    ]
    for change in ({"model": "another"}, {"thought": "much"}, {"reply_tokens": 32_001}):
        body2 = {**body, **mine, "base": again["agent"]["number"], **change}
        assert paid.a("PUT", path, json=body2).status_code == 422, change


def test_a_plan_is_asked_for_the_model_that_was_chosen(monkeypatch):
    """Without a program: what it would be started with."""
    from dataclasses import replace

    from api.config import Settings
    from api.gateway import claude_code

    here = Settings("postgresql://x@127.0.0.1/x", "i", "a", "", "local:/x", ())
    chosen = replace(here, claude_model="claude-sonnet-5-6", claude_thought="high")
    seen = {}

    class Stop(Exception):
        pass

    def started(line, **more):
        seen.update(line=line, env=more["env"])
        raise Stop

    monkeypatch.setattr(claude_code.subprocess, "Popen", started)
    monkeypatch.setattr(claude_code, "_found", lambda name: name)
    for settings in (replace(chosen, claude_reply=5000), here):
        with pytest.raises(Exception):  # noqa: B017 - ours, or what the adapter makes of it
            claude_code.ClaudeCode(settings)._run("s", "t", {}, [], __import__("threading").Event())
        line = seen["line"]
        if settings is here:
            assert "--effort" not in line and line[line.index("--model") + 1] == "opus"
            assert seen["env"]["CLAUDE_CODE_MAX_OUTPUT_TOKENS"] == "16000"
        else:
            assert line[line.index("--model") + 1] == "claude-sonnet-5-6"
            assert line[line.index("--effort") + 1] == "high"
            assert seen["env"]["CLAUDE_CODE_MAX_OUTPUT_TOKENS"] == "5000"
