//! Property values on the model (B0.11 module B1, D-088): reading every property of an
//! element, the commands that set, define, retire and confirm values, and the note of who
//! gave each one. Values are checked by the catalogue (`core.catalogue`); a value that drives
//! the core's own field (a block's width) is written to that field and never stored twice.
//! Units are SI, as everywhere in the model.

use std::collections::{BTreeMap, BTreeSet};

use serde::{Deserialize, Serialize};
use serde_json::{Value, json};

use crate::catalogue::{Catalogue, KindDef, PropertyDef};
use crate::change::{Change, ObjectChange};
use crate::command::check_geometry;
use crate::error::{ErrorCode, ModelError};
use crate::id::{Author, ObjectId};
use crate::object::{
    Body, Footprint, Given, GivenBy, Model, Object, ProjectDef, ProjectInfo, PropRecord, Props,
    SiteInfo,
};

/// The property of the project that holds the design phase (milestone).
pub(crate) const MILESTONE: &str = "arc.project.milestone";

/// One line of `object.set_properties`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct PropertyLine {
    /// `project`, `site` or an object's identity.
    pub element: String,
    /// The property, such as `arc.fire_rating` or `prj.fire_zone`.
    pub property: String,
    /// The new value in SI units; `null` clears it.
    pub value: Value,
    /// The history position at which the caller read the value (D-088 item 5).
    pub seen_at: u64,
    /// `import` when the value was read from a file, at a person's command.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub by: Option<LineSource>,
}

/// Where a line's value came from, when not typed.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "lowercase")]
pub enum LineSource {
    /// Read from an imported file.
    Import,
}

/// `object.set_properties`: every line or none.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct SetProperties {
    /// The lines, at least one.
    pub lines: Vec<PropertyLine>,
}

/// `property.define`: one of the project's own properties.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct Define {
    /// `prj.` then a lower-case name of letters, digits and `_`.
    pub id: String,
    /// English label.
    pub label: String,
    /// `bool`, `int`, `number`, `text`, `choice` or `date`.
    #[serde(rename = "type")]
    pub data_type: String,
    /// SI unit, one of the catalogue's units; numbers only.
    #[serde(default)]
    pub unit: Option<String>,
    /// The allowed values of a `choice`.
    #[serde(default)]
    pub values: Option<Vec<String>>,
    /// Smallest allowed value, inclusive; numbers only.
    #[serde(default)]
    pub min: Option<f64>,
    /// Largest allowed value, inclusive; numbers only.
    #[serde(default)]
    pub max: Option<f64>,
    /// The kinds it applies to.
    pub kinds: Vec<String>,
    /// The stage it is required from, if any.
    #[serde(default)]
    pub required_from: Option<String>,
}

/// `property.retire`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct Retire {
    /// The project property, `prj.<name>`.
    pub id: String,
}

/// One line of `property.confirm`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct ConfirmLine {
    /// `project`, `site` or an object's identity.
    pub element: String,
    /// The property whose proposed value is confirmed.
    pub property: String,
}

/// `property.confirm`: a person confirms agents' proposed values, every line or none.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct Confirm {
    /// The lines, at least one.
    pub lines: Vec<ConfirmLine>,
}

/// `lod.set_target`: the design phase, or one element's own target level.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct SetTarget {
    /// `project` for the design phase, otherwise `site` or an object's identity.
    pub scope: String,
    /// For the project a milestone `D1` to `D6`; for an element a stage `brief` to
    /// `lod350`; `null` clears it.
    pub level: Option<String>,
}

/// One property of an element as read from the model.
#[derive(Debug, Clone, PartialEq)]
pub struct PropertyReading {
    /// The property's identifier.
    pub id: String,
    /// Its value in SI units, `null` when empty.
    pub value: Value,
    /// Who gave it; `None` for an empty value, a computed one, or one set by a design
    /// command such as a move or a resize.
    pub given: Option<Given>,
    /// True when the core computes it.
    pub computed: bool,
}

// Errors ---------------------------------------------------------------------------------

pub(crate) fn err(
    code: ErrorCode,
    module_code: &'static str,
    message: impl Into<String>,
) -> ModelError {
    ModelError::new(code, message).with_module_code(module_code)
}

pub(crate) fn bad(module_code: &'static str, message: impl Into<String>) -> ModelError {
    err(ErrorCode::InvalidArgument, module_code, message)
}

/// The same error, its message starting "line <n>: ".
fn on_line(n: usize) -> impl Fn(ModelError) -> ModelError {
    move |e| ModelError {
        message: format!("line {n}: {}", e.message),
        ..e
    }
}

fn unknown_element(name: &str) -> ModelError {
    err(
        ErrorCode::UnknownIdentity,
        "core.model.unknown_element",
        format!(
            "{name} is not an element of this model; give project, site or an object's identity"
        ),
    )
}

/// A value as a person reads it in a message: text without quotes, `empty` for none.
fn shown(v: &Value) -> String {
    match v {
        Value::Null => "empty".to_string(),
        Value::String(s) => s.clone(),
        other => other.to_string(),
    }
}

/// `core.model.stale_value` for line `n`.
pub(crate) fn stale(n: usize, property: &str, now: &Value) -> ModelError {
    on_line(n)(bad(
        "core.model.stale_value",
        format!(
            "{property} was changed since you read it; it is now {}.",
            shown(now)
        ),
    ))
}

// Elements and their records -------------------------------------------------------------

/// An element's record, borrowed.
#[derive(Clone, Copy)]
pub(crate) enum RecRef<'a> {
    Project(&'a ProjectInfo),
    Site(&'a SiteInfo),
    Object(&'a Object),
}

impl<'a> RecRef<'a> {
    /// The element named `name` in `m`: `project`, `site` or an object's identity.
    pub(crate) fn find(m: &'a Model, name: &str) -> Result<Self, ModelError> {
        match name {
            "project" => Ok(Self::Project(&m.project)),
            "site" => Ok(Self::Site(&m.site)),
            _ => ObjectId::parse(name)
                .ok()
                .and_then(|id| m.objects.get(&id))
                .map(Self::Object)
                .ok_or_else(|| unknown_element(name)),
        }
    }

    fn kind(self) -> &'static str {
        match self {
            Self::Project(_) => "project",
            Self::Site(_) => "site",
            Self::Object(o) => o.body.kind(),
        }
    }

    fn props(self) -> &'a Props {
        match self {
            Self::Project(p) => &p.properties,
            Self::Site(s) => &s.properties,
            Self::Object(o) => &o.properties,
        }
    }
}

/// An element's record, owned, while a command changes it.
#[derive(Debug, Clone)]
enum Rec {
    Project(ProjectInfo),
    Site(SiteInfo),
    Object(ObjectId, Object),
}

impl Rec {
    fn of(m: &Model, name: &str) -> Result<Self, ModelError> {
        Ok(match RecRef::find(m, name)? {
            RecRef::Project(p) => Self::Project(p.clone()),
            RecRef::Site(s) => Self::Site(s.clone()),
            RecRef::Object(o) => {
                let id = ObjectId::parse(name)?;
                Self::Object(id, o.clone())
            }
        })
    }

    fn key(&self) -> &str {
        match self {
            Self::Project(_) => "project",
            Self::Site(_) => "site",
            Self::Object(id, _) => id.as_str(),
        }
    }

    fn as_ref(&self) -> RecRef<'_> {
        match self {
            Self::Project(p) => RecRef::Project(p),
            Self::Site(s) => RecRef::Site(s),
            Self::Object(_, o) => RecRef::Object(o),
        }
    }

    fn props_mut(&mut self) -> &mut Props {
        match self {
            Self::Project(p) => &mut p.properties,
            Self::Site(s) => &mut s.properties,
            Self::Object(_, o) => &mut o.properties,
        }
    }
}

/// The records a command changes, in the order first touched.
#[derive(Default)]
struct Work(Vec<Rec>);

impl Work {
    fn get(&mut self, m: &Model, name: &str) -> Result<&mut Rec, ModelError> {
        let key = RecRef::find(m, name).map(|_| name)?;
        let i = match self.0.iter().position(|r| r.key() == key) {
            Some(i) => i,
            None => {
                self.0.push(Rec::of(m, name)?);
                self.0.len() - 1
            }
        };
        Ok(&mut self.0[i])
    }

    fn into_change(self, m: &Model) -> Change {
        let mut c = Change::default();
        for r in self.0 {
            match r {
                Rec::Project(p) => c.project = Some((m.project.clone(), p)),
                Rec::Site(s) => c.site = Some((m.site.clone(), s)),
                Rec::Object(id, o) => c.objects.push(ObjectChange {
                    before: m.objects.get(&id).cloned(),
                    id,
                    after: Some(o),
                }),
            }
        }
        c
    }
}

// Core fields ----------------------------------------------------------------------------

/// Every property use of a kind, its variants' included.
fn uses(k: &KindDef) -> impl Iterator<Item = &crate::catalogue::PropertyUse> {
    k.properties
        .iter()
        .chain(k.variants.iter().flat_map(|v| v.properties.iter()))
}

/// The core's own field that property `id` of kind `k` maps to, if any; `measure:` names
/// are computed values, not fields.
fn field_of<'k>(k: &'k KindDef, id: &str) -> Option<&'k str> {
    uses(k)
        .find(|u| u.id == id)
        .and_then(|u| u.maps_to.as_deref())
        .filter(|f| !f.starts_with("measure:"))
}

/// The value of one of the core's own fields, `null` when it has none.
fn read_field(r: RecRef<'_>, field: &str) -> Value {
    match r {
        RecRef::Project(p) if field == "project.name" => json!(p.name),
        RecRef::Project(p) if field == "project.units" => json!(p.units),
        RecRef::Site(s) => match (s.location, field) {
            (Some(l), "site.location.latitude") => json!(l.latitude),
            (Some(l), "site.location.longitude") => json!(l.longitude),
            _ => Value::Null,
        },
        RecRef::Object(o) => match (&o.body, field) {
            (
                Body::Zone { name, .. }
                | Body::Block { name, .. }
                | Body::Level { name, .. }
                | Body::Space { name, .. },
                "name",
            )
            | (Body::Zone { use_: name, .. }, "use")
            | (Body::Sketch { label: name, .. }, "label") => json!(name),
            (Body::Block { floors, .. }, "floors") => json!(floors),
            (
                Body::Block {
                    floor_height: x, ..
                },
                "floor_height",
            )
            | (Body::Block { base_level: x, .. }, "base_level")
            | (Body::Level { elevation: x, .. }, "elevation") => json!(x),
            (
                Body::Block {
                    footprint: Footprint::Box(b),
                    ..
                },
                "footprint.box.width",
            ) => json!(b.width),
            (
                Body::Block {
                    footprint: Footprint::Box(b),
                    ..
                },
                "footprint.box.depth",
            ) => json!(b.depth),
            (Body::Space { target_area, .. } | Body::Sketch { target_area, .. }, "target_area") => {
                json!(target_area)
            }
            _ => Value::Null,
        },
        RecRef::Project(_) => Value::Null,
    }
}

/// Writes one of the core's own fields. The value has passed the catalogue's check.
fn write_field(r: &mut Rec, def: &PropertyDef, field: &str, v: &Value) -> Result<(), ModelError> {
    let (label, id) = (&def.label, &def.id);
    let empty = || {
        bad(
            "core.catalogue.wrong_type",
            format!("{label} ({id}) cannot be empty"),
        )
    };
    let text = || v.as_str().map(str::to_string).ok_or_else(empty);
    let num = || v.as_f64().ok_or_else(empty);
    let not_here = |what: &str| {
        bad(
            "core.catalogue.not_applicable",
            format!("{label} ({id}) does not apply to {what}"),
        )
    };
    match r {
        Rec::Project(p) if field == "project.name" => p.name = text()?,
        Rec::Project(p) if field == "project.units" => {
            // The catalogue's list of length units is the core's own (D-090).
            p.units = serde_json::from_value(v.clone()).map_err(|_| empty())?;
        }
        Rec::Site(s) => {
            let x = num()?;
            let l = s.location.as_mut().ok_or_else(|| {
                bad(
                    "core.model.no_location",
                    "the site has no location yet; place it on the map first (site.set_location)",
                )
            })?;
            match field {
                "site.location.latitude" => l.latitude = x,
                "site.location.longitude" => l.longitude = x,
                _ => return Err(not_here("the site")),
            }
        }
        Rec::Object(_, o) => {
            let kind = o.body.kind();
            match (&mut o.body, field) {
                (
                    Body::Zone { name, .. }
                    | Body::Block { name, .. }
                    | Body::Level { name, .. }
                    | Body::Space { name, .. },
                    "name",
                )
                | (Body::Zone { use_: name, .. }, "use")
                | (Body::Sketch { label: name, .. }, "label") => *name = text()?,
                (Body::Block { floors, .. }, "floors") => {
                    *floors = v
                        .as_u64()
                        .and_then(|f| u32::try_from(f).ok())
                        .ok_or_else(empty)?;
                }
                (
                    Body::Block {
                        floor_height: x, ..
                    },
                    "floor_height",
                )
                | (Body::Block { base_level: x, .. }, "base_level")
                | (Body::Level { elevation: x, .. }, "elevation") => *x = num()?,
                (
                    Body::Block {
                        footprint: Footprint::Box(b),
                        ..
                    },
                    "footprint.box.width",
                ) => b.width = num()?,
                (
                    Body::Block {
                        footprint: Footprint::Box(b),
                        ..
                    },
                    "footprint.box.depth",
                ) => b.depth = num()?,
                (Body::Block { .. }, "footprint.box.width" | "footprint.box.depth") => {
                    return Err(not_here(
                        "an element with a free outline; change its outline instead",
                    ));
                }
                (
                    Body::Space { target_area, .. } | Body::Sketch { target_area, .. },
                    "target_area",
                ) => *target_area = if v.is_null() { None } else { Some(num()?) },
                _ => return Err(not_here(&format!("a {kind}"))),
            }
        }
        Rec::Project(_) => return Err(not_here("the project")),
    }
    Ok(())
}

// Units ----------------------------------------------------------------------------------

/// The project's choice of units for `core.units` (D-090): the length unit from the core's
/// own field, a saved decimal-feet unit shown as feet and inches; the area and plot area
/// following the length system (square feet for feet, square metres otherwise), whatever
/// area units an older project saved (D-127 item 3); the inch fraction from its confirmed
/// property, else 1/8 in. Display only: nothing saved changes.
pub(crate) fn unit_choice(m: &Model) -> units::UnitChoice {
    use units::{AreaUnit, LengthUnit};
    let p = &m.project;
    let length = match p.units {
        crate::object::Units::Metres => LengthUnit::M,
        crate::object::Units::Millimetres => LengthUnit::Mm,
        crate::object::Units::Centimetres => LengthUnit::Cm,
        crate::object::Units::Feet | crate::object::Units::FeetInches => LengthUnit::FtIn,
    };
    // An agent's proposal waits for a person: it would change how every value is shown
    // (early review of F, finding 9).
    let text = |id: &str| {
        p.properties
            .get(id)
            .filter(|r| !r.given.proposed)
            .and_then(|r| r.value.as_str())
    };
    let area = if length == LengthUnit::FtIn {
        AreaUnit::Ft2
    } else {
        AreaUnit::M2
    };
    let plot_area = area;
    let inch_fraction = match text("arc.project.inch_fraction") {
        Some("1") => 1,
        Some("1/2") => 2,
        Some("1/4") => 4,
        Some("1/16") => 16,
        _ => 8,
    };
    let grouping = match p.number_format.grouping {
        crate::object::Grouping::International => units::Grouping::International,
        crate::object::Grouping::Indian => units::Grouping::Indian,
    };
    units::UnitChoice {
        length,
        area,
        plot_area,
        inch_fraction,
        grouping,
    }
}

// Reading --------------------------------------------------------------------------------

/// Every property the element holds that is not computed: the core's own fields of its
/// kind and its stored values, each with who gave it.
pub(crate) fn held(c: &Catalogue, r: RecRef<'_>) -> BTreeMap<String, (Value, Option<Given>)> {
    let mut out = BTreeMap::new();
    if let Some(k) = c.kind(r.kind()) {
        for u in uses(k) {
            if let Some(f) = u.maps_to.as_deref().filter(|f| !f.starts_with("measure:")) {
                out.insert(u.id.clone(), (read_field(r, f), None));
            }
        }
    }
    for (id, rec) in r.props() {
        let e = out.entry(id.clone()).or_insert((Value::Null, None));
        if !rec.value.is_null() {
            e.0 = rec.value.clone();
        }
        e.1 = Some(rec.given.clone());
    }
    out
}

/// The properties whose value or giver differs between two records of one element; a
/// missing record (added or deleted) differs in every property it holds.
pub(crate) fn differ(
    c: &Catalogue,
    old: Option<RecRef<'_>>,
    new: Option<RecRef<'_>>,
) -> Vec<String> {
    let a = old.map(|r| held(c, r)).unwrap_or_default();
    let b = new.map(|r| held(c, r)).unwrap_or_default();
    let keys: BTreeSet<&String> = a.keys().chain(b.keys()).collect();
    keys.into_iter()
        .filter(|k| a.get(*k) != b.get(*k))
        .cloned()
        .collect()
}

/// Every property of element `name`, in the catalogue's order, then the project's own in
/// name order. `measure` gives a computed value by its name.
pub(crate) fn readings(
    m: &Model,
    name: &str,
    measure: impl Fn(&str) -> Option<f64>,
) -> Result<Vec<PropertyReading>, ModelError> {
    let r = RecRef::find(m, name)?;
    let kind = r.kind();
    let held = held(m.catalogue(), r);
    let mut out: Vec<PropertyReading> = Vec::new();
    let mut push = |id: &str, value: Value, given: Option<Given>, computed: bool| {
        if !out.iter().any(|x| x.id == id) {
            out.push(PropertyReading {
                id: id.to_string(),
                value,
                given,
                computed,
            });
        }
    };
    if let Some(k) = m.catalogue().kind(kind) {
        let value_of = |p: &str| {
            held.get(p)
                .and_then(|(v, _)| v.as_str())
                .map(str::to_string)
        };
        let applies = k
            .variants
            .iter()
            .filter(|v| value_of(&v.when.property).is_some_and(|x| v.when.values.contains(&x)))
            .flat_map(|v| v.properties.iter());
        for u in k.properties.iter().chain(applies) {
            match u
                .maps_to
                .as_deref()
                .and_then(|f| f.strip_prefix("measure:"))
            {
                Some(measured) => push(
                    &u.id,
                    measure(measured).map_or(Value::Null, |x| json!(x)),
                    None,
                    true,
                ),
                None => {
                    let (v, g) = held.get(&u.id).cloned().unwrap_or((Value::Null, None));
                    push(&u.id, v, g, false);
                }
            }
        }
    }
    for (id, d) in &m.definitions {
        if !d.retired && d.kinds.iter().any(|k| k == kind) {
            let (v, g) = held.get(id).cloned().unwrap_or((Value::Null, None));
            push(id, v, g, false);
        }
    }
    Ok(out)
}

// Checking and setting -------------------------------------------------------------------

/// The definition of the project's own property `id` (`prj.`), if it is defined and not
/// retired (B0.11 D1, D-097).
pub(crate) fn project_def(m: &Model, id: &str) -> Option<PropertyDef> {
    m.definitions
        .get(id)
        .filter(|d| !d.retired)
        .map(|d| as_def(id, d))
}

/// A project property as the catalogue's checker reads a definition.
fn as_def(id: &str, d: &ProjectDef) -> PropertyDef {
    PropertyDef {
        id: id.to_string(),
        label: d.label.clone(),
        data_type: d.data_type.clone(),
        unit: d.unit.clone(),
        values: d.values.clone(),
        labels: None,
        retired_values: None,
        // A project's own range is a reference, never a limit (D-100).
        min: None,
        max: None,
        usual_min: d.min,
        usual_max: d.max,
        binding: "instance".to_string(),
        source: "entered".to_string(),
        ifc: None,
        suggestion: None,
        help: None,
    }
}

/// Checks a value for property `id` of the element; returns its definition and the core's
/// own field it maps to, if any.
fn check<'m>(
    m: &'m Model,
    r: RecRef<'_>,
    id: &str,
    v: &Value,
) -> Result<(PropertyDef, Option<&'m str>), ModelError> {
    let c = m.catalogue();
    let kind = r.kind();
    if id.starts_with("prj.") {
        let d = m
            .definitions
            .get(id)
            .filter(|d| !d.retired)
            .ok_or_else(|| {
                bad(
                    "core.catalogue.unknown_property",
                    format!("{id} is not a property of this project"),
                )
            })?;
        let k = c
            .kind(kind)
            .filter(|_| d.kinds.iter().any(|x| x == kind))
            .ok_or_else(|| {
                bad(
                    "core.catalogue.not_applicable",
                    format!("{id} does not apply to a {kind}"),
                )
            })?;
        let def = as_def(id, d);
        c.check_typed(&def, k, v)?;
        return Ok((def, None));
    }
    // A block's floor height and a made level's elevation are refused in the core's own
    // plain words before the catalogue's range (R5; review of PR 88).
    if let RecRef::Object(o) = r {
        match (&o.body, c.kind(kind).and_then(|k| field_of(k, id))) {
            (Body::Block { .. }, Some("floor_height")) => {
                if let Some(x) = v.as_f64() {
                    crate::command::floor_height_ok(x)
                        .map_err(|e| e.with_module_code("core.model.invalid_geometry"))?;
                }
            }
            (Body::Level { .. }, Some("elevation")) => crate::levels::fixed(m, o)?,
            _ => {}
        }
    }
    c.check_value(kind, id, v)?;
    let def = c.property(id).cloned().ok_or_else(|| {
        bad(
            "core.catalogue.unknown_property",
            format!("{id} is not a property in the catalogue"),
        )
    })?;
    Ok((def, c.kind(kind).and_then(|k| field_of(k, id))))
}

/// Who gives a value in a command from `author` (D-088 item 3).
fn given_by(author: &Author, import: bool) -> Result<Given, ModelError> {
    let by = match (import, &author.agent_run) {
        (true, Some(_)) => {
            return Err(bad(
                "core.model.import_not_allowed",
                "only a person's command can mark a value as imported",
            ));
        }
        (true, None) => GivenBy::Import,
        (false, Some(_)) => GivenBy::Agent,
        (false, None) => GivenBy::Person,
    };
    Ok(Given {
        by,
        person: author.person.clone(),
        agent_run: author.agent_run.clone(),
        proposed: by == GivenBy::Agent,
        confirmed_by: None,
    })
}

fn no_lines() -> ModelError {
    bad("core.model.no_lines", "give at least one line")
}

/// Given an element, a property and the position the caller read it at, the present value
/// when that reading is out of date (D-088 item 5). Used at first apply, never on replay.
pub(crate) type Freshness<'a> = &'a dyn Fn(&str, &str, u64) -> Option<Value>;

/// The change of `object.set_properties`, or the error of its first faulty line. With
/// `fresh`, a line read before its property last changed is faulty too.
pub(crate) fn plan_set(
    m: &Model,
    a: &SetProperties,
    author: &Author,
    fresh: Option<Freshness<'_>>,
) -> Result<Change, ModelError> {
    if a.lines.is_empty() {
        return Err(no_lines());
    }
    let mut work = Work::default();
    let mut seen = BTreeSet::new();
    for (i, l) in a.lines.iter().enumerate() {
        let at = on_line(i + 1);
        let r = work.get(m, &l.element).map_err(&at)?;
        if !seen.insert((r.key().to_string(), l.property.clone())) {
            return Err(at(bad(
                "core.model.repeated_line",
                format!(
                    "{} of {} is named twice; give it once",
                    l.property, l.element
                ),
            )));
        }
        if let Some(now) = fresh.and_then(|f| f(r.key(), &l.property, l.seen_at)) {
            return Err(stale(i + 1, &l.property, &now));
        }
        let (def, field) = check(m, r.as_ref(), &l.property, &l.value).map_err(&at)?;
        let given = given_by(author, l.by.is_some()).map_err(&at)?;
        // The length unit is the core's own field: an agent's value would change how every
        // value is shown before a person saw it (D-090 item 7's reason; review of the close).
        // Checked at first apply only, so a stored history always replays.
        if fresh.is_some() && given.by == GivenBy::Agent && l.property == "arc.project.length_unit"
        {
            return Err(at(bad(
                "core.model.unit_needs_a_person",
                "only a person can change the project's length unit; suggest it instead",
            )));
        }
        if let Some(f) = field {
            write_field(r, &def, f, &l.value).map_err(&at)?;
        }
        let props = r.props_mut();
        if l.value.is_null() {
            props.remove(&l.property);
        } else {
            let value = if field.is_some() {
                Value::Null
            } else {
                l.value.clone()
            };
            props.insert(l.property.clone(), PropRecord { value, given });
        }
        if let Rec::Object(_, o) = r {
            // The core's own limits may be tighter than the catalogue's range (a floor
            // height of 0 m): the refusal still names its module and line (R20).
            check_geometry(&o.body).map_err(|e| {
                let code = e.module_code.unwrap_or("core.model.invalid_geometry");
                at(e.with_module_code(code))
            })?;
        }
    }
    Ok(work.into_change(m))
}

/// The change of `property.confirm`: only a person's command (D-088 item 4).
pub(crate) fn plan_confirm(m: &Model, a: &Confirm, author: &Author) -> Result<Change, ModelError> {
    if a.lines.is_empty() {
        return Err(no_lines());
    }
    if author.agent_run.is_some() {
        return Err(bad(
            "core.model.confirm_not_allowed",
            "Only a person can confirm a value.",
        ));
    }
    let mut work = Work::default();
    for (i, l) in a.lines.iter().enumerate() {
        let at = on_line(i + 1);
        let r = work.get(m, &l.element).map_err(&at)?;
        let rec = r
            .props_mut()
            .get_mut(&l.property)
            .filter(|x| x.given.proposed)
            .ok_or_else(|| {
                at(bad(
                    "core.model.not_proposed",
                    format!(
                        "{} of {} has no proposed value to confirm",
                        l.property, l.element
                    ),
                ))
            })?;
        rec.given.proposed = false;
        rec.given.confirmed_by = Some(author.person.clone());
    }
    Ok(work.into_change(m))
}

/// The change of `lod.set_target` (D-088 item 8).
pub(crate) fn plan_target(m: &Model, a: &SetTarget, author: &Author) -> Result<Change, ModelError> {
    let property = if a.scope == "project" {
        MILESTONE
    } else {
        "arc.target_lod"
    };
    let line = PropertyLine {
        element: a.scope.clone(),
        property: property.to_string(),
        value: a.level.clone().map_or(Value::Null, Value::String),
        seen_at: 0,
        by: None,
    };
    // One line nobody wrote: its refusal does not name a line.
    plan_set(m, &SetProperties { lines: vec![line] }, author, None).map_err(|e| ModelError {
        message: e
            .message
            .strip_prefix("line 1: ")
            .map_or_else(|| e.message.clone(), str::to_string),
        ..e
    })
}

const DEFINABLE: &[&str] = &["bool", "int", "number", "text", "choice", "date"];

fn name_ok(id: &str) -> bool {
    id.strip_prefix("prj.").is_some_and(|n| {
        let mut b = n.bytes();
        n.len() <= 63
            && b.next().is_some_and(|c| c.is_ascii_lowercase())
            && b.all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == b'_')
    })
}

/// The change of `property.define` (D-088 item 7).
pub(crate) fn plan_define(m: &Model, a: &Define) -> Result<Change, ModelError> {
    let c = m.catalogue();
    let no = |why: String| bad("core.model.bad_definition", format!("{}: {why}", a.id));
    if !name_ok(&a.id) {
        return Err(no(
            "a project property is named prj. then lower-case letters, digits and _, starting with a letter"
                .into(),
        ));
    }
    let label = a.label.trim();
    if label.is_empty() || label.chars().count() > 200 {
        return Err(no("give a label of 1 to 200 characters".into()));
    }
    let t = a.data_type.as_str();
    if !DEFINABLE.contains(&t) {
        return Err(no(format!(
            "the type must be one of {}",
            DEFINABLE.join(", ")
        )));
    }
    let numeric = matches!(t, "int" | "number");
    match (&a.values, t) {
        (Some(vs), "choice") => {
            let distinct: BTreeSet<&str> = vs.iter().map(|v| v.trim()).collect();
            if vs.is_empty() || distinct.len() != vs.len() || distinct.contains("") {
                return Err(no("a choice needs its values, each given once".into()));
            }
        }
        (None, "choice") => return Err(no("a choice needs its values".into())),
        (Some(_), _) => return Err(no("only a choice has values".into())),
        (None, _) => {}
    }
    if let Some(u) = &a.unit
        && (!numeric || !c.units.contains(u))
    {
        return Err(no(format!(
            "a unit is for numbers, and one of {}",
            c.units.join(", ")
        )));
    }
    if (a.min.is_some() || a.max.is_some()) && !numeric {
        return Err(no("only numbers have a range".into()));
    }
    for x in [a.min, a.max].into_iter().flatten() {
        if !x.is_finite() {
            return Err(no("the range must be numbers".into()));
        }
    }
    if let (Some(lo), Some(hi)) = (a.min, a.max)
        && lo > hi
    {
        return Err(no(format!(
            "the smallest value {lo} is above the largest {hi}"
        )));
    }
    let kinds: BTreeSet<&str> = a.kinds.iter().map(String::as_str).collect();
    if kinds.is_empty() || kinds.len() != a.kinds.len() {
        return Err(no("name the kinds it applies to, each once".into()));
    }
    if let Some(k) = kinds.iter().find(|k| c.kind(k).is_none()) {
        return Err(no(format!("{k} is not a kind in the catalogue")));
    }
    if let Some(s) = &a.required_from
        && c.stage_index(s).is_none()
    {
        return Err(no(format!(
            "{s} is not a stage; use one of {}",
            c.stages.join(", ")
        )));
    }
    if m.definitions.contains_key(&a.id) {
        return Err(bad(
            "core.model.already_defined",
            format!(
                "{} is already defined in this project, or was and is retired; choose another name",
                a.id
            ),
        ));
    }
    let mut after = m.definitions.clone();
    after.insert(
        a.id.clone(),
        ProjectDef {
            label: label.to_string(),
            data_type: a.data_type.clone(),
            unit: a.unit.clone(),
            values: a.values.clone(),
            min: a.min,
            max: a.max,
            kinds: a.kinds.clone(),
            required_from: a.required_from.clone(),
            retired: false,
        },
    );
    Ok(Change {
        definitions: Some((m.definitions.clone(), after)),
        ..Change::default()
    })
}

/// The change of `property.retire`: the definition marked retired and every value of it
/// cleared, in one undoable change (D-088 item 7).
pub(crate) fn plan_retire(m: &Model, a: &Retire) -> Result<Change, ModelError> {
    let mut after = m.definitions.clone();
    let d = after.get_mut(&a.id).filter(|d| !d.retired).ok_or_else(|| {
        bad(
            "core.model.not_defined",
            format!(
                "{} is not a property of this project, or is already retired",
                a.id
            ),
        )
    })?;
    d.retired = true;
    let mut c = Change {
        definitions: Some((m.definitions.clone(), after)),
        ..Change::default()
    };
    if m.project.properties.contains_key(&a.id) {
        let mut p = m.project.clone();
        p.properties.remove(&a.id);
        c.project = Some((m.project.clone(), p));
    }
    if m.site.properties.contains_key(&a.id) {
        let mut s = m.site.clone();
        s.properties.remove(&a.id);
        c.site = Some((m.site.clone(), s));
    }
    for (id, o) in &m.objects {
        if o.properties.contains_key(&a.id) {
            let mut n = o.clone();
            n.properties.remove(&a.id);
            c.objects.push(ObjectChange {
                id: id.clone(),
                before: Some(o.clone()),
                after: Some(n),
            });
        }
    }
    Ok(c)
}

/// After a design command changed an object, drops the note of who gave each core field
/// whose value changed, and, when the object changed kind (a promoted sketch), every value
/// the new kind does not use or holds in its own field (D-088 item 2).
pub(crate) fn keep_given_object(m: &Model, before: &Object, after: &mut Object) {
    if after.properties.is_empty() {
        return;
    }
    let (kb, ka) = (before.body.kind(), after.body.kind());
    let Some(k) = m.catalogue().kind(ka) else {
        after.properties.clear();
        return;
    };
    let new = after.clone();
    after.properties.retain(|id, _| {
        if id.starts_with("prj.") {
            return m
                .definitions
                .get(id)
                .is_some_and(|d| d.kinds.iter().any(|x| x == ka));
        }
        if kb != ka {
            return k.uses(id) && field_of(k, id).is_none();
        }
        field_of(k, id).is_none_or(|f| {
            read_field(RecRef::Object(before), f) == read_field(RecRef::Object(&new), f)
        })
    });
}

/// As [`keep_given_object`], for the project's or the site's own fields.
pub(crate) fn keep_given_project(c: &Catalogue, before: &ProjectInfo, after: &mut ProjectInfo) {
    if after.properties.is_empty() {
        return;
    }
    let changed = differ_fields(
        c,
        "project",
        RecRef::Project(before),
        RecRef::Project(after),
    );
    after.properties.retain(|id, _| !changed.contains(id));
}

/// As [`keep_given_object`], for the site.
pub(crate) fn keep_given_site(c: &Catalogue, before: &SiteInfo, after: &mut SiteInfo) {
    if after.properties.is_empty() {
        return;
    }
    let changed = differ_fields(c, "site", RecRef::Site(before), RecRef::Site(after));
    after.properties.retain(|id, _| !changed.contains(id));
}

/// The properties of `kind` held in a core field whose value differs.
fn differ_fields(c: &Catalogue, kind: &str, a: RecRef<'_>, b: RecRef<'_>) -> Vec<String> {
    c.kind(kind).map_or_else(Vec::new, |k| {
        uses(k)
            .filter_map(|u| {
                let f = u
                    .maps_to
                    .as_deref()
                    .filter(|f| !f.starts_with("measure:"))?;
                (read_field(a, f) != read_field(b, f)).then(|| u.id.clone())
            })
            .collect()
    })
}
