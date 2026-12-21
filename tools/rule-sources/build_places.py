#!/usr/bin/env python3
"""Builds `packs/rule-sheets/places.json`: the states held and their authorities (B0.20 D3).

The state's outline comes from Natural Earth 10m "states and provinces" (public domain), kept
with the archived sources outside the repository. The authorities' centres are the coordinates
of their towns in Wikidata (CC0). Which rules an authority follows comes from the orders the
rule sheets cite (D-162).
"""

import io
import json
import struct
import zipfile
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[2]
ZIP = ROOT / "data" / "packs" / "sources" / "ne_10m_admin_1_states_provinces.zip"
OUT = ROOT / "packs" / "rule-sheets" / "places.json"
STEM = "ne_10m_admin_1_states_provinces"

# Name, town's Wikidata item, latitude, longitude.
DEVELOPMENT = [
    ("Agra Development Authority", "Q42941", 27.18, 78.02),
    ("Aligarh Development Authority", "Q201832", 27.88, 78.08),
    ("Ayodhya Development Authority", "Q186040", 26.7992, 82.2044),
    ("Bareilly Development Authority", "Q213026", 28.364, 79.415),
    ("Firozabad-Shikohabad Development Authority", "Q1452991", 27.15, 78.42),
    ("Ghaziabad Development Authority", "Q207098", 28.6667, 77.4167),
    ("Gorakhpur Development Authority", "Q5584396", 26.7611, 83.3667),
    ("Jhansi Development Authority", "Q242995", 25.4486, 78.5696),
    ("Kanpur Development Authority", "Q66568", 26.4725, 80.3311),
    ("Lucknow Development Authority", "Q47916", 26.847, 80.947),
    ("Meerut Development Authority", "Q200237", 28.98, 77.7064),
    ("Moradabad Development Authority", "Q330643", 28.8389, 78.7769),
    ("Prayagraj Development Authority", "Q162442", 25.45, 81.85),
    ("Varanasi Development Authority", "Q79980", 25.3189, 83.0128),
]
INDUSTRIAL = [
    ("Noida Authority", "Q278204", 28.57, 77.32),
    ("Greater Noida Industrial Development Authority", "Q2711899", 28.4962, 77.536),
    ("Yamuna Expressway Industrial Development Authority", "Q2281629", 28.13, 77.55),
    ("Gorakhpur Industrial Development Authority", "Q609787", 26.75, 83.2167),
]
# Industrial authorities without one town: areas all over the state, or a new area whose place
# was not found in an official document.
NO_CENTRE = [
    "Bundelkhand Industrial Development Authority",
    "Uttar Pradesh State Industrial Development Authority",
    "Uttar Pradesh Expressways Industrial Development Authority",
]
REGULATIONS = "the Building Regulations 2026 of the industrial development authorities (notification 5322/77-4-26 of 12 October 2026)"


def outline(code: str) -> list[list[float]]:
    """The state's one outline as [longitude, latitude], to 4 decimals (about 11 m)."""
    z = zipfile.ZipFile(io.BytesIO(ZIP.read_bytes()))
    dbf, shp = z.read(f"{STEM}.dbf"), z.read(f"{STEM}.shp")
    count, head, size = struct.unpack("<IHH", dbf[4:12])
    index = next(
        i for i in range(count) if code.encode() in dbf[head + i * size : head + (i + 1) * size]
    )
    at = 100
    for _ in range(index):
        at += 8 + 2 * struct.unpack(">I", shp[at + 4 : at + 8])[0]
    body = shp[at + 8 : at + 8 + 2 * struct.unpack(">I", shp[at + 4 : at + 8])[0]]
    kind, parts, points = (
        struct.unpack("<I", body[:4])[0],
        *struct.unpack("<II", body[36:44]),
    )
    if (kind, parts) != (5, 1):
        raise SystemExit(f"{code}: not one outline (shape {kind}, {parts} parts)")
    ring = [
        [round(v, 4) for v in struct.unpack("<dd", body[48 + 16 * i : 64 + 16 * i])]
        for i in range(points)
    ]
    kept = [p for i, p in enumerate(ring) if i == 0 or p != ring[i - 1]]
    return kept[:-1] if kept[0] == kept[-1] else kept


def authority(name: str, item: str, lat: float, lon: float, kind: str) -> Any:
    a: dict[str, Any] = {"name": name, "kind": kind, "latitude": lat, "longitude": lon}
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
                # The outline was compared with the 75 districts' outline of geoBoundaries on
                # 2026-12-22: half its corners lie within 1.24 km of it, all within 5.78 km.
                "edge_margin": 6000.0,
                "source": {
                    "title": "Natural Earth 10m admin 1 states and provinces, public domain",
                    "url": "https://www.naturalearthdata.com/downloads/10m-cultural-vectors/",
                },
                "other_regulations": REGULATIONS,
                "authorities": [authority(*a, "development") for a in DEVELOPMENT]
                + [authority(*a, "industrial") for a in INDUSTRIAL]
                + [
                    {"name": n, "kind": "industrial", "latitude": None, "longitude": None}
                    for n in NO_CENTRE
                ],
                "outline": outline("IN-UP"),
            }
        ],
    }
    text = json.dumps(places, ensure_ascii=False, separators=(",", ":"))
    text = text.replace('{"name"', '\n{"name"').replace('"outline"', '\n"outline"')
    OUT.write_text(text + "\n", encoding="utf-8", newline="\n")
    print(f"{OUT.relative_to(ROOT)}: {OUT.stat().st_size} bytes")


if __name__ == "__main__":
    main()
