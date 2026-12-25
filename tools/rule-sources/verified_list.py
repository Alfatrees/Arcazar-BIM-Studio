#!/usr/bin/env python3
"""Writes the stored list of what the second reading verified (B0.26 R6, V5).

    verified_list.py [--review DIR]

Reads the list of the second reading and the table of both readings (`verified-list.json` and
`comparison.json`, kept with the archive in `data/packs/review/`), never a rule sheet, and writes
`tests/rules/up-verified.json`: for each sheet and key verified in every case, each case with its
value and clause. `crates/core-rules/tests/up_sheets.rs` holds every sheet against it, both ways.
"""

import argparse
import json
import sys
from pathlib import Path
from typing import Any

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
        for name in ("verified-list", "comparison")
    }
    figures: dict[tuple[str, str, str], tuple[Any, str]] = {}
    for c in read["comparison"]:
        table = isinstance(c["conditions"], list)
        cases, values = (c["conditions"], c["value"]) if table else ([None], [c["value"]])
        first = c["first"] if table else [c["first"]]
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
        value, clause = figures[*at, text(e["case"])]
        found.setdefault(at, []).append([e["case"] or {}, value, clause])
    lines = [
        json.dumps({"sheet": s, "key": k, "cases": cases}, ensure_ascii=False)
        for (s, k), cases in found.items()
        if (s, k) not in still_open
    ]
    OUT.write_text("[\n" + ",\n".join(lines) + "\n]\n", encoding="utf-8", newline="\n")
    print(f"{len(lines)} verified values written to {OUT.relative_to(ROOT)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
