//! The single entry point of the core (D6). The browser, the Python server and the command
//! line reach the model only through this crate, and all three call it the same way:
//! every call takes JSON text and returns JSON text, `{"ok": <answer>}` or
//! `{"error": {"code": <code>, "message": <text>}}`. The shapes are in [`shapes`].
//!
//! Nothing here reads a clock, a file or the network: callers supply the time and the
//! saved state, and store what is returned.

#[cfg(feature = "schema")]
pub mod schema;
pub mod shapes;

use model::{ErrorCode, ModelError, OptionRecord, SavedState, Session};
use serde::Serialize;
use serde::de::DeserializeOwned;
use serde_json::{Value, json};

use crate::shapes::{
    ApplyAnswer, ApplyRequest, BranchAnswer, BranchRequest, ChildInfo, HistoryArgs, IdArgs,
    ObjectAnswer, OpenAnswer, OpenRequest, OptionsAnswer, QueryRequest, Recomputed, ScriptAnswer,
    ScriptRequest, ScriptStep, StepRequest,
};

/// The most history entries one `history` query returns.
pub const HISTORY_LIMIT: u64 = 1000;

/// An error as it crosses the boundary.
fn error_json(e: &ModelError) -> String {
    model::canonical(&json!({"error": {"code": e.code.as_str(), "message": e.message}}))
}

fn ok_json<T: Serialize>(answer: &T) -> String {
    match serde_json::to_value(answer) {
        Ok(v) => model::canonical(&json!({ "ok": v })),
        Err(e) => error_json(&ModelError::new(
            ErrorCode::InvalidArgument,
            format!("answer could not be written: {e}"),
        )),
    }
}

fn respond<T: Serialize>(r: Result<T, ModelError>) -> String {
    match r {
        Ok(a) => ok_json(&a),
        Err(e) => error_json(&e),
    }
}

fn read<T: DeserializeOwned>(what: &str, text: &str) -> Result<T, ModelError> {
    serde_json::from_str(text)
        .map_err(|e| ModelError::new(ErrorCode::InvalidArgument, format!("{what}: {e}")))
}

fn applied(a: model::Applied) -> ApplyAnswer {
    ApplyAnswer {
        entry: a.entry,
        changed: a.changed,
        recomputed: a
            .recomputed
            .into_iter()
            .map(|(target, value)| Recomputed { target, value })
            .collect(),
        save_state_due: a.save_state_due,
    }
}

/// One open project option: a handle on the model.
#[derive(Debug, Clone)]
pub struct Project {
    session: Session,
    branches: Vec<OptionRecord>,
    opened: String,
}

impl Project {
    /// Opens a project option from an [`OpenRequest`]: its project and option, an optional
    /// saved state and the entries after it. The answer ([`OpenAnswer`]) is kept in
    /// [`Project::opened`]: the `upgrade` entries the caller must append, the last sequence
    /// and the state hash.
    ///
    /// # Errors
    ///
    /// The error JSON text when the request cannot be read or the history cannot be replayed.
    pub fn open(request: &str) -> Result<Self, String> {
        let open = || -> Result<(Session, OpenAnswer), ModelError> {
            let r: OpenRequest = read("open", request)?;
            let saved: Option<SavedState> = match r.saved_state {
                None => None,
                Some(v) => Some(serde_json::from_value(v).map_err(|e| {
                    ModelError::new(ErrorCode::InvalidArgument, format!("saved state: {e}"))
                })?),
            };
            let (session, upgrades) = Session::open(r.project, r.option, saved, r.entries)?;
            let answer = OpenAnswer {
                upgrades,
                sequence: session.sequence(),
                state_hash: session.state_hash(),
            };
            Ok((session, answer))
        };
        match open() {
            Ok((session, answer)) => Ok(Self {
                session,
                branches: Vec::new(),
                opened: ok_json(&answer),
            }),
            Err(e) => Err(error_json(&e)),
        }
    }

    /// The answer to the `open` call, as JSON text.
    #[must_use]
    pub fn opened(&self) -> String {
        self.opened.clone()
    }

    /// Applies one command, from an [`ApplyRequest`]. Answer: [`ApplyAnswer`].
    pub fn apply(&mut self, request: &str) -> String {
        respond(
            read::<ApplyRequest>("apply", request)
                .and_then(|r| self.session.apply(r.command, r.author, r.time).map(applied)),
        )
    }

    /// Undoes the last command still in effect, from a [`StepRequest`]. Answer: [`ApplyAnswer`].
    pub fn undo(&mut self, request: &str) -> String {
        respond(
            read::<StepRequest>("undo", request)
                .and_then(|r| self.session.undo(r.author, r.time).map(applied)),
        )
    }

    /// Redoes the last undone command, from a [`StepRequest`]. Answer: [`ApplyAnswer`].
    pub fn redo(&mut self, request: &str) -> String {
        respond(
            read::<StepRequest>("redo", request)
                .and_then(|r| self.session.redo(r.author, r.time).map(applied)),
        )
    }

    /// Answers a named question, from a [`QueryRequest`]: `object`, `children`,
    /// `site_totals`, `history` or `options`. Short answers only, never geometry in bulk.
    pub fn query(&self, request: &str) -> String {
        let answer = || -> Result<Value, ModelError> {
            let r: QueryRequest = read("query", request)?;
            let args = if r.args.is_null() {
                json!({})
            } else {
                r.args.clone()
            };
            let to = |v: Result<Value, serde_json::Error>| {
                v.map_err(|e| ModelError::new(ErrorCode::InvalidArgument, format!("answer: {e}")))
            };
            let parse = |v: &Value| -> Result<IdArgs, ModelError> {
                serde_json::from_value(v.clone()).map_err(|e| {
                    ModelError::new(ErrorCode::InvalidArgument, format!("{}: {e}", r.name))
                })
            };
            match r.name.as_str() {
                "object" => {
                    let id = parse(&args)?.id;
                    let m = self.session.model();
                    let key = model::Id::parse(&id)?;
                    let o = m.objects.get(&key).ok_or_else(|| {
                        ModelError::new(ErrorCode::UnknownIdentity, format!("no object {id}"))
                    })?;
                    let info = self.session.object(&id).ok_or_else(|| {
                        ModelError::new(ErrorCode::UnknownIdentity, format!("no object {id}"))
                    })?;
                    to(serde_json::to_value(ObjectAnswer {
                        id: info.id,
                        kind: info.kind,
                        parent: info.parent,
                        parameters: serde_json::to_value(o).map_err(|e| {
                            ModelError::new(ErrorCode::InvalidArgument, format!("object {id}: {e}"))
                        })?,
                        values: self.session.values(&id).into_iter().collect(),
                    }))
                }
                "children" => {
                    let id = parse(&args)?.id;
                    if id != model::SITE && self.session.object(&id).is_none() {
                        return Err(ModelError::new(
                            ErrorCode::UnknownIdentity,
                            format!("no object {id}"),
                        ));
                    }
                    let kids: Vec<ChildInfo> = self
                        .session
                        .objects()
                        .into_iter()
                        .filter(|o| o.parent == id)
                        .map(|o| ChildInfo {
                            id: o.id,
                            kind: o.kind,
                            shape: o.shape,
                        })
                        .collect();
                    to(serde_json::to_value(kids))
                }
                "site_totals" => to(serde_json::to_value(
                    self.session
                        .values(model::SITE)
                        .into_iter()
                        .collect::<std::collections::BTreeMap<_, _>>(),
                )),
                "history" => {
                    let h: HistoryArgs = serde_json::from_value(args.clone()).map_err(|e| {
                        ModelError::new(ErrorCode::InvalidArgument, format!("history: {e}"))
                    })?;
                    let limit = h.limit.unwrap_or(100).min(HISTORY_LIMIT);
                    let from = h.from.unwrap_or(1);
                    let list: Vec<&model::Entry> = self
                        .session
                        .history()
                        .iter()
                        .filter(|e| e.sequence >= from)
                        .take(usize::try_from(limit).unwrap_or(usize::MAX))
                        .collect();
                    to(serde_json::to_value(list))
                }
                "options" => to(serde_json::to_value(OptionsAnswer {
                    option: self.session.option().clone(),
                    branches: self.branches.clone(),
                })),
                other => Err(ModelError::new(
                    ErrorCode::InvalidArgument,
                    format!(
                        "no question named {other:?}; ask object, children, site_totals, history or options"
                    ),
                )),
            }
        };
        respond(answer())
    }

    /// SHA-256 of the canonical form of the model, as 64 hex digits.
    #[must_use]
    pub fn state_hash(&self) -> String {
        self.session.state_hash()
    }

    /// A saved state of the present model. Answer: the saved state, opaque to the caller.
    #[must_use]
    pub fn save_state(&self) -> String {
        ok_json(&self.session.save_state())
    }

    /// A new option starting from the present state, from a [`BranchRequest`]. Answer:
    /// [`BranchAnswer`], with the new option's first saved state.
    pub fn branch(&mut self, request: &str) -> String {
        let r = read::<BranchRequest>("branch", request)
            .and_then(|r| self.session.branch(r.option, &r.name));
        match r {
            Ok((record, state)) => {
                self.branches.push(record.clone());
                match serde_json::to_value(&state) {
                    Ok(saved_state) => ok_json(&BranchAnswer {
                        option: record,
                        saved_state,
                    }),
                    Err(e) => error_json(&ModelError::new(
                        ErrorCode::InvalidArgument,
                        format!("saved state: {e}"),
                    )),
                }
            }
            Err(e) => error_json(&e),
        }
    }
}

/// Runs a command script ([`ScriptRequest`], the form of `tests/model/script-500.json`) on an
/// empty model and answers with the step count and the state hash ([`ScriptAnswer`]). Used
/// by check V7 to compare the native, browser and Python builds.
#[must_use]
pub fn run_script(request: &str) -> String {
    let run = || -> Result<ScriptAnswer, ModelError> {
        let r: ScriptRequest = read("script", request)?;
        let id = |s: &str| model::Id::parse(s);
        let mut session = Session::new(
            id("0193d000000070008000000000000001")?,
            id("0193d000000070008000000000000002")?,
        );
        for (i, step) in r.steps.iter().enumerate() {
            let k = i64::try_from(i).unwrap_or(i64::MAX);
            let time = r.time_start.saturating_add(r.time_step.saturating_mul(k));
            let author = r.author.clone();
            let at =
                |e: ModelError| ModelError::new(e.code, format!("step {}: {}", i + 1, e.message));
            match step {
                ScriptStep::Apply { command } => {
                    session.apply(command.clone(), author, time).map_err(at)?
                }
                ScriptStep::Undo => session.undo(author, time).map_err(at)?,
                ScriptStep::Redo => session.redo(author, time).map_err(at)?,
            };
        }
        Ok(ScriptAnswer {
            steps: r.steps.len() as u64,
            state_hash: session.state_hash(),
        })
    };
    respond(run())
}
