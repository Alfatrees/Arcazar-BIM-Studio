"""`server.files` with only what it stands on (B1.22 R37, V16). `just test-alone server.files` runs it while no
module above it can be loaded; a project is therefore written straight into the database."""

import pytest
from server_kit import bare_project

pytestmark = pytest.mark.database


def test_a_file_is_stored_and_given_back_to_its_owner_alone(server_env, person):
    at, other = bare_project(server_env), bare_project(server_env)
    owner, stranger = person(at.person), person(other.person)
    path = f"/projects/{at.project}/uploads"
    made = owner.ok("POST", f"{path}?name=plan.pdf", content=b"\x00the plan")["upload"]
    assert (made["name"], made["size"]) == ("plan.pdf", 9)
    assert owner.ok("GET", f"{path}/{made['id']}") == b"\x00the plan"
    assert stranger("GET", f"{path}/{made['id']}").status_code == 404
