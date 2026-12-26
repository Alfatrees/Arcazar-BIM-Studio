//! Which rules govern an element, and how a rule is cited (B0.20 module C, R7, R8): the clause,
//! the order behind it, and in plain words the part of the plot, the road or the building the
//! value is for. The report and the question `rules.governing` say it with the same words.
//!
//! A condition keeps the bye-law's own metres and square metres in every project, because it
//! names a line of the bye-law's table.

use core_rules::{AreaClass, ByAnswer, Method, Range, Row, RuleError, Sheet, Status, Trace, Used};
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
    /// Its status in the sheet; where `by_answer` stands, the figure is the answer's.
    pub status: Option<Status>,
    /// The person's answer the figure rests on (B0.27 R13).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub by_answer: Option<ByAnswer>,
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
pub(crate) const LAW: UnitChoice = UnitChoice {
    length: LengthUnit::M,
    area: AreaUnit::M2,
    plot_area: AreaUnit::M2,
    inch_fraction: 8,
    grouping: Grouping::Indian,
};

/// A bound as the bye-law writes it, its own decimals and no empty ones: `1,000 m²` as `1,000`
/// and `m²`, `9.144 m` as `9.144` and `m`.
fn bound(x: f64, q: Quantity) -> (String, String) {
    let text = units::format(x, q, &LAW, Context::Drawing).unwrap_or_else(|e| e.message);
    let (n, unit) = text.split_once(' ').unwrap_or((&text, ""));
    let n = if n.contains('.') {
        n.trim_end_matches('0').trim_end_matches('.')
    } else {
        n
    };
    // The shared function rounds to two decimals; a bound is never rounded.
    let exact = n.replace(',', "").parse::<f64>().is_ok_and(|v| v == x);
    (if exact { n.into() } else { x.to_string() }, unit.into())
}

fn range(r: Range, q: Quantity) -> Option<String> {
    // "Up to 2,000 m²" is written 2000.01 in a sheet, whose ranges leave their upper bound out.
    let whole = |x: f64| (x - 0.01).round();
    let inclusive =
        |x: f64| q == Quantity::Area && (x - whole(x) - 0.01).abs() < geom2d::tolerance::FIGURE;
    match (r.0, r.1) {
        (None, Some(b)) if inclusive(b) => {
            let (b, unit) = bound(whole(b), q);
            return Some(format!("up to {b} {unit}"));
        }
        (Some(a), None) if inclusive(a) => {
            let (a, unit) = bound(whole(a), q);
            return Some(format!("above {a} {unit}"));
        }
        _ => {}
    }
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

/// What a used value is for, in plain words; none when it always holds. On a plot of `area`
/// that ends where a slice begins, the words say that no part of the plot is in it.
pub(crate) fn applies_to(sheet: &Sheet, used: &Used, area: Option<f64>) -> Option<String> {
    let value = sheet.values.iter().find(|v| v.key == used.key)?;
    let rows = value.rows.as_ref()?;
    let row = rows.get(used.row?)?;
    // The first slice is the one no other row leads up to.
    let from = row.plot_area.and_then(|r| r.0);
    let first = !rows
        .iter()
        .any(|r| from.is_some() && r.plot_area.and_then(|p| p.1) == from);
    // Worked by one row below, the row before the plot's own counts from nothing to its end.
    let below = value.method == Some(Method::OneBelow) && area.is_some();
    let to = row.plot_area.and_then(|r| r.1);
    let first = first
        || below
            && matches!((to, area), (Some(to), Some(a)) if a > to || core_rules::same_area(a, to));
    let telescopic = below || value.method == Some(Method::Telescopic);
    let mut words = row_words(row, telescopic, first);
    if telescopic
        && !first
        && let (Some(from), Some(area)) = (from, area)
        && (area < from || core_rules::same_area(area, from))
    {
        words.push("no part of this plot".into());
    }
    let said: Vec<String> = (!words.is_empty())
        .then(|| words.join(", "))
        .into_iter()
        .chain(used.condition.clone())
        .collect();
    (!said.is_empty()).then(|| said.join("; "))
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
        "front" => "The same as the front".into(),
        other => other.replace('_', " "),
    }
}

/// An order's number, or its source's title.
fn order(sheet: &Sheet, source: &str) -> Option<String> {
    let s = sheet.header.sources.iter().find(|s| s.id == source)?;
    Some(s.order.clone().unwrap_or_else(|| s.title.clone()))
}

fn rule(sheet: &Sheet, units: &UnitChoice, used: &Used, area: Option<f64>) -> GoverningRule {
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
        applies_to: applies_to(sheet, used, area),
        clause: Some(used.clause.clone()),
        order: order(sheet, &used.source),
        amended_by: used.amended_by.as_deref().and_then(|s| order(sheet, s)),
        status: Some(used.status),
        by_answer: used.by_answer.clone(),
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
        by_answer: None,
        reason,
    }
}

/// The other values a sheet may hold for the plot or the building, named when it holds them.
const ALSO: [&str; 7] = [
    "far.purchasable.factor",
    "far.purchasable.share",
    "far.purchasable.min_road",
    "plot.min_area",
    "plot.max_area",
    "road.min_width",
    "high_rise.threshold",
];

/// The rules on where a building stands and how large it is: the setback of each kind of side
/// the plot has, coverage, floor area ratio, height, and what else the sheet holds for them.
fn building(sheet: &Sheet, session: &Session) -> Result<Vec<GoverningRule>, RuleError> {
    let (site, _) = model::rules::inputs(session.model())?;
    let units = session.unit_choice();
    let values = session.values(model::SITE);
    let area = values
        .iter()
        .find(|(k, _)| *k == "plot_area")
        .map(|(_, v)| *v);
    let mut out: Vec<GoverningRule> = Vec::new();
    let mut add = |key: &str, trace: &Trace, reason: Option<RuleError>| {
        if trace.used.is_empty() {
            let missing = none(key, reason);
            if !out.contains(&missing) {
                out.push(missing);
            }
        }
        // A value may stand under a shorter key, such as `setback.side` for both sides.
        for u in &trace.used {
            let r = rule(sheet, &units, u, area);
            if !out.contains(&r) {
                out.push(r);
            }
        }
    };
    let mut sides: Vec<_> = site.edges.iter().collect();
    sides.sort_by_key(|e| core_rules::setback_key(e));
    for e in sides {
        let r = core_rules::edge_setback(sheet, &site, e);
        add(core_rules::setback_key(e), &r.trace, r.reason);
    }
    let r = core_rules::resolve(sheet, &site, "coverage.max");
    add("coverage.max", &r.trace, r.reason);
    // The base ratio of a telescopic table is several rows, so its trace is the figure's.
    let base = core_rules::permissible(sheet, &site).base_floor_area;
    add("far.base", &base.trace, base.reason);
    let held = |key: &&str| sheet.values.iter().any(|v| v.key == *key);
    for key in ["far.max", "height.max"]
        .into_iter()
        .chain(ALSO.into_iter().filter(held))
    {
        let r = core_rules::resolve(sheet, &site, key);
        add(key, &r.trace, r.reason);
    }
    Ok(out)
}

/// Every minimum the sheet holds for a room of this type: area, width, height.
fn room(sheet: &Sheet, session: &Session, kind: Option<&str>) -> Vec<GoverningRule> {
    let minimum = kind
        .and_then(|k| session.bundle().catalogue().space_type(k))
        .and_then(|t| t.minimum.as_deref());
    let Some(id) = minimum else {
        return Vec::new();
    };
    let units = session.unit_choice();
    let prefix = format!("room.min.{id}.");
    let found: Vec<_> = table(sheet, &units)
        .into_iter()
        .filter(|r| r.key.starts_with(&prefix))
        .collect();
    if found.is_empty() {
        let reason = core_rules::room_minimum(sheet, id).reason;
        return vec![none(&format!("room.min.{id}"), reason)];
    }
    found
}

/// Every value of a sheet in the sheet's order, each row of a table as a rule of its own
/// (`rules.table`): what the rules screens show (B0.20 module D).
pub(crate) fn table(sheet: &Sheet, units: &UnitChoice) -> Vec<GoverningRule> {
    let mut out = Vec::new();
    for v in &sheet.values {
        if let Some(x) = &v.value {
            out.push(rule(sheet, units, &core_rules::used(v, None, x), None));
        }
        for (i, r) in v.rows.iter().flatten().enumerate() {
            let used = core_rules::used(v, Some(i), &r.value);
            out.push(rule(sheet, units, &used, None));
        }
    }
    out
}

/// The attached sheet's [`table`] in the project's units, with the project's answers.
///
/// # Errors
///
/// `core.rules.no_sheet` when no bye-law governs the project yet.
pub(crate) fn attached_table(session: &Session) -> Result<Vec<GoverningRule>, RuleError> {
    let sheet = model::rules::in_force(session.model()).ok_or_else(RuleError::no_sheet)?;
    Ok(table(&sheet, &session.unit_choice()))
}

/// One line of a sheet that another version changes, as shown.
#[derive(Debug, Clone, PartialEq, Serialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct LineChange {
    /// The part of the plot, the road or the building it is for; none when it always holds.
    pub applies_to: Option<String>,
    /// The value now, in the project's units; none when the line is new.
    pub before: Option<String>,
    /// The value in the other version; none when the line goes.
    pub after: Option<String>,
}

/// One value another version of the sheet changes (`rules.update_preview`), line by line, so a
/// change in one row of a table is seen (B0.20 R9).
#[derive(Debug, Clone, PartialEq, Serialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct SheetChange {
    /// The value's key.
    pub key: String,
    /// The lines whose figure differs.
    pub lines: Vec<LineChange>,
    /// What else differs, in words: `its unit`, `how it is worked out`, `its clause or order`,
    /// `its status`.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub also: Vec<&'static str>,
    /// True when the project confirmed or corrected it, which the update drops.
    pub loses_confirmation: bool,
}

/// What another version of the attached sheet would change.
///
/// # Errors
///
/// `core.rules.no_sheet` when no bye-law governs the project yet.
pub(crate) fn changes(session: &Session, new: &Sheet) -> Result<Vec<SheetChange>, RuleError> {
    let found = model::rules::update_preview(session.model(), new)?;
    // An answer is the project's and stays, so the two sheets are compared without them.
    let old = session.model().project.rules.as_ref();
    let old = old.and_then(|r| r.attached.as_ref()).map(|at| &at.sheet);
    let units = session.unit_choice();
    let now = old.map(|s| table(s, &units)).unwrap_or_default();
    let next = table(new, &units);
    let unit = |s: &Sheet, key: &str| {
        let v = s.values.iter().find(|v| v.key == key);
        quantity_of(v.map_or("", |v| v.unit.as_str()))
    };
    Ok(found
        .into_iter()
        .map(|c| {
            let of = |rules: &[GoverningRule]| -> Vec<GoverningRule> {
                rules.iter().filter(|r| r.key == c.key).cloned().collect()
            };
            let (now, mut next) = (of(&now), of(&next));
            let mut lines = Vec::new();
            let mut cited = false;
            // Rows that read the same are taken in their order, so none stands for another.
            for a in now {
                let at = next.iter().position(|r| r.applies_to == a.applies_to);
                let b = at.map(|i| next.remove(i));
                if let Some(b) = &b {
                    let by = |r: &GoverningRule| {
                        (r.clause.clone(), r.order.clone(), r.amended_by.clone())
                    };
                    cited |= by(&a) != by(b);
                    if (&a.value, &a.text) == (&b.value, &b.text) {
                        continue;
                    }
                }
                let (mut before, mut after) = (a.text.clone(), b.as_ref().map(|r| r.text.clone()));
                if after.as_ref() == Some(&before) {
                    // The figures differ by less than is shown: both in full, as the bye-law
                    // measures them.
                    let full = |r: &GoverningRule, s: &Sheet| match &r.value {
                        Some(core_rules::Amount::Number(x)) => {
                            let (n, unit) = bound(*x, unit(s, &r.key));
                            format!("{n} {unit}").trim().to_string()
                        }
                        _ => r.text.clone(),
                    };
                    before = old.map_or(before, |s| full(&a, s));
                    after = b.as_ref().map(|r| full(r, new));
                }
                lines.push(LineChange {
                    applies_to: a.applies_to,
                    before: Some(before),
                    after,
                });
            }
            lines.extend(next.into_iter().map(|r| LineChange {
                applies_to: r.applies_to,
                before: None,
                after: Some(r.text),
            }));
            let value = |s: &Sheet| s.values.iter().find(|v| v.key == c.key).cloned();
            let mut also = Vec::new();
            if let (Some(a), Some(b)) = (old.and_then(value), value(new)) {
                also.extend(
                    [
                        (a.unit != b.unit, "its unit"),
                        (a.method != b.method, "how it is worked out"),
                        (cited, "its clause or order"),
                        (a.status != b.status, "its status"),
                    ]
                    .into_iter()
                    .filter_map(|(differs, words)| differs.then_some(words)),
                );
            }
            SheetChange {
                key: c.key,
                lines,
                also,
                loses_confirmation: c.loses_confirmation,
            }
        })
        .collect())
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
    let sheet = model::rules::in_force(m).ok_or_else(RuleError::no_sheet)?;
    let sheet = sheet.as_ref();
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
