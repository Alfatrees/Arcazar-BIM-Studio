---
id: PLAN-10
title: "Render studio"
type: plan
section: 10
status: approved
owner: Prakash
updated: 2026-12-10
summary: "Renders from image models guided by the live 3D view (D-047), render controls, walkthroughs and the reasons for the route"
read_when: "Building the render studio (B3) or cloud rendering (B5)"
source: "Arcazar BIM Studio - Core Development Plan.html, section 10"
editable_by_agent: false
---
# 10 Render studio

> **Changed by D-047 (2026-12-10).** The render engine is an image model, reached through our own `ImageModel` interface in the model gateway. The live Three.js view draws the camera view and gives the model guides: a depth image, edges and a material map. The model renders over them, so the building stays as designed. New and better models (Google's Gemini image models, OpenAI's image models and later ones) are added without changing anything else. Each render records the model, the guides and the prompt. An AI render is always labelled a visualisation. Sun and shadow studies stay computed by the live view, because they are evidence. The browser path tracer (engine 2) and Blender Cycles on cloud graphics servers (engine 3) below are no longer built. They are kept in the backlog in case customers ever need physically exact light. The text below is kept as the record of the earlier route.

Cameras, light, materials and movement are set once in a render scene. Three engines draw it: a live view while designing, a quick preview on your own graphics card, and a cloud studio engine for final stills and walkthrough films.

## 10.1 Three engines, one scene

Three.js alone will not reach studio quality, and nothing that draws in real time on the viewer's own device will. A real-time frame has about 16 milliseconds. A studio frame takes seconds to minutes because it follows light as it bounces around the scene. So the plan uses three engines for three jobs, all fed from one render scene, and the studio images come from a path tracer running on graphics servers.

1. **Model**: Every component already carries a material with an appearance
2. **Render scene**: Cameras, sun and sky, lights, environment, entourage, camera paths. Stored in the project.
3. **Engine**: Live, preview or studio. The same scene goes to each.
4. **Output**: Still, 360 panorama, walkthrough film, sun study

| Engine | Quality | Speed | Runs on | Cost to the user | Used for | Built in |
| --- | --- | --- | --- | --- | --- | --- |
| **1. Live view** Three.js on WebGPU, WebGL as fallback | Good real-time: physically based materials, sun and sky, soft shadows, ambient shading, approximate reflections | Instant, 30 to 60 frames a second | The user's device | None | Designing, moving through the model, client share links, draft walkthrough video | B3 |
| **2. Preview** Path tracing in the browser | Physically correct light. Starts grainy and clears over seconds to minutes. | Seconds to minutes a still | The user's desktop graphics card. Not phones. | None | Checking the light and materials of a view before spending on a final | B3 |
| **3. Studio** Blender Cycles on cloud graphics servers | Studio quality: full bounced light, true glass and reflections, soft shadows, depth of field, noise removed | Minutes a still. A film is split across many servers. | Our servers, from any device including a phone | Render credits | Final stills, 360 panoramas, walkthrough films, sun studies | B5 |

- **AI impression** (Optional): A photoreal mood image in seconds from a plain view, through the model gateway. Fast and persuasive, but not geometrically exact, so it is always labelled an impression. Available from B1.
- **Hand-off** (Optional): Export glTF, USD or IFC with materials to Twinmotion, Unreal Engine, D5, Lumion, Enscape or V-Ray, for studios that keep their own tools. From B3.

## 10.2 What you control

| Control | What it offers |
| --- | --- |
| **Camera** | Saved views. Lens or field of view, eye height, aspect ratio, exposure, depth of field. Two-point perspective, so vertical lines stay vertical. Rendered plans, sections and elevations from the same controls. |
| **Time of day** | The sun's position is computed from the project location, the date and the hour. Drag a dial from dawn to dusk and the shadows follow. |
| **Sky and environment** | A physical sky, or a photographed sky from the library: clear, overcast, sunset, night. Ground, horizon and the context model of neighbouring buildings and terrain. |
| **Artificial light** | The light fittings in the electrical layer are real lights, with colour and strength. Evening and interior scenes use them directly. |
| **Materials** | Every component's appearance: colour, texture, roughness, metal, relief, transparency. Edit it in the library or override it on one surface. One definition serves all three engines. |
| **Entourage** | People, trees, vehicles and furniture from the asset library, placed by hand or scattered by the agent. |
| **Output** | Stills up to print size, 360 panoramas, video, a transparent background for presentation boards. Draft or studio quality. |
| **Queue** | Studio renders run as jobs on the server. Close the browser and come back. Each job shows its credit cost before it starts. |
| **Ask** | "A dusk view from the gate, warm interior lights, three people in the foreground." The agent sets the scene, and you adjust it. |

## 10.3 Walkthroughs and animation

1. **Set a path**: Draw it on the plan, or move through the model and drop key views
2. **Tune it**: Eye height, speed, pauses, where the camera looks, smooth curves between key views
3. **Preview**: Plays at once in the live view
4. **Draft video**: Recorded frame by frame from the live view. Minutes.
5. **Studio film**: Every frame path traced in the cloud, then joined into a video

- **Other animations**: A sun study across a day or a year. A turntable around the building. The construction sequence from the 4D programme, level by level.
- **What a studio film costs**: One minute at 30 frames a second is 1,800 frames. At 20 to 60 seconds a frame on one graphics server, that is 10 to 30 hours of server time, shared across servers to finish within about an hour. This is my estimate and will be measured in B5.
- **Keeping it affordable**: Preview and draft are free and run first. Studio jobs state their cost before starting. Stills come before film in the build, because they carry most of the value for the least server time.

## 10.4 Why this route

Studio quality needs a path tracer with time to work, which means servers. Cycles is the mature, permissively licensed choice. The live view and the preview stay on the user's device and cost nothing to run.

### Six routes considered, with the verdict on each

| Route considered | Verdict | Reason |
| --- | --- | --- |
| **Three.js for everything** | Not enough alone | Right for the live view. One published comparison measured the colour error against an offline reference at about 10 for Three.js with screen-space effects and about 3 for path tracing, where anything under about 2.3 is hard for most people to see. One scene on one laptop, so indicative only. |
| **Path tracing in the browser only** | Preview, not final | Needs a capable desktop graphics card, limits scene size and cannot serve phones. Too slow for film. |
| **Cloud path tracing with Cycles** | **Chosen for studio output** | A mature production renderer. Cycles is under the Apache 2.0 licence. Blender is GPL but runs on our server as a separate program and is never shipped to users. The lawyer confirms this before release. |
| **A licensed engine such as V-Ray** | Later, if customers ask | Chaos sells an application kit for building V-Ray into other software, with Python, C#, JavaScript and C++ interfaces. Terms come through their sales team. It adds a licence cost and a dependency. |
| **Unreal Engine streamed to the browser** | Later, as a premium option | Real-time photoreal presentation, but it needs a graphics server for each person watching, good bandwidth and low delay, so cost rises with every viewer. |
| **Writing our own renderer** | Ruled out | Years of work for no advantage over engines that already exist. |

The render scene is described in engine-neutral terms, so the engine behind the Studio button can be changed or joined by another without touching the rest of the application.

> **The two things that decide render quality** are materials and light, not the engine alone. Materials are covered because every component already has one. Light is covered by the sun from the project location, photographed skies and the real fittings in the electrical layer. The remaining risk is making a material look the same in all three engines, which is checked with a fixed set of test scenes after every change.

