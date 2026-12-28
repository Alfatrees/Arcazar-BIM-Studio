//! The project's rules (B0.6, `core.model`): the rule sheet attached to the project, the
//! site facts the rules need beyond the plot's edges, and the commands that change them:
//! `rules.attach`, `rules.set_facts`, `rules.confirm`, `rules.correct`, `rules.update` and
//! `rules.detach`, `rules.govern` (B0.20), and `rules.restore` and `rules.mark_unverified`
//! (B0.9), and `rules.answer`, a person's answer to an open question of the bye-law (B0.27).
//! The sheet is validated and every figure computed by `core.rules` (D-147
//! item 8); this module keeps the record and derives the results from the model on request,
//! so no stored result can go stale.
//!
//! The record lives on the project, like the programme, so a change and its undo are a
//! project change. It is not written when empty, so states saved before B0.6 hash as before.
//! Checks are advice: no design command is refused because a rule is broken.

use std::borrow::Cow;

use serde::{Deserialize, Serialize};

use crate::change::Change;
use crate::error::{ErrorCode, ModelError, invalid};
use crate::id::{Author, ObjectId};
use crate::object::{Body, Footprint, Model, ProjectInfo, SketchShape};
use core_rules::{Amount, AnswerFigure, AreaClass, ByAnswer, RuleError, Sheet, Status};

/// Whether the plot is in a new layout or an approved one (UP bye-laws 2025, notes to
/// clause 3.2.4.1): decides how a corner plot's road sides are set back.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "snake_case")]
pub enum LayoutStatus {
    /// A new layout: a corner plot's road sides take the front setback.
    NewLayout,
    /// An approved layout: shown as "not checked" for the corner rule.
    ApprovedLayout,
}

/// One dwelling on the plot, or more (UP bye-laws 2025 § 3.2.1).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "snake_case")]
pub enum BuildingType {
    /// One dwelling unit.
    SingleUnit,
    /// More than one dwelling unit.
    MultiUnit,
}

/// The site facts the rules need beyond the plot's edges (D-147 item 7). Edge roles and road
/// widths stay on `site.set_edge`. Each fact is optional: a rule that needs a missing one
/// gives `not_computable` naming it.
#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct Facts {
    /// Built-up or non-built-up area under the master plan.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub area_class: Option<AreaClass>,
    /// The side edges, by index from 0, that take the sheet's side 2 setback; an unmarked
    /// side takes side 1.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub side_two: Vec<usize>,
    /// New or approved layout.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub layout: Option<LayoutStatus>,
    /// Single or multi unit.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub building_type: Option<BuildingType>,
    /// The circle rate, ₹ per m², for the purchasable FAR charge (UP bye-laws 2025 § 9.2.5).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub circle_rate: Option<f64>,
}

impl Facts {
    fn is_empty(&self) -> bool {
        self == &Self::default()
    }
}

/// A value the project's designer corrected: the old and the new, by whom and when (R8).
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct Correction {
    /// The value's key.
    pub key: String,
    /// The table row, counted from 0; none for a single value.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub row: Option<usize>,
    /// The value before.
    pub before: Amount,
    /// The value after.
    pub after: Amount,
    /// Who corrected it.
    pub by: String,
    /// When, ISO 8601 date.
    pub on: String,
    /// Why, in their words.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub note: Option<String>,
}

/// The sheet attached to the project: a copy of the version attached, with the project's
/// confirmations and corrections applied (R9: a newer version changes nothing until the
/// designer updates).
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct Attached {
    /// The sheet.
    pub sheet: Sheet,
    /// The authority, named by the project for a state-wide sheet.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub authority: Option<String>,
    /// The corrections made in this project, oldest first.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub corrections: Vec<Correction>,
}

/// A person's answer to an open question of a bye-law (B0.27 R12). It is kept for good: a later
/// answer to the same question is added after it, and the last one is in force.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct RuleAnswer {
    /// The question.
    pub question: String,
    /// The reading chosen, when the question offers readings and one was chosen.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub reading: Option<String>,
    /// The answer in the person's words.
    pub answer: String,
    /// Where it comes from.
    pub source: String,
    /// Who answered.
    pub by: String,
    /// When, ISO 8601 date.
    pub on: String,
    /// The figures it sets, in any sheet; none leaves every sheet as it is.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub figures: Vec<AnswerFigure>,
}

/// The project's rules: the attached sheet and the site facts.
#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct Rules {
    /// The sheet attached, when any.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub attached: Option<Attached>,
    /// The site facts.
    #[serde(default, skip_serializing_if = "Facts::is_empty")]
    pub facts: Facts,
}

// ---- commands ----

/// `rules.attach`: attaches a copy of a sheet to the project.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct Attach {
    /// The sheet, whole.
    pub sheet: Sheet,
    /// The authority, needed when the sheet is for every development authority of a state.
    pub authority: Option<String>,
}

/// `rules.set_facts`: replaces the site facts.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct SetFacts {
    /// The facts, whole.
    pub facts: Facts,
}

/// `rules.confirm`: the designer confirms a value as read in the source.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct ConfirmValue {
    /// The value's key.
    pub key: String,
    /// Who confirms it, 1 to 80 characters.
    pub name: String,
    /// When, ISO 8601 date `YYYY-MM-DD`, as the caller gives it.
    pub date: String,
}

/// `rules.correct`: the designer corrects a value, or one row of its table.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct Correct {
    /// The value's key.
    pub key: String,
    /// The table row, counted from 0; none for a single value.
    pub row: Option<usize>,
    /// The new value, in the value's unit.
    pub value: Amount,
    /// Who corrects it, 1 to 80 characters.
    pub name: String,
    /// When, ISO 8601 date `YYYY-MM-DD`.
    pub date: String,
    /// Why.
    pub note: Option<String>,
}

/// `rules.update`: replaces the attached sheet with another version of it.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct Update {
    /// The other version, whole.
    pub sheet: Sheet,
}

/// `rules.detach`: removes the attached sheet; the site facts stay.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct Detach {}

/// `rules.govern`: a person names another authority, or another sheet, for the bye-law that
/// governs the project (B0.20). One step, so one undo brings the former one back.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct Govern {
    /// The other sheet, whole; none when only the authority changes, which keeps the sheet
    /// with the project's confirmations and corrections.
    pub sheet: Option<Sheet>,
    /// The authority.
    pub authority: String,
}

/// `rules.restore`: puts one value back as the library has it (B0.9). The core cannot tell a
/// library's value from another, so the server brings it, as it does the sheet of
/// `rules.attach`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct Restore {
    /// The value's key.
    pub key: String,
    /// The value, whole, as in the library.
    pub value: core_rules::Value,
}

/// `rules.mark_unverified`: a value goes back to `unverified` and names no confirmer (B0.9).
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct MarkUnverified {
    /// The value's key.
    pub key: String,
}

/// `rules.answer`: a person answers an open question of the bye-law (B0.27 R12). The figures
/// are those of the reading chosen, as the library's list of questions gives them.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct AnswerQuestion {
    /// The question, 1 to 80 characters.
    pub question: String,
    /// The reading chosen; none when the answer is in words only.
    pub reading: Option<String>,
    /// The answer in words, 1 to 2,000 characters.
    pub answer: String,
    /// Where it comes from, such as a letter with its date, 1 to 500 characters.
    pub source: String,
    /// Who answers, 1 to 80 characters.
    pub name: String,
    /// When, ISO 8601 date `YYYY-MM-DD`.
    pub date: String,
    /// The figures it sets; none leaves the sheet as it is.
    #[serde(default)]
    pub figures: Vec<AnswerFigure>,
}

/// The longest answer in words, in characters.
const ANSWER_MAX: usize = 2000;
/// The longest source of an answer, in characters.
const SOURCE_MAX: usize = 500;
/// The most figures one answer sets.
const FIGURES_MAX: usize = 200;

/// The longest name of a person who confirms or corrects, in characters.
pub const NAME_MAX: usize = 80;
/// The highest circle rate taken, ₹ per m².
const CIRCLE_RATE_MAX: f64 = 1e9;

fn coded(code: ErrorCode, module: &'static str, message: impl Into<String>) -> ModelError {
    ModelError::new(code, message).with_module_code(module)
}

fn nothing(message: impl Into<String>) -> ModelError {
    coded(
        ErrorCode::InvalidArgument,
        "core.model.rules_nothing_to_change",
        message,
    )
}

/// The `core.rules` code, kept as the error's module code. The model's error carries a
/// code fixed at build time; a code this module does not know is reported as a sheet fault.
fn rule_code(code: &str) -> &'static str {
    match code {
        "core.rules.no_sheet" => "core.rules.no_sheet",
        "core.rules.plot_invalid" => "core.rules.plot_invalid",
        "core.rules.version_missing" => "core.rules.version_missing",
        "core.rules.no_rule" => "core.rules.no_rule",
        "core.rules.road_width_needed" => "core.rules.road_width_needed",
        "core.rules.fact_needed" => "core.rules.fact_needed",
        "core.rules.pack_invalid" => "core.rules.pack_invalid",
        "core.rules.block_invalid" => "core.rules.block_invalid",
        "core.rules.front_needed" => "core.rules.front_needed",
        "core.rules.rear_needed" => "core.rules.rear_needed",
        "core.rules.share_not_stated" => "core.rules.share_not_stated",
        "core.rules.premium_charge" => "core.rules.premium_charge",
        "core.rules.place_invalid" => "core.rules.place_invalid",
        _ => "core.rules.sheet_invalid",
    }
}

/// A `core.rules` error as the model's error, its code kept as the module code (B0.6
/// module D: the boundary passes the `core.rules` codes on unchanged).
#[must_use]
pub fn model_error(e: &RuleError) -> ModelError {
    from_rule(e)
}

fn from_rule(e: &RuleError) -> ModelError {
    coded(
        ErrorCode::InvalidArgument,
        rule_code(&e.code),
        e.message.clone(),
    )
}

fn no_sheet() -> ModelError {
    from_rule(&RuleError::no_sheet())
}

/// The sheet's faults, all in one error, or nothing.
fn sound(sheet: &Sheet) -> Result<(), ModelError> {
    let faults = core_rules::faults(sheet);
    match faults.first() {
        None => Ok(()),
        Some(first) => Err(coded(
            ErrorCode::InvalidArgument,
            rule_code(&first.code),
            faults
                .iter()
                .map(|f| f.message.as_str())
                .collect::<Vec<_>>()
                .join("; "),
        )),
    }
}

fn person(author: &Author, what: &str) -> Result<(), ModelError> {
    if author.agent_run.is_some() {
        return Err(coded(
            ErrorCode::InvalidArgument,
            "core.model.rules_need_a_person",
            format!("only a person can {what} a rule value; an agent may suggest it instead"),
        ));
    }
    Ok(())
}

fn name_ok(name: &str) -> Result<(), ModelError> {
    let n = name.trim().chars().count();
    if n == 0 || n > NAME_MAX {
        return Err(invalid(format!(
            "the name of who confirms is 1 to {NAME_MAX} characters"
        )));
    }
    Ok(())
}

/// A sheet from an agent carries every value as `unverified`, naming no confirmer: only a
/// person confirms a value (B0.7: "the agent cannot confirm a value"), and `verified` follows
/// the owner's check only. Any other status from an agent is refused, since the core cannot
/// tell a library sheet from a forged one; the server vouches for a library sheet's own
/// statuses when it attaches one (module F).
fn no_confirmation_from_agent(sheet: &Sheet, author: &Author) -> Result<(), ModelError> {
    if author.agent_run.is_none() {
        return Ok(());
    }
    if sheet.header.test_only {
        return Err(coded(
            ErrorCode::InvalidArgument,
            "core.model.rules_need_a_person",
            "a test sheet stands for no authority: an agent cannot attach it",
        ));
    }
    if let Some(v) = sheet.values.iter().find(|v| checked(v)) {
        return Err(coded(
            ErrorCode::InvalidArgument,
            "core.model.rules_need_a_person",
            format!(
                "{} is marked as checked: from an agent every value is unverified until a person confirms it",
                v.key
            ),
        ));
    }
    Ok(())
}

/// A value someone has checked, or claims to have: any status but `unverified`, an
/// assurance above A1 (A2 is a person's check), or a confirmer named. An agent may not bring
/// one in, and may drop only what the second reading checked (`keeps_a_persons_work`).
fn checked(v: &core_rules::Value) -> bool {
    v.status != Status::Unverified
        || v.assurance > core_rules::Assurance::A1
        || v.confirmed_by.is_some()
        || v.confirmed_on.is_some()
}

fn days_in(year: u32, month: u32) -> u32 {
    match month {
        2 if (year.is_multiple_of(4) && !year.is_multiple_of(100)) || year.is_multiple_of(400) => {
            29
        }
        2 => 28,
        4 | 6 | 9 | 11 => 30,
        _ => 31,
    }
}

/// An ISO 8601 calendar date `YYYY-MM-DD` that exists, such as 2026-12-20.
fn date_ok(date: &str) -> Result<(), ModelError> {
    let b = date.as_bytes();
    let digits = |r: std::ops::Range<usize>| b[r].iter().all(u8::is_ascii_digit);
    let ok = b.len() == 10
        && b[4] == b'-'
        && b[7] == b'-'
        && digits(0..4)
        && digits(5..7)
        && digits(8..10)
        && match (
            date[0..4].parse::<u32>(),
            date[5..7].parse::<u32>(),
            date[8..10].parse::<u32>(),
        ) {
            (Ok(y), Ok(m @ 1..=12), Ok(d)) => d >= 1 && d <= days_in(y, m),
            _ => false,
        };
    if ok {
        Ok(())
    } else {
        Err(invalid(format!(
            "the date {date:?} is written YYYY-MM-DD, such as 2026-12-20"
        )))
    }
}

fn change_rules(m: &Model, rules: Rules) -> Change {
    let rules = (rules != Rules::default()).then(|| Box::new(rules));
    let after = ProjectInfo {
        rules,
        ..m.project.clone()
    };
    Change::project(m.project.clone(), after)
}

fn current(m: &Model) -> Rules {
    m.project.rules.as_deref().cloned().unwrap_or_default()
}

fn attached(m: &Model) -> Result<(Rules, Attached), ModelError> {
    let r = current(m);
    let a = r.attached.clone().ok_or_else(no_sheet)?;
    Ok((r, a))
}

/// A state-wide sheet ("every development authority") names its authority at attach.
fn authority_ok(sheet: &Sheet, authority: Option<&String>) -> Result<Option<String>, ModelError> {
    let given = authority
        .map(|a| a.trim().to_string())
        .filter(|a| !a.is_empty());
    if let Some(a) = &given
        && a.chars().count() > 200
    {
        return Err(invalid("the authority's name is at most 200 characters"));
    }
    if given.is_none()
        && sheet
            .header
            .authority
            .trim()
            .to_lowercase()
            .starts_with("every ")
    {
        return Err(coded(
            ErrorCode::InvalidArgument,
            "core.model.rules_authority_needed",
            format!(
                "this sheet is for {}: name the project's authority when attaching it",
                sheet.header.authority
            ),
        ));
    }
    Ok(given)
}

pub(crate) fn plan_attach(m: &Model, a: &Attach, author: &Author) -> Result<Change, ModelError> {
    let mut r = current(m);
    if let Some(have) = &r.attached {
        return Err(coded(
            ErrorCode::InvalidArgument,
            "core.model.rules_already_attached",
            format!(
                "sheet {} version {} is attached: use rules.update for a newer version, or detach it first",
                have.sheet.header.id, have.sheet.header.version
            ),
        ));
    }
    no_confirmation_from_agent(&a.sheet, author)?;
    sound(&a.sheet)?;
    let authority = authority_ok(&a.sheet, a.authority.as_ref())?;
    r.attached = Some(Attached {
        sheet: a.sheet.clone(),
        authority,
        corrections: Vec::new(),
    });
    Ok(change_rules(m, r))
}

pub(crate) fn plan_facts(m: &Model, a: &SetFacts) -> Result<Change, ModelError> {
    let f = &a.facts;
    if let Some(c) = f.circle_rate
        && !(c.is_finite() && c > 0.0 && c <= CIRCLE_RATE_MAX)
    {
        return Err(invalid(format!(
            "the circle rate is above 0 and at most {CIRCLE_RATE_MAX} ₹ per m²; {c} was not accepted"
        )));
    }
    let edges = m.site.plot.as_ref().map_or(&[][..], |p| &p.edges[..]);
    let mut seen = std::collections::BTreeSet::new();
    let mut f = f.clone();
    // Kept in edge order, so the same facts give the same state whoever sets them.
    f.side_two.sort_unstable();
    for &i in &a.facts.side_two {
        if !seen.insert(i) {
            return Err(invalid(format!("edge {i} is given twice as a side 2 edge")));
        }
        match edges.get(i) {
            Some(e) if e.role == crate::object::Role::Side => {}
            Some(_) => {
                return Err(invalid(format!(
                    "edge {i} is not a side edge: only a side takes the side 2 setback"
                )));
            }
            None => {
                return Err(invalid(format!(
                    "the plot has no edge {i}: it has {} edges",
                    edges.len()
                )));
            }
        }
    }
    let mut r = current(m);
    if r.facts == f {
        return Err(nothing("the site facts are already these"));
    }
    r.facts = f;
    Ok(change_rules(m, r))
}

fn value_index(sheet: &Sheet, key: &str) -> Result<usize, ModelError> {
    sheet
        .values
        .iter()
        .position(|v| v.key == key)
        .ok_or_else(|| {
            coded(
                ErrorCode::InvalidArgument,
                "core.model.rules_no_such_value",
                format!("the attached sheet has no value {key}"),
            )
        })
}

pub(crate) fn plan_confirm(
    m: &Model,
    a: &ConfirmValue,
    author: &Author,
) -> Result<Change, ModelError> {
    person(author, "confirm")?;
    name_ok(&a.name)?;
    date_ok(&a.date)?;
    let (mut r, mut at) = attached(m)?;
    let i = value_index(&at.sheet, &a.key)?;
    let v = &mut at.sheet.values[i];
    // Claude's second reading is no person's check, so a person may still make theirs (B0.26).
    if v.status == Status::Verified && !v.is_second_reading() {
        return Err(nothing(format!(
            "{} is verified already: it needs no confirmation",
            a.key
        )));
    }
    let name = a.name.trim().to_string();
    if v.status == Status::Confirmed
        && v.confirmed_by.as_deref() == Some(name.as_str())
        && v.confirmed_on.as_deref() == Some(a.date.as_str())
    {
        return Err(nothing(format!("{} is confirmed already, as given", a.key)));
    }
    v.status = Status::Confirmed;
    v.confirmed_by = Some(name);
    v.confirmed_on = Some(a.date.clone());
    r.attached = Some(at);
    Ok(change_rules(m, r))
}

pub(crate) fn plan_correct(m: &Model, a: &Correct, author: &Author) -> Result<Change, ModelError> {
    person(author, "correct")?;
    name_ok(&a.name)?;
    date_ok(&a.date)?;
    if let Some(n) = &a.note
        && n.chars().count() > 500
    {
        return Err(invalid("the note is at most 500 characters"));
    }
    let (mut r, mut at) = attached(m)?;
    let i = value_index(&at.sheet, &a.key)?;
    let v = &mut at.sheet.values[i];
    let slot = match (a.row, &mut v.value, v.rows.as_mut()) {
        (None, Some(x), _) => x,
        (Some(k), _, Some(rows)) => match rows.get_mut(k) {
            Some(row) => &mut row.value,
            None => {
                return Err(invalid(format!(
                    "{} has {} rows: there is no row {k}",
                    a.key,
                    rows.len()
                )));
            }
        },
        (None, None, Some(_)) => {
            return Err(invalid(format!(
                "{} is a table: name the row to correct",
                a.key
            )));
        }
        _ => return Err(invalid(format!("{} has no row to correct", a.key))),
    };
    if *slot == a.value {
        return Err(nothing(format!("{} has this value already", a.key)));
    }
    let before = std::mem::replace(slot, a.value.clone());
    let name = a.name.trim().to_string();
    v.status = Status::Confirmed;
    v.confirmed_by = Some(name.clone());
    v.confirmed_on = Some(a.date.clone());
    sound(&at.sheet)?;
    at.corrections.push(Correction {
        key: a.key.clone(),
        row: a.row,
        before,
        after: a.value.clone(),
        by: name,
        on: a.date.clone(),
        note: a.note.clone(),
    });
    r.attached = Some(at);
    Ok(change_rules(m, r))
}

pub(crate) fn plan_answer(
    m: &Model,
    a: &AnswerQuestion,
    author: &Author,
) -> Result<Change, ModelError> {
    person(author, "answer an open question about")?;
    name_ok(&a.name)?;
    date_ok(&a.date)?;
    let words = |what: &str, s: &str, max: usize| {
        let n = s.trim().chars().count();
        if n == 0 || n > max {
            return Err(invalid(format!("{what} is 1 to {max} characters")));
        }
        Ok(s.trim().to_string())
    };
    let answer = RuleAnswer {
        question: words("the question", &a.question, NAME_MAX)?,
        reading: match &a.reading {
            Some(r) => Some(words("the reading", r, NAME_MAX)?),
            None => None,
        },
        answer: words("the answer", &a.answer, ANSWER_MAX)?,
        source: words("the source of the answer", &a.source, SOURCE_MAX)?,
        by: a.name.trim().to_string(),
        on: a.date.clone(),
        figures: a.figures.clone(),
    };
    if a.figures.len() > FIGURES_MAX {
        return Err(invalid(format!(
            "an answer sets at most {FIGURES_MAX} figures"
        )));
    }
    if let Some(fault) = a.figures.iter().find_map(core_rules::figure_fault) {
        return Err(invalid(fault));
    }
    let kept = &m.project.rule_answers;
    if kept.iter().rfind(|x| x.question == answer.question) == Some(&answer) {
        return Err(nothing("this is the answer already"));
    }
    let mut after = m.project.clone();
    after.rule_answers.push(answer);
    Ok(Change::project(m.project.clone(), after))
}

/// The attached sheet as it holds in this project: with the figures of the answers in force
/// laid over it, each marked with its answer (B0.27 R13). Every result is worked out from it;
/// `Attached::sheet` stays the version attached. A value corrected by hand stays as corrected.
#[must_use]
pub fn in_force(m: &Model) -> Option<Cow<'_, Sheet>> {
    Some(with_answers(m)?.0)
}

/// [`in_force`], and the figures of the answers that change nothing in it, each with why.
fn with_answers(m: &Model) -> Option<(Cow<'_, Sheet>, Vec<core_rules::NotUsed>)> {
    let r = m.project.rules.as_deref()?;
    let at = r.attached.as_ref()?;
    let kept = &m.project.rule_answers;
    let last = |i: usize, a: &RuleAnswer| !kept[i + 1..].iter().any(|b| b.question == a.question);
    let answers: Vec<_> = kept
        .iter()
        .enumerate()
        .filter(|(i, a)| !a.figures.is_empty() && last(*i, a))
        .map(|(_, a)| {
            let by = ByAnswer {
                question: a.question.clone(),
                by: a.by.clone(),
                on: a.on.clone(),
                source: a.source.clone(),
            };
            (by, a.figures.clone())
        })
        .collect();
    if answers.is_empty() {
        return Some((Cow::Borrowed(&at.sheet), Vec::new()));
    }
    let corrected: Vec<_> = at
        .corrections
        .iter()
        .map(|c| (c.key.clone(), c.row))
        .collect();
    let (sheet, left) = core_rules::answered(&at.sheet, &answers, &corrected);
    Some((Cow::Owned(sheet), left))
}

pub(crate) fn plan_restore(m: &Model, a: &Restore, author: &Author) -> Result<Change, ModelError> {
    person(author, "restore")?;
    let (mut r, mut at) = attached(m)?;
    let i = value_index(&at.sheet, &a.key)?;
    if a.value.key != a.key {
        return Err(invalid(format!(
            "the value given is {}, not {}",
            a.value.key, a.key
        )));
    }
    if at.sheet.values[i] == a.value {
        return Err(nothing(format!("{} is so already", a.key)));
    }
    at.sheet.values[i] = a.value.clone();
    sound(&at.sheet)?;
    at.corrections.retain(|c| c.key != a.key);
    r.attached = Some(at);
    Ok(change_rules(m, r))
}

pub(crate) fn plan_mark_unverified(
    m: &Model,
    a: &MarkUnverified,
    author: &Author,
) -> Result<Change, ModelError> {
    person(author, "mark")?;
    let (mut r, mut at) = attached(m)?;
    let i = value_index(&at.sheet, &a.key)?;
    let v = &mut at.sheet.values[i];
    if !checked(v) {
        return Err(nothing(format!("{} is unverified already", a.key)));
    }
    v.status = Status::Unverified;
    v.assurance = v.assurance.min(core_rules::Assurance::A1);
    v.confirmed_by = None;
    v.confirmed_on = None;
    r.attached = Some(at);
    Ok(change_rules(m, r))
}

pub(crate) fn plan_update(m: &Model, a: &Update, author: &Author) -> Result<Change, ModelError> {
    let (mut r, at) = attached(m)?;
    keeps_a_persons_work(&at, author, "update")?;
    if a.sheet.header.id != at.sheet.header.id {
        return Err(coded(
            ErrorCode::InvalidArgument,
            "core.model.rules_other_sheet",
            format!(
                "{} is another sheet than the one attached, {}: detach it and attach the other",
                a.sheet.header.id, at.sheet.header.id
            ),
        ));
    }
    if a.sheet.header.version == at.sheet.header.version {
        return Err(nothing(format!(
            "version {} is the one attached",
            a.sheet.header.version
        )));
    }
    no_confirmation_from_agent(&a.sheet, author)?;
    sound(&a.sheet)?;
    r.attached = Some(Attached {
        sheet: a.sheet.clone(),
        authority: at.authority,
        corrections: Vec::new(),
    });
    Ok(change_rules(m, r))
}

pub(crate) fn plan_govern(m: &Model, a: &Govern, author: &Author) -> Result<Change, ModelError> {
    person(author, "choose the authority")?;
    let (mut r, mut at) = attached(m)?;
    let sheet = a.sheet.as_ref().unwrap_or(&at.sheet);
    let Some(authority) = authority_ok(sheet, Some(&a.authority))? else {
        return Err(invalid("name the authority"));
    };
    if let Some(sheet) = &a.sheet {
        if sheet.header.id == at.sheet.header.id {
            return Err(nothing(format!(
                "{} governs already: use rules.update for another version of it",
                sheet.header.id
            )));
        }
        sound(sheet)?;
        at.sheet = sheet.clone();
        at.corrections = Vec::new();
    } else if at.authority.as_ref() == Some(&authority) {
        return Err(nothing(format!("{authority} is the authority already")));
    }
    at.authority = Some(authority);
    r.attached = Some(at);
    Ok(change_rules(m, r))
}

/// An update or a detach drops the project's corrections and confirmations: a person's
/// work, so only a person drops it. A value that arrived checked with the sheet counts too, since
/// the record does not tell the two apart, but not one that names Claude's second reading
/// (B0.26): that is no person's work.
fn keeps_a_persons_work(at: &Attached, author: &Author, what: &str) -> Result<(), ModelError> {
    if author.agent_run.is_some()
        && (!at.corrections.is_empty()
            || at
                .sheet
                .values
                .iter()
                .any(|v| checked(v) && !v.is_second_reading()))
    {
        return Err(coded(
            ErrorCode::InvalidArgument,
            "core.model.rules_need_a_person",
            format!(
                "this {what} would drop values a person confirmed or corrected: only a person can {what} this sheet"
            ),
        ));
    }
    Ok(())
}

pub(crate) fn plan_detach(m: &Model, author: &Author) -> Result<Change, ModelError> {
    let mut r = current(m);
    let Some(at) = r.attached.take() else {
        return Err(nothing("no sheet is attached: there is nothing to detach"));
    };
    keeps_a_persons_work(&at, author, "detach")?;
    Ok(change_rules(m, r))
}

// ---- what follows from the model ----

/// One value an update would change.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct ValueChange {
    /// The value's key.
    pub key: String,
    /// Its single value now, or none (a table, or no such value).
    pub before: Option<Amount>,
    /// Its single value in the other version, or none.
    pub after: Option<Amount>,
    /// True when the project confirmed or corrected it, which the update drops.
    pub loses_confirmation: bool,
}

/// What `rules.update` to `new` would change, key by key in key order: values added,
/// removed or changed (value, table, unit, status, method, clause or source), and those the project confirmed or
/// corrected, whose confirmation the update drops (R9: shown before the update).
///
/// # Errors
///
/// `core.rules.no_sheet` when no sheet is attached.
pub fn update_preview(m: &Model, new: &Sheet) -> Result<Vec<ValueChange>, RuleError> {
    let at = m
        .project
        .rules
        .as_ref()
        .and_then(|r| r.attached.as_ref())
        .ok_or_else(RuleError::no_sheet)?;
    let by_key = |s: &Sheet| -> std::collections::BTreeMap<String, core_rules::Value> {
        s.values
            .iter()
            .map(|v| (v.key.clone(), v.clone()))
            .collect()
    };
    let (old, new) = (by_key(&at.sheet), by_key(new));
    let corrected: std::collections::BTreeSet<&str> =
        at.corrections.iter().map(|c| c.key.as_str()).collect();
    let keys: std::collections::BTreeSet<&String> = old.keys().chain(new.keys()).collect();
    let mut out = Vec::new();
    for k in keys {
        let (o, n) = (old.get(k), new.get(k));
        let loses =
            corrected.contains(k.as_str()) || o.is_some_and(|v| v.status == Status::Confirmed);
        let same = match (o, n) {
            (Some(o), Some(n)) => {
                (&o.value, &o.rows, &o.unit, &o.status) == (&n.value, &n.rows, &n.unit, &n.status)
                    && (&o.method, &o.clause, &o.source) == (&n.method, &n.clause, &n.source)
            }
            _ => false,
        };
        if same && !loses {
            continue;
        }
        out.push(ValueChange {
            key: k.clone(),
            before: o.and_then(|v| v.value.clone()),
            after: n.and_then(|v| v.value.clone()),
            loses_confirmation: loses,
        });
    }
    Ok(out)
}

/// The rule results of the model: the site as the rules read it, the envelope, the
/// permissible figures and every check of the counted objects (blocks, and sketch boxes and
/// free shapes with floors). Advice only.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct RuleResults {
    /// The sheet's identifier.
    pub sheet: String,
    /// Its version.
    pub version: String,
    /// The authority the project named, when any.
    pub authority: Option<String>,
    /// The site as the rules read it.
    pub site: core_rules::Site,
    /// The envelope, or none with the reason in `check.envelope_reason`.
    pub envelope: Option<core_rules::Envelope>,
    /// The permissible figures.
    pub permissible: core_rules::Permissible,
    /// The checks; `check.blocks[i]` is the object `blocks[i]`.
    pub check: core_rules::SiteCheck,
    /// The objects checked, in identity order.
    pub blocks: Vec<ObjectId>,
    /// The edges whose role would change if the person accepts the proposal (B0.22 R2).
    pub proposed_roles: Vec<ProposedRole>,
    /// The buildable area as it was before bends under 5 degrees were read as one side, m²; none
    /// when it is the same (B0.27 R8).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub area_by_edge: Option<f64>,
    /// `check.permission` in plain words and the project's units: the one wording that the
    /// screen, the report and the agents give (B0.22 R3).
    pub permission: String,
    /// The elements with more floors than the bye-law allows, or than it allows without a stilt
    /// floor under them (B0.26 F14).
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub storeys: Vec<Storeys>,
    /// The subjects no rule is held for yet, in plain words (B0.22 R9).
    pub not_checked: Vec<String>,
    /// The figures of a person's answers that change nothing here, with why (B0.27 R12).
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub answers_not_used: Vec<core_rules::NotUsed>,
}

/// An element with more floors than the bye-law's condition on the height names.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct Storeys {
    /// The element.
    pub object: ObjectId,
    /// Its floors.
    pub floors: u32,
    /// The most that the bye-law allows, a stilt floor not counted.
    pub most: u32,
    /// Over the limit however they are counted. Otherwise it is over unless one of its floors is
    /// the stilt floor, which no element says yet.
    pub over: bool,
    /// The clause.
    pub clause: String,
    /// The same in words: the one wording that the screen, the report and the agents give.
    pub said: String,
}

/// The number of floors a condition of the bye-law names: "three floors at most, with stilts"
/// gives 3. `None` when it names none.
#[must_use]
pub fn floors_at_most(condition: &str) -> Option<u32> {
    const WORDS: [&str; 8] = [
        "one", "two", "three", "four", "five", "six", "seven", "eight",
    ];
    let words: Vec<&str> = condition.split_whitespace().collect();
    let at = words.windows(4).find(|w| {
        matches!(w[1], "floors" | "storeys") && w[2] == "at" && w[3].trim_end_matches(',') == "most"
    })?;
    let n = WORDS.iter().position(|w| *w == at[0])?;
    u32::try_from(n + 1).ok()
}

/// How many floors the condition of the height allows, whether beside a stilt floor, and the
/// clause that the condition itself names before the one of the height.
fn floor_limit(height: &core_rules::Figure) -> Option<(u32, bool, String)> {
    height.trace.used.iter().find_map(|u| {
        let said = u.condition.as_deref()?;
        let own = said
            .split_once("(clause ")
            .and_then(|(_, rest)| rest.split([';', ')']).next());
        Some((
            floors_at_most(said)?,
            said.contains("stilt"),
            own.unwrap_or(&u.clause).to_string(),
        ))
    })
}

/// Whether so many floors are over the bye-law's number however they are counted.
#[must_use]
pub fn too_many_floors(height: &core_rules::Figure, floors: u32) -> bool {
    floor_limit(height).is_some_and(|(most, stilts, _)| floors > most + u32::from(stilts))
}

/// The elements that the bye-law's number of floors does not allow, or not for certain. Each
/// element by itself: one that stands on another is not counted with it.
fn storeys(m: &Model, ids: &[ObjectId], height: &core_rules::Figure) -> Vec<Storeys> {
    let Some((most, stilts, clause)) = floor_limit(height) else {
        return Vec::new();
    };
    ids.iter()
        .filter_map(|id| {
            let floors = match &m.objects.get(id)?.body {
                Body::Block { floors, .. } => *floors,
                Body::Sketch {
                    shape: SketchShape::Box { floors, .. } | SketchShape::Free { floors, .. },
                    ..
                } => (*floors)?,
                _ => return None,
            };
            let over = floors > most + u32::from(stilts);
            let beside = if stilts { " beside a stilt floor" } else { "" };
            let said = if over {
                format!("{floors} floors, and {most} are allowed{beside} (clause {clause})")
            } else {
                format!(
                    "{floors} floors, within the limit of {most} only if one of them is the \
                     stilt floor (clause {clause})"
                )
            };
            (floors > most).then(|| Storeys {
                object: id.clone(),
                floors,
                most,
                over,
                clause: clause.clone(),
                said,
            })
        })
        .collect()
}

/// Whether the use is permitted, in words: what is not met, or else what is not known.
fn permission_words(p: &core_rules::Permission, units: &units::UnitChoice) -> String {
    use core_rules::Permitted as P;
    use units::{Context, Quantity};
    let said = |x: Option<f64>, q| {
        x.and_then(|x| units::format(x, q, units, Context::Drawing).ok())
            .unwrap_or_default()
    };
    let need = |n: &core_rules::Need| {
        let q = if n.key == "road.min_width" {
            Quantity::Length
        } else {
            Quantity::PlotArea
        };
        let (actual, limit) = (said(n.actual, q), said(n.limit, q));
        if n.met == Some(false) {
            return match n.key.as_str() {
                "road.min_width" => {
                    format!("the road is {actual} wide and must be at least {limit}")
                }
                "plot.max_area" => format!("the plot is {actual} and must be below {limit}"),
                _ => format!("the plot is {actual} and must be at least {limit}"),
            };
        }
        match (&n.reason, &n.condition) {
            (Some(e), _) => e
                .message
                .trim_end_matches('.')
                .replace(", then the buildable area can be worked out", "")
                .replace("plot.min_area", "the least plot")
                .replace("plot.max_area", "the greatest plot")
                .replace("road.min_width", "the least road width"),
            (None, c) => {
                let what = if n.key == "road.min_width" {
                    format!("a road {actual} wide")
                } else {
                    format!("a plot of {actual}")
                };
                format!("{what} is enough {}", c.as_deref().unwrap_or_default())
            }
        }
    };
    let list = |met: Option<bool>| {
        // Two that wait for the same fact ask for it once.
        let mut all: Vec<String> = Vec::new();
        for said in p.needs.iter().filter(|n| n.met == met).map(need) {
            let ask = said.split_once(" to apply ").map(|(ask, _)| ask);
            match (ask, all.last_mut()) {
                (Some(ask), Some(last)) if last.starts_with(ask) => {
                    last.push_str(" and ");
                    last.push_str(&said[ask.len() + " to apply ".len()..]);
                }
                _ => all.push(said),
            }
        }
        all.join("; ")
    };
    match p.outcome {
        P::Permitted => "Permitted on this plot and road".into(),
        P::NotPermitted => format!("Not permitted here: {}", list(Some(false))),
        P::NotKnown => format!("Not known if it is permitted here: {}", list(None)),
    }
}

/// A role proposed for one edge of the plot; the person accepts it with `site.set_edge`.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct ProposedRole {
    /// The edge, counted from 0.
    pub index: usize,
    /// The role proposed.
    pub role: crate::object::Role,
}

/// The edges whose role differs from the one proposed for them.
fn proposed_roles(site: &core_rules::Site) -> Vec<ProposedRole> {
    core_rules::propose_roles(site)
        .into_iter()
        .zip(&site.edges)
        .enumerate()
        .filter(|(_, (new, e))| *new != e.role)
        .map(|(index, (new, _))| ProposedRole {
            index,
            role: match new {
                core_rules::Role::Front => crate::object::Role::Front,
                core_rules::Role::Rear => crate::object::Role::Rear,
                core_rules::Role::Side => crate::object::Role::Side,
            },
        })
        .collect()
}

/// The site as the rules read it: the plot's outline and edges, with the facts.
fn site_of(m: &Model, facts: &Facts, height: Option<f64>) -> Result<core_rules::Site, RuleError> {
    let plot = m
        .site
        .plot
        .as_ref()
        .ok_or_else(|| RuleError::plot_invalid("no plot is set"))?;
    let edges = plot
        .edges
        .iter()
        .enumerate()
        .map(|(i, e)| core_rules::EdgeFacts {
            role: match e.role {
                crate::object::Role::Front => core_rules::Role::Front,
                crate::object::Role::Rear => core_rules::Role::Rear,
                crate::object::Role::Side => core_rules::Role::Side,
            },
            road_width: e.road_width,
            side_two: facts.side_two.contains(&i),
        })
        .collect();
    Ok(core_rules::Site {
        outline: plot.outline.clone(),
        edges,
        area_class: facts.area_class,
        building_height: height,
        circle_rate: facts.circle_rate,
        bends: crate::sides::bends(plot),
        rear_unclear: crate::sides::rear_unclear(plot),
    })
}

/// The counted objects as the checks read them, with their identities.
fn blocks_of(m: &Model) -> (Vec<ObjectId>, Vec<core_rules::Block>) {
    blocks_moved_of(m, None)
}

/// A drag's preview transform of the plan, `x' = a·x + c·y + e`, `y' = b·x + d·y + f`, as
/// the screen draws the dragged object with it (B0.6 module J, R13).
pub type Transform = [f64; 6];

fn blocks_moved_of(
    m: &Model,
    moved: Option<(&str, Transform)>,
) -> (Vec<ObjectId>, Vec<core_rules::Block>) {
    let mut ids = Vec::new();
    let mut out = Vec::new();
    for (id, o) in &m.objects {
        let (outline, floors, height) = match &o.body {
            Body::Block {
                footprint,
                floors,
                floor_height,
                ..
            } => {
                let outline = match footprint {
                    Footprint::Box(b) => crate::geom::box_outline(b),
                    Footprint::Free { outline } => outline.clone(),
                };
                (outline, *floors, Some(*floor_height))
            }
            Body::Sketch {
                shape:
                    SketchShape::Box {
                        shape,
                        floors: Some(f),
                        floor_height,
                    },
                ..
            } => (crate::geom::box_outline(shape), *f, *floor_height),
            Body::Sketch {
                shape:
                    SketchShape::Free {
                        outline,
                        floors: Some(f),
                        floor_height,
                    },
                ..
            } => (outline.clone(), *f, *floor_height),
            _ => continue,
        };
        // A sketch with floors and no floor height has no height yet: it counts in built-up
        // area and coverage, as in the site's figures, at a height of 0 m, as it is left out
        // of the site's greatest height (`derived.rs`).
        let h = height.unwrap_or(0.0);
        let outline = match moved {
            Some((object, [a, b, c, d, e, f])) if object == id.as_str() => outline
                .iter()
                .map(|p| [a * p[0] + c * p[1] + e, b * p[0] + d * p[1] + f, p[2]])
                .collect(),
            _ => outline,
        };
        // A footprint that cannot be read gives no area: NaN, which the engine reports.
        let area = crate::geom::outline_shape(&outline).map_or(f64::NAN, |s| geom2d::area(&s));
        ids.push(id.clone());
        out.push(core_rules::Block {
            footprint: outline,
            height: f64::from(floors) * h,
            floor_area: area * f64::from(floors),
        });
    }
    (ids, out)
}

/// The site and the counted objects of the model as the rules read them (B0.6 module D:
/// the boundary's rule questions take them when a question gives none). The building height
/// is the greatest height of the counted objects, none when there are none.
///
/// # Errors
///
/// `core.rules.plot_invalid` without a plot.
pub fn inputs(m: &Model) -> Result<(core_rules::Site, Vec<core_rules::Block>), RuleError> {
    let facts = m
        .project
        .rules
        .as_ref()
        .map(|r| r.facts.clone())
        .unwrap_or_default();
    let (_, blocks) = blocks_of(m);
    let height = blocks.iter().map(|b| b.height).reduce(f64::max);
    Ok((site_of(m, &facts, height)?, blocks))
}

/// The counted objects of the model as the rules' checks read them, in identity order: blocks,
/// and sketch boxes and free shapes with floors. Needs no plot.
#[must_use]
pub fn blocks(m: &Model) -> Vec<core_rules::Block> {
    blocks_of(m).1
}

/// The counted objects with their identities, in identity order, as [`blocks`] gives them
/// (B0.8: the report lists each block by its identity). Needs no plot and no sheet.
#[must_use]
pub fn counted(m: &Model) -> (Vec<ObjectId>, Vec<core_rules::Block>) {
    blocks_of(m)
}

/// The counted objects as [`blocks`] gives them, with `object` where a drag's preview
/// transform puts it, so the rules check a block while it is dragged without the model
/// changing (B0.6 module J, R13). The footprint is moved and its area read again.
///
/// # Errors
///
/// `core.model.rules_not_counted` when `object` is not a counted object, and
/// `core.model.rules_transform_invalid` when a number of the transform is not finite.
pub fn blocks_moved(
    m: &Model,
    object: &str,
    t: Transform,
) -> Result<Vec<core_rules::Block>, ModelError> {
    if t.iter().any(|v| !v.is_finite()) {
        return Err(coded(
            ErrorCode::InvalidArgument,
            "core.model.rules_transform_invalid",
            "moving: every number of the transform must be finite",
        ));
    }
    let (ids, blocks) = blocks_moved_of(m, Some((object, t)));
    if !ids.iter().any(|id| id.as_str() == object) {
        return Err(coded(
            ErrorCode::InvalidArgument,
            "core.model.rules_not_counted",
            format!("moving: {object} is not an element or a sketch with floors"),
        ));
    }
    Ok(blocks)
}

/// The rule results of the model, computed by `core.rules` from the attached sheet, the
/// plot, the facts and the counted objects. The building height is the greatest height of
/// the counted objects, none when there are none.
///
/// # Errors
///
/// `core.rules.no_sheet` without a sheet; `core.rules.plot_invalid` without a plot.
pub fn results(m: &Model) -> Result<RuleResults, RuleError> {
    let r = m.project.rules.as_ref();
    let at = r
        .and_then(|r| r.attached.as_ref())
        .ok_or_else(RuleError::no_sheet)?;
    let facts = r.map(|r| r.facts.clone()).unwrap_or_default();
    let (ids, blocks) = blocks_of(m);
    let height = blocks.iter().map(|b| b.height).reduce(f64::max);
    let site = site_of(m, &facts, height)?;
    let by_edge = m.site.plot.as_ref().is_some_and(|p| p.marks.is_none());
    let (sheet, answers_not_used) = with_answers(m).ok_or_else(RuleError::no_sheet)?;
    let sheet = sheet.as_ref();
    let check = core_rules::check(sheet, &site, &blocks);
    let permissible = core_rules::permissible(sheet, &site);
    Ok(RuleResults {
        sheet: sheet.header.id.clone(),
        version: sheet.header.version.clone(),
        authority: at.authority.clone(),
        envelope: core_rules::envelope(sheet, &site).ok(),
        storeys: storeys(m, &ids, &permissible.height),
        permissible,
        permission: permission_words(&check.permission, &crate::property::unit_choice(m)),
        check,
        blocks: ids,
        answers_not_used,
        // On a plot whose front was marked the roles are worked out, not proposed (B0.27).
        proposed_roles: if by_edge {
            proposed_roles(&site)
        } else {
            Vec::new()
        },
        area_by_edge: if by_edge {
            core_rules::area_by_edge(sheet, &site)
        } else {
            None
        },
        not_checked: core_rules::not_checked(sheet)
            .into_iter()
            .map(String::from)
            .collect(),
        site,
    })
}
