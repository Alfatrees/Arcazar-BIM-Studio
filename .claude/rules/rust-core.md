---
id: RULE-RUST
title: "Rules for the Rust core"
type: rule
status: approved
owner: Prakash
updated: 2026-12-06
summary: "Loaded when working in crates/. The short form of the engineering rules that apply to the core."
paths:
  - "crates/**"
---
# Rust core

- All calculation of geometry, areas, rule results and quantities lives here. Nothing here knows about a screen, a browser, a network or a clock.
- Third-party geometry, IFC and DXF libraries are imported only by their wrapper crate. Every other crate uses our interface.
- Use the tolerance module of `geom2d`. Never compare coordinates with a tolerance of your own.
- Lengths are metres, angles are radians, both as 64-bit floating-point numbers. Formatting and rounding happen at the edge, through the one shared function.
- Geometry is rebuilt from parameters. It is never edited in place.
- The model changes only through commands. Every command validates first, applies completely or not at all, and carries a format version.
- Identities come in with the command. The core never invents one, reads a clock or draws a random number.
- No panics on bad input. Return an error with a code and a message a person can act on.
- No `unsafe` without a decision record.
- Results must be identical in the native and the WebAssembly builds. Use the one mathematical function library chosen in B0.2.
- Expected values in tests come from a formula or a hand calculation, written beside the test. Never from the code under test.
- Randomised tests print their seed.
- Public items are documented where declared: meaning, units, errors.
- Before adding a crate from outside: check `docs/libraries.md`, read its licence on its own page, add it to the register in the same change.
- Never open, read or search the Forma repository.

Full rules: `docs/process/engineering-rules.md`.
