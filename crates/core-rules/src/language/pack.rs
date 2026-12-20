//! Format-2 packs: reading, the lint (gaps, overlaps and unstated bounds in tables; every
//! expression parsed; functions and tables known; rounding with its basis), and the
//! compiled form the evaluator uses.

use super::expr::{self, Expr};
use super::value::{Unit, Val, decimal};
use crate::error::RuleError;
use crate::format::Source;
use crate::results::ObligationKind;
use rust_decimal::Decimal;
use serde::Deserialize;
use std::collections::{BTreeMap, HashSet};

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct PackFile {
    pack: Header,
    #[serde(default)]
    tables: BTreeMap<String, TableFile>,
    rules: Vec<RuleFile>,
}

/// A pack's header. The provenance fields are kept with the pack for the library to show
/// (module B); the evaluator itself reads only the sources and the instrument notes.
#[derive(Debug, Clone, Deserialize)]
#[allow(dead_code)]
#[serde(deny_unknown_fields)]
pub struct Header {
    pub id: String,
    pub version: String,
    pub test_only: bool,
    pub regulatory_family: String,
    pub instrument: String,
    pub edition: String,
    pub sources: Vec<Source>,
    #[serde(default)]
    pub site_facts_required: Vec<String>,
    #[serde(default)]
    pub instrument_notes: Vec<InstrumentNote>,
}

/// A note on the instrument itself: an ambiguity or contradiction and how it is read.
#[derive(Debug, Clone, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct InstrumentNote {
    pub clause: String,
    pub text: String,
    pub decided_by: String,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct TableFile {
    key_unit: String,
    rows: Vec<serde_json::Map<String, serde_json::Value>>,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct ClauseFile {
    source: String,
    #[serde(rename = "ref")]
    reference: String,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct BindFile {
    var: String,
    #[serde(rename = "in")]
    within: String,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct ObligationFile {
    kind: ObligationKind,
    #[serde(default)]
    amount: Option<String>,
    #[serde(default)]
    check: Option<String>,
    text: String,
    clause: String,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct ConditionsFile {
    when: String,
    obligations: Vec<ObligationFile>,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct NoteFile {
    #[serde(rename = "ref")]
    reference: String,
    handled_by: String,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct RoundingFile {
    applies_to: String,
    mode: String,
    step: String,
    #[serde(default)]
    basis: Option<String>,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct RuleFile {
    id: String,
    clause: ClauseFile,
    #[serde(default)]
    bind: Option<BindFile>,
    #[serde(rename = "let", default)]
    lets: Vec<(String, String)>,
    check: String,
    #[serde(default)]
    conditions: Option<ConditionsFile>,
    #[serde(default)]
    report: BTreeMap<String, String>,
    #[serde(default)]
    notes: Vec<NoteFile>,
    #[serde(default)]
    rounding: Option<RoundingFile>,
    #[serde(default)]
    tests: Vec<TestCase>,
}

/// One of a rule's own tests, as written in the pack.
#[derive(Debug, Clone, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct TestCase {
    pub name: String,
    pub given: serde_json::Value,
    /// For a bound rule: the expression naming each object, keying `expect_each`.
    #[serde(default)]
    pub key: Option<String>,
    #[serde(default)]
    pub expect_each: Option<BTreeMap<String, BTreeMap<String, serde_json::Value>>>,
    #[serde(default)]
    pub expect: Option<Expect>,
    /// Largest difference accepted for quantities, in their unit; exact when absent.
    #[serde(default)]
    pub tolerance: Option<String>,
    /// The instrument's own published figures, with their tolerance.
    #[serde(default)]
    pub as_published: Option<BTreeMap<String, serde_json::Value>>,
}

/// What a test expects of an unbound rule.
#[derive(Debug, Clone, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Expect {
    #[serde(default)]
    pub outcome: Option<String>,
    #[serde(default)]
    pub report: BTreeMap<String, serde_json::Value>,
    #[serde(default)]
    pub margin: Option<String>,
    #[serde(default)]
    pub missing: Option<String>,
}

/// A table row, its key range bounded on both sides with stated inclusion.
#[derive(Debug, Clone)]
pub struct Row {
    pub from: Decimal,
    pub from_inclusive: bool,
    pub to: Option<Decimal>,
    pub to_inclusive: bool,
    pub cols: BTreeMap<String, Val>,
}

impl Row {
    /// Whether `x` is at or above the row's lower bound.
    pub fn above_from(&self, x: Decimal) -> bool {
        if self.from_inclusive {
            x >= self.from
        } else {
            x > self.from
        }
    }

    /// Whether `x` lies in the row.
    pub fn contains(&self, x: Decimal) -> bool {
        self.above_from(x)
            && self
                .to
                .is_none_or(|to| if self.to_inclusive { x <= to } else { x < to })
    }
}

/// A table of the pack.
#[derive(Debug, Clone)]
pub struct Table {
    pub key_unit: Unit,
    pub rows: Vec<Row>,
}

/// An obligation a rule attaches when its condition holds.
#[derive(Debug, Clone)]
pub struct Obligation {
    pub kind: ObligationKind,
    pub amount: Option<(String, Expr)>,
    pub check: Option<Expr>,
    pub text: String,
    pub clause: String,
}

/// How a reported figure is rounded.
#[derive(Debug, Clone)]
pub struct Rounding {
    pub applies_to: String,
    pub mode: String,
    pub step: Decimal,
    pub basis: String,
}

/// A compiled rule.
#[derive(Debug, Clone)]
pub struct Rule {
    pub id: String,
    pub clause: String,
    pub bind: Option<(String, Expr)>,
    pub lets: Vec<(String, Expr)>,
    pub check: Expr,
    pub when: Option<Expr>,
    pub obligations: Vec<Obligation>,
    pub report: Vec<(String, Expr)>,
    pub notes: Vec<String>,
    pub rounding: Option<Rounding>,
    pub tests: Vec<TestCase>,
}

/// A loaded, linted pack.
#[derive(Debug, Clone)]
pub struct Pack {
    pub(crate) header: Header,
    pub(crate) tables: BTreeMap<String, Table>,
    pub(crate) rules: Vec<Rule>,
}

impl Pack {
    /// The pack's identifier.
    #[must_use]
    pub fn id(&self) -> &str {
        &self.header.id
    }

    /// The pack's version.
    #[must_use]
    pub fn version(&self) -> &str {
        &self.header.version
    }
}

/// Reads and lints a pack.
pub fn load(text: &str) -> Result<Pack, Vec<RuleError>> {
    let file: PackFile = serde_json::from_str(text).map_err(|e| {
        vec![RuleError::pack_invalid(
            "the pack",
            &format!("it is not a rule pack in format 2 ({e})"),
        )]
    })?;
    let mut faults = Vec::new();
    let mut fault = |at: &str, what: &str| faults.push(RuleError::pack_invalid(at, what));
    let h = &file.pack;
    if h.id.trim().is_empty() || h.version.trim().is_empty() {
        fault("the header", "the identifier and the version are required");
    }
    let sources: HashSet<&str> = h.sources.iter().map(|s| s.id.as_str()).collect();
    let mut tables = BTreeMap::new();
    for (name, t) in &file.tables {
        let at = format!("table {name}");
        match table(t) {
            Ok(t) => {
                tables.insert(name.clone(), t);
            }
            Err(ws) => ws.iter().for_each(|w| fault(&at, w)),
        }
    }
    let mut rules = Vec::new();
    let mut ids = HashSet::new();
    for r in &file.rules {
        let at = format!("rule {}", r.id);
        if !ids.insert(r.id.as_str()) {
            fault(&at, "the identifier is used more than once");
        }
        if !sources.contains(r.clause.source.as_str()) {
            fault(
                &at,
                &format!("the source {} is not in the header", r.clause.source),
            );
        }
        match rule(r, &file.tables) {
            Ok(c) => rules.push(c),
            Err(ws) => ws.iter().for_each(|w| fault(&at, w)),
        }
    }
    if faults.is_empty() {
        Ok(Pack {
            header: file.pack,
            tables,
            rules,
        })
    } else {
        Err(faults)
    }
}

fn num(v: Option<&serde_json::Value>) -> Option<Decimal> {
    v.and_then(serde_json::Value::as_number)
        .and_then(|n| decimal(&n.to_string()))
}

fn table(t: &TableFile) -> Result<Table, Vec<String>> {
    let mut w = Vec::new();
    let Some(key_unit) = Unit::parse(&t.key_unit) else {
        return Err(vec![format!("the key unit {} is not known", t.key_unit)]);
    };
    if t.rows.is_empty() {
        w.push("a table needs at least one row".to_string());
    }
    let mut rows = Vec::new();
    for (i, r) in t.rows.iter().enumerate() {
        let n = i + 1;
        let from = num(r.get("from"));
        let from_inclusive = r.get("from_inclusive").and_then(serde_json::Value::as_bool);
        let to = match r.get("to") {
            Some(serde_json::Value::Null) => Some(None),
            v => num(v).map(Some),
        };
        let to_inclusive = r.get("to_inclusive").and_then(serde_json::Value::as_bool);
        let (Some(from), Some(from_inclusive), Some(to)) = (from, from_inclusive, to) else {
            w.push(format!(
                "row {n} must state from, from_inclusive and to (null for no upper bound)"
            ));
            continue;
        };
        if to.is_some() && to_inclusive.is_none() {
            w.push(format!(
                "row {n} has an unstated bound: to_inclusive is missing"
            ));
            continue;
        }
        if to.is_some_and(|to| to <= from) {
            w.push(format!("row {n} must start below where it ends"));
        }
        let mut cols = BTreeMap::new();
        for (k, v) in r {
            if ["from", "from_inclusive", "to", "to_inclusive"].contains(&k.as_str()) {
                continue;
            }
            match Val::from_json(v) {
                Some(v) => {
                    cols.insert(k.clone(), v);
                }
                None => w.push(format!("row {n}: the cell {k} is empty")),
            }
        }
        rows.push(Row {
            from,
            from_inclusive,
            to,
            to_inclusive: to_inclusive.unwrap_or(false),
            cols,
        });
    }
    for (i, p) in rows.windows(2).enumerate() {
        let (a, b, n) = (&p[0], &p[1], i + 1);
        match a.to {
            None => w.push(format!(
                "row {n} has no upper bound but is not the last row"
            )),
            Some(to) if to < b.from => w.push(format!("rows {n} and {} leave a gap", n + 1)),
            Some(to) if to > b.from => w.push(format!("rows {n} and {} overlap", n + 1)),
            Some(_) if a.to_inclusive == b.from_inclusive => w.push(format!(
                "rows {n} and {} must share their bound with exactly one side inclusive",
                n + 1
            )),
            Some(_) => {}
        }
    }
    if w.is_empty() {
        Ok(Table { key_unit, rows })
    } else {
        Err(w)
    }
}

fn rule(r: &RuleFile, tables: &BTreeMap<String, TableFile>) -> Result<Rule, Vec<String>> {
    let mut w = Vec::new();
    let mut names = HashSet::new();
    for (n, _) in &r.lets {
        if !names.insert(n.as_str()) {
            w.push(format!("let {n} is defined more than once"));
        }
    }
    let mut parse = |what: &str, src: &str| -> Option<Expr> {
        match expr::parse(src) {
            Ok(e) => {
                let mut used = Vec::new();
                expr::tables(&e, &mut used);
                for t in used.iter().filter(|t| !tables.contains_key(*t)) {
                    w.push(format!("{what} refers to the unknown table {t}"));
                }
                Some(e)
            }
            Err(e) => {
                w.push(format!("{what} does not parse: {e} (in \"{src}\")"));
                None
            }
        }
    };
    let bind = r
        .bind
        .as_ref()
        .and_then(|b| parse("bind", &b.within).map(|e| (b.var.clone(), e)));
    let lets: Vec<_> = r
        .lets
        .iter()
        .filter_map(|(n, s)| parse(&format!("let {n}"), s).map(|e| (n.clone(), e)))
        .collect();
    let check = parse("check", &r.check);
    let when = r
        .conditions
        .as_ref()
        .and_then(|c| parse("conditions.when", &c.when));
    let obligations: Vec<_> = r
        .conditions
        .iter()
        .flat_map(|c| &c.obligations)
        .map(|o| Obligation {
            kind: o.kind,
            amount: o
                .amount
                .as_ref()
                .and_then(|a| parse("obligation amount", a).map(|e| (a.clone(), e))),
            check: o.check.as_ref().and_then(|c| parse("obligation check", c)),
            text: o.text.clone(),
            clause: o.clause.clone(),
        })
        .collect();
    let report: Vec<_> = r
        .report
        .iter()
        .filter_map(|(n, s)| parse(&format!("report {n}"), s).map(|e| (n.clone(), e)))
        .collect();
    let rounding = match &r.rounding {
        None => None,
        Some(x) => {
            let mut ok = true;
            if x.basis.as_deref().is_none_or(|b| b.trim().is_empty()) {
                w.push("rounding needs a basis (the clause, or \"assumed\")".into());
                ok = false;
            }
            if !["half_up", "down", "up"].contains(&x.mode.as_str()) {
                w.push(format!("the rounding mode {} is not known", x.mode));
                ok = false;
            }
            let step = decimal(&x.step).filter(|s| *s > Decimal::ZERO);
            if step.is_none() {
                w.push("the rounding step must be a number above zero".into());
            }
            match (ok, step) {
                (true, Some(step)) => Some(Rounding {
                    applies_to: x.applies_to.clone(),
                    mode: x.mode.clone(),
                    step,
                    basis: x.basis.clone().unwrap_or_default(),
                }),
                _ => None,
            }
        }
    };
    if r.tests.is_empty() {
        w.push("every rule carries its own tests".into());
    }
    for t in &r.tests {
        if t.expect.is_some() == t.expect_each.is_some() {
            w.push(format!(
                "test {}: give expect or expect_each, one of them",
                t.name
            ));
        }
        if t.expect_each.is_some() && (t.key.is_none() || r.bind.is_none()) {
            w.push(format!(
                "test {}: expect_each needs a key and a bound rule",
                t.name
            ));
        }
    }
    let Some(check) = check else {
        return Err(w);
    };
    if !w.is_empty() {
        return Err(w);
    }
    Ok(Rule {
        id: r.id.clone(),
        clause: format!("{} {}", r.clause.source, r.clause.reference),
        bind,
        lets,
        check,
        when,
        obligations,
        report,
        notes: r
            .notes
            .iter()
            .map(|n| format!("{}: {}", n.reference, n.handled_by))
            .collect(),
        rounding,
        tests: r.tests.clone(),
    })
}
