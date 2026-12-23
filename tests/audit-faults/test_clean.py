"""V2: no issue in a project that is right: each prepared project of the browser tests, and five
drawn for this check."""

import copy
import json
from typing import Any

import pytest
from audit_bench import ROOT, Bench

pytestmark = pytest.mark.database

FIXTURES = sorted(p.stem for p in (ROOT / "apps/web/tests/fixtures").glob("*.json"))
OFFICE = json.loads(
    (ROOT / "packs/rule-sheets/up/da-commercial-office.json").read_text(encoding="utf-8")
)


def _nothing(site: Any) -> None:
    assert [(i["check"], i["evidence"]) for i in site.audit()] == []


@pytest.mark.parametrize("name", FIXTURES)
def test_v2_prepared(bench: Bench, name: str) -> None:
    _nothing(bench.prepared(name))


def test_v2_with_rooms(bench: Bench) -> None:
    site = bench.base()
    bench._room(site)
    site.make_report()
    _nothing(site)


def test_v2_in_feet(bench: Bench) -> None:
    site = bench.base(report=False)
    grouping = {"decimals": 2, "grouping": "indian"}
    args = {"name": "Feet", "units": "ft", "number_format": grouping}
    site.command({"name": "project.set_info", "version": 1, "args": args})
    site.make_report()
    _nothing(site)


def test_v2_with_a_programme(bench: Bench) -> None:
    site = bench.base(report=False)
    rows = [{"name": "Hall", "type": "store", "count": 1, "size": {"area": 40}}]
    args = {"programme": {"circulation": 0.3, "rows": rows}}
    site.command({"name": "programme.set", "version": 2, "args": args})
    site.make_report()
    _nothing(site)


def test_v2_with_an_agents_kept_work(bench: Bench) -> None:
    site = bench.base(report=False)
    run = site.names["run"]
    answer = site.a(
        "POST", f"/projects/{site.project}/agent-runs/{run}/keep", json={"confirm": True}
    )
    assert answer.status_code == 200, answer.text
    site.option = (
        answer.json()["option"]["id"]
        if isinstance(answer.json()["option"], dict)
        else answer.json()["option"]
    )
    site.make_report()
    _nothing(site)


def test_v2_with_an_older_version_of_a_bye_law(bench: Bench) -> None:
    site = bench.empty()
    older = copy.deepcopy(OFFICE)
    older["header"]["version"] = "0.9"
    args = {"sheet": older, "authority": "Lucknow Development Authority"}
    site.command({"name": "rules.attach", "version": 2, "args": args})
    _nothing(site)
