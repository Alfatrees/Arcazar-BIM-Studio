//! Levels of development (B0.11 module B2, `core.lod`): each element's target level, the
//! level it has reached, and one plain question for each missing property (R5, R18).
//!
//! The target is the element's own (`arc.target_lod`), else its kind's target at the
//! project's design phase (`arc.project.milestone`), else none. Without a phase, D1 is
//! assumed and said (D-089). Reached is the highest stage whose required properties are all
//! filled, cumulatively; computed values and agents' proposed values count, and proposed ones
//! are listed. A level never refuses a command: this module only reads.

use std::collections::BTreeMap;

use serde::{Deserialize, Serialize};
use serde_json::Value;

use crate::catalogue::Catalogue;
use crate::error::ModelError;
use crate::object::Body;
use crate::property::PropertyReading;
use crate::session::Session;

/// The design phase assumed before the project names one (D-089).
pub const ASSUMED_PHASE: &str = "D1";

/// Where an element's target level comes from.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "snake_case")]
pub enum TargetFrom {
    /// The element's own target, `arc.target_lod`.
    Own,
    /// Its kind's target at the project's design phase.
    Phase,
    /// Its kind's target at the assumed phase D1: the project names none yet.
    AssumedPhase,
}

/// One missing property, with its question.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct Missing {
    /// The property, such as `arc.fire_rating`.
    pub property: String,
    /// Its English label.
    pub label: String,
    /// The stage it is required from, such as `lod300`.
    pub stage: String,
    /// A value offered in the question; never filled in by itself.
    pub suggestion: Option<Value>,
    /// The question, such as "What is the fire resistance of Block A, in minutes? (needed
    /// for LOD 350)".
    pub question: String,
}

/// Why an element could not be assessed.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct Problem {
    /// The module code, such as `core.lod.unknown_kind`.
    pub code: String,
    /// What is wrong, in plain words.
    pub message: String,
}

/// One element's levels and questions.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct Readiness {
    /// `project`, `site` or the object's identity.
    pub element: String,
    /// Its kind.
    pub kind: String,
    /// Its name as a person reads it.
    pub name: String,
    /// False for a kind without levels (a sketch) or one the catalogue lacks.
    pub assessed: bool,
    /// The target stage, if any.
    pub target: Option<String>,
    /// Where the target comes from.
    pub target_from: Option<TargetFrom>,
    /// The highest stage reached; `None` below the first stage.
    pub reached: Option<String>,
    /// What the target still needs, in the catalogue's order, then the project's own.
    pub missing: Vec<Missing>,
    /// Properties holding an agent's value no person has confirmed.
    pub proposed: Vec<String>,
    /// Set when the element cannot be assessed (R18); every other element still is.
    pub problem: Option<Problem>,
}

/// The levels and questions of one element, or of every element (project, site, then the
/// objects in identity order), against catalogue `c`.
///
/// # Errors
///
/// `core.model.unknown_element` when `element` names no element. An element whose kind the
/// catalogue lacks is not an error: its row carries `core.lod.unknown_kind`.
pub fn readiness(
    s: &Session,
    c: &Catalogue,
    element: Option<&str>,
) -> Result<Vec<Readiness>, ModelError> {
    let names: Vec<String> = match element {
        Some(e) => vec![e.to_string()],
        None => ["project", "site"]
            .into_iter()
            .map(str::to_string)
            .chain(s.model().objects.keys().map(|id| id.as_str().to_string()))
            .collect(),
    };
    let readings = |e: &str| s.properties(e);
    let phase = readings("project")?
        .into_iter()
        .find(|r| r.id == crate::property::MILESTONE)
        .and_then(|r| r.value.as_str().map(str::to_string));
    let numbers = numbers(s);
    names
        .iter()
        .map(|e| Ok(assess(s, c, e, &readings(e)?, phase.as_deref(), &numbers)))
        .collect()
}

/// Each object's number among the objects of its kind, in identity order, counted once per
/// `readiness` call (B0.18 R29).
fn numbers(s: &Session) -> BTreeMap<&crate::ObjectId, usize> {
    let mut counts: BTreeMap<&'static str, usize> = BTreeMap::new();
    s.model()
        .objects
        .iter()
        .map(|(id, o)| {
            let n = counts.entry(o.body.kind()).or_insert(0);
            *n += 1;
            (id, *n)
        })
        .collect()
}

fn filled(v: &Value) -> bool {
    !(v.is_null() || v.as_str().is_some_and(|t| t.trim().is_empty()))
}

/// The element's kind and the name a person reads.
fn kind_and_name(
    s: &Session,
    e: &str,
    readings: &[PropertyReading],
    numbers: &BTreeMap<&crate::ObjectId, usize>,
) -> (String, String) {
    match e {
        "project" => ("project".into(), "the project".into()),
        "site" => ("site".into(), "the site".into()),
        _ => {
            // Looked up by key, not searched: every row asks (early review of F, finding 8).
            let id = crate::ObjectId::parse(e).ok();
            let body: Option<&Body> = id
                .as_ref()
                .and_then(|id| s.model().objects.get(id))
                .map(|o| &o.body);
            let number = id.as_ref().and_then(|id| numbers.get(id)).copied();
            let kind = body.map_or("object", Body::kind).to_string();
            let name = readings
                .iter()
                .find(|r| r.id == "arc.name")
                .and_then(|r| r.value.as_str())
                .filter(|n| !n.trim().is_empty())
                .map_or_else(
                    || kind_and_number(&kind, number.unwrap_or(1)),
                    str::to_string,
                );
            (kind, name)
        }
    }
}

/// The name of an element that has none: its kind and its number among the elements of that
/// kind, in identity order, such as "Grid 2" (B0.18 R29); never a piece of its identity.
fn kind_and_number(kind: &str, number: usize) -> String {
    let mut word = kind.chars();
    let word = word.next().map_or_else(String::new, |c| {
        c.to_uppercase().chain(word).collect::<String>()
    });
    format!("{word} {number}")
}

fn assess(
    s: &Session,
    c: &Catalogue,
    e: &str,
    readings: &[PropertyReading],
    phase: Option<&str>,
    numbers: &BTreeMap<&crate::ObjectId, usize>,
) -> Readiness {
    let (kind, name) = kind_and_name(s, e, readings, numbers);
    let value = |id: &str| readings.iter().find(|r| r.id == id).map(|r| &r.value);
    let mut out = Readiness {
        element: e.to_string(),
        kind: kind.clone(),
        name: name.clone(),
        assessed: false,
        target: None,
        target_from: None,
        reached: None,
        missing: Vec::new(),
        proposed: Vec::new(),
        problem: None,
    };
    let Some(k) = c.kind(&kind) else {
        out.problem = Some(Problem {
            code: "core.lod.unknown_kind".into(),
            message: format!("{name}'s kind is not in this catalogue, so its level is unknown."),
        });
        return out;
    };
    if !k.levels {
        return out;
    }
    out.assessed = true;
    out.proposed = readings
        .iter()
        .filter(|r| r.given.as_ref().is_some_and(|g| g.proposed))
        .map(|r| r.id.clone())
        .collect();

    // The properties required at `stage`: the catalogue's (with the element's variants),
    // then the project's own.
    let required = |stage: &str| -> Vec<String> {
        let at = c.stage_index(stage);
        let mut ids: Vec<String> = c
            .required_for(&kind, stage, |p| {
                value(p).and_then(Value::as_str).map(str::to_string)
            })
            .into_iter()
            .map(str::to_string)
            .collect();
        for (id, d) in &s.model().definitions {
            let from = d.required_from.as_deref().and_then(|f| c.stage_index(f));
            if !d.retired
                && d.kinds.contains(&kind)
                && from.is_some_and(|f| at.is_some_and(|a| f <= a))
            {
                ids.push(id.clone());
            }
        }
        ids
    };
    let complete = |stage: &str| {
        required(stage)
            .iter()
            .all(|id| value(id).is_some_and(filled))
    };

    for stage in &c.stages {
        if !complete(stage) {
            break;
        }
        out.reached = Some(stage.clone());
    }

    let own = value("arc.target_lod")
        .and_then(Value::as_str)
        .filter(|_| k.uses("arc.target_lod"))
        .map(str::to_string);
    let (target, from) = match own {
        Some(t) => (Some(t), TargetFrom::Own),
        None => {
            let (p, from) = phase.map_or((ASSUMED_PHASE, TargetFrom::AssumedPhase), |p| {
                (p, TargetFrom::Phase)
            });
            let t = c
                .milestones
                .get(p)
                .and_then(|m| m.targets.get(&kind))
                .cloned();
            (t, from)
        }
    };
    let Some(target) = target else {
        return out;
    };
    out.target_from = Some(from);
    for id in required(&target) {
        if value(&id).is_some_and(filled) {
            continue;
        }
        let stage = c
            .stages
            .iter()
            .find(|st| required(st).contains(&id))
            .cloned()
            .unwrap_or_else(|| target.clone());
        let (label, data_type, unit, suggestion) = describe(s, c, &id);
        out.missing.push(Missing {
            question: question(&label, &data_type, unit.as_deref(), &name, &stage),
            property: id,
            label,
            stage,
            suggestion,
        });
    }
    out.target = Some(target);
    out
}

/// A property's label, type, unit and suggestion, from the catalogue or the project.
fn describe(
    s: &Session,
    c: &Catalogue,
    id: &str,
) -> (String, String, Option<String>, Option<Value>) {
    if let Some(d) = s.model().definitions.get(id) {
        return (d.label.clone(), d.data_type.clone(), d.unit.clone(), None);
    }
    c.property(id).map_or_else(
        || (id.to_string(), "text".to_string(), None, None),
        |p| {
            (
                p.label.clone(),
                p.data_type.clone(),
                p.unit.clone(),
                p.suggestion.clone(),
            )
        },
    )
}

/// "the brief" or "LOD 300".
fn stage_words(stage: &str) -> String {
    match stage.strip_prefix("lod") {
        Some(n) => format!("LOD {n}"),
        None => format!("the {stage}"),
    }
}

/// The unit as a question names it. Lengths and areas are left out: the answer field shows
/// them in the project's own units (`core.units`).
fn unit_words(unit: Option<&str>) -> Option<&str> {
    match unit? {
        "m" | "m2" | "m3" => None,
        "min" => Some("minutes"),
        "deg" => Some("degrees"),
        "lx" => Some("lux"),
        "kg" => Some("kilograms"),
        "l" => Some("litres"),
        other => Some(other),
    }
}

/// The label with its first letter in lower case, unless it begins an abbreviation (FAR).
fn lower_first(label: &str) -> String {
    let mut chars = label.chars();
    match (chars.next(), chars.next()) {
        (Some(a), Some(b)) if !b.is_uppercase() => {
            a.to_lowercase().chain(label.chars().skip(1)).collect()
        }
        _ => label.to_string(),
    }
}

/// The plain question for one missing property.
fn question(label: &str, data_type: &str, unit: Option<&str>, name: &str, stage: &str) -> String {
    let need = stage_words(stage);
    if data_type == "bool" {
        return format!("{label} for {name}: yes or no? (needed for {need})");
    }
    let unit = unit_words(unit).map_or(String::new(), |u| format!(", in {u}"));
    format!(
        "What is the {} of {name}{unit}? (needed for {need})",
        lower_first(label)
    )
}
