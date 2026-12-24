"""B0.16: the proposer on Google's CP-SAT, a trial. Reads a case, gives an answer. One worker, a
fixed seed and a limit counted in the solver's own steps, so that the same case answers the same."""

import math
from itertools import pairwise
from typing import Any

from ortools.sat.python import cp_model  # type: ignore[import-not-found, unused-ignore]

DOOR = 900
AREA_BAND = 10
# The solver's own count of its work, not seconds.
STEPS = {False: 6.0, True: 40.0}
MANY_ROOMS = 20


def propose(case: dict[str, Any]) -> dict[str, Any]:
    m = cp_model.CpModel()
    s = case["step"]
    outline = [(x // s, y // s) for x, y in case["outline"]]
    width, depth = max(x for x, _ in outline), max(y for _, y in outline)
    door = math.ceil(DOOR / s)
    boxes: dict[str, tuple[Any, ...]] = {}
    across, up = [], []
    widths, depths = [], []
    for r in case["rooms"]:
        i, least = r["id"], math.ceil(r["least_side"] / s)
        w, d = m.new_int_var(least, width, f"w {i}"), m.new_int_var(least, depth, f"d {i}")
        x0, x1 = m.new_int_var(0, width, f"x0 {i}"), m.new_int_var(0, width, f"x1 {i}")
        y0, y1 = m.new_int_var(0, depth, f"y0 {i}"), m.new_int_var(0, depth, f"y1 {i}")
        widths.append(w)
        depths.append(d)
        across.append(m.new_interval_var(x0, w, x1, f"across {i}"))
        up.append(m.new_interval_var(y0, d, y1, f"up {i}"))
        cells = r["area"] * 1e6 / s / s
        low = math.ceil(cells * (100 - AREA_BAND) / 100)
        high = math.floor(cells * (100 + AREA_BAND) / 100)
        area = m.new_int_var(low, high, f"area {i}")
        m.add_multiplication_equality(area, [w, d])
        if r["longest_ratio"] is not None:
            ratio = round(r["longest_ratio"] * 100)
            m.add(100 * w <= ratio * d)
            m.add(100 * d <= ratio * w)
        if r["pinned"] is not None:
            for v, p in zip((x0, y0, w, d), r["pinned"], strict=True):
                m.add(v == p // s)
        boxes[i] = (x0, y0, x1, y1)
    _voids(m, outline, across, up)
    m.add_no_overlap_2d(across, up)
    m.add_cumulative(across, depths + _void_sizes(outline, 1), depth)
    m.add_cumulative(up, widths + _void_sizes(outline, 0), width)

    touches: dict[tuple[str, str], Any] = {}

    def touch(a: str, b: str) -> Any:
        """True only when two rooms share a wall a door wide."""
        key = (min(a, b), max(a, b))
        if key not in touches:
            p, q = boxes[key[0]], boxes[key[1]]
            ways = []
            for near, far, lo, hi in ((0, 2, 1, 3), (1, 3, 0, 2)):
                for one, two in ((p, q), (q, p)):
                    way = m.new_bool_var("")
                    m.add(one[far] == two[near]).only_enforce_if(way)
                    m.add(p[hi] >= q[lo] + door).only_enforce_if(way)
                    m.add(q[hi] >= p[lo] + door).only_enforce_if(way)
                    ways.append(way)
            both = m.new_bool_var("")
            m.add_bool_or(ways).only_enforce_if(both)
            touches[key] = both
        return touches[key]

    wishes = []
    required = set()
    for pair in case["adjacent"]:
        both = touch(pair["a"], pair["b"])
        if pair["need"] == "required":
            m.add(both == 1)
            required |= {(pair["a"], pair["b"]), (pair["b"], pair["a"])}
        else:
            wishes.append(both)
    _outside(m, case, outline, boxes, door)
    _walk(m, case, touch, required)
    m.maximize(sum(wishes))

    solver = cp_model.CpSolver()
    solver.parameters.num_workers = 1
    solver.parameters.random_seed = case["seed"]
    solver.parameters.max_deterministic_time = STEPS[len(case["rooms"]) > MANY_ROOMS]
    status = solver.solve(m)
    if status == cp_model.INFEASIBLE:
        return {"state": "impossible", "rooms": []}
    if status == cp_model.MODEL_INVALID:
        raise ValueError(m.validate())
    if status not in (cp_model.OPTIMAL, cp_model.FEASIBLE):
        return {"state": "gave_up", "rooms": []}
    rooms = []
    for i, b in boxes.items():
        x0, y0, x1, y1 = (solver.value(v) * s for v in b)
        rooms.append({"id": i, "x": x0, "y": y0, "w": x1 - x0, "d": y1 - y0})
    return {"state": "found", "rooms": rooms}


def _cells(outline: list[tuple[int, int]]) -> list[tuple[int, int, int, int]]:
    """The parts of the bounding box that are not floor."""
    xs, ys = sorted({x for x, _ in outline}), sorted({y for _, y in outline})
    found = []
    for x0, x1 in pairwise(xs):
        for y0, y1 in pairwise(ys):
            crossings = sum(
                a[0] == b[0] and a[0] >= x1 and min(a[1], b[1]) <= y0 and max(a[1], b[1]) >= y1
                for a, b in pairwise([*outline, outline[0]])
            )
            if crossings % 2 == 0:
                found.append((x0, y0, x1, y1))
    return found


def _void_sizes(outline: list[tuple[int, int]], axis: int) -> list[int]:
    return [c[axis + 2] - c[axis] for c in _cells(outline)]


def _voids(m: Any, outline: list[tuple[int, int]], across: list[Any], up: list[Any]) -> None:
    for x0, y0, x1, y1 in _cells(outline):
        across.append(m.new_fixed_size_interval_var(x0, x1 - x0, "void"))
        up.append(m.new_fixed_size_interval_var(y0, y1 - y0, "void"))


def _outside(
    m: Any,
    case: dict[str, Any],
    outline: list[tuple[int, int]],
    boxes: dict[str, tuple[Any, ...]],
    door: int,
) -> None:
    """A room that needs light stands on an open side; the entrance on the side of the street."""
    sides = []
    for a, b in pairwise([*outline, outline[0]]):
        if a[1] == b[1]:
            sides.append(("south" if b[0] > a[0] else "north", a[1], *sorted((a[0], b[0]))))
        else:
            sides.append(("east" if b[1] > a[1] else "west", a[0], *sorted((a[1], b[1]))))
    edge = {"south": 1, "north": 3, "west": 0, "east": 2}

    def on(i: str, ways: set[str], length: int) -> None:
        choices = []
        for way, at, lo, hi in sides:
            if way in ways:
                here, b = m.new_bool_var(""), boxes[i]
                k = 0 if way in ("south", "north") else 1
                m.add(b[edge[way]] == at).only_enforce_if(here)
                m.add(b[k + 2] >= lo + length).only_enforce_if(here)
                m.add(b[k] <= hi - length).only_enforce_if(here)
                choices.append(here)
        m.add_bool_or(choices)

    for r in case["rooms"]:
        if r["outside"]:
            on(r["id"], set(edge) - set(case["blind"]), 1)
        if r["entry"] and case["entrance"] is not None:
            on(r["id"], {case["entrance"]}, door)


def _walk(m: Any, case: dict[str, Any], touch: Any, required: set[tuple[str, str]]) -> None:
    """Every room is entered from one room nearer the entrance that one may pass through."""
    rooms = case["rooms"]
    far = {r["id"]: m.new_int_var(0, len(rooms) - 1, "") for r in rooms}
    for r in rooms:
        i = r["id"]
        if r["entry"]:
            m.add(far[i] == 0)
            continue
        ways = []
        for q in rooms:
            j = q["id"]
            if j != i and (q["through"] or (j, i) in required):
                way = m.new_bool_var("")
                m.add_implication(way, touch(i, j))
                m.add(far[i] >= far[j] + 1).only_enforce_if(way)
                ways.append(way)
        m.add_bool_or(ways)
