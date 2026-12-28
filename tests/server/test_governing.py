"""B0.20 module B (`server.library`, `server.projects`): the bye-law follows from the site's
place and a person's choice of authority and use (R4, R5, R9; V4, V5). The sheets and the places
are the shipped ones; a newer version is the shipped office sheet with one figure changed, a
test value.
"""

import copy
import json
from pathlib import Path

import pytest
from api import governing, rule_sheets
from server_kit import create_project

pytestmark = pytest.mark.database

ROOT = Path(__file__).resolve().parents[2]
PACK = ROOT / "packs" / "rule-sheets"
OFFICE = json.loads((PACK / "up" / "da-commercial-office.json").read_text("utf-8"))
PLACES = json.loads((PACK / "places.json").read_text("utf-8"))
# The version this application ships.
SHIPPED = OFFICE["header"]["version"]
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
    sheet["header"]["version"] = "10"  # after the shipped one as a number, before it as text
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
        "version": SHIPPED,
        "confirmed": [],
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
    for name in ("Noida Authority", "new okhla industrial development authority", "NOIDA"):
        # Not even when a person calls it an unlisted development authority.
        message = refused(
            choose(a, project, authority=name, unlisted=True), 422, "server.library.no_rules"
        )
        assert message.startswith("No bye-laws are held yet for New Okhla Industrial"), message
    assert len(entries(a, project)) == before
    assert look(a, project)["governing"] is None


def test_review_a_special_area_authority_gets_no_bye_law_until_that_is_settled(person):
    a = person("govern-a")
    project = project_at(a, (26.7403, 83.8889))  # Kushinagar
    name = look(a, project)["proposed"]["name"]
    assert name == "Kushinagar Special Area Development Authority"
    message = refused(
        choose(a, project, authority=name, unlisted=True, state="Uttar Pradesh"),
        422,
        "server.library.no_rules",
    )
    assert message.endswith("is not settled.")


def test_review_the_housing_board_follows_the_state_bye_laws(person):
    a = person("govern-a")
    project = project_at(a, LUCKNOW)
    assert choose(a, project, authority="Awas Vikas Parishad").status_code == 200
    board = "Uttar Pradesh Housing and Development Board"
    assert look(a, project)["governing"]["authority"] == board


def test_an_unlisted_authority_only_when_a_person_says_it_is_one(person):
    a = person("govern-a")
    project = project_at(a, LUCKNOW)
    name = "Shahjahanpur Development Authority"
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
    assert [e["command"]["name"] for e in new] == ["rules.govern"]
    # One undo brings the former bye-law back, never none.
    a.ok("POST", f"/projects/{project}/undo", json={})
    assert look(a, project)["governing"]["use"] == "commercial-office"
    other = "Kanpur Development Authority"
    assert choose(a, project, authority=other).status_code == 200
    assert look(a, project)["governing"]["authority"] == other
    a.ok("POST", f"/projects/{project}/undo", json={})
    assert look(a, project)["governing"]["authority"] == LDA


def correct(caller, project):
    args = {
        "key": "setback.front",
        "row": 0,
        "value": 7,
        "name": "Asha",
        "date": "2026-12-22",
        "note": "A test",
    }
    command = {"name": "rules.correct", "version": 1, "args": args}
    caller.ok("POST", f"/projects/{project}/commands", json={"command": command})


def test_review_a_correction_stays_with_another_authority_and_is_never_dropped_unasked(person):
    a = person("govern-a")
    project = project_at(a, LUCKNOW)
    choose(a, project)
    correct(a, project)
    assert look(a, project)["governing"]["confirmed"] == ["setback.front"]
    choose(a, project, authority="Kanpur Development Authority")
    rules = a.ok("GET", f"/projects/{project}/governing")["governing"]
    assert rules["confirmed"] == ["setback.front"]
    # Another use has its own values: the person is told, and says yes.
    shop = {"authority": "Kanpur Development Authority", "use": "commercial-retail-shop"}
    refused(choose(a, project, **shop), 409, "server.library.drops_confirmations")
    assert look(a, project)["governing"]["use"] == "commercial-office"
    assert choose(a, project, **shop, drop_confirmed=True).status_code == 200
    assert look(a, project)["governing"]["confirmed"] == []


def confirm(caller, project, key):
    args = {"key": key, "name": "Asha", "date": "2026-12-25"}
    command = {"name": "rules.confirm", "version": 1, "args": args}
    caller.ok("POST", f"/projects/{project}/commands", json={"command": command})


def test_b026_values_a_second_reading_verified_are_no_persons_work(person):
    # The shipped sheet names "Claude, second reading" at its verified values: a change of use
    # drops nothing of the project's and is not refused. One a person confirms is theirs.
    a = person("govern-a")
    project = project_at(a, LUCKNOW)
    assert any(v["status"] == "verified" for v in OFFICE["values"])
    choose(a, project)
    assert look(a, project)["governing"]["confirmed"] == []
    assert choose(a, project, use="commercial-retail-shop").status_code == 200
    choose(a, project)
    confirm(a, project, "road.min_width")
    assert look(a, project)["governing"]["confirmed"] == ["road.min_width"]
    message = refused(
        choose(a, project, use="commercial-retail-shop"),
        409,
        "server.library.drops_confirmations",
    )
    assert message.startswith("Values confirmed or corrected in this project: 1.")
    # Also a value that Claude verified: a person may still confirm it.
    assert next(v for v in OFFICE["values"] if v["key"] == "far.base")["status"] == "verified"
    confirm(a, project, "far.base")
    assert look(a, project)["governing"]["confirmed"] == ["road.min_width", "far.base"]


def test_b026_a_project_on_version_3_keeps_its_values_until_the_update_is_approved(person):
    # Version 3 of affordable group housing: every value unverified, and a fifth of the base to
    # be bought at the lower rate below 12 m, where version 4 reads the tenth of 4.4.3.
    import core_py

    a = person("govern-a")
    project = project_at(a, LUCKNOW)
    use = "residential-affordable-group-housing"
    now = json.loads((PACK / "up" / f"da-{use}.json").read_text("utf-8"))
    old = copy.deepcopy(now)
    old["header"]["version"] = "3"
    for v in old["values"]:
        v["status"] = "unverified"
        v.pop("confirmed_by", None)
        v.pop("confirmed_on", None)
    share = next(v for v in old["values"] if v["key"] == "far.purchasable.share")
    share["rows"][0]["value"] = 0.2
    command = {"name": "rules.attach", "version": 3, "args": {"sheet": old, "authority": LDA}}
    a.ok("POST", f"/projects/{project}/commands", json={"command": command})

    def kept():
        state = a.ok("GET", f"/projects/{project}/state")
        opened = {"project": project, "option": state["option"]}
        opened |= {"saved_state": state["saved_state"], "entries": state["entries"]}
        info = core_py.Project.open(json.dumps(opened)).query('{"name": "project"}')
        found = json.loads(info)["ok"]["rules"]["attached"]["sheet"]
        value = next(v for v in found["values"] if v["key"] == "far.purchasable.share")
        verified = sum(v["status"] == "verified" for v in found["values"])
        return found["header"]["version"], value["rows"][0]["value"], verified

    assert kept() == ("3", 0.2, 0)
    seen = look(a, project)
    assert (seen["governing"]["version"], seen["update"]["version"]) == ("3", "5")  # was 4 (D-207)
    assert any("The bye-law prints 10 %" in c for c in seen["update"]["corrects"])
    changes = {c["key"]: c for c in seen["update"]["changes"]}
    [line] = changes["far.purchasable.share"]["lines"]
    assert (line["applies_to"], line["before"], line["after"]) == (
        "road below 12 m",
        "20.0%",
        "10.0%",
    )
    assert changes["coverage.max"]["also"] == ["its status"]
    assert not any(c["loses_confirmation"] for c in changes.values())
    # Looking moves nothing; approving does.
    assert kept() == ("3", 0.2, 0)
    done = choose(a, project, use=use, version="5", sequence=seen["sequence"])
    assert done.status_code == 200, done.text
    verified = sum(v["status"] == "verified" for v in now["values"])
    assert kept() == ("5", 0.1, verified)
    assert look(a, project)["update"] is None


def test_review_another_sheet_for_the_same_use_never_takes_over_in_silence(person):
    a = person("govern-c")
    project = project_at(a, LUCKNOW)
    choose(a, project)
    own = newer_office()
    own["header"]["id"] = "MY-office"
    a.ok("POST", "/rule-sheets", json={"sheet": own})
    refused(choose(a, project), 409, "server.library.governs_already")
    assert look(a, project)["governing"]["sheet"] == OFFICE["header"]["id"]
    # Nor for a new project; and a newer version of the shipped sheet is still offered.
    fresh = project_at(a, LUCKNOW, "Fresh")
    choose(a, fresh)
    assert look(a, fresh)["governing"]["sheet"] == OFFICE["header"]["id"]
    a.ok("POST", "/rule-sheets", json={"sheet": newer_office()})
    assert look(a, project)["update"]["version"] == "10"


def test_review_a_sheet_attached_without_an_authority_is_updated_not_replaced(person):
    a = person("govern-d")
    project = project_at(a, LUCKNOW)
    first = copy.deepcopy(OFFICE)
    first["header"]["authority"] = LDA
    first["header"]["id"] = "LDA-office"
    command = {"name": "rules.attach", "version": 2, "args": {"sheet": first, "authority": None}}
    a.ok("POST", f"/projects/{project}/commands", json={"command": command})
    second = copy.deepcopy(first)
    second["header"]["version"] = "10"
    a.ok("POST", "/rule-sheets", json={"sheet": second})
    seen = look(a, project)
    assert (seen["governing"]["authority"], seen["update"]["version"]) == (LDA, "10")
    refused(choose(a, project), 409, "server.library.governs_already")
    # A change since the person looked is looked at first.
    refused(
        choose(a, project, version="10", sequence=seen["sequence"] - 1),
        409,
        "server.library.version_moved",
    )
    assert choose(a, project, version="10", sequence=seen["sequence"]).status_code == 200
    assert look(a, project)["governing"]["version"] == "10"


def test_review_an_industrial_authority_is_known_by_its_other_names(person):
    a = person("govern-a")
    project = project_at(a, NOIDA)
    for name in ("GNIDA", "Some Industrial Area Authority"):
        refused(
            choose(a, project, authority=name, unlisted=True, state="Uttar Pradesh"),
            422,
            "server.library.no_rules",
        )


def test_review_near_the_edge_the_person_must_say_the_state(person):
    a = person("govern-a")
    project = project_at(a, NOIDA)
    name = "Ghaziabad Development Authority"
    message = refused(choose(a, project, authority=name), 422, "server.library.place_unknown")
    assert message.startswith("The site is near the edge of Uttar Pradesh.")
    assert choose(a, project, authority=name, state="Uttar Pradesh").status_code == 200


def test_review_a_failing_library_still_shows_what_governs(person, monkeypatch):
    a = person("govern-a")
    project = project_at(a, LUCKNOW)
    choose(a, project)

    async def fails(*_):
        raise rule_sheets.unavailable()

    monkeypatch.setattr(governing, "held", fails)
    seen = look(a, project)
    assert seen["governing"]["authority"] == LDA
    assert seen["problem"]["code"] == "server.library.unavailable"


def test_review_versions_are_compared_as_numbers():
    assert governing.newer("10", "2") and governing.newer("2.1", "2")
    assert not governing.newer("2.0", "2") and not governing.newer("2", "2.0")
    assert not governing.newer("draft", "2")


def test_v9_a_newer_version_waits_for_the_person_who_saw_its_changes(person):
    a, b = person("govern-a"), person("govern-b")
    project = project_at(a, LUCKNOW)
    choose(a, project)
    a.ok("POST", "/rule-sheets", json={"sheet": newer_office()})
    before = len(entries(a, project))
    seen = look(a, project)
    assert seen["governing"]["version"] == SHIPPED
    assert seen["update"]["version"] == "10"
    assert [c["key"] for c in seen["update"]["changes"]] == ["setback.front"]
    # What the version in use has wrong, in the newer sheet's own words (B0.22 R7).
    assert seen["update"]["corrects"] == OFFICE["header"]["corrects"] != []
    assert len(entries(a, project)) == before
    # Naming the authority and use again does not move it, nor does a version not held.
    refused(choose(a, project), 409, "server.library.governs_already")
    refused(choose(a, project, version="9"), 409, "server.library.version_moved")
    refused(
        choose(a, project, use="commercial-other", version=SHIPPED),
        409,
        "server.library.version_moved",
    )
    # Another authority keeps the version in use.
    choose(a, project, authority="Agra Development Authority")
    assert look(a, project)["governing"]["version"] == SHIPPED
    done = choose(a, project, authority="Agra Development Authority", version="10")
    assert done.status_code == 200, done.text
    seen = look(a, project)
    assert seen["governing"]["version"] == "10" and seen["update"] is None
    assert entries(a, project)[-1]["command"]["name"] == "rules.update"
    # One account's newer version is not another's.
    other = project_at(b, LUCKNOW)
    choose(b, other)
    seen = look(b, other)
    assert seen["governing"]["version"] == SHIPPED and seen["update"] is None


@pytest.mark.parametrize(
    "authority",
    [
        "Sitapur Development Authority",  # in the state, not in the list
        "Lucknow",  # as typed before the list was held (B0.6)
        "lucknow development authority",
        "Awas Vikas Parishad",  # another name of a listed one
    ],
)
def test_review_d_an_update_is_approved_whatever_name_the_project_carries(person, authority):
    # Review of module D, finding 2: the approval was refused unless the name was the list's own.
    a = person("govern-d")
    project = project_at(a, LUCKNOW)
    old = copy.deepcopy(OFFICE)
    old["header"]["version"] = "1"
    attach = {"sheet": old, "authority": authority}
    command = {"name": "rules.attach", "version": 2, "args": attach}
    a.ok("POST", f"/projects/{project}/commands", json={"command": command})
    seen = look(a, project)
    assert seen["update"]["version"] == OFFICE["header"]["version"]
    done = choose(a, project, authority, version=SHIPPED, sequence=seen["sequence"])
    assert done.status_code == 200, done.text
    now = look(a, project)["governing"]
    assert (now["version"], now["authority"]) == (SHIPPED, authority)


def test_review_d_the_shipped_sheet_takes_the_place_of_ones_own_when_asked(person):
    # Review of module D, finding 7: there was no way back from one's own sheet but undo.
    a = person("govern-e")
    project = project_at(a, LUCKNOW)
    own = copy.deepcopy(OFFICE)
    own["header"]["id"] = "MY-OFFICE"
    command = {"name": "rules.attach", "version": 2, "args": {"sheet": own, "authority": LDA}}
    a.ok("POST", f"/projects/{project}/commands", json={"command": command})
    correct(a, project)
    assert look(a, project)["own"] is True
    refused(choose(a, project), 409, "server.library.governs_already")
    # A corrected value is not dropped in silence here either.
    message = refused(
        choose(a, project, replace_own=True), 409, "server.library.drops_confirmations"
    )
    assert "Another sheet has its own values" in message
    assert choose(a, project, replace_own=True, drop_confirmed=True).status_code == 200
    seen = look(a, project)
    assert (seen["governing"]["sheet"], seen["own"]) == (OFFICE["header"]["id"], False)


def test_the_database_is_looked_up_without_a_project_and_each_account_sees_its_own(person):
    a, b = person("govern-e"), person("govern-b")
    [state] = a.ok("GET", "/bye-laws")["states"]
    assert state["name"] == "Uttar Pradesh"
    assert len(state["sheets"]) == len(list((PACK / "up").glob("*.json")))
    a.ok("POST", "/rule-sheets", json={"sheet": newer_office()})
    key = OFFICE["header"]["id"]

    def version(caller):
        sheets = caller.ok("GET", "/bye-laws")["states"][0]["sheets"]
        one = caller.ok("GET", f"/bye-laws/{key}")
        [listed] = [s["version"] for s in sheets if s["id"] == key]
        assert one["header"]["version"] == listed
        return listed

    assert (version(a), version(b)) == ("10", SHIPPED)
    far = next(r for r in b.ok("GET", f"/bye-laws/{key}")["rules"] if r["key"] == "far.base")
    assert far["applies_to"] == "road from 12 to below 24 m, built-up area"
    refused(b("GET", "/bye-laws/MY-office"), 404, "server.library.sheet_not_found")
