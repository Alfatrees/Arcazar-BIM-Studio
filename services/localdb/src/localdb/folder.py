"""The data folder of the installed application (B1.22): one folder outside the program, which
holds everything a person made.

    arcazar.json   the mark of a data folder, with the number of its format
    settings.json  the ports, the passwords of the database and the local person
    pgdata/ files/ backups/ logs/ window/

`place_faults` says what is wrong with a place before anything is made there. `Folder` is the
database of `localdb` in such a folder, with the settings that make each saved change reach the
disk, and the refusal to start without them.
"""

import json
import os
import secrets
import shutil
import socket
import subprocess
import sys
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from localdb import Local, LocalError, _long, _sql

FORMAT = 1
MARK = "arcazar.json"
FREE_BYTES = 2 * 1024**3
# What the database must run with, or a power cut could lose a change that was called saved. The
# method is named because the one PostgreSQL takes by itself on Windows leaves the last writes
# in the disk's own cache.
DURABLE = {
    "fsync": "on",
    "full_page_writes": "on",
    "synchronous_commit": "on",
    "wal_sync_method": "fdatasync",
}
# The screens' port is chosen once, below the range that Windows hands out to other programs.
PORTS = (20_000, 49_151)


class FolderError(LocalError):
    """A refusal with its module's code."""

    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = f"infra.localdb.{code}"


@dataclass(frozen=True)
class Disk:
    """The disk a folder stands on: `kind` is fixed, removable, network or other."""

    kind: str
    system: str
    free: int


def _existing(folder: Path) -> Path:
    """The folder, or the nearest one above it that is there."""
    while not folder.exists() and folder != folder.parent:
        folder = folder.parent
    return folder


def disk_of(folder: Path) -> Disk:
    there = _existing(folder)
    free = shutil.disk_usage(there).free
    if sys.platform != "win32":
        return Disk("fixed", "NTFS", free)
    import ctypes

    windows = ctypes.windll.kernel32
    root, system = ctypes.create_unicode_buffer(1024), ctypes.create_unicode_buffer(64)
    windows.GetVolumePathNameW(str(there), root, 1024)
    windows.GetVolumeInformationW(root.value, None, 0, None, None, None, system, 64)
    kinds = {2: "removable", 3: "fixed", 4: "network"}
    return Disk(kinds.get(windows.GetDriveTypeW(root.value), "other"), system.value, free)


def kept_in_step() -> list[tuple[str, Path]]:
    """The folders of this person that a service copies to the internet by itself."""
    found = [
        ("OneDrive", Path(os.environ[name]))
        for name in ("OneDrive", "OneDriveConsumer", "OneDriveCommercial")
        if os.environ.get(name)
    ]
    for name in ("APPDATA", "LOCALAPPDATA"):
        listed = Path(os.environ.get(name) or "-") / "Dropbox" / "info.json"
        try:
            accounts = json.loads(listed.read_text(encoding="utf-8"))
            found += [("Dropbox", Path(a["path"])) for a in accounts.values()]
        except OSError, ValueError, KeyError, TypeError, AttributeError:
            continue
    return found


# The names these services give their folders, for one they do not tell us of.
SERVICES = {
    "onedrive": "OneDrive",
    "dropbox": "Dropbox",
    "google drive": "Google Drive",
    "googledrive": "Google Drive",
    "my drive": "Google Drive",
}


def _service(folder: Path, known: list[tuple[str, Path]]) -> str | None:
    for name, place in known:
        if folder.is_relative_to(place.resolve()):
            return name
    for part in folder.parts:
        for begins, name in SERVICES.items():
            # "OneDrive - Office" and "Dropbox (Personal)" too, and not a folder "Dropboxes".
            if part.lower() == begins or part.lower().startswith((begins + " ", begins + "-")):
                return name
    return None


def place_faults(
    folder: Path,
    program: Path | None = None,
    *,
    disk: Callable[[Path], Disk] = disk_of,
    in_step: Callable[[], list[tuple[str, Path]]] = kept_in_step,
) -> list[str]:
    """Every reason why `folder` cannot hold a person's projects; empty when it can. `program`
    is the application's own folder. Nothing is made or changed."""
    if not folder.is_absolute():
        return ["it is not a whole path"]
    folder = folder.resolve()
    faults = []
    there = disk(folder)
    if there.kind == "network":
        faults.append("it is on a network, where saving safely cannot be promised")
    elif there.kind != "fixed":
        faults.append("it is on a disk that can be taken out")
    if there.kind != "network" and there.system.upper() != "NTFS":
        faults.append(f"its disk is of the kind {there.system or 'unknown'}, and must be NTFS")
    service = _service(folder, in_step())
    if service is not None:
        faults.append(f"it is inside {service}, which would copy the database while it is written")
    if program is not None and folder.is_relative_to(program.resolve()):
        faults.append("it is inside the folder of the program, which an update replaces")
    if there.free < FREE_BYTES:
        faults.append(f"its disk has {there.free / 1024**3:.1f} GB free, and 2 GB are needed")
    if folder.exists() and not folder.is_dir():
        faults.append("it is a file")
    elif folder.is_dir() and not (folder / MARK).is_file() and any(folder.iterdir()):
        # Its rights are set to this person alone, which must not happen to anything else.
        faults.append("it already holds other files; choose an empty folder or a new one")
    return faults


def only_this_person(folder: Path) -> None:
    """Lets this person and the system read the folder, and nobody else (R16)."""
    if sys.platform != "win32":
        folder.chmod(0o700)
        return
    # The name before it is in Windows' older letters; the identity itself is plain.
    told = subprocess.run(
        ["whoami", "/user", "/fo", "csv", "/nh"], capture_output=True, check=True
    ).stdout
    person = told.strip().rsplit(b",", 1)[1].strip(b'"').decode("ascii")
    everything = "(OI)(CI)F"
    # First back to what it inherits: below a folder that hands nothing down, Windows names the
    # administrators on the new folder itself, and ending the inheritance would leave them there.
    for change in (
        ["/reset"],
        ["/inheritance:r", "/grant:r", f"*{person}:{everything}"]
        + ["/grant:r", f"*S-1-5-18:{everything}"],
    ):
        done = subprocess.run(["icacls", str(folder), *change], capture_output=True, check=False)
        if done.returncode != 0:
            raise FolderError(
                "bad_place", "This folder cannot hold your projects: its rights cannot be set."
            )


def _free(port: int) -> bool:
    with socket.socket() as s:
        if sys.platform != "win32":
            # A connection that has just ended still holds the port; no program does.
            s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        try:
            s.bind(("127.0.0.1", port))
        except OSError:
            return False
    return True


def _some_port() -> int:
    while True:
        port = PORTS[0] + secrets.randbelow(PORTS[1] - PORTS[0] + 1)
        if _free(port):
            return port


class Folder(Local):
    """The private database in a data folder."""

    def __init__(self, where: Path, program: Path | None = None) -> None:
        super().__init__(where)
        self.program = program
        self.mark = self.home / MARK
        self.log = self.home / "logs" / "database.log"

    def open(self, step: Callable[[str], None] = lambda _: None, *, kept: bool = False) -> None:
        """Makes the data folder at the first start, and starts its database with the newest
        tables. `step` is told what is being done. With `kept` a person has worked in this folder
        before, so one that is gone is never made anew: their projects would seem lost."""
        if self._marked().get("format", 0) > FORMAT:
            raise self.newer()
        if not self.made():
            if kept:
                raise FolderError(
                    "folder_gone",
                    f"Your projects were in {self.home}, and they are not there now. If that"
                    " folder was moved or renamed, show where it is. If it is on another drive,"
                    " connect the drive and try again.",
                )
            step("making")
            self.found()
            self.init()
            self.finish()
        elif not self.settings_file.is_file():
            raise FolderError(
                "settings_missing",
                f"The file settings.json is missing from {self.home}, and without it your projects"
                " cannot be opened. Nothing was changed. Put it back from a copy of the folder.",
            )
        step("database")
        self.start()
        lacking = self.durable()
        if lacking:
            self.stop()
            raise FolderError(
                "not_durable",
                "The database is not set to write safely to disk, so the application did not"
                f" start ({', '.join(lacking)}).",
            )
        if self.unknown_migrations():
            self.stop()
            raise self.newer()
        step("tables")
        self.migrate()

    def _marked(self) -> dict[str, Any]:
        found: dict[str, Any] = (
            json.loads(self.mark.read_text(encoding="utf-8")) if self.mark.is_file() else {}
        )
        return found

    def made(self) -> bool:
        """Whether a first start, or a copy, was finished here: a person's work may be in it."""
        return self.mark.is_file() and not self._marked().get("unfinished", False)

    def finish(self) -> None:
        """Ends what `found` began."""
        self.change(screens_port=_some_port())
        self._put(self.mark, {"format": FORMAT})

    def found(self) -> None:
        """The folder itself, with its mark and its rights, before anything is put in it. What a
        first start left that was cut goes: nobody has worked in it."""
        if self.made():
            raise FolderError("bad_place", "This folder already holds projects. Choose a new one.")
        faults = [] if self.mark.is_file() else place_faults(self.home, self.program)
        if faults:
            raise FolderError(
                "bad_place", f"This folder cannot hold your projects: {'; '.join(faults)}."
            )
        self.home.mkdir(parents=True, exist_ok=True)
        # The mark first: a start that was cut is taken up again here, and not refused.
        self._put(self.mark, {"format": FORMAT, "unfinished": True})
        only_this_person(self.home)
        for name in ("logs", "window", "backups"):
            (self.home / name).mkdir(exist_ok=True)
        self.empty()

    def empty(self) -> None:
        """Takes away what an unfinished first start or copy has made."""
        if self.made():
            raise LocalError("a finished data folder is never emptied")
        if self.running():
            self.stop()
        for made in (self.settings_file, self.home / "initdb.pw"):
            made.unlink(missing_ok=True)
        for part in (self.data, self.files):
            shutil.rmtree(_long(part), ignore_errors=True)

    @staticmethod
    def newer() -> FolderError:
        return FolderError(
            "newer_data",
            "These projects were last opened by a newer version of Arcazar. Nothing was changed."
            " Install the newer version, then open them.",
        )

    def configuration(self) -> str:
        return super().configuration() + "".join(f"{k} = {v}\n" for k, v in DURABLE.items())

    def start(self) -> None:
        """Starts the database. Its port is its own affair, so a taken one is changed."""
        if not self.running() and not _free(self.read("port")):
            self.change(port=_some_port())
        super().start()

    def durable(self) -> list[str]:
        """The settings of `DURABLE` that the running database does not have."""
        have = {k: _sql(self.dsn(), f"SHOW {k}")[0][k] for k in DURABLE}
        return [f"{k} is {have[k]}" for k, wanted in DURABLE.items() if have[k] != wanted]

    # What else `settings.json` keeps.

    def read(self, name: str) -> Any:
        return self._settings().get(name)

    def begin_settings(self, port: int, passwords: dict[str, str]) -> None:
        self._put(self.settings_file, {"port": port, "passwords": passwords})

    def change(self, **values: Any) -> None:
        self._put(self.settings_file, {**self._settings(), **values})

    @staticmethod
    def _put(file: Path, values: dict[str, Any]) -> None:
        """Writes a file anew, whole or not at all, for this person alone."""
        beside = file.with_suffix(".new")
        fd = os.open(beside, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
        with os.fdopen(fd, "w", encoding="utf-8") as out:
            out.write(json.dumps(values, indent=1, ensure_ascii=False))
            out.flush()
            os.fsync(out.fileno())
        beside.replace(file)
