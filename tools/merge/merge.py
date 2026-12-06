#!/usr/bin/env python3
"""Merges a pull request, and refuses one whose checks are not all green.

    merge.py <pull request number>
    merge.py --checks-file <file> --dry-run

This is the only way a pull request is merged (decision D-017). It refuses when any check
failed, is still running or was cancelled, and when no check ran at all. Otherwise it
squash-merges exactly the commit whose checks it read, and deletes the branch.
"""

import argparse
import json
import shutil
import subprocess
import sys
from pathlib import Path
from typing import Any

PASSING = {"pass", "skipping"}


def refusals(checks: list[dict[str, Any]]) -> list[str]:
    """The reasons a pull request with these checks may not be merged."""
    if not checks:
        return ["no check has run on this pull request"]
    return [
        f"{check['name']} is {check['bucket']}"
        for check in checks
        if check["bucket"] not in PASSING
    ]


def _gh(*args: str, check: bool = True) -> str:
    exe = shutil.which("gh") or "gh"
    done = subprocess.run(
        [exe, *args], capture_output=True, text=True, encoding="utf-8", check=False
    )
    if check and done.returncode != 0:
        sys.exit(f"gh {' '.join(args)} failed:\n{done.stdout}{done.stderr}")
    return done.stdout


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("number", nargs="?")
    parser.add_argument("--checks-file", type=Path)
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()
    if args.checks_file:
        checks = json.loads(args.checks_file.read_text(encoding="utf-8"))
        head = ""
    elif args.number:
        head = json.loads(_gh("pr", "view", args.number, "--json", "headRefOid"))["headRefOid"]
        checks = json.loads(
            _gh("pr", "checks", args.number, "--json", "name,bucket", check=False) or "[]"
        )
    else:
        parser.error("give a pull request number")
    reasons = refusals(checks)
    if reasons:
        print("merge refused:")
        for reason in reasons:
            print("  ", reason)
        return 1
    print(f"all {len(checks)} checks are green")
    if args.dry_run or not args.number:
        return 0
    print(
        _gh("pr", "merge", args.number, "--squash", "--delete-branch", "--match-head-commit", head)
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
