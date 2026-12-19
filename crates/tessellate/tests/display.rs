//! B0.5 R11 (underpins V9): the display data has the model's footprint, floors and height.
//!
//! Expected values are worked out by hand beside each check, from the commands given, never
//! from the code under test.

use geom2d::tolerance::DISPLAY_POSITION;
use model::{Author, BranchId, Bundle, Context, PersonId, ProjectId, RawCommand, Session};
use serde_json::{Value, json};
use tessellate::{Display, DisplayObject, display};

const BOX: &str = "0193d000000070008000000000000a01";
const BUBBLE: &str = "0193d000000070008000000000000a02";
const FREE_FLAT: &str = "0193d000000070008000000000000a03";
const FREE_TALL: &str = "0193d000000070008000000000000a04";
const BLOCK: &str = "0193d000000070008000000000000a05";

fn session() -> Session {
    Session::new(
        ProjectId::parse("0193d000000070008000000000000001").unwrap(),
        BranchId::parse("0193d000000070008000000000000002").unwrap(),
        Bundle::standard(),
    )
}

fn apply(s: &mut Session, c: Value) {
    let raw: RawCommand = serde_json::from_value(c.clone()).unwrap();
    let a = Author::person(PersonId::parse("0193d000000070008000000000000003").unwrap());
    s.apply(raw, &Context::new(a, 0))
        .unwrap_or_else(|e| panic!("{e}: {c}"));
}

fn sketch(id: &str, shape: Value) -> Value {
    json!({"name": "sketch.add", "version": 1, "args": {
        "id": id, "parent": "site", "label": "s", "target_area": null, "shape": shape}})
}

/// The plot F2 and one of each kind of object (table 8.4's box after step 4).
fn model() -> Session {
    let mut s = session();
    apply(
        &mut s,
        json!({"name": "site.set_plot", "version": 1, "args": {
        "outline": [[0.0, 0.0, 0.0], [30.0, 0.0, 0.0], [30.0, 40.0, 0.0], [0.0, 40.0, 0.0]],
        "edges": [{"role": "front", "road_width": 12.0}, {"role": "side", "road_width": null},
                  {"role": "rear", "road_width": null}, {"role": "side", "road_width": null}]}}),
    );
    let thirty = 30f64.to_radians();
    apply(
        &mut s,
        sketch(
            BOX,
            json!({"box": {"centre": [15.0, 20.0], "width": 12.0, "depth": 20.0,
            "rotation": thirty, "floors": 4, "floor_height": 3.0}}),
        ),
    );
    apply(
        &mut s,
        sketch(
            BUBBLE,
            json!({"bubble": {"centre": [5.0, 35.0], "area": 50.0}}),
        ),
    );
    apply(
        &mut s,
        sketch(
            FREE_FLAT,
            json!({"free": {"outline": [[0.0, 0.0, 0.0], [10.0, 0.0, 0.0], [10.0, 5.0, 0.0],
            [5.0, 5.0, 0.0], [5.0, 10.0, 0.0], [0.0, 10.0, 0.0]], "floors": null, "floor_height": null}}),
        ),
    );
    // F7 moved to (5, 25): a half circle on its right end, two floors of 3.5 m.
    apply(
        &mut s,
        sketch(
            FREE_TALL,
            json!({"free": {"outline": [[5.0, 25.0, 0.0], [25.0, 25.0, 1.0], [25.0, 35.0, 0.0],
            [5.0, 35.0, 0.0]], "floors": 2, "floor_height": 3.5}}),
        ),
    );
    apply(
        &mut s,
        json!({"name": "block.add", "version": 1, "args": {"id": BLOCK, "parent": "site",
        "name": "b", "footprint": {"box": {"centre": [25.0, 5.0], "width": 6.0, "depth": 4.0,
        "rotation": 0.0}}, "floors": 2, "floor_height": 4.0, "base_level": 3.0}}),
    );
    s
}

fn object<'a>(d: &'a Display, id: &str) -> &'a DisplayObject {
    d.objects
        .iter()
        .find(|o| o.id == id)
        .unwrap_or_else(|| panic!("no {id}"))
}

fn vertex(d: &Display, i: u32) -> [f64; 3] {
    let k = 3 * i as usize;
    [
        d.positions[k].into(),
        d.positions[k + 1].into(),
        d.positions[k + 2].into(),
    ]
}

/// Every vertex of the object.
fn vertices(d: &Display, o: &DisplayObject) -> Vec<[f64; 3]> {
    (o.vertices.start..o.vertices.start + o.vertices.count)
        .map(|i| vertex(d, i))
        .collect()
}

/// Its triangles as point triples; each index must lie inside its own vertex range.
fn triangles(d: &Display, o: &DisplayObject) -> Vec<[[f64; 3]; 3]> {
    let (s, c) = (o.triangles.start as usize, o.triangles.count as usize);
    assert_eq!(c % 3, 0);
    d.indices[s..s + c]
        .chunks(3)
        .map(|t| {
            for &i in t {
                assert!(
                    i >= o.vertices.start && i < o.vertices.start + o.vertices.count,
                    "{}: index {i} outside its vertices",
                    o.id
                );
            }
            [vertex(d, t[0]), vertex(d, t[1]), vertex(d, t[2])]
        })
        .collect()
}

fn segments(d: &Display, o: &DisplayObject) -> Vec<[[f64; 3]; 2]> {
    let s = 6 * o.segments.start as usize;
    d.lines[s..s + 6 * o.segments.count as usize]
        .chunks(6)
        .map(|c| {
            let f = |k: usize| f64::from(c[k]);
            [[f(0), f(1), f(2)], [f(3), f(4), f(5)]]
        })
        .collect()
}

/// Area of the triangles lying flat at height `z`, seen from above (signed by their turn).
fn area_at(d: &Display, o: &DisplayObject, z: f64) -> f64 {
    triangles(d, o)
        .iter()
        .filter(|t| t.iter().all(|p| (p[2] - z).abs() <= DISPLAY_POSITION))
        .map(|[a, b, c]| {
            ((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])).abs() / 2.0
        })
        .sum()
}

fn z_range(d: &Display, o: &DisplayObject) -> (f64, f64) {
    vertices(d, o)
        .iter()
        .fold((f64::MAX, f64::MIN), |(lo, hi), p| {
            (lo.min(p[2]), hi.max(p[2]))
        })
}

/// The heights at which the object has a closed horizontal loop of segments.
fn floor_lines(d: &Display, o: &DisplayObject) -> Vec<f64> {
    let mut zs: Vec<f64> = segments(d, o)
        .iter()
        .filter(|s| (s[0][2] - s[1][2]).abs() <= DISPLAY_POSITION)
        .map(|s| (s[0][2] * 1000.0).round() / 1000.0)
        .collect();
    zs.sort_by(f64::total_cmp);
    zs.dedup();
    zs
}

#[test]
fn display_lists_the_plot_first_then_objects_in_identity_order() {
    let d = display(model().model()).unwrap();
    let ids: Vec<&str> = d.objects.iter().map(|o| o.id.as_str()).collect();
    assert_eq!(ids, vec!["site", BOX, BUBBLE, FREE_FLAT, FREE_TALL, BLOCK]);
    let kinds: Vec<&str> = d.objects.iter().map(|o| o.kind).collect();
    assert_eq!(
        kinds,
        vec!["plot", "box", "bubble", "free", "free", "block"]
    );
    assert_eq!(d.positions.len() % 3, 0);
    assert_eq!(d.lines.len() % 6, 0);
    assert_eq!(d.indices.len() % 3, 0);
    // The ranges cover the arrays exactly, in order, with no gap or overlap.
    let (mut v, mut t, mut s) = (0, 0, 0);
    for o in &d.objects {
        assert_eq!(
            (o.vertices.start, o.triangles.start, o.segments.start),
            (v, t, s),
            "{}",
            o.id
        );
        v += o.vertices.count;
        t += o.triangles.count;
        s += o.segments.count;
    }
    assert_eq!(v as usize * 3, d.positions.len());
    assert_eq!(t as usize, d.indices.len());
    assert_eq!(s as usize * 6, d.lines.len());
}

#[test]
fn display_plot_is_flat_with_its_area() {
    let d = display(model().model()).unwrap();
    let p = object(&d, "site");
    assert_eq!((p.base, p.height, p.floors), (0.0, 0.0, 0));
    assert_eq!(z_range(&d, p), (0.0, 0.0));
    // F2: 30 × 40 = 1200 m², four edges.
    assert!((area_at(&d, p, 0.0) - 1200.0).abs() <= 1e-3);
    assert_eq!(p.segments.count, 4);
}

#[test]
fn display_box_has_the_model_footprint_floors_and_height() {
    let d = display(model().model()).unwrap();
    let b = object(&d, BOX);
    // 4 floors of 3 m: 12 m high, from the ground.
    assert_eq!(b.floors, 4);
    assert_eq!((b.base, b.height), (0.0, 12.0));
    let (lo, hi) = z_range(&d, b);
    assert!(
        lo.abs() <= DISPLAY_POSITION && (hi - 12.0).abs() <= DISPLAY_POSITION,
        "{lo} {hi}"
    );
    // Footprint 12 × 20 = 240 m², top and bottom.
    for z in [0.0, 12.0] {
        let a = area_at(&d, b, z);
        assert!(
            (a - 240.0).abs() <= 1e-3,
            "cap at {z}: {a} m², expected 240"
        );
    }
    // Corners: centre (15, 20) ± half width 6 along (cos 30°, sin 30°) ± half depth 10
    // along (−sin 30°, cos 30°).
    let (c, s) = (30f64.to_radians().cos(), 30f64.to_radians().sin());
    let corners: Vec<(f64, f64)> = [(-6.0, -10.0), (6.0, -10.0), (6.0, 10.0), (-6.0, 10.0)]
        .iter()
        .map(|&(u, v)| (15.0 + u * c - v * s, 20.0 + u * s + v * c))
        .collect();
    for p in vertices(&d, b) {
        let near = corners
            .iter()
            .any(|q| (p[0] - q.0).hypot(p[1] - q.1) <= DISPLAY_POSITION);
        assert!(near, "vertex {p:?} is not a corner of the box");
    }
    for q in &corners {
        assert!(
            vertices(&d, b)
                .iter()
                .any(|p| (p[0] - q.0).hypot(p[1] - q.1) <= DISPLAY_POSITION)
        );
    }
    // A loop at every floor: 0, 3, 6, 9 and 12 m; four segments each, plus four upright edges.
    assert_eq!(floor_lines(&d, b), vec![0.0, 3.0, 6.0, 9.0, 12.0]);
    assert_eq!(b.segments.count, 5 * 4 + 4);
    // The walls: the box's surface is 2 × 240 + 12 × (2 × 12 + 2 × 20) = 1248 m².
    let surface: f64 = triangles(&d, b)
        .iter()
        .map(|[a, p, q]| {
            let (u, v) = (
                [p[0] - a[0], p[1] - a[1], p[2] - a[2]],
                [q[0] - a[0], q[1] - a[1], q[2] - a[2]],
            );
            let n = [
                u[1] * v[2] - u[2] * v[1],
                u[2] * v[0] - u[0] * v[2],
                u[0] * v[1] - u[1] * v[0],
            ];
            (n[0] * n[0] + n[1] * n[1] + n[2] * n[2]).sqrt() / 2.0
        })
        .sum();
    assert!((surface - 1248.0).abs() <= 1e-2, "surface {surface}");
}

#[test]
fn display_bubble_is_a_flat_circle_of_its_area() {
    let d = display(model().model()).unwrap();
    let b = object(&d, BUBBLE);
    assert_eq!((b.base, b.height, b.floors), (0.0, 0.0, 0));
    // Radius √(50 / π) = 3.98942 m; every rim point on the circle about (5, 35).
    let r = (50.0 / std::f64::consts::PI).sqrt();
    let mut rim = 0;
    for p in vertices(&d, b) {
        assert_eq!(p[2], 0.0);
        let dist = (p[0] - 5.0).hypot(p[1] - 35.0);
        if dist > DISPLAY_POSITION {
            assert!(
                (dist - r).abs() <= DISPLAY_POSITION,
                "rim point at {dist}, radius {r}"
            );
            rim += 1;
        }
    }
    assert!(rim >= 32, "{rim} rim points");
    // The chords lie within the display sagitta of the circle, so the drawn area is just
    // under 50 m².
    let a = area_at(&d, b, 0.0);
    assert!(
        a < 50.0 && a > 50.0 - 2.0 * std::f64::consts::PI * r * 1e-3,
        "area {a}"
    );
}

#[test]
fn display_free_shapes_flat_and_extruded_with_arcs() {
    let d = display(model().model()).unwrap();
    let f = object(&d, FREE_FLAT);
    assert_eq!((f.height, f.floors), (0.0, 0));
    // F3: 75 m².
    assert!((area_at(&d, f, 0.0) - 75.0).abs() <= 1e-3);
    assert_eq!(f.segments.count, 6);

    let t = object(&d, FREE_TALL);
    // Two floors of 3.5 m.
    assert_eq!((t.floors, t.height), (2, 7.0));
    assert_eq!(floor_lines(&d, t), vec![0.0, 3.5, 7.0]);
    // F7: 200 + π 25 / 2 = 239.27 m²; the flattened arc loses at most its sagitta along
    // its length, π 5 × 0.001 m².
    let exact = 200.0 + std::f64::consts::PI * 25.0 / 2.0;
    for z in [0.0, 7.0] {
        let a = area_at(&d, t, z);
        assert!(
            a <= exact + 1e-3 && a >= exact - std::f64::consts::PI * 5.0 * 1e-3,
            "{a}"
        );
    }
}

#[test]
fn display_block_stands_on_its_base_level() {
    let d = display(model().model()).unwrap();
    let b = object(&d, BLOCK);
    // Base level 3 m, two floors of 4 m: from 3 m to 11 m.
    assert_eq!((b.base, b.height, b.floors), (3.0, 8.0, 2));
    let (lo, hi) = z_range(&d, b);
    assert!((lo - 3.0).abs() <= DISPLAY_POSITION && (hi - 11.0).abs() <= DISPLAY_POSITION);
    assert!((area_at(&d, b, 11.0) - 24.0).abs() <= 1e-3);
    assert_eq!(floor_lines(&d, b), vec![3.0, 7.0, 11.0]);
}

#[test]
fn display_of_5000_boxes_is_compact() {
    // 5,000 one-floor boxes on a 100 × 50 grid, 2 m apart.
    let mut s = session();
    for k in 0..5000u32 {
        let (x, y) = (f64::from(k % 100) * 2.0, f64::from(k / 100) * 2.0);
        apply(
            &mut s,
            sketch(
                &format!("0193d00000007000800000000001{k:04x}"),
                json!({"box": {"centre": [x, y], "width": 1.0, "depth": 1.0, "rotation": 0.0,
                "floors": 20, "floor_height": 3.0}}),
            ),
        );
    }
    let d = display(s.model()).unwrap();
    let bytes = 4 * (d.positions.len() + d.indices.len() + d.lines.len());
    println!(
        "5,000 boxes of 20 floors: {} vertices, {} triangles, {} segments, {bytes} bytes",
        d.positions.len() / 3,
        d.indices.len() / 3,
        d.lines.len() / 6
    );
    assert_eq!(d.objects.len(), 5000);
    // Per box: 8 cap vertices and 16 wall vertices; 12 triangles; 21 floor loops of 4
    // segments and 4 upright edges.
    assert_eq!(d.positions.len(), 5000 * 24 * 3);
    assert_eq!(d.indices.len(), 5000 * 12 * 3);
    assert_eq!(d.lines.len(), 5000 * (21 * 4 + 4) * 6);
}
