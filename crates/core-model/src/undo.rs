//! Undo and redo as validated changes (B0.14, R28; architecture 6.3 rule 4).
//!
//! An undo takes the branch's latest step back only where the model still holds the value
//! the step gave it, and a redo puts it back only where the model still holds the value from
//! before it. A value changed since is a conflict, and the whole undo or redo is refused
//! (D-134): with one pair of stacks per branch this happens only when the stacks handed back
//! are out of step with the history. Values are compared one by one, down to each field of a
//! record and each entry of a map; a list counts as one value.

use serde::Serialize;
use serde::de::DeserializeOwned;
use serde_json::{Map, Value};

use crate::change::{Change, ObjectChange};
use crate::id::ObjectId;
use crate::object::{Model, Parent};

/// A value the step would set that was changed since: the element it belongs to (`project`,
/// `site` or an identity).
#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct Conflict {
    pub(crate) element: String,
}

/// The change that takes `step` back (`forward` false) or puts it back (`forward` true) on
/// the model as it is now. Any value changed since is a conflict, as is a record the step
/// made, removed or replaced that was changed since: taking it back would lose that change.
pub(crate) fn merged(m: &Model, step: &Change, forward: bool) -> Result<Change, Conflict> {
    let mut out = Change::default();
    let conflict = |element: &str| Conflict {
        element: element.to_string(),
    };
    if let Some((b, a)) = &step.project {
        let (from, to) = ends(forward, b, a);
        if let Some(n) = merge_record(&m.project, from, to).map_err(|()| conflict("project"))? {
            out.project = Some((m.project.clone(), n));
        }
    }
    if let Some((b, a)) = &step.site {
        let (from, to) = ends(forward, b, a);
        if let Some(n) = merge_record(&m.site, from, to).map_err(|()| conflict("site"))? {
            out.site = Some((m.site.clone(), n));
        }
    }
    if let Some((b, a)) = &step.definitions {
        let (from, to) = ends(forward, b, a);
        if &m.definitions == from {
            out.definitions = Some((m.definitions.clone(), to.clone()));
        } else if &m.definitions != to {
            return Err(conflict("project"));
        }
    }
    let order: Box<dyn Iterator<Item = &ObjectChange>> = if forward {
        Box::new(step.objects.iter())
    } else {
        Box::new(step.objects.iter().rev())
    };
    for c in order {
        let (from, to) = ends(forward, &c.before, &c.after);
        let now = m.objects.get(&c.id);
        let next = match (from, to, now) {
            // Nothing to do: it is already as the step would leave it.
            (_, None, None) => continue,
            (_, Some(t), Some(n)) if t == n => continue,
            // It holds the step's starting record: replace it whole.
            (Some(f), _, Some(n)) if f == n => to.clone(),
            (None, Some(_), None) => to.clone(),
            // Both sides are records and it changed since: merge value by value.
            (Some(f), Some(t), Some(n)) => {
                match merge_record(n, f, t).map_err(|()| conflict(c.id.as_str()))? {
                    Some(x) => Some(x),
                    None => continue,
                }
            }
            // Made, removed or replaced, and changed by someone since.
            _ => return Err(conflict(c.id.as_str())),
        };
        out.objects.push(ObjectChange {
            id: c.id.clone(),
            before: now.cloned(),
            after: next,
        });
    }
    Ok(out)
}

fn ends<T>(forward: bool, before: T, after: T) -> (T, T) {
    if forward {
        (before, after)
    } else {
        (after, before)
    }
}

/// `now` with every value that differs between `from` and `to` set to its `to` value,
/// where `now` still holds the `from` value. `Ok(None)` when nothing changes; `Err` when a
/// value changed since is met, or the result is not a record.
fn merge_record<T: Serialize + DeserializeOwned + PartialEq>(
    now: &T,
    from: &T,
    to: &T,
) -> Result<Option<T>, ()> {
    let (n, f, t) = (json(now)?, json(from)?, json(to)?);
    let mut met = false;
    let merged = merge(Some(&n), Some(&f), Some(&t), &mut met).unwrap_or(Value::Null);
    if met {
        return Err(());
    }
    if merged == n {
        return Ok(None);
    }
    serde_json::from_value(merged).map(Some).map_err(|_| ())
}

fn json<T: Serialize>(v: &T) -> Result<Value, ()> {
    serde_json::to_value(v).map_err(|_| ())
}

/// The three-way merge of one value; `None` is a value that is absent. Notes in `met` a
/// value that someone changed since.
fn merge(
    now: Option<&Value>,
    from: Option<&Value>,
    to: Option<&Value>,
    met: &mut bool,
) -> Option<Value> {
    if from == to || now == to {
        return now.cloned();
    }
    if now == from {
        return to.cloned();
    }
    if let (Some(Value::Object(n)), Some(Value::Object(f)), Some(Value::Object(t))) =
        (now, from, to)
    {
        let mut out: Map<String, Value> = n.clone();
        let keys: std::collections::BTreeSet<&String> = f.keys().chain(t.keys()).collect();
        for k in keys {
            match merge(n.get(k), f.get(k), t.get(k), met) {
                Some(v) => out.insert(k.clone(), v),
                None => out.remove(k),
            };
        }
        return Some(Value::Object(out));
    }
    *met = true;
    now.cloned()
}

/// An object the change leaves standing in a parent that does not exist: (the object, its
/// missing parent). A command could never leave such a model, so neither may an undo.
pub(crate) fn orphan(m: &Model, change: &Change) -> Option<(ObjectId, ObjectId)> {
    let gone: Vec<&ObjectId> = change
        .objects
        .iter()
        .filter(|c| c.after.is_none())
        .map(|c| &c.id)
        .collect();
    let lost = |p: &Parent| match p {
        Parent::Object(id) => !m.objects.contains_key(id),
        Parent::Site => false,
    };
    // A removed object's children, then each object the change made or changed.
    m.objects
        .iter()
        .find(|(_, o)| matches!(&o.parent, Parent::Object(p) if gone.contains(&p)))
        .or_else(|| {
            change
                .objects
                .iter()
                .filter_map(|c| c.after.as_ref().map(|o| (&c.id, o)))
                .find(|(_, o)| lost(&o.parent))
        })
        .and_then(|(id, o)| match &o.parent {
            Parent::Object(p) => Some((id.clone(), p.clone())),
            Parent::Site => None,
        })
}
