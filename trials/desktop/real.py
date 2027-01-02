"""V11, second half, and the ground of V13 of B1.22: the owner's real projects in the installed
application.

    uv run python trials/desktop/real.py <program folder> <empty folder> <evidence folder>

Runs in the repository. It restores `project-data/` as the earlier application kept it, copies that
into a new data folder for each of its persons, and compares every figure with `figures.json`. Into
the folder of the person with the most projects go also the prepared projects of the browser tests
and the state saved in format 4, so that `old.mjs` can open all of them in the window. It writes
`folders.json`: each data folder, and the state each of its projects must show.
"""

import asyncio
import hashlib
import json
import sys
from pathlib import Path
from typing import Any

from localdb import Local, _sql
from localdb.folder import Folder
from localdb.present import Person, copy_from
from server import Server

ROOT = Path(__file__).resolve().parents[2]
# After the package: the tools' folder holds a file of the same name.
sys.path.insert(0, str(ROOT / "tools/localdb"))
import realdata  # noqa: E402

program, place, evidence = (Path(a).resolve() for a in sys.argv[1:4])
evidence.mkdir(parents=True, exist_ok=True)


def sums(folder: Path) -> dict[str, str]:
    return {
        str(f.relative_to(folder)): hashlib.sha256(f.read_bytes()).hexdigest()
        for f in folder.rglob("*")
        if f.is_file()
    }


def told(text: str) -> None:
    print(text, flush=True)


async def old_state(folder: Folder, account: str) -> tuple[str, str]:
    """The state that the core once saved in format 4, as a project: it, and its state hash."""
    from api import library
    from api.core import Model
    from api.db import Database
    from api.history.store import store_entry, store_state
    from api.storage import make_storage

    file = json.loads((ROOT / "tests/fixtures/saved-state-format-4.json").read_text("utf-8"))
    project, option = file["project"], file["option"]
    settings = folder.settings(issuer="local", audience="local")
    storage = make_storage(settings.storage, settings.s3_region)
    db = Database(settings.database_url)
    await db.open()
    try:
        standard = await library.store_standard(storage, settings)
        # The hash comes from the changes, and the window opens the saved state.
        replayed = await Model.open(project, option, None, file["entries"], texts=file["texts"])
        async with db.tx(account, None) as c:
            await c.execute(
                "INSERT INTO app.projects (project_id, account_id, name, location_summary,"
                " current_option) VALUES ($1::uuid, $2::uuid, 'Saved in format 4', '', $3::uuid)",
                project,
                account,
                option,
            )
            await c.set_context(account, project)
            await c.execute(
                "INSERT INTO app.options (account_id, project_id, option_id, name, last_sequence)"
                " VALUES ($1::uuid, $2::uuid, $3::uuid, 'Main', $4)",
                account,
                project,
                option,
                len(file["entries"]),
            )
            await library.pin_new(c, account, project, standard)
            for entry in file["entries"]:
                await store_entry(c, account, project, entry)
            await store_state(
                c,
                storage,
                account,
                project,
                option,
                len(file["entries"]),
                replayed,
                {**file["saved_state"], "texts": file["texts"]},
            )
        return project, await replayed.state_hash()
    finally:
        await db.close()


def prepared(data: Path) -> dict[str, dict[str, Any]]:
    """The prepared projects of the browser tests, made in the installed application itself."""
    found = {}
    server = Server(program, data)
    for file in sorted((ROOT / "apps/web/tests/fixtures").glob("*.json")):
        made = json.loads(file.read_text("utf-8"))
        project = server("POST", "/projects", {"name": made["name"]})["project"]["id"]
        for command in made["commands"]:
            server("POST", f"/projects/{project}/commands", {"command": command})
        state = server("GET", f"/projects/{project}/state")["state_hash"]
        found[project] = {"name": made["name"], "state": state, "prepared": file.stem}
    server.close()
    return found


old = Local(place / "earlier")
realdata.fill(old, realdata.KEPT)
old.stop()
before = sums(old.home)
wanted = realdata.read_figures(realdata.KEPT)
people: list[Person] = []
faults: list[str] = []
folders = []
turn = 0
while turn == 0 or turn < len(people):
    folder = Folder(place / f"person {turn + 1}", program=program)

    def choose(found: list[Person], which: int = turn) -> str:
        people[:] = found
        return found[which].user

    copy_from(folder, old.home, choose, told)
    found = realdata.figures(folder)
    faults += realdata.differences(wanted, found)
    faults += [p for p in folder.check() if p not in faults]
    account = _sql(
        folder.dsn(),
        "SELECT account_id::text AS id FROM app.users WHERE subject = $1",
        folder.read("person")["subject"],
    )[0]["id"]
    theirs = {
        row["id"]: {"name": row["name"], "option": row["option"]}
        for row in _sql(
            folder.dsn(),
            "SELECT project_id::text AS id, name, current_option::text AS option"
            " FROM app.projects WHERE account_id = $1::uuid",
            account,
        )
    }
    must = {
        p.replace("-", ""): {
            "name": t["name"],
            "state": found[p]["options"][t["option"]]["figures"].get("state hash"),
        }
        for p, t in theirs.items()
    }
    if turn == 0:
        project, state = asyncio.run(old_state(folder, account.replace("-", "")))
        must[project] = {"name": "Saved in format 4", "state": state}
    folder.stop()
    if turn == 0:
        must |= prepared(folder.home)
    folders.append({"data": str(folder.home), "projects": must})
    turn += 1
if sums(old.home) != before:
    faults.append("a file of the earlier application was changed")
(place / "folders.json").write_text(json.dumps(folders), encoding="utf-8")
result = {
    "persons": len(people),
    "real_projects": len(wanted),
    "options_compared": sum(len(p["options"]) for p in wanted.values()),
    "files_of_the_earlier_application": len(before),
    "faults": faults,
}
(evidence / "real.json").write_text(json.dumps(result, indent=1), encoding="utf-8")
print(json.dumps(result, indent=1))
sys.exit(1 if faults else 0)
