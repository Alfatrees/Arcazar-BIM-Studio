"""V1, V2, V10, V26 to V28, V30: every planted fault is found, as one issue with the right check,
module, kind, severity, place and evidence; a project with none has no issue; and no audit calls
an AI model."""

import pytest
from audit_bench import EXPECTED, Bench

pytestmark = pytest.mark.database

# What the evidence of each fault must say, by hand from its description in section 8: words of
# what was expected, and of what was found.
EVIDENCE = {
    1: ("returns to the first corner", "0.5 m"),
    2: ("does not cross", "sides 1 and 3"),
    3: ("width", "width 0"),
    4: ("parent", "does not exist"),
    5: ("part", "left behind"),
    6: ("Figures", "0"),
    7: ("Every change from 1 to 3", "change 2"),
    8: ("as the history gives it", "floors of A1"),
    9: ("800", "900"),
    10: ("source", "a clause"),
    11: ("opens", "https://example.invalid/gone"),
    12: ("0.4", "0.5"),
    13: ("1800", "3000"),
    14: ("library holds", "version 9"),
    15: ("0.67", "PDF"),
    16: ("unverified", "0 in the PDF"),
    17: ("open", "spreadsheet will not open"),
    18: ("150,000 tokens", "tokens"),
    19: ("1 element added", "Three elements were added"),
    20: ("10 minutes", "Still running after 1440 minutes"),
    21: ("never stored", "adjacent_to"),
    22: ("this project", "0193d0000000700080000000000000ff"),
    23: ("changed nothing", "A level was added"),
    24: ("forced", "not forced"),
}


def _one(site, number):
    issues = site.audit()
    said = [(i["check"], i["place"], i["evidence"]) for i in issues]
    assert len(issues) == 1, said
    issue, row = issues[0], EXPECTED[number]
    place = row.place.format(**site.names) if "{" in row.place else row.place
    assert (issue["check"], issue["module"], issue["kind"], issue["severity"]) == (
        row.check,
        row.module,
        row.kind,
        row.severity,
    )
    assert issue["place"] == place
    assert issue["repairable"] == row.repair, issue
    assert issue["state"] == "open"
    expected, found = EVIDENCE[number]
    assert expected in issue["evidence"]["expected"], issue["evidence"]
    assert found in issue["evidence"]["found"], issue["evidence"]
    if row.repair != "yes":
        assert issue["evidence"]["needs"], "it does not say what it would take"
    return issue


@pytest.fixture
def no_model(monkeypatch):
    """Any call of an AI model fails the test (V10)."""
    from api import gateway

    async def refused(*args, **kw):
        raise AssertionError("an audit called an AI model")

    def stop():
        monkeypatch.setattr(gateway, "call", refused)
        monkeypatch.setattr(gateway, "converse", refused)

    return stop


@pytest.mark.parametrize("number", range(1, 25))
def test_detect_v1_each_planted_fault_is_one_issue(bench: Bench, number: int, no_model) -> None:
    site = bench.planted(number)
    no_model()
    try:
        _one(site, number)
    finally:
        bench.put_back(number)


def test_detect_v1_a_figure_changed_in_all_three_files_alike(bench: Bench) -> None:
    site = bench.planted(15, kinds=("pdf", "xlsx", "json"))
    issue = _one(site, 15)
    assert "1.50" in issue["evidence"]["found"]
    assert issue["evidence"]["files"] == ["PDF", "spreadsheet", "record"]


def test_detect_v28_a_claim_with_a_number(bench: Bench) -> None:
    site = bench.planted(23, words="3 levels were added.")
    issues = site.audit()
    assert [i["check"] for i in issues] == ["run.summary_matches_history"]
    assert "3 levels were added" in issues[0]["evidence"]["found"]


def test_detect_v2_the_base_project_has_no_issue(bench: Bench) -> None:
    site = bench.base()
    assert site.audit() == []
    states = bench.admin(
        "SELECT checks FROM app.audit_runs WHERE project_id = $1::uuid", site.project
    )
    import json

    checks = json.loads(states[0]["checks"])
    ran = {c for held in checks.values() for c, state in held.items() if state == "done"}
    # Nothing passes because it was not looked at.
    assert ran == {e.check for e in EXPECTED.values()}
