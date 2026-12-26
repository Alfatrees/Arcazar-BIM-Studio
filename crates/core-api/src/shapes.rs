//! Every request and answer of the entry point, defined once (D8). The TypeScript and
//! Python types are generated from these.

use std::collections::BTreeMap;

use model::{
    Author, Base, BranchId, Entry, ObjectId, OptionRecord, ProjectId, RawCommand, StackEffect,
    Stacks, Texts,
};
use serde::{Deserialize, Serialize};
use serde_json::Value;

/// `open`: a project option from an optional saved state and the entries after it.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct OpenRequest {
    /// The project, set by the server.
    pub project: ProjectId,
    /// The option, set by the server.
    pub option: BranchId,
    /// A saved state from `save_state` or `branch`, opaque to the caller.
    #[serde(default)]
    pub saved_state: Option<Value>,
    /// The entries after the saved state, in order, as `apply`, `undo` and `redo` handed
    /// them out.
    #[serde(default)]
    pub entries: Vec<EntryOut>,
    /// The option's undo and redo steps, as the host keeps them from each
    /// answer's `stacks` (B0.14: undo is kept outside saved states). None: no undo before
    /// the saved state.
    #[serde(default)]
    #[cfg_attr(feature = "schema", schemars(with = "serde_json::Value"))]
    pub stacks: Stacks,
    /// The texts behind the model's references, as the host keeps them from each answer's
    /// `texts`.
    #[serde(default)]
    #[cfg_attr(feature = "schema", schemars(with = "serde_json::Value"))]
    pub texts: Texts,
    /// The bundle of the project's pin, as the server reads it from its file store by the
    /// pin's fingerprint (B0.14, R40); none: the shipped bundle.
    #[serde(default)]
    pub bundle: Option<BundleFiles>,
    /// The fingerprint of the project's pin, when the server knows it: the bundle given must
    /// have it, saved state or none (`core.model.bundle_mismatch`).
    #[serde(default)]
    pub pin: Option<String>,
}

/// A catalogue bundle's files, by their paths (B0.14, R40).
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct BundleFiles {
    /// Each file as `[path, text]`, in the bundle's order. Described to the type generator
    /// as a list of strings, since it does not read pairs.
    #[cfg_attr(feature = "schema", schemars(with = "Vec<Vec<String>>"))]
    pub files: Vec<(String, String)>,
}

/// The shipped bundle, for the server to store under its fingerprint (`standard_bundle`).
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct StandardBundle {
    /// The bundle's fingerprint, 64 lower-case hex digits.
    pub fingerprint: String,
    /// Each file as `[path, text]`, in the bundle's order. Described to the type generator
    /// as a list of strings, since it does not read pairs.
    #[cfg_attr(feature = "schema", schemars(with = "Vec<Vec<String>>"))]
    pub files: Vec<(String, String)>,
}

/// The answer to `pin`: what the project's catalogue is pinned to (B0.14, R11, D-135).
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct PinAnswer {
    /// The fingerprint of the standard bundle the model is computed from.
    pub standard: String,
    /// The catalogue version recorded at the last approved upgrade, or else the standard's.
    pub catalogue_version: String,
    /// The office layer version of the last approved upgrade; none: none, or no office layer.
    pub office: Option<u32>,
    /// The project layer version of the last approved upgrade; none: none, or no project
    /// layer.
    pub project: Option<u32>,
    /// The fingerprint of the preview approved for the last upgrade; none before any.
    pub preview: Option<String>,
}

/// The answer to `open`.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct OpenAnswer {
    /// `upgrade` entries the caller appends to the stored history.
    pub upgrades: Vec<Entry>,
    /// The sequence of the last entry.
    pub sequence: u64,
    /// The epoch the next command's base is made in (B0.14).
    pub epoch: u64,
    /// The state hash.
    pub state_hash: String,
}

/// `apply`: one command.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct ApplyRequest {
    /// The command.
    pub command: RawCommand,
    /// Who makes the change.
    pub author: Author,
    /// Milliseconds since 1970 in UTC.
    pub time: i64,
    /// The client's identity of this command: a resend with it returns the first result.
    #[serde(default)]
    pub client_id: Option<String>,
    /// The state the command was made on (B0.14, D-133); `submit` requires it.
    #[serde(default)]
    pub base: Option<Base>,
    /// The group it belongs to: one undo step for the group.
    #[serde(default)]
    pub group: Option<String>,
}

/// `undo` and `redo`.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct StepRequest {
    /// Who makes the change.
    pub author: Author,
    /// Milliseconds since 1970 in UTC.
    pub time: i64,
}

/// One recomputed derived value.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct Recomputed {
    /// Object identity, or `site`.
    pub target: String,
    /// Value name, such as `built_up_area`.
    pub value: String,
}

/// The answer to `apply`, `undo` and `redo`.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct ApplyAnswer {
    /// The new history entry, for the caller to store as it is: until the host keeps texts
    /// and undo steps (T11–T13), it also carries the texts its command wrote and its effect
    /// on the branch's undo steps ([`crate::bridge`]).
    pub entry: EntryOut,
    /// What changed: `project`, `site`, then object identities.
    pub changed: Vec<String>,
    /// Derived values recomputed.
    pub recomputed: Vec<Recomputed>,
    /// True when a saved state is due: call `save_state` and store it.
    pub save_state_due: bool,
    /// The register rows that change, one per element (B0.11, D-091).
    pub rows: Vec<crate::register::Row>,
    /// The elements whose rows go: they no longer exist.
    pub removed: Vec<String>,
    /// What it did to the branch's undo and redo steps, for the host to keep (B0.14).
    #[cfg_attr(feature = "schema", schemars(with = "serde_json::Value"))]
    pub stacks: StackEffect,
    /// The texts it wrote, for the host to keep (B0.14).
    #[cfg_attr(feature = "schema", schemars(with = "serde_json::Value"))]
    pub texts: Texts,
}

/// The arguments of `elements` (B0.11, D-091).
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct ElementsArgs {
    /// Only elements of this kind, such as `block`.
    #[serde(default)]
    pub kind: Option<String>,
    /// Only elements with a question open.
    #[serde(default)]
    pub needs_input: bool,
}

/// The arguments of `readiness`: one element, or all when absent.
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct ReadinessArgs {
    /// `project`, `site` or an object's identity.
    #[serde(default)]
    pub element: Option<String>,
}

/// One value for `show`: metres or square metres, what it is and where it is shown.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct ShowItem {
    /// In metres or square metres.
    pub value: f64,
    /// A length, an area or the plot's area.
    pub quantity: units::Quantity,
    /// On a drawing or in a field being edited.
    pub context: units::Context,
}

/// The arguments of `show`: values to show in the project's units (B0.11 D1, D-097).
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct ShowArgs {
    /// The values, in order.
    pub values: Vec<ShowItem>,
}

/// The answer to `show`: each value as text, in the order asked.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct ShowAnswer {
    /// "12.50 ft", "100.00 m²"; a value that cannot be shown in the project's units is shown
    /// in SI, marked "(SI)".
    pub texts: Vec<String>,
}

/// The arguments of `read`: a length or an area as typed, read in the project's units.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct ReadArgs {
    /// As typed: "12′ 6″", "1,250 ft²", "12.5".
    pub text: String,
    /// What it is.
    pub quantity: TypedAs,
}

/// What a typed text is read as.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(
    untagged,
    expecting = "`quantity` is a quantity of the project, such as `length` or `area`, or `count` or `angle`"
)]
pub enum TypedAs {
    /// In the project's units, such as a length or an area.
    Quantity(units::Quantity),
    /// A number that has no unit of the project.
    Plain(PlainNumber),
}

/// A number that has no unit of the project.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "lowercase")]
pub enum PlainNumber {
    /// A whole number of things, such as floors; answered as it is.
    Count,
    /// An angle in degrees; answered in radians.
    Angle,
}

/// The arguments of `element_properties`.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct ElementArgs {
    /// `project`, `site` or an object's identity.
    pub element: String,
}

/// The answer to `element_properties`.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct ElementPropertiesAnswer {
    /// The history position the values were read at: the `seen_at` of an edit made from them.
    pub position: u64,
    /// The properties, in the catalogue's order.
    pub properties: Vec<model::ShownProperty>,
}

/// The arguments of `read_property`: a typed answer for one property of an element.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct ReadPropertyArgs {
    /// `project`, `site` or an object's identity.
    pub element: String,
    /// The property, such as `arc.block.sprinklered`.
    pub property: String,
    /// As typed; empty clears the value.
    pub text: String,
}

/// The answer to `read_property`: the value an `object.set_properties` line carries.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct ValueAnswer {
    /// In SI units; `null` clears the value.
    pub value: serde_json::Value,
}

/// `query`: a named question with its arguments.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct QueryRequest {
    /// `object`, `children`, `site_totals`, `history` or `options`.
    pub name: String,
    /// Arguments: `{id}` for `object` and `children` (`site` for the site's children);
    /// `{from, limit}` for `history`; none for the others.
    #[serde(default)]
    pub args: Value,
}

/// Arguments naming one object, or `site`.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct IdArgs {
    /// Object identity, or `site`.
    pub id: String,
}

/// Arguments of the `history` question.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct HistoryArgs {
    /// First sequence, default 1.
    #[serde(default)]
    pub from: Option<u64>,
    /// Most entries, default 100, at most 1000.
    #[serde(default)]
    pub limit: Option<u64>,
}

/// The answer to `object`.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct ObjectAnswer {
    /// The identity.
    pub id: String,
    /// `zone`, `block`, `level`, `space` or `sketch`.
    pub kind: String,
    /// Parent identity, or `site`.
    pub parent: String,
    /// The object's parameters as stored.
    pub parameters: Value,
    /// Its derived values, by name.
    pub values: BTreeMap<String, f64>,
}

/// One child in the answer to `children`.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct ChildInfo {
    /// The identity.
    pub id: String,
    /// Its kind.
    pub kind: String,
    /// `box`, `bubble` or `free` for blocks and sketches.
    pub shape: Option<String>,
}

/// The answer to `options`.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct OptionsAnswer {
    /// This option.
    pub option: BranchId,
    /// Options branched from it through this handle.
    pub branches: Vec<OptionRecord>,
}

/// A history entry as handed out, until the host keeps texts and undo steps (T11–T13):
/// the entry, the texts its command wrote and its effect on the branch's undo steps. Read
/// back, a field the entry does not have is refused, as the entry alone refuses it.
#[derive(Debug, Clone, Serialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct EntryOut {
    /// The entry.
    #[serde(flatten)]
    pub entry: Entry,
    /// The texts its command wrote (none, read from an entry stored without them).
    #[serde(default)]
    #[cfg_attr(feature = "schema", schemars(with = "serde_json::Value"))]
    pub texts: Texts,
    /// Its effect on the branch's undo steps (none, read from an entry stored without it).
    #[serde(default)]
    #[cfg_attr(feature = "schema", schemars(with = "serde_json::Value"))]
    pub stacks: StackEffect,
}

impl<'de> Deserialize<'de> for EntryOut {
    fn deserialize<D: serde::Deserializer<'de>>(d: D) -> Result<Self, D::Error> {
        use serde::de::Error;
        // `flatten` would let the entry's unknown fields through: the two added keys are
        // taken out and the rest is read as the entry, which refuses what it does not have.
        let mut fields = serde_json::Map::deserialize(d)?;
        let texts = match fields.remove("texts") {
            Some(v) => serde_json::from_value(v).map_err(D::Error::custom)?,
            None => Texts::default(),
        };
        let stacks = match fields.remove("stacks") {
            Some(v) => serde_json::from_value(v).map_err(D::Error::custom)?,
            None => StackEffect::default(),
        };
        let entry = serde_json::from_value(Value::Object(fields)).map_err(D::Error::custom)?;
        Ok(Self {
            entry,
            texts,
            stacks,
        })
    }
}

/// `fingerprints`: the stored-state fingerprint (stored values only, R12) and the result
/// fingerprint, the SHA-256 of the canonical `{"graph", "values"}` of `core.graph`'s computed
/// links and `core.model`'s computed values (D-133). 64 hex digits each.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct Fingerprints {
    /// Over the stored values only.
    pub stored: String,
    /// Over the computed values and the computed links.
    pub result: String,
}

/// `engine`: the engine version and the version of every command it writes (R18).
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct EngineAnswer {
    /// The engine version, such as `0.14.0`.
    pub engine: String,
    /// Every command, by name, at the version it writes.
    pub commands: Vec<CommandVersion>,
}

/// One command at the version the engine writes.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct CommandVersion {
    /// Its name.
    pub name: String,
    /// Its version.
    pub version: u32,
}

/// `accepts`: a peer's engine version.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct AcceptsRequest {
    /// The peer's engine version, such as `0.14.0`.
    pub engine: String,
}

/// The arguments of `links`: a kind of link by name (such as `Contains` or `Reaches`) and
/// the node it starts from, in its text form (`site`, `object:<id>`, `row:<n>`,
/// `department:<unit>`, `grid_line:<grid>/<across|along>/<n>`, `entry:<n>`,
/// `branch:<id>`).
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct LinksArgs {
    /// The kind of link.
    pub kind: String,
    /// The node it starts from.
    pub from: String,
}

/// The arguments of `steps`.
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct StepsArgs {}

/// `branch`: a new option from the present state.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct BranchRequest {
    /// The new option's identity.
    pub option: BranchId,
    /// Its name.
    pub name: String,
}

/// The answer to `branch`.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct BranchAnswer {
    /// The new option.
    pub option: OptionRecord,
    /// Its first saved state, to open it with.
    pub saved_state: Value,
}

/// One step of a command script.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(tag = "op", rename_all = "lowercase")]
pub enum ScriptStep {
    /// Apply a command.
    Apply {
        /// The command.
        command: RawCommand,
    },
    /// Undo.
    Undo,
    /// Redo.
    Redo,
}

/// One catalogue layer file: its name, for messages, and its text (D-074).
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct LayerText {
    /// The file's name, as a person knows it: messages say `<file>, line <n>`.
    pub file: String,
    /// The layer file's JSON text.
    pub text: String,
}

/// The layers to check over the standard built into the core (B0.11 module C4, D-095).
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct LayersRequest {
    /// The office's layer, if any.
    #[serde(default)]
    pub office: Option<LayerText>,
    /// The project's layer, if any.
    #[serde(default)]
    pub project: Option<LayerText>,
}

/// A layer at a version, for a preview (B0.14, D-135).
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct VersionedLayer {
    /// Its version.
    pub version: u32,
    /// The file's name, as a person knows it.
    pub file: String,
    /// The layer file's JSON text.
    pub text: String,
}

/// The office and project layers at their versions; none where there is no layer.
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct LayerVersions {
    /// The office's layer.
    #[serde(default)]
    pub office: Option<VersionedLayer>,
    /// The project's layer.
    #[serde(default)]
    pub project: Option<VersionedLayer>,
}

/// `preview_layers`: what an upgrade from one pair of layer versions to another would change,
/// over a bundle (B0.14, R33, D-135).
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct PreviewRequest {
    /// The layers at the project's pinned versions.
    pub from: LayerVersions,
    /// The layers at the versions it would move to.
    pub to: LayerVersions,
    /// The project's bundle; none: the shipped bundle.
    #[serde(default)]
    pub bundle: Option<BundleFiles>,
}

/// One resolved value that would change: its path and its two values.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct PreviewChange {
    /// Such as `space_types/kitchen/presets/M`.
    pub path: String,
    /// The value now; `null` where absent.
    pub old: Value,
    /// The value after the upgrade; `null` where absent.
    pub new: Value,
}

/// The answer to `preview_layers`.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct PreviewAnswer {
    /// Every resolved value that would change, in the order of their paths.
    pub changes: Vec<PreviewChange>,
    /// The SHA-256 of the canonical preview (the bundle, both pairs of versions, the changes
    /// and the catalogue version recorded), 64 lower-case hex digits: what an approval names.
    /// A layer at either pair of versions that this core refuses refuses the preview, with
    /// the layer's code and `<file>, line <n>: <fault>`.
    pub fingerprint: String,
    /// The catalogue version the layers at the new versions record.
    pub catalogue_version: String,
}

/// One layer refused, with its module code and `<file>, line <n>: <fault>`.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct LayerRefusal {
    /// The code, such as `core.catalogue.unreadable_file`.
    pub code: String,
    /// What is wrong and where.
    pub message: String,
}

/// The answer to `check_layers`.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct LayersAnswer {
    /// The catalogue version the project records: its layer's, or the standard's.
    pub catalogue_version: String,
    /// The version of the standard built into this core.
    pub standard_version: String,
    /// The layers refused. Empty when every layer given was used.
    pub refused: Vec<LayerRefusal>,
    /// Notes on the layers used, such as a size under a reference minimum: references, not
    /// faults; such a layer is kept (D-100).
    pub notes: Vec<String>,
}

/// A command script, the form of `tests/model/script-500.json`.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct ScriptRequest {
    /// Who makes every change.
    pub author: Author,
    /// Time of the first step, milliseconds since 1970.
    pub time_start: i64,
    /// Milliseconds between steps.
    pub time_step: i64,
    /// The steps.
    pub steps: Vec<ScriptStep>,
}

/// The answer to `run_script`.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct ScriptAnswer {
    /// Steps run.
    pub steps: u64,
    /// The state hash at the end.
    pub state_hash: String,
}

/// A place on the WGS84 ellipsoid, in degrees (B0.5).
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct Place {
    /// Degrees north, −90 to 90.
    pub latitude: f64,
    /// Degrees east, −180 to 180.
    pub longitude: f64,
}

/// Which coordinate a typed text is.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "lowercase")]
pub enum Axis {
    /// North or south: N or S, −90 to 90.
    Latitude,
    /// East or west: E or W, −180 to 180.
    Longitude,
}

/// `read_coordinate`: a latitude or longitude as the person typed it.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct CoordinateRequest {
    /// The text: decimal degrees, or degrees, minutes and seconds, with a sign or a
    /// hemisphere letter.
    pub text: String,
    /// Latitude or longitude.
    pub axis: Axis,
}

/// The answer to `read_coordinate`.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct CoordinateAnswer {
    /// Degrees, negative south or west.
    pub degrees: f64,
}

/// `north_angle`: the angle of north as the person typed it.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct NorthAngleRequest {
    /// Degrees, counter-clockwise from the plan's up direction.
    pub north_angle_deg: f64,
}

/// The answer to `north_angle`.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct NorthAngleAnswer {
    /// Radians, counter-clockwise: `north_angle` of `site.set_location`.
    pub north_angle: f64,
}

/// The site's location as the `site` question answers it.
#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct LocationAnswer {
    /// Degrees north, −90 to 90.
    pub latitude: f64,
    /// Degrees east, −180 to 180.
    pub longitude: f64,
    /// Angle of north from the model's y axis, radians, counter-clockwise, as stored.
    pub north_angle: f64,
    /// The same angle in degrees, for showing.
    pub north_angle_deg: f64,
}

/// The answer to the `site` question: the stored location and plot.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct SiteAnswer {
    /// Where it is.
    pub location: Option<LocationAnswer>,
    /// The plot.
    pub plot: Option<model::Plot>,
}

/// `to_local`: places to the site's local grid, x east and y north in metres from the pin.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct ToLocalRequest {
    /// The site pin: the grid's origin.
    pub pin: Place,
    /// The places to convert.
    pub places: Vec<Place>,
}

/// The answer to `to_local`.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct ToLocalAnswer {
    /// `[x, y]` of each place, metres, in order.
    pub points: Vec<[f64; 2]>,
}

/// `to_geo`: local grid points back to places.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct ToGeoRequest {
    /// The site pin: the grid's origin.
    pub pin: Place,
    /// `[x, y]` points, metres.
    pub points: Vec<[f64; 2]>,
}

/// The answer to `to_geo`.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct ToGeoAnswer {
    /// The place of each point, in order.
    pub places: Vec<Place>,
}

/// `traverse_sides_angles`: a plot typed as sides and interior angles, counter-clockwise.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct SidesAnglesRequest {
    /// Start point `[x, y]`, metres.
    pub start: [f64; 2],
    /// Direction of the first side, degrees clockwise from north.
    pub first_bearing_deg: f64,
    /// Length of each side, metres.
    pub sides: Vec<f64>,
    /// Interior angle at the end of each side, degrees. The last lies at the start point.
    pub interior_angles_deg: Vec<f64>,
}

/// `traverse_bearings`: a plot typed as bearings and distances.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct BearingsRequest {
    /// Start point `[x, y]`, metres.
    pub start: [f64; 2],
    /// Bearing of each side, degrees clockwise from north.
    pub bearings_deg: Vec<f64>,
    /// Length of each side, metres.
    pub distances: Vec<f64>,
}

/// How far a traverse ends from its start.
#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct MisclosureAnswer {
    /// East component, metres: from the start point to where the last side ends.
    pub dx: f64,
    /// North component, metres.
    pub dy: f64,
    /// Length, metres.
    pub length: f64,
}

/// The answer to `traverse_sides_angles` and `traverse_bearings`.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct TraverseAnswer {
    /// The start point, then the end of each side, `[x, y]` metres.
    pub points: Vec<[f64; 2]>,
    /// The misclosure. Always shown; never corrected silently.
    pub misclosure: MisclosureAnswer,
    /// Sides and angles only: the angles' sum less (n − 2) × 180, degrees.
    pub angular_misclosure_deg: Option<f64>,
}

/// `close_traverse`: a traverse made into an outline as the person chose.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct CloseRequest {
    /// The traverse's points, as `traverse_*` answered them.
    pub points: Vec<[f64; 2]>,
    /// How to close it.
    pub closing: model::PlotClosing,
    /// The bulge of each side, for the corners of a plot already held (B0.27 R21), so that its
    /// curves stay curves. Only with `closing` none, and one for each side.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub bulges: Option<Vec<f64>>,
}

/// The answer to `close_traverse`.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct CloseAnswer {
    /// The outline, `[x, y, bulge]`, ready for `site.set_plot`.
    pub outline: Vec<model::VertexArr>,
    /// Its area, m².
    pub area: f64,
    /// Its perimeter, metres.
    pub perimeter: f64,
    /// The length of each edge, metres: edge `i` runs from vertex `i` to the next.
    pub edge_lengths: Vec<f64>,
    /// The traverse's misclosure, for the plot's `entry`.
    pub misclosure: MisclosureAnswer,
}

/// `translate_outline` (B0.18 R26, Move plot): an outline and the distances to move it by.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct TranslateRequest {
    /// The outline, `[x, y, bulge]` metres, as the stored plot has it.
    pub outline: Vec<model::VertexArr>,
    /// Distance east, metres; negative moves west.
    pub dx: f64,
    /// Distance north, metres; negative moves south.
    pub dy: f64,
}

/// The answer to `translate_outline`.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct TranslateAnswer {
    /// The outline moved, `[x, y, bulge]`, ready for `site.set_plot`: every corner moved by
    /// the distances, every bulge kept, so arcs stay arcs.
    pub outline: Vec<model::VertexArr>,
    /// Its area, m²: the same as before the move.
    pub area: f64,
}

/// `read_table`: which sheet of a spreadsheet. The bytes are passed beside it.
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct TableRequest {
    /// The sheet's name; the first when not given. A CSV file and pasted text have none.
    #[serde(default)]
    pub sheet: Option<String>,
}

/// The answer to `read_table`: the cells, for `programme.read_table`.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct TableAnswer {
    /// The names of the sheets a person can choose; empty for a CSV file and pasted text.
    pub sheets: Vec<String>,
    /// The sheet read.
    pub sheet: Option<String>,
    /// Its cells.
    pub table: interop::table::Table,
    /// The sheet of settings of a file this application wrote.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub settings: Option<interop::table::Table>,
}

/// The kinds of file `write_table` makes.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "lowercase")]
pub enum TableFile {
    /// Comma-separated values: the rows alone.
    Csv,
    /// A spreadsheet: the rows, and the settings in a second sheet.
    Xlsx,
}

/// `write_table`: the answer of `programme.table` as a file.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct WriteTableRequest {
    /// The kind of file.
    pub kind: TableFile,
    /// The cells.
    pub tables: model::planning::ProgrammeTable,
}

/// The answer to `programme.comparison`: the programme beside the design, and the design's
/// floor area ratio beside what the rules allow (IMP-018).
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct ComparisonAnswer {
    /// The programme beside the design.
    pub comparison: model::planning::Comparison,
    /// The floor area ratio of what is drawn; none without a plot.
    pub ratio_used: Option<f64>,
    /// The base floor area ratio the rules allow; none without a plot or a rule sheet, or
    /// where the sheet gives none.
    pub ratio_allowed: Option<f64>,
}

/// Arguments of `programme.difference`: a proposed programme.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct DifferenceArgs {
    /// The programme that would take the place of the present one.
    pub programme: model::programme::Programme,
}

/// `read_dxf`: the person's choices for a DXF drawing. The bytes are passed beside it.
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct DxfRequest {
    /// The drawing's unit, when the person sets it; else the file's header is used.
    #[serde(default)]
    pub units: Option<model::SourceUnits>,
    /// Turn applied to every outline about its centre, degrees counter-clockwise, as typed;
    /// default 0.
    #[serde(default)]
    pub rotation_deg: Option<f64>,
    /// One dimension the person knows (B0.18, R8): the named outline comes back scaled about
    /// its first corner so that the edge has this length; the other outlines are as drawn.
    #[serde(default)]
    pub known: Option<KnownEdge>,
}

/// A known dimension of a DXF plot: which edge of which outline, and its true length.
#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct KnownEdge {
    /// The outline, by its place in the answer's `outlines`, from 0.
    pub outline: usize,
    /// The edge, from 0: edge `i` runs from vertex `i` to the next, as in `edge_lengths`.
    pub edge: usize,
    /// The edge's true length, metres; more than 0.
    pub length: f64,
}

/// One closed outline of a DXF drawing.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct DxfOutlineAnswer {
    /// Its layer.
    pub layer: String,
    /// The outline placed at the site pin: its bounding-box centre at the origin, turned by
    /// the rotation. `[x, y, bulge]`, metres, ready for `site.set_plot`.
    pub outline: Vec<model::VertexArr>,
    /// Where the pin lies in the drawing's own coordinates, `[x, y]` metres.
    pub centre: [f64; 2],
    /// Area, m².
    pub area: f64,
    /// Perimeter, metres.
    pub perimeter: f64,
    /// The length of each edge along its line or arc, metres: edge `i` runs from vertex `i`
    /// to the next.
    pub edge_lengths: Vec<f64>,
    /// True when an edge is an arc.
    pub has_arcs: bool,
}

/// A closed polyline that is not a valid outline.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct DxfSkippedAnswer {
    /// Its layer.
    pub layer: String,
    /// Why it was left out.
    pub reason: String,
}

/// The answer to `read_dxf`.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct DxfAnswer {
    /// The unit the file's header states, if any.
    pub file_units: Option<model::SourceUnits>,
    /// The unit used.
    pub units: model::SourceUnits,
    /// The turn applied, radians counter-clockwise: `entry.rotation` of `site.set_plot`.
    pub rotation: f64,
    /// The closed outlines, in the file's order.
    pub outlines: Vec<DxfOutlineAnswer>,
    /// Closed polylines left out, with the reason.
    pub skipped: Vec<DxfSkippedAnswer>,
}

/// Where one object's display data lies: first element and count.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct DisplayObjectAnswer {
    /// Identity, or `site` for the plot.
    pub id: String,
    /// `plot`, `box`, `bubble`, `free` or `block`.
    pub kind: String,
    /// `[first, count]` in vertices (three floats each) of the positions.
    pub vertices: [u32; 2],
    /// `[first, count]` in indices (three per triangle).
    pub triangles: [u32; 2],
    /// `[first, count]` in line segments (six floats each).
    pub segments: [u32; 2],
    /// Height of its underside, metres.
    pub base: f64,
    /// Height from underside to top, metres; 0 when flat.
    pub height: f64,
    /// Floors; 0 when flat.
    pub floors: u32,
}

/// The index of `display`: which objects the flat arrays hold, and where.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct DisplayIndex {
    /// The objects, the plot first, then in identity order.
    pub objects: Vec<DisplayObjectAnswer>,
}

/// `measure`: points clicked with the Measure tool (B0.5 T17).
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct MeasureRequest {
    /// `[x, y]` points in the site's local grid, metres; at least two.
    pub points: Vec<[f64; 2]>,
}

/// The answer to `measure`.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct MeasureAnswer {
    /// The straight length from each point to the next, metres.
    pub lengths: Vec<f64>,
    /// The sum of the lengths, metres.
    pub total: f64,
}

/// `angle`: one angle, in degrees or in radians (exactly one of the two).
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct AngleRequest {
    /// Degrees, as a person types them.
    pub degrees: Option<f64>,
    /// Radians, as the model stores them.
    pub radians: Option<f64>,
}

/// The answer to `angle`: the same angle both ways.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct AngleAnswer {
    /// Degrees, for showing.
    pub degrees: f64,
    /// Radians, for commands.
    pub radians: f64,
}

/// What a typed quantity is: a length or an area.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "lowercase")]
pub enum QuantityKind {
    /// A length; answered in metres.
    Length,
    /// An area; answered in square metres.
    Area,
}

/// `read_quantity`: a length or an area as the person typed it in a field.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct QuantityRequest {
    /// The text, as typed: digits with an optional sign and decimal point, thousands
    /// separated by commas (international or Indian grouping), and an optional unit:
    /// `m`, `mm`, `cm`, `ft` or `'` for lengths; `m²`, `m2`, `mm²`, `ft²`, `sq m`, `sq ft`
    /// for areas.
    pub text: String,
    /// A length or an area.
    pub kind: QuantityKind,
    /// The unit lengths are shown in, which a bare number is read in. A bare area is read
    /// in square metres, or square feet when lengths are shown in feet.
    pub display_units: model::Units,
}

/// The answer to `read_quantity`.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct QuantityAnswer {
    /// Metres for a length, square metres for an area.
    pub value: f64,
}

/// The answer to the `steps` question: the command entries undo and redo would act on now.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct StepsAnswer {
    /// The sequence of the command entry an undo would reverse, or null.
    pub undo: Option<u64>,
    /// The sequence of the command entry a redo would apply again, or null.
    pub redo: Option<u64>,
}

// B0.12: the planning questions. Each answers from the model without changing it. A layout
// or a grid is given either by identity (the model's own) or in full (one not set yet, so an
// agent or a screen can ask before choosing).

/// A level of the model by identity, or a layout given in full.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(untagged)]
pub enum LayoutRef {
    /// The level's identity.
    Level(ObjectId),
    /// A layout given in full.
    Given(model::planning::LayoutIn),
}

/// A grid of the model by identity, or a grid given in full.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(untagged)]
pub enum GridRef {
    /// The grid's identity.
    Grid(ObjectId),
    /// A grid given in full.
    Given(model::planning::GridIn),
}

/// The wall thickness planning assumes when none is given: 230 mm (D-102 item 5), metres;
/// the core's one value, [`model::planning::WALL`].
pub const WALL: f64 = model::planning::WALL;

fn wall() -> f64 {
    WALL
}

fn column() -> [f64; 2] {
    [WALL, WALL]
}

fn one() -> u32 {
    1
}

/// Arguments of `programme.from_template`.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct FromTemplateArgs {
    /// The standard template, such as `house-3bed`.
    pub template: String,
    /// How many copies, such as the number of flats; 1 when not given.
    #[serde(default = "one")]
    pub copies: u32,
}

/// Arguments of `programme.totals`: a programme, or the project's own when none is given.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct TotalsArgs {
    /// The programme; the project's when not given.
    #[serde(default)]
    pub programme: Option<model::programme::Programme>,
}

/// Arguments of `adjacency.score` and `layout.check`.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct LayoutArgs {
    /// The level or layout.
    pub layout: LayoutRef,
}

/// Arguments of `planning.conflicts`.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct ConflictsArgs {
    /// The level or layout.
    pub layout: LayoutRef,
    /// The grid.
    pub grid: GridRef,
    /// Wall thickness, metres; 0.23 when not given.
    #[serde(default = "wall")]
    pub wall: f64,
    /// Column sides, metres; 0.23 by 0.23 when not given.
    #[serde(default = "column")]
    pub column: [f64; 2],
}

/// Arguments of `grid.propose`.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct ProposeArgs {
    /// The programme; the project's when not given.
    #[serde(default)]
    pub programme: Option<model::programme::Programme>,
    /// The range of bay widths.
    pub range: model::templates::GridRange,
    /// The footprint's width and depth, metres, when known.
    #[serde(default)]
    pub footprint: Option<[f64; 2]>,
    /// Wall thickness, metres; 0.23 when not given.
    #[serde(default = "wall")]
    pub wall: f64,
}

/// Arguments of `planning.snap`.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct SnapArgs {
    /// The level or layout whose space edges may be snapped to.
    pub layout: LayoutRef,
    /// The grid.
    pub grid: GridRef,
    /// `across` for an edge running along the lines across (its x), `along` for its y.
    pub axis: model::grid::Axis,
    /// Where the edge is, site metres.
    pub at: f64,
    /// Wall thickness, metres; 0.23 when not given.
    #[serde(default = "wall")]
    pub wall: f64,
    /// The space being drawn, left out.
    #[serde(default)]
    pub exclude: Option<String>,
    /// The edge of a room drawn corner to corner: which way the room lies and the edge's
    /// extent. A grid line then offers only the wall face on the room's side, and another
    /// space's edge only where it runs beside this one (B0.18 T22, fault F14).
    #[serde(default)]
    pub room: Option<model::planning::RoomEdge>,
}

/// Arguments of `planning.snap_move` (B0.18 T22): a room dragged on the plan, and what was
/// held; the core answers where it lands.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct SnapMoveArgs {
    /// The level the room stands on: its spaces may be snapped to, and its block's grid.
    pub level: String,
    /// The room's outline as dropped, `[x, y, bulge]` in site metres.
    pub outline: Vec<model::VertexArr>,
    /// What was held: `"move"`, `{"corner": i}` or `{"side": i}`.
    pub handle: model::planning::DragHandle,
    /// Wall thickness, metres; 0.23 when not given.
    #[serde(default = "wall")]
    pub wall: f64,
    /// The space being dragged, left out.
    #[serde(default)]
    pub exclude: Option<String>,
}

/// The answer to `planning.snap_move`: where the dragged room lands.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct SnapMoveAnswer {
    /// Its outline, `[x, y, bulge]` in site metres.
    pub outline: Vec<model::VertexArr>,
}

/// Arguments of `grid.start` (B0.18): where a grid clicked at `at` on `block` starts.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct GridStartArgs {
    /// The block's identity.
    pub block: String,
    /// The point clicked, site metres.
    pub at: [f64; 2],
    /// The grid's bay widths across, metres, so that it grows over the block (B0.18 T22,
    /// fault F11); none when not given.
    #[serde(default)]
    pub across: Vec<f64>,
    /// The grid's bay widths along, metres; none when not given.
    #[serde(default)]
    pub along: Vec<f64>,
}

/// The answer to `grid`: its lines and bays.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct GridAnswer {
    /// Every line, ready to draw.
    pub lines: Vec<model::grid::GridLine>,
    /// Bay widths across, metres.
    pub across: Vec<f64>,
    /// Bay widths along, metres.
    pub along: Vec<f64>,
}

/// The answer to `programme.totals`: the programme's figures, and the area already drawn for
/// each space type, for Area targets.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct TotalsAnswer {
    /// The programme's figures.
    pub totals: model::planning::Totals,
    /// Area drawn on the plan per space type, m². An own row's rooms are in its `placed`.
    pub placed: BTreeMap<String, f64>,
    /// Each row's drawn area on its own storey, in the programme's order, with a plain note
    /// when its storey does not exist (D-130), for Area targets.
    pub placed_rows: Vec<model::planning::RowPlaced>,
}

/// One space type of the library, as "Add room" lists it (`space_types`, B0.18).
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct SpaceTypeInfo {
    /// Its identifier, such as `study`, for a programme row's `type`.
    #[serde(rename = "type")]
    pub space_type: String,
    /// What the list shows, such as "Study or home office".
    pub label: String,
}

/// One standard template, as the template picker lists it (`templates`).
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct TemplateInfo {
    /// Its name, such as `house-3bed`, for `programme.from_template`.
    pub template: String,
    /// What the picker shows.
    pub label: String,
    /// The project type it is for.
    pub project_type: String,
    /// The range of grid bays its buildings are planned on.
    pub grid_range: model::templates::GridRange,
    /// What it holds, in a sentence.
    pub about: String,
}

// B0.6 module D: the arguments of the rule questions (`Project::query` and `rules`). The
// answers are the shapes of `core.rules` and `core.model`'s rules, named in the schema.

/// Arguments of the sheet questions `rules.resolve`, `rules.envelope`, `rules.permissible`,
/// `rules.room_minimum` and `rules.check`, and of `rules.update_preview`. Asked of a project,
/// a missing sheet is the attached one, a missing site the project's, missing blocks the
/// project's counted objects.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct SheetArgs {
    /// A rule sheet in format 1, as JSON; checked as `core.rules` loads it.
    #[serde(default)]
    pub sheet: Option<Value>,
    /// The site.
    #[serde(default)]
    pub site: Option<core_rules::Site>,
    /// The blocks, for `rules.check`.
    #[serde(default)]
    pub blocks: Option<Vec<core_rules::Block>>,
    /// For `rules.resolve`: the key, such as `setback.front`.
    #[serde(default)]
    pub key: Option<String>,
    /// For `rules.room_minimum`: the catalogue's minimum identifier, such as
    /// `habitable_other`.
    #[serde(default)]
    pub minimum: Option<String>,
    /// For `rules.check` on a project without blocks given: one counted object where a drag
    /// puts it, so the check follows the drag before it becomes a command (B0.6 module J,
    /// R13). The model is not changed.
    #[serde(default)]
    pub moving: Option<Moving>,
}

/// A counted object being dragged and the drag's preview transform.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct Moving {
    /// The block or sketch being dragged.
    pub object: String,
    /// The transform as the plan draws it: `x' = a·x + c·y + e`, `y' = b·x + d·y + f`.
    pub affine: Affine,
}

/// A transform of the plan's points.
#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct Affine {
    /// x' takes `a` of x.
    pub a: f64,
    /// y' takes `b` of x.
    pub b: f64,
    /// x' takes `c` of y.
    pub c: f64,
    /// y' takes `d` of y.
    pub d: f64,
    /// Added to x', in metres.
    pub e: f64,
    /// Added to y', in metres.
    pub f: f64,
}

/// Arguments of `rules.load`.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct LoadArgs {
    /// The sheet's text.
    pub text: String,
}

/// Arguments of `rules.place` (B0.20).
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct PlaceArgs {
    /// The places file, whole.
    pub places: core_rules::Places,
    /// The pin's latitude, degrees.
    pub latitude: f64,
    /// The pin's longitude, degrees.
    pub longitude: f64,
}

/// Arguments of `rules.evaluate` and `rules.run_tests`.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct PackArgs {
    /// A format-2 test pack of the rule language, as JSON.
    pub pack: Value,
    /// The facts, for `rules.evaluate`: a JSON object.
    #[serde(default)]
    pub facts: Value,
}
