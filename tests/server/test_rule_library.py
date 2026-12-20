"""B0.6 module F (`server.library`): rule sheets in the account's library, kept in versions,
checked by the core before they are stored, and attached to a project as a copy (R9, R16, R26;
V10, V27). The sheets are the synthetic TEST-A of `tests/rules/sheets/` (specification table
8.1); version 2 below changes only its front setback, 6 m to 7 m, a test value.
"""

import copy
import json
from pathlib import Path

import pytest
from server_kit import create_project

pytestmark = pytest.mark.database

ROOT = Path(__file__).resolve().parents[2]
TEST_A = json.loads((ROOT / "tests" / "rules" / "sheets" / "TEST-A.json").read_text("utf-8"))
F2 = {  # 30 x 40 m, front edge first (tests/fixtures/rules-contract.json, site F2)
    "outline": [[0.0, 0.0, 0.0], [30.0, 0.0, 0.0], [30.0, 40.0, 0.0], [0.0, 40.0, 0.0]],
    "edges": [{"role": "front"}, {"role": "side"}, {"role": "rear"}, {"role": "side"}],
}


def version_2():
    sheet = copy.deepcopy(TEST_A)
    sheet["header"]["version"] = "2"
    front = next(v for v in sheet["values"] if v["key"] == "setback.front")
    front["value"] = 7
    return sheet


def post_sheet(caller, sheet):
    return caller("POST", "/rule-sheets", json={"sheet": sheet})


def attach(caller, project, sheet, version, update=False):
    body = {"sheet": sheet, "version": version}
    if update:
        body["update"] = True
    return caller("POST", f"/projects/{project}/rule-sheet", json=body)


def front_setback(caller, project):
    """The attached sheet's front setback on site F2, asked of the project's model in the core
    (`rules.resolve`), replayed from the server's saved state and entries."""
    import core_py

    state = caller.ok("GET", f"/projects/{project}/state")
    model = core_py.Project.open(
        json.dumps(
            {
                "project": project,
                "option": state["option"],
                "saved_state": state["saved_state"],
                "entries": state["entries"],
            }
        )
    )
    answer = json.loads(
        model.query(
            json.dumps({"name": "rules.resolve", "args": {"key": "setback.front", "site": F2}})
        )
    )
    assert "ok" in answer, answer
    return answer["ok"]["value"]


def problem(answer, status, code):
    assert answer.status_code == status, (answer.status_code, answer.text)
    error = answer.json()["error"]
    assert error["code"] == code, error
    assert error["module"] == "server.library", error
    return error


def test_a_sheet_is_stored_in_versions_and_read_back(person):
    a = person("sheets-a")
    assert a.ok("GET", "/rule-sheets") == {"sheets": []}
    first = post_sheet(a, TEST_A).json()
    assert first["version"] == 1 and first["sheet_version"] == "1", first
    # The same sheet again adds nothing: its version is the one stored.
    assert post_sheet(a, TEST_A).json() == first
    second = post_sheet(a, version_2()).json()
    assert second == {"id": first["id"], "version": 2, "sheet_version": "2"}
    listed = a.ok("GET", "/rule-sheets")["sheets"]
    assert listed == [
        {
            "id": first["id"],
            "sheet": "TEST-A",
            "versions": [
                {"version": 1, "sheet_version": "1"},
                {"version": 2, "sheet_version": "2"},
            ],
            "authority": TEST_A["header"]["authority"],
            "use_type": TEST_A["header"]["use_type"],
            "test_only": True,
        }
    ]
    one = a.ok("GET", f"/rule-sheets/{first['id']}/versions/1")
    assert one["sheet"] == TEST_A and one["version"] == 1 and one["sheet_version"] == "1"
    assert a.ok("GET", f"/rule-sheets/{first['id']}/versions/2")["sheet"] == version_2()


def test_a_changed_sheet_under_a_stored_version_is_refused(person):
    a = person("sheets-a")
    post_sheet(a, TEST_A)
    changed = version_2()
    changed["header"]["version"] = "1"  # the values change, the version does not
    error = problem(post_sheet(a, changed), 422, "server.library.sheet_invalid")
    assert error["message"].startswith("This rule sheet has a fault: "), error
    assert "version 1" in error["message"], error
    assert len(a.ok("GET", "/rule-sheets")["sheets"][0]["versions"]) == 1


def test_v27_each_library_fault_is_a_structured_problem(person, server_env):
    a = person("sheets-a")
    project = create_project(a, "Faults")
    # A missing sheet, and a missing version of a sheet that exists.
    missing = "f" * 32
    error = problem(
        a("GET", f"/rule-sheets/{missing}/versions/1"), 404, "server.library.sheet_not_found"
    )
    assert error["message"] == "This rule sheet is not in your library", error
    stored = post_sheet(a, TEST_A).json()
    problem(
        a("GET", f"/rule-sheets/{stored['id']}/versions/9"), 404, "server.library.sheet_not_found"
    )
    problem(attach(a, project, missing, 1), 404, "server.library.sheet_not_found")
    # A broken sheet: the core's fault is named, nothing is stored.
    broken = copy.deepcopy(TEST_A)
    del broken["header"]
    error = problem(post_sheet(a, broken), 422, "server.library.sheet_invalid")
    assert error["message"].startswith("This rule sheet has a fault: "), error
    assert "header" in error["message"], error
    assert len(a.ok("GET", "/rule-sheets")["sheets"]) == 1
    # A sheet attached, then the library's table fails: every library route answers with the
    # problem, and the project, its attached sheet and its other commands go on.
    a.ok("POST", f"/projects/{project}/rule-sheet", json={"sheet": stored["id"], "version": 1})
    server_env.admin("REVOKE SELECT ON app.rule_sheet_version FROM arcazar_app")
    try:
        for answer in (
            a("GET", f"/rule-sheets/{stored['id']}/versions/1"),
            post_sheet(a, version_2()),
            attach(a, project, stored["id"], 1, update=True),
        ):
            error = problem(answer, 503, "server.library.unavailable")
            assert "a sheet already attached keeps working" in error["message"], error
        assert front_setback(a, project) == 6  # TEST-A's front setback, still attached
        facts = {
            "name": "rules.set_facts",
            "version": 1,
            "args": {"facts": {"circle_rate": 38500.0}},
        }
        a.ok("POST", f"/projects/{project}/commands", json={"command": facts})
    finally:
        server_env.admin("GRANT SELECT ON app.rule_sheet_version TO arcazar_app")


def test_v27_the_library_switched_off_answers_unavailable(person, server_env, issuer):
    from dataclasses import replace

    from api.web import create_app
    from fastapi.testclient import TestClient  # noqa: TID251 - a server with the switch off
    from server_kit import Caller

    a = person("sheets-a")
    stored = post_sheet(a, TEST_A).json()
    project = create_project(a, "Off")
    attach(a, project, stored["id"], 1)
    settings = replace(server_env.settings(), library_off=True)
    with TestClient(create_app(settings, key_source=issuer.key_source())) as client:
        off = Caller(client, issuer.token("sheets-a", email="sheets-a@example.org"))
        for answer in (
            off("GET", "/rule-sheets"),
            post_sheet(off, version_2()),
            off("GET", f"/rule-sheets/{stored['id']}/versions/1"),
            attach(off, project, stored["id"], 1, update=True),
        ):
            problem(answer, 503, "server.library.unavailable")
        assert front_setback(off, project) == 6


def test_v10_a_project_keeps_the_version_it_attached_until_it_updates(person):
    a = person("sheets-a")
    stored = post_sheet(a, TEST_A).json()
    project = create_project(a, "Fixed version")
    answer = attach(a, project, stored["id"], 1)
    assert answer.status_code == 200, answer.text
    assert answer.json()["entry"]["command"]["name"] == "rules.attach", answer.json()
    assert front_setback(a, project) == 6
    # The library gains version 2 (front setback 7 m): the project is unchanged.
    assert post_sheet(a, version_2()).json()["version"] == 2
    assert front_setback(a, project) == 6
    # Only the update command moves it to version 2, as a `rules.update` in its history.
    updated = attach(a, project, stored["id"], 2, update=True)
    assert updated.status_code == 200, updated.text
    assert updated.json()["entry"]["command"]["name"] == "rules.update", updated.json()
    assert front_setback(a, project) == 7
    # And undo brings version 1 back.
    a.ok("POST", f"/projects/{project}/undo", json={})
    assert front_setback(a, project) == 6


def test_v10_an_update_with_no_sheet_attached_is_refused_by_the_core(person):
    a = person("sheets-a")
    stored = post_sheet(a, TEST_A).json()
    project = create_project(a, "Nothing attached")
    answer = attach(a, project, stored["id"], 1, update=True)
    assert answer.status_code == 422, answer.text
    assert answer.json()["error"]["module"].startswith("core."), answer.json()


def test_another_account_cannot_read_or_attach_a_sheet(person):
    a, b = person("sheets-a"), person("sheets-b")
    stored = post_sheet(a, TEST_A).json()
    assert b.ok("GET", "/rule-sheets") == {"sheets": []}
    mine = create_project(b, "B's own")
    foreign = b("GET", f"/rule-sheets/{stored['id']}/versions/1")
    absent = b("GET", f"/rule-sheets/{'f' * 32}/versions/1")
    for answer in (foreign, absent, attach(b, mine, stored["id"], 1)):
        problem(answer, 404, "server.library.sheet_not_found")
    assert foreign.json()["error"]["message"] == absent.json()["error"]["message"]
    # B storing the same sheet makes B's own, a different library entry.
    assert post_sheet(b, TEST_A).json()["id"] != stored["id"]


def test_review_1_an_identifier_or_version_too_long_is_the_sheets_fault(person):
    """Review of module F, finding 1: the tables hold an identifier of up to 200 characters and
    a version of up to 100; a longer one is the sheet's fault (422), not a library failure."""
    a = person("sheets-a")
    for field, length, limit in (("id", 201, 200), ("version", 101, 100)):
        sheet = copy.deepcopy(TEST_A)
        sheet["header"][field] = "x" * length
        error = problem(post_sheet(a, sheet), 422, "server.library.sheet_invalid")
        assert f"longer than {limit} characters" in error["message"], error
    assert a.ok("GET", "/rule-sheets") == {"sheets": []}


def test_review_5_an_authority_given_with_an_update_is_refused(person):
    """Review of module F, finding 5: an update keeps the authority named at attach, so one
    given with an update is refused rather than dropped without a word."""
    a = person("sheets-a")
    stored = post_sheet(a, TEST_A).json()
    project = create_project(a, "Authority")
    attach(a, project, stored["id"], 1)
    answer = a(
        "POST",
        f"/projects/{project}/rule-sheet",
        json={"sheet": stored["id"], "version": 1, "update": True, "authority": "Elsewhere"},
    )
    assert answer.status_code == 422, answer.text
    assert answer.json()["error"]["code"] == "invalid_request", answer.json()
    assert "authority" in answer.json()["error"]["message"], answer.json()
