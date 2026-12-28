//! The command set of B0 (specification section 5): argument shapes, validation, and the
//! change set each valid command produces. Validation reads the model and never changes
//! it; a change set, once made, always applies.

use serde::{Deserialize, Serialize};
use serde_json::Value;

use crate::change::{Change, ObjectChange};
use crate::error::{ErrorCode, ModelError, invalid};
use crate::geom::{self, COORDINATE_LIMIT};
use crate::id::{Author, BlockId, LevelId, ObjectId, SketchId, SpaceId, ZoneId};
use crate::object::{
    Body, BoxShape, EdgeData, EntryMethod, Footprint, Location, Model, NumberFormat, Object,
    Parent, Plot, PlotEntry, ProjectInfo, Role, SketchShape, Units, VertexArr,
};
use crate::property::{
    self, Confirm, Define, Retire, SetProperties, SetTarget, keep_given_object, keep_given_project,
    keep_given_site,
};

/// `project.set_info`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct SetInfo {
    /// Project name.
    pub name: String,
    /// Display units.
    pub units: Units,
    /// Number format.
    pub number_format: NumberFormat,
}

/// `project.set_stage`: the design stage the project is now in (R36).
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct SetStage {
    /// `P0` to `P13`.
    pub stage: String,
}

/// `project.set_drawing_scale`: the scale the text on the drawing is written for (B0.24 R26).
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct SetDrawingScale {
    /// 100 for 1:100, from 10 to 50,000; none: the proposed one.
    pub scale: Option<u32>,
}

/// `project.upgrade_catalogue`: records an approved catalogue upgrade in the history
/// (B0.14, D-135). Only the server sends it, after a person's approval of the preview. The
/// project keeps it whole as its last upgrade ([`crate::ProjectInfo::upgrade`]). The core
/// cannot recompute a preview from its fingerprint: the server builds this command from the
/// preview it approved and refuses a preview with no changes.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct UpgradeCatalogue {
    /// The catalogue version the resolved layers record after the upgrade.
    pub catalogue_version: String,
    /// The office layer version the pin moves to; none: no office layer.
    pub office: Option<u32>,
    /// The project layer version the pin moves to; none: no project layer.
    pub project: Option<u32>,
    /// The fingerprint of the preview the person approved, 64 lower-case hex digits.
    pub preview: String,
}

/// `site.set_location`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct SetLocation {
    /// Degrees north.
    pub latitude: f64,
    /// Degrees east.
    pub longitude: f64,
    /// Radians.
    pub north_angle: f64,
}

/// `site.set_plot`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct SetPlot {
    /// The plot outline.
    pub outline: Vec<VertexArr>,
    /// Role and road width of each edge, one per vertex.
    pub edges: Vec<EdgeData>,
    /// How the plot was entered (B0.5). Optional: commands written before B0.5 have none
    /// and read exactly as before, so they are still format version 1.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub entry: Option<PlotEntry>,
    /// The plot before, corrected by hand (B0.27 R21): for each edge, the edges of that plot it
    /// came from, counted from 0; a side divided gives its edge twice, and two joined give both.
    /// What a person marked goes with its edges, so `edges` then says nothing. From version 2.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub from_edges: Option<Vec<Vec<usize>>>,
}

/// `site.set_edge`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct SetEdge {
    /// Edge index, from 0: the edge from vertex `index` to the next.
    pub index: usize,
    /// Its role.
    pub role: Role,
    /// Road width, metres.
    pub road_width: Option<f64>,
}

/// `site.set_front` (B0.27 R2): a person marks the side that is the front; the core gives every
/// other side its role.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct SetFront {
    /// Any edge of the side, from 0.
    pub edge: usize,
    /// The width of the road it faces, metres, where known.
    pub road_width: Option<f64>,
}

/// `site.set_side` (B0.27 R3, R4): a person corrects a side's role, or says that it faces a
/// second road; without a role, the side goes back to the role the core works out.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct SetSide {
    /// Any edge of the side, from 0.
    pub edge: usize,
    /// The role; none for the one worked out.
    pub role: Option<Role>,
    /// The width of the road it faces, metres; only with a role.
    pub road_width: Option<f64>,
}

/// `site.set_bend` (B0.27 R6): a person joins the two sides that meet at a corner into one, or
/// splits a side there; without a reading, the corner goes back to the rule of 5 degrees.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct SetBend {
    /// The corner, from 0.
    pub vertex: usize,
    /// One side there (true), a new one (false), or as the rule reads it (none).
    pub joined: Option<bool>,
}

/// `zone.add`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct ZoneAdd {
    /// New identity.
    pub id: ZoneId,
    /// Parent: the site.
    pub parent: Parent,
    /// Name.
    pub name: String,
    /// Use.
    #[serde(rename = "use")]
    pub use_: String,
}

/// A box footprint of `block.add`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct FreeOutline {
    /// The outline.
    pub outline: Vec<VertexArr>,
}

/// A footprint as given in `block.add`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "lowercase", deny_unknown_fields)]
pub enum FootprintArg {
    /// A box.
    Box(BoxArg),
    /// A free outline.
    Free(FreeOutline),
}

/// A box as given.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct BoxArg {
    /// Centre `[x, y]`, metres.
    pub centre: [f64; 2],
    /// Width, metres.
    pub width: f64,
    /// Depth, metres.
    pub depth: f64,
    /// Rotation, radians.
    pub rotation: f64,
}

impl From<BoxArg> for BoxShape {
    fn from(b: BoxArg) -> Self {
        Self {
            centre: b.centre,
            width: b.width,
            depth: b.depth,
            rotation: b.rotation,
        }
    }
}

/// `block.add`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct BlockAdd {
    /// New identity.
    pub id: BlockId,
    /// Parent: the site or a zone.
    pub parent: Parent,
    /// Name.
    pub name: String,
    /// Footprint.
    pub footprint: FootprintArg,
    /// Floors, at least 1.
    pub floors: u32,
    /// Floor-to-floor height, metres.
    pub floor_height: f64,
    /// Base level, metres.
    pub base_level: f64,
    /// Whether the block comes with one level per floor: true at format version 2
    /// (B0.18), false at version 1, which replays as it was recorded. Set by the registry
    /// from the version, never given in the arguments.
    #[serde(skip)]
    #[cfg_attr(feature = "schema", schemars(skip))]
    pub levels: bool,
}

/// `level.add`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct LevelAdd {
    /// New identity.
    pub id: LevelId,
    /// Parent: a block.
    pub parent: Parent,
    /// Name.
    pub name: String,
    /// Elevation, metres.
    pub elevation: f64,
}

/// `space.add`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct SpaceAdd {
    /// New identity.
    pub id: SpaceId,
    /// Parent: a level.
    pub parent: Parent,
    /// Name.
    pub name: String,
    /// Target area, m².
    pub target_area: Option<f64>,
}

/// A sketch box as given.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct SketchBoxArg {
    /// Centre `[x, y]`, metres.
    pub centre: [f64; 2],
    /// Width, metres.
    pub width: f64,
    /// Depth, metres.
    pub depth: f64,
    /// Rotation, radians.
    pub rotation: f64,
    /// Floors, when set.
    pub floors: Option<u32>,
    /// Floor-to-floor height, metres, when set.
    pub floor_height: Option<f64>,
}

/// A bubble as given.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct BubbleArg {
    /// Centre `[x, y]`, metres.
    pub centre: [f64; 2],
    /// Area, m².
    pub area: f64,
}

/// A free sketch shape as given.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct SketchFreeArg {
    /// The outline.
    pub outline: Vec<VertexArr>,
    /// Floors, when set.
    pub floors: Option<u32>,
    /// Floor-to-floor height, metres, when set.
    pub floor_height: Option<f64>,
}

/// A sketch shape as given in `sketch.add`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "lowercase", deny_unknown_fields)]
pub enum SketchShapeArg {
    /// A box.
    Box(SketchBoxArg),
    /// A bubble.
    Bubble(BubbleArg),
    /// A free shape.
    Free(SketchFreeArg),
}

/// `sketch.add`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct SketchAdd {
    /// New identity.
    pub id: SketchId,
    /// Parent: the site, a block or a level.
    pub parent: Parent,
    /// Label.
    pub label: String,
    /// Target area, m².
    pub target_area: Option<f64>,
    /// Shape.
    pub shape: SketchShapeArg,
}

/// `object.set_parameter`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct SetParameter {
    /// The object.
    pub id: ObjectId,
    /// Parameter name.
    pub name: String,
    /// New value.
    pub value: Value,
}

/// New width and depth of a box.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct Size {
    /// Width, metres.
    pub width: f64,
    /// Depth, metres.
    pub depth: f64,
}

/// `object.transform`: any of move, rotate and new size, applied in that order.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct Transform {
    /// The object.
    pub id: ObjectId,
    /// Move by `[dx, dy]`, metres.
    #[serde(rename = "move")]
    pub move_: Option<[f64; 2]>,
    /// Turn by this angle, radians, about the box centre or the outline's centre of area.
    pub rotate: Option<f64>,
    /// New width and depth, boxes only.
    pub size: Option<Size>,
    /// For a block: its grid and the rooms on its levels move and turn with it, in the same
    /// change (B0.18 T22, the owner's fault O1). The screen sets it on a move or turn, not on a
    /// resize (web.canvas). A move recorded before it existed has none and replays as it did.
    /// Not written when absent.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub with_contents: Option<bool>,
}

/// `object.set_outline`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct SetOutline {
    /// The object.
    pub id: ObjectId,
    /// The new outline.
    pub outline: Vec<VertexArr>,
}

/// `object.reparent`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct Reparent {
    /// The object.
    pub id: ObjectId,
    /// The new parent.
    pub parent: Parent,
}

/// `object.delete`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct Delete {
    /// The object; its children go with it.
    pub id: ObjectId,
}

/// `sketch.promote`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct Promote {
    /// The sketch object.
    pub id: SketchId,
    /// The kind it becomes: `block` (D-030) or `room` (B0.12, D-102).
    pub kind: String,
    /// For a room: the level it stands on. Optional, so commands written before B0.12 read
    /// exactly as before and `sketch.promote` stays at format version 1.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub level: Option<LevelId>,
    /// For a room: its space type, when given.
    #[serde(default, rename = "type", skip_serializing_if = "Option::is_none")]
    pub space_type: Option<String>,
    /// For a block: whether it comes with one level per floor, as [`BlockAdd::levels`]:
    /// true at format version 2 (B0.18). Set by the registry, never given.
    #[serde(skip)]
    #[cfg_attr(feature = "schema", schemars(skip))]
    pub levels: bool,
}

/// `test.label` at its current version 2: sets a sketch object's label. Test kit only.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct TestLabel {
    /// The sketch object.
    pub id: ObjectId,
    /// The new label.
    pub text: String,
}

/// A command, read and upgraded to its current format version.
#[derive(Debug, Clone, PartialEq)]
pub enum Command {
    /// `project.set_info`.
    SetInfo(SetInfo),
    /// `project.set_stage`.
    SetStage(SetStage),
    /// `project.set_drawing_scale`.
    SetDrawingScale(SetDrawingScale),
    /// `view.set`.
    ViewSet(crate::kept::ViewSet),
    /// `view.delete`.
    ViewDelete(crate::kept::ViewDelete),
    /// `view.add_section`.
    ViewAddSection(crate::kept::ViewAddSection),
    /// `layer.lock`.
    LayerLock(crate::kept::LayerLock),
    /// `layer.keep_set`.
    LayerKeepSet(crate::kept::LayerKeepSet),
    /// `project.upgrade_catalogue`.
    UpgradeCatalogue(UpgradeCatalogue),
    /// `space.link`.
    SpaceLink(crate::links::SpaceLink),
    /// `site.set_location`.
    SetLocation(SetLocation),
    /// `site.set_plot`.
    SetPlot(SetPlot),
    /// `site.set_edge`.
    SetEdge(SetEdge),
    /// `site.set_front`.
    SetFront(SetFront),
    /// `site.set_side`.
    SetSide(SetSide),
    /// `site.set_bend`.
    SetBend(SetBend),
    /// `zone.add`.
    ZoneAdd(ZoneAdd),
    /// `block.add`.
    BlockAdd(BlockAdd),
    /// `level.add`.
    LevelAdd(LevelAdd),
    /// `space.add`.
    SpaceAdd(SpaceAdd),
    /// `sketch.add`.
    SketchAdd(SketchAdd),
    /// `object.set_parameter`.
    SetParameter(SetParameter),
    /// `object.transform`.
    Transform(Transform),
    /// `object.set_outline`.
    SetOutline(SetOutline),
    /// `object.reparent`.
    Reparent(Reparent),
    /// `object.delete`.
    Delete(Delete),
    /// `sketch.promote`.
    Promote(Promote),
    /// `object.set_properties` (B0.11).
    SetProperties(SetProperties),
    /// `property.define` (B0.11).
    Define(Define),
    /// `property.retire` (B0.11).
    Retire(Retire),
    /// `property.confirm` (B0.11).
    Confirm(Confirm),
    /// `lod.set_target` (B0.11).
    SetTarget(SetTarget),
    /// `programme.set` (B0.12).
    ProgrammeSet(crate::programme::ProgrammeSet),
    /// `adjacency.set` (B0.12).
    AdjacencySet(crate::programme::AdjacencySet),
    /// `space.place` (B0.12).
    SpacePlace(crate::layout::SpacePlace),
    /// `space.reshape` (B0.12).
    SpaceReshape(crate::layout::SpaceReshape),
    /// `grid.set` (B0.12).
    GridSet(crate::layout::GridSet),
    /// `rules.attach` (B0.6).
    RulesAttach(crate::rules::Attach),
    /// `rules.set_facts` (B0.6).
    RulesSetFacts(crate::rules::SetFacts),
    /// `rules.confirm` (B0.6).
    RulesConfirm(crate::rules::ConfirmValue),
    /// `rules.correct` (B0.6).
    RulesCorrect(crate::rules::Correct),
    /// `rules.update` (B0.6).
    RulesUpdate(crate::rules::Update),
    /// `rules.govern` (B0.20).
    RulesGovern(crate::rules::Govern),
    /// `rules.detach` (B0.6).
    RulesDetach(crate::rules::Detach),
    /// `rules.restore` (B0.9).
    RulesRestore(crate::rules::Restore),
    /// `rules.mark_unverified` (B0.9).
    RulesMarkUnverified(crate::rules::MarkUnverified),
    /// `rules.answer` (B0.27).
    RulesAnswer(crate::rules::AnswerQuestion),
    /// `test.label` (test kit).
    TestLabel(TestLabel),
}

/// Reads typed arguments, turning any shape error into `InvalidArgument`.
pub(crate) fn args<T: for<'de> Deserialize<'de> + Serialize>(
    name: &str,
    v: &Value,
) -> Result<T, ModelError> {
    let read = T::deserialize(v).map_err(|e| invalid(format!("{name}: {e}")))?;
    let written = serde_json::to_value(&read).map_err(|e| invalid(format!("{name}: {e}")))?;
    if unnamed(v, &written) {
        return Err(invalid(format!(
            "{name}: give each record with its field names, not as a list"
        )));
    }
    Ok(read)
}

/// True when `given` holds a record as a plain list of its values, which the reader would
/// take. What finds a field by its name, the hiding of free text (`texts`) and the check of
/// an agent's arguments, would not see into it (security review of 2026-12-23).
fn unnamed(given: &Value, read: &Value) -> bool {
    match (given, read) {
        (Value::Array(_), Value::Object(_)) => true,
        (Value::Object(g), Value::Object(r)) => g
            .iter()
            .any(|(k, x)| r.get(k).is_some_and(|y| unnamed(x, y))),
        (Value::Array(g), Value::Array(r)) => g.iter().zip(r).any(|(x, y)| unnamed(x, y)),
        _ => false,
    }
}

fn finite(v: f64, what: &str, lo: f64, hi: f64) -> Result<(), ModelError> {
    if v.is_finite() && v >= lo && v <= hi {
        Ok(())
    } else {
        Err(invalid(format!("{what} {v} must be between {lo} and {hi}")))
    }
}

fn floors_ok(f: u32) -> Result<(), ModelError> {
    if (1..=1000).contains(&f) {
        Ok(())
    } else {
        Err(invalid(format!("floors {f} must be from 1 to 1000")))
    }
}

/// The highest floor-to-floor height the core takes, metres (backlog 48).
const FLOOR_HEIGHT_MAX: f64 = 100.0;

/// Refuses a floor-to-floor height of 0 m or less, or above 100 m, in plain words with the
/// limit and the value (R5); the numbers, in metres, also go in the error's detail so a
/// screen can write them in feet and inches (D-127 item 2).
pub(crate) fn floor_height_ok(h: f64) -> Result<(), ModelError> {
    if h.is_finite() && h > 0.0 && h <= FLOOR_HEIGHT_MAX {
        Ok(())
    } else {
        Err(invalid(format!(
            "A floor-to-floor height must be more than 0 m and at most {FLOOR_HEIGHT_MAX} m; {h} m was not accepted"
        ))
        .with_detail(serde_json::json!({
            "quantity": "length",
            "value": h,
            "above": 0.0,
            "at_most": FLOOR_HEIGHT_MAX,
        })))
    }
}

fn target_ok(t: Option<f64>) -> Result<(), ModelError> {
    t.map_or(Ok(()), |t| finite(t, "target area", 0.0, 1e10))
}

/// Checks a plot's entry record: a misclosure between 0 and the coordinate limit, and the
/// DXF unit and rotation only on a DXF entry, the rotation finite and at most 1000 radians.
fn entry_ok(e: &PlotEntry) -> Result<(), ModelError> {
    finite(e.misclosure, "misclosure", 0.0, COORDINATE_LIMIT)?;
    if e.method != EntryMethod::Dxf && (e.source_units.is_some() || e.rotation.is_some()) {
        return Err(invalid(
            "source_units and rotation belong to a plot entered from a DXF only",
        ));
    }
    if let Some(r) = e.rotation {
        finite(r, "rotation", -1e3, 1e3)?;
    }
    Ok(())
}

fn edges_ok(edges: &[EdgeData]) -> Result<(), ModelError> {
    for e in edges {
        if let Some(w) = e.road_width {
            finite(w, "road width", 0.0, 1000.0)?;
        }
    }
    Ok(())
}

fn object<'m>(m: &'m Model, id: &ObjectId) -> Result<&'m Object, ModelError> {
    m.objects.get(id).ok_or_else(|| {
        ModelError::new(
            ErrorCode::UnknownIdentity,
            format!("no object {}", id.as_str()),
        )
    })
}

fn fresh(m: &Model, id: &ObjectId) -> Result<(), ModelError> {
    if m.used.contains(id) {
        return Err(ModelError::new(
            ErrorCode::DuplicateIdentity,
            format!(
                "identity {} is in use or was used before; identities are never reused",
                id.as_str()
            ),
        ));
    }
    Ok(())
}

/// The kinds a parent may be for an object of `kind`: `site` or an object kind.
pub(crate) fn allowed_parents(kind: &str) -> &'static [&'static str] {
    match kind {
        "zone" => &["site"],
        "block" => &["site", "zone"],
        "level" => &["block"],
        "space" => &["level"],
        "grid" => &["block"],
        _ => &["site", "block", "level"],
    }
}

fn parent_ok(m: &Model, kind: &str, parent: &Parent) -> Result<(), ModelError> {
    let pk = match parent {
        Parent::Site => "site",
        Parent::Object(id) => object(m, id)?.body.kind(),
    };
    if allowed_parents(kind).contains(&pk) {
        Ok(())
    } else {
        Err(ModelError::new(
            ErrorCode::WrongParent,
            format!(
                "a {kind} cannot sit under a {pk}; it may sit under: {}",
                allowed_parents(kind).join(", ")
            ),
        ))
    }
}

pub(crate) fn add(
    m: &Model,
    id: &ObjectId,
    parent: &Parent,
    body: Body,
) -> Result<Change, ModelError> {
    fresh(m, id)?;
    parent_ok(m, body.kind(), parent)?;
    let o = Object {
        parent: parent.clone(),
        body,
        properties: crate::object::Props::new(),
    };
    check_geometry(&o.body)?;
    Ok(Change::object(ObjectChange {
        id: id.clone(),
        before: None,
        after: Some(o),
    })
    .with_added(id.clone()))
}

/// Checks the numbers and the geometry of a record.
pub(crate) fn check_geometry(body: &Body) -> Result<(), ModelError> {
    numbers_ok(body)?;
    if let Some(shape) = geom::object_shape(body) {
        shape?;
    }
    Ok(())
}

/// Checks the numbers of a record, its shape apart.
pub(crate) fn numbers_ok(body: &Body) -> Result<(), ModelError> {
    match body {
        Body::Block {
            floors,
            floor_height,
            base_level,
            ..
        } => {
            floors_ok(*floors)?;
            floor_height_ok(*floor_height)?;
            finite(*base_level, "base level", -1e4, 1e4)?;
        }
        Body::Level { elevation, .. } => finite(*elevation, "elevation", -1e4, 1e4)?,
        Body::Space { target_area, .. } => target_ok(*target_area)?,
        Body::Sketch {
            target_area, shape, ..
        } => {
            target_ok(*target_area)?;
            match shape {
                SketchShape::Box {
                    floors,
                    floor_height,
                    ..
                }
                | SketchShape::Free {
                    floors,
                    floor_height,
                    ..
                } => {
                    if let Some(f) = floors {
                        floors_ok(*f)?;
                    }
                    if let Some(h) = floor_height {
                        floor_height_ok(*h)?;
                    }
                }
                SketchShape::Bubble { centre, area } => {
                    for c in centre {
                        finite(*c, "centre", -COORDINATE_LIMIT, COORDINATE_LIMIT)?;
                    }
                    if !(area.is_finite() && *area > 0.0 && *area <= 1e10) {
                        return Err(invalid(format!("bubble area {area} must be above 0 m²")));
                    }
                }
            }
        }
        Body::Zone { .. } => {}
        Body::Grid { origin, .. } => {
            for c in origin {
                finite(*c, "origin", -COORDINATE_LIMIT, COORDINATE_LIMIT)?;
            }
        }
    }
    Ok(())
}

fn str_value(v: &Value, name: &str) -> Result<String, ModelError> {
    v.as_str()
        .map(str::to_string)
        .ok_or_else(|| invalid(format!("{name} must be text")))
}

fn num_value(v: &Value, name: &str) -> Result<f64, ModelError> {
    v.as_f64()
        .ok_or_else(|| invalid(format!("{name} must be a number")))
}

fn opt_num(v: &Value, name: &str) -> Result<Option<f64>, ModelError> {
    if v.is_null() {
        Ok(None)
    } else {
        num_value(v, name).map(Some)
    }
}

fn floors_value(v: &Value) -> Result<u32, ModelError> {
    v.as_u64()
        .and_then(|f| u32::try_from(f).ok())
        .ok_or_else(|| invalid("floors must be a whole number from 1 to 1000"))
}

fn opt_floors(v: &Value) -> Result<Option<u32>, ModelError> {
    if v.is_null() {
        Ok(None)
    } else {
        floors_value(v).map(Some)
    }
}

/// The record after setting one parameter.
fn set_parameter(o: &Object, name: &str, v: &Value) -> Result<Object, ModelError> {
    let mut n = o.clone();
    let unknown = || invalid(format!("a {} has no parameter {name:?}", o.body.kind()));
    match &mut n.body {
        Body::Zone { name: nm, use_ } => match name {
            "name" => *nm = str_value(v, name)?,
            "use" => *use_ = str_value(v, name)?,
            _ => return Err(unknown()),
        },
        Body::Block {
            name: nm,
            floors,
            floor_height,
            base_level,
            ..
        } => match name {
            "name" => *nm = str_value(v, name)?,
            "floors" => *floors = floors_value(v)?,
            "floor_height" => *floor_height = num_value(v, name)?,
            "base_level" => *base_level = num_value(v, name)?,
            _ => return Err(unknown()),
        },
        Body::Level {
            name: nm,
            elevation,
            ..
        } => match name {
            "name" => *nm = str_value(v, name)?,
            "elevation" => *elevation = num_value(v, name)?,
            _ => return Err(unknown()),
        },
        Body::Space {
            name: nm,
            target_area,
            ..
        } => match name {
            "name" => *nm = str_value(v, name)?,
            "target_area" => *target_area = opt_num(v, name)?,
            _ => return Err(unknown()),
        },
        Body::Grid { name: nm, .. } => match name {
            "name" => *nm = str_value(v, name)?,
            _ => return Err(unknown()),
        },
        Body::Sketch {
            label,
            target_area,
            shape,
        } => match (name, shape) {
            ("label", _) => *label = str_value(v, name)?,
            ("target_area", _) => *target_area = opt_num(v, name)?,
            ("area", SketchShape::Bubble { area, .. }) => *area = num_value(v, name)?,
            ("floors", SketchShape::Box { floors, .. } | SketchShape::Free { floors, .. }) => {
                *floors = opt_floors(v)?
            }
            (
                "floor_height",
                SketchShape::Box { floor_height, .. } | SketchShape::Free { floor_height, .. },
            ) => *floor_height = opt_num(v, name)?,
            _ => return Err(unknown()),
        },
    }
    Ok(n)
}

/// The record after a transform.
fn transform(o: &Object, t: &Transform) -> Result<Object, ModelError> {
    if t.move_.is_none() && t.rotate.is_none() && t.size.is_none() {
        return Err(invalid(
            "object.transform needs at least one of move, rotate and size",
        ));
    }
    let (dx, dy) = t.move_.map_or((0.0, 0.0), |m| (m[0], m[1]));
    for (v, what) in [(dx, "move x"), (dy, "move y")] {
        finite(v, what, -2.0 * COORDINATE_LIMIT, 2.0 * COORDINATE_LIMIT)?;
    }
    let turn = t.rotate.unwrap_or(0.0);
    finite(turn, "rotate", -1e3, 1e3)?;
    let mut n = o.clone();
    let kind = o.body.kind();
    let move_box = |b: &mut BoxShape| -> Result<(), ModelError> {
        b.centre = [b.centre[0] + dx, b.centre[1] + dy];
        b.rotation += turn;
        if let Some(s) = t.size {
            b.width = s.width;
            b.depth = s.depth;
        }
        Ok(())
    };
    let move_free = |outline: &mut Vec<VertexArr>| -> Result<(), ModelError> {
        if t.size.is_some() {
            return Err(invalid(
                "size applies to boxes only; reshape a free outline with object.set_outline",
            ));
        }
        let moved: Vec<VertexArr> = outline
            .iter()
            .map(|v| [v[0] + dx, v[1] + dy, v[2]])
            .collect();
        *outline = if t.rotate.is_some() {
            let c = geom2d::centroid(&geom::outline_shape(&moved)?).ok_or_else(|| {
                ModelError::new(ErrorCode::InvalidGeometry, "outline has no area")
            })?;
            geom::rotate_outline(&moved, turn, c.x, c.y)
        } else {
            moved
        };
        Ok(())
    };
    match &mut n.body {
        Body::Block {
            footprint: Footprint::Box(b),
            ..
        }
        | Body::Sketch {
            shape: SketchShape::Box { shape: b, .. },
            ..
        } => {
            move_box(b)?;
        }
        Body::Block {
            footprint: Footprint::Free { outline },
            ..
        }
        | Body::Sketch {
            shape: SketchShape::Free { outline, .. },
            ..
        } => move_free(outline)?,
        Body::Sketch {
            shape: SketchShape::Bubble { centre, .. },
            ..
        } => {
            if t.rotate.is_some() || t.size.is_some() {
                return Err(invalid(
                    "a bubble can only be moved; set its area to resize it",
                ));
            }
            *centre = [centre[0] + dx, centre[1] + dy];
        }
        _ => return Err(invalid(format!("a {kind} has no shape to transform"))),
    }
    Ok(n)
}

/// The grid of `block` and the rooms on its levels, moved by `t`'s move and turned by its
/// turn about the moved block's centre (the box centre, or the outline's centre of area), as
/// the block itself was (B0.18 T22, O1). `after` already holds the moved block `moved`.
fn carry(
    after: &Model,
    block: &ObjectId,
    moved: &Object,
    t: &Transform,
    author: &Author,
) -> Result<Change, ModelError> {
    let (dx, dy) = t.move_.map_or((0.0, 0.0), |m| (m[0], m[1]));
    let turn = t.rotate.unwrap_or(0.0);
    // A resize alone carries nothing: the rooms and the grid stay where they are.
    if t.move_.is_none() && t.rotate.is_none() {
        return Ok(Change::default());
    }
    let (cx, cy) = match &moved.body {
        Body::Block {
            footprint: Footprint::Box(b),
            ..
        } => (b.centre[0], b.centre[1]),
        Body::Block {
            footprint: Footprint::Free { outline },
            ..
        } => {
            let c = geom2d::centroid(&geom::outline_shape(outline)?).ok_or_else(|| {
                ModelError::new(ErrorCode::InvalidGeometry, "outline has no area")
            })?;
            (c.x, c.y)
        }
        _ => return Ok(Change::default()),
    };
    let carried = |points: &[VertexArr]| -> Vec<VertexArr> {
        let shifted: Vec<VertexArr> = points
            .iter()
            .map(|v| [v[0] + dx, v[1] + dy, v[2]])
            .collect();
        // No turn asked: none applied, so a pure move adds no rounding (review of 130).
        if t.rotate.is_some() {
            geom::rotate_outline(&shifted, turn, cx, cy)
        } else {
            shifted
        }
    };
    let mut out = Change::default();
    let mut grid = None;
    if let Some(g) = after.grid_of(block)
        && let Some(o) = after.objects.get(&g)
    {
        let mut n = o.clone();
        if let Body::Grid { origin, .. } = &mut n.body {
            let p = carried(&[[origin[0], origin[1], 0.0]])[0];
            *origin = [p[0], p[1]];
        }
        out.objects.extend(Change::replace(&g, o, n).objects);
        grid = Some(g);
    }
    let levels: Vec<&ObjectId> = after
        .objects
        .iter()
        .filter(|(_, o)| {
            matches!(o.body, Body::Level { .. }) && o.parent == Parent::Object(block.clone())
        })
        .map(|(id, _)| id)
        .collect();
    for (id, o) in &after.objects {
        let on_level = matches!(&o.parent, Parent::Object(l) if levels.contains(&l));
        if let (
            true,
            Body::Space {
                outline: Some(outline),
                ..
            },
        ) = (on_level, &o.body)
        {
            let mut n = o.clone();
            if let Body::Space {
                outline: Some(points),
                ..
            } = &mut n.body
            {
                *points = carried(outline);
            }
            out.objects.extend(Change::replace(id, o, n).objects);
        }
    }
    match grid {
        Some(g) if turn != 0.0 => crate::layout::then(after, out, |next| {
            let old = next
                .objects
                .get(&g)
                .and_then(|o| o.properties.get("arc.grid.rotation"))
                .and_then(|r| r.value.as_f64())
                .unwrap_or(0.0);
            // Kept within half a turn either way, so turns that cancel out leave 0 and not a
            // full turn of 2π, which would read as a turned grid (review of 130).
            let new = (old + turn + std::f64::consts::PI).rem_euclid(std::f64::consts::TAU)
                - std::f64::consts::PI;
            let new = if new.abs() < geom2d::tolerance::ANGLE {
                0.0
            } else {
                new
            };
            crate::layout::set_props(
                next,
                &g,
                &[("arc.grid.rotation", serde_json::json!(new))],
                author,
            )
        }),
        _ => Ok(out),
    }
}

/// `change`, followed by the levels of every block whose floors, floor height or base
/// level it changes (B0.18, R2), as one change.
pub(crate) fn follow_blocks(m: &Model, change: Change) -> Result<Change, ModelError> {
    let storeys = |o: &Option<Object>| match o.as_ref().map(|o| &o.body) {
        Some(Body::Block {
            floors,
            floor_height,
            base_level,
            ..
        }) => Some((*floors, floor_height.to_bits(), base_level.to_bits())),
        _ => None,
    };
    let moved: Vec<ObjectId> = change
        .objects
        .iter()
        .filter(|c| c.before.is_some() && storeys(&c.after).is_some())
        .filter(|c| storeys(&c.before) != storeys(&c.after))
        .map(|c| c.id.clone())
        .collect();
    let mut out = change;
    for id in moved {
        out = crate::layout::then(m, out, |after| crate::levels::follow(after, &id, false))?;
    }
    Ok(out)
}

impl Command {
    /// Validates the command against the model and returns its change set. Never changes
    /// the model. `author` is who gives the command: property values record it (D-088).
    ///
    /// # Errors
    ///
    /// The error that explains why the command cannot be applied.
    pub fn plan(&self, m: &Model, author: &Author) -> Result<Change, ModelError> {
        let mut change = self.plan_records(m, author)?;
        // A design command that changes a core field drops the note of who gave it.
        if !matches!(
            self,
            Self::SetProperties(_) | Self::Confirm(_) | Self::SetTarget(_) | Self::Retire(_)
        ) {
            if let Some((b, a)) = change.project.as_mut() {
                keep_given_project(m.catalogue(), b, a);
            }
            if let Some((b, a)) = change.site.as_mut() {
                keep_given_site(m.catalogue(), b, a);
            }
            for c in &mut change.objects {
                if let (Some(b), Some(a)) = (&c.before, c.after.as_mut()) {
                    keep_given_object(m, b, a);
                }
            }
        }
        Ok(change)
    }

    fn plan_records(&self, m: &Model, author: &Author) -> Result<Change, ModelError> {
        match self {
            Self::SetProperties(a) => follow_blocks(m, property::plan_set(m, a, author, None)?),
            Self::Define(a) => property::plan_define(m, a),
            Self::Retire(a) => property::plan_retire(m, a),
            Self::Confirm(a) => property::plan_confirm(m, a, author),
            Self::SetTarget(a) => property::plan_target(m, a, author),
            Self::ProgrammeSet(a) => crate::programme::plan_programme(m, a),
            Self::AdjacencySet(a) => crate::programme::plan_adjacency(m, a),
            Self::SpacePlace(a) => crate::layout::plan_place(m, a, author),
            Self::SpaceReshape(a) => crate::layout::plan_reshape(m, a),
            Self::GridSet(a) => crate::layout::plan_grid(m, a, author),
            Self::RulesAttach(a) => crate::rules::plan_attach(m, a, author),
            Self::RulesSetFacts(a) => crate::rules::plan_facts(m, a),
            Self::RulesConfirm(a) => crate::rules::plan_confirm(m, a, author),
            Self::RulesCorrect(a) => crate::rules::plan_correct(m, a, author),
            Self::RulesUpdate(a) => crate::rules::plan_update(m, a, author),
            Self::RulesGovern(a) => crate::rules::plan_govern(m, a, author),
            Self::RulesDetach(_) => crate::rules::plan_detach(m, author),
            Self::RulesRestore(a) => crate::rules::plan_restore(m, a, author),
            Self::RulesMarkUnverified(a) => crate::rules::plan_mark_unverified(m, a, author),
            Self::RulesAnswer(a) => crate::rules::plan_answer(m, a, author),
            Self::SetInfo(a) => {
                if a.number_format.decimals > 6 {
                    return Err(invalid(format!(
                        "decimals {} must be from 0 to 6",
                        a.number_format.decimals
                    )));
                }
                // The units are the core's own field: an agent's value would change how every
                // value is shown before a person saw it, so only a person changes them, as
                // `object.set_properties` already rules (security review of B0.14 T4).
                if author.agent_run.is_some() && a.units != m.project.units {
                    return Err(ModelError::new(
                        ErrorCode::InvalidArgument,
                        "only a person can change the project's length unit; suggest it instead",
                    )
                    .with_module_code("core.model.unit_needs_a_person"));
                }
                let after = ProjectInfo {
                    name: a.name.clone(),
                    units: a.units,
                    number_format: a.number_format,
                    ..m.project.clone()
                };
                Ok(Change::project(m.project.clone(), after))
            }
            Self::ViewSet(a) => crate::kept::plan_view(m, a, author),
            Self::ViewDelete(a) => crate::kept::plan_delete(m, a, author),
            Self::ViewAddSection(a) => crate::kept::plan_section(m, a),
            Self::LayerLock(a) => crate::kept::plan_lock(m, a, author),
            Self::LayerKeepSet(a) => crate::kept::plan_set(m, a, author),
            Self::SpaceLink(a) => crate::links::plan_link(m, a),
            Self::UpgradeCatalogue(a) => {
                // An upgrade follows a person's approval of its preview (D-135): an agent's
                // would move the catalogue every result is computed from.
                if author.agent_run.is_some() {
                    return Err(ModelError::new(
                        ErrorCode::InvalidArgument,
                        "only a person's approved upgrade changes the project's catalogue",
                    )
                    .with_module_code("core.model.upgrade_needs_a_person"));
                }
                let hex = a.preview.len() == 64
                    && a.preview
                        .bytes()
                        .all(|b| matches!(b, b'0'..=b'9' | b'a'..=b'f'));
                if !hex {
                    return Err(invalid(
                        "the preview is named by its fingerprint, 64 lower-case hex digits",
                    ));
                }
                if a.catalogue_version.trim().is_empty() {
                    return Err(invalid("the catalogue version is not empty"));
                }
                // Every upgrade names its own preview, so a step that changes nothing is
                // refused rather than kept (D-135, review of T11a).
                if m.project.upgrade.as_ref() == Some(a) {
                    return Err(invalid(
                        "the project is already at this upgrade: there is nothing to upgrade",
                    )
                    .with_module_code("core.model.nothing_to_upgrade"));
                }
                let after = ProjectInfo {
                    upgrade: Some(a.clone()),
                    ..m.project.clone()
                };
                Ok(Change::project(m.project.clone(), after))
            }
            Self::SetStage(a) => {
                let known = a
                    .stage
                    .strip_prefix('P')
                    .filter(|n| n == &"0" || !n.starts_with('0'))
                    .and_then(|n| n.parse::<u8>().ok())
                    .is_some_and(|n| n <= 13);
                if !known {
                    return Err(invalid(format!(
                        "design stage {:?} is not one of P0 to P13",
                        a.stage
                    )));
                }
                let after = ProjectInfo {
                    stage: a.stage.clone(),
                    ..m.project.clone()
                };
                Ok(Change::project(m.project.clone(), after))
            }
            Self::SetDrawingScale(a) => {
                if author.agent_run.is_some() {
                    return Err(ModelError::new(
                        crate::ErrorCode::InvalidArgument,
                        "a person chooses the drawing scale",
                    )
                    .with_module_code("core.model.scale_needs_a_person"));
                }
                if a.scale.is_some_and(|s| !crate::scale::RANGE.contains(&s)) {
                    return Err(invalid("a drawing scale is from 1:10 to 1:50,000"));
                }
                let after = ProjectInfo {
                    drawing_scale: a.scale,
                    ..m.project.clone()
                };
                Ok(Change::project(m.project.clone(), after))
            }
            Self::SetLocation(a) => {
                finite(a.latitude, "latitude", -90.0, 90.0)?;
                finite(a.longitude, "longitude", -180.0, 180.0)?;
                finite(a.north_angle, "north angle", -1e3, 1e3)?;
                let mut after = m.site.clone();
                after.location = Some(Location {
                    latitude: a.latitude,
                    longitude: a.longitude,
                    north_angle: a.north_angle,
                });
                Ok(Change::site(m.site.clone(), after))
            }
            Self::SetPlot(a) => {
                geom::outline_shape(&a.outline)?;
                if a.edges.len() != a.outline.len() {
                    return Err(invalid(format!(
                        "the plot has {} edges but {} edge entries were given; give one per edge",
                        a.outline.len(),
                        a.edges.len()
                    )));
                }
                edges_ok(&a.edges)?;
                if let Some(e) = &a.entry {
                    entry_ok(e)?;
                }
                let mut after = m.site.clone();
                let mut plot = Plot {
                    outline: a.outline.clone(),
                    edges: a.edges.clone(),
                    entry: a.entry,
                    marks: None,
                };
                match &a.from_edges {
                    Some(from) => crate::sides::follow(m.site.plot.as_ref(), &mut plot, from)?,
                    None => crate::sides::carry(m.site.plot.as_ref(), &mut plot),
                }
                let project = crate::kept::redrawn(m, &plot, a.from_edges.as_deref());
                after.plot = Some(plot);
                Ok(Change {
                    project,
                    ..Change::site(m.site.clone(), after)
                })
            }
            Self::SetEdge(a) => {
                let plot = m.site.plot.as_ref().ok_or_else(|| {
                    invalid("the site has no plot yet; set it with site.set_plot")
                })?;
                if a.index >= plot.edges.len() {
                    return Err(invalid(format!(
                        "edge {} does not exist; the plot has {} edges, from 0",
                        a.index,
                        plot.edges.len()
                    )));
                }
                let e = EdgeData {
                    role: a.role,
                    road_width: a.road_width,
                };
                edges_ok(&[e])?;
                if plot.marks.is_some() {
                    // On a plot whose front was marked, an edge belongs to its side.
                    let side = SetSide {
                        edge: a.index,
                        role: Some(a.role),
                        road_width: a.road_width,
                    };
                    return crate::sides::plan_side(m, &side, author);
                }
                let mut after = m.site.clone();
                if let Some(p) = after.plot.as_mut() {
                    p.edges[a.index] = e;
                }
                Ok(Change::site(m.site.clone(), after))
            }
            Self::SetFront(a) => {
                edges_ok(&[EdgeData {
                    role: Role::Front,
                    road_width: a.road_width,
                }])?;
                crate::sides::plan_front(m, a, author)
            }
            Self::SetSide(a) => {
                edges_ok(&[EdgeData {
                    role: a.role.unwrap_or(Role::Side),
                    road_width: a.road_width,
                }])?;
                crate::sides::plan_side(m, a, author)
            }
            Self::SetBend(a) => crate::sides::plan_bend(m, a, author),
            Self::ZoneAdd(a) => add(
                m,
                &a.id.any(),
                &a.parent,
                Body::Zone {
                    name: a.name.clone(),
                    use_: a.use_.clone(),
                },
            ),
            Self::BlockAdd(a) => {
                let footprint = match &a.footprint {
                    FootprintArg::Box(b) => Footprint::Box((*b).into()),
                    FootprintArg::Free(f) => Footprint::Free {
                        outline: f.outline.clone(),
                    },
                };
                let body = Body::Block {
                    name: a.name.clone(),
                    footprint,
                    floors: a.floors,
                    floor_height: a.floor_height,
                    base_level: a.base_level,
                };
                let block = add(m, &a.id.any(), &a.parent, body)?;
                if a.levels {
                    crate::layout::then(m, block, |after| {
                        crate::levels::follow(after, &a.id.any(), true)
                    })
                } else {
                    Ok(block)
                }
            }
            Self::LevelAdd(a) => add(
                m,
                &a.id.any(),
                &a.parent,
                Body::Level {
                    name: a.name.clone(),
                    elevation: a.elevation,
                    floor: None,
                },
            ),
            Self::SpaceAdd(a) => add(
                m,
                &a.id.any(),
                &a.parent,
                Body::Space {
                    name: a.name.clone(),
                    target_area: a.target_area,
                    outline: None,
                    fulfils: None,
                    aligned_to: Vec::new(),
                },
            ),
            Self::SketchAdd(a) => {
                let shape = match &a.shape {
                    SketchShapeArg::Box(b) => SketchShape::Box {
                        shape: BoxShape {
                            centre: b.centre,
                            width: b.width,
                            depth: b.depth,
                            rotation: b.rotation,
                        },
                        floors: b.floors,
                        floor_height: b.floor_height,
                    },
                    SketchShapeArg::Bubble(b) => SketchShape::Bubble {
                        centre: b.centre,
                        area: b.area,
                    },
                    SketchShapeArg::Free(f) => SketchShape::Free {
                        outline: f.outline.clone(),
                        floors: f.floors,
                        floor_height: f.floor_height,
                    },
                };
                add(
                    m,
                    &a.id.any(),
                    &a.parent,
                    Body::Sketch {
                        label: a.label.clone(),
                        target_area: a.target_area,
                        shape,
                    },
                )
            }
            Self::SetParameter(a) => {
                let o = object(m, &a.id)?;
                if a.name == "elevation" {
                    crate::levels::fixed(m, o)?;
                }
                let n = set_parameter(o, &a.name, &a.value)?;
                check_geometry(&n.body)?;
                follow_blocks(m, Change::replace(&a.id, o, n))
            }
            Self::Transform(a) => {
                let o = object(m, &a.id)?;
                let n = transform(o, a)?;
                check_geometry(&n.body)?;
                let change = Change::replace(&a.id, o, n.clone());
                if a.with_contents == Some(true) && matches!(o.body, Body::Block { .. }) {
                    crate::layout::then(m, change, |after| carry(after, &a.id, &n, a, author))
                } else {
                    Ok(change)
                }
            }
            Self::SetOutline(a) => {
                let o = object(m, &a.id)?;
                let mut n = o.clone();
                match &mut n.body {
                    Body::Block {
                        footprint: Footprint::Free { outline },
                        ..
                    }
                    | Body::Sketch {
                        shape: SketchShape::Free { outline, .. },
                        ..
                    } => outline.clone_from(&a.outline),
                    _ => {
                        return Err(invalid(format!(
                            "only a free shape or a free footprint has an outline to set; this is a {} {}",
                            o.body.shape_kind().unwrap_or(""),
                            o.body.kind()
                        )));
                    }
                }
                check_geometry(&n.body)?;
                Ok(Change::replace(&a.id, o, n))
            }
            Self::Reparent(a) => {
                let o = object(m, &a.id)?;
                if a.parent == Parent::Object(a.id.clone()) {
                    return Err(ModelError::new(
                        ErrorCode::WrongParent,
                        "an object cannot sit under itself",
                    ));
                }
                parent_ok(m, o.body.kind(), &a.parent)?;
                if a.parent == o.parent {
                    return Err(invalid("the object already sits under that parent"));
                }
                let mut n = o.clone();
                n.parent = a.parent.clone();
                Ok(Change::replace(&a.id, o, n))
            }
            Self::Delete(a) => {
                crate::levels::fixed(m, object(m, &a.id)?)?;
                let changes = m
                    .subtree(&a.id)
                    .into_iter()
                    .map(|id| {
                        let before = m.objects.get(&id).cloned();
                        ObjectChange {
                            id,
                            before,
                            after: None,
                        }
                    })
                    .collect();
                Ok(Change::objects(changes))
            }
            Self::Promote(a) if a.kind == "room" => {
                let o = object(m, &a.id.any())?;
                let n = crate::layout::promoted_room(
                    m,
                    o,
                    a.level.as_ref().map(LevelId::any).as_ref(),
                )?;
                check_geometry(&n.body)?;
                let first = Change::replace(&a.id.any(), o, n);
                match &a.space_type {
                    Some(t) => {
                        crate::programme::known_type(m.catalogue(), t)?;
                        crate::layout::then(m, first, |after| {
                            crate::layout::set_props(
                                after,
                                &a.id.any(),
                                &[("arc.space.type", Value::String(t.clone()))],
                                author,
                            )
                        })
                    }
                    None => Ok(first),
                }
            }
            Self::Promote(a) => {
                let o = object(m, &a.id.any())?;
                if a.kind != "block" {
                    return Err(invalid(format!(
                        "promotion to {:?} is not available; a sketch object can become an element or a room",
                        a.kind
                    )));
                }
                let Body::Sketch { label, shape, .. } = &o.body else {
                    return Err(invalid(format!(
                        "only a sketch object can be promoted; this is {}",
                        o.body.in_words()
                    )));
                };
                let (footprint, floors, floor_height) = match shape {
                    SketchShape::Bubble { .. } => {
                        return Err(invalid(
                            "a bubble cannot become an element; turn it into a box first",
                        ));
                    }
                    SketchShape::Box {
                        shape,
                        floors,
                        floor_height,
                    } => (Footprint::Box(*shape), *floors, *floor_height),
                    SketchShape::Free {
                        outline,
                        floors,
                        floor_height,
                    } => (
                        Footprint::Free {
                            outline: outline.clone(),
                        },
                        *floors,
                        *floor_height,
                    ),
                };
                let (Some(floors), Some(floor_height)) = (floors, floor_height) else {
                    let missing = match (floors, floor_height) {
                        (None, None) => "floors and floor height",
                        (None, _) => "floors",
                        _ => "floor height",
                    };
                    return Err(invalid(&format!(
                        "Type the {missing} of \"{label}\" in its Parameters before promoting it to an element"
                    )));
                };
                parent_ok(m, "block", &o.parent)?;
                let n = Object {
                    parent: o.parent.clone(),
                    properties: o.properties.clone(),
                    body: Body::Block {
                        name: label.clone(),
                        footprint,
                        floors,
                        floor_height,
                        base_level: 0.0,
                    },
                };
                check_geometry(&n.body)?;
                let block = Change::replace(&a.id.any(), o, n);
                if a.levels {
                    crate::layout::then(m, block, |after| {
                        crate::levels::follow(after, &a.id.any(), true)
                    })
                } else {
                    Ok(block)
                }
            }
            Self::TestLabel(a) => {
                let o = object(m, &a.id)?;
                let n = set_parameter(o, "label", &Value::String(a.text.clone()))?;
                Ok(Change::replace(&a.id, o, n))
            }
        }
    }
}
