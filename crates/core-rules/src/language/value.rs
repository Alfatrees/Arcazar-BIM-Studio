//! Values of the rule language: exact decimals with units, booleans, words, lists and maps.

use rust_decimal::Decimal;
use std::collections::BTreeMap;
use std::str::FromStr;

/// A unit as powers of metres and rupees: `m2` is metres², `INR/m2` rupees per metre².
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, PartialOrd, Ord)]
pub struct Unit {
    /// Power of metres.
    pub m: i8,
    /// Power of Indian rupees.
    pub inr: i8,
}

impl Unit {
    /// Reads `""`, `m`, `m2`, `INR` or `INR/m2`.
    #[must_use]
    pub fn parse(s: &str) -> Option<Self> {
        Some(match s {
            "" => Self::default(),
            "m" => Self { m: 1, inr: 0 },
            "m2" => Self { m: 2, inr: 0 },
            "INR" => Self { m: 0, inr: 1 },
            "INR/m2" => Self { m: -2, inr: 1 },
            _ => return None,
        })
    }

    fn times(self, o: Self, sign: i8) -> Option<Self> {
        Some(Self {
            m: self.m.checked_add(o.m.checked_mul(sign)?)?,
            inr: self.inr.checked_add(o.inr.checked_mul(sign)?)?,
        })
    }

    /// The unit of a product.
    #[must_use]
    pub fn mul(self, o: Self) -> Option<Self> {
        self.times(o, 1)
    }

    /// The unit of a quotient.
    #[must_use]
    pub fn div(self, o: Self) -> Option<Self> {
        self.times(o, -1)
    }
}

impl std::fmt::Display for Unit {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        let name = match (self.m, self.inr) {
            (0, 0) => String::new(),
            (1, 0) => "m".into(),
            (2, 0) => "m2".into(),
            (0, 1) => "INR".into(),
            (-2, 1) => "INR/m2".into(),
            (m, r) => format!("m^{m} INR^{r}"),
        };
        f.write_str(&name)
    }
}

/// A value.
#[derive(Debug, Clone, PartialEq)]
pub enum Val {
    /// A quantity: an exact decimal with its unit.
    Num(Decimal, Unit),
    Bool(bool),
    Str(String),
    List(Vec<Val>),
    Map(BTreeMap<String, Val>),
    /// A table of the pack, by name.
    Table(String),
}

/// Reads a decimal from text, plain or scientific.
#[must_use]
pub fn decimal(s: &str) -> Option<Decimal> {
    Decimal::from_str(s)
        .or_else(|_| Decimal::from_scientific(s))
        .ok()
}

impl Val {
    /// A fact or table cell from JSON. A string `"<number> <unit>"` is a quantity; other
    /// strings stay words; `null` is absent (`None`).
    #[must_use]
    pub fn from_json(v: &serde_json::Value) -> Option<Self> {
        use serde_json::Value as J;
        Some(match v {
            J::Null => return None,
            J::Bool(b) => Self::Bool(*b),
            J::Number(n) => match decimal(&n.to_string()) {
                Some(d) => Self::Num(d, Unit::default()),
                None => Self::Str(n.to_string()),
            },
            J::String(s) => Self::quantity(s).unwrap_or_else(|| Self::Str(s.clone())),
            J::Array(a) => Self::List(a.iter().filter_map(Self::from_json).collect()),
            J::Object(o) => Self::Map(
                o.iter()
                    .filter_map(|(k, v)| Self::from_json(v).map(|v| (k.clone(), v)))
                    .collect(),
            ),
        })
    }

    /// `"420 m2"`, `"2.0"`, `"38500 INR/m2"` as quantities.
    #[must_use]
    pub fn quantity(s: &str) -> Option<Self> {
        let mut parts = s.split_whitespace();
        let n = parts.next()?;
        let unit = parts.next().unwrap_or("");
        if parts.next().is_some() || !n.starts_with(|c: char| c.is_ascii_digit() || c == '-') {
            return None;
        }
        Some(Self::Num(decimal(n)?, Unit::parse(unit)?))
    }

    /// The value as JSON for a report: quantities as `"<number> <unit>"`.
    #[must_use]
    pub fn to_json(&self) -> serde_json::Value {
        use serde_json::Value as J;
        match self {
            Self::Num(d, u) => J::String(show(*d, *u)),
            Self::Bool(b) => J::Bool(*b),
            Self::Str(s) | Self::Table(s) => J::String(s.clone()),
            Self::List(v) => J::Array(v.iter().map(Self::to_json).collect()),
            Self::Map(m) => J::Object(m.iter().map(|(k, v)| (k.clone(), v.to_json())).collect()),
        }
    }

    /// The kind of value, in words, for faults.
    #[must_use]
    pub fn kind(&self) -> &'static str {
        match self {
            Self::Num(..) => "a number",
            Self::Bool(_) => "true or false",
            Self::Str(_) => "a word",
            Self::List(_) => "a list",
            Self::Map(_) => "a record",
            Self::Table(_) => "a table",
        }
    }
}

/// A quantity as text: the shortest exact decimal and its unit.
#[must_use]
pub fn show(d: Decimal, u: Unit) -> String {
    let n = d.normalize().to_string();
    let u = u.to_string();
    if u.is_empty() { n } else { format!("{n} {u}") }
}
