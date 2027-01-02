#!/usr/bin/env python3
"""Copies the official bye-law documents to where the tools read them (B1.31 R26).

    documents.py [--source bye-law-sources] [--target data/packs]

Every file of `SHA256SUMS` is compared with its fingerprint before it is copied, and a file already
there is replaced when it differs. A file that is missing, changed or not listed is named, and
then nothing is copied.
"""

import argparse
import hashlib
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SUMS = "SHA256SUMS"


def listed(source: Path) -> dict[str, str]:
    """Each file of the list with its fingerprint."""
    lines = (source / SUMS).read_text(encoding="utf-8").splitlines()
    pairs = (line.split(maxsplit=1) for line in lines if line.strip())
    return {name.strip().lstrip("*").removeprefix("./"): digest for digest, name in pairs}


def digest(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def problems(source: Path, files: dict[str, str]) -> list[str]:
    found = []
    for name, want in files.items():
        if not (source / name).is_file():
            found.append(f"{name}: is missing")
        elif digest(source / name) != want:
            found.append(f"{name}: differs from its fingerprint in {SUMS}")
    there = {p.relative_to(source).as_posix() for p in source.rglob("*") if p.is_file()}
    found += [f"{n}: is not listed in {SUMS}" for n in sorted(there - {*files, SUMS, "README.md"})]
    return found


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--source", type=Path, default=ROOT / "bye-law-sources")
    parser.add_argument("--target", type=Path, default=ROOT / "data" / "packs")
    args = parser.parse_args()
    files = listed(args.source)
    found = problems(args.source, files)
    if found:
        print("\n".join(found), file=sys.stderr)
        return 1
    copied = 0
    for name, want in files.items():
        to = args.target / name
        if not to.is_file() or digest(to) != want:
            to.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(args.source / name, to)
            copied += 1
    print(f"bye-law documents: {len(files)} files as listed, {copied} copied")
    return 0


if __name__ == "__main__":
    sys.exit(main())
