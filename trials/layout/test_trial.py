"""B0.16 V2 and V3: the judge finds what is planted, and that alone; the core judges as its own
contract test expects."""

import copy
import json
from pathlib import Path
from typing import Any

import judge
import pytest

HERE = Path(__file__).parent
CASES = {c["no"]: c for c in json.loads((HERE / "cases.json").read_text("utf-8"))["cases"]}

# Case 1 laid out by hand, in millimetres (the specification's table, B0.16 review M5).
BY_HAND = {
    "living": (0, 0, 5500, 4500),
    "foyer": (5500, 0, 3500, 2000),
    "stair": (5500, 2000, 3500, 2500),
    "dining": (0, 4500, 5500, 3500),
    "puja": (5500, 4500, 1500, 2000),
    "toilet": (7000, 4500, 2000, 2500),
    "kitchen": (0, 8000, 4500, 3500),
    "bedroom": (4500, 8000, 4500, 4000),
}
# Case 5, the narrow plot: front rooms, the stair hall across, kitchen and bedroom at the back.
NARROW = {
    "foyer": (0, 0, 1500, 3300),
    "toilet": (0, 3600, 1500, 2600),
    "living": (1500, 0, 3000, 6200),
    "stair": (0, 6200, 4500, 3400),
    "kitchen": (0, 9600, 1800, 5400),
    "bedroom": (1800, 9600, 2700, 5400),
}


def _hotel() -> dict[str, tuple[int, int, int, int]]:
    """Case 8: a passage 2 m wide between two rows 8 m deep."""
    found = {"passage": (0, 8000, 42000, 2000)}
    for row, y in enumerate((0, 10000)):
        for n in range(11):
            found[f"room{row * 11 + n + 1}"] = (3300 * n, y, 3300, 8000)
        found[f"stair{row + 1}"] = (36300, y, 3000, 8000)
        found[f"store{row + 1}"] = (39300, y, 2000, 8000)
    return found


def _rooms(by_hand: dict[str, tuple[int, int, int, int]]) -> list[dict[str, Any]]:
    return [dict(zip(("id", "x", "y", "w", "d"), (i, *b), strict=True)) for i, b in by_hand.items()]


@pytest.mark.parametrize(("no", "layout"), [(1, BY_HAND), (5, NARROW), (8, _hotel())])
def test_v2_a_layout_by_hand_passes(no: int, layout: Any) -> None:
    rooms = _rooms(layout)
    assert judge.hard(CASES[no], rooms) == []
    said = judge.core(CASES[no], rooms)
    assert (said["required"], said["not_run"]) == (0, 0), said
    assert judge.solved(CASES[no], rooms)


# Each change of the good answer of case 1 plants one fault.
PLANTED: list[tuple[str, str, tuple[int, int, int, int]]] = [
    ("outside: bedroom", "bedroom", (4550, 8000, 4500, 4000)),
    ("over each other: toilet, puja", "toilet", (6950, 4500, 2000, 2500)),
    ("area: puja", "puja", (5500, 4500, 1450, 1800)),
    ("side: puja", "puja", (5500, 4500, 1350, 2250)),
    ("ratio: toilet", "toilet", (7000, 4500, 1550, 3300)),
    ("pair: dining, kitchen", "kitchen", (0, 8050, 4500, 3500)),
    ("entrance: foyer", "foyer", (5500, 50, 3500, 1950)),
]


@pytest.mark.parametrize(("fault", "room", "box"), PLANTED)
def test_v2_a_planted_fault_is_named_alone(fault: str, room: str, box: Any) -> None:
    found = judge.hard(CASES[1], _rooms(BY_HAND | {room: box}))
    first, _, rest = fault.partition(": ")
    named = {f"{first}: {rest}", f"{first}: {', '.join(reversed(rest.split(', ')))}"}
    assert len(found) == 1 and found[0] in named, found


def test_v2_a_pinned_room_moved_and_an_outside_room_shut_in_are_named() -> None:
    case = copy.deepcopy(CASES[1])
    next(r for r in case["rooms"] if r["id"] == "puja")["pinned"] = [5500, 4550, 1500, 2000]
    assert judge.hard(case, _rooms(BY_HAND)) == ["pinned: puja"]
    case = copy.deepcopy(CASES[1])
    next(r for r in case["rooms"] if r["id"] == "puja")["outside"] = True
    assert judge.hard(case, _rooms(BY_HAND)) == ["outside wall: puja"]


def test_v2_a_corner_of_the_l_is_outside() -> None:
    room = {"x": 6000, "y": 6000, "w": 2000, "d": 2000}
    assert not judge._inside(room, CASES[6]["outline"])
    assert judge._inside(room | {"x": 5000}, CASES[6]["outline"])


def _space(i: str, kind: str, x: float, y: float, w: float, d: float) -> dict[str, Any]:
    corners = [[x, y, 0.0], [x + w, y, 0.0], [x + w, y + d, 0.0], [x, y + d, 0.0]]
    return {"id": i, "name": i, "type": kind, "outline": corners}


def test_v3_the_core_judges_as_its_own_test_expects() -> None:
    """The house of `v8_the_checks_report_and_never_stop_an_edit` in the core's planning tests:
    a bedroom behind a bedroom, a toilet above a bedroom, a kitchen of 4 m2."""
    layout = {
        "spaces": [
            _space("foyer", "foyer", 0, 0, 2.1, 2.7),
            _space("passage", "passage", 2.1, 0, 1.2, 9),
            _space("bed1", "bedroom", 3.3, 0, 3.3, 3.9),
            _space("bed2", "bedroom", 6.6, 0, 3.3, 3.9),
            _space("kitchen", "kitchen", 3.3, 3.9, 2, 2),
        ],
        "footprint": [[0, 0, 0], [12, 0, 0], [12, 10, 0], [0, 10, 0]],
        "upper": False,
        "above": [_space("toilet", "common_toilet", 3.3, 0, 1.5, 2.4)],
    }
    found = judge.ask_core("layout.check", {"layout": layout})
    by = {k: [f for f in found if f["check"] == k] for k in ("circulation", "wet_stacking")}
    assert [f["spaces"] for f in by["circulation"]] == [["bed2"]]
    assert [set(f["spaces"]) for f in by["wet_stacking"]] == [{"toilet", "bed1"}]
    small = [f for f in found if f["check"] == "minimums" and f["spaces"] == ["kitchen"]]
    assert small and all(f["severity"] == "note" and f["reference"] for f in small)


def test_v3_a_level_without_an_entrance_is_not_solved() -> None:
    case = CASES[2] | {"upper": False}
    pinned = next(r for r in case["rooms"] if r["pinned"])
    said = judge.core(case, [dict(zip("xywd", pinned["pinned"], strict=True)) | {"id": "stair"}])
    assert said["not_run"] == 1
