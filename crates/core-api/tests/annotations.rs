//! B0.21 module A, `core.api`: the question `annotations.plan` (V6, V7, and the shape of its
//! answer). The site is P1 of `report_data.rs`: a plot of 30 × 40 m, sheet TEST-A (front 6 m,
//! rear and sides 3 m, ratio 1.5, coverage 40%), and element A1 of 10 × 20 m, 4 floors of 3 m.
//! By hand: plot 1,200 m²; envelope 24 × 31 = 744 m²; A1's footprint 200 m², height 12 m;
//! ratio 800 ÷ 1200 = 0.67 of 1.50; coverage 200 ÷ 1200 = 16.7% of 40.0%.

use core_api::Project;
use serde_json::{Value, json};

const A1: &str = "0193d0000000700080000000000000a1";
const ROOM: &str = "0193d0000000700080000000000000b1";

fn sheet() -> Value {
    let p = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("../../tests/rules/sheets/TEST-A.json");
    serde_json::from_str(&std::fs::read_to_string(&p).unwrap()).unwrap()
}

fn apply(p: &mut Project, command: Value) {
    let a: Value = serde_json::from_str(
        &p.apply(
            &json!({"command": command, "author": {"person": "0193d000000070008000000000000003"},
                "time": 1})
            .to_string(),
        ),
    )
    .unwrap();
    assert!(a.get("ok").is_some(), "{a}");
}

fn project(with: Option<Value>) -> Project {
    let mut p = Project::open(
        &json!({"project": "0193d000000070008000000000000001",
                "option": "0193d000000070008000000000000002"})
        .to_string(),
    )
    .unwrap();
    apply(
        &mut p,
        json!({"name": "site.set_plot", "version": 1, "args": {
            "outline": [[0.0, 0.0, 0.0], [30.0, 0.0, 0.0], [30.0, 40.0, 0.0], [0.0, 40.0, 0.0]],
            "edges": [{"role": "front", "road_width": 12.0}, {"role": "side", "road_width": null},
                      {"role": "rear", "road_width": null}, {"role": "side", "road_width": null}]}}),
    );
    if let Some(s) = with {
        apply(
            &mut p,
            json!({"name": "rules.attach", "version": 1, "args": {"sheet": s, "authority": null}}),
        );
    }
    apply(
        &mut p,
        json!({"name": "block.add", "version": 2, "args": {
            "id": A1, "parent": "site", "name": "Tower one",
            "footprint": {"box": {"centre": [15.0, 20.0], "width": 10.0, "depth": 20.0, "rotation": 0.0}},
            "floors": 4, "floor_height": 3.0, "base_level": 0.0}}),
    );
    p
}

fn query(p: &Project, args: &Value) -> Value {
    serde_json::from_str(&p.query(&json!({"name": "annotations.plan", "args": args}).to_string()))
        .unwrap()
}

/// The whole site at 20 px a metre in 1200 × 1100 px, everything shown.
fn view() -> Value {
    json!({
        "frame": [1200.0, 1100.0], "centre": [15.0, 20.0], "px_per_m": 20.0, "line": 16.0,
        "widths": {}, "taken": [], "items": [A1],
        "show": {"names": true, "areas": true, "heights": true, "sides": true, "plot": true,
                 "envelope": true, "setbacks": true, "ratios": true}
    })
}

/// Asks, gives each text asked for 8 px a letter, and asks again, as the screen does.
fn labels(p: &Project, mut args: Value) -> Value {
    let first = query(p, &args);
    let texts = first["ok"]["unmeasured"]
        .as_array()
        .unwrap_or_else(|| panic!("{first}"));
    for t in texts {
        let t = t.as_str().unwrap();
        #[allow(clippy::cast_precision_loss)]
        let w = 8.0 * t.chars().count() as f64;
        args["widths"][t] = json!(w);
    }
    let a = query(p, &args);
    assert_eq!(a["ok"]["unmeasured"], json!([]), "{a}");
    a["ok"].clone()
}

fn said(a: &Value, item: &str) -> (String, String) {
    let l = a["labels"]
        .as_array()
        .unwrap()
        .iter()
        .find(|l| l["item"] == item)
        .unwrap_or_else(|| panic!("no label for {item}: {a}"));
    (
        l["name"].as_str().unwrap_or("").to_string(),
        l["figure"].as_str().unwrap().to_string(),
    )
}

#[test]
fn v6_every_figure_is_the_cores_in_the_projects_units() {
    let mut p = project(Some(sheet()));
    let a = labels(&p, view());
    assert_eq!(
        said(&a, A1),
        ("Tower one".into(), "200.00 m², height 12.00 m".into())
    );
    assert_eq!(said(&a, "plot"), ("Plot".into(), "1,200.00 m²".into()));
    assert_eq!(
        said(&a, "envelope"),
        ("Envelope".into(), "744.00 m²".into())
    );
    assert_eq!(said(&a, "plot.edge.1").1, "30.00 m");
    assert_eq!(said(&a, "plot.edge.2").1, "40.00 m");
    // In feet: 200 m² ÷ 0.09290304 = 2,152.78 ft²; 12 m ÷ 0.3048 = 39.370 ft = 39′-4 1/2″
    // (0.370 × 12 = 4.44 in, to the nearest eighth 4 1/2).
    apply(
        &mut p,
        json!({"name": "project.set_info", "version": 1, "args": {"name": "Feet", "units": "ft",
            "number_format": {"decimals": 2, "grouping": "international"}}}),
    );
    let a = labels(&p, view());
    assert_eq!(said(&a, A1).1, "2,152.78 ft², height 39′-4 1/2″");
}

#[test]
fn v7_the_ratio_the_coverage_and_the_setbacks_are_figures_without_a_source() {
    let p = project(Some(sheet()));
    let a = labels(&p, view());
    let is = |item: &str, name: &str, figure: &str| {
        assert_eq!(said(&a, item), (name.into(), figure.into()), "{item}");
    };
    is("far", "Floor area ratio", "0.67 of 1.50");
    is("coverage", "Ground coverage", "16.7% of 40.0%");
    is("setback.1", "Setback", "6.00 m");
    let all = a.to_string();
    for word in ["TEST-A", "clause", "source", "§"] {
        assert!(!all.contains(word), "{word} in {all}");
    }
}

#[test]
fn v7_an_unverified_value_says_so_and_a_verified_one_does_not() {
    // Every value of TEST-A is verified; here the front setback alone is not.
    let mut s = sheet();
    for v in s["values"].as_array_mut().unwrap() {
        if v["key"] == "setback.front" {
            v["status"] = json!("unverified");
        }
    }
    let p = project(Some(s));
    let a = labels(&p, view());
    assert_eq!(said(&a, "setback.1").1, "6.00 m, unverified");
    assert_eq!(said(&a, "setback.3").1, "3.00 m");
    // The envelope rests on all four setbacks.
    assert_eq!(said(&a, "envelope").1, "744.00 m², unverified");
}

#[test]
fn only_what_is_asked_for_is_labelled() {
    let p = project(Some(sheet()));
    let mut v = view();
    for k in [
        "areas", "heights", "sides", "plot", "envelope", "setbacks", "ratios",
    ] {
        v["show"][k] = json!(false);
    }
    let a = labels(&p, v.clone());
    assert_eq!(a["labels"].as_array().unwrap().len(), 1, "{a}");
    assert_eq!(said(&a, A1), ("Tower one".into(), String::new()));
    v["items"] = json!([]);
    assert_eq!(labels(&p, v)["labels"], json!([]));
}

#[test]
fn without_a_bye_law_the_plan_is_still_labelled() {
    let p = project(None);
    let a = labels(&p, view());
    said(&a, A1);
    said(&a, "plot");
    assert!(!a.to_string().contains("Setback"), "{a}");
}

#[test]
fn a_room_is_named_inside_its_outline_and_kept_off_what_is_taken() {
    let mut p = project(None);
    let level: String = {
        let a: Value = serde_json::from_str(
            &p.query(&json!({"name": "children", "args": {"id": A1}}).to_string()),
        )
        .unwrap();
        a["ok"][0]["id"]
            .as_str()
            .unwrap_or_else(|| panic!("{a}"))
            .to_string()
    };
    apply(
        &mut p,
        json!({"name": "space.place", "version": 1, "args": {"id": ROOM, "level": level,
            "type": "living_room", "name": "Living room",
            "outline": [[11.0, 12.0, 0.0], [19.0, 12.0, 0.0], [19.0, 18.0, 0.0], [11.0, 18.0, 0.0]]}}),
    );
    let mut v = view();
    v["items"] = json!([A1, ROOM]);
    let a = labels(&p, v.clone());
    assert_eq!(said(&a, ROOM), ("Living room".into(), "48.00 m²".into()));
    let place = |a: &Value| -> Vec<f64> {
        let l = a["labels"]
            .as_array()
            .unwrap()
            .iter()
            .find(|l| l["item"] == ROOM)
            .unwrap();
        l["box"]
            .as_array()
            .unwrap()
            .iter()
            .map(|v| v.as_f64().unwrap())
            .collect()
    };
    // At 20 px a metre about (15, 20) in 1200 × 1100, x = 600 + 20 (X − 15) and
    // y = 550 − 20 (Y − 20): the room is 520..680 × 590..710 px, left, top, right, bottom.
    let b = place(&a);
    assert!(
        b[0] >= 520.0 && b[1] >= 590.0 && b[2] <= 680.0 && b[3] <= 710.0,
        "{b:?}"
    );
    // Its middle taken by a grip: the label moves off it and stays in the room.
    v["taken"] = json!([[590.0, 640.0, 610.0, 660.0]]);
    let c = place(&labels(&p, v));
    assert!(
        c[0] >= 520.0 && c[1] >= 590.0 && c[2] <= 680.0 && c[3] <= 710.0,
        "{c:?}"
    );
    assert!(
        c[3] <= 640.0 || c[1] >= 660.0 || c[2] <= 590.0 || c[0] >= 610.0,
        "{c:?}"
    );
}

#[test]
fn a_view_that_is_not_a_size_is_refused() {
    let p = project(None);
    for (key, bad) in [
        ("frame", json!([0.0, 100.0])),
        ("frame", json!([1e9, 100.0])),
        ("px_per_m", json!(0.0)),
        ("line", json!(-1.0)),
    ] {
        let mut v = view();
        v[key] = bad;
        let a = query(&p, &v);
        assert_eq!(a["error"]["module"], "core.api.bad_request", "{key}: {a}");
    }
}
