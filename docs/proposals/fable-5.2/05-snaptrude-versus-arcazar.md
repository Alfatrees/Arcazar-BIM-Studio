---
id: FABLE-05
title: "Snaptrude versus Arcazar analysis (Fable 5.2)"
type: plan
status: proposed
owner: Prakash
updated: 2026-12-12
summary: "Market background, optional"
source: "apps/2026-12-11-snaptrude-competitive-analysis/Fable 5.2/, copied below this header; only line endings changed and, in files 02 and 05, one path reference reworded for the pack check"
editable_by_agent: false
---
# Snaptrude and the field: where Arcazar can be different

Corrected edition (Fable 5.2), 12 December 2026. It replaces the Opus 5.5 edition titled "Beat Snaptrude by proving every number". The structure and section order of that edition are kept so the two can be read side by side. New sections are numbered 5A and 6A. Every change is marked in the text and listed in the table at the end.

`Changed from the Opus version (F-003): the title no longer promises that proving numbers beats Snaptrude.`

Snaptrude is one of the broadest browser design tools on the market. It covers brief, site, massing, space planning, basic BIM elements, presentation sheets, AI renders and a Revit round trip. Three different things are said about its AI agent, and they must be kept apart. **Documented:** since 29 October 2026 the product has one chat agent that asks its questions once, shows a design brief and a task list, and waits for the user to press Run ([release 3.56.0](https://www.snaptrude.com/product-releases/3-56-0)). **Claimed:** the chief executive told one journalist on 8 December 2026 that the agent makes copies of itself and runs "around 100 parallel agents" ([AEC Magazine](https://aecmag.com/bim/the-next-generation-of-revit-is-not-revit/)). No Snaptrude page says this. **Demonstrated once:** a hospital run of 30 to 40 agents over four days at US$1,200 to 1,500, with the human part unclear (same article). The depth judgement of the Opus edition holds: "LOD 400" is a vendor claim, and what the help centre documents is a schematic tool at about LOD 200 to 300.

The Opus edition had two larger faults. It compared Arcazar with Snaptrude alone, and it concluded that trustworthy output was unclaimed ground. Neither stands. Motif and Qonic already sell plan-first agents, restorable history and conflict handling. For a product that starts in Uttar Pradesh, the main competitor is not Snaptrude at all. It is the authority's own scrutiny system (the AutoDCR and Smart DCR family) together with AutoCAD, SketchUp and Excel. This edition adds that field, corrects the Snaptrude facts, and replaces the conclusion.

`Changed from the Opus version (F-016, F-004, F-001, F-002): "the broadest" became "one of the broadest"; the blended agent sentence is split into three; the field and the Indian status quo are added.`

**How claims are labelled.** Every statement about Snaptrude carries one of five labels, in words:

| Label | Meaning |
| --- | --- |
| confirmed in documentation | A Snaptrude help article, release note, pricing page or terms page says it. It describes the product; nobody has tested it |
| vendor claim | A Snaptrude marketing page or blog post says it |
| press interview | A journalist reports what Snaptrude's chief executive said or showed. Not a test |
| inferred | Our reasoning from the evidence, with the reasoning stated |
| not verified | Nobody on this project has checked it. It carries no decision |

Statements about Arcazar are labelled *measured* (a count or command, with its date), *proposal* (a design or number of ours, not yet approved by the owner) or *estimate, not measured*.

**One limit applies to the whole report.** No one on this project has used Snaptrude hands-on. Every statement about what it can do rests on what Snaptrude or a journalist says (F-013). The one-hour test on the free plan is part of the field study in section 6A.5.

---

## 1. Summary for the owner

**What Snaptrude is.** A browser application for architects with four modes: Program, Design, BIM and Present. It is strong at early design. You enter a brief, pick a site, and get massing options, a space layout, simple walls, doors and windows, sheets and AI renders. Since 29 October 2026 a chat agent can run these steps after you approve its plan. It exports to Revit, IFC and DWG.

**What it costs.** The live pricing page shows Free at US$0; Pro at US$50 a month paid yearly or US$60 paid monthly; Max at US$100 or US$125 per seat; and Enterprise by quotation. AI use is metered in credits: 200, 400 and 1,000 a month on the three listed plans ([pricing page](https://www.snaptrude.com/pricing), read 12 December 2026; confirmed in documentation). Three things are not on that page:

- AEC Magazine reports "a new $2,400 subscription tier with additional AI credits" (8 December 2026; press interview). It is not on the pricing page.
- Agent pricing proper "has not been announced" ([AEC+Tech](https://www.aecplustech.com/blog/snaptrude-universal-agent-ai-bim), 8 December 2026).
- **No India price is known.** No rupee price list was found. The terms were updated on 6 November 2026 and name Snaptrude Inc. under Delaware law ([terms](https://www.snaptrude.com/terms); confirmed in documentation).

The real cost of agent work is credits and computing. The one large run described cost US$1,200 to 1,500. At ₹93 to the dollar that is about ₹1.1 to 1.4 lakh (our arithmetic). It was a hospital, so it is not comparable with a house.

`Changed from the Opus version (F-009): the credit model, the US$2,400 tier, "not announced" and "no India price" are added.`

**What it claims and what is shown.** Snaptrude says its agent develops models "to LOD 400" with structural and services layouts and construction-ready drawings (home page and release 3.56.0; vendor claim). No test by anyone confirms this. Its own blog of 9 March 2026, last updated 22 June 2026 and still live, says the product "is optimized for LOD 100 through LOD 300" ([LOD blog](https://snaptrude.com/blog/lod-bim-architecture-proposal-confidence)). Its own blog of 29 May 2026 says the agent chain runs "from a blank site to a LOD 300 BIM model" ([agents blog](https://www.snaptrude.com/blog/ai-agents-architecture-design-workflow)). The AEC Magazine writer who watched the December demonstration wrote "It also produced an indicative set of drawings" and "I would like to see a more formal audit trail." That article is trade press: an interview and a vendor demonstration, not a test.

`Changed from the Opus version (F-010): the two phrases printed as quotations were paraphrases. The exact sentences are now quoted, and AEC+Tech is no longer cited for the audit point, which it does not make.`

**Money behind the field.** Snaptrude has raised about US$21.8M, with no round found since 2023 (TechCrunch, 9 November 2023; search on 12 December 2026). Motif is described in the trade press as a "$46 million start-up". Rayon raised a €10M Series A on 29 September 2026. Snaptrude is a mid-sized player under pressure, not the rich rival (F-017).

**Where Snaptrude is ahead of Arcazar today.** Almost everywhere, because it has shipped and Arcazar is mostly plan. The largest gaps:

1. **A working agent.** Arcazar has no agent code. Note the dates, though. Snaptrude's agents were in "limited private beta" in May 2026 and its own blog then said "The software is rough in places". The general release is six weeks old. The gap in agents is real but young (F-004).
2. **Automatic space layout.** Snaptrude has "Pack in Envelope" and AI stacking. Arcazar ranks grid options with no solver.
3. **A shipped early-design chain** with sheets, renders and a Revit link.
4. **People and money.**

**Where Arcazar's plan is different.** Proof is how Arcazar is built: every figure is computed by the core and can be traced, and a language model chooses parameters and never produces geometry, areas, quantities or rule results. Proof is not, by itself, what a buyer pays for. What is sold first is one job done end to end for one authority. The distinct ground is:

- Indian rules on a rule sheet, each value with its clause, source, adoption status and assurance level.
- Quantities measured to IS 1200, component by component.
- Drawings in the form an authority accepts.

None of this is built yet. These differences are real only once they are built. This ground is neither unclaimed nor already sold. Section 5A shows who else stands near it.

`Changed from the Opus version (F-003, F-008, F-005): "an open tool server for any AI model" is no longer listed as an advantage; "vector drawings against raster plans and no schedules" is no longer the lead; the list is reduced to what the evidence supports.`

**The first paid product (proposal, raised to the owner as O-4).** The B1 site and concept studio, for one UP regulatory family and its authorities: plot in; the rule sheet with clause references; envelope and permissible area; a programme fitted against it; options compared; a feasibility report and a preliminary design set (scaled vector plans, site plan, area statement, FAR statement with any purchasable-FAR charge, approval-route note, area-rate estimate). This covers Council of Architecture fee stages 1 to 3. The second paid step is the B2a sanction set, for buildings up to 15 m and four storeys that are not special buildings, after the portal spike passes.

**No market evidence exists for either choice.** No user has been asked. The field study (section 6A.5) is the test, and its result may change the order.

**Decisions only the owner can take.** They are no longer listed here under this report's own letters. They are items O-1 to O-21 of the review, held in the blueprint. Those this report touches: what is sold first (O-4); prices and caps (O-7); the workspace layout (O-8); office accounts and share links at B1 (O-12); the layout solver on the server (O-13); when higher autonomy arrives (O-14).

`Changed from the Opus version (F-168, F-180): decisions "D-A to D-G" are withdrawn as a separate list; the prefix D- means the repository's decision log only.`

---

## 2. Snaptrude feature map, SF-01 to SF-18

Snaptrude's public story runs "describe project, generate and refine, present or export", across four modes in Snaptrude 3.0 ([llms.txt](https://www.snaptrude.com/llms.txt)). The table gives the inventory. The "Label" column uses the five labels above. The "Read" column says whether the source was read on 12 December 2026 by the reviewers ("12 Dec"), comes from the Opus research notes of 11 December and was not re-read ("Opus note"), or rests on search summaries ("summary").

`Changed from the Opus version (F-180): areas F01–F18 are renamed SF-01–SF-18.`

| Area | What Snaptrude offers | Label | Source and date | Read |
| --- | --- | --- | --- | --- |
| SF-01 Accounts, teams | Personal and team workspaces. Custom roles and a licence portal on Max. SSO, SAML, MFA, directory sync and Open API on Enterprise. Export limited to the project creator by default | confirmed in documentation | [Pricing page](https://www.snaptrude.com/pricing), live | 12 Dec |
| SF-01 Security | SOC 2 Type 2 claimed on the home page. ISO 27001 and CMMC Level 1 claimed in a blog; auditors not named | vendor claim | [Home](https://www.snaptrude.com/); [security blog](https://www.snaptrude.com/blog/enterprise-security-for-architecture-soc2-iso27001-cmmc-nda-projects) | Home: 12 Dec. Blog: Opus note |
| SF-02 Site | US address or parcel look-up importing parcel, terrain, streets and context massing. Datum and live cut and fill. Elsewhere a hand-drawn polygon, CAD boundary or DEM | vendor claim | [Parcel blog](https://www.snaptrude.com/blog/import-property-parcel-topography-bim), 9 Mar 2026 | summary |
| SF-02 Site analysis by AI | Zoneomics plus municipal web search. The update says it is "significantly more accurate for US projects". It does not say the feature is unavailable elsewhere and says nothing about India | vendor claim | [March 2026 updates](https://www.snaptrude.com/blog/march-2026-product-updates) | 12 Dec |
| SF-03 Brief, programme | Program Mode: a live spreadsheet linked to the model. CSV and XLSX import. An "Interpret" agent for messy client sheets that flags totals that do not add up. Net, Gross and Excluded area types, tags, templates | vendor claim | [Interpret Agent blog](https://www.snaptrude.com/blog/interpret-agent-spreadsheet-to-program) | summary |
| SF-03 Room schedules | "Custom Program Sheets": grouped, editable, two-way schedules of spaces with tags, calculated fields and custom parameters. Snaptrude calls them "Snaptrude's answer to Revit schedules, built for early-stage design" | confirmed in documentation | [Release 3.50.0](https://www.snaptrude.com/product-releases/3-50-0), 1 Apr 2026 | 12 Dec |
| SF-04 Sketch, concept | Draw spaces and masses, arcs included. DWG underlay at true scale with snapping. PDF and image underlays. "Sketch to BIM" button, which lists curtain wall among its wall types. Agent DWG-to-model conversion since Oct 2026 | vendor claim | [Sketch to BIM blog](https://www.snaptrude.com/blog/sketch-to-bim-space-layout-parametric-walls); March 2026 updates | Opus note |
| SF-05 Massing | Push-pull, booleans, split volume into storeys, edge and vertex editing. AI chain: envelope, core, departments, storey assignment, adjacency, optional pack | vendor claim | [Changelog](https://www.snaptrude.com/product-releases) | Opus note |
| SF-06 Space planning | Space and department objects, bubble and adjacency diagrams, AI adjacencies, AI stacking, "Pack in Envelope". Area panel with targets | confirmed in documentation | [Area panel help](https://help.snaptrude.com/en/articles/17764903-the-area-panel-net-gross-far-and-targets) | summary |
| SF-06 Layout quality | AI layout "60–70% correct immediately" | vendor claim | [AI floor plan blog](https://www.snaptrude.com/blog/ai-floor-plan-generator) | Opus note |
| SF-07 Options | "Proposals" since Jul 2026: options inside one project, each with its own layers, views and programme sheet. Paid plans only. No merge | confirmed in documentation | [Release 3.54.0](https://www.snaptrude.com/product-releases/3-54-0) | Opus note |
| SF-08 Elements | Layered walls (straight, arc), slabs, flooring, ceilings, roofs shaped by hand. Library doors, windows and stairs with type parameters. Simple columns and beams. Walls stop being parametric once type, thickness or height is edited | confirmed in documentation | [Walls help](https://help.snaptrude.com/en/articles/17764887-walls); [slabs help](https://help.snaptrude.com/en/articles/17764896-floor-slabs-and-roofs-flat-and-sloped) | Opus note |
| SF-08 Curtain walls | Exist as a wall type: the Take-Off article lists "stacked and curtain walls". Depth not documented | confirmed in documentation | [Take-Off help](https://help.snaptrude.com/en/articles/17765019-take-off-boq-and-project-cost), 29 Oct 2026 | 12 Dec |
| SF-08 Railings, slab openings | Railings: none found. Slab openings in the interface: none found. Absence from the help centre is not proof of absence from the product | not verified | Help centre search | 12 Dec |
| SF-09 Library | Built-in, Personal and Team libraries. Revit `.rfa` families import as parametric components. Materials with texture scale and offset. No classification codes documented | confirmed in documentation | [Import RFA help](https://help.snaptrude.com/en/articles/17765041-import-revit-families-rfa) | Opus note |
| SF-10 Data model | A "Universal Graph Representation" of nodes and relationships, from campus down to wall components. No schema published | press interview | AEC Magazine, 8 Dec 2026 | 12 Dec |
| SF-11 Sheets | Present Mode sheets. Plans, sections, elevations, text, dimensions. Title block as an SVG picture. Views refresh on "Update all views". Program tables paste in as static tables. No tags, no detail views documented | confirmed in documentation | [Creating sheets help](https://help.snaptrude.com/en/articles/17761349-creating-sheets-in-present-mode), 29 Oct 2026 | 12 Dec |
| SF-11 PDF export | "3D views, renders, analysis views and plan views that contain BIM objects or furniture are placed as images" | confirmed in documentation | [Export sheets help](https://help.snaptrude.com/en/articles/17765027-export-sheets), 29 Oct 2026 | 12 Dec |
| SF-11 Door and window schedules | None found in the help centre or the release notes | not verified | Help centre search | 12 Dec |
| SF-12 Quantities, cost | Take-Off panel: one figure per type per category, by area, volume or count. Unit costs in one currency; the example uses rupees. No layer or material breakdown, no carbon | confirmed in documentation | Take-Off help, 29 Oct 2026 | 12 Dec |
| SF-13 Analysis | Sun hours, shadow and solar path heat maps. Zoning limits the user types in are flagged. A Research agent looks up regulations by web search. No accessibility checks found | vendor claim | [Sustainability blog](https://www.snaptrude.com/blog/sustainability-analysis-sun-hours-shadow-bim); March 2026 updates | Blog: Opus note. Updates: 12 Dec |
| SF-14 Rendering | AI renders on a Google image model with a Creative-to-Accurate slider. Walkthrough videos on a Google video model. Present Mode canvas with live views | confirmed in documentation | [AI render help](https://help.snaptrude.com/en/articles/10330126-create-ai-render) | Opus note |
| SF-15 Collaboration | Multi-user live editing since Dec 2021, with locks per object. Comments pinned in 2D or 3D, exportable to CSV. Free viewer links | confirmed in documentation | [Release v0.4](https://www.snaptrude.com/product-releases/v0-4); collaboration blog | Opus note |
| SF-15 Version history | Claimed on the home page ("version history without slowdown"). Restore and branching not documented: two searches found no help article | vendor claim | Home page | 12 Dec |
| SF-16 Revit import | Browser `.rvt` import up to 150 MB; files without rooms rejected; direct import depends on Autodesk Platform Services. Mapping: Stairs become Staircase (Family); Roofs become Roof; beams, framing, curtain panels, ducts, pipes, railings and ramps become Mass; MEP equipment and fixtures become Furniture. A re-import makes a new project; an in-project "Revit Files (via Snaptrude Plugin)" option also appears, so the rule may be narrower now | confirmed in documentation | [Import a Revit model](https://help.snaptrude.com/en/articles/17761351-import-a-revit-model-into-snaptrude), 29 Oct 2026 | 12 Dec |
| SF-16 Exports | "DWG, RVT and IFC exports run on Autodesk Platform Services (APS)." The article does not say what a DWG contains or which IFC version | confirmed in documentation | [Export models and drawings](https://help.snaptrude.com/en/articles/17765044-export-models-and-drawings-dwg-pdf-ifc-obj-fbx), 29 Oct 2026 | 12 Dec |
| SF-16 IFC | Export: "Native IFC 2x3 and IFC 4. No plugin." Not tested by anyone. Import: not documented | vendor claim | [Snaptrude vs Revit](https://www.snaptrude.com/vs/revit) | 12 Dec |
| SF-17 Agent, as shipped | One chat agent. For larger tasks it asks its questions once, shows a design brief and a task list, and waits for Run. A fast mode uses more credits | confirmed in documentation | Release 3.56.0, 29 Oct 2026 | 12 Dec |
| SF-17 Agent catalogue | 14 agents in three phases (Feasibility, Concept, Schematic), 13 named. Run one after another; approval at every step. "Limited private beta" in May 2026. The chain ends at "a LOD 300 BIM model" | vendor claim | Agents blog, 29 May 2026, updated 22 Jun 2026 | 12 Dec |
| SF-17 Parallel agents | "Around 100 parallel agents"; 1,000 targeted for a December 2026 release. Not on any Snaptrude page. No 3.57.0 exists as of 12 Dec 2026 | press interview | AEC Magazine, 8 Dec 2026 | 12 Dec |
| SF-17 Memory, skills | Memory at person, project and firm level, plus firm "skills" | press interview | AEC Magazine, 8 Dec 2026 | Opus note |
| SF-17 MCP | A third-party directory lists a server at `mcp.snaptrude.com/mcp` with 17 tools, all for plugin development: sign-in, API look-up, examples, validation, publishing. No Snaptrude page confirms it; the developer documentation site returns 404 | not verified | [MCPBundles listing](https://www.mcpbundles.com/skills/snaptrude-mcp-439ba8fe34) | 12 Dec |
| SF-18 Interface | Browser canvas, grouped toolbar, contextual panels, prompt box as entry | vendor claim | Home page; changelog | Opus note |
| SF-18 Rendering engine | Babylon.js: confirmed for January 2022 by the chief executive's forum post. The 2026 engine is not known | confirmed in documentation | [Babylon.js forum](https://forum.babylonjs.com/t/snaptrude-collaborative-3d-building-design-figma-for-architects/26762), 14 Jan 2022 | 12 Dec |
| SF-18 Business | Founded 2017. About US$21.8M raised; no later round found. Engineering in Bengaluru. Customers shown on the home page are US practices; no Indian logo | confirmed in documentation | TechCrunch, 9 Nov 2023 (not re-read); home page | Home: 12 Dec |

`Changed from the Opus version (F-005): "no door, window or room schedules" is corrected. Room schedules exist as Custom Program Sheets and paste onto sheets as static tables. No door or window schedules are documented.`

`Changed from the Opus version (F-006): the Revit import row uses the current help article of 29 October 2026, not the article of 30 January 2025.`

`Changed from the Opus version (F-007, F-011, F-012, F-015): curtain walls, version history, Babylon.js and "US only" are corrected as shown in their rows.`

**History.** From 2024 to 2025 the work was on Revit exchange and early-design tools. 2025 added AI programming. 2026 added parametric walls (January), Custom Program Sheets (April), multi-building projects (May), Proposals (July), Apps (August) and the Agent (October) ([changelog](https://www.snaptrude.com/product-releases); confirmed in documentation, Opus note except April and October). The BIM depth is newer and thinner than the early-design depth (inferred, from the order of releases).

**Grids.** Two sources disagree. The changelog shows only "reference lines". The columns help page says columns can be placed along a drawn grid ([columns help](https://help.snaptrude.com/en/articles/17764988-columns-and-beams); Opus note). We read this as a basic grid (inferred).

---

## 3. Snaptrude's engine: a browser canvas, an unpublished graph and one documented agent

`Changed from the Opus version (F-004): the heading no longer says "a master agent". "Universal agent" and "master agent" are press names for the one product released on 29 October 2026, not a second launch.`

### Technology: what is known, and for which year

| Statement | Label | Source and date |
| --- | --- | --- |
| The canvas ran on Babylon.js (WebGL) | confirmed in documentation, for 2022 only | Chief executive's forum post, 14 Jan 2022. Nothing public confirms the engine in 2026 |
| Job advertisements asked for JavaScript, React, Three.js or Babylon.js and GLSL; a 2022 full-stack post listed Node.js, Express and MongoDB | not verified | Wellfound and Cutshort, about 2022. The pages are gone |
| Geometry is an in-house kernel that rebuilds elements from 2D profiles with boolean operations | vendor claim | Snaptrude engineering blog, Feb 2023 (Opus note) |
| The kernel has NURBS curves and nested parametric families tested to 10,000 parameters | press interview | AEC Magazine, 8 Dec 2026 |
| The kernel is JavaScript or TypeScript and also runs without a screen on the server so cloud agents can drive it | inferred | From the 2022 engine and the "headless cloud processing" statement. Built on dated evidence; Snaptrude has not said so |
| Collaboration uses locks per object, with owners | press interview | AEC Magazine, 30 Jan 2023 (not re-read) |
| A server holds the master copy and broadcasts commands; no conflict-free merging | inferred | Locking usually implies it. The sync protocol is not published |
| Revit exchange goes through a Windows add-in, first built on Speckle and Dynamo, then rewritten on the Revit API with element-ID matching | vendor claim | Engineering blog, Feb 2023 (Opus note) |
| DWG, RVT and IFC exports, and direct `.rvt` import, run on Autodesk Platform Services | confirmed in documentation | Help articles of 29 Oct 2026 |

`Changed from the Opus version (F-012): "built on Babylon.js" was labelled confirmed in the present tense. It is confirmed for 2022. The inference built on it is now marked inferred.`

Two things follow. First, Snaptrude depends on Autodesk's service for its main exports. That sits badly with its own claim of "Native IFC ... No plugin" (F-014). Second, almost nothing first-hand is known about the 2026 technology. This report draws no design conclusion from Snaptrude's stack.

### The "Universal Graph Representation" is real in name, invisible in detail

The chief executive says: "We represent the building as a graph. There are nodes, and then there are relationships." Agents query it at every scale, from several buildings down to the parts of a wall (AEC Magazine, 8 December 2026; press interview). He calls it the product of three years of research and says it gives agents full project visibility (AEC Magazine, February or March 2026; press interview, not re-read).

Beyond that, nothing is public: no node list, no edge types, no storage engine, no IFC mapping. Release 3.56.0 does not mention a graph. The company's 2018 patent (US11354855B2) describes a much narrower floor-plan graph (not verified; the patent page was not re-read). The most likely reading is a typed property graph of elements and spaces that serves both as the authoring model and as the context agents query (inferred).

Snaptrude sets its graph against MCP connectors bolted onto Revit (AEC Magazine and AEC+Tech, 8 December 2026; press interview, confirmed as reported). MCP, the Model Context Protocol, is the open standard that lets an AI assistant call an application's tools. The strategic point stands without the schema: **an agent works well only when it can ask precise questions of a structured model.** Arcazar needs the same thing, built so it can be shown and tested.

### The agents: three separate things

| What | Source and date | Label | What it is |
| --- | --- | --- | --- |
| **The shipped chat agent.** For larger tasks it asks its questions once, shows a design brief and a task list, and waits for Run. Fast mode uses more credits. The note also says BIM "to LoD 400", MEP and structural layouts, export to Revit, IFC and DWG | Release 3.56.0, 29 Oct 2026 | confirmed in documentation (the plan-and-run behaviour); vendor claim (the LOD 400 wording) | The product as documented today. Newest release; no 3.57.0 exists |
| **The 14-agent chain.** 14 agents (13 named) in Feasibility, Concept and Schematic. "The output of one agent becomes the input for the next." "At every step, the architect approves or reprompts before the next agent runs." "Nothing moves forward automatically." "Limited private beta." "The software is rough in places." The chain ends at "a LOD 300 BIM model" | Snaptrude blog, 29 May 2026, updated 22 Jun 2026 | vendor claim | A catalogue of narrow agents run one after another, in private beta in May |
| **The parallel-agent statement.** The agent "creates instances of itself"; "around 100 parallel agents"; 1,000 targeted for December 2026 | Chief executive to AEC Magazine, 8 Dec 2026 | press interview | A capacity claim in an interview. On no Snaptrude page. AEC+Tech calls the 1,000-agent release unconfirmed |
| **The one large run.** "An estimated 30 to 40 agents over four days", "between $1,200 and $1,500"; floor area close to the reference scheme; how far people stepped in is unclear | Same article | press interview | The only described large run |

**What the agent does today, on the evidence:** a chat agent in the product plans a job, shows the plan, waits for approval and then runs steps. That is in Snaptrude's own release note. Parallel copies are plausible and are described by the chief executive, but no Snaptrude page documents them and no count is published. The fair short form is: **one plan-and-approve agent, documented; parallel copies, claimed.**

One Snaptrude blog says agents "exchange information and resolve conflicts as they run" ([RFP-to-massing blog](https://www.snaptrude.com/blog/generative-design-architecture-rfp-to-massing-10-minutes); vendor claim, Opus note). No locking, merge or conflict mechanism is described anywhere. That caution from the Opus edition is kept. It is no longer true of the whole field: Motif describes one (section 5A).

`Changed from the Opus version (F-004): the report no longer says the product "fans the work out to many cloud agents working on a building graph" and no longer cites release 3.56.0 for it. "About ten named agents" became 14, 13 named. Arcazar's first agent is not sized to the interview claim.`

### Precision is a stated split, not a published test

Snaptrude describes the split this way. Language models interpret the subjective intent: briefs, requests for proposals, codes. A deterministic layer of parametric logic, the kernel and the area, FAR and cost engines computes the geometry and the numbers (AEC Magazine, February or March 2026; press interview, not re-read). A creator-and-critic loop checks proposals against "actual geometry or numbers, something deterministic", and the chief executive says this gives "almost no hallucination" (AEC Magazine, October 2025; press interview, not re-read).

This is the same principle as Arcazar's rule 3, "agents propose, solvers draw, rules check, people decide" (`docs/plan/01-product-and-decisions.md` §1.3). Snaptrude publishes no test set, no error rate and no model vendor. The AEC Magazine writer wrote that he would like to see a more formal audit trail. That is one journalist's wish after a demonstration. It is not a finding that Snaptrude has no record of agent actions.

### How far toward LOD 400 it reaches

Snaptrude's own statements are a timeline, with one conflict still standing:

| Date | Statement | Label | Source |
| --- | --- | --- | --- |
| 9 Mar 2026, updated 22 Jun 2026, still live | "is optimized for LOD 100 through LOD 300"; LOD 400 and above by export to Revit | vendor claim | LOD blog |
| 29 May 2026 | The agent chain runs "from a blank site to a LOD 300 BIM model" | vendor claim | Agents blog |
| 29 Oct 2026 | "LoD 400", with MEP and structural layouts | vendor claim | Release 3.56.0; home page: "develop the model to LOD 400 BIM", "Produce construction-ready drawings" |
| Today | "BIM to LOD 400" for Snaptrude and "LOD 400+ fabrication detail" for Revit, on the same page. Revit is for "Deep detailing, schedules, and construction documentation" | vendor claim | Snaptrude vs Revit page |

The launch article in AEC Magazine (Greg Corke, 29 October 2026) relays the LOD 400 claim with "according to Snaptrude" throughout and no hands-on test.

**What the help centre documents, element by element** (inferred from the help articles; this is not a statement of what Snaptrude can do):

| Element | What the help centre documents | Our reading |
| --- | --- | --- |
| Typed layered walls, slabs, flooring, doors, windows, stairs | Types, layers, parameters | About LOD 300 |
| Roofs, columns, beams | Simple forms | About LOD 200 |
| Curtain walls | Exist as a wall type; depth not documented | Unknown |
| Railings | Not found | Unknown |
| Structure and services produced by the agent | No help article at all | Unknown, not disproved |

`Changed from the Opus version (F-007): the ladder is headed "what the help centre documents". "LOD 100 or nothing for railings and curtain walls" is removed. Silence in the help centre makes the agent's structure and services output unknown, not zero.`

Other signals:

- Plan views that contain BIM objects or furniture go into PDF sheets as images (confirmed in documentation). Snaptrude also exports DWG and RVT, and its own advice is to move to Revit at design development, so this finding carries less weight than the Opus edition gave it (F-014).
- The current Revit import maps beams, framing, curtain panels, ducts, pipes, railings and ramps to "Mass" (confirmed in documentation).
- The AEC Magazine writer called the hospital demonstration "clearly some distance from delivering a clinically validated, professionally approved hospital" (press interview; quoted in the Opus edition, not re-checked word for word).
- The Opus edition also cited Magica and Runtimewire as independent outlets. They could not be opened and their quality is unknown. They are dropped as evidence (F-013).

**Our judgement, unchanged:** "LOD 400" is a marketing claim attached to the agent launch. What is documented is a good schematic model at about LOD 200 to 300 that goes to Revit for construction documents. Snaptrude's own May 2026 blog and its vs Revit page support this reading.

---

## 4. Arcazar today: a deep plan, a small part built, nothing tried hands-on

`Changed from the Opus version (F-185, F-172): "about one-twentieth built" and "5–7%" had no method behind them and are removed. The counts below replace them.`

**The plan.** The plan files in `docs/plan/` describe a design workflow in stages worked in three modes (`02`); a nested parametric model from Project down to Material (`05`); an element catalogue staged by LOD; IS 1200 and RICS NRM measurement from component formulas (`06`); discipline layers with ISO 19650 review states (`07`); one agent runtime with several profiles, deterministic referees, a context pack and self-audit (`08`); a workspace with one, two or four linked windows (`09`, D-040); renders guided by the 3D view (`10`, D-047); a Rust core compiled to WebAssembly, a Python server and PostgreSQL 18 (`11`, D-067); seven build phases B0 to B6 with the first paid product after B1 (`12`); and modules with contract cards (`14`). The plan names Snaptrude as a competitor and chooses to compete "where they are thin: Indian codes and rates, component-level quantities, open AI choice, price" (`12` §12.6). Section 6A re-examines that sentence.

**What is built** (measured; figures of the review, 12 December 2026):

| Measure | Value | Source |
| --- | --- | --- |
| Production code | About 37,000 to 40,000 lines, depending on what is counted | `git ls-files` counts, 12 Dec 2026 (F-171) |
| Rust core | Ten crates; 61% of the Rust core is marked "rewrite" by the Opus blueprint's own table | Same counts |
| Tests | 865 | Review count (F-171) |
| B0 work packages | 8 of 12 built. B0.12 (space planning on the grid) is paused at its close. B0.6 (rules), B0.7 (agent), B0.8 (feasibility report) and B0.9 (self-audit) have not started | `docs/status/B0.md` |
| Pace | 6 to 12 December 2026: 39 commits on main, 269 in all, 58 pull requests, 37 merged | `git log`, `gh pr list` (F-170) |
| Hands-on try-out by the owner | None yet. Content reviews did take place (D-040 to D-048, D-071 to D-073, D-100) | Decision log (F-172) |

**What the working application does.** A map; plot entry by tracing, by sides and angles, by bearings or from DXF; massing boxes with live area and FAR; a 3D massing view; the property catalogue with LOD questions; programme rows, adjacency rules, a planning grid, room placement and checks on the plan (B0.12). It has **no AI agent, rule engine, wall or opening element, 3D BIM, drawings, quantities, IFC, renders or collaboration.** It is not available to outside users.

**The graphs Arcazar already has are narrow** (measured, from the code as the Opus edition read it): a value dependency graph for fixed kinds of derived value (`crates/model/src/derived.rs`); the object hierarchy; programme relationships of five kinds (`programme.rs`); the B0.12 circulation rule, where rooms chain to the entrance through shared edges of at least 0.9 m (D-102); and option branches in the command history (`session.rs`). There is no unified typed relation graph, no agent runtime and no layout solver. D-102 says the grid proposal ranks options and uses "No solver".

**What carries forward.** The command log, branches, the dependency graph and the "proposed until confirmed" property status are what a checkable agent system needs. The model core is to be rebuilt once, first, beside the old one (work package B0.14), because the rewrite share above is too large to patch around.

---

## 5. Area by area: eighteen comparisons

Each area gives: what Snaptrude has (with its label); what Arcazar plans; the gap and its severity; where Arcazar's plan differs; and where the work sits in the one roadmap. Severity weighs how much the gap matters to an architect choosing a tool and how far behind Arcazar is.

`Changed from the Opus version (F-168): every "Change" line that named this report's own items (Q1–Q7, S1–S17) or its own stages now points to the one roadmap, phases B0 to B6 of plan 12, held in the blueprint. This report keeps no phase list of its own.`

### SF-01 Accounts, workspaces, projects, teams

**Snaptrude has** personal and team workspaces, custom roles, a licence portal, SSO, SAML, MFA and directory sync (confirmed in documentation). It claims SOC 2 Type 2 (vendor claim). Free viewer links need no login.

**Arcazar plans** "one person per account, any number of sealed projects" (D-006). Isolation is enforced by storage and tools, not by agent behaviour. Agents have no database login (D-092).

**Gap: High** for selling to practices; not urgent while the product is local only (D-061). A practice of ten cannot buy a one-person product.

**Where the plan differs.** The isolation rule is testable: every record carries account and project, tools are bound to the project, and a leak test with two offices is a go-live gate. Snaptrude states that its AI queries are "ring-fenced" (vendor claim).

**Roadmap.** Office accounts (owner, editor, viewer, plus an export permission) and share links at the B1 launch, only if the owner approves (O-12; this changes D-006 and D-061). B2 adds Structural engineer and Licensed technical person. The six-role table arrives at B4.

### SF-02 Site, location and context

**Snaptrude has** a US parcel import with terrain, streets and context massing, and AI site analysis that it says is "significantly more accurate for US projects" (vendor claim). Outside the US the boundary is drawn or imported from CAD by hand.

**Arcazar plans** map context, an open DEM, and boundaries by trace, sides and angles, bearings or DXF (built in B0.5). The legal boundary always comes from the title document or survey, never from a map (`04` §4.1–4.4).

**Gap: Low today, could close quickly.** Snaptrude is engineered in Bengaluru, already uses carpet, built-up and FSI terms and rupee costing, and has a Research agent that looks up regulations by web search. If it chooses to localise, it can do so faster than Arcazar can build. AI look-up of bye-laws will be good enough for many users even when it is wrong. Whether its site and code agents return anything useful for an Indian plot is not verified.

**Where the plan differs.** Survey-grade boundary entry; setbacks computed per edge; site facts that Indian rules need (edge roles, corner flag, road widths, whether the area is built-up, allotment conditions); the question of which authority and regulatory family govern the plot.

**Roadmap.** B0: plot entry in one UP authority, envelope and permissible area. B1: site context, sun and shadow. Cut and fill is not computed at the site stage before a building exists.

`Changed from the Opus version (F-015): the gap was rated "Low" on a "US only" label the source does not support. It is now "low today, could close quickly", in the source's own words.`

### SF-03 Brief, programme and requirements

**Snaptrude has** Program Mode, spreadsheet import, the Interpret agent that flags totals that do not add up (vendor claim; from search summaries), and Custom Program Sheets as room schedules (confirmed in documentation).

**Arcazar has built** programme rows with space type, count, size, level and department, a circulation share and relationships (B0.12). It has 70 space types with zone, wet or dry, daylight need and reference minimums.

**Gap: High.** Architects receive briefs as spreadsheets, and Arcazar has no import yet.

**Where the plan differs.** The space-type library gives the programme meaning that labels do not have. The D-102 circulation rule is a real check.

**Roadmap.** B0, in the single-task agent (B0.7): "programme from a pasted table or spreadsheet". Code parses the sheet; the model only maps columns. B1: PDF and deed intake through the quarantined reader, with extracted values shown beside their source.

### SF-04 Sketching and concept

**Snaptrude has** spaces and masses with arcs, DWG, PDF and image underlays, and Sketch to BIM (vendor claim).

**Arcazar plans** a concept canvas with bubbles, boxes, polygons, relate links, stacking, ghost alternatives and promote-to-room on one 2D kernel (`03` §3.2–3.3). Boxes and rooms exist today. Reference lines and underlays are already in the plan.

**Gap: Medium.**

**Where the plan differs.** One promotion path from bubble to room to plan in one kernel. Ghosts that never overwrite the designer's work.

**Roadmap.** B1, the site and concept studio.

### SF-05 Massing and form

**Snaptrude has** push-pull, booleans, split into storeys, edge and vertex editing (vendor claim), and AI envelope, core and massing options "from a handful to hundreds" (press relaying the vendor, AEC Magazine, 29 October 2026).

**Arcazar has** blocks with floors and floor height and live FAR and coverage.

**Gap: High.** Massing options in quantity are Snaptrude's showcase.

**Where the plan differs.** The model picks solver parameters; the solver and the core do the rest; the core's numbers appear on every option card; the person chooses.

**Roadmap.** B0, in the single-task agent: "three massing options for this plot". B1: options compared, on separate option branches that are never merged. Option scoring is a core batch job, not a set of agent copies. The solver on the server waits for the owner (O-13).

### SF-06 Space planning, stacking and blocking

**Snaptrude has** AI department and space layout, Pack in Envelope, AI stacking, and an area panel with targets (confirmed in documentation, from search summaries). "60–70% correct immediately" is a vendor claim.

**Arcazar has built** the B0.12 grid, room placement and reshaping, adjacency score, column conflicts and the circulation check. The grid proposal ranks options with "No solver" (D-102).

**Gap: Critical.** This is where early-design tools are bought. Snaptrude generates and Arcazar does not.

**Where the plan differs.** The research the Opus edition cited supports caution with learned layout models and points to exact constraint solvers that can show their result is free of overlaps and inside the envelope ([GFLAN, arXiv 2512.16275](https://arxiv.org/html/2512.16275v1); [arXiv 2512.18034](https://arxiv.org/html/2512.18034v3); not re-read). The rule proposed is: the solver proposes, the core judges, and no room enters the model before the core re-checks it.

**Roadmap.** A solver trial feeds the owner's decision O-13 (an exception to D-003, "Python runs the server and calls the core"). Space layout as an agent stage arrives at B1, sequential on one branch.

### SF-07 Design options and variants

**Snaptrude has** Proposals inside one project, each with its own layers, views and programme sheet. Paid plans only. No merge (confirmed in documentation).

**Arcazar has** options as branches of the command history (in `session.rs`).

**Gap: Medium.** The comparison screen is missing.

**Where the plan differs.** Branches with full history. The same mechanism carries agent work: an agent proposes on a branch and a person keeps or discards it.

**Roadmap.** B1: options compared.

### SF-08 Building elements and LOD

**Snaptrude has** layered walls, slabs, flooring, ceilings and simple roofs; library doors, windows and stairs; simple columns and beams (confirmed in documentation). Curtain walls exist as a wall type; depth not documented. Railings and slab openings were not found. Walls stop being parametric when edited. Documented depth is about LOD 200 to 300; "LOD 400" is a vendor claim.

**Arcazar plans** walls, slabs, openings and the rest from B2. Nothing is in code.

**Gap: Critical in time** (they ship; Arcazar does not). **Medium in plan quality.**

**Where the plan differs.** LOD is a label a named person assigns at a gate. The software reports "information completeness" against Arcazar's own checklists per deliverable (concept, preliminary, sanction, tender, construction, as built). Quantities are tied to measurable compositions.

**Roadmap.** B1: plans with cores and typical floors as scaled vector PDF (label 200). B2a: a 3D raise with engineer-accepted frame and footing sizes (label 200). B2b: typed architecture, details and schedules (LOD 300 architecture). B4: LOD 350, meaning derived penetrations and sleeves only. B5, last group, on its entry conditions: LOD 400 only as a "BBS draft for checking". **Do not market any LOD level until a reference project passes a published audit.** That line of the Opus edition is kept.

`Changed from the Opus version (F-007, F-122): "no railings, no curtain walls" is corrected; the LOD ladder for Arcazar follows the corrected phase table of the blueprint.`

### SF-09 Object library, families and materials

**Snaptrude has** Built-in, Personal and Team libraries, Revit family import, texture-level materials and unit costs per type. No classification codes are documented (confirmed in documentation, Opus note).

**Arcazar has** a catalogue of 188 properties, 66 kinds, 243 families and 70 space types (`docs/status/B0.md`, as the Opus edition read it), with no geometry generators or materials yet.

**Gap: Medium.**

**Where the plan differs.** India and Western packs, properties staged by LOD, a governed register, the catalogue pinned per project.

**Roadmap.** Classification fields are checked against what B0.12 already built; whatever remains is a B0 package after B0.6, or B1. The licences of any classification tables are read before bundling.

### SF-10 Data model, properties and classification

**Snaptrude has** the "Universal Graph Representation": nodes and relationships, no published schema (press interview).

**Arcazar has** a nested hierarchy, property values with who gave them, and an element register (D-069). No typed relation graph.

**Gap: High.** Without a graph that can be queried, an agent falls back on dumps or guesses.

**Where the plan differs.** Provenance is finer: who gave each value, proposed against confirmed, a command per change.

**Roadmap.** The design graph is module `core.graph`. It needs a contract card. Its first slice is built in B0.14 with the model core.

### SF-11 Drawings, sheets and annotation

**Snaptrude has** Present Mode sheets. What the help centre documents: no door or window schedules, no tags, no detail views, views that refresh only on "Update all views", a title block that is a picture, and program tables that paste in as static tables (confirmed in documentation, 29 October 2026). Plan views with BIM objects go into PDF as images. It also exports DWG and RVT; what a DWG export contains is not verified.

**Arcazar plans** a B2 drawing set: sheet list, graphic standards, automatic dimensions, tags and schedules, and a sanction set. The plan 12 B2 test is a set that opens in AutoCAD with no clean-up, three working architects, and quantities that match a hand take-off.

**Gap: High in time.** The plan is ahead; the product is not.

**Where the plan differs.** Door and window schedules, tags and detail views from the model; a drawing is a view that stays bound to the model; vector output only.

**Roadmap.** B1: the preliminary design set as scaled vector PDF. B2a: the sanction set as vector PDF and the format the portal spike proves. B2b: architectural working drawings. Until the spike passes, the claim is "vector PDF and DXF for the licensed person to finish and file". The words "portal-ready" are not used.

`Changed from the Opus version (F-014): the comparison leads with schedules, tags, detail views and manual refresh, not with raster PDF.`

### SF-12 Schedules, quantities and cost

**Snaptrude has** one figure per type per category, unit costs in one currency with a rupee example, room schedules as Custom Program Sheets, and no layer or material breakdown (confirmed in documentation).

**Arcazar plans** component quantities with IS 1200 or NRM deductions, a BOQ by trade, level, block and phase, rate books, and a link from every BOQ line back to its elements (`06`).

**Gap: Medium** (in time).

**Where the plan differs.** A measured bill against a cost tracker. This is one of the three parts of Arcazar's distinct ground.

**Roadmap.** B1: area statement, FAR statement with any purchasable-FAR charge, and an area-rate estimate. The term "super built-up" is not used. B2b: a tender BOQ with derived and declared items, formwork, a steel allowance and rate build-up.

`Changed from the Opus version (F-005, F-127): "no schedules" is corrected; "super built-up" is removed from the B1 area statement.`

### SF-13 Analysis and rule checking

**Snaptrude has** sun hours, shadow and solar path; zoning limits the user types in; and regulation look-up by web search with links to sources (vendor claim). No accessibility checks were found.

**Arcazar plans** rule sheets in which every value has a clause, a source, an adoption status and an assurance level (A0 to A3). The rule engine computes; "the AI does no arithmetic" (D-007; `04` §4.3). The any-city rule sheet with community sheets stands, with the ten UP cities and Delhi of D-008. Verified packs in the extended rule format are a second layer.

**Gap: Medium.** Sun analysis is missing until B1. The rule engine is not started.

**Where the plan differs.** Values a person can check against the clause, with their status shown. This matters only if users can see the difference between a verified value and an AI look-up (F-015).

**A caution on Snaptrude in India.** Snaptrude uses Indian area terms and rupee costing. The one Indian customer story it publishes, Brigade Group, is dated 16 August 2022 and is about sales staff making office test-fits ([Brigade story](https://snaptrude.com/customers/commercial-testfits-delivered-in-90mins-brigade-group); vendor claim). It is not evidence of Indian architects using the 2026 product. No Indian logo is on the home page.

**Roadmap.** B0.6 "Rules for one authority" comes after the try-out package (B0.13) and the model core (B0.14). It is done when five hand calculations match and the owner has read the rule sheet for one of his own sites. Results are worded "no breach found in N checks of pack X (assurance A2)", with a link to what was not checked.

### SF-14 Rendering and presentation

**Snaptrude has** image-model renders with a Creative-to-Accurate slider, walkthrough videos, and a Present canvas with live views and free viewer links (confirmed in documentation, Opus note).

**Arcazar plans** image models behind its own interface, guided by depth, edges and material maps from the 3D view. Each render records its model, guides and prompt and is labelled a visualisation (D-047; `10`). Renders never go on issued sheets.

**Gap: Low** for renders. **Medium** for presentation.

**Roadmap.** B1: client presentation and a share link (the share link only if the owner approves, O-12). B3: the render studio.

### SF-15 Collaboration, versions and review

**Snaptrude has** live multi-user editing with locks, comments pinned in 2D and 3D, CSV export and free viewers (confirmed in documentation, Opus note). Version history is claimed on the home page; restore and branching are not documented.

**Arcazar plans** an append-only command log, undo, history with branch-from-past, ISO 19650 review states, and server-ordered team commands in B4 (`07` §7.3; `11` §11.1).

**Gap: High** for firms; **Low** while local only (D-061).

**Where the plan differs.** History and replay are part of the model, not an added feature. But this is no longer a difference against the field: Motif sells history with restore (section 5A).

**Roadmap.** B4: structure, review and collaboration.

`Changed from the Opus version (F-011): version history is no longer treated as absent in Snaptrude.`

### SF-16 Interoperability

**Snaptrude has** a Revit round trip. The current import keeps stairs and roofs as real stairs and roofs; beams, framing, curtain panels, ducts, pipes, railings and ramps become Mass; MEP equipment becomes Furniture (confirmed in documentation, 29 October 2026). IFC export is claimed as IFC 2x3 and IFC 4; IFC import is not documented. DWG, RVT and IFC exports run on Autodesk Platform Services.

**Arcazar has** DXF in (built). It plans DXF and PDF out in B2 and IFC in B3.

**Gap: High.** Snaptrude's route into practices is that they keep their Revit families.

**Where the plan differs.** Its own DXF reader and writer and its own IFC writer, with no dependence on Autodesk's service.

**Roadmap.** B2: DXF is what Arcazar writes. The DWG route is decided at B2 entry by the portal spike; no document claims DWG before that. The evidence found so far points to a DWG prepared to the authority's own layers (section 5A.2). B3: IFC export from an own Rust writer, browser import through web-ifc, validation with IfcOpenShell on the server. The plan 12 B3 test stands: quantities for one real building match and the IFC opens cleanly in Revit.

### SF-17 AI, agents and orchestration

**Snaptrude has** one documented plan-and-approve chat agent (29 October 2026); a catalogue of 14 agents run in sequence with approval at every step (vendor claim, May 2026); and an interview claim of about 100 parallel copies. It publishes no evaluation.

**Arcazar plans** one runtime with several profiles, deterministic referees, a context pack, autonomy levels, scope limits and "every control is a tool" (`08`; D-045, D-046). Nothing is running.

**Gap: Critical.** Nothing is running.

**Where the plan differs.** Agents only propose, on branches. The core's checks decide success. A person approves. Proposals are sealed before a person looks. No agent tool takes a coordinate, polygon or shape-defining dimension.

**What is not a difference.** "Open to any AI model through an open tool server." Snaptrude's listed MCP server serves plugin development only (not verified), but Qonic shipped an MCP server for outside assistants on 5 November 2026 and Revit 2027 has MCP access. An open tool server is expected, not an advantage. What is left is what the tools return: figures computed and stamped by the core.

**Roadmap.** B0.7: one agent, one task at a time, on one branch (form 1), starting with a one-week spike on the owner's machine. B1: a pipeline of stages. Later forms and autonomy tiers arrive on entry conditions (section 7.3).

`Changed from the Opus version (F-008, F-004, F-080): the open tool server moves from "advantage" to "expected"; the planner with parallel workers is no longer the first agent.`

### SF-18 Interface, technology, business

**Snaptrude has** a browser canvas, modes that follow how architects pitch (Program, Design, BIM, Present), a prompt as the entry point and contextual panels (vendor claim). The Opus edition cited user complaints from CheckThat.ai; that site could not be opened and is dropped as evidence (F-013). G2 has no review base.

**Arcazar has** the workspace approved in D-040, with one, two or four linked windows. The stack is Rust and WebAssembly. One owner works with AI builders.

**Gap: High** in resources. On the interface, there is no evidence either way: no architect has tried either layout for this project.

**Roadmap.** D-040 stays the current workspace. One proposal is tested with five practising architects in the field study; the owner decides after (O-8).

`Changed from the Opus version (F-153): the recommendation to replace the workspace is withdrawn as a decision. It is a proposal for the field study.`

### Severity at a glance

| Severity | Areas |
| --- | --- |
| Critical | SF-06 Space planning, SF-08 Elements (in time), SF-17 Agents |
| High | SF-01 Teams, SF-03 Brief import, SF-05 Massing options, SF-10 Graph, SF-11 Drawings (in time), SF-15 Collaboration (for firms), SF-16 Interop, SF-18 Resources |
| Medium | SF-04 Concept canvas, SF-07 Option comparison, SF-09 Library, SF-12 Quantities (in time), SF-13 Sun analysis and rules, SF-14 Presentation |
| Low today, could close quickly | SF-02 India site and codes |
| Low | SF-14 Renders |

These ratings measure Arcazar against Snaptrude. They do not measure Arcazar against what a UP architect uses today. That is section 5A.

---

## 5A. The competitor field

`Added in this edition (F-001, F-002). The Opus edition had no mention of Motif, Qonic, AutoDCR, ArchitectAI or BRIXX.`

The Opus edition studied one US-facing product in depth and the rest of the field not at all. This section adds the field. It is thinner than the Snaptrude study and says so row by row.

**Evidence grades used in the tables.**

| Grade | Meaning |
| --- | --- |
| verified at source | The vendor's own page was read on 12 December 2026 |
| trade press | A trade press article was read on 12 December 2026. Such articles report vendor demonstrations; they are not tests |
| search summary | From search-result summaries on 12 December 2026. The pages were not opened |
| earlier knowledge | What the reviewer knew to mid-2026, not re-checked. Lowest confidence |

Everything in the "AI story" and "Depth" columns is the vendor's own description unless the row says otherwise. Nobody on this project has used any product in this section.

### 5A.1 Global tools

| Tool | What it does | AI story | Depth | Price where known | Evidence grade | What it means for Arcazar |
| --- | --- | --- | --- | --- | --- | --- |
| **Snaptrude** | Browser tool: brief, site, massing, space planning, basic BIM, sheets, AI renders, Revit link | One plan-and-approve chat agent (Oct 2026); parallel copies claimed | Documented LOD 200–300; "LOD 400" claimed | Free; US$50–125 per seat a month; credits. No India price | verified at source | The yardstick for early design and agent experience. Not the main rival in India |
| **Motif** | Browser BIM authoring. Starts with interiors: walls, doors, windows, floors, ceilings, levels. Live sheets, automatic dimensions, schedules. IFC in and out | "Agent-native": agents are clients of the model database. "Agents first produce a plan of what they intend to do." "Previous states can be restored when something goes wrong." "Role-based access controls determine what an agent may modify." "Compatible changes can coexist, while conflicts are detected and presented for resolution." Routes to several model vendors | Documentation is a stated focus. No full Revit write-back | "$150 per active user per month"; Enterprise from US$200. Described as a "$46 million start-up" | trade press ([AEC Magazine](https://aecmag.com/bim/inside-motif-the-agent-native-bim-platform/), 8 Sep 2026, updated 16 Nov 2026) | **Trust is contested.** Plan-first agents, restorable history, role limits and conflict handling are already sold. Whether they work well is not verified (U-02) |
| **Qonic** | Cloud BIM centred on IFC; opens Revit and IFC models; strong on construction-stage modelling | Agents inside the model; the user picks the model; an MCP server lets outside assistants query elements, calculate quantities, export IFC and change elements; changes can be undone; "Qonic AI can only change models the user is permitted to edit" | Construction-side detail | Per project; tokens; packs from €50 | trade press ([AEC Magazine](https://aecmag.com/bim/qonic-ai-launches-inside-bim-platform/), 5 Nov 2026) | **"Open to any AI model" is on the market.** It is not a difference any more |
| **Autodesk (Revit, Forma), public roadmap only** | Revit is the standard for construction documents. Revit 2027 is a "Forma Connected Client". Forma Building Design exists | Autodesk Assistant; MCP access in Revit 2027. An agentic Assistant previewed at Autodesk University 2026, standalone planned for 2027 | Full construction documents | Revit about US$3,030 a year, per Snaptrude's own comparison page. India price not checked | trade press ([AEC Magazine](https://aecmag.com/bim/bim-2-0-unfinished-business/), 8 Sep 2026) for Revit 2027; search summary for the preview | The incumbent in Indian BIM practice has an assistant and MCP too. No Forma source code was read for this report, from any version |
| **Rayon** | Browser 2D drafting with a refined interface; a 3D mode is coming | AI credits today; "agentic AI" and version 4 planned for the end of 2026. Raised a €10M Series A on 29 Sep 2026 | 2D drawings | Team plan about €35 per editor a month (a third-party listing, July 2026) | search summary | The closest model for a simple, cheap drawing tool. It is moving into 3D and agents |
| **Arcol** | Browser massing, metrics and boards for early design and feasibility; Revit export on paid plans | The founder speaks of AI "at its core" (Architosh, January 2026). No agent product found | Concept | Not published. One listing says "from $149/mo" (24 Sep 2026), basis unclear; another says about US$100 per user | search summary | Low. Shows that early-design browser tools are several |
| **Hypar** | Space planning with live programme figures; hand-off to Revit | A beta chat that can create space programmes, count elements and edit models, per one directory; whole-plan layout rated weak there | Concept to schematic | Not published. One listing shows a Pro plan at US$25 a month (dated 1 Feb 2026); others say price on request | search summary | Low. A second source for the function-pipeline idea the Opus edition cited |
| **TestFit** | Site and parking feasibility for developers, mostly US | Generative, rule-based | Feasibility | Thousands of dollars a year | earlier knowledge | None for India |
| **Higharc** | Cloud BIM for US production homebuilders, to construction documents and take-offs | Generative, rule-based | High, in one narrow building type | Enterprise | earlier knowledge | Not a rival. A useful sign that narrow and deep sells |
| **Finch** | Floor-plan generation and optimisation on graphs | Acquired by Chaos in 2026 (headline only) | Concept | Not checked | search summary | Layout generation is becoming a feature of larger suites |
| **Qbiq** | Automatic office test-fits | Generative | Layout | Enterprise | earlier knowledge | None |
| **Archistar** | Site research and automated plan checking. "AI PreCheck" (formerly eCheck) is sold to councils; the vendor says 30-plus local governments use it. Named deployments: Surrey, British Columbia (March 2026) and Austin, Texas | AI pre-check of plans against rules | Rule checking | Enterprise and government | search summary | Rule checking is sold to authorities as well as to designers. No India deployment was found |
| **Graphisoft Archicad** | Mature desktop BIM | Archicad 30 and an "AI roadmap" (headline only) | Full construction documents | Subscription; not checked | search summary | A real option in Indian practices; not examined further |
| **Bentley** | Mature desktop BIM; strong in Indian infrastructure | AI assistants | Full | Subscription | earlier knowledge | Low for small architecture practices |
| **Vectorworks** | Mature desktop BIM | AI assistants | Full | Subscription | earlier knowledge | Low for small architecture practices |

**Reading the global table.** Three things the Opus edition called Arcazar advantages are now sold by others, on the evidence of trade press: plan before acting (Snaptrude, Motif); history that restores earlier states (Motif); an open tool server for outside AI models (Qonic, Revit 2027). One narrow claim of the Opus edition still stands: no one publishes a *deterministic* merge of parallel agent work, with a fixed order and a replayable result. Motif describes its approach (compatible changes coexist; conflicts are detected and shown) but publishes no mechanism. Arcazar has not built one either.

### 5A.2 The Indian field

| Tool or practice | What it does | AI story | Depth | Price where known | Evidence grade | What it means for Arcazar |
| --- | --- | --- | --- | --- | --- | --- |
| **AutoCAD or ZWCAD, with SketchUp and Excel** | The working method of most small Indian practices: 2D drafting, a 3D model for the client, areas and estimates in a spreadsheet | None | Whatever the drafter draws | Low; often unlicensed | earlier knowledge | **Part of the main competitor.** Arcazar must beat a habit, not a product |
| **Revit** | BIM in the larger Indian practices and for consultant coordination | Autodesk Assistant and MCP in Revit 2027 | Full construction documents | India price not checked | earlier knowledge | The upgrade a growing practice already knows the name of |
| **Authority scrutiny systems: the AutoDCR and Smart DCR family, state online building-plan portals** | Automated scrutiny of submitted drawings. The architect prepares a drawing to the system's own layers; the system checks the rules. AutoDCR's companion PreDCR runs inside AutoCAD and creates the required layers; a Kerala manual asks for plot layout, floor plans and sections in one DWG at 1:1. A UPSIDA Smart DCR scrutiny manual (version 2.0) exists; extracts say layers and colours follow a colour-code table, drawing units are metres, floor-layer text must be single-line and layers must be unlocked. Manuals were found for Kerala, West Bengal, Haryana, Assam, Jammu and Kashmir and UPSIDA. A Haryana upgrade reported on 23 Nov 2026 has architects upload DXF | Rule engines, not language models | Sanction drawings | Sold to authorities, not to architects | search summary. The UPSIDA manual is over 10 MB and was not opened (U-04). No drawing manual was found for the UP development-authority portal (U-03) | **The other part of the main competitor, and the judge.** These systems define what an "authority drawing" is. A pre-check by Arcazar is worth something only if it predicts their result and the file opens in them. The evidence points to a DWG prepared to the authority's own layers, not a generic layered DXF |
| **Studio Matrx ArchitectAI** | A look-up of bye-law values: "73 bylaw values on record across 8 cities" (Bengaluru, Chennai, Mumbai, Delhi, Hyderabad, Pune, Ahmedabad, Kolkata). No UP city. No drawings, no submission. It says "Not an approval — confirm with the authority" and tags the national code "2016 edition; verify against SP 7:2026" | Generative plan ideas with rule look-up | Concept and a rule pre-screen | "Free — always" on the product page. The vendor's own guide gives ₹6–12 lakh a year per firm for its practice platform. The two pages disagree | verified at source ([product page](https://www.studiomatrx.org/architectai)) | It stands near Arcazar's ground but does not occupy it: free, light, no UP city, disclaims approval. It does set a price expectation of zero for looking up a value |
| **Tagbin BRIXX** | Prompts to concept designs, drawings, BIM models, IFC, renders, BOQ, detailed project reports and project plans. Grew from a detailed-project-report project for the Ministry of Development of North Eastern Region. Positioned first for large enterprises and institutions. Press summaries say it is designed to support plan scrutiny and digital approval workflows for government bodies; nothing found says how it handles any state's bye-laws | Text and image to model | Claimed BIM with structure. One commentary says its accuracy remains to be shown on real projects | Not published | search summary (YourStory, Aug and Oct 2026; Analytics India Magazine; DQ India). The YourStory page refused to open. Its work with state governments is not verified (U-01) | A possible rival on the government route, which Arcazar does not have. Not a rival for the small practice today, on what is known |
| **Infurnia** | Bengaluru cloud BIM for architecture and interiors, founded 2014 | None found | BIM and interiors | Third-party listings disagree: one gives ₹34,000 a month for four licences and ₹1,80,000 a month for twenty; others give US$50–125 a month. Not verified at the vendor's page | search summary | An Indian cloud BIM tool has existed for twelve years without taking the market. Being Indian and in the browser is not enough |

**Is Snaptrude the right main competitor?** No, for an India-first product. It contracts as Snaptrude Inc. under Delaware law (terms of 6 November 2026). It prices in dollars with no rupee list. Every logo on its home page is a US practice. Its automatic site and zoning features are, by its own account, significantly more accurate for US projects. A practising UP architect choosing a tool compares it with AutoCAD, SketchUp and perhaps Revit, and with what the local authority's portal accepts.

**What must not be written.** That Arcazar's ground is "unclaimed": Motif, Qonic and Autodesk contest trust, and ArchitectAI and BRIXX stand near Indian rules. That it is "already sold": ArchitectAI is a free look-up of 73 values for 8 cities, none in UP, which says "not an approval"; BRIXX is enterprise prompt-to-BIM whose state-government work is not verified.

`Corrected on verification (F-002): the reviewer's wording "the moat is claimed today by ArchitectAI and pursued with state governments by BRIXX" was overstated and is not used.`

---

## 6. Advantages each way

### Snaptrude's advantages over Arcazar

**It exists and is selling.** Its early-design chain (programme, stacking, packing, massing options, area panel) is shipped, with a chat agent that runs it from a prompt after the user approves a plan. It publishes vendor figures such as a request for proposals to massing in under 10 minutes ([RFP blog](https://www.snaptrude.com/blog/generative-design-architecture-rfp-to-massing-10-minutes); vendor claim, Opus note).

**It has a Revit bridge.** Firm families come back from Snaptrude into Revit, which is its main route into practices (press relaying the vendor). The current import also keeps stairs and roofs as real elements.

**It has people and money.** Five years of live co-editing, team administration, security claims, an engineering team in Bengaluru and about US$21.8M raised. It is not the richest in the field: Motif is described as a "$46 million start-up".

**It has room schedules, DWG and RVT export, and a version-history claim.** The Opus edition denied or overlooked all three.

**It can reach India quickly if it chooses.** Rupee costing, FSI vocabulary, Indian engineers, a Research agent that reads regulations from the web.

**Its agents are approval-gated by design.** "At every step, the architect approves or reprompts before the next agent runs." Snaptrude's own material confirms that architects want a gate at every step. Approval before action is common ground, not an Arcazar invention.

### Arcazar's differences from Snaptrude (planned, not built)

| Difference | Against Snaptrude | Against the field (section 5A) | Status in Arcazar |
| --- | --- | --- | --- |
| **Indian rules on a rule sheet**, each value with clause, source, adoption status and assurance, computed by the core | A real difference. Snaptrude has typed-in limits and AI look-up | ArchitectAI offers a free look-up for 8 cities, none in UP. The authority's own system is the final judge | Not built. B0.6 is next but two |
| **IS 1200 quantities**, component by component, each BOQ line traceable to elements | A real difference. Snaptrude has one figure per type | Not found in any tool in the field table. BRIXX claims a BOQ; method unknown | Not built. B2b |
| **Authority drawings**: a sanction set in the form the authority accepts | A real difference. Snaptrude documents no door or window schedules, tags or detail views, and nothing for Indian authorities | The AutoCAD habit already produces these drawings, by hand. The portal's file rules are not yet known to this project | Not built. B2a, after the portal spike |
| **Every figure traceable**; command log; replay; proposals sealed before a person looks | A difference in degree. Snaptrude publishes no record format | **Contested.** Motif sells plan-first agents, restorable history, role limits and conflict handling | Command log and branches exist. The rest is design |
| **No dependence on Autodesk's service for export** | A real difference | Not examined for others | DXF built; IFC at B3 |
| **Open tool server for any AI model** | A difference against Snaptrude only | **Not a difference.** Qonic has it; Revit 2027 has it | Off until an outside user asks |
| **Version history and branches** | Snaptrude claims history; restore not documented | **Not a difference.** Motif sells restore | Branches exist in the core |
| **Schedules** | **Not a difference for rooms.** Snaptrude has Custom Program Sheets. A difference for doors and windows | — | Not built. B2b |

`Changed from the Opus version (F-008, F-005, F-011, F-001): "open AI", "schedules against no schedules" and "true version history" are no longer listed as advantages. The closing claim that trust is "the right ground to fight on" because Snaptrude's reviews are weak there is withdrawn; see section 6A.`

---

## 6A. Positioning, corrected

`Added in this edition (F-001, F-002, F-003). It replaces the Opus edition's thesis, "beat Snaptrude by proving every number".`

### 6A.1 Who the main competitor is

For a product that starts in Uttar Pradesh, the main competitor is the status quo: **the authority's own scrutiny system (the AutoDCR and Smart DCR family) plus AutoCAD, SketchUp and Excel.** It has three strengths no vendor has. It costs the practice almost nothing. Every drafter already knows it. And its output is, by definition, what the authority accepts.

Snaptrude stays in this report as the **technology yardstick** for early design and for how an agent should feel to use. It is not the product a UP architect is weighing.

### 6A.2 What is, and is not, a difference any more

| Claimed in the Opus edition as an Arcazar advantage | Verdict | Why |
| --- | --- | --- |
| Open to any AI model through an open tool server | **No longer a difference** | Qonic shipped an MCP server on 5 Nov 2026; Revit 2027 has MCP access; Motif routes to several model vendors |
| Plan first, wait for approval | **Common ground** | Snaptrude ships it; Motif ships it; Snaptrude's blog says "Nothing moves forward automatically" |
| A replayable audit trail; "auditable AI" | **Contested** | Motif sells restorable history and plan-first agents. Arcazar's version is stricter on paper and unbuilt |
| True version history | **No longer a difference** | Snaptrude claims it; Motif sells restore |
| Schedules | **Half a difference** | Room schedules exist in Snaptrude. Door and window schedules are not documented there |
| Vector drawings against raster plans | **Weak** | True for Snaptrude's PDF sheets. A user who exports DWG will not care |
| Price | **Unknown** | No Indian price is known for Snaptrude or Revit; Arcazar's price is a proposal with no market evidence |
| Verified Indian rules | **Still a difference, not unclaimed** | No tool found covers a UP authority with clause references. ArchitectAI is a light look-up elsewhere. The authority's system is the judge |
| IS 1200 quantities | **Still a difference** | Not found in the field |
| Authority drawings | **Still a difference against vendors; not against the status quo** | AutoCAD drafters produce them today. Arcazar must produce them faster and with fewer returns from scrutiny |
| What the tools return: figures computed and stamped by the core | **The difference left in the agent story** | Others let an AI change a model. None found publishes that every number an agent reports is computed by a deterministic core and can be traced |

### 6A.3 The corrected conclusion

**The product statement.** Arcazar BIM Studio is a browser application for architects, India first, that takes a building project from a brief and a plot to coordinated 3D BIM, drawings, quantities and renders, with AI agents working beside the designer and a person approving every step that matters. Every figure is computed by the core and can be traced; a language model chooses parameters and never produces geometry, areas, quantities or rule results.

**Proof is how Arcazar is built. It is not, by itself, what a buyer pays for.** What is sold first is one job done end to end for one authority.

**The first paid product is the B1 site and concept studio** (proposal, raised to the owner as O-4). For one UP regulatory family and its authorities: plot in; the rule sheet with clause references; envelope and permissible area; a programme fitted against it; options compared; a feasibility report and a preliminary design set (scaled vector plans, site plan, area statement, FAR statement with any purchasable-FAR charge, approval-route note, area-rate estimate). It covers Council of Architecture fee stages 1 to 3.

**The second paid step is the B2a sanction set**, for buildings up to 15 m and four storeys that are not special buildings, after the portal spike passes.

**Arcazar's distinct ground** is verified Indian rules, IS 1200 quantities and authority drawings. Trust in general is contested ground. Proof is what makes the distinct ground believable: a rule value with its clause beside it, a quantity that traces to its elements, a drawing that stays bound to the model.

**What changes in practice.**

1. The benchmark for the first product is not Snaptrude's feature list. It is: does a UP architect get a feasibility report and a preliminary design set for a real plot faster and with fewer errors than with AutoCAD and Excel?
2. The benchmark for the second is: does the sanction set go through the authority's scrutiny with fewer returns?
3. Snaptrude's agent count is not a target. Arcazar's first agent is one agent doing one task on one branch.
4. Public claims follow tests. No LOD level is marketed until a reference project passes a published audit. Evaluation scores are published when they exist; they are not the sales message.

**Money, stated once** (all figures are estimates, not measured, at ₹93 to the US dollar; usage is assumed):

| Subject | Figure | Label |
| --- | --- | --- |
| Plausible Arcazar seat price | ₹2,500 to ₹3,500 a month before GST | Proposal, no market evidence |
| Cost of one "plot and brief to LOD 300" run, sequential design | About ₹90 to ₹250 | Estimate, not measured |
| The same run, parallel design | About ₹1,100 to ₹2,500 | Estimate, not measured |
| AI cost per architect per month, sequential design | About ₹1,300 to ₹1,900 | Estimate, not measured |
| The same, parallel design | About ₹8,400 | Estimate, not measured |
| Snaptrude Pro, for comparison | US$50–60 a month, about ₹4,650–5,580 | Pricing page; our arithmetic |
| Snaptrude Max, for comparison | US$100–125 per seat a month, about ₹9,300–11,625 | Pricing page; our arithmetic |
| Motif, for comparison | US$150 per active user a month, about ₹13,950 | Trade press; our arithmetic |

The comparison that matters is not in this table. It is Arcazar's price against what a small UP practice spends on software today. That figure is not known (U-24, U-25).

### 6A.4 The strongest counter-arguments

They are stated as strongly as the evidence allows. None is answered by argument. Each is answered, or not, by the field study and the spikes.

1. **Small practices may not buy on proof at all.** They may buy on price, on habit, and on whether the authority accepts the drawing. A replayable record matters most to large firms and government clients, which a one-person product cannot yet serve. Proof may be right engineering and the wrong sales message.
2. **The authority's checker is the only one that counts.** If the portal runs its own scrutiny on the submitted drawing, a pre-check by Arcazar has value only if it predicts that result. Arcazar does not yet know the portal's file format or layer rules for the UP development authorities (U-03). The evidence found points to a DWG prepared to the authority's own layers. Arcazar writes DXF; LibreDWG is GPL and forbidden; the DWG route is undecided.
3. **The status quo is nearly free.** AutoCAD is often unlicensed. ArchitectAI's look-up is free. A seat at ₹2,500 to ₹3,500 a month competes with a cost close to zero.
4. **Snaptrude could localise faster than Arcazar can build.** It is engineered in Bengaluru, already speaks carpet area, FSI and rupees, and has an agent that reads regulations from the web. An AI look-up that is right most of the time will be good enough for many users, unless they can see the difference a verified value makes.
5. **Trust will have been sold for years before Arcazar ships.** Motif and Qonic market plan-first agents, restore and conflict handling now. Autodesk has an assistant and MCP. Arcazar's stricter design is unbuilt and its first agent has not run.
6. **Being Indian and in the browser has been tried.** Infurnia has offered cloud BIM from Bengaluru since 2014 without taking the market.
7. **A government route exists that Arcazar does not have.** BRIXX grew from a central-government project and is aimed at institutions. If a state adopts a tool for plan scrutiny, that tool sets the format. This is not verified (U-01), which is itself a reason to check.
8. **The first paid product may be the wrong one.** A feasibility report and preliminary set cover fee stages 1 to 3, where an architect may be least willing to pay for software. The sanction set may be the job with real pain. Or the reverse. No one has been asked.
9. **Nothing here is tried.** No hands-on try-out of Arcazar by the owner, no hands-on use of Snaptrude or any other tool by anyone on the project, no user conversation. Every rating in section 5 is a judgement from documents.

### 6A.5 What market evidence is missing, and how to get it

| Missing | Why it matters | How to get it | Item |
| --- | --- | --- | --- |
| What small UP practices will pay, and for what first | It decides O-4 and O-7 | The field study; ten pricing conversations | U-24 |
| What they spend on software now; Indian prices of Revit, AutoCAD LT and Snaptrude | The real price comparison | Reseller quotes | U-25 |
| The file format and layer rules of the UP development-authority portal | It decides whether the sanction set can be sold at all | The portal's drawing manual and one test upload by a licensed person (the portal spike). The UPSIDA Smart DCR scrutiny manual is on the reading list | U-03, U-04 |
| What Snaptrude, ArchitectAI and BRIXX do on a UP plot | Every statement about them is second-hand | One hands-on hour each on one UP plot | U-39, U-25, U-01 |
| Whether Motif's and Qonic's agent features work as described | "Contested" rests on trade press | A one-hour trial of each on a small model | U-02 |
| How consultants serving small UP practices send information | It shapes B3 | The field study | U-21 |
| Office machines, screens, shared logins, authenticators | It shapes the interface and the approval design | Measure five real office machines | U-23 |

**The field study.** Five practising architects from small UP offices (the working architects of plan 12.7, restored). Run now and at each phase end. It covers: six interface tasks on a paper or clickable prototype; what they would pay for first; how their consultants send information; shared logins and authenticators; their office machines; and a hands-on hour with Snaptrude's free plan, ArchitectAI and BRIXX on one UP plot (F-167). Its result may change the order of the paid products.

---

## 7. Proposed graph and agent design for Arcazar

`Changed from the Opus version (F-004, F-080, F-069): the design in this section was sized to Snaptrude's interview claim: a planner, parallel workers on branches, and a merge. It is replaced. The agent system is defined once, in the blueprint (agent forms 1 to 6 and autonomy tiers T0 to T3). This section summarises it and keeps the design graph. Everything here is a proposal until the owner approves.`

The principle is unchanged: **the agent proposes, the core proves, a person decides.**

### 7.1 The design graph: stored intent, derived facts

A typed property graph is a set of objects (nodes) joined by named relations (edges), where both can carry values. Speckle's object model and the IFC5 drafts use the same shape ([Speckle docs](https://docs.speckle.systems/next/developers/object-model/overview.md); [EC3 2026](https://ec-3.org/wp-content/uploads/2026/08/EC32026_316.pdf); not re-read). Arcazar adopts the pattern in the Rust core as module `core.graph`. The module needs a contract card before any work. Its first slice is built in B0.14 with the model core.

The key rule is **intent is stored, facts are derived**:

- **Stored edges** record what a person or agent decided. They change only through commands.
- **Derived edges** are computed by the core from geometry. They are never stored as truth, so no agent can assert that two rooms touch. It can only ask.

| Relation | Kind | From → To | Purpose |
| --- | --- | --- | --- |
| `Contains` | stored | Site → Zone → Block → Level → Space → Element → Component | The existing hierarchy, made queryable |
| `OnLevel` | stored | Element or Space → Level | Stacking, schedules |
| `Fulfils` | stored | Space → Programme row | Brief against design, area targets |
| `Requires` | stored | Programme row ↔ Programme row | The adjacency brief from `programme.rs` |
| `AlignedTo` | stored | Element or Space → Grid line | Grid discipline, column conflicts |
| `HostedBy` | stored | Opening, Door, Window → Wall | Hosting that survives edits |
| `HasType`, `HasMaterial` | stored | Element → Type → Composition → Material | Quantities, IFC, renders |
| `InOption`, `OnLayer` | stored | Object → Option or Layer | Options, disciplines, review |
| `GovernedBy` | stored | Object → Rule value (clause, source, adoption status, assurance) | Which rule applies where |
| `ProposedBy`, `ApprovedBy` | stored | Object or command → Agent run or Person | Provenance and gates |
| `AdjacentTo` | derived | Space ↔ Space (shared length) | Adjacency score, the D-102 0.9 m rule |
| `ConnectsVia` | derived | Space ↔ Space through Door or Opening | Circulation, escape distance |
| `Bounds` | derived | Element → Space | Room finishes, wall areas per room |
| `Joins` | derived | Wall ↔ Wall | Clean joins (B2) |
| `Reaches` | derived | Space → Entrance or exit | Circulation and fire checks |
| `CheckedBy` | derived | Object → Rule result, with numbers | One result set for screens, reports and agents |
| `DerivedFrom` | derived | Any computed value → its inputs, query, revision, core version | The trace behind every figure |

Every edge carries its account and project. A command that names an object from another project is refused at validation. No graph database is used: Kùzu is dropped and Neo4j is never allowed. Topologic's code is not used; its repository lists LGPL-3.0 and GPL-3.0 (Opus note, not re-read). Agents query the graph through typed tools.

### 7.2 The computation graph

Precision and speed both come from knowing what depends on what.

**Values.** Every derived value (space area, adjacency, quantity, rule result) is a pure function of its inputs, stored and reused until an input changes. From B0.14 this is done with memo tables per element version, inside `core.graph`. The library `salsa` is not adopted now. Its trigger is measurable: the quality scenario QA-01 fails at 50,000 elements. The existing acceptance bar stays: a full rebuild equals an incremental update, bit for bit.

**Design process.** The design stages run in a fixed order, and a change upstream marks downstream results stale. Read-outs recompute at once. Regeneration that would rewrite project data waits for a person's approval, and hand edits are not overwritten.

`Changed from the Opus version (F-025): the salsa spike is replaced by memo tables now and salsa at a stated trigger.`

### 7.3 How agents are built: one agent first, then forms in order

Anthropic's own guidance is to use the simplest pattern that works. Its multi-agent write-up says "multi-agent systems use about 15× more tokens than chats" and that domains needing shared context or with many dependencies between agents are not a good fit ([Anthropic Engineering](https://www.anthropic.com/engineering/multi-agent-research-system), 13 June 2025; quotations checked by the review). A building model is such a domain. So the first form is small.

**Form 1 (B0, work package B0.7): one agent, one task at a time, one branch.** It offers three stages: explain why a check fails and propose one fix; a programme from a pasted table or spreadsheet; three massing options for a plot. It writes only proposals, with about 10 tools. One gate: the proposal is sealed, a card shows the core's numbers, a person approves, and the core re-executes on the main line, re-checks, and applies or refuses. One spending cap per run; reaching it pauses with a card and never kills the run. It runs on DBOS and Pydantic AI (the owner's choice, DT-02), starting with a one-week spike on the owner's machine. Evaluation: 10 to 15 tasks graded by the core and a 10-case safety set, with thresholds written before the first run.

**Later forms, each on an entry condition:**

| Form | Phase | Adds |
| --- | --- | --- |
| 2 | B1 | A pipeline of stages as a code template; decision points; PDF and deed intake through the quarantined reader; option branches in parallel (never merged) and read-only work in parallel |
| 3 | B2 | Stage workflows for elements, documents and submission (space layout is already a sequential B1 stage), in sequence; merge by re-execution only for provably disjoint tasks with a measured gain |
| 4 | B3 | Structure and services import workflows |
| 5 | B4 | Coordination for any two accepted disciplines; delegation grants; Agent Studio |
| 6 | B5 | Services authoring and reroute; the fabrication workflow, last |

**Autonomy tiers.** T0 Suggest and T1 Propose-and-wait from B0. T2 (apply without asking, for a short office allow-list of command classes with no dependants) at B2 at the earliest. T3 (full automation on request, inside a signed grant) at B4 at the earliest. Each has entry conditions in the blueprint. Full automation is phased, not cut.

**Against Snaptrude.** Form 1 matches what Snaptrude *documents*: plan, show, wait, run. Form 2 matches Snaptrude's 14-agent chain, which is also sequential with approval at every step. Parallel copies are matched only where they are cheap and safe: options and read-only work.

### 7.4 The layout solver: proposer outside, judge inside

The solver turns the programme into room rectangles on the planning grid, with constraints for overlap, envelope, area band and adjacency. A fixed seed and a single search worker make it reproducible. The candidate is Google OR-Tools CP-SAT (Apache-2.0 per the technology list; the licence is re-read on the day it enters `docs/libraries.md`), running on the server. Its output is only a proposal. The Rust core re-checks every room before a command reaches the model, and every official number comes from the core.

This is an exception to D-003 and to D-102's "No solver". It is **pending the owner (O-13)**, after a solver trial. Learned layout models may at most seed hints.

### 7.5 Parallel work and merging: later, and conditional

No public source, Snaptrude included, publishes a deterministic merge of parallel agent work in BIM. Motif describes detecting conflicts and showing them for resolution, without a mechanism. The Opus edition proposed a five-step merge as part of the first agent system. That is withdrawn as a first-form design.

- **From B1:** options run in parallel on separate option branches and are never merged. Read-only work runs in parallel. Default 4 parallel tasks, 8 at most until measured.
- **From B2, and only on a measured gain:** merge by re-execution for provably disjoint tasks, with a deterministic order key, all contributors shown on a breach, and no unchecked partial keep.
- **Sequential by default** everywhere else (O-6, for the owner's information).

`Changed from the Opus version (F-069, F-070): parallel merge moved from the first agent system to form 3, behind an entry condition.`

### 7.6 Verification, approval and audit

Verification is mostly ordinary code: checks on every command; acceptance checks that come from tables in code, never from the model; and an evaluation suite.

Approval has three weights (the blueprint's approval design): **Keep** for a proposal that makes no statutory result worse; **Confirm** for an input the checks rest on; **Issue** for anything that leaves the office. The target is a house to LOD 300 in at most eight approvals, at most three of them Confirm. Every agent starts at Propose.

Each run stores the model, the tool calls, the revisions before and after, the rule results and who approved. Replaying the command log on the same core version must reproduce the same state fingerprint. That is the determinism test and the audit record.

Results are never worded "compliant" or "approved". They read "no breach found in N checks of pack X (assurance A2)", with a link to what was not checked.

### 7.7 Libraries and licences

The technology list is held in the blueprint (sections 5.1, 8.10, 13.1 and 21.8) and, with its status words, in the plan improvement analysis (section 6.7). What changes against the Opus edition's table:

| Item | Opus edition | Now |
| --- | --- | --- |
| salsa | Spike | At trigger (QA-01 fails at 50,000 elements); memo tables from B0.14 |
| OR-Tools CP-SAT | Unverified | Apache-2.0 (unverified for the bundled native binaries); pending the owner (O-13) |
| LangGraph | "Avoid adding" | Dropped everywhere |
| Kùzu | Optional analytics export | Dropped; no graph database |
| Neo4j Community | Never | Never |
| topologicpy | Never as a dependency | Unchanged |
| web-ifc; IfcOpenShell | Planned | B3; MPL-2.0 unmodified and isolated; LGPL server-side only, unmodified |
| DBOS Transact; Pydantic AI | Not named | At B0.7; MIT. The DBOS licence terms for production use are to be read at source before go-live (U-19) |
| petgraph, NetworkX, Speckle objects, bimifc-parser | Listed, unverified | Not on the technology list and not proposed. Any use passes through `docs/libraries.md` first |
| Classification tables (Uniclass, OmniClass) | Listed, unverified | Flagged: the terms are checked before any table is bundled (improvement plan, package B0.16) |

---

## 8. Executable improvement plan

`Removed from the Opus version (F-168): this report's own decision list (D-A to D-G), its stages 0 to 3 and its items Q1–Q7 and S1–S17. There is one roadmap. It uses the phase names B0 to B6 of plan 12 and is held in the blueprint. Section 8.3 here maps them by theme; in the plan improvement analysis each old item survives as the source of a register row (written "R Q7", "R S17"), with its new phase and work package.`

### 8.1 The one roadmap, read against Snaptrude

The roadmap itself is not retyped here. This table reads it against the competition.

| Phase | What the user can do at the end | What it answers in the field |
| --- | --- | --- |
| **B0** Foundations and first working slice | Enter a plot in one UP authority; see the rule sheet with clauses; see the envelope and permissible area; fit a programme; plan rooms; get a feasibility report in which every number can be traced; ask one agent to do one task and keep or discard the result. Not for outside users | Nothing in the market yet. It is internal proof, tried by the owner |
| **B1** Site and concept studio: first paid product | Site context, sun and shadow, options compared, feasibility report, preliminary design set, client presentation, share link | Snaptrude's early-design chain (SF-02 to SF-07, SF-13, SF-14), for one UP regulatory family, with the rule sheet Snaptrude lacks. Against the status quo: the same job as AutoCAD and Excel, faster |
| **B2a** Sanction set | A sanction set for buildings up to 15 m and four storeys that are not special buildings, as vector PDF and the format the portal spike proves | The authority scrutiny systems. No vendor in the field table documents this for UP |
| **B2b** Working drawings and tender BOQ | Architectural working drawings and a tender BOQ for a house or small building | SF-08, SF-11, SF-12: where Snaptrude hands off to Revit |
| **B3** 3D BIM, element library, render studio | Work in 3D; exchange with consultants; export IFC; render; full tender set for a consultant-led building | SF-14, SF-16; Revit and Archicad |
| **B4** Structure, review, collaboration | Work as a team with roles; coordinate any two accepted disciplines | SF-01, SF-15; Motif's team and agent features |
| **B5** Delivery, estimation, building services | Tender-ready package with cost plan; services authored last (D-041); last of all a "BBS draft for checking" | Snaptrude's "LOD 400" claim, taken literally and late |
| **B6** Mobile | Follow and direct a run from a phone | — |

Each phase ends with a complete job an architect can use, tried hands-on by the owner. No calendar promise is made beyond this: re-plan at the end of each phase from measured speed (D-039). Measured so far: one package in half a day to two days of agent time, and no package tried hands-on by the owner.

### 8.2 The first work packages

In this order (defined in the blueprint):

1. **B0.13 "Accept and repair".** The owner sits with B0.5, B0.11 and B0.12 using short scripts; faults are fixed; cheap confirmed audit fixes; urgent repository settings.
2. **B0.14 "Model core, once".** The model and core-API crates rebuilt beside the old; the first slice of the design graph.
3. **B0.6 "Rules for one authority".**
4. **B0.8** the feasibility report.
5. **B0.7** the single-task agent (form 1), starting with a one-week spike.
6. **B0.9** self-audit with "Fix and report".

In parallel, not coding work: the portal spike reading list, the field study, the lawyer's work, the dated list of owner inputs.

### 8.3 Where the Opus edition's items went

By theme only. Row by row, each old item is the source of a register row in the plan improvement analysis (section 9), which gives its phase and work package.

| Opus item | Where it sits now |
| --- | --- |
| Decision records before any change | Kept; first step of B0.13 |
| Programme import from CSV or XLSX; brief-against-design panel; classification fields | Checked against what B0.12 already built. What remains is a B0 package after B0.6, or B1. Programme-from-spreadsheet is also a stage of the first agent |
| First slice of the design graph | B0.14 |
| Re-scope of B0.7 to plan, approve, run, show the difference | B0.7, agent form 1 |
| Interface prototype and stopwatch trial | The field study; D-040 stays current (O-8) |
| Layout solver | Solver trial, then the owner's decision (O-13) |
| Option fan-out and scoreboard | B1: option branches in parallel, never merged; scoring as a core batch job |
| Value engine with provenance; salsa spike | Memo tables in B0.14; salsa at trigger |
| Orchestrator with parallel workers and merge | Form 2 at B1 is a sequential pipeline. Merge is form 3 at B2, on a measured gain |
| Present boards; share link | B1 client presentation; share link if the owner approves (O-12) |
| Brief intake from PDF | B1, through the quarantined reader |
| Sun hours and shadow | B1 |
| Office workspaces with roles | B1 if the owner approves (O-12) |
| Rooms to walls; drawings exit test; LOD ladder | B2. The LOD ladder is the blueprint's corrected phase table; the software reports information completeness |
| IFC export; Revit route | B3; the plan 12 B3 test stands |
| Discipline agents in parallel | B4, sequential by default |
| Live co-editing | B4 |
| Publish evaluation scores and an LOD audit | Kept as a rule: public claims only after tests |

### 8.4 Why this order

- **The owner tries what exists first.** Nothing built has been tried hands-on. No more than two packages may wait for his try-out.
- **The model core is rebuilt once and first**, because 61% of the Rust core is marked "rewrite" and everything later stands on it.
- **Rules, then the report, then the agent.** The rule sheet and the feasibility report are the first paid product's substance. The agent works beside them.
- **A foundation change enters only with a confirmed fault or a measured need.** The Opus edition's order put a graph, a re-scoped agent and an interface trial before anything a user could value.

**The main risks are two, not one.** Time: one owner, against funded teams that ship monthly. And evidence: no user has been asked anything. The answer to the first is a narrow first product. The answer to the second is the field study.

`Changed from the Opus version (F-170): the "about 35 months" calendar is not repeated. Sizes are given two ways in the blueprint: agent days, and owner hours plus named outside inputs.`

---

## Conclusion

The research changes the picture of Snaptrude in one important way. Its real lead is not its graph or its agent count; neither is published, and the agent count rests on one interview. Its lead is that it **shipped the early-design loop and wrapped an approval-gated agent around it.** Its deeper claims (LOD 400, construction-ready sets) are vendor claims that its own March and May 2026 blogs and its own comparison page with Revit do not support.

The Opus edition concluded from this that trustworthy professional output was unclaimed ground. **That was wrong. Trust is contested ground.** Motif and Qonic ship plan-first agents, restorable history and conflict handling, on the evidence of trade press reports of vendor demonstrations, not tests. An open tool server for outside AI models is on the market. One narrow claim survives: no one publishes a deterministic merge of parallel agent work. Motif describes conflict detection without a mechanism. Arcazar has not built one, and will not need one for its first forms.

For a product that starts in Uttar Pradesh, the main competitor is the status quo: the authority's own scrutiny system plus AutoCAD, SketchUp and Excel. Arcazar's distinct ground is verified Indian rules, IS 1200 quantities and authority drawings. That ground is not unclaimed, and it is not already sold. ArchitectAI is a free look-up of 73 values for 8 cities, none in UP, which says "not an approval". BRIXX is enterprise prompt-to-BIM whose state-government work is not verified.

Arcazar's original rule, "agents propose, solvers draw, rules check, people decide", was the right instinct, and Snaptrude's own material confirms that architects want a gate at every step. Proof is how Arcazar is built. What it sells first is one job done end to end for one authority. Whether architects will pay for that job is not known. Five practising architects and one test upload to the portal will say more than any further reading of Snaptrude's website.

**Do not market LOD 400, or any LOD level, until a reference project passes a published audit.**

---

## 9. Sources

Each source carries a type. "Trade press, interview and demo" means a journalist reporting what a vendor said or showed; it is not a test. "Read" is as in section 2.

`Changed from the Opus version (F-013): AEC Magazine was called "independent press" and "the best independent review". Its AI coverage is sponsored by hardware vendors (recorded in the Opus research note 02), and its Snaptrude articles are interviews and demonstrations. Magica, Runtimewire and CheckThat.ai are dropped as evidence.`

| Source | Date | Type | Supports | Read |
| --- | --- | --- | --- | --- |
| [AEC Magazine, "The next generation of Revit is not Revit"](https://aecmag.com/bim/the-next-generation-of-revit-is-not-revit/) (Martyn Day) | 8 Dec 2026 | Trade press, interview and demo | The graph statement, "around 100 parallel agents", the hospital run, "an indicative set of drawings", the wish for "a more formal audit trail", the "$2,400 subscription tier" | 12 Dec |
| [AEC Magazine, "Snaptrude Agent launches"](https://aecmag.com/ai/snaptrude-agent-launches-for-bim-workflows) (Greg Corke) | 29 Oct 2026 | Trade press relaying the vendor; no hands-on test | The LOD 400 claim as relayed | 12 Dec |
| [AEC Magazine, "Inside Motif"](https://aecmag.com/bim/inside-motif-the-agent-native-bim-platform/) | 8 Sep 2026, updated 16 Nov 2026 | Trade press, vendor demo | Motif: plan first, restore, role limits, conflict handling, price | 12 Dec |
| [AEC Magazine, "Qonic AI launches"](https://aecmag.com/bim/qonic-ai-launches-inside-bim-platform/) | 5 Nov 2026 | Trade press, vendor demo | Qonic agents and MCP server | 12 Dec |
| [AEC Magazine, "BIM 2.0: unfinished business"](https://aecmag.com/bim/bim-2-0-unfinished-business/) | 8 Sep 2026 | Trade press | Revit 2027: Autodesk Assistant, MCP access | 12 Dec |
| AEC Magazine, older pieces (Oct 2025; Feb or Mar 2026; 30 Jan 2023) | 2023–2026 | Trade press, interviews | Creator-and-critic loop, "almost no hallucination", locks | Opus note; not re-read |
| [AEC+Tech](https://www.aecplustech.com/blog/snaptrude-universal-agent-ai-bim) | 8 Dec 2026 | Secondary press | The 1,000-agent release unconfirmed; agent pricing "has not been announced". Not a source for the audit point | 12 Dec |
| [Snaptrude release 3.56.0](https://www.snaptrude.com/product-releases/3-56-0); [3.50.0](https://www.snaptrude.com/product-releases/3-50-0); [releases list](https://www.snaptrude.com/product-releases) | 29 Oct 2026; 1 Apr 2026 | Vendor documentation | The shipped agent; Custom Program Sheets; no 3.57.0 | 12 Dec |
| [Snaptrude blog, agents workflow](https://www.snaptrude.com/blog/ai-agents-architecture-design-workflow) | 29 May 2026, updated 22 Jun 2026 | Vendor marketing | 14 agents, approval at every step, private beta, LOD 300 | 12 Dec |
| [Snaptrude blog, LOD](https://snaptrude.com/blog/lod-bim-architecture-proposal-confidence) | 9 Mar 2026, updated 22 Jun 2026 | Vendor marketing | "optimized for LOD 100 through LOD 300" | 12 Dec |
| [Snaptrude blog, March 2026 updates](https://www.snaptrude.com/blog/march-2026-product-updates) | Mar 2026 | Vendor marketing | "significantly more accurate for US projects" | 12 Dec |
| Snaptrude help centre: [export sheets](https://help.snaptrude.com/en/articles/17765027-export-sheets), [creating sheets](https://help.snaptrude.com/en/articles/17761349-creating-sheets-in-present-mode), [take-off](https://help.snaptrude.com/en/articles/17765019-take-off-boq-and-project-cost), [import a Revit model](https://help.snaptrude.com/en/articles/17761351-import-a-revit-model-into-snaptrude), [export models](https://help.snaptrude.com/en/articles/17765044-export-models-and-drawings-dwg-pdf-ifc-obj-fbx) | 29 Oct 2026 | Vendor documentation (the strongest vendor evidence: it describes actual steps) | Sheets, PDF images, take-off, Revit mapping, exports on Autodesk's service | 12 Dec |
| Snaptrude help centre: walls, slabs, area panel, columns, RFA import, materials, AI render | Mostly 29 Oct 2026 | Vendor documentation | Element limits, area panel, library | Opus note; the area panel and other SF-02, SF-03 and SF-06 details rest on search summaries |
| [Snaptrude home](https://www.snaptrude.com/); [pricing](https://www.snaptrude.com/pricing); [vs Revit](https://www.snaptrude.com/vs/revit); [terms](https://www.snaptrude.com/terms) | Live; terms 6 Nov 2026 | Vendor | LOD 400 claim, SOC 2 claim, version-history claim, US logos; prices; concessions to Revit and stale old prices on the same page; Delaware | 12 Dec |
| Other Snaptrude blogs (Interpret, AI floor plan, RFP to massing, parcel, sustainability, Sketch to BIM, security, engineering 2023) | 2023–2026 | Vendor marketing | Workflows and vendor figures | Opus note; not re-read |
| [Brigade Group story](https://snaptrude.com/customers/commercial-testfits-delivered-in-90mins-brigade-group) | 16 Aug 2022 | Vendor marketing | One Indian customer story, about office test-fits by sales staff | 12 Dec |
| [Babylon.js forum post](https://forum.babylonjs.com/t/snaptrude-collaborative-3d-building-design-figma-for-architects/26762) | 14 Jan 2022 | Chief executive, first-hand | The rendering engine in 2022 only | 12 Dec |
| [MCPBundles listing](https://www.mcpbundles.com/skills/snaptrude-mcp-439ba8fe34) | 2026 | Third-party directory | A Snaptrude MCP server for plugin development, 17 tools | 12 Dec |
| TechCrunch | 9 Nov 2023 | Press | Funding | Not re-read |
| [Studio Matrx ArchitectAI](https://www.studiomatrx.org/architectai); [its guide](https://www.studiomatrx.org/guides/ai-architecture-software) | 2026 | Vendor | 73 values, 8 cities, free, "Not an approval"; ₹6–12 lakh a year in the guide | 12 Dec |
| Tagbin BRIXX: YourStory (Aug and Oct 2026), Analytics India Magazine, DQ India | 2026 | Press | Launch and positioning | Search summaries only; YourStory refused to open |
| AutoDCR, PreDCR and Smart DCR manuals (Kerala, West Bengal, Haryana, Assam, Jammu and Kashmir, UPSIDA) | Various | Authority documents | Layer and format conventions | Search summaries only; the UPSIDA manual not opened |
| Rayon, Arcol, Hypar, Finch, Archistar, Infurnia, Graphisoft | 2026 | Directories, press headlines, vendor pages | Rows of section 5A | Search summaries only |
| TestFit, Higharc, Qbiq, Bentley, Vectorworks; AutoCAD, SketchUp and Revit practice in India | — | Reviewer's earlier knowledge | Rows of section 5A | Not checked |
| [Anthropic, multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system) | 13 Jun 2025 | Engineering guidance | 15× tokens; poor fit for shared-context domains | Quotations checked by the review |
| GFLAN and constraint-solver preprints; Speckle; EC3 2026; topologicpy | 2021–2026 | Research and documentation | Sections 5 (SF-06) and 7.1 | Opus note; not re-read |
| Arcazar repository: `docs/plan/` files 01–14, `docs/decisions/decision-log.md`, `docs/status/B0.md`, code counts | 5–12 Dec 2026 | Internal, read-only | Section 4 | Review counts of 12 Dec |
| The review: `review_notes/V1_snaptrude_facts.md`, `00_verification.md`, `00_master_findings.md`, `00_change_brief.md` | 12 Dec 2026 | Internal | Every correction in this edition | — |

Six web searches were made for this edition on 12 December 2026, on public pages only, to fill gaps the reviewers left in section 5A (BRIXX, the AutoDCR family, Hypar, Arcol, Archistar, Infurnia). All six results are search summaries and are marked so.

**Inferences in this report, labelled in the text:** what the graph probably is; that the kernel runs on the server; that sync goes through a server holding the master copy; that Snaptrude's BIM depth is thinner than its early-design depth; the reading of grids; the element ladder; the severity ratings.

---

## 10. Not verified

Nothing in this list carries a decision alone.

| # | Not verified | What would settle it | Item |
| --- | --- | --- | --- |
| 1 | Anything about what Snaptrude does in use. No one on the project has used it | One hour on the free plan, on a UP plot | U-39 |
| 2 | "More than 2,000 designers" in early access. Not in the launch article; it came from a summary | The primary page | U-39 |
| 3 | What a Snaptrude DWG export contains (plans per storey, layers, true vector lines) | An export on the free or a trial plan | U-39 |
| 4 | How Snaptrude's version history works (restore, branching, how far back) | The product; a help article if one appears | U-39 |
| 5 | Whether `mcp.snaptrude.com` is official; the developer site returns 404 | Snaptrude's own documentation | U-39 |
| 6 | Any Indian customer of Snaptrude more recent than 2022; its price or reseller in India | Reseller quotes | U-39, U-25 |
| 7 | Whether Snaptrude's site and code agents return anything useful for an Indian plot | The hands-on hour | U-39 |
| 8 | Door and window schedules, railings and slab openings in Snaptrude: not found, which is not the same as absent | The hands-on hour | U-39 |
| 9 | The 2026 rendering engine and server stack of Snaptrude; the job advertisements; the patent | Current job posts; not needed for any decision | — (V1 section H) |
| 10 | Older AEC Magazine articles, TechCrunch, the 9 March 2026 parcel blog, and other Snaptrude blogs marked "Opus note" | Re-read each | — (V1 section H) |
| 11 | Magica, Runtimewire, CheckThat.ai: whether they exist as described | Dropped as evidence; no action | — |
| 12 | Whether Motif's and Qonic's agent features work as described | A one-hour trial of each | U-02 |
| 13 | BRIXX's work with state governments and any bye-law checking; ArchitectAI's capability in use | Tagbin's own page in a browser; a trial on one UP plot | U-01, U-25 |
| 14 | The file format and layer rules of the UP development-authority portal; the content of the UPSIDA Smart DCR manual; the Haryana report | The portal spike | U-03, U-04 |
| 15 | Every row of section 5A graded "search summary" or "earlier knowledge": Rayon, Arcol, Hypar, Finch, TestFit, Higharc, Qbiq, Archistar, Graphisoft, Bentley, Vectorworks, Infurnia, Autodesk's India price | Each vendor's own page | U-25 and V1 section H |
| 16 | What small UP practices will pay, for what first, and what they spend now | The field study | U-24 |
| 17 | Every cost figure in section 6A.3; live model prices; the exchange rate on the day | Measure the first built stage; the RBI reference rate | U-14, U-16 |

---

## 11. Changed from the Opus edition

Finding IDs: V1-xx are the reviewer's findings; F-xxx are the master findings. Evidence is as read on 12 December 2026 unless stated.

| # | Change | Finding | Evidence |
| --- | --- | --- | --- |
| 1 | Title changed from "Beat Snaptrude by proving every number" | V1-08 / F-003 | No buyer evidence exists for the thesis; no user has been asked |
| 2 | "The broadest browser design tool" became "one of the broadest" | V1-17 / F-016 | The Opus notes admit no competitor page was fetched |
| 3 | The agent story split into three: the shipped chat agent, the 14-agent sequential chain, the parallel-agent statement; plus the one large run | V1-03 / F-004 | Release 3.56.0 says nothing on parallel agents or a graph; blog of 29 May 2026; AEC Magazine, 8 Dec 2026 |
| 4 | Release 3.56.0 no longer cited for fan-out or a graph | V1-03 / F-004 | Release 3.56.0 text |
| 5 | "About ten named agents" became 14 agents, 13 named, in private beta in May 2026, ending at LOD 300 | V1-13 / F-004 | Blog of 29 May 2026 |
| 6 | "Universal agent" and "master agent" treated as press names for one product, one launch date | V1-18 / F-004 | Both are the 29 Oct 2026 product |
| 7 | "No door, window or room schedules" corrected: room schedules exist; no door or window schedules documented | V1-04 / F-005 | Release 3.50.0, 1 Apr 2026: "Snaptrude's answer to Revit schedules" |
| 8 | Revit import mapping replaced with the current article | V1-05 / F-006 | Help article 17761351, 29 Oct 2026: Stairs → Staircase (Family); Roofs → Roof; MEP equipment → Furniture |
| 9 | "No native railing or curtain-wall tool" corrected: curtain wall exists as a wall type; railings not found; ladder headed "what the help centre documents" | V1-06 / F-007 | Take-Off help: "stacked and curtain walls"; Opus notes 04 and 07 |
| 10 | Agent structure and services output described as unknown, not absent | V1-06 / F-007 | No help article exists on it |
| 11 | "Open tool server for any AI model" moved from advantage to expected | V1-07 / F-008 | Qonic MCP server, 5 Nov 2026; Revit 2027 MCP access |
| 12 | Snaptrude's MCP position stated: a third-party listing of a plugin-development server, not confirmed by Snaptrude | V1 C2 / F-013 | MCPBundles listing; docs.snaptrude.com returns 404 |
| 13 | Pricing completed: credits, the US$2,400 tier as reported, agent pricing not announced, no India price, stale prices on the vs Revit page | V1-09 / F-009 | Pricing page; AEC Magazine; AEC+Tech; vs Revit page |
| 14 | "indicative drawing sets" and "no formal audit trail" no longer printed as quotations; exact sentences quoted; AEC+Tech removed from the audit citation | V1-10 / F-010 | AEC Magazine: "It also produced an indicative set of drawings."; "I would like to see a more formal audit trail." |
| 15 | Version history: "claimed on the home page; restore and branching not documented" | V1-11 / F-011 | Home page: "version history without slowdown" |
| 16 | Babylon.js: "confirmed for 2022; the 2026 engine is not known"; the inference built on it marked inferred | V1-12 / F-012 | Forum post of 14 Jan 2022 is the only first-hand source |
| 17 | AEC Magazine labelled "trade press, interview and demo"; Magica, Runtimewire and CheckThat.ai dropped; rows from search summaries marked; statement that nobody has used Snaptrude hands-on | V1-14, V1-20 / F-013 | Opus research note 02; sites not reachable |
| 18 | Drawings comparison leads with schedules, tags, detail views and manual refresh; raster PDF demoted; the conflict between "Native IFC, no plugin" and exports on Autodesk's service added | V1-15 / F-014 | Help articles of 29 Oct 2026; vs Revit page |
| 19 | "US only" replaced by "significantly more accurate for US projects"; India gap rated "low today, could close quickly"; the Brigade story dated 16 Aug 2022 | V1-16 / F-015 | March 2026 updates; Brigade page |
| 20 | Funding context added: Snaptrude is mid-sized; Motif is better funded | V1-19 / F-017 | AEC Magazine on Motif; TechCrunch 2023 |
| 21 | Competitor field added (section 5A.1) | V1-01 / F-001 | AEC Magazine on Motif (8 Sep 2026) and Qonic (5 Nov 2026); 0 mentions in the Opus edition |
| 22 | Indian field added (section 5A.2); the status quo named as main competitor | V1-02 / F-002 | Snaptrude terms (Delaware), dollar prices, US logos; ArchitectAI page; scrutiny-system manuals |
| 23 | ArchitectAI and BRIXX described as verified, not as "already selling the moat" | V1-02 / F-002, corrected on verification | ArchitectAI: 73 values, 8 cities, none in UP, "Not an approval"; BRIXX state link not verified |
| 24 | "Unclaimed" became "contested"; the narrow claim on deterministic merge kept, with Motif's approach named | V1-01 / F-001 | Motif: "conflicts are detected and presented for resolution" |
| 25 | Positioning section added (6A): proof is how Arcazar is built; the first product sold is one job for one authority; counter-arguments; missing evidence; the field study | V1-08 / F-003, F-167, F-169 | No market evidence exists |
| 26 | "Schedules against no schedules", "open AI" and "true version history" removed from the advantages list | V1-04, V1-07, V1-11 / F-005, F-008, F-011 | As rows 7, 11, 15 |
| 27 | Feature areas renamed SF-01 to SF-18; decisions "D-A to D-G" withdrawn | F-180 | One ID scheme |
| 28 | "About one-twentieth built" and "5–7%" removed; counts given; "no hands-on try-out yet" stated | F-185, F-172, F-171 | `git ls-files` counts; decision log |
| 29 | Section 7 agent design (planner, parallel workers, five-step merge) replaced by a summary of agent forms 1 to 6 and tiers T0 to T3; the first agent not sized to Snaptrude's claim | V1-03 / F-004, F-080, F-069, F-070 | Anthropic, 13 Jun 2025: about 15× tokens; high-dependency domains a poor fit |
| 30 | salsa spike replaced by memo tables and a trigger; LangGraph and Kùzu dropped | F-025, F-081, F-185 | Technology list |
| 31 | Section 8 (own decisions, stages, items Q and S, sizes in weeks, "about 35 months") replaced by a pointer to the one roadmap B0–B6 | F-168, F-169, F-170 | Three roadmaps existed; pace measured over six days only |
| 32 | Interface: the recommendation to replace the workspace withdrawn as a decision; D-040 current; one proposal for the field study | F-153 | No architect has tried either layout |
| 33 | "Super built-up" removed from the B1 area statement; "portal-ready" not used; DWG not claimed | F-127, F-140, F-034 | The portal's file rules are unknown; the DWG route is undecided |
| 34 | Costs stated once, both designs side by side, one exchange rate, all as estimates | F-166, corrected on verification | Arithmetic checked; nothing measured |
| 35 | Rule wording: "status (Verified, Community, Confirmed, Unverified)" became source, adoption status and assurance A0–A3 on every value; two layers | F-133 | Blueprint rules section |
| 36 | The "90.2% better" figure and other unchecked research figures dropped or marked not re-read | F-013 | Not re-checked by the review |

**Decisions and plan sections changed.** The one table of changed decisions is held in the blueprint. Nothing in this report changes a decision of the original plan by itself. Those it touches wait for the owner: D-006 and D-061 (office accounts and share links, O-12); D-003 and D-102's "No solver" (the layout solver, O-13); D-040 (stands until the field study, O-8).
