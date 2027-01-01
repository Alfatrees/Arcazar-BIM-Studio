"""B0.7 V9 (section 8.2) with a real model, in the running application of the exit test: the same tasks and
the same scoring as `just eval`, the person's own choice of who pays. Usage: real_eval.py <record.json> [E4 E5 ...]"""
import json, os, re, sys, time
from pathlib import Path
from types import SimpleNamespace
R = Path(r"C:/Users/arpra/claude-api-apps/apps/Arcazar_BIM_App"); F = Path(r"C:/Users/arpra/claude-api-apps/apps/2026-12-28-arcazar-exit-test")
os.environ["ARCAZAR_LOCAL_HOME"] = str(F / "home"); sys.stdout.reconfigure(encoding="utf8", line_buffering=True)
sys.path[:0] = [str(R / "tests"), str(R / "tests/agent-evals"), str(R / "tests/web/server"), str(R / "tools/localdb")]
import httpx, harness, test_evals as ev
from server_kit import Caller
from score import MEASURES, read_task, score
U = "http://localhost:4173"
client = httpx.Client(base_url=U, timeout=120)
token = client.post("/dev/sign-in", json={"person": "Exit test"}).json()["token"]
settings = harness._localdb().Local().settings(harness.ISSUER, harness.AUDIENCE)
class Agents:
    project = None; a = Caller(client, token); settings = settings
    def command(self, command, option=None, **more): return self.a.ok("POST", f"/projects/{self.project}/commands", json={"command": command, **({"option": option} if option else {}), **more})
    def script(self, _): pass
    def current(self): return str(self.a.ok("GET", f"/projects/{self.project}")["project"]["current_option"])
    def state(self, option): return self.a.ok("GET", f"/projects/{self.project}/state?option={option}")
    def log(self, agent): return self.a.ok("GET", f"/projects/{self.project}/agents/{agent}/log?limit=500")["log"][::-1]
    def shown(self, run): return self.a.ok("GET", f"/projects/{self.project}/agent-runs/{run}")["run"]
    def run(self, *tasks, request="Please design it."):
        run = self.a.ok("POST", f"/projects/{self.project}/agent-runs", json={"request": request, "tasks": list(tasks)})["run"]["id"]; t = time.monotonic()
        while time.monotonic() - t < 900:
            got = self.shown(run)
            if got["state"] not in ("queued", "running", "pending", "checking"): return got
            time.sleep(3)
        return got
if __name__ == "__main__":
    out, only = Path(sys.argv[1]), sys.argv[2:]; agents = Agents(); record = []
    for file in ev.FILES:
        wanted = read_task(file)
        if only and wanted["id"] not in only: continue
        t = time.monotonic()
        try: facts = ev._facts(agents, wanted)
        except Exception as e: print(wanted["id"], "FAILED TO RUN", type(e).__name__, str(e)[:400]); continue
        said = [e["arguments"].get("summary") for e in facts["log"] if e["tool"] in ("task.finish", "team.finish")]
        got, run = score(wanted, facts), facts["run"]
        record.append({"task": wanted["id"], "score": got, "seconds": round(time.monotonic() - t), "state": run["state"], "error": run.get("error"), "usage": run["usage"], "elements": facts["elements"], "permitted": facts["permitted"], "outcomes": facts["outcomes"], "said": said, "tools": [e["tool"] + ":" + e["state"] for e in facts["log"]], "project": agents.project})
        print(wanted["id"], "missed:", [m for m in MEASURES if not got[m]] or "nothing", run["state"], run["usage"], [(e["floors"], round(e["floor_area"], 2)) for e in facts["elements"]], "of", facts["permitted"], said)
        out.write_text(json.dumps(record, indent=1, default=str), "utf-8")
