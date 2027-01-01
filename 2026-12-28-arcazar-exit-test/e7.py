"""E7 again: the report of the house with 17 rooms and of the villa; its pages, its figures beside the core's, its words."""
import sys; from real_eval import *
import asyncio, io, re
sys.path.insert(0, str(R/"services/api/src")); from pypdf import PdfReader
ag = Agents(); a = ag.a
for name, p in (("plot1","a27bcc81fc944bcca9c5941d5c6f9ba7"),("villa","a6093b3c12194449b2e106b051acce0a")):
    ag.project = p; rid = a.ok("POST", f"/projects/{p}/reports")["report"]["id"]
    while (r := {x["id"]: x for x in a.ok("GET", f"/projects/{p}/reports")["reports"]}[rid])["state"] not in ("done","failed"): time.sleep(1)
    print("##", name, r["state"], {k: v for k, v in r.items() if k != "id"} if r["state"] == "failed" else "")
    for kind in ("pdf","xlsx"):
        g = client.get(f"/api/v1/projects/{p}/reports/{rid}/{kind}", headers={"Authorization": f"Bearer {token}"}); print(kind, g.status_code, len(g.content)); (F/f"e7-{name}.{kind}").write_bytes(g.content)
    pdf = PdfReader(F/f"e7-{name}.pdf"); text = "\n".join(x.extract_text() for x in pdf.pages); (F/f"e7-{name}.txt").write_text(text, "utf-8")
    print("pages", len(pdf.pages), "| compliant:", re.findall(r".{0,30}complian.{0,20}", text, re.I), "| pass:", re.findall(r".{0,20}\bpass(?:ed|es)?\b.{0,20}", text, re.I), "| unverified:", len(re.findall("unverified", text, re.I)))
    core = asyncio.run(ev._core_facts(ag, ag.current())); print("core:", core)
