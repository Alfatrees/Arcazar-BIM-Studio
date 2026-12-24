"""The history store: every change goes through the core first, and is stored only if the core
accepted it, with the core's own sequence (R4, R5).

Sequences stay gapless with two servers at once because an append locks its option's row
(`SELECT … FOR UPDATE`) for the whole transaction: the second waits, then sees the first's
sequence, finds its own model behind, and rebuilds it from the database before applying.

B0.14 T12 (`server.projects`, the host duties of `core.authority`, R5, R6, R20, R37):
1. the insert asserts its predecessor: an entry at `sequence` is stored only while the option's
   head is `sequence - 1`, else `server.projects.predecessor_moved`, and the session is
   dropped and reloaded from the log;
2. the entry with its log fields (epoch, base, parameter hash, engine, design stage, change
   set), the texts it wrote (`app.texts`) and its effect on the undo steps
   (`app.undo_steps`) are written in the command's transaction, with the register's rows and
   any approval;
3. the only effect outside the database, a saved state's file, is safe to repeat: it is named
   by its content, so a change that fails after writing it leaves an unused file and nothing
   else (B0.13 V18, D-139). Saved states and entries are stored without texts and undo steps;
   opening hands them back to the core beside the saved state (`saved_and_after`).
"""

import hashlib
import json
import time
from typing import Any

from api import library
from api.core import CoreError, Model, entry_text, params_hash
from api.core_api import Entry
from api.db import Conn
from api.errors import ApiError, Invalid, NotFound
from api.history import rule_results
from api.history.cache import ModelCache
from api.storage import Damaged, Storage, project_path


def now_ms() -> int:
    return int(time.time() * 1000)


# The keys the core adds to an entry it hands out, until the host keeps them apart (B0.14 T9's
# bridge): the texts its command wrote and its effect on the undo steps.
_BESIDE = ("texts", "stacks")


async def store_entry(
    c: Conn, account: str, project: str, entry: Entry, client: str | None = None
) -> None:
    """Stores one entry as the core returned it, without the texts and the undo steps it
    carries (each kept in its own table), with its log fields in their columns and the
    browser's client id beside it. Asserts nothing: `insert_entry` asserts the predecessor."""
    plain: Any = {k: v for k, v in entry.items() if k not in _BESIDE}
    command: Any = plain.get("command") or {}
    author: Any = plain["author"]
    base: Any = plain.get("base") or {}
    await c.execute(
        "INSERT INTO app.commands (account_id, project_id, option_id, sequence, author_person,"
        " author_agent_run, kind, command, format_version, arguments, entry, time_ms, client_id,"
        " epoch, base_epoch, base_sequence, params_hash, engine, design_stage, change)"
        " VALUES ($1::uuid, $2::uuid, $3::uuid, $4, $5::uuid, $6::uuid, $7, $8, $9, $10::jsonb,"
        " $11, $12, $13, $14, $15, $16, $17, $18, $19, $20::jsonb)",
        account,
        project,
        plain["option"],
        plain["sequence"],
        author["person"],
        author.get("agent_run"),
        plain["kind"],
        command.get("name"),
        command.get("version"),
        json.dumps(command["args"]) if "args" in command else None,
        entry_text(plain),
        plain["time"],
        client,
        plain["epoch"],
        base.get("epoch"),
        base.get("sequence"),
        plain["params_hash"],
        plain["engine"],
        plain["design_stage"],
        None if plain.get("change") is None else json.dumps(plain["change"]),
    )


def predecessor_moved() -> ApiError:
    return ApiError(
        409,
        "server.projects.predecessor_moved",
        "Another change was saved first. The project is reloading",
    )


async def insert_entry(
    c: Conn, account: str, project: str, entry: Entry, client: str | None = None
) -> None:
    """Stores one entry only on the predecessor its session read (host duty 1): the option's
    head moves from `sequence - 1` to `sequence` in the same statement that checks it, so of
    two writers on one predecessor exactly one succeeds; the other gets
    `server.projects.predecessor_moved` and its transaction stores nothing."""
    sequence = entry["sequence"]
    moved = await c.fetchval(
        "UPDATE app.options SET last_sequence = $2 WHERE option_id = $1::uuid"
        " AND last_sequence = $3 RETURNING last_sequence",
        entry["option"],
        sequence,
        sequence - 1,
    )
    if moved is None:
        raise predecessor_moved()
    await store_entry(c, account, project, entry, client)


async def keep_texts(c: Conn, account: str, project: str, texts: Any, once: bool = False) -> None:
    """Stores the texts a change wrote, `{"texts": {id: {version: text}}}`, each written once.
    With `once`, a text already stored is left as it is (the texts a saved state carries,
    stored before with their entries)."""
    rows = [
        (text_id, int(version), text)
        for text_id, versions in ((texts or {}).get("texts") or {}).items()
        for version, text in versions.items()
    ]
    if not rows:
        return
    # One statement for all of them (review of T12, m8).
    await c.execute(
        "INSERT INTO app.texts (account_id, project_id, text_id, version, text)"
        " SELECT $1::uuid, $2::uuid, t.id, t.v, t.x"
        " FROM unnest($3::text[], $4::bigint[], $5::text[]) AS t(id, v, x)"
        + (" ON CONFLICT DO NOTHING" if once else ""),
        account,
        project,
        [r[0] for r in rows],
        [r[1] for r in rows],
        [r[2] for r in rows],
    )


async def keep_undo(c: Conn, account: str, project: str, option: str, effect: Any) -> None:
    """Takes one change's effect on the option's undo steps into `app.undo_steps`, as the core
    takes it into its stacks (`Stacks::absorb`): a push takes the place above the top; past
    500 undo steps the lowest go; a pop removes the top places, whose numbers the next push
    takes again. Rows are never renumbered, so no key collides (review of 0008); their order
    is the order of the places."""

    async def top(stack: str) -> int:
        found = await c.fetchval(
            "SELECT max(position) FROM app.undo_steps WHERE option_id = $1::uuid AND stack = $2",
            option,
            stack,
        )
        return int(found or 0)

    async def drop_top(stack: str, count: int) -> None:
        await c.execute(
            "DELETE FROM app.undo_steps WHERE option_id = $1::uuid AND stack = $2 AND position IN"
            " (SELECT position FROM app.undo_steps WHERE option_id = $1::uuid AND stack = $2"
            " ORDER BY position DESC LIMIT $3)",
            option,
            stack,
            count,
        )

    for op in (effect or {}).get("ops") or []:
        kind = op["op"]
        if kind in ("push_undo", "push_redo"):
            stack = "undo" if kind == "push_undo" else "redo"
            step = op["step"]
            await c.execute(
                "INSERT INTO app.undo_steps (account_id, project_id, option_id, actor, stack,"
                " position, step) VALUES ($1::uuid, $2::uuid, $3::uuid, $4, $5, $6, $7::jsonb)",
                account,
                project,
                option,
                step["actor"],
                stack,
                await top(stack) + 1,
                json.dumps(step),
            )
            if stack == "undo":
                await c.execute(
                    "DELETE FROM app.undo_steps WHERE option_id = $1::uuid AND stack = 'undo'"
                    " AND position NOT IN (SELECT position FROM app.undo_steps"
                    " WHERE option_id = $1::uuid AND stack = 'undo'"
                    " ORDER BY position DESC LIMIT $2)",
                    option,
                    UNDO_LIMIT,
                )
        elif kind in ("pop_undo", "pop_redo"):
            await drop_top("undo" if kind == "pop_undo" else "redo", int(op["count"]))
        elif kind == "clear_redo":
            await c.execute(
                "DELETE FROM app.undo_steps WHERE option_id = $1::uuid AND stack = 'redo'",
                option,
            )
        else:
            raise ApiError(500, "history_damaged", f"The core sent an unknown undo step {kind}.")


# The most undo steps kept per option, as the core keeps them (`UNDO_LIMIT`, section 6.3 rule 5).
UNDO_LIMIT = 500


async def texts_of(c: Conn, project: str) -> dict[str, Any]:
    """Every text of the project, as the core reads them."""
    rows = await c.fetch(
        "SELECT text_id, version, text FROM app.texts WHERE project_id = $1::uuid"
        " ORDER BY text_id, version",
        project,
    )
    found: dict[str, dict[str, str]] = {}
    for r in rows:
        found.setdefault(r["text_id"], {})[str(r["version"])] = r["text"]
    return {"texts": found}


async def stacks_of(c: Conn, option: str) -> dict[str, list[Any]]:
    """The option's undo and redo steps, oldest first, as the core reads them."""
    rows = await c.fetch(
        "SELECT stack, step FROM app.undo_steps WHERE option_id = $1::uuid ORDER BY position",
        option,
    )
    found: dict[str, list[Any]] = {"undo": [], "redo": []}
    for r in rows:
        found[r["stack"]].append(json.loads(r["step"]))
    return found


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
    """Stores a saved state (the model's present one unless given) at `sequence`, without the
    texts and undo steps the core hands out with it (B0.14 R10, R14): its texts are kept in
    `app.texts` if not already there, and the undo steps stay in `app.undo_steps`.

    The file is named by its content, `<sequence>-<sha256>.json` (R19, D-122 item 1): a save
    whose transaction failed after its file was stored leaves that file unused, and the save
    repeated with a different state is stored under its own name, so a save never jams. A
    stored file and a stored record are never changed."""
    state = dict(await model.save_state() if saved_state is None else saved_state)
    texts = state.pop("texts", None)
    state.pop("stacks", None)
    await keep_texts(c, account, project, texts, once=True)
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
    """The latest saved state at or before `last`, its sequence, and the entries after it.

    `last` must be the option's head: the undo steps handed back with the saved state are the
    head's (every caller passes the option's `last_sequence`; review of T12, m2)."""
    snap = await c.fetchrow(
        "SELECT sequence, storage_path FROM app.snapshots WHERE option_id = $1::uuid"
        " AND sequence <= $2 ORDER BY sequence DESC LIMIT 1",
        option,
        last,
    )
    if snap is None:
        raise ApiError(500, "history_damaged", "This option has no saved state to open from.")
    try:
        state = json.loads(await storage.get(snap["storage_path"]))
    except ValueError:
        raise Damaged() from None  # cut off, or not text at all
    rows = await c.fetch(
        "SELECT entry FROM app.commands WHERE option_id = $1::uuid AND sequence > $2"
        " AND sequence <= $3 ORDER BY sequence",
        option,
        snap["sequence"],
        last,
    )
    entries = [json.loads(r["entry"]) for r in rows]
    # The texts and the undo steps, handed to the core beside the saved state, where it takes
    # them in (B0.14 T9's bridge). An entry stored before T12 carries its own texts, which the
    # core also takes in; its undo steps are not used: the option's undo starts afresh from
    # its rows.
    held = await texts_of(c, await _project_of(c, option))
    texts = (state.get("texts") or {}).get("texts") or {}
    for text_id, versions in held["texts"].items():
        texts.setdefault(text_id, {}).update(versions)
    state["texts"] = {"texts": texts}
    state["stacks"] = await stacks_of(c, option)
    for entry in entries:
        entry.pop("stacks", None)
    return snap["sequence"], state, entries


async def _project_of(c: Conn, option: str) -> str:
    """The project of an option, from the database, never from a file (review of T12, m5)."""
    return str(
        await c.fetchval("SELECT project_id FROM app.options WHERE option_id = $1::uuid", option)
    )


async def open_model(
    c: Conn, storage: Storage, account: str, project: str, option: str, last: int
) -> tuple[Model, int]:
    """Opens an option from the database. `upgrade` entries the core returns are appended."""
    _, state, entries = await saved_and_after(c, storage, option, last)
    model = await library.open_pinned(c, storage, project, option, state, entries)
    for entry in model.opened["upgrades"]:
        await insert_entry(c, account, project, entry)
    return model, model.opened["sequence"]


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
    base: dict[str, int] | None = None,
    agent_run: str | None = None,
) -> tuple[dict[str, Any], Model]:
    """Validates one change in the core and appends its entry: `op` is `apply`, `undo` or
    `redo`. The core's refusal is answered with its own code and message, and nothing is
    stored. A command goes through `core.authority`, made on `base` (`{epoch, sequence}`, the
    state its sender last saw), or on the head read here when none is given (B0.14 R29).

    `client` is the browser's id of the change: a second change with the same id and the same
    values is refused as `already_stored`, naming the sequence it was stored at (B0.5 review,
    finding 2; B0.14 R13), and one with other values as `core.model.params_mismatch`, also
    when it was stored before the saved state the model opened from. An undo or a redo may name the command entry
    it means, by sequence (`target`) or by that command's client id (`target_client`); it is
    applied only if that entry is the one it would act on now, otherwise refused as
    `undo_conflict` or `redo_conflict` (findings 3 and 10). The option's row is locked first,
    so both checks hold until the entry is stored.

    `agent_run` is the task of the agent that made the command for the person (B0.7 R27). An
    agent's command is never put on a state newer than the one it read, not even one the core
    would take from a person's screen: it reads again first (B0.7 R30).

    The command `project.upgrade_catalogue` is refused here, `server.library.
    upgrade_not_approved`, unless `approved_upgrade` says the caller is the approved upgrade,
    which checked the approval and its preview in this transaction (B0.14 R32)."""
    if op == "apply" and library.is_upgrade(command) and not approved_upgrade:
        raise library.not_approved()
    row = await option_row(c, project, option, lock=True)
    option_id = row["option_id"]
    if client is not None:
        await _resent(c, option_id, client, op, command)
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
    head = row["last_sequence"]
    if model is None:
        model, head = await open_model(c, storage, account, project, option_id, head)
    if named and (await model.steps())[op] != target:
        raise _conflict(op)
    if agent_run is not None and base != {"epoch": model.epoch, "sequence": head}:
        raise Invalid(
            "InvalidArgument", "The model changed. Read it again.", "core.authority.stale_base"
        )
    models.drop(key)  # put back only once the change is stored
    try:
        answer = (
            await model.submit(
                command,
                person,
                now_ms(),
                base=base or {"epoch": model.epoch, "sequence": head},
                agent_run=agent_run,
            )
            if op == "apply"
            else await model.step(op, person, now_ms())
        )
    except CoreError as error:
        detail = error.detail
        details = (
            None if detail is None else detail if isinstance(detail, dict) else {"detail": detail}
        )
        raise Invalid(error.code, error.message, error.module, details) from None
    entry = answer["entry"]
    await insert_entry(c, account, project, entry, client)
    await keep_texts(c, account, project, answer["texts"])
    await keep_undo(c, account, project, option_id, answer["stacks"])
    if answer["save_state_due"]:
        await store_state(c, storage, account, project, option_id, entry["sequence"], model)
    # The rule results after the change, computed by the core (B0.6 module G, R17, R27).
    problem = await rule_results.store(c, account, project, option_id, entry["sequence"], model)
    return (
        {
            **({} if problem is None else {"problem": problem}),
            "sequence": entry["sequence"],
            "option": option_id,
            "entry": {k: v for k, v in entry.items() if k not in _BESIDE},
            "changed": answer["changed"],
            "recomputed": answer["recomputed"],
            # The register's rows (D-091): written by the route, not sent back.
            "rows": answer["rows"],
            "removed": answer["removed"],
            "state_hash": await model.state_hash(),
            **({} if client is None else {"client": client}),
        },
        model,
    )


async def _resent(c: Conn, option: str, client: str, op: str, command: Any) -> None:
    """Refuses a change whose client id is stored already: `already_stored` with its sequence
    when it is the same change, `core.model.params_mismatch` when its values differ (R13)."""
    stored = await c.fetchrow(
        "SELECT sequence, kind, command, format_version, params_hash, entry FROM app.commands"
        " WHERE option_id = $1::uuid"
        " AND client_id = $2",
        option,
        client,
    )
    if stored is None:
        return
    kind = {"apply": "command"}.get(op, op)
    same = stored["kind"] == kind
    if same and op == "apply":
        sent = command if isinstance(command, dict) else {}
        # A change stored before B0.14 has no parameter hash: it cannot be shown to be the
        # same, so it is refused as different (review of T12, round 2).
        recorded = stored["params_hash"] or json.loads(stored["entry"]).get("params_hash")
        same = (
            recorded is not None
            and stored["command"] == sent.get("name")
            and stored["format_version"] == sent.get("version")
            and recorded == await params_hash(sent.get("args"))
        )
    if not same:
        raise Invalid(
            "InvalidArgument",
            "This change was already sent with different values",
            "core.model.params_mismatch",
        )
    # The stored result (V7): its sequence and its entry, as stored.
    raise ApiError(
        409,
        "already_stored",
        "This change is already stored.",
        {"sequence": stored["sequence"], "entry": json.loads(stored["entry"])},
    )


def _conflict(op: str) -> ApiError:
    """The model changed before this undo or redo arrived: it would act on another entry."""
    done = "undone" if op == "undo" else "redone"
    return ApiError(
        409,
        f"{op}_conflict",
        f"The model changed before this {op} arrived: it would no longer {op} the change you"
        f" saw. Nothing was {done}.",
    )
