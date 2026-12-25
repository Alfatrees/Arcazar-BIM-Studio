"""Projects: create, list, open, rename or archive, and delete (R3).

A new project gets its first option, "Main", and that option's first saved state, the empty
model, so every option always opens from a saved state. The units it is made with are its first
two commands, stored with it or not at all (B0.26). Deleting asks for the project's name,
removes its rows and its files, and keeps one audit record of the deletion.
"""

import json
import uuid
from typing import Any

from api import library, register
from api.config import Settings
from api.db import Conn, Database
from api.errors import Invalid, NotFound
from api.history.cache import ModelCache
from api.history.store import append, store_state
from api.storage import Storage, project_prefix

COLUMNS = "project_id, project_number, name, location_summary, current_option, state, created_at"


def shown(row: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": row["project_id"],
        # The number people say (P-0001), given by the database when the row is inserted
        # (B0.13 R15, `app.next_project_number`). Shown only, never used to find a project.
        "project_number": row["project_number"],
        "name": row["name"],
        "location_summary": row["location_summary"],
        "current_option": row["current_option"],
        "state": row["state"],
        "created_at": row["created_at"].isoformat(),
    }


async def audit(
    c: Conn, account: str, project: str | None, event: str, detail: dict[str, Any] | None = None
) -> None:
    await c.execute(
        "INSERT INTO app.audit_log (account_id, project_id, event, detail)"
        " VALUES ($1::uuid, $2::uuid, $3, $4::jsonb)",
        account,
        project,
        event,
        json.dumps(detail or {}),
    )


def first_commands(name: str, units: str) -> list[dict[str, Any]]:
    """The commands a project chosen in `units` starts with: its name and units, with the core's
    default number format, and the unit system question answered (D-090 item 3)."""
    system = "imperial" if units == "ft_in" else "metric"
    line = {"element": "project", "property": "arc.project.unit_system", "value": system}
    return [
        {
            "name": "project.set_info",
            "version": 1,
            "args": {
                "name": name,
                "units": units,
                "number_format": {"decimals": 2, "grouping": "international"},
            },
        },
        {
            "name": "object.set_properties",
            "version": 1,
            "args": {"lines": [{**line, "seen_at": 0}]},
        },
    ]


async def create(
    db: Database,
    storage: Storage,
    settings: Settings,
    account: str,
    person: str,
    name: str,
    location_summary: str,
    standard: str,
    units: str | None = None,
) -> dict[str, Any]:
    """Creates the project with its first option and its pin of `standard`, the bundle built
    into the server, and the newest office layer (B0.14 R30), in one transaction; with `units`,
    also its `first_commands`, as `person`'s."""
    project, option = uuid.uuid4().hex, uuid.uuid4().hex
    async with db.tx(account, None) as c:
        await c.execute(
            "INSERT INTO app.projects (project_id, account_id, name, location_summary,"
            " current_option) VALUES ($1::uuid, $2::uuid, $3, $4, $5::uuid)",
            project,
            account,
            name,
            location_summary,
            option,
        )
        await c.set_context(account, project)
        await c.execute(
            "INSERT INTO app.options (account_id, project_id, option_id, name)"
            " VALUES ($1::uuid, $2::uuid, $3::uuid, 'Main')",
            account,
            project,
            option,
        )
        await library.pin_new(c, account, project, standard)
        model = await library.open_pinned(c, storage, project, option)
        await store_state(c, storage, account, project, option, 0, model)
        await register.write_all(c, settings, account, option, model)
        if units is not None:
            # A cache of its own: nothing of the project is kept in memory before it is stored.
            models, key, at = ModelCache(), (account, project, option), 0
            for command in first_commands(name, units):
                models.put(key, model, at)
                answer, model = await append(
                    c, storage, models, account, project, option, person, "apply", command
                )
                await register.write(c, settings, account, option, answer, model)
                at = answer["sequence"]
        await audit(c, account, project, "project_created")
        row = await c.fetchrow(
            f"SELECT {COLUMNS} FROM app.projects WHERE project_id = $1::uuid", project
        )
    assert row is not None
    return shown(row)


async def listed(db: Database, account: str) -> list[dict[str, Any]]:
    async with db.tx(account, None) as c:
        rows = await c.fetch(f"SELECT {COLUMNS} FROM app.projects ORDER BY created_at, name")
    return [shown(r) for r in rows]


async def one(c: Conn, project: str) -> dict[str, Any]:
    row = await c.fetchrow(
        f"SELECT {COLUMNS} FROM app.projects WHERE project_id = $1::uuid", project
    )
    if row is None:
        raise NotFound()
    return row


async def update(
    db: Database, account: str, project: str, name: str | None, state: str | None
) -> dict[str, Any]:
    async with db.tx(account, project) as c:
        await one(c, project)
        if name is not None:
            await c.execute(
                "UPDATE app.projects SET name = $2 WHERE project_id = $1::uuid", project, name
            )
        if state is not None:
            await c.execute(
                "UPDATE app.projects SET state = $2 WHERE project_id = $1::uuid", project, state
            )
            await audit(c, account, project, f"project_{state}")
        return shown(await one(c, project))


async def delete(
    db: Database,
    storage: Storage,
    models: ModelCache,
    account: str,
    project: str,
    confirm_name: str,
) -> None:
    async with db.tx(account, project) as c:
        row = await one(c, project)
        if confirm_name != row["name"]:
            raise Invalid(
                "name_does_not_match", "Type the project's name exactly to confirm deleting it."
            )
        await c.execute("DELETE FROM app.projects WHERE project_id = $1::uuid", project)
        await audit(c, account, project, "project_deleted")
    models.drop_project(account, project)
    await storage.delete_prefix(project_prefix(account, project))
