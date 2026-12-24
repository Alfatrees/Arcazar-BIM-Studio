//! Our own packer, a trial of B0.16. Reads one case on standard input and writes an answer.
//!
//! It starts from rooms thrown on the floor and improves them by small changes (a wall moved, a
//! room moved, two rooms exchanged), taking a worse layout now and then, less and less often.
//! Everything is counted in whole steps of the grid, and the chances come from a seed, so the
//! same case gives the same answer on every computer.

use std::io::Read;

use serde::Deserialize;
use serde_json::json;

const DOOR: i64 = 900;
const AREA_BAND: i64 = 10;
const STARTS: u64 = 6;
/// The work before it gives up: comparisons of two rooms, a fixed count and no clock.
const WORK: [u64; 2] = [500_000_000, 2_400_000_000];
const MANY_ROOMS: usize = 20;

#[derive(Deserialize)]
struct Room {
    id: String,
    area: f64,
    least_side: i64,
    longest_ratio: Option<f64>,
    outside: bool,
    through: bool,
    entry: bool,
    pinned: Option<[i64; 4]>,
}

#[derive(Deserialize)]
struct Pair {
    a: String,
    b: String,
    need: String,
}

#[derive(Deserialize)]
struct Case {
    step: i64,
    outline: Vec<[i64; 2]>,
    entrance: Option<String>,
    blind: Vec<String>,
    rooms: Vec<Room>,
    adjacent: Vec<Pair>,
    seed: u64,
}

#[derive(Clone, Copy, PartialEq)]
struct Box4 {
    x0: i64,
    y0: i64,
    x1: i64,
    y1: i64,
}

impl Box4 {
    fn area(self) -> i64 {
        (self.x1 - self.x0) * (self.y1 - self.y0)
    }
}

struct Side {
    upright: bool,
    at: i64,
    from: i64,
    to: i64,
    way: &'static str,
}

/// The brief in steps of the grid.
struct Brief {
    width: i64,
    depth: i64,
    door: i64,
    /// Parts of the bounding box that are not floor.
    voids: Vec<Box4>,
    sides: Vec<Side>,
    entrance: Option<String>,
    blind: Vec<String>,
    least: Vec<i64>,
    ratio: Vec<Option<f64>>,
    low: Vec<i64>,
    high: Vec<i64>,
    outside: Vec<bool>,
    through: Vec<bool>,
    entry: Vec<bool>,
    pinned: Vec<Option<Box4>>,
    pairs: Vec<(usize, usize, bool)>,
}

/// Chances from a seed (splitmix64).
struct Chance(u64);

impl Chance {
    fn next(&mut self) -> u64 {
        self.0 = self.0.wrapping_add(0x9E37_79B9_7F4A_7C15);
        let mut z = self.0;
        z = (z ^ (z >> 30)).wrapping_mul(0xBF58_476D_1CE4_E5B9);
        z = (z ^ (z >> 27)).wrapping_mul(0x94D0_49BB_1331_11EB);
        z ^ (z >> 31)
    }

    fn below(&mut self, n: i64) -> i64 {
        (self.next() % n.max(1) as u64) as i64
    }

    fn between(&mut self, a: i64, b: i64) -> i64 {
        a + self.below(b - a + 1)
    }

    /// About how much worse a change may be, in hundredths of the warmth: 69 for each halving of
    /// the chance. Whole numbers, so that every computer agrees.
    fn grace(&mut self) -> i64 {
        let r = self.next();
        i64::from(r.leading_zeros()) * 69 + (r & 63) as i64
    }
}

fn overlap(a0: i64, a1: i64, b0: i64, b1: i64) -> i64 {
    a1.min(b1) - a0.max(b0)
}

fn read(case: &Case) -> Brief {
    let s = case.step;
    let points: Vec<[i64; 2]> = case.outline.iter().map(|p| [p[0] / s, p[1] / s]).collect();
    let width = points.iter().map(|p| p[0]).max().unwrap_or(0);
    let depth = points.iter().map(|p| p[1]).max().unwrap_or(0);
    let sides: Vec<Side> = (0..points.len())
        .map(|i| {
            let (a, b) = (points[i], points[(i + 1) % points.len()]);
            let upright = a[0] == b[0];
            let (p, q) = if upright { (a[1], b[1]) } else { (a[0], b[0]) };
            Side {
                upright,
                at: if upright { a[0] } else { a[1] },
                from: p.min(q),
                to: p.max(q),
                way: match (upright, q > p) {
                    (false, true) => "south",
                    (false, false) => "north",
                    (true, true) => "east",
                    (true, false) => "west",
                },
            }
        })
        .collect();
    let cuts = |k: usize| {
        let mut v: Vec<i64> = points.iter().map(|p| p[k]).collect();
        v.sort_unstable();
        v.dedup();
        v
    };
    let mut voids = Vec::new();
    for x in cuts(0).windows(2) {
        for y in cuts(1).windows(2) {
            let crossings = sides
                .iter()
                .filter(|e| e.upright && e.at >= x[1] && e.from <= y[0] && e.to >= y[1])
                .count();
            if crossings % 2 == 0 {
                voids.push(Box4 {
                    x0: x[0],
                    y0: y[0],
                    x1: x[1],
                    y1: y[1],
                });
            }
        }
    }
    let index = |id: &str| case.rooms.iter().position(|r| r.id == id);
    let cells = |r: &Room, per_cent: i64| r.area * 1e6 * per_cent as f64 / 100.0 / (s * s) as f64;
    Brief {
        width,
        depth,
        door: (DOOR + s - 1) / s,
        voids,
        sides,
        entrance: case.entrance.clone(),
        blind: case.blind.clone(),
        least: case
            .rooms
            .iter()
            .map(|r| (r.least_side + s - 1) / s)
            .collect(),
        ratio: case.rooms.iter().map(|r| r.longest_ratio).collect(),
        low: case
            .rooms
            .iter()
            .map(|r| cells(r, 100 - AREA_BAND).ceil() as i64)
            .collect(),
        high: case
            .rooms
            .iter()
            .map(|r| cells(r, 100 + AREA_BAND).floor() as i64)
            .collect(),
        outside: case.rooms.iter().map(|r| r.outside).collect(),
        through: case.rooms.iter().map(|r| r.through).collect(),
        entry: case.rooms.iter().map(|r| r.entry).collect(),
        pinned: case
            .rooms
            .iter()
            .map(|r| {
                r.pinned.map(|p| Box4 {
                    x0: p[0] / s,
                    y0: p[1] / s,
                    x1: (p[0] + p[2]) / s,
                    y1: (p[1] + p[3]) / s,
                })
            })
            .collect(),
        pairs: case
            .adjacent
            .iter()
            .filter_map(|p| Some((index(&p.a)?, index(&p.b)?, p.need == "required")))
            .collect(),
    }
}

/// How far two rooms are from sharing a wall a door wide, in steps; 0 when they do.
fn to_touch(a: Box4, b: Box4, door: i64) -> i64 {
    let x = overlap(a.x0, a.x1, b.x0, b.x1);
    let y = overlap(a.y0, a.y1, b.y0, b.y1);
    // Side by side along x (a gap of -x and a shared wall of y), or one above the other.
    (x.abs() + (door - y).max(0)).min(y.abs() + (door - x).max(0))
}

/// How far a room is from having `length` of its edge on a side of the outline.
fn to_side(r: Box4, side: &Side, length: i64) -> i64 {
    let (edge, along) = match side.way {
        "south" => (r.y0, overlap(r.x0, r.x1, side.from, side.to)),
        "north" => (r.y1, overlap(r.x0, r.x1, side.from, side.to)),
        "west" => (r.x0, overlap(r.y0, r.y1, side.from, side.to)),
        _ => (r.x1, overlap(r.y0, r.y1, side.from, side.to)),
    };
    (edge - side.at).abs() + (length - along).max(0)
}

impl Brief {
    /// What a room by itself breaks, and what it breaks with the outline.
    fn alone(&self, i: usize, r: Box4) -> i64 {
        let (w, d, area) = (r.x1 - r.x0, r.y1 - r.y0, r.area());
        let mut cost = (self.low[i] - area).max(area - self.high[i]).max(0);
        cost += 40 * (self.least[i] - w.min(d)).max(0);
        if let Some(q) = self.ratio[i] {
            cost += 20 * (w.max(d) - (q * w.min(d) as f64).floor() as i64).max(0);
        }
        for v in &self.voids {
            cost += 2 * covered(r, *v);
        }
        if self.outside[i] {
            let open = self
                .sides
                .iter()
                .filter(|s| !self.blind.iter().any(|b| b == s.way));
            cost += 20 * open.map(|s| to_side(r, s, 1)).min().unwrap_or(0);
        }
        if let (true, Some(way)) = (self.entry[i], &self.entrance) {
            let front = self.sides.iter().filter(|s| s.way == way);
            cost += 20 * front.map(|s| to_side(r, s, self.door)).min().unwrap_or(0);
        }
        cost
    }

    /// What one layout breaks: (the brief, the wishes).
    fn cost(&self, rooms: &[Box4]) -> (i64, i64) {
        let n = rooms.len();
        let mut hard = 0;
        for i in 0..n {
            hard += self.alone(i, rooms[i]);
            for j in i + 1..n {
                hard += 2 * covered(rooms[i], rooms[j]);
            }
        }
        let mut soft = 0;
        for &(a, b, required) in &self.pairs {
            let far = to_touch(rooms[a], rooms[b], self.door);
            if required {
                hard += 20 * far;
            } else {
                soft += far.min(40);
            }
        }
        (hard + 25 * self.cut_off(rooms), soft)
    }

    /// How far the rooms that no one can walk to are from a room one may pass through.
    fn cut_off(&self, rooms: &[Box4]) -> i64 {
        let n = rooms.len();
        let mut reached = self.entry.clone();
        let mut queue: Vec<usize> = (0..n).filter(|i| reached[*i]).collect();
        let passes = |i: usize, j: usize| {
            self.through[i]
                || self
                    .pairs
                    .iter()
                    .any(|&(a, b, r)| r && ((a, b) == (i, j) || (b, a) == (i, j)))
        };
        while let Some(i) = queue.pop() {
            for j in 0..n {
                if !reached[j] && passes(i, j) && to_touch(rooms[i], rooms[j], self.door) == 0 {
                    reached[j] = true;
                    queue.push(j);
                }
            }
        }
        (0..n)
            .filter(|j| !reached[*j])
            .map(|j| {
                (0..n)
                    .filter(|i| reached[*i] && passes(*i, j))
                    .map(|i| to_touch(rooms[i], rooms[j], self.door))
                    .min()
                    .unwrap_or(20)
                    .min(60)
            })
            .sum()
    }

    fn fits(&self, i: usize, r: Box4) -> bool {
        r.x0 >= 0
            && r.y0 >= 0
            && r.x1 <= self.width
            && r.y1 <= self.depth
            && r.x1 - r.x0 >= self.least[i].min(4)
            && r.y1 - r.y0 >= self.least[i].min(4)
    }

    /// A room of about its area, somewhere on the floor.
    fn thrown(&self, i: usize, by: &mut Chance) -> Box4 {
        if let Some(p) = self.pinned[i] {
            return p;
        }
        let (w, d) = self.shape(i, by);
        let x0 = by.between(0, self.width - w);
        let y0 = by.between(0, self.depth - d);
        Box4 {
            x0,
            y0,
            x1: x0 + w,
            y1: y0 + d,
        }
    }

    /// A width and a depth that keep the room's area, its least side and its ratio.
    fn shape(&self, i: usize, by: &mut Chance) -> (i64, i64) {
        let middle = (self.low[i] + self.high[i]) / 2;
        let longest = self.width.max(self.depth);
        for _ in 0..50 {
            let w = by.between(
                self.least[i],
                longest
                    .min(middle / self.least[i].max(1))
                    .max(self.least[i]),
            );
            let d = (middle + w / 2) / w;
            let whole = Box4 {
                x0: 0,
                y0: 0,
                x1: w,
                y1: d,
            };
            let square = self.ratio[i].is_none_or(|q| w.max(d) as f64 <= q * w.min(d) as f64);
            if square && d >= self.least[i] && self.fits(i, whole) {
                return (w, d);
            }
        }
        let w = self.least[i].min(self.width);
        (w, (middle / w).clamp(1, self.depth))
    }
}

fn covered(a: Box4, b: Box4) -> i64 {
    overlap(a.x0, a.x1, b.x0, b.x1).max(0) * overlap(a.y0, a.y1, b.y0, b.y1).max(0)
}

/// Moves the wall of `r` named by `edge` to `at`.
fn wall_to(r: &mut Box4, edge: i64, at: i64) {
    match edge {
        0 => r.x0 = at,
        1 => r.x1 = at,
        2 => r.y0 = at,
        _ => r.y1 = at,
    }
}

fn wall(r: Box4, edge: i64) -> i64 {
    [r.x0, r.x1, r.y0, r.y1][edge as usize]
}

/// Changes a few rooms; false when the change leaves the floor.
fn change(b: &Brief, rooms: &mut [Box4], free: &[usize], reach: i64, by: &mut Chance) -> bool {
    let i = free[by.below(free.len() as i64) as usize];
    let other = by.below(rooms.len() as i64) as usize;
    let old = rooms[i];
    match by.below(100) {
        // One wall, by a little or to another room's wall.
        0..30 => {
            let edge = by.below(4);
            let at = if by.below(2) == 0 {
                wall(old, edge) + by.between(-reach, reach)
            } else {
                wall(
                    rooms[other],
                    if edge < 2 {
                        by.below(2)
                    } else {
                        2 + by.below(2)
                    },
                )
            };
            wall_to(&mut rooms[i], edge, at);
        }
        // One wall with every wall that stands on the same line and touches it.
        30..55 => {
            let edge = by.below(4);
            let (line, by_x) = (wall(old, edge), edge < 2);
            let to = line + by.between(-reach, reach);
            let near = |r: &Box4| {
                if by_x {
                    overlap(r.y0, r.y1, old.y0, old.y1) > 0
                } else {
                    overlap(r.x0, r.x1, old.x0, old.x1) > 0
                }
            };
            let edges = if by_x { [0, 1] } else { [2, 3] };
            for &k in free {
                if near(&rooms[k]) {
                    for e in edges {
                        if wall(rooms[k], e) == line {
                            wall_to(&mut rooms[k], e, to);
                        }
                    }
                    if !b.fits(k, rooms[k]) {
                        return false;
                    }
                }
            }
        }
        // The whole room, by a little.
        55..70 => {
            let (dx, dy) = (by.between(-reach, reach), by.between(-reach, reach));
            let r = &mut rooms[i];
            (r.x0, r.x1, r.y0, r.y1) = (r.x0 + dx, r.x1 + dx, r.y0 + dy, r.y1 + dy);
        }
        // The room against another room or the outline, in a new shape at times.
        70..85 => {
            let (w, d) = if by.below(2) == 0 {
                (old.x1 - old.x0, old.y1 - old.y0)
            } else {
                b.shape(i, by)
            };
            let o = rooms[other];
            let (x0, y0) = match by.below(4) {
                0 => (o.x1, if by.below(2) == 0 { o.y0 } else { o.y1 - d }),
                1 => (o.x0 - w, if by.below(2) == 0 { o.y0 } else { o.y1 - d }),
                2 => (if by.below(2) == 0 { o.x0 } else { o.x1 - w }, o.y1),
                _ => (if by.below(2) == 0 { o.x0 } else { o.x1 - w }, o.y0 - d),
            };
            rooms[i] = Box4 {
                x0,
                y0,
                x1: x0 + w,
                y1: y0 + d,
            };
        }
        // Two rooms change places.
        85..97 => {
            if b.pinned[other].is_some() || other == i {
                return false;
            }
            rooms.swap(i, other);
            if !b.fits(other, rooms[other]) {
                return false;
            }
        }
        _ => rooms[i] = b.thrown(i, by),
    }
    b.fits(i, rooms[i])
}

fn propose(b: &Brief, seed: u64) -> Option<Vec<Box4>> {
    let n = b.least.len();
    let free: Vec<usize> = (0..n).filter(|i| b.pinned[*i].is_none()).collect();
    let mut best: Option<(i64, Vec<Box4>)> = None;
    let changes = WORK[usize::from(n > MANY_ROOMS)] / (n * n) as u64 / STARTS;
    for start in 0..STARTS {
        let mut by = Chance(seed.wrapping_mul(1_000_003).wrapping_add(start));
        let mut rooms: Vec<Box4> = (0..n).map(|i| b.thrown(i, &mut by)).collect();
        let (mut hard, mut soft) = b.cost(&rooms);
        let mut trial = rooms.clone();
        for step in 0..changes {
            let left = 1.0 - step as f64 / changes as f64;
            let warmth = (400.0 * left * left * left) as i64 + 2;
            let reach = 1 + (20.0 * left) as i64;
            trial.copy_from_slice(&rooms);
            if !change(b, &mut trial, &free, reach, &mut by) {
                continue;
            }
            let (h, s) = b.cost(&trial);
            if (h + s) - (hard + soft) > warmth * by.grace() / 100 {
                continue;
            }
            rooms.copy_from_slice(&trial);
            (hard, soft) = (h, s);
            if hard == 0 && best.as_ref().is_none_or(|(old, _)| soft < *old) {
                best = Some((soft, rooms.clone()));
                if soft == 0 {
                    return best.map(|(_, r)| r);
                }
            }
        }
    }
    best.map(|(_, r)| r)
}

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let mut text = String::new();
    std::io::stdin().read_to_string(&mut text)?;
    let case: Case = serde_json::from_str(&text)?;
    let brief = read(&case);
    let answer = match propose(&brief, case.seed) {
        Some(found) => json!({
            "state": "found",
            "rooms": case.rooms.iter().zip(found).map(|(r, b)| json!({
                "id": r.id,
                "x": b.x0 * case.step,
                "y": b.y0 * case.step,
                "w": (b.x1 - b.x0) * case.step,
                "d": (b.y1 - b.y0) * case.step,
            })).collect::<Vec<_>>(),
        }),
        None => json!({ "state": "gave_up", "rooms": [] }),
    };
    println!("{answer}");
    Ok(())
}
