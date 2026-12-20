"""The rule results stored after each change (B0.6 module G, `server.projects`; R17, R27).

After each stored change (apply, undo, redo) of an option with a rule sheet attached, the
server asks the core for the rule results and stores them with the core version and the sheet's
identifier and version, in the change's own transaction. Every change, not only those to the
sheet or the site: a block moved or added changes the compliance check. Only the core computes
them, on the server; no route takes a result from a browser (D-039).

When the core cannot compute them, the change is still stored, the result is stored as not
computed with the core's code, and the change's answer carries the problem. Two states of
ordinary work are stored as not computed without a problem: a sheet attached before the plot is
drawn, and, once an option has had results, no sheet attached (so its newest row never shows a
sheet that is gone). An option that never had a sheet stores nothing.
"""

import json
import logging

from api.core import CoreError, Model, engine_version
from api.db import Conn

log = logging.getLogger("api.rule_results")

NOT_COMPUTED = "server.projects.rules_not_computed"
NOT_STORED = "server.projects.rules_not_stored"
NO_SHEET = "core.rules.no_sheet"
# Ordinary states of work, not failures: shown by the panel, not as a problem.
QUIET = (NO_SHEET, "core.rules.plot_invalid")

# The core's version, read once (it cannot change while the server runs).
_engine: str | None = None


async def store(
    c: Conn, account: str, project: str, option: str, sequence: int, model: Model
) -> dict[str, str] | None:
    """Computes and stores the results after the change at `sequence`; returns the problem to
    show with the change, or none. Never raises: the change is kept whatever happens here."""
    global _engine
    try:
        if _engine is None:
            _engine = await engine_version()
        try:
            results = await model.rule_results()
            error_code = None
        except CoreError as error:
            results, error_code = None, error.module or error.code
        # Inside the savepoint, so a database fault here leaves the change's transaction whole.
        async with c.savepoint():
            if error_code == NO_SHEET and not await _had_results(c, option):
                return None
            await c.execute(
                "INSERT INTO app.project_rule_result (account_id, project_id, option_id,"
                " sequence, core_version, sheet_key, sheet_version, state, result, error_code)"
                " VALUES ($1::uuid, $2::uuid, $3::uuid, $4, $5, $6, $7, $8, $9::jsonb, $10)",
                account,
                project,
                option,
                sequence,
                _engine,
                # Not computed, the sheet is not known from the core's answer: none recorded.
                None if results is None else results["sheet"],
                None if results is None else results["version"],
                "computed" if results is not None else "not_computed",
                None if results is None else json.dumps(results),
                error_code,
            )
    except Exception as error:
        # Identifiers and the error's type only: a database message can quote content.
        log.error("rule results not stored: option %s (%s)", option, type(error).__name__)
        return {
            "code": NOT_STORED,
            "message": "The rule results could not be stored. Your change was saved.",
        }
    if error_code is not None and error_code not in QUIET:
        return {
            "code": NOT_COMPUTED,
            "message": f"The rule results could not be computed: {error_code}."
            " Your change was saved.",
        }
    return None


async def _had_results(c: Conn, option: str) -> bool:
    found = await c.fetchval(
        "SELECT EXISTS (SELECT 1 FROM app.project_rule_result WHERE option_id = $1::uuid)",
        option,
    )
    return bool(found)
