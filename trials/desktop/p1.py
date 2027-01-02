"""P1 of B1.22: does the made folder run by itself, from wherever it stands?

    <program folder>/python/python.exe -I p1.py <program folder> <data folder> <evidence file>

Starts the real entry point twice, makes a project and its report, and lists every file the programs have loaded
that is neither in the folder nor a part of Windows.
"""

import hashlib
import hmac
import json
import os
import secrets
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

program, data, evidence = (Path(a) for a in sys.argv[1:4])
HERE = Path(__file__).resolve().parent
SECRET = secrets.token_bytes(32)


def call(at: tuple[str, str], method: str, path: str, body: object = None) -> bytes:
    request = urllib.request.Request(
        f"{at[0]}/api/v1{path}",
        method=method,
        data=None if body is None else json.dumps(body).encode(),
        headers={"authorization": f"Bearer {at[1]}", "content-type": "application/json"},
    )
    try:
        with urllib.request.urlopen(request, timeout=60) as answer:
            return bytes(answer.read())
    except urllib.error.HTTPError as error:
        sys.exit(f"{method} {path}: {error.code} {error.read().decode()[:400]}")


def start(name: str | None) -> tuple[subprocess.Popen[str], tuple[str, str], float]:
    """Starts it as the window does, and signs in: the program, its address with a token, and the
    seconds it took."""
    began = time.monotonic()
    process = subprocess.Popen(
        [program / "python/python.exe", "-I", "-B", "-X", "utf8"]
        + ["-m", "api.desktop", "--data", data],
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
        encoding="utf-8",
        env={
            **os.environ,
            "ARCAZAR_RESOURCES": str(program / "resources"),
            "ARCAZAR_PG_BIN": str(program / "postgresql/bin"),
        },
    )
    assert process.stdin is not None and process.stdout is not None
    process.stdin.write(SECRET.hex() + "\n")
    process.stdin.flush()
    for line in process.stdout:
        print(line.strip(), flush=True)
        said = json.loads(line)
        if said["state"] == "failed":
            sys.exit(said["message"])
        if said["state"] == "ready":
            break
    else:
        sys.exit("it ended without a word")
    took = time.monotonic() - began
    half = f"{secrets.token_hex(16)}.{int(time.time())}"
    code = f"{half}.{hmac.new(SECRET, half.encode(), hashlib.sha256).hexdigest()}"
    signed = json.loads(
        call((said["address"], ""), "POST", "/desktop/session", {"code": code, "name": name})
    )
    return process, (said["address"], signed["token"]), took


def stop(process: subprocess.Popen[str]) -> float:
    began = time.monotonic()
    assert process.stdin is not None
    process.stdin.close()
    process.wait(60)
    return time.monotonic() - began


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
process, at, first = start("प्रकाश")
project = json.loads(call(at, "POST", "/projects", {"name": "आवास proof"}))["project"]["id"]
model = json.loads((HERE / "model.json").read_text(encoding="utf-8"))
call(at, "POST", f"/projects/{project}/commands", {"command": model["plot"]})
held = json.loads(call(at, "POST", "/rule-sheets", {"sheet": model["sheet"]}))
sheet = {"sheet": held["id"], "version": held["version"]}
call(at, "POST", f"/projects/{project}/rule-sheet", sheet)
for command in model["commands"]:
    call(at, "POST", f"/projects/{project}/commands", {"command": command})
call(at, "POST", f"/projects/{project}/reports", {})
deadline = time.monotonic() + 40
while True:
    reports = json.loads(call(at, "GET", f"/projects/{project}/reports"))["reports"]
    if reports[0]["state"] in ("done", "failed") or time.monotonic() > deadline:
        break
    time.sleep(0.3)
if reports[0]["state"] != "done":
    sys.exit(f"the report: {reports[0]}")
pdf = call(at, "GET", f"/projects/{project}/reports/{reports[0]['id']}/pdf")
modules = loaded()
ours = [m for m in modules if Path(m).is_relative_to(program)]
foreign = [m for m in modules if m not in ours and not m.lower().startswith("c:\\windows\\")]
first_stop = stop(process)
process, at, second = start(None)
me = json.loads(call(at, "GET", "/me"))["name"]
here = json.loads(call(at, "GET", "/desktop/computer"))
kept = [p["name"] for p in json.loads(call(at, "GET", "/projects"))["projects"]]
second_stop = stop(process)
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
