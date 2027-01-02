"""One helper finds the packed files (B1.22 R27, V1)."""

import re
from pathlib import Path

import pytest
from api.packed import PLACES, packed

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "services" / "api" / "src" / "api"

# A folder counted upwards from a source file, in any of the usual spellings.
COUNTED = re.compile(
    r"\.parents\b|\.parent\s*\.\s*parent|dirname\(\s*(os\.path\.)?dirname|\.\./\.\."
)


def test_each_name_is_found_in_the_repository(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("ARCAZAR_RESOURCES", raising=False)
    for name in ("rule-sheets", "skills", "report-templates", "migrations"):
        assert packed(name).is_dir(), name
    assert packed("orders") == ROOT / "data" / "packs" / "orders"
    assert packed("screens") == ROOT / "apps" / "web" / "dist"


def test_each_name_moves_with_the_one_setting(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    moved = tmp_path / "Arcazar proof परीक्षा"
    monkeypatch.setenv("ARCAZAR_RESOURCES", str(moved))
    for name, place in PLACES.items():
        assert packed(name) == moved / place


def test_no_other_file_of_the_server_counts_folders() -> None:
    counting = [
        f.relative_to(SOURCE).as_posix()
        for f in sorted(SOURCE.rglob("*.py"))
        if COUNTED.search(f.read_text(encoding="utf-8"))
    ]
    assert counting == ["packed.py"]
