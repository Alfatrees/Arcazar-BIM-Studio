//! The bridge for hosts that keep no texts and no undo steps yet (B0.14 T9, removed in
//! T11–T13).
//!
//! The new model holds each free text by reference and keeps undo outside saved states:
//! the host keeps the texts and the undo steps and hands them back on opening. Today's
//! server and browser keep neither, but they store every history entry and every saved
//! state as they are given and hand them back. So, until they keep texts and undo steps
//! themselves, each entry handed out carries the texts its command wrote and what it did to
//! its author's undo steps, and each saved state carries the option's texts and undo steps;
//! opening takes them out again before the model sees the entry or the saved state. The
//! model, its saved states and its fingerprints are untouched.

use model::{
    Author, Entry, ErrorCode, ModelError, SavedState, Session, StackEffect, Stacks, Texts,
};
use serde_json::Value;

/// The key of the texts an entry or a saved state carries.
const TEXTS: &str = "texts";
/// The key of the undo steps (an entry's effect, a saved state's stacks).
const STACKS: &str = "stacks";
/// The key of a saved state's latest author: whose steps `steps` answers when no actor is
/// named.
const AUTHOR: &str = "author";

fn bad(what: &str, e: &serde_json::Error) -> ModelError {
    ModelError::new(ErrorCode::InvalidArgument, format!("{what}: {e}"))
        .with_module_code(crate::BAD_REQUEST)
}

/// A saved state as handed out: the state, with the session's texts, every actor's undo
/// steps and the latest author.
///
/// # Errors
///
/// `InvalidArgument` if the state cannot be written.
pub fn saved_out(
    state: &SavedState,
    texts: &Texts,
    stacks: &Stacks,
    latest: Option<&Author>,
) -> Result<Value, ModelError> {
    let mut v = serde_json::to_value(state).map_err(|e| bad("saved state", &e))?;
    v[TEXTS] = serde_json::to_value(texts).map_err(|e| bad("texts", &e))?;
    v[STACKS] = serde_json::to_value(stacks).map_err(|e| bad("stacks", &e))?;
    if let Some(a) = latest {
        v[AUTHOR] = serde_json::to_value(a).map_err(|e| bad("author", &e))?;
    }
    Ok(v)
}

/// Takes `key` out of an object, if there.
fn take(v: &mut Value, key: &str) -> Option<Value> {
    v.as_object_mut().and_then(|o| o.remove(key))
}

/// What an open request holds, with the bridge's texts and undo steps taken out.
pub struct Opened {
    /// The saved state.
    pub saved: Option<SavedState>,
    /// The entries after it.
    pub entries: Vec<Entry>,
    /// The texts: the request's, then the saved state's, then each entry's.
    pub texts: Texts,
    /// The undo steps: the request's, or else the saved state's, then each entry's effect.
    pub stacks: Stacks,
    /// The latest author: the last entry's, or else the saved state's.
    pub latest: Option<Author>,
}

/// Reads a saved state and entries as handed out, with any texts and undo steps they
/// carry, over the request's own `texts` and `stacks`.
///
/// # Errors
///
/// `InvalidArgument` (`core.api.bad_request`) if the saved state or an entry cannot be read.
pub fn opened(
    saved: Option<Value>,
    entries: Vec<Value>,
    mut texts: Texts,
    stacks: Stacks,
) -> Result<Opened, ModelError> {
    let given = stacks != Stacks::default();
    let mut stacks = stacks;
    let mut latest = None;
    let saved = match saved {
        None => None,
        Some(mut v) => {
            if let Some(a) = take(&mut v, AUTHOR) {
                latest = Some(serde_json::from_value(a).map_err(|e| bad("author", &e))?);
            }
            if let Some(t) = take(&mut v, TEXTS) {
                texts.absorb(&serde_json::from_value(t).map_err(|e| bad("texts", &e))?);
            }
            if let Some(s) = take(&mut v, STACKS)
                && !given
            {
                stacks = serde_json::from_value(s).map_err(|e| bad("stacks", &e))?;
            }
            Some(serde_json::from_value(v).map_err(|e| bad("saved state", &e))?)
        }
    };
    let mut read = Vec::with_capacity(entries.len());
    for mut v in entries {
        if let Some(t) = take(&mut v, TEXTS) {
            texts.absorb(&serde_json::from_value(t).map_err(|e| bad("texts", &e))?);
        }
        if let Some(s) = take(&mut v, STACKS)
            && !given
        {
            let effect: StackEffect = serde_json::from_value(s).map_err(|e| bad("stacks", &e))?;
            stacks.absorb(&effect);
        }
        let entry: Entry = serde_json::from_value(v).map_err(|e| bad("entry", &e))?;
        latest = Some(entry.author.clone());
        read.push(entry);
    }
    Ok(Opened {
        saved,
        entries: read,
        texts,
        stacks,
        latest,
    })
}

/// The session's saved state as handed out, with the latest author.
///
/// # Errors
///
/// `InvalidArgument` if the state cannot be written.
pub fn save_state(s: &Session, latest: Option<&Author>) -> Result<Value, ModelError> {
    saved_out(&s.save_state(), s.texts(), s.stacks(), latest)
}
