#!/usr/bin/env python3
"""Pack check for the Arcazar BIM Studio development pack.

Checks that every Markdown file of the pack has valid front matter, that
references between files resolve, that work-package dependencies are
consistent, and that every requirement in a specification is tied to a check.

Run from the repository root:

    python tools/pack-check/pack_check.py

Run it through `just pack-check`, which uses the pinned Python and PyYAML.

Exit code 0 means no errors. Warnings do not fail the check.
Its tests are in tests/pipeline-faults/, on copies of the pack with one planted fault each.
"""

import os
import re
import sys
from typing import Any

import yaml

Pack = dict[str, tuple[dict[str, Any], str]]

ROOT = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else os.getcwd()
SKIP_DIRS = {".git", "node_modules", "target", ".venv", "dist"}
# Folders created by later work packages: paths under them are not required to exist yet.
CREATED_LATER = (
    "crates/",
    "apps/",
    "services/",
    "tests/",
    "infra/",
    "packs/",
    "docs/design/",
    "accounts/",
    "tools/project-import/",
)

COMMON = ("id", "title", "type", "status", "owner", "updated")
BY_TYPE: dict[str, tuple[str, ...]] = {
    "work-package": (
        "phase",
        "summary",
        "depends_on",
        "blocks",
        "parallel_with",
        "languages",
        "paths",
        "plan_refs",
        "human_inputs",
        "plan_approval",
        "human_acceptance",
        "estimate",
    ),
    "phase": ("phase", "summary", "estimate", "depends_on", "plan_refs"),
    "rule": ("paths",),
    "status": ("phase",),
    "work-log": ("phase", "package"),
}
SECTIONS = (
    "## 1. Goal",
    "## 2. Context",
    "## 3. Scope",
    "## 4. Deliverables",
    "## 5. Interfaces",
    "## 6. Requirements",
    "## 7. Acceptance checks",
    "## 8. Test data",
    "## 9. Steps",
    "## 10. Risks",
    "## 11. Done when",
)

# Types that need only the common keys.
OTHER_TYPES = (
    "decision-log",
    "glossary",
    "index",
    "instructions",
    "plan",
    "process",
    "register",
    "template",
)

errors: list[str] = []
warnings: list[str] = []

# D-076: the plan's module map, and the fields every contract card carries.
MODULE_MAP = "docs/core-build-plan/14-modules.md"
CARD_FIELDS = ("Job", "Interface", "Owns", "Depends on", "Errors", "If it fails", "Checks")


def load() -> Pack:
    out: Pack = {}
    for d, dirs, fs in os.walk(ROOT):
        dirs[:] = [x for x in dirs if x not in SKIP_DIRS]
        if os.path.basename(d) == ".claude":
            # Working copies made for parallel agents are not part of the pack.
            dirs[:] = [x for x in dirs if x != "worktrees"]
        rel_d = os.path.relpath(d, ROOT).replace(os.sep, "/")
        in_pack = rel_d == "." or rel_d.startswith(("docs", ".claude"))
        if not in_pack:
            continue
        for f in fs:
            if not f.endswith(".md"):
                continue
            rel = f if rel_d == "." else f"{rel_d}/{f}"
            text = open(os.path.join(d, f), encoding="utf-8").read()
            if not text.startswith("---\n"):
                errors.append(f"{rel}: no front matter")
                continue
            try:
                end = text.index("\n---\n", 4)
                meta = yaml.safe_load(text[4:end])
            except Exception as exc:  # noqa: BLE001
                errors.append(f"{rel}: front matter does not parse: {exc}")
                continue
            out[rel] = (meta or {}, text[end + 5 :])
    return out


def check_keys(pack: Pack) -> None:
    seen: dict[Any, str] = {}
    for rel, (meta, _) in pack.items():
        if rel.startswith(".claude/skills/"):
            for k in ("name", "description"):
                if k not in meta:
                    errors.append(f"{rel}: missing {k}")
            if meta.get("name") != rel.split("/")[2]:
                errors.append(f"{rel}: name differs from its folder")
            continue
        kind = str(meta.get("type"))
        if "type" in meta and kind not in BY_TYPE and kind not in OTHER_TYPES:
            errors.append(f"{rel}: unknown type '{kind}'")
        for k in COMMON + BY_TYPE.get(kind, ()):
            if k not in meta:
                errors.append(f"{rel}: missing {k}")
        ident = meta.get("id")
        if ident in seen:
            errors.append(f"duplicate id {ident}: {rel} and {seen[ident]}")
        seen[ident] = rel


def is_template(meta: dict[str, Any]) -> bool:
    return str(meta.get("id", "")).startswith("TPL") or meta.get("type") == "template"


def has_pass(log_body: str, check: str) -> bool:
    """True when the evidence row of `check` has a result cell that begins with "pass"."""
    return bool(re.search(rf"^\| {check} \|[^|\n]*\|\s*pass\b", log_body, re.M))


def module_ids(pack: Pack) -> set[str]:
    """The module ids of the plan's module map: the first cell of its table rows."""
    body = pack.get(MODULE_MAP, ({}, ""))[1]
    return set(re.findall(r"^\| `([a-z0-9_]+\.[a-z0-9_]+)` \|", body, re.M))


def check_modules(pack: Pack, rel: str, m: dict[str, Any], body: str) -> None:
    """D-076: a package names its modules, each in the map and each with a full contract card."""
    mods = m.get("modules")
    if not mods:
        if m.get("status") != "done" and not m.get("modules_exempt"):
            errors.append(
                f"{rel}: no modules list; every package not yet done names its modules (D-076)"
            )
        return
    known = module_ids(pack)
    for mod in mods:
        if mod not in known:
            errors.append(f"{rel}: names module {mod}, which is not in {MODULE_MAP}")
        head = f"### Module `{mod}`"
        if head not in body:
            errors.append(f"{rel}: no contract card for module {mod}")
            continue
        card = body[body.index(head) + len(head) :]
        ends = [i for i in (card.find("\n### "), card.find("\n## ")) if i >= 0]
        card = card[: min(ends)] if ends else card
        for field in CARD_FIELDS:
            if f"**{field}**" not in card:
                errors.append(f"{rel}: the card of module {mod} has no '{field}'")


def check_packages(pack: Pack) -> None:
    wp = {
        m["id"]: (rel, m, body)
        for rel, (m, body) in pack.items()
        if m.get("type") == "work-package" and not is_template(m)
    }
    for ident, (rel, m, body) in wp.items():
        for key in ("depends_on", "blocks", "parallel_with"):
            for other in m.get(key) or []:
                if other not in wp:
                    errors.append(f"{rel}: {key} names unknown package {other}")
        for other in m.get("depends_on") or []:
            if other in wp and ident not in (wp[other][1].get("blocks") or []):
                errors.append(f"{rel}: depends on {other}, which does not list it under blocks")
        for other in m.get("blocks") or []:
            if other in wp and ident not in (wp[other][1].get("depends_on") or []):
                errors.append(f"{rel}: blocks {other}, which does not depend on it")
        for other in m.get("parallel_with") or []:
            if other in wp and ident not in (wp[other][1].get("parallel_with") or []):
                errors.append(f"{rel}: parallel_with {other} is not mutual")
            if other in (m.get("depends_on") or []):
                errors.append(f"{rel}: parallel with its own dependency {other}")
        for sec in SECTIONS:
            if sec not in body:
                errors.append(f"{rel}: missing section '{sec}'")
        check_modules(pack, rel, m, body)
        reqs = re.findall(r"^\| (R\d+) \|(.*)\|\s*$", body, re.M)
        checks = set(re.findall(r"^\| (V\d+) \|", body, re.M))
        used = set()
        for r, rest in reqs:
            cell = rest.split("|")[-1]
            named = re.findall(r"V\d+", cell)
            rng = re.search(r"V(\d+) to V(\d+)", cell)
            if rng:
                named += [f"V{n}" for n in range(int(rng.group(1)), int(rng.group(2)) + 1)]
            if not named:
                errors.append(f"{rel}: {r} names no check")
            for v in named:
                used.add(v)
                if v not in checks:
                    errors.append(f"{rel}: {r} names {v}, which does not exist")
        for v in sorted(checks - used, key=lambda x: int(x[1:])):
            found = re.search(rf"^\| {v} \|([^|]*)\|", body, re.M)
            if found is None or "Owner acceptance" not in found.group(1):
                warnings.append(f"{rel}: {v} is not named by any requirement")
        if "## 9. Steps" in body and "## 10." in body:
            steps = body[body.index("## 9. Steps") : body.index("## 10.")]
            in_steps = set()
            for grp in re.finditer(r"\(([^)]*)\)", steps):
                in_steps |= set(re.findall(r"R\d+", grp.group(1)))
            for r, _ in reqs:
                if r not in in_steps:
                    warnings.append(f"{rel}: {r} is not named in any step")
        if m.get("status") == "done":
            # Work records live in docs/records/<phase>/ (D-131 item 8).
            log = f"docs/records/{os.path.basename(os.path.dirname(rel))}/{ident}.log.md"
            if log not in pack:
                errors.append(f"{rel}: status is done but {log} does not exist")
            else:
                lbody = pack[log][1]
                for v in sorted(checks):
                    if not has_pass(lbody, v):
                        errors.append(f"{log}: no pass recorded for {v}")
    # cycles
    state: dict[str, int] = {}

    def visit(n: str, trail: list[str]) -> None:
        if state.get(n) == 2:
            return
        if state.get(n) == 1:
            errors.append("dependency cycle: " + " -> ".join(trail + [n]))
            return
        state[n] = 1
        for d in wp[n][1].get("depends_on") or []:
            if d in wp:
                visit(d, trail + [n])
        state[n] = 2

    for n in wp:
        visit(n, [])
    # status files
    for rel, (m, body) in pack.items():
        if m.get("type") != "status" or is_template(m):
            continue
        # D-149: the phase's live page `<phase>.md` lists every package; its archive and backlog
        # beside it do not.
        if os.path.splitext(os.path.basename(rel))[0] != m.get("phase"):
            continue
        for ident, (wrel, wm, _) in wp.items():
            if wm.get("phase") != m.get("phase"):
                continue
            row = re.search(rf"^\| {re.escape(ident)} \|[^|]*\| ([\w-]+) \|", body, re.M)
            if not row:
                errors.append(f"{rel}: no row for {ident}")
            elif row.group(1) != wm.get("status"):
                errors.append(
                    f"{rel}: {ident} is '{row.group(1)}' here but '{wm.get('status')}' in {wrel}"
                )


# D-118: the decision log is never edited, so its entries keep the plan's old paths; they are
# read through the rename. Every other file must use the new paths.
DECISION_LOG = "docs/decisions/decision-log.md"
RENAMES = (
    ("docs/plan/12-build-plan.md", "docs/core-build-plan/12-phases-and-packages.md"),
    ("docs/plan/", "docs/core-build-plan/"),
)


def renamed(path: str) -> str:
    if path == "docs/plan":
        return "docs/core-build-plan"
    for old, new in RENAMES:
        if path.startswith(old):
            return new + path[len(old) :]
    return path


def check_refs(pack: Pack) -> None:
    for rel, (m, body) in pack.items():
        if is_template(m):
            continue
        for ref in m.get("plan_refs") or []:
            hit = re.match(r"(docs/core-build-plan/[\w.-]+\.md)", str(ref))
            if not hit:
                errors.append(f"{rel}: plan_ref names no plan file: {ref}")
                continue
            if hit.group(1) not in pack:
                errors.append(f"{rel}: plan_ref file missing: {hit.group(1)}")
                continue
            plan_body = pack[hit.group(1)][1]
            for sec in set(re.findall(r"§ ?(\d+\.\d+)", str(ref))):
                if not re.search(rf"^## {re.escape(sec)} ", plan_body, re.M):
                    errors.append(f"{rel}: section {sec} is not in {hit.group(1)}")
        if rel.startswith("docs/core-build-plan/"):
            continue
        for hit in re.finditer(r"`([^`\n]+)`", body):
            p = hit.group(1)
            if not re.match(r"^(docs/|\.claude/|CLAUDE\.md|README\.md|tools/|\.github/)", p):
                continue
            if any(c in p for c in "<>*…$") or " " in p:
                continue
            if p.startswith(CREATED_LATER):
                continue
            if rel == DECISION_LOG:
                p = renamed(p)
            if re.search(r"(?:logs|records/[\w.]+)/[\w.]+\.log\.md$", p):
                continue
            if not os.path.exists(os.path.join(ROOT, p.rstrip("/"))):
                errors.append(f"{rel}: path does not exist: {p}")


def main() -> int:
    pack = load()
    check_keys(pack)
    check_packages(pack)
    check_refs(pack)
    claude = os.path.join(ROOT, "CLAUDE.md")
    if os.path.exists(claude):
        n = len(open(claude, encoding="utf-8").read().splitlines())
        if n >= 200:
            errors.append(f"CLAUDE.md has {n} lines. Keep it under 200.")
    print(f"pack check: {len(pack)} files, {len(errors)} errors, {len(warnings)} warnings")
    for e in errors:
        print("  ERROR  ", e)
    for w in warnings:
        print("  warning", w)
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
