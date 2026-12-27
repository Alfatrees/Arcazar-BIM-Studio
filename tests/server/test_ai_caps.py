"""B0.29 R6, R7, R8; V3: no paid call without caps a person confirmed, and none beyond them.

By hand, for Opus at $4 and $20 a million tokens and 100 rupees a dollar: the stand-in counts 300
tokens before a call; a tenth and 500 more are set aside, 830, and 1,000 of the answer:
(830 x 4 + 1,000 x 20) / 1,000,000 x 100 = 2.332 rupees, times 1.1 = 2.5652, since work in the
United States alone costs a tenth more and is known only from the answer. A call then uses 300 and
100 tokens: (300 x 4 + 100 x 20) / 1,000,000 x 100 = 0.32 rupees."""

import asyncio
from datetime import UTC, datetime
from decimal import Decimal

import pytest
from agent_kit import task
from provider_kit import caps, choose, lines, uses
from server_kit import create_project

pytestmark = pytest.mark.database

ASIDE, USED = Decimal("2.5652"), Decimal("0.32")


def ask(title="What may be built"):
    """A task that its agent ends in one call."""
    return task("rule-adviser", title)


def spent(paid):
    return sum((r["rupees"] for r in lines(paid)), Decimal(0))


def ends(shown):
    return [(t["state"], (t["error"] or {}).get("code")) for t in shown["tasks"]]


def test_without_confirmed_caps_no_paid_call_is_made(paid):
    # A key taken away ends the confirmation: the new one has its caps confirmed anew.
    from provider_kit import OTHER_KEY

    paid.a.ok("DELETE", "/ai/keys/anthropic")
    paid.a.ok("PUT", "/ai/keys/anthropic", json={"key": OTHER_KEY})
    body = {"request": "Design.", "tasks": [task()]}
    answer = paid.a("POST", f"/projects/{paid.project}/agent-runs", json=body)
    assert (answer.status_code, answer.json()["error"]["code"]) == (
        503,
        "server.gateway.caps_missing",
    )
    model = paid.a.ok("GET", "/ai-model")
    assert (model["kind"], model["ready"], model["reason"]) == (
        "real",
        False,
        "server.gateway.caps_missing",
    )
    assert paid.provider.messages == [] and lines(paid) == []


def test_caps_taken_away_in_the_middle_of_a_run_stop_the_next_call(paid):
    run = paid.start(task())
    paid.a.ok("DELETE", "/ai/keys/anthropic")
    paid.work()
    assert ends(paid.shown(run)) == [("failed", "server.gateway.no_key")]
    assert paid.provider.messages == []


def test_a_call_is_set_aside_and_then_counted_as_used(paid):
    paid.provider.content = uses("task.finish", summary="Done.")
    shown = paid.run(ask())
    (line,) = lines(paid)
    assert (line["input_tokens"], line["output_tokens"], line["outcome"]) == (300, 100, "ok")
    assert line["rupees"] == USED and line["model"] == "claude-opus-5-6"
    assert line["agent"] == "rule-adviser" and line["project"].replace("-", "") == paid.project
    assert shown["usage"]["tokens"] == 400 and shown["usage"]["rupees"] == "0.32"
    # The count costs nothing and stands before each paid call.
    asked = [p for _, p in paid.provider.asked if "messages" in p]
    assert asked == ["/v1/messages/count_tokens", "/v1/messages"]


def test_work_in_the_united_states_alone_is_counted_a_tenth_dearer(paid):
    paid.provider.content = uses("task.finish", summary="Done.")
    paid.provider.geo = "us"
    shown = paid.run(ask())
    assert spent(paid) == Decimal("0.352")  # 0.32 x 1.1
    assert shown["usage"]["rupees"] == "0.35"


def test_four_agents_side_by_side_never_pass_the_cap_of_the_run(paid):
    caps(paid, run=6)
    paid.provider.content = uses("rules.permissible")
    paid.provider.wait = 0.4
    shown = paid.run(*[task(title=f"Massing {n}") for n in range(4)])
    # Two sets aside fit in 6 rupees, 5.1304, and a third does not.
    assert paid.provider.at_once == 2
    assert spent(paid) <= 6 and len(lines(paid)) == len(paid.provider.messages)
    # Whoever is stopped was stopped since one call more could have passed the cap.
    assert ("failed", "server.gateway.budget_reached") in ends(shown)


def test_two_projects_at_the_cap_of_the_month_at_the_same_moment(paid):
    caps(paid, run=3, day=3, month=3)
    first, paid_project = paid.project, create_project(paid.a, "Second")
    paid.project = paid_project
    paid.site()
    paid.provider.content = uses("rules.permissible")
    paid.provider.wait = 0.4
    second_run = paid.start(task())
    paid.project = first
    first_run = paid.start(task())
    paid.work()
    assert paid.provider.at_once == 1  # one set aside fits in 3 rupees, two do not
    assert spent(paid) <= 3 and len(lines(paid)) == len(paid.provider.messages)
    codes = {ends(paid.shown(first_run))[0][1]}
    paid.project = paid_project
    codes |= {ends(paid.shown(second_run))[0][1]}
    assert "server.gateway.month_reached" in codes


def test_a_day_and_a_month_begin_at_midnight_in_india(paid, monkeypatch):
    from api.gateway import spending

    caps(paid, run=3, day=3, month=8)
    paid.provider.content = uses("task.finish", summary="Done.")
    account = paid.env.admin("SELECT account_id FROM app.ai_keys")[0]["account_id"]

    def was(day, rupees):
        paid.env.admin(
            "INSERT INTO app.ai_spending (account_id, call_id, project_id, run_id, agent,"
            " provider, model, day, input_tokens, output_tokens, rupees, run_cap, outcome) VALUES"
            " ($1, gen_random_uuid(), $2::uuid, gen_random_uuid(), 'massing-designer',"
            " 'anthropic', 'claude-opus-5-6', $3::text::date, 1, 1, $4::text::numeric, 3, 'ok')",
            account,
            paid.project,
            day,
            str(rupees),
        )

    def at(*when):
        monkeypatch.setattr(spending, "now", lambda: datetime(*when, tzinfo=UTC))
        return ends(paid.run(ask()))[0]

    was("2026-11-30", 3)
    # 18:29 in London is 23:59 in India, still the 30th; a minute later it is December there.
    assert at(2026, 11, 30, 18, 29) == ("failed", "server.gateway.day_reached")
    assert at(2026, 11, 30, 18, 30)[1] is None
    was("2026-12-10", 3)
    assert at(2026, 12, 10, 12, 0) == ("failed", "server.gateway.day_reached")
    # The next day is free, 3.32 rupees are counted in December: 5.8852 with one set aside.
    assert at(2026, 12, 11, 12, 0)[1] is None
    was("2026-12-12", 3)
    # 6.64 and 2.5652 is more than 8.
    assert at(2026, 12, 13, 12, 0) == ("failed", "server.gateway.month_reached")


def test_a_day_is_of_one_project_and_the_month_of_all(paid):
    caps(paid, run=3, day=3, month=100)
    paid.provider.tokens_out = 1000  # 2.12 rupees
    paid.provider.content = uses("task.finish", summary="Done.")
    assert ends(paid.run(ask()))[0][1] is None
    assert ends(paid.run(ask()))[0] == ("failed", "server.gateway.day_reached")
    paid.project = create_project(paid.a, "Second")
    paid.site()
    assert ends(paid.run(ask()))[0][1] is None


def test_a_deleted_project_gives_no_money_back(paid):
    paid.provider.content = uses("task.finish", summary="Done.")
    paid.run(ask())
    before = lines(paid)
    paid.env.admin("DELETE FROM app.projects WHERE project_id = $1::uuid", paid.project)
    assert lines(paid) == before and len(before) == 1


@pytest.mark.parametrize(
    ("fault", "code", "counted"),
    [
        ((429, "rate_limit_error"), "server.gateway.unavailable", Decimal(0)),
        ((529, "overloaded_error"), "server.gateway.unavailable", Decimal(0)),
        ((401, "authentication_error"), "server.gateway.key_refused", Decimal(0)),
        ((402, "billing_error"), "server.gateway.no_credit", Decimal(0)),
        ((404, "not_found_error"), "server.gateway.model_refused", Decimal(0)),
        ((400, "invalid_request_error"), "server.gateway.model_refused", Decimal(0)),
        ((503, "api_error"), "server.gateway.unavailable", Decimal(0)),
        # It may have worked on the answer before it failed, and may charge for it.
        ((500, "api_error"), "server.gateway.unavailable", ASIDE),
        ((504, "timeout_error"), "server.gateway.unavailable", ASIDE),
    ],
)
def test_what_the_provider_refused_is_not_counted_and_a_fault_in_its_work_is(
    paid, fault, code, counted
):
    paid.provider.fault = fault
    assert ends(paid.run(ask())) == [("failed", code)]
    assert spent(paid) == counted and len(paid.provider.messages) == 1


def test_a_call_without_an_answer_in_time_stays_counted(paid):
    paid.provider.wait = 3.0
    run = paid.start(task())
    paid.work(key_seconds=1.0)
    assert ends(paid.shown(run))[0][0] == "failed"
    (line,) = lines(paid)
    assert (line["rupees"], line["outcome"]) == (ASIDE, "counted")


@pytest.mark.parametrize("broken", ["ends", "error"])
def test_a_stream_that_breaks_off_is_no_answer_and_stays_counted(paid, broken):
    """Half a call of a tool is never carried out."""
    paid.provider.content = uses("task.finish", summary="Done.")
    paid.provider.broken = broken
    shown = paid.run(ask())
    assert ends(shown) == [("failed", "server.gateway.unavailable")]
    assert [(r["rupees"], r["outcome"]) for r in lines(paid)] == [(ASIDE, "counted")]
    assert paid.env.admin("SELECT count(*) AS n FROM app.agent_calls")[0]["n"] == 0


def test_an_end_that_is_not_known_is_no_answer(paid):
    """Its own words of what it used are what counts."""
    paid.provider.content = uses("task.finish", summary="Done.")
    paid.provider.stop = "pause_turn"
    assert ends(paid.run(ask())) == [("failed", "server.gateway.unavailable")]
    assert [(r["rupees"], r["outcome"]) for r in lines(paid)] == [(USED, "failed")]
    assert paid.env.admin("SELECT count(*) AS n FROM app.agent_calls")[0]["n"] == 0


def test_a_limit_on_spending_at_the_provider_is_told_as_one(paid):
    choose(paid.a, spare="claude-sonnet-5-6")
    paid.provider.fault = (429, "rate_limit_error")
    paid.provider.fault_code = "enforced_spend_limit_reached"
    shown = paid.run(ask())
    assert ends(shown) == [("failed", "server.gateway.provider_limit")]
    assert "limit" in shown["tasks"][0]["error"]["message"]
    # The second model has the same account: it is not asked.
    assert len(paid.provider.messages) == 1 and spent(paid) == 0


def test_a_refused_request_names_both_its_possible_causes(paid):
    """A limit that a person set at the provider has no code of its own there."""
    paid.provider.fault = (400, "invalid_request_error")
    message = paid.run(ask())["tasks"][0]["error"]["message"]
    assert "limit on spending" in message and "model" in message


@pytest.mark.parametrize("stop", ["max_tokens", "refusal"])
def test_an_answer_that_cannot_be_used_counts_what_it_used(paid, stop):
    paid.provider.stop = stop
    code = {"max_tokens": "answer_cut", "refusal": "declined"}[stop]
    assert ends(paid.run(ask())) == [("failed", f"server.gateway.{code}")]
    assert spent(paid) == USED


def test_stop_all_ends_every_run_within_one_step(paid):
    first = paid.project
    one = paid.start(task())
    paid.project = second = create_project(paid.a, "Second")
    paid.site()
    two = paid.start(task())
    answer = paid.a.ok("POST", "/ai/stop")
    assert answer["stopped"] == 2
    paid.work()
    assert paid.provider.messages == []
    for project, run in ((first, one), (second, two)):
        paid.project = project
        assert paid.shown(run)["state"] == "stopped"
    # What is begun afterwards works again.
    paid.provider.content = uses("task.finish", summary="Done.")
    assert ends(paid.run(ask()))[0][1] is None


def test_a_call_of_a_run_begun_before_stop_all_is_refused_by_the_gateway_itself(paid):
    run = paid.start(task())
    paid.a.ok("POST", "/ai/stop")
    # As if the run had not been reached: the gateway does not rest on the run's own mark.
    paid.env.admin(
        "UPDATE app.agent_runs SET stopping = false, state = 'running', finished_at = NULL"
    )
    paid.env.admin("UPDATE app.agent_tasks SET state = 'running', finished_at = NULL")
    paid.work()
    assert paid.provider.messages == []
    assert ends(paid.shown(run))[0][1] == "server.gateway.stopped"


def test_stop_all_goes_on_past_a_run_that_ends_at_that_moment(paid):
    """The first project's run ends while "Stop all" waits for it; the second's is stopped."""
    import concurrent.futures
    import threading

    first, one = paid.project, paid.start(task())
    paid.project = second = create_project(paid.a, "Second")
    paid.site()
    two = paid.start(task())
    held, let_go = threading.Event(), threading.Event()

    def ending():
        async def go():
            import asyncpg

            c = await asyncpg.connect(paid.env.cluster.dsn(paid.env.database))
            try:
                async with c.transaction():
                    await c.execute(
                        "UPDATE app.agent_runs SET state = 'finished', finished_at = now()"
                        " WHERE run_id = $1::uuid",
                        one,
                    )
                    held.set()
                    await asyncio.to_thread(let_go.wait, 20)
            finally:
                await c.close()

        asyncio.run(go())

    def waits():
        rows = paid.env.admin(
            "SELECT count(*) AS n FROM pg_stat_activity WHERE wait_event_type = 'Lock'"
        )
        return rows[0]["n"] > 0

    with concurrent.futures.ThreadPoolExecutor(2) as pool:
        work = pool.submit(ending)
        assert held.wait(20)
        answer = pool.submit(paid.a, "POST", "/ai/stop")
        try:
            for _ in range(200):
                if waits() or answer.done():
                    break
                threading.Event().wait(0.05)
        finally:
            let_go.set()
        work.result(30)
        found = answer.result(30)
    assert (found.status_code, found.json()) == (200, {"stopped": 1})
    paid.project = second
    paid.work()
    assert paid.shown(two)["state"] == "stopped" and paid.provider.messages == []
    paid.project = first
    assert paid.shown(one)["state"] == "finished"


def test_the_gateway_itself_makes_no_paid_call_without_confirmed_caps(paid):
    """As if they were taken back while the run was already at work."""
    run = paid.start(task())
    paid.env.admin("UPDATE app.ai_settings SET confirmed_at = NULL, confirmed_by = NULL")
    paid.work()
    assert ends(paid.shown(run)) == [("failed", "server.gateway.caps_missing")]
    assert paid.provider.messages == [] and lines(paid) == []


def test_a_key_that_no_longer_pays_when_the_amount_is_set_aside_pays_nothing(paid, monkeypatch):
    """The person chose their plan between the reading of the key and the call."""
    from api.gateway.claude_api import Claude

    counted = Claude.most

    async def then_chosen(self, turn):
        found = await counted(self, turn)
        await asyncio.to_thread(choose, paid.a, pays="plan")
        return found

    monkeypatch.setattr(Claude, "most", then_chosen)
    assert ends(paid.run(ask())) == [("failed", "server.gateway.key_off")]
    assert paid.provider.messages == [] and lines(paid) == []


def test_a_paid_call_that_is_cancelled_stays_counted(paid):
    """The time of its job runs out in the middle of the call."""
    paid.provider.wait = 2.0
    run = paid.start(ask())
    paid.work(job_seconds=1)
    assert ends(paid.shown(run))[0][0] == "failed"
    found = lines(paid)
    assert found and len(found) == len(paid.provider.messages)
    assert {(r["rupees"], r["outcome"]) for r in found} == {(ASIDE, "counted")}


def test_a_paid_call_whose_worker_died_stays_counted(paid, monkeypatch):
    """The answer came and was never written down; the step is asked again."""
    from api import gateway

    settle, died = gateway._settle, []

    async def dies_once(*args, **more):
        if not died:
            died.append(True)
            raise RuntimeError("the worker died")
        await settle(*args, **more)

    monkeypatch.setattr(gateway, "_settle", dies_once)
    paid.provider.content = uses("task.finish", summary="Done.")
    assert ends(paid.run(ask()))[0][1] is None
    assert [(r["rupees"], r["outcome"]) for r in lines(paid)] == [
        (ASIDE, "reserved"),
        (USED, "ok"),
    ]
    assert spent(paid) == ASIDE + USED


def test_the_self_audit_holds_a_paid_run_against_its_own_caps(paid):
    """Not against those of a run on the server's model: 150,000 tokens and 150 rupees."""
    from api.agents.run_checks import within_budget
    from api.audit.look import Look
    from api.db import Database

    paid.provider.content = uses("task.finish", summary="Done.")
    run = paid.run(ask())["id"]
    account = paid.env.admin("SELECT account_id::text AS a FROM app.ai_keys")[0]["a"]
    for table, guard in (("ai_spending", "spending"), ("ai_usage", "usage")):
        paid.env.admin(f"ALTER TABLE app.{table} DISABLE TRIGGER {guard}_settled_once")

    def used(tokens, rupees):
        paid.env.admin("UPDATE app.ai_usage SET input_tokens = $1", tokens)
        paid.env.admin("UPDATE app.ai_spending SET rupees = $1::text::numeric", str(rupees))

    async def found_by_the_check():
        db = Database(paid.settings.database_url)
        await db.open()
        try:
            async with db.tx(account, paid.project) as c:
                look = Look(c, None, paid.settings, account, paid.project, subject=run)
                return await within_budget(look)
        finally:
            await db.close()

    used(400_000, 480)
    assert asyncio.run(found_by_the_check()) == []
    # Caps that are lowered afterwards make no fault of what was allowed.
    caps(paid, run=100)
    assert asyncio.run(found_by_the_check()) == []
    used(400_000, 501)
    (found,) = asyncio.run(found_by_the_check())
    assert "₹500" in found.expected and "₹501.00" in found.found
    used(1_600_000, 480)
    assert len(asyncio.run(found_by_the_check())) == 1


def test_the_usage_agrees_with_the_record_of_calls(paid):
    paid.provider.content = uses("task.finish", summary="Done.")
    paid.run(ask())
    paid.run(ask("Again"))
    paid.project = create_project(paid.a, "Second")
    paid.site()
    paid.run(ask())
    found = paid.a.ok("GET", "/ai/usage")
    rows = sorted((r["project_name"], r["calls"], r["tokens"], r["rupees"]) for r in found["rows"])
    assert rows == [("Agents", 2, 800, "0.64"), ("Second", 1, 400, "0.32")]
    assert {(r["agent"], r["pays"], r["estimate"]) for r in found["rows"]} == {
        ("rule-adviser", "key", True)
    }
    assert found["month_rupees"] == "0.96"
    assert Decimal(found["month_rupees"]) == spent(paid)
    # Another person sees nothing of it.
    other = paid.person("agents-b").ok("GET", "/ai/usage")
    assert (other["rows"], other["month_rupees"]) == ([], "0.00")


def test_caps_and_choices_that_cannot_be(paid):
    bad = [{"run": 0}, {"run": 501}, {"day": 100}, {"month": 200}, {"month": 2_000_000}]
    for change in bad:
        body = {"run": 150, "day": 500, "month": 3000, **change}
        assert paid.a("PUT", "/ai/caps", json=body).status_code == 422, change
    for change in ({"model": "a-model-without-a-price"}, {"spare": "claude-opus-5-6"}):
        assert choose(paid.a, **change).status_code == 422, change


def test_research_is_paid_for_under_the_same_caps(paid):
    """The one call that is not an agent's takes the same way."""
    from api import gateway
    from api.db import Database
    from api.jobs.queue import enqueue

    row = paid.env.admin("SELECT account_id::text AS a FROM app.ai_keys")[0]

    async def ask():
        db = Database(paid.settings.database_url)
        await db.open()
        try:
            async with db.tx(row["a"], paid.project) as c:
                job = (await enqueue(c, row["a"], paid.project, "research", {}))["id"]
            return await gateway.call(
                db, paid.settings, row["a"], paid.project, job, ["Find it."], 100_000
            )
        finally:
            await db.close()

    reply = asyncio.run(ask())
    assert (reply.text, reply.model) == ("Done.", "claude-opus-5-6")
    (line,) = lines(paid)
    assert (line["agent"], line["rupees"]) == ("research", USED)
    caps(paid, run=1, day=1, month=1)
    with pytest.raises(gateway.GatewayError) as error:
        asyncio.run(ask())
    assert error.value.code == "server.gateway.month_reached" and len(lines(paid)) == 1
