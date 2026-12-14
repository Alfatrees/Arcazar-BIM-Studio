---
name: project-status
description: Report where the project stands, in plain language, from the status file, the specifications and the logs. Read-only.
argument-hint: "[phase, for example B0. Defaults to the current phase]"
metadata:
  pack-id: SKILL-PROJECT-STATUS
  type: skill
  owner: Prakash
  updated: "2026-12-14"
  decision: "D-125 item 3 (the dated owner-input list first, approved by the owner on 2026-12-14)"
---
# Project status $ARGUMENTS

Read only. Change no file.

1. Find the current phase: the first `docs/status/<phase>.md` whose phase state is not "complete", or the phase given in `$ARGUMENTS`.
2. Read that status file, the front matter of every specification in `docs/specs/<phase>/`, and the "Tasks" and "Evidence" sections of the log of any package that is `in-progress`, `blocked` or `in-review`.
3. Check that the status file agrees with each specification's `status`. Report any disagreement.
4. Report to the owner, in this order and in plain words:
   - **Your inputs, dated:** first, the dated owner-input list from the top of the status file ("Owner inputs, dated"): each open input, what it blocks and the date it is needed by. Inputs already given are left out (FO-16, D-125 item 3).
   - **Where we are:** the phase, how many packages are done out of how many, and the package in progress with its tasks done out of total.
   - **What can start now:** packages whose dependencies are all done.
   - **Blocked:** each blocked package and what would unblock it.
   - **Waiting on you:** every other open item under "Waiting on the owner", and every unanswered question.
   - **Waiting for Claude's try-out (D-121 item 1):** every package that is `in-review` with only the try-out pending. Claude runs these; the owner may try any of them, but need not.
   - **Checks:** for the package in progress, which acceptance checks have passed so far.
   - **Next step:** the one command to run next, such as `/wp-start B0.2`.
5. Keep it to one screen. No file contents, no code.
