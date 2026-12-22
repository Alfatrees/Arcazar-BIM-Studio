//! B0.22 V3 to V6: whether the use is permitted, small shops, tall buildings and houses.
//!
//! `tests/rules/clause-3-2-1.json` was typed from the printed table, not from the sheets.

mod common;
use common::*;
use core_rules::{Amount, AreaClass, Permitted, Role, Site, check, envelope, permissible};
use serde_json::Value as Json;

const PLOTS: [(f64, f64); 8] = [
    (5.0, 10.0),
    (6.0, 15.0),
    (9.0, 15.0),
    (10.0, 20.0),
    (12.0, 18.0),
    (15.0, 20.0),
    (20.0, 25.0),
    (30.0, 40.0),
];
const ROADS: [f64; 6] = [3.5, 6.0, 9.0, 12.0, 18.0, 24.0];

fn at(w: f64, d: f64, road: f64, class: AreaClass, height: f64) -> Site {
    let mut s = rect(w, d, Some(road));
    s.area_class = Some(class);
    s.building_height = Some(height);
    s
}

/// A figure of the table: a number, or a road by the plot from which it holds.
fn figure(v: &Json, area: f64) -> f64 {
    match v.as_array() {
        None => v.as_f64().unwrap(),
        Some(rows) => rows
            .iter()
            .rfind(|r| area >= r[0].as_f64().unwrap())
            .unwrap()[1]
            .as_f64()
            .unwrap(),
    }
}

#[test]
fn b022_v3_no_use_is_called_permitted_where_clause_3_2_1_forbids_it() {
    let path = format!(
        "{}/../../tests/rules/clause-3-2-1.json",
        env!("CARGO_MANIFEST_DIR")
    );
    let table: Json = serde_json::from_str(&std::fs::read_to_string(path).unwrap()).unwrap();
    let uses = table["uses"].as_object().unwrap();
    assert_eq!(uses.len(), up_files().len(), "a line for every sheet");
    let larger = [
        (40.0, 50.0),
        (40.0, 60.0),
        (50.0, 60.0),
        (60.0, 70.0),
        (100.0, 220.0),
    ];
    let (mut cases, mut counts, mut unknown) = (0, [0; 3], std::collections::BTreeSet::new());
    for (use_type, by_class) in uses {
        let sheet = up(use_type);
        for (class, name) in [
            (AreaClass::BuiltUp, "built_up"),
            (AreaClass::NonBuiltUp, "non_built_up"),
        ] {
            for (w, d) in PLOTS.into_iter().chain(larger) {
                for road in ROADS {
                    let site = at(w, d, road, class, 9.0);
                    let got = check(&sheet, &site, &[]).permission;
                    let area = w * d;
                    let case = format!("{use_type}, {name}, {w} x {d} m, road {road} m: {got:?}");
                    cases += 1;
                    let row = &by_class[name];
                    if row.is_null() {
                        assert_eq!(got.outcome, Permitted::NotKnown, "{case}");
                        continue;
                    }
                    let over = row.get("below").is_some_and(|b| area >= figure(b, area));
                    let open = row["plot"].is_null();
                    let plot = if open {
                        0.0
                    } else {
                        figure(&row["plot"], area)
                    };
                    let wide = figure(&row["road"], area);
                    let low = |key: &str, full: f64| row.get(key).map_or(full, |v| figure(v, area));
                    let forbidden =
                        over || area < low("plot_low", plot) || road < low("road_low", wide);
                    let met = !open && !over && area >= plot && road >= wide;
                    if forbidden {
                        assert_eq!(got.outcome, Permitted::NotPermitted, "{case}");
                        assert!(got.needs.iter().any(|n| n.met == Some(false)
                            && n.limit.is_some()
                            && n.clause.is_some()));
                        counts[0] += 1;
                    } else if met {
                        assert_ne!(got.outcome, Permitted::NotPermitted, "{case}");
                        if got.outcome == Permitted::NotKnown {
                            unknown.insert(use_type.as_str());
                        }
                        counts[1] += 1;
                    } else {
                        assert_eq!(got.outcome, Permitted::NotKnown, "{case}");
                        counts[2] += 1;
                    }
                }
            }
        }
    }
    println!("{cases} cases: {counts:?} forbidden, permitted, between");
    // Only a use that also takes the least plot of whatever is mixed in it stays open.
    assert_eq!(
        unknown.into_iter().collect::<Vec<_>>(),
        ["commercial-bazaar-street", "mixed-use"]
    );
}

#[test]
fn b022_v3_a_sheet_that_never_looked_for_the_greatest_plot_permits_nothing() {
    // As version 2 of the shop sheets: a least plot and road, and no greatest plot.
    let mut sheet = up("commercial-retail-shop");
    sheet.values.retain(|v| v.key != "plot.max_area");
    let site = at(30.0, 40.0, 12.0, AreaClass::BuiltUp, 9.0);
    let p = check(&sheet, &site, &[]).permission;
    assert_eq!(p.outcome, Permitted::NotKnown);
    // Its own limits still forbid: a road of 3.5 m is under the 6 m of the clause.
    let site = at(6.0, 15.0, 3.5, AreaClass::BuiltUp, 9.0);
    let p = check(&sheet, &site, &[]).permission;
    assert_eq!(p.outcome, Permitted::NotPermitted);
}

#[test]
fn b022_v10_no_charge_above_the_purchasable_share() {
    // Office, 30 x 40 m, 12 m road, built-up: base 2.00. Clause 9.2.3: half of it, 1.00, is
    // purchasable = 1,200 m2; above that it is premium, at another rate. P for offices is 0.45.
    let sheet = up("commercial-office");
    let mut site = at(30.0, 40.0, 12.0, AreaClass::BuiltUp, 9.0);
    site.circle_rate = Some(50_000.0);
    let far = |used: f64| {
        let block = core_rules::Block {
            footprint: site.outline.clone(),
            height: 9.0,
            floor_area: used,
        };
        check(&sheet, &site, &[block]).far
    };
    // 3,600 m2 is the last at the lower rate: 1,200 / 2.0 x 50,000 x 0.45 = 13,500,000.
    let f = far(3600.0);
    close("charge", 13_500_000.0, f.charge.unwrap(), 1e-3);
    assert!(f.reason.is_none());
    let f = far(4680.0);
    assert_eq!(f.outcome, core_rules::Outcome::PassWithConditions);
    assert_eq!((f.charge, f.purchasable.round()), (None, 2280.0));
    let why = f.reason.unwrap();
    assert_eq!(why.code, "core.rules.premium_charge");
    assert!(why.message.contains("1200.00 m²"), "{}", why.message);
    // A sheet that does not state the share, as version 2: no charge, at any size.
    let mut old = up("commercial-office");
    old.values.retain(|v| v.key != "far.purchasable.share");
    let block = core_rules::Block {
        footprint: site.outline.clone(),
        height: 9.0,
        floor_area: 3600.0,
    };
    let f = check(&old, &site, &[block]).far;
    assert_eq!(f.outcome, core_rules::Outcome::PassWithConditions);
    assert_eq!(f.charge, None);
    assert_eq!(f.reason.unwrap().code, "core.rules.share_not_stated");
}

#[test]
fn b022_v4_a_corner_side_takes_the_fronts_setback_on_a_larger_plot_too() {
    // Office, 20 x 25 m, 12 m road and a 9 m road at the side: front 4.5, rear 3, sides 1.5.
    // Note 4 asks for the front's on the second road: (20 - 4.5 - 1.5) x (25 - 4.5 - 3) = 245.
    let mut site = at(20.0, 25.0, 12.0, AreaClass::BuiltUp, 9.0);
    site.edges[1].road_width = Some(9.0);
    let e = envelope(&up("commercial-office"), &site).unwrap();
    assert_eq!(e.setbacks, [4.5, 4.5, 3.0, 1.5]);
    let clauses: Vec<_> = e.trace.used.iter().map(|u| u.clause.as_str()).collect();
    assert!(clauses.contains(&"3.2.4.3 Note 4"), "{clauses:?}");
    close("envelope", 14.0 * 17.5, e.area, 1e-6);
}

#[test]
fn b022_v3_a_missing_fact_or_front_is_not_known_and_named() {
    let sheet = up("residential-plotted-single-unit");
    let mut site = at(9.0, 15.0, 9.0, AreaClass::BuiltUp, 9.0);
    assert_eq!(
        check(&sheet, &site, &[]).permission.outcome,
        Permitted::Permitted
    );
    site.area_class = None;
    let p = check(&sheet, &site, &[]).permission;
    assert_eq!(p.outcome, Permitted::NotKnown);
    assert_eq!(
        p.needs[0].reason.as_ref().unwrap().code,
        "core.rules.fact_needed"
    );
    site.area_class = Some(AreaClass::BuiltUp);
    site.edges[0].road_width = None;
    let p = check(&sheet, &site, &[]).permission;
    assert_eq!(p.outcome, Permitted::NotKnown);
    let road = p.needs.iter().find(|n| n.key == "road.min_width").unwrap();
    assert_eq!(
        road.reason.as_ref().unwrap().code,
        "core.rules.road_width_needed"
    );
    site.edges[0].role = Role::Side;
    let p = check(&sheet, &site, &[]).permission;
    let road = p.needs.iter().find(|n| n.key == "road.min_width").unwrap();
    assert_eq!(
        road.reason.as_ref().unwrap().code,
        "core.rules.front_needed"
    );
}

#[test]
fn b022_v4_small_shops_have_their_setbacks_on_a_condition() {
    // Table 3.2.4.3 and its Note-1. 6 x 15 m: 6 x (15 - 1.5) = 81. 10 x 20: 10 x 17 = 170.
    for (use_type, w, d, road, front, area) in [
        ("commercial-retail-shop", 6.0, 15.0, 9.0, 1.5, 81.0),
        (
            "commercial-convenience-shopping",
            10.0,
            20.0,
            12.0,
            3.0,
            170.0,
        ),
        ("commercial-office", 10.0, 20.0, 12.0, 3.0, 170.0),
        (
            "commercial-hotel-up-to-20-rooms",
            10.0,
            20.0,
            12.0,
            3.0,
            170.0,
        ),
    ] {
        let site = at(w, d, road, AreaClass::BuiltUp, 9.0);
        let e = envelope(&up(use_type), &site).unwrap();
        close(use_type, area, e.area, 1e-6);
        assert_eq!(e.setbacks, [front, 0.0, 0.0, 0.0], "{use_type}");
        let rear = e
            .trace
            .used
            .iter()
            .find(|u| u.key == "setback.rear")
            .unwrap();
        let said = rear.condition.as_deref().expect("the condition of Note-1");
        assert!(
            said.contains("light and air") && rear.clause.contains("3.2.4.3"),
            "{said}"
        );
    }
    // A corner: the side on the second road is a front, 10 - 3 by 20 - 3. The same before the
    // proposed role is accepted: a side on a road never takes the 0 (Notes 1 and 4).
    let mut corner = at(10.0, 20.0, 12.0, AreaClass::BuiltUp, 9.0);
    corner.edges[1].road_width = Some(9.0);
    let e = envelope(&up("commercial-convenience-shopping"), &corner).unwrap();
    assert_eq!(e.setbacks, [3.0, 3.0, 0.0, 0.0]);
    close("corner, not accepted", 7.0 * 17.0, e.area, 1e-6);
    let roles = core_rules::propose_roles(&corner);
    for (e, role) in corner.edges.iter_mut().zip(roles) {
        e.role = role;
    }
    let e = envelope(&up("commercial-convenience-shopping"), &corner).unwrap();
    close("corner", 7.0 * 17.0, e.area, 1e-6);
}

#[test]
fn b022_v5_a_tall_building_never_takes_a_smaller_setback() {
    let mut seen = 0;
    for (name, text) in up_files() {
        let sheet = core_rules::load(&text).unwrap();
        for (w, d) in PLOTS.into_iter().chain([(50.0, 70.0), (100.0, 220.0)]) {
            for road in ROADS {
                for key in [
                    "setback.front",
                    "setback.rear",
                    "setback.side_1",
                    "setback.side_2",
                ] {
                    let value = |h| {
                        let site = at(w, d, road, AreaClass::BuiltUp, h);
                        match core_rules::resolve(&sheet, &site, key).value {
                            Some(Amount::Number(x)) => Some(x),
                            _ => None,
                        }
                    };
                    let Some(low) = value(14.9) else { continue };
                    for h in [15.0, 18.0, 60.0] {
                        let tall = value(h).unwrap();
                        assert!(tall >= low, "{name} {key} {w} x {d}, {h} m: {tall} < {low}");
                        seen += 1;
                    }
                }
            }
        }
    }
    assert!(seen > 10_000, "{seen}");
    // The office of the review: 12 m at the front below 15 m and at 15 m, by the use's table.
    let site = at(50.0, 70.0, 24.0, AreaClass::BuiltUp, 15.0);
    let r = core_rules::resolve(&up("commercial-office"), &site, "setback.front");
    assert_eq!(r.value, Some(Amount::Number(12.0)));
    assert!(r.trace.used[0].clause.contains("3.2.4.3"));
    // At 60 m the height table asks for more, and it is the clause named.
    let site = at(50.0, 70.0, 24.0, AreaClass::BuiltUp, 60.0);
    let r = core_rules::resolve(&up("commercial-office"), &site, "setback.front");
    assert_eq!(r.value, Some(Amount::Number(15.0)));
    assert_eq!(r.trace.used[0].clause, "3.2.4.9");
}

#[test]
fn b022_v6_houses_agree_with_the_hand_figures() {
    // Setbacks of 3.2.4.1, ratios of 3.2.2.1 summed slice by slice: worked by hand.
    let sheet = up("residential-plotted-single-unit");
    for (w, d, area, base, most) in [
        (5.0, 10.0, 45.0, 100.0, 112.5),
        (6.0, 15.0, 84.0, 180.0, 202.5),
        (9.0, 15.0, 126.0, 270.0, 303.75),
        (10.0, 20.0, 155.0, 390.0, 500.0),
        (12.0, 18.0, 162.0, 418.8, 540.0),
        (15.0, 20.0, 210.0, 570.0, 750.0),
        (20.0, 25.0, 272.0, 920.0, 1250.0),
        (30.0, 40.0, 756.0, 1970.0, 3000.0),
        // Below 35 m2: 4.1.6 Note-2, 30 x 2.0.
        (5.0, 6.0, 25.0, 60.0, 0.0),
    ] {
        let site = at(w, d, 9.0, AreaClass::BuiltUp, 9.0);
        let what = format!("{w} x {d}");
        close(&what, area, envelope(&sheet, &site).unwrap().area, 1e-6);
        let p = permissible(&sheet, &site);
        assert_eq!(number(&p.base_floor_area.value), Some(base), "{what}");
        assert_eq!(
            number(&p.max_floor_area.value).unwrap_or(0.0),
            most,
            "{what}"
        );
        assert_eq!(
            check(&sheet, &site, &[]).permission.outcome,
            Permitted::Permitted
        );
    }
    // 3.2.4.1: below 300 m2 three floors and 15 m; from 300 m2 four storeys and 17.5 m for
    // multi-units. A single unit stays at the 15 m of 3.2.3 and the three storeys of 4.1.1.
    for (use_type, w, d, height, floors) in [
        (
            "residential-plotted-single-unit",
            10.0,
            20.0,
            15.0,
            "three floors",
        ),
        (
            "residential-plotted-single-unit",
            15.0,
            20.0,
            15.0,
            "three storeys",
        ),
        (
            "residential-plotted-multi-unit",
            10.0,
            20.0,
            15.0,
            "three floors",
        ),
        (
            "residential-plotted-multi-unit",
            15.0,
            20.0,
            17.5,
            "four storeys",
        ),
    ] {
        let site = at(w, d, 9.0, AreaClass::BuiltUp, 9.0);
        let h = permissible(&up(use_type), &site).height;
        assert_eq!(number(&h.value), Some(height), "{use_type} {w} x {d}");
        let said = h.trace.used[0].condition.clone().unwrap();
        assert!(said.starts_with(floors), "{said}");
    }
}

fn number(a: &Option<Amount>) -> Option<f64> {
    match a {
        Some(Amount::Number(x)) => Some((x * 1e6).round() / 1e6),
        _ => None,
    }
}

#[test]
fn b022_v8_an_empty_plot_whose_use_has_setbacks_for_tall_buildings_only_has_no_rule() {
    // A religious building has setbacks from 15 m of height only (3.2.4.9). With nothing drawn
    // the core asked for a height that no field takes, and the report stopped (try-out).
    let site = at(10.0, 20.0, 12.0, AreaClass::BuiltUp, 9.0);
    let empty = core_rules::Site {
        building_height: None,
        ..site
    };
    let e = envelope(&up("community-religious"), &empty).unwrap_err();
    assert_eq!(e.code, "core.rules.no_rule", "{}", e.message);
}

#[test]
fn b022_v9_group_housing_names_its_open_space_as_not_checked() {
    let named = |id: &str| core_rules::not_checked(&up(id));
    let fifth = "Open space of group housing";
    assert_eq!(named("residential-group-housing").last(), Some(&fifth));
    assert_eq!(named("residential-group-housing").len(), 5);
    assert!(!named("commercial-office").contains(&fifth));
}
