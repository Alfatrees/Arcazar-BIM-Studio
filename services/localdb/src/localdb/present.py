"""The copy of a person's present projects, from the local database of `just run` (D-068) into a new
data folder of the installed application (B1.22 R25, R26).

The old folder is only read. Its database is copied as it stands on the disk, so it must not be
running, and every record, identity and sealed key is in the copy as it was. Of its persons one
becomes the person of this computer. The projects of the others stay in the copy, where no window
can reach them, and in the old folder.
"""

import json
import shutil
import uuid
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from localdb import MAJOR, Local, _long, _sql
from localdb.folder import FREE_BYTES, Folder, FolderError, disk_of


@dataclass(frozen=True)
class Person:
    user: str
    name: str
    projects: int


def present_home(chosen: Path) -> Path | None:
    """The data folder of the earlier application in the folder a person chose: that folder
    itself, or the one named `data` inside it."""
    for place in (chosen, chosen / "data"):
        if (place / "settings.json").is_file() and (place / "pgdata" / "PG_VERSION").is_file():
            return place
    return None


def copy_from(
    folder: Folder,
    chosen: Path,
    choose: Callable[[list[Person]], str | None],
    step: Callable[[str], None] = lambda _: None,
) -> bool:
    """Fills `folder`, which is not made yet, with what `chosen` holds. `choose` is given the
    persons and answers with the user whose projects are wanted, or with none to leave it all.
    True when the copy stands; otherwise nothing of it is left."""
    old = present_home(chosen)
    if old is None:
        raise FolderError(
            "no_projects",
            "This folder holds no projects of Arcazar. Choose the folder of the earlier"
            " application, or the folder named data inside it.",
        )
    major = (old / "pgdata" / "PG_VERSION").read_text(encoding="ascii").strip()
    if major != str(MAJOR):
        raise FolderError(
            "no_projects", f"These projects stand in PostgreSQL {major}; Arcazar reads {MAJOR}."
        )
    earlier = Local(old)
    _not_running(earlier)
    size = sum(f.stat().st_size for f in _long(old).rglob("*") if f.is_file())
    free = disk_of(folder.home).free
    if free < size + FREE_BYTES:
        raise FolderError(
            "bad_place",
            f"The copy needs {(size + FREE_BYTES) / 1024**3:.1f} GB free, and there are"
            f" {free / 1024**3:.1f} GB.",
        )
    step("copying")
    folder.found()
    try:
        kept = json.loads(earlier.settings_file.read_text(encoding="utf-8"))
        folder.begin_settings(kept["port"], kept["passwords"])
        shutil.copytree(_long(earlier.data), _long(folder.data))
        # Left by a computer that was switched off; no program stands behind it.
        (folder.data / "postmaster.pid").unlink(missing_ok=True)
        if earlier.files.is_dir():
            shutil.copytree(
                _long(earlier.files),
                _long(folder.files),
                ignore=shutil.ignore_patterns("*.partial"),
            )
        _not_running(earlier)
        with (folder.data / "postgresql.conf").open("a", encoding="utf-8") as conf:
            conf.write("\n# The installed application (B1.22).\n" + folder.configuration())
        folder.start()
        if folder.unknown_migrations():
            raise folder.newer()
        folder.migrate()
        found = persons(folder)
        if not found:
            raise FolderError("no_projects", "The earlier application holds no project yet.")
        user = choose(found)
        if not user:
            folder.empty()
            return False
        folder.change(person=_become(folder, user))
        folder.finish()
    except BaseException:
        folder.empty()
        raise
    return True


def _not_running(earlier: Local) -> None:
    if earlier.running():
        raise FolderError("old_running", "The earlier database is running. Stop it, then copy.")


def persons(folder: Folder) -> list[Person]:
    """Everyone with a project, the one with the most first."""
    rows = _sql(
        folder.dsn(),
        "SELECT u.user_id, u.display_name, count(*) AS projects FROM app.users u"
        " JOIN app.projects p USING (account_id) GROUP BY 1, 2 ORDER BY 3 DESC, 2, 1",
    )
    return [Person(r["user_id"].hex, r["display_name"], r["projects"]) for r in rows]


def _become(folder: Folder, user: str) -> dict[str, Any]:
    """Makes `user` the person of this computer. The identity is a new one, as at any first start;
    everything of theirs hangs on their account, which stays."""
    subject = uuid.uuid4().hex
    rows = _sql(
        folder.dsn(),
        "UPDATE app.users SET subject = $1 WHERE user_id = $2::uuid RETURNING display_name",
        subject,
        user,
    )
    if not rows:
        raise FolderError("no_projects", "This person is not among those in the folder.")
    # A name that is longer than ours may be is asked for again, in the window.
    name = rows[0]["display_name"].strip()
    return {"subject": subject, "name": name if len(name) <= 40 else ""}
