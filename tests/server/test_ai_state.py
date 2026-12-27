"""B0.29 R19 to R21, V11: why no AI answers, as the server says it to the chat; each reason made with
the stand-in provider, then put right. No answer holds a key or a part of one."""

from dataclasses import replace
from datetime import UTC, datetime

import pytest
from agent_kit import task
from api.gateway import spending
from provider_kit import KEY, OTHER_KEY, caps, uses

pytestmark = pytest.mark.database

REFUSED = "sk-ant-refused-an-invented-key-of-the-tests"


def says(paid):
    """The reason for the account, and the reason for the project."""
    model = paid.a.ok("GET", "/ai-model")
    here = paid.a.ok("GET", f"/projects/{paid.project}/agent-work")
    for answer in (model, here):
        for key in (KEY, OTHER_KEY, REFUSED):
            assert key not in str(answer) and key[-4:] not in str(answer)
    assert model["ready"] is (model["reason"] is None)
    return model["reason"], here["reason"]


def ask():
    return task("rule-adviser")


def test_ready_when_nothing_is_wrong(paid):
    assert says(paid) == (None, None)


def test_a_key_that_is_refused_in_the_middle_of_work_is_said_until_another_is_there(paid):
    paid.provider.fault = (401, "authentication_error")
    paid.run(ask())
    assert says(paid) == ("server.gateway.key_refused", None)
    (key,) = paid.a.ok("GET", "/ai/settings")["keys"]
    assert key["test"] == "refused"
    paid.provider.fault = None
    # The provider takes it again: its free test says so.
    paid.a.ok("POST", "/ai/keys/anthropic/test")
    assert says(paid) == (None, None)


def test_a_refusal_of_the_old_key_is_not_held_against_a_new_one(paid):
    def replaced(_):
        paid.provider.before = None
        paid.a.ok("PUT", "/ai/keys/anthropic", json={"key": OTHER_KEY})

    paid.provider.before = replaced
    paid.provider.fault = (401, "authentication_error")
    paid.run(ask())
    assert says(paid) == (None, None)


def test_a_provider_that_is_down_is_said_and_is_over_after_two_minutes(paid, monkeypatch):
    paid.provider.down = True
    paid.run(ask())
    assert says(paid)[0] == "server.gateway.provider_down"
    until = datetime.fromisoformat(paid.a.ok("GET", "/ai-model")["until"])
    assert 0 < (until - datetime.now(UTC)).total_seconds() <= 120
    # Nobody knows whether it is still so after that: a person may ask again.
    paid.env.admin(
        "UPDATE app.ai_keys SET trouble_at = now() - interval '121 seconds' RETURNING provider"
    )
    assert says(paid) == (None, None)


def test_a_free_test_says_that_the_provider_is_back(paid):
    paid.provider.down = True
    paid.run(ask())
    assert paid.a("POST", "/ai/keys/anthropic/test").status_code == 503
    assert says(paid)[0] == "server.gateway.provider_down"
    paid.provider.down = False
    paid.a.ok("POST", "/ai/keys/anthropic/test")
    assert says(paid) == (None, None)


def test_a_spare_model_that_answers_leaves_nothing_wrong(paid):
    from provider_kit import choose

    choose(paid.a, spare="claude-sonnet-5-6")
    paid.provider.down_models = {"claude-opus-5-6"}
    paid.provider.content = uses("task.finish", summary="Done.")
    paid.run(ask())
    assert says(paid) == (None, None)


def test_an_account_without_credit_is_said_until_it_is_tested_again(paid):
    paid.provider.fault = (402, "billing_error")
    paid.run(ask())
    assert says(paid)[0] == "server.gateway.no_credit"
    paid.provider.fault = None
    paid.a.ok("POST", "/ai/keys/anthropic/test")
    assert says(paid) == (None, None)


def test_the_spending_limit_at_the_provider_is_said_until_it_is_tested_again(paid):
    paid.provider.fault = (429, "rate_limit_error")
    paid.provider.fault_code = "enforced_spend_limit_reached"
    paid.run(ask())
    assert says(paid)[0] == "server.gateway.provider_limit"
    paid.provider.fault = None
    paid.a.ok("POST", "/ai/keys/anthropic/test")
    assert says(paid) == (None, None)


def test_a_server_that_lost_its_lock_for_keys_says_so(paid):
    services = paid.app.state.services
    services.settings = replace(services.settings, seal_key=None)
    assert says(paid)[0] == "server.gateway.no_seal"


def test_a_key_whose_caps_are_not_confirmed_is_kept_and_cannot_be_used(paid):
    paid.a.ok("DELETE", "/ai/keys/anthropic")
    # A key that was removed is no fault: nothing is connected.
    assert says(paid)[0] == "server.gateway.no_key"
    paid.a.ok("PUT", "/ai/keys/anthropic", json={"key": OTHER_KEY})
    assert says(paid)[0] == "server.gateway.caps_missing"
    caps(paid)
    assert says(paid) == (None, None)
    assert paid.provider.messages == []


def test_the_cap_of_a_day_is_of_its_project_and_is_raised_or_waited_for(paid, monkeypatch):
    caps(paid, run=3, day=3, month=100)
    paid.provider.tokens_out = 1000  # 2.12 rupees: the next call has no room in 3
    paid.provider.content = uses("task.finish", summary="Done.")
    paid.run(ask())
    assert says(paid) == (None, None)
    paid.run(ask())
    assert says(paid) == (None, "server.gateway.day_reached")
    here = paid.a.ok("GET", f"/projects/{paid.project}/agent-work")
    until = datetime.fromisoformat(here["until"])
    # The day begins at midnight in India, 18:30 of the day before in London.
    assert (until.astimezone(UTC).hour, until.astimezone(UTC).minute) == (18, 30)
    assert 0 < (until - datetime.now(UTC)).total_seconds() <= 24 * 3600
    # Another project has its own day.
    from server_kit import create_project

    first, paid.project = paid.project, create_project(paid.a, "Second")
    assert says(paid) == (None, None)
    paid.project = first
    # The next day it is over by itself; and a person may raise the cap today.
    monkeypatch.setattr(spending, "now", lambda: until)
    assert says(paid) == (None, None)
    monkeypatch.undo()
    assert says(paid)[1] == "server.gateway.day_reached"
    caps(paid, run=3, day=30, month=100)
    assert says(paid) == (None, None)


def test_the_cap_of_a_month_is_said_with_the_day_it_begins_anew(paid):
    caps(paid, run=3, day=3, month=3)
    paid.provider.tokens_out = 1000
    paid.provider.content = uses("task.finish", summary="Done.")
    paid.run(ask())
    paid.run(ask())
    assert says(paid)[1] == "server.gateway.month_reached"
    until = datetime.fromisoformat(
        paid.a.ok("GET", f"/projects/{paid.project}/agent-work")["until"]
    ).astimezone(spending.zone(paid.settings))
    assert (until.day, until.hour, until.minute) == (1, 0, 0)
    caps(paid, run=3, day=30, month=100)
    assert says(paid) == (None, None)


def test_the_ai_off_for_the_project_is_said_there_only(paid):
    from server_kit import create_project

    path = f"/projects/{paid.project}/ai-privacy"
    paid.a.ok("PUT", path, json={"off": True})
    assert says(paid) == (None, "server.gateway.project_off")
    first, paid.project = paid.project, create_project(paid.a, "Second")
    assert says(paid) == (None, None)
    paid.project = first
    paid.a.ok("PUT", path, json={"off": False})
    assert says(paid) == (None, None)


def test_a_plan_is_not_judged_by_the_trouble_of_a_key(paid):
    from provider_kit import choose

    paid.provider.down = True
    paid.run(ask())
    choose(paid.a, pays="plan")
    assert paid.a.ok("GET", "/ai-model")["reason"] is None


def test_the_invitation_that_was_put_away_stays_away_for_that_person(agents):
    a, b = agents.a, agents.person("invited-b")
    assert a.ok("GET", "/ai-model")["invitation_answered"] is False
    a.ok("PUT", "/ai/invitation", json={"answered": True})
    a.ok("PUT", "/ai/invitation", json={"answered": True})
    assert a.ok("GET", "/ai-model")["invitation_answered"] is True
    assert b.ok("GET", "/ai-model")["invitation_answered"] is False
    # Put back, as every setting can be (R2).
    a.ok("PUT", "/ai/invitation", json={"answered": False})
    assert a.ok("GET", "/ai-model")["invitation_answered"] is False


def test_the_month_is_added_up_and_warns_before_its_cap(paid):
    paid.provider.tokens_out = 1000  # 2.1216 rupees a run
    paid.provider.content = uses("task.finish", summary="Done.")
    caps(paid, run=3, day=5, month=6)
    paid.run(ask())
    found = paid.a.ok("GET", "/ai/usage")
    # 2.12 of 6 is 35 in a hundred, 4.24 is 71, and with a cap of 5 it is 85.
    assert (found["cap"], found["near"]) == (6, False)
    paid.run(ask())
    found = paid.a.ok("GET", "/ai/usage")
    assert (found["month_rupees"], found["near"]) == ("4.24", False)
    caps(paid, run=3, day=5, month=5)
    found = paid.a.ok("GET", "/ai/usage")
    assert (found["cap"], found["near"]) == (5, True)
    for what, name in (("day", None), ("agent", "rule-adviser"), ("project_name", "Agents")):
        (one,) = found["sums"][what]
        assert (one["calls"], one["tokens"], one["rupees"]) == (2, 2600, "4.24"), what
        assert name is None or one["name"] == name


def test_a_month_without_a_key_has_no_cap(agents):
    found = agents.a.ok("GET", "/ai/usage")
    assert (found["cap"], found["near"], found["sums"]["day"]) == (None, False, [])


def test_two_projects_of_one_name_have_a_line_each(paid):
    paid.provider.content = uses("task.finish", summary="Done.")
    paid.run(ask())
    paid.project = paid.a.ok("POST", "/projects", json={"name": "Agents"})["project"]["id"]
    paid.site()
    paid.run(ask())
    found = paid.a.ok("GET", "/ai/usage")["sums"]["project_name"]
    assert [one["calls"] for one in found] == [1, 1]
    assert len({one["id"] for one in found}) == 2
    assert len({one["name"] for one in found}) == 1


def test_a_choice_leaves_what_was_changed_elsewhere_since(paid):
    """A page opened earlier changes one thing: who pays was changed in another tab, and stays."""
    paid.a.ok("PUT", "/ai/settings", json={"pays": "plan", "model": "claude-haiku-5-5"})
    found = paid.a.ok("PUT", "/ai/settings", json={"thought": "low"})
    assert (found["pays"], found["model"], found["thought"]) == ("plan", "claude-haiku-5-5", "low")
    # Checked as a whole: the spare one may not be the first one, whoever changed which.
    assert paid.a("PUT", "/ai/settings", json={"spare": "claude-haiku-5-5"}).status_code == 422
    assert paid.a.ok("PUT", "/ai/settings", json={"model": None})["pays"] == "plan"
