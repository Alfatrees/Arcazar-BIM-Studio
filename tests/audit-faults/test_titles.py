"""Every check of the self-audit says in one sentence what is wrong (B0.9 R13): an architect read
only "0.5" where a value of the bye-law had been changed (seen on the screen, 2026-12-24)."""

import re

from api.audit.registry import CORE, FAILED, PANEL
from api.audit.titles import SCREENS, TITLES, title
from server_kit import ROOT


def test_every_check_has_a_title() -> None:
    code = "".join(
        text
        for f in (ROOT / "services/api/src/api").rglob("*.py")
        if f.name != "titles.py" and "Check(" in (text := f.read_text("utf-8"))
    )
    here = set(re.findall(r'"((?:der|rule|doc|run|app)\.[a-z_]+)"', code))
    # Section 8: one of the elements table, five of the bye-law, three of the report, two of a run,
    # two of the application, and the two of the audit itself.
    assert len(here) == 15, here
    checks = {c.id for c in CORE} | {FAILED.id, PANEL.id} | here
    assert set(TITLES) == checks


def test_every_part_of_the_screen_that_can_stop_has_its_name() -> None:
    files = (ROOT / "apps/web/src").rglob("*.tsx")
    codes = {c for f in files for c in re.findall(r'code="(web\.[a-z0-9]+)', f.read_text("utf-8"))}
    assert codes == set(SCREENS)


def test_a_title_names_the_element_or_the_place() -> None:
    a1 = "0193d0000000700080000000000000b1"
    found = {"found": "0.5", "name": None}
    assert title("int.parent_exists", a1, {**found, "name": "A1"}) == "A1 stands in nothing"
    assert title("int.parent_exists", a1, found) == "An element stands in nothing"
    changed = title("rule.verified_unchanged", "coverage.max", found)
    assert changed == "A bye-law value is not as in the library: coverage.max"
    # Text that somebody wrote is not taken as a pattern.
    assert title("app.jobs_not_stuck", "x", {**found, "name": "{it}"}).endswith(": {it}")
    # The part of the screen has the name it carries there.
    stopped = title("app.panel_stopped", "panel", {**found, "name": "web.chat"})
    assert stopped == "Arcazar AI stopped working on the screen"
    assert title("app.panel_stopped", "panel", {**found, "name": "web.x"}).startswith("A panel ")
    assert title("new.check", "x", {**found, "name": "A1"}) == "A1: 0.5"
