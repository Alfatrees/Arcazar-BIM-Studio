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


def test_a_leftover_agent_copy_goes_only_when_every_file_is_in_git(tmp_path: Path) -> None:
    # B0.6a: `.claude/worktrees/agent-*` copies that git let go of. Build and dependency folders
    # are skipped; any other file must be a blob of the repository's history.
    saved = tmp_path / "agent-saved"
    (saved / "target" / "debug").mkdir(parents=True)
    (saved / "target" / "debug" / "big.exe").write_bytes(b"\0" * 10)
    (saved / "node_modules" / "x").mkdir(parents=True)
    (saved / "src").mkdir()
    (saved / "src" / "a.rs").write_text("fn a() {}\n", encoding="utf-8")
    work = tmp_path / "agent-work"
    (work / "src").mkdir(parents=True)
    (work / "src" / "a.rs").write_text("fn a() {}\n", encoding="utf-8")
    (work / "src" / "new.rs").write_text("unsaved work\n", encoding="utf-8")
    checkout = tmp_path / "agent-checkout"
    checkout.mkdir()
    (checkout / ".git").write_text("gitdir: elsewhere", encoding="utf-8")
    blobs = {clean.blob_id(b"fn a() {}\n")}

    assert clean.agent_verdict(saved, set(), blobs).remove
    kept = clean.agent_verdict(work, set(), blobs)
    assert not kept.remove and "src/new.rs" in kept.why.replace("\\", "/")
    assert not clean.agent_verdict(checkout, set(), blobs).remove


def test_a_file_with_windows_line_endings_counts_as_saved() -> None:
    # Git stores text with LF; a Windows checkout writes CRLF.
    blobs = {clean.blob_id(b"x\ny\n")}
    assert clean.saved(b"x\r\ny\r\n", blobs)
    assert not clean.saved(b"x\r\nz\r\n", blobs)


def test_old_build_copies_go_and_the_newest_of_each_program_stays(tmp_path: Path) -> None:
    # B0.6a: target/debug/build/<crate>/<hash>/ holds one copy per build of a program; cargo
    # never removes the old ones. Kept: the newest copy of each program, and any copy younger
    # than the window.
    import os

    crate = tmp_path / "core-model"

    def copy(name: str, unit: str, age_days: float) -> Path:
        d = crate / name
        (d / "fingerprint").mkdir(parents=True)
        (d / "fingerprint" / unit).write_text("{}", encoding="utf-8")
        (d / "out").mkdir()
        (d / "out" / "t.exe").write_bytes(b"\0" * 100)
        t = 1_000_000_000 - age_days * 86400
        os.utime(d, (t, t))
        return d

    old = copy("aaa", "test-rules.json", 10)
    newest = copy("bbb", "test-rules.json", 5)
    other = copy("ccc", "test-planning.json", 9)
    young = copy("ddd", "test-planning.json", 0.1)
    young_older = copy("eee", "test-planning.json", 0.2)

    gone = clean.old_build_copies(tmp_path, now=1_000_000_000, keep_days=0.5)

    assert set(gone) == {old, other}
    assert newest not in gone and young not in gone and young_older not in gone
