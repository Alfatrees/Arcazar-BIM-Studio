//! What a person sees and types in the Properties panel (B0.11 module D1, D-097): an
//! element's properties with their labels and values shown in the project's units, and a
//! typed answer read back by its property's type. The screen does no number work: every
//! length and area passes through `core.units` with the project's unit choice.

use serde_json::{Value, json};
use units::{Context, Quantity, UnitChoice};

use crate::catalogue::PropertyDef;
use crate::error::{ErrorCode, ModelError};
use crate::object::Model;
use crate::property::{PropertyReading, project_def};

/// One property of an element as the panel shows it.
#[derive(Debug, Clone, PartialEq, serde::Serialize, serde::Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct ShownProperty {
    /// The property's identifier, such as `arc.width`.
    pub property: String,
    /// Its English label.
    pub label: String,
    /// Its value as a person reads it, in the project's units; empty when there is none.
    pub text: String,
    /// `bool`, `int`, `number`, `number_list`, `text`, `choice`, `family`, `date` or `ref`.
    pub data_type: String,
    /// The allowed values of a `choice`.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub choices: Option<Vec<String>>,
    /// The names of a `choice`'s values, in the order of `choices`, when the catalogue gives
    /// them ("A Residential" for "A"); a value without a name is named by itself (B0.18 R28).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub choice_labels: Option<Vec<String>>,
    /// True when an agent gave the value and no person has confirmed it.
    pub proposed: bool,
    /// True when the core computes the value.
    pub computed: bool,
    /// A note when the value is outside its usual range: a reference, never a limit (D-100).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub note: Option<String>,
}

fn unreadable(message: impl Into<String>) -> ModelError {
    ModelError::new(ErrorCode::InvalidArgument, message)
        .with_module_code("core.model.unreadable_answer")
}

fn unknown(id: &str) -> ModelError {
    ModelError::new(
        ErrorCode::InvalidArgument,
        format!("{id} is not a property of this project"),
    )
    .with_module_code("core.catalogue.unknown_property")
}

/// The definition of property `id`: the catalogue's, or the project's own (`prj.`).
///
/// # Errors
///
/// `core.catalogue.unknown_property` when neither defines it.
pub(crate) fn definition(m: &Model, id: &str) -> Result<PropertyDef, ModelError> {
    if id.starts_with("prj.") {
        return project_def(m, id).ok_or_else(|| unknown(id));
    }
    m.catalogue()
        .property(id)
        .cloned()
        .ok_or_else(|| unknown(id))
}

/// The quantity a number of unit `unit` is shown and read as, if it is a length or an area.
fn quantity(unit: Option<&str>) -> Option<Quantity> {
    match unit {
        Some("m") => Some(Quantity::Length),
        Some("m2") => Some(Quantity::Area),
        _ => None,
    }
}

/// A length or an area as text; one that cannot be shown in the project's units is shown in
/// SI, marked (D-090 item 6).
#[must_use]
pub fn show(value: f64, q: Quantity, context: Context, u: &UnitChoice) -> String {
    units::format(value, q, u, context).unwrap_or_else(|_| {
        let unit = if q == Quantity::Length { "m" } else { "m²" };
        format!("{value} {unit} (SI)")
    })
}

/// A plain number without its float noise: 3 not 3.0, 0.5 as 0.5.
fn plain(n: f64) -> String {
    let t = format!("{n}");
    t.strip_suffix(".0").map_or(t.clone(), str::to_string)
}

/// The turn of a grid: stored in radians, though every catalogue gives its unit as `deg`. It
/// is shown and typed in degrees by its identifier, so that a project pinned to an older
/// catalogue reads right too (B0.26 R2).
const GRID_TURN: &str = "arc.grid.rotation";

/// Degrees within half a turn: over -180, up to 180.
fn half_turn(degrees: f64) -> f64 {
    degrees - 360.0 * ((degrees - 180.0) / 360.0).ceil()
}

/// A stored number of property `id` in the unit it is shown in: a grid's turn in degrees, to
/// a millionth, which hides the noise of the conversion; any other as it is.
fn in_shown_unit(id: &str, x: f64) -> f64 {
    if id == GRID_TURN {
        half_turn((x.to_degrees() * 1e6).round() / 1e6)
    } else {
        x
    }
}

/// The value `now` of property `id` in a message: a grid's turn in degrees, text without
/// quotes, `empty` for none, any other as stored.
pub(crate) fn in_words(id: &str, now: &Value) -> String {
    match now {
        Value::Null => "empty".to_string(),
        Value::String(s) => s.clone(),
        Value::Number(n) if id == GRID_TURN => n.as_f64().map_or_else(
            || n.to_string(),
            |x| format!("{} deg", plain(in_shown_unit(id, x))),
        ),
        other => other.to_string(),
    }
}

/// A stored value as text. Lengths are shown as in a field being edited (one digit more,
/// D-090 item 2); areas to 0.01 of their unit.
fn text_of(def: &PropertyDef, v: &Value, u: &UnitChoice) -> String {
    match v {
        Value::Null => String::new(),
        Value::Bool(b) => if *b { "Yes" } else { "No" }.to_string(),
        Value::Number(n) => {
            let x = in_shown_unit(&def.id, n.as_f64().unwrap_or(f64::NAN));
            match quantity(def.unit.as_deref()) {
                Some(Quantity::Length) => show(x, Quantity::Length, Context::Field, u),
                Some(q) => show(x, q, Context::Drawing, u),
                None => match &def.unit {
                    Some(unit) => format!("{} {unit}", plain(x)),
                    None => plain(x),
                },
            }
        }
        Value::String(s) => s.clone(),
        Value::Array(items) => items
            .iter()
            .map(|i| i.as_f64().map_or_else(|| i.to_string(), plain))
            .collect::<Vec<_>>()
            .join("; "),
        Value::Object(_) => v.to_string(),
    }
}

/// The element's properties as the panel shows them, in the order the catalogue lists them.
///
/// # Errors
///
/// `core.catalogue.unknown_property` if a reading names a property no longer defined.
pub(crate) fn shown(
    m: &Model,
    readings: Vec<PropertyReading>,
    u: &UnitChoice,
) -> Result<Vec<ShownProperty>, ModelError> {
    readings
        .into_iter()
        .map(|r| {
            let def = definition(m, &r.id)?;
            Ok(ShownProperty {
                note: note_of(&def, &r.value, u),
                text: text_of(&def, &r.value, u),
                proposed: r.given.as_ref().is_some_and(|g| g.proposed),
                computed: r.computed,
                choices: (def.data_type == "choice")
                    .then(|| def.values.clone().unwrap_or_default()),
                choice_labels: def
                    .labels
                    .as_ref()
                    .filter(|_| def.data_type == "choice")
                    .map(|names| {
                        def.values
                            .iter()
                            .flatten()
                            .map(|v| names.get(v).unwrap_or(v).clone())
                            .collect()
                    }),
                data_type: def.data_type,
                label: def.label,
                property: r.id,
            })
        })
        .collect()
}

/// The note for a value outside its usual range, with the bounds in the project's units:
/// "Outside the usual range, 0 to 480 min. A reference, not a limit." (D-100).
fn note_of(def: &PropertyDef, v: &Value, u: &UnitChoice) -> Option<String> {
    let x = v.as_f64()?;
    if !crate::catalogue::Catalogue::unusual(def, x) {
        return None;
    }
    // Bounds as on a drawing: a length to its drawing precision, not a field's.
    let shown = |b: f64| match quantity(def.unit.as_deref()) {
        Some(Quantity::Length) => show(b, Quantity::Length, Context::Drawing, u),
        _ => text_of(def, &json!(b), u),
    };
    let range = match (def.usual_min, def.usual_max) {
        (Some(a), Some(b)) => {
            let (a, b) = (shown(a), shown(b));
            // "0 min to 480 min" reads as "0 to 480 min" when both end in the same unit.
            let a = match b.rsplit_once(' ') {
                Some((_, unit)) if a.ends_with(&format!(" {unit}")) => {
                    a[..a.len() - unit.len() - 1].to_string()
                }
                _ => a,
            };
            format!("Outside the usual range, {a} to {b}")
        }
        (Some(a), None) => format!("Under the usual least, {}", shown(a)),
        (None, Some(b)) => format!("Over the usual most, {}", shown(b)),
        (None, None) => return None,
    };
    Some(format!("{range}. A reference, not a limit."))
}

/// "A, B or C".
fn either(items: &[String]) -> String {
    match items.split_last() {
        None => String::new(),
        Some((last, [])) => last.clone(),
        Some((last, rest)) => format!("{} or {last}", rest.join(", ")),
    }
}

fn number(text: &str, label: &str) -> Result<f64, ModelError> {
    text.replace(',', "")
        .parse::<f64>()
        .ok()
        .filter(|x| x.is_finite())
        .ok_or_else(|| unreadable(format!("{label}: \"{text}\" is not a number.")))
}

/// Reads the text a person typed for property `def` into the value a command carries, in SI.
/// Empty text clears the value. A length or an area is read in the project's units; any other
/// number with or without the unit it is shown with; a grid's turn in degrees.
///
/// # Errors
///
/// `core.model.unreadable_answer`, or `core.units.unreadable` for a length or an area, with
/// what to type instead.
pub(crate) fn read(def: &PropertyDef, text: &str, u: &UnitChoice) -> Result<Value, ModelError> {
    let t = text.trim();
    if t.is_empty() {
        return Ok(Value::Null);
    }
    let label = &def.label;
    match def.data_type.as_str() {
        "bool" => match t.to_lowercase().as_str() {
            "yes" | "y" | "true" => Ok(json!(true)),
            "no" | "n" | "false" => Ok(json!(false)),
            _ => Err(unreadable(format!("{label}: answer yes or no."))),
        },
        "int" => t
            .replace(',', "")
            .parse::<i64>()
            .map(|n| json!(n))
            .map_err(|_| unreadable(format!("{label}: type a whole number, such as 3."))),
        "number" => match quantity(def.unit.as_deref()) {
            Some(q) => units::parse(t, q, u).map(|x| json!(x)).map_err(|e| {
                ModelError::new(
                    ErrorCode::InvalidArgument,
                    format!("{label}: {}", e.message),
                )
                .with_module_code(e.code)
            }),
            None => {
                let unit = def.unit.as_deref().unwrap_or("");
                let bare = t.strip_suffix(unit).unwrap_or(t);
                let bare = match unit {
                    "deg" => bare.strip_suffix('°').unwrap_or(bare),
                    _ => bare,
                };
                let x = number(bare.trim_end(), label)?;
                Ok(json!(if def.id == GRID_TURN {
                    half_turn(x).to_radians()
                } else {
                    x
                }))
            }
        },
        "number_list" => t
            .split(';')
            .map(|part| number(part.trim(), label))
            .collect::<Result<Vec<_>, _>>()
            .map(|xs| json!(xs)),
        "choice" => {
            let values = def.values.clone().unwrap_or_default();
            values
                .iter()
                .find(|v| v.eq_ignore_ascii_case(t))
                .map(|v| json!(v))
                .ok_or_else(|| unreadable(format!("{label}: answer {}.", either(&values))))
        }
        _ => Ok(json!(t)),
    }
}
