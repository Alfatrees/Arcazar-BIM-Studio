---
id: STATUS-B1-BACKLOG
title: "Backlog: phase B1"
type: status
phase: B1
status: living
owner: Prakash
updated: 2027-01-02
summary: "New ideas and later work found while phase B1 is built. Empty at the start."
---
# Backlog: phase B1

Each line gets a number, the package it was found in and the package it should go to. A line that is done says so and stays done.

| No. | Item | Raised in | Goes to |
| --- | --- | --- | --- |
| 1 | A project made before 25 December 2026 has no name in its model, so its report leaves the project's name and the title block empty (seen in the try-out of B1.31). Newer projects have it | B1.31 | B1.10 |
| 2 | A pull request first opened against another branch and then pointed at main keeps its green checks. `just merge` should ask that the checks ran against main (review of B1.31) | B1.31 | The next package that changes `tools/merge` |
