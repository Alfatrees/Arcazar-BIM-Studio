//! B0.20 module B, V4 and V5: the state a pin falls in, and the authorities near it, on the
//! shipped places file.

use core_rules::place::{Places, place};
use core_rules::{AuthorityKind, NearState};

fn shipped() -> Places {
    let path = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("../../packs/rule-sheets/places.json");
    serde_json::from_str(&std::fs::read_to_string(path).unwrap()).unwrap()
}

fn at(latitude: f64, longitude: f64) -> Vec<NearState> {
    place(&shipped(), latitude, longitude).unwrap().states
}

/// A square of one degree by one at the equator, its corners every tenth of a degree, with a
/// margin of 6 km. Every edge runs along a meridian or the equator, or close to it.
fn square() -> Places {
    let mut p = shipped();
    let t = |i: i32| f64::from(i) / 10.0;
    let mut outline = Vec::new();
    outline.extend((0..10).map(|i| [t(i), 0.0]));
    outline.extend((0..10).map(|i| [1.0, t(i)]));
    outline.extend((0..10).map(|i| [t(10 - i), 1.0]));
    outline.extend((0..10).map(|i| [0.0, t(10 - i)]));
    p.states[0].outlines = vec![outline];
    p.states[0].edge_margin = 6000.0;
    p
}

#[test]
fn each_authoritys_town_lies_in_the_state_and_is_its_own_nearest() {
    let p = shipped();
    for a in &p.states[0].authorities {
        let (Some(lat), Some(lon)) = (a.latitude, a.longitude) else {
            continue;
        };
        let s = at(lat, lon);
        assert_eq!(s.len(), 1, "{}", a.name);
        assert_eq!(s[0].name, "Uttar Pradesh");
        assert_eq!(s[0].authorities[0].name, a.name);
        assert_eq!(s[0].authorities[0].distance, Some(0.0));
    }
}

#[test]
fn a_pin_in_lucknow_is_sure_of_its_state_and_near_its_authority() {
    // Hazratganj, Lucknow: 26.85 N, 80.95 E, far from any edge.
    let s = at(26.85, 80.95);
    assert!(!s[0].ask);
    assert_eq!(s[0].authorities[0].name, "Lucknow Development Authority");
    assert_eq!(s[0].authorities[0].kind, AuthorityKind::Development);
    // Authorities without one town come last, without a distance.
    assert_eq!(s[0].authorities.last().unwrap().distance, None);
}

#[test]
fn a_pin_in_noida_is_nearest_an_industrial_authority() {
    let s = at(28.57, 77.33);
    assert_eq!(
        s[0].authorities[0].name,
        "New Okhla Industrial Development Authority"
    );
    assert_eq!(s[0].authorities[0].kind, AuthorityKind::Industrial);
    // Noida lies on the border with Delhi: the state is asked.
    assert!(s[0].ask);
}

/// Pins near the border whose state other maps settle (review of module B): the former outline
/// was up to 23 km off and got all five wrong, three of them without asking.
#[test]
fn review_pins_near_the_border_are_in_their_own_state_or_asked() {
    for (name, lat, lon, inside) in [
        ("Laksar, Uttarakhand", 29.583, 77.963, false),
        ("east of Laksar, Uttarakhand", 29.603, 77.983, false),
        ("Datia, Madhya Pradesh", 25.123, 78.443, false),
        ("Mauranipur, Uttar Pradesh", 25.343, 78.843, true),
        ("west of Mauranipur, Uttar Pradesh", 25.303, 78.803, true),
        ("Haridwar, Uttarakhand", 29.9457, 78.1642, false),
    ] {
        let s = at(lat, lon);
        assert!(
            s.iter().all(|s| s.ask) || (inside && s.len() == 1),
            "{name}: {s:?}"
        );
        assert!(!inside || s.len() == 1, "{name} is not offered its state");
    }
    // A part of the state apart from the rest, inside Madhya Pradesh (34.8 km2).
    assert_eq!(at(25.088, 79.383).len(), 1);
}

#[test]
fn a_place_outside_every_state_held_has_none() {
    for (name, lat, lon) in [
        ("central Delhi", 28.6139, 77.209),
        ("west Delhi", 28.65, 77.05),
        ("Jaipur", 26.92, 75.79),
        ("Mumbai", 19.08, 72.88),
        ("the Gulf of Guinea", 0.0, 0.0),
    ] {
        assert!(at(lat, lon).is_empty(), "{name}");
    }
}

#[test]
fn within_the_margin_of_an_edge_the_state_is_asked_on_both_sides() {
    // One degree of longitude on the equator is 6,378,137 x pi / 180 = 111,319.5 m, so 3 km is
    // 0.02695 degrees and 9 km 0.08085. The state's west edge is the meridian of 0.
    let p = square();
    let states = |lon: f64| place(&p, 0.5, lon).unwrap().states;
    let (three, nine) = (3000.0 / 111_319.5, 9000.0 / 111_319.5);
    assert!(states(three)[0].ask);
    assert!(states(-three)[0].ask);
    assert!(!states(nine)[0].ask);
    assert!(states(-nine).is_empty());
}

#[test]
fn a_fault_in_the_file_or_the_pin_is_refused_with_words() {
    let refused = |p: &Places, lat: f64, lon: f64| {
        let e = place(p, lat, lon).unwrap_err();
        assert_eq!(e.code, "core.rules.place_invalid");
        e.message
    };
    let good = square();
    refused(&good, 95.0, 0.0);
    refused(&good, f64::NAN, 0.0);
    let mut p = good.clone();
    p.format = 2;
    assert!(refused(&p, 0.5, 0.5).contains("format 2"));
    let mut p = good.clone();
    p.states[0].outlines = vec![vec![[0.0, 0.0], [1.0, 0.0], [1.0, 1.0]]];
    assert!(refused(&p, 0.5, 0.5).contains("too long"));
    let mut p = good.clone();
    p.states[0].outlines[0].truncate(2);
    refused(&p, 0.5, 0.5);
    let mut p = good.clone();
    p.states[0].authorities[0].latitude = None;
    assert!(refused(&p, 0.5, 0.5).contains("half a coordinate"));
    let mut p = good;
    p.states[0].edge_margin = f64::NAN;
    refused(&p, 0.5, 0.5);
}
