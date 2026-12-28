//! B0.5 T5: the plot-entry arithmetic as JSON calls of the entry point, the `entry` record
//! of `site.set_plot` through them, the display data, and the list of question names.
//! The numbers themselves are proved in `geom2d` and `interop` (V3 to V6); here the calls
//! must carry them across the boundary unchanged.

use core_api::{
    Project, QUERIES, close_traverse, north_angle, read_dxf, to_geo, to_local, traverse_bearings,
    traverse_sides_angles,
};
use serde_json::{Value, json};

const P: &str = "0193d000000070008000000000000001";
const O: &str = "0193d000000070008000000000000002";
const A: &str = "0193d000000070008000000000000003";

fn parse(text: &str) -> Value {
    serde_json::from_str(text).unwrap()
}

fn ok(text: &str) -> Value {
    let v = parse(text);
    assert!(v.get("ok").is_some(), "{v}");
    v["ok"].clone()
}

fn code(text: &str) -> String {
    parse(text)["error"]["code"]
        .as_str()
        .unwrap_or_else(|| panic!("{text}"))
        .to_string()
}

fn dxf(name: &str) -> Vec<u8> {
    std::fs::read(format!(
        "{}/../../tests/dxf/{name}",
        env!("CARGO_MANIFEST_DIR")
    ))
    .unwrap()
}

#[test]
fn plot_calls_local_coordinates_both_ways() {
    let pin = json!({"latitude": 26.8467, "longitude": 80.9462});
    let pts = ok(&to_local(
        &json!({"pin": pin, "places": [pin, {"latitude": 26.8467, "longitude": 80.9472}]})
            .to_string(),
    ));
    let p = pts["points"].as_array().unwrap();
    assert_eq!(p.len(), 2);
    assert!(p[0][0].as_f64().unwrap().abs() < 1e-9);
    // 0.001° of longitude east at 26.8467° N: about 99.4 m east, a few centimetres south.
    let x = p[1][0].as_f64().unwrap();
    assert!(x > 99.0 && x < 100.0, "{x}");
    let back = ok(&to_geo(&json!({"pin": pin, "points": [p[1]]}).to_string()));
    let lon = back["places"][0]["longitude"].as_f64().unwrap();
    assert!((lon - 80.9472).abs() < 1e-11, "{lon}");
    assert_eq!(
        code(&to_local(
            &json!({"pin": {"latitude": 95.0, "longitude": 0.0}, "places": []}).to_string()
        )),
        "InvalidArgument"
    );
    assert_eq!(code(&to_geo("{")), "InvalidArgument");
}

#[test]
fn plot_calls_table_8_1_by_sides_and_by_bearings() {
    let sides = json!([30.0, 18.9737, 25.2389, 17.0, 24.0]);
    let a = ok(&traverse_sides_angles(
        &json!({"start": [0.0, 0.0], "first_bearing_deg": 90.0, "sides": sides,
            "interior_angles_deg": [108.4349, 105.2551, 118.2374, 118.0725, 90.0]})
        .to_string(),
    ));
    let b = ok(&traverse_bearings(
        &json!({"start": [0.0, 0.0], "bearings_deg": [90.0, 18.4349, 303.6901, 241.9275, 180.0],
            "distances": sides})
        .to_string(),
    ));
    for (t, what) in [(&a, "sides and angles"), (&b, "bearings")] {
        assert_eq!(t["points"].as_array().unwrap().len(), 6, "{what}");
        assert!(t["misclosure"]["length"].as_f64().unwrap() < 1e-3, "{what}");
        let closed = ok(&close_traverse(
            &json!({"points": t["points"], "closing": "none"}).to_string(),
        ));
        assert_eq!(closed["outline"].as_array().unwrap().len(), 5);
        let area = closed["area"].as_f64().unwrap();
        assert!((area - 891.0).abs() <= 0.01, "{what}: {area}");
    }
    // Hand sum of the typed angles: 108.4349 + 105.2551 + 118.2374 + 118.0725 + 90
    // = 539.9999°, against (5 − 2) × 180 = 540°: −0.0001° from the printed rounding.
    let am = a["angular_misclosure_deg"].as_f64().unwrap();
    assert!((am + 0.0001).abs() < 1e-9, "angular misclosure {am}°");
    assert!(b["angular_misclosure_deg"].is_null());
}

#[test]
fn plot_calls_table_8_2_closures() {
    let t = ok(&traverse_bearings(
        &json!({"start": [0.0, 0.0], "bearings_deg": [90.0, 0.0, 270.0, 180.0],
            "distances": [30.0, 40.0, 30.0, 39.9]})
        .to_string(),
    ));
    assert!((t["misclosure"]["length"].as_f64().unwrap() - 0.1).abs() < 1e-9);
    let straight = ok(&close_traverse(
        &json!({"points": t["points"], "closing": "straight_edge"}).to_string(),
    ));
    assert_eq!(straight["outline"].as_array().unwrap().len(), 5);
    assert!((straight["area"].as_f64().unwrap() - 1200.0).abs() < 1e-6);
    let compass = ok(&close_traverse(
        &json!({"points": t["points"], "closing": "compass"}).to_string(),
    ));
    let v = &compass["outline"];
    // 0.1 × 30 / 139.9 below the second corner (tests/web/derive_misclosure.py).
    assert!((v[1][1].as_f64().unwrap() + 0.1 * 30.0 / 139.9).abs() < 1e-9);
    assert!((compass["misclosure"]["length"].as_f64().unwrap() - 0.1).abs() < 1e-9);
    assert_eq!(
        code(&close_traverse(
            &json!({"points": t["points"], "closing": "spread"}).to_string()
        )),
        "InvalidArgument"
    );
    assert_eq!(
        code(&traverse_bearings(
            &json!({"start": [0.0, 0.0], "bearings_deg": [0.0], "distances": [1.0]}).to_string()
        )),
        "InvalidArgument"
    );
}

#[test]
fn plot_calls_read_dxf() {
    let r = ok(&read_dxf(&dxf("f5-millimetres.dxf"), "{}"));
    assert_eq!(r["file_units"], "mm");
    assert_eq!(r["units"], "mm");
    let o = &r["outlines"][0];
    assert_eq!(o["layer"], "PLOT");
    assert!((o["area"].as_f64().unwrap() - 891.0).abs() < 1e-6);
    // Placed at the pin: the bounding box (0..36, 0..32) centred on the origin.
    assert_eq!(o["centre"], json!([18.0, 16.0]));
    assert_eq!(o["outline"][0], json!([-18.0, -16.0, 0.0]));

    assert_eq!(code(&read_dxf(&dxf("no-units.dxf"), "{}")), "UnitsNeeded");
    let m = ok(&read_dxf(
        &dxf("no-units.dxf"),
        &json!({"units": "m"}).to_string(),
    ));
    assert!(m["file_units"].is_null());
    assert!((m["outlines"][0]["area"].as_f64().unwrap() - 891.0).abs() < 1e-6);
    // No turn asked: the answer's rotation is 0 radians.
    assert_eq!(r["rotation"], 0.0);
    // A quarter turn, typed as 90 degrees: (−18, −16) → (16, −18). The answer gives the
    // turn in radians for `site.set_plot`: 90 × π / 180 = π / 2.
    let turned = ok(&read_dxf(
        &dxf("f5-metres.dxf"),
        &json!({"rotation_deg": 90.0}).to_string(),
    ));
    let v = &turned["outlines"][0]["outline"][0];
    assert!(
        (v[0].as_f64().unwrap() - 16.0).abs() < 1e-9
            && (v[1].as_f64().unwrap() + 18.0).abs() < 1e-9,
        "{v}"
    );
    let rotation = turned["rotation"].as_f64().unwrap();
    assert!(
        (rotation - std::f64::consts::FRAC_PI_2).abs() < 1e-12,
        "{rotation}"
    );
    // 30 degrees is π / 6 radians.
    let thirty = ok(&read_dxf(
        &dxf("f5-metres.dxf"),
        &json!({"rotation_deg": 30.0}).to_string(),
    ));
    let rotation = thirty["rotation"].as_f64().unwrap();
    assert!(
        (rotation - std::f64::consts::FRAC_PI_6).abs() < 1e-12,
        "{rotation}"
    );
    // Radians are no longer taken: the old field is refused, not silently ignored.
    assert_eq!(
        code(&read_dxf(
            &dxf("f5-metres.dxf"),
            &json!({"rotation": 1.0}).to_string()
        )),
        "InvalidArgument"
    );

    assert_eq!(
        code(&read_dxf(
            b"not a drawing",
            &json!({"units": "m"}).to_string()
        )),
        "UnreadableFile"
    );
    assert_eq!(
        code(&read_dxf(
            &dxf("f5-metres.dxf"),
            &json!({"units": "furlong"}).to_string()
        )),
        "InvalidArgument"
    );
    // The F7 arc comes through as a bulge.
    let arc = ok(&read_dxf(&dxf("f7-arc.dxf"), "{}"));
    assert_eq!(arc["outlines"][0]["outline"][1][2], 1.0);
    assert_eq!(arc["outlines"][0]["has_arcs"], true);
}

#[test]
fn plot_entry_through_the_entry_point() {
    let mut p = Project::open(&json!({"project": P, "option": O}).to_string()).unwrap();
    let t = ok(&traverse_bearings(
        &json!({"start": [0.0, 0.0], "bearings_deg": [90.0, 0.0, 270.0, 180.0],
            "distances": [30.0, 40.0, 30.0, 39.9]})
        .to_string(),
    ));
    let c = ok(&close_traverse(
        &json!({"points": t["points"], "closing": "compass"}).to_string(),
    ));
    let n = c["outline"].as_array().unwrap().len();
    let edges: Vec<Value> = (0..n)
        .map(|_| json!({"role": "side", "road_width": null}))
        .collect();
    let command = json!({"name": "site.set_plot", "version": 1, "args": {
        "outline": c["outline"], "edges": edges,
        "entry": {"method": "bearings", "misclosure": c["misclosure"]["length"], "closing": "compass"}}});
    let applied =
        ok(&p.apply(&json!({"command": command, "author": {"person": A}, "time": 1}).to_string()));
    assert_eq!(
        applied["entry"]["command"]["args"]["entry"]["closing"],
        "compass"
    );
    let totals = ok(&p.query(&json!({"name": "site_totals"}).to_string()));
    // The compass rule keeps the outline's area close to, not equal to, 1200 m².
    assert!(
        (totals["plot_area"].as_f64().unwrap() - 1200.0).abs() < 5.0,
        "{totals}"
    );
}

#[test]
fn plot_query_names_are_all_answered() {
    let p = Project::open(&json!({"project": P, "option": O}).to_string()).unwrap();
    assert_eq!(
        QUERIES,
        [
            "object",
            "children",
            "site_totals",
            "history",
            "options",
            "site",
            // B0.27: the sides of the plot.
            "site.sides",
            "steps",
            "project",
            // B0.11 module B3 (D-091): the register rows and the levels.
            "elements",
            "readiness",
            "definitions",
            // B0.11 module D1 (D-097): the Properties panel's units and answers.
            "show",
            "read",
            "element_properties",
            "read_property",
            // B0.12 module D (D-102, second addendum): the planning questions.
            "space",
            "grid",
            "programme.from_template",
            "programme.totals",
            // B0.15 (D-183): the programme beside the design.
            "programme.comparison",
            "programme.read_table",
            "programme.difference",
            "programme.table",
            "adjacency.score",
            "planning.conflicts",
            "grid.propose",
            "planning.snap",
            // B0.18 T22 (fault C6): where a dragged room's moved edges snap.
            "planning.snap_move",
            // B0.18 T2 (R7): where a grid clicked on a block starts.
            "grid.start",
            "layout.check",
            "templates",
            "relations",
            // B0.18 T10 (R13): the space-type list for "Add room".
            "space_types",
            // B0.14 T9: the design graph's links of one kind from one node.
            "links",
            // B0.14 T9 (D-133): the stored-state and result fingerprints.
            "fingerprints",
            // B0.14 T11a (D-135): the project's catalogue pin, and the
            // catalogue's definitions for the kinds the model has.
            "pin",
            "kind_definitions",
            "report_data",
            "drawing",
            // B0.6 module D: the rule questions.
            "rules.load",
            "rules.resolve",
            "rules.envelope",
            "rules.permissible",
            "rules.room_minimum",
            "rules.check",
            "rules.results",
            "rules.update_preview",
            "rules.governing",
            "rules.table",
            // B0.21: the plan's labels.
            "annotations.plan",
            "annotations.sheet",
            // B0.7: the massing proposed.
            "massing.propose",
            "massing.met",
            // B0.7 repairs: what to look at before keeping a design.
            "massing.look",
            // B0.27 R17: an agent's proposal as a ghost over the design.
            "proposal.shapes",
            "proposal.difference",
            // B0.28: the views of the project, what each shows, and its layers.
            "views",
            "view.drawing",
            "view.plan",
            "layers",
        ]
    );
    for name in QUERIES {
        let args = match *name {
            "object" | "children" => json!({"id": "site"}),
            _ => json!({}),
        };
        let a = parse(&p.query(&json!({"name": name, "args": args}).to_string()));
        // `object` of `site` is no object; any answer but "no question named" will do.
        let msg = a["error"]["message"].as_str().unwrap_or("");
        assert!(!msg.contains("no question named"), "{name}: {a}");
    }
    let bad = parse(&p.query(&json!({"name": "everything"}).to_string()));
    assert!(
        bad["error"]["message"]
            .as_str()
            .unwrap()
            .contains("no question named")
    );
}

#[test]
fn plot_display_through_the_entry_point() {
    let mut p = Project::open(&json!({"project": P, "option": O}).to_string()).unwrap();
    let author = json!({"person": A});
    for (i, c) in [
        json!({"name": "site.set_plot", "version": 1, "args": {
            "outline": [[0.0, 0.0, 0.0], [30.0, 0.0, 0.0], [30.0, 40.0, 0.0], [0.0, 40.0, 0.0]],
            "edges": [{"role": "side", "road_width": null}, {"role": "side", "road_width": null},
                      {"role": "side", "road_width": null}, {"role": "side", "road_width": null}]}}),
        json!({"name": "sketch.add", "version": 1, "args": {"id": "0193d000000070008000000000000a01",
            "parent": "site", "label": "b", "target_area": null, "shape": {"box": {"centre": [15.0, 20.0],
            "width": 10.0, "depth": 20.0, "rotation": 0.0, "floors": 4, "floor_height": 3.0}}}}),
    ]
    .into_iter()
    .enumerate()
    {
        ok(&p.apply(&json!({"command": c, "author": author, "time": i}).to_string()));
    }
    let d = p.display();
    let index = ok(&d.index);
    let objects = index["objects"].as_array().unwrap();
    assert_eq!(objects.len(), 2);
    assert_eq!(objects[1]["kind"], "box");
    assert_eq!(objects[1]["height"], 12.0);
    assert_eq!(objects[1]["floors"], 4);
    let v = objects[1]["vertices"].as_array().unwrap();
    let end = (v[0].as_u64().unwrap() + v[1].as_u64().unwrap()) as usize;
    assert_eq!(end * 3, d.positions.len());
    assert!(!d.indices.is_empty() && !d.lines.is_empty());
}

/// B0.5 T13: the site's location and plot are read back through the `site` question, so a
/// reopened project shows its pin and its plot again.
#[test]
fn plot_site_question_answers_location_and_plot() {
    let mut p = Project::open(&json!({"project": P, "option": O}).to_string()).unwrap();
    let empty = ok(&p.query(&json!({"name": "site"}).to_string()));
    assert_eq!(empty, json!({"location": null, "plot": null}));
    let commands = [
        json!({"name": "site.set_location", "version": 1,
            "args": {"latitude": 26.8467, "longitude": 80.9462, "north_angle": 0.0}}),
        json!({"name": "site.set_plot", "version": 1, "args": {
            "outline": [[0.0, 0.0, 0.0], [30.0, 0.0, 0.0], [30.0, 40.0, 0.0], [0.0, 40.0, 0.0]],
            "edges": [{"role": "front"}, {"role": "side"}, {"role": "rear"}, {"role": "side"}],
            "entry": {"method": "trace", "misclosure": 0.0, "closing": "none"}}}),
    ];
    for (i, c) in commands.iter().enumerate() {
        ok(&p.apply(&json!({"command": c, "author": {"person": A}, "time": i}).to_string()));
    }
    let site = ok(&p.query(&json!({"name": "site"}).to_string()));
    assert_eq!(site["location"]["latitude"], 26.8467);
    assert_eq!(site["location"]["longitude"], 80.9462);
    assert_eq!(site["location"]["north_angle"], 0.0);
    assert_eq!(site["location"]["north_angle_deg"], 0.0);
    assert_eq!(site["plot"]["outline"], commands[1]["args"]["outline"]);
    assert_eq!(site["plot"]["entry"]["method"], "trace");
}

/// B0.5 T14, T15: each edge's length comes from the core with the outline, so the screen
/// shows the plot's dimensions without measuring anything itself.
#[test]
fn plot_calls_answer_edge_lengths() {
    let t = ok(&traverse_bearings(
        &json!({"start": [0.0, 0.0], "bearings_deg": [90.0, 0.0, 270.0, 180.0],
            "distances": [30.0, 40.0, 30.0, 39.9]})
        .to_string(),
    ));
    let straight = ok(&close_traverse(
        &json!({"points": t["points"], "closing": "straight_edge"}).to_string(),
    ));
    let lengths: Vec<f64> = straight["edge_lengths"]
        .as_array()
        .unwrap()
        .iter()
        .map(|v| v.as_f64().unwrap())
        .collect();
    // Table 8.2: the four typed sides, then the closing edge of 40 − 39.9 = 0.1 m.
    let expected = [30.0, 40.0, 30.0, 39.9, 0.1];
    assert_eq!(lengths.len(), expected.len());
    for (got, want) in lengths.iter().zip(expected) {
        assert!((got - want).abs() < 1e-9, "{lengths:?}");
    }
    // The public survey's known dimension (tests/dxf/README.md): edge 4, 92.6174 m.
    let survey = ok(&read_dxf(
        &dxf("public-survey.dxf"),
        &json!({"units": "m"}).to_string(),
    ));
    let e4 = survey["outlines"][0]["edge_lengths"][4].as_f64().unwrap();
    assert!((e4 - 92.6174).abs() < 0.001, "{e4}");
}

/// B0.5 T13: the north angle is typed in degrees and stored in radians; the `site` question
/// gives it back in both, so the screen converts nothing.
#[test]
fn plot_north_angle_typed_in_degrees_stored_in_radians() {
    // 90 × π / 180 = π / 2.
    let a = ok(&north_angle(&json!({"north_angle_deg": 90.0}).to_string()));
    let r = a["north_angle"].as_f64().unwrap();
    assert!((r - std::f64::consts::FRAC_PI_2).abs() < 1e-12, "{r}");
    // −180 degrees is −π.
    let a = ok(&north_angle(
        &json!({"north_angle_deg": -180.0}).to_string(),
    ));
    let r = a["north_angle"].as_f64().unwrap();
    assert!((r + std::f64::consts::PI).abs() < 1e-12, "{r}");
    assert_eq!(
        code(&north_angle(&json!({"north_angle": 1.0}).to_string())),
        "InvalidArgument"
    );

    // Stored as π / 6, shown as 30 degrees: π / 6 × 180 / π = 30.
    let mut p = Project::open(&json!({"project": P, "option": O}).to_string()).unwrap();
    let c = json!({"name": "site.set_location", "version": 1, "args": {"latitude": 26.8467,
        "longitude": 80.9462, "north_angle": std::f64::consts::FRAC_PI_6}});
    ok(&p.apply(&json!({"command": c, "author": {"person": A}, "time": 0}).to_string()));
    let site = ok(&p.query(&json!({"name": "site"}).to_string()));
    let d = site["location"]["north_angle_deg"].as_f64().unwrap();
    assert!((d - 30.0).abs() < 1e-12, "{d}");
    assert_eq!(site["location"]["north_angle"], std::f64::consts::FRAC_PI_6);
}

#[test]
fn v8_read_dxf_scaled_by_a_known_dimension() {
    // tests/dxf/known-dimension.dxf: 0.03 by 0.04 m as drawn. Edge 0 of outline 0 known to be
    // 30 m: factor 30 / 0.03 = 1000, edges 30, 40, 30, 40 m, area 0.0012 × 1000² = 1200 m².
    let r = ok(&read_dxf(
        &dxf("known-dimension.dxf"),
        &json!({"known": {"outline": 0, "edge": 0, "length": 30.0}}).to_string(),
    ));
    let o = &r["outlines"][0];
    let edges: Vec<f64> = o["edge_lengths"]
        .as_array()
        .unwrap()
        .iter()
        .map(|e| e.as_f64().unwrap())
        .collect();
    assert_eq!(edges.len(), 4, "{edges:?}");
    for (got, expected) in edges.iter().zip([30.0, 40.0, 30.0, 40.0]) {
        assert!(
            (got - expected).abs() <= 1e-3,
            "edge {got}, expected {expected} ± 1 mm"
        );
    }
    let area = o["area"].as_f64().unwrap();
    assert!(
        (area - 1200.0).abs() <= 0.01,
        "area {area}, expected 1200 ± 0.01 m²"
    );
    // Without a known dimension the drawing comes in as drawn: area 0.0012 m².
    let drawn = ok(&read_dxf(&dxf("known-dimension.dxf"), "{}"));
    let area = drawn["outlines"][0]["area"].as_f64().unwrap();
    assert!((area - 0.0012).abs() <= 1e-9, "area as drawn {area}");
    // A known length of 0 is refused in the card's words, with the module's code.
    let refused = parse(&read_dxf(
        &dxf("known-dimension.dxf"),
        &json!({"known": {"outline": 0, "edge": 0, "length": 0.0}}).to_string(),
    ));
    assert_eq!(refused["error"]["code"], "InvalidArgument", "{refused}");
    assert_eq!(
        refused["error"]["module"], "core.interop.invalid",
        "{refused}"
    );
    assert_eq!(
        refused["error"]["message"],
        "The known length must be more than 0"
    );
    // An outline that is not in the drawing is refused, not a crash.
    let refused = parse(&read_dxf(
        &dxf("known-dimension.dxf"),
        &json!({"known": {"outline": 3, "edge": 0, "length": 30.0}}).to_string(),
    ));
    assert_eq!(refused["error"]["code"], "InvalidArgument", "{refused}");
    assert_eq!(
        refused["error"]["module"], "core.api.bad_request",
        "{refused}"
    );
}

/// B0.27 R21: the corners of a plot already held keep its curves. A square of 20 m whose north
/// side is a half circle outwards (bulge 1, radius 10 m), by hand: 400 + pi * 100 / 2 =
/// 557.0796 m2; perimeter 60 + pi * 10 = 91.4159 m.
#[test]
fn corners_moved_by_hand_keep_the_curves_of_the_plot() {
    let square = json!([
        [0.0, 0.0],
        [20.0, 0.0],
        [20.0, 20.0],
        [0.0, 20.0],
        [0.0, 0.0]
    ]);
    let ask = |bulges: Value, closing: &str| {
        close_traverse(&json!({"points": square, "closing": closing, "bulges": bulges}).to_string())
    };
    let round = ok(&ask(json!([0.0, 0.0, 1.0, 0.0]), "none"));
    let pi = std::f64::consts::PI;
    assert!((round["area"].as_f64().unwrap() - (400.0 + pi * 50.0)).abs() < 1e-9);
    assert!((round["perimeter"].as_f64().unwrap() - (60.0 + pi * 10.0)).abs() < 1e-9);
    assert!((round["edge_lengths"][2].as_f64().unwrap() - pi * 10.0).abs() < 1e-9);
    assert_eq!(round["outline"][2], json!([20.0, 20.0, 1.0]));
    // One bulge for each side, and only where nothing is corrected.
    assert_eq!(code(&ask(json!([0.0, 1.0]), "none")), "InvalidArgument");
    assert_eq!(
        code(&ask(json!([0.0, 0.0, 1.0, 0.0]), "compass")),
        "InvalidArgument"
    );
}

/// The questions that read the plot, each with arguments it takes.
fn questions_of_the_plot() -> Vec<(&'static str, Value)> {
    let block = "0193d0000000700080000000000000a1";
    let show = json!({"names": true, "areas": true, "heights": true, "sides": true, "plot": true,
        "envelope": true, "setbacks": true, "ratios": true});
    let mut sheet = show.clone();
    sheet["sizes"] = json!(true);
    let mut all = vec![
        (
            "annotations.plan",
            json!({"frame": [1200.0, 1100.0], "centre": [15.0, 20.0], "px_per_m": 20.0,
                "line": 16.0, "widths": {}, "taken": [], "items": [block], "show": show}),
        ),
        (
            "annotations.sheet",
            json!({"text_mm": 2.5, "name_widths": {}, "figure_widths": {}, "items": [block],
                "grids": [], "show": sheet}),
        ),
    ];
    for view in ["plan", "axonometric"] {
        all.push(("drawing", json!({"view": view, "frame_mm": [170.0, 105.0]})));
    }
    all.push(("report_data", json!({"option": O})));
    for name in [
        "site.sides",
        "views",
        "rules.envelope",
        "rules.permissible",
        "rules.results",
        "massing.look",
    ] {
        all.push((name, json!({})));
    }
    all
}

/// B0.26 F37: a damaged design whose boundary has more or fewer corners than edges is what the
/// self-audit finds and mends. Until then every question is answered, with a figure or with a
/// refusal, and the core never stops. No side is marked on it: that would hide the damage.
#[test]
fn f37_no_question_stops_the_core_on_an_open_boundary() {
    let sheet: Value = serde_json::from_str(
        &std::fs::read_to_string(format!(
            "{}/../../tests/rules/sheets/TEST-A.json",
            env!("CARGO_MANIFEST_DIR")
        ))
        .unwrap(),
    )
    .unwrap();
    let edge = json!({"role": "side", "road_width": null});
    let command = |name: &str, version: u32, args: Value| json!({"name": name, "version": version, "args": args});
    let request = |c: &Value| json!({"command": c, "author": {"person": A}, "time": 1}).to_string();
    let plot = command(
        "site.set_plot",
        1,
        json!({"outline": [[0.0, 0.0, 0.0], [30.0, 0.0, 0.0], [30.0, 40.0, 0.0], [0.0, 40.0, 0.0]],
            "edges": [{"role": "front", "road_width": 12.0}, edge, edge, edge]}),
    );
    let before = [
        command(
            "rules.attach",
            1,
            json!({"sheet": sheet, "authority": null}),
        ),
        command(
            "block.add",
            2,
            json!({"id": "0193d0000000700080000000000000a1", "parent": "site", "name": "Tower",
                "footprint": {"box": {"centre": [15.0, 20.0], "width": 10.0, "depth": 20.0,
                    "rotation": 0.0}},
                "floors": 4, "floor_height": 3.0, "base_level": 0.0}),
        ),
        plot,
    ];
    // The roles as they were stored, and as a person marked them, also on the last edge.
    for front in [None, Some(1), Some(3)] {
        for damage in ["a corner more", "a corner less", "no edges"] {
            let mut p = Project::open(&json!({"project": P, "option": O}).to_string()).unwrap();
            let front = front.map(|e| command("site.set_front", 1, json!({"edge": e})));
            let mut entries: Vec<Value> = before
                .iter()
                .chain(&front)
                .map(|c| ok(&p.apply(&request(c)))["entry"].clone())
                .collect();
            let held = &mut entries.last_mut().unwrap()["change"]["site"][1]["plot"];
            match damage {
                "a corner more" => {
                    let corners = held["outline"].as_array_mut().unwrap();
                    corners.push(json!([0.0, 0.5, 0.0]));
                }
                "a corner less" => {
                    held["outline"].as_array_mut().unwrap().pop();
                }
                _ => held["edges"] = json!([]),
            }
            let opened = json!({"project": P, "option": O, "entries": entries}).to_string();
            let mut p = Project::open(&opened).unwrap();
            for name in QUERIES {
                p.query(&json!({"name": name, "args": {}}).to_string());
            }
            for (name, args) in questions_of_the_plot() {
                let a = parse(&p.query(&json!({"name": name, "args": args}).to_string()));
                let read = a["error"]["module"] != "core.api.bad_request";
                assert!(read, "{name} was not asked: {a}");
            }
            for view in ok(&p.query(&json!({"name": "views"}).to_string()))
                .as_array()
                .unwrap()
            {
                for name in ["view.drawing", "view.plan"] {
                    p.query(&json!({"name": name, "args": {"key": view["key"]}}).to_string());
                }
            }
            parse(&p.display().index);
            let sides = ok(&p.query(&json!({"name": "site.sides"}).to_string()));
            // The new corner lies on the line of the fourth side, so there are still four.
            let expected = if damage == "a corner less" { 3 } else { 4 };
            assert_eq!(
                sides["sides"].as_array().unwrap().len(),
                expected,
                "{damage}: {sides}"
            );
            for (name, args) in [
                ("site.set_front", json!({"edge": 2})),
                ("site.set_side", json!({"edge": 0, "role": "side"})),
                ("site.set_bend", json!({"vertex": 0, "joined": true})),
            ] {
                let a = parse(&p.apply(&request(&command(name, 1, args))));
                let why = a["error"]["message"].as_str().unwrap_or_default();
                assert!(why.contains("not closed"), "{name}, {damage}: {a}");
            }
            // Drawn again, also as the old one corrected by hand, the plot is whole.
            let last = if damage == "a corner less" { 2 } else { 3 };
            for from in [
                None,
                Some(json!([[], [], [], []])),
                Some(json!([[0], [1], [2], [last]])),
            ] {
                let mut p = Project::open(&opened).unwrap();
                let mut again = before[2].clone();
                if let Some(from) = from {
                    again["version"] = json!(2);
                    again["args"]["edges"] = json!([edge, edge, edge, edge]);
                    again["args"]["from_edges"] = from;
                }
                ok(&p.apply(&request(&again)));
                let side = command("site.set_side", 1, json!({"edge": 2, "role": "rear"}));
                ok(&p.apply(&request(&side)));
            }
        }
    }
}
