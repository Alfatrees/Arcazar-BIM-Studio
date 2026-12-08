//! Check V12: the whole fixture set and 200 random cases, every result written as raw
//! little-endian bytes. The native program `examples/fixture_bytes.rs` and the WebAssembly
//! build (through [`fixture_bytes_wasm`]) both call [`fixture_bytes`]; `just geometry-same`
//! compares the two outputs byte for byte. Behind the `testkit` feature.

use serde_json::Value;

use crate::testkit::{Rng, parse, point, random_point, random_shape, shape};
use crate::tolerance::DISPLAY_SAGITTA;
use crate::{Join, Point2, Shape};

/// The writer: every number as its 8 bytes, little-endian.
struct Out(Vec<u8>);

impl Out {
    fn f(&mut self, v: f64) {
        self.0.extend_from_slice(&v.to_le_bytes());
    }
    fn u(&mut self, v: u64) {
        self.0.extend_from_slice(&v.to_le_bytes());
    }
    fn text(&mut self, s: &str) {
        self.u(s.len() as u64);
        self.0.extend_from_slice(s.as_bytes());
    }
    fn point(&mut self, p: Point2) {
        self.f(p.x);
        self.f(p.y);
    }
    fn shape(&mut self, s: &Shape) {
        self.u(s.regions().len() as u64);
        for r in s.regions() {
            self.u(r.outlines().count() as u64);
            for o in r.outlines() {
                self.u(o.len() as u64);
                for v in o.vertices() {
                    self.f(v.x);
                    self.f(v.y);
                    self.f(v.bulge);
                }
            }
        }
    }
    /// A result: a marker byte, then the value or the error's code.
    fn result<T>(&mut self, r: Result<T, crate::GeomError>, ok: impl FnOnce(&mut Self, T)) {
        match r {
            Ok(v) => {
                self.0.push(1);
                ok(self, v);
            }
            Err(e) => {
                self.0.push(0);
                self.text(&format!("{:?}", e.code));
            }
        }
    }
    /// Everything about one shape that does not need a second one.
    fn measures(&mut self, s: &Shape) {
        self.f(crate::area(s));
        self.f(crate::perimeter(s));
        match crate::centroid(s) {
            Some(c) => self.point(c),
            None => self.u(u64::MAX),
        }
        match crate::bounds(s) {
            Some(b) => {
                self.point(b.min);
                self.point(b.max);
            }
            None => self.u(u64::MAX),
        }
        self.result(crate::flatten(s, DISPLAY_SAGITTA), |o, f| o.shape(&f));
        self.result(crate::triangulate(s, DISPLAY_SAGITTA), |o, m| {
            o.u(m.positions.len() as u64);
            for p in &m.positions {
                o.point(*p);
            }
            o.u(m.triangles.len() as u64);
            for t in &m.triangles {
                for i in t {
                    o.u(u64::from(*i));
                }
            }
        });
        for d in [-3.0, -1.0, 1.0, 3.0] {
            for join in [Join::Mitre, Join::Round] {
                self.result(crate::offset(s, d, join), |o, r| o.shape(&r));
            }
        }
    }
    /// Containment, distance and the nearest edge point, vertex and midpoint, as the
    /// spatial index measures them.
    fn at_point(&mut self, s: &Shape, p: Point2) {
        self.text(&format!("{:?}", crate::contains_point(s, p)));
        self.f(crate::distance(p, s));
        for e in s.edges() {
            self.point(e.closest_point(p));
            self.point(e.midpoint());
            self.f(crate::math::dist(p, e.closest_point(p)));
            self.f(crate::math::dist(p, e.midpoint()));
        }
    }
    fn booleans(&mut self, a: &Shape, b: &Shape) {
        self.result(crate::union(a, b), |o, s| o.shape(&s));
        self.result(crate::difference(a, b), |o, s| o.shape(&s));
        self.result(crate::intersection(a, b), |o, s| o.shape(&s));
        self.0.push(u8::from(crate::contains_shape(a, b)));
    }
}

/// A polyline written as `{"vertices": [[x, y, bulge], ...], "closed": bool}`.
fn polyline(v: &Value) -> Result<crate::Polyline, String> {
    let mut vertices = Vec::new();
    for p in rows(v, "vertices") {
        let n = |i: usize| p[i].as_f64().ok_or("polyline vertex");
        vertices.push(crate::Vertex::new(n(0)?, n(1)?, n(2)?));
    }
    let closed = v["closed"].as_bool().ok_or("polyline closed")?;
    Ok(crate::Polyline::new(vertices, closed))
}

fn rows<'a>(f: &'a Value, key: &str) -> &'a [Value] {
    f[key].as_array().map_or(&[], Vec::as_slice)
}

/// Every result of the fixture set in `fixtures_json`, then of 200 random cases, as bytes.
/// The same input gives the same bytes in every build: that is check V12.
///
/// # Errors
///
/// A message when the fixture text cannot be read.
pub fn fixture_bytes(fixtures_json: &str) -> Result<Vec<u8>, String> {
    let f = parse(fixtures_json)?;
    let mut out = Out(Vec::new());
    let ids: Vec<&String> = f["shapes"].as_object().ok_or("no shapes")?.keys().collect();
    for id in &ids {
        let s = shape(&f, id)?;
        out.text(id);
        out.shape(&s);
        out.measures(&s);
    }
    for row in rows(&f, "contains_point")
        .iter()
        .chain(rows(&f, "distance"))
    {
        let s = shape(&f, row["shape"].as_str().ok_or("shape")?)?;
        out.at_point(&s, point(&row["point"])?);
    }
    for row in rows(&f, "contains_shape") {
        let a = shape(&f, row["outer"].as_str().ok_or("outer")?)?;
        let b = shape(&f, row["inner"].as_str().ok_or("inner")?)?;
        out.booleans(&a, &b);
    }
    for row in rows(&f, "booleans") {
        let a = shape(&f, row["a"].as_str().ok_or("a")?)?;
        let b = shape(&f, row["b"].as_str().ok_or("b")?)?;
        out.booleans(&a, &b);
    }
    for row in rows(&f, "offsets") {
        let s = shape(&f, row["shape"].as_str().ok_or("shape")?)?;
        let d = row["distance"].as_f64().ok_or("distance")?;
        for join in [Join::Mitre, Join::Round] {
            out.result(crate::offset(&s, d, join), |o, r| o.shape(&r));
        }
    }
    for row in rows(&f, "per_edge") {
        let s = shape(&f, row["shape"].as_str().ok_or("shape")?)?;
        let distances: Vec<f64> = rows(row, "distances")
            .iter()
            .filter_map(Value::as_f64)
            .collect();
        out.result(
            crate::offset_per_edge(&s.regions()[0], &distances),
            |o, r| {
                o.shape(&r);
            },
        );
    }
    for row in rows(&f, "polylines") {
        let p = match row["shape"].as_str() {
            Some(id) => crate::Polyline::from(shape(&f, id)?.regions()[0].outer()),
            None => polyline(&row["polyline"])?,
        };
        let distances: Vec<f64> = rows(row, "distances")
            .iter()
            .filter_map(Value::as_f64)
            .collect();
        out.result(crate::offset_polyline(&p, &distances), |o, r| {
            for q in r {
                o.0.push(u8::from(q.is_closed()));
                for v in q.vertices() {
                    o.f(v.x);
                    o.f(v.y);
                    o.f(v.bulge);
                }
            }
        });
    }
    for item in rows(&f["spatial"], "items") {
        let s = shape(&f, item["shape"].as_str().ok_or("item shape")?)?;
        for q in rows(&f["spatial"], "nearest") {
            out.at_point(&s, point(&q["point"])?);
        }
    }
    let mut rng = Rng::new(0xB02_0012);
    for _ in 0..200 {
        let a = random_shape(&mut rng, Point2::new(0.0, 0.0));
        let centre = random_point(&mut rng, Point2::new(0.0, 0.0), 60.0);
        let b = random_shape(&mut rng, centre);
        out.shape(&a);
        out.measures(&a);
        out.booleans(&a, &b);
        let d = rng.range(-5.0, 5.0);
        for join in [Join::Mitre, Join::Round] {
            out.result(crate::offset(&a, d, join), |o, r| o.shape(&r));
        }
        let region = &a.regions()[0];
        let distances: Vec<f64> = (0..region.outer().len())
            .map(|_| rng.range(0.0, 3.0))
            .collect();
        out.result(crate::offset_per_edge(region, &distances), |o, r| {
            o.shape(&r)
        });
        let p = random_point(&mut rng, Point2::new(0.0, 0.0), 70.0);
        out.at_point(&a, p);
    }
    Ok(out.0)
}

/// [`fixture_bytes`] for the WebAssembly build. An unreadable fixture text gives no bytes,
/// which the comparison reports as a difference.
#[cfg(feature = "wasm-check")]
#[wasm_bindgen::prelude::wasm_bindgen]
#[must_use]
pub fn fixture_bytes_wasm(fixtures_json: &str) -> Vec<u8> {
    fixture_bytes(fixtures_json).unwrap_or_default()
}
