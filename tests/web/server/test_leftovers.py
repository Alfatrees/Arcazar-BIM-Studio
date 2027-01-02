"""Test runs leave nothing behind (owner's answer of 2026-12-21).

Found on the development laptop: 1,028 folders of earlier runs (3.07 GB) and 13 database
processes with no parent. Two causes: a folder whose paths run past Windows' 260 characters
(a report's stored path) could not be removed, the failure ignored; and a test database was
killed rather than shut down, so its helper processes ran on and a client still connected saw
"the database system is in recovery mode".
"""

import os
import signal
import subprocess
import sys
import time
from pathlib import Path

import pytest
from server_kit import ROOT, remove_folder
from web.server.harness import FOLDER_PREFIX, Database, _remove_stale_folders


def _long(path: Path) -> str:
    return "\\\\?\\" + str(path) if sys.platform == "win32" else str(path)


def test_a_folder_with_paths_past_260_characters_is_removed(tmp_path: Path) -> None:
    folder = tmp_path / "run"
    deep = folder
    while len(str(deep)) < 300:
        deep = deep / ("d" * 40)
    os.makedirs(_long(deep))
    with open(_long(deep / "report.pdf"), "wb") as f:
        f.write(b"%PDF-")
    remove_folder(folder)
    assert not os.path.exists(_long(folder))


def _postgres(pid: int) -> bool:
    if sys.platform == "win32":
        out = subprocess.run(
            ["tasklist", "/FI", f"PID eq {pid}", "/NH"], capture_output=True, text=True, check=False
        ).stdout
        return "postgres" in out
    return Path(f"/proc/{pid}").exists()


@pytest.mark.database
def test_a_database_left_by_a_killed_run_is_shut_down_and_its_folder_removed() -> None:
    # A run killed by force (as Playwright ends its web server): the database and its folder
    # are left. The next run's start stops that database properly and removes the folder.
    left = Database()
    left.log.close()  # the killed run's own files close with it
    pid = left.process.pid
    folder = left.folder
    assert folder.name.startswith(FOLDER_PREFIX)
    old = time.time() - 3600
    os.utime(folder, (old, old))
    _remove_stale_folders()
    # The database has ended (`wait` also collects it, as Linux needs before it is gone).
    left.process.wait(timeout=30)
    assert not _postgres(pid)
    assert not folder.exists()


@pytest.mark.database
def test_a_database_stopped_at_the_end_of_a_run_shuts_down_cleanly() -> None:
    # Stopped properly ("fast"), not killed: its log says so, and no helper is left.
    db = Database()
    log = db.folder / "server.log"
    db.stop(keep_log=True)
    text = log.read_text(encoding="utf-8", errors="replace")
    assert "database system is shut down" in text, text[-1500:]
    assert "recovery" not in text.split("database system is ready")[-1]
    remove_folder(db.folder)


RUNS = {
    # As Playwright's web server starts it, and as the database tests of pytest do.
    "harness": "from web.server.harness import Database; d = Database(); f = d.folder",
    "pytest": "from server_kit import pg_cluster; c = pg_cluster.__wrapped__(); next(c); f = folder()",
}


@pytest.mark.database
@pytest.mark.parametrize("kind", RUNS)
def test_a_run_killed_by_force_leaves_no_database_and_no_folder(kind: str, tmp_path: Path) -> None:
    # B1.31 R24 (backlog 74): the whole run is killed, as Playwright and a cancelled job do it.
    # Nobody starts a next run that would clean up: it is gone within seconds by itself.
    code = f"""
import sys, tempfile, time
from pathlib import Path
sys.path.insert(0, {str(ROOT / "tests")!r})
tempfile.tempdir = {str(tmp_path)!r}
folder = lambda: next(Path(tempfile.tempdir).glob("arcazar-pg-*"))
{RUNS[kind]}
print((f / "data" / "postmaster.pid").read_text().split()[0], flush=True)
time.sleep(600)
"""
    run = subprocess.Popen(
        [sys.executable, "-c", code], stdout=subprocess.PIPE, text=True, start_new_session=True
    )
    assert run.stdout is not None
    pid = int(run.stdout.readline())
    assert _postgres(pid)
    if sys.platform == "win32":
        run.kill()
    else:
        os.killpg(run.pid, signal.SIGKILL)
    run.wait(timeout=30)
    deadline = time.monotonic() + 40
    while (_postgres(pid) or any(tmp_path.iterdir())) and time.monotonic() < deadline:
        time.sleep(0.2)
    assert not _postgres(pid)
    assert list(tmp_path.iterdir()) == []


def test_a_link_is_never_followed_or_removed(tmp_path: Path) -> None:
    # Security review of this change: a folder in the shared temporary folder may be a link
    # planted by someone else; removing it must not delete where it points.
    target = tmp_path / "precious"
    target.mkdir()
    (target / "keep.txt").write_text("keep", encoding="utf-8")
    link = tmp_path / "run-link"
    if sys.platform == "win32":
        # A junction: the folder link any Windows account may make.
        subprocess.run(["cmd", "/c", "mklink", "/J", str(link), str(target)], check=True)
    else:
        os.symlink(target, link, target_is_directory=True)
    remove_folder(link)
    assert (target / "keep.txt").exists()
