"""`server.history` with only what it stands on (B1.22 R37, V16). `just test-alone server.history` runs it while no
module above it can be loaded; a project is therefore written straight into the database."""

import asyncio

import pytest
from server_kit import bare_project, in_project, pinned_project, set_info

pytestmark = pytest.mark.database


def test_a_change_is_stored_and_the_option_opens_again_the_same(server_env):
    from api.history.cache import ModelCache
    from api.history.store import append, open_model, store_state

    at = bare_project(server_env)
    storage, model = pinned_project(server_env, at)

    async def change(c):
        await store_state(c, storage, at.account, at.project, at.option, 0, model)
        answer, _ = await append(
            c,
            storage,
            ModelCache(),
            at.account,
            at.project,
            at.option,
            at.person,
            "apply",
            set_info("Changed"),
        )
        return answer["sequence"]

    last = in_project(server_env, at, change)
    assert last == 1
    opened, sequence = in_project(
        server_env,
        at,
        lambda c: open_model(c, storage, at.account, at.project, at.option, last),
    )
    assert sequence == 1
    assert asyncio.run(info(opened))["name"] == "Changed"


async def info(model):
    return await model.project_info()
