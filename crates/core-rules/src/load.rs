//! Reading a sheet, and the format's checks: every fault names the value and the fault (R1).

use crate::error::RuleError;
use crate::format::{Amount, FORMAT, Method, Range, Sheet, Status, Value};
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, HashSet};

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
    ("far.purchasable.share", "fraction"),
    ("setback.second_road", "m"),
    ("coverage.max", "fraction"),
    ("height.max", "m"),
];

/// Keys recorded and shown, applied from B1; any unit, numbers or words.
pub(crate) const RECORDED: &[&str] = &[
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
    "plot.max_area",
    "road.min_width",
];

/// Words a key may take in place of a number.
fn words(key: &str) -> &'static [&'static str] {
    match key {
        "coverage.max" => &["after_setbacks"],
        "height.max" | "far.max" | "far.purchasable.share" => &["no_restriction"],
        "setback.second_road" => &["front"],
        _ => &[],
    }
}

/// The unit a key must carry, or `None` for a recorded key (any unit).
pub(crate) fn unit_of(key: &str) -> Option<Option<&'static str>> {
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
    faults_at(sheet).into_iter().map(|(_, e)| e).collect()
}

/// Every fault, each with the value it is at (`format`, `header`, a key or `value <n>`).
fn faults_at(sheet: &Sheet) -> Vec<(String, RuleError)> {
    let mut out = Vec::new();
    let mut fault =
        |at: &str, what: &str| out.push((at.to_string(), RuleError::sheet_invalid(at, what)));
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

pub(crate) fn value_faults(
    v: &Value,
    sources: &HashSet<&str>,
    test_only: bool,
    fault: &mut dyn FnMut(&str),
) {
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
                for s in [&r.source, &r.amended_by].into_iter().flatten() {
                    if !sources.contains(s.as_str()) {
                        fault(&format!(
                            "row {}: the source {s} is not in the header",
                            n + 1
                        ));
                    }
                }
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
    if v.method == Some(Method::Largest) && !v.key.starts_with("setback.") {
        fault("only a setback can take the largest of its rows");
    }
    if matches!(v.method, Some(Method::Telescopic | Method::OneBelow)) {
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

pub(crate) fn amount_faults(key: &str, a: &Amount, recorded: bool, fault: &mut dyn FnMut(&str)) {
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

pub(crate) fn range_fault(r: Range) -> Option<&'static str> {
    let bad = |x: Option<f64>| x.is_some_and(|x| !x.is_finite() || x < 0.0);
    if bad(r.0) || bad(r.1) {
        return Some("has a bound that is not a finite number of zero or more");
    }
    match (r.0, r.1) {
        (Some(a), Some(b)) if a >= b => Some("must start below where it ends"),
        _ => None,
    }
}

/// A sheet file that was refused, with where its faults are.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct FileFault {
    /// The file's name, as given.
    pub file: String,
    /// The line of the first fault, counted from 1.
    pub line: usize,
    /// Every fault found, each `core.rules.sheet_invalid`.
    pub faults: Vec<RuleError>,
    /// True when the file's last good version is kept in use in its place.
    pub last_good_kept: bool,
}

/// The sheets of a set of files, and the files refused.
#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct SheetSet {
    /// The sheets in use, by file name: each file's own sheet, or its last good version.
    pub sheets: BTreeMap<String, Sheet>,
    /// The files refused, in the order given.
    pub faults: Vec<FileFault>,
}

/// Reads a set of sheet files (`(name, text)`) (R20). A faulty file is refused alone, naming
/// the file and the line; its last good version in `last_good` (by file name) stays in use;
/// every other file loads.
#[must_use]
pub fn load_set(files: &[(&str, &str)], last_good: &BTreeMap<String, Sheet>) -> SheetSet {
    let mut set = SheetSet::default();
    let mut names = HashSet::new();
    for (name, text) in files {
        if !names.insert(*name) {
            set.faults.push(FileFault {
                file: (*name).to_string(),
                line: 1,
                faults: vec![RuleError::sheet_invalid(
                    name,
                    "a file of this name is given more than once; the first is kept",
                )],
                last_good_kept: false,
            });
            continue;
        }
        let refused = match serde_json::from_str::<Sheet>(text) {
            Err(e) => Some((
                e.line().max(1),
                vec![RuleError::sheet_invalid(
                    &format!("{name} line {}", e.line().max(1)),
                    &format!("it is not a rule sheet in format {FORMAT} ({e})"),
                )],
            )),
            Ok(sheet) => {
                let found = faults_at(&sheet);
                if found.is_empty() {
                    set.sheets.insert((*name).to_string(), sheet);
                    None
                } else {
                    let line = line_of(text, &found[0].0);
                    let errs = found
                        .into_iter()
                        .map(|(at, e)| RuleError {
                            message: format!("{name} line {}: {}", line_of(text, &at), e.message),
                            ..e
                        })
                        .collect();
                    Some((line, errs))
                }
            }
        };
        if let Some((line, faults)) = refused {
            let kept = last_good.get(*name).cloned();
            let last_good_kept = kept.is_some();
            if let Some(sheet) = kept {
                set.sheets.insert((*name).to_string(), sheet);
            }
            set.faults.push(FileFault {
                file: (*name).to_string(),
                line,
                faults,
                last_good_kept,
            });
        }
    }
    set
}

/// The line, from 1, where the part a fault is at begins: the `format` or `header` field, the
/// n-th value's key for `value <n>`, or the line naming the key; else 1.
fn line_of(text: &str, at: &str) -> usize {
    let line = |pred: &dyn Fn(&str) -> bool| text.lines().position(pred).map(|i| i + 1);
    let found = match at {
        "format" | "header" => {
            let field = format!("\"{at}\"");
            line(&|l: &str| l.contains(&field))
        }
        _ => match at
            .strip_prefix("value ")
            .and_then(|n| n.parse::<usize>().ok())
        {
            Some(n) => text
                .lines()
                .enumerate()
                .filter(|(_, l)| l.contains("\"key\""))
                .nth(n.saturating_sub(1))
                .map(|(i, _)| i + 1),
            None => {
                let needle = format!("\"{at}\"");
                line(&|l: &str| l.contains("\"key\"") && l.contains(&needle))
            }
        },
    };
    found.unwrap_or(1)
}
