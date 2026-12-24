//! The marks of a saved state, written small (B0.9 R39, D-186): when each property of each
//! element last changed. Elements of one kind have the same properties, so each list of names is
//! written once and an element points to it.

use std::collections::BTreeMap;

use serde::de::Error as _;
use serde::{Deserialize, Deserializer, Serialize, Serializer};

/// The history position of the last change, by element, then by property.
pub(crate) type PropertyChangedAt = BTreeMap<String, BTreeMap<String, u64>>;

/// How the marks stand in a saved state of format 5.
#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub(crate) struct Marks {
    /// The lists of property names, each once.
    names: Vec<Vec<String>>,
    /// For each element, in pairs: the place of a list in `names`, and the history position at
    /// which all the properties of that list last changed.
    of: BTreeMap<String, Vec<u64>>,
}

/// The marks as format 5 writes them, or by element and property as format 4 did.
#[derive(Deserialize)]
#[serde(untagged)]
enum Either {
    Small(Marks),
    Spelled(PropertyChangedAt),
}

pub(crate) fn serialize<S: Serializer>(all: &PropertyChangedAt, s: S) -> Result<S::Ok, S::Error> {
    let mut places: BTreeMap<Vec<String>, u64> = BTreeMap::new();
    let mut names = Vec::new();
    let mut of = BTreeMap::new();
    for (element, properties) in all {
        let mut at: BTreeMap<u64, Vec<String>> = BTreeMap::new();
        for (name, sequence) in properties {
            at.entry(*sequence).or_default().push(name.clone());
        }
        let mut found = Vec::with_capacity(2 * at.len());
        for (sequence, list) in at {
            let place = *places.entry(list.clone()).or_insert_with(|| {
                names.push(list);
                names.len() as u64 - 1
            });
            found.extend([place, sequence]);
        }
        of.insert(element.clone(), found);
    }
    Marks { names, of }.serialize(s)
}

/// Puts back each element's last change where format 5 leaves it out: where it is that of the
/// newest of the element's own properties.
pub(crate) fn fill(changed: &mut BTreeMap<String, u64>, marks: &PropertyChangedAt) {
    for (element, at) in marks {
        if let Some(newest) = at.values().max() {
            changed.entry(element.clone()).or_insert(*newest);
        }
    }
}

pub(crate) fn deserialize<'de, D: Deserializer<'de>>(d: D) -> Result<PropertyChangedAt, D::Error> {
    let Marks { names, of } = match Either::deserialize(d)? {
        Either::Spelled(all) => return Ok(all),
        Either::Small(marks) => marks,
    };
    let mut all = PropertyChangedAt::new();
    for (element, lists) in of {
        let properties = all.entry(element).or_default();
        let mut seen = std::collections::BTreeSet::new();
        for pair in lists.chunks(2) {
            if !seen.insert(pair[0]) {
                return Err(D::Error::custom("the marks name one list twice"));
            }
            let (list, sequence) = usize::try_from(pair[0])
                .ok()
                .and_then(|place| Some((names.get(place)?, *pair.get(1)?)))
                .ok_or_else(|| D::Error::custom("the marks name a list that is not there"))?;
            properties.extend(list.iter().map(|name| (name.clone(), sequence)));
        }
    }
    Ok(all)
}
