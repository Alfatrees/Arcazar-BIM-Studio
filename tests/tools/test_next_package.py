"""V11: next-package lists exactly the packages whose dependencies are done."""

import re
import shutil


def _copy_pack(root, tmp_path):
    """A copy of the pack at the start of phase B0: every package `ready`, none done.

    The tests then set B0.1 to B0.4 as each case needs. Without this reset the copy
    inherits the real progress, and a package done later (B0.11, D-101) makes others
    startable whatever B0.1's status is.
    """
    copy = tmp_path / "pack"
    shutil.copytree(root / "docs", copy / "docs")
    for spec in (copy / "docs" / "specs" / "B0").glob("B0.*-*.md"):
        _set_status(copy, spec.name.split("-", 1)[0], "ready")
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


def _set_pending(copy, ident, pending):
    """Sets, or with None removes, the `pending` key of a specification's front matter."""
    spec = next((copy / "docs" / "specs" / "B0").glob(f"{ident}-*.md"))
    text = re.sub(r"^pending: .*\n", "", spec.read_text(encoding="utf-8"), flags=re.M)
    if pending is not None:
        text = re.sub(r"^(status: .*)$", rf"\1\npending: {pending}", text, count=1, flags=re.M)
    spec.write_text(text, encoding="utf-8")


def _b05_with_dependencies(root, tmp_path, states):
    """A copy of the pack in which B0.5 is `ready` and its three dependencies have the given
    status and `pending` (None: no key)."""
    copy = _copy_pack(root, tmp_path)
    _set_status(copy, "B0.1", "done")
    for ident, (status, pending) in states.items():
        _set_status(copy, ident, status)
        _set_pending(copy, ident, pending)
    return copy


def _listed(tool, copy):
    result = tool("next-package", copy)
    assert result.returncode == 0, result.stderr
    return result.stdout.split()


def test_v26_a_dependency_in_review_waiting_only_for_its_try_out_does_not_block(
    root, tool, tmp_path
):
    """R30 (D-114 item 1, D-121, D-122 item 1): `done`, or `in-review` with `pending: [try-out]`."""
    copy = _b05_with_dependencies(
        root,
        tmp_path,
        {
            "B0.2": ("done", None),
            "B0.3": ("in-review", "[try-out]"),
            "B0.4": ("in-review", "[try-out]"),
        },
    )
    assert "B0.5" in _listed(tool, copy)


def test_d145_a_dependency_waiting_only_for_go_live_does_not_block(root, tool, tmp_path):
    """D-145 (2026-12-20): a check that waits only for the go-live server, written
    `go-live check Vnn` in `pending`, does not hold back the packages after it. It stays
    pending until the owner orders go-live."""
    for n, pending in enumerate(
        [
            "[go-live check V13]",
            "[try-out, go-live check V13]",
            "[go-live check V13, go-live check V17]",
        ]
    ):
        copy = _b05_with_dependencies(
            root,
            tmp_path / str(n),
            {"B0.2": ("done", None), "B0.3": ("done", None), "B0.4": ("in-review", pending)},
        )
        assert "B0.5" in _listed(tool, copy), pending


def test_d145_a_go_live_check_beside_any_other_pending_item_still_blocks(root, tool, tmp_path):
    for n, pending in enumerate(
        ["[go-live check V13, check V14]", "[go-live]", "[go-live V13 later]"]
    ):
        copy = _b05_with_dependencies(
            root,
            tmp_path / str(n),
            {"B0.2": ("done", None), "B0.3": ("done", None), "B0.4": ("in-review", pending)},
        )
        assert "B0.5" not in _listed(tool, copy), pending


def test_d148_d153_key_and_owner_checks_do_not_block(root, tool, tmp_path):
    """D-148 (2026-12-20): a check that needs the owner's model key, `key check Vnn`, and D-153
    (2026-12-21): a check only the owner can make (his reading of statutory values, reference
    sites, rule reviews), `owner check Vnn`, wait like go-live checks and hold back nothing."""
    for n, pending in enumerate(
        [
            "[key check V8]",
            "[owner check V4]",
            "[key check V8, key check V12, owner check V4, owner check V36, try-out]",
            "[go-live check V13, owner check V18]",
        ]
    ):
        copy = _b05_with_dependencies(
            root,
            tmp_path / str(n),
            {"B0.2": ("done", None), "B0.3": ("done", None), "B0.4": ("in-review", pending)},
        )
        assert "B0.5" in _listed(tool, copy), pending


def test_d153_a_misspelt_key_or_owner_check_still_blocks(root, tool, tmp_path):
    for n, pending in enumerate(
        [
            "[key check]",
            "[owner check]",
            "[owner V4]",
            "[key check V8, review]",
            "[owner checks V4]",
        ]
    ):
        copy = _b05_with_dependencies(
            root,
            tmp_path / str(n),
            {"B0.2": ("done", None), "B0.3": ("done", None), "B0.4": ("in-review", pending)},
        )
        assert "B0.5" not in _listed(tool, copy), pending


def test_v26_every_other_state_of_a_dependency_blocks(root, tool, tmp_path):
    for n, (status, pending) in enumerate(
        [
            ("in-review", "[check V13]"),
            ("in-review", "[try-out, check V13]"),
            ("in-review", None),
            ("in-review", "[]"),
            ("ready", None),
            ("draft", None),
        ]
    ):
        copy = _b05_with_dependencies(
            root,
            tmp_path / str(n),
            {"B0.2": ("done", None), "B0.3": ("done", None), "B0.4": (status, pending)},
        )
        assert "B0.5" not in _listed(tool, copy), (status, pending)


def test_v26_the_real_pack_marks_what_each_package_in_review_waits_for(root):
    """Every package in review names what it waits for (R30). Since D-144 (2026-12-20): B0.4
    waits for check V13 and B0.5 for check V17, both for the go-live server; B0.11 and B0.12 are
    done. Since D-145 (same day) those two checks are marked as go-live checks."""
    import sys

    sys.path.insert(0, str(root / "tools"))
    from common import work_packages

    packages = work_packages(root)
    for ident, meta in packages.items():
        if meta.get("status") == "in-review":
            assert meta.get("pending"), ident
    assert packages["B0.4"].get("pending") == ["go-live check V13"]
    assert packages["B0.5"].get("pending") == ["go-live check V17"]
    for ident in ("B0.11", "B0.12"):
        assert packages[ident].get("status") == "done", ident
