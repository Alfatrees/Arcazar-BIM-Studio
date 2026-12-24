"""B0.16: runs both proposers on the cases and lets the judge speak. Writes `results.json`."""

import argparse
import hashlib
import json
import subprocess
import sys
import time
from pathlib import Path
from typing import Any

import judge

HERE = Path(__file__).parent
PACKER = HERE / "packer/target/release" / ("packer.exe" if sys.platform == "win32" else "packer")


def ask(who: str, case: dict[str, Any]) -> tuple[dict[str, Any], float]:
    """An answer and its seconds, each proposer in a program of its own."""
    command = [str(PACKER)] if who == "packer" else [sys.executable, __file__, "--one"]
    start = time.perf_counter()
    said = subprocess.run(  # noqa: S603 - our own two programs
        command, input=json.dumps(case), capture_output=True, text=True, check=True
    )
    return json.loads(said.stdout), time.perf_counter() - start


def line(who: str, case: dict[str, Any], times: int) -> dict[str, Any]:
    seconds, marks, answer = [], set(), {}
    for _ in range(times):
        answer, took = ask(who, case)
        seconds.append(round(took, 2))
        marks.add(hashlib.sha256(json.dumps(answer["rooms"]).encode()).hexdigest()[:12])
    late = max(seconds) > case["seconds"]
    rooms = answer["rooms"]
    row = {
        "case": case["no"],
        "counted": case["counted"],
        "who": who,
        "state": "gave_up" if late and answer["state"] == "found" else answer["state"],
        "seconds": [min(seconds), max(seconds)],
        "times": times,
        "answers": len(marks),
        "hard": judge.hard(case, rooms) if rooms else [],
        "core": judge.core(case, rooms) if rooms else None,
        "rooms": rooms,
    }
    row["solved"] = row["state"] == "found" and judge.solved(case, rooms)
    return row


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("--one", action="store_true", help="one case on standard input, by CP-SAT")
    p.add_argument("--times", type=int, default=1)
    p.add_argument("--cases", type=int, nargs="*")
    p.add_argument("--who", nargs="*", default=["packer", "cp-sat"])
    p.add_argument("--out", type=Path, default=HERE / "results.json")
    a = p.parse_args()
    if a.one:
        import cp_sat

        print(json.dumps(cp_sat.propose(json.load(sys.stdin))))
        return
    cases = json.loads((HERE / "cases.json").read_text("utf-8"))["cases"]
    rows = []
    for case in cases:
        if a.cases and case["no"] not in a.cases:
            continue
        for who in a.who:
            row = line(who, case, a.times)
            rows.append(row)
            print(
                f"case {row['case']} {who:7} {row['state']:10} solved={row['solved']!s:5} "
                f"{row['seconds'][0]}-{row['seconds'][1]} s, {row['answers']} answer(s) in "
                f"{row['times']}; hard={row['hard'][:3]} core="
                f"{row['core'] and {k: v for k, v in row['core'].items() if k != 'words'}}",
                flush=True,
            )
    a.out.write_text(
        json.dumps({"on": sys.platform, "rows": rows}, indent=1) + "\n", "utf-8", newline="\n"
    )


if __name__ == "__main__":
    main()
