"""The server-side record of a person's approval (B0.13 module B, `server.approvals`; R16, R17,
D-079). An action that needs approval is carried out only on a record of the same account,
project, option and action, made by a person and not yet used, so no field in a request body
can approve it. The approval of a rebuild holds only for the state of the option it was given
for (B0.26): a change made since makes it stale; no time limit does. The record is marked used in the action's own transaction: if the action
fails, the record stays unused.
"""

import re
import uuid
from typing import Any

from api.db import Conn
from api.errors import ApiError

# The actions that need a person's approval: the rebuild of the elements table (B0.13), and the
# upgrade of a project's library versions, whose record names the preview it approves (B0.14,
# D-117 item 4).
REBUILD = "register.rebuild"
UPGRADE = "library.upgrade"

NOT_FOUND = "server.approvals.not_found"
NOT_FOUND_MESSAGE = "There is no approval for this action in this project"
USED = "server.approvals.used"
USED_MESSAGE = "This approval was already used"
STALE = "server.approvals.stale"
STALE_MESSAGE = "The project has changed since this was approved. Approve it again"


async def record(
    c: Conn,
    account: str,
    project: str,
    option: str,
    person: str,
    action: str,
    given_at: int,
    object_: str | None = None,
) -> str:
    """Records the signed-in person's approval of `action` on the option as it is at its change
    `given_at`, naming `object_` (the preview's fingerprint of an upgrade); returns its id."""
    approval = uuid.uuid4().hex
    await c.execute(
        "INSERT INTO app.approvals (approval_id, account_id, project_id, option_id, action,"
        " object, person, made_by, given_at) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5,"
        " $6, $7::uuid, 'person', $8)",
        approval,
        account,
        project,
        option,
        action,
        object_,
        person,
        given_at,
    )
    return approval


async def find(c: Conn, project: str, option: str, action: str, approval: str) -> dict[str, Any]:
    """The unused approval record of `action` on the option, with the object it names and when
    it was made; refused
    `not_found` for one missing or of another project, option or action, `used` for one already
    used. Marking it used is `use`, in the action's transaction."""
    if not re.fullmatch(r"[0-9a-f]{32}", approval):
        raise ApiError(404, NOT_FOUND, NOT_FOUND_MESSAGE)
    row = await c.fetchrow(
        "SELECT object, used_at, created_at FROM app.approvals WHERE approval_id = $1::uuid"
        " AND project_id = $2::uuid AND option_id = $3::uuid AND action = $4"
        " AND made_by = 'person'",
        approval,
        project,
        option,
        action,
    )
    if row is None:
        raise ApiError(404, NOT_FOUND, NOT_FOUND_MESSAGE)
    if row["used_at"] is not None:
        raise ApiError(409, USED, USED_MESSAGE)
    return {"object": row["object"], "created_at": row["created_at"]}


async def use(
    c: Conn, project: str, option: str, action: str, approval: str, now_at: int | None = None
) -> None:
    """Marks the approval used, in the caller's transaction, or refuses: `not_found` for a
    record that is missing or of another project, option or action, `used` for one already
    used, and with `now_at`, the last change of the option (its row locked by the caller), `stale`
    for one given at another. The account is the transaction's (row-level security)."""
    if not re.fullmatch(r"[0-9a-f]{32}", approval):
        raise ApiError(404, NOT_FOUND, NOT_FOUND_MESSAGE)
    match = (
        " WHERE approval_id = $1::uuid AND project_id = $2::uuid AND option_id = $3::uuid"
        " AND action = $4 AND made_by = 'person'"
    )
    taken = await c.fetchval(
        "UPDATE app.approvals SET used_at = now()" + match + " AND used_at IS NULL"
        " AND ($5::bigint IS NULL OR given_at = $5) RETURNING approval_id",
        approval,
        project,
        option,
        action,
        now_at,
    )
    if taken is not None:
        return
    found = await c.fetchrow(
        "SELECT used_at FROM app.approvals" + match, approval, project, option, action
    )
    if found is None:
        raise ApiError(404, NOT_FOUND, NOT_FOUND_MESSAGE)
    if found["used_at"] is not None:
        raise ApiError(409, USED, USED_MESSAGE)
    raise ApiError(409, STALE, STALE_MESSAGE)
