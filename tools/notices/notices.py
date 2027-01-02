#!/usr/bin/env python3
"""Collects the licence notices of the libraries that are shipped with the product.

    notices.py [--out dist/THIRD-PARTY-NOTICES.txt] [--desktop]

Shipped means: the Rust crates the core is built from, the web packages under
`dependencies`, and the Python packages the server needs to run. Tools that only build or
test the product are not shipped and are not listed. The file is part of every build.
"""

import argparse
import json
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OWN = json.loads((ROOT / "tools" / "licence" / "policy.json").read_text(encoding="utf-8"))[
    "own_packages"
]
NOTICE_FILES = ("LICENSE", "LICENCE", "COPYING", "NOTICE", "COPYRIGHT")

Entry = tuple[str, str, str, str, list[Path]]


def _out(*cmd: str) -> str:
    exe = shutil.which(cmd[0]) or cmd[0]
    done = subprocess.run(
        [exe, *cmd[1:]],
        cwd=ROOT,
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        check=False,
    )
    if done.returncode != 0:
        sys.exit(f"{' '.join(cmd)} failed:\n{done.stdout}{done.stderr}")
    return done.stdout


def _notice_files(folder: Path) -> list[Path]:
    if not folder.is_dir():
        return []
    return sorted(
        p for p in folder.iterdir() if p.is_file() and p.name.upper().startswith(NOTICE_FILES)
    )


def rust(*of: str) -> list[Entry]:
    """The crates the core depends on, with every feature switched on; or those of another
    program, as `cargo metadata` is told."""
    meta = json.loads(
        _out("cargo", "metadata", "--locked", "--format-version", "1", "--all-features", *of)
    )
    return [
        (
            "Rust",
            p["name"],
            p["version"],
            p.get("license") or "see the text below",
            _notice_files(Path(p["manifest_path"]).parent),
        )
        for p in meta["packages"]
        if p["source"] is not None
    ]


def web() -> list[Entry]:
    """The web packages that reach the browser."""
    listing = json.loads(_out("pnpm", "licenses", "list", "--json", "--prod", "-r") or "{}")
    return [
        (
            "Web",
            p["name"],
            ", ".join(p.get("versions", [])),
            licence,
            [f for folder in p.get("paths", []) for f in _notice_files(Path(folder))],
        )
        for licence, group in listing.items()
        for p in group
        if p["name"] not in OWN
    ]


def python() -> list[Entry]:
    """The Python packages the server needs to run."""
    wanted = {
        line.split("==")[0].strip().lower()
        for line in _out(
            "uv",
            "export",
            "--locked",
            "--no-dev",
            "--no-emit-workspace",
            "--no-hashes",
            "--format",
            "requirements.txt",
        ).splitlines()
        if "==" in line and not line.startswith("#")
    }
    listing = json.loads(
        _out(
            sys.executable,
            "-m",
            "piplicenses",
            "--python",
            sys.executable,
            "--from=mixed",
            "--format=json",
            "--with-license-file",
            "--with-notice-file",
        )
    )
    return [
        (
            "Python",
            p["Name"],
            p["Version"],
            p["License"],
            [Path(p[key]) for key in ("LicenseFile", "NoticeFile") if Path(p[key]).is_file()],
        )
        for p in listing
        if p["Name"].lower() in wanted
    ]


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--out", type=Path, default=ROOT / "dist" / "THIRD-PARTY-NOTICES.txt")
    parser.add_argument(
        "--desktop", action="store_true", help="with the window of the installed application"
    )
    args = parser.parse_args()
    found = rust() + web() + python()
    if args.desktop:
        window = ("--manifest-path", "apps/desktop/shell/Cargo.toml")
        found += rust(*window, "--filter-platform", "x86_64-pc-windows-msvc")
    entries = sorted({e[:3]: e for e in found}.values())
    lines = [
        "Arcazar BIM Studio: third-party notices",
        "",
        "This product includes the libraries below. Each remains under its own licence.",
        "",
    ]
    for ecosystem, name, version, licence, files in entries:
        lines += ["=" * 78, f"{name} {version} ({ecosystem})", f"Licence: {licence}", ""]
        for file in files:
            lines += [
                f"--- {file.name} ---",
                file.read_text(encoding="utf-8", errors="replace").rstrip(),
                "",
            ]
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text("\n".join(lines) + "\n", encoding="utf-8", newline="\n")
    print(f"notices: {len(entries)} shipped libraries written to {args.out.as_posix()}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
