//! What the words of a sheet say (B0.15 R3, R4): which column a heading names, which unit it
//! gives, which storey a word is. Code only: no model reads a sheet (D-183 item 3).

use serde::{Deserialize, Serialize};
use units::{AreaUnit, LengthUnit, Quantity, UnitChoice};

/// What a column of a table holds.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "snake_case")]
pub enum Column {
    /// The room's name.
    Name,
    /// Its space type, by label or identifier.
    Type,
    /// How many.
    Count,
    /// The area of one.
    Area,
    /// The area of all of a row.
    TotalArea,
    /// The width of one.
    Width,
    /// The depth of one.
    Depth,
    /// `S`, `M` or `L`, a width by a depth, or an area.
    Size,
    /// The clear height wanted.
    Height,
    /// The storey.
    Level,
    /// The department, or a path of them.
    Department,
    /// The department inside it.
    SubDepartment,
    /// Net, gross or excluded.
    AreaType,
    /// A note.
    Notes,
    /// A tag, whose category is the column's heading.
    Tag,
    /// Not read: a serial number, or a column a person leaves out.
    Skip,
}

impl Column {
    /// True for a column whose cells are figures.
    pub(super) fn is_figure(self) -> bool {
        matches!(
            self,
            Self::Count
                | Self::Area
                | Self::TotalArea
                | Self::Width
                | Self::Depth
                | Self::Size
                | Self::Height
        )
    }

    /// What its figures are, for the unit.
    pub(super) fn quantity(self) -> Option<Quantity> {
        match self {
            Self::Area | Self::TotalArea => Some(Quantity::Area),
            Self::Width | Self::Depth | Self::Height | Self::Size => Some(Quantity::Length),
            _ => None,
        }
    }
}

/// The words of a text, in lower case, without marks: "Sq. Ft." is `sq`, `ft`.
pub(super) fn words(text: &str) -> Vec<String> {
    text.chars()
        .filter(|c| !['.', '\'', '’'].contains(c))
        .map(|c| match c {
            '²' => '2',
            // A vowel sign or a joiner of Devanagari is a part of its word.
            c if c.is_alphanumeric() || ('\u{900}'..='\u{963}').contains(&c) => c,
            _ => ' ',
        })
        .collect::<String>()
        .to_lowercase()
        .split_whitespace()
        .map(str::to_string)
        .collect()
}

/// A unit named in a heading or after a number.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(super) enum Unit {
    Area(AreaUnit),
    Length(LengthUnit),
}

/// The last words of `w` that name a unit, and how many they are.
fn unit_at_end(w: &[String]) -> Option<(Unit, usize)> {
    let area =
        |s: &str| match s {
            "sqft" | "sft" | "sqfeet" | "sqfoot" | "squarefeet" | "squarefoot" | "ft2"
            | "feet2" => Some(AreaUnit::Ft2),
            "sqm" | "sqmt" | "sqmts" | "sqmtr" | "sqmtrs" | "sqmetre" | "sqmetres" | "sqmeter"
            | "sqmeters" | "squaremetre" | "squaremetres" | "squaremeter" | "squaremeters"
            | "m2" => Some(AreaUnit::M2),
            "sqyd" | "sqyds" | "sqyard" | "sqyards" | "squareyards" | "squareyard" | "yd2"
            | "gaj" => Some(AreaUnit::Yd2),
            _ => None,
        };
    let length = |s: &str| match s {
        "m" | "mt" | "mtr" | "mtrs" | "metre" | "metres" | "meter" | "meters" => {
            Some(LengthUnit::M)
        }
        "mm" => Some(LengthUnit::Mm),
        "cm" => Some(LengthUnit::Cm),
        "ft" | "feet" | "foot" | "rft" => Some(LengthUnit::Ft),
        _ => None,
    };
    let n = w.len();
    let two = (n > 1).then(|| format!("{}{}", w[n - 2], w[n - 1]));
    if let Some(u) = two.as_deref().and_then(area) {
        return Some((Unit::Area(u), 2));
    }
    let last = w.last()?;
    area(last)
        .map(Unit::Area)
        .or_else(|| length(last).map(Unit::Length))
        .map(|u| (u, 1))
}

/// The unit a whole text is, and nothing else: `sqft`, `sq. m.`.
pub(super) fn unit(text: &str) -> Option<Unit> {
    let w = words(text);
    unit_at_end(&w)
        .filter(|(_, n)| *n == w.len())
        .map(|(u, _)| u)
}

/// The column a heading names and the unit it gives. None for a heading that names nothing
/// known: it is a tag's category.
pub(super) fn heading(text: &str) -> (Option<Column>, Option<Unit>) {
    let mut w = words(text);
    // The unit stands at the end, or before a word such as "each": "Area sqm each".
    let unit = (1..=w.len()).rev().find_map(|end| {
        let (u, n) = unit_at_end(&w[..end])?;
        // "M" alone is no unit of nothing: a unit follows a word.
        (end > n).then(|| {
            w.drain(end - n..end);
            u
        })
    });
    w.retain(|x| !["in", "of", "the", "per", "a", "an"].contains(&x.as_str()));
    let known = match w.join(" ").as_str() {
        "name" | "names" | "room" | "rooms" | "room name" | "name room" | "name rooms"
        | "space" | "spaces" | "space name" | "name space" | "name spaces" | "particulars"
        | "particular" | "description" | "item" | "items" | "facility" | "room space"
        | "area name" | "name area" | "function" | "कमरा" | "नाम" => Column::Name,
        "type" | "space type" | "room type" | "type room" | "type space" => Column::Type,
        "count" | "no" | "nos" | "number" | "numbers" | "qty" | "quantity" | "no rooms"
        | "nos rooms" | "number rooms" | "no units" | "number units" | "no spaces" | "संख्या" => {
            Column::Count
        }
        "area"
        | "area each"
        | "each"
        | "unit area"
        | "area unit"
        | "area room"
        | "room area"
        | "area one"
        | "net area"
        | "carpet area"
        | "area no"
        | "area nos"
        | "each area"
        | "क्षेत्रफल" => Column::Area,
        "total" | "total area" | "area total" | "total net area" | "total carpet area" => {
            Column::TotalArea
        }
        "width" | "breadth" | "w" | "b" | "room width" | "clear width" => Column::Width,
        "depth" | "length" | "l" | "d" | "room length" | "clear depth" => Column::Depth,
        "size" | "sizes" | "dimension" | "dimensions" | "room size" | "size room" => Column::Size,
        "height" | "clear height" | "ht" | "ceiling height" | "room height" | "h" => Column::Height,
        "floor" | "level" | "storey" | "story" | "floor level" | "मंजिल" => Column::Level,
        "department" | "departments" | "dept" | "unit" | "section" | "division" => {
            Column::Department
        }
        "sub department" | "subdepartment" | "sub dept" | "sub section" => Column::SubDepartment,
        "area type" | "counts as" => Column::AreaType,
        "note" | "notes" | "remark" | "remarks" | "comment" | "comments" => Column::Notes,
        "s no" | "sno" | "sr no" | "srno" | "sl no" | "slno" | "serial" | "serial no"
        | "serial number" | "sr" | "sl" | "s n" | "sn" => Column::Skip,
        _ => return (None, None),
    };
    (Some(known), unit)
}

/// A figure's text in metres or square metres. `unit` is the heading's, else the project's.
pub(super) fn measure(
    text: &str,
    q: Quantity,
    unit: Option<Unit>,
    project: UnitChoice,
) -> Result<f64, String> {
    // No figure is as long; a cell may hold millions of characters.
    if text.chars().nth(64).is_some() {
        return Err("A text this long is no figure".to_string());
    }
    let mut u = project;
    match (unit, q) {
        (Some(Unit::Area(a)), Quantity::Area) => u.area = a,
        (Some(Unit::Length(l)), Quantity::Length) => u.length = l,
        (Some(_), _) if bare(text) => {
            let text = text.trim();
            return Err(format!("{text}: the unit given for it does not fit it"));
        }
        _ => {}
    }
    if text.contains('/') && (q == Quantity::Area || !fractions(text)) {
        return Err(format!("{} is not one figure", text.trim()));
    }
    let value = units::parse(text, q, &u).or_else(|e| {
        // Words a sheet uses that a field of the screen does not: "150 sft", "120 sq. yd.".
        let at = text
            .find(char::is_alphabetic)
            .ok_or_else(|| e.message.clone())?;
        let w = words(&text[at..]);
        match unit_at_end(&w) {
            Some((own, n)) if n == w.len() => {
                match own {
                    Unit::Area(a) => u.area = a,
                    Unit::Length(l) => u.length = l,
                }
                let fits = matches!(
                    (own, q),
                    (Unit::Area(_), Quantity::Area) | (Unit::Length(_), Quantity::Length)
                );
                if !fits {
                    return Err(e.message);
                }
                units::parse(&text[..at], q, &u).map_err(|e| e.message)
            }
            _ => Err(e.message),
        }
    })?;
    if value > 0.0 {
        Ok(value)
    } else {
        Err(format!("{} must be above 0", text.trim()))
    }
}

/// Whether each `/` of a length stands in a fraction: `6 1/2"`, `10 1/2 ft`, `3/4"`. 150/200
/// and `10/12 ft` are a choice of two figures.
fn fractions(text: &str) -> bool {
    let digits = |s: &str| {
        s.chars()
            .take_while(char::is_ascii_digit)
            .collect::<String>()
    };
    text.match_indices('/').all(|(i, _)| {
        let below = digits(&text[i + 1..]);
        let back: String = digits(&text[..i].chars().rev().collect::<String>());
        let above: String = back.chars().rev().collect();
        // A whole number before it, or inches after it.
        let whole = text[..i - back.len()].trim_end_matches([' ', '-']);
        let whole = whole.ends_with(|c: char| c.is_ascii_digit() || FEET.contains(c));
        let after = text[i + 1 + below.len()..].trim_start();
        let inches = after.starts_with("in") || after.starts_with(|c| INCHES.contains(c));
        let small = match (above.parse::<u32>(), below.parse::<u32>()) {
            (Ok(a), Ok(b)) => a < b && b.is_power_of_two() && b <= 64,
            _ => false,
        };
        small && (whole || inches)
    })
}

/// Whether a number of the text has a sign or a point before it, or stands in brackets: `words`
/// takes these away.
pub(super) fn signed(text: &str) -> bool {
    let c: Vec<char> = text.chars().collect();
    c.iter().enumerate().any(|(i, at)| {
        let mut after = c[i + 1..].iter();
        let next = |c: Option<&char>| c.is_some_and(char::is_ascii_digit);
        match at {
            '.' | '/' => next(after.next()),
            '(' => next(after.find(|c| !c.is_whitespace())),
            at => SIGNS.contains(*at) && next(after.find(|c| !c.is_whitespace())),
        }
    })
}

/// The marks a minus is written with.
const SIGNS: &str = "-−–—‐\u{2011}‒﹣－";

/// Whether a figure is written without a unit.
pub(super) fn bare(s: &str) -> bool {
    !s.contains(|c: char| c.is_alphabetic() || FEET.contains(c) || INCHES.contains(c) || c == '²')
}

const FEET: &str = "'′’";
const INCHES: &str = "\"″”";

/// The first unit written in a figure: feet of `10'6"`, `ft` of `12 ft`.
fn first_unit(s: &str) -> String {
    let start = s.find(|c: char| !bare(&c.to_string())).unwrap_or(s.len());
    let mut rest = s[start..].chars();
    match rest.next() {
        Some(c) if !c.is_alphabetic() => c.to_string(),
        Some(c) => std::iter::once(c)
            .chain(rest.take_while(|c| c.is_alphabetic()))
            .collect(),
        None => String::new(),
    }
}

/// A width by a depth: `10'6" x 12'`, `3.5 × 4.2 m`.
pub(super) fn by(
    text: &str,
    unit: Option<Unit>,
    project: UnitChoice,
) -> Option<Result<[f64; 2], String>> {
    let lower = text
        .to_lowercase()
        .replace(['×', '*'], "x")
        .replace(" by ", "x");
    let (w, d) = lower.split_once('x')?;
    // A unit on one side alone holds for both.
    let with = |own: &str, other: &str| {
        if bare(own) && !bare(other) {
            let gap = if other.contains(char::is_alphabetic) {
                " "
            } else {
                ""
            };
            format!("{}{gap}{}", own.trim(), first_unit(other))
        } else {
            own.to_string()
        }
    };
    let one = |s: &str| measure(s, Quantity::Length, unit, project);
    Some(one(&with(w, d)).and_then(|a| Ok([a, one(&with(d, w))?])))
}

/// A count of whole rooms: `4`, `2.0`, `1,200`, `3 nos.`.
pub(super) fn count(text: &str) -> Option<u32> {
    let text = text.trim().to_lowercase();
    let end = text.find(char::is_alphabetic).unwrap_or(text.len());
    let (digits, word) = text.split_at(end);
    let word = word.trim_end_matches('.');
    if !["", "no", "nos", "room", "rooms", "unit", "units"].contains(&word) {
        return None;
    }
    let (whole, part) = digits.trim().split_once('.').unwrap_or((digits.trim(), ""));
    let mut groups = whole.split(',').rev();
    let last = groups.next()?;
    let grouped = !whole.contains(',') || last.len() == 3;
    let number = |s: &str| !s.is_empty() && s.chars().all(|c| c.is_ascii_digit());
    if !(number(last) && grouped && groups.all(|g| number(g) && g.len() <= 3))
        || part.chars().any(|c| c != '0')
    {
        return None;
    }
    whole.replace(',', "").parse().ok().filter(|n| *n > 0)
}

/// The storey a word is, 0 at the ground: `GF`, `1`, `First floor`, `Level 2`, `basement`.
pub(super) fn storey(text: &str) -> Option<i32> {
    // A figure with a sign or a point is read as it stands, or not at all.
    if signed(text) {
        let sign = |c: char| if SIGNS.contains(c) { '-' } else { c };
        let n: String = text
            .split_whitespace()
            .collect::<String>()
            .chars()
            .map(sign)
            .collect();
        let (whole, part) = n.split_once('.').unwrap_or((&n, ""));
        let whole = whole.parse().ok();
        let n = whole.filter(|_| part.chars().all(|c| c == '0'));
        return n.filter(|n| (-1..=10).contains(n));
    }
    let mut w = words(text);
    w.retain(|x| !["floor", "level", "storey", "story", "the", "fl"].contains(&x.as_str()));
    let [one] = w.as_slice() else {
        return match w.join(" ").as_str() {
            "g f" => Some(0),
            "f f" => Some(1),
            "s f" => Some(2),
            _ => None,
        };
    };
    match one.as_str() {
        "g" | "gf" => return Some(0),
        "ff" => return Some(1),
        "sf" => return Some(2),
        "tf" => return Some(3),
        "b" | "b1" => return Some(-1),
        _ => {}
    }
    super::totals::position(one).or_else(|| {
        let digits = one
            .strip_prefix('l')
            .or_else(|| one.strip_suffix("st"))
            .or_else(|| one.strip_suffix("nd"))
            .or_else(|| one.strip_suffix("rd"))
            .or_else(|| one.strip_suffix("th"))
            .unwrap_or(one);
        digits.parse().ok().filter(|n| (0..=10).contains(n))
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn v3_headings_in_other_words_and_units() {
        use Column as C;
        let ft2 = Some(Unit::Area(AreaUnit::Ft2));
        for (text, column, unit) in [
            ("Name of the Room", Some(C::Name), None),
            ("PARTICULARS", Some(C::Name), None),
            ("Nos.", Some(C::Count), None),
            ("Area (sq. ft.)", Some(C::Area), ft2),
            ("Area in SFT", Some(C::Area), ft2),
            (
                "Area per room (m²)",
                Some(C::Area),
                Some(Unit::Area(AreaUnit::M2)),
            ),
            (
                "Area sqm each",
                Some(C::Area),
                Some(Unit::Area(AreaUnit::M2)),
            ),
            (
                "Total Area - Sq.Yd.",
                Some(C::TotalArea),
                Some(Unit::Area(AreaUnit::Yd2)),
            ),
            (
                "Width (m)",
                Some(C::Width),
                Some(Unit::Length(LengthUnit::M)),
            ),
            (
                "Length in feet",
                Some(C::Depth),
                Some(Unit::Length(LengthUnit::Ft)),
            ),
            ("S. No.", Some(C::Skip), None),
            ("Sub-department", Some(C::SubDepartment), None),
            ("Phase", None, None),
            ("", None, None),
        ] {
            assert_eq!(heading(text), (column, unit), "{text}");
        }
    }

    #[test]
    fn r11_storey_words() {
        for (text, n) in [
            ("GF", Some(0)),
            ("Ground floor", Some(0)),
            ("0", Some(0)),
            ("1", Some(1)),
            ("1st Floor", Some(1)),
            ("Level 2", Some(2)),
            ("L3", Some(3)),
            ("First", Some(1)),
            ("Basement", Some(-1)),
            ("-1", Some(-1)),
            ("Podium", None),
            ("11", None),
            ("", None),
        ] {
            assert_eq!(storey(text), n, "{text}");
        }
    }
}
