"""Writes tests/model/script-500.json, the scripted history of B0.3 (specification 8.1).

The first 40 steps are written by hand below. The other 460 are drawn from a fixed seed,
with valid arguments chosen from a simple record of the objects that this script keeps for
itself. It never calls the model it tests. Exactly 60 steps are undo or redo.

Run: uv run python tests/model/make_script.py
"""

from __future__ import annotations

import copy
import json
import random
import sys
from pathlib import Path
from typing import Any

HERE = Path(__file__).parent
OUT = HERE / "script-500.json"
SEED = 20261208
TOTAL = 500
HAND = 40
UNDO_REDO_TOTAL = 60

# Plot F2 of B0.2: a rectangle 30 m by 40 m.
F2 = [[0.0, 0.0, 0.0], [30.0, 0.0, 0.0], [30.0, 40.0, 0.0], [0.0, 40.0, 0.0]]


def ident(n: int) -> str:
    """A 128-bit identity as 32 hex digits. Time-ordered prefix, then a counter."""
    return f"0193a000000070008000{n:012x}"


def cmd(command_name: str, /, **args: Any) -> dict[str, Any]:
    return {"op": "apply", "command": {"name": command_name, "version": 1, "args": args}}


UNDO: dict[str, Any] = {"op": "undo"}
REDO: dict[str, Any] = {"op": "redo"}


def box(cx: float, cy: float, w: float, d: float, rot: float, floors: Any, fh: Any) -> Any:
    return {
        "box": {
            "centre": [cx, cy],
            "width": w,
            "depth": d,
            "rotation": rot,
            "floors": floors,
            "floor_height": fh,
        }
    }


def rect(x: float, y: float, w: float, d: float) -> list[list[float]]:
    return [[x, y, 0.0], [x + w, y, 0.0], [x + w, y + d, 0.0], [x, y + d, 0.0]]


def ell(x: float, y: float, s: float) -> list[list[float]]:
    """An L-shape of size 2s by 2s with a notch s by s."""
    return [
        [x, y, 0.0],
        [x + 2 * s, y, 0.0],
        [x + 2 * s, y + s, 0.0],
        [x + s, y + s, 0.0],
        [x + s, y + 2 * s, 0.0],
        [x, y + 2 * s, 0.0],
    ]


def hand_steps() -> list[dict[str, Any]]:
    s1, s2, s3, z1 = ident(1), ident(2), ident(3), ident(4)
    l1, l2, sp1, sp2 = ident(5), ident(6), ident(7), ident(8)
    b2, s4, s5, s6 = ident(9), ident(10), ident(11), ident(12)
    arc_shape = [[0.0, 0.0, 0.0], [4.0, 0.0, 0.3], [4.0, 3.0, 0.0], [0.0, 3.0, 0.0]]
    arc_shape = [[x + 20.0, y + 5.0, b] for x, y, b in arc_shape]
    return [
        cmd(
            "project.set_info",
            name="Riverside Housing",
            units="m",
            number_format={"decimals": 2, "grouping": "indian"},
        ),
        cmd("site.set_location", latitude=26.8467, longitude=80.9462, north_angle=0.0),
        cmd(
            "site.set_plot",
            outline=F2,
            edges=[
                {"role": "front", "road_width": 12.0},
                {"role": "side", "road_width": None},
                {"role": "rear", "road_width": None},
                {"role": "side", "road_width": None},
            ],
        ),
        cmd("site.set_edge", index=0, role="front", road_width=18.0),
        cmd("zone.add", id=z1, parent="site", name="Zone A", use="residential"),
        cmd(
            "sketch.add",
            id=s1,
            parent="site",
            label="Tower",
            target_area=None,
            shape=box(8.0, 10.0, 10.0, 12.0, 0.0, 2, 3.0),
        ),
        cmd(
            "sketch.add",
            id=s2,
            parent="site",
            label="Garden",
            target_area=50.0,
            shape={"bubble": {"centre": [20.0, 30.0], "area": 50.0}},
        ),
        cmd(
            "sketch.add",
            id=s3,
            parent="site",
            label="Annexe",
            target_area=None,
            shape={"free": {"outline": ell(2.0, 25.0, 4.0), "floors": None, "floor_height": None}},
        ),
        cmd("object.transform", id=s1, move=[1.0, 1.0], rotate=None, size=None),
        cmd("object.transform", id=s1, move=None, rotate=None, size={"width": 11.0, "depth": 12.0}),
        UNDO,
        REDO,
        cmd("object.set_outline", id=s3, outline=ell(2.0, 26.0, 4.5)),
        cmd("object.set_parameter", id=s3, name="floors", value=3),
        cmd("object.set_parameter", id=s3, name="floor_height", value=3.2),
        cmd("sketch.promote", id=s1, kind="block"),
        cmd("level.add", id=l1, parent=s1, name="Ground", elevation=0.0),
        cmd("level.add", id=l2, parent=s1, name="First", elevation=3.0),
        cmd("space.add", id=sp1, parent=l1, name="Lobby", target_area=40.0),
        cmd("space.add", id=sp2, parent=l2, name="Flat 101", target_area=35.0),
        cmd("object.set_parameter", id=s1, name="floors", value=4),
        UNDO,
        REDO,
        cmd(
            "block.add",
            id=b2,
            parent=z1,
            name="Block B",
            footprint={
                "box": {"centre": [22.0, 10.0], "width": 8.0, "depth": 10.0, "rotation": 0.5236}
            },
            floors=3,
            floor_height=3.5,
            base_level=0.0,
        ),
        cmd("object.reparent", id=b2, parent="site"),
        cmd("object.reparent", id=b2, parent=z1),
        cmd(
            "sketch.add",
            id=s4,
            parent=l1,
            label="Reception",
            target_area=12.0,
            shape=box(5.0, 5.0, 4.0, 4.0, 0.0, None, None),
        ),
        cmd("object.delete", id=s4),
        UNDO,
        cmd("object.delete", id=sp2),
        UNDO,
        UNDO,
        REDO,
        cmd("object.set_parameter", id=z1, name="name", value="North zone"),
        cmd(
            "sketch.add",
            id=s5,
            parent="site",
            label="Pool",
            target_area=80.0,
            shape={"bubble": {"centre": [15.0, 20.0], "area": 80.0}},
        ),
        cmd("object.set_parameter", id=s5, name="area", value=90.0),
        cmd("object.transform", id=s5, move=[-2.0, 3.0], rotate=None, size=None),
        cmd(
            "sketch.add",
            id=s6,
            parent=b2,
            label="Canopy",
            target_area=None,
            shape={"free": {"outline": arc_shape, "floors": None, "floor_height": None}},
        ),
        cmd("object.set_parameter", id=b2, name="floors", value=5),
        cmd("site.set_edge", index=2, role="rear", road_width=None),
    ]


class Shadow:
    """This script's own record of the objects: kind, parent, shape and floors. Enough to
    choose valid arguments. It applies the steps of the script in the same way the
    specification describes, without computing any geometry."""

    def __init__(self) -> None:
        self.objs: dict[str, dict[str, Any]] = {}
        self.undo: list[dict[str, dict[str, Any]]] = []
        self.redo: list[dict[str, dict[str, Any]]] = []
        self.next_id = 1

    def fresh(self) -> str:
        i = ident(self.next_id)
        self.next_id += 1
        return i

    def children(self, ident_: str) -> list[str]:
        return [k for k, o in self.objs.items() if o["parent"] == ident_]

    def descendants(self, ident_: str) -> list[str]:
        out = [ident_]
        for c in self.children(ident_):
            out += self.descendants(c)
        return out

    def step(self, s: dict[str, Any]) -> None:
        if s["op"] == "undo":
            assert self.undo, "undo with nothing to undo"
            self.redo.append(copy.deepcopy(self.objs))
            self.objs = self.undo.pop()
            return
        if s["op"] == "redo":
            assert self.redo, "redo with nothing to redo"
            self.undo.append(copy.deepcopy(self.objs))
            self.objs = self.redo.pop()
            return
        self.undo.append(copy.deepcopy(self.objs))
        self.redo.clear()
        c = s["command"]
        n, a = c["name"], c["args"]
        if n in ("zone.add", "block.add", "level.add", "space.add", "sketch.add"):
            kind = n.split(".")[0]
            shape = None
            floors = None
            if kind == "sketch":
                shape = next(iter(a["shape"]))
                floors = a["shape"][shape].get("floors")
            if kind == "block":
                shape = next(iter(a["footprint"]))
                floors = a["floors"]
            self.objs[a["id"]] = {
                "kind": kind,
                "parent": a["parent"],
                "shape": shape,
                "floors": floors,
                "fh": a["shape"][shape].get("floor_height") if kind == "sketch" else None,
            }
        elif n == "object.set_parameter":
            o = self.objs[a["id"]]
            if a["name"] == "floors":
                o["floors"] = a["value"]
            if a["name"] == "floor_height" and o["kind"] == "sketch":
                o["fh"] = a["value"]
        elif n == "object.reparent":
            self.objs[a["id"]]["parent"] = a["parent"]
        elif n == "object.delete":
            for d in self.descendants(a["id"]):
                del self.objs[d]
        elif n == "sketch.promote":
            self.objs[a["id"]]["kind"] = "block"


def r3(x: float) -> float:
    return round(x, 3)


def generated_step(rng: random.Random, sh: Shadow) -> dict[str, Any]:
    by_kind: dict[str, list[str]] = {}
    for k, o in sh.objs.items():
        by_kind.setdefault(o["kind"], []).append(k)
    choices = ["sketch.add"] * 6 + ["object.transform"] * 6 + ["object.set_parameter"] * 6
    choices += ["block.add"] * 2 + ["zone.add", "level.add", "level.add", "space.add", "space.add"]
    choices += ["sketch.promote"] * 2 + ["object.reparent"] * 2 + ["object.delete"] * 2
    choices += ["object.set_outline"] * 2 + [
        "site.set_edge",
        "site.set_location",
        "project.set_info",
    ]
    while True:
        n = rng.choice(choices)
        s = try_command(rng, sh, n, by_kind)
        if s is not None:
            return s


def try_command(
    rng: random.Random, sh: Shadow, n: str, by_kind: dict[str, list[str]]
) -> dict[str, Any] | None:
    blocks = by_kind.get("block", [])
    levels = by_kind.get("level", [])
    zones = by_kind.get("zone", [])
    sketches = by_kind.get("sketch", [])
    movable = blocks + sketches
    x, y = r3(rng.uniform(-5, 35)), r3(rng.uniform(-5, 45))
    if n == "sketch.add":
        parent = rng.choice(["site", "site", "site"] + blocks + levels)
        k = rng.choice(["box", "box", "bubble", "free"])
        floors = rng.choice([None, rng.randint(1, 12)])
        fh = None if floors is None else r3(rng.uniform(2.8, 4.5))
        if k == "box":
            shape = box(
                x,
                y,
                r3(rng.uniform(2, 15)),
                r3(rng.uniform(2, 15)),
                r3(rng.uniform(-3.1, 3.1)),
                floors,
                fh,
            )
        elif k == "bubble":
            shape = {"bubble": {"centre": [x, y], "area": r3(rng.uniform(5, 150))}}
        else:
            ol = (
                ell(x, y, r3(rng.uniform(1, 6)))
                if rng.random() < 0.5
                else rect(x, y, r3(rng.uniform(1, 9)), r3(rng.uniform(1, 9)))
            )
            shape = {"free": {"outline": ol, "floors": floors, "floor_height": fh}}
        ta = rng.choice([None, r3(rng.uniform(10, 200))])
        return cmd(
            "sketch.add",
            id=sh.fresh(),
            parent=parent,
            label=f"S{sh.next_id}",
            target_area=ta,
            shape=shape,
        )
    if n == "block.add":
        parent = rng.choice(["site"] + zones)
        if rng.random() < 0.7:
            fp = {
                "box": {
                    "centre": [x, y],
                    "width": r3(rng.uniform(4, 20)),
                    "depth": r3(rng.uniform(4, 20)),
                    "rotation": r3(rng.uniform(-1, 1)),
                }
            }
        else:
            fp = {"free": {"outline": ell(x, y, r3(rng.uniform(2, 8)))}}
        return cmd(
            "block.add",
            id=sh.fresh(),
            parent=parent,
            name=f"Block {sh.next_id}",
            footprint=fp,
            floors=rng.randint(1, 15),
            floor_height=r3(rng.uniform(2.8, 4.2)),
            base_level=r3(rng.uniform(-1.5, 1.5)),
        )
    if n == "zone.add":
        return cmd(
            "zone.add",
            id=sh.fresh(),
            parent="site",
            name=f"Zone {sh.next_id}",
            use=rng.choice(["residential", "commercial", "open space"]),
        )
    if n == "level.add" and blocks:
        return cmd(
            "level.add",
            id=sh.fresh(),
            parent=rng.choice(blocks),
            name=f"L{sh.next_id}",
            elevation=r3(rng.uniform(-3, 30)),
        )
    if n == "space.add" and levels:
        return cmd(
            "space.add",
            id=sh.fresh(),
            parent=rng.choice(levels),
            name=f"Room {sh.next_id}",
            target_area=rng.choice([None, r3(rng.uniform(5, 60))]),
        )
    if n == "object.transform" and movable:
        i = rng.choice(movable)
        o = sh.objs[i]
        move = [r3(rng.uniform(-3, 3)), r3(rng.uniform(-3, 3))]
        if o["shape"] == "bubble":
            return cmd("object.transform", id=i, move=move, rotate=None, size=None)
        what = rng.choice(["move", "rotate", "size"] if o["shape"] == "box" else ["move", "rotate"])
        return cmd(
            "object.transform",
            id=i,
            move=move if what == "move" else None,
            rotate=r3(rng.uniform(-1.5, 1.5)) if what == "rotate" else None,
            size={"width": r3(rng.uniform(2, 18)), "depth": r3(rng.uniform(2, 18))}
            if what == "size"
            else None,
        )
    if n == "object.set_outline":
        free = [k for k in movable if sh.objs[k]["shape"] == "free"]
        if free:
            return cmd(
                "object.set_outline", id=rng.choice(free), outline=ell(x, y, r3(rng.uniform(1, 7)))
            )
    if n == "object.set_parameter" and sh.objs:
        i = rng.choice(sorted(sh.objs))
        o = sh.objs[i]
        kind = o["kind"]
        opts: list[tuple[str, Any]] = []
        if kind == "zone":
            opts = [("name", f"Zone {rng.randint(1, 99)}"), ("use", "mixed use")]
        elif kind == "block":
            opts = [
                ("floors", rng.randint(1, 20)),
                ("floor_height", r3(rng.uniform(2.8, 4.5))),
                ("base_level", r3(rng.uniform(-1, 1))),
                ("name", f"Block {rng.randint(1, 99)}"),
            ]
        elif kind == "level":
            opts = [("elevation", r3(rng.uniform(-3, 40))), ("name", f"Level {rng.randint(1, 30)}")]
        elif kind == "space":
            opts = [
                ("target_area", r3(rng.uniform(5, 80))),
                ("target_area", None),
                ("name", f"Room {rng.randint(1, 99)}"),
            ]
        elif o["shape"] == "bubble":
            opts = [
                ("area", r3(rng.uniform(5, 150))),
                ("label", f"Bubble {rng.randint(1, 99)}"),
                ("target_area", None),
            ]
        else:
            opts = [
                ("floors", rng.randint(1, 10)),
                ("floors", None),
                ("floor_height", r3(rng.uniform(2.8, 4.5))),
                ("label", f"Sketch {rng.randint(1, 99)}"),
                ("target_area", r3(rng.uniform(10, 90))),
            ]
        name, value = rng.choice(opts)
        return cmd("object.set_parameter", id=i, name=name, value=value)
    if n == "sketch.promote":
        ok = [
            k
            for k in sketches
            if sh.objs[k]["parent"] == "site"
            and sh.objs[k]["shape"] in ("box", "free")
            and sh.objs[k]["floors"] is not None
            and sh.objs[k]["fh"] is not None
        ]
        if ok:
            return cmd("sketch.promote", id=rng.choice(ok), kind="block")
    if n == "object.reparent" and sh.objs:
        i = rng.choice(sorted(sh.objs))
        o = sh.objs[i]
        allowed = {
            "block": ["site"] + zones,
            "level": blocks,
            "space": levels,
            "sketch": ["site"] + blocks + levels,
        }.get(o["kind"], [])
        allowed = [p for p in allowed if p != o["parent"]]
        if allowed:
            return cmd("object.reparent", id=i, parent=rng.choice(allowed))
    if n == "object.delete" and len(sh.objs) > 8:
        return cmd("object.delete", id=rng.choice(sorted(sh.objs)))
    if n == "site.set_edge":
        return cmd(
            "site.set_edge",
            index=rng.randint(0, 3),
            role=rng.choice(["front", "rear", "side"]),
            road_width=rng.choice([None, r3(rng.uniform(6, 30))]),
        )
    if n == "site.set_location":
        return cmd(
            "site.set_location",
            latitude=r3(rng.uniform(24, 30)),
            longitude=r3(rng.uniform(77, 84)),
            north_angle=r3(rng.uniform(-0.5, 0.5)),
        )
    if n == "project.set_info":
        return cmd(
            "project.set_info",
            name=f"Project {rng.randint(1, 9)}",
            units=rng.choice(["m", "mm"]),
            number_format={
                "decimals": rng.randint(0, 3),
                "grouping": rng.choice(["international", "indian"]),
            },
        )
    return None


def build() -> list[dict[str, Any]]:
    steps = hand_steps()
    assert len(steps) == HAND
    sh = Shadow()
    for s in steps:
        sh.step(s)
    sh.next_id = 13
    rng = random.Random(SEED)
    hand_ur = sum(1 for s in steps if s["op"] != "apply")
    slots = set(rng.sample(range(HAND, TOTAL), UNDO_REDO_TOTAL - hand_ur))
    for i in range(HAND, TOTAL):
        if i in slots:
            if sh.redo and (rng.random() < 0.5 or not sh.undo):
                s = REDO
            else:
                assert sh.undo
                s = UNDO
        else:
            s = generated_step(rng, sh)
        sh.step(s)
        steps.append(s)
    assert sum(1 for s in steps if s["op"] != "apply") == UNDO_REDO_TOTAL
    return steps


def render(steps: list[dict[str, Any]]) -> str:
    doc = {
        "source": "tests/model/make_script.py: 40 steps by hand, then seed 20261208. Specification B0.3, 8.1.",
        "author": {"person": ident(0xFFFF)},
        "time_start": 1796688000000,
        "time_step": 1000,
        "steps": steps,
    }
    return json.dumps(doc, indent=1) + "\n"


def main() -> int:
    OUT.write_text(render(build()), encoding="utf-8", newline="\n")
    print(f"wrote {OUT.relative_to(HERE.parent.parent)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
