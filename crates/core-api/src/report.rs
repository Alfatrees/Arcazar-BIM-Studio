//! The report-data and drawing questions (B0.8 module C, `core.api`). `report_data` gives the
//! figures of the feasibility report in eight sections, each filled by one provider listed in
//! [`SECTIONS`]; a later package adds a section by adding a provider (D-148 item 3, D-154
//! item 1). Every figure carries its full-precision value and its text made by
//! `units::format` in the project's units, so the documents only copy. A section that
//! cannot be prepared carries `core.api.report_section` and the others are still given.
//! `drawing` gives the plot plan or the axonometric massing as line data (`core.drawings`).

use crate::governing::{applies_to, cited, quantity_of, words};
use model::{Body, ModelError, Role, Session, SketchShape};
use serde::{Deserialize, Serialize};
use units::{Context, Quantity, UnitChoice};

/// The report-data answer's format version.
pub const FORMAT: u32 = 1;

/// The module code of a section that could not be prepared.
pub const REPORT_SECTION: &str = "core.api.report_section";

/// `report_data`'s arguments: the option the report is for, which must be the open one.
#[derive(Debug, Clone, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct ReportArgs {
    /// The option's identity.
    pub option: String,
}

/// `drawing`'s arguments.
#[derive(Debug, Clone, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct DrawingArgs {
    /// `plan` or `axonometric`.
    pub view: DrawingView,
    /// The frame on paper, width and height, mm.
    pub frame_mm: [f64; 2],
    /// How the report's labels measure (B0.8 revision 2, D-159): each text's width in the
    /// report's font. Without it, every label is taken as `drawing::LABEL_ROOM_MM` wide.
    #[serde(default)]
    pub labels: Option<LabelMeasures>,
}

/// The widths of a drawing's label texts, measured in the report's font by the core's
/// `text_width`, so labels are placed clear of each other (R34).
#[derive(Debug, Clone, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct LabelMeasures {
    /// The height of a line of label text, mm.
    pub line_mm: f64,
    /// Each text's width, mm, by its name or figure key.
    pub widths: std::collections::BTreeMap<String, f64>,
}

/// Which drawing.
#[derive(Debug, Clone, Copy, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "snake_case")]
pub enum DrawingView {
    /// The plot plan with the envelope and the blocks.
    Plan,
    /// The massing from the south-west.
    Axonometric,
}

/// The rule sheet a figure came from.
#[derive(Debug, Clone, PartialEq, Serialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct SheetRef {
    /// The sheet's identifier.
    pub id: String,
    /// Its version.
    pub version: String,
}

/// One figure of the report.
#[derive(Debug, Clone, Serialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct ReportFigure {
    /// Its dotted identifier, such as `plot.area`.
    pub id: String,
    /// The value at full precision, SI units (m, m², a share as 0.4, rupees).
    pub value: f64,
    /// What it measures, which decides its text.
    pub quantity: Quantity,
    /// Its unit: `m`, `m2`, `ratio`, `fraction` (shown as a percentage) or `INR`.
    pub unit: String,
    /// The value as printed, in the project's units and digit grouping; the
    /// `core.units.not_a_number` message where it cannot be shown.
    pub text: String,
    /// True when any rule value it used is unverified.
    pub unverified: bool,
    /// True when any rule value it used rests on a person's answer (B0.27 R13).
    pub by_answer: bool,
    /// The rule values it used.
    pub trace: Vec<core_rules::Used>,
    /// The core's version that produced it.
    pub core_version: String,
    /// The rule sheet it came from, when any.
    pub sheet: Option<SheetRef>,
    /// The clauses it rests on and their sources in the sheet, `3.2.2.3 (S1, S4)` (B0.20).
    pub clause: Option<String>,
    /// For a rule value, the part of the plot, the road or the building it is for (B0.20).
    pub applies_to: Option<String>,
}

/// A piece of text in a section, such as a name or a check's outcome in words.
#[derive(Debug, Clone, Serialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct ReportItem {
    /// Its dotted identifier.
    pub id: String,
    /// The text.
    pub text: String,
    /// True when it rests on an unverified rule value.
    pub unverified: bool,
    /// True when it rests on a person's answer, as a figure's.
    pub by_answer: bool,
    /// The clauses it rests on and their sources, as a figure's.
    pub clause: Option<String>,
    /// What a rule value is for, as a figure's.
    pub applies_to: Option<String>,
}

/// Why a section could not be prepared.
#[derive(Debug, Clone, Serialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct SectionError {
    /// `core.api.report_section`.
    pub code: String,
    /// "Section {n} could not be prepared: {reason}."
    pub message: String,
}

/// One section: its figures and items, or its error.
#[derive(Debug, Clone, Serialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct ReportSection {
    /// 1 to 7.
    pub number: u32,
    /// Its heading.
    pub name: String,
    /// The figures; empty when `error` is set.
    pub figures: Vec<ReportFigure>,
    /// The items; empty when `error` is set.
    pub items: Vec<ReportItem>,
    /// Why it could not be prepared.
    pub error: Option<SectionError>,
}

/// The report-data answer.
#[derive(Debug, Clone, Serialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct ReportData {
    /// [`FORMAT`].
    pub format: u32,
    /// The option.
    pub option: String,
    /// The option's history sequence the figures are of.
    pub sequence: u64,
    /// The model's state hash.
    pub state_hash: String,
    /// The side each edge of the plot belongs to, as on the plan (B0.27 R1): `A`, or
    /// `A, part 1` where a side has several edges. Empty without a plot.
    pub plot_sides: Vec<String>,
    /// What each edge is, for the plot plan: `A, front, road 9.00 m` (B0.26 F19). A plot
    /// without a front has only its letters.
    pub plot_names: Vec<String>,
    /// Sections 1 to 7.
    pub sections: Vec<ReportSection>,
}

/// What a provider fills; a reason in plain words when it cannot.
#[derive(Default)]
struct Filled {
    figures: Vec<ReportFigure>,
    items: Vec<ReportItem>,
}

type Provider = fn(&Reader<'_>) -> Result<Filled, String>;

/// The sections, in order: number, heading and provider. One registry (D-148 item 3).
const SECTIONS: [(u32, &str, Provider); 8] = [
    (1, "Project", project),
    (2, "Plot", plot),
    (3, "Rule values applied", rules_applied),
    (4, "Permissible", permissible),
    (5, "Achieved and checked", achieved),
    (6, "Elements", blocks),
    (7, "Rooms", rooms),
    (8, "Programme", programme),
];

/// What the providers read: the session, its units and the rule results once.
struct Reader<'a> {
    session: &'a Session,
    units: UnitChoice,
    results: Result<model::rules::RuleResults, core_rules::RuleError>,
}

impl Reader<'_> {
    fn figure(&self, id: impl Into<String>, value: f64, q: Quantity) -> ReportFigure {
        let text =
            units::format(value, q, &self.units, Context::Drawing).unwrap_or_else(|e| e.message);
        ReportFigure {
            id: id.into(),
            value,
            quantity: q,
            unit: unit_of(q).into(),
            text,
            unverified: false,
            by_answer: false,
            trace: Vec::new(),
            core_version: env!("CARGO_PKG_VERSION").to_string(),
            sheet: None,
            clause: None,
            applies_to: None,
        }
    }

    /// A figure that comes from the rules, with its trace and sheet.
    fn ruled(&self, id: &str, value: f64, q: Quantity, trace: &core_rules::Trace) -> ReportFigure {
        let mut f = self.figure(id, value, q);
        f.unverified = trace.unverified;
        f.by_answer = trace.answered();
        f.trace.clone_from(&trace.used);
        f.clause = cited(trace);
        f.applies_to = self.applies_to(id, trace);
        if let Ok(r) = &self.results {
            f.sheet = Some(SheetRef {
                id: r.sheet.clone(),
                version: r.version.clone(),
            });
        }
        f
    }

    /// An item that comes from the rules, with its clause.
    fn ruled_item(&self, id: &str, text: String, trace: &core_rules::Trace) -> ReportItem {
        ReportItem {
            unverified: trace.unverified,
            by_answer: trace.answered(),
            clause: cited(trace),
            applies_to: self.applies_to(id, trace),
            ..item(id, text)
        }
    }

    /// What a rule value itself is for; a figure worked out from values has no such words.
    fn applies_to(&self, id: &str, trace: &core_rules::Trace) -> Option<String> {
        if !id.starts_with("rules.") {
            return None;
        }
        let [used] = trace.used.as_slice() else {
            return None;
        };
        let sheet = model::rules::in_force(self.session.model())?;
        applies_to(&sheet, used, self.site("plot_area"))
    }

    fn rules(&self) -> Result<&model::rules::RuleResults, String> {
        self.results.as_ref().map_err(|e| e.message.clone())
    }

    fn site(&self, key: &str) -> Option<f64> {
        self.session
            .values(model::SITE)
            .into_iter()
            .find(|(k, _)| k == key)
            .map(|(_, v)| v)
    }

    /// The plot's area; a plot of no area is refused here, so no share is divided by zero.
    fn plot_area(&self) -> Result<f64, String> {
        let a = self
            .site("plot_area")
            .ok_or_else(|| "there is no plot".to_string())?;
        if a > geom2d::tolerance::AREA {
            Ok(a)
        } else {
            Err("the plot has no area".into())
        }
    }
}

/// The unit a quantity's value is in.
fn unit_of(q: Quantity) -> &'static str {
    match q {
        Quantity::Length => "m",
        Quantity::Area | Quantity::PlotArea => "m2",
        Quantity::Ratio => "ratio",
        Quantity::Percent => "fraction",
        Quantity::Rupees => "INR",
        Quantity::RupeesPerArea => "INR/m2",
    }
}

fn item(id: impl Into<String>, text: impl Into<String>) -> ReportItem {
    ReportItem {
        id: id.into(),
        text: text.into(),
        unverified: false,
        by_answer: false,
        clause: None,
        applies_to: None,
    }
}

fn project(r: &Reader<'_>) -> Result<Filled, String> {
    let m = r.session.model();
    let mut items = vec![item("project.name", m.project.name.clone())];
    if let Some(at) = m.project.rules.as_ref().and_then(|x| x.attached.as_ref()) {
        let h = &at.sheet.header;
        items.push(item(
            "rules.sheet",
            format!("{} version {}", h.id, h.version),
        ));
        items.push(item("rules.instrument", h.instrument.clone()));
        let authority = at.authority.clone().unwrap_or_else(|| h.authority.clone());
        items.push(item("rules.authority", authority));
        // First of all, whether the use is permitted here (B0.22 R3). Its clause stands with
        // the others in section 3: none is on a page with a drawing (B0.20 V8).
        if let Ok(res) = &r.results {
            let mut said = item("permission", res.permission.clone());
            said.unverified = res.check.permission.trace.unverified;
            said.by_answer = res.check.permission.trace.answered();
            items.push(said);
        }
    }
    Ok(Filled {
        figures: Vec::new(),
        items,
    })
}

fn plot(r: &Reader<'_>) -> Result<Filled, String> {
    let m = r.session.model();
    let plot = m.site.plot.as_ref().ok_or("there is no plot")?;
    let mut figures = vec![
        r.figure("plot.area", r.plot_area()?, Quantity::PlotArea),
        r.figure(
            "plot.perimeter",
            r.site("plot_perimeter")
                .ok_or("the plot has no perimeter")?,
            Quantity::Length,
        ),
    ];
    let n = plot.outline.len();
    for (i, v) in plot.outline.iter().enumerate() {
        let w = plot.outline[(i + 1) % n];
        let edge = geom2d::Edge {
            start: geom2d::Point2 { x: v[0], y: v[1] },
            end: geom2d::Point2 { x: w[0], y: w[1] },
            bulge: v[2],
        };
        let id = format!("plot.edge.{}.length", i + 1);
        figures.push(r.figure(id, edge.length(), Quantity::Length));
    }
    Ok(Filled {
        figures,
        items: Vec::new(),
    })
}

/// The envelope, or why there is none, in the core's words.
fn envelope(res: &model::rules::RuleResults) -> Result<&core_rules::Envelope, String> {
    res.envelope.as_ref().ok_or_else(|| {
        res.check.envelope_reason.as_ref().map_or_else(
            || "the setbacks could not be worked out".to_string(),
            |e| e.message.clone(),
        )
    })
}

fn rules_applied(r: &Reader<'_>) -> Result<Filled, String> {
    let res = r.rules()?;
    // With no rule for one of the setbacks there is no envelope: the sides that have one are
    // still given, and the others are named as gaps (B0.22 R8). Any other fault stops here.
    let gap = no_rule(res.check.envelope_reason.as_ref());
    if !gap {
        envelope(res)?;
    }
    // Each side by its own value, so only a side whose value is unverified is marked (review
    // of module C, finding 2); the envelope keeps the trace of all of them.
    let sheet = model::rules::in_force(r.session.model()).ok_or("no rule sheet is attached")?;
    let sheet = sheet.as_ref();
    let mut figures = Vec::new();
    let mut items = Vec::new();
    let permission = &res.check.permission.trace;
    if !permission.used.is_empty() {
        items.push(r.ruled_item("permission.clause", "Said in section 1".into(), permission));
    }
    // One side has one setback, the deepest its edges ask for (B0.27 R7): the one drawn.
    let edges = &res.site.edges;
    let sides = core_rules::sides::runs(&res.site);
    let asked = |i: usize| core_rules::edge_setback(sheet, &res.site, &edges[i]);
    let depth = |i: usize| match asked(i).value {
        Some(core_rules::Amount::Number(d)) => d,
        _ => 0.0,
    };
    for i in 0..edges.len() {
        let side = sides.iter().find(|s| s.edges(edges.len()).any(|e| e == i));
        let deepest = side
            .into_iter()
            .flat_map(|s| s.edges(edges.len()))
            .fold(i, |a, b| if depth(b) > depth(a) { b } else { a });
        let own = asked(deepest);
        let id = format!("rules.setback.{}", i + 1);
        match (&own.value, &own.reason) {
            (Some(core_rules::Amount::Number(d)), _) => {
                figures.push(r.ruled(&id, *d, Quantity::Length, &own.trace));
            }
            (_, Some(e)) if !no_rule(Some(e)) => return Err(e.message.clone()),
            _ => items.push(item(id, NO_RULE)),
        }
    }
    // Every other value used, once, in the order first used.
    let units: std::collections::BTreeMap<&str, &str> = r
        .session
        .model()
        .project
        .rules
        .as_ref()
        .and_then(|x| x.attached.as_ref())
        .map(|at| {
            at.sheet
                .values
                .iter()
                .map(|v| (v.key.as_str(), v.unit.as_str()))
                .collect()
        })
        .unwrap_or_default();
    let p = &res.permissible;
    let traces = [
        &p.base_floor_area.trace,
        &p.max_floor_area.trace,
        &p.coverage_area.trace,
        &p.height.trace,
        &res.check.far.trace,
    ];
    // A value worked band by band uses several rows of one key; each row is its own figure,
    // `rules.value.<key>.band.<row + 1>`, so every figure keeps one identity (review of D1).
    let mut rows = std::collections::BTreeMap::<&str, std::collections::BTreeSet<usize>>::new();
    for used in traces.iter().flat_map(|t| &t.used) {
        if let Some(row) = used.row {
            rows.entry(used.key.as_str()).or_default().insert(row);
        }
    }
    let mut seen = std::collections::BTreeSet::new();
    for used in traces.iter().flat_map(|t| &t.used) {
        if used.key.starts_with("setback.") || !seen.insert((used.key.clone(), used.row)) {
            continue;
        }
        let unverified = used.is_unverified();
        let trace = core_rules::Trace {
            used: vec![used.clone()],
            unverified,
            notes: Vec::new(),
        };
        let banded = rows.get(used.key.as_str()).is_some_and(|r| r.len() > 1);
        let id = match used.row {
            Some(row) if banded => format!("rules.value.{}.band.{}", used.key, row + 1),
            _ => format!("rules.value.{}", used.key),
        };
        match &used.value {
            core_rules::Amount::Number(x) => {
                let q = quantity_of(units.get(used.key.as_str()).copied().unwrap_or(""));
                figures.push(r.ruled(&id, *x, q, &trace));
            }
            core_rules::Amount::Word(w) => items.push(r.ruled_item(&id, words(w), &trace)),
        }
    }
    // A verified value carries no mark, so the report counts those that only Claude reviewed:
    // nobody may take that for a person's check. One a person confirmed or corrected is theirs,
    // and is not counted (B0.26).
    let used: std::collections::BTreeSet<&str> = figures
        .iter()
        .flat_map(|f| &f.trace)
        .chain(traces.iter().flat_map(|t| &t.used))
        .chain(&permission.used)
        .map(|u| u.key.as_str())
        .collect();
    let read = |v: &&core_rules::Value| {
        v.is_second_reading() && v.answers.is_empty() && used.contains(v.key.as_str())
    };
    let reviewed: Vec<_> = sheet.values.iter().filter(read).collect();
    if let Some(on) = reviewed
        .iter()
        .filter_map(|v| v.confirmed_on.as_deref())
        .max()
    {
        items.push(item(
            "rules.source.second_reading",
            format!(
                "{} of the {} values used, second review of {}",
                reviewed.len(),
                used.len(),
                day(on)
            ),
        ));
    }
    // The source of each answer a figure rests on, with who gave it and when (B0.27 R13).
    let answers: std::collections::BTreeMap<&str, &core_rules::ByAnswer> = figures
        .iter()
        .flat_map(|f| &f.trace)
        .chain(traces.iter().flat_map(|t| &t.used))
        .chain(&permission.used)
        .filter_map(|u| u.by_answer.as_ref())
        .map(|a| (a.question.as_str(), a))
        .collect();
    for (question, a) in answers {
        items.push(item(
            format!("rules.answer.{question}"),
            format!("{}; {}, {}", a.source, a.by, day(&a.on)),
        ));
    }
    // The sources the values rest on, each with its title and address, for links in the
    // documents (B0.20: no longer every source of the sheet).
    let cited: std::collections::BTreeSet<&str> = figures
        .iter()
        .flat_map(|f| &f.trace)
        .chain(traces.iter().flat_map(|t| &t.used))
        .flat_map(|u| std::iter::once(&u.source).chain(&u.amended_by))
        .map(String::as_str)
        .collect();
    let sources = sheet.header.sources.iter();
    for src in sources.filter(|s| cited.contains(s.id.as_str())) {
        items.push(item(
            format!("rules.source.{}.title", src.id),
            match &src.order {
                Some(o) => format!("{}, {o}", src.title),
                None => src.title.clone(),
            },
        ));
        items.push(item(
            format!("rules.source.{}.url", src.id),
            src.url.clone(),
        ));
    }
    Ok(Filled { figures, items })
}

/// A date of a rule sheet in words: `2026-12-25` as `25 Dec 2026`; anything else as written.
fn day(iso: &str) -> String {
    const MONTHS: [&str; 12] = [
        "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
    ];
    let mut parts = iso.splitn(3, '-').map(str::parse::<usize>);
    match (parts.next(), parts.next(), parts.next()) {
        (Some(Ok(y)), Some(Ok(m @ 1..=12)), Some(Ok(d))) => {
            format!("{d} {} {y}", MONTHS[m - 1])
        }
        _ => iso.to_string(),
    }
}

fn number(f: &core_rules::Figure, what: &str) -> Result<Option<f64>, String> {
    match (&f.value, &f.reason) {
        (Some(core_rules::Amount::Number(x)), _) => Ok(Some(*x)),
        (Some(core_rules::Amount::Word(_)), _) => Ok(None),
        (None, Some(e)) => Err(format!("{what}: {}", e.message)),
        (None, None) => Err(format!("{what} could not be worked out")),
    }
}

/// What the report says of a height or a coverage the bye-law does not limit by a rule. A
/// missing fact is another matter: the person can enter it, so the section stops and names it.
const NO_RULE: &str = "No rule in this bye-law for this site";

/// What the report says of the buildable envelope when a setback has no rule.
const NO_ENVELOPE: &str = "Not worked out: a setback has no rule in this bye-law";

fn no_rule(reason: Option<&core_rules::RuleError>) -> bool {
    reason.is_some_and(|e| e.code == "core.rules.no_rule")
}

fn permissible(r: &Reader<'_>) -> Result<Filled, String> {
    let res = r.rules()?;
    let plot_area = r.plot_area()?;
    let p = &res.permissible;
    let mut out = Filled::default();
    if no_rule(res.check.envelope_reason.as_ref()) {
        // Never an envelope from some of the setbacks.
        out.items.push(item("envelope.area", NO_ENVELOPE));
    } else {
        let env = envelope(res)?;
        out.figures
            .push(r.ruled("envelope.area", env.area, Quantity::Area, &env.trace));
    }
    let base = if no_rule(p.base_floor_area.reason.as_ref()) {
        out.items.push(item("limit.built_up", NO_RULE));
        None
    } else {
        let base = number(&p.base_floor_area, "the permissible built-up area")?
            .ok_or("the permissible built-up area is not a number")?;
        out.figures.push(r.ruled(
            "limit.built_up",
            base,
            Quantity::Area,
            &p.base_floor_area.trace,
        ));
        Some(base)
    };
    // The most with purchase is optional: a sheet without it gives no such figure.
    if let Ok(Some(max)) = number(&p.max_floor_area, "the most built-up area with purchase")
        && base.is_none_or(|b| (max - b).abs() > geom2d::tolerance::AREA)
    {
        out.figures.push(r.ruled(
            "limit.built_up_max",
            max,
            Quantity::Area,
            &p.max_floor_area.trace,
        ));
    }
    let cov = &res.check.coverage;
    if let Some(limit) = cov.limit {
        out.figures
            .push(r.ruled("limit.coverage", limit, Quantity::Area, &cov.trace));
        out.figures.push(r.ruled(
            "limit.coverage_percent",
            limit / plot_area,
            Quantity::Percent,
            &cov.trace,
        ));
    } else if no_rule(cov.reason.as_ref()) {
        out.items.push(item("limit.coverage", NO_RULE));
    } else {
        return Err(cov.reason.as_ref().map_or_else(
            || "the coverage limit could not be worked out".to_string(),
            |e| format!("the coverage limit: {}", e.message),
        ));
    }
    if no_rule(p.height.reason.as_ref()) {
        out.items.push(item("limit.height", NO_RULE));
        return Ok(out);
    }
    match number(&p.height, "the height limit")? {
        Some(h) => out
            .figures
            .push(r.ruled("limit.height", h, Quantity::Length, &p.height.trace)),
        None => {
            out.items
                .push(r.ruled_item("limit.height", "No height limit".into(), &p.height.trace))
        }
    }
    Ok(out)
}

/// A check's outcome in plain words.
fn outcome(o: core_rules::Outcome, reason: Option<&core_rules::RuleError>) -> String {
    use core_rules::Outcome as O;
    match o {
        O::Pass => "Within the limit".into(),
        O::PassWithConditions => "Allowed, with conditions".into(),
        O::Fail => "Over the limit".into(),
        _ if no_rule(reason) => "Not checked: no rule in this bye-law for this site".into(),
        _ => format!(
            "Not checked: {}",
            reason.map_or("an input is missing".into(), |e| in_words(&e.message))
        ),
    }
}

fn achieved(r: &Reader<'_>) -> Result<Filled, String> {
    use core_rules::Outcome as O;
    let plot_area = r.plot_area()?;
    let built = r.site("built_up_area").unwrap_or(0.0);
    let coverage = r.site("ground_coverage").unwrap_or(0.0);
    let mut out = Filled::default();
    out.figures.extend([
        r.figure("achieved.footprint", coverage * plot_area, Quantity::Area),
        r.figure("achieved.coverage_percent", coverage, Quantity::Percent),
        r.figure("achieved.built_up", built, Quantity::Area),
        r.figure(
            "achieved.far",
            r.site("far_achieved").unwrap_or(built / plot_area),
            Quantity::Ratio,
        ),
    ]);
    if let Some(h) = r.site("greatest_height") {
        out.figures
            .push(r.figure("achieved.height", h, Quantity::Length));
    }
    // The checks, where a sheet is attached; advisory, never a block (D-100).
    if let Ok(res) = &r.results {
        let c = &res.check;
        for (id, o, reason, t) in [
            (
                "check.coverage",
                c.coverage.outcome,
                c.coverage.reason.as_ref(),
                &c.coverage.trace,
            ),
            (
                "check.far",
                c.far.outcome,
                c.far.reason.as_ref(),
                &c.far.trace,
            ),
            (
                "check.height",
                c.height.outcome,
                c.height.reason.as_ref(),
                &c.height.trace,
            ),
        ] {
            let mut text = outcome(o, reason);
            if id == "check.height" {
                for s in &res.storeys {
                    text += &format!("; an element has {}", s.said);
                }
            }
            out.items.push(r.ruled_item(id, text, t));
        }
        out.items
            .push(item("check.none", res.not_checked.join(", ")));
        // Each element in the order of section 6.
        for (id, _) in &elements(r.session.model()) {
            let at = res.blocks.iter().position(|x| x == id);
            if let Some(b) = c.blocks.iter().find(|b| Some(b.index) == at) {
                let text = if b.outcome == core_rules::Outcome::Fail {
                    let outside = r.figure("", b.area_outside, Quantity::Area).text;
                    format!("Outside the envelope by {outside}")
                } else {
                    outcome(b.outcome, None)
                };
                // The envelope is worked out from the setbacks, so it carries their mark (R5).
                let id = format!("check.block.{id}");
                out.items.push(match &res.envelope {
                    Some(e) => r.ruled_item(&id, text, &e.trace),
                    None => item(id, text),
                });
            }
        }
        if c.far.purchasable > 0.0 {
            out.figures.push(r.ruled(
                "purchasable.area",
                c.far.purchasable,
                Quantity::Area,
                &c.far.trace,
            ));
            if let Some(charge) = c.far.charge {
                out.figures.push(r.ruled(
                    "purchasable.charge",
                    charge,
                    Quantity::Rupees,
                    &c.far.trace,
                ));
            } else if let (O::PassWithConditions, Some(e)) = (c.far.outcome, &c.far.reason) {
                out.items
                    .push(r.ruled_item("purchasable.charge", e.message.clone(), &c.far.trace));
            }
        }
    }
    Ok(out)
}

/// The names as the report prints them: names shared by several entries are numbered in the
/// order given ("Box 1", "Box 2"), an only name stays as it is (D-161 item 3). A number that
/// would make another entry's own name is passed over.
fn numbered(names: &[String]) -> Vec<String> {
    let mut count = std::collections::BTreeMap::<&str, u32>::new();
    for n in names {
        *count.entry(n).or_default() += 1;
    }
    let mut next = std::collections::BTreeMap::<&str, u32>::new();
    names
        .iter()
        .map(|n| {
            if count[n.as_str()] == 1 {
                return n.clone();
            }
            let k = next.entry(n).or_default();
            loop {
                *k += 1;
                let shown = format!("{n} {k}");
                if !count.contains_key(shown.as_str()) {
                    return shown;
                }
            }
        })
        .collect()
}

/// A name's place in a list: its words and its numbers in turn, so "Box 2" comes before
/// "Box 10". A number is compared by its length without leading zeros, then by its digits.
fn by_number(name: &str) -> Vec<(String, usize, String)> {
    let mut parts = Vec::new();
    let mut rest = name;
    while !rest.is_empty() {
        let digits = rest
            .find(|c: char| c.is_ascii_digit())
            .unwrap_or(rest.len());
        let (word, after) = rest.split_at(digits);
        let end = after
            .find(|c: char| !c.is_ascii_digit())
            .unwrap_or(after.len());
        let (number, next) = after.split_at(end);
        let number = number.trim_start_matches('0');
        parts.push((word.to_string(), number.len(), number.to_string()));
        rest = next;
    }
    parts
}

/// A name as printed: "Unnamed" for one with nothing in it.
pub(crate) fn said(name: &str) -> String {
    let name = name.trim();
    if name.is_empty() { "Unnamed" } else { name }.into()
}

/// The counted elements in the order the report lists them, by name and then by identity, each
/// with its name as printed.
fn elements(m: &model::Model) -> Vec<(model::ObjectId, String)> {
    let mut found: Vec<(String, model::ObjectId)> = model::rules::counted(m)
        .0
        .into_iter()
        .map(|id| {
            let name = match m.objects.get(&id).map(|o| &o.body) {
                Some(Body::Block { name, .. }) => said(name),
                Some(Body::Sketch { label, .. }) => said(label),
                _ => said(""),
            };
            (name, id)
        })
        .collect();
    found.sort_by_cached_key(|(name, id)| (by_number(name), name.clone(), id.clone()));
    let (names, ids): (Vec<String>, Vec<model::ObjectId>) = found.into_iter().unzip();
    ids.into_iter().zip(numbered(&names)).collect()
}

/// Every room drawn: its name, the element and level it stands on, and its area. Rooms of one
/// element stand together, lowest level first, then by name.
fn rooms(r: &Reader<'_>) -> Result<Filled, String> {
    let m = r.session.model();
    let shown = elements(m);
    let mut found = Vec::new();
    for (id, o) in &m.objects {
        let Body::Space {
            outline: Some(_), ..
        } = &o.body
        else {
            continue;
        };
        let info = m.space_info(id).map_err(|e| e.message)?;
        let level = info.level.as_ref().and_then(|l| m.objects.get(l));
        let on = match level.map(|l| (&l.body, &l.parent)) {
            Some((Body::Level { name, .. }, model::Parent::Object(b))) => {
                let at = shown.iter().position(|(x, _)| x == b);
                let element = at.map_or("", |k| shown[k].1.as_str());
                (
                    at,
                    if element.is_empty() {
                        name.clone()
                    } else {
                        format!("{element}, {name}")
                    },
                )
            }
            Some((Body::Level { name, .. }, model::Parent::Site)) => (None, name.clone()),
            _ => (None, "No level".into()),
        };
        found.push((on, info, id));
    }
    found.sort_by(|a, b| {
        a.0.0
            .cmp(&b.0.0)
            .then(a.1.elevation.total_cmp(&b.1.elevation))
            .then_with(|| by_number(&a.1.name).cmp(&by_number(&b.1.name)))
            .then_with(|| a.1.name.cmp(&b.1.name))
            .then_with(|| a.2.cmp(b.2))
    });
    let names: Vec<String> = found.iter().map(|(_, i, _)| said(&i.name)).collect();
    let mut out = Filled::default();
    for (((_, level), info, id), name) in found.into_iter().zip(numbered(&names)) {
        let key = id.as_str();
        out.items.push(item(format!("room.{key}.name"), name));
        out.items.push(item(format!("room.{key}.level"), level));
        out.figures
            .push(r.figure(format!("room.{key}.area"), info.area, Quantity::Area));
    }
    Ok(out)
}

/// The programme (B0.15 R17): its rows in their own order, then the total of each department
/// and those of the whole. Nothing for a project without one.
fn programme(r: &Reader<'_>) -> Result<Filled, String> {
    let m = r.session.model();
    let mut out = Filled::default();
    let Some(p) = &m.project.programme else {
        return Ok(out);
    };
    let totals = model::planning::totals(m.catalogue(), p).map_err(|e| e.message)?;
    let compared = model::planning::comparison(p, m, &model::planning::ComparisonArgs::default())
        .map_err(|e| e.message)?;
    for (i, row) in totals.rows.iter().enumerate() {
        let mut say = |column: &str, text: &str| {
            out.items
                .push(item(format!("programme.{i}.{column}"), text));
        };
        say("name", &said(row.name.as_ref().unwrap_or(&row.label)));
        say("type", &row.label);
        if let Some(unit) = &row.unit {
            say("department", unit);
        }
        if let Some(level) = &row.level {
            say("storey", level);
        }
        say("count", &row.count.to_string());
        out.figures
            .push(r.figure(format!("programme.{i}.area"), row.area, Quantity::Area));
    }
    let departments = compared.departments.iter().enumerate();
    let mut sums: Vec<(String, String, f64)> = departments
        .filter_map(|(i, d)| {
            let name = d.name.as_ref()?;
            Some((
                format!("department_{i}"),
                format!("Total of {name}"),
                d.area.target,
            ))
        })
        .collect();
    sums.push(("net".into(), "Net".into(), totals.carpet));
    for (key, name, area) in [
        ("gross_only", "In gross only", totals.gross_only),
        ("circulation", "Circulation", totals.circulation),
        ("gross", "Gross", totals.gross),
        ("outdoor", "Outdoor", totals.outdoor),
        ("excluded", "Excluded", totals.excluded),
    ] {
        if area > 0.0 || key == "gross" {
            sums.push((key.into(), name.into(), area));
        }
    }
    for (key, name, area) in sums {
        out.items.push(item(format!("programme.{key}.name"), name));
        out.figures
            .push(r.figure(format!("programme.{key}.area"), area, Quantity::Area));
    }
    Ok(out)
}

fn blocks(r: &Reader<'_>) -> Result<Filled, String> {
    let m = r.session.model();
    let mut out = Filled::default();
    for (id, name) in &elements(m) {
        let key = id.as_str();
        let values: std::collections::BTreeMap<String, f64> =
            r.session.values(key).into_iter().collect();
        let floors = match m.objects.get(id).map(|o| &o.body) {
            Some(Body::Block { floors, .. }) => *floors,
            Some(Body::Sketch {
                shape:
                    SketchShape::Box {
                        floors: Some(f), ..
                    }
                    | SketchShape::Free {
                        floors: Some(f), ..
                    },
                ..
            }) => *f,
            _ => continue,
        };
        out.items
            .push(item(format!("block.{key}.name"), name.clone()));
        out.items
            .push(item(format!("block.{key}.floors"), floors.to_string()));
        for (field, value_key, q) in [
            ("footprint", "footprint_area", Quantity::Area),
            ("height", "height", Quantity::Length),
            ("built_up", "built_up_area", Quantity::Area),
        ] {
            if let Some(v) = values.get(value_key) {
                out.figures
                    .push(r.figure(format!("block.{key}.{field}"), *v, q));
            }
        }
    }
    Ok(out)
}

/// The `report_data` answer for the open option.
///
/// # Errors
///
/// `core.api.bad_request` when `option` is not the open option. A section that cannot be
/// prepared is not an error of the question: it carries its own.
pub(crate) fn report_data(session: &Session, args: &ReportArgs) -> Result<ReportData, ModelError> {
    let option = session.option().to_string();
    if args.option != option {
        return Err(ModelError::new(
            model::ErrorCode::InvalidArgument,
            format!(
                "report_data: option {} is not the open option {option}",
                args.option
            ),
        )
        .with_module_code(crate::BAD_REQUEST));
    }
    let reader = Reader {
        session,
        units: session.unit_choice(),
        results: model::rules::results(session.model()),
    };
    let sections = SECTIONS
        .iter()
        .map(|(number, name, provider)| match provider(&reader) {
            Ok(f) => ReportSection {
                number: *number,
                name: (*name).into(),
                figures: f.figures,
                items: f.items,
                error: None,
            },
            Err(reason) => ReportSection {
                number: *number,
                name: (*name).into(),
                figures: Vec::new(),
                items: Vec::new(),
                error: Some(SectionError {
                    code: REPORT_SECTION.into(),
                    message: format!(
                        "Section {number} could not be prepared: {}.",
                        in_words(&reason)
                    ),
                }),
            },
        })
        .collect();
    Ok(ReportData {
        format: FORMAT,
        option,
        sequence: session.sequence(),
        state_hash: session.state_hash(),
        plot_sides: plot_sides(session.model()),
        plot_names: plot_names(session),
        sections,
    })
}

/// The name of each edge's side, in the order of the edges.
fn plot_sides(m: &model::Model) -> Vec<String> {
    let mut named: Vec<(usize, String)> = Vec::new();
    for side in model::sides::sides(m).sides {
        let parts = side.edges.len();
        for (i, edge) in side.edges.into_iter().enumerate() {
            named.push(if parts == 1 {
                (edge, side.letter.clone())
            } else {
                (edge, format!("{}, part {}", side.letter, i + 1))
            });
        }
    }
    named.sort_unstable();
    named.into_iter().map(|(_, name)| name).collect()
}

/// Each edge's letter with what it is and the road it faces, in the order of the edges.
fn plot_names(session: &Session) -> Vec<String> {
    let (m, units) = (session.model(), session.unit_choice());
    let edges = m.site.plot.as_ref().map_or(&[][..], |p| &p.edges);
    let known = edges.iter().any(|e| e.role == Role::Front);
    plot_sides(m)
        .into_iter()
        .zip(edges)
        .map(|(mut name, e)| {
            if known {
                name.push_str(match e.role {
                    Role::Front => ", front",
                    Role::Rear => ", rear",
                    Role::Side => ", side",
                });
            }
            if let Some(road) = e.road_width {
                name.push_str(", road ");
                name.push_str(&model::show(
                    road,
                    Quantity::Length,
                    Context::Drawing,
                    &units,
                ));
            }
            name
        })
        .collect()
}

/// A reason as a person reads it: the names of the rules in place of the sheet's keys.
fn in_words(reason: &str) -> String {
    [
        ("setback.front", "the front setback"),
        ("setback.rear", "the rear setback"),
        ("setback.side_1", "the side setback, first side,"),
        ("setback.side_2", "the side setback, second side,"),
        ("setback.side", "the side setback"),
        ("far.base", "the floor area ratio"),
        ("far.max", "the maximum floor area ratio"),
        ("coverage.max", "the ground coverage"),
        ("height.max", "the height"),
    ]
    .iter()
    .fold(reason.to_string(), |said, (key, words)| {
        said.replace(key, words)
    })
}

/// The largest frame a drawing is asked for, mm: an A0 sheet's long side is 1,189 mm.
const MAX_FRAME_MM: f64 = 2000.0;

/// The `drawing` answer: the plot, the envelope when a sheet gives one, and the counted
/// objects, as line data in `frame_mm`.
///
/// # Errors
///
/// The `core.drawings` codes as module codes.
pub(crate) fn drawing(
    session: &Session,
    args: &DrawingArgs,
) -> Result<drawing::Drawing, ModelError> {
    if args
        .frame_mm
        .iter()
        .any(|v| !v.is_finite() || *v <= 0.0 || *v > MAX_FRAME_MM)
    {
        return Err(ModelError::new(
            model::ErrorCode::InvalidArgument,
            "drawing: the frame's width and height must be sizes greater than 0 mm and at most 2,000 mm",
        )
        .with_module_code(crate::BAD_REQUEST));
    }
    let m = session.model();
    let plot = m
        .site
        .plot
        .as_ref()
        .map(|p| p.outline.clone())
        .unwrap_or_default();
    let envelope = model::rules::results(m)
        .ok()
        .and_then(|r| r.envelope)
        .map(|e| e.outlines)
        .unwrap_or_default();
    let (ids, counted) = model::rules::counted(m);
    let blocks = ids
        .iter()
        .zip(counted)
        .map(|(id, b)| {
            let base = match m.objects.get(id).map(|o| &o.body) {
                Some(Body::Block { base_level, .. }) => *base_level,
                _ => 0.0,
            };
            drawing::BlockShape {
                id: id.as_str().to_string(),
                footprint: b.footprint,
                base,
                height: b.height,
            }
        })
        .collect();
    let scene = drawing::Scene {
        plot,
        envelope,
        blocks,
    };
    let units = session.unit_choice();
    let mut options = drawing::Options::default();
    if let Some(l) = &args.labels {
        if l.line_mm.is_finite() && l.line_mm > 0.0 {
            options.line_mm = l.line_mm;
        }
        options.widths.clone_from(&l.widths);
    }
    if let Some(loc) = &m.site.location {
        options.north_angle = loc.north_angle;
    }
    if units.length == units::LengthUnit::FtIn {
        // Round lengths in feet: 5, 10, 20, 25, 50, 100, 200, 500 and 1000 ft.
        options.bar_lengths_m = [5.0, 10.0, 20.0, 25.0, 50.0, 100.0, 200.0, 500.0, 1000.0]
            .iter()
            .map(|ft| ft * 0.3048)
            .collect();
    }
    let made = match args.view {
        DrawingView::Plan => drawing::plan_with(&scene, args.frame_mm, &options),
        DrawingView::Axonometric => drawing::axonometric_with(&scene, args.frame_mm, &options),
    };
    let mut made = made.map_err(|e| {
        ModelError::new(model::ErrorCode::InvalidArgument, e.message).with_module_code(e.code)
    })?;
    if let Some(bar) = &made.scale_bar {
        let text = units::format(bar.length_m, Quantity::Length, &units, Context::Drawing)
            .unwrap_or_else(|e| e.message);
        made.texts.insert("drawing.scale_bar.length".into(), text);
    }
    Ok(made)
}
