---
id: SECURITY
title: "Security: how to report a weakness"
type: process
status: approved
owner: Prakash
updated: 2026-12-14
summary: "How to report a security weakness privately, what happens next, and what is in scope."
---
# Security

Arcazar BIM Studio is in early development. It is not yet offered as a service, and no release is supported yet: only the newest state of the `main` branch is looked after.

## Reporting a weakness

Please report a security weakness privately, through GitHub's private vulnerability reporting: open the repository's **Security** tab and choose **Report a vulnerability**. Do not open a public issue, pull request or discussion about it.

Please include what the weakness is, where it is (a file, a route or a page), the steps that show it, and what someone could do with it.

## What happens next

- We aim to acknowledge a report within seven days.
- We will tell you whether we accept it as a weakness, and keep you informed while it is fixed.
- When the fix is in `main`, we may publish an advisory. You will be credited unless you ask not to be.

## Scope

In scope: the code in this repository, its build and its pipeline settings.

Out of scope: weaknesses in the services and libraries we use (please report those to their makers), reports produced only by automated scanners without a demonstrated effect, and attacks that need physical access to a person's computer.

Please do not test against other people's data or accounts, and do not run denial-of-service tests.
