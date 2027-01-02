#!/usr/bin/env python3
"""Builds our own PostgreSQL 18 for Windows, without a GPL or LGPL file (B1.22 D6, R2).

    python apps/desktop/postgresql/build.py <folder>

PostgreSQL's official sources and zlib's are fetched and compared with the checksums below. All
optional libraries are switched off except zlib, which makes backups small and is linked into the
programs. Only what the application runs is kept: no extension, no header, no other language.

Each program is told to read file names as UTF-8 (`utf8.manifest`), because PostgreSQL uses
Windows' older calls and could otherwise not work in a folder whose name has Hindi letters.

Needs, on the builder's machine only: Visual Studio's C++ tools, Strawberry Perl, winflexbison,
and the Python packages meson and ninja. None of them is shipped.
"""

import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tarfile
import tempfile
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
SOURCES = {
    "postgresql-18.7": (
        "https://ftp.postgresql.org/pub/source/v18.7/postgresql-18.7.tar.bz2",
        "441dfae4280cae3e0425e5f876f80559fb0731c140f1aae22b3e5a54d0411bfd",
    ),
    "zlib-1.4": (
        "https://zlib.net/fossils/zlib-1.4.tar.gz",
        "02dd159783677a749c04adbdd02b55b8a2bcc7e054f51b76b549199a916ad584",
    ),
}
PROGRAMS = ("postgres", "initdb", "pg_ctl", "pg_dump", "pg_restore")
# Visual Studio's own C++ runtime, which stands beside the programs.
RUNTIME = ("vcruntime140.dll", "vcruntime140_1.dll")


def fetch(name: str, into: Path) -> Path:
    address, checksum = SOURCES[name]
    archive = into / address.rsplit("/", 1)[1]
    urllib.request.urlretrieve(address, archive)
    found = hashlib.sha256(archive.read_bytes()).hexdigest()
    if found != checksum:
        sys.exit(f"{archive.name}: the checksum is {found}, not {checksum}")
    with tarfile.open(archive) as tar:
        tar.extractall(into, filter="data")
    return into / name


def compiler() -> dict[str, str]:
    """The environment of Visual Studio's 64-bit C++ tools."""
    where = Path(os.environ["ProgramFiles(x86)"]) / "Microsoft Visual Studio/Installer/vswhere.exe"
    found = subprocess.run(
        [where, "-latest", "-products", "*", "-property", "installationPath"]
        + ["-requires", "Microsoft.VisualStudio.Component.VC.Tools.x86.x64"],
        capture_output=True,
        text=True,
        check=True,
    ).stdout.strip()
    script = Path(found) / "VC/Auxiliary/Build/vcvars64.bat"
    # One string, as cmd wants it: the outer quotes are its own.
    told = subprocess.run(
        f'cmd /d /s /c ""{script}" >nul && set"', capture_output=True, text=True, check=True
    ).stdout
    return dict(line.split("=", 1) for line in told.splitlines() if "=" in line)


def run(env: dict[str, str], *command: str | Path) -> None:
    print("+", *command, flush=True)
    program = shutil.which(str(command[0]), path=env.get("PATH") or env["Path"])
    subprocess.run([program or command[0], *command[1:]], env=env, check=True)


def needs(env: dict[str, str], file: Path) -> list[str]:
    """The libraries that `file` loads, as Visual Studio's own reader lists them."""
    program = shutil.which("dumpbin", path=env.get("PATH") or env["Path"])
    told = subprocess.run(
        [str(program), "/nologo", "/dependents", str(file)],
        env=env,
        capture_output=True,
        text=True,
        check=True,
    ).stdout
    return sorted({n.lower() for n in re.findall(r"^\s+(\S+\.dll)\s*$", told, re.M | re.I)})


def build(target: Path) -> None:
    env = compiler()
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as scratch:
        work = Path(scratch)
        zlib, source = fetch("zlib-1.4", work), fetch("postgresql-18.7", work)
        ours = work / "zlib"
        run(
            env,
            *("cmake", "-G", "Ninja", "-S", zlib, "-B", work / "zb"),
            *("-DCMAKE_BUILD_TYPE=Release", "-DZLIB_BUILD_SHARED=OFF", "-DZLIB_BUILD_TESTING=OFF"),
            f"-DCMAKE_INSTALL_PREFIX={ours}",
        )
        run(env, "cmake", "--build", work / "zb", "--target", "install")
        made = list((ours / "lib").glob("*.lib"))
        assert len(made) == 1, made
        made[0].rename(ours / "lib" / "zlib.lib")
        # Meson then finds zlib as it finds any library of the compiler.
        env["INCLUDE"] = f"{ours / 'include'};{env['INCLUDE']}"
        env["LIB"] = f"{ours / 'lib'};{env['LIB']}"
        full = work / "pgsql"  # this name keeps its folders as bin, lib and share
        run(
            env,
            *("meson", "setup", work / "b", source, f"--prefix={full}", "--buildtype=release"),
            *("--auto-features=disabled", "-Dnls=disabled", "-Dicu=disabled", "-Dlibxml=disabled"),
            *("-Dlz4=disabled", "-Dzstd=disabled", "-Dssl=none", "-Duuid=none", "-Dzlib=enabled"),
        )
        run(env, "meson", "compile", "-C", work / "b")
        run(env, "meson", "install", "-C", work / "b", "--quiet")
        keep(env, full, target)
        for name, licence in (
            (source / "COPYRIGHT", "postgresql.txt"),
            (zlib / "LICENSE", "zlib.txt"),
        ):
            (target / "licences").mkdir(exist_ok=True)
            shutil.copy(name, target / "licences" / licence)
    (target / "built.json").write_text(json.dumps({"sources": SOURCES}, indent=1), encoding="utf-8")


def keep(env: dict[str, str], full: Path, target: Path) -> None:
    """Copies what the application runs, and nothing else, and checks what each file loads."""
    shutil.rmtree(target, ignore_errors=True)
    (target / "bin").mkdir(parents=True)
    for name in PROGRAMS:
        program = target / "bin" / f"{name}.exe"
        shutil.copy(full / "bin" / program.name, program)
        # Meson's programs carry no manifest, so there is none to update: ours is put in.
        ours = HERE / "utf8.manifest"
        run(env, "mt", "-nologo", "-manifest", ours, f"-outputresource:{program};#1")
    shutil.copy(full / "bin" / "libpq.dll", target / "bin")
    redist = Path(env["VCToolsRedistDir"]) / "x64"
    for name in RUNTIME:
        shutil.copy(next(redist.glob(f"Microsoft.VC*.CRT/{name}")), target / "bin")
    (target / "lib").mkdir()
    for library in (full / "lib").glob("*.dll"):
        shutil.copy(library, target / "lib")
    shutil.copytree(full / "share", target / "share")
    extensions = target / "share" / "extension"
    for file in extensions.iterdir():
        if not file.name.startswith("plpgsql"):
            file.unlink()
    for library in (target / "lib").iterdir():
        name = library.stem
        if not (name in ("plpgsql", "dict_snowball", "libpqwalreceiver") or "_and_" in name):
            library.unlink()
    beside = {p.name.lower() for p in (target / "bin").iterdir()} | {"postgres.exe"}
    system = Path(os.environ["SystemRoot"]) / "System32"
    lacking = [
        f"{file.name} loads {name}"
        for folder in ("bin", "lib")
        for file in sorted((target / folder).iterdir())
        for name in needs(env, file)
        if name not in beside
        and not name.startswith("api-ms-win-")
        and not (system / name).is_file()
    ]
    if lacking:
        sys.exit("; ".join(lacking))


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    build(Path(sys.argv[1]).resolve())
