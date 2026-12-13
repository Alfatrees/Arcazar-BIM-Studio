"""B0.11 modules C2 (`server.register`) and C3 (`server.projects`), D-093: the register kept
in the command's transaction (V2, V23), equal to a rebuild after any sequence (V3), edited
through one command that undo restores (V4), and its faults reported while everything else
answers (V24). Areas are worked by hand from width × depth beside each check.
"""

import os
import random
import uuid
from typing import Any

import pytest
from server_kit import approve, create_project, set_info

pytestmark = pytest.mark.database

WRITE_FN = "app.register_write(uuid, jsonb, text[], jsonb)"


def ident() -> str:
    return uuid.uuid4().hex


def zone(z: str) -> dict[str, Any]:
    return {
        "name": "zone.add",
        "version": 1,
        "args": {"id": z, "parent": "site", "name": "Z", "use": "residential"},
    }


def block(b: str, parent: str, width: float = 10.0, name: str = "Block A") -> dict[str, Any]:
    return {
        "name": "block.add",
        "version": 1,
        "args": {
            "id": b,
            "parent": parent,
            "name": name,
            "footprint": {
                "box": {"centre": [10.0, 10.0], "width": width, "depth": 12.5, "rotation": 0.0}
            },
            "floors": 2,
            "floor_height": 3.0,
            "base_level": 0.0,
        },
    }


def apply(caller, project, command, option=None):
    body = {"command": command, **({"option": option} if option else {})}
    return caller.ok("POST", f"/projects/{project}/commands", json=body)


def rows(caller, project, option=None, **query):
    q = "&".join(f"{k}={v}" for k, v in {**query, **({"option": option} if option else {})}.items())
    return caller.ok("GET", f"/projects/{project}/elements" + (f"?{q}" if q else ""))


def row_of(caller, project, element, option=None):
    for r in rows(caller, project, option)["rows"]:
        if r["element"] == element:
            return r
    return None


def health(caller, project, option=None, check=True):
    q = f"?check={str(check).lower()}" + (f"&option={option}" if option else "")
    return caller.ok("GET", f"/projects/{project}/elements/health{q}")


@pytest.fixture
def site(person):
    a = person("register-a")
    p = create_project(a, "Register")
    z, b = ident(), ident()
    apply(a, p, zone(z))
    apply(a, p, block(b, z))
    return a, p, z, b


# C3: rows with every change -------------------------------------------------------------


def test_v2_every_change_stores_its_rows_in_the_same_transaction(site, server_env):
    a, p, z, b = site
    # The block 10 × 12.5 = 125 m², built-up 125 × 2 = 250 m²; its zone; the site.
    r = row_of(a, p, b)
    assert r is not None and r["quantities"]["footprint_area"] == 125.0
    assert r["kind"] == "block" and r["parent"] == z
    assert row_of(a, p, z)["kind"] == "zone"
    assert {"project", "site"} <= {x["element"] for x in rows(a, p)["rows"]}
    # Every stored row carries the account and the project (rule of every record).
    stored = server_env.admin(
        "SELECT count(*) AS n FROM app.elements e JOIN app.projects p USING (project_id)"
        " WHERE e.project_id = $1::uuid AND e.account_id = p.account_id",
        p,
    )
    assert stored[0]["n"] == len(rows(a, p)["rows"])
    assert health(a, p) == {"state": "ok", "reason": "", "drift": []}


def test_v2_v23_a_failed_register_write_keeps_the_command_and_marks_the_table(site, server_env):
    a, p, z, b = site
    before = rows(a, p)["rows"]
    server_env.admin(f"REVOKE EXECUTE ON FUNCTION {WRITE_FN} FROM arcazar_app")
    b2 = ident()
    stored = apply(a, p, block(b2, z, name="Block B"))
    # The command is stored and the model has the block.
    history = a.ok("GET", f"/projects/{p}/history?after=0")["entries"]
    assert history[-1]["sequence"] == stored["sequence"]
    assert history[-1]["command"]["name"] == "block.add"
    # None of the failed write's rows are stored; the table is marked out of date.
    assert rows(a, p)["rows"] == before
    h = health(a, p)
    assert h["state"] == "stale"
    assert h["reason"] == "a register write failed"
    # The drift names the block that is missing, and the zone and site that differ.
    assert {"element": b2, "fault": "missing"} in h["drift"]
    listed = rows(a, p)
    assert listed["problem"]["code"] == "server.register.stale"
    assert listed["problem"]["message"] == (
        "The elements table is out of date. Editing goes on. Rebuild it when you are ready."
    )
    # Restored: an ordinary write does not clear the mark; only an approved rebuild does.
    server_env.admin(f"GRANT EXECUTE ON FUNCTION {WRITE_FN} TO arcazar_app")
    apply(a, p, block(ident(), z, name="Block C"))
    assert health(a, p)["state"] == "stale"
    refused = a("POST", f"/projects/{p}/elements/rebuild", json={})
    assert refused.status_code == 409
    assert refused.json()["error"]["code"] == "server.register.needs_approval"
    done = a.ok("POST", f"/projects/{p}/elements/rebuild", json={"approval": approve(a, p)})
    assert done["rows"] == len(rows(a, p)["rows"])
    assert health(a, p) == {"state": "ok", "reason": "", "drift": []}
    assert row_of(a, p, b2)["name"] == "Block B"


def test_a_register_fault_is_logged_by_identifiers_only(site, server_env, caplog):
    # Independent review of C2, finding 1: the database's message can quote the failing row
    # (names, property values). Logs carry identifiers, not content (python-services rule).
    a, p, z, b = site
    option = rows(a, p)["option"]
    server_env.admin(f"REVOKE EXECUTE ON FUNCTION {WRITE_FN} FROM arcazar_app")
    caplog.set_level("INFO", logger="api.register")
    apply(a, p, block(ident(), z, name="Secret Name"))
    logged = [r for r in caplog.records if r.name == "api.register"]
    assert logged, "the fault is logged"
    for r in logged:
        assert r.exc_info is None and r.exc_text is None, "no traceback with the error's text"
        text = r.getMessage()
        assert option in text
        assert "Secret Name" not in text and "permission denied" not in text


def test_a_fault_in_the_definitions_question_does_not_stop_the_edit(site, monkeypatch):
    # Finding 2: everything the write does, including asking the core for the project's
    # definitions, is inside the fault boundary; the edit is kept (R21).
    from api.core import CoreError, Model

    a, p, z, b = site

    def refuse(self):
        raise CoreError("core.api.bad_request", "refused for the test")

    monkeypatch.setattr(Model, "definitions", refuse)
    stored = a("POST", f"/projects/{p}/commands", json={"command": set_info("Renamed")})
    assert stored.status_code == 200, stored.text
    h = health(a, p, check=False)
    assert h == {"state": "stale", "reason": "a register write failed"}


def test_the_register_routes_never_write_history():
    # Finding 4: the elements routes read; they never store entries (an upgrade stored by a
    # read, without the option's lock, could race a command). They open the model afresh
    # through the reading function only.
    from pathlib import Path

    text = Path(__file__).resolve().parents[2] / "services/api/src/api/routes/elements.py"
    source = text.read_text("utf-8")
    for name in ("open_model", "store_entry", "store_state"):
        assert name not in source, name


def test_a_database_fault_in_a_register_route_is_a_register_problem(site, server_env):
    # Finding 7 (R22): a register route that cannot reach its tables answers with the
    # register's own problem, and editing goes on.
    a, p, z, b = site
    server_env.admin("REVOKE SELECT ON app.elements FROM arcazar_app")
    for method, path, body in [
        ("GET", f"/projects/{p}/elements", None),
        ("GET", f"/projects/{p}/elements/health?check=true", None),
    ]:
        answer = a(method, path, json=body)
        assert answer.status_code == 503, (path, answer.text)
        assert answer.json()["error"]["code"] == "server.register.failed"
        assert answer.json()["error"]["message"] == (
            "The elements table cannot be read now. Editing goes on."
        )
    server_env.admin(
        "REVOKE EXECUTE ON FUNCTION app.register_replace(uuid, jsonb, jsonb) FROM arcazar_app"
    )
    answer = a("POST", f"/projects/{p}/elements/rebuild", json={"approval": approve(a, p)})
    assert answer.status_code == 503, answer.text
    assert answer.json()["error"]["code"] == "server.register.failed"
    # Editing goes on.
    apply(a, p, block(ident(), z, name="Block C"))


def test_v23_only_a_person_who_approves_may_rebuild():
    """An agent's (B0.7) or the self-audit's (B0.9) request is refused before anything is
    read (D-079, D-093 item 3)."""
    from api.errors import ApiError
    from api.register import Requester, approve_rebuild

    for who in (Requester("agent", approved=True), Requester("audit", approved=True)):
        with pytest.raises(ApiError) as refused:
            approve_rebuild(who)
        assert refused.value.code == "server.register.needs_approval"
        assert refused.value.status == 409
    with pytest.raises(ApiError):
        approve_rebuild(Requester("person", approved=False))
    approve_rebuild(Requester("person", approved=True))


# C2: edits through the register ----------------------------------------------------------


def test_v4_an_edit_is_one_command_and_undo_restores_model_and_row(site):
    a, p, z, b = site
    seen = row_of(a, p, b)["changed_at"]
    answer = a.ok(
        "PATCH",
        f"/projects/{p}/elements",
        json={
            "lines": [
                {"element": b, "property": "arc.width", "value": 12.0, "changed_at": seen},
                {"element": b, "property": "arc.fire_rating", "value": 120, "changed_at": seen},
            ]
        },
    )
    entry = answer["entry"]
    assert entry["command"]["name"] == "object.set_properties"
    assert len(entry["command"]["args"]["lines"]) == 2
    # One command for both lines.
    assert len(a.ok("GET", f"/projects/{p}/history?after={answer['sequence'] - 1}")["entries"]) == 1
    # Row and model: 12 × 12.5 = 150 m².
    r = row_of(a, p, b)
    assert r["quantities"]["footprint_area"] == 150.0
    assert r["properties"]["arc.width"]["value"] == 12.0
    assert r["properties"]["arc.fire_rating"]["value"] == 120
    state = a.ok("GET", f"/projects/{p}/state")
    assert state["entries"][-1]["sequence"] == answer["sequence"]
    # Undo: both back, 10 × 12.5 = 125 m², no fire rating.
    a.ok("POST", f"/projects/{p}/undo", json={})
    r = row_of(a, p, b)
    assert r["quantities"]["footprint_area"] == 125.0
    assert r["properties"]["arc.width"]["value"] == 10.0
    assert r["properties"]["arc.fire_rating"]["value"] is None
    assert health(a, p)["drift"] == []


def test_an_out_of_date_edit_is_refused_with_the_current_values(site):
    a, p, z, b = site
    seen = row_of(a, p, b)["changed_at"]
    edit = {"lines": [{"element": b, "property": "arc.width", "value": 11.0, "changed_at": seen}]}
    a.ok("PATCH", f"/projects/{p}/elements", json=edit)
    # A second edit from the same reading arrives late.
    late = a("PATCH", f"/projects/{p}/elements", json=edit)
    assert late.status_code == 409
    error = late.json()["error"]
    assert error["code"] == "core.model.stale_value"
    assert error["details"]["current"] == [
        {"element": b, "property": "arc.width", "value": 11.0, "changed_at": seen + 1}
    ]


def test_readiness_comes_from_the_core(site):
    a, p, z, b = site
    answer = a.ok("GET", f"/projects/{p}/elements/readiness?element={b}")
    assert answer["readiness"][0]["target"] == "lod100"
    assert [m["property"] for m in answer["readiness"][0]["missing"]] == [
        "arc.block.occupancy_group"
    ]
    needing = rows(a, p, kind="block", needs_input="true")["rows"]
    assert [r["element"] for r in needing] == [b]


# C2: faults and the switch (V24) -------------------------------------------------------------


def _app(server_env, issuer, **settings):
    """A server with the register's switch set as `ARCAZAR_REGISTER` and
    `ARCAZAR_REGISTER_OFF_ACCOUNTS` would set it (read by `Settings.from_env`, tested below)."""
    from dataclasses import replace

    from api.web import create_app

    return create_app(replace(server_env.settings(), **settings), key_source=issuer.key_source())


def test_the_switch_is_read_from_the_environment():
    from api.config import ConfigError, Settings

    base = {
        "ARCAZAR_DATABASE_URL": "postgresql://u@h/d",
        "ARCAZAR_STORAGE": "s3:bucket",
        "ARCAZAR_ISSUER": "i",
        "ARCAZAR_AUDIENCE": "a",
        "ARCAZAR_JWKS_URL": "https://k",
    }
    s = Settings.from_env(base)
    assert (s.register_off, s.register_off_accounts) == (False, ())
    s = Settings.from_env(
        {
            **base,
            "ARCAZAR_REGISTER": "off",
            "ARCAZAR_REGISTER_OFF_ACCOUNTS": "0000000a-0000-0000-0000-000000000000, b",
        }
    )
    assert (s.register_off, s.register_off_accounts) == (
        True,
        ("0000000a000000000000000000000000", "b"),
    )
    # Finding 9: an account written in capitals is the same account.
    s = Settings.from_env(
        {**base, "ARCAZAR_REGISTER_OFF_ACCOUNTS": "0000000A-0000-0000-0000-00000000000B"}
    )
    assert s.register_off_accounts == ("0000000a00000000000000000000000b",)
    with pytest.raises(ConfigError, match="ARCAZAR_REGISTER must be on or off"):
        Settings.from_env({**base, "ARCAZAR_REGISTER": "maybe"})


def test_v24_switched_off_the_register_answers_unavailable_and_editing_goes_on(server_env, issuer):
    from fastapi.testclient import TestClient  # noqa: TID251 - a server with the switch off
    from server_kit import Caller

    with TestClient(_app(server_env, issuer, register_off=True)) as client:
        a = Caller(client, issuer.token("off-a", email="off-a@example.org"))
        p = create_project(a, "Off")
        apply(a, p, zone(ident()))  # editing goes on
        for method, path, body in [
            ("GET", f"/projects/{p}/elements", None),
            ("GET", f"/projects/{p}/elements/readiness", None),
            ("PATCH", f"/projects/{p}/elements", {"lines": []}),
            ("POST", f"/projects/{p}/elements/rebuild", {"approval": approve(a, p)}),
        ]:
            answer = a(method, path, json=body)
            assert answer.status_code == 503, (method, path)
            assert answer.json()["error"]["code"] == "server.register.unavailable"
            assert (
                answer.json()["error"]["message"] == "The elements table is off. Editing goes on."
            )
        assert a.ok("GET", f"/projects/{p}/elements/health")["state"] == "off"
        assert a.ok("GET", f"/projects/{p}/state")["sequence"] >= 1  # other routes answer
    assert server_env.admin("SELECT count(*) AS n FROM app.elements")[0]["n"] == 0


def test_v24_the_switch_can_name_one_account(server_env, issuer):
    from fastapi.testclient import TestClient  # noqa: TID251 - a server with the switch set
    from server_kit import Caller

    with TestClient(server_env.app()) as client:
        a = Caller(client, issuer.token("one-a", email="one-a@example.org"))
        b = Caller(client, issuer.token("one-b", email="one-b@example.org"))
        account_a = a.ok("GET", "/me")["account"]
    off = (account_a.replace("-", ""),)
    with TestClient(_app(server_env, issuer, register_off_accounts=off)) as client:
        a = Caller(client, issuer.token("one-a", email="one-a@example.org"))
        b = Caller(client, issuer.token("one-b", email="one-b@example.org"))
        pa, pb = create_project(a, "A"), create_project(b, "B")
        assert a("GET", f"/projects/{pa}/elements").status_code == 503
        assert b("GET", f"/projects/{pb}/elements").status_code == 200


# C2: no drift after any sequence (V3) -------------------------------------------------------


def test_v3_the_register_equals_a_rebuild_after_random_sequences(person):
    seed = int(os.environ.get("REGISTER_SEED", random.randrange(1 << 30)))
    print(f"V3 register seed: {seed} (set REGISTER_SEED to replay)")
    _v3(person, seed)


def test_v3_a_sequence_that_undoes_the_zone(person):
    # Seed 128507393 undid the zone itself, then added a block in it: the server rightly
    # refused, and the generator stopped short of checking the register (found in B0.11 D1,
    # D-097 item 8). Kept as a fixed case.
    _v3(person, 128507393)


def _v3(person, seed: int) -> None:
    rng = random.Random(seed)
    a = person("register-v3")
    p = create_project(a, "V3")
    z = ident()
    apply(a, p, zone(z))
    options = [None]
    blocks: dict[str | None, list[str]] = {None: []}
    for step in range(40):
        option = rng.choice(options)
        kind = rng.choice(["add", "width", "fire", "undo", "redo", "branch"])
        if kind == "add" or not blocks[option]:
            if row_of(a, p, z, option) is None:  # the zone itself undone away
                continue
            b = ident()
            apply(a, p, block(b, z, width=rng.choice([8.0, 10.0, 12.5])), option)
            blocks[option].append(b)
        elif kind in ("width", "fire"):
            b = rng.choice(blocks[option])
            r = row_of(a, p, b, option)
            if r is None:  # undone away
                continue
            prop, value = (
                ("arc.width", rng.choice([9.0, 11.0, 14.0]))
                if kind == "width"
                else ("arc.fire_rating", rng.choice([60, 90, 120]))
            )
            a.ok(
                "PATCH",
                f"/projects/{p}/elements",
                json={
                    "lines": [
                        {
                            "element": b,
                            "property": prop,
                            "value": value,
                            "changed_at": r["changed_at"],
                        }
                    ],
                    **({"option": option} if option else {}),
                },
            )
        elif kind in ("undo", "redo"):
            a(
                "POST",
                f"/projects/{p}/{kind}",
                json={"option": option} if option else {},
            )
        elif len(options) < 3:
            made = a.ok(
                "POST",
                f"/projects/{p}/options",
                json={"name": f"Option {step}", **({"from_option": option} if option else {})},
            )
            new = made["option"]["id"]
            options.append(new)
            blocks[new] = list(blocks[option])
        for o in options:
            h = health(a, p, o)
            assert h["drift"] == [], f"seed {seed}, step {step}, option {o}: {h}"
