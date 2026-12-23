"""Runs checks over a look: each by itself, within its time, so that one that fails or never
ends stops no other (R22)."""

import asyncio
import logging
from dataclasses import dataclass, field, replace
from typing import Any

from api.audit.look import Look
from api.audit.registry import (
    CORE,
    FAILED,
    GAPLESS,
    OUR_REPAIR,
    Check,
    Finding,
    NotRun,
    every,
)
from api.core import CoreError

log = logging.getLogger("api.audit")


@dataclass
class Result:
    check: Check
    state: str  # done, not run, failed
    findings: list[Finding] = field(default_factory=list)
    why: str = ""


def _failed(check: Check, why: str) -> Result:
    return Result(check, "failed", [], why)


async def _guarded(look: Look, check: Check) -> Result:
    assert check.run is not None
    try:
        # Its own savepoint: a fault of the database in one check spoils no other.
        async with look.c.savepoint():
            found = await asyncio.wait_for(check.run(look), look.settings.audit_check_seconds)
        return Result(check, "done", found)
    except NotRun as why:
        return Result(check, "not run", why=str(why))
    except TimeoutError:
        return _failed(check, "it did not finish in its time")
    except Exception as error:
        # The type only: a fault's words may hold what a person wrote.
        log.error(
            "check failed check=%s project=%s %s", check.id, look.project, type(error).__name__
        )
        return _failed(check, f"it stopped with {type(error).__name__}")


async def core_answer(look: Look) -> dict[str, Any]:
    """The core's audit, in its time, and in a savepoint: a statement cut off ends nothing else."""
    async with look.c.savepoint():
        return await asyncio.wait_for(look.core(), look.settings.audit_check_seconds)


# Why a check of the core did not run, when it is not another check it waits for.
_WHY = {
    "whole": "only an audit of everything holds it against the history",
    "another_version": "it was saved by another version of the application",
}


async def _core(look: Look) -> list[Result]:
    try:
        answer = await core_answer(look)
    except TimeoutError:
        return [_failed(c, "it did not finish in its time") for c in CORE[:1]]
    except Exception as error:
        said = error.message if isinstance(error, CoreError) else type(error).__name__
        log.error("the core's audit failed project=%s %s", look.project, type(error).__name__)
        return [_failed(CORE[0], said)]
    by_id = {c.id: c for c in CORE}
    out = []
    for r in answer["checks"]:
        check = by_id[r["check"]]
        if r["state"] == "failed":
            out.append(_failed(check, r["error"]["message"]))
        elif r["state"] == "not_run":
            out.append(
                Result(
                    check, "not run", why=_WHY.get(r["waits_for"], f"waits for {r['waits_for']}")
                )
            )
        else:
            out.append(Result(check, "done", [_finding(f, answer, check) for f in r["findings"]]))
    return out


def _finding(f: dict[str, Any], answer: dict[str, Any], check: Check) -> Finding:
    made = Finding(
        f["place"],
        f["expected"],
        f["found"],
        name=f["name"],
        since=f["since"],
        needs=f["needs"],
        command=f["command"],
        partly=f["partly"],
    )
    if f["since"] and (check.id == GAPLESS or (f["needs"] and not answer["opens"])):
        # The design does not open, or only by leaving a change out: it did, one change earlier.
        made = replace(made, earlier=int(f["since"]) - 1)
    return made


async def option_checks(look: Look, only: set[str] | None = None) -> list[Result]:
    """The checks of one option, in their order; `only` those named."""
    ours = only is not None and not only & {c.id for c in CORE}
    results = [] if ours else await _core(look)
    for check in every():
        if check.run is None or not check.of_option or (only is not None and check.id not in only):
            continue
        if check.outside and not look.whole:
            continue
        results.append(await _guarded(look, check))
    return results if only is None else [r for r in results if r.check.id in only]


async def project_checks(look: Look, only: set[str] | None = None) -> list[Result]:
    """The checks of what belongs to no option."""
    return [
        await _guarded(look, check)
        for check in every()
        if check.run is not None and not check.of_option and (only is None or check.id in only)
    ]


def failures(results: list[Result]) -> Result:
    """The checks that could not finish, as findings of `app.check_failed`."""
    return Result(
        FAILED,
        "done",
        [
            Finding(
                r.check.id,
                "A check that finishes",
                f"Check {r.check.id} could not finish: {r.why}. The other checks ran.",
                needs=OUR_REPAIR,
            )
            for r in results
            if r.state == "failed"
        ],
    )
