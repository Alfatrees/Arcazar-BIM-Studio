"""Ready to submit (B0.9 R32): what is missing, what is broken and what was not checked, before
a design is handed in. Advice, worked out without an AI model. It never says that a design keeps
the rules or may be submitted, and it changes nothing."""

import json
from typing import Any

from api.audit import issues, runs
from api.audit.look import Look
from api.audit.registry import NotRun
from api.audit.titles import title
from api.core import CoreError
from api.storage import StorageError

ADVICE = (
    "This list is advice. It is made from what the application has checked, and it does not say"
    " that the design may be handed in: the authority decides that."
)
NO_SHEET = ("core.rules.no_sheet",)


def _entry(words: str, module: str, where: str, **more: Any) -> dict[str, Any]:
    return {"words": words, "source": {"module": module, "where": where}, **more}


def _first(words: str) -> str:
    """A sentence's first letter as a capital; the rest as a person wrote it."""
    return words[:1].upper() + words[1:]


async def ready(look: Look, name: str, *, sources: bool = True) -> dict[str, Any]:
    """`sources`: whether the list names where a person's answers come from. An agent's does not:
    the form of the answers says that they are sent to no one (B0.27 R12)."""
    missing: list[dict[str, Any]] = []
    broken: list[dict[str, Any]] = []
    not_checked: list[dict[str, Any]] = []
    try:
        model = await look.values()
    except NotRun, CoreError, StorageError:
        model = None
        not_checked.append(
            _entry(
                "The design does not open, so nothing in it could be checked",
                "server.audit",
                "Issues",
            )
        )
    if model is not None:
        await _rules(model, missing, broken, not_checked, sources)
        await _programme(model, missing, broken, not_checked)
        await _elements(model, missing)
    await _report(look, missing, broken)
    await _issues(look, broken, not_checked)
    return {
        "format": issues.FORMAT,
        "advice": ADVICE,
        "option": {"id": look.option, "name": name, "sequence": look.last},
        "missing": missing,
        "broken": broken,
        "not_checked": not_checked,
    }


def _answered(rows: list[dict[str, Any]]) -> dict[str, list[str]]:
    """The values that rest on a person's answer, by the answer's source."""
    found: dict[str, list[str]] = {}
    for r in rows:
        if answer := r.get("by_answer"):
            keys = found.setdefault(answer["source"], [])
            if r["key"] not in keys:
                keys.append(r["key"])
    return found


async def _rules(model: Any, missing: Any, broken: Any, not_checked: Any, sources: bool) -> None:
    if (await model.site())["plot"] is None:
        missing.append(_entry("The boundary of the plot", "core.model", "Site"))
    attached = ((await model.project_info()).get("rules") or {}).get("attached")
    if attached is None:
        missing.append(_entry("The bye-law that governs the project", "core.rules", "Rules"))
        return
    look = await model.ask("massing.look")
    for b in look["broken"]:
        broken.append(
            _entry(b["text"], "core.rules", b.get("clause") or "Rules", element=b.get("element"))
        )
    # The table is the sheet with the project's answers: a value is open while a row of it rests
    # neither on a check nor on an answer (B0.27 R13).
    rows = await model.ask("rules.table")
    left = {r["key"] for r in rows if r.get("status") == "unverified" and not r.get("by_answer")}
    for value in attached["sheet"]["values"]:
        if value["key"] in left:
            not_checked.append(
                _entry(
                    f"The value {value['key']} of the bye-law is unverified:"
                    " no person has checked it",
                    "core.rules",
                    value["clause"] or "Rules",
                )
            )
    for source, keys in _answered(rows).items():
        not_checked.append(
            _entry(
                f"{', '.join(keys)}: by your answer{f', from {source}' if sources else ''};"
                " the authority has not"
                " confirmed it to the application",
                "core.rules",
                "Rules",
            )
        )
    try:
        results = await model.rule_results()
    except CoreError as error:
        not_checked.append(_entry(f"The rules: {error.message}", "core.rules", "Rules"))
        return
    if results["check"]["permission"]["outcome"] != "permitted":
        to = broken if results["check"]["permission"]["outcome"] == "not_permitted" else not_checked
        to.append(_entry(results["permission"], "core.rules", "Rules"))
    for rule in ("coverage", "far", "height"):
        found = results["check"][rule]
        if found["outcome"] not in ("pass", "pass_with_conditions", "fail"):
            why = (found.get("reason") or {}).get("message", "no reason given")
            not_checked.append(_entry(why, "core.rules", "Rules"))
    for what in results["not_checked"]:
        not_checked.append(
            _entry(f"{what}: the application does not check this yet", "core.rules", "Rules")
        )


async def _programme(model: Any, missing: Any, broken: Any, not_checked: Any) -> None:
    try:
        answer = await model.ask("programme.comparison", {})
    except CoreError:
        missing.append(_entry("The programme", "core.planning", "Programme"))
        return
    for row in answer["comparison"]["rows"]:
        name, stands = str(row["name"]), row["area"]["stands"]
        if stands == "not_drawn":
            missing.append(
                _entry(f"{name}: in the programme and not drawn", "core.planning", "Programme")
            )
        elif stands in ("under", "over"):
            words = "less" if stands == "under" else "more"
            broken.append(
                _entry(
                    f"{name}: {words} area than the programme asks", "core.planning", "Programme"
                )
            )


async def _elements(model: Any, missing: Any) -> None:
    for found in await model.readiness():
        labels = [m["label"] for m in found["missing"]]
        if labels:
            missing.append(
                _entry(
                    f"{_first(found['name'] or found['kind'])}: {', '.join(labels)}",
                    "server.register",
                    "Properties",
                    element=found["element"],
                )
            )


async def _report(look: Look, missing: Any, broken: Any) -> None:
    at = await look.c.fetchval(
        "SELECT sequence FROM app.reports WHERE option_id = $1::uuid"
        " ORDER BY created_at DESC LIMIT 1",
        look.option,
    )
    if at is None:
        missing.append(_entry("The feasibility report", "server.reports", "Reports"))
    elif int(at) != look.last:
        broken.append(
            _entry("The newest report is older than the design", "server.reports", "Reports")
        )


async def _issues(look: Look, broken: Any, not_checked: Any) -> None:
    rows = await look.c.fetch(
        "SELECT * FROM app.issues WHERE (option_id = $1::uuid OR option_id IS NULL)"
        " AND state = ANY($2::text[]) ORDER BY number",
        look.option,
        list(issues.OPEN),
    )
    for row in rows:
        broken.append(
            _entry(
                title(row["check_id"], row["place"], json.loads(row["evidence"])),
                "server.audit",
                f"Issue {row['number']}",
                issue=row["issue_id"],
            )
        )
    if await runs.is_off(look.c, look.settings, look.account):
        not_checked.append(_entry("The self-audit is switched off", "server.audit", "Issues"))
        return
    last = await look.c.fetchrow(
        "SELECT sequences FROM app.audit_runs WHERE state = 'done' ORDER BY began_at DESC LIMIT 1"
    )
    if last is None or json.loads(last["sequences"]).get(look.option) != look.last:
        not_checked.append(
            _entry(
                "The newest changes: the self-audit has not looked at them yet",
                "server.audit",
                "Issues",
            )
        )
