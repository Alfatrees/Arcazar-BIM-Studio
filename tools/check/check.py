#!/usr/bin/env python3
"""Runs every check the pipeline runs, on to the end, and prints a table (D-066).

    check.py                 every step
    check.py --failed        only the steps that did not pass last time

A failed step does not stop the others. What passed is kept in `target/check-last.json`, so
after a fix only the failed steps need to run again. The exit code is 1 when a step failed.
"""

import argparse
import json
import shutil
import subprocess
import sys
import time
from collections.abc import Callable
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
RECORD = ROOT / "target" / "check-last.json"

# The pipeline's checks, in the order they were run before D-066.
STEPS = [
    "fmt-check",
    "lint",
    "build",
    "test-all",
    "browsers",
    "types-check",
    "skipped",
    "licences",
    "forbidden",
    "secrets",
    "register",
    "size",
    "pack-check",
    "modules",
]


def just(step: str) -> bool:
    """Runs one `just` recipe from the repository root; whether it passed."""
    exe = shutil.which("just") or "just"
    return subprocess.run([exe, step], cwd=ROOT, check=False).returncode == 0


def run(steps: list[str], runner: Callable[[str], bool]) -> dict[str, bool]:
    """Runs each step whatever happened to the ones before it."""
    results = {}
    for step in steps:
        print(f"\n=== just {step}", flush=True)
        start = time.monotonic()
        results[step] = runner(step)
        print(
            f"=== {step}: {'passed' if results[step] else 'FAILED'} in {time.monotonic() - start:.0f} s"
        )
    return results


def to_run(steps: list[str], last: dict[str, bool], failed_only: bool) -> list[str]:
    """The steps to run: all, or those that did not pass last time."""
    return [s for s in steps if not (failed_only and last.get(s) is True)]


def main(argv: list[str] | None = None, runner: Callable[[str], bool] = just) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--failed", action="store_true", help="only what did not pass last time")
    parser.add_argument("--record", type=Path, default=RECORD)
    args = parser.parse_args(argv)
    last = json.loads(args.record.read_text(encoding="utf-8")) if args.record.exists() else {}
    results = run(to_run(STEPS, last, args.failed), runner)
    merged = {**last, **results} if args.failed else results
    args.record.parent.mkdir(parents=True, exist_ok=True)
    args.record.write_text(json.dumps(merged, indent=1), encoding="utf-8")
    print("\nStep            Result")
    for step in STEPS:
        state = merged.get(step)
        print(f"{step:<15} {'passed' if state else 'not run' if state is None else 'FAILED'}")
    return 0 if all(merged.get(s) is True for s in STEPS) else 1


if __name__ == "__main__":
    sys.exit(main())
