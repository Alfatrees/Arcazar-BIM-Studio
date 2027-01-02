---
id: PROC-SESSION
title: "Session protocol"
type: process
status: approved
owner: Prakash
updated: 2027-01-02
summary: "What a Claude Code session does when it starts, while it works and before it ends, so that no session depends on the memory of another."
read_when: "Start and end of every session."
---
# Session protocol

A session remembers nothing of the one before. Everything it needs is in files. This protocol keeps it that way.

## At the start

In a cloud machine run `bash tools/cloud/start.sh` first: it installs the tools and opens the real database (B1.31).

1. Read `docs/status/<current phase>.md`: the table of packages, the hand-off note and the open questions.
2. If the package you were started for is `in-progress`, open its log and continue from the first unticked task. Do not restart it. Leave the packages of other sessions alone: several are in progress at once (D-220).
3. If you were given no package, propose the next `ready` one that no session holds.
4. Confirm a green pipeline run on the current commit of main (preferred, D-131), or run the quick tests once (`just test`), to see that the repository is in a working state. Do not run `just check` here (D-066). If it is not working, fixing that comes first, and is reported.
5. Tell the owner in three lines: where the project stands, what this session will do, and what is needed from him.

## While working

- One work package only. One branch only. Other sessions may build other packages of the same group at the same time (D-220): change only your own package, its log and its row in the status file, and take main in before each merge.
- Read plan files only through the package's `plan_refs`.
- Use subagents for searching the codebase and for the independent review. Keep the main session for the work itself.
- Write to the log as you go: answers, decisions, task ticks, evidence. Session notes are one short entry per pull request (what, checks, result), not one line per action (D-131). The run's number stands in the text of the pull request, so that no new commit is needed for it (D-221). If the session ended this minute, the log must let another session continue.
- Commit and push after every finished task. A cloud machine can stop when idle, and what is not pushed is lost.
- When the context is getting full, finish the current task, update the log and the status file, and tell the owner to start a fresh session.

## Before ending

1. Make sure every finished task is committed and ticked.
2. Update the log: what was done, what is half-done and in what state, what comes next.
3. Update the status file: package status, hand-off note, new open questions, new backlog items.
4. Report to the owner in plain language:
   - what was done;
   - which checks were run and their result;
   - what is not done;
   - what he needs to decide, provide or try.

## Hand-off note format

Written in the status file under the package it concerns.

```text
Hand-off, <date>:
State: <one sentence on where the package stands>
Next task: <task number and name from the log>
Watch out for: <anything the next session would otherwise trip over>
Waiting on owner: <questions or inputs, or "nothing">
```

## When blocked

Set the package to `blocked` in the status file, write the stop condition that was met and what would unblock it, and tell the owner. Do not move on to another package without his say.

## Opening the application from any computer

GitHub Codespaces opens it on the real projects, in the browser, with nothing installed (B1.31 R12; `.devcontainer/`).

1. On the page of the repository, signed in to GitHub: Code, Codespaces, Create codespace on main. The first start prepares the machine; later starts take a minute or two.
2. The application opens by itself, or from the tab Ports, port 4173. Its address is private: GitHub shows it only to the person who made the codespace. Never set the port to public.
3. Sign in to the application with the name of the test person whose projects are wanted.
4. Afterwards stop the codespace. One left alone stops by itself after 30 minutes.

It is for looking and trying, not for building. What is changed there stays in that codespace; only `just data-publish` and a commit bring it into the repository.

**No charge.** A personal account has a free allowance each month; the smallest machine, with two processors, uses it slowest. With no way of paying on file, GitHub stops when it is used up. With one on file, the budget for Codespaces must be 0 with "stop usage" on: GitHub, Settings, Billing and licensing, Budgets and alerts.
