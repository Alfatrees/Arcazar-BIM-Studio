"""D-131 item 8: `just clean-local` removes only what cannot hold work, and never the permanent
database."""

import importlib.util
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[2]
_spec = importlib.util.spec_from_file_location(
    "clean_local", ROOT / "tools" / "clean-local" / "clean_local.py"
)
assert _spec is not None and _spec.loader is not None
clean: Any = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(clean)


def test_a_folder_of_only_node_modules_goes_and_one_with_files_stays(tmp_path: Path) -> None:
    empty = tmp_path / "wt-empty"
    (empty / "apps" / "web" / "node_modules" / "x").mkdir(parents=True)
    (empty / "node_modules").mkdir()
    (empty / "node_modules" / "a.js").write_text("x", encoding="utf-8")
    work = tmp_path / "wt-work"
    (work / "apps" / "web" / "node_modules").mkdir(parents=True)
    (work / "apps" / "web" / "plan.ts").write_text("unsaved work", encoding="utf-8")
    other = tmp_path / "wt-other"
    other.mkdir()
    (other / ".git").write_text("gitdir: elsewhere", encoding="utf-8")

    assert clean.folder_verdict(empty, set()).remove
    kept = clean.folder_verdict(work, set())
    assert not kept.remove and "holds files" in kept.why
    assert not clean.folder_verdict(other, set()).remove


def test_only_gone_branches_not_checked_out_are_removed() -> None:
    listing = "\n".join(
        [
            "* infra/here        1111111 [origin/infra/here: gone] working on it",
            "+ wp/in-worktree    2222222 [origin/wp/in-worktree: gone] in a worktree",
            "  wp/merged         3333333 [origin/wp/merged: gone] merged",
            "  wp/open           4444444 [origin/wp/open] still on GitHub",
            "  local-only        5555555 never pushed",
        ]
    )
    assert clean.gone_branches(listing) == ["wp/merged"]


TEMP = r"C:\Users\x\AppData\Local\Temp"


def proc(pid: int, ppid: int, name: str, cmdline: str) -> dict[str, Any]:
    return {"pid": pid, "ppid": ppid, "name": name, "cmdline": cmdline}


def test_only_orphaned_test_databases_in_the_temporary_folder_are_stopped() -> None:
    processes = [
        proc(10, 1, "python.exe", "python harness.py"),
        # A running harness's database: its parent (10) runs.
        proc(11, 10, "postgres.exe", rf"postgres.exe -D {TEMP}\arcazar-web-harness-a\data -p 5"),
        # Leaked: its parent (99) has ended.
        proc(12, 99, "postgres.exe", rf'"postgres.exe" -D "{TEMP}\arcazar-web-harness-b\data"'),
        # The leaked server's own worker: it ends with its server.
        proc(13, 12, "postgres.exe", "postgres.exe --forkchild=checkpointer"),
        # The permanent local database, whose parent has also ended: never touched.
        proc(14, 98, "postgres.exe", r"postgres.exe -D C:\repo\data\postgres -p 5432"),
        proc(15, 97, "notpostgres.exe", rf"x -D {TEMP}\y"),
        # A worker whose server has ended (the 55 found on 2026-12-18): it serves nothing.
        proc(16, 96, "postgres.exe", 'postgres.exe --forkchild="io_worker" 5880'),
    ]
    assert [p["pid"] for p in clean.stale_databases(processes, TEMP)] == [12, 16]
