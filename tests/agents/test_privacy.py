"""B0.29 V7: what the AI of a project sends, keeps and did (R14 to R16)."""

import asyncio
import csv
import io
import json
import sys
import time
from concurrent.futures import ThreadPoolExecutor

import httpx
import pytest
from agent_kit import ADD, Assistant, call, finish, massing, says, task
from provider_kit import KEY, SEAL, uses
from server_kit import create_project

pytestmark = pytest.mark.database

AGENT = "massing-designer"
WISH = "A house for the invented Rosewood family"
TOLD = "Rosewood wants the garden on the east"
OFF = "server.gateway.project_off"


def at(agents, *more):
    return "/".join([f"/projects/{agents.project}", *more])


def privacy(agents):
    return agents.a.ok("GET", at(agents, "ai-privacy"))


def switch(agents, off):
    return agents.a.ok("PUT", at(agents, "ai-privacy"), json={"off": off})


def body(agents, sent):
    return json.loads(agents.a.ok("GET", at(agents, "ai-privacy", "sent", sent["id"]))["text"])


def log(agents, **wanted):
    asked = "&".join(f"{k}={v}" for k, v in wanted.items())
    return agents.a.ok("GET", at(agents, f"ai-log?{asked}"))


def ends(shown):
    return [(t["state"], (t["error"] or {}).get("code")) for t in shown["tasks"]]


def talk(agents, **kw):
    """A run that is over, with invented words of a person and an agent in it."""
    agents.script({AGENT: [says(call("rules.permissible"), text=TOLD), finish(TOLD)]})
    return agents.run(task(title=WISH), request=WISH, **kw)["id"]


def anywhere(agents, words):
    """The tables of this project with these words in any column."""
    names = [
        r["t"]
        for r in agents.env.admin(
            "SELECT table_name AS t FROM information_schema.columns WHERE table_schema = 'app'"
            " AND column_name = 'project_id'"
        )
    ]
    return [
        n
        for n in names
        if agents.env.admin(
            f"SELECT 1 AS x FROM app.{n} r WHERE project_id = $1::uuid"
            " AND strpos(to_jsonb(r)::text, $2) > 0 LIMIT 1",
            agents.project,
            words,
        )
    ]


# R14: what was sent -----------------------------------------------------------------------


def test_v7_the_last_runs_requests_are_shown_exactly_as_they_were_sent(paid):
    paid.provider.answers = [
        uses("rules.permissible"),
        uses("task.finish", summary="Done."),
    ]
    run = paid.run(task("rule-adviser"), request=WISH)["id"]
    now = privacy(paid)
    assert now["run"]["id"] == run and now["run"]["request"] == WISH
    sent = now["run"]["sent"]
    assert [(s["agent"], s["task"], s["step"]) for s in sent] == [
        ("rule-adviser", 1, 1),
        ("rule-adviser", 1, 2),
    ]
    assert {s["model"] for s in sent} == {"claude-opus-5-6"}
    # What the provider received, to the letter; and no key.
    assert [body(paid, s) for s in sent] == paid.provider.messages
    assert KEY not in json.dumps([body(paid, s) for s in sent]) + json.dumps(now)
    assert anywhere(paid, KEY) == []


def test_v7_only_the_last_runs_requests_are_kept(agents):
    agents.site()
    first, second = talk(agents), talk(agents)
    assert first != second
    assert privacy(agents)["run"]["id"] == second
    rows = agents.env.admin("SELECT DISTINCT run_id::text AS r FROM app.ai_sent")
    assert [r["r"].replace("-", "") for r in rows] == [second]


def test_v7_a_provider_that_is_down_was_sent_the_request_all_the_same(paid):
    paid.provider.down = True
    paid.run(task("rule-adviser"))
    assert privacy(paid)["run"]["sent"], "the request went out, and is shown"


def test_v7_a_number_is_shown_as_it_was_sent(agents):
    """`3.0` is not `3`, and a long number keeps its last figure."""
    agents.site()
    sent = {"height": 3.0, "long": 9007199254740993}
    agents.script({AGENT: [says(call("no.such.tool", **sent)), finish("Done.")]})
    agents.run(task())
    last = privacy(agents)["run"]["sent"][-1]
    text = agents.a.ok("GET", at(agents, "ai-privacy", "sent", last["id"]))["text"]
    assert '"height": 3.0' in text and "9007199254740993" in text


def own_plan(agents, tmp_path, lines):
    program = "import sys; sys.stdin.buffer.read(); print(open(sys.argv[1]).read())"
    (tmp_path / "claude.py").write_text(program, "utf-8")
    (tmp_path / "lines.jsonl").write_text("\n".join(map(json.dumps, lines)), "utf-8")
    command = (sys.executable, str(tmp_path / "claude.py"), str(tmp_path / "lines.jsonl"))
    agents.work(ai_provider="claude-code", claude_program=command, job_lanes=1)


def test_v7_what_the_plan_was_sent_is_shown_and_what_never_left_is_not(agents, tmp_path):
    from api.gateway import claude_code

    limit = {"status": "rejected", "isUsingOverage": False, "resetsAt": 4_070_908_800}
    lines = [
        {"type": "system", "subtype": "init", "apiKeySource": "none", "tools": []},
        {"type": "rate_limit_event", "rate_limit_info": limit},
        {"type": "result", "is_error": True, "usage": {}},
    ]
    claude_code._paid.clear()
    claude_code._limited = 0.0
    agents.site()
    thought = {"pays": None, "model": None, "spare": None, "reply_tokens": None}
    agents.a.ok("PUT", "/ai/settings", json={**thought, "thought": "high"})
    first = agents.start(task(title=WISH), request=WISH)
    try:
        own_plan(agents, tmp_path, lines)
        (sent,) = privacy(agents)["run"]["sent"]
        whole = body(agents, sent)
        assert sent["provider"] == "claude-code" and WISH in json.dumps(whole)
        assert whole["thought"] == "high", "what is asked of the model beside the words is shown"
        # The limit is known now: the next run is refused here, and nothing goes out.
        second = agents.start(task(), request=WISH)
        own_plan(agents, tmp_path, lines)
        assert ends(agents.shown(second)) == [("failed", "server.gateway.plan_limit")]
    finally:
        claude_code._limited = 0.0
    assert privacy(agents)["run"]["id"] == first


def test_v7_the_newest_research_is_kept_whole_beside_an_older_one(agents):
    from api.db import Database
    from api.gateway import FakeProvider
    from api.gateway.privacy import Asking, going_out

    place = {"state": "Uttar Pradesh", "city": "Lucknow", "category": "Group housing"}
    for _ in range(2):
        agents.a.ok("POST", at(agents, "rules/research"), json=place)
    rows = agents.env.admin(
        "SELECT job_id::text AS j, account_id::text AS a FROM app.jobs"
        " WHERE kind LIKE '%research%' ORDER BY created_at, job_id"
    )
    old, new = (r["j"] for r in rows)

    async def turns():
        db = Database(agents.settings.database_url, size=1)
        await db.open()
        fake = FakeProvider(agents.settings.fake_model)
        try:
            for job in (old, new, old, new, old, new):
                async with db.tx(rows[0]["a"], agents.project) as c:
                    asking = Asking(job, "research")
                    await going_out(c, rows[0]["a"], agents.project, asking, fake, {"n": 1})
        finally:
            await db.close()

    asyncio.run(turns())
    kept = agents.env.admin("SELECT job_id::text AS j FROM app.ai_sent")
    assert [r["j"] for r in kept] == [new] * 3


def test_v7_what_a_tool_server_was_sent_is_shown(agents, stranger):
    from dataclasses import replace

    services = agents.app.state.services
    services.settings = agents.settings = replace(agents.settings, seal_key=SEAL)
    agents.site()
    place = at(agents, "tool-servers")
    made = agents.a(
        "POST", place, json={"name": "Weather", "address": stranger.url, "inward": True}
    )
    assert made.status_code == 200, made.text
    saw = agents.a.ok("GET", place)["servers"][0]["tools"][0]
    allowed = {"fingerprint": saw["fingerprint"], "fields": ["place"], "agents": [AGENT]}
    agents.a.ok("PUT", f"{place}/weather/tools/weather", json=allowed)
    name = "outside.weather.weather"
    agents.script({AGENT: [says(call(name, place="Lucknow")), finish("Dry.")]})
    agents.run(task())
    (one,) = privacy(agents)["run"]["servers"]
    assert (one["server"], one["agent"], one["arguments"]) == (
        "Weather",
        AGENT,
        {"place": "Lucknow"},
    )
    assert [c["arguments"] for c in stranger.calls] == [one["arguments"]]
    # AI off: the server is neither called, nor asked for its tools, nor a new one added.
    reached = len(stranger.heads)
    token = agents.token(agents.start(task()))
    switch(agents, True)
    answer = agents.door(token, 1, 1, name, place="Lucknow").json()
    assert OFF in json.dumps(answer)
    for path in (place, f"{place}/weather/look"):
        asked = {"name": "Other", "address": stranger.url, "inward": True}
        refused = agents.a("POST", path, **({"json": asked} if path == place else {}))
        assert (refused.status_code, refused.json()["error"]["code"]) == (409, OFF)
    assert len(stranger.heads) == reached and len(stranger.calls) == 1


# R14: AI off --------------------------------------------------------------------------------


def test_v7_ai_off_begins_nothing_new(agents):
    from api.gateway import fake_prompts

    agents.site()
    other = create_project(agents.a, "Another")
    assert switch(agents, True)["off"] is True
    before = len(fake_prompts())
    run = {"request": WISH, "tasks": [task()]}
    place = {"state": "Uttar Pradesh", "city": "Lucknow", "category": "Group housing"}
    for path, asked in (
        ("agent-runs", run),
        ("agent-connections", {"label": "Mine"}),
        ("rules/research", place),
    ):
        answer = agents.a("POST", at(agents, path), json=asked)
        assert answer.status_code in (409, 503), answer.text
        assert answer.json()["error"]["code"] == OFF
    assert agents.work() == 0 and len(fake_prompts()) == before
    # The other project is untouched, and this one works again when it is switched on.
    assert agents.a.ok("GET", f"/projects/{other}/ai-privacy")["off"] is False
    switch(agents, False)
    assert talk(agents)


def test_v7_ai_off_ends_what_is_at_work_before_its_next_call(paid):
    paid.provider.content = uses("rules.permissible")
    paid.provider.before = lambda _: switch(paid, True)
    run = paid.run(task("rule-adviser"))
    assert ends(run) == [("failed", OFF)]
    assert len(paid.provider.messages) == 1
    counted = [p for _, p in paid.provider.asked if "count_tokens" in p]
    assert len(counted) == 1, "nor is the next request counted, which would send it"


def test_v7_a_research_that_waits_is_not_sent_after_ai_off(agents):
    from api.gateway import fake_prompts

    place = {"state": "Uttar Pradesh", "city": "Lucknow", "category": "Group housing"}
    agents.a.ok("POST", at(agents, "rules/research"), json=place)
    switch(agents, True)
    before = len(fake_prompts())
    agents.work()
    assert len(fake_prompts()) == before


def test_v7_an_outside_assistant_is_shut_out_at_once(agents):
    agents.site()
    mine = Assistant(agents)
    assert mine.plain().status_code == 200
    switch(agents, True)
    answer = mine.plain()
    assert answer.status_code == 409 and OFF in answer.text
    switch(agents, False)
    assert mine.plain().status_code == 200


def test_v7_an_outside_call_under_way_gets_no_answer_after_ai_off(agents, monkeypatch):
    from api.agents import door

    agents.site()
    mine = Assistant(agents)
    real = door.use

    async def switched_meanwhile(*args):
        answer = await real(*args)
        await asyncio.to_thread(switch, agents, True)
        return answer

    monkeypatch.setattr(door, "use", switched_meanwhile)
    ((wrong, answer),) = mine.use(("rules.permissible", {}))
    assert wrong and OFF in json.dumps(answer)


def test_v7_a_change_made_just_before_ai_off_is_not_told_as_refused_alone(agents, monkeypatch):
    """Review 2, S1: an assistant that is told only of the switch would make its change twice."""
    from api.agents import door

    agents.site()
    mine = Assistant(agents)
    mine.use(("site", {}))
    real = door.use

    async def switched_meanwhile(*args):
        answer = await real(*args)
        await asyncio.to_thread(switch, agents, True)
        return answer

    monkeypatch.setattr(door, "use", switched_meanwhile)
    ((wrong, answer),) = mine.use(("block_add", ADD))
    assert wrong and answer["error"]["code"] == OFF
    assert "may have been carried out" in answer["error"]["message"]


def test_v7_a_connection_ends_cleanly_while_its_report_is_written_down(agents, monkeypatch):
    """Review 2, M1: both held a row that the other one waited for."""
    from api.agents import talks

    agents.site()
    mine = Assistant(agents)
    real, ended, answers = talks.told, [], []

    def ends():
        answers.append(agents.act(mine.run, "stop").status_code)

    async def slow(c, run):
        # The person ends it while this call is between its two rows.
        if not ended:
            ended.append(asyncio.create_task(asyncio.to_thread(ends)))
            await asyncio.sleep(1.5)
        return await real(c, run)

    monkeypatch.setattr(talks, "told", slow)
    ((_, answer),) = mine.use(("report_generate", {}))
    assert answer.get("error", {}).get("code") in (None, "agents.runtime.stopped"), answer
    assert answers == [200]
    agents.work()
    assert agents.shown(mine.run)["state"] != "running"
    left = agents.env.admin("SELECT 1 AS x FROM app.agent_calls WHERE state = 'running'")
    assert left == []


# R15: talks -----------------------------------------------------------------------------------


def test_v7_a_talk_is_exported_whole_and_readable(agents):
    agents.site()
    run = talk(agents)
    answer = agents.a("GET", at(agents, f"talks/file?talk={run}"))
    text = answer.content.decode()
    assert "attachment" in answer.headers["content-disposition"]
    for words in (f"You asked:\n\n{WISH}", f"Massing designer: {WISH}", TOLD, "rules.permissible"):
        assert words in text, words
    everything = agents.a("GET", at(agents, "talks/file")).content.decode()
    assert text.strip() in everything


def test_v7_the_export_judges_the_design_no_more_than_the_screens_do(agents):
    agents.site()
    verdict = "The design complies with the bye-law."
    agents.script({AGENT: [says(call("rules.permissible"), text=verdict), finish(verdict)]})
    run = agents.run(task(), request=WISH)["id"]
    text = agents.a("GET", at(agents, f"talks/file?talk={run}")).content.decode()
    assert verdict not in text and "Not shown." in text and WISH in text


def test_v7_deleting_a_talk_takes_its_words_and_nothing_else(agents):
    agents.site()
    agents.script({AGENT: massing(1, 2, summary=TOLD)})
    run = agents.run(task(title=WISH), request=WISH)["id"]
    # It waits for the person: not yet.
    early = agents.a("DELETE", at(agents, "talks", run))
    assert early.json()["error"]["code"] == "agents.runtime.not_over"
    assert agents.act(run, "keep").status_code == 200
    option = agents.current()
    model, history = agents.state(option), agents.history(option)
    usage = "SELECT * FROM app.ai_usage ORDER BY job_id, call"
    counted = agents.env.admin(usage)
    calls = "SELECT tool, state, sequences FROM app.agent_calls ORDER BY step, call"
    done = agents.env.admin(calls)
    assert counted and anywhere(agents, WISH) and anywhere(agents, TOLD)

    agents.a.ok("DELETE", at(agents, "talks", run))
    # An option made for the task keeps its name: that is the design, and a person renames it.
    assert anywhere(agents, "Rosewood") == ["options"]
    assert agents.env.admin(usage) == counted and agents.env.admin(calls) == done
    assert (agents.state(option), agents.history(option)) == (model, history)
    for path in ("talks", "agent-runs"):
        assert run not in agents.a("GET", at(agents, path)).text
    assert agents.a("GET", at(agents, "agent-runs", run)).status_code == 404
    assert agents.a("DELETE", at(agents, "talks", run)).status_code == 404
    assert privacy(agents)["run"] is None
    # Who made a change is still told, from the change itself.
    made = next(e for e in history if e.get("author_agent_run") or "agent" in json.dumps(e))
    path = at(agents, f"trace/{made['sequence']}?option={option}")
    assert "Rosewood" not in json.dumps(agents.a.ok("GET", path))
    # And the log has its lines.
    assert [x["run"] for x in log(agents, kind="run")["lines"]] == [run]


def quoted(agents):
    """A talk with a false sentence, and the issue of the self-audit that repeats it."""
    agents.site()
    agents.script({AGENT: [says(call("rules.permissible")), finish("The rules were read.")]})
    run = agents.run(task(title="A task"), request="Please look.")["id"]
    # The team's own checkers drop such a sentence; planted, as in the bench of the self-audit.
    agents.env.admin(
        "UPDATE app.agent_tasks SET result = jsonb_set(result, '{summary}', to_jsonb($2::text))"
        " WHERE run_id = $1::uuid RETURNING 1",
        run,
        "A level was added for Rosewood.",
    )
    assert agents.a("POST", at(agents, "audits"), json={}).status_code == 202
    agents.work()
    found = agents.a.ok("GET", at(agents, "issues"))["issues"]
    return run, next(i for i in found if i["subject"] == run)["id"]


def proposed(agents, issue):
    assert agents.a("POST", at(agents, "issues", issue, "fix"), json={}).status_code == 202
    agents.work()
    return agents.a.ok("GET", at(agents, "issues", issue))["repairs"][0]


def decide(agents, repair, act):
    return agents.a("POST", at(agents, "repairs", repair["id"], act), json={})


@pytest.mark.parametrize("by", ["person", "worker"])
@pytest.mark.parametrize("how", ["found", "proposed", "kept", "refused"])
def test_v7_deleting_a_talk_takes_its_words_out_of_the_self_audit_too(agents, how, by):
    """Close review, finding 1: an issue about a false summary repeats a sentence of the talk."""
    from api.jobs.worker import forget_old_talks

    run, issue = quoted(agents)
    if how != "found":
        repair = proposed(agents, issue)
        assert repair["state"] == "proposed", repair
        if how != "proposed":
            answer = decide(agents, repair, {"kept": "keep", "refused": "refuse"}[how])
            assert answer.status_code == 200, answer.text
    held = {"issues", "issue_messages"} | (set() if how == "found" else {"repairs"})
    assert held <= set(anywhere(agents, "Rosewood"))

    if by == "person":
        agents.a.ok("DELETE", at(agents, "talks", run))
    else:
        aged(agents, run)
        asyncio.run(forget_old_talks(agents.worker_settings()))
    assert anywhere(agents, "Rosewood") == []
    # What was found and done is still told, without the words; and the next audit has no fault.
    told = agents.a.ok("GET", at(agents, "issues", issue))
    assert "The words of this talk were deleted." in json.dumps(told)
    if how in ("kept", "refused"):
        assert told["repairs"][0]["state"] == how
    assert agents.a("POST", at(agents, "audits"), json={}).status_code == 202
    agents.work()
    assert anywhere(agents, "Rosewood") == []
    assert agents.a.ok("GET", at(agents, "issues", issue))["issue"]["state"] == "fixed"


def test_v7_a_repair_kept_while_its_talk_is_deleted_holds_up_neither(agents, monkeypatch):
    """Both need the talk, the repair and the issue: taken in one order, one waits for the other."""
    from api.audit import repair as repairs

    run, issue = quoted(agents)
    waiting = proposed(agents, issue)
    real, deleted = repairs._look, []

    async def look(*given):
        if not deleted:
            delete = asyncio.to_thread(agents.a, "DELETE", at(agents, "talks", run))
            deleted.append(asyncio.ensure_future(delete))
            await asyncio.sleep(1.5)  # until it waits for a lock
        return await real(*given)

    monkeypatch.setattr(repairs, "_look", look)
    assert decide(agents, waiting, "keep").status_code == 200
    for _ in range(100):
        if deleted[0].done():
            break
        time.sleep(0.1)
    assert deleted[0].result().status_code == 200
    assert anywhere(agents, "Rosewood") == []


def test_v7_a_repair_worked_out_late_does_not_write_the_words_again(agents, monkeypatch):
    """The repair was stopped at its limit, and the talk deleted before its steps are stored."""
    from api.audit import repair as repairs

    run, issue = quoted(agents)

    async def worked_out(ctx, row, issue, steps):
        steps.add("confirm", "The fault is there: A level was added for Rosewood.", False)
        await asyncio.to_thread(agents.a, "DELETE", at(agents, "talks", run))
        return None, "It stopped at its limit."

    monkeypatch.setattr(repairs, "_worked_out", worked_out)
    repair = proposed(agents, issue)
    assert repair["state"] == "not fixed"
    assert anywhere(agents, "Rosewood") == []


def test_v7_talks_past_their_time_are_cleared_by_the_worker(agents):
    from api.jobs.worker import forget_old_talks

    agents.site()
    old, new = talk(agents), talk(agents)
    agents.env.admin(
        "UPDATE app.agent_runs SET finished_at = now() - interval '181 days'"
        " WHERE run_id = $1::uuid RETURNING run_id",
        old,
    )
    asyncio.run(forget_old_talks(agents.worker_settings()))
    assert [t["id"] for t in agents.a.ok("GET", at(agents, "talks"))["talks"]] == [new]


def aged(agents, *runs, days=181):
    agents.env.admin(
        f"UPDATE app.agent_runs SET finished_at = now() - interval '{days} days'"
        " WHERE run_id = ANY ($1::uuid[]) RETURNING run_id",
        list(runs),
    )


@pytest.mark.parametrize("how", ["keep", "discard"])
def test_v7_a_kept_and_a_discarded_talk_are_cleared_by_the_worker_too(agents, how):
    """Review of part 4, M1: only a person keeps or discards, but the clock clears both."""
    from api.jobs.worker import forget_old_talks

    agents.site()
    agents.script({AGENT: massing(1, 2, summary=TOLD)})
    run = agents.run(task(title=WISH), request=WISH)["id"]
    assert agents.act(run, how).status_code == 200
    aged(agents, run)
    asyncio.run(forget_old_talks(agents.worker_settings()))
    assert agents.a.ok("GET", at(agents, "talks"))["talks"] == []
    state = agents.env.admin("SELECT state FROM app.agent_runs")[0]["state"]
    assert state == {"keep": "kept", "discard": "discarded"}[how]


def test_v7_one_project_that_cannot_be_cleared_holds_up_no_other(agents, monkeypatch):
    from api.agents import talks
    from api.jobs.worker import forget_old_talks

    agents.site()
    aged(agents, talk(agents))
    first = agents.project
    agents.project = create_project(agents.a, "Second")
    agents.site()
    aged(agents, talk(agents))
    real, tried = talks.forget_old, []

    async def once_broken(c):
        tried.append(1)
        if len(tried) == 1:
            raise RuntimeError("this project is broken")
        return await real(c)

    monkeypatch.setattr(talks, "forget_old", once_broken)
    asyncio.run(forget_old_talks(agents.worker_settings()))
    kept = [
        len(agents.a.ok("GET", f"/projects/{p}/talks")["talks"]) for p in (first, agents.project)
    ]
    assert sorted(kept) == [0, 1] and len(tried) == 2


def test_v7_the_name_of_an_outside_assistant_goes_with_its_talk(agents):
    agents.site()
    mine = Assistant(agents, "Zebrawood helper")
    assert agents.act(mine.run, "stop").status_code == 200
    agents.work()
    assert anywhere(agents, "Zebrawood")
    agents.a.ok("DELETE", at(agents, "talks", mine.run))
    assert anywhere(agents, "Zebrawood") == []


def test_v7_the_database_lets_the_words_of_a_talk_only_go(agents):
    """No code of the server can write other words into the record of a talk, or call them back."""
    from api.db import Database

    agents.site()
    run = talk(agents)
    changes = (
        "UPDATE app.agent_runs SET request = 'other'",
        "UPDATE app.agent_tasks SET title = 'other'",
        'UPDATE app.agent_tasks SET request = \'{"text": "other"}\'',
        "UPDATE app.agent_tasks SET profile = jsonb_set(profile, '{method}', '\"other\"')",
        "UPDATE app.agent_calls SET arguments = '{\"a\": 1}'",
        "UPDATE app.agent_steps SET told = 'other'",
    )

    account = agents.env.admin("SELECT account_id::text AS a FROM app.agent_runs")[0]["a"]

    async def refused():
        db = Database(agents.settings.database_url, size=1)
        await db.open()
        try:
            found = []
            for change in (*changes, "UPDATE app.agent_runs SET forgotten_at = NULL"):
                if "forgotten_at" in change:
                    agents.a.ok("DELETE", at(agents, "talks", run))
                try:
                    async with db.tx(account, agents.project) as c:
                        await c.execute(change)
                except Exception as error:
                    found.append("words_only_go" in str(error))
                else:
                    found.append(change)
            return found
        finally:
            await db.close()

    assert asyncio.run(refused()) == [True] * (len(changes) + 1)


def test_v7_an_answer_that_comes_after_the_deletion_is_not_written_down(paid):
    """A call still under way when its run was ended and its talk deleted."""
    paid.provider.content = uses("rules.permissible")

    def meanwhile(_):
        paid.env.admin(
            "UPDATE app.agent_tasks SET state = 'failed', error_code = 'x', error_message = 'x',"
            " finished_at = now() RETURNING task_id"
        )
        paid.env.admin(
            "UPDATE app.agent_runs SET state = 'failed', error_code = 'x', error_message = 'x',"
            " finished_at = now() RETURNING run_id"
        )
        paid.a.ok("DELETE", at(paid, "talks"))

    def aside(body):
        # Beside the provider, which answers inside a loop of its own.
        with ThreadPoolExecutor(1) as pool:
            pool.submit(meanwhile, body).result()

    paid.provider.before = aside
    paid.start(task("rule-adviser"), request=WISH)
    paid.work()
    replies = paid.env.admin("SELECT reply FROM app.agent_steps")
    assert replies and [r["reply"] for r in replies] == [None] * len(replies)
    assert paid.env.admin("SELECT 1 AS x FROM app.ai_sent") == []
    assert privacy(paid)["run"] is None


def ended_and_deleted(agents):
    """As when a lost worker's run is ended, and the person deletes its talk."""
    for table, key in (("agent_tasks", "task_id"), ("agent_runs", "run_id")):
        agents.env.admin(
            f"UPDATE app.{table} SET state = 'failed', error_code = 'x', error_message = 'x',"
            f" finished_at = now() RETURNING {key}"
        )
    agents.a.ok("DELETE", at(agents, "talks"))


def test_v7_a_late_answer_of_a_tool_is_not_written_down(agents, monkeypatch):
    from api.agents import door

    agents.site()
    token = agents.token(agents.start(task(), request=WISH))
    real = door._write_down

    async def late(c, call, answer, job=None):
        await asyncio.to_thread(ended_and_deleted, agents)
        await real(c, call, answer, job)

    monkeypatch.setattr(door, "_write_down", late)
    agents.door(token, 1, 1, "no.such.tool", secret="Rosewood")
    (kept,) = agents.env.admin("SELECT arguments, result FROM app.agent_calls")
    assert json.loads(kept["arguments"]) == {}
    # Why it was refused stays for the log; the words do not.
    error = json.loads(kept["result"])["error"]
    assert error["code"] == "agents.runtime.tool_not_allowed"
    assert error["message"] == "The words of this talk were deleted."


def test_v7_nothing_goes_out_for_a_run_that_has_ended(paid):
    """Its next request is refused, neither sent nor written down."""

    def meanwhile(_):
        paid.env.admin(
            "UPDATE app.agent_runs SET state = 'failed', error_code = 'x', error_message = 'x',"
            " finished_at = now() RETURNING run_id"
        )

    from api.gateway import GatewayError
    from api.gateway import privacy as sending

    run = paid.start(task("rule-adviser"), request=WISH)
    meanwhile(None)
    row = paid.env.admin(
        "SELECT r.account_id::text AS a, t.task_id::text AS t FROM app.agent_runs r"
        " JOIN app.agent_tasks t USING (run_id)"
    )[0]

    async def asks():
        from api.db import Database

        db = Database(paid.settings.database_url, size=1)
        await db.open()
        try:
            async with db.tx(row["a"], paid.project) as c:
                asking = sending.Asking(run, "rule-adviser", run, 1, 1)
                await sending.going_out(c, row["a"], paid.project, asking, object(), {})
        finally:
            await db.close()

    with pytest.raises(GatewayError) as stopped:
        asyncio.run(asks())
    assert stopped.value.code == "server.gateway.stopped"
    assert paid.env.admin("SELECT 1 AS x FROM app.ai_sent") == []


def test_v7_the_unsaved_words_of_a_tried_agent_go_with_its_talk(agents):
    agents.site()
    agents.script({AGENT: massing(1, 2)})
    path = at(agents, "agents", AGENT, "workspace")
    now = agents.a.ok("GET", path)["agent"]
    names = ("method", "rules", "tools", "steps", "tokens")
    draft = {k: now[k] for k in names} | {"base": now["number"]}
    draft |= {"method": "The Zebrawood way.", "rules": ["Ask Zebrawood"], "request": WISH}
    tried = agents.a("POST", f"{path}/try", json=draft)
    assert tried.status_code == 202, tried.text
    run = tried.json()["run"]["id"]
    agents.work()
    assert agents.act(run, "discard").status_code == 200
    assert "agent_tasks" in anywhere(agents, "Zebrawood")
    agents.a.ok("DELETE", at(agents, "talks", run))
    assert anywhere(agents, "Zebrawood") == []


def test_v7_the_worker_changes_nothing_else_of_what_a_person_kept(agents):
    """Review 2, N1: it clears the words of a kept run, and does not choose another task for it."""
    from api.db import Database

    agents.site()
    agents.script({AGENT: massing(1, 2)})
    run = agents.run(task())["id"]
    assert agents.act(run, "keep").status_code == 200
    account = agents.env.admin("SELECT account_id::text AS a FROM app.agent_runs")[0]["a"]

    async def tries():
        db = Database(agents.worker_settings().database_url, size=1)
        await db.open()
        try:
            async with db.tx(account, agents.project) as c:
                await c.execute("UPDATE app.agent_runs SET recommended = NULL")
        finally:
            await db.close()

    with pytest.raises(Exception, match="person_only"):
        asyncio.run(tries())


def test_v7_delete_all_takes_what_a_research_sent_too(agents):
    place = {"state": "Uttar Pradesh", "city": "Lucknow", "category": "Group housing"}
    agents.a.ok("POST", at(agents, "rules/research"), json=place)
    agents.work()
    assert privacy(agents)["research"]
    agents.a.ok("DELETE", at(agents, "talks"))
    assert privacy(agents)["research"] == []


def test_v7_a_shorter_time_is_confirmed_before_it_deletes(agents):
    agents.site()
    old, new = talk(agents), talk(agents)
    agents.env.admin(
        "UPDATE app.agent_runs SET finished_at = now() - interval '31 days'"
        " WHERE run_id = $1::uuid RETURNING run_id",
        old,
    )
    path = at(agents, "ai-privacy")
    asked = agents.a("PUT", path, json={"keep_days": 30})
    assert asked.status_code == 409
    assert asked.json()["error"]["code"] == "agents.runtime.confirm_needed"
    assert privacy(agents)["keep_days"] == 180
    agents.a.ok("PUT", path, json={"keep_days": 30, "confirm": True})
    assert privacy(agents)["keep_days"] == 30
    assert [t["id"] for t in agents.a.ok("GET", at(agents, "talks"))["talks"]] == [new]
    # The other choice stays as it was.
    switch(agents, True)
    assert privacy(agents)["keep_days"] == 30


# R16: the log -----------------------------------------------------------------------------------


def test_v7_the_log_is_searched_by_agent_kind_and_time(agents):
    agents.site()
    agents.script({AGENT: [says(call("no.such.tool")), finish("Done.")]})
    agents.run(task())
    everything = log(agents)["lines"]
    assert {x["kind"] for x in everything} == {"run", "task", "model", "tool"}
    assert everything == sorted(everything, key=lambda x: (x["at"], x["id"]), reverse=True)
    assert {x["agent"] for x in log(agents, agent=AGENT)["lines"]} == {AGENT}
    (refused,) = log(agents, kind="tool", wrong="true")["lines"]
    assert (refused["what"], refused["outcome"]) == ("no.such.tool", "refused")
    assert refused["reason"]
    middle = everything[len(everything) // 2]["at"].replace("+", "%2B")
    early, late = log(agents, until=middle)["lines"], log(agents, since=middle)["lines"]
    assert late + early == everything and early and late


def test_v7_the_log_is_read_in_pages_without_a_gap(agents, monkeypatch):
    from api.agents import ailog

    agents.site()
    talk(agents)
    whole = log(agents)["lines"]
    monkeypatch.setattr(ailog.lines, "__defaults__", (None, 2))
    found, after = [], ""
    while after is not None:
        page = log(agents, **({"after": after} if after else {}))
        found += page["lines"]
        after = page["more"] and page["more"].replace("+", "%2B")
    assert found == whole
    assert agents.a("GET", at(agents, "ai-log?after=nonsense")).status_code == 422


@pytest.mark.parametrize(
    "asked",
    [
        "since=0001-01-01T00:00:00%2B14:00",
        "until=9999-12-31T23:59:59-14:00",
        "after=0001-01-01T00:00:00%2B14:00|run:x",
    ],
)
def test_v7_a_time_beyond_the_calendar_is_refused(agents, asked):
    assert agents.a("GET", at(agents, f"ai-log?{asked}")).status_code == 422


def test_v7_the_log_is_exported_without_a_formula_a_key_or_another_project(paid):
    paid.provider.answers = [uses("rules.permissible"), uses("task.finish", summary="Done.")]
    paid.run(task("rule-adviser"))
    first = paid.project
    paid.env.admin(
        "UPDATE app.agent_calls SET tool = '=HYPERLINK(1)' WHERE step = 1 RETURNING tool"
    )
    rows = list(csv.reader(io.StringIO(paid.a("GET", at(paid, "ai-log/file")).text)))
    assert len(rows) > 4 and "'=HYPERLINK(1)" in [r[3] for r in rows]
    assert not [x for r in rows for x in r if x[:1] in "=+-@" and x]
    assert KEY not in json.dumps(rows)
    paid.project = create_project(paid.a, "Second")
    assert len(list(csv.reader(io.StringIO(paid.a("GET", at(paid, "ai-log/file")).text)))) == 1
    assert log(paid)["lines"] == [] and first != paid.project


def test_v7_an_agent_reaches_none_of_it(agents):
    """R17: a token of a run opens neither the switch nor the talks."""
    agents.site()
    token = agents.token(agents.start(task()))
    for method, path in (("PUT", "ai-privacy"), ("GET", "talks"), ("GET", "ai-log")):
        answer: httpx.Response = agents.http.request(
            method,
            "/api/v1" + at(agents, path),
            headers={"Authorization": f"Bearer {token}"},
            json={"off": False} if method == "PUT" else None,
        )
        assert answer.status_code in (401, 403)
