"""B0.8 module D2, the report service (`server.reports`): the report job, its routes, its
record and files in project storage, the switch and the health check (R8, R9 job half, R12,
R19, R22, R23; V7, V8 job half, V19, V22). The isolation half (V11) is in tests/isolation.

The expected figures are worked by hand, as in tests/server/test_rule_results.py: plot F2,
30 x 40 m = 1,200 m2, sheet TEST-A; block A2, 10 x 20 m: 200 m2 a floor. With four floors the
built-up area is 200 x 4 = 800 m2; with five, 200 x 5 = 1,000 m2.
"""

import asyncio
import copy
import io
import json
from dataclasses import replace
from pathlib import Path

import pytest
from openpyxl import load_workbook
from pypdf import PdfReader
from server_kit import Caller, create_project

pytestmark = pytest.mark.database

ROOT = Path(__file__).resolve().parents[2]
TEST_A = json.loads((ROOT / "tests" / "rules" / "sheets" / "TEST-A.json").read_text("utf-8"))
BLOCK_ID = "0193d0000000700080000000000000b1"
PLOT = {
    "name": "site.set_plot",
    "version": 1,
    "args": {
        "outline": [[0.0, 0.0, 0.0], [30.0, 0.0, 0.0], [30.0, 40.0, 0.0], [0.0, 40.0, 0.0]],
        "edges": [
            {"role": "front", "road_width": 12.0},
            {"role": "side", "road_width": None},
            {"role": "rear", "road_width": None},
            {"role": "side", "road_width": None},
        ],
    },
}
BLOCK = {
    "name": "block.add",
    "version": 2,
    "args": {
        "id": BLOCK_ID,
        "parent": "site",
        "name": "A2",
        "footprint": {
            "box": {"centre": [15.0, 20.0], "width": 10.0, "depth": 20.0, "rotation": 0.0}
        },
        "floors": 4,
        "floor_height": 3.0,
        "base_level": 0.0,
    },
}
FIVE_FLOORS = {
    "name": "object.set_parameter",
    "version": 1,
    "args": {"id": BLOCK_ID, "name": "floors", "value": 5},
}


def attach(sheet=TEST_A):
    return {"name": "rules.attach", "version": 1, "args": {"sheet": sheet, "authority": None}}


def send(caller, project, command):
    return caller.ok("POST", f"/projects/{project}/commands", json={"command": command})


def ruled_project(caller, sheet=TEST_A):
    project = create_project(caller, "Report test")
    for command in (PLOT, attach(sheet), BLOCK):
        send(caller, project, command)
    return project


def run(settings):
    from api.jobs.worker import run_pending

    return asyncio.run(run_pending(settings))


def start(caller, project):
    answer = caller("POST", f"/projects/{project}/reports")
    assert answer.status_code == 202, answer.text
    return answer.json()["report"]


def listed(caller, project):
    return caller.ok("GET", f"/projects/{project}/reports")["reports"]


def pdf_text(data):
    return "\n".join(p.extract_text() or "" for p in PdfReader(io.BytesIO(data)).pages)


def built_up_cell(xlsx):
    book = load_workbook(io.BytesIO(xlsx))
    rows = [r for r in book["Summary"].iter_rows(values_only=True) if r and r[0] == "Built-up area"]
    return rows[0][1]


def _storage(server_env):
    from api.storage.local import LocalStorage

    return LocalStorage(server_env.worker_settings().storage.removeprefix("local:"))


def _report_files(server_env):
    """Every stored file under a `reports` folder. Read in Windows' long-path form: a report's
    path runs past 260 characters, which a plain walk would skip."""
    import os

    from api.storage.local import long_form

    root = server_env.worker_settings().storage.removeprefix("local:")
    top = long_form(os.path.abspath(root)) if os.name == "nt" else root
    return [
        os.path.join(folder, name)
        for folder, _, names in os.walk(top)
        for name in names
        if "reports" in folder.split(os.sep)
    ]


def test_v7_a_report_is_made_listed_downloaded_and_marked_out_of_date(person, server_env):
    a = person("report-a")
    project = ruled_project(a)
    first = start(a, project)
    assert [r["state"] for r in listed(a, project)] == ["running"]
    run(server_env.worker_settings())
    [done] = listed(a, project)
    assert done["id"] == first["id"] and done["state"] == "done", done
    pdf = a("GET", f"/projects/{project}/reports/{first['id']}/pdf")
    assert pdf.status_code == 200 and pdf.headers["content-type"] == "application/pdf"
    assert pdf.content.startswith(b"%PDF") and "800.00 m²" in pdf_text(pdf.content)
    xlsx = a("GET", f"/projects/{project}/reports/{first['id']}/xlsx")
    assert xlsx.status_code == 200 and xlsx.content.startswith(b"PK")
    assert built_up_cell(xlsx.content) == 800.0  # 200 m2 x 4 floors
    # The files are in the project's own storage, beside the manifest.
    [row] = server_env.admin(
        "SELECT pdf_path, xlsx_path, manifest_path, sequence FROM app.reports"
        " WHERE report_id = $1::uuid",
        first["id"],
    )
    account = a.ok("GET", "/me")["account"].replace("-", "")
    folder = f"accounts/{account}/projects/{project.replace('-', '')}/reports/{first['id']}/"
    # Each attempt writes its own files, so a stale attempt never mixes with the one recorded
    # (review of D2, finding 2): this one is the first attempt, in folder 1.
    assert [row["pdf_path"], row["xlsx_path"], row["manifest_path"]] == [
        f"{folder}1/{first['id']}.{kind}" for kind in ("pdf", "xlsx", "json")
    ]
    assert done["sequence"] == row["sequence"]
    assert len(_report_files(server_env)) == 3, "the walk sees the report's three files"
    # The model changes: the first report is out of date; a new one has the new figures.
    send(a, project, FIVE_FLOORS)
    assert [r["state"] for r in listed(a, project)] == ["out of date"]
    second = start(a, project)
    run(server_env.worker_settings())
    states = {r["id"]: r for r in listed(a, project)}
    assert states[first["id"]]["state"] == "out of date"
    assert states[second["id"]]["state"] == "done"
    assert states[second["id"]]["sequence"] > states[first["id"]]["sequence"]
    again = a.ok("GET", f"/projects/{project}/reports/{second['id']}/xlsx")
    assert built_up_cell(again) == 1000.0  # 200 m2 x 5 floors
    assert listed(a, project)[0]["id"] == second["id"], "newest first"


def test_v19_a_failed_section_fails_the_job_and_editing_and_other_jobs_go_on(person, server_env):
    # A base floor area ratio that stands on the area class, which nobody entered: section 4,
    # Permissible, cannot be prepared. (With no ratio at all the report names the gap, B0.22 R8.)
    sheet = copy.deepcopy(TEST_A)
    base = next(v for v in sheet["values"] if v["key"] == "far.base")
    base["rows"] = [{"area_class": "built_up", "value": base.pop("value")}]
    a = person("report-fail")
    project = ruled_project(a, sheet)
    report = start(a, project)
    # While the report waits, a command is applied and saved and an export is started.
    applied = send(a, project, FIVE_FLOORS)
    export = a.ok("POST", f"/projects/{project}/export", json={})["job"]["id"]
    run(server_env.worker_settings())
    [failed] = listed(a, project)
    assert failed["id"] == report["id"] and failed["state"] == "failed"
    assert failed["error"]["code"] == "server.reports.section_failed"
    assert failed["error"]["message"].startswith("The report stopped at section 4, Permissible: ")
    assert failed["error"]["message"].endswith("Your model is not affected.")
    assert a.ok("GET", f"/projects/{project}/jobs/{export}")["job"]["state"] == "succeeded"
    history = a.ok("GET", f"/projects/{project}/history?after=0")["entries"]
    assert history[-1]["sequence"] == applied["sequence"]
    # A failed report has no files.
    gone = a("GET", f"/projects/{project}/reports/{report['id']}/pdf")
    assert gone.status_code == 404
    assert gone.json()["error"]["code"] == "server.reports.not_found"


def test_b022_v1_no_report_without_an_edge_that_faces_the_road(person, server_env):
    a = person("report-front")
    project = ruled_project(a)
    side = {"index": 0, "role": "side", "road_width": None}
    send(a, project, {"name": "site.set_edge", "version": 1, "args": side})
    start(a, project)
    run(server_env.worker_settings())
    [failed] = listed(a, project)
    assert failed["state"] == "failed"
    assert failed["error"]["code"] == "server.reports.section_failed"
    assert "Mark the edge that faces the road" in failed["error"]["message"]


def test_a_report_of_another_project_or_none_is_not_found(person, server_env):
    a = person("report-nf")
    project = ruled_project(a)
    other = create_project(a, "Other")
    report = start(a, project)
    run(server_env.worker_settings())
    for p, r in ((other, report["id"]), (project, "0" * 32)):
        answer = a("GET", f"/projects/{p}/reports/{r}/pdf")
        assert answer.status_code == 404
        error = answer.json()["error"]
        assert error["code"] == "server.reports.not_found"
        assert error["message"] == "This report does not exist in this project."
    assert listed(a, other) == []


def _callers(settings, issuer, *subjects):
    from api.web import create_app
    from fastapi.testclient import TestClient  # noqa: TID251 - a server with switches set

    client = TestClient(create_app(settings, key_source=issuer.key_source()))
    return client, [Caller(client, issuer.token(s, email=f"{s}@example.org")) for s in subjects]


def test_v22_reports_switched_off_for_one_account_only_and_editing_goes_on(
    person, server_env, issuer
):
    one = person("report-off-a").ok("GET", "/me")["account"].replace("-", "")
    person("report-off-b")
    settings = replace(server_env.settings(), modules_off_accounts=(f"{one}:web.reports",))
    client, (a, b) = _callers(settings, issuer, "report-off-a", "report-off-b")
    with client:
        pa, pb = ruled_project(a), ruled_project(b)
        for method, path in (("POST", "reports"), ("GET", "reports")):
            off = a(method, f"/projects/{pa}/{path}")
            assert off.status_code == 503, off.text
            assert off.json()["error"]["code"] == "server.reports.switched_off"
            assert off.json()["error"]["message"] == "Reports are switched off for this account."
        assert "web.reports" in a.ok("GET", "/switches")["off"]
        send(a, pa, FIVE_FLOORS)  # editing goes on
        start(b, pb)
        assert [r["state"] for r in listed(b, pb)] == ["running"]


def test_v22_reports_switched_off_for_everyone(person, server_env, issuer):
    person("report-all")
    settings = replace(server_env.settings(), modules_off=("web.reports",))
    client, (a,) = _callers(settings, issuer, "report-all")
    with client:
        project = ruled_project(a)
        off = a("POST", f"/projects/{project}/reports")
        assert off.status_code == 503
        assert off.json()["error"]["code"] == "server.reports.switched_off"


def test_v22_r23_the_health_check_names_the_template_and_builders(
    person, server_env, issuer, tmp_path
):
    a = person("report-health")
    assert a.ok("GET", "/health/reports") == {
        "status": "ok",
        "template": "ok",
        "pdf": "ok",
        "sheet": "ok",
    }
    broken = tmp_path / "template.json"
    broken.write_text("{ not json", encoding="utf-8")
    settings = replace(server_env.settings(), report_template=str(broken))
    client, (b,) = _callers(settings, issuer, "report-health")
    with client:
        answer = b("GET", "/health/reports")
        assert answer.status_code == 503
        assert answer.json() == {
            "status": "degraded",
            "template": "not working",
            "pdf": "ok",
            "sheet": "ok",
        }


def test_a_broken_template_fails_the_job_with_its_code(person, server_env, tmp_path):
    broken = tmp_path / "template.json"
    broken.write_text("{ not json", encoding="utf-8")
    a = person("report-tpl")
    project = ruled_project(a)
    start(a, project)
    run(replace(server_env.worker_settings(), report_template=str(broken)))
    [failed] = listed(a, project)
    assert failed["state"] == "failed"
    assert failed["error"]["code"] == "server.reports.template_invalid"


def _manifest(server_env, report):
    [row] = server_env.admin(
        "SELECT manifest_path FROM app.reports WHERE report_id = $1::uuid", report
    )
    return json.loads(asyncio.run(_storage(server_env).get(row["manifest_path"])))


def test_v8_job_half_the_worker_run_from_the_command_line_makes_the_same_report(person, server_env):
    import os
    import subprocess
    import sys

    a = person("report-cli")
    project = ruled_project(a)
    first = start(a, project)
    run(server_env.worker_settings())
    second = start(a, project)
    s = server_env.worker_settings()
    env = {
        **os.environ,
        "ARCAZAR_DATABASE_URL": s.database_url,
        "ARCAZAR_STORAGE": s.storage,
        "ARCAZAR_ISSUER": s.issuer,
        "ARCAZAR_AUDIENCE": s.audience,
        # The worker signs no one in; the setting is still required at its start.
        "ARCAZAR_JWKS_URL": s.jwks_url or "https://issuer.test.invalid/jwks",
    }
    done = subprocess.run(
        [sys.executable, "-m", "api.jobs.worker", "--once"],
        env=env,
        capture_output=True,
        text=True,
        timeout=300,
        check=False,
    )
    assert done.returncode == 0, done.stderr[-2000:]
    states = {r["id"]: r["state"] for r in listed(a, project)}
    assert states == {first["id"]: "done", second["id"]: "done"}
    one, two = _manifest(server_env, first["id"]), _manifest(server_env, second["id"])
    for key in ("format", "template", "option", "sequence", "state_hash", "figures"):
        assert one[key] == two[key], key


@pytest.mark.speed
def test_v12_a_report_of_twenty_blocks_is_made_in_under_ten_seconds(person, server_env):
    # P11: F2 with 20 blocks, 3 x 3 m each, in a grid of 5 by 4 inside the envelope (which runs
    # x 3 to 27, y 6 to 37): centres x = 6, 10.5, 15, 19.5, 24 and y = 10, 16, 22, 28.
    import time

    a = person("report-speed")
    project = create_project(a, "P11")
    send(a, project, PLOT)
    send(a, project, attach())
    n = 0
    for y in (10.0, 16.0, 22.0, 28.0):
        for x in (6.0, 10.5, 15.0, 19.5, 24.0):
            n += 1
            block = copy.deepcopy(BLOCK)
            block["args"].update(id=f"0193d0000000700080000000000{n:05x}", name=f"B{n}")
            block["args"]["footprint"]["box"].update(centre=[x, y], width=3.0, depth=3.0)
            send(a, project, block)
    start(a, project)
    began = time.perf_counter()
    run(server_env.worker_settings())
    took = time.perf_counter() - began
    [done] = listed(a, project)
    assert done["state"] == "done", done
    print(f"V12: the report of 20 blocks took {took:.2f} s (budget 10 s)")
    assert took < 10.0, took


def test_review_d2_an_attempt_that_fails_after_writing_leaves_no_files(
    person, server_env, tmp_path
):
    # Review of D2, finding 1: a template version longer than the record allows (50) fails the
    # record's check after the files are written; the attempt removes its own files.
    import shutil

    from reports.report_kit import TEMPLATE

    folder = tmp_path / "feasibility-1"
    shutil.copytree(TEMPLATE.parent, folder)
    settings = json.loads(TEMPLATE.read_text(encoding="utf-8"))
    settings["version"] = "9" * 60
    (folder / "template.json").write_text(json.dumps(settings), encoding="utf-8")
    a = person("report-orphan")
    project = ruled_project(a)
    start(a, project)
    run(replace(server_env.worker_settings(), report_template=str(folder / "template.json")))
    [failed] = listed(a, project)
    assert failed["state"] == "failed"
    assert _report_files(server_env) == []


def test_tryout_a_report_with_no_plot_says_so_in_plain_words(person, server_env):
    # Claude's try-out of 2026-12-21: a new project with nothing drawn showed "InvalidArgument:
    # There is no plot to draw. The job failed on attempt 3 of 3." The report stops at its first
    # section that cannot be prepared, section 2, Plot, in plain words, as V19's section 4 does.
    a = person("report-no-plot")
    project = create_project(a, "No plot yet")
    start(a, project)
    run(server_env.worker_settings())
    [failed] = listed(a, project)
    assert failed["state"] == "failed"
    assert failed["error"]["code"] == "server.reports.section_failed"
    assert failed["error"]["message"].startswith("The report stopped at section 2, Plot: ")
    assert "no plot" in failed["error"]["message"]
    assert failed["error"]["message"].endswith("Your model is not affected.")


def test_tryout_a_drawing_that_cannot_be_made_names_its_module_in_plain_words(person, server_env):
    # A plot 400 × 400 m: at 1:2000, the smallest scale, it is 200 × 200 mm, larger than the
    # template's drawing frame, so the plan cannot be drawn though every section is prepared.
    # The drawing module's own code, and the drawing named in plain words.
    big = copy.deepcopy(PLOT)
    big["args"]["outline"] = [
        [0.0, 0.0, 0.0],
        [400.0, 0.0, 0.0],
        [400.0, 400.0, 0.0],
        [0.0, 400.0, 0.0],
    ]
    a = person("report-too-large")
    project = create_project(a, "Large plot")
    for command in (big, attach(), BLOCK):
        send(a, project, command)
    start(a, project)
    run(server_env.worker_settings())
    [failed] = listed(a, project)
    assert failed["state"] == "failed"
    assert failed["error"]["code"] == "core.drawings.too_large"
    assert failed["error"]["message"].startswith("The report stopped at the plot plan: ")
    assert failed["error"]["message"].endswith("Your model is not affected.")


def test_review_i_a_name_the_font_cannot_print_fails_in_plain_words(person, server_env):
    # Review of module I, finding 1: an element named in a script the report's font lacks
    # (Devanagari) made the job fail with no code, from the label measuring before the drawing.
    # It fails with the writer's own code and plain words, naming the letter.
    named = copy.deepcopy(BLOCK)
    named["args"]["name"] = "आवास"
    a = person("report-font-letter")
    project = create_project(a, "Font letters")
    for command in (PLOT, attach(), named):
        send(a, project, command)
    start(a, project)
    run(server_env.worker_settings())
    [failed] = listed(a, project)
    assert failed["state"] == "failed"
    assert failed["error"]["code"] == "core.interop.pdf_glyph"
    assert "आ" in failed["error"]["message"]
    assert failed["error"]["message"].endswith("Your model is not affected.")
