#!/usr/bin/env python3
"""Licence check for the web and Python dependencies, direct and indirect.

Rust is checked by cargo-deny with `deny.toml`, which carries the same allow list.

    licence.py expr "<licence expression>"      judge one expression
    licence.py web --dir <folder>               judge every package pnpm installed there
    licence.py python --python <interpreter>    judge every package in that environment

Only the licences in `policy.json` pass. They are the "Allowed" group of the engineering
rules. MPL-2.0, LGPL and OFL-1.1 are allowed only under conditions, so a package under one
of them passes only when it is listed under `exceptions` with the reason. Anything else,
including an unknown or missing licence, fails. Exit code 0 means every package passed.
"""

import argparse
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path
from typing import Any

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from common import report  # noqa: E402

POLICY: dict[str, Any] = json.loads(
    (Path(__file__).parent / "policy.json").read_text(encoding="utf-8")
)
ALLOWED = set(POLICY["allowed"])
ALLOWED_WITH = set(POLICY["allowed_with_exception"])
TOKEN = re.compile(r"\(|\)|[A-Za-z0-9][A-Za-z0-9.+-]*")


def allowed(expression: str) -> bool:
    """True when the licence expression can be met using allowed licences only.

    `A OR B` passes when either side passes. `A AND B` passes when both do. `A WITH x`
    passes only when that pair is listed in the policy. Several licences separated by `;` must all pass. Text that is not
    a licence expression fails.
    """
    parts = [part.strip() for part in expression.split(";")]
    return all(_one(part) for part in parts)


def _one(expression: str) -> bool:
    expression = POLICY["names"].get(expression, expression)
    tokens = TOKEN.findall(expression)
    if not tokens or "".join(tokens) != re.sub(r"\s+", "", expression):
        return False
    try:
        result, rest = _either(tokens)
    except IndexError, ValueError:
        return False
    return result and not rest


def _either(tokens: list[str]) -> tuple[bool, list[str]]:
    result, tokens = _both(tokens)
    while tokens and tokens[0].upper() == "OR":
        other, tokens = _both(tokens[1:])
        result = result or other
    return result, tokens


def _both(tokens: list[str]) -> tuple[bool, list[str]]:
    result, tokens = _single(tokens)
    while tokens and tokens[0].upper() == "AND":
        other, tokens = _single(tokens[1:])
        result = result and other
    return result, tokens


def _single(tokens: list[str]) -> tuple[bool, list[str]]:
    head, tokens = tokens[0], tokens[1:]
    if head == "(":
        result, tokens = _either(tokens)
        if tokens[0] != ")":
            raise ValueError(")")
        return result, tokens[1:]
    if head == ")" or head.upper() in ("AND", "OR", "WITH"):
        raise ValueError(head)
    if tokens and tokens[0].upper() == "WITH":
        return f"{head} WITH {tokens[1]}" in ALLOWED_WITH, tokens[2:]
    return head in ALLOWED, tokens


def excepted(ecosystem: str, name: str, licence: str) -> bool:
    """True when the package is listed as an exception under exactly this licence.

    An entry marked `platform_builds` also covers the per-platform builds of its package,
    named `<name>-<platform>`. Any other entry covers exactly its own name.
    """
    licence = POLICY["names"].get(licence, licence)
    return any(
        entry["ecosystem"] == ecosystem
        and entry["licence"] == licence
        and (
            name == entry["name"]
            or (entry.get("platform_builds") is True and name.startswith(entry["name"] + "-"))
        )
        for entry in POLICY["exceptions"]
    )


def judge(ecosystem: str, packages: list[tuple[str, str]]) -> list[str]:
    """The findings for a list of (package name, licence expression)."""
    own = set(POLICY["own_packages"].get(ecosystem, []))
    findings = []
    for name, licence in sorted(set(packages)):
        if name in own or allowed(licence) or excepted(ecosystem, name, licence):
            continue
        findings.append(f"{ecosystem} package {name}: licence '{licence}' is not allowed")
    return findings


def _command(*cmd: str, cwd: Path | None = None) -> str:
    exe = shutil.which(cmd[0]) or cmd[0]
    done = subprocess.run(
        [exe, *cmd[1:]],
        cwd=cwd,
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        check=False,
    )
    if done.returncode != 0:
        sys.exit(f"{' '.join(cmd)} failed:\n{done.stdout}{done.stderr}")
    return done.stdout


def web_packages(folder: Path) -> list[tuple[str, str]]:
    """Every package pnpm installed in `folder`, with its licence."""
    cmd = ["pnpm", "licenses", "list", "--json"]
    if (folder / "pnpm-workspace.yaml").exists():
        cmd.append("-r")
    else:
        cmd.append("--ignore-workspace")
    listing = json.loads(_command(*cmd, cwd=folder) or "{}")
    return [
        (str(package["name"]), str(licence))
        for licence, group in listing.items()
        for package in group
    ]


def python_packages(interpreter: str) -> list[tuple[str, str]]:
    """Every package in the environment of `interpreter`, with its licence."""
    listing = json.loads(
        _command(
            sys.executable,
            "-m",
            "piplicenses",
            "--python",
            interpreter,
            "--from=mixed",
            "--format=json",
        )
    )
    return [(str(package["Name"]), str(package["License"])) for package in listing]


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    sub = parser.add_subparsers(dest="mode", required=True)
    sub.add_parser("expr").add_argument("expression")
    sub.add_parser("web").add_argument("--dir", type=Path, default=Path.cwd())
    sub.add_parser("python").add_argument("--python", default=sys.executable)
    args = parser.parse_args()
    if args.mode == "expr":
        verdict = allowed(args.expression)
        print(f"'{args.expression}':", "allowed" if verdict else "not allowed")
        return 0 if verdict else 1
    if args.mode == "web":
        packages = web_packages(args.dir)
    else:
        packages = python_packages(args.python)
    print(f"licence check, {args.mode}: {len(packages)} packages read")
    if not packages:
        return report(f"licence check, {args.mode}", ["no package was found: nothing was checked"])
    return report(f"licence check, {args.mode}", judge(args.mode, packages))


if __name__ == "__main__":
    sys.exit(main())
