---
id: PLAN-08
title: "AI agents, skills and context"
type: plan
section: 8
status: approved
owner: Prakash
updated: 2026-12-10
summary: "The agent loop, agent profiles, Agent Studio, project isolation, context packs, self-audit and repair, outside assistants"
read_when: "Building the agent runtime (B0.7), isolation (B0.4), the self-audit (B0.9) or the repair pipeline (B1)"
source: "Arcazar BIM Studio - Core Development Plan.html, section 08"
editable_by_agent: false
---
# 08 AI agents, skills and context

The AI is a design partner in every stage. It works through one loop, you decide how much freedom each agent has, and every project keeps its own sealed context.

## 8.1 How an agent works

> **Diagram.** The agent proposes, the kernel and rules check, and you decide.

### What an autonomous run needs

| Need | How the plan provides it |
| --- | --- |
| **Geometry it cannot get wrong** | Solvers place every line. The AI only picks strategies and parameters. |
| **A compact view of the model** | Agents read summaries and query results, never raw geometry. |
| **Eyes** | After each step the agent receives a rendered image of the plan or model, to catch gross errors that numbers hide. |
| **A referee** | Rule and geometry checks return the exact failure, not a pass or fail. |
| **A scoreboard** | An evaluation suite of test briefs and sites, scored the same way after every change to a prompt, a skill or a model. |
| **Limits** | A budget of time and AI usage on every run, with clear stopping conditions. |
| **Somewhere to run** | Long runs execute on the server as jobs. They survive a closed browser and report progress. |
| **A record** | Every step is a command in the history, so a run can be replayed, branched or undone. |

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

## 8.3 Agent Studio: define and personalise every agent

- **Role and model** (Who): A name, a job, and the AI model it runs on. Different agents can use different models.
- **Skills** (Knows): Packaged know-how: instructions, examples and scripts for one job, such as planning a group-housing floor or measuring to IS 1200. Skills can be written, edited, imported and shared.
- **Tools** (Can do): An allow-list of commands: read the model, draw, change types, run checks, export. An agent cannot call a tool it was not given.
- **Rule packs** (Must obey): The bye-laws, codes and office standards it must check against, with their versions.
- **Autonomy level** (How far): Suggest only. Act, then ask for approval. Act freely inside set limits. Set per agent and per stage.
- **Scope and limits** (Where): The layers, blocks and levels it may touch, and a cap on time and spend for each run.
- **Preferences** (Remembers): Your grid sizes, favourite wall types, drawing style and naming. Kept per designer and per project.
- **Activity** (Shows): A live lane for each agent: what it is doing, what it changed, what is waiting for you.

Settings apply at two levels, the account and the project. A third, the team, arrives with team accounts in B4. The first version in B1 covers the choices that matter most: the model, the autonomy level and which skills are on. Full editing of agents, tools and skills arrives in B4.

## 8.4 Project isolation

Two projects must never mix: not their geometry, not their briefs, not what an agent learned on one and might repeat on the other. Isolation is built into the storage and the tools, so it does not depend on an agent behaving well.

> **Diagram.** Two sealed project containers fed one way from the office library, with no path between them.

| What is isolated | How it is enforced |
| --- | --- |
| **Data** | Every record carries its account and its project. The database refuses any query that crosses either. Files sit under a separate storage path for each project. |
| **Agent runs** | A run is created inside one project. The server binds every tool of that run to that project. The AI model never supplies a project name or number, so it has no way to ask for another one. |
| **Memory** | Three scopes. Library: your own standards, types and confirmed rule sheets, read-only for agents. Designer: personal preferences such as units and drawing style, with no project facts. Project: the brief, decisions and chats. Nothing moves upward on its own. |
| **Chat** | Every thread belongs to one project. There is no general chat that can act on projects. |
| **Content** | Rule sheets, libraries and rate books are copied into a project at a fixed version. Updating one is a deliberate action that shows what will change. |
| **Promotion** | Moving something out of a project, such as a wall type saved to your library, is done by you, one item at a time, and is recorded. |
| **Publishing to everyone** | A rule sheet or a component reaches the shared library only when its author presses Publish. It carries its own definition and nothing about the project. |
| **Caches and search** | Keyed by project. The browser holds one project per working session and clears it on switching. |
| **Imported files** | Text inside an uploaded drawing or document is treated as data, never as an instruction to the agent. |
| **Questions across projects** | "Compare the cost per square metre of my last three housing projects" runs as a read-only report on projects you select. It never writes, and the answer names its sources. |
| **Proof** | An automated leak test runs on every change to the code: marker facts are planted in one project, agents are run in another, and the build fails if a marker surfaces. |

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
| **Queries, not dumps** | Agents ask the model questions, such as "rooms on level 3 under 9 m²", and get short answers. They never read raw geometry. |
| **Threads by task** | A new thread for each task or stage. When a thread closes, its decisions go to the log and the thread is archived, still searchable. |
| **Skills on demand** | Only the name and one-line description of each skill are always present. The full skill loads when it is used. |
| **Long runs in steps** | An autonomous run is a chain of server jobs. Each step starts with a fresh pack and the state saved in the model, so a run can pause, resume or be handed over. |
| **A size limit per profile** | Each agent profile has a ceiling on its context pack and on the spend of a run. Exceeding it is an error to fix, not something to absorb. |

The result is that the cost and quality of a turn depend on the task in hand, not on how old the project is or how long anyone has been chatting. The same discipline applies to building the application itself: see Method and tools.

## 8.6 Self-audit, issues and repair

Every run audits itself. When an agent finishes a run, when a designer saves or exports, and on a schedule, the application checks its own output and its own health. Anything wrong goes to an issues list, the user is notified, and one button starts the repair. The user never writes or reads code.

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
| **Application repair** | When a defect in the application is reported | Build servers, separate from the product | None. A running session is never changed underneath its user. A released fix arrives the next time the application starts. |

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
| **In the application** | A tool that gives a wrong result or stops working | Sends the evidence to the repair pipeline. A coding agent reproduces the fault as a test, writes the fix, tests it in steps from the changed module outward to the full suite, and releases it in stages. The issue shows each step as it happens. | Nobody, when every check passes and the change is small. Otherwise the owner, with one click. |
| **Outside the application** | An AI provider or the map service is down. A library has a fault. | Retries, switches to a fallback where one exists, and says plainly what cannot be fixed from here | Nobody |

### How much testing an application repair gets

| Step | What runs | Time, my estimate |
| --- | --- | --- |
| **1. Reproduce** | A new test that fails because of the fault | Seconds |
| **2. Nearby tests** | The tests of the module that was changed | Seconds to a minute |
| **3. Dependent tests** | The tests of every module that depends on it, and the reference projects | A few minutes |
| **4. Full suite, once, before release** | Everything, including browser tests and the licence check, run in parallel on build servers. The AI evaluation suite runs only when prompts, skills or tools were changed, because it costs AI use. | Tens of minutes |
| **5. Staged release** | Our own account first, then a small share of users, then everyone. The audits are watched at each stage, and the release rolls back by itself if they worsen. | Hours to a day |

The cheapest tests run first and stop a bad fix early. The complete suite runs once, before release. None of it runs on a user's device or delays anyone's design work. Duplicate reports are grouped into one repair, and a repair stops at its budget.

### Rules for repair

1. **Nothing is fixed silently.** Every repair is logged with what was wrong, what changed and the check before and after.
2. **Project repairs can be undone.** They are commands in the project history like any other.
3. **Application repairs never go straight to users.** They pass the test suite and a staged release, and roll back by themselves if the audits get worse.
4. **A repair has a budget** of time and AI use. When it runs out, the repair stops and reports.
5. **A failed repair still reports.** It says what it tried and what it would take: a decision from you, missing information, or a larger change.
6. **Project isolation holds.** Evidence leaves a project for the repair pipeline only with the user's consent, and only what is needed to reproduce the fault.
7. **The audit is itself tested,** with faults planted on purpose that it must catch.
8. **Repeated issues are grouped,** so one fix closes them all.
9. **Every repaired fault leaves its test behind,** so the same fault cannot return unnoticed.
10. **An issue can be reopened** if the fix does not hold. It goes back with the earlier attempt attached.
11. **Counts are kept:** issues found, fixed first time, reopened, and time to fix. They show whether the application is getting healthier.

> **What to expect.** Issues in a project or in content can usually be repaired on the spot. Defects in the application are harder, and some will come back as "not fixed" with what it would take. That is the framework doing its job. The audit and project repairs arrive in B0, content repairs and the application repair pipeline in B1, and each later phase adds checks for what it builds.

## 8.7 Claude, ChatGPT, Gemini and Grok

The application connects to AI in two directions. Inside, any agent can run on any model. Outside, any assistant that supports the open tool protocol can open your project and work on it.

- **Model gateway** (Inside the app): One interface to several providers. Choose the model per agent, bring your own keys or use bundled credits, and switch without changing anything else. The command language is the same whichever model calls it.
- **Open tool server** (Outside the app): The project's commands published through the Model Context Protocol. An assistant connects to it and can read the model, propose changes and run checks, under the same approval rules as built-in agents. From B1 (D-046), Claude, ChatGPT, the Gemini command-line tool and local models connect with sign-in to the person's Arcazar account, so the person's own subscription pays for the thinking. A personal subscription is never used inside our application, because its provider does not allow that.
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

