"""B1.31: the owner's real projects on any machine (`tools/localdb/realdata.py`), V2, V3, V6, V7.

Every test works on a copy of `project-data/` in a temporary folder. The planted keys are put
together here, letter by letter, so that none stands in the repository.
"""

import hashlib
import importlib.util
import io
import json
import shutil
import sys
import zipfile
from collections.abc import Iterator
from pathlib import Path
from typing import Any

import pytest
from server_kit import run_sql

pytestmark = pytest.mark.database

ROOT = Path(__file__).resolve().parents[2]
SOURCE = json.loads((ROOT / "project-data/source.json").read_text(encoding="utf-8"))

KEY = "sk-" + "ant-" + "Ab3_" * 10
PASSWORD = "pass" + "word: " + "quartz-" + "lamp-77"
TOKEN = "gh" + "p_" + "Zy9" * 12
AGENT = "arcazar_" + "agent_" + "Qr7-" * 10
PLANTED = {
    "key": (KEY, "a key of an AI provider"),
    "password": (PASSWORD, "a password"),
    "token": (TOKEN, "a token of GitHub"),
    "agent token": (AGENT, "a token of an agent"),
}


def _module() -> Any:
    sys.path.insert(0, str(ROOT / "tools/localdb"))
    try:
        spec = importlib.util.spec_from_file_location(
            "realdata", ROOT / "tools/localdb/realdata.py"
        )
        assert spec is not None and spec.loader is not None
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
    finally:
        sys.path.pop(0)
    return module


realdata = _module()


@pytest.fixture
def kept(tmp_path: Path) -> Path:
    """A copy of `project-data/`, to publish into and to damage."""
    return Path(shutil.copytree(ROOT / "project-data", tmp_path / "kept"))


@pytest.fixture
def machine(tmp_path: Path, kept: Path) -> Iterator[Any]:
    """A machine on which the real projects were opened."""
    db = realdata.Local(tmp_path / "home")
    realdata.open_here(db, kept)
    try:
        yield db
    finally:
        db.stop()


def _change(db: Any) -> None:
    run_sql(db.dsn(), "UPDATE app.projects SET name = name || ' (changed)'")


def _folder(folder: Path) -> dict[str, str]:
    return {p.name: hashlib.sha256(p.read_bytes()).hexdigest() for p in folder.iterdir()}


# V2 and V3: the same projects as the source.


def test_v2_every_option_of_the_source_is_there_with_its_elements_and_commands(
    machine: Any,
) -> None:
    found = {
        option: values["figures"]
        for project in realdata.figures(machine).values()
        for option, values in project["options"].items()
    }
    assert found.keys() == {o["option"] for o in SOURCE["options"]}
    for o in SOURCE["options"]:
        figures = found[o["option"]]
        if "refused" in figures:
            assert "older format" in figures["refused"]
            assert figures["commands kept"] == o["commands"]
            assert figures["elements kept"] == o["elements"]
        else:
            assert figures["elements"] == o["elements"]
    assert found == {
        option: values["figures"]
        for project in realdata.read_figures(ROOT / "project-data").values()
        for option, values in project["options"].items()
    }


def test_v2_db_check_names_a_project_of_an_old_format_and_still_checks_the_others(
    machine: Any,
) -> None:
    assert machine.check() == []
    old = machine.register_drift()
    assert len(old) == 7
    assert all(line.startswith("core.model.old_format: Project ") for line in old)
    # A damaged row of a project that opens is found beside them.
    options = ",".join(f"'{line.split('option ')[1].split(':')[0]}'" for line in old)
    row = run_sql(
        machine.dsn(),
        "UPDATE app.elements SET name = 'Tampered' WHERE ctid = (SELECT ctid FROM app.elements"
        f" WHERE replace(option_id::text, '-', '') NOT IN ({options}) LIMIT 1)"
        " RETURNING element::text AS element",
    )
    assert any("differs in name" in line for line in machine.register_drift()), row


def test_v2_every_project_has_a_recorded_catalogue(machine: Any) -> None:
    from api.library import pin_of

    async def pin(c: Any, _storage: Any, o: dict[str, Any]) -> Any:
        row = await c.fetchval(
            "SELECT count(*) FROM app.project_pin WHERE project_id = $1::text::uuid",
            o["project"],
        )
        return row, await pin_of(c, o["project"].replace("-", ""))

    import asyncio

    pins = asyncio.run(machine._each(pin, machine._options()))
    assert all(count == 1 and found for count, found in pins)


# Opening: nothing newer is overwritten, nothing half-made stays.


def test_opening_again_keeps_the_work_done_since(machine: Any, kept: Path) -> None:
    _change(machine)
    assert "nothing was replaced" in realdata.open_here(machine, kept)
    names = run_sql(machine.dsn(), "SELECT name FROM app.projects")
    assert all(r["name"].endswith(" (changed)") for r in names)


def test_newer_work_is_never_overwritten(machine: Any, kept: Path, tmp_path: Path) -> None:
    # The repository gets another backup, made on another machine.
    other = realdata.Local(tmp_path / "other")
    realdata.open_here(other, kept)
    try:
        _change(other)
        realdata.publish(other, kept, newer=lambda: False)
    finally:
        other.stop()
    run_sql(machine.dsn(), "UPDATE app.projects SET name = 'Mine'")
    with pytest.raises(realdata.LocalError, match=r"newer_work: .* Nothing was changed\.$"):
        realdata.open_here(machine, kept)
    assert {r["name"] for r in run_sql(machine.dsn(), "SELECT name FROM app.projects")} == {"Mine"}


def test_a_database_nobody_worked_on_takes_the_newer_backup(
    machine: Any, kept: Path, tmp_path: Path
) -> None:
    other = realdata.Local(tmp_path / "other")
    realdata.open_here(other, kept)
    try:
        _change(other)
        realdata.publish(other, kept, newer=lambda: False)
    finally:
        other.stop()
    assert "newer backup" in realdata.open_here(machine, kept)
    names = run_sql(machine.dsn(), "SELECT name FROM app.projects")
    assert all(r["name"].endswith(" (changed)") for r in names)


def test_a_database_that_was_not_opened_from_the_repository_is_left_alone(
    tmp_path: Path, kept: Path
) -> None:
    db = realdata.Local(tmp_path / "own")
    db.init()
    try:
        with pytest.raises(realdata.LocalError, match="newer_work"):
            realdata.open_here(db, kept)
    finally:
        db.stop()


@pytest.mark.parametrize("part", ["arcazar.dump", "files.zip", "backup.json"])
def test_a_damaged_backup_is_named_and_nothing_is_made(
    part: str, kept: Path, tmp_path: Path
) -> None:
    data = bytearray((kept / part).read_bytes())
    data[len(data) // 2] ^= 1
    (kept / part).write_bytes(bytes(data) if part != "backup.json" else b"{}")
    db = realdata.Local(tmp_path / "home")
    with pytest.raises(realdata.LocalError, match=f"backup_damaged: .*{part}"):
        realdata.open_here(db, kept)
    assert not db.home.exists()


@pytest.mark.parametrize("left", ["data/PG_VERSION", "files/report.pdf"])
def test_a_database_without_its_settings_is_never_removed(
    left: str, kept: Path, tmp_path: Path
) -> None:
    db = realdata.Local(tmp_path / "home")
    there = (db.data if left.startswith("data") else db.files) / Path(left).name
    there.parent.mkdir(parents=True)
    there.write_bytes(b"work")
    with pytest.raises(realdata.LocalError, match="Nothing was changed"):
        realdata.open_here(db, kept)
    assert there.read_bytes() == b"work"


def test_a_half_made_copy_is_taken_away(
    kept: Path, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    def fail(_db: Any) -> None:
        raise realdata.LocalError("planted")

    monkeypatch.setattr(realdata, "bring_up_to_date", fail)
    db = realdata.Local(tmp_path / "home")
    with pytest.raises(realdata.LocalError, match="planted"):
        realdata.open_here(db, kept)
    assert not db.data.exists() and not db.settings_file.exists()


# V6: the search for keys.


def _pdf(text: str) -> bytes:
    from api.core import pdf_write

    fonts = ROOT / "packs/report-templates/feasibility-1/fonts"
    item = {"kind": "text", "at": [18, 250], "text": text, "font": "regular"}
    item |= {"size_pt": 9, "align": "start"}
    page = {"size_mm": [210, 297], "items": [item]}
    return pdf_write(
        {"title": "Report", "author": "A", "pages": [page]},
        {
            "regular": next(fonts.glob("*Regular*.ttf")).read_bytes(),
            "bold": next(fonts.glob("*SemiBold*.ttf")).read_bytes(),
        },
    )


def _xlsx(text: str) -> bytes:
    from openpyxl import Workbook

    book, out = Workbook(), io.BytesIO()
    book.active["B2"] = text
    book.save(out)
    return out.getvalue()


def _plant(db: Any, place: str, text: str) -> None:
    quoted = json.dumps({"note": text}).replace("'", "''")
    if place == "command":
        run_sql(
            db.dsn(),
            "SET session_replication_role = replica; UPDATE app.commands SET"
            f" command = '{quoted}' WHERE ctid ="
            " (SELECT ctid FROM app.commands LIMIT 1)",
        )
    elif place == "text":
        run_sql(db.dsn(), f"UPDATE app.projects SET name = 'Villa, {text}'")
    elif place == "snapshot file":
        (db.files / "planted.json").write_text(json.dumps({"note": text}), encoding="utf-8")
    elif place == "report":
        (db.files / "planted.pdf").write_bytes(_pdf(text))
    else:
        (db.files / "planted.xlsx").write_bytes(_xlsx(text))


@pytest.mark.parametrize("what", PLANTED)
@pytest.mark.parametrize("place", ["command", "text", "snapshot file", "report", "spreadsheet"])
def test_v6_a_planted_secret_stops_the_publication_and_is_not_repeated(
    what: str, place: str, machine: Any, kept: Path
) -> None:
    secret, kind = PLANTED[what]
    _plant(machine, place, secret)
    before = _folder(kept)
    with pytest.raises(realdata.LocalError) as refused:
        realdata.publish(machine, kept, newer=lambda: False)
    said = str(refused.value)
    assert said.startswith("infra.localdb.key_found: Not published: ")
    assert kind in said
    assert said.endswith("Take it out and publish again.")
    assert secret not in said
    assert _folder(kept) == before


@pytest.mark.parametrize("what", PLANTED)
@pytest.mark.parametrize("before", ["My key:\n", "a\tb\t", "line\r\n", 'he said "', "C:\\new\\"])
def test_v6_a_secret_is_found_wherever_it_stands_in_json(what: str, before: str) -> None:
    secret, kind = PLANTED[what]
    once = json.dumps({"note": before + secret})
    for text in (before + secret, once, json.dumps({"inside": once})):
        assert kind in realdata.found_keys(text), text


def test_work_done_during_a_publication_counts_as_newer(
    machine: Any, kept: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    done = realdata.figures

    def meanwhile(copy: Any) -> Any:
        run_sql(machine.dsn(), "UPDATE app.projects SET name = name || ', changed'")
        return done(copy)

    monkeypatch.setattr(realdata, "figures", meanwhile)
    realdata.publish(machine, kept, newer=lambda: False)
    opened = json.loads((machine.home / realdata.OPENED).read_text(encoding="utf-8"))
    assert opened["content"] != realdata.content(machine)


def test_v6_the_real_data_holds_no_key_and_is_published_without_token_hashes(
    machine: Any, kept: Path, tmp_path: Path
) -> None:
    hashes = {
        r["token_hash"] for r in run_sql(machine.dsn(), "SELECT token_hash FROM app.agent_tokens")
    }
    work = realdata.content(machine)
    said = realdata.publish(machine, kept, newer=lambda: False)
    assert len(said) == 1, said  # no figure changed
    assert realdata.content(machine) == work  # this machine's own database is only read
    other = realdata.Local(tmp_path / "other")
    realdata.open_here(other, kept)
    try:
        rows = run_sql(other.dsn(), "SELECT token_hash, ended_at FROM app.agent_tokens")
    finally:
        other.stop()
    assert len(rows) == len(hashes) and all(r["ended_at"] for r in rows)
    # A copy published before already holds the emptied ones.
    assert {r["token_hash"] for r in rows} == {
        r["h"]
        for r in run_sql(
            machine.dsn(),
            "SELECT encode(sha256(('emptied ' || token_id::text)::bytea), 'hex') AS h"
            " FROM app.agent_tokens",
        )
    }


def test_v6_an_identity_a_fingerprint_and_plain_words_are_no_keys() -> None:
    for text in (
        "018e94aa-0747-4322-b6fb-245ce4fc0c07",
        "77d41b07a1f9f801ddf94a945749578d97010639bd5ed6a90cb827869a36def1",
        "https://example.org/a/b?c=d",
        "Level +0.00 m; the secret garden; task-list-of-the-risk-sketch-of-today",
        '{"token_id": "0193e000000070008000000000000a01", "tokens_used": 120000}',
    ):
        assert realdata.found_keys(text) == [], text


def test_v6_a_report_that_cannot_be_read_is_not_published(machine: Any, kept: Path) -> None:
    (machine.files / "broken.pdf").write_bytes(b"%PDF-1.7\nnot a document")
    with pytest.raises(realdata.LocalError, match=r"broken\.pdf could not be searched"):
        realdata.publish(machine, kept, newer=lambda: False)


# V7: one writer.


def test_v7_the_second_of_two_machines_is_refused(machine: Any, kept: Path, tmp_path: Path) -> None:
    other = realdata.Local(tmp_path / "other")
    realdata.open_here(other, kept)
    try:
        _change(machine)
        realdata.publish(machine, kept, newer=lambda: False)
        first = _folder(kept)
        with pytest.raises(realdata.LocalError) as refused:
            realdata.publish(other, kept, newer=lambda: False)
        assert str(refused.value) == (
            "infra.localdb.repository_newer: The repository has a newer backup than the one you"
            " began from. Open it first."
        )
        assert _folder(kept) == first
    finally:
        other.stop()
    # The first may publish again.
    realdata.publish(machine, kept, newer=lambda: False)


def test_v7_a_newer_backup_on_github_is_refused(machine: Any, kept: Path) -> None:
    with pytest.raises(realdata.LocalError, match="repository_newer"):
        realdata.publish(machine, kept, newer=lambda: True)


# V4: a difference is named.


def test_v4_a_changed_figure_is_named_with_its_project_and_option(
    kept: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    figures = realdata.read_figures(kept)
    project = next(
        p
        for p in figures.values()
        if any("plot area" in o["figures"] for o in p["options"].values())
    )
    option = next(o for o in project["options"].values() if "plot area" in o["figures"])
    now = option["figures"]["plot area"]
    option["figures"]["plot area"] = now + 1
    realdata.write_figures(kept, figures)
    assert realdata.check(kept) == [
        f"Project {project['name']}, option {option['name']}: plot area was {now + 1}"
        f" and is now {now}."
    ]


def test_v4_a_project_that_is_gone_is_named() -> None:
    old = {"p": {"name": "Villa", "options": {"o": {"name": "Main", "figures": {"elements": 2}}}}}
    assert realdata.differences(old, {}) == [
        "Project Villa, option Main: elements was 2 and is now not there."
    ]


def test_the_backup_in_the_repository_is_whole() -> None:
    realdata.whole(ROOT / "project-data")
    with zipfile.ZipFile(ROOT / "project-data/files.zip") as archive:
        assert set(archive.namelist()) >= set(SOURCE["files"])
