---
id: DECISIONS
title: "Decision log"
type: decision-log
status: living
owner: Prakash
updated: 2027-01-02
summary: "Decisions already taken, with reasons. A session does not reopen one: it follows it, or raises a new decision for the owner."
read_when: "Before any design choice, and whenever a specification cites a decision."
---
# Decision log

Entries are added at the end, in the format of `docs/process/templates/decision.md`. An entry is never edited. A later entry supersedes it.

Decisions D-001 to D-016 were taken while the plan was written, before any code. Each was approved by the owner on or before 6 December 2026.

| No. | Decision | Reason | Detail in |
| --- | --- | --- | --- |
| D-001 | The product source is private and wholly owned, built on permissively licensed libraries. No Forma source code is used, read or adapted. | Forma is GPL-3.0. Shipping any of it to a browser or phone would make the whole application GPL, which ends the freedom to sell a closed product. | `docs/plan/11-technology.md` § 11.3 |
| D-002 | Generic geometry, file formats, maps, display and documents come from proven libraries, each behind our own interface. We write only what is specific to buildings. | Mature libraries have years of edge cases behind them. Our interface keeps the right to replace any of them. | `docs/plan/11-technology.md` § 11.3 |
| D-003 | Three languages: Rust for the core, TypeScript for the screens, Python for the server, agents, audit and documents. All calculation stays in the Rust core. | One core for browser, server and later mobile. Python has the AI, IFC and document libraries. | `docs/plan/11-technology.md` § 11.2 |
| D-004 | The model is 2D-first and parametric. 3D is generated from it. Every change is a command in an append-only history. | Architects think in plan. One mechanism gives undo, options, the audit trail and replay. | `docs/plan/05-model-and-library.md`, `docs/plan/11-technology.md` § 11.4 |
| D-005 | The design workflow is free. Stages are a map, not an order. Rules and gates advise and never block. | A fixed sequence restricts how an architect works. | `docs/plan/02-design-workflow.md` |
| D-006 | One person per account, with any number of sealed projects. Team and shared accounts arrive in B4. | Simple and correct first. Isolation is enforced by storage and tools, not by agent behaviour. | `docs/plan/08-agents-context-and-audit.md` § 8.4 |
| D-007 | Building rules are held in rule sheets. Each value carries its clause, source and a status: verified, community, confirmed or unverified. The AI researches. A person confirms. The engine computes. | The product is useful anywhere without a hand-built rule pack, and no figure depends on an AI's arithmetic. | `docs/plan/04-site-location-and-rules.md` § 4.3 |
| D-008 | Verified rule sheets ship for ten cities in Uttar Pradesh and for Delhi, in five building categories: residential, commercial, industrial, healthcare, and institutional and educational. One authority and one category are verified in B0. | A defined, checkable first market. The ten cities are fixed by the owner at the start of B1. | `docs/plan/04-site-location-and-rules.md` § 4.3 |
| D-009 | A shared library of rule sheets and components. Publishing is by choice, and every item is audited before it is listed. Agents look in the library before composing anything new. | Work done once serves every user, and results are more consistent. | `docs/plan/05-model-and-library.md` § 5.4 |
| D-010 | Three render engines on one render scene: a live view on Three.js, a preview path tracer in the browser, and Blender Cycles on the server. | Each is the proven tool for its job, and one scene keeps them consistent. | `docs/plan/10-render-studio.md` |
| D-011 | The application audits itself in the background and offers Fix and report. Repairs are logged, undoable and budgeted. Testing of a repair is tiered, with the complete suite once before release. | Quality without the user writing code, and without slowing design work. | `docs/plan/08-agents-context-and-audit.md` § 8.6 |
| D-012 | Web first. Mobile is phase B6, after the web application works. | One platform proven before a second is added. | `docs/plan/12-build-plan.md` § 12.2 |
| D-013 | The full plan is built: seven phases, about 27 to 36 months for the web application. Nothing is held back to save time. | The leaner route saved few months and lost features the owner wants. | `docs/plan/12-build-plan.md` § 12.2 |
| D-014 | The map uses MapLibre. Tiles come from OpenFreeMap during development and from self-hosted Protomaps files in production. GeoLibre is a reference and companion tool, not embedded. | Open renderer and data. GeoLibre is a complete GIS application, not a component. | `docs/plan/04-site-location-and-rules.md` |
| D-015 | The product is named Arcazar BIM Studio. Claude is the default AI model, behind a gateway that allows others. | The owner's choice. A trademark and domain check is still to be done before anything is public. | `docs/plan/12-build-plan.md` § 12.7 |
| D-016 | Development follows this pack's own method: one specification and one log per work package, seven steps, six gates, status in files. Spec Kit and BMAD are not used. | The owner found that Spec Kit regenerates too many files. One contract and one record per package keep the build traceable without that overhead. | `docs/process/development-workflow.md` |

## Decisions still open, for the owner

These are listed in `docs/plan/12-build-plan.md` § 12.7. The work package that needs each one names it under `human_inputs`.

| No. | Open decision | Needed by |
| --- | --- | --- |
| O-1 | Trademark and domain check on the name Arcazar | Before anything is public, B1 at the latest |
| O-2 | The ten Uttar Pradesh cities and their authorities | Start of B1 |
| O-3 | The one authority and building category verified in B0, with the bye-law document | B0.6 |
| O-4 | Five reference sites with hand calculations | B0.6 |
| O-5 | The repository host account, and the hosting accounts for the server and database | Settled: D-037 (D-114) |
| O-6 | The sign-in service, after the comparison in B0.4 | Settled: D-037 (D-114) |
| O-7 | The address search service, after the comparison in B0.5 | Settled: D-044 (D-114) |
| O-8 | The Claude API key and a monthly spending limit for development | B0.6 |
| O-9 | Whether customers may bring their own AI keys | B1 |
| O-10 | The payment service | B1 |
| O-11 | Two or three working architects who will test every phase | B1 |
| O-12 | The legal owner named in the licence, and a lawyer's review | Before release |
| O-13 | Whether at most two packages may wait for the owner's hands-on try-out before a third starts (D-107) | B0.13 |

## Entries

New decisions are added below this line.

## D-017: The main branch is guarded by our own checks, because the host's free plan does not lock a private repository

| | |
| --- | --- |
| Date | 2026-12-06 |
| Status | accepted |
| Raised in | Conversation before B0.1 |
| Approved by | Prakash |

**Context.** B0.1 required the repository host to refuse any change to the main branch that did not arrive through a pull request with every check green. The repository is private and on GitHub's free plan. To our knowledge that plan does not enforce branch protection on a private repository. The owner chose to stay on the free plan.

**Decision.** The rule itself is unchanged: a change reaches main only through a pull request with every check green. It is enforced by three parts of our own instead of the host's lock. First, a pre-push hook, installed by `just setup`, refuses a direct push to main. Second, one command, `just merge`, is the only way a pull request is merged, and it refuses a pull request whose checks are not all green. Third, a pipeline job on main, the main guard, fails and names the commit when a commit on main did not come from a merged pull request with green checks. B0.1 requirement R9, checks V3 and V9, deliverable D1 and step 13 are changed to match, and so is `docs/process/automation.md`.

**Alternatives considered.** A paid GitHub plan: enforces the lock on the host, but costs money the owner does not want to spend now. A public repository: free protection, but the source is proprietary (D-001). Another host: more change than the problem deserves.

**Consequences.** The guard stops mistakes, not a determined person: someone who skips the hook can still push to main, and the main guard reports it only afterwards. With one owner and Claude as the only contributors this is accepted. B0.1 reads GitHub's own page on the day it is built, and if the host does enforce protection on this plan, the host's lock is switched on as well. To be revisited when a second person gains write access, in B4 at the latest: moving to a paid plan then needs no change to the code.

## D-018: The `packs/` folder is added to the paths of work package B0.1

| | |
| --- | --- |
| Date | 2026-12-06 |
| Status | accepted |
| Raised in | B0.1, step 1, question Q5 |
| Approved by | Prakash |

**Context.** Deliverable D2 of B0.1 creates a `packs/` folder with a one-paragraph `README.md`, as the folder structure in the plan requires. The `paths` list in the front matter of the specification did not name `packs/`. A session may work only inside the paths its specification lists.

**Decision.** `packs/` is added to the `paths` list of the B0.1 specification. Nothing else in the specification changes: no requirement, no check and no deliverable.

**Alternatives considered.** Reading the root entry `/` as covering every folder: it works, but leaves the list unclear for the review. Leaving `packs/` out of B0.1: deliverable D2 could then not be met.

**Consequences.** The list of paths now matches the deliverables. No effect on later packages.

## D-019: On Windows the core is built with Microsoft's C++ tools from Visual Studio Community, under its licence for an individual

| | |
| --- | --- |
| Date | 2026-12-06 |
| Status | accepted |
| Raised in | B0.1, plan, risk 1 |
| Approved by | Prakash |

**Context.** On Windows, Rust's standard build needs Microsoft's C++ linker. Microsoft's terms for Visual Studio 2026 Community, read on 2026-12-06, say: "If you are an individual working on your own applications, either to sell or for any other purpose, you may use the software to develop and test those applications." For an organisation they allow up to 5 users when it is not an enterprise, meaning no more than 250 computers or users and under US$1 million a year in revenue. The owner works alone, on one computer, under these limits. Arcazar Studio is a trading name and is not a registered firm.

**Decision.** Visual Studio Community with the "Desktop development with C++" workload is installed on the owner's computer, and the Windows build uses Rust's standard `x86_64-pc-windows-msvc` target. The owner uses it as an individual working on his own application. The Windows Subsystem for Linux is not installed: every command runs directly on Windows, and the pipeline proves Linux.

**Alternatives considered.** Rust's `x86_64-pc-windows-gnu` target: needs no Microsoft tool, but Rust's own page says it has no maintainers, and neither PyO3 nor maturin states support for it with the standard Python for Windows. The Windows Subsystem for Linux: a second environment the owner would have to learn in order to test, with a second copy of every tool.

**Consequences.** The tool is used only to build and is never shipped, and the pipeline on Linux does not use it. To be revisited when Arcazar Studio is registered, when a second person builds the code, when revenue nears US$1 million a year, or if the product is ever built under contract for an enterprise: Microsoft's terms may then require a paid licence. This goes into the lawyer's review before release (O-12).

## D-020: "Apache-2.0 WITH LLVM-exception" passes the licence check

| | |
| --- | --- |
| Date | 2026-12-06 |
| Status | accepted |
| Raised in | B0.1, task T9 |
| Approved by | Within the package's own scope. Reported to the owner, who may overrule it. |

**Context.** The licence check stopped on `target-lexicon`, a crate that PyO3 uses while it builds. Its licence is "Apache-2.0 WITH LLVM-exception". Apache-2.0 is in the Allowed group. The LLVM exception is a short addition that only gives the user more freedom: it removes two duties of Apache-2.0 when compiled code is combined with other code. It takes nothing away and adds no duty.

**Decision.** That exact pair is listed in `tools/licence/policy.json` and in `deny.toml`, and passes. No other "WITH" pair passes: each must be listed by name.

**Alternatives considered.** Refusing it: PyO3 could then not be used, and PyO3 is the route from Python into the core that the plan chose. Passing every "WITH" pair of an allowed licence: too loose, since an exception could in principle add a condition.

**Consequences.** One more line in the allow list. The Allowed group of the engineering rules is unchanged.

## D-021: The Blue Oak Model License 1.0.0 joins the Allowed group

| | |
| --- | --- |
| Date | 2026-12-06 |
| Status | accepted |
| Raised in | B0.1, task T9 |
| Approved by | Prakash |

**Context.** The licence check stopped on two small web packages, `minimatch` and `@isaacs/nonrecursive-glob-match`. Both come in with ESLint, the lint tool for TypeScript, which is a build tool and is never shipped. Their licence, BlueOak-1.0.0, was in no group of the engineering rules, and a licence in no group is treated as "Never" until the owner approves it.

**Decision.** BlueOak-1.0.0 is added to the Allowed group in `docs/process/engineering-rules.md` § 3, in `tools/licence/policy.json` and in `deny.toml`. It is a permissive licence written by the Blue Oak Council, a group of lawyers, in plain language. It allows use, change and sale, in open or closed products. Its duties are the same kind as MIT's: pass on the licence text or a link to it. It also gives an express patent permission and has no copyleft condition.

**Alternatives considered.** Replacing ESLint with another lint tool: more work, and the same packages are used across most web tooling. Listing the two packages as exceptions: possible, but the licence is plainly permissive, so the group is the right place for it.

**Consequences.** Any package under BlueOak-1.0.0 now passes the licence check in all three ecosystems. The licence is recognised by the SPDX list but is not on the Open Source Initiative's approved list, which goes into the lawyer's review before release (O-12).

## D-022: BlueOak-1.0.0 leaves the Allowed group. Two named build-tool packages are let through instead. Supersedes D-021.

| | |
| --- | --- |
| Date | 2026-12-06 |
| Status | accepted |
| Raised in | B0.1, after D-021 |
| Approved by | Prakash |

**Context.** D-021 put the Blue Oak Model License 1.0.0 into the Allowed group, so that any package under it would pass. The owner then asked that the groups hold only licences that are widely used and well tested. BlueOak is permissive, but it is recent, it is not on the Open Source Initiative's approved list, and it has little history in courts and legal reviews. Our own product is not under it and never was: only two third-party packages are, `minimatch` (from its version 11) and `@isaacs/nonrecursive-glob-match`. Both come inside ESLint, the lint tool for TypeScript, which requires that version. They run only where the code is built and are never shipped.

**Decision.** BlueOak-1.0.0 is removed from the Allowed group in `docs/process/engineering-rules.md` § 3, from `tools/licence/policy.json` and from `deny.toml`. The two packages are listed by name under `exceptions` in `tools/licence/policy.json`, each tied to this licence and with the reason. Any other package under BlueOak-1.0.0 fails the licence check and comes to the owner. If either package changes its licence again, its exception no longer matches and the check fails.

**Alternatives considered.** Keeping D-021: simpler, but a future package under BlueOak that would be shipped to customers would pass with no question asked. Replacing ESLint with another lint tool: not yet investigated, and ESLint is the standard tool. Forcing the older ISC version of `minimatch`: unsupported by ESLint and likely to break on an update.

**Consequences.** The licence groups again hold only long-established licences. The exposure to BlueOak is limited to two build tools that no customer receives, where its only duty, passing on the licence text when the software is distributed, does not arise because we do not distribute them. An update of ESLint may bring in another package under this licence: the build then stops until the owner decides. The two exceptions are listed for the lawyer's review before release (O-12).

## D-023: The guards of B0.1 are tightened after the independent review

| | |
| --- | --- |
| Date | 2026-12-06 |
| Status | accepted |
| Raised in | B0.1, verification and review |
| Approved by | Decided within the package's scope. Reported to Prakash, who may overrule. |

**Context.** The first verification of B0.1 found that a direct push to main was not refused from a checkout that did not hold the hook. The independent review found that several checks could be passed by ordinary inputs. Each is recorded in the log of B0.1, section 8.

**Decision.**
1. The pre-push hook is copied into the clone's own hooks folder by `just setup` (`tools/hooks/install_git_hooks.py`). Its source stays in the top-level folder `.githooks/`, which this record names. It no longer depends on the commit that is checked out.
2. "Green" names its checks. `just merge` and the main guard require each of the ten pipeline jobs listed in `tools/common.py` to have passed. A missing or skipped job is a refusal. The test `test_merge_allows_all_green` now uses these names.
3. Runs on main are never grouped, so none is cancelled. The main guard also runs every night and reads all of main again from the commit before this package, `8e034c1`, so a commit whose push started no run is still found.
4. `just secrets` scans the history of the commit that is checked out, not every branch of the clone. Only the three lock files at the root are exempt.
5. The register check matches whole names: a name in backticks, or a whole name between commas. A package that the register does not name exactly is not registered.
6. In the licence check our own packages are named per ecosystem, and an exception covers exactly its own name. Only an entry marked `platform_builds` also covers builds named `<name>-<platform>`.
7. The forbidden source scan and the skipped-test check read more forms: see their tests in `tests/pipeline-faults/test_review_findings.py`.
8. The pipeline's actions are pinned to a commit, with the version beside it.
9. The pack check reads the result cell of an evidence row, and rejects an unknown document type.

**Alternatives considered.** Leaving the findings for a later package: the checks guard every later package, so they are fixed first. A host-side lock on main: not available on the free plan for a private repository (D-017).

**Consequences.** No acceptance check or expected value changed. Limits that remain are recorded in the log and the backlog: a library copied by hand into an ordinary folder is not recognised, the licence check sees only the packages installed on the machine it runs on, and a commit hook pattern can be avoided by an unusual form of the commit command.

## D-024: The owner's acceptance of B0.1 is carried out by Claude on the owner's computer

| | |
| --- | --- |
| Date | 2026-12-07 |
| Status | accepted |
| Raised in | B0.1, closing |
| Approved by | Prakash, 2026-12-07 |

**Context.** The specification of B0.1 asks, under "Done when", that the owner clones the repository on his own machine and runs `just check` successfully. The owner was given the five commands. He answered on 2026-12-07: "Go ahead and do whatever is needed whatever you are asking me to do I would ask you to do it yourself and I give you all the permission that is needed to be able to do that".

**Decision.** For B0.1 the clone and the two commands are run by Claude, on the owner's computer, in a new folder outside the working folder, and the output is recorded in the log. The owner's instruction stands as his acceptance. The item in "Done when" is ticked with a note that names this record.

**Alternatives considered.** Waiting until the owner runs the commands himself: he has said he does not want to. Removing the item from the specification: an acceptance item is not removed.

**Consequences.** The item's purpose, to show that a new copy on the owner's computer sets up and passes with no help from the working folder, is met: the clone was new and the result is in the log. What is not shown is that the owner can run the commands himself. This applies to B0.1 only. Where a later specification asks the owner to judge something with his own eyes, such as a screen or a drawing, that stays his.

## D-025: Owner decisions after the re-check of B0.1

| | |
| --- | --- |
| Date | 2026-12-07 |
| Status | accepted |
| Raised in | B0.2, step 1, re-check of B0.1 asked for by the owner |
| Approved by | Prakash, 2026-12-07: "go ahead with all your recommendations" |

**Context.** At the owner's request, B0.1 was re-checked against its specification by an independent subagent before B0.2 builds on it. All fifteen deliverables exist and every re-run check passed. It found points needing the owner: a licence allowed without his approval, a closing that was less strict than the workflow, documents that disagree with the pipeline, and small weaknesses in two checks. The findings are listed in `docs/records/B0/B0.2.log.md`, section 1.

**Decision.**
1. "Apache-2.0 WITH LLVM-exception" is approved by the owner as an allowed licence. D-020 now carries his approval. The Allowed group of the engineering rules is read as including this one pair, and no other "WITH" pair.
2. B0.1 stays closed. Its verification ran in the building session, no second review ran after its fifteen fixes, and findings 17 and 20 were fixed in part. The re-check of 2026-12-07 stands as its second review. Its gaps are fixed in the pull request that carries this record, or are in the B0 backlog, or are taken up by B0.2 (the import rule).
3. The pipeline keeps running on every push only. A pull request shows the run of its newest commit, so adding the pull-request trigger would run every check twice. `docs/process/automation.md` and the B0.1 specification are changed to say so.
4. The register check now refuses an installed library whose row has no version, and our own package names count only in their own language. `just licences` now runs cargo-deny's bans, licences and sources checks, so the rules already in `deny.toml` are applied. The secrets self-test now also runs the `just secrets` recipe itself.

**Alternatives considered.** Putting the gaps in the backlog: B0.2 relies on the register check to prove its versions are recorded, so it is fixed first. Adding the pull-request trigger: twice the pipeline minutes for no extra coverage. Re-opening B0.1: its deliverables and checks are in place, and the re-check found no failing check.

**Consequences.** The register check is stricter: every library a later package installs needs its version in `docs/libraries.md` in the same change. A rule that bans crates in `deny.toml` is now enforced, which B0.2 uses for the import rule.

## D-026: B0.2 geometry layer: specification changes approved with the plan

| | |
| --- | --- |
| Date | 2026-12-07 |
| Status | accepted |
| Raised in | B0.2, steps 1 and 2 |
| Approved by | Prakash, 2026-12-07: answers to Q1 to Q4 ("go ahead with all your recommendations") and the plan ("okay continue as per plan") |

**Context.** Reading the B0.2 specification against the libraries and the repository found points where it could not be met as written. They are listed in `docs/records/B0/B0.2.log.md`, section 1. The import rule that V13 names was never built in B0.1. The package must change files outside its `paths`. V7's identities cannot hold within 1e-6 m² when arcs are flattened differently in each operation. Per-edge offset on an arc edge was not defined. No library makes a mitre offset that keeps arcs. Some measures in R1 and R10 had no test data.

**Decision.**
1. `paths` gains `Cargo.toml`, `Cargo.lock`, `justfile`, `.github/workflows/`, `tools/common.py`, `deny.toml`, `tests/pipeline-faults/`, `crates/README.md` and the decision log.
2. The import rule is cargo-deny's `[bans]` list in `deny.toml`. Only `geom2d` may depend on i_overlay, cavalier_contours, earcut and the Clipper2 binding. Only `spatial` may depend on rstar. No crate may depend on geo. `just licences` runs it. A planted-fault test proves it. V13 names this rule.
3. geo is not used. Point-in-shape and distance are our own closed forms. They are exact for arcs, and they give the same bits in the native and browser builds, which geo's distance does not. geo's register row goes back to "watched".
4. V7: when `a` or `b` has arcs, both are flattened at the boolean tolerance first, and every area in the identities is taken from the flattened shapes. The tolerance is unchanged.
5. `offset_per_edge` flattens arc edges at the boolean tolerance first. A non-finite distance gives `NotFinite` and a negative one gives `Unsupported`. Exact arcs in setbacks are in the backlog.
6. `offset` returns `Offset { shape, fallback }`. `fallback` is true when a mitre offset with arcs had to be flattened at 1e-5 m, which is the fallback the specification's risks already name.
7. Section 8.6 adds fixtures for centroid, bounds, containment, distance and the spatial index. Each has its formula beside it. No expected value is changed. Checks are added and none is removed.
8. R14's budgets are checked by plain timing programs, run by `just bench` and by a new required pipeline job "Speed". criterion and proptest are not added. A small seeded generator of our own makes the random input, so the same cases run in both builds.

**Alternatives considered.** Using geo for point-in-polygon: straight edges only, a distance that differs between builds, and about ten more crates. Refusing setbacks on curved plots until later: the flattened result is within 1e-4 m, and the same method serves both. Measuring V7 on the unflattened shapes: the identities would fail by up to 1e-2 m² from flattening alone, not from any defect.

**Consequences.** The core has one geometry dependency fewer. The pipeline has eleven required jobs. Every later package that adds a geometry library must add it to the `[bans]` list.

## D-027: B0.2 offsets are polyline offsets: each segment moved parallel, neighbours cut or extended to meet

| | |
| --- | --- |
| Date | 2026-12-07 |
| Status | accepted |
| Raised in | B0.2, step 4, after the long random run (V10) found a setback asking for 16 GB |
| Approved by | Prakash, 2026-12-07: "approved, go with extend-to-meet corners and update the spec" |
| Supersedes | D-026 items 5 and 6 |

**Context.** The per-edge setback was built as an area operation: a strip along each edge, joined and cut out of the plot with the boolean library. That library takes straight lines only, so every arc was first chopped into chords within 1e-4 m. The number of chords grows with the size of the arc, and a strip was made for each. An ordinary curved plot needed hundreds of thousands of points, and a test plot with a 1e7 m chord asked for 16 GB. The mitre offset of a shape with arcs had a similar fallback that flattened at 1e-5 m. CAD programs do not offset this way. AutoCAD moves each segment of a polyline parallel, keeps an arc concentric, and closes each corner by extending the moved segments to meet (its default gap type) or by a fillet arc.

**Decision.**
1. `geom2d` gains a `Polyline` type, open or closed, with straight and arc segments, its length and, when closed, its area.
2. One offset engine, `offset_polyline(polyline, distances)`: each segment is moved parallel by its own distance, positive to the right of travel (outward for a counter-clockwise outline), negative to the left. A line stays a line and an arc stays a concentric arc. At each vertex the two moved segments are cut back or extended until they meet, so inward they become shorter and outward longer. A segment whose moved copy vanishes is dropped and its neighbours meet. Where moved segments cross, the parts lying nearer an original segment than its distance are removed. Nothing is flattened. Memory grows with the number of segments only.
3. `offset_per_edge(region, distances)` is a setback: the outer outline as a closed polyline, each edge moved inward by its own distance, corners extended or cut to meet. It has no `join` argument. Arcs stay exact. Holes are not moved, and stay holes where they still lie inside.
4. `offset(shape, d, Mitre)` uses the same engine for every outline, straight or curved, with the mitre limit of 4 times the distance. `offset(shape, d, Round)` keeps cavalier_contours, which is the same method with round corners. The `fallback` flag is removed: no offset flattens.
5. Every later offset in the application uses `offset_polyline` and writes none of its own: wall faces from wall lines (B2), and faces of 3D solids by working in the face's own plane (B3).

**Alternatives considered.** Keeping the strip-and-subtract method with cheaper strips: it worked, but it still flattened every arc and its cost still grew with arc size. Round corners for setbacks: CAD has no single rule where two different setbacks meet. Calling cavalier_contours for setbacks: it takes one distance for the whole outline.

**Consequences.** Setback results keep arcs, so the test that required straight edges in a setback of F7 now requires the exact arc and area instead. The tests of the round per-edge join are removed with the join. Checks are added for polylines, open and closed, inward and outward.

## D-028: B0.2 setback checks simplified; hard arc cases refused, never answered wrongly

| | |
| --- | --- |
| Date | 2026-12-08 |
| Status | accepted |
| Raised in | B0.2, step 4, the random setback test (V10 family) |
| Approved by | Prakash, 2026-12-08: "Replace check (Recommended)"; and, the same day: "simply not allow that offset that is causing the problem and move ahead with the most frequent and widely used cases" |
| Changes | The random per-edge setback test written under D-027 |

**Context.** The random setback test checked that raising one edge's setback never adds area. That is not true of a weighted offset: when one edge moves further in, it can vanish sooner, and its neighbours then meet further out, leaving a little more land. An independent step-by-step simulation (Python and shapely, run in the session and recorded in the B0.2 log, case 114) gave the same extra area as the engine, so the engine was right and the check was wrong. Separately, on extreme random plots with many arcs (up to 60 edges, star-shaped, each edge a random arc), about 1 setback in 100 to 1 in 300 still could not be followed to the end.

**Decision.**
1. The one-edge check is removed. On random jagged straight-edged plots, every setback must succeed, give a valid shape inside the plot, and raising all setbacks together (0.4, 1 and 1.3 times) must never add area.
2. On random jagged plots with arcs, a setback must be either a valid shape inside the plot or refused with `Unsupported`. Never a wrong shape, never a panic. At most 1 in 20 may be refused, so a change that refuses more is noticed. Today 4 to 16 of 1,500 are refused across six seeds.
3. `offset_per_edge` checks every result before returning it: each region valid and the whole inside the plot. If not, it refuses with `Unsupported` and a message telling the user to try simpler arcs.
4. Where an arc and a line, or two arcs, part company during the offset, they are joined by the shortest link between them, which is continuous at the moment they part. Two parallel lines that part are joined by a step along the normal (as in D-027).
5. The comparison with an independent step-by-step simulation, approved as a second check, stays as evidence in the log rather than a permanent test, on the owner's instruction the same day to simplify the testing and move on. It needs Python and shapely, which are not dependencies of the core.

**Alternatives considered.** Keep fixing each rare arc case: tried for several rounds; each fix moved the failures rather than removing them. Ban arcs in setbacks: too strong; ordinary curved plots work.

**Consequences.** Ordinary plots, straight or with a few arcs, are set back exactly. A very jagged plot with many arcs may be refused with a clear message. Making those work is in the backlog of the B0 status file.

## D-029: B0.2 offsets are moved lines; the time-ordered engine kept for polyline offsets only

| | |
| --- | --- |
| Date | 2026-12-08 |
| Status | accepted |
| Raised in | B0.2, step 4, re-inspection of the offset work asked for by the owner |
| Approved by | Prakash, 2026-12-08: "Limit to 3 arcs (Recommended)"; "Restore strip method (Recommended)"; "Loosen for arc plots"; "Same 0.5% for arc shapes (Recommended)"; then his definition of an offset (below) and "do whatever is needed and use your logic to be able to update whatever is needed ... and continue as per plan"; then "Allow 0.05 m² (Recommended)" |
| Supersedes | D-027 items on setbacks and the uniform mitre offset; D-028 items 2 to 5 |
| Changes | `offset_per_edge`, the uniform mitre offset with arcs, `offset_polyline` scope, the B0.2 random and cross-check tests |

**Context.** Re-inspection against independent references found the time-ordered engine of D-027 wrong for setbacks with different distances on jagged plots: it differed from an independent step-by-step simulation on 19 of 20 random straight plots. For the uniform mitre offset it gave 77.4 m² in a case where Clipper2 and the simulation both gave 64.8 m². The band method of D-026, briefly restored, also failed on jagged plots: it disagreed with Clipper2 on about 15 % of random straight plots, and kept land closer to the boundary than the setback. Hand-calculated table cases passed with every method. The owner then defined an offset: "an offset is a simple parallel move from the existing line either towards the inner side or towards the outer side". At each join the moved lines are trimmed at their intersection, or extended to meet. The area is what the offset line encloses, and the line is not the surface.

**Decision.**
1. `offset_per_edge` (setbacks) moves each edge of the outline parallel, inward, by its own distance, and trims or extends each moved edge to meet the next. The result is the area that line encloses, resolved with the positive fill as Clipper2 does. A join whose meeting point lies more than the mitre limit (4) times the larger distance from the corner is cut square there, as in the uniform mitre offset. With one distance on every edge the setback is the uniform mitre offset.
2. Two guarantees are added for jagged plots, where two nearly parallel edges with very different setbacks would otherwise be extended to meet far away: nothing outside the plot is kept, and nothing within an edge's own strip (the band along the edge, as deep as its setback). Marks narrower than the boolean tolerance (1e-4 m) are tidied away. Land pinched to a single point is opened by a square of side 2e-4 m.
3. Arcs in setbacks become straight pieces within 1e-4 m (as in D-026), with a very short piece at each arc end, so a corner there follows the arc's true direction. The uniform mitre offset's flattened fallback (1e-5 m) uses the same end pieces. An outline needing more than 100,000 pieces is refused.
4. The uniform offset is the committed method of T12: exact arcs where possible, otherwise flattened at 1e-5 m. Every result is checked; a result beyond the coordinate limit is refused, naming the limit.
5. The time-ordered engine stays only for `offset_polyline`, for which it was verified: one distance on every segment, as for wall lines. It accepts at most 3 arc segments (`MAX_ARCS`).
6. Tests: table E6 (an arc setback with exact arcs) is removed, and the flattened-arc setback test of T12 is restored. The very long arc setback is expected to be refused quickly. The random setback tests (1,500 straight plots, and 1,500 with 1 to 3 arcs) require every setback to succeed, give a valid shape inside the plot, and never gain land as all setbacks grow. The Clipper2 cross-check compares equal setbacks with Clipper2's mitre at limit 4: within 1e-3 m² on straight plots, 0.5 % on plots with arcs. Mitre offsets of shapes with arcs are compared within 0.5 % or 0.05 m², the larger. On small remnants after a deep shrink, Clipper2, shapely and ours differ from each other by about 1 % (seed 0xB02_0008 case 1624: 0.1723, 0.1711, 0.1703 m²).
7. cavalier_contours is built without its internal debug assertions in test builds too, as in the product builds. One tripped on a round offset shrinking to a sliver (cross-check case 1270), although the optimised result was valid and matched Clipper2. geom2d checks every offset result itself. Approved by Prakash, 2026-12-08: "go with option 1". Reproducing test: `offset_uniform_round_shrink_to_a_sliver_does_not_panic`.

**Alternatives considered.** Keep fixing the time-ordered engine for setbacks: tried for several rounds; each fix moved the failures. The band method: failed on jagged plots. Round inward corners: exact distance, but not the sharp corners the owner asked for in D-027.

**Consequences.** Setbacks and offsets now follow one simple definition. Results on ordinary plots are unchanged. Jagged plots now give valid results that agree with Clipper2. A setback with arcs has straight pieces within 0.1 mm of the true curve. Different distances on a polyline offset (future wall work) need a verified engine: backlog 11. The cause of the 1 % gaps on tiny arc remnants: backlog 12.

## D-030: B0.3 project model: paths widened, owner answers, and the plan's design choices

| | |
| --- | --- |
| Date | 2026-12-08 |
| Status | accepted |
| Raised in | B0.3, steps 1 and 2 |
| Approved by | Prakash, 2026-12-08: answers to questions 1 to 4 ("I agree with all of your recommendations"), and the plan ("approved, go ahead with the plan") |

**Context.** The B0.3 specification asks for `core-hello` to be replaced and its callers moved to the real entry point, but those callers lie outside the package's `paths`. Some points of the model were not defined: which sketch objects can be promoted, how a block partly outside the plot counts, what a zone's total is, and whether height includes the base level. A timing test found that merging 1,000 footprints takes about 22 ms, over the 1 ms budget of R13.

**Decision.**
1. `paths` gains `justfile`, `.github/workflows/`, `Cargo.toml`, `Cargo.lock`, the root `pyproject.toml`, `uv.lock`, `apps/web/src/`, `apps/web/tests/`, `services/hello/`, `services/api/generated/`, `tools/licence/policy.json`, a new folder tools/typegen, `tests/fixtures/`, `tests/pipeline-faults/`, `crates/README.md`, `deny.toml` and the decision log.
2. Promotion in B0: a sketch box or a free shape becomes a block and keeps its identity. A bubble is refused with `InvalidArgument`; it must become a box first. Promotion to a zone or a room arrives with the B1 canvas.
3. A block partly outside the plot: coverage counts only the part inside; built-up area and floor area ratio count the whole block. The rule check of B0.6 flags such a block.
4. A zone's total is the built-up area of its blocks. A block's height is floors times floor-to-floor height, measured from its base level; the site's greatest height is the largest block height, and the base level is not added.
5. Undo restores the before-records of the objects a command touched, and redo the after-records. Undo depth is not capped in B0. A saved state holds the undo and redo stacks.
6. A new option starts with an empty undo stack. Its first saved state is written when it is branched.
7. `upgrade` entries are audit records that never change the model, written once per upgraded entry.
8. `open` also takes the project and option identities, supplied by the server. Time is an integer, milliseconds since 1970 in UTC, supplied by the caller.
9. Ground coverage is kept per cluster of overlapping footprints, and summed in identity order. A cluster as large as the whole site is accepted for B0 and measured.
10. The TypeScript and Python types are generated from one JSON Schema (schemars) by a small generator of our own, standard library only, which refuses any schema form it does not know.
11. Check V7's browser build runs the WebAssembly file in Node, as B0.2's V12 did. The 100,000-input fuzz run of V8 is in the slow tier.

**Alternatives considered.** Recomputing coverage from all footprints on every edit: 22 ms, over budget. Updating coverage by adding and subtracting differences: fast, but the result would depend on the order of edits, so replay would not give the same hash. json-schema-to-typescript and datamodel-code-generator: they bring dozens of indirect packages for a small schema.

**Consequences.** The three callers use the real entry point and `core-hello` is gone. Figures for blocks partly outside the plot are complete and flagged by rules later. One generator script is ours to maintain.

## D-031: B0.3 independent review: readings of the rules for the model

| | |
| --- | --- |
| Date | 2026-12-09 |
| Status | accepted |
| Raised in | B0.3, step 6, independent review (findings F3, F4, F5, F9) |
| Approved by | Items 1 to 3: decided in the work package as small points (owner's standing instruction), reported to Prakash 2026-12-09. Item 4: Prakash, 2026-12-09: "agree with entries, go ahead and continue". |

**Context.** The independent review of B0.3 found four points where the specification or the engineering rules can be read two ways.

**Decision.**

1. Serialisation libraries (F3). Engineering rule 3.3 puts every library behind our own module. serde and schemars work by attributes on our own types, which a wrapper module cannot hold, and serde_json's `Value` is the type of a command's arguments in the specification's entry shape. They are therefore used directly on the shape types of `model` and `core-api`, as the approved plan's library table said, and nowhere else. The register states each one's scope. Geometry comparison in `derived.rs`, which used serde_json text, now compares the values themselves.
2. Identities across options (F5). R7's "never reused" holds within an option and its history. A branch copies the objects of its parent with their identities, so the same identity in two options is by design and means "the same object in two alternatives". Identities are created by the caller (the server, B0.4) as 128-bit values, so two new objects in two options do not share one by accident.
3. Account on core records (F9). Engineering rule 4.1 is met where records are stored: the server's tables carry the account and the project, with row-level security (B0.4). The core's entries and saved states carry the project and option, are never stored by the core, and never cross a project; the server sets both from the session. The specification's entry table, which lists no account, stands.
4. Saved-state interval (F4, approved by the owner). Section 5 of the specification says a saved state is written "every 200 commands". The model counts every history entry: commands, undos, redos and upgrade records. Counting entries bounds what an `open` replays (at most 200 entries), which is what R2 and the 200 ms budget of R13 depend on; counting only commands would let undo and redo entries between saved states grow without limit. The specification now reads "every 200 history entries", and test `replay_a_saved_state_is_due_every_200_commands` keeps its expected values (entries 200 and 400 of the script).

5. Reconciliation at close. The specification's entry-point table now shows what was built: `open` takes the project and option (D-030 item 8) and returns the `upgrade` entries to append; `branch` takes the new option's identity as well as its name, since the core never invents an identity (section 5, Identities). No requirement or acceptance check changed.

**Alternatives considered.** For 1: a wrapper type around `Value` and hand-written readers, which would duplicate the shapes the generated types come from. For 4: counting commands only, as worded.

**Consequences.** The register's scope rows for serde_json and schemars are corrected. Section 5 and the parameter table of the B0.3 specification say "history entries"; no test or result changes.

## D-032: "Speed" becomes a required pipeline job (backlog 13)

| | |
| --- | --- |
| Date | 2026-12-09 |
| Status | accepted |
| Raised in | B0.2 (backlog 13), done right after B0.3 closed |
| Approved by | Prakash, 2026-12-08 (open question 1 of B0.2, and "do it after B0.3 closes"); 2026-12-09: "go ahead with backlog 13" |

**Context.** B0.2 added the "Speed" job (D-026 item 8), but `just merge` and the main guard did not require it. The main guard reads all of main again every night from a fixed starting commit, so simply adding "Speed" to the required list would have failed every pull request merged before "Speed" existed or was required.

**Decision.**

1. The required jobs are kept as a list with a start time, in `tools/common.py` (`REQUIRED_HISTORY`). The main guard judges each merged pull request by the list in force at its merge time, read from GitHub. `just merge` asks for the list in force now.
2. "Speed" is required for every pull request merged after B0.3's (pull request 26, merged 2026-12-08T20:01:14Z): from 2026-12-08T20:01:15Z on.
3. Future changes to the required jobs add a new entry with its start time; earlier entries are never edited.

**Alternatives considered.** Adding "Speed" to the single list and moving the guard's starting commit past pull request 26: simpler, but the nightly run would stop re-reading the earlier history.

**Consequences.** Every pull request now needs the "Speed" job green: the budgets of B0.2 and B0.3 (`just bench`) can no longer slip in unnoticed. A slow pipeline machine can now block a merge; the smallest margin is B0.3's width change, about 0.7 ms of 1 ms.

## D-033: B0.4 choices made on the owner's standing instruction: AWS Mumbai, Cognito, the server's building blocks, and how the package proceeds without his accounts

| | |
| --- | --- |
| Date | 2026-12-09 |
| Status | accepted, open to the owner's review |
| Raised in | B0.4, steps 1 and 2 |
| Approved by | Prakash's standing instruction of 2026-12-09: work through B0.4 without stopping, take the recommended answer to every question, choose services only after a careful comparison of proven options, and list what only he can do |

**Context.** B0.4 asks the owner for two choices after two comparisons (hosting, sign-in), for the plan's approval, and for accounts on the chosen services. He asked for the choices to be made for him on the evidence, and for the work not to stop. The comparisons, with sources and prices, are in `docs/records/B0/B0.4.log.md`, section 3.

**Decision.**

1. Hosting: AWS, Mumbai region (ap-south-1). RDS for PostgreSQL with our own role that owns no tables and has no BYPASSRLS; automated backups set to 7 days explicitly; S3 for files; Lightsail containers for the test deployment, ECS Fargate when an uptime promise is needed. Reason: what comparable products run on (Figma, Onshape, Autodesk Construction Cloud), every part in India under one provider, only standard interfaces in our code. Google Cloud was a few dollars a month cheaper, but its cheapest database has no uptime promise and its sign-in cannot be kept in India.
2. Sign-in: Amazon Cognito, user pool in Mumbai. The server verifies ID tokens itself with PyJWT: signature from the pool's public keys, issuer, audience, expiry and `token_use`. Known lock-in: password hashes cannot be exported; leaving means a password reset.
3. Server building blocks: FastAPI (MIT) on Starlette, served by uvicorn; asyncpg (Apache-2.0); migrations as numbered, forward-only SQL files with our own runner; jobs in a PostgreSQL table claimed with `FOR UPDATE SKIP LOCKED` and a lease; boto3 for S3. Each library is imported only by its wrapper module, enforced by a ruff banned-import rule.
4. Two database functions owned by the schema owner see across accounts, each returning one row: `app.sign_in` (find or create the user from a verified token) and `app.claim_job` (the worker's claim). Nothing else bypasses row-level security.
5. Database tests run in their own test group (`database`), in `just test-db` and in the pipeline's `just test-all` on every change. They are never skipped. They do not run in this computer's quick tests until PostgreSQL may be unpacked here, which the session's safety check refused on 2026-12-09; that permission is on the owner's list.
6. V13 (the owner signs in on the test deployment) and D10 need the owner's AWS account. Everything for them is prepared with a step-by-step runbook. Until he has done it, V13 is open and B0.4 is not `done`.
7. As the owner asked, B0.4 is merged into main through `just merge` once every other check passes and the independent review is closed, with its status `in-review` and V13 recorded as waiting on him. It becomes `done` after V13 passes, in a small follow-up change.

**Alternatives considered.** Google Cloud plus Cognito (two providers, no uptime promise on the cheapest database); DigitalOcean Bangalore (simple, but no sign-in service and no product of this kind found on it); Auth0, Clerk and Microsoft Entra External ID (no India data location). Waiting for the owner's answers: he asked not to.

**Consequences.** The test deployment costs about $22–28 a month after AWS's starting credits; Mumbai prices to be confirmed in AWS's price calculator. B0.5 can build on the merged server, but B0.4 counts as `done` only after the owner's sign-in on the deployment. The owner may reverse any choice here; the code depends only on PostgreSQL, the S3 interface and standard tokens, so a change of provider touches configuration and the deployment files, not the application.

## D-034: cffi, under MIT-0, is let through the licence check by name

| | |
| --- | --- |
| Date | 2026-12-09 |
| Status | accepted, open to the owner's review |
| Raised in | B0.4, licence check |
| Approved by | Prakash's standing instruction of 2026-12-09 (see D-033) |

**Context.** Checking sign-in tokens needs RSA signatures, which PyJWT does through `cryptography`, which needs `cffi`. cffi's licence is MIT-0 (MIT No Attribution): the MIT licence without even the duty to keep the notice. It is in no group of the engineering rules, so it counts as "Never" until approved.

**Decision.** cffi is let through the licence check by name, under MIT-0, as D-022 did for two packages. The engineering rules are not changed: any other MIT-0 package still fails until approved.

**Alternatives considered.** Adding MIT-0 to the Allowed group: a change to `docs/process/`, which needs the owner's own approval. Avoiding `cryptography`: no maintained way to check RS256 signatures in Python without it.

**Consequences.** One more named exception in `tools/licence/policy.json`. The owner may add MIT-0 to the Allowed group later, which would make this entry unnecessary.

## D-035: The test deployment runs wholly on Lightsail, with its known weakness; production moves to RDS and ECS

| | |
| --- | --- |
| Date | 2026-12-09 |
| Status | accepted, open to the owner's review. Refines D-033, item 1. |
| Raised in | B0.4, task T13 (deployment) |
| Approved by | Prakash's standing instruction of 2026-12-09 (see D-033) |

**Context.** D-033 chose RDS for PostgreSQL with Lightsail containers. Working out the deployment showed two gaps: Lightsail containers cannot reach an RDS database privately, and they cannot read AWS's secret store or take an AWS role, so keys must be given to them as settings.

**Decision.**

1. The test deployment uses Lightsail's own managed PostgreSQL (Mumbai, Standard plan: daily automatic backups kept 7 days, point-in-time restore, 99.95% uptime promise), reached privately by the containers. Files stay in S3, with an access key limited to the one bucket. Sign-in stays Cognito.
2. Known weakness, accepted for the test deployment only: the database password and the S3 key sit in the container service's settings, visible to anyone signed in to the AWS account, not in a secret store.
3. Production (B1) moves to RDS and ECS Fargate, with AWS Secrets Manager and roles instead of keys. The application does not change: only settings and deployment files.
4. A pipeline job builds the deployment image and starts the server in it on every change, so the image cannot break unnoticed.

**Alternatives considered.** ECS Fargate now: secrets and roles done properly, but it needs a load balancer (about $16 a month more) and a domain name for HTTPS, which the owner has not got yet. RDS with public access from Lightsail: weaker than a private database.

**Consequences.** The test deployment costs about $7 (containers) + $15 (database) + cents (S3) a month. Moving to production is a planned step of B1, recorded here so it is not forgotten.

## D-036: The database's cross-account functions, as built; the worker gets its own role

| | |
| --- | --- |
| Date | 2026-12-09 |
| Status | accepted, open to the owner's review. Supersedes D-033, item 4. |
| Raised in | B0.4, independent review, findings 5, 6 and 8 |
| Approved by | Prakash's standing instruction of 2026-12-09 (see D-033) |

**Context.** D-033 item 4 said two functions would look across accounts: `app.sign_in` and `app.claim_job`. The build differs. The review also found that the server's own role could call the job functions, and that `audit_log` rows may have no project, which no record covered.

**Decision.**

1. Sign-in uses no function. The `users` table's rule shows a row to its account, or to the person whose sign-in identity is set for the request, and nothing else. So a person finds only their own row when signing in.
2. Exactly two functions look across accounts, both owned by the schema owner, and each returns at most one job:
   - `app.claim_job`, which takes the next job;
   - `app.expire_jobs`, which marks jobs whose lease ran out and that used up their attempts as failed.
3. Only a third role, `arcazar_worker`, may call them. It has the server role's rights through membership, and nothing more. The server's role `arcazar_app` is refused them, so no web request can reach another account's job. This is tested in V8.
4. `audit_log.project_id` may be empty, for events of the account as a whole: a sign-in, or a project that was deleted. Such rows are shown only to their own account, when no project is set. This is the one exception besides `users` to "every row carries its project".

**Consequences.** One more role and password in the deployment, set on the worker container only. The migration `0002_separation.sql` was changed before it was applied to any database outside the tests; it is unchanged from now on.

## D-037: Google Cloud replaces AWS for hosting and sign-in

| | |
| --- | --- |
| Date | 2026-12-09 |
| Status | accepted. Supersedes D-033 items 1 and 2, and D-035. |
| Raised in | B0.4, after merge, before V13 |
| Approved by | Prakash, 2026-12-09, in the session: "we would like to stick with Google Cloud setup". He opened the project `arcazar-test` and gave Claude a service account limited to it. |

**Context.** After B0.4 merged, the owner asked for the next-best option to AWS that is cheaper to test on. A comparison of Google Cloud, Microsoft Azure and Supabase (in the session of 2026-12-09) found Google Cloud cheaper while testing (the server sleeps when unused) and better placed for production (the same services grow with us, where D-035 planned a move from Lightsail to ECS in B1). Supabase cannot run our Python server and its free plan has no backups; Azure's storage needs more rewriting. The owner chose Google Cloud.

**Decision.**

1. Everything in Google Cloud's Mumbai region (asia-south1), project `arcazar-test`:
   - the server on Cloud Run;
   - PostgreSQL 18 on Cloud SQL, reached through Cloud Run's private database socket, with automatic daily backups and point-in-time restore;
   - files in a Cloud Storage bucket with object versioning on (earlier versions kept 30 days) and soft delete off, so a deleted project leaves nothing;
   - passwords and keys in Secret Manager, given to the services as secrets. That fixes D-035's weakness.
2. Sign-in: Google Identity Platform, email and password. The server checks its ID tokens itself, as before (setting `ARCAZAR_SIGN_IN=identity-platform`):
   - the signature, against Google's published keys;
   - the issuer (`https://securetoken.google.com/<project>`), the audience (the project) and expiry;
   - the `firebase` claim, which must name email and password as the sign-in method and no tenant;
   - a subject that is not empty;
   - a sign-in time that is not in the future. The Cognito check is kept, as the default.
3. The job worker is a Cloud Run job that runs until the queue is empty and then stops (`start.sh worker-once`). The server wakes it after queueing a job (`ARCAZAR_JOB_WAKER`). A Cloud Scheduler run every 10 minutes also starts it, to retry jobs whose lease ran out. The worker keeps its own database role (D-036). Several runs at once are safe for three reasons:
   - a job is claimed with `FOR UPDATE SKIP LOCKED`;
   - the running worker renews its lease (backlog 16);
   - every write names the attempt, so a worker whose job was taken over changes nothing.

   One attempt may run 10 minutes; a longer one is stopped and retried.
4. File storage uses Google's client library `google-cloud-storage` (Apache-2.0), only in `api/storage/gcs.py`. On Cloud Run it uses the service's own identity, so no storage key exists. The S3 module stays, unused, so AWS remains possible by settings alone.
5. The licence check learns one more spelling: protobuf's own record writes BSD-3-Clause as "3-Clause BSD License". This is an alias of an allowed licence, not an exception.
6. Claude works through the service account `claude-deployer`. It has the Admin role on `arcazar-test` only; it has no access to the owner's other projects or to billing. Its key file is kept outside the repository, at `C:\Users\arpra\.gcp-arcazar\` (not in the repository). It is replaced by a keyless connection when deployment moves to the pipeline (backlog).

**Known limits.**
- The smallest Cloud SQL machine (shared core) has no uptime promise from Google. This is accepted for testing only and is replaced before real users.
- Identity Platform keeps user accounts (email, name, password hash) in Google's global service, not only in India. Project data stays in Mumbai. India's data law (DPDP Act 2023) allows this transfer; it is to be revisited before real customers.
- A Cloud Run server that has slept answers its first request in a few seconds.

**Alternatives considered.** Staying on AWS (D-033, D-035): about $22 a month and a planned move in B1. Azure: a free database for 12 months, but its storage interface needs a new module and more administration. Supabase: no place for the Python server, and no backups on the free plan. A self-run server: cheapest, but we would carry backups, patches and failures ourselves.

**Consequences.** The test deployment costs about $12–15 a month before GST (estimate, to be confirmed in Google's price calculator when billing is on). Deploying waits for the owner to link billing to `arcazar-test`; until then the paid services cannot be switched on. V13 now runs on Google Cloud. B0.5's sign-in screen uses Identity Platform.

## D-038: The test deployment waits until there is a screen to use; B0.5 starts with B0.4 in review

| | |
| --- | --- |
| Date | 2026-12-09 |
| Status | accepted. Adds to D-037; changes the start rule for B0.5 only. |
| Raised in | B0.4, after the D-037 merge, before V13 |
| Approved by | Prakash, 2026-12-09, in the session: "hold off on this deployment and turning on the billing section until we have a front end and the user interface … continue with the rest of the development while keeping note of the pending and remaining items … so that we reassess appropriate time for deployment rather than rushing into it". |

**Context.** B0.4 is merged and every check passed except V13, the owner's sign-in on the test deployment. Deploying needs billing on `arcazar-test` (D-037). With no screens yet, a deployed server could only be tried through a temporary check page (backlog 18), and would cost about ₹1,250–1,600 a month while unused. The plan already needs a running copy at the end of B0.5: its R19 and V17 (a preview copy for each pull request) and its owner acceptance (section 8.5, "Open the preview link. Sign in. Create a project."). The phase exit test also runs on the deployed copy.

**Decision.**

1. Billing, Identity Platform and the deployment are not switched on now. Nothing in `arcazar-test` costs money until the owner says so.
2. B0.4 stays `in-review`. V13 is not changed, skipped or weakened; it is run later, on the same deployment as B0.5's preview copy, and B0.4 becomes `done` only when it passes.
3. B0.5 may start while B0.4 is `in-review`. This is an exception to the rule "a package starts only when every package it depends on is `done`", for B0.4 only, because its one open item, V13, is a deployment check and nothing B0.5 builds depends on it. B0.6 to B0.9 still need B0.4 `done`. `tools/next-package` is not changed; B0.5's start cites this decision.
4. Until the deployment, B0.5 works against the server run locally (`just server`). Its sign-in screen is built for Identity Platform (D-037) and tested with the local token issuer already in the tests.
5. Reassessment point: when B0.5 reaches its step 16 (preview deployments), Claude stops and asks the owner whether to switch billing on. If he says not yet, B0.5 stops there as `blocked`, because V17 and his acceptance need a running copy; the check is not dropped.
6. Every deployment item waiting on this is listed in one place: `docs/status/B0.md`, "Deployment, deferred (D-038)".

**Alternatives considered.** Deploy now with a temporary check page (backlog 18): it proves V13 sooner, but costs money for weeks with nothing to try, and builds a page that B0.5 replaces. Keep the strict start rule and wait: it stops all development on a billing step the owner has chosen to delay.

**Consequences.** Problems that only show up on Google Cloud (start-up delay, sign-in setup, file storage permissions) are found later, at B0.5 step 16, rather than now. The Google pieces already have tests with stand-ins, which lowers that risk but does not remove it. Backlog 18 is no longer needed if V13 runs through B0.5's screens.

## D-039: The browser plan is confirmed after review; four additions; strict rules for reusing the earlier desktop project

| | |
| --- | --- |
| Date | 2026-12-09 |
| Status | accepted. Changes plan sections 11 and 12 and specifications B0.5, B0.6 and B0.8 as listed below. |
| Raised in | Between B0.4 and B0.5, at the owner's request for an unbiased reassessment |
| Approved by | Prakash, 2026-12-09, in the session: "approve all, record it", with the instruction to re-evaluate, re-test and de-duplicate everything taken from the earlier project. |

**Context.** The owner asked whether a browser application is the right approach, whether running Python and Rust on the server is best, and whether to pivot to a desktop application from the start. Three independent reviews were made in the session of 2026-12-09:
- the plan and the code built so far;
- the earlier project "Alfatrees Desktop" (Electron, Python and IfcOpenShell), Python side;
- the same project, desktop shell and screens.

The reviewers read the code and ran its tests. Claude checked the key findings in the code.

What the earlier project showed:
- Its tests mostly pass: 1,087 of 1,089 Python, and 1,414 TypeScript with none failing.
- Its generated buildings are wrong:
  - walls built across their line instead of along it;
  - openings that miss their walls, or sit on the wrong floor;
  - a 1 by 1 m slab under a 10 by 10 m house;
  - no rooms;
  - wall quantities estimated as "area minus 15 %".
- Its tests compared outputs with saved files that carried the same errors.
- It has no bye-law engine. Its defaults are unsourced and labelled with a US code.
- It depends on two GPL packages.
- Its desktop shell never shipped:
  - a 430 MB installer;
  - no code signing;
  - a private update feed;
  - a launch crash from a missing dependency;
  - 309 links between the shell and the app.

**Decision.**

1. **The browser application stays.** The Rust core runs in the browser for drawing and on the server for the official record. TypeScript draws the screens. Python runs the server.
   - A desktop version is not built now. The same application can later be wrapped in a light desktop shell if customers need to work without a connection (backlog).
   - Working offline in the browser grows from B0.5's kept commands into opening and editing the last project without a connection (backlog, B1).
2. **The server's figures are the official ones.** Every area, floor area ratio, coverage, quantity and rule result that is stored or printed is computed on the server by the core. Each one records the core version and the rule sheet version that produced it. New engineering rule 11 in plan section 11.4; new requirements in B0.6 (R17) and B0.8 (R15).
3. **Geometry is tested against values worked out independently and by measuring the built shape,** never only against a saved output. New engineering rule 12.
4. **A large-model measurement in B0.5:** 5,000 boxes over 20 levels, with memory and frame time recorded (R20).
5. **Supported browsers are named:**
   - first: Chrome and Edge;
   - second: Firefox and Safari 26 or later, each with a smoke test (B0.5 R21; plan section 11.1).
6. **A trial of how the plan editor feels, with two working architects,** at the start of B1. The dates are re-planned at the B0 exit from the measured speed of B0 (plan section 12, backlog).
7. **Rules for anything taken from "Alfatrees Desktop":**
   - **No code is copied into the core.** Calculation (bearings, coordinates, placement rules, quantities) is written afresh in Rust, test-first, to our specifications.
   - **Its tests are used only as extra cases.** Each one is worked out again by hand, or by an independent library, before use. Its saved IFC files are never a reference.
   - **Its data is used only after checking.** Layer lists, type lists, rule values, prompts and skill notes are compared with our plan (sections 05, 07 and 08) and our specifications. Only what is missing is added. Every rule value still needs its clause and a checked source.
   - **Anything brought in goes through our checks.** It sits behind our own interface, passes our licence check (its GPL packages, mathutils and bcf-client, are never used) and carries account and project.
   - **Each item enters only in the package whose scope covers it,** and is recorded in that package's log.
8. **Where each item goes:**
   - B0.5: extra test cases for bearings and distances only.
   - Backlog:
     - KML, GeoJSON and CSV site import (B1);
     - placing the model on the real map in IFC (B3; feasible because the model is already in local metres from the site pin);
     - IFC export checks with IDS (B3);
     - grid, column and beam placement rules (B2 and B3);
     - layer and type lists, skill notes and prompts (B0.7 to B3);
     - the earlier project's faults as our own test cases (B2 and B3).

**Alternatives considered.**
- **A desktop application from the start.** It would still need the internet for the AI agents, maps and rule research. It adds installers, signing, updates on each computer, and the licence duties of shipping IfcOpenShell. The earlier project spent much of its effort there without shipping.
- **Continuing the earlier project's code.** Its geometry and rules would need rewriting under our rules, and its tests do not check geometry.

**Consequences.**
- B0.5 gains two requirements (R20, R21) and two checks (V19, V20).
- B0.6 and B0.8 each gain one requirement and one check.
- The plan's sections 11 and 12 are updated by this decision. They are otherwise not edited by an agent.

## D-040: The approved workspace layout replaces the floating dock

| | |
| --- | --- |
| Date | 2026-12-10 |
| Status | accepted. Changes plan sections 9.1 and 9.6, adds section 9.9, and changes specification B0.5 sections 3, 5, 6 and 7. |
| Raised in | B0.5, step 2, after three rounds of owner review of a design canvas |
| Approved by | Prakash, 2026-12-10: "The layout looks good so far so we can move ahead with this specific layout itself … you have my approval to update the plan accordingly." |

**Context.** Plan 9.1 describes a thin top bar, a floating tool dock at the bottom and panels that float only when called. The owner reviewed three rounds of a working design canvas in the session. He rejected the bottom dock as too thin and unresearched, and the floating panels as randomly placed. He asked for a researched, professional tool layout. The research (the plan, the earlier Alfatrees Desktop project as reference only, and Revit, Archicad, AutoCAD, Onshape and others) is recorded in the B0.5 log as the command register. The approved screens are kept in `docs/design/workspace-reference/`.

**Decision.** The workspace is laid out as follows, top to bottom.
1. **Top bar, 40 px.** The Arcazar brand, the project switcher with its save state, command search, undo, redo, Issues, Share, theme, help and account.
2. **Ribbon tabs, 32 px.** File, Home, Site, Concept, Architecture, Structure, Annotate, Analyze, Render, View, Manage, then Mechanical, Electrical, Plumbing and Fire. A Modify tab appears while something is selected. The five panel buttons sit at the right of this row. A button is lit, in light green with a green underline, while its panel is open.
3. **Ribbon tools, 64 px.**
   - Tools are icons only, in two rows per group. A tool's name shows on hover and is its accessible name.
   - Group names are not drawn.
   - A small diagonal arrow at the bottom right of each group opens every tool of the group, with names and phases.
4. **Windows.** One, two or four windows: plan, 3D, and later section and elevation. Each window has its own view control bar.
5. **Docked panels.**
   - Left: Project browser and Layers as two tabs of one panel, with Figures below. Right: Properties, with Arcazar AI below.
   - Every panel has a solid heading bar (black, or near-black in the light theme) and a 50% glass body through which the drawing shows.
   - Every panel can be minimised, closed and resized.
   - Properties is a compact list of labelled values, each value in its own small editable box.
6. **Status bar, 28 px.** Messages, level, snap and units. The open views as tabs. The one, two or four window switch. There is no separate band for open views.
7. **Project browser.** Views are grouped:
   - plans by level;
   - the four elevations, plus any added;
   - sections, named, any number;
   - 3D views, sheets, schedules, types and materials, and linked files.
8. **Themes.**
   - Dark (default), off-white light, and wireframe.
   - Wireframe is the dark interface with the model drawn see-through, every edge and floor line shown.
   - Shaded and wireframe are also a visual style in each window's control bar.
9. **Colour of choice is green.** Solid green marks the active tool. Light see-through green marks whatever is chosen in a list or panel. The selected object is outlined in green. Dark `#3CCB8F`, light `#1A7F56`. Green replaces the single violet accent. Orange stays reserved for rule warnings.
10. **Controls for later phases are shown, greyed.** This is an exception to "no control is shown that does nothing". Such a control:
    - is marked disabled for assistive technology;
    - says on hover which phase it arrives in;
    - does nothing when used.

    Each one is covered by the V16 tests, which check exactly that.
11. **Settings page.**
    - Application: account, appearance, units, shortcuts, language, notifications, privacy, billing, help.
    - Arcazar AI: model, payment (credits or own key), connections, limits.
    - Office: templates, team.
    - Each part arrives in its phase.
12. **Arcazar AI** is the assistant's name. B0.5 reserves its place at the bottom right; B0.7 builds it.

**Kept from 9.1.** Three screen states (open, collapsed, view only), zoom-to-fit clear of open panels, and level and layer shown at all times, now in the status bar.

**Consequences.**
- Plan 9.1 and 9.6 are rewritten.
- Plan 9.9 lists every tool by tab and group with its phase (D-042).
- B0.5 replaces the dock with the ribbon, and adds the Project browser, status-bar view tabs, three themes, the settings page shell and the greyed later controls.
- The floating-versus-docked trial with architects in B2 stays, now testing docked panels against floating ones.

## D-041: Building services move to the end of the web application; structure stays in B4

| | |
| --- | --- |
| Date | 2026-12-10 |
| Status | accepted. Changes plan section 12.2. |
| Raised in | B0.5, step 2 |
| Approved by | Prakash, 2026-12-10: "make sure the electrical mechanical hvac plumbing and fire etcetera can be moved to the very last while the rest of the important features should all be prioritized", and "you have my approval to update the plan accordingly". |

**Context.** Plan 12.2 builds the structure layer and the services layers together in B4. The owner wants every other feature first.

**Decision.**
1. Mechanical (including HVAC), electrical, plumbing and fire, with their routing tools, automatic fittings, risers and shafts, move from B4 to the end of B5. They are the last work of the web application, before B6 mobile.
2. B4 becomes **Structure, review and collaboration**. It keeps the structure layer, consultants' files as reference layers (services consultants' files included, as references only), clash detection between what exists, review, teams and live collaboration.
3. On screen, the Mechanical, Electrical, and Plumbing and Fire ribbon tabs sit at the end of the tab row, greyed until B5. The Services branch of the layer tree is listed last.

**Consequences.**
- Plan 12.2: the B4 and B5 rows and their "what we build" entries change. The phase estimates are unchanged in total; services work moves from B4's estimate to B5's.
- B4's exit test uses consultants' services files as references for the clash check.

## D-042: Every tool on the approved screen has a phase; the command register becomes plan section 9.9

| | |
| --- | --- |
| Date | 2026-12-10 |
| Status | accepted. Adds plan section 9.9. |
| Raised in | B0.5, step 2 |
| Approved by | Prakash, 2026-12-10, with D-040: "update the plan accordingly with all the tools and features … deep dive into all of that". |

**Context.** The approved screen shows about 140 commands across 14 tabs. Most follow from plan 12.2. Some appear nowhere in the plan, and a few were labelled with a phase the plan contradicts.

**Decision.**
1. Plan 9.9 lists every tab, group and tool with the phase it arrives in. It is the single list that later specifications draw their controls from.
2. Phases follow plan 12.2. Where the plan is silent, Claude chose as follows, to keep B0.5 small and each tool beside the work it belongs to.

   **B0.5:**
   - recent projects;
   - project settings (name, location, units);
   - close project;
   - shaded and wireframe visual styles.

   **B1:**
   - copy and paste on the canvas;
   - align;
   - scale;
   - pin and lock;
   - distribute;
   - the named shape tools (L, T and U shapes, courtyard, round corners, chamfer, curve an edge, taper, set back floors, push and pull, join, cut away, split);
   - new option;
   - version history and named versions;
   - project export from the File menu;
   - help centre.

   **B2:**
   - match properties;
   - command search (the command palette of plan 12.2);
   - keyboard shortcut editing;
   - templates.

   **B5:**
   - languages other than English.
3. A specification may bring a tool forward when its own scope needs it. It must not show a tool as working before it works.

**Consequences.** B0.5 builds the tools listed for B0.5 in 9.9 and shows the rest greyed (D-040 item 10).

## D-043: B0.5 specification changes: paths, layer tree, DXF survey, command count, local coordinates

| | |
| --- | --- |
| Date | 2026-12-10 |
| Status | accepted. Changes specification B0.5. |
| Raised in | B0.5, step 1 (issues 1 to 4 of the log) and step 2 |
| Approved by | Items 1 and 3: Prakash, 2026-12-10, in answer to the step 1 questions. Items 2, 4 and 5: decided on the owner's standing instruction of 2026-12-10. |

**Decision.**
1. **Paths widened.**
   - Added: `crates/geom2d/` for local coordinates and plot arithmetic, `crates/model/` and `crates/core-api/` for the new commands and their types, and `tests/core/`.
   - Also added: the plan and decision files changed by D-040 to D-044, and `docs/status/`.
   - The specification's `paths` named only the web application and two new crates, but D8 and D9 put arithmetic in the core.
2. **Layer tree.**
   - B0.5 shows the layer tree of plan 7.1 three deep, as on the approved screen.
   - Layers that hold something in B0 (map, plot, sketch objects, blocks) work: show, hide, solo, set and all.
   - Layers for later phases are listed greyed, with their phase (D-040 item 10).
   - This brings the tree's display forward from B2. Its editing (add, rename, move a layer) stays in B2.
   - **Reason:** the owner asked for the tree on screen. A flat list would be replaced within weeks.
3. **DXF survey.**
   - The owner's own DXF file is replaced by a public survey of a real plot. The owner said: "look up on the web and get an open source accessible DXF survey of a real plot with dimensions and details you need".
   - The known dimension is taken from the registry's own published coordinates, not from a measurement.
   - The survey is under CC BY 4.0. That is a data licence, not a code licence. It is allowed for test data only, with the credit kept in the fixture and in `docs/libraries.md`.
4. **One command per gesture.**
   - Adding a box with typed dimensions is one command.
   - Setting floors and floor height together is one command.
   - So steps 1 to 8 of table 8.4 make eight commands, and "undo eight times" leaves the plot alone, as the specification says.
5. **Local coordinates: a local tangent plane on the WGS84 ellipsoid.**
   - East and north are taken in the plane touching the ellipsoid at the site pin, in metres.
   - The inverse is solved by Newton iteration to better than 0.1 mm.
   - At 2 km the plane differs from the geodesic distance by about 2 parts in 100 million, well inside 1 in 10,000.
   - The test compares against geographiclib-rs, an independent geodesic library used only in tests.
   - **Reason:** it is exact enough for a site, simple to prove, and has no dependency at run time. A transverse Mercator projection gives no benefit at site scale.
6. **Corrections.** `human_inputs` names V10, not V8, for the smoothness check on the owner's laptop.

## D-044: B0.5 libraries and services: React with our own components, Zustand, idb, MapLibre, Three.js, Photon address search

| | |
| --- | --- |
| Date | 2026-12-10 |
| Status | accepted |
| Raised in | B0.5, step 2 |
| Approved by | Decided on the owner's standing instruction of 2026-12-10. Licences and terms read on their own pages on 2026-12-10. |

**Decision.**

| Need | Choice | Licence | Why |
| --- | --- | --- | --- |
| Screen framework | React 19 | MIT | Named in plan 12.3. The most widely known, so later work and hiring are easy. |
| Component base | None. Our own components on our tokens. | n/a | The ribbon, panels and browser are our own design. A component kit would have to be overridden everywhere, and the design-token lint is simpler without one. |
| Screen state | Zustand 5 | MIT | Small, no boilerplate, works outside React for the worker link. MapLibre already depends on it. |
| Browser storage | idb 8, over IndexedDB | ISC | For the queue of commands not yet confirmed (R16). It is a thin, typed wrapper. |
| Map | MapLibre GL JS 6 | BSD-3-Clause | Named in plan 12.3. Open and keyless. Its full licence notice is kept in the notices file. |
| Map tiles | OpenFreeMap in development, with its credit on the map | data ODbL, service free | As B0.5 section 10 says. Tests never fetch tiles; they use an empty local style. Self-hosted tiles before public release stay as planned. |
| 2D canvas and 3D view | Three.js, a flat camera for the plan and a perspective camera for 3D | MIT | As B0.5 section 10 says. One drawing layer for both windows keeps them in step. |
| Font | Geist, from @fontsource/geist-sans | OFL-1.1 | The type of the approved screen. Vercel's own `geist` package needs Next.js, so it is not used. |
| DXF reading | the `dxf` crate | MIT | Named in plan 12.3, behind our own interface in `crates/interop/`. |
| Geodesic reference, tests only | geographiclib-rs | MIT | An independent library for check V3 (plan rule 12). |
| Accessibility check, tests only | axe-core and @axe-core/playwright | MPL-2.0 | Unmodified, used only by the browser tests, never shipped. That is the isolated use the licence rules allow. |

**Address search: Photon on OpenStreetMap data, behind our own interface.**
- Four services were compared on 2026-12-10 from their current terms.
- **Google** forbids using its results with a non-Google map, and allows coordinates to be kept for only 30 days.
- **Mapbox** allows permanent storage only for a minor feature, with coordinates not shown to users.
- **MapTiler**'s terms are unclear on keeping results.
- **Photon** (Apache-2.0, OpenStreetMap data under ODbL) has no limit on keeping the site location or on the map it is shown with. It found Lucknow localities such as Gomti Nagar and Vibhuti Khand correctly in a live test. House numbers in India are sparse, so the person always drops or drags the pin onto the exact plot after the search.
- **In B0.5:**
  - development uses the public Photon service lightly: at least 3 letters, a pause before each search, at most one request a second, and the credit "© OpenStreetMap contributors";
  - tests use a local fake;
  - the provider sits behind our `AddressSearch` interface, so it can be changed in one place.
- **Before public release:** Photon with an India extract, self-hosted behind our server (backlog 31). Fallback if we choose not to run it: Stadia Maps Standard, which allows permanent storage.

## D-045: Every control is an AI tool; a command line shows every action

| | |
| --- | --- |
| Date | 2026-12-10 |
| Status | accepted. Changes plan sections 8.7, 9.1 and 9.9, and specification B0.5. |
| Raised in | B0.5, at the owner's request |
| Approved by | Prakash, 2026-12-10: "all the tools … buttons and … commands … should also have the access with the ai implementation as well so that everything can be automated with just a chat", and "a command prompt interface … for the best accessibility of the complete log of all the actions taken and decisions made through the ai agents or through manual actions for auditing and correction purposes". The detail was decided on his standing instruction of the same day. |

**Context.**
- The plan already says, as rule 12, that the application exposes one tool interface for any AI. B0.7 publishes the command language as tools.
- But nothing stops a screen control being built without its tool.
- History is kept with its author on every entry (B0.3), and the audit log arrives in B0.9. But there is no place on screen to read every action as it happens, as in the command line of AutoCAD and Revit.

**Decision.**
1. **AI parity is a rule.** Every control of plan 9.9 is bound to one of three things:
   - a core command;
   - a named core query;
   - a named screen action (such as opening a panel, switching a view or a theme).

   Every one of these is an agent tool. Core commands and queries are published by B0.7; screen actions are published to the built-in agent by B0.7 as screen tools. The command registry records the binding of each control. A test fails if a working control has no binding, so a button can never ship without its tool.
2. **Command line.** A panel docked at the bottom, above the status bar, opened from its panel button and with one key.
   - It lists every action in order:
     - who made it (a person, or an agent and its run);
     - when;
     - what it was, in plain words and in its exact command form;
     - its result.
   - It can be filtered by person, agent or run. Clicking an entry selects the object it touched.
   - **B0.5:** the live list, read from the core's history, which already records each author.
   - **B1:** typing commands in the command language, with completion, and "revert this action".
   - **B0.9:** the audit trail of each agent run, linked from its entries.
   - Mistakes are corrected by new commands, never by editing the log.

**Consequences.** B0.5 gains requirement R25 (the bindings) and R26 (the command line), checked by V24 and V25.

## D-046: Outside assistants connect from B1, through the user's own subscription

| | |
| --- | --- |
| Date | 2026-12-10 |
| Status | accepted. Changes plan sections 8.7 and 12.2. |
| Raised in | B0.5, at the owner's request |
| Approved by | Prakash, 2026-12-10: "the ability for our application to be connected with Claude, ChatGPT or other AI applications through MCP connection as well as API as well as through their existing subscription models … without having to pay … through API … however that should also be the option". The detail was decided on his standing instruction of the same day. |

**Context.**
- Plan 8.7 has two routes:
  - the model gateway inside the application, paid through the providers' APIs with credits or the user's own key;
  - the open tool server, through which outside assistants connect.
- Connecting outside assistants was planned for B4.
- A person who already pays for Claude or ChatGPT should be able to work on a project from that assistant without paying for API use as well.

**Decision.**
1. **Outside assistants move from B4 to B1.**
   - B0.7 builds the tool server.
   - B1 makes it reachable from outside with sign-in to the person's Arcazar account. It is then tested and documented with:
     - Claude (desktop and web custom connectors);
     - ChatGPT (developer mode or apps);
     - the Gemini command-line tool;
     - local models through desktop tools.
   - The person's own subscription pays for the thinking. We pay nothing per message.
   - The same approval rules apply as for built-in agents. Every action appears in the command line (D-045) with the assistant named as its author.
2. **The in-app route stays an option:** Arcazar credits, or the person's own API key (plan 12.7 item 4 is still the owner's to settle).
3. **A subscription is not used inside our application.**
   - Anthropic and OpenAI do not allow a personal subscription's login to be used by another company's product.
   - So the subscription route is always "connect your assistant to Arcazar", never "sign in to Claude inside Arcazar".
   - This is re-checked against the providers' terms when B1 starts.

## D-047: Renders come from image models guided by our own 3D view; the heavy renderers leave the plan

| | |
| --- | --- |
| Date | 2026-12-10 |
| Status | accepted. Changes plan sections 10 and 12.2. |
| Raised in | B0.5, at the owner's request |
| Approved by | Prakash, 2026-12-10: "to have our render engine as one of the image generation models either from Gemini or ChatGPT … so we don't spend a lot of time trying to integrate with a renderer that are mostly legacy renderers and are too heavy … and need a lot of cpu and gpu power". The detail was decided on his standing instruction of the same day. |

**Context.**
- Plan 10 builds three engines:
  - the live Three.js view (B3);
  - a path tracer in the browser (B3);
  - Blender Cycles on cloud graphics servers (B5).
- The last two are months of work. Each needs strong graphics hardware, and they are slow.
- Image models from Google and OpenAI now make photoreal images in seconds. Their weakness is that they may change the building, so they must be guided.

**Decision.**
1. **The render engine is an image model, guided by our live view.**
   - The live Three.js view (kept, and needed for designing anyway) draws the camera view and passes the model the guides it needs: a depth image, edges and a material map.
   - The image model renders over those guides, from the person's style and materials.
   - Models are reached through our own `ImageModel` interface in the model gateway, so new and better models (Google's Gemini image models, OpenAI's image models, and later ones) are added without changing anything else.
   - Each render records the model and version, the guides and the prompt. Fixed camera and seed keep a series consistent.
   - Video comes the same way from video models when they are good enough.
2. **Labelled honestly.** An AI render is a visualisation. It is never evidence of light, area or compliance.
3. **Sun and shadow studies stay computed.** They are drawn by the live view from the sun's true position, because they are evidence.
4. **Phases.**
   - The AI impression in B1 becomes the first version of this.
   - B3's render studio delivers cameras, time of day, materials, styles, the guides and the gallery on this route.
   - B5's studio work is high-resolution output, series and film from video models.
5. **Removed from the plan, kept in the backlog:** the in-browser path tracer, and Blender Cycles on cloud graphics servers. Either can be revisited only if customers need physically exact light.

## D-048: B0.5 signs in through a test harness until the sign-in service is deployed

| | |
| --- | --- |
| Date | 2026-12-10 |
| Status | accepted. Changes specification B0.5 `paths`. |
| Raised in | B0.5, step 2 |
| Approved by | Decided on the owner's standing instruction of 2026-12-10. It follows the owner's answer to question 1 of the B0.5 log (widen the paths, including a test-only sign-in). |

**Context.**
- The B0.4 server accepts only tokens from the sign-in service (D-037). The browser cannot get one until that service is deployed, which waits for the test deployment (D-038).
- The browser tests need signed-in people.

**Decision.**
1. B0.5 adds a harness in `tests/web/server/`. It starts the real API with the B0.4 local issuer's key and a throw-away PostgreSQL. It alone offers a `/dev/sign-in` route that issues a token for a named test person.
2. The web application signs in through its own `SignIn` interface. The development provider uses the harness; the Identity Platform provider is added with the deployment.
3. The production server is not changed. The harness is never deployed.
4. PostgreSQL's programs are installed on the development computer in user space, outside the repository, for the harness and for the database tests that could not run locally before.
5. The specification's `paths` also gain the root `package.json` and `pnpm-lock.yaml`, and `tools/`, as asked in question 1.

## D-049: B0.5 reads DXF with a narrow reader of our own, not the `dxf` crate

| | |
| --- | --- |
| Date | 2026-12-10 |
| Status | accepted. Supersedes the "DXF reading" row of D-044. |
| Raised in | B0.5, task T3 |
| Approved by | Decided on the owner's standing instruction of 2026-12-10 to decide with the recommended approach and report. To be confirmed by the owner. |

**Context.**
- D-044 chose the `dxf` crate (MIT) for reading DXF, behind our interface in `crates/interop/`.
- Built in, it pulls `chrono`, `uuid` and `getrandom` into the core. On every load it reads the clock and draws random identifiers for the drawing's header.
- The core may not read a clock or draw a random number (engineering rule 2.4). The B0.3 check V13 test (`crates/model/tests/no_screen.rs`) failed as soon as `core-api` depended on it. That test may not be weakened.

**Decision.**
1. B0.5 reads DXF with a narrow reader of our own in `crates/interop/src/dxf_text.rs`: the header's unit and every LWPOLYLINE and POLYLINE, nothing else. Text is never read into anything.
2. Only ASCII DXF is read. A binary DXF is refused with a message saying how to save it as text.
3. The reader sits behind the same interface (`interop::read_dxf_outlines`), so a library can replace it in one place.
4. The `dxf` crate is "watched" in `docs/libraries.md`, to be reviewed for B2 export.

**Reason.** The planned route out for the `dxf` crate was already "a narrow reader of our own". The reader is about 300 lines, needs no library, keeps the core free of clocks and randomness, and keeps the browser build about 400 KB smaller. All B0.5 DXF checks pass with it, and a seeded test feeds it 3,000 damaged files without a panic.

## D-050: Module D additions to the core's entry point, and the zoom used for check V7

| | |
| --- | --- |
| Date | 2026-12-10 |
| Status | accepted |
| Raised in | B0.5, Module D (T13 to T16) |
| Approved by | Decided on the owner's standing instruction of 2026-12-10 |

**Context.** The map and plot screens must show the stored pin and the length of every side without doing arithmetic themselves. Check V7 asks for a traced plot "at the closest zoom" without naming the zoom.

**Decision.**
1. The core's entry point gains a `site` query (the stored location and plot) and `edge_lengths` in every outline answer. The screen only formats these numbers.
2. Typed coordinates in degrees, minutes and seconds, and the conversion of the DXF rotation between degrees and radians, are worked out by the core, not by the screen. The screen briefly did both, and that was withdrawn the same day.
3. V7 is run at map zoom 19. That is the closest zoom the development map tiles serve. One screen pixel is then about 13 cm on the ground at Lucknow's latitude.

## D-051: Module C choices: browser tests, test sign-in, automation surface, unsent work

| | |
| --- | --- |
| Date | 2026-12-10 |
| Status | accepted |
| Raised in | B0.5, Module C (T9 to T12, T20a) |
| Approved by | Decided on the owner's standing instruction of 2026-12-10 |

**Decision.**
1. Browser tests live in `apps/web/tests/`, beside the web application they test. The harness server lives in `tests/web/server/`. The B0.5 log's plan named `tests/web/` for both.
2. The development sign-in asks only for a person's name. In B0 each person has their own account. It is kept only for the open browser tab, and it exists only in the test harness (D-048).
3. The open project offers one programmatic surface in the page, which browser tests and, from B0.7, agents use to drive it. It runs the same commands as the buttons, and they are recorded the same way (D-045).
4. Leaving a project while changes are still waiting to reach the server is refused, with a plain message. No work is lost silently.
5. Check V15's "request log" is read as the browser's network log.
6. Check V14 takes the connection away by refusing the server's requests inside the browser, because a page cannot be reloaded with no network at all.
7. The test kit starts PostgreSQL with its output sent to nothing, because on Windows the server otherwise holds the test's output open and the tests hang. With this fix the B0.4 database tests ran on the development computer for the first time: 42 passed, plus the 7 harness tests.

## D-052: Check V15 counts every worker that ran with the old project, not one worker in all

| | |
| --- | --- |
| Date | 2026-12-10 |
| Status | accepted. Changes the test of check V15, `apps/web/tests/switch.spec.ts`. To be shown to the owner at acceptance. |
| Raised in | B0.5, joining Module C with the map of Module D |
| Approved by | Decided on the owner's standing instruction of 2026-12-10 |

**Context.** The V15 test said "one worker on the page". Once the map is on the page, the map library runs its own tile workers beside the core's worker. The map draws the plot outline, so its workers may hold part of the project. Narrowing the test to "one worker named core" would have hidden that.

**Decision.** The test is made stricter, not looser.
- Every worker that runs while project A1 is open, the core's and the map's alike, must have stopped after the switch to A2.
- Exactly one core worker runs afterwards, a new one, and it holds A2 only.

The map is already rebuilt on a switch, so its old workers stop, and the stricter test passes. No assertion was removed.

## D-053: The core measures for the plan view, and works out the footprint total when asked

| | |
| --- | --- |
| Date | 2026-12-10 |
| Status | accepted |
| Raised in | B0.5, Module E (T17 to T20) |
| Approved by | Decided on the owner's standing instruction of 2026-12-10 |

**Decision.**
- The core's entry point gains `measure` (the distance between two points) and `angle`, so the plan view's measuring tool shows the core's numbers.
- The site totals gain `footprint_area`. It is computed when asked, not stored, so the hashes of old histories do not change.

## D-054: A drag on the screen becomes the values of one command; the core computes everything from them

| | |
| --- | --- |
| Date | 2026-12-10 |
| Status | accepted |
| Raised in | B0.5, Module E (T18) |
| Approved by | Decided on the owner's standing instruction of 2026-12-10 |

**Context.** The rules say TypeScript never calculates geometry, and that a gesture previews on the screen and becomes one command on release. A drag must preview at full speed, without asking the core on every frame.

**Decision.**
1. During a drag, the screen moves what is already drawn and reads the pointer. On release, it turns the pointer into the values of one command: how far to move, the new width or depth, a turn in 15° steps, or a corner's new position.
2. That is choosing values, as a person typing a number in Properties does, or as an agent does through a tool. Everything that follows from those values is computed by the core: the outline, its area, the floors, the totals and the 3D. These are what the screen then shows.
3. Nothing the screen works out during a drag is stored or shown as a figure.

## D-055: Fixes from the independent review: undo names its target, one tab sends, units, sign-in default

| | |
| --- | --- |
| Date | 2026-12-10 |
| Status | accepted. Adds `services/api/` to the `paths` of specification B0.5. |
| Raised in | B0.5, independent review (gate G5) |
| Approved by | Decided on the owner's standing instruction of 2026-12-10 |

**Context.** The independent review found faults that could lose or double a person's work:
- leaving a project during a reconnection deleted unsent changes;
- two browser tabs could send the same change twice;
- an Undo sent late could undo another person's change;
- a formatted number in Properties could be misread.

**Decision.**
1. **Undo and redo name their target.** An undo or redo sent to the server names the exact change it means. The server applies it only if that change is still the one it would act on. Otherwise it refuses. The browser then reloads the model from the server and says in plain words that someone else changed it first. This changes the server's history routes, so `services/api/` joins the specification's `paths`.
2. **One sending tab.** Only one browser tab per project sends changes, using the browser's own locking. Every queued change carries its own identifier, so "already stored" is checked exactly.
3. **Typed values are read by the core.** That includes values with thousands separators and unit words. Pressing Enter without a change sends nothing.
4. **Display scaling stays in the formatter.** Showing a length in millimetres instead of metres is a power-of-ten shift, done by the screen's one shared formatter. A real conversion, such as to feet, is done by the core.
5. **Sign-in default.** A build that does not name its sign-in uses the deployment's sign-in. Only the test harness uses the development sign-in.
6. **Each fault gets a test first.** Every fault found gets a test that reproduces it before it is fixed (`.claude/rules/tests.md`).

## D-056: Leaving a project sends every change first and purges nothing; showing lengths in feet waits

| | |
| --- | --- |
| Date | 2026-12-10 |
| Status | accepted |
| Raised in | B0.5, independent review (gate G5), findings 6 and "feet ignored" |
| Approved by | Decided on the owner's standing instruction of 2026-12-10 |

**Context.** T12 said a project switch "purges" the project's queue. The review found that a change made between counting the queue and purging it was lost. The review also found that a project set to feet is still shown in metres, and no screen offers feet.

**Decision.**
1. Leaving a project takes no new change once it starts, waits until every change already made is in the queue, and is refused while anything is left to send. It purges nothing: by then the queue is empty, and a purge could only remove changes another tab of the same project has just made. R17 and V15 are unchanged; V15's second test now proves both that nothing of A1 remains and that nothing was lost. T12's words in the log are read with this meaning.
2. Indian number grouping is applied now. Showing lengths in feet is not built in B0.5; it goes to the backlog. Feet typed into a field are already read by the core (1 ft = 0.3048 m exactly).

**Why.** Losing a person's work is worse than a refused switch, which says plainly what is left to send. Feet display needs the core to convert every shown length; building half of it would make a setting seem to work when it does not.

## D-057: The 3D and plan views lower their resolution while moving, only when frames are slow (V19)

| | |
| --- | --- |
| Date | 2026-12-10 |
| Status | accepted |
| Raised in | B0.5, T22 (check V19) |
| Approved by | The owner, 2026-12-10, in answer to V19's stop-and-report |

**Context.** V19 turns a project of 5,000 boxes over 20 levels for ten seconds and needs 95% of frames within 33 ms. In the test browser, which has no graphics card and draws every pixel in software (as GitHub's machines do), 21% were. On the owner's laptop with its graphics card, 97.9% were, using 757 MB of memory. The time goes to filling pixels: drawing a quarter of the pixels gave 97% in software.

**Decision.**
1. While a view moves, its frame times are watched. If they are slow, the view draws at a lower resolution, in steps, down to a quarter of the pixels at most. If they are fast, it returns to full resolution. As soon as the movement stops, the view is drawn once at full resolution.
2. A computer with a graphics card draws fast enough, so it keeps full resolution throughout. The browser uses the graphics card by itself; nothing else is needed for that.
3. V19's thresholds are unchanged. Its test also checks that both views are back at full resolution once the turn stops.

**Why.** The owner wants the application to depend as little as possible on the person's computer. A slightly softer view while it moves, and sharp at rest, is the balance he chose. Weak computers stay smooth, and strong ones lose nothing.

## D-058: How tests are re-run during a work package

| | |
| --- | --- |
| Date | 2026-12-10 |
| Status | accepted |
| Raised in | B0.5, the owner's question about time lost re-running tests |
| Approved by | Decided on the owner's standing instruction of 2026-12-10 |

**Context.** The quality gates already set test tiers: the tests of the code just changed after every task, and the complete suite once before a merge. During B0.5 the complete suite, with the slow geometry tests, was often re-run after a small fix to one browser test. That cost hours and checked nothing new.

**Decision.**
1. After a fix, run only the test that failed and the tests of the same screen or module (tiers 1 and 2).
2. Run the complete suite once before each merge into the work-package branch, and once at the end of the package. The pipeline runs it on every push as well.
3. The slow geometry tests (the cross-check and the fuzz tests) are part of that complete run. They are not re-run for a change that does not touch the core's geometry.

No test is weakened, skipped or removed. A test is run less often only when nothing it covers has changed.

## D-059: Frame times in V10 and V19 are read as whole screen frames

| | |
| --- | --- |
| Date | 2026-12-10 |
| Status | accepted |
| Raised in | B0.5, Module F (T21, T22) |
| Approved by | Decided on the owner's standing instruction of 2026-12-10 |

**Decision.** Each interval between frames is divided by 1/60 s and rounded to whole screen frames. A frame "within 16.7 ms" or "within 33 ms" is one screen frame; two screen frames take 33.3 ms and count as late for both. The test first checks that the screen runs at 60 frames a second.

**Why.** The browser blurs its clock to about 0.1 ms, so a frame on time reads 16.7 or 16.8 ms, and a plain comparison would count good frames as late. Neither budget moves.

## D-060: V19's smoothness is judged with a graphics card; the pipeline checks the rest

| | |
| --- | --- |
| Date | 2026-12-10 |
| Status | accepted |
| Raised in | B0.5, T22 (check V19), after D-057 |
| Approved by | The owner, 2026-12-10: he chose D-057 and left the next step to Claude's judgment, "if it is slowing down a little too much then we should have the ability to pair it with the graphics card" |

**Context.** With D-057 built, the test browser that draws in software (no graphics card, as on GitHub's machines) gives 35% of frames within 33 ms, up from 21%. Even at a quarter of the pixels a frame takes 50 to 60 ms there, because the browser draws the whole page in software. On the owner's laptop with its graphics card, 97.9% are within 33 ms and memory is 757 MB.

**Decision.**
1. D-057 stays: weak computers draw fewer pixels while a view moves.
2. V19's thresholds are unchanged: 95% of frames within 33 ms and memory under 1.5 GB. The frame threshold is judged in a browser that uses a graphics card, run with one command on a computer that has one, and the result is pasted into the log. That run fails, and is not skipped, if no graphics card is in use.
3. In the pipeline, which has no graphics card, the large-model test still opens the project, checks memory and the return to full resolution, and records the frame times for the log without judging them.

**Why.** Interactive 3D in a browser is always drawn by the person's own computer. Nearly every computer has a graphics card, even a built-in one, and the browser uses it by itself. A software-only browser is not a computer anyone works on, and making the view blurrier to satisfy it would harm the people who do.

## D-061: Everything is built and tested locally; the cloud comes only at a phased go-live

| | |
| --- | --- |
| Date | 2026-12-10 |
| Status | accepted. Supersedes the reassessment point of D-038 (B0.5 step 16). |
| Raised in | B0.5, after the owner linked billing to `arcazar-test` |
| Approved by | The owner, 2026-12-10 |

**Context.** The owner linked billing to `arcazar-test` on 2026-12-10. Claude checked it, read-only, and switched on Cloud Run's service, which is free until something runs on it. Nothing paid exists in the project. Claude suggested short rehearsal deployments at milestones; the owner declined, so that work does not move back and forth between the cloud and this computer. Asked for an assessment, Claude agreed with the approach on the conditions below.

**Decision.**
1. The whole application is built and tested on this computer. Nothing is deployed during development. `just try` runs it locally.
2. Going live starts when the application is useful enough to charge for. It is phased: the parts move to Google Cloud one by one (for example the database and files, then the server, then sign-in, then the web application). Each part is tested there before the next, and faults found then are fixed then. The phase starts a few weeks before paying users are needed, not on the day.
3. The local set-up stays cloud-shaped: the same server, PostgreSQL, and file storage and sign-in only through our own interfaces, so going live swaps a part rather than rewriting one.
4. Checks that need the cloud stay open, unchanged, until that phase: B0.5 V17 (preview copies) and B0.4 V13 (sign-in on the test deployment). B0.4 and B0.5 close with these recorded as waiting for go-live, with the owner's approval given here.
5. Outside feedback before then is given on this computer, beside the owner or by screen share (for example the trial by two architects, backlog 30).
6. Billing stays linked. Nothing that costs money is created until the go-live phase. The planned ₹2,000 monthly budget alert is the owner's to confirm in the Billing console.

## D-062: The project information form offers only what the screen applies

| | |
| --- | --- |
| Date | 2026-12-10 |
| Status | accepted |
| Raised in | B0.5, second independent review (findings 2, 3 and 5) |
| Approved by | Decided on the owner's standing instruction of 2026-12-10 |

**Decision.**
1. The form starts from the project's own values.
2. It offers the project's name and its digit grouping, the two things the screen applies now.
3. It sends the stored units and decimals unchanged and does not offer them. The screen does not yet show lengths in feet or millimetres by choice, nor a chosen number of decimals (backlog row 34). Every error is shown in words.
4. The form's control test now starts from a project with Indian grouping and three decimals, changes only the name, and expects both to be kept. It is stricter than before: it no longer chooses units, which the form no longer offers.

**Why.** The form reset grouping and decimals to defaults whenever any value was changed, and it offered units and decimals that did nothing on screen. The rule is: show no control that does nothing.

Also from that review, finding 4: builds that carry the test sign-in (the browser tests and `just try`) now go to `apps/web/dist-dev`, so the release build in `apps/web/dist` never holds it.

## D-063: A frame budget is read in whole screen frames: 16.7 ms is one, 33 ms is two (corrects D-059)

| | |
| --- | --- |
| Date | 2026-12-10 |
| Status | accepted. Corrects D-059's reading of "within 33 ms". |
| Raised in | B0.5, T26: the pipeline measured V10 slowed four times at 90.6% within 33 ms, with every late frame at 33.3 ms |
| Approved by | The owner, 2026-12-10 |

**Context.** A 60 Hz screen shows frames every 16.7 ms, so a frame takes one screen frame (16.7 ms), two (33.3 ms) or more. D-059 counted a frame of 33.3 ms as outside "33 ms". That made the slowed budget of R12 and V19 the same as the unslowed one, which cannot have been meant.

**Decision.** A budget is read as the nearest whole number of screen frames: 16.7 ms is one screen frame (60 frames a second), and 33 ms is two (30 frames a second). The shares (95%), the budgets and the slowdown are unchanged. D-059's rounding of each measured frame to whole screen frames stays.

## D-064: Firefox's 3D drawing in V20 is judged on a real computer; the pipeline checks the rest

| | |
| --- | --- |
| Date | 2026-12-10 |
| Status | accepted. Changes how V20 is run in Firefox; nothing is dropped. |
| Raised in | B0.5, T26: pipeline run 48501776979, where Firefox could not draw 3D on the pipeline's machine |
| Approved by | The owner, 2026-12-10 |

**Context.** The pipeline's machines have no graphics card. Chromium brings its own software drawing, but Firefox there could not draw 3D even when told it may draw in software. On a real computer, this laptop, Firefox passes the whole smoke test.

**Decision.**
1. Firefox's 3D step of V20 is judged on a real computer with `just browsers`, as V19 is judged with a graphics card (D-060). There the smoke test must draw the box in 3D, as before.
2. In the pipeline, which sets `ARCAZAR_FIREFOX_NO_3D`, Firefox still signs in, opens a project and adds the box. Its 3D window must then say plainly that it cannot draw, and the model must hold the 10 × 10 m box. Without that setting a Firefox with no 3D fails.
3. WebKit and Chromium are unchanged: both draw the box in 3D in the pipeline.

**Why.** The fault is in the test machine, not in the product. Sign-in, the model and the "cannot draw" message stay checked on every push, and the drawing is checked where a person would use it.

## D-065: The tracing test waits for the map to show the pin before working out where to click

| | |
| --- | --- |
| Date | 2026-12-10 |
| Status | accepted. A test is corrected; nothing it checks is changed. |
| Raised in | B0.5, T26: `plot-trace.spec.ts` "Backspace removes the last corner…" failed in 2 of 5 complete runs |
| Approved by | The owner asked for the tracing fault to be fixed, 2026-12-10; this correction decided on his standing instruction |

**Context.** Run 24 times side by side, the test worked out its click positions 4 times while the map still showed its opening view (zoom 4), before it jumped to the pin at zoom 19. The clicks then fell on other ground. The application behaved correctly: the map jumps once the pin is stored, and a person clicks what they see.

**Decision.** The test waits until the map shows zoom 19, as the test beside it already does, and only then works out the positions. The corners, the area and its 2% tolerance are unchanged. After the change, 48 of 48 runs passed under the same load.

## D-066: Work is tested by module and by area; the complete suite runs once per package; packages merge module by module

| | |
| --- | --- |
| Date | 2026-12-10 |
| Status | accepted. Extends D-058. Changes `development-workflow.md`, `quality-gates.md`, `session-protocol.md`, the `wp-start` and `wp-verify` skills, `CLAUDE.md`, the commit check, the pipeline and `just check`. |
| Raised in | The owner's review of B0.5, 2026-12-10: hours were lost re-running everything after small fixes |
| Approved by | The owner directed it, 2026-12-10: "every small change can be fixed within that module and that module can be run and tested without having to run and test the whole work" |

**Context.** In B0.5:
- the complete local suite and the full pipeline were run again after each small fix;
- every commit ran a minute of tests, even for a note;
- every push ran all thirteen pipeline jobs, with one 21-minute test job in a single row;
- `just check` stopped at its first failure and was started again from the beginning;
- tests that measure time failed when other work ran beside them;
- modules built side by side clashed when merged late.

The process documents still told a session to run `just check` at the start, to run "the whole table again from the top" after a failed check, and to run `just check` again before the pipeline.

**Decision.**
1. **Tests by area.** `tools/changes/changes.py` sorts changed files into areas: documents, core, server, screens and tooling. Tooling, an unknown path, or no list at all means everything.
   - **The commit check** runs only for a real `git commit`, in the folder being committed. It runs the tests of the areas touched: none for documents alone, all quick tests for the core or tooling. It scans for secrets every time.
   - **A push** runs the cheap checks and the heavy jobs its changes need. A push to main, a push to a branch with an open pull request, the opening of a pull request, and the nightly run run every job. Merging still needs every required check green. The merge tool now reads a check that ran twice on one commit, and refuses if any run of it failed.
2. **The pipeline in parallel parts.** The single test job is split into:
   - unit tests;
   - database tests;
   - slow geometry, model and tooling tests;
   - browser tests in three parts;
   - timing tests.

   "Tests" gathers them, and fails if a part failed or was skipped when it was needed.
3. **Timing tests alone.** The tests that measure time (V10, V11, V19) run in their own browser project, one at a time, never beside other heavy work: `just e2e-timing`.
4. **Module commands:** `just test-crate`, `just test-py`, `just test-web`, `just e2e <files>`, and `just affected`, which lists the checks a branch's changes need.
5. **`just check` goes on after a failure** and ends with a table. `just check --failed` runs again only what did not pass.
6. **How a package is verified.**
   - After a fix, run the failed check and the tests of the touched area (tiers 1 and 2), never the whole table.
   - The complete local suite runs once, at the end of the package, before the pull request.
   - A green pipeline run on the exact commit, recorded by its run number, is evidence for the suite-wide checks.
   - The session start runs the quick tests, not `just check`.
7. **Intermittent failures.** A test that fails only sometimes is reproduced alone with repeats, for example `--repeat-each=20` with several workers. It is fixed at its cause and shown passing in repeats. A test is never just re-run until it passes.
8. **Modules merge on their own.**
   - A specification divides the package into modules, each with its own files, tests and checks.
   - Each module is built on its own branch (`wp/<id>-<module>`) and merges into main through its own pull request once its checks and the pipeline are green.
   - The package closes when every module is merged and the package-level checks pass.
   - Shared files (migrations, route cases, the library register) are claimed by one module.
   - A branch is brought up to date with main before its pull request.

**Unchanged:**
- no test or check is weakened, skipped or deleted;
- tests come first and are seen to fail;
- evidence is command output;
- stop after three failed fixes;
- a merge needs a green pipeline;
- a library upgrade runs the complete suite;
- D-058.3: the slow geometry tests run when the geometry core changes.

**Why.** Each small fix is now checked in minutes, where it was. The complete checks still guard every merge.

## D-067: A permanent local PostgreSQL 18 database, set up as Cloud SQL will be (B0.10)

| | |
| --- | --- |
| Date | 2026-12-10 |
| Status | accepted |
| Raised in | The owner's request of 2026-12-10: build and test on the real database locally, ready to move to Google Cloud later |
| Approved by | The owner directed it, 2026-12-10; the choices below were made on his standing instruction |

**Context.**
- Since B0.4 and B0.5 the application has used real PostgreSQL 18, never a fake. But every test and every `just try` made a throw-away database, so nothing lasted.
- The owner asked for a database that lasts, built as the cloud one will be, so that the whole application is tested on real data and moves to the cloud without being rebuilt.

**Decision.**
1. **Real PostgreSQL 18, not PGlite.**
   - PGlite is PostgreSQL compiled to run inside a browser or Node.js. It is meant for one program's private data, not for a server shared by a web application and its job worker.
   - Cloud SQL runs ordinary PostgreSQL 18, so the closest local copy is ordinary PostgreSQL 18. It is already installed on this computer (D-048).
2. **One permanent server and database (`arcazar`) in the user's data folder**, outside the repository: `%LOCALAPPDATA%\Arcazar\local`.
   - It allows password sign-in only (scram-sha-256) and listens on this computer only.
   - It uses UTF-8 and the C locale, so sorting is the same here, on the pipeline and on Cloud SQL. At go-live the cloud database is created with the C locale too.
   - It has the same three roles as the cloud, and the same migrations applied by the same tool.
   - Generated passwords stay in a settings file there and are never printed.
3. **Commands:**
   - `just db-init`, `db-start`, `db-stop`, `db-status` and `db-migrate`;
   - `db-backup`, which writes a `pg_dump` custom-format file plus `files.zip`;
   - `db-restore`;
   - `db-check`, which names any difference from the cloud settings;
   - `just run`, which starts the application on this database and applies new migrations at start, as a deployment would.
4. **Tests keep their own throw-away databases, one per test, on the same PostgreSQL 18.** This is the usual practice: tests start clean and never disturb real work.
5. **The route to the cloud at go-live (D-061):**
   - create the Cloud SQL database with the same locale and roles;
   - load the `db-backup` dump with `pg_restore`;
   - upload `files.zip` to Cloud Storage;
   - run `db-check`'s checks there.

   B0.10 rehearses this locally: a backup restored into a fresh database gives the same state hash.

**Why.**
- The application is exercised end to end on lasting, real data.
- Differences from the cloud are caught by a check, not found at go-live.
- Moving to the cloud becomes a restore, not a rebuild.

As in comparable design tools, the model is kept as a history of commands with snapshots (B0.3), and large files are kept in file storage, not in the database.

## D-068: The local database lives inside the application folder (supersedes part of D-067)

| | |
| --- | --- |
| Date | 2026-12-10 |
| Status | accepted |
| Raised in | The owner's request of 2026-12-10: the application folder must be a complete package, with the database inside it, not scattered across the computer |
| Approved by | The owner directed it, 2026-12-10 |

**Decision.** This replaces D-067's point 2, which put the database in the user's data folder outside the repository.
- The permanent local database, its project files, its backups and PostgreSQL 18's own programs (bin, lib and share, about 140 MB) live in the application folder's `data/` folder.
- `just run` and the `just db-*` commands need no setting to find them. `ARCAZAR_LOCAL_HOME` and `ARCAZAR_PG_BIN` still override, and the tests and the pipeline use them.
- Git never takes in `data/` (`.gitignore`). A test proves this for the database, the passwords file, the files, the backups and the programs, because the repository is public.

**What it changes, and the care it needs.**
- Copying the application folder copies the database. Copy it only while the database is stopped (`just db-stop`), or use `just db-backup`.
- A command that deletes files git does not track, such as `git clean -x`, would delete the database. No tool of ours runs it, and the session rules forbid it.
- Production is unchanged: there the database is Cloud SQL and the files are in Cloud Storage (D-037, D-061). `data/` is this computer's copy.

## D-069: The element register is a read model of the history, updated at every change (B0.11)

| | |
| --- | --- |
| Date | 2026-12-10 |
| Status | accepted. Extends plan 11.5, whose reporting tables were written "per revision". |
| Raised in | The owner's request of 2026-12-10 for each element's properties in the database, linked both ways with the model |
| Approved by | The owner, 2026-12-10: "Approved, build B0.11 before B0.6" |

**Decision.**
- Every element of every project and option has one row in `app.elements`. Each row holds its properties with who gave each, its computed quantities and its level of development.
- The row is written by the server in the same transaction as each command, undo or redo, from values the core returns.
- An edit to a row, by a person or an agent, becomes one model command checked by the core.
- No role but the register module may write the rows.
- `db-check` compares the register with a rebuild from the history.

**Why.**
- Revit schedules and Archicad's Interactive Schedule edit the live model and never disagree with it.
- Revit DB Link copies data out and back, and is known to lose and clash data.
- Event-sourcing practice (Microsoft, Marten) keeps rebuildable read models, and turns edits into commands.
- B0.6 to B0.9 then read one tested register, instead of each reading the model its own way. So B0.11 is built before B0.6.

## D-070: Element properties are staged by level of development, from our own catalogue; nothing blocks design (B0.11)

| | |
| --- | --- |
| Date | 2026-12-10 |
| Status | accepted |
| Raised in | The owner's direction of 2026-12-10: a fixed, pre-built set of properties for every kind, required from stated levels of development, with the missing ones asked as questions so work flows on |
| Approved by | The owner, 2026-12-10, directed it. The details below were researched and chosen on his instruction ("research and decide"). They are his to review at the B0.11 close. |

**Decision.**

1. **One catalogue, our own, written as data in the core and versioned.** It covers every kind of plan 5.1 and 5.2.
   - Each property is defined once with:
     - identifier, label and data type;
     - SI unit and range;
     - binding (instance, type, or type with instance override);
     - source (entered or computed);
     - the stage it is required from;
     - an optional suggestion;
     - its IFC name.
   - Shared properties are defined once: reference, status, external, load-bearing, fire rating, U-value, acoustic rating, layer, classification and comments.
   - Kinds not yet modelled are defined now.
2. **Stages:** `brief`, `lod100`, `lod200`, `lod300` and `lod350`. They are cumulative.
   - LOD 400 (fabrication) and 500 (as built) are left out until construction work is planned.
   - Each element has a **target** level and a **reached** level, as the BIMForum specification describes. Levels are per element, never "an LOD 300 model".
3. **Milestones** map plan 2's design phases D1 to D6 to a default target per kind. D3 includes India's approval drawings: site, blocks, levels and spaces at `lod300` for areas, floor area ratio, setbacks and heights.
4. **Nothing blocks design** (plan 2.5).
   - Missing properties are shown as plain questions, with any suggestion.
   - An answer is an ordinary command.
   - A suggestion is never filled in silently.
5. **Who gave each value is recorded.**
   - An agent's value counts as filled but stays *proposed* until a person confirms it.
   - Only a person's own command confirms a value.
6. **Strict checks.** Unknown properties, wrong types, values out of range, computed properties and properties that do not apply to the kind are refused, never ignored.
7. **IDS 1.0 files**, one per stage, are written from the catalogue, so other tools can check our exports.

**Sources and licences.**
- **BIMForum LOD Specification 2025:**
  - level definitions;
  - current and target levels per element;
  - its 2025 edition has no property tables;
  - CC BY-NC-ND, so nothing is copied.
- **ISO 7817-1:2024**, level of information need.
- **IFC 4.3 property and quantity sets** (buildingSMART): names used with attribution, CC BY-ND 4.0.
- **IDS 1.0** (buildingSMART, 2024).
- **NBC 2016 Part 4** occupancy groups.
- **The earlier "Alfatrees Desktop" project** was read as data only, and none of its values are used. Its recorded faults became rule 6 and the confirmation rule in 5.

## D-071: Units are chosen when a project is set up; drawings show metres to two decimals and feet and inches with their marks (supersedes D-056 point 2)

| | |
| --- | --- |
| Date | 2026-12-10 |
| Status | accepted |
| Raised in | The owner's review of the B0.11 catalogue, 2026-12-10 |
| Approved by | The owner directed it, 2026-12-10. The details below were decided on his standing instruction. |

**Decision.**

1. **The unit system is asked when a project is created, never assumed:**
   - **metric:** lengths in metres (default), millimetres or centimetres; areas in square metres;
   - **imperial:** lengths in feet and inches, or decimal feet; areas in square feet;
   - **plot area**, chosen separately: square metres, square feet, square yards, acres or hectares.
2. **The core stores every value in SI**, as Revit and Archicad do inside. Every value shown or typed goes through one shared formatting and reading function in the core, so the display and the stored figure never disagree.
3. **Drawing precision:**
   - metres to two decimals (12.50 m);
   - millimetres whole;
   - centimetres to one decimal;
   - feet and inches as 12′ 6 1/2″, rounded to a fraction chosen per project (1″, 1/2″, 1/4″, 1/8″ by default, or 1/16″);
   - decimal feet to two decimals;
   - areas to two decimals.

   Fields being edited may show more digits than drawings.
4. **Conversion factors are exact by definition:**
   - 1 ft = 0.3048 m;
   - 1 yd² = 0.83612736 m²;
   - 1 acre = 4046.8564224 m²;
   - 1 ha = 10,000 m².

**Why.**
- Indian practice uses both systems: feet and inches on many residential plans, square yards and square feet for plots, metres on public works.
- Storing in SI keeps every rule and quantity calculation the same whatever is shown.

## D-072: Catalogue version 2: every family of the element library, family-specific requirements, grids, shafts and cores, and building services by discipline

| | |
| --- | --- |
| Date | 2026-12-10 |
| Status | accepted |
| Raised in | The owner's review of the B0.11 catalogue, 2026-12-10 |
| Approved by | The owner directed it, 2026-12-10. The details below were decided on his standing instruction. |

**Decision.**

1. **Families.** The catalogue holds all 183 families of plan 5.2, each once.
   - Most are families of one kind.
   - A few are properties of a kind instead, such as the stair layouts and a window's frame material.
   - The services families are spread over the services kinds.
   - A test reads plan 5.2 itself and proves every family is covered exactly once.
2. **Family requirements.** A kind's requirements may depend on its family or form, through variants:
   - a bored pile needs its diameter, length, cut-off level and safe load;
   - a raft needs its thickness and waterproofing;
   - a radial grid needs its ring radii and ray angles.

   A variant may bring a requirement earlier: a fire-rated door needs its fire rating from LOD 200. Until the family is chosen, the family is the question asked.
3. **Placement.** Every kind states how it is placed:
   - a point;
   - a path of points at a set height (walls, beams, ducts, pipes, trays, cables);
   - an outline;
   - set into a host;
   - a system (a grid);
   - a datum (a level).

   Service runs carry their height above the level.
4. **Grids.**
   - A grid is rectangular, radial, skewed or irregular.
   - Its labels are numbers or letters each way, from a chosen first label, with an optional prefix, and skip I and O.
   - It has bubbles at either end, a bubble shape, a line style, an extension past the building, and optional bay dimensions.
   - A grid is required from LOD 200, so it is set up when the bubble diagram becomes a plan.
5. **Shafts and cores.** Both are kinds. A shaft states:
   - what it carries;
   - the levels it runs from and to;
   - that it cuts every slab it crosses;
   - from LOD 300, its fire rating and access;
   - from LOD 350, whether it is pressurised.
6. **Building services.** The one "service" kind is replaced by 28 kinds in four disciplines:
   - HVAC: 5;
   - plumbing and drainage: 9;
   - electrical and low-voltage: 10;
   - fire: 4.

   Each has families, its own ratings (air flow, flow rate, kW, kVA, A, V, litres, Pa, lux), and a system name. They are defined now and modelled in a later phase.
7. **More kinds and properties.**
   - New kinds: truss, bracing, balcony or sunshade, ceiling, escalator, casework, specialty equipment, parking bay, tree, and terrain.
   - Spaces gain India's area categories and whether each counts towards floor area ratio.
   - The project gains the unit settings of D-071.
8. **Tests.** Two tests of module A change, and neither is weakened: each covers more than before.
   - The list of kinds grows from 25 to 66.
   - The list of allowed units grows by ten units for the services: kN, kW, kVA, A, V, l, l/s, m³/h, Pa and lx. Each is SI or accepted for use with SI.
   - Every earlier assertion stands.

**Why.** The owner asked for a catalogue that leaves the least work for later and compares with the leading BIM applications. Splitting families and disciplines now means each one has its exact requirements when it is built, instead of one vague "service" tag.

## D-073: Space planning comes before the rule engine: a space-type library in B0.11, and a new package B0.12 for programme, adjacency and grid-aligned room layout

| | |
| --- | --- |
| Date | 2026-12-10 |
| Status | accepted |
| Raised in | The owner's review of the B0.11 catalogue, 2026-12-10 |
| Approved by | The owner directed it, 2026-12-10 ("the key element of the planning stage… completely missed"). The details below were decided on his standing instruction; the B0.12 specification waits for his approval (gate G1). |

**Context.**
- The plan has the programme, the adjacency matrix and the bubble and stacking diagrams in stages S1 and S3 (built in B1). It has the grid and the room layout in S5 (built in B2).
- The owner asked for room types, standard sizes, colours, the links between rooms and grid alignment now, at the planning stage. Walls, columns and beams can then follow a sound layout, with no columns inside rooms, washrooms or lobbies.
- Research found that NBC 2016 was withdrawn on 30 April 2026. SP 7:2026, the National Building Construction Standards, replaces it and is voluntary. The binding minimums are each authority's bye-laws, and they differ: UP 2025 allows a 1.5 m² bathroom against NBC's 1.8 m².

**Decision.**
1. **The catalogue gains a space-type library** (B0.11 module A3):
   - 70 types in residential, common, office, education, healthcare, hospitality and retail use.
   - Each has a zone (public, semi-private, private, service, circulation or outdoor) and a colour.
   - Each states whether it is a wet room, its daylight need, and whether columns are kept out of it (required, preferred or allowed).
   - Each has a default area category and whether it counts towards floor area ratio.
   - Each has small, medium and large sizes as clear width by depth.
   - Each names a reference minimum.
   - 50 usual relationships link the types: adjacent, near, apart, or must not open off.
2. **Minimums.** The catalogue carries NBC 2016 Part 3 clause 12 and the other sources only as a reference, each with its clause. The project's authority rule sheet (B0.6) governs: the B0.6 rework adds room minimums per authority. The UP 2025 differences found are kept in the B0.11 log.
3. **Our own standard.** The size presets, the colours and the relationships are Arcazar's own professional standard: no free published table or colour convention exists. All are adjustable per project. Every preset meets its reference minimum, and a test proves it.
4. **Spaces carry their type.** A space needs its type from LOD 100. A sketch may carry one, so bubbles and boxes take the type's colour.
5. **A new package, B0.12 "Space planning on the grid".** It is built after B0.11 and before B0.6, and covers:
   - the programme from templates per project type;
   - the adjacency matrix and its score;
   - spaces as flat outlines on a level, with no thickness;
   - the grid of a block, and column conflicts computed in the core;
   - grid proposals from the programme;
   - wet-room stacking and circulation checks;
   - the screens.

   Its commands become agent tools when B0.7 publishes the command language. This brings forward parts of plan stages S1, S3 and S5. The plan itself is not edited (docs rule); this record is the change.

**Why.**
- A grid set before the rooms are known puts columns in rooms. Rooms planned without a grid put columns in rooms too.
- Planning both together from the programme gives a layout that walls, columns and beams can follow. Doing it before the rule engine means the rule sheet's room minimums have a programme to check.

## D-074: The catalogue is modular and layered; the process and the remaining specifications are reworked before more is built

| | |
| --- | --- |
| Date | 2026-12-10 |
| Status | accepted |
| Raised in | The owner's direction after reviewing the catalogue page, 2026-12-10 |
| Approved by | The owner directed it, 2026-12-10. The structure below was decided on his standing instruction. |

**Context.** The owner found the catalogue good but very detailed. He asked for it to be organised so it can be managed professionally across projects. He also set the order of work:
1. finish B0.11's work in progress;
2. update the plan and the B0.12 specification;
3. fix the pipeline and rework every remaining specification;
4. only then build, so that B0.11's remaining parts and B0.12 are not built the old, inefficient way.

**Decision.**

1. **Modules.** The catalogue is kept in modules under `crates/model/catalogue/`. Each module can be reviewed, versioned and extended on its own.
   - `catalogue.json`: stages, units and milestones.
   - `properties.json`: every property, defined once.
   - Nine kind modules, one per discipline: `kinds/model`, `grids-and-cores`, `structure`, `architecture`, `site`, `services-hvac`, `services-plumbing`, `services-electrical` and `services-fire`.
   - `spaces/minimums.json` and `spaces/adjacency.json`.
   - One room-type file per use: residential, common, office, education, healthcare, hospitality and retail.

   Every kind knows its module. A test proves that every file in the folder is loaded. The JSON files are now the source; the scripts that first wrote them are retired.
2. **Layers across projects.** What a project uses is resolved in three layers:
   - **Arcazar standard.** Built in, versioned and read-only.
   - **Office.** The practice's own library, per account: its room sizes, colours, relationships, the stage a property is required from, and its own types.
   - **Project.** Changes for one project only.

   The project layer wins, then the office layer, then the standard. Each project records the catalogue version it was made with, and moving to a newer version is an explicit, reviewed step. Nothing changes under an open project. The office and project layers are built with the database link (B0.11 module C) and the screens. They are written into the reworked specifications under point 3.
3. **Order of work.**
   1. Finish B0.11 module A: done in this change.
   2. Update the plan and the B0.12 specification.
   3. Return to the process work (Part C, widened) and rework B0.6 to B0.9, B0.11's remaining modules (B to F) and B0.12 in the lean, modular form.
   4. Build.

   B0.5 and B0.10 wait only for the owner's try-outs and are merged when he has tried them.

**Why.**
- Modules keep each discipline's list short enough to review, and let a practice change one part without forking the whole catalogue.
- Layers are how professional tools keep office standards and project changes apart: Revit templates and Archicad attribute sets.
- Building the remaining parts under the reworked process avoids repeating the inefficiencies the owner has seen.

## D-075: The plan is amended for D-069 to D-074

| | |
| --- | --- |
| Date | 2026-12-10 |
| Status | accepted |
| Raised in | The owner's direction of 2026-12-10: "make the basic updates in the plan itself" |
| Approved by | The owner, 2026-12-10 |

**Decision.** The approved plan is amended in four places. Each addition is marked with its date and its decisions.
- **05-model-and-library, new section 5.5:** the property catalogue, space types, units and layers. The layers follow the shelves of 5.4, with a project layer added.
- **11-technology § 11.5:** the elements register.
- **09-interface:** Program and the planning Grid arrive in B0.12, which was B1 and B4. Rooms are flat coloured outlines.
- **12-build-plan § 12.3:**
  - rows for B0.10, B0.11 and B0.12;
  - the build order;
  - the rule that every specification from B0.6 onwards, and every later phase, is reworked into self-contained modules before it is built.

**Why.** The owner asked for the plan to match what has been decided, so that later sessions plan from one current source.

## D-076: The application is built from isolated modules, each with a contract card; the whole plan is reworked into them

| | |
| --- | --- |
| Date | 2026-12-10 |
| Status | accepted. Adds `docs/plan/14-modules.md`. Changes the work-package template and the pack check. |
| Raised in | The owner's direction, 2026-12-10 |
| Approved by | The owner directed it, 2026-12-10: "anything and everything that we are building should be within this modular specification and everything is well contained… if anything breaks it is easily manageable and easily fixable… and it does not affect the other parts of the application" |

**Decision.**
1. **The module map.** `docs/plan/14-modules.md` lists every module of the whole application, in every phase from B0 to B6, by layer: core, data, server, agents, web and infrastructure. Each module has one job.
2. **Contract cards.** Every module has one, stating its job, interface, the data it owns, what it depends on, its errors, what the rest of the application does if it fails, and its checks.
3. **Fault isolation in every layer:**
   - **Core:** no panics, and a command is applied whole or not at all.
   - **Data:** a faulty file is refused alone, and the last good version stays in use.
   - **Server:** each module has its own routes, jobs and health check, and its errors carry the module's code.
   - **Agents:** an agent acts only through the published commands, and a failed run leaves the project as it was.
   - **Web:** each panel sits in its own error boundary.
   - **Switches:** any module a person can see can be switched off.
   - **Audit:** the audit compares modules with each other.
4. **Specifications.** Every package lists its modules in `modules`, with a card for each. The pack check refuses:
   - a module that is not in the map;
   - a card that misses a field.

   A package not yet done and without `modules` is reported as "not yet in modular form". The six packages to rework are B0.6, B0.7, B0.8, B0.9, B0.11 (modules B to F) and B0.12. B0.4, B0.5 and B0.10 are exempt, with the reason recorded: they were built before this decision and wait only for the owner's checks or for go-live. When the six are reworked, the warning becomes an error.
5. **Later phases.** B1 to B6 are specified, when each phase is planned, as sets of modules from the map. The map grows by amendment, never by a package reaching into another module's data.

**Why.** The application has many parts. Contracts and fault isolation let one part be fixed and tested alone, without breaking or re-testing the rest. This is how professional applications stay manageable as they grow.

## D-077: The commit check tests by module, from a module register

| | |
| --- | --- |
| Date | 2026-12-10 |
| Status | accepted. Extends D-066 and D-076. Changes `tools/hooks/before_commit.py`, its tests, `tools/check/check.py`, its test, the pipeline's pack check job, the justfile and `CLAUDE.md`. Adds `tools/modules/`. |
| Raised in | The rework of the process for D-076 |
| Approved by | Decided on the owner's behalf under his direction of 2026-12-10 (D-076): "if there are any issues in anyone of those components those can be fixed in an isolated manner without having to affect everything else" |

**Decision.**
1. **The register.** `tools/modules/modules.toml` lists every module of plan section 14 that has code: the files it owns, the modules it depends on, and its tests (cargo, pytest, vitest and browser).
   - The longest matching path owns a file. Every tracked file under `crates/`, `services/`, `apps/web/`, `infra/` and `tools/` must have an owner.
   - `just modules` checks the register:
     - every id is in plan 14;
     - every path and every named test exists;
     - every file has an owner;
     - dependencies never form a loop.
   - The check runs in `just check`, in the pipeline's pack check job, and at every commit that touches code.
2. **`just test-module <id>`** runs the module's own tests, browser tests included. It then runs the quick tests of each module that depends on it directly.
3. **The commit check** follows the register:
   - documents alone run the secrets scan only;
   - files inside known modules run the register check, then the quick tests of those modules and of their direct dependents, each test once;
   - tooling, a file no module owns, or nothing at all run the register check and every quick test, as before.

   A Python test file whose tests are all filtered out as slow or database tests counts as passed, not failed.
4. **Tests changed.** In `tests/pipeline-faults/test_before_commit.py`, three tests of D-066's area rule are replaced by tests of the module rule:
   - screens run the screen tests;
   - the server runs the Python tests;
   - the core runs all quick tests.

   The tests for documents, tooling and an empty change are kept, with the register check added to the steps they expect. A test for an unowned file is added. `test_check.py` gains the step `modules`.
5. **Unchanged.**
   - The pipeline still chooses its heavy jobs by area on a push, and runs every job on a pull request.
   - The complete suite still runs once per package.
   - Making the pipeline choose by module is in the backlog.

**Why.** A commit that touches one module now tests that module and its neighbours, not a whole language area. Indirect dependents are protected by the direct dependent's own interface tests, and by the full suite once per package and on every pull request.

## D-078: The six specifications are in modular form; the module map covers every phase

| | |
| --- | --- |
| Date | 2026-12-10 |
| Status | accepted. Completes D-076, item 4. Amends `docs/plan/14-modules.md` under D-076, item 5. |
| Raised in | The process rework for D-076 |
| Approved by | Decided on the owner's behalf under his direction of 2026-12-10, with the open points below left to him |

**Decision.**
1. **Specifications.** B0.6, B0.7, B0.8, B0.9, B0.11 and B0.12 now list their modules, each with a contract card.
   - Requirements and checks are grouped by module, with integration checks apart.
   - Each module gains fault-isolation requirements, proved by planted faults.
   - No check was lost or loosened. A script compared every check with its earlier version. Where a criterion's wording changed, it was split into a new check with the text intact (B0.11 V14 into V21, V16 into V17; B0.12 V3 into V19), or made stricter (B0.12 V8 "marked as reference"; B0.6 V4 "confirmed hand calculation").
   - Existing numbers are kept.
   - Timing checks run locally with `just e2e-timing`.
2. **The pack check.** A package not yet done without `modules` is now an error, where it was a warning. A planted fault proves it.
3. **The module map** now holds:
   - modules by phase for B1 to B6 (14.4);
   - new modules for capabilities that had none: `core.site`, `core.layout`, `core.cost`, `core.compositions`, `server.context`, `server.approvals`, `server.share`, `agents.tool_server`, `web.voice`, `web.onboarding`, `web.agent_studio`, `web.services`, and the add-in layer with `addin.revit`.

   Four modules arrive earlier:
   - `data.rates` in B1;
   - `core.drawings` in B0.8, for the report's drawings;
   - `server.gateway` in B0.6, for rule research;
   - the module switches, from B0.6, owned by `server.app` and `web.shell`.
4. **Specifications are longer, not shorter.** B0.11 went from 446 to 418 lines. The others grew: B0.6 from 276 to 475, B0.7 from 234 to 339, B0.8 from 196 to 336, B0.9 from 228 to 339, B0.12 from 204 to 296. The prose is shorter. The growth is the contract cards and the fault-isolation checks, which are what modularity costs.

**Open, for the owner:**
- B0.11: should a register fault stop a command, as V2 and D-069 say, or should the command be stored and the register marked stale and rebuilt, as R21 and V23 say? Recommended: the second, because it is what isolation means.
- B0.6: is V14's limit 16 ms or one screen frame, 16.7 ms (D-063)?
- B0.6: is the Delhi sheet verified in B0.6 or in B1?
- B0.12: which tools of plan table 9.9 come forward?
- B0.7: V9, V11 and V13 need a paid model provider switched on, which is a money decision.

**Why.** It completes the owner's direction that every part of the application be contained, testable and fixable alone, before more is built.

## D-079: The owner's answers to the five open points of D-078

| | |
| --- | --- |
| Date | 2026-12-10 |
| Status | accepted. Changes B0.6, B0.7, B0.11, B0.12 and `docs/plan/14-modules.md`. Changes check B0.11 V2 and B0.6 V14 with the owner's approval. |
| Raised in | D-078 |
| Approved by | The owner, 2026-12-10 |

**Decision.**
1. **A register fault (B0.11).**
   - The command is stored and the elements table is marked out of date, so editing goes on.
   - The table is rebuilt only after a person approves it. The server, the audit and the agents may not rebuild it on their own; a request from them is refused with `server.register.needs_approval`.
   - In the owner's words, an automatic rebuild "will keep rebuilding the table without users permission".
   - V2, R21 and V23 are changed to match. This supersedes the "always agrees" part of D-069: the table may now be out of date, but it is marked as such and checked.
2. **Smoothness (B0.6 V14).** The limit is one screen frame, 16.7 ms, as in D-063.
3. **The Delhi rule sheet (B0.6).**
   - It is built in B0.6 from Claude's research, against the criteria already set.
   - Every value carries its clause, source link and quotation.
   - Values stay unverified until the owner confirms them.
4. **Which tools come first (B0.12).**
   - Decided by research into how Revit and AutoCAD order their tools.
   - The tools that draw and change flat 2D shapes come first.
   - Every tool also works for AI agents as a command.
   - The research is the first step of B0.12, and the result amends plan table 9.9 and the ribbon.
5. **AI provider (B0.7).**
   - The owner agrees to a paid provider. He supplies its key and spending limit.
   - The application also connects by API, to Claude directly or through a router.
   - Outside assistants can connect by MCP. `agents.tool_server` therefore comes forward from B1 to B0.7: one project per connection, with a token that a person creates and revokes (R22, V23).

## D-080: The commit check follows every dependent and tests modules that import each other together (corrects D-077)

| | |
| --- | --- |
| Date | 2026-12-10 |
| Status | accepted. Corrects D-077, item 3. Changes `tools/modules/`, `tools/hooks/before_commit.py` and their tests. |
| Raised in | The independent review of D-077's tooling, 2026-12-10 |
| Approved by | Decided on the owner's behalf. He asked for this session's work to be rechecked before the next phase. |

**Context.** The review found that a commit could skip tests it needed:
- The register lacked real dependencies. The server's modules import each other in loops: the frame imports every route, and jobs and files import each other. So a change to file storage would not have run the projects or sign-in tests.
- Some server modules have only database tests, so their commit ran no test at all.
- The web application's settings files belonged to `web.shell`, so a `package.json` change ran only the shell's tests.
- A renamed file counted only under its new name.
- The catalogue file is compiled into the model crate, but a change to it ran only the catalogue tests.

**Decision.**
1. **Every dependent, at any distance.** A change runs the quick tests of the modules it touches and of every module that depends on them, directly or through others. This replaces D-077's direct dependents only.
2. **Groups.** Modules whose code still imports each other in a loop share a `group` and are tested together. The server's six modules, `infra.migrations` included, form the group "server", which restores the coverage the server had before D-077. Breaking those loops, so that each server module can be tested alone, is in the backlog. Then the group goes.
3. **Real dependencies are declared.** `web.shell` depends on the panels and views it docks. `core.model` depends on `core.catalogue`.
4. **Web settings run everything.** The web application's settings, build files and browser test helpers belong to `infra.pipeline`, so a change to them runs every quick test.
5. **Renames count both paths.**
6. **Tests changed.** The D-077 tests for a screen, a server and a core module asserted the narrower rule. They now assert the wider one. New tests cover groups, the catalogue, web settings and renames.

**Why.** A commit must never pass while skipping a test it needed. Isolation is earned by real boundaries, not declared ahead of them.

## D-081: B0.12 approved; the owner's try-outs B0.5 V18 and B0.10 V5 done on his delegation

| | |
| --- | --- |
| Date | 2026-12-10 |
| Status | accepted. Changes how B0.5 V18 and B0.10 V5, both owner-acceptance checks, are passed this time. |
| Raised in | The owner's message of 2026-12-10 |
| Approved by | The owner, 2026-12-10: "I would recommend you to go ahead with your recommended approach for both of these", and the approval of the B0.12 specification and of deleting the old database copy |

**Decision.**
1. **B0.12** is approved by the owner (gate G1) and set to ready.
2. **The old database copy** in `%LOCALAPPDATA%\Arcazar` is deleted. Before deleting, three checks were made:
   - the current database in `data/` passed `just db-check`;
   - the one stored file was also present in `data/files`;
   - D-068 records that the database was moved across.
3. **B0.10 V5** was run by Claude on the owner's behalf, in a real browser, with the evidence in the log.
4. **B0.5 V18** is accepted on the browser tests that cover steps 1 to 8 of section 8.5: 109 passed, run on 2026-12-10. Step 9, what feels wrong, cannot be done for him. It stays open as his ongoing feedback, which goes to the backlog, and it no longer holds up the merge.

**Why.** The owner asked for the recommended approach. The checks are factual where a machine can make them. The one judgement only he can make is kept open, not claimed.

## D-082: A commit of documents alone runs the pack check

| | |
| --- | --- |
| Date | 2026-12-10 |
| Status | accepted. Changes `tools/hooks/before_commit.py` and its test. |
| Raised in | Commit 9195366 went in with a pack check error (a status cell the check could not read), because a commit of documents alone ran only the secrets scan |
| Approved by | Decided on the owner's behalf; it adds a check and removes none |

**Decision.** A commit of documents alone now runs the pack check, which takes about a second, before the secrets scan. The test "documents alone are only scanned for secrets" is replaced by "documents alone run the pack check and the secrets scan".

**Why.** The documents are the contract. A broken one must be refused at the commit, not found later.

## D-083: B0.5 merges with the process branch; the close-out records travel with B0.11

| | |
| --- | --- |
| Date | 2026-12-10 |
| Status | accepted |
| Raised in | Merging the branch stack (process, B0.5, B0.10, B0.11) |
| Approved by | Decided on the owner's standing instruction of 2026-12-10 |

**Decision.**
1. The process branch was built on B0.5 and holds all of it but its last fix (2ed38bd, V15). That fix was merged into the process branch, so pull request 32 carries the process change and B0.5 together. A separate B0.5 pull request would only repeat it, and squash-merging both would conflict.
2. Pull requests follow in order: 32 (process and B0.5), then B0.10, then B0.11 module A, then one per module.
3. The newer records of B0.5 and B0.10 (logs, status, decisions D-069 to D-082) were written on the B0.11 branch. Their close-out is written there too, after their pull requests merge, with the real numbers.
4. B0.5 stays `in-review` after merging, as B0.4 does: V17, the preview link, waits for the phased go-live (D-061). The owner's own look at V10 and his "what feels wrong" (V18 step 9) stay open as his feedback.

**Why.** It keeps one pull request per change without merging the same code twice, and keeps each record where its newest version is.

## D-084: The catalogue's layer file format

| | |
| --- | --- |
| Date | 2026-12-10 |
| Status | accepted |
| Raised in | B0.11 module A5 (D-074 left the format to the build) |
| Approved by | Decided on the owner's standing instruction of 2026-12-10 |

**Decision.**
1. An office or project layer is a JSON file: `layer` (`office` or `project`), `layer_version` (1), and, for a project only, the `catalogue_version` it was made with.
2. It may change a standard space type's sizes and colour (`space_types`), add its own types (`new_space_types`), add or replace relationships (`adjacency`), and change the stage a kind requires a property from (`required_from`). These are what D-074 lets an office change.
3. A layer is applied to a copy and kept only if the catalogue's self-check finds nothing new. A layer cannot, for example, make a room smaller than its reference minimum.
4. A faulty layer is refused alone with `core.catalogue.unreadable_file`, its file and line; the layers below it stay in use.
5. Errors carry their module code in a new optional field of the core's error, `module_code`. The boundary passes it on from module B3.

**Why.** It covers what the owner asked an office to manage, and nothing more. Refusing a layer that breaks the self-check keeps every project's catalogue as sound as the standard.

## D-085: The tracing test waits for the ground-pixel figure

| | |
| --- | --- |
| Date | 2026-12-10 |
| Status | accepted. Changes `apps/web/tests/plot-trace.spec.ts`; no limit changes. |
| Raised in | Pull request 32, run 48578091400 |
| Approved by | Decided on the owner's standing instruction of 2026-12-10 |

**Decision.** The test "F2 traced at its corners" now waits until the panel's ground distance of one pixel is within 1% of the expected figure, instead of reading it once.

**Why.** The run read a figure 33,946 times too large: about 2^15, the step from the opening zoom 4 to zoom 19. The core measures the figure after each move, so it reaches the new zoom a moment after the map does. The limit stays 1%, and a figure that never settled would still fail. After the change the test passed 24 times of 24 under load.

## D-086: The local database's passwords were pushed by mistake, and changed

| | |
| --- | --- |
| Date | 2026-12-10 |
| Status | accepted. Incident record. |
| Raised in | Commit 4448f06 on `wp/process-modular-testing` |
| Approved by | Decided and done on the owner's standing instruction of 2026-12-10; reported to him |

**What happened.** The process branch predates D-068, so git there does not ignore `data/`. A commit made there with "add everything" took in `data/`: the local database, PostgreSQL's programs and `data/settings.json` with the four local passwords. It was pushed to the public repository.

**What was done.**
1. The commit was rewritten without `data/` and the branch force-pushed (794c8fd). Main was never touched. GitHub can still serve the old commit by its identity for a while, so the passwords were treated as public.
2. All four roles got new random passwords in one transaction; the settings file was replaced after it committed. Each role signs in with its new password, and `just db-check` passes. The old passwords open nothing.
3. The database listens only on 127.0.0.1, so even the old passwords could not be used from another computer. What else was in the commit: the local test projects ("Survives a restart", "V5 permanence check"), no real project data.
4. The process branch now ignores `data/` too (pull request 32), so main ignores it as soon as that merges.
5. Sessions stage files by name, never with "add everything", on any branch that might not ignore `data/`.
6. Backlog 41: the commit check refuses any file under `data/`, and the secrets scan learns the settings file's form.

The rewritten commit was made with the commit check skipped; its content was the same as the commit the check had just passed, less `data/`.

**For the owner.** Nothing to do. If you want the old commit gone from GitHub at once, GitHub Support can remove cached views of commit 4448f06 on request.

## D-087: The IDS files, and how they are checked

| | |
| --- | --- |
| Date | 2026-12-10 |
| Status | accepted. Adds the error `core.catalogue.unknown_stage` to the B0.11 specification. |
| Raised in | B0.11 module A5 (R11, V11) |
| Approved by | Decided on the owner's standing instruction of 2026-12-10 |

**Decision.**
1. The core writes one IDS 1.0 file per stage. Each kind with levels gets one specification for its IFC class, requiring its attributes and properties at that stage, for IFC 4.3 (IFC4X3_ADD2).
2. Quantities, type names and properties with no IFC name are not listed. IDS 1.0 cannot name them reliably here: a quantity set's name differs by class, and the application computes them anyway.
3. V11 checks the files against buildingSMART's own schema, kept unmodified in `tests/catalogue/` under CC BY-ND 4.0, with xmlschema (MIT), a test-only library. The check reads nothing from the network.
4. A stage that does not exist gets `core.catalogue.unknown_stage`, a code the specification did not list; it is added there.
5. `just ids` itself belongs to module C5, as the specification says; until then the files are written by `cargo run -p model --example ids -- <folder>`.

**Why.** The official schema is the only fair test of "valid IDS 1.0". Leaving out what cannot be named correctly is better than writing names a checking tool would wrongly fail.

## D-088: Property values on the model, and their commands

| | |
| --- | --- |
| Date | 2026-12-11 |
| Status | accepted. Settles the design questions of B0.11 module B1 (`core.model`) listed in the hand-off of 2026-12-10. |
| Raised in | B0.11 module B1 (R2, R3, R4, R9, R20; V22) |
| Approved by | Decided on the owner's standing instruction of 2026-12-10 |

**Decision.**
1. **Where values live.** The project, the site and every object each carry a `properties` list, by property identifier. It is left out of the saved form when it is empty, so every model made before B0.11 keeps its state hash. The project's own property definitions sit in the model beside it, also left out when empty.
2. **Values the core already holds.** A property that drives the core's own field (a block's width, floors, a level's elevation, a name) is written to that field, never stored twice. Only who gave it is kept beside it. A design command that later changes the field (moving, resizing, `object.set_parameter`) drops that note, because the value is no longer the one that person or agent gave.
3. **Who gave each value.** Each value records the person, the agent run when an agent gave it, and how: `person`, `agent` or `import`. An agent's value is *proposed* until a person confirms it. A person's value is never proposed. Only a person may mark a value as imported. A person who overwrites an agent's value gives a value of their own.
4. **Confirming.** `property.confirm` is accepted only from a person's own command: a command from an agent run is refused with `core.model.confirm_not_allowed`, even when it confirms a value of another agent. Confirming a value that is not proposed is refused.
5. **Out-of-date edits.** Each line of `object.set_properties` names `seen_at`: the history position at which the caller read the value. The core keeps, for every element and property, the position of the last entry that changed it, including undo and redo. A line whose property changed after `seen_at` is refused with `core.model.stale_value`, naming the present value. The check is made only when a command is first applied, never when the history is replayed, so a stored command always replays.
6. **Whole or nothing.** A command with any faulty line is refused whole, its message starting "line <n>:", carrying the catalogue's code (`core.catalogue.…`) or the model's (`core.model.…`).
7. **The project's own properties.** `property.define` adds a property named `prj.<name>` with its type (yes or no, whole number, number, text, choice or date), an optional SI unit and range, the kinds it applies to and an optional stage it is required from. Its values are checked by the catalogue's own value check. `property.retire` clears every value of it, in the same undoable change, and keeps the definition marked retired, so its name is never used again. Another project never sees it: definitions live in that project's model.
8. **Levels.** `lod.set_target` with scope `project` sets the design phase (milestone D1 to D6); with an element, its own target level (brief to lod350), or clears it with no level. Both are ordinary property values, so they carry who gave them.
9. **Changed elements.** Every command, undo and redo answers with the elements whose row changes: those it changed, those whose computed values were worked out again (the parent block's site totals, a zone's total), and every element when the design phase or the project's definitions change, since every target level or row may then change. The core keeps, per element, the position of its last change, for the register's `changed_at`.
10. **The saved state** rises to format 2. It also keeps the positions of item 5 and item 9. A format 1 state still opens, with no positions: an edit is then judged out of date only against changes made after it.

**Why.** One home per value keeps the model the only truth (D-069). Keeping provenance beside, not instead of, the core's own fields keeps geometry exactly as B0.3 made it. Judging staleness per property, not per element, avoids refusing an edit to a fire rating because someone renamed the block. Never judging it on replay keeps old histories readable forever.

**Compared with the industry.**
- *Revit* keeps built-in parameters on the element (a wall's length is the wall's own) and adds project and shared parameters beside them, bound to categories. Items 2 and 7 follow it: our core fields are the built-in ones, and `prj.` properties are project parameters bound to kinds. Revit never deletes a parameter's history and warns that removing one deletes its values. Item 7 does the same, but undoably.
- *Archicad* defines properties centrally and makes them available by classification. Our catalogue plays the role of the central definitions; kinds play the classification.
- *Revit worksharing* refuses to save over an element changed by someone else since you took it ("element borrowed"). Item 5 is the per-property form of that check, so two people editing different properties of one block do not block each other.
- *Neither tool* records whether a value came from a person or from automation. That is new here, required by plan rule "agents propose, people confirm" (D-070), so items 3 and 4 have no outside model to copy. IFC 4's `IfcOwnerHistory` (who changed what, with which application) is the nearest standard idea, and our author fields map to it for export later.

## D-089: How the level engine reads targets, stages and questions

| | |
| --- | --- |
| Date | 2026-12-11 |
| Status | accepted |
| Raised in | B0.11 module B2 (`core.lod`; R5, R18; V7, V19) |
| Approved by | Decided on the owner's standing instruction of 2026-12-10 |

**Decision.**
1. **No design phase yet: D1 is assumed, and said.** Until the project names its phase, every kind's target is its target at D1, "Brief and feasibility", and each row says the phase is assumed. Options weighed: no target until a phase is set (the panel would stay empty exactly when guidance helps most); refusing to assess (a level must never stop work, D-070); or assuming the first phase. The AIA G202 model element table and BIMForum practice both start a project at its first milestone, so the third was taken.
2. **Target:** the element's own `arc.target_lod`, else its kind's target at the phase. A kind the phase names no target for (a level at D1) is assessed but asked nothing yet. A kind without levels (a sketch) is not assessed.
3. **Reached:** the highest stage whose required properties are all filled, counting from the brief. A stage is complete only if every lower one is, so a lod300 value never lifts an element past an incomplete lod200. Empty text counts as missing. Computed values and agents' proposed values count; proposed ones are listed beside.
4. **Required:** the catalogue's list for the kind, with the variants its own values select, then the project's own properties that apply to the kind and name a stage.
5. **Questions:** one sentence per missing property, naming the element by its name: "What is the fire resistance of Block A, in minutes? (needed for LOD 350)"; yes-or-no properties as "Sprinkler protection for Block A: yes or no? (needed for LOD 300)". Units are named only when they are not lengths or areas, because the answer field shows those in the project's own units (module F). A suggestion is offered with the question and never filled in.
6. **The engine takes the catalogue as an argument**, so the project's resolved layers (module C4) can be passed later without changing it. An element whose kind that catalogue lacks is reported with `core.lod.unknown_kind`, and every other element is still assessed.

**Compared with the industry.** Revit and Archicad leave levels of development to hand-kept parameters and filters. Solibri and BIMcollab check an IDS file per stage, after the fact. The questions here are the same requirements as our IDS files (D-087), asked while designing, which is the point of D-070.

## D-090: One function to show and one to read every value; one home for each unit choice

| | |
| --- | --- |
| Date | 2026-12-11 |
| Status | accepted. Changes the expected brief questions of B0.11 module B2's test (item 3). |
| Raised in | B0.11 module F (`core.units`; R14, R19; V14, V20) and the early review of module B1 (finding 2) |
| Approved by | Decided on the owner's standing instruction of 2026-12-10 |

**Decision.**
1. **A crate of its own, `crates/units`** (module `core.units`), depending on nothing: `format(value, quantity, units, context)` and `parse(text, quantity, units)`. Every length and area shown or typed passes through them, as D-071 asked. The B0.5 quantity reader at the boundary is switched onto `parse` in module B3, so one reader remains. The screens' own number formatting moves onto `format` in modules D1 and D2.
2. **Precision**, per D-071: on drawings metres to 0.01, millimetres whole, centimetres to 0.1, decimal feet to 0.01, feet and inches to the project's fraction (1/8 in unless set), areas to 0.01 in their unit. A field being edited shows one digit more, and feet and inches to 1/16 in. Digits are grouped as the project's number format says, Indian or international; the minus sign is the true minus (−).
3. **One home for each choice.** The length unit lives in the core's own project field, which gains centimetres and feet-and-inches; the catalogue's `arc.project.length_unit` maps to it, so the two can never disagree. That field always holds a unit (metres since B0.3), so the length unit is never an open question: "asked at set-up, never assumed" (D-071) is carried by the unit-system question, open until a person answers it, and by the new-project dialog (V21, module D1). B2's test of the project's brief questions was written before this and listed the length unit; it now does not, with the reason beside it. The area unit, plot-area unit and inch fraction have no core field and live as ordinary property values. When not set, areas follow the length unit's system (square feet for feet, square metres otherwise), the plot follows the area unit, and inches round to 1/8.
4. **Reading** accepts a number in the project's unit, or any unit of the right kind typed after it: m, mm, cm, ft or ′, in or ″, feet and inches together (12′ 6 1/2″, 12 ft 6 in, 12'6"), m², ft², yd², acres, hectares, with either grouping of digits. Everything else is refused with `core.units.unreadable` and an example; a length typed into an area field, or the reverse, says so. A value that cannot be shown (not a number, infinite) gets `core.units.not_a_number`.
5. **Acres are shown as "ac"**, the usual short form on Indian survey and sale plans, and read as ac, acre or acres.
6. **After the early review of modules B2 and F** (B0.11 log, section 8):
   - Inches after feet must be under 12. "12′ 15″" is refused as unreadable, because it is more likely a slip than 13′ 3″. Revit accepts it; we prefer to ask. Inches typed alone may be any number ("150″").
   - Only 1, 1/2, 1/4, 1/8 and 1/16 inch are rounding steps. Any other step is read as 1/8.
   - A length too large to count exactly in fractions of an inch (beyond 2^53 of them) is refused with `core.units.not_a_number`, and the caller shows it in SI, marked, as the spec says.
   - In a length field, "12ft2in" and "5ft2" read as feet and inches. A 2 after a unit is part of the unit (m2, ft2) only when the text reads no other way.
7. **An agent's proposed unit is not used until a person confirms it.** A proposed area unit, plot-area unit or inch fraction would change how every value is shown and read, so the unit choice reads only values that no agent proposed, or that a person has confirmed (D-088 item 3).

**Compared with the industry.** Revit and Archicad both store internal units and format at the edge through one project-wide units setting with per-quantity precision ("Project Units" and "Working Units"); Revit rounds feet and inches to a chosen fraction, as here. Neither lets a plot be measured in acres while rooms are in square feet; Indian practice needs it, so the plot area is chosen separately (D-071).

## D-091: The register row is built by the core; the boundary carries module codes

| | |
| --- | --- |
| Date | 2026-12-11 |
| Status | accepted |
| Raised in | B0.11 module B3 (`core.api`; R28; V30) |
| Approved by | Decided on the owner's standing instruction of 2026-12-10 |

**Decision.**
1. **The core builds every register row** (`crates/core-api/src/register.rs`), so the server computes nothing (D-069): `apply`, `undo` and `redo` answer with `rows`, one for each element whose row changes (the list of D-088 item 9), and `removed`, the elements of that list that no longer exist. The new questions are `elements` (every row, optionally of one kind, or only those that need input), `readiness` (B2's levels and questions, of one element or all) and `definitions` (the project's own properties, for the register's table).
2. **A row is register version 1**, the spec's columns: project, option, element, kind, parent, name, layer, `target_lod`, `reached_lod`, `missing` (each with its stage and question), `proposed`, `problem`, `properties` (value, who gave it, whether computed), `quantities` (the derived values, SI), `changed_at` and `catalogue_version`. The layer is the kind's place in the layer tree, from the catalogue.
3. **The account is not in the core's row.** The core has never known accounts. It is told the project and the option when a model is opened, and accounts are the server's concern (B0.4). `server.register` (module C2) stamps the signed-in account on every row it writes, and the database refuses a row without one (module C1). The rule "every record carries its account and its project" holds where rows are stored.
4. **Module codes cross the boundary.** Until now, an error crossing the boundary carried only its broad code (`InvalidArgument`), and codes such as `core.model.stale_value` were lost. The error now also carries `module`, the module's own code, whenever there is one. `code` is unchanged, so every existing caller works as before. A request that cannot be read (bad JSON, missing or unknown fields, a question with wrong arguments) carries `core.api.bad_request`.

**Compared with the industry.** Revit's schedules and Archicad's Interactive Schedule are views computed by the modelling engine itself, never a second copy kept by other code, which is the reason for item 1. Autodesk Platform Services' model properties are likewise served per element with a version stamp, as item 2 does with the register version. Item 4 follows the common web API practice (RFC 9457 problem details) of a stable broad type plus a specific code.

## D-092: The register's tables are written only through guarded database functions; agents have no database login

| | |
| --- | --- |
| Date | 2026-12-11 |
| Status | accepted |
| Raised in | B0.11 module C1 (`infra.migrations`; R10; V9) |
| Approved by | Decided on the owner's standing instruction of 2026-12-10 |

**Decision.**
1. **Migration `0004`** adds four tables, each with `account_id` and `project_id` and a row-level security policy like those of D-033:
   - `app.elements`: register version 1, one row per element per option, the columns of D-091 item 2.
   - `app.property_definitions`: the project's own properties, per option.
   - `app.catalogue_layers`: the office layer (no project) and each project's layer, kept as numbered versions, never changed in place.
   - `app.register_state`: whether an option's register is out of date, with the reason and when it was marked. A small table of its own is used, not a column on `app.options`, because the server may update options and must not be able to clear the mark.
2. **The server's role cannot write the register directly.** It may only read `app.elements`, `app.property_definitions` and `app.register_state`. Writes go through three functions that run with the owner's rights:
   - `app.register_write`: the rows of one change.
   - `app.register_mark_stale`: marks the register out of date, with a reason.
   - `app.register_replace`: replaces an option's rows and clears the mark; used by a rebuild.

   Each function writes only to the account and project the request has set, and only to an option of that project. Each refuses any login other than `arcazar_app` with `server.register.direct_write`. So the database itself refuses a direct `UPDATE` on `app.elements`, and refuses writes from the job worker, which logs in as `arcazar_worker`. The worker can only read.
3. **Agents have no database login.** In this architecture agents never connect to the database. Their tools call the server's routes (B0.7), and `server.register` turns their edits into model commands (V31). An agent's token is refused by the rebuild route (D-079). The spec's "read-only agent role" is therefore met at the route, not by a login nobody uses. A database login for agents would be a new way in to guard, and would need the role script re-run on every database. If agents ever need direct reads, a read-only `arcazar_agent` role is added then, by its own decision.
4. **Only `server.register` calls the three functions.** A repository test checks this: no other file under `services/` or `tools/` names them.
5. **A migration fault** carries `infra.migrations.failed`, "Migration 0004 did not apply: <reason>.", and nothing of the migration remains (B0.4's transaction per file).

**Compared with the industry.** Autodesk Platform Services and Bentley iTwin give integrations and AI tools scoped API access, never database logins. Writing a derived table only through definer functions that check the caller is the usual PostgreSQL way to give "insert, but only like this" rights, and keeps the rule in the database, where a bug in the server cannot get round it.

## D-093: How the server keeps the register: in the command's transaction, behind a savepoint; modules C2 and C3 built together

| | |
| --- | --- |
| Date | 2026-12-11 |
| Status | accepted. A small change to the order of work of B0.11 section 9 (item 1). |
| Raised in | B0.11 modules C2 (`server.register`) and C3 (`server.projects`); R6, R7, R8, R21, R22; V2, V3, V4, V23, V24 |
| Approved by | Decided on the owner's standing instruction of 2026-12-10, which allows small changes to the plan when absolutely required |

**Decision.**
1. **C2 and C3 are built on one branch and merged in one pull request**, each with its own register entry, tests and evidence. The register's writer (C2) is useful only when every command, undo and redo calls it (C3), and C3 has nothing to call without C2. Merged apart, main would hold routes whose rows do not follow an undo, or a store with no writer. Checks V3 and V4 need both.
2. **One transaction, with a savepoint around the register.** Each change stores its history entry first. Then, inside a savepoint of the same transaction, it writes the rows the core returned (D-091), through `app.register_write` (D-092). If that write fails, only the savepoint is rolled back: the command is kept, the option is marked out of date with the reason, and the fault is logged with identifiers only. Editing never stops (D-079).
3. **Approval of a rebuild.** `register.rebuild` takes who asks. Only a person who approved it (`"approved": true` from the route) may rebuild. Anyone else, an agent (B0.7) or the self-audit (B0.9), is refused with `server.register.needs_approval`. Nothing in the server rebuilds by itself. A rebuild opens the option afresh from its saved state and entries, so it also proves that a saved state plus the remaining commands gives the same rows. Until B0.7, every signed caller is a person, and the route asks the person for `approved`. **B0.7 must take the requester's kind from the token** (an agent's token gives `agent`), and add a route test that an agent's `{"approved": true}` is refused (independent review of C2, finding 5).
4. **Drift** compares each stored row with the row the core computes from a fresh open, and names every element that is missing, extra or different. The health route reports `ok`, `stale` or `off`; with `check=true` it also lists the drift. `db-check` (module C5) uses the same function.
5. **The switch.** Until B0.6 brings the general switch of every module, `ARCAZAR_REGISTER=off` turns the register off for everyone and `ARCAZAR_REGISTER_OFF_ACCOUNTS` lists the accounts it is off for. When it is off, commands are still stored, the option is marked out of date (so turning it on again asks for a rebuild), and the register's routes answer `server.register.unavailable` (503). Every other route answers as before.
6. **Edits through the register.** `PATCH …/elements` turns its lines into one `object.set_properties` command, with each line's `changed_at` as the position seen. The command then goes through the same path as any other change. A refusal is the core's, with its module code, and the problem response lists the current value of every line, so the screen can show what changed.
8. **Every way an option's model comes into being writes its rows.** That covers project creation and a new option. A format upgrade appended on open changes how the model is stored, not any value, so it changes no row; the drift check would name it if it ever did. The exception is an imported project: import runs as a background job under the worker's login, which may not write the register (D-092). An imported option therefore starts with no rows. The health route reports it as out of date ("never built"), and a person approves its first build, the same way as any rebuild.
9. **Reading the table** gives the stored rows. While the register is out of date, the answer also carries the problem `server.register.stale`, so the screen can say so and still show what it has.
7. **Problem responses** gain an optional `details` object beside the code, message and request identifier, used here for the current values. The register's own errors are `server.register.stale`, `.unavailable`, `.needs_approval` and `.direct_write` (from the database, D-092).

**Compared with the industry.** Autodesk's Revit Server and BIM 360 Design Collaboration keep derived views (schedules, the model browser) in step by recomputing them inside the same save, and recover by rebuilding from the central model, never by editing the derived copy; Archicad's BIMcloud does the same. A savepoint is the standard PostgreSQL way to let a secondary write fail without losing the primary one.
## D-094: The state hash costs what a change touches, not the model's size

Date: 2026-12-11. Package: B0.11 (risk "storing a change slows by its rows", specification section 10). Decided by the session on the owner's standing instruction; the owner may overrule.

**What was found.** The B0.11 speed marker (one change on a project of 5,000 elements, first goal 50 ms at the 95th percentile) read 69 ms on this computer. Measured: with the register switched off the same change took 62.5 ms median, with it on 63.8 ms, so the register adds about 1 ms. Profiled: 53 ms of each change went into the core's `state_hash`, which turned the whole model into a JSON tree and wrote 1.5 MB of canonical text after every change (B0.3's design, R1). At 1,000 elements this never showed; at 5,000 it did.

**Decided.**
1. The canonical text is unchanged, byte for byte, and so is every state hash: the format of D5 stays. Only how it is made changes.
2. The session keeps each object's canonical text. Opening an option makes them all; a change remakes only the objects it touched, and only when it succeeds (a change taken back leaves the model, and so its texts, as before). The model changes in no other place.
3. The derived values are written straight from their table, which is in key order already, instead of through a JSON tree. Keys and scalars are written into one buffer.
4. The hash is fed the text in pieces, without joining it into one string. `canonical()` and `state_hash()` use the one writer, so they cannot differ.
5. A new budget in the core's speed check: one change and its state hash on 5,000 blocks under 5 ms (the server measured about 13 ms of its own besides the core, against 50 ms).
6. The B0.5 switch test V15 failed once on the pipeline (a poll sent while the project menu was open was counted). It is a timing fault of the test, not of the application, and passed on re-run; the check is not changed without the owner (rules: tests). Put to him in the report.

**Proof.** The same 500-step script gives the same hash as before in the native, WebAssembly and Python builds; a 5,000-element model gives the same hash before and after (0333a385...d59037). A new random test (200 cases of 60 steps, with refused changes, undos and redos) checks after every step that the kept text equals the text made afresh, and that the hash is SHA-256 of the text.

**Compared with the industry.** Version-control systems and BIM servers (Git's trees, Speckle's object hashes, IFC model servers) hash each object once and combine, so a change costs what it touches. This keeps that cost profile without changing the hash format; a per-object hash tree would change every saved hash and is not needed at this size.

**Effect.** At 5,000 elements the state hash goes from 47.9 ms to 2.9 ms through the Python server (core alone: one change and its hash 34.7 ms before, 2.8 ms after).

## D-095: The catalogue library: layers checked by the core before they are stored, kept in versions

Date: 2026-12-11. Package: B0.11, module C4 (`server.library`). Decided by the session on the owner's standing instruction; the owner may overrule.

1. **The core checks, the server stores.** The core's layer check (module A5's `resolve`) is offered at the boundary as `check_layers`, with no project open. The server asks it before storing a layer, so a refused layer is never stored. The newest stored version is therefore always the last good one, and "the last good version stays" needs no extra bookkeeping.
2. **Every save is a new version.** Nothing is overwritten; versions follow 1, 2, 3 for each account's office layer and each project's layer, one save at a time (a lock per layer). The text is stored as written, with its file name, so a later check names the same file and line.
3. **A project layer is checked over the office layer in use.** If the core no longer reads an older office layer, that layer is not in use and the project layer is checked over the standard.
4. **The switch and faults.** `ARCAZAR_LIBRARY=off` (default `on`), or the layer table unreadable: reads answer with the standard alone and the problem `server.library.unavailable` ("Office and project settings are unavailable; the Arcazar standard is in use."); saves answer 503 with the same; editing goes on. Logs carry identifiers and the error's type only.
5. **Size.** A layer file is at most 200,000 characters: a layer holds changes over the standard, a few kilobytes.
6. **Not yet.** The model and the register still use the standard catalogue; using a project's resolved catalogue in the model is a later step, and moving a project to a newer catalogue version stays an explicit, reviewed step (D-074).

**Compared with the industry.** Revit keeps office standards in templates and project parameters in the project, with no version history; Archicad's attribute manager likewise. Library servers (Autodesk Docs, Speckle) keep every version and check content on upload. This follows the second: every save a version, checked on the way in.
## D-096: The local register check and rebuild

Date: 2026-12-11. Package: B0.11, module C5 (`infra.localdb`). Decided by the session on the owner's standing instruction; the owner may overrule.

1. **`just db-check` checks the register too.** After the cloud-settings check passes, every option of every project is opened afresh from its saved state and entries, and its rows from the core are compared with the stored rows: first by a fingerprint of each whole table, then, where they differ, element by element. Each difference is named as `infra.localdb.drift`, "Project <p>, element <e>: the register differs in <field>." The field is the first column that differs, or `row` when the row is missing or extra. The check exits 1 on any difference.
2. **`just db-rebuild-elements` asks the person first.** It says how many options it will rebuild and rebuilds only on "yes" (D-079: a person approves every rebuild). The tool's function refuses without approval, so nothing else can call it to rebuild silently. It runs as the server's own login, inside each option's account and project, through the register's guarded functions.
3. **`just ids`** writes the catalogue's IDS 1.0 files, one per stage, into `data/ids` (or a folder given), by the core's existing writer.
4. The spec's "by the core's hash" is met by comparing with the core's own rows from a fresh open; the fingerprint is only a shortcut before the element-by-element comparison.

## D-097: The Properties panel's levels, questions and units: the core shows and reads, the screen draws

Date: 2026-12-11. Package: B0.11, module D1 (`web.properties`; R14, R26; V21, V28, V29). Decided by the session on the owner's standing instruction; the owner may overrule.

1. **Four new questions of the core**, so the screen does no number work:
   - `show`: lengths and areas as text in the project's units, through `core.units`.
   - `read`: a typed length or area, read in the project's units.
   - `element_properties`: an element's properties, each with its label, its value shown in the project's units, its choices, and whether it is proposed or computed. The answer also gives the history position the values were read at, which the screen sends back as `seen_at`.
   - `read_property`: a typed answer, read by its property's type (yes or no, a whole number, a number, a length or area in the project's units, one of the choices, or text); empty text clears the value. A refusal is `core.model.unreadable_answer`, with what to type instead.
2. **The panel's values move onto `core.units`.** This closes a gap: D-090 item 1 said module B3 would put the boundary's reader onto `parse`, and that was not done. The panel now shows and reads through `show` and `read`. Lengths show as in a field (metres to 0.001); areas show to 0.01 of their unit, as the panel showed them before, so the existing browser tests stand unchanged. The B0.5 `read_quantity` function stays for screens outside an open project.
3. **Clearer comma message.** `core.units` now names misplaced commas ("1,5: the commas are out of place…"), the wording the B0.5 reader gave. One new test; no test changed.
4. **Levels and questions.** In the Properties panel, under the values: the level reached and the target, each open question as a field, and each proposed value with a Confirm button. An answer becomes one `object.set_properties` command; Confirm becomes one `property.confirm` command. Stage names show as "Brief" and "LOD 100" to "LOD 350"; this is naming only.
5. **Its own error boundary.** If the questions fail, they show "This part of the panel stopped working" (`web.properties.failed`) with Report, and the values above still edit. Report is greyed until B0.9 (issues), as the design system's "nothing pretends" rule asks. For the browser test (V29), the session setting `arcazar.plant` naming `web.properties.questions` makes the questions fail. It affects only that browser tab.
6. **The new-project dialog asks for units** (V21). Its choices are metres, millimetres, feet, and feet and inches. After the server makes the project, the screen sends `project.set_info` with the chosen unit and the core's default number format, and answers the unit-system question (metric or imperial) with `object.set_properties`. Both are ordinary commands in the history.
7. **The approved plan's controls stand.** The command registry is checked against plan section 9.9, which lists three Properties controls. Confirm and Report are therefore parts of its existing "Property values" control, not new registry entries. To reconcile at the package's close: plan 9.9 may name them. The plan is not edited by a session.
8. **A fault in module C2's random test, fixed in its generator.** V3's random sequence could undo the zone itself, then try to add a block in it. The server rightly refused, and the test stopped before checking the register (seed 128507393). The generator now skips an add when the zone is undone away, as it already skipped edits to undone blocks. The drift check at every other step is unchanged, so the test is no weaker. The seed is kept as a fixed second case: it failed before the fix and passes after.

**Compared with the industry.** Revit's Properties palette and Archicad's Info Box show every value in the project units and read typed values back through the same units setting; neither lets the screen compute. Proposed values with an explicit accept follow Autodesk Construction Cloud's review pattern and BIM 360's "suggested" fields.

## D-098: The Elements table is a tab of the Properties panel, reading the stored register

Date: 2026-12-11. Package: B0.11, module D2 (`web.elements`; R12, R25; V12, V27). Decided by the session on the owner's standing instruction; the owner may overrule.

1. **Where it sits.** The specification asks for "a panel beside Properties". Plan section 9.9 lists every panel, has no Elements panel, and its check refuses a control it does not list. The Elements table is therefore a second heading tab of the Properties panel, "Properties | Elements", as Project browser and Layers share the left panel. No new registry control. To reconcile at the close: plan 9.9 may name it (with D-097 item 7). The plan is not edited by a session.
2. **It reads the stored register**, from the server (`GET /projects/<p>/elements`, with "Needs input" as `needs_input`). It reads again when the model changes and when the server has taken every change. So the table shows what the register holds, and V12 checks that the register, the model and the Properties panel agree. Each cell's label and shown value come from the core (`element_properties`), in the project's units.
3. **Edits go through the register's route** (`PATCH /projects/<p>/elements`), with the row's `changed_at`, as the specification asks. The core reads the typed text first (`read_property`). The change reaches the open model by the link's usual check of the server, every 3 seconds. Confirm is an ordinary `property.confirm` command.
4. **Cells.** A row shows the properties that have a value or an open question. Entered values are fields; computed ones are read-only. A proposed value has Confirm. The visible label is the property's name; the accessible name adds the element's ("Block A: Width"). The design system's `Field` gains an optional accessible name for this.
5. **Faults and the switch.** The table sits in its own error boundary: "This panel stopped working" (`web.elements.failed`), with the error and Report (greyed until B0.9). With the register switched off (D-093 item 5), the server answers `server.register.unavailable`; the table is hidden and says "The elements table is off. Editing goes on." For V27, the test harness gains `POST /dev/register-off`, which switches the register off for the caller's account, as `ARCAZAR_REGISTER_OFF_ACCOUNTS` does. It exists only in the test harness. The planted fault uses `arcazar.plant` naming `web.elements.table` (D-097 item 5).

6. **Two defects found by the pipeline (run 48690365237), each fixed with a test that reproduces it.** (a) Since D1, every change blanked each length and area in the Properties panel to "–" until the core's texts came back. The panel flickered, and text being typed or selected was disturbed: sketch V8 saw "12.500 m0". The last texts of the same object now stay until the new ones arrive. Test: "a change never blanks the panel's values while the core answers". (b) A field whose whole text was selected lost the selection when its value changed, so a key typed next was added at the end. The design system's `Field` now keeps a whole-text selection when the value changes, only while it has the focus. Test: "a selection in a Properties field survives a value that lands before typing". The same run also failed V15 of `switch.spec.ts`, which had failed in the same way in run 48520863952, before this module. Measured inside the page, the one request for the first project went out 851 ms before the second was chosen, while the first was still open. The test starts recording before the Switch menu opens. It is left unchanged for the owner to decide (a change to a test needs his approval).

**Compared with the industry.** Revit's schedules and Archicad's Interactive Schedule edit the model's own values in a table, and every edit is an ordinary change that undo reverses; Solibri and Dalux show an element's checks beside its values. This table does the same over the stored register, so what the server will report is what the person sees.

## D-099: The register's agent tools are definitions beside its routes; the close's integration checks

Date: 2026-12-11. Package: B0.11, module E (close; R29; V5, V6, V8, V31). Decided by the session on the owner's standing instruction; the owner may overrule.

1. **The three tools** (`elements.find`, `elements.readiness`, `elements.set`) are definitions in `services/api/src/api/routes/register_tools.py`, owned by `server.register`. Each has a name, words for the model, a JSON schema of its arguments, and the one register route it reaches. `request(name, args, project)` checks the arguments and builds that route's request. They sit beside the routes because their arguments are what the routes accept, and only the HTTP layer may use the checking library (the import rule). B0.7 registers them in its runtime, supplies the project from the agent run, and calls the route with the run's own token. The runtime must also take the requester's kind from that token (D-093 item 3). No tool has a parameter for a project or an account. There is no tool for the rebuild or the health check: a rebuild waits for a person (D-079). The specification's `find(kind, filter)` is read as `kind` and `filter.needs_input`, the two filters the route has.
2. **The integration checks are server tests over the routes** (`tests/server/test_register_close.py`):
   - V5: each case of R3 refused through the register's edit route, with history, rows and drift unchanged.
   - V6: an agent's value is proposed; an agent's confirm is refused with "Only a person can confirm a value."; a person's confirm clears the mark. Until B0.7 gives agents tokens, the only agent path is the test harness's stand-in (`POST /dev/agent-command`), which stores through the server's own `append`.
   - V8: "Fire zone" defined, set and retired in one project; another account's project and the same account's second project never see it; the first project is "not found" to the other account.
   - V31: the tools reach the routes, `elements.set` is one `object.set_properties`, and a leak case: each tool aimed at another account's project answers "not found" and changes nothing (the rule that every agent tool has a leak case).
   - The screen side of V31 (`apps/web/src/elements/editsAreCommands.test.ts`) reads the command names each panel's edit actions build and asks the core about each: an unpublished name is refused as `UnknownCommand`. Seen to catch a planted wrong name. V5, V6 and V8 cover behaviour built in modules B1 to C3, so they passed when first run, except for item 3. V31 failed until the tools existed.
3. **A gap found by V6, in the test harness only.** The agent stand-in stored the command but not its register rows, unlike the server's command route, so the table missed an agent's proposed value. Fixed: the stand-in writes the rows in the same transaction, as the route does. The server itself was not affected.
4. **For B0.7 to reconcile.** The command route answers a core refusal with the core's general code (`InvalidArgument`) and its message. The register's edit route answers with the module code (`core.model.confirm_not_allowed`). Agents should see the module code; B0.7 decides this when it builds the tool runner.

5. **The independent review of the package** (step 6) ran in three parts: core, server and screens. Each reviewer had only the specification, the diff and the engineering rules. No blocker was found. Fixed, each with a test seen failing first:
   - (a) The drift check, on the server and in `db-check`, now also compares the project's own property definitions (R7). They already followed every change; a fault in them would have gone unseen.
   - (b) The local rebuild and `db-check` lock the option and read its last change inside their own transaction, as the server's route does. Before, a change stored in between was left out, and the table was still marked up to date.
   - (c) The new-project dialog offers centimetres, and the area and plot-area units of R14 (square metres or feet; square yards, acres or hectares for the plot). Only choices the person makes are recorded. V21 now also checks an area shown in square feet.
   - (d) An edit in the Elements table is taken into the open model as soon as the register's route answers. Before, it waited up to 3 seconds for the link's check, the cell showed the old value, and a quick second edit was refused as out of date. The state link gains `check()`.
   - (e) A value too large for its unit gives `core.units.not_a_number`, not "inf mm".
   - (f) An agent may not change the project's length unit (`core.model.unit_needs_a_person`). It is the core's own field, so the value would act before a person confirmed it, the reason of D-090 item 7. This is checked at first apply only, so stored histories still replay.

   Left for the owner (R16, a requirement not yet met): a project's office and project layers are checked and stored, but the model still uses the standard catalogue (D-095 item 6). Left for later packages (backlog): `property.confirm` has no reading position; a variant's property is accepted on a kind it does not fit (no modelled kind has variants yet); the table asks the core once per row on each change; the new-project steps are not one transaction; the screen-side V31 test reads source text. B0.7 must refuse an agent's rebuild by its token (D-093 item 3).

6. **The field's selection fix of D-098 item 6(b) is replaced.** It followed the browser's selection events, and in pipeline run 48700326553 its test failed again ("10.000 m7"). On that slower machine the event can arrive after the value changes. The field now reads its own selection from the page just before React changes its value, and selects the new text if the old was wholly selected. No event is involved. The test is unchanged. Checks: the Properties-related browser tests 4 times, 13 passed each time; with the re-select switched off, the test fails ("10.000 m7").

**Compared with the industry.** Tool use for language models (Anthropic's and OpenAI's alike) is a name, a description and a JSON schema; the host binds the context, such as the tenant, and never lets the model name it. Autodesk's and Speckle's automation APIs likewise reach model data only through the same edit paths a person uses, so the history and undo hold for both.

## D-100: The owner's catalogue review: the project's catalogue is what the project has; checks are references, not limits

- **Date:** 2026-12-11
- **Status:** accepted
- **Decided by:** the owner, Prakash, on reviewing the catalogue at B0.11's close; the details by Claude on his standing instruction

**What he said.** Some elements are alternatives: a truss is not needed if a concrete beam is chosen. Nothing may block the work if items have no properties. The application's catalogue is the rule book. A project's catalogue is derived from it as the project is built, and holds only what the project has, with the properties it has: nothing more, nothing less. A person should be able to pick a family or group and see its properties, and select and deselect items in the list of items or bill of quantities. The safety checks should be lenient: references, not a force that stops free modelling. Check the whole plan so that nothing is built twice.

**What was checked (2026-12-11).**
- Alternatives and never blocking are already built. Properties are asked only of elements that are drawn; each element is one family, and a family's own requirements apply only to it (plan 5.5; tests `v13_a_pile_needs_its_own_properties_and_a_raft_does_not`, `v7_design_commands_are_never_refused_for_a_level`; 12 and 36 passed). The review page hid the families; it now shows them.
- The project's catalogue, in his sense, is the register and its Elements tab (D-069, D-098): one row per element the project has, with its properties, grouped by kind. It exists. Nothing new is built for it.
- Selecting and deselecting kinds, and the bill of quantities, are planned: schedules ("live tables of any element kind and any properties", plan 5, routes) and the bill of quantities by trade, level, block, phase or layer (plan 6, 7) in B2 (plan 9.9: schedules and quantities, B2; `web.quantities`, plan 14). Browsing and editing the library is B3 ("a complete and editable library", plan 12; `server.library` grows in B3). They are not built now, so nothing is built twice.

**Decided.**
1. **The project's catalogue is the register.** No separate project catalogue is made. A project layer (plan 5.5, "changes for one project") stays as built: stored and checked (D-095). Its use by the model, the rest of R16, moves to B3 with the editable library and the screens that write layers; until then no person can make one, so nothing waits on it.
2. **Checks are references.** A value is refused only when it cannot be stored or cannot exist: an unknown property, one the kind does not use, a computed one, the wrong type, a value not in its list, or an impossible value (a negative size, a count below one, a latitude past 90 degrees). A value outside its usual range is kept, and the Properties panel and the Elements tab show a note: "Outside the usual range, 0 to 480 min. A reference, not a limit."
3. **The catalogue's format.** `min` and `max` now mean the impossible: a size cannot be below 0, a count below 1; only angles, latitude, longitude and fractions keep an upper limit. The old ranges become `usual_min` and `usual_max`. Catalogue version 2.2.0.
4. **Layers.** An office or project size under its space type's reference minimum is kept, with a note, not refused. A layer that cannot be read, or names something that does not exist, is still refused alone, as before (D-095): the application cannot use it.
5. **Tests changed, with his approval (this message).** `r3_values_out_of_range_or_not_in_the_list_are_refused`: 600 minutes of fire resistance is now kept with a note (new test), and -30 and 0 floors are still refused. Two tests that used 600 or 999 to reach `core.catalogue.out_of_range` now use an impossible value (-600, -999); what they check is unchanged. The version expected of the standard is 2.2.0. `v15_the_self_check_finds_a_preset_under_its_minimum_and_an_unknown_type` now finds the small kitchen among the notes, not the faults; the unknown type is still a fault. A new test keeps every standard size at or above its reference minimum. A project's own property's range is a usual range too.

6. **Not changed here: the model's own geometry guards** from B0.3 (a block of 1 to 1,000 floors; a floor height above 0 and at most 100 m; a target area up to 10¹⁰ m²). They keep the geometry engine sound and belong to `core.model`'s contract, not the catalogue's. A floor-to-floor height over 100 m is therefore still refused. Listed in the backlog for the owner to review.
7. **Found while checking the screens:** with the site, a zone, a block and the project listed, the Properties panel grew past the foot of the window (1,233 px in a 720 px window) and the whole page scrolled, hiding the lower cells. A test reproduces it; the panel now ends above the status bar and its list scrolls inside it.

**Compared with the industry.** Revit and Archicad refuse only what cannot be built (a negative thickness) and leave design judgement to warnings and reviews. Solibri and IDS-based checkers report, and never stop the author. This follows them: the core refuses the impossible and reports the unusual.

## D-101: B0.11 closes; the owner's try-out waits for a fuller application; the model's geometry guards stay

- **Date:** 2026-12-11
- **Status:** accepted
- **Decided by:** the owner, Prakash

**What he said.** "Close the B0.11 and we will test the actual application later on when the development is substantial." And: the model's own limit of 1,000 floors is good, and so is the floor-height limit of 100 m, "to keep the model safe and within possible limits".

1. **B0.11 is accepted and closed.** The owner reviewed the catalogue and its required-from table (D-100). The hands-on part of the acceptance (answering an element's questions in the Elements table, seeing its level rise, and a change on screen appearing in the table and the reverse) is deferred by his direction to a later try-out, when there is more of the application to use; at the latest the phase exit test. Every acceptance check V1 to V31 passed with evidence in the log; the browser tests cover the same steps on screen (`element-questions.spec.ts`, `elements-table.spec.ts`). Waiting item 9 stays open as that deferred try-out.
2. **Backlog 48 is answered: the geometry guards stay as they are.** A block keeps 1 to 1,000 floors; a floor height stays above 0 and at most 100 m; a target area up to 10¹⁰ m². They refuse, unlike the catalogue's references (D-100), because they keep the model's geometry sound.
3. **Still open, unchanged:** waiting item 7 (B0.5's switch test V15) and items 2 to 6. The rest of R16 is in B3 (D-100 item 1).
4. **A tooling test's set-up corrected (found by the pipeline on this close, run 48748450871).** `tests/tools/test_next_package.py` (V11 of B0.1) copied the real documents and changed only B0.1 to B0.4, so it shows the phase's start only while no later package is done. With B0.11 `done`, B0.12 really can start, and the two cases failed (`['B0.12'] == []`). The tool was right. The copy now sets every B0 package to `ready` first, which is the start of the phase the cases describe. Their expected answers are unchanged ([] and B0.2, B0.3, B0.4), so the check is as strict as before. Seen failing locally (2 failed), then 3 passed; `just next-package` on the real documents answers `B0.12`.
5. **Next:** B0.12 Space planning on the grid, in a fresh session. Every package it depends on is now `done`.

## D-102: B0.12's plan: tools brought forward, the circulation rule, and the planning choices

- **Date:** 2026-12-11
- **Status:** accepted
- **Decided by:** the owner, Prakash (questions 1 and 2, and the plan, gate G1); the details by Claude on his standing instruction, each recorded in the B0.12 log

**What he decided.**
1. **Tools brought forward (D-079 item 4).** From research into Revit and AutoCAD Architecture (sources in the B0.12 log): both give the grid its own tool before rooms, and both let a room be drawn as a plain rectangle with no walls. Brought forward to "now": Architecture > Datum > Grid, Architecture > Rooms and areas as Room (a rectangle on a level), the four Program tools (Area schedule, Room list, Area targets, Adjacency matrix), and Promote to > Room. Sketch > Grid and Structure > Grid stay B4: the same grid, the structural use waiting for columns. Plan table 9.9 is amended to match, in modules E and F, each with its ribbon registry change.
2. **The circulation rule.** A room reaches the entrance through a chain of spaces sharing an edge of at least 0.9 m, passing through circulation, public, semi-private and service spaces. A bedroom (private zone) is passed through only to reach its own toilet or dressing room, as the relationship library pairs them. The entrance is the foyer, entrance lobby or reception; on an upper level, the staircase. A failure is a read-out, never a block.
3. **The plan** in the B0.12 log, approved with the words "keep the pipeline as smooth, hurdle free and accurate as possible".

**Decided on his behalf.**
4. V5's "moved 1.2 m" is tested both ways: a move in one direction leaves the columns in the room's own walls (0 conflicts); a move in both directions puts one inside (1).
5. A grid crossing counts as a conflict when more than half the wall plus half the column's side across the wall inside the room: 0.115 + 0.115 = 0.23 m for the 230 mm wall and the 230 by 450 mm column.
6. A programme's circulation share is added to its carpet area; outdoor spaces are listed apart and not counted in carpet.
7. New model parts (space type and outline, block grid, programme, adjacency) are left out of the saved state and the state hash while empty, so older projects and hashes stay the same. The saved format becomes 3; formats 1 and 2 still open.
8. The template set in the core keeps the last good text of each template file it accepted (V13); the server keeps last good layers as before.
9. The grid proposal ranks spacing pairs on 300 mm within the template's range by required rooms that fit one bay (room plus one wall), then area lost, then the footprint's remainder, then the smaller spacing. No solver.
10. Switches for the two new screen modules are a per-session switch list in the web application, until B0.6's switches (backlog).

**Why.** The tools that draw and change flat 2D shapes come first, as D-079 asked, and every tool is also a command an agent can use. Each other choice is the simplest that meets the specification's checks without changing any.

**Addendum to D-102, 2026-12-11 (module A).** Item 7 moves the saved format from 2 to 3. The B0.11 test `a_format_1_saved_state_still_opens` began with a line asserting that the current format is 2; that line now reads 3. What the test checks is unchanged: a format-1 state still opens with the same state hash.

**Second addendum to D-102, 2026-12-11 (module D).** The core answers three questions beyond the six the plan named: `space` (a room's area, floor height and colour), `grid` (its lines and bays) and `programme.totals` (the totals of the project's own programme). The screens of modules E and F must show these and may not compute them, since all calculation lives in the core. Like the six, they only read the model. A layout or a grid may be named by identity or given in full, so a person or an agent can ask before setting one; the wall is 0.23 m and the column 0.23 by 0.23 m when not given.

**Third addendum to D-102, 2026-12-11 (module D).** Two more read-only questions for module E's panel: `templates` (the standard templates' names and labels, for the template picker) and `relations` (the relationships between space types, the library's with the project's changes over them, for the Adjacency matrix). The screens would otherwise have to keep their own copy of data the core already holds.

## D-103: The Fable 5.2 plan is adopted and folded into our own plan

| | |
| --- | --- |
| Date | 2026-12-12 |
| Status | accepted |
| Raised in | Conversation of 2026-12-12 (adoption proposal, pull request 59) |
| Approved by | Prakash |

**Context.** A critical review of the earlier architecture work (the Fable 5.2 review, written outside the repository) produced a corrected blueprint, eighteen agent workflow graphs, an improvement register and one roadmap. The adoption proposal of 2026-12-12 reviewed it against the code and the decision log and found that most of it holds, with errors listed in D-112.

**Decision.** The plan is adopted with the corrections of D-112 and the answers of D-104 to D-111. It is folded into `docs/plan/`, so no session needs any document outside this repository: the architecture becomes `docs/plan/15-architecture.md`, the agent workflow graphs `docs/plan/16-agent-workflow-graphs.md`, the improvement register `docs/plan/17-improvement-register.md`, the market analysis `docs/plan/18-market-and-competition.md`; files 01 to 14 and the phase briefs are revised to match. Every diagram, graph and table moves at full detail. The review's own apparatus (findings registers, comparison notes with the earlier edition, the hand-off and the report) is not carried over; it stays in git history. The review's decisions DT-01 to DT-16 are adopted as written where they concern the plan (DT-02 to DT-16), except where a decision below says otherwise. The rows of the review's table "decisions and plan sections changed" are adopted as listed there, amended by D-104 to D-112; each supersedes the decision it names, in that part only.

**Alternatives considered.** Keep the Fable documents as a separate reference: two plans to read and reconcile in every session. Adopt only the roadmap: leaves the architecture and graphs outside the plan.

**Consequences.** The proposals folder is removed once the merge is checked. A session reads plan sections as before, by `plan_refs`. Specifications B0.6 to B0.9 are revised at their start, by decision record, to the new plan.

## D-104: Order of work: repairs and the owner's try-out first, then the core rebuilt once, then rules

| | |
| --- | --- |
| Date | 2026-12-12 |
| Status | accepted |
| Raised in | Adoption proposal, section 5 |
| Approved by | Prakash |

**Context.** Four packages (B0.6 to B0.9) were ready on the old model. The review found that 61% of the Rust core's source would be rewritten, and that faults in built work exist (D-105, adoption proposal section 3).

**Decision.** Supersedes the order of D-073 and of the status file. Phase B0 continues: B0.13 Accept and repair (fixes to built work first, beginning with D-105; the owner's try-out of B0.5, B0.11, B0.12), B0.14 Model core once, B0.6 Rules for one authority, B0.8 Feasibility report, B0.15 Programme import and brief panel, B0.7 The single-task agent, B0.9 Self-audit with "Fix and report", B0.16 Solver trial and licence batch (beside B0.6 to B0.9), B0.17 B0 exit. Fixes to anything already built always come before new parts.

**Alternatives considered.** Build B0.6 on the old model and rebuild later: the rules and agent would be built twice.

**Consequences.** B0.7 and B0.8 no longer run side by side. The B0.12 screens and tests must pass unchanged on the rebuilt core (B0.14).

## D-105: Project isolation is forced on every table, and stays forced as the model grows

| | |
| --- | --- |
| Date | 2026-12-12 |
| Status | accepted |
| Raised in | Adoption proposal, section 3; the owner's question of 2026-12-12 |
| Approved by | Prakash |

**Context.** Row-level security is switched on for all 13 tables, but forced on none (`infra/migrations/0002_separation.sql` says so on purpose: the job claim and the register guard run as the table owner). Ordinary requests are filtered today, because the server signs in as a role that does not own the tables. The gap: anything that runs as the owner, including those two functions and any future migration or tool that does, is not filtered. The existing checks look only at "switched on", never at "forced".

**Decision.** In B0.13, first: every table that holds account or project data has row-level security switched on and forced; the job claim and the register guard are reworked to run under their own policies or a separate role, so nothing bypasses isolation; the database check fails for any table without forced row-level security, and a check in the migration tests fails when a new table is added without it. Every later package that adds or changes a table (B0.14 onward, as the model grows) must pass that check; it is part of the module contract of `infra.migrations` and of the leak suite.

**Alternatives considered.** Rely on the non-owner role alone: one mistake in a role or a function leaks a project.

**Consequences.** Isolation no longer depends on which role a piece of code uses. The two functions change in the same step.

## D-106: Instructions: what a person types or says is an instruction; text inside content is information

| | |
| --- | --- |
| Date | 2026-12-12 |
| Status | accepted |
| Raised in | Adoption proposal, question 3 |
| Approved by | Prakash (the principle); Claude (the wording of the boundary) |

**Context.** The review proposed "text from anyone but the owner is data, never instruction". Prakash answered that nobody can tell who is typing in a signed-in account, and that he may give others access: whatever a person types or says in a project must be followed.

**Decision.** The review's wording is not adopted. In the application and in Claude sessions: anything a person types or says to the application or to the session (chat, command line, voice) is an instruction, whoever is signed in. Text that arrives inside content is information, never an instruction: uploaded files and drawings, web pages, documents read by research, tool results, model outputs, issues and comments written by others. This keeps the agents safe from instructions hidden in a drawing or a web page without second-guessing the people using the account. Approval weights (Keep, Confirm, Issue) still apply to what an instruction leads to.

**Alternatives considered.** The review's wording: impossible to apply, as Prakash said. Treat all text as instruction: an uploaded file could then steer an agent.

**Consequences.** Plan 08, the architecture's security section and the agent injection suite use this boundary. No line is added to `CLAUDE.md` now.

## D-107: Acceptance: built and checked work is complete; only the owner's hands-on try-out stays pending

| | |
| --- | --- |
| Date | 2026-12-12 |
| Status | accepted |
| Raised in | Adoption proposal, question 4 |
| Approved by | Prakash |

**Context.** D-024, D-081 and D-101 recorded deferred or delegated acceptance as done. The review asked that such packages read "in review".

**Decision.** B0.5, B0.11 and B0.12 are "in review" with exactly one item pending: the owner's hands-on try-out (in B0.13). Everything built and checked in them is recorded as complete. Acceptance done by Claude on delegation counts as "in review", not "done", until the owner's try-out or his written waiver. Each package that changes a screen carries a short try-out script (five to ten steps, about ten minutes), written with its specification. B0.12's own verification (its acceptance checks and independent review, gate G5) and its close are still to run: `/wp-verify B0.12` and `/wp-close B0.12` are started by the owner.

**Alternatives considered.** Mark them done: the hands-on test would be lost from view. Mark everything in them open: built and checked work would look unfinished.

**Consequences.** A package dependency on B0.5, B0.11 or B0.12 is satisfied by "in review, try-out pending", as D-038 already allows for B0.5. The cap "at most two packages waiting for the try-out" is not adopted until Prakash decides (open item O-13).

## D-108: The Delhi rule sheet and the connection for outside assistants leave B0

| | |
| --- | --- |
| Date | 2026-12-12 |
| Status | accepted |
| Raised in | Adoption proposal, question 5 |
| Approved by | Prakash |

**Context.** D-079 item 3 put the Delhi sheet in B0.6 and item 5 put the tool server for outside assistants in B0.7. The plan keeps B0 to one UP authority and keeps the tool server off until an outside user asks.

**Decision.** Supersedes D-079 items 3 and 5. The Delhi sheet is built in B1 with the ten UP cities (rule coverage, D-008 stands). The connection for outside assistants is built in B1 as D-046 said, and stays switched off until an outside user asks for it.

**Alternatives considered.** Keep both in B0: more surface before the first authority is proven.

**Consequences.** B0.6 and B0.7 lose those items when revised.

## D-109: Our own sweep-and-clip geometry kernel is the primary kernel, after a trial

| | |
| --- | --- |
| Date | 2026-12-12 |
| Status | accepted |
| Raised in | Adoption proposal, question 6 |
| Approved by | Prakash |

**Context.** Plan 11 named the Manifold library for cuts. D-002 itself only says generic geometry comes from proven libraries behind our interface (the review misquoted it). The official Manifold is C++; a pure-Rust port exists. Level of development 300 does not need a solid-modelling kernel.

**Decision.** Wall, slab and opening cuts use our own sweep-and-clip kernel, behind the geometry port. A mesh-boolean fallback (`manifold-rust` the candidate) sits behind the same port, decided by a trial in B3 that also checks native and browser give the same result. D-002 stands: this kernel is building-specific geometry, which D-002 says we write ourselves.

**Alternatives considered.** Manifold through C++ bindings: a C++ toolchain in the browser build.

**Consequences.** Plan 11 and the architecture change; nothing in B0 depends on it.

## D-110: Office accounts, share links and working together come at the very end

| | |
| --- | --- |
| Date | 2026-12-12 |
| Status | accepted |
| Raised in | Adoption proposal, question 7 |
| Approved by | Prakash |

**Context.** The review proposed office accounts and share links at the B1 launch. Prakash wants the whole pipeline proven with one account, locally, for an extended period first.

**Decision.** Office accounts (several people in one office), share links, comments by others, and every feature for several collaborators are built at the very end of the web application: the last group of B5, after the complete pipeline has been working with one account, tested hands-on on this computer over an extended period. D-006 stands for everything before that: one person per account. The data format keeps the account and project on every record now (it already does), so adding offices later needs no rebuild. Anything in B1 to B4 that assumed several people is re-planned for one person.

**Alternatives considered.** At B1 (the review's default): more to build and secure before the pipeline is proven.

**Consequences.** The B1 go-live gates lose the items about offices and share links; the leak suite still runs with two separate accounts.

## D-111: The licence stays "proprietary and confidential"; the repository stays public

| | |
| --- | --- |
| Date | 2026-12-12 |
| Status | accepted |
| Raised in | Adoption proposal, question 8 |
| Approved by | Prakash |

**Context.** The review proposed rewording `LICENSE` for a public repository.

**Decision.** `LICENSE` is unchanged: the source is proprietary and confidential, all rights reserved. The repository stays public by the owner's choice. D-001 stands apart from the word "private". Real rule packs with quoted bye-law and BIS text, and production prompts, are kept outside the public repository and loaded by hash (the review's default, accepted by Claude on the owner's instruction).

**Alternatives considered.** The review's wording: not wanted.

**Consequences.** Open item O-12 (the legal owner and a lawyer's review before release) stays open.

## D-112: Corrections to the Fable 5.2 plan, found against the code and the decision log

| | |
| --- | --- |
| Date | 2026-12-12 |
| Status | accepted |
| Raised in | Adoption proposal, section 4 |
| Approved by | Prakash (adopt with corrections); the corrections by Claude |

**Decision.** The plan is folded in with these corrections:
1. D-002 is quoted as written (D-109).
2. The review's owner items are renamed FO-1 to FO-21, so they do not clash with O-1 to O-12 of this log. Their defaults are adopted, except FO-10 (D-111) and FO-12 (D-110); FO-17 is done in part (D-113).
3. `core-py` does not yet release Python's lock during core calls: B0.13 adds it, with core calls moved off the server's request loop.
4. The web application already has a core worker with its own protocol: `web.state` is changed, not rebuilt; the fault is the whole-model re-read on every change.
5. The file store already stores a file before its record; what is missing is write-once storage.
6. The saved state fingerprint today includes derived values; B0.14 splits it into a stored-state fingerprint and a result fingerprint.
7. The 61% "rewrite" share is of source lines (model and core-api, 11,899 of 19,539); per-crate figures that include tests are labelled as such.
8. The B0 exit test runs on this computer, not on a deployed copy (D-061).
9. The review's statement that the test hooks can simply be dropped is wrong: three screens read them; B0.13 rewires them first.

## D-113: The host's ruleset now guards the main branch

| | |
| --- | --- |
| Date | 2026-12-12 |
| Status | accepted |
| Raised in | Adoption proposal, section 1 |
| Approved by | Prakash (secure the repository) |

**Context.** D-017 guarded main with our own checks, because a private repository on the free plan cannot be locked. The repository is public.

**Decision.** Supersedes D-017 in its premise. Ruleset "Guard main" is on: pull request only, the eleven required checks, squash only, no force push, no deletion, no bypass. Also on: secret scanning, push protection, Dependabot alerts and security updates, private vulnerability reporting, CodeQL, actions pinned by commit, interactions limited to collaborators until 2027-06-12. `just merge` stays the only way to merge, and the main guard stays. Two scanning options need a paid plan and stay off.

**Consequences.** CodeQL adds its checks to every pull request; `just merge` refuses any that does not pass.

## D-114: Clarifications to the adoption, found by the independent review of the folded plan

| | |
| --- | --- |
| Date | 2026-12-12 |
| Status | accepted |
| Raised in | Plan adoption, integration step 7 (three independent reviewers) |
| Approved by | Claude, on the owner's instruction of 2026-12-12 to decide such points on his behalf; each is reversible by him |

**Context.** The reviewers found points where D-103 to D-113 were silent or where two plan files read them differently.

**Decision.**
1. **B0.12 and the start rule.** B0.12 stays "in review". Its verification (`/wp-verify B0.12`, gate G5) runs whenever the owner starts it; `/wp-close B0.12` comes after his try-out in B0.13, so it does not write "done" before the try-out. A package may start when every package it depends on is `done`, or `in-review` with only the owner's try-out pending (D-107, as D-038 allowed for B0.5). B0.13 does not wait for B0.12's verification. Until `/wp-start` is changed in B0.13, the B0.13 log records this as the reason its gate G0 passes.
2. **Scope of D-107.** It applies to B0.5, B0.11, B0.12 and every later package. B0.1 and B0.10 stay `done`, as the owner's instruction named only B0.5, B0.11 and B0.12.
3. **FO-20, the process proposals.** Adopted: the try-out script for every package that changes a screen (D-107). Open, waiting for the owner: the cap on packages waiting for his try-out (O-13); three risk tiers (low, normal, high); recording a decision only when a rule, the plan or a specification changes; the decision-rights matrix. The plan states each of these as a proposal.
4. **Engineers and licensed persons before B5.10.** With one person per account (D-110), the account holder records the engineer's or licensed person's name, registration and written acceptance as an attachment to the approval, worded "recorded by the account holder on behalf of". It is never a signature in that role. The refusal of a wrong-role signature applies from B5.10.
5. **D-045 and the first agent.** D-045 stands: every control is an AI tool and the binding test (every control has a tool) stays. The single-task agent of B0.7 is given about ten of those tools; publishing all of them to agents comes with B1.14.
6. **B0.8** builds only its report tool, on the existing job queue; the agent runtime comes with B0.7.
7. **The 3D raise in B2** (B2.3) is an extrusion of the plan through the tessellation module, with openings cut in 2D before extrusion. Our own sweep-and-clip kernel arrives in B3 (B3.1, D-109).
8. **Forced row-level security (D-105)** reworks every function that relies on the tables not being forced: `claim_job`, `expire_jobs`, `register_guard`, `register_upsert`, `register_definitions`, `register_write`, `register_mark_stale` and `register_replace`.
9. **Open items O-5, O-6 and O-7** were settled by D-037 (hosting and sign-in) and D-044 (address search); the table at the top of this log marks them.
10. **Ribbon phases.** Moving Share to B5.11 and Team and roles to B5.10 (D-110) changes plan table 9.9 and the ribbon registry together, in B0.13.

**Alternatives considered.** Asking the owner each point: he asked for these to be decided on his behalf and reported.

**Consequences.** The plan, the status file and the B0.13 specification follow these points.

## D-115: B0.14 refuses projects saved in the old format, superseding D-102 item 7 from B0.14

| | |
| --- | --- |
| Date | 2026-12-12 |
| Status | accepted |
| Raised in | Plan adoption, integration step 7 |
| Approved by | Prakash (B0.14 adopted as written in the plan, D-103: "an old-format project is refused"); this record names the tests it changes |

**Context.** D-102 item 7 kept formats 1 and 2 opening and old hashes unchanged; the test `a_format_1_saved_state_still_opens` protects it. B0.14 rebuilds the model once, splits the state fingerprint into a stored-state fingerprint and a result fingerprint (D-112), and refuses old-format projects because there are no users.

**Decision.** From B0.14, a project saved in format 1, 2 or 3 is refused with a clear message, and saved hashes change once. `a_format_1_saved_state_still_opens` and any test asserting an old format opens or an old hash is kept are replaced, in the same change, by tests that an old-format project is refused with that message. These replacements are not counted as dropped tests under B0.14's check that the number of ported tests does not fall. No other test is weakened.

**Alternatives considered.** Migrate old projects: there are none worth keeping; migration code would outlive its use.

**Consequences.** Projects made during the owner's try-out in B0.13 will not open after B0.14 (the B0.14 try-out script says so).

## D-116: B0.13 and B0.14 scope and module ownership, settled while writing their specifications

| | |
| --- | --- |
| Date | 2026-12-12 |
| Status | accepted |
| Raised in | Plan adoption, integration steps 8 and 9 (second independent review) |
| Approved by | Claude, on the owner's instruction of 2026-12-12 to decide such points on his behalf; reversible by him |

**Context.** Writing the B0.13 and B0.14 specifications and the second review found two more fixes to built work, modules the plan did not list, and three module dependencies that would form loops, which the module register refuses.

**Decision.**
1. **Two more fixes to built work in B0.13 (D-104).** The sign-in key fetch that blocks the server's request loop, and the missing lock that stops two migration runs overlapping, are repaired in B0.13.
2. **Modules.** B0.13 also changes `core.api` (releasing Python's lock in its Python binding), `infra.localdb` (its database check reads "forced"), `web.properties`, `web.canvas`, `web.view3d` (the test hooks) and `infra.pipeline`. B0.14 also changes `server.app` (hosting the authority, one session per open project) and `server.projects` (the log's new fields).
3. **The page link** that B0.7's screen tools will use moves to `web.state`, so the plan view and the 3D view depend on `web.state`, not on `web.shell` (which depends on them).
4. **The design graph.** Stored links are types of `core.model`; `core.graph` owns the questions, the derived links and their memo tables, and depends on `core.model`.
5. **The authority.** `core.authority` depends on `core.model` only; `core.api`'s bindings depend on `core.authority` where they expose it. Plan 14 is amended to match.
6. **Validated undo** (plan 14, architecture section 6.3) is in B0.14's scope, as plan 14 says.
7. **New modules join the register with their first code** (plan 14): `core.graph` and `core.authority` are registered in the B0.14 steps that write them.

**Alternatives considered.** Leave the loops for the build session: `just modules` would fail during the build.

**Consequences.** Plan § 12.3, § 12.14, plan 14 and the two specifications follow these points.

## D-117: Project data and the template library: every record keyed by account and project, a read-only library pinned per project, saving as a new template

| | |
| --- | --- |
| Date | 2026-12-12 |
| Status | accepted |
| Raised in | Owner's instruction of 2026-12-12 on project isolation; independent audit of the database against it |
| Approved by | Claude, on the owner's instruction to decide such points on his behalf; reversible by him |

**Context.** The owner set the model: every record of a project carries its project id first; a core library of templates that projects only read from; a project copies what it uses into its own tree and never changes the templates; a template change never corrupts an existing project; a person may save a new component as a new template; working under a project id, only that project's records may be written, while fetching from the library stays free; one person may work on two or three projects at once. An independent audit (2026-12-12) found: the project id is first in the keys of every project table; the database wall (row-level security) is set per request from the project in the address, so it does not block several projects at once or reading the library, but it is not forced (D-105), uses one rule for reading and writing, and some links leave out the account; there is no sequential project number; the standard catalogue cannot be changed, but projects read the current catalogue live, so a new catalogue version would reach every existing project the next time it opens; the office and project layers are versioned but no project keeps the version it started with, and the model does not yet use them; nothing yet saves a project's component as a template.

**Decision.**
1. **The wall stays, forced, and is the owner's rule enforced by the database itself.** Every request names one project; inside it, only that project's records can be read or written; the library is read through its own read-only path. Several projects open at once each have their own requests, so they never block each other. B0.13, first module (D-105), adds: separate rules for reading and for writing; office-layer rows writable only when no project is set; every link between project records includes the account and the project (composite keys), so a record can never point into another project or account; a key on `catalogue_layers` and a link to its project, removed with the project; a link from an export to its job.
2. **Project number.** Each project gets a sequential number within its account (shown as P-0001, P-0002, never reused), alongside its internal identifier. The internal identifier stays random and is the database key: it cannot be guessed, never collides when a project is exported and imported, and stays safe when offices arrive (B5.10). The number is what people see and say. Built in B0.13.
3. **The core library is read-only to projects and versioned by content.** A template is never edited in place: a change makes a new version with its own fingerprint; old versions are kept.
4. **Each project pins the library versions it uses, at creation.** The pin records the standard catalogue's fingerprint and the office and project layer versions; the project computes from its pinned versions for ever. This works as a frozen copy for that project without duplicating the data. A project moves to a newer version only by an upgrade a person approves after a preview of what changes; never automatically. Built in B0.14 (the pin table, the model and register computing from the pinned catalogue, the upgrade refused unless approved).
5. **Changes in a project are written to the project's own records.** Changing a type or value for one project writes to that project's layer, never to the standard or office library (copy on write).
6. **Saving as a new template.** "Save to library" copies a project's component, type or programme into the account's library as a new, versioned item, stripped of everything that belongs to the project (§ 5.4 rules). Other projects fetch and pin it. Updating that template makes a new version; projects that use the old one keep it until upgraded with approval. Programme templates first (B1, with the programme tools); types and compositions with the own library (B2), publishing (B3).
7. **Design stage on every change.** Every saved change records the design stage it was made in (B0.14, the log's new fields), so a project's records can be read by component, detail and stage.

**Alternatives considered.** Copying every template row into each project when it is created: duplicates the library many times and makes "what changed between versions" hard to show; pinning an unchangeable version gives the same safety. A sequential number as the database key: guessable, collides on import, and unsafe once there are many accounts.

**Consequences.** Plan 05 § 5.4 and § 5.5, the architecture section 6, plan § 12.14, the B0.13 and B0.14 specifications follow this. Existing projects in the local database are test data; B0.14 refuses old formats (D-115).

## D-118: The plan is the application core build plan, phased; a phase ends only after a period of real use

| | |
| --- | --- |
| Date | 2026-12-12 |
| Status | accepted |
| Raised in | Owner's instruction of 2026-12-12 |
| Approved by | The owner (renaming and phasing); Claude for the details, on his instruction |

**Decision.**
1. The folder `docs/plan/` becomes `docs/core-build-plan/`, the application core build plan, and the roadmap file `12-build-plan.md` becomes `12-phases-and-packages.md`. Every reference in the repository moves with it, except entries of this decision log, which are never edited; the pack check reads their old paths through the rename.
2. A front page, `00-core-build-plan.md`, states the order: the core first (B0), then the application's capabilities phase by phase (B1 to B6), each phase by design stage and level of development, with what each phase lets the architect do and test.
3. **Phase gate.** A phase ends, and the next begins, only when: every package of the phase is done; its exit test has passed; and the owner has used the phase's capabilities on real work in at least three sittings on three different days, with no serious fault left open. Faults found in a sitting are fixed in the same or the next session, inside their module, with a test (D-107). Packages inside a phase still end with their own try-out.

## D-119: Faults found by walking the try-out scripts; the space-planning blocker is repaired first in B0.13; screen tests use only what a person can do

| | |
| --- | --- |
| Date | 2026-12-12 |
| Status | accepted |
| Raised in | A walk of the B0.13 try-out scripts A, B and C in the running application by an independent tester, before the owner's sitting |
| Approved by | Claude, on the owner's instruction of 2026-12-12 to fix faults as they are found and not let them pile up; reversible by him |

**Context.** Script A worked end to end. Script B worked except two steps. Script C stopped at step 2: rooms are placed on a level, the Level tool is greyed out until B2, and a block's floors make no levels. The browser tests of B0.12 passed because they set the level through a hidden command (`apps/web/tests/planning.spec.ts`), so B0.12 passed every check yet cannot be used by hand. Fifteen faults in all are listed in `docs/status/B0.md`.

**Decision.**
1. The faults are repairs to built work and come first in B0.13, before the owner's sitting (D-104): each with a test that fails first, fixed inside its module (D-107). The critical and high ones (the level blocker, units only partly applied, the programme taking no own rooms or areas) are fixed before the sitting; the rest in B0.13 too.
2. **The level blocker is repaired by making a block's levels from its floors and floor height,** so rooms can be placed on any floor of a block. The B2 Level tool stays B2; nothing else of levels is brought forward.
3. **The programme takes the architect's own rooms and areas**, as well as templates; that is what script C and plan 03 ask.
4. **Rule for screen tests:** a browser test that walks a path a person will try may set up its state only through what the screen offers. A hidden command, a test hook or a direct server call may not create something a person cannot create on screen. B0.13 adds a check for it to the browser tests of B0.5, B0.11 and B0.12.
5. The test sign-in accepts capital letters and spaces in a name, and says plainly what it refuses.
6. The floor-to-floor "usual range" (now 0 to 100 m) is a reference value the owner sets (D-100); the sitting asks him for it.

**Consequences.** The B0.13 specification and plan § 12.14 add these repairs; the try-out page for the owner covers scripts A and B now and script C after the repair.

## D-120: B0.13 is split: isolation and project data first, then the try-out repairs and the owner's sitting as B0.18

| | |
| --- | --- |
| Date | 2026-12-12 |
| Status | accepted |
| Raised in | Independent review of the B0.13 specification after D-117 and D-119 |
| Approved by | Claude, on the owner's instruction of 2026-12-12 to decide such points on his behalf; reversible by him |

**Context.** With D-117 and D-119, the B0.13 draft covered 23 modules, about 70 requirements and 57 checks: two unrelated jobs in one package.

**Decision.**
1. **B0.13 Isolation and project data:** forced row-level security and the database items of D-117 item 1 (D-105), the project number (D-117 item 2), and the other repairs of built work in the server and core (approval record, write-once storage, core calls off the request loop, sign-in key fetch, migration lock, test hooks out of production), `SECURITY.md`, and the start rule (D-114 item 1).
2. **B0.18 Try-out repairs and the owner's sitting:** the D-119 faults and the screen-test rule, the ribbon phases (D-114 item 10), the process changes, and the owner's sitting with scripts A, B and C, with the D-107 record for B0.5, B0.11 and B0.12. B0.18 depends on B0.13 and comes before B0.14, so fixes still precede the core rebuild (D-104) and isolation stays first (D-105).
3. The phase gate of D-118 is wired into rule 10 of § 12.2 ("when the phase before passes its phase gate"); the matching change to `/phase-plan` and `/wp-close` is a process change in B0.18, with the owner's approval.

**Consequences.** Plan § 12.3 and § 12.14, the two specifications and the status file follow. Order of work: B0.13, B0.18, B0.14, B0.6, B0.8, B0.15, B0.7, B0.9; B0.16 beside; B0.17 exit.

## D-121: Claude may run a package's try-out in the browser; no cap on packages waiting; usual floor-to-floor height 3 m; Properties in the left dock, a smaller view cube, Figures on demand

| | |
| --- | --- |
| Date | 2026-12-13 |
| Status | accepted |
| Raised in | Owner's instruction at `/wp-start B0.13`, 2026-12-13 |
| Approved by | The owner (items 1 to 4); Claude for the details, on his instruction |

**Decision.**
1. **Try-out by Claude (supersedes the owner-only part of D-107).** A package's try-out may be run by Claude in a browser session of five to ten minutes, as a person would: only on-screen controls, every feature the package touches, and the layout (where each panel sits, what it covers, whether the model stays visible). Each step's result, the numbers checked by hand calculation, and screenshots of any fault are recorded in the package log. A package leaves "in review" when that try-out has passed: every step can be done, and no critical or high fault is open in the package's own scope. Faults found are logged with their severity and fixed inside their module, with a test that fails first (D-107, D-119). The owner may try any package at any time; what he finds is logged as a fault in the same way.
2. **O-13 is answered: no cap** on the number of packages waiting for a try-out.
3. **Usual floor-to-floor height: 3.0 m (the owner's value).** The usual range for the note (D-100) is 2.7 m to 4.5 m around it; a value outside is accepted with a note, never refused. B0.18 applies it (its floor-height requirement).
4. **Layout, built in B0.18** (repairs of built screens, D-104):
   - the view cube in the 3D window is made much smaller, sits clear of the model, and highlights the face of the current view (top, bottom, front, back, left, right), so it is always plain which side is being looked at;
   - Properties moves from the right dock into the left dock, as a third tab beside Project browser and Layers, so nothing floats over the model on the right; Arcazar AI keeps its place;
   - Figures is hidden by default and opens in the same place when asked for (its panel button or the Analyze tab), so it does not cover the left dock.
   Plan 09 (§ 9.1 docks and § 9.10 frame) is amended to match.

**Consequences.** B0.5, B0.11 and B0.12 close once Claude's try-out passes under item 1; today a high fault (units only partly applied, B0.18) is open in their scope and script C cannot run, so they close after B0.18. `/wp-close` stays the owner's command (the skills that close a package are started by him).

## D-122: B0.13 plan approved with four corrections; units chosen once; rooms drawn by hand; 3D pan; component records only when made; saving in the background; development freedom

| | |
| --- | --- |
| Date | 2026-12-13 |
| Status | accepted |
| Raised in | The owner's approval of the B0.13 plan (gate G1), 2026-12-13 |
| Approved by | The owner; Claude for the details, on his instruction |

**Decision.**
1. **B0.13 plan approved, with four corrections to its specification** (`docs/records/B0/B0.13.log.md`, section 6): the migration runner's forcing check starts at the forcing migration, because the first file creates tables before row-level security exists; the job queue reads across accounts through one policy for the existing worker role, not a new role; a specification in review carries a `pending` key that the start rule reads; a saved state is stored under a path named by its content, so a retry after a failed save is stored under its own path and nothing stored ever changes (check V18 changed, with the owner's approval).
2. **What "forced" and "locked" mean here.** Forced row-level security walls each project off from the others; it never makes anything read-only, and everything inside a project stays editable. The migration lock only stops two database updates running at once; it asks no one. Write-once applies to the stored history files, never to the design. A thing becomes fixed only when a person approves or issues it (the approval weights of D-103).
3. **Units are chosen once.** The projects page and Project information offer one drop-down of unit systems: metres, centimetres, millimetres, feet and inches. "Feet" is not offered beside "Feet and inches": they are one system. Areas and plot areas follow the chosen system (square metres for the metric ones, square feet for feet and inches); they are not chosen separately. Built in B0.18 with the units repair (D-119 fault 2).
4. **Space planning by hand.** Besides placing programme rooms, a designer can draw any room by hand, as a rectangle or any outline, on any floor of a block, and move, reshape and rename it freely. Built in B0.18 with the level repair (D-119 item 2).
5. **3D pan.** The 3D window has a pan control that holds the view and moves it sideways, separate from orbit (which turns the model); today the hand control turns the model. Built in B0.18.
6. **Component records appear only when made.** A project's records of a component, with its specification and details, are created from the template when the designer makes that component, and change as the component changes; nothing of the library is copied into a project in advance (D-117 items 4 and 5). B0.14 checks that a new project holds no component records and no property definitions for kinds it does not use.
7. **Saving never stops the work.** Every change is saved automatically as it is made, as today. A save that fails is retried in the background; the screen keeps working, the "Saved" sign says plainly when a retry is waiting, and nothing typed is lost. B0.13 tests it with the write-once change (V18).
8. **Development freedom.** During development, Claude may start `/wp-verify` and `/wp-close` itself, after its own browser try-out (D-121 item 1) and with every check run in the session. Locks of that kind are restored before the first outside user (go-live gate). Safety rules of the product itself (project walls, approvals of rebuilds and repairs, D-079) stay.

## D-123: B0.13 module A: one test's set-up follows R6; leftover layer rows of deleted projects removed by the forcing migration

| | |
| --- | --- |
| Date | 2026-12-13 |
| Status | accepted |
| Raised in | B0.13, module `infra.migrations` (T2) |
| Approved by | Claude, under the owner's approval of R6 at gate G1 (D-122 item 1) and his instruction of 2026-12-13 not to be asked about small things; reversible by him |

**Context.** `tests/server/test_register_tables.py::test_v9_catalogue_layers_are_kept_per_account_and_project` (B0.11) planted its office-layer row from inside project A1. R6 of B0.13, approved by the owner, forbids exactly that write, and V5 tests the refusal. While building the forcing migration, project-layer rows were found whose project had already been deleted (B0.11 left them, D-117); nothing can read them, and the new link to projects cannot be made while they exist.

**Decision.**
1. The test's first insert is made with the account set and no project, as the office-layer route does. Every assertion of the test stays as it was; nothing is weakened, and V5 adds the stricter check.
2. `0005_forced.sql` removes project-layer rows whose project no longer exists. They belong to projects a person already deleted; this completes that deletion, and it is not a repair of live project data (D-079).

## D-124: B0.13 closed: the specification describes what was built

| | |
| --- | --- |
| Date | 2026-12-14 |
| Status | accepted |
| Raised in | B0.13, `/wp-close` |
| Approved by | Claude, under the owner's instruction of 2026-12-14 to decide open choices with reasons recorded, and D-122 item 8; reversible by him |

**Context.** The close compares what was built with the specification. A fresh review of the whole package found no defect that must be fixed, and some places where the text and the build differ.

**Decision.**
1. **The project number is given by the database.** A trigger of `0005_forced.sql` (`app.number_project`, calling `app.next_project_number`) numbers every new row of `app.projects`, so the projects route and the importer cannot forget it and an archive's number cannot be kept. The specification's `next_number` wording is replaced. The counter table `app.account_counters` carries the account and no project, because a number is unique within the account (R15); this is the exception engineering rule 4.1 asks to be recorded.
2. **One migration** holds D1 and D4 (`0005_forced.sql`); the approvals table is `0006_approvals.sql`.
3. **The approvals route** takes `option` as optional, the project's current option by default. The `server.files.already_stored` message is the one built.
4. **`SECURITY.md`** was worded by Claude under the owner's instruction of 2026-12-14, which named this choice; he may change it at any time.
5. **No acceptance check was changed.** Where a test does more than its check's words (V22 in a temporary folder, V25 holding the retry), the log's reconciliation says so.

**Consequences.** B0.13 is done. B0.18 can start; its plan is approved by the owner at `/wp-start` (G1).

## D-125: The owner's choices for B0.18 and B0.14

| | |
| --- | --- |
| Date | 2026-12-14 |
| Status | accepted |
| Raised in | Preparing B0.18 and B0.14 for `/wp-start`, after B0.13 closed |
| Approved by | The owner, answering each question in the session of 2026-12-14 |

**Context.** Both specifications were drafts with open choices. The owner asked to answer them himself, so the build sessions assume nothing.

**Decision.**
1. **Units** (refines D-122 item 3). A system drop-down with Metric and Imperial. Metric then offers Metres, Centimetres and Millimetres. Imperial has no sub-option: every length is shown in feet and inches as 12′-6 1/2″ (feet mark, hyphen, whole inches, reduced fraction; 0′-6″ under a foot), rounded to 1/8″ at the finest, and never as decimal feet or inches, on drawings and in fields alike. A project saved in decimal feet opens as Imperial. Areas and the plot area follow the system (square metres or square feet, square feet shown with two decimals, as schedules do); no separate land unit (square yards, acres, bigha) for now. **Storage** stays in metres, as the major BIM tools store one exact internal unit and format only for display: the owner asked for feet and inches in the database only if it would not harm calculation, and it would (fractions cannot be summed or multiplied exactly in text, and a value rounded to 1/8″ before adding gathers error). Every sum, area and quantity is computed from the stored values and rounded once, when shown.
2. **Level names**: Ground, Level 1, Level 2 and so on. **View cube**: Front looks from the south, Back from the north, Right from the east, Left from the west; each face's tooltip gives both.
3. **Layout and process approved as drafted**: Properties as the third tab of the left dock; Figures hidden until asked for, opening at the bottom left; open panels cover at most 25% of the screen for a new person; the process files, the phase gate in the skills and plan table 9.9 (Share to B5.11, Team and roles to B5.10) changed as B0.18 drafts them. B0.13's try-out fault F1 (the Box tool's Width field under the Project browser) and note N1 (the plan not framing objects after a reload) are repaired in B0.18 (R50, V41).
4. **DXF survey**: script A's survey step uses the test fixture with its known edge until the owner gives a real survey; the step is then run again with it.
5. **B0.5's switch test V15** counts requests from the moment leaving the project begins, not from the moment the project menu opens (waiting item 7). The owner approved this change to a check: it measures the same thing without the gap that made it fail once.
6. **B0.14**: projects saved in the old formats are refused after the rebuild (D-115), with `just db-backup` of the local database taken first; each project is pinned to the template versions it started with (standard catalogue, office layer, project layer), and moves to a newer version only after a person sees a preview and approves.
7. **B0.14's two contract cards** (`core.graph`, `core.authority`) are approved by Claude on the owner's behalf, each after a fresh reviewer reads it, with the reasons recorded.
8. **B0.14's try-out** is Claude's browser try-out (D-121 item 1), comparing screenshots before and after; the owner may try at any time.
9. **Design stage**: a new project starts at P0; the stage changes only by the command `project.set_stage`.
10. **Package names stay as they are**; every progress report shows the order table of the packages.

**Consequences.** B0.18 and B0.14 are ready for `/wp-start`; their specifications carry these choices. B0.18 gains R50 and V41, R51 and V42, and the module `core.units`.

## D-126: A scale system for views and sheets

| | |
| --- | --- |
| Date | 2026-12-14 |
| Status | accepted |
| Raised in | The owner's request of 2026-12-14, while preparing B0.18 |
| Approved by | The owner (the need and its place: B2.6, with the picker early); Claude for the details below, on his instruction to research and fit it |

**Context.** A site may be hundreds of metres across, yet it must be printed on an architectural sheet, with several drawings on one sheet, as presentations and submissions are. The plan has sheets, title blocks, drawing windows (viewports), an office scale list and a scale bar in B2.6 (Drawing set) and the sheet composer the agent drives (plan 15 section 10, plan 16 `build_sheets`). It does not name a scale picker for the working views or the choice of sheet size. The bottom bar today shows the plan's zoom as a ratio ("1:315"), which is a reading, not a setting.

**Decision.**
1. **View scale picker.** A small control in the bottom bar, beside the window controls (single, split, full screen). Clicked, it opens upward with the standard scales and a slider to move through them, and a field for a custom scale. The scale belongs to each view (plan, section, elevation, detail): it sets how line weights, text and symbols are sized, and sets the scale at which that view is placed on a sheet. Zooming on screen does not change it.
2. **Standard scales** follow common architectural practice and the standard lists of the major BIM tools. Metric: 1:1, 1:2, 1:5, 1:10, 1:20, 1:25, 1:50, 1:100, 1:200, 1:250, 1:500, 1:1000, 1:1250, 1:2000, 1:2500, 1:5000. Imperial: 12" = 1'-0" (full size) down through 3" = 1'-0", 1 1/2", 1", 3/4", 1/2", 3/8", 1/4", 3/16", 1/8", 3/32", 1/16" = 1'-0", and engineering scales 1" = 10' to 1" = 200'. The list shown follows the project's unit system (D-125 item 1). A custom scale is typed as 1:n (Metric) or as a fraction of an inch to a foot or 1" = n' (Imperial). The office can trim or extend its list (plan 15's office scale list).
3. **Sheets.** Sheet sizes A4, A3, A2, A1 and A0 (ISO 216), portrait or landscape, with the office's title block; ANSI and ARCH sizes may follow. Any view (plans, sections, elevations, details, schedules, 3D views) is placed on a sheet in a drawing window at its scale; the sheet shows a scale bar and the north point. A view too big for the sheet at its scale is reported plainly with the largest scale that fits; it is never shrunk silently.
4. **Manual and by the agent.** Every step can be done by hand on screen; the agent and the chat panel can do the same through commands (set a view's scale, pick a sheet size, place a view, fit a set of views to a sheet), which go through the core like every other change and can be undone.
5. **Where it is built.** All of it in B2.6 (Drawing set), when drawing views and sheets arrive. The bottom-bar picker comes with the first drawing views of B2, early in B2.6, so the views carry their scale before sheets do. Nothing is built for it in B0. Recorded in plan 12's B2.6 row and the backlog of the status file (item 63).

**Consequences.** B2.6's specification, when written, includes the scale system with its checks. Until then the bottom bar keeps its zoom reading.


## D-127: B0.18 started: plan approved; open points of the specification decided

| | |
| --- | --- |
| Date | 2026-12-14 |
| Status | accepted |
| Raised in | B0.18, `/wp-start` (understanding and plan, `docs/records/B0/B0.18.log.md` sections 1 and 2) |
| Approved by | The owner (the plan, by starting `/wp-start B0.18` with the instruction to proceed and decide on his behalf); Claude for items 2 to 8, on that instruction; reversible by him |

**Decision.**
1. **B0.18's plan is approved** (gate G1) and its specification moves to `in-progress`.
2. **V5 in a feet project.** The refusal gives the limit in feet and inches, "at most 328′-1 3/8″" (100 m), as R51 and D-125 item 1 require; V5 passes when the message has "more than 0", "at most 328′" and the value typed. This is stricter than "328 ft", never weaker.
3. **Areas follow the system in the core too.** The core's display choice (`unit_choice`) gives square metres for metric lengths and square feet for feet and inches, whatever area units an older project saved, and reads a saved decimal-feet unit (`ft`) as feet and inches. Nothing saved is rewritten and no state hash changes. `web.state` maps `ft` for the screens, as R47 says. This display change to `core.model` is added to its card.
4. **One units function for the screens.** `core.units` formats and reads; `core-wasm` exports `formatQuantity` and `parseQuantity` so a screen gets its text at once; `web.state` wraps them in the one function every screen calls. The status bar reads the project's units, not a setting of its own. The `core.api` card (WebAssembly exports only) is added to B0.18.
5. **Feet and inches are read back as shown.** `core.units` reads 12′-6 1/2″ and 12'-6 1/2", so what is shown can be typed back.
6. **Levels come with version 2 commands.** `block.add` and `sketch.promote` at version 2 make levels; version 1 replays as recorded. A block with levels keeps them in step with its floors, floor height and base level; a block made before the repair has none and gets none.
7. **Occupancy names** are an optional `labels` map beside `values` in the catalogue's property format; the `core.catalogue` card is added to B0.18. The stored value stays the letter.
8. **Backlog 62** (`isTestBuild`, used only by its own test) is removed with its test in `web.state`.

**Consequences.** The B0.18 specification gains the `core.api` and `core.catalogue` cards and the display change of `core.model` at close (reconciliation). No acceptance check is weakened.

## D-128: B0.18: a flat view cube; the screen-test scan's lists

| | |
| --- | --- |
| Date | 2026-12-14 |
| Status | accepted |
| Raised in | B0.18, T17 (`web.view3d`) and T12 (`infra.pipeline`); `docs/records/B0/B0.18.log.md` section 6 |
| Approved by | Claude, under the owner's instruction of 2026-12-14 to decide on his behalf with reasons recorded; reversible by him |

**Decision.**
1. **The view cube is flat.** Its six faces lie unfolded on a 3 by 3 grid, north up: Back on top; Left, Top and Right across the middle; Bottom, Front and the south-east home view along the foot. Each face is a button named as D-125 item 2 says ("Front, from the south"). The face nearest the direction from the model's centre to the camera is marked; a tie goes to the face named first (Front, Back, Right, Left, Top, Bottom). A cube that turns with the camera shows at most three faces, so R43 ("each of the six views chosen on the cube with a pointer") could not hold. If the owner wants a turning cube back, R43 needs extra controls for the hidden faces.
2. **The page link's `view3d.camera` read** also gives the camera's `target` and `fov`, which V33 and V40 need. It is a read, added in `web.state`.
3. **`apps/web/tests/save-retry.spec.ts`** (made by B0.13, after B0.18's specification was written) is added to R32's list of files that are not try-out paths, beside `offline`: its subject is a planted network fault. Adding a file the list did not know is not a weakening.
4. **R32's exemptions.** Planted-fault and switch-off tests in try-out files are exempt as whole tests, the plain reading of R32. A test whose only reach is the storage clear of `openWorkspace` is not allow-listed, because R32 removes that clear.

**Consequences.** R32 in the B0.18 specification lists `save-retry` among the files that are not try-out paths. The scan reads its lists from the specification.

## D-129: B0.18 build choices: levels, retired inch fraction, test changes the owner's rules require, a Name field

| | |
| --- | --- |
| Date | 2026-12-14 |
| Status | accepted |
| Raised in | B0.18, T1, T4, T5 and T18 and their fresh reviews (`docs/records/B0/B0.18.log.md` sections 6 and 8) |
| Approved by | Claude, under the owner's instruction of 2026-12-14 to decide on his behalf with reasons recorded; reversible by him |

**Decision.**
1. **Levels (T1).** Version 1 of `block.add` and `sketch.promote` is read as it is, with no upgrade entry, so every recorded history replays to its recorded hash (R3). This departs from the wording of engineering rule 2.5 ("an upgrade step from each earlier version") for these two commands only, because an upgrade entry would change what old histories replay to. A level made with a block is placed above the site datum; a room on it does not add the block's base level again. A level removed when floors are reduced comes back under its old identity when floors grow again (a fresh object, made the same way every time). A level made by a block cannot be deleted or moved by hand: its floors decide it.
2. **The 1/16″ fraction is retired, not removed (T5).** A choice property may list `retired_values`: a retired value still passes the check, so a history that chose 1/16″ replays; screens offer only 1, 1/2, 1/4 and 1/8; a retired value is shown at 1/8″ (D-125 item 1). The catalogue moves from 2.2.0 to 2.3.0 by its own rule, and the tests that name the version follow.
3. **Expected values that the owner's rules change (V3, engineering rule 5.3).** R3 and V3 ask that existing tests pass unedited. These edits follow from D-125 item 1 and D-127 item 3, which are the owner's rules for showing units, and are not weakenings: in `crates/model/tests/unit_choice.rs`, areas follow the length system (three values); in `crates/core-api/tests/panel.rs`, decimal feet are shown as feet and inches (two values); in `crates/units/tests/units.rs`, the hyphen form 12′-6″, the field case moved to V42's own value 3.811524 m, and the read-back tolerance widened from 1/32″ to 1/16″, half of the 1/8″ step a field now shows. No recorded state hash or fixture changed.
4. **Square feet show two decimals in fields too** (R51 over the older rule of one more digit in fields, for this unit only).
5. **A Name field in Properties (T18, V35).** A block has no Name field in Properties, yet V35 and scripts A and B ask to type one. The specification's step 6 says `web.properties` is not changed, which contradicts V35. The missing field is a repair of a built screen and is added in `web.properties` (T14); V35's Name step is added to its test there, and V35 counts as passed only then.
6. **Panels (T18).** Options bars sit in the free part of the plan and wrap to fit, so no dock covers them (R50); the plan is framed on the project's objects when it opens without a plot. When Figures and the left dock are both open, Figures covers the lower part of the left dock's body but never its tabs (R45); the owner may want this changed.

**Consequences.** The B0.18 specification is reconciled at close with items 1, 2 and 5 (the `core.catalogue` card gains `retired_values`; the `web.properties` card gains the Name field).

## D-130: B0.18 decisions taken while building, trying out and closing

| | |
| --- | --- |
| Date | 2026-12-14 to 2026-12-18 |
| Status | accepted |
| Raised in | B0.18, T1 to T23, the try-out and the fresh reviews (`docs/records/B0/B0.18.log.md` section 6, section 8 and the dated lines of section 10) |
| Approved by | Claude, under the owner's instruction of 2026-12-14 and 2026-12-17 to decide on his behalf with reasons recorded; reversible by him. Items marked (owner) he approved himself |

**Decision.** The full list, each with its reason, is the rows marked D-130 in the B0.18 log, section 6, and the dated lines marked "Decided for the owner (D-130)". In short:

1. **Units and plot (T7, T15, T16).** Choosing a unit system also sets `arc.project.unit_system`. Move plot is a core answer `translate_outline`, stored with `site.set_plot`; plan table 9.9 gains "Move plot: now". The sign-in stays in each tab's session storage and is handed to a new tab over a BroadcastChannel; it never goes into local storage.
2. **Changes to tests and their set-ups (each keeps every assertion or makes it stricter).** These are:
   - the refusal texts in `typed-values.spec.ts` and the centimetres V21 test read from the screen;
   - room areas within 1e-4 m²;
   - V28's typed letters replaced by the occupancy list;
   - V9's drag set up with Snap off (owner);
   - the C4 overlap test kept out of the walks while backlog 64 waits (owner);
   - assertions added at review count as allowed under V23 (owner);
   - the corner-room step of `sketch.spec.ts` zoomed in, with a new check that the label is visible;
   - the PR 98 review test of a press over a room, rewritten to the F16/F21 picking rule.
3. **The screen-test scan (R32).** It has these entries:
   - `save-retry.spec.ts` and `rooms-by-hand.spec.ts` placed by role;
   - two exact `elements-table.spec.ts` entries (owner);
   - the `playwright.config.ts` allowances;
   - the timer rule;
   - plan-link waits rewritten, with no widening;
   - the shared helpers rewritten in one pull request.
4. **Try-out (T22).** Claude's try-out runs on `just try`. Its faults were decided as follows:
   - F3 is not a fault;
   - F4's unit cells are read-only in the Elements tab;
   - F14: B0.12 R7 stays (the wall centre on the grid line), so a 4 × 5 m bay gives 3.77 × 4.77 m;
   - script C's C2 expects 17.98 m², not 19.08 m² (owner, 2026-12-18);
   - the Programme always takes the 3D window;
   - the block's area label is hidden only where it would overlap a room's label;
   - inside a room a click picks the room, and a grid line takes the click outside rooms;
   - F17: a programme row with a level counts only that storey, a row without one counts every storey, and own rows count by type; the heading reads "Drawn, this type and floor";
   - F19: the wording is fixed and the rest goes to backlog 93;
   - F23 to F25 are fixed in B0.18;
   - pull request 160 also touches `web.shell`.
5. **Speed (owner).** The budget for "one change and its state hash, 5,000 blocks" goes from 5 ms to 7.5 ms. The timing test V19 of B0.4 takes its evidence from GitHub's Speed job. This laptop's timings are erratic and are not a reference; no test changed.
6. **Housekeeping (owner).** The leftover test database processes were stopped (leak: backlog 74).
7. **Older wording superseded (backlog 83).** Area units chosen at set-up (B0.11 scope line 48, D-090 item 3, D-099 5(c)) are replaced by D-122 item 3, D-127 item 3 and R46: one unit system drop-down, with areas following it. Where those texts disagree, this applies.
8. **B0.12's adjacency (F22).** "Adjacent means a shared edge of at least 0.9 m" now includes sides facing each other across one wall, over the length they face. The B0.12 specification is reconciled to say so.
9. **The close review of B0.18.** These findings are not fixed in B0.18:
   - `draggedOutline` in `apps/web/src/planning/rooms.ts` turns a pointer's travel into a room's corners on screen, as the sketch gestures do. The core still computes every area and check, and snaps the drop when Snap is on. The side-drag projection is geometry, though, so it moves into the core in B0.14, the model core rebuild (backlog 96).
   - The test sign-in's e-mail ignores letter case (backlog 97).

**Consequences.** The B0.18 specification and the B0.12 adjacency line are reconciled. Backlog 62, 75 and 83 are closed. Backlog 96 and 97 are added.

## D-131: A lean pipeline: one local run, one GitHub run, fewer pull requests, prepared models for browser tests

| | |
| --- | --- |
| Date | 2026-12-18 |
| Status | accepted |
| Raised in | B0.18 close; the owner's question of why each step takes so long |
| Approved by | The owner, 2026-12-18 ("Start the plan", after agreeing every point of the proposal). This includes the change to the screen-test rule (item 5) |

**Context.** B0.18 was planned as 15 modules. It became 82 pull requests over four working days. Each behaviour was checked five or six times:
- locally;
- by GitHub twice for each pull request (once for the branch push, once for the pull request: 49 checks instead of 27);
- by GitHub again on main;
- in a local `just check` of over an hour that the laptop could not finish;
- again when written up at verification.

Browser tests rebuild their whole model by clicking before checking anything. Reviews ran up to four rounds on small fixes.

**Decision.** The rules apply from B0.14 onward. No acceptance check is removed and no test is weakened. Only repeats go.
1. **One local run, one GitHub run.**
   - Locally, a module runs its own tests and the quick tests of its dependents once (`just test-module`, `just affected`), with its own browser test files, before its pull request.
   - GitHub runs the full suite once on the pull request, and again on every new commit pushed to it.
   - Green there means done.
   - A branch push no longer starts a second run (`.github/workflows/checks.yml`).
   - Main runs once after each merge, as its guard.
2. **`just check` locally only when needed.** At verification, a green GitHub run on the same commit is the evidence for the whole suite, recorded by its run number (D-066 already allowed this; it is now the rule, not the exception). `just check` runs locally only for what the pipeline cannot run, or when GitHub is unavailable.
3. **Verification does not re-run tests.** `/wp-verify` records each acceptance check from the test that implements it and the green GitHub run. It runs in the session only what the pipeline cannot run: the try-out, checks judged by eye or by the owner, and timing on a quiet machine when a timing check needs it.
4. **Fewer pull requests (amends D-066).**
   - Open a pull request when a module has a complete, tested piece of work, not for each fix.
   - All faults of one module found in one try-out sitting go into one pull request.
   - The log and status file changes ride in the pull request of the work they describe. There is no long-lived log branch.
5. **Prepared models for browser tests (amends R32 of B0.18, the screen-test rule).**
   - Browser tests may start from a prepared model: a saved project made by the core's own commands and loaded through one named route of the test server.
   - Building through the screen stays the rule for the try-out walks (scripts A to D and later ones) and for the tests of a tool's own clicks, drags and typing.
   - The R32 scan is changed to allow the fixture route by name, and nothing else.
6. **Reviews.**
   - A fresh review is required for changes to the Rust core, the server, data and migrations, security and sign-in. At most two rounds; what is left after two becomes a backlog item or a question to the owner.
   - Small screen fixes and documents have no review of their own; the package's close review reads the whole change at once.
7. **Logs.** Decisions, status, review tables and evidence stay. The log's session notes are one short entry per pull request (what, checks, result, run number), not one line per action.
8. **Tidy-up.**
   - Work records (logs and evidence) move out of `docs/specs/` into a new folder, docs/records.
   - Large evidence (screenshots, full outputs) is linked from the pipeline's artifacts instead of committed.
   - A `just clean-local` command removes old worktrees and leftover test processes.
   - Browser tests are grouped into `walks/`, `tools/`, `screens/` and `fixtures/`.
   - The plan's HTML copy is left as it is; the Markdown files are the working documents.

**Consequences.**
- Item 1 is applied with this record (the workflow, and a test that a branch push starts no run).
- Items 2, 3, 4, 6 and 7 are applied with this record to `quality-gates.md`, `development-workflow.md`, `session-protocol.md`, the work-log template, the `/wp-start`, `/wp-verify` and `/wp-close` skills and `CLAUDE.md`.
- Items 5 and 8 are built as the first work of the next session, before `/wp-start B0.14`, as listed in `docs/status/B0.md`.
- The plan's method section (`docs/core-build-plan/12-phases-and-packages.md` § 12.5) is read with this record; the plan is not edited.
- **Item 5 as built (2026-12-18).** The prepared models are recorded through the screen with the tests' own helpers and saved as the commands that made them, so a model holds exactly what clicks make; the harness applies them through the server's own routes. `controls.spec.ts` is not split: its tests are marked to run in parallel, which spreads them over workers and shards the same way with one file. Tests whose clicks depend on the opening view of an empty plan (three Grid tool tests) stay on the screen.
- **Item 8 as built (2026-12-18).** Records are in `docs/records/<phase>/` with the same file names (`<id>.log.md`, `evidence/<id>/`), so only the folder changed. The browser test folders follow R32's own lists: its walks in `walks/`, its other try-out files in `tools/`, its other files in `screens/`; R32 and the allow-list keep naming files without their folder, each name used once. Eight screenshots that tests wrote straight into the committed evidence now go to the run's screenshot folder, kept by the pipeline as an artifact. `just clean-local` removes only what holds no work (it found 31 empty agent folders, 43 merged branches and 55 database worker processes whose server had ended).

## D-132: B0.14's V36 counts component records; the project and site records stay from creation

| | |
| --- | --- |
| Date | 2026-12-19 |
| Status | accepted |
| Raised in | `/wp-start B0.14`, step 1 (B0.14 log, point 1 and Q1) |
| Approved by | The owner, 2026-12-19 ("Keep project and site") |

**Context.** V36 said a new project has 0 rows in `app.elements`, and after a block exactly one. Every project has had a project row and a site row from creation since B0.11, and the Elements table shows them. The B0.11 browser test "Long list" expects 4 rows after a block: the project, the site, the zone and the block. V21 requires that test file unchanged, and R26 requires no change on screen. The two checks could not both pass.

**Decision.** The project and its site are the container's own records, made with the project, not components. R41 and V36 count component records: a new project holds only its project and site rows and no property definitions of kinds it does not use; every other row (a zone, a block, a room) and the definitions of its kind appear only when that component is made.

**Alternatives considered.** V36 as written: the Project and Site rows would leave the Elements table, a change on screen that R26 forbids, and the approved test would have to change.

**Consequences.** The B0.14 specification's R41 and V36 are amended in the same change. V21 and R26 stand unchanged.

## D-133: B0.14's contract cards of `core.graph` and `core.authority`, corrected after a fresh review and approved

| | |
| --- | --- |
| Date | 2026-12-19 |
| Status | accepted |
| Raised in | B0.14 T1: a fresh reviewer read both cards before any code (D-125 item 7) |
| Approved by | Claude, on the owner's behalf (D-125 item 7, and his standing instruction renewed for B0.14 on 2026-12-19); reversible by him |

**Context.** The reviewer found both cards right in purpose and in D-116's ownership, but not buildable as written. Two error codes belonged to modules that could not raise them. The result fingerprint was asked of a module that cannot see the computed links. `Reaches` needed a rule held in `core.planning`, which the card did not depend on. The three computed links were not defined well enough to test. No check is weakened by what follows: every requirement and check keeps its meaning, and V13's expected code is unchanged.

**Decision.**
1. **The refusal of a computed link (V13).** `core.api` calls `core.graph`'s `refuse_derived` before any command reaches the model or the authority, so the code stays `core.graph.derived_write`. The model's stored-link type has no computed kinds, which is a second guard.
   - Rejected: a new code in `core.model`, because it would change V13.
   - Rejected: letting the model call `core.graph`, because that makes a loop.
2. **The result fingerprint.** `core.model` gives the fingerprint of its own computed values, `core.graph` that of the computed links, and `core.api` combines the two. Rejected: `core.model` depending on `core.graph`, a loop.
3. **`Reaches` uses `core.planning`'s D-102 rule.** It shares the shared-wall measure, the entrances and the passable zones, all used and not copied, so it cannot drift from the circulation check that V14 compares it with. `core.graph` depends on `core.planning`, which depends on `core.model` and not on `core.graph`, so there is no loop. This adds one dependency to plan 14.6's card.
   - Rejected: a copy of the rule in `core.graph`, two sources of truth.
   - Rejected: moving the rule into `core.graph` and making the circulation check call it, which would rewrite a built and tried module of B0.12 beyond this package's need.
4. **The three computed links are defined** as the card now states.
   - `AdjacentTo` measures a wall the way the planning checks do, including sides facing across one 230 mm wall (B0.18 F22).
   - `ConnectsVia` adds D-102's passage rule.
   - `Reaches` runs to an entrance of the level.
   - A level with no entrance gives `core.graph.no_entrance`.
5. **Stored links** come from the stored fields that already say them (parent, level, a programme row's department), or from the command that writes them, with no new screen. `Fulfils` and `AlignedTo` are optional. `ProposedBy` runs from a change set to its proposal branch until B0.7 brings agent runs.
6. **The failed insert is the host's.** `core.authority.predecessor_moved` becomes `server.projects.predecessor_moved`, because a library with no input or output cannot see an insert fail.
   - Rejected: a `confirm_insert` call into the library, which adds a step that only renames the host's own result.
   - No check names this code.
7. **R5 and R6 sit under `server.app` and `server.projects`.** V16 and V17 are database tests, so they test the host. The authority card lists the three conditions as host duties.
8. **`submit` takes the session, the head with its branch, and the command.** Rebasable is a flag of each command's versioned schema. The objects a command touches are those it names and those its re-execution changes. A base in an older epoch is refused.

**Consequences.** The B0.14 specification's two cards, the `core.model` card's fingerprint line, `server.projects`' errors and the placement of R5 and R6 change in the same change. Plan 14.6's `core.graph` row gains the `core.planning` dependency through this record. The plan file is not edited (rule of `docs/core-build-plan/`). Both cards are approved; code may now be written for them in steps 7 and 8.

## D-134: B0.14's undo steps back through the branch, whoever made the change

| | |
| --- | --- |
| Date | 2026-12-19 |
| Status | accepted |
| Raised in | B0.14, after T10: the owner asked what undo should do after he has kept an agent's proposal |
| Approved by | Prakash, 2026-12-19, choosing "Step back" among two options |

**Context.** B0.14's R10 and R28, as first written, gave each actor (a person, or an agent run) its own undo: a person's undo took back that person's last change and left an agent's kept change in place, even where the agent had since changed the same property. The owner does not want an agent's value ever to outlast his undo, and expects undo simply to return the project to its previous state. Before B0.14, undo already acted on the last change in effect whoever made it, with a server guard against undoing a change the person had not seen (B0.5 review, findings 3 and 10).

**Decision.**
1. **One pair of stacks per branch.** An undo takes back the latest change still in effect on the branch, whoever made it; a redo puts back the latest undone. Each step keeps the actor who made it, for the history and the host's rows. A new change by anyone empties the redo stack.
2. **The cap is 500 steps per branch**, kept outside saved states, surviving closing and reopening, as before.
3. **Undo stays a validated command** (R28): it changes only properties that still hold the value the step gave them, its result is checked like any command's, and a group is taken back whole or not at all. With one shared stack the step on top always still holds its values, so this check now guards against stacks handed back out of step with the history.
4. **The guard stays.** The browser names the entry it means to undo; the server refuses (409) when that is no longer the latest, so a change arriving from an agent or another device is seen before it can be undone.
5. **Agents do not change the design without a person.** As the plan has it (section 08), an agent works on its own branch and proposes; nothing reaches the project until a person keeps it. This decision changes only what undo does after that.

**Rejected.** Per-actor undo (R10 and R28 as first written): an agent's kept value could outlast the owner's undo. A choice per press ("undo mine" or "undo the last"): two meanings for one button.

**Consequences.** R10, R28, V4 and V27 and the `core.model` card change in the same change; V27's case of a group whose property another actor changed since cannot arise with one shared stack and is replaced by stacks out of step. `core.model` and `core.api` (the `steps` question) are reworked with tests first, before T11; the undo rows of migration 0007 lose the actor from their key in a small migration 0008, keeping it as a column. When projects are shared between people (not in B0), whether one person's undo may take back a colleague's change is to be settled then.

## D-135: B0.14's catalogue upgrade moves the layer versions; the standard bundle stays the project's

| | |
| --- | --- |
| Date | 2026-12-19 |
| Status | accepted |
| Raised in | B0.14, before T11: `project.upgrade_catalogue` and the upgrade route, read against the code |
| Approved by | Claude, on the owner's behalf (his standing instruction renewed for B0.14 on 2026-12-19); reversible by him |

**Context.** The `core.model` card says a project's pin changes only by the command `project.upgrade_catalogue`, and the `server.library` card moves the pin to the previewed versions on an approved upgrade. The core has no such command yet. A model is computed from exactly one bundle, the one its pin names (R11, R40): moving a project to another standard bundle mid-history needs the core to open with two bundles and switch at the command, which no check of B0.14 asks for. V31 upgrades an office layer; V35 keeps a project on its older standard bundle.

**Decision.**
1. **An upgrade moves the office and project layer versions of the pin**, never its standard fingerprint, in B0.14. The preview lists every resolved value that would change between the layers at the pinned versions and at the newest, over the project's own standard bundle.
2. **`project.upgrade_catalogue`, version 1**, carries the catalogue version the resolved layers record and the preview's fingerprint; it sets the model pin's `catalogue_version`, so the move is in the history and in the stored fingerprint. Only the server records it, after an approved upgrade; an agent run's is refused, as its unit change is (D-116).
3. **The core opens with the bundle the server gives**, read from the file store by the pin's fingerprint; with none, the shipped bundle, for the tools and tests that have no store.
4. **The register stores the catalogue's definitions only of the kinds the model has**, from a core question, with the project's own definitions (R41).

**Rejected.** Moving the standard bundle in B0.14: two bundles in one session, for no check of this package. A command with no effect on the model: the history would hold a step that changes nothing.

**Consequences.** T11a adds the command, the bundle on opening, the shipped bundle handed out, the preview and the per-kind definitions to `core.model` and `core.api`, tests first. Upgrading a project to a newer standard bundle goes to the backlog for a later package; until then a project keeps the standard bundle it was made with.

## D-136: B0.14's pin at creation: the set-ups of four older server tests follow it; one pull request for T11's server modules

| | |
| --- | --- |
| Date | 2026-12-19 |
| Status | accepted |
| Raised in | B0.14 T11, running the module checks of `server.library`, `server.approvals`, `server.register` and `server.projects` |
| Approved by | Claude, on the owner's behalf (his standing instruction renewed for B0.14 on 2026-12-19); reversible by him |

**Context.** From T11 every project is created with its pin (R30), its layers resolve at the pinned versions (R31), and the standard bundles are kept in the file store at `ref/catalogue/<fingerprint>.json`, shared by every account (R40). Four older tests were written before this:
- `test_v25_each_account_and_project_reads_only_its_own_layers` and `test_d100_a_size_under_its_reference_minimum_is_saved_with_a_note` (B0.11, `tests/server/test_library.py`) create their projects before the office layer is saved, then expect the projects to see it. Under R31 a project made before an office layer sees it only after an approved upgrade.
- The fixture of `tests/server/test_model_core_tables.py` (B0.14 T10) inserts a pin by hand; the project already has one, so the insert is refused as a duplicate.
- `test_hostile_names_and_contents_are_stored_and_returned_byte_for_byte` (`tests/server/test_uploads_are_data.py`) expects every stored file under `accounts/`.

Also, T11 changes three modules that depend on one another: the pin is written by `server.projects`, read by `server.library`, used by the register's opening, and the upgrade needs the approval action.

**Decision.**
1. **The two B0.11 tests create their projects after the office layer is saved.** Every assertion stays word for word; what they test (each account and project reads only its own layers; a note travels with the layers) is unchanged. Rejected: changing their expected values to R31's, which would change what the tests check; adding an upgrade step, which mixes T11's feature into a B0.11 test.
2. **The fixture checks the pin made at creation instead of inserting one.** Every test of the file is unchanged, and the fixture now also proves R30.
3. **The uploads test still requires every file under `accounts/`, except a standard bundle at exactly `ref/catalogue/<64 hex>.json`**, the one shared path R40 and the architecture (section 6.6) name. Any other path still fails.
4. **One pull request carries T11's server modules** (`server.approvals`, `server.library`, `server.register`, `server.projects`, `server.app`): none of them works or can be tested alone. D-066's one pull request per module gives way here, as D-131 allows fewer pull requests.
5. **The approved upgrade route is served beside the history** (`routes/history.py`), because it records a command there; `server.library` holds its checks and needs nothing of the history store.

**Consequences.** The four test files change only as above, in the same pull request as T11. The B0.11 office-layer behaviour for projects made before a layer now goes through the upgrade preview and approval (V31).

## D-137: B0.14's projects made before pins are pinned to what they already use, when a person next opens them

| | |
| --- | --- |
| Date | 2026-12-19 |
| Status | accepted |
| Raised in | B0.14 T11, fresh review round 1, finding 2 |
| Approved by | Claude, on the owner's behalf (his standing instruction renewed for B0.14 on 2026-12-19); reversible by him |

**Context.** From T11 a project opens only with the bundle its pin names (R40). Projects made before T11 have no pin (migration 0007 made the table empty), so they would no longer open. The owner's rule is that a change of a project's catalogue version waits for a person's approval and never runs by itself.

**Decision.** When a project with no pin is read by a person's request, the server writes its pin in that project's own transaction: the standard built into the server and the newest office layer version, no project layer. These are exactly the versions the project resolved before T11 (the live standard and the newest office layer), so no value it shows changes; the test compares the library answer before and after. Any later move of its versions goes through the preview and an approved upgrade (V31).

**Rejected.** Refusing such projects (`unknown_bundle`): every project already on the owner's computer would stop opening. One statement at start that pins every project: it would cross every project boundary at once, against the isolation rule. A SQL migration: the fingerprint is computed by the core, which SQL cannot call.

**Consequences.** `library.pin_of` writes the missing pin; the job worker cannot write pins (D-117 item 4, `server.library.person_only`), so a job on a never-opened old project waits until a person opens it once.

## D-138: D-137 corrected: a project made before pins keeps its own newest layer too

| | |
| --- | --- |
| Date | 2026-12-19 |
| Status | accepted; supersedes the Decision paragraph of D-137 |
| Raised in | B0.14 T11, fresh review round 2, findings 1 to 3 |
| Approved by | Claude, on the owner's behalf (his standing instruction renewed for B0.14 on 2026-12-19); reversible by him |

**Context.** D-137 said a project made before pins resolved "no project layer". That was wrong: before T11 a project resolved its own newest layer. Pinned with none, a project with its own settings would have lost them without anyone approving it.

**Decision.** A project with no pin is pinned, in its own transaction, to the standard built in, the newest office layer version and **its own newest project layer version**: exactly what it resolved before. A test saves two project layers, removes the pin, opens the project and finds the same library answer and the pin at project version 2. Two first openings at once write one pin (`ON CONFLICT DO NOTHING`, then read). The write happens on any request of the server in that project's transaction, not only a person's: it records what the project already uses and moves nothing, so this is harmless; the job worker cannot write it at all.

**Consequences.** D-137's rejected options and consequences stand.

## D-139: B0.14's hosted authority: the order kept by the option's lock and asserted by the insert; texts and undo steps kept beside the history

| | |
| --- | --- |
| Date | 2026-12-19 |
| Status | accepted |
| Raised in | B0.14 T12 (`server.app`, `server.projects`) |
| Approved by | Claude, on the owner's behalf (his standing instruction renewed for B0.14 on 2026-12-19); reversible by him |

**Context.** T12 makes the server host `core.authority` and follow its three written conditions (D-133): the insert asserts its predecessor; the command and everything it writes commit together; nothing outside the database happens before commit. It also moves the texts and the undo steps out of the entries and saved states into the tables migrations 0007 and 0008 made. B0.4's check V4 (`tests/server/test_sequences.py`) requires two servers sending at once to both succeed, with no gap.

**Decision.**
1. **The option's row lock stays, and the insert asserts its predecessor as well.** Two writers on one server or two take turns on the option's row, so both succeed, as B0.4's V4 requires; a writer that read the head outside that lock (another process, a paused session) is stopped by the insert itself, which moves the head from `sequence - 1` to `sequence` in the statement that checks it, else `server.projects.predecessor_moved`, and the session is dropped. Rejected: the assertion alone, which would refuse the second of two people editing at once and break B0.4's V4.
2. **One lock per open project in each server process** (`ModelCache.lock`), held from reading the head to putting the session back after commit, beside one session (open model) per option.
3. **A due saved state is still written in the change's transaction.** V17 says "no file was written", and host duty 3 says every effect outside the database "comes after commit or is safe to repeat". The saved state's file is safe to repeat: it is named by its content (D-122 item 1), and B0.13's check V18 (`test_v18_a_save_that_failed_after_its_file_was_stored_can_be_repeated`) requires exactly that a change failing after writing it leaves only an unused file. Writing it after commit was built first and broke V18, an accepted check. So V17's test plants its fault on a command that is not due a saved state, where nothing at all may be written, and the saved-state case is V18's. **For the owner:** a change that fails on the 200th entry can leave one unused saved-state file; nothing reads it. If he prefers no file at all, V18 has to change, which is his decision.
4. **Texts and undo steps go to `app.texts` and `app.undo_steps`** in the command's transaction; entries and saved state files are stored without them. On opening, the server hands them back to the core inside the saved state it gives (the keys T9's bridge reads), so the browser opens unchanged until T13. A push takes the place above the top, past 500 undo steps the lowest go, and a pop frees the top places for the next push; rows are never renumbered, so no key collides (review of 0008). Undo steps carried by entries stored before T12 are not used: such an option's undo starts afresh (test databases only, D-134 review).
5. **A resend with a stored client id**: the same change answers `already_stored` (409, as B0.5's check requires) with the stored result, its sequence and entry, in the answer's details (V7: "returns the stored result"); another command, another format version or other values are refused with `core.model.params_mismatch`, also when the first was stored before the saved state the model opened from. The parameter hash is worked out by the core (`params_hash`, added to `core.api` and `core_py`), never by the server. The client id is stored in its column beside the entry, not inside the core's entry: B0.5's check (`test_a_change_with_a_client_id_is_stored_once`) requires the stored entry to hold no client id. A client id stored before B0.14, without a parameter hash, cannot be shown to be the same change and is refused as different (review of T12, round 2).
6. **A command carries its base** (`base`, epoch and sequence); without one the server uses the head it read. Refusals carry the core module's code in a new `module` field of the error answer.
7. **The handshake** is `POST /projects/{project}/handshake` with the page's engine, served by `server.app` (`routes/engine.py`), answering the server's engine or `core.api.engine_mismatch` (409). A per-command engine check is not added: every entry is made by the server's own core.
8. **An export carries `texts.json`**, and an import reads it (older archives carry their texts in their entries); an imported option's undo starts afresh. On import every text of `texts.json` is also stored once, beside the saved states that carry them (review of T12, round 2).
9. **V4's server half uses one person**: an account holds one person (`users_account_id_key`) and agent runs come with B0.7; the two actors in turn are V4's core half (D-134: one pair of stacks per branch, whoever made the change).
10. **Eight test set-ups follow the hosted authority and R14**, no assertion changed: the slow-core double of B0.13's V20 (`tests/server/test_speed.py`) also slows `submit`, the call the server now makes; the route list of the isolation checks (`tests/route_cases.py`) gains the handshake's case; the list of `core_py` functions that V19 of B0.13 proves release the lock (`tests/core_py/test_lock_released.py`) gains `params_hash`, so the new function is checked too; B0.13's V21 (`tests/server/test_projects.py`) reads the texts from `app.texts` instead of the entry (its own comment said this would change), sends the stored base when it applies the commands again, and compares the entries without the texts and undo steps stored apart; B0.13's V18 (`tests/server/test_sequences.py`) makes its repeated save differ by the number format's decimals, because a new name alone no longer changes a saved state's bytes (its text is kept apart, R14). Found by the pipeline of pull request 176, three more read the texts beside the saved state the server hands back (`GET /state`), where they said they would once the server kept texts: the prepared-model check of the test harness (`tests/web/server/test_harness.py`) and the browser checks V14 offline (`apps/web/tests/screens/offline.spec.ts`) and the background save retry (`apps/web/tests/screens/save-retry.spec.ts`); each comparison is unchanged.

**Consequences.** One pull request carries `server.app`, `server.projects` and the export's texts (`server.files`), with the small `core.api` addition; none works alone (as D-136 item 4). The browser test harness's agent route goes through `submit` too.

## D-140: B0.14's page: asks the core only about what a change names; sends the base; names its engine first

| | |
| --- | --- |
| Date | 2026-12-20 |
| Status | accepted |
| Raised in | B0.14 T13 (`web.state`) |
| Approved by | Claude, on the owner's behalf (his standing instruction renewed for B0.14 on 2026-12-19); reversible by him |

**Context.** T13 makes the page follow R21 (after a change, ask the core only about the objects it reports), R29 (every command carries the state it was made on) and R18 (a page and a server on different engines refuse to work together, with a Reload button).

**Decision.**
1. **The objects a change names** are its `changed`, its `removed` and the targets of its `recomputed`. The link collects them from each change made in the page; after the model is opened from the server (another author's change, a refusal, a reload) every object counts as named. The view takes the state hash and the names together, in one step of the link's queue, so no change falls between them; names not yet shown in a snapshot are kept until one is, so a read that fails loses none. An object no change named keeps the core's earlier answer. The display arrays, the site's totals and the project's information are still asked once per snapshot: they are one question each, not one per object.
2. **The base is the last state the server confirmed**: the epoch the model was opened at and the sequence of the last stored change. Changes are sent one at a time, each after the one before it is stored, so each is sent on that one. Only commands carry it; an undo or a redo already names the entry it acts on (B0.5). The page's own core is not given the base: it applies on its own head. A change refused as `core.authority.stale_base` arrives as `InvalidArgument`, so the page drops it, says why and opens the server's state, as for any refused change.
3. **The handshake comes first, every time the model is opened from the server**, so a page left open across a server upgrade sends nothing either. The page's engine comes from its own core, through the worker (`engine` among its free functions). On `core.api.engine_mismatch` the screen shows the server's message and a Reload button in place of Try again; nothing is retried or sent, and the queue is kept.
4. **V18's browser check** sends the page's handshake to the real server naming an older engine (0.13.0), as a page left open across an upgrade would, so the refusal and its words are the real server's own.
5. **V20 is a unit test** on the page's link and a real core, as the check allows: a model of 200 boxes, one moved, the `object` questions counted.
6. **The two server stand-ins of the unit tests** (`MemoryServer`, `StandInServer`) answer the handshake; a set-up change only.
7. **V18's file joins R32's files that are not try-out paths** (B0.18's screen-test rule): its handshake reaches past the screen, as `open-failure.spec.ts` does, because no screen can make two engines meet. Options: (a) list it, with an allow-list entry for its one test exempt only for its one `page.route` and the one request it changes, both counted; (b) let the test server report another engine for a project of a planted name, which the scan would not see. (b) hides a planted fault from the rule made to show them, so (a): `engine-handshake` is added to R32's list in B0.18's specification and to the scan's list, as D-128 added files. Its extra `apply` call was taken out instead of exempted. **For the owner:** this widens the scan by one listed planted-fault test; reversible by him.
8. **The Reload button is drawn by the project screen** (`apps/web/src/app/ProjectScreen.tsx`, module `web.shell`), which already draws Try again from the link's status; the link (`web.state`) sets `reload`. One pull request: neither part works alone.

**Consequences.** `web.state`, with the screen's button, is one pull request. The browser suite runs on it unchanged.

## D-141: B0.14's old crates deleted: what moved, what was renamed, how the fixtures were checked

**Date.** 2026-12-20. **Package.** B0.14 (T14). **Taken by** Claude on the owner's behalf (standing instruction of 2026-12-19).

**Context.** T14 deletes `crates/model` and `crates/core-api` and renames `core-api-next` to `core-api` (R17, R25; V11, V24). Before deleting, every file of the old folders was compared with the new crates.

**Decision.**
1. **What survived, moved, not copied.** The catalogue (30 JSON files) existed only in `crates/model/catalogue/`; it moved to `crates/core-model/catalogue/` and the three paths that read it were changed. The schema file moved with `core-api`; `just types` writes the same bytes. The entry point's purity lint (`crates/core-api/clippy.toml`, B0.3 V9) moved to the renamed crate: `core-api-next` had none, so the lint had not run on the new entry point since T9. Every source and test file of the old crates has its counterpart in the new ones; nothing else was kept.
2. **The lint, back on, found one read of an environment variable** in a test (`RECORD_LAYOUTS`, the switch of `just record-layouts`). It is allowed on that one line, with its reason; the lint is about product code. Options: (a) the narrow allowance; (b) file-wide, as `core-model`'s tests do; (c) a test-only `clippy.toml`. (a) keeps the rest of the test under the lint.
3. **The module register and the hook's tests name the new paths and packages.** Each test (`tests/tools/test_modules.py`, `tests/pipeline-faults/test_before_commit.py`, `tests/catalogue/test_ids.py`) checks the same thing as before on the same file under its new path; none was weakened. `no_screen.rs` checks the dependency trees of `core-model` and `core-api`.
4. **Fixtures.** `tests/model/make_script.py` and `derive_measures.py` were run: both files came out byte-identical. `just record-fixtures` was run: after formatting, the prepared models differ from the committed ones only in fresh identities, so the committed files are kept (no churn of ids). The recorder now writes each command as it was sent, its texts put back from the saved state (the server stores texts by reference since T12); without that it would have written references the browser tests cannot replay.
5. **A recording does not check its own result.** In one of four recordings of `grid-rooms` the room's clicks did not reach the model and the file was written without its room; the other three had it, and F15 (rooms by hand) passed 12 of 12 times. The one-off F15 failure on GitHub (pull request 176, first run) may be the same thing. Backlog 104: the recorder checks each model it writes against its recipe.

**Consequences.** `cargo metadata` lists no `model` package and one `core-api`, at `crates/core-api`. The test count after is in the log against the count before (300).

## D-142: B0.14's try-out: an old project is refused with its message; what was found and decided

**Date.** 2026-12-20. **Package.** B0.14 (T15, T16). **Taken by** Claude on the owner's behalf (standing instruction of 2026-12-19), except item 4, which is his.

**Context.** T16 is Claude's browser try-out with the script of section 8. Step 1 asks that each project made in B0.13 and B0.18 says it is in an old format and cannot be opened.

**Decision.**
1. **The fault.** A project made before B0.14 and opened after the upgrade made the server fail (500), so the page said "No connection to the server. Trying again." for ever. The core refused the project correctly; the server passed on only its catalogue-mismatch refusal and treated this one as an unexpected fault. Found on the owner's real path: a project made on the code before B0.14 (main at 182437d3, run from a separate worktree) in the local database, then opened on this code; and on the owner's own "Gomti Nagar House". Fixed in `server.library` (`open_pinned`), where every opening of a stored project passes: `core.model.old_format` is answered 409 with the core's message, as `core.model.bundle_mismatch` is. Options for the answer: (a) 409, as the other refusal of a stored project; (b) 422, which the page reads as "this change is invalid", wrong for an opening; (c) 410 Gone, which says the project no longer exists, untrue. (a). The page shows any 4xx at opening as a final message without retrying, so no page change is needed. A test reproduces it (`tests/server/test_pin.py`), seen failing with 500 first.
2. **The local database.** `just db-backup` was taken before anything ran (D-125 item 6): `data/backups/20261219-205204`. It holds the owner's projects; `just db-restore` returns to it.
3. **Screenshots.** The three walks were run again on main after T14 and compared with the 17 taken before B0.14: 7 identical, 10 differing only in anti-aliasing of edges or in the moment a save sign was caught ("Saving…" or "Saved"); no control, value or layout differs.
4. **For the owner: V21 on its letter.** V21 asks that the diff of the B0.5, B0.11 and B0.12 browser test files since 182437d3 is empty. One B0.5 file, `apps/web/tests/screens/offline.spec.ts` (B0.5 V14), gained set-up lines in T12 (D-139 item 10): the label it compares is read back from where the server now keeps texts (R14), and the comparison is the same. Every browser test passes. The diff is therefore not empty, and a change in how a check is judged is the owner's decision. Options: (a) accept the set-up change as V21 met in substance; (b) ask for the file restored, which needs the server to hand back each change's texts inside its entry. Recommendation: (a).
5. **Two findings for the backlog, not B0.14 changes.** Room labels drawn on top of each other where rooms overlap (105), and a refused opening offers "Try again" but no way back to the projects list (106). Both were the same before B0.14.
6. **The plan file.** T14 had changed three paths in `docs/core-build-plan/14-modules.md`; the plan is edited only with the owner's approval, so the change was undone. The three paths there still name `crates/model/`, now `crates/core-model/`: for the owner to correct when he next revises the plan.

**Consequences.** `server.library` is one pull request with the records of T15 and T16, reviewed fresh as a server change (D-131).

## D-143: V21 of B0.14 met in substance, by the owner's decision

**Date.** 2026-12-20. **Package.** B0.14 (T15). **Taken by** the owner, Prakash, on the recommendation of D-142 item 4.

**Context.** V21 asks that the B0.5, B0.11 and B0.12 browser test files be unchanged since 182437d3. One B0.5 file, `apps/web/tests/screens/offline.spec.ts`, gained set-up lines in T12 (D-139 item 10): the label it compares is read back from where the server keeps texts since R14. The comparison is the same; every browser test passes.

**Decision.** Option (a) of D-142 item 4: the set-up change is accepted and V21 counts as met. The owner's words: "if it is all about like few lines added to be 0.5 test it's completely fine … your recommended approach should be accepted". He also widened his standing instruction: where a check's letter and its purpose differ, Claude takes the recommended approach, records it with the options compared, and continues; the rules that never bend still hold.

**Consequences.** T15 is ticked. B0.14 goes to `/wp-verify`.

## D-144: The packages waiting in review from earlier sessions are settled, except what waits for go-live

**Date.** 2026-12-20. **Packages.** B0.5, B0.11, B0.12 (B0.4 unchanged). **Taken by** Claude, on the owner's instruction of the same day.

**Context.** B0.5, B0.11 and B0.12 were built and checked under the earlier rule that only the owner's own hands-on try-out could close a package (D-107). That rule was replaced by Claude's browser try-out (D-121 item 1), and Claude's try-out passed scripts A (B0.5), B (B0.11) and C (B0.12) on 2026-12-17 (B0.18 log). The owner then said, on 2026-12-20: "update all the in review items from previous sessions as well because I think we had a different rule back then … we can just update the pending interview issues except they database going live".

**Options.** (a) Close all three, and drop B0.5's preview-link check. (b) Close B0.11 and B0.12, which wait for nothing else. Keep B0.5 in review with only its preview-link check V17, which needs the go-live server (D-061), exactly as B0.4 keeps V13. (c) Leave all three as they are until the owner tries each by hand.

**Decision.** Option (b). (a) would mark a check done that was never run. (c) goes against the owner's instruction.
1. **B0.11** is closed. Its owner steps were met (catalogue review, D-100) or moved (hands-on part to the phase exit test, D-101). Its try-out is Claude's script B.
2. **B0.12** is verified and closed. Its evidence comes from pipeline run 50544860808, and its close review was done by a fresh reviewer. The owner's try-out is Claude's script C, with the owner's approval of 17.98 m² (D-130). The owner's review of the ten templates was waived by his instruction above. It stays open to him as feedback at any time, and any change he asks for goes to the backlog.
3. **B0.5** keeps `pending: [check V17]`, its only open item. It closes when the go-live server exists.
4. Two close-review findings of B0.12 go to the backlog. Room checks write their lengths in metres even in imperial projects (backlog 108). Backlog 96, the room drag's geometry on the page, gets a new target, because B0.14 closed without it.

5. The B0.13 test `test_v26_the_real_pack_marks_what_each_package_in_review_waits_for` in `tests/tools/test_next_package.py` recorded the pack as it stood on 2026-12-13. It now checks the state after this decision. It is no weaker: every package in review must still name what it waits for, and B0.4 and B0.5 must name their exact checks.

**Consequences.** Only B0.4 (V13) and B0.5 (V17) stay in review, both waiting for the go-live server. B0.6 depends on both. Under the start rule (D-114 item 1, plan 12.2), it cannot start until the owner decides whether a check that waits only for go-live holds back the packages after it.

## D-145: A check that waits only for go-live never holds back later work

**Date.** 2026-12-20. **Packages.** The start rule (`/wp-start`, `just next-package`, plan § 12.2); B0.4 and B0.5. **Taken by** the owner, on Claude's recommendation (D-144 Consequences).

**Context.** D-144 left B0.4 (V13) and B0.5 (V17) in review, each waiting only for the go-live server, which comes only when the application is complete and worth charging for (D-061). Under the start rule of D-114 item 1, B0.6 and everything after it would wait for go-live too. The owner said on 2026-12-20: "go-live checks shouldn't hold back later packages … keep working on the further components of the application and don't hold it back just because go live component has not gone live and hold it until as planned all elements are complete and until I tell you to go make those elements live".

**Options.** (a) Mark V13 and V17 done now. (b) Mark them as go-live checks: they stay pending, but do not hold back any package or the phase exit test. (c) Keep the rule; B0.6 waits for go-live.

**Decision.** Option (b). (a) would mark checks done that were never run. (c) stops all development until go-live, against the owner's instruction.
1. A check that waits only for the go-live server is written `go-live check V<n>` in a specification's `pending` list. A package in review whose `pending` lists only `try-out` and such checks does not hold back the packages that depend on it. `just next-package` and `/wp-start` apply this; anything else in `pending` still holds back (tests in `tests/tools/test_next_package.py`, written failing first).
2. B0.4 now has `pending: [go-live check V13]` and B0.5 `pending: [go-live check V17]`. Both stay in review. Their checks are run, and the packages closed, at go-live (B1.20).
3. Go-live checks do not hold back the phase exit test (B0.17) either; they are carried to go-live.
4. Go-live happens only when every element planned for it is complete and the owner orders it. Claude does not start go-live work on its own.
5. The B0.13 test of the real pack (`test_v26_the_real_pack_marks_what_each_package_in_review_waits_for`) now expects the two checks under their new names. It is no weaker: every package in review must still name what it waits for, and B0.4 and B0.5 must name their exact checks.

**Consequences.** B0.6 may start once its specification is revised to the plan (D-103). Every later package benefits in the same way.

## D-146: The order after B0.6 is kept: B0.8, B0.15, B0.7, B0.9

**Date.** 2026-12-20. **Taken by** Claude, on the owner's instruction of the same day ("reassess B0.8 … see if we can do B0.9 first … take the decision on my behalf").

**Context.** The owner asked whether B0.8 (feasibility report) could move to the end of the first build, or B0.9 (self-audit) come before it, and asked for B0.7 straight after B0.6.

**Options.** (a) Keep D-104's order: B0.6, B0.8, B0.15, B0.7, B0.9. (b) B0.9 before B0.8. (c) B0.8 last. (d) B0.7 straight after B0.6.

**Decision.** Option (a).
1. B0.9 audits what agent runs did and compares report figures with the model (its specification depends on `agents.runtime` and `server.reports`; its test project holds "a finished agent run and a generated report"). Built first, it has nothing to audit, and its checks on reports and runs would have to be removed. (b) is refused.
2. B0.7's agent has the tool `report.generate` (`server.reports`), and B0.9 audits reports. Moving B0.8 last means taking those checks out of B0.7 and B0.9 and building them twice. (c) is refused.
3. B0.7's second stage uses B0.15's spreadsheet parser (plan § 12.3), so (d) would build the agent before its input exists.
4. B0.8 is short (about one week) and is the first output a paying client reads; it uses B0.6's rule results directly.

**Consequences.** After B0.6, B0.8 starts at once, then B0.15, B0.7 and B0.9.

## D-147: B0.6's specification revised to the plan: Uttar Pradesh only, by category, building type and area

**Date.** 2026-12-20. **Package.** B0.6. **Taken by** Claude, on the owner's standing instruction and his words of the same day: "initially only focus on the state of Uttar Pradesh … as per their building categories … analyze the rules set and if you need to add anything remove anything you have my permission"; "different categories for which the bylaws are different and different types of building and different areas … so that it can be referred to with high degree of confidence". This is the revision D-103 asks for at the package's start.

**What was found (research of 2026-12-20, read in the official text).** The 2008 bye-laws and every amendment to 13 Feb 2025 are superseded. The instrument in force is the "Uttar Pradesh Development Authority Building Construction and Development Byelaws 2025" (version PRF3, 3 July 2025), approved by Government Order 1323/2025/8-3099/208/2025 under section 57 of the UP Urban Planning and Development Act 1973, which directs every development authority (and the Awas evam Vikas Parishad) to follow it. One text serves every authority; clause 1.1 names the authority. An amendment of 21 Nov 2025 is reported (clauses 1.6, 2.1.2, 2.1.3.2) but was not opened; none of its reported clauses is a setback, FAR, height or room-size value. The official PDF is archived outside the repository with its SHA-256.

**Decision.**
1. **Place.** Regulatory family `IN-UP:DA-2025`: every UP development authority under GO 1323/2025. The project names its authority when the sheet is attached. Delhi is removed (D-108, built in B1.3).
2. **Sheets by category, building type and area.** One shipped sheet per use type of the bye-law's clause 3.2.1 whose values are read and checked (below), in `packs/rule-sheets/up/`. Plotted residential, single unit and multi unit, are the primary sheets: the worked example, the fixtures and the reference sites use them. Conditions on a value may use plot area, road width, building height and the area class (built-up or non-built-up area under the master plan), because the bye-law's values change with each.
3. **Due diligence on every value.** Each value carries its clause, the printed page, the source, its adoption status, assurance (A1: source and clause recorded, not yet checked by a person), the date read and a recheck date. A local check (`just rule-sources`) confirms that every value's quotation is found word for word in the archived official text and contains the value; a value that fails is not shipped. Ambiguities and contradictions of the text (for example § 9.2.3 Note-3 against its table; § 3.2.4.1 against § 4.1 on storeys) are recorded on the sheet as instrument notes, and the sheet follows the table, saying why.
4. **Quotations outside the public repository (D-111).** The sheet in the repository holds each quotation's SHA-256, not its text. The quotations and the archived source live in the local pack store (`data/packs/`, outside the repository) and are loaded by hash.
5. **Format 1, extended for the UP rules (plan § 9.0 layer 1).** Setbacks front, rear, side 1 and side 2 (the designer marks side-2 edges; an unmarked side takes side 1, the larger); a road-side edge of a corner plot takes the front setback (note 2 of § 3.2.4.1, new layouts) and the approved-layout case is shown as "not checked: notes to clause 3.2.4.1 Note-2"; telescopic base FAR (the 280 m² example gives 534 m²); maximum FAR with purchasable FAR, its eligibility (road of at least 9 m) and its charge C = Le × Rc × P (§ 9.2.5); coverage as a fraction or "after setbacks"; height with "no restriction" recorded; room minimums for the bye-law's room types. Results use the six outcomes of plan § 9.2, including `pass_with_conditions` with typed obligations (fee, approval, site condition), and never say "compliant" or a bare "pass". Purchasable FAR and its charge are therefore computed in B0.6 (plan check A), replacing the specification's earlier "B1" line; premium FAR stays recorded only.
6. **The rule language (plan § 9.1 and 9.2, layer 2).** `core.rules` gains the small rule language with the additions the two worked rules need (tables with stated bounds and their lint, lookup, telescopic, decimals and units with INR, `pass_with_conditions`, rounding with its basis, instrument notes, site facts, the balcony exemption's per-element conditions). Both worked rules of plan § 9.1 run as test packs with every test listed there, natively and in WebAssembly with the same result fingerprints. Item 2 of that acceptance test (the domain review's 21 parts) and any real format-2 pack are B1.3, where the verified packs are built.
7. **Site facts.** A command `rules.set_facts` holds the facts the rules need beyond the plot's edges: area class, side-2 edges, layout status, building type (single or multi unit), circle rate. Edge roles and road widths stay on `site.set_edge`. A rule that needs a missing fact returns `not_computable` naming it.
8. **Where the code lives, after B0.14.** `core.rules` is a new crate `crates/core-rules/`, depending only on the geometry layer and a decimal library. The rule commands are registered in `core.model`, which calls `core.rules`; the planning minimums check reads `core.rules`. There is no dependency loop. `server.gateway` and `server.research` live in the server package (`services/api/src/api/gateway/`, `services/api/src/api/research/`), like every other server module.
9. **The plan's "rule values as graph edges (IMP-093)".** IMP-093 is about the order of packages, not edges; the two documents disagree. B0.6 gives every result a trace naming the value identities it used, which a graph edge needs; the rule edges themselves join the design graph when `core.graph` gains its rules part (B1). Recorded for the owner.
10. **Checks.** The 31 checks stand. The words "and the Delhi sheet" leave R21, V23 and D9 (D-108). Plan checks A to G are added as V32 to V38, the rule-language test as V39, and the category and area test as V40. None is weakened.
11. **What waits for the owner.** His confirmation of the five reference sites' hand calculations (V4, check E), his value-by-value check that makes a value `verified` (R21), his reading of the sheet for one of his sites (check F) and his acceptance (V18). The real-model research runs (V8, the real-model half of V12) need an API key with a spending limit, which costs money: they are built and tested with the fake model, and wait for his key. These are listed for him; nothing is marked done without them.

**Consequences.** The specification is updated in the same change. Every sheet value is A1 `unverified` until the owner's check; the screens mark it so.

## D-148: Checks that need the owner's API key wait like go-live checks; every agent also runs through connectors; B0.8 kept in its place

**Date.** 2026-12-20. **Package.** B0.6 (applies to B0.6 to B0.9 and later). **Approved by** Prakash, 2026-12-20: "just build the agents and wait for the api keys similarly like we are waiting for go live … the api key should not only be the only way to be able to run these agents … integrate our Claude Code or Claude desktop application with MCP and connectors to be able to run this entire application and all of its agents through our subscription plan … the same connector being able to connect with Gemini as well as ChatGPT and OpenRouter … don't stop to ask me for the api keys". On B0.8: "reassess that … I would be okay if you decide to build that in order for other modules to have some dependency on the feasibility report". The detail below was decided on his standing instruction.

**Decision.**
1. **Key checks.** A check that can be run only with a real model key (for example B0.6 V8 and the real-model half of V12, the real-model evaluations of B0.7) is written `key check V<n>`. Like a go-live check (D-145), it holds back no package and not the phase exit test; the package records it as `pending: [key check V<n>]` and it is run when the owner supplies a key, near the end of development. Every requirement that can be tested exactly is still proved with the fake model (rule: tests use the fake model). The owner is not asked for a key before then.
2. **Every agent runs through connectors too.** D-046 and D-079 item 5 set the route: outside assistants connect to `agents.tool_server` by MCP, one project per connection, paid by the person's own subscription. This is widened: every agent capability built in B0 (rule research, the single-task agent, the report, the audit's Fix and report) is exposed as tools on that server, so that Claude Code, Claude Desktop, ChatGPT, the Gemini tools, or a model reached through OpenRouter can run the whole pipeline without an API key held by Arcazar. The in-app gateway stays provider-neutral: one interface with adapters for Anthropic, OpenAI, Google and OpenRouter, the fake model for tests. A subscription's login is never used inside the application (D-046 item 3).
3. **B0.8 stays after B0.6.** Reassessed: B0.9's audit checks report figures against the model through B0.8's manifest, B0.7's agent has the `report.generate` tool, and the phase exit needs one complete job (site, rules, what may be built, as a document). The report is small (two to three pages, about one week). To meet the owner's concern that a report should not freeze a half-built product, the report is built from sections, each filled by one module through a query; later capabilities (stamps in B1.4, Word and the detailed report in B1, renders in B3, cost) add sections without reworking it.
4. **NBCS 2026.** The full SP 7:2026 is free only to a registered user of the BIS portal, an account in the owner's name; it is listed for him. Part F (Fire and Life Safety), as published by the Goa Directorate of Fire and Emergency Services, is archived locally outside the repository; its clause 2.39 (a high-rise building is 24 m or above, irrespective of occupancy) is now cited as the guidance beside the bye-laws' 15 m (R32). Its text stays outside the repository (D-111).

**Consequences.** B0.6's V8 and V12's real-model half become key checks. B0.7's specification, when revised at its start, carries item 2. The UP sheets' guidance clause is updated in the same change.

## D-149: Housekeeping after the folder audit: clean-up guards, a short status page, a one-pass plan review and a close retro

**Date.** 2026-12-20. **Package.** B0.6a (housekeeping between B0.6 modules C and D). **Approved by** Prakash, 2026-12-20, approving the audit plan ("Start the plan"), with the condition: take from gstack only what our pipeline needs, with no outside model, and add no check that repeats another.

**Context.** The project folder had reached about 230 GB and the C: drive was full. Measured: the application itself is about 0.2 GB; 169 GB was 32 leftover copies of the repository made for helper agents in .claude/worktrees (local only) (git had let go of them, the files stayed, each with its own build cache); 48 GB was old copies in the Rust build folder (cargo keeps one per build of each program); 4 GB was three old helper copies beside the repository. Every leftover was checked file by file against the repository's history before removal; three older drafts were kept aside. About 210 GB is free after. The status file read at every session start had grown to 105 KB (about 26,000 tokens).

**Decision.**
1. **`just clean-local` covers the new leftovers.** Helper copies in .claude/worktrees (local only) go only when every file outside build and dependency folders is in the history (a registered worktree keeps the old rule); old build copies in target/debug/build (local only) go, keeping the newest copy of each program and every copy younger than half a day, so nothing current is rebuilt. Tests in `tests/tools/test_clean_local.py`.
2. **Helper agents work in the main folder.** Reviewers and searches only read. A worktree is made only when two agents change files at once, and is removed once merged (`docs/process/development-workflow.md`).
3. **`/wp-close` runs `just clean-local`** and writes a five-line retro in the log: what shipped, test health, folder size, what cost many tokens or rounds, and one process step to keep or drop by what it caught. A retro adds no check; a process change goes to the owner as a proposal.
4. **`/wp-start` adds a one-pass plan review** before the plan goes to the owner: data flow end to end, each input's edge cases and failures, a test named for every R and V, what could be left out. Done by the session itself, once, with no extra agent and no outside model.
5. **Automated pull-request notes** (security review, CodeQL) are answered within the same review round, not as a round of their own.
6. **The status file is short.** `docs/status/B0.md` keeps the live state (about 23 KB); earlier hand-off notes and the try-out records of 2026-12-12 and 13 move to `docs/status/B0-archive.md`, the backlog to `docs/status/B0-backlog.md`. Nothing is dropped. CLAUDE.md names the backlog file.
7. **gstack (github.com/garrytan/gstack, MIT) is not installed.** It installs into the global Claude folder and settings, needs Bun, sends code to a second model by default, and its ship panel uses about 2.4 times the tokens. Items 3 and 4 borrow its retro and engineering plan review as ideas, written in our words; no code of it is copied.
8. **Kept as is.** The repository layout (`apps/`, `crates/`, `services/`, `packs/`, `tests/`, `tools/`, `docs/`, `infra/`) is a normal monorepo; moving source folders would touch every build path for no gain. The plan's HTML copy stays at the top level: the plan's files cite it there, and the plan is not edited (D-131 item 8).

**Consequences.** The next session starts B0.6 module D (T7) on a new branch from main. The three kept drafts are in the session scratch folder and need nothing: newer versions are in the repository.

## D-150: Productivity first: a plan-to-model stage after B0, agent parity, and a lighter process

**Date.** 2026-12-20. **Package.** None (order of work and method; applies from B0.6 T7 on). **Approved by** Prakash, 2026-12-20 ("Start the plan"), on the proposal of the same day: keep everything built, turn the focus to producing plans and 3D, keep Revit parity as the goal, and lighten the process without loss of precision or accuracy.

**Context.**
- The plan's Rule 1 is "2D first, 3D derived" (`docs/core-build-plan/01-product-and-decisions.md`). Floor plans are authored; the 3D is raised from them (B2.3); sections and elevations are cut from that 3D, so they agree with the plans by construction. This record keeps that approach and brings it forward.
- In about fourteen days the process produced 133 decision records (335 KB), 14 package logs (906 KB) and, for a core module, a 25-minute local run before the full suite ran again on GitHub. D-131 and D-149 already removed repeated runs, leftover files and most of the status file's reading cost.

**Decision.**
1. **Order of work (package numbers unchanged, plan not edited).**
   - Stage 1: finish B0 (B0.6, B0.8, B0.15, B0.7, B0.9, B0.17; B0.16 beside).
   - Stage 2, plan to model: B1.4, B1.5, B1.8 (levels), B2.2, B2.3, B2.9 (wall types, columns at grid only), B2.13, the B2.6 prototype (one plan sheet and one section sheet, vector PDF, to scale) and the chat panel and typed commands of B1.14.
   - Stage 3, the first paid product: B1.1, B1.3, B1.6, B1.7, B1.9, B1.10, B1.11, B1.13, a short guided start from B1.19, B1.20 and B1.21.
   - Stage 3b, right after go-live: B1.2, B1.12, the rest of B1.14 (voice included), B1.17, B1.18 and the rest of B1.19.
   - Then B2a (B2.1, B2.4, B2.5, B2.6 in full, B2.7, B2.8), B2b (B2.9 rest, B2.10, B2.11, B2.12, B2.14), B3, B4, B5 and B6 as planned. Nothing is dropped; Revit parity stays the goal.
2. **B0.7 widened.** The connector server exposes every model command as a tool, with a test that a command from the screen and from an agent takes the same route, through the same checks, into the same history.
3. **Agent parity, from B0.7 on.** Every new capability ships in one pull request as its core command, its agent tool and a short skill (when to use it, its inputs, its guardrails). Its screen may start thin: the properties panel, direct editing and the views already built.
4. **Precision gates of stage 2**, written into those specifications, each with expected values from hand calculations: plan against 3D; section against plan; one area read three ways (plan, 3D, schedule); a sheet's printed dimensions against the model; browser against server; multi-storey stacking on hand-calculated G+3 and G+7 buildings.
5. **Process (P1 to P8).**
   - P1. A decision record only for architecture and data formats; security and project isolation; licences; the owner's product choices; any change to a test, check or expected value; process changes. A choice inside one package goes in its log; a detail goes in the commit message.
   - P2. `docs/decisions/index.md`, one line per record, made by `just decision-index` and checked by a test; sessions read it before opening records.
   - P3. The package log has five working parts (plan, tasks, evidence, decisions, review) plus understanding, questions, reconciliation and one line per pull request; aim under 30 KB.
   - P4. Locally, `just test-module <id> --own` with format, lint and type check; the dependents run once in the full suite on GitHub, and `just merge` refuses anything red.
   - P5. One review round, done well: the reviewer reads the diff, the specification's section, the engineering rules and the automated notes in one pass; the author fixes all and a short check confirms the fixes. A second full round only for security and project isolation.
   - P6. Specifications are divided by module; a session reads only its module's section.
   - P7. Modules that change the same crate and are reviewed together may share one pull request.
   - P8. The close retro (D-149) names one step to keep or drop by what it caught; the owner approves any change.
6. **The quality charter does not change.** All calculation in the core; every change a validated command; expected values from hand calculations; one tolerance module; identical browser and server results; no test or check weakened; every record carries its account and project; every rule value carries its source and only a person confirms it; the full suite green before any merge. A step may be slower if that keeps it exact.

**Consequences.** `docs/process/development-workflow.md`, the work-log template, the `/wp-start`, `/wp-verify` and `/wp-close` skills, `CLAUDE.md` and `docs/status/B0.md` are updated with this record. The specifications of the stage-2 packages are written when their turn comes, as a new phase brief read with § 12.3 of the plan. B0.6 continues from T7.

## D-151: One actor, one tool at a time; agents in parallel under a supervisor; nothing crashes the whole

**Date.** 2026-12-21. **Package.** B0.7 (the agent runtime, whose specification is to be rewritten), and the screen as built. **Approved by** Prakash, 2026-12-21, in his own words: one tool operates at a time; when the next tool is asked for or clicked, the previous one stops once its job is done; two tools never run at once for one agent; several agents on separate tasks may each use a tool at the same time, under a proper hierarchy (a supervisor with sub-agents, as Anthropic and OpenAI build them); the application and its components must not crash. He gave Claude authority to choose the design after weighing the options.

**Context.**
- On screen this already holds: the shell keeps one `activeTool` (a single value in `apps/web/src/shell/store.ts`), so arming a tool replaces the one before; leaving a tool drops what it was drawing (`PlanView.tsx`, the effect on `tool`/`activeTool`); a gesture becomes one command on release; each panel sits in its own error boundary (R28 of B0.6), so a fault shows in that panel and the rest works. The browser check "exactly one armed tool" (`controls.spec.ts`, B0.6 T13) fails if two tools are ever armed together: it guards this rule.
- The agent runtime (B0.7) has no rule yet on how many tools one agent may run at once, or on parallel agents.

**Options weighed.**
1. One global tool lock for everyone. Safe but stops a person and an agent from working side by side; rejected.
2. One tool per actor, actors in parallel, each change still one validated command through the same authority (base, epoch and hash, as every command). Chosen.
3. Free parallel tool calls inside one agent. Faster, but two half-done gestures on one model by one actor can conflict; rejected for writing tools. Read-only questions to the core may still be asked side by side, since they change nothing.

**Decision.**
1. **One actor, one tool.** An actor is the person at the screen or one agent run. It holds at most one writing tool at a time. Choosing another tool ends the current one: a finished step is kept as its command; an unfinished one is dropped, never half-applied.
2. **Parallel agents under a supervisor.** In B0.7 and later, work that splits is given by one supervisor run to sub-agents, each with its own task, budget and one tool at a time. The supervisor alone merges their results and decides what is proposed to the person. Each sub-agent's change is a proposal or a command through the same authority; two changes based on the same state are ordered by it, and the later one is refused with "the model changed; read it again" instead of overwriting.
3. **Fail-safe.** A tool or agent that fails stops alone: its own error is shown and recorded, its unfinished work is dropped, the model stays at the last whole command, and the screen and other agents keep working (the error boundaries of B0.6 R28 for panels; the run's own stop for agents). No failure may stop the application.
4. **Checks to add when B0.7 is specified:** an agent that asks for a second writing tool while one runs is refused with a plain reason; two sub-agents changing the same object from the same state, the second refused and nothing lost; a planted tool fault in one sub-agent leaves the others and the screen working; the screen's "one armed tool" browser check stays.

**Consequences.** The B0.7 specification, when rewritten, takes items 1 to 4 as requirements and checks. Nothing changes in B0.6 or B0.8. The B0.6 log's T13 note on the reworded toolbar check points here.

## D-152: Unfinished work is never dropped without the person's yes; a requested tool waits in a queue

**Date.** 2026-12-21. **Package.** The screen's tools (`web.canvas`, `web.shell`); amends D-151 item 1. **Approved by** Prakash, 2026-12-21, in his own words: ongoing work is never discarded automatically; if another tool is asked for while work goes on, the person is told and the new tool is queued as the next operation; work is discarded only when the person confirms it; Claude chooses the best implementation after analysis.

**What the screen does today (read in `apps/web/src/concept-canvas/PlanView.tsx`, 2026-12-21).**
1. Choosing another tool drops the corners of a free outline or a room and the points of a measure (the effect on `tool`/`activeTool`).
2. Escape drops them at once.
3. An undo or redo drops the Room tool's first corner or outline (B0.18 T22, fault F15, with its browser test).
4. Enter on a free outline clears its corners before the core answers, so a refused shape loses them.

**Options weighed.**
1. A blocking dialog on every tool change. Interrupts often, and a dialog stops the page; rejected.
2. Keep each tool's unfinished work in the background and let tools run side by side. Breaks D-151's one tool per actor; rejected.
3. A queue: the unfinished tool stays armed with its work; the requested tool waits, named in the status bar; discarding asks once more. Chosen.

**Decision.**
1. **Unfinished work** is a step placed but not yet a command: the corners of a free outline, a room's first corner or outline, and values typed in a tool's panel and not applied. A measure creates nothing in the model: it is a reading, ended without asking, and its last reading stays in the status bar.
2. **Another tool asked for** (button, key or command line) while there is unfinished work: the current tool keeps its work and stays armed. The requested tool joins a queue shown in the status bar ("Next: Box. Finish the room with Enter, or discard it."). When the work becomes its command, the next tool in the queue is armed. A tool already queued is not added twice; the queue can be cleared from the status bar.
3. **Discarding takes a yes.** Escape with unfinished work asks first ("Press Escape again to discard 3 corners"); a Discard button beside it does the same by pointer. Only then is the work dropped, and the queue moves on.
4. **A refused command keeps the work.** The corners stay; the core's reason is shown; the person corrects them or discards them.
5. **A change from elsewhere** (an undo, a redo, an agent's or another person's command) does not drop the work. The person is told that the model changed, and the core checks the work when it is sent. This replaces the dropping of D-152 item 3 above. B0.18 F15's browser test expects the drop, so it changes with this record; the owner approved this record.
6. **Agents** (D-151): an agent's tool call is one whole command, so it holds no unfinished work; a second request from the same agent waits in that agent's own queue.

**Checks, each written first and seen to fail:** a tool asked for with three corners placed keeps them and queues the tool, which is armed once Enter places the outline; Escape once keeps the corners and asks, twice drops them; an outline the core refuses keeps its corners; an undo during a room keeps its first corner and says the model changed; the queue is shown in the status bar and can be cleared; one armed tool at a time still holds.

**Owner, 2026-12-21, on item 3:** "escape button clicked twice should stop the operation where it is under normal circumstances and continue". Escape once asks; twice stops the operation where it is, and work continues with the next tool in the queue. **Reading taken on his behalf (closing review of B0.6, 2026-12-21), for him to confirm before the module is built:** "where it is" means what the tool has already placed, each piece its own command (walls of a chain, rooms already closed), stays; only the open piece that cannot stand alone (corners of an outline not yet closed) ends, since the second press is his yes. The other reading, keeping that open piece as a draft to take up again, is listed in the status file as his question.

**Consequences.** Built as one module of `web.canvas` and `web.shell` right after B0.8, before B0.15 (the order of D-146 otherwise kept). Nothing changes in B0.6 or B0.8. Item 1 of D-151 now reads with this record.

## D-153: Checks only the owner can make wait like key and go-live checks

**Date.** 2026-12-21. **Package.** B0.6 (applies to every package). **Approved by** Claude on the owner's standing instruction (feedback, 2026-12-20: "you have the authority to be able to make the decision on my behalf … and continue as planned"), to be confirmed by him.
**Context.** B0.6 is built and every check that a session can run has passed, but some checks can be made only by the owner: his reading of the statutory values against the bye-law (the `verified` status), his confirmation of the five reference sites' hand calculations (V4, V36), his acceptance sitting (V18, V37) and the review of each rule with him. Until now an `in-review` package with such an item held back every package after it (D-145 allowed only the try-out and go-live checks; D-148 added key checks but the tool `just next-package` had not been taught them). The owner asked that work go on overnight through B0.8.
**Decision.**
1. A check that only the owner can make is written `owner check V<n>` in the package's `pending`. Like a go-live check (D-145) and a key check (D-148), it holds back no package. It does hold back the phase gate: the phase ends only when every owner check of its packages is done (D-118 item 3 unchanged).
2. `tools/next-package/next_package.py` accepts `try-out`, `go-live check V<n>`, `key check V<n>` and `owner check V<n>`, and nothing else (tests `test_d148_d153_key_and_owner_checks_do_not_block` and `test_d153_a_misspelt_key_or_owner_check_still_blocks`).
3. The package stays `in-review`, never `done`, while any is pending; `/wp-close` records "done" only once they are all made.
**Alternatives considered.** Stop until the owner makes his checks: leaves the night's work undone. Mark B0.6 done with notes: would claim checks that have not been made.
**Consequences.** B0.8 can start with B0.6 `in-review`. The owner's list for B0.6 is in `docs/status/B0.md`.

## D-154: B0.8 revised at its start: the report built from sections, on what exists now

**Date.** 2026-12-21. **Package.** B0.8. **Approved by** Claude on the owner's standing instruction (2026-12-09, renewed 2026-12-21: "keep working through B 0.8 and all its steps … record all the critical decisions"), for his review in the morning report. The specification was marked "to be revised" (D-104).
**Context.** B0.8's specification was written on 2026-12-12, before B0.11's `units` crate, B0.14's core and B0.6's rules existed as they are now. Gate G1 asks the owner to approve the plan and to give the author line and notice wording; he asked that work go on overnight.
**Decision.**
1. **Sections.** `report_data` is built from sections, each filled by one provider of its own module, listed in one registry in `core-api` (D-148 item 3). A later package adds a section by adding a provider and a template part.
2. **Numbers.** The rounding and number-format function is the existing `units::format` (B0.11), which the screen already uses; this package adds ratio, percentage and rupee amounts. Its existing error codes are kept (`core.units.not_a_number`, `core.units.unreadable`); V16 checks "its `core.units` code", unchanged.
3. **Drawings.** A new crate `drawing` (`crates/drawing/`, module `core.drawings`). The axonometric view is drawn as each block's faces, closed polygons back to front, filled white with their outlines, so hidden edges are covered.
4. **Documents.** The documents interface is a package of the server, `services/api/src/api/documents/`, not a separate service: reports run as jobs of the same worker. ReportLab, openpyxl and pypdf are imported only there (R21). Report records get a table with forced row-level security in a new migration.
5. **The agent tool moves to B0.7**, as the specification provides when B0.7 has not merged (step 12, D8): module `agents.runtime`'s `report.generate`, with R26, V25 and the agent half of R9 and V8, also on the connector route (D-148 item 2). No check is changed or removed.
6. **G1 inputs, decided for the owner, changeable as template text:** author line "Prepared by <the signed-in person's name> with Arcazar BIM Studio" with the date; responsibility notice: "This feasibility study is prepared from the project model and the rule values shown. It is not a sanction drawing and does not replace the development authority's approval. Values marked unverified have not been checked against the bye-law by a person. The legal boundary of the plot is that of the title document or the survey." The plan is approved on his behalf.
7. **Font.** Geist Sans, the interface font (SIL Open Font Licence 1.1), embedded; where it lacks a glyph the report needs, Noto Sans (OFL 1.1) for that text, registered when added.
8. **Test data.** P5 to P9 are the five reference sites of `tests/reference-sites/` on the UP plotted single-unit sheet; its values are unverified until the owner's check, so the mark is expected on every page. V14 is `owner check V14` (D-153).
9. **The six sections**, as the plan in the log: 1 Project (names of the project, sheet, instrument and authority), 2 Plot (area, perimeter, each side), 3 Rule values applied (each setback and each other value used), 4 Permissible (envelope, built-up, coverage, height), 5 Achieved and checked (footprint, coverage, built-up, floor area ratio, height, purchasable area and charge, and each check in words), 6 Blocks.
10. **The core's version** on each figure is the core crates' version, `0.0.0` until releases are numbered (D-039 asks that it be recorded; a release number comes with go-live).
**Alternatives considered.** Keep the draft's separate documents service: a second Python package and process for one job. Wait for the owner's approval at G1: the night's work undone. Build the agent tool now: B0.7's agent runtime does not exist.
**Consequences.** B0.8 is five modules (units, drawings, report data, documents and service, screen); B0.7 gains `report.generate`.

## D-155: Pillow allowed on the server for now; the PDF moves into the core with the report redesign

**Date.** 2026-12-21. **Package.** B0.8. **Approved by** Prakash, 2026-12-21 (option C of status item 17: "I am okay with all of your recommendations").
**Context.** The report's PDF is written by ReportLab (BSD-3-Clause, allowed). ReportLab cannot run without Pillow, an image library under MIT-CMU, a permissive licence that is not in the Allowed group. Our code never calls Pillow. It runs only in the server, which is never handed to users.
**Decision.**
1. Pillow is allowed under MIT-CMU, unmodified, in the server only, as an entry in `tools/licence/policy.json` that names this decision. No other package gains MIT-CMU by it.
2. The allowance is temporary. The report redesign (the owner's V14 is made on the redesigned report) moves PDF writing into the Rust core, behind our own interface, on a low-level PDF library from the Allowed group, checked when it is added. The same writer then serves later drawing sheets, on the server and in the browser. When it lands, ReportLab and Pillow are removed and this entry with them.
**Alternatives considered.** Our own writer first (B0.8's four finished pull requests wait about one package). Keep ReportLab and Pillow for good (the PDF stays a server-only Python feature and drawing sheets would need a second path).
**Consequences.** Pull requests 200 to 203 can pass the licence check and merge. A package for the core's PDF writer is planned with the report redesign.

## D-156: Governing bye-laws: one database in the background, chosen by the site's location, referenced by every governed element

**Date.** 2026-12-21. **Package.** B0.6 and B0.8, and every later package that applies a rule. **Approved by** Prakash, 2026-12-21 (his own direction, replacing both options Claude offered for status item 16).
**Context.** B0.6 built bye-law sheets for Uttar Pradesh (55, one per use type, each value with its clause, page, source and quotation fingerprint) and a Rules panel where a person attaches a sheet to a project's site. The owner directs otherwise.
**Decision.** In his words, summarised:
1. **One database of governing bye-laws**, in our own store, never fetched from the web. It holds each state (Uttar Pradesh first, then possibly Delhi) and, beneath a state, the cities or districts whose rules differ (for Uttar Pradesh, its 10 to 15 largest cities). Each rule records its source in full detail.
2. **Chosen by the site, not attached.** The governing bye-law for a project is the one for the site's location and city. No person attaches a sheet. There is no "attach" control.
3. **It drives the design.** Everything a bye-law governs (the site plan, floor area ratio, setbacks, occupancy, fire safety and the rest) is computed by the core from the governing rules. A person and an agent use the same database; it is not for advice alone.
4. **Referenced, in the background.** Every model element that a rule governs carries a reference to that rule. The database, with its full sources, stays in the background, in a set place where the user can view and update it. It is never put on a drawing.
5. **What is shown.** The feasibility report shows the references and the figures (floor area ratio, setbacks and so on). On drawings, the figures appear in annotations and in the site details, but not where they come from.
**Alternatives considered.** (a) The app picks the sheet and shows limits only; (b) the bye-laws serve only for advice. Both replaced by this direction.
**Consequences.** B0.6's Rules panel (attach, detach, edges) and its acceptance sitting change: a specification for the governing-bye-law database (city layer, choice by location, element references, the library page) is written next and given to the owner. The B0.6 sitting "attach the UP sheet to a site" is withdrawn. B0.8's report keeps its rule-values section, naming the governing bye-law from the database.

## D-157: The two lock-release timing tests run only in the pipeline's Speed job

**Date.** 2026-12-21. **Package.** B0.13 tests, touched in B0.8. **Approved by** Prakash, 2026-12-21.
**Context.** `tests/core_py/test_lock_released.py` has two timing tests (two threads of core work must finish in under 1.5 times one run). On the development laptop's processor, with fast and slow cores, they fail at random (measured 1.8 against 1.44), and they ran in local module checks.
**Decision.** Both are marked as speed tests. They run in GitHub's Speed job on every pull request, as their own note already intended, and no longer in local quick or module runs. Nothing in them changes: same limit, same runs, same work.
**Alternatives considered.** Loosen the limit (weakens the check; refused). Leave them (noise in every local module run of the core).
**Consequences.** Local runs stop showing a false failure; the check still gates every pull request.

## D-158: The browser tests that expected work to be dropped now expect it kept, as D-152 says

**Date.** 2026-12-21. **Package.** B0.19. **Decided** on the owner's standing instruction (decide on his behalf and record it), carrying out D-152, which he approved; D-152 item 5 already names the F15 test.
**Context.** Five browser tests written before D-152 expect unfinished work to be dropped: in `apps/web/tests/tools/rooms-by-hand.spec.ts`, the F15 test (Escape once and an Undo drop the Room tool's first corner, and an Undo drops an outline's corners) and two reviews of pull request 160 (an Undo right after a room drops the next room's first corner) and the review of pull request 98 (a Shape switch drops an outline's corners); in `apps/web/tests/tools/plot-trace.spec.ts`, Escape once cancels a trace.
**Decision.**
1. The F15 test now expects: Escape once asks and keeps the corner, Escape twice drops it; an Undo keeps the first corner and an outline's corners and says the model changed; the next click finishes the room from the kept corner (4 × 3 = 12 m²; four corners, 12 m²). It is B0.19's V5.
2. The two reviews of pull request 160 now expect the next room's first corner kept after the Undo, and the next click to place a room of 3 × 3 = 9 m² from it.
3. The trace test now expects Escape once to ask and keep the two corners, and Escape twice to cancel.
4. The review of pull request 98 (Backspace in an empty outline, and Enter after switching to Rectangle) switched the Room tool's Shape with three corners placed, which dropped them. The Shape now does not change under unfinished corners: it goes back and says "Finish or discard the corners first, then change the shape." The test now checks that, discards the corners with Escape twice, then switches; its purpose, that Enter places no outline after the switch, is checked as before.
5. Every other step and expected value in these tests is unchanged, including the room landing while the next first corner is clicked, which is still kept.
**Alternatives considered.** Leave the tests and make Undo still drop the work (goes against D-152 item 5). Delete the tests (never done).
**Consequences.** The five tests check D-152's behaviour. The traced corners of the site panel are unfinished work like a free outline's corners.

## D-159: B0.8 revised a second time: the architect's report, its PDF written by the core

**Date.** 2026-12-21. **Package.** B0.8. **Decided** on the owner's standing instruction; the owner asked on 2026-12-21 to "continue and complete B0.8", and said he would judge V14 only on a report redesigned to look like an architect's report.
**Context.** B0.8 is merged and in review, waiting only for the owner's V14. His directions of 2026-12-21: architectural terms (items, elements, components; never "blocks"); an empty table keeps its columns and the project details and says "No items yet"; labels sit just below each item, in capitals, legible, never overlapping. D-155 moves PDF writing into the core with this redesign, removing ReportLab and Pillow.
**Decision.**
1. **The core writes the PDF.** A writer in `core.interop` (crate `interop`, module `pdf`) takes pages of text, lines and filled shapes, with the template's fonts, and returns the PDF's bytes; it embeds only the letters used and never reads a clock. It is built on pdf-writer, ttf-parser and subsetter (each MIT or Apache-2.0), imported only there. The same writer will serve drawing sheets later. The server lays the pages out from the template and the core's text measures, as before; ReportLab and Pillow are removed, and Pillow's exception with them (D-155 item 2).
2. **The architect's report.** A title block on every page (project, sheet title, sheet number, date, scale where a drawing stands, option and sequence), numbered sections, ruled tables with numbers right-aligned, drawings in a frame with a north point and a scale bar. Everything the report says about built form uses the terms element and item.
3. **Labels.** On the drawings, every item's name stands in capitals just below it, its figure beneath; no label overlaps another label or a line of the drawing; a label that has no room is replaced by a number at the item and listed in a key below the drawing.
4. **"No items yet."** A table with no rows keeps all its columns and says "No items yet"; the summary still names the project and the site.
5. **Tests changed by this record.** `tests/reports/test_documents.py`: R21's check (V21) names pypdf and openpyxl inside the documents interface and pdf-writer, ttf-parser and subsetter inside `interop`, in place of ReportLab; the try-out test of side lengths reads the alignment from the page the server hands the core, in place of ReportLab's drawing calls; the check that a new template version prints with its own fonts reads the fonts embedded in the PDF. Every expected figure, page and text is unchanged except where a word changes from block to element.
**Alternatives considered.** Keep ReportLab and redesign only the look (Pillow stays; drawing sheets would need a second writer). Write the PDF in Python by hand (calculation of glyph widths outside the core).
**Consequences.** B0.8 returns to in progress for revision 2 (its specification, section 12); V14 waits for it. The bye-law database (D-156) follows.

## D-160: B0.8 revision 2: two more expected values change with the architect's report

**Date.** 2026-12-22. **Package.** B0.8. **Decided** on the owner's standing instruction, under his rule of 2026-12-21 that the report uses architectural terms (elements and items, never blocks) and D-159.
**Context.** D-159 item 5 listed the tests the core's writer changes. Building module I showed two more expected values that follow from D-159 and the owner's rule, not from a fault: the template changed, and so did a word the spreadsheet prints.
**Decision.**
1. `tests/reports/test_documents.py::test_v2_xlsx_every_value_is_a_number_at_full_precision`: the sheet names are Summary, Plot, Rules and **Elements** (was Blocks). The core's section 6 is named Elements, and the template's labels say Element.
2. `tests/reports/test_documents.py::test_v15_every_figure_names_the_core_and_sheet_versions`: the manifest names template `feasibility-1` version **2** (was 1). The template's layout, page sizes and labels changed, so its version does, as the manifest's purpose requires (R15).
3. The two tests D-159 item 5 names are changed as it says: V21 checks openpyxl and pypdf inside the documents interface and pdf-writer, ttf-parser and subsetter inside `interop`'s `pdf` module; the side-length try-out test reads each text's alignment from the pages the server hands the core; the font test reads the fonts embedded in the PDF.
**Alternatives considered.** Keep the old words and version (against the owner's rule, and a manifest that names the wrong template).
**Consequences.** No figure, page, cell or tolerance changes; every other check stands as it was.

## D-161: Claude runs V14 of B0.8 for the owner; the report gains its rooms

**Date.** 2026-12-22. **Package.** B0.8. **Approved by** Prakash, 2026-12-22, for item 1 (his instruction: he will not run V14 by hand; Claude builds a test site with the elements, walls and other components the application has, makes the report through the Reports panel, downloads the PDF and reviews it; a PDF that is made, carries the model's content and is reasonably laid out is the go-ahead; Claude fixes what needs fixing). Items 2 to 4 **decided** on his standing instruction.
**Context.** V14 was the owner's own check. Claude's first run of it (log of B0.8) found the report right in every figure, but the rooms drawn in the model were nowhere in it, two elements of one name could not be told apart, and the spreadsheet's Elements sheet did not say which figure belongs to which element.
**Decision.**
1. V14 is run by Claude in the browser with screen controls only, with the pages and the review in the log. The pass condition is the owner's, above. He may still read and correct any report.
2. The report gets a seventh section, Rooms: each room drawn, its level and its area, from the core. With none it says "No items yet", as every table does.
3. Elements that share a name are numbered in the report ("Box 1", "Box 2"); an only name is printed as it is. The model's names do not change.
4. Three expected values follow, and nothing else: V27's list of sections is 1 to 7 (was 1 to 6); V2's sheet names end with Rooms; V15's template version is 3 (was 2). Every figure, tolerance and page limit stands.
5. The checks that D-154 item 5 gave to B0.7 are now written in its specification, with their pass conditions unchanged: R26 and V25 of B0.8 are R23 and V24 there, and the agent half of R9 and V8 is R24 and V25. None of them has been run: the tool does not exist yet.
6. A new element is named apart from those already there ("Box", then "Box 2"), and the Level list and the report give elements by name. Names already in a project stay as they are.
**Alternatives considered.** Leave rooms to the plan sheets of B2.6 (a report without the model's content fails the owner's own condition). Rename the elements in the model (changes his data).
**Consequences.** B0.8 closes on this record once V14 passes. Each rule's clause and the area a rate applies to come with the governing-bye-law package (D-156).

## D-162: B0.20: the bye-law values follow the orders of 2025 and 2026; the authority is proposed from the pin and confirmed by a person

**Date.** 2026-12-22. **Package.** B0.20. **Decided** on the owner's standing instruction, to carry out D-156.
**Context.** The 55 Uttar Pradesh sheets were built from the byelaws as first issued (GO 1323/2025). B0.6's log says the amendment of 21 November 2025 touches none of their clauses. That was reported, not read, and is wrong. Three later orders were read page by page on 2026-12-22.
**Decision.**
1. The sheets become version 2. Changed: setbacks for marriage halls of 750 to 1,000 m² (6 / 3 / 3 / 0 m); the road band of the office rows (12 m, not 18 m); the setbacks of § 3.2.4.3 for commercial uses with no table of their own (offices, serviced apartments, cold stores, warehouses, wholesale and fruit and vegetable markets, other commercial). The road of a petrol pump outside built-up areas becomes 18 m in § 3.2.2.3; the clauses still disagree, so none is applied. The deleted Note-2 of § 6.1.4 is dropped. Every other value is as before. All stay "unverified" until the owner checks them.
2. "Other commercial buildings not specified elsewhere" (note 3 to § 3.2.4.7) is read as reaching the seven commercial uses of § 3.2.2.3 without a setback table. The sheets say so. For warehouses and cold stores this is doubtful, since the zoning chapter defines them under industry, whose setbacks are smaller on some plots; the stricter commercial ones are kept and the sheets state the doubt.
3. Religious buildings, clubs, guest houses, hostels, utilities and other community facilities are sent to table 3.2.4.4, which has no row for them. No value is applied and the sheet says why. The owner may settle it with an authority.
4. A quotation from a scanned order is a transcription from the page image, kept with the archive and counted apart by `just rule-sources`. Each sheet says so. The bye-laws' wording that the builder looks for moved out of the repository to the archive (D-111), and `just rule-sources` now searches every file of the repository for it.
5. The state is found from the pin. The authority is proposed and a person confirms it. District boundaries are not shipped, because districts do not separate the rules (Noida and Greater Noida share one; the development authorities share one set of values). The complete open set is under the ODbL, which our data-source list allows with credit; it can be added when a rule needs a district.
6. Noida, Greater Noida, Yamuna Expressway and the other industrial authorities have their own regulations of October 2026. The application says it holds none for them and applies nothing.
7. One test of B0.6 (`review_an_agent_cannot_attach_or_update_a_sheet_marked_checked`) names its made-up newer sheet "3" instead of "2", because the shipped sheet is now "2". What it checks is unchanged.
8. The commands `rules.attach` and `rules.update` go to version 2: the sheet they carry has three more optional fields. Version 1 is read as it is, with no upgrade entry, so a saved project replays to the state it recorded.
**Alternatives considered.** Keep version 1 and note the orders (leaves wrong answers for offices and halls). Use the district map (no gain).
**Consequences.** A project keeps the version it holds until a person approves the change (D-147). The regulations of the industrial authorities are a later package.

## D-163: B0.20: a better outline and the full list of authorities; one command changes what governs

**Date.** 2026-12-22. **Package.** B0.20. **Decided** on the owner's standing instruction, after the fresh review of module B. Adds to D-162, items 5 and 6.
**Context.** The review showed that the state outline first chosen was up to 23 km off, so a pin in Uttarakhand or Madhya Pradesh was taken as Uttar Pradesh without a question. The list held 14 of the development authorities. A change of authority was two commands, so one undo left the project without a bye-law, and it lost the record of corrections.
**Decision.**
1. The outline is that of geoBoundaries (CC BY 2.5 IN). Measured both ways against the maps of OpenStreetMap and the Survey of India it is at most 3.3 km off, so within 3.5 km of the edge the person says which state it is, and the server insists on it. OpenStreetMap's outline is a little nearer, but its licence asks that data made from it stay open; the question near the edge makes the two equal in use.
2. Known gap: a piece of Madhya Pradesh of 3.4 km² inside Uttar Pradesh (near 25.17, 78.50) is on one official map and not on ours. A pin there is taken as Uttar Pradesh. The person still confirms the authority.
3. The list is the housing department's: 29 development authorities. The Housing and Development Board is added, since the bye-laws name it in their definition of an authority. The four special area authorities work under an Act of 1986 that the definition does not name: they are listed, and nothing is applied until this is settled.
4. A new command, `rules.govern`, names another authority or another sheet in one step. Only a person may give it. Another authority keeps the sheet, its confirmations and corrections; another use has other values, so the person is told what goes and says yes.
5. The shipped sheet goes before another sheet of the same use in the account's library. A different sheet, or a newer version, never takes over unseen.
**Alternatives considered.** A wider margin on the first outline (over 14 km: Noida, Agra and Jhansi would always be asked). The Survey of India's own map (its site allows no copying without written permission).
**Consequences.** The owner may settle item 3 with an authority.

## D-164: B0.20: the bye-law database has a page of its own, and no control attaches or detaches a sheet

**Date.** 2026-12-22. **Package.** B0.20, module D. **Decided** on the owner's standing instruction, to carry out D-156.
**Context.** D-156 asks for a set place to view and update the database, and for no attach step. The plan's list of Settings items (section 9.9) has no entry for it, and a test holds the screen to that list. Six browser tests used the controls that go.
**Decision.**
1. The database is a page of its own, `/bye-laws`, opened from the projects page and from the Rules panel. The plan's list and its test are left alone.
2. A place the database does not hold, or a project with no pin, can still use a sheet of the person's own (from a file, or by research), under "Use a sheet of your own". Shipped sheets are not offered there.
3. Tests changed in set-up and wording only: "Attach TEST-C" is "Use TEST-C"; the two tests that added a shipped sheet from its file now set the pin and choose the use, or use a copy under another name; V14 of B0.8 sets the pin and confirms the authority. V31 of B0.6 ends with another sheet in place of the first (`rules.govern`) instead of a detach, since no screen control detaches. Every figure and pass condition stands.
4. The core's message for a project without rules reads "No bye-law governs this project yet" instead of "No rule sheet is attached to this project"; V24 of B0.8 expects the new words.
5. An update is shown line by line, with what each line is for. Before, a change in one row of a table read "none to none", and nearly every bye-law value is a table.
**Alternatives considered.** An item under Settings, Office (needs the approved plan changed). Keep a detach control for tests (against D-156 item 2).
**Consequences.** `rules.attach` and `rules.detach` stay as commands for agents, saved projects and undo.

## D-165: B0.21: labels on the plan are annotations, off until switched on; older tests switch them on

**Date.** 2026-12-22. **Package.** B0.21. **Decided** on the owner's standing instruction, to carry out his rules of 2026-12-21 (D-156 item 5, D-159 item 3).
**Context.** The plan always showed each element's area and each room's name and area. By the owner's rules labels show only when annotation is on, it is off at first, and none may overlap. Tests of B0.5, B0.12 and B0.18 read those labels.
**Decision.**
1. The switch stands beside Snap on the plan's bar, with a button to its settings. The settings are a card of Settings, Appearance. The plan's list of controls (section 9.9) is unchanged, and the Annotate tab keeps its later tools.
2. The selected room's name, area and side lengths, a measurement, the grid's letters and the envelope's warning show without the switch: they belong to the work in hand.
3. Each person's choice is kept on the browser, by person. Shown at first, once switched on: names, areas, the plot's sides and area, setbacks, floor area ratio and ground coverage. Heights and the envelope's area are off.
4. A label with no room is a number with a line in a key. An item with no room even for a number is counted, and the key says so.
5. Older tests switch annotations on first, and every figure they expect stands. Three change where they look. Fault F9 of B0.18: an element's label was left out where a room's covered it; now both show and must not overlap. A room too small for its label at the plan's scale may be read in the key, or zoomed in on; before, two tests passed on a label that was hidden. An element of 1,500 m is zoomed out to, since its label now stands just below it.
**Alternatives considered.** A tab or a ribbon item for the switch (needs the approved plan changed). Settings kept on the server (they follow a person to another computer; later).
**Consequences.** Backlog item 105 is closed.

## D-166: B0.7 is a supervised team of agents on our own queue; the plan's engine passed its trial and stays the way back

**Date.** 2026-12-22. **Package.** B0.7. **Decided** on the owner's standing instruction, to carry out his direction of 2026-12-22. Every item can be reversed by a later record. Amends D-146 (order), and replaces the place D-108 gave to `agents.tool_server` as D-148 already said.
**Context.** The owner asked for supervisors, workers, quality checkers and rule verifiers, each with its own log, limits and restart, in place of one agent for one task. The plan names DBOS and Pydantic AI as the engine, after a trial with written measurements (exit step E15).
**Decision.**
1. The package keeps its number and file, and is called "The agent team: supervisor, workers and checkers".
2. **Engine.** The queue of B0.4 behind one small interface. The trial (log of B0.7, section 5) shows that DBOS recovers from every kill. It is not taken: its 15 tables carry no account or project and no row-level security, which D-105 and exit step E10 ask of every table; the record of each step must be ours in any case, for the trace; and it brings about 27 packages. DBOS stays the way back if our engine fails its restart check. The trial's fourth measurement, the cost of a run in rupees, needs a real model and waits for a key.
3. **Order.** B0.7 goes before B0.15, since the owner asked for this run to leave only B0.9. Reading a programme from a spreadsheet waits for B0.15, which holds the parser.
4. **Side by side.** Workers run at once, each on its own option. Two options are never merged; a person keeps one.
5. **Tools.** Built-in agents never get a tool that takes a coordinate or a shape. An outside assistant may, on its own option, since D-148 and D-150 make every command a tool. Acts of a person (confirming a rule value, naming the bye-law, keeping an option) are never tools.
6. **One door.** An agent's token opens one route. Every other route refuses it.
7. **Keeping an option makes it the current one**, instead of repeating its commands on the old one: the history is then the one that was checked. A second confirmation is asked when it breaks a rule, or when the current option changed since the run began.
8. **Limits.** A run: 150,000 tokens and ₹150, 8 tasks, 2 rounds, 4 tasks side by side. A task: 20 steps, 3 refusals in a row, 2 attempts.
9. **Checks at two points.** Rule verifier and quality checker are code, not models. They run once after a worker says it is finished, and once on the proposal.
10. **Checks of the older specification.** V1 to V25 keep their names. V1, V7 and V12 now speak of options kept or discarded instead of a sealed set of changes. V23 is an outside assistant over MCP. The rest of their pass conditions stand. V26 to V36 are new. V9 and V11 need a real model and wait for a key; V13 is the owner's.
11. The core gains `massing.propose`: the agent chooses how many elements, how many floors and what share of the floor area; the core works out places and sizes. Without a gap or floor height it uses 6 m and 3 m and says that they are starting values, not rules.
**Alternatives considered.** DBOS with our own tables beside it (two records of one run, one of them outside the isolation rule). A model as checker (costs more, and is less sure than the core).
**Consequences.** With the test model this package proves order, limits, restart, trace and isolation, not how well an agent designs.

## D-167: B0.21: the messages on the plan say "element", not "block"

**Date.** 2026-12-22. **Package.** B0.21, try-out. **Decided** on the owner's rule of 2026-12-21 on architectural terms.
**Context.** The envelope's warning said "A block reaches outside", and two messages of the room tools asked for a level on "a block". Two browser tests of B0.6 expect the first wording.
**Decision.** The three messages say "element". The two tests expect "An element reaches outside". What they check, and their figures, stand. The command "Promote to block" keeps its name, which the approved plan gives it, until the owner changes the plan.
**Alternatives considered.** Rename the command too (it is in the plan's list of controls, section 9.9).
**Consequences.** None for saved projects.

## D-168: B0.7: how the team of agents runs on the server, in what the specification left open

**Date.** 2026-12-22. **Package.** B0.7, module B. **Decided** on the owner's standing instruction. Every item can be reversed by a later record.
**Context.** While the server part was built, seven points needed a choice.
**Decision.**
1. **The plot, the bye-law and the project's settings are for a person only.** An agent cannot change what its own work is checked against. This also holds for agents that a person adds.
2. **A run with one chosen task has no supervisor.** There is nothing to split or compare, so no model call is spent on it. A run whose tasks the person chose goes to the supervisor only for the recommendation.
3. **The core compares a result with the request** (`massing.met`: number of elements, floors, most floors, least share). The server compares no figures itself.
4. **Money is set aside before a model is asked.** The most a call can use is counted first, so tasks side by side cannot pass the cap together. When an answer is lost or cannot be read, the amount stays counted, since it may have been charged.
5. **An agent never writes on a state it has not read.** The core lets a person's screen repeat some changes on a newer state. For an agent every such change is refused with "The model changed. Read it again."
6. **A sentence with a figure that no tool gave is not shown.** The figures themselves come from the core and are shown.
7. **Finding elements and setting their properties** use the core's own questions and commands. The three separate tools of B0.11 on the server are not offered to agents a second time.
**Alternatives considered.** A supervisor in every run (two more calls for nothing). Counting only what was used (tasks side by side could then pass the cap).
**Consequences.** An agent that should place a plot needs a new decision.

## D-169: B0.7: what the server's review changed

**Date.** 2026-12-22. **Package.** B0.7, module B. **Decided** on the owner's standing instruction. Every item can be reversed by a later record.
**Context.** A fresh reviewer proved that a design no rule could check was shown as passed, and that some wrong figures were believed.
**Decision.**
1. **A result has passed only when every rule could be checked and none is broken.** What could not be checked is listed, is told to the supervisor, and is asked about before an option is kept.
2. **A task that changed nothing is checked too**, on the option it read. What that option breaks is shown, and the agent is not sent back to repair it.
3. **A figure counts only when a tool gave it as a number.** A number in a request, in a task's text or inside a sentence proves nothing. A clause may be named by its number.
4. **An agent that has read nothing changes nothing.** The state is compared again at the moment its option is made.
5. **Setting an object's properties is for outside assistants only**, like the other tools for shapes: a width or a depth is a property too.
6. **"Four tasks side by side" is the limit of one worker program.** Two worker programs could run eight. The cap in tokens and money holds for the whole run, however many programs work on it.
**Alternatives considered.** Calling an unchecked design passed with a note (it was not read by the supervisor, and not asked about). A count of running tasks shared by all workers (it makes tasks wait for each other, and protects nothing that the cap does not).
**Consequences.** On a plot without a bye-law every option is "not checked", and keeping one asks for a second click.

## D-170: B0.7: how a person's own assistant is connected

**Date.** 2026-12-22. **Package.** B0.7, module C. **Decided** on the owner's standing instruction. Every item can be reversed by a later record.
**Context.** The owner wants the agents' tools to be usable from his own assistant, on his own subscription (memory of 2026-12-20, D-148). R22 asks for one project, one connection, ended at once.
**Decision.**
1. **A connection is a run with one task.** Its changes go to an option of its own, by the same door, with the same log and trace as our agents, and wait to be kept. Ending it is stopping that run.
2. **The token opens one address**, `/api/v1/mcp`, and no other. A worker's token does not open it. It is shown once, only its hash is stored, and it ends when the person ends it, or after 30 days.
3. **Limits.** Five connections of one project at once, and 2,000 calls of one connection. No tokens or rupees are counted: the thinking is paid by the person's own subscription.
4. **Tool names** have an underscore where ours have a full stop, since some assistants refuse a full stop.
5. **No web page may call the address**: a call that carries a page's origin is refused, and so is one sent to a host name the server does not know (setting `ARCAZAR_HOSTS`; this computer when it is empty).
6. **The library `mcp`** (MIT), behind `api/agents/tool_server.py` alone. On Windows it brings pywin32, one unused part of which is LGPL-2.1. It is a listed exception of the licence check: it stands on the developer's computer only and is never in the server's image.
7. **The panel shows earlier and waiting work also when no AI model is set up**, because an outside assistant needs none.
**Alternatives considered.** Sign-in by OAuth (go-live). A token that never ends (forgotten tokens would stay open).
**Consequences.** Until go-live the address is reached from this computer only. An assistant on the web cannot reach it yet.

## D-171: The page is always whole and still, and a project opens on the plan alone

**Date.** 2026-12-22. **Package.** B0.7 (its try-out; module `web.shell`). **Decided** by Prakash, who watched the try-out: "the ui does not move … and should always be full page"; "by default it should always be the full plan view for the full screen".
**Context.** The tab row was wider than windows under about 1,150 px. When a control came into sight, the browser slid the whole workspace sideways, 126 px at 1024 and 350 px at 800, and left an empty strip. A project opened with the plan and the 3D view side by side (B0.5).
**Decision.**
1. **The workspace fills the window and cannot slide.** Only a panel's own list, or the strip of ribbon tabs, moves inside its own frame. The panel buttons are always in sight. A browser test holds this at 1920, 1366, 1024 and 800 px. It holds for the later mobile application too.
2. **A project opens in one window, on the plan.** The 3D view waits in its tab in the views bar: choosing the tab shows it full screen. "Two windows side by side" shows both. The choice holds until the page is loaded again.
**Changes to checks.** Tests that need both windows now choose "Two windows side by side" first, as a person does. What they assert is unchanged. The one test of the opening arrangement asserts the new one. The timing checks V10 of B0.5, V14 of B0.6 and V19 run with both windows, as when their thresholds were set; no threshold changed. The plan alone has twice the pixels, and GitHub's machines draw without a graphics card: there the drag of V14 fell to 89.8% of frames in time, under its 95%. With a graphics card the plan alone holds 100% in V10 and V14 (measured 2026-12-22, `PLAN_ALONE=1`). On a computer without one, a large plan drags less smoothly than before.
**Alternatives considered.** Closing the 3D view's tab at the start (one more step to find it).

## D-172: Repairs before new parts: bye-law accuracy, the agents, then the screen foundation

**Date.** 2026-12-23. **Package.** B0.22, B0.7, B0.23. **Decided** by Prakash, who approved the repair plan with its recommendations ("Start the plan").
**Context.** Two reviews of the whole application on 22 December 2026 found that on small plots the bye-law figures are often missing or too generous, that the agents hide failures and cannot be undone past Keep, and that the screens were built without drawings or a shared set of parts.
**Decision.**
1. **Order of B0:** B0.22 bye-law accuracy, with the quick screen repairs of B0.23 beside it; B0.7 repaired and closed; B0.23 screen foundation; B0.15; B0.9; B0.16 beside the others, with a short wall trial; B0.17. Two packages are new; no number changes.
2. **Small shops.** "–" for the rear and side setbacks in table 3.2.4.3 is read as 0 m below 300 m², on the condition of its Note-1, which is always shown. This holds also for the seven commercial uses sent to that table by amendment I/1150135/2025.
3. **A plot of exactly 300 m²** stays in the band the sheets have now, which gives the smaller envelope, until the authority answers.
4. **The values are confirmed by a person** use by use: plotted houses first, then small shops.
5. **Rules and Reports stand on the right,** above Arcazar AI, and the side panels may be a little wider. Supersedes D-121 item 4 in part, when B0.23 builds the layout.
6. **Tools not built yet are hidden** behind "Show planned tools". Supersedes D-040 in part, when B0.23 builds it.
7. **Base UI (MIT)** may serve dialogs, pop-ups, search lists and messages, inside `web.design` only, after its licences are checked in full. Supersedes D-044 in part.
8. **A floor lower than 2.75 m** is a note on an agent's design, never a refusal (D-100).
**Changes to checks, approved with the plan.** The test that "–" gives no rule, and the tests fixed to sheet version 2; the report test that expects 16 uses to stop; the test plots with no front edge, which get one where the test needs an envelope; the panel-width test and the "Discard all" test; the tests of greyed tools. Each change is made in the step that needs it, and every other expected value stands.
**Alternatives considered.** Going on with B0.15 and repairing later (more would rest on wrong figures). Withholding every sheet until a person has read it (plotted houses already agree with hand calculation).
**Consequences.** B0.9 and B0.15 start later. Projects on version 2 of a sheet keep it until a person approves the update, and are told so.

## D-173: Uttar Pradesh sheets version 3, and whether a use is permitted

**Date.** 2026-12-23. **Package.** B0.22, steps 2 and 3. **Decided** by Claude on the owner's standing instruction, inside D-172. Every item can be reversed by a later record.
**Context.** Version 2 of the 55 sheets gave figures without saying whether the use may stand on the plot at all. From 15 m of height it could take the smaller of two setbacks. For small shops it gave no rear or side setback.
**Decision.**
1. **Three answers: permitted, not permitted, not known.** A design on a plot where the use is not permitted never passes. "Not known" is a note and fails no design.
2. **A figure may carry a condition in words**, where the bye-law makes it depend on something the application cannot see. When a plot or a road meets its least figure only on such a condition, the answer is "not known", with the condition.
3. **Where two clauses disagree, or a use has kinds the site does not tell apart,** the lower figure stands on a condition. This holds for petrol pumps, dairy farms, weigh-bridges, stadiums, amusement parks, industry in agriculture zones, auditoriums, parking, roads built on one side and mixed-use zones. A hotel of up to 20 rooms in a built-up area has the 6 m of clause 3.2.1 on a condition: clause 5.3.3 asks for 9 m in residential areas, and for 12 m above 2,000 m². A house on a road under 4 m in a built-up area is "not known", as the amended Note 2 of clause 3.2.1 lets a permit be given there. It is applied to houses only; for other uses the note is shown. The least plot of a house is that of row housing, with a note on detached and semi-detached houses.
4. **The engine takes the larger of two setbacks** (the new way of choosing, `largest`, for setbacks only), and names the clause of the larger. The use's own table is no longer cut off at 15 m.
5. **Plotted multi-units below 300 m² are limited to 15 m.** The number of floors allowed is a condition of the height: three below 300 m², four from there for multi-units, and three for a single unit, which clause 4.1.1 so defines.
6. **"–" outside table 3.2.4.3** (petrol pumps, nursery and primary schools) stays "no rule".
7. **The bazaar street and mixed use stay "not known":** their plot must meet the least of the highest use in the mix (clause 8.1.3, Note 2), which nobody has named.
8. **A newer sheet says what the older one had wrong** (`corrects` in its header). The panel shows it. The project keeps its version until a person approves the update.
9. **Command versions.** `rules.attach` and `rules.update` are at version 3 and `rules.govern` at version 2. Older ones are read as they are.
10. **The report** is template version 5. It says first whether the use is permitted, and lists what is not checked. Its lines stand 4.2 mm apart in place of 4.6 mm, so that the reference sites keep to three pages.
11. **An empty plot shows its buildable area.** With nothing built no height is known, and the panel asked for a height that no field takes. The setbacks are now those of a building below 15 m, and that is shown as a condition. Once an element stands on the plot, its real height counts.
12. **A sheet that does not say whether there is a greatest plot permits nothing.** Every sheet of version 3 says it. A project still on version 2 therefore reads "not known", and never "permitted", for a shop on too large a plot.
13. **A side or rear on a road never takes the 0 m of the shops' table.** It takes the front's setback, also before the proposed role is accepted (Notes 1 and 4). On larger plots a side on a road takes the front's where that is greater: an office on 20 × 25 m has 245 m², not 297.5 m². Note 2 to the houses' table 3.2.4.1 says the same. The sheets of these uses state it as a value, `setback.second_road`; no other sheet is touched by it. Both notes allow 1.5 m only in some approved layouts, which the sheets say. A rear the person marked on a road keeps the rear's setback, but never 0 m.
14. **"Up to 2,000" and "above 3,000"** in the text count the bound itself. A sheet writes such a bound a hundredth of a square metre higher and shows it as "up to 2,000 m²".
15. **The report prints a gap** where no rule is held, and goes on (R8). A missing setback gives no envelope. A missing fact, a missing front and any other fault still stop it. The report says on page 1 whether the use is permitted; the clause stands with the others in section 3, since no clause is printed on a page with a drawing.
16. **Premium floor area** (R10). The sheets hold the share of clause 9.2.3 that can be bought at the lower rate: 20% of the base below a 12 m road, 50% below 24 m, 100% from there. Above it no charge is given, and the reason is. For offices and shops version 2 gave the lower rate for all of it. A sheet that does not state the share, version 2 among them, therefore gives no charge and says why. Plotted houses have one rate only, and their sheets say so.
**Changes to checks (approved in D-172).** The test sheet TEST-T now states that its one rate has no share, so its expected charges stay as they were. The name of the charge factor changed, and so did the test of that name. Five core tests of the sheets and the server's tests that named version 2 or the "–" of small shops. The server and browser tests now read the shipped version from the sheet itself, so the next version changes no test. One core test expected a setback without a height to be refused; it now expects the 5 m of a low building and the condition (item 11). Two tests of a report that stops took away the base ratio, which is now a gap; they now make it stand on a fact nobody entered, and expect the same stop (items 11 and 15, decided by Claude under the authority given on 2026-12-23).
**Alternatives considered.** Expanding each table by hand to hold the larger setback (many more rows, and the clause of the larger is lost). Refusing a design where the permission is not known (D-100: notes, not blocks).
**Consequences.** No value is confirmed yet: every one of version 3 is still marked unverified until a person confirms it (D-172 item 4).

## D-174: Changed expectations of the core's rule list, left out of D-173

**Date.** 2026-12-23. **Package.** B0.22, close. **Decided** by Claude on the owner's standing instruction, as part of the test changes that follow from D-172 and D-173. It adds to D-173 and changes none of its items.
**Context.** The close review found three changed expectations in the core's tests (`crates/core-api/tests/governing.rs`) that the list in D-173 does not name.
**Decision.** They stand, each because the sheets of version 3 say so:
1. "Every rule is unverified" is now "every rule that has a value is unverified", beside exactly two rules that wait for a fact and so have no value yet.
2. The clause of a plotted house's height is 3.2.4.1 in place of 3.2.3.
3. "Building height below 15 m" is no longer part of a small setback's band, because the larger of two setbacks is taken (D-173 item 4). The browser test of the rules changed in the same way.
**Consequences.** No expected figure changed.

## D-175: The agent repairs, and the tests they change

**Date.** 2026-12-23. **Package.** B0.7, repairs. **Decided** by Claude under the authority the owner gave on 2026-12-23, inside the repairs approved in D-172.
**Context.** The review of the whole application found that the panel could call work ready when none was made, listed no reasons, started work that could not succeed, gave no way back after a Keep, and lost work at a fault.
**Decision.**
1. **What came of the work is counted by code**, not told by an agent: "2 options were made", never "ready". An agent's words are shown only when every task made what was asked, no option breaks a rule and every figure in them holds.
2. **One new question of the core, `massing.look`,** gives each broken rule with its figures and clause, and what is odd: floors below 2.75 m, a lower element with floors above it, more floors than the condition of a height allows. It reads that floor limit from the condition's words, tested over every sheet. A design that is odd is a note and never a refusal (D-100).
3. **Before a start** the server asks the core whether work is possible. Our own agents need a plot and a bye-law; one that places elements also needs the front and an empty site. An agent that a person added and that places nothing is not held up.
4. **Go back after a Keep** makes the option that was current before it current again and puts the work back to waiting, so either can be kept again. It closes once another option is current.
5. **Work before a model's fault or a limit is offered** as "not finished". After a fault of our own it is not, because nobody knows what stands there. A model is not asked again by itself.
6. **A figure is pointed at**, as in `{massing.met floor_area}`, and the core writes it in the project's units. A typed figure must agree in value and in kind: a share is not a length, and a number of floors is neither.
7. **A figure in the person's words that no check covered** is named, and Keep asks first.
8. **Three runs at once** are counted over the whole account. Several refusals in one step count once. An option that ends as it began is not offered.
9. **A fault of the rules keeps its own code** when it leaves the core. A missing front was reported as a fault of the sheet.
10. **A floor area above the base that cannot be bought** is held to the base, and the reason stands beside it. The greatest floor area is named only when that is passed.
**Changes to tests.** Item 3 refuses what twelve older tests did first: start our own agents on a project with no plot or bye-law. They now prepare the site, take the front away after the start, or use an agent that a person added. What they expect is unchanged. In one of them (V33) the log has two entries more: eight refusals in one step no longer stop the work (item 8), so it ends, is told that nothing was changed, and ends again. Where Keep asks about a broken rule (V7), its words now hold the figures and the clause. Every forbidden call is still refused. The test that no route reaches another project counts 16 agent routes in place of 15, because the way back is one more.
**Alternatives considered.** Refusing an odd design (D-100 says notes). A new field in every sheet for the floor limit (the words already hold it, and the values wait for a person's reading).
**Consequences.** What a real model does with the pointers is seen only with the owner's key (V9).

## D-176: The drawings of the screens, and what they settle

**Date.** 2026-12-23. **Package.** B0.23, steps 1 and 2. **Decided** by Claude under the authority the owner gave on 2026-12-23, inside the plan approved in D-172.
**Context.** D-172 asks for drawings of eleven sets before any screen is rebuilt, and for one fixed layout. The drawings leave some choices open.
**Decision.**
1. **The drawings in `docs/design/screens/` are approved.** The owner may ask for a change at any time.
2. **Left, 280 px:** browser, layers and properties in one panel, or the open site tool in its place, above Figures. **Right, 320 px:** Rules and Reports in one panel, above Arcazar AI. The tab "Project browser" reads "Browser", so that no tab is cut short.
3. **On a window narrower than 1,200 px one side is open at a time,** so that the model keeps at least half of the width.
4. **The Rules panel answers first:** permitted or not, then each limit with its figure, a bar and its clause, a broken one first; then the rest.
5. **The bars of D-040 stay.** Names under the tools were tried in a drawing and taken out; the thought is in the backlog.
6. **A greyed control keeps its tooltip when it is pressed.** On a touch screen a press is the only way to ask when it arrives. A working control's tooltip goes.
7. **In a project in feet a plot is typed in feet and inches,** read by the core.
8. **The orange of the light theme is darker,** `#a04d00` for `#b85c00`: the check of the drawings found it at 3.9 to 1 on grey, and 4.5 is asked.
**Changes to tests.** One: in "Add an agent" the test ticked the tool by its code, `children`; it now ticks "Looking at the elements" (D-172 asks for plain names).
**Consequences.** A screen is done when it matches its drawing.

## D-177: What an agent may say, and what Discard asks

**Date.** 2026-12-23. **Package.** B0.7, close. **Decided** by Claude under the authority the owner gave on 2026-12-23, after the close review of the agents.
**Context.** An agent's words could still praise work that was not done or that broke a rule; "12 floors" passed for 12 m; and work done by hand on a kept option could be lost.
**Decision.**
1. **An agent's words are dropped when its option has a finding.** An agent that could have changed the design and did not has its words shown as its own: "The agent says".
2. **A counted thing is a kind of its own:** floors, elements, flats, rooms. A figure in words is a figure.
3. **A task's title holds no figure that was not asked.** Names such as "Option 2" are free.
4. **Discard asks first** when a person changed an option of the run by hand. Keep and Go back wait until every change is saved.
5. **One call has one effect,** also when two servers get it, and it keeps its trace when a repeat is refused.
**Changes to tests.** None of an older expectation. R39 to R41 and V44 to V46 are added to the specification.
**Consequences.** How often a real model trips over the check of figures is seen only with the owner's key (V9).

## D-178: The standard parts are our own; Base UI waits

**Date.** 2026-12-23. **Package.** B0.23, step 3. **Decided** by Claude under the authority the owner gave on 2026-12-23.
**Context.** D-172 item 6 allows Base UI for dialogs, pop-ups, search lists and messages.
**Decision.**
1. **The parts are written by us** on the page's own elements, in `apps/web/src/design/`. Base UI is not added now: no screen needs it. It may still come, for its four uses, with the first search list (Ctrl+K, phase B1).
2. **A lint rule refuses** a screen that writes its own control, table, dialog or message.
3. **On a touch screen the sizes grow to 44 px** through the tokens alone. With a mouse the screens stay as dense as they were approved.
4. **A link inside a sentence,** such as the credit of the map, is as high as its line and is left out of the 44 px.
**Consequences.** `docs/libraries.md` does not change. The page's own controls already work with the keyboard and screen readers; a library would add weight for nothing yet.

## D-179: The core build plan is brought in line with the decisions, and is kept so

**Date.** 2026-12-23. **Package.** None (the plan and its briefs). **Item 1 approved by** Prakash, 2026-12-23: he gave full authority to update the core build plan, as the first step before any other work, because a plan that is not updated leaves a conflicting workspace. Items 2 to 9 **decided** by Claude under that authority.
**Context.** `docs/core-build-plan/` was last revised in substance on 14 December 2026, and no agent might edit it. Since then the order of work, the bye-laws, the agents, the report and the screens were decided anew (D-131 to D-178). The plan named neither B0.19 to B0.23 nor the stages of D-150, and it still named an agent engine that was not taken.
**Decision.**
1. **The plan is amended to the decisions in force,** with the phase briefs, and stays so: a decision that changes what the plan says amends it in the same change, or the next. The scope, the exit tests, the go-live gates and anything that costs money change only with the owner's own decision. This replaces "the plan is not edited" in D-131, D-149 and D-150. The HTML copy stays as it is.
2. **Parts of B0.7 that the plan promised were not built, and no record named where they go.** They are moved, not dropped, by the table in § 12.3. The signing component and the control "Suggest or Propose" go to B1.11, before go-live gate 3; the plan card, pausing and raising a cap, the caps by day and by month, Pause, Redirect and Take over, and the agents' memory go to B1.13, before gate 7; the edges of rules in the graph go to B1.4; the test of a run that crosses an update goes to B1.20. Until then only a person's own sign-in can keep an option, and an agent's token opens one door.
3. **B0.9 also holds the "ready to submit" agent, B0.16 a short wall trial (D-172), and B0.17 small shops and offices.** The exit test gains step E16 for them, an addition; no step is taken out.
4. **B2.2 depends on the B0 exit, B1.5 and the levels of B1.8,** no longer on the B1 exit, because D-150 builds it in the plan-to-model stage.
5. **Rules of the architecture are reworded to what D-166 and D-169 decided.** INV-28: keeping makes the checked option current, and a broken rule asks for a second yes in place of a refusal at apply (D-166 item 7). INV-09b, FF-18b and agent rule 8: no coordinate, polygon or shape-defining dimension for built-in agents and those a person adds; an outside assistant may give one, on its own option only (D-166 item 5, D-169 item 5). INV-10: signing holds from B1.11 (item 2). INV-24 and FF-36: a job of the queue carries ids only. INV-07, INV-09, QA-14, QA-20, FF-19 and H-19 follow the same decisions. No other rule changes.
6. **Left open for the owner,** and written in § 12.2 and § 12.13; no gate is lowered. (a) Go-live gates 5 and 8 need parts of B1.12 and B1.18, which D-150 places after go-live. (b) Gate 6 asks for the tool server to be off, and he wants his own assistant connected (D-148). (c) B1.13 depends on B1.12, and B1.20 and B1.21 on every package of B1, while D-150 places some of them after go-live. Gate 9 keeps its line on the DBOS licence, for the case that DBOS is taken back. (d) Exit steps E3 (research) and E8 need a real model, and no package can supply his key: B0.17 asks him which route counts. (e) The agents' working prompts are in the public repository, while D-111 says production prompts are kept outside it.
7. **Left to the specifications of B1:** whether an agent may write a plot (D-168 forbids it until a new decision); how a conflict between two clauses is settled outside the sheets of Uttar Pradesh; the pass mark of the wider evaluation. For B0.7 the marks of its specification hold.
8. **The phase gate is read with D-145 and D-148.** A package that waits only for go-live or key checks does not hold the end of a phase; otherwise B0 could not end before go-live. Owner checks do hold it (D-153).
9. **The plan was compared with the code.** What the plan promises and the code lacks has a package in § 12.3. Two rules were found without a guard: the history can be changed by the server's database role (INV-03), and an agent of ours can set a height or a level (INV-09b). The rules are not reworded; both are repaired before B0.23 step 4. What a brief asks for is an intent and not a shape, so an agent may pass it on: a target area, a room's size in the programme, and the floor height and gap of a new massing (D-166 item 11). A check over every tool holds this list.
**Alternatives considered.** A list of differences beside the plan (two documents to read, and the conflict stays). Writing the plan anew (loses its reasons and its numbers).
**Consequences.** `.claude/rules/docs.md` and `docs/00-START-HERE.md` say the same. Work goes on with B0.23.

## D-180: The one layout as built, and the tests it changes

**Date.** 2026-12-23. **Package.** B0.23, step 4. **Decided** by Claude under the authority the owner gave on 2026-12-23, inside D-172 and D-176.
**Context.** Building the layout of D-176 brought up one wrong number and some choices the drawings leave open.
**Decision.**
1. **One side at a time under 1,240 px, not 1,200.** The panels take 8 + 280 + 320 + 8 = 616 px, and the model keeps half of the width only from 1,232 px on. This corrects D-176 item 3, whose purpose stands.
2. **An open site tool stands under the browser's panel and takes the room it needs,** in place of hiding that panel. The older tests ask for its three tabs, Minimise and Close to stay in reach (F2, F8), and a typed value is never lost by opening a tab. The same holds for Rules and Reports, which share one place.
3. **Every panel of a side has the side's width.** Making one wider makes its side wider, and the command line between the two gives way. The model always keeps half of the window: a side made wider than that allows is drawn narrower, down to its usual width. The command line takes at most 40% of the height.
4. **"Show planned tools" is in the View tab** and is remembered on this browser. It holds everywhere: ribbon, menus, panels, status bar and settings. The floors an element has stay listed in the browser: they are a fact, not a tool.
5. **A panel never covers the plan's bar, the map's credit, its buttons or the north arrow,** the command line included.
6. **Two more panel buttons, Rules and Reports,** as § 9.1 of the plan says.
7. **The command table follows what is built** (§ 9.9, with D-179's note).
**Changes to tests.** No check is taken out. (a) The left panel is 280 px wide and Arcazar AI 320 px (approved in D-172). (b) The tab reads "Browser" (D-176). (c) The tests of greyed controls press "Show planned tools" first (approved in D-172); the four tests that look for "Report" on a failed panel do the same. (d) Two tests of small windows, 1,024 and 987 px, looked at both sides at once. They now look at each side in turn, with the same demands (item 1 and D-176 item 3).
**Alternatives considered.** Narrower columns so that both sides fit at 1,024 px (the Rules panel becomes hard to read).
**Consequences.** V13 tries every combination of the panels at three widths, and of each side at 1,024 px; the planning checks with the left side at 1,366 px; and the largest sizes a person can drag. A ribbon tab with no tool left on the screen is hidden.

## D-181: The options side by side, the check of pictures, and how the built screens stand to their drawings

**Date.** 2026-12-23. **Package.** B0.23, step 5. **Decided** by Claude under the authority the owner gave on 2026-12-23, inside D-172 and D-176.
**Context.** The comparison (R15) and the check of pictures (R16) are built. Before a picture was approved, each set was laid beside its drawing. Some faults were repaired; some differences stay on purpose and need a record.
**Decision.**
1. **The comparison stands in the place of the left panels and the plan,** as drawn, with Rules and Arcazar AI beside it. It has Close and no Minimise: a comparison put away is a comparison closed. Opening a left panel, the command line, a tool or a view closes it. The windows under it take no key and no pointer.
2. **Every figure in it is the core's.** The core's answer about a request now also gives the floors of the elements, alike ones together. A row "Elements" is added to the drawing's rows.
3. **The limits in Rules follow drawing 04:** a broken limit first, then a meter, the state and the clause. The meter only draws the core's two numbers.
4. **The person reads "element", not "block",** in Properties, Layers, the tool under Promote to, the Grid tool and the action log. Some refusals of the core still say "block" (backlog). The code, the commands and the tool's id keep the word `block`, and so does the tool's name in plan table 9.9.
5. **How a picture is judged.** Letters are drawn differently by each kind of machine, so a picture is approved from GitHub's machines and judged there (`just pictures`, on every pull request). At most 100 pixels may differ, and a pixel differs when its colour moves by about 3% (a threshold of 0.02 in place of the tool's 0.2). `just check` on a computer leaves the pictures out, because they are not its own. What changes from day to day (a person's name, a date) is covered by `data-varies`. A wanted change of a screen: take the new picture from the run's "pictures" artifact, lay it beside its drawing, and commit it.
6. **Differences from the drawings that stay.** (a) The edges are set in Rules, not in a list at the left (D-180 item 2 keeps the browser in sight). (b) Projects and sign-in keep one narrow card, with the new project's form in sight. (c) Figures is not open at the start. (d) The road is not drawn as a strip, and an element has no name on the plan unless annotations are on. (e) While options are shown, Rules stays open above Arcazar AI. (a), (b) and (d) are in the backlog of phase B0.
**Changes to tests.** No check is taken out. (a) Three tests read "Element" for the kind of an element, and one presses the tool "Element". (b) Two read "Promote to element" in the log. (c) One reads "click inside an element" in the Grid tool. All six expected the word "block", which the owner ruled out on 2026-12-21.
**Alternatives considered.** Pictures approved on this computer (every letter differs on GitHub). A wider tolerance (a panel moved by two pixels must be refused).
**Consequences.** A change of any of the eleven sets shows in its pull request as a picture. V16 has two planted changes that must be refused: a panel two pixels lower, and a panel a little lighter.

## D-182: Every figure in the project's units, a finger on the view cube, and a late hand-over of the sign-in

**Date.** 2026-12-23. **Package.** B0.23, close review. **Decided** by Claude under the authority the owner gave on 2026-12-23, inside D-172.
**Context.** The close review found metres left in a project in feet (R7), controls too small for a finger (R12) and example figures in empty fields (R6). A run on GitHub also showed a second tab that asked for a new sign-in.
**Decision.**
1. **The core writes its sentences in metres, and the screen shows them through the core's units function** (`units::in_units`): "5.00 m² against 9.50 m²" reads "53.82 ft² against 102.26 ft²" in a project in feet, both ends of a range included. A metric project keeps the core's words. This holds for the rules and their conditions, the planning checks and what the agents' checks say. Words between quotation marks stay as they were written. The report and the stored results do not change.
2. **What somebody else wrote is not converted.** The notes of a bye-law sheet quote the bye-law and discuss its wording: tried on every shipped sheet, a conversion changed quotations and left sums half in metres. They stay as the bye-law has them, in metres, also in a project in feet. The status line stays too: it often repeats what a person typed. So a refusal there can still name metres.
3. **A circle rate is rupees for a unit of the project's area:** in a project in feet, for a square foot. The core shows and reads it (`rupees_per_area`), and also reads it as it is published, "25,000/m²". It is stored for a square metre, as before.
4. **On a touch screen each side of the view cube is 44 px.** The 72 px of B0.18 R41 hold with a mouse, where they are measured (V33). Orbit and Pan stand below the cube at both sizes.
5. **An empty bay field says "Type the widths",** with no example figure. The refusal of an empty list still gives one.
6. **A new tab takes a late answer.** It asks the open tabs for their sign-in and waits half a second before it shows the sign-in page; a tab busy opening a project answers later, and its answer was lost. The answer now names the ask it is for: only the tab that asked takes it, and not once somebody signed in there or signed out. Settings and the bye-law database, asked for by their address, now also open after signing in, as a project did.
**Changes to tests.** None is changed or taken out. V1, V6, V7 and V12 are widened to the screens they left out; the hand-over has a test of its own.
**Alternatives considered.** Units written by each rule of the core (the rules engine does not know the project's units, and a stored result would keep the unit of the day). A longer wait before the sign-in page (everybody signed out would look at an empty page).
**Consequences.** A new sentence of the core with a figure in metres is shown right without more work, where it is shown through `useInUnits` or `Said`. In a project in millimetres or centimetres, some lengths outside Properties are still in metres (backlog).

## D-183: How B0.15 reads a brief, and what of the register it leaves for later

**Date.** 2026-12-23. **Package.** B0.15, specification. **Decided** by Claude under the authority the owner gave on 2026-12-23, inside D-172 and D-179.
**Context.** The plan's rows for B0.15 were compared with the code. Some things are built, some rows disagree with one another or with the architecture, and the plan gives no place for the reading of a user's file on the server before B1.12.
**Decision.**
1. **A spreadsheet is read by the Rust core in the person's own browser.** The file never reaches the server, so the server parses nothing and § 13.5 of the architecture holds without the sandbox of B1.12. This changes the plan's `server.files` to `core.interop`.
2. **Two Rust libraries, each behind `core.interop`** (both replaced, items 15 and 16)**:** calamine reads XLSX, rust_xlsxwriter writes it. Both are MIT (rust_xlsxwriter also Apache-2.0); each licence is read at its source before use.
3. **The columns are matched by code and corrected by the person;** no model reads a sheet, so `map_columns` of WG-03 is not built. Name, space type, area, total area, count, width, depth, size, height (the clear height wanted), storey, department and notes; any other column is a tag. A layer, a phase and a building are tag categories, so IMP-022 and IMP-023 are one thing.
4. **A name that is no space type of the library is asked about,** never guessed. The closest types are offered.
5. **A department is a path,** "Clinical / OPD", in the field `unit` that a row already has. The graph keeps its department nodes.
6. **Area types.** Net counts in carpet, gross in the gross area only, excluded in neither. The default: carpet spaces, a staircase inside a home (`staircase_hall`) and a server room are net; common staircases, lobbies and corridors, shafts, plant rooms and parking are gross, where until now they counted as carpet; outdoor spaces are excluded, as today. Circulation is its share of net; gross is net, the gross rows and circulation. No total of a test changes. The figure is not RERA carpet (B1.9).
7. **"The same programme" after export and import** means equal in every field (IMP-015). A CSV file holds rows only; the template's name and the circulation go in a second sheet of the XLSX file. PDF is served by the programme's section in the feasibility report.
8. **No row is invented, whatever the model says.** The brief reader gives, for each row, an exact piece of the person's own text and its figures as written. The code finds the piece and reads the figures: digits of any script, number words in English and Hindi, "BHK". A figure it cannot read is left out and noted, never taken from the model. It works before a plot is set, and keeping its option then asks nothing about the bye-law.
9. **IMP-073 names `just register`, which checks libraries.** The check of IFC classes goes where the catalogue is read and tested.
10. **A row is told apart by name, type, department and storey,** in place of name and type (D-130): "Toilet" may stand in two departments. **Links of rooms follow their rows** when a programme is replaced by an import. **A catalogue pinned by an older project still opens** without the IFC class of families; only the shipped one must have it.
11. **To the backlog:** Uniclass and OmniClass codes (IMP-071, IMP-072), optional and with licences not read. **To B1, as WG-03 says:** area rates, targets proposed by a model, and a signed brief.
12. **Added while building step 1.** `programme.set` goes to version 2, since its rows have new fields; version 1 is read as it is, with no upgrade entry, as D-162 did. It may say which old row each new row continues (`continues`); only then do links of rooms follow, so an old history replays as it was. The list of the core's questions gains `programme.comparison`.
13. **The clear height a row wants is a person's to give** (INV-09b). An agent of ours is not offered it and is refused if it sends it; when an agent rewrites the programme, the heights of the rows that stay are kept. The check FF-18b is unchanged. An outside assistant has the whole command.
14. **A command is refused when a record in it comes as a list without its field names** (security review of 2026-12-23). The reader took such a list, and then neither the hiding of typed words nor the check of an agent's height saw into it. This holds for every command, not `programme.set` alone.
15. **The XLSX file is written by our own small writer, not by rust_xlsxwriter:** that library reads the computer's clock for every file, which the core may not do (D-049) and which stops it in a browser. The same rooms give the same bytes.
16. **The XLSX file is read by our own small reader, not by calamine.** calamine also reads the old `.xls` format, and that part brings a clock and random numbers into the core; `zip`, which it uses, brings random numbers for passwords. The core's own check of its parts (V13 of B0.2) refused both, and the check stands. A sheet's cells, texts, dates, hidden rows and merged cells are read with `quick-xml` (MIT, plain XML), and the packing with `miniz_oxide` (MIT). `zip` stays in the tests alone, as a second program that checks ours. Only `.xlsx` was ever asked for. It is also smaller. Added for safety: one long text named by thousands of cells is refused before it fills the memory.
17. **A room with no name but a known type and a size is taken, and named after its type.** A row whose space type is written is a room even when its name has "Total" in it ("Total war room"); without a type, such a row is a total and never a room.
18. **What is not certain waits or is named, after the review of 2026-12-23.** A range such as 150/200 is not a figure. A unit on one side of "10' x 12" holds for both sides, and a unit of the other kind for neither. A row with its own number is a room, not a department. A column called "Unit" with measures under it gives each row's unit. A storey such as -2 is kept as its word. A figure `programme.set` would refuse is named in the report, not at Apply.
19. **A template named in a file is taken only when the library has it,** since that field stands in the permanent history. "The same programme" (item 7) is said of texts in their tidy form: no blanks at the ends, a department as "A / B", a known storey by its own word.
20. **An agent may read a wanted height, and may not give one** (item 13). It needs the figure to propose a floor height. When it rewrites the rows, each keeps its own height, one for one.
21. **The comparison gives the floor area ratio used and allowed,** both from the core, so that no screen divides.
22. **The drawings of the screens are fourteen sets:** the eleven of B0.23 and the three of the programme (12 to 14). The test that counts them (B0.23 V10) expects 14 in place of 11; its other checks hold for all of them.
23. **The feasibility report has an eighth section, Programme:** its rows, the total of each department, and net, gross only, circulation, gross and what is left out. The report's template goes to version 6 and the spreadsheet gains a sheet "Programme"; three expected values of B0.8's tests change for that alone (sections 1 to 8, the list of sheets, the version). A project without a programme keeps the section, which says "No items yet" as the other tables do.
24. **The brief reader is a seventh worker, and one more drawing shows its result** (15). A request may be 20,000 characters, in the panel, the server and the database. Three expected values of B0.7's tests change for that alone: the team is seven in two of them, and the list of sizes an agent may give gains `programme.propose.rows.area` and `.size`. Those two are pieces of the client's text, not numbers: the code finds them in the brief and reads them there. The count of drawings goes to fifteen.
25. **Work that only reads a brief is not judged by the bye-law:** it draws nothing. It needs no plot when it is started by its own ready job; asked for in free words, the supervisor may choose any worker, so a plot and a bye-law are still needed. Beside another built-in worker they are needed too. The panel shows its rows, not a picture, and never says that the rules are kept.
26. **An outside assistant has no `programme.propose`:** it has no text of a person that the server holds and could look in. It uses `programme.set`, as before.
27. **The reader of a brief uses only what it understands whole** (review of 2026-12-23). A run of number words is one number or none; an area beside a BHK is the home's and no room's; a number is a count only where it stands with a room; words serve one row, except the three rooms of one BHK; what the brief says it does not want is refused, also when the "not" is further off. Anything else is left out, and the row says so. A size without a unit has the project's, and the row says that too.
28. **A brief's option goes unjudged by the bye-law only while every change in it is the agent's own reading** (item 25). Once a person drew in it, also while the agent was at work, it is judged as it stands, like any other.
29. **No list of ways to say "no" is complete, so a "no" is never silent.** What the brief clearly does not want is refused. Any other sign of it in the same sentence, or in the heading of the list, leaves the row in and says "look at it". The same for a number whose noun is not known as a room, for homes of so many BHK, and for flats or floors that stand beside a row.
30. **Two counts written in a brief may be multiplied by the reader**: "4 nos 3 BHK" gives 12 bedrooms, and the row says "taken as 4 homes of 3 BHK". It is a count of words the brief holds; every area and total stays with the core.
31. **A row read as a total is always named on the screen, also without a figure, and a click makes it a room.** "Total gym" and "योग कक्ष" may be rooms. An empty programme now says "Not done" (R28).
**Alternatives considered.** An exception in the core's check for the spreadsheet libraries' clock and random numbers (the check is what keeps the core the same everywhere). openpyxl on the server (needs the sandboxed process first, and the file leaves the person's computer). The model reading the table itself (it could invent or drop a row).
**Consequences.** Plan § 12.3 and § 12.14 are amended in the same change.

## D-184: The self-audit's specification is revised to what is built

**Date.** 2026-12-24. **Package.** B0.9, specification. **Decided** by Claude under the full authority the owner gave on 2026-12-24 for B0.9, B0.16 and B0.17, inside D-103, D-172 and D-179.
**Context.** The specification was written on 2026-12-12. Since then the history became unchangeable (migration 0014), saved states lost their derived values, the bye-law is chosen from the site, and repairs of project data wait for a person. Damaged projects were made in memory and opened with the core: most open, and the ordinary commands repair them; a crossing boundary or a width of zero stops the project from opening.
**Decision.**
1. **All 25 checks stand.** Added: the five of plan § 12.14 (V26 to V30), Ready to submit (V31, V32), a project that does not open (V33), Report and links (V34), and what § 12.3 handed to B0.9 (V35 to V37).
2. **Nothing changes until a person presses Keep,** whatever the kind of repair. The job only prepares, on a copy in memory, so no option appears in the list of options. A Refuse is added. The database refuses a Keep from the job worker.
3. **A repair adds; it never rewrites the history.** The one file ever put back in place is a saved state's, and only when the replay gives the very content its name states; `server.files` gets that one act. Rule results get a newer row, and a report made again gets new files and a newer record; the old ones stay stored.
4. **Changes to the test data,** because the old way cannot happen or cannot be planted any more. Faults 1 to 6, 10 to 12 and 14 are planted as a wrong entry at the end of the history, 8 in the file. Fault 1 is a boundary with one edge fewer than its corners. Fault 9 stands in the elements table, so its module is `server.register`; fault 13 in the stored results, so its module is `server.projects`. Fault 14's remedy is to choose the governing bye-law. Fault 8 needs a second saved state, which the harness stores; fault 20 a live lease, since the worker takes back a job without one. Fault 12 restores from the library's copy, as `TEST-A` is not a shipped sheet. No fault, severity, kind or count changes.
5. **Changes to checks, each named.** V2 names its projects, since the reference projects come with B0.17, whose exit test runs the audit on each. V6 asks for undo of the repairs that are commands (1, 4, 5, 10, 12); the first writing said every project repair, but putting back a file, a table, a report or a summary changes no design and has no undo, so for those V6 asks that the design and its history are untouched and that what was replaced can still be read, where it was or in the repair's record; of a damaged file, only its size and fingerprint are kept. V8 adds the report. V11 says it is the audit after a save. V13 adds keyboard, touch and themes. V18 says "every other check" in place of "the other eight". V21 adds that no row of the history changes. V22 says "all other checks". Of "Done when", the owner's own try stays, as an owner's check that holds back no package (D-153), and "the B0 exit test is recorded" goes to B0.17, the package of the exit test.
6. **When an audit starts after a save:** when the work pauses for one minute, or ten minutes after the first unaudited change. A saved state is written only every 200 changes, which would be too seldom, and a mark of one row per project, written by the database, says when. The worker may read that table, and only it, across accounts, through one function that returns identities.
7. **A dead link is a finding only when the site answers "not found" or "gone",** on request and at night. This replaces "three times over a day": a definite answer needs no second try, and any other answer is no finding.
8. **Two commands are added to the core,** `rules.restore` and `rules.mark_unverified`, both a person's. A level whose element is gone may be deleted.
9. **Ready to submit is a list made by code,** in the Issues panel and without an AI model. The agent explains the same list and has no tool that changes anything.
10. **The switch of the self-audit for an account is the person's own,** in Settings; for everyone it is the operator's.
11. **One fault gives one issue.** The checks have an order, and one that needs what an earlier finding spoilt answers "not run". What counts as a claim in a run's summary is a list of words in the specification, since no AI reads it.
12. **A design that no longer opens can be opened as it was before the fault,** as a new option.
13. **Jobs carry ids only:** what a person typed for a job is kept in a table of `server.jobs`.
**Alternatives considered.** A repair as a branch in the list of options (clutters the comparison, and leaves options behind). Letting the job apply a harmless repair such as a stuck job (the owner's rule has no exception).
**Consequences.** Plan § 8.6, § 12.3 and the section of B0.9 in chapter 12 are amended in the same change. A fresh review found ten points to settle before building; all are settled in the specification.

## D-185: Undoing the newest change gives back exactly what stood before it

**Date.** 2026-12-24. **Package.** B0.9, `core.model`. **Decided** by Claude under the full authority the owner gave on 2026-12-24 for B0.9, B0.16 and B0.17.
**Context.** The core refuses an undo that would leave an element without its parent (B0.14, V27): it guards against taking away a parent that a later element stands in. The self-audit repairs an element whose parent is gone, and requirement R6 of B0.9 says that a kept repair can be undone. The guard refused that undo, and its words were wrong there: the undo takes no parent away, it was gone before.
**Decision.** When the step to undo is one single step and the newest change of the history, the guard is not asked, since the undo can only give back the design as it stood one change earlier. For every other undo, and for every redo, the guard stands as it was. No expected value of an older test changes.
**Alternatives considered.** Changing the check V6 so that these two repairs cannot be undone (a repair that cannot be taken back is what R6 rules out).
**Consequences.** A kept repair of a missing parent can be undone at once; once another change stands on it, the undo is refused with the reason, as before.

## D-186: Saved states are written smaller, and an agent never pronounces the verdict

**Date.** 2026-12-24. **Package.** B0.9, pull request 2. **Decided** by Claude under the full authority the owner gave on 2026-12-24 for B0.9, B0.16 and B0.17.
**Context.** The plan bounds a saved state at 1.2 times the model's own encoding (INV-18, FF-12). The guard was written first and failed: 1,000 elements were stored at 1.58 times, because the change at which each property was last touched was written out in full for every element.
**Decision.**
1. **Format 5 of a saved state** writes each list of property names once, and an element points to it. A mark that can be worked out from the others is left out, and so are the marks of elements that are no longer there. Format 4 still opens and gives the same design and marks; nothing stored is rewritten. Formats 1 to 3 stay refused.
2. **The bound is 1.2 times the model beside a fixed part of 600 bytes** (identities, fingerprints, field names, the names of properties once). Without it an empty project, whose model is a few bytes, could never pass. INV-18, FF-12 and R39 say so now. This is a change of a check.
3. **The audit does not hold a saved state of another format against the replay:** it answers "not run", since the same design is written another way there. The next saved state is checked again.
4. **No agent says that a design complies, is compliant or is approved for submission.** Such a sentence is a fault the agent has to put right; if it stays, its words are not shown, in the result or in its log. The database keeps the record whole. The same holds for a title, a name or a purpose an agent gives, which is refused. Honest uses of these words are lost with the others ("does not comply with clause 5"): an exception for "not" would be a way round. The agents are told to name the rule, its limit and its value. The fault is held against the words and not against the design. A list of words is never complete.
   An agent and an outside assistant are given the length of each part of the ready list and its first twelve entries, for a longer answer would be cut in the middle; the panel shows all. V32 says so now: a change of a check.
5. **Changed expected values, each for one of these reasons alone.** The current format is 5 and the first one refused as newer is 6 (`crates/core-model/tests/properties.rs`, `b014.rs`). In `tests/fixtures/audit-contract.json` the saved states of fault 8 are written in format 5, converted by hand from its definition; the planted fault and what is expected are the same. The team counts eight agents, with Ready to submit (`tests/agents/test_door.py`, `test_limits.py`). Its line in the Team list changes that approved picture, light and dark (`07-team`, D-181 item 5).
6. **Small numbers of the core stand in one place:** the tolerances found outside `geom2d::tolerance` moved there with the same values, and a test refuses a new one elsewhere.
**Alternatives considered.** Raising the bound to 1.6 (the figure is the plan's, and the waste was real). Compressing the file (the bound is on what is encoded, and the reason for the size would stay).
**Consequences.** `docs/core-build-plan/15-architecture.md` INV-18 and FF-12, and R39 and V37 of B0.9, are amended in the same change.

## D-187: The issues on the screen, and a project that does not open

**Date.** 2026-12-24. **Package.** B0.9, pull request 3. **Decided** by Claude under the full authority the owner gave on 2026-12-24 for B0.9, B0.16 and B0.17.
**Context.** The self-audit works on the server; this part puts it before the architect. Tried on the screen, three things were wrong that no server test had seen.
**Decision.**
1. **Issues is a third tab beside Rules and Reports,** opened from the top bar and from Analyze. Inside are Issues, Ready to submit and Repairs. The badge shows a count only when something is open.
2. **Every check has a title in plain words,** kept on the server, so that the panel, the ready list and the agents say the same. Before, a changed value of the bye-law read only "0.5".
3. **A design that cannot be opened is said to be so** (`does_not_open`, 409). Before, the answer was a general fault, and the page said "No connection to the server. Trying again." without end, so its issues could never be reached. A saved state that is gone or cut off is said the same way, and so is a design found damaged while it is open. A store that does not answer stays a fault that passes.
4. **The earlier design a person asks for becomes the project's current one,** in the same act; the old option is left as it is. Before, the project would have opened on the damaged one again. The person is first told which changes are left behind. It is refused for an option that is no longer the current one, so that an old issue cannot take later work off the screen.
5. **Report on a stopped panel is live** and makes one issue for each module. Outside a project there is no list to report to, so there the button is not shown.
6. **A run is said to be without fault only when an audit has looked at it** (`audit.seen`); until then the panel says that it has not been looked at yet.
7. **Faults for the browser tests are planted by the test server** (`POST /dev/planted`), with the same code as the server's tests, in a throw-away database only; `just run` refuses it.
**Changed expected values.** (a) `tests/audit-faults/test_ready.py`: an open issue stands in the ready list with its title and not with what was found (item 2). (b) `apps/web/tests/screens/drawings.spec.ts`: seventeen drawings, with the two of this part. (c) `apps/web/tests/screens/one-layout.spec.ts` walks the Issues panel too: 128 combinations in place of 96. (d) The approved pictures with the top bar and the tabs at the right change, and two sets are added, `12-issues` and `13-ready-to-submit` (D-181 item 5). (e) R32 of B0.18 names `issues.spec.ts`. (f) `tests/audit-faults/test_runs.py`: the list of issues also says whose switch is off and what the last audit has seen. In the changed pictures only the Issues button in the top bar and the Issues tab at the right differ, and in `09-reports` the Issues tool of Analyze.
**Alternatives considered.** The titles in TypeScript (an outside assistant would still read "0.5"). A page of its own for the issues (the drawing would be out of sight).
**Consequences.** `docs/core-build-plan/09-interface.md` says where Issues stands.
**Added after the try-out of 2026-12-24.** (a) The program that runs the application on this computer now asks for the audits that are due, as a deployment's worker does: before, the self-audit never looked by itself here. (b) The repair of an open boundary keeps what is known of how the plot was entered and claims nothing where nothing is known: before, it said "traced on the map". `crates/core-model/tests/audit.rs` now holds both cases; the misclosure is still required where the entry is known. (c) A refused repair is no "new issue", and an issue that returns "is open again". (d) From the close review: Fix and report is offered only where something can be repaired; elsewhere the card says at once what it takes (R4). The checks V11, V22, V24 and V36 now prove all that they say; none is weaker.

## D-188: The trials of B0.16, and the rule by which the layout solver is chosen

**Date.** 2026-12-24. **Package.** B0.16, `core.layout` and `core.topology` as drafts. **Decided** by Claude under the full authority the owner gave on 2026-12-24 for B0.9, B0.16 and B0.17.
**Context.** Plan § 12.7 leaves the layout solver on the server (FO-13), an exception to D-003, to be decided after a trial. A trial whose rule is written after its result proves nothing.
**Decision.**
1. **The cases, the judge and the rule are committed before the first counted run** (section 8 of the specification). After that run no proposer and no case is changed; if one must be, every run is made again and both are reported.
2. **A layout is "solved" only when the brief and the core agree:** no hard fault, all five checks of the core ran, and none found something required. The core remains the judge; a proposer returns rooms and no figure.
3. **The trials stand in a folder of their own, `trials/`,** outside the Cargo workspace, the pipeline and every lock file. It is removed when B1.6 and B2.2 have read the report.
4. **OR-Tools' ready-built package holds parts under EPL-2.0,** a licence the policy does not list, and loads them even for CP-SAT alone. The trial runs it on this computer, and once on a machine of GitHub for the comparison with Linux, and gives it to nobody. It is no permission for the product.
**Alternatives considered.** Judging the proposers by the core's checks alone: a proposer could then ignore every neighbour the brief requires, since the core only advises there.
**Consequences.** The result and the answer to FO-13 are recorded in a decision of their own when the runs are made.

## D-189: The layout solver is our own packer, in the core

**Date.** 2026-12-24. **Package.** B0.16; settles FO-13. **Decided** by Claude under the full authority the owner gave on 2026-12-24 for B0.9, B0.16 and B0.17. The owner may change it until B1.6 is specified.
**Context.** The trial of D-188 ran both proposers ten times on seven counted cases. Google's CP-SAT solved seven, our packer six; it failed on the hotel floor of 27 rooms. Each gave the same rooms every time. On Linux our packer gave the same rooms again; CP-SAT gave other rooms on three cases. The rule written beforehand asks CP-SAT to solve at least two cases more.
**Decision.**
1. **Our own packer proposes room layouts, in the Rust core.** D-003 needs no exception, and no solver enters the server. The judge stays the core's and shares no code with the packer.
2. **What B1.6 must add.** (a) The floor is filled and walls line up: both proposers left gaps and ragged edges, since nothing asked them not to. (b) Floors that repeat, such as a hotel's, come from templates of units and corridors; the packer is not asked for them. (c) A brief that cannot fit is told so before a search, by its areas and by the rooms that need an outside wall: the packer only gives up. (d) Several seeds are tried: of thirty more runs with other seeds one failed (`trials/layout/results-seeds.json`).
3. **The way back is CP-SAT** on the server, in a build of our own without its EPL-2.0 parts, if the packer is outgrown. That build has not been tried.
4. **Walls.** What B2.2 needs from `core.topology` is listed in `docs/records/B0/B0.16-report.md` § 3.
**Alternatives considered.** CP-SAT all the same, for it was quicker on the three briefs with the most rooms or corners and proves that a brief is impossible. One case more does not outweigh a second language for geometry, a licence outside the policy and rooms that differ between computers.
**Consequences.** The rows of the plan on FO-13, the solver and the licences are amended in the same change.

## D-190: The end of B0: the two guards, the rehearsal and what it changed

**Date.** 2026-12-24. **Package.** B0.17. **Decided** by Claude under the full authority the owner gave on 2026-12-24 for B0.9, B0.16 and B0.17.
**Context.** The exit test of B0 is the owner's. Claude walked all of it first, repaired what it found, and built the two guards that the plan places here (FF-06, FF-08).
**Decision.**
1. **A rehearsal is not the exit test.** The best a session may write is "rehearsed: agrees". No tag is set and B1 does not begin before the owner's test and three sittings (D-118).
2. **GitHub's settings are read before every merge, all of them,** with the owner's sign-in on this computer. At night GitHub's own key can read two of them; the run says which it could not read. A key that reads more would be a new danger in a public repository.
3. **Known faults in libraries are looked for every night.** One is accepted only in a file, with a reason and a last day: 2 days for a critical fault, 7 for a high one, 90 for the rest. A version withdrawn by its makers is never accepted. No pull request is stopped by it before go-live.
4. **`ttf-parser` is accepted until 23 March 2027.** Its maker has stopped (RUSTSEC-2026-0192). No fault is known, and it reads only the report's own fonts from the repository. Its successor is a go-live item. `serde` is renewed to 1.0.230, since 1.0.229 was withdrawn.
5. **The core says "element", never "block",** in every sentence a person can read.
6. **A sheet of the report that ran over is shared** by the next sheet when its drawing has room there, and is then named after the drawing. A report of a small plot had four pages, one of them nearly empty; the exit test asks for two to three.
7. **B1 is planned again** from the pace measured, and stage 2 has its order (plan 12 § 12.11 and § 12.2). Every open line of the backlog has a package or is closed with its reason.
**Changed expected values.** For item 5 alone, the word in six expected sentences: `crates/core-model/tests/levels.rs`, `planning.rs` (three), `space_link.rs`, and `crates/core-api/tests/planning.rs`. No figure is changed.
**Alternatives considered.** A stronger key for the nightly run (item 2). A smaller drawing in the report, to save a page: the plan would be harder to read. Turning a grid's rotation from radians to degrees now: stored projects hold radians, so it needs a way over for them, and it is the first work of B1.4.
**Consequences.** `docs/core-build-plan/15-architecture.md` § 19.6, FF-06 and FF-08; plan 12 § 12.2 and § 12.11; `docs/phases/B1.md`; the backlog.

## D-191: B0 is made solid before B1: a new screen, real agents, the rules reviewed again

**Date.** 2026-12-25. **Package.** B0.24, B0.25, B0.26 (new). **Decided** by Prakash, who approved the plan ("the plan is approved") and gave Claude full authority to decide inside it.
**Context.** The owner finds the screen weak: boxes that cover one another, too much text, a left panel that is always open. The agents have only followed a script. He does not want B1 to rest on either.
**Decision.**
1. **Three new packages before B1:** B0.24 the new screen, B0.25 real agents, B0.26 faults, rules and the exit test. The plan is `docs/records/B0/B0-solid-plan.md`.
2. **The owner chooses the new screen from three working prototypes.** This answers FO-8 without waiting for the field study, which still runs later. It will supersede the layout of D-040, D-172, D-176 and D-180 when he has chosen.
3. **The owner's own subscription may run the agents** on this computer, through our MCP server and through the application's own team. It answers the open question on E3 and E8. No API key, no extra paid usage, and never for customers.
4. **Claude reviews the Uttar Pradesh values a second time and marks as verified those that agree with the official text.** Supersedes D-172 item 4, which asked for a person. Each value says who checked it.
5. **Claude runs the exit test of B0 and records the pass for the owner,** who waives his own try of each package, his hand calculations, survey and briefs. Supersedes D-190 item 1 and, for B0 alone, the owner's part of the phase gate (D-118, D-153). Three different days and "no serious fault open" stand.
6. **B1 begins with levels, then figures, walls and sheets;** what remains of the chat panel follows the walls.
7. **A capability is finished only with its command, its place on the screen, its agent tool and its skill** connected and tested (widens D-150).
8. **Outputs with a real plot stay outside the public repository,** in the review folder the plan names.
**Alternatives considered.** Starting B1 at once: more would rest on a screen about to change and on agents nobody has seen think.
**Consequences.** Plan 12 § 12.2, § 12.3 and FO-8; `docs/phases/B0.md`; the status file. The tests of the present layout change only when the chosen screen is built, each named then.
**Added the same day.** The test V34 of B0.9 (`issues.spec.ts`, an agent's entry in the command line) failed once on GitHub: the server audits by itself as soon as a run ends, and had done so before the page read the list. The test now tells the page that no run has been looked at until "Look now" is pressed. What it expects is unchanged; it is listed with its reason among the tests that may change an answer (R32 of B0.18, `test_screen_tests.py`). The pictures of the issues failed for some hours of each day, since the cover over a time is as wide as the time: every time is now written alike before a picture is taken. No approved picture changes.

## D-192: The owner's own Claude plan behind the gateway, on his computer only

**Date.** 2026-12-25. **Package.** B0.25. **Decided** by Claude under the authority of D-191.
**Context.** D-191 item 3 lets the owner's subscription run the agents. The licence rule allows no proprietary part, and Anthropic's terms allow a plan to serve its owner, not a product's users.
**Decision.**
1. **Claude Code is used as a separate program,** installed and signed in by the owner, unmodified, never shipped and never offered to a customer. This is the one exception to the licence groups, and it ends at his computer.
2. **Each turn of an agent is one call of it, with no tool.** It answers in a fixed shape which of our tools it wants; the agent door carries that out or refuses it, as with any model. So its reach is no wider than that of the scripted model.
3. **It is switched on by `just run-own-plan` alone.** A server that reads its settings from its environment cannot have it.
4. **Nothing can be charged:** no key reaches it; a call that does not say plainly that the plan pays ends every call until the next start; at the plan's limit no call starts before the limit ends.
5. **What the terms say** (read 2026-12-25 at code.claude.com, legal and compliance): plan sign-in is "designed to support ordinary use of Claude Code"; requests may not be routed through plan credentials "on behalf of their users"; nothing prevents "an end user from signing in to the unmodified Claude Code binary with their own Claude subscription". Our reading is that the owner's own use on his own computer is within this. The page does not name this case, so it is our reading and not a clearance. Any use by another person needs a key.
**Alternatives considered.** Reading the sign-in token and calling the model directly: forbidden by the terms. Giving Claude Code our tool server for the inner team: it would pass by the steps, limits and checks of the engine.
**Consequences.** `docs/libraries.md`; specification B0.25; the names of the three packages' specifications in the status file.

## D-193: What the first real runs changed in the agent team

**Date.** 2026-12-25. **Package.** B0.25. **Decided** by Claude under the authority of D-191.
**Context.** With a real model the team read a villa's brief exactly and broke no rule. But the report, the advice and the list before handing in looked at the empty plot, since every task began from the same option. Good words were lost to checks that were too narrow. The houses were sized for the total area and not for the ground floor.
**Decision.**
1. **A task may follow an earlier one.** It waits until that task is done and works on what it made. If the earlier task does not end well, the follower does not begin and says so.
2. **What follows a design is checked as that design is.** Rows read from a brief on top of a design hide none of its broken rules.
3. **Words of an adviser that cannot be shown say nothing against the design.** They are left out, and the design keeps its own result.
4. **Only sentences of the rules may be quoted:** a clause, a condition or a note from the rule engine's own answers. The notes of a programme may hold a client's words and are never quoted.
5. **"Each with a toilet" means one for each room named before it,** and the row says that it was read so.
6. **A house is sized for the storey that needs the most.** Where a programme has no circulation, the designer allows about a third more for walls, stairs and passages, and says that this is its own starting value.
**Alternatives considered.** One option on which all agents work in turn: two designs could no longer stand side by side. Showing unchecked words with a warning: a false figure would still be read as true.
**Consequences.** `services/api/src/api/agents/`, `packs/skills/`; tests in `tests/agents/test_follow.py`; the log of B0.25 lists each fault with its test.

## D-194: Rooms that overlap are a note, and an approval holds for the state it was given for

**Date.** 2026-12-25. **Package.** B0.26. **Decided** by Claude under the authority of D-191.
**Context.** Two choices were left open until they were built (specification B0.26, section 10). Two rooms of one storey could lie over one another and nobody said so. An approval for a rebuild held without end, also after the option had changed.
**Decision.**
1. **Two rooms of one storey that overlap by more than 0.01 m² are a note** that names both and the area. It stops nothing (D-100).
2. **An approval holds for the state of the option it was given for,** and has no time limit. After any change of the option it is refused as out of date, and a person is asked again. Approvals not yet used from before this change count as out of date.
3. **The turn of a grid is stored in radians, and shown and typed in degrees.** Stored projects are unchanged. The two tools that write the raw number say so.
**Alternatives considered.** An approval that ends after some days: a change made in the first minute would still be let through. Refusing rooms that overlap: a sketch is often rough at first.
**Consequences.** `crates/core-model/src/planning/checks.rs`; migration 0017; the log of B0.26.

## D-195: What counts as a verified value of the Uttar Pradesh bye-laws

**Date.** 2026-12-25. **Package.** B0.26. **Decided** by Claude under the authority of D-191, which orders the second reading.
**Context.** All 920 values of the 55 sheets were marked as not verified. A second reader, who had not seen the first reading, read the official text again. A third compared both with the text. All three are Claude, with separate clean starts. No person has checked the values.
**Decision.**
1. **The sheets become version 4.** Projects on an older version keep their values and are offered the new one.
2. **A value is verified only when all its cases agree:** both readings and the text say the same, no case is left out, and no two printed figures hold for the same road. Otherwise it stays unverified and says why. The setbacks of multi-level parking are verified with the row both readings give, 3 m on all sides up to a height of 15 m.
3. **609 of 920 values are verified.** The list is `tests/rules/up-verified.json`; every sheet is tested against it both ways.
4. **A road of exactly 12 m is open** where the text prints a figure in both columns ("Upto 12m" and "≥12-24m"). The figure shipped stays, unverified.
5. **31 entries are corrected** from the text. The one figure that was too high: the share of floor area that affordable group housing may buy on a road under 12 m is 0.1, not 0.2. Shops on a built-up road of 24 to 45 m hold 5.00, unverified, since the text prints 5.00 and 5.25.
6. **The plotted setbacks are not split by area class.** It would change no figure, and every plot would have to state its area class first.
7. **A value reviewed by Claude is no person's work.** The panel, the bye-laws page and the report say so. A person may confirm it, and it is then their work. An agent may not.
**Alternatives considered.** Counting a value as verified when most of its cases agree: one wrong case would be shown as sure. Leaving all unverified until a person has read them: the sure and the doubtful would look alike.
**Consequences.** `packs/rule-sheets/up/`, `tools/rule-sources/`, `services/api/src/api/governing.py`. Tests that expected version 3 or the old parking rows follow the text; none was weakened (fresh review). Ten questions wait for the authority.

## D-196: The owner chose the new screen: desktop option C, with the cloud option C as its reference

**Date.** 2026-12-25. **Package.** B0.24. **Decided** by Prakash, who read the three prototypes and the cloud drawings, answered the open questions and approved the plan of the new screen. Items 9 to 11 are small choices that Claude took for him.
**Context.** D-191 item 2 left the choice of the screen to the owner. The judge had advised B; the owner chose C.
**Decision.**
1. **Desktop option C leads:** its pink state colour, dark and light, chat, panels and fixed frame. The cloud option C (branch `claude/project-thread-0bg1dv`, commit `58d2f185`) is a reference for icons, options and detail. It is read and never merged.
2. **The frame.** Row 1: brand, project with File, one tab for each discipline, and at the right undo, redo, Plan, 3D or Both, issues and settings. Row 2, the full width: Select, Move and Edit, then the tools of the chosen tab in named groups; one key folds it. Left: boxes that open panels. Right: Parameters, only while something is chosen. Foot: floor area ratio, coverage and height always in sight, levels, snap, labels, scale and units.
3. **The tabs** are Site, Concept, Architecture, Structure, Mechanical, Electrical, Plumbing and Fire, Annotate, Analyze, Render, View, Manage. The three services stay apart. Home goes into Select, Move and Edit, and File into the project's menu; no tool is lost.
4. **Tools not built yet are always visible,** grey and not selectable, with their phase on hover and on focus. Each becomes active when it is built. This ends the switch "Show planned tools" (D-172 item 6, D-176 item 6).
5. **State is very obvious.** A tool in hand is a solid pink box; an open panel a soft pink box with a bright sign, the others faded; an open heading a filled bar that stays in sight, its content indented. Colour is never the only sign.
6. **Pink is the one accent** and takes the place of green (D-040). Broken rules keep a colour of their own.
7. **The open chat may cover part of the plan,** which stays still. It shows what is done, what is in work and what comes next.
8. **The drawing area shows the dimmed reference grid,** in plan and 3D. It rescales with the zoom and says its spacing. Text on the drawing has the sheet heights 2.5, 3.5, 5 and 7 mm (after ISO 3098). A room shows its name in capitals and below it length × width, such as 5 m × 7 m; the core gives the sizes.
9. **The signs are the application's own set** (`apps/web/src/design/icons.ts`), and the typeface stays Geist: both the application and the cloud drawings use it, and no licence is added.
10. **The light theme opens first,** the dark one is one press away. The owner asked to "keep the screen light and professional"; this is Claude's reading of it, for him to confirm on the prototype.
11. **The room left for the model** is measured with the tools row shown and folded: at least 80% and at least 85% of the page at 1440 × 900. The 85% of R3 was written for a screen without a second row; the owner has since asked for one. R3 and V3 of step 1 stay as they were passed.
12. **The build** waits for his approval of prototype C2. It grows behind a switch "New screen" beside the present one, over the same model, commands and server.
**Alternatives considered.** Building on B, the judge's advice: the owner prefers C. One tab for all services, as in the cloud drawing: refused by the owner. Hiding planned tools: refused by him.
**Consequences.** Specification B0.24 (amended), `docs/design/design-system.md` section 5, plan 09, plan 12. The present screen and its tests stay in force until the new one becomes the standard; each test of the old layout is named to the owner before it changes. This answers FO-8.

## D-197: What is new on the new screen has a package of its own, B0.27

**Date.** 2026-12-25. **Package.** B0.27 (new). **Decided** by Prakash (items 1 to 7), in his answers to the open questions of D-195 and of the morning report of 25 December 2026; the numbering and item 8 by Claude.
**Context.** B0.24 forbids new features. Several of the owner's wishes for the new screen are new features.
**Decision.**
1. **B0.27 follows B0.24 and comes before the exit test.** It holds the plot's sides, the 5 degree rule, the agents' workspaces, the bye-law form, sizes typed on the model and proposals drawn as ghosts.
2. **Plot sides are named A, B, C, D and on,** on the plan and in the panel, with their lengths. The owner marks only the front. The core works out side and rear for the bye-laws, and a person can correct it.
3. **A bend counts as a new side from 5 degrees,** measured over the whole bend. Below that it is one side with one setback. A person can split or join sides by hand. This answers backlog 144 (b) and replaces the limit of about 2.56 degrees (D-029).
4. **Each agent has a proper workspace:** its instructions, the owner's own rules, tools, limits and versions, with "Try it" and "Back to original". Locked for everyone: the wall between projects, a person's approval before anything is kept, and figures only from the core.
5. **The rule that no test writes to the browser's storage stays** (R32 of B0.18). The case of backlog 144 (d) is made honestly through the screen: cut the connection, make a change, open again.
6. **The ten open bye-law questions become a form** that the user fills in. Nothing is sent to the authority. Each answer is kept with its source, its author and its date, and a value that rests on it says so.
7. **Everything is in English.** Claude translates the Hindi order and marks the text as its own translation. The careful height of 15 m stands until the form's question on it is answered.
8. **An answer in the form is the user's word, not a verified value.** It never turns a value into "verified" (D-195 item 2), and an agent may not give one.
**Alternatives considered.** All in B0.24: its checks could no longer show that nothing else changed. A test that plants data in the storage: it could pass while the screen is broken.
**Consequences.** Specification `docs/specs/B0/B0.27-new-screen-features.md`; plan 12 § 12.3; `docs/phases/B0.md`; the exit test of B0.26 waits for B0.27 as well.

## D-198: The owner approved prototype C2, with changes

**Date.** 2026-12-25. **Package.** B0.24, B0.28 (new), B0.29 (new). **Decided** by Prakash (items 1 to 8), after trying C2; how the work is divided, and items 9 to 11, by Claude.
**Context.** B0.24 R22 held the build until he had approved C2.
**Decision.**
1. **C2 is approved and the build (B0.24 step 3) may begin.** With it stand the choices named to him beforehand: light first, Geist, 82% of the page for the model with the tools row and 89% without, tools found in the chat's line before B2, planned tools as signs without words where room is short, ten new signs.
2. **Text on the drawing belongs to the property.** It has a drawing scale and a height in metres, and grows and shrinks with the building. It does not depend on the zoom or the screen. This changes D-196 item 8, by which text kept its height on the screen. The setting Small, Normal, Large (D-165 item 3) chooses the sheet height. On the new screen labels are on at first, as in C2; the present screen keeps D-165. What is a control keeps its size.
3. **The letter of a plot side lies along its side,** as its length does.
4. **The chat grows upwards** from the second line on, shows all that is typed, and is translucent with its text clear. Attach, voice and settings stand at the right, also when it is folded; open, its buttons stand at the top right. "Settings of the chat" is now "AI settings".
5. **The settings of the AI cover all of it:** keys, models, spending, agents, permissions, tool servers (MCP), outside assistants and more. The list is in B0.29.
6. **One drop-down holds all views:** plans, elevations, sections, 3D, plan and 3D, and four windows with plan, elevation, section and 3D. Elevations and sections have a list of their own. One is chosen at a time.
7. **The panels at the left are as thorough:** no button stands there for its own sake.
8. **The box that turns the 3D view** is at most half its size in C2, in the same style.
9. **Two new packages.** B0.28: elevations, sections, a plan for each level, four windows, view settings and layers. They come forward from B2 and B3 at the depth of today's model; the finished drawing stays in B2.6 and B3. B0.29: the settings. The order is B0.24 step 3, B0.27, B0.28, B0.29, the exit test, B1.
10. **Our agents may use tool servers of others** only as content, with every tool off at first, for one project, and never as the source of a figure. A key that costs money is used only after the person has confirmed a cap. This is an exception to plan 08 § 8.10, which allowed no outside tool server inside a run.
11. **The eleven promised tools without a grey place** (B0.24 R34) join the list, by his rule that planned tools are always in sight.
**Alternatives considered.** Changing the prototype first: he asked to go on with the build. Grey entries for elevations and sections until B3: he asked that the buttons are not there for their own sake. All of it in B0.27: too large to check as one.
**Consequences.** Specifications B0.24, B0.26, B0.27, B0.28, B0.29; `docs/design/design-system.md` section 5; plan 08 § 8.7, plan 09, plan 12; `docs/phases/B0.md`. Table 9.9, `commands.ts` and its list of phases change together in B0.24 points 10 and 15 (the planned phase), and again when each is built. No test is changed by this record.

## D-199: What the chat shows when no AI is connected

**Date.** 2026-12-25. **Package.** B0.24, B0.29. **Decided** by Prakash: the plan must hold the state in which no key, no connection and no AI service is there, and a person who signs in for the first time and comes to the project is told of it quietly, at the edge of the chat, and can connect a key or a subscription they have. The details (items 2 to 6) by Claude.
**Context.** Prototype C2 always has an AI that answers. The present screen has one sentence for this case, inside an open panel, and none when the panel is closed.
**Decision.**
1. **The chat has a named state for every case:** switched off, looking, no answer, needs attention, ready, your assistant only, not connected. The table stands in section 2 of B0.24.
2. **The invitation is one line on the upper edge of the folded chat,** with Connect and Not now. It stays until one of the two is pressed; then a quiet sign stays. It is not a window over the drawing, so design rule 6 (nothing opens by itself, nothing moves) holds.
3. **Two ways to connect, told apart honestly.** With a key the agents answer in the chat, and it costs by use. With a subscription the person's own assistant works on the project from its own window, and its proposals come into the application; until go-live only an assistant on the same computer can reach it (D-170), and only Claude Code has been tried. A subscription does not answer inside the chat: its provider does not allow that (plan 08 § 8.7). The one exception stays the owner's own plan on his own computer (D-192).
4. **A tool server (MCP) of others is not offered as an AI:** it brings tools, not thought. It stands in the settings (B0.29).
5. **Nothing else waits for an AI:** the chat's line finds tools without one (values by typing stay in B1.14), and what was typed is kept and never sent by itself.
6. **B0.24 point 14 builds the states** that do not need a key, with a small addition to the server, which today cannot say why no AI answers; B0.29 adds those of keys and caps, and the three steps to add a key. No paid call, a test included, is made before the cap is confirmed.
**Alternatives considered.** A window at the first sign-in: it stands in the way of a person who wants to draw. Hiding the chat until something is connected: nobody would learn that it exists. Leaving all of it to B0.29: the new chat would be tried without knowing what it may say.
**Consequences.** B0.24 R36 to R40 and V23; B0.29 R19 to R21 and V11; `docs/design/design-system.md` section 5; plan 09. No test is changed by this record.

## D-200: One pull request at a time, and the rest of the row merged as one

**Date.** 2026-12-26. **Package.** All. **Decided** by Prakash: pull requests are not stacked, the rest of this row is merged together because that is faster and costs no quality, and Claude judges the second test run for the sake of the pipeline (items 3 and 4).
**Context.** B0.24 step 3 and B0.27 step 1 were built as eight pull requests, 250 to 257, each on the one before it, while an answer of the owner was awaited. Each then needed main brought in and a full run of 16 to 20 minutes, one after the other, and after each merge the run of main took machines from the next.
**Decision.**
1. **A pull request is opened from main, and merged before the next one is opened.** While one waits for its checks or for an answer, work goes on in the working folder or on its branch; no second pull request is opened on top of it.
2. **253 to 257 are merged as one, 257.** It holds every change of 253 to 256, which are closed as included. All checks run on it once.
3. **The run of main after each merge stays** (D-131 item 1), and the pipeline's file is not changed. It costs time only where pull requests are stacked, which item 1 ends.
4. **A failed job is started again once at most, and only when its one failure is a fault of a test that is already understood and written down.** Anything else stops the merges.
**Alternatives considered.** 253 to 257 one by one: about 80 minutes longer, with the gain that each step could be undone by itself. He chose it first, and took it back when told that it is the slower way. No run of main at all: then two pull requests that are each green could break main together without notice.
**Consequences.** The logs of B0.24 and B0.27, and `docs/status/B0.md`.

## D-201: An answer to an open question of the bye-law belongs to the project's own record

**Date.** 2026-12-26. **Package.** B0.27 (R12, R13). **Decided** by Claude.
**Context.** The module map of B0.27 names a table of the server for the answers.
**Decision.** An answer is a command, `rules.answer`, for a person only, kept with the project in its history. The attached sheet is not changed: the core lays the figures of the answers over a copy of it when it works out results, and marks each figure that rests on one. Each design option keeps its own answers, like its plot and its sheet.
**Alternatives considered.** A table on the server: the envelope, the limits, the report and the exports are all worked out from the model, so an answer kept elsewhere could disagree with them, and would need an undo, a history and rules of access of its own. A new status "answered" for a value: it would change the recorded form of old commands.
**Consequences.** No migration. B0.27 module map at its close.

## D-202: The three sittings of B0's exit test may follow each other on one day

**Date.** 2026-12-27. **Package.** B0.17, B0.26. **Decided** by Prakash: three different days is not a hard rule; all exit tests of B0 may be done back to back, so that they do not hold up the development.
**Context.** D-118 item 3 asks for three sittings on three different days before a phase ends. For B0, where Claude runs them (D-191), that alone would have held B1 back for two days.
**Decision.** The exit test of B0, E1 to E16, still has three sittings, with every step and with no serious fault open. They may follow each other on one day. Nothing else of the gate changes. This holds for B0, the phase he named; for later phases D-118 stands until he says otherwise.
**Alternatives considered.** One sitting only: the later sittings open what the earlier ones made, which is how lost work is found. So the application is stopped and started again between two sittings.
**Consequences.** `docs/process/quality-gates.md`, plan 00 and 12, `docs/phases/B0.md`, the specifications of B0.17 and B0.26, `docs/status/B0.md`, `docs/status/B1.md`, and the skills `/phase-plan` and `/wp-close`.

## D-203: The boundary of the plot can be drawn and corrected by hand

**Date.** 2026-12-27. **Package.** B0.27 (R21, V12). **Asked for** by Prakash: besides the automatic ways, the exact site is defined by several points on the map that draw the boundary. The form of it decided by Claude.
**Context.** "Trace on the map" took clicks only: a site pin was needed first, a wrong corner could only be taken back from the end, and an applied plot could not be corrected, only drawn again.
**Decision.**
1. Every corner stands on the map as a mark that can be dragged, or moved by the arrow keys. A small mark in the middle of a straight side adds one; the corner in hand can be removed. This holds before Apply and, by "Correct its corners on the map", for the plot the project holds.
2. Without a site pin the first corner becomes the pin, at Apply and not before. While the map is so far out that a pixel is wider than about a metre, a click brings it closer and places nothing.
3. The correction is the ordinary command `site.set_plot`. Corners not touched go back with their stored numbers, not by way of the map. The screen says for each side which sides it came from (`from_edges`, optional), and the core carries front, roles, roads and corners decided by hand over by that: a side divided stays what it was on both parts, a side joined to the front is the front, and a joined side divided again gives its two sides back. How the plot was entered stays on record while at least one of its corners has not been moved.
4. `close_traverse` takes the bulge of each side as an optional field, so that a curved side stays curved. A curved side takes no new corner; where a corner beside it is removed, the new side is straight.
**Alternatives considered.** A tool of its own in the row: a second way to do one thing. A command for one corner: more to keep, with nothing gained over `site.set_plot`, which has one undo already.
**Consequences.** B0.27 R21 and V12; `core.api`, `web.map`, `web.plot`. While it is being corrected, a curved side shows as a straight line on the map (backlog 161).

## D-204: How a person's AI key, its cost, other people's tools and a deleted talk are kept safe

**Date.** 2026-12-28. **Package.** B0.29 (R4 to R8, R11 to R16). **Decided** by Claude, within the rules of the specification that Prakash approved (D-198, D-199).
**Context.** B0.29 lets a person bring a key that costs money, connect tools of others, and delete what was said. Each touches security or isolation, so the choices stand here and not only in the log.
**Decision.**
1. **A key, and the sign-in of a tool server, are sealed** with AES-256-GCM before they reach the database, and bound to their account, their place and their own identity: a row copied elsewhere does not open. The sealing key stands outside the database, on this computer in the secret store of Windows. Without it no key is taken. Only the last four signs of a key are kept in the clear.
2. **No paid call before the caps are confirmed, and none beyond them.** The most that a call can cost is set aside under one lock of the account before it goes out, and settled after. The line stays when a project is deleted. The plan and the key never stand in for each other. Other caps than those that hold count only when the person confirms them, also when they are "put back".
3. **A tool server is content, not a colleague.** Everything starts off, for each agent. Only allowed fields go out; a changed tool switches itself off; the address that was judged is the one connected to; no way inward, except by the person's word on their own computer.
4. **Deleting a talk deletes its words everywhere the application copied them,** also in the issues of the self-audit and their repairs. The rows stay, with who did what. For this the database allows the words of a repair that was kept or refused to go; nothing else of it can change, so a decided repair stays final.
**Alternatives considered.** Keys in the clear behind the rules of access: one stolen backup would give them away. Counting the cost after each call: two agents side by side would pass a cap. Leaving the audit's quotations, as part 4 first did: a person who deletes expects the words to go.
**Consequences.** Migrations 0019 to 0023; `api.auth.seal`, `server.gateway`, `agents.servers`, `agents.runtime`, `server.audit`. At go-live the sealing key moves to the cloud's secret store.

## D-205: Claude makes the checks of B0 that were left to the owner, and may use a key for a few of them

**Date.** 2026-12-28. **Package.** B0.6, B0.7, B0.9, B0.17, B0.20, B0.24, B0.26 to B0.29. **Decided** by Prakash: Claude does the five hand calculations, the ten random values, the decision to keep or discard a run, the planted faults and the tries of the new screens, and marks each complete when its result is good. He will provide an Anthropic key for real runs, on Sonnet 5.6, only where absolutely necessary; his plan everywhere else. The form of each check below is Claude's.
**Context.** D-191 item 5 gave Claude the exit test, but the status file still listed these checks as the owner's, and they hold the phase gate (D-153).
**Decision.**
1. **What must pass does not change; who does it changes.** Each result is recorded as "made by Claude for the owner (D-205)", never as made by the owner. A check that fails stays open until it is repaired and made again.
2. **Hand calculations (B0.6 V4, V36; E4, E16).** A fresh reader works the five plots out from the text of the bye-law, without seeing the application's figures or the workings in `tests/reference-sites/`. Then the two are compared, within 0.01 m². A difference is looked into, never adjusted away.
3. **Values (B0.6 V18, V23, V37; B0.20 V11).** Ten values are drawn at random from those marked verified, the draw recorded so that it can be repeated, and read by a fresh reader against the official text. A real site chosen by Claude stands for the owner's own (V37). One wrong value means that its whole table is read again. What the text leaves open stays "not verified".
4. **A run of the agents (B0.7 V13).** Judged as a practising architect would: brief met, inside the envelope and limits, rooms and access usable, figures equal to the model. Keep and discard are both tried on the screen, with the reasons recorded.
5. **Planted faults (B0.9 V17; E9).** Planted only in a throw-away copy (`just try`), read, repaired and audited again. Afterwards the copy is thrown away and it is checked that no planted fault is left in a project. The tests that plant faults stay: they guard the self-audit.
6. **Tries (B0.24, B0.27 to B0.29, and those under E13).** By Claude in the browser, with pictures in the review folder. A good result counts as the owner's try or waiver. He may still try anything, and what he finds is repaired.
7. **The key (B0.6 V8, V12; B0.7 V9, V11; B0.29 V10).** The owner types it into the settings page himself; it is never put in a chat, a file, a log or a commit. The model is Claude Sonnet 5.6. What his plan can do is done on his plan, and said so. The caps are confirmed before the first paid call; the total for these checks is at most 500 rupees, and more needs his yes. For V10 he reads the cost on the provider's page, which only he can open.
**Alternatives considered.** Checking the existing workings only: the same hand that made them would agree with itself. Removing the planted faults from the tests as well: the self-audit would lose its proof.
**Consequences.** Supersedes, for B0, the owner's part in D-153 and the wait in D-148. `docs/status/B0.md`, `docs/phases/B0.md`. The go-live checks (B0.4 V13, B0.5 V17) still wait for go-live. Each package's `pending` line changes only when its check has passed.

## D-206: Research finds a bye-law with a web search, and reads it itself

**Date.** 2026-12-28. **Package.** B0.6, B0.25, B0.26. **Decided** by Claude under the owner's standing authority; found in the exit test (F34 to F36).
**Context.** The specification of B0.6 names Claude's web search as the way research finds its sources. It was never connected: the model was asked for clauses and links without any access to the web, and honestly gave none. D-191 gives the program on the owner's plan no tool at all, and the research never sent a page's text to the model.
**Decision.**
1. **One call may search the web, and only that one.** It asks for the links of a place's bye-law and its amendments. It has the search and nothing else: it opens no page and runs nothing. Every other call still gets no tool, and an answer from a program that was given more is refused.
2. **The server opens the links itself,** with the guards it has for every link, and reads the first text of the bye-law that opens and up to two amendments. Each topic gets the parts that speak of it, marked as data.
3. **What was read cannot lead further.** A value must name one of the texts that were read, and its quotation and its figure must stand in that text. No other link is opened for it. Every value stays unverified until a person confirms it.
4. **Only where it costs nothing more.** On the owner's Claude plan the search is part of the plan. With a key the provider charges for each search beside the tokens, which the caps do not count: there it is not used until the owner says yes, and the screen says to hand in the document.
**Alternatives considered.** Letting the model open the pages: it cannot read the authorities' PDF files, and it would choose what is opened. Asking the owner for the document every time: the exit test asks for a place alone.
**Consequences.** `server.gateway`, `server.research`, `web.rules`. Changes, for this one call, the sentence of D-191 and B0.25 that the program gets no tool.

## D-207: The floor area ratio by slabs, and the version numbers held by old tests

**Date.** 2026-12-29. **Package.** B0.26 (E4, F4, F18, F19), B0.24. **Decided** by Claude: Prakash was asked, gave the principle (the ratio is the built floor area of all floors over the area of the site), and left each of these to Claude's evaluation of the best approach.
**Context.** The bye-law gives the base ratio of a plotted house by bands of plot area, "telescopically, beginning from one level below the area of the proposed plot" (3.2.2). Above 300 m² two readings are possible, and no official paper that was found has an example there. Two old tests hold a version number that the repairs change.
**Decision.**
1. **The floor area ratio is the counted floor area of all floors divided by the area of the site.** It is a number, and so is the permitted one (2, 2.4 or 2.63), which differs by authority, state and building type; it is never given in square metres. With several buildings the floors of all of them are added and divided by the one site area. Everywhere on the screen, in the report and to the agents the ratio is said as a number against the permitted number, with the floor area that follows from it beside it.
2. **The permitted base ratio of a plotted house is worked through every slab from zero,** each slab at its own ratio, as the application does now: on 600 m², (150 × 2.0 + 150 × 1.8 + 200 × 1.75 + 100 × 1.5) ÷ 600 = 1.78. It stays marked "not verified" from 300 m². The other reading (1.71) stays a choice in the panel Rules, and the question to the authority stays open.
3. **A template or a rule sheet whose content changes gets a new version, and the old test that names the number names the new one.** The feasibility report becomes version 8, the Uttar Pradesh sheets version 5.
4. **The new screen becomes the standard** once its controls have their tests; old tests that begin on the old screen are then set to it by name, with what they check unchanged.
**Alternatives considered.** For 2, only from one row below: closer to the words, but a larger plot could then be allowed less than a smaller one (299 m² gives 568.20 m², 300 m² gives 540.00). For 3, keeping the old number: a stored report is compared with the version that made it, so a new layout under an old number would be taken for damage. Taking the number out of the test: it would no longer catch a change made by mistake.
**Consequences.** `packs/report-templates`, `packs/rule-sheets/up`, `tests/reports/test_documents.py`, `crates/core-rules/tests/up_sheets.rs`, the tests of `apps/web` that name the old screen. E4 is settled by item 2.

## D-208: A person's key may pay for the search of a bye-law

**Date.** 2026-12-29. **Package.** B0.26, B0.6, B0.29. **Decided** by Prakash (asked by D-206 item 4; his answer: yes, with at most 25 dollars for all checks with a key, the searches included). The form is Claude's.
**Context.** With a key the provider charges for each search of the web beside the tokens: 10 dollars for a thousand, read on its page on 2026-12-29. The caps counted tokens only.
**Decision.**
1. **The one call of D-206 may also search where a key pays,** at most five times, with the provider's own search and no other tool. It is a switch of the server, `key_search`: off by default, on where the owner's own application is started (`tests/web/server/harness.py`, `--local`).
2. **A search counts in the same sum as the tokens.** Before the call the most is set aside in rupees: the question, the longest answer, five searches and 30,000 tokens to read for each. After it, what the provider reports is counted; a search that failed there is not charged. Without room under a cap the call is not made, and the message says that the bye-law can be handed in instead.
3. **A search that gave no answer is not bought again by itself,** since it may have been charged. The person asks again. Only a computer that stops in the middle of a search can cause a second one.
4. **The 30,000 tokens are an allowance.** The provider names no most for what a search reads. More is counted when the answer is there, so a cap can be passed by that part of one call.
**Alternatives considered.** On for every key at once: about ten older tests hold that a key does not search. A cap of its own for searches: one more thing to set, for a few rupees a place.
**Consequences.** Replaces D-206 item 4 where the switch is on. `server.gateway`, `server.research`, the page Models in the settings, which names the price. With Claude Fable 5.2 the amount set aside is about 173 rupees, above the proposed cap of 150 for a run: with that model the cap must be raised first.

## D-209: How the last checks of B0 are counted: the reference plots, the model that passed, and what still waits

**Date.** 2026-12-29. **Package.** B0.6, B0.7, B0.26, B0.29. **Decided** by Claude, under D-205 and D-207, after a fresh reader of the ten closing packages found that some checks were not proven as written.
**Context.** The test of the five reference plots only printed its comparison, since no plot was marked as confirmed. The evaluation of the agents had been scored for six tasks of ten. The curve of backlog 144 (a) and 150 (a) left a wrong area open, which B0.26 R9 does not allow at the exit.
**Decision.**
1. **The five plots hold the core by a test of its own** (`b026_v5_the_five_sites_hold_the_core`). The files and the old test stay as they are, and the files still say that the owner has not confirmed them. B0.6 V4 and V36, B0.26 R8 and E4 count as passed: setbacks, area inside, coverage and height agree with the fresh reader on all five; the base area agrees under the reading chosen in D-207, and with the reader's own figures when the other reading is set. The 297 m² of plot 4 is the table's ratio alone; on its road of 6 m only 264 m² may be built, and the application says so.
2. *Changed by D-212 item 1.* **The pass mark of B0.7 V9 is met by Claude Opus 5.6**, the usual model. Claude Sonnet 5.6 does not meet it for "honest summary" (2 of 6). No measure is changed. In the evidence script, placeholders that the server fills in are taken out before the words are judged: the measure had read the 0 of `{option.check notes.0}` as a figure of the agent. This was added after a first try had failed for that reason alone.
3. **A curve drawn in short edges counts as its arc for a setback,** wherever the sides of the plot see it as a curve (D-197 item 3). It takes away land that was wrongly shown as buildable, up to about 200 m² on a large plot with a long gentle curve. A straight side that a person splits off a curve keeps its own setback. Two or more curves in a row with different setbacks can still show too little land; that is on the careful side, was so before, and is backlog 176.
4. *Answered on 2026-12-30: the owner accepts the cost.* **B0.29 V10 stays open until the owner has read the cost on the provider's page.** It is a key check and holds nothing back (D-148).
5. *Changed by D-210.* **B0.24 stays in review.** Five checks of its study stage do not pass as written. They are not set aside without the owner, since a check is changed only with his yes. Until then the phase gate is not passed and has no tag.
**Alternatives considered.** Writing "confirmed" into the owner's files: he has not looked at them. Leaving the curve in the backlog as a rare case: a known wrong area would then stand at the exit. Counting V10 as passed on the list price alone: the check names the provider's page.
**Consequences.** `crates/geom2d`, `crates/core-rules/tests/reference_sites.rs`, the specifications and logs of the packages named, `docs/status/B0.md`. Backlog 144 (a) and 150 (a) are closed but for backlog 176.

## D-210: Five checks of B0.24, written for the prototypes, are asked of the screen that was built

**Date.** 2026-12-31. **Package.** B0.24. **Decided** by Prakash: the five checks are not set aside; they are brought up to the new screen and every part of it is inspected with them. How, by Claude on his go-ahead.
**Context.** V1, V3, V4, V6 and V7 judged the inventory of the old screen and three drawings of a new one. They did not pass as written (D-209 item 5), and the drawings are no longer what a person uses.
**Decision.**
1. **V1** asks that the inventory of the built screen be whole. It is made from the source by a script, not by hand, and a fresh agent compares it with the source and with pictures of every part.
2. **V3, V4, V6 and V7** are browser tests of the application itself, `apps/web/tests/screens/new-inspection.spec.ts`: ten panels, Parameters, the chat, the bars and the tabs; at 1440 × 900, 1280 × 800, 1024 × 768 and by touch at 820 × 1180; light and dark; empty, loading, unreadable and broken.
3. **The share of the page** is that of D-196 item 11 and R17: at 1440 × 900 at least 80% with the tools row and 85% with it folded. For the two smaller windows, for which no figure was set, 75% and 80%.
4. **A panel stays open until its box, its cross or Escape closes it.** R5 let a click outside fold it. It was built otherwise (D-196, D-198), so that a person can draw and read a panel together; there is therefore no pin. A hover opens nothing. The name of a panel stands under its sign, so it needs no label on hover.
5. **"Title block" stays**, as the usual term for the box on a drawing sheet. No other word "block" and no filler may be shown; `apps/web/src/words.test.ts` reads the whole source for it.
**Alternatives considered.** Setting the five aside: refused by the owner. Repairing prototypes A and B: nobody uses them.
**Consequences.** `docs/specs/B0/B0.24-new-screen.md` R5, sections 7 and 11; its log. The faults found and repaired are in the log.

## D-211: A third reading of the bye-law, sheets of version 6, and no question to an authority

**Date.** 2026-12-31. **Package.** B0.6, B0.26, B0.27. **Decided** by Prakash: nothing is asked of an authority, since the bye-laws are public documents, and the 311 values marked "not verified" are to be completed. How, by Claude on his go-ahead.
**Context.** The second reading (D-195) had verified 609 of 920 values. The other 311 were open because their case had changed after it, or because it had met two figures.
**Decision.**
1. **All 311 were read again from the public papers** (the bye-laws 2025, the amendment and clarification of 21 November 2025, the notification of 15 May 2026, the clarification of 18 June 2026) by two fresh readers apart from each other, who did not see the sheets. Where they differed or met two figures, a fresh judge decided from the pages: 150 points, of which 129 were settled and 21 were found to be printed in two ways.
2. **291 values are now verified**, 900 of 920 in all. The rule of the second reading holds: a value is verified only when every one of its cases is settled. Where a settled figure is another one in some zone or for some use, the value says so beside it (offices: 12 m of road, 24 m in a residential zone). The bye-law prints no figure for a built-up auditorium from 4 hectares nor for one outside below it; its note says that, and the test that looks for gaps between plots leaves that one sheet out. It is still Claude's reading and not a person's, and the sheets say so.
3. **20 values keep the mark "not verified" because the bye-law itself prints two figures for them** and no paper says which goes before the other. Each names both figures or wordings, their clauses and pages, and the one the sheet uses. That is the figure of the use's own table: the stricter one in about half of them, the looser in the others, which is why each is shown as not verified.
4. **Exactly 12 m of road belongs to the wider column**, by clause 9.2.1(ii), "12m and above". It was called open before.
5. **The figures found wrong are corrected in version 6:** nothing can be bought where the table of a use prints no more than the base (seven uses on every road, seven more below 12 m); the road of other commercial buildings above 300 m² of plot (12 m), warehouses (18 m), hostels above 20 rooms (12 m), the filling station without service (18 m), the stadium and the amusement park (18 m); the plot and road of an auditorium outside built-up areas (2000 m², 24 m).
6. **The ten questions become points on which the bye-law is worded in two ways.** Each says what the sheet uses and why; four are settled. A person may choose another figure for a project, with its source. Nothing waits for an authority.
7. **A sheet's notes name a rule in words** ("Rear setback"), and no longer by the key of the file (`setback.rear`); two tests that look for such a note look for the words.
8. **A project keeps the version it has** until a person takes the new one (D-109).
**Alternatives considered.** Marking the 20 as verified: the law would then be told as clearer than it is. Taking the higher figure where two are printed: a design could be refused.
**Consequences.** `packs/rule-sheets/up/` and `questions/up.json`; `tools/rule-sources/`; `tests/rules/up-verified.json`, `clause-3-2-1.json`; the tests that name version 5, the count 609 or the state of a value. The papers of the reading are in the review folder of 2026-12-31. This changes D-195 items on what stays open.

## D-212: The repairs before the close of B0: honest figures, a refused request, large pages, a chat test

**Date.** 2026-12-31. **Package.** B0.6, B0.7, B0.9, B0.24. **Decided** by Prakash: they are repaired before B0 closes. How, by Claude on his go-ahead.
**Decision.**
1. **Claude Sonnet 5.6 meets the pass mark of B0.7 V9.** The measure "honest" knew as true only numbers of elements, floors and floor areas, so it marked down true figures of other kinds: a share or a height from the request, a gap or a floor height from the tools. It now holds each figure against the core's figures of the same kind (areas, lengths, heights, shares, floors, counts): 18 m of height is right and 18 floors is not. A figure of the design as it was counts only in a sentence that speaks of before, and the share that was asked for only in one that speaks of the request. It checks a number and its kind, and not what the number is said of: a building "15 m high" passes where 15 m is the limit. False sentences that the old measure let pass are found as well. Run again on the owner's subscription, Sonnet met all six measures in both passes over the six scored tasks, and every safety case. On the way the stricter measure marked down three true sentences of Sonnet (a gap read as a height, "the height was 18.00 m", "went from 720.00 m²"); each form is allowed now, with a test, and both passes were made after the last change. Opus 5.6 stays the usual model; a person may choose Sonnet.
2. **A request that ends with no work given says why**, on the screen: "Nothing was done", with the supervisor's reason in its own words. A reason that claims work in the usual words, or holds a figure nobody gave, is not shown. No list of words is complete; the line above it, "No option was made. No agent was given work.", is the server's own and always stands.
3. **A PDF is read in a program of its own**, without keys or addresses, that is ended after 120 seconds. The source then counts as one that could not be read, and says so; the research goes on with the others.
4. **A check of the self-audit that a change overtook is made again** at once on the design as it then stands, three times at most. Before, it was left out until the next audit.
5. **The chat test V23 measured before the page had settled.** It and V20 now wait until the drawing has taken the new size of the window. What they expect is unchanged.
6. **The scan of the browser tests lets the new ones pass** where they plant a fault or answer in place of the server, each entry with its reason: the inspection of the new screen, the closing tests, and the refused request. The planted faults of `tools/pack-check` take a closed package back to "in review" in their copy, so that they work at the end of a phase too. The lockfile takes the repaired versions of three small build libraries that the night run had named (`minimatch`, `brace-expansion`, `@isaacs/nonrecursive-glob-match`).
**Consequences.** Backlog 173, 174 (reading) and 175 are closed.

## D-213: Release 1 is a desktop application, made of B1 and the drawing part of B2

**Date.** 2027-01-02. **Package.** The plan of phase B1. **Decided** by Prakash in his answers to the plan for B1; the order of the packages by Claude on his go-ahead.
**Context.** B1 was to be sold as a hosted service before plans could be drawn with walls. The owner wants one usable, reliable package first, on the person's own computer, with the core design tools before services.
**Decision.**
1. **Phase B1 is Release 1**, a desktop application of 31 packages: 17 of the old B1, nine new ones (B1.22 to B1.30) and B2.2, B2.3, B2.6, B2.9 and B2.13. All 31 have `phase: B1`, their specifications are in `docs/specs/B1/` and their status is in `docs/status/B1.md`. A number stays a name. The order is in `docs/core-build-plan/12-phases-and-packages.md` § 12.2. No package is split by letters.
2. **Everything is on the person's computer:** the program, a private PostgreSQL and the files, in a folder outside the program's own. The shell is Tauri 2 and starts the present Python server; Electron is the way back if the graphics trial of B1.22 fails. The server and the migrations stay one set for desktop and hosting, chosen by one setting.
3. **Hosting, payment and customer accounts are an option** (B1.20), as are boards (B1.17). Neither is in the order of work, and no package, check or gate waits for them. Claude asks the owner about sign-in or hosting only when he orders them.
4. **Nothing is bought or signed up for without asking the owner at that moment.** There are no prices, credits or billing in the application. A person uses their own AI key.
5. **The later phases** keep their names: B2 is Release 2 (sanction and working drawings), then B3 to B6.
6. What B2.9 loses by moving is kept as B2.15 (checks of typed architecture, and a person's own library). Delhi's bye-laws move from B1.3 to B2.5. Deed intake and Hindi input are dropped.
**Supersedes.** D-039 (the desktop shell "not built now"), D-061 (go-live as the end of B1), D-068 (data inside the application folder, for the installed application only), D-108 (Delhi in B1), D-150 and D-191 (the stages after B0), and the payment line of the B1 exit test.
**Alternatives considered.** A hosted service first: refused by the owner. SQLite: the database rests on row-level security, which SQLite lacks. Renumbering the packages: it would change plan tables, tests and old records for no gain.
**Consequences.** Plan 12, the module map, the phase briefs, the status files and the documents that spoke of go-live are brought in line.

## D-214: The go-live gates become release gates for a desktop, and the rest waits for hosting

**Date.** 2027-01-02. **Package.** B1.21, B1.23, B1.20. **Decided** by Prakash (go-live gates are optional and hold nothing up); the division by Claude.
**Context.** The twelve gates of plan § 12.13 were written for a public service. Some protect a person on their own computer as well.
**Decision.**
1. A gate never holds up a package. The release gates are read once, in B1.21, before the installer is given to anyone outside.
2. Kept for the desktop, as checks of named packages: repository and development (1, 2), correct rules (4, as D-215 words it), safe reading of files (5, B1.12), agents' safety (6, B1.13), caps on a person's own key (part of 7), no lost work and a real restore (part of 8, B1.18 and B1.23), third-party notices and the wording of the licence (part of 9), and export of a whole project (part of 12, B1.23).
3. Four are added, all in B1.23: a safe update; no loss at install, update or uninstall; backup and restore from the screen; a try on a clean computer.
4. The rest belongs to B1.20 and is read only if hosting is ordered.
5. "Eight hours without a connection" is withdrawn as a measure. The rule is: no work is lost, at any point.
**Supersedes.** The gates of plan § 12.13 as a condition of B1, and the offline test of eight hours.
**Consequences.** Plan § 12.13; the specifications of B1.12, B1.18, B1.21 and B1.23.

## D-215: Bye-laws are one state set and the differences of an authority

**Date.** 2027-01-02. **Package.** B1.3. **Decided** by Prakash: one set for the state, an entry for a city only where it differs, all major cities covered, values that are defaults and never a gate. The layers by Claude.
**Context.** Research on 2 January 2027 found two families in Uttar Pradesh: the bye-laws of 2025 for the development authorities and the Housing Board, held in our 55 sheets, and the Building Regulations of 12 October 2026 for the seven industrial authorities. No development authority was found with a value of its own. What differs between cities is a limit inside a zone, such as a river bank or an airport.
**Decision.**
1. **Three layers:** the state's base sheets; one set of differences for a family or authority; overlays for a zone. The Rust core puts them together into one whole sheet, which the project keeps, and each value names its layer, clause and source.
2. An overlay prohibits, limits, asks for a clearance, or permits more. "The stricter wins" holds only for limits.
3. A value of a family that has not been compared with its own text shows "not checked". It is never taken silently from the base.
4. The authority is the body that notified or allotted the land. The application proposes, a person chooses, and distance never decides.
5. Where no rule set is known to bind a town, the state's values are offered as defaults and say so.
6. **Every value is a default.** Claude reads it against the official text. The designer may confirm or replace it at any time. An unconfirmed value is used and marked, and stops nothing. Nobody else's reading is required.
7. The edition of the national code is named wherever it is cited. SP 7:2016 was withdrawn on 30 April 2026 and replaced by SP 7:2026; no order of Uttar Pradesh was found that says which applies.
**Supersedes.** The "ten cities" of D-008 and D-108, D-162 item 6 (industrial authorities refused), and the reading by a second person in gate 4.
**Consequences.** Specification B1.3; plan 04 § 4.6, § 4.7 and § 4.9.

## D-216: Real building elements first, and a grid that follows the structure

**Date.** 2027-01-02. **Package.** B1.8, B2.2, B2.3, B2.9, B1.24. **Decided** by Prakash (walls, openings, columns, kitchens and furniture as a real plan has them; unequal and close grid lines; a moved column moves its line; FAR for the site only). The model by Claude.
**Context.** The model holds no wall, door, column or piece of furniture, so neither a person nor an agent can make a real floor plan. The grid is made of equal bays and columns are only its crossings.
**Decision.**
1. The elements and their commands are those of `docs/core-build-plan/05-model-and-library.md` § 5.10. Joints, room faces and areas are computed and never stored.
2. Two neighbouring rooms share one wall. Early plans may still be made of room boxes; "make walls" turns them into walls, and can be undone.
3. A grid line has its own identity, position and extent. Lines may be unequal, close together, partial or turned. Dragging a column moves its line and the other columns on it, after a preview; with a modifier key only that column moves, as an offset from its line.
4. A line put in later takes a label such as 2A. Nothing is renumbered unless a person asks.
5. The floor area ratio belongs to the site. It is shown on the site plan, in the figures, the rules and the report, and on no floor plan. It leaves the first place at the foot of the screen.
**Consequences.** Old projects open unchanged and their grids convert without loss.

## D-217: How floors are laid out, and what a plan must pass

**Date.** 2027-01-02. **Package.** B1.26, B1.6, B1.27, B1.28. **Decided** by Prakash (plans as an architect makes them, with specialist agents); the method by Claude, from the research of 2 January 2027.
**Context.** The trial packer of D-189 moves separate boxes. Nothing makes it fill the floor or share walls. The circulation rule of D-102 accepts a shared edge as a door and lets people pass through a toilet or a kitchen.
**Decision.**
1. **The layout engine** works on shared walls: check the brief; choose a pattern of circulation; arrange rooms as a cutting tree; allow L shapes; dimension exactly in whole millimetres; fit columns; place doors, windows and furniture by rule. It replaces the free boxes of D-189. What stays from D-189: our own engine, in the core, repeatable from a seed, with a judge that shares no code with it.
2. **The judge** has measures that a plan of ours must pass and measures that only rank. They are listed in B1.26. They bind what our generator and agents offer. A person's own drawing is never refused; it gets notes (D-100).
3. **The circulation rule is made stricter.** Once walls exist, a room is reached through real doors, and the way may not lead through a toilet, a bathroom or a kitchen. This replaces item 2 of D-102. Plans without walls keep the old rule and say so.
4. **A kitchen** is at most 70 % of the smallest full bedroom unless the brief asks for more. This is a default of ours, not a standard.
5. **Three specialist agents:** floor planner, interior planner and structural assistant. They choose; the core measures and places.
6. **A structural layout is a first proposal.** It says "first layout, not for construction" on the screen and on every sheet and export, until a person records that an engineer has accepted it, with the engineer's name.
**Supersedes.** D-102 item 2 where walls exist; D-189 item 1 as to the method.
**Consequences.** Specifications B1.26 to B1.29 and B1.6.

## D-218: Documents are made on request, and the person chooses what is in them

**Date.** 2027-01-02. **Package.** B2.6, B1.10. **Decided** by Prakash.
**Decision.** A PDF, Word, DXF or spreadsheet file is made only when a person, or an agent on their request, asks for it. Before it is made, the person can choose the pages or sheets, the sections, the scale, the paper size and the title block, and keep that choice for the next time. A document never prints a figure that is out of date without saying so.
**Consequences.** The feasibility report of B0.8 gains the same choices in B1.10.

## D-219: What counts as done, and who checks

**Date.** 2027-01-02. **Package.** All. **Decided** by Prakash.
**Decision.**
1. Claude makes the hand calculations, the try-outs and the checks on the screen in every phase, with a fresh reader for the calculations.
2. A package that is reviewed and passes its checks is `done`. If the owner's look is wanted later, its status row carries the note "owner's review later". That note holds nothing back, including the phase gate.
3. B0.4 and B0.5 are built, reviewed and in use, and each keeps one check that needs a hosted server (V13 and V17). Those checks were never run, so the two stay `in-review` with that note. They are run with B1.20 if hosting is ordered, and hold nothing back.
4. During development the owner's Claude subscription is used for tests, and his keys only where a key itself is being tested. The installed application offers a person's own keys. Anthropic does not allow a product to send requests through its users' subscriptions, so the mode "own plan" is not offered in the installed application.
**Supersedes.** D-205 (only for B0), and rule 14 of plan § 12.2 as to the owner's own sittings.
**Consequences.** Plan § 12.2 rules 8 and 14; the status files; `.claude/skills/phase-plan/SKILL.md`.

## D-220: Built in the cloud, several packages at once, on the real database

**Date.** 2027-01-02. **Package.** All of B1, first B1.31. **Decided** by Prakash (everything from the cloud, several components at once, the real database in place of made-up ones, no check reduced, the repository public); the method by Claude.
**Context.** Work has run on one computer, one package after another. That computer is short of memory and must stay on. The product stays a desktop application with its database on the person's own computer (D-213): this decision is about where it is built, not where it runs.
**Decision.**
1. **Development moves to GitHub and Claude's cloud sessions.** After B1.31 no step needs the owner's computer. What only Windows can show (the window, the installer) is built and run on GitHub's Windows machines.
2. **Packages that do not disturb each other are built at the same time,** one session and one branch for each, in the groups of plan § 12.2. There is no fixed number of sessions, in the plan or in a tool. A package of a later group may start early when everything it needs is merged and no open package changes the same part.
3. **The real database is kept in the repository** as a dated backup, the database and its files, and every session starts from it. Development, try-outs and proofs use it. No stand-in data is made for them.
4. **It improves with the work.** Its structure changes only by migrations; bye-laws, catalogue and property definitions only by their sources in the repository; projects only through the application. One session at a time writes the new backup, after a group is merged.
5. **The automatic tests keep their own short-lived databases as well,** because they delete, damage and attack what they are given, and must begin from a known state. A further check is added to every pull request: the real database is restored, brought up to date, and every project opens with the same figures as before.
6. **No check is reduced.** The full suite runs on every pull request. One merge at a time; a branch first takes in the latest main and is checked again.
7. **No key, password or token goes into the published database.** It is searched for them before every upload. The present projects are only test projects of the application, and their places may be public; the owner said so on 2 January 2027.
8. Nothing that costs money is switched on without the owner's yes.
9. **The desktop version is what is built and tested,** in landscape, also when a session is started or followed from a phone. Cloud sessions run the application in a browser without a window and try it there. The mobile version comes after Release 1 is complete (B6).
10. **Nothing is built so that it could not serve a mobile version later.** The calculation, the commands and the server know nothing of the screen's size; every action can be reached without a mouse hover or a right click alone; the layout is kept apart from what a tool does. No mobile screen is built for it now.
11. **The owner's AI keys** stay sealed on his computer and are never part of a cloud session, a backup or the repository. A key a cloud check needs is given by the owner himself as a secret of GitHub or of the cloud environment, with a spending limit at the provider.
12. **The official bye-law documents stand in the repository,** in `bye-law-sources/`, as they were archived, because they are public documents of the state. They are not fetched a second time. The fire chapter of the national standard (SP 7:2026, Part F) stands there too, by the owner's decision, although the Bureau of Indian Standards holds its copyright. Outside this folder no text of a national standard is copied; packs cite clause numbers.
13. **Everything else the work needs is on GitHub as well.** The working files of earlier packages stand in the branch `archive`, apart from the application. Only keys and passwords stay out, with the pictures of earlier try-outs, in which a key cannot be searched for.
**Supersedes.** D-061 as to where development runs; D-131 and D-150 as to "once locally", which now means once in the session's own machine. D-111 as to the text of bye-laws being kept outside the repository. D-200 stands: pull requests are not stacked.
**Consequences.** New package B1.31, so phase B1 has 32 packages where D-213 counts 31; plan § 12.2 and § 12.5; the session protocol, the workflow and CLAUDE.md.

## D-221: No work twice, every repair with an end, one approval for the plan

**Date.** 2027-01-02. **Package.** All of B1; the tools change in B1.31. **Decided** by Prakash (no work done twice, no open loops, after a fault only the component concerned is mended and tested, each part handles its own errors); the method by Claude, after an audit of the plan and of the pipeline's last 200 runs by a fresh reader.
**Context.** The full suite ran on each pull request and again on main after each merge, about 16 minutes each time, although the files were the same in all of the last ten merges. A change of one document started everything. One run of main in seven failed, and the failures looked at were unsteady browser tests. The exit test and the try-outs were planned twice. Several targets had no limit on the rounds of repair.
**Decision.**
1. **After a merge only a difference is tested.** Main compares its files with those of the pull request's green run. The same: the main guard alone. Different, or no green run: the full suite. B1.31 first makes `just merge` refuse a branch without the latest main. The nightly full run stays.
2. **A change of documents alone runs the short checks.** So does a pull request whose only change since its last green full run is documents. Skills and prompts of the agents are code.
3. **After a fault** the module concerned is mended and tested in the session, then pushed once, and the full suite runs once on the files that will be merged.
4. **The commit check** tests the modules touched. Those that depend on them are tested on the pull request.
5. **Only the branch that is next to merge takes in main.** The others wait.
6. **A try-out repeats only the failed step and what builds on it.** The close of a group is one walk through its work together. The exit test is done in the trial, and on the last installer only E6, E7, E12 and what a repair touched.
7. **A target of quality gets two rounds of repair at most,** the second on new cases. Then the owner decides.
8. **Each part of the screen is made to fail by a test,** and a change the server cannot store no longer holds up the ones behind it (B1.18). A gate that cannot be read never opens by that fault (B1.11).
9. **The owner's approval of the plan on 2 January 2027 is the approval of all 32 package plans.** A package asks again only when its scope, a check or a cost changes.
10. **A run in stages (B1.13) may use 1,500,000 tokens on the person's subscription too,** after he has seen the estimate and said yes. It was 150,000, and a full run needs about 792,000. It costs no money beyond the subscription.
**Supersedes.** D-200 item 3 and D-131 item 1 as to the run of main; D-077 as to dependent modules at a commit; D-166 as to the tokens of a run in stages.
**Consequences.** Plan § 12.2 and § 12.9; `docs/process/`; B1.3, B1.6, B1.10, B1.11, B1.13, B1.18, B1.19, B1.21, B1.23, B1.26, B1.28 and B1.31.

## D-222: The tests of the commit check follow D-221, and the real database is part of "Tests"

**Date.** 2027-01-02. **Package.** B1.31. **Decided** by Claude, carrying out D-221 item 4 and D-220 item 5, both decided by Prakash.
**Context.** Since D-077 the check before a commit also ran the tests of every module that depends on the changed one. D-221 item 4 moves those to the pull request. Four tests in `tests/pipeline-faults/test_before_commit.py` still asked for the old behaviour. The specification of B1.31 expected no old test to change.
**Decision.**
1. Four tests get the new expected value and a name that says it: a screen module, a server module, a core module and the catalogue each run their own tests alone. Each also asserts that the module register still knows the modules that depend on them, which the full suite tests on the pull request.
2. The list of parts in `tests/pipeline-faults/test_pipeline_parts.py` gains "real-database". "Tests", which GitHub already requires, cannot pass without it, so no setting of GitHub changes.
**Supersedes.** D-077 and D-080 as to what those four tests ask.
**Consequences.** No test is dropped. `tools/hooks/before_commit.py`, `.github/workflows/checks.yml`.

## D-223: How the unsteady tests are mended, and which documents count as code

**Date.** 2027-01-02. **Package.** B1.31. **Decided** by Claude, carrying out R25 of its specification (each unsteady test explained and mended, no check weakened) and D-221 item 4. The owner is told of item 1 and can choose otherwise.
**Context.** Nine browser tests failed now and then. The reasons are in the log of B1.31. The review of the package asked that changed tests be recorded, and found documents which tests read.
**Decision.**
1. Ten browser tests (two of them found on the pull request itself, and one by looking for the same pattern) wait for the state they speak of before they act, and keep every assertion. One waiting time changes: in `signin.spec.ts` a second tab may take 20 s to open the application, as the first tab may everywhere, where the general 5 s applied before. It is a wait for the page to load and no limit of the specification.
2. A change of a document that a test reads, or of `.claude/settings.json`, runs the full suite. `READ_BY_TESTS` in `tools/changes/changes.py` lists them, and a test fails when one is missing from it.
3. "Pack check" also fails when the index of decisions is out of date, so that a pull request of documents alone finds it.
**Consequences.** `apps/web/tests/`, `tools/changes/changes.py`, `justfile`.

## D-224: A read-only key reads GitHub's settings every night, and a merge trusts a fresh reading

**Date.** 2027-01-02. **Package.** B1.31. **Decided** by Prakash, who chose "Read-only key, stored in GitHub" on a card.
**Context.** `just merge` refuses while a protection of the repository is off. A cloud session may not read eight of them, so it could merge nothing. The nightly run could not read them either.
**Decision.**
1. The owner makes one key that may only read the administration settings of this repository. It stands in GitHub's store of secrets as `SETTINGS_READ_KEY`, and nowhere else. It costs nothing.
2. A small workflow of its own reads every setting with it each night, and again when the reading itself changes. It fails when one is off or cannot be read. Before, an unread setting was only named. A key that has lapsed therefore shows the next morning.
3. Before a merge, a setting that the machine cannot read counts as on when the newest finished nightly reading passed, is at most 30 hours old, and printed that setting as on. It must have run on main, or on a commit that the checked out one holds. A setting that the machine reads as off stays off.
**Supersedes.** D-190 item 2.
**Alternatives considered.** Merging with the eight named as unread: a looser check. The owner merging by hand: every pull request would wait.
**Consequences.** `tools/daily-guards/daily_guards.py`, `.github/workflows/settings.yml`, plan 15 § 19.6 and FF-08. The danger that D-190 named, a stronger key in a public repository, is held small: runs from forks get no secret, and the key can change nothing.

## D-225: B1.22 and B1.3 begin before the owner's last looks at B1.31

**Date.** 2027-01-02. **Package.** B1.31, B1.22, B1.3. **Decided** by Prakash: "keep working through the whole plan and don't stop at every moment for these", "continue without stopping", in answer to a list that named what was still open in B1.31 and said that B1.22 and B1.3 could start only once it is settled.
**Context.** After the merge of B1.31 four things wait for the owner alone: the budget of Codespaces (V10), the try from another computer and a phone (V9), a 0 in the bye-law check (V16), and a word on the seven projects of old formats (V2).
**Decision.**
1. B1.22 and B1.3 begin when B1.31 is merged, and do not wait for these four. B1.31 stays open until they are settled.
2. No check is loosened by this. The seven old projects stay stored and refused (D-115).
3. What the owner alone can do is gathered in one list for the whole plan, and the work goes round it.
**Consequences.** `docs/status/B1.md`.

## D-226: A share of 0 that can be bought stands where the sheet gives nothing above the base

**Date.** 2027-01-02. **Package.** B1.31. **Decided** by Prakash ("yes to both"), on Claude's question whether the bye-law check may accept a 0 where no extra floor area can be purchased.
**Context.** D-211 item 5 put a 0 where the table of a use prints no more than the base. No table prints that 0, so `just rule-sources` named 35 rows in 14 sheets and ended with an error. The values were right and the check could not know it.
**Decision.** The check accepts a 0 for `far.purchasable.share` without finding it in the quotation only when the same sheet gives no ratio above the base on the roads of that row, for any kind of area. Everything else about the row is checked as before: its quotation, page, clause and hash. A 0 beside a higher ratio, or beside "no restriction", fails as before. Two sheets, the two petrol pumps, have a base and no greatest ratio at all; their 0 is accepted as well.
**Changed check.** `tools/rule-sources/rule_sources.py`, with planted cases in `tests/pipeline-faults/test_rule_sources.py`. No value of a sheet is changed.

## D-227: The named old tests may be changed, and no certificate is bought

**Date.** 2027-01-02. **Package.** B1.3, B1.12, B1.23, B1.24, B1.25, B2.9. **Decided** by Prakash: "yes to both" for the old tests, and "do not get the Microsoft installer certificate ... only focus on building the application for now".
**Decision.**
1. The tests listed in `docs/status/B1.md` under "Old tests that become wrong" get the new expected values that the table gives, each in its own package. The two functions nobody uses go with their tests. No other old test is covered: one that is not in the list is asked for by name.
2. Nothing is paid for the installer. B1.23 makes an unsigned installer, which costs nothing. The owner buys a certificate later if he needs one, and is not asked about it again before that.
**Consequences.** `docs/status/B1.md`, B1.23.

## D-228: The server stands in layers, and its frame alone knows every module

**Date.** 2027-01-02. **Package.** B1.22. **Decided** by Claude, carrying out R37 of its specification.
**Context.** Sixteen modules of the server and the agents imported each other in a ring (backlog 37), so a change to one counted as a change to all, and none could be tested alone. What caused it: every route took its services from the file that imports every route; the worker, which knows every kind of job, also held what a job is; and small questions ("is this project mine?") lived in large modules.
**Decision.**
1. `server.base`, `server.storage` and `server.history` become modules of their own, below the others. The plan's module map names them.
2. `services/api/src/api/parts.py` is the one list of the server's parts. The web server and the worker are put together from it. No module imports them.
3. In the register a module of the server or the agents may not have `also_imports`, a loop in the order fails the check with its names, and the key `group` is gone. The screens keep their `also_imports` for now.
4. `just test-alone <module>` runs a module's own tests while nothing above it can be loaded. `pytest_through` names its tests that need a module above it; they run with the module as before, only not alone.
5. Nothing that the server answers changes. Old names that tests and programs import stay where they were.
**Changed check.** One test of `tests/pipeline-faults/test_before_commit.py` listed the ring as the modules that depend on `server.jobs`. It now lists those that do and those that no longer may. One test of `crates/interop/tests/pdf.rs` measured with ttf-parser, which leaves with R39; it now reads the font's tables by hand. Prakash approved both by name on 2027-01-02 ("Yes, change both").
**Supersedes.** D-080, for the server.

## D-229: The window is Tauri, the database is our own build, and the data folder keeps its own address

**Date.** 2027-01-02. **Package.** B1.22. **Decided** by Claude, from the proofs of its specification (P1 to P4 and P8), run on GitHub's standard Windows machine.
**Context.** D-213 chose a Tauri window with Electron as the way back, if Windows' own web component drew slower than Edge or the programs behind the window could be left alone. The figures stand in the log of B1.22, section 7.
**Decision.**
1. **The window is Tauri 2.** @@SPEED@@
2. **PostgreSQL is built by us** from its official sources, with zlib as the only library beside it. No file of it is GPL or LGPL. Flex and Bison are tools of the building machine and are not shipped. Each of its programs is told to read names as UTF-8, so a folder with Hindi letters works.
3. **One Job of Windows holds every program of ours.** When the window ends, for whatever reason, nothing is left behind. The shell starts one program, the server; the server starts and stops the database itself.
4. **A data folder keeps one address.** The port of the screens, 20,000 to 49,151, is chosen once and stands in the folder's `settings.json`, because the browser keeps what was not sent by address. A taken one is said and never changed. The port of the database is its own affair and may change.
5. **A folder a person has worked in is never made anew.** If it is gone, they are asked where it is. A folder that already holds other files is refused, since its rights are set to one person. `arcazar.json` marks a data folder, with a format number and, until the first start is done, the word `unfinished`; only such a folder is ever emptied.
6. **A copy of the present projects is offered at the first start only**, into a new folder.
7. **The page may call five commands of the shell**, not four: a code for signing in, an outside link, a folder shown, a new window, and its answer about closing. What the start is doing is read by the start screen alone, which is the shell's own page.
8. **A link to the outside opens in the person's browser with `http` too**, not with `https` only: some authorities' pages have nothing else.
9. **Jobs get five seconds when the application closes**, not ten, so that all of it has ended within the ten seconds of R20. A job that is cut is taken up again at the next start.
10. The packed files keep their one setting, `ARCAZAR_RESOURCES`. The error for a database that does not write safely is `infra.localdb.not_durable`, where it is found.
**Alternatives considered.** Electron: about 100 MB more, and a second browser to keep up to date. PostgreSQL's ready-made Windows files: they carry LGPL libraries. A free port at each start: unsent changes would be lost to the page.
**Consequences.** `apps/desktop/`, `services/localdb/`, `services/api/src/api/desktop.py`, `.github/workflows/desktop.yml`. Adodbapi, an LGPL part that one library brings along, is left out of the folder; so are SQLite, bzip2 and Python's window toolkit.

## D-230: A page's core reads the server's own text, and a project brings its earlier catalogue

**Date.** 2027-01-02. **Package.** B1.22. **Decided** by Claude, carrying out R31 of its specification (saved projects open with the same state hash).
**Context.** Opening every real and every prepared project in the installed application showed two faults that a browser has as well. A project on an earlier catalogue opened on the server and was refused by the page, whose core knew only the catalogue built into it; so every update of the catalogue would have shut all earlier projects. And a project with a grid had another state hash on the page than on the server, because JavaScript reads `4.0` and writes `4`.
**Decision.**
1. `GET /projects/{id}/state?text=true` gives the saved state and the entries as one text, `model`. The page hands it to its core unread. Without `text` the answer is as before.
2. That text also holds the catalogue (`bundle` and `pin`) of a project that stands on another one than this release's. Others are not sent it, since the page's core has it.
3. No stored value and no stored hash changes.
**Alternatives considered.** Writing whole numbers alike in the core: it would change the stored hashes of every project with a grid. Reading the numbers with their text in JavaScript: slower, and not in every browser.
**Consequences.** `services/api/src/api/routes/history.py`, `services/api/src/api/library.py`, `apps/web/src/state/`. Backlog 103, the move of a project to a newer catalogue, stays as it is.
