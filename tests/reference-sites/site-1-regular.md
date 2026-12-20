# Reference site 1: A regular plot, 12 m × 20 m

Researched and worked out by Claude on 2026-12-21 for B0.6 (§ 8.5). **Not yet confirmed by the
owner**: not a fixture until he does.

1. **The plot.** Corners (0, 0), (12, 0), (12, 20), (0, 20). Area 12 × 20 = 240.00 m².
2. **The edges.** Edge 1 (south, 12 m): front, road 9 m. Edge 2 (east): side. Edge 3 (north): rear. Edge 4 (west): side.
3. **Category and sheet.** Residential, plotted, single unit:
   `packs/rule-sheets/up/da-residential-plotted-single-unit.json`. Band: 150 to below 300 m².
4. **The setbacks.** § 3.2.4.1, page 61, https://invest.up.gov.in/wp-content/uploads/2026/08/Model_Building_Byla_250826.pdf: edge 1 3 m, edge 2 0 m, edge 3 1.5 m, edge 4 0 m.
5. **The working.**
   - Setbacks (§ 3.2.4.1, band 150 to below 300 m²): front 3 m, rear 1.5 m, side 0 m.
   - Envelope: 12 × (20 − 3 − 1.5) = 12 × 15.5 = 186.00 m².
   - Base built-up area, telescopic (§ 3.2.2.1, § 3.2.2): 150 × 2.0 + (240 − 150) × 1.8 = 300 + 162 = 462.00 m².
   - Maximum built-up area: 240 × 2.5 = 600.00 m².
   - Ground coverage, "after setbacks": the envelope, 186.00 m².
   - Height limit (§ 3.2.3, single unit): 15 m.
6. **The data block.**

```json
{
  "sheet": "residential-plotted-single-unit",
  "site": {
    "outline": [
      [
        0,
        0,
        0
      ],
      [
        12,
        0,
        0
      ],
      [
        12,
        20,
        0
      ],
      [
        0,
        20,
        0
      ]
    ],
    "edges": [
      {
        "role": "front",
        "road_width": 9
      },
      {
        "role": "side"
      },
      {
        "role": "rear"
      },
      {
        "role": "side"
      }
    ]
  },
  "expected": {
    "setbacks": [
      3,
      0,
      1.5,
      0
    ],
    "envelope_area": 186.0,
    "base_floor_area": 462.0,
    "max_floor_area": 600.0,
    "coverage_area": 186.0,
    "height": 15.0
  },
  "confirmed_by_owner": null
}
```
