"""B1.22: the data folder of the installed application (`localdb.folder`), V7 to V9 and V5's part
that needs no window."""

import json
import os
import stat
import subprocess
import sys
from collections.abc import Iterator
from pathlib import Path
from typing import Any

import pytest
from localdb import LocalError, _sql
from localdb.folder import (
    DURABLE,
    FREE_BYTES,
    PORTS,
    Disk,
    Folder,
    FolderError,
    disk_of,
    only_this_person,
    place_faults,
)

GOOD = Disk("fixed", "NTFS", FREE_BYTES)


def faults(folder: Path, disk: Disk = GOOD, in_step: Any = (), program: Any = None) -> list[str]:
    return place_faults(folder, program, disk=lambda _: disk, in_step=lambda: list(in_step))


def test_v8_a_good_place_has_no_fault_and_nothing_is_made(tmp_path: Path) -> None:
    assert faults(tmp_path / "Arcazar") == []
    assert list(tmp_path.iterdir()) == []


@pytest.mark.parametrize(
    ("disk", "says"),
    [
        (Disk("network", "NTFS", FREE_BYTES), "on a network"),
        (Disk("network", "", FREE_BYTES), "on a network"),
        (Disk("removable", "NTFS", FREE_BYTES), "can be taken out"),
        (Disk("other", "NTFS", FREE_BYTES), "can be taken out"),
        (Disk("fixed", "exFAT", FREE_BYTES), "must be NTFS"),
        (Disk("fixed", "NTFS", FREE_BYTES - 1), "2 GB are needed"),
    ],
)
def test_v8_each_disk_is_refused_with_its_own_reason(tmp_path: Path, disk: Disk, says: str) -> None:
    found = faults(tmp_path / "Arcazar", disk)
    assert len(found) == 1 and says in found[0]


def test_v8_a_folder_kept_in_step_is_refused_by_its_service(tmp_path: Path) -> None:
    for name, service in (
        ("OneDrive - Office", "OneDrive"),
        ("Dropbox (Personal)", "Dropbox"),
        ("My Drive", "Google Drive"),
    ):
        found = faults(tmp_path / name / "Arcazar")
        assert len(found) == 1 and service in found[0]
    # One with a name of its own, which the service itself tells us of.
    found = faults(tmp_path / "work" / "Arcazar", in_step=[("Dropbox", tmp_path / "work")])
    assert len(found) == 1 and "Dropbox" in found[0]
    assert faults(tmp_path / "Dropboxes" / "Arcazar") == []


def test_v8_dropbox_tells_where_its_folder_is(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    from localdb.folder import kept_in_step

    for name in ("OneDrive", "OneDriveConsumer", "OneDriveCommercial", "LOCALAPPDATA"):
        monkeypatch.delenv(name, raising=False)
    monkeypatch.setenv("APPDATA", str(tmp_path))
    assert kept_in_step() == []
    (tmp_path / "Dropbox").mkdir()
    listed = tmp_path / "Dropbox" / "info.json"
    listed.write_text(json.dumps({"personal": {"path": "/x"}}), encoding="utf-8")
    monkeypatch.setenv("OneDrive", "/y")
    assert kept_in_step() == [("OneDrive", Path("/y")), ("Dropbox", Path("/x"))]
    listed.write_text("[]", encoding="utf-8")
    assert kept_in_step() == [("OneDrive", Path("/y"))]


def test_v8_the_programs_folder_and_a_folder_with_other_files_are_refused(tmp_path: Path) -> None:
    program = tmp_path / "program"
    found = faults(program / "data", program=program)
    assert len(found) == 1 and "folder of the program" in found[0]
    (tmp_path / "letter.txt").write_text("mine", encoding="utf-8")
    found = faults(tmp_path)
    assert len(found) == 1 and "already holds other files" in found[0]
    assert faults(tmp_path / "letter.txt") == ["it is a file"]
    assert faults(Path("Arcazar")) == ["it is not a whole path"]


def test_v8_several_reasons_are_all_named(tmp_path: Path) -> None:
    assert len(faults(tmp_path / "OneDrive" / "A", Disk("removable", "FAT32", 0))) == 4


def test_the_disk_of_this_machine_is_read(tmp_path: Path) -> None:
    disk = disk_of(tmp_path / "not" / "there" / "yet")
    assert disk.kind == "fixed" and disk.system == "NTFS" and disk.free > 0


@pytest.fixture
def folder(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Iterator[Folder]:
    import localdb.folder

    monkeypatch.setattr(localdb.folder, "disk_of", lambda _: GOOD)
    made = Folder(tmp_path / "परीक्षा one")
    try:
        yield made
    finally:
        made.stop()


@pytest.mark.database
def test_v9_the_first_start_makes_a_folder_that_writes_safely(folder: Folder) -> None:
    steps: list[str] = []
    folder.open(steps.append)
    assert steps == ["making", "database", "tables"]
    assert folder.durable() == []
    assert json.loads(folder.mark.read_text(encoding="utf-8")) == {"format": 1}
    assert PORTS[0] <= folder.read("screens_port") <= PORTS[1]
    assert folder.log.is_file()
    if sys.platform != "win32":
        assert stat.S_IMODE(folder.home.stat().st_mode) == 0o700
        assert stat.S_IMODE(folder.settings_file.stat().st_mode) == 0o600
    # The next start makes nothing, and keeps the address of the screens.
    port = folder.read("screens_port")
    folder.stop()
    steps.clear()
    folder.open(steps.append)
    assert steps == ["database", "tables"] and folder.read("screens_port") == port


def test_v8_a_name_in_windows_older_letters_is_read(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    asked: list[list[str]] = []

    def windows(command: list[str], **_: object) -> subprocess.CompletedProcess[bytes]:
        asked.append(command)
        told = '"home\\josé","S-1-5-21-7-8-9-1001"\r\n'.encode("cp850")
        return subprocess.CompletedProcess(command, 0, told, b"")

    monkeypatch.setattr("localdb.folder.sys.platform", "win32")
    monkeypatch.setattr("localdb.folder.subprocess.run", windows)
    only_this_person(tmp_path)
    # What stood on the folder itself goes first, such as the administrators.
    assert asked[1][-1] == "/reset"
    assert "*S-1-5-21-7-8-9-1001:(OI)(CI)F" in asked[2]


@pytest.mark.database
def test_v9_a_database_that_is_not_durable_is_refused(folder: Folder) -> None:
    folder.open()
    for name in DURABLE:
        other = "open_sync" if name == "wal_sync_method" else "off"
        _sql(folder.dsn(), f"ALTER SYSTEM SET {name} = {other}")
        folder.stop()
        with pytest.raises(
            FolderError, match=f"write safely to disk.*{name} is {other}"
        ) as refused:
            folder.open()
        assert refused.value.code == "infra.localdb.not_durable"
        assert not folder.running()
        folder.start()
        _sql(folder.dsn(), f"ALTER SYSTEM RESET {name}")
        folder.stop()
        folder.open()


@pytest.mark.database
def test_newer_data_are_refused_and_left_as_they_were(folder: Folder) -> None:
    folder.open()
    _sql(
        folder.dsn("arcazar_owner"),
        "INSERT INTO migrations.applied (name, checksum) VALUES ('9999_later.sql', 'x')",
    )
    folder.stop()
    with pytest.raises(FolderError, match="newer version of Arcazar. Nothing was changed"):
        folder.open()
    assert not folder.running()
    folder.mark.write_text('{"format": 2}', encoding="utf-8")
    with pytest.raises(FolderError) as refused:
        folder.open()
    assert refused.value.code == "infra.localdb.newer_data"


@pytest.mark.database
def test_a_taken_port_of_the_database_is_changed(folder: Folder) -> None:
    import socket

    folder.open()
    folder.stop()
    before = folder.read("port")
    with socket.socket() as other:
        if sys.platform != "win32":
            other.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        other.bind(("127.0.0.1", before))
        other.listen()
        folder.open()
        assert folder.read("port") != before
        assert folder.status()["migrations"]


@pytest.mark.database
def test_a_first_start_that_was_cut_is_taken_up_again(folder: Folder) -> None:
    folder.home.mkdir(parents=True)
    folder.mark.write_text('{"format": 1, "unfinished": true}', encoding="utf-8")
    folder.data.mkdir()
    (folder.data / "half").write_text("", encoding="utf-8")
    folder.open()
    assert folder.durable() == []
    # Its settings gone afterwards, the folder is never taken for an unfinished one.
    folder.stop()
    folder.settings_file.unlink()
    with pytest.raises(LocalError, match="settings.json is missing"):
        folder.open()
    with pytest.raises(LocalError, match="already holds projects"):
        folder.found()
    with pytest.raises(LocalError, match="never emptied"):
        folder.empty()
    assert (folder.data / "PG_VERSION").is_file()


def test_a_bad_place_is_refused_before_anything_is_made(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    (tmp_path / "letter.txt").write_text("mine", encoding="utf-8")
    with pytest.raises(LocalError, match="This folder cannot hold your projects: .*other files"):
        Folder(tmp_path).open()
    assert os.listdir(tmp_path) == ["letter.txt"]
