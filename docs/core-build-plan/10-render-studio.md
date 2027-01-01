---
id: PLAN-10
title: "Render studio"
type: plan
section: 10
status: approved
owner: Prakash
updated: 2027-01-02
summary: "Renders from image models guided by the live 3D view (D-047), render controls, walkthroughs and the reasons for the route"
read_when: "Building the AI impression (B1.17, optional), the render studio (B3) or high-resolution output and film (B5)"
source: "Arcazar BIM Studio - Core Development Plan.html, section 10; revised 2026-12-12 to the adopted plan (D-103); amended 2027-01-02 (D-213)"
editable_by_agent: false
---
# 10 Render studio

> **Changed by D-047 (2026-12-10); body rewritten to it on 2026-12-12 (D-103).** The render engine is an image model, reached through our own `ImageModel` interface in the model gateway. The live Three.js view draws the camera view and gives the model guides: a depth image, edges and a material map. The model renders over them, so the building stays as designed. New and better models (Google's Gemini image models, OpenAI's image models and later ones) are added without changing anything else. Each render records the model, the guides and the prompt. An AI render is always labelled a visualisation. Sun and shadow studies stay computed by the live view, because they are evidence. The browser path tracer and Blender Cycles on cloud graphics servers are no longer built; they are kept in the backlog in case customers ever need physically exact light (§10.4.1).

Cameras, light, materials and movement are set once in a render scene. The live view draws it while designing, and gives an image model the guides it renders over for stills, boards and films. The architecture of this part is in `docs/core-build-plan/15-architecture.md` section 14.

## 10.1 One scene, the live view and image models

One render scene, stored in the project, feeds everything. The route has two parts: the **live view**, which is exact, and **image models guided by the live view**, which are persuasive but not exact.

1. **Model**: Every component already carries a material with an appearance
2. **Render scene**: Cameras, sun and sky, lights, environment, entourage, camera paths. Stored in the project.
3. **Live view**: Three.js draws the view, and makes the guides (depth, edges, material map)
4. **Output**: The live view itself (model views, sun studies, draft video), or an image-model render over the guides (impressions, renders, film frames)

### Two kinds of image

| Kind | Made by | Truthfulness | Where it may appear |
| --- | --- | --- | --- |
| **Model views** | The live view, from the model (view templates, materials, computed sun) | Geometry is exact | Anywhere, including sheets as vector linework or as labelled 3D views |
| **AI impressions and renders** | Image models, through our own `ImageModel` interface | Not exact. Labelled "visualisation, not a design document" | Boards and presentations only. **Never on issued sheets**: the sheet composer refuses them |

### What arrives when

| Item | Phase | Note |
| --- | --- | --- |
| AI impression from a plain view | B1.17, optional (D-213) | Part of the boards for a client, built only if the owner orders them. Always labelled an impression. Several styles at once for boards; text edits of an image, labelled |
| Live view with cameras, sun, materials and walkthrough paths; renders from image models guided by the live view | B3 | WebGL2 first; WebGPU only at a measured need (`docs/core-build-plan/11-technology.md` §11.7) |
| Draft video | B3 | Recorded frame by frame from the live view |
| Hand-off to other render tools: glTF, USD or IFC with materials, to Twinmotion, Unreal Engine, D5, Lumion, Enscape or V-Ray | B3 | Optional, for studios that keep their own tools |
| High-resolution stills, series and walkthrough films | B5 | Each job states its cost before it starts |

Boards are report surfaces (`web.reports`), exported as vector PDF. Sharing a board by link waits for share links in B5.11 (D-110).

## 10.2 What you control

| Control | What it offers |
| --- | --- |
| **Camera** | Saved views. Lens or field of view, eye height, aspect ratio, exposure, depth of field. Two-point perspective, so vertical lines stay vertical. Rendered plans, sections and elevations from the same controls. |
| **Time of day** | The sun's position is computed from the project location, the date and the hour. Drag a dial from dawn to dusk and the shadows follow. |
| **Season and weather** | Render settings for the season and the weather, passed to the image model as template fields (B3). |
| **Sky and environment** | A physical sky, or a photographed sky from the library: clear, overcast, sunset, night. Ground, horizon and the context model of neighbouring buildings and terrain. |
| **Artificial light** | The light fittings in the electrical layer are real lights, with colour and strength. Evening and interior scenes use them directly. |
| **Materials** | Every component's appearance: colour, texture, roughness, metal, relief, transparency. Edit it in the library or override it on one surface. One definition serves the live view and the material guide. |
| **Guide strength** | How closely the image model must follow the depth and edge guides: stronger keeps the building exact in outline, weaker gives the model more freedom (B3). |
| **Prompt** | Prompts are templates filled from fields (style, time of day, people, materials). "Suggest a prompt" writes one from the model's own data (B3). No free text from uploaded or outside content reaches an image vendor. |
| **Entourage** | People, trees, vehicles and furniture from the asset library, placed by hand or scattered by the agent. |
| **Output** | Stills up to print size, 360 panoramas, video, a transparent background for presentation boards. Draft or high-resolution quality. |
| **Queue** | Renders run as jobs on the server. Close the browser and come back. Renders run on the person's own AI key. Each job shows its cost before it starts, and is checked against the spending caps; reaching a cap pauses the job with a card and never kills it. |
| **Ask** | "A dusk view from the gate, warm interior lights, three people in the foreground." The agent sets the scene, and you adjust it. |

Each image vendor's terms, data retention and price are recorded per vendor before it is used.

## 10.3 Walkthroughs and animation

1. **Set a path**: Draw it on the plan, or move through the model and drop key views
2. **Tune it**: Eye height, speed, pauses, where the camera looks, smooth curves between key views
3. **Preview**: Plays at once in the live view
4. **Draft video**: Recorded frame by frame from the live view. Minutes. (B3)
5. **Film**: High-resolution frames rendered over the live view's guides, then joined into a video. Any AI video is labelled a visualisation. Its cost is stated before it starts. (B5)

- **Other animations**: A sun study across a day or a year, computed by the live view. A turntable around the building. The construction sequence from the 4D programme, level by level.
- **Keeping it affordable**: Preview and draft are free and run first. Paid jobs state their cost before starting. Stills come before film in the build, because they carry most of the value for the least cost. Image-model prices are checked on the day (`docs/core-build-plan/13-sources.md` §13.1, U-14).

## 10.4 Why this route

An image model guided by the live view gives a persuasive picture in seconds, at a cost per image, without graphics servers of our own. The guides keep the building as designed. The live view stays on the user's device and costs nothing to run, and it carries everything that must be exact: model views, sun studies and draft walkthroughs. New and better image models can be added behind our own interface as they appear (D-047).

### Routes considered, with the verdict on each

| Route considered | Verdict | Reason |
| --- | --- | --- |
| **Image models guided by the live view** | **Chosen (D-047)** | Fast, persuasive and cheap to run; the depth, edge and material guides keep the building as designed; models can be swapped behind our own interface. Never exact, so always labelled and kept off issued sheets. |
| **Three.js for everything** | Not enough alone | Right for the live view. One published comparison measured the colour error against an offline reference at about 10 for Three.js with screen-space effects and about 3 for path tracing, where anything under about 2.3 is hard for most people to see. One scene on one laptop, so indicative only. |
| **Path tracing in the browser only** | Backlog | Needs a capable desktop graphics card, limits scene size and cannot serve phones. Too slow for film. |
| **Cloud path tracing with Cycles** | Backlog (it was the chosen studio route before D-047) | A mature production renderer. Cycles is under the Apache 2.0 licence. Blender is GPL but would run on our server as a separate program and never be shipped to users; a lawyer would confirm this before any use. |
| **A licensed engine such as V-Ray** | Later, if customers ask | Chaos sells an application kit for building V-Ray into other software, with Python, C#, JavaScript and C++ interfaces. Terms come through their sales team. It adds a licence cost and a dependency. |
| **Unreal Engine streamed to the browser** | Later, as a premium option | Real-time photoreal presentation, but it needs a graphics server for each person watching, good bandwidth and low delay, so cost rises with every viewer. |
| **Writing our own renderer** | Ruled out | Years of work for no advantage over engines that already exist. |

The render scene is described in engine-neutral terms, so the engine behind a render can be changed or joined by another without touching the rest of the application.

> **The two things that decide render quality** are materials and light, not the engine alone. Materials are covered because every component already has one. Light is covered by the sun from the project location, photographed skies and the real fittings in the electrical layer. The remaining risk is that the image model drifts from the design; the guides and the guide strength control it, and a fixed set of test scenes is rendered after every change of model.

### 10.4.1 The earlier three-engine route, kept as a record

Before D-047 the plan used three engines for three jobs, all fed from one render scene, with studio images from a path tracer on graphics servers. A real-time frame has about 16 milliseconds; a studio frame takes seconds to minutes because it follows light as it bounces around the scene. Engines 2 and 3 are in the backlog, in case customers ever need physically exact light.

| Engine | Quality | Speed | Runs on | Cost to the user | Used for | Built in |
| --- | --- | --- | --- | --- | --- | --- |
| **1. Live view** Three.js on WebGPU, WebGL as fallback | Good real-time: physically based materials, sun and sky, soft shadows, ambient shading, approximate reflections | Instant, 30 to 60 frames a second | The user's device | None | Designing, moving through the model, client share links, draft walkthrough video | B3 |
| **2. Preview** Path tracing in the browser | Physically correct light. Starts grainy and clears over seconds to minutes. | Seconds to minutes a still | The user's desktop graphics card. Not phones. | None | Checking the light and materials of a view before spending on a final | B3 |
| **3. Studio** Blender Cycles on cloud graphics servers | Studio quality: full bounced light, true glass and reflections, soft shadows, depth of field, noise removed | Minutes a still. A film is split across many servers. | Our servers, from any device including a phone | Render credits | Final stills, 360 panoramas, walkthrough films, sun studies | B5 |

Under D-047 the live view stays (WebGL2 first, WebGPU at a measured need) and share links move to B5.11 (D-110); engines 2 and 3 are not built.

- **What a studio film would cost on that route**: One minute at 30 frames a second is 1,800 frames. At 20 to 60 seconds a frame on one graphics server, that is 10 to 30 hours of server time, shared across servers to finish within about an hour. An estimate, never measured.
