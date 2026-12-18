//! The argument schema of every command, recorded per format version (B0.14, R15).
//!
//! Each command's arguments, as its types generate them, are kept in
//! `schema/commands/<name>.v<version>.json`. A change of fields under the same version is
//! a fault: the command needs a new version, with an upgrade step from the one before, and
//! a new file. A recorded file is never written again.

use std::collections::{BTreeMap, BTreeSet};
use std::path::{Path, PathBuf};

use serde_json::{Value, json};

use crate::registry::{COMMANDS, Registry, argument_schemas};

/// One command's argument schema at its current version.
#[derive(Debug, Clone, PartialEq)]
pub struct CommandSchema {
    /// The command, such as `zone.add`.
    pub name: String,
    /// Its current format version, from 1.
    pub version: u32,
    /// Its arguments' JSON Schema, whole, without descriptions.
    pub schema: Value,
    /// The version its upgrade step reads, for a version above 1.
    pub upgrades_from: Option<u32>,
}

/// The schema of every command of the standard registry at its current version.
#[must_use]
pub fn commands() -> Vec<CommandSchema> {
    let registry = Registry::standard();
    let mut g = schemars::SchemaGenerator::default();
    let roots = argument_schemas(&mut g);
    let defs: serde_json::Map<String, Value> = g
        .definitions()
        .iter()
        .map(|(k, v)| (k.clone(), v.clone()))
        .collect();
    COMMANDS
        .iter()
        .filter_map(|name| {
            let root = roots.get(name)?.as_value().clone();
            let version = registry.current_version(name)?;
            let mut used = BTreeSet::new();
            reach(&root, &defs, &mut used);
            let kept: serde_json::Map<String, Value> = used
                .into_iter()
                .filter_map(|d| defs.get(&d).map(|v| (d, v.clone())))
                .collect();
            let mut schema = json!({"root": root, "$defs": kept});
            strip(&mut schema);
            Some(CommandSchema {
                name: (*name).to_string(),
                version,
                schema,
                upgrades_from: (version > 1).then(|| version - 1),
            })
        })
        .collect()
}

/// Every definition `v` refers to, and those they refer to.
fn reach(v: &Value, defs: &serde_json::Map<String, Value>, used: &mut BTreeSet<String>) {
    match v {
        Value::Object(o) => {
            if let Some(name) = o
                .get("$ref")
                .and_then(Value::as_str)
                .and_then(|r| r.strip_prefix("#/$defs/"))
                && used.insert(name.to_string())
                && let Some(d) = defs.get(name)
            {
                reach(d, defs, used);
            }
            o.values().for_each(|x| reach(x, defs, used));
        }
        Value::Array(a) => a.iter().for_each(|x| reach(x, defs, used)),
        _ => {}
    }
}

/// The schema without its descriptions: rewording a comment is not a change of fields. A
/// property named `description` is a schema, not text, and stays.
fn strip(v: &mut Value) {
    match v {
        Value::Object(o) => {
            o.retain(|k, x| !(k == "description" && x.is_string()));
            o.values_mut().for_each(strip);
        }
        Value::Array(a) => a.iter_mut().for_each(strip),
        _ => {}
    }
}

/// The file of one command's schema at one version.
#[must_use]
pub fn file(folder: &Path, name: &str, version: u32) -> PathBuf {
    folder.join(format!("{name}.v{version}.json"))
}

/// The recorded schemas in `folder`, by command and version.
///
/// # Errors
///
/// A file that cannot be read, or whose name or text is not a recorded schema.
pub fn recorded(folder: &Path) -> Result<BTreeMap<(String, u32), Value>, String> {
    let mut out = BTreeMap::new();
    let entries = std::fs::read_dir(folder).map_err(|e| format!("{}: {e}", folder.display()))?;
    for entry in entries {
        let path = entry.map_err(|e| e.to_string())?.path();
        let Some(stem) = path
            .file_name()
            .and_then(|n| n.to_str())
            .and_then(|n| n.strip_suffix(".json"))
        else {
            continue;
        };
        let (name, version) = stem
            .rsplit_once(".v")
            .and_then(|(n, v)| Some((n.to_string(), v.parse::<u32>().ok()?)))
            .ok_or_else(|| format!("{}: not <command>.v<version>.json", path.display()))?;
        let text =
            std::fs::read_to_string(&path).map_err(|e| format!("{}: {e}", path.display()))?;
        let schema = serde_json::from_str(&text).map_err(|e| format!("{}: {e}", path.display()))?;
        out.insert((name, version), schema);
    }
    Ok(out)
}

/// What is wrong between the schemas as generated and as recorded, one line a fault, each
/// naming its command: a changed schema under a recorded version, a version not recorded,
/// and a version above 1 without an upgrade step from the one before.
#[must_use]
pub fn drift(current: &[CommandSchema], kept: &BTreeMap<(String, u32), Value>) -> Vec<String> {
    let mut faults = Vec::new();
    for c in current {
        match kept.get(&(c.name.clone(), c.version)) {
            None => faults.push(format!(
                "{} version {} has no recorded schema: record it in schema/commands/",
                c.name, c.version
            )),
            Some(s) if s != &c.schema => faults.push(format!(
                "{} changed its arguments under version {}: give it version {} with an upgrade \
                 step from {}",
                c.name,
                c.version,
                c.version + 1,
                c.version
            )),
            Some(_) => {}
        }
        if c.version > 1 && c.upgrades_from != Some(c.version - 1) {
            faults.push(format!(
                "{} version {} has no upgrade step from version {}",
                c.name,
                c.version,
                c.version - 1
            ));
        }
    }
    faults
}

/// Writes the schema of each command whose version has no file yet, and returns the files
/// written. A file already there is left as it is, so a changed schema still fails
/// [`drift`].
///
/// # Errors
///
/// A file that cannot be written.
pub fn record_missing(folder: &Path, current: &[CommandSchema]) -> Result<Vec<PathBuf>, String> {
    std::fs::create_dir_all(folder).map_err(|e| e.to_string())?;
    let mut written = Vec::new();
    for c in current {
        let path = file(folder, &c.name, c.version);
        if !path.exists() {
            let text = serde_json::to_string_pretty(&c.schema).map_err(|e| e.to_string())?;
            std::fs::write(&path, text + "\n").map_err(|e| format!("{}: {e}", path.display()))?;
            written.push(path);
        }
    }
    Ok(written)
}
