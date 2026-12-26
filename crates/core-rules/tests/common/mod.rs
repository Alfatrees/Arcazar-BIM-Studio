//! Shared by the core.rules tests: the synthetic sheets of `tests/rules/sheets/` and the
//! plots F2 and F5 of B0.2.

#![allow(dead_code)]

use core_rules::{EdgeFacts, Role, Sheet, Site};

/// The text of a synthetic sheet.
pub fn text(id: &str) -> String {
    let path = format!(
        "{}/../../tests/rules/sheets/{id}.json",
        env!("CARGO_MANIFEST_DIR")
    );
    std::fs::read_to_string(&path).unwrap_or_else(|e| panic!("{path}: {e}"))
}

/// A synthetic sheet, loaded.
pub fn sheet(id: &str) -> Sheet {
    core_rules::load(&text(id)).unwrap_or_else(|e| panic!("{id}: {e:?}"))
}

/// A synthetic sheet read without the loader's checks, to plant faults.
pub fn raw(id: &str) -> Sheet {
    serde_json::from_str(&text(id)).expect("the sheet is JSON in the format")
}

pub fn edge(role: Role, road: Option<f64>) -> EdgeFacts {
    EdgeFacts {
        role,
        road_width: road,
        side_two: false,
    }
}

/// Plot F2 of B0.2: 30 × 40 m. Edge 0 (y = 0) the front, edge 2 the rear, 1 and 3 the sides.
pub fn f2(road: Option<f64>) -> Site {
    Site {
        outline: vec![
            [0.0, 0.0, 0.0],
            [30.0, 0.0, 0.0],
            [30.0, 40.0, 0.0],
            [0.0, 40.0, 0.0],
        ],
        edges: vec![
            edge(Role::Front, road),
            edge(Role::Side, None),
            edge(Role::Rear, None),
            edge(Role::Side, None),
        ],
        area_class: None,
        building_height: None,
        circle_rate: None,
        bends: Vec::new(),
        rear_unclear: false,
    }
}

/// Plot F5 of B0.2, five sides, 891 m². Edge 0 the front, edge 2 the rear, the rest sides.
pub fn f5() -> Site {
    Site {
        outline: vec![
            [0.0, 0.0, 0.0],
            [30.0, 0.0, 0.0],
            [36.0, 18.0, 0.0],
            [15.0, 32.0, 0.0],
            [0.0, 24.0, 0.0],
        ],
        edges: vec![
            edge(Role::Front, None),
            edge(Role::Side, None),
            edge(Role::Rear, None),
            edge(Role::Side, None),
            edge(Role::Side, None),
        ],
        area_class: None,
        building_height: None,
        circle_rate: None,
        bends: Vec::new(),
        rear_unclear: false,
    }
}

/// A rectangular plot `w` × `d` m, front on y = 0 facing a road of `road` m.
pub fn rect(w: f64, d: f64, road: Option<f64>) -> Site {
    let mut s = f2(road);
    s.outline = vec![[0.0, 0.0, 0.0], [w, 0.0, 0.0], [w, d, 0.0], [0.0, d, 0.0]];
    s
}

/// A rectangular footprint `w` × `d` m centred at (`cx`, `cy`).
pub fn boxed(cx: f64, cy: f64, w: f64, d: f64) -> Vec<[f64; 3]> {
    let (x0, x1, y0, y1) = (cx - w / 2.0, cx + w / 2.0, cy - d / 2.0, cy + d / 2.0);
    vec![[x0, y0, 0.0], [x1, y0, 0.0], [x1, y1, 0.0], [x0, y1, 0.0]]
}

/// Compares two numbers within a tolerance, naming what is compared.
pub fn close(what: &str, expected: f64, actual: f64, tol: f64) {
    assert!(
        (expected - actual).abs() <= tol,
        "{what}: expected {expected}, got {actual} (tolerance {tol})"
    );
}

/// The number of an amount.
pub fn num(a: &Option<core_rules::Amount>) -> f64 {
    match a {
        Some(core_rules::Amount::Number(n)) => *n,
        other => panic!("expected a number, got {other:?}"),
    }
}

/// The folder of the shipped Uttar Pradesh sheets.
pub fn up_dir() -> std::path::PathBuf {
    std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../packs/rule-sheets/up")
}

/// A shipped UP sheet by use type, loaded (`packs/rule-sheets/up/da-<use type>.json`).
pub fn up(use_type: &str) -> Sheet {
    let path = up_dir().join(format!("da-{use_type}.json"));
    let text = std::fs::read_to_string(&path).unwrap_or_else(|e| panic!("{path:?}: {e}"));
    core_rules::load(&text).unwrap_or_else(|e| panic!("{use_type}: {e:?}"))
}

/// Every shipped UP sheet: its file name and its text.
pub fn up_files() -> Vec<(String, String)> {
    let mut out: Vec<(String, String)> = std::fs::read_dir(up_dir())
        .expect("packs/rule-sheets/up exists")
        .filter_map(Result::ok)
        .map(|e| e.path())
        .filter(|p| p.extension().is_some_and(|x| x == "json"))
        .map(|p| {
            let name = p.file_name().unwrap().to_string_lossy().into_owned();
            (name, std::fs::read_to_string(&p).unwrap())
        })
        .collect();
    out.sort();
    out
}
