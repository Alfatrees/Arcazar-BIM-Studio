//! B0.8 module B (`core.drawings`): V17, and the core halves of V5 and V6. Plot F2 is
//! 30 m × 40 m with its corner at the origin; block A1 of B0.6 is a box 10 m × 20 m centred
//! at (15, 20), 4 floors of 3 m, so 12 m high. Every expected number is worked beside it.

use drawing::{BlockShape, Layer, Scene, axonometric, plan};

/// A4 portrait less margins and the header: the frame the report gives a drawing, mm.
const FRAME: [f64; 2] = [170.0, 120.0];

fn rect(x0: f64, y0: f64, x1: f64, y1: f64) -> Vec<[f64; 3]> {
    vec![[x0, y0, 0.0], [x1, y0, 0.0], [x1, y1, 0.0], [x0, y1, 0.0]]
}

fn f2_with_a1() -> Scene {
    Scene {
        plot: rect(0.0, 0.0, 30.0, 40.0),
        envelope: vec![rect(3.0, 6.0, 27.0, 37.0)],
        blocks: vec![BlockShape {
            id: "a1".into(),
            footprint: rect(10.0, 10.0, 20.0, 30.0),
            base: 0.0,
            height: 12.0,
        }],
    }
}

fn length(a: [f64; 2], b: [f64; 2]) -> f64 {
    (a[0] - b[0]).hypot(a[1] - b[1])
}

#[test]
fn v5_the_plan_is_drawn_to_the_scale_it_states() {
    let d = plan(&f2_with_a1(), FRAME).expect("a plan");
    // The largest scale at which 30 × 40 m fits 170 × 120 mm: at 1:200 the 40 m side is
    // 200 mm, too long; at 1:500 it is 80 mm and the 30 m side 60 mm. So 1:500.
    assert_eq!(d.scale, 500);
    // The south side, 30 m, on paper: 30,000 mm ÷ 500 = 60 mm, within 0.5 mm.
    let plot: Vec<_> = d.lines.iter().filter(|l| l.layer == Layer::Plot).collect();
    assert_eq!(plot.len(), 4, "four plot sides");
    let sides: Vec<f64> = plot.iter().map(|l| length(l.from, l.to)).collect();
    assert!(sides.iter().any(|s| (s - 60.0).abs() <= 0.5), "{sides:?}");
    assert!(sides.iter().any(|s| (s - 80.0).abs() <= 0.5), "{sides:?}");
    // Everything inside the frame.
    for l in &d.lines {
        for p in [l.from, l.to] {
            assert!(
                p[0] >= 0.0 && p[0] <= FRAME[0] && p[1] >= 0.0 && p[1] <= FRAME[1],
                "{p:?}"
            );
        }
    }
    // Each side labelled by its figure, never by a number; the envelope's area too.
    for n in 1..=4 {
        assert!(
            d.labels
                .iter()
                .any(|l| l.figure == format!("plot.edge.{n}.length"))
        );
    }
    assert!(d.labels.iter().any(|l| l.figure == "envelope.area"));
    assert_eq!(
        d.lines
            .iter()
            .filter(|l| l.layer == Layer::Envelope)
            .count(),
        4
    );
    assert_eq!(
        d.lines.iter().filter(|l| l.layer == Layer::Block).count(),
        4
    );
}

#[test]
fn v6_the_axonometric_view_shows_each_block_with_its_footprint_and_height() {
    let d = axonometric(&f2_with_a1(), FRAME).expect("a view");
    // From the south-west: X = (x − y)·cos 30°, Y = (x + y)·sin 30° + z, metres. The view's
    // extent: X from (0 − 40)·0.8660 = −34.64 to (30 − 0)·0.8660 = 25.98, 60.62 m; Y from 0
    // to the top of A1's far corner (20 + 30)·0.5 + 12 = 37 m. At 1:500, 121.2 × 74 mm,
    // inside the frame; at 1:200, 303 mm, too wide. So 1:500.
    assert_eq!(d.scale, 500);
    let k = 1000.0 / 500.0;
    let c30 = 3f64.sqrt() / 2.0;
    let project = |x: f64, y: f64, z: f64| [(x - y) * c30 * k, ((x + y) * 0.5 + z) * k];
    // The paper position of the plot's corner (0, 0, 0) is the drawing's offset; every corner
    // of A1's top must sit at offset + its projection, within 0.1 mm.
    let origin = d
        .lines
        .iter()
        .filter(|l| l.layer == Layer::Plot)
        .flat_map(|l| [l.from, l.to])
        .min_by(|a, b| a[1].total_cmp(&b[1]))
        .expect("the plot's nearest corner");
    let faces: Vec<_> = d.faces.iter().filter(|f| f.layer == Layer::Block).collect();
    // Visible from the south-west: the top, the south and the west faces.
    assert_eq!(faces.len(), 3, "{faces:?}");
    let top = faces.last().expect("the top is drawn last");
    for (x, y) in [(10.0, 10.0), (20.0, 10.0), (20.0, 30.0), (10.0, 30.0)] {
        let p = project(x, y, 12.0);
        let want = [origin[0] + p[0], origin[1] + p[1]];
        assert!(
            top.points.iter().any(|q| length(*q, want) <= 0.1),
            "top corner ({x}, {y}, 12): want {want:?}, got {:?}",
            top.points
        );
    }
    // The ground corner of the south-west edge, (10, 10, 0), on the south face.
    let p = project(10.0, 10.0, 0.0);
    let want = [origin[0] + p[0], origin[1] + p[1]];
    assert!(
        faces
            .iter()
            .any(|f| f.points.iter().any(|q| length(*q, want) <= 0.1))
    );
}

#[test]
fn v17_bad_input_names_the_plot_or_the_block_and_the_other_view_is_drawn() {
    let mut no_plot = f2_with_a1();
    no_plot.plot.clear();
    for d in [plan(&no_plot, FRAME), axonometric(&no_plot, FRAME)] {
        assert_eq!(d.expect_err("no plot").code, "core.drawings.no_plot");
    }
    // A block with no height: the axonometric view names it; the plan is still drawn.
    let mut flat = f2_with_a1();
    flat.blocks[0].height = 0.0;
    let e = axonometric(&flat, FRAME).expect_err("no height");
    assert_eq!(e.code, "core.drawings.bad_block");
    assert!(e.message.contains("a1"), "{}", e.message);
    assert!(plan(&flat, FRAME).is_ok());
    // A block with no footprint: both views name it or skip it; the plan is still drawn.
    let mut empty = f2_with_a1();
    empty.blocks[0].footprint.clear();
    assert_eq!(
        axonometric(&empty, FRAME).expect_err("no footprint").code,
        "core.drawings.bad_block"
    );
    let p = plan(&empty, FRAME).expect("the plan without the bad block");
    assert_eq!(p.skipped, vec!["a1".to_string()]);
    // A plot too large for 1:2000 in the frame: 400 m on paper is 200 mm at 1:2000.
    let mut huge = f2_with_a1();
    huge.plot = rect(0.0, 0.0, 400.0, 100.0);
    assert_eq!(
        plan(&huge, FRAME).expect_err("too large").code,
        "core.drawings.too_large"
    );
    // Not a number anywhere: refused, never a panic.
    let mut nan = f2_with_a1();
    nan.plot[1][0] = f64::NAN;
    assert_eq!(
        plan(&nan, FRAME).expect_err("nan").code,
        "core.drawings.no_plot"
    );
    let mut nan_block = f2_with_a1();
    nan_block.blocks[0].height = f64::NAN;
    assert_eq!(
        axonometric(&nan_block, FRAME).expect_err("nan").code,
        "core.drawings.bad_block"
    );
}

fn block(id: &str, x0: f64, y0: f64, x1: f64, y1: f64, base: f64, height: f64) -> BlockShape {
    BlockShape {
        id: id.into(),
        footprint: rect(x0, y0, x1, y1),
        base,
        height,
    }
}

/// The index of the first face drawn with a corner at the paper point of (x, y, z), within
/// 0.1 mm; the plot's nearest corner is (0, 0, 0) as in V6.
fn drawn_at(d: &drawing::Drawing, scale: f64, x: f64, y: f64, z: f64) -> Vec<usize> {
    let origin = d
        .lines
        .iter()
        .filter(|l| l.layer == Layer::Plot)
        .flat_map(|l| [l.from, l.to])
        .min_by(|a, b| a[1].total_cmp(&b[1]))
        .unwrap();
    let k = 1000.0 / scale;
    let c30 = 3f64.sqrt() / 2.0;
    let want = [
        origin[0] + (x - y) * c30 * k,
        origin[1] + ((x + y) * 0.5 + z) * k,
    ];
    d.faces
        .iter()
        .enumerate()
        .filter(|(_, f)| f.points.iter().any(|q| length(*q, want) <= 0.1))
        .map(|(i, _)| i)
        .collect()
}

#[test]
fn review_a_small_near_tower_is_drawn_over_a_long_slab_behind_it() {
    // Review of module B, finding 1: slab L (0,10)-(40,12), 3 m; tower S (30,0)-(32,2), 20 m.
    // The mean corner of L is nearer than S's (31 against 32), yet S stands in front of L:
    // its footprint is wholly south-east of L's south side. S's top must be drawn after
    // every face of L.
    let mut scene = f2_with_a1();
    scene.plot = rect(0.0, 0.0, 40.0, 12.0);
    scene.envelope.clear();
    scene.blocks = vec![
        block("L", 0.0, 10.0, 40.0, 12.0, 0.0, 3.0),
        block("S", 30.0, 0.0, 32.0, 2.0, 0.0, 20.0),
    ];
    let d = axonometric(&scene, FRAME).expect("a view");
    let s = f64::from(d.scale);
    let tower_top = *drawn_at(&d, s, 32.0, 2.0, 20.0).iter().max().unwrap();
    let slab_last = *drawn_at(&d, s, 40.0, 12.0, 3.0).iter().max().unwrap();
    assert!(
        tower_top > slab_last,
        "tower top {tower_top}, slab's last face {slab_last}"
    );
}

#[test]
fn review_a_tower_on_a_podium_is_drawn_after_the_podium() {
    // Finding 1, stacked: podium (0,0)-(20,20), 3 m; tower (10,10)-(20,20) from 3 m, 30 m
    // high. The podium's top must not cover the tower: every tower face comes after it.
    let mut scene = f2_with_a1();
    scene.envelope.clear();
    scene.blocks = vec![
        block("T", 10.0, 10.0, 20.0, 20.0, 3.0, 30.0),
        block("P", 0.0, 0.0, 20.0, 20.0, 0.0, 3.0),
    ];
    let d = axonometric(&scene, FRAME).expect("a view");
    let s = f64::from(d.scale);
    // The podium's top has the corner (0, 0, 3); a tower face has the corner (10, 10, 33).
    let podium_top = *drawn_at(&d, s, 0.0, 0.0, 3.0).iter().max().unwrap();
    let tower_first = *drawn_at(&d, s, 10.0, 10.0, 33.0).iter().min().unwrap();
    assert!(
        tower_first > podium_top,
        "tower {tower_first}, podium top {podium_top}"
    );
}

#[test]
fn review_a_low_block_in_front_is_drawn_over_a_tall_block_behind() {
    // A tall block far behind, (30,30)-(32,32) 60 m, and a low block in front, (20,20)-(28,28)
    // 3 m: the low block's top covers the foot of the tall one, so it is drawn later.
    let mut scene = f2_with_a1();
    scene.envelope.clear();
    scene.blocks = vec![
        block("low", 20.0, 20.0, 28.0, 28.0, 0.0, 3.0),
        block("tall", 30.0, 30.0, 32.0, 32.0, 0.0, 60.0),
    ];
    let d = axonometric(&scene, FRAME).expect("a view");
    let s = f64::from(d.scale);
    let low_top = *drawn_at(&d, s, 28.0, 28.0, 3.0).iter().max().unwrap();
    let tall_last = *drawn_at(&d, s, 30.0, 30.0, 0.0).iter().max().unwrap();
    assert!(low_top > tall_last, "low top {low_top}, tall {tall_last}");
}

#[test]
fn v6_every_visible_corner_of_a1_is_drawn_at_its_height() {
    // Review finding 9: the south and west faces reach 12 m at every corner.
    let d = axonometric(&f2_with_a1(), FRAME).expect("a view");
    let s = f64::from(d.scale);
    for (x, y) in [(10.0, 10.0), (20.0, 10.0), (10.0, 30.0)] {
        for z in [0.0, 12.0] {
            assert!(
                !drawn_at(&d, s, x, y, z).is_empty(),
                "corner ({x}, {y}, {z})"
            );
        }
    }
}

#[test]
fn review_labels_stand_outside_a_plot_entered_clockwise() {
    // Finding 4: F2 entered clockwise. The south side's label sits below the plot's lowest
    // line on paper, as it does for the counter-clockwise outline.
    let mut scene = f2_with_a1();
    scene.plot.reverse();
    let d = plan(&scene, FRAME).expect("a plan");
    let bottom = d
        .lines
        .iter()
        .filter(|l| l.layer == Layer::Plot)
        .flat_map(|l| [l.from[1], l.to[1]])
        .fold(f64::INFINITY, f64::min);
    let lowest_label = d
        .labels
        .iter()
        .map(|l| l.at[1])
        .fold(f64::INFINITY, f64::min);
    assert!(
        lowest_label < bottom,
        "label at {lowest_label}, plot bottom at {bottom}"
    );
}

#[test]
fn review_the_messages_are_the_cards_and_too_large_holds_for_both_views() {
    let mut none = f2_with_a1();
    none.plot.clear();
    assert_eq!(
        plan(&none, FRAME).expect_err("no plot").message,
        "There is no plot to draw."
    );
    let mut huge = f2_with_a1();
    huge.plot = rect(0.0, 0.0, 400.0, 100.0);
    huge.blocks.clear();
    assert_eq!(
        axonometric(&huge, FRAME).expect_err("too large").code,
        "core.drawings.too_large"
    );
}

#[test]
fn review_2_a_short_block_behind_a_long_front_block_is_drawn_first() {
    // Second review of module B: a long front block A (0,0)-(100,10) and a shorter block B
    // (10,15)-(20,25) behind it, both 30 m from the ground. B lies wholly north of A's north
    // side, so A stands in front: every face of A comes after every face of B.
    let mut scene = f2_with_a1();
    scene.plot = rect(0.0, 0.0, 100.0, 30.0);
    scene.envelope.clear();
    scene.blocks = vec![
        block("A", 0.0, 0.0, 100.0, 10.0, 0.0, 30.0),
        block("B", 10.0, 15.0, 20.0, 25.0, 0.0, 30.0),
    ];
    let d = axonometric(&scene, FRAME).expect("a view");
    let s = f64::from(d.scale);
    let a_first = *drawn_at(&d, s, 0.0, 0.0, 30.0).iter().min().unwrap();
    let b_last = *drawn_at(&d, s, 20.0, 15.0, 30.0).iter().max().unwrap();
    assert!(
        a_first > b_last,
        "A's first face {a_first}, B's last face {b_last}"
    );
}
