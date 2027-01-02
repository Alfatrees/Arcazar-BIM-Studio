"""`server.library` with only what it stands on (B1.22 R37, V16). `just test-alone server.library` runs it while no
module above it can be loaded; a project is therefore written straight into the database."""

import asyncio

import pytest
from server_kit import bare_project, pinned_project

pytestmark = pytest.mark.database


def test_a_project_opens_with_the_catalogue_it_is_pinned_to(server_env):
    from api.core import standard_bundle

    at = bare_project(server_env)
    _, model = pinned_project(server_env, at)
    built_in = asyncio.run(standard_bundle())["fingerprint"]
    rows = server_env.admin("SELECT standard_fingerprint, office_version FROM app.project_pin")
    assert rows == [{"standard_fingerprint": built_in, "office_version": None}]
    assert asyncio.run(pin_of(model))["standard"] == built_in


async def pin_of(model):
    return await model.pin()


def test_the_bye_laws_that_come_with_it_are_read():
    from api import governing

    assert governing.shipped() and governing.places()
