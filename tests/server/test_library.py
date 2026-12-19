"""B0.11 module C4 (`server.library`), D-095: each account's office layer and each project's
layer of the catalogue, stored in versions, checked by the core before they are stored, and
seen only by their own account and project (R23; V25, V26). The layers are written by hand in
the test; their sizes are test values, not researched minimums.
"""

from dataclasses import replace

import pytest
from server_kit import create_project

pytestmark = pytest.mark.database

OFFICE = """{
  "layer": "office",
  "layer_version": 1,
  "space_types": {
    "kitchen": { "presets": { "M": [3.0, 3.9] } }
  }
}"""

OFFICE_2 = OFFICE.replace("3.9", "4.2")

PROJECT = """{
  "layer": "project",
  "layer_version": 1,
  "catalogue_version": "2.0.0"
}"""

# Line 5 names a space type that does not exist.
OFFICE_BROKEN = """{
  "layer": "office",
  "layer_version": 1,
  "space_types": {
    "kitchenn": { "presets": { "M": [3.0, 3.9] } }
  }
}"""

UNAVAILABLE = "Office and project settings are unavailable; the Arcazar standard is in use."


def put_office(caller, text, file="office.json"):
    return caller("PUT", "/library/office", json={"file": file, "text": text})


def put_project(caller, project, text, file="project.json"):
    return caller("PUT", f"/projects/{project}/library", json={"file": file, "text": text})


def test_v25_each_account_and_project_reads_only_its_own_layers(person):
    a, b = person("library-a"), person("library-b")
    assert a.ok("GET", "/library/office")["layer"] is None
    assert put_office(a, OFFICE).json() == {"version": 1}
    assert put_office(a, OFFICE_2).json() == {"version": 2}
    # Made after the office layer, so both pin its version 2 (B0.14 R31, D-136).
    p1, p2 = create_project(a, "One"), create_project(a, "Two")
    office = a.ok("GET", "/library/office")["layer"]
    assert office == {"version": 2, "file": "office.json", "text": OFFICE_2}
    # B never sees A's office layer.
    assert b.ok("GET", "/library/office")["layer"] is None
    # Project 1's layer is project 1's alone; both projects see the office layer.
    assert put_project(a, p1, PROJECT).json() == {"version": 1}
    one = a.ok("GET", f"/projects/{p1}/library")
    two = a.ok("GET", f"/projects/{p2}/library")
    assert one["project"] == {"version": 1, "file": "project.json", "text": PROJECT}
    assert two["project"] is None
    assert one["office"]["version"] == two["office"]["version"] == 2
    # The project keeps the catalogue version it records; the other uses the standard's.
    assert one["catalogue_version"] == "2.0.0"
    assert two["catalogue_version"] == two["standard_version"]
    assert "problem" not in one and "problem" not in two


def test_v26_a_broken_layer_is_refused_and_the_last_good_one_stays(person):
    a = person("library-a")
    p = create_project(a, "One")
    put_office(a, OFFICE)
    refused = put_office(a, OFFICE_BROKEN)
    assert refused.status_code == 422, refused.text
    error = refused.json()["error"]
    assert error["code"] == "server.library.bad_layer"
    assert error["message"].startswith("Not saved: office.json, line 5: ")
    assert "kitchenn" in error["message"]
    assert error["message"].endswith(". The last good version stays.")
    assert a.ok("GET", "/library/office")["layer"]["version"] == 1
    assert a.ok("GET", "/library/office")["layer"]["text"] == OFFICE
    # A project layer is checked over the office layer in use; a wrong kind is refused too.
    wrong = put_project(a, p, OFFICE)
    assert wrong.status_code == 422
    assert wrong.json()["error"]["code"] == "server.library.bad_layer"
    assert a.ok("GET", f"/projects/{p}/library")["project"] is None


def test_v26_switched_off_projects_use_the_standard_and_say_so(server_env, issuer):
    from api.web import create_app
    from fastapi.testclient import TestClient  # noqa: TID251 - a server with the switch off
    from server_kit import Caller

    settings = replace(server_env.settings(), library_off=True)
    with TestClient(create_app(settings, key_source=issuer.key_source())) as client:
        a = Caller(client, issuer.token("library-off", email="off@example.org"))
        p = create_project(a, "Off")
        seen = a.ok("GET", f"/projects/{p}/library")
        assert seen["catalogue_version"] == seen["standard_version"]
        assert seen["office"] is None and seen["project"] is None
        assert seen["problem"] == {"code": "server.library.unavailable", "message": UNAVAILABLE}
        assert a.ok("GET", "/library/office")["problem"]["code"] == "server.library.unavailable"
        for answer in (put_office(a, OFFICE), put_project(a, p, PROJECT)):
            assert answer.status_code == 503
            assert answer.json()["error"] == {
                "code": "server.library.unavailable",
                "message": UNAVAILABLE,
                "request_id": answer.json()["error"]["request_id"],
            }
        # Editing goes on.
        a.ok(
            "POST",
            f"/projects/{p}/commands",
            json={
                "command": {
                    "name": "zone.add",
                    "version": 1,
                    "args": {
                        "id": "0" * 31 + "1",
                        "parent": "site",
                        "name": "Z",
                        "use": "residential",
                    },
                }
            },
        )


def test_v26_with_the_library_down_projects_use_the_standard_and_say_so(person, server_env):
    a = person("library-a")
    p = create_project(a, "One")
    put_project(a, p, PROJECT)
    server_env.admin("REVOKE SELECT ON app.catalogue_layers FROM arcazar_app")
    seen = a.ok("GET", f"/projects/{p}/library")
    assert seen["catalogue_version"] == seen["standard_version"]
    assert seen["problem"] == {"code": "server.library.unavailable", "message": UNAVAILABLE}


def test_the_switch_is_read_from_the_environment():
    from api.config import ConfigError, Settings

    base = {
        "ARCAZAR_DATABASE_URL": "postgresql://u@h/d",
        "ARCAZAR_STORAGE": "s3:bucket",
        "ARCAZAR_ISSUER": "i",
        "ARCAZAR_AUDIENCE": "a",
        "ARCAZAR_JWKS_URL": "https://k",
    }
    assert Settings.from_env(base).library_off is False
    assert Settings.from_env({**base, "ARCAZAR_LIBRARY": "off"}).library_off is True
    with pytest.raises(ConfigError, match="ARCAZAR_LIBRARY must be on or off"):
        Settings.from_env({**base, "ARCAZAR_LIBRARY": "maybe"})


def test_a_layer_too_large_is_refused_before_the_core_reads_it(person):
    a = person("library-a")
    answer = put_office(a, " " * 300_000)
    assert answer.status_code == 422


def test_d100_a_size_under_its_reference_minimum_is_saved_with_a_note(person):
    # The kitchen's reference minimum is 5.0 m² and 1.8 m wide (minimums.json); a 1.5 m by
    # 3.0 m office kitchen is narrower: saved, and the note travels with the layers (D-100).
    a = person("library-a")
    small = (
        '{"layer": "office", "layer_version": 1,'
        ' "space_types": {"kitchen": {"presets": {"M": [1.5, 3.0]}}}}'
    )
    assert put_office(a, small).json() == {"version": 1}
    # Made after the office layer, so it pins it (B0.14 R31, D-136).
    p = create_project(a, "One")
    found = a.ok("GET", f"/projects/{p}/library")
    assert found["notes"] == [
        "office.json: space type kitchen M: 1.5 m by 3 m is under its reference minimum"
        " kitchen (a reference, not a limit)"
    ]
