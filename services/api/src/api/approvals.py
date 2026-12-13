"""The server-side record of a person's approval (B0.13 module B, `server.approvals`; R16, R17,
D-079). An action that needs approval is carried out only on a record of the same account,
project, option and action, made by a person and not yet used, so no field in a request body
can approve it. The record is marked used in the action's own transaction: if the action
fails, the record stays unused.
"""

import re
import uuid

from api.db import Conn
from api.errors import ApiError

# The action that needs a person's approval. In B0.13 only the rebuild of the elements table.
REBUILD = "register.rebuild"

NOT_FOUND = "server.approvals.not_found"
NOT_FOUND_MESSAGE = "There is no approval for this action in this project"
USED = "server.approvals.used"
USED_MESSAGE = "This approval was already used"


async def record(c: Conn, account: str, project: str, option: str, person: str, action: str) -> str:
    """Records the signed-in person's approval of `action` on the option; returns its id."""
    approval = uuid.uuid4().hex
    await c.execute(
        "INSERT INTO app.approvals (approval_id, account_id, project_id, option_id, action,"
        " person, made_by) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5, $6::uuid, 'person')",
        approval,
        account,
        project,
        option,
        action,
        person,
    )
    return approval


async def use(c: Conn, project: str, option: str, action: str, approval: str) -> None:
    """Marks the approval used, in the caller's transaction, or refuses: `not_found` for a
    record that is missing or of another project, option or action, `used` for one already
    used. The account is the transaction's (row-level security)."""
    if not re.fullmatch(r"[0-9a-f]{32}", approval):
        raise ApiError(404, NOT_FOUND, NOT_FOUND_MESSAGE)
    match = (
        " WHERE approval_id = $1::uuid AND project_id = $2::uuid AND option_id = $3::uuid"
        " AND action = $4 AND made_by = 'person'"
    )
    taken = await c.fetchval(
        "UPDATE app.approvals SET used_at = now()" + match + " AND used_at IS NULL"
        " RETURNING approval_id",
        approval,
        project,
        option,
        action,
    )
    if taken is not None:
        return
    if await c.fetchval(
        "SELECT count(*) FROM app.approvals" + match, approval, project, option, action
    ):
        raise ApiError(409, USED, USED_MESSAGE)
    raise ApiError(404, NOT_FOUND, NOT_FOUND_MESSAGE)
