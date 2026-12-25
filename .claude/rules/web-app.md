---
id: RULE-WEB
title: "Rules for the web application"
type: rule
status: approved
owner: Prakash
updated: 2026-12-06
summary: "Loaded when working in apps/web/. The short form of the engineering rules that apply to screens."
paths:
  - "apps/web/**"
---
# Web application

- Before writing or changing a screen, load the design skills and read `docs/design/design-system.md`. The design system file overrides the skills.
- TypeScript draws screens and takes input. It never calculates geometry, an area, a rule result or a quantity. Ask the core.
- The core runs in a background worker. Nothing may block the main thread for more than 50 ms.
- A gesture previews locally and becomes one command on release.
- Use design tokens only. No literal colours, sizes or spacing in components.
- The dark theme is a neutral charcoal with no tint. One accent colour. Orange is for rule warnings only.
- Panels float, are translucent, have no hard borders, and collapse. There is no permanent sidebar.
- Show no control that does nothing. On the new screen (D-196) a planned tool is always shown, grey and not selectable, with its phase.
- The new screen has its own rules for colour, state and frame: section 5 of the design system.
- Every pointer action is reachable by keyboard. Touch targets are at least 44 px. Text contrast is at least 4.5 to 1.
- Numbers shown on screen come from the core and are formatted by the shared function.
- Types for commands and queries are generated. Do not write them by hand.
- Map, 3D and document libraries are used only through our own wrapper modules.
- Every control has a browser test. A screen is verified by looking at it: save a screenshot as evidence.
- Switching project clears the worker, caches and queue of the project left behind.

Full rules: `docs/process/engineering-rules.md`. Interface reference: `docs/core-build-plan/09-interface.md`.
