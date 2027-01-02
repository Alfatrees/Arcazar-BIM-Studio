"""`server.base` with only what it stands on (B1.22 R37, V16). `just test-alone server.base` runs it while no
module above it can be loaded; a project is therefore written straight into the database."""

import pytest
from server_kit import bare_project, in_project

pytestmark = pytest.mark.database


def test_a_project_and_its_option_are_found_and_a_strangers_are_not(server_env):
    from api.errors import NotFound
    from api.rows import one, option_row

    mine, other = bare_project(server_env), bare_project(server_env)
    row = in_project(server_env, mine, lambda c: one(c, mine.project))
    assert (row["project_id"], row["name"]) == (mine.project, "Bare")
    current = in_project(server_env, mine, lambda c: option_row(c, mine.project, None, lock=False))
    assert current["option_id"] == mine.option
    for ask in (
        lambda c: one(c, other.project),
        lambda c: option_row(c, mine.project, other.option, lock=True),
        lambda c: option_row(c, other.project, None, lock=False),
    ):
        with pytest.raises(NotFound):
            in_project(server_env, mine, ask)


def test_a_job_past_its_limit_ends_and_its_module_is_told(server_env, monkeypatch):
    from api.jobs import work

    at = bare_project(server_env)
    job = server_env.admin(
        "INSERT INTO app.jobs (job_id, account_id, project_id, kind, arguments, state, started_at)"
        " VALUES (gen_random_uuid(), $1::uuid, $2::uuid, 'report', '{\"a\": 1}', 'running',"
        " now() - interval '1 day') RETURNING job_id::text AS j",
        at.account,
        at.project,
    )[0]["j"].replace("-", "")
    settings = server_env.settings()
    # Without the list of the endings the job is not ended in silence: it stays as it was.
    monkeypatch.setattr(work, "_endings", work._not_told)
    with pytest.raises(RuntimeError, match="endings"):
        in_project(server_env, at, lambda c: work.fail_stuck(c, settings, job))
    told = []

    async def end(c, ended):
        told.append((ended.job, ended.project, ended.arguments, ended.failed))

    work.hand_in_endings(lambda: {"report": end})
    assert in_project(server_env, at, lambda c: work.fail_stuck(c, settings, job)) is True
    assert told == [(job, at.project, {"a": 1}, True)]
    assert in_project(server_env, at, lambda c: work.fail_stuck(c, settings, job)) is False
