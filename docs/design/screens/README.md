---
id: DESIGN-DRAWINGS
title: "Drawings of the screens"
type: instructions
status: living
owner: Prakash
updated: 2026-12-24
summary: "The approved drawings of the screens, as live pages on the application's own tokens. A screen is done when it matches its drawing."
read_when: "Before changing a screen that has a drawing here."
---
# Drawings of the screens

Open a page in a browser. It opens dark; add `?theme=light` to its address for the light theme. The figures are samples: the test plot F2, 30 by 40 m, under the test sheet `TEST-A`.

| Set | Page | What it settles |
| --- | --- | --- |
| Workspace | `01-workspace.html` | Left: what you have. Right: Rules or Reports, above Arcazar AI. No panel covers another. |
| Plot entry | `02-plot-entry.html` | The open site tool takes the place of the browser. One green button ends it. |
| Edges | `03-edges.html` | The edges as a list with the same numbers as the plan. |
| Rules | `04-rules.html` | First whether the use is permitted, then each limit with its figure and clause. A broken limit comes first. |
| Arcazar AI | `05-ai-panel.html` | Who is working on what, what it has used, and Stop always in sight. |
| Option comparison | `06-option-comparison.html` | The options side by side, with the same rows. |
| Team | `07-team.html` | What each agent does and may do, in plain words. |
| Programme | `08-programme.html` | One table, one total. |
| Importing a list | `12-programme-import.html` | What was read, what waits for an answer, what would change; nothing before Apply (B0.15). |
| Area targets | `13-programme-targets.html` | Target, drawn, difference and a word for each; orange is not used, since no rule is broken (B0.15). |
| A room opened | `14-programme-room.html` | Every field of one room, under its row (B0.15). |
| A programme from a brief | `15-programme-brief.html` | Each row with the client's own words; what was assumed and what was not taken; nothing before Keep (B0.15). |
| Reports | `09-reports.html` | The reports made, and whether the design has changed since. |
| Sign-in and projects | `10-sign-in.html`, `10-projects.html` | The same parts as inside a project. |
| Issues | `16-issues.html` | A third tab beside Rules and Reports. The issue opened stands first, with what was found, what was expected and the repair; nothing changes before Keep (B0.9). |
| Ready to submit | `17-ready-to-submit.html` | Broken, missing and not checked, each with its source; advice, never a verdict (B0.9). |
| Standard parts | `11-standard-parts.html` | Every part, in every state. |

`parts.css` holds the standard parts and the layout, on the tokens of `apps/web/src/design/tokens.css`. `frame.js` draws the shared bars and the plan.

**Approved** on 2026-12-23 by Claude, on the authority the owner gave for the questions of this plan (B0.23 log, section 2). The owner may ask for a change at any time.

The four drawings of B0.15 (12 to 15) follow the same approval: Claude, 2026-12-23, on the authority the owner gave.

The two drawings of B0.9 (16 and 17) are approved the same way: Claude, 2026-12-24, on the authority the owner gave for B0.9, B0.16 and B0.17.

**The built screens.** `just pictures` compares each set with its approved picture in `apps/web/tests/pictures/linux`, dark and light. Where a built screen differs from its drawing on purpose, D-181 says so.
