//! Programme templates by project type (B0.12, module `data.templates`).
//!
//! One file per template in `crates/model/catalogue/templates/`, each stating its format
//! version. Templates resolve in three layers, like the catalogue (D-074): the standard built
//! into the core, then the office's, then the project's; a template of the same name in a
//! higher layer wins. A faulty file is refused alone with `data.templates.invalid_file`,
//! naming its file and line; the last good version of that file stays in use, or, when there
//! is none, the layer below (D-102 item 8).

use std::collections::BTreeMap;

use serde::{Deserialize, Serialize};

use crate::catalogue::Catalogue;
use crate::programme::{Row, Size};

/// The template format this core reads.
pub const FORMAT_VERSION: u32 = 1;

macro_rules! template {
    ($name:literal) => {
        (
            concat!("templates/", $name),
            include_str!(concat!("../../../model/catalogue/templates/", $name)),
        )
    };
}

/// The standard templates built into the core, by their path under `crates/model/catalogue/`.
pub const STANDARD: &[(&str, &str)] = &[
    template!("house-2bed.json"),
    template!("house-3bed.json"),
    template!("house-4bed.json"),
    template!("apartment-1bed.json"),
    template!("apartment-2bed.json"),
    template!("apartment-3bed.json"),
    template!("apartment-4bed.json"),
    template!("office-floor.json"),
    template!("school-block.json"),
    template!("clinic.json"),
];

/// The range of grid spacings a template's buildings are planned on.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "lowercase")]
pub enum GridRange {
    /// 3.0 m to 5.4 m.
    Residential,
    /// 6.0 m to 9.0 m.
    Office,
    /// 7.5 m to 8.4 m.
    Parking,
}

/// One programme template.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct Template {
    /// Its name, the same as its file's, such as `house-3bed`.
    pub template: String,
    /// The template format it is written in.
    pub format_version: u32,
    /// English label.
    pub label: String,
    /// The kind of project, such as `house` or `office`.
    pub project_type: String,
    /// The range its grid is proposed in.
    pub grid_range: GridRange,
    /// Circulation as a share of carpet, added to it.
    pub circulation: f64,
    /// Where it comes from.
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub about: String,
    /// The spaces: type, count, size, and level or unit when given.
    pub spaces: Vec<Row>,
}

/// A template file that cannot be used: `data.templates.invalid_file`, and a message
/// `<file>, line <n>: <fault>`.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct TemplateError {
    /// What is wrong.
    pub message: String,
}

impl TemplateError {
    /// The code: `data.templates.invalid_file`.
    #[must_use]
    pub fn code(&self) -> &'static str {
        "data.templates.invalid_file"
    }
}

/// The last good text of each layer file, by `office/<file>` or `project/<file>`. Kept by the
/// caller and given back at the next load.
pub type LastGood = BTreeMap<String, String>;

/// The templates in use, resolved from their layers.
#[derive(Debug, Clone, Default)]
pub struct TemplateSet {
    templates: BTreeMap<String, Template>,
    /// The files refused, each with its file and line.
    pub refused: Vec<TemplateError>,
    /// The last good text of each office and project file, for the next load.
    pub last_good: LastGood,
}

/// The line on which `word` first appears quoted, else bare; 1 when not found.
fn line_of(text: &str, word: &str) -> usize {
    let at = text
        .find(&format!("\"{word}\""))
        .or_else(|| text.find(word))
        .unwrap_or(0);
    text[..at].matches('\n').count() + 1
}

/// Reads and checks one template file named `file` (`house-3bed.json`).
fn read(catalogue: &Catalogue, file: &str, text: &str) -> Result<Template, TemplateError> {
    let fault = |line: usize, what: String| TemplateError {
        message: format!("{file}, line {line}: {what}"),
    };
    let t: Template =
        serde_json::from_str(text).map_err(|e| fault(e.line().max(1), e.to_string()))?;
    if t.format_version != FORMAT_VERSION {
        return Err(fault(
            line_of(text, "format_version"),
            format!(
                "format version {} is not known; this core reads version {FORMAT_VERSION}",
                t.format_version
            ),
        ));
    }
    let stem = file.strip_suffix(".json").unwrap_or(file);
    if t.template != stem {
        return Err(fault(
            line_of(text, &t.template),
            format!(
                "the template is named {}, but its file is {file}",
                t.template
            ),
        ));
    }
    if !(t.circulation.is_finite() && t.circulation >= 0.0 && t.circulation <= 10.0) {
        return Err(fault(
            line_of(text, "circulation"),
            format!("a circulation share of {} cannot be", t.circulation),
        ));
    }
    // Rows are found in the text in order, so each fault points at its own row.
    let mut from = 0usize;
    for r in &t.spaces {
        let key = format!("\"{}\"", r.space_type);
        let at = text[from..].find(&key).map_or(from, |i| from + i);
        let line = text[..at].matches('\n').count() + 1;
        from = at + key.len();
        if catalogue.space_type(&r.space_type).is_none() {
            return Err(fault(line, format!("unknown space type {}", r.space_type)));
        }
        if r.count == 0 {
            return Err(fault(
                line,
                format!("{}: a count of 0 cannot be", r.space_type),
            ));
        }
        match &r.size {
            Size::Preset(s) if ["S", "M", "L"].contains(&s.as_str()) => {}
            Size::Preset(s) => {
                return Err(fault(
                    line,
                    format!("{}: size {s:?} is not S, M or L", r.space_type),
                ));
            }
            Size::Given([w, d]) if w.is_finite() && d.is_finite() && *w > 0.0 && *d > 0.0 => {}
            Size::Area { area } if area.is_finite() && *area > 0.0 => {}
            Size::Area { area } => {
                return Err(fault(
                    line,
                    format!("{}: an area of {area} m² cannot be", r.space_type),
                ));
            }
            Size::Given([w, d]) => {
                return Err(fault(
                    line,
                    format!("{}: a size of {w} by {d} m cannot be", r.space_type),
                ));
            }
        }
    }
    Ok(t)
}

impl TemplateSet {
    /// Resolves the templates: `standard` (paths `templates/<file>`), then the `office`
    /// files, then the `project` files (plain file names). A faulty office or project file
    /// is refused and its version in `last_good` used instead, if it reads; otherwise the
    /// layer below stays. A faulty standard file is refused too.
    #[must_use]
    pub fn load(
        catalogue: &Catalogue,
        standard: &[(&str, &str)],
        office: &[(&str, &str)],
        project: &[(&str, &str)],
        last_good: &LastGood,
    ) -> Self {
        let mut set = Self::default();
        for (path, text) in standard {
            let file = path.strip_prefix("templates/").unwrap_or(path);
            match read(catalogue, file, text) {
                Ok(t) => {
                    set.templates.insert(t.template.clone(), t);
                }
                Err(e) => set.refused.push(e),
            }
        }
        for (layer, files) in [("office", office), ("project", project)] {
            for (file, text) in files {
                let key = format!("{layer}/{file}");
                match read(catalogue, file, text) {
                    Ok(t) => {
                        set.last_good.insert(key, (*text).to_string());
                        set.templates.insert(t.template.clone(), t);
                    }
                    Err(e) => {
                        set.refused.push(e);
                        if let Some(old) = last_good.get(&key)
                            && let Ok(t) = read(catalogue, file, old)
                        {
                            set.last_good.insert(key, old.clone());
                            set.templates.insert(t.template.clone(), t);
                        }
                    }
                }
            }
        }
        set
    }

    /// A template by name.
    #[must_use]
    pub fn get(&self, id: &str) -> Option<&Template> {
        self.templates.get(id)
    }

    /// The names of the templates in use, in name order.
    pub fn ids(&self) -> impl Iterator<Item = &str> {
        self.templates.keys().map(String::as_str)
    }
}

/// The standard templates, read once over the built-in catalogue.
#[must_use]
pub fn standard() -> &'static TemplateSet {
    static S: std::sync::OnceLock<TemplateSet> = std::sync::OnceLock::new();
    S.get_or_init(|| {
        TemplateSet::load(
            crate::catalogue::catalogue(),
            STANDARD,
            &[],
            &[],
            &LastGood::new(),
        )
    })
}
