#!/usr/bin/env python3
"""Prints a one-page summary of the work packages, for the owner.

    status_report.py [folder]

Reads the specifications and the logs. The status file of each phase holds the hand-off
notes and the open questions, and is named at the end.
"""

import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from common import front_matter, work_packages  # noqa: E402


def checks(spec: Path, ident: str) -> str:
    """How many acceptance checks of a package have a pass recorded in its log."""
    wanted = set(re.findall(r"^\| (V\d+) \|", spec.read_text(encoding="utf-8"), re.M))
    # Work records live in docs/records/<phase>/ (D-131 item 8).
    log = spec.parents[2] / "records" / spec.parent.name / f"{ident}.log.md"
    if not log.exists():
        return f"0 of {len(wanted)}"
    passed = set(
        re.findall(r"^\| (V\d+) \|[^|\n]*\|\s*pass\b", log.read_text(encoding="utf-8"), re.M)
    )
    return f"{len(wanted & passed)} of {len(wanted)}"


def main() -> int:
    root = Path(sys.argv[1] if len(sys.argv) > 1 else ".").resolve()
    packages = work_packages(root)
    done = sum(meta.get("status") == "done" for meta in packages.values())
    print(f"Arcazar BIM Studio: {done} of {len(packages)} work packages done\n")
    print(f"{'Id':<6} {'Status':<12} {'Checks passed':<14} {'Waits for':<22} Package")
    for ident, meta in packages.items():
        waits = [
            dep
            for dep in meta.get("depends_on") or []
            if packages.get(dep, {}).get("status") != "done"
        ]
        print(
            f"{ident:<6} {meta.get('status', '?'):<12} {checks(meta['_path'], ident):<14} "
            f"{', '.join(waits) or '-':<22} {meta.get('title', '')}"
        )
    ready = [
        ident
        for ident, meta in packages.items()
        if meta.get("status") == "ready"
        and all(
            packages.get(dep, {}).get("status") == "done" for dep in meta.get("depends_on") or []
        )
    ]
    print("\nCan start now:", ", ".join(ready) or "none")
    for path in sorted((root / "docs" / "status").glob("*.md")):
        if front_matter(path).get("type") == "status":
            print(f"Hand-off notes and open questions: {path.relative_to(root).as_posix()}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
