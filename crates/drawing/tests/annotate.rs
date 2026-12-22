//! B0.21 module A, `core.drawings`: the plan's labels (V3, V4, V5, V9). Sizes are millimetres
//! on the drawing, y up. A line of text is 4 mm high and every width is given by the test, so
//! each expected box is worked by hand beside it.

use std::collections::BTreeMap;

use drawing::{Annotated, AnnotatedItem, Options, Place, annotate};

fn rect(x0: f64, y0: f64, x1: f64, y1: f64) -> Vec<[f64; 2]> {
    vec![[x0, y0], [x1, y0], [x1, y1], [x0, y1]]
}

fn item(id: &str, place: Place, outline: Vec<[f64; 2]>, name: &str, figure: &str) -> AnnotatedItem {
    AnnotatedItem {
        id: id.into(),
        place,
        outline,
        name: Some(name.into()),
        figure: figure.into(),
    }
}

/// Every text `w` mm wide.
fn wide(items: &[AnnotatedItem], w: f64) -> Options {
    let mut widths = BTreeMap::new();
    for i in items {
        widths.insert(i.figure.clone(), w);
        if let Some(n) = &i.name {
            widths.insert(n.clone(), w);
        }
    }
    Options {
        widths,
        ..Options::default()
    }
}

fn shared(a: [f64; 4], b: [f64; 4]) -> bool {
    a[0] < b[1] - 1e-6 && b[0] < a[1] - 1e-6 && a[2] < b[3] - 1e-6 && b[2] < a[3] - 1e-6
}

fn none_overlap(d: &Annotated, taken: &[[f64; 4]], what: &str) {
    for (i, a) in d.labels.iter().enumerate() {
        for b in &d.labels[i + 1..] {
            assert!(!shared(a.room, b.room), "{what}: {a:?} over {b:?}");
        }
        for t in taken {
            assert!(!shared(a.room, *t), "{what}: {a:?} over the taken {t:?}");
        }
    }
}

#[test]
fn v3_an_element_is_named_just_below_it_and_a_room_inside_it() {
    // Element 40..80 × 50..90; its label, 20 wide and two lines (8 mm) high, is centred on
    // x = 60 with its top 1 mm under y = 50: 50..70 × 41..49.
    // Room 45..75 × 60..80, middle (60, 70): the label's box lies inside the room.
    let items = [
        item(
            "a",
            Place::Below,
            rect(40.0, 50.0, 80.0, 90.0),
            "TOWER",
            "80.00 m²",
        ),
        item(
            "r",
            Place::Inside,
            rect(45.0, 60.0, 75.0, 80.0),
            "BEDROOM",
            "15.00 m²",
        ),
    ];
    let d = annotate(&items, &[], &[], [120.0, 120.0], &wide(&items, 20.0));
    assert_eq!(d.key.len(), 0, "{d:?}");
    let of = |id: &str| d.labels.iter().find(|l| l.item == id).unwrap().room;
    for (got, want) in of("a").iter().zip([50.0, 70.0, 41.0, 49.0]) {
        assert!((got - want).abs() < 1e-9, "{:?}", of("a"));
    }
    let r = of("r");
    assert!(
        r[0] >= 45.0 && r[1] <= 75.0 && r[2] >= 60.0 && r[3] <= 80.0,
        "{r:?}"
    );
    none_overlap(&d, &[], "v3");
}

#[test]
fn v5_two_rooms_of_one_outline_can_both_be_read() {
    // 30 × 30: two labels of 20 × 8 fit, one over the other.
    let roomy = [
        item(
            "a",
            Place::Inside,
            rect(10.0, 10.0, 40.0, 40.0),
            "BEDROOM",
            "12.00 m²",
        ),
        item(
            "b",
            Place::Inside,
            rect(10.0, 10.0, 40.0, 40.0),
            "LIVING",
            "17.98 m²",
        ),
    ];
    let d = annotate(&roomy, &[], &[], [100.0, 100.0], &wide(&roomy, 20.0));
    assert_eq!((d.labels.len(), d.key.len()), (2, 0), "{d:?}");
    none_overlap(&d, &[], "roomy");
    // 32 × 10: one label of 20 × 8 fits, leaving 6 beside it, where a number (3 wide, 1.5 from
    // the label and 0.5 from the side) fits; it is listed with its name and figure.
    let tight = [
        item(
            "a",
            Place::Inside,
            rect(10.0, 10.0, 42.0, 20.0),
            "BEDROOM",
            "12.00 m²",
        ),
        item(
            "b",
            Place::Inside,
            rect(10.0, 10.0, 42.0, 20.0),
            "LIVING",
            "17.98 m²",
        ),
    ];
    let d = annotate(&tight, &[], &[], [100.0, 100.0], &wide(&tight, 20.0));
    assert_eq!(d.labels.len(), 2, "{d:?}");
    assert_eq!(d.key.len(), 1, "{d:?}");
    assert_eq!((d.key[0].marker, d.key[0].item.as_str()), (1, "b"));
    assert_eq!(d.key[0].name.as_deref(), Some("LIVING"));
    assert_eq!(d.key[0].figure, "17.98 m²");
    none_overlap(&d, &[], "tight");
}

#[test]
fn an_item_with_no_room_even_for_a_number_is_counted_and_not_drawn() {
    // 2 × 2: no text and no number (3 × 4) fits inside.
    let items = [item(
        "a",
        Place::Inside,
        rect(10.0, 10.0, 12.0, 12.0),
        "WC",
        "2.00 m²",
    )];
    let d = annotate(&items, &[], &[], [100.0, 100.0], &wide(&items, 20.0));
    assert_eq!(
        (d.labels.len(), d.key.len(), d.left_out),
        (0, 0, 1),
        "{d:?}"
    );
}

#[test]
fn an_item_out_of_the_view_has_no_label_and_is_not_counted() {
    let items = [
        item(
            "off",
            Place::Below,
            rect(200.0, 10.0, 230.0, 40.0),
            "A",
            "1.00 m²",
        ),
        // Its lower edge is under the view's: its label's place cannot be seen.
        item(
            "half",
            Place::Below,
            rect(10.0, -20.0, 60.0, 40.0),
            "B",
            "2.00 m²",
        ),
    ];
    let d = annotate(&items, &[], &[], [100.0, 100.0], &wide(&items, 20.0));
    assert_eq!(
        (d.labels.len(), d.key.len(), d.left_out),
        (0, 0, 0),
        "{d:?}"
    );
}

#[test]
fn a_name_or_a_figure_alone_is_one_line_high() {
    let mut a = item("a", Place::Below, rect(40.0, 50.0, 80.0, 90.0), "TOWER", "");
    let d = annotate(
        std::slice::from_ref(&a),
        &[],
        &[],
        [120.0, 120.0],
        &wide(&[a.clone()], 20.0),
    );
    // One line of 4 mm, its top 1 mm under the element: 45..49.
    assert!((d.labels[0].room[2] - 45.0).abs() < 1e-9, "{d:?}");
    a.name = None;
    a.figure = "80.00 m²".into();
    let d = annotate(
        std::slice::from_ref(&a),
        &[],
        &[],
        [120.0, 120.0],
        &wide(&[a.clone()], 20.0),
    );
    assert!((d.labels[0].room[2] - 45.0).abs() < 1e-9, "{d:?}");
}

#[test]
fn a_side_reads_away_from_its_plot_whichever_way_round_it_was_drawn() {
    // The south side of a plot 20..80 × 30..90: outside is under y = 30.
    for (a, b, inward) in [
        ([20.0, 30.0], [80.0, 30.0], [0.0, 1.0]),
        ([80.0, 30.0], [20.0, 30.0], [0.0, 1.0]),
    ] {
        let items = [AnnotatedItem {
            id: "plot.edge.1".into(),
            place: Place::Side { inward },
            outline: vec![a, b],
            name: None,
            figure: "30.00 m".into(),
        }];
        let d = annotate(&items, &[], &[], [100.0, 100.0], &wide(&items, 20.0));
        assert!(d.labels[0].room[3] < 30.0, "{d:?}");
    }
}

/// xorshift64: the same numbers on every computer, from the seed printed.
struct Rng(u64);
impl Rng {
    fn next(&mut self, lo: f64, hi: f64) -> f64 {
        self.0 ^= self.0 << 13;
        self.0 ^= self.0 >> 7;
        self.0 ^= self.0 << 17;
        #[allow(clippy::cast_precision_loss)]
        let u = (self.0 >> 11) as f64 / (1_u64 << 53) as f64;
        lo + u * (hi - lo)
    }
}

#[test]
fn v4_no_label_overlaps_another_on_200_random_plans() {
    let seed = 20_261_222_u64;
    println!("seed {seed}");
    let mut r = Rng(seed);
    let (mut labels, mut keyed) = (0, 0);
    for plan in 0..200 {
        let mut items = Vec::new();
        for e in 0..6 {
            let (x, y) = (r.next(0.0, 200.0), r.next(0.0, 130.0));
            let (w, h) = (r.next(5.0, 70.0), r.next(5.0, 60.0));
            items.push(item(
                &format!("e{e}"),
                Place::Below,
                rect(x, y, x + w, y + h),
                "TOWER",
                "1 m²",
            ));
            for k in 0..3 {
                let (rx, ry) = (x + r.next(0.0, w / 2.0), y + r.next(0.0, h / 2.0));
                let o = rect(rx, ry, rx + w / 2.0, ry + h / 2.0);
                items.push(item(&format!("e{e}r{k}"), Place::Inside, o, "ROOM", "2 m²"));
            }
        }
        let taken = [[90.0, 120.0, 60.0, 80.0]];
        let o = wide(&items, r.next(8.0, 25.0));
        let sides = |o: &[[f64; 2]]| -> Vec<[[f64; 2]; 2]> {
            (0..o.len()).map(|k| [o[k], o[(k + 1) % o.len()]]).collect()
        };
        let of = |below: bool| {
            items
                .iter()
                .filter(move |i| (i.place == Place::Below) == below)
        };
        // The rooms' sides are lines drawn, as the core gives them.
        let lines: Vec<_> = of(false).flat_map(|i| sides(&i.outline)).collect();
        let d = annotate(&items, &lines, &taken, [260.0, 180.0], &o);
        let what = format!("seed {seed}, plan {plan}");
        none_overlap(&d, &taken, &what);
        for l in &d.labels {
            let b = l.room;
            assert!(
                b[0] >= -1e-6 && b[1] <= 260.0 + 1e-6 && b[2] >= -1e-6 && b[3] <= 180.0 + 1e-6,
                "{what}: {l:?} leaves the frame"
            );
            // Every side here runs along x or y: a line inside the box is one it shares area
            // with once drawn a hair wide.
            let elements = of(true).flat_map(|i| sides(&i.outline));
            for [p, q] in lines.iter().copied().chain(elements) {
                let hair = [
                    p[0].min(q[0]) - 1e-5,
                    p[0].max(q[0]) + 1e-5,
                    p[1].min(q[1]) - 1e-5,
                    p[1].max(q[1]) + 1e-5,
                ];
                assert!(!shared(b, hair), "{what}: {l:?} crosses {p:?} to {q:?}");
            }
            if !l.item.contains('r') {
                for i in of(true).filter(|i| i.id != l.item) {
                    let (a, c) = (i.outline[0], i.outline[2]);
                    let on = shared(b, [a[0], c[0], a[1], c[1]]);
                    assert!(!on, "{what}: {l:?} lies on {}", i.id);
                }
            }
        }
        labels += d.labels.len();
        keyed += d.key.len();
    }
    // The property is not empty: most items are labelled, and some by a number.
    assert!(
        labels > 1000 && keyed > 50,
        "{labels} labels, {keyed} numbers"
    );
}

#[test]
fn review_6_a_narrow_room_is_named_wherever_it_lies() {
    // Two rooms of one outline, 21.3 mm wide for a text of 20 mm: 1.3 mm to spare, less than
    // two steps of the search. Both labels (8 mm high) fit in 40 mm, at any place of the view.
    for x in [10.0, 10.3, 10.6, 11.15] {
        let o = || rect(x, 20.0, x + 21.3, 60.0);
        let items = [
            item("a", Place::Inside, o(), "ONE", "1 m²"),
            item("b", Place::Inside, o(), "TWO", "2 m²"),
        ];
        let lines: Vec<_> = (0..4).map(|k| [o()[k], o()[(k + 1) % 4]]).collect();
        let d = annotate(&items, &lines, &[], [100.0, 100.0], &wide(&items, 20.0));
        assert_eq!((d.labels.len(), d.key.len()), (2, 0), "at {x}: {d:?}");
    }
}

#[test]
fn review_9_a_number_grows_with_the_text() {
    // A line of 8 mm, twice the report's: a digit takes 4 mm, and 1 mm more.
    let items = [item(
        "a",
        Place::Inside,
        rect(10.0, 10.0, 30.0, 30.0),
        "HALL",
        "1 m²",
    )];
    let mut o = wide(&items, 50.0);
    o.line_mm = 8.0;
    let d = annotate(&items, &[], &[], [100.0, 100.0], &o);
    let b = d.labels[0].room;
    assert_eq!(d.labels[0].marker, Some(1));
    assert!(
        (b[1] - b[0] - 5.0).abs() < 1e-9 && (b[3] - b[2] - 8.0).abs() < 1e-9,
        "{b:?}"
    );
}

#[test]
fn an_element_among_touching_ones_has_its_number_on_itself() {
    // Nine elements of 30 x 30 mm side by side, three by three, and a text of 28 mm. The
    // middle one has an element on every side: only its own ground is left, and it is enough.
    let items: Vec<_> = (0..9_u32)
        .map(|k| {
            let (x, y) = (
                f64::from(k % 3) * 30.0 + 50.0,
                f64::from(k / 3) * 30.0 + 50.0,
            );
            let o = rect(x, y, x + 30.0, y + 30.0);
            item(
                &format!("e{k}"),
                Place::Below,
                o,
                &format!("E{k}"),
                &format!("{k} m²"),
            )
        })
        .collect();
    let d = annotate(&items, &[], &[], [200.0, 200.0], &wide(&items, 28.0));
    assert_eq!((d.labels.len(), d.left_out), (9, 0), "{d:?}");
    let l = d.labels.iter().find(|l| l.item == "e4").unwrap();
    assert!(l.marker.is_some());
    let b = l.room;
    assert!(
        b[0] >= 80.0 && b[1] <= 110.0 && b[2] >= 80.0 && b[3] <= 110.0,
        "{b:?}"
    );
    none_overlap(&d, &[], "touching");
}
