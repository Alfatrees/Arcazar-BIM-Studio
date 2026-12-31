"""The two checkers, in code (B0.7; R7, R31): the rule verifier reads the core's rule results,
and the quality checker compares the result with the request, the core and the history. Neither
asks a model anything, and neither works a figure out: the core does."""

import json
import re
from typing import Any

from api.agents.figures import not_covered, written_out, wrong_figures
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
NO_FRONT = "core.rules.front_needed"
NO_REAR = "core.rules.rear_needed"


def _clause(trace: dict[str, Any]) -> str | None:
    used = trace.get("used") or []
    return used[0]["clause"] if used else None


# What the rules say of a programme read from a brief: nothing, for nothing is drawn (B0.15 R23).
NO_RULES: dict[str, Any] = {
    "passed": True,
    "findings": [],
    "unchecked": [],
    "notes": [],
    "odd": [],
    "unverified": False,
}

# The result of a design that no check has read.
UNCHECKED: dict[str, Any] = {
    "passed": False,
    "findings": [],
    "unchecked": ["The design has not been checked."],
    "notes": [],
    "odd": [],
    "unverified": False,
    "figures": None,
}


async def verify(model: Model) -> dict[str, Any]:
    """The rules the model breaks, each with its clause, limit and value, and those that could
    not be checked. `passed` only when none is broken and every one could be checked. A note says
    something a person should know that fails no design (B0.22). What is odd fails none either,
    and a person is asked about it before they keep the design."""
    seen = await model.ask("massing.look")
    said = {(b["rule"], b["element"]): b for b in seen["broken"]}
    try:
        results = await model.rule_results()
    except CoreError as error:
        return {
            "passed": False,
            "findings": [] if error.module in NOT_YET else [{"text": error.message}],
            "unchecked": [error.message],
            "notes": [],
            "odd": seen["odd"],
            "unverified": False,
        }
    check, envelope = results["check"], results["envelope"]
    findings: list[dict[str, Any]] = []
    unchecked: list[str] = []
    traces = []
    notes: list[str] = []
    permission = check["permission"]
    traces.append(permission["trace"])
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
    elif permission["outcome"] == "not_known":
        notes.append(results["permission"])
    for name, label in RULES.items():
        rule = check[name]
        traces.append(rule["trace"])
        if rule["outcome"] == "fail":
            findings.append(
                {
                    "rule": name,
                    "clause": said[(name, None)]["clause"],
                    "limit": said[(name, None)]["limit"],
                    "value": rule["used"],
                    # The coverage "after setbacks" is broken by an element outside them.
                    "text": f"{label}: an element stands outside the setbacks"
                    if name == "coverage"
                    and rule["limit"] is not None
                    and rule["used"] <= rule["limit"]
                    else f"{label} is over the limit",
                    "reason": said[(name, None)]["text"],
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
                    "reason": said[("envelope", element)]["text"],
                }
            )
    for over in (b for b in seen["broken"] if b["rule"] == "storeys"):
        findings.append(
            {
                "rule": "storeys",
                "element": over["element"],
                "clause": over["clause"],
                "limit": over["limit"],
                "value": next(
                    s["floors"] for s in results["storeys"] if s["object"] == over["element"]
                ),
                "text": "An element has more floors than the bye-law allows",
                "reason": over["text"],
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
    conditions = dict.fromkeys(
        f"{u['condition']} (clause {u['clause']})" for u in used if u.get("condition")
    )
    notes += [f"On a condition: {s}" for s in conditions]
    return {
        "passed": not findings and not unchecked,
        "findings": findings,
        "unchecked": unchecked,
        "notes": notes,
        "odd": seen["odd"],
        "shares": {
            "coverage": seen["coverage_share"],
            "floor_area_ratio": seen["floor_area_ratio"],
        },
        "used": {name: check[name]["used"] for name in RULES},
        # Each limit beside what is used, as the core gives them (B0.23 R15).
        "limits": {
            name: {
                "used": check[name]["used"],
                "limit": check[name].get("base" if name == "far" else "limit"),
                "outcome": check[name]["outcome"],
                # The same as people say it, a number (D-207); both are the core's.
                **(
                    {
                        "ratio": check["far"].get("used_ratio"),
                        "base_ratio": check["far"].get("base_ratio"),
                    }
                    if name == "far"
                    else {}
                ),
            }
            for name in RULES
        },
        "unverified": any(t["unverified"] for t in traces),
        # A figure used rests on a person's answer (B0.27 R13).
        "by_answer": any(u.get("by_answer") for t in traces for u in t["used"]),
        "sheet": results["sheet"],
        "sheet_version": results["version"],
    }


# What only an authority can say of a design (B0.9 R33): no agent's words say it. A list of words
# is never complete; the agents' rules ask for the same in plain words.
_VERDICT = re.compile(
    r"\b(?:non-?)?compl(?:y|ies|ied|ying|iant|iance)\b"
    r"|\b(?:non-?)?conform(?:s|ed|ing|ant|ance|ity)?\b"
    r"|\b(?:is|are|was|were|been|now|stands)\s+approved\b|\bapproved\s+for\b",
    re.IGNORECASE,
)
NO_VERDICT = "The summary judges the design as only the authority can"


# Words that say something was made or is in order. Where nobody was given work, they are false.
# A list of words is never complete: the headline above them, "No option was made", is the server's.
_MADE = (
    r"(?:made|designed|created|placed|built|changed|moved|copied|put|added|removed|corrected"
    r"|drew|drawn|finished|completed|complete|prepared|done|ready)"
)
_SOON = r"(?:(?:now|all|already|just|successfully) )*"
_WORK = re.compile(
    rf"\b(?:i|we|agents?|workers?)(?:'ve| have| has)? {_SOON}{_MADE}\b"
    rf"|\b(?:is|are|was|were|has been|have been) {_SOON}{_MADE}\b"
    r"|\b(?:is|are) (?:kept|met)\b|\bnow stands?\b"
    r"|\b(?:keeps?|meets?|passes|satisf(?:y|ies)) (?:every|each|all|the)\b",
    re.IGNORECASE,
)
# What takes the claim back stands right before its verb, or right after it.
_NONE_BEFORE = re.compile(r"\b(?:no|nothing|none|nobody|not|never)(?: \w+){0,2} $", re.IGNORECASE)
_NONE_AFTER = re.compile(
    r" (?:no|nothing|none|\w+ing)\b|[^.;]* by (?:a|another|the) person\b|[^.;]* only (?:when|if)\b",
    re.IGNORECASE,
)


def claims_work(explanation: str) -> bool:
    return any(
        not _NONE_BEFORE.search(explanation[: m.start()])
        and not _NONE_AFTER.match(explanation[m.end() :])
        for m in _WORK.finditer(explanation)
    )


def without_verdict(arguments: Any) -> Any:
    """A call's arguments as a person reads them in the log. The record itself stays whole."""
    if isinstance(arguments, dict):
        return {k: without_verdict(v) for k, v in arguments.items()}
    if isinstance(arguments, list):
        return [without_verdict(v) for v in arguments]
    if isinstance(arguments, str) and _VERDICT.search(arguments):
        return f"Not shown. {NO_VERDICT}."
    return arguments


def verdict_in_a_name(arguments: Any, known: frozenset[str] = frozenset()) -> str | None:
    """The word of a verdict in a title, a name, a purpose or a value an agent gives: people read
    those everywhere. `known`: names that are there already."""
    if isinstance(arguments, list):
        return next((w for v in arguments if (w := verdict_in_a_name(v, known))), None)
    if not isinstance(arguments, dict):
        return None
    for key, value in arguments.items():
        if key in ("title", "name", "purpose", "value") and isinstance(value, str):
            found = _VERDICT.search(value)
            if found and value not in known:
                return found.group()
        elif inner := verdict_in_a_name(value, known):
            return inner
    return None


def only_silenced(checked: dict[str, Any]) -> bool:
    """Whether the words were a verdict. That is held against the words, which are not shown,
    and not against the design: `checked` loses the finding."""
    kept = [f for f in checked["findings"] if not f.startswith(NO_VERDICT)]
    silenced = len(kept) < len(checked["findings"])
    checked["findings"], checked["passed"] = kept, not kept
    return silenced


async def words(
    model: Model, summary: str, sources: list[Any], answers: dict[str, Any], request: str = ""
) -> tuple[str | None, list[str]]:
    """The summary with its figures written out by the core, and what is false in it. Words with
    a figure nobody can vouch for are never shown (R7): then there is no summary."""
    said, missing = await written_out(model, summary, answers)
    faults = [f"The summary points to {m}, which no answer holds" for m in missing]
    faults += [
        f"The summary says {w}, which no answer of the core gives"
        for w in wrong_figures(summary, sources, answers, request)
    ]
    # Also in what it quotes.
    if found := _VERDICT.search(summary) or _VERDICT.search(said):
        faults.append(f'{NO_VERDICT}. Leave out "{found.group()}"')
    return (None if faults else said), faults


async def check(
    c: Conn,
    model: Model,
    task: str,
    option: str | None,
    asked: dict[str, Any],
) -> dict[str, Any]:
    """The result against what was asked, and the changes the agent's log lists against the
    history."""
    findings: list[str] = []
    figures = await model.ask("massing.met", asked)
    findings += figures["unmet"]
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


__all__ = ["check", "not_covered", "told", "verify", "words", "wrong_figures"]
