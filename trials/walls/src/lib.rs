//! Walls joined into a plan, and the rooms between them: a trial of B0.16, thrown away once the
//! plan editor (B2.2) has read its report. Metres.
//!
//! A wall is a centre line with a thickness. Where lines meet or cross they are cut into pieces;
//! at each meeting point the faces of neighbouring pieces run on until they meet. A walk round
//! the pieces, always taking the next one to the left, gives the clear outline of each room.

use std::collections::HashMap;

use geom2d::{Outline, Region, Shape, Vertex, tolerance};
use serde::{Deserialize, Serialize};

pub type Point = [f64; 2];

/// Which face of the wall the drawn line is, looking along it.
#[derive(Clone, Copy, Deserialize, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum Side {
    Centre,
    Left,
    Right,
}

/// A wall by its centre line.
#[derive(Clone, Debug, Deserialize, PartialEq, Serialize)]
pub struct Wall {
    pub id: String,
    pub a: Point,
    pub b: Point,
    pub thickness: f64,
}

/// A door, held by its wall and its distance from the wall's first end.
#[derive(Clone, Debug, Deserialize, PartialEq, Serialize)]
pub struct Door {
    pub wall: String,
    pub from: f64,
    pub width: f64,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Plan {
    /// The clear outline of each room, anticlockwise.
    pub rooms: Vec<Vec<Point>>,
    /// The outer outline of each group of joined walls, anticlockwise.
    pub outlines: Vec<Vec<Point>>,
}

fn sub(a: Point, b: Point) -> Point {
    [a[0] - b[0], a[1] - b[1]]
}

fn along(a: Point, d: Point, t: f64) -> Point {
    [a[0] + d[0] * t, a[1] + d[1] * t]
}

fn cross(a: Point, b: Point) -> f64 {
    a[0] * b[1] - a[1] * b[0]
}

fn dot(a: Point, b: Point) -> f64 {
    a[0] * b[0] + a[1] * b[1]
}

fn length(a: Point) -> f64 {
    dot(a, a).sqrt()
}

fn unit(a: Point) -> Point {
    let l = length(a);
    [a[0] / l, a[1] / l]
}

fn left(d: Point) -> Point {
    [-d[1], d[0]]
}

/// The signed area inside an outline: positive when it runs anticlockwise.
#[must_use]
pub fn area(p: &[Point]) -> f64 {
    let n = p.len();
    (0..n).map(|i| cross(p[i], p[(i + 1) % n])).sum::<f64>() / 2.0
}

/// Lines through `p` along `d` and through `q` along `e`; none when they are parallel.
fn meet(p: Point, d: Point, q: Point, e: Point) -> Option<Point> {
    let c = cross(d, e);
    (c.abs() > 1e-9).then(|| along(p, d, cross(sub(q, p), e) / c))
}

/// The centre lines of a chain of walls drawn as one line of points.
///
/// # Errors
/// When two points in a row are the same.
pub fn chain(
    points: &[Point],
    closed: bool,
    thickness: f64,
    side: Side,
    name: &str,
) -> Result<Vec<Wall>, String> {
    let n = points.len();
    let count = if closed { n } else { n - 1 };
    let ways: Vec<Point> = (0..count)
        .map(|i| sub(points[(i + 1) % n], points[i]))
        .collect();
    if thickness <= 0.0 || ways.iter().any(|w| length(*w) < tolerance::LENGTH) {
        return Err("core.topology.bad_line".into());
    }
    let ways: Vec<Point> = ways.into_iter().map(unit).collect();
    // The centre lies to the right of a line that is the wall's left face.
    let shift = match side {
        Side::Centre => 0.0,
        Side::Left => -thickness / 2.0,
        Side::Right => thickness / 2.0,
    };
    let moved = |i: usize, p: Point| along(p, left(ways[i]), shift);
    let corner = |i: usize| {
        let p = points[i];
        if !closed && (i == 0 || i == n - 1) {
            return moved(i.min(count - 1), p);
        }
        let before = (i + count - 1) % count;
        let after = i % count;
        meet(moved(before, p), ways[before], moved(after, p), ways[after])
            .unwrap_or_else(|| moved(after, p))
    };
    Ok((0..count)
        .map(|i| Wall {
            id: format!("{name}{}", i + 1),
            a: corner(i),
            b: corner((i + 1) % n),
            thickness,
        })
        .collect())
}

/// Closes a chain whose last point misses its first by no more than `within`; otherwise says by
/// how much it misses. A chain is never bent to close without being asked.
///
/// # Errors
/// The distance missed, in metres.
pub fn close(points: &[Point], within: f64) -> Result<Vec<Point>, f64> {
    let missed = length(sub(points[points.len() - 1], points[0]));
    if missed > within {
        return Err(missed);
    }
    Ok(points[..points.len() - 1].to_vec())
}

struct Piece {
    a: usize,
    b: usize,
    way: Point,
    half: f64,
}

/// Points nearer than the length tolerance are one: looked up by a grid.
#[derive(Default)]
struct Nodes {
    at: Vec<Point>,
    grid: HashMap<(i64, i64), Vec<usize>>,
}

const CELL: f64 = 1e-3;

impl Nodes {
    fn cell(p: Point) -> (i64, i64) {
        ((p[0] / CELL).floor() as i64, (p[1] / CELL).floor() as i64)
    }

    fn of(&mut self, p: Point) -> usize {
        let (x, y) = Self::cell(p);
        for i in x - 1..=x + 1 {
            for j in y - 1..=y + 1 {
                if let Some(held) = self.grid.get(&(i, j))
                    && let Some(k) = held
                        .iter()
                        .find(|k| length(sub(self.at[**k], p)) < tolerance::LENGTH)
                {
                    return *k;
                }
            }
        }
        self.at.push(p);
        self.grid.entry((x, y)).or_default().push(self.at.len() - 1);
        self.at.len() - 1
    }
}

/// Cuts every wall where another meets or crosses it.
fn pieces(walls: &[Wall], nodes: &mut Nodes) -> Vec<Piece> {
    let mut found = Vec::new();
    for (i, w) in walls.iter().enumerate() {
        let run = sub(w.b, w.a);
        let long = length(run);
        let d = unit(run);
        let mut cuts = vec![0.0, long];
        for (j, o) in walls.iter().enumerate() {
            if i == j || apart(w, o) {
                continue;
            }
            for p in [o.a, o.b] {
                let r = sub(p, w.a);
                if cross(d, r).abs() < tolerance::LENGTH {
                    cuts.push(dot(d, r));
                }
            }
            let e = sub(o.b, o.a);
            if let Some(p) = meet(w.a, d, o.a, unit(e)) {
                let t = dot(sub(p, o.a), unit(e));
                if t > 0.0 && t < length(e) {
                    cuts.push(dot(d, sub(p, w.a)));
                }
            }
        }
        cuts.retain(|t| *t >= 0.0 && *t <= long);
        cuts.sort_by(f64::total_cmp);
        cuts.dedup_by(|a, b| (*a - *b).abs() < tolerance::LENGTH);
        for t in cuts.windows(2) {
            let (a, b) = (nodes.of(along(w.a, d, t[0])), nodes.of(along(w.a, d, t[1])));
            if a != b {
                found.push(Piece {
                    a,
                    b,
                    way: d,
                    half: w.thickness / 2.0,
                });
            }
        }
    }
    found
}

/// True when the boxes round two centre lines do not touch.
fn apart(a: &Wall, b: &Wall) -> bool {
    (0..2).any(|k| {
        a.a[k].max(a.b[k]) + tolerance::LENGTH < b.a[k].min(b.b[k])
            || b.a[k].max(b.b[k]) + tolerance::LENGTH < a.a[k].min(a.b[k])
    })
}

/// Directions in turning order from east, without an angle, so that every computer agrees.
fn turning(a: Point, b: Point) -> std::cmp::Ordering {
    let lower = |p: Point| p[1] < 0.0 || (p[1] == 0.0 && p[0] < 0.0);
    lower(a)
        .cmp(&lower(b))
        .then_with(|| 0.0_f64.total_cmp(&cross(a, b)))
}

/// The plan of these walls.
///
/// # Errors
/// `core.topology.bad_line` for a wall without length or thickness.
pub fn plan(walls: &[Wall]) -> Result<Plan, String> {
    let bad = |w: &Wall| !(w.thickness > 0.0 && length(sub(w.b, w.a)) >= tolerance::LENGTH);
    if walls.iter().any(bad) {
        return Err("core.topology.bad_line".into());
    }
    let mut nodes = Nodes::default();
    let pieces = pieces(walls, &mut nodes);
    // Half 2i runs along piece i, half 2i + 1 back; the room lies on the left of a half.
    let from = |h: usize| {
        if h.is_multiple_of(2) {
            pieces[h / 2].a
        } else {
            pieces[h / 2].b
        }
    };
    let way = |h: usize| {
        let d = pieces[h / 2].way;
        if h.is_multiple_of(2) {
            d
        } else {
            [-d[0], -d[1]]
        }
    };
    let mut out: Vec<Vec<usize>> = vec![Vec::new(); nodes.at.len()];
    for h in 0..pieces.len() * 2 {
        out[from(h)].push(h);
    }
    let mut place = vec![0; pieces.len() * 2];
    for around in &mut out {
        around.sort_by(|a, b| turning(way(*a), way(*b)));
        for (i, h) in around.iter().enumerate() {
            place[*h] = i;
        }
    }
    let next = |h: usize| {
        let back = h ^ 1;
        let around = &out[from(back)];
        around[(place[back] + around.len() - 1) % around.len()]
    };
    let mut seen = vec![false; pieces.len() * 2];
    let mut found = Plan {
        rooms: Vec::new(),
        outlines: Vec::new(),
    };
    for start in 0..pieces.len() * 2 {
        if seen[start] {
            continue;
        }
        let (mut h, mut faces, mut lines) = (start, Vec::new(), Vec::new());
        loop {
            seen[h] = true;
            let n = next(h);
            let at = nodes.at[from(n)];
            lines.push(at);
            corner(
                at,
                (way(h), pieces[h / 2].half),
                (way(n), pieces[n / 2].half),
                &mut faces,
            );
            h = n;
            if h == start {
                break;
            }
        }
        if area(&lines) > tolerance::AREA {
            found.rooms.push(faces);
        } else {
            faces.reverse();
            found.outlines.push(faces);
        }
    }
    Ok(found)
}

/// Where the left faces of a piece that arrives and of the one that leaves meet.
fn corner(at: Point, came: (Point, f64), goes: (Point, f64), into: &mut Vec<Point>) {
    let p = along(at, left(came.0), came.1);
    let q = along(at, left(goes.0), goes.1);
    match meet(p, came.0, q, goes.0) {
        // A sharp corner is cut across, as the offsets of the core do.
        Some(m)
            if cross(came.0, goes.0) > 0.0
                || length(sub(m, at)) <= tolerance::MITRE_LIMIT * came.1.max(goes.1) =>
        {
            into.push(m);
        }
        _ => {
            into.push(p);
            if length(sub(p, q)) > tolerance::LENGTH {
                into.push(q);
            }
        }
    }
}

/// The room of `after` that each room of `before` has become: the one it covers most. Of two
/// rooms that became one, the larger keeps it and the other is gone (`None`).
///
/// # Errors
/// A message of the geometry layer.
pub fn follow(before: &[Vec<Point>], after: &[Vec<Point>]) -> Result<Vec<Option<usize>>, String> {
    let shape = |p: &Vec<Point>| {
        let corners = p.iter().map(|q| Vertex::line(q[0], q[1])).collect();
        Shape::new(vec![Region::new(Outline::new(corners), Vec::new())]).map_err(|e| e.to_string())
    };
    let new: Vec<Shape> = after.iter().map(shape).collect::<Result<_, _>>()?;
    let mut claims = Vec::new();
    for (i, b) in before.iter().enumerate() {
        let old = shape(b)?;
        for (j, n) in new.iter().enumerate() {
            let both = geom2d::intersection(&old, n).map_err(|e| e.to_string())?;
            let common = geom2d::area(&both);
            if common > tolerance::AREA {
                claims.push((common, i, j));
            }
        }
    }
    claims.sort_by(|a, b| b.0.total_cmp(&a.0));
    let mut kept = vec![None; before.len()];
    for (_, i, j) in claims {
        if kept[i].is_none() && !kept.contains(&Some(j)) {
            kept[i] = Some(j);
        }
    }
    Ok(kept)
}

/// Cuts a wall in two at `at` from its first end. A door goes to the part it stands in.
///
/// # Errors
/// When a door stands across the cut.
pub fn split(wall: &Wall, at: f64, doors: &[Door]) -> Result<([Wall; 2], Vec<Door>), String> {
    let middle = along(wall.a, unit(sub(wall.b, wall.a)), at);
    let parts = [
        Wall {
            id: format!("{}a", wall.id),
            b: middle,
            ..wall.clone()
        },
        Wall {
            id: format!("{}b", wall.id),
            a: middle,
            ..wall.clone()
        },
    ];
    let mut moved = Vec::new();
    for d in doors {
        let mut d = d.clone();
        if d.wall == wall.id {
            if d.from < at && d.from + d.width > at {
                return Err("core.topology.door_across_cut".into());
            }
            let second = d.from >= at;
            d.wall.clone_from(&parts[usize::from(second)].id);
            d.from -= if second { at } else { 0.0 };
        }
        moved.push(d);
    }
    Ok((parts, moved))
}

/// Takes a wall away, with the doors in it: what stays, and the doors that went.
#[must_use]
pub fn delete(walls: &[Wall], doors: &[Door], id: &str) -> (Vec<Wall>, Vec<Door>, Vec<Door>) {
    let stays = walls.iter().filter(|w| w.id != id).cloned().collect();
    let (gone, kept) = doors.iter().cloned().partition(|d| d.wall == id);
    (stays, kept, gone)
}

/// A row of square rooms that share their walls: about `count` walls, for the bench. The first
/// wall is one between two rooms, moved by `by`.
#[must_use]
pub fn grid(count: usize, by: f64) -> Vec<Wall> {
    // A grid of n by n rooms, each side of a room a wall of its own, has 2n(n + 1) walls.
    let n = (1..).find(|n| 2 * n * (n + 1) >= count).unwrap_or(1);
    let mut walls = Vec::new();
    let at = |i: usize| i as f64 * 4.0;
    for i in 0..=n {
        for j in 0..n {
            let lines = [
                ([at(j), at(i)], [at(j + 1), at(i)]),
                ([at(i), at(j)], [at(i), at(j + 1)]),
            ];
            for (a, b) in lines {
                walls.push(Wall {
                    id: walls.len().to_string(),
                    a,
                    b,
                    thickness: 0.115,
                });
            }
        }
    }
    let inner = walls
        .iter()
        .position(|w| w.a[0] == w.b[0] && w.a[0] == 4.0)
        .unwrap_or(0);
    walls[inner].a[0] += by;
    walls[inner].b[0] += by;
    walls.truncate(count.max(1));
    walls
}

#[cfg(target_arch = "wasm32")]
mod page {
    use super::{Point, Side, Wall, area, chain, close, grid, plan};
    use serde::Deserialize;
    use serde_json::json;
    use wasm_bindgen::prelude::wasm_bindgen;

    #[derive(Deserialize)]
    struct Line {
        points: Vec<Point>,
        closed: bool,
        thickness: f64,
        side: Side,
    }

    /// The plan of the lines drawn on the page, with each room's clear size.
    #[wasm_bindgen]
    pub fn draw(lines: &str) -> String {
        let work = || -> Result<String, String> {
            let lines: Vec<Line> = serde_json::from_str(lines).map_err(|e| e.to_string())?;
            let mut walls: Vec<Wall> = Vec::new();
            for (i, l) in lines.iter().enumerate() {
                walls.extend(chain(
                    &l.points,
                    l.closed,
                    l.thickness,
                    l.side,
                    &format!("{i}-"),
                )?);
            }
            let p = plan(&walls)?;
            let sizes: Vec<_> = p
                .rooms
                .iter()
                .map(|r| {
                    let span = |k: usize| {
                        let v = r.iter().map(|q| q[k]);
                        v.clone().fold(f64::MIN, f64::max) - v.fold(f64::MAX, f64::min)
                    };
                    json!({ "area": area(r), "width": span(0), "depth": span(1) })
                })
                .collect();
            Ok(json!({ "plan": p, "sizes": sizes }).to_string())
        };
        work().unwrap_or_else(|e| json!({ "error": e }).to_string())
    }

    /// Whether a chain closes: its points, or by how much it misses.
    #[wasm_bindgen]
    pub fn closes(points: &str, within: f64) -> String {
        match serde_json::from_str::<Vec<Point>>(points) {
            Ok(p) => match close(&p, within) {
                Ok(points) => json!({ "points": points }).to_string(),
                Err(missed) => json!({ "missed": missed }).to_string(),
            },
            Err(e) => json!({ "error": e.to_string() }).to_string(),
        }
    }

    /// One edit of the bench: every joint and room of `count` walls after one wall moved.
    #[wasm_bindgen]
    pub fn edit(count: usize, by: f64) -> usize {
        plan(&grid(count, by)).map_or(0, |p| p.rooms.len())
    }
}
