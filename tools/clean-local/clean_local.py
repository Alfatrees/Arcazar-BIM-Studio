#!/usr/bin/env python3
"""Cleans this computer of what earlier work left behind (D-131 item 8). `just clean-local`.

    clean_local.py            does it, and prints each thing done or kept, with why
    clean_local.py --dry-run  only prints

Five kinds of leftovers, each removed only when nothing can be lost:

- Work folders beside the repository named `wt-*` (agent worktrees). A registered worktree goes
  when it has no unsaved change and its commit is on GitHub (on a remote branch). A folder that is
  no longer a git checkout goes when it holds nothing but `node_modules`. Any other is kept and
  named, for a person to look at.
- Copies of the repository made for helper agents in `.claude/worktrees/` (B0.6a). A registered
  worktree follows the rule above. A copy that git has let go of goes when every file in it,
  outside build and dependency folders, is already in the repository's history.
- Old copies in the Rust build folder `target/debug/build/` (B0.6a): cargo keeps one copy per
  build of each program and never removes the old ones. Kept: the newest copy of each program,
  and every copy younger than half a day; nothing current is rebuilt.
- Local branches whose GitHub branch is gone (merged and deleted by `just merge`), unless checked
  out somewhere.
- Test database servers (PostgreSQL) whose parent program has ended: the leak of B0.18 (D-130,
  backlog 74). Only those whose data folder is in the system's temporary folder; the permanent
  local database (`data/`, `just db-start`) is never touched. Also a database's worker process
  (`--forkchild`) whose own server has ended: it serves nothing.
"""

import argparse
import hashlib
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
from collections.abc import Iterable
from dataclasses import dataclass
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[2]
FOLDER_PREFIX = "wt-"
AGENT_COPIES = ROOT / ".claude" / "worktrees"
BUILD_COPIES = ROOT / "target" / "debug" / "build"
KEEP_DAYS = 0.5
# Rebuilt or reinstalled on demand; never hold work.
BUILT = {
    "target",
    "node_modules",
    ".venv",
    "__pycache__",
    ".mypy_cache",
    ".ruff_cache",
    ".pytest_cache",
    "dist",
    "dist-dev",
    "test-results",
    "playwright-report",
    "wasm",
}


@dataclass(frozen=True)
class Verdict:
    path: Path
    remove: bool
    why: str


def git(*args: str, cwd: Path = ROOT) -> subprocess.CompletedProcess[str]:
    return subprocess.run(["git", *args], cwd=cwd, capture_output=True, text=True, check=False)


# --- Work folders ------------------------------------------------------------------------------


def only_node_modules(folder: Path) -> bool:
    """Whether `folder` holds no file outside `node_modules` folders (empty folders aside)."""
    for path in folder.iterdir():
        if path.name == "node_modules":
            continue
        if path.is_file() or path.is_symlink():
            return False
        if path.is_dir() and not only_node_modules(path):
            return False
    return True


def folder_verdict(folder: Path, registered: set[Path]) -> Verdict:
    """Whether a `wt-*` folder may go, and why."""
    if folder.resolve() not in registered:
        if (folder / ".git").exists():
            return Verdict(
                folder, False, "a git checkout that is not a worktree of this repository"
            )
        if only_node_modules(folder):
            return Verdict(folder, True, "no longer a git checkout; only node_modules is left")
        return Verdict(folder, False, "not a git checkout, and it holds files: look at it")
    if git("status", "--porcelain", cwd=folder).stdout.strip():
        return Verdict(folder, False, "has unsaved changes")
    if not git("branch", "-r", "--contains", "HEAD", cwd=folder).stdout.strip():
        return Verdict(folder, False, "its commit is not on GitHub")
    return Verdict(folder, True, "a worktree with nothing unsaved; its commit is on GitHub")


def registered_worktrees() -> set[Path]:
    paths = set()
    for line in git("worktree", "list", "--porcelain").stdout.splitlines():
        if line.startswith("worktree "):
            paths.add(Path(line.removeprefix("worktree ")).resolve())
    return paths


def folders(act: bool) -> None:
    registered = registered_worktrees()
    for folder in sorted(ROOT.parent.glob(FOLDER_PREFIX + "*")):
        if not folder.is_dir():
            continue
        v = folder_verdict(folder, registered)
        print(f"{'remove' if v.remove else 'keep  '}  {folder.name}: {v.why}")
        if v.remove and act:
            if folder.resolve() in registered:
                git("worktree", "remove", "--force", str(folder))
            shutil.rmtree(folder, ignore_errors=True)
    if act:
        git("worktree", "prune")


# --- Helper agents' copies ----------------------------------------------------------------------


def blob_id(data: bytes) -> str:
    """Git's identity of a file's content."""
    return hashlib.sha1(b"blob %d\0" % len(data) + data).hexdigest()


def saved(data: bytes, blobs: set[str]) -> bool:
    """Whether this content is in the history, as written or with Windows line endings undone."""
    return blob_id(data) in blobs or blob_id(data.replace(b"\r\n", b"\n")) in blobs


def history_blobs() -> set[str]:
    return set(git("rev-list", "--objects", "--all").stdout.split())


def unsaved_files(folder: Path, blobs: set[str]) -> list[str]:
    out = []
    for dirpath, dirnames, filenames in os.walk(folder):
        dirnames[:] = [d for d in dirnames if d not in BUILT and d != ".git"]
        for name in filenames:
            path = Path(dirpath) / name
            try:
                if not saved(path.read_bytes(), blobs):
                    out.append(str(path.relative_to(folder)))
            except OSError:
                out.append(str(path.relative_to(folder)))
    return out


def agent_verdict(folder: Path, registered: set[Path], blobs: set[str]) -> Verdict:
    """Whether a helper agent's copy may go, and why."""
    if folder.resolve() in registered or (folder / ".git").exists():
        if folder.resolve() not in registered:
            return Verdict(
                folder, False, "a git checkout that is not a worktree of this repository"
            )
        return folder_verdict(folder, registered)
    left = unsaved_files(folder, blobs)
    if left:
        return Verdict(folder, False, f"holds {len(left)} file(s) not in git, e.g. {left[0]}: look")
    return Verdict(folder, True, "no longer a git checkout; every file is in the history")


def agent_copies(act: bool) -> None:
    if not AGENT_COPIES.is_dir():
        return
    registered = registered_worktrees()
    blobs = history_blobs()
    for folder in sorted(p for p in AGENT_COPIES.iterdir() if p.is_dir()):
        v = agent_verdict(folder, registered, blobs)
        print(f"{'remove' if v.remove else 'keep  '}  .claude/worktrees/{folder.name}: {v.why}")
        if v.remove and act:
            if folder.resolve() in registered:
                git("worktree", "remove", "--force", str(folder))
            shutil.rmtree(folder, ignore_errors=True)


# --- Old build copies ---------------------------------------------------------------------------


def _unit(copy: Path) -> str:
    """The program a build copy is of: its fingerprint's name."""
    for found in (copy / "fingerprint").glob("*.json"):
        return found.name
    return copy.name


def old_build_copies(root: Path, now: float, keep_days: float = KEEP_DAYS) -> list[Path]:
    """The copies under `root/<crate>/<hash>/` that are neither the newest of their program nor
    younger than `keep_days`."""
    cut = now - keep_days * 86400
    out: list[Path] = []
    for crate in (c for c in root.iterdir() if c.is_dir()):
        copies = [(c.stat().st_mtime, _unit(c), c) for c in crate.iterdir() if c.is_dir()]
        newest: dict[str, tuple[float, Path]] = {}
        for mtime, unit, c in copies:
            if unit not in newest or newest[unit][0] < mtime:
                newest[unit] = (mtime, c)
        keep = {c for _, c in newest.values()}
        out += [c for mtime, _, c in copies if c not in keep and mtime < cut]
    return out


def _size(paths: Iterable[Path]) -> int:
    total = 0
    for p in paths:
        for dirpath, _, filenames in os.walk(p):
            for name in filenames:
                try:
                    total += (Path(dirpath) / name).stat().st_size
                except OSError:
                    pass
    return total


def build_copies(act: bool) -> None:
    if not BUILD_COPIES.is_dir():
        return
    gone = old_build_copies(BUILD_COPIES, time.time())
    print(
        f"remove  {len(gone)} old build copies ({_size(gone) / 2**30:.1f} GB) in target/debug/build"
    )
    if act:
        for c in gone:
            shutil.rmtree(c, ignore_errors=True)


# --- Branches ----------------------------------------------------------------------------------


def gone_branches(listing: str) -> list[str]:
    """The branches of `git branch -vv` output whose upstream is gone and that are not checked out
    here (`*`) or in another worktree (`+`)."""
    out = []
    for line in listing.splitlines():
        if line[:1] in "*+" or ": gone]" not in line:
            continue
        out.append(line[2:].split()[0])
    return out


def branches(act: bool) -> None:
    for branch in gone_branches(git("branch", "-vv").stdout):
        print(f"remove  branch {branch}: its GitHub branch is gone")
        if act:
            git("branch", "-D", branch)


# --- Test databases ----------------------------------------------------------------------------


def stale_databases(processes: list[dict[str, Any]], temp: str) -> list[dict[str, Any]]:
    """The PostgreSQL servers (`postgres` started with `-D <folder>`) whose folder is in `temp`
    and whose parent process no longer runs (their workers end with them), and the workers
    (`--forkchild`) whose server no longer runs."""
    alive = {p["pid"] for p in processes}
    temp = temp.replace("\\", "/").lower().rstrip("/") + "/"
    out = []
    for p in processes:
        line = (p.get("cmdline") or "").replace("\\", "/").lower()
        name = (p.get("name") or "").lower()
        if not name.startswith("postgres"):
            continue
        if "--forkchild" in line:
            if p["ppid"] not in alive:
                out.append(p)
            continue
        if " -d " not in f" {line} ":
            continue
        folder = line.split(" -d ", 1)[1].strip().strip('"')
        if folder.startswith(temp) and p["ppid"] not in alive:
            out.append(p)
    return out


def running_processes() -> list[dict[str, Any]]:
    if sys.platform == "win32":
        script = (
            "Get-CimInstance Win32_Process | Select-Object "
            "@{n='pid';e={$_.ProcessId}},@{n='ppid';e={$_.ParentProcessId}},"
            "@{n='name';e={$_.Name}},@{n='cmdline';e={$_.CommandLine}} | ConvertTo-Json -Compress"
        )
        answer = subprocess.run(
            ["powershell", "-NoProfile", "-Command", script],
            capture_output=True,
            text=True,
            check=True,
        )
        found = json.loads(answer.stdout or "[]")
        return found if isinstance(found, list) else [found]
    answer = subprocess.run(
        ["ps", "-eo", "pid=,ppid=,comm=,args="], capture_output=True, text=True, check=True
    )
    out = []
    for line in answer.stdout.splitlines():
        pid, ppid, name, *args = line.split(None, 3)
        out.append({"pid": int(pid), "ppid": int(ppid), "name": name, "cmdline": " ".join(args)})
    return out


def databases(act: bool) -> None:
    stale = stale_databases(running_processes(), tempfile.gettempdir())
    for p in stale:
        print(f"stop    test database process {p['pid']}: its parent program has ended")
        if act:
            if sys.platform == "win32":
                subprocess.run(
                    ["taskkill", "/PID", str(p["pid"]), "/T", "/F"],
                    capture_output=True,
                    check=False,
                )
            else:
                subprocess.run(["kill", str(p["pid"])], check=False)
    if not stale:
        print("no leftover test database process")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--dry-run", action="store_true", help="only print what would be done")
    act = not parser.parse_args().dry_run
    # What GitHub holds now, before a folder's commit is looked for there.
    git("fetch", "--prune", "--quiet")
    folders(act)
    agent_copies(act)
    build_copies(act)
    branches(act)
    databases(act)
    return 0


if __name__ == "__main__":
    sys.exit(main())
