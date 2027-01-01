# V16 of B0.24: the 189 working controls on the new screen, second audit

Correction, 29 December: "Open" (no. 75) has its button on the new screen (F58 was undone). It shows the state that holds; pressed, it keeps the screen open.

Read from the test files on 2026-12-29: branch wp/B0.26-new-screen, commit 5ea21ffc with the uncommitted work in the tree. No test was run: "covered" means that a test which does the work is written, not that it passes.

**Covered 173. MISSING 16. Together 189. V16 asks for 189 of 189, so it is not met.**

- covered: a test on the new screen uses the control and checks something that would fail if it did nothing.
- MISSING (weak: ...): the control is pressed, but the check would pass without it, or does not look at its result.
- MISSING (part: ...): a named part of the row is never used.
- The 70 rows covered in the first audit are carried over: only the existence of the named test was checked, and its line brought up to date.
- Paths are below `apps/web/tests/`. Controls 36 to 40 are, on the new screen, the buttons `home.*` of 17, 18, 19, 21 and 22.

MISSING: 11, 12, 13, 18, 19, 20, 37, 38, 45, 75, 132, 138, 154, 171, 173, 180.

| No. | Control | id | Test | State |
|---|---|---|---|---|
| 1 | Project switcher | `top-bar.top-bar.project-switcher` | screens/new-controls.spec.ts:162 "the project's list: another project, a new one, its settings, and leaving" | covered |
| 2 | Save state | `top-bar.top-bar.save-state` | screens/unsent-change.spec.ts:24 "V10: a change that was not sent goes to the design it was made in" | covered |
| 3 | Undo | `top-bar.top-bar.undo` | screens/new-sides.spec.ts:81 "V2: a role corrected, undone, done again and worked out again; a second road" | covered |
| 4 | Redo | `top-bar.top-bar.redo` | screens/new-sides.spec.ts:81 "V2: a role corrected, undone, done again and worked out again; a second road" | covered |
| 5 | Theme | `top-bar.top-bar.theme` | screens/new-look.spec.ts:80 "V15: the switch changes the look and never the project" | covered |
| 6 | Help | `top-bar.top-bar.help` | screens/new-controls.spec.ts:429 "the help of the settings button: Activity, and the row folded and shown"; screens/new-frame.spec.ts:169 "only the drawing, and back by a button" | covered |
| 7 | Account and settings | `top-bar.top-bar.account` | screens/new-controls.spec.ts:402 "the project's name and units, applied from Manage and pointed to by the settings"; screens/new-controls-issues.spec.ts:148 "signing in, a project made with its units, the lists, the bye-laws, signing out" | covered |
| 8 | Issues | `top-bar.top-bar.issues` | screens/new-controls.spec.ts:51 "${id} opens the panel ${name} and folds it" | covered |
| 9 | Arcazar AI | `top-bar.top-bar.arcazar-ai` | screens/new-controls.spec.ts:66 "${id} opens the chat and closes it" | covered |
| 10 | New project | `file.project.new-project` | screens/new-controls.spec.ts:162 "the project's list: another project, a new one, its settings, and leaving" | covered |
| 11 | Open project | `file.project.open-project` | screens/new-controls.spec.ts:162 "the project's list: another project, a new one, its settings, and leaving" | MISSING (weak: the list opens and is left with Escape; no project is opened through it) |
| 12 | Recent projects | `file.project.recent-projects` | screens/new-controls.spec.ts:162 "the project's list: another project, a new one, its settings, and leaving" | MISSING (weak: the list opens and is left with Escape; no project is opened through it) |
| 13 | Project settings | `file.project.project-settings` | screens/new-controls.spec.ts:162 "the project's list: another project, a new one, its settings, and leaving" | MISSING (only a sentence in the status line is checked; no settings open, and the control opens none) |
| 14 | Close project | `file.project.close-project` | screens/new-controls.spec.ts:162 "the project's list: another project, a new one, its settings, and leaving" | covered |
| 15 | Import a DXF plot | `file.import.dxf-plot` | screens/new-controls.spec.ts:377 "${id} reads a plot, and Move plot moves it" | covered (the run for the File entry) |
| 16 | Feasibility report | `file.export.feasibility-report` | screens/new-controls.spec.ts:51 "${id} opens the panel ${name} and folds it" | covered |
| 17 | Select | `home.select.select` | screens/new-parameters.spec.ts:197 "a sketch: its values, and what is typed for one never reaches another" | covered |
| 18 | Move | `home.modify.move` | screens/new-controls.spec.ts:192 "move, turn, stretch: each is one change of what is chosen"; screens/new-parameters.spec.ts:249 "the tools at the head: each works on what is chosen, or is grey with its phase" | MISSING (weak: the drag does the same with Select in hand, and nothing checks that this tool was taken; the test passes if the button does nothing. Taken in hand, without work, in new-parameters) |
| 19 | Rotate | `home.modify.rotate` | screens/new-controls.spec.ts:192 "move, turn, stretch: each is one change of what is chosen"; screens/new-parameters.spec.ts:249 "the tools at the head: each works on what is chosen, or is grey with its phase" | MISSING (weak: the drag does the same with Select in hand, and nothing checks that this tool was taken; the test passes if the button does nothing. Taken in hand, without work, in new-parameters) |
| 20 | Stretch | `home.modify.stretch` | screens/new-controls.spec.ts:192 "move, turn, stretch: each is one change of what is chosen"; screens/new-parameters.spec.ts:249 "the tools at the head: each works on what is chosen, or is grey with its phase" | MISSING (weak: the drag does the same with Select in hand, and nothing checks that this tool was taken; the test passes if the button does nothing. Taken in hand, without work, in new-parameters) |
| 21 | Delete | `home.modify.delete` | screens/new-parameters.spec.ts:274 "fault 3: the rooms that go with a deleted element are named" | covered (pressed at the head of Parameters, not in the Edit list) |
| 22 | Measure | `home.measure.measure` | screens/new-controls.spec.ts:227 "${id} measures a length" | covered |
| 23 | Search an address | `site.location.search-an-address` | screens/new-controls.spec.ts:302 "the place: Location of Manage, a pin dropped, north, and an address found" | covered |
| 24 | Coordinates | `site.location.coordinates` | tools/plot-corners.spec.ts:88 "V12: the held plot corrected: a corner dragged, one added, one removed, one undo"; screens/new-panels.spec.ts:483 "Site: the facts of the site are set, and each line of the place opens its form"; screens/new-controls.spec.ts:302 "the place: Location of Manage, a pin dropped, north, and an address found" | covered |
| 25 | Drop pin | `site.location.drop-pin` | screens/new-controls.spec.ts:302 "the place: Location of Manage, a pin dropped, north, and an address found" | covered |
| 26 | North | `site.location.north` | screens/new-controls.spec.ts:302 "the place: Location of Manage, a pin dropped, north, and an address found" | covered |
| 27 | Trace on the map | `site.plot.trace-on-the-map` | tools/plot-corners.spec.ts:47 "V12: a plot traced by hand without a pin; its first corner becomes the pin" | covered |
| 28 | Sides and angles | `site.plot.sides-and-angles` | screens/new-controls.spec.ts:350 "a plot by sides and angles, with a side added and taken away" | covered |
| 29 | Bearings and distances | `site.plot.bearings-and-distances` | screens/new-panels.spec.ts:173 "fault 2: a plot typed in the panel Site is kept exactly, and its sides say their lengths" | covered (pressed in the panel Site, not in the row of tools) |
| 30 | Import a DXF plot | `site.plot.import-a-dxf-plot` | screens/new-controls.spec.ts:377 "${id} reads a plot, and Move plot moves it" | covered |
| 31 | Move plot | `site.plot.move-plot` | screens/new-controls.spec.ts:377 "${id} reads a plot, and Move plot moves it" | covered |
| 32 | Edge roles and road widths | `site.edges.edge-roles-and-road-widths` | screens/new-controls.spec.ts:145 "the envelope is hidden and shown again, on the drawing itself"; screens/new-controls-panels.spec.ts:98 "the bye-law database: read there, a newer version added, looked at and approved" | covered (pressed in the helper front() of new-screen.ts:123) |
| 33 | Rule sheet | `site.rules.rule-sheet` | screens/new-controls.spec.ts:51 "${id} opens the panel ${name} and folds it" | covered |
| 34 | Envelope | `site.rules.envelope` | screens/new-controls.spec.ts:145 "the envelope is hidden and shown again, on the drawing itself" | covered |
| 35 | Bye-law database | `site.rules.bye-law-database` | screens/new-controls.spec.ts:156 "the bye-law database opens as a page of its own" | covered |
| 36 | Select | `concept.edit.select` | screens/new-parameters.spec.ts:197 "a sketch: its values, and what is typed for one never reaches another" | covered |
| 37 | Move | `concept.edit.move` | screens/new-controls.spec.ts:192 "move, turn, stretch: each is one change of what is chosen" | MISSING (weak: the drag does the same with Select in hand, and nothing checks that this tool was taken; the test passes if the button does nothing. Same buttons as 18 and 19) |
| 38 | Rotate | `concept.edit.rotate` | screens/new-controls.spec.ts:192 "move, turn, stretch: each is one change of what is chosen" | MISSING (weak: the drag does the same with Select in hand, and nothing checks that this tool was taken; the test passes if the button does nothing. Same buttons as 18 and 19) |
| 39 | Delete | `concept.edit.delete` | screens/new-parameters.spec.ts:274 "fault 3: the rooms that go with a deleted element are named" | covered (as 21) |
| 40 | Measure | `concept.edit.measure` | screens/new-controls.spec.ts:227 "${id} measures a length" | covered |
| 41 | Box | `concept.sketch.box` | screens/new-frame.spec.ts:243 "a tool from the row and one from Edit do their work" | covered |
| 42 | Bubble | `concept.sketch.bubble` | screens/new-frame.spec.ts:424 "V15: what is drawn on the new screen is there on the present one" | covered |
| 43 | Free shape | `concept.sketch.free-shape` | screens/new-controls.spec.ts:236 "a free shape drawn, a corner of it moved" | covered |
| 44 | Import a DXF drawing | `concept.sketch.import-a-dxf-drawing` | screens/new-controls.spec.ts:286 "a DXF drawing becomes a free shape" | covered |
| 45 | Move a corner | `concept.shape.move-a-corner` | screens/new-controls.spec.ts:236 "a free shape drawn, a corner of it moved" | MISSING (weak: the drag does the same with any other plan tool in hand, and nothing checks that this tool was taken; the test passes if the button does nothing) |
| 46 | Element | `concept.promote-to.block` | screens/new-controls.spec.ts:260 "a sketch becomes an element" | covered |
| 47 | Room | `concept.promote-to.room` | screens/new-controls.spec.ts:276 "a sketch becomes a room of the element under it" | covered |
| 48 | Area schedule | `concept.program.area-schedule` | screens/new-controls.spec.ts:83 "${id} opens its table" | covered |
| 49 | Room list | `concept.program.room-list` | screens/new-controls.spec.ts:83 "${id} opens its table" | covered |
| 50 | Area targets | `concept.program.area-targets` | screens/new-controls.spec.ts:83 "${id} opens its table" | covered |
| 51 | Adjacency matrix | `concept.program.adjacency-matrix` | screens/new-controls.spec.ts:83 "${id} opens its table" | covered |
| 52 | Rooms and areas | `architecture.build.rooms-and-areas` | screens/new-controls.spec.ts:450 "a room and a grid are placed with what is typed above the drawing" | covered |
| 53 | Grid | `architecture.datum.grid` | screens/new-controls.spec.ts:450 "a room and a grid are placed with what is typed above the drawing" | covered |
| 54 | Figures | `analyze.analyze.figures` | screens/new-controls.spec.ts:51 "${id} opens the panel ${name} and folds it" | covered |
| 55 | Rule check | `analyze.analyze.rule-check` | screens/new-controls.spec.ts:51 "${id} opens the panel ${name} and folds it" | covered |
| 56 | Report | `analyze.analyze.report` | screens/new-controls.spec.ts:51 "${id} opens the panel ${name} and folds it" | covered |
| 57 | Issues | `analyze.analyze.issues` | screens/new-controls.spec.ts:51 "${id} opens the panel ${name} and folds it" | covered |
| 58 | One window | `view.windows.one` | screens/new-controls.spec.ts:94 "the views: one window, two, the plan and 3D, shaded and wireframe" | covered |
| 59 | Two side by side | `view.windows.two-side-by-side` | screens/new-controls.spec.ts:94 "the views: one window, two, the plan and 3D, shaded and wireframe" | covered |
| 60 | Plan of the ground level | `view.views.plan-of-the-ground-level` | screens/new-controls.spec.ts:94 "the views: one window, two, the plan and 3D, shaded and wireframe" | covered |
| 61 | 3D view | `view.views.3d-view` | screens/new-controls.spec.ts:94 "the views: one window, two, the plan and 3D, shaded and wireframe" | covered |
| 62 | Shaded | `view.visual-style.shaded` | screens/new-controls.spec.ts:94 "the views: one window, two, the plan and 3D, shaded and wireframe" | covered |
| 63 | Wireframe | `view.visual-style.wireframe` | screens/new-controls.spec.ts:94 "the views: one window, two, the plan and 3D, shaded and wireframe" | covered |
| 64 | Project browser | `view.panels.browser` | screens/new-controls.spec.ts:51 "${id} opens the panel ${name} and folds it" | covered |
| 65 | Layers | `view.panels.layers` | screens/new-controls.spec.ts:51 "${id} opens the panel ${name} and folds it" | covered |
| 66 | Properties | `view.panels.properties` | screens/new-controls.spec.ts:51 "${id} opens the panel ${name} and folds it" | covered |
| 67 | Figures | `view.panels.figures` | screens/new-controls.spec.ts:51 "${id} opens the panel ${name} and folds it" | covered |
| 68 | Rules | `view.panels.rules` | screens/new-controls.spec.ts:51 "${id} opens the panel ${name} and folds it" | covered |
| 69 | Reports | `view.panels.reports` | screens/new-controls.spec.ts:51 "${id} opens the panel ${name} and folds it" | covered |
| 70 | Arcazar AI | `view.panels.arcazar-ai` | screens/new-controls.spec.ts:66 "${id} opens the chat and closes it" | covered |
| 71 | Status bar | `view.panels.status-bar` | screens/new-controls.spec.ts:113 "the screen: only the drawing, folded, open; the foot hidden; the planned tools" | covered |
| 72 | Show planned tools | `view.panels.planned-tools` | screens/new-controls.spec.ts:113 "the screen: only the drawing, folded, open; the foot hidden; the planned tools" | covered |
| 73 | Show annotations | `view.annotations.show-annotations` | screens/new-labels.spec.ts:299 "labels are switched off and on, and their size and content chosen" | covered |
| 74 | Annotation settings | `view.annotations.annotation-settings` | screens/new-labels.spec.ts:299 "labels are switched off and on, and their size and content chosen" | covered |
| 75 | Open | `view.screen-state.open` | screens/new-controls.spec.ts:113 "the screen: only the drawing, folded, open; the foot hidden; the planned tools" | MISSING (weak: pressed when the screen is already open, so the test passes if it does nothing) |
| 76 | Collapsed | `view.screen-state.collapsed` | screens/new-controls.spec.ts:113 "the screen: only the drawing, folded, open; the foot hidden; the planned tools" | covered |
| 77 | View only | `view.screen-state.view-only` | screens/new-controls.spec.ts:113 "the screen: only the drawing, folded, open; the foot hidden; the planned tools" | covered |
| 78 | Project information and units | `manage.manage.project-information-and-units` | screens/new-controls.spec.ts:402 "the project's name and units, applied from Manage and pointed to by the settings" | covered |
| 79 | Location | `manage.manage.location` | screens/new-controls.spec.ts:302 "the place: Location of Manage, a pin dropped, north, and an address found" | covered |
| 80 | Search views | `panels.project-browser.views-by-kind-with-search` | screens/new-panels.spec.ts:521 "Views: a search in Views, a heading in Views, each level opens its plan, each table opens" | covered |
| 81 | Layers | `panels.layers.the-tree-of-section-7-1-three-deep-with-show-and-hide-solo-set-and-all` | screens/new-layers.spec.ts:40 "V8: show, faint, only this, show all and hide all belong to the view" | covered |
| 82 | Property values | `panels.properties.the-selected-object-s-values-each-editable-where-the-core-allows` | screens/new-parameters.spec.ts:91 "the element: all its values, its sizes, and one command for a change" | covered |
| 83 | Change with AI | `panels.properties.change-with-ai` | screens/new-parameters.spec.ts:249 "the tools at the head: each works on what is chosen, or is grey with its phase" | covered |
| 84 | Figures | `panels.figures.plot-area-footprint-built-up-area-coverage-floor-area-ratio-achieved` | screens/new-frame.spec.ts:360 "the foot: figures of the core, snap, labels, zoom and fit" | covered |
| 85 | Limits from the rule sheet | `panels.figures.limits-from-the-rule-sheet` | screens/new-questions.spec.ts:77 "V7: an answer sets the figure, says so with its source, and is changed and undone" | covered |
| 86 | Ask Arcazar AI | `panels.arcazar-ai.ask-with-the-agents-work-team-and-log` | screens/new-chat.spec.ts:506 "V23: a refusal shows the state at once, and the words stay"; screens/new-chat.spec.ts:314 "fault 1 of the prototype: Enter in the line never keeps or discards what waits" | covered |
| 87 | Connect an assistant | `panels.arcazar-ai.connections-to-outside-assistants-through-their-own-subscriptions` | screens/new-chat.spec.ts:385 "V23: nothing connected: the line finds tools, and what was typed waits"; screens/new-settings.spec.ts:150 "the limits of a run, and an assistant connected and ended, work from here" | covered |
| 88 | Actions | `panels.command-line.every-action-live-with-author-time-plain-words-exact-form-and-result-filters-select-the-object-an-entry-touched` | screens/new-controls-panels.spec.ts:351 "Activity: whose changes, the exact form, the element, and the issues of a run" | covered |
| 89 | Issues of this run | `panels.command-line.links-to-agent-run-audits` | screens/new-controls-panels.spec.ts:351 "Activity: whose changes, the exact form, the element, and the issues of a run" | covered |
| 90 | Appearance | `settings.application.appearance-theme-density-reduced-motion` | screens/new-all-settings.spec.ts:173 "${part}: each setting is kept, and put back alone and with the part" | covered |
| 91 | Units and number formats | `settings.application.units-and-number-formats` | screens/new-controls-issues.spec.ts:148 "signing in, a project made with its units, the lists, the bye-laws, signing out"; screens/new-controls.spec.ts:402 "the project's name and units, applied from Manage and pointed to by the settings" | covered (the page only says where units are chosen; the choice itself is 78) |
| 92 | Account | `settings.application.account` | screens/new-controls-issues.spec.ts:148 "signing in, a project made with its units, the lists, the bye-laws, signing out" | covered |
| 93 | Notifications | `settings.application.notifications` | screens/new-all-settings.spec.ts:173 "${part}: each setting is kept, and put back alone and with the part" | covered |
| 94 | Model and keys | `settings.arcazar-ai.model-and-keys` | screens/new-keys.spec.ts:340 "the key in the settings: its last signs, tested, replaced and removed"; screens/new-all-settings.spec.ts:211 "one agent thinks with a model of its own, and goes back to the team's" | covered |
| 95 | Limits and usage | `settings.arcazar-ai.limits-and-usage` | screens/new-settings.spec.ts:150 "the limits of a run, and an assistant connected and ended, work from here"; screens/new-keys.spec.ts:255 "the cap of a run, of a day and of a month: each is said, and raising it helps at once" | covered |
| 96 | Panel buttons (seven: Browser, Layers, Properties, Figures, Rules, Reports, Arcazar AI) | none | screens/new-panels.spec.ts:133 "one panel at a time over a drawing that stays; its box and Escape fold it" | covered |
| 97 | Corner arrow of each ribbon group, opening all its tools | none | screens/new-frame.spec.ts:180 "R16, R34: every tool of the list is reached; a planned one is grey and does nothing" | covered |
| 98 | Minimise a panel | none | screens/new-panels.spec.ts:133 "one panel at a time over a drawing that stays; its box and Escape fold it" | covered |
| 99 | Close a panel | none | screens/new-controls-drawing.spec.ts:239 "a panel is made wider at its edge and closed by its cross" | covered |
| 100 | Resize a panel by its corner (200 to 560 wide, 120 to 720 high) | none | screens/new-controls-drawing.spec.ts:239 "a panel is made wider at its edge and closed by its cross" | covered |
| 101 | Browser, Layers and Properties as tabs of one panel | none | screens/new-panels.spec.ts:133 "one panel at a time over a drawing that stays; its box and Escape fold it" | covered |
| 102 | Rules, Reports and Issues as tabs of one panel | none | screens/new-panels.spec.ts:133 "one panel at a time over a drawing that stays; its box and Escape fold it" | covered |
| 103 | Limits on or off in Figures | none | screens/new-controls-drawing.spec.ts:254 "the figures with the limits of the bye-law, and without" | covered |
| 104 | View tab: go to a view | none | screens/new-frame.spec.ts:269 "V21: one drop-down holds the views, by mouse and by keyboard" | covered |
| 105 | View tab: close it | none | screens/new-frame.spec.ts:269 "V21: one drop-down holds the views, by mouse and by keyboard" | covered |
| 106 | Open a view (Plan, 3D, Programme) | none | screens/new-frame.spec.ts:269 "V21: one drop-down holds the views, by mouse and by keyboard" | covered |
| 107 | Command line on or off | none | screens/new-panels.spec.ts:329 "Views, Layers and Activity do their real work"; screens/new-controls.spec.ts:429 "the help of the settings button: Activity, and the row folded and shown" | covered |
| 108 | Discard the unfinished drawing | none | screens/new-controls-drawing.spec.ts:201 "unfinished corners: the queue cleared, the work discarded by its button" | covered |
| 109 | Clear the queue (the tool waiting for the unfinished drawing) | none | screens/new-controls-drawing.spec.ts:201 "unfinished corners: the queue cleared, the work discarded by its button" | covered |
| 110 | Readings: level, snap, units | none | screens/new-frame.spec.ts:400 "the level is chosen in the foot, and a level's rooms are drawn"; screens/new-real-project.spec.ts:185 "the units in the foot open the boxes that change them" | covered |
| 111 | Scale reading | none | screens/new-frame.spec.ts:360 "the foot: figures of the core, snap, labels, zoom and fit" | covered |
| 112 | Level reading | none | screens/new-frame.spec.ts:400 "the level is chosen in the foot, and a level's rooms are drawn" | covered |
| 113 | Shaded or Wireframe | none | screens/new-views.spec.ts:315 "V7: a section has its own depth, is copied and deleted, and the foot changes the open view"; screens/new-views.spec.ts:211 "V7: each setting of a plan is its own; another view keeps the general one" | covered |
| 114 | Fit the project in the window | none | screens/new-frame.spec.ts:360 "the foot: figures of the core, snap, labels, zoom and fit" | covered |
| 115 | Snap on or off | none | screens/new-controls-drawing.spec.ts:46 "Snap: on, a box stands on the grid; off, where it was clicked" | covered |
| 116 | Annotations on or off | none | screens/new-labels.spec.ts:299 "labels are switched off and on, and their size and content chosen" | covered |
| 117 | Annotation settings (eight ticks, three text sizes) | none | screens/new-labels.spec.ts:299 "labels are switched off and on, and their size and content chosen" | covered |
| 118 | All levels reading | none | screens/new-controls-drawing.spec.ts:69 "in 3D: a drag turns or moves the view, and the foot says All levels" | covered |
| 119 | Pan the plan | none | screens/new-controls-drawing.spec.ts:32 "the drawing is moved by a drag and by the arrow keys" | covered |
| 120 | Zoom | none | screens/new-frame.spec.ts:360 "the foot: figures of the core, snap, labels, zoom and fit"; screens/new-labels.spec.ts:347 "the reference grid changes its spacing with the zoom and says it, in feet for feet" | covered |
| 121 | View cube: six faces and South-east | none | screens/new-frame.spec.ts:330 "R33: the box is small, and each side can be chosen" | covered |
| 122 | Orbit or Pan | none | screens/new-controls-drawing.spec.ts:69 "in 3D: a drag turns or moves the view, and the foot says All levels" | covered |
| 123 | Site reading: pin, plot area, how it was entered | none | screens/new-panels.spec.ts:173 "fault 2: a plot typed in the panel Site is kept exactly, and its sides say their lengths"; screens/new-panels.spec.ts:483 "Site: the facts of the site are set, and each line of the place opens its form" | covered |
| 124 | North arrow | none | screens/new-controls-drawing.spec.ts:94 "the north arrow turns with the project's north, and the map names its makers" | covered |
| 125 | Map credits | none | screens/new-controls-drawing.spec.ts:94 "the north arrow turns with the project's north, and the map names its makers" | covered |
| 126 | Choose an object by clicking it | none | screens/new-parameters.spec.ts:91 "the element: all its values, its sizes, and one command for a change" | covered |
| 127 | Drag an object, its handles, its corners or its round handle | none | screens/new-controls.spec.ts:192 "move, turn, stretch: each is one change of what is chosen"; screens/new-controls.spec.ts:236 "a free shape drawn, a corner of it moved" | covered |
| 128 | Clear the choice | none | screens/new-parameters.spec.ts:227 "fault 4: Escape in a box applies nothing; a refusal stands below its value" | covered |
| 129 | Take back the last corner while drawing | none | screens/new-controls-drawing.spec.ts:220 "the last corner of a plot traced on the map is taken back with Backspace" | covered |
| 130 | Box options: width, depth, floor height | none | screens/new-controls-drawing.spec.ts:119 "the typed values of the box and the bubble are what is placed" | covered |
| 131 | Bubble option: area | none | screens/new-controls-drawing.spec.ts:119 "the typed values of the box and the bubble are what is placed" | covered |
| 132 | Room options: rectangle or outline, level, room type | none | screens/new-controls-drawing.spec.ts:144 "a room by its type and outline; its side pulled; the grid taken by a bubble"; screens/new-controls.spec.ts:450 "a room and a grid are placed with what is typed above the drawing" | MISSING (part: Level is only read, never chosen; shape, outline and type are covered) |
| 133 | Grid options: bays across, bays along | none | screens/new-controls.spec.ts:450 "a room and a grid are placed with what is typed above the drawing" | covered |
| 134 | Grid and room handles with labels | none | screens/new-controls-drawing.spec.ts:144 "a room by its type and outline; its side pulled; the grid taken by a bubble" | covered |
| 135 | Edge number buttons, and "Which edge faces the road?" | none | screens/new-sides.spec.ts:61 "V2: the front marked on the plan, and every other side follows from it" | covered |
| 136 | Bye-law: choose the authority and building use, then Apply these bye-laws | none | screens/new-panels.spec.ts:235 "Rules: a bye-law added, its verdict, and the figures with their limits"; screens/new-questions.spec.ts:77 "V7: an answer sets the figure, says so with its source, and is changed and undone"; screens/new-controls-panels.spec.ts:70 "the bye-law: each rule with its clause, what it does not check, and another use" | covered |
| 137 | Bye-law: change authority or use, keep the one in force | none | screens/new-controls-panels.spec.ts:70 "the bye-law: each rule with its clause, what it does not check, and another use" | covered (another use is taken; the authority itself is never changed) |
| 138 | Bye-law: look at an update and approve or keep | none | screens/new-controls-panels.spec.ts:98 "the bye-law database: read there, a newer version added, looked at and approved" | MISSING (part: 'Keep this version' is never pressed; the approval is covered) |
| 139 | Bye-law: use a sheet of your own | none | screens/new-panels.spec.ts:235 "Rules: a bye-law added, its verdict, and the figures with their limits" | covered |
| 140 | Bye-law: research a place by the AI | none | screens/new-panels.spec.ts:297 "B0.26 F36: a bye-law handed in is researched, and what was found is stored and used" | covered |
| 141 | Not checked by this sheet; Where the bye-law disagrees with itself | none | screens/new-controls-panels.spec.ts:70 "the bye-law: each rule with its clause, what it does not check, and another use" | covered |
| 142 | Limits with bars: coverage, built-up area, height | none | screens/new-questions.spec.ts:77 "V7: an answer sets the figure, says so with its source, and is changed and undone" | covered |
| 143 | Role of each edge (front, side, rear) and its road width | none | screens/new-sides.spec.ts:81 "V2: a role corrected, undone, done again and worked out again; a second road" | covered |
| 144 | Use these roles (roles the application proposes) | none | screens/new-sides.spec.ts:61 "V2: the front marked on the plan, and every other side follows from it" | covered |
| 145 | Site facts: area class, circle rate | none | screens/new-panels.spec.ts:483 "Site: the facts of the site are set, and each line of the place opens its form" | covered |
| 146 | Rules for this plot, each with its clause | none | screens/new-controls-panels.spec.ts:70 "the bye-law: each rule with its clause, what it does not check, and another use" | covered |
| 147 | Values: confirm as read in the source, or correct | none | screens/new-questions.spec.ts:325 "R13: an answer over a confirmed value no longer reads as confirmed"; screens/new-questions.spec.ts:374 "R12: an answer whose figure a correction keeps out of use says so" | covered |
| 148 | Issues: Look now | none | screens/new-panels.spec.ts:345 "Issues and Reports: look now, and a report that is made" | covered |
| 149 | Issues: Fix and report | none | screens/new-controls-issues.spec.ts:39 "an issue shown, repaired, refused and kept; the list to submit; the repairs" | covered |
| 150 | Issues: Keep or Refuse a repair | none | screens/new-controls-issues.spec.ts:39 "an issue shown, repaired, refused and kept; the list to submit; the repairs" | covered |
| 151 | Issues: Dismiss with a reason; Open again | none | screens/new-controls-issues.spec.ts:39 "an issue shown, repaired, refused and kept; the list to submit; the repairs" | covered |
| 152 | Issues: Show the element | none | screens/new-controls-issues.spec.ts:85 "an issue of one element leads to it" | covered (asserts that something is chosen, not which element) |
| 153 | Issues: Open the design as it was before; What happened | none | screens/new-controls-issues.spec.ts:98 "a design that does not open is opened as it was one change earlier"; screens/new-controls-issues.spec.ts:39 "an issue shown, repaired, refused and kept; the list to submit; the repairs" | covered |
| 154 | Ready to submit: Broken, Missing, Not checked | none | screens/new-controls-issues.spec.ts:39 "an issue shown, repaired, refused and kept; the list to submit; the repairs" | MISSING (weak: three sections are counted; what stands in them is not checked) |
| 155 | Repairs, the list | none | screens/new-controls-issues.spec.ts:39 "an issue shown, repaired, refused and kept; the list to submit; the repairs" | covered |
| 156 | Reports: Make report | none | screens/new-panels.spec.ts:345 "Issues and Reports: look now, and a report that is made" | covered |
| 157 | Reports: PDF, Spreadsheet | none | screens/new-controls-panels.spec.ts:398 "a report made in the panel, its PDF and its spreadsheet, and by Arcazar AI" | covered |
| 158 | Planning checks panel (opens by itself when rooms exist) | none | screens/new-controls-panels.spec.ts:329 "the checks of the rooms stand in Issues, and lead to the room" | covered |
| 159 | AI: Massing options (number of elements, floors) | none | screens/new-chat.spec.ts:831 "V9: a proposal is a ghost with its figures beside those that stand, until Keep" | covered |
| 160 | AI: Programme from a brief | none | screens/new-controls-panels.spec.ts:468 "Arcazar AI: a brief becomes rows of rooms, which the person keeps" | covered |
| 161 | AI: Broken rules | none | screens/new-controls-panels.spec.ts:436 "Arcazar AI: the broken rules said with their figures, and a run stopped" | covered |
| 162 | AI: Report | none | screens/new-controls-panels.spec.ts:398 "a report made in the panel, its PDF and its spreadsheet, and by Arcazar AI" | covered |
| 163 | AI: Stop a run | none | screens/new-controls-panels.spec.ts:436 "Arcazar AI: the broken rules said with their figures, and a run stopped" | covered |
| 164 | AI: Compare side by side; Show on the plan | none | screens/new-chat.spec.ts:831 "V9: a proposal is a ghost with its figures beside those that stand, until Keep" | covered |
| 165 | AI: Keep this; Keep it all the same; Discard all | none | screens/new-chat.spec.ts:831 "V9: a proposal is a ghost with its figures beside those that stand, until Keep"; screens/new-chat.spec.ts:898 "V9: the ghost follows what stands: new, changed and going; Discard takes it away" | covered |
| 166 | AI: Go back to the earlier option | none | screens/unsent-change.spec.ts:24 "V10: a change that was not sent goes to the design it was made in" | covered |
| 167 | AI: Ask for something else; Earlier work | none | screens/new-chat.spec.ts:616 "V23: switched off, and out of reach: what was made is read, stopped and discarded"; screens/new-chat.spec.ts:314 "fault 1 of the prototype: Enter in the line never keeps or discards what waits" | covered |
| 168 | AI team: the eight agents; Add, Change, Switch an agent | none | screens/agents-page.spec.ts:222 "an agent is switched off, and one is added and named anew"; screens/agents-page.spec.ts:55 "V5: a change is saved as a version, and the way back leads to every one" | covered |
| 169 | Connect an assistant: address, token shown once, Copy, End | none | screens/new-chat.spec.ts:385 "V23: nothing connected: the line finds tools, and what was typed waits"; screens/new-settings.spec.ts:150 "the limits of a run, and an assistant connected and ended, work from here" | covered (carried; weak: none of the Copy buttons is pressed) |
| 170 | AI log of each agent | none | screens/new-privacy.spec.ts:194 "the log is searched by agent, kind and time, and saved as a table" | covered |
| 171 | Command line filter: Everyone, People, Agents; Exact form | none | screens/new-controls-panels.spec.ts:351 "Activity: whose changes, the exact form, the element, and the issues of a run" | MISSING (part: People is never pressed; Everyone, Agents and Exact form are used) |
| 172 | Properties and Elements as two tabs | none | screens/new-parameters.spec.ts:291 "a row of the list of elements opens its Parameters" | covered |
| 173 | Elements table: Needs input, edit, confirm | none | screens/new-controls-panels.spec.ts:142 "the elements table: what needs input, answered and edited in its row" | MISSING (part: Confirm of a proposed value is never pressed; Needs input and editing are covered) |
| 174 | Questions about an element; level reached; target | none | screens/new-controls-panels.spec.ts:163 "the questions about an element: its level, answered in Parameters" | covered |
| 175 | Programme: use a template or start empty | none | screens/new-controls-panels.spec.ts:179 "the rooms wanted: a template, its totals, a relation, an empty start and own rooms" | covered |
| 176 | Programme: circulation share and totals | none | screens/new-controls-panels.spec.ts:179 "the rooms wanted: a template, its totals, a relation, an empty start and own rooms" | covered |
| 177 | Room list: add, remove, details (department, storey, tag, notes, clear height) | none | screens/new-controls-panels.spec.ts:179 "the rooms wanted: a template, its totals, a relation, an empty start and own rooms" | covered |
| 178 | Room list: import a list (paste or file, match the columns) | none | screens/new-controls-panels.spec.ts:246 "a list of rooms pasted, its open answers given, and saved as Excel and CSV" | covered |
| 179 | Room list: Save as Excel, Save as CSV | none | screens/new-controls-panels.spec.ts:246 "a list of rooms pasted, its open answers given, and saved as Excel and CSV" | covered |
| 180 | Area targets: Rooms, Departments, Storeys; five filters; tolerance | none | screens/new-controls-panels.spec.ts:298 "the targets: by room, department and storey, filtered, within a tolerance" | MISSING (weak: 15.00 m² stands before and after each of Rooms, Departments, Storeys; the filter Tag is not used; the tolerance changes no checked result) |
| 181 | Adjacency matrix: A, N, X, F or none for each pair | none | screens/new-controls-panels.spec.ts:179 "the rooms wanted: a template, its totals, a relation, an empty start and own rooms" | covered (one of the relations is chosen, on one pair) |
| 182 | Show, hide, Solo, Set, All | none | screens/new-layers.spec.ts:40 "V8: show, faint, only this, show all and hide all belong to the view"; screens/new-layers.spec.ts:80 "V8: a set is kept under a name, used in another view, and deleted" | covered |
| 183 | Search and open a view | none | screens/new-panels.spec.ts:521 "Views: a search in Views, a heading in Views, each level opens its plan, each table opens" | covered |
| 184 | Site tool forms: Apply, Add a side, Remove the last side | none | screens/new-controls.spec.ts:350 "a plot by sides and angles, with a side added and taken away" | covered |
| 185 | Density: Compact or Comfortable; Reduce motion | none | screens/new-all-settings.spec.ts:173 "${part}: each setting is kept, and put back alone and with the part" | covered (carried; weak: the choice is kept, the look is not measured) |
| 186 | Bye-law database: state, building use, all values, add a newer version | none | screens/new-controls-panels.spec.ts:98 "the bye-law database: read there, a newer version added, looked at and approved" | covered |
| 187 | Projects page: list, new project with units, Bye-laws, Sign out | none | screens/new-controls-issues.spec.ts:148 "signing in, a project made with its units, the lists, the bye-laws, signing out"; screens/signin.spec.ts:19 "V1: each person sees only their own projects, even by typed address" | covered (Sign out of the projects page is pressed only in signin.spec.ts, with the earlier screen chosen; the page is the same one) |
| 188 | Sign in | none | screens/new-controls-issues.spec.ts:148 "signing in, a project made with its units, the lists, the bye-laws, signing out" | covered |
| 189 | Page for a project that cannot open | none | screens/new-controls-issues.spec.ts:117 "a project whose answer is damaged says so, and opens on Try again" | covered |
