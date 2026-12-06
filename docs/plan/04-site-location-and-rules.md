---
id: PLAN-04
title: "Site and location"
type: plan
section: 4
status: approved
owner: Prakash
updated: 2026-12-06
summary: "Locating a site on a map, getting the plot in, the AI rule sheet and its statuses, community rule sheets"
read_when: "Building the map, plot entry, rule sheets or the rule engine (B0.5, B0.6, B1)"
source: "Arcazar BIM Studio - Core Development Plan.html, section 04"
editable_by_agent: false
---
# 04 Site and location

Every project has a place. The application finds it on a map, brings in what surrounds it, takes the plot by tracing, by dimensions or from a survey drawing, and researches what the rules allow there.

## 4.1 Locating the site

1. **Locate**: Search an address, enter coordinates, or drop a pin. Country, state and authority follow from it.
2. **Frame**: Draw the extent of surroundings to bring in, from one plot to a whole neighbourhood.
3. **Choose layers**: Terrain, roads, buildings, water, trees and imagery. Each shows its source and licence before you accept it.
4. **Context model**: Neighbours become simple white massing on real terrain. Roads carry their widths. All of it is editable.
5. **Site boundary**: Trace the plot on the map, enter it by dimensions, or import a survey drawing.

## 4.2 Getting the plot in

| Input | How it is entered | What to know |
| --- | --- | --- |
| **Plot boundary** | Trace it on the map, type each side and angle, type survey bearings and distances, sketch it to scale, or import a DXF and pick the boundary | Any number of sides, with curved edges. The legal boundary always comes from the title document or survey, never from a map. |
| **Road widths** | Read from the map as a starting value, then typed or confirmed for each edge | They drive setbacks and FAR, so they are confirmed against the master plan |
| **North** | Set by the map, or read from the survey drawing | Needed for sun and shadow |
| **Levels** | From the terrain layer, corrected with spot levels and pads | Global terrain data is coarse. Survey levels replace it where they exist. |
| **Surroundings** | Imported with the map as a context model, then corrected or added to by hand | They appear in every view and cast shadows |
| **Existing features** | Trees, structures, utilities and easements, drawn or imported with the survey | Marked to keep or remove |

## 4.3 The AI rule sheet

A rule sheet is a short table of the values that decide what can be built on a plot. The application does not need a hand-built rule pack for every city before it is useful there. The AI researches the bye-laws for the location and fills the sheet, and a person confirms it.

1. **Research**: The agent finds the bye-laws in force for the authority
2. **Fill**: Each value is entered with its clause and a link to its source
3. **Confirm**: You check each value and confirm or correct it
4. **Compute**: The rule engine applies the sheet. The AI does no arithmetic.
5. **Reuse**: A confirmed sheet is saved to your library for the next project there

| Status of a value | What it means | How it shows |
| --- | --- | --- |
| `Verified` | Checked by us against the bye-law text and tested on worked examples. Ships with the product. | No mark |
| `Community` | Added and confirmed by a user, then shared with every other user | Who confirmed it, when, and how many others have confirmed or disputed it |
| `Confirmed` | Researched by the AI, then checked and confirmed by you. Private until you share it. | Your name and the date beside it |
| `Unverified` | Researched by the AI and not yet confirmed | A visible mark on the canvas and on every page of every report |

### Verified at the first release

- **Ten cities in Uttar Pradesh, and Delhi** (Places): The ten cities and their authorities are fixed at the start of B1. One authority and one building category are verified in B0 to prove the engine.
- **Five** (Building categories): Residential, commercial, industrial, healthcare, and institutional and educational.
- **Added by users** (Everywhere else): Any user can add the bye-laws of any city in any state. Once shared, the sheet is there for every other user.

### Adding a city yourself

1. **Name the place**: State, city, authority and building category
2. **Research**: The AI fills the sheet from the bye-laws, or you upload the bye-law document
3. **Confirm**: You check each value against its clause
4. **Share**: One button publishes the sheet to the community library
5. **Others build on it**: They use it, confirm it, correct it as a new version, or report an error

- A shared sheet carries its values, clauses and sources, and nothing about the project it was made for.
- Each sheet records the edition and date of the bye-laws it follows. When they are amended, a new version is made, and a project keeps the version it used until its designer updates it.
- A community sheet that is well used and undisputed can be promoted to verified after our own check.
- A disputed value shows as disputed to everyone until it is settled.

| What a rule sheet holds | Detail |
| --- | --- |
| **Use and building type** | Land use zone and the category of building the rules apply to |
| **Setbacks** | Front, rear and sides, including where they vary with plot size, road width or building height |
| **FAR** | Base, purchasable and premium, and what is excluded from the count |
| **Ground coverage** | The maximum share of the plot that may be built on |
| **Height** | The limit, how it follows road width, and a flag where an airport or monument zone needs your own check |
| **Parking** | The norm by use and built-up area |
| **Other limits** | Basement, stilt, open space, and the thresholds at which fire tender access applies |

> **The AI fills the sheet. It is not the authority.** Bye-laws are amended, and an AI can misread or invent a clause. That is why every value shows its source, nothing counts as checked until a person confirms it, and the engine does every calculation. The architect remains responsible for the figures that go into a report.

## 4.4 The map and where its data comes from

| Part | Choice | Why |
| --- | --- | --- |
| **Map display** | MapLibre GL JS, an open-source map renderer | No fee for each map view, and no terms that stop us storing and editing what we bring in |
| **Map tiles** | OpenFreeMap's public tiles while developing. For production, a Protomaps tile file on our own storage, with OpenFreeMap as the fallback. | Both are built on OpenStreetMap data. OpenFreeMap needs no key and allows commercial use. A self-hosted Protomaps file has no usage fees beyond storage and traffic. |
| **Address search** | A search service chosen in the B0 specification. Coordinates can always be typed instead. | The free public OpenStreetMap search is not meant for commercial volumes, and Indian addresses need testing before a service is chosen |
| **Roads and buildings** | OpenStreetMap and Overture data | Open data can be turned into an editable context model |
| **Terrain** | Open global elevation data, replaced by survey levels where they exist | Good for context, not for cut and fill on a small plot |
| **Satellite backdrop** | An optional paid layer | For display only |
| **GeoLibre** | Not embedded. Used as a reference, and as a companion tool for preparing map data. | It is a complete open-source GIS application built on the same libraries we use. Its own screens and data model would sit inside ours as a foreign part, and what we need from a map is narrow. Its code is under the MIT licence, so a part that fits can be reused. |

### Data sources by layer: open route, paid route and what to know

| Layer | Open source route | Paid route | What to know |
| --- | --- | --- | --- |
| **Base map** | OpenStreetMap data drawn with MapLibre, an open-source map renderer | Google Maps Platform, Mapbox | OpenStreetMap needs attribution and its licence is share-alike for the data |
| **Neighbouring buildings** | OpenStreetMap footprints and heights. [Overture Maps buildings](https://docs.overturemaps.org/attribution), under the Open Database License | Google Photorealistic 3D Tiles as a visual backdrop | Open data can be turned into editable massing. Coverage and heights vary by city, so missing heights are estimated and marked. |
| **Roads** | OpenStreetMap and Overture transportation | Google, Mapbox | Road widths drive setbacks and FAR, so imported widths are a starting value you confirm against the master plan |
| **Terrain** | Global elevation models such as ASTER GDEM | Survey or drone data you upload | Global models are coarse. Good for context, not for cut and fill on a small plot. |
| **Imagery** | Open satellite imagery at coarse resolution | Google or Mapbox satellite tiles | Sharp imagery is a paid layer in practice |
| **Plot boundary** | Your survey drawing, bearings and distances, or a traced outline | None dependable | The legal boundary always comes from the title document or survey, never from a map |

> **Google's 3D city model has limits on use.** Google states that Photorealistic 3D Tiles are not survey-grade, that recording measurements from them is prohibited, and that its policies disallow offline use and extracting geodata from the imagery. So the plan uses Google as an optional backdrop only, and builds the editable context model from open data. They are listed under Sources.

## 4.5 What the context model is for

- **Seeing the design in place**: Neighbours, streets and trees around every option, in 2D and 3D, and in every render.
- **Analysis**: Sun hours, shadows cast on and by neighbours, views, noise from roads, wind exposure.
- **Rules**: Road widths per edge, corner plots, height limits near airports or monuments flagged from the location.
- **Editing the surroundings**: Add a missing neighbour, correct a height, sketch a planned road. Context is a layer like any other.

