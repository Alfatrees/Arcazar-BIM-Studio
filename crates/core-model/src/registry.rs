//! The command registry: names, format versions, readers and upgrade steps (D3, R6).

use serde::{Deserialize, Serialize};
use serde_json::Value;

use crate::command::{Command, TestLabel, args};
use crate::entry::RawCommand;
use crate::error::{ErrorCode, ModelError, invalid};
use crate::id::ObjectId;

/// Every command of B0, each at format version 1 (B0.12's five included), except those
/// of [`WITH_LEVELS`], `rules.govern`, `programme.set` and `site.set_plot`, at version 2, and [`WITH_SHEET_ORDERS`], at version 3.
pub const COMMANDS: &[&str] = &[
    "project.set_info",
    "project.set_stage",
    "project.set_drawing_scale",
    "project.upgrade_catalogue",
    "site.set_location",
    "site.set_plot",
    "site.set_edge",
    "site.set_front",
    "site.set_side",
    "site.set_bend",
    "zone.add",
    "block.add",
    "level.add",
    "space.add",
    "sketch.add",
    "object.set_parameter",
    "object.transform",
    "object.set_outline",
    "object.reparent",
    "object.delete",
    "sketch.promote",
    "object.set_properties",
    "property.define",
    "property.retire",
    "property.confirm",
    "lod.set_target",
    "programme.set",
    "adjacency.set",
    "space.place",
    "space.reshape",
    "grid.set",
    "space.link",
    "rules.attach",
    "rules.set_facts",
    "rules.confirm",
    "rules.correct",
    "rules.update",
    "rules.detach",
    "rules.govern",
    "rules.restore",
    "rules.mark_unverified",
    "rules.answer",
    "view.set",
    "view.delete",
    "view.add_section",
    "layer.lock",
    "layer.keep_set",
];

/// The commands declared rebasable, at every version (B0.14, `core.authority`; plan 15
/// § 6.3 rule 3, "most property edits and placements"): made on an older state whose
/// elements have changed since, such a command is validated again against the current state
/// instead of being refused. Each sets values of its own, or places something new, so
/// validating it again is enough. Left out, so refused when what they touch has changed:
/// `object.delete`, `object.reparent` and `sketch.promote` (they remove or move whole
/// objects, which another's change may have given new meaning); `project.set_info`,
/// `site.set_location`, `site.set_plot`, `site.set_front`, `site.set_side` and `site.set_bend`
/// (each works every side of the plot out again), `programme.set`, `grid.set`, `space.reshape` and
/// `object.set_outline` (each replaces a whole record or outline another may have just
/// changed); `property.define`, `property.retire` and `property.confirm` (a definition, or
/// a confirmation of a value as seen).
pub const REBASABLE: &[&str] = &[
    "project.set_stage",
    "project.set_drawing_scale",
    "site.set_edge",
    "zone.add",
    "block.add",
    "level.add",
    "space.add",
    "sketch.add",
    "object.set_parameter",
    "object.transform",
    "object.set_properties",
    "lod.set_target",
    "adjacency.set",
    "space.place",
    "space.link",
    "view.add_section",
    "layer.lock",
];

/// The commands whose version 2 makes a block's levels (B0.18, D-127 item 6). Version 2
/// changes what the command does, not its arguments, so version 1 is read as it is, with
/// no upgrade step and no `upgrade` entry: a history recorded before B0.18 replays to the
/// state it recorded, without levels (R3).
pub const WITH_LEVELS: &[&str] = &["block.add", "sketch.promote"];

/// The commands whose version 2 carries a rule sheet with more optional fields (B0.20, D-162):
/// a row's source and amending order, a source's order number. A version 1 command says
/// nothing of them, so it is read as it is, with no upgrade step and no `upgrade` entry.
/// Version 3 adds, in the same way, a row's condition, a table that takes its largest row and
/// what the sheet corrects (B0.22, D-173).
pub const WITH_SHEET_ORDERS: &[&str] = &["rules.attach", "rules.update"];

/// `rules.govern` (B0.20) carries a sheet too; its version 2 adds what version 3 of
/// [`WITH_SHEET_ORDERS`] does.
const GOVERN: &str = "rules.govern";

/// `programme.set`, whose version 2 adds optional fields to a row (area type, height, notes,
/// tags) and which row each row continues (B0.15, D-183). A version 1 command says nothing of
/// them, so it is read as it is, with no upgrade step and no `upgrade` entry.
const PROGRAMME: &str = "programme.set";

/// `site.set_plot`, whose version 2 may say which edges of the plot before each edge came from
/// (B0.27, D-203). A version 1 command says nothing of it, so it is read as it is.
const PLOT: &str = "site.set_plot";

/// Whether an older version of a command is read as it is under the current one.
fn reads_older(name: &str) -> bool {
    WITH_LEVELS.contains(&name)
        || WITH_SHEET_ORDERS.contains(&name)
        || [GOVERN, PROGRAMME, PLOT].contains(&name)
}

/// The test command of check V5 at version 1: `label` was renamed `text` in version 2.
#[derive(Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
struct TestLabelV1 {
    id: ObjectId,
    label: String,
}

/// The commands known, with their current format versions and upgrade steps.
#[derive(Debug, Clone, Default)]
pub struct Registry {
    test_label: Option<u32>,
}

impl Registry {
    /// The command set of B0.
    #[must_use]
    pub fn standard() -> Self {
        Self::default()
    }

    /// Adds the test command `test.label` with `version` (1 or 2) as its current version,
    /// for check V5. Test kit only.
    #[cfg(feature = "testkit")]
    #[must_use]
    pub fn with_test_label(mut self, version: u32) -> Self {
        self.test_label = Some(version.clamp(1, 2));
        self
    }

    /// The current format version of a command, or `None` if it is not known.
    #[must_use]
    pub fn current_version(&self, name: &str) -> Option<u32> {
        if WITH_SHEET_ORDERS.contains(&name) {
            Some(3)
        } else if WITH_LEVELS.contains(&name) || [GOVERN, PROGRAMME, PLOT].contains(&name) {
            Some(2)
        } else if COMMANDS.contains(&name) {
            Some(1)
        } else if name == "test.label" {
            self.test_label
        } else {
            None
        }
    }

    /// Whether version `version` of command `name` is declared rebasable ([`REBASABLE`]).
    #[must_use]
    pub fn rebasable(&self, name: &str, version: u32) -> bool {
        REBASABLE.contains(&name)
            && self
                .current_version(name)
                .is_some_and(|v| (1..=v).contains(&version))
    }

    /// Reads a stored or given command at its current version. Returns the command, and
    /// its upgraded form when it was written in an older version.
    ///
    /// # Errors
    ///
    /// `UnknownCommand`, `UnsupportedFormatVersion`, or `InvalidArgument` for arguments of
    /// the wrong shape.
    pub fn read(&self, raw: &RawCommand) -> Result<(Command, Option<RawCommand>), ModelError> {
        let current = self.current_version(&raw.name).ok_or_else(|| {
            ModelError::new(
                ErrorCode::UnknownCommand,
                format!("no command named {:?}", raw.name),
            )
        })?;
        if raw.version == 0 || raw.version > current {
            return Err(ModelError::new(
                ErrorCode::UnsupportedFormatVersion,
                format!(
                    "{} has format versions 1 to {current}; version {} is not known",
                    raw.name, raw.version
                ),
            ));
        }
        let mut a = raw.args.clone();
        if raw.name == PLOT && raw.version == 1 && a.get("from_edges").is_some() {
            return Err(crate::error::invalid(
                "site.set_plot says where its edges came from (from_edges) from version 2 on",
            ));
        }
        let same_arguments = reads_older(&raw.name);
        if !same_arguments {
            for from in raw.version..current {
                a = upgrade(&raw.name, from, a)?;
            }
        }
        let upgraded = (raw.version < current && !same_arguments).then(|| RawCommand {
            name: raw.name.clone(),
            version: current,
            args: a.clone(),
        });
        let n = raw.name.as_str();
        let cmd = match n {
            "project.set_info" => Command::SetInfo(set_info(n, &a)?),
            "project.set_stage" => Command::SetStage(args(n, &a)?),
            "project.set_drawing_scale" => Command::SetDrawingScale(args(n, &a)?),
            "project.upgrade_catalogue" => Command::UpgradeCatalogue(args(n, &a)?),
            "view.set" => Command::ViewSet(args(n, &a)?),
            "view.delete" => Command::ViewDelete(args(n, &a)?),
            "view.add_section" => Command::ViewAddSection(args(n, &a)?),
            "layer.lock" => Command::LayerLock(args(n, &a)?),
            "layer.keep_set" => Command::LayerKeepSet(args(n, &a)?),
            "space.link" => Command::SpaceLink(args(n, &a)?),
            "site.set_location" => Command::SetLocation(args(n, &a)?),
            "site.set_plot" => Command::SetPlot(args(n, &a)?),
            "site.set_edge" => Command::SetEdge(args(n, &a)?),
            "site.set_front" => Command::SetFront(args(n, &a)?),
            "site.set_side" => Command::SetSide(args(n, &a)?),
            "site.set_bend" => Command::SetBend(args(n, &a)?),
            "zone.add" => Command::ZoneAdd(args(n, &a)?),
            "block.add" => Command::BlockAdd(crate::command::BlockAdd {
                levels: raw.version >= 2,
                ..args(n, &a)?
            }),
            "level.add" => Command::LevelAdd(args(n, &a)?),
            "space.add" => Command::SpaceAdd(args(n, &a)?),
            "sketch.add" => Command::SketchAdd(args(n, &a)?),
            "object.set_parameter" => Command::SetParameter(args(n, &a)?),
            "object.transform" => Command::Transform(args(n, &a)?),
            "object.set_outline" => Command::SetOutline(args(n, &a)?),
            "object.reparent" => Command::Reparent(args(n, &a)?),
            "object.delete" => Command::Delete(args(n, &a)?),
            "sketch.promote" => Command::Promote(crate::command::Promote {
                levels: raw.version >= 2,
                ..args(n, &a)?
            }),
            "object.set_properties" => Command::SetProperties(args(n, &a)?),
            "property.define" => Command::Define(args(n, &a)?),
            "property.retire" => Command::Retire(args(n, &a)?),
            "property.confirm" => Command::Confirm(args(n, &a)?),
            "lod.set_target" => Command::SetTarget(args(n, &a)?),
            "programme.set" => Command::ProgrammeSet(args(n, &a)?),
            "adjacency.set" => Command::AdjacencySet(args(n, &a)?),
            "space.place" => Command::SpacePlace(args(n, &a)?),
            "space.reshape" => Command::SpaceReshape(args(n, &a)?),
            "grid.set" => Command::GridSet(args(n, &a)?),
            "rules.attach" => Command::RulesAttach(args(n, &a)?),
            "rules.set_facts" => Command::RulesSetFacts(args(n, &a)?),
            "rules.confirm" => Command::RulesConfirm(args(n, &a)?),
            "rules.correct" => Command::RulesCorrect(args(n, &a)?),
            "rules.update" => Command::RulesUpdate(args(n, &a)?),
            "rules.detach" => Command::RulesDetach(args(n, &a)?),
            "rules.govern" => Command::RulesGovern(args(n, &a)?),
            "rules.restore" => Command::RulesRestore(args(n, &a)?),
            "rules.mark_unverified" => Command::RulesMarkUnverified(args(n, &a)?),
            "rules.answer" => Command::RulesAnswer(args(n, &a)?),
            _ if current == 1 => {
                let v1: TestLabelV1 = args(n, &a)?;
                Command::TestLabel(TestLabel {
                    id: v1.id,
                    text: v1.label,
                })
            }
            _ => Command::TestLabel(args(n, &a)?),
        };
        Ok((cmd, upgraded))
    }
}

/// The upgrade step of a command's arguments from version `from` to `from + 1`.
fn upgrade(name: &str, from: u32, mut a: Value) -> Result<Value, ModelError> {
    match (name, from) {
        ("test.label", 1) => {
            let o = a
                .as_object_mut()
                .ok_or_else(|| invalid("test.label: arguments must be an object"))?;
            if let Some(label) = o.remove("label") {
                o.insert("text".to_string(), label);
            }
            Ok(a)
        }
        _ => Err(ModelError::new(
            ErrorCode::UnsupportedFormatVersion,
            format!("no upgrade step for {name} from version {from}"),
        )),
    }
}

/// The argument shape of every product command, by name, for the JSON Schema (check V10).
/// Kept beside [`Registry::read`]; the test `every_command_has_an_argument_schema` checks
/// the two name lists agree.
#[cfg(feature = "schema")]
#[must_use]
pub fn argument_schemas(
    g: &mut schemars::SchemaGenerator,
) -> std::collections::BTreeMap<&'static str, schemars::Schema> {
    use crate::command as c;
    [
        ("project.set_info", g.subschema_for::<c::SetInfo>()),
        ("project.set_stage", g.subschema_for::<c::SetStage>()),
        (
            "project.set_drawing_scale",
            g.subschema_for::<c::SetDrawingScale>(),
        ),
        (
            "project.upgrade_catalogue",
            g.subschema_for::<c::UpgradeCatalogue>(),
        ),
        ("view.set", g.subschema_for::<crate::kept::ViewSet>()),
        ("view.delete", g.subschema_for::<crate::kept::ViewDelete>()),
        (
            "view.add_section",
            g.subschema_for::<crate::kept::ViewAddSection>(),
        ),
        ("layer.lock", g.subschema_for::<crate::kept::LayerLock>()),
        (
            "layer.keep_set",
            g.subschema_for::<crate::kept::LayerKeepSet>(),
        ),
        ("space.link", g.subschema_for::<crate::links::SpaceLink>()),
        ("site.set_location", g.subschema_for::<c::SetLocation>()),
        ("site.set_plot", g.subschema_for::<c::SetPlot>()),
        ("site.set_edge", g.subschema_for::<c::SetEdge>()),
        ("site.set_front", g.subschema_for::<c::SetFront>()),
        ("site.set_side", g.subschema_for::<c::SetSide>()),
        ("site.set_bend", g.subschema_for::<c::SetBend>()),
        ("zone.add", g.subschema_for::<c::ZoneAdd>()),
        ("block.add", g.subschema_for::<c::BlockAdd>()),
        ("level.add", g.subschema_for::<c::LevelAdd>()),
        ("space.add", g.subschema_for::<c::SpaceAdd>()),
        ("sketch.add", g.subschema_for::<c::SketchAdd>()),
        ("object.set_parameter", g.subschema_for::<c::SetParameter>()),
        ("object.transform", g.subschema_for::<c::Transform>()),
        ("object.set_outline", g.subschema_for::<c::SetOutline>()),
        ("object.reparent", g.subschema_for::<c::Reparent>()),
        ("object.delete", g.subschema_for::<c::Delete>()),
        ("sketch.promote", g.subschema_for::<c::Promote>()),
        (
            "object.set_properties",
            g.subschema_for::<crate::property::SetProperties>(),
        ),
        (
            "property.define",
            g.subschema_for::<crate::property::Define>(),
        ),
        (
            "property.retire",
            g.subschema_for::<crate::property::Retire>(),
        ),
        (
            "property.confirm",
            g.subschema_for::<crate::property::Confirm>(),
        ),
        (
            "lod.set_target",
            g.subschema_for::<crate::property::SetTarget>(),
        ),
        (
            "programme.set",
            g.subschema_for::<crate::programme::ProgrammeSet>(),
        ),
        (
            "adjacency.set",
            g.subschema_for::<crate::programme::AdjacencySet>(),
        ),
        (
            "space.place",
            g.subschema_for::<crate::layout::SpacePlace>(),
        ),
        (
            "space.reshape",
            g.subschema_for::<crate::layout::SpaceReshape>(),
        ),
        ("grid.set", g.subschema_for::<crate::layout::GridSet>()),
        ("rules.attach", g.subschema_for::<crate::rules::Attach>()),
        (
            "rules.set_facts",
            g.subschema_for::<crate::rules::SetFacts>(),
        ),
        (
            "rules.confirm",
            g.subschema_for::<crate::rules::ConfirmValue>(),
        ),
        ("rules.correct", g.subschema_for::<crate::rules::Correct>()),
        ("rules.update", g.subschema_for::<crate::rules::Update>()),
        ("rules.detach", g.subschema_for::<crate::rules::Detach>()),
        ("rules.govern", g.subschema_for::<crate::rules::Govern>()),
        ("rules.restore", g.subschema_for::<crate::rules::Restore>()),
        (
            "rules.answer",
            g.subschema_for::<crate::rules::AnswerQuestion>(),
        ),
        (
            "rules.mark_unverified",
            g.subschema_for::<crate::rules::MarkUnverified>(),
        ),
    ]
    .into_iter()
    .collect()
}

#[cfg(all(test, feature = "schema"))]
mod schema_tests {
    #[test]
    fn every_command_has_an_argument_schema() {
        let mut g = schemars::SchemaGenerator::default();
        let names: Vec<&str> = super::argument_schemas(&mut g).into_keys().collect();
        let mut expected = super::COMMANDS.to_vec();
        expected.sort_unstable();
        assert_eq!(names, expected);
    }
}

/// Reads `project.set_info`. A number format the core does not name is refused with the
/// units module's own code, `core.units.unreadable` (B0.8 V16), before anything else is read.
fn set_info(name: &str, a: &Value) -> Result<crate::command::SetInfo, ModelError> {
    let grouping = &a["number_format"]["grouping"];
    if let Some(text) = grouping.as_str()
        && !matches!(text, "international" | "indian")
    {
        return Err(ModelError::new(
            ErrorCode::InvalidArgument,
            format!(
                "{name}: \"{text}\" is not a number format the project can use; \
                 use international (1,234,567) or indian (12,34,567)"
            ),
        )
        .with_module_code("core.units.unreadable"));
    }
    args(name, a)
}
