//! The question `massing.propose` (B0.7, R25): equal rectangular elements inside the buildable
//! shape, as large as the bye-law and the share asked for allow. The agent chooses how many,
//! how many floors and what share of the permitted floor area; the core works out every
//! position and size, and checks each candidate by the same rules as the model.

use core_rules::{Amount, Block, Outcome, SiteCheck};
use geom2d::{Outline, Point2, Region, Shape, Vertex, math, tolerance};
use model::{ErrorCode, ModelError, Session};
use serde::{Deserialize, Serialize};

/// Nothing can be proposed: the message says why.
pub const NO_MASSING: &str = "core.api.no_massing";
/// The floor-to-floor height when none is given, m: a starting value, not a rule.
const FLOOR_HEIGHT: f64 = 3.0;
/// The space between elements when none is given, m: a starting value, not a rule.
const GAP: f64 = 6.0;
/// Sides are cut down to this module, m, so that they read as round figures.
const MODULE: f64 = 0.05;
/// The shortest side worth proposing, m.
const LEAST_SIDE: f64 = 3.0;
/// Width over depth, tried from the squarest on.
const RATIOS: [f64; 13] = [
    1.0,
    1.25,
    0.8,
    1.5,
    2.0 / 3.0,
    2.0,
    0.5,
    2.5,
    0.4,
    3.0,
    1.0 / 3.0,
    4.0,
    0.25,
];
/// Positions tried along each side of the shape's extent.
const STEPS: u32 = 8;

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
    /// The candidates, best first: fewest breaches, then most floor area. At most three.
    pub candidates: Vec<MassingCandidate>,
    /// The floor area allowed at the base ratio, m².
    pub permitted_floor_area: f64,
    /// True when a rule value used is not verified.
    pub unverified: bool,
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

/// The frame a row of elements lies in: across the longest side of the buildable shape.
struct Frame {
    turn: f64,
    cos: f64,
    sin: f64,
}

impl Frame {
    fn of(shape: &Shape) -> Option<Self> {
        let e = shape
            .edges()
            .max_by(|a, b| a.length().total_cmp(&b.length()))?;
        let d = math::sub(e.end, e.start);
        let quarter = math::PI / 2.0;
        // The same rectangle turned by a quarter is one with its sides exchanged, which the
        // ratios cover, so the turn is kept within an eighth either way.
        let mut turn = math::atan2(d.y, d.x);
        while turn > quarter / 2.0 {
            turn -= quarter;
        }
        while turn <= -quarter / 2.0 {
            turn += quarter;
        }
        Some(Self {
            turn,
            cos: math::cos(turn),
            sin: math::sin(turn),
        })
    }

    fn out(&self, u: f64, v: f64) -> Point2 {
        Point2::new(u * self.cos - v * self.sin, u * self.sin + v * self.cos)
    }

    fn into(&self, p: Point2) -> (f64, f64) {
        (
            p.x * self.cos + p.y * self.sin,
            p.y * self.cos - p.x * self.sin,
        )
    }
}

/// How many elements stand across and along, and the space between them.
#[derive(Clone, Copy)]
struct Rows {
    across: u32,
    along: u32,
    gap: f64,
}

/// A layout that fits: the middle of the whole and the size of each element.
#[derive(Clone, Copy)]
struct Fit {
    middle: (f64, f64),
    size: (f64, f64),
}

impl Rows {
    /// The centre of each element in the frame.
    fn centres(self, fit: &Fit) -> Vec<(f64, f64)> {
        let place = |i: u32, n: u32, side: f64| {
            (f64::from(i) - (f64::from(n) - 1.0) / 2.0) * (side + self.gap)
        };
        (0..self.along)
            .flat_map(|j| (0..self.across).map(move |i| (i, j)))
            .map(|(i, j)| {
                (
                    fit.middle.0 + place(i, self.across, fit.size.0),
                    fit.middle.1 + place(j, self.along, fit.size.1),
                )
            })
            .collect()
    }
}

/// The corners of a rectangle of the frame, counter-clockwise.
fn corners(f: &Frame, c: (f64, f64), size: (f64, f64)) -> [Point2; 4] {
    let (w, d) = (size.0 / 2.0, size.1 / 2.0);
    [(-w, -d), (w, -d), (w, d), (-w, d)].map(|(u, v)| f.out(c.0 + u, c.1 + v))
}

fn fits(shape: &Shape, f: &Frame, rows: Rows, fit: &Fit) -> bool {
    rows.centres(fit).into_iter().all(|c| {
        let v = corners(f, c, fit.size)
            .map(|p| Vertex::new(p.x, p.y, 0.0))
            .to_vec();
        Shape::from_region(Region::new(Outline::new(v), Vec::new()))
            .is_ok_and(|s| geom2d::contains_shape(shape, &s))
    })
}

/// A side cut down to the module.
fn cut(side: f64) -> f64 {
    ((side + tolerance::LENGTH) / MODULE).floor() * MODULE
}

/// The largest layout of these rows whose elements are no larger than `area`, the squarest of
/// those that reach it.
fn largest(shape: &Shape, f: &Frame, rows: Rows, area: f64, middles: &[(f64, f64)]) -> Option<Fit> {
    let sized = |ratio: f64, a: f64| {
        let w = math::sqrt(a * ratio);
        (w, a / w)
    };
    for ratio in RATIOS {
        for middle in middles {
            let fit = Fit {
                middle: *middle,
                size: sized(ratio, area),
            };
            if fits(shape, f, rows, &fit) {
                return Some(fit);
            }
        }
    }
    let mut best: Option<(f64, Fit)> = None;
    for ratio in RATIOS {
        for middle in middles {
            let at = |a: f64| Fit {
                middle: *middle,
                size: sized(ratio, a),
            };
            let mut low = best.as_ref().map_or(LEAST_SIDE * LEAST_SIDE, |b| b.0);
            if !fits(shape, f, rows, &at(low)) {
                continue;
            }
            let mut high = area;
            for _ in 0..24 {
                let half = f64::midpoint(low, high);
                if fits(shape, f, rows, &at(half)) {
                    low = half;
                } else {
                    high = half;
                }
            }
            if best.as_ref().is_none_or(|b| low > b.0) {
                best = Some((low, at(low)));
            }
        }
    }
    best.map(|(_, fit)| grown(shape, f, rows, area, fit))
}

/// A layout that no longer grows in proportion may still grow along one side.
fn grown(shape: &Shape, f: &Frame, rows: Rows, area: f64, fit: Fit) -> Fit {
    let mut now = fit;
    for side in [0, 1, 0, 1] {
        let with = |s: f64| Fit {
            middle: now.middle,
            size: if side == 0 {
                (s, now.size.1)
            } else {
                (now.size.0, s)
            },
        };
        let (own, other) = if side == 0 {
            now.size
        } else {
            (now.size.1, now.size.0)
        };
        let (mut low, mut high) = (own, area / other);
        if fits(shape, f, rows, &with(high)) {
            low = high;
        }
        for _ in 0..24 {
            let half = f64::midpoint(low, high);
            if fits(shape, f, rows, &with(half)) {
                low = half;
            } else {
                high = half;
            }
        }
        now = with(low);
    }
    now
}

/// The middles tried: the shape's own, then a grid over its extent, nearest to it first.
fn middles(shape: &Shape, f: &Frame) -> Vec<(f64, f64)> {
    let ends: Vec<(f64, f64)> = shape.edges().map(|e| f.into(e.start)).collect();
    let low = ends
        .iter()
        .fold((f64::MAX, f64::MAX), |a, p| (a.0.min(p.0), a.1.min(p.1)));
    let high = ends
        .iter()
        .fold((f64::MIN, f64::MIN), |a, p| (a.0.max(p.0), a.1.max(p.1)));
    let own = geom2d::centroid(shape).map_or((0.0, 0.0), |c| f.into(c));
    let mut all = vec![
        (f64::midpoint(low.0, high.0), f64::midpoint(low.1, high.1)),
        own,
    ];
    for i in 1..STEPS {
        for j in 1..STEPS {
            let (s, t) = (
                f64::from(i) / f64::from(STEPS),
                f64::from(j) / f64::from(STEPS),
            );
            all.push((low.0 + (high.0 - low.0) * s, low.1 + (high.1 - low.1) * t));
        }
    }
    let from = |p: &(f64, f64)| {
        let (x, y) = (p.0 - own.0, p.1 - own.1);
        x * x + y * y
    };
    all[2..].sort_by(|a, b| from(a).total_cmp(&from(b)));
    all
}

fn arrangements(blocks: u32, gap: f64) -> Vec<(Rows, &'static str)> {
    let rows = |across, along| Rows { across, along, gap };
    match blocks {
        1 => vec![(rows(1, 1), "One element")],
        n => {
            let mut all = vec![
                (rows(n, 1), "In a row along the longest side"),
                (rows(1, n), "In a row away from the longest side"),
            ];
            if n >= 4 && n.is_multiple_of(2) {
                all.push((rows(n / 2, 2), "In two rows"));
            }
            all
        }
    }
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

fn breaches(o: &MassingOutcomes) -> usize {
    [o.envelope, o.coverage, o.floor_area_ratio, o.height]
        .iter()
        .filter(|x| **x == Outcome::Fail)
        .count()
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
    let sheet = &m
        .project
        .rules
        .as_ref()
        .and_then(|r| r.attached.as_ref())
        .ok_or_else(|| none("No bye-law governs this project yet, so nothing can be proposed"))?
        .sheet;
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
    let buildable = shape(&envelope.outlines)?;
    let frame =
        Frame::of(&buildable).ok_or_else(|| none("The setbacks leave nothing to build on"))?;
    let n = f64::from(a.blocks);
    let wanted = permitted * a.share / (n * f64::from(a.floors));
    let covered = figure(&allowed.coverage_area).map(|c| c / n);
    let area = covered.map_or(wanted, |c| c.min(wanted));
    let middles = middles(&buildable, &frame);
    let mut found = Vec::new();
    for (rows, words) in arrangements(a.blocks, gap) {
        let Some(fit) = largest(&buildable, &frame, rows, area, &middles) else {
            continue;
        };
        let mut size = (cut(fit.size.0), cut(fit.size.1));
        let checked = |size: (f64, f64)| {
            let blocks: Vec<Block> = rows
                .centres(&fit)
                .into_iter()
                .map(|c| Block {
                    footprint: corners(&frame, c, size).map(|p| [p.x, p.y, 0.0]).to_vec(),
                    height: total_height,
                    floor_area: size.0 * size.1 * f64::from(a.floors),
                })
                .collect();
            outcomes(&core_rules::check(sheet, &site, &blocks))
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
        // The cut sides leave a little more space between the elements, never less.
        let elements: Vec<MassingElement> = rows
            .centres(&fit)
            .into_iter()
            .zip(1..)
            .map(|(c, i)| {
                let at = frame.out(c.0, c.1);
                MassingElement {
                    name: format!("Element {i}"),
                    footprint: model::FootprintArg::Box(model::BoxArg {
                        centre: [at.x, at.y],
                        width: size.0,
                        depth: size.1,
                        rotation: frame.turn,
                    }),
                    floors: a.floors,
                    floor_height: height,
                    base_level: 0.0,
                }
            })
            .collect();
        let each = size.0 * size.1;
        let floor_area = each * n * f64::from(a.floors);
        let reached = fit.size.0 * fit.size.1;
        let limited_by = if !tolerance::same_area(reached, area) {
            Some(LimitedBy::Space)
        } else if !tolerance::same_area(area, wanted) {
            Some(LimitedBy::Coverage)
        } else {
            None
        };
        found.push(MassingCandidate {
            number: 0,
            arrangement: words.to_string(),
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
            "The buildable shape has no room for {} with {gap} m between them",
            if a.blocks == 1 {
                "an element".to_string()
            } else {
                format!("{} elements", a.blocks)
            }
        )));
    }
    found.sort_by(|x, y| {
        breaches(&x.outcomes)
            .cmp(&breaches(&y.outcomes))
            .then(y.floor_area.total_cmp(&x.floor_area))
    });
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
    Ok(MassingAnswer {
        candidates: found,
        permitted_floor_area: permitted,
        unverified: envelope.trace.unverified || allowed.base_floor_area.trace.unverified,
        notes,
    })
}
