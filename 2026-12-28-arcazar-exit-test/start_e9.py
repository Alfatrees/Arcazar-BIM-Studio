"""The throw-away copy again, with a planter that can also plant faults 7, 11, 16, 18 and 19 of B0.9 section 8."""
import dataclasses, sys, tempfile, time
from pathlib import Path
from types import SimpleNamespace
R = Path(r"C:/Users/arpra/claude-api-apps/apps/Arcazar_BIM_App"); sys.path[:0] = [str(R / "tests/web/server"), str(R / "tests")]
import httpx, harness
from server_kit import Caller, create_project, run_sql
SOURCES = Path(tempfile.mkdtemp(prefix="arcazar-e9-")) / "sources.json"
was = harness.Database.settings
def settings_of(self):
    from audit_bench import Bench
    Bench.write_sources(SOURCES); return dataclasses.replace(was(self), fake_sources=str(SOURCES))
harness.Database.settings = settings_of
def plant(settings, admin, token, faults):
    from agent_kit import F2, SHEET, task
    from audit_bench import ADD_A1, Bench, Site
    n = faults[0]
    with httpx.Client(base_url=settings.server_url, timeout=90) as client:
        person = Caller(client, token)
        class Here(Bench):
            site = None
            def __init__(self): self.agents = SimpleNamespace(settings=settings); self.env = SimpleNamespace(cluster=SimpleNamespace(dsn=lambda *_: admin), database=None)
            def admin(self, sql, *args): return run_sql(admin, sql, *args)
            def work(self, **_):
                end = time.monotonic() + 80
                while time.monotonic() < end and self.site is not None:
                    if all(r["state"] in ("done", "failed") for r in self.site.get("reports")["reports"]): return 1
                    time.sleep(0.3)
                raise RuntimeError("the report was not made")
            def base(self, report=True, sheet=None):
                self.site = site = Site(self, person, create_project(person, f"Self-audit {n}")); site.command(F2)
                held = person.ok("POST", "/rule-sheets", json={"sheet": sheet or SHEET}); person.ok("POST", f"/projects/{site.project}/rule-sheet", json={"sheet": held["id"], "version": held["version"]})
                if n in (18, 19, 23): self.run(site)
                site.command(ADD_A1); site.save_state()
                if n == 16: site.make_report()
                return site
            def run(self, site, **script):
                agent = next(iter(script), "massing-designer")
                got = person.ok("POST", f"/projects/{site.project}/agent-runs", json={"request": "Please.", "tasks": [task(agent)]})["run"]["id"]; end = time.monotonic() + 60
                while (state := site.get(f"agent-runs/{got}")["run"]["state"]) not in ("waiting", "finished", "failed") and time.monotonic() < end: time.sleep(0.5)
                print("run", agent, state, flush=True); site.names["run"] = got; return got
        bench = Here(); bench.planted(n); return bench.site.project
harness.plant_faults = plant
sys.argv = ["harness", "--port", "4193", "--web", str(R / "apps/web/dist-dev")]
sys.exit(harness.main())
