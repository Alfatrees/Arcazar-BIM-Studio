//! B0.8 revision 2, module H (D-159): item names in capitals with their figures, no overlap,
//! the key, the north point and the scale bar (R33, R34; checks V33, V34, core half).
//!
//! A label's box on paper (the crate's convention, worked here again by hand): one line for a
//! figure alone, two for a name above its figure, each `line_mm` high; from 1 mm below the
//! first baseline less the lines beneath, up to `line_mm` − 1 mm above it; as wide as the
//! widest of its texts (`widths`, or `LABEL_ROOM_MM[0]` = 22 mm when not given).
#![allow(clippy::field_reassign_with_default)]

use std::collections::BTreeMap;

use drawing::{
    Align, BlockShape, Drawing, Label, Layer, Options, Scene, axonometric_with, plan_with,
};

const FRAME: [f64; 2] = [170.0, 105.0];

fn rect(x0: f64, y0: f64, x1: f64, y1: f64) -> Vec<[f64; 3]> {
    vec![[x0, y0, 0.0], [x1, y0, 0.0], [x1, y1, 0.0], [x0, y1, 0.0]]
}

fn block(id: &str, x0: f64, y0: f64, x1: f64, y1: f64) -> BlockShape {
    BlockShape {
        id: id.into(),
        footprint: rect(x0, y0, x1, y1),
        base: 0.0,
        height: 9.0,
    }
}

fn f2_with_a1() -> Scene {
    Scene {
        plot: rect(0.0, 0.0, 30.0, 40.0),
        envelope: vec![rect(3.0, 6.0, 27.0, 37.0)],
        blocks: vec![block("a1", 10.0, 10.0, 20.0, 30.0)],
    }
}

/// The box, by hand, as the module comment says. Markers are 2 mm a digit and 1 mm more.
fn bx(l: &Label, o: &Options) -> [f64; 4] {
    let width = |k: &str| o.widths.get(k).copied().unwrap_or(22.0);
    let (w, n) = match l.marker {
        Some(m) => (2.0 * m.to_string().len() as f64 + 1.0, 1.0),
        None => match &l.name {
            Some(name) => (width(name).max(width(&l.figure)), 2.0),
            None => (width(&l.figure), 1.0),
        },
    };
    let x0 = match l.align {
        Align::Start => l.at[0],
        Align::Middle => l.at[0] - w / 2.0,
        Align::End => l.at[0] - w,
    };
    [
        x0,
        x0 + w,
        l.at[1] - 1.0 - (n - 1.0) * o.line_mm,
        l.at[1] - 1.0 + o.line_mm,
    ]
}

fn segment_crosses(b: [f64; 4], p: [f64; 2], q: [f64; 2]) -> bool {
    // Sample the segment finely: a crossing of the box's inside, less 0.01 mm at its edge.
    (0..=2000).any(|i| {
        let t = f64::from(i) / 2000.0;
        let (x, y) = (p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t);
        x > b[0] + 0.01 && x < b[1] - 0.01 && y > b[2] + 0.01 && y < b[3] - 0.01
    })
}

/// True when `p` lies inside the polygon `poly` (even-odd rule).
fn inside(p: [f64; 2], poly: &[[f64; 2]]) -> bool {
    let mut odd = false;
    for k in 0..poly.len() {
        let (a, b) = (poly[k], poly[(k + 1) % poly.len()]);
        if (a[1] > p[1]) != (b[1] > p[1])
            && p[0] < a[0] + (p[1] - a[1]) * (b[0] - a[0]) / (b[1] - a[1])
        {
            odd = !odd;
        }
    }
    odd
}

/// The elements as drawn: each ring of block lines of the plan (each closes on its first
/// corner), and every face of the axonometric view.
fn elements(d: &Drawing) -> Vec<Vec<[f64; 2]>> {
    let mut out: Vec<Vec<[f64; 2]>> = d.faces.iter().map(|f| f.points.clone()).collect();
    let mut ring: Vec<[f64; 2]> = Vec::new();
    for l in d.lines.iter().filter(|l| l.layer == Layer::Block) {
        ring.push(l.from);
        if (l.to[0] - ring[0][0]).abs() < 1e-9 && (l.to[1] - ring[0][1]).abs() < 1e-9 {
            out.push(std::mem::take(&mut ring));
        }
    }
    out
}

/// True when a box covers part of an element: a 9 × 9 grid of points inside the box, 0.01 mm
/// in from its edges, has one inside the element.
fn covers(b: [f64; 4], poly: &[[f64; 2]]) -> bool {
    (0..9).any(|i| {
        (0..9).any(|j| {
            let x = b[0] + 0.01 + (b[1] - b[0] - 0.02) * f64::from(i) / 8.0;
            let y = b[2] + 0.01 + (b[3] - b[2] - 0.02) * f64::from(j) / 8.0;
            inside([x, y], poly)
        })
    })
}

fn overlap(a: [f64; 4], b: [f64; 4]) -> bool {
    a[0] < b[1] - 1e-6 && b[0] < a[1] - 1e-6 && a[2] < b[3] - 1e-6 && b[2] < a[3] - 1e-6
}

/// V34, core half: boxes apart, none across a line or out of the frame, the key complete.
fn assert_clear(d: &Drawing, o: &Options, what: &str) {
    let boxes: Vec<[f64; 4]> = d.labels.iter().map(|l| bx(l, o)).collect();
    for (i, b) in boxes.iter().enumerate() {
        assert!(
            b[0] >= -1e-9 && b[1] <= FRAME[0] + 1e-9 && b[2] >= -1e-9 && b[3] <= FRAME[1] + 1e-9,
            "{what}: {:?} leaves the frame",
            d.labels[i]
        );
        for (j, c) in boxes.iter().enumerate().skip(i + 1) {
            assert!(
                // At least 1.5 mm apart, so each label reads as its own.
                !overlap([b[0] - 1.5, b[1] + 1.5, b[2] - 1.5, b[3] + 1.5], *c),
                "{what}: {:?} and {:?} overlap",
                d.labels[i],
                d.labels[j]
            );
        }
        let edges = d
            .lines
            .iter()
            .map(|l| (l.from, l.to))
            .chain(d.faces.iter().flat_map(|f| {
                (0..f.points.len()).map(|k| (f.points[k], f.points[(k + 1) % f.points.len()]))
            }));
        for (p, q) in edges {
            assert!(
                !segment_crosses(*b, p, q),
                "{what}: {:?} crosses {p:?}-{q:?}",
                d.labels[i]
            );
        }
        for e in elements(d) {
            assert!(
                !covers(*b, &e),
                "{what}: {:?} covers the element {e:?}",
                d.labels[i]
            );
        }
    }
    let markers: Vec<u32> = d.labels.iter().filter_map(|l| l.marker).collect();
    let keyed: Vec<u32> = d.key.iter().map(|k| k.marker).collect();
    assert_eq!(
        markers, keyed,
        "{what}: every number at an item is in the key, in order"
    );
    assert_eq!(
        keyed,
        (1..=u32::try_from(keyed.len()).unwrap()).collect::<Vec<_>>()
    );
}

fn named<'a>(d: &'a Drawing, name: &str) -> &'a Label {
    d.labels
        .iter()
        .find(|l| l.name.as_deref() == Some(name))
        .unwrap_or_else(|| panic!("{name} in {:?}", d.labels))
}

#[test]
fn v33_each_element_and_the_plot_are_named_below_and_the_envelope_inside() {
    let o = Options::default();
    let d = plan_with(&f2_with_a1(), FRAME, &o).expect("a plan");
    // At 1:500, F2 (30 × 40 m) is 60 × 80 mm centred in 170 × 105: x 55 to 115, y 12.5 to
    // 92.5. A1 (x 10 to 20, y 10 to 30 m) is x 75 to 95, y 32.5 to 72.5.
    let a1 = named(&d, "block.a1.name");
    assert_eq!(a1.figure, "block.a1.built_up");
    let b = bx(a1, &o);
    assert!(
        b[3] <= 32.5 + 1e-9,
        "A1's name stands below its lowest point, 32.5 mm: {b:?}"
    );
    assert!(b[0] < 95.0 && b[1] > 75.0, "and under it: {b:?}");
    let plot = named(&d, "drawing.plot");
    assert_eq!(plot.figure, "plot.area");
    assert!(
        bx(plot, &o)[3] <= 12.5 + 1e-9,
        "the plot's name below the plot: {plot:?}"
    );
    let env = named(&d, "drawing.envelope");
    assert_eq!(env.figure, "envelope.area");
    // The envelope, x 3 to 27 and y 6 to 37 m: x 61 to 109, y 24.5 to 86.5 mm.
    let e = bx(env, &o);
    assert!(
        e[0] >= 61.0 && e[1] <= 109.0 && e[2] >= 24.5 && e[3] <= 86.5,
        "inside: {e:?}"
    );
    assert_clear(&d, &o, "F2 with A1");
}

#[test]
fn v34_widths_measured_in_the_report_font_are_honoured() {
    let mut o = Options::default();
    o.widths = BTreeMap::from([
        ("block.a1.name".to_string(), 30.0),
        ("block.a1.built_up".to_string(), 18.0),
        ("plot.edge.1.length".to_string(), 12.0),
    ]);
    let d = plan_with(&f2_with_a1(), FRAME, &o).expect("a plan");
    let b = bx(named(&d, "block.a1.name"), &o);
    assert!(
        (b[1] - b[0] - 30.0).abs() < 1e-9,
        "the wider of name and figure: {b:?}"
    );
    assert_clear(&d, &o, "measured");
}

#[test]
fn v34_a_concave_plot_and_many_elements_keep_every_label_clear() {
    let o = Options::default();
    // An L-shaped plot: 60 × 20 m with a 20 × 40 m arm, its inside corner at (20, 20).
    let l_plot = vec![
        [0.0, 0.0, 0.0],
        [60.0, 0.0, 0.0],
        [60.0, 20.0, 0.0],
        [20.0, 20.0, 0.0],
        [20.0, 60.0, 0.0],
        [0.0, 60.0, 0.0],
    ];
    let scene = Scene {
        plot: l_plot,
        envelope: vec![],
        blocks: vec![
            block("w", 3.0, 3.0, 12.0, 15.0),
            block("e", 40.0, 4.0, 56.0, 16.0),
            block("n", 4.0, 30.0, 16.0, 55.0),
        ],
    };
    let d = plan_with(&scene, FRAME, &o).expect("a plan");
    assert_clear(&d, &o, "L plot");
    // Twelve elements of 4 × 4 m, 1 m apart, on a 30 × 20 m plot: their names cannot all
    // stand below them, so some are numbers listed in the key.
    let mut crowded = f2_with_a1();
    crowded.plot = rect(0.0, 0.0, 30.0, 20.0);
    crowded.envelope.clear();
    crowded.blocks = (0..12)
        .map(|i| {
            let (c, r) = (f64::from(i % 6), f64::from(i / 6));
            block(
                &format!("b{i}"),
                1.0 + 5.0 * c,
                2.0 + 9.0 * r,
                5.0 + 5.0 * c,
                6.0 + 9.0 * r,
            )
        })
        .collect();
    let d = plan_with(&crowded, FRAME, &o).expect("a plan");
    assert_clear(&d, &o, "crowded");
    assert!(!d.key.is_empty(), "some names have no room: {:?}", d.labels);
    for k in &d.key {
        assert!(
            k.name.is_some() || k.figure.starts_with("plot.edge."),
            "{k:?}"
        );
    }
}

#[test]
fn v33_the_north_point_follows_the_site_north() {
    // North along the model's y axis: the arrow's tip is its highest point. Turned a quarter
    // counter-clockwise (π/2), north points along −x: the tip is its leftmost point.
    let tip = |angle: f64| {
        let mut o = Options::default();
        o.north_angle = angle;
        let d = plan_with(&f2_with_a1(), FRAME, &o).expect("a plan");
        let n = d.north.expect("the plan has a north point");
        assert!(n.lines.iter().all(|l| l.layer == Layer::Symbol));
        assert!(n.letter_at[0].is_finite() && n.letter_at[1].is_finite());
        n.tip
    };
    let up = tip(0.0);
    let left = tip(std::f64::consts::FRAC_PI_2);
    // The arrow is 10 mm long about the centre of its 12 × 16 mm box (6, 8): tip (6, 13) and
    // (1, 8).
    assert!(
        (up[0] - 6.0).abs() < 1e-9 && (up[1] - 13.0).abs() < 1e-9,
        "{up:?}"
    );
    assert!(
        (left[0] - 1.0).abs() < 1e-9 && (left[1] - 8.0).abs() < 1e-9,
        "{left:?}"
    );
}

#[test]
fn v33_the_scale_bar_is_a_round_length_of_at_most_40_mm() {
    let d = plan_with(&f2_with_a1(), FRAME, &Options::default()).expect("a plan");
    // At 1:500 a metre is 2 mm. Of 1, 2, 5, 10, 20, 50, 100 and 200 m, the longest of at most
    // 40 mm is 20 m: 40 mm.
    let bar = d.scale_bar.expect("the plan has a scale bar");
    assert!((bar.length_m - 20.0).abs() < 1e-12, "{bar:?}");
    assert!((bar.width_mm - 40.0).abs() < 1e-9, "{bar:?}");
    let right = bar
        .lines
        .iter()
        .flat_map(|l| [l.from[0], l.to[0]])
        .fold(f64::MIN, f64::max);
    assert!(
        (right - 40.0).abs() < 1e-9,
        "the bar's lines end at its width: {right}"
    );
    // Lengths in feet, as an imperial project gives them: 5, 10, 20, 25, 50 ft... At 1:500, 50
    // ft (15.24 m) is 30.48 mm and 100 ft 60.96 mm: 50 ft.
    let mut o = Options::default();
    o.bar_lengths_m = [5.0, 10.0, 20.0, 25.0, 50.0, 100.0]
        .iter()
        .map(|f| f * 0.3048)
        .collect();
    let bar = plan_with(&f2_with_a1(), FRAME, &o)
        .unwrap()
        .scale_bar
        .unwrap();
    assert!((bar.length_m - 15.24).abs() < 1e-9, "{bar:?}");
}

#[test]
fn v33_the_axonometric_view_names_each_element_below_it_with_its_height() {
    let o = Options::default();
    let mut scene = f2_with_a1();
    scene.blocks.push(block("b2", 22.0, 30.0, 28.0, 36.0));
    let d = axonometric_with(&scene, FRAME, &o).expect("a view");
    assert!(
        d.north.is_none() && d.scale_bar.is_none(),
        "only the plan has them"
    );
    for id in ["a1", "b2"] {
        let l = d.labels.iter().find(|l| {
            l.name.as_deref() == Some(&format!("block.{id}.name"))
                || (l.marker.is_some()
                    && d.key
                        .iter()
                        .any(|k| k.name.as_deref() == Some(&format!("block.{id}.name"))))
        });
        let l = l.unwrap_or_else(|| panic!("{id} in {:?}", d.labels));
        assert_eq!(l.figure, format!("block.{id}.height"));
    }
    // A1 alone, named: below its lowest drawn corner.
    let alone = axonometric_with(&f2_with_a1(), FRAME, &o).expect("a view");
    let lowest = alone
        .faces
        .iter()
        .flat_map(|f| f.points.iter().map(|p| p[1]))
        .fold(f64::MAX, f64::min);
    assert!(bx(named(&alone, "block.a1.name"), &o)[3] <= lowest + 1e-9);
    assert_clear(&d, &o, "axonometric");
    assert_clear(&alone, &o, "axonometric, A1");
}

#[test]
fn review_a_drawing_with_no_room_still_draws_every_number_it_lists() {
    // The review's probe: a plot of 17 × 10.5 m fills the 170 × 105 mm frame at 1:100, and one
    // element covers the whole plot, so no label has a clear place anywhere. Every number the
    // key lists still stands on the drawing, inside the frame.
    let o = Options::default();
    let scene = Scene {
        plot: rect(0.0, 0.0, 17.0, 10.5),
        envelope: vec![],
        blocks: vec![block("all", 0.0, 0.0, 17.0, 10.5)],
    };
    let d = plan_with(&scene, FRAME, &o).expect("a plan");
    let markers: Vec<u32> = d.labels.iter().filter_map(|l| l.marker).collect();
    let keyed: Vec<u32> = d.key.iter().map(|k| k.marker).collect();
    assert!(!keyed.is_empty());
    assert_eq!(markers, keyed);
    for l in &d.labels {
        let b = bx(l, &o);
        assert!(
            b[0] >= -1e-9 && b[1] <= FRAME[0] + 1e-9 && b[2] >= -1e-9 && b[3] <= FRAME[1] + 1e-9,
            "{l:?}"
        );
    }
}

#[test]
fn v14_names_and_numbers_stand_inside_the_envelope_with_their_elements() {
    // Found running V14: 30 × 40 m plot, envelope 1.5 m from the sides and 6 m from front and
    // rear, elements (5, 10) to (25, 25) and (11, 28.5) to (19, 33.5). At 1:500 the first
    // element stands 4 m = 8 mm above the envelope's line: a name of two 3.2 mm lines 1 mm
    // below it ends 0.6 mm clear of that line, so it stays between them, and so does the
    // second element's number, in the 7 mm between the two elements.
    let scene = Scene {
        plot: rect(0.0, 0.0, 30.0, 40.0),
        envelope: vec![rect(1.5, 6.0, 28.5, 34.0)],
        blocks: vec![
            block("a", 5.0, 10.0, 25.0, 25.0),
            block("b", 11.0, 28.5, 19.0, 33.5),
        ],
    };
    let mut o = Options::default();
    o.line_mm = 3.2;
    let d = plan_with(&scene, FRAME, &o).unwrap();
    assert_clear(&d, &o, "V14");
    let ys: Vec<f64> = d
        .lines
        .iter()
        .filter(|l| l.layer == Layer::Envelope)
        .flat_map(|l| [l.from[1], l.to[1]])
        .collect();
    let (low, high) = (
        ys.iter().copied().fold(f64::INFINITY, f64::min),
        ys.iter().copied().fold(f64::NEG_INFINITY, f64::max),
    );
    let of_elements: Vec<&Label> = d
        .labels
        .iter()
        .filter(|l| l.name.as_deref().is_some_and(|n| n.starts_with("block.")))
        .collect();
    assert_eq!(of_elements.len(), 2);
    for l in of_elements {
        let b = bx(l, &o);
        assert!(b[2] > low && b[3] < high, "{l:?}: {b:?} in {low} to {high}");
    }
}
