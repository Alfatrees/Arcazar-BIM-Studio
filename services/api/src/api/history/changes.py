"""A change of a project and a new option, as one act each: the lock of the open project, the
history, the elements' rows and the open model, together (B0.14 R20; D-093). The history routes
and the agents' tools (B0.7) both go through here, so a button and an agent do the same."""

import uuid
from collections.abc import Awaitable, Callable
from typing import TYPE_CHECKING, Any

from api import library, register
from api.core import CoreError, Model
from api.db import Conn
from api.errors import Invalid
from api.history.store import append, open_model, store_state
from api.rows import option_row

if TYPE_CHECKING:
    from api.services import Services


async def make_change(
    svc: Services,
    account: str,
    person: str,
    project: str,
    option: str | None,
    op: str,
    command: Any = None,
    also: Callable[[Conn, dict[str, Any]], Awaitable[None]] | None = None,
    **named: Any,
) -> dict[str, Any]:
    """`also` writes what belongs with the change, in the change's own transaction."""
    # One session and one lock per open project (B0.14 R20): held from reading the head to
    # putting the session back after commit.
    async with svc.models.lock(account, project):
        async with svc.db.tx(account, project) as c:
            answer, model = await append(
                c, svc.storage, svc.models, account, project, option, person, op, command, **named
            )
            # The rows of the change, in the same transaction (D-093 item 2, module C3).
            await register.write(c, svc.settings, account, answer["option"], answer, model)
            if also is not None:
                await also(c, answer)
        svc.models.put((account, project, answer["option"]), model, answer["sequence"])
    answer.pop("rows")
    answer.pop("removed")
    return answer


async def make_option(
    svc: Services,
    account: str,
    project: str,
    from_option: str | None,
    name: str,
    new: str | None = None,
    head: int | None = None,
    also: Callable[[Conn], Awaitable[None]] | None = None,
) -> dict[str, Any] | None:
    """A new option from the present state of `from_option`, or of the current one; its row.
    Its identity is `new` when given. With `head`, only from that state: none is made, and
    nothing is given back, when the option has moved on. `also` writes in the same transaction,
    and an error in it leaves no option."""
    new = new or uuid.uuid4().hex
    async with svc.models.lock(account, project):
        async with svc.db.tx(account, project) as c:
            row = await option_row(c, project, from_option, lock=True)
            at = row["last_sequence"]
            if head is not None and at != head:
                return None
            key = (account, project, row["option_id"])
            model = svc.models.get(key, at)
            if model is None:
                model, at = await open_model(c, svc.storage, account, project, row["option_id"], at)
            # The core notes the new option in the model it is made from: put back only once the
            # option is stored, as `append` does (B0.26).
            svc.models.drop(key)
            made = await add_option(c, svc, account, project, row, model, new, name)
            if also is not None:
                await also(c)
        svc.models.put(key, model, at)
    return made


async def add_option(
    c: Conn,
    svc: Services,
    account: str,
    project: str,
    row: dict[str, Any],
    model: Model,
    new: str,
    name: str,
) -> dict[str, Any]:
    """The new option `new` from `model`, which is the option of `row` as it stands or stood."""
    try:
        made = await model.branch(new, name)
    except CoreError as error:
        raise Invalid(error.code, error.message) from None
    record = made["option"]
    await c.execute(
        "INSERT INTO app.options (account_id, project_id, option_id, name, parent_option,"
        " branched_at) VALUES ($1::uuid, $2::uuid, $3::uuid, $4, $5::uuid, $6)",
        account,
        project,
        new,
        record["name"],
        row["option_id"],
        record["branched_at"],
    )
    opened = await library.open_pinned(c, svc.storage, project, new, made["saved_state"])
    await store_state(c, svc.storage, account, project, new, 0, opened, made["saved_state"])
    await register.write_all(c, svc.settings, account, new, opened)
    return await option_row(c, project, new, lock=False)
