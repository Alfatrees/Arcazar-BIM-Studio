//! The levels of a block (B0.18, R1 and R2): one level per floor, made in the same change
//! as the block by `block.add` and `sketch.promote` at version 2, and kept in step with the
//! block's floors, floor height and base level.
//!
//! A level's identity comes from its block's identity and its floor number, so a replay
//! gives the same identities: the first 32 hex digits of SHA-256 of `<block>/level/<i>`.
//! Floor *i* stands at base level + *i* × floor height, metres above the site datum, and is
//! named "Ground" for *i* = 0 and "Level *i*" above.

use crate::canon::sha256_hex;
use crate::change::{Change, ObjectChange};
use crate::command::add;
use crate::error::{ModelError, invalid};
use crate::id::ObjectId;
use crate::object::{Body, Model, Object, Parent, Props};

/// The identity of floor `floor`'s level of `block`.
fn level_id(block: &ObjectId, floor: u32) -> Result<ObjectId, ModelError> {
    let hex = sha256_hex(&format!("{}/level/{floor}", block.as_str()));
    ObjectId::parse(&hex[..32])
}

/// The name of floor `floor`'s level.
fn level_name(floor: u32) -> String {
    if floor == 0 {
        "Ground".to_string()
    } else {
        format!("Level {floor}")
    }
}

/// The levels made with `block`: (floor, identity, name, elevation), in floor order.
fn made_levels(m: &Model, block: &ObjectId) -> Vec<(u32, ObjectId, String, f64)> {
    let parent = Parent::Object(block.clone());
    let mut out: Vec<(u32, ObjectId, String, f64)> = m
        .objects
        .iter()
        .filter(|(_, o)| o.parent == parent)
        .filter_map(|(id, o)| match &o.body {
            Body::Level {
                name,
                elevation,
                floor: Some(f),
            } => Some((*f, id.clone(), name.clone(), *elevation)),
            _ => None,
        })
        .collect();
    out.sort_by_key(|l| l.0);
    out
}

/// Refuses a change to a level made with its block other than its name: its place and its
/// life follow the block's floors (review of PR 88). A level added by `level.add` passes.
///
/// # Errors
///
/// `InvalidArgument` "Level 1 of House comes from the element's floors; change the floors
/// instead".
pub(crate) fn fixed(m: &Model, level: &Object) -> Result<(), ModelError> {
    let Body::Level {
        name,
        floor: Some(_),
        ..
    } = &level.body
    else {
        return Ok(());
    };
    let block = match &level.parent {
        Parent::Object(b) => match m.objects.get(b).map(|o| &o.body) {
            Some(Body::Block { name, .. }) => name.as_str(),
            Some(_) => "its element",
            // Left behind by a fault: no floors bring it or take it away (B0.9, fault 5).
            None => return Ok(()),
        },
        Parent::Site => "its element",
    };
    Err(invalid(format!(
        "{name} of {block} comes from the element's floors; change the floors instead"
    )))
}

/// The change that brings `block`'s levels in step with its floors, floor height and base
/// level in `m`. With `make` it makes them for a new block; otherwise only a block that has
/// levels made with it is followed, and one without gets none. A floor that comes back gets
/// its level back, with the same identity.
///
/// # Errors
///
/// `InvalidArgument` "Level 3 of House holds 2 rooms; move or delete them before removing
/// the floor" when a removed floor's level holds rooms, and the error of a level that
/// cannot be added.
pub(crate) fn follow(m: &Model, block: &ObjectId, make: bool) -> Result<Change, ModelError> {
    let Some(Body::Block {
        name: block_name,
        floors,
        floor_height,
        base_level,
        ..
    }) = m.objects.get(block).map(|o| &o.body)
    else {
        return Ok(Change::default());
    };
    let existing = made_levels(m, block);
    if !make && existing.is_empty() {
        return Ok(Change::default());
    }
    let mut out = Change::default();
    // Removed floors first: refused whole when one holds rooms.
    for (_, id, name, _) in existing.iter().filter(|l| l.0 >= *floors) {
        let rooms = m
            .objects
            .values()
            .filter(|o| o.parent == Parent::Object(id.clone()))
            .filter(|o| matches!(o.body, Body::Space { .. }))
            .count();
        let held = m
            .objects
            .values()
            .filter(|o| o.parent == Parent::Object(id.clone()))
            .count();
        let (count, what) = match (rooms, held) {
            (1, _) => (1, "room"),
            (r, _) if r > 1 => (r, "rooms"),
            (_, 1) => (1, "other object"),
            (_, h) => (h, "other objects"),
        };
        if held > 0 {
            return Err(invalid(format!(
                "{name} of {block_name} holds {count} {what}; move or delete them before removing the floor"
            )));
        }
        for gone in m.subtree(id) {
            out.objects.push(ObjectChange {
                before: m.objects.get(&gone).cloned(),
                after: None,
                id: gone,
            });
        }
    }
    for floor in 0..*floors {
        let elevation = base_level + f64::from(floor) * floor_height;
        let id = level_id(block, floor)?;
        match existing.iter().find(|l| l.0 == floor) {
            Some((_, have, _, z)) => {
                if z.to_bits() != elevation.to_bits() {
                    let before = &m.objects[have];
                    let mut after = before.clone();
                    if let Body::Level { elevation: e, .. } = &mut after.body {
                        *e = elevation;
                    }
                    crate::command::check_geometry(&after.body)?;
                    out.objects.push(ObjectChange {
                        id: have.clone(),
                        before: Some(before.clone()),
                        after: Some(after),
                    });
                }
            }
            None => {
                let body = Body::Level {
                    name: level_name(floor),
                    elevation,
                    floor: Some(floor),
                };
                if m.used.contains(&id) && !m.objects.contains_key(&id) {
                    // The level of this floor was removed before and comes back with the
                    // floor: its identity is the block's and the floor's (R1), so it is the
                    // same level, as an undo would bring it back.
                    crate::command::check_geometry(&body)?;
                    out.objects.push(ObjectChange {
                        id,
                        before: None,
                        after: Some(Object {
                            parent: Parent::Object(block.clone()),
                            body,
                            properties: Props::new(),
                        }),
                    });
                } else {
                    let c = add(m, &id, &Parent::Object(block.clone()), body)?;
                    out.objects.extend(c.objects);
                    out.added.extend(c.added);
                }
            }
        }
    }
    Ok(out)
}
