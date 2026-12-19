//! The authority (B0.14, D-116 item 5, D-133; plan 15 § 6.3 rule 3).
//!
//! Orders the commands of one project: it checks a command's version, its base and the
//! head the caller read, then has the session validate and apply it, so the change set comes
//! back for the host to write at the next sequence. A pure library: no file, network or
//! database input or output. What it asks of its host (the predecessor asserted on insert,
//! one transaction, effects after commit) is the host's to keep (`server.app`,
//! `server.projects`).

use std::collections::BTreeSet;

use core_model::{
    Applied, BranchId, Context, ErrorCode, ModelError, ObjectId, RawCommand, Session,
};
use serde_json::{Value, json};

/// The head the caller read: the branch, its epoch and the sequence of its last entry.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Head {
    /// The branch (option) the command is for.
    pub branch: BranchId,
    /// Its epoch, from 1.
    pub epoch: u64,
    /// The sequence of its last entry; 0 for none.
    pub sequence: u64,
}

/// An accepted command: the change set to write at `sequence` on `branch`.
#[derive(Debug, Clone)]
pub struct Submitted {
    /// The branch it is written on.
    pub branch: BranchId,
    /// The epoch.
    pub epoch: u64,
    /// The sequence to write it at: the head's plus one, or the first sending's for a
    /// resend.
    pub sequence: u64,
    /// The session's result: the entry with its change set, and what changed.
    pub applied: Applied,
}

const STALE: &str = "This change was made on an older state and cannot be applied as it is";

fn stale(why: &str) -> ModelError {
    ModelError::new(ErrorCode::InvalidArgument, format!("{STALE}: {why}"))
        .with_module_code("core.authority.stale_base")
}

fn version() -> ModelError {
    ModelError::new(
        ErrorCode::UnsupportedFormatVersion,
        "This command's version is newer than this engine, or older with no upgrade step",
    )
    .with_module_code("core.authority.version")
}

/// Submits `command`, made on the base `ctx` carries, to `session`, whose head the caller
/// read as `head`.
///
/// In order: a resend of a client identity already accepted returns its first result; the
/// head must be the session's; the command's version must be one the engine reads; the
/// base must be in the session's epoch and no later than its head. The elements the command
/// touches are those its arguments name and those its change set on the current state
/// holds; if one has changed since the base, a command the registry declares rebasable is
/// validated again against the current state, and any other is refused. Nothing is changed
/// by a refusal.
///
/// # Errors
///
/// - `core.authority.stale_base`: the head is not the session's; the base is missing, in
///   another epoch or after the head; or a command not rebasable touches an element changed
///   since its base (the detail lists the conflicting change sets as `{"conflicts": [..]}`).
/// - `core.authority.version`: a version newer than the engine's, or older with no upgrade
///   step.
/// - Otherwise the session's own refusal of the command.
pub fn submit(
    session: &mut Session,
    head: &Head,
    command: RawCommand,
    ctx: &Context,
) -> Result<Submitted, ModelError> {
    let submitted = |s: &Session, applied: Applied| Submitted {
        branch: s.option().clone(),
        epoch: s.epoch(),
        sequence: applied.entry.sequence,
        applied,
    };
    if let Some(first) = session.resent(&command, ctx)? {
        return Ok(submitted(session, first));
    }
    if head.branch != *session.option()
        || head.epoch != session.epoch()
        || head.sequence != session.sequence()
    {
        return Err(stale(
            "the state it was read from is not the project's latest; reload the project",
        ));
    }
    let current = session
        .registry()
        .current_version(&command.name)
        .ok_or_else(|| {
            ModelError::new(
                ErrorCode::UnknownCommand,
                format!("no command named {:?}", command.name),
            )
        })?;
    if command.version == 0 || command.version > current {
        return Err(version());
    }
    // An older version with no upgrade step is a version fault too, whatever the base.
    if let Err(e) = session.registry().read(&command)
        && e.code == ErrorCode::UnsupportedFormatVersion
    {
        return Err(version());
    }
    let base = ctx
        .made_on()
        .ok_or_else(|| stale("it does not say which state it was made on"))?;
    if base.epoch != session.epoch() || base.sequence > session.sequence() {
        return Err(stale("it was made on a state this project no longer has"));
    }
    let plan = session.plan(&command, ctx.author());
    if let Err(e) = &plan
        && e.code == ErrorCode::UnsupportedFormatVersion
    {
        return Err(version());
    }
    if base.sequence < session.sequence()
        && !session.registry().rebasable(&command.name, command.version)
    {
        // What changed since the base is read from the stored change sets the session
        // holds; a base older than those cannot be judged.
        let held_from = session
            .history()
            .first()
            .map_or(session.sequence() + 1, |e| e.sequence);
        if base.sequence + 1 < held_from {
            return Err(stale(
                "it was made on a state older than the changes this session holds; reload \
                 and make it again",
            ));
        }
        // Touched: what the arguments name, and what the change set on the current state
        // holds. A command refused on the current state is judged by its arguments alone.
        let mut touched = named(&command.args);
        if let Ok(change) = &plan {
            touched.extend(change.objects.iter().map(|o| o.id.as_str().to_string()));
            if change.project.is_some() || change.definitions.is_some() {
                touched.insert("project".to_string());
            }
            if change.site.is_some() {
                touched.insert("site".to_string());
            }
        }
        let conflicts = conflicts(session, base.sequence, &touched);
        if !conflicts.is_empty() {
            let list = conflicts
                .iter()
                .map(u64::to_string)
                .collect::<Vec<_>>()
                .join(", ");
            let which = if conflicts.len() == 1 {
                "change set"
            } else {
                "change sets"
            };
            return Err(
                stale(&format!("{which} {list} changed what it touches since"))
                    .with_detail(json!({ "conflicts": conflicts })),
            );
        }
    }
    plan?;
    let applied = session.apply(command, ctx)?;
    Ok(submitted(session, applied))
}

/// The identities an argument value names, at any depth, with `project` and `site` where
/// they are named as elements.
fn named(v: &Value) -> BTreeSet<String> {
    let mut out = BTreeSet::new();
    let mut stack = vec![v];
    while let Some(v) = stack.pop() {
        match v {
            // An identity, or the project or the site named as an element.
            Value::String(s) if ObjectId::parse(s).is_ok() || s == "project" || s == "site" => {
                out.insert(s.clone());
            }
            Value::Array(a) => stack.extend(a),
            Value::Object(o) => stack.extend(o.values()),
            _ => {}
        }
    }
    out
}

/// The sequences of the entries after `base` whose stored change set changed one of
/// `touched`, in order: an object it adds, changes or removes; `project` for a change to
/// the project or its definitions; `site` for a change to the site. A value only
/// recomputed is not a change of what a command touches.
fn conflicts(session: &Session, base: u64, touched: &BTreeSet<String>) -> Vec<u64> {
    let has = |k: &str| touched.contains(k);
    session
        .history()
        .iter()
        .filter(|e| e.sequence > base)
        .filter(|e| {
            let c = &e.change;
            let set = |k: &str| c.get(k).is_some_and(|v| !v.is_null());
            let objects = c.get("objects").and_then(Value::as_array);
            objects.is_some_and(|a| {
                a.iter()
                    .any(|o| o.get("id").and_then(Value::as_str).is_some_and(&has))
            }) || (has("project") && (set("project") || set("definitions")))
                || (has("site") && set("site"))
        })
        .map(|e| e.sequence)
        .collect()
}
