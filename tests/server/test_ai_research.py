"""B0.29 R6, R7; V3: research that a person's key pays for. A topic that was answered is never paid
for twice, and what was found is handed over when the work cannot go on."""

import asyncio
import json
import re
from dataclasses import replace
from decimal import Decimal
from pathlib import Path

import pytest
from api import gateway
from api.db import Database
from provider_kit import caps, choose, lines

pytestmark = pytest.mark.database

ASK = {"state": "Test State", "city": "Test City", "category": "Residential"}
EMPTY = {"instrument": "Test", "edition": "1", "edition_date": "2025-01-01", "values": []}
ANSWER = [{"type": "text", "text": json.dumps(EMPTY)}]


@pytest.fixture
def research(paid):
    """Asks for research and works; the job and its result, when it has one."""
    paid.provider.content = ANSWER

    def go(**changes):
        path = f"/projects/{paid.project}/rules/research"
        answer = paid.a("POST", path, json=ASK)
        assert answer.status_code == 202, answer.text
        job = answer.json()["job"]["id"]
        paid.work(**changes)
        shown = paid.a.ok("GET", f"/projects/{paid.project}/jobs/{job}")["job"]
        done = shown["state"] == "succeeded"
        path = f"/projects/{paid.project}/jobs/{job}/result"
        return shown, paid.a.ok("GET", path) if done else None

    return go


@pytest.mark.parametrize(
    ("three", "code"),
    [
        ({"run": 3, "day": 3, "month": 3}, "month_reached"),
        ({"run": 3, "day": 3, "month": 100}, "day_reached"),
        ({"run": 3, "day": 100, "month": 100}, "budget_reached"),
    ],
)
def test_at_each_cap_what_was_found_is_handed_over(paid, research, three, code):
    # One topic uses 0.32 rupees: two are answered, and the third, 0.64 + 2.5652, has no room.
    caps(paid, **three)
    shown, result = research()
    assert (shown["state"], shown["attempts"]) == ("succeeded", 1)
    assert result["stopped"] == f"server.gateway.{code}"
    assert len(paid.provider.messages) == 2 and result["usage"]["calls"] == 2


def test_a_fault_repeats_only_the_topic_it_met(paid, research):
    """The provider is busy at the third topic, once."""
    asked = []

    def then(body):
        asked.append(body["messages"][0]["content"][-1]["text"].split("Topic: ")[1][:8])
        paid.provider.fault = (529, "overloaded_error") if len(asked) == 3 else None

    paid.provider.before = then
    shown, result = research()
    assert (shown["state"], shown["attempts"]) == ("succeeded", 2)
    assert result["stopped"] is None
    assert len(asked) == 5 and len(set(asked)) == 4 and asked[2] == asked[3]
    assert sum(r["rupees"] for r in lines(paid)) == Decimal("1.28")


def test_a_fault_that_stays_is_not_tried_again_and_loses_nothing(paid, research):
    """The account has no credit left after two topics."""

    def then(body):
        if len(paid.provider.messages) == 3:
            paid.provider.fault = (402, "billing_error")

    paid.provider.before = then
    shown, result = research()
    assert (shown["state"], shown["attempts"]) == ("succeeded", 1)
    assert result["stopped"] == "server.gateway.no_credit"
    assert len(paid.provider.messages) == 3


def test_a_fault_that_stays_from_the_first_topic_ends_the_job_at_once(paid, research):
    paid.provider.fault = (402, "billing_error")
    shown, _ = research()
    assert (shown["state"], shown["attempts"]) == ("failed", 1)
    assert shown["error"].startswith("server.gateway.no_credit")
    assert len(paid.provider.messages) == 1


def test_a_provider_that_stays_away_ends_with_what_was_found(paid, research):
    def then(body):
        if len(paid.provider.messages) == 2:
            paid.provider.fault = (529, "overloaded_error")

    paid.provider.before = then
    shown, result = research()
    assert shown["state"] == "succeeded" and shown["attempts"] == shown["max_attempts"]
    assert result["stopped"] == "server.gateway.unavailable"
    assert sum(r["rupees"] for r in lines(paid)) == Decimal("0.32")


def test_a_job_whose_time_runs_out_pays_no_topic_twice(paid, research):
    """Two topics fit in one attempt: no call begins that the job's time could cut off."""
    choose(paid.a)
    paid.provider.wait = 1.0
    shown, result = research(job_seconds=5, key_seconds=3.0)
    assert shown["state"] == "succeeded" and shown["attempts"] == 2
    assert result["stopped"] is None and len(paid.provider.messages) == 4
    assert {r["outcome"] for r in lines(paid)} == {"ok"}


def kept(paid):
    """The files of answers that still stand in the storage."""
    root = Path(paid.settings.storage.removeprefix("local:"))
    return [f for f in root.rglob("research/*/*.json")]


def test_slow_answers_are_handed_over_on_the_last_attempt(paid, research):
    """One topic fits in an attempt, and there are three attempts for four topics."""
    choose(paid.a)
    paid.provider.wait = 2.7
    shown, result = research(job_seconds=5, key_seconds=3.0)
    assert (shown["state"], shown["attempts"]) == ("succeeded", 3)
    assert result["stopped"] == "server.research.time_over"
    assert len(paid.provider.messages) == 3
    assert [(r["rupees"], r["outcome"]) for r in lines(paid)] == [(Decimal("0.32"), "ok")] * 3


def test_a_fault_while_the_answers_are_cleared_away_costs_nothing(paid, research, monkeypatch):
    """Windows refuses to delete a file that is in use."""
    from api.storage.local import LocalStorage

    async def refuses(self, prefix):
        raise PermissionError("in use")

    monkeypatch.setattr(LocalStorage, "delete_prefix", refuses)
    shown, _ = research()
    assert (shown["state"], shown["attempts"]) == ("succeeded", 1)
    assert len(paid.provider.messages) == 4


def test_a_job_whose_end_was_not_written_down_is_not_asked_again(paid, research, monkeypatch):
    """The database fails after the result was stored, once."""
    from api.jobs import worker

    real, times = worker._tell_audit, []

    async def once(c, claimed):
        times.append(1)
        if len(times) == 1:
            raise ConnectionError("away")
        await real(c, claimed)

    monkeypatch.setattr(worker, "_tell_audit", once)
    shown, result = research()
    assert (shown["state"], shown["attempts"]) == ("succeeded", 2)
    assert result["usage"]["calls"] == 4 and len(paid.provider.messages) == 4
    assert kept(paid) == []


def test_a_job_that_fails_for_good_leaves_no_answer_behind(paid, research, monkeypatch):
    from api.storage.local import LocalStorage

    real = LocalStorage.put

    async def full(self, path, data):
        if re.search(r"research/[0-9a-f-]+\.json$", path):
            raise OSError("the disk is full")
        await real(self, path, data)

    monkeypatch.setattr(LocalStorage, "put", full)
    shown, _ = research()
    assert (shown["state"], shown["attempts"]) == ("failed", 3)
    assert len(paid.provider.messages) == 4  # and no topic was asked twice
    assert kept(paid) == []


LAW = "https://example.org/bye-laws.txt"
FOUND = {
    "instrument": "Test Building Bye-laws",
    "edition": "2025",
    "edition_date": "2025-01-01",
    "links": [LAW],
    "amendments": [],
}


def searched(text):
    """An answer as the provider gives one after a search: words before it, what was found, and
    the answer cut into pieces where it names a source."""
    use = {"type": "server_tool_use", "id": "srvtoolu_1", "name": "web_search"}
    hit = {
        "type": "web_search_result",
        "url": LAW,
        "title": "Bye-laws",
        "encrypted_content": "x",
        "page_age": None,
    }
    return [
        {"type": "text", "text": "I look for {the bye-law}."},
        {**use, "input": {"query": "bye-laws of Test City"}},
        {"type": "web_search_tool_result", "tool_use_id": "srvtoolu_1", "content": [hit]},
        {"type": "text", "text": text[:40]},
        {"type": "text", "text": text[40:]},
    ]


@pytest.fixture
def searching(paid, research, tmp_path):
    sources = tmp_path / "pages.json"
    sources.write_text(
        json.dumps({LAW: "Test Building Bye-laws 2025. The front setback shall be 3 m."}), "utf-8"
    )
    paid.provider.answers = [searched(json.dumps(FOUND)), ANSWER]

    def told(body):
        paid.provider.searches = 3 if "tools" in body else 0

    paid.provider.before = told
    return lambda **more: research(key_search=True, fake_sources=str(sources), **more)


def test_a_key_searches_only_where_the_owner_said_yes(paid, research):
    """D-206 item 4: without the yes no search is made, and none is paid."""
    research()
    assert len(paid.provider.messages) == 4
    assert not any("tools" in m for m in paid.provider.messages)


def test_a_search_with_a_key_is_paid_in_the_same_sum(paid, searching):
    """300 tokens in at $4 and 100 out at $20 a million are $0.0032: 0.32 rupees at 100 for a
    dollar. Three searches at $10 a thousand are $0.03: 3 rupees more, for that one call."""
    shown, result = searching()
    assert shown["state"] == "succeeded" and result["stopped"] is None
    assert result["links_checked"] == [{"url": LAW, "opened": True}]
    first, *topics = paid.provider.messages
    assert first["tools"] == [
        {
            "type": "web_search_20260318",
            "name": "web_search",
            "max_uses": 5,
            "allowed_callers": ["direct"],
        }
    ]
    assert len(topics) == 4 and not any("tools" in m for m in topics)
    assert [r["rupees"] for r in lines(paid)] == [Decimal("3.32")] + [Decimal("0.32")] * 4
    # The record of usage, in dollars: 5 x 0.0032 + 0.03.
    assert Decimal(result["usage"]["cost_usd"]) == Decimal("0.046")


def test_a_search_that_has_no_room_under_a_cap_is_not_made(paid, searching):
    """Beside the question and the longest answer, 5 searches and the 150,000 tokens they may read
    are set aside: in the United States (4 x 150,830 + 20 x 1,000) x 1.1 / 1,000,000 + 0.05
    dollars = 73.5652 rupees."""
    caps(paid, run=73, day=5000, month=50000)
    shown, _ = searching()
    assert shown["state"] == "failed" and "budget_reached" in shown["error"]
    assert "hand in the bye-law" in shown["error"]
    assert paid.provider.messages == []
    caps(paid, run=74, day=5000, month=50000)
    shown, _ = searching()
    assert shown["state"] == "succeeded"


def test_a_search_that_broke_off_stays_counted_whole_and_is_not_bought_again(paid, searching):
    """Nobody knows what it used: all that was set aside stays."""
    paid.provider.broken = "ends"
    shown, _ = searching()
    assert (shown["state"], shown["attempts"]) == ("failed", 1)
    assert [(r["rupees"], r["outcome"]) for r in lines(paid)] == [(Decimal("73.5652"), "counted")]


def test_a_topic_after_a_slow_search_waits_for_the_next_attempt(paid, searching):
    """After a search of 2.7 seconds a topic could run past the job's 5: it would be cut off, paid
    for, and asked again."""
    choose(paid.a)
    paid.provider.wait = 2.7
    shown, _ = searching(job_seconds=5, key_seconds=3.0)
    assert (shown["state"], shown["attempts"]) == ("succeeded", 3)
    assert len(paid.provider.messages) == 3
    assert {r["outcome"] for r in lines(paid)} == {"ok"}


def test_a_search_that_the_provider_pauses_is_counted_and_not_bought_again(paid, searching):
    paid.provider.stop = "pause_turn"
    shown, _ = searching()
    assert (shown["state"], shown["attempts"]) == ("failed", 1)
    assert [(r["rupees"], r["outcome"]) for r in lines(paid)] == [(Decimal("3.32"), "failed")]


def test_where_the_first_model_is_down_the_spare_one_searches_once(paid, searching):
    """The spare is Sonnet: (300 x 2 + 100 x 10) / 1,000,000 + 0.03 dollars = 3.16 rupees."""
    choose(paid.a, spare="claude-sonnet-5-6")
    paid.provider.down_models = {"claude-opus-5-6"}
    shown, _ = searching()
    assert shown["state"] == "succeeded"
    first, second = lines(paid)[:2]
    assert (first["model"], first["rupees"]) == ("claude-opus-5-6", Decimal(0))
    assert (second["model"], second["rupees"]) == ("claude-sonnet-5-6", Decimal("3.16"))


def test_a_search_is_refused_at_the_call_itself_without_the_yes(paid):
    """The key was chosen after the research had looked who pays."""
    path = f"/projects/{paid.project}/rules/research"
    job = paid.a("POST", path, json=ASK).json()["job"]["id"]
    row = "SELECT account_id::text AS a FROM app.projects WHERE project_id = $1::uuid"
    account = paid.env.admin(row, paid.project)[0]["a"].replace("-", "")

    async def go():
        db = Database(paid.settings.database_url)
        await db.open()
        try:
            await gateway.call(db, paid.settings, account, paid.project, job, ["x"], 10**6, True)
        finally:
            await db.close()

    with pytest.raises(gateway.GatewayError) as refused:
        asyncio.run(go())
    assert refused.value.code == "server.gateway.unavailable" and paid.provider.messages == []


def test_tokens_from_the_providers_store_are_counted(paid, research):
    """None are asked for; if some are reported they are not lost. Written ones cost a quarter
    more: 300 + 1,000 + 400 x 1.25 = 1,800 tokens in, with 100 out: 0.92 rupees a call."""
    paid.provider.cached = {"cache_read_input_tokens": 1000, "cache_creation_input_tokens": 400}
    research()
    assert [r["rupees"] for r in lines(paid)] == [Decimal("0.92")] * 4


def test_a_search_that_was_refused_costs_nothing(paid, searching):
    paid.provider.fault = (402, "billing_error")
    searching()
    assert [r["rupees"] for r in lines(paid)] == [Decimal(0)]


def test_the_settings_name_the_price_of_a_search(paid):
    assert paid.a.ok("GET", "/ai/settings")["rupees_search"] is None
    services = paid.app.state.services
    services.settings = replace(services.settings, key_search=True)
    assert paid.a.ok("GET", "/ai/settings")["rupees_search"] == 1.0
