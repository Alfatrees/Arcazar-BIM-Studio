#!/usr/bin/env python3
"""Writes the stored list of what the second and the third reading verified (B0.26 R6, V5; D-211).

    verified_list.py [--review DIR]

Reads the list of the second reading and the table of both readings (`verified-list.json` and
`comparison.json`, kept with the archive in `data/packs/review/`), never a rule sheet, and writes
`tests/rules/up-verified.json`: for each sheet and key verified in every case, each case with its
value and clause, and the third reader's verdict on it. Only a value on which that reader says
AGREE may be there, or one whose missing row they give themselves with both readings behind it.
What the second reading left open and the third settled comes from `third-list.json`, with the
date of that reading: a value is there only when every one of its cases is settled.
`crates/core-rules/tests/second_reading.rs` holds every sheet against it, both ways.
"""

import argparse
import json
import sys
from pathlib import Path
from typing import Any

AGREE = "AGREE"
# The setbacks of a parking building of several levels (§ 3.3.4.12): the rows that shipped were
# right, one was missing, and both readings and the page give its figure, 3 m.
ROW_ADDED = "FIRST WRONG, one row missing: added as both readings and the page give it"

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "tests" / "rules" / "up-verified.json"


def text(case: Any) -> str:
    return json.dumps(case or {}, sort_keys=True, ensure_ascii=False)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--review", default=str(ROOT / "data" / "packs" / "review"))
    folder = Path(ap.parse_args().review)
    read = {
        name: json.loads((folder / f"{name}.json").read_text(encoding="utf-8"))
        for name in ("verified-list", "comparison", "third-list")
    }
    figures: dict[tuple[str, str, str], tuple[Any, str]] = {}
    verdicts: dict[tuple[str, str], str] = {}
    for c in read["comparison"]:
        table = isinstance(c["conditions"], list)
        cases, values = (c["conditions"], c["value"]) if table else ([None], [c["value"]])
        first = c["first"] if table else [c["first"]]
        for sheet in c["sheets"]:
            if (sheet, c["key"]) in verdicts:
                sys.exit(f"{sheet} {c['key']}: two verdicts")
            verdicts[sheet, c["key"]] = c["verdict"]
        for case, value, one in zip(cases, values, first, strict=True):
            for sheet in c["sheets"]:
                figures[sheet, c["key"], text(case)] = (value, one.get("clause", c["clause"]))
    found: dict[tuple[str, str], list[list[Any]]] = {}
    still_open = set()
    for e in read["verified-list"]:
        at = (e["sheet"], e["key"])
        if e["status"] != "verified":
            still_open.add(at)
            continue
        change = e["change"]
        if change is not None:
            if change["field"] != "rows":
                sys.exit(f"{at}: a verified case with a change of {change['field']}")
            # The row both readings and the text give, held as a use's own table is: at every
            # height, the larger of it and the height table being taken.
            added = change["to"]["add_row_before_this_one"]
            clause = change["clause"].removesuffix("(iv)")
            found.setdefault(at, []).append([{}, added["value"], clause])
            if verdicts[at] != "FIRST WRONG":
                sys.exit(f"{at}: a row added to a value the third reader calls {verdicts[at]}")
            verdicts[at] = ROW_ADDED
        value, clause = figures[*at, text(e["case"])]
        found.setdefault(at, []).append([e["case"] or {}, value, clause])
    lines = []
    for at, cases in found.items():
        if at in still_open:
            continue
        if verdicts[at] not in (AGREE, ROW_ADDED):
            sys.exit(f"{at}: verified, though the third reader's verdict is {verdicts[at]}")
        entry = {"sheet": at[0], "key": at[1], "verdict": verdicts[at], "cases": cases}
        lines.append(json.dumps(entry, ensure_ascii=False))
    again: dict[tuple[str, str], list[dict[str, Any]]] = {}
    for e in read["third-list"]:
        again.setdefault((e["sheet"], e["key"]), []).append(e)
    if set(again) != still_open:
        sys.exit("the third reading's list is not of the values the second left open")
    for at, entries in again.items():
        if any(e["verdict"] != AGREE for e in entries):
            continue
        entry = {"sheet": at[0], "key": at[1], "verdict": AGREE, "read": "2026-12-31"}
        entry["cases"] = [[e["case"] or {}, e["value"], e["clause"]] for e in entries]
        lines.append(json.dumps(entry, ensure_ascii=False))
    OUT.write_text("[\n" + ",\n".join(lines) + "\n]\n", encoding="utf-8", newline="\n")
    print(f"{len(lines)} verified values written to {OUT.relative_to(ROOT)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
