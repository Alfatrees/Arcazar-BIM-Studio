#!/usr/bin/env python3
"""Register check: every direct dependency is in `docs/libraries.md`, with a licence and a version.

    register_check.py [folder]

Reads the direct dependencies from every `Cargo.toml`, `package.json` and `pyproject.toml`
and looks for each name in the first column of the tables of the register. A name matches
when it appears there as a whole word, in any letter case. A library under "Ruled out"
does not count. A row with an empty `Version` cell does not register an installed library: a
`planned` row stays planned until its version is written. Our own package names count only in
their own language, so a Rust dependency cannot pass under the name of one of our web packages.
Exit code 0 means every dependency is registered.
"""

import json
import re
import sys
import tomllib
from pathlib import Path
from typing import Any

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from common import list_files, report  # noqa: E402

WORD = re.compile(r"[@A-Za-z0-9][@A-Za-z0-9/._-]*")
CARGO_TABLES = ("dependencies", "dev-dependencies", "build-dependencies")
NPM_TABLES = ("dependencies", "devDependencies", "optionalDependencies", "peerDependencies")


def normal(name: str) -> str:
    """One spelling for a package name: lower case, with `_` and `.` as `-`."""
    return re.sub(r"[_.]", "-", name.lower()).strip("-")


def cargo(data: dict[str, Any]) -> tuple[set[str], set[str]]:
    """(own names, dependency names) of one Cargo.toml."""
    own = {data["package"]["name"]} if "package" in data else set()
    tables = [data.get(key, {}) for key in CARGO_TABLES]
    tables.append(data.get("workspace", {}).get("dependencies", {}))
    for target in data.get("target", {}).values():
        tables += [target.get(key, {}) for key in CARGO_TABLES]
    deps = set()
    for table in tables:
        for name, spec in table.items():
            if isinstance(spec, dict) and ("path" in spec or spec.get("workspace")):
                continue
            deps.add(spec.get("package", name) if isinstance(spec, dict) else name)
    return own, deps


def npm(data: dict[str, Any]) -> tuple[set[str], set[str]]:
    """(own names, dependency names) of one package.json."""
    own = {data["name"]} if "name" in data else set()
    deps = set()
    for key in NPM_TABLES:
        for name, spec in data.get(key, {}).items():
            if str(spec).startswith("npm:"):
                deps.add(str(spec)[4:].rsplit("@", 1)[0])
            elif not str(spec).startswith(("workspace:", "file:", "link:")):
                deps.add(name)
    return own, deps


def python(data: dict[str, Any]) -> tuple[set[str], set[str]]:
    """(own names, dependency names) of one pyproject.toml."""
    project = data.get("project", {})
    own = {project["name"]} if "name" in project else set()
    listed = list(project.get("dependencies", []))
    for group in project.get("optional-dependencies", {}).values():
        listed += group
    for group in data.get("dependency-groups", {}).values():
        listed += [item for item in group if isinstance(item, str)]
    listed += data.get("build-system", {}).get("requires", [])
    deps = {match.group(0) for item in listed if (match := WORD.match(item))}
    return own, deps


def cell_names(cell: str) -> set[str]:
    """The package names a name cell registers.

    These are each name in backticks, and each part between commas of the rest, taken whole
    and without what is in brackets. A single word inside a longer name registers nothing.
    """
    cell = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", cell)
    names = {normal(name) for name in re.findall(r"`([^`]+)`", cell)}
    rest = re.sub(r"\([^)]*\)|`[^`]*`", "", cell)
    names |= {normal(part.strip()) for part in rest.split(",") if part.strip()}
    return names


def register(text: str) -> dict[str, str]:
    """Each registered name, with what its row lacks: "" when complete, else "licence" or "version"."""
    found: dict[str, str] = {}
    columns: dict[str, int] = {}
    ruled_out = False
    for line in text.splitlines():
        if line.startswith("#"):
            ruled_out = any(word in line.lower() for word in ("ruled out", "data sources"))
            columns = {}
            continue
        if not line.startswith("|"):
            continue
        cells = [cell.strip() for cell in line.strip().strip("|").split("|")]
        if "Licence" in cells:
            columns = {key: cells.index(key) for key in ("Licence", "Version") if key in cells}
            continue
        if not columns or ruled_out or set(cells[0]) <= {"-", " ", ":"}:
            continue
        lacks = ""
        for key in ("Licence", "Version"):
            column = columns.get(key)
            if column is None or column >= len(cells) or not cells[column]:
                lacks = key.lower()
                break
        for name in cell_names(cells[0]):
            if found.get(name) != "":
                found[name] = lacks
    return found


def main() -> int:
    root = Path(sys.argv[1] if len(sys.argv) > 1 else ".").resolve()
    readers = {"Cargo.toml": cargo, "package.json": npm, "pyproject.toml": python}
    own: dict[str, set[str]] = {kind: set() for kind in readers}
    wanted: list[tuple[str, str, str]] = []
    for rel in list_files(root):
        kind = Path(rel).name
        reader = readers.get(kind)
        if reader is None:
            continue
        raw = (root / rel).read_text(encoding="utf-8")
        data = json.loads(raw) if rel.endswith(".json") else tomllib.loads(raw)
        names, deps = reader(data)
        own[kind] |= {normal(name) for name in names}
        wanted += [(kind, rel, dep) for dep in sorted(deps)]
    registered = register((root / "docs" / "libraries.md").read_text(encoding="utf-8"))
    findings = []
    for kind, rel, dep in wanted:
        if normal(dep) in own[kind]:
            continue
        lacks = registered.get(normal(dep))
        if lacks is None:
            findings.append(f"{rel}: {dep} is not in docs/libraries.md")
        elif lacks:
            findings.append(f"{rel}: {dep} has no {lacks} in docs/libraries.md")
    print(f"register check: {len(wanted)} direct dependencies read")
    return report("register check", findings)


if __name__ == "__main__":
    sys.exit(main())
