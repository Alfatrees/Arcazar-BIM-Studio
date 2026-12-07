//! V11: the spatial index gives the fixture answers of section 8.6, and on 1,000 random
//! queries the same answers as a brute-force search over every edge. Seed printed.

use geom2d::testkit::{self, Rng, random_point, random_shape_sized};
use geom2d::{Point2, Shape};
use serde_json::Value;
use spatial::{EdgeHit, Hit, Nearest, SpatialIndex};

fn fixtures() -> Value {
    let path = concat!(
        env!("CARGO_MANIFEST_DIR"),
        "/../../tests/geometry/fixtures.json"
    );
    testkit::parse(&std::fs::read_to_string(path).unwrap()).unwrap()
}

fn close(what: &str, expected: f64, actual: f64) {
    assert!(
        (expected - actual).abs() <= 1e-6,
        "{what}: expected {expected}, actual {actual}, tolerance 1e-6"
    );
}

fn build(f: &Value) -> SpatialIndex {
    let mut index = SpatialIndex::new();
    for item in f["spatial"]["items"].as_array().unwrap() {
        let shape = testkit::shape(f, item["shape"].as_str().unwrap()).unwrap();
        index.insert(item["id"].as_u64().unwrap(), &shape);
    }
    index
}

#[test]
fn index_nearest_fixtures() {
    let f = fixtures();
    let index = build(&f);
    for q in f["spatial"]["nearest"].as_array().unwrap() {
        let p = testkit::point(&q["point"]).unwrap();
        let got = index.nearest(p, q["radius"].as_f64().unwrap());
        let id = q["id"].as_str().unwrap();
        for (key, hit) in [("vertex", got.vertex), ("midpoint", got.midpoint)] {
            let hit = hit.unwrap_or_else(|| panic!("{id}: no {key}"));
            assert_eq!(
                hit.item,
                q[key]["item"].as_u64().unwrap(),
                "{id} {key} item"
            );
            let want = testkit::point(&q[key]["point"]).unwrap();
            close(&format!("{id} {key} x"), want.x, hit.point.x);
            close(&format!("{id} {key} y"), want.y, hit.point.y);
            close(
                &format!("{id} {key} distance"),
                q[key]["distance"].as_f64().unwrap(),
                hit.distance,
            );
        }
        let edge = got.edge.unwrap_or_else(|| panic!("{id}: no edge"));
        assert_eq!(
            edge.item,
            q["edge"]["item"].as_u64().unwrap(),
            "{id} edge item"
        );
        assert_eq!(
            edge.edge as u64,
            q["edge"]["edge"].as_u64().unwrap(),
            "{id} edge number"
        );
        let want = testkit::point(&q["edge"]["point"]).unwrap();
        close(&format!("{id} edge x"), want.x, edge.point.x);
        close(&format!("{id} edge y"), want.y, edge.point.y);
        close(
            &format!("{id} edge distance"),
            q["edge"]["distance"].as_f64().unwrap(),
            edge.distance,
        );
    }
}

#[test]
fn index_within_fixtures() {
    let f = fixtures();
    let index = build(&f);
    for q in f["spatial"]["within"].as_array().unwrap() {
        let min = testkit::point(&q["min"]).unwrap();
        let max = testkit::point(&q["max"]).unwrap();
        let want: Vec<u64> = q["items"]
            .as_array()
            .unwrap()
            .iter()
            .map(|v| v.as_u64().unwrap())
            .collect();
        assert_eq!(index.within(min, max), want, "{}", q["id"]);
    }
}

#[test]
fn index_remove_fixture() {
    let f = fixtures();
    let mut index = build(&f);
    let q = &f["spatial"]["after_remove"];
    assert!(index.remove(q["remove"].as_u64().unwrap()));
    assert!(
        !index.remove(q["remove"].as_u64().unwrap()),
        "removed twice"
    );
    let got = index.nearest(
        testkit::point(&q["point"]).unwrap(),
        q["radius"].as_f64().unwrap(),
    );
    assert_eq!(got, Nearest::default(), "{}", q["id"]);
}

/// The answer by looking at every edge of every item. Ties go to the lower item identity,
/// then the lower edge number, then the earlier candidate along the edge.
fn brute(items: &[(u64, Shape)], p: Point2, radius: f64) -> Nearest {
    let mut best = Nearest::default();
    let better = |d: f64, cur: Option<f64>| d <= radius && cur.is_none_or(|c| d < c);
    let mut sorted: Vec<&(u64, Shape)> = items.iter().collect();
    sorted.sort_by_key(|(id, _)| *id);
    for (item, shape) in sorted {
        for (k, e) in shape.edges().enumerate() {
            let d = geom2d::math::dist(p, e.start);
            if better(d, best.vertex.map(|h| h.distance)) {
                best.vertex = Some(Hit {
                    item: *item,
                    point: e.start,
                    distance: d,
                });
            }
            let m = e.midpoint();
            let d = geom2d::math::dist(p, m);
            if better(d, best.midpoint.map(|h| h.distance)) {
                best.midpoint = Some(Hit {
                    item: *item,
                    point: m,
                    distance: d,
                });
            }
            let c = e.closest_point(p);
            let d = geom2d::math::dist(p, c);
            if better(d, best.edge.map(|h| h.distance)) {
                best.edge = Some(EdgeHit {
                    item: *item,
                    edge: k,
                    point: c,
                    distance: d,
                });
            }
        }
    }
    best
}

#[test]
fn index_random_queries_equal_brute_force() {
    let seed = testkit::seed("index_random_queries_equal_brute_force", 0xB02_0011);
    let mut rng = Rng::new(seed);
    let mut index = SpatialIndex::new();
    let mut items: Vec<(u64, Shape)> = Vec::new();
    for _ in 0..60 {
        let id = rng.next_u64() >> 1;
        let centre = random_point(&mut rng, Point2::new(0.0, 0.0), 300.0);
        let shape = random_shape_sized(&mut rng, centre, 1.0, 40.0);
        index.insert(id, &shape);
        items.push((id, shape));
    }
    // Remove a few and replace one, so the index is checked after changes too.
    for _ in 0..5 {
        let (id, _) = items.remove(rng.int(0, items.len() - 1));
        assert!(index.remove(id));
    }
    let replaced = items[0].0;
    let shape = random_shape_sized(&mut rng, Point2::new(10.0, 10.0), 1.0, 40.0);
    index.insert(replaced, &shape);
    items[0].1 = shape;
    for case in 0..1_000 {
        let p = random_point(&mut rng, Point2::new(0.0, 0.0), 320.0);
        let radius = rng.range(0.0, 50.0);
        assert_eq!(
            index.nearest(p, radius),
            brute(&items, p, radius),
            "case {case}: nearest({p:?}, {radius})"
        );
        let a = random_point(&mut rng, Point2::new(0.0, 0.0), 320.0);
        let b = random_point(&mut rng, Point2::new(0.0, 0.0), 320.0);
        let (min, max) = (
            Point2::new(a.x.min(b.x), a.y.min(b.y)),
            Point2::new(a.x.max(b.x), a.y.max(b.y)),
        );
        let box_ = geom2d::Bounds { min, max };
        let mut want: Vec<u64> = items
            .iter()
            .filter(|(_, s)| geom2d::bounds(s).is_some_and(|bb| bb.inside(&box_)))
            .map(|(id, _)| *id)
            .collect();
        want.sort_unstable();
        assert_eq!(index.within(min, max), want, "case {case}: within");
    }
}
