"""The rule results stored after each change (B0.6 module G, `server.projects`; R17, R27).

After a change of an option with a rule sheet attached, the server asks the core for the rule
results and stores them with the core version and the sheet's identifier and version, in the
change's own transaction. Only the core computes them, on the server; no route takes a result
from a browser (D-039). A change with no sheet attached stores nothing.

When the core cannot compute them, the change is still stored, the result is stored as not
computed with the core's code, and the change's answer carries the problem.
"""

import json
import logging

from api.core import CoreError, Model, engine_version
from api.db import Conn, DatabaseError

log = logging.getLogger("api.rule_results")

NOT_COMPUTED = "server.projects.rules_not_computed"
NOT_STORED = "server.projects.rules_not_stored"
# The core's answer for an option with no sheet attached: nothing to compute or store.
NO_SHEET = "core.rules.no_sheet"


async def store(
    c: Conn, account: str, project: str, option: str, sequence: int, model: Model
) -> dict[str, str] | None:
    """Computes and stores the results after the change at `sequence`; returns the problem to
    show with the change, or none. Never raises: the change is kept whatever happens here."""
    try:
        results = await model.rule_results()
        error_code = None
    except CoreError as error:
        if error.module == NO_SHEET:
            return None
        results, error_code = None, error.module or error.code
    # Not computed, the sheet is not known from the core's answer, and none is recorded.
    sheet = None if results is None else (results["sheet"], results["version"])
    try:
        async with c.savepoint():
            await c.execute(
                "INSERT INTO app.project_rule_result (account_id, project_id, option_id,"
                " sequence, core_version, sheet_key, sheet_version, state, result, error_code)"
                " VALUES ($1::uuid, $2::uuid, $3::uuid, $4, $5, $6, $7, $8, $9::jsonb, $10)",
                account,
                project,
                option,
                sequence,
                await engine_version(),
                None if sheet is None else sheet[0],
                None if sheet is None else sheet[1],
                "computed" if results is not None else "not_computed",
                None if results is None else json.dumps(results),
                error_code,
            )
    except DatabaseError as error:
        # Identifiers and the error's type only: a database message can quote content.
        log.error("rule results not stored: option %s (%s)", option, type(error).__name__)
        return {
            "code": NOT_STORED,
            "message": "The rule results could not be stored. Your change was saved.",
        }
    if error_code is not None:
        return {
            "code": NOT_COMPUTED,
            "message": f"The rule results could not be computed: {error_code}."
            " Your change was saved.",
        }
    return None
