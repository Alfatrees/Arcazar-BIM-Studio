---
name: project-status
description: Report where the project stands, in plain language, from the status file, the specifications and the logs. Read-only.
argument-hint: "[phase, for example B0. Defaults to the current phase]"
metadata:
  pack-id: SKILL-PROJECT-STATUS
  type: skill
  owner: Prakash
  updated: "2026-12-06"
---
# Project status $ARGUMENTS

Read only. Change no file.

1. Find the current phase: the first `docs/status/<phase>.md` whose phase state is not "complete", or the phase given in `$ARGUMENTS`.
2. Read that status file, the front matter of every specification in `docs/specs/<phase>/`, and the "Tasks" and "Evidence" sections of the log of any package that is `in-progress`, `blocked` or `in-review`.
3. Check that the status file agrees with each specification's `status`. Report any disagreement.
4. Report to the owner, in this order and in plain words:
   - **Where we are:** the phase, how many packages are done out of how many, and the package in progress with its tasks done out of total.
   - **What can start now:** packages whose dependencies are all done.
   - **Blocked:** each blocked package and what would unblock it.
   - **Waiting on you:** every open item under "Waiting on the owner" and every unanswered question.
   - **Checks:** for the package in progress, which acceptance checks have passed so far.
   - **Next step:** the one command to run next, such as `/wp-start B0.2`.
5. Keep it to one screen. No file contents, no code.
