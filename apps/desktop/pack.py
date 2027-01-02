#!/usr/bin/env python3
"""Makes the folder of the application for Windows: it runs from wherever it is put, and needs
nothing that is not inside it or part of Windows (B1.22 D9, R1).

    python apps/desktop/pack.py <folder> --postgresql <folder of apps/desktop/postgresql/build.py>

    Arcazar.exe   the window, which starts everything else (`apps/desktop/shell`)
    python/       our own Python, its standard library and the server's packages, compiled
    postgresql/   our own PostgreSQL
    resources/    the packs, the migrations and the built screens, as `api.packed` finds them

Needs on the builder's machine: uv, Rust, and the screens already built (`apps/web/dist`).
Without `--shell` the folder has no window, and is started as `api.desktop` says.
"""

import argparse
import shutil
import subprocess
import sys
import tempfile
import tomllib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
# What `api.packed` names, and the database's roles. Not `orders`: the texts of the state's orders
# stand on the owner's computer only, and the server says so where one is not there.
RESOURCES = (
    "packs/rule-sheets",
    "packs/skills",
    "packs/report-templates",
    "infra/migrations",
    "infra/roles.sql",
    "apps/web/dist",
)
# Parts of Python that the application never loads: its window toolkit, its installer of
# packages, its own tests, and what compiles other programs.
NOT_SHIPPED = (
    "tcl include libs Scripts Lib/tkinter Lib/idlelib Lib/turtledemo Lib/test Lib/ensurepip"
    " Lib/venv Lib/pydoc_data DLLs/_tkinter.pyd Lib/turtle.py"
    " DLLs/libtommath.dll DLLs/zlib1.dll"
    # SQLite and bzip2, whose licences are in no group of ours; nothing here uses them.
    " DLLs/_sqlite3.pyd DLLs/sqlite3.dll Lib/sqlite3 DLLs/_bz2.pyd"
).split()


def run(*command: str | Path) -> str:
    print("+", *command, flush=True)
    done = subprocess.run([str(c) for c in command], cwd=ROOT, stdout=subprocess.PIPE, check=True)
    return done.stdout.decode().strip()


def python(into: Path) -> Path:
    """A copy of the Python that uv fetched and compared with its checksum, without its tools."""
    version = (ROOT / ".python-version").read_text(encoding="utf-8").strip()
    run("uv", "python", "install", version)
    # `--system`: not the environment this script itself runs in.
    find = ("uv", "python", "find", "--managed-python", "--no-project", "--system", version)
    found = Path(run(*find))
    shutil.copytree(found.resolve().parent, into)
    for name in NOT_SHIPPED:
        part = into / name
        if part.is_dir():
            shutil.rmtree(part)
        else:
            part.unlink(missing_ok=True)
    for library in (into / "DLLs").glob("tcl*.dll"):  # tcl90.dll, tcl9tk90.dll
        library.unlink()
    shutil.rmtree(into / "Lib" / "site-packages")
    (into / "Lib" / "site-packages").mkdir()
    return into / "python.exe"


def packages(exe: Path) -> None:
    """The server's packages, as locked, and our own three, built from this commit."""
    site = exe.parent / "Lib" / "site-packages"
    with tempfile.TemporaryDirectory() as scratch:
        wanted = Path(scratch) / "wanted.txt"
        run(
            *(
                "uv",
                "export",
                "--locked",
                "--package",
                "localdb",
                "--no-dev",
                "--no-emit-workspace",
            ),
            *("--quiet", "--output-file", wanted),
        )
        wheels = Path(scratch) / "wheels"
        for ours in ("api", "core-py", "localdb"):
            run("uv", "build", "--package", ours, "--wheel", "--out-dir", wheels)
        install = ("uv", "pip", "install", "--python", exe, "--target", site, "--no-deps")
        run(*install, "--require-hashes", "--only-binary", ":all:", "-r", wanted)
        run(*install, *sorted(wheels.glob("*.whl")))
    # Of pywin32, which mcp needs for four of its modules: adodbapi is LGPL, and the rest is unused.
    for unused in ("adodbapi", "pythonwin", "isapi", "win32comext"):
        shutil.rmtree(site / unused, ignore_errors=True)
    (site / ".lock").unlink(missing_ok=True)  # of uv itself
    # Programs that packages bring carry the builder's own paths; the application calls none.
    shutil.rmtree(site / "bin", ignore_errors=True)
    shutil.rmtree(site / "Scripts", ignore_errors=True)


def compiled(exe: Path) -> None:
    """Compiles every module, so nothing is written here while the application runs. The result
    does not look at the dates of the sources, which change when the folder is moved."""
    run(
        exe,
        "-m",
        "compileall",
        "-q",
        "-j",
        "0",
        "--invalidation-mode",
        "unchecked-hash",
        exe.parent / "Lib",
    )


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("folder", type=Path)
    parser.add_argument("--postgresql", type=Path, required=True)
    parser.add_argument("--shell", type=Path, help="the built program of apps/desktop/shell")
    options = parser.parse_args()
    if sys.platform != "win32":
        sys.exit("the folder is made on Windows")
    target: Path = options.folder.resolve()
    if target.exists():
        sys.exit(f"{target} exists already")
    if not (ROOT / "apps/web/dist/index.html").is_file():
        sys.exit("the screens are not built: run `pnpm --dir apps/web run build`")
    target.mkdir(parents=True)
    exe = python(target / "python")
    packages(exe)
    compiled(exe)
    shutil.copytree(options.postgresql, target / "postgresql")
    for name in RESOURCES:
        source, place = ROOT / name, target / "resources" / name
        place.parent.mkdir(parents=True, exist_ok=True)
        if source.is_dir():
            shutil.copytree(source, place)
        else:
            shutil.copy(source, place)
    commit = run("git", "rev-parse", "--short=10", "HEAD")
    version = tomllib.loads((ROOT / "apps/desktop/shell/Cargo.toml").read_text("utf-8"))
    (target / "version.txt").write_text(f"{version['package']['version']} ({commit})\n", "utf-8")
    notices = target / "THIRD-PARTY-NOTICES.txt"
    run(sys.executable, "tools/notices/notices.py", "--desktop", "--out", notices)
    if options.shell:
        shutil.copy(options.shell, target / "Arcazar.exe")
    size = sum(f.stat().st_size for f in target.rglob("*") if f.is_file())
    print(f"{target}: {size / 1e6:.0f} MB in {sum(f.is_file() for f in target.rglob('*'))} files")
    return 0


if __name__ == "__main__":
    sys.exit(main())
