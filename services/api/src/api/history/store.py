"""The history store: every change goes through the core first, and is stored only if the core
accepted it, with the core's own sequence (R4, R5).

Sequences stay gapless with two servers at once because an append locks its option's row
(`SELECT … FOR UPDATE`) for the whole transaction: the second waits, then sees the first's
sequence, finds its own model behind, and rebuilds it from the database before applying.
"""

import hashlib
import json
import time
from typing import Any

from api import library
from api.core import CoreError, Model, entry_text
from api.core_api import Entry
from api.db import Conn
from api.errors import ApiError, Invalid, NotFound
from api.history.cache import ModelCache
from api.storage import Storage, project_path


def now_ms() -> int:
    return int(time.time() * 1000)


async def store_entry(
    c: Conn, account: str, project: str, entry: Entry, client: str | None = None
) -> None:
    """Stores one entry as the core returned it, with the browser's client id beside it."""
    command: Any = entry.get("command") or {}
    author: Any = entry["author"]
    await c.execute(
        "INSERT INTO app.commands (account_id, project_id, option_id, sequence, author_person,"
        " author_agent_run, kind, command, format_version, arguments, entry, time_ms, client_id)"
        " VALUES ($1::uuid, $2::uuid, $3::uuid, $4, $5::uuid, $6::uuid, $7, $8, $9, $10::jsonb,"
        " $11, $12, $13)",
        account,
        project,
        entry["option"],
        entry["sequence"],
        author["person"],
        author.get("agent_run"),
        entry["kind"],
        command.get("name"),
        command.get("version"),
        json.dumps(command["args"]) if "args" in command else None,
        entry_text(entry),
        entry["time"],
        client,
    )


async def store_state(
    c: Conn,
    storage: Storage,
    account: str,
    project: str,
    option: str,
    sequence: int,
    model: Model,
    saved_state: Any = None,
) -> None:
    """Stores a saved state (the model's present one unless given) at `sequence`.

    The file is named by its content, `<sequence>-<sha256>.json` (R19, D-122 item 1): a save
    whose transaction failed after its file was stored leaves that file unused, and the save
    repeated with a different state is stored under its own name, so a save never jams. A
    stored file and a stored record are never changed."""
    state = await model.save_state() if saved_state is None else saved_state
    data = json.dumps(state, separators=(",", ":")).encode("utf-8")
    name = f"{sequence}-{hashlib.sha256(data).hexdigest()}.json"
    path = project_path(account, project, "snapshots", option, name)
    await storage.put(path, data)
    await c.execute(
        "INSERT INTO app.snapshots (account_id, project_id, option_id, sequence, storage_path,"
        " state_hash) VALUES ($1::uuid, $2::uuid, $3::uuid, $4, $5, $6)",
        account,
        project,
        option,
        sequence,
        path,
        await model.state_hash(),
    )


async def saved_and_after(
    c: Conn, storage: Storage, option: str, last: int
) -> tuple[int, Any, list[Entry]]:
    """The latest saved state at or before `last`, its sequence, and the entries after it."""
    snap = await c.fetchrow(
        "SELECT sequence, storage_path FROM app.snapshots WHERE option_id = $1::uuid"
        " AND sequence <= $2 ORDER BY sequence DESC LIMIT 1",
        option,
        last,
    )
    if snap is None:
        raise ApiError(500, "history_damaged", "This option has no saved state to open from.")
    state = json.loads(await storage.get(snap["storage_path"]))
    rows = await c.fetch(
        "SELECT entry FROM app.commands WHERE option_id = $1::uuid AND sequence > $2"
        " AND sequence <= $3 ORDER BY sequence",
        option,
        snap["sequence"],
        last,
    )
    return snap["sequence"], state, [json.loads(r["entry"]) for r in rows]


async def open_model(
    c: Conn, storage: Storage, account: str, project: str, option: str, last: int
) -> tuple[Model, int]:
    """Opens an option from the database. `upgrade` entries the core returns are appended."""
    _, state, entries = await saved_and_after(c, storage, option, last)
    model = await library.open_pinned(c, storage, project, option, state, entries)
    upgrades = model.opened["upgrades"]
    for entry in upgrades:
        await store_entry(c, account, project, entry)
    sequence = model.opened["sequence"]
    if upgrades:
        await c.execute(
            "UPDATE app.options SET last_sequence = $2 WHERE option_id = $1::uuid",
            option,
            sequence,
        )
    return model, sequence


async def option_row(c: Conn, project: str, option: str | None, lock: bool) -> dict[str, Any]:
    """The option asked for, or the project's current one. Not found when not in the project."""
    if option is None:
        option = await c.fetchval(
            "SELECT current_option FROM app.projects WHERE project_id = $1::uuid", project
        )
        if option is None:
            raise NotFound()
    row = await c.fetchrow(
        "SELECT option_id, name, parent_option, branched_at, last_sequence FROM app.options"
        " WHERE project_id = $1::uuid AND option_id = $2::uuid" + (" FOR UPDATE" if lock else ""),
        project,
        option,
    )
    if row is None:
        raise NotFound("option")
    return row


async def append(
    c: Conn,
    storage: Storage,
    models: ModelCache,
    account: str,
    project: str,
    option: str | None,
    person: str,
    op: str,
    command: Any = None,
    *,
    client: str | None = None,
    target: int | None = None,
    target_client: str | None = None,
    approved_upgrade: bool = False,
) -> tuple[dict[str, Any], Model]:
    """Validates one change in the core and appends its entry: `op` is `apply`, `undo` or
    `redo`. The core's refusal is answered with its own code and message, and nothing is
    stored.

    `client` is the browser's id of the change: a second change with the same id is refused
    as `already_stored` (B0.5 review, finding 2). An undo or a redo may name the command entry
    it means, by sequence (`target`) or by that command's client id (`target_client`); it is
    applied only if that entry is the one it would act on now, otherwise refused as
    `undo_conflict` or `redo_conflict` (findings 3 and 10). The option's row is locked first,
    so both checks hold until the entry is stored.

    The command `project.upgrade_catalogue` is refused here, `server.library.
    upgrade_not_approved`, unless `approved_upgrade` says the caller is the approved upgrade,
    which checked the approval and its preview in this transaction (B0.14 R32)."""
    if op == "apply" and library.is_upgrade(command) and not approved_upgrade:
        raise library.not_approved()
    row = await option_row(c, project, option, lock=True)
    option_id = row["option_id"]
    if client is not None and await c.fetchval(
        "SELECT count(*) FROM app.commands WHERE option_id = $1::uuid AND client_id = $2",
        option_id,
        client,
    ):
        raise ApiError(409, "already_stored", "This change is already stored.")
    named = op in ("undo", "redo") and (target is not None or target_client is not None)
    if op in ("undo", "redo") and target_client is not None:
        target = await c.fetchval(
            "SELECT sequence FROM app.commands WHERE option_id = $1::uuid AND client_id = $2"
            " AND kind = 'command'",
            option_id,
            target_client,
        )
        if target is None:
            raise _conflict(op)
    key = (account, project, option_id)
    model = models.get(key, row["last_sequence"])
    if model is None:
        model, _ = await open_model(c, storage, account, project, option_id, row["last_sequence"])
    if named and (await model.steps())[op] != target:
        raise _conflict(op)
    models.drop(key)  # put back only once the change is stored
    try:
        answer = (
            await model.apply(command, person, now_ms())
            if op == "apply"
            else await model.step(op, person, now_ms())
        )
    except CoreError as error:
        raise Invalid(error.code, error.message, error.module) from None
    entry = answer["entry"]
    await store_entry(c, account, project, entry, client)
    await c.execute(
        "UPDATE app.options SET last_sequence = $2 WHERE option_id = $1::uuid",
        option_id,
        entry["sequence"],
    )
    if answer["save_state_due"]:
        await store_state(c, storage, account, project, option_id, entry["sequence"], model)
    return {
        "sequence": entry["sequence"],
        "option": option_id,
        "entry": entry,
        "changed": answer["changed"],
        "recomputed": answer["recomputed"],
        # The register's rows (D-091): written by the route, not sent back.
        "rows": answer["rows"],
        "removed": answer["removed"],
        "state_hash": await model.state_hash(),
        **({} if client is None else {"client": client}),
    }, model


def _conflict(op: str) -> ApiError:
    """The model changed before this undo or redo arrived: it would act on another entry."""
    done = "undone" if op == "undo" else "redone"
    return ApiError(
        409,
        f"{op}_conflict",
        f"The model changed before this {op} arrived: it would no longer {op} the change you"
        f" saw. Nothing was {done}.",
    )
