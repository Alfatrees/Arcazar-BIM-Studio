//! The design graph (B0.14, D-116 item 4, D-133).
//!
//! Ten kinds of link between the things of a project. Seven are stored: each is read from a
//! field the model already holds, or from the one written by `space.link`. Three are
//! computed from the plan by the D-102 circulation rule of `core.planning`, used and not
//! copied: `AdjacentTo`, `ConnectsVia` and `Reaches`. No command writes a computed link
//! ([`refuse_derived`]).
//!
//! The computed links of a level are kept between queries and worked out again when a
//! version of what they are made of changes: the level, its block, the block's other levels,
//! the rooms on the level and the project's relationships ([`Graph::invalidate`]).

use std::cell::RefCell;
use std::collections::{BTreeMap, BTreeSet, VecDeque};
use std::fmt;
use std::rc::Rc;

use core_model::catalogue::Catalogue;
use core_model::grid::Axis;
use core_model::planning::{LayoutIn, Passages, passages};
use core_model::programme::{PairRule, Relation, relations};
use core_model::{
    Body, BranchId, ErrorCode, Model, ModelError, ObjectId, Parent, RawCommand, Session, sha256_hex,
};
use serde_json::Value;

/// A kind of link.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub enum Link {
    /// The site or an object holds an object: read from the object's parent.
    Contains,
    /// An object stands on a level: the nearest level above it in the tree of parents.
    OnLevel,
    /// A room fulfils a programme row: written by `space.link`.
    Fulfils,
    /// A programme row belongs to a department: the row's `unit`.
    InDepartment,
    /// A programme row needs another to be adjacent or near: the relationships in effect
    /// between their space types.
    Requires,
    /// A room is aligned to a grid line: written by `space.link`.
    AlignedTo,
    /// A change set was proposed on a branch: the branch of its history entry. The agent
    /// run's end of the proposal comes in B0.7.
    ProposedBy,
    /// Computed: two rooms of one level share a wall at least a door wide, less the length
    /// tolerance (D-102).
    AdjacentTo,
    /// Computed: one may pass from a room to an adjacent one under D-102.
    ConnectsVia,
    /// Computed: the entrances of its level from which a room is reached through
    /// `ConnectsVia`. An entrance reaches itself.
    Reaches,
}

impl Link {
    /// All ten, stored first.
    pub const ALL: [Self; 10] = [
        Self::Contains,
        Self::OnLevel,
        Self::Fulfils,
        Self::InDepartment,
        Self::Requires,
        Self::AlignedTo,
        Self::ProposedBy,
        Self::AdjacentTo,
        Self::ConnectsVia,
        Self::Reaches,
    ];

    /// Its name, such as `AdjacentTo`.
    #[must_use]
    pub fn name(self) -> &'static str {
        match self {
            Self::Contains => "Contains",
            Self::OnLevel => "OnLevel",
            Self::Fulfils => "Fulfils",
            Self::InDepartment => "InDepartment",
            Self::Requires => "Requires",
            Self::AlignedTo => "AlignedTo",
            Self::ProposedBy => "ProposedBy",
            Self::AdjacentTo => "AdjacentTo",
            Self::ConnectsVia => "ConnectsVia",
            Self::Reaches => "Reaches",
        }
    }

    /// Whether it is computed from the plan, and so never written.
    #[must_use]
    pub fn is_computed(self) -> bool {
        matches!(self, Self::AdjacentTo | Self::ConnectsVia | Self::Reaches)
    }
}

/// One end of a link.
#[derive(Debug, Clone, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub enum Node {
    /// The site.
    Site,
    /// An object of the model.
    Object(ObjectId),
    /// A programme row, by its place from 0 (rows carry no identity).
    Row(u32),
    /// A department: the `unit` its rows name.
    Department(String),
    /// A grid line: its grid, its set and its place in the set, from 0.
    GridLine {
        /// The grid.
        grid: ObjectId,
        /// Across or along.
        axis: Axis,
        /// Its place, from 0.
        index: u32,
    },
    /// A change set, by the sequence of its history entry.
    Entry(u64),
    /// A branch of the history.
    Branch(BranchId),
}

impl fmt::Display for Node {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Site => write!(f, "site"),
            Self::Object(id) => write!(f, "object:{id}"),
            Self::Row(i) => write!(f, "row:{i}"),
            Self::Department(d) => write!(f, "department:{d}"),
            Self::GridLine { grid, axis, index } => {
                let a = if *axis == Axis::Across {
                    "across"
                } else {
                    "along"
                };
                write!(f, "grid_line:{grid}/{a}/{index}")
            }
            Self::Entry(s) => write!(f, "entry:{s}"),
            Self::Branch(b) => write!(f, "branch:{b}"),
        }
    }
}

fn unknown(what: &str) -> ModelError {
    ModelError::new(
        ErrorCode::UnknownIdentity,
        format!("This link names an object that does not exist: {what}"),
    )
    .with_module_code("core.graph.unknown_object")
}

fn no_entrance() -> ModelError {
    ModelError::new(
        ErrorCode::InvalidArgument,
        "This level has no entrance, so reach cannot be worked out: add a foyer, an \
         entrance lobby or a reception; on an upper level, a staircase",
    )
    .with_module_code("core.graph.no_entrance")
}

/// The computed links of one level.
#[derive(Debug)]
struct LevelLinks {
    passages: Passages,
    /// Each room's reaching entrances; `None` when the level has no entrance.
    reach: Option<BTreeMap<String, BTreeSet<String>>>,
}

/// What a level's computed links were made from: each element and its version.
type Stamp = Vec<(String, u64)>;

/// The design graph of one session. Queries read the session they are given; the
/// computed links of each level are kept, by version, until what they are made of changes.
#[derive(Debug, Default)]
pub struct Graph {
    memo: RefCell<BTreeMap<ObjectId, (Stamp, Rc<LevelLinks>)>>,
}

impl Graph {
    /// An empty graph: nothing worked out yet.
    #[must_use]
    pub fn new() -> Self {
        Self::default()
    }

    /// The nodes `kind` links `from` to, in order.
    ///
    /// # Errors
    ///
    /// - `core.graph.unknown_object` when `from` names nothing that exists, or a stored
    ///   link of `from` names a row, grid or line that is no more.
    /// - `core.graph.no_entrance` for `Reaches` from a room of a level with no entrance.
    /// - `core.planning.invalid_input` when a room's outline cannot be read.
    pub fn query(&self, s: &Session, kind: Link, from: &Node) -> Result<Vec<Node>, ModelError> {
        let m = s.model();
        exists(s, from)?;
        let out: BTreeSet<Node> = match kind {
            Link::Contains => contains(m, from),
            Link::OnLevel => on_level(m, from).into_iter().collect(),
            Link::Fulfils => fulfils(m, from)?,
            Link::InDepartment => in_department(m, from),
            Link::Requires => requires(m, from),
            Link::AlignedTo => aligned_to(m, from)?,
            Link::ProposedBy => match from {
                Node::Entry(n) => s
                    .history()
                    .iter()
                    .filter(|e| e.sequence == *n)
                    .map(|e| Node::Branch(e.option.clone()))
                    .collect(),
                _ => BTreeSet::new(),
            },
            Link::AdjacentTo | Link::ConnectsVia | Link::Reaches => {
                let Some((level, room)) = room_on_level(m, from) else {
                    return Ok(Vec::new());
                };
                let links = self.level(s, &level)?;
                computed(&links, kind, &room)?
            }
        };
        Ok(out.into_iter().collect())
    }

    /// Lets go of the computed links a change set touches: every level, when it changes
    /// the project; otherwise each level whose rooms, block or levels it changes. `change`
    /// is a history entry's change set as stored. Queries are right without this call, as
    /// each checks the versions; it only frees what will not be used again.
    pub fn invalidate(&self, change: &Value) {
        let mut memo = self.memo.borrow_mut();
        if change.get("project").is_some_and(|p| !p.is_null()) {
            memo.clear();
            return;
        }
        let touched: BTreeSet<&str> = change
            .get("objects")
            .and_then(Value::as_array)
            .map(|a| {
                a.iter()
                    .filter_map(|o| o.get("id").and_then(Value::as_str))
                    .collect()
            })
            .unwrap_or_default();
        memo.retain(|_, (stamp, _)| !stamp.iter().any(|(id, _)| touched.contains(id.as_str())));
    }

    fn level(&self, s: &Session, level: &ObjectId) -> Result<Rc<LevelLinks>, ModelError> {
        let stamp = stamp(s, level);
        if let Some((st, links)) = self.memo.borrow().get(level)
            && *st == stamp
        {
            return Ok(Rc::clone(links));
        }
        let m = s.model();
        let layout = LayoutIn::from_model(m, level)?;
        let rel = relations(m);
        let p = passages(m.catalogue(), &layout, &rel)?;
        let reach = reach_of(&p);
        let links = Rc::new(LevelLinks { passages: p, reach });
        self.memo
            .borrow_mut()
            .insert(level.clone(), (stamp, Rc::clone(&links)));
        Ok(links)
    }
}

/// The elements a level's computed links are made from, each with its version: the
/// project (its relationships), the level, its block and the block's levels (which level
/// is lowest), and the rooms on the level. It begins with the session's project, option
/// and epoch, as two options or projects can hold the same ids at the same versions.
fn stamp(s: &Session, level: &ObjectId) -> Stamp {
    let m = s.model();
    let mut head: Stamp = vec![
        (format!("{} {}", s.project(), s.option()), 0),
        ("epoch".to_string(), s.epoch()),
    ];
    let mut ids: Vec<String> = vec!["project".to_string(), level.as_str().to_string()];
    if let Some(o) = m.objects.get(level) {
        if let Parent::Object(b) = &o.parent {
            ids.push(b.as_str().to_string());
        }
        for (id, x) in &m.objects {
            let sibling = x.parent == o.parent && matches!(x.body, Body::Level { .. });
            let on = x.parent == Parent::Object(level.clone());
            if (sibling && id != level) || on {
                ids.push(id.as_str().to_string());
            }
        }
    }
    head.extend(ids.into_iter().map(|id| {
        let v = s.changed_at(&id);
        (id, v)
    }));
    head
}

fn exists(s: &Session, from: &Node) -> Result<(), ModelError> {
    let m = s.model();
    let rows = rows(m);
    let ok = match from {
        Node::Site => true,
        Node::Object(id) => m.objects.contains_key(id),
        Node::Row(i) => (*i as usize) < rows.len(),
        Node::Department(d) => rows.iter().any(|r| r.unit.as_deref() == Some(d.as_str())),
        Node::GridLine { grid, axis, index } => line_exists(m, grid, *axis, *index),
        Node::Entry(n) => s.history().iter().any(|e| e.sequence == *n),
        Node::Branch(b) => s.history().iter().any(|e| e.option == *b) || s.option() == b,
    };
    if ok {
        Ok(())
    } else {
        Err(unknown(&from.to_string()))
    }
}

fn rows(m: &Model) -> &[core_model::programme::Row] {
    m.project
        .programme
        .as_ref()
        .map_or(&[][..], |p| &p.rows[..])
}

fn line_exists(m: &Model, grid: &ObjectId, axis: Axis, index: u32) -> bool {
    m.grid_lines(grid)
        .map(|l| l.iter().filter(|g| g.axis == axis).count() > index as usize)
        .unwrap_or(false)
}

fn contains(m: &Model, from: &Node) -> BTreeSet<Node> {
    let parent = match from {
        Node::Site => Parent::Site,
        Node::Object(id) => Parent::Object(id.clone()),
        _ => return BTreeSet::new(),
    };
    m.objects
        .iter()
        .filter(|(_, o)| o.parent == parent)
        .map(|(id, _)| Node::Object(id.clone()))
        .collect()
}

/// The level an object stands on: the nearest level among its parents.
fn on_level(m: &Model, from: &Node) -> Option<Node> {
    let Node::Object(id) = from else {
        return None;
    };
    let mut at = &m.objects.get(id)?.parent;
    // A tree of parents is never deeper than the number of objects.
    for _ in 0..m.objects.len() {
        let Parent::Object(p) = at else {
            return None;
        };
        let o = m.objects.get(p)?;
        if matches!(o.body, Body::Level { .. }) {
            return Some(Node::Object(p.clone()));
        }
        at = &o.parent;
    }
    None
}

fn fulfils(m: &Model, from: &Node) -> Result<BTreeSet<Node>, ModelError> {
    let Node::Object(id) = from else {
        return Ok(BTreeSet::new());
    };
    let Some(Body::Space {
        fulfils: Some(r), ..
    }) = m.objects.get(id).map(|o| &o.body)
    else {
        return Ok(BTreeSet::new());
    };
    match rows(m).get(r.row as usize) {
        Some(row) if row.space_type == r.space_type => Ok(BTreeSet::from([Node::Row(r.row)])),
        _ => Err(unknown(&format!(
            "{id} fulfils row {} for {}, which the programme no longer has",
            r.row + 1,
            r.space_type
        ))),
    }
}

fn in_department(m: &Model, from: &Node) -> BTreeSet<Node> {
    let Node::Row(i) = from else {
        return BTreeSet::new();
    };
    rows(m)
        .get(*i as usize)
        .and_then(|r| r.unit.clone())
        .map(Node::Department)
        .into_iter()
        .collect()
}

/// The rows whose space types the relationships in effect hold adjacent or near this
/// row's, either way round.
fn requires(m: &Model, from: &Node) -> BTreeSet<Node> {
    let Node::Row(i) = from else {
        return BTreeSet::new();
    };
    let rows = rows(m);
    let Some(me) = rows.get(*i as usize) else {
        return BTreeSet::new();
    };
    let rel: Vec<PairRule> = relations(m)
        .into_iter()
        .filter(|r| matches!(r.relation, Relation::Adjacent | Relation::Near))
        .collect();
    let paired = |a: &str, b: &str| {
        rel.iter()
            .any(|r| (r.a == a && r.b == b) || (r.a == b && r.b == a))
    };
    rows.iter()
        .enumerate()
        .filter(|(j, r)| *j != *i as usize && paired(&me.space_type, &r.space_type))
        .filter_map(|(j, _)| u32::try_from(j).ok().map(Node::Row))
        .collect()
}

fn aligned_to(m: &Model, from: &Node) -> Result<BTreeSet<Node>, ModelError> {
    let Node::Object(id) = from else {
        return Ok(BTreeSet::new());
    };
    let Some(Body::Space { aligned_to, .. }) = m.objects.get(id).map(|o| &o.body) else {
        return Ok(BTreeSet::new());
    };
    aligned_to
        .iter()
        .map(|l| {
            let grid = l.grid.any();
            if line_exists(m, &grid, l.axis, l.index) {
                Ok(Node::GridLine {
                    grid,
                    axis: l.axis,
                    index: l.index,
                })
            } else {
                Err(unknown(&format!(
                    "{id} is aligned to line {} of grid {grid}, which is no more",
                    l.index
                )))
            }
        })
        .collect()
}

/// The level a room with an outline stands on, and the room's identity.
fn room_on_level(m: &Model, from: &Node) -> Option<(ObjectId, String)> {
    let Node::Object(id) = from else {
        return None;
    };
    let o = m.objects.get(id)?;
    let Body::Space {
        outline: Some(_), ..
    } = o.body
    else {
        return None;
    };
    let Parent::Object(level) = &o.parent else {
        return None;
    };
    matches!(m.objects.get(level)?.body, Body::Level { .. })
        .then(|| (level.clone(), id.as_str().to_string()))
}

fn computed(links: &LevelLinks, kind: Link, room: &str) -> Result<BTreeSet<Node>, ModelError> {
    let node = |id: &str| ObjectId::parse(id).map(Node::Object);
    let p = &links.passages;
    let ids: Vec<&str> = match kind {
        Link::AdjacentTo => p
            .adjacent
            .iter()
            .filter_map(|(a, b)| {
                if a == room {
                    Some(b.as_str())
                } else if b == room {
                    Some(a.as_str())
                } else {
                    None
                }
            })
            .collect(),
        Link::ConnectsVia => p
            .connects
            .iter()
            .filter(|(a, _)| a == room)
            .map(|(_, b)| b.as_str())
            .collect(),
        _ => {
            let reach = links.reach.as_ref().ok_or_else(no_entrance)?;
            reach
                .get(room)
                .map(|e| e.iter().map(String::as_str).collect())
                .unwrap_or_default()
        }
    };
    ids.into_iter().map(node).collect()
}

/// Each room's reaching entrances, by a walk from each entrance along `ConnectsVia`;
/// `None` when there is no entrance.
fn reach_of(p: &Passages) -> Option<BTreeMap<String, BTreeSet<String>>> {
    if p.entrances.is_empty() {
        return None;
    }
    let mut next: BTreeMap<&str, Vec<&str>> = BTreeMap::new();
    for (a, b) in &p.connects {
        next.entry(a.as_str()).or_default().push(b.as_str());
    }
    let mut out: BTreeMap<String, BTreeSet<String>> = BTreeMap::new();
    for e in &p.entrances {
        let mut seen: BTreeSet<&str> = BTreeSet::from([e.as_str()]);
        let mut queue = VecDeque::from([e.as_str()]);
        while let Some(at) = queue.pop_front() {
            out.entry(at.to_string()).or_default().insert(e.clone());
            for n in next.get(at).into_iter().flatten() {
                if seen.insert(n) {
                    queue.push_back(n);
                }
            }
        }
    }
    Some(out)
}

/// Each room's reaching entrances in a planning layout, by the same rule as the circulation
/// check of `core.planning` (D-102): what `Reaches` answers for a level. A room no entrance
/// reaches is absent.
///
/// # Errors
///
/// `core.graph.no_entrance` when the layout has no entrance; `core.planning.invalid_input`
/// for an outline or a type the planning checks cannot read.
pub fn reaches_in(
    c: &Catalogue,
    layout: &LayoutIn,
    rules: &[PairRule],
) -> Result<BTreeMap<String, BTreeSet<String>>, ModelError> {
    reach_of(&passages(c, layout, rules)?).ok_or_else(no_entrance)
}

/// The fingerprint of the graph a session's model holds: SHA-256 over every link of the
/// nine model links, from the site, every object and every programme row, one line each in
/// order. A query that is refused (a link naming what is no more, a level with no entrance)
/// is written as its code, so the fingerprint is always given. `ProposedBy` belongs to the
/// history, not the model, and is left out.
///
/// Each level is worked out once and each object's children are found by one index, so the
/// cost grows with the number of objects, not its square.
#[must_use]
pub fn graph_fingerprint(s: &Session) -> String {
    let g = Graph::new();
    let m = s.model();
    let mut children: BTreeMap<Option<&ObjectId>, BTreeSet<Node>> = BTreeMap::new();
    for (id, o) in &m.objects {
        let p = match &o.parent {
            Parent::Site => None,
            Parent::Object(p) => Some(p),
        };
        children
            .entry(p)
            .or_default()
            .insert(Node::Object(id.clone()));
    }
    let mut levels: BTreeMap<ObjectId, Result<Rc<LevelLinks>, ModelError>> = BTreeMap::new();
    let mut from = vec![Node::Site];
    from.extend(m.objects.keys().map(|id| Node::Object(id.clone())));
    from.extend((0..rows(m).len()).filter_map(|i| u32::try_from(i).ok().map(Node::Row)));
    let mut text = String::new();
    for n in &from {
        for k in Link::ALL {
            let answer = match (k, n) {
                (Link::ProposedBy, _) => continue,
                (Link::Contains, Node::Site) => {
                    Ok(children.get(&None).cloned().unwrap_or_default())
                }
                (Link::Contains, Node::Object(id)) => {
                    Ok(children.get(&Some(id)).cloned().unwrap_or_default())
                }
                (Link::AdjacentTo | Link::ConnectsVia | Link::Reaches, _) => {
                    match room_on_level(m, n) {
                        None => Ok(BTreeSet::new()),
                        Some((level, room)) => levels
                            .entry(level.clone())
                            .or_insert_with(|| g.level(s, &level))
                            .clone()
                            .and_then(|l| computed(&l, k, &room)),
                    }
                }
                _ => g.query(s, k, n).map(|v| v.into_iter().collect()),
            };
            match answer {
                Ok(to) => {
                    for t in to {
                        text.push_str(&format!("{n} {} {t}\n", k.name()));
                    }
                }
                Err(e) => {
                    let code = e.module_code.unwrap_or("error");
                    text.push_str(&format!("{n} {} !{code}\n", k.name()));
                }
            }
        }
    }
    sha256_hex(&text)
}

/// Argument keys whose values are free text: a room named "Reaches" names no link.
/// `unit` is a programme row's department; `values`, a property's choices.
const FREE_TEXT: [&str; 7] = ["name", "use", "label", "text", "value", "unit", "values"];

/// A word stripped of case and of `_`, `-` and spaces, so `connects_via` is `ConnectsVia`.
fn plain(word: &str) -> String {
    word.chars()
        .filter(|c| c.is_alphanumeric())
        .flat_map(char::to_lowercase)
        .collect()
}

fn names_computed(word: &str) -> bool {
    let w = plain(word);
    Link::ALL
        .iter()
        .filter(|k| k.is_computed())
        .any(|k| plain(k.name()) == w)
}

fn mentions(v: &Value, key: Option<&str>) -> bool {
    match v {
        Value::Object(o) => o
            .iter()
            .any(|(k, x)| names_computed(k) || mentions(x, Some(k.as_str()))),
        Value::Array(a) => a.iter().any(|x| mentions(x, key)),
        Value::String(s) => !key.is_some_and(|k| FREE_TEXT.contains(&k)) && names_computed(s),
        _ => false,
    }
}

/// Refuses a command that would write a computed link: one whose name has a part such as
/// `reaches`, or whose arguments name `AdjacentTo`, `ConnectsVia` or `Reaches` (in any case,
/// with or without `_`) as a key, or as a value other than free text.
///
/// # Errors
///
/// `core.graph.derived_write`: "A computed link cannot be written by a command".
pub fn refuse_derived(c: &RawCommand) -> Result<(), ModelError> {
    if c.name.split('.').any(names_computed) || mentions(&c.args, None) {
        return Err(ModelError::new(
            ErrorCode::InvalidArgument,
            "A computed link cannot be written by a command",
        )
        .with_module_code("core.graph.derived_write"));
    }
    Ok(())
}
