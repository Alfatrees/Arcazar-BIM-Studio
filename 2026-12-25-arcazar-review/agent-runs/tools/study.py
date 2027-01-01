"""Sets up a study project on this computer's own server and runs the agent team on it.
study.py setup <folder> <name>        (reads <folder>/plot/plot.json when there is one)
study.py run <folder> <request file> <label>"""
import json, sys, time
from pathlib import Path
import httpx
BASE = "http://127.0.0.1:4180"
PERSON = "Villa study"
c = httpx.Client(base_url=BASE, timeout=120)
def token():
    c.headers["Authorization"] = "Bearer " + c.post("/dev/sign-in", json={"person": PERSON}).json()["token"]
def api(m, p, **k):
    r = c.request(m, "/api/v1" + p, **k)
    if r.status_code >= 400: raise SystemExit(f"{m} {p}: {r.status_code} {r.text[:600]}")
    return r.json() if r.content else None
def setup(folder, name):
    plot = json.loads((folder / "plot" / "plot.json").read_text("utf-8"))
    p = api("POST", "/projects", json={"name": name})["project"]["id"]
    cmd = lambda n, a, v=1: api("POST", f"/projects/{p}/commands", json={"command": {"name": n, "version": v, "args": a}})
    first = plot["corners"][0]
    cmd("site.set_location", {"latitude": first["latitude"], "longitude": first["longitude"], "north_angle": 0})
    outline = [[k["x_m"], k["y_m"], 0] for k in plot["corners"]]
    cmd("site.set_plot", {"outline": outline, "edges": [{"role": "side"} for _ in outline]})
    g = api("GET", f"/projects/{p}/governing")
    a = next(a for s in g["states"] for a in s["authorities"] if "Lucknow" in a["name"])
    api("POST", f"/projects/{p}/governing", json={"authority": a["name"], "state": g["states"][0]["name"],
        "use": plot.get("use", "residential-plotted-single-unit"), "unlisted": False, "sequence": g["sequence"], "drop_confirmed": False, "replace_own": False})
    cmd("rules.set_facts", {"facts": plot.get("facts", {"area_class": "non_built_up", "circle_rate": 42000})})
    for i, e in enumerate(plot["study_edges"]): cmd("site.set_edge", {"index": i, **e})
    for n, v, args in plot.get("commands", []): cmd(n, args, v)
    (folder / "project.json").write_text(json.dumps({"id": p, "name": name, "person": PERSON}, indent=1), "utf-8")
    print(p)
def run(folder, request, label):
    p = json.loads((folder / "project.json").read_text("utf-8"))["id"]
    began = time.time()
    r = api("POST", f"/projects/{p}/agent-runs", json={"request": Path(request).read_text("utf-8")})["run"]["id"]
    out = folder / "runs" / label; out.mkdir(parents=True, exist_ok=True)
    while True:
        try: token(); got = api("GET", f"/projects/{p}/agent-runs/{r}")["run"]
        except httpx.HTTPError as e: print(e); time.sleep(3); continue
        if got["state"] not in ("running", "stopping", "queued"): break
        time.sleep(4)
    got["seconds"] = round(time.time() - began)
    (out / "run.json").write_text(json.dumps(got, indent=1, ensure_ascii=False), "utf-8")
    logs = {}
    for a in sorted({t["agent"] for t in got["tasks"]}):
        logs[a] = [x for x in api("GET", f"/projects/{p}/agents/{a}/log?limit=500")["log"] if x["run"] == r][::-1]
    (out / "calls.json").write_text(json.dumps(logs, indent=1, ensure_ascii=False), "utf-8")
    for t in got["tasks"]:
        if t["option"] and t["number"]:
            try: (out / f"picture-{t['number']}.json").write_text(json.dumps(api("GET", f"/projects/{p}/agent-runs/{r}/tasks/{t['number']}/picture")), "utf-8")
            except SystemExit as e: print(e)
    calls = [x for l in logs.values() for x in l]
    print(label, got["state"], got["seconds"], "s", got["usage"], "calls", len(calls), "refused", sum(x["state"] == "refused" for x in calls))
    print("SUMMARY:", got["summary"], got["error"])
    for t in got["tasks"]: print(t["number"], t["agent"], t["state"], t["steps"], "|", t["title"], "|", (t["result"] or {}).get("summary") or (t["result"] or {}).get("explanation"), t["error"] or "")
    for x in calls:
        if x["state"] == "refused": print("  refused", x["tool"], x["error"])
token()
{"setup": lambda: setup(Path(sys.argv[2]), sys.argv[3]), "run": lambda: run(Path(sys.argv[2]), sys.argv[3], sys.argv[4])}[sys.argv[1]]()
