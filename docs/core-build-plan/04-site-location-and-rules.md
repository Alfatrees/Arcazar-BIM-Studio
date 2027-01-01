---
id: PLAN-04
title: "Site and location"
type: plan
section: 4
status: approved
owner: Prakash
updated: 2027-01-02
summary: "Locating a site on a map, getting the plot in, site facts, the rule sheet in three layers and verified packs, the national code and the legal adoption chain, community rule sheets"
read_when: "Building the map, plot entry, site facts, rule sheets, rule packs or the rule engine (B0.5, B0.6, B1)"
source: "Arcazar BIM Studio - Core Development Plan.html, section 04; revised 2026-12-12 to the adopted plan (D-103); amended 2026-12-23 (D-179) and 2027-01-02 (D-213, D-215)"
editable_by_agent: false
---
# 04 Site and location

Every project has a place. The application finds it on a map, brings in what surrounds it, takes the plot by tracing, by dimensions or from a survey drawing, and researches what the rules allow there.

## 4.1 Locating the site

1. **Locate**: Search an address, enter coordinates, or drop a pin. Country and state follow from it. The application proposes the authority and you choose it (4.10; D-215).
2. **Frame**: Draw the extent of surroundings to bring in, from one plot to a whole neighbourhood.
3. **Choose layers**: Terrain, roads, buildings, water, trees and imagery. Each shows its source and licence before you accept it.
4. **Context model**: Neighbours become simple white massing on real terrain. Roads carry their widths. All of it is editable. Framing, choosing layers and fetching are one action: "Bring in context".
5. **Site boundary**: Trace the plot on the map, enter it by dimensions, or import a survey drawing.

## 4.2 Getting the plot in

| Input | How it is entered | What to know |
| --- | --- | --- |
| **Plot boundary** | Trace it on the map, type each side and angle, type survey bearings and distances, sketch it to scale, or import a DXF and pick the boundary. KML, GeoJSON and CSV come in B1.1 | Any number of sides, with curved edges. The legal boundary always comes from the title document or survey, never from a map. Where several sources exist, the core shows each area and the closure error, and you confirm one (4.10). Several plots can be entered and merged into one site. Areas follow the project's unit system, m² or ft², with no separate land unit for now (D-125); stored values stay metric. |
| **Road widths** | Read from the map as a starting value, then typed or confirmed for each edge: the existing width and the master-plan width | They drive setbacks, height, FAR and purchasable FAR, so they are confirmed against the master plan. Land surrendered for widening changes the plot area used. |
| **Edge roles** | Front, side or rear for each edge, and whether the plot is a corner plot. You name the front; the core proposes the other roles and you accept or change them (D-172, B0.22) | Setbacks differ by edge, and corner plots have their own rules: a side on a road takes the front setback. Without a front there is no envelope |
| **North** | Set by the map, or read from the survey drawing | Needed for sun and shadow |
| **Levels** | From the terrain layer, corrected with spot levels | Global terrain data is coarse. Survey levels replace it where they exist. Cut and fill is computed by the core only once elements exist. The datum and coordinate frame of the project are recorded with the site. |
| **Surroundings** | Imported with the map as a context model, then corrected or added to by hand | They appear in every view and cast shadows |
| **Existing features** | Trees, structures, utilities and easements, drawn or imported with the survey | Marked to keep or remove |
| **Plot facts** | Built-up or non-built-up area, layout approval status, allotment date and allotment conditions, nearby constraints (electric lines, protected monuments, riverbanks) | The rules select their governing base from these facts (4.7). Entered and confirmed by you; context data is never treated as survey. |

## 4.3 The AI rule sheet

**In force since D-156 (with D-147, D-162 to D-164, D-173 and D-215).** The governing bye-laws are one database in our own store, never fetched from the web. The site chooses the sheet; nobody attaches one. The database has its own page, `/bye-laws`, opened from the projects page and from the Rules panel. It holds Uttar Pradesh today: 55 sheets of the 2025 bye-laws, one for each use type. B1.3 puts them in three layers and adds the industrial authorities (4.6). The person chooses the use. Research and "Use a sheet of your own", described below, serve a place the database does not hold, or a project with no pin. A newer version applies only after a person approves it, and says what the older one had wrong.

A rule sheet is a short table of the values that decide what can be built on a plot. The application does not need a hand-built rule pack for every city before it is useful there. The AI researches the bye-laws for the location and fills the sheet, and a person may confirm or replace any value.

1. **Research**: The agent finds the bye-laws in force for the authority, from official sources
2. **Fill**: Each value is entered with its clause, a link to its source, its adoption status, its assurance, the edition and date of the instrument, and a recheck date
3. **Confirm or replace**: Every value is a default. You may confirm it or put your own in its place at any time while designing, with the clause beside it. An unconfirmed value is used and marked, and stops nothing (D-215)
4. **Compute**: The rule engine applies the sheet with a fixed set of built-in formulas (envelope, telescopic FAR, coverage, height, parking). The sheet holds values, not expressions; a value may carry a condition in words (D-173). The AI does no arithmetic.
5. **Reuse**: A sheet you have checked is saved to your library for the next project there

| Status of a value | What it means | How it shows |
| --- | --- | --- |
| `Verified` | Read by Claude against the official bye-law text and tested on worked examples. Ships with the product. Origin shipped, assurance A3. | No mark |
| `Community` | Added and confirmed by a user, then shared with every other user. Origin community, assurance A2. | Who confirmed it, when, and how many others have confirmed or disputed it |
| `Confirmed` | Researched by the AI, then checked and confirmed by you. Private until you share it. Origin user, assurance A2. | Your name and the date beside it |
| `Unverified` | Researched by the AI and not yet confirmed. Origin AI research, assurance A0 (no source checked) or A1 (source and clause recorded, not yet checked by a person). | A visible mark on the canvas and on every page of every report |

### Verified at the first release

- **Every major city of Uttar Pradesh** (Places): One set for the state, and an entry for an authority only where it differs (B1.3, D-215). The 55 sheets by use type hold the bye-laws of 2025, for the development authorities and the Housing Board. The Building Regulations of 12 October 2026 are added for the seven industrial authorities. A town for which no rule set is known to bind gets the state's values as defaults, and the screen says so. Delhi comes in B2.5.
- **Five** (Building categories): Residential, commercial, industrial, healthcare, and institutional and educational.
- **Added by users** (Everywhere else): Any user can add the bye-laws of any city in any state. Once shared, the sheet is there for every other user.

### Adding a city yourself

These steps are for a place the database does not hold (D-164). Sharing with other users needs the hosted service (B1.20, optional, D-213).

1. **Name the place**: State, city, authority and building category
2. **Research**: The AI fills the sheet from the bye-laws, or you upload the bye-law document
3. **Confirm or replace**: You may check any value against its clause, at any time
4. **Share**: One button publishes the sheet to the community library
5. **Others build on it**: They use it, confirm it, correct it as a new version, or report an error

- A shared sheet carries its values, clauses and sources, and nothing about the project it was made for.
- Each sheet records the edition and date of the bye-laws it follows. When they are amended, a new version is made, and a project keeps the version it used until its designer updates it.
- A community sheet that is well used and undisputed can be promoted to verified after our own check. Promotion means we re-enter the values into a reviewed sheet or pack; nothing is promoted by vote alone.
- A disputed value shows as disputed to everyone until it is settled.

| What a rule sheet holds | Detail |
| --- | --- |
| **Use and building type** | Land use zone and the category of building the rules apply to, with the least and greatest plot and the least road. The answer is permitted, not permitted or not known (D-173) |
| **Setbacks** | Front, rear and sides, including where they vary with plot size, road width or building height. Where two apply, the larger is taken and its clause named (D-173 item 4) |
| **FAR** | Base, purchasable and premium, the share that can be bought, and what is excluded from the count. No charge is shown above that share (D-173 item 16) |
| **Ground coverage** | The maximum share of the plot that may be built on |
| **Height** | The limit, how it follows road width, and a flag where an airport or monument zone needs your own check |
| **Parking** | The norm by use and built-up area |
| **Other limits** | Basement, stilt, open space, and the thresholds at which fire tender access applies. B0 does not check parking, basements, the distance between buildings, the fire certificate or the open space of group housing; the panel and the report say so (B0.22) |

> **The AI fills the sheet. It is not the authority.** Bye-laws are amended, and an AI can misread or invent a clause. That is why every value shows its source and its status, an unconfirmed value carries a mark wherever it is used, and the engine does every calculation. The architect remains responsible for the figures that go into a report.

## 4.4 The map and where its data comes from

| Part | Choice | Why |
| --- | --- | --- |
| **Map display** | MapLibre GL JS, an open-source map renderer | No fee for each map view, and no terms that stop us storing and editing what we bring in |
| **Map tiles** | OpenFreeMap's public tiles while developing. For production, a Protomaps tile file on our own storage, with OpenFreeMap as the fallback. | Both are built on OpenStreetMap data. OpenFreeMap needs no key and allows commercial use. A self-hosted Protomaps file has no usage fees beyond storage and traffic. |
| **Address search** | Photon, on OpenStreetMap data, behind our own interface for now (D-044). Coordinates can always be typed instead. | The free public OpenStreetMap search is not meant for commercial volumes, and Indian addresses need testing before a service is chosen |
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

## 4.6 Two layers: the rule sheet and the verified pack

**How a rule sheet is put together (D-215, B1.3).** The core joins three layers into one whole sheet, which the project keeps. Each value names its layer, clause and source.

1. **The state's base sheets.**
2. **The differences of a family or an authority.** A value of a family that has not been compared with its own text shows "not checked". It is never taken silently from the base.
3. **Overlays for a zone,** such as a river bank or the surroundings of an airport. An overlay prohibits, limits, asks for a clearance, or permits more. "The stricter wins" holds only for limits.

**Sheet and pack.** Both exist, each with its own job. The detail of the pack format and the rule language is in `docs/core-build-plan/15-architecture.md` section 9.

- **The rule sheet** (any city, from day one): the sheet of 4.3. It holds values, not expressions, and the core applies them with built-in formulas. A sheet cannot hold the notes of a real bye-law (exemptions, partial exclusions, alternative paths). Where a note matters, the result says "not checked: notes to clause X". It never guesses.
- **The verified pack** (later, where a sheet is not enough): for an authority we have reviewed, a signed pack written in a small rule language replaces the sheet's built-in formulas for that authority and category. A pack can express the notes. No pack is built before two worked Uttar Pradesh rules pass in the language, and a pack ships only after its tests pass. The rule language is a second expression language, used only for rule packs, sharing the decimal and unit types of the first.

| What a result may feed | Rule sheet, unverified (A0, A1) | Rule sheet, confirmed or community (A2) | Verified sheet or pack (A3) |
| --- | --- | --- | --- |
| Envelope and feasibility on screen | Yes, marked | Yes, with the confirmer shown | Yes |
| Feasibility report | Yes, with the mark on every page | Yes, with the confirmer shown | Yes |
| Sanction set export (B2) | Yes, each unconfirmed value marked and listed on the set | Yes, with the confirmer shown | Yes |

Assurance A3 needs a test on each side of every table boundary, one test per exception and note of the clause, and Claude's reading of every table against the official text, by a fresh reader, compared cell by cell. Nobody else's reading is required (D-215).

## 4.7 The national code and the legal adoption chain

The severity of a failed rule comes from the legal force of its source in this jurisdiction, not from the name of the document it was taken from.

- **The national document** of 2026 is called **NBCS 2026** (National Building Construction Standards 2026, SP 7:2026), cited by lettered part. By its own words it is voluntary, and its use depends on adoption. It replaced NBC 2016 (SP 7:2016), which was withdrawn on 30 April 2026.
- **Every citation names its edition.** The Uttar Pradesh bye-laws of 2025 cite NBC 2016 by name. No order of Uttar Pradesh was found that says whether the withdrawn edition or NBCS 2026 now applies (D-215). So the application settles nothing: where the two differ, both values are on the result, each with its edition.
- **Example, the high-rise line.** It is 15 m in the UP bye-laws (§10.1.3, which cite the withdrawn NBC 2016) and 24 m in NBCS 2026 Part F. A 20 m building shows "high-rise under the UP bye-laws (15 m)" and, beside it, "not high-rise under NBCS 2026 Part F (24 m)".
- **Static or ambulatory.** Each citation records whether the law names an edition or says "as amended from time to time". An ambulatory reference to a withdrawn code raises a conflict for a person, with both values shown; the engine does not choose.
- **Every citation declares its adoption status.** A rule that cites a national code or an IS code without a declared adoption status for its regulatory family is refused by the pack check, so a statutory rule cannot drift to a note by default.
- **Regulatory family, not state.** The chain is national, then the regulatory family (in UP, development authorities under the Building Construction and Development Bye-laws 2025, or the seven industrial development authorities under the Building Regulations of 12 October 2026, D-215), then the authority, the zone, overlays (heritage, airport height, riverfront) and project orders entered by a person with the document.
- **Governing base by plot facts.** For a plot allotted or auctioned earlier, the base FAR and coverage of the allotment document apply, or failing that the 2008 bye-laws, with a charge on the difference. The trace names the fact and the clause that decided. "A later date wins" is not the rule.
- **Conflicts** that remain after this are shown to the person with both candidates and clauses, never silently chosen.

Which edition of the national code applies in UP, whether UP has adopted NBCS 2026 for any purpose, and which authority has adopted which instrument from when, are open points in `docs/core-build-plan/13-sources.md`.

## 4.8 Severity and the words used

| Severity | Meaning | Behaviour |
| --- | --- | --- |
| Impossible | Geometrically or logically impossible | The command is refused. These are the only refusals (D-100) |
| Statutory | The source has legal force here: the bye-laws, and any code edition they or a state Act adopt by name | Red, never hidden. Acknowledged by a named person at Issue. It never refuses a design command |
| Professional | Standards or guidance not adopted into law here, including NBCS 2026 where not adopted, and office standards | Amber note |
| Info | Information, missing data | Grey |

The first answer is whether the use is permitted, not permitted or not known; a design where the use is not permitted never passes (D-173). Results never say "compliant", "approved" or a bare "pass". They say, for example, "no breach found in 14 checks of pack X (assurance A2)", with a link to what was not checked. The rules check is one core function, not an agent workflow. An agent may read packs, run checks and propose a rule-sheet value with its clause and source; only a person confirms or replaces a value, overrides, enters a project order or chooses the governing authority. The checker proposes no fixes; a fix with a computable remedy is offered by the core as your own previewed command.

## 4.9 How a statutory value is confirmed, and where packs live

- **A default, never a gate.** Every value is a default that Claude has read against the official text. You may confirm it or replace it at any time. An unconfirmed value is used and marked, and stops nothing (D-215).
- **Official sources.** Each value names its source, from a list of official domains kept as data. What was not compared with its own text says "not checked".
- **Beside the working.** The value is shown in the working it affects, with your own plot filled in and the clause beside it.
- **Listed on the sheet.** Every statutory sheet lists the rule sheet or pack, its assurance, the values not yet confirmed, and who confirmed or replaced each of the others.
- **Where real packs live (D-111).** The engine, the pack format and synthetic example packs are in the repository. Real jurisdiction packs with quoted bye-law and BIS text and their archived sources, and production prompts, are kept outside the public repository and loaded by hash. No verbatim text of NBCS 2026, NBC 2016 or any IS code is placed in the repository; packs cite clause numbers. The position on quotation goes to a lawyer.
- **Signing.** Shipped packs are signed. A revoked pack is marked on every project pinned to it and on every sheet made from it.

## 4.10 The authority question, site facts and the boundary

The detail is in `docs/core-build-plan/15-architecture.md` section 12.

1. **The authority.** The state is found from the pin; within 3.5 km of the state's edge you say which state it is. The authority is the body that notified or allotted the land. The application proposes it, and you choose it and the use; distance never decides (D-215). The authority or the use can be changed later in one step, by a person only (`rules.govern`). No model decides which packs apply (D-156, D-162, D-163).
2. **Site facts.** Edge roles, corner flag, roads with existing and master-plan widths, built-up or non-built-up area, layout approval status, allotment date and conditions, the seismic zone (looked up by the core) and nearby constraints. You confirm them with the boundary.
3. **The boundary.** The survey, the typed dimensions and a trace are compared; the core computes each area and the closure error, for example "Survey 1,204.6 m²; trace 1,199.8 m² (−0.4%); closure 0.03 m". You confirm one source. The authority, the site facts and the boundary are one Confirm (DP-BOUNDARY). Until then, envelope and FAR results are marked provisional.
4. **Uploaded site files.** A DXF survey, a PDF or an image is read on the server in a separate short-lived process with no network, no credentials and limits on memory and time. It returns typed data only, and its text is information, never instruction (D-106).
5. **Context data.** OpenStreetMap data is kept per project, attributed on sheets and boards, and never merged into a product database. The context cache carries the date it was fetched.
