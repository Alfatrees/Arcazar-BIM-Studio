---
id: DECISIONS
title: "Decision log"
type: decision-log
status: living
owner: Prakash
updated: 2026-12-06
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
