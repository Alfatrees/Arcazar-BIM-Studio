#!/usr/bin/env python3
"""Writes `docs/decisions/index.md`: one line per decision record (D-150 P2). `just decision-index`.

    decision_index.py           writes the index
    decision_index.py --check   fails if the index is not up to date

Each line gives the number, the date, the title and, where a later record says "Supersedes D-n",
the record that supersedes it. Sessions read the index and open only the records they need; the
decision log itself is never edited.
"""

import argparse
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
LOG = ROOT / "docs" / "decisions" / "decision-log.md"
INDEX = ROOT / "docs" / "decisions" / "index.md"

HEADER = """---
id: DECISIONS-INDEX
title: "Decision index"
type: index
status: living
owner: Prakash
updated: {updated}
summary: "One line per decision record, generated from the decision log by `just decision-index`. Read this first; open a record in the log only when it bears on the work."
---
# Decision index

Generated from `docs/decisions/decision-log.md`; do not edit by hand. "Superseded by" is taken from
later records that say "Supersedes D-n" and may not show a record that is superseded only in part.

| Decision | Date | Title | Superseded by |
| --- | --- | --- | --- |
"""


def entries(text: str) -> list[tuple[str, str, str]]:
    """(number, date, title) of each record, in the order of the log."""
    out = []
    parts = re.split(r"(?m)^## (D-\d+): ?(.*)$", text)
    for i in range(1, len(parts), 3):
        number, title, body = parts[i], parts[i + 1].strip(), parts[i + 2]
        found = re.search(r"(?:\*\*Date\.\*\*|\| Date \||^Date:) (\d{4}-\d{2}-\d{2})", body, re.M)
        date = found.group(1) if found else ""
        out.append((number, date, title))
    return out


def superseded(text: str) -> dict[str, str]:
    """For each record named in "Supersedes D-n" by a later record, the later record's number."""
    out: dict[str, str] = {}
    parts = re.split(r"(?m)^## (D-\d+):", text)
    for i in range(1, len(parts), 2):
        for old in re.findall(r"Supersedes (D-\d+)", parts[i + 1]):
            if old != parts[i]:
                out[old] = parts[i]
    return out


def render(text: str, updated: str) -> str:
    later = superseded(text)
    rows = [
        f"| {n} | {d} | {t.replace('|', '/')} | {later.get(n, '')} |" for n, d, t in entries(text)
    ]
    return HEADER.format(updated=updated) + "\n".join(rows) + "\n"


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--check", action="store_true")
    check = parser.parse_args().check
    text = LOG.read_text(encoding="utf-8")
    dates = [d for _, d, _ in entries(text) if d]
    updated = max(dates) if dates else ""
    wanted = render(text, updated)
    if check:
        have = INDEX.read_text(encoding="utf-8") if INDEX.exists() else ""
        if have.replace("\r\n", "\n") != wanted:
            print("decision index: out of date; run `just decision-index` and commit")
            return 1
        print("decision index: up to date")
        return 0
    INDEX.write_text(wanted, encoding="utf-8", newline="\n")
    print(f"decision index: {len(entries(text))} records written to docs/decisions/index.md")
    return 0


if __name__ == "__main__":
    sys.exit(main())
