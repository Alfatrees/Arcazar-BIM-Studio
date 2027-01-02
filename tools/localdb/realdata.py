#!/usr/bin/env python3
"""The owner's real projects, kept in `project-data/` and opened on any machine (B1.31, D-220).

    realdata.py open       set up a database here from `project-data/` and bring it up to date
    realdata.py check      restore it in a folder of its own, open every project and every option
                           with the core, and compare with `project-data/figures.json`
    realdata.py figures    write `figures.json` anew from the unchanged backup; prints each change
    realdata.py publish    a backup of this machine's database, searched for keys, in the place of
                           the one in `project-data/`, with its figures; commits nothing

`open` never overwrites a database that holds newer work. `publish` refuses when the repository has
a newer backup than the one this machine began from, and when a key, a password or a token is found
in the database, in a stored file or inside a report. What the agents' ended tokens leave behind,
their hashes, is replaced in the copy by a value that belongs to no token.
"""

import argparse
import asyncio
import hashlib
import io
import json
import re
import shutil
import subprocess
import sys
import tempfile
import zipfile
from collections.abc import Callable, Iterator
from pathlib import Path
from typing import Any

sys.path.insert(0, str(Path(__file__).resolve().parent))
from localdb import (  # noqa: E402
    OLD_FORMAT,
    ROOT,
    Local,
    LocalError,
    _sql,
)

KEPT = ROOT / "project-data"
PARTS = ("arcazar.dump", "files.zip")
# Written at `open`: which backup this machine began from, and a fingerprint of its content then.
OPENED = "opened.json"
# These change when a person merely signs in or looks.
NOT_WORK = {"users", "audit_log", "account_counters", "audit_marks", "job_texts", "jobs"}
TABLES = (
    "SELECT c.relname AS name FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace"
    " WHERE n.nspname = 'app' AND c.relkind = 'r' ORDER BY 1"
)

# What a key, a password or a token looks like. Each pattern is narrow, so that an identity or a
# fingerprint, of which the database holds thousands, is not taken for one.
KEYS = {
    "a key of an AI provider": r"\bsk-(?:ant-|proj-|or-)?[A-Za-z0-9_-]{20,}",
    "a key of Google": r"\bAIza[A-Za-z0-9_-]{35}",
    "a token of an agent": r"\barcazar_agent_[A-Za-z0-9_-]{20,}",
    "a token of GitHub": r"\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{40,})",
    "a key of Amazon": r"\b(?:AKIA|ASIA)[A-Z0-9]{16}\b",
    "a token of Slack": r"\bxox[abeoprs]-[A-Za-z0-9-]{10,}",
    "a private key": r"-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----",
    "a sign-in token": r"\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}",
    "a token in a header": r"(?i)\bbearer\s+[A-Za-z0-9._~+/-]{20,}",
    "a password in an address": r"\b[a-z][a-z0-9+.-]*://[^\s:/@\"']+:[^\s:/@\"']{3,}@",
    "a password": r"(?i)\b(?:password|passwd|pwd|secret|api[_-]?key|access[_-]?token)\b"
    r"[\"']?\s*(?:[:=]|\bis\b)\s*[\"']?[^\s\"',;{}\[\]]{6,}",
}


def found_keys(text: str) -> list[str]:
    """What kinds of key stand in the text, never the key itself. The text is read as it is, and as
    the person wrote it: in JSON, also inside other JSON, a new line is written as a backslash and
    an n, which would hide the start of a key, and quotes carry a backslash."""
    written = re.sub(r"\\+[nrtbf]", " ", text).replace("\\", "")
    return [n for n, pattern in KEYS.items() if any(re.search(pattern, t) for t in (text, written))]


def readings(name: str, data: bytes) -> Iterator[tuple[str, str]]:
    """The file as text, and every part inside it (a spreadsheet is an archive)."""
    if zipfile.is_zipfile(io.BytesIO(data)):
        with zipfile.ZipFile(io.BytesIO(data)) as archive:
            for part in archive.namelist():
                inner = archive.read(part)
                yield from readings(f"{name}, in {part}", inner)
                # A word set in two styles is split by tags; read it once more without them.
                yield f"{name}, in {part}", re.sub(r"<[^>]+>", "", inner.decode("utf-8", "replace"))
        return
    if data.startswith(b"%PDF"):
        from api.documents.reader import pdf_pages

        try:
            pages = pdf_pages(data)
        except Exception as e:
            raise LocalError(
                f"Not published: the report {name} could not be searched ({e})."
            ) from e
        # A long word can be broken at the end of a line; read each page once more without breaks.
        yield (
            name,
            "\n".join([data.decode("latin-1"), *pages, *(p.replace("\n", "") for p in pages)]),
        )
        return
    yield name, data.decode("utf-8", "replace")


def search(db: Local) -> list[str]:
    """Where a key, a password or a token stands in this database or its files."""
    found = []
    dsn = db.dsn()
    for table in [r["name"] for r in _sql(dsn, TABLES)]:
        for row in _sql(
            dsn, f"SELECT t.ctid::text AS at, to_jsonb(t)::text AS text FROM app.{table} t"
        ):
            for kind in found_keys(row["text"]):
                found.append(f"{kind} in the table {table}, row {row['at']}")
    for table in ("ai_keys", "tool_servers"):
        for row in _sql(dsn, f"SELECT count(*) AS n FROM app.{table} WHERE sealed IS NOT NULL"):
            if row["n"]:
                found.append(f"a sealed key in the table {table}")
    for path, name in db._stored_files():
        for where, text in readings(name, path.read_bytes()):
            found += [f"{kind} in the file {where}" for kind in found_keys(text)]
    return sorted(set(found))


def empty_tokens(db: Local) -> int:
    """Replaces every hash of an agent's token by one that belongs to no token."""
    rows = _sql(db.dsn(), "SELECT count(*) AS n FROM app.agent_tokens")
    _sql(
        db.dsn(),
        "UPDATE app.agent_tokens SET token_hash ="
        " encode(sha256(('emptied ' || token_id::text)::bytea), 'hex'),"
        " ended_at = coalesce(ended_at, now())",
    )
    return int(rows[0]["n"])


def digest(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def identity(folder: Path) -> str:
    """Which backup a folder holds: the fingerprints of its parts."""
    return " ".join(digest(folder / part) for part in PARTS)


def whole(folder: Path) -> str:
    """Refuses a backup that is damaged; returns which backup it is."""

    def damaged(part: str) -> LocalError:
        return LocalError(
            f"infra.localdb.backup_damaged: This backup is damaged: {part}. Nothing was changed."
        )

    try:
        wanted = json.loads((folder / "backup.json").read_text(encoding="utf-8"))["sha256"]
    except (OSError, ValueError, KeyError) as e:
        raise damaged("backup.json") from e
    for part in PARTS:
        if not (folder / part).is_file() or digest(folder / part) != wanted.get(part):
            raise damaged(part)
    return identity(folder)


def content(db: Local) -> str:
    """A fingerprint of the work in the database. An empty column counts as none, so a migration
    that only adds something leaves it as it is."""
    dsn = db.dsn()
    lines = []
    for table in [r["name"] for r in _sql(dsn, TABLES)]:
        if table in NOT_WORK:
            continue
        row = _sql(
            dsn,
            "SELECT count(*) AS n, coalesce(md5(string_agg(h, '' ORDER BY h)), '') AS h FROM"
            f" (SELECT md5(jsonb_strip_nulls(to_jsonb(t))::text) AS h FROM app.{table} t) x",
        )[0]
        if row["n"]:
            lines.append(f"{table} {row['n']} {row['h']}")
    return hashlib.sha256("\n".join(lines).encode()).hexdigest()


def fill(db: Local, folder: Path) -> None:
    """A new database in the empty home of `db`, from the backup, brought up to date. A half-made
    one is taken away; what stood there before is not."""
    if db.data.exists() or (db.files.exists() and any(db.files.iterdir())):
        raise LocalError(
            f"infra.localdb.settings_missing: There is a database at {db.home} without its"
            " settings. Nothing was changed."
        )
    try:
        db.init()
        db.restore(folder)
        bring_up_to_date(db)
    except BaseException:
        if db.running():
            db.stop()
        shutil.rmtree(db.data, ignore_errors=True)
        shutil.rmtree(db.files, ignore_errors=True)
        db.settings_file.unlink(missing_ok=True)
        raise


def bring_up_to_date(db: Local) -> list[str]:
    """The migrations of this branch, and a catalogue recorded for each project that has none."""
    applied = db.migrate()
    db.pin_projects()
    return applied


def note_opened(db: Local, backup: str, work: str | None = None) -> None:
    """`work`: the fingerprint that goes with the backup, when it is not that of this moment."""
    (db.home / OPENED).write_text(
        json.dumps({"backup": backup, "content": work or content(db)}, indent=1), encoding="utf-8"
    )


def open_here(db: Local, folder: Path = KEPT) -> str:
    """Opens the real projects on this machine; says what was done."""
    backup = whole(folder)
    if not db.settings_file.exists():
        fill(db, folder)
        note_opened(db, backup)
        return f"The real projects are open at {db.home}."
    db.start()
    opened = db.home / OPENED
    began = json.loads(opened.read_text(encoding="utf-8")) if opened.exists() else None
    if began and began["backup"] == backup:
        # The same backup: whatever was done since stays, and only the structure is brought up.
        untouched = content(db) == began["content"]
        bring_up_to_date(db)
        if untouched:
            note_opened(db, backup)
        return f"The real projects were open already at {db.home}; nothing was replaced."
    if began is None or content(db) != began["content"]:
        raise LocalError(
            "infra.localdb.newer_work: This machine's database holds newer work."
            " Nothing was changed."
        )
    db.restore(folder)
    bring_up_to_date(db)
    note_opened(db, backup)
    return f"The newer backup of the repository is open at {db.home}."


def figures(db: Local) -> dict[str, Any]:
    """For each project and option what the core gives: the state hash, the number of elements and
    the areas; or, for one the application refuses, its refusal and how many elements are kept."""
    from api import register
    from api.core import Model
    from api.errors import ApiError

    names = {
        (r["project"], r["option"]): r
        for r in _sql(
            db.dsn(),
            "SELECT p.project_id::text AS project, p.name, o.option_id::text AS option,"
            " o.name AS option_name"
            " FROM app.options o JOIN app.projects p USING (project_id)",
        )
    }

    async def kept(c: Any, option: str) -> dict[str, Any]:
        """What stays stored of a project the application refuses (D-115): how much, and a
        fingerprint of it, so that a change in it is seen."""
        found: dict[str, Any] = {}
        for table in ("elements", "commands"):
            row = await c.fetchrow(
                "SELECT count(*) AS n, coalesce(md5(string_agg(h, '' ORDER BY h)), '') AS h FROM"
                f" (SELECT md5(jsonb_strip_nulls(to_jsonb(t))::text) AS h FROM app.{table} t"
                " WHERE option_id = $1::text::uuid) x",
                option,
            )
            found |= {f"{table} kept": row["n"], f"fingerprint of its {table}": row["h"]}
        return found

    async def read(
        c: Any, storage: Any, o: dict[str, Any]
    ) -> tuple[dict[str, Any], dict[str, Any]]:
        p, opt = o["project"].replace("-", ""), o["option"].replace("-", "")
        named = names[(o["project"], o["option"])]
        try:
            model: Model = await register.fresh(c, storage, p, opt, o["last"])
        except ApiError as refusal:
            if refusal.code != OLD_FORMAT:
                raise
            return named, {"refused": refusal.message, **await kept(c, o["option"])}
        totals = await model.ask("site_totals")
        return named, {
            "state hash": await model.state_hash(),
            "elements": len(await model.elements()),
            **{k.replace("_", " "): v for k, v in sorted(totals.items())},
        }

    out: dict[str, Any] = {}
    for named, values in asyncio.run(db._each(read, db._options())):
        project = out.setdefault(named["project"], {"name": named["name"], "options": {}})
        project["options"][named["option"]] = {"name": named["option_name"], "figures": values}
    return out


def differences(old: dict[str, Any], new: dict[str, Any]) -> list[str]:
    """Each figure that differs, in words."""
    found = []
    for p in sorted(old.keys() | new.keys()):
        name = (new.get(p) or old[p])["name"]
        was, now = ((side.get(p) or {"options": {}})["options"] for side in (old, new))
        for o in sorted(was.keys() | now.keys()):
            option = (now.get(o) or was[o])["name"]
            a, b = ((side.get(o) or {"figures": {}})["figures"] for side in (was, now))
            found += [
                f"Project {name}, option {option}: {k} was {a.get(k, 'not there')}"
                f" and is now {b.get(k, 'not there')}."
                for k in sorted(a.keys() | b.keys())
                if a.get(k) != b.get(k)
            ]
    return found


def read_figures(folder: Path) -> dict[str, Any]:
    path = folder / "figures.json"
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}


def write_figures(folder: Path, found: dict[str, Any]) -> None:
    text = json.dumps(found, indent=1, ensure_ascii=False, sort_keys=True)
    (folder / "figures.json").write_text(text + "\n", encoding="utf-8")


def in_a_folder_of_its_own(folder: Path) -> tuple[dict[str, Any], list[str]]:
    """The figures of a backup restored beside everything else, and what its check finds."""
    whole(folder)
    with tempfile.TemporaryDirectory(prefix="arcazar-real-") as scratch:
        db = Local(Path(scratch) / "home")
        try:
            fill(db, folder)
            # A project of an old format is compared by its figures: refused, and nothing lost.
            drift = [d for d in db.register_drift() if not d.startswith(OLD_FORMAT)]
            return figures(db), db.check() + drift
        finally:
            db.stop()


def check(folder: Path = KEPT) -> list[str]:
    found, problems = in_a_folder_of_its_own(folder)
    return problems + differences(read_figures(folder), found)


def main_has_a_newer_one(folder: Path = KEPT) -> bool:
    """True when GitHub's main holds a backup that this branch has not taken in."""
    name = folder.relative_to(ROOT).as_posix()

    def git(*args: str) -> subprocess.CompletedProcess[bytes]:
        return subprocess.run(["git", *args], cwd=ROOT, capture_output=True, check=False)

    asked = git("fetch", "-q", "origin", "main")
    last = git("log", "-1", "--format=%H", "FETCH_HEAD", "--", name).stdout.decode().strip()
    if asked.returncode != 0 or not last:
        raise LocalError(
            f"the repository could not be asked for its newest backup: {asked.stderr.decode()}"
        )
    if git("merge-base", "--is-ancestor", last, "HEAD").returncode == 0:
        return False
    there = [git("show", f"FETCH_HEAD:{name}/{part}").stdout for part in PARTS]
    return " ".join(hashlib.sha256(data).hexdigest() for data in there) != identity(folder)


def publish(
    db: Local, folder: Path = KEPT, newer: Callable[[], bool] = main_has_a_newer_one
) -> list[str]:
    """Puts a cleaned backup of this machine's database into `folder`; returns what changed."""
    db.start()
    opened = db.home / OPENED
    began = json.loads(opened.read_text(encoding="utf-8"))["backup"] if opened.exists() else None
    if began != identity(folder) or newer():
        raise LocalError(
            "infra.localdb.repository_newer: The repository has a newer backup than the one you"
            " began from. Open it first."
        )
    # Before the backup: what is done in the application from here on counts as newer work.
    work = content(db)
    made = db.backup()
    with tempfile.TemporaryDirectory(prefix="arcazar-publish-") as scratch:
        copy = Local(Path(scratch) / "home")
        try:
            fill(copy, made)
            emptied = empty_tokens(copy)
            keys = search(copy)
            if keys:
                raise LocalError(
                    "infra.localdb.key_found: Not published: a key, a password or a token was"
                    f" found in {'; '.join(keys)}. Take it out and publish again."
                )
            clean = copy.backup()
            found = figures(copy)
        finally:
            copy.stop()
        for part in (*PARTS, "backup.json"):
            shutil.copyfile(clean / part, folder / part)
    changed = differences(read_figures(folder), found)
    write_figures(folder, found)
    note_opened(db, identity(folder), work)
    return [f"{emptied} hashes of tokens emptied in the copy.", *changed]


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("command", choices=["open", "check", "figures", "publish"])
    args = parser.parse_args(argv)
    try:
        if args.command == "open":
            print(open_here(Local()))
        elif args.command == "check":
            problems = check()
            print("\n".join(problems))
            if problems:
                print(
                    "If the change is right, run `just data-figures` and give the reason in the log."
                )
                return 1
            n = read_figures(KEPT)
            print(
                f"{len(n)} projects, {sum(len(p['options']) for p in n.values())} options: equal."
            )
        elif args.command == "figures":
            found, _ = in_a_folder_of_its_own(KEPT)
            changed = differences(read_figures(KEPT), found)
            write_figures(KEPT, found)
            print("\n".join(changed) or "No figure changed.")
        else:
            print("\n".join(publish(Local())))
            print("Published into project-data/. Nothing is committed: look at it, then commit it.")
    except LocalError as e:
        print(e, file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
