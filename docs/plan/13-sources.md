---
id: PLAN-13
title: "Sources"
type: plan
section: 13
status: approved
owner: Prakash
updated: 2026-12-06
summary: "Every source opened for the plan and what it supports"
read_when: "Checking where a fact in the plan came from"
source: "Arcazar BIM Studio - Core Development Plan.html, section 13"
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

