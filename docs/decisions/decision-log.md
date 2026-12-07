---
id: DECISIONS
title: "Decision log"
type: decision-log
status: living
owner: Prakash
updated: 2026-12-07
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
| O-5 | The repository host account, and the hosting accounts for the server and database | B0.1 and B0.4 |
| O-6 | The sign-in service, after the comparison in B0.4 | B0.4 |
| O-7 | The address search service, after the comparison in B0.5 | B0.5 |
| O-8 | The Claude API key and a monthly spending limit for development | B0.6 |
| O-9 | Whether customers may bring their own AI keys | B1 |
| O-10 | The payment service | B1 |
| O-11 | Two or three working architects who will test every phase | B1 |
| O-12 | The legal owner named in the licence, and a lawyer's review | Before release |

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

**Context.** At the owner's request, B0.1 was re-checked against its specification by an independent subagent before B0.2 builds on it. All fifteen deliverables exist and every re-run check passed. It found points needing the owner: a licence allowed without his approval, a closing that was less strict than the workflow, documents that disagree with the pipeline, and small weaknesses in two checks. The findings are listed in `docs/specs/B0/logs/B0.2.log.md`, section 1.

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

**Context.** Reading the B0.2 specification against the libraries and the repository found points where it could not be met as written. They are listed in `docs/specs/B0/logs/B0.2.log.md`, section 1. The import rule that V13 names was never built in B0.1. The package must change files outside its `paths`. V7's identities cannot hold within 1e-6 m² when arcs are flattened differently in each operation. Per-edge offset on an arc edge was not defined. No library makes a mitre offset that keeps arcs. Some measures in R1 and R10 had no test data.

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
