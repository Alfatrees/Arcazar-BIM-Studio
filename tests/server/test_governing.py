"""B0.20 module B (`server.library`, `server.projects`): the bye-law follows from the site's
place and a person's choice of authority and use (R4, R5, R9; V4, V5). The sheets and the places
are the shipped ones; a newer version is the shipped office sheet with one figure changed, a
test value.
"""

import copy
import json
from pathlib import Path

import pytest
from server_kit import create_project

pytestmark = pytest.mark.database

ROOT = Path(__file__).resolve().parents[2]
PACK = ROOT / "packs" / "rule-sheets"
OFFICE = json.loads((PACK / "up" / "da-commercial-office.json").read_text("utf-8"))
PLACES = json.loads((PACK / "places.json").read_text("utf-8"))
LUCKNOW = (26.85, 80.95)
NOIDA = (28.57, 77.33)
LDA = "Lucknow Development Authority"


def pin(caller, project, at):
    command = {
        "name": "site.set_location",
        "version": 1,
        "args": {"latitude": at[0], "longitude": at[1], "north_angle": 0.0},
    }
    caller.ok("POST", f"/projects/{project}/commands", json={"command": command})


def project_at(caller, at, name="Place"):
    project = create_project(caller, name)
    pin(caller, project, at)
    return project


def look(caller, project):
    return caller.ok("GET", f"/projects/{project}/governing")


def choose(caller, project, authority=LDA, use="commercial-office", **more):
    body = {"authority": authority, "use": use, **more}
    return caller("POST", f"/projects/{project}/governing", json=body)


def refused(answer, status, code):
    assert answer.status_code == status, (answer.status_code, answer.text)
    error = answer.json()["error"]
    assert error["code"] == code, error
    return error["message"]


def entries(caller, project):
    return caller.ok("GET", f"/projects/{project}/history")["entries"]


def newer_office(front=9):
    sheet = copy.deepcopy(OFFICE)
    sheet["header"]["version"] = "10"  # after "2" as a number, before it as text
    row = next(v for v in sheet["values"] if v["key"] == "setback.front")["rows"][0]
    row["value"] = front
    return sheet


def test_without_a_pin_nothing_is_proposed_or_accepted(person):
    a = person("govern-a")
    project = create_project(a, "No pin")
    seen = look(a, project)
    assert (seen["pin"], seen["states"], seen["proposed"], seen["governing"]) == (
        False,
        [],
        None,
        None,
    )
    assert "pin" in refused(choose(a, project), 422, "server.library.place_unknown")


def test_v4_each_authoritys_town_is_in_its_state(person):
    a = person("govern-a")
    project = create_project(a, "Towns")
    for state in PLACES["states"]:
        for town in state["authorities"]:
            if town["latitude"] is None:
                continue
            pin(a, project, (town["latitude"], town["longitude"]))
            seen = look(a, project)
            assert [s["name"] for s in seen["states"]] == [state["name"]], town["name"]
            assert seen["proposed"]["name"] == town["name"]
            assert seen["proposed"]["state"] == state["name"]


def test_v4_a_place_not_held_and_one_near_the_edge(person):
    a = person("govern-a")
    delhi = project_at(a, (28.65, 77.05))
    assert look(a, delhi)["states"] == []
    message = refused(choose(a, delhi), 422, "server.library.place_unknown")
    assert message == "The site's place is not in the bye-law database."
    assert look(a, project_at(a, NOIDA))["states"][0]["ask"] is True
    assert look(a, project_at(a, LUCKNOW))["states"][0]["ask"] is False


def test_v5_lucknow_is_proposed_and_governs_only_once_confirmed(person):
    a = person("govern-a")
    project = project_at(a, LUCKNOW)
    before = len(entries(a, project))
    seen = look(a, project)
    assert seen["proposed"]["name"] == LDA and seen["proposed"]["kind"] == "development"
    assert seen["governing"] is None
    assert len(entries(a, project)) == before  # looking changes nothing
    # Every shipped sheet is a use to choose from.
    assert len(seen["states"][0]["uses"]) == len(list((PACK / "up").glob("*.json")))

    done = choose(a, project).json()
    seen = look(a, project)
    assert seen["governing"] == {
        "authority": LDA,
        "sheet": "IN-UP-DA-2025-commercial-office",
        "use": "commercial-office",
        "version": "2",
    }
    assert seen["update"] is None
    # One command, in the person's name, so undo takes it back.
    new = entries(a, project)[before:]
    assert [e["command"]["name"] for e in new] == ["rules.attach"]
    assert new[0]["sequence"] == done["sequence"]
    assert "person" in new[0]["author"]
    a.ok("POST", f"/projects/{project}/undo", json={})
    assert look(a, project)["governing"] is None


def test_v5_an_industrial_authority_gets_no_state_bye_law(person):
    a = person("govern-a")
    project = project_at(a, NOIDA)
    assert look(a, project)["proposed"]["kind"] == "industrial"
    before = len(entries(a, project))
    for name in ("Noida Authority", "noida authority"):
        # Not even when a person calls it an unlisted development authority.
        message = refused(
            choose(a, project, authority=name, unlisted=True), 422, "server.library.no_rules"
        )
        assert message.startswith("No bye-laws are held yet for Noida Authority."), message
    assert len(entries(a, project)) == before
    assert look(a, project)["governing"] is None


def test_an_unlisted_authority_only_when_a_person_says_it_is_one(person):
    a = person("govern-a")
    project = project_at(a, LUCKNOW)
    name = "Unnao-Shuklaganj Development Authority"
    refused(choose(a, project, authority=name), 422, "server.library.no_rules")
    refused(
        choose(a, project, authority=name, unlisted=True, state="Bihar"),
        422,
        "server.library.no_rules",
    )
    assert choose(a, project, authority=name, unlisted=True).status_code == 200
    assert look(a, project)["governing"]["authority"] == name


def test_another_use_or_authority_changes_the_bye_law_and_the_same_is_refused(person):
    a = person("govern-a")
    project = project_at(a, LUCKNOW)
    refused(choose(a, project, use="palace"), 422, "server.library.no_rules")
    choose(a, project)
    refused(choose(a, project), 409, "server.library.governs_already")
    before = len(entries(a, project))
    assert choose(a, project, use="commercial-retail-shop").status_code == 200
    assert look(a, project)["governing"]["use"] == "commercial-retail-shop"
    new = entries(a, project)[before:]
    assert [e["command"]["name"] for e in new] == ["rules.detach", "rules.attach"]
    other = "Kanpur Development Authority"
    assert choose(a, project, authority=other, use="commercial-retail-shop").status_code == 200
    assert look(a, project)["governing"]["authority"] == other
    # The server's own reading of the project holds after two commands in one change.
    a.ok("POST", f"/projects/{project}/undo", json={})
    a.ok("POST", f"/projects/{project}/undo", json={})
    assert look(a, project)["governing"]["authority"] == LDA


def test_v9_a_newer_version_waits_for_the_person_who_saw_its_changes(person):
    a, b = person("govern-a"), person("govern-b")
    project = project_at(a, LUCKNOW)
    choose(a, project)
    a.ok("POST", "/rule-sheets", json={"sheet": newer_office()})
    before = len(entries(a, project))
    seen = look(a, project)
    assert seen["governing"]["version"] == "2"
    assert seen["update"]["version"] == "10"
    assert [c["key"] for c in seen["update"]["changes"]] == ["setback.front"]
    assert len(entries(a, project)) == before
    # Naming the authority and use again does not move it, nor does a version not held.
    refused(choose(a, project), 409, "server.library.governs_already")
    refused(choose(a, project, version="9"), 409, "server.library.version_moved")
    refused(
        choose(a, project, use="commercial-other", version="2"),
        409,
        "server.library.version_moved",
    )
    # Another authority keeps the version in use.
    choose(a, project, authority="Agra Development Authority")
    assert look(a, project)["governing"]["version"] == "2"
    done = choose(a, project, authority="Agra Development Authority", version="10")
    assert done.status_code == 200, done.text
    seen = look(a, project)
    assert seen["governing"]["version"] == "10" and seen["update"] is None
    assert entries(a, project)[-1]["command"]["name"] == "rules.update"
    # One account's newer version is not another's.
    other = project_at(b, LUCKNOW)
    choose(b, other)
    seen = look(b, other)
    assert seen["governing"]["version"] == "2" and seen["update"] is None
