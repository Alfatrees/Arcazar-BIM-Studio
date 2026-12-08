//! Test support, behind the `testkit` feature: a seeded random generator, random valid
//! shapes (section 8.7 of the specification), and reading of the fixture file
//! `tests/geometry/fixtures.json`. Never part of a product build.

use serde_json::Value;

use crate::math::{self, TAU};
use crate::{Outline, Point2, Region, Shape, Vertex};

/// A small seeded generator (splitmix64). The same seed gives the same numbers in every
/// build, natively and under WebAssembly.
#[derive(Debug, Clone)]
pub struct Rng(u64);

impl Rng {
    /// A generator starting from `seed`.
    #[must_use]
    pub const fn new(seed: u64) -> Self {
        Self(seed)
    }

    /// The next 64 random bits.
    pub fn next_u64(&mut self) -> u64 {
        self.0 = self.0.wrapping_add(0x9E37_79B9_7F4A_7C15);
        let mut z = self.0;
        z = (z ^ (z >> 30)).wrapping_mul(0xBF58_476D_1CE4_E5B9);
        z = (z ^ (z >> 27)).wrapping_mul(0x94D0_49BB_1331_11EB);
        z ^ (z >> 31)
    }

    /// A number from 0 up to, not including, 1.
    pub fn unit(&mut self) -> f64 {
        (self.next_u64() >> 11) as f64 / (1u64 << 53) as f64
    }

    /// A number from `lo` up to `hi`.
    pub fn range(&mut self, lo: f64, hi: f64) -> f64 {
        lo + (hi - lo) * self.unit()
    }

    /// A whole number from `lo` to `hi`, both included.
    pub fn int(&mut self, lo: usize, hi: usize) -> usize {
        lo + (self.next_u64() % (hi - lo + 1) as u64) as usize
    }

    /// True with probability `p`.
    pub fn chance(&mut self, p: f64) -> bool {
        self.unit() < p
    }
}

/// The seed for a random test: the `GEOM_SEED` environment variable if set, otherwise
/// `default`. Printed, so a failing run can be replayed with `GEOM_SEED=<seed>`.
#[must_use]
pub fn seed(test: &str, default: u64) -> u64 {
    let seed = std::env::var("GEOM_SEED")
        .ok()
        .and_then(|s| s.parse().ok())
        .unwrap_or(default);
    println!("{test}: seed {seed} (replay with GEOM_SEED={seed})");
    seed
}

fn star(rng: &mut Rng, centre: Point2, n: usize, r_lo: f64, r_hi: f64, arcs: bool) -> Vec<Vertex> {
    let turn = rng.range(0.0, TAU);
    (0..n)
        .map(|k| {
            let angle = turn + TAU * (k as f64 + 0.5 + 0.4 * (rng.unit() - 0.5)) / n as f64;
            let r = rng.range(r_lo, r_hi);
            let bulge = if arcs && rng.chance(0.3) {
                rng.range(-0.3, 0.3)
            } else {
                0.0
            };
            Vertex::new(
                centre.x + r * math::cos(angle),
                centre.y + r * math::sin(angle),
                bulge,
            )
        })
        .collect()
}

/// A random valid shape about `centre`: a star-shaped outline of 3 to 60 vertices, from 1 m
/// to 200 m across, one in three with a hole, one in five with arc edges.
pub fn random_shape(rng: &mut Rng, centre: Point2) -> Shape {
    random_shape_sized(rng, centre, 1.0, 200.0)
}

/// As [`random_shape`], with the size between `lo` and `hi` metres across.
pub fn random_shape_sized(rng: &mut Rng, centre: Point2, lo: f64, hi: f64) -> Shape {
    loop {
        let size = rng.range(lo, hi);
        let r_max = size / 2.0;
        let n = rng.int(3, 60);
        let arcs = rng.chance(0.2);
        let outer = star(rng, centre, n, 0.4 * r_max, r_max, arcs);
        let mut holes = Vec::new();
        if rng.chance(1.0 / 3.0) {
            let o = Outline::new(outer.clone());
            let clear = o
                .edges()
                .map(|e| e.distance(centre) - e.bulge.abs() * e.chord() / 2.0)
                .fold(f64::INFINITY, f64::min);
            if clear > 0.0 {
                let h = rng.int(3, 8);
                let mut hole = star(rng, centre, h, 0.25 * clear, 0.5 * clear, false);
                hole.reverse();
                holes.push(Outline::new(hole));
            }
        }
        if let Ok(shape) = Shape::from_region(Region::new(Outline::new(outer), holes)) {
            return shape;
        }
    }
}

/// A random point within `spread` metres of `centre`, in each axis.
pub fn random_point(rng: &mut Rng, centre: Point2, spread: f64) -> Point2 {
    Point2::new(
        centre.x + rng.range(-spread, spread),
        centre.y + rng.range(-spread, spread),
    )
}

/// A number from the fixture file: a JSON number, or the strings `"NaN"`, `"Infinity"` and
/// `"-Infinity"`.
///
/// # Errors
///
/// When the value is neither.
pub fn number(v: &Value) -> Result<f64, String> {
    match v {
        Value::Number(n) => n.as_f64().ok_or_else(|| format!("not a number: {v}")),
        Value::String(s) if s == "NaN" => Ok(f64::NAN),
        Value::String(s) if s == "Infinity" => Ok(f64::INFINITY),
        Value::String(s) if s == "-Infinity" => Ok(f64::NEG_INFINITY),
        _ => Err(format!("not a number: {v}")),
    }
}

/// A point `[x, y]` from the fixture file.
///
/// # Errors
///
/// When the value is not a pair of numbers.
pub fn point(v: &Value) -> Result<Point2, String> {
    match v.as_array().map(Vec::as_slice) {
        Some([x, y]) => Ok(Point2::new(number(x)?, number(y)?)),
        _ => Err(format!("not a point: {v}")),
    }
}

fn outline(v: &Value) -> Result<Outline, String> {
    let list = v.as_array().ok_or_else(|| format!("not an outline: {v}"))?;
    let mut out = Vec::with_capacity(list.len());
    for item in list {
        match item.as_array().map(Vec::as_slice) {
            Some([x, y, b]) => out.push(Vertex::new(number(x)?, number(y)?, number(b)?)),
            _ => return Err(format!("not a vertex: {item}")),
        }
    }
    Ok(Outline::new(out))
}

/// A region `{"outer": [...], "holes": [[...], ...]}` from the fixture file. Not checked.
///
/// # Errors
///
/// When the value has not that form.
pub fn region(v: &Value) -> Result<Region, String> {
    let outer = outline(&v["outer"])?;
    let holes = v["holes"]
        .as_array()
        .ok_or_else(|| format!("no holes list: {v}"))?
        .iter()
        .map(outline)
        .collect::<Result<Vec<_>, _>>()?;
    Ok(Region::new(outer, holes))
}

/// The shape named `id` in the fixture file's `shapes` table.
///
/// # Errors
///
/// When there is no such shape, or it is not valid.
pub fn shape(fixtures: &Value, id: &str) -> Result<Shape, String> {
    let list = fixtures["shapes"][id]
        .as_array()
        .ok_or_else(|| format!("no shape {id}"))?;
    let regions = list.iter().map(region).collect::<Result<Vec<_>, _>>()?;
    Shape::new(regions).map_err(|e| format!("shape {id}: {e}"))
}

/// The fixture file, parsed.
///
/// # Errors
///
/// When the text is not JSON.
pub fn parse(text: &str) -> Result<Value, String> {
    serde_json::from_str(text).map_err(|e| e.to_string())
}

/// Random bad input, numbers that are not finite included, through every public function.
/// Used by the short run of `tests/invalid.rs` and the long run of `tests/fuzz.rs` (V10).
pub fn hammer(rng: &mut Rng) {
    use crate::Join;
    let special = [
        f64::NAN,
        f64::INFINITY,
        f64::NEG_INFINITY,
        0.0,
        -0.0,
        1e300,
        -1e300,
        1e-300,
        1e7,
        5.0,
    ];
    let num = |rng: &mut Rng| {
        if rng.chance(0.1) {
            special[rng.int(0, special.len() - 1)]
        } else {
            rng.range(-50.0, 50.0)
        }
    };
    let n = rng.int(0, 12);
    let vertices: Vec<Vertex> = (0..n)
        .map(|_| {
            let bulge = if rng.chance(0.3) {
                num(rng) / 50.0
            } else {
                0.0
            };
            Vertex::new(num(rng), num(rng), bulge)
        })
        .collect();
    let holes = if rng.chance(0.3) {
        let m = rng.int(0, 5);
        vec![Outline::new(
            (0..m).map(|_| Vertex::line(num(rng), num(rng))).collect(),
        )]
    } else {
        vec![]
    };
    let region = Region::new(Outline::new(vertices), holes);
    let _ = crate::validate(&region);
    let _ = crate::normalise(&region);
    let distances: Vec<f64> = (0..region.outer().len()).map(|_| num(rng)).collect();
    let join = if rng.chance(0.5) {
        Join::Mitre
    } else {
        Join::Round
    };
    let _ = crate::offset_per_edge(&region, &distances);
    let open = crate::Polyline::new(region.outer().vertices().to_vec(), false);
    let segments = open.segment_count();
    let _ = crate::offset_polyline(&open, &distances[..segments.min(distances.len())]);
    // Closed too (review finding A5): the same vertices, one more segment.
    let closed = crate::Polyline::new(region.outer().vertices().to_vec(), true);
    let segments = closed.segment_count();
    let _ = crate::offset_polyline(&closed, &distances[..segments.min(distances.len())]);
    let Ok(shape) = Shape::from_region(region) else {
        return;
    };
    let x = num(rng).clamp(-60.0, 60.0);
    let other = random_shape_sized(
        rng,
        Point2::new(if x.is_nan() { 0.0 } else { x }, 0.0),
        1.0,
        100.0,
    );
    let p = Point2::new(num(rng), num(rng));
    let _ = crate::area(&shape);
    let _ = crate::perimeter(&shape);
    let _ = crate::centroid(&shape);
    let _ = crate::bounds(&shape);
    let _ = crate::contains_point(&shape, p);
    let _ = crate::contains_shape(&shape, &other);
    let _ = crate::contains_shape(&other, &shape);
    let _ = crate::distance(p, &shape);
    let _ = crate::offset(&shape, num(rng), join);
    let _ = crate::union(&shape, &other);
    let _ = crate::difference(&shape, &other);
    let _ = crate::intersection(&other, &shape);
    let _ = crate::flatten(&shape, num(rng).abs() / 10.0);
    let _ = crate::triangulate(&shape, num(rng).abs() / 10.0);
}
