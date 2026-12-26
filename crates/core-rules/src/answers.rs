//! What a person's answers to the open questions of a bye-law change in its sheet (B0.27 R12,
//! R13). The sheet itself is never changed: the figures of the answers are laid over a copy of
//! it, each marked with its answer, whenever a result is worked out.

use std::collections::HashSet;

use serde::{Deserialize, Serialize};

use crate::format::{Amount, AreaClass, ByAnswer, Method, Range, Row, Sheet};
use crate::load::{RECORDED, amount_faults, range_fault, unit_of, value_faults};

/// One figure an answer sets: a value of a sheet, or the row of its table with exactly these
/// conditions. A row is named by its conditions and not by its number, so a version with another
/// row in the table cannot send an answer to the wrong figure.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct AnswerFigure {
    /// The sheet's identifier.
    pub sheet: String,
    /// The value's key.
    pub key: String,
    /// The row's plot area range, m².
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub plot_area: Option<Range>,
    /// The row's road width range, m.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub road_width: Option<Range>,
    /// The row's building height range, m.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub height: Option<Range>,
    /// The row's area class.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub area_class: Option<AreaClass>,
    /// The figure, in the value's unit; none when the answer is how the table is worked.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub value: Option<Amount>,
    /// How the table is worked; none when the answer is a figure.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub method: Option<Working>,
    /// What the figure depends on that the application cannot see, in the reading's words.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub condition: Option<String>,
}

/// A figure of an answer in force that changes nothing, and why.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct NotUsed {
    /// The question answered.
    pub question: String,
    /// The value's key.
    pub key: String,
    /// Why, in words that follow the value's name.
    pub why: String,
}

/// How the base floor area ratio is worked over the slices of the plot: the two readings of the
/// same clause.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "snake_case")]
pub enum Working {
    /// Every slice from zero, each at its own rate.
    EverySlice,
    /// The plot up to the start of its own row at the rate of the row before, the rest at its own.
    OneBelow,
}

impl AnswerFigure {
    fn is_row(&self, r: &Row) -> bool {
        (r.plot_area, r.road_width, r.height, r.area_class)
            == (
                self.plot_area,
                self.road_width,
                self.height,
                self.area_class,
            )
    }

    fn names_a_row(&self) -> bool {
        self.plot_area.is_some()
            || self.road_width.is_some()
            || self.height.is_some()
            || self.area_class.is_some()
    }
}

/// What is wrong with a figure of an answer, or none.
#[must_use]
pub fn figure_fault(f: &AnswerFigure) -> Option<String> {
    if f.sheet.trim().is_empty() {
        return Some("a figure of an answer must name its sheet".into());
    }
    if f.key.starts_with("room.") || unit_of(&f.key).is_none() {
        return Some(format!("an answer cannot set the value {}", f.key));
    }
    let mut found = None;
    for (name, r) in [
        ("plot area", f.plot_area),
        ("road width", f.road_width),
        ("height", f.height),
    ] {
        if let Some(w) = r.and_then(range_fault) {
            found = Some(format!("{}: the {name} range {w}", f.key));
        }
    }
    match (&f.value, f.method) {
        (Some(a), None) => {
            let recorded = RECORDED.contains(&f.key.as_str());
            amount_faults(&f.key, a, recorded, &mut |w| {
                found = Some(format!("{}: {w}", f.key));
            });
        }
        (None, Some(_)) if f.key == "far.base" => {}
        (None, Some(_)) => found = Some(format!("{} cannot be worked in this way", f.key)),
        _ => {
            found = Some(format!(
                "{}: give a figure or a way of working, one of the two",
                f.key
            ));
        }
    }
    found
}

/// The sheet with the figures of the answers laid over it, each marked with its answer. The
/// answers are those in force, one for each question, in the order given; `corrected` names the
/// values and rows a person corrected by hand, which stay as they are. A figure that this
/// version of the sheet has no place for, or that would make it unsound, is left out and named.
#[must_use]
pub fn answered(
    sheet: &Sheet,
    answers: &[(ByAnswer, Vec<AnswerFigure>)],
    corrected: &[(String, Option<usize>)],
) -> (Sheet, Vec<NotUsed>) {
    let mut out = sheet.clone();
    let mut left = Vec::new();
    let mut leave = |by: &ByAnswer, key: &str, why: &str| {
        let n = NotUsed {
            question: by.question.clone(),
            key: key.into(),
            why: why.into(),
        };
        if !left.contains(&n) {
            left.push(n);
        }
    };
    let sources: HashSet<&str> = sheet.header.sources.iter().map(|s| s.id.as_str()).collect();
    for (by, f) in answers
        .iter()
        .flat_map(|(by, figures)| figures.iter().map(move |f| (by, f)))
        .filter(|(_, f)| f.sheet == sheet.header.id)
    {
        let Some(slot) = out.values.iter_mut().find(|v| v.key == f.key) else {
            leave(by, &f.key, NO_PLACE);
            continue;
        };
        let by_hand = |row| corrected.iter().any(|(k, r)| *k == f.key && *r == row);
        let mut v = slot.clone();
        if let Some(method) = f.method {
            v.method = Some(match method {
                Working::EverySlice => Method::Telescopic,
                Working::OneBelow => Method::OneBelow,
            });
            // The rate of a row corrected by hand is the person's, whichever way it is worked.
            let rows = v.rows.as_ref().map_or(0, Vec::len);
            if (0..rows).any(|i| by_hand(Some(i))) {
                let own = (0..rows).filter(|i| !by_hand(Some(*i)));
                v.answers.extend(own.map(|i| (Some(i), by.clone())));
            } else {
                v.answers.push((None, by.clone()));
            }
        } else if let Some(value) = &f.value {
            if let Some(rows) = v.rows.as_mut() {
                let Some(i) = rows.iter().position(|r| f.is_row(r)) else {
                    leave(by, &f.key, NO_PLACE);
                    continue;
                };
                if by_hand(Some(i)) {
                    leave(by, &f.key, BY_HAND);
                    continue;
                }
                // The row's condition belongs to the figure it was printed with.
                if rows[i].value != *value {
                    rows[i].condition.clone_from(&f.condition);
                }
                rows[i].value = value.clone();
                v.answers.push((Some(i), by.clone()));
            } else if by_hand(None) {
                leave(by, &f.key, BY_HAND);
                continue;
            } else if f.names_a_row() {
                leave(by, &f.key, NO_PLACE);
                continue;
            } else {
                v.value = Some(value.clone());
                v.answers.push((None, by.clone()));
            }
        }
        let mut sound = true;
        value_faults(&v, &sources, sheet.header.test_only, &mut |_| sound = false);
        if sound {
            *slot = v;
        } else {
            leave(by, &f.key, UNSOUND);
        }
    }
    (out, left)
}

const NO_PLACE: &str = "this version of the bye-law sheet has no such figure";
const BY_HAND: &str = "you corrected this value by hand, and that goes before an answer";
const UNSOUND: &str = "the figure does not fit the other figures of this sheet";
