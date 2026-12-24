"""B0.16: five other seeds for cases 1 to 6, as information for B1.6; not counted."""

import json

import judge
import run

cases = json.loads((run.HERE / "cases.json").read_text("utf-8"))["cases"][:6]
rows = []
for who in ("packer", "cp-sat"):
    for case in cases:
        for seed in range(2, 7):
            answer, took = run.ask(who, case | {"seed": seed})
            good = judge.solved(case, answer["rooms"])
            rows.append({"who": who, "case": case["no"], "seed": seed, "solved": good})
            rows[-1]["seconds"] = round(took, 2)
    print(who, sum(r["solved"] for r in rows if r["who"] == who), "of 30", flush=True)
(run.HERE / "results-seeds.json").write_text(json.dumps(rows) + "\n", "utf-8", newline="\n")
