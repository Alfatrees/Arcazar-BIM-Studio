//! What a person keeps of the views and layers (B0.28 R1, R9, R11, R12, R14): names, settings
//! and section lines, the layers that are locked, and sets of layer states by name. Kept with the
//! project; not written while empty, so older state hashes stay.

use std::collections::{BTreeMap, BTreeSet};

use geom2d::tolerance::{LENGTH, MAX_COORDINATE};
use serde::{Deserialize, Serialize};

use crate::change::Change;
use crate::error::{ErrorCode, ModelError};
use crate::geom::COORDINATE_LIMIT;
use crate::id::{Author, ObjectId, ViewId};
use crate::object::{Body, Footprint, Model, Plot, ProjectInfo, SketchShape};
use crate::views::views;

/// The layers of the drawing, each with the layer it belongs to, as the Layers panel shows them.
pub const LAYERS: [(&str, Option<&str>); 11] = [
    ("site", None),
    ("map", Some("site")),
    ("boundary", Some("site")),
    ("envelope", Some("site")),
    ("sketches", None),
    ("sketch", Some("sketches")),
    ("boxes", Some("sketch")),
    ("free", Some("sketch")),
    ("blocks", Some("sketches")),
    ("rooms", Some("sketches")),
    ("grid", Some("sketches")),
];

/// The places of an added view: today the line of a section.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "snake_case")]
pub enum ViewPlace {
    /// A section's line, from its start to its end, metres. It looks to the left of it.
    Section([[f64; 2]; 2]),
    /// The line an elevation is seen from, in the same way.
    Elevation([[f64; 2]; 2]),
}

/// How the elements of a view are drawn.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "snake_case")]
pub enum ViewStyle {
    /// Lines and areas.
    Shaded,
    /// Lines alone.
    Wireframe,
}

/// What a view does with the layers.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct LayerStates {
    /// The layers not shown.
    #[serde(default, skip_serializing_if = "BTreeSet::is_empty")]
    #[cfg_attr(feature = "schema", schemars(with = "Vec<String>"))]
    pub hidden: BTreeSet<String>,
    /// The layers shown faint.
    #[serde(default, skip_serializing_if = "BTreeSet::is_empty")]
    #[cfg_attr(feature = "schema", schemars(with = "Vec<String>"))]
    pub faded: BTreeSet<String>,
    /// The one layer shown alone.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub solo: Option<String>,
}

/// The settings of one view. What is absent stands as the application sets it.
#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct ViewSettings {
    /// The drawing scale, 100 for 1:100; absent, the project's.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub scale: Option<u32>,
    /// How far behind its line a section sees, metres; absent, everything.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub depth: Option<f64>,
    /// The height above its level at which a plan is cut, metres.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub cut_height: Option<f64>,
    /// Shaded or wireframe.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub style: Option<ViewStyle>,
    /// Whether a plan shows the levels below it, faint.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub below: Option<bool>,
    /// Whether labels are shown.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub labels: Option<bool>,
    /// Whether the reference grid is shown.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub grid: Option<bool>,
    /// Its layers.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub layers: Option<LayerStates>,
}

/// What the project keeps of one view.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct KeptView {
    /// The name a person gave it; none for one of the project's own views without one.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub name: Option<String>,
    /// Where an added view is; none for one of the project's own views.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub place: Option<ViewPlace>,
    /// Of a plan: every level it was the plan of when it was set, so that it is found again
    /// when one of their elements goes.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub levels: Vec<ObjectId>,
    /// Its settings.
    #[serde(default)]
    pub settings: ViewSettings,
}

impl KeptView {
    fn is_empty(&self) -> bool {
        self.name.is_none() && self.place.is_none() && self.settings == ViewSettings::default()
    }
}

/// A set of layer states with its name.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct LayerSet {
    /// Its name.
    pub name: String,
    /// The states.
    pub states: LayerStates,
}

/// How many views may be added to a project, and how many sets of layers it may keep.
const MOST_VIEWS: usize = 200;
const MOST_SETS: usize = 100;
/// The longest name of a view or a set, in letters.
const NAME: usize = 200;

/// `view.set`: adds a view, or replaces the name, the place and the settings of one.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct ViewSet {
    /// A key of the list `views`, or a new identity for a view that is added.
    pub key: String,
    /// Its name; an added view needs one, and no two views have the same.
    #[serde(default)]
    pub name: Option<String>,
    /// Where an added view is.
    #[serde(default)]
    pub place: Option<ViewPlace>,
    /// Its settings.
    pub settings: ViewSettings,
}

/// `view.delete`: deletes an added view. One of the project's own views gets back its name and
/// its settings.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct ViewDelete {
    /// Its key.
    pub key: String,
}

/// The direction of a section through an element.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "snake_case")]
pub enum SectionWay {
    /// Along the longer side of the element.
    Along,
    /// Across it.
    Across,
}

/// `view.add_section`: adds a section through the middle of an element or a room, along or across
/// its longest side, over the whole project. The core works its line out.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct ViewAddSection {
    /// New identity.
    pub id: ViewId,
    /// The element or the room.
    pub through: ObjectId,
    /// Along or across.
    pub way: SectionWay,
}

/// `layer.lock`: locks a layer, or unlocks it. What stands on a locked layer, or on one below it,
/// cannot be changed.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct LayerLock {
    /// The layer.
    pub layer: String,
    /// Locked or not.
    pub locked: bool,
}

/// `layer.keep_set`: keeps a set of layer states by its name, or drops the set.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct LayerKeepSet {
    /// Its name.
    pub name: String,
    /// The states; none drops the set.
    pub states: Option<LayerStates>,
}

fn refused(code: &'static str, message: impl Into<String>) -> ModelError {
    ModelError::new(ErrorCode::InvalidArgument, message).with_module_code(code)
}

fn person_only(author: &Author) -> Result<(), ModelError> {
    if author.agent_run.is_some() {
        return Err(refused(
            "core.model.view_needs_a_person",
            "a person changes views and layers; an agent can add a section",
        ));
    }
    Ok(())
}

/// What the screen calls a layer (`panels/Layers.tsx`).
fn called(layer: &str) -> &str {
    match layer {
        "site" => "Site and landscape",
        "map" => "Map",
        "boundary" => "Boundary and survey",
        "envelope" => "Envelope",
        "sketches" => "Annotation and sketches",
        "sketch" => "Sketch objects",
        "boxes" => "Bubbles and boxes",
        "free" => "Free shapes",
        "blocks" => "Elements",
        "rooms" => "Rooms",
        "grid" => "Structural grid",
        other => other,
    }
}

/// A layer and those it belongs to.
fn above(layer: &str) -> impl Iterator<Item = &str> {
    std::iter::successors(Some(layer), |l| {
        LAYERS.iter().find(|(n, _)| n == l).and_then(|(_, p)| *p)
    })
}

/// What the project keeps of its layers: which are locked, and the sets (`layers`).
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct Layers {
    /// The locked layers.
    pub locked: Vec<String>,
    /// The sets, by name.
    pub sets: Vec<LayerSet>,
}

/// Answers `layers`.
#[must_use]
pub fn layers(m: &Model) -> Layers {
    Layers {
        locked: m.project.locked_layers.iter().cloned().collect(),
        sets: m.project.layer_sets.clone(),
    }
}

fn known_layer(layer: &str) -> Result<(), ModelError> {
    if LAYERS.iter().any(|(l, _)| *l == layer) {
        return Ok(());
    }
    Err(refused(
        "core.model.no_layer",
        format!("there is no layer {layer:?}"),
    ))
}

impl LayerStates {
    /// Whether what stands on this layer is drawn: the layer shown alone wins, and a layer that
    /// is hidden hides those below it.
    #[must_use]
    pub fn shows(&self, layer: &str) -> bool {
        let mut own = above(layer);
        match &self.solo {
            Some(solo) => own.any(|l| l == solo),
            None => !own.any(|l| self.hidden.contains(l)),
        }
    }

    fn check(&self) -> Result<(), ModelError> {
        let all = self.hidden.iter().chain(&self.faded).chain(&self.solo);
        all.into_iter().try_for_each(|l| known_layer(l))
    }
}

impl ViewSettings {
    fn check(&self) -> Result<(), ModelError> {
        if self
            .scale
            .is_some_and(|s| !crate::scale::RANGE.contains(&s))
        {
            return Err(refused(
                "core.model.view_setting",
                "a drawing scale is from 1:10 to 1:50,000",
            ));
        }
        for (value, what) in [
            (self.depth, "the depth of a view"),
            (self.cut_height, "the height a plan is cut at"),
        ] {
            if value.is_some_and(|v| !(v > LENGTH && v <= MAX_COORDINATE)) {
                return Err(refused(
                    "core.model.view_setting",
                    format!("{what} is more than 0"),
                ));
            }
        }
        self.layers.as_ref().map_or(Ok(()), LayerStates::check)
    }
}

fn line_ok([a, b]: &[[f64; 2]; 2]) -> Result<(), ModelError> {
    let far = |v: &f64| v.is_nan() || v.abs() > COORDINATE_LIMIT;
    if a.iter().chain(b).any(far)
        || geom2d::math::norm(geom2d::Point2::new(b[0] - a[0], b[1] - a[1])) <= LENGTH
    {
        return Err(refused(
            "core.model.view_no_line",
            "a section or an elevation needs a line with a length",
        ));
    }
    Ok(())
}

/// Refuses one more added view when there are as many as a project may have.
fn room_for_one(m: &Model, key: &str) -> Result<(), ModelError> {
    let added = m.project.views.iter().filter(|(_, v)| v.place.is_some());
    if !m.project.views.contains_key(key) && added.count() >= MOST_VIEWS {
        return Err(refused(
            "core.model.view_too_many",
            format!("a project has at most {MOST_VIEWS} added views; delete one first"),
        ));
    }
    Ok(())
}

fn change(m: &Model, make: impl FnOnce(&mut ProjectInfo)) -> Change {
    let mut after = m.project.clone();
    make(&mut after);
    Change::project(m.project.clone(), after)
}

pub(crate) fn plan_view(m: &Model, a: &ViewSet, author: &Author) -> Result<Change, ModelError> {
    person_only(author)?;
    let all = views(m);
    // A plan by any of its levels, an elevation by any edge of its side: one record for each.
    let open = crate::views::find(m, &a.key);
    let key = open.as_ref().map_or(&a.key, |v| &v.key);
    let name = a.name.as_deref().map(str::trim);
    if name.is_some_and(|n| n.is_empty() || n.chars().count() > NAME) {
        return Err(refused(
            "core.model.view_no_name",
            "a view needs a name of 1 to 200 letters",
        ));
    }
    // Its own name stays its own, also where the list shows it with a number.
    let own = open.as_ref().and_then(|v| v.own_name.as_deref());
    if let Some(n) = name
        && own != name
        && all.iter().any(|v| v.key != *key && v.name == n)
    {
        return Err(refused(
            "core.model.view_name_in_use",
            format!("another view is called {n:?}"),
        ));
    }
    match &a.place {
        Some(_) if open.as_ref().is_some_and(|v| !v.added) => {
            return Err(refused(
                "core.model.view_fixed",
                "this view follows the project; it cannot be moved",
            ));
        }
        Some(ViewPlace::Section(line) | ViewPlace::Elevation(line)) => {
            ViewId::parse(&a.key)?;
            room_for_one(m, &a.key)?;
            line_ok(line)?;
            if name.is_none() {
                return Err(refused(
                    "core.model.view_no_name",
                    "a view needs a name of 1 to 200 letters",
                ));
            }
        }
        None if open.as_ref().is_none_or(|v| v.added) => {
            return Err(refused(
                "core.model.no_view",
                format!(
                    "there is no view {:?}; one that is added needs its place",
                    a.key
                ),
            ));
        }
        None => {}
    }
    a.settings.check()?;
    let mut settings = a.settings.clone();
    // Layers that are all as usual are no setting.
    settings.layers = settings.layers.filter(|l| *l != LayerStates::default());
    let kept = KeptView {
        name: name.map(str::to_string),
        place: a.place.clone(),
        levels: open.as_ref().map_or_else(Vec::new, |v| v.levels.clone()),
        settings,
    };
    Ok(change(m, |p| {
        if kept.is_empty() {
            p.views.remove(key);
        } else {
            p.views.insert(key.clone(), kept);
        }
    }))
}

pub(crate) fn plan_delete(
    m: &Model,
    a: &ViewDelete,
    author: &Author,
) -> Result<Change, ModelError> {
    person_only(author)?;
    let open = crate::views::find(m, &a.key);
    let key = open.as_ref().map_or(&a.key, |v| &v.key);
    if !m.project.views.contains_key(key) {
        return Err(refused(
            "core.model.no_view",
            format!("nothing is kept of a view {:?}", a.key),
        ));
    }
    Ok(change(m, |p| {
        p.views.remove(key);
    }))
}

pub(crate) fn plan_section(m: &Model, a: &ViewAddSection) -> Result<Change, ModelError> {
    let key = a.id.as_str();
    if m.project.views.contains_key(key) {
        return Err(refused(
            "core.model.view_in_use",
            format!("the identity {key} belongs to a view already"),
        ));
    }
    room_for_one(m, key)?;
    let object = m.objects.get(&a.through).ok_or_else(|| {
        ModelError::new(
            ErrorCode::InvalidArgument,
            format!("no element {}", a.through),
        )
    })?;
    let (named, outline) = outline(&object.body).ok_or_else(|| {
        refused(
            "core.model.view_no_line",
            "a section goes through an element or a room with a shape",
        )
    })?;
    let line = through(m, &outline, a.way);
    line_ok(&line)?;
    // Room is left for its number.
    let named: String = named.chars().take(NAME - 30).collect();
    let base = if named.trim().is_empty() {
        "Section".to_string()
    } else {
        format!("Section through {named}")
    };
    let all = views(m);
    let name = std::iter::once(base.clone())
        .chain((2..).map(|n| format!("{base} {n}")))
        .find(|n| all.iter().all(|v| v.name != *n));
    let kept = KeptView {
        name,
        place: Some(ViewPlace::Section(line)),
        levels: Vec::new(),
        settings: ViewSettings::default(),
    };
    Ok(change(m, |p| {
        p.views.insert(key.to_string(), kept);
    }))
}

/// The name of an element or a room, and its outline.
fn outline(body: &Body) -> Option<(&str, Vec<[f64; 3]>)> {
    Some(match body {
        Body::Space { name, outline, .. } => (name, outline.clone()?),
        Body::Block {
            name, footprint, ..
        } => (
            name,
            match footprint {
                Footprint::Box(b) => crate::geom::box_outline(b),
                Footprint::Free { outline } => outline.clone(),
            },
        ),
        Body::Sketch { label, shape, .. } => (
            label,
            match shape {
                SketchShape::Box { shape, .. } => crate::geom::box_outline(shape),
                SketchShape::Free { outline, .. } => outline.clone(),
                SketchShape::Bubble { .. } => return None,
            },
        ),
        _ => return None,
    })
}

/// The line through the middle of an outline, along or across its longest side, from one metre
/// before to one metre after everything that stands in the project.
fn through(m: &Model, outline: &[[f64; 3]], way: SectionWay) -> [[f64; 2]; 2] {
    let sides = || outline.iter().zip(outline.iter().cycle().skip(1));
    let (mut long, mut dir) = (0.0, [1.0, 0.0]);
    for (p, q) in sides() {
        let (dx, dy) = (q[0] - p[0], q[1] - p[1]);
        let l = geom2d::math::norm(geom2d::Point2::new(dx, dy));
        // The first of sides as long as each other, whatever the rounding.
        if l > long + LENGTH {
            (long, dir) = (l, [dx / l, dy / l]);
        }
    }
    // East rather than west, north rather than south: the same line whichever way it was drawn.
    if dir[0] < -LENGTH || (dir[0].abs() <= LENGTH && dir[1] < 0.0) {
        dir = dir.map(|v| -v);
    }
    if way == SectionWay::Across {
        dir = [-dir[1], dir[0]];
    }
    let [c, s] = dir;
    let reach = |o: &[[f64; 3]], low: &mut [f64; 2], high: &mut [f64; 2]| {
        for (v, w) in o.iter().zip(o.iter().cycle().skip(1)) {
            let at = |p: &[f64; 3]| geom2d::Point2::new(p[0] * c + p[1] * s, p[1] * c - p[0] * s);
            let b = geom2d::Edge::new(at(v), at(w), v[2]).bounds();
            *low = [low[0].min(b.min.x), low[1].min(b.min.y)];
            *high = [high[0].max(b.max.x), high[1].max(b.max.y)];
        }
    };
    let none = || ([f64::INFINITY; 2], [f64::NEG_INFINITY; 2]);
    let (mut low, mut high) = none();
    reach(outline, &mut low, &mut high);
    let away = f64::midpoint(low[1], high[1]);
    if let Some(p) = &m.site.plot {
        reach(&p.outline, &mut low, &mut high);
    }
    for b in crate::rules::blocks(m) {
        reach(&b.footprint, &mut low, &mut high);
    }
    let point = |x: f64| [x * c - away * s, x * s + away * c];
    [point(low[0] - 1.0), point(high[0] + 1.0)]
}

pub(crate) fn plan_lock(m: &Model, a: &LayerLock, author: &Author) -> Result<Change, ModelError> {
    person_only(author)?;
    known_layer(&a.layer)?;
    if a.layer == "envelope" {
        return Err(refused(
            "core.model.layer_follows",
            "the buildable volume follows the rules and the plot; there is nothing in it to lock",
        ));
    }
    Ok(change(m, |p| {
        if a.locked {
            p.locked_layers.insert(a.layer.clone());
        } else {
            p.locked_layers.remove(&a.layer);
        }
    }))
}

pub(crate) fn plan_set(m: &Model, a: &LayerKeepSet, author: &Author) -> Result<Change, ModelError> {
    person_only(author)?;
    let name = a.name.trim();
    if name.is_empty() || name.chars().count() > NAME {
        return Err(refused(
            "core.model.view_no_name",
            "a set of layers needs a name of 1 to 200 letters",
        ));
    }
    let sets = &m.project.layer_sets;
    let there = sets.iter().any(|s| s.name == name);
    match &a.states {
        Some(_) if !there && sets.len() >= MOST_SETS => {
            return Err(refused(
                "core.model.view_too_many",
                format!("a project keeps at most {MOST_SETS} sets of layers; delete one first"),
            ));
        }
        Some(states) => states.check()?,
        None if there => {}
        None => {
            return Err(refused(
                "core.model.no_layer_set",
                format!("there is no set of layers {name:?}"),
            ));
        }
    }
    Ok(change(m, |p| {
        p.layer_sets.retain(|s| s.name != name);
        if let Some(states) = &a.states {
            p.layer_sets.push(LayerSet {
                name: name.to_string(),
                states: states.clone(),
            });
            p.layer_sets.sort_by(|a, b| a.name.cmp(&b.name));
        }
    }))
}

/// The layer an object stands on; none for a zone, which is not drawn.
#[must_use]
pub fn layer_of(body: &Body) -> Option<&'static str> {
    Some(match body {
        Body::Zone { .. } => return None,
        Body::Block { .. } | Body::Level { .. } => "blocks",
        Body::Space { .. } => "rooms",
        Body::Grid { .. } => "grid",
        Body::Sketch { shape, .. } => match shape {
            SketchShape::Free { .. } => "free",
            _ => "boxes",
        },
    })
}

/// Refuses a change to what stands on a locked layer, whoever makes it (R11).
///
/// # Errors
///
/// `core.model.layer_locked`, naming the layer.
pub(crate) fn unlocked(m: &Model, change: &Change) -> Result<(), ModelError> {
    if m.project.locked_layers.is_empty() {
        return Ok(());
    }
    let objects = change
        .objects
        .iter()
        .flat_map(|c| [&c.before, &c.after])
        .flatten()
        .filter_map(|o| layer_of(&o.body));
    let site = change.site.iter().flat_map(|(b, a)| {
        [
            (b.plot != a.plot || b.properties != a.properties).then_some("boundary"),
            (b.location != a.location).then_some("map"),
        ]
    });
    for layer in objects.chain(site.flatten()) {
        if let Some(l) = above(layer).find(|l| m.project.locked_layers.contains(*l)) {
            return Err(refused(
                "core.model.layer_locked",
                format!(
                    "the layer {} is locked; a person can unlock it in the Layers panel",
                    called(l)
                ),
            )
            .with_detail(serde_json::json!({ "layer": l })));
        }
    }
    Ok(())
}

/// Refuses an agent's undo or redo that would change what only a person sets. `own`: every step
/// of it is this agent's, so a section it added may go and come back.
pub(crate) fn undoable(change: &Change, own: bool, author: &Author) -> Result<(), ModelError> {
    let same = |(b, a): &(ProjectInfo, ProjectInfo)| {
        b.locked_layers == a.locked_layers
            && b.layer_sets == a.layer_sets
            && (own || b.views == a.views)
    };
    if change.project.as_ref().is_none_or(same) {
        return Ok(());
    }
    person_only(author)
}

/// What is kept of the elevations of a plot that is drawn anew: they stay with their sides, as the
/// marks of a person do, and go with a plot that has other sides. One stays with the longest part
/// of its own edge, or with another edge of its side where that is taken. The one with the least
/// choice goes first, then the front, then the longer side.
pub(crate) fn redrawn(
    m: &Model,
    now: &Plot,
    from: Option<&[Vec<usize>]>,
) -> Option<(ProjectInfo, ProjectInfo)> {
    let edge = |key: &str| key.strip_prefix("elevation.")?.parse::<usize>().ok();
    if !m.project.views.keys().any(|k| edge(k).is_some()) {
        return None;
    }
    let old = m.site.plot.as_ref()?;
    // The new edges that came from an old one.
    let next: Vec<Vec<usize>> = match from {
        Some(f) => (0..old.edges.len())
            .map(|e| (0..f.len()).filter(|&i| f[i].contains(&e)).collect())
            .collect(),
        None => {
            let one = crate::sides::successors(old, now).0;
            one.into_iter().map(|e| e.into_iter().collect()).collect()
        }
    };
    let (was, is) = (crate::sides::lengths(old), crate::sides::lengths(now));
    let front = old.marks.as_ref().and_then(|k| k.front);
    let mut after = m.project.clone();
    after.views.retain(|k, _| edge(k).is_none());
    let mut all: Vec<_> = m
        .project
        .views
        .iter()
        .filter_map(|(key, v)| {
            let e = edge(key)?;
            let (side, length) = was.iter().find(|(own, _)| own.contains(&e))?;
            let to = |e: usize| {
                let mut to = next.get(e).cloned().unwrap_or_default();
                let long = |i: &usize| {
                    is.iter()
                        .find(|(own, _)| own.contains(i))
                        .map_or(0.0, |s| s.1)
                };
                to.sort_by(|a, b| long(b).total_cmp(&long(a)));
                to
            };
            let others = side.iter().copied().filter(|&o| o != e).flat_map(to);
            let places: Vec<usize> = to(e).into_iter().chain(others).collect();
            let behind = !front.is_some_and(|f| side.contains(&f));
            Some((places, behind, *length, v))
        })
        .collect();
    all.sort_by(|a, b| {
        (a.0.len(), a.1)
            .cmp(&(b.0.len(), b.1))
            .then(b.2.total_cmp(&a.2))
    });
    for (places, _, _, v) in all {
        let mut keys = places.iter().map(|e| format!("elevation.{e}"));
        if let Some(key) = keys.find(|k| !after.views.contains_key(k)) {
            after.views.insert(key, v.clone());
        }
    }
    (after.views != m.project.views).then(|| (m.project.clone(), after))
}

/// The kept views, by key.
pub type Views = BTreeMap<String, KeptView>;
