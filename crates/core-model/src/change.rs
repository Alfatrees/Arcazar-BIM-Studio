//! Change sets: the records a command touched, before and after. Applying one forward
//! gives the command's effect; applying it backward undoes it exactly (D-030 item 5).

use std::collections::BTreeMap;

use serde::{Deserialize, Serialize};

use crate::id::ObjectId;
use crate::object::{Model, Object, ProjectDef, ProjectInfo, SiteInfo};

/// One object before and after. `None` before means added; `None` after means deleted.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct ObjectChange {
    /// The object.
    pub id: ObjectId,
    /// Its record before.
    pub before: Option<Object>,
    /// Its record after.
    pub after: Option<Object>,
}

/// Everything one command changed.
#[derive(Debug, Clone, PartialEq, Default, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct Change {
    /// The project's parameters, before and after.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub project: Option<(ProjectInfo, ProjectInfo)>,
    /// The site's parameters, before and after.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub site: Option<(SiteInfo, SiteInfo)>,
    /// Objects, in the order they were touched.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub objects: Vec<ObjectChange>,
    /// Identities this command adds to the used set. They stay used after an undo.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub added: Vec<ObjectId>,
    /// The project's own property definitions, before and after (B0.11, D-088).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub definitions: Option<(BTreeMap<String, ProjectDef>, BTreeMap<String, ProjectDef>)>,
    /// The version each element it touches had before it: the sequence of that element's
    /// last change, 0 for one not changed before (B0.14). Not written when empty.
    #[serde(default, skip_serializing_if = "BTreeMap::is_empty")]
    pub versions: BTreeMap<String, u64>,
}

impl Change {
    pub(crate) fn project(before: ProjectInfo, after: ProjectInfo) -> Self {
        Self {
            project: Some((before, after)),
            ..Self::default()
        }
    }

    pub(crate) fn site(before: SiteInfo, after: SiteInfo) -> Self {
        Self {
            site: Some((before, after)),
            ..Self::default()
        }
    }

    pub(crate) fn object(c: ObjectChange) -> Self {
        Self {
            objects: vec![c],
            ..Self::default()
        }
    }

    pub(crate) fn objects(objects: Vec<ObjectChange>) -> Self {
        Self {
            objects,
            ..Self::default()
        }
    }

    pub(crate) fn replace(id: &ObjectId, before: &Object, after: Object) -> Self {
        Self::object(ObjectChange {
            id: id.clone(),
            before: Some(before.clone()),
            after: Some(after),
        })
    }

    pub(crate) fn with_added(mut self, id: ObjectId) -> Self {
        self.added.push(id);
        self
    }

    /// Applies the change to `m`: forward gives the after records, backward the before.
    pub fn apply(&self, m: &mut Model, forward: bool) {
        if let Some((b, a)) = &self.project {
            m.project = if forward { a.clone() } else { b.clone() };
        }
        if let Some((b, a)) = &self.site {
            m.site = if forward { a.clone() } else { b.clone() };
        }
        if let Some((b, a)) = &self.definitions {
            m.definitions = if forward { a.clone() } else { b.clone() };
        }
        // Backward in reverse order, so a subtree comes back parents first either way.
        let order: Box<dyn Iterator<Item = &ObjectChange>> = if forward {
            Box::new(self.objects.iter())
        } else {
            Box::new(self.objects.iter().rev())
        };
        for c in order {
            let rec = if forward { &c.after } else { &c.before };
            match rec {
                Some(o) => {
                    m.objects.insert(c.id.clone(), o.clone());
                }
                None => {
                    m.objects.remove(&c.id);
                }
            }
        }
        m.used.extend(self.added.iter().cloned());
    }

    /// The names of what changed: `project`, `site`, then object identities.
    #[must_use]
    pub fn changed(&self) -> Vec<String> {
        let mut out = Vec::new();
        if self.project.is_some() || self.definitions.is_some() {
            out.push("project".to_string());
        }
        if self.site.is_some() {
            out.push("site".to_string());
        }
        out.extend(self.objects.iter().map(|c| c.id.as_str().to_string()));
        out
    }
}
