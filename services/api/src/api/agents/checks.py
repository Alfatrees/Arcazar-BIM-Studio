"""The two checkers, in code (B0.7; R7, R31): the rule verifier reads the core's rule results,
and the quality checker compares the result with the request, the core and the history. Neither
asks a model anything, and neither works a figure out: the core does."""

import json
import re
from decimal import ROUND_HALF_UP, Decimal, InvalidOperation
from typing import Any

from api.core import CoreError, Model
from api.db import Conn

VERIFIER, CHECKER = "rule-verifier", "quality-checker"
RULES = {
    "coverage": "Ground coverage",
    "far": "Floor area ratio",
    "height": "Height",
}
# The finding that no design can put right: the plot or the road is too small for the use.
PERMISSION = "permission"
# Ordinary states of a project before the rules can be checked.
NOT_YET = ("core.rules.no_sheet", "core.rules.plot_invalid")


def _clause(trace: dict[str, Any]) -> str | None:
    used = trace.get("used") or []
    return used[0]["clause"] if used else None


# The result of a design that no check has read.
UNCHECKED: dict[str, Any] = {
    "passed": False,
    "findings": [],
    "unchecked": ["The design has not been checked."],
    "notes": [],
    "unverified": False,
    "figures": None,
}


async def verify(model: Model) -> dict[str, Any]:
    """The rules the model breaks, each with its clause, limit and value, and those that could
    not be checked. `passed` only when none is broken and every one could be checked. A note says
    something a person should know that fails no design (B0.22)."""
    try:
        results = await model.rule_results()
    except CoreError as error:
        return {
            "passed": False,
            "findings": [] if error.module in NOT_YET else [{"text": error.message}],
            "unchecked": [error.message],
            "notes": [],
            "unverified": False,
        }
    check, envelope = results["check"], results["envelope"]
    findings: list[dict[str, Any]] = []
    unchecked: list[str] = []
    traces = []
    notes: list[str] = []
    permission = check["permission"]
    if permission["outcome"] == "not_permitted":
        need = next(n for n in permission["needs"] if n["met"] is False)
        findings.append(
            {
                "rule": PERMISSION,
                "clause": need["clause"],
                "limit": need["limit"],
                "value": need["actual"],
                "text": results["permission"],
            }
        )
        traces.append(permission["trace"])
    elif permission["outcome"] == "not_known":
        notes.append(results["permission"])
    for name, label in RULES.items():
        rule = check[name]
        traces.append(rule["trace"])
        limit = rule.get("base") if name == "far" else rule.get("limit")
        if rule["outcome"] == "fail":
            findings.append(
                {
                    "rule": name,
                    "clause": _clause(rule["trace"]),
                    "limit": limit,
                    "value": rule["used"],
                    "text": f"{label} is over the limit",
                }
            )
        elif rule["outcome"] not in ("pass", "pass_with_conditions"):
            why = (rule.get("reason") or {}).get("message", "no reason given")
            unchecked.append(f"{label}: {why}")
    for block, element in zip(check["blocks"], results["blocks"], strict=False):
        if block["outcome"] == "fail":
            findings.append(
                {
                    "rule": "envelope",
                    "element": element,
                    "clause": None if envelope is None else _clause(envelope["trace"]),
                    "limit": 0,
                    "value": block["area_outside"],
                    "text": "An element reaches outside the setbacks",
                }
            )
    if check.get("envelope_reason"):
        unchecked.append(f"Setbacks: {check['envelope_reason']['message']}")
    if envelope is not None:
        traces.append(envelope["trace"])
    far = check["far"]
    if far["outcome"] == "pass_with_conditions" and far.get("reason"):
        notes.append(far["reason"]["message"])
    # What the figures depend on that the core cannot see, each once (R4).
    height = results["permissible"]["height"]["trace"]
    used = [*(envelope["trace"]["used"] if envelope else []), *height["used"]]
    said = dict.fromkeys(
        f"{u['condition']} (clause {u['clause']})" for u in used if u.get("condition")
    )
    notes += [f"On a condition: {s}" for s in said]
    return {
        "passed": not findings and not unchecked,
        "findings": findings,
        "unchecked": unchecked,
        "notes": notes,
        "unverified": any(t["unverified"] for t in traces),
        "sheet": results["sheet"],
        "sheet_version": results["version"],
    }


# A number wherever it stands, also stuck to a word: "approx.9999".
_NUMBER = re.compile(r"(?<!\d)(?<!\d[.,])\d[\d,]*(?:\.\d+)?")
# What holds a digit and is no figure: a unit (m2, sq.m3) and a short label (A1, T12).
_NO_FIGURE = re.compile(r"(?:(?<![A-Za-z])[cdkm]?m[23]|(?<![A-Za-z0-9])[A-Z]\d{1,2})(?![\w])")
# A clause may be named by its number.
_CLAUSE = re.compile(r"(?:clause|table|rule|part|section|chapter)s?\s*$", re.IGNORECASE)


def _numbers(node: Any, found: set[Decimal], clauses: set[Decimal]) -> None:
    """Every number a result gives as a number. A number inside a sentence proves nothing: it may
    be what somebody asked for, or what an agent wrote. A clause's number is a clause's only."""
    if isinstance(node, dict):
        for key, value in node.items():
            if key == "clause" and isinstance(value, str):
                clauses.update(n for n, _, _ in _written(value))
            elif key not in ("sequence", "sequences", "epoch"):
                _numbers(value, found, clauses)
    elif isinstance(node, list):
        for value in node:
            _numbers(value, found, clauses)
    elif isinstance(node, int | float) and not isinstance(node, bool):
        found.add(Decimal(repr(node)))


def _written(text: str) -> list[tuple[Decimal, str, bool]]:
    """The numbers written in a text, each with its own words, and whether it names a clause."""
    found = []
    text = _NO_FIGURE.sub(lambda m: " " * len(m.group()), text)
    for match in _NUMBER.finditer(text):
        try:
            value = Decimal(match.group().replace(",", ""))
            clause = _CLAUSE.search(text[: match.start()]) is not None
            found.append((value, match.group(), clause))
        except InvalidOperation:
            continue
    return found


def wrong_figures(text: str, sources: list[Any]) -> list[str]:
    """The figures of `text` that are in none of the sources, to the decimals written. A share
    may be written in per cent."""
    known: set[Decimal] = set()
    clauses: set[Decimal] = set()
    for source in sources:
        _numbers(source, known, clauses)
    return [
        words
        for value, words, clause in _written(text)
        if not (clause and value in clauses) and not _known(value, known)
    ]


def _known(value: Decimal, known: set[Decimal]) -> bool:
    exponent = value.as_tuple().exponent
    if not isinstance(exponent, int) or exponent < -6 or value > 10**12:
        return False
    step = Decimal(1).scaleb(exponent)
    return any(
        k.quantize(step, ROUND_HALF_UP) == value
        or (k <= 1 and (k * 100).quantize(step, ROUND_HALF_UP) == value)
        for k in known
        if abs(k) <= 10**12
    )


async def check(
    c: Conn,
    model: Model,
    task: str,
    option: str | None,
    asked: dict[str, Any],
    summary: str,
    sources: list[Any],
) -> dict[str, Any]:
    """The result against what was asked, the figures of the summary against the core's
    answers, and the changes the agent's log lists against the history."""
    findings: list[str] = []
    figures = await model.ask("massing.met", asked)
    findings += figures["unmet"]
    wrong = wrong_figures(summary, [*sources, figures])
    findings += [f"The summary says {w}, which no answer of the core gives" for w in wrong]
    listed = {
        int(s)
        for r in await c.fetch(
            "SELECT sequences FROM app.agent_calls WHERE task_id = $1::uuid", task
        )
        for s in r["sequences"]
    }
    stored = {
        int(r["sequence"])
        for r in await c.fetch(
            "SELECT sequence FROM app.commands WHERE option_id = $1::uuid"
            " AND author_agent_run = $2::uuid",
            option,
            task,
        )
    }
    if listed != stored:
        findings.append("The agent's log and the history do not list the same changes")
    return {"passed": not findings, "findings": findings, "figures": figures}


def told(verdict: dict[str, Any], checked: dict[str, Any]) -> str:
    """The findings as the worker is told them, for its next attempt."""
    lines = [
        f"- {f['text']}: {json.dumps({k: v for k, v in f.items() if k != 'text'})}"
        for f in verdict["findings"]
    ]
    lines += [f"- {f}" for f in checked["findings"]]
    return "Your result was checked. Put this right, then finish again:\n" + "\n".join(lines)
