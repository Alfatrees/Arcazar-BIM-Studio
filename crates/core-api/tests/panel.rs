//! B0.11 module D1 (`web.properties`, D-097): what the Properties panel asks the core. Values
//! are shown and typed text is read in the project's units through `core.units`; an element's
//! properties come with their labels, shown values and the history position they were read
//! at; a typed answer is read by its property's type. The screen does no number work.
//!
//! Expected values are worked by hand beside each check. 1 ft = 0.3048 m exactly, so
//! 1 ft² = 0.092 903 04 m².

use core_api::Project;
use serde_json::{Value, json};

const P: &str = "0193d000000070008000000000000001";
const O: &str = "0193d000000070008000000000000002";
const A: &str = "0193d000000070008000000000000003";
const RUN: &str = "0193d000000070008000000000000004";
const ZONE: &str = "0193c000000070008000000000000001";
const BLOCK: &str = "0193c000000070008000000000000002";

fn parse(text: &str) -> Value {
    serde_json::from_str(text).unwrap()
}

fn ok(text: &str) -> Value {
    let v = parse(text);
    assert!(v.get("ok").is_some(), "refused: {v}");
    v["ok"].clone()
}

fn apply_as(p: &mut Project, c: &Value, author: &Value) -> Value {
    ok(&p.apply(&json!({"command": c, "author": author, "time": 1}).to_string()))
}

fn apply(p: &mut Project, c: &Value) -> Value {
    apply_as(p, c, &json!({"person": A}))
}

fn ask(p: &Project, name: &str, args: &Value) -> Value {
    parse(&p.query(&json!({"name": name, "args": args}).to_string()))
}

/// A zone and a box block "Block A" 10 × 12.5 m of 2 floors of 3 m: history position 2.
fn project() -> Project {
    let mut p = Project::open(&json!({"project": P, "option": O}).to_string()).unwrap();
    apply(
        &mut p,
        &json!({"name": "zone.add", "version": 1, "args": {
            "id": ZONE, "parent": "site", "name": "Z", "use": "residential"}}),
    );
    apply(
        &mut p,
        &json!({"name": "block.add", "version": 1, "args": {
            "id": BLOCK, "parent": ZONE, "name": "Block A",
            "footprint": {"box": {"centre": [10.0, 10.0], "width": 10.0, "depth": 12.5, "rotation": 0.0}},
            "floors": 2, "floor_height": 3.0, "base_level": 0.0}}),
    );
    p
}

fn in_feet(p: &mut Project) {
    apply(
        p,
        &json!({"name": "project.set_info", "version": 1, "args": {
            "name": "Feet", "units": "ft", "number_format": {"decimals": 2, "grouping": "international"}}}),
    );
}

fn show(p: &Project, items: &Value) -> Vec<String> {
    let a = ok(&p.query(&json!({"name": "show", "args": {"values": items}}).to_string()));
    serde_json::from_value(a["texts"].clone()).unwrap()
}

fn line<'a>(answer: &'a Value, property: &str) -> &'a Value {
    answer["properties"]
        .as_array()
        .unwrap()
        .iter()
        .find(|l| l["property"] == property)
        .unwrap_or_else(|| panic!("no line {property} in {answer}"))
}

fn module(answer: &Value) -> &str {
    answer["error"]["module"]
        .as_str()
        .unwrap_or_else(|| panic!("not refused: {answer}"))
}

#[test]
fn values_are_shown_in_the_projects_units() {
    let mut p = project();
    // Metres: a length in a field to 0.001 m, an area to 0.01 m² (D-090 item 2).
    assert_eq!(
        show(
            &p,
            &json!([{"value": 10.0, "quantity": "length", "context": "field"},
                    {"value": 100.0, "quantity": "area", "context": "drawing"}])
        ),
        ["10.000 m", "100.00 m²"]
    );
    in_feet(&mut p);
    // 3.81 m / 0.3048 = 12.5 ft = 12 ft 6 in, written 12′-6″ (D-125 item 1); 9.290304 m² / 0.09290304 = 100 ft² (areas
    // follow feet). A saved decimal-feet unit is shown as feet and inches (D-127 item 3,
    // B0.18; before, "12.50 ft").
    assert_eq!(
        show(
            &p,
            &json!([{"value": 3.81, "quantity": "length", "context": "drawing"},
                    {"value": 9.290_304, "quantity": "area", "context": "drawing"}])
        ),
        ["12′-6″", "100.00 ft²"]
    );
}

#[test]
fn typed_text_is_read_in_the_projects_units() {
    let mut p = project();
    // "12500 mm" is 12.5 m in any project.
    let a = ok(&p.query(
        &json!({"name": "read", "args": {"text": "12500 mm", "quantity": "length"}}).to_string(),
    ));
    assert!((a["value"].as_f64().unwrap() - 12.5).abs() < 1e-9, "{a}");
    in_feet(&mut p);
    // A bare 12 in a feet project is 12 ft = 12 × 0.3048 = 3.6576 m.
    let a = ok(&p
        .query(&json!({"name": "read", "args": {"text": "12", "quantity": "length"}}).to_string()));
    assert!((a["value"].as_f64().unwrap() - 3.6576).abs() < 1e-9, "{a}");
    let bad = ask(&p, "read", &json!({"text": "twelve", "quantity": "length"}));
    assert_eq!(module(&bad), "core.units.unreadable", "{bad}");
}

/// B0.18 R28 (D-127 item 7): a choice with names in the catalogue is given to the screen with
/// its names, in the order of its values, so the panel offers "A Residential" and stores "A".
/// A choice without names has none.
#[test]
fn a_choices_names_come_with_its_values() {
    let mut p = project();
    let a =
        ok(&p
            .query(&json!({"name": "element_properties", "args": {"element": BLOCK}}).to_string()));
    assert_eq!(
        line(&a, "arc.block.occupancy_group")["choice_labels"],
        json!([
            "A Residential",
            "B Educational",
            "C Institutional",
            "D Assembly",
            "E Business",
            "F Mercantile",
            "G Industrial",
            "H Storage",
            "J Hazardous"
        ])
    );
    // A choice without names has none. Every choice of the catalogue now has names (B0.18 T22,
    // D-130), so the example is the project's own choice, defined here without names.
    apply(
        &mut p,
        &json!({"name": "property.define", "version": 1, "args": {
            "id": "prj.fire_zone", "label": "Fire zone", "type": "choice",
            "values": ["A", "B"], "kinds": ["block"], "required_from": "lod200"}}),
    );
    let a =
        ok(&p
            .query(&json!({"name": "element_properties", "args": {"element": BLOCK}}).to_string()));
    assert_eq!(
        line(&a, "prj.fire_zone")["choices"],
        json!(["A", "B"]),
        "{a}"
    );
    assert!(
        line(&a, "prj.fire_zone").get("choice_labels").is_none(),
        "{a}"
    );
}

#[test]
fn an_elements_properties_come_shown_with_the_position_they_were_read_at() {
    let mut p = project();
    let a =
        ok(&p
            .query(&json!({"name": "element_properties", "args": {"element": BLOCK}}).to_string()));
    // Two commands so far: zone.add and block.add.
    assert_eq!(a["position"], 2, "{a}");
    let width = line(&a, "arc.width");
    assert_eq!(width["label"], "Width");
    assert_eq!(width["text"], "10.000 m");
    assert_eq!(width["computed"], false);
    assert_eq!(line(&a, "arc.block.floors")["text"], "2");
    assert_eq!(line(&a, "arc.block.sprinklered")["text"], "");
    assert_eq!(
        line(&a, "arc.block.occupancy_group")["choices"],
        // The catalogue's NBC groups A to J; the NBC has no group I.
        json!(["A", "B", "C", "D", "E", "F", "G", "H", "J"])
    );
    // Footprint 10 × 12.5 = 125 m², computed by the core.
    let footprint = line(&a, "arc.footprint_area");
    assert_eq!(footprint["text"], "125.00 m²");
    assert_eq!(footprint["computed"], true);
    // An agent's value is marked proposed until a person confirms it.
    apply_as(
        &mut p,
        &json!({"name": "object.set_properties", "version": 1, "args": {"lines": [
            {"element": BLOCK, "property": "arc.block.occupancy_group", "value": "A", "seen_at": 2}]}}),
        &json!({"person": A, "agent_run": RUN}),
    );
    in_feet(&mut p);
    let a =
        ok(&p
            .query(&json!({"name": "element_properties", "args": {"element": BLOCK}}).to_string()));
    assert_eq!(a["position"], 4, "{a}");
    assert_eq!(line(&a, "arc.block.occupancy_group")["proposed"], true);
    assert_eq!(line(&a, "arc.block.occupancy_group")["text"], "A");
    // 10 m / 0.3048 = 32.808 398… ft = 32 ft 9.7008 in; 0.7008 × 8 = 5.6, so to the nearest
    // 1/8 in (never finer, D-125 item 1): 9 6/8 = 9 3/4 in, 32′-9 3/4″. A saved decimal-feet
    // unit is shown as feet and inches (D-127 item 3, B0.18; before, "32.808 ft").
    assert_eq!(line(&a, "arc.width")["text"], "32′-9 3/4″");
    let none = ask(
        &p,
        "element_properties",
        &json!({"element": ZONE.replace('1', "9")}),
    );
    assert_eq!(module(&none), "core.model.unknown_element", "{none}");
}

fn read(p: &Project, property: &str, text: &str) -> Value {
    ask(
        p,
        "read_property",
        &json!({"element": BLOCK, "property": property, "text": text}),
    )
}

#[test]
fn a_typed_answer_is_read_by_its_propertys_type() {
    let mut p = project();
    assert_eq!(
        ok(&read(&p, "arc.block.sprinklered", "yes").to_string())["value"],
        true
    );
    assert_eq!(
        ok(&read(&p, "arc.block.sprinklered", " No ").to_string())["value"],
        false
    );
    assert_eq!(
        ok(&read(&p, "arc.block.occupancy_group", "b").to_string())["value"],
        "B"
    );
    assert_eq!(
        ok(&read(&p, "arc.block.floors", "3").to_string())["value"],
        3
    );
    assert_eq!(
        ok(&read(&p, "arc.reference", " B-01 ").to_string())["value"],
        "B-01"
    );
    // An empty answer clears the value.
    assert_eq!(
        ok(&read(&p, "arc.reference", "  ").to_string())["value"],
        Value::Null
    );
    for (property, text) in [
        ("arc.block.sprinklered", "maybe"),
        ("arc.block.occupancy_group", "Z"),
        ("arc.block.floors", "3.5"),
    ] {
        let r = read(&p, property, text);
        assert_eq!(
            module(&r),
            "core.model.unreadable_answer",
            "{property} {text}: {r}"
        );
    }
    let r = read(&p, "arc.block.occupancy_group", "Z");
    assert!(
        r["error"]["message"]
            .as_str()
            .unwrap()
            .contains("A, B, C, D, E, F, G, H or J"),
        "{r}"
    );
    in_feet(&mut p);
    // 10 ft = 3.048 m.
    let v = ok(&read(&p, "arc.block.floor_height", "10").to_string())["value"]
        .as_f64()
        .unwrap();
    assert!((v - 3.048).abs() < 1e-9, "{v}");
    let r = read(&p, "arc.not_a_property", "1");
    assert_eq!(module(&r), "core.catalogue.unknown_property", "{r}");
}

#[test]
fn d100_a_value_outside_its_usual_range_is_kept_and_noted() {
    let mut p = project();
    // 600 minutes: usual range 0 to 480 minutes (properties.json); kept, with a note.
    apply(
        &mut p,
        &json!({"name": "object.set_properties", "version": 1, "args": {"lines": [
            {"element": BLOCK, "property": "arc.fire_rating", "value": 600, "seen_at": 2}]}}),
    );
    let a =
        ok(&p
            .query(&json!({"name": "element_properties", "args": {"element": BLOCK}}).to_string()));
    let fire = line(&a, "arc.fire_rating");
    assert_eq!(fire["text"], "600 min");
    assert_eq!(
        fire["note"],
        "Outside the usual range, 0 to 480 min. A reference, not a limit."
    );
    // A value inside its usual range carries no note.
    assert!(line(&a, "arc.block.floors").get("note").is_none(), "{a}");
}

/// B0.26 R2 (backlog 88): the turn of a grid is stored in radians, and shown and typed in
/// degrees, whatever unit the project's catalogue gives it. A half turn is π radians, so a
/// quarter turn, π / 2, reads 90.
#[test]
fn a_grids_turn_is_stored_in_radians_and_shown_and_typed_in_degrees() {
    use std::f64::consts::{FRAC_PI_2, PI};
    const GRID: &str = "0193c000000070008000000000000003";
    const TURN: &str = "arc.grid.rotation";
    let mut p = project();
    apply(
        &mut p,
        &json!({"name": "grid.set", "version": 1, "args": {"id": GRID, "block": BLOCK,
            "origin": [5.0, 3.75], "across": [5.0, 5.0], "along": [6.0, 6.5]}}),
    );
    let ask_turn = |p: &Project, text: &str| {
        ask(
            p,
            "read_property",
            &json!({"element": GRID, "property": TURN, "text": text}),
        )
    };
    let typed = |p: &Project, text: &str| {
        ok(&ask_turn(p, text).to_string())["value"]
            .as_f64()
            .unwrap()
    };
    // Typed: 90 with or without its unit is π / 2; 270 is a quarter turn the other way; a
    // full turn is none.
    for (text, want) in [
        ("90", FRAC_PI_2),
        ("90 deg", FRAC_PI_2),
        (" 90° ", FRAC_PI_2),
        ("-45", -PI / 4.0),
        ("270", -FRAC_PI_2),
        ("360", 0.0),
    ] {
        let got = typed(&p, text);
        assert!((got - want).abs() < 1e-12, "{text}: {got}, expected {want}");
    }
    let bad = ask_turn(&p, "a quarter");
    assert_eq!(module(&bad), "core.model.unreadable_answer", "{bad}");
    let mut set = |radians: f64| {
        let at = ok(
            &p.query(&json!({"name": "element_properties", "args": {"element": GRID}}).to_string())
        );
        let lines = json!([{"element": GRID, "property": TURN, "value": radians,
            "seen_at": at["position"]}]);
        apply(
            &mut p,
            &json!({"name": "object.set_properties", "version": 1, "args": {"lines": lines}}),
        );
        let a = ok(
            &p.query(&json!({"name": "element_properties", "args": {"element": GRID}}).to_string())
        );
        line(&a, TURN)["text"].as_str().unwrap().to_string()
    };
    // Shown within half a turn: 3π / 2 is a quarter turn the other way.
    for (radians, text) in [
        (FRAC_PI_2, "90 deg"),
        (PI / 6.0, "30 deg"),
        (0.0, "0 deg"),
        (-PI / 4.0, "-45 deg"),
        (PI, "180 deg"),
        (-PI, "180 deg"),
        (1.5 * PI, "-90 deg"),
    ] {
        assert_eq!(set(radians), text, "{radians} radians");
    }
    // A line read too early is refused with the turn as a person reads it.
    let late = parse(
        &p.apply(
            &json!({"command": {"name": "object.set_properties", "version": 1, "args": {"lines": [
            {"element": GRID, "property": TURN, "value": 0.0, "seen_at": 3}]}},
            "author": {"person": A}, "time": 1})
            .to_string(),
        ),
    );
    assert_eq!(module(&late), "core.model.stale_value", "{late}");
    let words = late["error"]["message"].as_str().unwrap();
    assert!(words.contains("it is now -90 deg."), "{words}");
}

/// The same cause elsewhere: a number shown with its unit is read back with it, so a value
/// can be typed as it is shown. Latitude is stored in degrees and is not converted.
#[test]
fn a_number_is_read_with_the_unit_it_is_shown_with() {
    let p = project();
    for (element, property, text, want) in [
        ("site", "arc.site.latitude", "26.85 deg", 26.85),
        ("site", "arc.site.latitude", "26.85°", 26.85),
        (BLOCK, "arc.fire_rating", "120 min", 120.0),
        (BLOCK, "arc.fire_rating", "120", 120.0),
    ] {
        let v = ask(
            &p,
            "read_property",
            &json!({"element": element, "property": property, "text": text}),
        );
        assert_eq!(ok(&v.to_string())["value"], want, "{property} {text}");
    }
}
