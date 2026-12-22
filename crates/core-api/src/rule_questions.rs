//! The rule questions of `core.rules` at the single entry point (B0.6 module D, R12): the same
//! inputs and outputs as `core.rules`, as JSON. Asked of an open project
//! ([`crate::Project::query`]), a question without a sheet takes the attached one, without a
//! site the project's own, and `rules.check` without blocks the project's counted objects.
//! Asked without a project ([`crate::rules`]), the sheet and the site are given. Errors carry
//! the `core.rules` codes unchanged as their module codes.

use model::{ErrorCode, Model, ModelError};
use serde_json::Value;

use crate::read_args;

/// The rule questions an open project answers, beside its other questions.
pub const ON_PROJECT: &[&str] = &[
    "rules.load",
    "rules.resolve",
    "rules.envelope",
    "rules.permissible",
    "rules.room_minimum",
    "rules.check",
    "rules.results",
    // Answered in `lib.rs`: they need the session's catalogue and units (B0.20).
    "rules.update_preview",
    "rules.governing",
    "rules.table",
];

/// The questions [`crate::rules`] answers without a project: the sheet questions, with the
/// sheet and site given, and the rule language's format-2 test packs.
pub const WITHOUT_PROJECT: &[&str] = &[
    "rules.load",
    "rules.resolve",
    "rules.envelope",
    "rules.permissible",
    "rules.room_minimum",
    "rules.check",
    "rules.evaluate",
    "rules.run_tests",
    "rules.place",
    "rules.table",
];

use crate::shapes::{LoadArgs, PackArgs, PlaceArgs, SheetArgs};

/// The arguments of a question that takes none: `{}`.
#[derive(serde::Deserialize)]
#[serde(deny_unknown_fields)]
pub(crate) struct NoArgs {}

fn rule_error(e: &core_rules::RuleError) -> ModelError {
    model::rules::model_error(e)
}

/// The first fault of a list, the others named after it, so no fault is hidden.
fn faults_error(faults: &[core_rules::RuleError]) -> ModelError {
    let message = faults
        .iter()
        .map(|f| f.message.as_str())
        .collect::<Vec<_>>()
        .join("; ");
    let code = faults
        .first()
        .map_or("core.rules.sheet_invalid", |f| f.code.as_str());
    rule_error(&core_rules::RuleError {
        code: code.to_string(),
        message,
    })
}

fn missing(name: &str, what: &str) -> ModelError {
    ModelError::new(ErrorCode::InvalidArgument, format!("{name}: give {what}"))
        .with_module_code(crate::BAD_REQUEST)
}

fn to_json<T: serde::Serialize>(v: &T) -> Result<Value, ModelError> {
    serde_json::to_value(v)
        .map_err(|e| ModelError::new(ErrorCode::InvalidArgument, format!("answer: {e}")))
}

/// A sheet given as JSON, loaded and checked by `core.rules` like a sheet's text.
fn given_sheet(v: &Value) -> Result<core_rules::Sheet, ModelError> {
    core_rules::load(&v.to_string()).map_err(|f| faults_error(&f))
}

/// `rules.update_preview`: what the sheet given would change, in the project's units.
pub(crate) fn update_preview(session: &model::Session, a: &Value) -> Result<Value, ModelError> {
    let name = "rules.update_preview";
    let s: SheetArgs = read_args(name, a)?;
    let new = given_sheet(
        &s.sheet
            .ok_or_else(|| missing(name, "the other version's sheet"))?,
    )?;
    to_json(&crate::governing::changes(session, &new).map_err(|e| rule_error(&e))?)
}

/// Answers one rule question. `project` is the open project's model, or none.
pub(crate) fn answer(name: &str, a: &Value, project: Option<&Model>) -> Result<Value, ModelError> {
    let listed = if project.is_some() {
        ON_PROJECT
    } else {
        WITHOUT_PROJECT
    };
    if !listed.contains(&name) {
        return Err(ModelError::new(
            ErrorCode::InvalidArgument,
            format!("no rule question named {name:?}; ask {}", listed.join(", ")),
        )
        .with_module_code(crate::BAD_REQUEST));
    }
    match name {
        "rules.load" => {
            let l: LoadArgs = read_args(name, a)?;
            let sheet = core_rules::load(&l.text).map_err(|f| faults_error(&f))?;
            return to_json(&sheet);
        }
        "rules.evaluate" | "rules.run_tests" => {
            let p: PackArgs = read_args(name, a)?;
            let pack = core_rules::language::load_pack(&p.pack.to_string())
                .map_err(|f| faults_error(&f))?;
            return if name == "rules.evaluate" {
                to_json(&core_rules::language::evaluate(&pack, &p.facts))
            } else {
                to_json(&core_rules::language::run_tests(&pack))
            };
        }
        "rules.place" => {
            let p: PlaceArgs = read_args(name, a)?;
            let found = core_rules::place::place(&p.places, p.latitude, p.longitude);
            return to_json(&found.map_err(|e| rule_error(&e))?);
        }
        "rules.results" => {
            let m = project.ok_or_else(|| missing(name, "an open project"))?;
            // Review finding 5: no arguments, and any given are refused.
            let _: NoArgs = read_args(name, a)?;
            return to_json(&model::rules::results(m).map_err(|e| rule_error(&e))?);
        }
        _ => {}
    }
    let s: SheetArgs = read_args(name, a)?;
    let attached = || -> Result<core_rules::Sheet, ModelError> {
        project
            .and_then(|m| m.project.rules.as_ref())
            .and_then(|r| r.attached.as_ref())
            .map(|at| at.sheet.clone())
            .ok_or_else(|| rule_error(&core_rules::RuleError::no_sheet()))
    };
    let sheet = match &s.sheet {
        Some(v) => given_sheet(v)?,
        None if project.is_some() => attached()?,
        None => return Err(missing(name, "the sheet")),
    };
    if name == "rules.table" {
        return to_json(&crate::governing::table(&sheet, &crate::governing::LAW));
    }
    if name == "rules.room_minimum" {
        let id = s
            .minimum
            .ok_or_else(|| missing(name, "the minimum identifier"))?;
        return to_json(&core_rules::room_minimum(&sheet, &id));
    }
    // Review finding 1: the project's blocks only for `rules.check`, and taken without
    // building the project's site, so a question that gives its own site needs no plot.
    let site = match s.site {
        Some(site) => site,
        None => {
            let m = project.ok_or_else(|| missing(name, "the site"))?;
            model::rules::inputs(m).map_err(|e| rule_error(&e))?.0
        }
    };
    let blocks = match (s.blocks, project, s.moving) {
        (Some(_), _, Some(_)) => return Err(missing(name, "blocks or moving, not both")),
        (Some(given), _, None) => given,
        (None, Some(m), Some(mv)) if name == "rules.check" => {
            let t = mv.affine;
            model::rules::blocks_moved(m, &mv.object, [t.a, t.b, t.c, t.d, t.e, t.f])?
        }
        (None, Some(m), None) if name == "rules.check" => model::rules::blocks(m),
        (None, _, Some(_)) => {
            return Err(missing(name, "moving only for rules.check on a project"));
        }
        (None, _, None) => Vec::new(),
    };
    match name {
        "rules.resolve" => {
            let key = s.key.ok_or_else(|| missing(name, "the key"))?;
            to_json(&core_rules::resolve(&sheet, &site, &key))
        }
        "rules.envelope" => {
            to_json(&core_rules::envelope(&sheet, &site).map_err(|e| rule_error(&e))?)
        }
        "rules.permissible" => to_json(&core_rules::permissible(&sheet, &site)),
        _ => to_json(&core_rules::check(&sheet, &site, &blocks)),
    }
}
