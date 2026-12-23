//! The property catalogue (B0.11, D-070): every kind of element, every property, and the level of
//! development from which each property is required.
//!
//! The catalogue is data, kept in `crates/core-model/catalogue/` and built into the core. Each property
//! is defined once. Kinds list the properties they use and the stage each is required from.
//! Lengths are metres and areas square metres: every unit is SI, converted for display only.

use std::collections::{BTreeMap, BTreeSet};

use serde::{Deserialize, Serialize};
use serde_json::Value;

use crate::error::{ErrorCode, ModelError};

mod ids;
mod layer;

pub use layer::{CatalogueError, LAYER_VERSION, LayerChange, Resolved, changes, resolve};

/// One property's IFC name: a set and a property. `common` means the kind's own standard
/// `Pset_…Common`; `attribute`, `quantity` and `type` mean the entity's attribute, its quantity
/// set, and its type object.
#[derive(Debug, Clone, Deserialize, Serialize)]
pub struct IfcName {
    /// The property set, or `common`, `attribute`, `quantity` or `type`.
    pub set: String,
    /// The property's name in that set.
    pub name: String,
}

/// One property, defined once.
#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct PropertyDef {
    /// Lasting identifier, never reused, such as `arc.fire_rating`.
    pub id: String,
    /// English label.
    pub label: String,
    /// `bool`, `int`, `number`, `number_list`, `text`, `choice`, `family`, `date` or `ref`.
    /// A `family` is the identifier of one of the kind's families; a `number_list` is a
    /// non-empty list of numbers, each within the range.
    #[serde(rename = "type")]
    pub data_type: String,
    /// SI unit, when it has one.
    pub unit: Option<String>,
    /// Allowed values of a `choice`.
    pub values: Option<Vec<String>>,
    /// A plain name for some or all of `values`, such as "A Residential" for `A`, shown beside
    /// the value; the value stored is unchanged. A name for anything not in `values` is refused
    /// when the catalogue is read (D-127 item 7).
    #[serde(default)]
    pub labels: Option<BTreeMap<String, String>>,
    /// Values no longer offered that a saved project may still hold, such as "1/16" for the
    /// inch fraction: still accepted, so older histories open, but never offered on a screen.
    /// A value cannot be both offered and retired (D-129).
    #[serde(default)]
    pub retired_values: Option<Vec<String>>,
    /// Smallest possible value, inclusive: below it the value cannot exist, such as a negative
    /// size or a count below one, and is refused (D-100).
    pub min: Option<f64>,
    /// Largest possible value, inclusive; set only for angles, coordinates and fractions.
    pub max: Option<f64>,
    /// Smallest usual value. Outside the usual range a value is kept, with a note: a
    /// reference, never a limit (D-100).
    #[serde(default)]
    pub usual_min: Option<f64>,
    /// Largest usual value; see `usual_min`.
    #[serde(default)]
    pub usual_max: Option<f64>,
    /// `instance`, `type` or `type_override`.
    pub binding: String,
    /// `entered` (by a person or agent) or `computed` (by the core).
    pub source: String,
    /// The IFC name.
    pub ifc: Option<IfcName>,
    /// A value offered in a question; never filled in by itself.
    pub suggestion: Option<Value>,
    /// What the property is for, in plain words.
    pub help: Option<String>,
}

/// A property as one kind uses it.
#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct PropertyUse {
    /// The property's identifier.
    pub id: String,
    /// The stage it is required from, if any.
    pub required_from: Option<String>,
    /// For a modelled kind: the core's own field (`name`, `footprint.box.width`, …) or
    /// `measure:<name>` for a value the core computes.
    pub maps_to: Option<String>,
}

/// One family of a kind, from the element library (plan 5.2).
#[derive(Debug, Clone, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Family {
    /// Lasting identifier within the kind, such as `bored_pile`.
    pub id: String,
    /// The plan's name for it.
    pub label: String,
    /// The plan's group, such as `Deep`.
    pub group: String,
    /// The IFC class, which may be another than its kind's (B0.15, IMP-070). Every shipped
    /// family has one; a catalogue pinned by an older project may have none, and still opens.
    #[serde(default)]
    pub ifc_class: Option<String>,
}

/// When a variant applies: a property of the element has one of the listed values.
#[derive(Debug, Clone, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct When {
    /// A `choice` or `family` property the kind uses.
    pub property: String,
    /// The values that select the variant.
    pub values: Vec<String>,
}

/// Properties a kind needs only for some families or forms, such as a pile's diameter.
#[derive(Debug, Clone, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Variant {
    /// When it applies.
    pub when: When,
    /// The properties it adds, or brings to an earlier stage.
    pub properties: Vec<PropertyUse>,
}

/// One kind of element.
#[derive(Debug, Clone, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct KindDef {
    /// Identifier, such as `wall`.
    pub kind: String,
    /// English label.
    pub label: String,
    /// Whether the core models it today.
    pub modelled: bool,
    /// Whether levels of development apply to it. Sketch objects have none.
    pub levels: bool,
    /// How it is placed: `none`, `point`, `path` (a line of points at a set height, such as a
    /// wall or a duct), `outline`, `hosted` (set into a host, such as a door), `system` (such as
    /// a grid) or `datum` (such as a level).
    pub placement: String,
    /// The IFC class.
    pub ifc_class: String,
    /// The kind's standard common property set, when IFC has one.
    pub ifc_common_set: Option<String>,
    /// Its default layer in the plan's layer tree (plan 7.1), as `Discipline/Sublayer/…`.
    pub layer: Option<String>,
    /// The properties it uses.
    pub properties: Vec<PropertyUse>,
    /// The module (discipline) it belongs to, from the file it is kept in.
    #[serde(skip)]
    pub module: String,
    /// Its families, when the element library has them.
    #[serde(default)]
    pub families: Vec<Family>,
    /// Properties needed only for some families or forms.
    #[serde(default)]
    pub variants: Vec<Variant>,
}

impl KindDef {
    /// Whether the kind uses property `id`, directly or through a variant.
    #[must_use]
    pub fn uses(&self, id: &str) -> bool {
        self.properties.iter().any(|u| u.id == id)
            || self
                .variants
                .iter()
                .any(|v| v.properties.iter().any(|u| u.id == id))
    }
}

/// A reference minimum for a space: area, width and height, with its source. The project's
/// authority rule sheet governs; these are the reference (D-073).
#[derive(Debug, Clone, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct SpaceMinimum {
    /// Identifier, such as `habitable_main`.
    pub id: String,
    /// What it applies to, in plain words.
    pub label: String,
    /// Smallest area, m².
    pub area: Option<f64>,
    /// Smallest width, m.
    pub width: Option<f64>,
    /// Smallest clear height, m.
    pub height: Option<f64>,
    /// The clause it comes from.
    pub source: String,
}

/// One type of space for planning, such as a master bedroom.
#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct SpaceType {
    /// Identifier, such as `master_bedroom`.
    pub id: String,
    /// English label.
    pub label: String,
    /// The kind of project it belongs to: `residential`, `common`, `office`, `education`,
    /// `healthcare`, `hospitality` or `retail`.
    #[serde(rename = "use")]
    pub use_: String,
    /// `public`, `semi_private`, `private`, `service`, `circulation` or `outdoor`.
    pub zone: String,
    /// Its colour on plans, as `#RRGGBB`.
    pub colour: String,
    /// A wet room, to be stacked over wet rooms and kept near a shaft.
    pub wet: bool,
    /// Daylight: `required`, `preferred` or `none`.
    pub daylight: String,
    /// Columns inside it: `required` free, `preferred` free, or `allowed`.
    pub column_free: String,
    /// Its default area category (`arc.space.area_category`).
    pub area_category: String,
    /// Whether it counts towards floor area ratio by default.
    pub far_counted: bool,
    /// Clear internal width and depth in metres, for the sizes `S`, `M` and `L`.
    pub presets: BTreeMap<String, [f64; 2]>,
    /// The reference minimum it must meet.
    pub minimum: Option<String>,
    /// Area for each person, m², where it is planned by occupants.
    pub area_per_person: Option<f64>,
    /// A note for the designer.
    pub note: Option<String>,
}

/// A usual relationship between two space types.
#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct Adjacency {
    /// One space type.
    pub a: String,
    /// The other.
    pub b: String,
    /// `adjacent` (a shared wall and door), `near`, `apart`, or `not_from` (`a` must not open
    /// off `b`).
    pub relation: String,
}

/// The space-type library: reference minimums, types and their usual relationships.
#[derive(Debug, Clone)]
pub struct Spaces {
    /// Where it comes from.
    pub about: String,
    /// Reference minimums.
    pub minimums: Vec<SpaceMinimum>,
    /// Space types.
    pub types: Vec<SpaceType>,
    /// Usual relationships, each adjustable per project.
    pub adjacency: Vec<Adjacency>,
}

/// One design phase: the default target stage of each kind.
#[derive(Debug, Clone, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Milestone {
    /// The phase's name.
    pub label: String,
    /// Target stage by kind. Kinds not named have no target.
    pub targets: BTreeMap<String, String>,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Head {
    catalogue_version: String,
    about: String,
    stages: Vec<String>,
    units: Vec<String>,
    milestones: BTreeMap<String, Milestone>,
}

/// The whole catalogue.
#[derive(Debug, Clone)]
pub struct Catalogue {
    /// Its version. A change of any stage, property or kind is a new version.
    pub catalogue_version: String,
    /// Where it comes from, with the attribution IFC names need.
    pub about: String,
    /// The stages, lowest first: `brief`, `lod100`, `lod200`, `lod300`, `lod350`.
    pub stages: Vec<String>,
    /// The SI units allowed.
    pub units: Vec<String>,
    /// The design phases D1 to D6.
    pub milestones: BTreeMap<String, Milestone>,
    /// Every property, once.
    pub properties: Vec<PropertyDef>,
    /// The kind modules, one per discipline, in the order shown to people.
    pub modules: Vec<Module>,
    /// Every kind.
    pub kinds: Vec<KindDef>,
    /// The space-type library for planning.
    pub spaces: Spaces,
}

impl Catalogue {
    /// The definitions of every property the kinds `kinds` use, by identity, in the
    /// catalogue's own words (B0.14, R41): those of no other kind.
    #[must_use]
    pub fn definitions_of(&self, kinds: &BTreeSet<&str>) -> BTreeMap<String, PropertyDef> {
        let used: BTreeSet<&str> = self
            .kinds
            .iter()
            .filter(|k| kinds.contains(k.kind.as_str()))
            .flat_map(|k| {
                k.properties.iter().map(|u| u.id.as_str()).chain(
                    k.variants
                        .iter()
                        .flat_map(|v| v.properties.iter().map(|u| u.id.as_str())),
                )
            })
            .collect();
        self.properties
            .iter()
            .filter(|p| used.contains(p.id.as_str()))
            .map(|p| (p.id.clone(), p.clone()))
            .collect()
    }
}

macro_rules! source {
    ($name:literal) => {
        ($name, include_str!(concat!("../catalogue/", $name)))
    };
}

/// Every file of the catalogue, by its path under `crates/core-model/catalogue/` (D-074). Kind modules
/// are listed in the order shown to people. A test proves no file in the folder is left out.
pub const SOURCES: &[(&str, &str)] = &[
    source!("catalogue.json"),
    source!("properties.json"),
    source!("kinds/model.json"),
    source!("kinds/grids-and-cores.json"),
    source!("kinds/structure.json"),
    source!("kinds/architecture.json"),
    source!("kinds/site.json"),
    source!("kinds/services-hvac.json"),
    source!("kinds/services-plumbing.json"),
    source!("kinds/services-electrical.json"),
    source!("kinds/services-fire.json"),
    source!("spaces/minimums.json"),
    source!("spaces/adjacency.json"),
    source!("spaces/types/residential.json"),
    source!("spaces/types/common.json"),
    source!("spaces/types/office.json"),
    source!("spaces/types/education.json"),
    source!("spaces/types/healthcare.json"),
    source!("spaces/types/hospitality.json"),
    source!("spaces/types/retail.json"),
    source!("templates/house-2bed.json"),
    source!("templates/house-3bed.json"),
    source!("templates/house-4bed.json"),
    source!("templates/apartment-1bed.json"),
    source!("templates/apartment-2bed.json"),
    source!("templates/apartment-3bed.json"),
    source!("templates/apartment-4bed.json"),
    source!("templates/office-floor.json"),
    source!("templates/school-block.json"),
    source!("templates/clinic.json"),
];

/// A module of kinds: one discipline, kept in one file.
#[derive(Debug, Clone)]
pub struct Module {
    /// Identifier, such as `structure`; the file is `kinds/<id>.json`.
    pub id: String,
    /// English label.
    pub label: String,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct KindFile {
    module: String,
    label: String,
    kinds: Vec<KindDef>,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct MinimumsFile {
    about: String,
    minimums: Vec<SpaceMinimum>,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct AdjacencyFile {
    adjacency: Vec<Adjacency>,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct TypesFile {
    #[serde(rename = "use")]
    use_: String,
    types: Vec<SpaceType>,
}

/// Reads the catalogue from its sources. An error names the file and what is wrong in it.
///
/// # Errors
/// `core.catalogue.unreadable_file`: a file that does not read, or a kind module or type file
/// whose own name disagrees with its contents. `core.catalogue.invalid`: a property with a name
/// for something that is not one of its values (D-127 item 7).
pub fn read(sources: &[(&str, &str)]) -> Result<Catalogue, CatalogueError> {
    let c = read_files(sources)
        .map_err(|m| CatalogueError::new("core.catalogue.unreadable_file", m))?;
    for p in &c.properties {
        let values = p.values.as_deref().unwrap_or_default();
        if let Some(k) = p
            .labels
            .iter()
            .flat_map(BTreeMap::keys)
            .find(|k| !values.contains(k))
        {
            return Err(CatalogueError::new(
                "core.catalogue.invalid",
                format!(
                    "{} has a name for {k}, which is not one of its values",
                    p.label
                ),
            ));
        }
        if let Some(r) = p
            .retired_values
            .iter()
            .flatten()
            .find(|r| values.contains(r))
        {
            return Err(CatalogueError::new(
                "core.catalogue.invalid",
                format!(
                    "{} offers {r} and also lists it as no longer offered",
                    p.label
                ),
            ));
        }
    }
    Ok(c)
}

fn read_files(sources: &[(&str, &str)]) -> Result<Catalogue, String> {
    fn parse<T: serde::de::DeserializeOwned>(name: &str, text: &str) -> Result<T, String> {
        serde_json::from_str(text).map_err(|e| format!("{name}: {e}"))
    }
    let mut head: Option<Head> = None;
    let mut properties = Vec::new();
    let (mut modules, mut kinds) = (Vec::new(), Vec::new());
    let (mut about, mut minimums, mut adjacency, mut types) =
        (String::new(), Vec::new(), Vec::new(), Vec::new());
    for (name, text) in sources {
        match *name {
            "catalogue.json" => head = Some(parse(name, text)?),
            "properties.json" => properties = parse(name, text)?,
            "spaces/minimums.json" => {
                let f: MinimumsFile = parse(name, text)?;
                about = f.about;
                minimums = f.minimums;
            }
            "spaces/adjacency.json" => adjacency = parse::<AdjacencyFile>(name, text)?.adjacency,
            _ if name.starts_with("kinds/") => {
                let f: KindFile = parse(name, text)?;
                if *name != format!("kinds/{}.json", f.module) {
                    return Err(format!("{name}: holds module {}", f.module));
                }
                for mut k in f.kinds {
                    k.module.clone_from(&f.module);
                    kinds.push(k);
                }
                modules.push(Module {
                    id: f.module,
                    label: f.label,
                });
            }
            _ if name.starts_with("spaces/types/") => {
                let f: TypesFile = parse(name, text)?;
                if *name != format!("spaces/types/{}.json", f.use_) {
                    return Err(format!("{name}: holds use {}", f.use_));
                }
                if let Some(t) = f.types.iter().find(|t| t.use_ != f.use_) {
                    return Err(format!("{name}: {} is of use {}", t.id, t.use_));
                }
                types.extend(f.types);
            }
            // Programme templates are read by `data.templates` (B0.12, `crate::templates`).
            _ if name.starts_with("templates/") => {}
            _ => return Err(format!("{name}: not a catalogue file")),
        }
    }
    let head = head.ok_or("catalogue.json is missing")?;
    Ok(Catalogue {
        catalogue_version: head.catalogue_version,
        about: head.about,
        stages: head.stages,
        units: head.units,
        milestones: head.milestones,
        properties,
        modules,
        kinds,
        spaces: Spaces {
            about,
            minimums,
            types,
            adjacency,
        },
    })
}

/// An `InvalidArgument` error carrying the catalogue's own code, such as
/// `core.catalogue.wrong_type`.
fn invalid(code: &'static str, message: String) -> ModelError {
    ModelError::new(ErrorCode::InvalidArgument, message).with_module_code(code)
}

impl Catalogue {
    /// The property `id`.
    #[must_use]
    pub fn property(&self, id: &str) -> Option<&PropertyDef> {
        self.properties.iter().find(|p| p.id == id)
    }

    /// The kind `kind`.
    #[must_use]
    pub fn kind(&self, kind: &str) -> Option<&KindDef> {
        self.kinds.iter().find(|k| k.kind == kind)
    }

    /// The space type `id`.
    #[must_use]
    pub fn space_type(&self, id: &str) -> Option<&SpaceType> {
        self.spaces.types.iter().find(|t| t.id == id)
    }

    /// The position of `stage`, lowest first.
    #[must_use]
    pub fn stage_index(&self, stage: &str) -> Option<usize> {
        self.stages.iter().position(|s| s == stage)
    }

    /// The properties of `kind` required at `stage`, without any variant: those required from
    /// it or any lower stage.
    pub fn required<'a>(&'a self, kind: &str, stage: &str) -> impl Iterator<Item = &'a str> {
        self.required_for(kind, stage, |_| None).into_iter()
    }

    /// The properties of `kind` required at `stage`, given the element's values: `value_of`
    /// returns the value of a `choice` or `family` property, such as `arc.family`. A variant
    /// whose condition holds adds its properties, or brings one to an earlier stage.
    pub fn required_for<'a>(
        &'a self,
        kind: &str,
        stage: &str,
        value_of: impl Fn(&str) -> Option<String>,
    ) -> Vec<&'a str> {
        let (Some(k), Some(at)) = (self.kind(kind), self.stage_index(stage)) else {
            return Vec::new();
        };
        let mut uses: Vec<&PropertyUse> = k.properties.iter().collect();
        for v in &k.variants {
            if value_of(&v.when.property).is_some_and(|x| v.when.values.contains(&x)) {
                uses.extend(&v.properties);
            }
        }
        let mut out: Vec<&str> = Vec::new();
        for u in uses {
            let from = u.required_from.as_deref().and_then(|s| self.stage_index(s));
            if from.is_some_and(|f| f <= at) && !out.contains(&u.id.as_str()) {
                out.push(&u.id);
            }
        }
        out
    }

    /// Checks one value for property `id` of `kind`. `null` clears it. Refused: an unknown
    /// property, one the kind does not use, a computed one, a wrong type, a value not in the
    /// list, or an impossible value. A value outside the usual range is kept (D-100).
    ///
    /// # Errors
    /// `invalid_argument`, naming the property and what is wrong.
    pub fn check_value(&self, kind: &str, id: &str, v: &Value) -> Result<(), ModelError> {
        let def = self.property(id).ok_or_else(|| {
            invalid(
                "core.catalogue.unknown_property",
                format!("{id} is not a property in the catalogue"),
            )
        })?;
        let k = self.kind(kind).ok_or_else(|| {
            invalid(
                "core.catalogue.not_applicable",
                format!("{kind} is not a kind in the catalogue"),
            )
        })?;
        if !k.uses(id) {
            return Err(invalid(
                "core.catalogue.not_applicable",
                format!("{id} does not apply to a {kind}"),
            ));
        }
        if def.source == "computed" {
            return Err(invalid(
                "core.catalogue.computed",
                format!(
                    "{} ({id}) is computed by the application and cannot be typed; change the shape instead",
                    def.label
                ),
            ));
        }
        self.check_typed(def, k, v)
    }

    /// Checks one value against a property definition `def` as kind `k` uses it: its type,
    /// its list and what is possible (D-100). Used for catalogue properties and for a project's own
    /// properties (D-088). `null` clears it.
    ///
    /// # Errors
    /// `core.catalogue.wrong_type` or `core.catalogue.out_of_range`, naming the property.
    pub fn check_typed(&self, def: &PropertyDef, k: &KindDef, v: &Value) -> Result<(), ModelError> {
        let (id, kind) = (def.id.as_str(), k.kind.as_str());
        if v.is_null() {
            return Ok(());
        }
        let label = &def.label;
        let ok_type = match def.data_type.as_str() {
            "bool" => v.is_boolean(),
            "int" => v.is_i64() || v.is_u64(),
            "number" => v.as_f64().is_some_and(f64::is_finite),
            "text" | "ref" => v
                .as_str()
                .is_some_and(|s| !s.trim().is_empty() && s.len() <= 1000),
            "choice" => v.as_str().is_some_and(|s| {
                def.values
                    .iter()
                    .chain(&def.retired_values)
                    .flatten()
                    .any(|x| x == s)
            }),
            "family" => v
                .as_str()
                .is_some_and(|s| k.families.iter().any(|f| f.id == s)),
            "number_list" => v.as_array().is_some_and(|xs| {
                !xs.is_empty()
                    && xs.len() <= 500
                    && xs.iter().all(|x| {
                        x.as_f64().is_some_and(|x| {
                            x.is_finite()
                                && def.min.is_none_or(|m| x >= m)
                                && def.max.is_none_or(|m| x <= m)
                        })
                    })
            }),
            "space_type" => v.as_str().is_some_and(|s| self.space_type(s).is_some()),
            "date" => v.as_str().is_some_and(is_date),
            _ => false,
        };
        if !ok_type {
            let want = match def.data_type.as_str() {
                "bool" => "yes or no".to_string(),
                "int" => "a whole number".to_string(),
                "number" => "a number".to_string(),
                "choice" => format!(
                    "one of {}",
                    def.values.clone().unwrap_or_default().join(", ")
                ),
                "date" => "a date as YYYY-MM-DD".to_string(),
                "family" => format!(
                    "one of the {kind} families: {}",
                    k.families
                        .iter()
                        .map(|f| f.id.as_str())
                        .collect::<Vec<_>>()
                        .join(", ")
                ),
                "space_type" => "a space type of the library".to_string(),
                "number_list" => format!(
                    "a list of numbers from {} to {}",
                    fmt(def.min),
                    fmt(def.max)
                ),
                _ => "some text".to_string(),
            };
            return Err(invalid(
                "core.catalogue.wrong_type",
                format!("{label} ({id}) must be {want}, not {v}"),
            ));
        }
        if let Some(x) = v.as_f64() {
            let unit = def
                .unit
                .as_deref()
                .map_or(String::new(), |u| format!(" {u}"));
            if def.min.is_some_and(|m| x < m) || def.max.is_some_and(|m| x > m) {
                return Err(invalid(
                    "core.catalogue.out_of_range",
                    format!(
                        "{label} ({id}) {x}{unit} cannot be; it must be {}",
                        possible(def.min, def.max, &unit)
                    ),
                ));
            }
        }
        Ok(())
    }

    /// Whether a number lies outside the property's usual range: a reference, never a limit
    /// (D-100).
    #[must_use]
    pub fn unusual(def: &PropertyDef, x: f64) -> bool {
        def.usual_min.is_some_and(|m| x < m) || def.usual_max.is_some_and(|m| x > m)
    }

    /// Notes on the catalogue that are references, not faults: a space type's size under its
    /// reference minimum (D-100). Empty when there are none.
    #[must_use]
    pub fn notes(&self) -> Vec<String> {
        let mut out = Vec::new();
        for t in &self.spaces.types {
            let Some(m) = t
                .minimum
                .as_ref()
                .and_then(|m| self.spaces.minimums.iter().find(|x| &x.id == m))
            else {
                continue;
            };
            for (size, [w, d]) in &t.presets {
                let short = w.min(*d);
                if m.area.is_some_and(|a| w * d < a - geom2d::tolerance::AREA)
                    || m.width
                        .is_some_and(|x| short < x - geom2d::tolerance::LENGTH)
                {
                    out.push(format!(
                        "space type {} {size}: {w} m by {d} m is under its reference minimum {} (a reference, not a limit)",
                        t.id, m.id
                    ));
                }
            }
        }
        out
    }

    /// Every inconsistency in the catalogue, in plain words. Empty when it is sound.
    #[must_use]
    pub fn problems(&self) -> Vec<String> {
        let mut out = Vec::new();
        let types = [
            "bool",
            "int",
            "number",
            "number_list",
            "text",
            "choice",
            "family",
            "space_type",
            "date",
            "ref",
        ];
        let mut ids = BTreeSet::new();
        for p in &self.properties {
            if !ids.insert(p.id.as_str()) {
                out.push(format!("{} is defined twice", p.id));
            }
            if !types.contains(&p.data_type.as_str()) {
                out.push(format!("{}: unknown type {}", p.id, p.data_type));
            }
            if !["instance", "type", "type_override"].contains(&p.binding.as_str()) {
                out.push(format!("{}: unknown binding {}", p.id, p.binding));
            }
            if !["entered", "computed"].contains(&p.source.as_str()) {
                out.push(format!("{}: unknown source {}", p.id, p.source));
            }
            if let Some(u) = &p.unit {
                if !self.units.contains(u) {
                    out.push(format!("{}: {u} is not an SI unit of the catalogue", p.id));
                }
                if !["int", "number", "number_list"].contains(&p.data_type.as_str()) {
                    out.push(format!("{}: a unit on a {}", p.id, p.data_type));
                }
            }
            if p.data_type == "choice" && p.values.as_ref().is_none_or(Vec::is_empty) {
                out.push(format!("{}: a choice without values", p.id));
            }
            if let (Some(a), Some(b)) = (p.min, p.max)
                && a > b
            {
                out.push(format!("{}: min {a} above max {b}", p.id));
            }
            if let Some(s) = &p.suggestion {
                if p.source == "computed" {
                    out.push(format!("{}: a suggestion on a computed property", p.id));
                } else if let Some(k) = self.kinds.iter().find(|k| k.uses(&p.id))
                    && let Err(e) = self.check_value(&k.kind, &p.id, s)
                {
                    out.push(format!(
                        "{}: its suggestion is refused: {}",
                        p.id, e.message
                    ));
                }
            }
            if let Some(ifc) = &p.ifc {
                let set = ifc.set.as_str();
                let fine = set.starts_with("Pset_")
                    || set.starts_with("Qto_")
                    || set.starts_with("Arcazar_")
                    || ["common", "attribute", "quantity", "type"].contains(&set);
                if !fine || ifc.name.is_empty() {
                    out.push(format!("{}: IFC set {set} name {}", p.id, ifc.name));
                }
            }
        }
        let mut used = BTreeSet::new();
        let mut kinds = BTreeSet::new();
        for k in &self.kinds {
            if !kinds.insert(k.kind.as_str()) {
                out.push(format!("kind {} is defined twice", k.kind));
            }
            if let Some(set) = &k.ifc_common_set
                && !set.starts_with("Pset_")
            {
                out.push(format!("{}: common set {set}", k.kind));
            }
            let placements = [
                "none", "point", "path", "outline", "hosted", "system", "datum",
            ];
            if !placements.contains(&k.placement.as_str()) {
                out.push(format!("{}: unknown placement {}", k.kind, k.placement));
            }
            let mut fams = BTreeSet::new();
            for f in &k.families {
                if !fams.insert(f.id.as_str()) {
                    out.push(format!("{}: family {} twice", k.kind, f.id));
                }
            }
            if !k.families.is_empty() && !k.properties.iter().any(|u| u.id == "arc.family") {
                out.push(format!("{}: families without arc.family", k.kind));
            }
            for v in &k.variants {
                let when = &v.when;
                let allowed: Vec<&str> = match self.property(&when.property) {
                    Some(d) if d.data_type == "family" => fams.iter().copied().collect(),
                    Some(d) if d.data_type == "choice" => {
                        d.values.iter().flatten().map(String::as_str).collect()
                    }
                    _ => Vec::new(),
                };
                if !k.properties.iter().any(|u| u.id == when.property) || allowed.is_empty() {
                    out.push(format!(
                        "{}: a variant on {}, which is not a choice or family of the kind",
                        k.kind, when.property
                    ));
                }
                for x in &when.values {
                    if !allowed.contains(&x.as_str()) {
                        out.push(format!(
                            "{}: a variant on {} = {x}, not one of its values",
                            k.kind, when.property
                        ));
                    }
                }
                for u in &v.properties {
                    used.insert(u.id.as_str());
                    if self.property(&u.id).is_none() {
                        out.push(format!("{} uses {}, which is not defined", k.kind, u.id));
                    }
                    match u.required_from.as_deref() {
                        Some(s) if self.stage_index(s).is_some() => {}
                        Some(s) => out.push(format!("{}.{}: unknown stage {s}", k.kind, u.id)),
                        None => out.push(format!(
                            "{}.{}: a variant property without a stage",
                            k.kind, u.id
                        )),
                    }
                    if u.maps_to.is_some() {
                        out.push(format!("{}.{}: maps_to in a variant", k.kind, u.id));
                    }
                }
            }
            let mut mine = BTreeSet::new();
            for u in &k.properties {
                used.insert(u.id.as_str());
                if !mine.insert(u.id.as_str()) {
                    out.push(format!("{} uses {} twice", k.kind, u.id));
                }
                let Some(def) = self.property(&u.id) else {
                    out.push(format!("{} uses {}, which is not defined", k.kind, u.id));
                    continue;
                };
                if let Some(s) = &u.required_from {
                    if self.stage_index(s).is_none() {
                        out.push(format!("{}.{}: unknown stage {s}", k.kind, u.id));
                    }
                    if !k.levels {
                        out.push(format!(
                            "{}.{}: a stage on a kind without levels",
                            k.kind, u.id
                        ));
                    }
                }
                if let Some(m) = &u.maps_to {
                    if !k.modelled {
                        out.push(format!(
                            "{}.{}: maps_to on a kind not modelled",
                            k.kind, u.id
                        ));
                    }
                    if m.starts_with("measure:") != (def.source == "computed") {
                        out.push(format!(
                            "{}.{}: maps_to {m} against source {}",
                            k.kind, u.id, def.source
                        ));
                    }
                }
            }
        }
        for p in &self.properties {
            if !used.contains(p.id.as_str()) {
                out.push(format!("{} is defined but no kind uses it", p.id));
            }
        }
        self.space_problems(&mut out);
        for (name, m) in &self.milestones {
            for (k, s) in &m.targets {
                if self.kind(k).is_none_or(|k| !k.levels) {
                    out.push(format!("{name}: {k} is not a kind with levels"));
                }
                if self.stage_index(s).is_none() {
                    out.push(format!("{name}: {k} has unknown stage {s}"));
                }
            }
        }
        out
    }
}

impl Catalogue {
    fn space_problems(&self, out: &mut Vec<String>) {
        let zones = [
            "public",
            "semi_private",
            "private",
            "service",
            "circulation",
            "outdoor",
        ];
        let categories = self
            .property("arc.space.area_category")
            .and_then(|d| d.values.clone())
            .unwrap_or_default();
        let mut ids = BTreeSet::new();
        for t in &self.spaces.types {
            let id = &t.id;
            if !ids.insert(id.as_str()) {
                out.push(format!("space type {id} is defined twice"));
            }
            if !zones.contains(&t.zone.as_str()) {
                out.push(format!("space type {id}: unknown zone {}", t.zone));
            }
            if !["required", "preferred", "none"].contains(&t.daylight.as_str()) {
                out.push(format!("space type {id}: unknown daylight {}", t.daylight));
            }
            if !["required", "preferred", "allowed"].contains(&t.column_free.as_str()) {
                out.push(format!(
                    "space type {id}: unknown column_free {}",
                    t.column_free
                ));
            }
            if !categories.contains(&t.area_category) {
                out.push(format!(
                    "space type {id}: unknown area category {}",
                    t.area_category
                ));
            }
            let hex = t.colour.strip_prefix('#').unwrap_or_default();
            if hex.len() != 6 || !hex.chars().all(|c| c.is_ascii_hexdigit()) {
                out.push(format!(
                    "space type {id}: colour {} is not #RRGGBB",
                    t.colour
                ));
            }
            let sizes: Vec<&str> = t.presets.keys().map(String::as_str).collect();
            if sizes != ["L", "M", "S"] {
                out.push(format!("space type {id}: sizes {sizes:?}, not S, M and L"));
            }
            if let Some(m) = &t.minimum
                && !self.spaces.minimums.iter().any(|x| &x.id == m)
            {
                out.push(format!("space type {id}: unknown minimum {m}"));
            }
            for (size, [w, d]) in &t.presets {
                if !(w.is_finite() && d.is_finite() && *w > 0.0 && *d > 0.0) {
                    out.push(format!("space type {id} {size}: {w} by {d}"));
                    continue;
                }
            }
        }
        for r in &self.spaces.adjacency {
            for x in [&r.a, &r.b] {
                if self.space_type(x).is_none() {
                    out.push(format!("adjacency names {x}, which is not a space type"));
                }
            }
            if !["adjacent", "near", "apart", "not_from"].contains(&r.relation.as_str()) {
                out.push(format!(
                    "adjacency {} and {}: unknown relation {}",
                    r.a, r.b, r.relation
                ));
            }
        }
    }
}

/// What is possible, in words: "at least 0 min", "from -90 to 90 deg" (D-100).
fn possible(min: Option<f64>, max: Option<f64>, unit: &str) -> String {
    match (min, max) {
        (Some(a), Some(b)) => format!("from {a} to {b}{unit}"),
        (Some(a), None) => format!("at least {a}{unit}"),
        (None, Some(b)) => format!("at most {b}{unit}"),
        (None, None) => "a number".to_string(),
    }
}

fn fmt(x: Option<f64>) -> String {
    x.map_or_else(|| "any".to_string(), |x| format!("{x}"))
}

fn is_date(s: &str) -> bool {
    let b = s.as_bytes();
    b.len() == 10
        && b[4] == b'-'
        && b[7] == b'-'
        && b.iter()
            .enumerate()
            .all(|(i, c)| i == 4 || i == 7 || c.is_ascii_digit())
}
