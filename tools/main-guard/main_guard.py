#!/usr/bin/env python3
"""Main guard: every commit on main came from a merged pull request with green checks.

    main_guard.py --range <before>..<after> [--baseline <commit>] [--repo <folder>]
                  [--pulls-file <file>]

GitHub's free plan does not lock the main branch of a private repository, so this job
checks afterwards (decision D-017). For each new commit on main it asks GitHub which
merged pull request brought it, and whether every check on that pull request passed.
It fails and names each commit that did not arrive that way. "Passed" means that no
check failed and that each pipeline job required when it was merged succeeded (D-032). When `<before>` is empty, all
zeros or unknown (the nightly run, a forced push), it reads from `--baseline` instead.

With `--pulls-file` the answers are read from a JSON file instead of GitHub, in the form
`{"<commit>": {"number": 7, "merged": true, "checks": "green"}}`. The self-test uses this.
"""

import argparse
import json
import os
import shutil
import subprocess
import sys
from collections.abc import Mapping
from pathlib import Path
from typing import Any

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "changes"))
import green as proof  # noqa: E402
from common import report, required_checks  # noqa: E402

GREEN = {"success", "skipped", "neutral"}


def _out(*cmd: str) -> str:
    exe = shutil.which(cmd[0]) or cmd[0]
    return subprocess.run(
        [exe, *cmd[1:]], capture_output=True, text=True, encoding="utf-8", check=True
    ).stdout


def all_green(runs: Mapping[str, str | None], merged_at: str | None = None) -> bool:
    """True when no check failed and every pipeline job required when the pull request was
    merged (`merged_at`, UTC; now when not given) succeeded (D-032)."""
    return all(conclusion in GREEN for conclusion in runs.values()) and all(
        runs.get(name) == "success" for name in required_checks(merged_at)
    )


def combine(runs: Any) -> dict[str, str | None]:
    """One conclusion per check from `(name, conclusion)` pairs. A check can run twice on one
    commit: the push's run, which may skip it, and the pull request's full run (D-066). As
    `just merge` does: a run that failed or has not finished (no conclusion) wins, then a passed
    one, then the first of the others (skipped or neutral)."""
    found: dict[str, list[str | None]] = {}
    for name, conclusion in runs:
        found.setdefault(name, []).append(conclusion)
    combined: dict[str, str | None] = {}
    for name, conclusions in found.items():
        bad = [c for c in conclusions if c not in GREEN]
        combined[name] = (
            bad[0] if bad else ("success" if "success" in conclusions else conclusions[0])
        )
    return combined


def short_was_enough(pull: Mapping[str, Any]) -> bool:
    """Whether the pull request owed the short checks alone (D-221), by the rules of `just merge`."""
    try:
        return proof.short_is_enough(proof.github, pull["number"], pull["head"]["sha"]) is not None
    except OSError, KeyError, TypeError, ValueError:
        return False


def from_github(commit: str) -> dict[str, Any] | None:
    """What GitHub knows about the pull request that brought `commit` to main."""
    repo = os.environ["GITHUB_REPOSITORY"]
    pulls = json.loads(_out("gh", "api", f"repos/{repo}/commits/{commit}/pulls"))
    merged = [
        pull for pull in pulls if pull.get("merged_at") and pull.get("merge_commit_sha") == commit
    ]
    if not merged:
        return None
    pull = merged[0]
    lines = _out(
        "gh",
        "api",
        f"repos/{repo}/commits/{pull['head']['sha']}/check-runs",
        "--paginate",
        "--jq",
        ".check_runs[] | [.name, .conclusion] | @json",
    ).splitlines()
    runs = combine(map(json.loads, lines))
    green = all_green(runs, pull["merged_at"]) or (
        all(c in GREEN for c in runs.values()) and short_was_enough(pull)
    )
    return {"number": pull["number"], "merged": True, "checks": "green" if green else "red"}


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--range", required=True, dest="commits")
    parser.add_argument("--baseline", help="read from this commit when the range is unusable")
    parser.add_argument("--repo", type=Path, default=Path.cwd())
    parser.add_argument("--pulls-file", type=Path)
    args = parser.parse_args()
    before, _, after = args.commits.partition("..")
    usable = (
        bool(before.strip("0"))
        and subprocess.run(
            [shutil.which("git") or "git", "-C", str(args.repo), "cat-file", "-e", before],
            capture_output=True,
            check=False,
        ).returncode
        == 0
    )
    if not usable:
        if not args.baseline:
            return report("main guard", [f"the range {args.commits} cannot be read"])
        before = args.baseline
    commits = _out(
        "git", "-C", str(args.repo), "rev-list", "--first-parent", f"{before}..{after}"
    ).split()
    known = json.loads(args.pulls_file.read_text(encoding="utf-8")) if args.pulls_file else None
    findings = []
    for commit in commits:
        pull = known.get(commit) if known is not None else from_github(commit)
        if pull is None or not pull.get("merged"):
            findings.append(f"commit {commit} did not come from a merged pull request")
        elif pull.get("checks") != "green":
            findings.append(
                f"commit {commit} came from pull request {pull['number']}, "
                "whose checks were not all green"
            )
    print(f"main guard: {len(commits)} commits read")
    return report("main guard", findings)


if __name__ == "__main__":
    sys.exit(main())
