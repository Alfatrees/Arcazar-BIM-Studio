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
   A quotation from an order of 2025 or 2026 (scans without usable text) is looked for in the
   transcription kept beside that order's archived file, and counted apart (B0.20);
6. a row an order amended has that order's own quotation, for or naming the row's clause;
7. no quotation of 20 characters or more appears in any file of the repository (D-111), but in
   `bye-law-sources/`, where the official documents stand (D-220 item 12).

With `--fetch`, each source link is fetched once and its SHA-256 compared with the archive's.
It runs locally only: the archive is not in the repository. Exit code 0 means every check held.
"""

import argparse
import hashlib
import json
import re
import subprocess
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
# The orders after the byelaws, by the sheets' source identifier: archived file, without ending.
ORDERS = {
    "S2": "up-da-amendment-2025-11-21",
    "S3": "up-da-notification-2026-05-15",
    "S4": "up-da-clarification-2026-06-18",
    "S5": "up-da-clarification-2025-11-21",
}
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
        # The plot's column of § 3.2.1 prints an upper bound with "<" and otherwise has none.
        if key == "plot.max_area":
            plot = re.sub(r"(<|up to) *\d+ (rooms|beds)", "", quote, flags=re.IGNORECASE)
            return "<" not in plot and "up to" not in plot.lower()
        # A land use whose premium factor is printed as "-" has the one rate only (§ 9.2.5).
        if key == "far.purchasable.share":
            return quote.rstrip().endswith("-")
        # Note 2 to § 3.2.1 lets a permit be given on a road below the least, on a condition.
        if key == "road.min_width" and "permit can be sanctioned if" in quote:
            return True
        # "UR" is the tables' short form of "Unrestricted".
        if value == "no_restriction" and re.search(r"\bUR\b", quote):
            return True
        return any(w in quote.lower() for w in WORD_EVIDENCE.get(value, (value,)))
    nums = numbers(quote)
    # A setback the table prints as "-", read as none on the condition of its Note-1 (B0.22).
    if value == 0 and key.startswith("setback.") and " -" in quote:
        return True
    if float(value) in nums:
        return True
    # § 4.4.3(iii) prints the ratio that can be bought after the base ratio: the share is the one
    # over the other (B0.26).
    if key == "far.purchasable.share" and quote.startswith("Group Housing"):
        base, bought = (float(x) for x in re.findall(r"\d+\.\d+", quote)[:2])
        return bool(round(bought / base, 6) == value)
    # A fraction of the plot printed as a percentage.
    return unit == "fraction" and round(value * 100, 6) in nums


def nothing_to_buy(sheet: dict[str, Any], row: dict[str, Any]) -> bool:
    """Whether the sheet gives no ratio above the base on the roads of this row: the share that
    can be bought is then 0, which no table prints (D-226)."""

    def rows(key: str) -> list[dict[str, Any]]:
        found: list[dict[str, Any]] = []
        for v in sheet["values"]:
            if v["key"] == key:
                found += v.get("rows", [v])
        return found

    def meet(a: dict[str, Any], b: dict[str, Any]) -> bool:
        """Whether one plot can stand in both rows."""
        (low, high), (least, most) = (r.get("road_width") or (None, None) for r in (a, b))
        classes = {r["area_class"] for r in (a, b) if r.get("area_class")}
        return (
            len(classes) < 2
            and (high is None or least is None or least < high)
            and (most is None or low is None or low < most)
        )

    base = rows("far.base")
    return bool(base) and all(
        most["value"] == b["value"]
        for most in rows("far.max")
        if meet(most, row)
        for b in base
        if meet(b, row) and meet(b, most)
    )


def read_pages(path: Path) -> dict[int, str]:
    raw = path.read_text(encoding="utf-8")
    return {
        int(m.group(1)): collapse(m.group(2))
        for m in re.finditer(r"=====PAGE (\d+)=====(.*?)(?======PAGE \d+=====|\Z)", raw, re.S)
    }


def quoted_in_repository(quotes: set[str]) -> list[str]:
    """The tracked text files holding a quotation, as written or as a string of JSON or Python,
    also one split over lines."""
    listed = subprocess.run(["git", "ls-files", "-z"], cwd=ROOT, capture_output=True, check=True)
    forms = [(q, {q, json.dumps(q)[1:-1], json.dumps(q, ensure_ascii=False)[1:-1]}) for q in quotes]
    found = []
    for name in listed.stdout.decode("utf-8").split("\0"):
        path = ROOT / name
        # The one folder where the official documents themselves stand (D-220 item 12).
        if not name or name.startswith("bye-law-sources/") or not path.is_file():
            continue
        try:
            text = collapse(path.read_text(encoding="utf-8")).replace('" "', "")
        except UnicodeDecodeError:
            continue
        for q, written in forms:
            if any(w in text for w in written):
                found.append(f"{name}: holds a quotation's text: {q[:40]}...")
    return found


def main() -> int:
    cast(Any, sys.stdout).reconfigure(encoding="utf-8")
    ap = argparse.ArgumentParser()
    ap.add_argument("--fetch", action="store_true", help="fetch each source link and compare")
    a = ap.parse_args()
    texts = {"S1": read_pages(PAGES)}
    shas = {"S1": hashlib.sha256(PDF.read_bytes()).hexdigest()}
    for sid, stem in ORDERS.items():
        shas[sid] = hashlib.sha256((PDF.parent / f"{stem}.pdf").read_bytes()).hexdigest()
        read = PDF.parent / f"{stem}.read.txt"
        texts[sid] = read_pages(read) if read.exists() else {}
    fails: list[str] = []
    counts = {"sheets": 0, "values": 0, "rows": 0, "quotations": 0, "transcribed": 0}
    links: dict[str, str] = {}
    kept: set[str] = set()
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
            links[src["url"]] = src["id"]
            if src.get("archived_sha256") != shas.get(src["id"]):
                fails.append(
                    f"{path.name}: source {src['id']} archived SHA-256 is not the archive's"
                )
        listed = {src["id"] for src in sheet["header"]["sources"]}
        if listed != set(shas):
            fails.append(f"{path.name}: sources {sorted(listed)}, not {sorted(shas)}")
        for h, q in quotes.items():
            # Every quotation kept, whether a value or only an amendment rests on it.
            if hashlib.sha256(q["text"].encode("utf-8")).hexdigest() != h:
                fails.append(f"{path.name}: a kept text does not match its hash")
            if q["text"] not in texts[q.get("source", "S1")].get(q["pdf_page"], ""):
                fails.append(f"{path.name}: not on its page: {q['text'][:60]}")
            if len(q["text"]) >= 20:
                kept.add(q["text"])

        def check(
            where: str,
            key: str,
            unit: str,
            value: Any,
            clause: str,
            page: Any,
            h: Any,
            source: str = "S1",
            quotes: Any = quotes,
            unprinted: bool = False,
        ) -> None:
            if not h or not page:
                fails.append(f"{where}: no quotation hash or page")
                return
            q = quotes.get(h)
            if q is None:
                fails.append(f"{where}: hash not in the quotations file")
                return
            counts["transcribed" if q.get("transcribed") else "quotations"] += 1
            if q.get("source", "S1") != source:
                fails.append(f"{where}: quotation from {q.get('source', 'S1')}, row from {source}")
            pdf_page = int(page) + (OFFSET if source == "S1" else 0)
            if q["text"] not in texts[source].get(pdf_page, ""):
                fails.append(f"{where}: quotation not on printed page {page}: {q['text'][:60]}")
            if q["clause"] not in [c.strip() for c in clause.split(";")]:
                fails.append(f"{where}: quotation cited for {q['clause']}, value for {clause}")
            if not unprinted and not found_in(value, key, unit, q["text"]):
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
                        r.get("source", v["source"]),
                        unprinted=v["key"] == "far.purchasable.share"
                        and r["value"] == 0
                        and nothing_to_buy(sheet, r),
                    )
                    by = r.get("amended_by")
                    clause = r.get("clause", v["clause"])
                    if by and not any(
                        q.get("source") == by and (q["clause"] == clause or clause in q["text"])
                        for q in quotes.values()
                    ):
                        fails.append(
                            f"{where} row {i + 1}: no quotation from {by} on clause {clause}"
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
                    v["source"],
                )
    fails += quoted_in_repository(kept)
    if a.fetch:
        for url, sid in sorted(links.items()):
            req = urllib.request.Request(url, headers={"User-Agent": "rule-sources-check"})
            try:
                with urllib.request.urlopen(req, timeout=60) as resp:
                    body = resp.read()
                got = hashlib.sha256(body).hexdigest()
                same = "same as the archive" if got == shas[sid] else f"DIFFERENT ({got[:12]}…)"
                print(f"fetched {url}: {len(body)} bytes, SHA-256 {same}")
                if got != shas[sid]:
                    fails.append(f"{url}: the file at the link differs from the archive")
            except Exception as e:  # noqa: BLE001 - reported, never hidden
                fails.append(f"{url}: could not be fetched ({e})")
    print(
        f"rule sources: {counts['sheets']} sheets, {counts['values']} values, {counts['rows']} rows, "
        f"{counts['quotations']} quotations checked against the archived text, "
        f"{counts['transcribed']} against a transcription of a scan; {len(fails)} failures"
    )
    for f in fails[:60]:
        print("  " + f)
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
