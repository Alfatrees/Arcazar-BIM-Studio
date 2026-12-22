//! Check V9 of B0.21 (R10): the labels of a plan of 200 rooms, and of one of 200 elements,
//! placed again each time the view rests, in under 50 ms for rooms and 100 ms for elements,
//! measured natively. Checking 200 elements against the bye-law takes about 30 ms of the second.
//! Then B0.7's `massing.propose` (R25): six elements on plots of 4, 50 and 200 curved sides, in
//! under a second.
//! Exits with 1 when over budget.
//!
//! Run with `just bench` (or `cargo bench -p core-api --bench speed`).
#![allow(clippy::disallowed_methods, clippy::disallowed_types)] // a speed check reads the clock

use std::process::ExitCode;
use std::time::Instant;

use core_api::Project;
use serde_json::{Value, json};

const A1: &str = "0193d0000000700080000000000000a1";

fn apply(p: &mut Project, command: &Value) {
    let author = json!({"person": "0193d000000070008000000000000003"});
    let a = p.apply(&json!({"command": command, "author": author, "time": 1}).to_string());
    assert!(a.contains("\"ok\""), "{a}");
}

fn ask(p: &Project, name: &str, args: &Value) -> Value {
    let a = p.query(&json!({"name": name, "args": args}).to_string());
    serde_json::from_str::<Value>(&a).unwrap()["ok"].clone()
}

fn plot() -> Project {
    let outline = json!([[0, 0, 0], [30, 0, 0], [30, 40, 0], [0, 40, 0]]);
    let role = |i| ["front", "side", "rear", "side"][i];
    plot_of(&outline, role)
}

fn plot_of(outline: &Value, role: impl Fn(usize) -> &'static str) -> Project {
    let mut p = Project::open(
        &json!({"project": "0193d000000070008000000000000001",
                "option": "0193d000000070008000000000000002"})
        .to_string(),
    )
    .unwrap();
    let edges: Vec<Value> = (0..outline.as_array().unwrap().len())
        .map(|i| json!({"role": role(i), "road_width": if i == 0 { json!(12) } else { json!(null) }}))
        .collect();
    apply(
        &mut p,
        &json!({"name": "site.set_plot", "version": 1, "args": {"outline": outline, "edges": edges}}),
    );
    let text = std::fs::read_to_string(
        std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("../../tests/rules/sheets/TEST-A.json"),
    )
    .unwrap();
    let sheet: Value = serde_json::from_str(&text).unwrap();
    apply(
        &mut p,
        &json!({"name": "rules.attach", "version": 1, "args": {"sheet": sheet, "authority": null}}),
    );
    p
}

fn block(p: &mut Project, id: &str, centre: [f64; 2], size: [f64; 2]) {
    apply(
        p,
        &json!({"name": "block.add", "version": 2, "args": {
            "id": id, "parent": "site", "name": "A1",
            "footprint": {"box": {"centre": centre, "width": size[0], "depth": size[1], "rotation": 0}},
            "floors": 4, "floor_height": 3, "base_level": 0}}),
    );
}

fn main() -> ExitCode {
    let mut p = plot();
    block(&mut p, A1, [15.0, 20.0], [10.0, 20.0]);
    let level = ask(&p, "children", &json!({"id": A1}))[0]["id"].clone();
    let mut items = vec![json!(A1)];
    // Ten across and twenty up, each 3 x 2 m, over the plot of 30 x 40 m.
    for i in 0..200_u32 {
        let id = format!("0193d00000007000800000000001{i:04x}");
        let (x, y) = (f64::from(i % 10) * 3.0, f64::from(i / 10) * 2.0);
        apply(
            &mut p,
            &json!({"name": "space.place", "version": 1, "args": {"id": id, "level": level,
                "type": "bedroom", "name": format!("Bedroom {i}"),
                "outline": [[x, y, 0], [x + 3.0, y, 0], [x + 3.0, y + 2.0, 0], [x, y + 2.0, 0]]}}),
        );
        items.push(json!(id));
    }
    let mut q = plot();
    // Twenty across and ten up, each 4 x 4 m and 5 m apart: a layout of plots.
    let elements: Vec<Value> = (0..200_u32)
        .map(|i| {
            let id = format!("0193d00000007000800000000002{i:04x}");
            let at = [f64::from(i % 20) * 5.0 - 35.0, f64::from(i / 20) * 5.0];
            block(&mut q, &id, at, [4.0, 4.0]);
            json!(id)
        })
        .collect();
    let rooms = inside(&p, "rooms", &items, 50.0);
    let elements = inside(&q, "elements", &elements, 100.0);
    if rooms & elements & massing() {
        ExitCode::SUCCESS
    } else {
        ExitCode::FAILURE
    }
}

/// True when a massing is proposed within a second, on a round plot 70 m across whose sides are
/// all arcs, some of them bent inwards.
fn massing() -> bool {
    let mut ok = true;
    for sides in [4_u32, 50, 200] {
        let outline: Vec<Value> = (0..sides)
            .map(|i| {
                let a = f64::from(i) * std::f64::consts::TAU / f64::from(sides);
                let r = 35.0 - 2.0 * f64::from(i % 2);
                json!([
                    r * a.cos(),
                    r * a.sin(),
                    if i % 5 == 4 { -0.05 } else { 0.05 }
                ])
            })
            .collect();
        let p = plot_of(&json!(outline), |i| if i == 0 { "front" } else { "side" });
        let mut slowest = 0.0_f64;
        for blocks in 1..=6 {
            let at = Instant::now();
            let a = ask(
                &p,
                "massing.propose",
                &json!({"blocks": blocks, "floors": 2, "share": 1.0}),
            );
            assert!(!a["candidates"].as_array().unwrap().is_empty());
            slowest = slowest.max(at.elapsed().as_secs_f64() * 1e3);
        }
        let inside = slowest < 1000.0;
        ok &= inside;
        println!(
            "a massing on {sides} curved sides: slowest of 1 to 6 elements {slowest:.0} ms, budget 1000 ms: {}",
            if inside { "inside" } else { "OVER" }
        );
    }
    ok
}

/// True when the labels of the items are placed within the budget at each scale.
fn inside(p: &Project, what: &str, items: &[Value], budget: f64) -> bool {
    let mut ok = true;
    for px in [12.0, 25.0, 60.0] {
        let mut view = json!({
            "frame": [1200, 1100], "centre": [15, 20], "px_per_m": px, "line": 16,
            "widths": {}, "taken": [], "items": items,
            "show": {"names": true, "areas": true, "heights": true, "sides": true, "plot": true,
                     "envelope": true, "setbacks": true, "ratios": true}});
        // Each text 8 px a letter.
        let texts = ask(p, "annotations.plan", &view)["unmeasured"].clone();
        for t in texts.as_array().unwrap() {
            let t = t.as_str().unwrap();
            view["widths"][t] = json!(8 * t.chars().count());
        }
        let mut runs: Vec<f64> = (0..11)
            .map(|_| {
                let at = Instant::now();
                let a = ask(p, "annotations.plan", &view);
                assert!(!a["labels"].as_array().unwrap().is_empty());
                at.elapsed().as_secs_f64() * 1e3
            })
            .collect();
        runs.sort_by(f64::total_cmp);
        let inside = runs[5] < budget;
        ok &= inside;
        println!(
            "labels of 200 {what} at {px} px a metre: median {:.1} ms, budget {budget} ms: {}",
            runs[5],
            if inside { "inside" } else { "OVER" }
        );
    }
    ok
}
