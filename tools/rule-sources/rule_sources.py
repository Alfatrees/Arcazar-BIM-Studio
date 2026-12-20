#!/usr/bin/env python3
"""The source check of the shipped rule sheets (B0.6 D13, V23, V35, V40).

    rule_sources.py [--fetch]

For every sheet in `packs/rule-sheets/up/`, checks against the archived official text (kept
outside the repository, D-111):

1. every value, or every row of a table, carries a quotation hash and a page;
2. the hash is in the sheet's local quotations file and matches the text kept there;
3. the quotation is found word for word (spaces collapsed) on its stated page of the archived
   text (printed page + 3 = PDF page), under the clause it is cited for;
4. the value, or the row's value, is found inside the quotation;
5. each source's archived SHA-256 is the archived file's own;
6. no quotation of 20 characters or more appears in any sheet file (quotations by hash only).

With `--fetch`, each source link is fetched once and its SHA-256 compared with the archive's.
It runs locally only: the archive is not in the repository. Exit code 0 means every check held.
"""

import argparse
import hashlib
import json
import re
import sys
import urllib.request
from pathlib import Path
from typing import Any, cast

ROOT = Path(__file__).resolve().parents[2]
SHEETS = ROOT / "packs" / "rule-sheets" / "up"
QUOTES = ROOT / "data" / "packs" / "rule-sheets" / "up"
PAGES = ROOT / "data" / "packs" / "sources" / "up-da-bye-laws-2025.pages.txt"
PDF = ROOT / "data" / "packs" / "sources" / "up-da-bye-laws-2025.pdf"
OFFSET = 3
# The words a value may take, and the words of the text that say it.
WORD_EVIDENCE = {
    "after_setbacks": ("after ensuring setback", "after setback"),
    "no_restriction": ("no restriction", "unrestricted"),
}


def collapse(s: str) -> str:
    return re.sub(r"\s+", " ", s).strip()


def numbers(text: str) -> set[float]:
    return {float(x) for x in re.findall(r"\d+(?:\.\d+)?", text.replace(",", ""))}


def found_in(value: Any, key: str, unit: str, quote: str) -> bool:
    if isinstance(value, str):
        # "UR" is the tables' short form of "Unrestricted".
        if value == "no_restriction" and re.search(r"\bUR\b", quote):
            return True
        return any(w in quote.lower() for w in WORD_EVIDENCE.get(value, (value,)))
    nums = numbers(quote)
    if float(value) in nums:
        return True
    # A fraction of the plot printed as a percentage.
    return unit == "fraction" and round(value * 100, 6) in nums


def main() -> int:
    cast(Any, sys.stdout).reconfigure(encoding="utf-8")
    ap = argparse.ArgumentParser()
    ap.add_argument("--fetch", action="store_true", help="fetch each source link and compare")
    a = ap.parse_args()
    raw = PAGES.read_text(encoding="utf-8")
    pages = {
        int(m.group(1)): collapse(m.group(2))
        for m in re.finditer(r"=====PAGE (\d+)=====(.*?)(?======PAGE \d+=====|\Z)", raw, re.S)
    }
    pdf_sha = hashlib.sha256(PDF.read_bytes()).hexdigest()
    fails: list[str] = []
    counts = {"sheets": 0, "values": 0, "rows": 0, "quotations": 0}
    links: set[str] = set()
    for path in sorted(SHEETS.glob("*.json")):
        counts["sheets"] += 1
        text = path.read_text(encoding="utf-8")
        sheet = json.loads(text)
        qpath = QUOTES / (path.stem + ".quotes.json")
        if not qpath.exists():
            fails.append(f"{path.name}: no quotations file {qpath.name}")
            continue
        quotes = json.loads(qpath.read_text(encoding="utf-8"))
        for src in sheet["header"]["sources"]:
            links.add(src["url"])
            if src.get("archived_sha256") != pdf_sha:
                fails.append(
                    f"{path.name}: source {src['id']} archived SHA-256 is not the archive's"
                )
        for q in quotes.values():
            if len(q["text"]) >= 20 and q["text"] in text:
                fails.append(f"{path.name}: holds a quotation's text: {q['text'][:40]}...")

        def check(
            where: str,
            key: str,
            unit: str,
            value: Any,
            clause: str,
            page: Any,
            h: Any,
            quotes: Any = quotes,
        ) -> None:
            if not h or not page:
                fails.append(f"{where}: no quotation hash or page")
                return
            q = quotes.get(h)
            if q is None:
                fails.append(f"{where}: hash not in the quotations file")
                return
            counts["quotations"] += 1
            if hashlib.sha256(q["text"].encode("utf-8")).hexdigest() != h:
                fails.append(f"{where}: the kept text does not match its hash")
            pdf_page = int(page) + OFFSET
            if q["text"] not in pages.get(pdf_page, ""):
                fails.append(f"{where}: quotation not on printed page {page}: {q['text'][:60]}")
            if q["clause"] not in [c.strip() for c in clause.split(";")]:
                fails.append(f"{where}: quotation cited for {q['clause']}, value for {clause}")
            if not found_in(value, key, unit, q["text"]):
                fails.append(f"{where}: value {value} not in its quotation: {q['text'][:60]}")

        for v in sheet["values"]:
            counts["values"] += 1
            where = f"{path.name} {v['key']}"
            if "rows" in v:
                for i, r in enumerate(v["rows"]):
                    counts["rows"] += 1
                    check(
                        f"{where} row {i + 1}",
                        v["key"],
                        v["unit"],
                        r["value"],
                        r.get("clause", v["clause"]),
                        r.get("page", v.get("page")),
                        r.get("quote_sha256", v.get("quote_sha256")),
                    )
            else:
                check(
                    where,
                    v["key"],
                    v["unit"],
                    v["value"],
                    v["clause"],
                    v.get("page"),
                    v.get("quote_sha256"),
                )
    if a.fetch:
        for url in sorted(links):
            req = urllib.request.Request(url, headers={"User-Agent": "rule-sources-check"})
            try:
                with urllib.request.urlopen(req, timeout=60) as resp:
                    body = resp.read()
                got = hashlib.sha256(body).hexdigest()
                same = "same as the archive" if got == pdf_sha else f"DIFFERENT ({got[:12]}…)"
                print(f"fetched {url}: {len(body)} bytes, SHA-256 {same}")
                if got != pdf_sha:
                    fails.append(f"{url}: the file at the link differs from the archive")
            except Exception as e:  # noqa: BLE001 - reported, never hidden
                fails.append(f"{url}: could not be fetched ({e})")
    print(
        f"rule sources: {counts['sheets']} sheets, {counts['values']} values, {counts['rows']} rows, "
        f"{counts['quotations']} quotations checked against the archived text; {len(fails)} failures"
    )
    for f in fails[:60]:
        print("  " + f)
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
