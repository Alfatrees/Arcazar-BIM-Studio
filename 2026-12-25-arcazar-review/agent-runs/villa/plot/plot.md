# The plot for the villa study

For a design study only. It says nothing about who owns the land or whether anyone may build on it.

## Where

Sushant Golf City, a planned residential township in the south of Lucknow, Uttar Pradesh. The application would propose the Lucknow Development Authority; that is not confirmed for this plot. Coordinates are in `plot.json`.

## The plot

- Area **1403 m²** (UTM), 1404 m² by a second method on the globe. Perimeter 163 m.
- Eight sides, with one inward corner where a neighbour's walled enclosure cuts in. It fills 69% of the smallest rectangle around it.
- With an equal setback all round, 949 m² is left at 3 m, 747 m² at 4.5 m, 563 m² at 6 m and 245 m² at 9 m. At 9 m all round, 400 m² of floor needs two storeys.

| Side | Length (m) | Bearing | Next to |
| --- | --- | --- | --- |
| 1 | 49.73 | 125.8° | the road (front) |
| 2 | 18.72 | 26.4° | open grass |
| 3 | 16.05 | 18.1° | open grass |
| 4 | 13.51 | 332.1° | open grass |
| 5 | 11.38 | 265.0° | open grass |
| 6 | 9.04 | 216.1° | back wall of a neighbouring enclosure |
| 7 | 22.72 | 301.7° | side wall of a neighbouring enclosure |
| 8 | 21.69 | 211.5° | lane (second road side) |

The front (side 1) faces south-west to a road with a park across it. Side 8 is on a smaller lane, so this is a corner plot.

**The road.** OpenStreetMap maps it as a residential road, without a name or width, and tags it `access=permissive`: people may use it, but it may belong to the township and not be a public road in law. On the picture the paved part is about 5 m wide. The open width from the plot to the park wall opposite is about 14 m. Take the official width from the layout plan before using it for a bye-law.

## Why I judge it empty

The picture of 15 November 2025 shows only short grass inside the outline: no building, wall, tree crown, water or road. I also looked at older pictures. Those of 8 February 2025, 13 April 2024 and 2 March 2023 (`chosen-older-pictures.jpg`) show no building either. Two things to know:

- In 2024 there was a small heap of loose material at the north-west, and in 2023 more scrub. A worn path ran just east of the outline, so I kept the plot west of it. Faint wear marks show in the grass near the north-east corner.
- The picture is 13 months old. New enclosures were built beside the plot between 2023 and 2025, so building may have started since.

Two small pale objects stand on the road verge, outside the outline. They may be service boxes or poles. I saw no power line, but a thin wire would not show at this resolution (0.46 m).

## How it was chosen

A script took roads, buildings and land uses from OpenStreetMap for south and east Lucknow and listed gaps of the right size and shape. I looked at 100 of these on aerial pictures, and at seven wider views. Most gaps had buildings that the map does not show. The chosen plot came from a wider view.

| Rejected | Why |
| --- | --- |
| 1 | Older pictures show rows of planted trees around it, so it may be a planned green. It is close to a rectangle with a clipped corner. |
| 2 | A path along one side, trees in 2024, marks like furrows in February 2025, and a worn patch that people seem to use. |
| 3 | Looks like the grounds of the large building and car park beside it. |
| 4 | Next to sports courts, with trees; probably school or institution ground. |
| 5 | Buildings inside it, and close to a railway. |
| 6 | A wooded strip beside a water channel, with the road inside the outline. |

Outlines 1 and 3 to 6 were made by the script; 2 and the chosen plot were drawn by eye.

## What is not known

- **Ownership and title.**
- **Exact boundary.** The outline follows walls and road edges where they show. Sides 2 to 5 cross open grass and are my choice. The land is probably several smaller plots in the township's layout. The picture's stated position accuracy is about 8.5 m, so the whole outline may be shifted.
- **Land use in the master plan.** The area looks residential; the plan was not checked.
- **Levels, soil, drainage and flooding.**
- **Services**: water, sewer, electricity, and any line under the ground.

## Sources and terms

- **Map:** © OpenStreetMap contributors, ODbL 1.0, data of 24 December 2026. One download of the area and one address lookup.
- **Pictures:** Esri World Imagery and its archive, Wayback (Esri, Vantor/Maxar, Earthstar Geographics, GIS User Community). Its page puts it under the Esri Master License Agreement, says it may support data collection and editing in ArcGIS apps, and says it is not meant for exporting tiles for offline use. The OpenStreetMap wiki quotes Esri's permission to trace features from it for vector data, given for OpenStreetMap editing. **I could not open Esri's full terms**, so I cannot confirm that they cover this use. Keep these pictures in this private folder; do not publish them or put them in the product before the terms are checked.
- No Google imagery was used.

## Files

`plot.json`; `chosen-close.jpg`, `chosen-wide.jpg`, `chosen-older-pictures.jpg`; `rejected-1` to `rejected-6`, each `-close.jpg` and `-wide.jpg`.
