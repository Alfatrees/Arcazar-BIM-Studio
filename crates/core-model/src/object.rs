//! The records of the model: project, site and objects with their parameters. Derived
//! values are not stored here; see `derived.rs`. Lengths in metres, angles in radians,
//! latitude and longitude in degrees (the geographic convention).

use std::collections::{BTreeMap, BTreeSet};

use serde::de::Error as _;
use serde::{Deserialize, Deserializer, Serialize, Serializer};

use crate::id::{AgentRunId, ObjectId, PersonId};

/// A vertex `[x, y, bulge]` of an outline, in the form of B0.2.
pub type VertexArr = [f64; 3];

/// How a property value was given (D-088 item 3).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "lowercase")]
pub enum GivenBy {
    /// Typed or chosen by a person.
    Person,
    /// Given by an agent run: proposed until a person confirms it.
    Agent,
    /// Read from an imported file, at a person's command.
    Import,
}

/// Who gave a property value (D-088 item 3).
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct Given {
    /// How it was given.
    pub by: GivenBy,
    /// The person, or the person who started the agent run.
    pub person: PersonId,
    /// The agent run, when an agent gave it.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub agent_run: Option<AgentRunId>,
    /// True for an agent's value no person has confirmed yet.
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    pub proposed: bool,
    /// The person who confirmed an agent's value.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub confirmed_by: Option<PersonId>,
}

/// One stored property: its value and who gave it. For a property held in the core's own
/// field (a block's width), `value` is `null` and only who gave it is kept (D-088 item 2).
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct PropRecord {
    /// The value, in SI units; `null` when it lives in the core's own field.
    #[serde(default, skip_serializing_if = "serde_json::Value::is_null")]
    pub value: serde_json::Value,
    /// Who gave it.
    pub given: Given,
}

/// Property values by property identifier, such as `arc.fire_rating`.
pub type Props = BTreeMap<String, PropRecord>;

/// One of the project's own properties, `prj.<name>` (D-088 item 7).
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct ProjectDef {
    /// English label.
    pub label: String,
    /// `bool`, `int`, `number`, `text`, `choice` or `date`.
    #[serde(rename = "type")]
    pub data_type: String,
    /// SI unit, one of the catalogue's units, when it has one.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub unit: Option<String>,
    /// Allowed values of a `choice`.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub values: Option<Vec<String>>,
    /// Smallest allowed value, inclusive.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub min: Option<f64>,
    /// Largest allowed value, inclusive.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub max: Option<f64>,
    /// The kinds it applies to.
    pub kinds: Vec<String>,
    /// The stage it is required from, if any.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub required_from: Option<String>,
    /// True once retired: no value may be given, and the name is never used again.
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    pub retired: bool,
}

/// Display units of the project.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub enum Units {
    /// Metres.
    #[serde(rename = "m")]
    Metres,
    /// Millimetres.
    #[serde(rename = "mm")]
    Millimetres,
    /// Feet, as decimal feet.
    #[serde(rename = "ft")]
    Feet,
    /// Centimetres (B0.11, D-071).
    #[serde(rename = "cm")]
    Centimetres,
    /// Feet and inches, 12′ 6″ (B0.11, D-071).
    #[serde(rename = "ft_in")]
    FeetInches,
}

/// How digits are grouped when a number is shown.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "lowercase")]
pub enum Grouping {
    /// 1,234,567.
    International,
    /// 12,34,567.
    Indian,
}

/// How numbers are shown.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct NumberFormat {
    /// Decimals shown, 0 to 6.
    pub decimals: u8,
    /// Grouping of digits.
    pub grouping: Grouping,
}

/// The project's own parameters.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct ProjectInfo {
    /// Name.
    pub name: String,
    /// Display units.
    pub units: Units,
    /// Number format.
    pub number_format: NumberFormat,
    /// Property values (B0.11). Not written when empty, so older state hashes stay.
    #[serde(default, skip_serializing_if = "BTreeMap::is_empty")]
    pub properties: Props,
    /// The space programme (B0.12). Not written when absent.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub programme: Option<crate::programme::Programme>,
    /// The project's changes to the library's relationships between space types (B0.12).
    /// Not written when empty.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub adjacency: Vec<crate::programme::PairRule>,
    /// The design stage, `P0` to `P13` (B0.14, R36): `P0` when the project is made, changed
    /// only by `project.set_stage`. Not written at `P0`, so older state hashes stay.
    #[serde(default = "first_stage", skip_serializing_if = "is_first_stage")]
    pub stage: String,
    /// The scale its text and symbols are drawn for: 100 for 1:100 (B0.24 R26). None: the one
    /// [`crate::Model::drawing_scale`] proposes. Not written when none, so older state hashes stay.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub drawing_scale: Option<u32>,
    /// The project's last approved catalogue upgrade, as `project.upgrade_catalogue` carried
    /// it: the catalogue version its layers record, the layer versions and the preview
    /// (D-135); none before any. Not written when none, so older state hashes stay.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub upgrade: Option<crate::command::UpgradeCatalogue>,
    /// The project's rules: the attached rule sheet and the site facts (B0.6). Not written
    /// when none, so older state hashes stay.
    // Boxed: a sheet is large, and the project record is moved often.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub rules: Option<Box<crate::rules::Rules>>,
    /// The answers to the open questions of the bye-law, oldest first (B0.27 R12): the
    /// project's, so they stay when the sheet changes. Not written when empty.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub rule_answers: Vec<crate::rules::RuleAnswer>,
    /// What is kept of the views, by key (B0.28). Not written when empty.
    #[serde(default, skip_serializing_if = "BTreeMap::is_empty")]
    pub views: crate::kept::Views,
    /// The layers a person has locked (B0.28). Not written when empty.
    #[serde(default, skip_serializing_if = "std::collections::BTreeSet::is_empty")]
    #[cfg_attr(feature = "schema", schemars(with = "Vec<String>"))]
    pub locked_layers: std::collections::BTreeSet<String>,
    /// The sets of layer states, by name (B0.28). Not written when empty.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub layer_sets: Vec<crate::kept::LayerSet>,
}

/// The stage a project starts at.
pub const FIRST_STAGE: &str = "P0";

fn first_stage() -> String {
    FIRST_STAGE.to_string()
}

fn is_first_stage(s: &str) -> bool {
    s == FIRST_STAGE
}

impl Default for ProjectInfo {
    fn default() -> Self {
        Self {
            name: String::new(),
            units: Units::Metres,
            number_format: NumberFormat {
                decimals: 2,
                grouping: Grouping::International,
            },
            properties: Props::new(),
            programme: None,
            adjacency: Vec::new(),
            stage: first_stage(),
            drawing_scale: None,
            upgrade: None,
            rules: None,
            rule_answers: Vec::new(),
            views: BTreeMap::new(),
            locked_layers: std::collections::BTreeSet::new(),
            layer_sets: Vec::new(),
        }
    }
}

/// The role of a plot edge.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "lowercase")]
pub enum Role {
    /// Faces the road.
    Front,
    /// Opposite the front.
    Rear,
    /// Any other edge.
    Side,
}

/// One plot edge's data: the edge from vertex `i` to vertex `i + 1`.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct EdgeData {
    /// Its role.
    pub role: Role,
    /// Width of the road it faces, in metres.
    pub road_width: Option<f64>,
}

/// The plot: its outline and the data of each edge.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct Plot {
    /// The outline as given.
    pub outline: Vec<VertexArr>,
    /// One entry per edge.
    pub edges: Vec<EdgeData>,
    /// How the plot was entered (B0.5). Absent for plots set before B0.5, and then not
    /// written at all, so their state hash is unchanged.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub entry: Option<PlotEntry>,
    /// What a person marked on its sides (B0.27). Absent, and not written, until they mark the
    /// front, correct a side or split or join one with the commands of B0.27; then the roles in
    /// `edges` are worked out from it.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub marks: Option<crate::sides::Marks>,
}

/// The way a plot was entered (B0.5 specification section 5, "Plot entry").
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "snake_case")]
pub enum EntryMethod {
    /// Traced by clicks on the map.
    Trace,
    /// A start point and direction, then each side's length and interior angle.
    SidesAngles,
    /// A start point, then a bearing and a distance for each side.
    Bearings,
    /// An outline picked from a DXF drawing.
    Dxf,
}

/// How a traverse that did not return to its start was closed.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "snake_case")]
pub enum PlotClosing {
    /// Not corrected: the last side taken to end at the start point.
    None,
    /// A straight edge added from the last point back to the first.
    StraightEdge,
    /// The error spread over the sides in proportion to their lengths (compass rule).
    Compass,
}

/// A drawing's unit of length, by its short name: `mm`, `cm`, `dm`, `m`, `km`, `in`, `ft`,
/// `us_ft` or `yd` (`geom2d::LengthUnit`).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct SourceUnits(pub geom2d::LengthUnit);

impl Serialize for SourceUnits {
    fn serialize<S: Serializer>(&self, s: S) -> Result<S::Ok, S::Error> {
        s.serialize_str(self.0.name())
    }
}

impl<'de> Deserialize<'de> for SourceUnits {
    fn deserialize<D: Deserializer<'de>>(d: D) -> Result<Self, D::Error> {
        let s = String::deserialize(d)?;
        geom2d::LengthUnit::from_name(&s).map(Self).ok_or_else(|| {
            let names: Vec<&str> = geom2d::LengthUnit::ALL.iter().map(|u| u.name()).collect();
            D::Error::custom(format!(
                "unknown unit {s:?}; use one of {}",
                names.join(", ")
            ))
        })
    }
}

#[cfg(feature = "schema")]
impl schemars::JsonSchema for SourceUnits {
    fn schema_name() -> std::borrow::Cow<'static, str> {
        "SourceUnits".into()
    }
    fn json_schema(_: &mut schemars::SchemaGenerator) -> schemars::Schema {
        let names: Vec<serde_json::Value> = geom2d::LengthUnit::ALL
            .iter()
            .map(|u| serde_json::json!({"const": u.name(), "type": "string"}))
            .collect();
        schemars::json_schema!({
            "description": "A drawing's unit of length, by its short name.",
            "oneOf": names
        })
    }
}

/// How the plot was entered: recorded with `site.set_plot` (B0.5), so the misclosure and
/// the choice made about it stay with the plot.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct PlotEntry {
    /// The way it was entered.
    pub method: EntryMethod,
    /// Distance from the start point to where the last side ended, metres; 0 when the
    /// outline closed by itself.
    pub misclosure: f64,
    /// How it was closed.
    pub closing: PlotClosing,
    /// For a DXF: the drawing's unit as confirmed by the person.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub source_units: Option<SourceUnits>,
    /// For a DXF: the turn applied when placing it, radians, counter-clockwise.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub rotation: Option<f64>,
}

/// The site's location.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct Location {
    /// Degrees north, −90 to 90.
    pub latitude: f64,
    /// Degrees east, −180 to 180.
    pub longitude: f64,
    /// Angle of north from the model's y axis, radians, counter-clockwise.
    pub north_angle: f64,
}

/// The site's own parameters.
#[derive(Debug, Clone, PartialEq, Default, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct SiteInfo {
    /// Where it is.
    pub location: Option<Location>,
    /// The plot.
    pub plot: Option<Plot>,
    /// Property values (B0.11). Not written when empty, so older state hashes stay.
    #[serde(default, skip_serializing_if = "BTreeMap::is_empty")]
    pub properties: Props,
}

/// Where an object sits: under the site, or under another object.
#[derive(Debug, Clone, PartialEq, Eq, PartialOrd, Ord)]
pub enum Parent {
    /// The site.
    Site,
    /// Another object.
    Object(ObjectId),
}

impl Parent {
    /// `site` or the identity.
    #[must_use]
    pub fn as_str(&self) -> &str {
        match self {
            Self::Site => "site",
            Self::Object(id) => id.as_str(),
        }
    }
}

#[cfg(feature = "schema")]
impl schemars::JsonSchema for Parent {
    fn schema_name() -> std::borrow::Cow<'static, str> {
        "Parent".into()
    }
    fn json_schema(_: &mut schemars::SchemaGenerator) -> schemars::Schema {
        schemars::json_schema!({
            "description": "`site`, or the identity of the parent object.",
            "type": "string",
            "pattern": "^(site|[0-9a-f]{32})$"
        })
    }
}

impl Serialize for Parent {
    fn serialize<S: Serializer>(&self, s: S) -> Result<S::Ok, S::Error> {
        s.serialize_str(self.as_str())
    }
}

impl<'de> Deserialize<'de> for Parent {
    fn deserialize<D: Deserializer<'de>>(d: D) -> Result<Self, D::Error> {
        let s = String::deserialize(d)?;
        if s == "site" {
            Ok(Self::Site)
        } else {
            ObjectId::parse(&s)
                .map(Self::Object)
                .map_err(|e| D::Error::custom(e.message))
        }
    }
}

/// A box: centre, width along its own x, depth along its own y, rotation.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct BoxShape {
    /// Centre `[x, y]`, metres.
    pub centre: [f64; 2],
    /// Width, metres, above 0.
    pub width: f64,
    /// Depth, metres, above 0.
    pub depth: f64,
    /// Rotation, radians, counter-clockwise.
    pub rotation: f64,
}

/// A block's footprint.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "lowercase")]
pub enum Footprint {
    /// A box.
    Box(BoxShape),
    /// A free outline.
    Free {
        /// The outline.
        outline: Vec<VertexArr>,
    },
}

/// A sketch object's shape.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "lowercase")]
pub enum SketchShape {
    /// A box, with an optional number of floors.
    Box {
        /// The box.
        #[serde(flatten)]
        shape: BoxShape,
        /// Floors, when set.
        floors: Option<u32>,
        /// Floor-to-floor height, metres, when set.
        floor_height: Option<f64>,
    },
    /// A bubble: a circle of a given area. No scale, never counted in site totals.
    Bubble {
        /// Centre `[x, y]`, metres.
        centre: [f64; 2],
        /// Area, m², above 0.
        area: f64,
    },
    /// A free outline, with an optional number of floors.
    Free {
        /// The outline.
        outline: Vec<VertexArr>,
        /// Floors, when set.
        floors: Option<u32>,
        /// Floor-to-floor height, metres, when set.
        floor_height: Option<f64>,
    },
}

/// The kind of an object and its parameters.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(tag = "kind", rename_all = "lowercase")]
pub enum Body {
    /// A part of the site with one use.
    Zone {
        /// Name.
        name: String,
        /// Use.
        #[serde(rename = "use")]
        use_: String,
    },
    /// One building.
    Block {
        /// Name.
        name: String,
        /// Footprint.
        footprint: Footprint,
        /// Floors, at least 1.
        floors: u32,
        /// Floor-to-floor height, metres.
        floor_height: f64,
        /// Level of its ground floor above the site datum, metres.
        base_level: f64,
    },
    /// One storey of a block.
    Level {
        /// Name.
        name: String,
        /// Elevation, metres.
        elevation: f64,
        /// The floor of its block it was made for, from 0 for the ground floor (B0.18): set
        /// on a level made with its block, which then follows the block's floors, floor
        /// height and base level, and its elevation is above the site datum. Absent on a
        /// level added by `level.add`, and not written then, so older state hashes stay.
        #[serde(default, skip_serializing_if = "Option::is_none")]
        floor: Option<u32>,
    },
    /// A room or area.
    Space {
        /// Name.
        name: String,
        /// Target area, m².
        target_area: Option<f64>,
        /// Its flat outline on its level, `[x, y, bulge]` in site metres (B0.12). Not written
        /// when absent, so older state hashes stay.
        #[serde(default, skip_serializing_if = "Option::is_none")]
        outline: Option<Vec<VertexArr>>,
        /// The programme row it fulfils, when linked by `space.link` (B0.14). Not written
        /// when absent.
        #[serde(default, skip_serializing_if = "Option::is_none")]
        fulfils: Option<crate::links::RowLink>,
        /// The grid lines it is aligned to, when linked by `space.link` (B0.14). Not written
        /// when empty.
        #[serde(default, skip_serializing_if = "Vec::is_empty")]
        aligned_to: Vec<crate::links::LineRef>,
    },
    /// The planning grid of a block (B0.12). Its bays, labels and bubbles are its
    /// `arc.grid.*` properties (D-072); the record holds where it starts.
    Grid {
        /// Name.
        name: String,
        /// Where the first line across meets the first line along, site metres.
        origin: [f64; 2],
    },
    /// A sketch object, not yet a building element.
    Sketch {
        /// Label.
        label: String,
        /// Target area, m².
        target_area: Option<f64>,
        /// Shape.
        shape: SketchShape,
    },
}

impl Body {
    /// `zone`, `block`, `level`, `space`, `sketch` or `grid`.
    #[must_use]
    pub fn kind(&self) -> &'static str {
        match self {
            Self::Zone { .. } => "zone",
            Self::Block { .. } => "block",
            Self::Level { .. } => "level",
            Self::Space { .. } => "space",
            Self::Sketch { .. } => "sketch",
            Self::Grid { .. } => "grid",
        }
    }

    /// The kind as a message says it, with its article: a person reads "an element", never the
    /// model's own word for it.
    #[must_use]
    pub fn in_words(&self) -> &'static str {
        match self {
            Self::Zone { .. } => "a zone",
            Self::Block { .. } => "an element",
            Self::Level { .. } => "a level",
            Self::Space { .. } => "a room",
            Self::Sketch { .. } => "a sketch",
            Self::Grid { .. } => "a grid",
        }
    }

    /// `box`, `bubble` or `free` for blocks and sketches.
    #[must_use]
    pub fn shape_kind(&self) -> Option<&'static str> {
        match self {
            Self::Block {
                footprint: Footprint::Box(_),
                ..
            } => Some("box"),
            Self::Block {
                footprint: Footprint::Free { .. },
                ..
            } => Some("free"),
            Self::Sketch {
                shape: SketchShape::Box { .. },
                ..
            } => Some("box"),
            Self::Sketch {
                shape: SketchShape::Bubble { .. },
                ..
            } => Some("bubble"),
            Self::Sketch {
                shape: SketchShape::Free { .. },
                ..
            } => Some("free"),
            _ => None,
        }
    }
}

/// One object: its parent and its kind with parameters.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct Object {
    /// Where it sits.
    pub parent: Parent,
    /// Kind and parameters.
    #[serde(flatten)]
    pub body: Body,
    /// Property values (B0.11). Not written when empty, so older state hashes stay.
    #[serde(default, skip_serializing_if = "BTreeMap::is_empty")]
    pub properties: Props,
}

/// The whole model: project, site, objects by identity, and every identity ever used.
#[derive(Debug, Clone, PartialEq, Default, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct Model {
    /// The project's parameters.
    pub project: ProjectInfo,
    /// The site's parameters.
    pub site: SiteInfo,
    /// The objects, in identity order.
    pub objects: BTreeMap<ObjectId, Object>,
    /// Every identity ever added, alive or not. Only grows, and is not undone.
    pub used: BTreeSet<ObjectId>,
    /// The project's own property definitions, by `prj.<name>` (B0.11, D-088). Not written
    /// when empty.
    #[serde(default, skip_serializing_if = "BTreeMap::is_empty")]
    pub definitions: BTreeMap<String, ProjectDef>,
    /// The catalogue bundle the model is computed from: its project's pin. Not stored and
    /// not part of any fingerprint; the host opens the model with it (B0.14, R11).
    #[serde(skip)]
    #[cfg_attr(feature = "schema", schemars(skip))]
    pub(crate) bundle: crate::bundle::Bundle,
}

impl Model {
    /// The catalogue bundle the model is computed from.
    #[must_use]
    pub fn bundle(&self) -> &crate::bundle::Bundle {
        &self.bundle
    }

    /// The catalogue of its bundle.
    #[must_use]
    pub fn catalogue(&self) -> &crate::catalogue::Catalogue {
        self.bundle.catalogue()
    }

    /// The identities of `id` and everything below it, `id` first, then in identity order
    /// level by level.
    #[must_use]
    pub fn subtree(&self, id: &ObjectId) -> Vec<ObjectId> {
        let mut out = vec![id.clone()];
        let mut i = 0;
        while i < out.len() {
            let parent = Parent::Object(out[i].clone());
            out.extend(
                self.objects
                    .iter()
                    .filter(|(_, o)| o.parent == parent)
                    .map(|(k, _)| k.clone()),
            );
            i += 1;
        }
        out
    }
}
