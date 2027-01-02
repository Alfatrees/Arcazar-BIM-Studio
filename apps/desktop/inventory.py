#!/usr/bin/env python3
"""Lists every file of the made folder with its component, version and licence, and refuses a file
that has none, or one that is not allowed (B1.22 R2, R3).

    uv run python apps/desktop/inventory.py <folder> [--out <file>]

A file of a Python package is known by the list that the package itself carries. Every other
program or library is known by its name below, so that one nobody has looked at stops the build.
"""

import argparse
import csv
import json
import re
import sys
from collections.abc import Iterator
from dataclasses import asdict, dataclass
from pathlib import Path, PurePosixPath

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "tools/licence"))
from licence import POLICY, allowed, excepted, python_packages  # noqa: E402

OURS = "Arcazar"
MICROSOFT = "Microsoft Visual C++ Redistributable"
# Beside the licences of `tools/licence/policy.json`: our own work, the database's (D-067), fonts,
# and the runtime files that Microsoft lets every program carry.
MORE = {OURS, "PostgreSQL", "OFL-1.1", MICROSOFT}
PROGRAMS = {".exe", ".dll", ".pyd"}

# Programs and libraries by their place, as a regular expression: component and licence.
KNOWN = [
    (r"Arcazar\.exe", "Arcazar, with the crates of THIRD-PARTY-NOTICES.txt", OURS),
    (r".*/(vcruntime140(_1)?|msvcp140)\.dll", "Microsoft C++ runtime", MICROSOFT),
    (
        r"postgresql/bin/((postgres|initdb|pg_ctl|pg_dump|pg_restore)\.exe|libpq\.dll)"
        r"|postgresql/lib/(plpgsql|dict_snowball|libpqwalreceiver|[a-z0-9_]+_and_[a-z0-9_]+)\.dll",
        "PostgreSQL, with zlib",
        "PostgreSQL",
    ),
    (r"python/(python|pythonw)\.exe", "Python", "PSF-2.0"),
    (r"python/python3(14)?\.dll", "Python", "PSF-2.0"),
    (r"python/DLLs/lib(crypto|ssl)-3[a-z0-9-]*\.dll", "OpenSSL", "Apache-2.0"),
    (r"python/DLLs/libffi-8\.dll", "libffi", "MIT"),
    # zlib-ng (Zlib), xz (0BSD), expat (MIT), mpdecimal (BSD-2-Clause) and zstd (BSD-3-Clause)
    # are inside those of these that need them.
    (r"python/DLLs/[a-z_0-9]+\.pyd", "Python", "PSF-2.0"),
]
# Everything else, by where it stands.
PLACES = [
    (r"resources/.*\.(ttf|woff2?)", "Geist", "OFL-1.1"),
    (r"resources/.*", OURS, OURS),
    (r"(version|THIRD-PARTY-NOTICES)\.txt", OURS, OURS),
    (r"postgresql/.*", "PostgreSQL", "PostgreSQL"),
    (r"python/(Lib/(?!site-packages/).*|BUILD|LICENSE\.txt|[^/]*\.txt)", "Python", "PSF-2.0"),
]


@dataclass(frozen=True)
class Part:
    file: str
    component: str
    version: str
    licence: str


def _packages(site: Path) -> dict[str, tuple[str, str]]:
    """Of each file under `site-packages`, the package and its version, by their own lists."""
    found = {}
    for listed in site.glob("*.dist-info/RECORD"):
        name, _, version = listed.parent.name.removesuffix(".dist-info").partition("-")
        with listed.open(encoding="utf-8", newline="") as rows:
            for row in csv.reader(rows):
                found[PurePosixPath(row[0]).as_posix()] = (name, version)
    return found


def _source(name: str) -> str:
    """Of a compiled module, the source it was made from."""
    made = re.fullmatch(r"(.*?)__pycache__/([^/]+?)\.cpython-\d+(?:\.opt-\d)?\.pyc", name)
    return f"{made[1]}{made[2]}.py" if made else name


def _plain(name: str) -> str:
    return re.sub(r"[-_.]+", "-", name).lower()


def parts(folder: Path, licences: dict[str, str], versions: dict[str, str]) -> Iterator[Part]:
    """Every file of the folder. `licences`: of each Python package, by its plain name."""
    site = "python/Lib/site-packages/"
    packages = _packages(folder / site)
    for path in sorted(p for p in folder.rglob("*") if p.is_file()):
        file = path.relative_to(folder).as_posix()
        if file.startswith(site):
            name, version = packages.get(_source(file.removeprefix(site)), ("", ""))
            yield Part(file, name, version, licences.get(_plain(name), ""))
            continue
        table = KNOWN if path.suffix.lower() in PROGRAMS else PLACES
        for pattern, component, licence in table:
            if re.fullmatch(pattern, file):
                version = versions.get(component.split(",")[0], "")
                yield Part(file, component, version, licence)
                break
        else:
            yield Part(file, "", "", "")


def faults(found: list[Part]) -> list[str]:
    own = {_plain(n) for n in POLICY["own_packages"]["python"]}
    return [
        f"{p.file}: {f'licence {p.licence!r} is not allowed' if p.licence else 'no licence known'}"
        for p in found
        if not (
            p.licence in MORE
            or _plain(p.component) in own
            or (p.licence and allowed(p.licence))
            or excepted("python", _plain(p.component), p.licence)
        )
    ]


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("folder", type=Path)
    parser.add_argument("--out", type=Path)
    options = parser.parse_args()
    folder: Path = options.folder.resolve()
    sources = json.loads((folder / "postgresql/built.json").read_text("utf-8"))["sources"]
    shell = (folder / "version.txt").read_text("utf-8").split()[0]
    versions = {
        "Python": (ROOT / ".python-version").read_text("utf-8").strip(),
        "PostgreSQL": next(re.findall(r"\d+\.\d+", n)[0] for n in sources if "postgresql" in n),
        OURS: shell,
    }
    licences = {_plain(n): v for n, v in python_packages(str(folder / "python/python.exe"))}
    found = list(parts(folder, licences, versions))
    wrong = faults(found)
    kinds: dict[tuple[str, str, str], int] = {}
    for p in found:
        kind = (p.component, p.version, p.licence)
        kinds[kind] = kinds.get(kind, 0) + 1
    for (component, version, licence), count in sorted(kinds.items()):
        print(f"{count:6} {component} {version}: {licence}")
    if options.out:
        options.out.write_text(json.dumps([asdict(p) for p in found], indent=0), "utf-8")
    for line in wrong[:50]:
        print("ERROR", line)
    print(f"inventory: {len(found)} files, {len(wrong)} without an allowed licence")
    return 1 if wrong else 0


if __name__ == "__main__":
    sys.exit(main())
