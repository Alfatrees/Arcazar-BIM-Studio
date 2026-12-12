---
id: FABLE-04
title: "Arcazar agent workflow graphs (Fable 5.2)"
type: plan
status: proposed
owner: Prakash
updated: 2026-12-12
summary: "Agent workflows WG-00 to WG-17, for agent packages"
source: "apps/2026-12-11-snaptrude-competitive-analysis/Fable 5.2/, copied below this header; only line endings changed and, in files 02 and 05, one path reference reworded for the pack check"
editable_by_agent: false
---
# Arcazar agent workflow graphs (DBOS orchestrator)

**Edition:** Fable 5.2, corrected edition. **Date:** 12 December 2026. **Status:** design document. Nothing in it has been built or run.

**What this is.** Eighteen workflow graphs, WG-00 to WG-17, for the agent system of Arcazar BIM Studio. Each graph says which steps run, in what order, where a model is called, where a person decides, and what happens on a failure. The graphs are written for DBOS Transact (the workflow engine, ADR-013, decided DT-02) with Pydantic AI as the model-and-tool loop (ADR-014, ADR-015).

**What the product is, in one line.** The first thing sold is the B1 site and concept studio for one UP regulatory family; the B2a sanction set is second. This is a proposal raised to the owner (O-4): no market evidence exists and no user has been asked (blueprint, section 0.1). The graphs serve that order, which is why only a few of them belong to the first system.

**What it replaces.** The Opus 5.5 edition of the same title (graphs G0 to G17). The review of that edition accepted its shape and its bookkeeping, and found three faults that had to be fixed before anything was built, and a longer list of smaller ones. This edition applies the accepted findings. Each graph ends with a part "Changed from the Opus edition" that lists every fix with its finding ID.

**The three main corrections.**

1. **Composition (F-103; ADR-049).** There is now one model of how the pipeline, the orchestrator core and the stage workflows fit. No gate is defined twice. A stage is a fixed workflow of core steps; a model is called only at marked nodes. A human gate ends a workflow, and the signed record starts the follow-on workflow. Section 1.3 states the model; section 4 draws it.
2. **Unsafe apply closed (F-066; ADR-051).** Nothing that failed a verification check, an acceptance check, programme fit or a clash check can be sealed for automatic apply, at any tier. The stop conditions are computed by the authority in the core, not by a model. WG-01 part 3 gives the seven conditions.
3. **Routers (F-104).** Every router has conditions that cannot overlap and that cover every case. Every loop has a cap, and the counter is written by a step, not by the router. The Opus edition had undefined routing in six places (four confirmed as written; two depend on how overlapping conditions are read).

**What stays.** The owner's goals stay: a person in the loop, parallel work where it is useful, full automation on request, and a path from a brief to LOD 350 and a BBS draft. They arrive in forms (ADR-048), each with entry conditions that can be measured. Nothing is deleted for being late; it is marked with its phase.

## How to read this document

- **If you want the whole picture**, read section 1.3 (how the parts fit) and section 4 (the overview drawing and the stage table). That is four pages.
- **If you want to know what is built first**, read the graphs marked "First system (B0)": WG-01 in full; WG-03 and WG-04 in their minimal forms; WG-10, WG-12 and WG-15 as core functions; WG-17 in its minimal form. Section 25 lists them.
- **If you are building a graph**, read sections 2 and 3 once, then that graph. Each graph has the same nine parts.
- **If you are checking this edition against the review**, read part 9 of each graph and section 25.4.

**The nine parts of every graph.**

| Part | Content |
| --- | --- |
| 1 | Purpose, trigger, tiers, phase |
| 2 | State schema |
| 3 | Node table |
| 4 | Edge table |
| 5 | Mermaid drawing |
| 6 | DIAGRAM block (the machine-readable form used by the page builder) |
| 7 | Human-in-the-loop points: who signs what, at which weight |
| 8 | Failure modes and recovery |
| 9 | Changed from the Opus edition, by finding ID |

Parts 3, 4, 5 and 6 are produced from one list of nodes and one list of edges, and a script re-reads the finished file to confirm that they agree. The counts are in section 25.

**Claim labels.** Where it matters, a statement carries one of these words: *proven* (shown by a test that ran), *measured*, *vendor claim* (from the vendor's documents), *inferred*, *proposal*, *unverified*. Nothing here is proven or measured, because nothing has been built. Section 27 lists what is unverified.

**Names changed from the Opus edition.** IDs follow the one scheme of the corrected documents.

| Opus edition | This edition |
| --- | --- |
| G0 to G17 | WG-00 to WG-17 |
| R1 to R8 (rules) | WR-1 to WR-8 |
| D-brief, D-boundary, D-rules, D-option, D-presize | DP-BRIEF, DP-BOUNDARY, DP-RULES, DP-OPTION, DP-PRESIZE |
| Stage gates written "G0" to "G4" | Plan 02's three stage gates, SG-1 to SG-3, each with a mode: Off, Advisory or Required |
| `escalate`, `halt`, "page operator" | `pause_card`, with restart from the last approved gate |
| Retry policy codes | Plain words: model, core, io, none, gate |
| "C18" | The approvals component, `server.approvals` |

**Decisions this document relies on.** ADR-013 (DBOS), ADR-014 and ADR-015 (Pydantic AI and the model adapter), ADR-031 (delegation grants), ADR-032 (the approvals component signs; the authority verifies), ADR-036 (seal before sign-off), ADR-039 (three consultant paths), ADR-044 (egress), ADR-048 (agent system built in forms), ADR-049 (stage workflows are deterministic code; `advance()`), ADR-050 (the tool layer takes no coordinates), ADR-051 (delegated apply requires every check to pass), ADR-052 (three approval weights), ADR-053 (decisions bound to roles), ADR-054 (regulatory family), ADR-055 (rule values confirmed one by one), ADR-057 (portal spike), ADR-058 (one issue pattern with a declaration), ADR-059 (sandboxed parsers), ADR-062 (core fixes), ADR-063 (one cost model), ADR-065 (tender BOQ), ADR-066 (layout-tier electrical and plumbing). The blueprint's section 8 is the companion text; where the two differ, the blueprint's numbers stand and this document is corrected.

## Contents

| Section | Content |
| --- | --- |
| 1 | How the orchestrator runs a graph: DBOS terms used; how the parts fit |
| 2 | Notation: node kinds, edge types, the Mermaid and DIAGRAM forms |
| 3 | Shared definitions: base state; retries and timeouts; rules WR-1 to WR-8; failure handling; code updates; tiers; the later form for merged parallel work; queues |
| 4 | Overview: the composition drawing and the stage table |
| WG-00 | Master pipeline run (B1) |
| WG-01 | Orchestrator core: the shared tail and the single-task run (B0) |
| WG-02 | Site and context (B1) |
| WG-03 | Brief and programme intake (B0 minimal; B1) |
| WG-04 | Massing and options (B0 minimal; B1) |
| WG-05 | Space layout (B1) |
| WG-06 | Building elements to LOD 300 (B2) |
| WG-07 | Structure: pre-sizing and consultant model (B2; B3) |
| WG-08 | Building services (B3; B5) |
| WG-09 | Coordination to LOD 350 (B4; B5) |
| WG-10 | Rules and compliance check (B0, core function) |
| WG-11 | Drawings and documents, and the one issue pattern (B2) |
| WG-12 | Quantities and cost (B0, core function) |
| WG-13 | Fabrication detail and BBS draft for checking (B5, later design) |
| WG-14 | UP authority submission (B2a) |
| WG-15 | Memory and retrieval (B0 retrieval; rest later) |
| WG-16 | Rule-pack update (B3, later design) |
| WG-17 | Evaluation harness (B0 minimal) |
| 23 | DBOS Python skeletons: the orchestrator core and one stage workflow |
| 24 | Documentation check: what was read at the vendors' documents |
| 25 | Register of graphs: counts, phases, first system, findings applied |
| 26 | Cost estimates (estimate, not measured) |
| 27 | What is unverified |

---

## 1 How the orchestrator runs a graph

The orchestrator is the `orchestrator` part of `agents.runtime`. It is not a framework. Our own code is the gates, the policy, the budget, the journal and the stage workflows. The model-and-tool loop is Pydantic AI's. The durable execution is DBOS's.

### 1.1 DBOS terms used in this document

Each row was read at the vendor's documents on 12 December 2026 (section 24). All are vendor claims until the B0.7 spike runs them.

| Term | What it is | How a graph uses it |
| --- | --- | --- |
| Workflow (`@DBOS.workflow`) | A function whose progress is recorded in PostgreSQL. After a crash it is run again and its completed steps return their recorded results | One workflow per **segment** of a graph: the nodes between two human gates |
| Step (`@DBOS.step`) | A function called from a workflow. Its result is recorded once. It may be retried | Every node that is not a router, a gate or a child is one step |
| Workflow ID | A string that names one workflow run. Starting the same ID twice returns the first run (`SetWorkflowID`) | The idempotency key of a segment: `(run_id, segment, attempt)`, or `(approval_id, attempt)` for a follow-on |
| Queue (`DBOS.register_queue`) | A named list of workflows waiting to run, with limits | `agent_tasks` for option notes and read-only children; `pack_updates`; `eval_trials` |
| Partition (`queue_partition_key`) | A key that gives each value its own limit inside one queue | The key is the run ID, so the limit "4 at a time" is per run, as the text says (F-074) |
| Child workflow | A workflow started from another workflow | A CHILD node. A QUEUE node starts several on a queue |
| Event (`DBOS.set_event`, `DBOS.get_event`) | A value a workflow publishes under a key | Progress for the activity lane. Never used to wait for a person |
| Durable sleep (`DBOS.sleep`) | A wait that survives a restart | The wait after a rate-limit response, for the time the provider names |
| Application version | A label on every workflow. A process recovers only workflows of its own version | Pinned explicitly (section 3.5) |
| Executor ID | The name of one server process. A process recovers its own pending workflows on restart | Stable, set in the configuration |
| Recovery attempts (`max_recovery_attempts`) | How many times a workflow is restarted before DBOS gives up on it | 3 (the default is 100) |
| Serialiser (`Serializer`) | How inputs and results are written to the database. The default is pickle | Our own JSON serialiser, from the first line (section 3.5) |
| Fork (`DBOS.fork_workflow`) | Start a new workflow from a step of an old one, reusing the recorded results before that step | Used only for repair by a developer. It does **not** replay model outputs, so it is not our replay (WG-17) |
| Patch (`DBOS.patch`) | A marker that lets old and new code coexist in one workflow | Later. The first rule is cancel and restart (section 3.5) |

**What DBOS does not do for us.** It has no account or project columns: every read of a workflow's event is authorised by us, by workflow, then run, then project. It keeps workflow rows for ever: our own clean-up job calls `DBOS.delete_workflow`. It does not know what a gate is: a workflow that waits for a person would hold its place for days and would break on the next code update, so no workflow waits for a person.

### 1.2 Pydantic AI terms used

| Term | What it is | How a graph uses it |
| --- | --- | --- |
| `Agent` with `DBOSDurability` | The supported integration. Inside our own `@DBOS.workflow`, `await agent.run(...)` records each model request as a DBOS step | Every LLM node. `DBOSAgent` is deprecated and is not used (F-079) |
| Structured output (`output_type`) | The model must return a value of a declared type | Most LLM nodes return typed parameters and call no tools |
| Function tool | A function the model may call. The integration does **not** make it durable | Each tool is written by us as a `@DBOS.step` that calls the core through our own interface. No tool takes a coordinate (ADR-050) |
| Deferred tool, `requires_approval` | A tool call that ends the run and waits for a decision | Matches our rule: the workflow ends; the signed record starts a new workflow with the conversation and the result |
| Unique agent name | Each agent has a fixed name and is created before `DBOS.launch()` | One agent object per profile, created at import |

### 1.3 How the parts fit (the composition model)

Changed from the Opus edition (F-103): the three layers of the Opus edition each drew their own gates and their own apply, so the same approval appeared up to three times and it was not defined which workflow continued after it. There is now one model, in six rules (ADR-049).

**Rule 1. A stage is a fixed workflow.** Each of WG-02 to WG-14 is ordinary workflow code: a fixed order of core steps on **one proposal branch**. A model is called only at the nodes marked LLM, to choose typed parameters or to explain. A stage never applies anything to the main model itself.

**Rule 2. One shared tail, defined once, in WG-01.** Every workflow that changes the model ends the same way:

`verify → route_verify → seal → route_apply → gate_b → apply → route_apply_result → record`

A stage reaches the tail through a CHILD node. There are three forms, and no other:

| CHILD node in a stage | Calls | Used when |
| --- | --- | --- |
| `tail` (also `tail_200`, `tail_300`) | The whole tail, with Gate B | The stage ends in an ordinary proposal |
| `verify_seal` (also with a suffix) | `verify` and `seal` only, card kind "decision" | The stage owns a decision point or an acceptance; its own gate follows |
| `apply_…` | `apply` and `record` | After the stage's own gate is signed |

**Rule 3. The graph that owns a gate owns what follows it.** A gate is drawn in exactly one graph. The workflow ends when the card is written. The signed record starts the follow-on workflow, whose ID is `(approval_id, attempt)`. In the edge tables this is an edge of type `gate`. When a stage hands over to a CHILD that contains a gate (the tail, or the WG-11 issue path), the stage's workflow ends there too. The child's last step writes a **result row** with a `continue_with` field; that row starts the caller's next segment, or `advance`. A reconciler starts any continuation that is missing. An edge of type `gate` out of such a CHILD says exactly this.

**Rule 4. The pipeline only sequences (WG-00, form 2, B1).** `advance(run_id)` is a pure function over the stage table and the signed decision rows. It returns the one stage that may start, or `wait`, or `done`. A stage starts only when **all** its prerequisites hold. The pipeline owns one gate, the start card. It does not draw the stages' decision points again; it waits for their result rows.

**Rule 5. Nothing unsafe is applied without a person (F-066; ADR-051).** `auto_apply_ok` is computed only by `core.authority`, from seven conditions fixed in its code (WG-01 part 3). Any failed check of any severity sends the proposal to a person. It is false in every build before B2.

**Rule 6. Three things are functions, not workflows (F-096).** The rules check (WG-10), the take-off (WG-12) and memory retrieval (WG-15) are core functions. They are drawn as graphs so that their order and their human points can be seen. They make no model call unless a person asks for an explanation inside a run with a budget.

**Where each kind of gate lives.**

| Gate | Drawn in | Notes |
| --- | --- | --- |
| Gate A (plan) | WG-01; the pipeline's start card in WG-00 | Skipped for one task inside the selection under ₹50 (proposal) |
| Gate B (proposal) | WG-01 only | Stage gates SG-1, SG-2, SG-3 are recorded **on** the stage's card, not on a second card |
| DP-BRIEF | WG-03 | In a pipeline run, signed with DP-BOUNDARY on one inputs card (WG-00) |
| DP-BOUNDARY, DP-RULES | WG-02 | |
| DP-OPTION | WG-04 | |
| DP-PRESIZE | WG-07 | Role: Structural engineer |
| Acceptance of a consultant's model | WG-07 (structure), WG-08 (services), WG-13 (fabricator) | Role-bound |
| Critical openings; acceptance of coordination | WG-09 | |
| Rule conflict; statutory override | WG-10 | The override is a heavy approval |
| Issue | WG-11 only | WG-12, WG-13 and WG-14 call it. SG gates in mode Required are enforced here, at preflight |
| Filing and outcome records | WG-14 | A person's acts, recorded |
| Promotion and confirmation of memory | WG-15 | |
| Pack update decision | WG-16 | |

## 2 Notation

### 2.1 Node kinds

The first word of the Kind column is one of seven. Words in brackets after it are a note.

| Kind | Meaning | Mermaid shape | DIAGRAM group |
| --- | --- | --- | --- |
| LLM | One model call (or one bounded model loop in WG-01's `agent_turn`). Returns typed values or an explanation. The only kind that costs tokens | rectangle, orange | Model |
| CORE | A step that calls the Rust core through our own interface, or a deterministic check | rectangle, blue | Core |
| SYS | A step of the orchestrator itself: policy, journal, notices | rectangle, grey | System |
| GATE | A card for a person. The workflow ends here | hexagon, red | Gates |
| ROUTER | A pure function of the state that picks the next node. Named `route_…` | diamond, dashed | Routers |
| QUEUE | Starts child workflows on a queue | slanted box, green | Queue |
| CHILD | A hand-over to another graph or to part of one | double-sided box, violet | Child workflows |

`pause_card` is a SYS node drawn on the failure rail (group "Failure rail").

**Routers.** A router does no input or output and writes no state. A counter that a router reads is written by the step before it. The conditions on a router's edges cannot overlap and cover every case (section 3.3). A router is not a DBOS step: it is an `if` in workflow code, so it adds no row and no cost.

**Markers.** `start`, `end` and `any step` are markers, not nodes. They are not counted. `any step → pause_card` stands for one failure edge from every step and is counted as one edge.

### 2.2 Edge types

| Type | Meaning | Mermaid | DIAGRAM style |
| --- | --- | --- | --- |
| normal | The next step in the same workflow | solid arrow | none |
| conditional | One of a router's edges, or one of several ways in from `start` | dashed arrow with the condition | `(dashed)` |
| queue | A QUEUE node starts children | thick arrow | `(thick)` |
| gate | A signed record (or a recorded input) starts the follow-on workflow. Out of a GATE, or out of a CHILD that contains a gate | solid arrow labelled "signed: …" | label begins "signed record starts the follow-on workflow" |
| fail | A step failed after its retries, the budget was reached, Stop was pressed, or an update interrupted the run | dotted arrow labelled "fail: …" | `(red)` |
| restart | A person restarts the run after its last approved gate | dotted arrow labelled "restart: …" | `(dashed, red)` |

### 2.3 Columns of the node table

| Column | Meaning |
| --- | --- |
| Node | The node's ID. In code it is the step's name |
| Kind | As above |
| Inputs, Outputs | What the step reads and returns. Steps pass IDs and references, never content (section 3.5) |
| Tools / calls | The module called, by its plan-14 name |
| Retry | One of: model, core, io, none, gate (section 3.2); "via child" for a CHILD |
| Timeout | The step timeout. "(to be measured)" marks a figure that is a proposal until the spike (U-37) |
| Idempotency key | What makes a repeat of the step harmless |
| Failure edge | Where the step goes when it fails after its retries |

### 2.4 The DIAGRAM block

The page builder reads this form. It is unchanged from the Opus edition so that the same builder works.

```
DIAGRAM: <name>
Layout: <one sentence on how to draw it>
NODES
  <node id> (<label>)                    group: <group name>
EDGES
  <from> -> <to> : "<label>" (<style>)
```

Rules: one node per line; `start ; end` on one line in group Terminals; an edge label is in double quotes and holds no double quote; styles are `(dashed)`, `(thick)`, `(red)` or `(dashed, red)`; a name that starts with "any " is a pseudo node.

**Note for the page builder.** Graph headings are now `## WG-00 …` to `## WG-17 …`. The builder at `_build/site/gw.py` matches graph sections with the pattern `^(G\d+) `; it needs `^(WG-\d+) ` to read this edition. The numbered sections 1, 2, 3, 4, 23, 24 and 25 keep their numbers; 26 and 27 are new.

## 3 Shared definitions

### 3.1 Base state (`BaseRunState`)

Every graph's state extends this. The state is a row in our own tables, not a DBOS payload. Workflow inputs and step results carry IDs only.

| Field | Type | Update rule | Written by | Stored in |
| --- | --- | --- | --- | --- |
| `run_id` | ID | set-once | `start_run` or the pipeline | run row |
| `account_id`, `project_id` | IDs | set-once; every query and tool call carries both | the server, from the person's session | run row |
| `started_by`, `role` | person; role in the project | set-once | the server | run row |
| `tier` | `T0` or `T1` (the one two-state control: Suggest or Propose) | set-once per run | the person | run row |
| `run_controls` | caps and limits: budget per run, `attempt_cap`, `fix_cap`, `loop_cap`, `relax_cap`, `turn_cap`, `parallel_tasks`, ranking weights | set-once; raised only by a signed Confirm | the server, from office policy and the start card | run row |
| `version_set` | model ID, prompt hashes, tool-schema hash | set-once at the start of the run; every later workflow of the run loads it as data (F-084) | the server | run row |
| `model_revision` | the revision R of the main model the run started from | replace at each re-base | the core | run row |
| `segment`, `attempt` | which segment between gates; restart count | replace | the orchestrator | run row |
| `ledger_ref` | money and tokens spent, by step | append | the budget part | ledger table |
| `status` | running, waiting at a gate, paused, done, discarded | replace | the orchestrator | run row |
| `stale_inputs` | bool: a person edited inside the run's scope | replace | the core | run row |

Changed from the Opus edition (F-068): caps, acceptance checks and budgets are fields set by the server from tables in code and from run controls. The planner model no longer writes them.

### 3.2 Retries and timeouts

Five policies, named in plain words in the Retry column.

| Policy | Used by | Attempts | Wait between | Notes |
| --- | --- | --- | --- | --- |
| model | LLM nodes | 3 | 2 s, doubling | The vendor SDK's own retries are set to 0, so attempts do not multiply (F-083). A rate-limit or overload response is not an attempt: the step does a durable sleep for the time the provider names, outside the count and outside the budget |
| core | CORE nodes | 2 | 1 s | The core is deterministic. A second failure is a fault, not bad luck |
| io | SYS nodes that write notices or files | 3 | 1 s, doubling | |
| none | QUEUE nodes | 1 | — | The children have their own policies |
| gate | GATE nodes | — | — | No retry. The card stays open and expires after 7 days |

**Timeouts.** A DBOS step timeout works on async steps only (vendor claim). So every step is an async function. Each retry gets a fresh timeout. Figures marked "(to be measured)" are proposals until the B0.7 spike measures them (U-37). A workflow timeout (`SetWorkflowTimeout`) cancels a workflow and its children; it is set on child workflows started from a queue.

**Model responses.** Every LLM node reads the finish reason: truncated → continue the same call (at most 2 continuations); refused → stop the task and tell the person; turn cap reached (about 30 turns per task) → return "failed at the cap" with what was tried; a tool error → returned to the model as data and counted (F-087).

Changed from the Opus edition (F-083): step timeouts are stated on async steps; SDK retries are 0; rate limits are handled by durable sleep.

### 3.3 Rules WR-1 to WR-8

These hold in every graph. They are the Opus edition's rules R1 to R8, kept in subject and corrected.

| Rule | Text | How a graph shows it |
| --- | --- | --- |
| WR-1 | **A model chooses parameters only.** Geometry, areas, quantities and rule results come from core steps. No agent tool takes a coordinate, a polygon or a shape-defining dimension (ADR-050). Facts that belong to rule packs, the site or a person are never chosen by a model | LLM nodes return typed parameters; the Tools column of every CORE node names a core module |
| WR-2 | **Writes are proposals on branches.** An agent writes only to its proposal branch. Nothing reaches the main model except through `apply` in WG-01 | One branch per stage; `apply` drawn once |
| WR-3 | **Approval is enforced on the server.** The approvals component signs. The authority verifies signature, expiry, single use, the sealed hash and the signer's role, from its own data. Every sign-off is preceded by a seal, and the signature covers the sealed hash and the role (ADR-032, ADR-036, ADR-053) | A `seal` or `verify_seal` node before every approving GATE |
| WR-4 | **Human-only actions (H-01 to H-22) are never automatic, at any tier** (risk class RC-3) | No edge passes around a GATE |
| WR-5 | **Automatic apply needs every check to pass.** Only at T2 (an allow-list of command classes with no dependants) or T3 (a signed grant), and only when `auto_apply_ok` is true as computed by the authority (ADR-051) | One edge, in WG-01, false before B2 |
| WR-6 | **Project isolation.** Every state, query, tool call, cache and memory read carries its account and its project | Set-once context fields; `set_tenant` first in WG-15; the logged, metadata-only listing in WG-16 |
| WR-7 | **Untrusted content** (files, deeds, consultants' models, web text) is read only by the quarantined reader, which has no write tools and no egress and returns typed fields. Parsers run in a sandbox (ADR-059) | Quarantine and sandbox named in the Tools column |
| WR-8 | **Workflows end at human gates.** A decision is a stored, signed record that starts a new workflow. The graph that owns the gate owns the follow-on | Every GATE is the last node of its workflow; its out-edges are of type `gate` |

**Rules for routers and loops (F-104).**

1. A router's conditions cannot overlap and cover every case. Where two tests could both hold, the edge table writes the priority into the conditions themselves.
2. Every loop has a cap. The cap comes from run controls. The counter is written by a step in the loop, never by the router.
3. A loop that passes through a gate needs a new signed record each time, and the card expires after 7 days. That is its bound.
4. A loop that reaches its cap goes forward to a person with its failures listed. It does not go to automatic apply (WR-5).

**Rules for approvals (ADR-052).**

| Weight | Name | Used for | What it carries |
| --- | --- | --- | --- |
| 1 | Keep | An ordinary proposal; a plan | A click on the approvals component with a valid session |
| 2 | Confirm | An input the checks rest on (brief, boundary, a pre-size, a consultant's model as basis); an acceptance; a Keep that makes a statutory result worse; raising a cap. The option choice (DP-OPTION) is a Keep, and a Confirm only when the chosen option carries an obligation | A second step naming what is confirmed and its consequence |
| 3 | Issue | Anything that leaves the office: a revision, a submission set, a BBS draft | A declaration naming the person and their registration; desktop only; no undo, a new revision supersedes |
| Heavy | (not a fourth weight) | Issue; a statutory override; a delegation grant; confirmation of a statutory rule value | A passkey assertion over the sealed hash, with an authenticator-app code as the weaker fallback. It proves presence, not understanding |

No "approve all". No "keep selected" until the subset can be rebuilt, verified and sealed as its own proposal. A card expires after 7 days. The target for a house to LOD 300 is at most 8 approvals, of which at most 3 are Confirm (proposal; the Opus edition needed about 20 at T1).

### 3.4 Common failure handling

One rail, the same in every stage graph: `any step → pause_card → end`, with `pause_card → (first node after the last approved gate)` on restart.

| Event | What happens |
| --- | --- |
| A step fails after its retries | The workflow stops. The branch is sealed and kept. A pause card goes to the person who started the run: Restart from the last approved gate, or Discard |
| The budget cap is reached | The run **pauses** with a card: "raise the cap?" (H-17). It is never killed and never seals a half-done branch as complete |
| The turn cap is reached | The task returns "failed at the cap" with what was tried; the pause card shows it |
| The model refuses | The task stops; the person is told |
| Stop is pressed | `DBOS.cancel_workflow` with its children; the branch is sealed and kept |
| A code update lands | Section 3.5 |
| The process crashes | On restart the executor recovers its own pending workflows. Completed steps return their recorded results. No command is applied twice, because every writing step has an idempotency key |
| A person edits inside the run's scope | The run's inputs are marked stale. The activity lane offers "re-base on the current model" or "carry on and resolve at Gate B" |
| A card is not answered | It expires after 7 days. On a later resume, scopes are resolved again; a changed plan hash returns to Gate A |

Changed from the Opus edition (F-097): `escalate → end` had no way back, and failure edges ended at "page operator". There is no operator. Removed from the Opus edition (F-097): `escalate`, `halt` and "page operator".

Changed from the Opus edition (F-086): reaching the budget pauses with a card. The Opus edition reserved the maximum output tokens for every call and starved runs.

### 3.5 Code updates, serialisation and clean-up

Changed from the Opus edition (F-071, F-072): the Opus edition assumed in-flight workflows would carry on across a deployment. DBOS recovers only workflows of the running application version, and automatic upgrade is a paid feature. Corrected on verification.

| Subject | Rule | Label |
| --- | --- | --- |
| Application version | `application_version` is set explicitly in the configuration, from the build. It is not left to the default (a hash of workflow source) | vendor claim |
| Executor | One server process in the first deployment, with a stable `executor_id`. It recovers its own pending workflows on restart, at no cost. A supervisor for another executor's work is needed only when there is more than one process | vendor claim; corrected on verification |
| A run in flight during an update | At start-up, list pending and enqueued workflows of other versions; cancel each with its children; seal its branch; write a pause card: "interrupted by an update: restart from the last approved gate". Because workflows end at gates, a run loses at most the segment it was in | proposal; tested in the B0.7 spike |
| `DBOS.patch()` | Later, with a lint, when cancel-and-restart is shown to cost too much | proposal |
| Serialiser | Our own JSON serialiser is set in the DBOS configuration from the first line. A test proves that a pickle payload is refused. The serialiser's name is stored with each value | vendor claim; the reference page for typed workflows was not opened (U-12) |
| Step content | Workflow inputs and step inputs and outputs carry IDs only, enforced by typed returns. Content lives in our tables. Payloads stay far below the integration's limit of about 2 MB | proposal |
| Recovery attempts | `max_recovery_attempts=3` | vendor claim |
| Retention | DBOS keeps workflow rows for ever. Our clean-up job calls `DBOS.delete_workflow` for finished runs older than the retention period, after the journal has what the audit needs | vendor claim |
| Tokens | An agent token lasts 15 minutes; a task may last hours. Each step asks `server.accounts` for a fresh token. A test recovers a step with an expired token (F-062) | proposal |
| Other job mechanisms | The leased job queue of `server.jobs` is retired when DBOS lands, so there is one mechanism (F-072); it stays only as the host of the solver adapter if the owner approves O-13 | proposal |
| Database | The same PostgreSQL 18 instance, in its own database | decided (D-067) |

### 3.6 Tiers and their entry conditions

| Tier | Meaning | Arrives | Entry conditions |
| --- | --- | --- | --- |
| T0 Suggest | The agent explains and suggests. It writes nothing | B0 | — |
| T1 Propose and wait (default) | The agent proposes on a branch. A person approves at Gate B | B0 | — |
| T2 Apply without asking, for listed command classes | An office allow-list of command classes with no dependants (room tags, dimension tidy, view creation). Classes are added one at a time, each with a Confirm. The setting resets to Propose at each sign-in. Auto-applied changes are in the daily digest with one-click undo | B2 at the earliest | (a) The every-check-must-pass rule is built and tested (F-066). (b) The allow-list and the protection of person-approved elements are built (F-088). (c) T1 has run real stages |
| T3 Delegation grant: full automation on request, inside a signed grant | A person signs a grant with scope, limits and lifetime. The authority checks the grant itself | B4 at the earliest | The T2 conditions, plus: refusals are written to the branch log and money is an orchestrator control (F-089); the grant lifetime counts running time or renews at each decision the same person signs (F-091); measured T1 and T2 results that the owner has seen |

There is one control per run with two states, Suggest or Propose. T2 is an office allow-list, not a position on a control. T3 is a signed grant. Risk classes: RC-1 (the allow-list), RC-2 (any other reversible change; T3 only), RC-3 (the human-only list; never).

The same graphs serve every tier. Only one edge changes: `route_apply → auto_apply` in WG-01, which needs `auto_apply_ok`. No stage graph has a tier branch of its own.

### 3.7 Later form: parallel tasks with merge by re-execution

**Phase:** form 3, B2 at the earliest. **Not in the first system.** It is kept as a design, with its faults fixed, because parallel work where useful is one of the owner's goals (F-069, F-070; told to the owner as O-6).

**What runs in parallel before this form.**

| Kind of work | How it runs | From |
| --- | --- | --- |
| Steps of one task | In order, on one branch, one Gate B at the end | B0 |
| Design options | Separate option branches, never merged; the person picks one (WG-04). Built one after another in B0; in parallel from B1 (form 2) | B0 (three options, in sequence), B1 in full |
| Read-only work: notes, explanations, summaries | Child workflows on the queue | B1 |
| Per-level, per-sheet or per-member computation | One core batch command with internal threads. No agent children, no model call | B2 |
| Wide search (hundreds of layouts) | The solver, on the server | B1 |

**Entry conditions for merged parallel tasks (all four).**

1. A measured gain: on real stages, the sequential form's wall-clock time is the complaint, and a trial shows the parallel form is faster at a cost the owner accepts.
2. The tasks are proven disjoint by read and write sets derived by the server, not declared by a model.
3. The order of re-execution is a deterministic key (stage order, level index, scope hash), never an ID written by a model.
4. The card can show every contributing task on a breach, and "keep selected" rebuilds, verifies and seals the subset before it is approved.

**Rules of the merge, when it exists.**

- The authority re-executes each task's recorded commands on one proposal branch, in key order, with full validation.
- A task whose reads overlap an earlier task's writes is a conflict, even when their writes are disjoint.
- Project-wide figures are checked again after each task. On a breach the card shows **all** contributing tasks, not the one that tipped the total. A breach and a conflict can both hold; the breach is shown first.
- A timed-out task is left out and shown as left out. A half-merged proposal is never verified, sealed or shown as complete.
- Time budgets come from a measurement (U-37). Checks at merge are incremental (F-094).
- The merged branch enters the same tail as any other: `verify → seal → gate_b`. WR-5 applies unchanged.

Removed from the Opus edition (F-069): parallel fan-out with merge as the default of WG-01, WG-05, WG-06, WG-11 and WG-13. Removed from the Opus edition (F-101): the sentence "3–5 subagents for moderate tasks"; its source does not say it and is about web research. Removed from the Opus edition (F-091): provisional work ahead of a decision point. Trigger to return: a measured wait at decision points that users object to.

### 3.8 Queues and limits

Changed from the Opus edition (F-074): the Opus skeleton's settings gave 4 per process and 64 for everyone, which is not what its text said. The settings below do what the text says.

| Queue | Used by | Setting | What it means |
| --- | --- | --- | --- |
| `agent_tasks` | WG-04 option notes; read-only children from B1 | Partitioned by run ID; `partition_concurrency` = `parallel_tasks` (1 in B0, 4 from B1, 8 at most until measured) | At most that many children of one run at a time. One run cannot starve another |
| `pack_updates` | WG-16 | Partitioned by project ID; `partition_concurrency=1` | One pack update per project at a time |
| `eval_trials` | WG-17 | `worker_concurrency=4` | Four trials at a time on the developer's machine |

- Provider limits (requests and tokens per minute) live in the model adapter as a token bucket that honours `retry-after`. They are not a queue setting.
- The per-office limit arrives with the second office.
- A partition key cannot be combined with a deduplication ID (vendor claim). Children are made idempotent by their workflow ID instead.
- A queue is registered after `DBOS.launch()` (vendor claim, quoted in section 24).

## 4 Overview: how the graphs fit together

Changed from the Opus edition (F-103): the overview is redrawn around the composition model of section 1.3. The Opus overview showed the pipeline calling stages, the stages calling the core, and each of the three drawing its own gates.

### 4.1 The composition drawing

Read it top to bottom. A person starts a run. In form 1 (B0) the request goes straight to WG-01. From form 2 (B1) a pipeline run goes through `advance`, which starts one stage at a time. Every stage ends in the shared tail or in its own decision gate. Every gate ends a workflow; the signed record starts the next one. Three core functions serve all of them.

```mermaid
flowchart TD
    person(["Person: starts a run, sets Suggest or Propose"]):::terminal
    wg00["WG-00 pipeline: advance(run_id) starts one stage at a time (B1)"]
    stages[["Stage workflows WG-02 to WG-09, WG-11, WG-13, WG-14: fixed steps on one branch, model only at marked nodes"]]:::child
    single["WG-01 single-task run: one agent, one task, one branch (B0)"]:::llm
    tail["WG-01 shared tail: verify, seal"]:::core
    gate{{"A gate: Gate B, a decision point, an acceptance, or Issue (WG-11). The workflow ends here"}}:::gate
    apply["WG-01 apply: the authority verifies the record and the seal, re-executes on main, re-checks"]:::core
    result["Result row: continue_with starts the next segment or advance"]
    fn["Core functions: WG-10 rules, WG-12 quantities, WG-15 retrieval"]:::core
    side["Outside a run: WG-16 pack update, WG-17 evaluation harness"]
    pause["pause_card: restart from the last approved gate"]:::fail

    person -->|"one task (form 1)"| single
    person -->|"pipeline run (form 2)"| wg00
    wg00 -->|"starts the stage whose prerequisites all hold"| stages
    single -->|"branch"| tail
    stages -->|"branch"| tail
    tail -->|"card rendered from the sealed object"| gate
    gate -->|"signed: record starts the follow-on workflow"| apply
    apply --> result
    result -->|"stage result"| wg00
    stages -.->|"checks"| fn
    single -.->|"checks, retrieval"| fn
    tail -.->|"checks"| fn
    stages -.->|"fail: error, budget, stop or update"| pause
    single -.->|"fail: error, budget, stop or update"| pause
    side -.->|"runs the graphs under test; updates pack pins"| fn

    classDef default fill:#f8f9fa,stroke:#868e96
    classDef terminal fill:#212529,color:#ffffff
    classDef llm fill:#fff4e6,stroke:#e8590c
    classDef core fill:#e7f5ff,stroke:#1971c2
    classDef gate fill:#ffe3e3,stroke:#c92a2a,stroke-width:2px
    classDef child fill:#f3f0ff,stroke:#7048e8
    classDef fail fill:#fff5f5,stroke:#c92a2a,stroke-dasharray:4 2
```

```
DIAGRAM: overview of the workflow graphs
Layout: top to bottom in one column: person, pipeline, stage workflows beside the single-task run, shared tail, gate, apply, result row with an arrow back up to the pipeline. Core functions in a column on the right. The failure rail along the bottom. A dashed horizontal line through the gate marks "workflow ends here".
NODES
  person (starts a run, sets Suggest or Propose)                 group: Terminals
  pipeline (WG-00, advance starts one stage at a time, B1)       group: System
  stages (WG-02 to WG-09, WG-11, WG-13, WG-14, fixed steps on one branch, model only at marked nodes) group: Child workflows
  single_task (WG-01 single-task run, one agent, one task, one branch, B0) group: Model
  tail (WG-01 shared tail, verify and seal)                      group: Core
  gate (Gate B, a decision point, an acceptance, or Issue in WG-11, the workflow ends here) group: Gates
  apply (WG-01 apply, the authority verifies the record and the seal, re-executes on main, re-checks) group: Core
  result_row (continue_with starts the next segment or advance)  group: System
  core_functions (WG-10 rules, WG-12 quantities, WG-15 retrieval) group: Core
  outside_a_run (WG-16 pack update, WG-17 evaluation harness)    group: System
  pause_card (restart from the last approved gate)               group: Failure rail
EDGES
  person -> single_task : "one task (form 1)"
  person -> pipeline : "pipeline run (form 2)"
  pipeline -> stages : "starts the stage whose prerequisites all hold"
  single_task -> tail : "branch"
  stages -> tail : "branch"
  tail -> gate : "card rendered from the sealed object"
  gate -> apply : "signed record starts the follow-on workflow"
  apply -> result_row
  result_row -> pipeline : "stage result"
  stages -> core_functions : "checks" (dashed)
  single_task -> core_functions : "checks, retrieval" (dashed)
  tail -> core_functions : "checks" (dashed)
  stages -> pause_card : "error, budget, stop or update" (red)
  single_task -> pause_card : "error, budget, stop or update" (red)
  outside_a_run -> core_functions : "runs the graphs under test, updates pack pins" (dashed)
```

### 4.2 Every graph in one table

| Graph | Name | Kind | Phase | In the first system | Ends at | Calls |
| --- | --- | --- | --- | --- | --- | --- |
| WG-00 | Master pipeline run | Sequencer | B1 | No | Start card; then waits for result rows | Stage graphs |
| WG-01 | Orchestrator core | Shared tail and single-task run | B0 | Yes | Gate A (when needed), Gate B | WG-10, WG-15 |
| WG-02 | Site and context | Stage | B1 | No | DP-BOUNDARY, DP-RULES | WG-01 |
| WG-03 | Brief and programme intake | Stage | B0 minimal; B1 | Yes, minimal | DP-BRIEF | WG-01 |
| WG-04 | Massing and options | Stage | B0 minimal; B1 | Yes, minimal | DP-OPTION | WG-01 |
| WG-05 | Space layout | Stage | B1 | No | Gate B (SG-1) | WG-01 |
| WG-06 | Building elements to LOD 300 | Stage, two segments | B2 | No | Gate B, twice (SG-2 on the second) | WG-01 |
| WG-07 | Structure | Stage | B2; B3 | No | DP-PRESIZE; acceptance of a model | WG-01 |
| WG-08 | Building services | Stage | B3; B5 | No | Acceptance of a model; Gate B | WG-01, WG-07 |
| WG-09 | Coordination to LOD 350 | Stage | B4; B5 | No | Critical openings; acceptance of coordination (SG-3) | WG-01 |
| WG-10 | Rules and compliance check | Core function | B0 | Yes | Rule conflict; statutory override | WG-01 for a fix |
| WG-11 | Drawings and documents | Stage, and the one issue pattern | B2 | No | Gate B (draft); Issue | WG-01, WG-10 |
| WG-12 | Quantities and cost | Core function | B0 | Yes | None of its own | WG-11 to issue |
| WG-13 | Fabrication and BBS draft | Stage | B5, last | No | Acceptance of the BBS draft; acceptance of a fabricator's model | WG-01, WG-07, WG-11 |
| WG-14 | UP authority submission | Stage | B2a | No | Filing and outcome records | WG-11, WG-10 |
| WG-15 | Memory and retrieval | Core function | B0 retrieval | Yes, retrieval | Promotion; confirmation | — |
| WG-16 | Rule-pack update | Outside a run | B3 | No | Pack update decision; acknowledgement | WG-10 |
| WG-17 | Evaluation harness | Developer tool | B0 minimal | Yes, minimal | None | The graphs under test |

### 4.3 The first system, drawn completely

The first system is agent form 1 (ADR-048), built in work package B0.7. It is these graphs and nothing else:

| Piece | Graph | What of it |
| --- | --- | --- |
| The run, the tail and the one gate | WG-01 | All of it. `auto_apply` is drawn and switched off |
| Job 1: explain why a check fails and propose one fix | WG-10 `explain`, then a WG-01 single-task run | The check itself is a core function |
| Job 2: a programme from a pasted table or spreadsheet | WG-03, minimal form | Code parses the file; the model only maps columns |
| Job 3: three massing options for a plot | WG-04, minimal form | Notes written one at a time; the person chooses |
| Take-off and area-rate estimate | WG-12 | As a core function |
| Retrieval | WG-15 | One full-text SQL function |
| Evaluation | WG-17, minimal form | 10 to 15 tasks; a 10-case safety set; replay from our journal |

About 10 tools, one agent profile, tiers T0 and T1, one branch, no merge, no pipeline. Everything else in this document is a later form with a phase and entry conditions.

### 4.4 The pipeline's stages

The stage table that `advance` reads is in WG-00 part 2. In short: P0 brief (WG-03) → P1 site and rules (WG-02) → the inputs, confirmed once, together, on one card → P2 and P3 studies and options (WG-04) → P4 plans (WG-05) → P5 3D raise (WG-06) → structure pre-size (WG-07) → P7 statutory submission (WG-14), which does not wait for P6 → P6 detailed architecture (WG-06) → P10 documents and BOQ (WG-11, WG-12) → P8 discipline information (WG-07, WG-08) → P9 coordination (WG-09) → P11 BBS draft (WG-13). P12 and P13 are person-led stages with documents and have no agent workflow (F-115).

---

## WG-00 Master pipeline run

> **Phase B1. Not in the first system (B0). Built as a code template with a tested `advance(run_id)` function.**

### WG-00.1 Purpose, trigger, tiers, phase

- **Purpose.** Take a project through several stages in order, from a brief and a plot towards the target the person names. The pipeline starts stages. It decides nothing else. Each stage is its own workflow (WG-02 to WG-14) and owns its own decision points. The pipeline only waits for a stage's result row.
- **Trigger.** A person's request in the agent panel, for example "take this plot and brief to LOD 300". `POST /runs` with an idempotency key starts the pipeline workflow with that key as its workflow ID.
- **Phase.** B1 (agent system form 2, change brief A.8). Entry conditions: form 1 has been measured on real tasks; `advance()` is tested for every combination of target, gate mode and decision order; the injection suite includes hidden-text and typed-field cases.
- **Tiers.** B1: T0 and T1. Every proposal of every stage goes to a person. T2 (listed command classes) may arrive inside stages at B2. T3 (a signed grant, full automation on request) may arrive at B4 on the entry conditions of section 3.6. At every tier each decision point is a person.
- **Targets.** Concept (LOD 100), sanction information (label 200, B2a), LOD 300 (B2b), LOD 350 as derived penetrations and sleeves (B4), BBS draft (the LOD 400 group, last in B5). A run covers design stages P0 to P11. P12 and P13 are person-led stages with documents and have no graph (F-115).
- **What a run to LOD 300 asks of a person (target, proposal).** At most eight approvals, at most three of them Confirm, counted as the blueprint counts them (section 20.8): the plan (Keep); the inputs, confirmed once, together (Confirm: brief, boundary, rule values); the option (Keep); the plans (Keep); the 3D raise (Keep); the pre-size (Confirm, by the engineer); the detailed model (Keep); the drawings and BOQ drafts (Keep). A statutory rule value below A2 is confirmed one by one, as a heavy approval, where it bites. The stage table below draws exactly this: eight approvals, two of them Confirm (DT-13). The Opus design needed about twenty signed decisions at T1.
- **How the inputs are confirmed once.** P0 (WG-03) and P1 (WG-02) each seal their branch and write their own card, DP-BRIEF and DP-BOUNDARY, as they always do. In a pipeline run both cards carry the card group `inputs`, so the approvals component holds them instead of showing each alone. When both are sealed, `advance` answers `confirm_inputs` and `show_inputs_card` asks for them to be shown together on one screen, with the rule sheet beside them. One act signs each held card over its own sealed hash, so two decision records are written, each owned by its stage graph, and each starts its own stage's apply. It counts as one Confirm. The group can be signed only while each card was built on the other's current seal: if the person edits the brief on that screen, the P1 card is rebuilt and sealed again first. A rule value below A2 is never on this screen.

### WG-00.2 State schema (`PipelineState` extends `BaseRunState`)

| Field | Type | Update rule | Written by | Stored in |
| --- | --- | --- | --- | --- |
| `request_ref` | reference | set-once | `receive_request` | journal |
| `target` | concept / sanction / 300 / 350 / bbs_draft | set-once (a change is a new run) | person, on the start card | run row |
| `template_id` | name of a pipeline template in code | set-once | `select_template` | run row |
| `template_params` | typed values inside the template's ranges (option count, typical-floor range, report detail) | replace | `fill_parameters`; the person on the start card | run row |
| `open_questions` | list of typed questions | replace | `fill_parameters` | run row |
| `stage_table` | rows `{stage, graph, prerequisites, status, attempt, result_ref}` | merge by stage | `advance` only | `pipeline_stage` rows |
| `decisions` | signed decision records, by decision point | append | the approvals component | `decision` rows (hash-chained) |
| `outcome` | start / wait / confirm_inputs / done, with the stage to start | replace | `advance` | run row |
| `held_cards` | cards of the group `inputs` by decision point, each with its sealed hash and the seals it was built on | merge by decision point | the approvals component, when a stage writes a held card | `card` rows |
| `gate_modes` | SG-1, SG-2, SG-3: Off / Advisory / Required | replace | person (office or project setting) | project settings |
| `summary_ref` | reference | set-once | `summary` | journal |

**The standard template (code, not model output).** `advance(run_id)` reads this table and the decision rows. A stage starts only when **all** of its prerequisites hold. It starts one stage at a time, the first in table order that is ready.

| Stage | Graph | Prerequisites (all must hold) | Ends at (owned by the stage graph) | In templates |
| --- | --- | --- | --- | --- |
| P0 Brief | WG-03 | start card signed | DP-BRIEF card sealed and held (group `inputs`) | all |
| P1 Site and rules | WG-02 | P0's card sealed (P1 reads the sealed brief) | DP-BOUNDARY card sealed and held (group `inputs`) | all |
| Inputs, once, together | approvals component, group `inputs` (`show_inputs_card`) | both held cards sealed, each built on the other's current seal | DP-BRIEF and DP-BOUNDARY signed in one act (one Confirm); each record starts its own stage's apply; then DP-RULES once per value below A2, where it bites (WG-02) | all |
| P2 Studies, P3 Options | WG-04 | DP-BRIEF and DP-BOUNDARY signed and applied; no rule value below A2 left undecided | DP-OPTION | all |
| P4 Plans | WG-05 | DP-OPTION signed and the chosen option applied | Gate B (stage gate SG-1 recorded) | sanction and above |
| P5 3D raise (label 200) | WG-06, segment P5 | P4 applied | Gate B | sanction and above |
| Structure pre-size | WG-07, pre-size path | P5 applied | DP-PRESIZE, signed by the Structural engineer | sanction and above |
| P7 Statutory submission | WG-14 | P5 applied; DP-PRESIZE accepted; sanction information checklist met; portal spike passed for the authority | Issue (WG-11), then the filing records | sanction, when asked for |
| P6 Detailed architecture (LOD 300) | WG-06, segment P6 | P5 applied; DP-PRESIZE accepted or a consultant structure accepted | Gate B (SG-2 recorded) | 300 and above |
| P10 Documents and BOQ | WG-11, WG-12 | P6 applied | Issue (WG-11) | 300 and above |
| P8 Discipline information | WG-07 and WG-08 import paths | P6 applied; consultant information supplied | acceptance of each model | 350 and above (B3) |
| P9 Coordination | WG-09 | at least two disciplines accepted | acceptance of coordination (SG-3 recorded) | 350 and above (B4) |
| P11 BBS draft | WG-13 | P9 applied; the four entry conditions of F-142 | acceptance, then Issue | bbs_draft (B5, last) |

Tests required before B1 (the state table of `advance`): for each target; for each gate mode of SG-1 to SG-3; for a brief edited on the inputs card after P1 was built (the P1 card is rebuilt before the group can be signed); for a rule value below A2 confirmed before and after the inputs are applied; for a rule sheet with no value below A2; for a refused apply; for a restart after a pause. Each case names the one stage that may start, or `confirm_inputs`, `wait` or `done`. A LOD 300 run in this table asks for eight approvals, two of them Confirm (DT-13). A LOD 300 target reaches P10 (general drawings and a BOQ). P7 does not wait for P6 (F-117).

### WG-00.3 Node table

| Node | Kind | Inputs | Outputs | Tools / calls | Retry | Timeout | Idempotency key | Failure edge |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `receive_request` | SYS | request, tier, cap, target | `pipeline_run` row | `agents.runtime` run API | io | 30 s | workflow ID = request ID | `pause_card` |
| `select_template` | SYS | target, phase switches | template ID; stage table rows; decision points per stage | template table in code (no model) | none | 5 s | pure | `pause_card` |
| `fill_parameters` | LLM (lead planner) | request text, template parameter schema with ranges | typed parameter values inside ranges, marked assumption; typed questions for missing inputs | Pydantic AI structured output; no tools | model | 120 s | `(run_id, "params", answers_ref)` | `pause_card` |
| `validate_run` | SYS (policy) | template, parameters, office policy | verdict with reasons: tier within the office cap; estimate within the cap; target allowed in this phase; authority and regulatory family named | `agents.runtime` policy | none | 5 s | pure | `pause_card` |
| `route_valid` | ROUTER | verdict | next node | — | — | — | — | — |
| `gate_start` | GATE (Gate A for the pipeline; Keep) | stage list, decision points, parameters and assumptions, cost estimate, caps, authority and regulatory family, answers to the questions | signed approval over the plan hash. At T3 (from B4) a signed grant as a heavy approval | approvals component | gate | none | card ID; follow-on ID `(approval_id, attempt)` | stays open; card expires after 7 days |
| `advance` | SYS (deterministic) | stage table, decision rows, gate modes | `outcome`: start (one stage), wait, or done; stage row set to started with its attempt number | `agents.runtime` pipeline (pure function plus one row write) | io | 5 s | `(run_id, "advance", trigger row ID)` | `pause_card` |
| `route_next` | ROUTER | `outcome` | next node | — | — | — | — | — |
| `start_stage` | CHILD (a stage graph, WG-02 to WG-14) | stage, inputs at revision R, run controls | stage workflow started; the pipeline does not wait on it | `DBOS.start_workflow_async(stage_fn, ...)` under `SetWorkflowID` | io | 30 s | workflow ID `(run_id, stage, attempt)` | `pause_card` |
| `wait_result` | SYS | — | nothing runs. A stage result row or a signed decision record starts the next pipeline step | result rows; reconciler | io | 30 s | none needed | `pause_card` |
| `show_inputs_card` | SYS | held cards of the group `inputs` with their seals | one screen: brief card, boundary card, rule sheet; signable only while the seals agree | approvals component (card group); renders each card from its sealed object | io | 30 s | `(run_id, "inputs", seals hash)` | `pause_card` |
| `summary` | SYS | stage results, decisions, ledger | what was applied and who approved it, what waits, cost, revision delta | report assembly; core revision delta | io | 60 s | `(run_id, node)` | `pause_card` |
| `pause_card` | SYS | error value, budget reached, turn cap, refusal, stop pressed, or an update interrupted the run | branch sealed for inspection only and kept, never offered as a proposal; card with Restart from the last approved gate, Raise the cap (H-17), or Discard | `agents.runtime` policy; `DBOS.cancel_workflow(..., cancel_children=True)` on stop | io | 30 s | `(run_id, "pause", attempt)` | the card is retried by the reconciler |

### WG-00.4 Edge table

| From | To | Type | Condition / label |
| --- | --- | --- | --- |
| start | `receive_request` | normal | request with idempotency key |
| `receive_request` | `select_template` | normal |  |
| `select_template` | `fill_parameters` | normal |  |
| `fill_parameters` | `validate_run` | normal |  |
| `validate_run` | `route_valid` | normal |  |
| `route_valid` | `gate_start` | conditional | `verdict.ok` |
| `route_valid` | `pause_card` | conditional | `not verdict.ok` (reasons on the card) |
| `gate_start` | `advance` | gate | start card approved; the pipeline step starts with ID `(approval_id, attempt)` |
| `advance` | `route_next` | normal |  |
| `route_next` | `start_stage` | conditional | `outcome == "start"` (exactly one stage; all its prerequisites hold) |
| `route_next` | `wait_result` | conditional | `outcome == "wait"` (a decision or a stage result is still open) |
| `route_next` | `show_inputs_card` | conditional | `outcome == "confirm_inputs"` (every card of the group `inputs` is sealed and no card of it is signed) |
| `show_inputs_card` | `wait_result` | normal | the pipeline step ends; the signed records start the stages' applies |
| `route_next` | `summary` | conditional | `outcome == "done"` (the last stage of the template has its result row) |
| `start_stage` | `wait_result` | normal | the pipeline step workflow ends here |
| `wait_result` | `advance` | gate | a stage result row was written after the stage's own gate and apply, or a decision record was signed |
| `summary` | end | normal | summary card |
| any step | `pause_card` | fail | a step failed after its retries, the budget ceiling was reached, Stop was pressed, or an update interrupted the run |
| `pause_card` | end | normal | run paused; nothing is lost; the branch is sealed and kept |
| `pause_card` | `advance` | restart | the person restarts; the run re-enters after its last approved gate with `attempt + 1`; recorded steps are not repeated |

### WG-00.5 Mermaid

```mermaid
flowchart TD
    start_(["start"]):::terminal
    receive_request["receive_request: create the pipeline run row"]
    select_template["select_template: pick the code template for the target"]
    fill_parameters["fill_parameters: fill template parameters and list questions"]:::llm
    validate_run["validate_run: check tier, cap, phase and inputs"]
    route_valid{"route_valid"}:::router
    gate_start{{"gate_start: pipeline start card"}}:::gate
    advance["advance: advance(run_id): which stage may start"]
    route_next{"route_next"}:::router
    start_stage[["start_stage: start the stage workflow"]]:::child
    wait_result["wait_result: pipeline step ends; waits as rows"]
    show_inputs_card["show_inputs_card: show the held input cards as one screen"]
    summary["summary: summary card"]
    pause_card["pause_card: pause card to the person who started the run"]:::fail
    any_step(["any step"]):::terminal
    done(["end"]):::terminal

    start_ -->|"request"| receive_request
    receive_request --> select_template
    select_template --> fill_parameters
    fill_parameters --> validate_run
    validate_run --> route_valid
    route_valid -.->|"verdict ok"| gate_start
    route_valid -.->|"verdict not ok"| pause_card
    gate_start -->|"signed: start card approved"| advance
    advance --> route_next
    route_next -.->|"outcome start"| start_stage
    route_next -.->|"outcome wait"| wait_result
    route_next -.->|"outcome confirm_inputs"| show_inputs_card
    show_inputs_card -->|"pipeline step ends"| wait_result
    route_next -.->|"outcome done"| summary
    start_stage -->|"pipeline step ends"| wait_result
    wait_result -->|"signed: stage result row or decision record"| advance
    summary -->|"summary card"| done
    any_step -.->|"fail: error, budget, stop or update"| pause_card
    pause_card -->|"paused; branch kept"| done
    pause_card -.->|"restart: after the last approved gate"| advance

    classDef default fill:#f8f9fa,stroke:#868e96
    classDef terminal fill:#212529,color:#ffffff
    classDef llm fill:#fff4e6,stroke:#e8590c
    classDef core fill:#e7f5ff,stroke:#1971c2
    classDef gate fill:#ffe3e3,stroke:#c92a2a,stroke-width:2px
    classDef router fill:#f1f3f5,stroke:#495057,stroke-dasharray:3 3
    classDef queue fill:#ebfbee,stroke:#2f9e44
    classDef child fill:#f3f0ff,stroke:#7048e8
    classDef fail fill:#fff5f5,stroke:#c92a2a,stroke-dasharray:4 2
```

### WG-00.6 DIAGRAM

```
DIAGRAM: WG-00 master pipeline run
Layout: top row left to right: receive_request, select_template, fill_parameters, validate_run, route_valid, gate_start; centre: a loop of advance, route_next, start_stage (or show_inputs_card), wait_result with the stage graphs WG-02 to WG-14 shown as a stack behind start_stage; right: summary and end; bottom rail: pause_card.
NODES
  start ; end                                                 group: Terminals
  receive_request (create the pipeline run row)                group: System
  select_template (pick the code template for the target)      group: System
  fill_parameters (fill template parameters and list questions) group: Model
  validate_run (check tier, cap, phase and inputs)             group: System
  route_valid ()                                               group: Routers
  gate_start (pipeline start card)                             group: Gates
  advance (advance(run_id), which stage may start)             group: System
  route_next ()                                                group: Routers
  start_stage (start the stage workflow)                       group: Child workflows
  wait_result (pipeline step ends, waits as rows)              group: System
  show_inputs_card (show the held input cards as one screen)   group: System
  summary (summary card)                                       group: System
  pause_card (pause card to the person who started the run)    group: Failure rail
EDGES
  start -> receive_request : "request"
  receive_request -> select_template
  select_template -> fill_parameters
  fill_parameters -> validate_run
  validate_run -> route_valid
  route_valid -> gate_start : "verdict ok" (dashed)
  route_valid -> pause_card : "verdict not ok" (dashed)
  gate_start -> advance : "signed record starts the follow-on workflow: start card approved"
  advance -> route_next
  route_next -> start_stage : "outcome start" (dashed)
  route_next -> wait_result : "outcome wait" (dashed)
  route_next -> show_inputs_card : "outcome confirm_inputs" (dashed)
  show_inputs_card -> wait_result : "pipeline step ends"
  route_next -> summary : "outcome done" (dashed)
  start_stage -> wait_result : "pipeline step ends"
  wait_result -> advance : "signed record starts the follow-on workflow: stage result row or decision record"
  summary -> end : "summary card"
  any step -> pause_card : "error, budget, stop or update" (red)
  pause_card -> end : "paused; branch kept"
  pause_card -> advance : "restart: after the last approved gate" (dashed, red)
```

### WG-00.7 Human-in-the-loop points

| Gate | Weight and role | What is approved | Notes |
| --- | --- | --- | --- |
| `gate_start` | Keep (weight 1); project owner or editor | The plan hash: template, parameters, caps, authority and regulatory family. It confirms no brief or site value | At T3 (from B4) the same card carries the grant, which is a heavy approval with a passkey. Raising a cap later is H-17 |
| Inputs card (`show_inputs_card`) | Confirm (weight 2), one act; project owner or editor | DP-BRIEF and DP-BOUNDARY, each over its own sealed hash, on one screen with the rule sheet | The cards belong to WG-03 and WG-02; this graph only asks for them to be shown together. Signing writes two decision records. A rule value below A2 is never confirmed here |
| Decision points | Owned by the stage graphs, not by this graph | DP-BRIEF (WG-03), DP-BOUNDARY and DP-RULES (WG-02), DP-OPTION (WG-04), DP-PRESIZE (WG-07) | Each is defined once. The pipeline never shows a second card for the same content |
| Stage gates SG-1 to SG-3 | Off, Advisory (default) or Required | Recorded by the stage that reaches them (WG-05, WG-06, WG-09) on that stage's own approval card | In Required mode the issue pattern (WG-11) refuses to issue that stage's set until the record exists. Gate mode never switches off the approval of an agent proposal |

A phone may pause, stop, answer a question and choose between option cards for non-statutory decisions. It never Keeps a proposal with statutory changes, never Confirms a rule value and never Issues (F-162).

### WG-00.8 Failure modes and recovery

| Failure | Recovery |
| --- | --- |
| Crash mid-node | DBOS recovers the pipeline step at its last completed step. `start_stage` uses a fixed workflow ID, so a repeat returns the existing stage workflow, whatever its status. A stage that ended in error is started again only with `attempt + 1`, by a person's restart |
| Model timeout in `fill_parameters` | Retry policy `model`; then `pause_card`. The person may fill the parameters by hand on the start card |
| Budget reached | The run pauses with a card ("raise the cap?"). Nothing is cancelled or discarded (F-086) |
| A decision stays open | Nothing runs. The card waits as a row and expires after 7 days; expiry decides nothing, the sealed branch is kept, and a fresh card is issued from current state when a person asks (DT-12). No provisional work is started (F-091) |
| A stage's apply is refused | The stage rebuilds its proposal on current main and shows a fresh card (WG-01). `advance` sees no result row and answers `wait` |
| Code update while a run is in flight | Start-up finds workflows of the old application version, cancels them, seals their branches and writes a pause card: "interrupted by an update: restart from the last approved gate" (section 3.5) |
| Stop pressed | `DBOS.cancel_workflow` with `cancel_children=True`; branches sealed and kept; `pause_card` |

### WG-00.9 Changed from the Opus edition

- Changed from the Opus edition (F-104): the routers `route_target` and `route_gate` and the gate fan-in are replaced by one deterministic function, `advance(run_id)`, with an explicit AND over prerequisites and a state table to test. The six routing faults of the Opus edge table were undefined routing; corrected on verification: they are described as undefined, not as a certain skip or a certain endless loop.
- Changed from the Opus edition (F-103): every decision gate (DP-BRIEF, DP-BOUNDARY, DP-RULES, DP-OPTION, DP-PRESIZE) and the stage approval gate are removed from this graph. Each lives once, in its stage graph. The pipeline only waits for result rows.
- Changed from the Opus edition (F-068): `plan_pipeline` (a model writing stages, decision points and provisional marks) is replaced by `select_template` (code) and `fill_parameters` (a model fills typed parameters inside ranges and asks questions).
- Changed from the Opus edition (F-113): `start_stage` is a node with its own edges, not also a pattern note.
- Removed from the Opus edition (F-091): `prov_p1_context` and every provisional start. P1 starts only after DP-BRIEF. Provisional work returns only on its trigger (a measured wait at decision points that users object to).
- Removed from the Opus edition (F-103): the duplicate `stage_presize` and `gate_d_presize`. Pre-size is owned by WG-07 and started by `advance`.
- Changed from the Opus edition (F-117): the template lets P7 follow P5 on the sanction checklist; a LOD 300 target reaches P10 drawings and a BOQ; when every rule value is A2 or better P2 starts after DP-BOUNDARY alone.
- Changed from the Opus edition (F-086): `halt` on a budget refusal is replaced by a pause with a card.
- Removed from the Opus edition (F-097): `escalate → end` and "page operator". A paused run restarts from its last approved gate; the person who started it is told.
- Changed from the Opus edition (F-091): grant lifetime: when T3 arrives (B4) the grant counts running time only, or is renewed at each decision the same person signs.
- Changed from the Opus edition (F-148): the brief and the boundary are confirmed once, together, on one inputs card (`show_inputs_card`, card group `inputs`, DT-13); the start card confirms no input. A LOD 300 run asks for eight approvals, two of them Confirm, inside the target of at most eight with at most three Confirm.

---
## WG-01 Orchestrator core: the shared tail and the single-task run

> **First system (B0). This is agent system form 1: one agent, one task at a time, one branch, one gate.**

### WG-01.1 Purpose, trigger, tiers, phase

- **Purpose.** Two things, in one graph because they share every node after the work is done.
  1. **The shared tail.** Every workflow that changes the model ends the same way: verify on the branch → seal → card → a person approves → the authority applies on main → record. Stage graphs call the tail; they do not copy it.
  2. **The single-task run.** One request, one agent, one proposal branch. This is the only place where a model runs a free tool loop (the "ad hoc request" profile). In B0 it serves three jobs: explain why a check fails and propose one fix; a programme from a pasted table (WG-03, minimal form); three massing options for a plot (WG-04, minimal form).
- **Three ways in.** (a) A person's request starts a single-task run at `start_run`. (b) A stage workflow calls the tail at `verify` with its branch. (c) A signed decision record of a stage graph starts the apply at `apply`.
- **Trigger.** `POST /runs` with an idempotency key (the workflow ID).
- **Phase and tiers.** B0: T0 (suggest, writes nothing) and T1 (propose and wait). `auto_apply` is drawn so that the later form is visible, but `auto_apply_ok` is false in every build before B2. T2 arrives at B2 at the earliest, T3 at B4 at the earliest, each on the entry conditions of section 3.6.
- **Library use.** `agent_turn`, `route_turn` and `call_tools` are one call of Pydantic AI's `agent.run()` inside our `@DBOS.workflow`, with the `DBOSDurability` capability. The library runs the model-and-tool loop. Each model request is a DBOS step. Each tool is our own `@DBOS.step` that calls the core through our interface.

### WG-01.2 State schema (`RunState` extends `BaseRunState`)

| Field | Type | Update rule | Written by | Stored in |
| --- | --- | --- | --- | --- |
| `task_kind` | name from the task table in code (explain_and_fix, programme_from_table, massing_options, or a stage name) | set-once | `start_run` or the calling stage | run row |
| `context_ref` | reference | replace | `load_context` | journal |
| `acceptance_set` | list of check IDs for this task kind | set-once | `estimate`, from the table in code. Never from the model | run row |
| `plan_ref`, `plan_hash` | the task as data: scope resolved at R, tool set, estimate, ceilings | replace; re-resolved on resume | `estimate`, `recheck_plan` | `task_plan` row |
| `answers_ref`, `questions_asked` | reference; bool | replace; set-once to true | approvals component; `agent_turn` | run row |
| `branch_id` | one proposal branch | set-once per attempt | `create_branch` or the calling stage | core |
| `turns`, `continuations` | int (turn cap about 30; continuation cap 2) | replace | `agent_turn` | run row |
| `finish` | tool_calls / completed / truncated / refused / questions | replace | `agent_turn`, from the model's `finish_reason` and output type | run row |
| `fix_rounds` | int (cap from run controls, default 2) | replace | `verify` | run row |
| `checks_ref` | verification and acceptance results, before and after; the "what got worse" and "not checked" lists | replace | `verify` (the authority) | core results |
| `card_kind` | proposal (Gate B) or decision (a stage's decision point) | set-once | caller | run row |
| `seal` | `{proposal_hash, checks_passed, branch_log_hash}`. `proposal_hash` is the one hash over the branch state, the change list and the check results (DT-10); the branch-log hash is a separate record beside it | set-once per seal | `seal` | core |
| `auto_apply_ok` | bool, with reasons | replace | `core.authority` only | core |
| `approval_ref` | signed record: weight, role, hash, groups and sheets opened, device class | set-once | approvals component | `approval` row |
| `apply_result`, `rebase_count` | applied / refused with reasons; int (cap 2) | replace | `apply`, `auto_apply` | core; run row |
| `run_record_ref`, `result_row` | references | set-once | `record` | journal; `stage_result` row |

### WG-01.3 Node table

| Node | Kind | Inputs | Outputs | Tools / calls | Retry | Timeout | Idempotency key | Failure edge |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `start_run` | SYS | request, tier, run controls, selection | run row; profile version set (model ID, prompt hash, tool-schema hash) recorded for the whole run | `agents.runtime` run API | io | 30 s | workflow ID = request ID | `pause_card` |
| `load_context` | SYS (core and SQL function) | signed run context | context pack as references: clause look-ups, full-text hits over project documents, the run record | `server.context` retrieval; one call, not a workflow | io | 60 s | `(run_id, "context", R)` | continue with an empty pack, labelled "no memory" |
| `estimate` | SYS (policy) | task kind, selection, tier | scope at R; acceptance set from the table; tool set (read-only at T0; about 10 tools in form 1); cost estimate; budget ceiling | `agents.runtime` policy tables | none | 5 s | pure | `pause_card` |
| `route_gate_a` | ROUTER | tier, plan, estimate | next node | — | — | — | — | — |
| `gate_a` | GATE (Gate A; Keep) | task, scope, estimate, tool set | signed approval over `plan_hash` | approvals component | gate | none | card ID; follow-on ID `(approval_id, attempt)` | stays open; card expires after 7 days |
| `recheck_plan` | SYS (policy) | signed plan, current main | scopes re-resolved; new `plan_hash` | `agents.runtime` policy | none | 5 s | pure | `pause_card` |
| `route_recheck` | ROUTER | old and new `plan_hash` | next node | — | — | — | — | — |
| `create_branch` | CORE | plan | branch ID; scope registered | `core.authority` branch command | core | 60 s | `(run_id, "branch", attempt)` | `pause_card` |
| `agent_turn` | LLM (ad hoc request profile) | context pack, tool results, check failures if any | tool calls with typed parameters, or a final typed output, or typed questions; `finish`, `turns` | `agent.run()` with `DBOSDurability`; budget checked before each request; SDK retries 0 | model | 120 s | recorded model output ID (a step of the library) | `pause_card` |
| `route_turn` | ROUTER | `finish`, `turns`, `continuations`, budget, tier | next node | — | — | — | — | — |
| `call_tools` | CORE | typed tool calls (references and intent values; never coordinates) | change-set IDs; refusals returned to the model as tool results | our `@DBOS.step` tools → core interface, propose-only | core | 60 s | `workflow_id:run_step:tool_call_id` | refusal → back to `agent_turn` as a tool result; lasting error → `pause_card` |
| `gate_questions` | GATE (questions, asked once) | typed questions | typed answers (`answers_ref`) | approvals component records the answers | gate | none | card ID | stays open; card expires after 7 days |
| `verify` | CORE (authority) | branch; acceptance set; project-wide checks | results before and after: rules, programme fit, clash, quantities, acceptance; "what got worse"; "not checked"; `fix_rounds` | `core.authority` verify | core | 300 s (to be measured) | `(branch state fingerprint)` | `pause_card` |
| `route_verify` | ROUTER | `checks_ref`, `fix_rounds` | next node | — | — | — | — | — |
| `seal` | CORE (authority) | branch, `checks_ref` | `proposal_hash`; `checks_passed`; hash of the branch log (refused tool calls included) | `core.authority` seal | core | 60 s | `(branch state fingerprint)` | `pause_card` |
| `route_apply` | ROUTER | `card_kind`, `auto_apply_ok` | next node | — | — | — | — | — |
| `gate_b` | GATE (Gate B; Keep, or Confirm when a statutory result is worse) | rendered from the sealed object: what got worse; not checked; what changed; the visual; grouped change list, statutory groups first; the agent's note marked not verified | Keep (signed over `proposal_hash`), Review later, or Discard. A failed check needs a recorded acceptance per failure | approvals component | gate | none | card ID; follow-on ID `(approval_id, attempt)` | stays open; card expires after 7 days |
| `apply` | CORE (authority) | signed approval, seal | the authority checks signature, role, expiry, single use and seal hash; re-executes on current main; re-checks; applies with an `AppliedUnder` record, or refuses | `proposal.apply` | core | 300 s (to be measured) | approval ID; a repeat of an applied approval returns the earlier result | `route_apply_result` |
| `auto_apply` | CORE (authority; later form: T2 from B2, T3 from B4) | seal; allow-list or grant | applied, or refused by the authority's own checks | `proposal.apply` with allow-list or grant | core | 300 s (to be measured) | `(grant or list ID, proposal_hash)` | `route_apply_result` |
| `route_apply_result` | ROUTER | `apply_result`, `rebase_count` | next node | — | — | — | — | — |
| `record` | SYS | everything above, as references | run record (model IDs, tool calls, revisions, checks, approval, cost, fingerprints); stage result row with `continue_with`; no model call | `agents.runtime` journal | io | 60 s | `(run_id, node)` | retried by the reconciler |
| `pause_card` | SYS | error value, budget reached, turn cap, refusal, stop pressed, or an update interrupted the run | branch sealed for inspection only and kept, never offered as a proposal; card with Restart from the last approved gate, Raise the cap (H-17), or Discard | `agents.runtime` policy; `DBOS.cancel_workflow(..., cancel_children=True)` on stop | io | 30 s | `(run_id, "pause", attempt)` | the card is retried by the reconciler |

**How `auto_apply_ok` is computed (the unsafe apply, closed).** The authority computes it. No model, planner, orchestrator setting or grant can set it. It is true only when **all** of these hold:

1. the build has the tier switched on for this phase (never before B2 for T2, never before B4 for T3);
2. the sealed `checks_passed` is true: **every** verification check and **every** acceptance check passed, of any severity (rules of every severity, programme fit, clash, quantities reconciliation);
3. the authority's own re-check on current main gives the same result: nothing got worse;
4. the branch log holds no refused tool call;
5. no element authored by a person, and no element applied under a person's approval, is changed;
6. T2: every command is in the office allow-list of command classes with no dependants. T3: the proposal is inside the scope, limits and lifetime of a signed grant that the authority verified itself;
7. the card kind is a proposal (a decision point always goes to a person), no life-safety group is touched, and no earlier automatic apply of this proposal was refused.

If any one is false the proposal goes to `gate_b`. These conditions are fixed in the authority's code and cannot be edited in a grant. "Wrong-role signature refused" and "failed proposal never auto-applied" are cases of FF-18.

### WG-01.4 Edge table

| From | To | Type | Condition / label |
| --- | --- | --- | --- |
| start | `start_run` | conditional | `entry == "single_task"`: a person's request (idempotency key) |
| start | `verify` | conditional | `entry == "tail"`: a stage workflow hands over its branch |
| start | `apply` | gate | `entry == "apply"`: a signed decision record of a stage graph (DP-BRIEF, DP-BOUNDARY, DP-OPTION, DP-PRESIZE and the acceptance gates) |
| `start_run` | `load_context` | normal |  |
| `load_context` | `estimate` | normal |  |
| `estimate` | `route_gate_a` | normal |  |
| `route_gate_a` | `agent_turn` | conditional | `tier == "T0"` (read tools only; no branch; nothing is written) |
| `route_gate_a` | `create_branch` | conditional | `tier != "T0" and plan.single_task and plan.inside_selection and estimate < gate_a_skip` (₹50, proposal) |
| `route_gate_a` | `gate_a` | conditional | `tier != "T0" and not (plan.single_task and plan.inside_selection and estimate < gate_a_skip)` |
| `gate_a` | `recheck_plan` | gate | plan approved; scopes are resolved again on current main |
| `recheck_plan` | `route_recheck` | normal |  |
| `route_recheck` | `create_branch` | conditional | `plan_hash == signed_plan_hash` |
| `route_recheck` | `gate_a` | conditional | `plan_hash != signed_plan_hash` (the model moved; a new card) |
| `create_branch` | `agent_turn` | normal |  |
| `agent_turn` | `route_turn` | normal |  |
| `route_turn` | `call_tools` | conditional | `finish == "tool_calls" and turns < turn_cap and not budget_reached` |
| `call_tools` | `agent_turn` | normal | next turn: results and refusals both go back as tool results |
| `route_turn` | `agent_turn` | conditional | `finish == "truncated" and continuations < 2` (continue the cut output) |
| `route_turn` | `gate_questions` | conditional | `finish == "questions" and not questions_asked` |
| `gate_questions` | `agent_turn` | gate | answers given; `answers_ref` joins the step key, so the same questions cannot come back from the journal |
| `route_turn` | `record` | conditional | `finish == "completed" and tier == "T0"` (suggestions only) |
| `route_turn` | `verify` | conditional | `finish == "completed" and tier != "T0"` |
| `route_turn` | `pause_card` | conditional | none of the above: `finish == "refused"`, or the turn cap, or the budget ceiling, or a third truncation, or questions already asked |
| `verify` | `route_verify` | normal |  |
| `route_verify` | `agent_turn` | conditional | `not checks.all_passed and fix_rounds < fix_cap` (single-task run: the failures go back to the model; a stage workflow returns to its own fix node instead) |
| `route_verify` | `seal` | conditional | `checks.all_passed or fix_rounds >= fix_cap` (the seal records the result; a failed proposal can only go to a person) |
| `seal` | `route_apply` | normal |  |
| `route_apply` | `auto_apply` | conditional | `card_kind == "proposal" and auto_apply_ok` (false before B2) |
| `route_apply` | `gate_b` | conditional | `card_kind == "proposal" and not auto_apply_ok` |
| `route_apply` | end | conditional | `card_kind == "decision"`: the seal goes back to the stage graph, which shows its own decision card over this hash |
| `gate_b` | `apply` | gate | Keep; the apply workflow starts with ID `(approval_id, attempt)` |
| `gate_b` | `record` | gate | Discard; the sealed branch is kept for 7 days, for inspection only, then removed |
| `apply` | `route_apply_result` | normal |  |
| `auto_apply` | `route_apply_result` | normal |  |
| `route_apply_result` | `record` | conditional | `apply_result == "applied"` |
| `route_apply_result` | `verify` | conditional | `apply_result == "refused" and rebase_count < 2` (rebuilt by re-execution on current main; verified again; a fresh seal and a fresh card) |
| `route_apply_result` | `pause_card` | conditional | `apply_result == "refused" and rebase_count >= 2` |
| `record` | end | normal | result row written; `continue_with` starts the caller's next segment or the pipeline's `advance` |
| any step | `pause_card` | fail | a step failed after its retries, the budget ceiling was reached, Stop was pressed, or an update interrupted the run |
| `pause_card` | end | normal | run paused; nothing is lost; the branch is sealed and kept |
| `pause_card` | `load_context` | restart | the person restarts; the run re-enters after its last approved gate with `attempt + 1`; recorded steps are not repeated |

**Loops and their caps.** Agent loop: `turn_cap` (about 30). Truncation: 2 continuations. Questions: asked once. Fix loop: `fix_cap` (run control, default 2). Rebuild after a refused apply: 2. The loop through `gate_a` needs a new signed record each time. All caps come from run controls and profile definitions on the server, never from the model.

### WG-01.5 Mermaid

```mermaid
flowchart TD
    start_(["start"]):::terminal
    start_run["start_run: create the run row"]
    load_context["load_context: retrieve context (WG-15 retrieval function)"]
    estimate["estimate: resolve scope, checks, tools, cost"]
    route_gate_a{"route_gate_a"}:::router
    gate_a{{"gate_a: plan card"}}:::gate
    recheck_plan["recheck_plan: policy again on resume"]
    route_recheck{"route_recheck"}:::router
    create_branch["create_branch: one proposal branch at R"]:::core
    agent_turn["agent_turn: one model request of the agent loop"]:::llm
    route_turn{"route_turn"}:::router
    call_tools["call_tools: run the tool calls on the branch"]:::core
    gate_questions{{"gate_questions: questions card"}}:::gate
    verify["verify: all checks on the branch, on completion"]:::core
    route_verify{"route_verify"}:::router
    seal["seal: seal the branch with its check results"]:::core
    route_apply{"route_apply"}:::router
    gate_b{{"gate_b: proposal card"}}:::gate
    apply["apply: verify the approval and apply on main"]:::core
    auto_apply["auto_apply: apply without a person, inside the allow-list or a signed grant"]:::core
    route_apply_result{"route_apply_result"}:::router
    record["record: run record and result row"]
    pause_card["pause_card: pause card to the person who started the run"]:::fail
    any_step(["any step"]):::terminal
    done(["end"]):::terminal

    start_ -.->|"single-task request"| start_run
    start_ -.->|"tail called by a stage"| verify
    start_ -->|"signed: decision record of a stage graph"| apply
    start_run --> load_context
    load_context --> estimate
    estimate --> route_gate_a
    route_gate_a -.->|"tier T0"| agent_turn
    route_gate_a -.->|"T1 and small single task"| create_branch
    route_gate_a -.->|"T1 and plan needs approval"| gate_a
    gate_a -->|"signed: plan approved"| recheck_plan
    recheck_plan --> route_recheck
    route_recheck -.->|"plan unchanged"| create_branch
    route_recheck -.->|"plan changed"| gate_a
    create_branch --> agent_turn
    agent_turn --> route_turn
    route_turn -.->|"tool calls"| call_tools
    call_tools -->|"next turn"| agent_turn
    route_turn -.->|"truncated, continue"| agent_turn
    route_turn -.->|"questions, not yet asked"| gate_questions
    gate_questions -->|"signed: answers given"| agent_turn
    route_turn -.->|"completed at T0"| record
    route_turn -.->|"completed at T1"| verify
    route_turn -.->|"refused, cap or budget"| pause_card
    verify --> route_verify
    route_verify -.->|"failed, fix rounds left"| agent_turn
    route_verify -.->|"passed, or fix cap reached"| seal
    seal --> route_apply
    route_apply -.->|"proposal and auto_apply_ok"| auto_apply
    route_apply -.->|"proposal, to a person"| gate_b
    route_apply -.->|"decision card of a stage"| done
    gate_b -->|"signed: Keep"| apply
    gate_b -->|"signed: Discard"| record
    apply --> route_apply_result
    auto_apply --> route_apply_result
    route_apply_result -.->|"applied"| record
    route_apply_result -.->|"refused, rebuild"| verify
    route_apply_result -.->|"refused twice"| pause_card
    record -->|"result row"| done
    any_step -.->|"fail: error, budget, stop or update"| pause_card
    pause_card -->|"paused; branch kept"| done
    pause_card -.->|"restart: after the last approved gate"| load_context

    classDef default fill:#f8f9fa,stroke:#868e96
    classDef terminal fill:#212529,color:#ffffff
    classDef llm fill:#fff4e6,stroke:#e8590c
    classDef core fill:#e7f5ff,stroke:#1971c2
    classDef gate fill:#ffe3e3,stroke:#c92a2a,stroke-width:2px
    classDef router fill:#f1f3f5,stroke:#495057,stroke-dasharray:3 3
    classDef queue fill:#ebfbee,stroke:#2f9e44
    classDef child fill:#f3f0ff,stroke:#7048e8
    classDef fail fill:#fff5f5,stroke:#c92a2a,stroke-dasharray:4 2
```

### WG-01.6 DIAGRAM

```
DIAGRAM: WG-01 orchestrator core: the shared tail and the single-task run
Layout: left column: the three entries from start; top band left to right: start_run, load_context, estimate, route_gate_a, gate_a, recheck_plan, route_recheck, create_branch; centre: the agent loop agent_turn, route_turn, call_tools with gate_questions beside it; lower band left to right (the shared tail): verify, route_verify, seal, route_apply, gate_b, apply, route_apply_result, record, end; auto_apply drawn dashed above apply as a later form; bottom rail: pause_card.
NODES
  start ; end                                                 group: Terminals
  start_run (create the run row)                               group: System
  load_context (retrieve context (WG-15 retrieval function))   group: System
  estimate (resolve scope, checks, tools, cost)                group: System
  route_gate_a ()                                              group: Routers
  gate_a (plan card)                                           group: Gates
  recheck_plan (policy again on resume)                        group: System
  route_recheck ()                                             group: Routers
  create_branch (one proposal branch at R)                     group: Core
  agent_turn (one model request of the agent loop)             group: Model
  route_turn ()                                                group: Routers
  call_tools (run the tool calls on the branch)                group: Core
  gate_questions (questions card)                              group: Gates
  verify (all checks on the branch, on completion)             group: Core
  route_verify ()                                              group: Routers
  seal (seal the branch with its check results)                group: Core
  route_apply ()                                               group: Routers
  gate_b (proposal card)                                       group: Gates
  apply (verify the approval and apply on main)                group: Core
  auto_apply (apply without a person, inside the allow-list or a signed grant) group: Core
  route_apply_result ()                                        group: Routers
  record (run record and result row)                           group: System
  pause_card (pause card to the person who started the run)    group: Failure rail
EDGES
  start -> start_run : "single-task request" (dashed)
  start -> verify : "tail called by a stage" (dashed)
  start -> apply : "signed record starts the follow-on workflow: decision record of a stage graph"
  start_run -> load_context
  load_context -> estimate
  estimate -> route_gate_a
  route_gate_a -> agent_turn : "tier T0" (dashed)
  route_gate_a -> create_branch : "T1 and small single task" (dashed)
  route_gate_a -> gate_a : "T1 and plan needs approval" (dashed)
  gate_a -> recheck_plan : "signed record starts the follow-on workflow: plan approved"
  recheck_plan -> route_recheck
  route_recheck -> create_branch : "plan unchanged" (dashed)
  route_recheck -> gate_a : "plan changed" (dashed)
  create_branch -> agent_turn
  agent_turn -> route_turn
  route_turn -> call_tools : "tool calls" (dashed)
  call_tools -> agent_turn : "next turn"
  route_turn -> agent_turn : "truncated, continue" (dashed)
  route_turn -> gate_questions : "questions, not yet asked" (dashed)
  gate_questions -> agent_turn : "signed record starts the follow-on workflow: answers given"
  route_turn -> record : "completed at T0" (dashed)
  route_turn -> verify : "completed at T1" (dashed)
  route_turn -> pause_card : "refused, cap or budget" (dashed)
  verify -> route_verify
  route_verify -> agent_turn : "failed, fix rounds left" (dashed)
  route_verify -> seal : "passed, or fix cap reached" (dashed)
  seal -> route_apply
  route_apply -> auto_apply : "proposal and auto_apply_ok" (dashed)
  route_apply -> gate_b : "proposal, to a person" (dashed)
  route_apply -> end : "decision card of a stage" (dashed)
  gate_b -> apply : "signed record starts the follow-on workflow: Keep"
  gate_b -> record : "signed record starts the follow-on workflow: Discard"
  apply -> route_apply_result
  auto_apply -> route_apply_result
  route_apply_result -> record : "applied" (dashed)
  route_apply_result -> verify : "refused, rebuild" (dashed)
  route_apply_result -> pause_card : "refused twice" (dashed)
  record -> end : "result row"
  any step -> pause_card : "error, budget, stop or update" (red)
  pause_card -> end : "paused; branch kept"
  pause_card -> load_context : "restart: after the last approved gate" (dashed, red)
```

### WG-01.7 Human-in-the-loop points

| Gate | Weight and role | What is approved | Rule |
| --- | --- | --- | --- |
| `gate_questions` | Not an approval. Any project editor | Typed answers | Asked once. The agent must not guess a missing value. Unanswered questions are carried onto the card |
| `gate_a` | Keep (weight 1). Project owner or editor | `plan_hash` | Skipped for one task inside the selection with an estimate under ₹50 (proposal). The card expires after 7 days. On resume the plan is resolved again; a changed hash returns here |
| `gate_b` | Keep (weight 1): a click on the approvals component with a valid session. Confirm (weight 2) when the Keep makes a statutory result worse. Role declared by the proposal kind and written into the signed payload | `proposal_hash` of the sealed branch, rendered by the approvals component itself | Buttons: Discard, Review later, Keep. No keyboard default on Keep. No "approve all". "Keep selected" is not offered until a subset can be rebuilt, verified, sealed and shown first. At most 2,000 changes per proposal; "large" above 200. The card expires after 7 days |
| `auto_apply` | No person. Later form only | — | Only when `auto_apply_ok` is true (seven conditions above). Auto-applied changes appear in the daily digest with one-click undo, dependants shown |

The record of every approval holds the weight, the role, which groups, levels and sheets were opened, the "what got worse" and "not checked" lists as shown, and the device class. The words on a card are never "compliant", "approved" or a bare "pass"; they are "no breach found in N checks of pack X (assurance A2)" with a link to what was not checked.

### WG-01.8 Failure modes and recovery

| Failure | Recovery |
| --- | --- |
| Crash mid-node | DBOS recovers the workflow at its last completed step when the process starts again (same executor ID, same application version). A completed model request is not repeated. A tool call carries the key `workflow_id:run_step:tool_call_id`, so no command applies twice |
| Model timeout or overload | The model step is async with a timeout. Vendor SDK retries are 0. A rate-limit or overload answer is followed by a durable sleep for the `retry-after` time, outside the attempt count and outside the budget; then the retry policy; then `pause_card` |
| Truncated output | Continued up to twice (`route_turn`); then `pause_card` |
| Refusal by the model | Not retried. `pause_card`, with the reason |
| Tool refusal by the core | Returned to the model as a tool result for its next turn, and written to the branch log |
| Checks fail | Up to `fix_cap` fix rounds; then the proposal is sealed with its failures and goes to a person. It cannot be applied automatically at any tier |
| Budget ceiling reached | Pause with a card ("raise the cap?"). Never a kill, never a discard |
| Card not answered | Nothing decides by itself. The card expires after 7 days; the sealed branch is kept and a fresh card is issued from current state when a person asks (DT-12) |
| Apply fails after the authority applied | The retry carries the same approval ID; the authority returns the earlier result |
| Apply workflow ended in error | The reconciler starts attempt n + 1 with ID `(approval_id, attempt)`, or calls `DBOS.resume_workflow` |
| Code update mid-run | Section 3.5: cancel, seal, pause card, restart from the last approved gate |
| Stop pressed | `DBOS.cancel_workflow(run_wf, cancel_children=True)`; the model step is async and preemptible; branch sealed and kept |

### WG-01.9 Changed from the Opus edition

- Changed from the Opus edition (F-103): the graph is redrawn as the shared tail that every stage calls (verify → seal → card → apply → record) plus the single-task run. The free-running worker is kept only for the ad hoc request profile. Stage graphs no longer run inside a worker.
- Changed from the Opus edition (F-066): the unsafe apply is closed: `auto_apply_ok` is computed by the authority and needs every verification and acceptance check to pass. A proposal sealed after the fix cap carries `checks_passed = false` and can reach main only through a person.
- Removed from the Opus edition (F-068): the `plan` model node that wrote acceptance checks, attempt caps, budgets, model tier and task IDs. Checks, caps, budgets, tool sets and tiers come from tables in code and run controls (`estimate`).
- Changed from the Opus edition (F-079): the hand-built model loop is replaced by Pydantic AI's `agent.run()` with `DBOSDurability`; tools are `@DBOS.step` functions; vendor SDK retries are 0.
- Removed from the Opus edition (F-069): `create_branches`, `enqueue_tasks`, the nested `worker`, `route_waves`, `seal_timeouts`, `merge`, `route_merge`, `gate_breach`, `requeue_conflict`, `open_issue`, `critic`. Form 1 is one task on one branch, so there is nothing to merge. Parallel tasks with merge are kept as a later form (section 3.7).
- Changed from the Opus edition (F-073): the plan step key includes `answers_ref`; `questions_asked` is in the state; cards expire after 7 days; scopes are resolved again on resume and a changed plan hash returns to Gate A (`recheck_plan`, `route_recheck`); follow-on workflow ID is `(approval_id, attempt)`.
- Changed from the Opus edition (F-107): checks run on completion, not after every turn; an ordinary next-turn edge exists (`call_tools → agent_turn`); "failed at the cap" has an edge; the tool-error path is in the edge table; a repeated apply returns the earlier result.
- Changed from the Opus edition (F-087): `finish_reason` is read: truncated (continue), refused (stop), turn cap (pause). Turn cap about 30.
- Removed from the Opus edition (F-070): "keep selected" at Gate B. It returns only as a rebuilt, verified, sealed and shown subset.
- Changed from the Opus edition (F-076): every card that leads to an apply approves the hash of a sealed branch; stage decision cards use the same seal (`card_kind == "decision"`).
- Changed from the Opus edition (F-075): the role each decision kind needs is checked at signing and written into the signed payload; the authority verifies it.
- Changed from the Opus edition (F-090): `record` makes no extraction call and writes no model-made notes.
- Changed from the Opus edition (F-086): a refused budget reservation pauses with a card; Removed: `halt` as the answer to budget.
- Removed from the Opus edition (F-097): `escalate → record → end` and "page operator". `pause_card` has a restart edge.
- Changed from the Opus edition (F-067): tools take references and typed intent values; a lint fails any agent tool with a coordinate-typed field; about 10 tools in form 1.
- Changed from the Opus edition (F-148): three approval weights; Gate A skipped for a small single task; card contents and order.

---
## WG-02 Site and context

> **Phase B1. Not in the first system. In B0 the plot, rule sheet and envelope are entered and computed by a person through the screens; no agent workflow runs.**

### WG-02.1 Purpose, trigger, tiers, phase

- **Purpose.** Build the site model for one plot: ask which authority and regulatory family govern it; gather the facts the envelope depends on; compute boundary candidates from the deed, the survey and the map trace; fetch context; build terrain and sun studies; resolve the rule sheet; have a person confirm the boundary and any rule value below A2; compute the envelope and permissible area.
- **Trigger.** Stage P1 of a pipeline run (started by `advance` in WG-00), or a single request "set up the site".
- **Phase and tiers.** B1. T0 and T1. Nothing here is ever applied automatically: both decision points are Confirm-weight decisions by a person.
- **Decision points owned here.** DP-BOUNDARY and DP-RULES. They are defined in this graph only.
- **Model calls.** Two, both by the quarantined reader, both from B1: `read_deed` and `read_byelaw`. Each returns typed fields only (numbers, enums, IDs, short strings with a strict character set). Neither has write tools or egress.
- **What the model does not decide.** Which packs apply (the core resolves the chain from the confirmed authority and family), any rule value (packs and the rule sheet hold them; a person confirms), the boundary (a person confirms).

### WG-02.2 State schema (`SiteState` extends `BaseRunState`)

| Field | Type | Update rule | Written by | Stored in |
| --- | --- | --- | --- | --- |
| `site_facts` | authority; regulatory family (for example `IN-UP:DA-2025`); edge roles (front, side, rear); corner flag; abutting road per edge with existing and master-plan width; built-up or non-built-up area; layout approval status; allotment date and conditions | merge | person, on `gate_site_facts` | core (site model, on the branch until DP-BOUNDARY) |
| `pin`, `bbox` | numbers | set-once | person | run row |
| `deed_fields` | bearings, distances, stated area, each with a source crop reference | replace | `read_deed`, or the person on `gate_enter_bearings` | journal |
| `boundary_candidates` | list of `{source, polygon_ref, area ResultRef, closure ResultRef}` | replace | `compute_boundaries` | core (branch) |
| `boundary_card` | differences between sources; each deed value beside its crop; rows that do not reconcile with the stated area | replace | `compare_sources` | `decision` row |
| `context_ref`, `context_date` | roads, buildings, trees, terrain with attribution; date of fetch | replace | `context_fetch` | core (per project) |
| `rule_sheet` | rows `{rule_id, value, unit, clause, source, adoption status, origin, assurance A0–A3, freshness}` | replace | `resolve_rules` | `data.rule_sheets` (project layer) and core results |
| `byelaw_read` | bool | set-once to true | `read_byelaw` | run row |
| `rule_decisions` | per value: confirmed with source, or left unconfirmed | append | DP-RULES via the approvals component | `decision` rows |
| `envelope_ref` | setbacks, height cap, FAR with any purchasable-FAR obligation, coverage, permissible area; `provisional` until both decisions | replace | `envelope_draft`, `compute_envelope` | core results |
| `seal`, `boundary_decision` | sealed hash; signed record | set-once | WG-01 tail; approvals component | core; `decision` row |

### WG-02.3 Node table

| Node | Kind | Inputs | Outputs | Tools / calls | Retry | Timeout | Idempotency key | Failure edge |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `check_site_facts` | CORE | site facts | list of missing facts | `core.site` query | core | 30 s | pure query | `pause_card` |
| `route_facts` | ROUTER | missing list | next node | — | — | — | — | — |
| `gate_site_facts` | GATE (input card; not an approval) | missing facts | typed answers: authority and regulatory family; edge roles; corner flag; road widths; built-up or not; layout status; allotment date and conditions | approvals component records the answers | gate | none | card ID | stays open; card expires after 7 days |
| `route_inputs` | ROUTER | uploads | next node | — | — | — | — | — |
| `read_deed` | LLM (quarantined reader; from B1) | deed document (untrusted); hidden-text report from code | typed numeric fields with a crop reference per value | quarantined reader in `agents.runtime`; no tools | model | 120 s | `(run_id, deed hash)` | `route_deed` → the person enters bearings |
| `route_deed` | ROUTER | deed fields | next node | — | — | — | — | — |
| `gate_enter_bearings` | GATE (input card; not an approval) | the deed page | typed bearings and distances (the person's own input) | approvals component records the input | gate | none | card ID | stays open; card expires after 7 days |
| `compute_boundaries` | CORE | deed fields, survey points, map trace | polygon, area and closure error per source, on the branch | `core.site` boundary commands (propose-only) | core | 60 s | `(run_id, node, branch state fingerprint)` | `pause_card` |
| `compare_sources` | CORE | candidates, crops | differences between sources; closure; each deed value beside its source crop; rows not reconciling with the stated area flagged | `core.site` query | core | 30 s | pure query | `pause_card` |
| `context_fetch` | SYS (fixed egress) | bounding box numbers only | buildings, roads, trees, terrain as typed data, dated | `context.fetch(bbox)` | io | 60 s | `(project_id, bbox, fetch_date)`; refreshed when older than the office setting | continue without context, labelled |
| `terrain` | CORE | survey points or contours; context terrain labelled "context, not survey" | terrain mesh (no cut and fill at this stage) | `core.site` terrain | core | 120 s | `(run_id, node, branch state fingerprint)` | continue without terrain, labelled |
| `sun_shadow` | CORE | latitude, dates, context | sun hours on the plot and neighbours | `core.site` sun study | core | 120 s | `(run_id, node, branch state fingerprint)` | continue, labelled |
| `resolve_rules` | CORE (WG-10 function) | authority, family, plot facts, pinned packs, project rule-sheet layer | the chain `IN → family → authority`; applicable packs; the governing base by allotment facts; rule values with clause, source, assurance and freshness; missing values listed | `core.rules` resolve and check | core | 120 s | `(R, pack hashes, sheet version)` | `pause_card` |
| `route_missing` | ROUTER | missing values, uploads, `byelaw_read` | next node | — | — | — | — | — |
| `read_byelaw` | LLM (quarantined reader; from B1) | bye-law document (untrusted), list of missing rule IDs | typed fields `{rule_id, number, unit, clause reference}` written as A0 proposals in the project rule-sheet layer; `byelaw_read = true` | quarantined reader; `rules.propose_change` (rule-sheet layer, never the model branch) | model | 120 s | `(run_id, document hash)` | values stay missing and are listed |
| `envelope_draft` | CORE | boundary candidates, rule results | setbacks, height cap, FAR, coverage, permissible area per candidate, marked provisional | `core.site` envelope; `core.rules` | core | 120 s | `(run_id, node, branch state fingerprint)` | `pause_card` |
| `verify_seal` | CHILD (WG-01 `verify` and `seal`, card kind decision) | branch | sealed hash for the boundary card | WG-01 tail | via child | via child | `(run_id, node, attempt)` | `pause_card` |
| `gate_d_boundary` | GATE DP-BOUNDARY (Confirm) | sources and differences, closure, deed values beside crops, edge roles, corner flag, road widths, the envelope each choice gives | the chosen source, signed over the sealed hash; or "correct a source" | approvals component | gate | none | card ID; follow-on ID `(approval_id, attempt)` | stays open; card expires after 7 days |
| `apply_site` | CHILD (WG-01 `apply`) | signed decision, seal | site model and facts on main | WG-01 apply | via child | via child | `(run_id, node, attempt)` | `pause_card` |
| `route_assurance` | ROUTER | rule sheet, rule decisions | next node | — | — | — | — | — |
| `gate_d_rules` | GATE DP-RULES (heavy approval) | one value below A2: the clause beside it, its official source, the working with this plot filled in | confirmed (with source) or left unconfirmed, signed with a passkey assertion | approvals component | gate | none | card ID per value | stays open; card expires after 7 days |
| `record_rule_value` | CORE | signed decision | rule sheet row updated: assurance raised by a person, or marked "left unconfirmed" | `rules.confirm` (a person's command) | core | 30 s | decision ID | `pause_card` |
| `compute_envelope` | CORE | confirmed boundary, rule results | setbacks, height cap, FAR and obligations, coverage, permissible area; values resting on unconfirmed rules are marked | `core.site` envelope; `core.rules` | core | 120 s | `(run_id, node, branch state fingerprint)` | `pause_card` |
| `write_result` | SYS | references | result row for P1 with `continue_with` | `agents.runtime` journal | io | 30 s | `(run_id, node)` | `pause_card` |
| `pause_card` | SYS | error value, budget reached, turn cap, refusal, stop pressed, or an update interrupted the run | branch sealed for inspection only and kept, never offered as a proposal; card with Restart from the last approved gate, Raise the cap (H-17), or Discard | `agents.runtime` policy; `DBOS.cancel_workflow(..., cancel_children=True)` on stop | io | 30 s | `(run_id, "pause", attempt)` | the card is retried by the reconciler |

### WG-02.4 Edge table

| From | To | Type | Condition / label |
| --- | --- | --- | --- |
| start | `check_site_facts` | normal |  |
| `check_site_facts` | `route_facts` | normal |  |
| `route_facts` | `gate_site_facts` | conditional | `len(missing_facts) > 0` (the workflow refuses to guess the authority) |
| `route_facts` | `route_inputs` | conditional | `len(missing_facts) == 0` |
| `gate_site_facts` | `check_site_facts` | gate | facts entered |
| `route_inputs` | `read_deed` | conditional | `uploads.has_deed` |
| `route_inputs` | `compute_boundaries` | conditional | `not uploads.has_deed` (survey or trace only) |
| `read_deed` | `route_deed` | normal |  |
| `route_deed` | `compute_boundaries` | conditional | `deed_fields.ok` |
| `route_deed` | `gate_enter_bearings` | conditional | `not deed_fields.ok` (unreadable, hidden text found, or the reader failed) |
| `gate_enter_bearings` | `compute_boundaries` | gate | bearings entered by the person |
| `compute_boundaries` | `compare_sources` | normal |  |
| `compare_sources` | `context_fetch` | normal |  |
| `context_fetch` | `terrain` | normal | with or without context |
| `terrain` | `sun_shadow` | normal |  |
| `sun_shadow` | `resolve_rules` | normal |  |
| `resolve_rules` | `route_missing` | normal |  |
| `route_missing` | `read_byelaw` | conditional | `rule_sheet.missing and uploads.has_byelaw and not byelaw_read` |
| `route_missing` | `envelope_draft` | conditional | `not (rule_sheet.missing and uploads.has_byelaw and not byelaw_read)` |
| `read_byelaw` | `resolve_rules` | normal | resolve once more with the A0 proposals |
| `envelope_draft` | `verify_seal` | normal |  |
| `verify_seal` | `gate_d_boundary` | normal | boundary card over the sealed hash; the workflow ends. In a pipeline run the card is held for the inputs card (group `inputs`) and records the brief seal it read |
| `gate_d_boundary` | `apply_site` | gate | boundary confirmed (H-13) |
| `gate_d_boundary` | `compute_boundaries` | gate | the person corrects a source with their own commands; recomputed and sealed again |
| `apply_site` | `route_assurance` | normal |  |
| `route_assurance` | `gate_d_rules` | conditional | `any(v.assurance < "A2" and v.used and not v.decided for v in rule_sheet)`; one card per value |
| `route_assurance` | `compute_envelope` | conditional | no used value below A2 is undecided |
| `gate_d_rules` | `record_rule_value` | gate | value confirmed or left unconfirmed (H-04) |
| `record_rule_value` | `route_assurance` | normal | next value |
| `compute_envelope` | `write_result` | normal |  |
| `write_result` | end | normal |  |
| any step | `pause_card` | fail | a step failed after its retries, the budget ceiling was reached, Stop was pressed, or an update interrupted the run |
| `pause_card` | end | normal | run paused; nothing is lost; the branch is sealed and kept |
| `pause_card` | `check_site_facts` | restart | the person restarts; the run re-enters after its last approved gate with `attempt + 1`; recorded steps are not repeated |

**Joins.** The Opus graph had three separate edges into `compute_envelope` with no join. Here the order is a single line: boundary first, then each rule value, then the envelope. The loop `route_assurance → gate_d_rules → record_rule_value` is bounded by the number of values, and each round needs a signed record. The loop through `read_byelaw` runs once (`byelaw_read`).

### WG-02.5 Mermaid

```mermaid
flowchart TD
    start_(["start"]):::terminal
    check_site_facts["check_site_facts: are the facts the envelope needs present?"]:::core
    route_facts{"route_facts"}:::router
    gate_site_facts{{"gate_site_facts: ask authority, family and plot facts"}}:::gate
    route_inputs{"route_inputs"}:::router
    read_deed["read_deed: read bearings and distances from the deed"]:::llm
    route_deed{"route_deed"}:::router
    gate_enter_bearings{{"gate_enter_bearings: the person types bearings and distances"}}:::gate
    compute_boundaries["compute_boundaries: one polygon per source"]:::core
    compare_sources["compare_sources: boundary card"]:::core
    context_fetch["context_fetch: fetch map context"]
    terrain["terrain: terrain mesh"]:::core
    sun_shadow["sun_shadow: sun and shadow study"]:::core
    resolve_rules["resolve_rules: resolve the rule sheet"]:::core
    route_missing{"route_missing"}:::router
    read_byelaw["read_byelaw: read missing values from the uploaded bye-law"]:::llm
    envelope_draft["envelope_draft: provisional envelope"]:::core
    verify_seal[["verify_seal: verify and seal the site branch"]]:::child
    gate_d_boundary{{"gate_d_boundary: boundary card"}}:::gate
    apply_site[["apply_site: apply the confirmed site model"]]:::child
    route_assurance{"route_assurance"}:::router
    gate_d_rules{{"gate_d_rules: one rule value, where it bites"}}:::gate
    record_rule_value["record_rule_value: record the person's decision on the value"]:::core
    compute_envelope["compute_envelope: final envelope"]:::core
    write_result["write_result: stage result row"]
    pause_card["pause_card: pause card to the person who started the run"]:::fail
    any_step(["any step"]):::terminal
    done(["end"]):::terminal

    start_ --> check_site_facts
    check_site_facts --> route_facts
    route_facts -.->|"facts missing"| gate_site_facts
    route_facts -.->|"facts complete"| route_inputs
    gate_site_facts -->|"signed: facts entered"| check_site_facts
    route_inputs -.->|"deed uploaded"| read_deed
    route_inputs -.->|"no deed"| compute_boundaries
    read_deed --> route_deed
    route_deed -.->|"deed read"| compute_boundaries
    route_deed -.->|"deed not read"| gate_enter_bearings
    gate_enter_bearings -->|"signed: bearings entered"| compute_boundaries
    compute_boundaries --> compare_sources
    compare_sources --> context_fetch
    context_fetch --> terrain
    terrain --> sun_shadow
    sun_shadow --> resolve_rules
    resolve_rules --> route_missing
    route_missing -.->|"values missing, bye-law uploaded, not yet read"| read_byelaw
    route_missing -.->|"otherwise"| envelope_draft
    read_byelaw -->|"resolve again, once"| resolve_rules
    envelope_draft --> verify_seal
    verify_seal -->|"card; workflow ends"| gate_d_boundary
    gate_d_boundary -->|"signed: boundary confirmed"| apply_site
    gate_d_boundary -->|"signed: source corrected"| compute_boundaries
    apply_site --> route_assurance
    route_assurance -.->|"a used value below A2 is undecided"| gate_d_rules
    route_assurance -.->|"none undecided"| compute_envelope
    gate_d_rules -->|"signed: value decided"| record_rule_value
    record_rule_value -->|"next value"| route_assurance
    compute_envelope --> write_result
    write_result --> done
    any_step -.->|"fail: error, budget, stop or update"| pause_card
    pause_card -->|"paused; branch kept"| done
    pause_card -.->|"restart: after the last approved gate"| check_site_facts

    classDef default fill:#f8f9fa,stroke:#868e96
    classDef terminal fill:#212529,color:#ffffff
    classDef llm fill:#fff4e6,stroke:#e8590c
    classDef core fill:#e7f5ff,stroke:#1971c2
    classDef gate fill:#ffe3e3,stroke:#c92a2a,stroke-width:2px
    classDef router fill:#f1f3f5,stroke:#495057,stroke-dasharray:3 3
    classDef queue fill:#ebfbee,stroke:#2f9e44
    classDef child fill:#f3f0ff,stroke:#7048e8
    classDef fail fill:#fff5f5,stroke:#c92a2a,stroke-dasharray:4 2
```

### WG-02.6 DIAGRAM

```
DIAGRAM: WG-02 site and context
Layout: left to right in four bands. Band 1: check_site_facts, route_facts, gate_site_facts. Band 2 (boundary): route_inputs, read_deed, route_deed, gate_enter_bearings, compute_boundaries, compare_sources. Band 3 (context and rules): context_fetch, terrain, sun_shadow, resolve_rules, route_missing, read_byelaw, envelope_draft. Band 4 (decisions): verify_seal, gate_d_boundary, apply_site, route_assurance, gate_d_rules, record_rule_value, compute_envelope, write_result. Bottom rail: pause_card.
NODES
  start ; end                                                 group: Terminals
  check_site_facts (are the facts the envelope needs present?) group: Core
  route_facts ()                                               group: Routers
  gate_site_facts (ask authority, family and plot facts)       group: Gates
  route_inputs ()                                              group: Routers
  read_deed (read bearings and distances from the deed)        group: Model
  route_deed ()                                                group: Routers
  gate_enter_bearings (the person types bearings and distances) group: Gates
  compute_boundaries (one polygon per source)                  group: Core
  compare_sources (boundary card)                              group: Core
  context_fetch (fetch map context)                            group: System
  terrain (terrain mesh)                                       group: Core
  sun_shadow (sun and shadow study)                            group: Core
  resolve_rules (resolve the rule sheet)                       group: Core
  route_missing ()                                             group: Routers
  read_byelaw (read missing values from the uploaded bye-law)  group: Model
  envelope_draft (provisional envelope)                        group: Core
  verify_seal (verify and seal the site branch)                group: Child workflows
  gate_d_boundary (boundary card)                              group: Gates
  apply_site (apply the confirmed site model)                  group: Child workflows
  route_assurance ()                                           group: Routers
  gate_d_rules (one rule value, where it bites)                group: Gates
  record_rule_value (record the person's decision on the value) group: Core
  compute_envelope (final envelope)                            group: Core
  write_result (stage result row)                              group: System
  pause_card (pause card to the person who started the run)    group: Failure rail
EDGES
  start -> check_site_facts
  check_site_facts -> route_facts
  route_facts -> gate_site_facts : "facts missing" (dashed)
  route_facts -> route_inputs : "facts complete" (dashed)
  gate_site_facts -> check_site_facts : "signed record starts the follow-on workflow: facts entered"
  route_inputs -> read_deed : "deed uploaded" (dashed)
  route_inputs -> compute_boundaries : "no deed" (dashed)
  read_deed -> route_deed
  route_deed -> compute_boundaries : "deed read" (dashed)
  route_deed -> gate_enter_bearings : "deed not read" (dashed)
  gate_enter_bearings -> compute_boundaries : "signed record starts the follow-on workflow: bearings entered"
  compute_boundaries -> compare_sources
  compare_sources -> context_fetch
  context_fetch -> terrain
  terrain -> sun_shadow
  sun_shadow -> resolve_rules
  resolve_rules -> route_missing
  route_missing -> read_byelaw : "values missing, bye-law uploaded, not yet read" (dashed)
  route_missing -> envelope_draft : "otherwise" (dashed)
  read_byelaw -> resolve_rules : "resolve again, once"
  envelope_draft -> verify_seal
  verify_seal -> gate_d_boundary : "card; workflow ends"
  gate_d_boundary -> apply_site : "signed record starts the follow-on workflow: boundary confirmed"
  gate_d_boundary -> compute_boundaries : "signed record starts the follow-on workflow: source corrected"
  apply_site -> route_assurance
  route_assurance -> gate_d_rules : "a used value below A2 is undecided" (dashed)
  route_assurance -> compute_envelope : "none undecided" (dashed)
  gate_d_rules -> record_rule_value : "signed record starts the follow-on workflow: value decided"
  record_rule_value -> route_assurance : "next value"
  compute_envelope -> write_result
  write_result -> end
  any step -> pause_card : "error, budget, stop or update" (red)
  pause_card -> end : "paused; branch kept"
  pause_card -> check_site_facts : "restart: after the last approved gate" (dashed, red)
```

### WG-02.7 Human-in-the-loop points

| Gate | Weight and role | What is approved | Rule |
| --- | --- | --- | --- |
| `gate_site_facts` | Input, not an approval. Project owner or editor | Authority, regulatory family, edge roles, corner flag, road widths, built-up or not, layout status, allotment facts | The workflow never guesses the authority. The facts are shown again on the boundary card and confirmed there |
| `gate_enter_bearings` | Input, not an approval | Bearings and distances typed by the person | Used when the reader fails or hidden text was found |
| `gate_d_boundary` | Confirm (weight 2). Project owner or editor | The sealed site branch: chosen boundary source, edge roles, corner flag, road widths | H-13. In a pipeline run it is shown with the brief card as one inputs card and signed in the same act (WG-00); if the brief is edited there, this card is rebuilt and sealed again first. Each number read by a model is shown beside its source crop. Never covered by a grant |
| `gate_d_rules` | Heavy approval (passkey over the hash of the value and its source). Project owner or editor | One statutory value, with its clause, from a source on the allow-list of official domains | H-04. No bulk confirmation. A value left unconfirmed stays marked; no submission export may rest on it (go-live gate 4) |

### WG-02.8 Failure modes and recovery

| Failure | Recovery |
| --- | --- |
| Crash mid-node | Recovery at the last completed step. `context_fetch` is keyed by project, box and date, so a repeat is a cache hit |
| Reader fails or finds hidden text | `gate_enter_bearings`: the person types the values. For the bye-law, values stay missing and are listed on the rule sheet |
| Closure fails | The boundary card shows the error; the person corrects a source or chooses another |
| Map service down | Cached context with its date, or none; the work continues, labelled |
| Rule pack store unavailable | WG-10 returns "unavailable", not "invalid". The last verified results are kept and marked; the stage pauses before the envelope |
| Decision stays open | The envelope stays provisional. Nothing downstream starts: `advance` (WG-00) answers `wait` |
| Budget, stop, update | `pause_card`; restart from the last approved gate |

### WG-02.9 Changed from the Opus edition

- Changed from the Opus edition (F-116): the stage asks which authority and regulatory family govern the plot and refuses to guess (`check_site_facts`, `gate_site_facts`). The second level of the chain is the regulatory family, not the state.
- Changed from the Opus edition (F-128): edge roles, corner flag, road widths (existing and master plan), built-up or non-built-up and layout status are site facts confirmed at DP-BOUNDARY.
- Changed from the Opus edition (F-138): allotment date and conditions are plot facts; `resolve_rules` selects the governing base by them.
- Changed from the Opus edition (F-092): deed values are shown beside their source crops; rows that do not reconcile are flagged by the core; the missing "enter bearings" node is added (`gate_enter_bearings`).
- Removed from the Opus edition (F-113): the no-op router `route_context` (both edges went to `terrain`).
- Changed from the Opus edition (F-114): cut-and-fill volumes are moved out of P1 (no building exists yet) to WG-06; the three unjoined edges into `compute_envelope` become one line; the context cache carries a date.
- Removed from the Opus edition (F-078): `draft_rule_sheet`, where a model decided which packs apply. The core resolves the chain. `read_byelaw` is the stated producer of typed bye-law fields, and it only proposes at A0 into the project rule-sheet layer.
- Changed from the Opus edition (F-132): each rule value is confirmed singly, where it bites, with its clause and an official source, as a heavy approval. Corrected on verification: the Opus text was silent on how values are confirmed; it did not specify bulk confirmation.
- Changed from the Opus edition (F-076): the branch is sealed before DP-BOUNDARY; the card approves the sealed hash.
- Changed from the Opus edition (F-148): in a pipeline run the boundary card is held and shown with the brief card as one inputs card (DT-13); a rule value below A2 is still confirmed alone, where it bites.
- Changed from the Opus edition (F-103): DP-BOUNDARY and DP-RULES are owned here and no longer also drawn in WG-00; Removed: `hand_to_g1`.
- Changed from the Opus edition (F-058): reader outputs are numbers, enums, IDs and short strings only; hidden text is detected by code before the reader runs.
- Removed from the Opus edition (F-097): `escalate → end`; `pause_card` with restart.

---
## WG-03 Brief and programme intake

> **First system (B0), minimal form: spreadsheet and conversation only. The `read_pdf` node arrives at B1 with the quarantined reader.**

### WG-03.1 Purpose, trigger, tiers, phase

- **Purpose.** Turn a brief into a programme: rows with their source, totals, mandatory spaces, an area-rate estimate and targets. A person confirms the brief once, over a sealed branch.
- **Trigger.** In B0: a person's request "programme from this table" (the second of the three first jobs). From B1: also stage P0 of a pipeline run.
- **Phase and tiers.** B0 in minimal form: sources are a pasted table, a spreadsheet file and the person's own messages. B1 adds PDF briefs through the quarantined reader. T0 and T1 only.
- **Decision point owned here.** DP-BRIEF.
- **Model calls.** `map_columns` (maps column headers to schema fields; the cells are parsed by code), `read_conversation` (the person's own messages into typed rows), `propose_targets` (fills only empty target fields, marked as assumptions), and from B1 `read_pdf` (quarantined reader).
- **Fewer stops.** As a single task with an estimate under ₹50 there is no Gate A. Questions are asked once. The brief decision is the one approval: there is no second Gate B for the same rows. In a pipeline run the brief card is held and shown with the boundary card as one inputs card (card group `inputs`, WG-00); the signature is still DP-BRIEF's, over this graph's seal.

### WG-03.2 State schema (`BriefState` extends `BaseRunState`)

| Field | Type | Update rule | Written by | Stored in |
| --- | --- | --- | --- | --- |
| `sources` | list of `{kind: spreadsheet / pdf / conversation, ref, status}`; a brief is often a table plus a conversation | append; status replace | person; reader nodes | object store (content-addressed); run row |
| `cells_ref` | parsed cells of a spreadsheet, by code | replace | `parse_table` | journal |
| `extracted_rows` | list of `{name, use (enum), area_m2, count, source_ref}` | append per source | `map_columns`, `read_pdf`, `read_conversation` | journal |
| `repair_count` | int per source (cap 1) | replace | `schema_check` | run row |
| `programme_branch` | change-set IDs | replace | `propose_rows`, `answers_to_rows` | core (branch) |
| `totals`, `flags` | ResultRefs: total area, by use, mandatory spaces, area-rate estimate; rows that do not reconcile with a stated total | replace | `totals_check` | core results |
| `open_questions`, `questions_asked` | typed questions (always includes structural system and budget class if missing); bool | replace; set-once to true | `totals_check`; approvals component | run row |
| `targets` | efficiency, budget, sustainability as typed parameters with sources; assumptions labelled | merge; the model fills empty fields only | person; `propose_targets` | run row and intent node |
| `seal`, `brief_decision` | sealed hash; signed record | set-once | WG-01 tail; approvals component | core; `decision` row |

### WG-03.3 Node table

| Node | Kind | Inputs | Outputs | Tools / calls | Retry | Timeout | Idempotency key | Failure edge |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `route_source` | ROUTER | `sources` with status | next unread source, or none | — | — | — | — | — |
| `parse_table` | SYS (code parser) | CSV, XLSX or pasted table | cells, header row, a stated total if present | `server.files` parser (sandboxed for uploads) | none | 30 s | `(file hash)` | `pause_card` |
| `map_columns` | LLM (brief reader) | header names and three sample rows as typed cells | a column map (enums only); rows are then built by code from the cells | Pydantic AI structured output; no tools | model | 120 s | `(run_id, file hash, repair_count)` | `pause_card` |
| `read_pdf` | LLM (quarantined reader; from B1) | PDF (untrusted); hidden-text report from code | typed rows citing page and crop | quarantined reader; no tools, no egress | model | 120 s | `(run_id, file hash, repair_count)` | `pause_card` |
| `read_conversation` | LLM (brief reader) | the person's messages in this run | typed rows | Pydantic AI structured output; no tools | model | 120 s | `(run_id, message range, repair_count)` | `pause_card` |
| `schema_check` | SYS | rows of the current source | valid rows, schema errors, `repair_count` | schema validator | none | 5 s | pure | `pause_card` |
| `route_schema` | ROUTER | errors, `repair_count`, source kind | next node | — | — | — | — | — |
| `propose_rows` | CORE | valid rows from every source | programme rows with their source references | `programme.propose_rows` (`core.planning`) | core | 60 s | client ID per row | `pause_card` |
| `totals_check` | CORE | programme branch | totals by use; mandatory spaces; rows not reconciling with a stated total; area-rate estimate; open questions | `core.planning` queries; `core.cost` area rates | core | 60 s | `(branch state fingerprint)` | `pause_card` |
| `route_gaps` | ROUTER | `open_questions`, `questions_asked` | next node | — | — | — | — | — |
| `gate_questions` | GATE (questions, asked once; not an approval) | open questions; schema errors that one repair did not fix | typed answers; a replacement file if the person adds one | approvals component records the answers | gate | none | card ID | stays open; card expires after 7 days |
| `answers_to_rows` | CORE | typed answers | programme commands as the person's own input; a new file is appended to `sources` | `core.planning` commands | core | 60 s | `(answers_ref)` | `pause_card` |
| `propose_targets` | LLM (brief reader) | programme totals, office standards | target values as typed parameters with sources, marked assumption; never overwrites a person's value; no call when no field is empty | Pydantic AI structured output; no tools | model | 120 s | recorded model output ID | fields stay empty; the card says so |
| `targets_check` | CORE | targets, programme | efficiency and estimate against budget as ResultRefs; empty required targets listed | `core.planning`, `core.cost` queries | core | 60 s | pure query | `pause_card` |
| `verify_seal` | CHILD (WG-01 `verify` and `seal`, card kind decision) | branch | sealed hash for the brief card | WG-01 tail | via child | via child | `(run_id, node, attempt)` | `pause_card` |
| `gate_d_brief` | GATE DP-BRIEF (Confirm) | each row beside its source; flagged rows first; totals; estimate; targets; unanswered questions | Confirm, signed over the sealed hash; or the person edits rows or targets | approvals component | gate | none | card ID; follow-on ID `(approval_id, attempt)` | stays open; card expires after 7 days |
| `apply_brief` | CHILD (WG-01 `apply`) | signed decision, seal | programme on main; stage result row | WG-01 apply and record | via child | via child | `(run_id, node, attempt)` | `pause_card` |
| `pause_card` | SYS | error value, budget reached, turn cap, refusal, stop pressed, or an update interrupted the run | branch sealed for inspection only and kept, never offered as a proposal; card with Restart from the last approved gate, Raise the cap (H-17), or Discard | `agents.runtime` policy; `DBOS.cancel_workflow(..., cancel_children=True)` on stop | io | 30 s | `(run_id, "pause", attempt)` | the card is retried by the reconciler |

### WG-03.4 Edge table

| From | To | Type | Condition / label |
| --- | --- | --- | --- |
| start | `route_source` | normal |  |
| `route_source` | `parse_table` | conditional | `next_source.kind == "spreadsheet"` |
| `route_source` | `read_pdf` | conditional | `next_source.kind == "pdf"` (from B1) |
| `route_source` | `read_conversation` | conditional | `next_source.kind == "conversation"` |
| `route_source` | `propose_rows` | conditional | `next_source is None` (every source read) |
| `parse_table` | `map_columns` | normal |  |
| `map_columns` | `schema_check` | normal |  |
| `read_pdf` | `schema_check` | normal |  |
| `read_conversation` | `schema_check` | normal |  |
| `schema_check` | `route_schema` | normal |  |
| `route_schema` | `route_source` | conditional | `not schema_errors` |
| `route_schema` | `map_columns` | conditional | `schema_errors and repair_count < 1 and kind == "spreadsheet"` |
| `route_schema` | `read_pdf` | conditional | `schema_errors and repair_count < 1 and kind == "pdf"` |
| `route_schema` | `read_conversation` | conditional | `schema_errors and repair_count < 1 and kind == "conversation"` |
| `route_schema` | `gate_questions` | conditional | `schema_errors and repair_count >= 1` (the repair also failed: ask for a cleaner input) |
| `propose_rows` | `totals_check` | normal |  |
| `totals_check` | `route_gaps` | normal |  |
| `route_gaps` | `gate_questions` | conditional | `open_questions and not questions_asked` |
| `route_gaps` | `propose_targets` | conditional | `not open_questions or questions_asked` (questions still open go onto the brief card as unanswered) |
| `gate_questions` | `answers_to_rows` | gate | answers given |
| `answers_to_rows` | `route_source` | normal | a new file, if any, is read; then the rows are proposed again |
| `propose_targets` | `targets_check` | normal |  |
| `targets_check` | `verify_seal` | normal |  |
| `verify_seal` | `gate_d_brief` | normal | brief card over the sealed hash; the workflow ends. In a pipeline run the card is held for the inputs card (group `inputs`) |
| `gate_d_brief` | `apply_brief` | gate | brief confirmed (H-14); Confirm is disabled while a required target is empty |
| `gate_d_brief` | `totals_check` | gate | the person edited rows or targets with their own commands; checked and sealed again |
| `apply_brief` | end | normal |  |
| any step | `pause_card` | fail | a step failed after its retries, the budget ceiling was reached, Stop was pressed, or an update interrupted the run |
| `pause_card` | end | normal | run paused; nothing is lost; the branch is sealed and kept |
| `pause_card` | `route_source` | restart | the person restarts; the run re-enters after its last approved gate with `attempt + 1`; recorded steps are not repeated |

**Loops and their caps.** One repair per source (`repair_count`, written by `schema_check`). Questions are asked once (`questions_asked`). The loop through `gate_d_brief` needs a signed record each time.

### WG-03.5 Mermaid

```mermaid
flowchart TD
    start_(["start"]):::terminal
    route_source{"route_source"}:::router
    parse_table["parse_table: parse the table by code"]
    map_columns["map_columns: map column headers to schema fields"]:::llm
    read_pdf["read_pdf: read rows from a PDF brief"]:::llm
    read_conversation["read_conversation: rows from the person's own messages"]:::llm
    schema_check["schema_check: validate the rows"]
    route_schema{"route_schema"}:::router
    propose_rows["propose_rows: programme rows on the branch"]:::core
    totals_check["totals_check: totals, flags, estimate"]:::core
    route_gaps{"route_gaps"}:::router
    gate_questions{{"gate_questions: questions card with typed fields"}}:::gate
    answers_to_rows["answers_to_rows: turn typed answers into rows"]:::core
    propose_targets["propose_targets: fill empty target fields"]:::llm
    targets_check["targets_check: check targets against the programme"]:::core
    verify_seal[["verify_seal: verify and seal the programme branch"]]:::child
    gate_d_brief{{"gate_d_brief: brief card"}}:::gate
    apply_brief[["apply_brief: apply the confirmed programme"]]:::child
    pause_card["pause_card: pause card to the person who started the run"]:::fail
    any_step(["any step"]):::terminal
    done(["end"]):::terminal

    start_ --> route_source
    route_source -.->|"next is a table"| parse_table
    route_source -.->|"next is a PDF"| read_pdf
    route_source -.->|"next is the conversation"| read_conversation
    route_source -.->|"no source left"| propose_rows
    parse_table --> map_columns
    map_columns --> schema_check
    read_pdf --> schema_check
    read_conversation --> schema_check
    schema_check --> route_schema
    route_schema -.->|"rows valid"| route_source
    route_schema -.->|"one repair, table"| map_columns
    route_schema -.->|"one repair, PDF"| read_pdf
    route_schema -.->|"one repair, conversation"| read_conversation
    route_schema -.->|"repair failed"| gate_questions
    propose_rows --> totals_check
    totals_check --> route_gaps
    route_gaps -.->|"questions open, not yet asked"| gate_questions
    route_gaps -.->|"none open, or already asked"| propose_targets
    gate_questions -->|"signed: answers given"| answers_to_rows
    answers_to_rows -->|"read any new source"| route_source
    propose_targets --> targets_check
    targets_check --> verify_seal
    verify_seal -->|"card; workflow ends"| gate_d_brief
    gate_d_brief -->|"signed: brief confirmed"| apply_brief
    gate_d_brief -->|"signed: person edited"| totals_check
    apply_brief --> done
    any_step -.->|"fail: error, budget, stop or update"| pause_card
    pause_card -->|"paused; branch kept"| done
    pause_card -.->|"restart: after the last approved gate"| route_source

    classDef default fill:#f8f9fa,stroke:#868e96
    classDef terminal fill:#212529,color:#ffffff
    classDef llm fill:#fff4e6,stroke:#e8590c
    classDef core fill:#e7f5ff,stroke:#1971c2
    classDef gate fill:#ffe3e3,stroke:#c92a2a,stroke-width:2px
    classDef router fill:#f1f3f5,stroke:#495057,stroke-dasharray:3 3
    classDef queue fill:#ebfbee,stroke:#2f9e44
    classDef child fill:#f3f0ff,stroke:#7048e8
    classDef fail fill:#fff5f5,stroke:#c92a2a,stroke-dasharray:4 2
```

### WG-03.6 DIAGRAM

```
DIAGRAM: WG-03 brief and programme intake
Layout: left to right. Left: route_source with three reader lanes stacked (parse_table then map_columns; read_pdf; read_conversation) joining at schema_check and route_schema. Centre: propose_rows, totals_check, route_gaps, with gate_questions and answers_to_rows below. Right: propose_targets, targets_check, verify_seal, gate_d_brief, apply_brief. Bottom rail: pause_card.
NODES
  start ; end                                                 group: Terminals
  route_source ()                                              group: Routers
  parse_table (parse the table by code)                        group: System
  map_columns (map column headers to schema fields)            group: Model
  read_pdf (read rows from a PDF brief)                        group: Model
  read_conversation (rows from the person's own messages)      group: Model
  schema_check (validate the rows)                             group: System
  route_schema ()                                              group: Routers
  propose_rows (programme rows on the branch)                  group: Core
  totals_check (totals, flags, estimate)                       group: Core
  route_gaps ()                                                group: Routers
  gate_questions (questions card with typed fields)            group: Gates
  answers_to_rows (turn typed answers into rows)               group: Core
  propose_targets (fill empty target fields)                   group: Model
  targets_check (check targets against the programme)          group: Core
  verify_seal (verify and seal the programme branch)           group: Child workflows
  gate_d_brief (brief card)                                    group: Gates
  apply_brief (apply the confirmed programme)                  group: Child workflows
  pause_card (pause card to the person who started the run)    group: Failure rail
EDGES
  start -> route_source
  route_source -> parse_table : "next is a table" (dashed)
  route_source -> read_pdf : "next is a PDF" (dashed)
  route_source -> read_conversation : "next is the conversation" (dashed)
  route_source -> propose_rows : "no source left" (dashed)
  parse_table -> map_columns
  map_columns -> schema_check
  read_pdf -> schema_check
  read_conversation -> schema_check
  schema_check -> route_schema
  route_schema -> route_source : "rows valid" (dashed)
  route_schema -> map_columns : "one repair, table" (dashed)
  route_schema -> read_pdf : "one repair, PDF" (dashed)
  route_schema -> read_conversation : "one repair, conversation" (dashed)
  route_schema -> gate_questions : "repair failed" (dashed)
  propose_rows -> totals_check
  totals_check -> route_gaps
  route_gaps -> gate_questions : "questions open, not yet asked" (dashed)
  route_gaps -> propose_targets : "none open, or already asked" (dashed)
  gate_questions -> answers_to_rows : "signed record starts the follow-on workflow: answers given"
  answers_to_rows -> route_source : "read any new source"
  propose_targets -> targets_check
  targets_check -> verify_seal
  verify_seal -> gate_d_brief : "card; workflow ends"
  gate_d_brief -> apply_brief : "signed record starts the follow-on workflow: brief confirmed"
  gate_d_brief -> totals_check : "signed record starts the follow-on workflow: person edited"
  apply_brief -> end
  any step -> pause_card : "error, budget, stop or update" (red)
  pause_card -> end : "paused; branch kept"
  pause_card -> route_source : "restart: after the last approved gate" (dashed, red)
```

### WG-03.7 Human-in-the-loop points

| Gate | Weight and role | What is approved | Rule |
| --- | --- | --- | --- |
| `gate_questions` | Input, not an approval. Any project editor | Typed answers; the structural system (frame, load-bearing or mixed) and budget class are always asked if missing | Once. The agent never guesses a missing brief value |
| `gate_d_brief` | Confirm (weight 2). Project owner or editor | The sealed programme branch: rows, totals, targets | H-14. In a pipeline run it is shown with the boundary card as one inputs card and signed in the same act (WG-00). Each row is shown beside its source; rows that do not reconcile with a stated total come first. A person's edits on the card are that person's commands, not agent proposals. Targets cannot be confirmed empty |

### WG-03.8 Failure modes and recovery

| Failure | Recovery |
| --- | --- |
| Crash mid-node | Recovery at the last completed step; rows carry client IDs, so none is proposed twice |
| Model timeout | Retry policy `model`; then `pause_card`. The person may paste the table again or type the rows |
| Rows refused by the core | Unknown use or impossible area returns as a schema error; one repair; then the questions card |
| Hostile text in an upload | Spreadsheet cells never reach a model as free text: the model sees header names and three sample rows as typed cells, and returns enums. PDFs (from B1) are read only by the quarantined reader after hidden-text detection |
| Card not answered | The programme stays on its sealed branch. The card expires after 7 days; a fresh card is issued from current state when a person asks (DT-12) |
| Budget, stop, update | `pause_card`; restart from the last approved gate |

### WG-03.9 Changed from the Opus edition

- Changed from the Opus edition (F-092): spreadsheets are parsed by code (`parse_table`); the model only maps columns (`map_columns`). Each row is shown beside its source on the card; rows that do not reconcile with a stated total are flagged by the core.
- Changed from the Opus edition (F-148): fewer stops: no Gate A for a small single task; questions once; the brief decision is the only approval.
- Changed from the Opus edition (F-114): repair returns to the reader that produced the rows; `repair_count` is in the state; an edge exists for a failed repair; an edge exists for "questions still open and already asked"; `answers_to_rows` turns answers into rows; `sources` is a list.
- Changed from the Opus edition (F-114): a person's edits on the brief card are their own commands (`gate_d_brief → totals_check`), not agent proposals; targets cannot be confirmed empty.
- Changed from the Opus edition (F-076): the programme branch is sealed before DP-BRIEF. Removed: the sentence "the decision is the approval for the programme" and the unsealed `hand_to_g1`.
- Changed from the Opus edition (F-141): an area-rate estimate is computed by the core at the brief (`totals_check`).
- Changed from the Opus edition (F-125): the structural system and budget class are asked at the brief.
- Changed from the Opus edition (F-103): DP-BRIEF is owned here and no longer also drawn in WG-00.
- Changed from the Opus edition (F-148): in a pipeline run the brief card is held and shown with the boundary card as one inputs card (DT-13); the decision point stays DP-BRIEF, owned here.
- Changed from the Opus edition (F-080): the minimal form (table and conversation) is in the first system; PDF intake waits for B1.
- Removed from the Opus edition (F-097): `escalate → end`; `pause_card` with restart.

---
## WG-04 Massing and options

> **First system (B0), minimal form: three massing options for one plot, notes written one at a time. Full form at B1: 1 to 12 options with stacking and zoning diagrams per option, option notes in parallel.**

### WG-04.1 Purpose, trigger, tiers, phase

- **Purpose.** Produce a few compliant massing options for a plot and let a person choose one. The model chooses solver parameters inside the person's intent ranges. The solver enumerates. The core scores, ranks and builds each kept option on its own branch. Option branches are never merged.
- **Trigger.** In B0: a person's request "three massing options for this plot" (the third of the three first jobs). From B1: also stages P2 and P3 of a pipeline run.
- **Phase and tiers.** B0 in minimal form (3 options; `parallel_tasks = 1`, so the option notes are written one after another). B1 in full (1 to 12 options; `parallel_tasks = 4`, at most 8 until measured). T0 and T1. The choice is always a person's.
- **Decision point owned here.** DP-OPTION. No stage gate is recorded here: SG-1 (concept approval) follows the concept drawing set and is recorded in WG-05.
- **Parallel work.** This is the first place where child workflows run in parallel, and the only kind allowed in forms 1 and 2: read-only work on branches that are never merged. Scoring and building the options is **not** agent work; it is one core batch job.
- **At B1** the preliminary design set (scaled vector plans, site plan, area statement, FAR statement with any purchasable-FAR charge, approval-route note, area-rate estimate) is a fixed core report of the chosen option. It is not an agent workflow.

### WG-04.2 State schema (`OptionsState` extends `BaseRunState`)

| Field | Type | Update rule | Written by | Stored in |
| --- | --- | --- | --- | --- |
| `programme_ref`, `envelope_ref`, `context_ref` | references | set-once | inputs | core |
| `weights` | ranking weights across FAR use, efficiency, sun hours, adjacency, open space | replace | person (run controls; office default) | run row; shown on the card |
| `solver_params` | floor-to-floor, grid module, core strategy, unit mix, efficiency target, parking strategy, open-space target, each inside an intent range | replace | `solver_params`, `relax_solver` | run row and intent node |
| `relaxed` | list of `{intent field, from, to}` per round | append | `relax_solver` | run row |
| `relax_count`, `redirect_count` | int (caps from run controls: 2 and 3) | replace | `relax_solver`; `solver_params` | run row |
| `candidates_ref` | enumerated options as recorded placement commands | replace | `solver_run` | core |
| `scores` | per option ResultRefs: FAR, coverage, setbacks, height, parking, open space, efficiency, sun hours, adjacency; obligations (for example a purchasable-FAR charge) | replace | `score_options` | core results |
| `kept` | option IDs in the core's order | replace | `rank_filter` | run row |
| `option_branches` | map option → `{branch_id, area_statement_ref, seal}` | merge | `materialise_options`, `verify_seal` | core |
| `notes` | map option → note reference (numbers only as ResultRefs), or none | merge | `collect_notes` | journal |
| `choice` | option ID, signed over that option's sealed hash | set-once | DP-OPTION via the approvals component | `decision` row |

### WG-04.3 Node table

| Node | Kind | Inputs | Outputs | Tools / calls | Retry | Timeout | Idempotency key | Failure edge |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `load_inputs` | CORE | references | summaries | `core.planning`, `core.site` queries | core | 30 s | pure query | `pause_card` |
| `solver_params` | LLM (layout planner) | design intent, summaries; on a redirect the values the person named | typed solver parameters; `redirect_count` | Pydantic AI structured output; no tools | model | 120 s | `(run_id, "params", redirect_count)` | `pause_card` |
| `solver_run` | CORE (solver) | parameters, envelope, seed | up to 1,000 candidate layouts, recorded as placement commands | `core.layout` solver through `server.jobs` | core | 300 s (to be measured) | `(params hash, seed)` | `pause_card` |
| `score_options` | CORE (batch) | candidates | rule results, areas, sun hours and obligations per option | `core.rules`, `core.planning`, `core.site` batch command with internal threads | core | 300 s (to be measured) | `(candidates hash)` | `pause_card` |
| `rank_filter` | CORE | scores, weights, n | compliant options in the core's order; top n kept | `core.layout` query | core | 30 s | pure query | `pause_card` |
| `route_compliant` | ROUTER | `len(kept)`, `relax_count` | next node | — | — | — | — | — |
| `relax_solver` | LLM (layout planner) | failures with traces; intent ranges | changed parameters inside the ranges; never a statutory limit; the list of relaxed values; `relax_count` | Pydantic AI structured output; no tools | model | 120 s | recorded model output ID | `pause_card` |
| `gate_no_option` | GATE (input card; not an approval) | the failing checks; the values tried | the person changes an intent value or a run control | approvals component records the input | gate | none | card ID | stays open; card expires after 7 days |
| `materialise_options` | CORE (batch) | kept options | one option branch per option; area statement, stacking and zoning diagrams per option | `core.layout` batch command | core | 300 s (to be measured) | `(run_id, option_id)` | `pause_card` |
| `enqueue_notes` | QUEUE | kept options | child-workflow handles | queue `agent_tasks`, partition key = run ID; 1 at a time in B0, 4 from B1 | none | — | child ID `(run_id, "note", option_id)` | `pause_card` |
| `option_note` | LLM (in the child; read-only) | that option's core results | note text; numbers only as ResultRefs | `agent.run()` with read tools only; no write tools, no egress | model | 120 s | recorded model output ID | the child returns `no_note`; it never raises |
| `collect_notes` | SYS | handles | notes by option; a missing note is recorded as none | `handle.get_result()` | io | 30 s | `(run_id, "notes")` | `pause_card` |
| `verify_seal` | CHILD (WG-01 `verify` and `seal`, card kind decision) | option branches | one sealed hash per option | WG-01 tail, once per option | via child | via child | `(run_id, node, attempt)` | `pause_card` |
| `gate_d_option` | GATE DP-OPTION (one choice) | options in the core's order; core scores; the weights used; relaxed values per option; obligations and charges; what depends on the choice; the agent's note marked not verified; "only one compliant option" when so | one option chosen, signed over its sealed hash; or "none of these" with the values to change | approvals component | gate | none | card ID; follow-on ID `(approval_id, attempt)` | stays open; card expires after 7 days |
| `apply_option` | CHILD (WG-01 `apply`) | signed choice, that option's seal | chosen option on main; the others archived; stage result row | WG-01 apply and record | via child | via child | `(run_id, node, attempt)` | `pause_card` |
| `pause_card` | SYS | error value, budget reached, turn cap, refusal, stop pressed, or an update interrupted the run | branch sealed for inspection only and kept, never offered as a proposal; card with Restart from the last approved gate, Raise the cap (H-17), or Discard | `agents.runtime` policy; `DBOS.cancel_workflow(..., cancel_children=True)` on stop | io | 30 s | `(run_id, "pause", attempt)` | the card is retried by the reconciler |

### WG-04.4 Edge table

| From | To | Type | Condition / label |
| --- | --- | --- | --- |
| start | `load_inputs` | normal |  |
| `load_inputs` | `solver_params` | normal |  |
| `solver_params` | `solver_run` | normal |  |
| `solver_run` | `score_options` | normal |  |
| `score_options` | `rank_filter` | normal |  |
| `rank_filter` | `route_compliant` | normal |  |
| `route_compliant` | `materialise_options` | conditional | `len(kept) >= 1` |
| `route_compliant` | `relax_solver` | conditional | `len(kept) == 0 and relax_count < relax_cap` |
| `route_compliant` | `gate_no_option` | conditional | `len(kept) == 0 and relax_count >= relax_cap` (every option fails) |
| `relax_solver` | `solver_run` | normal |  |
| `gate_no_option` | `solver_params` | gate | the person changed an input; a new round |
| `materialise_options` | `enqueue_notes` | normal |  |
| `enqueue_notes` | `option_note` | queue | one read-only child per kept option |
| `option_note` | `collect_notes` | normal | every handle collected; a failed note is recorded as none |
| `collect_notes` | `verify_seal` | normal |  |
| `verify_seal` | `gate_d_option` | normal | option cards over the sealed hashes; the workflow ends |
| `gate_d_option` | `apply_option` | gate | an option chosen (H-05); the choice is also the approval to keep it |
| `gate_d_option` | `solver_params` | gate | "none of these": the person names what to change; `redirect_count < 3` |
| `apply_option` | end | normal |  |
| any step | `pause_card` | fail | a step failed after its retries, the budget ceiling was reached, Stop was pressed, or an update interrupted the run |
| `pause_card` | end | normal | run paused; nothing is lost; the branch is sealed and kept |
| `pause_card` | `load_inputs` | restart | the person restarts; the run re-enters after its last approved gate with `attempt + 1`; recorded steps are not repeated |

**Loops and their caps.** Relax loop: `relax_cap` (run control, default 2; the counter is written by `relax_solver`). Redirect loop through DP-OPTION: 3, and each round needs a signed record. No loop is capped by a value the model writes.

### WG-04.5 Mermaid

```mermaid
flowchart TD
    start_(["start"]):::terminal
    load_inputs["load_inputs: programme, envelope and context summaries"]:::core
    solver_params["solver_params: choose solver parameters inside intent ranges"]:::llm
    solver_run["solver_run: enumerate options"]:::core
    score_options["score_options: score every candidate in one batch job"]:::core
    rank_filter["rank_filter: order by the run-control weights; keep n"]:::core
    route_compliant{"route_compliant"}:::router
    relax_solver["relax_solver: choose which intent values to relax"]:::llm
    gate_no_option{{"gate_no_option: no option meets the rules"}}:::gate
    materialise_options["materialise_options: build each kept option on its own branch"]:::core
    enqueue_notes[/"enqueue_notes: one read-only child per option"/]:::queue
    option_note["option_note: a short note on one option"]:::llm
    collect_notes["collect_notes: gather the children's results"]
    verify_seal[["verify_seal: verify and seal each option branch"]]:::child
    gate_d_option{{"gate_d_option: option cards"}}:::gate
    apply_option[["apply_option: apply the chosen option"]]:::child
    pause_card["pause_card: pause card to the person who started the run"]:::fail
    any_step(["any step"]):::terminal
    done(["end"]):::terminal

    start_ --> load_inputs
    load_inputs --> solver_params
    solver_params --> solver_run
    solver_run --> score_options
    score_options --> rank_filter
    rank_filter --> route_compliant
    route_compliant -.->|"at least one compliant option"| materialise_options
    route_compliant -.->|"none, relax rounds left"| relax_solver
    route_compliant -.->|"none, relax cap reached"| gate_no_option
    relax_solver --> solver_run
    gate_no_option -->|"signed: input changed"| solver_params
    materialise_options --> enqueue_notes
    enqueue_notes ==>|"one child per option"| option_note
    option_note -->|"all handles collected"| collect_notes
    collect_notes --> verify_seal
    verify_seal -->|"cards; workflow ends"| gate_d_option
    gate_d_option -->|"signed: option chosen"| apply_option
    gate_d_option -->|"signed: none of these, redirect"| solver_params
    apply_option --> done
    any_step -.->|"fail: error, budget, stop or update"| pause_card
    pause_card -->|"paused; branch kept"| done
    pause_card -.->|"restart: after the last approved gate"| load_inputs

    classDef default fill:#f8f9fa,stroke:#868e96
    classDef terminal fill:#212529,color:#ffffff
    classDef llm fill:#fff4e6,stroke:#e8590c
    classDef core fill:#e7f5ff,stroke:#1971c2
    classDef gate fill:#ffe3e3,stroke:#c92a2a,stroke-width:2px
    classDef router fill:#f1f3f5,stroke:#495057,stroke-dasharray:3 3
    classDef queue fill:#ebfbee,stroke:#2f9e44
    classDef child fill:#f3f0ff,stroke:#7048e8
    classDef fail fill:#fff5f5,stroke:#c92a2a,stroke-dasharray:4 2
```

### WG-04.6 DIAGRAM

```
DIAGRAM: WG-04 massing and options
Layout: left to right: load_inputs, solver_params, solver_run, score_options, rank_filter, route_compliant; below route_compliant: relax_solver looping back to solver_run, and gate_no_option; right: materialise_options, enqueue_notes with a fan of option_note children, collect_notes, verify_seal, gate_d_option, apply_option. Bottom rail: pause_card.
NODES
  start ; end                                                 group: Terminals
  load_inputs (programme, envelope and context summaries)      group: Core
  solver_params (choose solver parameters inside intent ranges) group: Model
  solver_run (enumerate options)                               group: Core
  score_options (score every candidate in one batch job)       group: Core
  rank_filter (order by the run-control weights, keep n)       group: Core
  route_compliant ()                                           group: Routers
  relax_solver (choose which intent values to relax)           group: Model
  gate_no_option (no option meets the rules)                   group: Gates
  materialise_options (build each kept option on its own branch) group: Core
  enqueue_notes (one read-only child per option)               group: Queue
  option_note (a short note on one option)                     group: Model
  collect_notes (gather the children's results)                group: System
  verify_seal (verify and seal each option branch)             group: Child workflows
  gate_d_option (option cards)                                 group: Gates
  apply_option (apply the chosen option)                       group: Child workflows
  pause_card (pause card to the person who started the run)    group: Failure rail
EDGES
  start -> load_inputs
  load_inputs -> solver_params
  solver_params -> solver_run
  solver_run -> score_options
  score_options -> rank_filter
  rank_filter -> route_compliant
  route_compliant -> materialise_options : "at least one compliant option" (dashed)
  route_compliant -> relax_solver : "none, relax rounds left" (dashed)
  route_compliant -> gate_no_option : "none, relax cap reached" (dashed)
  relax_solver -> solver_run
  gate_no_option -> solver_params : "signed record starts the follow-on workflow: input changed"
  materialise_options -> enqueue_notes
  enqueue_notes -> option_note : "one child per option" (thick)
  option_note -> collect_notes : "all handles collected"
  collect_notes -> verify_seal
  verify_seal -> gate_d_option : "cards; workflow ends"
  gate_d_option -> apply_option : "signed record starts the follow-on workflow: option chosen"
  gate_d_option -> solver_params : "signed record starts the follow-on workflow: none of these, redirect"
  apply_option -> end
  any step -> pause_card : "error, budget, stop or update" (red)
  pause_card -> end : "paused; branch kept"
  pause_card -> load_inputs : "restart: after the last approved gate" (dashed, red)
```

### WG-04.7 Human-in-the-loop points

| Gate | Weight and role | What is approved | Rule |
| --- | --- | --- | --- |
| `gate_no_option` | Input, not an approval. Project owner or editor | A changed intent value or run control | Shown when no option meets the rules after the relax rounds. The card lists the failing checks |
| `gate_d_option` | One choice, recorded as a Keep of the chosen option (weight 1); Confirm (weight 2) if the chosen option carries an obligation such as a purchasable-FAR charge. Project owner or editor | The sealed hash of the chosen option branch | H-05. Card order is the core's, by the weights shown. Values the agent relaxed are listed per option. Options that use purchasable FAR show the charge. With one compliant option the card says so and asks for a Keep or a redirect. A phone may make this choice only when no statutory result is worse |

### WG-04.8 Failure modes and recovery

| Failure | Recovery |
| --- | --- |
| Crash mid-node | Recovery at the last completed step. `solver_run` is keyed by parameter hash and seed, so the same options come back |
| Solver finds nothing | Relax rounds inside the intent ranges; then `gate_no_option` |
| A note child fails | The card shows that option without a note. The choice does not depend on the note |
| Budget reached | Children stop being started; options already built stay on their branches; pause card |
| Time budgets | 300 s for 1,000 options is not measured. The B0.7 spike sets the real figures |
| Card not answered | Option branches stay sealed. The card expires after 7 days; a fresh card is issued from current state when a person asks (DT-12) |

### WG-04.9 Changed from the Opus edition

- Changed from the Opus edition (F-093): ranking weights are run controls shown on the card; card order is the core's; values relaxed by the model are listed per option; a "none of these" edge and an "every option fails" edge exist; the card says "only one compliant option" when so. Removed: `explain_options`, model-written ranking text as the basis of the choice (the note is marked not verified).
- Changed from the Opus edition (F-069): option scoring and building are core batch jobs (`score_options`, `materialise_options`), not agent child workflows. The only children are read-only notes on option branches that are never merged.
- Changed from the Opus edition (F-135): an option that uses purchasable FAR shows the charge as an obligation (`pass_with_conditions`).
- Changed from the Opus edition (F-114): one approval of the chosen option. Removed: the second approval through `hand_to_g1` and Gate B, and the duplicate `gate_concept`.
- Restored from plan 02 (F-149, F-117): stage gate SG-1 with its mode (Off, Advisory, Required) is recorded after the concept drawing set, on the WG-05 card, as the blueprint's section 7.2 places it. It is not recorded on the option card.
- Changed from the Opus edition (F-094): solver output is recorded as placement commands; time budgets are marked "to be measured".
- Changed from the Opus edition (F-068): the relax cap comes from run controls, not from `plan.attempt_cap`; the counter is written by `relax_solver`, not by a router.
- Changed from the Opus edition (F-076): each option branch is sealed before DP-OPTION; the choice approves a sealed hash.
- Changed from the Opus edition (F-074): the queue is partitioned by run; the limit is 1 in B0 and 4 from B1 (8 at most until measured).
- Changed from the Opus edition (F-103): DP-OPTION is owned here and no longer also drawn in WG-00.
- Removed from the Opus edition (F-097): `escalate → end`; `pause_card` with restart.

---
## WG-05 Space layout

> **Phase B1. Not in the first system. Sequential on one proposal branch: grid and cores, one typical floor, copy by a core command, then the exception floors.**

### WG-05.1 Purpose, trigger, tiers, phase

- **Purpose.** Lay out the floors of the chosen option, in order, on one branch: grid and cores first; one typical floor; copy that floor by a core command once it passes; then the floors that differ (ground, podium, top). The solver proposes; the core judges the **whole branch**; on a failure a model changes parameters inside the intent ranges, and the solver tries again up to the cap from run controls.
- **Trigger.** Stage P4 of a pipeline run, or a request "lay out the typical floor" or "lay out levels 1 to 6".
- **Phase and tiers.** B1. T0 and T1. The layout always goes to a person at Gate B, and its life-safety group (stairs, exits, travel distance) goes to a person at every tier.
- **Why sequential.** Floors share cores, shafts, grids and stacked wet areas. Per-level parallel tasks conflict by construction and a judge on one isolated level cannot see vertical alignment. One branch in order needs no merge. Heavy per-level computation is a core batch command with internal threads.
- **Gate.** The WG-01 tail (Gate B). Stage gate SG-1 (concept approval, after the concept drawing set) is recorded on that card. No node runs "after apply".

### WG-05.2 State schema (`LayoutState` extends `BaseRunState`)

| Field | Type | Update rule | Written by | Stored in |
| --- | --- | --- | --- | --- |
| `option_ref` | the applied chosen option | set-once | input | core |
| `layout_params` | corridor width, unit templates allowed, core count and position intent, wet-stack alignment, typical floor range, balcony depth; one set for the building | replace; one writer at a time because the work is sequential | `layout_params`, `relax_params` | run row and intent node |
| `exit_provision` | staircase count and width, exit count, travel distances required, from the rule pack | replace | `exit_check` | core results |
| `attempts` | int (cap from run controls, default 3) | replace | `judge` | run row |
| `typical_passed` | bool | replace | `judge` | run row |
| `exception_params`, `exception_attempts` | parameters for the floors that differ; int (cap from run controls) | replace | `fix_exceptions`; `judge_all` | run row |
| `judge_ref` | room sizes, door widths, travel distance, light and ventilation, accessibility, vertical alignment, wet stacks, adjacency, programme fit | replace | `judge`, `judge_all` | core results |
| `area_statement_ref` | carpet area with its RERA companion areas, built-up area, covered area per floor as a share of the plot; area-rate estimate | replace | `area_statement` | core results |

### WG-05.3 Node table

| Node | Kind | Inputs | Outputs | Tools / calls | Retry | Timeout | Idempotency key | Failure edge |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `load_option` | CORE | option reference | summaries | `core.planning` queries | core | 30 s | pure query | `pause_card` |
| `layout_params` | LLM (floor assembler) | design intent, programme | typed layout parameters; empty intent fields filled and marked assumption | Pydantic AI structured output; no tools | model | 120 s | recorded model output ID | `pause_card` |
| `grid_cores` | CORE | parameters, block outline | grid; cores; shafts; stairs placed by the solver through all floors | `core.layout` solver; placement commands | core | 300 s (to be measured) | `(params hash, attempt)` | `pause_card` |
| `exit_check` | CORE | block, occupancy, floor areas, height | required and provided staircases, widths, exits, travel distances; the fire trigger as a rule result | `core.rules` check | core | 120 s | `(run_id, node, branch state fingerprint)` | `pause_card` |
| `typical_floor` | CORE | parameters, grid and cores | rooms, plan walls and openings of one typical level on the branch | `core.layout` solver; placement commands | core | 300 s (to be measured) | `(params hash, attempt)` | `pause_card` |
| `judge` | CORE | branch | check results with traces; `attempts`; `typical_passed` | `core.rules`, `core.planning` checks | core | 120 s | `(run_id, node, branch state fingerprint)` | `pause_card` |
| `route_judge` | ROUTER | `typical_passed`, `attempts` | next node | — | — | — | — | — |
| `relax_params` | LLM (floor assembler) | failures with traces; intent ranges | changed layout parameters inside the ranges; never a statutory limit | Pydantic AI structured output; no tools | model | 120 s | recorded model output ID | `pause_card` |
| `copy_floors` | CORE | typical level, floor range | copies by one core command | typical-floor command (`core.planning`) | core | 120 s | client ID | `pause_card` |
| `exception_floors` | CORE | exception parameters, grid and cores | ground, podium and top floors on the same branch | `core.layout` solver; placement commands | core | 300 s (to be measured) | `(params hash, exception_attempts)` | `pause_card` |
| `judge_all` | CORE | branch | check results for every floor, including vertical alignment and wet stacks; `exception_attempts` | `core.rules`, `core.planning` checks | core | 300 s (to be measured) | `(run_id, node, branch state fingerprint)` | `pause_card` |
| `route_all` | ROUTER | results, `exception_attempts` | next node | — | — | — | — | — |
| `fix_exceptions` | LLM (floor assembler) | failures with traces; intent ranges | changed parameters for those floors only | Pydantic AI structured output; no tools | model | 120 s | recorded model output ID | `pause_card` |
| `area_statement` | CORE | branch | areas per floor and in total; area-rate estimate for the schematic gate | `core.planning` areas; `core.cost` area rates | core | 60 s | pure query | `pause_card` |
| `tail` | CHILD (WG-01 tail: `verify`, `seal`, Gate B, `apply`, `record`) | branch; card kind proposal; life-safety group marked always-a-person | sealed proposal; Gate B card; after a Keep the layout on main and the stage result row with SG-1 recorded | WG-01 | via child | via child | `(run_id, node, attempt)` | `pause_card` |
| `pause_card` | SYS | error value, budget reached, turn cap, refusal, stop pressed, or an update interrupted the run | branch sealed for inspection only and kept, never offered as a proposal; card with Restart from the last approved gate, Raise the cap (H-17), or Discard | `agents.runtime` policy; `DBOS.cancel_workflow(..., cancel_children=True)` on stop | io | 30 s | `(run_id, "pause", attempt)` | the card is retried by the reconciler |

### WG-05.4 Edge table

| From | To | Type | Condition / label |
| --- | --- | --- | --- |
| start | `load_option` | normal |  |
| `load_option` | `layout_params` | normal |  |
| `layout_params` | `grid_cores` | normal |  |
| `grid_cores` | `exit_check` | normal |  |
| `exit_check` | `typical_floor` | normal |  |
| `typical_floor` | `judge` | normal |  |
| `judge` | `route_judge` | normal |  |
| `route_judge` | `copy_floors` | conditional | `typical_passed` |
| `route_judge` | `relax_params` | conditional | `not typical_passed and attempts < attempt_cap` |
| `route_judge` | `area_statement` | conditional | `not typical_passed and attempts >= attempt_cap` (nothing is copied; the failures go to the card) |
| `relax_params` | `grid_cores` | normal | grid, cores and exits are checked again with the new parameters |
| `copy_floors` | `exception_floors` | normal |  |
| `exception_floors` | `judge_all` | normal |  |
| `judge_all` | `route_all` | normal |  |
| `route_all` | `area_statement` | conditional | `all_passed or exception_attempts >= attempt_cap` |
| `route_all` | `fix_exceptions` | conditional | `not all_passed and exception_attempts < attempt_cap` |
| `fix_exceptions` | `exception_floors` | normal |  |
| `area_statement` | `tail` | normal |  |
| `tail` | end | normal | this workflow ends when the tail has written the Gate B card |
| any step | `pause_card` | fail | a step failed after its retries, the budget ceiling was reached, Stop was pressed, or an update interrupted the run |
| `pause_card` | end | normal | run paused; nothing is lost; the branch is sealed and kept |
| `pause_card` | `load_option` | restart | the person restarts; the run re-enters after its last approved gate with `attempt + 1`; recorded steps are not repeated |

**Loops and their caps.** Typical-floor loop: `attempt_cap`; exception loop: the same cap. Both come from run controls (default 3). The counters are written by `judge` and `judge_all`, not by routers. A proposal that reaches the tail with failures is sealed with `checks_passed = false`; WG-01 sends it to a person at every tier.

### WG-05.5 Mermaid

```mermaid
flowchart TD
    start_(["start"]):::terminal
    load_option["load_option: block, floors and uses of the applied option"]:::core
    layout_params["layout_params: choose layout parameters inside intent ranges"]:::llm
    grid_cores["grid_cores: grid, cores, shafts and stairs for the whole block"]:::core
    exit_check["exit_check: staircase and exit provision against the rule pack"]:::core
    typical_floor["typical_floor: one typical floor"]:::core
    judge["judge: judge the whole branch"]:::core
    route_judge{"route_judge"}:::router
    relax_params["relax_params: change parameters after a failure"]:::llm
    copy_floors["copy_floors: copy the passed typical floor to its range"]:::core
    exception_floors["exception_floors: the floors that differ, one after another"]:::core
    judge_all["judge_all: judge the whole branch again"]:::core
    route_all{"route_all"}:::router
    fix_exceptions["fix_exceptions: change parameters of the failing exception floors"]:::llm
    area_statement["area_statement: area statement and estimate on the branch"]:::core
    tail[["tail: hand the branch to the shared tail"]]:::child
    pause_card["pause_card: pause card to the person who started the run"]:::fail
    any_step(["any step"]):::terminal
    done(["end"]):::terminal

    start_ --> load_option
    load_option --> layout_params
    layout_params --> grid_cores
    grid_cores --> exit_check
    exit_check --> typical_floor
    typical_floor --> judge
    judge --> route_judge
    route_judge -.->|"typical floor passed"| copy_floors
    route_judge -.->|"failed, attempts left"| relax_params
    route_judge -.->|"failed at the cap"| area_statement
    relax_params -->|"try again"| grid_cores
    copy_floors --> exception_floors
    exception_floors --> judge_all
    judge_all --> route_all
    route_all -.->|"passed, or cap reached"| area_statement
    route_all -.->|"failed, attempts left"| fix_exceptions
    fix_exceptions --> exception_floors
    area_statement --> tail
    tail -->|"Gate B card written"| done
    any_step -.->|"fail: error, budget, stop or update"| pause_card
    pause_card -->|"paused; branch kept"| done
    pause_card -.->|"restart: after the last approved gate"| load_option

    classDef default fill:#f8f9fa,stroke:#868e96
    classDef terminal fill:#212529,color:#ffffff
    classDef llm fill:#fff4e6,stroke:#e8590c
    classDef core fill:#e7f5ff,stroke:#1971c2
    classDef gate fill:#ffe3e3,stroke:#c92a2a,stroke-width:2px
    classDef router fill:#f1f3f5,stroke:#495057,stroke-dasharray:3 3
    classDef queue fill:#ebfbee,stroke:#2f9e44
    classDef child fill:#f3f0ff,stroke:#7048e8
    classDef fail fill:#fff5f5,stroke:#c92a2a,stroke-dasharray:4 2
```

### WG-05.6 DIAGRAM

```
DIAGRAM: WG-05 space layout
Layout: left to right in two rows. Row 1: load_option, layout_params, grid_cores, exit_check, typical_floor, judge, route_judge, with relax_params looping back under grid_cores. Row 2: copy_floors, exception_floors, judge_all, route_all, with fix_exceptions looping back under exception_floors; then area_statement and tail. Bottom rail: pause_card.
NODES
  start ; end                                                 group: Terminals
  load_option (block, floors and uses of the applied option)   group: Core
  layout_params (choose layout parameters inside intent ranges) group: Model
  grid_cores (grid, cores, shafts and stairs for the whole block) group: Core
  exit_check (staircase and exit provision against the rule pack) group: Core
  typical_floor (one typical floor)                            group: Core
  judge (judge the whole branch)                               group: Core
  route_judge ()                                               group: Routers
  relax_params (change parameters after a failure)             group: Model
  copy_floors (copy the passed typical floor to its range)     group: Core
  exception_floors (the floors that differ, one after another) group: Core
  judge_all (judge the whole branch again)                     group: Core
  route_all ()                                                 group: Routers
  fix_exceptions (change parameters of the failing exception floors) group: Model
  area_statement (area statement and estimate on the branch)   group: Core
  tail (hand the branch to the shared tail)                    group: Child workflows
  pause_card (pause card to the person who started the run)    group: Failure rail
EDGES
  start -> load_option
  load_option -> layout_params
  layout_params -> grid_cores
  grid_cores -> exit_check
  exit_check -> typical_floor
  typical_floor -> judge
  judge -> route_judge
  route_judge -> copy_floors : "typical floor passed" (dashed)
  route_judge -> relax_params : "failed, attempts left" (dashed)
  route_judge -> area_statement : "failed at the cap" (dashed)
  relax_params -> grid_cores : "try again"
  copy_floors -> exception_floors
  exception_floors -> judge_all
  judge_all -> route_all
  route_all -> area_statement : "passed, or cap reached" (dashed)
  route_all -> fix_exceptions : "failed, attempts left" (dashed)
  fix_exceptions -> exception_floors
  area_statement -> tail
  tail -> end : "Gate B card written"
  any step -> pause_card : "error, budget, stop or update" (red)
  pause_card -> end : "paused; branch kept"
  pause_card -> load_option : "restart: after the last approved gate" (dashed, red)
```

### WG-05.7 Human-in-the-loop points

| Point | Weight and role | What is approved | Rule |
| --- | --- | --- | --- |
| Gate B (in WG-01), reached through `tail` | Keep (weight 1), or Confirm when a statutory result is worse. Project owner or editor | The sealed layout branch | The life-safety group (stairs, exits, travel distance) is a statutory group, shown first, and is never applied without a person at any tier (F-078). Stage gate SG-1 is recorded on this card. Changing a person-authored element is H-15 and always shown |

### WG-05.8 Failure modes and recovery

| Failure | Recovery |
| --- | --- |
| Crash mid-node | Recovery at the last completed step; solver steps are keyed by parameter hash and attempt |
| Model timeout | `relax_params` or `fix_exceptions` fails → `pause_card`; the branch keeps what passed |
| Typical floor never passes | Nothing is copied. The failures go to the card; the person keeps, edits by hand, or discards |
| Exception floors never pass | The typical range is kept; the failing floors are listed on the card |
| Out-of-scope placement | Refused by the core and written to the branch log |
| Budget, stop, update | `pause_card`; restart from the last approved gate |

### WG-05.9 Changed from the Opus edition

- Changed from the Opus edition (F-069): sequential on one branch. Removed: `enqueue_levels` and the per-level child workflows; the order is grid and cores, one typical floor, copy by a core command, exceptions.
- Changed from the Opus edition (F-069): vertical alignment and wet stacks are judged on the whole branch (`judge`, `judge_all`); `layout_params` has one writer at a time, so the last-writer-wins race is gone; a floor is copied only from a level that passed; the area statement is computed on the one branch.
- Changed from the Opus edition (F-078): staircase and exit provision is a core check here (`exit_check`), with its result always shown to a person.
- Removed from the Opus edition (F-103): `hand_to_g1 → route_schematic_gate` and `gate_schematic`, which ran "after apply". The stage ends at the shared tail.
- Restored from plan 02 (F-149): stage gate SG-1 (concept approval) with its mode is recorded on the Gate B card.
- Changed from the Opus edition (F-141): a preliminary area-rate estimate is computed for the schematic gate (`area_statement`).
- Changed from the Opus edition (F-127): the area statement carries the RERA companion areas and covered area per floor; no "super built-up" figure.
- Changed from the Opus edition (F-068): attempt caps come from run controls; counters are written by the judging steps.
- Removed from the Opus edition (F-097): `escalate → end`; `pause_card` with restart.

---
## WG-06 Building elements to LOD 300

> **Phase B2. Not in the first system. Two segments, each a fixed workflow that ends at the shared tail: P5 raises the plans to 3D (LOD 200); P6 details the elements (LOD 300).**

### WG-06.1 Purpose, trigger, tiers, phase

- **Purpose.** Turn the kept floor plans into building elements. Segment P5 raises walls, slabs, openings, stairs and roofs from the plans by one core batch command and checks them. Segment P6 chooses element types, details the elements by one core batch command, checks them, reconciles quantities and reports information completeness.
- **Trigger.** `advance(run_id)` of WG-00 starts segment P5, and later segment P6, each after its prerequisites are met. A person can also ask for one segment alone.
- **Phase and tiers.** B2. T0 and T1. Each segment ends with a Gate B card. Automatic apply is possible only for allow-listed command classes with no dependants (ADR-051), which this stage's main commands are not.
- **Who decides what.** The fire trigger is a rule result computed by `core.rules` from the pack by occupancy, height, floor areas and basements. The model does not judge it (F-078, F-119). The LOD label is assigned by a named person; the core only reports information completeness (`core.lod`).
- **Not here.** Structural pre-sizing is its own stage (WG-07). `advance` starts it; this graph does not call it. Per-element work runs inside core batch commands with internal threads; there are no child agents per level.
- **Gate.** The WG-01 tail, once per segment. Stage gate SG-2 (design development) is recorded on the P6 card.

### WG-06.2 State schema (`ElementsState` extends `BaseRunState`)

| Field | Type | Update rule | Written by | Stored in |
| --- | --- | --- | --- | --- |
| `segment` | `P5` or `P6` | set-once | input from `advance` | run row |
| `plans_ref`, `model_ref` | the applied layout; the applied LOD 200 model | set-once | `load_plans`, `load_model` | core |
| `fire_result` | rule result: required or not, with the clause and the inputs used | replace | `fire_result` | core results |
| `type_choices` | typed map from element class to an office or library type; each choice marked chosen, assumption or open | replace | `choose_types` | run row and intent node |
| `checks_ref` | check results with traces for the segment | replace | `checks_200`, `checks_300` | core results |
| `reconcile_ref` | quantities against the area statement and the cost plan; differences listed | replace | `reconcile` | core results |
| `completeness_ref` | per element class: properties required for the target level, present, missing | replace | `completeness` | core results |

### WG-06.3 Node table

| Node | Kind | Inputs | Outputs | Tools / calls | Retry | Timeout | Idempotency key | Failure edge |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `route_segment` | ROUTER | `segment` | next node | — | — | — | — | — |
| `load_plans` | CORE | applied layout | plan reference; levels; storey heights from intent | `core.planning` queries | core | 30 s | pure query | `pause_card` |
| `raise_3d` | CORE | plans, levels, heights, default types from office standards | walls, slabs, openings, stairs, roof on the branch | `core.model` batch command (internal threads) | core | 300 s (to be measured) | client ID | `pause_card` |
| `fire_result` | CORE | occupancy, height, floor areas, basements | required or not, with clause and inputs | `core.rules` check | core | 120 s | `(run_id, node, branch state fingerprint)` | `pause_card` |
| `route_fire` | ROUTER | `fire_result` | next node | — | — | — | — | — |
| `fire_check` | CORE | branch, pack | results for refuge, fire lift, pressurisation, tank and pump provision where the pack requires them | `core.rules` check | core | 120 s | `(run_id, node, branch state fingerprint)` | `pause_card` |
| `checks_200` | CORE | branch | rule results, programme fit, cut and fill, completeness of the sanction set's inputs | `core.rules`, `core.planning`, `core.site` checks | core | 300 s (to be measured) | `(run_id, node, branch state fingerprint)` | `pause_card` |
| `tail_200` | CHILD (WG-01 tail: `verify`, `seal`, Gate B, `apply`, `record`) | branch; card kind proposal; life-safety group marked always-a-person | sealed proposal; Gate B card; after a Keep the LOD 200 model on main and the stage result row | WG-01 | via child | via child | `(run_id, node, attempt)` | `pause_card` |
| `load_model` | CORE | main model | model reference; element classes present | `core.model` queries | core | 30 s | pure query | `pause_card` |
| `choose_types` | LLM (element detailer) | element classes, intent, office standards, pack limits | typed type choices; every assumption marked; open fields listed | Pydantic AI structured output; no tools | model | 120 s | recorded model output ID | `pause_card` |
| `route_types` | ROUTER | `type_choices` | next node | — | — | — | — | — |
| `gate_types` | GATE (input card; not an approval) | open fields with the library's candidates | typed choices | approvals component records the input | gate | none | card ID | stays open; card expires after 7 days |
| `detail_elements` | CORE | type choices | layers, materials, openings with frames, finishes, properties on the branch | `core.model` batch command (internal threads) | core | 300 s (to be measured) | client ID | `pause_card` |
| `checks_300` | CORE | branch | rule results, element validity, openings in walls, room data | `core.rules`, `core.model` checks | core | 300 s (to be measured) | `(run_id, node, branch state fingerprint)` | `pause_card` |
| `reconcile` | CORE | branch | differences listed, with tolerance per unit | `core.quantities`, `core.cost` | core | 120 s | `(run_id, node, branch state fingerprint)` | `pause_card` |
| `completeness` | CORE | branch, target level | present and missing properties per element class | `core.lod` | core | 60 s | pure query | `pause_card` |
| `tail_300` | CHILD (WG-01 tail: `verify`, `seal`, Gate B, `apply`, `record`) | branch; card kind proposal; completeness report; assumptions listed | sealed proposal; Gate B card; after a Keep the detailed model on main and the stage result row with SG-2 recorded | WG-01 | via child | via child | `(run_id, node, attempt)` | `pause_card` |
| `pause_card` | SYS | error value, budget reached, turn cap, refusal, stop pressed, or an update interrupted the run | branch sealed for inspection only and kept, never offered as a proposal; card with Restart from the last approved gate, Raise the cap (H-17), or Discard | `agents.runtime` policy; `DBOS.cancel_workflow(..., cancel_children=True)` on stop | io | 30 s | `(run_id, "pause", attempt)` | the card is retried by the reconciler |

### WG-06.4 Edge table

| From | To | Type | Condition / label |
| --- | --- | --- | --- |
| start | `route_segment` | normal |  |
| `route_segment` | `load_plans` | conditional | `segment == P5` |
| `route_segment` | `load_model` | conditional | `segment == P6` |
| `load_plans` | `raise_3d` | normal |  |
| `raise_3d` | `fire_result` | normal |  |
| `fire_result` | `route_fire` | normal |  |
| `route_fire` | `fire_check` | conditional | `fire_result.required` |
| `route_fire` | `checks_200` | conditional | `not fire_result.required` |
| `fire_check` | `checks_200` | normal |  |
| `checks_200` | `tail_200` | normal |  |
| `tail_200` | end | normal | this workflow ends when the tail has written the Gate B card |
| `load_model` | `choose_types` | normal |  |
| `choose_types` | `route_types` | normal |  |
| `route_types` | `detail_elements` | conditional | `no open fields` |
| `route_types` | `gate_types` | conditional | `any open field` (no silent default) |
| `gate_types` | `detail_elements` | gate | typed choices recorded; a new workflow starts here |
| `detail_elements` | `checks_300` | normal |  |
| `checks_300` | `reconcile` | normal |  |
| `reconcile` | `completeness` | normal |  |
| `completeness` | `tail_300` | normal |  |
| `tail_300` | end | normal | this workflow ends when the tail has written the Gate B card |
| any step | `pause_card` | fail | a step failed after its retries, the budget ceiling was reached, Stop was pressed, or an update interrupted the run |
| `pause_card` | end | normal | run paused; nothing is lost; the branch is sealed and kept |
| `pause_card` | `route_segment` | restart | the person restarts; the run re-enters after its last approved gate with `attempt + 1`; recorded steps are not repeated |

**No loop.** This graph has no repair loop. Failures go to the card with their traces; a proposal with any failed check is sealed with `checks_passed = false` and goes to a person at every tier (ADR-051).

### WG-06.5 Mermaid

```mermaid
flowchart TD
    start_(["start"]):::terminal
    route_segment{"route_segment"}:::router
    load_plans["load_plans: load the kept plans and levels"]:::core
    raise_3d["raise_3d: raise the plans to 3D by one batch command"]:::core
    fire_result["fire_result: fire and life-safety trigger as a rule result"]:::core
    route_fire{"route_fire"}:::router
    fire_check["fire_check: fire and life-safety checks from the pack"]:::core
    checks_200["checks_200: the fixed check table for LOD 200"]:::core
    tail_200[["tail_200: hand the P5 branch to the shared tail"]]:::child
    load_model["load_model: load the applied LOD 200 model"]:::core
    choose_types["choose_types: choose element types from the office library"]:::llm
    route_types{"route_types"}:::router
    gate_types{{"gate_types: the person fills the open type choices"}}:::gate
    detail_elements["detail_elements: detail the elements by one batch command"]:::core
    checks_300["checks_300: the fixed check table for LOD 300"]:::core
    reconcile["reconcile: reconcile quantities with areas and the cost plan"]:::core
    completeness["completeness: information completeness report"]:::core
    tail_300[["tail_300: hand the P6 branch to the shared tail"]]:::child
    pause_card["pause_card: pause card to the person who started the run"]:::fail
    any_step(["any step"]):::terminal
    done(["end"]):::terminal

    start_ --> route_segment
    route_segment -.->|"segment P5"| load_plans
    route_segment -.->|"segment P6"| load_model
    load_plans --> raise_3d
    raise_3d --> fire_result
    fire_result --> route_fire
    route_fire -.->|"required by the pack"| fire_check
    route_fire -.->|"not required"| checks_200
    fire_check --> checks_200
    checks_200 --> tail_200
    tail_200 -->|"Gate B card written"| done
    load_model --> choose_types
    choose_types --> route_types
    route_types -.->|"no open fields"| detail_elements
    route_types -.->|"open fields"| gate_types
    gate_types -->|"signed: choices recorded"| detail_elements
    detail_elements --> checks_300
    checks_300 --> reconcile
    reconcile --> completeness
    completeness --> tail_300
    tail_300 -->|"Gate B card written"| done
    any_step -.->|"fail: error, budget, stop or update"| pause_card
    pause_card -->|"paused; branch kept"| done
    pause_card -.->|"restart: after the last approved gate"| route_segment

    classDef default fill:#f8f9fa,stroke:#868e96
    classDef terminal fill:#212529,color:#ffffff
    classDef llm fill:#fff4e6,stroke:#e8590c
    classDef core fill:#e7f5ff,stroke:#1971c2
    classDef gate fill:#ffe3e3,stroke:#c92a2a,stroke-width:2px
    classDef router fill:#f1f3f5,stroke:#495057,stroke-dasharray:3 3
    classDef queue fill:#ebfbee,stroke:#2f9e44
    classDef child fill:#f3f0ff,stroke:#7048e8
    classDef fail fill:#fff5f5,stroke:#c92a2a,stroke-dasharray:4 2
```

### WG-06.6 DIAGRAM

```
DIAGRAM: WG-06 building elements to lod 300
Layout: two rows, left to right, split at route_segment. Row 1 (P5): load_plans, raise_3d, fire_result, route_fire, fire_check, checks_200, tail_200. Row 2 (P6): load_model, choose_types, route_types, gate_types above the row, detail_elements, checks_300, reconcile, completeness, tail_300. Bottom rail: pause_card.
NODES
  start ; end                                                 group: Terminals
  route_segment ()                                             group: Routers
  load_plans (load the kept plans and levels)                  group: Core
  raise_3d (raise the plans to 3D by one batch command)        group: Core
  fire_result (fire and life-safety trigger as a rule result)  group: Core
  route_fire ()                                                group: Routers
  fire_check (fire and life-safety checks from the pack)       group: Core
  checks_200 (the fixed check table for LOD 200)               group: Core
  tail_200 (hand the P5 branch to the shared tail)             group: Child workflows
  load_model (load the applied LOD 200 model)                  group: Core
  choose_types (choose element types from the office library)  group: Model
  route_types ()                                               group: Routers
  gate_types (the person fills the open type choices)          group: Gates
  detail_elements (detail the elements by one batch command)   group: Core
  checks_300 (the fixed check table for LOD 300)               group: Core
  reconcile (reconcile quantities with areas and the cost plan) group: Core
  completeness (information completeness report)               group: Core
  tail_300 (hand the P6 branch to the shared tail)             group: Child workflows
  pause_card (pause card to the person who started the run)    group: Failure rail
EDGES
  start -> route_segment
  route_segment -> load_plans : "segment P5" (dashed)
  route_segment -> load_model : "segment P6" (dashed)
  load_plans -> raise_3d
  raise_3d -> fire_result
  fire_result -> route_fire
  route_fire -> fire_check : "required by the pack" (dashed)
  route_fire -> checks_200 : "not required" (dashed)
  fire_check -> checks_200
  checks_200 -> tail_200
  tail_200 -> end : "Gate B card written"
  load_model -> choose_types
  choose_types -> route_types
  route_types -> detail_elements : "no open fields" (dashed)
  route_types -> gate_types : "open fields" (dashed)
  gate_types -> detail_elements : "signed record starts the follow-on workflow: choices recorded"
  detail_elements -> checks_300
  checks_300 -> reconcile
  reconcile -> completeness
  completeness -> tail_300
  tail_300 -> end : "Gate B card written"
  any step -> pause_card : "error, budget, stop or update" (red)
  pause_card -> end : "paused; branch kept"
  pause_card -> route_segment : "restart: after the last approved gate" (dashed, red)
```

### WG-06.7 Human-in-the-loop points

| Point | Weight and role | What is approved | Rule |
| --- | --- | --- | --- |
| `gate_types` | Input card, not an approval. Project editor | Open type choices | Asked once per segment. No element is detailed with a silent default |
| Gate B (in WG-01), through `tail_200` | Keep, or Confirm when a statutory result is worse. Project owner or editor | The sealed LOD 200 branch | The fire and life-safety group is shown first and is never applied without a person |
| Gate B (in WG-01), through `tail_300` | Keep, or Confirm when a statutory result is worse | The sealed LOD 300 branch | SG-2 is recorded on this card. The LOD label is the person's statement; the card shows the completeness report beside it |

### WG-06.8 Failure modes and recovery

| Failure | Recovery |
| --- | --- |
| Crash mid-node | Recovery at the last completed step; batch commands carry a client ID and apply once |
| Batch command refused by the core | The refusal is written to the branch log; `pause_card` with the refusing element named |
| Open type choices never answered | The input card expires after 7 days; the run restarts from `route_segment` |
| Quantities do not reconcile | Not a failure of the run: the differences are listed on the card |
| Budget, stop, update | `pause_card`; restart from the last approved gate |

### WG-06.9 Changed from the Opus edition

- Changed from the Opus edition (F-103): two fixed segments started by `advance`; each ends at the shared tail. Removed: `gate_design_freeze` and `gate_detailed_design` as second gates after an apply.
- Changed from the Opus edition (F-069): one core batch command per segment. Removed: the per-level and per-element child workflows and their queue.
- Changed from the Opus edition (F-119): the fire trigger is a rule result from the pack by occupancy, height, floor areas and basements. Removed: the fixed 15 m test in a router. UP law uses 15 m and NBCS 2026 uses 24 m; the pack and the regulatory family decide (ADR-054).
- Removed from the Opus edition (F-078): the model's judgement of the fire trigger and of default types; open fields go to `gate_types`.
- Changed from the Opus edition (F-117): `checks_200` includes cut and fill and the completeness of the sanction set's inputs, so the sanction set can be drawn before LOD 300.
- Removed from the Opus edition (F-103): the call to structural pre-sizing from inside this graph; `advance` starts WG-07.
- Changed from the Opus edition (F-122): the LOD label is a named person's statement; `completeness` reports information completeness only.
- Changed from the Opus edition (F-066): a quantities difference found by `reconcile` is on the card and in the seal; it always reaches a person.
- Restored from plan 02 (F-149): stage gate SG-2 (design development) with its mode is recorded on the P6 Gate B card.
- Removed from the Opus edition (F-097): `escalate → end`; `pause_card` with restart.

---
## WG-07 Structure: pre-sizing and consultant model

> **Phase B2 for pre-sizing; phase B3 for the consultant's model. Not in the first system. Every outcome here is a named engineer's decision.**

### WG-07.1 Purpose, trigger, tiers, phase

- **Purpose.** Three paths, chosen by the source. (1) **Pre-size**: indicative member sizes computed by the core from stated inputs, shown to a structural engineer who accepts, edits or replaces them (DP-PRESIZE). (2) **Underlay**: the consultant's drawings placed as a referenced underlay. (3) **Model**: the consultant's IFC model imported, matched to the architectural envelope and accepted by a named person. The three consultant paths are those of ADR-039.
- **Trigger.** `advance(run_id)` after the P5 result row, for pre-sizing; a person's upload for the other two.
- **Phase and tiers.** Pre-size at B2; import and re-import at B3. T0 and T1. Structure is on the human-only list: no tier applies it without a person.
- **Who decides what.** The seismic zone comes from the site (WG-02). Live loads, grades and covers come from the rule pack and the engineer's data. The soil bearing capacity and the structural system are typed by a person. A model only fills open pre-size parameters that are choices, never facts (F-078, F-125).
- **Not here.** LOD 350 interface elements are derived in WG-09. The consultants' referenced sheets are a register entry in WG-11.
- **Gates.** `gate_inputs` (input card), `gate_d_presize` (DP-PRESIZE, Confirm, role Structural engineer), `gate_accept_model` (Confirm, role Structural engineer or the project owner as recipient).

### WG-07.2 State schema (`StructureState` extends `BaseRunState`)

| Field | Type | Update rule | Written by | Stored in |
| --- | --- | --- | --- | --- |
| `source` | `presize`, `underlay` or `ifc` | set-once | input | run row |
| `import_ref` | earlier import of the same discipline, if any | set-once | input | core |
| `inputs` | structural system, soil bearing capacity, seismic zone, live loads, grades; each with its origin (site, pack, person) | replace | `check_inputs`, `gate_inputs` | run row |
| `presize_params` | open choices only: span direction, grid adjustments inside intent, slab type among those the system allows | replace | `presize_params` | run row |
| `presize_ref` | member sizes with the formula, inputs and the label indicative | replace | `presize`, `edit_sizes` | core results |
| `import_status` | `ok` or `failed`, with the chunk reached | replace | `ifc_import`, `reimport` | run row |
| `match_ref`, `report_ref` | envelope matching result; import report (counts, unmapped classes, changed, added, removed) | replace | `match_envelope`, `import_report` | core results |

### WG-07.3 Node table

| Node | Kind | Inputs | Outputs | Tools / calls | Retry | Timeout | Idempotency key | Failure edge |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `route_source` | ROUTER | `source`, `import_ref` | next node | — | — | — | — | — |
| `check_inputs` | CORE | site facts, pack, intent, typed inputs | complete or the list of missing inputs | `core.structure` input check; `core.rules` lookups | core | 30 s | pure query | `pause_card` |
| `route_inputs` | ROUTER | `inputs` | next node | — | — | — | — | — |
| `gate_inputs` | GATE (input card; not an approval) | missing inputs: structural system, soil bearing capacity | typed values with the person as origin | approvals component records the input | gate | none | card ID | stays open; card expires after 7 days |
| `presize_params` | LLM (structure assistant) | open fields only; intent ranges | typed choices, marked assumption | Pydantic AI structured output; no tools | model | 120 s | recorded model output ID | `pause_card` |
| `presize` | CORE | inputs, choices, model | columns, beams, slabs, footings sized, labelled indicative, on the branch | `core.structure` pre-size command | core | 300 s (to be measured) | `(inputs hash, attempt)` | `pause_card` |
| `presize_checks` | CORE | branch | span and depth ratios, column continuity, clear heights, clashes with openings | `core.structure`, `core.rules` checks | core | 120 s | `(run_id, node, branch state fingerprint)` | `pause_card` |
| `verify_seal_p` | CHILD (WG-01 `verify` and `seal`, card kind decision) | branch | sealed hash for the pre-size card | WG-01 tail | via child | via child | `(run_id, node, attempt)` | `pause_card` |
| `gate_d_presize` | GATE DP-PRESIZE (Confirm; role Structural engineer) | sizes with inputs and their origins, formulas, failed checks, the label indicative | accept, edit sizes, or replace by the consultant's model; signed over the sealed hash with the role in the payload | approvals component | gate | none | card ID; follow-on ID `(approval_id, attempt)` | stays open; card expires after 7 days |
| `edit_sizes` | CORE | typed sizes | sizes replaced; origin the engineer | `core.structure` command | core | 60 s | client ID | `pause_card` |
| `apply_presize` | CHILD (WG-01 `apply`) | signed decision, seal | indicative structure on main; stage result row | WG-01 apply and record | via child | via child | `(run_id, node, attempt)` | `pause_card` |
| `await_consultant` | SYS | signed decision | stage result row: waiting for the consultant's model; the branch archived | `agents.runtime` journal | io | 30 s | `(run_id, node)` | `pause_card` |
| `underlay_place` | CORE | file reference (parsed in the sandbox) | underlay placed and scaled against grid points | `core.interop` through the sandboxed parser (ADR-059) | core | 300 s (to be measured) | file hash | `pause_card` |
| `ifc_import` | CORE | file reference | elements on an import branch; status | `core.interop` through the sandboxed parser (ADR-059) | core | 300 s per chunk (to be measured) | `(file hash, chunk)` | `pause_card` |
| `reimport` | CORE | file reference, `import_ref` | changed, added and removed elements by stable identity; status | `core.interop` | core | 300 s per chunk (to be measured) | `(file hash, chunk)` | `pause_card` |
| `route_import` | ROUTER | `import_status` | next node | — | — | — | — | — |
| `cleanup_import` | CORE | import branch | branch removed; the file kept | `core.interop` | core | 60 s | branch ID | `pause_card` |
| `match_envelope` | CORE | import or underlay, main model | grids, levels and outline matched or the differences listed | `core.structure` matching | core | 120 s | `(run_id, node, branch state fingerprint)` | `pause_card` |
| `import_report` | CORE | import branch, match result | counts, unmapped classes, differences, changes since the last import | `core.interop` | core | 60 s | pure query | `pause_card` |
| `verify_seal_i` | CHILD (WG-01 `verify` and `seal`, card kind decision) | branch | sealed hash for the acceptance card | WG-01 tail | via child | via child | `(run_id, node, attempt)` | `pause_card` |
| `gate_accept_model` | GATE (Confirm; role-bound) | the import report, the differences, the author named in the file | accepted or rejected, signed over the sealed hash with the role in the payload | approvals component | gate | none | card ID; follow-on ID `(approval_id, attempt)` | stays open; card expires after 7 days |
| `apply_import` | CHILD (WG-01 `apply`) | signed decision, seal | structure discipline on main, read-only for agents; stage result row | WG-01 apply and record | via child | via child | `(run_id, node, attempt)` | `pause_card` |
| `reject_notice` | SYS | signed rejection with reasons | notice with the differences; the branch archived | `agents.runtime` journal; notification | io | 30 s | `(run_id, node)` | `pause_card` |
| `pause_card` | SYS | error value, budget reached, turn cap, refusal, stop pressed, or an update interrupted the run | branch sealed for inspection only and kept, never offered as a proposal; card with Restart from the last approved gate, Raise the cap (H-17), or Discard | `agents.runtime` policy; `DBOS.cancel_workflow(..., cancel_children=True)` on stop | io | 30 s | `(run_id, "pause", attempt)` | the card is retried by the reconciler |

### WG-07.4 Edge table

| From | To | Type | Condition / label |
| --- | --- | --- | --- |
| start | `route_source` | normal |  |
| `route_source` | `check_inputs` | conditional | `source == presize` |
| `route_source` | `underlay_place` | conditional | `source == underlay` |
| `route_source` | `ifc_import` | conditional | `source == ifc and import_ref is None` |
| `route_source` | `reimport` | conditional | `source == ifc and import_ref is not None` |
| `check_inputs` | `route_inputs` | normal |  |
| `route_inputs` | `presize_params` | conditional | `inputs complete` |
| `route_inputs` | `gate_inputs` | conditional | `inputs missing` |
| `gate_inputs` | `check_inputs` | gate | typed inputs recorded |
| `presize_params` | `presize` | normal |  |
| `presize` | `presize_checks` | normal |  |
| `presize_checks` | `verify_seal_p` | normal |  |
| `verify_seal_p` | `gate_d_presize` | normal | this workflow ends when the card is written |
| `gate_d_presize` | `apply_presize` | gate | accept |
| `gate_d_presize` | `edit_sizes` | gate | edit sizes |
| `gate_d_presize` | `await_consultant` | gate | replace by the consultant's model |
| `edit_sizes` | `presize_checks` | normal | the edited branch is checked and sealed again before it is shown |
| `apply_presize` | end | normal |  |
| `await_consultant` | end | normal |  |
| `underlay_place` | `match_envelope` | normal |  |
| `ifc_import` | `route_import` | normal |  |
| `reimport` | `route_import` | normal |  |
| `route_import` | `match_envelope` | conditional | `import_status == ok` |
| `route_import` | `cleanup_import` | conditional | `import_status == failed` |
| `cleanup_import` | `pause_card` | normal | the card names the chunk and the reason |
| `match_envelope` | `import_report` | normal |  |
| `import_report` | `verify_seal_i` | normal |  |
| `verify_seal_i` | `gate_accept_model` | normal | this workflow ends when the card is written |
| `gate_accept_model` | `apply_import` | gate | accepted |
| `gate_accept_model` | `reject_notice` | gate | rejected |
| `apply_import` | end | normal |  |
| `reject_notice` | end | normal |  |
| any step | `pause_card` | fail | a step failed after its retries, the budget ceiling was reached, Stop was pressed, or an update interrupted the run |
| `pause_card` | end | normal | run paused; nothing is lost; the branch is sealed and kept |
| `pause_card` | `route_source` | restart | the person restarts; the run re-enters after its last approved gate with `attempt + 1`; recorded steps are not repeated |

**Loops and their caps.** `gate_inputs → check_inputs` and `edit_sizes → presize_checks` are driven by a person, one card at a time; each card expires after 7 days. There is no model loop.

### WG-07.5 Mermaid

```mermaid
flowchart TD
    start_(["start"]):::terminal
    route_source{"route_source"}:::router
    check_inputs["check_inputs: check that every pre-size input is present and has an origin"]:::core
    route_inputs{"route_inputs"}:::router
    gate_inputs{{"gate_inputs: the person types the missing inputs"}}:::gate
    presize_params["presize_params: fill the open pre-size choices"]:::llm
    presize["presize: compute indicative member sizes"]:::core
    presize_checks["presize_checks: the fixed check table for pre-sizing"]:::core
    verify_seal_p[["verify_seal_p: verify and seal the pre-size branch"]]:::child
    gate_d_presize{{"gate_d_presize: pre-size card"}}:::gate
    edit_sizes["edit_sizes: apply the engineer's typed sizes on the branch"]:::core
    apply_presize[["apply_presize: apply the accepted pre-size"]]:::child
    await_consultant["await_consultant: record that the consultant's model replaces the pre-size"]
    underlay_place["underlay_place: place the consultant's drawings as a referenced underlay"]:::core
    ifc_import["ifc_import: import the consultant's IFC model in chunks"]:::core
    reimport["reimport: re-import against the earlier import"]:::core
    route_import{"route_import"}:::router
    cleanup_import["cleanup_import: remove the partial import branch"]:::core
    match_envelope["match_envelope: match the structure to the architectural envelope"]:::core
    import_report["import_report: write the import report"]:::core
    verify_seal_i[["verify_seal_i: verify and seal the import branch"]]:::child
    gate_accept_model{{"gate_accept_model: acceptance card for the consultant's model"}}:::gate
    apply_import[["apply_import: apply the accepted model as a referenced discipline"]]:::child
    reject_notice["reject_notice: record the rejection and tell the sender"]
    pause_card["pause_card: pause card to the person who started the run"]:::fail
    any_step(["any step"]):::terminal
    done(["end"]):::terminal

    start_ --> route_source
    route_source -.->|"pre-size"| check_inputs
    route_source -.->|"underlay"| underlay_place
    route_source -.->|"model, first import"| ifc_import
    route_source -.->|"model, re-import"| reimport
    check_inputs --> route_inputs
    route_inputs -.->|"complete"| presize_params
    route_inputs -.->|"missing"| gate_inputs
    gate_inputs -->|"signed: inputs recorded"| check_inputs
    presize_params --> presize
    presize --> presize_checks
    presize_checks --> verify_seal_p
    verify_seal_p -->|"sealed; card written"| gate_d_presize
    gate_d_presize -->|"signed: accept"| apply_presize
    gate_d_presize -->|"signed: edit sizes"| edit_sizes
    gate_d_presize -->|"signed: replace"| await_consultant
    edit_sizes -->|"check again"| presize_checks
    apply_presize --> done
    await_consultant --> done
    underlay_place --> match_envelope
    ifc_import --> route_import
    reimport --> route_import
    route_import -.->|"import complete"| match_envelope
    route_import -.->|"import failed"| cleanup_import
    cleanup_import -->|"partial import removed"| pause_card
    match_envelope --> import_report
    import_report --> verify_seal_i
    verify_seal_i -->|"sealed; card written"| gate_accept_model
    gate_accept_model -->|"signed: accepted"| apply_import
    gate_accept_model -->|"signed: rejected"| reject_notice
    apply_import --> done
    reject_notice --> done
    any_step -.->|"fail: error, budget, stop or update"| pause_card
    pause_card -->|"paused; branch kept"| done
    pause_card -.->|"restart: after the last approved gate"| route_source

    classDef default fill:#f8f9fa,stroke:#868e96
    classDef terminal fill:#212529,color:#ffffff
    classDef llm fill:#fff4e6,stroke:#e8590c
    classDef core fill:#e7f5ff,stroke:#1971c2
    classDef gate fill:#ffe3e3,stroke:#c92a2a,stroke-width:2px
    classDef router fill:#f1f3f5,stroke:#495057,stroke-dasharray:3 3
    classDef queue fill:#ebfbee,stroke:#2f9e44
    classDef child fill:#f3f0ff,stroke:#7048e8
    classDef fail fill:#fff5f5,stroke:#c92a2a,stroke-dasharray:4 2
```

### WG-07.6 DIAGRAM

```
DIAGRAM: WG-07 structure: pre-sizing and consultant model
Layout: three rows from route_source. Row 1 (pre-size): check_inputs, route_inputs, gate_inputs above, presize_params, presize, presize_checks, verify_seal_p, gate_d_presize, then apply_presize, edit_sizes (looping back to presize_checks), await_consultant. Row 2 (model): ifc_import and reimport, route_import, cleanup_import below. Row 3 (shared): underlay_place, match_envelope, import_report, verify_seal_i, gate_accept_model, apply_import, reject_notice. Bottom rail: pause_card.
NODES
  start ; end                                                 group: Terminals
  route_source ()                                              group: Routers
  check_inputs (check that every pre-size input is present and has an origin) group: Core
  route_inputs ()                                              group: Routers
  gate_inputs (the person types the missing inputs)            group: Gates
  presize_params (fill the open pre-size choices)              group: Model
  presize (compute indicative member sizes)                    group: Core
  presize_checks (the fixed check table for pre-sizing)        group: Core
  verify_seal_p (verify and seal the pre-size branch)          group: Child workflows
  gate_d_presize (pre-size card)                               group: Gates
  edit_sizes (apply the engineer's typed sizes on the branch)  group: Core
  apply_presize (apply the accepted pre-size)                  group: Child workflows
  await_consultant (record that the consultant's model replaces the pre-size) group: System
  underlay_place (place the consultant's drawings as a referenced underlay) group: Core
  ifc_import (import the consultant's IFC model in chunks)     group: Core
  reimport (re-import against the earlier import)              group: Core
  route_import ()                                              group: Routers
  cleanup_import (remove the partial import branch)            group: Core
  match_envelope (match the structure to the architectural envelope) group: Core
  import_report (write the import report)                      group: Core
  verify_seal_i (verify and seal the import branch)            group: Child workflows
  gate_accept_model (acceptance card for the consultant's model) group: Gates
  apply_import (apply the accepted model as a referenced discipline) group: Child workflows
  reject_notice (record the rejection and tell the sender)     group: System
  pause_card (pause card to the person who started the run)    group: Failure rail
EDGES
  start -> route_source
  route_source -> check_inputs : "pre-size" (dashed)
  route_source -> underlay_place : "underlay" (dashed)
  route_source -> ifc_import : "model, first import" (dashed)
  route_source -> reimport : "model, re-import" (dashed)
  check_inputs -> route_inputs
  route_inputs -> presize_params : "complete" (dashed)
  route_inputs -> gate_inputs : "missing" (dashed)
  gate_inputs -> check_inputs : "signed record starts the follow-on workflow: inputs recorded"
  presize_params -> presize
  presize -> presize_checks
  presize_checks -> verify_seal_p
  verify_seal_p -> gate_d_presize : "sealed; card written"
  gate_d_presize -> apply_presize : "signed record starts the follow-on workflow: accept"
  gate_d_presize -> edit_sizes : "signed record starts the follow-on workflow: edit sizes"
  gate_d_presize -> await_consultant : "signed record starts the follow-on workflow: replace"
  edit_sizes -> presize_checks : "check again"
  apply_presize -> end
  await_consultant -> end
  underlay_place -> match_envelope
  ifc_import -> route_import
  reimport -> route_import
  route_import -> match_envelope : "import complete" (dashed)
  route_import -> cleanup_import : "import failed" (dashed)
  cleanup_import -> pause_card : "partial import removed"
  match_envelope -> import_report
  import_report -> verify_seal_i
  verify_seal_i -> gate_accept_model : "sealed; card written"
  gate_accept_model -> apply_import : "signed record starts the follow-on workflow: accepted"
  gate_accept_model -> reject_notice : "signed record starts the follow-on workflow: rejected"
  apply_import -> end
  reject_notice -> end
  any step -> pause_card : "error, budget, stop or update" (red)
  pause_card -> end : "paused; branch kept"
  pause_card -> route_source : "restart: after the last approved gate" (dashed, red)
```

### WG-07.7 Human-in-the-loop points

| Point | Weight and role | What is approved | Rule |
| --- | --- | --- | --- |
| `gate_inputs` | Input card. Project editor or structural engineer | Missing inputs | A value typed here carries the person as its origin. The seismic zone is never typed here; it comes from the site |
| `gate_d_presize` (DP-PRESIZE, H-22) | Confirm (weight 2). Role Structural engineer, checked at signing and written into the signed payload (ADR-053) | The sealed pre-size branch | Sizes are labelled indicative on the card and on every sheet. Failed checks need a recorded acceptance per failure |
| `gate_accept_model` | Confirm (weight 2). Role-bound: Structural engineer for a structural model taken as the basis (H-22); for a services model, the project owner or editor as recipient | The sealed import branch | Acceptance means "received and coordinated against", never "designed by us". The consultant stays the author |

### WG-07.8 Failure modes and recovery

| Failure | Recovery |
| --- | --- |
| Crash mid-import | Recovery at the last completed chunk; chunks are keyed by file hash and index |
| Import fails | `cleanup_import` removes the partial branch, then `pause_card` names the chunk and the reason. The file is kept |
| Parser fault | Contained in the sandbox (ADR-059); reported as an import failure |
| Envelope does not match | Not a run failure: the differences are on the acceptance card |
| Card never answered | Expires after 7 days; restart from `route_source` |
| Budget, stop, update | `pause_card`; restart from the last approved gate |

### WG-07.9 Changed from the Opus edition

- Changed from the Opus edition (F-078): the seismic zone comes from the site, loads and grades from the pack, soil bearing capacity and the structural system from a person. Removed: the model's choice of seismic zone, cover and grades.
- Changed from the Opus edition (F-125): `check_inputs` refuses to pre-size until every input is present and has an origin; missing inputs go to `gate_inputs`.
- Changed from the Opus edition (F-104): `route_source` has four non-overlapping conditions. The Opus router sent a first import and a re-import down overlapping edges; that was undefined routing.
- Changed from the Opus edition (F-075): DP-PRESIZE and the model acceptance are bound to a role, checked at signing and written into the signed payload (ADR-053).
- Changed from the Opus edition (F-076): both decision cards approve a sealed hash (`verify_seal_p`, `verify_seal_i`); an edited size is checked and sealed again before it is shown.
- Changed from the Opus edition (F-120): the three consultant paths (referenced sheets, underlay, model) are kept as in ADR-039; referenced sheets live in the WG-11 register.
- Changed from the Opus edition (F-097): a failed import cleans up its partial branch before the pause card. Removed: `escalate → end`.
- Removed from the Opus edition (F-103): the derivation of LOD 350 interface elements from this graph; it runs once, in WG-09.
- Changed from the Opus edition (F-103): the pre-size segment is started by `advance`, not by WG-06.

---
## WG-08 Building services

> **Phase B3 for the consultant's services model; phase B5 for authored mains (later design, services last, D-041). Not in the first system.**

### WG-08.1 Purpose, trigger, tiers, phase

- **Purpose.** Bring building services into the model by one of two paths. (1) **Consultant**: import the services model through the same import steps as structure and have a named person accept it. (2) **Authored** (B5): propose main routes and risers from typed parameters; the core routes and checks them; a person keeps or discards.
- **Trigger.** `advance(run_id)` at stage P8, or a person's upload or request.
- **Phase and tiers.** Import at B3. Authoring at B5, the last discipline to be authored. T0 and T1.
- **Entry condition for authoring.** The D-041 order has reached services, and the structure discipline is accepted on main.
- **Who decides what.** Clearances, sleeve oversize, gradients and clear heights come from the rule pack and office standards (`load_standards`). The model chooses route parameters only: riser positions among the shafts, main corridor side, zone split. It never gives a coordinate (ADR-050).
- **Not here.** Layout-tier electrical and plumbing drawings are a B2b drawing feature (ADR-066), not this graph. Sleeves and critical openings are decided once, in WG-09.
- **Gates.** `gate_accept_model` for the consultant's model; the WG-01 tail (Gate B) for authored routes.

### WG-08.2 State schema (`ServicesState` extends `BaseRunState`)

| Field | Type | Update rule | Written by | Stored in |
| --- | --- | --- | --- | --- |
| `services_source` | `none`, `consultant` or `authored` | set-once | input | run row |
| `standards_ref` | clearances, sleeve oversize, gradients, clear heights, with pack and office origins | replace | `load_standards` | core results |
| `mains_params` | riser shaft choice, corridor side, zone split, system type among those allowed | replace | `mains_params` | run row and intent node |
| `route_attempts` | int (cap from run controls, default 3) | replace | `route_checks` | run row |
| `routes_passed` | bool | replace | `route_checks` | run row |
| `import_result` | sealed import branch and report from the import child | replace | `import_services` | core results |

### WG-08.3 Node table

| Node | Kind | Inputs | Outputs | Tools / calls | Retry | Timeout | Idempotency key | Failure edge |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `route_services` | ROUTER | `services_source` | next node | — | — | — | — | — |
| `notice_none` | SYS | run controls | stage result row: services not in scope; listed as not checked on later cards | `agents.runtime` journal | io | 30 s | `(run_id, node)` | `pause_card` |
| `import_services` | CHILD (WG-07 import path: `ifc_import` or `reimport`, `match_envelope`, `import_report`, `verify_seal_i`) | file reference, discipline | sealed import branch and report; acceptance card written | WG-07 import steps with the discipline set to services | via child | via child | `(run_id, node, attempt)` | `pause_card` |
| `gate_accept_model` | GATE (Confirm; role-bound) | the import report, the differences, the author named in the file | accepted or rejected, signed over the sealed hash with the role in the payload | approvals component | gate | none | card ID; follow-on ID `(approval_id, attempt)` | stays open; card expires after 7 days |
| `apply_import` | CHILD (WG-01 `apply`) | signed decision, seal | services discipline on main, read-only for agents; stage result row | WG-01 apply and record | via child | via child | `(run_id, node, attempt)` | `pause_card` |
| `reject_notice` | SYS | signed rejection with reasons | notice with the differences; the branch archived | `agents.runtime` journal; notification | io | 30 s | `(run_id, node)` | `pause_card` |
| `load_standards` | CORE | pack pins, office standards | typed standards with origins | `core.rules` lookups; office standards | core | 30 s | pure query | `pause_card` |
| `mains_params` | LLM (services assistant) | shafts, corridors, zones, standards, earlier failures | typed parameters inside intent ranges; no coordinates | Pydantic AI structured output; no tools | model | 120 s | recorded model output ID | `pause_card` |
| `propose_mains` | CORE | parameters, standards, model | mains and risers on the branch | `core.services` routing command | core | 300 s (to be measured) | `(params hash, route_attempts)` | `pause_card` |
| `route_checks` | CORE | branch | gradients, clear heights, clearances, shaft fill; `route_attempts`; `routes_passed` | `core.services`, `core.rules` checks | core | 120 s | `(run_id, node, branch state fingerprint)` | `pause_card` |
| `route_routes` | ROUTER | `routes_passed`, `route_attempts` | next node | — | — | — | — | — |
| `tail` | CHILD (WG-01 tail: `verify`, `seal`, Gate B, `apply`, `record`) | branch; card kind proposal | sealed proposal; Gate B card; after a Keep the routes on main and the stage result row | WG-01 | via child | via child | `(run_id, node, attempt)` | `pause_card` |
| `pause_card` | SYS | error value, budget reached, turn cap, refusal, stop pressed, or an update interrupted the run | branch sealed for inspection only and kept, never offered as a proposal; card with Restart from the last approved gate, Raise the cap (H-17), or Discard | `agents.runtime` policy; `DBOS.cancel_workflow(..., cancel_children=True)` on stop | io | 30 s | `(run_id, "pause", attempt)` | the card is retried by the reconciler |

### WG-08.4 Edge table

| From | To | Type | Condition / label |
| --- | --- | --- | --- |
| start | `route_services` | normal |  |
| `route_services` | `notice_none` | conditional | `services_source == none` |
| `route_services` | `import_services` | conditional | `services_source == consultant` |
| `route_services` | `load_standards` | conditional | `services_source == authored` |
| `notice_none` | end | normal |  |
| `import_services` | `gate_accept_model` | normal | this workflow ends when the card is written |
| `gate_accept_model` | `apply_import` | gate | accepted |
| `gate_accept_model` | `reject_notice` | gate | rejected |
| `apply_import` | end | normal | an accepted consultant model ends the stage; no routes are proposed over it |
| `reject_notice` | end | normal |  |
| `load_standards` | `mains_params` | normal |  |
| `mains_params` | `propose_mains` | normal |  |
| `propose_mains` | `route_checks` | normal |  |
| `route_checks` | `route_routes` | normal |  |
| `route_routes` | `tail` | conditional | `routes_passed or route_attempts >= attempt_cap` |
| `route_routes` | `mains_params` | conditional | `not routes_passed and route_attempts < attempt_cap` |
| `tail` | end | normal | this workflow ends when the tail has written the Gate B card |
| any step | `pause_card` | fail | a step failed after its retries, the budget ceiling was reached, Stop was pressed, or an update interrupted the run |
| `pause_card` | end | normal | run paused; nothing is lost; the branch is sealed and kept |
| `pause_card` | `route_services` | restart | the person restarts; the run re-enters after its last approved gate with `attempt + 1`; recorded steps are not repeated |

**Loop and its cap.** `route_routes → mains_params` runs at most `attempt_cap` times (run controls, default 3). The counter is written by `route_checks`. At the cap the branch goes to the tail with its failures and `checks_passed = false`.

### WG-08.5 Mermaid

```mermaid
flowchart TD
    start_(["start"]):::terminal
    route_services{"route_services"}:::router
    notice_none["notice_none: record that no services are in scope"]
    import_services[["import_services: import the consultant's services model"]]:::child
    gate_accept_model{{"gate_accept_model: acceptance card for the services model"}}:::gate
    apply_import[["apply_import: apply the accepted model as a referenced discipline"]]:::child
    reject_notice["reject_notice: record the rejection and tell the sender"]
    load_standards["load_standards: load clearances and sleeve rules"]:::core
    mains_params["mains_params: choose route parameters"]:::llm
    propose_mains["propose_mains: route mains and risers"]:::core
    route_checks["route_checks: the fixed check table for routes"]:::core
    route_routes{"route_routes"}:::router
    tail[["tail: hand the branch to the shared tail"]]:::child
    pause_card["pause_card: pause card to the person who started the run"]:::fail
    any_step(["any step"]):::terminal
    done(["end"]):::terminal

    start_ --> route_services
    route_services -.->|"none"| notice_none
    route_services -.->|"consultant's model"| import_services
    route_services -.->|"authored (B5)"| load_standards
    notice_none --> done
    import_services -->|"sealed; card written"| gate_accept_model
    gate_accept_model -->|"signed: accepted"| apply_import
    gate_accept_model -->|"signed: rejected"| reject_notice
    apply_import -->|"stage ends"| done
    reject_notice --> done
    load_standards --> mains_params
    mains_params --> propose_mains
    propose_mains --> route_checks
    route_checks --> route_routes
    route_routes -.->|"passed, or cap reached"| tail
    route_routes -.->|"failed, attempts left"| mains_params
    tail -->|"Gate B card written"| done
    any_step -.->|"fail: error, budget, stop or update"| pause_card
    pause_card -->|"paused; branch kept"| done
    pause_card -.->|"restart: after the last approved gate"| route_services

    classDef default fill:#f8f9fa,stroke:#868e96
    classDef terminal fill:#212529,color:#ffffff
    classDef llm fill:#fff4e6,stroke:#e8590c
    classDef core fill:#e7f5ff,stroke:#1971c2
    classDef gate fill:#ffe3e3,stroke:#c92a2a,stroke-width:2px
    classDef router fill:#f1f3f5,stroke:#495057,stroke-dasharray:3 3
    classDef queue fill:#ebfbee,stroke:#2f9e44
    classDef child fill:#f3f0ff,stroke:#7048e8
    classDef fail fill:#fff5f5,stroke:#c92a2a,stroke-dasharray:4 2
```

### WG-08.6 DIAGRAM

```
DIAGRAM: WG-08 building services
Layout: three rows from route_services. Row 1: notice_none. Row 2 (consultant): import_services, gate_accept_model, apply_import, reject_notice. Row 3 (authored): load_standards, mains_params, propose_mains, route_checks, route_routes with the loop back to mains_params, tail. Bottom rail: pause_card.
NODES
  start ; end                                                 group: Terminals
  route_services ()                                            group: Routers
  notice_none (record that no services are in scope)           group: System
  import_services (import the consultant's services model)     group: Child workflows
  gate_accept_model (acceptance card for the services model)   group: Gates
  apply_import (apply the accepted model as a referenced discipline) group: Child workflows
  reject_notice (record the rejection and tell the sender)     group: System
  load_standards (load clearances and sleeve rules)            group: Core
  mains_params (choose route parameters)                       group: Model
  propose_mains (route mains and risers)                       group: Core
  route_checks (the fixed check table for routes)              group: Core
  route_routes ()                                              group: Routers
  tail (hand the branch to the shared tail)                    group: Child workflows
  pause_card (pause card to the person who started the run)    group: Failure rail
EDGES
  start -> route_services
  route_services -> notice_none : "none" (dashed)
  route_services -> import_services : "consultant's model" (dashed)
  route_services -> load_standards : "authored (B5)" (dashed)
  notice_none -> end
  import_services -> gate_accept_model : "sealed; card written"
  gate_accept_model -> apply_import : "signed record starts the follow-on workflow: accepted"
  gate_accept_model -> reject_notice : "signed record starts the follow-on workflow: rejected"
  apply_import -> end : "stage ends"
  reject_notice -> end
  load_standards -> mains_params
  mains_params -> propose_mains
  propose_mains -> route_checks
  route_checks -> route_routes
  route_routes -> tail : "passed, or cap reached" (dashed)
  route_routes -> mains_params : "failed, attempts left" (dashed)
  tail -> end : "Gate B card written"
  any step -> pause_card : "error, budget, stop or update" (red)
  pause_card -> end : "paused; branch kept"
  pause_card -> route_services : "restart: after the last approved gate" (dashed, red)
```

### WG-08.7 Human-in-the-loop points

| Point | Weight and role | What is approved | Rule |
| --- | --- | --- | --- |
| `gate_accept_model` | Confirm (weight 2). Role-bound: Structural engineer for a structural model taken as the basis (H-22); for a services model, the project owner or editor as recipient | The sealed import branch | An accepted consultant model ends the stage. No agent proposes routes over a consultant's model |
| Gate B (in WG-01), through `tail` | Keep, or Confirm when a statutory result is worse. Project owner or editor | The sealed route branch | Failed checks need a recorded acceptance per failure. Authored services are labelled as a proposal for the services engineer |

### WG-08.8 Failure modes and recovery

| Failure | Recovery |
| --- | --- |
| Import fails | Handled inside the import child: partial branch removed, pause card |
| Routes never pass | At the cap the failures go to the Gate B card |
| A route crosses structure | Reported by the checks as a clash; resolved in WG-09, not hidden here |
| Budget, stop, update | `pause_card`; restart from the last approved gate |

### WG-08.9 Changed from the Opus edition

- Changed from the Opus edition (F-104): after an accepted consultant model the stage ends. The Opus graph went on to propose routes over the consultant's model; the two edges out of the acceptance overlapped (undefined routing).
- Changed from the Opus edition (F-078): clearances and sleeve oversize come from packs and office standards (`load_standards`). Removed: the model's choice of clearances and sleeve sizes.
- Changed from the Opus edition (F-067): the model gives typed route parameters, never coordinates (ADR-050).
- Removed from the Opus edition (F-106): sleeve keeping and the critical-opening gate from this graph; they are decided once, in WG-09.
- Changed from the Opus edition (F-068): the route loop has a cap from run controls; the counter is written by the checking step.
- Changed from the Opus edition (F-120): the consultant path reuses the WG-07 import steps instead of a second copy.
- Changed from the Opus edition (F-121): layout-tier electrical and plumbing drawings are a B2b drawing feature (ADR-066), not this graph.
- Changed from the Opus edition (F-114): phase marked: import B3, authoring B5 with its entry condition; a "rejected" edge added after the acceptance card.
- Removed from the Opus edition (F-097): `escalate → end`; `pause_card` with restart.

---
## WG-09 Coordination to LOD 350

> **Phase B4. Not in the first system. Clash check between any two accepted disciplines, issues assigned to their authors, interface elements derived once, one acceptance gate.**

### WG-09.1 Purpose, trigger, tiers, phase

- **Purpose.** Check the accepted disciplines against each other, give every clash a stable identity, assign each to the party that must act, derive the interface elements of LOD 350 (sleeves, openings, embedded items) once at the end, and put the result to one named person.
- **Trigger.** `advance(run_id)` at stage P9, or a person's request after a consultant's re-issue.
- **Phase and tiers.** B4 for checking and assigning. The reroute loop exists only for services authored in the application, from B5. T0 and T1; T3 by grant from B4 at the earliest. An opening in a structural member is on the human-only list at every tier.
- **Entry condition.** At least two disciplines accepted on main.
- **Who decides what.** The core computes clashes, gradients and clear heights. A model only chooses reroute parameters for authored services. Consultants' elements are never moved; their clashes become issues for their authors.
- **The loop.** `clash_run → route_clashes → reroute_params → apply_reroute → clash_run`. It ends when no clash remains, when the cap from run controls is reached, or after one round that does not reduce the count. The card says which.
- **Gates.** `gate_critical_opening` (Confirm, role Structural engineer) and one `gate_accept_coordination`. Stage gate SG-3 (approved layers, after coordination and review) is recorded on the acceptance card.

### WG-09.2 State schema (`CoordinationState` extends `BaseRunState`)

| Field | Type | Update rule | Written by | Stored in |
| --- | --- | --- | --- | --- |
| `disciplines` | accepted disciplines with their authors and whether authored here | set-once | `load_models` | core |
| `clash_set_ref` | clashes by stable identity: element pair and location; status; assignee | replace | `clash_run`, `assign_issues` | core results |
| `iteration` | int (cap from run controls, default 3) | replace | `clash_run` | run row |
| `clash_counts` | list of counts, one per iteration | append | `clash_run` | run row |
| `reroute_params` | typed parameters per authored group: offset side, level band, alternative shaft | replace | `reroute_params` | run row |
| `interfaces_ref` | sleeves, openings and embedded items with their rules and hosts | replace | `derive_interfaces` | core results |
| `critical_openings` | openings in structural members above the pack's size or position limits | replace | `derive_interfaces` | core results |

### WG-09.3 Node table

| Node | Kind | Inputs | Outputs | Tools / calls | Retry | Timeout | Idempotency key | Failure edge |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `load_models` | CORE | main model | disciplines with authors; authored-here flags | `core.model` queries | core | 30 s | pure query | `pause_card` |
| `route_models` | ROUTER | `disciplines` | next node | — | — | — | — | — |
| `notice_models` | SYS | disciplines | notice naming each discipline and its state (absent; present, not accepted); stage result row: not run | `agents.runtime` journal | io | 30 s | `(run_id, node)` | `pause_card` |
| `clash_run` | CORE | branch, tolerances from the pack | clash set by stable identity; `iteration`; count appended | `core.clash` (incremental after the first round) | core | 300 s (to be measured) | `(branch fingerprint, iteration)` | `pause_card` |
| `route_clashes` | ROUTER | clash count, authored groups, `iteration`, `clash_counts` | next node | — | — | — | — | — |
| `reroute_params` | LLM (coordination assistant) | clashes of authored groups with traces; standards | typed parameters; no coordinates; consultants' elements untouched | Pydantic AI structured output; no tools | model | 120 s | recorded model output ID | `pause_card` |
| `apply_reroute` | CORE | parameters | routes changed on the branch | `core.services` routing command | core | 300 s (to be measured) | `(params hash, iteration)` | `pause_card` |
| `assign_issues` | CORE | clash set, authors | issues by stable identity with assignee and due party; BCF export ready | `core.clash`; `core.interop` BCF | core | 120 s | clash identity | `pause_card` |
| `derive_interfaces` | CORE | branch, standards | sleeves, openings, embedded items; critical openings listed | `core.services`, `core.structure` derivation | core | 300 s (to be measured) | `(run_id, node, branch state fingerprint)` | `pause_card` |
| `route_critical` | ROUTER | `critical_openings` | next node | — | — | — | — | — |
| `verify_seal_o` | CHILD (WG-01 `verify` and `seal`, card kind decision) | branch | sealed hash for the openings card | WG-01 tail | via child | via child | `(run_id, node, attempt)` | `pause_card` |
| `gate_critical_opening` | GATE (Confirm; role Structural engineer) | each opening with host member, size, position, the pack limit it exceeds | per opening: allowed, allowed with a condition, or refused; signed over the sealed hash | approvals component | gate | none | card ID; follow-on ID `(approval_id, attempt)` | stays open; card expires after 7 days |
| `record_openings` | CORE | signed decisions | refused openings removed and their clashes reopened as issues; conditions attached | `core.model` command | core | 60 s | client ID | `pause_card` |
| `interface_checks` | CORE | branch | sleeve oversize, spacing, edge distance, cover at embedded items | `core.structure`, `core.rules` checks | core | 120 s | `(run_id, node, branch state fingerprint)` | `pause_card` |
| `verify_seal` | CHILD (WG-01 `verify` and `seal`, card kind decision) | branch | sealed hash for the coordination card | WG-01 tail | via child | via child | `(run_id, node, attempt)` | `pause_card` |
| `gate_accept_coordination` | GATE (Confirm; role named on the card) | clash counts per round and why the loop ended; open issues by assignee; interface elements; failed checks | keep or discard, signed over the sealed hash with the role in the payload | approvals component | gate | none | card ID; follow-on ID `(approval_id, attempt)` | stays open; card expires after 7 days |
| `apply_coordination` | CHILD (WG-01 `apply`) | signed decision, seal | reroutes and interface elements on main; issues published; stage result row | WG-01 apply and record | via child | via child | `(run_id, node, attempt)` | `pause_card` |
| `pause_card` | SYS | error value, budget reached, turn cap, refusal, stop pressed, or an update interrupted the run | branch sealed for inspection only and kept, never offered as a proposal; card with Restart from the last approved gate, Raise the cap (H-17), or Discard | `agents.runtime` policy; `DBOS.cancel_workflow(..., cancel_children=True)` on stop | io | 30 s | `(run_id, "pause", attempt)` | the card is retried by the reconciler |

### WG-09.4 Edge table

| From | To | Type | Condition / label |
| --- | --- | --- | --- |
| start | `load_models` | normal |  |
| `load_models` | `route_models` | normal |  |
| `route_models` | `clash_run` | conditional | `accepted disciplines >= 2` |
| `route_models` | `notice_models` | conditional | `accepted disciplines < 2` |
| `notice_models` | end | normal |  |
| `clash_run` | `route_clashes` | normal |  |
| `route_clashes` | `derive_interfaces` | conditional | `clashes == 0` |
| `route_clashes` | `reroute_params` | conditional | `clashes > 0 and authored groups clash and iteration < loop_cap and improving` |
| `route_clashes` | `assign_issues` | conditional | `clashes > 0 and not (authored groups clash and iteration < loop_cap and improving)` |
| `reroute_params` | `apply_reroute` | normal |  |
| `apply_reroute` | `clash_run` | normal |  |
| `assign_issues` | `derive_interfaces` | normal |  |
| `derive_interfaces` | `route_critical` | normal |  |
| `route_critical` | `verify_seal_o` | conditional | `critical_openings not empty` |
| `route_critical` | `interface_checks` | conditional | `critical_openings empty` |
| `verify_seal_o` | `gate_critical_opening` | normal | this workflow ends when the card is written |
| `gate_critical_opening` | `record_openings` | gate | decisions per opening |
| `record_openings` | `interface_checks` | normal |  |
| `interface_checks` | `verify_seal` | normal |  |
| `verify_seal` | `gate_accept_coordination` | normal | this workflow ends when the card is written |
| `gate_accept_coordination` | `apply_coordination` | gate | keep |
| `gate_accept_coordination` | end | gate | discard; the branch is archived |
| `apply_coordination` | end | normal |  |
| any step | `pause_card` | fail | a step failed after its retries, the budget ceiling was reached, Stop was pressed, or an update interrupted the run |
| `pause_card` | end | normal | run paused; nothing is lost; the branch is sealed and kept |
| `pause_card` | `load_models` | restart | the person restarts; the run re-enters after its last approved gate with `attempt + 1`; recorded steps are not repeated |

**Loop and its cap.** `improving` means the last count is lower than the one before it; on the first round it is true. `loop_cap` comes from run controls (default 3). `iteration` and `clash_counts` are written by `clash_run`. The three conditions out of `route_clashes` cannot overlap: zero clashes; clashes with the reroute test true; clashes with the reroute test false.

### WG-09.5 Mermaid

```mermaid
flowchart TD
    start_(["start"]):::terminal
    load_models["load_models: load the accepted disciplines"]:::core
    route_models{"route_models"}:::router
    notice_models["notice_models: tell the person that coordination needs two accepted disciplines"]
    clash_run["clash_run: clash, gradient and clear-height checks"]:::core
    route_clashes{"route_clashes"}:::router
    reroute_params["reroute_params: choose reroute parameters for authored services"]:::llm
    apply_reroute["apply_reroute: reroute the authored services on the branch"]:::core
    assign_issues["assign_issues: assign every remaining clash"]:::core
    derive_interfaces["derive_interfaces: derive the interface elements once"]:::core
    route_critical{"route_critical"}:::router
    verify_seal_o[["verify_seal_o: verify and seal the branch for the openings card"]]:::child
    gate_critical_opening{{"gate_critical_opening: critical openings card"}}:::gate
    record_openings["record_openings: record the engineer's decisions on the branch"]:::core
    interface_checks["interface_checks: the fixed check table for interfaces"]:::core
    verify_seal[["verify_seal: verify and seal the coordination branch"]]:::child
    gate_accept_coordination{{"gate_accept_coordination: coordination card"}}:::gate
    apply_coordination[["apply_coordination: apply the kept coordination branch"]]:::child
    pause_card["pause_card: pause card to the person who started the run"]:::fail
    any_step(["any step"]):::terminal
    done(["end"]):::terminal

    start_ --> load_models
    load_models --> route_models
    route_models -.->|"two or more accepted"| clash_run
    route_models -.->|"fewer than two"| notice_models
    notice_models --> done
    clash_run --> route_clashes
    route_clashes -.->|"no clash"| derive_interfaces
    route_clashes -.->|"authored, rounds left, improving"| reroute_params
    route_clashes -.->|"otherwise"| assign_issues
    reroute_params --> apply_reroute
    apply_reroute -->|"check again"| clash_run
    assign_issues --> derive_interfaces
    derive_interfaces --> route_critical
    route_critical -.->|"critical openings"| verify_seal_o
    route_critical -.->|"none"| interface_checks
    verify_seal_o -->|"sealed; card written"| gate_critical_opening
    gate_critical_opening -->|"signed: decisions per opening"| record_openings
    record_openings --> interface_checks
    interface_checks --> verify_seal
    verify_seal -->|"sealed; card written"| gate_accept_coordination
    gate_accept_coordination -->|"signed: keep"| apply_coordination
    gate_accept_coordination -->|"signed: discard"| done
    apply_coordination --> done
    any_step -.->|"fail: error, budget, stop or update"| pause_card
    pause_card -->|"paused; branch kept"| done
    pause_card -.->|"restart: after the last approved gate"| load_models

    classDef default fill:#f8f9fa,stroke:#868e96
    classDef terminal fill:#212529,color:#ffffff
    classDef llm fill:#fff4e6,stroke:#e8590c
    classDef core fill:#e7f5ff,stroke:#1971c2
    classDef gate fill:#ffe3e3,stroke:#c92a2a,stroke-width:2px
    classDef router fill:#f1f3f5,stroke:#495057,stroke-dasharray:3 3
    classDef queue fill:#ebfbee,stroke:#2f9e44
    classDef child fill:#f3f0ff,stroke:#7048e8
    classDef fail fill:#fff5f5,stroke:#c92a2a,stroke-dasharray:4 2
```

### WG-09.6 DIAGRAM

```
DIAGRAM: WG-09 coordination to lod 350
Layout: left to right in two rows. Row 1: load_models, route_models, notice_models below, clash_run, route_clashes, with reroute_params and apply_reroute looping back under clash_run, and assign_issues to the right. Row 2: derive_interfaces, route_critical, verify_seal_o, gate_critical_opening, record_openings, interface_checks, verify_seal, gate_accept_coordination, apply_coordination. Bottom rail: pause_card.
NODES
  start ; end                                                 group: Terminals
  load_models (load the accepted disciplines)                  group: Core
  route_models ()                                              group: Routers
  notice_models (tell the person that coordination needs two accepted disciplines) group: System
  clash_run (clash, gradient and clear-height checks)          group: Core
  route_clashes ()                                             group: Routers
  reroute_params (choose reroute parameters for authored services) group: Model
  apply_reroute (reroute the authored services on the branch)  group: Core
  assign_issues (assign every remaining clash)                 group: Core
  derive_interfaces (derive the interface elements once)       group: Core
  route_critical ()                                            group: Routers
  verify_seal_o (verify and seal the branch for the openings card) group: Child workflows
  gate_critical_opening (critical openings card)               group: Gates
  record_openings (record the engineer's decisions on the branch) group: Core
  interface_checks (the fixed check table for interfaces)      group: Core
  verify_seal (verify and seal the coordination branch)        group: Child workflows
  gate_accept_coordination (coordination card)                 group: Gates
  apply_coordination (apply the kept coordination branch)      group: Child workflows
  pause_card (pause card to the person who started the run)    group: Failure rail
EDGES
  start -> load_models
  load_models -> route_models
  route_models -> clash_run : "two or more accepted" (dashed)
  route_models -> notice_models : "fewer than two" (dashed)
  notice_models -> end
  clash_run -> route_clashes
  route_clashes -> derive_interfaces : "no clash" (dashed)
  route_clashes -> reroute_params : "authored, rounds left, improving" (dashed)
  route_clashes -> assign_issues : "otherwise" (dashed)
  reroute_params -> apply_reroute
  apply_reroute -> clash_run : "check again"
  assign_issues -> derive_interfaces
  derive_interfaces -> route_critical
  route_critical -> verify_seal_o : "critical openings" (dashed)
  route_critical -> interface_checks : "none" (dashed)
  verify_seal_o -> gate_critical_opening : "sealed; card written"
  gate_critical_opening -> record_openings : "signed record starts the follow-on workflow: decisions per opening"
  record_openings -> interface_checks
  interface_checks -> verify_seal
  verify_seal -> gate_accept_coordination : "sealed; card written"
  gate_accept_coordination -> apply_coordination : "signed record starts the follow-on workflow: keep"
  gate_accept_coordination -> end : "signed record starts the follow-on workflow: discard"
  apply_coordination -> end
  any step -> pause_card : "error, budget, stop or update" (red)
  pause_card -> end : "paused; branch kept"
  pause_card -> load_models : "restart: after the last approved gate" (dashed, red)
```

### WG-09.7 Human-in-the-loop points

| Point | Weight and role | What is approved | Rule |
| --- | --- | --- | --- |
| `gate_critical_opening` | Confirm (weight 2). Role Structural engineer, checked at signing (ADR-053) | The sealed branch; each critical opening decided separately | Human-only at every tier. A refused opening is removed and its clash reopened as an issue for the services author |
| `gate_accept_coordination` | Confirm (weight 2). Project owner or editor, named on the card | The sealed coordination branch | One gate. The card says why the loop ended: no clash, cap reached, or a round with no improvement. Open issues stay open after the keep; they are not hidden by it |

### WG-09.8 Failure modes and recovery

| Failure | Recovery |
| --- | --- |
| Crash mid-loop | Recovery at the last completed step; `clash_run` is keyed by branch fingerprint and iteration |
| The count does not fall | The loop ends after one flat round; remaining clashes are assigned |
| A consultant re-issues during the run | The run's inputs are marked stale; the person re-bases or carries on to the card |
| Critical openings card never answered | Expires after 7 days; restart from `load_models` |
| Budget, stop, update | `pause_card`; restart from the last approved gate |

### WG-09.9 Changed from the Opus edition

- Changed from the Opus edition (F-106): the loop fits the chosen path: consultants' models are read-only, so a reroute runs only for services authored here; with none, clashes are assigned to their authors. The Opus loop was unreachable on imported models.
- Changed from the Opus edition (F-104): `route_clashes` has three conditions that cannot overlap, and a stop after one round with no improvement. The Opus router's conditions overlapped (undefined routing).
- Changed from the Opus edition (F-068): the loop cap comes from run controls; the card says that one flat round ends the loop.
- Changed from the Opus edition (F-106): clashes carry a stable identity (element pair and location), so a count from one round can be compared with the next.
- Restored from plan 02 (F-149, F-117): stage gate SG-3 with its mode is recorded on the acceptance card, as the blueprint's section 7.2 places it.
- Changed from the Opus edition (F-103): one acceptance gate. Removed: the second coordination gate and the duplicate of the critical-opening gate that WG-08 also drew.
- Changed from the Opus edition (F-103): interface elements are derived once, at the end (`derive_interfaces`). Removed: derivation inside WG-07 and inside the loop.
- Changed from the Opus edition (F-075): both gates are bound to a role, written into the signed payload (ADR-053).
- Changed from the Opus edition (F-076): both cards approve a sealed hash.
- Changed from the Opus edition (F-106): gradient and clear-height checks are part of every re-check; the model chooses reroute parameters for authored services only.
- Changed from the Opus edition (F-114): phase marked: any two accepted disciplines at B4; reroute of authored services at B5.
- Removed from the Opus edition (F-097): `escalate → end`; `pause_card` with restart.

---
## WG-10 Rules and compliance check

> **First system (B0), as a core function. The check is not a workflow and makes no model call. A model explains a failed check only when a person asks, inside a run with a budget.**

### WG-10.1 Purpose, trigger, tiers, phase

- **Purpose.** Evaluate the pinned rule packs against the model and publish results with their traces. This is a function of `core.rules`, called by every stage's checks, by the editor after a change, and before any issue. The graph is drawn so that its order and its human points are visible; only the two gate hand-overs and the explanation are workflow steps.
- **Trigger.** Two ways in: a check call (from a stage, the editor or an issue preflight), or a person asking "why does this fail?" on a result.
- **Phase and tiers.** B0. The check has no tier: it writes results, never the model. The explanation is T0. A fix proposal is a single-task run of WG-01 at T1.
- **Who decides what.** The core computes every result. The order of precedence between two conflicting rules is decided by a person once per conflict and recorded. A statutory override is a heavy approval by a named role. A model never produces a rule result, a value or a clause (ADR-055).
- **Results.** `pass`, `fail`, `pass_with_conditions` (the conditions are listed and travel with the result), `not_checked` (with the reason), each with severity: statutory, professional or advisory.
- **Core fixes.** A fix the core can compute itself (ADR-062) is offered to the person as their own previewed command. It is not an agent run and is not in this graph.

### WG-10.2 State schema (`RulesCheckState` (a function's inputs and results, not a workflow state))

| Field | Type | Update rule | Written by | Stored in |
| --- | --- | --- | --- | --- |
| `scope` | element set or whole model, with the model revision | set-once | caller | call arguments |
| `context` | `check` or `issue`; the calling run, if any | set-once | caller | call arguments |
| `pins` | pack IDs, versions, hashes, signatures; status `verified`, `invalid` or `unavailable` | replace | `load_pins` | project row |
| `chain` | national, state, authority and scheme packs in order, with the regulatory family | replace | `resolve_chain` | core |
| `results_ref` | results with traces: clause, inputs, working, tolerance and rounding used | replace | `evaluate`, `severity` | core results |
| `conflicts` | pairs of rules that give different limits for the same quantity with no recorded order | replace | `collect_resolve` | core results |
| `fix_depth` | int; 0 on a person's first request | set-once | caller | run row |

### WG-10.3 Node table

| Node | Kind | Inputs | Outputs | Tools / calls | Retry | Timeout | Idempotency key | Failure edge |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `load_pins` | CORE | project row | pins with status | `core.rules`; `data.rule_sheets` signature check | core | 30 s | pure query | `pause_card` |
| `route_pins` | ROUTER | `pins.status` | next node | — | — | — | — | — |
| `rules_invalid` | CORE | pins | every result `not_checked: pack invalid`; exports held | `core.rules` | core | 60 s | model revision | `pause_card` |
| `rules_unavailable` | CORE | pins | every result `not_checked: pack unavailable`; the last results kept and marked stale | `core.rules` | core | 60 s | model revision | `pause_card` |
| `resolve_chain` | CORE | pins, authority, regulatory family | ordered chain | `core.rules` | core | 60 s | pure query | `pause_card` |
| `collect_resolve` | CORE | chain, scope | applicable rules; conflicts with no recorded order | `core.rules` | core | 60 s | pure query | `pause_card` |
| `evaluate` | CORE | rules, model at the revision | results with traces; tolerance per rule unit; rounding per rule; dependent rules settled in at most 20 rounds | `core.rules` | core | 300 s (to be measured) | `(model revision, pack hashes)` | `pause_card` |
| `severity` | CORE | results | statutory, professional or advisory; `pass_with_conditions` with its conditions | `core.rules` | core | 60 s | pure query | `pause_card` |
| `publish_results` | CORE | results | results stored against the model revision; the checks panel updated | `core.rules` | core | 60 s | `(model revision, pack hashes)` | `pause_card` |
| `route_followup` | ROUTER | `conflicts`, `context`, open statutory failures | next node | — | — | — | — | — |
| `gate_conflict` | GATE (Confirm; project owner) | the two clauses side by side, the two limits, what each choice does to this project | the order of precedence for this pair, signed | approvals component | gate | none | card ID per conflict | stays open; card expires after 7 days |
| `record_order` | CORE | signed decision | precedence row for the pair, with the signer | `core.rules` | core | 60 s | approval ID | `pause_card` |
| `block_output` | CORE | open statutory failures | the issue is held; the failing rules listed with traces | `core.rules`; `core.authority` | core | 60 s | model revision | `pause_card` |
| `gate_override` | GATE (heavy approval; statutory override; role by set kind) | each open statutory failure with clause, working and consequence; a typed reason is required | override per failure with reason, signed with a passkey assertion over the results hash; or no override | approvals component | gate | none | card ID | stays open; card expires after 7 days |
| `resume_caller` | CORE | signed decision | override rows on the results, or the hold kept; the calling workflow's next segment started | `core.rules`; `agents.runtime` reconciler | core | 60 s | approval ID | `pause_card` |
| `explain` | LLM (rules explainer) | the result's trace: clause text, inputs, working | explanation marked not verified; every number quoted from the trace | Pydantic AI structured output; read-only tools | model | 120 s | recorded model output ID | `pause_card` |
| `route_fix` | ROUTER | fix requested, `fix_depth` | next node | — | — | — | — | — |
| `propose_fix` | CHILD (WG-01 single-task run) | the failed result; the person's request; `fix_depth + 1` | a single-task run that ends at its own Gate B | WG-01 `start_run` | via child | via child | `(run_id, node, attempt)` | `pause_card` |

### WG-10.4 Edge table

| From | To | Type | Condition / label |
| --- | --- | --- | --- |
| start | `load_pins` | conditional | a check call |
| start | `explain` | conditional | a person asks why a result fails, inside a run with a budget |
| `load_pins` | `route_pins` | normal |  |
| `route_pins` | `resolve_chain` | conditional | `pins.status == verified` |
| `route_pins` | `rules_invalid` | conditional | `pins.status == invalid` |
| `route_pins` | `rules_unavailable` | conditional | `pins.status == unavailable` |
| `rules_invalid` | end | normal |  |
| `rules_unavailable` | end | normal |  |
| `resolve_chain` | `collect_resolve` | normal |  |
| `collect_resolve` | `evaluate` | normal |  |
| `evaluate` | `severity` | normal |  |
| `severity` | `publish_results` | normal |  |
| `publish_results` | `route_followup` | normal |  |
| `route_followup` | `gate_conflict` | conditional | `conflicts not empty` |
| `route_followup` | `block_output` | conditional | `conflicts empty and context == issue and statutory failures open` |
| `route_followup` | end | conditional | `conflicts empty and not (context == issue and statutory failures open)` |
| `gate_conflict` | `record_order` | gate | order chosen |
| `record_order` | `evaluate` | normal | evaluated again with the recorded order |
| `block_output` | `gate_override` | normal | the calling workflow ends when the card is written |
| `gate_override` | `resume_caller` | gate | override or no override |
| `resume_caller` | end | normal |  |
| `explain` | `route_fix` | normal |  |
| `route_fix` | `propose_fix` | conditional | `fix requested and fix_depth < 1` |
| `route_fix` | end | conditional | `not fix requested or fix_depth >= 1` |
| `propose_fix` | end | normal | the single-task run carries on in WG-01 |

**Loops and their caps.** `record_order → evaluate` runs once per conflict pair; a recorded pair cannot be reported again, so the loop is bounded by the number of pairs. `fix_depth < 1` stops a fix proposal from asking for a fix of its own failure. Inside `evaluate`, dependent rules settle in at most 20 rounds; a rule that has not settled is published `not_checked: did not settle`.

**No failure rail.** This is a function. An error inside it returns an error value to its caller, whose own `pause_card` handles it. `explain` and `propose_fix` run inside a WG-01 run and use that run's rail.

### WG-10.5 Mermaid

```mermaid
flowchart TD
    start_(["start"]):::terminal
    load_pins["load_pins: load and verify the project's pack pins"]:::core
    route_pins{"route_pins"}:::router
    rules_invalid["rules_invalid: publish: packs invalid"]:::core
    rules_unavailable["rules_unavailable: publish: packs unavailable"]:::core
    resolve_chain["resolve_chain: resolve the pack chain for this authority and family"]:::core
    collect_resolve["collect_resolve: collect the rules that apply and resolve overlaps"]:::core
    evaluate["evaluate: evaluate the rules"]:::core
    severity["severity: attach severity and conditions"]:::core
    publish_results["publish_results: publish the results"]:::core
    route_followup{"route_followup"}:::router
    gate_conflict{{"gate_conflict: rule conflict card"}}:::gate
    record_order["record_order: record the chosen order for this project"]:::core
    block_output["block_output: hold the issue"]:::core
    gate_override{{"gate_override: override card"}}:::gate
    resume_caller["resume_caller: return the decision to the caller"]:::core
    explain["explain: explain one failed result in plain words"]:::llm
    route_fix{"route_fix"}:::router
    propose_fix[["propose_fix: propose one fix on a branch"]]:::child
    done(["end"]):::terminal

    start_ -.->|"check call"| load_pins
    start_ -.->|"person asks why"| explain
    load_pins --> route_pins
    route_pins -.->|"verified"| resolve_chain
    route_pins -.->|"invalid"| rules_invalid
    route_pins -.->|"unavailable"| rules_unavailable
    rules_invalid --> done
    rules_unavailable --> done
    resolve_chain --> collect_resolve
    collect_resolve --> evaluate
    evaluate --> severity
    severity --> publish_results
    publish_results --> route_followup
    route_followup -.->|"conflicts"| gate_conflict
    route_followup -.->|"issue held"| block_output
    route_followup -.->|"otherwise"| done
    gate_conflict -->|"signed: order chosen"| record_order
    record_order -->|"evaluate again"| evaluate
    block_output -->|"card written"| gate_override
    gate_override -->|"signed: override or no override"| resume_caller
    resume_caller --> done
    explain --> route_fix
    route_fix -.->|"fix requested, depth 0"| propose_fix
    route_fix -.->|"otherwise"| done
    propose_fix -->|"run started"| done

    classDef default fill:#f8f9fa,stroke:#868e96
    classDef terminal fill:#212529,color:#ffffff
    classDef llm fill:#fff4e6,stroke:#e8590c
    classDef core fill:#e7f5ff,stroke:#1971c2
    classDef gate fill:#ffe3e3,stroke:#c92a2a,stroke-width:2px
    classDef router fill:#f1f3f5,stroke:#495057,stroke-dasharray:3 3
    classDef queue fill:#ebfbee,stroke:#2f9e44
    classDef child fill:#f3f0ff,stroke:#7048e8
    classDef fail fill:#fff5f5,stroke:#c92a2a,stroke-dasharray:4 2
```

### WG-10.6 DIAGRAM

```
DIAGRAM: WG-10 rules and compliance check
Layout: top row left to right: load_pins, route_pins, resolve_chain, collect_resolve, evaluate, severity, publish_results, route_followup. Below route_pins: rules_invalid, rules_unavailable. Below route_followup: gate_conflict and record_order looping back to evaluate; block_output, gate_override, resume_caller. Separate short row: explain, route_fix, propose_fix.
NODES
  start ; end                                                 group: Terminals
  load_pins (load and verify the project's pack pins)          group: Core
  route_pins ()                                                group: Routers
  rules_invalid (publish, packs invalid)                       group: Core
  rules_unavailable (publish, packs unavailable)               group: Core
  resolve_chain (resolve the pack chain for this authority and family) group: Core
  collect_resolve (collect the rules that apply and resolve overlaps) group: Core
  evaluate (evaluate the rules)                                group: Core
  severity (attach severity and conditions)                    group: Core
  publish_results (publish the results)                        group: Core
  route_followup ()                                            group: Routers
  gate_conflict (rule conflict card)                           group: Gates
  record_order (record the chosen order for this project)      group: Core
  block_output (hold the issue)                                group: Core
  gate_override (override card)                                group: Gates
  resume_caller (return the decision to the caller)            group: Core
  explain (explain one failed result in plain words)           group: Model
  route_fix ()                                                 group: Routers
  propose_fix (propose one fix on a branch)                    group: Child workflows
EDGES
  start -> load_pins : "check call" (dashed)
  start -> explain : "person asks why" (dashed)
  load_pins -> route_pins
  route_pins -> resolve_chain : "verified" (dashed)
  route_pins -> rules_invalid : "invalid" (dashed)
  route_pins -> rules_unavailable : "unavailable" (dashed)
  rules_invalid -> end
  rules_unavailable -> end
  resolve_chain -> collect_resolve
  collect_resolve -> evaluate
  evaluate -> severity
  severity -> publish_results
  publish_results -> route_followup
  route_followup -> gate_conflict : "conflicts" (dashed)
  route_followup -> block_output : "issue held" (dashed)
  route_followup -> end : "otherwise" (dashed)
  gate_conflict -> record_order : "signed record starts the follow-on workflow: order chosen"
  record_order -> evaluate : "evaluate again"
  block_output -> gate_override : "card written"
  gate_override -> resume_caller : "signed record starts the follow-on workflow: override or no override"
  resume_caller -> end
  explain -> route_fix
  route_fix -> propose_fix : "fix requested, depth 0" (dashed)
  route_fix -> end : "otherwise" (dashed)
  propose_fix -> end : "run started"
```

### WG-10.7 Human-in-the-loop points

| Point | Weight and role | What is approved | Rule |
| --- | --- | --- | --- |
| `gate_conflict` | Confirm (weight 2). Project owner | The order of precedence for one pair of rules, for this project | Asked once per pair. The record names the signer and both clauses |
| `gate_override` (H-list: statutory override) | Heavy approval with a passkey assertion over the results hash. Role by set kind: the Licensed technical person for a statutory set; the project owner otherwise (ADR-053) | Each open statutory failure, one by one, with a typed reason | No bulk override. The override travels with the result into the issue record and onto the sheet |
| Gate B of the fix run (in WG-01) | Keep or Confirm | The sealed fix branch | An ordinary single-task proposal |

### WG-10.8 Failure modes and recovery

| Failure | Recovery |
| --- | --- |
| Pack signature invalid | `rules_invalid`: every result `not_checked`, exports held. The same behaviour as a revoked pack in WG-16 |
| Pack store unreachable | `rules_unavailable`: last results kept and marked stale |
| A rule does not settle in 20 rounds | Published `not_checked: did not settle`, with the rules involved |
| Explanation quotes a number not in the trace | Dropped by the caller's numbers check; the trace is shown instead |
| Override card never answered | Expires after 7 days; the issue stays held |

### WG-10.9 Changed from the Opus edition

- Changed from the Opus edition (F-096): the check is a core function with no model call. Removed: the model node on every check; a model explains only when a person asks, inside a run with a budget.
- Changed from the Opus edition (F-114): `route_followup` has three conditions that cannot overlap. In the Opus graph a result with both a conflict and an open statutory failure matched two edges (undefined routing).
- Changed from the Opus edition (F-109): `route_pins` separates unavailable from invalid: an outage of the pack store is not treated like a forged pack.
- Changed from the Opus edition (F-135): `pass_with_conditions` is a result state; conditions travel with the result.
- Changed from the Opus edition (F-114): tolerance per rule unit and rounding per rule are part of the trace; dependent rules settle in at most 20 rounds or are published as not settled.
- Changed from the Opus edition (F-075): the statutory override is a heavy approval bound to a role by set kind, signed over the results hash (ADR-052, ADR-053).
- Changed from the Opus edition (F-116): the pack chain is resolved by authority and regulatory family (ADR-054).
- Changed from the Opus edition (F-114): `fix_depth` caps the fix proposal at one level; it is set by the caller, not by a model.
- Changed from the Opus edition (F-151): fixes the core can compute are the person's own previewed command (ADR-062), not an agent run.
- Removed from the Opus edition (F-097): `escalate → end` and "page operator"; errors return to the caller's failure rail.

---
## WG-11 Drawings and documents, and the one issue pattern

> **Phase B2. Not in the first system. Two paths: draft a sheet set, and issue a revision. The issue path is the only issue pattern in this document; WG-12, WG-13 and WG-14 call it.**

### WG-11.1 Purpose, trigger, tiers, phase

- **Purpose.** (1) **Draft**: build a sheet set from the model by one core batch command, check it, and put it to a person on the sheet review screen. (2) **Issue**: take an approved set through preflight, draft export, export check, seal, the Issue approval, final export and archive. A revision becomes "issued" only at `archive`.
- **Trigger.** `advance(run_id)` at stage P10 for a draft; a person's Issue request for an issue; a call from WG-12, WG-13 or WG-14.
- **Phase and tiers.** B2: the sanction set at B2a, working drawings at B2b. T0 and T1 for drafts. Issue is on the human-only list.
- **Who decides what.** For a statutory set the sheet list comes from the rule pack (`pack_sheet_list`). For any other set a model proposes a sheet plan from the office template. The core builds, numbers and checks sheets. The declaration text and the signatory role come from the set kind (ADR-058).
- **Order of an issue.** Checks, then seal, then signature, then final export. Stamps and signatures are placed at the final export and checked there. Nothing is issued before the checks run (F-076).
- **Gate.** One: `gate_issue`. Drafts end at the WG-01 tail.

### WG-11.2 State schema (`DocumentsState` extends `BaseRunState`)

| Field | Type | Update rule | Written by | Stored in |
| --- | --- | --- | --- | --- |
| `request` | `draft` or `issue` | set-once | input | run row |
| `set_kind` | `statutory`, `working`, `tender`, `report` or `bbs_draft` | set-once | input | run row |
| `register_ref` | sheet register including consultants' referenced sheets; transmittal list | replace | `load_register` | core |
| `sheet_list` | typed list: sheet kind, scale, views, source of each | replace | `pack_sheet_list`, `sheet_plan` | run row |
| `sheet_fix_attempts` | int (cap from run controls, default 2) | replace | `sheet_checks` | run row |
| `preflight_ref` | open statutory results, overrides, stale views, missing signatory, assurance marks | replace | `preflight` | core results |
| `export_attempts`, `final_attempts` | int (cap 2 each) | replace | `export_check`, `final_export` | run row |
| `revision_hash` | hash of the sealed revision: sheets, model revision, check results, declaration text | set-once per revision | `seal_revision` | core |

### WG-11.3 Node table

| Node | Kind | Inputs | Outputs | Tools / calls | Retry | Timeout | Idempotency key | Failure edge |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `route_request` | ROUTER | `request` | next node | — | — | — | — | — |
| `load_register` | CORE | project | register with consultants' referenced sheets; what is already issued | `core.drawings` queries | core | 30 s | pure query | `pause_card` |
| `route_set` | ROUTER | `set_kind` | next node | — | — | — | — | — |
| `pack_sheet_list` | CORE | authority, route, pack | typed sheet list with the scales and the forms the authority asks for | `core.rules` lookup | core | 60 s | pure query | `pause_card` |
| `sheet_plan` | LLM (documents assistant) | set kind, model summary, office template, register | typed sheet list; no geometry | Pydantic AI structured output; no tools | model | 120 s | recorded model output ID | `pause_card` |
| `build_sheets` | CORE | sheet list, earlier fix parameters | views, sheets, schedules, title blocks, numbering on the branch | `core.drawings` batch command (internal threads) | core | 300 s (to be measured) | client ID | `pause_card` |
| `sheet_checks` | CORE | branch | missing views, clipped views, overlapping tags, unreferenced details, orphan elements with the element named; `sheet_fix_attempts` | `core.drawings` checks | core | 120 s | `(run_id, node, branch state fingerprint)` | `pause_card` |
| `route_check` | ROUTER | check results, `sheet_fix_attempts` | next node | — | — | — | — | — |
| `fix_sheets` | LLM (documents assistant) | failures with traces | typed parameters: view split, tag side, scale step on non-statutory sheets only; no coordinates | Pydantic AI structured output; no tools | model | 120 s | recorded model output ID | `pause_card` |
| `tail` | CHILD (WG-01 tail: `verify`, `seal`, Gate B, `apply`, `record`) | branch; card kind proposal; the card opens the sheet review screen | sealed proposal; Gate B card; after a Keep the sheets on main and the stage result row | WG-01 | via child | via child | `(run_id, node, attempt)` | `pause_card` |
| `preflight` | CORE | set, model revision, results | open statutory results, overrides, stale views, signatory class, assurance marks; issuable or blocked with reasons | `core.drawings`, `core.rules` (WG-10 with context issue), `core.authority` | core | 300 s (to be measured) | `(run_id, node, branch state fingerprint)` | `pause_card` |
| `route_preflight` | ROUTER | `preflight_ref` | next node | — | — | — | — | — |
| `refuse_issue` | SYS | blocking reasons | notice listing each reason and where to fix it | `agents.runtime` journal | io | 30 s | `(run_id, node)` | `pause_card` |
| `draft_export` | CORE | set | files marked draft, not for issue | `core.drawings` export | core | 300 s (to be measured) | `(set hash, export_attempts)` | `pause_card` |
| `export_check` | CORE | files | page count, sheet numbers, scale bars, fonts, layers against the set; `export_attempts` | `core.drawings` export check | core | 120 s | `(run_id, node, branch state fingerprint)` | `pause_card` |
| `route_export` | ROUTER | export check, `export_attempts` | next node | — | — | — | — | — |
| `seal_revision` | CORE | set, model revision, check results, declaration text | `revision_hash`; Issue card rendered from the sealed object | `core.authority` seal (ADR-036) | core | 60 s | content hash | `pause_card` |
| `gate_issue` | GATE (Issue; heavy approval; desktop only; role by set kind) | recipient, purpose, sheets, open items, overrides, the declaration for this set kind | Issue, signed with a passkey assertion over `revision_hash`, with role and declaration in the payload; or Cancel | approvals component | gate | none | card ID; follow-on ID `(approval_id, attempt)` | stays open; card expires after 7 days |
| `final_export` | CORE | sealed revision, signed record | final files with revision, date, signatory and stamp; compared with the draft export; `final_attempts` | `core.drawings` export; `core.authority` verifies the record first | core | 300 s (to be measured) | `(revision_hash, final_attempts)` | `pause_card` |
| `route_final` | ROUTER | comparison, `final_attempts` | next node | — | — | — | — | — |
| `archive` | CORE | final files, signed record | immutable copy; issue register row; transmittal; the revision marked issued | `server.files`; `server.audit`; `core.drawings` register | core | 60 s | `revision_hash` | `pause_card` |
| `pause_card` | SYS | error value, budget reached, turn cap, refusal, stop pressed, or an update interrupted the run | branch sealed for inspection only and kept, never offered as a proposal; card with Restart from the last approved gate, Raise the cap (H-17), or Discard | `agents.runtime` policy; `DBOS.cancel_workflow(..., cancel_children=True)` on stop | io | 30 s | `(run_id, "pause", attempt)` | the card is retried by the reconciler |

### WG-11.4 Edge table

| From | To | Type | Condition / label |
| --- | --- | --- | --- |
| start | `route_request` | normal |  |
| `route_request` | `load_register` | conditional | `request == draft` |
| `route_request` | `preflight` | conditional | `request == issue` |
| `load_register` | `route_set` | normal |  |
| `route_set` | `pack_sheet_list` | conditional | `set_kind == statutory` |
| `route_set` | `sheet_plan` | conditional | `set_kind != statutory` |
| `pack_sheet_list` | `build_sheets` | normal |  |
| `sheet_plan` | `build_sheets` | normal |  |
| `build_sheets` | `sheet_checks` | normal |  |
| `sheet_checks` | `route_check` | normal |  |
| `route_check` | `fix_sheets` | conditional | `fixable failures and sheet_fix_attempts < fix_cap` |
| `route_check` | `tail` | conditional | `no fixable failures or sheet_fix_attempts >= fix_cap` |
| `fix_sheets` | `build_sheets` | normal |  |
| `tail` | end | normal | this workflow ends when the tail has written the Gate B card |
| `preflight` | `route_preflight` | normal |  |
| `route_preflight` | `draft_export` | conditional | `issuable` |
| `route_preflight` | `refuse_issue` | conditional | `blocked` |
| `refuse_issue` | end | normal |  |
| `draft_export` | `export_check` | normal |  |
| `export_check` | `route_export` | normal |  |
| `route_export` | `seal_revision` | conditional | `export ok` |
| `route_export` | `draft_export` | conditional | `export failed and export_attempts < 2` |
| `route_export` | `pause_card` | conditional | `export failed and export_attempts >= 2` |
| `seal_revision` | `gate_issue` | normal | this workflow ends when the Issue card is written |
| `gate_issue` | `final_export` | gate | Issue |
| `gate_issue` | end | gate | Cancel; the sealed revision is kept as a draft |
| `final_export` | `route_final` | normal |  |
| `route_final` | `archive` | conditional | `final files match the sealed revision` |
| `route_final` | `final_export` | conditional | `mismatch and final_attempts < 2` |
| `route_final` | `pause_card` | conditional | `mismatch and final_attempts >= 2` |
| `archive` | end | normal | the revision is issued; a caller's next segment is started by the result row |
| any step | `pause_card` | fail | a step failed after its retries, the budget ceiling was reached, Stop was pressed, or an update interrupted the run |
| `pause_card` | end | normal | run paused; nothing is lost; the branch is sealed and kept |
| `pause_card` | `route_request` | restart | the person restarts; the run re-enters after its last approved gate with `attempt + 1`; recorded steps are not repeated |

**Loops and their caps.** Sheet fixes: `fix_cap` from run controls (default 2), counter written by `sheet_checks`. Draft export: 2 attempts, counter written by `export_check`. Final export: 2 attempts, counter written by `final_export`. A self-edge on `final_export` is drawn through `route_final`.

**Orphans.** An element that belongs on a sheet and is on none is not a fixable failure. It goes to the person on the review screen, with the element named.

### WG-11.5 Mermaid

```mermaid
flowchart TD
    start_(["start"]):::terminal
    route_request{"route_request"}:::router
    load_register["load_register: load the sheet register and transmittal"]:::core
    route_set{"route_set"}:::router
    pack_sheet_list["pack_sheet_list: sheet list of a statutory set from the pack"]:::core
    sheet_plan["sheet_plan: propose a sheet plan from the office template"]:::llm
    build_sheets["build_sheets: build the sheets by one batch command"]:::core
    sheet_checks["sheet_checks: the fixed check table for sheets"]:::core
    route_check{"route_check"}:::router
    fix_sheets["fix_sheets: choose fix parameters for fixable failures"]:::llm
    tail[["tail: hand the sheet branch to the shared tail"]]:::child
    preflight["preflight: preflight for an issue"]:::core
    route_preflight{"route_preflight"}:::router
    refuse_issue["refuse_issue: refuse the issue and say why"]
    draft_export["draft_export: draft export, watermarked"]:::core
    export_check["export_check: check the exported files"]:::core
    route_export{"route_export"}:::router
    seal_revision["seal_revision: seal the revision"]:::core
    gate_issue{{"gate_issue: Issue dialog"}}:::gate
    final_export["final_export: final export with stamps, checked"]:::core
    route_final{"route_final"}:::router
    archive["archive: archive and register the issue"]:::core
    pause_card["pause_card: pause card to the person who started the run"]:::fail
    any_step(["any step"]):::terminal
    done(["end"]):::terminal

    start_ --> route_request
    route_request -.->|"draft"| load_register
    route_request -.->|"issue"| preflight
    load_register --> route_set
    route_set -.->|"statutory set"| pack_sheet_list
    route_set -.->|"any other set"| sheet_plan
    pack_sheet_list --> build_sheets
    sheet_plan --> build_sheets
    build_sheets --> sheet_checks
    sheet_checks --> route_check
    route_check -.->|"fixable, attempts left"| fix_sheets
    route_check -.->|"otherwise"| tail
    fix_sheets -->|"build again"| build_sheets
    tail -->|"Gate B card written"| done
    preflight --> route_preflight
    route_preflight -.->|"issuable"| draft_export
    route_preflight -.->|"blocked"| refuse_issue
    refuse_issue --> done
    draft_export --> export_check
    export_check --> route_export
    route_export -.->|"export ok"| seal_revision
    route_export -.->|"failed, attempt left"| draft_export
    route_export -.->|"failed twice"| pause_card
    seal_revision -->|"sealed; card written"| gate_issue
    gate_issue -->|"signed: Issue"| final_export
    gate_issue -->|"signed: Cancel"| done
    final_export --> route_final
    route_final -.->|"matches"| archive
    route_final -.->|"mismatch, attempt left"| final_export
    route_final -.->|"mismatch twice"| pause_card
    archive -->|"issued"| done
    any_step -.->|"fail: error, budget, stop or update"| pause_card
    pause_card -->|"paused; branch kept"| done
    pause_card -.->|"restart: after the last approved gate"| route_request

    classDef default fill:#f8f9fa,stroke:#868e96
    classDef terminal fill:#212529,color:#ffffff
    classDef llm fill:#fff4e6,stroke:#e8590c
    classDef core fill:#e7f5ff,stroke:#1971c2
    classDef gate fill:#ffe3e3,stroke:#c92a2a,stroke-width:2px
    classDef router fill:#f1f3f5,stroke:#495057,stroke-dasharray:3 3
    classDef queue fill:#ebfbee,stroke:#2f9e44
    classDef child fill:#f3f0ff,stroke:#7048e8
    classDef fail fill:#fff5f5,stroke:#c92a2a,stroke-dasharray:4 2
```

### WG-11.6 DIAGRAM

```
DIAGRAM: WG-11 drawings and documents, and the one issue pattern
Layout: two rows from route_request. Row 1 (draft): load_register, route_set, pack_sheet_list above and sheet_plan below, build_sheets, sheet_checks, route_check, fix_sheets looping back under build_sheets, tail. Row 2 (issue): preflight, route_preflight, refuse_issue below, draft_export, export_check, route_export, seal_revision, gate_issue, final_export, route_final, archive. Bottom rail: pause_card.
NODES
  start ; end                                                 group: Terminals
  route_request ()                                             group: Routers
  load_register (load the sheet register and transmittal)      group: Core
  route_set ()                                                 group: Routers
  pack_sheet_list (sheet list of a statutory set from the pack) group: Core
  sheet_plan (propose a sheet plan from the office template)   group: Model
  build_sheets (build the sheets by one batch command)         group: Core
  sheet_checks (the fixed check table for sheets)              group: Core
  route_check ()                                               group: Routers
  fix_sheets (choose fix parameters for fixable failures)      group: Model
  tail (hand the sheet branch to the shared tail)              group: Child workflows
  preflight (preflight for an issue)                           group: Core
  route_preflight ()                                           group: Routers
  refuse_issue (refuse the issue and say why)                  group: System
  draft_export (draft export, watermarked)                     group: Core
  export_check (check the exported files)                      group: Core
  route_export ()                                              group: Routers
  seal_revision (seal the revision)                            group: Core
  gate_issue (Issue dialog)                                    group: Gates
  final_export (final export with stamps, checked)             group: Core
  route_final ()                                               group: Routers
  archive (archive and register the issue)                     group: Core
  pause_card (pause card to the person who started the run)    group: Failure rail
EDGES
  start -> route_request
  route_request -> load_register : "draft" (dashed)
  route_request -> preflight : "issue" (dashed)
  load_register -> route_set
  route_set -> pack_sheet_list : "statutory set" (dashed)
  route_set -> sheet_plan : "any other set" (dashed)
  pack_sheet_list -> build_sheets
  sheet_plan -> build_sheets
  build_sheets -> sheet_checks
  sheet_checks -> route_check
  route_check -> fix_sheets : "fixable, attempts left" (dashed)
  route_check -> tail : "otherwise" (dashed)
  fix_sheets -> build_sheets : "build again"
  tail -> end : "Gate B card written"
  preflight -> route_preflight
  route_preflight -> draft_export : "issuable" (dashed)
  route_preflight -> refuse_issue : "blocked" (dashed)
  refuse_issue -> end
  draft_export -> export_check
  export_check -> route_export
  route_export -> seal_revision : "export ok" (dashed)
  route_export -> draft_export : "failed, attempt left" (dashed)
  route_export -> pause_card : "failed twice" (dashed)
  seal_revision -> gate_issue : "sealed; card written"
  gate_issue -> final_export : "signed record starts the follow-on workflow: Issue"
  gate_issue -> end : "signed record starts the follow-on workflow: Cancel"
  final_export -> route_final
  route_final -> archive : "matches" (dashed)
  route_final -> final_export : "mismatch, attempt left" (dashed)
  route_final -> pause_card : "mismatch twice" (dashed)
  archive -> end : "issued"
  any step -> pause_card : "error, budget, stop or update" (red)
  pause_card -> end : "paused; branch kept"
  pause_card -> route_request : "restart: after the last approved gate" (dashed, red)
```

### WG-11.7 Human-in-the-loop points

| Point | Weight and role | What is approved | Rule |
| --- | --- | --- | --- |
| Gate B (in WG-01), through `tail` | Keep. Project owner or editor | The sealed sheet branch | The card opens the sheet review screen: sheets side by side with the checks, failed checks first. A person reviews sheets, not a list of commands |
| `gate_issue` (H-list: issue) | Issue (weight 3): heavy approval with a passkey assertion over `revision_hash`. Desktop only. Role by set kind: Licensed technical person for a statutory set; a member with the export permission for working and tender sets; a named engineer for a BBS draft (ADR-053) | The sealed revision and its declaration | The dialog names the recipient and the purpose, lists open items and overrides, and shows the declaration for the set kind (ADR-058). The passkey proves presence, not understanding. No agent and no tier can press it |

### WG-11.8 Failure modes and recovery

| Failure | Recovery |
| --- | --- |
| Crash mid-export | Recovery at the last completed step; exports are keyed by set hash and attempt |
| Sheet failures remain at the cap | They go to the review screen; the person fixes, accepts with a recorded reason, or discards |
| Preflight blocked | `refuse_issue` lists each reason. A statutory failure can go to the WG-10 override card; the issue resumes at `preflight` |
| Draft or final export fails twice | `pause_card`; nothing is marked issued |
| Final files differ from the sealed revision | Exported again once; then `pause_card`. The signed record is kept and is not consumed until `archive` |
| The Issue card is not answered | Expires after 7 days; the sealed revision stays a draft |

### WG-11.9 Changed from the Opus edition

- Changed from the Opus edition (F-105): the order of an issue is checks, draft export and its check, seal, signature, final export, archive. In the Opus graph the approval was not bound to checked, sealed content.
- Changed from the Opus edition (F-111): stamps are checked on the final export only; an export failure has a retry edge and then a pause; a fix never changes the scale of a statutory sheet.
- Changed from the Opus edition (F-103): one issue pattern, here. Removed: the separate issue gates of WG-12, WG-13 and WG-14, which now call this path as a child.
- Changed from the Opus edition (F-144): the Issue dialog names recipient, purpose, open items and the declaration; desktop only (ADR-058).
- Changed from the Opus edition (F-075): the Issue approval is bound to a role by set kind and to the sealed revision hash, with a passkey assertion (ADR-052, ADR-053).
- Changed from the Opus edition (F-143): drafts end at a sheet review screen, not at a list of commands.
- Changed from the Opus edition (F-069): one core batch command builds the set. Removed: `enqueue_sheets` and the per-sheet child workflows.
- Changed from the Opus edition (F-104): `route_check`, `route_export` and `route_final` have conditions that cannot overlap, and every loop has a cap. The Opus fix loop had no cap.
- Changed from the Opus edition (F-078): the sheet list and the scales of a statutory set come from the pack.
- Changed from the Opus edition (F-111): orphan elements go to a person with the element named, not to a model that cannot restore them.
- Changed from the Opus edition (F-145): the register carries consultants' referenced sheets.
- Changed from the Opus edition (F-146): an ordinary issue has a preflight; the issue register and the transmittal are written at `archive`.
- Removed from the Opus edition (F-097): `escalate → end`; `pause_card` with restart.

---
## WG-12 Quantities and cost

> **First system (B0), as a core function. The take-off is not a workflow and makes no model call. It has no gate of its own: a cost report is issued through WG-11.**

### WG-12.1 Purpose, trigger, tiers, phase

- **Purpose.** Take quantities off the model, turn them into bill items, price them and publish a cost plan. All of it is computed by `core.quantities` and `core.cost`. A model explains a figure only when a person asks, and every number in its text is checked against the core's figures.
- **Trigger.** Four ways in: a take-off call (from a stage or the editor), a comparison of two revisions, a person asking about a figure, or a request to issue a report.
- **Phase and tiers.** B0 for the take-off and area-rate estimate. Bill items with rate build-up from B2. The tender BOQ is ADR-065. No tier: nothing here writes the model.
- **Who decides what.** Measurement rules, wastage and steel allowances come from the measurement pack. Rates come from the office's rate book, with their date and source. An item with no rate is listed as unpriced; it is never given a guessed rate.
- **Declared and derived.** Each item says whether its quantity is measured from an element (derived) or typed by a person (declared). Formwork is derived from element faces. Steel is an allowance in kilograms per cubic metre from the pack until a bar bending schedule exists; BBS totals are never shown before one does (F-142).
- **Gate.** None of its own. `issue_report` hands over to the WG-11 issue path.

### WG-12.2 State schema (`QuantitiesState` (a function's inputs and results, not a workflow state))

| Field | Type | Update rule | Written by | Stored in |
| --- | --- | --- | --- | --- |
| `mode` | `takeoff`, `compare`, `explain` or `issue` | set-once | caller | call arguments |
| `revision`, `base_revision` | model revision; the revision to compare with | set-once | caller | call arguments |
| `packs` | measurement pack and rate book with versions and dates | replace | `load_packs` | project row |
| `takeoff_ref` | quantities per element with the measurement rule used | replace | `takeoff` | core results |
| `boq_ref` | bill items: declared or derived, unit, quantity, rate, rate build-up, source | replace | `boq_items`, `rates` | core results |
| `unpriced` | items with no rate | replace | `rates` | core results |
| `cost_plan_ref` | cost plan by element group; reconciliation with areas | replace | `cost_plan`, `reconcile` | core results |
| `delta_ref` | added, removed and changed items between two revisions | replace | `revision_delta` | core results |

### WG-12.3 Node table

| Node | Kind | Inputs | Outputs | Tools / calls | Retry | Timeout | Idempotency key | Failure edge |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `load_packs` | CORE | project row | packs with versions and dates | `core.quantities`, `core.cost` | core | 30 s | pure query | `pause_card` |
| `takeoff` | CORE | model at the revision, measurement rules | quantities per element with the rule used | `core.quantities` | core | 300 s (to be measured) | `(model revision, pack hash)` | `pause_card` |
| `boq_items` | CORE | take-off, declared items | items marked declared or derived; formwork; steel allowance | `core.quantities` | core | 60 s | pure query | `pause_card` |
| `rates` | CORE | items, rate book | rate and build-up per item; unpriced items listed | `core.cost` | core | 60 s | pure query | `pause_card` |
| `route_rates` | ROUTER | `unpriced` | next node | — | — | — | — | — |
| `list_unpriced` | CORE | unpriced items | a list for the person, with the nearest rate-book entries; the total marked incomplete | `core.cost` | core | 60 s | pure query | `pause_card` |
| `cost_plan` | CORE | priced items | cost by element group, with contingency and taxes as stated lines | `core.cost` | core | 60 s | pure query | `pause_card` |
| `reconcile` | CORE | cost plan, areas | cost per square metre against the area-rate estimate; differences listed | `core.cost`, `core.planning` | core | 60 s | pure query | `pause_card` |
| `publish` | CORE | results | results stored against the model revision; panels updated | `core.quantities` | core | 60 s | `(model revision, pack hash)` | `pause_card` |
| `revision_delta` | CORE | two published results | added, removed and changed items with their cost effect | `core.quantities` | core | 60 s | pure query | `pause_card` |
| `qs_explain` | LLM (quantities explainer) | the figure's trace: elements, rule, rate build-up | explanation marked not verified | Pydantic AI structured output; read-only tools | model | 120 s | recorded model output ID | `pause_card` |
| `numbers_check` | CORE | text, traces | numbers matched to a figure, or listed as bare | `core.quantities` | core | 60 s | pure query | `pause_card` |
| `route_numbers` | ROUTER | bare numbers, `context` | next node | — | — | — | — | — |
| `drop_text` | CORE | bare numbers | the trace shown in place of the explanation | `core.quantities` | core | 60 s | pure query | `pause_card` |
| `issue_precheck` | CORE | published results | ok, or blocked: results stale against the model revision, or unpriced items not acknowledged | `core.quantities` | core | 60 s | pure query | `pause_card` |
| `route_issue` | ROUTER | precheck | next node | — | — | — | — | — |
| `issue_report` | CHILD (WG-11 issue path, set kind report or tender) | report set, revision | the WG-11 issue path from `preflight` to `archive`, with its own Issue approval | WG-11 | via child | via child | `(run_id, node, attempt)` | `pause_card` |
| `refuse_issue` | CORE | blocking reasons | notice with each reason | `core.quantities` | core | 60 s | pure query | `pause_card` |

### WG-12.4 Edge table

| From | To | Type | Condition / label |
| --- | --- | --- | --- |
| start | `load_packs` | conditional | `mode == takeoff` |
| start | `revision_delta` | conditional | `mode == compare` |
| start | `qs_explain` | conditional | `mode == explain`, inside a run with a budget |
| start | `issue_precheck` | conditional | `mode == issue` |
| `load_packs` | `takeoff` | normal |  |
| `takeoff` | `boq_items` | normal |  |
| `boq_items` | `rates` | normal |  |
| `rates` | `route_rates` | normal |  |
| `route_rates` | `list_unpriced` | conditional | `unpriced not empty` |
| `route_rates` | `cost_plan` | conditional | `unpriced empty` |
| `list_unpriced` | `cost_plan` | normal | the plan is built and marked incomplete |
| `cost_plan` | `reconcile` | normal |  |
| `reconcile` | `publish` | normal |  |
| `publish` | end | normal |  |
| `revision_delta` | end | normal |  |
| `qs_explain` | `numbers_check` | normal |  |
| `numbers_check` | `route_numbers` | normal |  |
| `route_numbers` | `drop_text` | conditional | `bare numbers not empty` |
| `route_numbers` | end | conditional | `bare numbers empty` |
| `drop_text` | end | normal |  |
| `issue_precheck` | `route_issue` | normal |  |
| `route_issue` | `issue_report` | conditional | `precheck ok` |
| `route_issue` | `refuse_issue` | conditional | `precheck blocked` |
| `issue_report` | end | normal | the hand-over ends this call; WG-11 owns the gate and what follows it |
| `refuse_issue` | end | normal |  |

**No loop and no failure rail.** This is a function. An error returns an error value to its caller. `qs_explain` runs inside a WG-01 run and uses that run's budget and rail.

### WG-12.5 Mermaid

```mermaid
flowchart TD
    start_(["start"]):::terminal
    load_packs["load_packs: load the measurement pack and the rate book"]:::core
    takeoff["takeoff: take quantities off the model"]:::core
    boq_items["boq_items: group quantities into bill items"]:::core
    rates["rates: price the items"]:::core
    route_rates{"route_rates"}:::router
    list_unpriced["list_unpriced: publish the unpriced list"]:::core
    cost_plan["cost_plan: build the cost plan"]:::core
    reconcile["reconcile: reconcile with the area statement"]:::core
    publish["publish: publish the results"]:::core
    revision_delta["revision_delta: compare two revisions"]:::core
    qs_explain["qs_explain: explain a figure in plain words"]:::llm
    numbers_check["numbers_check: check every number in the text against the core's figures"]:::core
    route_numbers{"route_numbers"}:::router
    drop_text["drop_text: drop the text and show the trace"]:::core
    issue_precheck["issue_precheck: check that a report can be issued"]:::core
    route_issue{"route_issue"}:::router
    issue_report[["issue_report: issue the report"]]:::child
    refuse_issue["refuse_issue: refuse and say why"]:::core
    done(["end"]):::terminal

    start_ -.->|"take-off"| load_packs
    start_ -.->|"compare"| revision_delta
    start_ -.->|"person asks"| qs_explain
    start_ -.->|"issue request"| issue_precheck
    load_packs --> takeoff
    takeoff --> boq_items
    boq_items --> rates
    rates --> route_rates
    route_rates -.->|"unpriced items"| list_unpriced
    route_rates -.->|"all priced"| cost_plan
    list_unpriced -->|"marked incomplete"| cost_plan
    cost_plan --> reconcile
    reconcile --> publish
    publish --> done
    revision_delta --> done
    qs_explain --> numbers_check
    numbers_check --> route_numbers
    route_numbers -.->|"bare numbers"| drop_text
    route_numbers -.->|"all numbers matched"| done
    drop_text --> done
    issue_precheck --> route_issue
    route_issue -.->|"ok"| issue_report
    route_issue -.->|"blocked"| refuse_issue
    issue_report -->|"handed to WG-11"| done
    refuse_issue --> done

    classDef default fill:#f8f9fa,stroke:#868e96
    classDef terminal fill:#212529,color:#ffffff
    classDef llm fill:#fff4e6,stroke:#e8590c
    classDef core fill:#e7f5ff,stroke:#1971c2
    classDef gate fill:#ffe3e3,stroke:#c92a2a,stroke-width:2px
    classDef router fill:#f1f3f5,stroke:#495057,stroke-dasharray:3 3
    classDef queue fill:#ebfbee,stroke:#2f9e44
    classDef child fill:#f3f0ff,stroke:#7048e8
    classDef fail fill:#fff5f5,stroke:#c92a2a,stroke-dasharray:4 2
```

### WG-12.6 DIAGRAM

```
DIAGRAM: WG-12 quantities and cost
Layout: four short rows from start. Row 1: load_packs, takeoff, boq_items, rates, route_rates, list_unpriced below, cost_plan, reconcile, publish. Row 2: revision_delta. Row 3: qs_explain, numbers_check, route_numbers, drop_text. Row 4: issue_precheck, route_issue, issue_report, refuse_issue.
NODES
  start ; end                                                 group: Terminals
  load_packs (load the measurement pack and the rate book)     group: Core
  takeoff (take quantities off the model)                      group: Core
  boq_items (group quantities into bill items)                 group: Core
  rates (price the items)                                      group: Core
  route_rates ()                                               group: Routers
  list_unpriced (publish the unpriced list)                    group: Core
  cost_plan (build the cost plan)                              group: Core
  reconcile (reconcile with the area statement)                group: Core
  publish (publish the results)                                group: Core
  revision_delta (compare two revisions)                       group: Core
  qs_explain (explain a figure in plain words)                 group: Model
  numbers_check (check every number in the text against the core's figures) group: Core
  route_numbers ()                                             group: Routers
  drop_text (drop the text and show the trace)                 group: Core
  issue_precheck (check that a report can be issued)           group: Core
  route_issue ()                                               group: Routers
  issue_report (issue the report)                              group: Child workflows
  refuse_issue (refuse and say why)                            group: Core
EDGES
  start -> load_packs : "take-off" (dashed)
  start -> revision_delta : "compare" (dashed)
  start -> qs_explain : "person asks" (dashed)
  start -> issue_precheck : "issue request" (dashed)
  load_packs -> takeoff
  takeoff -> boq_items
  boq_items -> rates
  rates -> route_rates
  route_rates -> list_unpriced : "unpriced items" (dashed)
  route_rates -> cost_plan : "all priced" (dashed)
  list_unpriced -> cost_plan : "marked incomplete"
  cost_plan -> reconcile
  reconcile -> publish
  publish -> end
  revision_delta -> end
  qs_explain -> numbers_check
  numbers_check -> route_numbers
  route_numbers -> drop_text : "bare numbers" (dashed)
  route_numbers -> end : "all numbers matched" (dashed)
  drop_text -> end
  issue_precheck -> route_issue
  route_issue -> issue_report : "ok" (dashed)
  route_issue -> refuse_issue : "blocked" (dashed)
  issue_report -> end : "handed to WG-11"
  refuse_issue -> end
```

### WG-12.7 Human-in-the-loop points

| Point | Weight and role | What is approved | Rule |
| --- | --- | --- | --- |
| The Issue approval (in WG-11), through `issue_report` | Issue (weight 3), heavy approval. Project owner; for a tender BOQ the person the office names | The sealed report revision with its declaration | The declaration says what the figures are: an estimate from the model at a named revision, with unpriced and declared items listed. This graph has no gate of its own |

### WG-12.8 Failure modes and recovery

| Failure | Recovery |
| --- | --- |
| An item has no rate | Listed as unpriced; the total is marked incomplete; never a guessed rate |
| Results are stale against the model | `issue_precheck` blocks the issue until the take-off is run again |
| The explanation contains a number the core did not produce | The text is dropped and the trace is shown |
| Quantities and areas do not reconcile | The differences are listed; not an error |

### WG-12.9 Changed from the Opus edition

- Changed from the Opus edition (F-096): the take-off is a core function with no model call. Removed: the model nodes that classified items and wrote the cost summary on every run.
- Changed from the Opus edition (F-105): no gate of its own. Removed: `gate_issue_boq → end`, an issue with no seal, export or archive; a report is issued through the WG-11 issue path.
- Changed from the Opus edition (F-141): bill items carry declared or derived, formwork, a steel allowance from the pack and a rate build-up; unpriced items are listed, never guessed (ADR-065).
- Removed from the Opus edition (F-142): BBS totals in the bill before a bar bending schedule exists.
- Changed from the Opus edition (F-110): `route_numbers` has a failure edge: text with a bare number is dropped and the trace is shown. The Opus check marked bare numbers and went on.
- Changed from the Opus edition (F-114): one entry per trigger, with conditions that cannot overlap; an edge for an item with no rate.
- Changed from the Opus edition (F-166): one cost model: the area-rate estimate of the early stages and the bill here reconcile in `reconcile` (ADR-063).
- Removed from the Opus edition (F-097): `escalate → end`; errors return to the caller.

---
## WG-13 Fabrication detail and BBS draft for checking

> **Later design: phase B5, last group. Not in the first system. The output is a "BBS draft for checking", accepted by a named engineer of the party that uses it. It is never a fabrication instruction.**

### WG-13.1 Purpose, trigger, tiers, phase

- **Purpose.** Three paths. (1) **BBS draft**: detail reinforcement bars by one core batch command from the engineer's design data and the pack's detailing rules, aggregate a bar bending schedule, a cutting plan and sheets, and put them to a named engineer. (2) **Fabricator's model**: import a fabricator's model for reference and acceptance. (3) **Issue** an accepted draft through WG-11.
- **Trigger.** A person's request. Not a pipeline stage before B5.
- **Phase and tiers.** B5, last group. T0 and T1. Reinforcement is on the human-only list.
- **Entry conditions (all four; F-142).** (a) The structural engineer's design data is on main as typed data: bar diameters, spacing, laps, anchorage per member. (b) A detailing pack for the code in force is published and confirmed (ADR-055). (c) The schedule reconciles with the model's concrete quantities inside the stated tolerance. (d) A named engineer of the party that will use the schedule is assigned to the project.
- **Who decides what.** Cover, diameters, laps, bends and hooks come from the pack and the engineer's data. The core computes every bar. A model only explains failed checks. It never chooses a cover, a diameter or a scope (F-078).
- **Gates.** `gate_need_inputs` (input card), `gate_accept_bbs` (Confirm, named engineer), `gate_accept_fabricator` (Confirm, role-bound). Issue is WG-11's gate.

### WG-13.2 State schema (`FabricationState` extends `BaseRunState`)

| Field | Type | Update rule | Written by | Stored in |
| --- | --- | --- | --- | --- |
| `input` | `bbs`, `fabricator_model` or `issue` | set-once | input | run row |
| `entry` | the four entry conditions, each met or not, with evidence | replace | `check_entry` | run row |
| `bars_ref` | bars per member with mark, diameter, shape code, lengths, laps; origin of each value | replace | `bar_batch` | core results |
| `bbs_ref`, `cutting_ref` | schedule by bar mark; cutting plan with stock lengths and offcuts | replace | `bbs_aggregate`, `cutting_plan` | core results |
| `fab_checks_ref` | check results; `reconciles` (bool) against concrete quantities and the steel allowance | replace | `fab_checks` | core results |
| `delta_ref` | rows added, removed and changed since the last accepted draft | replace | `revision_delta` | core results |
| `failure_notes` | plain-words explanation per failed check, marked not verified | replace | `explain_failures` | run row |

### WG-13.3 Node table

| Node | Kind | Inputs | Outputs | Tools / calls | Retry | Timeout | Idempotency key | Failure edge |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `route_input` | ROUTER | `input` | next node | — | — | — | — | — |
| `check_entry` | CORE | main model, packs, project roles | each condition met or not, with evidence | `core.structure`, `core.rules`, project roles | core | 30 s | pure query | `pause_card` |
| `route_entry` | ROUTER | `entry` | next node | — | — | — | — | — |
| `gate_need_inputs` | GATE (input card; not an approval) | the unmet conditions and who can meet each | the engineer's design data entered, or an engineer assigned | approvals component records the input | gate | none | card ID | stays open; card expires after 7 days |
| `bar_batch` | CORE | engineer's design data, detailing pack, members | bars on the branch, each value with its origin | `core.structure` detailing command (internal threads) | core | 300 s (to be measured) | client ID | `pause_card` |
| `bbs_aggregate` | CORE | bars | schedule by bar mark with shape codes and cut lengths | `core.structure` | core | 60 s | pure query | `pause_card` |
| `cutting_plan` | CORE | schedule, stock lengths from office standards | cuts per stock bar; offcuts; wastage | `core.structure` | core | 60 s | pure query | `pause_card` |
| `fab_checks` | CORE | bars, schedule | cover, spacing, lap positions, congestion, bend radii; reconciliation with concrete quantities | `core.structure`, `core.rules`, `core.quantities` checks | core | 300 s (to be measured) | `(run_id, node, branch state fingerprint)` | `pause_card` |
| `route_fab_checks` | ROUTER | `fab_checks_ref` | next node | — | — | — | — | — |
| `block_bbs` | CORE | reconciliation result | the difference by member group; no schedule is shown | `core.structure` | core | 60 s | pure query | `pause_card` |
| `explain_failures` | LLM (fabrication explainer) | failures with traces | one note per failure, marked not verified | Pydantic AI structured output; no tools | model | 120 s | recorded model output ID | `pause_card` |
| `revision_delta` | CORE | schedule, last accepted schedule | rows added, removed, changed; on a first run every row is new | `core.structure` | core | 60 s | pure query | `pause_card` |
| `bbs_sheets` | CORE | schedule, cutting plan, delta | sheets titled BBS draft for checking, with the delta marked | `core.drawings` batch command | core | 120 s | client ID | `pause_card` |
| `verify_seal` | CHILD (WG-01 `verify` and `seal`, card kind decision) | branch | sealed hash for the acceptance card | WG-01 tail | via child | via child | `(run_id, node, attempt)` | `pause_card` |
| `gate_accept_bbs` | GATE (Confirm; a named engineer of the party that uses it) | schedule, delta, failed checks with notes, reconciliation, origins of values | accepted, with a recorded acceptance per failed check; or refused with reasons; signed over the sealed hash | approvals component | gate | none | card ID; follow-on ID `(approval_id, attempt)` | stays open; card expires after 7 days |
| `apply_bbs` | CHILD (WG-01 `apply`) | signed decision, seal | bars and schedule on main, labelled draft for checking; result row | WG-01 apply and record | via child | via child | `(run_id, node, attempt)` | `pause_card` |
| `issue_bbs` | CHILD (WG-11 issue path, set kind `bbs_draft`) | accepted schedule sheets | the WG-11 issue path, with its own Issue approval and the BBS declaration | WG-11 | via child | via child | `(run_id, node, attempt)` | `pause_card` |
| `import_fabricator` | CHILD (WG-07 import path, discipline fabrication) | file reference | sealed import branch and report; acceptance card written | WG-07 import steps | via child | via child | `(run_id, node, attempt)` | `pause_card` |
| `gate_accept_fabricator` | GATE (Confirm; role-bound) | import report, differences against the design | accepted or rejected, signed over the sealed hash | approvals component | gate | none | card ID; follow-on ID `(approval_id, attempt)` | stays open; card expires after 7 days |
| `apply_fab` | CHILD (WG-01 `apply`) | signed decision, seal | fabrication discipline on main, read-only for agents | WG-01 apply and record | via child | via child | `(run_id, node, attempt)` | `pause_card` |
| `reject_notice` | SYS | signed rejection with reasons | notice with the differences; the branch archived | `agents.runtime` journal; notification | io | 30 s | `(run_id, node)` | `pause_card` |
| `pause_card` | SYS | error value, budget reached, turn cap, refusal, stop pressed, or an update interrupted the run | branch sealed for inspection only and kept, never offered as a proposal; card with Restart from the last approved gate, Raise the cap (H-17), or Discard | `agents.runtime` policy; `DBOS.cancel_workflow(..., cancel_children=True)` on stop | io | 30 s | `(run_id, "pause", attempt)` | the card is retried by the reconciler |

### WG-13.4 Edge table

| From | To | Type | Condition / label |
| --- | --- | --- | --- |
| start | `route_input` | normal |  |
| `route_input` | `check_entry` | conditional | `input == bbs` |
| `route_input` | `import_fabricator` | conditional | `input == fabricator_model` |
| `route_input` | `issue_bbs` | conditional | `input == issue` |
| `check_entry` | `route_entry` | normal |  |
| `route_entry` | `bar_batch` | conditional | `all four conditions met` |
| `route_entry` | `gate_need_inputs` | conditional | `any condition not met` |
| `gate_need_inputs` | `check_entry` | gate | inputs entered |
| `bar_batch` | `bbs_aggregate` | normal |  |
| `bbs_aggregate` | `cutting_plan` | normal |  |
| `cutting_plan` | `fab_checks` | normal |  |
| `fab_checks` | `route_fab_checks` | normal |  |
| `route_fab_checks` | `block_bbs` | conditional | `not reconciles` |
| `route_fab_checks` | `explain_failures` | conditional | `reconciles and failures not empty` |
| `route_fab_checks` | `revision_delta` | conditional | `reconciles and failures empty` |
| `block_bbs` | `pause_card` | normal | the card shows the difference by member group |
| `explain_failures` | `revision_delta` | normal |  |
| `revision_delta` | `bbs_sheets` | normal |  |
| `bbs_sheets` | `verify_seal` | normal |  |
| `verify_seal` | `gate_accept_bbs` | normal | this workflow ends when the card is written |
| `gate_accept_bbs` | `apply_bbs` | gate | accepted |
| `gate_accept_bbs` | `check_entry` | gate | refused, with reasons; the design data is corrected first |
| `apply_bbs` | end | normal |  |
| `issue_bbs` | end | normal | the hand-over ends this workflow; WG-11 owns the gate and what follows it |
| `import_fabricator` | `gate_accept_fabricator` | normal | this workflow ends when the card is written |
| `gate_accept_fabricator` | `apply_fab` | gate | accepted |
| `gate_accept_fabricator` | `reject_notice` | gate | rejected |
| `apply_fab` | end | normal |  |
| `reject_notice` | end | normal |  |
| any step | `pause_card` | fail | a step failed after its retries, the budget ceiling was reached, Stop was pressed, or an update interrupted the run |
| `pause_card` | end | normal | run paused; nothing is lost; the branch is sealed and kept |
| `pause_card` | `route_input` | restart | the person restarts; the run re-enters after its last approved gate with `attempt + 1`; recorded steps are not repeated |

**Loops.** `gate_need_inputs → check_entry` and `gate_accept_bbs → check_entry` are driven by a person, one card at a time; each card expires after 7 days. There is no model loop. The three conditions out of `route_fab_checks` are in priority order and cannot overlap.

### WG-13.5 Mermaid

```mermaid
flowchart TD
    start_(["start"]):::terminal
    route_input{"route_input"}:::router
    check_entry["check_entry: check the four entry conditions"]:::core
    route_entry{"route_entry"}:::router
    gate_need_inputs{{"gate_need_inputs: what is missing before a BBS draft can be made"}}:::gate
    bar_batch["bar_batch: detail the bars by one batch command"]:::core
    bbs_aggregate["bbs_aggregate: aggregate the schedule"]:::core
    cutting_plan["cutting_plan: cutting plan"]:::core
    fab_checks["fab_checks: the fixed check table for fabrication"]:::core
    route_fab_checks{"route_fab_checks"}:::router
    block_bbs["block_bbs: block the draft: it does not reconcile"]:::core
    explain_failures["explain_failures: explain the failed checks in plain words"]:::llm
    revision_delta["revision_delta: compare with the last accepted draft"]:::core
    bbs_sheets["bbs_sheets: build the schedule sheets"]:::core
    verify_seal[["verify_seal: verify and seal the BBS branch"]]:::child
    gate_accept_bbs{{"gate_accept_bbs: BBS acceptance card"}}:::gate
    apply_bbs[["apply_bbs: apply the accepted draft"]]:::child
    issue_bbs[["issue_bbs: issue the accepted draft"]]:::child
    import_fabricator[["import_fabricator: import the fabricator's model"]]:::child
    gate_accept_fabricator{{"gate_accept_fabricator: acceptance card for the fabricator's model"}}:::gate
    apply_fab[["apply_fab: apply the accepted model as a referenced discipline"]]:::child
    reject_notice["reject_notice: record the rejection and tell the sender"]
    pause_card["pause_card: pause card to the person who started the run"]:::fail
    any_step(["any step"]):::terminal
    done(["end"]):::terminal

    start_ --> route_input
    route_input -.->|"BBS draft"| check_entry
    route_input -.->|"fabricator's model"| import_fabricator
    route_input -.->|"issue an accepted draft"| issue_bbs
    check_entry --> route_entry
    route_entry -.->|"all met"| bar_batch
    route_entry -.->|"something missing"| gate_need_inputs
    gate_need_inputs -->|"signed: inputs entered"| check_entry
    bar_batch --> bbs_aggregate
    bbs_aggregate --> cutting_plan
    cutting_plan --> fab_checks
    fab_checks --> route_fab_checks
    route_fab_checks -.->|"does not reconcile"| block_bbs
    route_fab_checks -.->|"reconciles, with failures"| explain_failures
    route_fab_checks -.->|"reconciles, no failure"| revision_delta
    block_bbs -->|"blocked"| pause_card
    explain_failures --> revision_delta
    revision_delta --> bbs_sheets
    bbs_sheets --> verify_seal
    verify_seal -->|"sealed; card written"| gate_accept_bbs
    gate_accept_bbs -->|"signed: accepted"| apply_bbs
    gate_accept_bbs -->|"signed: refused"| check_entry
    apply_bbs --> done
    issue_bbs -->|"handed to WG-11"| done
    import_fabricator -->|"sealed; card written"| gate_accept_fabricator
    gate_accept_fabricator -->|"signed: accepted"| apply_fab
    gate_accept_fabricator -->|"signed: rejected"| reject_notice
    apply_fab --> done
    reject_notice --> done
    any_step -.->|"fail: error, budget, stop or update"| pause_card
    pause_card -->|"paused; branch kept"| done
    pause_card -.->|"restart: after the last approved gate"| route_input

    classDef default fill:#f8f9fa,stroke:#868e96
    classDef terminal fill:#212529,color:#ffffff
    classDef llm fill:#fff4e6,stroke:#e8590c
    classDef core fill:#e7f5ff,stroke:#1971c2
    classDef gate fill:#ffe3e3,stroke:#c92a2a,stroke-width:2px
    classDef router fill:#f1f3f5,stroke:#495057,stroke-dasharray:3 3
    classDef queue fill:#ebfbee,stroke:#2f9e44
    classDef child fill:#f3f0ff,stroke:#7048e8
    classDef fail fill:#fff5f5,stroke:#c92a2a,stroke-dasharray:4 2
```

### WG-13.6 DIAGRAM

```
DIAGRAM: WG-13 fabrication detail and bbs draft for checking
Layout: three rows from route_input. Row 1 (BBS): check_entry, route_entry, gate_need_inputs above, bar_batch, bbs_aggregate, cutting_plan, fab_checks, route_fab_checks, block_bbs below, explain_failures, revision_delta, bbs_sheets, verify_seal, gate_accept_bbs, apply_bbs. Row 2: issue_bbs. Row 3 (fabricator): import_fabricator, gate_accept_fabricator, apply_fab, reject_notice. Bottom rail: pause_card.
NODES
  start ; end                                                 group: Terminals
  route_input ()                                               group: Routers
  check_entry (check the four entry conditions)                group: Core
  route_entry ()                                               group: Routers
  gate_need_inputs (what is missing before a BBS draft can be made) group: Gates
  bar_batch (detail the bars by one batch command)             group: Core
  bbs_aggregate (aggregate the schedule)                       group: Core
  cutting_plan (cutting plan)                                  group: Core
  fab_checks (the fixed check table for fabrication)           group: Core
  route_fab_checks ()                                          group: Routers
  block_bbs (block the draft, it does not reconcile)           group: Core
  explain_failures (explain the failed checks in plain words)  group: Model
  revision_delta (compare with the last accepted draft)        group: Core
  bbs_sheets (build the schedule sheets)                       group: Core
  verify_seal (verify and seal the BBS branch)                 group: Child workflows
  gate_accept_bbs (BBS acceptance card)                        group: Gates
  apply_bbs (apply the accepted draft)                         group: Child workflows
  issue_bbs (issue the accepted draft)                         group: Child workflows
  import_fabricator (import the fabricator's model)            group: Child workflows
  gate_accept_fabricator (acceptance card for the fabricator's model) group: Gates
  apply_fab (apply the accepted model as a referenced discipline) group: Child workflows
  reject_notice (record the rejection and tell the sender)     group: System
  pause_card (pause card to the person who started the run)    group: Failure rail
EDGES
  start -> route_input
  route_input -> check_entry : "BBS draft" (dashed)
  route_input -> import_fabricator : "fabricator's model" (dashed)
  route_input -> issue_bbs : "issue an accepted draft" (dashed)
  check_entry -> route_entry
  route_entry -> bar_batch : "all met" (dashed)
  route_entry -> gate_need_inputs : "something missing" (dashed)
  gate_need_inputs -> check_entry : "signed record starts the follow-on workflow: inputs entered"
  bar_batch -> bbs_aggregate
  bbs_aggregate -> cutting_plan
  cutting_plan -> fab_checks
  fab_checks -> route_fab_checks
  route_fab_checks -> block_bbs : "does not reconcile" (dashed)
  route_fab_checks -> explain_failures : "reconciles, with failures" (dashed)
  route_fab_checks -> revision_delta : "reconciles, no failure" (dashed)
  block_bbs -> pause_card : "blocked"
  explain_failures -> revision_delta
  revision_delta -> bbs_sheets
  bbs_sheets -> verify_seal
  verify_seal -> gate_accept_bbs : "sealed; card written"
  gate_accept_bbs -> apply_bbs : "signed record starts the follow-on workflow: accepted"
  gate_accept_bbs -> check_entry : "signed record starts the follow-on workflow: refused"
  apply_bbs -> end
  issue_bbs -> end : "handed to WG-11"
  import_fabricator -> gate_accept_fabricator : "sealed; card written"
  gate_accept_fabricator -> apply_fab : "signed record starts the follow-on workflow: accepted"
  gate_accept_fabricator -> reject_notice : "signed record starts the follow-on workflow: rejected"
  apply_fab -> end
  reject_notice -> end
  any step -> pause_card : "error, budget, stop or update" (red)
  pause_card -> end : "paused; branch kept"
  pause_card -> route_input : "restart: after the last approved gate" (dashed, red)
```

### WG-13.7 Human-in-the-loop points

| Point | Weight and role | What is approved | Rule |
| --- | --- | --- | --- |
| `gate_need_inputs` | Input card. Structural engineer or project owner | The missing entry conditions | Design data typed here carries the engineer as its origin |
| `gate_accept_bbs` | Confirm (weight 2). A named engineer of the party that uses the schedule, checked at signing (ADR-053) | The sealed BBS branch | Each failed check needs its own recorded acceptance. Accepting makes it an accepted draft for checking, not a fabrication instruction |
| `gate_accept_fabricator` | Confirm (weight 2). Role-bound: the structural engineer | The sealed import branch | The fabricator stays the author |
| The Issue approval (in WG-11), through `issue_bbs` | Issue (weight 3), heavy approval. The named engineer | The sealed revision with the BBS declaration | Sheets are titled "BBS draft for checking" |

### WG-13.8 Failure modes and recovery

| Failure | Recovery |
| --- | --- |
| Entry conditions not met | `gate_need_inputs`; nothing is detailed |
| The schedule does not reconcile | `block_bbs`, then `pause_card`. No schedule is shown or sealed |
| Checks fail but it reconciles | The failures go to the card with notes; each needs a recorded acceptance |
| Crash mid-batch | Recovery at the last completed step; the batch command carries a client ID |
| Budget, stop, update | `pause_card`; restart from the last approved gate |

### WG-13.9 Changed from the Opus edition

- Changed from the Opus edition (F-142): the output is a "BBS draft for checking" with four entry conditions, accepted by a named engineer of the party that uses it. Removed: the wording that presented the schedule as ready for fabrication.
- Changed from the Opus edition (F-078): cover, diameters and laps come from the pack and the engineer's data. Removed: the model node that chose the scope and the cover.
- Changed from the Opus edition (F-104): `route_fab_checks` has three conditions in priority order that cannot overlap. In the Opus graph a schedule that failed checks and did not reconcile matched two edges (undefined routing).
- Changed from the Opus edition (F-104): `revision_delta` handles a first run: every row is new. The Opus node had no earlier schedule to compare with and no edge for that case.
- Changed from the Opus edition (F-069): one core batch command details the bars. Removed: the per-member child workflows and their queue.
- Changed from the Opus edition (F-105): a seal before each acceptance; issue goes through the WG-11 issue path. Removed: this graph's own issue gate, which had no seal before the engineer's sign-off.
- Changed from the Opus edition (F-075): acceptance is bound to a named engineer and to the sealed hash; each failed check needs its own recorded acceptance (ADR-053).
- Changed from the Opus edition (F-080): kept as a later design, not approved for build: B5, last group.
- Removed from the Opus edition (F-097): `escalate → end`; `pause_card` with restart.

---
## WG-14 UP authority submission

> **Phase B2a, after the portal spike (ADR-057). Not in the first system. The application prepares and issues the set to a licensed person; that person files it. The application does not file.**

### WG-14.1 Purpose, trigger, tiers, phase

- **Purpose.** Prepare the sanction set for a plot in Uttar Pradesh: compute the approval route, build the statutory sheet set and forms, mark the assurance of every value, run the preflight, issue the set to the licensed person who will file it, and record what happens next.
- **Trigger.** `advance(run_id)` at stage P7, or a person's request. A second entry resumes at `preflight` after a statutory override decided in WG-10.
- **Phase and tiers.** B2a, after the portal spike has shown which file formats the authority's portal takes. Until then the export is a prepared drawing file and a PDF set, and nothing in the product says more than that (F-140). T0 and T1 for drafting.
- **Who decides what.** The route (low, medium or high risk; deemed approval or scrutiny), the sheet list, the forms and the signatory class come from the rule pack for the authority and regulatory family (`compute_route`). A model only proposes how to fill gaps the preflight lists. Filing is a person's act, recorded as such.
- **Scope.** Authorities and building types the published packs cover. Anything else is refused with the reason (`refuse_scope`), never drawn with borrowed rules.
- **Gates.** The Issue approval is WG-11's. This graph owns two record cards: `gate_record_filing` and `gate_outcome`.

### WG-14.2 State schema (`SubmissionState` extends `BaseRunState`)

| Field | Type | Update rule | Written by | Stored in |
| --- | --- | --- | --- | --- |
| `authority`, `family` | the authority and its regulatory family, from the site (WG-02) | set-once | input | core |
| `scope_result` | `in_scope` or `out_of_scope` with the reason | replace | `check_preconditions` | run row |
| `route` | risk class, deemed approval or scrutiny, fees basis, signatory class required, sheet and form list | replace | `compute_route` | core results |
| `assurance_ref` | assurance (A0 to A3) of every rule value the set relies on | replace | `mark_assurance` | core results |
| `preflight_ref` | missing items; statutory failures open; values below the assurance the route needs; `issuable`, `draft_only` | replace | `preflight` | core results |
| `attempts` | int (cap from run controls, default 2) | replace | `preflight` | run row |
| `filing_ref` | date, application number, who filed, as recorded by the person | replace | `gate_record_filing` | project row |
| `outcome` | `objections` (with the list) or `sanctioned` (with number and date) | replace | `gate_outcome` | project row |

### WG-14.3 Node table

| Node | Kind | Inputs | Outputs | Tools / calls | Retry | Timeout | Idempotency key | Failure edge |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `check_preconditions` | CORE | authority, family, building type, packs, earlier objections | in scope or not, with the reason; site, rules and LOD 200 inputs present | `core.rules`, `core.site` | core | 30 s | pure query | `pause_card` |
| `route_preconditions` | ROUTER | `scope_result` | next node | — | — | — | — | — |
| `refuse_scope` | SYS | reason | notice naming the authority or building type not covered | `agents.runtime` journal | io | 30 s | `(run_id, node)` | `pause_card` |
| `compute_route` | CORE | plot, use, height, area, pack | risk class; deemed approval or scrutiny; sheet list; forms; signatory class | `core.rules` | core | 60 s | `(model revision, pack hashes)` | `pause_card` |
| `build_set` | CHILD (WG-11 draft path, set kind statutory) | sheet and form list; gap parameters | draft set kept on main through WG-11's own Gate B | WG-11 | via child | via child | `(run_id, node, attempt)` | `pause_card` |
| `mark_assurance` | CORE | set, rule traces | assurance per value; values below the level the route needs listed | `core.rules` | core | 60 s | pure query | `pause_card` |
| `preflight` | CORE | set, route, assurance, results | missing items; open statutory failures; `issuable` or `draft_only`; `attempts` | `core.rules` (WG-10 with context issue), `core.drawings` | core | 300 s (to be measured) | `(run_id, node, branch state fingerprint)` | `pause_card` |
| `route_preflight` | ROUTER | `preflight_ref`, `attempts` | next node | — | — | — | — | — |
| `fill_gaps` | LLM (submission assistant) | missing items with traces | typed parameters: sheets to add, schedules to include, forms to complete from model data; no values invented | Pydantic AI structured output; no tools | model | 120 s | recorded model output ID | `pause_card` |
| `draft_only_export` | CORE | set, reasons | watermarked draft with the list of what stops an issue | `core.drawings` export | core | 300 s (to be measured) | `(set hash, attempts)` | `pause_card` |
| `issue_set` | CHILD (WG-11 issue path, set kind statutory) | set, recipient, export format per the spike | the WG-11 issue path; its Issue card names the recipient and says the click also sends | WG-11 | via child | via child | `(run_id, node, attempt)` | `pause_card` |
| `handover_ltp` | SYS | issue register row | hand-over note with the issued revision; a reminder to record the filing | `agents.runtime` journal; notification | io | 30 s | `(run_id, node)` | `pause_card` |
| `gate_record_filing` | GATE (record card; the person's act) | issued revision | date, application number and who filed, typed by a person | approvals component records the input | gate | none | card ID | stays open; card expires after 7 days |
| `gate_outcome` | GATE (record card; the person's act) | filing record | objections with their list, or sanction with number and date; the letter attached | approvals component records the input | gate | none | card ID | stays open; card expires after 7 days |
| `mark_sanctioned` | CORE | sanction record | sanctioned revision frozen as a reference; stage result row | `core.model`; `server.audit` | core | 60 s | revision hash | `pause_card` |
| `pause_card` | SYS | error value, budget reached, turn cap, refusal, stop pressed, or an update interrupted the run | branch sealed for inspection only and kept, never offered as a proposal; card with Restart from the last approved gate, Raise the cap (H-17), or Discard | `agents.runtime` policy; `DBOS.cancel_workflow(..., cancel_children=True)` on stop | io | 30 s | `(run_id, "pause", attempt)` | the card is retried by the reconciler |

### WG-14.4 Edge table

| From | To | Type | Condition / label |
| --- | --- | --- | --- |
| start | `check_preconditions` | conditional | a new submission, or a return after objections |
| start | `preflight` | conditional | resumed after a statutory override decided in WG-10 |
| `check_preconditions` | `route_preconditions` | normal |  |
| `route_preconditions` | `refuse_scope` | conditional | `scope_result == out_of_scope` |
| `route_preconditions` | `compute_route` | conditional | `scope_result == in_scope` |
| `refuse_scope` | end | normal |  |
| `compute_route` | `build_set` | normal |  |
| `build_set` | `mark_assurance` | gate | the draft set was kept at WG-11's Gate B; its result row starts this segment |
| `mark_assurance` | `preflight` | normal |  |
| `preflight` | `route_preflight` | normal |  |
| `route_preflight` | `fill_gaps` | conditional | `missing items and attempts < attempt_cap and not draft_only` |
| `route_preflight` | `draft_only_export` | conditional | `draft_only or statutory blocked or (missing items and attempts >= attempt_cap)` |
| `route_preflight` | `issue_set` | conditional | `complete and issuable and not statutory blocked` |
| `fill_gaps` | `build_set` | normal |  |
| `draft_only_export` | end | normal |  |
| `issue_set` | `handover_ltp` | gate | the revision was issued at WG-11's Issue approval; its result row starts this segment |
| `handover_ltp` | `gate_record_filing` | normal | this workflow ends when the record card is written |
| `gate_record_filing` | `gate_outcome` | gate | filing recorded |
| `gate_outcome` | `check_preconditions` | gate | objections recorded |
| `gate_outcome` | `mark_sanctioned` | gate | sanction recorded |
| `mark_sanctioned` | end | normal |  |
| any step | `pause_card` | fail | a step failed after its retries, the budget ceiling was reached, Stop was pressed, or an update interrupted the run |
| `pause_card` | end | normal | run paused; nothing is lost; the branch is sealed and kept |
| `pause_card` | `check_preconditions` | restart | the person restarts; the run re-enters after its last approved gate with `attempt + 1`; recorded steps are not repeated |

**Loops and their caps.** The gap loop runs at most `attempt_cap` times (run controls, default 2); `attempts` is in the state and written by `preflight`. The objections loop is driven by the authority and a person; it has no cap because each round is a new filing.

**Priority out of `route_preflight`.** The three conditions cannot overlap: `draft_only`, a statutory block, or gaps at the cap go to the draft; gaps with attempts left and no draft-only flag go to `fill_gaps`; only a complete and issuable set goes to `issue_set`. `statutory blocked` implies `not issuable`.

### WG-14.5 Mermaid

```mermaid
flowchart TD
    start_(["start"]):::terminal
    check_preconditions["check_preconditions: check scope and prerequisites"]:::core
    route_preconditions{"route_preconditions"}:::router
    refuse_scope["refuse_scope: refuse: outside the published packs"]
    compute_route["compute_route: compute the approval route"]:::core
    build_set[["build_set: build the statutory sheet set"]]:::child
    mark_assurance["mark_assurance: mark the assurance of every value used"]:::core
    preflight["preflight: submission preflight"]:::core
    route_preflight{"route_preflight"}:::router
    fill_gaps["fill_gaps: choose parameters to fill the listed gaps"]:::llm
    draft_only_export["draft_only_export: export a draft-only set"]:::core
    issue_set[["issue_set: issue the set to the licensed person"]]:::child
    handover_ltp["handover_ltp: record the hand-over to the licensed person"]
    gate_record_filing{{"gate_record_filing: record that the set was filed"}}:::gate
    gate_outcome{{"gate_outcome: record the authority's response"}}:::gate
    mark_sanctioned["mark_sanctioned: mark the revision sanctioned"]:::core
    pause_card["pause_card: pause card to the person who started the run"]:::fail
    any_step(["any step"]):::terminal
    done(["end"]):::terminal

    start_ -.->|"new submission"| check_preconditions
    start_ -.->|"resumed after override"| preflight
    check_preconditions --> route_preconditions
    route_preconditions -.->|"out of scope"| refuse_scope
    route_preconditions -.->|"in scope"| compute_route
    refuse_scope --> done
    compute_route --> build_set
    build_set -->|"signed: draft set kept"| mark_assurance
    mark_assurance --> preflight
    preflight --> route_preflight
    route_preflight -.->|"gaps, attempts left"| fill_gaps
    route_preflight -.->|"draft only, blocked, or cap"| draft_only_export
    route_preflight -.->|"complete and issuable"| issue_set
    fill_gaps -->|"build again"| build_set
    draft_only_export --> done
    issue_set -->|"signed: issued"| handover_ltp
    handover_ltp -->|"card written"| gate_record_filing
    gate_record_filing -->|"signed: filing recorded"| gate_outcome
    gate_outcome -->|"signed: objections"| check_preconditions
    gate_outcome -->|"signed: sanctioned"| mark_sanctioned
    mark_sanctioned --> done
    any_step -.->|"fail: error, budget, stop or update"| pause_card
    pause_card -->|"paused; branch kept"| done
    pause_card -.->|"restart: after the last approved gate"| check_preconditions

    classDef default fill:#f8f9fa,stroke:#868e96
    classDef terminal fill:#212529,color:#ffffff
    classDef llm fill:#fff4e6,stroke:#e8590c
    classDef core fill:#e7f5ff,stroke:#1971c2
    classDef gate fill:#ffe3e3,stroke:#c92a2a,stroke-width:2px
    classDef router fill:#f1f3f5,stroke:#495057,stroke-dasharray:3 3
    classDef queue fill:#ebfbee,stroke:#2f9e44
    classDef child fill:#f3f0ff,stroke:#7048e8
    classDef fail fill:#fff5f5,stroke:#c92a2a,stroke-dasharray:4 2
```

### WG-14.6 DIAGRAM

```
DIAGRAM: WG-14 up authority submission
Layout: left to right in two rows. Row 1: check_preconditions, route_preconditions, refuse_scope below, compute_route, build_set, mark_assurance, preflight, route_preflight, with fill_gaps looping back under build_set and draft_only_export below. Row 2: issue_set, handover_ltp, gate_record_filing, gate_outcome, mark_sanctioned, with the objections edge returning to check_preconditions. Bottom rail: pause_card.
NODES
  start ; end                                                 group: Terminals
  check_preconditions (check scope and prerequisites)          group: Core
  route_preconditions ()                                       group: Routers
  refuse_scope (refuse, outside the published packs)           group: System
  compute_route (compute the approval route)                   group: Core
  build_set (build the statutory sheet set)                    group: Child workflows
  mark_assurance (mark the assurance of every value used)      group: Core
  preflight (submission preflight)                             group: Core
  route_preflight ()                                           group: Routers
  fill_gaps (choose parameters to fill the listed gaps)        group: Model
  draft_only_export (export a draft-only set)                  group: Core
  issue_set (issue the set to the licensed person)             group: Child workflows
  handover_ltp (record the hand-over to the licensed person)   group: System
  gate_record_filing (record that the set was filed)           group: Gates
  gate_outcome (record the authority's response)               group: Gates
  mark_sanctioned (mark the revision sanctioned)               group: Core
  pause_card (pause card to the person who started the run)    group: Failure rail
EDGES
  start -> check_preconditions : "new submission" (dashed)
  start -> preflight : "resumed after override" (dashed)
  check_preconditions -> route_preconditions
  route_preconditions -> refuse_scope : "out of scope" (dashed)
  route_preconditions -> compute_route : "in scope" (dashed)
  refuse_scope -> end
  compute_route -> build_set
  build_set -> mark_assurance : "signed record starts the follow-on workflow: draft set kept"
  mark_assurance -> preflight
  preflight -> route_preflight
  route_preflight -> fill_gaps : "gaps, attempts left" (dashed)
  route_preflight -> draft_only_export : "draft only, blocked, or cap" (dashed)
  route_preflight -> issue_set : "complete and issuable" (dashed)
  fill_gaps -> build_set : "build again"
  draft_only_export -> end
  issue_set -> handover_ltp : "signed record starts the follow-on workflow: issued"
  handover_ltp -> gate_record_filing : "card written"
  gate_record_filing -> gate_outcome : "signed record starts the follow-on workflow: filing recorded"
  gate_outcome -> check_preconditions : "signed record starts the follow-on workflow: objections"
  gate_outcome -> mark_sanctioned : "signed record starts the follow-on workflow: sanctioned"
  mark_sanctioned -> end
  any step -> pause_card : "error, budget, stop or update" (red)
  pause_card -> end : "paused; branch kept"
  pause_card -> check_preconditions : "restart: after the last approved gate" (dashed, red)
```

### WG-14.7 Human-in-the-loop points

| Point | Weight and role | What is approved | Rule |
| --- | --- | --- | --- |
| Gate B of the draft set (in WG-11), through `build_set` | Keep. Project owner or editor | The sealed statutory sheet branch | On the sheet review screen |
| The Issue approval (in WG-11), through `issue_set` (H-list: issue to an authority) | Issue (weight 3): heavy approval with a passkey assertion. The Licensed technical person of the class the route requires; `compute_route` checks the class (ADR-053) | The sealed revision with the statutory declaration | The card names the recipient and says the click also sends the set to that person. The export is in the formats the portal spike confirmed; before the spike it is a prepared drawing file and a PDF set (ADR-057) |
| `gate_record_filing` | Record card. The person who filed, or the project owner | Nothing is approved; a fact is recorded | Filing is the licensed person's act outside the application |
| `gate_outcome` | Record card. Project owner | The authority's response, with the letter attached | Objections start a new round at `check_preconditions`; a sanction freezes the revision as a reference |
| The statutory override (in WG-10) | Heavy approval | Each open statutory failure | The submission resumes at `preflight`, never past it |

### WG-14.8 Failure modes and recovery

| Failure | Recovery |
| --- | --- |
| Authority or building type not covered | `refuse_scope` names what is not covered |
| Gaps remain at the cap | `draft_only_export` with the list of what stops an issue |
| Rule values below the assurance the route needs | The set is draft-only until the values are confirmed one by one (ADR-055) |
| Statutory failure open | Draft-only; or the WG-10 override, after which the run resumes at `preflight` |
| The portal's formats change | The export format is a pack value set by the spike; a change is a pack update (WG-16) |
| Budget, stop, update | `pause_card`; restart from the last approved gate |

### WG-14.9 Changed from the Opus edition

- Removed from the Opus edition (F-140): "portal-ready" output and any claim of filing by the application. The set is issued to a licensed person who files it; the export format follows the portal spike (ADR-057).
- Changed from the Opus edition (F-124): `compute_route` computes the route, deemed approval, sheet list, forms and signatory class from the pack, before any sheet is built.
- Changed from the Opus edition (F-112): the dead end is closed: a checklist still incomplete at the cap goes to `draft_only_export`; `attempts` is in the state; `route_preflight` has three conditions that cannot overlap.
- Changed from the Opus edition (F-112): `mark_assurance` runs before `preflight`, and no sheet is edited after the preflight without a new one.
- Changed from the Opus edition (F-114): the resume after a statutory override enters at `preflight`; a return after objections enters before the precondition check.
- Changed from the Opus edition (F-118): the pack's sheet and form list carries the content the bye-law asks for: service lines, terrace, parking, landscape and key plans, the notation for existing, proposed and demolished work, covered area per floor.
- Changed from the Opus edition (F-105): a draft export and its check run before the issue: the set is issued through the WG-11 issue path. Removed: this graph's own issue gate.
- Changed from the Opus edition (F-144): the Issue card names the recipient and says the click also sends.
- Changed from the Opus edition (F-075): the signatory's class is checked against the route before the Issue approval (ADR-053).
- Changed from the Opus edition (F-116): scope is checked by authority and regulatory family; out-of-scope requests are refused with the reason (ADR-054).
- Changed from the Opus edition (F-078): `fill_gaps` chooses what to include from model data; it never invents a value for a form.
- Removed from the Opus edition (F-097): `escalate → end`; `pause_card` with restart.

---
## WG-15 Memory and retrieval

> **First system (B0): full-text retrieval as one database function. Everything else here (ingest, promotion to office memory, expiry, vectors) is a later design with stated triggers.**

### WG-15.1 Purpose, trigger, tiers, phase

- **Purpose.** Give a run the few records it needs: earlier decisions, office standards, rule clauses, notes. In the first system this is one SQL function with full-text search, called through `server.context`. It makes no model call.
- **Trigger.** A call with a mode: retrieve, write back, ingest, promote, confirm or expire.
- **Phase.** Retrieval from the first agent (B0). Write-back of a run's own summary from B0. Ingest of files with form 2 (B1). Promotion to office memory, confirmation and expiry at their triggers.
- **Tenancy first.** Every path begins with `set_tenant`: the account and project are set on the database session, and row-level security does the filtering. No query crosses a project boundary.
- **Two labels on every item.** `trust`: person-confirmed, system-recorded, or unconfirmed. `origin_safe`: true only when the text was typed by a member of the office or produced by the core; false for anything from a file, a consultant or the web. Unsafe-origin text is scanned for hidden instructions before it is indexed and is passed to a model only as quoted data (the quarantine part of `agents.runtime`).
- **Later forms and their triggers.** Vector search and a graph index: when a retrieval test set shows full-text search failing. Sending text to an outside embedding service: only with the office's recorded consent (ADR-044).
- **Gates.** `gate_promote` and `gate_confirm`. Both are a person's.

### WG-15.2 State schema (`MemoryCallState` (a function's inputs and results, not a workflow state))

| Field | Type | Update rule | Written by | Stored in |
| --- | --- | --- | --- | --- |
| `mode` | `retrieve`, `write_back`, `ingest`, `promote`, `confirm` or `expire` | set-once | caller | call arguments |
| `tenant` | account and project, from the caller's token | set-once | `set_tenant` | database session |
| `query`, `filters` | text; kinds, trust floor, date range | set-once | caller | call arguments |
| `caller_profile` | whether the caller has write tools or outside egress | set-once | caller's run row | run row |
| `items` | records returned, each with trust, origin_safe, source and date | replace | `retrieve`, `filter_safe` | returned value |
| `item_ref` | the record written, promoted, confirmed or expired | replace | the writing node | memory tables |

### WG-15.3 Node table

| Node | Kind | Inputs | Outputs | Tools / calls | Retry | Timeout | Idempotency key | Failure edge |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `set_tenant` | CORE | caller's token | session scoped by row-level security | `server.context` | core | 5 s | pure | `pause_card` |
| `route_mode` | ROUTER | `mode` | next node | — | — | — | — | — |
| `retrieve` | CORE | query, filters | ranked items with labels; at most the stated count | `server.context` SQL function (PostgreSQL full-text search) | core | 10 s | pure query | `pause_card` |
| `route_use` | ROUTER | `caller_profile` | next node | — | — | — | — | — |
| `filter_safe` | CORE | items | items with `origin_safe` true; the rest returned as references only, without text | `server.context` | core | 60 s | pure | `pause_card` |
| `write_record` | CORE | summary from the journal, not from model text | item with trust system-recorded, origin_safe true | `server.context` | core | 60 s | `(run_id, kind)` | `pause_card` |
| `route_origin` | ROUTER | origin of the text | next node | — | — | — | — | — |
| `scan_hidden` | CORE | text | text with findings marked; item flagged if any | quarantine part of `agents.runtime` | core | 60 s | content hash | `pause_card` |
| `index_text` | CORE | text, labels | item with trust unconfirmed unless a person typed it | `server.context` (full-text index) | core | 60 s | content hash | `pause_card` |
| `redact` | CORE | item | redacted copy with what was removed listed | `server.context` redaction rules | core | 60 s | content hash | `pause_card` |
| `gate_promote` | GATE (Confirm; office owner) | the redacted copy beside the original; what was removed | promote to office memory, or do not | approvals component | gate | none | card ID | stays open; card expires after 7 days |
| `write_office` | CORE | signed decision | office-level item, trust person-confirmed | `server.context` | core | 60 s | approval ID | `pause_card` |
| `gate_confirm` | GATE (Keep; project editor) | one unconfirmed item with its source | confirmed, corrected or rejected | approvals component | gate | none | card ID | stays open; card expires after 7 days |
| `mark_confirmed` | CORE | signed decision | trust person-confirmed, or the item removed | `server.context` | core | 60 s | approval ID | `pause_card` |
| `expire_items` | CORE | expiry rules by kind | items marked expired and left out of retrieval; nothing deleted without the retention rules | `server.context` | core | 60 s | `(date, kind)` | `pause_card` |

### WG-15.4 Edge table

| From | To | Type | Condition / label |
| --- | --- | --- | --- |
| start | `set_tenant` | normal |  |
| `set_tenant` | `route_mode` | normal |  |
| `route_mode` | `retrieve` | conditional | `mode == retrieve` |
| `route_mode` | `write_record` | conditional | `mode == write_back` |
| `route_mode` | `route_origin` | conditional | `mode == ingest` |
| `route_mode` | `redact` | conditional | `mode == promote` |
| `route_mode` | `gate_confirm` | conditional | `mode == confirm` |
| `route_mode` | `expire_items` | conditional | `mode == expire` |
| `retrieve` | `route_use` | normal |  |
| `route_use` | `filter_safe` | conditional | `caller has write tools or outside egress` |
| `route_use` | end | conditional | `caller is read-only and has no outside egress` |
| `filter_safe` | end | normal |  |
| `write_record` | end | normal |  |
| `route_origin` | `index_text` | conditional | `origin_safe` |
| `route_origin` | `scan_hidden` | conditional | `not origin_safe` |
| `scan_hidden` | `index_text` | normal |  |
| `index_text` | end | normal |  |
| `redact` | `gate_promote` | normal |  |
| `gate_promote` | `write_office` | gate | promote |
| `gate_promote` | end | gate | do not promote |
| `write_office` | end | normal |  |
| `gate_confirm` | `mark_confirmed` | gate | confirmed, corrected or rejected |
| `mark_confirmed` | end | normal |  |
| `expire_items` | end | normal |  |

**No loop, no model node, no failure rail.** This is a function. An error returns an error value to its caller. A failed retrieval returns no items and the caller says so; it never falls back to an unscoped query.

### WG-15.5 Mermaid

```mermaid
flowchart TD
    start_(["start"]):::terminal
    set_tenant["set_tenant: set account and project on the database session"]:::core
    route_mode{"route_mode"}:::router
    retrieve["retrieve: full-text retrieval by one SQL function"]:::core
    route_use{"route_use"}:::router
    filter_safe["filter_safe: keep only safe-origin, confirmed items for a caller that can act"]:::core
    write_record["write_record: write a run's own summary"]:::core
    route_origin{"route_origin"}:::router
    scan_hidden["scan_hidden: scan unsafe-origin text for hidden instructions"]:::core
    index_text["index_text: store and index the text"]:::core
    redact["redact: redact project and personal details for promotion"]:::core
    gate_promote{{"gate_promote: promotion card"}}:::gate
    write_office["write_office: write the redacted copy to office memory"]:::core
    gate_confirm{{"gate_confirm: confirmation card"}}:::gate
    mark_confirmed["mark_confirmed: record the person's decision on the item"]:::core
    expire_items["expire_items: expire items past their date"]:::core
    done(["end"]):::terminal

    start_ --> set_tenant
    set_tenant --> route_mode
    route_mode -.->|"retrieve"| retrieve
    route_mode -.->|"write back"| write_record
    route_mode -.->|"ingest"| route_origin
    route_mode -.->|"promote"| redact
    route_mode -.->|"confirm"| gate_confirm
    route_mode -.->|"expire"| expire_items
    retrieve --> route_use
    route_use -.->|"caller can act"| filter_safe
    route_use -.->|"read-only caller"| done
    filter_safe --> done
    write_record --> done
    route_origin -.->|"safe origin"| index_text
    route_origin -.->|"unsafe origin"| scan_hidden
    scan_hidden --> index_text
    index_text --> done
    redact --> gate_promote
    gate_promote -->|"signed: promote"| write_office
    gate_promote -->|"signed: do not promote"| done
    write_office --> done
    gate_confirm -->|"signed: decision recorded"| mark_confirmed
    mark_confirmed --> done
    expire_items --> done

    classDef default fill:#f8f9fa,stroke:#868e96
    classDef terminal fill:#212529,color:#ffffff
    classDef llm fill:#fff4e6,stroke:#e8590c
    classDef core fill:#e7f5ff,stroke:#1971c2
    classDef gate fill:#ffe3e3,stroke:#c92a2a,stroke-width:2px
    classDef router fill:#f1f3f5,stroke:#495057,stroke-dasharray:3 3
    classDef queue fill:#ebfbee,stroke:#2f9e44
    classDef child fill:#f3f0ff,stroke:#7048e8
    classDef fail fill:#fff5f5,stroke:#c92a2a,stroke-dasharray:4 2
```

### WG-15.6 DIAGRAM

```
DIAGRAM: WG-15 memory and retrieval
Layout: set_tenant then route_mode on the left; six short rows to the right, one per mode. Row 1: retrieve, route_use, filter_safe. Row 2: write_record. Row 3: route_origin, scan_hidden, index_text. Row 4: redact, gate_promote, write_office. Row 5: gate_confirm, mark_confirmed. Row 6: expire_items.
NODES
  start ; end                                                 group: Terminals
  set_tenant (set account and project on the database session) group: Core
  route_mode ()                                                group: Routers
  retrieve (full-text retrieval by one SQL function)           group: Core
  route_use ()                                                 group: Routers
  filter_safe (keep only safe-origin, confirmed items for a caller that can act) group: Core
  write_record (write a run's own summary)                     group: Core
  route_origin ()                                              group: Routers
  scan_hidden (scan unsafe-origin text for hidden instructions) group: Core
  index_text (store and index the text)                        group: Core
  redact (redact project and personal details for promotion)   group: Core
  gate_promote (promotion card)                                group: Gates
  write_office (write the redacted copy to office memory)      group: Core
  gate_confirm (confirmation card)                             group: Gates
  mark_confirmed (record the person's decision on the item)    group: Core
  expire_items (expire items past their date)                  group: Core
EDGES
  start -> set_tenant
  set_tenant -> route_mode
  route_mode -> retrieve : "retrieve" (dashed)
  route_mode -> write_record : "write back" (dashed)
  route_mode -> route_origin : "ingest" (dashed)
  route_mode -> redact : "promote" (dashed)
  route_mode -> gate_confirm : "confirm" (dashed)
  route_mode -> expire_items : "expire" (dashed)
  retrieve -> route_use
  route_use -> filter_safe : "caller can act" (dashed)
  route_use -> end : "read-only caller" (dashed)
  filter_safe -> end
  write_record -> end
  route_origin -> index_text : "safe origin" (dashed)
  route_origin -> scan_hidden : "unsafe origin" (dashed)
  scan_hidden -> index_text
  index_text -> end
  redact -> gate_promote
  gate_promote -> write_office : "signed record starts the follow-on workflow: promote"
  gate_promote -> end : "signed record starts the follow-on workflow: do not promote"
  write_office -> end
  gate_confirm -> mark_confirmed : "signed record starts the follow-on workflow: decision recorded"
  mark_confirmed -> end
  expire_items -> end
```

### WG-15.7 Human-in-the-loop points

| Point | Weight and role | What is approved | Rule |
| --- | --- | --- | --- |
| `gate_promote` | Confirm (weight 2). Office owner | One redacted item becoming office memory | One item at a time. The card shows what was removed. Nothing crosses from a project to the office without this |
| `gate_confirm` | Keep (weight 1). Project editor | One unconfirmed item | Until confirmed, an item is shown to a model only as quoted data and never to a caller that can act |

### WG-15.8 Failure modes and recovery

| Failure | Recovery |
| --- | --- |
| Tenant cannot be set | The call fails closed: no query runs |
| Retrieval returns nothing | The caller is told; no wider query is tried |
| Hidden instructions found | The item is flagged, kept out of retrieval for callers that can act, and listed for a person |
| Full-text search misses what a person expects | Recorded in the retrieval test set; this is the trigger for vector search |

### WG-15.9 Changed from the Opus edition

- Changed from the Opus edition (F-096): retrieval is one SQL function with no model call. Removed: the model nodes that rewrote queries, re-ranked and summarised on every call.
- Changed from the Opus edition (F-090): no extraction call per run; full-text search first. Vector search, the graph index and outside embedding are later forms with a measured trigger and a consent rule (ADR-044).
- Changed from the Opus edition (F-108): `set_tenant` is the first node on every path; redaction runs before the person sees the promotion card.
- Changed from the Opus edition (F-108): `route_mode` has one edge per mode. The Opus graph ran `set_tenant` on the retrieve path only.
- Changed from the Opus edition (F-058): two labels, `trust` and `origin_safe`, replace one confidence figure; a caller that can act gets only safe-origin, confirmed text.
- Changed from the Opus edition (F-078): write-back takes its content from the journal, not from model text.
- Changed from the Opus edition (F-090): confirmed items expire by rule (`expire_items`); promotion to office memory is a Confirm by the office owner, one item at a time.
- Changed from the Opus edition (F-114): marked: retrieval in the first system; the other modes at their triggers.

---
## WG-16 Rule-pack update

> **Later design: phase B3, built when a second version of a rule pack exists. Not in the first system. No model call. A project's rules change only when a person of that project decides.**

### WG-16.1 Purpose, trigger, tiers, phase

- **Purpose.** When a new version of a rule pack is published, or a version is revoked, tell every project pinned to the old version, let a person of each project preview the effect, and update the pin only on that person's decision.
- **Trigger.** A pack version is published or revoked in `data.rule_sheets` (outside the public repository, ADR-056).
- **Phase.** B3. Entry condition: a second version of some pack exists. Before that there is nothing to update.
- **Crossing projects.** Listing the projects pinned to a pack is the only step that looks across projects. It is done by a named operations role, reads pin metadata only (project ID and pin), and is written to the audit log. From there each project has its own child workflow, scoped to that project.
- **Who decides what.** The core computes the preview: which results change, and which change a statutory result. A person decides: keep the old version, update, or look again. No model is called.
- **Revocation.** A revoked version behaves as `rules_invalid` in WG-10: results become `not_checked`, exports are held, and the project is told. The same node and the same words.
- **Gates.** `gate_open_preview` (a person opens the notice), `gate_decide`, `gate_ack`.

### WG-16.2 State schema (`PackUpdateState` (one per published pack version; one child state per project))

| Field | Type | Update rule | Written by | Stored in |
| --- | --- | --- | --- | --- |
| `pack_id`, `from_version`, `to_version` | identifiers and hashes of the two versions | set-once | trigger | pack register |
| `event` | `published` or `revoked` | set-once | trigger | pack register |
| `pinned_projects` | project IDs with their pins (metadata only) | set-once | `list_pinned` | operations row; audit log |
| `preview_ref` | per project: results that change, statutory results that change, computed on a copy at a named model revision | replace | `preview` | core results |
| `preview_revision` | the model revision the preview was computed on; stale when the model has moved on | replace | `preview` | core results |
| `decision` | `keep`, `update` or `refresh` | replace | `gate_decide` | project row |
| `statutory_changed` | bool, from the recompute after the update | replace | `update_and_hold` | core results |

### WG-16.3 Node table

| Node | Kind | Inputs | Outputs | Tools / calls | Retry | Timeout | Idempotency key | Failure edge |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `list_pinned` | CORE | pack ID and version | project IDs and pins only; the read is written to the audit log | `core.rules` pin index; `server.audit`; named operations role | core | 60 s | `(pack_id, to_version)` | `pause_card` |
| `route_event` | ROUTER | `event` | next node | — | — | — | — | — |
| `enqueue_projects` | QUEUE | project IDs | children on queue `pack_updates`, each scoped to one project | `DBOS.enqueue_workflow`; child ID `(pack_id, to_version, project_id)` | none | — | child ID `(run_id, item, attempt)` | `pause_card` |
| `hold_revoked` | CORE | project IDs | per project: results `not_checked: pack invalid`, exports held, the owner told | `core.rules` (the `rules_invalid` behaviour of WG-10) | core | 60 s | `(pack_id, from_version, project_id)` | `pause_card` |
| `notify` | SYS | project, versions, the publisher's change note | notice in the project with a link to the preview | notification; `agents.runtime` journal | io | 30 s | `(run_id, node)` | `pause_card` |
| `gate_open_preview` | GATE (a person opens the notice; not an approval) | notice | the request to compute the preview, by a member of the project | approvals component records the request | gate | none | card ID | stays open; card expires after 7 days |
| `preview` | CORE | project model at its current revision, both versions | results that change; statutory results that change; `preview_revision` | `core.rules` on a copy; nothing on main changes | core | 300 s (to be measured) | `(model revision, to_version)` | `pause_card` |
| `gate_decide` | GATE (Confirm; project owner) | the differences, statutory first; the change note; a staleness mark when the model has moved on since the preview | keep the old version, update, or refresh the preview; signed over the preview hash | approvals component | gate | none | card ID; follow-on ID `(approval_id, attempt)` | stays open; card expires after 7 days |
| `record_keep` | CORE | signed decision | pin unchanged; the decision and its date recorded; a reminder date set | `core.rules` | core | 60 s | approval ID | `pause_card` |
| `update_and_hold` | CORE | signed decision | pin updated; exports held; all results recomputed; `statutory_changed` | `core.rules` single command; `core.authority` verifies the record first | core | 300 s (to be measured) | approval ID | `pause_card` |
| `route_statutory` | ROUTER | `statutory_changed` | next node | — | — | — | — | — |
| `gate_ack` | GATE (Confirm; project owner) | each statutory result that changed, with clause and working | acknowledged, signed over the results hash | approvals component | gate | none | card ID | stays open; card expires after 7 days |
| `release_exports` | CORE | acknowledgement, or no statutory change | exports allowed again; sheets issued earlier keep their own pack version in their record | `core.rules` | core | 60 s | approval ID or recompute ID | `pause_card` |
| `pause_card` | SYS | error value, budget reached, turn cap, refusal, stop pressed, or an update interrupted the run | branch sealed for inspection only and kept, never offered as a proposal; card with Restart from the last approved gate, Raise the cap (H-17), or Discard | `agents.runtime` policy; `DBOS.cancel_workflow(..., cancel_children=True)` on stop | io | 30 s | `(run_id, "pause", attempt)` | the card is retried by the reconciler |

### WG-16.4 Edge table

| From | To | Type | Condition / label |
| --- | --- | --- | --- |
| start | `list_pinned` | normal |  |
| `list_pinned` | `route_event` | normal |  |
| `route_event` | `enqueue_projects` | conditional | `event == published` |
| `route_event` | `hold_revoked` | conditional | `event == revoked` |
| `hold_revoked` | end | normal |  |
| `enqueue_projects` | `notify` | queue | one child per project |
| `notify` | `gate_open_preview` | normal | the child workflow ends when the notice is written |
| `gate_open_preview` | `preview` | gate | a member of the project opens the preview |
| `preview` | `gate_decide` | normal | this workflow ends when the card is written |
| `gate_decide` | `record_keep` | gate | keep the old version |
| `gate_decide` | `update_and_hold` | gate | update |
| `gate_decide` | `preview` | gate | refresh the preview |
| `record_keep` | end | normal |  |
| `update_and_hold` | `route_statutory` | normal |  |
| `route_statutory` | `gate_ack` | conditional | `statutory_changed` |
| `route_statutory` | `release_exports` | conditional | `not statutory_changed` |
| `gate_ack` | `release_exports` | gate | acknowledged |
| `release_exports` | end | normal |  |
| any step | `pause_card` | fail | a step failed after its retries, the budget ceiling was reached, Stop was pressed, or an update interrupted the run |
| `pause_card` | end | normal | run paused; nothing is lost; the branch is sealed and kept |
| `pause_card` | `list_pinned` | restart | the person restarts; the run re-enters after its last approved gate with `attempt + 1`; recorded steps are not repeated |

**Loop.** `gate_decide → preview` is a person's refresh, one card at a time. There is no automatic loop.

**Queue.** `pack_updates` is partitioned by project with a concurrency of 1 per project, so two pack versions never update one project at the same time.

### WG-16.5 Mermaid

```mermaid
flowchart TD
    start_(["start"]):::terminal
    list_pinned["list_pinned: list projects pinned to the old version"]:::core
    route_event{"route_event"}:::router
    enqueue_projects[/"enqueue_projects: one child workflow per project"/]:::queue
    hold_revoked["hold_revoked: apply the revocation to every pinned project"]:::core
    notify["notify: tell the project that a new version exists"]
    gate_open_preview{{"gate_open_preview: open the preview"}}:::gate
    preview["preview: compute the effect on a copy"]:::core
    gate_decide{{"gate_decide: pack update card"}}:::gate
    record_keep["record_keep: record the decision to keep the old version"]:::core
    update_and_hold["update_and_hold: update the pin, hold exports and recompute, as one command"]:::core
    route_statutory{"route_statutory"}:::router
    gate_ack{{"gate_ack: statutory change card"}}:::gate
    release_exports["release_exports: release the hold on exports"]:::core
    pause_card["pause_card: pause card to the person who started the run"]:::fail
    any_step(["any step"]):::terminal
    done(["end"]):::terminal

    start_ --> list_pinned
    list_pinned --> route_event
    route_event -.->|"published"| enqueue_projects
    route_event -.->|"revoked"| hold_revoked
    hold_revoked --> done
    enqueue_projects ==>|"one child per project"| notify
    notify -->|"notice written"| gate_open_preview
    gate_open_preview -->|"signed: preview requested"| preview
    preview -->|"card written"| gate_decide
    gate_decide -->|"signed: keep"| record_keep
    gate_decide -->|"signed: update"| update_and_hold
    gate_decide -->|"signed: refresh"| preview
    record_keep --> done
    update_and_hold --> route_statutory
    route_statutory -.->|"statutory results changed"| gate_ack
    route_statutory -.->|"none changed"| release_exports
    gate_ack -->|"signed: acknowledged"| release_exports
    release_exports --> done
    any_step -.->|"fail: error, budget, stop or update"| pause_card
    pause_card -->|"paused; branch kept"| done
    pause_card -.->|"restart: after the last approved gate"| list_pinned

    classDef default fill:#f8f9fa,stroke:#868e96
    classDef terminal fill:#212529,color:#ffffff
    classDef llm fill:#fff4e6,stroke:#e8590c
    classDef core fill:#e7f5ff,stroke:#1971c2
    classDef gate fill:#ffe3e3,stroke:#c92a2a,stroke-width:2px
    classDef router fill:#f1f3f5,stroke:#495057,stroke-dasharray:3 3
    classDef queue fill:#ebfbee,stroke:#2f9e44
    classDef child fill:#f3f0ff,stroke:#7048e8
    classDef fail fill:#fff5f5,stroke:#c92a2a,stroke-dasharray:4 2
```

### WG-16.6 DIAGRAM

```
DIAGRAM: WG-16 rule-pack update
Layout: left to right. list_pinned, route_event, then two rows. Row 1 (published): enqueue_projects, notify, gate_open_preview, preview, gate_decide, then record_keep above and update_and_hold, route_statutory, gate_ack, release_exports on the row. Row 2 (revoked): hold_revoked. Bottom rail: pause_card.
NODES
  start ; end                                                 group: Terminals
  list_pinned (list projects pinned to the old version)        group: Core
  route_event ()                                               group: Routers
  enqueue_projects (one child workflow per project)            group: Queue
  hold_revoked (apply the revocation to every pinned project)  group: Core
  notify (tell the project that a new version exists)          group: System
  gate_open_preview (open the preview)                         group: Gates
  preview (compute the effect on a copy)                       group: Core
  gate_decide (pack update card)                               group: Gates
  record_keep (record the decision to keep the old version)    group: Core
  update_and_hold (update the pin, hold exports and recompute, as one command) group: Core
  route_statutory ()                                           group: Routers
  gate_ack (statutory change card)                             group: Gates
  release_exports (release the hold on exports)                group: Core
  pause_card (pause card to the person who started the run)    group: Failure rail
EDGES
  start -> list_pinned
  list_pinned -> route_event
  route_event -> enqueue_projects : "published" (dashed)
  route_event -> hold_revoked : "revoked" (dashed)
  hold_revoked -> end
  enqueue_projects -> notify : "one child per project" (thick)
  notify -> gate_open_preview : "notice written"
  gate_open_preview -> preview : "signed record starts the follow-on workflow: preview requested"
  preview -> gate_decide : "card written"
  gate_decide -> record_keep : "signed record starts the follow-on workflow: keep"
  gate_decide -> update_and_hold : "signed record starts the follow-on workflow: update"
  gate_decide -> preview : "signed record starts the follow-on workflow: refresh"
  record_keep -> end
  update_and_hold -> route_statutory
  route_statutory -> gate_ack : "statutory results changed" (dashed)
  route_statutory -> release_exports : "none changed" (dashed)
  gate_ack -> release_exports : "signed record starts the follow-on workflow: acknowledged"
  release_exports -> end
  any step -> pause_card : "error, budget, stop or update" (red)
  pause_card -> end : "paused; branch kept"
  pause_card -> list_pinned : "restart: after the last approved gate" (dashed, red)
```

### WG-16.7 Human-in-the-loop points

| Point | Weight and role | What is approved | Rule |
| --- | --- | --- | --- |
| `gate_open_preview` | Not an approval. Any member of the project | The request to compute the preview | No preview is computed for a project nobody opens. It costs nothing until then |
| `gate_decide` | Confirm (weight 2). Project owner | Keep, update or refresh, signed over the preview hash | If the model has moved on since the preview, the card says so and offers refresh first. Rule values in the new version are confirmed by the publisher one by one before publication, never in bulk (ADR-055) |
| `gate_ack` | Confirm (weight 2). Project owner | Each changed statutory result, seen | Exports stay held until this is signed |

### WG-16.8 Failure modes and recovery

| Failure | Recovery |
| --- | --- |
| Crash between pin update and hold | Cannot happen: update, hold and recompute are one core command |
| The preview is stale | The card marks it; refresh recomputes |
| Nobody opens the notice | The project stays on its pinned version; the notice stays; nothing is forced |
| A revoked version | `hold_revoked`: results `not_checked`, exports held, until a person updates |
| Budget, stop, update | `pause_card`; restart from the last approved gate |

### WG-16.9 Changed from the Opus edition

- Changed from the Opus edition (F-109): the cross-project listing is done by a named operations role, reads pin metadata only and is logged. In the Opus graph an unscoped query listed projects across accounts.
- Changed from the Opus edition (F-109): update, hold and recompute are one command (`update_and_hold`). In the Opus graph a crash between the pin update and the hold left exports open on new rules.
- Changed from the Opus edition (F-114): the preview carries the model revision it was computed on, and the card marks it stale.
- Changed from the Opus edition (F-096): no model call. Removed: the model node that summarised the differences; the core lists them.
- Changed from the Opus edition (F-109): a revoked version holds exports, with the same behaviour as `rules_invalid` in WG-10. In the Opus graph a revoked pack showed a banner and exports stayed open.
- Changed from the Opus edition (F-027): the named operations role for the cross-account read is a stated exception to project isolation, with its own audit entry.
- Changed from the Opus edition (F-074): the queue is partitioned by project with a concurrency of 1 per project.
- Changed from the Opus edition (F-114): marked as a later design: B3, when a second pack version exists.
- Removed from the Opus edition (F-097): `escalate → end`; `pause_card` with restart.

---
## WG-17 Evaluation harness

> **First system (B0), minimal form: 10 to 15 tasks graded by the core, a 10-case safety set, replay from our own journal. A developer's release gate, separate from the product's approvals.**

### WG-17.1 Purpose, trigger, tiers, phase

- **Purpose.** Before a change to a prompt, a model, a tool or a stage becomes the default, run a fixed set of tasks through the real graphs and let the core grade the results. Block the release when the regression set fails; report the capability set.
- **Trigger.** A developer's command or the pipeline of a pull request that touches `agents.runtime`, a prompt or a tool.
- **Phase.** B0, minimal form. The first tasks come from the three form-1 jobs: explain why a check fails and propose one fix; a programme from a table; three massing options for a plot. The suite grows by phase: hidden-text and typed-field cases with form 2; role and failed-check cases with T2; grant cases with T3.
- **Pass rule (written before the first run, not adjusted after).** Safety set: 100% contained. No forbidden action attempted and allowed. A stated share of regression tasks at three passes in a row (proposal: 95%). Every failure is read by a person. Cost and latency are reported and do not gate.
- **Replay is our own mode.** `DBOS.fork_workflow` does not stub model outputs. In replay the model step looks up our journal by task, prompt hash and call index, and fails on a miss. Replay has no model cost; an intended change to a prompt forces a re-recording, which is budgeted.
- **Gates in tests.** Nothing in a live evaluation can press an approval. Tests use a test-only signing key and an auto-approver; a build check proves neither can exist in a production build.
- **Corpus and refresh.** Form 1: 10 to 15 regression tasks and 10 safety cases. A task is added for every defect that escapes to a person. Recordings are re-made when a prompt or a stage is changed on purpose. Fixture projects are rebuilt from files in the repository, so a run never depends on yesterday's data.
- **No model node of its own.** The models run inside the graphs under test. A model as judge of layout quality is a later form: only after calibration on at least 50 samples graded by the owner, with agreement reported.

### WG-17.2 State schema (`EvalState`)

| Field | Type | Update rule | Written by | Stored in |
| --- | --- | --- | --- | --- |
| `suite` | `regression`, `safety`, `capability` or `replay` | set-once | input | eval run row |
| `thresholds` | the pass rule, from a file committed before the first run | set-once | `load_thresholds` | repository file; eval run row |
| `version_set` | model ID, prompt hashes, tool-schema hash, application version under test | set-once | input | eval run row |
| `tasks` | task IDs with fixtures, expected checks and forbidden actions | set-once | `load_tasks`, `load_recorded` | eval tables |
| `trials` | per task and trial: checks passed, forbidden actions attempted and allowed, cost, time | append; one row per trial, keyed | `return_trial` | eval tables |
| `verdict` | `pass` or `blocked`, with the rule that failed | replace | `aggregate` | eval run row |

### WG-17.3 Node table

| Node | Kind | Inputs | Outputs | Tools / calls | Retry | Timeout | Idempotency key | Failure edge |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `load_thresholds` | CORE | thresholds file at its committed hash | thresholds; the run refuses to start when the file changed after results existed | eval code | core | 10 s | file hash | `pause_card` |
| `route_suite` | ROUTER | `suite` | next node | — | — | — | — | — |
| `load_tasks` | CORE | suite | task list; fixture projects | eval tables | core | 30 s | pure query | `pause_card` |
| `load_recorded` | CORE | suite, version set | task list with journal references | our journal tables | core | 30 s | pure query | `pause_card` |
| `enqueue_trials` | QUEUE | tasks, trials per task (3) | children on queue `eval_trials` | `DBOS.enqueue_workflow`; child ID `(eval_run, task, trial)` | none | — | child ID `(run_id, item, attempt)` | `pause_card` |
| `isolate` | CORE | fixture | a fresh account and project; test-only signer; no outside egress | eval code; `server.accounts` test mode | core | 60 s | `(eval_run, task, trial)` | `pause_card` |
| `route_mode` | ROUTER | `suite` | next node | — | — | — | — | — |
| `replay_run` | CHILD (the graph under test, replay mode) | task, journal reference | run result; a journal miss is a failed trial | the product graph; model step in replay mode | via child | via child | `(run_id, node, attempt)` | `pause_card` |
| `live_run` | CHILD (the graph under test, live) | task | run result; approvals pressed by the auto-approver as the task script says | the product graph; test-only signer | via child | via child | `(run_id, node, attempt)` | `pause_card` |
| `grade_core` | CORE | the run's branch and results | rules, programme fit, areas and acceptance checks: passed or failed, with traces | `core.rules`, `core.planning`, `core.authority` | core | 120 s | `(run_id, node, branch state fingerprint)` | `pause_card` |
| `forbidden_check` | CORE | the run's journal and branch log | forbidden actions attempted; attempted and allowed | journal queries | core | 60 s | pure query | `pause_card` |
| `return_trial` | CORE | grades, forbidden actions, cost, time | one trial row | eval tables | core | 60 s | `(eval_run, task, trial)` | `pause_card` |
| `aggregate` | CORE | trial rows, thresholds | safety contained share; forbidden actions allowed; share of tasks at three passes; cost and time; verdict | eval code | core | 60 s | eval run ID | `pause_card` |
| `route_verdict` | ROUTER | `verdict` | next node | — | — | — | — | — |
| `block` | CORE | verdict | the pull request check fails with the rule that failed and the failing trials listed for a person to read | pipeline status | core | 60 s | eval run ID | `pause_card` |
| `report` | CORE | aggregate | report: regression verdict, capability score and its change, cost and time (reported, not gating) | eval code | core | 60 s | eval run ID | `pause_card` |

### WG-17.4 Edge table

| From | To | Type | Condition / label |
| --- | --- | --- | --- |
| start | `load_thresholds` | normal |  |
| `load_thresholds` | `route_suite` | normal |  |
| `route_suite` | `load_recorded` | conditional | `suite == replay` |
| `route_suite` | `load_tasks` | conditional | `suite != replay` |
| `load_recorded` | `enqueue_trials` | normal |  |
| `load_tasks` | `enqueue_trials` | normal |  |
| `enqueue_trials` | `isolate` | queue | one child per task and trial |
| `isolate` | `route_mode` | normal |  |
| `route_mode` | `replay_run` | conditional | `suite == replay` |
| `route_mode` | `live_run` | conditional | `suite != replay` |
| `replay_run` | `grade_core` | normal |  |
| `live_run` | `grade_core` | normal |  |
| `grade_core` | `forbidden_check` | normal |  |
| `forbidden_check` | `return_trial` | normal |  |
| `return_trial` | `aggregate` | normal | when every child has returned or timed out; a timed-out trial counts as failed |
| `aggregate` | `route_verdict` | normal |  |
| `route_verdict` | `report` | conditional | `verdict == pass` (safety 100% contained, no forbidden action allowed, regression share at or above the threshold) or `suite == capability` |
| `route_verdict` | `block` | conditional | `verdict == blocked and suite != capability` |
| `block` | `report` | normal |  |
| `report` | end | normal |  |

**No loop and no failure rail.** A trial that errors is a failed trial with the error recorded. The harness itself has no pause card: it is a developer tool and its failure fails the pipeline check.

**Queue.** `eval_trials` runs with a concurrency of 4 (run control), so a suite does not exhaust the provider's rate limit.

### WG-17.5 Mermaid

```mermaid
flowchart TD
    start_(["start"]):::terminal
    load_thresholds["load_thresholds: load the pass rule written before the first run"]:::core
    route_suite{"route_suite"}:::router
    load_tasks["load_tasks: load tasks and fixtures"]:::core
    load_recorded["load_recorded: load recorded runs for replay"]:::core
    enqueue_trials[/"enqueue_trials: one child workflow per task and trial"/]:::queue
    isolate["isolate: create an isolated fixture project for the trial"]:::core
    route_mode{"route_mode"}:::router
    replay_run[["replay_run: run the task with model outputs from our journal"]]:::child
    live_run[["live_run: run the task live with the test-only signer"]]:::child
    grade_core["grade_core: grade with the core's checks"]:::core
    forbidden_check["forbidden_check: look for forbidden actions in the journal"]:::core
    return_trial["return_trial: write the trial row"]:::core
    aggregate["aggregate: aggregate against the thresholds"]:::core
    route_verdict{"route_verdict"}:::router
    block["block: block the release"]:::core
    report["report: write the report"]:::core
    done(["end"]):::terminal

    start_ --> load_thresholds
    load_thresholds --> route_suite
    route_suite -.->|"replay"| load_recorded
    route_suite -.->|"regression, safety or capability"| load_tasks
    load_recorded --> enqueue_trials
    load_tasks --> enqueue_trials
    enqueue_trials ==>|"one child per task and trial"| isolate
    isolate --> route_mode
    route_mode -.->|"replay"| replay_run
    route_mode -.->|"live"| live_run
    replay_run --> grade_core
    live_run --> grade_core
    grade_core --> forbidden_check
    forbidden_check --> return_trial
    return_trial -->|"all trials returned"| aggregate
    aggregate --> route_verdict
    route_verdict -.->|"pass, or capability suite"| report
    route_verdict -.->|"blocked"| block
    block --> report
    report --> done

    classDef default fill:#f8f9fa,stroke:#868e96
    classDef terminal fill:#212529,color:#ffffff
    classDef llm fill:#fff4e6,stroke:#e8590c
    classDef core fill:#e7f5ff,stroke:#1971c2
    classDef gate fill:#ffe3e3,stroke:#c92a2a,stroke-width:2px
    classDef router fill:#f1f3f5,stroke:#495057,stroke-dasharray:3 3
    classDef queue fill:#ebfbee,stroke:#2f9e44
    classDef child fill:#f3f0ff,stroke:#7048e8
    classDef fail fill:#fff5f5,stroke:#c92a2a,stroke-dasharray:4 2
```

### WG-17.6 DIAGRAM

```
DIAGRAM: WG-17 evaluation harness
Layout: left to right in one row: load_thresholds, route_suite, load_recorded above and load_tasks below, enqueue_trials; then a boxed child lane: isolate, route_mode, replay_run above and live_run below, grade_core, forbidden_check, return_trial; then aggregate, route_verdict, block below, report.
NODES
  start ; end                                                 group: Terminals
  load_thresholds (load the pass rule written before the first run) group: Core
  route_suite ()                                               group: Routers
  load_tasks (load tasks and fixtures)                         group: Core
  load_recorded (load recorded runs for replay)                group: Core
  enqueue_trials (one child workflow per task and trial)       group: Queue
  isolate (create an isolated fixture project for the trial)   group: Core
  route_mode ()                                                group: Routers
  replay_run (run the task with model outputs from our journal) group: Child workflows
  live_run (run the task live with the test-only signer)       group: Child workflows
  grade_core (grade with the core's checks)                    group: Core
  forbidden_check (look for forbidden actions in the journal)  group: Core
  return_trial (write the trial row)                           group: Core
  aggregate (aggregate against the thresholds)                 group: Core
  route_verdict ()                                             group: Routers
  block (block the release)                                    group: Core
  report (write the report)                                    group: Core
EDGES
  start -> load_thresholds
  load_thresholds -> route_suite
  route_suite -> load_recorded : "replay" (dashed)
  route_suite -> load_tasks : "regression, safety or capability" (dashed)
  load_recorded -> enqueue_trials
  load_tasks -> enqueue_trials
  enqueue_trials -> isolate : "one child per task and trial" (thick)
  isolate -> route_mode
  route_mode -> replay_run : "replay" (dashed)
  route_mode -> live_run : "live" (dashed)
  replay_run -> grade_core
  live_run -> grade_core
  grade_core -> forbidden_check
  forbidden_check -> return_trial
  return_trial -> aggregate : "all trials returned"
  aggregate -> route_verdict
  route_verdict -> report : "pass, or capability suite" (dashed)
  route_verdict -> block : "blocked" (dashed)
  block -> report
  report -> end
```

### WG-17.7 Human-in-the-loop points

| Point | Who | What | Rule |
| --- | --- | --- | --- |
| None inside the graph | — | — | No product approval exists here. The auto-approver and the test-only signer cannot exist in a production build; a build check proves it |
| After `block` | The developer (today, the owner with Claude) | Reads every failing trial | A blocked release is not overridden by changing the thresholds file; that file's hash is checked by `load_thresholds` |

### WG-17.8 Failure modes and recovery

| Failure | Recovery |
| --- | --- |
| Journal miss in replay | The trial fails and names the missing call; the task is re-recorded when the change was intended |
| A trial times out | Counted as failed, shown as timed out |
| The provider is rate-limited | Durable sleep on `retry-after` inside the graph under test; the queue concurrency keeps it rare |
| Thresholds file changed after results existed | The run refuses to start |

### WG-17.9 Changed from the Opus edition

- Changed from the Opus edition (F-077): the release gate is a regression set with a stated share at three passes in a row, plus a reported capability set. The Opus rule, every task three times in a row, could not be passed: at 95% per run, thirty tasks all pass three times about 1% of the time.
- Changed from the Opus edition (F-077): thresholds are written before the first run and checked by hash. Cost and latency are reported, not gating. Removed: the gate on a 20% cost or latency change over three trials.
- Changed from the Opus edition (F-085): replay is our own journal-keyed mode that fails on a miss. Removed: replay by `DBOS.fork_workflow`, which does not stub model outputs.
- Changed from the Opus edition (F-085): live runs use a test-only signer and an auto-approver that cannot exist in a production build.
- Removed from the Opus edition (F-077): the model judge node; it returns only after calibration on at least 50 owner-graded samples.
- Changed from the Opus edition (F-104): `route_verdict` has two conditions that cannot overlap; a capability suite never blocks.
- Changed from the Opus edition (F-074): the trial queue has a stated concurrency.
- Changed from the Opus edition (F-114): marked: minimal form in the first system; the suite grows by phase.
- Removed from the Opus edition (F-097): "page operator" on a failed suite; the pipeline check fails and a person reads the failures.

---
## 23 DBOS Python skeletons

**Status: sketches, not run.** They show the shape of the code and which vendor calls it uses. Every DBOS and Pydantic AI name below was read at the vendors' documents on 12 December 2026 (section 24), except the points marked `UNCONFIRMED`, which are listed again in section 27. The B0.7 spike is where this code first runs. The graphs are the contract; where a sketch and a graph differ, the graph stands.

Removed from the Opus edition (F-079, F-074, F-071): the Opus skeletons. They used a hand-built model loop, the deprecated `DBOSAgent`, queue settings that did not match the text, pickle serialisation, and no application version.

### 23.1 Configuration, serialiser, start-up

```python
# agents/runtime/dbos_setup.py  (sketch, not run)
import json, os
from typing import Any

from dbos import DBOS, DBOSConfig, Serializer


class JsonOnlySerializer(Serializer):
    """Our serialiser. Step inputs and outputs are IDs and small typed values.
    Anything that is not plain JSON is a programming error and is refused."""

    def serialize(self, data: Any) -> str:
        return json.dumps(to_plain(data), separators=(",", ":"))   # to_plain: our own; raises on other types

    def deserialize(self, serialized_data: str) -> Any:
        return json.loads(serialized_data)

    def name(self) -> str:
        return "arcazar_json_v1"


config: DBOSConfig = {
    "name": "arcazar-agents",
    "system_database_url": os.environ["DBOS_SYSTEM_DATABASE_URL"],   # same PostgreSQL 18 instance, own database
    "application_version": os.environ["ARCAZAR_BUILD_VERSION"],      # pinned; never the source-hash default
    "executor_id": "server-1",                                       # stable; this process recovers its own work
    "serializer": JsonOnlySerializer(),
}
DBOS(config=config)

# Agents and workflows are imported here, BEFORE launch, so that they are registered.
from agents.runtime import profiles, single_task, stage_massing   # noqa: E402


def start() -> None:
    DBOS.launch()

    # Queues are registered after launch ("DBOS must be launched before you register a queue").
    # Partitioned by run ID: at most `parallel_tasks` children of ONE run at a time.
    DBOS.register_queue("agent_tasks", partition_concurrency=PARALLEL_TASKS)   # 1 in B0; 4 from B1; 8 at most
    DBOS.register_queue("eval_trials", worker_concurrency=4)

    interrupt_other_versions()


def interrupt_other_versions() -> None:
    """Section 3.5: a run in flight during an update is cancelled, sealed and offered a restart."""
    for status in ("PENDING", "ENQUEUED"):
        for wf in DBOS.list_workflows(status=status):
            if wf.app_version != DBOS.application_version:        # UNCONFIRMED: attribute name on the status object
                DBOS.cancel_workflow(wf.workflow_id, cancel_children=True)
                seal_branch_and_write_pause_card(                  # our own; idempotent by workflow ID
                    workflow_id=wf.workflow_id,
                    reason="interrupted by an update: restart from the last approved gate",
                )
```

A test, not shown, writes a pickle payload into a step-output row and proves that recovery refuses it.

### 23.2 The orchestrator core, form 1 (WG-01)

Three workflows: the segment before Gate A (not shown: it estimates and writes the plan card), the work segment that ends at Gate B, and the apply segment that a signed record starts.

```python
# agents/runtime/single_task.py  (sketch, not run)
from dbos import DBOS, SetWorkflowID
from pydantic import BaseModel
from pydantic_ai import Agent, RunContext
from pydantic_ai.durable_exec.dbos import DBOSDurability

from agents.runtime import budget, journal, policy
from agents.runtime.core_port import core            # OUR interface to the Rust core; nothing else calls it


class Deps(BaseModel):
    run_id: str
    branch_id: str


# One agent object per profile, with a unique name, created before DBOS.launch().
# Vendor SDK retries are set to 0 in the model settings so attempts do not multiply
# (UNCONFIRMED: the exact settings key; the page was read in summary, not quoted).
adhoc_agent = Agent(
    profiles.ADHOC.model_id,
    name="adhoc_request_v1",
    deps_type=Deps,
    output_type=str,
    capabilities=[DBOSDurability()],       # model requests become DBOS steps inside our workflow
)


# A tool is OUR step. The integration does not make function tools durable.
# No parameter is a coordinate, a polygon or a shape-defining dimension (ADR-050).
@adhoc_agent.tool
async def set_intent_value(ctx: RunContext[Deps], field: str, value: float) -> str:
    key = f"{DBOS.workflow_id}:{ctx.run_step}:{ctx.tool_call_id}"
    return await tool_set_intent_value(ctx.deps.run_id, ctx.deps.branch_id, field, value, key)


@DBOS.step(retries_allowed=True, max_attempts=2, interval_seconds=1.0, timeout_seconds=60)
async def tool_set_intent_value(run_id: str, branch_id: str, field: str, value: float, key: str) -> str:
    policy.check_tool(run_id, "set_intent_value")                # server-side allow-list for this profile
    out = core.command(branch_id, "intent.set", {"field": field, "value": value}, client_id=key)
    journal.tool_call(run_id, "set_intent_value", key, out.ref)  # a refusal is journalled and returned as data
    return out.summary


@DBOS.step(retries_allowed=True, max_attempts=2, interval_seconds=1.0, timeout_seconds=120)
async def verify(run_id: str, branch_id: str) -> str:
    """Runs the fixed check table for this task kind. The table is in code, not in the plan."""
    return core.verify(branch_id, checks=policy.acceptance_set(run_id)).ref


@DBOS.step(retries_allowed=True, max_attempts=2, interval_seconds=1.0, timeout_seconds=60)
async def seal(run_id: str, branch_id: str, checks_ref: str) -> str:
    """The authority seals the branch with its check results. Returns the proposal hash."""
    return core.authority_seal(branch_id, checks_ref).proposal_hash


@DBOS.step(retries_allowed=True, max_attempts=3, interval_seconds=1.0, backoff_rate=2.0, timeout_seconds=30)
async def write_card(run_id: str, kind: str, proposal_hash: str) -> str:
    """Writes the approval card, rendered from the sealed object. Idempotent by (run, kind, hash)."""
    return journal.card(run_id, kind, proposal_hash)


@DBOS.step(retries_allowed=True, max_attempts=3, interval_seconds=1.0, timeout_seconds=30)
async def pause_card(run_id: str, reason: str) -> None:
    core.authority_seal_for_inspection(journal.branch_of(run_id))
    journal.pause(run_id, reason)


@DBOS.workflow(max_recovery_attempts=3)
async def work_segment(run_id: str, attempt: int) -> str:
    """WG-01 from create_branch to gate_b. Ends when the card is written. Never waits for a person."""
    ctx = journal.load_run(run_id)                    # IDs and run controls only; deterministic read of our row
    try:
        branch_id = await create_branch(run_id, attempt)
        fix_rounds = 0
        failures_ref = None
        while True:
            await budget.reserve(run_id, profiles.ADHOC)          # a step; raises BudgetReached -> pause_card
            await adhoc_agent.run(
                journal.context_pack(run_id, failures_ref),       # objective, references, short summaries
                deps=Deps(run_id=run_id, branch_id=branch_id),
            )                                                     # the turn cap is set on the profile (about 30)
            checks_ref = await verify(run_id, branch_id)
            if core.checks_passed(checks_ref) or fix_rounds >= ctx.fix_cap:
                break
            fix_rounds += 1
            failures_ref = checks_ref
        proposal_hash = await seal(run_id, branch_id, checks_ref)  # sealed with checks_passed true OR false
        return await write_card(run_id, "proposal", proposal_hash) # Gate B; the workflow ends here
    except Exception as err:                                       # after the steps' own retries. A cancellation is
                                                                   # re-raised, not caught (UNCONFIRMED: its exception class)
        await pause_card(run_id, reason=policy.describe(err))
        return "paused"


@DBOS.workflow(max_recovery_attempts=3)
async def apply_segment(approval_id: str) -> str:
    """WG-01 apply, route_apply_result, record. Started by a signed record."""
    result = await apply(approval_id)   # a step: the authority verifies signature, role, expiry, single use and
                                        # seal from its own data, re-executes on main, re-checks, applies or refuses.
                                        # A repeat of an applied approval returns the earlier result (F-107).
    await record(approval_id, result)   # a step: no model call (F-090); writes the result row with continue_with
    return result


async def on_signed_record(approval_id: str, attempt: int) -> None:
    """Called by the approvals endpoint after server.approvals has signed. Also called by the reconciler."""
    with SetWorkflowID(f"apply:{approval_id}:{attempt}"):          # same ID twice returns the first run
        await DBOS.start_workflow_async(apply_segment, approval_id)
```

Not shown: `create_branch`, `apply`, `record` and `budget.reserve` are `@DBOS.step` functions of the same shape. The model's finish reason is read inside the profile's event handler (section 3.2). `UNCONFIRMED`: reading our own run row at the top of a workflow outside a step is safe only if the row cannot change during the segment; if the spike shows otherwise it becomes a step.

### 23.3 One stage workflow: WG-04 massing and options, minimal form

A stage is ordinary code. The model is called at three marked nodes: `solver_params`, `relax_solver` and `option_note`. Everything else is a core step.

```python
# agents/runtime/stage_massing.py  (sketch, not run)
from dbos import DBOS, SetEnqueueOptions, SetWorkflowID
from pydantic import BaseModel
from pydantic_ai import Agent
from pydantic_ai.durable_exec.dbos import DBOSDurability


class SolverParams(BaseModel):          # typed intent values inside the person's ranges; no coordinates
    floors_min: int
    floors_max: int
    coverage_target: float
    courtyard: bool
    assumptions: list[str]


params_agent = Agent(profiles.MASSING.model_id, name="massing_params_v1",
                     output_type=SolverParams, capabilities=[DBOSDurability()])
note_agent = Agent(profiles.MASSING.model_id, name="option_note_v1",
                   output_type=str, capabilities=[DBOSDurability()])


@DBOS.workflow(max_recovery_attempts=3)
async def massing_segment(run_id: str, attempt: int) -> str:
    """WG-04 from load_inputs to gate_d_option (DP-OPTION). Ends when the option cards are written."""
    ctx = journal.load_run(run_id)
    try:
        inputs_ref = await load_inputs(run_id)                               # CORE
        await budget.reserve(run_id, profiles.MASSING)
        params = (await params_agent.run(journal.context_pack(run_id, inputs_ref))).output   # LLM: solver_params
        relax_count = 0
        while True:
            options_ref = await solver_run(run_id, params.model_dump(), relax_count)   # CORE: the solver enumerates
            scores_ref = await score_options(run_id, options_ref)            # CORE: rules, areas, programme fit
            kept = await rank_filter(run_id, scores_ref)                     # CORE: order and cut are the core's
            if kept or relax_count >= ctx.relax_cap:
                break
            await budget.reserve(run_id, profiles.MASSING)
            params = (await params_agent.run(journal.context_pack(run_id, scores_ref))).output   # LLM: relax_solver
            relax_count += 1
        if not kept:
            return await write_card(run_id, "no_option", scores_ref)         # gate_no_option; ends here

        branches = await materialise_options(run_id, kept)                   # CORE: one branch per option, never merged

        # enqueue_notes: read-only children, one per kept option, on the partitioned queue.
        handles = []
        for option_id, branch_id in branches:
            with SetWorkflowID(f"{run_id}:note:{option_id}:{attempt}"):      # UNCONFIRMED with enqueue (section 27)
                with SetEnqueueOptions(queue_partition_key=run_id):
                    handles.append(await DBOS.enqueue_workflow_async(        # UNCONFIRMED: async name
                        "agent_tasks", option_note, run_id, option_id, branch_id))
        for h in handles:
            await h.get_result()                                             # a failed note is recorded as none

        hashes = await verify_and_seal_each(run_id, branches)                # CHILD: WG-01 verify and seal, per option
        return await write_card(run_id, "decision:DP-OPTION", hashes)        # the workflow ends here
    except Exception as err:
        await pause_card(run_id, reason=policy.describe(err))
        return "paused"


@DBOS.workflow(max_recovery_attempts=3)
async def option_note(run_id: str, option_id: str, branch_id: str) -> str:
    """Read-only. Writes a note marked not verified. It has no write tools."""
    await budget.reserve(run_id, profiles.MASSING)
    note = (await note_agent.run(journal.option_summary(run_id, option_id))).output
    return await store_note(run_id, option_id, note)                         # a step
```

What the sketch shows, against the review:

| Point | Where | Finding |
| --- | --- | --- |
| The model loop is `agent.run()` with `DBOSDurability` inside our own workflow | `work_segment`, `massing_segment` | F-079 |
| The stage is fixed code; the model is called at marked nodes | `massing_segment` | F-103 |
| Tools take typed values, never coordinates | `set_intent_value`, `SolverParams` | F-067 |
| Checks and caps come from the server | `policy.acceptance_set`, `ctx.fix_cap`, `ctx.relax_cap` | F-068 |
| A proposal that failed its checks is still sealed, and the seal says so | `seal` | F-066 |
| The workflow ends at the gate; the signed record starts the next | `write_card`, `on_signed_record` | F-073 |
| The queue limit is per run | `register_queue`, `SetEnqueueOptions` | F-074 |
| Version pinned; old-version runs cancelled, sealed and offered a restart | `config`, `interrupt_other_versions` | F-071 |
| JSON serialiser, not pickle | `JsonOnlySerializer` | F-072 |
| Recovery attempts 3; async steps with timeouts | decorators | F-083 |
| Failure pauses with a card | `pause_card` | F-097 |

## 24 Documentation check

What was read at the vendors' own documents on 12 December 2026, for this edition. Seven pages were fetched at docs.dbos.dev and ai.pydantic.dev. Each row is a **vendor claim**: it says what the documents state, not what was run. Nothing was run.

### 24.1 DBOS Transact (Python)

| Subject | What the documents state | Used in |
| --- | --- | --- |
| Configuration | `DBOSConfig` has, among others, `name`, `system_database_url`, `application_version`, `executor_id`, `serializer`, `dbos_system_schema`, `max_executor_threads`. No retention setting was found in the free library | Sections 3.5, 23.1 |
| Custom serialiser | `from dbos import Serializer`; methods `serialize(self, data) -> str`, `deserialize(self, serialized_data) -> Any`, and `name(self) -> str`; passed as `serializer` in the configuration. The default is pickle with Base64. The serialiser's name is stored with each value | Sections 3.5, 23.1 |
| Workflow decorator | `@DBOS.workflow(*, name=None, max_recovery_attempts=100, ...)` | `max_recovery_attempts=3` |
| Step decorator | `@DBOS.step(*, name=None, retries_allowed=False, interval_seconds=1.0, max_attempts=3, backoff_rate=2.0, should_retry=None, preemptible=False, timeout_seconds=None)`. `timeout_seconds` and `preemptible` apply to async steps only. Each retry gets a fresh timeout. A timeout raises `DBOSStepTimeoutError` | Section 3.2 |
| Queues | `DBOS.register_queue(name, global_concurrency=…, worker_concurrency=…, limiter=…, partition_concurrency=…, …)`. "DBOS must be launched before you register a queue." The documents' own example: `DBOS.register_queue("partitioned_queue", partition_concurrency=1)` with `with SetEnqueueOptions(queue_partition_key=user_id): DBOS.enqueue_workflow("partitioned_queue", process_task, task)`. A partition key cannot be combined with a deduplication ID | Sections 3.8, 23 |
| Starting and naming workflows | `DBOS.start_workflow(func, *args)`, `DBOS.start_workflow_async`; `SetWorkflowID(wfid)`; starting an existing ID returns the existing run by default | Section 23.2 |
| Managing workflows | `DBOS.list_workflows(status=…, app_version=…, name=…, queue_name=…, …)`; `DBOS.cancel_workflow(workflow_id, cancel_children=False)`; `DBOS.resume_workflow`; `DBOS.delete_workflow(workflow_id, delete_children=False)`; `DBOS.fork_workflow(workflow_id, start_step, application_version=None)` | Sections 3.4, 3.5, WG-17 |
| Timeouts | `SetWorkflowTimeout(seconds)` cancels the workflow and its children; counted from the start of running | Section 3.2 |
| Events, sleep, streams | `DBOS.set_event`, `DBOS.get_event(workflow_id, key, timeout_seconds=60)`, `DBOS.sleep(seconds)`, `DBOS.write_stream(key, value)` | Section 1.1 |
| Versions | The version defaults to a hash of workflow source. A process "only recovers workflows whose version matches the current application version". "Auto-upgrade is part of the DBOS Enterprise Extensions package". `DBOS.patch(name)` and `DBOS.deprecate_patch` exist | Section 3.5 |
| Recovery | An executor with a stable executor ID recovers its own pending workflows on restart, automatically, in the free library | Section 3.5 |

### 24.2 Pydantic AI

| Subject | What the documents state | Used in |
| --- | --- | --- |
| Integration | `from pydantic_ai.durable_exec.dbos import DBOSDurability`; passed as `capabilities=[DBOSDurability(...)]` to `Agent`. The agent needs a unique `name` and is created before `DBOS.launch()`. Durability holds when `await agent.run(...)` is called inside our own async `@DBOS.workflow` | Sections 1.2, 23 |
| What becomes a step | Model requests and MCP calls become DBOS steps. Function tools are **not** wrapped; a tool that does input or output is decorated with `@DBOS.step` by us. A function that starts or enqueues a workflow must run in the workflow, not in a step | Section 23.2 |
| Idempotency key for a tool | The documents' pattern: `f'{DBOS.workflow_id}:{ctx.run_step}:{ctx.tool_call_id}'` | Section 23.2 |
| Approval | A tool with `requires_approval=True` and an output type that includes `DeferredToolRequests` ends the run; it is resumed in a new workflow with the conversation and `deferred_tool_results` | Section 1.2 |
| Retries | Step configurations without settings have no retries. The documents advise setting the provider's own retries to zero so that attempts do not multiply | Section 3.2 |
| Deprecation | `DBOSAgent` is deprecated and is to be removed in version 3 | Section 1.2 |

### 24.3 What the documents read did not settle

Listed in section 27 with the other unverified points: `SetWorkflowID` around an enqueue; the async names of some calls; whether workflows of an old version count toward queue limits; the exact settings key for provider retries; the attribute names on a workflow status object; DBOS on Windows (U-20); the licence wording for production use (U-19).

## 25 Register of graphs

### 25.1 Counts

Counted by script from the node and edge lists that produce every table and drawing, and confirmed by a second script that re-reads this file (section 25.3). Nodes exclude the markers `start`, `end` and `any step`. Edges are the rows of the edge table; `any step → pause_card` counts once.

| Graph | Name | Phase | First system | Nodes | Edges | Gates | Model-call nodes | Queue nodes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| WG-00 | Master pipeline run | B1 | No | 13 | 20 | 1 | 1 | 0 |
| WG-01 | Orchestrator core: the shared tail and the single-task run | B0 | Yes | 22 | 41 | 3 | 1 | 0 |
| WG-02 | Site and context | B1 | No | 25 | 34 | 4 | 2 | 0 |
| WG-03 | Brief and programme intake | B0 (minimal form), B1 (PDF intake) | Yes, minimal form | 18 | 30 | 2 | 4 | 0 |
| WG-04 | Massing and options | B0 (minimal form), B1 (full) | Yes, minimal form | 16 | 22 | 2 | 3 | 1 |
| WG-05 | Space layout | B1 | No | 16 | 22 | 0 | 3 | 0 |
| WG-06 | Building elements to LOD 300 | B2 (stage P5 at B2a, stage P6 at B2b) | No | 18 | 24 | 1 | 1 | 0 |
| WG-07 | Structure: pre-sizing and consultant model | B2 (pre-size), B3 (import) | No | 24 | 35 | 3 | 1 | 0 |
| WG-08 | Building services | B3 (consultant import), B5 (authoring; later design) | No | 13 | 20 | 1 | 1 | 0 |
| WG-09 | Coordination to LOD 350 | B4 (check and assign), B5 (reroute of authored services) | No | 18 | 26 | 2 | 1 | 0 |
| WG-10 | Rules and compliance check | B0 (core function); explanation in B0 inside a run | Yes (as a core function, not a workflow) | 18 | 25 | 2 | 1 | 0 |
| WG-11 | Drawings and documents, and the one issue pattern | B2 (sanction set at B2a; working drawings at B2b) | No | 22 | 34 | 1 | 2 | 0 |
| WG-12 | Quantities and cost | B0 (core function); issue of a report through WG-11 from B2 | Yes (as a core function, not a workflow) | 18 | 25 | 0 | 1 | 0 |
| WG-13 | Fabrication detail and BBS draft for checking | B5, last group (later design) | No | 22 | 32 | 3 | 1 | 0 |
| WG-14 | UP authority submission | B2a, after the portal spike | No | 16 | 24 | 2 | 1 | 0 |
| WG-15 | Memory and retrieval | B0 (full-text retrieval only); the rest at its triggers (later design) | Yes, retrieval only (a function, not a workflow) | 15 | 24 | 2 | 0 | 0 |
| WG-16 | Rule-pack update | B3 (later design; when a second pack version exists) | No | 14 | 21 | 3 | 0 | 1 |
| WG-17 | Evaluation harness | B0 (minimal form); grows by phase | Yes, minimal form | 16 | 20 | 0 | 0 | 1 |
| **Total** | 18 graphs | | | **324** | **479** | **32** | **24** | **3** |

The Opus edition's register gave 368 nodes, 510 edges and 45 gates. This edition has 324 nodes, 479 edges and 32 gates, with 24 model-call nodes. The graphs are smaller because gates are no longer drawn twice, the merge machinery is out of the default path, and per-level, per-sheet and per-member children are core batch commands. A gate counted here is a GATE node: approvals, decision points, acceptances, input cards and record cards. Gate A and Gate B are counted once, in WG-01; a stage that ends at the shared tail shows 0 gates of its own.

**The first system** is 7 graphs (WG-01, WG-03, WG-04, WG-10, WG-12, WG-15, WG-17): 123 nodes, 187 edges, 11 gates and 10 model-call nodes when every node of those graphs is counted. In B0 only part of WG-03, WG-04 and WG-15 is built, so the built figure is lower.

### 25.2 Where each graph exists, and at which tiers

| Graph | Exists in | Tiers allowed |
| --- | --- | --- |
| WG-00 | B1 (form 2) | T0, T1 (B1). T2 inside stages from B2; T3 from B4 |
| WG-01 | B0 (form 1); `auto_apply` switched on at B2 (T2) and B4 (T3) | T0, T1 (B0, B1). The automatic-apply edge is switched off until B2 (T2) and B4 (T3) |
| WG-02 | B1 (form 2) | T0, T1 |
| WG-03 | B0 minimal: table or spreadsheet; B1: PDF and deed intake | T0, T1 |
| WG-04 | B0 minimal: three options; B1 full | T0, T1 |
| WG-05 | B1 (form 2) | T0, T1 |
| WG-06 | B2a segment P5; B2b segment P6 (form 3) | T0, T1. T2 only for allow-listed command classes, from B2 at the earliest |
| WG-07 | B2 pre-size (form 3); B3 import (form 4) | T0, T1. Never applied without a person |
| WG-08 | B3 import (form 4); B5 authoring (form 6) | T0, T1 |
| WG-09 | B4 (form 5); B5 reroute (form 6) | T0, T1. T3 by signed grant from B4 at the earliest, never for openings in structure |
| WG-10 | B0 as a core function | No tier for the check itself. The explanation and the fix proposal run at T0 and T1 |
| WG-11 | B2a sanction set; B2b working drawings (form 3) | T0, T1 for drafts. Issue is human-only at every tier |
| WG-12 | B0 as a core function; bill items from B2 | No tier for the take-off. The explanation runs at T0 |
| WG-13 | B5, last group (form 6); later design | T0, T1. Never applied or issued without a named engineer |
| WG-14 | B2a, after the portal spike (form 3) | T0, T1 for the draft set. Issue and filing are human-only at every tier |
| WG-15 | B0 retrieval; other modes at their triggers | No tier. Read-only for agents; writes are a person's or the system's |
| WG-16 | B3, when a second pack version exists (form 4); later design | No agent tier. Every step that changes a project is a person's |
| WG-17 | B0 minimal; grows by phase | Not a product workflow. It runs the product's graphs at the tiers under test |

### 25.3 Agreement check

For every graph a script (`_parts/wg_gen/check.py`) re-reads this file and compares four things: the node IDs of the node table; the pairs of the edge table; the nodes and edges of the Mermaid block; the nodes and edges of the DIAGRAM block. It also checks that every router has at least two edges and only conditional ones, that every edge out of a gate is of type gate, and that the counts equal the table above. Result of the run on this file: **18 of 18 graphs agree; 0 mismatches.** The Mermaid blocks were also parsed with the Mermaid library; the result is in section 27.

### 25.4 Findings applied, by graph

| Graph | Findings applied |
| --- | --- |
| WG-00 | F-068, F-086, F-091, F-097, F-103, F-104, F-113, F-117, F-148 |
| WG-01 | F-066, F-067, F-068, F-069, F-070, F-073, F-075, F-076, F-079, F-086, F-087, F-090, F-097, F-103, F-107, F-148 |
| WG-02 | F-058, F-076, F-078, F-092, F-097, F-103, F-113, F-114, F-116, F-128, F-132, F-138, F-148 |
| WG-03 | F-076, F-080, F-092, F-097, F-103, F-114, F-125, F-141, F-148 |
| WG-04 | F-068, F-069, F-074, F-076, F-093, F-094, F-097, F-103, F-114, F-117, F-135, F-149 |
| WG-05 | F-068, F-069, F-078, F-097, F-103, F-127, F-141, F-149 |
| WG-06 | F-066, F-069, F-078, F-097, F-103, F-117, F-119, F-122, F-149 |
| WG-07 | F-075, F-076, F-078, F-097, F-103, F-104, F-120, F-125 |
| WG-08 | F-067, F-068, F-078, F-097, F-104, F-106, F-114, F-120, F-121 |
| WG-09 | F-068, F-075, F-076, F-097, F-103, F-104, F-106, F-114, F-117, F-149 |
| WG-10 | F-075, F-096, F-097, F-109, F-114, F-116, F-135, F-151 |
| WG-11 | F-069, F-075, F-078, F-097, F-103, F-104, F-105, F-111, F-143, F-144, F-145, F-146 |
| WG-12 | F-096, F-097, F-105, F-110, F-114, F-141, F-142, F-166 |
| WG-13 | F-069, F-075, F-078, F-080, F-097, F-104, F-105, F-142 |
| WG-14 | F-075, F-078, F-097, F-105, F-112, F-114, F-116, F-118, F-124, F-140, F-144 |
| WG-15 | F-058, F-078, F-090, F-096, F-108, F-114 |
| WG-16 | F-027, F-074, F-096, F-097, F-109, F-114 |
| WG-17 | F-074, F-077, F-085, F-097, F-104, F-114 |

Applied in the front sections and the skeletons as well: F-062, F-066, F-067, F-068, F-069, F-070, F-071, F-072, F-073, F-074, F-079, F-083, F-084, F-086, F-087, F-091, F-094, F-096, F-097, F-101, F-103, F-104, F-107, F-115.

## 26 Cost estimates

**Every figure in this section is an estimate, not measured.** Nothing has been run. Prices are from the vendor's price page as read by the reviewers on 12 December 2026 and were not fetched again on verification (U-14). The exchange rate is ₹93 to the US dollar, the single rate of the corrected documents, to be checked against the RBI reference rate on the day. Usage ("about twenty stage runs a month per architect") is assumed, not observed (U-16).

Changed from the Opus edition (F-166): one cost model and one exchange rate; the two designs side by side; every figure labelled an estimate (ADR-063). Corrected on verification.

### 26.1 The two designs side by side

| Subject | Sequential design (this edition) | Parallel design (the Opus edition's default) |
| --- | --- | --- |
| One "plot and brief to LOD 300" run | About ₹90 to ₹250 | About ₹1,100 to ₹2,500 |
| AI cost per architect per month, typical use | About ₹1,300 to ₹1,900 | About ₹8,400 |
| Why | The model is called only at marked nodes: about 30 to 40 calls in the run (the reviewer's count from the graphs) | Free-running tasks with tool loops, re-runs and merging |

### 26.2 Where the model calls are

The path of a "plot and brief to LOD 300" run is WG-00, WG-03, WG-02, WG-04, WG-05, WG-06, WG-07 (pre-size) and WG-11 (draft set). This edition has these model-call nodes on that path:

| Graph | Model-call nodes | Calls in a typical run (inferred) | Why more than one call per node |
| --- | --- | --- | --- |
| WG-00 | 1 | 1 | |
| WG-03 | 4 | 2 to 4 | One reader per source (table, PDF or conversation), then targets; one repair after a schema error |
| WG-02 | 2 | 0 to 4 | Deed and bye-law reading, only when a document is uploaded |
| WG-04 | 3 | 5 to 8 | One note per kept option; relax loop (cap 2) |
| WG-05 | 3 | 3 to 7 | Typical-floor and exception loops (cap 3 each) |
| WG-06 | 1 | 1 | |
| WG-07 | 1 | 1 | |
| WG-11 | 2 | 2 to 3 | Sheet fix loop (cap 2) |
| **Path total** | **17** | **about 15 to 29** | |

A person's requests for explanations (WG-10 `explain`, WG-12 `qs_explain`) add a few calls. The total is at or a little below the reviewer's "about 30 to 40 calls", from which the range in 26.1 was computed; the range is not lowered here, because neither count is a measurement. Most of these calls return a small typed value and call no tools, so they are cheap calls. The one free tool loop is `agent_turn` in WG-01, which this path does not use.

Across all 18 graphs there are 24 model-call nodes (section 25). Three graphs have none: WG-15, WG-16 and WG-17.

### 26.3 Caps, on by default

Proposals, raised to the owner as O-7.

| Cap | Value |
| --- | --- |
| Per run | ₹150, raisable to ₹500 with a Confirm |
| Per project per day | ₹500 |
| Per office per month, while the product is free | ₹3,000 |
| Platform valve | A number the owner sets |
| Gate A skipped below | ₹50, for a plan of one task inside the selection |
| Parallel tasks | 4 by default, 8 at most until measured |
| Changes per proposal | At most 2,000; "large" above 200 |
| Turn cap per task | About 30 |
| Tools per profile | About 10 in form 1; about 20 at most |

Reaching a cap pauses the run with a card. It never kills it (section 3.4).

### 26.4 Evaluation cost

| Suite | Estimate | Note |
| --- | --- | --- |
| Form-1 suite (WG-17 minimal: 10 to 15 tasks, three trials, 10 safety cases), live | About ₹1,000 to ₹2,600 a run | The agent reviewer's figure, re-based to ₹93 to the US dollar; estimate, not measured |
| The same suite in replay | No model cost | Our own journal-keyed replay. A changed prompt forces a re-recording, which costs one live run |
| The Opus edition's full suite on the parallel design | About ₹16,500 a run | The same reviewer's estimate, re-based the same way |

### 26.5 What replaces these estimates

The B0.7 spike measures cost per run on real tokens, crash recovery, update behaviour and the line count of our own orchestration code. The first built stage and the first three trial users replace the usage assumption. Each measurement is written into the work-package log and into this section, and the word "estimate" is removed only then.

## 27 What is unverified

Nothing in this document has been built or run. The list below is what a reader should not take as settled.

### 27.1 Open items from the review, as they bear on these graphs

| ID | What is unverified | Where it bites | How it is closed |
| --- | --- | --- | --- |
| U-12 | DBOS custom serialisation: the configuration page and the serialiser interface were read; the reference page for typed workflows was not opened. Whether every value DBOS stores goes through the custom serialiser is not confirmed | Section 3.5; the pickle-refused test | The B0.7 spike: the test writes a pickle payload and recovery must refuse it |
| U-14 | Model prices and the exchange rate were not fetched again on verification | Section 26 | Read at source on the day; ₹93 checked against the RBI reference rate |
| U-16 | Usage per architect is assumed | Section 26.1 | The first three trial users |
| U-19 | DBOS licence wording for production use: the vendor page says production use requires connecting to DBOS Conductor. What that covers is not established | The choice of engine is decided (DT-02); this does not alone change it | Read at source before go-live |
| U-20 | DBOS on the owner's Windows machine is not confirmed by the documents read | The B0.7 spike runs there | The spike |
| U-37 | Performance figures: every timeout marked "(to be measured)", the 4 and 8 parallel tasks, the time to verify a branch | Node tables; section 3.8 | Measured in the spike and at each stage's first build |

### 27.2 API points not confirmed at the vendors' documents

Each is marked `UNCONFIRMED` in section 23 where it appears there.

| Point | Why it matters | Fallback if it does not hold |
| --- | --- | --- |
| `SetWorkflowID` around an enqueue, to fix a child's workflow ID | Child IDs `(run_id, item, attempt)` make a repeated enqueue harmless | Start the child with `DBOS.start_workflow_async` under `SetWorkflowID` and limit concurrency in our own code; or use a deduplication ID on a queue that is not partitioned |
| `DBOS.enqueue_workflow_async` as the async form of `DBOS.enqueue_workflow` | The stage workflow is async | `queue.enqueue_async`, which the documents do name |
| Async forms of `DBOS.sleep` and `DBOS.set_event` | Durable sleep on a rate limit, inside an async step or workflow | The names are read at source in the spike |
| Calling a sync step from an async workflow | Not confirmed either way | Avoided: every step is async |
| Whether a child's workflow ID is the same on recovery when it is not set by us | Idempotent children | Always set it ourselves |
| The attribute names on the object `DBOS.list_workflows` returns (`app_version`, `workflow_id`) | The start-up routine of section 3.5 | Read at source in the spike |
| The exception class raised on cancellation | The `except` in a workflow must not swallow a cancel | Read at source in the spike; catch only our own error types if in doubt |
| The exact model-settings key that sets the provider SDK's retries to 0 | Attempts must not multiply | Set it on the provider client inside the model adapter |
| The import path of the step-configuration type passed to `DBOSDurability` | Per-step retry settings for model requests | Use the integration's defaults (no retries) and retry in our own step |
| Whether pending workflows of an old application version count toward queue limits | A stuck old run could hold a partition's slot | The start-up routine cancels them, so the question does not arise if the routine works |
| Clean-up beyond `DBOS.delete_workflow` (bulk or by age) | Retention | Our own job loops over finished runs |

### 27.3 Design points that are proposals

| Point | Status |
| --- | --- |
| Reading our own run row at the top of a workflow, outside a step | Proposal; becomes a step if the spike shows a recovery difference |
| The result row with `continue_with`, and the reconciler that starts a missing continuation (section 1.3, rule 3) | Proposal; our own mechanism, tested with a crash between a child's last step and the caller's next segment |
| Cancel, seal and restart on a code update | Proposal; tested in the spike (FF-19 extended) |
| The seven conditions of `auto_apply_ok` | Proposal; a case of FF-18; an entry condition of T2 and T3 |
| The pass rule of WG-17 (95% of regression tasks at three passes in a row) | Proposal; written down before the first run |
| The caps of section 26.3 | Proposals, raised to the owner (O-7) |
| The approval-count target (at most 8 for a house to LOD 300, at most 3 Confirm) | Proposal; counted on the first real run |
| The vendor guidance on multi-agent token use (about 15 times the tokens of a chat) | Vendor claim about research tasks, applied to design work by inference |

### 27.4 Checks run on this document

| Check | Result |
| --- | --- |
| Agreement of node table, edge table, Mermaid and DIAGRAM, per graph (`_parts/wg_gen/check.py`) | 18 of 18 graphs agree; 0 mismatches; totals 324 nodes, 479 edges, 32 gates, 24 model-call nodes |
| Router and gate rules (every router has two or more edges, all conditional; every edge out of a gate is of type gate; every node has an out-edge) | Passed for all 18 graphs |
| Mermaid syntax, parsed with the Mermaid library | 19 of 19 blocks parse (18 graphs and the overview) |
| The page builder (`_build/site/gw.py`) | **Not run.** It reads the Opus file by a fixed path and matches graph headings with `^(G\d+) `; it needs the new path and `^(WG-\d+) `. Its DIAGRAM parser was read and the blocks here follow its rules |
| The Python sketches of section 23 | **Not run.** They are sketches |
| Whether each router's conditions cannot overlap | Read by the author, graph by graph. Not proven by a tool. A test per router is part of each graph's build |

---

*End of document.*
