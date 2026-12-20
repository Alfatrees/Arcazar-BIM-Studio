//! Reading a sheet, and the format's checks: every fault names the value and the fault (R1).

use crate::error::RuleError;
use crate::format::{Amount, FORMAT, Method, Range, Sheet, Status, Value};
use std::collections::HashSet;

/// Keys the engine applies, with their unit.
const APPLIED: &[(&str, &str)] = &[
    ("setback.front", "m"),
    ("setback.rear", "m"),
    ("setback.side", "m"),
    ("setback.side_1", "m"),
    ("setback.side_2", "m"),
    ("far.base", "ratio"),
    ("far.max", "ratio"),
    ("far.purchasable.min_road", "m"),
    ("far.purchasable.factor", "ratio"),
    ("coverage.max", "fraction"),
    ("height.max", "m"),
];

/// Keys recorded and shown, applied from B1; any unit, numbers or words.
const RECORDED: &[&str] = &[
    "far.premium",
    "far.exclusions",
    "parking.norm",
    "basement",
    "stilt",
    "open_space",
    "fire_tender_threshold",
    "height.special_zone_flag",
    "high_rise.threshold",
    "plot.min_area",
    "road.min_width",
];

/// Words a key may take in place of a number.
fn words(key: &str) -> &'static [&'static str] {
    match key {
        "coverage.max" => &["after_setbacks"],
        "height.max" | "far.max" => &["no_restriction"],
        _ => &[],
    }
}

/// The unit a key must carry, or `None` for a recorded key (any unit).
fn unit_of(key: &str) -> Option<Option<&'static str>> {
    if let Some((_, u)) = APPLIED.iter().find(|(k, _)| *k == key) {
        return Some(Some(u));
    }
    if RECORDED.contains(&key) {
        return Some(None);
    }
    let rest = key.strip_prefix("room.min.")?;
    let (id, measure) = rest.rsplit_once('.')?;
    let id_ok = !id.is_empty()
        && id
            .chars()
            .all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '_');
    if !id_ok {
        return None;
    }
    match measure {
        "area" => Some(Some("m2")),
        "width" => Some(Some("m")),
        "height" => Some(None),
        _ => None,
    }
}

/// Reads a sheet, or every fault found.
///
/// # Errors
///
/// Every fault, each `core.rules.sheet_invalid`, naming the value and the fault.
pub fn load(text: &str) -> Result<Sheet, Vec<RuleError>> {
    let sheet: Sheet = serde_json::from_str(text).map_err(|e| {
        vec![RuleError::sheet_invalid(
            "the sheet",
            &format!("it is not a rule sheet in format {FORMAT} ({e})"),
        )]
    })?;
    let faults = faults(&sheet);
    if faults.is_empty() {
        Ok(sheet)
    } else {
        Err(faults)
    }
}

/// Every fault of a sheet read from JSON.
#[must_use]
pub fn faults(sheet: &Sheet) -> Vec<RuleError> {
    let mut out = Vec::new();
    let mut fault = |at: &str, what: &str| out.push(RuleError::sheet_invalid(at, what));
    if sheet.format != FORMAT {
        fault(
            "format",
            &format!("format {} is not format {FORMAT}", sheet.format),
        );
    }
    let h = &sheet.header;
    if h.id.trim().is_empty() || h.version.trim().is_empty() {
        fault("header", "the identifier and the version are required");
    }
    let sources: HashSet<&str> = h.sources.iter().map(|s| s.id.as_str()).collect();
    if sources.is_empty() || sources.len() != h.sources.len() {
        fault("header", "the sources must be listed once each");
    }
    let mut seen = HashSet::new();
    for (i, v) in sheet.values.iter().enumerate() {
        let at = if v.key.trim().is_empty() {
            format!("value {}", i + 1)
        } else {
            v.key.clone()
        };
        if !seen.insert(v.key.as_str()) {
            fault(&at, "the key is given more than once");
        }
        value_faults(v, &sources, h.test_only, &mut |w| fault(&at, w));
    }
    out
}

fn value_faults(v: &Value, sources: &HashSet<&str>, test_only: bool, fault: &mut dyn FnMut(&str)) {
    match unit_of(&v.key) {
        None => fault("the key is not one the format knows"),
        Some(Some(u)) if v.unit != u => {
            fault(&format!("the unit is {} but must be {u}", v.unit));
        }
        Some(_) => {}
    }
    if v.clause.trim().is_empty() {
        fault("the clause is required");
    }
    if !sources.contains(v.source.as_str()) {
        fault(&format!("the source {} is not in the header", v.source));
    }
    if v.read.trim().is_empty() || v.recheck_due.trim().is_empty() {
        fault("the date read and the recheck date are required");
    }
    if !test_only
        && matches!(v.status, Status::Verified | Status::Confirmed)
        && (v.confirmed_by.is_none() || v.confirmed_on.is_none())
    {
        fault("a confirmed or verified value must name who confirmed it and when");
    }
    let recorded = RECORDED.contains(&v.key.as_str()) || v.key.ends_with(".height");
    match (&v.value, &v.rows) {
        (Some(a), None) => amount_faults(&v.key, a, recorded, fault),
        (None, Some(rows)) if !rows.is_empty() => {
            for (n, r) in rows.iter().enumerate() {
                amount_faults(&v.key, &r.value, recorded, fault);
                for (name, range) in [
                    ("plot area", r.plot_area),
                    ("road width", r.road_width),
                    ("height", r.height),
                ] {
                    if let Some(range) = range
                        && let Some(w) = range_fault(range)
                    {
                        fault(&format!("row {}: the {name} range {w}", n + 1));
                    }
                }
            }
        }
        (Some(_), Some(_)) => fault("give a value or rows, not both"),
        _ => fault("a value or at least one row is required"),
    }
    if v.method == Some(Method::Telescopic) {
        let rows_ok = v
            .rows
            .as_ref()
            .is_some_and(|r| r.iter().all(|r| r.plot_area.is_some()));
        if v.key != "far.base" || !rows_ok {
            fault("only far.base with rows on plot area can be telescopic");
        }
        // The slices run from row to row: each row starts where the one before it ends.
        if let (true, Some(rows)) = (rows_ok, &v.rows) {
            for (n, w) in rows.windows(2).enumerate() {
                let (a, b) = (w[0].plot_area, w[1].plot_area);
                let joins = matches!((a, b), (Some(a), Some(b)) if a.1.is_some() && a.1 == b.0);
                if !joins {
                    fault(&format!(
                        "telescopic rows {} and {} must join, the second starting where the first ends",
                        n + 1,
                        n + 2
                    ));
                }
            }
        }
    }
}

fn amount_faults(key: &str, a: &Amount, recorded: bool, fault: &mut dyn FnMut(&str)) {
    match a {
        Amount::Number(n) => {
            if !n.is_finite() || *n < 0.0 {
                fault("a value must be a finite number of zero or more");
            } else if key == "coverage.max" && *n > 1.0 {
                fault("coverage is a fraction of the plot, at most 1");
            }
        }
        Amount::Word(w) => {
            if !recorded && !words(key).contains(&w.as_str()) {
                fault(&format!("the word {w} is not allowed for this key"));
            }
        }
    }
}

fn range_fault(r: Range) -> Option<&'static str> {
    let bad = |x: Option<f64>| x.is_some_and(|x| !x.is_finite() || x < 0.0);
    if bad(r.0) || bad(r.1) {
        return Some("has a bound that is not a finite number of zero or more");
    }
    match (r.0, r.1) {
        (Some(a), Some(b)) if a >= b => Some("must start below where it ends"),
        _ => None,
    }
}
