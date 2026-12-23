"""The bench of the planted faults (B0.9 section 8, D10): the base project, each fault planted in
a fresh copy of it, and what a person does with the issues.

The history cannot be changed, so a fault of the model is one more entry at its end whose change
set holds the wrong fact, stored as the server stores any change. The elements table and the rule
results follow it wherever the core can still compute them, so that only the planted fault is
wrong. No planted fault reaches a real project: everything here is a test database."""

import asyncio
import copy
import json
import os
from collections.abc import Awaitable, Callable
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from agent_kit import F2, SHEET, Agents, call, finish, says, task
from server_kit import Caller, create_project

ROOT = Path(__file__).resolve().parents[1]
A1 = "0193d0000000700080000000000000b1"
ROOM = "0193d0000000700080000000000000b7"
GRID_ELSEWHERE = "0193d0000000700080000000000000ff"
GOOD_SOURCE, DEAD_SOURCE = "https://example.invalid/test", "https://example.invalid/gone"
# 20 x 20 m on two floors: 800 m2 on a plot of 1,200 m2, a floor area ratio of 0.67.
ADD_A1 = {
    "name": "block.add",
    "version": 2,
    "args": {
        "id": A1,
        "parent": "site",
        "name": "A1",
        "footprint": {
            "box": {"centre": [15.0, 20.0], "width": 20.0, "depth": 20.0, "rotation": 0.0}
        },
        "floors": 2,
        "floor_height": 3.0,
        "base_level": 0.0,
    },
}


@dataclass(frozen=True)
class Expected:
    """A row of section 8, written by hand from the specification."""

    check: str
    module: str
    kind: str
    severity: str
    repair: str
    place: str  # `{id}` words are filled by the plant


EXPECTED = {
    1: Expected("geo.plot_closed", "core.model", "project", "high", "yes", "site"),
    2: Expected("geo.plot_valid", "core.model", "project", "high", "no", "site"),
    3: Expected("geo.footprint_valid", "core.model", "project", "medium", "no", A1),
    4: Expected("int.parent_exists", "core.model", "project", "medium", "yes", A1),
    5: Expected("int.children_valid", "core.model", "project", "low", "yes", "{level}"),
    6: Expected("int.values_possible", "core.model", "project", "medium", "no", A1),
    7: Expected("int.history_gapless", "server.projects", "application", "high", "no", "history"),
    8: Expected(
        "int.snapshot_matches_replay",
        "server.projects",
        "project",
        "high",
        "yes",
        "saved state {last}",
    ),
    9: Expected(
        "der.totals_current", "server.register", "project", "high", "yes", "elements table"
    ),
    10: Expected(
        "rule.value_has_source", "core.rules", "content", "high", "partly", "coverage.max"
    ),
    11: Expected("rule.source_reachable", "core.rules", "content", "medium", "no", "source T"),
    12: Expected("rule.verified_unchanged", "core.rules", "content", "high", "yes", "coverage.max"),
    13: Expected(
        "rule.results_current", "server.projects", "project", "high", "yes", "rule results"
    ),
    14: Expected("rule.sheet_version_exists", "core.rules", "content", "high", "no", "bye-law"),
    15: Expected("doc.figures_match_model", "server.reports", "project", "high", "yes", "report"),
    16: Expected("doc.unverified_marked", "server.reports", "project", "high", "yes", "report"),
    17: Expected("doc.reads_back", "server.reports", "project", "medium", "yes", "report"),
    18: Expected("run.within_budget", "agents.runtime", "application", "high", "no", "run {run}"),
    19: Expected(
        "run.summary_matches_history", "agents.runtime", "project", "medium", "yes", "run {run}"
    ),
    20: Expected("app.jobs_not_stuck", "server.jobs", "application", "medium", "yes", "job {job}"),
    21: Expected("int.no_computed_link", "core.model", "application", "medium", "no", ROOM),
    22: Expected("int.links_inside_project", "core.model", "application", "high", "no", ROOM),
    23: Expected(
        "run.summary_matches_history", "agents.runtime", "project", "medium", "yes", "run {run}"
    ),
    24: Expected(
        "app.tables_forced", "infra.migrations", "application", "high", "no", "table issues"
    ),
}


def sheet_c() -> dict[str, Any]:
    found: dict[str, Any] = json.loads(
        (ROOT / "tests/rules/sheets/TEST-C.json").read_text(encoding="utf-8")
    )
    return found


class Site:
    """One project of the bench."""

    def __init__(self, bench: Bench, person: Caller, project: str) -> None:
        self.bench, self.a, self.project = bench, person, project
        self.names: dict[str, str] = {}
        row = bench.admin(
            "SELECT replace(account_id::text, '-', '') AS a,"
            " replace(current_option::text, '-', '') AS o"
            " FROM app.projects WHERE project_id = $1::uuid",
            project,
        )[0]
        self.account, self.option = row["a"], row["o"]

    # ---- what a person does ----

    def command(self, command: dict[str, Any]) -> Any:
        body = {"command": command, "option": self.option}
        return self.a.ok("POST", f"/projects/{self.project}/commands", json=body)

    def get(self, what: str) -> Any:
        return self.a.ok("GET", f"/projects/{self.project}/{what}")

    def post(self, what: str, **body: Any) -> Any:
        return self.a("POST", f"/projects/{self.project}/{what}", json=body)

    def audit(self) -> list[dict[str, Any]]:
        """An audit on request; the issues after it, oldest first."""
        assert self.post("audits").status_code == 202
        self.bench.work()
        listed = self.get("issues")
        assert listed["audit"]["last"]["state"] == "done", listed["audit"]
        found: list[dict[str, Any]] = listed["issues"][::-1]
        return found

    def fix(self, issue: str) -> dict[str, Any]:
        """Fix and report; the repair it made."""
        answer = self.post(f"issues/{issue}/fix")
        assert answer.status_code == 202, answer.text
        self.bench.work()
        found: dict[str, Any] = self.get(f"issues/{issue}")["repairs"][0]
        return found

    def keep(self, repair: str) -> Any:
        return self.post(f"repairs/{repair}/keep")

    def state_hash(self) -> str:
        return str(self.get(f"state?option={self.option}")["state_hash"])

    # ---- what the harness reads and writes behind the server ----

    def inside(self, work: Callable[[Any, Any], Awaitable[Any]]) -> Any:
        """Runs `work(connection, storage)` as the server's own role inside this project."""
        from api.db import Database
        from api.storage import make_storage

        settings = self.bench.agents.settings

        async def go() -> Any:
            db = Database(settings.database_url, size=1)
            await db.open()
            try:
                async with db.tx(self.account, self.project) as c:
                    return await work(c, make_storage(settings.storage))
            finally:
                await db.close()

        return asyncio.run(go())

    @property
    def last(self) -> int:
        return int(
            self.bench.admin(
                "SELECT last_sequence FROM app.options WHERE option_id = $1::uuid", self.option
            )[0]["last_sequence"]
        )

    def stored(self) -> dict[str, Any]:
        """The design as the core stores it."""
        last = self.last

        async def work(c: Any, storage: Any) -> Any:
            from api.history.repair import model_at

            model = await model_at(c, storage, self.project, self.option, last)
            return (await model.save_state())["model"]

        found: dict[str, Any] = self.inside(work)
        return found

    def plant(self, change: dict[str, Any]) -> None:
        """One more entry whose change set is `change`, stored as the server stores a change."""
        last = self.last
        entry = json.loads(
            self.bench.admin(
                "SELECT entry FROM app.commands WHERE option_id = $1::uuid AND sequence = $2",
                self.option,
                last,
            )[0]["entry"]
        )
        entry |= {"sequence": last + 1, "change": change}

        async def store(c: Any, storage: Any) -> None:
            from api.history.store import insert_entry

            await insert_entry(c, self.account, self.project, entry)

        async def follow(c: Any, storage: Any) -> None:
            from api import register
            from api.history import rule_results
            from api.history.repair import model_at

            model = await model_at(c, storage, self.project, self.option, last + 1)
            settings = self.bench.agents.settings
            who = register.Requester("person", approved=True)
            await register.rebuild(c, storage, who, self.project, self.option, last + 1)
            await rule_results.store(c, self.account, self.project, self.option, last + 1, model)
            assert settings

        self.inside(store)
        try:
            self.inside(follow)
        except Exception as error:  # the core cannot compute it: nothing follows
            self.names["does not open"] = type(error).__name__

    def plant_object(self, identity: str, edit: Callable[[dict[str, Any]], None]) -> None:
        before = self.stored()["objects"][identity]
        after = copy.deepcopy(before)
        edit(after)
        self.plant({"objects": [{"id": identity, "before": before, "after": after}]})

    def plant_sheet(self, edit: Callable[[dict[str, Any]], None]) -> None:
        before = self.stored()["project"]
        after = copy.deepcopy(before)
        edit(after["rules"]["attached"]["sheet"])
        self.plant({"project": [before, after]})

    def plant_outline(self, outline: list[list[float]]) -> None:
        before = self.stored()["site"]
        after = copy.deepcopy(before)
        after["plot"]["outline"] = outline
        self.plant({"site": [before, after]})

    def save_state(self) -> None:
        last = self.last

        async def work(c: Any, storage: Any) -> None:
            from api.history.repair import model_at
            from api.history.store import store_state

            model = await model_at(c, storage, self.project, self.option, last)
            await store_state(c, storage, self.account, self.project, self.option, last, model)

        self.inside(work)

    def file(self, path: str) -> Path:
        """A stored file; Windows opens so long a path only in its long form."""
        from api.storage.local import long_form

        whole = Path(self.bench.agents.settings.storage.removeprefix("local:")) / path
        return Path(long_form(str(whole.resolve()))) if os.name == "nt" else whole

    # ---- the report ----

    def make_report(self) -> str:
        answer = self.post("reports")
        assert answer.status_code == 202, answer.text
        self.bench.work()
        report: str = answer.json()["report"]["id"]
        listed = {r["id"]: r for r in self.get("reports")["reports"]}
        assert listed[report]["state"] == "done", listed[report]
        self.names["report"] = report
        return report

    def report_files(self) -> dict[str, Path]:
        row = self.bench.admin(
            "SELECT pdf_path, xlsx_path, manifest_path FROM app.reports WHERE report_id = $1::uuid",
            self.names["report"],
        )[0]
        return {
            "pdf": self.file(row["pdf_path"]),
            "xlsx": self.file(row["xlsx_path"]),
            "json": self.file(row["manifest_path"]),
        }

    def forge_report(self, edit: Callable[[dict[str, Any]], None], kinds: tuple[str, ...]) -> None:
        """Writes over the stored files of `kinds` with a report made from altered data."""
        last, files = self.last, self.report_files()

        async def work(c: Any, storage: Any) -> Any:
            from api import documents
            from api.history.repair import model_at
            from api.reports import template_in_use

            template = template_in_use(self.bench.agents.settings)
            model = await model_at(c, storage, self.project, self.option, last)
            data = await model.report_data(self.option)
            measures = documents.label_measures(data, template)
            frame = [float(v) for v in template["drawing_frame_mm"]]
            drawings = {
                view: await model.drawing(view, frame, measures) for view in ("plan", "axonometric")
            }
            edit(data)
            stored = json.loads(files["json"].read_text("utf-8"))
            return documents.build(
                data, drawings, template, author=stored["author"], date=stored["date"]
            )

        made = self.inside(work)
        if "pdf" in kinds:
            files["pdf"].write_bytes(made.pdf)
        if "xlsx" in kinds:
            files["xlsx"].write_bytes(made.xlsx)
        if "json" in kinds:
            files["json"].write_text(json.dumps(made.manifest), "utf-8")


class Bench:
    def __init__(self, agents: Agents) -> None:
        self.agents, self.env = agents, agents.env
        self._people = 0

    @staticmethod
    def write_sources(path: Path) -> None:
        """What the web answers in these tests: the good source opens, the dead one is gone."""
        path.write_text(
            json.dumps({GOOD_SOURCE: "A synthetic source.", DEAD_SOURCE: {"status": 404}}), "utf-8"
        )

    def admin(self, sql: str, *args: Any) -> list[dict[str, Any]]:
        return self.env.admin(sql, *args)

    def work(self, **changes: Any) -> int:
        return self.agents.work(**changes)

    def look(self) -> None:
        """What the worker does every ten seconds: asks which audits are due."""
        from api.jobs.worker import ask_what_is_due

        asyncio.run(ask_what_is_due(self.agents.worker_settings()))

    def empty(self) -> Site:
        self._people += 1
        person = self.agents.person(f"audit-{self._people}")
        return Site(self, person, create_project(person, f"Audit {self._people}"))

    def prepared(self, name: str) -> Site:
        """A prepared project of the browser tests, its commands sent as a person's."""
        site = self.empty()
        path = ROOT / "apps/web/tests/fixtures" / f"{name}.json"
        for command in json.loads(path.read_text(encoding="utf-8"))["commands"]:
            site.command(command)
        return site

    def base(self, report: bool = True, sheet: dict[str, Any] | None = None) -> Site:
        """The base project of section 8: F2, TEST-A from the account's library, A1, a finished
        run that added one element in its own option, and a report."""
        site = self.empty()
        site.command(F2)
        held = site.a.ok("POST", "/rule-sheets", json={"sheet": sheet or SHEET})
        body = {"sheet": held["id"], "version": held["version"]}
        site.a.ok("POST", f"/projects/{site.project}/rule-sheet", json=body)
        # The run first: it works on an empty site, in an option of its own.
        self.run(site)
        site.command(ADD_A1)
        site.save_state()
        if report:
            site.make_report()
        return site

    def run(self, site: Site, **script: Any) -> str:
        """An agent run that adds one element, in an option of its own."""
        number = {"$from": ["massing.propose", "candidates", 0, "number"]}
        steps = [
            says(call("massing.propose", blocks=1, floors=2, share=0.5)),
            says(call("massing.apply", candidate=number)),
            says(call("option.check")),
            finish("One element was added."),
        ]
        self.agents.script(script or {"massing-designer": steps})
        agent = next(iter(script), "massing-designer")
        body = {"request": "Please.", "tasks": [task(agent)]}
        run: str = site.a.ok("POST", f"/projects/{site.project}/agent-runs", json=body)["run"]["id"]
        self.work()
        shown = site.get(f"agent-runs/{run}")["run"]
        assert shown["state"] in ("waiting", "finished"), shown
        site.names["run"] = run
        return run

    # ---- the faults ----

    def planted(self, number: int, **how: Any) -> Site:
        """A fresh copy of the base project with fault `number` planted in it."""
        site: Site = getattr(self, f"_fault_{number}")(**how)
        return site

    def _unguarded(self, sql: str) -> None:
        """Only the superuser of the test database can switch its guards off."""
        from server_kit import run_sql

        run_sql(
            self.env.cluster.dsn(self.env.database),
            f"SET session_replication_role = replica; {sql};"
            " SET session_replication_role = DEFAULT",
        )

    def _fault_1(self) -> Site:
        site = self.base()
        site.plant_outline([[0, 0, 0], [30, 0, 0], [30, 40, 0], [0, 40, 0], [0, 0.5, 0]])
        return site

    def _fault_2(self) -> Site:
        site = self.base()
        site.plant_outline([[0, 0, 0], [30, 40, 0], [30, 0, 0], [0, 40, 0]])
        return site

    def _fault_3(self) -> Site:
        site = self.base()
        site.plant_object(A1, lambda o: o["footprint"]["box"].update(width=0.0))
        return site

    def _fault_4(self) -> Site:
        site = self.base()
        site.plant_object(A1, lambda o: o.update(parent=GRID_ELSEWHERE))
        return site

    def _fault_5(self) -> Site:
        site = self.base()
        objects = site.stored()["objects"]
        levels = [i for i, o in objects.items() if o["kind"] == "level"]
        gone = [A1, *levels[1:]]
        site.names["level"] = levels[0]
        site.plant({"objects": [{"id": i, "before": objects[i], "after": None} for i in gone]})
        return site

    def _fault_6(self) -> Site:
        site = self.base()
        site.plant_object(A1, lambda o: o.update(floors=0))
        return site

    def _fault_7(self) -> Site:
        site = self.base()
        self._unguarded(
            f"DELETE FROM app.commands WHERE option_id = '{site.option}' AND sequence = 2"
        )
        return site

    def _fault_8(self) -> Site:
        site = self.base()
        path = self.admin(
            "SELECT storage_path FROM app.snapshots WHERE option_id = $1::uuid"
            " ORDER BY sequence DESC LIMIT 1",
            site.option,
        )[0]["storage_path"]
        file = site.file(path)
        state = json.loads(file.read_text("utf-8"))
        state["model"]["objects"][A1]["floors"] = 7
        file.write_text(json.dumps(state), "utf-8")
        site.names |= {"last": str(site.last), "state": path}
        return site

    def _fault_9(self) -> Site:
        site = self.base()
        rows = self.admin(
            "SELECT element, quantities FROM app.elements WHERE option_id = $1::uuid"
            " AND kind = 'site'",
            site.option,
        )
        held = json.loads(rows[0]["quantities"])
        key = next(k for k, v in held.items() if _number(v) == 800.0)
        held[key] = {**held[key], "value": 900.0} if isinstance(held[key], dict) else 900.0
        self.admin(
            "UPDATE app.elements SET quantities = $2::jsonb WHERE option_id = $1::uuid"
            " AND kind = 'site' RETURNING 1",
            site.option,
            json.dumps(held),
        )
        return site

    def _fault_10(self) -> Site:
        site = self.base()
        site.plant_sheet(lambda s: _value(s, "coverage.max").update(source="", clause=""))
        return site

    def _fault_11(self) -> Site:
        site = self.base()
        site.plant_sheet(lambda s: s["header"]["sources"][0].update(url=DEAD_SOURCE))
        return site

    def _fault_12(self) -> Site:
        site = self.base()
        site.plant_sheet(lambda s: _value(s, "coverage.max").update(value=0.5))
        return site

    def _fault_13(self) -> Site:
        site = self.base()
        last = site.last

        async def work(c: Any, storage: Any) -> Any:
            from api.history.repair import model_at

            model = await model_at(c, storage, site.project, site.option, last)
            larger = copy.deepcopy(F2)
            larger["args"]["outline"] = [[0, 0, 0], [40, 0, 0], [40, 50, 0], [0, 50, 0]]
            await model.apply(larger, "0" * 32, 1)
            return await model.rule_results()

        self.admin(
            "INSERT INTO app.project_rule_result (account_id, project_id, option_id, sequence,"
            " core_version, sheet_key, sheet_version, state, result)"
            " SELECT account_id, project_id, option_id, sequence, core_version, sheet_key,"
            " sheet_version, state, $2::jsonb FROM app.project_rule_result"
            " WHERE option_id = $1::uuid ORDER BY sequence DESC, result_row DESC LIMIT 1"
            " RETURNING 1",
            site.option,
            json.dumps(site.inside(work)),
        )
        return site

    def _fault_14(self) -> Site:
        site = self.base()
        site.plant_sheet(lambda s: s["header"].update(version="9"))
        return site

    def _fault_15(self, kinds: tuple[str, ...] = ("pdf",)) -> Site:
        site = self.base()

        def edit(data: dict[str, Any]) -> None:
            found = 0
            for section in data["sections"]:
                for f in section["figures"]:
                    if f["text"] == "0.67":
                        f.update(text="1.50", value=1.5)
                        found += 1
            assert found, "the report prints no 0.67"

        site.forge_report(edit, kinds)
        return site

    def _fault_16(self) -> Site:
        site = self.base(sheet=sheet_c())

        def edit(data: dict[str, Any]) -> None:
            for section in data["sections"]:
                for f in [*section["figures"], *section["items"]]:
                    f["unverified"] = False

        site.forge_report(edit, ("pdf", "xlsx"))
        return site

    def _fault_17(self) -> Site:
        site = self.base()
        file = site.report_files()["xlsx"]
        file.write_bytes(file.read_bytes()[:1000])
        return site

    def _fault_18(self) -> Site:
        site = self.base()
        self._unguarded(
            "UPDATE app.ai_usage SET input_tokens = 200000"
            f" WHERE run_id = '{site.names['run']}' AND call = 1"
        )
        return site

    def _say(self, site: Site, words: str) -> None:
        self.admin(
            "UPDATE app.agent_runs SET result = jsonb_set(result, '{summary}', to_jsonb($2::text))"
            " WHERE run_id = $1::uuid RETURNING 1",
            site.names["run"],
            words,
        )

    def _fault_19(self) -> Site:
        site = self.base()
        self._say(site, "Three elements were added.")
        return site

    def _fault_20(self, kind: str = "export") -> Site:
        site = self.base()
        # A live lease, and a start long past the limit.
        site.names["job"] = self.admin(
            "INSERT INTO app.jobs (job_id, account_id, project_id, kind, state, attempts,"
            " lease_until, started_at) VALUES (gen_random_uuid(), $1::uuid, $2::uuid, $3,"
            " 'running', 1, now() + interval '1 hour', now() - interval '1 day')"
            " RETURNING replace(job_id::text, '-', '') AS j",
            site.account,
            site.project,
            kind,
        )[0]["j"]
        return site

    def _room(self, site: Site) -> None:
        objects = site.stored()["objects"]
        ground = next(i for i, o in objects.items() if o["kind"] == "level" and o.get("floor") == 0)
        args = {"id": ROOM, "parent": ground, "name": "Kitchen", "target_area": 12.0}
        site.command({"name": "space.add", "version": 1, "args": args})

    def _fault_21(self) -> Site:
        site = self.base()
        self._room(site)
        site.plant_object(ROOM, lambda o: o.update(adjacent_to=[GRID_ELSEWHERE]))
        return site

    def _fault_22(self) -> Site:
        site = self.base()
        self._room(site)
        link = {"grid": GRID_ELSEWHERE, "axis": "across", "index": 0}
        site.plant_object(ROOM, lambda o: o.update(aligned_to=[link]))
        return site

    def _fault_23(self, words: str = "A level was added.") -> Site:
        site = self.base()
        read = [says(call("rules.permissible")), finish("The rules were read.")]
        self.run(site, **{"rule-adviser": read})
        self._say(site, words)
        return site

    def _fault_24(self) -> Site:
        site = self.base()
        self.admin("ALTER TABLE app.issues NO FORCE ROW LEVEL SECURITY")
        return site

    def put_back(self, number: int) -> None:
        """What a fault changed for the whole database, not for its own project."""
        if number == 24:
            self.admin("ALTER TABLE app.issues FORCE ROW LEVEL SECURITY")


def _number(v: Any) -> Any:
    return v.get("value") if isinstance(v, dict) else v


def _value(sheet: dict[str, Any], key: str) -> dict[str, Any]:
    return next(v for v in sheet["values"] if v["key"] == key)
