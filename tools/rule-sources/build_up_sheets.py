#!/usr/bin/env python3
"""Builds the Uttar Pradesh 2025 rule sheets from the checked extract (B0.6 module B, D-147).

    build_up_sheets.py [--extract FILE] [--pages FILE] [--pdf FILE] [--review FILE]

Reads the structured extract of the UP Development Authority Building Construction and
Development Byelaws 2025 (kept outside the repository with the archived PDF and its page text,
D-111) and writes:

- `packs/rule-sheets/up/da-<use type>.json`: one sheet per use type, in rule sheet format 1.
  Quotations are held by their SHA-256 only.
- `data/packs/rule-sheets/up/da-<use type>.quotes.json`: the quotation texts, local only.

Every quotation is found on its stated page of the archived text before it is written, or the
script stops. The mapping follows the decisions in the B0.6 log's session note of 2026-12-20
(items 2 to 10). The independent check is `rule_sources.py` (`just rule-sources`).

The status of each value comes from the second reading (B0.26 R6, R7), whose list
`data/packs/review/verified-list.json` is kept with the archive: `review` holds every case of
every value against it.
"""

import argparse
import hashlib
import json
import re
import sys
from pathlib import Path
from typing import Any, cast

# A JSON object of the extract or of a sheet.
J = dict[str, Any]

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "data" / "packs"
OUT = ROOT / "packs" / "rule-sheets" / "up"
QUOTES_OUT = DATA / "rule-sheets" / "up"

READ = "2026-12-20"
RECHECK = "2027-06-20"
PAGE_OFFSET = 3  # printed page = PDF page - 3

# The bye-laws' own words the builder looks for, and the working notes' words put plainly for the
# sheet. Kept with the archive, never in the repository (D-111).
WORDING: J = json.loads((DATA / "extract" / "up-wording.json").read_text(encoding="utf-8"))
QUOTE: dict[str, str] = WORDING["quotes"]

# The orders after the byelaws (B0.20). Each is archived with the byelaws; the provisions quoted
# from a scan are transcribed from its page images in a `.read.txt` file beside it.
AMENDED = "2026-12-22"
AMENDED_RECHECK = "2027-06-22"
AMENDMENT, NOTIFICATION, CLARIFICATION, FIRST_CLARIFICATION = "S2", "S3", "S4", "S5"

# The second reading (B0.26). The words name Claude, so that nobody takes it for a person's check.
REVIEWED, REVIEWER = "2026-12-25", "Claude, second reading"
# The third reading (D-211): what the second left open, read again by two readers apart and judged
# by a third against the pages. Its list is `third-list.json`.
REVIEWED_AGAIN = "2026-12-31"
CASE = ("plot_area", "road_width", "height", "area_class", "condition")
ORDERS = [
    {
        "id": AMENDMENT,
        "title": "Amendment of 21 November 2025 to the Byelaws 2025",
        "order": "I/1150135/2025",
        "url": "https://www.awasbandhu.in/public/uploads/2025/12/Amendment-Building-Bye-Laws-2025_101225.pdf",
        "file": "up-da-amendment-2025-11-21",
    },
    {
        "id": NOTIFICATION,
        "title": "Notification of 15 May 2026 amending the Byelaws 2025 (clauses 3.2.2.7 and 15.3.2)",
        "order": "I/1327629/2026",
        "url": "https://fsdafirozabad.com/pdf/2026-05-15%20(13)_merged.pdf",
        "file": "up-da-notification-2026-05-15",
    },
    {
        "id": CLARIFICATION,
        "title": "Clarification of 18 June 2026 on the Byelaws 2025",
        "order": "I/1368225/2026",
        "url": "https://fsdafirozabad.com/pdf/2026-06-18%20(4).pdf",
        "file": "up-da-clarification-2026-06-18",
    },
    {
        "id": FIRST_CLARIFICATION,
        "title": "Clarification of 21 November 2025 on the Byelaws 2025, in 22 points",
        "order": "I/1150142/2025",
        "url": "https://gdaghaziabad.in/wp-content/uploads/2025/11/22-11-2025.pdf",
        "file": "up-da-clarification-2025-11-21",
        "retrieved": "2026-12-28",
    },
]
SETBACKS = ("setback.front", "setback.rear", "setback.side_1", "setback.side_2")
# Whether the use must have a stilt floor (S1 § 3.3.4.8), before what is said of its floor area.
STILTS = {
    "residential-plotted-single-unit": 'A stilt floor is optional for a single unit: the condition "with stilts" names what the height and the number of floors allow, not what must be built. ',
    "residential-plotted-multi-unit": "Stilt parking must be built for multi-units. ",
    "residential-group-housing": "",
    "residential-affordable-group-housing": "",
}
# The page of the Hindi text whose largest ratio differs from the English one.
HINDI_COMMERCIAL = {
    "commercial-retail-shop": 125,
    "commercial-convenience-shopping": 125,
    "commercial-complex": 125,
    "commercial-other": 76,
}
# Commercial use types with no setback table of their own: note 3 to § 3.2.4.7 as amended.
OTHER_COMMERCIAL = {
    "commercial-service-apartment",
    "commercial-cold-storage",
    "commercial-warehousing",
    "commercial-wholesale-market",
    "commercial-fruit-vegetable-market",
    "commercial-office",
    "commercial-other",
}
# § 3.2.1 group D, other community facilities: note 2 to § 3.2.4.7 as amended. A weigh-bridge,
# also in that group, has setbacks of its own in note 1.
OTHER_COMMUNITY = {
    "community-religious",
    "community-guest-house-hostel",
    "community-utilities",
    "community-other",
}

# The uses whose setbacks are those of § 3.2.4.3, for any plot below 300 m².
SHOP_TABLE = OTHER_COMMERCIAL | {
    "commercial-retail-shop",
    "commercial-convenience-shopping",
    "commercial-complex",
    "commercial-hotel-up-to-20-rooms",
    "commercial-hotel-over-20-rooms",
    "mixed-use",
}

PLOTTED = {"residential-plotted-single-unit", "residential-plotted-multi-unit"}
RESIDENTIAL = PLOTTED | {"residential-group-housing", "residential-affordable-group-housing"}
HEIGHT_TABLE = "all-occupancies-height-above-15m"
APPLIED = {
    "setback.front",
    "setback.rear",
    "setback.side_1",
    "setback.side_2",
    "far.base",
    "far.max",
    "coverage.max",
    "height.max",
}
RECORDED = {"plot.min_area", "plot.max_area", "road.min_width"}
# The plot at which a use ends and the next begins, in the plot column of § 3.2.1 (B0.22 R7).
# A band the bye-law writes "up to" or "above" holds its own bound, while a sheet's range leaves
# its upper bound out. Such a bound is written a hundredth of a square metre higher, the least
# area shown, and read back as "up to" (`core.api`, `range`).
UP_TO_300, UP_TO_2000, UP_TO_3000 = 300.01, 2000.01, 3000.01
MOST_PLOT = {
    "commercial-retail-shop": 100,
    "commercial-convenience-shopping": 300,
    "commercial-complex": 3000,
}
# What Note-1 to § 3.2.4.3 asks where the table prints "-" (B0.22 R4, D-172).
LIGHT_AND_AIR = "only if every room gets the light and air the bye-law asks for and the ground floor covers no more than 500 m² (Note 1)"
WORDS = {
    "coverage.max": {"after_setbacks"},
    "far.max": {"no_restriction"},
    "height.max": {"no_restriction"},
}
UNIT = {"coverage.max": "fraction", "far.base": "ratio", "far.max": "ratio", "height.max": "m"}

# Room minimums of § 3.3.1, on residential sheets only (decision 9): extract key -> sheet id.
ROOMS = {
    "two_rooms.first_room": "habitable_main",
    "two_rooms.second_room": "habitable_other",
    "kitchen_with_dining": "kitchen_dining",
    "kitchen_without_dining": "kitchen",
    "bathroom": "bathroom",
    "water_closet": "wc",
    "combined_bath_wc": "bath_wc",
    "only_one_room.single_room": "single_room",
    "only_one_room.ews_lig_multipurpose_room": "ews_lig_multipurpose_room",
    "two_rooms.ews_lig.first_room": "ews_lig_first_room",
    "two_rooms.ews_lig.second_room": "ews_lig_second_room",
    "hostel.single_bedded_room": "hostel_single_bedded_room",
    "hostel.double_bedded_room": "hostel_double_bedded_room",
    "kitchen_without_separate_store": "kitchen_without_separate_store",
    "kitchen_ews_lig": "kitchen_ews_lig",
    "pantry": "pantry",
}
# § 3.3.1.3 gives one height for a bathroom or water closet.
BATH_HEIGHT_TO = ["bathroom", "wc", "bath_wc"]

# Purchasable FAR (decision 7): § 9.2.5 land use and § 9.2.1(ii) road rule per use type.
P_LAND_USE = {
    "residential-plotted-single-unit": "Residential (Plotted)",
    "residential-plotted-multi-unit": "Residential (Plotted)",
    "residential-group-housing": "Residential (Group Housing)",
    "residential-affordable-group-housing": "Residential (Group Housing)",
    "commercial-hotel-up-to-20-rooms": "Hotels",
    "commercial-hotel-over-20-rooms": "Hotels",
    "commercial-office": "Office Buildings / Institutional",
    "mixed-use": "Mixed Use",
}

# Which unclear points of the extract concern which sheets (by index in `unclear`).
UNCLEAR_TO = {
    0: PLOTTED,
    2: {"commercial-retail-shop", "commercial-convenience-shopping", "commercial-complex"},
    3: {"commercial-bazaar-street"},
    4: {"community-health-non-bedded"},
    5: {"commercial-petrol-pump-with-service"},  # the other sheet's note is in `amend`
    6: {"commercial-lpg-gas-godown"},
    7: {"agriculture-dairy-farm"},
    8: PLOTTED,
    9: PLOTTED,
    10: PLOTTED,
    11: PLOTTED,
    12: {"residential-group-housing", "residential-affordable-group-housing"},
    13: {"residential-affordable-group-housing"},
    17: {"commercial-hotel-up-to-20-rooms", "commercial-hotel-over-20-rooms"},
    18: {"commercial-office"},
    19: {"community-marriage-hall"},
    20: {"community-auditorium"},
    21: {"commercial-retail-shop"},
    22: {"transport-multi-level-parking"},
    23: {"recreational-stadium", "recreational-amusement-park"},
    24: {"mixed-use"},
    25: {"industrial-general"},
    26: {"community-utilities", "community-other"},
    27: {"agriculture-farmhouse"},
    28: RESIDENTIAL,
    29: PLOTTED,
    30: {"residential-group-housing", "residential-affordable-group-housing"},
    15: {
        "commercial-service-apartment",
        "commercial-cold-storage",
        "commercial-warehousing",
        "commercial-wholesale-market",
        "commercial-office",
        "commercial-other",
        "community-religious",
        "community-guest-house-hostel",
        "community-utilities",
        "community-weigh-bridge",
        "community-other",
    },
    31: {
        "community-health-nursing-institute",
        "community-health-medical-college",
        "community-education-secondary",
        "community-education-degree-college",
    },
}
# Points a later order settled, each with a note of its own in `amend`.
SETTLED = {4, 18, 19}
# The road the ratio table prints beside a ratio, which version 3 left out (B0.26): use type ->
# area class or none -> least road.
RATIO_ROAD: dict[str, dict[str | None, int]] = {
    "agriculture-dairy-farm": {None: 7},
    "agriculture-farmhouse": {None: 7},
    "commercial-lpg-gas-godown": {None: 18},
    "commercial-petrol-pump-with-service": {"built_up": 12, "non_built_up": 24},
    "commercial-petrol-pump-without-service": {"built_up": 12, "non_built_up": 18},
    "recreational-amusement-park": {None: 12},
    "recreational-stadium": {None: 12},
}
# Uses whose own table prints no floor area above the base, on any road or on a road below 12 m:
# there the general table of § 9.2.3 gives nothing to buy (its Note-1; D-211).
NOTHING_TO_BUY = {
    "commercial-cold-storage",
    "commercial-fruit-vegetable-market",
    "commercial-lpg-gas-godown",
    "commercial-petrol-pump-with-service",
    "commercial-petrol-pump-without-service",
    "commercial-warehousing",
    "commercial-wholesale-market",
}
NOTHING_BELOW_12_M = {
    "commercial-hotel-over-20-rooms",
    "commercial-hotel-up-to-20-rooms",
    "industrial-data-center",
    "industrial-flatted-factory",
    "industrial-general",
    "industrial-msme",
    "mixed-use",
}
# 1: the § 9.2.3 table's printed MFAR column, on every sheet with purchasable FAR.
# 16: which table governs exactly 15 m, on every sheet that takes the § 3.2.4.9 rows.


# Values two clauses give differently for the same site: withheld, both named (item 4; review
# of 2026-12-20). (use types, key, conditions of the row withheld or None for the whole key, note)
CLAUSE_CONFLICTS = [
    (
        {"transport-multi-level-parking"},
        "far.base",
        None,
        "far.base: § 3.2.2.7 gives 1.50 by road width while § 3.3.4.12 allows a FAR of 3.0; withheld with the maximum, since the two clauses disagree.",
        ["3.3.4.12"],
    ),
]


def collapse(s: str) -> str:
    return re.sub(r"\s+", " ", s).strip()


def sha(s: str) -> str:
    return hashlib.sha256(collapse(s).encode("utf-8")).hexdigest()


class Pages:
    """The archived text, one whitespace-collapsed string per PDF page."""

    def __init__(self, path: Path):
        raw = path.read_text(encoding="utf-8")
        self.pages = {
            int(m.group(1)): collapse(m.group(2))
            for m in re.finditer(r"=====PAGE (\d+)=====(.*?)(?======PAGE \d+=====|\Z)", raw, re.S)
        }

    def find(self, quote: str) -> int:
        """The PDF page holding the quotation; stops if it is on none or on several."""
        q = collapse(quote)
        hits = [p for p, t in self.pages.items() if q in t]
        if not hits:
            sys.exit(f"quotation not found in the archived text: {q!r}")
        return hits[0]

    def on(self, quote: str, pdf_page: int) -> None:
        if collapse(quote) not in self.pages.get(pdf_page, ""):
            sys.exit(f"quotation not on PDF page {pdf_page}: {quote!r}")


class Builder:
    def __init__(self, pages: Pages):
        self.pages = pages
        self.quotes: dict[str, J] = {}
        self.pdf_sha = ""
        self.orders: dict[str, Pages] = {}
        self.order_sources: list[J] = []

    def cite_order(self, source: str, quote: str, clause: str) -> J:
        """Provenance for a quotation transcribed from an order's page image."""
        page = self.orders[source].find(quote)
        h = sha(quote)
        self.quotes[h] = {
            "text": collapse(quote),
            "clause": clause,
            "pdf_page": page,
            "printed_page": page,
            "source": source,
            "transcribed": True,
        }
        return {"clause": clause, "page": str(page), "quote_sha256": h, "source": source}

    def cite(self, quote: str, clause: str, pdf_page: int | None = None) -> J:
        """Row or value provenance for a quotation found on its page."""
        if pdf_page is None:
            pdf_page = self.pages.find(quote)
        self.pages.on(quote, pdf_page)
        h = sha(quote)
        self.quotes[h] = {
            "text": collapse(quote),
            "clause": clause,
            "pdf_page": pdf_page,
            "printed_page": pdf_page - PAGE_OFFSET,
        }
        return {"clause": clause, "page": str(pdf_page - PAGE_OFFSET), "quote_sha256": h}


def value_of(v: Any) -> Any:
    if v == "unrestricted":
        return "no_restriction"
    if isinstance(v, float) and v.is_integer():
        return int(v)
    return v


def rng(r: Any) -> list[Any] | None:
    if r is None or (r[0] is None and r[1] is None):
        return None
    return [r[0], r[1]]


def conditions(when: J) -> J:
    out = {}
    for src, dst in (
        ("plot_area_m2", "plot_area"),
        ("road_width_m", "road_width"),
        ("height_m", "height"),
    ):
        r = rng(when.get(src))
        if r:
            out[dst] = r
    if when.get("area_class"):
        out["area_class"] = when["area_class"]
    return out


def overlap(a: J, b: J) -> bool:
    for k in ("plot_area", "road_width", "height"):
        ra, rb = a.get(k), b.get(k)
        if ra and rb:
            lo = max(x for x in (ra[0], rb[0], float("-inf")) if x is not None)
            hi = min(x for x in (ra[1], rb[1], float("inf")) if x is not None)
            if lo >= hi:
                return False
    ca, cb = a.get("area_class"), b.get("area_class")
    return not (ca and cb and ca != cb)


def describe(c: J) -> str:
    parts = []
    for k, label in (("plot_area", "plot"), ("road_width", "road"), ("height", "height")):
        if k in c:
            lo, hi = c[k]
            parts.append(
                f"{label} {'from ' + str(lo) if lo is not None else ''}{' to below ' + str(hi) if hi is not None else ''}".replace(
                    "  ", " "
                )
            )
    if "area_class" in c:
        parts.append(c["area_class"].replace("_", "-") + " area")
    return ", ".join(parts) or "every site"


def base_value(key: str, unit: str, cite: J, clause: str) -> J:
    v = {"key": key, "unit": unit, "clause": clause}
    v.update({k: cite[k] for k in ("page", "quote_sha256") if k in cite})
    v.update(
        {
            "source": "S1",
            "adoption": "statutory",
            "assurance": "A1",
            "status": "unverified",
            "read": READ,
            "recheck_due": RECHECK,
        }
    )
    return v


def build_key(b: Builder, key: str, entries: list[J], sheet: J, report: list[str]) -> None:
    """Turns the extract's entries for one key into one value of the sheet, or notes."""
    unit = UNIT.get(key, entries[0]["unit"] or "m")
    rows, dashes, words = [], [], []
    for e in entries:
        val = value_of(e["value"])
        if e.get("source"):
            cite = b.cite_order(e["source"], e["quote"], e["clause"])
        else:
            cite = b.cite(e["quote"], e["clause"], e["pdf_page"])
        if e.get("amended_by"):
            cite["amended_by"] = e["amended_by"]
        cond = conditions(e["when"])
        if val == "-":
            dashes.append((cond, e["clause"]))
            continue
        if isinstance(val, str) and val not in WORDS.get(key, {"no_restriction"}):
            words.append((cond, val, e["clause"]))
            continue
        rows.append(
            {
                "cond": cond,
                "value": val,
                "cite": cite,
                "label": e.get("condition"),
                "requires": e.get("requires"),
            }
        )
    for uses, ckey, ccond, text, extra_clauses in CLAUSE_CONFLICTS:
        if ckey == key and sheet["header"]["use_type"] in uses:
            withheld = [r for r in rows if ccond is None or r["cond"] == ccond]
            if not withheld:
                sys.exit(
                    f"{sheet['header']['use_type']} {key}: the conflict row is not in the extract"
                )
            rows = [r for r in rows if r not in withheld]
            clauses = sorted({r["cite"]["clause"] for r in withheld} | set(extra_clauses))
            sheet["header"]["not_expressed"].append({"clause": ", ".join(clauses), "text": text})
    for cond, cl in dashes:
        sheet["header"]["instrument_notes"].append(
            {
                "clause": cl,
                "text": f"{key}: the table prints '-' for {describe(cond)}; no value is given, and the sheet finds no rule there rather than guessing one.",
            }
        )
    for cond, val, cl in words:
        sheet["header"]["not_expressed"].append(
            {
                "clause": cl,
                "text": f"{key} for {describe(cond)} is '{val.replace('_', ' ')}', which the sheet cannot express.",
            }
        )
    # Entries whose conditions can hold together cannot be told apart by the engine (item 4).
    kept: list[J] = []
    for r in rows:
        # A setback by the use's own table and by the height table hold together on purpose: the
        # larger is taken (§ 3.2.4.9 Note-5).
        clash = [
            k
            for k in kept
            if overlap(k["cond"], r["cond"])
            and not (key in SETBACKS and ("height" in k["cond"]) != ("height" in r["cond"]))
        ]
        if not clash:
            kept.append(r)
            continue
        same = all(k["value"] == r["value"] and k["cond"] == r["cond"] for k in clash)
        if same:
            continue  # the same value for the same site, given twice; the first is kept
        report.append(f"{sheet['header']['use_type']}: {key} not expressed (entries overlap)")
        listed = "; ".join(
            f"{x['value']} ({x['label'] or describe(x['cond'])}, clause {x['cite']['clause']})"
            for x in rows
        )
        sheet["header"]["not_expressed"].append(
            {
                "clause": ", ".join(sorted({x["cite"]["clause"] for x in rows})),
                "text": f"{key} has values the sheet cannot tell apart for the same site (sub-types in words, or clauses that disagree), so none is applied: {listed}.",
            }
        )
        return
    if not kept:
        return
    if len(kept) == 1 and not kept[0]["cond"] and not kept[0]["requires"]:
        r = kept[0]
        v = base_value(key, unit, r["cite"], r["cite"]["clause"])
        v["value"] = r["value"]
        if r["label"]:
            v["note"] = f"For {r['label']}."
    else:
        clauses = []
        for r in kept:
            if r["cite"]["clause"] not in clauses:
                clauses.append(r["cite"]["clause"])
        v = base_value(key, unit, {}, "; ".join(clauses))
        v["rows"] = [
            {
                **r["cond"],
                **r["cite"],
                **({"condition": r["requires"]} if r["requires"] else {}),
                "value": r["value"],
            }
            for r in kept
        ]
        if key in SETBACKS and len({"height" in r["cond"] for r in kept}) == 2:
            v["method"] = "largest"
        labels = [r["label"] for r in kept if r["label"]]
        if labels:
            v["note"] = (
                "The table's rows are headed "
                + ", ".join(dict.fromkeys(labels))
                + "; each row is taken by its plot-area band."
            )
        if any("source" in r["cite"] or "amended_by" in r["cite"] for r in kept):
            v["read"], v["recheck_due"] = AMENDED, AMENDED_RECHECK
    sheet["values"].append(v)


def telescopic(v: J) -> bool:
    rows = v.get("rows")
    if v["key"] != "far.base" or not rows:
        return False
    if any(
        set(r) - {"plot_area", "clause", "page", "quote_sha256", "value"} or "plot_area" not in r
        for r in rows
    ):
        return False
    if any(not isinstance(r["value"], (int, float)) for r in rows):
        return False
    rows.sort(key=lambda r: r["plot_area"][0] or 0)
    return all(
        a["plot_area"][1] is not None and a["plot_area"][1] == b["plot_area"][0]
        for a, b in zip(rows, rows[1:], strict=False)
    )


def amend(b: Builder, cid: str, by_key: dict[str, list[J]], extract: J, h: J) -> None:
    """The changes the orders of 2025 and 2026 make to this use type's entries (B0.20)."""
    note = h["instrument_notes"].append

    def when(plot: list[Any] | None = None) -> J:
        return {"plot_area_m2": plot, "road_width_m": None, "height_m": None, "area_class": None}

    note(
        {
            "clause": "3.2.1 Note 2",
            "text": "Amendment I/1150135/2025: in a built-up area where the road is under 4 m, a permit may be given if the plot's front is 2 m from the road's centre line. Shown, not applied.",
        }
    )
    b.cite_order(
        AMENDMENT,
        QUOTE["built_up_front"],
        "3.2.1 Note 2",
    )
    note(
        {
            "clause": "Sources",
            "text": "The amendment I/1150135/2025 and the clarification I/1368225/2026 are scans. What this sheet takes from them was compared with a transcription made from the page images, not with the documents' own text. The clarification I/1150142/2025 and the order I/1236228/2026 are scans too, read from the page images by a fresh reader; no transcription of them is kept.",
        }
    )
    # Read from the page images by a fresh reader on 2026-12-28 (B0.26, F1, F2, F6).
    note(
        {
            "clause": "1.3, 1.6",
            "text": "Order I/1236228/2026 of 16 February 2026, to the authorities of Ghaziabad, Bulandshahr-Khurja, Prayagraj, Mathura-Vrindavan and Lucknow: these byelaws hold in projects approved under the Hi-Tech Township, Integrated Township and UP Township policies too, but where such a policy allows more floor area ratio, height or mixed use, the policy prevails. Not checked: whether the plot lies in such a project. The allotment or sale paper of the plot names it.",
        }
    )
    if cid in STILTS:
        note(
            {
                "clause": "3.3.4.8, 4.3.8",
                "text": f"{STILTS[cid]}A stilt floor stays out of the floor area only when it is for parking and, by clarification I/1150142/2025, point 13, at least two of its sides are open and its setbacks are kept. Not checked.",
            }
        )
    if cid in HINDI_COMMERCIAL:
        note(
            {
                "clause": "3.2.2.3, 5.2.5",
                "text": f"Outside built-up areas, on a road from 12 to below 24 m, the English text prints a largest floor area ratio of 3.50, the Hindi text 3.60 (its PDF page {HINDI_COMMERCIAL[cid]}). By clause 1.4 the English text prevails, so the sheet holds 3.50.",
            }
        )
    if cid == "residential-affordable-group-housing":
        note(
            {
                "clause": "3.2.2.2",
                "text": "For a built-up area on a road from 18 m the English text prints a base floor area ratio of 2.00 (PDF page 52), the Hindi text 2.25 (its PDF page 73). By clause 1.4 the English text prevails, so the sheet holds 2.00.",
            }
        )
    if cid in {"agriculture-farmhouse", "agriculture-dairy-farm"}:
        note(
            {
                "clause": "3.2.2.7",
                "text": "Notification I/1327629/2026 extends these rows from agriculture to the highway facility zone as well. No figure changes.",
            }
        )
    if cid == "commercial-office":
        b.cite_order(CLARIFICATION, QUOTE["office_road"], "3.2.2.3")
        changed = 0
        for e in by_key["far.base"] + by_key["far.max"]:
            if e["when"]["road_width_m"] == [18, 24]:
                e["when"] = {**e["when"], "road_width_m": [12, 24]}
                e["amended_by"] = CLARIFICATION
                changed += 1
        if changed != 4:
            sys.exit(f"{cid}: {changed} office rows from 18 to 24 m, not 4")
        note(
            {
                "clause": "3.2.2.3 rows 15(a), 15(b)",
                "text": "The rows print a road of 18 to below 24 m by mistake; clarification I/1368225/2026 reads them as 12 to below 24 m, and the sheet follows it.",
            }
        )
    if cid == "community-marriage-hall":
        q = QUOTE["marriage_hall"]
        for key, val in zip(SETBACKS, (6, 3, 3, 0), strict=True):
            by_key[key].insert(
                0,
                {
                    "key": key,
                    "unit": "m",
                    "when": when([750, 1000]),
                    "value": val,
                    "clause": "3.2.4.7",
                    "quote": q,
                    "source": AMENDMENT,
                },
            )
        note(
            {
                "clause": "3.2.4.7",
                "text": "Amendment I/1150135/2025 adds setbacks for plots from 750 m². Its English table does not say which row a plot of exactly 1000 m² takes; its Hindi table ends the row below 1000, so that plot takes the next row. The § 3.2.1 row mixes plot size and road; read with § 6.3.2 and § 6.3.3 the least plot is 750 m² in built-up areas and 1000 m² elsewhere, on a road of 12 m, or 24 m above 3000 m².",
            }
        )
    if cid in OTHER_COMMERCIAL:
        b.cite_order(
            AMENDMENT,
            QUOTE["other_commercial"],
            "3.2.4.7 Note 3",
        )
        shop = next(c for c in extract["categories"] if c["id"] == "commercial-retail-shop")
        for key in SETBACKS:
            if by_key.get(key):
                sys.exit(f"{cid}: has a setback table of its own")
            by_key[key] = [
                {**e, "amended_by": AMENDMENT} for e in shop["values"] if e["key"] == key
            ]
        note(
            {
                "clause": "3.2.4.7 Note 3, 3.2.4.3",
                "text": "Amendment I/1150135/2025 gives other commercial buildings not specified elsewhere the setbacks of § 3.2.4.3. The byelaws treat this use as commercial (§ 3.2.2.3) and give it no table of its own, so the sheet reads the note as reaching it.",
            }
        )
        if cid in {"commercial-warehousing", "commercial-cold-storage"}:
            note(
                {
                    "clause": "15.2.3, 15.3.2 row 3.3, 3.2.4.8",
                    "text": "Doubtful: the zoning chapter defines this use under industry, and the industrial setbacks of § 3.2.4.8 are smaller on some plots. The sheet keeps the commercial setbacks, because the tables of plot size and FAR list the use as commercial.",
                }
            )
        for n in shop["notes"]:
            if n["clause"].startswith("3.2.4.3"):
                h["not_expressed"].append({"clause": n["clause"], "text": not_checked(n)})
    if cid == "commercial-petrol-pump-without-service":
        b.cite_order(
            AMENDMENT,
            QUOTE["petrol_pump_road"],
            "3.2.2.3",
        )
        rows = [
            e for e in by_key["road.min_width"] if e["clause"] == "3.2.2.3" and e["value"] == 24
        ]
        if len(rows) != 1:
            sys.exit(f"{cid}: the 24 m road row of § 3.2.2.3 is not there once")
        rows[0].update(
            value=18,
            source=AMENDMENT,
            quote=QUOTE["petrol_pump_road"],
        )
        note(
            {
                "clause": "3.2.2.3 row 8(b)",
                "text": "Amendment I/1150135/2025 lowers the road outside built-up areas from 24 m to 18 m in § 3.2.2.3, as § 5.5.3 already said; the § 3.2.1 table still prints 24 m. § 5.5.3 alone allows 9 m for a station serving two- and three-wheelers only. The maximum FAR cell of § 3.2.2.3 is empty.",
            }
        )
    if cid == "commercial-complex":
        note(
            {
                "clause": "3.2.4.3",
                "text": "The table is headed shops and commercial units; the sheet reads it as covering a commercial complex too.",
            }
        )
    if cid == "community-health-non-bedded":
        note(
            {
                "clause": "6.1.4",
                "text": "Amendment I/1150135/2025 deleted Note-2, which had allowed no purchasable FAR on roads up to 12 m; the maximum FAR of § 3.2.2.4 stands.",
            }
        )
    if cid in PLOTTED:
        note(
            {
                "clause": "3.2.4.1 Note-5",
                "text": "Amendment I/1150135/2025: outside built-up areas every residential plot within a layout takes the setbacks of this table, whether or not its layout prescribes others.",
            }
        )
    for area_class, least in RATIO_ROAD.get(cid, {}).items():
        for e in by_key["far.base"] + by_key.get("far.max", []):
            if e["when"]["area_class"] == area_class:
                e["when"] = {**e["when"], "road_width_m": [least, None]}
                # The amendment lowered this row's road from 24 m to 18 m, not its figure.
                if least == 18 and cid == "commercial-petrol-pump-without-service":
                    e["amended_by"] = AMENDMENT
    if cid == "community-auditorium":
        for e in by_key["coverage.max"] + by_key["far.base"] + by_key["far.max"]:
            if e["when"]["area_class"] == "built_up":
                e["when"] = {**e["when"], "plot_area_m2": [None, 40000]}
            else:
                e["when"] = {**e["when"], "plot_area_m2": [40000, None]}
                e["requires"] = "only with at least 4000 seats"
    if cid == "transport-multi-level-parking":
        # Its own setbacks up to 15 m, held as every use's own table is: see `build_sheet`.
        [own] = by_key.pop("setback.all_sides")
        for key in SETBACKS:
            by_key[key] = [{**own, "key": key}]
    if cid in OTHER_COMMUNITY:
        h["not_expressed"].append(
            {
                "clause": "3.2.4.7, 3.2.4.4",
                "text": "Setbacks up to 15 m: Note 2 to § 3.2.4.7 (amendment I/1150135/2025) sends other community facilities, such as clubs, guest houses and hostels, to table 3.2.4.4, whose rows are cinemas, malls, filling stations and gas godowns. None names this use, so no value is applied: set one by hand if the plot has a sanction.",
            }
        )


# What the third reading found wrong in version 5 (D-211).
CORRECTED_IN_6 = {
    "commercial-other": [
        "asked for a road of 9 m in a built-up area for a plot of any size. Above 300 m² the bye-law asks for 12 m."
    ],
    "commercial-petrol-pump-without-service": [
        "asked for a road of 24 m outside a built-up area and said that 18 m was not settled. An amendment lowered it to 18 m."
    ],
    "commercial-warehousing": [
        "asked for a road of 12 m. The notification of 15 May 2026 asks for 18 m, and 7 m only in agriculture and highway facility zones."
    ],
    "community-auditorium": [
        "said that a plot of 1500 m² on a road from 24 m, and a road of 18 m outside a built-up area, were not settled. The bye-law's own chapter on auditoriums asks for 2000 m² and 24 m."
    ],
    "community-guest-house-hostel": [
        "asked for a road of 9 m for any number of rooms. Above 20 rooms the bye-law asks for 12 m."
    ],
    "recreational-amusement-park": [
        "said that a road from 12 m was not settled. The bye-law asks for 18 m."
    ],
    "recreational-stadium": [
        "said that a road from 12 m was not settled. The bye-law asks for 18 m."
    ],
}


def corrects(cid: str) -> list[str]:
    """What versions 5, 4, 3 and 2 had wrong for this use, told to the projects that keep them
    (B0.22 R11, B0.26)."""
    out = [
        "Version 3 did not say which values a second reading of the bye-law agrees with. Claude made both readings; no person has checked them."
    ]
    if cid == "residential-affordable-group-housing":
        out.append(
            "Version 3 let 20 % of the base floor area be bought at the lower rate on a road below 12 m. The bye-law prints 10 %, so the charge could be too low."
        )
    if cid == "community-auditorium":
        out.append(
            "Version 3 gave the coverage and the floor area ratio for a site of any size. The bye-law prints them only for a built-up site under 4 hectares, and for a site outside built-up areas of 4 hectares or more with at least 4000 seats."
        )
    if cid == "transport-multi-level-parking":
        out.append(
            "Version 3 gave no setback for a parking building up to 15 m high. It is 3 m on every side."
        )
    if cid in {"commercial-retail-shop", "commercial-convenience-shopping", "commercial-complex"}:
        out.append(
            "Version 3 gave no largest floor area ratio in a built-up area on a road from 24 m to below 45 m, so floor area above the base was counted as over the limit. The bye-law prints 5.00 in one table and 5.25 in another; the sheet now holds the lower and says that it is not verified."
        )
    if roads := RATIO_ROAD.get(cid):
        listed = " and ".join(
            f"{least} m" + (f" in {area.replace('_', '-')} areas" if area else "")
            for area, least in roads.items()
        )
        out.append(
            f"Version 3 gave the floor area ratio on a road of any width. The bye-law prints it for a road of at least {listed}."
        )
    out += [
        "Version 2 gave figures without saying whether the use is permitted on the plot and road."
    ]
    if cid in PLOTTED:
        out.append("It gave no floor area for a plot below 35 m².")
    if cid == "residential-plotted-multi-unit":
        out.append("It allowed 17.5 m of height on plots below 300 m², where the limit is 15 m.")
    if cid not in PLOTTED:
        out.append(
            "From 15 m of height it could take the smaller of two setbacks, so the buildable area could be too large."
        )
    if cid in SHOP_TABLE:
        out.append("It gave no rear or side setback on plots below 300 m².")
    if cid in PLOTTED or cid in SHOP_TABLE:
        out.append("It did not ask for the front's setback along the second road of a corner plot.")
    if cid not in PLOTTED and (cid in P_LAND_USE or cid.startswith(("commercial-", "industrial-"))):
        out.append(
            "It charged all extra floor area at the lower rate, premium floor area included."
        )
    out += [
        "Version 4 did not take in the clarification I/1150142/2025 of 21 November 2025, nor say that the policy of a township project may prevail."
    ]
    if cid in PLOTTED:
        out.append(
            "Version 4 did not say that row houses, too, may build on 40% of the rear setback. Version 5 says so; the ground coverage still leaves it out."
        )
    if cid == "residential-affordable-group-housing":
        out.append(
            "Version 4 did not say that the English and the Hindi text differ on the base floor area ratio of a built-up area on a road from 18 m."
        )
    if cid in NOTHING_TO_BUY | NOTHING_BELOW_12_M:
        where = "" if cid in NOTHING_TO_BUY else " on a road below 12 m"
        out.append(
            f"Version 5 said what share of extra floor area is bought at the lower rate{where}. The table of this use gives no extra floor area there, so nothing can be bought."
        )
    out += [f"Version 5 {text}" for text in CORRECTED_IN_6.get(cid, [])]
    return out


def minimums(b: Builder, cid: str, by_key: dict[str, list[J]], h: J) -> None:
    """The least and greatest plot and the least road of § 3.2.1, where the extract's entries
    differ by a kind of the use or by a second clause that no fact of the site tells apart
    (B0.22 R7). The lower figure is then given on a condition, so the answer is "not known"
    between the two and never a guess."""
    plot, road = by_key.get("plot.min_area", []), by_key.get("road.min_width", [])

    def one(entries: list[J], value: Any, clause: str, area_class: str | None = None) -> J:
        found = [
            e
            for e in entries
            if (e["value"], e["clause"]) == (value, clause)
            and area_class in (None, e["when"]["area_class"])
        ]
        if not found:
            sys.exit(f"{cid}: no entry {value} of clause {clause}")
        return found[0]

    def row(
        e: J,
        requires: str | None = None,
        plot: list[Any] | None = None,
        road: list[Any] | None = None,
        area_class: str | None = None,
    ) -> J:
        when = {"plot_area_m2": plot, "road_width_m": road, "height_m": None}
        out = {**e, "condition": None, "when": {**when, "area_class": area_class}}
        return {**out, "requires": requires} if requires else out

    def quoted(key: str, value: Any, name: str, clause: str) -> J:
        quote = QUOTE[name]
        return {
            "key": key,
            "unit": "m2" if key.startswith("plot") else "m",
            "value": value,
            "clause": clause,
            "quote": quote,
            "pdf_page": b.pages.find(quote),
        }

    bu, nbu = "built_up", "non_built_up"
    least_plot: list[J] | None = None
    least_road: list[J] | None = None
    if cid in PLOTTED:
        h["instrument_notes"].append(
            {
                "clause": "3.2.1",
                "text": "The least plot is that of row housing, the smallest kind. A semi-detached house needs 500 m² and a detached house 1200 m². The sheet does not know which kind is drawn.",
            }
        )
        # § 4.1.6 Note-2: a plot below 35 m² takes the base ratio of the first row.
        b.cite(QUOTE["below_35"], "4.1.6 Note-2")
        first = next(e for e in by_key["far.base"] if e["when"]["plot_area_m2"] == [35, 150])
        first["when"] = {**first["when"], "plot_area_m2": [None, 150]}
        h["instrument_notes"].append(
            {
                "clause": "4.1.6 Note-2",
                "text": "A plot below 35 m² in a built-up area takes the base floor area ratio of 2.0. No maximum is printed for it, so none can be bought.",
            }
        )
    if cid == "residential-plotted-single-unit":
        least_plot = [
            row(one(plot, "no_restriction", "3.2.1"), area_class=bu),
            row(one(plot, 35, "3.2.1"), area_class=nbu),
        ]
        least_road = [
            row(
                {
                    **quoted("road.min_width", "no_restriction", "one_side_road", "3.2.1 Note 2"),
                    "source": AMENDMENT,
                    "quote": QUOTE["built_up_front"],
                },
                "only if the front of the plot stands 2 m from the centre line of the road (3.2.1 Note 2, as amended)",
                road=[None, 4],
                area_class=bu,
            ),
            row(one(road, 4.0, "3.2.1"), road=[4, None], area_class=bu),
            row(
                quoted("road.min_width", 6, "one_side_road", "4.1.3"),
                "only where plots stand on one side of the road or it runs beside a park or open space: 6 m for a road up to 150 m long, 7.5 m up to 300 m; elsewhere 9 m",
                road=[None, 9],
                area_class=nbu,
            ),
            row(one(road, 9, "4.1.3"), road=[9, None], area_class=nbu),
        ]
    if cid == "residential-plotted-multi-unit":
        least_plot = [row(one(plot, 150, "4.1.2"))]
        least_road = [row(one(road, 9, "4.1.3"))]
    if cid in PLOTTED:
        single = cid == "residential-plotted-single-unit"
        floors = [
            quoted("height.max", 15, "three_floors", "3.2.4.1"),
            quoted("height.max", 17.5, "four_storeys", "3.2.4.1"),
        ]
        tall = by_key["height.max"][0] if single else floors[1]
        by_key["height.max"] = [
            row(floors[0], "three floors at most, with stilts", plot=[None, 300]),
            row(
                tall,
                "three storeys at most (clause 4.1.1; clause 3.2.4.1 allows four), with stilts"
                if single
                else "four storeys at most, with stilts",
                plot=[300, None],
            ),
        ]
    if cid == "residential-affordable-group-housing":
        least_plot = [
            row(quoted("plot.min_area", 1000, "affordable_scheme", "4.4.1"), area_class=bu),
            row(quoted("plot.min_area", 1500, "affordable_scheme", "4.4.1"), area_class=nbu),
        ]
    higher = (
        "only if the plot also meets the least plot of the highest use mixed in it (8.1.3 Note 2)"
    )
    if cid == "commercial-bazaar-street":
        least_plot = [row(quoted("plot.min_area", "no_restriction", "mixed_plot", "8.1.3"), higher)]
    if cid == "mixed-use":
        least_plot = [row(one(plot, "no_restriction", "8.1.3"), higher)]
        zone = "only on a plot in a mixed-use zone of the Master Plan; elsewhere 18 m, or 24 m in a city of more than ten lakh people"
        least_road = [
            row(
                quoted("road.min_width", 9, "mixed_road", "8.1.3"),
                zone,
                plot=[None, 100],
                road=[None, 24],
            ),
            row(
                quoted("road.min_width", 12, "mixed_road", "8.1.3"),
                zone,
                plot=[100, None],
                road=[None, 24],
            ),
            row(one(road, 24, "3.2.1"), road=[24, None]),
        ]
    if cid == "commercial-hotel-up-to-20-rooms":
        six = one(road, 6, "3.2.1")
        upto: list[Any] = [None, UP_TO_2000]
        above: list[Any] = [UP_TO_2000, None]
        homes = "only outside residential areas; in them clause 5.3.3 asks for 9 m"
        doubt = "only by the 6 m that clause 3.2.1 prints for this hotel; for a plot above 2,000 m² its next lines and clause 5.3.3 print 12 m"
        least_road = [
            row(six, homes, plot=upto, road=[None, 9], area_class=bu),
            row(six, plot=upto, road=[9, None], area_class=bu),
            row(six, doubt, plot=above, road=[None, 12], area_class=bu),
            row(six, plot=above, road=[12, None], area_class=bu),
            row(one(road, 9, "3.2.1"), plot=upto, area_class=nbu),
            row(one(road, 12, "3.2.1"), plot=above, area_class=nbu),
        ]
        h["instrument_notes"].append(
            {
                "clause": "3.2.1, 5.3.3",
                "text": "§ 3.2.1 allows a road of 6 m in built-up areas for a hotel of up to 20 rooms; § 5.3.3 asks 9 m in residential areas for every hotel, and 12 m above 2000 m². Between the two the sheet says that it is not known.",
            }
        )
    if cid == "commercial-hotel-over-20-rooms":
        # § 5.3.3 gives the smaller road for plots "up to" 2000 m².
        least_road = [
            row(one(road, 9, "3.2.1"), plot=[None, UP_TO_2000]),
            row(one(road, 12, "3.2.1"), plot=[UP_TO_2000, None]),
        ]
    if cid == "commercial-petrol-pump-without-service":
        two = "only for a station that serves two- and three-wheelers alone; for all vehicles "
        least_plot = [
            row(one(plot, 224, "3.2.1"), two + "510 m²", plot=[None, 510]),
            row(one(plot, 510, "3.2.1"), plot=[510, None]),
        ]
        nine = one(road, 9, "5.5.3")
        least_road = [
            row(nine, two + "12 m", road=[None, 12], area_class=bu),
            row(one(road, 12, "3.2.1"), road=[12, None], area_class=bu),
            row(nine, two + "18 m", road=[None, 18], area_class=nbu),
            # The amendment of 21 November 2025 lowered this road to 18 m (§ 5.5.3), after § 3.2.1.
            row(one(road, 18, "5.5.3"), road=[18, None], area_class=nbu),
        ]
    if cid == "commercial-petrol-pump-with-service":
        least_road = [
            row(one(road, 12, "3.2.1"), area_class=bu),
            row(
                one(road, 18, "5.5.3"),
                "only by clause 5.5.3, which prints 18 m; clauses 3.2.1 and 3.2.2.3 print 24 m",
                road=[None, 24],
                area_class=nbu,
            ),
            row(one(road, 24, "3.2.1"), road=[24, None], area_class=nbu),
        ]
    if cid == "community-marriage-hall":
        least_road = [
            row(one(road, 12, "3.2.1"), plot=[None, UP_TO_3000]),
            row(one(road, 24, "3.2.1"), plot=[UP_TO_3000, None]),
        ]
    if cid == "community-auditorium":
        small, large = one(plot, 1500, "3.2.1"), one(plot, 2000, "3.2.1")
        least_plot = [
            row(small, road=[None, 24]),
            row(large, road=[24, None]),
        ]
        least_road = [
            row(one(road, 18, "6.4.2"), area_class=bu),
            row(one(road, 24, "6.4.2"), area_class=nbu),
        ]
    if cid == "community-weigh-bridge":
        least_road = [
            row(
                one(road, 18, "3.2.1"),
                "only in a city of up to ten lakh people; in a larger one 24 m",
                road=[None, 24],
            ),
            row(one(road, 24, "3.2.1"), road=[24, None]),
        ]
    if cid == "agriculture-dairy-farm":
        least_plot = [
            row(
                one(plot, 1000, "7.3.2"),
                "only by clause 7.3.2, which prints 1000 m²; clause 3.2.1 prints 2000 m² for the same use",
                plot=[None, 2000],
            ),
            row(one(plot, 2000, "3.2.1"), plot=[2000, None]),
        ]
    if cid in {"industrial-general", "industrial-msme"}:
        seven = one(road, 7, "3.2.1" if cid == "industrial-general" else "7.1.3")
        least_road = [
            row(seven, "only in an agriculture use zone; elsewhere 9 m", road=[None, 9]),
            row(one(road, 9, "3.2.1"), road=[9, None]),
        ]
    if cid in {"recreational-stadium", "recreational-amusement-park"}:
        least_road = [
            # The 12 m of § 3.2.2.7 is where a row of its ratio table begins, not a least road.
            row(one(road, 18, "3.2.1")),
        ]
    if cid == "commercial-other":
        # § 5.2.3 goes by the size of the plot, § 3.2.1 prints its smallest figure.
        least_road = [
            row(one(road, 9, "3.2.1"), plot=[None, UP_TO_300], area_class=bu),
            row(
                quoted("road.min_width", 12, "other_commercial_road", "5.2.3"),
                plot=[UP_TO_300, None],
                area_class=bu,
            ),
            *(e for e in road if e["when"]["area_class"] == nbu),
        ]
    if cid == "commercial-warehousing":
        zone = "only in an agriculture or a highway facility zone; elsewhere 18 m"
        least_road = [
            row(quoted("road.min_width", 7, "seven_metre_road", "15.3.3"), zone, road=[None, 18]),
            row(quoted("road.min_width", 18, "warehouse_road", "15.3.2"), road=[18, None]),
        ]
    if cid == "community-guest-house-hostel":
        rooms = "only with up to 20 rooms; above 20 rooms clause 15.3.2 prints 12 m"
        least_road = [
            row(one(road, 9, "3.2.1"), rooms, road=[None, 12]),
            row(quoted("road.min_width", 12, "guest_house_road", "15.3.2"), road=[12, None]),
        ]
    if cid == "transport-multi-level-parking":
        least_plot = [
            row(
                one(plot, 750, "3.3.4.12"),
                "only by clause 3.3.4.12, which prints 750 m²; clause 3.2.1 prints 800 m² for the same use",
                plot=[None, 800],
                area_class=bu,
            ),
            row(one(plot, 800, "3.2.1"), plot=[800, None], area_class=bu),
            row(one(plot, 1000, "3.2.1"), area_class=nbu),
        ]
    if least_plot is not None:
        by_key["plot.min_area"] = least_plot
    if least_road is not None:
        by_key["road.min_width"] = least_road
    if least := by_key.get("plot.min_area"):
        # Said on every sheet, so that a sheet without it is one that never looked (B0.22 R3).
        most = MOST_PLOT.get(cid, "no_restriction")
        at = row(plot[0] if plot else least[0])
        by_key["plot.max_area"] = [{**at, "key": "plot.max_area", "value": most}]


def printed(entries: list[J], value: Any) -> J:
    """The quotation and page of one entry, for a second figure on the same printed line."""
    e = next(e for e in entries if e["value"] == value)
    return {"quote": e["quote"], "pdf_page": e["pdf_page"]}


def build_sheet(b: Builder, cat: J, extract: J, report: list[str]) -> J:
    cid = cat["id"]
    src = extract["source"]
    label = re.sub(r"^[IVX]+\s+", "", cat["category"]).strip()
    sheet: J = {
        "format": 1,
        "header": {
            "id": f"IN-UP-DA-2025-{cid}",
            "version": "6",
            "country": "IN",
            "state": "Uttar Pradesh",
            "regulatory_family": "IN-UP:DA-2025",
            "authority": "every development authority",
            "use_type": cid,
            "building_category": label,
            "instrument": src["title"],
            "notification": "GO 1323/2025",
            "edition": "2025 (PRF3)",
            "edition_date": "2025-07-03",
            "researched": AMENDED,
            "sources": [
                {
                    "id": "S1",
                    "title": src["title"] + ", PRF3",
                    "order": "GO 1323/2025",
                    "url": src["url"],
                    "archived_sha256": b.pdf_sha,
                    "retrieved": READ,
                },
                *b.order_sources,
            ],
            "corrects": corrects(cid),
            "instrument_notes": [],
            "not_expressed": [],
        },
        "values": [],
    }
    h = sheet["header"]
    by_key: dict[str, list[J]] = {}
    for e in cat["values"]:
        by_key.setdefault(e["key"], []).append(e)

    # Setbacks (decision 5): the use type's own table up to 15 m, then the § 3.2.4.9 rows.
    amend(b, cid, by_key, extract, h)
    minimums(b, cid, by_key, h)
    has_own = bool(by_key.get("setback.front"))
    height_rows: dict[str, list[J]] = {}
    if cid not in PLOTTED:
        for e in next(c for c in extract["categories"] if c["id"] == HEIGHT_TABLE)["values"]:
            height_rows.setdefault(e["key"], []).append(e)
    for key in ("setback.front", "setback.rear", "setback.side_1", "setback.side_2"):
        own = by_key.get(key, [])
        if cid not in PLOTTED:
            for e in own:
                # The table stands beside § 3.2.4.9 at every height, and the larger is taken.
                e["when"] = {**e["when"], "height_m": None}
                if e["value"] == "-" and e["clause"] == "3.2.4.3":
                    e["value"], e["requires"] = 0, LIGHT_AND_AIR
            by_key[key] = own + height_rows.get(key, [])
    if cid not in PLOTTED and not has_own:
        h["not_expressed"].append(
            {
                "clause": "3.2.4",
                "text": "No setback table up to 15 m names this use type; only the § 3.2.4.9 rows for buildings of 15 m and more are on the sheet, so a lower building finds no setback rule.",
            }
        )

    for key, entries in by_key.items():
        if key in APPLIED or key in RECORDED:
            build_key(b, key, entries, sheet, report)
        else:
            listed = "; ".join(
                f"{value_of(e['value'])} ({describe(conditions(e['when']))}, clause {e['clause']})"
                for e in entries
            )
            h["not_expressed"].append(
                {
                    "clause": ", ".join(sorted({e["clause"] for e in entries})),
                    "text": f"{key}: {listed}.",
                }
            )

    far_base = next((v for v in sheet["values"] if v["key"] == "far.base"), None)
    if far_base is not None:
        if telescopic(far_base):
            far_base["method"] = "telescopic"
        else:
            h["instrument_notes"].append(
                {
                    "clause": "3.2.2",
                    "text": "Floor area is calculated telescopically (§ 3.2.2), but this use type's base FAR table changes with road width or area class rather than plot area alone, so the ratio in force is applied to the whole plot.",
                }
            )

    add_purchasable(b, cid, sheet, extract)
    add_second_road(b, cid, sheet)
    add_high_rise(b, sheet)
    if cid in RESIDENTIAL:
        add_rooms(b, sheet, extract)
    add_notes(cat, extract, sheet)
    if cid in PLOTTED:
        h["instrument_notes"].append(
            {
                "clause": "3.2.4.9, 1.2(m), 10.1.3",
                "text": "Plotted single and multi units are excluded from the § 3.2.4.9 height table by its own words, so their setbacks come from § 3.2.4.1 alone.",
            }
        )
    else:
        h["instrument_notes"].append(
            {
                "clause": "3.2.4.9, 1.2(m), 10.1.3",
                "text": "The § 3.2.4.9 bands read 'from 15 to below 17.5' and so on, as the sheet reads ranges; the definition and § 10.1.3 say 'more than 15 m'. From 15 m the use type's own table and § 3.2.4.9 are both read and the larger setback is taken (its Note-5).",
            }
        )
    return sheet


def add_purchasable(b: Builder, cid: str, sheet: J, extract: J) -> None:
    h = sheet["header"]
    pf = extract["purchasable_far"]
    land = P_LAND_USE.get(cid)
    if land is None and (cid.startswith("commercial-")):
        land = "Commercial"
    if land is None and cid.startswith("industrial-"):
        land = "Industrial"
    if land is None:
        h["not_expressed"].append(
            {
                "clause": "9.2.5",
                "text": "Purchasable FAR: the § 9.2.5 table does not say which land use this type falls under (for community uses, 'Institutional' at 0.45 or 'Community Facilities and Infrastructure' at 0.20), so its factor is not on the sheet and purchasable FAR is not computed.",
            }
        )
        return
    row = next(r for r in pf["p_factor_table"] if r["land_use"] == land)
    v = base_value(
        "far.purchasable.factor", "ratio", b.cite(row["quote"], "9.2.5", row["pdf_page"]), "9.2.5"
    )
    v["value"] = row["P"]
    v["note"] = f"Factor P for {land}; the charge is C = Le × Rc × P (§ 9.2.5)."
    sheet["values"].append(v)
    if row["Pp"] != "-":
        # Above this share the floor area is premium, at the rate Pp, which the sheet does not
        # work out (B0.22 R10).
        share = base_value("far.purchasable.share", "fraction", {}, "9.2.3")
        share["rows"] = []
        for r in pf["computation_table"]:
            part = int(re.sub(r"\D", "", r["pfar"].split("%")[0])) / 100
            cite = b.cite(r["quote"], "9.2.3", r["pdf_page"])
            if cid == "residential-affordable-group-housing" and r["road_width_m"][0] is None:
                # The chapter prints 0.20 on a base of 2.00, and it goes before the general
                # table (§ 9.2.3 Note-1). Outside built-up areas nothing can be bought there.
                cite, part = b.cite(QUOTE["affordable_share"], "4.4.3(iii)"), 0.1
                share["clause"] = "4.4.3(iii); 9.2.3"
            low = r["road_width_m"][0] is None
            if cid in NOTHING_TO_BUY or (cid in NOTHING_BELOW_12_M and low):
                part = 0
            share["rows"].append({"road_width": r["road_width_m"], **cite, "value": part})
        sheet["values"].append(share)
    else:
        share = base_value(
            "far.purchasable.share",
            "fraction",
            b.cite(row["quote"], "9.2.5", row["pdf_page"]),
            "9.2.5",
        )
        share["value"] = "no_restriction"
        share["note"] = f"The table prints no premium rate for {land}: P is the only one."
        sheet["values"].append(share)
    if land == "Residential (Plotted)":
        r = base_value(
            "far.purchasable.min_road", "m", b.cite(QUOTE["road_9"], "9.2.1(ii)"), "9.2.1(ii)"
        )
        r["value"] = 9
    elif land == "Residential (Group Housing)":
        r = base_value("far.purchasable.min_road", "m", {}, "9.2.1(ii)")
        r["rows"] = [
            {"area_class": "built_up", **b.cite(QUOTE["road_9"], "9.2.1(ii)"), "value": 9},
            {"area_class": "non_built_up", **b.cite(QUOTE["road_12"], "9.2.1(ii)"), "value": 12},
        ]
    else:
        r = base_value(
            "far.purchasable.min_road", "m", b.cite(QUOTE["road_12"], "9.2.1(ii)"), "9.2.1(ii)"
        )
        r["value"] = 12
    sheet["values"].append(r)
    if not any(v["key"] == "far.max" for v in sheet["values"]):
        h["instrument_notes"].append(
            {
                "clause": "9.2",
                "text": "No maximum FAR is given for this use type, so no purchasable FAR can be computed though its factor is known.",
            }
        )
    h["instrument_notes"].append(
        {
            "clause": "9.2.3",
            "text": "The § 9.2.3 table prints its maximum FAR column as a share of B1 in every row; read with its own columns it would be a share of B2 and B3. The sheet takes from that table only the share that is purchasable; for the maximum the chapter figures prevail (§ 9.2.3 Note-1).",
        }
    )


def add_second_road(b: Builder, cid: str, sheet: J) -> None:
    """A corner plot's side takes the front's setback (B0.22 R4): said by two tables only."""
    if cid in PLOTTED:
        clause, page = "3.2.4.1 Note 2", 64
    elif cid in SHOP_TABLE:
        clause, page = "3.2.4.3 Note 4", 65
    else:
        return
    v = base_value("setback.second_road", "m", b.cite(QUOTE["corner_side"], clause, page), clause)
    v["value"] = "front"
    v["note"] = (
        "For new layouts. In a layout already approved that prescribes no setback, the note allows a side of 1.5 m on a corner plot up to 500 m², and the side of the table above that. The sheet keeps the front's, the larger."
    )
    sheet["values"].append(v)


def add_high_rise(b: Builder, sheet: J) -> None:
    v = base_value(
        "high_rise.threshold", "m", b.cite(QUOTE["high_rise"], "1.2(m)"), "1.2(m); 10.1.3(a)"
    )
    v["value"] = 15
    v["guidance"] = {
        "source": "NBCS 2026 (SP 7:2026)",
        "value": 24,
        "clause": "Part F, 2.39 (High Rise Building: 24 m or above, irrespective of occupancy); guidance only, Part F says it is for guidance and referral",
    }
    v["note"] = (
        "15 m without stilt and 17.5 m with stilt (definition 1.2(m)); § 10.1.3(a) asks a fire safety certificate above 15 m. The bye-laws cite the National Building Code as amended from time to time, not a named edition. Recorded and shown, applied from B1."
    )
    sheet["values"].append(v)


def add_rooms(b: Builder, sheet: J, extract: J) -> None:
    h = sheet["header"]
    rooms = extract["room_minimums"]
    for e in rooms:
        rest = e["key"].removeprefix("room.min.")
        base, _, measure = rest.rpartition(".")
        if base in ROOMS and measure in ("area", "width", "height"):
            key = f"room.min.{ROOMS[base]}.{measure}"
            cite = b.cite(e["quote"], e["clause"], e["pdf_page"])
            v = base_value(key, "m2" if measure == "area" else "m", cite, e["clause"])
            v["value"] = value_of(e["value"])
            sheet["values"].append(v)
        elif rest == "bathroom_or_wc.height":
            for rid in BATH_HEIGHT_TO:
                cite = b.cite(e["quote"], e["clause"], e["pdf_page"])
                v = base_value(f"room.min.{rid}.height", "m", cite, e["clause"])
                v["value"] = value_of(e["value"])
                sheet["values"].append(v)
        else:
            h["not_expressed"].append(
                {
                    "clause": e["clause"],
                    "text": f"{rest.replace('_', ' ')}: {value_of(e['value'])} {e['unit']}, not a room minimum the sheet holds.",
                }
            )


# A note is read by a person: the sheet's own keys are written in words.
KEYS_IN_WORDS = {
    "setback.rear": "Rear setback",
    "setback.side_1": "Side setback, first side",
    "setback.side_2": "Side setback, second side",
    "far.base": "Floor area ratio",
    "far.max": "Maximum floor area ratio",
    "(no height.max": "(no height",
    "height.max": "Height",
    "plot.min_area": "Least plot area",
    "scheme.min_area": "Least area of the scheme",
    "kitchen.area": "kitchen, area",
    "habitable.clear": "habitable room, clear",
    "habitable.height": "habitable room, height:",
}


def in_words(sheet: J) -> None:
    for part in ("instrument_notes", "not_expressed"):
        for note in sheet["header"][part]:
            for key, words in KEYS_IN_WORDS.items():
                note["text"] = note["text"].replace(key, words)
            if re.search(r"\b[a-z]+\.[a-z][a-z_]+\b", note["text"]):
                sys.exit(f"{sheet['header']['use_type']}: a raw key in a note: {note['text']}")


def plain(text: str) -> str:
    for a, b in WORDING["plain"]:
        text = text.replace(a, b)
    return text


# What a note still leaves open now that its rule is applied (B0.22 R4).
PARTLY_APPLIED = {
    "3.2.4.1 Note-1": "a further part of the ground coverage. Semi-detached houses, and row houses by clarification I/1150142/2025, point 10, may also build on 40% of the rear setback; not with a stilt floor, and on a corner plot only after the side setback. The ground coverage allowed here leaves this out, so more may be possible.",
    "3.2.4.3 Note-1": "light and ventilation. With them, a commercial building whose ground floor covers up to 500 m² needs no rear or side setback on a plot of any size, except along the second road of a corner plot. The sheet applies this below 300 m² of plot; from 300 m² it keeps the figures of the table, so more may be possible",
    "3.2.4.3 Note-4": "whether the layout is already approved. Corner plot side setback: the front's is applied. In an approved layout that prescribes none, the note allows 1.5 m up to 500 m² of plot and the table's side above that",
    "3.2.4.1 Note-2": "whether the layout is already approved. Corner plot side setback: the front's is applied. In an approved layout that prescribes none, the note allows 1.5 m up to 500 m² of plot",
}


MULTI_UNIT_REAR = "Not checked: a further part of the ground coverage. Semi-detached houses, and row houses by clarification I/1150142/2025, point 10, may build on 40% of the rear setback, but not with a stilt floor, which this use must have (3.3.4.8). The ground coverage allowed here leaves it out."


def not_checked(note: J) -> str:
    return "Not checked: " + PARTLY_APPLIED.get(note["clause"], plain(note["summary"]))


def add_notes(cat: J, extract: J, sheet: J) -> None:
    h = sheet["header"]
    cid = cat["id"]
    telescopic_applied = any(v.get("method") == "telescopic" for v in sheet["values"])
    for n in cat["notes"]:
        if n["clause"] == "3.2.2" and telescopic_applied:
            continue  # applied: the base FAR table is telescopic
        if n["clause"] == "5.2.5(ii) table" and cid in CLAUSE_CONFLICTS[0][0]:
            continue  # the withheld row's note names both figures
        if n["clause"] == "9.2.3 Note-3":
            continue  # an instrument note carries it
        if n["clause"] == "6.1.4 Note-2":
            continue  # deleted by the amendment of 21 November 2025
        if n["clause"] == "3.2.4.9" and cid not in PLOTTED:
            continue  # applied; the sheet's own note on § 3.2.4.9 says how
        if n["clause"] == "3.2.2.6 rows 2(a)/2(b)":
            continue  # applied: the rows carry the site's size and the seats
        multi = cid == "residential-plotted-multi-unit" and n["clause"] == "3.2.4.1 Note-1"
        text = MULTI_UNIT_REAR if multi else not_checked(n)
        h["not_expressed"].append({"clause": n["clause"], "text": text})
    for i, u in enumerate(extract["unclear"]):
        targets = UNCLEAR_TO.get(i, set())
        if i == 1:
            continue  # carried by add_purchasable
        if i == 16 and cid not in PLOTTED:
            continue  # carried by the § 3.2.4.9 note
        if i in SETTLED:
            continue  # settled by a later order; `amend` says how
        if cid in targets:
            h["instrument_notes"].append({"clause": u["clause"], "text": plain(u["issue"])})


def case_of(row: J) -> str:
    """The case of a row, or of a value without rows, as one text to look it up by."""
    return json.dumps({k: row[k] for k in CASE if row.get(k) is not None}, sort_keys=True)


def case_words(case: J) -> str:
    """A case in plain words. "Up to 2000" is held as below 2000.01 (`UP_TO_2000`)."""
    parts = []
    for k, label, unit in (
        ("plot_area", "plot", "m²"),
        ("road_width", "road", "m"),
        ("height", "building height", "m"),
    ):
        if k not in case:
            continue
        lo, hi = (None if x is None else (int(x), x > int(x) and k == "plot_area") for x in case[k])
        low = "" if lo is None else f"above {lo[0]}" if lo[1] else f"from {lo[0]}"
        high = "" if hi is None else f"up to {hi[0]}" if hi[1] else f"below {hi[0]}"
        parts.append(f"{label} {' to '.join(p for p in (low, high) if p)} {unit}")
    if "area_class" in case:
        parts.append(case["area_class"].replace("_", "-") + " area")
    return ", ".join(parts) or "every site"


def changed_case(e: J) -> tuple[str, str]:
    """The case of an entry of the second reading's list as this version holds it, and why it is
    open. A row whose conditions or figure this version corrected was not read again in its new
    form, so it stays open. A whole row added beside rows that were right does not open them: both
    readings and the page give it (the 3 m setbacks of parking, § 3.3.4.12)."""
    case, c = dict(e["case"] or {}), e["change"]
    if c is None or c["field"] == "rows":
        return case_of(case), e["reason"]
    if c["field"] == "area_class":
        # Not split: the figure is one for both areas, and a status is held by value, so a split
        # would only ask every plot for its area before it could show a setback.
        return case_of(case), e["reason"]
    if c["field"] in ("road_width", "plot_area"):
        case[c["field"]] = c["to"]
    elif c["field"] == "plot_area and condition":
        case |= c["to"]
    elif c["field"] != "value":
        sys.exit(f"{e['sheet']} {e['key']}: a change of {c['field']} is not one the builder knows")
    return case_of(case), "Corrected in version 4; the corrected form has not been read again."


def review_again(v: J, entries: list[J]) -> None:
    """The third reading's word on a value that the second left open (D-211): `verified` when the
    papers settle every case, else both printed figures and the one the sheet uses."""
    rows = v.get("rows", [{}])
    listed = {case_of(e["case"] or {}): e for e in entries}
    at = f"{entries[0]['sheet']} {v['key']}"
    if len(listed) != len(entries) or sorted(listed) != sorted(case_of(r) for r in rows):
        sys.exit(f"{at}: its cases are not those of the third reading's list")
    for r in rows:
        if (held := (r if "value" in r else v)["value"]) != listed[case_of(r)]["value"]:
            sys.exit(
                f"{at} {case_words(r)}: the sheet has {held}, the third reading another figure"
            )
    said: dict[str, list[str]] = {}
    for r in rows:
        e = listed[case_of(r)]
        if e["note"]:
            said.setdefault(e["note"], []).append(case_words(r))
    settled = all(e["verdict"] == "AGREE" for e in entries)
    if settled:
        v |= {"status": "verified", "confirmed_by": REVIEWER, "confirmed_on": REVIEWED_AGAIN}
    notes = [n if len(at) == len(rows) else f"For {'; '.join(at)}: {n}" for n, at in said.items()]
    lead = [] if settled else ["Not verified."]
    if note := " ".join([*([v["note"]] if "note" in v else []), *lead, *notes]):
        v["note"] = note


def review(sheet: J, entries: list[J], again: dict[str, list[J]]) -> None:
    """Marks a value `verified` when the second reading's list says so of every one of its cases,
    else leaves it `unverified` with the list's reasons (B0.26 R6, R7). The format holds a status
    by value, not by case. Every case must be on the list once, and the list may name no other."""
    cid = sheet["header"]["use_type"]
    listed: dict[str, dict[str, str]] = {}
    for e in entries:
        case, reason = changed_case(e)
        cases = listed.setdefault(e["key"], {})
        if case in cases:
            sys.exit(f"{cid} {e['key']}: {case} is on the second reading's list twice")
        cases[case] = "" if e["status"] == "verified" else reason
        if e["change"] and e["change"]["field"] == "rows":
            # The row the list adds: both readings and the text give it.
            cases[case_of({})] = ""
    for v in sheet["values"]:
        cases = listed.pop(v["key"], {})
        if v["key"] in again:
            review_again(v, again.pop(v["key"]))
            continue
        rows = v.get("rows", [{}])
        if sorted(cases) != sorted(case_of(r) for r in rows):
            sys.exit(f"{cid} {v['key']}: its cases are not those of the second reading's list")
        if not any(cases.values()):
            v |= {"status": "verified", "confirmed_by": REVIEWER, "confirmed_on": REVIEWED}
            continue
        why: dict[str, list[str]] = {}
        for r in rows:
            if reason := cases[case_of(r)]:
                why.setdefault(reason, []).append(case_words(r))
        agreed = sum(not reason for reason in cases.values())
        said = [
            reason if len(why) == 1 and not agreed else f"For {'; '.join(at)}: {reason}"
            for reason, at in why.items()
        ]
        if agreed:
            said.append("Both readings agree on the other rows.")
        v["note"] = " ".join([*([v["note"]] if "note" in v else []), "Not verified.", *said])
    if again:
        sys.exit(f"{cid}: the third reading's list has values the sheet does not: {[*again]}")
    if listed:
        sys.exit(f"{cid}: the second reading's list has values the sheet does not: {[*listed]}")


def main() -> int:
    cast(Any, sys.stdout).reconfigure(encoding="utf-8")
    ap = argparse.ArgumentParser()
    ap.add_argument("--extract", default=str(DATA / "extract" / "up2025-extract.json"))
    ap.add_argument("--pages", default=str(DATA / "sources" / "up-da-bye-laws-2025.pages.txt"))
    ap.add_argument("--pdf", default=str(DATA / "sources" / "up-da-bye-laws-2025.pdf"))
    ap.add_argument("--review", default=str(DATA / "review" / "verified-list.json"))
    ap.add_argument("--again", default=str(DATA / "review" / "third-list.json"))
    a = ap.parse_args()
    read_again: dict[str, list[J]] = {}
    for e in json.loads(Path(a.review).read_text(encoding="utf-8")):
        read_again.setdefault(e["sheet"], []).append(e)
    third: dict[str, dict[str, list[J]]] = {}
    for e in json.loads(Path(a.again).read_text(encoding="utf-8")):
        third.setdefault(e["sheet"], {}).setdefault(e["key"], []).append(e)
    extract = json.loads(Path(a.extract).read_text(encoding="utf-8"))
    b = Builder(Pages(Path(a.pages)))
    for o in ORDERS:
        read = DATA / "sources" / f"{o['file']}.read.txt"
        if read.exists():
            b.orders[o["id"]] = Pages(read)
        b.order_sources.append(
            {
                "id": o["id"],
                "title": o["title"],
                "order": o["order"],
                "url": o["url"],
                "archived_sha256": hashlib.sha256(
                    (DATA / "sources" / f"{o['file']}.pdf").read_bytes()
                ).hexdigest(),
                "retrieved": o.get("retrieved", AMENDED),
            }
        )
    b.pdf_sha = hashlib.sha256(Path(a.pdf).read_bytes()).hexdigest()
    OUT.mkdir(parents=True, exist_ok=True)
    QUOTES_OUT.mkdir(parents=True, exist_ok=True)
    report: list[str] = []
    n = 0
    for cat in extract["categories"]:
        if cat["id"] == HEIGHT_TABLE:
            continue
        b.quotes = {}
        sheet = build_sheet(b, cat, extract, report)
        name = f"da-{cat['id']}"
        review(sheet, read_again.pop(name, []), third.pop(name, {}))
        in_words(sheet)
        (OUT / f"{name}.json").write_text(
            json.dumps(sheet, ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n"
        )
        (QUOTES_OUT / f"{name}.quotes.json").write_text(
            json.dumps(b.quotes, ensure_ascii=False, indent=1) + "\n", encoding="utf-8"
        )
        n += 1
    if read_again or third:
        sys.exit(f"the lists name sheets not built: {sorted(read_again)} {sorted(third)}")
    print(f"{n} sheets written to {OUT.relative_to(ROOT)}")
    for r in report:
        print("  " + r)
    return 0


if __name__ == "__main__":
    sys.exit(main())
