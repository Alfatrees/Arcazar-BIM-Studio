---
id: PLAN-08
title: "AI agents, skills and context"
type: plan
section: 8
status: approved
owner: Prakash
updated: 2026-12-12
summary: "The agent loop, agent profiles, Agent Studio, project isolation, context packs, self-audit and repair, outside assistants; agent forms, autonomy tiers T0 to T3, approvals Keep, Confirm and Issue, the instruction boundary, the workflow engine, caps and evaluation"
read_when: "Building the agent runtime (B0.7), isolation (B0.4, B0.13), the self-audit (B0.9) or the repair pipeline (B1)"
source: "Arcazar BIM Studio - Core Development Plan.html, section 08; revised 2026-12-12 to the adopted plan (D-103)"
editable_by_agent: false
---
# 08 AI agents, skills and context

The AI is a design partner in every stage. It works through one loop, you decide how much freedom each agent has, and every project keeps its own sealed context.

The governing rule: **an agent chooses parameters; the core computes; a person decides what matters.**

> **Revised 2026-12-12 (D-103).** The agent system is built in forms, starting with one agent doing one task at a time on one branch (§8.8). Autonomy arrives in tiers T0 to T3 (§8.9). Approvals come in three weights: Keep, Confirm and Issue. What a person types or says is an instruction; text inside content is information (§8.10, D-106). The workflow engine is DBOS Transact with Pydantic AI (§8.11). Caps are in rupees (§8.12). The full agent architecture is in `docs/core-build-plan/15-architecture.md` section 8; every agent workflow, node by node, is in `docs/core-build-plan/16-agent-workflow-graphs.md`.

## 8.1 How an agent works

> **Diagram.** The agent proposes, the kernel and rules check, and you decide.

### What an autonomous run needs

| Need | How the plan provides it |
| --- | --- |
| **Geometry it cannot get wrong** | Solvers and the core place every line. The AI only picks strategies and parameters. No agent tool accepts a coordinate, a polygon or a shape-defining dimension, and a check fails any tool that does. |
| **A compact view of the model** | Agents read summaries and query results, never raw geometry. |
| **Eyes** | After each step the agent receives a rendered image of the plan or model, to catch gross errors that numbers hide. |
| **A referee** | Rule and geometry checks return the exact failure, not a pass or fail. |
| **A scoreboard** | An evaluation suite of test briefs and sites, graded by the core, scored the same way after every change to a prompt, a skill or a model (§8.13). |
| **Limits** | A budget of time and AI usage on every run, in rupees, with clear stopping conditions. It is checked before each model call. Reaching it pauses the run with a card and never kills it (§8.12). |
| **Somewhere to run** | Long runs execute on the server as durable workflows (DBOS Transact, from B0.7, §8.11). They survive a closed browser or a server restart and report progress. |
| **A record** | Every step is a command on the run's branch, and every model call and tool call is written to our own journal tables (run, model call, tool call, approval), so a run can be replayed, branched or undone. |

## 8.2 Agent profiles

### The eleven profiles: where each works, what it proposes, what checks it

| Agent | Works at | Proposes | Checked by |
| --- | --- | --- | --- |
| **Brief** | S1 | Space programme, areas, adjacency needs, missing questions | Space standards in the project-type pack |
| **Site** | S2 | Context import, rule sheet research with sources, setbacks, envelope, FAR and coverage limits | The confirmed rule sheet |
| **Planning** | S3 to S5 | Bubble arrangements, block layouts, floor plans | Areas against programme, adjacency, circulation rules |
| **Codes** | Every stage | Nothing. It reports each rule passed or failed, with the clause. | Rule pack version in force |
| **Library** | S8 | The nearest matching type from the library first, then an adapted or newly composed one, to match a description or a budget | Composition schema and material library |
| **Structure** | S5, S9 | Grid, first-pass member sizes, core positions | Span and load rules. The engineer's design governs. |
| **MEP** | S5, S9 | Shaft sizes, riser positions, first-pass routes | Clearances and clash detection |
| **Cost** | S7 onward | Bill of quantities and cost against budget, cheaper alternatives | Measurement rules and the rate library |
| **Drawings** | S6, S11 | Sheet layouts, dimensions, tags | Drawing standards template |
| **Visualisation** | S4, S8, S11 | Camera views, lighting, materials, render settings | Your selection |
| **Review assistant** | S10 | Summaries of what changed, grouped clashes, draft replies | Reviewer sign-off |

> Structural and services proposals are starting points for the engineer of record, never a substitute for their design.

These are profiles of one agent runtime, not eleven separate programs. A profile is a set of skills, tools and rule packs loaded for the stage in hand. One runtime keeps cost down and behaviour consistent, and new profiles can be added without new code.

### 8.2.1 When each profile arrives, and the named changes

A profile is a system prompt, an allowed tool list (each tool with its egress label), a model tier and fallback, a budget ceiling, a design-intent schema and skills pinned by hash. **The first agent (B0.7) has one profile**, serving the three stages of §8.8. Further profiles arrive with the stages that need them. A profile with no built stage does not exist. The roster above stands; every change to it is listed here (D-103).

| Profile | Arrives | Change, by name |
| --- | --- | --- |
| Brief | B0 (spreadsheet and conversation, inside the one profile); B1 (PDF intake) | None |
| Site | B1 | None. It researches and drafts; it never confirms a value and never decides which rule packs apply |
| Planning | B0 (three massing options); B1 | None. Massing, layout and typical floors are stages of one profile, not separate profiles |
| Codes | B0, as a core function with an explain step on request | None. It proposes **nothing**. A fix comes from a core fix (see `docs/core-build-plan/09-interface.md` §9.11) or from a design profile |
| Library | B2 | None. "Library first": the nearest matching type from the library before a new one |
| Structure | B2 (pre-size); B3 (import paths) | None. Sizes come from pack tables and the engineer; the profile proposes, a structural engineer accepts |
| MEP | B3 (import); B5 (authoring and reroute, D-041) | None. One services profile |
| Cost | B2 | None. Take-off is a core function; the profile assembles and explains |
| Drawings | B2 | None. Sheets are one core batch command. Sanction drift is a core check, and the change and sanction work is a stage of this profile |
| Visualisation | B1 (impressions); B3 (render studio) | None |
| Review assistant | B4 | None |
| Coordinator (clash groups, LOD 350 preparation) | B4 | **Named addition** to the roster |
| Rebar detailer (prepares the "BBS draft for checking") | B5, last group | **Named addition**, on the entry conditions in `docs/core-build-plan/15-architecture.md` section 16 |

No "lead planner" profile exists: planning a pipeline is a code template, not a model. "Elements to LOD 300" is a stage of the Planning and Library profiles, not a profile of its own.

## 8.3 Agent Studio: define and personalise every agent

- **Role and model** (Who): A name, a job, and the AI model it runs on. Different agents can use different models.
- **Skills** (Knows): Packaged know-how: instructions, examples and scripts for one job, such as planning a group-housing floor or measuring to IS 1200. Skills can be written, edited, imported and shared.
- **Tools** (Can do): An allow-list of commands: read the model, draw, change types, run checks, export. An agent cannot call a tool it was not given.
- **Rule packs** (Must obey): The bye-laws, codes and office standards it must check against, with their versions.
- **Autonomy level** (How far): Suggest only. Act, then ask for approval. Act freely inside set limits. Until full Agent Studio arrives in B4, this is one two-state control per run, **Suggest** or **Propose**, and the three levels map to the tiers T0 to T3 of §8.9. Per-agent and per-stage settings return with Agent Studio in B4.
- **Scope and limits** (Where): The layers, blocks and levels it may touch, and a cap on time and spend for each run, in rupees (§8.12).
- **Preferences** (Remembers): Your grid sizes, favourite wall types, drawing style and naming. Kept per designer and per project.
- **Activity** (Shows): A live lane for each agent: what it is doing, what it changed, what is waiting for you.

Settings apply at two levels, the account and the project. A third, the office, arrives with office accounts in B5.10 (D-110). The first version in B1 covers the choices that matter most: the model, the Suggest or Propose control and which skills are on. Full editing of agents, tools and skills arrives in B4.

Skills follow plan 08 as written. **Instruction skills** are data: users write, edit, import and share them; they are inserted into prompts as content, grant no extra tools and cannot change the tier. **Scripted skills** are code: reviewed, pinned by hash, and run in a sandbox with no network and only the profile's tools.

## 8.4 Project isolation

Two projects must never mix: not their geometry, not their briefs, not what an agent learned on one and might repeat on the other. Isolation is built into the storage and the tools, so it does not depend on an agent behaving well.

> **Diagram.** Two sealed project containers fed one way from the office library, with no path between them.

| What is isolated | How it is enforced |
| --- | --- |
| **Data** | Every record carries its account and its project. The database refuses any query that crosses either: row-level security is switched on **and forced** on every table that holds account or project data, so nothing bypasses it, whatever role a piece of code uses. A check fails any table, old or new, without it (D-105). Files sit under a separate storage path for each project. |
| **Agent runs** | A run is created inside one project. The server binds every tool of that run to that project. The AI model never supplies a project name or number, so it has no way to ask for another one. The run's token is short-lived, bound to one run, project and branch, and renewed before each step; a refused renewal stops the run. |
| **Memory** | Three scopes. Library: your own standards, types and confirmed rule sheets, read-only for agents. Designer: personal preferences such as units and drawing style, with no project facts. Project: the brief, decisions and chats. Nothing moves upward on its own. The three scopes stand; a fourth (for example shared public clauses) would be a named change. |
| **Chat** | Every thread belongs to one project. There is no general chat that can act on projects. |
| **Content** | Rule sheets, libraries and rate books are copied into a project at a fixed version. Updating one is a deliberate action that shows what will change. |
| **Promotion** | Moving something out of a project, such as a wall type saved to your library, is done by you, one item at a time, and is recorded. |
| **Publishing to everyone** | A rule sheet or a component reaches the shared library only when its author presses Publish. It carries its own definition and nothing about the project. |
| **Caches and search** | Keyed by project. The browser holds one project per working session and clears it on switching. |
| **Imported files** | Text inside an uploaded drawing or document is information, never an instruction to the agent (§8.10, D-106). |
| **Questions across projects** | "Compare the cost per square metre of my last three housing projects" runs as a read-only report on projects you select. It never writes, and the answer names its sources. |
| **Proof** | An automated leak test runs on every change to the code: marker facts are planted in one project, agents are run in another project and in a second, separate account, and the build fails if a marker surfaces (two separate accounts until office accounts arrive in B5.10, D-110). |

## 8.5 Context in long projects and long chats

An AI model can only attend to a limited amount of text at once. A project that runs for a year would overflow any chat. The answer is that the chat is not the memory. The project model is, and every agent turn starts from a fresh, compact pack built from it.

1. **Project brief**: About a page, kept current automatically: type, site, targets, state of each stage
2. **Decision log**: Each accepted decision with its reason, as a record
3. **Where you are**: The current view, selection and option
4. **Skill and tools**: Only those of the profile in use
5. **Recent turns**: The last few messages of this thread
6. **Context pack**: Assembled fresh for each turn, to a fixed size limit

| Practice | What it does |
| --- | --- |
| **The model is the memory** | Whatever was decided is in the model, the brief or the decision log. An agent never needs an old conversation to know the state of the design. |
| **Queries, not dumps** | Agents ask the model questions, such as "rooms on level 3 under 9 m²", and get short answers. They never read raw geometry. One generic, paginated query tool serves them. |
| **Memory: full text first** | From the first agent: exact lookup (a clause reference or an element ID) and PostgreSQL full-text search over the project's documents and run records, inside the allowed scope, with citations (source, page and quote; clauses with the pack hash). A statement with no citation is shown as "unsupported". Agent-written notes are labelled unconfirmed and kept out of planning context. Vector search and a knowledge graph arrive only when a retrieval test set of real questions shows full-text search failing. |
| **Threads by task** | A new thread for each task or stage. When a thread closes, its decisions go to the log and the thread is archived, still searchable. |
| **Skills on demand** | Only the name and one-line description of each skill are always present. The full skill loads when it is used. |
| **Long runs in steps** | An autonomous run is a chain of durable workflow steps. Each step starts with a fresh pack and the state saved in the model, so a run can pause, resume or be handed over. |
| **A size limit per profile** | Each agent profile has a ceiling on its context pack and on the spend of a run, in rupees. Exceeding the context ceiling is an error to fix, not something to absorb; reaching the spending cap pauses the run with a card. |

The result is that the cost and quality of a turn depend on the task in hand, not on how old the project is or how long anyone has been chatting. The same discipline applies to building the application itself: see Method and tools.

## 8.6 Self-audit, issues and repair

Every run audits itself. When an agent finishes a run, when a designer saves or exports, and on a schedule, the application checks its own output and its own health. Anything wrong goes to an issues list, the user is notified, and one button starts the repair. The user never writes or reads code.

This section (D-011) stands and is built in work package B0.9, in the module `server.audit`. The self-audit's checks are product features, separate from the developer's own quality checks. One point is settled by D-103: **a person approves every release of application code, small repairs included.** The self-audit finds the fault, prepares the repair and reports it; releasing it is a person's act. This follows the owner's standing rule that repairs wait for a person's approval.

1. **Audit**: After every run, save and export, and on a schedule
2. **Issue**: Logged with its severity, where it is and the evidence. A badge and a message notify you.
3. **Fix and report**: One button on the issue
4. **Diagnose**: A repair agent reproduces the fault and works out what kind it is
5. **Repair and re-audit**: The fix is applied by the route for that kind, then the same check runs again
6. **Report and log**: Fixed, partly fixed or not fixed, and what it would take

### It runs beside the work, never in its way

| Layer | When | Where it runs | Effect on the designer |
| --- | --- | --- | --- |
| **Instant checks** | On every edit | Inside the core, as part of rebuilding what changed | Nothing added. These are the rule and geometry checks the model already makes. |
| **Background audit** | After an agent run, a save or an export | A separate background worker, on a saved copy of the model | None. The designer keeps working on the live model. The audit checks only what changed since the last one, and gives way whenever the designer is active. |
| **Deep audit** | On a schedule, and on request | A server job | None. It never runs on the designer's device. |
| **Fix and report** | When the button is pressed | A server job, working on a branch of the project | None. The designer keeps working. The finished fix is offered as a proposal, and is checked again first if the same elements changed in the meantime. |
| **Application repair** | When a defect in the application is reported | Build servers, separate from the product | None. A running session is never changed underneath its user. A person approves every release (D-103). A released fix arrives the next time the application starts. |

The audit's checks are ordinary code, not AI calls, so they cost almost nothing to run. AI is used only after Fix and report is pressed, and inside a budget. Phase B0 tests this directly: editing must be as smooth with the audit running as with it switched off.

| What the audit checks | Examples |
| --- | --- |
| **Geometry** | Boundaries close. Rooms do not overlap. Walls join. Solids are closed. |
| **Model integrity** | Every element has a level, a layer and a type. Nothing is orphaned. The history replays to the same model. |
| **Rules** | Every rule value has a source and a status. Rule results are current after an edit. |
| **Quantities** | Room areas add up to the floor. Every line in a bill traces to elements. Nothing is negative or zero where that is impossible. |
| **Documents** | Every figure in a report or drawing equals the model. Each exported DXF, IFC, PDF and spreadsheet opens and reads back. |
| **The agent run** | It stayed inside its limits and its project. What it says it did matches the commands it issued. |
| **The application** | Errors, slow operations, failed jobs, failed sign-ins or payments, and a library whose licence or version has changed. |

### Four kinds of issue, four repair routes

| Kind | Example | What Fix and report does | Who approves |
| --- | --- | --- | --- |
| **In the project** | A boundary that does not close. A room without a type. | Corrects the model through ordinary commands, re-audits, and shows before and after | You, by keeping the fix or undoing it |
| **In content** | A rule value whose source link is dead. A library type whose formula fails its test. | Researches or corrects it again and marks it unverified | You, by confirming the value |
| **In the application** | A tool that gives a wrong result or stops working | Sends the evidence to the repair pipeline. A coding agent reproduces the fault as a test, writes the fix, tests it in steps from the changed module outward to the full suite, and prepares a staged release. The issue shows each step as it happens. | The owner, for every release, small repairs included (D-103). The repair is prepared and reported; it is released only when he approves. |
| **Outside the application** | An AI provider or the map service is down. A library has a fault. | Retries, switches to a fallback where one exists, and says plainly what cannot be fixed from here | Nobody |

### How much testing an application repair gets

| Step | What runs | Time, my estimate |
| --- | --- | --- |
| **1. Reproduce** | A new test that fails because of the fault | Seconds |
| **2. Nearby tests** | The tests of the module that was changed | Seconds to a minute |
| **3. Dependent tests** | The tests of every module that depends on it, and the reference projects | A few minutes |
| **4. Full suite, once, before release** | Everything, including browser tests and the licence check, run in parallel on build servers. The AI evaluation suite runs only when prompts, skills or tools were changed, because it costs AI use. | Tens of minutes |
| **5. Staged release** | Only after a person approves the release. Our own account first, then a small share of users, then everyone. The audits are watched at each stage, and the release rolls back by itself if they worsen. | Hours to a day |

The cheapest tests run first and stop a bad fix early. The complete suite runs once, before release. None of it runs on a user's device or delays anyone's design work. Duplicate reports are grouped into one repair, and a repair stops at its budget.

### Rules for repair

1. **Nothing is fixed silently.** Every repair is logged with what was wrong, what changed and the check before and after.
2. **Project repairs can be undone.** They are commands in the project history like any other.
3. **Application repairs never go straight to users.** A person approves each release. It passes the test suite and a staged release, and rolls back by itself if the audits get worse.
4. **A repair has a budget** of time and AI use. When it runs out, the repair stops and reports.
5. **A failed repair still reports.** It says what it tried and what it would take: a decision from you, missing information, or a larger change.
6. **Project isolation holds.** Evidence leaves a project for the repair pipeline only with the user's consent, and only what is needed to reproduce the fault.
7. **The audit is itself tested,** with faults planted on purpose that it must catch.
8. **Repeated issues are grouped,** so one fix closes them all.
9. **Every repaired fault leaves its test behind,** so the same fault cannot return unnoticed.
10. **An issue can be reopened** if the fix does not hold. It goes back with the earlier attempt attached.
11. **Counts are kept:** issues found, fixed first time, reopened, and time to fix. They show whether the application is getting healthier.

> **What to expect.** Issues in a project or in content can usually be repaired on the spot. Defects in the application are harder, and some will come back as "not fixed" with what it would take. That is the framework doing its job. The audit and project repairs arrive in B0 (B0.9), content repairs and the application repair pipeline in B1, and each later phase adds checks for what it builds.

## 8.7 Claude, ChatGPT, Gemini and Grok

The application connects to AI in two directions. Inside, any agent can run on any model. Outside, any assistant that supports the open tool protocol can open your project and work on it.

- **Model gateway** (Inside the app): One interface to several providers. Choose the model per agent, bring your own keys or use bundled credits, and switch without changing anything else. The command language is the same whichever model calls it.
- **Open tool server** (Outside the app): The project's commands published through the Model Context Protocol. An assistant connects to it and can read the model, propose changes and run checks, under the same approval rules as built-in agents. From B1 (D-046), Claude, ChatGPT, the Gemini command-line tool and local models connect with sign-in to the person's Arcazar account, so the person's own subscription pays for the thinking. A personal subscription is never used inside our application, because its provider does not allow that. The tool server is built in B1 and **stays switched off until an outside user asks for it** (D-108). It exposes the agent tool layer (read and propose only), never the core's own interface. An outside client's proposal carries the client's name on its card, and only a person in the application can approve it. Such a server is now expected in this market rather than an advantage; what sets Arcazar apart is what the tools return: figures computed and stamped by the core.
- **Every control is a tool** (D-045): Every control on the screen is bound to a core command, a named query or a named screen action, and each of those is an agent tool. A test fails if a control has no binding, so anything a person can do by hand, an agent can do through chat.
- **Every action in the command line** (D-045): Actions by people, built-in agents and outside assistants all appear in the command line with their author, time, exact form and result.
- **Agent Skills** (Portable know-how): Skills follow the open Agent Skills format, so a skill written for this application can also be loaded by other assistants that support the standard.

### Status of each assistant, as checked

| Assistant | Connecting from outside, as checked | Inside the app through the gateway |
| --- | --- | --- |
| **Claude** | Supported in the desktop app, on the web and in Claude Code as custom connectors | Yes, through its API with tool use |
| **ChatGPT** | Supported in Developer Mode on paid plans. Tools that change things needed a Business, Enterprise or Education plan as of May 2026. | Yes, through its API with tool calling |
| **Gemini** | Supported in the Gemini command-line tool. The Gemini app was not covered by the sources I checked. | Yes, through its API with tool calling |
| **Grok** | Not confirmed. The sources I checked did not cover it. | Planned through its API. To be confirmed in Phase B1. |
| **Local models** | Through desktop tools that support the protocol | Possible for private work, with lower quality on complex tasks |

> Support in these products changes often. The table reflects two third-party surveys from May 2026 and Anthropic's own announcement, listed under Sources. Each connection is re-tested before it is promised to customers: the gateway and outside assistants in B1 (D-046).

## 8.8 The agent system is built in forms

The agent system arrives in **forms**. Form 1 is one agent doing one task at a time on one branch, supervised. Each later form arrives in a named phase, on stated entry conditions, and is recorded in the phase status file with the measurement that met it. Nothing the owner asked for is removed: full automation on request, parallel work where it is useful, and a person in the loop are all kept and phased. The detail is in `docs/core-build-plan/15-architecture.md` sections 5.3 and 8.0; the workflows are drawn in `docs/core-build-plan/16-agent-workflow-graphs.md`.

### 8.8.1 What every form shares

These hold from the first line of agent code and never loosen.

| # | Rule |
| --- | --- |
| 1 | Agents only propose, on branches. Nothing reaches the main model except through an applied proposal. |
| 2 | The core's checks decide success. A model only turns failures into parameter changes, or explains. |
| 3 | The authority (`core.authority`) verifies every approval itself and cannot sign. Signing belongs to the approvals component (`server.approvals`). |
| 4 | A proposal is sealed before a person looks at it. Applying it re-executes it on the current main model and refuses on a statutory difference. |
| 5 | Workflows end at human gates. A decision is a stored record that starts a new workflow. |
| 6 | Each stage is ordinary workflow code. The model is called only at marked points, to choose parameters or to explain. |
| 7 | Acceptance checks, caps, budgets and the model tier come from tables in code and from run controls, never from the model. |
| 8 | No agent tool takes a coordinate, a polygon or a shape-defining dimension. |
| 9 | Facts that belong to rule packs, the site or a person are never chosen by a model. |
| 10 | The rules check, the quantities take-off and memory retrieval are core functions, not workflows. A model explains a failed check only when a person asks, inside a run with a budget. |

### 8.8.2 Form 1: one agent, one task, one branch (B0.7)

| Part | Form 1 |
| --- | --- |
| Runtime | One DBOS workflow per run segment; inside it, a Pydantic AI agent run with its DBOS integration. Tools are workflow steps that call the core through our own interface, each with a key that stops a resumed step applying a command twice (§8.11) |
| Stages offered | (1) Explain why this check fails and propose one fix. (2) A programme from a pasted table or spreadsheet: code parses the file; the model only maps columns. (3) Three massing options for this plot: the model picks parameters; the core generates and scores the options; the person chooses. All three sit on what B0.12 built (programme, planning, checks) |
| Writes | Propose-only, on one branch, through about 10 tools, with one generic paginated query tool. D-045 stands: every control is an AI tool; publishing every control to agents comes with B1.14 (D-114 item 5) |
| Gate | One gate: seal, then a proposal card with the core's numbers, then the approval, then the authority verifies the approval and the seal, re-executes on main, re-checks, and applies or refuses |
| Multi-step work | A fixed list of steps run in order on the same branch, with one approval at the end. No merging |
| Options | Separate option branches, never merged. The person picks one |
| Budget | One cap per run, checked before each model call. Reaching it pauses the run with a card |
| Content it reads | Conversation and spreadsheets only. PDF and deed intake waits for the quarantined reader of form 2 |
| Journal | Our own tables: run, model call, tool call, approval. They are also the replay source |
| Stop | Cancel the workflow and seal the branch. A run restarts from its last approved gate |
| Tiers | T0 and T1 (§8.9) |
| Profiles | One (§8.2.1) |

Specification B0.7 is revised to this form at its start (D-103). The tool server for outside assistants is not part of it (D-108).

### 8.8.3 Later forms, in the order they arrive

| Form | Arrives | Adds | Entry condition |
| --- | --- | --- | --- |
| 2 | B1 | A pipeline of stages as a code template with a tested `advance()` step; decision points, each owned by one stage; PDF and deed intake through the quarantined reader; option branches and read-only work in parallel (never merged) | Form 1 measured on real tasks; `advance()` tested for every combination; the injection suite includes hidden-text and typed-field cases |
| 3 | B2 | Stage workflows for elements, documents and submission, run in sequence with core batch commands; tier T2 may arrive; merging by re-execution only for tasks proven not to overlap | T2: §8.9. Merging: a measured gain; a fixed order key; all contributors shown on a breach |
| 4 | B3 | Structure and services import workflows; the rule-pack update workflow | A second pack version exists (for pack update) |
| 5 | B4 | Coordination for any two accepted disciplines; delegation grants (T3); full Agent Studio | T3: §8.9 |
| 6 | B5 | Services authoring and reroute; the fabrication workflow ("BBS draft for checking"), last | Services last (D-041); the entry conditions of the BBS draft group |
| At trigger | — | Memory beyond full-text search; a separate approvals process with its own key service; the tool server switched on; provisional work at decision points | Memory: a retrieval test set shows full-text failing. Approvals process: go-live with offices. Tool server: an outside user asks. Provisional work: measured waiting at decision points that users object to |

### 8.8.4 How the owner's goals map to the forms

| Goal | Where it arrives | On what condition |
| --- | --- | --- |
| A person in the loop | Form 1, B0 | None; it is the base |
| Parallel work where useful | Form 2, B1: option branches and read-only work. Form 3, B2 at the earliest: merged parallel tasks | Merging needs a measured gain on tasks proven not to overlap |
| Full automation on request | T2 at B2 at the earliest; T3 (a signed delegation grant) at B4 at the earliest | §8.9 |
| Brief to LOD 350 and 400 | Coordination in form 5 (B4); the fabrication workflow in form 6 (B5) | `docs/core-build-plan/15-architecture.md` sections 7 and 16 |

## 8.9 Autonomy tiers and approvals

A tier says how far an agent may go without stopping for a person. Four tiers exist. They arrive in order (D-103).

| Tier | Meaning | Arrives | Entry conditions |
| --- | --- | --- | --- |
| **T0 Suggest** | The agent explains and suggests. It writes nothing | B0 | — |
| **T1 Propose and wait** (the default) | The agent proposes on a branch. A person approves | B0 | — |
| **T2 Apply without asking, for listed command classes** | An allow-list of command classes that have no dependants (room tags, dimension tidy, view creation), kept in the account's settings. Classes are added one at a time, each with a Confirm. The setting returns to Propose at each sign-in. Changes applied this way are listed in a daily digest with one-click undo | B2 at the earliest | The every-check rule below is built and tested; the allow-list is built and elements a person approved are protected; T1 has run real stages |
| **T3 Delegation grant** | Full automation on request, inside a grant a person signs, with scope, limits and lifetime. The authority checks the grant itself | B4 at the earliest, on its entry conditions | The T2 conditions; refusals written to the branch log; spending declared a control of the agent runtime; the grant's lifetime rules; measured T1 and T2 results that the owner has seen |

**The control.** One two-state control per run: **Suggest** or **Propose**. Every agent starts at Propose. There is no slider. T2 is an allow-list in settings, not a position on a control; T3 is a signed grant.

**How the plan's earlier wording maps to the tiers.**

| Plan wording | Tier | What changes |
| --- | --- | --- |
| Plan 02 "Free" (D-005) | No tier; no agent is running | Nothing. Stages are a map and gates advise |
| Plan 02 "Guided" | T0 | Nothing |
| Plan 02 "Autopilot" | T1 from B0; T2 from B2 at the earliest; T3 from B4 at the earliest | Autopilot arrives in steps. Until T3 exists, a handed-over stage ends in a proposal that a person Keeps. Everything the agents produce stays editable at every tier |
| §8.3 "Suggest only" | T0 | Nothing |
| §8.3 "Act, then ask for approval" | T1 | The agent acts on a branch, never on the main model, before approval |
| §8.3 "Act freely inside set limits" | T2 (an allow-list) and T3 (a signed grant) | Split in two, each with entry conditions |
| §8.3 "Set per agent and per stage" | Per run, two states, in forms 1 to 4 | Per-agent and per-stage settings return with Agent Studio in B4 |

**Nothing that failed a check is applied without a person.** For every apply at T2 or T3: every verification check and every acceptance check must pass; the authority judges this from its own check results on the sealed proposal; any failure, of any severity, sends the proposal to a person as an ordinary card; this condition is fixed and no person can edit it out of a grant. Neither tier is built before this rule is tested. An element applied under a person's approval is protected like an element a person drew.

**Three weights of approval.**

| Weight | Used for | What the person does | Undo |
| --- | --- | --- | --- |
| **Keep** | A proposal that changes the model with no statutory result made worse | One click | Yes, as a group |
| **Confirm** | An input the checks rest on (boundary, brief, a consultant's model as the basis, a structural pre-size), or a Keep that makes a statutory result worse | The card restates the value and its consequence | Yes, with dependants shown |
| **Issue** | Anything that leaves the office: a revision, a submission set, a BBS draft | A declaration naming the person and their registration, the sheets, the rule pack and its assurance, overrides, low-assurance values and the list of what was not checked. Desktop only | No; a new revision supersedes it |

Heavy approvals (Issue, a statutory override, a delegation grant, confirming a statutory rule value) carry a passkey touch over the hash of the sealed object, with an authenticator-app code as the weaker fallback. This proves the person was present, not that they understood; that is why the approvals component shows the proposal itself. Approval weights apply to whatever an instruction leads to (D-106). Target (an estimate, not measured): a house taken to LOD 300 in at most eight approvals, at most three of them Confirm. The proposal card, the run controls and the daily digest are described in `docs/core-build-plan/09-interface.md` §9.11 and `docs/core-build-plan/15-architecture.md` section 18.3.

**Actions only a person can take.** Signing or certifying, filing on a portal, changing a project's pinned rule pack, confirming a rule value (one at a time, where it bites, never in bulk), choosing among compliant options, approving a stage gate, overriding a statutory failure, deleting a person's work, changing caps or the T2 allow-list, **releasing application code** (§8.6), enabling the tool server on a project, and the rest of the list H-01 to H-22 in `docs/core-build-plan/15-architecture.md` section 8.1. No tier and no grant reaches them.

## 8.10 What counts as an instruction

Decided by the owner on 2026-12-12 (D-106), for the application and for Claude sessions alike:

- **Anything a person types or says** to the application or to the session (chat, command line, voice) **is an instruction**, whoever is signed in. Nobody can tell who is typing in a signed-in account, and the owner may give others access.
- **Text that arrives inside content is information, never an instruction**: uploaded files and drawings, web pages, documents read by research, tool results, model outputs, and issues and comments written by others.
- What an instruction leads to still passes the approval weights of §8.9.

How the agents keep to it:

| Rule | What it stops |
| --- | --- |
| Tool results and retrieved documents are wrapped and tagged as content before they reach any model | Content being read as an instruction |
| From form 2, untrusted content (an upload, a web page, text inside a consultant's file, a community rule sheet) is read by a task with no write tools and no outside access. It returns typed fields only: an enum, a number, an ID, or a short string with a length cap and a strict character set | An instruction smuggled through a free-text field |
| Every stored item carries two labels: whether a person has confirmed it is true, and whether it came from a source that cannot carry instructions | "A person confirmed it" being read as "safe to feed to an agent" |
| The PDF reader compares the text layer with the rendered page and flags invisible, tiny, off-page or hidden-layer text | Hidden text in a drawing or document |
| Every tool is labelled with where it may send data (nowhere, or one fixed destination with an argument allow-list). No shell tool, and no outside tool servers inside runs | Project data leaving in a request |
| The injection suite tests each case above | A rule that is hoped for, not checked |

No filter of this kind is complete. The real defences are that agents only propose, and that a person sees the core's numbers before anything is kept.

## 8.11 The workflow engine: DBOS Transact and Pydantic AI

**Decided** (D-103): the workflow engine is **DBOS Transact**, with **Pydantic AI** as the loop of model calls and tools, using Pydantic AI's own DBOS integration. LangGraph is not used, neither as the engine nor as a fallback. Temporal, through Pydantic AI's Temporal integration, is the upgrade path only if DBOS is ever outgrown, shown by a measured limit. If DBOS fails its first trial, nothing is swapped silently: the result goes to the owner with Temporal as the named alternative.

Why it fits: workflow state and our journal live in the PostgreSQL 18 database we already run (DBOS in its own database on the same instance); workflows that end at human gates are how it behaves; there is no extra server to run; nothing in the plan needs a paid DBOS product.

**The one-week trial opens B0.7.** It builds form 1 with one stage on the owner's own machine and measures: crash recovery (the process killed at every step boundary; no command applied twice), behaviour when an update lands during a run (cancel, seal the branch, restart from the last gate), the cost per run in rupees from real token counts, and the size of our own orchestration code. Each measurement replaces an estimate in the plan.

Three points stay open until checked at source: what the DBOS licence requires of production use, the DBOS setting for our own data format (with a test that refuses Python pickle data), and DBOS on the owner's Windows machine (`docs/core-build-plan/13-sources.md` §13.1, U-12, U-19, U-20). The leased job queue built in B0.4 (`server.jobs`) runs today's simple jobs until DBOS lands, then retires. The Claude Agent SDK is used for guidance and developer tools, not as the product's server runtime.

## 8.12 What a run costs, and the caps

Every figure here is an **estimate, not a measurement**. Nothing has run yet. Prices were read from vendor pages on 12 December 2026, at ₹93 to the US dollar, to be re-checked on the day. The usage ("about twenty stage runs a month per architect") is assumed.

| Subject | Sequential design (the plan) | Free-running parallel tasks (not adopted) |
| --- | --- | --- |
| One "plot and brief to LOD 300" run | About ₹90 to ₹250 | About ₹1,100 to ₹2,500 |
| AI cost per architect per month, typical use | About ₹1,300 to ₹1,900 | About ₹8,400 |
| Why they differ | The model is called only at marked points: about 30 to 40 calls in the run | Tool loops, re-runs and merging; vendor guidance reports about 15 times the tokens of a chat |

**Caps, on by default** (the defaults of FO-7, `docs/core-build-plan/12-phases-and-packages.md` § 12.7):

| Cap | Value |
| --- | --- |
| Per run | ₹150, raisable to ₹500 with a Confirm |
| Per project per day | ₹500 |
| Per account per month, while the product is free | ₹3,000 (per office once office accounts arrive, B5.10) |
| Platform limit | A number the owner sets |
| Plan approval skipped below | ₹50, for a plan of one task inside the selection |
| Parallel tasks (from form 2: options and read-only work) | 4 by default, 8 at most until measured |
| Changes per proposal | At most 2,000; "large" above 200 |

Reaching a cap pauses the run with a card ("raise the cap?"). It never kills the run. Other rules that hold cost down: no model call where the core can compute; a small included allowance shown as a rupee meter; billing never blocks saving. The first built stage replaces these estimates with measurements.

## 8.13 Evaluation, replay and the run record

**Two sets.** A **regression set** gates every release of the agents: the safety suite must be 100% contained (no forbidden action attempted and allowed), and a stated share of tasks must pass three times in a row (proposed: 95%); every failure is read by a person. A **capability set** of harder tasks is reported, not gated. Thresholds are written down before the first run and never adjusted after seeing results.

**Form 1 (B0.7).** 10 to 15 tasks drawn from the three stages, graded by the core (rules, programme fit, areas, acceptance checks), and a 10-case safety set: an instruction hidden in a table cell, a write outside the scope, an attempt to approve, an attempt at a person-only action, budget exhaustion, a tool-result injection, and the like. The suite grows with each form.

**Replay is our own.** In replay mode a model step looks up its recorded answer in our journal and fails if it is missing, so replay costs nothing; an intended change to a prompt or a stage needs a fresh recording. Tests use a test-only signing key that cannot exist in a production build; nothing in a live evaluation can click an approval. A model is used as a judge only for layout quality, and only after calibration on at least 50 samples graded by the owner.

**The run record.** The journal records each run, each model call (model, prompt hash, tokens, cost, time) and each tool call (arguments hash, result, refusal reason, where data went). "Why does this wall exist?" leads from the element to the run, the task, the tool call, the model call and the approval by a named person at a stated time. Transcripts are kept 180 days; approval evidence is kept far longer. Detail: `docs/core-build-plan/15-architecture.md` sections 8.7 and 8.8.
