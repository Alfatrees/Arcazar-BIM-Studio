#!/usr/bin/env python3
"""Cleans this computer of what earlier work left behind (D-131 item 8). `just clean-local`.

    clean_local.py            does it, and prints each thing done or kept, with why
    clean_local.py --dry-run  only prints

Three kinds of leftovers, each removed only when nothing can be lost:

- Work folders beside the repository named `wt-*` (agent worktrees). A registered worktree goes
  when it has no unsaved change and its commit is on GitHub (on a remote branch). A folder that is
  no longer a git checkout goes when it holds nothing but `node_modules`. Any other is kept and
  named, for a person to look at.
- Local branches whose GitHub branch is gone (merged and deleted by `just merge`), unless checked
  out somewhere.
- Test database servers (PostgreSQL) whose parent program has ended: the leak of B0.18 (D-130,
  backlog 74). Only those whose data folder is in the system's temporary folder; the permanent
  local database (`data/`, `just db-start`) is never touched. Also a database's worker process
  (`--forkchild`) whose own server has ended: it serves nothing.
"""

import argparse
import json
import shutil
import subprocess
import sys
import tempfile
from dataclasses import dataclass
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[2]
FOLDER_PREFIX = "wt-"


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
    branches(act)
    databases(act)
    return 0


if __name__ == "__main__":
    sys.exit(main())
