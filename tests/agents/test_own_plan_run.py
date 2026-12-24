"""B0.25 R5: the plan's limit, seen by a whole run: two workers at work, one learns of the limit,
and no further call starts."""

import dataclasses
import json
import sys
from pathlib import Path

import pytest
from agent_kit import task
from api.gateway import claude_code

pytestmark = pytest.mark.database

PROGRAM = """
import os, sys
at = os.path.dirname(os.path.abspath(__file__))
sys.stdin.buffer.read()
with open(os.path.join(at, "calls.txt"), "a") as f:
    f.write("x")
print(open(os.path.join(at, "lines.jsonl")).read())
"""


def test_the_plans_limit_ends_the_run_and_no_call_follows(agents, tmp_path: Path):
    claude_code._paid.clear()
    claude_code._limited = 0.0
    (tmp_path / "claude.py").write_text(PROGRAM, "utf-8")
    lines = [
        {"type": "system", "subtype": "init", "apiKeySource": "none", "tools": []},
        {
            "type": "rate_limit_event",
            "rate_limit_info": {
                "status": "rejected",
                "isUsingOverage": False,
                "resetsAt": 4_070_908_800,
            },
        },
        {"type": "result", "is_error": True, "usage": {}},
    ]
    (tmp_path / "lines.jsonl").write_text("\n".join(map(json.dumps, lines)), "utf-8")
    agents.site()
    run = agents.start(task(title="One"), task(title="Two"))
    own = dataclasses.replace(
        agents.settings,
        ai_provider="claude-code",
        claude_program=(sys.executable, str(tmp_path / "claude.py")),
        job_lanes=1,
    )
    try:
        agents.work(**{k: getattr(own, k) for k in ("ai_provider", "claude_program", "job_lanes")})
    finally:
        claude_code._limited = 0.0
    shown = agents.shown(run)
    assert shown["state"] == "failed"
    assert shown["error"]["code"] == "server.gateway.plan_limit"
    assert {t["error"]["code"] for t in shown["tasks"]} == {"server.gateway.plan_limit"}
    assert (tmp_path / "calls.txt").read_text() == "x"
    assert shown["usage"]["tokens"] == 0
    # The screen names the model that did the work, not the one set up now.
    assert shown["own_plan"] is True and shown["test_model"] is False
