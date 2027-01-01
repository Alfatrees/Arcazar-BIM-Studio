# gstack's planning method, and a checklist for our phased plan

Read on 2 January 2027 from github.com/garrytan/gstack, `main` at `431bce39`, version 1.117.0.0, MIT. Only text files were fetched; nothing was installed or run. Ideas below are in our own words.

## 1. Four findings to know first

1. **gstack has become much shorter.** The version many articles describe (six questions, four scope modes, eleven review sections) is gone from the main skills. The changelog says `/plan-ceo-review` no longer has modes, sections, a scoreboard or a separate report: the corrected plan is the result. The older text survives in `openclaw/skills/`. Expand / hold / reduce comes from that older text.
2. **Some skills were deleted because a plain request did as well.** `/qa`, `/qa-only`, `/design-review`, `/cso` (security) and `/investigate` are gone (`docs/cut-skills.md`). `/qa` found the same 57 of 60 planted bugs as a plain request, at about twice the cost.
3. **Its own evidence for the planning skills is thin** (README, its own tests on Opus 5.6):
   - `/plan-ceo-review`: mixed. Right on 17 of 40 changes that were later taken back, against 6 for a plain request; but on 8 healthy plans right on 4, against 6. It tends to change good plans.
   - `/plan-eng-review`: unclear. Asking for the plan's gaps in one sentence did as well.
   - `/office-hours`: no benefit shown (4 of 8 against 5 of 8).
   - `/autoplan`: not compared on this version. `/plan-design-review`: untested.
4. **Our plan is for a web application, not a desktop one.** `docs/core-build-plan/11-technology.md` says desktop is "not built now (D-039)", with a light shell possible later. Questions 36 and 37 are written for both cases. If a desktop product is now intended, that is an owner decision and a plan change.

**What follows:** use the checklist once, when a phase is planned. Do not make it a gate on every package. Accept "the plan is right, change nothing" as a full answer.

## 2. The planning skills today

### /office-hours (is it worth building?)
- **Asks:** Will the same person want it again, judged by what people did and not by praise? Does the sum work (income per customer against cost, hours and finding them)? Who else must agree (payer, platform, supplier, law)? Can it be built, and does it work?
- **Steps:** look at what exists; answer all four; find the one point that would still sink the idea if all else went well; suppose the next step goes perfectly and ask whether the idea could still fail.
- **Output:** a one-page design document: problem, the decisive point, what to do, open questions, next step with a date and number, and a line that says when to stop. One of three verdicts: *go*, *not like this*, *find out first*.
- **Stops:** writes no code. Asks only what would change the answer and only the user knows, one at a time; a vague answer is pressed once, then it decides.
- **Older six questions:** proof of demand; what people do today and its cost; the named person who needs it most; the smallest version someone would pay for this week; what surprised you when watching a user; is it more or less needed in three years?
- **Leave out:** its closing part promotes Y Combinator and keeps a profile of the user.

### /plan-ceo-review (is it the right thing?)
- **Asks:** What is really behind the request? What already does it? Who loses something that works today? What do the plan's own steps do when really run (real amounts, odd values, two at once, stopped halfway, run again)?
- **Steps:** each serious harm must change the plan. A warning, a risk section or an off switch does not count as prevention. Then go through the plan once more: which step prevents each harm?
- **Output:** one clean plan with a test for each case found and a list of what is not included; no review notes in it. The user hears where it differs from the request, and why.
- **Stops:** builds nothing. Bigger versions (at most three) only if asked, and none enters the plan until chosen.
- **Older modes:** expand; hold and offer extras one by one; hold; reduce. Choose one and do not drift. It also compared today, this plan and the ideal in 12 months, and required 2 or 3 approaches, one minimal and one ideal.

### /plan-eng-review (is it ready to build?)
- **Asks:** What did the plan forget? Existing data and old formats; two processes at once; other callers; a step that fails halfway and what the next run finds; parity with a similar feature; every kind of item that passes through, including rare ones; bugs inherited from the code underneath.
- **Steps:** check every claim about today's behaviour against the code; list what was forgotten; fix it in the plan in the smallest form; prefer a design where no user loses.
- **Output:** ordered steps with files, a test per case, what is not included.
- **Stops:** asks only about things users will notice; decides engineering details itself; builds nothing.

### /plan-design-review (are the screens decided?) Optional, the longest
- **Asks, in seven passes:** what is seen first, second, third; loading, empty, error, success and partial states; the user's journey; generic look; fit with the design system; screen sizes and accessibility; decisions still open and what happens if they stay open.
- **Steps:** score each of the first six 0 to 10, say what a 10 is, fix, score again. Makes mock-ups with a paid image tool if set up.
- **Output:** a state table, a journey table, a decision list, all inside the plan.
- **Stops:** leaves at once if there is no screen. Asks about each gap separately and waits. That conflicts with the owner's wish not to be asked basic questions, so take the passes and not the asking.

### /plan-devex-review (for developers as users)
Walks through first use from install to first result, breaks each step, and removes steps rather than explaining them. For us it fits only the tool server and the file formats. The walk-through is useful for onboarding.

### /autoplan (one plan, one approval)
- **Steps:** read; think once as product owner, engineer and designer; plan the smallest complete version; have a second company's model read it; stop at one approval.
- **Output worth copying:** a plain summary, before and after, big decisions with a recommendation, alternatives, trade-offs, **what cannot be undone**, **what is still uncertain**.
- **Stops:** nothing is built before approval. "Change nothing" is a valid plan.
- **Leave out:** the outside model read (owner's condition).

### /spec (newer: an item someone can build without asking)
Four tests: does the evidence show what is concluded; is it like this on purpose; is it so where people use it; who loses something. Output: why, today, what to build, done when, tests, undo, not included.

### After the plan
| Skill | Idea | Stop condition |
| --- | --- | --- |
| `/review` | 2 or 4 independent readers; every serious finding proved by a test; a loosened test is itself a serious finding | Never commits or merges; design choices go to the person |
| `/gstack-ship` | The pull request says how to undo it, or what harm stays | Stops if tests cannot run; never loosens a test |
| `/land-and-deploy` | Use the changed thing live, then again after ten minutes | Not "live" until used twice |
| `/retro` | What users *have now* (exists, switched on, reached them); did last time's changes happen; at most three changes | Changes nothing |
| `/test-audit` | Break the code on purpose: a test that stays green protects nothing | Removes nothing without a yes |
| `/document-release` | Commit by commit, find each sentence the change made false | Leaves dated records alone |
| `/captain` | Finish before starting; a fix needs a real person who was hit; rules fit on one page | No workers without a spending limit |

## 3. What the project already uses

| gstack idea | Where we have it |
| --- | --- |
| Engineering plan review, once | D-149 item 4; `wp-start` § 2 step 4: data flow, edge cases and failures, a test for every R and V, what to leave out |
| Retro | D-149 item 3; `wp-close` § 3 step 6: five lines, one process step to keep or drop |
| One approval before code | `wp-start` § 2 step 6 (gate G1) |
| Failing test first; never weaken a test | Gate G2; `CLAUDE.md` |
| Fresh reader; deeper review only for risky parts | `development-workflow.md` step 6; D-131; D-150 P5 |
| Documents follow the code | `wp-close` § 2; the plan is amended with each decision |
| Use it like a user | The try-out (D-121); three real sittings before a phase ends (D-118) |
| Nothing dropped silently | `phase-plan` § 3: every capability lands in a package; only the owner may drop one, so "reduce" is always his decision |
| Written deferrals with a trigger | Plan 12 § 12.8; "Deferred, with trigger" in each phase brief |

**Not found in the `wp-start`, `wp-close` and `phase-plan` skills, D-149 or the phase B1 brief, and worth adding at phase level:**
1. The one point the phase stands or falls on, with a date and a stop line.
2. A named scope decision for each package: expand, hold or reduce.
3. "What already does it?" and "who loses something that works today?" as written answers.
4. "What cannot be undone" and "what is still uncertain" in each plan shown to the owner.
5. In the retro: what the user can really use now, and whether the last retro's change happened.

**Not to take:** the installer and hooks, the second-company model, the separate QA and security skills, one question per design gap, scoreboards. They break the owner's conditions or repeat a check we have.

## 4. The checklist: 40 questions

Use once per phase, by the planning session, before specifications are written. Write only the answers that change the plan. **Have** = already covered by our process, so point to it and do not check again. **Part** = covered in part. **New** = not found in the files read.

### Product and user
| # | Question | A good answer looks like | |
| --- | --- | --- | --- |
| 1 | What single point does this phase stand or fall on? | One sentence that would sink it even if all else went well, and how we will know | New |
| 2 | Who exactly is the user? | A named architect, their office, and the job they do that week; not "architects" | Part |
| 3 | What do they do today, and what does it cost? | The actual tools, hours and errors for one real project | Part |
| 4 | What shows they want it again? | They used it unasked on a second project, or paid. Praise does not count | New |
| 5 | What is the wedge? | One job done better than their present way, end to end | Part |
| 6 | Does the sum work? | Price, AI and server cost, and support hours per customer, with low and high guesses | New |
| 7 | Who else must agree? | Authority, client, data supplier, lawyer; each with a date | Part |

### Smallest usable whole and scope
| # | Question | A good answer looks like | |
| --- | --- | --- | --- |
| 8 | What is the smallest whole a person can finish real work with? | Pin to usable output in one sitting, with no step done outside by hand | Have: each phase ends with a complete job |
| 9 | For each package: expand, hold or reduce? | One word and one reason; expansions chosen by the owner one at a time | New |
| 10 | What already does this? | The module, library or setting named, and "extend it" unless there is a reason | Part |
| 11 | What is the cause behind the request? | The fix sits at the cause, not where it was noticed | New |
| 12 | What other ways were considered? | A minimal and an ideal way, the choice, and what it costs | Part |
| 13 | Is the order right? | Every dependency points backwards; the slowest outside input starts first | Have: roadmap dependencies |
| 14 | What is explicitly not in scope? | A list with the trigger that brings each item back | Have: § 12.8 |
| 15 | When do we stop or change course? | A date, something visible, and what we do then | New |

### Architecture and data
| # | Question | A good answer looks like | |
| --- | --- | --- | --- |
| 16 | Where is each value computed, stored and shown? | One path per value: core computes, one store, screens only read | Have: `wp-start` plan review |
| 17 | Is each fact held once? | One state rule set; each authority holds only what differs, with its source | Part |
| 18 | What happens to projects people already have? | Old files open; the change of format is tested on real saved projects | New at phase level |
| 19 | Which choices are hard to reverse? | File format, ids, units and public names listed, and decided before the easy ones | New |
| 20 | Who loses something that works today? | Each loss named and designed out; a warning is not enough | New |

### Failure
| # | Question | A good answer looks like | |
| --- | --- | --- | --- |
| 21 | What if a step stops halfway? | The project is as before or complete; the next run knows which | Part |
| 22 | What if two things happen at once? | Two tabs, or an agent and the person: a stated winner, nothing lost silently | Part |
| 23 | What about empty, wrong and extreme input? | Named cases with realistic sizes; only the impossible is refused | Have: plan review |
| 24 | What if a rule value is missing, old or disputed? | Shown as unverified with its source; never guessed | Part |
| 25 | What if the AI, map or network is not there? | Drawing and calculation go on; the screen says what is waiting | Part |

### Tests
| # | Question | A good answer looks like | |
| --- | --- | --- | --- |
| 26 | Is there a test for each requirement and harm found? | Each has a named test that fails first | Have: G2, R and V table |
| 27 | Which numbers are checked by hand? | Real plots with an independent calculation, before the code | Have: reference sites |
| 28 | Would the test fail if the code were broken? | Shown once by breaking it on purpose, for the critical ones | Part: planted faults |
| 29 | Does any check repeat another? | Each check names the one fault only it catches; otherwise it goes | Have: D-131 |

### Design
| # | Question | A good answer looks like | |
| --- | --- | --- | --- |
| 30 | What is seen first, second and third on each screen? | The drawing first; three things named, the rest hidden until needed | Part |
| 31 | What does each state look like? | Loading, empty, error, partial and done described as seen, with the next action | Part |
| 32 | Can a first-time architect finish alone? | Watched without help; the surprises are written down | Have: field study |

### Security, speed, release, running it
| # | Question | A good answer looks like | |
| --- | --- | --- | --- |
| 33 | What is the worst lasting harm? | Lost or leaked project, wrong area relied on, money spent; each with the step that prevents it | Part |
| 34 | Who can newly see or change something? | Every new path lists account, project and permission; the leak test covers it | Have: leak suite |
| 35 | How fast, on which computer, at what size? | A number on an ordinary office laptop with a realistic project | Part |
| 36 | How does it reach the user, and how is it updated? | Web: one address, open work survives an update. Desktop, if ever chosen: signed installer, updater, old versions supported | Part |
| 37 | How is a bad release undone? | Previous version back in minutes, and work saved since is kept | Part: staged release in B1.20 |
| 38 | How would we know it is broken? | An alert or report before the customer calls, with no private project data in it | Part |
| 39 | What can users really use now? | Checked in the released version, not read from titles | Part: the try-out |
| 40 | What is still uncertain, and what must the owner decide? | A short list, each with a recommendation and its cost; everything else decided | Part: open items, § 12.7 |

"Have" and "Part" were judged from those three skills, D-149, `docs/process/`, `docs/phases/B1.md` and parts of plan 12. The architecture file (15) was not read, so some "Part" and "New" technical answers (18 to 25, 35, 38) may already be there. Look there before writing anything new.

## 5. How to use it without adding a check

1. Put the 9 **New** questions, plus any **Part** question that bites, into the existing step 5 ("Check the set") of `/phase-plan`. Today that step checks coverage, not whether the phase is the right thing to build. One pass, same session.
2. Write the results into the plan itself. Keep no separate review report.
3. End the plan shown to the owner with three short lists: big decisions with a recommendation, what cannot be undone, what is still uncertain.
4. Leave `wp-start` and `wp-close` as they are, apart from two retro lines (what users have now; did the last change happen). A process change goes to the owner as a proposal (D-149).

## Sources
Skill texts: `https://github.com/garrytan/gstack/blob/main/<skill>/SKILL.md` for each skill named. Also `README.md`, `CHANGELOG.md`, `ETHOS.md`, `docs/skills.md`, `docs/cut-skills.md`, `openclaw/skills/gstack-openclaw-ceo-review/SKILL.md` and `gstack-openclaw-office-hours/SKILL.md`.
