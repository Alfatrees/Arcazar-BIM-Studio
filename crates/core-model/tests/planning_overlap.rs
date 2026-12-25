//! B0.26, `core.planning`: the sixth layout check, two rooms that overlap (backlog 64 and
//! 90). Not recorded for `core.graph`'s V14: these layouts are not B0.12's.

use core_model::planning::{self, Finding, LayoutIn, Severity, SpaceIn};
use core_model::programme::relations;

fn catalogue() -> &'static core_model::catalogue::Catalogue {
    static B: std::sync::OnceLock<core_model::Bundle> = std::sync::OnceLock::new();
    B.get_or_init(core_model::Bundle::standard).catalogue()
}

fn rect(x0: f64, y0: f64, w: f64, d: f64) -> Vec<[f64; 3]> {
    vec![
        [x0, y0, 0.0],
        [x0 + w, y0, 0.0],
        [x0 + w, y0 + d, 0.0],
        [x0, y0 + d, 0.0],
    ]
}

fn space(id: &str, name: &str, outline: Vec<[f64; 3]>) -> SpaceIn {
    SpaceIn {
        id: id.to_string(),
        name: name.to_string(),
        space_type: "bedroom".to_string(),
        outline,
    }
}

fn level(spaces: Vec<SpaceIn>, above: Vec<SpaceIn>) -> LayoutIn {
    LayoutIn {
        spaces,
        below: vec![],
        above,
        footprint: None,
        upper: false,
    }
}

fn overlaps(l: &LayoutIn) -> Vec<Finding> {
    planning::layout_check(catalogue(), l, &relations(&core_model::Model::default()))
        .unwrap()
        .into_iter()
        .filter(|f| f.check == "overlap")
        .collect()
}

#[test]
fn two_rooms_that_overlap_are_a_note_naming_both() {
    // Bedroom 1 is x 0 to 4, y 0 to 3; Bedroom 2 is x 3.5 to 7.5, y 1 to 4. They share x 3.5
    // to 4 and y 1 to 3: 0.5 × 2 = 1 m², centred at (3.75, 2). Bedroom 3 touches Bedroom 1
    // along x = 0 and shares no area.
    let f = overlaps(&level(
        vec![
            space("a", "Bedroom 1", rect(0.0, 0.0, 4.0, 3.0)),
            space("b", "Bedroom 2", rect(3.5, 1.0, 4.0, 3.0)),
            space("c", "Bedroom 3", rect(-4.0, 0.0, 4.0, 3.0)),
        ],
        vec![],
    ));
    assert_eq!(f.len(), 1, "{f:#?}");
    assert_eq!(f[0].code, "core.planning.rooms_overlap");
    assert_eq!(f[0].severity, Severity::Note);
    assert_eq!(f[0].spaces, ["a", "b"]);
    assert_eq!(f[0].message, "Bedroom 1 and Bedroom 2 overlap by 1.00 m²");
    assert!(
        (f[0].point[0] - 3.75).abs() < 1e-6 && (f[0].point[1] - 2.0).abs() < 1e-6,
        "{:?}",
        f[0].point
    );
}

#[test]
fn an_overlap_up_to_0_01_m2_or_on_another_level_is_no_finding() {
    let a = || space("a", "Bedroom 1", rect(0.0, 0.0, 4.0, 3.0));
    let beside = |by: f64| {
        let b = space("b", "Bedroom 2", rect(4.0 - by, 0.0, 4.0, 3.0));
        overlaps(&level(vec![a(), b], vec![])).len()
    };
    // 3 mm × 3 m = 0.009 m² is left alone; 4 mm × 3 m = 0.012 m² is told.
    assert_eq!((beside(0.003), beside(0.004)), (0, 1));
    // The same outline on the level above shares no floor with this one.
    let up = space("u", "Bedroom 4", rect(0.0, 0.0, 4.0, 3.0));
    assert_eq!(overlaps(&level(vec![a()], vec![up])), []);
}
