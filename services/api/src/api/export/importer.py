"""Imports an export archive as a new project of one account (D8, R9), used to prove that an
export is complete.

Every file's checksum is checked first; one mismatch refuses the whole archive. The history is
then rebuilt through the core under the new project's identity: each option's entries are
opened in the core, and an option branched from another is branched again by the core at the
same point, so the core itself vouches for every rebuilt option. Option identities are kept;
the project and the uploads get new identities.
"""

import hashlib
import io
import json
import uuid
import zipfile
from typing import Any

from api import library
from api.config import Settings
from api.core import CoreError, Model
from api.db import Database
from api.export import FORMAT
from api.history.store import keep_texts, store_entry, store_state
from api.projects import audit
from api.storage import make_storage, project_path


class ImportRefused(Exception):
    """The archive cannot be imported. The message says why."""


def _read(data: bytes) -> tuple[dict[str, Any], dict[str, bytes]]:
    try:
        archive = zipfile.ZipFile(io.BytesIO(data))
    except zipfile.BadZipFile:
        raise ImportRefused("the file is not an export archive") from None
    with archive:
        files = {name: archive.read(name) for name in archive.namelist()}
    if "manifest.json" not in files:
        raise ImportRefused("the archive has no manifest")
    manifest = json.loads(files.pop("manifest.json"))
    if manifest.get("format") != FORMAT:
        raise ImportRefused(f"the archive's format {manifest.get('format')} is not {FORMAT}")
    sums = manifest["checksums"]
    if set(sums) != set(files):
        raise ImportRefused("the archive's files do not match its manifest's checksum list")
    for name, digest in sums.items():
        if hashlib.sha256(files[name]).hexdigest() != digest:
            raise ImportRefused(f"checksum mismatch for {name}")
    for upload in manifest["uploads"]:
        if hashlib.sha256(files[upload["file"]]).hexdigest() != upload["checksum"]:
            raise ImportRefused(f"checksum mismatch for {upload['file']}")
    return manifest, files


def _entries(files: dict[str, bytes], option: str, project: str) -> list[Any]:
    text = files[f"options/{option}/entries.jsonl"].decode("utf-8")
    entries = [json.loads(line) for line in text.splitlines() if line]
    for entry in entries:
        entry["project"] = project
    return entries


async def _rebuild(
    manifest: dict[str, Any],
    files: dict[str, bytes],
    project: str,
    bundle: dict[str, Any],
    pin: str,
) -> dict[str, tuple[Any, list[Any], Model]]:
    """For each option: its first saved state, its entries and its final model, computed from
    `bundle`, the standard the new project pins (B0.14 R40): a history made from another is
    refused by the core, never computed from this one."""

    # The texts the history refers to (B0.14 R14): in `texts.json`, or, in an archive made
    # before B0.14 T12, in the entries themselves.
    texts = json.loads(files.get("texts.json", b"{}"))

    async def opened(option: str, start: Any, entries: list[Any] | None = None) -> Model:
        return await Model.open(
            project, option, start, entries, bundle=bundle, pin=pin, texts=texts
        )

    options = {o["id"]: o for o in manifest["options"]}
    built: dict[str, tuple[Any, list[Any], Model]] = {}

    async def build(option_id: str) -> None:
        if option_id in built:
            return
        option = options[option_id]
        start: Any = None
        if option["parent"] is not None:
            if option["parent"] not in options:
                raise ImportRefused(f"option {option['name']} branches from a missing option")
            await build(option["parent"])
            parent_start, parent_entries, _ = built[option["parent"]]
            before = [e for e in parent_entries if e["sequence"] <= option["branched_at"]]
            at = await opened(option["parent"], parent_start, before)
            start = (await at.branch(option_id, option["name"]))["saved_state"]
        entries = _entries(files, option_id, project)
        built[option_id] = (start, entries, await opened(option_id, start, entries))

    try:
        for option_id in options:
            await build(option_id)
    except CoreError as error:
        raise ImportRefused(f"the core refused the history: {error.code}") from None
    return built


async def import_archive(settings: Settings, account: str, data: bytes) -> str:
    """Creates the new project and returns its identity."""
    manifest, files = _read(data)
    project = uuid.uuid4().hex
    storage = make_storage(settings.storage, settings.s3_region)
    # The new project pins the standard built into this server, as a project made here does.
    standard = await library.store_standard(storage, settings)
    bundle = await library.bundle_of(storage, standard)
    built = await _rebuild(manifest, files, project, bundle, standard)
    db = Database(settings.database_url)
    await db.open()
    try:
        async with db.tx(account, None) as c:
            source = manifest["project"]
            await c.execute(
                "INSERT INTO app.projects (project_id, account_id, name, location_summary,"
                " current_option) VALUES ($1::uuid, $2::uuid, $3, $4, $5::uuid)",
                project,
                account,
                source["name"],
                source["location_summary"],
                source["current_option"],
            )
            await c.set_context(account, project)
            await library.pin_new(c, account, project, standard)
            # Every text of the archive, kept once, whether or not a saved state carries it
            # (review of T12, round 2): an option with no entries still has its names.
            await keep_texts(
                c, account, project, json.loads(files.get("texts.json", b"{}")), once=True
            )
            for option in manifest["options"]:
                start, entries, model = built[option["id"]]
                last = entries[-1]["sequence"] if entries else 0
                await c.execute(
                    "INSERT INTO app.options (account_id, project_id, option_id, name,"
                    " parent_option, branched_at, last_sequence)"
                    " VALUES ($1::uuid, $2::uuid, $3::uuid, $4, $5::uuid, $6, $7)",
                    account,
                    project,
                    option["id"],
                    option["name"],
                    option["parent"],
                    option["branched_at"],
                    last,
                )
                for entry in entries:
                    await store_entry(c, account, project, entry)
                first = await Model.open(project, option["id"], start, bundle=bundle, pin=standard)
                await store_state(
                    c, storage, account, project, option["id"], 0, first, await first.save_state()
                )
                if last:
                    await store_state(c, storage, account, project, option["id"], last, model)
            for upload in manifest["uploads"]:
                upload_id = uuid.uuid4().hex
                path = project_path(account, project, "uploads", upload_id)
                content = files[upload["file"]]
                await storage.put(path, content)
                await c.execute(
                    "INSERT INTO app.uploads (upload_id, account_id, project_id, name, size,"
                    " checksum, storage_path) VALUES ($1::uuid, $2::uuid, $3::uuid, $4, $5, $6,"
                    " $7)",
                    upload_id,
                    account,
                    project,
                    upload["name"],
                    len(content),
                    upload["checksum"],
                    path,
                )
            await audit(c, account, project, "project_imported", {"from_project": source["id"]})
    finally:
        await db.close()
    return project
