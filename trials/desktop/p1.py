"""P1 of B1.22: does the made folder run by itself, from wherever it stands?

    <program folder>/python/python.exe -I p1.py <program folder> <data folder> <evidence file>

Starts the real entry point twice, makes a project and its report, and lists every file the programs have loaded
that is neither in the folder nor a part of Windows.
"""

import json
import subprocess
import sys
import time
from pathlib import Path

# Python runs apart from the folder it is started in, so this file's own is named.
sys.path.insert(0, str(Path(__file__).resolve().parent))
from server import Server  # noqa: E402

program, data, evidence = (Path(a) for a in sys.argv[1:4])
HERE = Path(__file__).resolve().parent


def loaded() -> list[str]:
    """Every file loaded by a program that stands in our folder."""
    told = subprocess.run(
        [
            "powershell",
            "-NoProfile",
            "-Command",
            "[Console]::OutputEncoding=[Text.Encoding]::UTF8;"
            "Get-Process python,postgres -ErrorAction SilentlyContinue |"
            " ForEach-Object { $_.Modules.FileName } | Sort-Object -Unique",
        ],
        capture_output=True,
        encoding="utf-8",
        check=True,
    ).stdout
    return [line.strip() for line in told.splitlines() if line.strip()]


files_before = {p: p.stat().st_mtime_ns for p in program.rglob("*") if p.is_file()}
server = Server(program, data, "प्रकाश")
first = server.took
project = server("POST", "/projects", {"name": "आवास proof"})["project"]["id"]
model = json.loads((HERE / "model.json").read_text(encoding="utf-8"))
server("POST", f"/projects/{project}/commands", {"command": model["plot"]})
held = server("POST", "/rule-sheets", {"sheet": model["sheet"]})
sheet = {"sheet": held["id"], "version": held["version"]}
server("POST", f"/projects/{project}/rule-sheet", sheet)
for command in model["commands"]:
    server("POST", f"/projects/{project}/commands", {"command": command})
server("POST", f"/projects/{project}/reports", {})
deadline = time.monotonic() + 40
while True:
    reports = server("GET", f"/projects/{project}/reports")["reports"]
    if reports[0]["state"] in ("done", "failed") or time.monotonic() > deadline:
        break
    time.sleep(0.3)
if reports[0]["state"] != "done":
    sys.exit(f"the report: {reports[0]}")
pdf = server.read("GET", f"/projects/{project}/reports/{reports[0]['id']}/pdf")
modules = loaded()
ours = [m for m in modules if Path(m).is_relative_to(program)]
# Windows itself, and its guard against harmful programs, which looks into every program.
WINDOWS = ("c:\\windows\\", "c:\\programdata\\microsoft\\windows defender\\")
foreign = [m for m in modules if m not in ours and not m.lower().startswith(WINDOWS)]
first_stop = server.close()
server = Server(program, data, None)
second = server.took
me = server("GET", "/me")["name"]
here = server("GET", "/desktop/computer")
kept = [p["name"] for p in server("GET", "/projects")["projects"]]
second_stop = server.close()
changed = [
    str(p)
    for p in program.rglob("*")
    if p.is_file() and files_before.get(p) != p.stat().st_mtime_ns
]
result = {
    "program": str(program),
    "data": str(data),
    "report": reports[0]["state"],
    "pdf_bytes": len(pdf),
    "first_start_s": round(first, 1),
    "second_start_s": round(second, 1),
    "stops_s": [round(first_stop, 1), round(second_stop, 1)],
    "kept": kept,
    "person": me,
    "version": here["version"],
    "loaded_from_our_folder": len(ours),
    "loaded_from_elsewhere": foreign,
    "changed_in_program_folder": changed,
}
evidence.write_text(json.dumps(result, indent=1, ensure_ascii=False), encoding="utf-8")
print(json.dumps(result, indent=1))
ok = (
    pdf.startswith(b"%PDF")
    and ours
    and not foreign
    and not changed
    and kept == ["आवास proof"]
    and me == "प्रकाश"
)
sys.exit(0 if ok else 1)
