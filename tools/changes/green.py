#!/usr/bin/env python3
"""What a pull request has proved, read through GitHub's plain interface (B1.31 R16, R27, R28).

    green.py mode       which checks this run of the pipeline owes: `full`, `short` or `none`

- `full`: every check.
- `short`: the short checks alone. A pull request owes no more when it changes documents alone,
  or when only documents changed since its last run in which every required check passed.
- `none`: the main guard alone. Main owes no more after a merge that left exactly the files of a
  pull request whose checks were green (D-221).

What cannot be read counts as not proved, so the answer is then `full`. `just merge` and the main
guard use the same rules. The skills and prompts of the agents are code, not documents.
"""

import json
import os
import shutil
import subprocess
import sys
from collections.abc import Callable
from pathlib import Path
from typing import Any

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from changes import area  # noqa: E402
from common import REQUIRED_CHECKS  # noqa: E402

REPOSITORY = os.environ.get("GITHUB_REPOSITORY", "Alfatrees/Arcazar-BIM-Studio")
PAGE = 100
# GitHub lists at most this many files of a comparison; a list that long may be cut short.
MOST_FILES = 300
FINE = {"success", "skipped", "neutral"}

Api = Callable[[str], Any]
# One run of a check: its name and its conclusion, which is None until it has finished.
Run = tuple[str, str | None]


def github(path: str, *args: str) -> Any:
    """GitHub's answer for one address of this repository."""
    done = subprocess.run(
        [shutil.which("gh") or "gh", "api", f"repos/{REPOSITORY}{path}", *args],
        capture_output=True,
        text=True,
        encoding="utf-8",
        check=False,
    )
    if done.returncode != 0:
        raise OSError(f"GitHub did not answer {path}: {done.stderr.strip()}")
    return json.loads(done.stdout) if done.stdout.strip() else None


def pages(api: Api, path: str, key: str = "") -> list[Any]:
    """Every entry of a list that GitHub gives in pages."""
    found: list[Any] = []
    page = 1
    while True:
        answer = api(f"{path}?per_page={PAGE}&page={page}")
        part = answer[key] if key else answer
        found += part
        if len(part) < PAGE:
            return found
        page += 1


def checks(api: Api, commit: str) -> list[Run]:
    """Every run of every check on a commit, and the older kind, its statuses."""
    runs: list[Run] = [
        (r["name"], r["conclusion"] if r["status"] == "completed" else None)
        for r in pages(api, f"/commits/{commit}/check-runs", "check_runs")
    ]
    words = {"success": "success", "pending": None}
    for s in api(f"/commits/{commit}/status")["statuses"]:
        runs.append((s["context"], words.get(s["state"], "failure")))
    return runs


def passed_in_full(runs: list[Run]) -> bool:
    """Whether every required check passed, none of them skipped, and no check failed."""
    return all(c in FINE for _, c in runs) and all(
        (name, "success") in runs for name in REQUIRED_CHECKS
    )


def documents_alone(files: list[dict[str, Any]]) -> bool:
    """Whether these changed files, also under their earlier names, are all documents."""
    names = [f[k] for f in files for k in ("filename", "previous_filename") if f.get(k)]
    return 0 < len(files) < MOST_FILES and all(area(name) == "docs" for name in names)


def short_is_enough(api: Api, number: int, head: str) -> str | None:
    """Why the short checks are enough for this commit of a pull request, or None."""
    if documents_alone(pages(api, f"/pulls/{number}/files")):
        return "it changes documents alone"
    earlier = [c["sha"] for c in pages(api, f"/pulls/{number}/commits") if c["sha"] != head]
    for commit in reversed(earlier):
        if passed_in_full(checks(api, commit)):
            since = api(f"/compare/{commit}...{head}")
            if since["status"] == "ahead" and documents_alone(since["files"]):
                return f"only documents changed since the full green run on {commit[:7]}"
            return None
    return None


def same_files_as_a_green_pull_request(api: Api, commit: str) -> str | None:
    """Why main need not be tested again after this commit, or None."""
    for pull in api(f"/commits/{commit}/pulls"):
        if not pull.get("merged_at") or pull.get("merge_commit_sha") != commit:
            continue
        head = pull["head"]["sha"]
        trees = {api(f"/commits/{c}")["commit"]["tree"]["sha"] for c in (commit, head)}
        if len(trees) != 1:
            return None
        said = f"its files are those of pull request {pull['number']}"
        runs = checks(api, head)
        if passed_in_full(runs):
            return f"{said}, tested in full"
        if all(c in FINE for _, c in runs):
            why = short_is_enough(api, pull["number"], head)
            return f"{said}: {why}" if why else None
        return None
    return None


def mode(api: Api, event: dict[str, Any], name: str, ref: str, commit: str) -> tuple[str, str]:
    """What this run owes, and why."""
    try:
        if name == "pull_request":
            pull = event["pull_request"]
            why = short_is_enough(api, pull["number"], pull["head"]["sha"])
            if why:
                return "short", why
        elif name == "push" and ref == "refs/heads/main":
            why = same_files_as_a_green_pull_request(api, commit)
            if why:
                return "none", why
    except (OSError, KeyError, TypeError, ValueError) as error:
        return "full", f"what was tested before cannot be read ({error})"
    return "full", "nothing tested before covers it"


def main() -> int:
    if sys.argv[1:] != ["mode"]:
        print(__doc__, file=sys.stderr)
        return 2
    event = json.loads(Path(os.environ["GITHUB_EVENT_PATH"]).read_text(encoding="utf-8"))
    found, why = mode(
        github,
        event,
        os.environ["GITHUB_EVENT_NAME"],
        os.environ["GITHUB_REF"],
        os.environ["GITHUB_SHA"],
    )
    print(f"{found}: {why}", file=sys.stderr)
    print(found)
    return 0


if __name__ == "__main__":
    sys.exit(main())
