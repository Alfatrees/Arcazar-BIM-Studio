#!/usr/bin/env python3
"""Forbidden source scan.

    forbidden_source.py [folder]

Fails when the folder holds:

1. a file whose licence header or licence text is GPL, AGPL or SSPL, outside `docs/`;
2. a path, a package name, a remote address or an import that names the Forma repository
   or its owner;
3. a vendored copy of a third-party library outside the package managers' own folders;
4. code text (B0.6 R33, V35): a rule sheet or test pack field that holds a quotation, or the
   copyright line of an Indian Standard or the National Building Code, outside `docs/`.

The scan works from names and licence text only. It was not built by reading that
repository. The forbidden names are put together below, so this file does not hold them.
Rule 2 skips Markdown and HTML, because the documents that state the rule name the
repository. Exit code 0 means nothing was found.
"""

import re
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from common import list_files, read_text, report  # noqa: E402

OWNER = "wrong-" + "nebula"
REPO = "for" + "ma"
COPYLEFT = r"(?<![A-Za-z])(?:A?GPL|SSPL)"

LICENCE_TEXT = [
    re.compile(r"SPDX-License-Identifier:\s*\(?\s*" + COPYLEFT),
    re.compile(r"GNU\s+(?:AFFERO\s+)?GENERAL\s+PUBLIC\s+LICENSE\s+Version\s+\d"),
    re.compile(
        r"under\s+the\s+terms\s+of\s+the\s+GNU\s+(?:Affero\s+)?General\s+Public\s+License", re.I
    ),
    re.compile(r"Server\s+Side\s+Public\s+License,?\s+(?:v|version)\s*\d", re.I),
    re.compile(r"""^\s*["']?licen[sc]e["']?\s*[=:]\s*["'][^"']*""" + COPYLEFT, re.I | re.M),
    re.compile(
        r"(?:@licen[sc]e|\bLicen[sc]e\s*:|\bLicen[sc]ed\s+under)[^\n]{0,40}?" + COPYLEFT, re.I
    ),
    re.compile(r"""\blicen[sc]e\s*=\s*\{[^}\n]*""" + COPYLEFT, re.I),
    re.compile(r"(?<!Lesser )(?<!Library )GNU\s+(?:Affero\s+)?General\s+Public\s+License", re.I),
]
# The name alone, or with a suffix such as -sdk or _core.
MODULE = REPO + r"(?:[-_][A-Za-z0-9_-]+)?"
NAME = re.compile(r"(?<![A-Za-z0-9_])" + REPO + r"(?![A-Za-z0-9_])", re.I)
RUST_IMPORT = re.compile(
    r"^\s*(?:pub\s+)?(?:use|extern\s+crate)\s+" + MODULE + r"\b|\b" + MODULE + "::", re.M
)
PYTHON_IMPORT = re.compile(r"^\s*(?:import|from)\s+" + MODULE + r"\b", re.M)
WEB_IMPORT = re.compile(
    r"""(?:from|import|import\s*\(|require\s*\()\s*["'](?:@[\w.-]+/)?""" + MODULE + r"""["'/]"""
)
IMPORTS = {".rs": RUST_IMPORT, ".py": PYTHON_IMPORT} | dict.fromkeys(
    (".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs"), WEB_IMPORT
)
PROSE = {".md", ".html", ".htm"}
# Rule 4. The copyright mark is written as an escape, so this file does not hold the line.
CODE_COPYRIGHT = re.compile("\u00a9" + r"\s*BIS\b")
QUOTE_FIELD = re.compile(r'"(?:quote|quotation|quote_text|verbatim)"\s*:')
SHEET_DIRS = ("packs/rule-sheets/", "tests/rules/")
VENDOR_DIRS = {"vendor", "vendored", "third_party", "third-party", "node_modules", "site-packages"}


def scan_file(rel: str, text: str | None) -> list[str]:
    """The findings for one file."""
    findings = []
    parts = Path(rel).parts
    suffix = Path(rel).suffix.lower()
    if VENDOR_DIRS.intersection(parts[:-1]) or rel.endswith(".min.js"):
        findings.append(f"{rel}: vendored copy of a third-party library")
    lowered = rel.lower()
    if OWNER in lowered or REPO in re.split(r"[/._-]", lowered):
        findings.append(f"{rel}: the path names the forbidden repository")
    if text is None:
        return findings
    if parts[0] != "docs" and any(pattern.search(text) for pattern in LICENCE_TEXT):
        findings.append(f"{rel}: licence header or text is GPL, AGPL or SSPL")
    if parts[0] != "docs" and CODE_COPYRIGHT.search(text):
        findings.append(f"{rel}: holds the copyright line of a code or standard")
    if rel.replace("\\", "/").startswith(SHEET_DIRS) and QUOTE_FIELD.search(text):
        findings.append(f"{rel}: a rule sheet field holds quoted text; keep its SHA-256 only")
    if parts[0] == "docs" or suffix in PROSE:
        return findings
    if OWNER in text.lower():
        findings.append(f"{rel}: names the owner of the forbidden repository")
    elif IMPORTS.get(suffix, NAME).search(text):
        findings.append(f"{rel}: a dependency or import names the forbidden repository")
    return findings


def scan_remotes(root: Path) -> list[str]:
    """The findings for the git remote addresses of the folder."""
    if not (root / ".git").exists():
        return []
    remotes = subprocess.run(
        ["git", "-C", str(root), "remote", "-v"], capture_output=True, text=True, check=False
    ).stdout.lower()
    if OWNER in remotes or NAME.search(remotes):
        return ["git remote: an address names the forbidden repository"]
    return []


def main() -> int:
    root = Path(sys.argv[1] if len(sys.argv) > 1 else ".").resolve()
    files = list_files(root, skip={".git", "target", ".venv"})
    findings = scan_remotes(root)
    for rel in files:
        findings += scan_file(rel, read_text(root / rel))
    print(f"forbidden source scan: {len(files)} files read")
    return report("forbidden source scan", findings)


if __name__ == "__main__":
    sys.exit(main())
