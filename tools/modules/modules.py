#!/usr/bin/env python3
"""The module register (D-076): who owns a file, a module's tests, and the register's check.

    modules.py check [--register <file>]        every file owned, ids in the plan, tests exist, no loops,
                                                every import between modules declared (B1.31 R20)
    modules.py owner <file> ...                 JSON: the module that owns each file
    modules.py test <id> [--dry-run]            the module's tests, then the quick tests of every module it affects
    modules.py test <id> --own [--dry-run]      the module's own tests only (D-150: locally; dependents run on GitHub)
    modules.py alone <id>                       a server module's own Python tests, while no module that
                                                depends on it can be loaded (B1.22 R37)

A module's own tests are its cargo, pytest, vitest and browser (e2e) tests. A module that
depends on it runs its quick tests only (cargo, pytest, vitest), so a change to one module
proves its neighbours still work with it without running the whole suite.
"""

import argparse
import json
import os
import re
import shlex
import shutil
import subprocess
import sys
import tomllib
from pathlib import Path
from typing import Any

sys.path.insert(0, str(Path(__file__).resolve().parent))
import imports  # noqa: E402

Module = dict[str, Any]
ROOT = Path(__file__).resolve().parents[2]
REGISTER = ROOT / "tools" / "modules" / "modules.toml"
MODULE_MAP = ROOT / "docs" / "core-build-plan" / "14-modules.md"
# Every tracked file under these folders must belong to a module.
OWNED_ROOTS = ("crates/", "services/", "apps/web/", "infra/", "tools/")
WEB = ROOT / "apps" / "web"


def load(path: Path) -> dict[str, Module]:
    mods: dict[str, Module] = tomllib.loads(path.read_text(encoding="utf-8")).get("modules", {})
    return mods


def owner(mods: dict[str, Module], file: str) -> str | None:
    """The module whose longest path matches the file: a folder ends in "/", a file is exact."""
    best, length = None, -1
    for ident, mod in mods.items():
        for p in mod.get("paths", []):
            hit = file.startswith(p) if p.endswith("/") else file == p
            if hit and len(p) > length:
                best, length = ident, len(p)
    return best


def tracked() -> list[str]:
    done = subprocess.run(
        ["git", "ls-files", *OWNED_ROOTS],
        capture_output=True,
        text=True,
        encoding="utf-8",
        cwd=ROOT,
        check=True,
    )
    return [f for f in done.stdout.splitlines() if f]


def plan_ids() -> set[str]:
    body = MODULE_MAP.read_text(encoding="utf-8")
    return set(re.findall(r"^\| `([a-z0-9_]+\.[a-z0-9_]+)` \|", body, re.M))


def cargo_problems(ident: str, args: str) -> list[str]:
    words = shlex.split(args)
    out = []
    crates = [words[i + 1] for i, w in enumerate(words) if w == "-p" and i + 1 < len(words)]
    for crate in crates:
        if not (ROOT / "crates" / crate / "Cargo.toml").exists():
            out.append(f"{ident}: cargo names crate {crate}, which is not in crates/")
    for i, w in enumerate(words):
        if w == "--test" and i + 1 < len(words):
            if not any(
                (ROOT / "crates" / c / "tests" / f"{words[i + 1]}.rs").exists() for c in crates
            ):
                out.append(f"{ident}: cargo names test {words[i + 1]}, which does not exist")
    return out


def problems(mods: dict[str, Module]) -> list[str]:
    out: list[str] = []
    known = plan_ids()
    seen: dict[str, str] = {}
    for ident, mod in mods.items():
        if ident not in known:
            out.append(f"{ident}: not in the plan's module map, docs/core-build-plan/14-modules.md")
        for p in mod.get("paths", []):
            if not (ROOT / p).exists():
                out.append(f"{ident}: path {p} does not exist")
            if p in seen:
                out.append(f"{ident}: path {p} is also owned by {seen[p]}")
            seen[p] = ident
        for dep in needs(mod):
            if dep not in mods:
                out.append(f"{ident}: depends on {dep}, which is not in the register")
        for args in mod.get("cargo", []):
            out += cargo_problems(ident, args)
        for p in mod.get("pytest", []) + mod.get("pytest_through", []):
            if not (ROOT / p.split("::")[0]).exists():
                out.append(f"{ident}: test {p} does not exist")
        for p in mod.get("vitest", []) + mod.get("e2e", []):
            if not (WEB / p).exists():
                out.append(f"{ident}: test {p} does not exist in apps/web")
    out += loops(mods) + against_order(mods)
    files = tracked()
    for f in files:
        if owner(mods, f) is None:
            out.append(f"{f}: owned by no module")
    return out + undeclared(mods, files)


def needs(mod: Module) -> list[str]:
    """Every module this one uses: in order, and the imports that run against the order."""
    return [*mod.get("depends_on", []), *mod.get("also_imports", [])]


def python_tests(mod: Module) -> list[str]:
    """All its Python tests. One named in `pytest_through` inside a file of `pytest` runs there."""
    own: list[str] = mod.get("pytest", [])
    folders = tuple(p for p in own if p.endswith("/"))
    through = mod.get("pytest_through", [])
    return own + [p for p in through if p.split("::")[0] not in own and not p.startswith(folders)]


def below(mods: dict[str, Module], ident: str) -> set[str]:
    """This module and every module it stands on, directly or through others."""
    found, left = {ident}, [ident]
    while left:
        for dep in mods[left.pop()].get("depends_on", []):
            if dep not in found:
                found.add(dep)
                left.append(dep)
    return found


def against_order(mods: dict[str, Module]) -> list[str]:
    """The server and the agents have no ring (B1.22 R37): none of their modules may be let off
    the order with `also_imports`, and the order itself has no loop."""
    return [
        f"{ident}: also_imports {', '.join(mod['also_imports'])}: a module of the server or the"
        " agents may use only what is below it"
        for ident, mod in mods.items()
        if ident.startswith(("server.", "agents.")) and mod.get("also_imports")
    ]


def undeclared(mods: dict[str, Module], files: list[str], root: Path = ROOT) -> list[str]:
    """Each module whose code imports another that the register does not name for it, with the
    first place where it does."""
    found: dict[tuple[str, str], str] = {}
    for file, line, target in imports.used(root, files):
        user, other = owner(mods, file), owner(mods, target)
        if user and other and user != other and other not in needs(mods[user]):
            found.setdefault((user, other), f"{file}:{line}")
    return [
        f"{user}: {place} imports {other}, which the register does not name for it"
        for (user, other), place in sorted(found.items())
    ]


def loops(mods: dict[str, Module]) -> list[str]:
    state: dict[str, int] = {}
    found: list[str] = []

    def visit(ident: str, trail: list[str]) -> None:
        if state.get(ident) == 1:
            found.append("dependency loop: " + " -> ".join([*trail[trail.index(ident) :], ident]))
            return
        if state.get(ident) == 2 or ident not in mods:
            return
        state[ident] = 1
        for dep in mods[ident].get("depends_on", []):
            visit(dep, [*trail, ident])
        state[ident] = 2

    for ident in mods:
        visit(ident, [])
    return found


def commands(mod: Module, quick: bool) -> list[str]:
    out = [f"cargo test --locked {a}" for a in mod.get("cargo", [])]
    if python_tests(mod):
        # Speed budgets run in GitHub's Speed job only (D-157).
        out.append('uv run pytest -q -m "not speed" ' + " ".join(python_tests(mod)))
    if mod.get("vitest"):
        out.append("pnpm --dir apps/web exec vitest run " + " ".join(mod["vitest"]))
    if mod.get("e2e") and not quick:
        out.append(
            "pnpm --dir apps/web exec playwright test --project=chromium " + " ".join(mod["e2e"])
        )
    return out


def affected(mods: dict[str, Module], idents: set[str]) -> list[str]:
    """These modules, then every module that depends on them directly or through others, each
    once."""
    found = set(idents)
    while True:
        more = {o for o, m in mods.items() if found & set(needs(m))}
        if more <= found:
            break
        found |= more
    return sorted(idents) + sorted(found - idents)


def quick_steps(
    mods: dict[str, Module], idents: set[str], marker: str, own: bool = False
) -> list[tuple[str, list[str]]]:
    """The quick tests of these modules and of every module `affected` by them, each test once;
    with `own`, of these modules alone.
    `marker` filters the Python tests (for example "not slow and not database")."""
    order = sorted(idents) if own else affected(mods, idents)
    out: list[tuple[str, list[str]]] = []
    seen: set[tuple[str, ...]] = set()
    for ident in order:
        mod = mods[ident]
        found = [
            (f"{ident}: cargo {a}", ["cargo", "test", "--locked", *shlex.split(a)])
            for a in mod.get("cargo", [])
        ]
        if python_tests(mod):
            found.append(
                (
                    f"{ident}: pytest",
                    ["uv", "run", "pytest", "-q", "-m", marker, *python_tests(mod)],
                )
            )
        if mod.get("vitest"):
            found.append(
                (
                    f"{ident}: vitest",
                    ["pnpm", "--dir", "apps/web", "exec", "vitest", "run", *mod["vitest"]],
                )
            )
        for name, argv in found:
            if tuple(argv) not in seen:
                seen.add(tuple(argv))
                out.append((name, argv))
    return out


def plan_tests(mods: dict[str, Module], ident: str, own: bool = False) -> list[str]:
    lines = [f"# {ident}: its own tests", *commands(mods[ident], quick=False)]
    if own:
        return lines
    for other in affected(mods, {ident})[1:]:
        lines += [f"# {other}: depends on {ident}, quick tests"]
        lines += commands(mods[other], quick=True)
    return lines


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    sub = parser.add_subparsers(dest="what", required=True)
    c = sub.add_parser("check")
    c.add_argument("--register", type=Path, default=REGISTER)
    o = sub.add_parser("owner")
    o.add_argument("files", nargs="+")
    t = sub.add_parser("test")
    t.add_argument("ident")
    t.add_argument("--dry-run", action="store_true")
    t.add_argument("--own", action="store_true", help="the module's own tests only")
    a = sub.add_parser("alone", help="a server module's Python tests, with only what it stands on")
    a.add_argument("ident")
    args = parser.parse_args()

    if args.what == "check":
        try:
            mods = load(args.register)
        except tomllib.TOMLDecodeError as exc:
            print(f"{args.register}: does not parse: {exc}\n1 problems")
            return 1
        found = problems(mods)
        for line in found:
            print(f"  {line}")
        print(f"module register: {len(mods)} modules, {len(found)} problems")
        return 1 if found else 0

    mods = load(REGISTER)
    if args.what == "owner":
        owners = {f: owner(mods, f.replace("\\", "/")) for f in args.files}
        for f, who in owners.items():
            if who is None:
                print(f"{f}: owned by no module (tools/modules/modules.toml)", file=sys.stderr)
        print(json.dumps(owners, indent=2))
        return 1 if None in owners.values() else 0

    if args.ident not in mods:
        print(f"{args.ident}: no such module in tools/modules/modules.toml", file=sys.stderr)
        return 1
    if args.what == "alone":
        tests = mods[args.ident].get("pytest", [])
        if not tests:
            print(f"{args.ident}: no Python tests that can run alone", file=sys.stderr)
            return 1
        return subprocess.run(
            [sys.executable, "-m", "pytest", "-q", "-m", "not speed", *tests]
            + [f"--deselect={p}" for p in mods[args.ident].get("pytest_through", [])],
            cwd=ROOT,
            env={**os.environ, "ARCAZAR_ALONE": args.ident},
            check=False,
        ).returncode
    lines = plan_tests(mods, args.ident, args.own)
    if args.dry_run:
        print("\n".join(lines))
        return 0
    failed = []
    for line in lines:
        if line.startswith("#"):
            print(line, flush=True)
            continue
        print(f"$ {line}", flush=True)
        words = shlex.split(line)
        program = shutil.which(words[0])
        if (
            program is None
            or subprocess.run([program, *words[1:]], cwd=ROOT, check=False).returncode != 0
        ):
            failed.append(line)
    for line in failed:
        print(f"FAILED: {line}")
    print(
        f"{args.ident}: {len(failed)} of {sum(not x.startswith('#') for x in lines)} test commands failed"
    )
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
