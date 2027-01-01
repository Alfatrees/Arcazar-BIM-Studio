# The third reading: how to read

Papers (folder `sources`): S1 bye-laws 2025 (249 pages, `S1.pages.txt` is its machine text), S2 amendment 21 Nov 2025,
S3 notification 15 May 2026, S4 clarification 18 June 2026 (Hindi, pictures), S5 clarification 21 Nov 2025 in 22 points (scan).
Tables must be looked at as pictures, not trusted from machine text. Render a page with PyMuPDF (`fitz`) if available, else pypdfium2.

`open-groups.json`: 91 groups of values whose status is open. `why_open` says why an earlier reader left them open; it can be wrong.
For every group, find what the papers print and settle it if the papers settle it.

Rules of reading, in this order. Name the rule you use.
- T  the text is plain: one figure, no other clause against it (also: "nothing is printed", after a full search).
- L  a later order (S2, S3, S4, S5) changes or explains the earlier text.
- U  the clause or table made for this very use or case goes before a general one.
- P  an operative clause or table goes before a worked example, a heading or an index.
- C  a printed condition (road, height, stilt, plot size) belongs to the figure: the figure is right with the condition stated.
- N  the row can never apply to this use (say why); it changes no result.
- O  open: two operative clauses of equal rank print different figures and no rule above decides. Give both, and the stricter.

Be strict: if you are not able to say which rule decides and why, use O. Do not guess, do not stretch a rule to close a point.
"Upto 12m" and ">=12" columns: say what a road of exactly 12 m gets and under which rule.

Write one JSON list. One object per group and, inside a group, per distinct answer:
{"group": 1, "sheets": ["..."] or "all", "key": "..." or "all", "cases": "all" or [case objects as in the packet],
 "value": figure or text, "condition": "" , "clause": "", "page_of_pdf": 0, "paper": "S1", "words": "at most 14 words quoted",
 "rule": "T|L|U|P|C|N|O", "why": "one or two plain sentences", "other_figures": [{"value":0,"clause":"","page_of_pdf":0}], "stricter": null}
Every (sheet, key, case) of every group must be covered exactly once. Check that with a script before you finish.
