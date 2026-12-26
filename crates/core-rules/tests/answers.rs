//! B0.27 T4, `core.rules`: a figure that rests on a person's answer to an open question (R12,
//! R13), the second way of working a table by slices, and the limits as ratios (backlog 148).
#![allow(clippy::disallowed_methods)]

use core_rules::{
    Amount, AnswerFigure, ByAnswer, Range, Sheet, Site, Status, answered, check, figure_fault,
    permissible, resolve,
};
use serde_json::{Value, json};

const PLOTTED: &str = "IN-UP-DA-2025-residential-plotted-multi-unit";

fn shipped(name: &str) -> Sheet {
    let path = format!(
        "{}/../../packs/rule-sheets/up/da-{name}.json",
        env!("CARGO_MANIFEST_DIR")
    );
    serde_json::from_str(&std::fs::read_to_string(&path).unwrap()).unwrap()
}

/// A plot 10 m deep of the area asked for, its front on a road of 12 m.
fn site(area: f64) -> Site {
    let w = area / 10.0;
    serde_json::from_value(json!({
        "outline": [[0.0, 0.0, 0.0], [w, 0.0, 0.0], [w, 10.0, 0.0], [0.0, 10.0, 0.0]],
        "edges": [{"role": "front", "road_width": 12.0}, {"role": "side"}, {"role": "rear"},
                  {"role": "side"}]}))
    .unwrap()
}

fn mark() -> ByAnswer {
    ByAnswer {
        question: "slices".into(),
        by: "A. Architect".into(),
        on: "2026-12-26".into(),
        source: "Letter of the authority, page 2".into(),
    }
}

fn figure(v: &Value) -> AnswerFigure {
    serde_json::from_value(v.clone()).unwrap()
}

fn with(sheet: &Sheet, v: &Value) -> Sheet {
    answered(sheet, &[(mark(), vec![figure(v)])], &[]).0
}

fn number(a: Option<&Amount>) -> f64 {
    match a {
        Some(Amount::Number(n)) => *n,
        other => panic!("a number is expected, not {other:?}"),
    }
}

/// The table: 2.00 to 150 m², 1.80 to 300, 1.75 to 500, 1.50 to 1200, 1.25 above.
/// 200: 150 x 2.00 + 50 x 1.80 = 390.  300: 300 x 1.80 = 540.
/// 600: 500 x 1.75 + 100 x 1.50 = 1025.  1350: 1200 x 1.50 + 150 x 1.25 = 1987.5.
/// 100, in the first row: 100 x 2.00 = 200.
#[test]
fn b027_one_row_below_takes_the_part_up_to_the_row_at_the_rate_before_it() {
    let sheet = shipped("residential-plotted-multi-unit");
    let one_below = json!({"sheet": PLOTTED, "key": "far.base", "method": "one_below"});
    let s = with(&sheet, &one_below);
    for (area, expected) in [
        (100.0, 200.0),
        (200.0, 390.0),
        (300.0, 540.0),
        (600.0, 1025.0),
        (1350.0, 1987.5),
    ] {
        let p = permissible(&s, &site(area));
        let got = number(p.base_floor_area.value.as_ref());
        assert!(
            (got - expected).abs() < 1e-6,
            "{area} m²: {got}, not {expected}"
        );
        assert!(
            p.base_floor_area
                .trace
                .used
                .iter()
                .all(|u| u.by_answer.is_some())
        );
    }
    // Every slice from zero, as the sheet stands: 150 x 2 + 150 x 1.8 + 200 x 1.75 + 100 x 1.5.
    let now = permissible(&sheet, &site(600.0));
    assert!((number(now.base_floor_area.value.as_ref()) - 1070.0).abs() < 1e-6);
}

#[test]
fn b027_an_answer_marks_its_own_row_and_no_other() {
    let sheet = shipped("residential-plotted-multi-unit");
    let s = with(
        &sheet,
        &json!({"sheet": PLOTTED, "key": "height.max", "plot_area": [null, 300], "value": 17.5}),
    );
    let small = resolve(&s, &site(200.0), "height.max");
    assert_eq!(small.value, Some(Amount::Number(17.5)));
    assert_eq!(small.trace.used[0].by_answer, Some(mark()));
    assert!(!small.trace.unverified, "it says so in its own words");
    let large = resolve(&s, &site(400.0), "height.max");
    assert_eq!(large.trace.used[0].status, Status::Unverified);
    assert_eq!(large.trace.used[0].by_answer, None);
    // Without the answer the careful value stands.
    let careful = resolve(&sheet, &site(200.0), "height.max");
    assert_eq!(careful.value, Some(Amount::Number(15.0)));
    assert!(careful.trace.unverified);
}

#[test]
fn b027_an_answer_leaves_alone_what_is_not_its_own() {
    let sheet = shipped("residential-plotted-multi-unit");
    for (why, v) in [
        (
            "another sheet",
            json!({"sheet": "X", "key": "height.max", "plot_area": [null, 300], "value": 17.5}),
        ),
        (
            "a row that this version does not have",
            json!({"sheet": PLOTTED, "key": "height.max", "plot_area": [null, 299], "value": 17.5}),
        ),
        (
            "a table named without its row",
            json!({"sheet": PLOTTED, "key": "height.max", "value": 17.5}),
        ),
        (
            "a value the sheet does not hold",
            json!({"sheet": PLOTTED, "key": "setback.side", "value": 9.0}),
        ),
    ] {
        assert_eq!(with(&sheet, &v), sheet, "{why}");
    }
    // A row a person corrected by hand stays as they corrected it.
    let v = json!({"sheet": PLOTTED, "key": "height.max", "plot_area": [null, 300], "value": 17.5});
    let kept = answered(
        &sheet,
        &[(mark(), vec![figure(&v)])],
        &[("height.max".into(), Some(0))],
    );
    assert_eq!(kept.0, sheet);
    assert_eq!(kept.1.len(), 1);
    assert_eq!(kept.1[0].key, "height.max");
    assert!(kept.1[0].why.contains("by hand"), "{:?}", kept.1);
}

#[test]
fn b027_an_answer_that_changes_nothing_says_so_and_one_for_another_sheet_does_not() {
    let sheet = shipped("residential-plotted-multi-unit");
    let left = |v: Value| answered(&sheet, &[(mark(), vec![figure(&v)])], &[]).1;
    let gone =
        json!({"sheet": PLOTTED, "key": "height.max", "plot_area": [null, 299], "value": 17.5});
    let said = left(gone);
    assert_eq!(said.len(), 1);
    assert_eq!(said[0].question, "slices");
    assert!(said[0].why.contains("no such figure"), "{said:?}");
    assert!(left(json!({"sheet": "X", "key": "height.max", "value": 17.5})).is_empty());
    let used =
        json!({"sheet": PLOTTED, "key": "height.max", "plot_area": [null, 300], "value": 17.5});
    assert!(left(used).is_empty());
}

/// The careful 15 m stands with three floors; the other reading of 17.5 m has four storeys.
#[test]
fn b027_the_condition_of_a_row_goes_with_the_figure_it_was_printed_with() {
    let sheet = shipped("residential-plotted-multi-unit");
    let condition = |v: Value| {
        resolve(&with(&sheet, &v), &site(200.0), "height.max")
            .trace
            .used[0]
            .condition
            .clone()
    };
    let row = |value: f64| json!({"sheet": PLOTTED, "key": "height.max", "plot_area": [null, 300], "value": value});
    assert_eq!(
        condition(row(15.0)).as_deref(),
        Some("three floors at most, with stilts")
    );
    assert_eq!(condition(row(17.5)), None);
    let mut own = row(17.5);
    own["condition"] = json!("four storeys at most, with stilts");
    assert_eq!(
        condition(own).as_deref(),
        Some("four storeys at most, with stilts")
    );
}

#[test]
fn b027_a_sheet_cannot_arrive_marked_as_answered() {
    let mut raw = serde_json::to_value(shipped("residential-plotted-multi-unit")).unwrap();
    for (field, forged) in [
        ("status", json!("answered")),
        ("method", json!("one_below")),
        ("answers", json!([[null, mark()]])),
    ] {
        let kept = raw["values"][0][field].clone();
        raw["values"][0][field] = forged;
        assert!(
            serde_json::from_value::<Sheet>(raw.clone()).is_err(),
            "{field}"
        );
        match kept {
            Value::Null => drop(raw["values"][0].as_object_mut().unwrap().remove(field)),
            old => raw["values"][0][field] = old,
        }
    }
    assert!(serde_json::from_value::<Sheet>(raw).is_ok());
    // And a sheet with answers laid over it is written without them.
    let sheet = shipped("residential-plotted-multi-unit");
    let height =
        json!({"sheet": PLOTTED, "key": "height.max", "plot_area": [null, 300], "value": 17.5});
    let text = serde_json::to_string(&with(&sheet, &height)).unwrap();
    assert!(!text.contains("answer"), "no mark in a file");
}

#[test]
fn b027_a_figure_that_makes_no_sense_is_refused() {
    let ok = json!({"sheet": PLOTTED, "key": "far.max", "plot_area": [35, 150], "value": 2.0});
    assert_eq!(figure_fault(&figure(&ok)), None);
    for v in [
        json!({"sheet": "", "key": "far.max", "value": 2.0}),
        json!({"sheet": PLOTTED, "key": "no.such.key", "value": 2.0}),
        json!({"sheet": PLOTTED, "key": "far.max", "value": -1.0}),
        json!({"sheet": PLOTTED, "key": "far.max", "value": "as_you_like"}),
        json!({"sheet": PLOTTED, "key": "coverage.max", "value": 1.2}),
        json!({"sheet": PLOTTED, "key": "far.max"}),
        json!({"sheet": PLOTTED, "key": "far.base", "value": 2.0, "method": "one_below"}),
        json!({"sheet": PLOTTED, "key": "far.max", "method": "one_below"}),
        json!({"sheet": PLOTTED, "key": "room.min.kitchen.area", "value": 5.0}),
    ] {
        assert!(figure_fault(&figure(&v)).is_some(), "{v}");
    }
    let largest = json!({"sheet": PLOTTED, "key": "far.base", "method": "largest"});
    assert!(serde_json::from_value::<AnswerFigure>(largest).is_err());
    let mut nan = figure(&ok);
    nan.value = Some(Amount::Number(f64::NAN));
    assert!(figure_fault(&nan).is_some());
    let mut range = figure(&ok);
    range.plot_area = Some(Range(Some(3.0), Some(1.0)));
    assert!(figure_fault(&range).is_some());
}

/// Plot of 600 m²: base 1070 / 600 = 1.78333, largest 2.50; the areas stay beside them.
#[test]
fn b027_the_limits_are_given_as_ratios_of_the_plot() {
    let c = check(
        &shipped("residential-plotted-multi-unit"),
        &site(600.0),
        &[],
    );
    assert!((c.far.base_ratio.unwrap() - 1070.0 / 600.0).abs() < 1e-9);
    assert!((c.far.max_ratio.unwrap() - 2.5).abs() < 1e-9);
    let limit = c.coverage.limit.unwrap();
    assert!((c.coverage.ratio.unwrap() - limit / 600.0).abs() < 1e-9);
    assert_eq!(c.height.ratio, None, "a height is no share of the plot");
}

/// Every figure of every reading offered to a person has its place in the shipped sheets, as
/// the core itself finds it.
#[test]
fn b027_every_reading_offered_is_in_use_in_its_sheets() {
    let root = concat!(env!("CARGO_MANIFEST_DIR"), "/../../packs/rule-sheets");
    let text = std::fs::read_to_string(format!("{root}/questions/up.json")).unwrap();
    let listed: Value = serde_json::from_str(&text).unwrap();
    let sheets: Vec<Sheet> = std::fs::read_dir(format!("{root}/up"))
        .unwrap()
        .map(|f| f.unwrap().path())
        .filter(|p| p.extension().is_some_and(|e| e == "json"))
        .map(|p| serde_json::from_str(&std::fs::read_to_string(p).unwrap()).unwrap())
        .collect();
    let mut laid = 0;
    let list = |v: &Value| v.as_array().unwrap().clone();
    for q in list(&listed["questions"]) {
        for part in list(&q["parts"]) {
            for reading in list(&part["readings"]) {
                let figures: Vec<AnswerFigure> =
                    list(&reading["figures"]).iter().map(figure).collect();
                for f in &figures {
                    assert_eq!(figure_fault(f), None, "{}: {f:?}", reading["id"]);
                }
                for sheet in &sheets {
                    let own = figures
                        .iter()
                        .filter(|f| f.sheet == sheet.header.id)
                        .count();
                    let (out, left) = answered(sheet, &[(mark(), figures.clone())], &[]);
                    assert!(left.is_empty(), "{}: {left:?}", reading["id"]);
                    let marks: usize = out.values.iter().map(|v| v.answers.len()).sum();
                    assert_eq!(marks, own, "{} in {}", reading["id"], sheet.header.id);
                    laid += own;
                }
            }
        }
    }
    assert_eq!(laid, 56);
}

/// Row 2 of the table, 1.75, corrected by hand: it is not from the letter, the others are.
#[test]
fn b027_a_way_of_working_leaves_a_corrected_rate_its_own() {
    let sheet = shipped("residential-plotted-multi-unit");
    let v = json!({"sheet": PLOTTED, "key": "far.base", "method": "one_below"});
    let by_hand = [("far.base".to_string(), Some(2))];
    let (s, left) = answered(&sheet, &[(mark(), vec![figure(&v)])], &by_hand);
    assert!(left.is_empty());
    let base = s.values.iter().find(|v| v.key == "far.base").unwrap();
    let rows: Vec<_> = base.answers.iter().map(|(row, _)| *row).collect();
    let all = base.rows.as_ref().unwrap().len();
    let expected: Vec<_> = (0..all).filter(|i| *i != 2).map(Some).collect();
    assert_eq!(rows, expected);
}

#[test]
fn b027_a_road_of_nothing_is_no_condition() {
    // From the check of 2026-12-26: with an answer of 0 m the width of the road was still asked
    // for. The figures of the road are put aside, so only this one could ask for it.
    let mut sheet = shipped("residential-plotted-multi-unit");
    let figures: Vec<AnswerFigure> = ["far.base", "far.max", "far.purchasable.min_road"]
        .iter()
        .zip([1.0, 2.0, 0.0])
        .map(|(key, value)| figure(&json!({"sheet": PLOTTED, "key": key, "value": value})))
        .collect();
    for v in &mut sheet.values {
        if ["far.base", "far.max", "far.purchasable.min_road"].contains(&v.key.as_str()) {
            v.rows = None;
            v.method = None;
            v.value = Some(Amount::Number(1.0));
        }
    }
    let s = answered(&sheet, &[(mark(), figures)], &[]).0;
    let mut site = site(200.0);
    site.edges[0].road_width = None;
    // 200 m² of plot at a ratio of 1 gives 200 m²; 300 m² are 100 m² more, under the most of 400.
    let block: core_rules::Block = serde_json::from_value(json!({
        "footprint": [[5.0, 3.0, 0.0], [15.0, 3.0, 0.0], [15.0, 7.0, 0.0], [5.0, 7.0, 0.0]],
        "height": 24.0, "floor_area": 300.0}))
    .unwrap();
    let far = check(&s, &site, &[block]).far;
    let asked = far.reason.map(|r| r.code);
    assert_ne!(
        asked.as_deref(),
        Some("core.rules.road_width_needed"),
        "{asked:?}"
    );
    assert!(
        far.obligations
            .iter()
            .all(|o| !o.text.contains("needs a road"))
    );
    assert!((far.purchasable - 100.0).abs() < 1e-9);
}
