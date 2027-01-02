"""B0.14 T11 (`server.library`, `server.approvals`, `server.register`; D-117 item 4, D-135):
each project's pin of the library versions, its layers at the pinned versions, an upgrade only
on an approved preview, the shipped bundles kept by fingerprint, and a register built from the
pinned catalogue holding records only of what is made (R30 to R35, R38, R40, R41; checks V29
to V32, V35, V36).

The layers are written by hand here; their sizes are test values, not researched minimums.
The test bundles are the shipped bundle with one property definition changed, made in the
test from `core_py.standard_bundle()`, so their origin is the shipped catalogue itself.
"""

import json
import os
import uuid
from contextlib import contextmanager
from dataclasses import replace
from pathlib import Path
from typing import Any

import core_py
import pytest
from server_kit import Caller, create_project

pytestmark = pytest.mark.database

FLOOR_HEIGHT = "arc.block.floor_height"


def office(depth: str) -> str:
    """An office layer: the kitchen's M size 3.0 by `depth` metres."""
    return (
        '{"layer": "office", "layer_version": 1, "space_types": '
        f'{{"kitchen": {{"presets": {{"M": [3.0, {depth}]}}}}}}}}'
    )


def own(recorded: str) -> str:
    """A project layer recording catalogue version `recorded`."""
    return f'{{"layer": "project", "layer_version": 1, "catalogue_version": "{recorded}"}}'


def put_office(caller, text):
    return caller.ok("PUT", "/library/office", json={"file": "office.json", "text": text})


def put_project(caller, project, text):
    return caller.ok(
        "PUT", f"/projects/{project}/library", json={"file": "project.json", "text": text}
    )


def pin(server_env, project) -> dict[str, Any]:
    return server_env.admin(
        "SELECT standard_fingerprint AS standard, office_version AS office,"
        " project_version AS project FROM app.project_pin WHERE project_id = $1::uuid",
        project,
    )[0]


def shipped() -> dict[str, Any]:
    answer = json.loads(core_py.standard_bundle())
    assert "ok" in answer, answer
    return answer["ok"]


def apply(caller, project, command):
    return caller("POST", f"/projects/{project}/commands", json={"command": command})


def ident() -> str:
    return uuid.uuid4().hex


def zone(z: str) -> dict[str, Any]:
    return {
        "name": "zone.add",
        "version": 1,
        "args": {"id": z, "parent": "site", "name": "Z", "use": "residential"},
    }


def block(b: str, parent: str) -> dict[str, Any]:
    return {
        "name": "block.add",
        "version": 1,
        "args": {
            "id": b,
            "parent": parent,
            "name": "Block A",
            "footprint": {
                "box": {"centre": [10.0, 10.0], "width": 10.0, "depth": 12.5, "rotation": 0.0}
            },
            "floors": 2,
            "floor_height": 3.0,
            "base_level": 0.0,
        },
    }


def history(caller, project) -> list[dict[str, Any]]:
    entries: list[dict[str, Any]] = caller.ok("GET", f"/projects/{project}/history?after=0")[
        "entries"
    ]
    return entries


def preview(caller, project) -> dict[str, Any]:
    found: dict[str, Any] = caller.ok("GET", f"/projects/{project}/library/upgrade")
    return found


def approve_upgrade(caller, project, fingerprint) -> str:
    approval: str = caller.ok(
        "POST",
        f"/projects/{project}/approvals",
        json={"action": "library.upgrade", "object": fingerprint},
    )["approval"]["id"]
    return approval


def upgrade(caller, project, approval=None):
    body = {} if approval is None else {"approval": approval}
    return caller("POST", f"/projects/{project}/library/upgrade", json=body)


def error(answer, status, code):
    assert answer.status_code == status, answer.text
    assert answer.json()["error"]["code"] == code, answer.text


# V29 and V32 -------------------------------------------------------------------------------


def test_v29_the_pin_is_written_at_creation_and_layers_resolve_at_it(person, server_env):
    a = person("pin-a")
    put_office(a, office("3.9"))
    x = create_project(a, "X")
    put_office(a, office("4.2"))
    y = create_project(a, "Y")
    fp = shipped()["fingerprint"]
    # X pins the standard a new model pins (the core refuses to open a model with another
    # bundle than its pin, so X opening below shows the two agree), office version 1, no
    # project layer; Y pins office version 2.
    assert pin(server_env, x) == {"standard": fp, "office": 1, "project": None}
    assert pin(server_env, y) == {"standard": fp, "office": 2, "project": None}
    a.ok("GET", f"/projects/{x}/state")
    # Each resolves its layers at its pinned versions, not the newest.
    assert a.ok("GET", f"/projects/{x}/library")["office"]["text"] == office("3.9")
    assert a.ok("GET", f"/projects/{y}/library")["office"]["text"] == office("4.2")


def test_v32_a_save_of_the_projects_own_layer_moves_only_its_own_pin(person, server_env):
    a = person("pin-a")
    put_office(a, office("3.9"))
    x = create_project(a, "X")
    before = pin(server_env, x)
    put_project(a, x, own("2.0.0"))
    put_project(a, x, own("2.1.0"))
    after = pin(server_env, x)
    assert after == {**before, "project": 2}
    # The office layer has no new version.
    assert a.ok("GET", "/library/office")["layer"]["version"] == 1
    assert a.ok("GET", f"/projects/{x}/library")["catalogue_version"] == "2.1.0"


# V31 ---------------------------------------------------------------------------------------


def test_v31_an_upgrade_only_on_an_approval_of_the_current_preview(person, server_env):
    a = person("pin-a")
    put_office(a, office("3.9"))
    x = create_project(a, "X")
    y = create_project(a, "Y")
    put_office(a, office("4.2"))
    seen = preview(a, x)
    # Office 1 makes the kitchen's M size 3.0 by 3.9 m, office 2 3.0 by 4.2 m: one value.
    assert seen["changes"] == [
        {"path": "space_types/kitchen/presets/M", "old": [3.0, 3.9], "new": [3.0, 4.2]}
    ]
    assert seen["from"] == {"office": 1, "project": None}
    assert seen["to"] == {"office": 2, "project": None}
    start = pin(server_env, x)
    # (a) No approval.
    error(upgrade(a, x), 409, "server.library.upgrade_not_approved")
    assert pin(server_env, x) == start
    # (b) An approval naming another fingerprint.
    error(
        upgrade(a, x, approve_upgrade(a, x, "f" * 64)), 409, "server.library.upgrade_not_approved"
    )
    assert pin(server_env, x) == start
    # (c) An approval of another project, for the same preview.
    error(
        upgrade(a, x, approve_upgrade(a, y, seen["fingerprint"])), 404, "server.approvals.not_found"
    )
    assert pin(server_env, x) == start
    # (d) An approval of this preview, after which the office layer gains version 3.
    stale = approve_upgrade(a, x, seen["fingerprint"])
    put_office(a, office("4.5"))
    error(upgrade(a, x, stale), 409, "server.library.preview_changed")
    assert pin(server_env, x) == start
    # (e) A fresh approval of the fresh preview.
    fresh = preview(a, x)
    assert fresh["changes"] == [
        {"path": "space_types/kitchen/presets/M", "old": [3.0, 3.9], "new": [3.0, 4.5]}
    ]
    used = approve_upgrade(a, x, fresh["fingerprint"])
    # Before, the project resolves office 1, whose kitchen M is the preview's old value
    # (review of T11, finding 8).
    assert a.ok("GET", f"/projects/{x}/library")["office"]["text"] == office("3.9")
    before = len(history(a, x))
    a_ok = upgrade(a, x, used)
    assert a_ok.status_code == 200, a_ok.text
    assert pin(server_env, x) == {**start, "office": 3}
    assert a.ok("GET", f"/projects/{x}/library")["office"]["text"] == office("4.5")
    added = history(a, x)[before:]
    assert [e["command"]["name"] for e in added] == ["project.upgrade_catalogue"]
    assert added[0]["command"]["args"]["office"] == 3
    assert added[0]["command"]["args"]["preview"] == fresh["fingerprint"]
    # Nothing left to move: the preview lists no change.
    assert preview(a, x)["changes"] == []
    # (f) The approval of (e) again.
    error(upgrade(a, x, used), 409, "server.approvals.used")
    assert pin(server_env, x) == {**start, "office": 3}


def test_an_upgrade_with_nothing_to_move_is_refused(person, server_env):
    """Review of T11a, round 2, note 2: a preview with no version to move is not upgraded."""
    a = person("pin-a")
    put_office(a, office("3.9"))
    x = create_project(a, "X")
    seen = preview(a, x)
    assert seen["from"] == seen["to"] and seen["changes"] == []
    error(
        upgrade(a, x, approve_upgrade(a, x, seen["fingerprint"])),
        409,
        "server.library.nothing_to_upgrade",
    )
    assert [e["command"]["name"] for e in history(a, x)] == []


def test_the_upgrade_command_is_refused_on_the_general_route(person, server_env):
    """Security review of df9a014a: `project.upgrade_catalogue` is accepted only inside the
    approved-upgrade transaction; sent as an ordinary command it is refused and nothing moves."""
    a = person("pin-a")
    put_office(a, office("3.9"))
    x = create_project(a, "X")
    put_office(a, office("4.2"))
    seen = preview(a, x)
    start = pin(server_env, x)
    sent = apply(
        a,
        x,
        {
            "name": "project.upgrade_catalogue",
            "version": 1,
            "args": {
                "catalogue_version": seen["catalogue_version"],
                "office": 2,
                "project": None,
                "preview": seen["fingerprint"],
            },
        },
    )
    error(sent, 409, "server.library.upgrade_not_approved")
    assert pin(server_env, x) == start
    assert history(a, x) == []


def test_an_approval_of_an_upgrade_must_name_a_preview(person):
    a = person("pin-a")
    x = create_project(a, "X")
    for body in (
        {"action": "library.upgrade"},
        {"action": "library.upgrade", "object": "F" * 64},
        {"action": "library.upgrade", "object": "a" * 63},
        {"action": "register.rebuild", "object": "a" * 64},
    ):
        answer = a("POST", f"/projects/{x}/approvals", json=body)
        assert answer.status_code == 422, (body, answer.text)


# V30, V35 and V36: the test bundles --------------------------------------------------------


def bundle_with(usual_max: float) -> dict[str, Any]:
    """The shipped bundle with the floor-to-floor height's usual most set to `usual_max`."""
    files = [list(f) for f in shipped()["files"]]
    at = next(i for i, f in enumerate(files) if f[0] == "properties.json")
    definitions = json.loads(files[at][1])
    for d in definitions:
        if d["id"] == FLOOR_HEIGHT:
            d["usual_max"] = usual_max
    files[at][1] = json.dumps(definitions)
    return {"files": files}


@contextmanager
def server_with(server_env, issuer, bundle, tmp_path, name):
    """A server started with `bundle` built in, through the test setting alone."""
    from api.web import create_app
    from fastapi.testclient import TestClient  # noqa: TID251 - a server with a test bundle

    path = tmp_path / f"{name}.json"
    path.write_text(json.dumps(bundle), encoding="utf-8")
    settings = replace(server_env.settings(), test_bundle=str(path))
    with TestClient(create_app(settings, key_source=issuer.key_source())) as client:
        yield Caller(client, issuer.token("pin-bundles", email="bundles@example.org"))


def test_a_page_gets_the_earlier_catalogue_of_an_older_project(server_env, issuer, tmp_path):
    """B1.22 R31: a project that stands on another catalogue than the one built into the page's
    core brings that one with it; before, the page could not open it after an update."""
    import core_py

    with server_with(server_env, issuer, bundle_with(3.9), tmp_path, "earlier") as before:
        project = create_project(before, "Made on an earlier catalogue")
    with server_with(server_env, issuer, {"files": shipped()["files"]}, tmp_path, "present") as now:
        told = now.ok("GET", f"/projects/{project}/state?text=true")
        new = create_project(now, "Made today")
        assert "bundle" not in json.loads(
            now.ok("GET", f"/projects/{new}/state?text=true")["model"]
        )
    model = json.loads(told["model"])
    assert model["pin"] != shipped()["fingerprint"] and model["bundle"] == bundle_with(3.9)
    named = {"project": project, "option": told["option"]}
    opened = core_py.Project.open(json.dumps({**named, **model}))
    assert opened.state_hash() == told["state_hash"]
    with pytest.raises(ValueError, match="never computed from another catalogue"):
        core_py.Project.open(json.dumps({**named, "saved_state": model["saved_state"]}))


def stored_bundles(server_env) -> set[str]:
    folder = server_env.storage / "ref" / "catalogue"
    return {p.stem for p in folder.glob("*.json")} if folder.exists() else set()


def definitions(server_env, project) -> dict[str, Any]:
    rows = server_env.admin(
        "SELECT property_id, definition FROM app.property_definitions WHERE project_id = $1::uuid",
        project,
    )
    # The core writes a field the catalogue leaves out as null; both mean "not given", so the
    # stored definition is read without them and every given field is compared exactly.
    return {
        r["property_id"]: {k: v for k, v in json.loads(r["definition"]).items() if v is not None}
        for r in rows
    }


def element_kinds(server_env, project) -> list[str]:
    rows = server_env.admin(
        "SELECT kind FROM app.elements WHERE project_id = $1::uuid ORDER BY kind", project
    )
    return [r["kind"] for r in rows]


def properties_of(bundle: dict[str, Any], kinds: set[str]) -> set[str]:
    """The property ids the bundle's own kind files give `kinds`, with those their variants
    add: the expected set comes from the catalogue, not from the code under test."""
    out = set()
    for path, text in bundle["files"]:
        if not path.startswith("kinds/"):
            continue
        for k in json.loads(text)["kinds"]:
            if k["kind"] in kinds:
                uses = list(k["properties"])
                for v in k.get("variants") or []:
                    uses += v["properties"]
                out |= {u["id"] for u in uses}
    return out


def floor_height_in(bundle: dict[str, Any]) -> dict[str, Any]:
    text = next(t for p, t in bundle["files"] if p == "properties.json")
    found: dict[str, Any] = next(d for d in json.loads(text) if d["id"] == FLOOR_HEIGHT)
    return found


def fingerprint_of(bundle: dict[str, Any]) -> str:
    """The fingerprint a project made from `bundle` pins, as the core gives it."""
    p = core_py.Project.open(
        json.dumps({"project": "0" * 31 + "1", "option": "0" * 31 + "2", "bundle": bundle})
    )
    found: str = json.loads(p.query(json.dumps({"name": "pin"})))["ok"]["standard"]
    return found


def test_v35_v30_older_bundles_are_kept_and_a_project_computes_from_its_own(
    server_env, issuer, tmp_path
):
    old, new = bundle_with(5.0), bundle_with(5.5)
    old_fp, new_fp = fingerprint_of(old), fingerprint_of(new)
    assert old_fp != new_fp
    with server_with(server_env, issuer, old, tmp_path, "old") as a:
        # Stored before any project pins it.
        assert old_fp in stored_bundles(server_env)
        x = create_project(a, "X")
        z, b = ident(), ident()
        assert apply(a, x, zone(z)).status_code == 200
        assert apply(a, x, block(b, z)).status_code == 200
        assert pin(server_env, x)["standard"] == old_fp
        assert definitions(server_env, x)[FLOOR_HEIGHT] == floor_height_in(old)
    with server_with(server_env, issuer, new, tmp_path, "new") as a:
        # The new bundle is stored at start, before any project pins it.
        assert {old_fp, new_fp} <= stored_bundles(server_env)
        # X opens with its own bundle and keeps its pin.
        a.ok("GET", f"/projects/{x}/state")
        assert pin(server_env, x)["standard"] == old_fp
        # V30: X's register rebuilt with an approval stores the old bundle's definitions.
        approval = a.ok("POST", f"/projects/{x}/approvals", json={"action": "register.rebuild"})[
            "approval"
        ]["id"]
        a.ok("POST", f"/projects/{x}/elements/rebuild", json={"approval": approval})
        assert definitions(server_env, x)[FLOOR_HEIGHT] == floor_height_in(old)
        # A project made after the change stores the new bundle's.
        w = create_project(a, "W")
        z2, b2 = ident(), ident()
        assert apply(a, w, zone(z2)).status_code == 200
        assert apply(a, w, block(b2, z2)).status_code == 200
        assert definitions(server_env, w)[FLOOR_HEIGHT] == floor_height_in(new)
        # A pin naming a fingerprint that is not stored: refused, opened with nothing else.
        v = create_project(a, "V")
        server_env.admin(
            "UPDATE app.project_pin SET standard_fingerprint = repeat('c', 64)"
            " WHERE project_id = $1::uuid",
            v,
        )
        error(a("GET", f"/projects/{v}/state"), 409, "server.library.unknown_bundle")
        # A pin naming another stored bundle than the one the project was made from: the
        # core refuses it, saved state or none (review of T11a, round 2, note 3).
        server_env.admin(
            "UPDATE app.project_pin SET standard_fingerprint = $2 WHERE project_id = $1::uuid",
            x,
            new_fp,
        )
        refused = a("GET", f"/projects/{x}/state")
        assert refused.status_code >= 400, refused.text
        assert refused.json()["error"]["code"] == "core.model.bundle_mismatch", refused.text


def test_v36_records_only_when_made(server_env, issuer, tmp_path):
    old = bundle_with(5.0)
    with server_with(server_env, issuer, old, tmp_path, "old") as a:
        x = create_project(a, "X")
        # Right after creation: the project and site rows only, and definitions of no other
        # kind than the project's and the site's (D-132).
        assert element_kinds(server_env, x) == ["project", "site"]
        start = set(definitions(server_env, x))
        assert start == properties_of(old, {"project", "site"})
        z, b = ident(), ident()
        assert apply(a, x, zone(z)).status_code == 200
        assert apply(a, x, block(b, z)).status_code == 200
        # The rows of the components made, and the definitions of their kinds alone, equal to
        # the pinned bundle's.
        assert element_kinds(server_env, x) == ["block", "project", "site", "zone"]
        made = definitions(server_env, x)
        assert set(made) == properties_of(old, {"project", "site", "zone", "block"})
        assert made[FLOOR_HEIGHT] == floor_height_in(old)
        # A change of the block updates its row and adds none.
        floors = {
            "name": "object.set_parameter",
            "version": 1,
            "args": {"id": b, "name": "floors", "value": 3},
        }
        assert apply(a, x, floors).status_code == 200
        assert element_kinds(server_env, x) == ["block", "project", "site", "zone"]
        row = server_env.admin(
            "SELECT properties FROM app.elements WHERE project_id = $1::uuid AND element = $2",
            x,
            b,
        )[0]
        assert "3" in json.dumps(json.loads(row["properties"]))
        # A room: one more row, and the room kind's definitions; none of a kind not used.
        level, room = ident(), ident()
        add_level = {
            "name": "level.add",
            "version": 1,
            "args": {"id": level, "parent": b, "name": "Ground", "elevation": 0.0},
        }
        add_room = {
            "name": "space.add",
            "version": 1,
            "args": {"id": room, "parent": level, "name": "Room", "target_area": None},
        }
        assert apply(a, x, add_level).status_code == 200
        kinds_before_room = set(element_kinds(server_env, x))
        assert apply(a, x, add_room).status_code == 200
        kinds = set(element_kinds(server_env, x))
        assert kinds == kinds_before_room | {"space"}
        assert set(definitions(server_env, x)) == properties_of(old, kinds)


def test_the_drift_check_sees_no_fault_with_the_catalogues_definitions_stored(person):
    """Review of migration 0009, finding 1: the register writes and compares one merged set
    of definitions, so stored `arc.` definitions are no drift."""
    a = person("pin-a")
    x = create_project(a, "X")
    z, b = ident(), ident()
    assert apply(a, x, zone(z)).status_code == 200
    assert apply(a, x, block(b, z)).status_code == 200
    assert a.ok("GET", f"/projects/{x}/elements/health?check=true") == {
        "state": "ok",
        "reason": "",
        "drift": [],
    }


def test_a_wrong_approval_costs_no_more_previews_than_a_right_one(person, monkeypatch):
    """Security review of T11: a refused approval was compared with a preview of every pair of
    older layer versions while the pin was locked, one core preview each. Now it costs the
    current preview and the one shown when the approval was made: two, however many versions
    the office layer has."""
    from api import library

    a = person("pin-bound")
    put_office(a, office("3.1"))
    x = create_project(a, "X")
    # Office versions 2 to 9: before the fix, 9 office versions times the project's none, plus
    # the current preview, made 10 previews.
    for n in range(2, 10):
        put_office(a, office(f"3.{n}"))
    calls = []
    real = library.preview_layers

    async def counted(request):
        calls.append(1)
        return await real(request)

    monkeypatch.setattr(library, "preview_layers", counted)
    error(
        upgrade(a, x, approve_upgrade(a, x, "f" * 64)), 409, "server.library.upgrade_not_approved"
    )
    assert len(calls) == 2, len(calls)


def test_a_project_made_before_pins_is_pinned_to_what_it_uses_when_next_opened(person, server_env):
    """Review of T11, finding 2: a project made before T11 has no pin. Opened by a person, it
    records the versions it already resolves (the standard built in and the newest office
    layer) in its own transaction; nothing it shows changes, and nothing moves later without
    an approved upgrade."""
    a = person("pin-before")
    put_office(a, office("3.3"))
    x = create_project(a, "Old")
    shown = a.ok("GET", f"/projects/{x}/library")
    server_env.admin("DELETE FROM app.project_pin WHERE project_id = $1::uuid", x)
    state = a("GET", f"/projects/{x}/state")
    assert state.status_code == 200, state.text
    assert pin(server_env, x) == {
        "standard": shipped()["fingerprint"],
        "office": 1,
        "project": None,
    }
    assert a.ok("GET", f"/projects/{x}/library") == shown


def test_a_stored_bundle_whose_content_is_not_its_name_is_refused(person, server_env):
    """Review of T11, finding 5: the preview reads the stored bundle too; one whose content is
    not the fingerprint it is kept under is refused, never computed from."""
    from api import library

    a = person("pin-damaged")
    x = create_project(a, "X")
    wrong = "ab" * 32
    folder = server_env.storage / "ref" / "catalogue"
    folder.mkdir(parents=True, exist_ok=True)
    (folder / f"{wrong}.json").write_text(json.dumps({"files": shipped()["files"]}), "utf-8")
    server_env.admin(
        "UPDATE app.project_pin SET standard_fingerprint = $2 WHERE project_id = $1::uuid",
        x,
        wrong,
    )
    library._bundles.pop(wrong, None)
    error(a("GET", f"/projects/{x}/library/upgrade"), 409, "core.model.bundle_mismatch")


def test_a_project_made_before_pins_keeps_its_own_layer_when_pinned(person, server_env):
    """Review of T11, round 2, finding 1: before pins a project resolved its own newest layer;
    pinned on its next opening, it keeps it, and the library answer is unchanged."""
    a = person("pin-before-own")
    put_office(a, office("3.3"))
    x = create_project(a, "Old")
    put_project(a, x, own("2.0.0"))
    put_project(a, x, own("2.1.0"))
    shown = a.ok("GET", f"/projects/{x}/library")
    assert shown["project"]["version"] == 2
    server_env.admin("DELETE FROM app.project_pin WHERE project_id = $1::uuid", x)
    state = a("GET", f"/projects/{x}/state")
    assert state.status_code == 200, state.text
    assert pin(server_env, x) == {"standard": shipped()["fingerprint"], "office": 1, "project": 2}
    assert a.ok("GET", f"/projects/{x}/library") == shown


def test_a_project_saved_before_b014_is_refused_with_the_old_format_message(person, server_env):
    """Fault found in the B0.14 try-out (T16, step 1): a project made before B0.14 and opened
    after the upgrade made the server fail (500), so the page said "No connection to the server.
    Trying again." for ever instead of the old-format message (R16, R26, D-115).

    Such a project's stored saved state is format 3: read from a project made on the code before
    B0.14 (main at 182437d3) in the owner's local database, then opened on this code. Here a
    project's stored saved state is set to format 3 the same way. The message is the
    specification's own (B0.14, section 5, "Errors")."""
    a = person("old-format")
    project = create_project(a, "Made before B0.14")
    rows = server_env.admin(
        "SELECT storage_path FROM app.snapshots WHERE project_id = $1::uuid", project
    )
    assert len(rows) == 1, rows
    from api.storage.local import long_form

    path = server_env.storage / rows[0]["storage_path"]
    if os.name == "nt":  # the path is longer than Windows' plain limit
        path = Path(long_form(str(path)))
    stored = json.loads(path.read_text("utf-8"))
    stored["format"] = 3
    path.write_text(json.dumps(stored), encoding="utf-8")

    refused = a("GET", f"/projects/{project}/state")
    error(refused, 409, "core.model.old_format")
    assert refused.json()["error"]["message"] == (
        "This project was saved in an older format (3) and cannot be opened. "
        "Make it again in this version"
    )
