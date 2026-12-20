//! The rule language (plan § 9.1 and § 9.2; D-147 item 6): format-2 packs whose rules are
//! expressions over the site's facts, evaluated by the core with exact decimals and units.
//! In B0.6 it runs the plan's two worked rules as test packs; the 21 parts of the law come in
//! B1.3. A language model never evaluates a rule: it may only propose facts.

mod eval;
mod expr;
mod pack;
mod value;

pub use pack::Pack;

use crate::error::RuleError;
use crate::results::{ObligationKind, Outcome};
use eval::{Env, Why};
use expr::{Expr, Op};
use rust_decimal::{Decimal, RoundingStrategy};
use serde::Serialize;
use sha2::{Digest, Sha256};
use std::collections::BTreeMap;
use value::{Val, show};

/// An obligation of a `pass_with_conditions` result.
#[derive(Debug, Clone, PartialEq, Serialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct PackObligation {
    /// Fee, approval or site condition.
    pub kind: ObligationKind,
    /// What is owed or needed, in words.
    pub text: String,
    /// The clause that imposes it.
    pub clause: String,
    /// The amount, for a fee: `"<number> <unit>"`, rounded as the rule states.
    pub amount: Option<String>,
    /// The fee before rounding (plan § 9.2: an amount carries its unrounded value).
    pub amount_unrounded: Option<String>,
    /// For a site condition: whether the site meets it.
    pub met: Option<bool>,
}

/// The result of one rule for one bound object (or for the site, if the rule binds none).
#[derive(Debug, Clone, PartialEq, Serialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct RuleResult {
    /// The rule's identifier.
    pub rule: String,
    /// Its source and clause.
    pub clause: String,
    /// The bound object's position in its list, counted from 0.
    pub object: Option<usize>,
    /// One of the six outcomes; never "compliant".
    pub outcome: Outcome,
    /// The reported figures, quantities as `"<number> <unit>"`; a figure that could not be
    /// had is left out.
    pub report: BTreeMap<String, serde_json::Value>,
    /// For a check of the form `a <= b` or `a >= b`: how far inside (+) or outside (−).
    pub margin: Option<String>,
    /// The missing fact that makes the result not computable, by its path.
    pub missing: Option<String>,
    /// A fault in the pack or the facts that makes the result not computable.
    pub fault: Option<String>,
    /// Obligations, for `pass_with_conditions` (and the unmet condition of a fail).
    pub obligations: Vec<PackObligation>,
    /// The rule's notes and the instrument notes, shown with the result.
    pub notes: Vec<String>,
}

/// Every result of a pack for one set of facts.
#[derive(Debug, Clone, PartialEq, Serialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct Evaluation {
    /// The results, rule by rule in pack order, objects in list order.
    pub results: Vec<RuleResult>,
    /// SHA-256 of the results in canonical JSON, 64 hex digits: the same facts always give
    /// the same fingerprint.
    pub fingerprint: String,
}

/// One run of a pack's own test.
#[derive(Debug, Clone, PartialEq, Serialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct TestRun {
    /// The rule.
    pub rule: String,
    /// The test.
    pub name: String,
    /// Whether every expectation held.
    pub passed: bool,
    /// What differed, or empty.
    pub detail: String,
}

/// Reads and lints a pack.
///
/// # Errors
///
/// Every fault, each `core.rules.pack_invalid`, naming the table or rule and the fault.
pub fn load_pack(text: &str) -> Result<Pack, Vec<RuleError>> {
    pack::load(text)
}

fn facts_of(v: &serde_json::Value) -> BTreeMap<String, Val> {
    match Val::from_json(v) {
        Some(Val::Map(m)) => m,
        _ => BTreeMap::new(),
    }
}

/// Evaluates every rule of a pack on the facts (a JSON object).
#[must_use]
pub fn evaluate(pack: &Pack, facts: &serde_json::Value) -> Evaluation {
    let facts = facts_of(facts);
    let results: Vec<RuleResult> = pack
        .rules
        .iter()
        .flat_map(|r| run_rule(pack, r, &facts).into_iter().map(|(_, res)| res))
        .collect();
    let canonical = serde_json::to_string(&results).unwrap_or_default();
    let fingerprint = Sha256::digest(canonical.as_bytes())
        .iter()
        .map(|b| format!("{b:02x}"))
        .collect();
    Evaluation {
        results,
        fingerprint,
    }
}

fn base(rule: &pack::Rule, pack: &Pack, object: Option<usize>) -> RuleResult {
    RuleResult {
        rule: rule.id.clone(),
        clause: rule.clause.clone(),
        object,
        outcome: Outcome::Pass,
        report: BTreeMap::new(),
        margin: None,
        missing: None,
        fault: None,
        obligations: vec![],
        notes: rule
            .notes
            .iter()
            .cloned()
            .chain(
                pack.header
                    .instrument_notes
                    .iter()
                    .map(|n| format!("{}: {} (read by {})", n.clause, n.text, n.decided_by)),
            )
            .chain(rule.rounding.iter().map(|r| {
                format!(
                    "{} is rounded {} to {}; basis: {}",
                    r.applies_to, r.mode, r.step, r.basis
                )
            }))
            .collect(),
    }
}

fn not_computable(res: &mut RuleResult, why: Why) {
    res.outcome = Outcome::NotComputable;
    match why {
        Why::Missing(p) => res.missing = Some(p),
        Why::Fault(f) => res.fault = Some(f),
    }
}

/// The rule's results, each with the bound object it was evaluated for.
fn run_rule(
    pack: &Pack,
    rule: &pack::Rule,
    facts: &BTreeMap<String, Val>,
) -> Vec<(Option<Val>, RuleResult)> {
    let Some((_, within)) = &rule.bind else {
        let env = Env::new(pack, rule, facts, None, 0);
        return vec![(None, result(&env, pack, None))];
    };
    match Env::new(pack, rule, facts, None, 0).eval(within) {
        Ok(Val::List(items)) => items
            .into_iter()
            .enumerate()
            .map(|(i, it)| {
                let env = Env::new(pack, rule, facts, Some(it.clone()), 0);
                (Some(it), result(&env, pack, Some(i)))
            })
            .collect(),
        Ok(v) => {
            let mut r = base(rule, pack, None);
            not_computable(
                &mut r,
                Why::Fault(format!("bind needs a list, not {}", v.kind())),
            );
            vec![(None, r)]
        }
        Err(w) => {
            let mut r = base(rule, pack, None);
            not_computable(&mut r, w);
            vec![(None, r)]
        }
    }
}

fn round(d: Decimal, r: &pack::Rounding) -> Option<Decimal> {
    let strategy = match r.mode.as_str() {
        "half_up" => RoundingStrategy::MidpointAwayFromZero,
        "down" => RoundingStrategy::ToZero,
        _ => RoundingStrategy::AwayFromZero,
    };
    d.checked_div(r.step)?
        .round_dp_with_strategy(0, strategy)
        .checked_mul(r.step)
}

/// A value, rounded if the rule's rounding applies to `name`.
fn rounded(v: Val, name: &str, rule: &pack::Rule) -> Val {
    match (&v, &rule.rounding) {
        (Val::Num(d, u), Some(r)) if r.applies_to == name => {
            round(*d, r).map_or(v.clone(), |d| Val::Num(d, *u))
        }
        _ => v,
    }
}

fn result(env: &Env<'_>, pack: &Pack, object: Option<usize>) -> RuleResult {
    let rule = env.rule;
    let mut res = base(rule, pack, object);
    for (name, e) in &rule.report {
        if let Ok(v) = env.eval(e) {
            if rule
                .rounding
                .as_ref()
                .is_some_and(|r| &r.applies_to == name)
            {
                res.report.insert(format!("{name}_unrounded"), v.to_json());
            }
            res.report
                .insert(name.clone(), rounded(v, name, rule).to_json());
        }
    }
    if let Expr::Bin(op @ (Op::Le | Op::Lt | Op::Ge | Op::Gt), a, b) = &rule.check
        && let (Ok(Val::Num(x, u)), Ok(Val::Num(y, v))) = (env.eval(a), env.eval(b))
    {
        let m = if matches!(op, Op::Le | Op::Lt) {
            y.checked_sub(x)
        } else {
            x.checked_sub(y)
        };
        if let (true, Some(m)) = (u == v, m) {
            res.margin = Some(show(m, u));
        }
    }
    match env.eval(&rule.check) {
        Ok(Val::Bool(true)) => {}
        Ok(Val::Bool(false)) => {
            res.outcome = Outcome::Fail;
            return res;
        }
        Ok(v) => {
            not_computable(
                &mut res,
                Why::Fault(format!("the check gives {}", v.kind())),
            );
            return res;
        }
        Err(w) => {
            not_computable(&mut res, w);
            return res;
        }
    }
    let Some(when) = &rule.when else {
        return res;
    };
    match env.eval(when) {
        Ok(Val::Bool(false)) => return res,
        Ok(Val::Bool(true)) => {}
        Ok(v) => {
            not_computable(
                &mut res,
                Why::Fault(format!("the condition gives {}", v.kind())),
            );
            return res;
        }
        Err(w) => {
            not_computable(&mut res, w);
            return res;
        }
    }
    let mut failed = false;
    for o in &rule.obligations {
        let amount = match &o.amount {
            None => None,
            Some((src, e)) => match env.eval(e) {
                Ok(v) => Some((rounded(v.clone(), src, rule), v)),
                Err(w) => {
                    not_computable(&mut res, w);
                    return res;
                }
            },
        };
        let met = match &o.check {
            None => None,
            Some(c) => match env.eval(c) {
                Ok(Val::Bool(b)) => Some(b),
                Ok(v) => {
                    not_computable(
                        &mut res,
                        Why::Fault(format!("a condition gives {}", v.kind())),
                    );
                    return res;
                }
                Err(w) => {
                    not_computable(&mut res, w);
                    return res;
                }
            },
        };
        failed |= met == Some(false);
        res.obligations.push(PackObligation {
            kind: o.kind,
            text: o.text.clone(),
            clause: o.clause.clone(),
            amount: amount.as_ref().map(|(a, _)| text(a)),
            amount_unrounded: amount.as_ref().map(|(_, u)| text(u)),
            met,
        });
    }
    res.outcome = if failed {
        Outcome::Fail
    } else {
        Outcome::PassWithConditions
    };
    res
}

/// A value as plain text.
fn text(v: &Val) -> String {
    match v.to_json() {
        serde_json::Value::String(s) => s,
        other => other.to_string(),
    }
}

/// Compares an expected figure with a reported one; quantities within `tol`.
fn compare(
    field: &str,
    want: &serde_json::Value,
    got: Option<&serde_json::Value>,
    tol: Decimal,
) -> Option<String> {
    let Some(got) = got else {
        return Some(format!("{field}: expected {want}, got nothing"));
    };
    let (w, g) = (Val::from_json(want), Val::from_json(got));
    let same = match (&w, &g) {
        (Some(Val::Num(a, u)), Some(Val::Num(b, v))) => {
            u == v && a.checked_sub(*b).is_some_and(|d| d.abs() <= tol)
        }
        _ => w == g,
    };
    (!same).then(|| format!("{field}: expected {want}, got {got} (tolerance {tol})"))
}

fn outcome_word(o: Outcome) -> serde_json::Value {
    serde_json::to_value(o).unwrap_or_default()
}

/// A tolerance written as a number, with or without its unit (`"0.01"`, `"1 INR"`).
fn tolerance(s: &str) -> Option<Decimal> {
    match Val::quantity(s) {
        Some(Val::Num(d, _)) => Some(d.abs()),
        _ => None,
    }
}

/// Runs every test a pack's rules carry.
#[must_use]
pub fn run_tests(pack: &Pack) -> Vec<TestRun> {
    let mut runs = Vec::new();
    for rule in &pack.rules {
        for t in &rule.tests {
            let facts = facts_of(&t.given);
            let results = run_rule(pack, rule, &facts);
            let tol = t
                .tolerance
                .as_deref()
                .and_then(tolerance)
                .unwrap_or_default();
            let mut diffs = Vec::new();
            if let Some(e) = &t.expect {
                match results.as_slice() {
                    [(_, r)] => {
                        if let Some(o) = &e.outcome {
                            diffs.extend(compare(
                                "outcome",
                                &o.as_str().into(),
                                Some(&outcome_word(r.outcome)),
                                tol,
                            ));
                        }
                        for (k, want) in &e.report {
                            diffs.extend(compare(k, want, r.report.get(k), tol));
                        }
                        if let Some(m) = &e.margin {
                            let got = r.margin.clone().map(serde_json::Value::from);
                            diffs.extend(compare("margin", &m.as_str().into(), got.as_ref(), tol));
                        }
                        if e.missing.is_some() && e.missing != r.missing {
                            diffs.push(format!(
                                "missing: expected {:?}, got {:?}",
                                e.missing, r.missing
                            ));
                        }
                        if let Some(p) = &t.as_published {
                            let ptol = p
                                .get("tolerance")
                                .and_then(|v| v.as_str())
                                .and_then(tolerance)
                                .unwrap_or_default();
                            for (k, want) in
                                p.iter().filter(|(k, _)| *k != "tolerance" && *k != "note")
                            {
                                diffs.extend(compare(
                                    &format!("{k} as published"),
                                    want,
                                    r.report.get(k),
                                    ptol,
                                ));
                            }
                        }
                    }
                    other => diffs.push(format!("expected one result, got {}", other.len())),
                }
            }
            if let (Some(each), Some(key)) = (&t.expect_each, &t.key) {
                let key = expr::parse(key);
                let mut seen = Vec::new();
                for (bound, r) in &results {
                    let k = match (&key, bound) {
                        (Ok(k), Some(b)) => {
                            Env::new(pack, rule, &facts, Some(b.clone()), 0).eval(k)
                        }
                        _ => Err(Why::Fault("no key".into())),
                    };
                    let Ok(Val::Str(k)) = k else {
                        diffs.push(format!("object {:?}: its key cannot be read", r.object));
                        continue;
                    };
                    let Some(want) = each.get(&k) else { continue };
                    seen.push(k.clone());
                    for (field, w) in want {
                        let got = if field == "outcome" {
                            Some(outcome_word(r.outcome))
                        } else {
                            r.report.get(field).cloned()
                        };
                        diffs.extend(compare(&format!("{k}.{field}"), w, got.as_ref(), tol));
                    }
                }
                for k in each.keys().filter(|k| !seen.contains(k)) {
                    diffs.push(format!("no object has the key {k}"));
                }
            }
            runs.push(TestRun {
                rule: rule.id.clone(),
                name: t.name.clone(),
                passed: diffs.is_empty(),
                detail: diffs.join("; "),
            });
        }
    }
    runs
}
