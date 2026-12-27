"""V6: no account can read, change or learn of another account's projects, and no project can
reach another project of the same account, through any route, query, file path, job or cache
(R6). Specification B0.4, section 7.

Accounts A and B. Projects A1 and A2 under A, B1 under B. Marker facts, random strings made
now, are planted in A1's name, history, upload (name and content), job arguments and export.
Then every route is called as B with A1's identities, and as A in A2's context asking for A1's
rows, files and jobs. Every attempt answers "not found", and no answer body, header, log line or
file outside A1 carries a marker.
"""

import asyncio
import io
import json
import logging
import secrets
import zipfile
from pathlib import Path

import pytest
from route_cases import ACCOUNT_ROUTES, CASES, KEY_ROUTES, LIBRARY_ROUTES, OPTION_ROUTES
from server_kit import create_project, set_info

pytestmark = pytest.mark.database


def _contents(path):
    """A file's bytes, and for an archive also the bytes of every file inside it, so a marker
    cannot hide in compressed data."""
    data = path.read_bytes()
    if zipfile.is_zipfile(io.BytesIO(data)):
        with zipfile.ZipFile(io.BytesIO(data)) as archive:
            data += b"".join(archive.read(n) + n.encode() for n in archive.namelist())
    return data


@pytest.fixture
def planted(server, server_env, person):
    seed = secrets.token_hex(4)
    print(f"leak test markers made with prefix MARK{seed}")
    marks = {
        place: f"MARK{seed}{place}{secrets.token_hex(8)}"
        for place in ("name", "history", "upload", "content", "job", "option", "issue", "repair")
    }
    a, b = person("subject-a"), person("subject-b")
    a1 = create_project(a, "A1 " + marks["name"])
    a2 = create_project(a, "A2 plain")
    b1 = create_project(b, "B1 plain")
    a.ok("POST", f"/projects/{a1}/commands", json={"command": set_info(marks["history"])})
    option = a.ok("POST", f"/projects/{a1}/options", json={"name": marks["option"]})["option"]["id"]
    upload = a.ok(
        "POST",
        f"/projects/{a1}/uploads?name={marks['upload']}.txt",
        content=marks["content"].encode(),
    )["upload"]["id"]
    job = a.ok("POST", f"/projects/{a1}/export", json={"name": marks["job"]})["job"]["id"]
    from api.jobs.worker import run_pending

    assert asyncio.run(run_pending(server_env.worker_settings())) == 1
    done = a.ok("GET", f"/projects/{a1}/jobs/{job}")
    assert done["job"]["state"] == "succeeded", done
    for place in ("upload", "content", "job"):  # the export holds the planted facts
        assert any(
            marks[place].encode() in _contents(p) or marks[place] in str(p)
            for p in Path(server_env.storage).rglob("*")
            if p.is_file()
        ), place
    # A sheet in A's library (B0.6 module F): the account's, read from any of its projects.
    sheet = json.loads(
        (Path(__file__).parents[1] / "rules" / "sheets" / "TEST-A.json").read_text("utf-8")
    )
    library_sheet = a.ok("POST", "/rule-sheets", json={"sheet": sheet})["id"]
    # B0.9: an issue of A1 with a proposed repair, in words that nobody else may read.
    issue = server_env.admin(
        "INSERT INTO app.issues (account_id, project_id, issue_id, number, matched_by, check_id,"
        " module, kind, severity, place, evidence, repairable, state)"
        " SELECT account_id, project_id, gen_random_uuid(), 1, 'planted', 'app.check_failed',"
        " 'server.audit', 'application', 'medium', $2,"
        " jsonb_build_object('expected', $2::text, 'found', $2::text), 'yes', 'proposed'"
        " FROM app.projects WHERE project_id = $1::uuid"
        " RETURNING replace(issue_id::text, '-', '') AS i",
        a1,
        marks["issue"],
    )[0]["i"]
    repair = server_env.admin(
        "INSERT INTO app.repairs (account_id, project_id, repair_id, issue_id, asked_by, state,"
        " act, act_hash) SELECT p.account_id, p.project_id, gen_random_uuid(), $2::uuid,"
        " u.user_id, 'proposed', jsonb_build_object('act', 'x', 'words', $3::text), 'x'"
        " FROM app.projects p JOIN app.users u USING (account_id) WHERE p.project_id = $1::uuid"
        " LIMIT 1 RETURNING replace(repair_id::text, '-', '') AS r",
        a1,
        issue,
        marks["repair"],
    )[0]["r"]
    ids_a1 = {
        "issue": issue,
        "repair": repair,
        "project": a1,
        "sheet": library_sheet,
        "job": job,
        "upload": upload,
        "option": option,
        "name": "A1 " + marks["name"],
    }
    return {"a": a, "b": b, "a1": a1, "a2": a2, "b1": b1, "ids": ids_a1, "marks": marks}


def _clean(answer, marks, key):
    text = answer.text + " ".join(f"{k}: {v}" for k, v in answer.headers.items())
    for place, mark in marks.items():
        assert mark not in text, (key, place, answer.status_code)


def test_another_account_finds_nothing(planted, caplog, server_env):
    caplog.set_level(logging.DEBUG)
    b, ids, marks = planted["b"], planted["ids"], planted["marks"]
    for key, case in sorted(CASES.items()):
        answer = case(b, ids)
        _clean(answer, marks, key)
        if key in KEY_ROUTES:
            found = (answer.status_code, answer.json()["error"]["code"])
            assert found == KEY_ROUTES[key], (key, answer.text)
            continue
        if key in ACCOUNT_ROUTES:
            assert answer.status_code < 300, (key, answer.text)
            continue
        if key in LIBRARY_ROUTES:
            assert answer.status_code == 404, (key, answer.status_code, answer.text)
            code = answer.json()["error"]["code"]
            assert code == "server.library.sheet_not_found", key
            continue
        assert answer.status_code == 404, (key, answer.status_code, answer.text)
        assert answer.json()["error"]["code"] == "not_found", key
    listed = b.ok("GET", "/projects")["projects"]
    assert planted["a1"] not in {p["id"] for p in listed}
    # A's library sheet is not in B's library (review of module F, finding 3).
    sheets = b.ok("GET", "/rule-sheets")["sheets"]
    assert ids["sheet"] not in {s["id"] for s in sheets}
    for record in caplog.records:
        for mark in marks.values():
            assert mark not in record.getMessage(), record.getMessage()


def test_a_missing_project_and_a_foreign_one_answer_the_same(planted):
    b, ids = planted["b"], planted["ids"]
    foreign = b("GET", f"/projects/{ids['project']}")
    missing = b("GET", "/projects/" + "f" * 32)
    assert foreign.status_code == missing.status_code == 404
    assert foreign.json()["error"]["code"] == missing.json()["error"]["code"]
    assert foreign.json()["error"]["message"] == missing.json()["error"]["message"]


def test_another_project_of_the_same_account_reaches_nothing_of_a1(planted, caplog):
    caplog.set_level(logging.DEBUG)
    a, a2, ids, marks = planted["a"], planted["a2"], planted["ids"], planted["marks"]
    inside_a2 = {**ids, "project": a2}  # A2's route; A1's job, upload and option identities
    for key, case in sorted(CASES.items()):
        if key in ACCOUNT_ROUTES or key.startswith("DELETE"):
            continue
        answer = case(a, inside_a2)
        _clean(answer, marks, key)
        if "{job}" in key or "{upload}" in key or key in OPTION_ROUTES:
            assert answer.status_code == 404, (key, answer.text)
            assert answer.json()["error"]["code"] == "not_found", key
        if "{report}" in key:  # B0.8: A1's report offered inside A2
            assert answer.status_code == 404, (key, answer.text)
            assert answer.json()["error"]["code"] == "server.reports.not_found", key
        if "{issue}" in key or "/repairs/{number}" in key:  # B0.9: A1's, offered inside A2
            assert answer.status_code == 404, (key, answer.text)
            assert answer.json()["error"]["code"] == "server.audit.not_found", key
    for record in caplog.records:
        for mark in marks.values():
            assert mark not in record.getMessage(), record.getMessage()


def test_nothing_of_a1_changed_after_the_attempts(planted):
    a, b, ids = planted["a"], planted["b"], planted["ids"]
    for key, case in sorted(CASES.items()):
        if key not in ACCOUNT_ROUTES:
            case(b, ids)
    project = a.ok("GET", f"/projects/{ids['project']}")["project"]
    assert project["name"] == ids["name"]
    history = a.ok("GET", f"/projects/{ids['project']}/history?after=0")["entries"]
    assert len(history) == 1
    options = a.ok("GET", f"/projects/{ids['project']}/options")["options"]
    assert len(options) == 2
    (issue,) = a.ok("GET", f"/projects/{ids['project']}/issues")["issues"]
    (repair,) = a.ok("GET", f"/projects/{ids['project']}/repairs")["repairs"]
    assert (issue["state"], repair["state"]) == ("proposed", "proposed")


def test_files_outside_a1_carry_no_marker(planted, server_env):
    marks, a1 = planted["marks"], planted["a1"]
    for case in CASES.values():
        case(planted["b"], planted["ids"])
    for path in Path(server_env.storage).rglob("*"):
        if not path.is_file() or f"projects/{a1}/" in path.as_posix():
            continue
        data = _contents(path)
        for mark in marks.values():
            assert mark.encode() not in data and mark not in path.as_posix(), path
    for path in Path(server_env.storage).rglob("*"):
        if path.is_file() and f"projects/{a1}/" in path.as_posix():
            assert "/accounts/" in "/" + path.relative_to(server_env.storage).as_posix()
