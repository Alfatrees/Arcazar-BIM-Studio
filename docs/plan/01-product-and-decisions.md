---
id: PLAN-01
title: "The plan in brief"
type: plan
section: 1
status: approved
owner: Prakash
updated: 2026-12-10
summary: "What is being built, the decisions that shape it and the design rules"
read_when: "Start of every phase, or when a choice seems to conflict with the product intent"
source: "Arcazar BIM Studio - Core Development Plan.html, section 01"
editable_by_agent: false
---
# 01 The plan in brief

What is being built, the decisions that shape it, and how to use this document. Everything after this section is reference for the part being built.

## 1.1 What is being built

- **An AI design platform for buildings** (The product): A web application that carries a project from a first sketch to a coordinated BIM model, drawings, quantities and rendered images, with AI agents working beside the designer.
- **The web application** (Built first): Build phases B0 to B5: the complete design workflow in a desktop browser, measured against what Revit and AutoCAD produce. The first paid product comes at the end of B1: a site and concept studio.
- **Mobile, then the deferred items** (Built next): Phone and tablet in phase B6, once the web application works. Then automatic services routing, energy and carbon analysis, and construction tracking.
- **Yours outright** (Ownership): Your own code, with private source, standing on permissively licensed libraries, free to publish, market and sell by subscription.

## 1.2 Decisions that shape it

| Decision | What it means | Detail |
| --- | --- | --- |
| **2D first, 3D derived** | Plans are drawn or assembled as parametric building elements. The 3D model is generated from them and never modelled twice. | Design pipeline |
| **The workflow is free** | The stages are a map, not an order. Start anywhere, skip, go back. Rules advise and never prevent. | A map, not a rail |
| **Sketch before commit** | A concept canvas of bubbles, boxes and free shapes to drag, stretch and reshape. They become building elements only when you promote them. | Concept canvas |
| **The model gets the screen** | One top bar, a floating tool dock and panels that collapse. Up to four linked windows on the same model, and a layer tree three deep. | Screen layout |
| **Site on a map, rules researched** | The site is found on a map and its surroundings come in as a context model. The plot is traced, entered by dimensions or imported. The AI researches the bye-laws into a rule sheet with sources, and you confirm it. Verified sheets ship for ten Uttar Pradesh cities and Delhi. | The AI rule sheet |
| **Customisable throughout** | Types, components, layers, levels, sections, details, rule sheets and report templates can all be added, changed and removed, by hand or by asking. | Compositions |
| **Floor plans by assembly** | The agent assembles floors from unit, core and corridor templates, and the full plan editor changes anything afterwards. | What each part starts with |
| **Services by hand first** | Ducts, pipes and trays get manual routing tools with automatic fittings, and consultants' own files can come in as reference layers. Fully automatic routing comes after the web application. | What each part starts with |
| **Everything is measurable** | Every component carries a quantity formula, a unit, a measurement rule and a rate link. | Quantities and estimation |
| **One agent, many profiles** | A single agent runtime. Each specialist is a profile of skills, tools and rule packs. | Agent profiles |
| **Every project is sealed** | One person per account, with any number of projects. Each project is a closed container for its model, files, chats and agent memory, and two projects cannot mix. | Project isolation |
| **The model is the memory** | Agents work from a fresh, compact context pack built from the project, not from a long chat. | Context in long projects |
| **Renders from image models, guided by the model** | The live Three.js view guides an image model (Gemini, OpenAI or later ones) so renders are photoreal in seconds and keep the building as designed. Sun studies stay computed. The heavy path tracers are no longer built (D-047). | Render studio |
| **Assemble, do not rewrite** | Proven permissive libraries for generic geometry, IFC, maps, display and reports, each behind our own interface. We write only what is specific to buildings, in one Rust core for the browser, the server and later mobile. TypeScript draws the screens and Python runs the server, agents and documents. | Geometry kernel |
| **Shared libraries** | Rule sheets and building components that users publish are available to every other user, and the AI looks in the library before it builds anything new. | Shared library |
| **It audits itself** | Every run is audited in the background, without slowing the design work. Problems appear in an issues list with a Fix and report button that diagnoses, repairs, re-checks and logs, with no coding by the user. | Self-audit, issues and repair |
| **A product at every phase** | Phase B0 ends in a working slice you can test. B1 is the first paid product. Each later phase adds a sellable capability. | Build phases |
| **Web first** | Every phase is built and proven in a desktop browser. Mobile follows. | Build phases |

## 1.3 Design rules

Twelve rules shape every part of the application: 2D first, one model with many views, agents propose and people decide, free by default, nested and parametric, cheap options, disciplines as layers, one core you own, no fixed types, everything measurable, sealed projects, and open to any AI.

### The twelve rules in full

- **2D first, 3D derived** (Rule 1): The architect thinks in plan. Every 2D object is already a parametric building element, so 3D is generated from it and never modelled twice.
- **One model, many views** (Rule 2): Plans, sections, 3D, schedules, costs, programmes and renders are all views of one model.
- **Agents propose, solvers draw, rules check, people decide** (Rule 3): The language model chooses strategies and sets parameters. Deterministic solvers place the geometry. Every proposal is checked before you see it, and nothing is committed without you.
- **Free by default** (Rule 4): Anything an agent can do, you can do by hand, and the reverse. Stages can be done in any order. Rules and checkpoints inform. They never stop the work.
- **Everything is nested and parametric** (Rule 5): Site, zone, block, level, space, element, component, material. A change at any level regenerates what depends on it.
- **Options are cheap** (Rule 6): Any stage can hold several alternatives side by side, scored on the same measures.
- **Disciplines are separate layers** (Rule 7): Each has an owner, sublayers and a review state, and changes without disturbing the others.
- **One core everywhere, and it is yours** (Rule 8): The same Rust core runs in the browser, on a phone and on a server. What is specific to buildings is your code, and everything beneath it is permissively licensed.
- **Nothing is a fixed type** (Rule 9): Every wall, column, slab or window is a composition of components. Libraries supply starting points for Indian and Western practice. You can add, remove or resize any component, and build your own types, layers, sections and details.
- **If it is in the model, it is measurable** (Rule 10): Every component has a quantity, a unit and a rate. Every number in a bill of quantities traces back to the elements that produced it.
- **Every project is sealed** (Rule 11): A project's model, files, chats and agent memory stay inside it. Nothing passes to another project unless a person promotes it to the office library.
- **Open to any AI** (Rule 12): The application exposes one tool interface. Claude, ChatGPT, Gemini, Grok or a local model can drive it, and each agent can use a different one.

## 1.4 How to use this plan

Nobody builds from this page directly, and no build session ever loads all of it. This is the map. After you confirm it, each module gets a short specification file with its own acceptance checks, and the build works from those files one at a time.

- **Nine work packages** (To start building): Phase B0 is the whole of the first two and a half to three and a half months. It is nine work packages, each with one validation check, and it ends in a working slice you can test. See Phase B0 work packages.
- **Four sections** (To judge the design): Design workflow, Concept canvas, Interface and Render studio describe what the designer experiences.
- **The rest** (Reference, opened when needed): The element library, database, folder structure and sources are looked up while a module is being built. Longer reference tables are folded and open on a click.

