---
id: PLAN-13
title: "Sources"
type: plan
section: 13
status: approved
owner: Prakash
updated: 2027-01-02
summary: "Every source opened for the plan and what it supports; the points not yet verified (U-01 to U-42) and the matters not yet reconciled, each with what would settle it"
read_when: "Checking where a fact in the plan came from, or whether a fact the plan rests on has been verified"
source: "Arcazar BIM Studio - Core Development Plan.html, section 13; revised 2026-12-12 to the adopted plan (D-103); amended 2026-12-23 (D-179) and 2027-01-02 (D-213 to D-219)"
editable_by_agent: false
---
# 13 Sources

Pages opened on 5 and 6 December 2026, and what each supports.

### Source list: 35 sources and what each supports

| Source | Supports |
| --- | --- |
| [Forma repository](https://github.com/wrong-nebula/forma), read in full | Licence history, code size, kernel design |
| [Google Maps Platform, questions on Photorealistic 3D Tiles](https://mapsplatform.google.com/resources/blog/commonly-asked-questions-about-our-recently-launched-photorealistic-3d-tiles/), August 2023 | Not survey-grade, no recording of measurements, no offline use or geodata extraction |
| [Overture Maps, attribution and licensing](https://docs.overturemaps.org/attribution) | Buildings and transportation themes under the Open Database License |
| [three-gpu-pathtracer](https://github.com/gkjohnson/three-gpu-pathtracer) | MIT licence, requires WebGPU |
| [Meshy, ThreeRT: real-time path tracing for three.js](https://www.meshy.ai/blog/threert-real-time-path-tracing-threejs), 20 November 2026 | Measured colour error against an offline reference: about 3 for path tracing, about 10 for Three.js with screen-space effects, on one scene and one laptop. Below about 2.3 is hard to see. |
| [Utsubo, photorealistic 3D for the web](https://www.utsubo.com/blog/photorealistic-3d-web-product-visualization-guide), 2026 | A real-time frame has about 16 ms against seconds or minutes for a studio frame. Live bounced light is out of reach on mid-range phones. |
| [Chaos, V-Ray Application SDK](https://www.chaos.com/vray/application-sdk) | A kit for building V-Ray into other software, with Python, C#, JavaScript and C++ interfaces. Licence terms through sales. |
| [Vagon, pixel streaming against WebGL and WebGPU](https://vagon.io/blog/pixel-streaming-vs-webgl-vs-webgpu-the-best-solution-for-unreal-engine-web-deployment) | Streaming a game engine needs graphics servers, bandwidth and low delay, and its hosting cost rises with traffic. No figures given. |
| [Blender, Cycles released with a permissive licence](https://code.blender.org/?p=913) | Cycles under Apache 2.0, may be linked with commercial software, Blender stays GPL |
| [Render a House, Twinmotion pricing](https://www.renderahouse.com/blog/twinmotion-pricing), September 2026 | Twinmotion free tier and seat price. A third-party page citing Epic. |
| [MCPBundles, which AI tools support MCP](https://www.mcpbundles.com/blog/state-of-mcp-clients), May 2026 | Claude, ChatGPT and Gemini command-line support for outside tool servers |
| [ContextBolt, AI tools with MCP support](https://contextbolt.com/blog/ai-tools-mcp-support/), updated November 2026 | The same, as a second source. Neither covers Grok. |
| [Anthropic, donating Agent Skills to the Agentic AI Foundation](https://www.anthropic.com/news/donating-agent-skills-to-the-agentic-ai-foundation), October 2026 | Agent Skills as an open format supported by other assistants |
| [web.dev, WebGPU in major browsers](https://web.dev/blog/webgpu-supported-major-browsers), November 2025 | WebGPU availability by browser |
| [Tauri 2.0 stable release](https://v2.tauri.app/blog/tauri-20/) | iOS and Android support, and its stated limits |
| [NBS, common data environments](https://www.thenbs.com/knowledge/common-data-environments) | The four ISO 19650 states |
| [News24, Uttar Pradesh building bylaws 2025](https://news24online.com/india/uttar-pradeshs-new-building-bylaws-2025-easier-approvals-faster-construction-flexible-zoning-know-all-about-key-changes/676857/) | FAR varies with road width and height follows FAR |
| Library repositories, each linked from the library register | The licence of each library, what it does, and who uses it. Read on 6 December 2026. |
| [Speckle, viewer overview](https://docs.speckle.systems/developers/viewer/overview.md) | The Speckle BIM viewer is developed on top of Three.js |
| [Autodesk Platform Services, viewer change history](https://aps.autodesk.com/en/docs/viewer/v7/change_history) | Autodesk's web viewer refers to its Three.js renderer throughout |
| [Autodesk, Revit categories](https://help.autodesk.com/cloudhelp/2026/ENU/Inventor-Help/files/REVIT-CATEGORIES-IN-INVENTOR.htm) | Element category names used for sublayers, such as cable trays, conduits, lighting fixtures, duct fittings and plumbing fixtures |
| [Autodesk, Revit system classifications](https://help.autodesk.com/cloudhelp/2026/ENU/Revit-API-MainReference/files/html/43ec0d75-d6bb-2d08-a920-9715e83040e7.htm) | Supply and return air, hydronic supply and return, domestic hot and cold water, sanitary, vent, wet and dry fire protection, power, data, telephone, security, fire alarm, nurse call, controls |
| [Autodesk, AutoCAD MEP layer standards](https://help.autodesk.com/cloudhelp/2025/ENU/AutoCAD-MEP/files/GUID-5B6BCE5E-FE2B-4241-B4CD-8E131E4E0AEF.htm) | Two shipped layer standards, one based on AIA and one on BS 1192, and the example layer M-Duct-Std |
| [Figma, our approach to designing UI3](https://www.figma.com/blog/our-approach-to-designing-ui3/) | Floating panels cramped the canvas and slowed people down, so the full release returned to fixed, resizable panels and kept floating ones for the minimised view. Toolbar floats at the bottom. |
| [Onshape, mastering gestures on mobile](https://www.onshape.com/en/resource-center/tech-tips/tech-tip-mastering-gestures-mobile) | Touch and hold for a precision picker, two-finger tap for the context menu, double-tap to clear the selection |
| [UI UX Pro Max skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) | An MIT-licensed design skill for AI coding tools including Claude Code, with searchable styles, palettes, font pairings and interface guidelines |
| Python library pages: [openpyxl](https://openpyxl.readthedocs.io/), [python-docx](https://libraries.io/pypi/python-docx), [ReportLab](https://packages.gentoo.org/package/dev-python/reportlab), [pypdf](https://pypdf.readthedocs.io/en/6.18.0/_sources/meta/faq.md.txt), [PyO3](https://licenses.dev/cargo/pyo3/0.21.2) | The licence of each: MIT, MIT, BSD, BSD 3-Clause, and MIT or Apache 2.0 |
| [GeoLibre repository](https://github.com/opengeos/GeoLibre) and its [getting started guide](https://github.com/opengeos/geolibre/blob/main/docs/getting-started.md) | An MIT-licensed GIS application built on MapLibre, DuckDB and deck.gl. Embedding is by a framed copy of the whole application. |
| [OpenFreeMap](https://openfreemap.org) | Free map tiles from OpenStreetMap data, no key, commercial use allowed, MIT-licensed and self-hostable |
| [Protomaps, frequently asked questions](https://protomaps.com/faq) | A single tile file served from our own storage, with no usage fees beyond storage and traffic |
| Your two screen recordings | The Autodesk Forma project set-up, proposal layout, analysis and Split Zone workflows |
| [Claude Code, platforms and integrations](https://code.claude.com/docs/en/platforms) | The same engine in the terminal, desktop app, editors, web and mobile, and what each is best for |
| [Claude Code, desktop application](https://code.claude.com/docs/en/desktop) | Local folders, app preview, parallel sessions, and differences from the terminal |
| [Claude Code, how Claude remembers your project](https://code.claude.com/docs/en/memory) | Project instruction files, the 200-line target, imports and path-scoped rules |
| [Claude Code, best practices](https://code.claude.com/docs/en/best-practices) | Specifications in files, a check for Claude to run, fresh sessions, review against the specification |

> Stated from general professional knowledge and not looked up: the element families and their components, the IS 1200 opening rules used in the worked example, the level-of-development definitions, the RIBA, AIA and Council of Architecture stage names, the names of paid render tools, OpenStreetMap and MapLibre licensing, the Three.js licence, the licences of asset collections, DWG conversion options, Blender's ability to render on a server without a screen, WebAssembly memory and threading limits in browsers, Rust build times, the usual pan, pinch and orbit gestures, and the 44 pixel touch target guidance. The grouping of the layer tree is my own arrangement. Time estimates, render-time estimates, size and speed targets, and the verdicts on what each part starts with are my engineering judgement. Each needs checking against its primary source, or measuring, before it becomes product content.

## 13.1 Points not yet verified

Added 2026-12-12 with the adopted plan (D-103). No unverified point carries a decision alone. Where a part of the plan rests partly on one, that part says so and cites its number. Each row says what would settle it; when one is settled, the row records how.

| # | Unverified point | What would settle it |
| --- | --- | --- |
| U-01 | BRIXX's work with state governments and any bye-law checking | Tagbin's product page and the YourStory article in a browser; a trial on one UP plot |
| U-02 | Whether Motif's and Qonic's agent features work as described | A one-hour hands-on trial of each |
| U-03 | File format and layer rules of the UP development-authority portal | The portal's drawing manual and one test upload by a licensed person |
| U-04 | Content of the UPSIDA Smart DCR scrutiny manual (search extract only) | Download and read it |
| U-05 | Which edition of the national code applies in UP: NBC 2016, which the bye-laws cite and which was withdrawn on 30 April 2026, or NBCS 2026 (SP 7:2026), which replaced it. No order of UP was found that says so (D-215); the Gazette date of the bye-laws | UP Housing Department notifications; a practising licensed person |
| U-06 | `manifold-rust` giving identical results native and on WebAssembly under the core's maths rules; its coverage of Manifold 4.0 | The B3 trial (D-109): a two-day comparison of fingerprints |
| U-07 | The 49.1% "rewritten" share of all production code (not reproduced; the share used by the plan is 61% of the Rust core's source lines, 11,899 of 19,539, D-112) | Re-run the mapping with the mapping shown |
| U-08 | The domain review's full expressiveness test and the count of 14 rule functions | Re-run it against `docs/core-build-plan/15-architecture.md` section 9 |
| U-09 | DPDP rule numbers and dates at the Gazette; any date moved in 2026 | Read the Gazette notification |
| U-10 | CERT-In Directions' status in December 2026 | cert-in.org.in |
| U-11 | Copyright position on quoting gazetted bye-laws, and on clause numbers plus short quotations of BIS text | A lawyer; BIS's reproduction terms |
| U-12 | DBOS custom serialisation for Python step outputs | Read the reference section; write the pickle-refused test |
| U-13 | The PyO3 0.30.1 name for releasing the GIL (Python's lock; released around core calls from B0.13, D-112) | PyO3 documentation or the compiler |
| U-14 | Live model prices on the day, the image-model price, the exchange rate (₹93 to the US dollar is to be re-checked against the RBI reference rate) | Vendor price pages; RBI reference rate |
| U-15 | The Cognition "Don't Build Multi-Agents" quotation | Read the article |
| U-16 | Real usage: stage runs per architect per month; tokens per stage | Measure the first built stage and the first three trial users |
| U-17 | Whether a Cloud SQL failover changes the PostgreSQL timeline | Vendor documentation or a failover test |
| U-18 | WebAuthn limits (no display of signed content) | The WebAuthn specification; a short prototype |
| U-19 | What the DBOS licence requires of production use ("connect to DBOS Conductor"), and the terms and price of Conductor and the Enterprise Extensions | Read the licence and the vendor's terms at source. **Answered 2026-12-24 (B0.16):** the library is MIT and free for production; Conductor needs a paid key there. Prices were not read |
| U-20 | DBOS on the owner's Windows machine | **Settled 2026-12-22 (D-166):** the trial was run; DBOS recovers from every kill, and is not taken for other reasons |
| U-21 | How consultants serving small UP practices send information (IFC, DWG, PDF) | The field study |
| U-22 | Whether architects draw their own electrical and plumbing layouts on small jobs; other practice claims marked as the domain reviewer's knowledge (the contractor prepares the BBS; the share of load-bearing masonry; detail scales) | The field study; two contractors and two engineers |
| U-23 | Hardware, screen sizes and authenticators in small UP offices; how common shared logins are | Measure five real office machines; ask in the field study |
| U-24 | What small Indian practices need first; what they would pay, only if the service is ever sold (D-213) | The field study |
| U-25 | Indian prices of Revit, AutoCAD LT and Snaptrude; ArchitectAI's and BRIXX's capability | Reseller quotes; hands-on tests |
| U-26 | Limitation period and liability position for a drawing an agent produced; whether a sole practitioner is a "consumer"; any Council of Architecture position on AI | A lawyer; the Council |
| U-27 | GST and card-mandate rules for subscriptions, only if hosting is ordered (B1.20) | An accountant |
| U-28 | Which UP authorities have adopted the 2025 bye-laws and the industrial regulations of 12 October 2026, and from when. Research on 2 January 2027 found no development authority with a value of its own (D-215). The orders of 2025 and 2026 that amend the bye-laws, that of 21 November 2025 among them, were read page by page on 2026-12-22 and are in the sheets (D-162) | Board resolutions and notifications |
| U-29 | Current editions of IS 13920, IS 1893, IS 875, IS 2502 and SP 34; the hook-length figure in the worked example; the current schedule of rates | BIS and CPWD sources |
| U-30 | Council of Architecture conditions of engagement: current official text and fee stages | The Council's document |
| U-31 | Energy code adoption in UP | State notifications |
| U-32 | Licences of pg_textsearch, SeaweedFS, RustFS, and of libraries named from general knowledge (salsa, Loro, Yjs and others) | Read each licence before any use; `docs/libraries.md` is the gate. **Partly answered 2026-12-24 (B0.16):** pg_textsearch, pgvector (PostgreSQL Licence) and salsa (MIT or Apache-2.0) read. SeaweedFS, RustFS, Loro and Yjs stay unread |
| U-33 | Betterleaks as the successor to gitleaks; krilla and harfrust as PDF and shaping candidates (the core already writes PDF with pdf-writer, ttf-parser and subsetter, whose licences were read, D-159) | Read each project's own pages and licence. **Partly answered 2026-12-24 (B0.16):** krilla (MIT or Apache-2.0) and harfrust (MIT) read; Betterleaks not |
| U-34 | Whether rulesets and the listed protections are available on the free plan for public repositories | **Settled 2026-12-12 (D-113):** the ruleset and protections are on; two scanning options need a paid plan |
| U-35 | Whether the credentials recorded under D-086 are still valid or in history | **Settled:** the passwords were changed (D-086); secret scanning and push protection are on (D-113) |
| U-36 | Whether Chrome's removal of software WebGL is complete on Windows; current WebGPU coverage | Chrome Platform Status; a test machine |
| U-37 | Performance claims: 1,000 options scored in 300 s; merge in 300 s; clash run in 600 s; the 16 ms edit budget | Measurement in the trials (B0.7, B0.16 and later) |
| U-38 | Calendar estimates and the owner's available hours | Re-plan from measured speed at each phase end |
| U-39 | Snaptrude facts not checked: the "2,000 designers" figure, what a DWG export contains, how version history works, whether `mcp.snaptrude.com` is official, any recent Indian customer | A hands-on hour on the free plan; primary pages |
| U-40 | "Not found by search" claims rest on the exact words searched; a different wording could have escaped | Re-search when each item is restored |
| U-41 | Hosting only (B1.20): cost of the small footprint (about ₹25,000 a month) and of the larger one (₹0.85–3 lakh a month). Both are estimates, not measured | Provider calculators with the Mumbai region selected |
| U-42 | Hosting only (B1.20): whether Google Identity Platform keeps identity data in India | Provider documentation |

### 13.1.1 The earlier unverified list, UV-1 to UV-28

An earlier list of unverified points, kept with its state as of 2026-12-12. Open items are settled as their phase arrives.

| # | Item | State | Note |
| --- | --- | --- | --- |
| UV-1 | Pydantic AI licence and its DBOS integration | **Closed** | MIT; `DBOSDurability` is the integration; the deprecated `DBOSAgent` is not used. Confirmed at the vendor's documents. Not used by the product (D-166) |
| UV-2 | DBOS Transact Python: licence, versioning, queue limits, custom serialiser | **Closed: tried on 2026-12-22 and not taken (D-166).** U-12 and U-19 matter only if DBOS comes back | Version pinning and own-executor recovery confirmed |
| UV-3 | MCP Python SDK licence; Tasks extension status | **Closed for the licence** (MIT, read; `mcp` is in use since B0.7, D-170). Tasks extension: open, not urgent | The tool server is reached from this computer only |
| UV-4 | `pg_textsearch` licence, readiness, availability on managed services | **Closed for availability.** Licence read 2026-12-24: PostgreSQL Licence | Available on Cloud SQL from PostgreSQL 17 (vendor documentation). `tsvector` stays the default. The database is PostgreSQL 18 |
| UV-5 | Cedar crate licence and stability | Closed as moot | Cedar is dropped from the plan |
| UV-6 | A text shaper for Indic scripts | Open | Candidates harfrust and krilla: licences read and allowed (2026-12-24). Devanagari on sheets comes in B2.7, tested in PDF and in DXF text |
| UV-7 | Langfuse core licence | Closed as moot | No self-hosted telemetry stack |
| UV-8 | Local object storage server licence | **Closed** | MinIO archived 12 February 2026; Garage is AGPL-3.0 and forbidden. The file system on the person's computer; Cloud Storage only if the service is hosted |
| UV-9 | OWASP agentic list, exact titles | **Closed** | The published titles ASI01 to ASI10 are used (`docs/core-build-plan/15-architecture.md` section 19) |
| UV-10 | UP portal layer and colour manual | Open; carried as U-03 and U-04 | The portal trial at B2 entry settles it |
| UV-11 | UP 2025 bye-law clause numbers for every packed value; the 21 November 2025 amendment | **Closed for the text:** every value of the 55 sheets carries its clause, and the amendments are read (D-147, D-162). The values are defaults, read by Claude against the official text (D-215) | — |
| UV-12 | NBCS 2026 clause mapping for NBC-cited minimums | Open, reworded | Every citation names its edition, and both values are shown where the editions differ (D-215) |
| UV-13 | DPDP Rules dates; breach-report details | Open; carried as U-09 | Main duties from about 13 May 2027 (from law-firm summaries; Gazette to be read) |
| UV-14 | OR-Tools CP-SAT binaries' licences | **Closed 2026-12-24 (B0.16)** | The ready-built package holds parts under EPL-2.0, which our policy does not list, and loads them for CP-SAT too. A build without them is a documented choice (`docs/libraries.md`) |
| UV-15 | Cost targets and service-level numbers | Open; carried as U-16, U-41 | Hosting only; no service level is promised |
| UV-16 | Snaptrude agent facts | Closed in the Snaptrude report | One chat agent documented (release 3.56.0, 29 October 2026); about 100 parallel copies claimed (8 December 2026); 14 agents, 13 named |
| UV-17 | MPL web-ifc isolation satisfies the licence rule | Open | B3 |
| UV-18 | LangGraph resume behaviour | **Closed.** LangGraph is removed (D-103); our own queue runs the agents (D-166) | — |
| UV-19 | UP Fire and Emergency Services Act 2022 and Rules 2024: the adopting clause | Open | Sets the severity of fire rules |
| UV-20 | A CEL implementation in Rust with an allowed licence, or our own | **Closed: our own small rule language, built in B0.6 (D-147 item 6)** | — |
| UV-21 | Tantivy licence and fit | Closed as moot | Full-text search in PostgreSQL first |
| UV-22 | `im` / `rpds` persistent collections (MPL-2.0) | Open | Branch overlays, B0.14 |
| UV-23 | IS 2502, SP 34, IS 456 current editions | Open; carried as U-29, with IS 13920, IS 1893 and IS 875 added | The BBS draft group |
| UV-24 | Temporal's LangGraph integration | **Closed.** Our own queue is in use and DBOS is the way back (D-166); Temporal only if DBOS is then outgrown | — |
| UV-25 | Synchronous-standby commit latency | Closed as moot for the first form | Hosting only |
| UV-26 | Manifold licence and determinism with libm | **Replaced by U-06** | The C++ library is not linked into the core; `manifold-rust` is to be tried in B3. |
| UV-27 | IS 1200 parts and amendments per trade | Open | B2.12 |
| UV-28 | BIMForum LOD 2025 licence limits | Open, narrowed | The per-deliverable checklists are Arcazar's own; LOD numbers are for display only |

## 13.2 Matters not yet reconciled

Known open risks of the adopted plan, not hidden ones. Each says what would settle it.

| # | Matter | State | What would settle it |
| --- | --- | --- | --- |
| 1 | **Field evidence.** Several accepted changes rest on practice claims no one has checked with practitioners (U-21 to U-24) | Accepted as proposals. The order of later releases and of the consultant import paths could change | The field study with five practising architects |
| 2 | **The portal.** The scope of the sanction set (B2, first part) cannot be fixed until the portal is tried | If the portal needs a prepared DWG that no permitted library can write, the sanction set changes shape | The portal trial at B2 entry (U-03, U-04) |
| 3 | **The geometry fallback.** `manifold-rust` is a candidate only (D-109) | If its trial fails, the four fallback cases (non-convex roofs, wall-to-roof trims, openings in curved or sloped walls, skewed junctions) need hand-written special cases or a server-side route | The B3 trial (U-06) |
| 4 | **The DBOS licence.** What it requires of production use is unread at source (U-19) | DBOS is not used (D-166); the question matters only if it comes back | Reading the licence and terms at source before any use |
| 5 | **Costs.** No figure is measured; the cost estimates were merged from two models and not validated | All cost figures in the plan are estimates | The first built agent stage, measured with a real model |
| 6 | **Counts of the code.** Production code was counted as 37,181 lines by one count and about 39,500 by another | Stated as "about 37,000 to 40,000". The rewrite share used by the plan is 61% of the Rust core's source lines (11,899 of 19,539, D-112) | A count with the method shown, when a figure is next needed |
| 7 | **Work packages of B2 to B6.** They are provisional, named so that every improvement has a destination | Provisional until each phase is planned | `/phase-plan` at the start of each phase (`docs/core-build-plan/12-phases-and-packages.md`) |
| 8 | **Timing.** No date is promised (U-38) | Open | Re-planning from measured speed at each phase end (D-013, D-039) |
| 9 | **Where B0.15 sits.** | **Settled (D-166 item 3, D-172):** after B0.7 and B0.23. The agent task that needs its parser waits for it | — |
| 10 | **Where the old pipeline register lives.** Stale marking and the generator register in `core.graph`; the stage template and its `advance()` step in `agents.runtime` | A proposal | Checking it against `docs/core-build-plan/14-modules.md` when the B1 pipeline packages are specified |
| 11 | **The change to `web.state` with B0.14.** The browser's core worker already exists and is changed, not rebuilt; the fault is the whole-model re-read on every change (D-112) | **Settled:** B0.14 is built and closed (D-141 to D-143) | — |
| 12 | **Gate modes and `server.approvals`.** The module map had `server.approvals` in B2; the adopted plan uses it from B0.13 and places gate modes with B1.11 | Recorded in `docs/core-build-plan/14-modules.md` | The module's contract card, approved with the specification that first builds it |
| 13 | **Checks of specification B0.7 that no longer apply to agent form 1** (for example those on the tool server for outside assistants, moved to B1 by D-108) | Never dropped silently | **Settled (D-166 item 10):** the record lists how each check reads now. The tool server is back in B0.7 (D-148) |
| 14 | **The cap on packages waiting for the owner's try-out** ("at most two") | **Settled (D-121 item 2):** no cap | — |

## 13.3 Sources of the adopted plan

The adopted plan (D-103) states, beside every outside fact, how it is known. These labels are used throughout `docs/core-build-plan/`:

| Label | Meaning |
| --- | --- |
| **Proven** | A test passes, and the test is cited |
| **Measured** | A command or a count, cited with its date |
| **Vendor claim** | Read in the vendor's own documents or pages, on the date given |
| **Trade press** | Reported by a trade publication or a press interview, not confirmed at the source |
| **Inferred** | Worked out from other facts; the reasoning is shown |
| **Proposal** | A design choice not yet tried |
| **Unverified** | Not checked; carries its number from §13.1 |

Main sources read on 12 December 2026 for the agent, technology and interface parts of the plan:

| Source | Label | Supports |
| --- | --- | --- |
| DBOS Transact documentation and licence page | Vendor claim | Durable workflows in PostgreSQL, version pinning, recovery by executor, custom serialiser; licence MIT, with production terms still to read (U-19) |
| Pydantic AI documentation, its DBOS and Temporal integrations | Vendor claim | Pydantic AI under MIT; the DBOS integration considered for agent form 1 and not taken (D-166); Temporal as the upgrade path |
| The `manifold-rust` registry page | Measured on its page | Apache-2.0; version 0.19.8 on 9 December 2026; one maintainer |
| Anthropic Engineering, 25 March 2026, and its August 2026 announcement | Vendor claim | 93% (then 97%) of permission prompts accepted in coding tools; used only as an analogy for approval fatigue |
| Trade press on Qonic's tool server for outside AI clients (5 November 2026) and Revit 2027 | Trade press | An open tool server is expected in this market, not an advantage |
| Vendor price pages for AI models and image models, with ₹93 to the US dollar | Vendor claim | The cost estimates of `docs/core-build-plan/08-agents-context-and-audit.md` §8.12; to be re-checked on the day (U-14) |
| The repository and its host's settings, read through the host's command-line tool | Measured, 12 December 2026 | Code sizes, the state of work packages, the protections on the main branch (D-113) |

Sources on Snaptrude and the wider market are listed in `docs/core-build-plan/18-market-and-competition.md`.
