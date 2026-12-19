//! The planning grid of a block (B0.12, `core.model`): its lines, labels and bubbles, read
//! from the grid's record and its `arc.grid.*` properties (D-072).
//!
//! Lines across are spaced by `arc.grid.spacing_across` and numbered by default; lines along
//! by `arc.grid.spacing_along` and lettered, I and O skipped unless `arc.grid.skip_letters`
//! is false. Lengths are metres.

use geom2d::math::{cos, sin};
use serde::{Deserialize, Serialize};
use serde_json::Value;

use crate::error::{ErrorCode, ModelError};
use crate::id::ObjectId;
use crate::object::{Body, Model, Object};

/// How far a line runs past the outermost lines when `arc.grid.extension` is not set, metres.
pub const DEFAULT_EXTENSION: f64 = 1.5;

/// Which set a line belongs to.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "lowercase")]
pub enum Axis {
    /// Crosses the first direction: the lines placed left to right by the bays across.
    Across,
    /// Crosses the second direction: the lines placed bottom to top by the bays along.
    Along,
}

/// One grid line, ready to draw and to check against.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct GridLine {
    /// Its label, such as `3` or `C`, with the grid's prefix.
    pub label: String,
    /// Which set it belongs to.
    pub axis: Axis,
    /// Its distance from the grid's origin along its direction, metres.
    pub offset: f64,
    /// Where it starts and ends, site metres, including the extension.
    pub start: [f64; 2],
    /// See `start`.
    pub end: [f64; 2],
    /// The centre of each bubble: at the start, the end, both or none.
    pub bubbles: Vec<[f64; 2]>,
}

/// The bays of a grid: widths across and along, metres.
#[derive(Debug, Clone, PartialEq)]
pub struct Bays {
    /// Widths across, left to right.
    pub across: Vec<f64>,
    /// Widths along, bottom to top.
    pub along: Vec<f64>,
}

/// `count` labels starting at `first`. A number counts up; letters run A to Z, then AA, AB
/// and on, leaving out I and O when `skip_io`. A first label that is neither starts at A.
#[must_use]
pub fn labels(first: &str, count: usize, skip_io: bool) -> Vec<String> {
    if let Ok(n) = first.parse::<u64>() {
        return (0..count as u64).map(|i| (n + i).to_string()).collect();
    }
    let alphabet: Vec<char> = ('A'..='Z')
        .filter(|c| !(skip_io && (*c == 'I' || *c == 'O')))
        .collect();
    let base = alphabet.len();
    let start = letters_index(first, &alphabet).unwrap_or(0);
    (start..start + count)
        .map(|i| letters_of(i, &alphabet, base))
        .collect()
}

/// The position of a label in the sequence A, B, … Z, AA, AB, …, from 0.
fn letters_index(label: &str, alphabet: &[char]) -> Option<usize> {
    if label.is_empty() {
        return None;
    }
    let base = alphabet.len();
    let mut n = 0usize;
    for ch in label.to_uppercase().chars() {
        let d = alphabet.iter().position(|a| *a == ch)?;
        n = n.checked_mul(base)?.checked_add(d + 1)?;
    }
    Some(n - 1)
}

/// The label at position `i` of the sequence A, B, … Z, AA, AB, ….
fn letters_of(i: usize, alphabet: &[char], base: usize) -> String {
    let mut n = i + 1;
    let mut out = Vec::new();
    while n > 0 {
        let d = (n - 1) % base;
        out.push(alphabet[d]);
        n = (n - 1) / base;
    }
    out.iter().rev().collect()
}

fn prop<'o>(o: &'o Object, id: &str) -> Option<&'o Value> {
    o.properties
        .get(id)
        .map(|r| &r.value)
        .filter(|v| !v.is_null())
}

fn list(o: &Object, id: &str) -> Vec<f64> {
    prop(o, id)
        .and_then(Value::as_array)
        .map(|a| a.iter().filter_map(Value::as_f64).collect())
        .unwrap_or_default()
}

impl Model {
    /// The grid of a block, if it has one: its identity.
    #[must_use]
    pub fn grid_of(&self, block: &ObjectId) -> Option<ObjectId> {
        self.objects
            .iter()
            .find(|(_, o)| {
                matches!(o.body, Body::Grid { .. })
                    && o.parent == crate::object::Parent::Object(block.clone())
            })
            .map(|(id, _)| id.clone())
    }

    /// The bays of a grid.
    ///
    /// # Errors
    ///
    /// `core.model.unknown_grid` when `id` is not a grid.
    pub fn grid_bays(&self, id: &ObjectId) -> Result<Bays, ModelError> {
        let o = self.grid_object(id)?;
        Ok(Bays {
            across: list(o, "arc.grid.spacing_across"),
            along: list(o, "arc.grid.spacing_along"),
        })
    }

    fn grid_object(&self, id: &ObjectId) -> Result<&Object, ModelError> {
        self.objects
            .get(id)
            .filter(|o| matches!(o.body, Body::Grid { .. }))
            .ok_or_else(|| {
                ModelError::new(
                    ErrorCode::UnknownIdentity,
                    format!("{} is not a grid", id.as_str()),
                )
                .with_module_code("core.model.unknown_grid")
            })
    }

    /// The lines of a grid, across first, each with its label, ends and bubbles.
    ///
    /// # Errors
    ///
    /// `core.model.unknown_grid` when `id` is not a grid.
    pub fn grid_lines(&self, id: &ObjectId) -> Result<Vec<GridLine>, ModelError> {
        let o = self.grid_object(id)?;
        let Body::Grid { origin, .. } = &o.body else {
            return Ok(Vec::new());
        };
        let text = |p: &str| prop(o, p).and_then(Value::as_str).map(str::to_string);
        let num = |p: &str| prop(o, p).and_then(Value::as_f64);
        let skip = prop(o, "arc.grid.skip_letters")
            .and_then(Value::as_bool)
            .unwrap_or(true);
        let prefix = text("arc.grid.prefix").unwrap_or_default();
        let ext = num("arc.grid.extension").unwrap_or(DEFAULT_EXTENSION);
        let turn = num("arc.grid.rotation").unwrap_or(0.0);
        let ends = text("arc.grid.bubble_ends").unwrap_or_else(|| "both".to_string());
        let first = |set: &str, labels_prop: &str, default_kind: &str| {
            text(set).unwrap_or_else(|| {
                let kind = text(labels_prop).unwrap_or_else(|| default_kind.to_string());
                if kind == "letters" { "A" } else { "1" }.to_string()
            })
        };
        let bays = self.grid_bays(id)?;
        let positions = |w: &[f64]| {
            let mut at = vec![0.0];
            let mut x = 0.0;
            for b in w {
                x += b;
                at.push(x);
            }
            at
        };
        let (xs, ys) = (positions(&bays.across), positions(&bays.along));
        let (wx, wy) = (
            xs.last().copied().unwrap_or(0.0),
            ys.last().copied().unwrap_or(0.0),
        );
        let (c, s) = (cos(turn), sin(turn));
        let place = |u: f64, v: f64| [origin[0] + u * c - v * s, origin[1] + u * s + v * c];
        let bubbles = |a: [f64; 2], b: [f64; 2]| match ends.as_str() {
            "start" => vec![a],
            "end" => vec![b],
            "none" => vec![],
            _ => vec![a, b],
        };
        let across_labels = labels(
            &first("arc.grid.first_across", "arc.grid.labels_across", "numbers"),
            xs.len(),
            skip,
        );
        let along_labels = labels(
            &first("arc.grid.first_along", "arc.grid.labels_along", "letters"),
            ys.len(),
            skip,
        );
        let mut out = Vec::with_capacity(xs.len() + ys.len());
        for (x, l) in xs.iter().zip(across_labels) {
            let (a, b) = (place(*x, -ext), place(*x, wy + ext));
            out.push(GridLine {
                label: format!("{prefix}{l}"),
                axis: Axis::Across,
                offset: *x,
                start: a,
                end: b,
                bubbles: bubbles(a, b),
            });
        }
        for (y, l) in ys.iter().zip(along_labels) {
            let (a, b) = (place(-ext, *y), place(wx + ext, *y));
            out.push(GridLine {
                label: format!("{prefix}{l}"),
                axis: Axis::Along,
                offset: *y,
                start: a,
                end: b,
                bubbles: bubbles(a, b),
            });
        }
        Ok(out)
    }
}
