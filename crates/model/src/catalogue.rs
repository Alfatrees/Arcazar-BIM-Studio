//! The property catalogue (B0.11, D-070): every kind of element, every property, and the level of
//! development from which each property is required.
//!
//! The catalogue is data, kept in `crates/model/catalogue/` and built into the core. Each property
//! is defined once. Kinds list the properties they use and the stage each is required from.
//! Lengths are metres and areas square metres: every unit is SI, converted for display only.

use std::collections::{BTreeMap, BTreeSet};
use std::sync::OnceLock;

use serde::Deserialize;
use serde_json::Value;

use crate::error::{ErrorCode, ModelError};

/// One property's IFC name: a set and a property. `common` means the kind's own standard
/// `Pset_…Common`; `attribute`, `quantity` and `type` mean the entity's attribute, its quantity
/// set, and its type object.
#[derive(Debug, Clone, Deserialize)]
pub struct IfcName {
    /// The property set, or `common`, `attribute`, `quantity` or `type`.
    pub set: String,
    /// The property's name in that set.
    pub name: String,
}

/// One property, defined once.
#[derive(Debug, Clone, Deserialize)]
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
    /// Smallest allowed value, inclusive.
    pub min: Option<f64>,
    /// Largest allowed value, inclusive.
    pub max: Option<f64>,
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
#[derive(Debug, Clone, Deserialize)]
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
    /// Every kind.
    pub kinds: Vec<KindDef>,
}

const HEAD: &str = include_str!("../catalogue/catalogue.json");
const PROPERTIES: &str = include_str!("../catalogue/properties.json");
const KINDS: &str = include_str!("../catalogue/kinds.json");

/// The catalogue built into the core. Its own tests prove the data reads and is consistent.
///
/// # Panics
/// Only if the built-in data does not read, which the catalogue's tests rule out.
pub fn catalogue() -> &'static Catalogue {
    static C: OnceLock<Catalogue> = OnceLock::new();
    C.get_or_init(|| {
        #[allow(clippy::expect_used)]
        let head: Head = serde_json::from_str(HEAD).expect("catalogue.json reads");
        #[allow(clippy::expect_used)]
        let properties = serde_json::from_str(PROPERTIES).expect("properties.json reads");
        #[allow(clippy::expect_used)]
        let kinds = serde_json::from_str(KINDS).expect("kinds.json reads");
        Catalogue {
            catalogue_version: head.catalogue_version,
            about: head.about,
            stages: head.stages,
            units: head.units,
            milestones: head.milestones,
            properties,
            kinds,
        }
    })
}

fn invalid(message: String) -> ModelError {
    ModelError::new(ErrorCode::InvalidArgument, message)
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
    /// property, one the kind does not use, a computed one, a wrong type, a value outside the
    /// range or the list.
    ///
    /// # Errors
    /// `invalid_argument`, naming the property and what is wrong.
    pub fn check_value(&self, kind: &str, id: &str, v: &Value) -> Result<(), ModelError> {
        let def = self
            .property(id)
            .ok_or_else(|| invalid(format!("{id} is not a property in the catalogue")))?;
        let k = self
            .kind(kind)
            .ok_or_else(|| invalid(format!("{kind} is not a kind in the catalogue")))?;
        if !k.uses(id) {
            return Err(invalid(format!("{id} does not apply to a {kind}")));
        }
        if def.source == "computed" {
            return Err(invalid(format!(
                "{} ({id}) is computed by the application and cannot be typed; change the shape instead",
                def.label
            )));
        }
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
                    .as_ref()
                    .is_some_and(|vs| vs.iter().any(|x| x == s))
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
                "number_list" => format!(
                    "a list of numbers from {} to {}",
                    fmt(def.min),
                    fmt(def.max)
                ),
                _ => "some text".to_string(),
            };
            return Err(invalid(format!("{label} ({id}) must be {want}, not {v}")));
        }
        if let Some(x) = v.as_f64() {
            let unit = def
                .unit
                .as_deref()
                .map_or(String::new(), |u| format!(" {u}"));
            if def.min.is_some_and(|m| x < m) || def.max.is_some_and(|m| x > m) {
                return Err(invalid(format!(
                    "{label} ({id}) {x}{unit} must be from {} to {}{unit}",
                    fmt(def.min),
                    fmt(def.max)
                )));
            }
        }
        Ok(())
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
