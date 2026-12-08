"""V11: next-package lists exactly the packages whose dependencies are done."""

import re
import shutil


def _copy_pack(root, tmp_path):
    copy = tmp_path / "pack"
    shutil.copytree(root / "docs", copy / "docs")
    return copy


def _set_status(copy, ident, status):
    spec = next((copy / "docs" / "specs" / "B0").glob(f"{ident}-*.md"))
    spec.write_text(
        re.sub(
            r"^status: .*$",
            f"status: {status}",
            spec.read_text(encoding="utf-8"),
            count=1,
            flags=re.M,
        ),
        encoding="utf-8",
    )


def test_nothing_can_start_while_b01_is_in_progress(root, tool, tmp_path):
    copy = _copy_pack(root, tmp_path)
    _set_status(copy, "B0.1", "in-progress")
    result = tool("next-package", copy)
    assert result.returncode == 0, result.stderr
    assert result.stdout.split() == []


def test_three_packages_can_start_once_b01_is_done(root, tool, tmp_path):
    copy = _copy_pack(root, tmp_path)
    _set_status(copy, "B0.1", "done")
    for ident in ("B0.2", "B0.3", "B0.4"):
        _set_status(copy, ident, "ready")
    result = tool("next-package", copy)
    assert result.returncode == 0, result.stderr
    assert result.stdout.split() == ["B0.2", "B0.3", "B0.4"]


def test_status_report_shows_each_package(root, tool):
    result = tool("status-report", root)
    assert result.returncode == 0, result.stderr
    for ident in ("B0.1", "B0.5", "B0.9"):
        assert ident in result.stdout
