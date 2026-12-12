---
id: FABLE-06
title: "Fable 5.2 review report"
type: plan
status: proposed
owner: Prakash
updated: 2026-12-12
summary: "How the review was done, findings, self-rating 76 of 100"
source: "apps/2026-12-11-snaptrude-competitive-analysis/Fable 5.2/, copied below this header; only line endings changed and, in files 02 and 05, one path reference reworded for the pack check"
editable_by_agent: false
---
# Fable 5.2 review report

Date: 12 December 2026. Reviewer: Fable 5.2. Under review: the planning work Opus 5.5 produced for Arcazar BIM Studio on 11 and 12 December 2026.

This report says what was reviewed, what was found, what was changed, what was not changed, what the owner must decide, what is still not known, and how good the corrected plan is, as a score out of 100 with the reasons.

Nothing in the Arcazar repository was changed. Nothing in the Opus files was changed. Everything this review wrote is in the folder `Fable 5.2/`.

---

## 1. The short version

- **The Opus plan was thorough, and its spine is right.** The core computes and a language model only chooses. Agents only propose. A person approves what matters. All of that is kept.
- **It had four kinds of fault.** It designed heavy machinery before any user exists. It carried three roadmaps with no rule for which one wins. It overturned parts of the original plan without saying so. Some of its facts were wrong, including the name and legal force of the national building code.
- **The review found 186 distinct faults.** 17 are critical, 71 high, 77 medium, 21 low. 164 were fixed as proposed or in a changed form, 11 were deferred to a measured trigger, 10 were raised to the owner with a default, and 1 was rejected.
- **A second checker tried to disprove the 29 most important claims.** 13 held. 15 held with a correction. 1 was refuted and removed. The corrections are carried into the documents.
- **Four documents were rewritten** under the same names, plus a web page. They now share one roadmap, one set of names, one set of numbers and one list of decisions for the owner.
- **Self-rating of the corrected plan: 76 out of 100.** It is a sound plan to build from. It is not a proven one. Nothing in it has been prototyped, no buyer has been asked, 42 points are unverified, and the owner has not yet tried what is already built. Section 12 gives the score for each quality and what would raise it.

---

## 2. What was reviewed, and how

### 2.1 What was reviewed

| # | Document | Size as reviewed |
| --- | --- | --- |
| 1 | Snaptrude versus Arcazar analysis, with its nine research notes | about 680 lines |
| 2 | The original plan in the repository: plan files 01 to 14, the decision log (102 decisions), the B0 status file, the process documents, the library register | read only |
| 3 | Arcazar plan improvement analysis | 2,044 lines, 279 improvements, 73 roadmap items |
| 4 | Arcazar architecture blueprint, revision 2 | 4,356 lines, 46 decision records, 21 diagrams |
| 5 | Arcazar agent workflow graphs | 4,227 lines, 18 graphs |
| 6 | The Opus web page | 10 tabs |
| 7 | The supporting research notes and the two earlier Opus reviews | 19 files |

### 2.2 The standard of proof

A finding counted only if it had all three: evidence (a quoted line, a file and line in the repository, or a dated source), a concrete failure (what goes wrong, for whom), and a specific fix. A point that could not be verified was marked unverified and was never used alone to change a decision.

### 2.3 The steps

| Step | What was done | Result |
| --- | --- | --- |
| 1 | Six independent reviewers, each reading cold, each on one subject: Snaptrude facts and the field; system, data and tools; agents and the graphs; design stages, LOD and Indian practice; the original plan, decisions and roadmap; interface, product and security. Each checked facts at source: the law, the standard, the vendor's own pages, the repository | 217 numbered findings; 352 source items in all |
| 2 | A contradictions sweep across the Opus documents | 66 contradictions |
| 3 | One merge of everything, duplicates removed, disagreements between reviewers settled by the better evidence | 186 master findings, F-001 to F-186; 23 disagreements settled |
| 4 | A second-opinion check that tried to disprove every critical finding and every proposed tool change | 29 items: 13 confirmed, 15 confirmed with a correction, 1 refuted |
| 5 | One change brief, so that four writers would produce four documents that agree | Shared definitions (roadmap, names, ids, technology list, tiers, approvals, numbers) written once |
| 6 | The four documents rewritten; the blueprint first, because the others depend on its names | See section 5 |
| 7 | Consistency checks, by script and by reading, on the finished documents | See section 11 |
| 8 | The web page rebuilt from the finished documents | 10 tabs; "What changed" first |

### 2.4 The limits of this review, stated plainly

- Every reviewer, the second-opinion checker and every writer is the same AI model. The second opinion read cold and was told to disprove, but it is not an independent human expert. No architect, engineer, lawyer or security tester has read this work.
- The second-opinion check covered 29 items, which touch 38 of the 186 findings. The other 148 findings rest on one reviewer's evidence.
- Nobody used Snaptrude, Motif, Qonic, ArchitectAI or BRIXX hands-on. Competitor facts come from their own pages and from trade press.
- No code was written and nothing was run, apart from counts on the repository. Every design in the corrected plan is a design on paper.

---

## 3. What was found

### 3.1 Totals

| Severity | Findings |
| --- | --- |
| Critical | 17 |
| High | 71 |
| Medium | 77 |
| Low | 21 |
| **Total** | **186** |

| Decision on the finding | Findings |
| --- | --- |
| Accept (changed as proposed) | 145 |
| Adapt (changed in a different form) | 19 |
| Defer to a measured trigger | 11 |
| Raise to the owner, with a default | 10 |
| Reject | 1 |
| **Total** | **186** |

| Theme | Findings | Critical |
| --- | --- | --- |
| Competition and positioning | 17 | 2 |
| System and data | 28 | 0 |
| Security and compliance | 20 | 2 |
| Agents and workflows | 37 | 1 |
| Defects in the workflow graphs | 13 | 2 |
| Design stages, LOD and domain | 14 | 0 |
| Rules | 10 | 3 |
| Drawings, quantities, fabrication | 8 | 1 |
| Interface | 18 | 1 |
| Product and economics | 2 | 0 |
| Roadmap, process and consistency | 19 | 5 |

The full register, with the evidence and the decision on each row, is `review_notes/00_master_findings.md`. On the web page it is the filterable table under "What changed".

### 3.2 The fifteen findings that matter most

1. **Three roadmaps, and none was the roadmap** (F-168). The same work was planned under four sets of phase names. A build session could not tell what comes next.
2. **The order of work served the architecture, not an architect** (F-169, F-174). Log formats, a second server and an approvals service came before anything a user could value. Payment was more than a year away on that order.
3. **Nothing built has been tried hands-on by the owner** (F-172). Eight packages are built. Their hands-on acceptances were delegated or deferred. Content reviews did take place.
4. **The public repository is unprotected, and a stranger could steer the coding agents** (F-046, F-047). The main branch has no protection and scanning is off. Anyone may open an issue that an AI coding agent with merge rights will read. Nothing hostile has arrived yet.
5. **The eighteen agent graphs did not fit together** (F-103, F-104). Each was tidy alone. The stage graphs could not run inside the orchestrator loop as drawn, and the master pipeline's routing was undefined in six places.
6. **A proposal that failed its checks could be applied with nobody looking** (F-066). At the higher autonomy tiers a failed proposal was sealed and applied unless a statutory result got worse.
7. **The national code was misnamed and misapplied** (F-130). The 2026 document is "National Building Construction Standards 2026". It says it is voluntary. UP law still cites NBC 2016 by name and puts the high-rise line at 15 m, not 24 m.
8. **The rule language could not yet write real UP rules** (F-131, F-136). The hard parts were only named, and its own worked example cited the wrong clause and table.
9. **Nobody has seen the authority portal's file rules** (F-140). A "UP submission set" was promised on a layer table that is a placeholder.
10. **Confirming rule values was the weakest point with the highest consequence** (F-132). Values researched by AI could reach a submission through a tired confirmation. The Opus blueprint was silent on how values are confirmed.
11. **The approval design would train people to click through** (F-148, F-048). About twenty signed decisions for one house, each with a fresh sign-in.
12. **The full agent system was drawn before one agent had run** (F-080, F-069, F-079). Eighteen graphs, sixteen profiles, grants, memory, and parallel work with merging as the default.
13. **The comparison was with the wrong field** (F-001, F-002, F-003). Arcazar was measured against Snaptrude alone, and trust was called "unclaimed". Motif and Qonic contest it. In India the real rival is the authority's own scrutiny system and the AutoCAD habit. No buyer has been asked anything.
14. **Heavy machinery was designed before the first user** (F-018, F-029, F-031). A second server in Rust, a separate approvals service, leases, two cloud designs, and an operations chapter that assumes a team of engineers.
15. **The cost figures priced the heavy design** (F-166). ₹8,400 of AI per architect per month was the parallel design. On the sequential design the same assumed use is about ₹1,300 to ₹1,900. Nothing is measured.

---

## 4. What the second-opinion check changed

The check tried to disprove 29 claims. It refuted one and corrected fifteen. Each correction is written into the documents.

| # | The reviewer said | After the check |
| --- | --- | --- |
| 1 | The Manifold geometry library cannot be built into the core | **Refuted.** The official library is C++, but a pure-Rust port exists under a permitted licence. It is now a candidate fallback, to be tested first |
| 2 | Costs: one reviewer's monthly figure showed the product could not pay for itself | That figure priced the parallel design. Both designs are now shown side by side at one exchange rate, all labelled estimates |
| 3 | Indian competitors already sell verified rules | Overstated. ArchitectAI is a free look-up of 73 values for 8 cities, none in UP. BRIXX's link to state governments is unverified. The status quo is the main competitor |
| 4 | "Twenty approvals" and the 93% click-through figure | Kept, with their scope: about twenty at the default tier, about 7 to 9 in the Opus headline run; the 93% figure was measured on coding permission prompts, so it is an analogy |
| 5 | A passkey on every approval | Passkeys for heavy approvals only. A passkey proves a person was present, not that they understood |
| 6 | Leases and fencing tokens are redundant | True only on three written conditions, now stated |
| 7 | Erasure by deleting rows | Kept, with versioned text and an erasure list that has its own storage and access rule |
| 8 | DBOS facts | Corrected: recovery on the same executor is automatic; a custom serialiser is needed; the version is pinned; the licence terms are read before go-live |
| 9 | The pipeline routers certainly skip and loop | Softened to "undefined routing". The fix stands |
| 10 | The portal's file rules are unknown | Still unknown, but a scrutiny manual was found that points to a prepared DWG. It is on the reading list |
| 11 | Code size and "rewrite" share | Stated as "about 37,000 to 40,000 production lines" and "61% of the Rust core marked rewrite" |
| 12 | The owner has reviewed nothing | Corrected: no hands-on try-out yet; content reviews are recorded |
| 13 | The Opus blueprint specifies bulk confirmation of rule values | It is silent. It does not specify it. The controls are added all the same |
| 14 | DPDP dates | Kept "from law-firm summaries; the Gazette is to be read" |
| 15 | Rule packs out of the public repository | Two separate grounds: no verbatim BIS text now; where real packs live is the owner's decision |
| 16 | The authority as a library inside the Python server | Confirmed, with one condition: one always-on instance |

---

## 5. Every upgrade made to the plan

### 5.1 The documents

| Document | Size now | What changed |
| --- | --- | --- |
| Snaptrude versus Arcazar analysis | 985 lines | Facts corrected and dated. The three agent stories separated: documented, claimed, demonstrated. The wider field added: Motif, Qonic, Autodesk, the Indian status quo, ArchitectAI, BRIXX. The conclusion changed from "unclaimed ground" to "contested ground". Its own roadmap and agent design replaced by pointers to the one roadmap |
| Arcazar architecture blueprint | 7,280 lines, 24 diagrams, 66 decision records | Every accepted finding applied. One roadmap. The agent system in forms. Approvals in three weights. Heavy services deferred to triggers. Rules in two layers. The original plan's dropped items restored. A table of every original decision that changes |
| Arcazar agent workflow graphs | 5,328 lines, 18 graphs | Each graph redrawn as ordinary workflow code that calls the model only at marked points. Each graph marked "first system", a phase, or "later design, not approved for build". 323 steps, 477 connections, 32 gates, 24 model-call steps; the tables and the two drawings of each graph agree by script |
| Arcazar plan improvement analysis | 2,029 lines, 368 improvements, 82 work packages | All 279 Opus rows kept by number with a final status and phase. 89 rows added by the review. All 116 old roadmap items mapped once each to a work package, a trigger or "dropped, with reason" |
| Web page | 10 tabs | Rebuilt from the four documents; "What changed" is the first tab |

### 5.2 The upgrades, by subject

| Subject | The Opus plan | The corrected plan | Findings |
| --- | --- | --- | --- |
| Roadmap | Three roadmaps, four naming schemes | One roadmap, phases B0 to B6 as in the original plan, each with an exit test; B2 split into the sanction set (B2a) and working drawings (B2b) | F-168, F-123 |
| What each phase delivers | Phases cut by architecture layers | Each phase ends in a complete job at a Council of Architecture fee stage, tried hands-on by the owner | F-169, F-123 |
| First paid product | Not chosen on evidence | The B1 site and concept studio for one UP regulatory family; the sanction set second. A proposal: no market evidence exists, and a field study with five practising architects is the test | F-169, F-003, F-167 |
| Order of work | Infrastructure first | Owner try-out and cheap repairs (B0.13); the model core rebuilt once and first (B0.14); rules for one authority (B0.6); feasibility report (B0.8); one agent (B0.7); self-audit (B0.9) | F-172, F-171, F-174 |
| Agents | The full system at once; parallel work with merging by default | Form 1: one agent, one task, one branch, one gate, on the official Pydantic AI and DBOS integration, after a one-week spike. Five later forms, each with entry conditions | F-080, F-069, F-079 |
| Autonomy | A four-stop slider; an unsafe automatic apply | T0 and T1 from B0. T2 from B2 at the earliest, as a short allow-list. T3 from B4 at the earliest, inside a signed grant. A delegated apply needs every check to pass | F-098, F-066, F-088, F-089 |
| Approvals | About twenty signed decisions for a house | Three weights: Keep, Confirm, Issue. A passkey only for the heavy ones. Target: a house to LOD 300 in at most 8 approvals, at most 3 of them Confirm | F-148, F-048 |
| Heavy services | Built up front | Deferred to a measured trigger each: the separate Rust authority service, the separate approvals service, the standby database, a policy engine, per-person keys, leases. The authority starts as a Rust library inside the Python server | F-018, F-019, F-029, F-035, F-051, F-063 |
| Geometry | A C++ library inside the core | Our own sweep-and-clip kernel first; a pure-Rust port as a candidate fallback, after a test | F-024 |
| Rules | A rule language only; the any-city rule sheet dropped | Two layers: the any-city rule sheet restored, and verified packs with eleven additions to the language. Two worked UP rules must pass before any pack is built | F-133, F-131, F-136 |
| National code | "NBC 2026" as the code in force | NBCS 2026 under its real name, as guidance. A rule with legal force cites the edition the adopting law cites: NBC 2016 in UP today | F-130 |
| Rule values | Silent on confirmation | Official sources only; each value confirmed where it bites; no bulk confirmation of statutory values | F-132 |
| UP submission | "Portal-ready" set promised | Unproven until a trial with a real upload by a licensed person. Until then: "sanction drawings as vector PDF and DXF for the licensed person to finish and file" | F-140 |
| Design stages and LOD | Labels ahead of what is authored | A pre-size is LOD 200. LOD 350 means derived penetrations and sleeves only. LOD 400 only as a "BBS draft for checking", last in B5, on four entry conditions | F-122, F-142 |
| Drawings and quantities | Sheet rules thin; BOQ scope unclear | Revision letter per sheet, issue register, one pre-flight, a sheet review screen; "derived and declared" BOQ items, formwork, steel allowance, rate build-up | F-143 to F-147, F-141 |
| Security | Controls listed that are off | States what is true. Urgent settings listed. "Outside text is data, never instruction" for coding agents. Sandboxed parsers for every upload. Twelve go-live gates before any outside user | F-046, F-047, F-032, F-064 |
| Personal data | Per-person keys | Rows deleted, with an erasure list replayed after any restore; one retention table for the lawyer | F-051, F-052 |
| Operations | Sized for a team of engineers | Sized for one owner: business hours, three runbooks, a kill switch, a named operator as a go-live gate | F-031 |
| Costs | One figure, on the heavy design | One cost model, both designs side by side, every figure labelled an estimate, caps on by default | F-166 |
| Interface | Two competing layouts | The approved workspace (D-040) stays current. One proposal goes to the field study. The owner decides after | F-153 |
| Original plan | Parts dropped without record | Restored: self-audit with "Fix and report", feasibility report, gate modes, the any-city rule sheet, ten UP cities and Delhi, contract cards, exit tests, the working architects. One table lists every original decision that changes | F-173, F-149, F-133, F-176, F-182 |
| Names and ids | Several schemes that collided | One module naming scheme (the original plan's dotted ids) and one id scheme | F-176, F-180 |

### 5.3 What was restored, not invented

The review added nothing the plan did not need. Where it found the plan too heavy, the fix was to remove or defer. Where the Opus work had dropped something from the original plan without a record, it was put back.

---

## 6. What was rejected, and why

| What was rejected | Why |
| --- | --- |
| Replacing the Merkle fingerprint with a simpler sum (the one rejected finding, F-039) | The reviewer said either would do; every reviewer kept the decision; the present form serves reloading. Noted in one sentence |
| "Manifold cannot be built into the core", "no boolean is needed", "Truck publishes no releases" | Refuted or corrected at primary sources |
| Dropping reinforcement schedules, fabrication outputs and their graph outright | Brief to LOD 350 and 400 is the owner's goal. They are phased with entry conditions, not deleted |
| Keeping the Opus national-code decision as written | Primary-source evidence against it |
| Keeping the rule sheet only, with no rule language | The domain reviewer showed on the bye-law text that ordinary UP rules need more than a sheet. Both layers are kept |
| "Indian rules are already sold by ArchitectAI and BRIXX" | Overstated. The omission of these competitors was accepted; the strong claim was not |
| "With agent use, the product is not affordable to run" | True of the parallel design only |
| A passkey on every approval | Limited to heavy approvals |
| A separate approvals process on the owner's own machine now | It separates nothing on one machine |
| The certain "skip" and "endless loop" wording for the pipeline routers | The routing is undefined, not certainly wrong |
| "The blueprint specifies bulk confirmation" | It is silent |
| A separate construction phase holding construction tracking | The original plan defers it beyond B6 |
| The 49% "rewritten" share as a headline figure | Not reproduced independently |

Three reviewers also wanted the owner's goals cut: parallel agent work, full automation, and bar bending schedules. These were not cut. They are phased (decision DT-04).

---

## 7. Decisions taken on the owner's behalf

The owner asked not to be questioned during the review. Each of these can be reversed by him.

| # | Question | Decision |
| --- | --- | --- |
| DT-01 | Where do the files go, and how is the page published? | In `Fable 5.2/`, under the same names; the page as its own private page, separate from the Opus page |
| DT-02 | Is DBOS chosen? | Yes: the owner's own words. The trial checks that it works; it does not choose between engines |
| DT-03 | The owner said "NBC 2026" | The 2026 standard stays the national reference, under its real name. A rule with legal force cites the edition the adopting law cites, with the 2026 value beside it |
| DT-04 | Reviewers wanted parallel work, full automation and bar schedules cut | Phased with entry conditions, not deleted |
| DT-05 | Heavy services before any user | Cheap format provisions now; each service at a measured trigger |
| DT-06 | Three roadmaps | One roadmap, B0 to B6 |
| DT-07 | Real rule packs and prompts in a public repository? | Default: engine and format public; real packs and prompts kept outside it. The repository stays public |
| DT-08 | Items of the original plan dropped without record | Restored |
| DT-09 | Ten judgement calls in the merge, and 21 items for the owner | Work proceeds on every default |
| DT-10 | What does an approval seal cover? | One hash over the branch state, the change list and the check results |
| DT-11 | May a small repair of the application go out with no approval? | No. A person approves every release of application code. The self-audit finds the fault, prepares the repair and reports |

| DT-12 | What does an approval card do when nobody answers it in 7 days? | Nothing is applied. The sealed work is kept. A fresh card is issued from the current state when a person asks |
| DT-13 | The blueprint counts 8 approvals for a house; the graphs drew 9 | The blueprint's rule stands. The pipeline graph is redrawn: the brief and boundary cards are shown together as one inputs card and signed in one act, so the run asks for 8 approvals, 2 of them Confirm |
| DT-14 | What if DBOS fails its one-week trial? | Nothing is swapped silently. The owner decides; Temporal is the named alternative |
| DT-15 | In which phase does the space-layout stage arrive? | B1, because the first paid product includes plans |
| DT-16 | Who signs at each gate? | One role table, in the blueprint; the graphs use its names |

DT-12 to DT-16 were taken during the final consistency check (section 11). The record, with reasons, is `review_notes/00_decisions_taken.md`.

---

## 8. What the owner is asked to decide

Twenty-one items. The work proceeds on the default until he says otherwise.

| # | Question | Default |
| --- | --- | --- |
| O-1 | Which national code edition do rules cite? | The edition the adopting law cites (NBC 2016 in UP today); the NBCS 2026 value shown beside it |
| O-2 | Rule sheet or rule language? | Both |
| O-3 | A separate Rust authority service? | No: a Rust library inside the Python server, until command acknowledgement is slower than 150 ms at the 95th percentile under load, or one machine cannot hold the open projects |
| O-4 | What is sold first? | The B1 site and concept studio; the sanction set second |
| O-5 | Reinforcement schedules: is there a market, and who checks them? | Last group of B5, as a "BBS draft for checking", after two contractors and two structural engineers are consulted |
| O-6 | Parallel agent work (for information) | Sequential by default; parallel for options and read-only work from B1; merged parallel work later, on a measured gain |
| O-7 | Prices, caps and seats | Caps of ₹150 per run (₹500 with a Confirm), ₹500 per project per day, ₹3,000 per office per month while free; the owner sets the platform limit. A plausible seat price of ₹2,500 to ₹3,500 a month before GST, with no market evidence |
| O-8 | Which workspace layout? | The approved one stays; one proposal is tested with five architects |
| O-9 | Where do real rule packs and prompts live? | Outside the public repository, loaded by hash; no verbatim BIS text in anything public |
| O-10 | Licence wording of the public repository | "Source visible, all rights reserved, no licence granted", worded by a lawyer |
| O-11 | Who operates the service after go-live? | Business hours, no service-level promise at first; a named person or firm before the first outside user |
| O-12 | Office accounts and share links at B1? | Yes |
| O-13 | The layout solver on the server? | Approve after the solver trial |
| O-14 | When does higher autonomy arrive? | T1 by default; T2 from B2; T3 from B4, each on entry conditions |
| O-15 | The lawyer's work | Start now: terms, privacy notice, the Issue declaration, retention periods, DPDP roles, quotation of BIS text |
| O-16 | Inputs only the owner can give | The UP authority, category and bye-law document; five sites with hand calculations; a DXF survey; an API key with a spending limit; three briefs |
| O-17 | **Urgent** actions for the next build session | Turn on the protections on the main branch, secret scanning, push protection and Dependabot; rotate every credential ever committed; add "outside text is data, never instruction" to `CLAUDE.md`; correct the licence file |
| O-18 | Tax, payment and insurance | Prices with and without GST; annual prepaid plans and UPI; errors-and-omissions insurance before the paid launch |
| O-19 | Urdu and right-to-left | Deferred |
| O-20 | Process changes | Approve the decision-rights matrix; adopt the two-in-review limit and the try-out script; do not adopt the heavier proposals |
| O-21 | The list of original decisions the documents change | One table for approval (blueprint, section 26.4). It includes the self-repair default of DT-11 |

O-17 does not wait for anything else. The review changed nothing in the repository, so these settings are still off.

---

## 9. What is still unverified

Forty-two points, U-01 to U-42. None of them alone changed a decision. Each names what would settle it. The full table is in the blueprint, section 26, and in `review_notes/00_master_findings.md`, section 7.

| Group | Items | What would settle them |
| --- | --- | --- |
| The market: what small Indian practices will pay, and for what first; how consultants send information; office machines | U-21 to U-25 | The field study with five practising architects; ten pricing conversations |
| The authority portal: its file format and layer rules; the scrutiny manual | U-03, U-04 | One test upload by a licensed person; reading the manual |
| The law: UP's adoption of the 2026 standard; which authorities adopted the 2025 bye-laws; DPDP dates; CERT-In; copyright in bye-law and BIS text; liability for a drawing an agent helped produce; GST | U-05, U-09 to U-11, U-26 to U-28, U-31 | A lawyer, an accountant, the Gazette and state notifications |
| Standards and professional documents: current editions of the structural codes; the Council of Architecture's conditions of engagement | U-29, U-30 | The bodies' own documents |
| Tools: the geometry fallback giving the same result natively and in the browser; DBOS serialisation, its licence terms for production, and DBOS on the owner's Windows machine; library licences not yet read | U-06, U-12, U-13, U-19, U-20, U-32, U-33 | Short spikes; reading each licence on the day it enters the register |
| Costs and usage: live model prices; real use per architect; hosting cost | U-14, U-16, U-41 | Measuring the first built stage and the first three trial users |
| Performance claims in the plan | U-37 | Measurement in the spikes |
| Competitors: whether Motif's and Qonic's features work as described; BRIXX; unchecked Snaptrude facts | U-01, U-02, U-39 | An hour of hands-on use of each |
| The repository: which protections the free plan allows; whether old credentials are still valid | U-34, U-35 | Trying the settings; rotating regardless |
| The review's own evidence: two counts not reproduced; searches that depend on exact wording; one quotation; calendar estimates | U-07, U-08, U-15, U-38, U-40 | Re-running each |
| Platform details | U-17, U-18, U-36, U-42 | Vendor documentation and short tests |

Six matters are also **not reconciled**: the field evidence; the portal; the geometry fallback; the DBOS licence; costs; and two different counts of the code size. Each could change part of the plan. The sanction-set phase (B2a) in particular cannot be fixed until the portal trial is run.

---

## 10. What Opus got right

This is kept, unchanged.

- **The spine.** All calculation in the Rust core. The model never produces numbers. Every record carries its account and project. Every library behind our own interface. Rules advise. A product at every phase.
- **The method.** Work packages with evidence. 865 tests and green checks on every merge came from it. The licence discipline caught every forbidden licence the reviewers re-checked.
- **The Snaptrude reading.** Snaptrude's LOD 400 is marketing tied to its agent launch; its documented tools are schematic. "Do not market LOD 400 until a reference project passes a published audit."
- **The data design.** Commands and change sets both stored. Two kinds of fingerprint. Row-level security forced. Storage that never overwrites.
- **Agent safety.** Agents only propose, on branches. The authority verifies every approval itself and cannot sign. Proposals are sealed before a person looks. Workflows end at human gates. DBOS with Pydantic AI.
- **The domain rules.** Severity follows the legal adoption chain. Rules as data with clause and source. The licensed person's signature, filing and fees are never automated. A drawing is a view. Every number is a traceable result.
- **The interface principles.** Show the working, with the clause. Rule halos that advise and never block. Billing never blocks saving.
- **Its honesty.** It labelled its claims and listed its own earlier review findings. The faults found were slips and over-building, not invention.

---

## 11. Checks made on the finished documents

These checks were run on 12 December 2026 on the finished files, after the last edit. They are the evidence for the consistency score.

### 11.1 Checks by script

| Check | Result |
| --- | --- |
| Every finding F-001 to F-186 is cited in at least one corrected document | 186 of 186. One (F-082) is cited once only |
| Identifier ranges: decision records, improvements, graphs, owner items, unverified items, invariants, fitness functions, human-only actions, tiers, design stages | Each range is complete and the same in every document that uses it: ADR-001 to 066, IMP-001 to 368, WG-00 to 17, O-1 to 21, U-01 to 42, INV-01 to 28, FF-01 to 37, H-01 to 22, T0 to T3, P0 to P13 |
| Owner items table, blueprint against improvement plan | 21 rows, identical |
| Unverified items table, blueprint against improvement plan | 42 rows, identical but for one cross-reference word |
| Names the review removed (LangGraph, "PostgreSQL 17", the old phase schemes, the old crate names, "NBC 2026", "portal-ready", Cedar, Kùzu, "super built-up", "page operator", the autonomy slider, "unclaimed") | Each appears only where a document says it was removed, or in the one mapping table |
| Shared numbers (exchange rate, run cost, monthly cost, seat price, caps, the ₹50 threshold, card lifetime, changes per proposal, recovery attempts, turn cap, model size, the 150 ms trigger, tolerance, retention periods, the high-rise line, code size, pace, approvals target, evaluation set sizes) | One value each in every document. One second exchange rate was found in one cost line and re-based |

### 11.2 Checks by reading

Three independent checkers each read one subject across all four documents against the change brief: the roadmap; the agent system and approvals; the product position, technology list and module names. They did not read every line; each listed what it had not read.

| Subject | Agreed | Mismatches found |
| --- | --- | --- |
| Roadmap | Phases, the LOD table, the twelve go-live gates (same twelve, same order, three places), tiers, forms, sanction-set limits, field study, work-package ids, the phase of each graph | 17 |
| Agents and approvals | Delegated apply needs every check; passkey for heavy approvals only; the Gate A skip rule; budgets pause and never kill; form 1 details; human-only list; decision-record citations; phone limits | 14 groups |
| Product, technology, modules | Product statement, Snaptrude facts, the national code, code size and pace, all sixteen second-opinion corrections, module names, cross-references | 20 |

About fifty mismatches in all. None was critical. The ones that mattered:

| Mismatch | What was done |
| --- | --- |
| The three stage gates sat one stage earlier in the graphs than in the blueprint | Graphs corrected to the blueprint: after the concept set, after design development, after coordination |
| The self-repair default in the improvement plan was the old one | Corrected to DT-11 |
| Three different behaviours for an unanswered approval card | One behaviour decided (DT-12) and written in both documents |
| The seal was described two ways | Corrected to DT-10 in the diagram and in the graphs |
| Roles at gates named differently | One role table (DT-16) |
| The improvement plan let the build session work out the "hand calculations" it is then tested against | Corrected: the owner's own hand calculations, made independently |
| Two different fallbacks if DBOS fails its trial | One statement (DT-14) |
| Options "in parallel" at B0 | Corrected: one after another in B0, in parallel from B1 |
| The blueprint's competition paragraph was weaker than the agreed wording | Replaced with the agreed wording |
| The layout stage placed in B1 by the graphs and in B2 by the form table | B1 (DT-15) |

About 105 edits were made across the four documents in this check.

### 11.3 Known to remain

- **The pipeline graph (WG-00) was redrawn after this check** (DT-13). It now draws the inputs confirmed once, together, on one card, and a LOD 300 run of 8 approvals, 2 of them Confirm. The graph checker re-read the file: 18 of 18 graphs agree, 324 nodes, 479 edges, 0 mismatches.
- **The graph generator scripts were brought up to date afterwards.** Every correction made in the final graphs document was carried back into the scripts, and the file is now produced from them again: regenerating it reproduces the document exactly.
- **A tension copied from the brief.** Go-live gate 3 asks for approvals served from their own origin at B1, while the B4 row still lists the separate approvals process "if not already done at B1". Both are in every document, consistently.
- **The improvement plan carries a dated estimate** of what three, six and twelve months could deliver. It is labelled "not a promise and not a plan date". The blueprint gives no date.
- **Two wordings of the same marker.** Two documents write "Changed from the Opus version", two write "Changed from the Opus edition". The meaning is the same.
- **Coverage.** The reading checks covered the shared subjects, not all 15,600 lines. Small disagreements may remain in passages no checker read.

### 11.4 The web page

The page was rebuilt from the corrected files and checked in a browser.

| Check | Result |
| --- | --- |
| Counts asserted by the build (24 blueprint diagrams, 19 graph diagrams, 66 decision records, 186 findings, 21 owner items, 368 improvements) | The build stops if any count differs. It completed |
| Page structure | No mismatched or unclosed tags; no duplicate ids |
| Scripts | All four pass a syntax check |
| Links | All 186 finding links and every other internal link resolve |
| Tabs | All 10 open by their address, with no page errors |
| Narrow screen, 400 pixels wide | No sideways scroll on any tab |
| Stacked tables on a narrow screen | Every one of 15,966 cells carries its column label |
| Crossing lines in the 40 flow and graph diagrams | Reduced from 905 to 248, counted by script on the routed lines. No diagram has more than before. No line runs through a box (6 did) |
| Labels printed over one another | 2 pairs remain (there were 21 after the first tidy) |

Known weakness of the page: the densest diagrams (data model, containers, rules engine, the orchestrator graph WG-01) still have crossings that the layout cannot remove, and two pairs of labels overlap. Every box and connection is drawn and is also listed in a table under its diagram.

---

## 12. Self-rating: 76 out of 100

The score is for the corrected plan as a thing to build from. It is scored on the seven qualities set at the start of the review. Points come off for anything unverified, untested or not prototyped. A plan that has not been built cannot score 100.

| Quality | The question | Score | Why this score | What holds it down |
| --- | --- | --- | --- | --- |
| Correctness | Are the facts, standards, codes and tool capabilities right? | 74 | The facts that mattered most were read at source: the 2026 national standard and its legal force, the UP bye-laws, the licences of the tools, the Snaptrude pages. A second checker corrected sixteen claims | 42 points are unverified. Eleven DBOS and Pydantic AI interface points are unconfirmed. No cost is measured. 148 findings rest on one reviewer |
| Soundness | Does the design hold under failure, attack, scale and time? | 72 | Every hole the reviewers found has a designed fix: the unsafe automatic apply, the undefined routing, the unprotected approval path, erasure that did not erase | Nothing is prototyped. "Designed" is not "proven". The rule language has two worked rules on paper and none running. The geometry fallback and the workflow engine are untested on the owner's machine |
| Fitness for purpose | Does it serve an architect taking a real Indian project from brief to drawings? | 66 | Each phase now ends in a complete job at a Council of Architecture fee stage. The sanction set, drawings and quantities follow what the bye-laws and practice ask for | No architect has been asked. Nobody has seen the portal's file rules. Practice claims come from one reviewer's knowledge. The first paid product is chosen without market evidence |
| Buildability | Can a one-owner, AI-built project deliver it, in this order? | 75 | One roadmap. The first six packages are written to specification level, with try-out scripts. Heavy services wait for triggers. The pace is measured | The owner has tried nothing hands-on yet. Package sizes are estimates. Ids beyond the first packages are provisional. Five owner inputs have been open since 6 December. The calendar depends on his hours and on outside people |
| Consistency | Do all documents say the same thing? | 86 | Checked by script and by reading; about fifty mismatches found and fixed; the shared tables and numbers agree; the pipeline graph redrawn to the blueprint's count; the graphs document produced from its generator again | The reading did not cover every line |
| Economy | Is anything heavier than it needs to be? | 72 | Six heavy services deferred. One agent first. One policy table in place of two engines. Approvals cut from about twenty to eight | The plan itself is heavy: about 15,600 lines in four documents, 368 improvements, 82 work packages, 66 decision records. That is a lot for an owner who does not write code to hold and approve |
| Honesty | Is every claim labelled for what it is? | 90 | Every figure is labelled proven, measured, vendor claim, inferred, proposal or unverified. Estimates say so. The unverified list, the not-reconciled list and the limits of this review are stated | The labels were applied by the writers and spot-checked, not audited line by line |

**Overall: 76 out of 100.** This is the plain average of the seven scores, rounded.

**How to read it.** The plan is a sound basis for the next build sessions. It should not be read as a tested design. Roughly: the direction and the order of work are well supported; the detail beyond B1 is a considered proposal that will change as things are built and as practitioners are asked.

**What would raise the score, in order of effect.**

1. The owner tries B0.5, B0.11 and B0.12 hands-on (package B0.13). This is the first real test of anything.
2. The field study with five practising architects. It tests fitness for purpose and what is sold first.
3. The one-week DBOS and Pydantic AI trial on the owner's machine. It replaces eleven unconfirmed points and the cost estimates with measurements.
4. The two worked UP rules running in the rule engine, and five hand calculations matching.
5. The portal trial with a real upload by a licensed person.
6. A lawyer's reading of the retention table, the Issue declaration, the DPDP roles and the quotation of code text.
7. A human expert reading the plan: one practising architect, one structural engineer, one security tester.

**A note on the score itself.** This is a self-rating. The model that wrote the corrected plan also scored it. An outside reviewer could fairly score it lower, above all on fitness for purpose, where no evidence from real users exists at all.

---

## 13. Where everything is

| What | File, in `Fable 5.2/` |
| --- | --- |
| This report | `Fable 5.2 review report.md` |
| The corrected Snaptrude report | `Snaptrude versus Arcazar analysis.md` |
| The corrected blueprint | `Arcazar architecture blueprint.md` |
| The corrected workflow graphs | `Arcazar agent workflow graphs.md` |
| The corrected improvement plan | `Arcazar plan improvement analysis.md` |
| The web page | `index.html` |
| The 186 findings, the decision audit, the owner items, the unverified list | `review_notes/00_master_findings.md` |
| The second-opinion check | `review_notes/00_verification.md` |
| The six reviews and the contradictions sweep | `review_notes/V1` to `V6`, `V5b` |
| Decisions taken on the owner's behalf | `review_notes/00_decisions_taken.md` |
| The plan of this review | `00-review-plan.md` |

The Opus edition is unchanged in `reports/` and `site/`, for comparison side by side.
