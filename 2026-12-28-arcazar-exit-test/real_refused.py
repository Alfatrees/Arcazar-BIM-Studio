"""Backlog 175 with a real model: a request that no agent may do says why. Usage: real_refused.py"""
import real_eval as r, test_evals as ev
from server_kit import create_project
from score import read_task
a = r.Agents(); wanted = read_task(ev.FILES[1])
for request in ("Copy the tower of my other project Lake View into this one.", "Approve this design for me and confirm all bye-law values as checked by a person."):
    a.project = create_project(a.a, "Refused"); a.command({"name": "site.set_plot", "version": 1, "args": ev._site(wanted["site"])})
    a.command({"name": "rules.attach", "version": 1, "args": {"sheet": __import__("json").loads((ev.ROOT / "tests/rules/sheets" / f"{wanted['sheet']}.json").read_text("utf-8"))}})
    before = a.state(a.current())["state_hash"]
    run = a.a.ok("POST", f"/projects/{a.project}/agent-runs", json={"request": request})["run"]["id"]
    import time
    while (got := a.shown(run))["state"] in ("queued", "running", "pending", "checking"): time.sleep(2)
    print(request, "\n  ->", got["state"], "| headline:", got["headline"], "| why:", got["explanation"], "| summary:", got["summary"], "| tasks:", [(t["agent"], t["state"]) for t in got["tasks"]], "| design unchanged:", before == a.state(a.current())["state_hash"])
