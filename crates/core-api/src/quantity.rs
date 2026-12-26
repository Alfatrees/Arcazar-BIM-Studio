//! `read_quantity` (B0.5 review, finding 4): a length or an area typed in a field, read by
//! the core. The field shows numbers formatted (`1,234.56 m²`, `12,500.00 mm`); the text is
//! read as it is shown, with its thousands separators and its unit, or refused in words a
//! person can act on. The screen reads no number itself.
//!
//! Units: 1 mm = 0.001 m, 1 cm = 0.01 m, 1 ft = 0.3048 m exactly (international foot),
//! so 1 ft² = 0.092 903 04 m² and 1 mm² = 0.000 001 m².

use model::{ErrorCode, ModelError, Units};

use crate::shapes::{PlainNumber, QuantityAnswer, QuantityKind, QuantityRequest};
use crate::{read, respond};

/// Metres in one international foot.
const FOOT: f64 = 0.3048;

fn invalid(message: impl Into<String>) -> ModelError {
    ModelError::new(ErrorCode::InvalidArgument, message)
}

/// `read_quantity`: [`QuantityRequest`] → [`QuantityAnswer`]: the value in metres or square
/// metres. Errors `InvalidArgument`, with a plain message, for empty text, text that is not
/// a number, commas out of place, a unit of the other kind or an unknown unit, and a number
/// too large to hold.
#[must_use]
pub fn read_quantity(request: &str) -> String {
    respond(read::<QuantityRequest>("read_quantity", request).and_then(|r| quantity(&r)))
}

fn quantity(r: &QuantityRequest) -> Result<QuantityAnswer, ModelError> {
    let text = r.text.trim();
    if text.is_empty() {
        return Err(invalid("Type a number, such as 12.5."));
    }
    let (number, unit) = split(text);
    if number.is_empty() || !number.chars().any(|c| c.is_ascii_digit()) {
        return Err(invalid(format!("\"{text}\" is not a number.")));
    }
    let plain = without_commas(text, number)?;
    let n: f64 = plain
        .parse()
        .map_err(|_| invalid(format!("\"{text}\" is not a number.")))?;
    let factor = factor(text, &unit, r.kind, r.display_units)?;
    let value = n * factor;
    if !value.is_finite() {
        return Err(invalid(format!("\"{text}\" is too large.")));
    }
    Ok(QuantityAnswer { value })
}

/// A whole number or an angle as a person typed it (B0.27 R16): nothing may stand behind it but
/// the sign of a degree.
pub(crate) fn plain_number(text: &str, kind: PlainNumber) -> Result<f64, ModelError> {
    let text = text.trim();
    let (number, unit) = split(text);
    let read = || without_commas(text, number).ok()?.parse::<f64>().ok();
    let found = read().filter(|n| n.is_finite());
    match (kind, found, unit.as_str()) {
        (PlainNumber::Count, Some(n), "") if n.fract() == 0.0 => Ok(n),
        (PlainNumber::Angle, Some(n), "" | "°" | "deg" | "degrees") => Ok(n.to_radians()),
        (PlainNumber::Count, ..) => Err(invalid(format!(
            "\"{text}\" is not a whole number. Type one, such as 3."
        ))),
        (PlainNumber::Angle, ..) => Err(invalid(format!(
            "\"{text}\" is not an angle. Type degrees, such as 45."
        ))),
    }
}

/// The number at the start of the text, and the rest (the unit) lower-cased, with `²` as
/// `2` and no spaces.
fn split(text: &str) -> (&str, String) {
    let bytes = text.as_bytes();
    let mut end = 0;
    while end < bytes.len() {
        let c = bytes[end];
        let exponent = (c == b'e' || c == b'E')
            && end > 0
            && bytes
                .get(end + 1)
                .is_some_and(|n| n.is_ascii_digit() || *n == b'+' || *n == b'-');
        let sign_after_e =
            (c == b'+' || c == b'-') && end > 0 && matches!(bytes[end - 1], b'e' | b'E');
        let leading_sign = (c == b'+' || c == b'-') && end == 0;
        if c.is_ascii_digit() || c == b',' || c == b'.' || exponent || sign_after_e || leading_sign
        {
            end += 1;
        } else {
            break;
        }
    }
    let unit: String = text[end..]
        .chars()
        .filter(|c| !c.is_whitespace())
        .flat_map(char::to_lowercase)
        .map(|c| if c == '²' { '2' } else { c })
        .collect();
    (&text[..end], unit)
}

/// The number with its thousands separators taken out, if they are where international
/// (1,234,567) or Indian (12,34,567) grouping puts them.
fn without_commas(text: &str, number: &str) -> Result<String, ModelError> {
    if !number.contains(',') {
        return Ok(number.to_string());
    }
    let (sign, rest) = match number.strip_prefix(['+', '-']) {
        Some(r) => (&number[..1], r),
        None => ("", number),
    };
    let (whole, fraction) = rest.split_once('.').unwrap_or((rest, ""));
    let groups: Vec<&str> = whole.split(',').collect();
    let digits = |g: &str| g.chars().all(|c| c.is_ascii_digit());
    let international = groups.iter().all(|g| digits(g))
        && (1..=3).contains(&groups[0].len())
        && groups[1..].iter().all(|g| g.len() == 3);
    let indian = groups.iter().all(|g| digits(g))
        && groups.len() >= 2
        && (1..=2).contains(&groups[0].len())
        && groups[1..groups.len() - 1].iter().all(|g| g.len() == 2)
        && groups[groups.len() - 1].len() == 3;
    if fraction.contains(',') || !(international || indian) {
        return Err(invalid(format!(
            "The commas in \"{text}\" are not where thousands are separated. Type the number \
             without commas, such as 1500."
        )));
    }
    let point = if rest.contains('.') { "." } else { "" };
    Ok(format!("{sign}{}{point}{fraction}", groups.concat()))
}

/// What one typed unit is worth in metres or square metres.
fn factor(text: &str, unit: &str, kind: QuantityKind, display: Units) -> Result<f64, ModelError> {
    let length = match unit {
        "" => Some(match display {
            Units::Metres => 1.0,
            Units::Millimetres => 0.001,
            Units::Centimetres => 0.01,
            Units::Feet | Units::FeetInches => FOOT,
        }),
        "m" => Some(1.0),
        "mm" => Some(0.001),
        "cm" => Some(0.01),
        "ft" | "'" | "feet" | "foot" => Some(FOOT),
        _ => None,
    };
    let area = match unit {
        "" => Some(if matches!(display, Units::Feet | Units::FeetInches) {
            FOOT * FOOT
        } else {
            1.0
        }),
        "m2" | "sqm" => Some(1.0),
        "mm2" => Some(0.000_001),
        "ft2" | "sqft" => Some(FOOT * FOOT),
        _ => None,
    };
    match (kind, length, area) {
        (QuantityKind::Length, Some(f), _) | (QuantityKind::Area, _, Some(f)) => Ok(f),
        (QuantityKind::Length, None, Some(_)) => Err(invalid(format!(
            "\"{text}\" is an area; this field takes a length, such as 12.5 m."
        ))),
        (QuantityKind::Area, Some(_), None) => Err(invalid(format!(
            "\"{text}\" is a length; this field takes an area, such as 200 m²."
        ))),
        _ => Err(invalid(format!(
            "\"{unit}\" is not a unit this field reads. Use m, mm or ft for lengths, and m² or \
             ft² for areas."
        ))),
    }
}

// The project's units, shown and read at once (B0.18, D-127 item 4) ------------------------

/// A name the screen sent (`"length"`, `"drawing"`), or a bad request naming it.
fn named<T: serde::de::DeserializeOwned>(what: &str, name: &str) -> Result<T, ModelError> {
    serde_json::from_value(serde_json::Value::String(name.to_string())).map_err(|e| {
        ModelError::new(ErrorCode::InvalidArgument, format!("{what}: {e}"))
            .with_module_code(crate::BAD_REQUEST)
    })
}

fn units_error(e: units::UnitsError) -> ModelError {
    ModelError::new(ErrorCode::InvalidArgument, e.message).with_module_code(e.code)
}

/// `formatQuantity`: `value` (metres or square metres) as text in the project's units,
/// through `core.units`: `{"ok": "12′-6 1/2″"}`. `quantity` is `length`, `area` or
/// `plot_area`; `units` is the JSON of a `UnitChoice`; `context` is `drawing` or `field`.
/// Errors: `core.api.bad_request` for a name or a `UnitChoice` that cannot be read;
/// `core.units.not_a_number` for a value that cannot be shown.
#[must_use]
pub fn format_quantity(value: f64, quantity: &str, units: &str, context: &str) -> String {
    respond(formatted(value, quantity, units, context))
}

fn formatted(value: f64, quantity: &str, units: &str, context: &str) -> Result<String, ModelError> {
    let q: units::Quantity = named("quantity", quantity)?;
    let c: units::Context = named("context", context)?;
    let u: units::UnitChoice = read("units", units)?;
    units::format(value, q, &u, c).map_err(units_error)
}

/// `parseQuantity`: `text` typed in a field, read in the project's units through
/// `core.units`: `{"ok": QuantityAnswer}` in metres or square metres. `quantity` and `units`
/// as for [`format_quantity`]. Errors: `core.api.bad_request` as there;
/// `core.units.unreadable`, in words, for text that does not read.
#[must_use]
pub fn parse_quantity(text: &str, quantity: &str, units: &str) -> String {
    respond(parsed(text, quantity, units))
}

fn parsed(text: &str, quantity: &str, units: &str) -> Result<QuantityAnswer, ModelError> {
    let q: units::Quantity = named("quantity", quantity)?;
    let u: units::UnitChoice = read("units", units)?;
    let value = units::parse(text, q, &u).map_err(units_error)?;
    Ok(QuantityAnswer { value })
}

/// `inUnits`: a sentence of the core with its lengths and areas in the project's units, through
/// `core.units` (D-182): `{"ok": "53.82 ft² against 102.26 ft²"}`. `units` as for
/// [`format_quantity`]. Errors: `core.api.bad_request` for a `UnitChoice` that cannot be read.
#[must_use]
pub fn in_units(text: &str, units: &str) -> String {
    respond(read::<units::UnitChoice>("units", units).map(|u| units::in_units(text, &u)))
}
