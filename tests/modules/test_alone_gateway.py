"""`server.gateway` with only what it stands on (B1.22 R37, V16). `just test-alone server.gateway` runs it while no
module above it can be loaded; a project is therefore written straight into the database."""

import asyncio
import json
from dataclasses import replace

import pytest
from server_kit import bare_project

pytestmark = pytest.mark.database


def test_a_call_is_recorded_and_the_budget_stops_the_next(server_env, tmp_path):
    from api.db import Database
    from api.gateway import GatewayError, call

    at = bare_project(server_env)
    job = server_env.admin(
        "INSERT INTO app.jobs (job_id, account_id, project_id, kind, arguments)"
        " VALUES (gen_random_uuid(), $1::uuid, $2::uuid, 'rules.research', '{}')"
        " RETURNING job_id::text AS j",
        at.account,
        at.project,
    )[0]["j"].replace("-", "")
    script = tmp_path / "fake.json"
    script.write_text(
        json.dumps({"replies": [{"text": "yes", "input_tokens": 300, "output_tokens": 100}]})
    )
    settings = replace(server_env.settings(), ai_provider="fake", fake_model=str(script))

    async def twice():
        db = Database(settings.database_url)
        await db.open()
        try:
            first = await call(db, settings, at.account, at.project, job, ["hello"], 400)
            with pytest.raises(GatewayError) as refused:
                await call(db, settings, at.account, at.project, job, ["hello"], 400)
            return first.text, refused.value.code
        finally:
            await db.close()

    assert asyncio.run(twice()) == ("yes", "server.gateway.budget_reached")
    assert server_env.admin("SELECT input_tokens, output_tokens, outcome FROM app.ai_usage") == [
        {"input_tokens": 300, "output_tokens": 100, "outcome": "ok"}
    ]
