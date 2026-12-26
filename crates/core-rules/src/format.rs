//! Rule sheet format 1: the header, the values and their conditions, defined once. The
//! TypeScript and Python types are generated from this (feature `schema`).
//!
//! A sheet holds values, not expressions. Each value carries its clause, its source and how
//! sure it is; the engine applies the values with built-in formulas (B0.6 section 5, D-147).

use serde::{Deserialize, Serialize};

/// The only format version this crate reads.
pub const FORMAT: u32 = 1;

/// Who a value verified by the second reading of the bye-laws names (B0.26): Claude made both
/// readings, so it is no person's check.
pub const SECOND_READING: &str = "Claude, second reading";

/// A rule sheet: values that decide what can be built on a plot, for one authority and one
/// use type.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct Sheet {
    /// The format version; always [`FORMAT`].
    pub format: u32,
    /// Who the sheet is for and where its values come from.
    pub header: Header,
    /// The values, each with its key, conditions and provenance.
    pub values: Vec<Value>,
}

/// The sheet's header.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct Header {
    /// The sheet's identifier, for example `IN-UP-DA-2025-residential-plotted-single-unit`.
    pub id: String,
    /// The sheet's version; a project keeps the version it attached.
    pub version: String,
    /// A synthetic sheet for tests, standing for no authority and never shown to a person.
    #[serde(default)]
    pub test_only: bool,
    /// Country code, for example `IN`.
    pub country: String,
    /// State or territory, for example `Uttar Pradesh`.
    pub state: String,
    /// The regulatory family, for example `IN-UP:DA-2025` (plan § 4.7).
    pub regulatory_family: String,
    /// The authority, or "every development authority" for a state-wide instrument.
    pub authority: String,
    /// The use type the values apply to, for example `residential-plotted-single-unit`.
    pub use_type: String,
    /// The building category, for example `Residential`.
    pub building_category: String,
    /// The land use zone, where the sheet is for one.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub land_use_zone: Option<String>,
    /// The instrument's name, as it names itself.
    pub instrument: String,
    /// The notification or order that brought it into force, where known.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub notification: Option<String>,
    /// The edition, for example `2025 (PRF3)`.
    pub edition: String,
    /// The edition's date, ISO 8601.
    pub edition_date: String,
    /// The date the values were researched, ISO 8601.
    pub researched: String,
    /// The sources the values cite.
    pub sources: Vec<Source>,
    /// What an older version of this sheet had wrong, in plain words: told to a project that
    /// still keeps it (B0.22).
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub corrects: Vec<String>,
    /// Places where the instrument is inconsistent, and which reading the sheet follows.
    #[serde(default)]
    pub instrument_notes: Vec<Note>,
    /// Parts of the instrument this sheet does not express; shown as "not checked".
    #[serde(default)]
    pub not_expressed: Vec<Note>,
}

/// A source a value cites.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct Source {
    /// Short identifier used by values, for example `S1`.
    pub id: String,
    /// The source's title.
    pub title: String,
    /// The number of the order that gives it force, for example `I/1150135/2025` (B0.20).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub order: Option<String>,
    /// A working link to it.
    pub url: String,
    /// SHA-256 of the archived copy, kept outside the repository (D-111).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub archived_sha256: Option<String>,
    /// The date it was retrieved, ISO 8601.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub retrieved: Option<String>,
}

/// A note on the instrument: an inconsistency and the reading followed, or a part not
/// expressed.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct Note {
    /// The clause or clauses concerned.
    pub clause: String,
    /// What the note says, in plain words.
    pub text: String,
}

/// One value of the sheet.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct Value {
    /// The key, for example `setback.front` or `room.min.kitchen.area`.
    pub key: String,
    /// The unit: `m`, `m2`, `ratio`, `fraction` or `INR/m2`.
    pub unit: String,
    /// A single value, when the value has no conditions.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub value: Option<Amount>,
    /// A table of rows with conditions; the first row whose conditions all hold is taken.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub rows: Option<Vec<Row>>,
    /// How a table is applied: `telescopic` sums the plot's slices, each at its row's value.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub method: Option<Method>,
    /// The clause, for example `3.2.4.1`.
    pub clause: String,
    /// The printed page of the clause in the source, where known.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub page: Option<String>,
    /// The source's identifier in the header.
    pub source: String,
    /// SHA-256 of the short quotation that identifies the clause; the text is kept outside
    /// the repository (D-111, D-147).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub quote_sha256: Option<String>,
    /// The legal force of the source here.
    pub adoption: Adoption,
    /// How sure the value is (plan § 4.3).
    pub assurance: Assurance,
    /// The value's status.
    pub status: Status,
    /// The date the value was read, ISO 8601.
    pub read: String,
    /// The date by which it is read again, ISO 8601.
    pub recheck_due: String,
    /// Who confirmed it, for `confirmed` and `verified` values.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub confirmed_by: Option<String>,
    /// When it was confirmed, ISO 8601.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub confirmed_on: Option<String>,
    /// A value given beside this one as guidance only, such as the NBCS 2026 figure (FO-1).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub guidance: Option<Guidance>,
    /// A note shown with the value.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub note: Option<String>,
    /// The answers its figures rest on, each with its row, or none for the value as a whole.
    /// Never written to or read from a file: only [`crate::answered`] sets it, so no sheet can
    /// arrive with one (B0.27 R13).
    #[serde(skip)]
    pub answers: Vec<(Option<usize>, ByAnswer)>,
}

/// The answer a figure rests on: who gave it, when, and the source they named (B0.27 R12).
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct ByAnswer {
    /// The question it answers.
    pub question: String,
    /// Who answered.
    pub by: String,
    /// When, ISO 8601 date.
    pub on: String,
    /// The source they named.
    pub source: String,
}

/// A figure shown beside a statutory value as guidance only.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct Guidance {
    /// The guidance's source, for example `NBCS 2026 Part F`.
    pub source: String,
    /// The guidance value, in the value's unit.
    pub value: f64,
    /// Its clause or part.
    pub clause: String,
}

/// How a table is applied.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "snake_case")]
pub enum Method {
    /// The plot is cut into slices at the rows' upper bounds, from zero; each slice is
    /// multiplied by its row's value and the products summed (UP bye-laws 2025 § 3.2.2).
    Telescopic,
    /// The plot up to the lower bound of its own row at the rate of the row before it, and the
    /// rest at its own: the other reading of the same clause (B0.27, open question 1). Only a
    /// person's answer sets it, so no sheet carries it.
    #[serde(skip)]
    OneBelow,
    /// Every row whose conditions hold is read and the largest value is taken: a setback by
    /// the use's own table and by the building's height (UP bye-laws 2025 § 3.2.4.9 Note-5).
    Largest,
}

/// A value: a number in the value's unit, or one of the words the format allows.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(untagged)]
pub enum Amount {
    /// A number in the value's unit.
    Number(f64),
    /// `after_setbacks` (coverage limited only by the setbacks), `no_restriction` (height or
    /// FAR), or a word for a recorded value.
    Word(String),
}

/// One row of a table: its conditions and its value.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct Row {
    /// Plot area range in m², `[from, to)`; `null` for an open end.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub plot_area: Option<Range>,
    /// Road width range in m.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub road_width: Option<Range>,
    /// Building height range in m.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub height: Option<Range>,
    /// The area class the row applies to.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub area_class: Option<AreaClass>,
    /// The row's own clause, where its cell is quoted on its own; else the value's clause.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub clause: Option<String>,
    /// The printed page of the row's quotation, where known.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub page: Option<String>,
    /// SHA-256 of the row's quotation; the text is kept outside the repository (D-111).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub quote_sha256: Option<String>,
    /// The source holding the row's quotation, where it is not the value's (B0.20).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub source: Option<String>,
    /// The source that changed when or where the row applies, leaving its figure as printed
    /// (B0.20).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub amended_by: Option<String>,
    /// What the figure depends on that the application cannot see, in plain words, such as
    /// light and air for the rooms (B0.22).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub condition: Option<String>,
    /// The row's value.
    pub value: Amount,
}

/// A range that includes its lower bound and excludes its upper; `None` is open.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
pub struct Range(pub Option<f64>, pub Option<f64>);

/// Written as `[from, to]`: two items, each a number or `null`. Described as a list of two,
/// not with `prefixItems`, so the boundary's type generator reads it as a pair.
#[cfg(feature = "schema")]
impl schemars::JsonSchema for Range {
    fn schema_name() -> std::borrow::Cow<'static, str> {
        "Range".into()
    }
    fn json_schema(_: &mut schemars::SchemaGenerator) -> schemars::Schema {
        schemars::json_schema!({
            "description": "`[from, to]`: from included, to excluded; `null` for an open end.",
            "type": "array",
            "items": {"type": ["number", "null"]},
            "minItems": 2,
            "maxItems": 2
        })
    }
}

/// The area class of the plot under the master plan (UP bye-laws 2025, definitions 20, 21
/// and 58).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "snake_case")]
pub enum AreaClass {
    /// Demarcated as built-up area by the authority under its master plan.
    BuiltUp,
    /// Every other area.
    NonBuiltUp,
}

/// The legal force of a value's source here (plan § 4.8).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "snake_case")]
pub enum Adoption {
    /// Legal force here: the bye-laws, and codes they adopt by name.
    Statutory,
    /// Guidance not adopted into law here.
    Professional,
}

/// How sure a value is (plan § 4.3).
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub enum Assurance {
    /// AI research, no source checked.
    A0,
    /// Source and clause recorded, not yet checked by a person.
    A1,
    /// Checked by a person.
    A2,
    /// Checked against the text and tested on worked examples; ships with the product.
    A3,
}

impl Value {
    /// Whether the value is verified by Claude's second reading and by no person.
    #[must_use]
    pub fn is_second_reading(&self) -> bool {
        self.status == Status::Verified
            && self.assurance <= Assurance::A1
            && self.confirmed_by.as_deref() == Some(SECOND_READING)
    }

    /// Whether two copies of a value give the same figures in the same way: the value, the
    /// table, the unit and the method. The source and the status are not figures (B0.9).
    #[must_use]
    pub fn same_figures(&self, other: &Self) -> bool {
        (&self.value, &self.rows, &self.unit, &self.method)
            == (&other.value, &other.rows, &other.unit, &other.method)
    }
}

/// A value's status (plan § 4.3). Ordered from the weakest.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "snake_case")]
pub enum Status {
    /// Researched and not yet confirmed: a visible mark everywhere.
    Unverified,
    /// Added and confirmed by a user, then shared.
    Community,
    /// Confirmed by the project's designer.
    Confirmed,
    /// Checked by us against the text and the reference sites.
    Verified,
}
