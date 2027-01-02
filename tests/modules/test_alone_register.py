"""`server.register` with only what it stands on (B1.22 R37, V16). `just test-alone server.register` runs it while no
module above it can be loaded; a project is therefore written straight into the database."""

import asyncio

import pytest
from server_kit import bare_project, in_project, pinned_project

pytestmark = pytest.mark.database


def test_the_rows_are_stored_and_one_that_was_changed_by_hand_is_found(server_env):
    from api import register
    from api.history.store import store_state

    at = bare_project(server_env)
    storage, model = pinned_project(server_env, at)
    settings = server_env.settings()

    async def write(c):
        await store_state(c, storage, at.account, at.project, at.option, 0, model)
        await register.write_all(c, settings, at.account, at.option, model)
        rows = await register.stored_rows(c, at.project, at.option)
        return rows, await register.drift(c, storage, at.project, at.option, 0)

    rows, drift = in_project(server_env, at, write)
    assert [r["element"] for r in rows] == [r["element"] for r in asyncio.run(all_of(model))]
    assert rows and drift == []
    server_env.admin("UPDATE app.elements SET name = 'By hand' WHERE element = 'project'")
    drift = in_project(
        server_env, at, lambda c: register.drift(c, storage, at.project, at.option, 0)
    )
    assert [f["element"] for f in drift] == ["project"]


async def all_of(model):
    return sorted(await model.elements(), key=lambda r: r["element"])
