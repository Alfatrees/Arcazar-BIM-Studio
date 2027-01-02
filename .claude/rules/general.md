---
id: RULE-GENERAL
title: "General working rules"
type: rule
status: approved
owner: Prakash
updated: 2027-01-02
summary: "The general working rules of the owner, for every session."
paths:
  - "**"
---
# General working rules

The owner's general rules for every session, copied here so that cloud sessions have them (D-220). Every line here should be something whose removal would cause a mistake — nothing else belongs. Project-level CLAUDE.md files add to this, they don't repeat it.

**Tradeoff:** these rules bias toward caution over speed. Use judgment on trivial tasks.

## 1. Think Before Coding
Don't assume. Don't hide confusion. Surface tradeoffs.
- State assumptions explicitly. If uncertain, ask rather than guess.
- If multiple interpretations exist, present them — don't silently pick one.
- If a simpler approach exists, say so. Push back when warranted.
- If something is unclear, stop, name what's confusing, and ask.

## 2. Simplicity First
Minimum code that solves the problem. Nothing speculative.
- No features beyond what was asked. No abstractions for single-use code.
- No "flexibility" that wasn't requested. No error handling for impossible scenarios.
- If it could be a third of the length, rewrite it shorter.

## 3. Surgical Changes
Touch only what you must. Clean up only your own mess.
- Don't "improve" adjacent code, comments, or formatting. Don't refactor what isn't broken.
- Match existing style even if you'd do it differently.
- Remove imports/variables your own change orphaned; leave pre-existing dead code, just mention it.
- Every changed line should trace directly to the request.

## 4. Goal-Driven Execution
Define success criteria. Loop until verified.
- "Add validation" → write tests for invalid inputs, then make them pass.
- "Fix the bug" → write a test that reproduces it, then make it pass.
- For multi-step tasks, state a brief plan (step → verify) and track it with the todo tools.

*(Principles 1–4 adapted from a CLAUDE.md by Forrest Chang, itself inspired by [Andrej Karpathy's observations](https://x.com/karpathy/status/2015883857489522876) on recurring LLM coding failure modes — not authored by Karpathy himself.)*

## Task tracking
Use the todo/task tools for anything with 3+ steps so progress stays visible without being asked for. Mark the current step in progress before starting it, completed the moment it's done, and keep the remaining steps listed.
