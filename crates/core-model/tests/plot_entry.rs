//! B0.5 T5 (R6): `site.set_plot` records how the plot was entered, in an optional `entry`.
//!
//! The field is added to format version 1 of the command without a new version: it is
//! optional, an absent `entry` reads exactly as before, and the model writes nothing for
//! it when absent. So every history and saved state written before B0.5 replays unchanged
//! and keeps its state hash; these tests prove it.

mod common;

use common::{apply, author, empty, fixture, option, project, raw, step};
use core_model::Session;
use serde_json::{Value, json};

/// The state hash of `tests/model/script-500.json` replayed from empty, recorded on
/// 2026-12-10 before `entry` was added, by `core-cli run-script tests/model/script-500.json`
/// at commit f568818 (the branch point of B0.5).
const SCRIPT_500_HASH_BEFORE_B05: &str =
    "5cfcfd0dbfb007e1c3260d58acf1391da2f22294b4d40abd6b391fca73c813c2";

fn plot(entry: Option<Value>) -> Value {
    let mut args = json!({
        "outline": [[0.0, 0.0, 0.0], [30.0, 0.0, 0.0], [30.0, 40.0, 0.0], [0.0, 40.0, 0.0]],
        "edges": [{"role": "front", "road_width": 12.0}, {"role": "side", "road_width": null},
                  {"role": "rear", "road_width": null}, {"role": "side", "road_width": null}]});
    if let Some(e) = entry {
        args["entry"] = e;
    }
    json!({"name": "site.set_plot", "version": 1, "args": args})
}

#[test]
fn plot_entry_old_histories_keep_their_hash() {
    let script = fixture("script-500.json");
    let mut s = empty();
    for (i, st) in script["steps"].as_array().unwrap().iter().enumerate() {
        step(&mut s, st, i as i64).unwrap();
    }
    assert_eq!(s.state_hash(), SCRIPT_500_HASH_BEFORE_B05);
    let (opened, upgrades) = Session::open(core_model::Opening {
        project: project(),
        branch: option(),
        bundle: core_model::Bundle::standard(),
        saved: None,
        entries: s.history().to_vec(),
        stacks: core_model::Stacks::default(),
        texts: core_model::Texts::default(),
    })
    .map(|s| {
        let u = s.upgrades().to_vec();
        (s, u)
    })
    .unwrap();
    assert!(
        upgrades.is_empty(),
        "no upgrade entry for an old site.set_plot"
    );
    assert_eq!(opened.state_hash(), SCRIPT_500_HASH_BEFORE_B05);
    // A saved state written without `entry` opens to the same hash.
    let saved: core_model::SavedState =
        serde_json::from_value(serde_json::to_value(s.save_state()).unwrap()).unwrap();
    let (again, _) = Session::open(core_model::Opening {
        project: project(),
        branch: option(),
        bundle: core_model::Bundle::standard(),
        saved: Some(saved),
        entries: vec![],
        stacks: core_model::Stacks::default(),
        texts: core_model::Texts::default(),
    })
    .map(|s| {
        let u = s.upgrades().to_vec();
        (s, u)
    })
    .unwrap();
    assert_eq!(again.state_hash(), SCRIPT_500_HASH_BEFORE_B05);
}

#[test]
fn plot_entry_is_recorded_and_undone() {
    let mut s = empty();
    apply(&mut s, &plot(None), 0);
    let without = s.state_hash();
    let entry = json!({"method": "sides_angles", "misclosure": 0.1, "closing": "compass"});
    apply(&mut s, &plot(Some(entry.clone())), 1);
    assert_ne!(s.state_hash(), without, "the entry is part of the model");
    let p = s.model().site.plot.as_ref().unwrap();
    assert_eq!(
        serde_json::to_value(p.entry.as_ref().unwrap()).unwrap(),
        entry
    );
    // The history keeps the command as given.
    let last = s.history().last().unwrap();
    assert_eq!(last.command.as_ref().unwrap().args["entry"], entry);
    s.undo(&core_model::Context::new(author(), 2)).unwrap();
    assert_eq!(s.state_hash(), without);
    // Replayed, it gives the same model.
    let (opened, ups) = Session::open(core_model::Opening {
        project: project(),
        branch: option(),
        bundle: core_model::Bundle::standard(),
        saved: None,
        entries: s.history().to_vec(),
        stacks: core_model::Stacks::default(),
        texts: core_model::Texts::default(),
    })
    .map(|s| {
        let u = s.upgrades().to_vec();
        (s, u)
    })
    .unwrap();
    assert!(ups.is_empty());
    assert_eq!(opened.state_hash(), s.state_hash());
}

#[test]
fn plot_entry_every_method() {
    let cases = [
        json!({"method": "trace", "misclosure": 0.0, "closing": "none"}),
        json!({"method": "sides_angles", "misclosure": 0.0004, "closing": "none"}),
        json!({"method": "bearings", "misclosure": 0.1, "closing": "straight_edge"}),
        json!({"method": "dxf", "misclosure": 0.0, "closing": "none", "source_units": "mm",
               "rotation": 0.25}),
        json!({"method": "dxf", "misclosure": 0.0, "closing": "none", "source_units": "us_ft"}),
    ];
    for e in cases {
        let mut s = empty();
        apply(&mut s, &plot(Some(e.clone())), 0);
        let p = s.model().site.plot.as_ref().unwrap();
        assert_eq!(serde_json::to_value(p.entry.as_ref().unwrap()).unwrap(), e);
    }
}

#[test]
fn plot_entry_refuses_bad_records() {
    let bad = [
        json!({"method": "guess", "misclosure": 0.0, "closing": "none"}),
        json!({"method": "trace", "misclosure": -0.1, "closing": "none"}),
        json!({"method": "trace", "misclosure": "NaN", "closing": "none"}),
        json!({"method": "trace", "misclosure": 2e6, "closing": "none"}),
        json!({"method": "bearings", "misclosure": 0.1, "closing": "spread"}),
        json!({"method": "bearings", "misclosure": 0.1}),
        json!({"method": "bearings", "misclosure": 0.0, "closing": "none", "source_units": "m"}),
        json!({"method": "trace", "misclosure": 0.0, "closing": "none", "rotation": 1.0}),
        json!({"method": "dxf", "misclosure": 0.0, "closing": "none", "source_units": "furlong"}),
        json!({"method": "dxf", "misclosure": 0.0, "closing": "none", "source_units": "m",
               "rotation": 1e9}),
        json!({"method": "dxf", "misclosure": 0.0, "closing": "none", "note": "x"}),
    ];
    for e in bad {
        let mut s = empty();
        let hash = s.state_hash();
        let err = s
            .apply(
                raw(&plot(Some(e.clone()))),
                &core_model::Context::new(author(), 0),
            )
            .unwrap_err();
        assert_eq!(err.code.as_str(), "InvalidArgument", "{e}: {err}");
        assert_eq!(s.state_hash(), hash);
        println!("{e} → {}", err.message);
    }
}
