"""`server.jobs` with only what it stands on (B1.22 R37, V16). `just test-alone server.jobs` runs it while no
module above it can be loaded; a project is therefore written straight into the database."""

import pytest
from server_kit import bare_project, in_project

pytestmark = pytest.mark.database


def test_a_job_is_queued_in_its_project_and_its_words_are_kept_beside_it(server_env):
    from api.errors import NotFound
    from api.jobs.queue import enqueue, texts_of

    at, other = bare_project(server_env), bare_project(server_env)
    job = in_project(
        server_env,
        at,
        lambda c: enqueue(c, at.account, at.project, "export", {"n": 1}, {"note": "my words"}),
    )
    texts = in_project(server_env, at, lambda c: texts_of(c, job["id"]))
    assert texts == {"note": "my words"}
    assert server_env.admin("SELECT kind, state FROM app.jobs") == [
        {"kind": "export", "state": "queued"}
    ]
    assert in_project(server_env, other, lambda c: texts_of(c, job["id"])) == {}
    with pytest.raises(NotFound):
        in_project(server_env, other, lambda c: enqueue(c, other.account, at.project, "export", {}))
