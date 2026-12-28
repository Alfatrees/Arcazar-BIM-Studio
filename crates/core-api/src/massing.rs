//! The question `massing.propose` (B0.7, R25): equal rectangular elements inside the buildable
//! shape, as large as the bye-law and the share asked for allow. The agent chooses how many,
//! how many floors and what share of the permitted floor area; the core works out every
//! position and size, and checks each candidate by the same rules as the model.

use core_rules::{Amount, Block, Outcome, SiteCheck};
use fit::{Frame, LEAST_SIDE, Rows};
use geom2d::{Outline, Region, Shape, Vertex, math, tolerance};
use model::{ErrorCode, ModelError, Session};
use serde::{Deserialize, Serialize};

mod fit;

/// Nothing can be proposed: the message says why.
pub const NO_MASSING: &str = "core.api.no_massing";
/// The floor-to-floor height when none is given, m: a starting value, not a rule.
const FLOOR_HEIGHT: f64 = 3.0;
/// The space between elements when none is given, m: a starting value, not a rule.
const GAP: f64 = 6.0;
/// Sides are cut down to this module, m, so that they read as round figures.
const MODULE: f64 = 0.05;
/// `massing.propose`'s arguments.
#[derive(Debug, Clone, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct MassingArgs {
    /// How many equal elements, 1 to 6.
    pub blocks: u32,
    /// Floors of each, 1 to 100.
    pub floors: u32,
    /// The share of the floor area allowed at the base ratio to use, above 0 and up to 1.
    pub share: f64,
    /// Floor-to-floor height, m; 3 when not given.
    #[serde(default)]
    pub floor_height: Option<f64>,
    /// Space between elements, m; 6 when not given.
    #[serde(default)]
    pub gap: Option<f64>,
}

/// An element as `block.add` takes it, without its identity and parent.
#[derive(Debug, Clone, Serialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct MassingElement {
    /// Name.
    pub name: String,
    /// Footprint.
    pub footprint: model::FootprintArg,
    /// Floors.
    pub floors: u32,
    /// Floor-to-floor height, m.
    pub floor_height: f64,
    /// Base level, m.
    pub base_level: f64,
}

/// The rule check of a candidate, by the same rules as the model's.
#[derive(Debug, Clone, Copy, Serialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct MassingOutcomes {
    /// Every element inside the buildable shape.
    pub envelope: Outcome,
    /// Ground coverage.
    pub coverage: Outcome,
    /// Floor area ratio.
    pub floor_area_ratio: Outcome,
    /// Height.
    pub height: Outcome,
}

/// What kept a candidate below the share asked for.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "snake_case")]
pub enum LimitedBy {
    /// The ground coverage allowed.
    Coverage,
    /// The room inside the buildable shape.
    Space,
}

/// One proposed massing.
#[derive(Debug, Clone, Serialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct MassingCandidate {
    /// Its number, from 1, best first.
    pub number: u32,
    /// How the elements stand, in words.
    pub arrangement: String,
    /// The elements.
    pub elements: Vec<MassingElement>,
    /// The footprint of each, m².
    pub footprint_area: f64,
    /// The floor area of all, m².
    pub floor_area: f64,
    /// The share of the floor area allowed at the base ratio it uses.
    pub share: f64,
    /// What kept it below the share asked for, if anything did.
    pub limited_by: Option<LimitedBy>,
    /// The rule check.
    pub outcomes: MassingOutcomes,
}

/// `massing.propose`'s answer.
#[derive(Debug, Clone, Serialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct MassingAnswer {
    /// The candidates, most floor area first. At most three.
    pub candidates: Vec<MassingCandidate>,
    /// The floor area allowed at the base ratio, m².
    pub permitted_floor_area: f64,
    /// True when a rule value used is not verified.
    pub unverified: bool,
    /// True when a figure used rests on a person's answer (B0.27 R13).
    pub by_answer: bool,
    /// What was assumed, in words.
    pub notes: Vec<String>,
}

fn none(why: impl Into<String>) -> ModelError {
    ModelError::new(ErrorCode::InvalidArgument, why).with_module_code(NO_MASSING)
}

fn bad(why: &str) -> ModelError {
    ModelError::new(
        ErrorCode::InvalidArgument,
        format!("massing.propose: {why}"),
    )
    .with_module_code(crate::BAD_REQUEST)
}

fn shape(outlines: &[Vec<[f64; 3]>]) -> Result<Shape, ModelError> {
    let regions = outlines
        .iter()
        .map(|o| {
            let v = o.iter().map(|[x, y, b]| Vertex::new(*x, *y, *b)).collect();
            Region::new(Outline::new(v), Vec::new())
        })
        .collect();
    Shape::new(regions).map_err(|e| none(e.message))
}

/// How the elements stand, in words.
fn arrangement(rows: Rows, f: &Frame) -> String {
    let side = if f.longest {
        "the longest side"
    } else {
        "another side"
    };
    match (rows.across, rows.along) {
        (1, 1) => "One element".to_string(),
        (_, 1) => format!("In a row along {side}"),
        (1, _) => format!("In a row away from {side}"),
        (_, n) => format!("In {n} rows along {side}"),
    }
}

/// A side cut down to the module.
fn cut(side: f64) -> f64 {
    ((side + tolerance::LENGTH) / MODULE).floor() * MODULE
}

/// The corners of a box, counter-clockwise, as the rules read them.
fn corners(b: &model::BoxArg) -> Vec<[f64; 3]> {
    let (cos, sin) = (math::cos(b.rotation), math::sin(b.rotation));
    let (w, d) = (b.width / 2.0, b.depth / 2.0);
    [(-w, -d), (w, -d), (w, d), (-w, d)]
        .map(|(u, v)| {
            [
                b.centre[0] + u * cos - v * sin,
                b.centre[1] + u * sin + v * cos,
                0.0,
            ]
        })
        .to_vec()
}

fn outcomes(c: &SiteCheck) -> MassingOutcomes {
    let worst = c
        .blocks
        .iter()
        .map(|b| b.outcome)
        .find(|o| *o != Outcome::Pass);
    MassingOutcomes {
        envelope: worst.unwrap_or(Outcome::Pass),
        coverage: c.coverage.outcome,
        floor_area_ratio: c.far.outcome,
        height: c.height.outcome,
    }
}

fn validated(a: &MassingArgs) -> Result<(f64, f64), ModelError> {
    if !(1..=6).contains(&a.blocks) {
        return Err(bad("blocks must be 1 to 6"));
    }
    if !(1..=100).contains(&a.floors) {
        return Err(bad("floors must be 1 to 100"));
    }
    if !(a.share > 0.0 && a.share <= 1.0) {
        return Err(bad("share must be above 0 and up to 1"));
    }
    let height = a.floor_height.unwrap_or(FLOOR_HEIGHT);
    if !(height > 0.0 && height <= 20.0) {
        return Err(bad("floor_height must be above 0 and up to 20 m"));
    }
    let gap = a.gap.unwrap_or(GAP);
    if !(0.0..=100.0).contains(&gap) {
        return Err(bad("gap must be 0 to 100 m"));
    }
    Ok((height, gap))
}

/// Answers `massing.propose`.
///
/// # Errors
///
/// `core.api.bad_request` for an argument out of range; [`NO_MASSING`] when there is no
/// bye-law, no buildable shape or floor area, no room, or the site has elements already.
pub(crate) fn propose(session: &Session, a: &MassingArgs) -> Result<MassingAnswer, ModelError> {
    let (height, gap) = validated(a)?;
    let m = session.model();
    let sheet = model::rules::in_force(m)
        .ok_or_else(|| none("No bye-law governs this project yet, so nothing can be proposed"))?;
    let sheet = sheet.as_ref();
    if !model::rules::blocks(m).is_empty() {
        return Err(none(
            "The site already has elements. A massing is proposed for an empty site",
        ));
    }
    let mut site = model::rules::inputs(m)
        .map_err(|e| model::rules::model_error(&e))?
        .0;
    // The rules that depend on the building's height are read for the height asked for.
    let total_height = f64::from(a.floors) * height;
    site.building_height = Some(total_height);
    let envelope = core_rules::envelope(sheet, &site).map_err(|e| none(e.message))?;
    let allowed = core_rules::permissible(sheet, &site);
    let figure = |f: &core_rules::Figure| match f.value {
        Some(Amount::Number(n)) => Some(n),
        _ => None,
    };
    let permitted = figure(&allowed.base_floor_area).ok_or_else(|| {
        none(allowed.base_floor_area.reason.as_ref().map_or_else(
            || "The bye-law gives no floor area for this site".to_string(),
            |r| r.message.clone(),
        ))
    })?;
    let frames = Frame::all(&shape(&envelope.outlines)?)?;
    if frames.is_empty() {
        return Err(none("The setbacks leave nothing to build on"));
    }
    let n = f64::from(a.blocks);
    let floors = f64::from(a.floors);
    let wanted = permitted * a.share / (n * floors);
    let covered = figure(&allowed.coverage_area).map(|c| c / n);
    let area = covered.map_or(wanted, |c| c.min(wanted));
    if area < LEAST_SIDE * LEAST_SIDE {
        return Err(none(format!(
            "Each element would have only {area:.2} m² a floor. Ask for fewer floors, fewer elements or a larger share"
        )));
    }
    let mut found = Vec::new();
    let close = Rows::close(a.blocks, gap);
    let simple = close.len();
    let mut largest = 0.0_f64;
    for (i, rows) in close
        .into_iter()
        .chain(Rows::loose(a.blocks, gap))
        .enumerate()
    {
        // The looser arrangements only where no simple one gives what was asked.
        if i >= simple && largest > area * 0.99 {
            break;
        }
        // Along another side only where that gives clearly more than along the longest.
        let mut best: Option<(&Frame, fit::Fit)> = None;
        for f in &frames {
            let reached = best.as_ref().map_or(0.0, |(_, b)| b.size.0 * b.size.1);
            if reached > area * 0.99 {
                break;
            }
            if let Some(fit) = rows.largest(f, area)
                && fit.size.0 * fit.size.1 > reached * 1.01
            {
                best = Some((f, fit));
            }
        }
        let Some((frame, fit)) = best else { continue };
        largest = largest.max(fit.size.0 * fit.size.1);
        let Some(places) = rows.places(frame, &fit) else {
            continue;
        };
        let mut size = (cut(fit.size.0), cut(fit.size.1));
        // A side a hair below the module must not take the whole over what is allowed.
        if size.0 * size.1 > area + tolerance::AREA / (n * floors) {
            size.0 -= MODULE;
        }
        // The cut sides leave a little more space between the elements, never less.
        let boxes = |size: (f64, f64)| -> Vec<model::BoxArg> {
            // The same box is written with the least turn, its sides exchanged if need be.
            let quarter = math::PI / 2.0;
            let quarters = (frame.turn / quarter).round();
            let odd = quarters.rem_euclid(2.0) > 0.5;
            let (width, depth) = if odd { (size.1, size.0) } else { size };
            places
                .iter()
                .map(|c| {
                    let at = frame.out(*c);
                    model::BoxArg {
                        centre: [at.x, at.y],
                        width,
                        depth,
                        rotation: frame.turn - quarters * quarter,
                    }
                })
                .collect()
        };
        let checked = |size: (f64, f64)| {
            let blocks: Vec<Block> = boxes(size)
                .iter()
                .map(|b| Block {
                    footprint: corners(b),
                    height: total_height,
                    floor_area: size.0 * size.1 * floors,
                })
                .collect();
            let mut found = outcomes(&core_rules::check(sheet, &site, &blocks));
            // The condition of the height names the most floors: more than those break it too.
            if model::rules::too_many_floors(&allowed.height, a.floors) {
                found.height = Outcome::Fail;
            }
            found
        };
        // The rules measure what lies outside by area, finer than the length tolerance the fit
        // was found with, so an element on the very edge is drawn in by a module.
        let mut outcomes = checked(size);
        if outcomes.envelope == Outcome::Fail {
            size = (size.0 - MODULE, size.1 - MODULE);
            outcomes = checked(size);
        }
        if outcomes.envelope == Outcome::Fail || size.0.min(size.1) < LEAST_SIDE {
            continue;
        }
        let elements = boxes(size)
            .into_iter()
            .zip(1..)
            .map(|(b, i)| MassingElement {
                name: format!("Element {i}"),
                footprint: model::FootprintArg::Box(b),
                floors: a.floors,
                floor_height: height,
                base_level: 0.0,
            })
            .collect();
        let each = size.0 * size.1;
        let floor_area = each * n * floors;
        let limited_by = if !tolerance::same_area(fit.size.0 * fit.size.1, area) {
            Some(LimitedBy::Space)
        } else if !tolerance::same_area(area, wanted) {
            Some(LimitedBy::Coverage)
        } else {
            None
        };
        found.push(MassingCandidate {
            number: 0,
            arrangement: arrangement(rows, frame),
            elements,
            footprint_area: each,
            floor_area,
            share: floor_area / permitted,
            limited_by,
            outcomes,
        });
    }
    if found.is_empty() {
        return Err(none(format!(
            "The buildable shape has no room for {}",
            if a.blocks == 1 {
                "an element".to_string()
            } else {
                format!("{} elements with {gap} m between them", a.blocks)
            }
        )));
    }
    found.sort_by(|x, y| y.floor_area.total_cmp(&x.floor_area));
    found.truncate(3);
    for (c, i) in found.iter_mut().zip(1..) {
        c.number = i;
    }
    let mut notes = Vec::new();
    if a.floor_height.is_none() {
        notes.push("Floor height 3 m: a starting value, not a rule".to_string());
    }
    if a.gap.is_none() && a.blocks > 1 {
        notes.push("6 m between elements: a starting value, not a rule".to_string());
    }
    if let Some(why) = &allowed.coverage_area.reason {
        notes.push(format!(
            "No limit of ground coverage was used: {}",
            why.message
        ));
    }
    let traces = [
        &envelope.trace,
        &allowed.base_floor_area.trace,
        &allowed.coverage_area.trace,
        &allowed.height.trace,
    ];
    Ok(MassingAnswer {
        candidates: found,
        permitted_floor_area: permitted,
        unverified: traces.iter().any(|t| t.unverified),
        by_answer: traces.iter().any(|t| t.answered()),
        notes,
    })
}

/// `massing.met`'s arguments: what was asked for. What is not given is not judged.
#[derive(Debug, Clone, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct MetArgs {
    /// How many elements.
    #[serde(default)]
    pub blocks: Option<u32>,
    /// Floors of each.
    #[serde(default)]
    pub floors: Option<u32>,
    /// The most floors any may have.
    #[serde(default)]
    pub most_floors: Option<u32>,
    /// The least share of the floor area allowed at the base ratio, 0 to 1.
    #[serde(default)]
    pub least_share: Option<f64>,
}

/// Elements with the same floors, in `massing.met`'s answer.
#[derive(Debug, Clone, Serialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct FloorsOf {
    /// How many elements are alike.
    pub elements: u32,
    /// The floors of each.
    pub floors: u32,
    /// From floor to floor, m; none for a sketch whose height is not set.
    pub floor_height: Option<f64>,
}

/// `massing.met`'s answer.
#[derive(Debug, Clone, Serialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct MetAnswer {
    /// Everything asked for is there.
    pub met: bool,
    /// What is missing, in words.
    pub unmet: Vec<String>,
    /// Elements on the site.
    pub elements: u32,
    /// The floors of the elements, those that are alike together.
    pub floors: Vec<FloorsOf>,
    /// The floor area of all, m².
    pub floor_area: f64,
    /// The floor area allowed at the base ratio, m²; none when no rule gives it.
    pub permitted_floor_area: Option<f64>,
    /// The share of it used.
    pub share: Option<f64>,
}

/// Answers `massing.met`: the model compared with what was asked for.
///
/// # Errors
///
/// `core.api.bad_request` for a share outside 0 to 1.
pub(crate) fn met(session: &Session, a: &MetArgs) -> Result<MetAnswer, ModelError> {
    if a.least_share.is_some_and(|s| !(0.0..=1.0).contains(&s)) {
        return Err(ModelError::new(
            ErrorCode::InvalidArgument,
            "massing.met: least_share must be 0 to 1",
        )
        .with_module_code(crate::BAD_REQUEST));
    }
    let m = session.model();
    let mut kinds: Vec<FloorsOf> = Vec::new();
    for o in m.objects.values() {
        // The same objects the floor area counts: blocks, and sketches with floors.
        let (floors, floor_height) = match &o.body {
            model::Body::Block {
                floors,
                floor_height,
                ..
            } => (Some(*floors), Some(*floor_height)),
            model::Body::Sketch {
                shape:
                    model::SketchShape::Box {
                        floors,
                        floor_height,
                        ..
                    }
                    | model::SketchShape::Free {
                        floors,
                        floor_height,
                        ..
                    },
                ..
            } => (*floors, *floor_height),
            _ => (None, None),
        };
        let Some(floors) = floors else { continue };
        let alike = kinds.iter_mut().find(|k| {
            k.floors == floors
                && match (k.floor_height, floor_height) {
                    (Some(a), Some(b)) => tolerance::same_length(a, b),
                    (a, b) => a == b,
                }
        });
        if let Some(k) = alike {
            k.elements += 1;
        } else {
            kinds.push(FloorsOf {
                elements: 1,
                floors,
                floor_height,
            });
        }
    }
    let floors: Vec<u32> = kinds.iter().map(|k| k.floors).collect();
    let elements = kinds.iter().map(|k| k.elements).sum();
    let floor_area: f64 = model::rules::blocks(m).iter().map(|b| b.floor_area).sum();
    let permitted_floor_area =
        model::rules::results(m)
            .ok()
            .and_then(|r| match r.permissible.base_floor_area.value {
                Some(Amount::Number(n)) if n > 0.0 => Some(n),
                _ => None,
            });
    let share = permitted_floor_area.map(|p| floor_area / p);
    let mut unmet = Vec::new();
    if let Some(n) = a.blocks.filter(|n| *n != elements) {
        unmet.push(format!("{n} elements were asked for; there are {elements}"));
    }
    if let Some(n) = a.floors.or(a.most_floors).filter(|_| floors.is_empty()) {
        unmet.push(format!("{n} floors were asked for; there is no element"));
    }
    if let Some(n) = a.floors
        && let Some(other) = floors.iter().find(|f| **f != n)
    {
        unmet.push(format!("{n} floors were asked for; there are {other}"));
    }
    if let Some(n) = a.most_floors
        && let Some(most) = floors.iter().max().filter(|f| **f > n)
    {
        unmet.push(format!(
            "At most {n} floors were asked for; there are {most}"
        ));
    }
    if let Some(least) = a.least_share {
        match (share, permitted_floor_area) {
            (Some(s), Some(p)) if s * p + tolerance::AREA >= least * p => {}
            (Some(s), _) => unmet.push(format!(
                "At least {}% of the permitted floor area was asked for; {}% is used",
                percent(least),
                percent(s)
            )),
            (None, _) => unmet.push(
                "A share of the permitted floor area was asked for; no rule gives that area"
                    .to_string(),
            ),
        }
    }
    Ok(MetAnswer {
        met: unmet.is_empty(),
        unmet,
        elements,
        floors: kinds,
        floor_area,
        permitted_floor_area,
        share,
    })
}

/// A share in per cent, to one decimal where it has one.
fn percent(share: f64) -> f64 {
    (share * 1000.0).round() / 10.0
}
