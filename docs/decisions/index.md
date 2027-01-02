---
id: DECISIONS-INDEX
title: "Decision index"
type: index
status: living
owner: Prakash
updated: 2027-01-02
summary: "One line per decision record, generated from the decision log by `just decision-index`. Read this first; open a record in the log only when it bears on the work."
---
# Decision index

Generated from `docs/decisions/decision-log.md`; do not edit by hand. "Superseded by" is taken from
later records that say "Supersedes D-n" and may not show a record that is superseded only in part.

| Decision | Date | Title | Superseded by |
| --- | --- | --- | --- |
| D-017 | 2026-12-06 | The main branch is guarded by our own checks, because the host's free plan does not lock a private repository | D-113 |
| D-018 | 2026-12-06 | The `packs/` folder is added to the paths of work package B0.1 |  |
| D-019 | 2026-12-06 | On Windows the core is built with Microsoft's C++ tools from Visual Studio Community, under its licence for an individual |  |
| D-020 | 2026-12-06 | "Apache-2.0 WITH LLVM-exception" passes the licence check |  |
| D-021 | 2026-12-06 | The Blue Oak Model License 1.0.0 joins the Allowed group | D-022 |
| D-022 | 2026-12-06 | BlueOak-1.0.0 leaves the Allowed group. Two named build-tool packages are let through instead. Supersedes D-021. |  |
| D-023 | 2026-12-06 | The guards of B0.1 are tightened after the independent review |  |
| D-024 | 2026-12-07 | The owner's acceptance of B0.1 is carried out by Claude on the owner's computer |  |
| D-025 | 2026-12-07 | Owner decisions after the re-check of B0.1 |  |
| D-026 | 2026-12-07 | B0.2 geometry layer: specification changes approved with the plan |  |
| D-027 | 2026-12-07 | B0.2 offsets are polyline offsets: each segment moved parallel, neighbours cut or extended to meet |  |
| D-028 | 2026-12-08 | B0.2 setback checks simplified; hard arc cases refused, never answered wrongly |  |
| D-029 | 2026-12-08 | B0.2 offsets are moved lines; the time-ordered engine kept for polyline offsets only |  |
| D-030 | 2026-12-08 | B0.3 project model: paths widened, owner answers, and the plan's design choices |  |
| D-031 | 2026-12-09 | B0.3 independent review: readings of the rules for the model |  |
| D-032 | 2026-12-09 | "Speed" becomes a required pipeline job (backlog 13) |  |
| D-033 | 2026-12-09 | B0.4 choices made on the owner's standing instruction: AWS Mumbai, Cognito, the server's building blocks, and how the package proceeds without his accounts | D-037 |
| D-034 | 2026-12-09 | cffi, under MIT-0, is let through the licence check by name |  |
| D-035 | 2026-12-09 | The test deployment runs wholly on Lightsail, with its known weakness; production moves to RDS and ECS |  |
| D-036 | 2026-12-09 | The database's cross-account functions, as built; the worker gets its own role |  |
| D-037 | 2026-12-09 | Google Cloud replaces AWS for hosting and sign-in |  |
| D-038 | 2026-12-09 | The test deployment waits until there is a screen to use; B0.5 starts with B0.4 in review |  |
| D-039 | 2026-12-09 | The browser plan is confirmed after review; four additions; strict rules for reusing the earlier desktop project |  |
| D-040 | 2026-12-10 | The approved workspace layout replaces the floating dock | D-172 |
| D-041 | 2026-12-10 | Building services move to the end of the web application; structure stays in B4 |  |
| D-042 | 2026-12-10 | Every tool on the approved screen has a phase; the command register becomes plan section 9.9 |  |
| D-043 | 2026-12-10 | B0.5 specification changes: paths, layer tree, DXF survey, command count, local coordinates |  |
| D-044 | 2026-12-10 | B0.5 libraries and services: React with our own components, Zustand, idb, MapLibre, Three.js, Photon address search | D-172 |
| D-045 | 2026-12-10 | Every control is an AI tool; a command line shows every action |  |
| D-046 | 2026-12-10 | Outside assistants connect from B1, through the user's own subscription |  |
| D-047 | 2026-12-10 | Renders come from image models guided by our own 3D view; the heavy renderers leave the plan |  |
| D-048 | 2026-12-10 | B0.5 signs in through a test harness until the sign-in service is deployed |  |
| D-049 | 2026-12-10 | B0.5 reads DXF with a narrow reader of our own, not the `dxf` crate |  |
| D-050 | 2026-12-10 | Module D additions to the core's entry point, and the zoom used for check V7 |  |
| D-051 | 2026-12-10 | Module C choices: browser tests, test sign-in, automation surface, unsent work |  |
| D-052 | 2026-12-10 | Check V15 counts every worker that ran with the old project, not one worker in all |  |
| D-053 | 2026-12-10 | The core measures for the plan view, and works out the footprint total when asked |  |
| D-054 | 2026-12-10 | A drag on the screen becomes the values of one command; the core computes everything from them |  |
| D-055 | 2026-12-10 | Fixes from the independent review: undo names its target, one tab sends, units, sign-in default |  |
| D-056 | 2026-12-10 | Leaving a project sends every change first and purges nothing; showing lengths in feet waits |  |
| D-057 | 2026-12-10 | The 3D and plan views lower their resolution while moving, only when frames are slow (V19) |  |
| D-058 | 2026-12-10 | How tests are re-run during a work package |  |
| D-059 | 2026-12-10 | Frame times in V10 and V19 are read as whole screen frames |  |
| D-060 | 2026-12-10 | V19's smoothness is judged with a graphics card; the pipeline checks the rest |  |
| D-061 | 2026-12-10 | Everything is built and tested locally; the cloud comes only at a phased go-live |  |
| D-062 | 2026-12-10 | The project information form offers only what the screen applies |  |
| D-063 | 2026-12-10 | A frame budget is read in whole screen frames: 16.7 ms is one, 33 ms is two (corrects D-059) |  |
| D-064 | 2026-12-10 | Firefox's 3D drawing in V20 is judged on a real computer; the pipeline checks the rest |  |
| D-065 | 2026-12-10 | The tracing test waits for the map to show the pin before working out where to click |  |
| D-066 | 2026-12-10 | Work is tested by module and by area; the complete suite runs once per package; packages merge module by module |  |
| D-067 | 2026-12-10 | A permanent local PostgreSQL 18 database, set up as Cloud SQL will be (B0.10) |  |
| D-068 | 2026-12-10 | The local database lives inside the application folder (supersedes part of D-067) |  |
| D-069 | 2026-12-10 | The element register is a read model of the history, updated at every change (B0.11) |  |
| D-070 | 2026-12-10 | Element properties are staged by level of development, from our own catalogue; nothing blocks design (B0.11) |  |
| D-071 | 2026-12-10 | Units are chosen when a project is set up; drawings show metres to two decimals and feet and inches with their marks (supersedes D-056 point 2) |  |
| D-072 | 2026-12-10 | Catalogue version 2: every family of the element library, family-specific requirements, grids, shafts and cores, and building services by discipline |  |
| D-073 | 2026-12-10 | Space planning comes before the rule engine: a space-type library in B0.11, and a new package B0.12 for programme, adjacency and grid-aligned room layout |  |
| D-074 | 2026-12-10 | The catalogue is modular and layered; the process and the remaining specifications are reworked before more is built |  |
| D-075 | 2026-12-10 | The plan is amended for D-069 to D-074 |  |
| D-076 | 2026-12-10 | The application is built from isolated modules, each with a contract card; the whole plan is reworked into them |  |
| D-077 | 2026-12-10 | The commit check tests by module, from a module register |  |
| D-078 | 2026-12-10 | The six specifications are in modular form; the module map covers every phase |  |
| D-079 | 2026-12-10 | The owner's answers to the five open points of D-078 | D-108 |
| D-080 | 2026-12-10 | The commit check follows every dependent and tests modules that import each other together (corrects D-077) |  |
| D-081 | 2026-12-10 | B0.12 approved; the owner's try-outs B0.5 V18 and B0.10 V5 done on his delegation |  |
| D-082 | 2026-12-10 | A commit of documents alone runs the pack check |  |
| D-083 | 2026-12-10 | B0.5 merges with the process branch; the close-out records travel with B0.11 |  |
| D-084 | 2026-12-10 | The catalogue's layer file format |  |
| D-085 | 2026-12-10 | The tracing test waits for the ground-pixel figure |  |
| D-086 | 2026-12-10 | The local database's passwords were pushed by mistake, and changed |  |
| D-087 | 2026-12-10 | The IDS files, and how they are checked |  |
| D-088 | 2026-12-11 | Property values on the model, and their commands |  |
| D-089 | 2026-12-11 | How the level engine reads targets, stages and questions |  |
| D-090 | 2026-12-11 | One function to show and one to read every value; one home for each unit choice |  |
| D-091 | 2026-12-11 | The register row is built by the core; the boundary carries module codes |  |
| D-092 | 2026-12-11 | The register's tables are written only through guarded database functions; agents have no database login |  |
| D-093 | 2026-12-11 | How the server keeps the register: in the command's transaction, behind a savepoint; modules C2 and C3 built together |  |
| D-094 | 2026-12-11 | The state hash costs what a change touches, not the model's size |  |
| D-095 | 2026-12-11 | The catalogue library: layers checked by the core before they are stored, kept in versions |  |
| D-096 | 2026-12-11 | The local register check and rebuild |  |
| D-097 | 2026-12-11 | The Properties panel's levels, questions and units: the core shows and reads, the screen draws |  |
| D-098 | 2026-12-11 | The Elements table is a tab of the Properties panel, reading the stored register |  |
| D-099 | 2026-12-11 | The register's agent tools are definitions beside its routes; the close's integration checks |  |
| D-100 |  | The owner's catalogue review: the project's catalogue is what the project has; checks are references, not limits |  |
| D-101 |  | B0.11 closes; the owner's try-out waits for a fuller application; the model's geometry guards stay |  |
| D-102 |  | B0.12's plan: tools brought forward, the circulation rule, and the planning choices |  |
| D-103 | 2026-12-12 | The Fable 5.2 plan is adopted and folded into our own plan |  |
| D-104 | 2026-12-12 | Order of work: repairs and the owner's try-out first, then the core rebuilt once, then rules |  |
| D-105 | 2026-12-12 | Project isolation is forced on every table, and stays forced as the model grows |  |
| D-106 | 2026-12-12 | Instructions: what a person types or says is an instruction; text inside content is information |  |
| D-107 | 2026-12-12 | Acceptance: built and checked work is complete; only the owner's hands-on try-out stays pending |  |
| D-108 | 2026-12-12 | The Delhi rule sheet and the connection for outside assistants leave B0 |  |
| D-109 | 2026-12-12 | Our own sweep-and-clip geometry kernel is the primary kernel, after a trial |  |
| D-110 | 2026-12-12 | Office accounts, share links and working together come at the very end |  |
| D-111 | 2026-12-12 | The licence stays "proprietary and confidential"; the repository stays public |  |
| D-112 | 2026-12-12 | Corrections to the Fable 5.2 plan, found against the code and the decision log |  |
| D-113 | 2026-12-12 | The host's ruleset now guards the main branch |  |
| D-114 | 2026-12-12 | Clarifications to the adoption, found by the independent review of the folded plan |  |
| D-115 | 2026-12-12 | B0.14 refuses projects saved in the old format, superseding D-102 item 7 from B0.14 |  |
| D-116 | 2026-12-12 | B0.13 and B0.14 scope and module ownership, settled while writing their specifications |  |
| D-117 | 2026-12-12 | Project data and the template library: every record keyed by account and project, a read-only library pinned per project, saving as a new template |  |
| D-118 | 2026-12-12 | The plan is the application core build plan, phased; a phase ends only after a period of real use |  |
| D-119 | 2026-12-12 | Faults found by walking the try-out scripts; the space-planning blocker is repaired first in B0.13; screen tests use only what a person can do |  |
| D-120 | 2026-12-12 | B0.13 is split: isolation and project data first, then the try-out repairs and the owner's sitting as B0.18 |  |
| D-121 | 2026-12-13 | Claude may run a package's try-out in the browser; no cap on packages waiting; usual floor-to-floor height 3 m; Properties in the left dock, a smaller view cube, Figures on demand | D-172 |
| D-122 | 2026-12-13 | B0.13 plan approved with four corrections; units chosen once; rooms drawn by hand; 3D pan; component records only when made; saving in the background; development freedom |  |
| D-123 | 2026-12-13 | B0.13 module A: one test's set-up follows R6; leftover layer rows of deleted projects removed by the forcing migration |  |
| D-124 | 2026-12-14 | B0.13 closed: the specification describes what was built |  |
| D-125 | 2026-12-14 | The owner's choices for B0.18 and B0.14 |  |
| D-126 | 2026-12-14 | A scale system for views and sheets |  |
| D-127 | 2026-12-14 | B0.18 started: plan approved; open points of the specification decided |  |
| D-128 | 2026-12-14 | B0.18: a flat view cube; the screen-test scan's lists |  |
| D-129 | 2026-12-14 | B0.18 build choices: levels, retired inch fraction, test changes the owner's rules require, a Name field |  |
| D-130 | 2026-12-14 | B0.18 decisions taken while building, trying out and closing |  |
| D-131 | 2026-12-18 | A lean pipeline: one local run, one GitHub run, fewer pull requests, prepared models for browser tests |  |
| D-132 | 2026-12-19 | B0.14's V36 counts component records; the project and site records stay from creation |  |
| D-133 | 2026-12-19 | B0.14's contract cards of `core.graph` and `core.authority`, corrected after a fresh review and approved |  |
| D-134 | 2026-12-19 | B0.14's undo steps back through the branch, whoever made the change |  |
| D-135 | 2026-12-19 | B0.14's catalogue upgrade moves the layer versions; the standard bundle stays the project's |  |
| D-136 | 2026-12-19 | B0.14's pin at creation: the set-ups of four older server tests follow it; one pull request for T11's server modules |  |
| D-137 | 2026-12-19 | B0.14's projects made before pins are pinned to what they already use, when a person next opens them |  |
| D-138 | 2026-12-19 | D-137 corrected: a project made before pins keeps its own newest layer too |  |
| D-139 | 2026-12-19 | B0.14's hosted authority: the order kept by the option's lock and asserted by the insert; texts and undo steps kept beside the history |  |
| D-140 | 2026-12-20 | B0.14's page: asks the core only about what a change names; sends the base; names its engine first |  |
| D-141 | 2026-12-20 | B0.14's old crates deleted: what moved, what was renamed, how the fixtures were checked |  |
| D-142 | 2026-12-20 | B0.14's try-out: an old project is refused with its message; what was found and decided |  |
| D-143 | 2026-12-20 | V21 of B0.14 met in substance, by the owner's decision |  |
| D-144 | 2026-12-20 | The packages waiting in review from earlier sessions are settled, except what waits for go-live |  |
| D-145 | 2026-12-20 | A check that waits only for go-live never holds back later work |  |
| D-146 | 2026-12-20 | The order after B0.6 is kept: B0.8, B0.15, B0.7, B0.9 |  |
| D-147 | 2026-12-20 | B0.6's specification revised to the plan: Uttar Pradesh only, by category, building type and area |  |
| D-148 | 2026-12-20 | Checks that need the owner's API key wait like go-live checks; every agent also runs through connectors; B0.8 kept in its place |  |
| D-149 | 2026-12-20 | Housekeeping after the folder audit: clean-up guards, a short status page, a one-pass plan review and a close retro |  |
| D-150 | 2026-12-20 | Productivity first: a plan-to-model stage after B0, agent parity, and a lighter process |  |
| D-151 | 2026-12-21 | One actor, one tool at a time; agents in parallel under a supervisor; nothing crashes the whole |  |
| D-152 | 2026-12-21 | Unfinished work is never dropped without the person's yes; a requested tool waits in a queue |  |
| D-153 | 2026-12-21 | Checks only the owner can make wait like key and go-live checks |  |
| D-154 | 2026-12-21 | B0.8 revised at its start: the report built from sections, on what exists now |  |
| D-155 | 2026-12-21 | Pillow allowed on the server for now; the PDF moves into the core with the report redesign |  |
| D-156 | 2026-12-21 | Governing bye-laws: one database in the background, chosen by the site's location, referenced by every governed element |  |
| D-157 | 2026-12-21 | The two lock-release timing tests run only in the pipeline's Speed job |  |
| D-158 | 2026-12-21 | The browser tests that expected work to be dropped now expect it kept, as D-152 says |  |
| D-159 | 2026-12-21 | B0.8 revised a second time: the architect's report, its PDF written by the core |  |
| D-160 | 2026-12-22 | B0.8 revision 2: two more expected values change with the architect's report |  |
| D-161 | 2026-12-22 | Claude runs V14 of B0.8 for the owner; the report gains its rooms |  |
| D-162 | 2026-12-22 | B0.20: the bye-law values follow the orders of 2025 and 2026; the authority is proposed from the pin and confirmed by a person |  |
| D-163 | 2026-12-22 | B0.20: a better outline and the full list of authorities; one command changes what governs |  |
| D-164 | 2026-12-22 | B0.20: the bye-law database has a page of its own, and no control attaches or detaches a sheet |  |
| D-165 | 2026-12-22 | B0.21: labels on the plan are annotations, off until switched on; older tests switch them on |  |
| D-166 | 2026-12-22 | B0.7 is a supervised team of agents on our own queue; the plan's engine passed its trial and stays the way back |  |
| D-167 | 2026-12-22 | B0.21: the messages on the plan say "element", not "block" |  |
| D-168 | 2026-12-22 | B0.7: how the team of agents runs on the server, in what the specification left open |  |
| D-169 | 2026-12-22 | B0.7: what the server's review changed |  |
| D-170 | 2026-12-22 | B0.7: how a person's own assistant is connected |  |
| D-171 | 2026-12-22 | The page is always whole and still, and a project opens on the plan alone |  |
| D-172 | 2026-12-23 | Repairs before new parts: bye-law accuracy, the agents, then the screen foundation | D-191 |
| D-173 | 2026-12-23 | Uttar Pradesh sheets version 3, and whether a use is permitted |  |
| D-174 | 2026-12-23 | Changed expectations of the core's rule list, left out of D-173 |  |
| D-175 | 2026-12-23 | The agent repairs, and the tests they change |  |
| D-176 | 2026-12-23 | The drawings of the screens, and what they settle |  |
| D-177 | 2026-12-23 | What an agent may say, and what Discard asks |  |
| D-178 | 2026-12-23 | The standard parts are our own; Base UI waits |  |
| D-179 | 2026-12-23 | The core build plan is brought in line with the decisions, and is kept so |  |
| D-180 | 2026-12-23 | The one layout as built, and the tests it changes |  |
| D-181 | 2026-12-23 | The options side by side, the check of pictures, and how the built screens stand to their drawings |  |
| D-182 | 2026-12-23 | Every figure in the project's units, a finger on the view cube, and a late hand-over of the sign-in |  |
| D-183 | 2026-12-23 | How B0.15 reads a brief, and what of the register it leaves for later |  |
| D-184 | 2026-12-24 | The self-audit's specification is revised to what is built |  |
| D-185 | 2026-12-24 | Undoing the newest change gives back exactly what stood before it |  |
| D-186 | 2026-12-24 | Saved states are written smaller, and an agent never pronounces the verdict |  |
| D-187 | 2026-12-24 | The issues on the screen, and a project that does not open |  |
| D-188 | 2026-12-24 | The trials of B0.16, and the rule by which the layout solver is chosen |  |
| D-189 | 2026-12-24 | The layout solver is our own packer, in the core |  |
| D-190 | 2026-12-24 | The end of B0: the two guards, the rehearsal and what it changed | D-191 |
| D-191 | 2026-12-25 | B0 is made solid before B1: a new screen, real agents, the rules reviewed again |  |
| D-192 | 2026-12-25 | The owner's own Claude plan behind the gateway, on his computer only |  |
| D-193 | 2026-12-25 | What the first real runs changed in the agent team |  |
| D-194 | 2026-12-25 | Rooms that overlap are a note, and an approval holds for the state it was given for |  |
| D-195 | 2026-12-25 | What counts as a verified value of the Uttar Pradesh bye-laws |  |
| D-196 | 2026-12-25 | The owner chose the new screen: desktop option C, with the cloud option C as its reference |  |
| D-197 | 2026-12-25 | What is new on the new screen has a package of its own, B0.27 |  |
| D-198 | 2026-12-25 | The owner approved prototype C2, with changes |  |
| D-199 | 2026-12-25 | What the chat shows when no AI is connected |  |
| D-200 | 2026-12-26 | One pull request at a time, and the rest of the row merged as one |  |
| D-201 | 2026-12-26 | An answer to an open question of the bye-law belongs to the project's own record |  |
| D-202 | 2026-12-27 | The three sittings of B0's exit test may follow each other on one day |  |
| D-203 | 2026-12-27 | The boundary of the plot can be drawn and corrected by hand |  |
| D-204 | 2026-12-28 | How a person's AI key, its cost, other people's tools and a deleted talk are kept safe |  |
| D-205 | 2026-12-28 | Claude makes the checks of B0 that were left to the owner, and may use a key for a few of them |  |
| D-206 | 2026-12-28 | Research finds a bye-law with a web search, and reads it itself |  |
| D-207 | 2026-12-29 | The floor area ratio by slabs, and the version numbers held by old tests |  |
| D-208 | 2026-12-29 | A person's key may pay for the search of a bye-law |  |
| D-209 | 2026-12-29 | How the last checks of B0 are counted: the reference plots, the model that passed, and what still waits |  |
| D-210 | 2026-12-31 | Five checks of B0.24, written for the prototypes, are asked of the screen that was built |  |
| D-211 | 2026-12-31 | A third reading of the bye-law, sheets of version 6, and no question to an authority |  |
| D-212 | 2026-12-31 | The repairs before the close of B0: honest figures, a refused request, large pages, a chat test |  |
| D-213 | 2027-01-02 | Release 1 is a desktop application, made of B1 and the drawing part of B2 |  |
| D-214 | 2027-01-02 | The go-live gates become release gates for a desktop, and the rest waits for hosting |  |
| D-215 | 2027-01-02 | Bye-laws are one state set and the differences of an authority |  |
| D-216 | 2027-01-02 | Real building elements first, and a grid that follows the structure |  |
| D-217 | 2027-01-02 | How floors are laid out, and what a plan must pass |  |
| D-218 | 2027-01-02 | Documents are made on request, and the person chooses what is in them |  |
| D-219 | 2027-01-02 | What counts as done, and who checks |  |
| D-220 | 2027-01-02 | Built in the cloud, several packages at once, on the real database |  |
| D-221 | 2027-01-02 | No work twice, every repair with an end, one approval for the plan |  |
| D-222 | 2027-01-02 | The tests of the commit check follow D-221, and the real database is part of "Tests" |  |
| D-223 | 2027-01-02 | How the unsteady tests are mended, and which documents count as code |  |
| D-224 | 2027-01-02 | A read-only key reads GitHub's settings every night, and a merge trusts a fresh reading |  |
| D-225 | 2027-01-02 | B1.22 and B1.3 begin before the owner's last looks at B1.31 |  |
| D-226 | 2027-01-02 | A share of 0 that can be bought stands where the sheet gives nothing above the base |  |
| D-227 | 2027-01-02 | The named old tests may be changed, and no certificate is bought |  |
| D-228 | 2027-01-02 | The server stands in layers, and its frame alone knows every module |  |
| D-229 | 2027-01-02 | The window is Tauri, the database is our own build, and the data folder keeps its own address |  |
| D-230 | 2027-01-02 | A page's core reads the server's own text, and a project brings its earlier catalogue |  |
