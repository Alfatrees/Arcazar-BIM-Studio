#!/usr/bin/env python3
"""Skipped-test check: no test is ignored, skipped, run alone or expected to fail.

    skipped_tests.py [folder]

Reads the Rust, TypeScript, JavaScript and Python files and fails on any marker that keeps
a test from running or from counting. Exit code 0 means none was found.
"""

import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from common import list_files, read_text, report  # noqa: E402

RUST = [re.compile(r"#\[\s*ignore\b"), re.compile(r"#\[\s*cfg_attr\([^\]]*\bignore\b")]
WEB = [
    re.compile(
        r"\b(?:it|test|describe|suite|bench)(?:\.\w+)*\."
        r"(?:skip|only|todo|fixme|fails|fail|skipIf|runIf)\b"
    ),
    re.compile(r"\b(?:xit|xtest|xdescribe|fit|fdescribe)\s*\("),
]
PYTHON = [
    re.compile(r"\bpytest\.mark\.(?:skip|skipif|xfail)\b"),
    re.compile(r"\bpytest\.(?:skip|xfail|importorskip)\s*\("),
    re.compile(r"\bunittest\.(?:skip|skipIf|skipUnless|expectedFailure)\b"),
    re.compile(r"^\s*@(?:skip|skipIf|skipUnless|expectedFailure)\b", re.M),
    re.compile(r"\bSkipTest\b"),
]
BY_SUFFIX = {".rs": RUST, ".py": PYTHON}
BY_SUFFIX |= dict.fromkeys((".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs"), WEB)


def main() -> int:
    root = Path(sys.argv[1] if len(sys.argv) > 1 else ".").resolve()
    findings = []
    read = 0
    for rel in list_files(root):
        patterns = BY_SUFFIX.get(Path(rel).suffix)
        text = read_text(root / rel) if patterns else None
        if patterns is None or text is None:
            continue
        read += 1
        for number, line in enumerate(text.splitlines(), start=1):
            if any(pattern.search(line) for pattern in patterns):
                findings.append(f"{rel}:{number}: a test is skipped: {line.strip()}")
    print(f"skipped-test check: {read} files read")
    return report("skipped-test check", findings)


if __name__ == "__main__":
    sys.exit(main())
