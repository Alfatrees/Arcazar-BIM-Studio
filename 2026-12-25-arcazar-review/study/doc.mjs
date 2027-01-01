// Study only: writes 01-our-screen.md from the inventory, the measures and the click counts.
import { readFileSync, writeFileSync } from "node:fs";
import { text, counts } from "./doc-inventory.mjs";
const J = (f) => JSON.parse(readFileSync(f, "utf8")); const m = { 1440: J("measures-1440.json").states, 1280: J("measures-1280.json").states, 1024: J("measures-1024.json").states };
const clicks = J("clicks.json"), s = J("sample-project.json"); const W = [1440, 1280, 1024];
const row = (label, k) => `| ${label} | ${W.map((w) => m[w][k].freePercent + "%").join(" | ")} | ${W.map((w) => m[w][k].controls).join(" / ")} |`;
const f2 = (x) => x.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const total = clicks.reduce((a, c) => a + c.clicks, 0);
const about = { 0: "Type the name, Create project. Units left as offered.", 1: "Open the Site tab, choose Coordinates, type two numbers, Set the pin; choose Bearings and distances, add a fifth side, type ten numbers, Apply. A four-sided plot takes 3 less.", 2: "Open Rules, choose the authority and the use from two lists, Apply, mark the front, type the road width, mark the rear, choose the area class. The two choices at the end are far down the panel and easy to miss: until they are made the answer is \"Not known if it is permitted here\".",
 3: "Choose Box, type three sizes, place it, choose Select, click it, open Properties, type the floors, choose Element, click it again. Floors must be set before Element: the other order leaves a sketch.", 4: "Open Rules. The bars start " + clicks[4].note.match(/\d+/)[0] + " px down the panel, under the title of the bye-law and four links.", 5: "Architecture tab, Grid, type the bays twice, click in the element, choose Rooms and areas, choose the type from a list, click two corners. Each further room of a new type: 4 clicks.",
 6: "Massing options, Make the options, Compare side by side, Show on the plan, Keep this, and Keep it all the same if there is a warning.", 7: "Open Reports, Make report, PDF. The making itself takes some seconds.", 8: "Open the pop-up of the Program group, choose Area targets. It then covers the plan.", 9: "One button in the status bar." };
const rooms = s.rooms.map((r) => `| ${r.level} | ${r.name} | ${f2(r.area_m2)} |`).join("\n");
const lim = (r) => r.limits.map((l) => `| ${l.label.replace("m2", "m²")} | ${f2(l.used)} | ${f2(l.limit)} | ${l.outcome === "pass" ? "Within the limit, unverified" : "Over the limit, unverified"} | Clause ${l.clause} |`).join("\n");
const cmp = s.programme_comparison.comparison; const STAND = { met: "Met", over: "Over", under: "Under", not_drawn: "Not drawn" };
const md = `# The present screen of Arcazar BIM Studio

Study for the three prototypes (B0.24, step 1). Made on 2026-12-25 by walking the running application on a throwaway test server, at 1440x900, 1280x800 and 1024x768. ${Object.keys(m[1440]).length} states were photographed at each size, in \`screenshots/current/\` (the name says the state, the width and the theme). Nothing in the repository was changed.

How to read it: figures on the plot, the rooms and the rules are the core's own answers. "How often" and "words or icon" are this study's judgement, not a measurement. The agents' answers come from the application's scripted test model: the figures and rule checks in them are real, the sentences are fixed.

## In short

- The register holds ${counts.registered} controls: ${counts.works} work today, ${counts.planned} are planned. A further ${counts.extra} rows on the screen are not in the register. Many of the ${counts.works} are the same thing twice or more: they come to about 73 different things.
- With the ordinary panels open, about ${m[1440]["02-project-with-model"].freePercent}% of a 1440x900 screen is left for the drawing, and the plot itself fills under 3% of the screen, because the plan opens too far out.
- With every panel open it is ${m[1440]["52-everything-open"].freePercent}%, and ${m[1440]["52-everything-open"].controls} controls are on screen at once.

## 1. Inventory
${text}
### Keys, all together

Ctrl+Z undo. Ctrl+Y or Ctrl+Shift+Z redo. F2 command line. F4 panels away and back. Esc leaves View only, discards an unfinished drawing (twice) or clears the choice. On the plan: arrows pan, or nudge what is chosen; + and - zoom; Enter closes an outline; Backspace takes back a corner; Delete deletes. On a handle: arrows change it. In 3D: arrows turn, Shift with arrows pans, + and - zoom. There is no key for any drawing tool, for any panel, or for Fit. Ctrl K is printed only on the planned command search.

## 2. Panels

Sizes are at 1440x900. Every panel has a black header with its name or tabs, Minimise and Close, and a corner to resize it (200 to 560 wide, 120 to 720 high). Left panels are 280 wide, right panels 320, with 8 between things.

| Panel | Typical size | What is in it | States |
|---|---|---|---|
| Browser (left, open at the start) | 280 x 352 to 480 | Search views; a tree: Views, Plans (Ground), 3D views (South-east); upper levels greyed "B2" | 6 rows in a panel up to 480 high, so mostly empty |
| Layers (left tab) | same | Solo, Set, All; Site and landscape (Map, Boundary and survey, Envelope); Annotation and sketches (Bubbles and boxes, Free shapes); Elements; an eye on each | on, off, solo |
| Properties (left tab) | same; the full content of an element is ${m[1440]["05-properties-element"].scroll.find((x) => x.panel === "left")?.full ?? 471} high | Kind, Name, Width, Depth, Rotation, Floors, Floor-to-floor height, Height, Footprint, Built-up area, Level reached, Target, a question the core needs answered, Change with AI | "Nothing is selected. Pick an object on the plan to see its values."; element; room (Kind, Name, Area); sketch |
| Elements (tab in Properties) | content 3,728 high | Needs input; every object with its fields and a Confirm | one long list |
| Planning checks (left, opens by itself) | 280 x 360; content 471 | Preferred and Required findings on the layout, one paragraph each | none, findings, "could not check" |
| Figures (left) | 280 x 304 | Plot area, Footprint, Built-up area, Coverage, Floor area ratio; limits of coverage, built-up area, height | "No plot yet"; limits on or off |
| Site tool form (left, while a site tool is on) | 280 x 104 to 317 | One of: Search an address, Coordinates (latitude, longitude), Drop pin, North (angle), Trace (corners), Sides and angles, Bearings and distances (start, a table of sides), DXF (file, outline, units), Move plot (east, north), Project information (name, unit system, length unit, digit grouping) | Apply is dim until the form is complete; closing error shown |
| Rules (right) | 320 x 505; content about 4,040, eight times the panel | Bye-law in force; Change authority or use; database; two folds; permitted or not; Limits with bars; Buildable area; Plot edges (role, road width); Site facts; Rules for this plot; Values (64) | no bye-law: the choosing form; permitted, not permitted, not known; within, over; unverified |
| Reports (right tab) | 320 x 191 | A sentence, Make report, the reports made, PDF, Spreadsheet | "No report yet. Make one of the current option."; being made; Ready; failed |
| Issues (right tab) | 320 x 127 to 505 | Three tabs: Issues (Look now), Ready to submit (Broken, Missing, Not checked; content over 5,000 high), Repairs | "No open issues."; "No repairs yet." |
| Arcazar AI (right, open at the start) | 320 x 207, up to 450 | Work: ask box, four starters (Massing options, Programme from a brief, Broken rules, Report), the run, Earlier work. Team: eight agents, Add an agent, Connect an assistant. Log: one agent's steps | empty, form, working, ready to choose, finished, stopped, could not finish |
| Compare options | ${m[1440]["58-ai-compare-options"].overlays.find((o) => o.name === "compare").box.slice(2).join(" x ")} | A picture and a column for each option: Rules, Asked for, coverage, built-up area, height, elements, floors, Look at this, Keep this | covers the plan |
| Command line (bottom, F2) | 808 x 180 | Everyone, People, Agents; time, who, plain words, Exact form, result | long; some rows still show a code name such as "rules.attach" and "space.link" |
| Programme (a view, in the window) | 808 x 720 | Four tabs: Area schedule, Room list, Area targets, Adjacency matrix | "Reading the programme…"; no programme: a template or start empty |
| Window bar (bottom left of the window) | 382 x 36 | 1:504, Ground, Shaded, Fit, Snap on, Annotations, gear | 3D: Shaded, Fit, All levels |
| Tool options (top of the window) | 538 x 38 and 630 x 34 | Box, Bubble, Room, Grid fields | only while the tool is on |
| Settings (own page) | full | Appearance (theme, density, motion, annotations), Units, Account, Notifications, Model and keys, Limits and usage | |
| Projects, Bye-laws, Sign in (own pages) | full | see 1b | |

## 3. Messages, notices and states

| When | Words on screen | Where |
|---|---|---|
| At rest | "Ready." | Status bar, left |
| A tool is on | "Box: type a width and depth, then click the plan to place." and one such sentence for each tool | Status bar, far from the pointer |
| Something is chosen | "Selected Garden pavilion: drag it or its handles, or type in Properties." | Status bar |
| Unfinished drawing, another tool chosen | "Next: Box. Finish the corners with Enter, or discard it." with Discard and Clear the queue | Status bar |
| Esc on an unfinished drawing | "Press Escape again to discard 3 corners." then "Discarded …" | Status bar |
| Nothing to take back | "Nothing to undo." | Status bar |
| Rooms before there is an element | "Rooms stand on the floors of an element. Select a sketch with floors and use Promote to, Element." | Top of the window |
| Saving | "Saved", "Saving…", "Offline: 3 unsent", "Offline: 3 unsent, retrying soon", "Not saved yet: 3 unsent, retrying soon", "Sign in again to save" | Top bar |
| Loading | "Reading the programme…" | In the panel |
| Empty | "No site pin yet", "No plot yet", "Nothing is selected…", "No open issues.", "No repairs yet.", "No report yet…" | In the panel |
| Fault in one panel | "This panel stopped working." | In the panel; the rest goes on |
| No server | "The server cannot be reached. Trying again." | Notice |
| Rule kept, broken, unknown | "Within the limit, unverified"; "Over the limit, unverified"; "Not known if it is permitted here: Enter the area class…" | Rules, Figures |
| Value nobody has checked | "Unverified: Envelope, Ground coverage, Built-up area, Height" | Written across the plan, over the rooms |
| Layout finding | "Required: Dining needs daylight and has no outside wall" | Planning checks |
| Run | Working, Stopping, Ready for you to choose, Kept, Discarded, Finished, Stopped, Could not finish | Arcazar AI |
| Proposal waiting | "2 options were made. Both options are ready. Compare them, and keep one." | Arcazar AI only: nothing elsewhere shows that a choice is waiting |
| Keeping with a warning | "Look at this before you keep it:" and Keep it all the same | Arcazar AI |
| AI cannot start | "No AI model is set up yet…"; "Your last changes are still being saved. Try again in a moment." | Arcazar AI |

The words for being offline, signed out, without a server, a stopped panel, a missing AI model, and a run that is stopping, stopped or failed were read in the application's code; those states were not brought about in the walk. The others were seen on screen or in the walk's recorded text, except the Esc and undo messages, also from the code.

## 4. What covers what

The four fixed bars take 164 px of height at every size: top bar 40, tabs 32, tools 64, status 28. That is 18.2% at 900 high, 20.5% at 800 and 21.4% at 768.

Share of the whole screen left for the drawing: the window, less every panel, bar and chip over it, counted on a 4 px raster. The last column is the controls on screen at the three sizes.

| State | 1440x900 | 1280x800 | 1024x768 | Controls on screen |
|---|---|---|---|---|
${row("Empty project", "01-empty-project")}
${row("Project with a model, as it opens", "02-project-with-model")}
${row("An element chosen, Properties open", "05-properties-element")}
${row("Figures open", "08-figures-with-limits")}
${row("Rules open", "09-rules")}
${row("Reports open", "14-report-made")}
${row("Issues open", "15-issues")}
${row("Ready to submit open", "16-ready-to-submit")}
${row("AI team open", "18-ai-team")}
${row("AI options waiting for a choice", "57-ai-run-waiting-for-choice")}
${row("AI options compared", "58-ai-compare-options")}
${row("Command line open", "19-command-line")}
${row("Plan and 3D side by side (both together)", "20-plan-and-3d")}
${row("Programme open (the plan's part)", "23-programme-room-list")}
${row("A group's pop-up with planned tools", "42-planned-group-popup")}
${row("Annotations on", "51-annotations-on")}
${row("Every panel open", "52-everything-open")}
${row("Panels away (F4)", "49-panels-collapsed-F4")}
${row("View only", "50-view-only")}

Below 1,240 px only one side can be open, so at 1024 opening Rules closes the left side. That is why 1024 sometimes leaves a larger share than 1280, which is the worst size. The planning checks panel opens by itself a moment after the rooms are read; every villa state was measured after it had opened. One exception: the pop-up with planned tools at 1024 is from an earlier walk, and has no picture at that size.

What lies on what, at 1440x900 as the villa opens:

- The left column (Browser and Planning checks) covers 280 x 720 of the window, the right column's AI panel 320 x 207.
- The plot is drawn about 160 x 220 px, 2.7% of the screen, though 808 px of width and 720 of height are free between the columns. It could stand about three times as large.
- "Unverified: Envelope, Ground coverage, Built-up area, Height" is written about 295 px wide across the ground-floor rooms and over the grid's lower row of bubbles.
- With Rules open, five edge numbers 1 to 5 join grid numbers 1 to 4 on the same drawing, in the same round shape.
- With annotations on, thirteen numbered labels and a key of 221 x 294 px are added, the key lies over the map credits, and it ends "11 labels have no room here".
- The Program and Compare views cover the plan, so a target cannot be read beside the room it is about.

## 5. Why it is cluttered: causes, the strongest first

1. **Everything is shown for every moment.** The screen does not know what the person is doing. Entering a plot, drawing rooms and choosing an AI option all show the same eight tabs, tools, seven panel buttons, browser, AI box and window bar. ${m[1440]["02-project-with-model"].controls} controls are on screen before anything is clicked, and ${m[1440]["09-rules"].controls} with Rules open.
2. **The same thing has many homes.** Of ${counts.works} working controls, ${counts.dup} can be reached from at least one other place. Rules has four doors, Figures three, Reports four, AI three. Level and snap are each written twice. Each phase added its door and none was taken away.
3. **A full office ribbon for a small tool set.** The frame was drawn for ${counts.registered} controls and ${counts.works} exist. The tools row is 64 px high and, on most tabs, over two thirds empty; Architecture has two tools in it, Manage two. ${counts.planned} planned tools shape the frame of the ${counts.works} that work.
4. **Panels are long documents, not answers.** Rules is about 4,040 px of content in a 505 px panel: the three figures an architect needs (coverage, built-up area, height) sit between the bye-law's title and 64 values set once. Ready to submit has ${s.ready_to_submit.not_checked.length} lines under Not checked, nearly all of them "no person has checked it". Things used once a project have the same weight as things read every minute.
5. **Caution is repeated instead of said once.** The word "unverified" stands beside every limit, in Figures, in Rules, on the plan and in every AI answer. When all values are unverified the mark tells nothing apart, and the orange meant for broken rules is spent on it. A broken limit then looks almost like a kept one.
6. **Panels open by themselves and stay.** Browser, AI and Planning checks are open at the start. The Browser holds six rows in up to 480 px. Nothing closes when its work is done.
7. **The plan opens too far out, and labels do not know about each other.** Grid, edges, rule notes, annotations and map each draw their own marks at one fixed size. So the small plot is hidden by its own labels, which feels like clutter even with panels closed.
8. **Icons alone where words are needed, words where an icon would do.** The ribbon shows bare icons for Element, Room and Area schedule, which nobody can guess, while the window bar spells out Shaded and Snap on.
9. **Guidance is far from the hand.** What to do next is one line at the bottom left, away from the pointer. A person who misses it opens more panels to look for it.

What works well and should be kept: one accent colour; the bars for each limit with the clause beside them; exact fields at the top of the window while a tool is on; F4 and View only; the page never scrolls sideways at any size; keys work on the plan, on handles and in 3D; the person always decides what to keep from the AI.

## 6. The ten most common tasks today

Done through the real screen by a script (\`clicks.mjs\`), counting each click, each field entered as one click and each list choice as two. The choice of the ten is this study's judgement: no record of real use exists.

| | Task | Clicks | Fields typed | How |
|---|---|---|---|---|
${clicks.map((c, i) => `| ${i + 1} | ${c.task} | ${c.clicks} | ${c.fields} | ${about[i]} |`).join("\n")}
| | **All ten** | **${total}** | **${clicks.reduce((a, c) => a + c.fields, 0)}** | |

Tasks 5, 8, 9 and 10 are short. The cost is in 2, 3, 4 and 6, the first hour of a project.

## 7. The sample project (SAMPLE DATA)

This is made-up sample data, not a client and not a real empty plot: real roads run through it on the map. The shape, rooms and brief were invented for the study; every figure below was computed by the core. All of it, with coordinates in metres, is in \`sample-project.json\`.

**Villa at Gomti Nagar**, Lucknow Development Authority, residential, plotted, single unit. Pin ${s.project.pin.latitude} N, ${s.project.pin.longitude} E. Plot corners in metres: ${s.plot.outline_m.map((p) => `(${p.join(", ")})`).join(", ")}. Edge 1 is the front, on a 12 m road; edge 4 is the rear; 2, 3 and 5 are sides. Built-up area class, circle rate 42,000 rupees per m².

| Figure | Value |
|---|---|
| Plot area | ${f2(s.figures.plot_area)} m² |
| Footprint | ${f2(s.figures.footprint_area)} m² |
| Built-up area | ${f2(s.figures.built_up_area)} m² |
| Coverage | ${f2(s.figures.ground_coverage)} |
| Floor area ratio | ${f2(s.figures.far_achieved)} |
| Greatest height | ${f2(s.figures.greatest_height)} m |
| Setbacks: front, sides, rear | 4.50 m, 1.50 m, 4.50 m (clause 3.2.4.1) |
| Buildable area inside the setbacks | ${f2(s.rules.envelope_area_m2)} m² |

Bye-law: Uttar Pradesh Development Authority Building Construction and Development Byelaws 2025, version 3 of the sheet. "Permitted on this plot and road", clause 3.2.1, unverified.

| Limit | Used | Allowed | Result | Clause |
|---|---|---|---|---|
${lim(s.rules)}

Greatest built-up area with purchase: ${f2(s.rules.built_up_area_maximum_m2)} m² (clause 3.2.2.1). Height is on a condition: three storeys at most (clause 4.1.1; clause 3.2.4.1 allows four), with stilts (clause 3.2.3). Not checked by the application: parking, basement, distance between buildings, fire safety certificate.

**The same villa with five floors, to show a broken rule:** height ${f2(s.state_with_a_broken_rule.figures.greatest_height)} m, and 15.00 m is allowed: Over the limit (clause 3.2.3). Built-up area ${f2(s.state_with_a_broken_rule.figures.built_up_area)} m², within the limit.

Masses: Main house 14 x 12 m, 3 floors of 3.20 m; Garden pavilion 8 x 3 m, 1 floor of 3.00 m; sketches "Parking, two cars" 24.20 m² and "Garden court" 14.00 m². Levels of the Main house: Ground 0.00, Level 1 at 3.20, Level 2 at 6.40 (no rooms drawn on it). Grid: bays 5, 4, 5 across (lines 1 to 4) and 4, 4, 4 along (lines A to D).

| Level | Room | Area m² |
|---|---|---|
${rooms}

Planning checks:

${s.planning_checks.map((p) => `- ${p.severity === "required" ? "Required" : "Preferred"} (${p.level}): ${p.message}`).join("\n")}

Programme against the drawing (met within 5%):

| Room | Asked m² | Drawn m² | Stands |
|---|---|---|---|
${cmp.rows.map((r) => `| ${r.name} | ${f2(r.area.target)} | ${f2(r.area.drawn)} | ${STAND[r.area.stands]} |`).join("\n")}
| All of these | ${f2(cmp.all.target)} | ${f2(cmp.all.drawn)} | ${STAND[cmp.all.stands]} |

**The agents** (names and purposes from the application):

${s.agents.map((a) => `- ${a.name}: ${a.purpose}`).join("\n")}

**A typical conversation** (scripted test model; the figures are the core's):

> You: Two massings for the villa, side by side
>
> Supervisor: gives "One element" and "Two elements" to the Massing designer.
>
> Massing designer: Reading what the bye-law allows. Working out where elements can stand. Putting the elements in its option. Checking the rules. "The best place the core found for what was asked."
>
> Option 1, recommended: 1 element, 4 floors of 3.00 m. Floor area 1,024.14 m² of 1,028.00 (99.6%). Coverage 256.04 m² of 337.72. Height 12.00 m of 15.00. Keeps every rule that was checked.
>
> Option 2: 2 elements, 4 floors of 3.00 m. Floor area 804.00 m² (78.2%). Coverage 201.00 m². Height 12.00 m.
>
> Look at this: Element 1 has 4 floors, and the height allowed is on a condition: three storeys at most (clause 4.1.1; clause 3.2.4.1 allows four), with stilts (clause 3.2.3).
>
> Supervisor: "Both options are ready. Compare them, and keep one." Keep this. Discard all.

> You: Explain the rules this option breaks, and try one fix (on the five-floor villa)
>
> Rule adviser: "Height is over the limit: 16.00 m, and 15.00 m is allowed (clause 3.2.3)." Nothing was changed.

> You: We want three bedrooms, about 150 sq ft each, a kitchen and two home theatres. 20% circulation.
>
> Brief reader: Bedroom, 3, 41.81 m². Kitchen, 9.72 m²: no size was given, the library's size M is taken. Store, 2, 8.64 m², from "two home theatres": look at it. Circulation 20.0%.

(The last answer is wrong: home theatres became stores, though the application has a room type "Home theatre". This may be only the scripted model. It shows why the prototypes need a clear "look at this" beside a row.)

## Faults seen on the way (not repaired, outside this study)

- With an element partly outside the setbacks, coverage reads "Over the limit" beside a bar that is only 43% full (168.00 of 386.28 m²).
- The command line shows code names for some actions: "rules.attach", "rules.set_facts", "space.link".
- New project, Open project and Recent projects in the File menu only open the Projects menu; they do not do what they say.
- In the scripted brief run, "two home theatres" is entered as two stores although "Home theatre" is a room type in the application.
`;
writeFileSync("01-our-screen.md", md); console.log(md.length, total);
