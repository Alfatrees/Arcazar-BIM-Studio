"""B0.29 R6, R7; V3: research that a person's key pays for. A topic that was answered is never paid
for twice, and what was found is handed over when the work cannot go on."""

import json
import re
from decimal import Decimal
from pathlib import Path

import pytest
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
