"""B0.16: the judge of the trial. It shares no code with a proposer. `hard` holds an answer against
the brief; `core` asks the core's own `layout.check`. Whole millimetres throughout."""

import json
from itertools import pairwise
from typing import Any

import core_py  # noqa: TID251 - a trial asks the core itself, as the tests do

DOOR = 900
AREA_BAND = 10  # per cent, either way


def _sides(outline: list[list[int]]) -> list[tuple[list[int], list[int], str]]:
    """The outline's sides, each with the way it faces. The outline runs anticlockwise."""
    found = []
    for a, b in pairwise([*outline, outline[0]]):
        way = (
            ("south" if b[0] > a[0] else "north")
            if a[1] == b[1]
            else ("east" if b[1] > a[1] else "west")
        )
        found.append((a, b, way))
    return found


def _overlap(a0: int, a1: int, b0: int, b1: int) -> int:
    return max(0, min(a1, b1) - max(a0, b0))


def shared(a: dict[str, Any], b: dict[str, Any]) -> int:
    """The length of wall two rooms share."""
    ax1, ay1, bx1, by1 = a["x"] + a["w"], a["y"] + a["d"], b["x"] + b["w"], b["y"] + b["d"]
    if ax1 == b["x"] or bx1 == a["x"]:
        return _overlap(a["y"], ay1, b["y"], by1)
    if ay1 == b["y"] or by1 == a["y"]:
        return _overlap(a["x"], ax1, b["x"], bx1)
    return 0


def on_side(r: dict[str, Any], side: tuple[list[int], list[int], str]) -> int:
    """How much of a room's edge lies on one side of the outline."""
    a, b, way = side
    if way in ("south", "north"):
        at = r["y"] if way == "south" else r["y"] + r["d"]
        return _overlap(r["x"], r["x"] + r["w"], *sorted((a[0], b[0]))) if at == a[1] else 0
    at = r["x"] if way == "west" else r["x"] + r["w"]
    return _overlap(r["y"], r["y"] + r["d"], *sorted((a[1], b[1]))) if at == a[0] else 0


def _inside(r: dict[str, Any], outline: list[list[int]]) -> bool:
    """A room is inside when the outline covers its whole area: counted over the cells that the
    outline's own corners make, so an L is as exact as a box."""
    xs, ys = sorted({p[0] for p in outline}), sorted({p[1] for p in outline})
    covered = 0
    for x0, x1 in pairwise(xs):
        for y0, y1 in pairwise(ys):
            mid = ((x0 + x1) / 2, (y0 + y1) / 2)
            crossings = sum(
                a[0] == b[0] and a[0] > mid[0] and min(a[1], b[1]) < mid[1] < max(a[1], b[1])
                for a, b, _ in _sides(outline)
            )
            if crossings % 2:
                covered += _overlap(r["x"], r["x"] + r["w"], x0, x1) * _overlap(
                    r["y"], r["y"] + r["d"], y0, y1
                )
    return bool(covered == r["w"] * r["d"])


def hard(case: dict[str, Any], rooms: list[dict[str, Any]]) -> list[str]:
    """What breaks the brief, each fault named once."""
    asked = {r["id"]: r for r in case["rooms"]}
    placed = {r["id"]: r for r in rooms}
    if len(placed) != len(rooms) or placed.keys() != asked.keys():
        return ["rooms: not the rooms of the brief"]
    sides = _sides(case["outline"])
    faults = []
    for i, r in placed.items():
        want = asked[i]
        area = r["w"] * r["d"]
        if any(r[k] % case["step"] for k in "xywd") and want["pinned"] is None:
            faults.append(f"step: {i}")
        if not _inside(r, case["outline"]):
            faults.append(f"outside: {i}")
        if abs(area - want["area"] * 1e6) * 100 > AREA_BAND * want["area"] * 1e6:
            faults.append(f"area: {i}")
        if min(r["w"], r["d"]) < want["least_side"]:
            faults.append(f"side: {i}")
        ratio = want["longest_ratio"]
        if ratio is not None and max(r["w"], r["d"]) > ratio * min(r["w"], r["d"]):
            faults.append(f"ratio: {i}")
        if want["pinned"] is not None and [r["x"], r["y"], r["w"], r["d"]] != want["pinned"]:
            faults.append(f"pinned: {i}")
        if want["outside"] and not any(
            on_side(r, s) > 0 for s in sides if s[2] not in case["blind"]
        ):
            faults.append(f"outside wall: {i}")
        if (
            want["entry"]
            and case["entrance"] is not None
            and not any(on_side(r, s) >= DOOR for s in sides if s[2] == case["entrance"])
        ):
            faults.append(f"entrance: {i}")
    names = list(placed)
    for n, i in enumerate(names):
        for j in names[n + 1 :]:
            a, b = placed[i], placed[j]
            if _overlap(a["x"], a["x"] + a["w"], b["x"], b["x"] + b["w"]) and _overlap(
                a["y"], a["y"] + a["d"], b["y"], b["y"] + b["d"]
            ):
                faults.append(f"over each other: {i}, {j}")
    for pair in case["adjacent"]:
        if pair["need"] == "required" and shared(placed[pair["a"]], placed[pair["b"]]) < DOOR:
            faults.append(f"pair: {pair['a']}, {pair['b']}")
    return faults


_PROJECT = json.dumps(
    {"project": "0193d000000070008000000000000001", "option": "0193d000000070008000000000000002"}
)


def ask_core(name: str, args: dict[str, Any]) -> Any:
    answer = json.loads(
        core_py.Project.open(_PROJECT).query(json.dumps({"name": name, "args": args}))
    )
    if "ok" not in answer:
        raise ValueError(answer["error"])
    return answer["ok"]


def core(case: dict[str, Any], rooms: list[dict[str, Any]]) -> dict[str, Any]:
    """The core's findings on an answer, counted; the required ones in words."""
    kind = {r["id"]: r["type"] for r in case["rooms"]}

    def space(r: dict[str, Any]) -> dict[str, Any]:
        x0, y0, x1, y1 = (v / 1000 for v in (r["x"], r["y"], r["x"] + r["w"], r["y"] + r["d"]))
        corners = [[x0, y0, 0.0], [x1, y0, 0.0], [x1, y1, 0.0], [x0, y1, 0.0]]
        return {"id": r["id"], "name": r["id"], "type": kind[r["id"]], "outline": corners}

    layout = {
        "spaces": [space(r) for r in rooms],
        "footprint": [[x / 1000, y / 1000, 0.0] for x, y in case["outline"]],
        "upper": case["upper"],
    }
    found = ask_core("layout.check", {"layout": layout})
    count = {s: sum(f["severity"] == s for f in found) for s in ("required", "preferred", "note")}
    return {
        **count,
        "not_run": sum(f["code"] == "core.planning.check_failed" for f in found),
        "words": [f["message"] for f in found if f["severity"] == "required"],
    }


def solved(case: dict[str, Any], rooms: list[dict[str, Any]] | None) -> bool:
    if not rooms or hard(case, rooms):
        return False
    said = core(case, rooms)
    return bool(said["required"] == 0 and said["not_run"] == 0)
