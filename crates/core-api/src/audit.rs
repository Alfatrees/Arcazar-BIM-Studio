//! The entry point of the core's audit (B0.9, R17, R18), for the server only: a saved state
//! and its entries as the server stores them, given as they are, so that a fault in them is
//! reported and not refused.

use std::collections::BTreeSet;

use model::audit::{Audit, AuditInput, Earlier};
use model::{BranchId, ErrorCode, ModelError, ProjectId, Texts};
use serde::{Deserialize, Serialize};
use serde_json::Value;

use crate::shapes::BundleFiles;
use crate::{bundle_of, respond};

/// The format of the request and of the answer.
const FORMAT: u32 = 1;

/// What the server gives.
#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
struct Request {
    format: u32,
    project: ProjectId,
    option: BranchId,
    #[serde(default)]
    bundle: Option<BundleFiles>,
    #[serde(default)]
    saved_state: Option<Value>,
    #[serde(default)]
    entries: Vec<Value>,
    #[serde(default)]
    texts: Texts,
    #[serde(default)]
    earlier: Option<Before>,
    #[serde(default)]
    sequences: Option<Vec<u64>>,
    last: u64,
    #[serde(default)]
    library: Option<Box<core_rules::Sheet>>,
    #[serde(default)]
    scope: Option<BTreeSet<String>>,
}

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
struct Before {
    #[serde(default)]
    saved_state: Option<Value>,
    #[serde(default)]
    entries: Vec<Value>,
}

#[derive(Serialize)]
struct Answer {
    format: u32,
    #[serde(flatten)]
    audit: Audit,
}

fn invalid(what: impl std::fmt::Display) -> ModelError {
    ModelError::new(
        ErrorCode::InvalidArgument,
        format!("The audit request is not valid: {what}."),
    )
    .with_module_code("core.api.invalid_argument")
}

/// Takes out what an entry or a state stored before B0.14 T12 carries beside itself.
fn bare(mut v: Value, texts: &mut Texts) -> Value {
    if let Some(o) = v.as_object_mut() {
        o.remove("stacks");
        if let Some(t) = o
            .remove("texts")
            .and_then(|t| serde_json::from_value(t).ok())
        {
            texts.absorb(&t);
        }
    }
    v
}

/// Audits a branch as stored: see `core_model::audit`. Answer: `{format, sequence, checks,
/// counts, opens, restored}`, or `core.model.unreadable_state`, or
/// `core.api.invalid_argument` for a request that is not one.
#[must_use]
pub fn audit(request: &str) -> String {
    let run = || -> Result<Answer, ModelError> {
        let r: Request = serde_json::from_str(request).map_err(|e| {
            // The fault alone: where it stands depends on how the text is spaced.
            let said = e.to_string();
            invalid(said.split(" at line ").next().unwrap_or_default())
        })?;
        if r.format != FORMAT {
            return Err(invalid(format!("format {} is not {FORMAT}", r.format)));
        }
        let mut texts = r.texts;
        let mut all =
            |v: Vec<Value>| -> Vec<Value> { v.into_iter().map(|e| bare(e, &mut texts)).collect() };
        let entries = all(r.entries);
        let earlier = r.earlier.map(|e| Earlier {
            saved: e.saved_state.map(|s| all(vec![s]).remove(0)),
            entries: all(e.entries),
        });
        let saved = r.saved_state.map(|s| all(vec![s]).remove(0));
        let audit = model::audit::audit(AuditInput {
            project: r.project,
            branch: r.option,
            bundle: bundle_of(r.bundle)?,
            saved,
            entries,
            texts,
            earlier,
            sequences: r.sequences,
            last: r.last,
            library: r.library.map(|s| *s),
            scope: r.scope,
        })?;
        Ok(Answer {
            format: FORMAT,
            audit,
        })
    };
    respond(run())
}
