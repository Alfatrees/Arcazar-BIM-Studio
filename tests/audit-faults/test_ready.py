"""V31 and V23: the ready list against lists written by hand, and what the audit's routes answer
when something is wrong."""

import json
from typing import Any

import pytest
from audit_bench import A1, Bench, Site

pytestmark = pytest.mark.database

SITE = ("core.model", "Site")
RULES = ("core.rules", "Rules")
PROGRAMME = ("core.planning", "Programme")
PROPERTIES = ("server.register", "Properties")
REPORTS = ("server.reports", "Reports")
ISSUES = ("server.audit", "Issues")

# What readiness asks of any project at this stage, by the property register.
PROJECT = (
    "The project: Name, Unit system, Design phase (milestone), Principal use (NBC group)",
    *PROPERTIES,
)
PLACE = ("The site: Latitude, Longitude, Address, Development authority", *PROPERTIES)
# What the core says of every project under TEST-A: the sheet has no rule on who may build, and
# the application computes none of these four.
UNKNOWN = [
    (
        "Not known if it is permitted here: No rule on this sheet applies to the least plot for"
        " this site; No rule on this sheet applies to the greatest plot for this site; No rule on"
        " this sheet applies to the least road width for this site",
        *RULES,
    ),
    ("Parking: the application does not check this yet", *RULES),
    ("Basement: the application does not check this yet", *RULES),
    ("Distance between buildings: the application does not check this yet", *RULES),
    ("Fire safety certificate: the application does not check this yet", *RULES),
]


def _list(site: Site) -> dict[str, Any]:
    found: dict[str, Any] = site.get("ready")
    whole = json.dumps(found).lower()
    # The one place where the word may stand is no entry: there is none.
    for word in ("compliant", "approved", "complies"):
        assert word not in whole
    assert found["advice"].startswith("This list is advice")
    return {
        k: [(e["words"], e["source"]["module"], e["source"]["where"]) for e in found[k]]
        for k in ("missing", "broken", "not_checked")
    }


def test_v31_an_empty_project(bench: Bench) -> None:
    site = bench.empty()
    before = site.state_hash()
    assert _list(site) == {
        "missing": [
            ("The boundary of the plot", *SITE),
            ("The bye-law that governs the project", *RULES),
            ("The programme", *PROGRAMME),
            PROJECT,
            PLACE,
            ("The feasibility report", *REPORTS),
        ],
        "broken": [],
        "not_checked": [("The newest changes: the self-audit has not looked at them yet", *ISSUES)],
    }
    assert site.state_hash() == before


def test_v31_broken_unverified_out_of_date_and_then_put_right(bench: Bench) -> None:
    site = bench.base()

    def height(metres: float) -> None:
        args = {"id": A1, "name": "floor_height", "value": metres}
        site.command({"name": "object.set_parameter", "version": 1, "args": args})

    # 2 floors of 8 m are 16 m, where the sheet allows 15 m.
    height(8.0)
    args = {"key": "coverage.max"}
    site.command({"name": "rules.mark_unverified", "version": 1, "args": args})
    bench.admin(
        "UPDATE app.elements SET quantities = replace(quantities::text, '1200', '1300')::jsonb"
        " WHERE option_id = $1::uuid AND kind = 'site' RETURNING 1",
        site.option,
    )
    (issue,) = site.audit()
    found = _list(site)
    missing = [
        ("The programme", *PROGRAMME),
        PROJECT,
        PLACE,
        ("A1: Occupancy (NBC group)", *PROPERTIES),
    ]
    assert found["missing"] == missing
    rule, report, open_issue = found["broken"]
    assert rule[1:] == ("core.rules", "T-height.max")
    assert "16" in rule[0] and "15" in rule[0]
    assert report == ("The newest report is older than the design", *REPORTS)
    wrong = "The elements table does not show the figures of the design"
    assert open_issue == (wrong, "server.audit", "Issue 1")
    unverified = (
        "The value coverage.max of the bye-law is unverified: no person has checked it",
        "core.rules",
        "T-coverage.max",
    )
    assert found["not_checked"] == [unverified, *UNKNOWN]

    # The same put right. The table first: a change of the element writes its rows again.
    assert site.keep(site.fix(issue["id"])["id"]).status_code == 200
    height(3.0)
    value = next(
        v
        for v in site.stored()["project"]["rules"]["attached"]["sheet"]["values"]
        if v["key"] == "coverage.max"
    )
    confirm = {"key": "coverage.max", "name": "A Person", "date": "2026-12-24"}
    assert value["status"] == "unverified"
    site.command({"name": "rules.confirm", "version": 1, "args": confirm})
    site.make_report()
    assert [i["state"] for i in site.audit()] == ["fixed"]
    assert _list(site) == {"missing": missing, "broken": [], "not_checked": UNKNOWN}


def test_v31_a_programme_not_drawn_and_a_design_that_does_not_open(bench: Bench) -> None:
    site = bench.prepared("programme")
    found = _list(site)
    assert [e[0] for e in found["missing"] if e[1:] == PROGRAMME] == [
        "Pantry: in the programme and not drawn",
        "Larder: in the programme and not drawn",
        "Shaft: in the programme and not drawn",
    ]
    shut = bench.planted(3)
    shut.audit()
    found = _list(shut)
    assert (
        found["not_checked"][0][0] == "The design does not open, so nothing in it could be checked"
    )
    assert [e[2] for e in found["broken"]][-1] == "Issue 1"


ROUTES = (
    ("GET", "issues", None),
    ("GET", "issues/counts", None),
    ("GET", "issues/{id}", None),
    ("POST", "issues/{id}/fix", None),
    ("POST", "issues/{id}/dismiss", {"reason": "x"}),
    ("POST", "issues/{id}/reopen", None),
    ("POST", "issues/{id}/open-earlier", None),
    ("GET", "repairs", None),
    ("POST", "repairs/{id}/keep", None),
    ("POST", "repairs/{id}/refuse", None),
    ("POST", "audits", None),
    ("POST", "faults", {"module": "web.rules", "code": "web.rules.panel_failed"}),
    ("GET", "ready", None),
)


def _problem(answer: Any, status: int) -> str:
    assert answer.status_code == status, answer.text
    error = answer.json()["error"]
    assert error["module"] == "server.audit"
    assert error["message"]
    return str(error["code"])


def test_v23_a_bad_identity_and_a_bad_body_are_answered_in_the_modules_name(bench: Bench) -> None:
    site = bench.empty()
    for method, path, body in ROUTES:
        for project in ("0" * 32, "not-an-identity"):
            url = f"/projects/{project}/{path.replace('{id}', '0' * 32)}"
            assert _problem(site.a(method, url, json=body), 404) == "not_found"
        if "{id}" in path:
            for wrong in ("0" * 32, "x"):
                url = f"/projects/{site.project}/{path.replace('{id}', wrong)}"
                assert _problem(site.a(method, url, json=body), 404) == "server.audit.not_found"
    missing = "0" * 32
    for path, body in (
        (f"/projects/{site.project}/issues/{missing}/dismiss", {"reason": " "}),
        (f"/projects/{site.project}/issues/{missing}/dismiss", {}),
        (f"/projects/{site.project}/faults", {"module": "server.rules", "code": "x"}),
        (f"/projects/{site.project}/faults", {"module": "web.rules", "code": "<b>"}),
        (f"/projects/{site.project}/faults", {"module": "web.rules", "code": "x", "words": "y"}),
    ):
        assert _problem(site.a("POST", path, json=body), 422) == "server.audit.invalid_request"
    answer = site.a("PUT", "/audit/switch", json={"on": "maybe"})
    assert _problem(answer, 422) == "server.audit.invalid_request"


def test_v23_with_its_tables_away_the_audit_says_so_and_the_rest_goes_on(bench: Bench) -> None:
    site = bench.empty()
    assert site.a("GET", "/audit/health").json()["status"] == "ok"
    tables = ("issues", "repairs", "audit_runs", "audit_switch")
    for table in tables:
        bench.admin(f"ALTER TABLE app.{table} RENAME TO {table}_away")
    try:
        one = "0" * 32
        for method, path, body in ROUTES:
            url = f"/projects/{site.project}/{path.replace('{id}', one)}"
            assert _problem(site.a(method, url, json=body), 503) == "server.audit.unavailable"
        assert _problem(site.a("GET", "/audit/health"), 503) == "server.audit.unavailable"
        assert _problem(site.a("GET", "/audit/switch"), 503) == "server.audit.unavailable"
        site.command({**_named("Still saved")})
        assert site.get("history")["entries"][-1]["command"]["args"]["name"] is not None
        assert site.a("GET", "/projects").status_code == 200
    finally:
        for table in tables:
            bench.admin(f"ALTER TABLE app.{table}_away RENAME TO {table}")
    assert site.a("GET", "/audit/health").json()["status"] == "ok"
    assert site.audit() == []


def _named(name: str) -> dict[str, Any]:
    grouping = {"decimals": 2, "grouping": "indian"}
    args = {"name": name, "units": "m", "number_format": grouping}
    return {"name": "project.set_info", "version": 1, "args": args}


def test_v34_a_panels_fault_reported_twice_is_one_issue(bench: Bench) -> None:
    site = bench.empty()
    fault = {"module": "web.rules", "code": "web.rules.panel_failed"}
    first = site.post("faults", **fault)
    again = site.post("faults", **fault)
    assert first.status_code == again.status_code == 201
    assert first.json()["issue"]["id"] == again.json()["issue"]["id"]
    (issue,) = site.get("issues")["issues"]
    assert (issue["module"], issue["kind"], issue["check"]) == (
        "web.rules",
        "application",
        "app.panel_stopped",
    )
    # An audit does not close what a person reported.
    assert [i["state"] for i in site.audit()] == ["open"]
    site.post(f"issues/{issue['id']}/dismiss", reason="Seen")
    assert site.post("faults", **fault).json()["issue"]["state"] == "reopened"


def test_b027_an_answered_value_is_named_as_answered_and_not_as_unverified(bench: Bench) -> None:
    site = bench.base()
    mark = {"key": "coverage.max"}
    site.command({"name": "rules.mark_unverified", "version": 1, "args": mark})
    answer = {
        "question": "test-coverage",
        "answer": "Half of the plot.",
        "source": "Letter 7",
        "name": "A Person",
        "date": "2026-12-26",
        "figures": [{"sheet": "TEST-A", "key": "coverage.max", "value": 0.5}],
    }
    site.command({"name": "rules.answer", "version": 1, "args": answer})
    said = [w for w, _, _ in _list(site)["not_checked"]]
    assert not any("coverage.max of the bye-law is unverified" in w for w in said)
    assert any(w.startswith("coverage.max: by your answer, from Letter 7") for w in said), said
