//! The search behind `massing.propose`: the largest equal rectangles, in rows, that lie inside
//! a shape. It works on the shape's sides as straight lines, which makes a trial cheap; the
//! caller checks the answer by the rules themselves.

use geom2d::{Point2, Shape, math, tolerance};
use model::{ErrorCode, ModelError};

/// Arcs are read as chords no further than this from them, m.
const SAGITTA: f64 = 0.01;
/// The shortest side worth proposing, m.
pub(super) const LEAST_SIDE: f64 = 3.0;
/// Width over depth, tried from the squarest on.
const RATIOS: [f64; 13] = [
    1.0,
    1.25,
    0.8,
    1.5,
    2.0 / 3.0,
    2.0,
    0.5,
    2.5,
    0.4,
    3.0,
    1.0 / 3.0,
    4.0,
    0.25,
];
/// First positions tried along each side of the shape's extent; the best are then refined.
const STEPS: u32 = 8;
/// How many of the best first positions are refined.
const SEEDS: usize = 3;
/// Directions tried: the longest side's, then other sides'.
const DIRECTIONS: usize = 3;
/// The finest step of the refinement, m.
const FINEST: f64 = 0.01;

/// The shape's sides in axes along one of them.
pub(super) struct Frame {
    /// The angle of the first axis, radians.
    pub(super) turn: f64,
    /// Whether the first axis runs along the shape's longest side.
    pub(super) longest: bool,
    cos: f64,
    sin: f64,
    sides: Vec<[f64; 4]>,
}

impl Frame {
    /// The axes to try for a shape: along its longest straight side first.
    pub(super) fn all(shape: &Shape) -> Result<Vec<Self>, ModelError> {
        let flat = geom2d::flatten(shape, SAGITTA)
            .map_err(|e| ModelError::new(ErrorCode::InvalidArgument, e.message))?;
        let mut straight: Vec<(f64, f64)> = shape
            .edges()
            .filter(|e| e.arc().is_none())
            .map(|e| (e.length(), direction(e.start, e.end)))
            .filter(|(l, _)| *l >= LEAST_SIDE)
            .collect();
        if straight.is_empty() {
            straight = flat
                .edges()
                .map(|e| (e.length(), direction(e.start, e.end)))
                .collect();
        }
        straight.sort_by(|a, b| b.0.total_cmp(&a.0));
        let quarter = math::PI / 2.0;
        let mut turns: Vec<f64> = Vec::new();
        for (_, t) in straight {
            // Axes a quarter turn apart are the same axes.
            let apart = |o: &f64| {
                let d = (t - o).rem_euclid(quarter);
                d.min(quarter - d)
            };
            if turns.len() < DIRECTIONS && turns.iter().all(|o| apart(o) > 0.01) {
                turns.push(t);
            }
        }
        Ok(turns
            .into_iter()
            .enumerate()
            .map(|(i, turn)| {
                let (cos, sin) = (math::cos(turn), math::sin(turn));
                let read = |p: Point2| (p.x * cos + p.y * sin, p.y * cos - p.x * sin);
                let sides = flat
                    .edges()
                    .map(|e| {
                        let (a, b) = (read(e.start), read(e.end));
                        [a.0, a.1, b.0, b.1]
                    })
                    .collect();
                Self {
                    turn,
                    longest: i == 0,
                    cos,
                    sin,
                    sides,
                }
            })
            .collect())
    }

    /// A point of these axes in the plan.
    pub(super) fn out(&self, (u, v): (f64, f64)) -> Point2 {
        Point2::new(u * self.cos - v * self.sin, u * self.sin + v * self.cos)
    }

    /// Whether a rectangle lies inside the shape: no side passes through it, and its middle
    /// is inside.
    fn holds(&self, c: (f64, f64), size: (f64, f64)) -> bool {
        let (w, d) = (
            size.0 / 2.0 - tolerance::LENGTH,
            size.1 / 2.0 - tolerance::LENGTH,
        );
        let mut inside = false;
        for [x1, y1, x2, y2] in &self.sides {
            let (x1, y1, x2, y2) = (x1 - c.0, y1 - c.1, x2 - c.0, y2 - c.1);
            if passes(x1, y1, x2, y2, w, d) {
                return false;
            }
            if (y1 > 0.0) != (y2 > 0.0) && x1 + (0.0 - y1) * (x2 - x1) / (y2 - y1) > 0.0 {
                inside = !inside;
            }
        }
        inside
    }

    /// The extent of the shape: its least and greatest corner.
    fn extent(&self) -> ((f64, f64), (f64, f64)) {
        self.sides
            .iter()
            .fold(((f64::MAX, f64::MAX), (f64::MIN, f64::MIN)), |(a, b), s| {
                (
                    (a.0.min(s[0]), a.1.min(s[1])),
                    (b.0.max(s[0]), b.1.max(s[1])),
                )
            })
    }
}

fn direction(a: Point2, b: Point2) -> f64 {
    math::atan2(b.y - a.y, b.x - a.x)
}

/// Whether the line from 1 to 2 passes through the open rectangle of half sides `w` and `d`
/// about the origin.
fn passes(x1: f64, y1: f64, x2: f64, y2: f64, w: f64, d: f64) -> bool {
    if x1.min(x2) >= w || x1.max(x2) <= -w || y1.min(y2) >= d || y1.max(y2) <= -d {
        return false;
    }
    // Apart also when every corner of the rectangle is on one side of the line.
    let (dx, dy) = (x2 - x1, y2 - y1);
    let away = (dx * y1 - dy * x1).abs();
    away < w * dy.abs() + d * dx.abs()
}

/// How many places stand across and along, how many elements fill them, and the space between.
#[derive(Clone, Copy)]
pub(super) struct Rows {
    pub(super) across: u32,
    pub(super) along: u32,
    count: usize,
    gap: f64,
}

/// A layout that fits: the middle of the whole and the size of each element.
#[derive(Clone, Copy)]
pub(super) struct Fit {
    middle: (f64, f64),
    pub(super) size: (f64, f64),
}

impl Fit {
    fn area(&self) -> f64 {
        self.size.0 * self.size.1
    }
}

impl Rows {
    /// The arrangements of `count` elements: every number of rows, with the fewest places that
    /// hold them. Where the places are more than the elements, some stay empty.
    pub(super) fn close(count: u32, gap: f64) -> Vec<Self> {
        let mut all: Vec<Self> = Vec::new();
        for across in 1..=count {
            let along = count.div_ceil(across);
            if all.iter().all(|r| r.along != along) {
                all.push(Self {
                    across,
                    along,
                    count: count as usize,
                    gap,
                });
            }
        }
        // One row along the side first.
        all.reverse();
        all
    }

    /// Arrangements with more empty places, for a shape with a corner taken out: the elements
    /// may turn the corner.
    pub(super) fn loose(count: u32, gap: f64) -> Vec<Self> {
        let close = Self::close(count, gap);
        (2..count)
            .flat_map(|across| (2..=count + 1 - across).map(move |along| (across, along)))
            .filter(|(across, along)| {
                across * along >= count
                    && !close
                        .iter()
                        .any(|r| (r.across, r.along) == (*across, *along))
            })
            .map(|(across, along)| Self {
                across,
                along,
                count: count as usize,
                gap,
            })
            .collect()
    }

    /// The places of the elements: the first that lie inside the shape, or none when too few do.
    pub(super) fn places(self, f: &Frame, fit: &Fit) -> Option<Vec<(f64, f64)>> {
        let place = |i: u32, n: u32, side: f64| {
            (f64::from(i) - (f64::from(n) - 1.0) / 2.0) * (side + self.gap)
        };
        let mut spare = (self.across * self.along) as usize - self.count;
        let mut found = Vec::with_capacity(self.count);
        for j in 0..self.along {
            for i in 0..self.across {
                if found.len() == self.count {
                    return Some(found);
                }
                let c = (
                    fit.middle.0 + place(i, self.across, fit.size.0),
                    fit.middle.1 + place(j, self.along, fit.size.1),
                );
                if f.holds(c, fit.size) {
                    found.push(c);
                } else if spare == 0 {
                    return None;
                } else {
                    spare -= 1;
                }
            }
        }
        (found.len() == self.count).then_some(found)
    }

    fn fits(self, f: &Frame, middle: (f64, f64), size: (f64, f64)) -> bool {
        self.places(f, &Fit { middle, size }).is_some()
    }

    /// The deepest elements of width `w` about `middle`, no larger than `area` each; none when
    /// they are not larger than `than`.
    fn deepest(self, f: &Frame, middle: (f64, f64), w: f64, area: f64, than: f64) -> Option<Fit> {
        if w < LEAST_SIDE {
            return None;
        }
        let most = area / w;
        let fit = |d: f64| Fit {
            middle,
            size: (w, d),
        };
        let least = LEAST_SIDE.max(than / w);
        if most < least || !self.fits(f, middle, (w, least)) {
            return None;
        }
        if self.fits(f, middle, (w, most)) {
            return Some(fit(most));
        }
        let (mut low, mut high) = (least, most);
        while high - low > FINEST / 4.0 {
            let half = f64::midpoint(low, high);
            if self.fits(f, middle, (w, half)) {
                low = half;
            } else {
                high = half;
            }
        }
        Some(fit(low))
    }

    /// The largest layout whose elements are no larger than `area` each: the squarest that
    /// reaches it, else the largest found by moving and reshaping the best first tries.
    pub(super) fn largest(self, f: &Frame, area: f64) -> Option<Fit> {
        let middles = middles(f);
        for ratio in RATIOS {
            let w = math::sqrt(area * ratio);
            let size = (w, area / w);
            if size.0.min(size.1) < LEAST_SIDE {
                continue;
            }
            for middle in &middles {
                if self.fits(f, *middle, size) {
                    return Some(Fit {
                        middle: *middle,
                        size,
                    });
                }
            }
        }
        let (low, high) = f.extent();
        let widest = (high.0 - low.0).min(area / LEAST_SIDE);
        let mut seeds: Vec<Fit> = Vec::new();
        for middle in &middles {
            let mut best: Option<Fit> = None;
            for k in 1..=STEPS {
                let w = LEAST_SIDE + (widest - LEAST_SIDE) * f64::from(k) / f64::from(STEPS);
                let than = best.map_or(0.0, |b| b.area());
                best = self.deepest(f, *middle, w, area, than).or(best);
            }
            seeds.extend(best);
        }
        // The narrowest elements worth proposing, where nothing wider stands anywhere.
        if seeds.is_empty() {
            seeds.extend(
                middles
                    .iter()
                    .filter_map(|m| self.deepest(f, *m, LEAST_SIDE, area, 0.0)),
            );
        }
        seeds.sort_by(|a, b| b.area().total_cmp(&a.area()));
        seeds.truncate(SEEDS);
        let step = (high.0 - low.0).max(high.1 - low.1) / f64::from(STEPS) / 2.0;
        seeds
            .into_iter()
            .map(|s| self.refined(f, s, area, step))
            .reduce(|a, b| if b.area() > a.area() { b } else { a })
    }

    /// Moves and reshapes a layout while it grows, by ever smaller steps.
    fn refined(self, f: &Frame, from: Fit, area: f64, first: f64) -> Fit {
        let mut now = from;
        let mut step = first;
        // Each round grows the area or halves the step; the count is a second stop.
        for _ in 0..400 {
            if step < FINEST || now.area() >= area - tolerance::AREA {
                break;
            }
            let ((u, v), w) = (now.middle, now.size.0);
            let s = step;
            let better = [
                (0.0, 0.0, 2.0 * s),
                (0.0, 0.0, -2.0 * s),
                (s, 0.0, 0.0),
                (-s, 0.0, 0.0),
                (0.0, s, 0.0),
                (0.0, -s, 0.0),
                // One side of the element stays where it is.
                (s, 0.0, 2.0 * s),
                (-s, 0.0, 2.0 * s),
                (s, 0.0, -2.0 * s),
                (-s, 0.0, -2.0 * s),
                (0.0, s, 2.0 * s),
                (0.0, -s, 2.0 * s),
                (0.0, s, -2.0 * s),
                (0.0, -s, -2.0 * s),
            ]
            .into_iter()
            .filter_map(|(du, dv, dw)| {
                self.deepest(
                    f,
                    (u + du, v + dv),
                    w + dw,
                    area,
                    now.area() + tolerance::AREA,
                )
            })
            .reduce(|a, b| if b.area() > a.area() { b } else { a });
            match better {
                Some(b) if b.area() > now.area() + tolerance::AREA => now = b,
                _ => step /= 2.0,
            }
        }
        now
    }
}

/// The first middles tried: the middle of the extent, then a grid over it, nearest first.
fn middles(f: &Frame) -> Vec<(f64, f64)> {
    let (low, high) = f.extent();
    let own = (f64::midpoint(low.0, high.0), f64::midpoint(low.1, high.1));
    let mut all = Vec::new();
    for i in 1..STEPS {
        for j in 1..STEPS {
            let (s, t) = (
                f64::from(i) / f64::from(STEPS),
                f64::from(j) / f64::from(STEPS),
            );
            all.push((low.0 + (high.0 - low.0) * s, low.1 + (high.1 - low.1) * t));
        }
    }
    let from = |p: &(f64, f64)| {
        let (x, y) = (p.0 - own.0, p.1 - own.1);
        x * x + y * y
    };
    all.sort_by(|a, b| from(a).total_cmp(&from(b)));
    all
}
