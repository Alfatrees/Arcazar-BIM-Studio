"""The catalogue's office and project layers (B0.11 module C4, `server.library`; D-074, D-095),
and each project's pin of the library versions (B0.14, D-117 item 4, D-135).

Each account has one office layer and each project one layer, kept in versions; a save adds a
version and nothing is overwritten. The core checks a layer before it is stored, so only good
layers are kept and the last good one is always the newest. With the library switched off or
unreadable, projects use the Arcazar standard and say so; editing goes on.

A project's pin names the standard catalogue bundle it computes from, by fingerprint, and the
office and project layer versions it resolves. It is written with the project, moves its own
project-layer version when the project's layer is saved, and moves to newer layer versions only
by an upgrade a person approved after its preview. Each standard bundle the application ships is
kept in the file store by its fingerprint before any project pins it; a project is opened with
the bundle of its pin, never with another in its place.
"""

import json
import logging
from pathlib import Path
from typing import Any

from api import approvals
from api.config import Settings
from api.core import CoreError, Model, check_layers, preview_layers, standard_bundle
from api.db import Conn
from api.errors import ApiError, Invalid
from api.storage import Storage, StorageError, catalogue_path

log = logging.getLogger("api.library")

BAD = "server.library.bad_layer"
UNAVAILABLE = "server.library.unavailable"
UNAVAILABLE_MESSAGE = "Office and project settings are unavailable; the Arcazar standard is in use."
UNKNOWN = "server.library.unknown_bundle"
NOT_APPROVED = "server.library.upgrade_not_approved"
NOT_APPROVED_MESSAGE = "This upgrade has not been approved after its preview"
CHANGED = "server.library.preview_changed"
CHANGED_MESSAGE = "The library changed after the preview. Look at the new preview"
NOTHING = "server.library.nothing_to_upgrade"
NOTHING_MESSAGE = "The project already uses the newest office and project layers"
UPGRADE = "project.upgrade_catalogue"

Layer = tuple[str, str]  # (file, text)

# The standard bundles read so far, by fingerprint. A bundle is the same for every account and
# never changes under its fingerprint, so one copy serves every project.
_bundles: dict[str, list[Any]] = {}


def unavailable() -> ApiError:
    return ApiError(503, UNAVAILABLE, UNAVAILABLE_MESSAGE)


def problem() -> dict[str, str]:
    return {"code": UNAVAILABLE, "message": UNAVAILABLE_MESSAGE}


def not_approved() -> ApiError:
    return ApiError(409, NOT_APPROVED, NOT_APPROVED_MESSAGE)


def unknown(fingerprint: str | None) -> ApiError:
    shown = "none" if fingerprint is None else f"{fingerprint[:4]}…"
    return ApiError(
        409,
        UNKNOWN,
        f"This project's catalogue (fingerprint {shown}) is not stored; it was not replaced by"
        " another",
    )


def _bundle_bytes(files: list[Any]) -> bytes:
    """A bundle as it is kept: the same bytes for the same files, so a second start writes
    nothing new."""
    return json.dumps({"files": files}, separators=(",", ":"), ensure_ascii=False).encode()


async def _fingerprint_of(bundle: dict[str, Any]) -> str:
    """The fingerprint a model computed from `bundle` pins, as the core works it out."""
    probe = await Model.open("0" * 31 + "1", "0" * 31 + "2", bundle=bundle)
    return str((await probe.pin())["standard"])


async def store_standard(storage: Storage, settings: Settings) -> str:
    """Keeps the standard bundle built in (a test's, from `test_bundle`, in its place) in the
    file store under its fingerprint, at start, before any project can pin it; returns the
    fingerprint a new project pins (R40)."""
    if settings.test_bundle:
        bundle = json.loads(Path(settings.test_bundle).read_text(encoding="utf-8"))
        fingerprint = await _fingerprint_of(bundle)
        files = bundle["files"]
    else:
        shipped = await standard_bundle()
        fingerprint, files = shipped["fingerprint"], shipped["files"]
    await storage.put(catalogue_path(fingerprint), _bundle_bytes(files))
    _bundles[fingerprint] = files
    return str(fingerprint)


async def bundle_of(storage: Storage, fingerprint: str) -> dict[str, Any]:
    """The bundle kept under `fingerprint`; refused `unknown_bundle` when it is not stored."""
    files = _bundles.get(fingerprint)
    if files is None:
        try:
            files = json.loads(await storage.get(catalogue_path(fingerprint)))["files"]
        except StorageError:
            raise unknown(fingerprint) from None
        _bundles[fingerprint] = files
    return {"files": files}


async def pin_new(c: Conn, account: str, project: str, standard: str) -> None:
    """Writes the pin of a new project, in its creating transaction: the standard bundle a new
    model pins, the newest office layer version and no project layer (R30)."""
    office = await latest(c, None)
    await c.execute(
        "INSERT INTO app.project_pin (account_id, project_id, standard_fingerprint,"
        " office_version) VALUES ($1::uuid, $2::uuid, $3, $4)",
        account,
        project,
        standard,
        None if office is None else office["version"],
    )


async def pin_of(c: Conn, project: str, lock: bool = False) -> dict[str, Any] | None:
    row = await c.fetchrow(
        "SELECT standard_fingerprint, office_version, project_version FROM app.project_pin"
        " WHERE project_id = $1::uuid" + (" FOR UPDATE" if lock else ""),
        project,
    )
    return None if row is None else dict(row)


async def opening(c: Conn, storage: Storage, project: str) -> dict[str, Any]:
    """What a model of `project` is opened with: `{bundle, pin}`, the bundle of its pinned
    fingerprint and the fingerprint the core checks it against (R40). A project with no pin,
    or a pin naming a bundle not stored, is refused `unknown_bundle`."""
    pin = await pin_of(c, project)
    if pin is None:
        raise unknown(None)
    fingerprint = pin["standard_fingerprint"]
    return {"bundle": await bundle_of(storage, fingerprint), "pin": fingerprint}


async def open_pinned(
    c: Conn,
    storage: Storage,
    project: str,
    option: str,
    saved_state: Any = None,
    entries: list[Any] | None = None,
) -> Model:
    """Opens an option of `project` computed from the bundle of its pin, which the core checks
    against the pin, saved state or none (R40). A bundle that is not the pinned one is refused
    with the core's `core.model.bundle_mismatch`, never opened."""
    found = await opening(c, storage, project)
    try:
        return await Model.open(
            project, option, saved_state, entries, bundle=found["bundle"], pin=found["pin"]
        )
    except CoreError as error:
        if error.module == "core.model.bundle_mismatch":
            raise ApiError(409, error.module, error.message) from None
        raise


async def latest(c: Conn, project: str | None) -> dict[str, Any] | None:
    """The newest version of the office layer (`project` None) or of the project's layer."""
    row = await c.fetchrow(
        "SELECT version, content->>'file' AS file, content->>'text' AS text"
        " FROM app.catalogue_layers WHERE layer = $1"
        " AND project_id IS NOT DISTINCT FROM $2::uuid ORDER BY version DESC LIMIT 1",
        "office" if project is None else "project",
        project,
    )
    return (
        None
        if row is None
        else {"version": row["version"], "file": row["file"], "text": row["text"]}
    )


async def at(c: Conn, project: str | None, version: int | None) -> dict[str, Any] | None:
    """One version of the office layer (`project` None) or of the project's layer; none for
    no version."""
    if version is None:
        return None
    row = await c.fetchrow(
        "SELECT version, content->>'file' AS file, content->>'text' AS text"
        " FROM app.catalogue_layers WHERE layer = $1"
        " AND project_id IS NOT DISTINCT FROM $2::uuid AND version = $3",
        "office" if project is None else "project",
        project,
        version,
    )
    return (
        None
        if row is None
        else {"version": row["version"], "file": row["file"], "text": row["text"]}
    )


def _pair(layer: dict[str, Any] | None) -> Layer | None:
    return None if layer is None else (layer["file"], layer["text"])


async def save(c: Conn, account: str, user: str, project: str | None, file: str, text: str) -> int:
    """Checks the layer in the core and stores it as a new version; returns the version. A
    project layer is checked over the office layer the project uses, and moves the project's
    pin to it in the same transaction (R34). Refused: `server.library.bad_layer` with the
    core's `<file>, line <n>: <fault>`; nothing is stored."""
    if project is None:
        found = await check_layers(office=(file, text))
    else:
        pin = await pin_of(c, project, lock=True)
        office = _pair(await at(c, None, None if pin is None else pin["office_version"]))
        if office is not None and (await check_layers(office=office))["refused"]:
            office = None  # an office layer this core no longer reads is not in use
        found = await check_layers(office=office, project=(file, text))
    if found["refused"]:
        fault = found["refused"][0]["message"].rstrip(".")
        raise ApiError(422, BAD, f"Not saved: {fault}. The last good version stays.")
    # One save at a time per layer, so versions follow each other without a gap.
    await c.execute(
        "SELECT pg_advisory_xact_lock(hashtext('catalogue_layers:' || $1 || ':' || $2))",
        account,
        project or "office",
    )
    version = await c.fetchval(
        "SELECT coalesce(max(version), 0) + 1 FROM app.catalogue_layers WHERE layer = $1"
        " AND project_id IS NOT DISTINCT FROM $2::uuid",
        "office" if project is None else "project",
        project,
    )
    await c.execute(
        "INSERT INTO app.catalogue_layers (account_id, project_id, layer, version, content,"
        " created_by) VALUES ($1::uuid, $2::uuid, $3, $4, jsonb_build_object('file', $5::text,"
        " 'text', $6::text), $7::uuid)",
        account,
        project,
        "office" if project is None else "project",
        version,
        file,
        text,
        user,
    )
    if project is not None:
        await c.execute(
            "UPDATE app.project_pin SET project_version = $2 WHERE project_id = $1::uuid",
            project,
            version,
        )
    return int(version)


async def layers(c: Conn, settings: Settings, project: str | None) -> dict[str, Any]:
    """The account's newest office layer, or, given a project, the layers at its pinned versions
    (R31), with the catalogue version the project records and the standard's, and the layers'
    notes (D-100). Switched off, unreadable or with no pin: the standard alone, with the problem
    `server.library.unavailable`."""
    standard = await check_layers()
    alone = {
        "office": None,
        "project": None,
        "catalogue_version": standard["standard_version"],
        "standard_version": standard["standard_version"],
        "notes": [],
        "problem": problem(),
    }
    if settings.library_off:
        return alone
    try:
        async with c.savepoint():
            if project is None:
                office, mine = await latest(c, None), None
            else:
                pin = await pin_of(c, project)
                if pin is None:
                    return alone
                office = await at(c, None, pin["office_version"])
                mine = await at(c, project, pin["project_version"])
    except Exception as error:
        # Identifiers and the error's type only: a database message can quote content.
        log.error("library read failed: project %s (%s)", project, type(error).__name__)
        return alone
    found = await check_layers(office=_pair(office), project=_pair(mine))
    return {
        "office": office,
        "project": mine,
        "catalogue_version": found["catalogue_version"],
        "standard_version": found["standard_version"],
        # References, not faults, such as a size under its reference minimum (D-100).
        "notes": found["notes"],
    }


def _sent(layer: dict[str, Any] | None) -> dict[str, Any] | None:
    return None if layer is None else {k: layer[k] for k in ("version", "file", "text")}


def _versions(office: dict[str, Any] | None, mine: dict[str, Any] | None) -> dict[str, Any]:
    return {
        "office": None if office is None else office["version"],
        "project": None if mine is None else mine["version"],
    }


async def _preview_to(
    c: Conn,
    bundle: dict[str, Any],
    project: str,
    pin: dict[str, Any],
    office: dict[str, Any] | None,
    mine: dict[str, Any] | None,
) -> dict[str, Any]:
    """The core's preview of moving the pinned layers to `office` and `mine`."""
    pinned = (
        await at(c, None, pin["office_version"]),
        await at(c, project, pin["project_version"]),
    )
    request = {
        "from": {"office": _sent(pinned[0]), "project": _sent(pinned[1])},
        "to": {"office": _sent(office), "project": _sent(mine)},
        "bundle": bundle,
    }
    try:
        found = await preview_layers(request)
    except CoreError as error:
        raise Invalid(error.code, error.message, error.module) from None
    return {**found, "from": _versions(*pinned), "to": _versions(office, mine)}


async def preview(
    c: Conn, storage: Storage, settings: Settings, project: str, lock: bool = False
) -> dict[str, Any]:
    """What an upgrade of the project's layers to the newest versions would change: every
    resolved value, old and new, the preview's fingerprint, the catalogue version it records,
    and the versions from and to (R33)."""
    if settings.library_off:
        raise unavailable()
    pin = await pin_of(c, project, lock=lock)
    if pin is None:
        raise unknown(None)
    bundle = await bundle_of(storage, pin["standard_fingerprint"])
    return await _preview_to(
        c, bundle, project, pin, await latest(c, None), await latest(c, project)
    )


async def _was_a_preview(
    c: Conn, storage: Storage, project: str, pin: dict[str, Any], fingerprint: str
) -> bool:
    """Whether `fingerprint` names a preview of this project from its pin to versions now
    behind the newest: such an approval was of a preview the library has moved past."""
    bundle = await bundle_of(storage, pin["standard_fingerprint"])

    async def versions(project_id: str | None, pinned: int | None) -> list[int | None]:
        newest = await latest(c, project_id)
        top = 0 if newest is None else int(newest["version"])
        low = 1 if pinned is None else pinned
        return [None, *range(low, top + 1)] if pinned is None else list(range(low, top + 1))

    for office_version in await versions(None, pin["office_version"]):
        for project_version in await versions(project, pin["project_version"]):
            seen = await _preview_to(
                c,
                bundle,
                project,
                pin,
                await at(c, None, office_version),
                await at(c, project, project_version),
            )
            if seen["fingerprint"] == fingerprint:
                return True
    return False


async def approved_upgrade(
    c: Conn, storage: Storage, settings: Settings, project: str, option: str, approval: str | None
) -> tuple[dict[str, Any], dict[str, Any]]:
    """Checks an upgrade against its approval, inside the caller's transaction, and returns the
    core command that records it and the preview it applies (R32, R33, R38). Refused, with the
    pin unchanged: no approval, or one naming no preview of this project,
    `upgrade_not_approved`; one of another project, option or action, `server.approvals.
    not_found`; one already used, `server.approvals.used`; one naming a preview the library has
    moved past, `preview_changed`; nothing to move, `nothing_to_upgrade`. The caller records
    the command, then calls `move_pin` and uses the approval in the same transaction."""
    if approval is None:
        raise not_approved()
    record = await approvals.find(c, project, option, approvals.UPGRADE, approval)
    seen = await preview(c, storage, settings, project, lock=True)
    if record["object"] != seen["fingerprint"]:
        pin = await pin_of(c, project)
        assert pin is not None
        if await _was_a_preview(c, storage, project, pin, record["object"]):
            raise ApiError(409, CHANGED, CHANGED_MESSAGE)
        raise not_approved()
    if seen["from"] == seen["to"]:
        raise ApiError(409, NOTHING, NOTHING_MESSAGE)
    command = {
        "name": UPGRADE,
        "version": 1,
        "args": {
            "catalogue_version": seen["catalogue_version"],
            "office": seen["to"]["office"],
            "project": seen["to"]["project"],
            "preview": seen["fingerprint"],
        },
    }
    return command, seen


async def move_pin(c: Conn, project: str, versions: dict[str, Any]) -> None:
    """Moves the pin to the previewed layer versions; the standard bundle stays (D-135)."""
    await c.execute(
        "UPDATE app.project_pin SET office_version = $2, project_version = $3"
        " WHERE project_id = $1::uuid",
        project,
        versions["office"],
        versions["project"],
    )


def is_upgrade(command: Any) -> bool:
    """Whether a command sent on a general route is the upgrade, which only an approved upgrade
    may record."""
    return isinstance(command, dict) and command.get("name") == UPGRADE
