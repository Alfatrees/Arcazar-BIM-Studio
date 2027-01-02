#!/usr/bin/env python3
"""Merges a pull request, and refuses one whose checks are not all green.

    merge.py <pull request number> [--dry-run]
    merge.py --checks-file <file> --dry-run

This is the only way a pull request is merged (decision D-017). It refuses when any check
failed, is still running or was cancelled, when no check ran at all, and when one of the
required pipeline jobs is missing or was skipped. It refuses a branch that lacks the latest main
(B1.31 R22), so that exactly the files that were tested are merged. A required job may have been
skipped only where the short checks are enough (`tools/changes/green.py`, D-221). Otherwise it
squash-merges exactly the commit whose checks it read, and deletes the branch. It speaks to GitHub
through its plain interface alone, which a cloud session may use.
"""

import argparse
import json
import sys
from pathlib import Path
from typing import Any
from urllib.parse import quote

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "changes"))
import green  # noqa: E402
from common import REQUIRED_CHECKS  # noqa: E402

PASSING = {"pass", "skipping"}
BUCKETS = {
    None: "pending",
    "success": "pass",
    "skipped": "skipping",
    "neutral": "skipping",
    "cancelled": "cancel",
}


def refusals(checks: list[dict[str, Any]], short: bool = False) -> list[str]:
    """The reasons a pull request with these checks may not be merged. With `short`, the short
    checks are enough for it, so a required job may have been skipped."""
    if not checks:
        return ["no check has run on this pull request"]
    # A check can run twice on one commit: the push's run, which may skip it, and the pull
    # request's full run (D-066). Every run of it must pass or skip, and a required one must
    # have passed in at least one.
    buckets: dict[str, list[str]] = {}
    for check in checks:
        buckets.setdefault(check["name"], []).append(check["bucket"])
    reasons = [
        f"{name} is {bucket}"
        for name, found in buckets.items()
        for bucket in found
        if bucket not in PASSING
    ]
    for name in REQUIRED_CHECKS:
        if name not in buckets:
            reasons.append(f"{name} did not run")
        elif "pass" not in buckets[name] and not short:
            reasons.append(f"{name} was skipped")
    return reasons


def read(api: green.Api, number: int) -> tuple[dict[str, Any], list[dict[str, Any]], list[str]]:
    """The pull request, its checks, and the reasons it may not be merged."""
    pull = api(f"/pulls/{number}")
    head = pull["head"]["sha"]
    checks = [
        {"name": name, "bucket": BUCKETS.get(conclusion, "fail")}
        for name, conclusion in green.checks(api, head)
    ]
    reasons = refusals(checks)
    if reasons and not refusals(checks, short=True):
        why = green.short_is_enough(api, number, head)
        if why:
            print(f"the short checks are enough: {why}")
            reasons = []
    if pull["state"] != "open":
        reasons.append("it is not open")
    if pull.get("draft"):
        reasons.append("it is a draft")
    base = pull["base"]["ref"]
    if base != "main":
        reasons.append(f"it goes into {base}, not into main")
    behind = api(f"/compare/{base}...{head}")["behind_by"]
    if behind:
        reasons.append(f"its branch lacks the latest main ({behind} commits): take main in first")
    return pull, checks, reasons


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("number", nargs="?", type=int)
    parser.add_argument("--checks-file", type=Path)
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()
    if args.checks_file:
        checks = json.loads(args.checks_file.read_text(encoding="utf-8"))
        reasons = refusals(checks)
    elif args.number:
        try:
            pull, checks, reasons = read(green.github, args.number)
        except OSError as error:
            sys.exit(str(error))
    else:
        parser.error("give a pull request number")
    if reasons:
        print("merge refused:")
        for reason in reasons:
            print("  ", reason)
        return 1
    print(f"all {len(checks)} checks are green")
    if args.dry_run or not args.number:
        return 0
    head = pull["head"]
    try:
        # GitHub refuses when the branch moved after its checks were read: `sha` names the commit.
        done = green.github(
            f"/pulls/{args.number}/merge",
            *("-X", "PUT", "-f", "merge_method=squash", "-f", f"sha={head['sha']}"),
        )
    except OSError as error:
        print(f"merge refused:\n   {error}")
        return 1
    print(f"merged as {done['sha']}")
    if head["repo"] and head["repo"]["full_name"] == pull["base"]["repo"]["full_name"]:
        try:
            green.github(f"/git/refs/heads/{quote(head['ref'])}", "-X", "DELETE")
        except OSError as error:
            print(f"the branch {head['ref']} is still there: {error}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
