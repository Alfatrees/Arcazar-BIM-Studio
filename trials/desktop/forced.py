"""P4 of B1.22 (V9): nothing that was called saved is lost when every program is ended by force.

    python forced.py <program folder> <data folder> <evidence file> [--rounds 100] [--disk X:]

In each round changes are sent in a stream, and at a random moment all our programs end at once,
as when the window's job is closed or the power goes. After the next start every change that was
answered must be there, with the state it was answered with, and the state that the server replays
must be the one it kept. With `--disk` the data folder stands on that virtual disk, which is taken
away while the changes are written (the power cut of the specification).
"""

import argparse
import hashlib
import hmac
import json
import os
import random
import secrets
import signal
import subprocess
import sys
import threading
import time
import urllib.request
from pathlib import Path
from typing import Any

parser = argparse.ArgumentParser()
parser.add_argument("program", type=Path)
parser.add_argument("data", type=Path)
parser.add_argument("evidence", type=Path)
parser.add_argument("--rounds", type=int, default=100)
parser.add_argument("--disk", type=Path, help="the file of a virtual disk that holds the data")
options = parser.parse_args()
WINDOWS = sys.platform == "win32"
SECRET = secrets.token_bytes(32)


class Job:
    """All programs started in it end at once: the means of the window itself."""

    def __init__(self) -> None:
        if WINDOWS:
            import ctypes

            self.kernel = ctypes.WinDLL("kernel32", use_last_error=True)
            self.kernel.CreateJobObjectW.restype = ctypes.c_void_p
            self.handle = ctypes.c_void_p(self.kernel.CreateJobObjectW(None, None))

    def hold(self, process: subprocess.Popen[str]) -> None:
        self.process = process
        if WINDOWS:
            import ctypes

            handle = ctypes.c_void_p(int(process._handle))  # type: ignore[attr-defined]
            assert self.kernel.AssignProcessToJobObject(self.handle, handle)

    def end(self) -> None:
        if WINDOWS:
            assert self.kernel.TerminateJobObject(self.handle, 1)
        else:
            self.process.kill()
            # The first line of this file is the database's first program; the others follow it.
            lock = options.data / "pgdata/postmaster.pid"
            if lock.exists():
                first = int(lock.read_text().split()[0])
                told = subprocess.run(["pgrep", "-P", str(first)], capture_output=True, text=True)
                for program in [first, *map(int, told.stdout.split())]:
                    os.kill(program, signal.SIGKILL)
                    os.waitpid(program, 0)
        self.process.wait(30)


class Server:
    def __init__(self) -> None:
        began = time.monotonic()
        python = options.program / "python/python.exe"
        self.job = Job()
        self.process = subprocess.Popen(
            [python, "-I", "-B", "-X", "utf8", "-m", "api.desktop", "--data", options.data],
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            encoding="utf-8",
            env={
                **os.environ,
                "ARCAZAR_RESOURCES": str(options.program / "resources"),
                "ARCAZAR_PG_BIN": str(options.program / "postgresql/bin"),
            },
        )
        self.job.hold(self.process)
        assert self.process.stdin is not None and self.process.stdout is not None
        print(SECRET.hex(), file=self.process.stdin, flush=True)
        for line in self.process.stdout:
            said = json.loads(line)
            if said["state"] in ("ready", "failed"):
                break
        if said["state"] != "ready":
            sys.exit(f"it did not start: {said}")
        self.took = time.monotonic() - began
        self.address, self.token = said["address"], ""
        half = f"{secrets.token_hex(16)}.{int(time.time())}"
        code = f"{half}.{hmac.new(SECRET, half.encode(), hashlib.sha256).hexdigest()}"
        self.token = self("POST", "/desktop/session", {"code": code, "name": "Trial"})["token"]

    def __call__(self, method: str, path: str, body: object = None) -> Any:
        request = urllib.request.Request(
            f"{self.address}/api/v1{path}",
            method=method,
            data=None if body is None else json.dumps(body).encode(),
            headers={"authorization": f"Bearer {self.token}", "content-type": "application/json"},
        )
        with urllib.request.urlopen(request, timeout=30) as answer:
            return json.loads(answer.read())

    def close(self) -> None:
        assert self.process.stdin is not None
        self.process.stdin.close()
        self.process.wait(60)


def rename(n: int) -> dict[str, Any]:
    form = {"decimals": 2, "grouping": "indian"}
    return {
        "name": "project.set_info",
        "version": 1,
        "args": {"name": f"Change {n}", "units": "m", "number_format": form},
    }


def diskpart(what: str) -> None:
    script = options.evidence.with_suffix(".diskpart")
    script.write_text(f'select vdisk file="{options.disk}"\n{what}\n', encoding="utf-8")
    done = subprocess.run(["diskpart", "/s", str(script)], capture_output=True, text=True)
    if done.returncode != 0:
        sys.exit(done.stdout + done.stderr)


if not WINDOWS:
    import ctypes

    # The programs whose parent has gone come to this one, which buries them (PR_SET_CHILD_SUBREAPER).
    ctypes.CDLL(None).prctl(36, 1, 0, 0, 0)
chance = random.Random(20270102)
server = Server()
first = server.took
project = server("POST", "/projects", {"name": "Forced"})["project"]["id"]
answered: list[tuple[int, str]] = []  # the sequence of each change, and the state after it
n, starts, after, faults, times = 0, [], [], [], []
began = time.monotonic()
for turn in range(options.rounds):
    going = True

    def end(at: Server = server) -> None:
        if options.disk:
            diskpart("detach vdisk")
        at.job.end()

    timer = threading.Timer(chance.uniform(0.05, 1.5), end)
    timer.start()
    while going:
        n += 1
        sent = time.monotonic()
        try:
            told = server("POST", f"/projects/{project}/commands", {"command": rename(n)})
            answered.append((told["sequence"], told["state_hash"]))
            times.append(time.monotonic() - sent)
        except OSError, ValueError:
            going = False
    timer.join()
    if options.disk:
        time.sleep(1)
        diskpart("attach vdisk")
        time.sleep(2)
    server = Server()
    starts.append(server.took)
    state = server("GET", f"/projects/{project}/state")
    last, kept = answered[-1]
    extra = state["sequence"] - last
    after.append(extra)
    # One change more may be there: written, and its answer cut. Never one fewer.
    if extra < 0 or extra > 1:
        faults.append(f"round {turn}: {last} was answered, {state['sequence']} is there")
    elif extra == 0 and state["state_hash"] != kept:
        faults.append(f"round {turn}: another state at {last}")
checked = server("GET", f"/projects/{project}/state")["sequence"]
server.close()
ordered = sorted(times)
result = {
    "rounds": options.rounds,
    "taken_away": "the disk" if options.disk else "the programs",
    "changes_answered": len(answered),
    "changes_there": checked,
    "answer_cut_but_written": sum(after),
    "lost": faults,
    "first_start_s": round(first, 1),
    "starts_s": {
        "median": round(sorted(starts)[len(starts) // 2], 1),
        "most": round(max(starts), 1),
    },
    "one_change_ms": {
        "median": round(ordered[len(ordered) // 2] * 1000, 1),
        "most": round(ordered[-1] * 1000, 1),
    },
    "minutes": round((time.monotonic() - began) / 60, 1),
}
options.evidence.write_text(json.dumps(result, indent=1), encoding="utf-8")
print(json.dumps(result, indent=1))
sys.exit(1 if faults or max(starts) > 15 else 0)
