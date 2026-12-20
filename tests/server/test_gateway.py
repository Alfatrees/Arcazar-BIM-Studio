"""B0.6 module H (`server.gateway`): the one route from the server to an AI model, inside a
budget, with a usage record for every call (R14, R24; V15, V25). Only the fake model is used
(tests rule); a real model's runs are key checks (D-148).

The token counts are the fake model's own, set below; the budget of 1,000 tokens is a test
value. Three replies of 300 + 100 = 400 tokens each: after two calls 800 tokens are used, the
third call starts under the budget and ends at 1,200; a fourth is refused.
"""

import asyncio
import json
from dataclasses import replace

import pytest
from server_kit import create_project

pytestmark = pytest.mark.database


def fake_model(tmp_path, replies=None, fail=False):
    path = tmp_path / "fake-model.json"
    reply = {"text": "{}", "input_tokens": 300, "output_tokens": 100}
    path.write_text(json.dumps({"replies": replies or [reply], "fail": fail}), "utf-8")
    return str(path)


def job_in(server_env, person, name="Gateway"):
    """A project with one queued job, as the research route would make it."""
    a = person("gateway-a")
    project = create_project(a, name)
    job = a.ok("POST", f"/projects/{project}/export", json={})["job"]["id"]
    account = server_env.admin(
        "SELECT account_id::text AS a FROM app.projects WHERE project_id = $1::uuid", project
    )[0]["a"]
    return account.replace("-", ""), project, job


async def calls(settings, account, project, job, n, budget=1000):
    from api.db import Database
    from api.gateway import GatewayError, call

    db = Database(settings.database_url)
    await db.open()
    answers = []
    try:
        for _ in range(n):
            try:
                reply = await call(db, settings, account, project, job, ["hello"], budget)
                answers.append(reply.text)
            except GatewayError as error:
                answers.append(error.code)
    finally:
        await db.close()
    return answers


def usage(server_env, job):
    return server_env.admin(
        "SELECT call, provider, model, input_tokens, output_tokens, outcome"
        " FROM app.ai_usage WHERE job_id = $1::uuid ORDER BY call",
        job,
    )


def test_v15_every_call_is_recorded_and_the_budget_stops_the_job(
    server, server_env, person, tmp_path
):
    account, project, job = job_in(server_env, person)
    settings = replace(server_env.settings(), ai_provider="fake", fake_model=fake_model(tmp_path))
    answers = asyncio.run(calls(settings, account, project, job, 4))
    assert answers == ["{}", "{}", "{}", "server.gateway.budget_reached"]
    rows = usage(server_env, job)
    assert [(r["call"], r["input_tokens"], r["output_tokens"], r["outcome"]) for r in rows] == [
        (1, 300, 100, "ok"),
        (2, 300, 100, "ok"),
        (3, 300, 100, "ok"),
    ]
    assert {(r["provider"], r["model"]) for r in rows} == {("fake", "fake")}


def test_v15_the_budget_message_names_the_amount(server, server_env, person, tmp_path):
    from api.gateway import budget_reached

    assert budget_reached(1000).message == "This job reached its budget of 1,000 tokens."


def test_v25_an_unreachable_model_is_a_structured_problem_and_recorded(
    server, server_env, person, tmp_path
):
    account, project, job = job_in(server_env, person)
    settings = replace(
        server_env.settings(), ai_provider="fake", fake_model=fake_model(tmp_path, fail=True)
    )
    assert asyncio.run(calls(settings, account, project, job, 1)) == ["server.gateway.unavailable"]
    rows = usage(server_env, job)
    assert [(r["call"], r["input_tokens"], r["output_tokens"], r["outcome"]) for r in rows] == [
        (1, 0, 0, "failed")
    ]


def test_no_model_set_up_answers_key_missing(server, server_env, person):
    account, project, job = job_in(server_env, person)
    settings = server_env.settings()  # no AI provider set
    assert asyncio.run(calls(settings, account, project, job, 1)) == ["server.gateway.key_missing"]
    assert usage(server_env, job) == []


def test_usage_records_stay_in_their_project(server, server_env, person, tmp_path):
    account, project, job = job_in(server_env, person)
    settings = replace(server_env.settings(), ai_provider="fake", fake_model=fake_model(tmp_path))
    asyncio.run(calls(settings, account, project, job, 1))
    _, other, _ = job_in(server_env, person, "Other")
    count = "SELECT count(*) AS n FROM app.ai_usage"
    assert server_env.as_app(count, context=(account, project))[0]["n"] == 1
    for context in ((account, other), (account, ""), None):
        assert server_env.as_app(count, context=context)[0]["n"] == 0, context
    with pytest.raises(Exception, match="permission denied"):
        server_env.as_app("DELETE FROM app.ai_usage RETURNING 1", context=(account, project))


def test_the_settings_read_the_gateway_and_keep_the_key_secret():
    from api.config import ConfigError, Settings

    base = {
        "ARCAZAR_DATABASE_URL": "postgresql://u@h/d",
        "ARCAZAR_STORAGE": "s3:bucket",
        "ARCAZAR_ISSUER": "i",
        "ARCAZAR_AUDIENCE": "a",
        "ARCAZAR_JWKS_URL": "https://example.invalid/jwks",
    }
    assert Settings.from_env(base).ai_provider == ""
    fake = Settings.from_env({**base, "ARCAZAR_AI": "fake", "ARCAZAR_FAKE_MODEL": "m.json"})
    assert (fake.ai_provider, fake.fake_model) == ("fake", "m.json")
    keyed = Settings.from_env({**base, "ARCAZAR_AI_KEY": "sk-test-not-real"})
    assert "sk-test-not-real" in keyed.secrets
    assert "sk-test-not-real" not in repr(keyed)
    with pytest.raises(ConfigError, match="ARCAZAR_AI"):
        Settings.from_env({**base, "ARCAZAR_AI": "someone-else"})


def test_any_fault_of_a_provider_is_recorded_as_a_failed_call(server, server_env, person, tmp_path):
    """Review finding 7c: not only an unreachable model; a reply the provider cannot read (here
    a scripted reply with no token counts) still leaves its usage record."""
    account, project, job = job_in(server_env, person)
    broken = fake_model(tmp_path, replies=[{"text": "{}"}])
    settings = replace(server_env.settings(), ai_provider="fake", fake_model=broken)
    assert asyncio.run(calls(settings, account, project, job, 1)) == ["server.gateway.unavailable"]
    rows = usage(server_env, job)
    assert [(r["call"], r["input_tokens"], r["outcome"]) for r in rows] == [(1, 0, "failed")]


def test_two_calls_at_once_are_both_recorded(server, server_env, person, tmp_path):
    """Review finding 7b: two runners of one job (after a lost lease) each keep their record."""
    account, project, job = job_in(server_env, person)
    settings = replace(server_env.settings(), ai_provider="fake", fake_model=fake_model(tmp_path))

    async def both():
        from api.db import Database
        from api.gateway import call

        db = Database(settings.database_url)
        await db.open()
        try:
            return await asyncio.gather(
                *(call(db, settings, account, project, job, ["hi"], 10_000) for _ in range(2))
            )
        finally:
            await db.close()

    assert [r.text for r in asyncio.run(both())] == ["{}", "{}"]
    assert [(r["call"], r["outcome"]) for r in usage(server_env, job)] == [(1, "ok"), (2, "ok")]
