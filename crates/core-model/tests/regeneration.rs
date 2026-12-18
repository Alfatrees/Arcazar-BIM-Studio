//! Check V3 (R4): changing the floors of one block among 50 recomputes that block's values
//! and the site totals, and nothing else. Read from the rebuild counters.

mod common;

use common::{apply, author, empty, raw};
use serde_json::json;

fn id(k: usize) -> String {
    format!("0193f00000007000800000000000{k:04x}")
}

#[test]
fn regeneration_floors_of_one_block_among_50() {
    let mut s = empty();
    apply(
        &mut s,
        &json!({"name": "site.set_plot", "version": 1, "args": {
            "outline": [[0.0, 0.0, 0.0], [100.0, 0.0, 0.0], [100.0, 100.0, 0.0], [0.0, 100.0, 0.0]],
            "edges": [{"role": "front", "road_width": null}, {"role": "side", "road_width": null},
                      {"role": "rear", "road_width": null}, {"role": "side", "road_width": null}]}}),
        0,
    );
    for k in 0..50 {
        let (cx, cy) = (5.0 + 10.0 * (k % 10) as f64, 5.0 + 20.0 * (k / 10) as f64);
        apply(
            &mut s,
            &json!({"name": "block.add", "version": 1, "args": {"id": id(k), "parent": "site", "name": "b",
                "footprint": {"box": {"centre": [cx, cy], "width": 6.0, "depth": 6.0, "rotation": 0.0}},
                "floors": 2, "floor_height": 3.0, "base_level": 0.0}}),
            0,
        );
    }
    s.take_counters();
    let target = id(17);
    let applied = s
        .apply(
            raw(&json!({"name": "object.set_parameter", "version": 1,
                "args": {"id": target, "name": "floors", "value": 5}})),
            &core_model::Context::new(author(), 1),
        )
        .unwrap();
    let counters = s.take_counters();
    println!("recomputed: {counters:?}");
    for (who, value) in counters.keys() {
        assert!(
            who == &target || who == "site",
            "{who} {value} was recomputed, but only block 17 and the site may be"
        );
    }
    for need in [
        (target.as_str(), "built_up_area"),
        (target.as_str(), "height"),
        ("site", "built_up_area"),
        ("site", "far_achieved"),
    ] {
        assert!(
            counters.contains_key(&(need.0.to_string(), need.1.to_string())),
            "{need:?} was not recomputed"
        );
    }
    assert!(
        !counters.contains_key(&(target.clone(), "footprint_area".to_string())),
        "footprint area does not depend on floors"
    );
    assert_eq!(applied.changed, vec![target.clone()]);
    // 50 blocks of 6 x 6 = 36 m2: 49 with 2 floors and 1 with 5 floors.
    let expected = 36.0 * (49.0 * 2.0 + 5.0);
    let actual = s.value("site", "built_up_area").unwrap();
    assert!(
        (actual - expected).abs() <= 1e-6,
        "built-up {actual}, expected {expected} (36 x 103), tolerance 1e-6"
    );
}
