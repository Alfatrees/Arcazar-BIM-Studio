"""What each module's code really uses (B1.31 R20, backlog 38): the imports between our own files.

Read from the source text: Python's `import`, TypeScript's `import` and `export ... from`, and
Rust's paths into another crate or another file of the same crate. Tests are left out, because a
test may reach wherever it has to. `modules.py check` compares the result with the register.
"""

import ast
import re
import tomllib
from collections.abc import Callable, Iterator
from pathlib import Path

# Folders from which Python files are imported by their bare name.
PYTHON_ROOTS = ("services/api/src/", "services/hello/src/", "tools/")
WEB_ENDS = ("", ".ts", ".tsx", "/index.ts", "/index.tsx")
TS_IMPORT = re.compile(
    r"""(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+|\bnew URL\(\s*)["'](\.{1,2}/[^"'?]+)"""
)
RUST_COMMENT = re.compile(r"//[^\n]*|/\*.*?\*/", re.S)
RUST_TESTS = re.compile(r"#\[cfg\(test\)\]\s*(?:pub\s+)?mod\s+\w+\s*\{.*", re.S)


def is_test(file: str) -> bool:
    name = file.rsplit("/", 1)[-1]
    parts = file.split("/")
    return (
        "tests" in parts
        or "benches" in parts
        or "examples" in parts
        or ".test." in name
        or ".spec." in name
        or name.startswith("test_")
        or name in ("conftest.py", "build.rs")
    )


def used(root: Path, files: list[str]) -> Iterator[tuple[str, int, str]]:
    """For each of our files: itself, the line, and another of our files that it uses."""
    known = set(files)
    readers: dict[str, Callable[[str, str, set[str]], Iterator[tuple[int, str]]]] = {
        ".py": _python,
        ".ts": _typescript,
        ".tsx": _typescript,
        ".rs": lambda f, t, k: _rust(f, t, k, _crates(root, f)),
    }
    for file in files:
        reader = readers.get(Path(file).suffix)
        if reader is None or is_test(file) or not (root / file).is_file():
            continue
        text = (root / file).read_text(encoding="utf-8")
        for line, target in reader(file, text, known):
            if target != file:
                yield file, line, target


def _python(file: str, text: str, known: set[str]) -> Iterator[tuple[int, str]]:
    def find(name: str) -> str | None:
        path = name.replace(".", "/")
        tops = [r for r in PYTHON_ROOTS if r != "tools/"]
        tops += [f"{file.rsplit('/', 1)[0]}/", "tools/"]
        tops += [
            f"{k.rsplit('/', 1)[0]}/"
            for k in known
            if k.startswith("tools/") and k.endswith(f"/{path}.py")
        ]
        for top in tops:
            for end in (".py", "/__init__.py"):
                if top + path + end in known:
                    return top + path + end
        return None

    for node in ast.walk(ast.parse(text)):
        names: list[str] = []
        if isinstance(node, ast.Import):
            names = [a.name for a in node.names]
        elif isinstance(node, ast.ImportFrom):
            base = node.module or ""
            if node.level:
                top = file.rsplit("/", node.level)[0]
                src = next((r for r in PYTHON_ROOTS if top.startswith(r)), "")
                base = ".".join(p for p in (top[len(src) :].replace("/", "."), base) if p)
            # `from package import part`: the part itself, when it is a file.
            names = [f"{base}.{a.name}" if find(f"{base}.{a.name}") else base for a in node.names]
        else:
            continue
        for target in {find(n) for n in names} - {None}:
            assert target is not None
            yield node.lineno, target


def _typescript(file: str, text: str, known: set[str]) -> Iterator[tuple[int, str]]:
    for hit in TS_IMPORT.finditer(text):
        parts = file.split("/")[:-1]
        for step in hit[1].split("/"):
            if step == "..":
                parts.pop()
            elif step != ".":
                parts.append(step)
        # The source is named by what it becomes: `./store.js` is `store.ts` or `store.tsx`.
        path = "/".join(parts).removesuffix(".js")
        for end in WEB_ENDS:
            if path + end in known:
                yield text.count("\n", 0, hit.start()) + 1, path + end
                break


def _crates(root: Path, file: str) -> dict[str, str]:
    """Our crates as this file's crate calls them, each with its folder."""
    home = root / file.split("/src/")[0]
    if not (home / "Cargo.toml").is_file():
        return {}
    wanted = tomllib.loads((home / "Cargo.toml").read_text(encoding="utf-8")).get(
        "dependencies", {}
    )
    return {
        name.replace("-", "_"): (home / on["path"]).resolve().relative_to(root).as_posix()
        for name, on in wanted.items()
        if isinstance(on, dict) and "path" in on
    }


def _rust(
    file: str, text: str, known: set[str], crates: dict[str, str]
) -> Iterator[tuple[int, str]]:
    if "/src/" not in file:
        return
    crate, inside = file.split("/src/", 1)
    here = inside.removesuffix(".rs").removesuffix("/mod").split("/")
    here = [] if here in (["lib"], ["main"]) else here
    blank = RUST_TESTS.sub("", RUST_COMMENT.sub(lambda m: re.sub(r"[^\n]", " ", m[0]), text))

    def resolve(home: str, path: list[str]) -> str:
        best = f"{home}/src/lib.rs"
        for n in range(1, len(path) + 1):
            stem = f"{home}/src/{'/'.join(path[:n])}"
            hit = next((f for f in (f"{stem}.rs", f"{stem}/mod.rs") if f in known), None)
            if hit is None:
                break
            best = hit
        return best

    for hit in re.finditer(r"(?<![\w:])(\w+)::((?:\w+::)*)(\{[^;]*?\}(?=\s*;)|\w+)", blank, re.S):
        first, middle, last = hit[1], [s for s in hit[2].split("::") if s], hit[3]
        if first in crates and crates[first] != crate:
            home, path = crates[first], middle
        elif first == "crate":
            home, path = crate, middle
        elif first == "super":
            up = here[:-1]
            while middle and middle[0] == "super":
                up, middle = up[:-1], middle[1:]
            home, path = crate, [*up, *middle]
        elif re.search(r"\buse\s+$", blank[: hit.start()][-12:]) and resolve(
            crate, [*here, first]
        ) != resolve(crate, here):
            home, path = crate, [*here, first, *middle]
        else:
            continue
        line = blank.count("\n", 0, hit.start()) + 1
        ends = re.findall(r"(?:^\{|,)\s*(\w+(?:::\w+)*)", last) if last.startswith("{") else [last]
        for end in ends:
            yield line, resolve(home, [*path, *end.split("::")])
