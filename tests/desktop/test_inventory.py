"""B1.22 V2, the part that needs no Windows: the list of shipped files names each file's licence,
and a file without one, or under a licence that is not allowed, stops the build."""

import importlib.util
from pathlib import Path
from typing import Any

import pytest

ROOT = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location("inventory", ROOT / "apps/desktop/inventory.py")
assert spec is not None and spec.loader is not None
inventory: Any = importlib.util.module_from_spec(spec)
spec.loader.exec_module(inventory)

SITE = "python/Lib/site-packages"
GOOD = (
    "Arcazar.exe",
    "version.txt",
    "THIRD-PARTY-NOTICES.txt",
    "postgresql/bin/postgres.exe",
    "postgresql/bin/vcruntime140_1.dll",
    "postgresql/share/postgres.bki",
    "python/python.exe",
    "python/python314.dll",
    "python/vcruntime140.dll",
    "python/LICENSE.txt",
    "python/DLLs/libcrypto-3-x64.dll",
    "python/DLLs/_ssl.pyd",
    "python/Lib/json/__init__.py",
    "resources/apps/web/dist/assets/a.woff2",
    "resources/apps/web/dist/index.html",
    f"{SITE}/some_lib/__init__.py",
    f"{SITE}/some_lib/__pycache__/__init__.cpython-314.pyc",
    f"{SITE}/some_lib/fast.pyd",
)
LICENCES = {"some-lib": "MIT License", "bad-lib": "LGPL-2.1-only"}


@pytest.fixture
def folder(tmp_path: Path) -> Path:
    for name in GOOD:
        put(tmp_path, name)
    listed = "some_lib/__init__.py,,\nsome_lib/fast.pyd,,\nsome_lib-1.2.dist-info/RECORD,,\n"
    put(tmp_path, f"{SITE}/some_lib-1.2.dist-info/RECORD", listed)
    return tmp_path


def put(folder: Path, name: str, text: str = "x") -> None:
    (folder / name).parent.mkdir(parents=True, exist_ok=True)
    (folder / name).write_text(text, encoding="utf-8")


def wrong(folder: Path) -> list[str]:
    found = list(inventory.parts(folder, LICENCES, {"Python": "3.14.10"}))
    return list(inventory.faults(found))


def test_v2_every_file_has_its_component_version_and_licence(folder: Path) -> None:
    found = {p.file: p for p in inventory.parts(folder, LICENCES, {"Python": "3.14.10"})}
    assert len(found) == len(GOOD) + 1 and wrong(folder) == []
    compiled = found[f"{SITE}/some_lib/__pycache__/__init__.cpython-314.pyc"]
    assert (compiled.component, compiled.version) == ("some_lib", "1.2")
    assert (found["python/python.exe"].licence, found["python/python.exe"].version) == (
        "PSF-2.0",
        "3.14.10",
    )


@pytest.mark.parametrize(
    "name",
    [
        "readme.md",
        "python/DLLs/sqlite3.dll",
        "postgresql/bin/libintl-9.dll",
        "postgresql/bin/libintl.dll",
        "postgresql/lib/libiconv.dll",
        "python/Lib/helper.exe",
        "resources/tool.exe",
        f"{SITE}/stray.py",
    ],
)
def test_v2_a_file_that_nobody_has_looked_at_is_refused(folder: Path, name: str) -> None:
    put(folder, name)
    assert wrong(folder) == [f"{name}: no licence known"]


def test_v2_a_file_under_lgpl_is_refused(folder: Path) -> None:
    put(
        folder,
        f"{SITE}/bad_lib-1.0.dist-info/RECORD",
        "bad_lib/a.py,,\nbad_lib-1.0.dist-info/RECORD,,\n",
    )
    put(folder, f"{SITE}/bad_lib/a.py")
    assert f"{SITE}/bad_lib/a.py: licence 'LGPL-2.1-only' is not allowed" in wrong(folder)
