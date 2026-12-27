"""What is wrong, in one sentence, for each check: the title of its issue, the same in the panel, in
the ready list and for an agent. What was found is told beside it."""

from typing import Any

# `{it}` is the name of the element, or the thing the check stands at.
TITLES = {
    "int.history_gapless": "A change is missing from the history",
    "int.snapshot_matches_replay": "The saved design is not what its history gives",
    "geo.plot_closed": "The plot boundary is not closed",
    "geo.plot_valid": "The plot boundary cannot be drawn as it is stored",
    "geo.footprint_valid": "{it} has an outline that cannot be drawn",
    "int.parent_exists": "{it} stands in nothing",
    "int.children_valid": "{it} is left over from an element that is gone",
    "int.values_possible": "{it} has a value that is not possible",
    "int.no_computed_link": "{it} stores a relation that should be worked out",
    "int.links_inside_project": "{it} is linked to another project",
    "der.totals_current": "The elements table does not show the figures of the design",
    "rule.value_has_source": "A bye-law value has no source: {it}",
    "rule.verified_unchanged": "A bye-law value is not as in the library: {it}",
    "rule.source_reachable": "A source of the bye-law does not open: {it}",
    "rule.sheet_version_exists": "The bye-law of this project is not in the library",
    "rule.results_current": "The stored rule results are not those of the design",
    "doc.figures_match_model": "The report shows a figure that the design does not have",
    "doc.unverified_marked": "The report does not mark every unverified value",
    "doc.reads_back": "A file of the report does not open",
    "run.within_budget": "An agent run went past its limit",
    "run.summary_matches_history": "An agent run says something other than what it did",
    "app.jobs_not_stuck": "Work that does not end: {it}",
    "app.tables_forced": "A table of the application is not fully protected",
    "app.check_failed": "One check of the self-audit could not finish",
    "app.panel_stopped": "{it} stopped working on the screen",
}

# What a person calls the part of the screen that a module draws.
SCREENS = {
    "web.canvas": "The drawing",
    "web.chat": "Arcazar AI",
    "web.elements": "The elements table",
    "web.issues": "Issues",
    "web.planning": "The planning panel",
    "web.plot": "The plot panel",
    "web.programme": "The programme",
    "web.properties": "The properties",
    "web.reports": "Reports",
    "web.rules": "Rules",
    "web.shell": "The settings",
    "web.view3d": "The 3D view",
    "web.views": "The view",
}


def title(check: str, place: str, evidence: dict[str, Any]) -> str:
    """`evidence`: as the issue keeps it. A check without a title here says what it found."""
    name = evidence.get("name")
    if check == "app.panel_stopped":
        name = SCREENS.get(str(name), "A panel")
    if check not in TITLES:
        return f"{name}: {evidence['found']}" if name else str(evidence["found"])
    identity = len(place) == 32 and all(c in "0123456789abcdef" for c in place)
    return TITLES[check].format(it=name or ("An element" if identity else place))
