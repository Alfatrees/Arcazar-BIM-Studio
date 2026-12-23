//! Showing and reading every length and area in the project's units (B0.11 module F,
//! `core.units`; D-071, D-090). The core stores SI (metres, square metres); every value shown
//! or typed passes through [`format`] and [`parse`], here and nowhere else, so the figure on
//! the screen and the stored figure never disagree.
//!
//! Conversion factors are exact by definition (D-071 item 4): 1 ft = 0.3048 m,
//! 1 in = 0.0254 m, 1 yd² = 0.836 127 36 m², 1 acre = 4046.856 422 4 m², 1 ha = 10 000 m².
//! Nothing here reads a clock or panics on any input.

use serde::{Deserialize, Serialize};

/// Metres in one international foot.
pub const FOOT: f64 = 0.3048;
/// Metres in one inch.
pub const INCH: f64 = 0.0254;
/// Square metres in one square yard.
pub const SQUARE_YARD: f64 = 0.836_127_36;
/// Square metres in one acre.
pub const ACRE: f64 = 4_046.856_422_4;
/// Square metres in one hectare.
pub const HECTARE: f64 = 10_000.0;

/// The unit lengths are shown and typed in.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub enum LengthUnit {
    /// Metres, two decimals on drawings.
    #[serde(rename = "m")]
    M,
    /// Millimetres, whole on drawings.
    #[serde(rename = "mm")]
    Mm,
    /// Centimetres, one decimal on drawings.
    #[serde(rename = "cm")]
    Cm,
    /// Feet and inches, 12′-6 1/2″, to the project's fraction of an inch, 1/8 at the finest.
    #[serde(rename = "ft_in")]
    FtIn,
    /// Decimal feet, two decimals on drawings.
    #[serde(rename = "ft")]
    Ft,
}

/// The unit areas are shown and typed in.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub enum AreaUnit {
    /// Square metres.
    #[serde(rename = "m2")]
    M2,
    /// Square feet.
    #[serde(rename = "ft2")]
    Ft2,
    /// Square yards (plots).
    #[serde(rename = "yd2")]
    Yd2,
    /// Acres (plots).
    #[serde(rename = "acre")]
    Acre,
    /// Hectares (plots).
    #[serde(rename = "ha")]
    Ha,
}

impl AreaUnit {
    /// The unit by its catalogue name: `m2`, `ft2`, `yd2`, `acre` or `ha`.
    #[must_use]
    pub fn from_name(name: &str) -> Option<Self> {
        Some(match name {
            "m2" => Self::M2,
            "ft2" => Self::Ft2,
            "yd2" => Self::Yd2,
            "acre" => Self::Acre,
            "ha" => Self::Ha,
            _ => return None,
        })
    }

    fn factor(self) -> f64 {
        match self {
            Self::M2 => 1.0,
            Self::Ft2 => FOOT * FOOT,
            Self::Yd2 => SQUARE_YARD,
            Self::Acre => ACRE,
            Self::Ha => HECTARE,
        }
    }

    fn symbol(self) -> &'static str {
        match self {
            Self::M2 => "m²",
            Self::Ft2 => "ft²",
            Self::Yd2 => "yd²",
            Self::Acre => "ac",
            Self::Ha => "ha",
        }
    }
}

/// How digits are grouped.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
// Named apart from the model's own `Grouping` in the boundary's generated types (B0.18).
#[cfg_attr(feature = "schema", schemars(rename = "UnitGrouping"))]
#[serde(rename_all = "lowercase")]
pub enum Grouping {
    /// 1,234,567.
    International,
    /// 12,34,567.
    Indian,
}

/// The project's choice of units (D-071), read from the model.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct UnitChoice {
    /// Lengths.
    pub length: LengthUnit,
    /// Areas of rooms and buildings.
    pub area: AreaUnit,
    /// The plot's area.
    pub plot_area: AreaUnit,
    /// Feet and inches are rounded to 1/`inch_fraction` inch: 1, 2, 4 or 8. Any other value,
    /// among them a saved 16, is shown to 1/8 (D-125 item 1).
    pub inch_fraction: u32,
    /// How digits are grouped.
    pub grouping: Grouping,
}

/// What a value is.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "snake_case")]
pub enum Quantity {
    /// A length, metres.
    Length,
    /// An area of a room or a building, square metres.
    Area,
    /// The plot's area, square metres.
    PlotArea,
    /// A ratio such as the floor area ratio, two decimals, no unit (B0.8).
    Ratio,
    /// A share shown as a percentage, one decimal: 0.1667 is "16.7%" (B0.8).
    Percent,
    /// An amount in rupees, two decimals, with ₹ (B0.8).
    Rupees,
    /// Rupees for each square metre, such as a circle rate; shown and typed for each unit of
    /// the project's area, "₹929.03/ft²" (D-182).
    RupeesPerArea,
}

/// Where a value is shown.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "snake_case")]
pub enum Context {
    /// On a drawing or a label: the precision of D-071 item 3.
    Drawing,
    /// In a field being edited: one more digit; feet and inches and square feet as on a
    /// drawing (D-125 item 1).
    Field,
}

/// A refusal: the module's code and a message a person can act on.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct UnitsError {
    /// `core.units.unreadable` or `core.units.not_a_number`.
    pub code: &'static str,
    /// What is wrong, in plain words.
    pub message: String,
}

fn unreadable(message: impl Into<String>) -> UnitsError {
    UnitsError {
        code: "core.units.unreadable",
        message: message.into(),
    }
}

// Showing --------------------------------------------------------------------------------

/// `value_si` (metres or square metres) as text in the project's units: "12.50 m",
/// "12′-6 1/2″", "1,345.49 ft²".
///
/// # Errors
///
/// `core.units.not_a_number` "This value cannot be shown." for NaN, an infinity, or a length
/// too large to count in inches exactly; the caller shows it in SI, marked.
pub fn format(
    value_si: f64,
    q: Quantity,
    u: &UnitChoice,
    c: Context,
) -> Result<String, UnitsError> {
    let cannot = || UnitsError {
        code: "core.units.not_a_number",
        message: "This value cannot be shown.".into(),
    };
    if !value_si.is_finite() {
        return Err(cannot());
    }
    let field = c == Context::Field;
    let d = |drawing: usize| if field { drawing + 1 } else { drawing };
    let g = u.grouping;
    // The value in the unit shown, checked again: scaling can overflow (review of the close).
    let scaled = |v: f64| if v.is_finite() { Ok(v) } else { Err(cannot()) };
    Ok(match q {
        Quantity::Length => match u.length {
            LengthUnit::M => format!("{} m", number(value_si, d(2), g)),
            LengthUnit::Mm => format!("{} mm", number(scaled(value_si * 1000.0)?, d(0), g)),
            LengthUnit::Cm => format!("{} cm", number(scaled(value_si * 100.0)?, d(1), g)),
            LengthUnit::Ft => format!("{} ft", number(scaled(value_si / FOOT)?, d(2), g)),
            // Feet and inches are never finer than 1/8 in, on drawings and in fields alike
            // (D-125 item 1).
            LengthUnit::FtIn => feet_inches(value_si, u.inch_fraction, g).ok_or_else(cannot)?,
        },
        Quantity::Area | Quantity::PlotArea => {
            let unit = if q == Quantity::Area {
                u.area
            } else {
                u.plot_area
            };
            // Square feet have two decimals in fields too, as schedules show them (R51,
            // D-125 item 1); other area units one more digit in a field.
            let places = if unit == AreaUnit::Ft2 { 2 } else { d(2) };
            format!(
                "{} {}",
                number(scaled(value_si / unit.factor())?, places, g),
                unit.symbol()
            )
        }
        Quantity::Ratio => number(value_si, d(2), g),
        Quantity::Percent => format!("{}%", number(scaled(value_si * 100.0)?, d(1), g)),
        Quantity::Rupees => rupees(&number(value_si, d(2), g)),
        Quantity::RupeesPerArea => {
            let n = number(scaled(value_si * u.area.factor())?, 2, g);
            format!("{}/{}", rupees(&n), u.area.symbol())
        }
    })
}

/// An amount with its sign before the symbol: −₹1,250.00.
fn rupees(n: &str) -> String {
    match n.strip_prefix('−') {
        Some(rest) => format!("−₹{rest}"),
        None => format!("₹{n}"),
    }
}

/// A sentence of the core with its lengths and areas in the project's units (D-182). The core
/// writes them in metres, "5.00 m² against 9.50 m²"; a project in feet reads "53.82 ft² against
/// 102.26 ft²". Both ends of a range are shown so ("11 to 15 m"). Everything else stays as it is:
/// words between quotation marks, and every sentence in a metric project.
#[must_use]
pub fn in_units(text: &str, u: &UnitChoice) -> String {
    /// A number of the text: where it stands, and what it is, if a unit says so.
    struct Figure {
        start: usize,
        end: usize,
        value: f64,
        unit: Option<(Quantity, f64)>,
    }
    if !matches!(u.length, LengthUnit::Ft | LengthUnit::FtIn) {
        return text.to_string();
    }
    let mut figures: Vec<Figure> = Vec::new();
    let mut at = 0;
    while let Some(found) = text[at..].find(|c: char| c.is_ascii_digit()) {
        let start = at + found;
        let run = text[start..]
            .find(|c: char| !(c.is_ascii_digit() || c == ',' || c == '.'))
            .map_or(text.len(), |n| start + n);
        let digits = text[start..run].trim_end_matches([',', '.']);
        let digits_end = start + digits.len();
        at = run;
        // Part of a word or a name, such as "A2": no figure.
        if text[..start]
            .chars()
            .next_back()
            .is_some_and(|c| c.is_alphanumeric() || c == '.' || c == '²')
        {
            continue;
        }
        // Words between quotation marks are somebody's own and stay as written.
        if text[..start].matches('"').count() % 2 == 1 && text[run..].contains('"') {
            continue;
        }
        let Some(value) = without_commas(digits).and_then(|n| n.parse::<f64>().ok()) else {
            continue;
        };
        let after = &text[digits_end..];
        let spaced = after.strip_prefix([' ', '\u{a0}']).unwrap_or(after);
        let unit = [
            ("m²", Quantity::Area, 1.0),
            ("m2", Quantity::Area, 1.0),
            ("sqm", Quantity::Area, 1.0),
            ("sq m", Quantity::Area, 1.0),
            ("sq. m", Quantity::Area, 1.0),
            ("mm", Quantity::Length, 0.001),
            ("metres", Quantity::Length, 1.0),
            ("metre", Quantity::Length, 1.0),
            ("m", Quantity::Length, 1.0),
        ]
        .into_iter()
        .find(|(word, ..)| {
            spaced.strip_prefix(word).is_some_and(|rest| {
                !rest.starts_with(|c: char| c.is_alphanumeric() || c == '²' || c == '/')
            })
        });
        let end = unit.map_or(digits_end, |(word, ..)| {
            text.len() - spaced.len() + word.len()
        });
        figures.push(Figure {
            start,
            end,
            value,
            unit: unit.map(|(_, q, factor)| (q, factor)),
        });
    }
    // The first end of a range takes the unit written after the second.
    for i in (1..figures.len()).rev() {
        let (first, second) = (&figures[i - 1], &figures[i]);
        let between = &text[first.end..second.start];
        let joined = matches!(
            between,
            "–" | "-" | "/" | " – " | " - " | " to " | " to below " | " to <" | " by " | " × "
        ) || (between == " and " && text[..first.start].ends_with("between "));
        if first.unit.is_none() && joined {
            figures[i - 1].unit = figures[i].unit;
        }
    }
    let mut out = String::with_capacity(text.len());
    let mut done = 0;
    for f in &figures {
        let shown = f
            .unit
            .and_then(|(q, factor)| format(f.value * factor, q, u, Context::Drawing).ok());
        if let Some(shown) = shown {
            out.push_str(&text[done..f.start]);
            out.push_str(&shown);
            done = f.end;
        }
    }
    out.push_str(&text[done..]);
    out
}

/// Digits grouped as asked, an integer part's digits in `whole`.
fn group(whole: &str, g: Grouping) -> String {
    let n = whole.len();
    let mut cuts: Vec<usize> = Vec::new();
    if n > 3 {
        let mut at = n - 3;
        cuts.push(at);
        let step = if g == Grouping::Indian { 2 } else { 3 };
        while at > step {
            at -= step;
            cuts.push(at);
        }
    }
    let mut out = String::with_capacity(n + cuts.len());
    for (i, ch) in whole.chars().enumerate() {
        if cuts.contains(&i) {
            out.push(',');
        }
        out.push(ch);
    }
    out
}

/// A number to `decimals` places, digits grouped, a minus sign (U+2212) only when the shown
/// number is not zero.
fn number(x: f64, decimals: usize, g: Grouping) -> String {
    let text = format!("{:.decimals$}", x.abs());
    let (whole, fraction) = text.split_once('.').unwrap_or((&text, ""));
    let zero = text.bytes().all(|b| b == b'0' || b == b'.');
    let sign = if x < 0.0 && !zero { "−" } else { "" };
    let point = if fraction.is_empty() { "" } else { "." };
    format!("{sign}{}{point}{fraction}", group(whole, g))
}

fn gcd(a: u64, b: u64) -> u64 {
    if b == 0 { a } else { gcd(b, a % b) }
}

/// The largest count of inch fractions held exactly: 2^53.
const EXACT: f64 = 9_007_199_254_740_992.0;

/// Metres as feet and inches rounded to 1/`den` inch, as architects write them: 12′-6 1/2″,
/// 0′-6″ under a foot, 12′-0″ for whole feet (D-125 item 1). `None` when the count of
/// fractions is too large to be exact (review of F, finding 2).
fn feet_inches(metres: f64, den: u32, g: Grouping) -> Option<String> {
    // Only 1, 1/2, 1/4 and 1/8 inch are offered; anything else, a saved 1/16 among them, is
    // 1/8 (D-090 item 6, D-125 item 1).
    let den: u64 = if matches!(den, 1 | 2 | 4 | 8) {
        u64::from(den)
    } else {
        8
    };
    #[allow(clippy::cast_precision_loss)]
    let count = (metres.abs() / INCH * den as f64).round();
    if count >= EXACT {
        return None;
    }
    #[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)]
    let n = count as u64;
    let per_foot = 12 * den;
    let (feet, rest) = (n / per_foot, n % per_foot);
    let (inches, part) = (rest / den, rest % den);
    let sign = if metres < 0.0 && n > 0 { "−" } else { "" };
    let feet = group(&feet.to_string(), g);
    Some(if part == 0 {
        format!("{sign}{feet}′-{inches}″")
    } else {
        let k = gcd(part, den);
        format!("{sign}{feet}′-{inches} {}/{}″", part / k, den / k)
    })
}

// Reading --------------------------------------------------------------------------------

/// A unit typed after a number.
#[derive(Clone, Copy, PartialEq)]
enum Typed {
    None,
    Length(f64),
    Feet,
    Inches,
    Area(f64),
}

fn typed(unit: &str) -> Option<Typed> {
    Some(match unit {
        "" => Typed::None,
        "m" | "metre" | "metres" | "meter" | "meters" => Typed::Length(1.0),
        "mm" => Typed::Length(0.001),
        "cm" => Typed::Length(0.01),
        "'" | "ft" | "feet" | "foot" => Typed::Feet,
        "\"" | "in" | "inch" | "inches" => Typed::Inches,
        "m2" | "sqm" | "sqmetre" | "sqmetres" => Typed::Area(1.0),
        "mm2" => Typed::Area(0.000_001),
        "ft2" | "sqft" | "sqfeet" => Typed::Area(FOOT * FOOT),
        "yd2" | "sqyd" | "sqyards" => Typed::Area(SQUARE_YARD),
        "acre" | "acres" | "ac" => Typed::Area(ACRE),
        "ha" | "hectare" | "hectares" => Typed::Area(HECTARE),
        _ => return None,
    })
}

/// The text with its marks made plain: primes as ' and ", the minus sign as -, ² as 2,
/// letters in lower case.
fn plain(text: &str) -> String {
    text.trim()
        .chars()
        .map(|c| match c {
            '′' | '’' => '\'',
            '″' | '”' => '"',
            '−' => '-',
            '²' => '2',
            c => c,
        })
        .flat_map(char::to_lowercase)
        .collect()
}

/// A number with its thousands separators taken out, if they are where international
/// (1,234,567) or Indian (12,34,567) grouping puts them.
fn without_commas(number: &str) -> Option<String> {
    if !number.contains(',') {
        return Some(number.to_string());
    }
    let (whole, fraction) = number.split_once('.').unwrap_or((number, ""));
    let groups: Vec<&str> = whole.split(',').collect();
    // A comma after the point (12.5, or 1.234,5) is no grouping (review of F, finding 1).
    if fraction.contains(',') || groups.len() < 2 {
        return None;
    }
    let digits = |s: &str| !s.is_empty() && s.bytes().all(|b| b.is_ascii_digit());
    let last = groups.len() - 1;
    let international =
        (1..=3).contains(&groups[0].len()) && groups[1..].iter().all(|g| g.len() == 3);
    let indian = (1..=2).contains(&groups[0].len())
        && groups[1..last].iter().all(|g| g.len() == 2)
        && groups[last].len() == 3;
    let ok = groups.iter().all(|g| digits(g)) && !fraction.contains(',');
    (ok && (international || indian)).then(|| {
        let point = if number.contains('.') { "." } else { "" };
        format!("{}{point}{fraction}", groups.concat())
    })
}

/// One part of the text: a number and the unit after it, such as `12 ft` or `6 1/2"`.
struct Part {
    value: f64,
    unit: Typed,
}

/// Reads the next number at `s`: `12`, `1,250.5`, `1/2` or `6 1/2`.
fn read_number(s: &[u8], at: &mut usize) -> Option<f64> {
    let start = *at;
    while *at < s.len() && (s[*at].is_ascii_digit() || s[*at] == b',' || s[*at] == b'.') {
        *at += 1;
    }
    let text = std::str::from_utf8(&s[start..*at]).ok()?;
    if !text.bytes().any(|b| b.is_ascii_digit()) {
        return None;
    }
    let mut value: f64 = without_commas(text)?.parse().ok()?;
    // A fraction: `1/2` itself, or `6 1/2` after a whole number.
    let fraction = |at: &mut usize| -> Option<Option<f64>> {
        let mut j = *at;
        while j < s.len() && s[j] == b' ' {
            j += 1;
        }
        let num_start = j;
        while j < s.len() && s[j].is_ascii_digit() {
            j += 1;
        }
        if j == num_start || j >= s.len() || s[j] != b'/' {
            return Some(None);
        }
        let num: f64 = std::str::from_utf8(&s[num_start..j]).ok()?.parse().ok()?;
        j += 1;
        let den_start = j;
        while j < s.len() && s[j].is_ascii_digit() {
            j += 1;
        }
        let den: f64 = std::str::from_utf8(&s[den_start..j]).ok()?.parse().ok()?;
        if den == 0.0 {
            return None;
        }
        *at = j;
        Some(Some(num / den))
    };
    if *at < s.len() && s[*at] == b'/' && !text.contains(['.', ',']) {
        // `1/2` itself: the digits read were the numerator.
        *at = start;
        let f = fraction(at)?;
        value = f?;
    } else if !text.contains(['.', ','])
        && let Some(f) = fraction(at)?
    {
        value += f;
    }
    Some(value)
}

/// The text split into parts, or `None` when it does not read. With `squared`, a 2 right
/// after a unit's letters belongs to the unit (m2, ft2); without, it starts a number, so
/// 12ft2in reads as feet and inches (review of F, finding 3).
fn parts(text: &str, squared: bool) -> Option<(f64, Vec<Part>)> {
    let s = text.as_bytes();
    let mut at = 0;
    let sign = match s.first() {
        Some(b'-') => {
            at = 1;
            -1.0
        }
        Some(b'+') => {
            at = 1;
            1.0
        }
        _ => 1.0,
    };
    let mut out = Vec::new();
    loop {
        while at < s.len() && s[at] == b' ' {
            at += 1;
        }
        if at >= s.len() {
            break;
        }
        let value = read_number(s, &mut at)?;
        while at < s.len() && s[at] == b' ' {
            at += 1;
        }
        let unit_start = at;
        if at < s.len() && (s[at] == b'\'' || s[at] == b'"') {
            at += 1;
        } else {
            // A word such as `ft`, `sq ft` or `m2`, up to the next number.
            while at < s.len() && !s[at].is_ascii_digit() && s[at] != b'\'' && s[at] != b'"' {
                at += 1;
            }
            // The 2 of m2, ft2 or yd2 belongs to the unit, not to a next number.
            if squared
                && at < s.len()
                && s[at] == b'2'
                && at > unit_start
                && s[at - 1].is_ascii_alphabetic()
                && s.get(at + 1)
                    .is_none_or(|b| !b.is_ascii_digit() && *b != b'/')
            {
                at += 1;
            }
        }
        let unit: String = std::str::from_utf8(&s[unit_start..at])
            .ok()?
            .chars()
            .filter(|c| !c.is_whitespace())
            .collect();
        let unit = typed(&unit)?;
        out.push(Part { value, unit });
        // The hyphen between feet and inches, 12′-6 1/2″ (D-127 item 5): a number must follow.
        if unit == Typed::Feet && unit_start < at && s[at - 1] == b'\'' {
            while at < s.len() && s[at] == b' ' {
                at += 1;
            }
            if at < s.len() && s[at] == b'-' {
                at += 1;
                while at < s.len() && s[at] == b' ' {
                    at += 1;
                }
                if at >= s.len() || !s[at].is_ascii_digit() {
                    return None;
                }
            }
        }
    }
    (!out.is_empty()).then_some((sign, out))
}

/// A rate as rupees for each square metre: "2,500" for each unit of the project's area, or for
/// the unit typed, "₹25,000/m²", "25000 per m2".
fn rate(shown: &str, u: &UnitChoice) -> Option<f64> {
    let text = plain(shown).replace(" per ", "/");
    let (amount, unit) = match text.split_once('/') {
        Some((amount, unit)) => match typed(unit.trim()) {
            Some(Typed::Area(factor)) => (amount, factor),
            _ => return None,
        },
        None => (text.as_str(), u.area.factor()),
    };
    let amount = amount.trim().trim_start_matches('₹').trim();
    if !amount.starts_with(|c: char| c.is_ascii_digit())
        || !amount
            .chars()
            .all(|c| c.is_ascii_digit() || c == ',' || c == '.')
    {
        return None;
    }
    let value: f64 = without_commas(amount)?.parse().ok()?;
    let rate = value / unit;
    rate.is_finite().then_some(rate)
}

/// `text` typed in a field, read as metres or square metres. A number without a unit is in
/// the project's unit; any unit the field's kind takes may be typed instead.
///
/// # Errors
///
/// `core.units.unreadable`, naming the text and an example: "12 ft 6 x is not a length I
/// can read. Try 12.5 m or 12′-6″."; also for a unit of the other kind, a number too
/// large to hold, and a ratio, percentage or amount, which are shown and never typed.
pub fn parse(text: &str, q: Quantity, u: &UnitChoice) -> Result<f64, UnitsError> {
    let shown = text.trim();
    if matches!(q, Quantity::Ratio | Quantity::Percent | Quantity::Rupees) {
        return Err(unreadable(format!(
            "{shown}: ratios, percentages and amounts are shown, not typed, here."
        )));
    }
    if q == Quantity::RupeesPerArea {
        return rate(shown, u).ok_or_else(|| {
            unreadable(format!(
                "{shown} is not a rate I can read. Type the rupees for each {}, such as 2,500.",
                u.area.symbol()
            ))
        });
    }
    let length = q == Quantity::Length;
    // The number at the start, with any commas: "1,5" in "1,5 m" (B0.11 D1, D-097).
    let lead: String = shown
        .chars()
        .take_while(|c| c.is_ascii_digit() || *c == ',' || *c == '.')
        .collect();
    let fail = || {
        if lead.contains(',') && without_commas(&lead).is_none() {
            unreadable(format!(
                "{shown}: the commas are out of place. Type 1.5, or 1,500 for fifteen hundred."
            ))
        } else if shown.is_empty() {
            unreadable(if length {
                "Type a length, such as 12.5 m or 12′-6″."
            } else {
                "Type an area, such as 200 m² or 2,150 ft²."
            })
        } else if length {
            unreadable(format!(
                "{shown} is not a length I can read. Try 12.5 m or 12′-6″."
            ))
        } else {
            unreadable(format!(
                "{shown} is not an area I can read. Try 200 m² or 2,150 ft²."
            ))
        }
    };
    let text = plain(shown);
    let is_area = |p: &Part| matches!(p.unit, Typed::Area(_));
    let is_length = |p: &Part| matches!(p.unit, Typed::Length(_) | Typed::Feet | Typed::Inches);
    // A length field reads a 2 after a unit as a number first; if that does not read, a
    // squared unit is named as an area typed in the wrong field.
    let area_in_length = || {
        unreadable(format!(
            "{shown} is an area; this field takes a length, such as 12.5 m."
        ))
    };
    let squared_area = || parts(&text, true).is_some_and(|(_, ps)| ps.iter().any(is_area));
    let Some((sign, ps)) = parts(&text, !length) else {
        return Err(if length && squared_area() {
            area_in_length()
        } else {
            fail()
        });
    };
    if !length && ps.iter().any(is_length) {
        return Err(unreadable(format!(
            "{shown} is a length; this field takes an area, such as 200 m²."
        )));
    }
    let value = if length {
        let default = match u.length {
            LengthUnit::M => Typed::Length(1.0),
            LengthUnit::Mm => Typed::Length(0.001),
            LengthUnit::Cm => Typed::Length(0.01),
            LengthUnit::Ft | LengthUnit::FtIn => Typed::Feet,
        };
        let metres = |p: &Part, unit: Typed| match unit {
            Typed::Length(f) => Ok(p.value * f),
            Typed::Feet => Ok(p.value * FOOT),
            Typed::Inches => Ok(p.value * INCH),
            Typed::Area(_) => Err(area_in_length()),
            Typed::None => Err(fail()),
        };
        match ps.as_slice() {
            [p] => metres(
                p,
                if p.unit == Typed::None {
                    default
                } else {
                    p.unit
                },
            )?,
            // Inches after feet are under 12: 12′ 15″ is more likely a slip than 13′ 3″
            // (D-090 item 4).
            [f, i]
                if f.unit == Typed::Feet
                    && matches!(i.unit, Typed::Inches | Typed::None)
                    && i.value < 12.0 =>
            {
                f.value * FOOT + i.value * INCH
            }
            _ => {
                return Err(if squared_area() {
                    area_in_length()
                } else {
                    fail()
                });
            }
        }
    } else {
        let [p] = ps.as_slice() else {
            return Err(fail());
        };
        let unit = if q == Quantity::Area {
            u.area
        } else {
            u.plot_area
        };
        match p.unit {
            Typed::None => p.value * unit.factor(),
            Typed::Area(f) => p.value * f,
            Typed::Length(_) | Typed::Feet | Typed::Inches => {
                return Err(unreadable(format!(
                    "{shown} is a length; this field takes an area, such as 200 m²."
                )));
            }
        }
    };
    let value = sign * value;
    if value.is_finite() {
        Ok(value)
    } else {
        Err(fail())
    }
}
