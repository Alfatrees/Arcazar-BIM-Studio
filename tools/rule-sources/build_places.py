#!/usr/bin/env python3
"""Builds `packs/rule-sheets/places.json`: the states held and their authorities (B0.20 D3).

The state's outline is that of geoBoundaries (CC BY 2.5 IN), thinned. The authorities are those the
state's housing department lists and those the industrial regulations of 2026 name; their centres
are the coordinates of their towns in Wikidata (CC0). The files read are archived outside the
repository. Which rules an authority follows comes from the orders the sheets cite (D-162, D-163).
"""

import json
import math
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[2]
SOURCES = ROOT / "data" / "packs" / "sources"
MAP = SOURCES / "geoBoundaries-IND-ADM1.geojson"
LISTS = SOURCES / "up-authorities-2026-12-22"
TOWNS = json.loads((LISTS / "wikidata_towns.json").read_text(encoding="utf-8"))
OUT = ROOT / "packs" / "rule-sheets" / "places.json"

Row = tuple[str, tuple[str, ...], str | None, float | None, float | None]

# Name, other names, town's Wikidata item, latitude, longitude. The 29 development authorities the
# housing department lists, under the Act of 1973.
DEVELOPMENT: list[Row] = [
    ("Agra Development Authority", (), "Q42941", 27.18, 78.02),
    ("Aligarh Development Authority", (), "Q201832", 27.88, 78.08),
    ("Ayodhya Development Authority", (), "Q186040", 26.7992, 82.2044),
    ("Azamgarh Development Authority", (), "Q526757", 26.06, 83.19),
    ("Baghpat-Baraut-Khekra Development Authority", (), "Q624402", 28.95, 77.22),
    ("Banda Development Authority", (), "Q2575623", 25.4833, 80.3333),
    ("Bareilly Development Authority", (), "Q213026", 28.364, 79.415),
    ("Basti Development Authority", (), "Q2574579", 26.7944, 82.7328),
    ("Bulandshahr Development Authority", (), "Q861248", 28.4069, 77.8497),
    (
        "Firozabad-Shikohabad Development Authority",
        ("Firozabad Development Authority",),
        "Q1452991",
        27.15,
        78.42,
    ),
    ("Ghaziabad Development Authority", (), "Q207098", 28.6667, 77.4167),
    ("Gorakhpur Development Authority", (), "Q5584396", 26.7611, 83.3667),
    (
        "Hapur-Pilkhuwa Development Authority",
        ("Hapur Development Authority",),
        "Q11139912",
        28.73,
        77.7755,
    ),
    ("Jhansi Development Authority", (), "Q242995", 25.4486, 78.5696),
    ("Kanpur Development Authority", (), "Q66568", 26.4725, 80.3311),
    ("Khurja Development Authority", (), "Q2235607", 28.25, 77.85),
    ("Lucknow Development Authority", (), "Q47916", 26.847, 80.947),
    (
        "Mathura-Vrindavan Development Authority",
        ("Mathura Development Authority",),
        "Q200311",
        27.4924,
        77.6737,
    ),
    ("Meerut Development Authority", (), "Q200237", 28.98, 77.7064),
    (
        "Mirzapur-Vindhyachal Development Authority",
        ("Mirzapur Development Authority",),
        "Q888908",
        25.145,
        82.5653,
    ),
    ("Moradabad Development Authority", (), "Q330643", 28.8389, 78.7769),
    ("Muzaffarnagar Development Authority", (), "Q2768828", 29.4675, 77.705),
    ("Orai Development Authority", (), "Q640646", 25.98, 79.47),
    ("Prayagraj Development Authority", (), "Q162442", 25.45, 81.85),
    ("Raebareli Development Authority", (), "Q1000485", 26.2338, 81.2336),
    ("Rampur Development Authority", (), "Q1487593", 28.8101, 79.027),
    ("Saharanpur Development Authority", (), "Q242895", 29.964, 77.546),
    (
        "Unnao-Shuklaganj Development Authority",
        ("Unnao Development Authority",),
        "Q939610",
        26.55,
        80.48,
    ),
    ("Varanasi Development Authority", (), "Q79980", 25.3189, 83.0128),
    # Named beside them in the bye-laws' definition of an authority; it works all over the state.
    (
        "Uttar Pradesh Housing and Development Board",
        ("Uttar Pradesh Awas Evam Vikas Parishad", "Awas Vikas Parishad", "UPAVP"),
        None,
        None,
        None,
    ),
]
# The four the department lists under the Act of 1986, which the bye-laws' definition of an
# authority does not name. Of Kapilvastu the lists name no town.
SPECIAL_AREA: list[Row] = [
    (
        "Chitrakoot Special Area Development Authority",
        ("Chitrakoot Development Authority",),
        "Q2341590",
        25.2,
        80.9,
    ),
    ("Kushinagar Special Area Development Authority", (), "Q825673", 26.7403, 83.8889),
    (
        "Shaktinagar Special Area Development Authority",
        ("Sonbhadra Special Area Development Authority",),
        "Q12453741",
        24.1219,
        82.6948,
    ),
    ("Kapilvastu Development Authority", ("Kapilavastu Development Authority",), None, None, None),
]
# Those named in clause 1.1(iii) of the Building Regulations 2026. Two work all over the state.
INDUSTRIAL: list[Row] = [
    (
        "New Okhla Industrial Development Authority",
        ("Noida Authority", "NOIDA"),
        "Q278204",
        28.57,
        77.32,
    ),
    (
        "Greater Noida Industrial Development Authority",
        ("Greater Noida Authority", "GNIDA"),
        "Q2711899",
        28.4962,
        77.536,
    ),
    (
        "Yamuna Expressway Industrial Development Authority",
        ("Yamuna Authority", "YEIDA"),
        "Q2281629",
        28.13,
        77.55,
    ),
    ("Gorakhpur Industrial Development Authority", ("GIDA",), "Q609787", 26.75, 83.2167),
    ("Bundelkhand Industrial Development Authority", ("BIDA",), None, None, None),
    ("Uttar Pradesh State Industrial Development Authority", ("UPSIDA",), None, None, None),
    ("Uttar Pradesh Expressways Industrial Development Authority", ("UPEIDA",), None, None, None),
]
REGULATIONS = "the Building Regulations 2026 of the industrial development authorities (notification 5322/77-4-26 of 12 October 2026)"


# The outline is thinned to corners no further than this from the line, metres.
THIN = 100.0


def thin(line: list[list[float]]) -> list[list[float]]:
    """The line without the corners that lie within `THIN` of it (Douglas and Peucker)."""
    east = 111_320.0 * math.cos(math.radians(line[0][1]))
    flat = [(x * east, y * 110_600.0) for x, y in line]
    keep, todo = {0, len(line) - 1}, [(0, len(line) - 1)]
    while todo:
        a, b = todo.pop()
        (ax, ay), (bx, by) = flat[a], flat[b]
        dx, dy = bx - ax, by - ay
        size = dx * dx + dy * dy
        far, at = THIN, None
        for i in range(a + 1, b):
            px, py = flat[i][0] - ax, flat[i][1] - ay
            t = max(0.0, min(1.0, (px * dx + py * dy) / size)) if size else 0.0
            d = math.hypot(px - t * dx, py - t * dy)
            if d > far:
                far, at = d, i
        if at is not None:
            keep.add(at)
            todo += [(a, at), (at, b)]
    return [line[i] for i in sorted(keep)]


def outlines(name: str) -> list[list[list[float]]]:
    """The state's parts, each as [longitude, latitude] to 5 decimals (about 1 m)."""
    states = json.loads(MAP.read_text(encoding="utf-8"))["features"]
    [state] = [s for s in states if s["properties"]["shapeName"] == name]
    shape = state["geometry"]
    parts = shape["coordinates"] if shape["type"] == "MultiPolygon" else [shape["coordinates"]]
    found = []
    for rings in parts:
        if len(rings) != 1:
            raise SystemExit(f"{name}: a part with a hole")
        ring = rings[0]
        # Thinned as two lines, between the first corner and the one furthest from it.
        half = max(range(len(ring)), key=lambda i: math.dist(ring[i], ring[0]))
        ring = thin(ring[: half + 1])[:-1] + thin(ring[half:])[:-1]
        if len(ring) >= 3:
            found.append([[round(x, 5), round(y, 5)] for x, y in ring])
    return found


def authority(row: Row, kind: str) -> Any:
    name, aliases, item, lat, lon = row
    a: dict[str, Any] = {"name": name, "aliases": aliases, "kind": kind}
    a |= {"latitude": lat, "longitude": lon}
    if item is not None:
        # The coordinates are the archived ones of the town's item.
        spots = [
            (p["latitude"], p["longitude"])
            for c in TOWNS[item]["claims"]["P625"]
            for p in [c["mainsnak"]["datavalue"]["value"]]
        ]
        if not any(abs(p - lat) < 1e-3 and abs(q - lon) < 1e-3 for p, q in spots):
            raise SystemExit(f"{name}: {item} lies at {spots}, not {lat}, {lon}")
        a["source"] = f"https://www.wikidata.org/wiki/{item}"
    return a


def main() -> None:
    places = {
        "format": 1,
        "states": [
            {
                "country": "IN",
                "name": "Uttar Pradesh",
                "regulatory_family": "IN-UP:DA-2025",
                # Measured both ways, every 50 m of line, against the outlines of the Survey of
                # India and of OpenStreetMap on 2026-12-22: at most 3.3 km apart.
                "edge_margin": 3500.0,
                "source": {
                    "title": "geoBoundaries gbOpen IND ADM1 (2011), from DataMeet, CC BY 2.5 IN",
                    "url": "https://www.geoboundaries.org/",
                },
                "other_regulations": REGULATIONS,
                "authorities": [authority(r, "development") for r in DEVELOPMENT]
                + [authority(r, "special_area") for r in SPECIAL_AREA]
                + [authority(r, "industrial") for r in INDUSTRIAL],
                "outlines": outlines("Uttar Pradesh"),
            }
        ],
    }
    text = json.dumps(places, ensure_ascii=False, separators=(",", ":"))
    text = text.replace('{"name"', '\n{"name"').replace('"outlines"', '\n"outlines"')
    OUT.write_text(text + "\n", encoding="utf-8", newline="\n")
    print(f"{OUT.relative_to(ROOT)}: {OUT.stat().st_size} bytes")


if __name__ == "__main__":
    main()
