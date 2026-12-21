//! Which rules govern an element, and how a rule is cited (B0.20 module C, R7, R8): the clause,
//! the order behind it, and in plain words the part of the plot, the road or the building the
//! value is for. The report and the question `rules.governing` say it with the same words.
//!
//! A condition keeps the bye-law's own metres and square metres in every project, because it
//! names a line of the bye-law's table.

use core_rules::{AreaClass, Method, Range, Row, RuleError, Sheet, Status, Trace, Used};
use model::{Body, Session};
use serde::Serialize;
use units::{AreaUnit, Context, Grouping, LengthUnit, Quantity, UnitChoice};

/// One rule that governs an element.
#[derive(Debug, Clone, PartialEq, Serialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct GoverningRule {
    /// The value's key, such as `setback.front`.
    pub key: String,
    /// The value, or none with the reason.
    pub value: Option<core_rules::Amount>,
    /// The value as shown, in the project's units; empty when there is none.
    pub text: String,
    /// The part of the plot, the road or the building it is for; none when it always holds.
    pub applies_to: Option<String>,
    /// Its clause.
    pub clause: Option<String>,
    /// The order that gives it force, or the source's title where no order is named.
    pub order: Option<String>,
    /// The later order that changed when or where it applies.
    pub amended_by: Option<String>,
    /// Its status.
    pub status: Option<Status>,
    /// Why there is no value.
    pub reason: Option<RuleError>,
}

/// The answer of `rules.governing`.
#[derive(Debug, Clone, PartialEq, Serialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct GoverningAnswer {
    /// The element asked about.
    pub element: String,
    /// The sheet's identifier.
    pub sheet: String,
    /// Its version.
    pub version: String,
    /// The instrument, such as the bye-laws' title.
    pub instrument: String,
    /// The authority.
    pub authority: String,
    /// The rules, in a fixed order; none for an element no rule of the sheet is about.
    pub rules: Vec<GoverningRule>,
}

/// The bye-law's own measures: metres and square metres.
const LAW: UnitChoice = UnitChoice {
    length: LengthUnit::M,
    area: AreaUnit::M2,
    plot_area: AreaUnit::M2,
    inch_fraction: 8,
    grouping: Grouping::Indian,
};

/// A bound as the bye-law writes it, without empty decimals: `1,000 m²` as `1,000` and `m²`.
fn bound(x: f64, q: Quantity) -> (String, String) {
    let text = units::format(x, q, &LAW, Context::Drawing).unwrap_or_else(|e| e.message);
    let (n, unit) = text.split_once(' ').unwrap_or((&text, ""));
    let n = if n.contains('.') {
        n.trim_end_matches('0').trim_end_matches('.')
    } else {
        n
    };
    (n.into(), unit.into())
}

fn range(r: Range, q: Quantity) -> Option<String> {
    match (r.0.filter(|x| *x > 0.0), r.1) {
        (Some(a), Some(b)) => {
            let (b, unit) = bound(b, q);
            Some(format!("from {} to below {b} {unit}", bound(a, q).0))
        }
        (Some(a), None) => {
            let (a, unit) = bound(a, q);
            Some(format!("from {a} {unit}"))
        }
        (None, Some(b)) => {
            let (b, unit) = bound(b, q);
            Some(format!("below {b} {unit}"))
        }
        (None, None) => None,
    }
}

/// The slice of the plot a row of a telescopic table is multiplied by. The first row's slice
/// begins at nothing, whatever least plot the row is for (`far.base`, R3 of B0.6).
fn slice(r: Range, first: bool) -> String {
    let q = Quantity::Area;
    match (r.0.filter(|_| !first), r.1) {
        (None, Some(b)) => {
            let (b, unit) = bound(b, q);
            format!("first {b} {unit} of the plot")
        }
        (Some(a), Some(b)) => {
            let (b, unit) = bound(b, q);
            format!("from {} to {b} {unit} of the plot", bound(a, q).0)
        }
        (Some(a), None) => {
            let (a, unit) = bound(a, q);
            format!("the plot above {a} {unit}")
        }
        (None, None) => "the whole plot".into(),
    }
}

fn row_words(row: &Row, telescopic: bool, first: bool) -> Vec<String> {
    let mut out = Vec::new();
    if let Some(r) = row.plot_area {
        if telescopic {
            out.push(slice(r, first));
        } else if let Some(t) = range(r, Quantity::Area) {
            out.push(format!("plot {t}"));
        }
    }
    if let Some(t) = row.road_width.and_then(|r| range(r, Quantity::Length)) {
        out.push(format!("road {t}"));
    }
    if let Some(t) = row.height.and_then(|r| range(r, Quantity::Length)) {
        out.push(format!("building height {t}"));
    }
    match row.area_class {
        Some(AreaClass::BuiltUp) => out.push("built-up area".into()),
        Some(AreaClass::NonBuiltUp) => out.push("non-built-up area".into()),
        None => {}
    }
    out
}

/// What a used value is for, in plain words; none when it always holds.
pub(crate) fn applies_to(sheet: &Sheet, used: &Used) -> Option<String> {
    let value = sheet.values.iter().find(|v| v.key == used.key)?;
    let rows = value.rows.as_ref()?;
    let row = rows.get(used.row?)?;
    // The first slice is the one no other row leads up to.
    let from = row.plot_area.and_then(|r| r.0);
    let first = !rows
        .iter()
        .any(|r| from.is_some() && r.plot_area.and_then(|p| p.1) == from);
    let words = row_words(row, value.method == Some(Method::Telescopic), first);
    (!words.is_empty()).then(|| words.join(", "))
}

/// The clauses a result rests on, each once, then the sources by their identifiers in the
/// sheet: `3.2.2.3 (S1, S4)`. None when it rests on no rule value.
pub(crate) fn cited(trace: &Trace) -> Option<String> {
    let (mut clauses, mut sources) = (Vec::new(), Vec::new());
    for u in &trace.used {
        if !clauses.contains(&u.clause.as_str()) {
            clauses.push(u.clause.as_str());
        }
        for s in std::iter::once(&u.source).chain(&u.amended_by) {
            if !sources.contains(&s.as_str()) {
                sources.push(s.as_str());
            }
        }
    }
    (!clauses.is_empty()).then(|| format!("{} ({})", clauses.join("; "), sources.join(", ")))
}

/// How a rule value is shown, by its unit in the sheet.
pub(crate) fn quantity_of(unit: &str) -> Quantity {
    match unit {
        "m" => Quantity::Length,
        "m2" => Quantity::Area,
        "fraction" => Quantity::Percent,
        _ => Quantity::Ratio,
    }
}

/// A sheet's word in plain English.
pub(crate) fn words(w: &str) -> String {
    match w {
        "after_setbacks" => "Limited only by the setbacks".into(),
        "no_restriction" => "No limit".into(),
        other => other.replace('_', " "),
    }
}

/// An order's number, or its source's title.
fn order(sheet: &Sheet, source: &str) -> Option<String> {
    let s = sheet.header.sources.iter().find(|s| s.id == source)?;
    Some(s.order.clone().unwrap_or_else(|| s.title.clone()))
}

fn rule(sheet: &Sheet, units: &UnitChoice, used: &Used) -> GoverningRule {
    let unit = sheet.values.iter().find(|v| v.key == used.key);
    let text = match &used.value {
        core_rules::Amount::Number(x) => {
            let q = quantity_of(unit.map_or("", |v| v.unit.as_str()));
            units::format(*x, q, units, Context::Drawing).unwrap_or_else(|e| e.message)
        }
        core_rules::Amount::Word(w) => words(w),
    };
    GoverningRule {
        key: used.key.clone(),
        value: Some(used.value.clone()),
        text,
        applies_to: applies_to(sheet, used),
        clause: Some(used.clause.clone()),
        order: order(sheet, &used.source),
        amended_by: used.amended_by.as_deref().and_then(|s| order(sheet, s)),
        status: Some(used.status),
        reason: None,
    }
}

fn none(key: &str, reason: Option<RuleError>) -> GoverningRule {
    GoverningRule {
        key: key.into(),
        value: None,
        text: String::new(),
        applies_to: None,
        clause: None,
        order: None,
        amended_by: None,
        status: None,
        reason,
    }
}

/// The rules on where a building stands and how large it is: the setback of each kind of side
/// the plot has, coverage, floor area ratio and height.
fn building(sheet: &Sheet, session: &Session) -> Result<Vec<GoverningRule>, RuleError> {
    let (site, _) = model::rules::inputs(session.model())?;
    let units = session.unit_choice();
    let mut out = Vec::new();
    let mut add = |key: &str, trace: &Trace, reason: Option<RuleError>| {
        let own: Vec<_> = trace.used.iter().filter(|u| u.key == key).collect();
        if own.is_empty() {
            out.push(none(key, reason));
        }
        out.extend(own.into_iter().map(|u| rule(sheet, &units, u)));
    };
    let mut sides: Vec<_> = site.edges.iter().map(core_rules::setback_key).collect();
    sides.sort_unstable();
    sides.dedup();
    for key in sides.into_iter().chain(["coverage.max"]) {
        let r = core_rules::resolve(sheet, &site, key);
        add(key, &r.trace, r.reason);
    }
    // The base ratio of a telescopic table is several rows, so its trace is the figure's.
    let p = core_rules::permissible(sheet, &site);
    add(
        "far.base",
        &p.base_floor_area.trace,
        p.base_floor_area.reason.clone(),
    );
    for key in ["far.max", "height.max"] {
        let r = core_rules::resolve(sheet, &site, key);
        add(key, &r.trace, r.reason);
    }
    Ok(out)
}

/// The smallest area and width of a room of this type.
fn room(sheet: &Sheet, session: &Session, kind: Option<&str>) -> Vec<GoverningRule> {
    let minimum = kind
        .and_then(|k| session.bundle().catalogue().space_type(k))
        .and_then(|t| t.minimum.as_deref());
    let Some(id) = minimum else {
        return Vec::new();
    };
    let r = core_rules::room_minimum(sheet, id);
    if r.trace.used.is_empty() {
        return vec![none(&format!("room.min.{id}"), r.reason)];
    }
    let units = session.unit_choice();
    r.trace
        .used
        .iter()
        .map(|u| rule(sheet, &units, u))
        .collect()
}

/// The rules that govern `element`: a counted element or the site, those of the building; a
/// room, its minimums; anything else, none.
///
/// # Errors
///
/// `core.rules.no_sheet` when no bye-law governs the project yet, `core.rules.plot_invalid`
/// for a building on a site without a plot.
pub(crate) fn governing(session: &Session, element: &str) -> Result<GoverningAnswer, RuleError> {
    let m = session.model();
    let at = m
        .project
        .rules
        .as_ref()
        .and_then(|r| r.attached.as_ref())
        .ok_or_else(RuleError::no_sheet)?;
    let sheet = &at.sheet;
    let counted = model::rules::counted(m).0;
    let rules = if element == model::SITE || counted.iter().any(|id| id.as_str() == element) {
        building(sheet, session)?
    } else {
        match m.objects.iter().find(|(id, _)| id.as_str() == element) {
            Some((_, o)) => match &o.body {
                Body::Space { .. } => {
                    let kind = o.properties.get("arc.space.type");
                    room(sheet, session, kind.and_then(|p| p.value.as_str()))
                }
                _ => Vec::new(),
            },
            None => Vec::new(),
        }
    };
    let h = &sheet.header;
    Ok(GoverningAnswer {
        element: element.into(),
        sheet: h.id.clone(),
        version: h.version.clone(),
        instrument: h.instrument.clone(),
        authority: at.authority.clone().unwrap_or_else(|| h.authority.clone()),
        rules,
    })
}
