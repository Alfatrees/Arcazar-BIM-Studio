"""The history's own acts for a repair a person keeps (B0.9, `server.projects`): a saved state's
file put back, the rule results stored again, and a new option from the design as it was. No
entry and no saved-state row is ever changed: they are the source of truth (INV-03)."""

import hashlib
import json
import uuid
from typing import TYPE_CHECKING, Any

from api import library, register
from api.core import CoreError, Model
from api.db import Conn
from api.errors import ApiError
from api.history import rule_results
from api.history.changes import add_option
from api.history.store import saved_and_after
from api.rows import option_row
from api.storage import Storage, StorageError

if TYPE_CHECKING:
    from api.services import Services


def not_restored(sequence: int) -> ApiError:
    return ApiError(
        409,
        "server.projects.state_not_restored",
        f"The history does not give back the saved state at change {sequence}.",
    )


async def model_at(
    c: Conn,
    storage: Storage,
    project: str,
    option: str,
    sequence: int,
    damaged: int | None = None,
) -> Model:
    """The option as it was at a change, to read and never to write on: it holds no undo steps,
    which are the head's. `damaged`: the change of a saved state that is not to be read; the one
    before it is, and what follows is worked out again."""
    last = sequence
    whole = damaged is not None and damaged <= sequence
    if whole:
        last = await c.fetchval(
            "SELECT max(sequence) FROM app.snapshots WHERE option_id = $1::uuid AND sequence < $2",
            option,
            damaged,
        )
        if last is None:
            raise not_restored(sequence)
    _, state, entries = await saved_and_after(c, storage, option, last)
    state.pop("stacks", None)
    if whole:
        rows = await c.fetch(
            "SELECT entry FROM app.commands WHERE option_id = $1::uuid AND sequence > $2"
            " AND sequence <= $3 ORDER BY sequence",
            option,
            last,
            sequence,
        )
        entries = []
        for r in rows:
            entry = json.loads(r["entry"])
            entry.pop("stacks", None)
            entries.append(entry)
    model = await library.open_pinned(c, storage, project, option, state, entries)
    if model.opened["sequence"] != sequence:
        raise not_restored(sequence)
    return model


async def given_back(
    c: Conn, storage: Storage, project: str, option: str, sequence: int
) -> tuple[str, bytes]:
    """The path of the saved state at `sequence`, and its content as the history gives it, or
    `server.projects.state_not_restored` when that is not the content its name states."""
    path = await c.fetchval(
        "SELECT storage_path FROM app.snapshots WHERE option_id = $1::uuid AND sequence = $2",
        option,
        sequence,
    )
    if path is None:
        raise not_restored(sequence)
    try:
        model = await model_at(c, storage, project, option, sequence, damaged=sequence)
    except CoreError, StorageError:
        raise not_restored(sequence) from None
    state = dict(await model.save_state())
    # As `store_state` writes it: without the texts and the undo steps.
    state.pop("texts", None)
    state.pop("stacks", None)
    data = json.dumps(state, separators=(",", ":")).encode("utf-8")
    if f"-{hashlib.sha256(data).hexdigest()}.json" not in str(path):
        raise not_restored(sequence)
    return str(path), data


async def restore_state_file(
    c: Conn, storage: Storage, project: str, option: str, sequence: int
) -> dict[str, Any]:
    """Puts a damaged saved state's file back from the history. Returns the size and the
    fingerprint of what stood there, for the repair's record."""
    path, data = await given_back(c, storage, project, option, sequence)
    try:
        stood = await storage.get(path)
        replaced = {"size": len(stood), "sha256": hashlib.sha256(stood).hexdigest()}
    except StorageError:
        replaced = {"size": None, "sha256": None}
    await storage.restore(path, data)
    return replaced


async def store_results_again(
    c: Conn, storage: Storage, account: str, project: str, option: str, sequence: int
) -> None:
    """Computes the rule results at the option's present change and adds them as the newest."""
    model = await register.fresh(c, storage, project, option, sequence)
    problem = await rule_results.store(c, account, project, option, sequence, model)
    if problem is not None:
        raise ApiError(409, problem["code"], problem["message"])


def not_in_use() -> ApiError:
    return ApiError(
        409,
        "option_not_in_use",
        "This issue is about an option that the project no longer uses. Nothing was changed.",
    )


async def option_from(
    svc: Services, account: str, project: str, option: str, sequence: int, name: str
) -> dict[str, Any]:
    """A new option from the design as it was at `sequence`, or, when it does not open there, at
    the newest saved state before it that does. A person asked to see it, so it becomes the
    project's current one. The option itself is left as it is.

    Only the option in use can be left so: an old issue of an option left before, or a second
    press, would otherwise take the work of the person off the screen."""
    async with svc.models.lock(account, project), svc.db.tx(account, project) as c:
        row = await option_row(c, project, option, lock=True)
        in_use = await c.fetchval(
            "SELECT current_option FROM app.projects WHERE project_id = $1::uuid FOR NO KEY UPDATE",
            project,
        )
        if str(in_use) != str(row["option_id"]):
            raise not_in_use()
        states = await c.fetch(
            "SELECT sequence FROM app.snapshots WHERE option_id = $1::uuid AND sequence < $2"
            " ORDER BY sequence DESC",
            option,
            sequence,
        )
        for at in (sequence, *(int(r["sequence"]) for r in states)):
            try:
                async with c.savepoint():
                    model = await model_at(c, svc.storage, project, option, at)
                    made = await add_option(
                        c, svc, account, project, row, model, uuid.uuid4().hex, name
                    )
                    await c.execute(
                        "UPDATE app.projects SET current_option = $2::uuid"
                        " WHERE project_id = $1::uuid",
                        project,
                        made["option_id"],
                    )
                    return made
            except CoreError, StorageError, ApiError, ValueError:
                continue
    raise not_restored(sequence)
