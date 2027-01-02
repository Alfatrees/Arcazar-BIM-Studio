#!/usr/bin/env python3
"""Sorts changed files into areas and says which heavy pipeline jobs they need (D-066).

    changes.py --files <path> ...            the files given
    changes.py --base <git ref>              the files changed since that commit
    changes.py ... --full                    every job
    changes.py ... --github-output <file>    also `job=true|false` lines for GitHub

Prints JSON: {"areas": [...], "jobs": {"lint": true, ...}}. A path it does not know, tooling
(the justfile, the pipeline, tools/), no files at all, or --full runs every job, so a change
never skips a check it needs. The cheap checks (format, licences, secrets and the rest) are not
listed: they run on every push. A pull request always runs every job.
"""

import argparse
import json
import subprocess
import sys

RUST = ("crates/", "tests/geometry/", "tests/model/")
RUST_FILES = {"Cargo.toml", "Cargo.lock", "rust-toolchain.toml", "deny.toml"}
PYTHON = ("services/", "infra/migrations/")
PYTHON_FILES = {"pyproject.toml", "uv.lock"}
WEB = ("apps/web/", "tests/web/")

# Documents that tests read, and the settings that start the checks of a session: a change of them
# can break a test, so it is no change of documents alone (B1.31, review).
READ_BY_TESTS = (
    ".claude/settings.json",
    "docs/core-build-plan/05-model-and-library.md",
    "docs/core-build-plan/07-layers-and-review.md",
    "docs/core-build-plan/09-interface.md",
    "docs/design/screens/",
    "docs/specs/B0/B0.14-model-core-once.md",
    "docs/specs/B0/B0.18-tryout-repairs-and-sitting.md",
)

# Which areas each heavy job serves. A change to tooling runs every one.
JOBS = {
    "lint": {"rust", "python", "web"},
    "build": {"rust", "python", "web"},
    "unit": {"rust", "python", "web"},
    "database": {"rust", "python"},
    "slow": {"rust"},
    "browser": {"rust", "python", "web"},
    "timing": {"rust", "web"},
    "other_browsers": {"rust", "python", "web"},
    "image": {"rust", "python"},
    "speed": {"rust", "python"},
}


def area(path: str) -> str:
    """The area of one changed file: docs, rust, python, web or tooling. The agents' skills and
    prompts, in `packs/`, are code although they are written as documents (B1.31 R28)."""
    if path.startswith(("packs/", *READ_BY_TESTS)):
        return "tooling"
    if (path.endswith(".md") and not path.startswith("tests/")) or path.startswith(
        ("docs/", ".claude/")
    ):
        return "docs"
    if path.startswith(RUST) or path in RUST_FILES:
        return "rust"
    if path.startswith(WEB):
        return "web"
    if path.startswith(PYTHON) or path in PYTHON_FILES or path.startswith("tests/"):
        return "python"
    return "tooling"


def needed(files: list[str], full: bool = False) -> tuple[set[str], dict[str, bool]]:
    """The areas of the files, and for each heavy job whether it must run."""
    areas = {area(f) for f in files}
    if full or not files or "tooling" in areas:
        return areas | {"tooling"}, dict.fromkeys(JOBS, True)
    return areas, {job: bool(serves & areas) for job, serves in JOBS.items()}


def changed_since(base: str) -> list[str]:
    """The files changed between `base` and HEAD; none (so every job) if git cannot tell."""
    done = subprocess.run(
        ["git", "diff", "--name-only", base, "HEAD"],
        capture_output=True,
        text=True,
        encoding="utf-8",
        check=False,
    )
    if done.returncode != 0:
        print(f"cannot compare with {base}; every job runs", file=sys.stderr)
        return []
    return [line for line in done.stdout.splitlines() if line]


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument("--files", nargs="*")
    source.add_argument("--base")
    parser.add_argument("--full", action="store_true")
    parser.add_argument("--github-output")
    args = parser.parse_args()
    files = args.files if args.files is not None else changed_since(args.base)
    areas, jobs = needed(files, args.full)
    print(json.dumps({"areas": sorted(areas), "jobs": jobs}))
    if args.github_output:
        with open(args.github_output, "a", encoding="utf-8") as out:
            for job, run in jobs.items():
                out.write(f"{job}={'true' if run else 'false'}\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
