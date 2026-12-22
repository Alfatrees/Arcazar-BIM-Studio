//! B0.7 V26 (R25): `massing.propose` puts equal rectangular elements inside the buildable shape,
//! as large as the bye-law and the share asked for allow.
//!
//! The plot F2 is 30 × 40 m (1,200 m²) with its front to the south. TEST-A gives setbacks of 6 m
//! in front and 3 m on the other sides, so the buildable shape is 24 × 31 = 744 m²; a floor area
//! ratio of 1.5 = 1,800 m²; coverage of 0.4 = 480 m²; a height of 15 m. Every expected value
//! below is worked out from these by hand. Sides are cut down to 0.05 m, so a footprint of side s
//! may be smaller than asked by at most 0.05 × (width + depth), written beside each check.

use core_api::Project;
use serde_json::{Value, json};

const P: &str = "0193d000000070008000000000000001";
const O: &str = "0193d000000070008000000000000002";
const A: &str = "0193d000000070008000000000000003";

fn sheet() -> Value {
    let path = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("../../tests/rules/sheets/TEST-A.json");
    serde_json::from_str(&std::fs::read_to_string(path).unwrap()).unwrap()
}

fn apply(p: &mut Project, command: &Value) {
    let r = json!({"command": command, "author": {"person": A}, "time": 1});
    let answer: Value = serde_json::from_str(&p.apply(&r.to_string())).unwrap();
    assert!(answer.get("ok").is_some(), "{answer}");
}

fn project(outline: &Value, with_sheet: bool) -> Project {
    let mut p = Project::open(&json!({"project": P, "option": O}).to_string()).unwrap();
    let n = outline.as_array().unwrap().len();
    let edges: Vec<Value> = (0..n)
        .map(|i| {
            if i == 0 {
                json!({"role": "front", "road_width": 12.0})
            } else {
                json!({"role": "side", "road_width": null})
            }
        })
        .collect();
    apply(
        &mut p,
        &json!({"name": "site.set_plot", "version": 1, "args": {"outline": outline, "edges": edges}}),
    );
    if with_sheet {
        apply(
            &mut p,
            &json!({"name": "rules.attach", "version": 1, "args": {"sheet": sheet(), "authority": null}}),
        );
    }
    p
}

fn f2() -> Project {
    project(
        &json!([
            [0.0, 0.0, 0.0],
            [30.0, 0.0, 0.0],
            [30.0, 40.0, 0.0],
            [0.0, 40.0, 0.0]
        ]),
        true,
    )
}

fn ask(p: &Project, args: &Value) -> Value {
    serde_json::from_str(&p.query(&json!({"name": "massing.propose", "args": args}).to_string()))
        .unwrap()
}

fn best(p: &Project, args: &Value) -> Value {
    let a = ask(p, args);
    a["ok"]["candidates"][0].clone()
}

fn num(v: &Value) -> f64 {
    v.as_f64().unwrap_or_else(|| panic!("not a number: {v}"))
}

/// Puts a candidate's elements in the project as `block.add` takes them, and reads the core's
/// own check of the model: every element inside, and the figures the candidate stated.
fn placed(p: &mut Project, c: &Value) -> Value {
    for (i, e) in c["elements"].as_array().unwrap().iter().enumerate() {
        let mut args = e.clone();
        args["id"] = json!(format!("0193d0000000700080000000000001{i:02x}"));
        args["parent"] = json!("site");
        apply(p, &json!({"name": "block.add", "version": 2, "args": args}));
    }
    let r: Value =
        serde_json::from_str(&p.query(&json!({"name": "rules.results", "args": {}}).to_string()))
            .unwrap();
    let check = r["ok"]["check"].clone();
    assert!(check.is_object(), "{r}");
    for b in check["blocks"].as_array().unwrap() {
        assert_eq!(b["outcome"], "pass", "{b}");
    }
    assert!((num(&check["far"]["used"]) - num(&c["floor_area"])).abs() < 1e-6);
    check
}

#[test]
fn one_element_of_four_floors_uses_the_whole_floor_area() {
    // 1,800 ÷ 4 floors = 450 m² a floor, under the coverage of 480 m². A square of 21.21 m fits
    // in 24 × 31 m. Cut down to 0.05 m: 21.20 × 21.20 = 449.44 m²; × 4 = 1,797.76 m².
    let mut p = f2();
    let c = best(&p, &json!({"blocks": 1, "floors": 4, "share": 1.0}));
    assert!((num(&c["footprint_area"]) - 449.44).abs() < 1e-6, "{c}");
    assert!((num(&c["floor_area"]) - 1797.76).abs() < 1e-6);
    // 1,797.76 ÷ 1,800 = 0.998756
    assert!((num(&c["share"]) - 0.998_755_555).abs() < 1e-6);
    assert_eq!(c["limited_by"], Value::Null);
    for k in ["envelope", "coverage", "floor_area_ratio", "height"] {
        assert_eq!(c["outcomes"][k], "pass", "{k}");
    }
    let check = placed(&mut p, &c);
    assert_eq!(check["height"]["used"], json!(12.0));
}

#[test]
fn coverage_limits_a_low_building() {
    // Three floors would need 600 m² each; coverage allows 480. A square of 21.909 m: 21.90 ×
    // 21.90 = 479.61 m²; × 3 = 1,438.83 m² = 0.79935 of 1,800.
    let c = best(&f2(), &json!({"blocks": 1, "floors": 3, "share": 1.0}));
    assert!((num(&c["footprint_area"]) - 479.61).abs() < 1e-6, "{c}");
    assert!((num(&c["share"]) - 0.799_35).abs() < 1e-6);
    assert_eq!(c["limited_by"], "coverage");
}

#[test]
fn two_elements_stand_apart_by_the_gap() {
    // 80% of 1,800 = 1,440; ÷ (2 × 4) = 180 m² each: 13.416 m square, two in a row with 6 m
    // between = 32.8 m, more than 31, so they are not square. Whatever the shape, each is
    // 180 m² less at most 0.05 × (width + depth), and the space between them is 6 m or more.
    let mut p = f2();
    let c = best(&p, &json!({"blocks": 2, "floors": 4, "share": 0.8}));
    let e = c["elements"].as_array().unwrap();
    assert_eq!(e.len(), 2);
    let b = |i: usize| &e[i]["footprint"]["box"];
    let (w, d) = (num(&b(0)["width"]), num(&b(0)["depth"]));
    assert_eq!((w, d), (num(&b(1)["width"]), num(&b(1)["depth"])));
    assert!(
        w * d <= 180.0 + 1e-6 && w * d >= 180.0 - 0.05 * (w + d),
        "{w} × {d}"
    );
    let dx = (num(&b(0)["centre"][0]) - num(&b(1)["centre"][0])).abs();
    let dy = (num(&b(0)["centre"][1]) - num(&b(1)["centre"][1])).abs();
    let apart = f64::max(dx - w, dy - d);
    // The plot's sides run along the axes, so the boxes are either upright or turned a quarter.
    let turned = f64::max(dx - d, dy - w);
    assert!(f64::max(apart, turned) >= 6.0 - 1e-6, "{c}");
    placed(&mut p, &c);
}

#[test]
fn three_equal_elements_of_three_floors() {
    // Coverage 480 ÷ 3 = 160 m² each, less than 1,800 ÷ 9 = 200. In a row they take
    // 3w + 12 ≤ 31, so w ≤ 6.33 and 6.33 × 24 = 152 m²: a row across the depth cannot reach 160;
    // the best is 6.30 × 24.00 = 151.2 m².
    let mut p = f2();
    let c = best(&p, &json!({"blocks": 3, "floors": 3, "share": 1.0}));
    assert_eq!(c["elements"].as_array().unwrap().len(), 3);
    assert!((num(&c["footprint_area"]) - 151.2).abs() < 1.0, "{c}");
    assert_eq!(c["limited_by"], "space");
    placed(&mut p, &c);
}

#[test]
fn a_height_over_the_limit_is_shown_not_hidden() {
    // Six floors of 3 m = 18 m, over 15 m.
    let c = best(&f2(), &json!({"blocks": 1, "floors": 6, "share": 1.0}));
    assert_eq!(c["outcomes"]["height"], "fail");
    // Five floors of 3 m = 15 m, exactly the limit.
    let c = best(&f2(), &json!({"blocks": 1, "floors": 5, "share": 1.0}));
    assert_eq!(c["outcomes"]["height"], "pass");
}

#[test]
fn a_turned_and_a_five_sided_plot_hold_their_elements() {
    // F2 turned by 30°: the same areas as in the first test.
    let turn = |x: f64, y: f64| {
        let (s, c) = (0.5, 3f64.sqrt() / 2.0);
        json!([x * c - y * s, x * s + y * c, 0.0])
    };
    let mut p = project(
        &json!([
            turn(0.0, 0.0),
            turn(30.0, 0.0),
            turn(30.0, 40.0),
            turn(0.0, 40.0)
        ]),
        true,
    );
    let c = best(&p, &json!({"blocks": 1, "floors": 4, "share": 1.0}));
    assert!((num(&c["footprint_area"]) - 449.44).abs() < 1e-6, "{c}");
    placed(&mut p, &c);
    // An L: 40 × 40 with a 20 × 20 corner taken out. Every candidate stays inside it.
    let l = json!([
        [0.0, 0.0, 0.0],
        [40.0, 0.0, 0.0],
        [40.0, 20.0, 0.0],
        [20.0, 20.0, 0.0],
        [20.0, 40.0, 0.0],
        [0.0, 40.0, 0.0]
    ]);
    for blocks in 1..=4 {
        let args = json!({"blocks": blocks, "floors": 4, "share": 1.0});
        let n = ask(&project(&l, true), &args)["ok"]["candidates"]
            .as_array()
            .map_or(0, Vec::len);
        assert!(n >= 1, "{blocks} elements");
        for i in 0..n {
            let mut p = project(&l, true);
            let c = ask(&p, &args)["ok"]["candidates"][i].clone();
            assert_eq!(c["number"], json!(i + 1));
            placed(&mut p, &c);
        }
    }
}

#[test]
fn the_same_question_has_the_same_answer() {
    let args = json!({"blocks": 4, "floors": 3, "share": 0.7});
    assert_eq!(ask(&f2(), &args), ask(&f2(), &args));
}

#[test]
fn what_cannot_be_done_says_why() {
    let refused = |p: &Project, args: Value| ask(p, &args)["error"].clone();
    let good = json!({"blocks": 1, "floors": 4, "share": 1.0});
    let e = refused(
        &project(
            &json!([
                [0.0, 0.0, 0.0],
                [30.0, 0.0, 0.0],
                [30.0, 40.0, 0.0],
                [0.0, 40.0, 0.0]
            ]),
            false,
        ),
        good.clone(),
    );
    assert_eq!(e["module"], "core.api.no_massing", "{e}");
    assert!(e["message"].as_str().unwrap().contains("bye-law"), "{e}");
    // A plot of 5 × 8 m: the setbacks leave nothing.
    let e = refused(
        &project(
            &json!([
                [0.0, 0.0, 0.0],
                [5.0, 0.0, 0.0],
                [5.0, 8.0, 0.0],
                [0.0, 8.0, 0.0]
            ]),
            true,
        ),
        good.clone(),
    );
    assert_eq!(e["module"], "core.api.no_massing", "{e}");
    // Elements stand on the site already.
    let mut p = f2();
    let c = best(&p, &good);
    placed(&mut p, &c);
    let e = refused(&p, good);
    assert_eq!(e["module"], "core.api.no_massing", "{e}");
    assert!(e["message"].as_str().unwrap().contains("already"), "{e}");
    for bad in [
        json!({"blocks": 0, "floors": 4, "share": 1.0}),
        json!({"blocks": 7, "floors": 4, "share": 1.0}),
        json!({"blocks": 1, "floors": 0, "share": 1.0}),
        json!({"blocks": 1, "floors": 101, "share": 1.0}),
        json!({"blocks": 1, "floors": 4, "share": 0.0}),
        json!({"blocks": 1, "floors": 4, "share": 1.5}),
        json!({"blocks": 1, "floors": 4, "share": 1.0, "floor_height": 0.0}),
        json!({"blocks": 2, "floors": 4, "share": 1.0, "gap": -1.0}),
    ] {
        let e = refused(&f2(), bad.clone());
        assert_eq!(e["module"], "core.api.bad_request", "{bad}: {e}");
    }
}

/// The plots of the five reference sites (`tests/reference-sites/`), each with its own sheet of
/// Uttar Pradesh, and 60 random plots of four to seven sides with TEST-A: every candidate lies
/// inside the buildable shape by the core's own check of the model, takes no more floor area
/// than asked, and states the share the model then has.
#[test]
fn every_candidate_fits_on_the_reference_sites_and_on_random_plots() {
    let root = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../..");
    let mut cases = Vec::new();
    for entry in std::fs::read_dir(root.join("tests/reference-sites")).unwrap() {
        let path = entry.unwrap().path();
        let name = path.file_name().unwrap().to_string_lossy().to_string();
        if !name.starts_with("site-") {
            continue;
        }
        let text = std::fs::read_to_string(&path).unwrap();
        let from = text.find("```json").unwrap() + 7;
        let to = from + text[from..].find("```").unwrap();
        let data: Value = serde_json::from_str(&text[from..to]).unwrap();
        let file = format!(
            "packs/rule-sheets/up/da-{}.json",
            data["sheet"].as_str().unwrap()
        );
        let sheet: Value =
            serde_json::from_str(&std::fs::read_to_string(root.join(&file)).expect(&file)).unwrap();
        cases.push((name, data["site"].clone(), sheet));
    }
    assert_eq!(cases.len(), 5);
    let mut x: u64 = 20_261_222;
    println!("seed {x}");
    let mut next = |low: f64, high: f64| {
        x = x
            .wrapping_mul(6_364_136_223_846_793_005)
            .wrapping_add(1_442_695_040_888_963_407);
        #[allow(clippy::cast_precision_loss)]
        let part = (x >> 11) as f64 / (1u64 << 53) as f64;
        low + (high - low) * part
    };
    for i in 0..60u32 {
        let n = 4 + i % 4;
        let outline: Vec<Value> = (0..n)
            .map(|k| {
                let a = (f64::from(k) + next(-0.3, 0.3)) * std::f64::consts::TAU / f64::from(n);
                let r = next(18.0, 45.0);
                json!([r * a.cos(), r * a.sin(), 0.0])
            })
            .collect();
        let edges: Vec<Value> = (0..n)
            .map(|k| json!({"role": if k == 0 { "front" } else { "side" }, "road_width": if k == 0 { json!(12.0) } else { Value::Null }}))
            .collect();
        cases.push((
            format!("random {i}"),
            json!({"outline": outline, "edges": edges}),
            sheet(),
        ));
    }
    let mut proposed = 0;
    for (name, site, sheet) in cases {
        for blocks in [1, 2, 4] {
            let share = 0.75;
            let authority =
                (!name.starts_with("random")).then_some("Lucknow Development Authority");
            let sides = site["edges"].as_array().unwrap();
            let edges: Vec<Value> = sides
                .iter()
                .map(|e| json!({"role": e["role"], "road_width": e["road_width"]}))
                .collect();
            let side_two: Vec<usize> = (0..sides.len())
                .filter(|i| sides[*i]["side_two"] == json!(true))
                .collect();
            let mut facts = json!({"side_two": side_two});
            for k in ["area_class", "circle_rate"] {
                if !site[k].is_null() {
                    facts[k] = site[k].clone();
                }
            }
            let open = || {
                let mut p = Project::open(&json!({"project": P, "option": O}).to_string()).unwrap();
                for (name, args) in [
                    (
                        "site.set_plot",
                        json!({"outline": site["outline"], "edges": edges}),
                    ),
                    (
                        "rules.attach",
                        json!({"sheet": sheet, "authority": authority}),
                    ),
                    ("rules.set_facts", json!({"facts": facts})),
                ] {
                    // A site without facts has nothing to set.
                    if args != json!({"facts": {"side_two": []}}) {
                        apply(&mut p, &json!({"name": name, "version": 1, "args": args}));
                    }
                }
                p
            };
            let a = ask(
                &open(),
                &json!({"blocks": blocks, "floors": 3, "share": share}),
            );
            let Some(all) = a["ok"]["candidates"].as_array() else {
                assert_eq!(a["error"]["module"], "core.api.no_massing", "{name}: {a}");
                continue;
            };
            for c in all {
                let check = placed(&mut open(), c);
                let base = num(&check["far"]["base"]);
                assert!(num(&c["floor_area"]) <= base * share + 0.01, "{name}: {c}");
                assert!((num(&c["share"]) - num(&check["far"]["used"]) / base).abs() < 1e-9);
                proposed += 1;
            }
        }
    }
    println!("{proposed} candidates");
    assert!(proposed > 200, "{proposed}");
}
