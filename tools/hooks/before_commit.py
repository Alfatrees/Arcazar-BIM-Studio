#!/usr/bin/env python3
"""Claude Code hook, before a shell command: when it is a `git commit`, the tests of the modules
the change touches and the secrets scan must pass (D-066, D-076, D-077).

Claude Code passes the command and its folder as JSON on standard input. Only a real
`git commit` is checked; any other command passes at once. The change is read from the folder
the commit runs in (a worktree has its own), as every changed, staged or new file, since a
command such as `git add -A && git commit` stages only after this hook has run. What runs:
- documents alone: the pack check, no tests (D-082);
- files inside known modules (`tools/modules/modules.toml`): the module register check, then the
  quick tests of those modules (D-221). Those that depend on them are tested on the pull request;
- tooling, a file no module owns, or nothing at all: the register check and all quick tests.
The secrets scan runs on every commit. If a step fails, the commit is refused and the end of its
output is shown. Exit code 2 refuses.

In a cloud session git itself starts this check (`tools/cloud/pre-commit`), because threads of a
project run no hook of Claude Code (B1.31 R19). Claude Code's own call then steps back, so that
nothing runs twice.
"""

import importlib.util
import json
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]

_spec = importlib.util.spec_from_file_location("changes", ROOT / "tools/changes/changes.py")
assert _spec is not None and _spec.loader is not None
changes = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(changes)
_spec = importlib.util.spec_from_file_location("modules", ROOT / "tools/modules/modules.py")
assert _spec is not None and _spec.loader is not None
modules = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(modules)

QUICK = ("the quick tests", ["just", "test"])
PACK = ("the pack check", ["uv", "run", "python", "tools/pack-check/pack_check.py"])
REGISTER = ("the module register", ["uv", "run", "python", "tools/modules/modules.py", "check"])
QUICK_MARKER = "not slow and not database and not speed"
# pytest's code when every test of a file is filtered out by the marker: not a failure.
NO_TESTS = 5
SECRETS = (
    "the secrets scan",
    [
        "gitleaks",
        "git",
        "--pre-commit",
        "--staged",
        "--no-banner",
        "--config",
        ".gitleaks.toml",
        ".",
    ],
)

_HEREDOC = re.compile(r"<<-?\s*['\"]?(\w+)['\"]?[^\n]*\n.*?\n\1\b", re.DOTALL)
_QUOTED = re.compile(r"'[^']*'|\"(?:\\.|[^\"\\])*\"")
_COMMIT = re.compile(r"(?:^|&&|\|\||[;|\n(])\s*git(?:\s+-[cC]\s+\S+)*\s+commit\b")


def is_commit(command: str) -> bool:
    """Whether the shell command runs `git commit`, ignoring text inside heredocs and quotes."""
    bare = _QUOTED.sub("''", _HEREDOC.sub("", command))
    return _COMMIT.search(bare) is not None


def steps(files: list[str]) -> list[tuple[str, list[str]]]:
    """The checks a change to these files needs, in order (D-076, D-077).

    Documents alone: the secrets scan. Files inside known modules: the register check, then the
    quick tests of those modules; the full suite on the pull request tests those that depend on
    them (D-221). Tooling, a file no module owns, or no files at all: the register check and
    every quick test."""
    code = [f for f in files if changes.area(f) != "docs"]
    if files and not code:
        return [PACK, SECRETS]
    mods = modules.load(modules.REGISTER)
    owners = {modules.owner(mods, f) for f in code}
    if not code or None in owners or "infra.pipeline" in owners:
        return [REGISTER, QUICK, SECRETS]
    return [REGISTER, *modules.quick_steps(mods, owners, QUICK_MARKER, own=True), SECRETS]


def changed(folder: Path) -> list[str]:
    """Every changed, staged or new file under the repository holding `folder`."""
    done = subprocess.run(
        ["git", "-C", str(folder), "status", "--porcelain", "--untracked-files=all"],
        capture_output=True,
        text=True,
        encoding="utf-8",
        check=False,
    )
    return parse_status(done.stdout.splitlines())


def parse_status(lines: list[str]) -> list[str]:
    """The paths of `git status --porcelain` lines. A rename "XY old -> new" counts both paths, so a
    file moved out of a module still runs that module's tests (D-080)."""
    out: list[str] = []
    for line in lines:
        if line:
            out += [part.strip('"') for part in line[3:].split(" -> ")]
    return out


def top(folder: Path) -> Path:
    done = subprocess.run(
        ["git", "-C", str(folder), "rev-parse", "--show-toplevel"],
        capture_output=True,
        text=True,
        encoding="utf-8",
        check=False,
    )
    return Path(done.stdout.strip()) if done.returncode == 0 else ROOT


def git_checks(folder: Path) -> bool:
    """Whether git itself starts this check in `folder`, as in a cloud session."""
    done = subprocess.run(
        ["git", "-C", str(folder), "rev-parse", "--git-path", "hooks/pre-commit"],
        capture_output=True,
        text=True,
        check=False,
    )
    return done.returncode == 0 and (folder / done.stdout.strip()).is_file()


def environment(step: list[str]) -> dict[str, str]:
    """Git tells its hooks which repository they serve. Only the secrets scan may hear it: a test
    that makes a repository of its own would work on ours instead."""
    if step[0] == "gitleaks":
        return dict(os.environ)
    return {k: v for k, v in os.environ.items() if not k.startswith("GIT_") or "SSL" in k}


def main() -> int:
    by_git = "--git" in sys.argv[1:]
    try:
        event = {} if by_git else json.loads(sys.stdin.read() or "{}")
    except json.JSONDecodeError:
        event = {}
    command = str(event.get("tool_input", {}).get("command", ""))
    if command and not is_commit(command):
        return 0
    folder = top(Path(event.get("cwd") or ROOT))
    if not by_git and git_checks(folder):
        return 0
    for name, step in steps(changed(folder)):
        exe = shutil.which(step[0])
        if exe is None:
            print(f"Commit refused: {step[0]} is not installed. Run `just setup`.", file=sys.stderr)
            return 2
        done = subprocess.run(
            [exe, *step[1:]],
            cwd=folder,
            env=environment(step),
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            check=False,
        )
        if done.returncode != 0 and not (
            step[:3] == ["uv", "run", "pytest"] and done.returncode == NO_TESTS
        ):
            tail = "\n".join((done.stdout + done.stderr).splitlines()[-40:])
            print(f"Commit refused: {name} failed.\n{tail}", file=sys.stderr)
            return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())
