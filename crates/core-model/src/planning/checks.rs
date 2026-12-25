//! The adjacency score (R2) and the six layout checks (R8, R13): adjacency, circulation,
//! wet stacking, minimums, daylight and overlap (B0.26). Each check runs on its own; one that cannot run is a
//! single `core.planning.check_failed` finding and the others still report.

use std::collections::{BTreeSet, VecDeque};

use geom2d::tolerance::LENGTH;
use serde::{Deserialize, Serialize};

use super::{LayoutIn, Placed, Severity, place};
use crate::catalogue::Catalogue;
use crate::error::ModelError;
use crate::geom;
use crate::programme::{PairRule, Relation};

/// A shared edge at least this long can take a door: "adjacent", metres.
pub const DOOR_WIDTH: f64 = 0.9;

/// The wall thickness planning assumes, metres: 230 mm (D-102 item 5). The plan snaps a
/// room's sides to its faces, half of it off a grid line (R7); rooms on its two faces share
/// it; an outside wall has its centre on the block's outline. The one value of the core:
/// `core-api` gives it when a question names no wall.
pub const WALL: f64 = 0.23;

/// Two rooms of a level that share more floor than this are told so, m² (B0.26).
const OVERLAP: f64 = 0.01;

/// One relationship and the spaces it concerns.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct PairResult {
    /// One space type.
    pub a: String,
    /// The other.
    pub b: String,
    /// Their relationship.
    pub relation: Relation,
    /// The spaces of either type on the level.
    pub spaces: Vec<String>,
}

/// What is met and not met of the relationships between the types on a level.
#[derive(Debug, Clone, PartialEq, Default, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct Score {
    /// Met.
    pub met: Vec<PairResult>,
    /// Not met.
    pub not_met: Vec<PairResult>,
}

/// One finding of a layout check.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct Finding {
    /// `adjacency`, `circulation`, `wet_stacking`, `minimums`, `daylight` or `overlap`.
    pub check: String,
    /// Such as `core.planning.unreachable`, or `core.planning.check_failed`.
    pub code: String,
    /// How much it matters.
    pub severity: Severity,
    /// The spaces it concerns.
    pub spaces: Vec<String>,
    /// The grid lines it concerns, when any.
    pub grid_lines: Vec<String>,
    /// Where to look, site metres.
    pub point: [f64; 2],
    /// What it says.
    pub message: String,
    /// True when it rests on a reference value, not the authority's rule (until B0.6).
    pub reference: bool,
}

fn centre(p: &Placed<'_>) -> [f64; 2] {
    geom2d::centroid(&p.shape).map_or([0.0, 0.0], |c| [c.x, c.y])
}

/// The wall two spaces share, metres: the length of their sides that touch plus the length
/// their straight sides face each other across one [`WALL`] (B0.18 T22, fault F22).
fn shared(a: &Placed<'_>, b: &Placed<'_>) -> f64 {
    let touching = geom2d::shared_boundary(&a.shape, &b.shape);
    let theirs: Vec<geom2d::Edge> = b.shape.edges().filter(|f| f.arc().is_none()).collect();
    let across: f64 = a
        .shape
        .edges()
        .filter(|e| e.arc().is_none())
        .map(|e| theirs.iter().map(|f| across_wall(&e, f)).sum::<f64>())
        .sum();
    touching + across
}

/// The length straight edges `e` and `f` run side by side one [`WALL`] apart, metres.
fn across_wall(e: &geom2d::Edge, f: &geom2d::Edge) -> f64 {
    use geom2d::math::{cross, dot, norm, scale, sub};
    let d = sub(e.end, e.start);
    let len = norm(d);
    if len <= LENGTH {
        return 0.0;
    }
    let u = scale(d, 1.0 / len);
    let off = |p: geom2d::Point2| cross(u, sub(p, e.start));
    let (o0, o1) = (off(f.start), off(f.end));
    if (o0 - o1).abs() > LENGTH || (o0.abs() - WALL).abs() > LENGTH {
        return 0.0;
    }
    let (t0, t1) = (dot(sub(f.start, e.start), u), dot(sub(f.end, e.start), u));
    let (lo, hi) = (t0.min(t1).max(0.0), t0.max(t1).min(len));
    if hi - lo > LENGTH { hi - lo } else { 0.0 }
}

fn score_of(placed: &[Placed<'_>], rel: &[PairRule]) -> Score {
    let present: BTreeSet<&str> = placed.iter().map(|p| p.input.space_type.as_str()).collect();
    let mut s = Score::default();
    for r in rel {
        if r.relation == Relation::None
            || r.a == r.b
            || !present.contains(r.a.as_str())
            || !present.contains(r.b.as_str())
        {
            continue;
        }
        let of = |t: &str| {
            placed
                .iter()
                .filter(|p| p.input.space_type == t)
                .collect::<Vec<_>>()
        };
        let (aa, bb) = (of(&r.a), of(&r.b));
        let pairs = || aa.iter().flat_map(|x| bb.iter().map(move |y| (*x, *y)));
        let door = |x: &Placed<'_>, y: &Placed<'_>| shared(x, y) >= DOOR_WIDTH - LENGTH;
        let met = match r.relation {
            Relation::Adjacent => pairs().any(|(x, y)| door(x, y)),
            Relation::Near => {
                pairs().any(|(x, y)| door(x, y) || placed.iter().any(|c| door(x, c) && door(c, y)))
            }
            Relation::Apart => pairs().all(|(x, y)| shared(x, y) <= LENGTH),
            Relation::NotFrom => pairs().all(|(x, y)| !door(x, y)),
            Relation::None => true,
        };
        let res = PairResult {
            a: r.a.clone(),
            b: r.b.clone(),
            relation: r.relation,
            spaces: aa
                .iter()
                .chain(bb.iter())
                .map(|p| p.input.id.clone())
                .collect(),
        };
        if met {
            s.met.push(res);
        } else {
            s.not_met.push(res);
        }
    }
    s
}

/// `adjacency.score`: the relationships between the space types on the level, met or not.
/// Adjacent means a shared edge of at least 0.9 m.
///
/// # Errors
///
/// `core.planning.invalid_input` for an outline that is not one loop or an unknown type.
pub fn adjacency_score(
    c: &Catalogue,
    layout: &LayoutIn,
    rel: &[PairRule],
) -> Result<Score, ModelError> {
    Ok(score_of(&place(c, &layout.spaces)?, rel))
}

fn finding(
    check: &str,
    code: &str,
    severity: Severity,
    spaces: Vec<String>,
    point: [f64; 2],
    message: String,
) -> Finding {
    Finding {
        check: check.to_string(),
        code: code.to_string(),
        severity,
        spaces,
        grid_lines: Vec::new(),
        point,
        message,
        reference: false,
    }
}

fn label(c: &Catalogue, t: &str) -> String {
    c.space_type(t)
        .map_or_else(|| t.to_string(), |k| k.label.clone())
}

fn adjacency(
    c: &Catalogue,
    placed: &[Placed<'_>],
    rel: &[PairRule],
) -> Result<Vec<Finding>, String> {
    let s = score_of(placed, rel);
    Ok(s.not_met
        .into_iter()
        .map(|r| {
            let (severity, want) = match r.relation {
                Relation::Adjacent => (Severity::Preferred, "should share a wall with a door"),
                Relation::Near => (Severity::Note, "should be near"),
                Relation::Apart => (Severity::Preferred, "should be kept apart from"),
                Relation::NotFrom => (Severity::Preferred, "should not open off"),
                Relation::None => (Severity::Note, ""),
            };
            let point = placed
                .iter()
                .find(|p| r.spaces.first() == Some(&p.input.id))
                .map_or([0.0, 0.0], centre);
            finding(
                "adjacency",
                "core.planning.adjacency_not_met",
                severity,
                r.spaces.clone(),
                point,
                format!("{} {want} {}, and does not", label(c, &r.a), label(c, &r.b)),
            )
        })
        .collect())
}

const ENTRANCES: &[&str] = &["foyer", "entrance_lobby", "reception"];
const STAIRS: &[&str] = &["staircase_hall", "staircase"];

/// An entrance of its level: a foyer, an entrance lobby or a reception; above the lowest
/// level, a staircase too (D-102).
fn is_entrance(p: &Placed<'_>, upper: bool) -> bool {
    let t = p.input.space_type.as_str();
    ENTRANCES.contains(&t) || (upper && STAIRS.contains(&t))
}

/// Two spaces share a wall at least a door wide, less the length tolerance (D-102).
fn door_wide(a: &Placed<'_>, b: &Placed<'_>) -> bool {
    shared(a, b) >= DOOR_WIDTH - LENGTH
}

/// One may pass through `from` to `to`: `from` is an entrance or a circulation, public,
/// semi-private or service room, or a private room to the en-suite the relationships pair
/// with it (D-102 item 2).
fn may_pass(from: &Placed<'_>, to: &Placed<'_>, upper: bool, rel: &[PairRule]) -> bool {
    let ensuite = |a: &str, b: &str| {
        rel.iter().any(|r| {
            r.relation == Relation::Adjacent && ((r.a == a && r.b == b) || (r.a == b && r.b == a))
        })
    };
    is_entrance(from, upper)
        || ["circulation", "public", "semi_private", "service"].contains(&from.kind.zone.as_str())
        || (from.kind.zone == "private" && ensuite(&from.input.space_type, &to.input.space_type))
}

/// The passage facts of one level under D-102, as the circulation check reads them:
/// `core.graph` builds its computed links from them (B0.14, D-133).
#[derive(Debug, Clone, PartialEq, Eq, Default)]
pub struct Passages {
    /// The spaces' identities, in the layout's order.
    pub spaces: Vec<String>,
    /// The entrances among them.
    pub entrances: Vec<String>,
    /// Each pair sharing a door-wide wall, once, in the layout's order.
    pub adjacent: Vec<(String, String)>,
    /// Each adjacent pair one may pass along, `from` first: both ways where both hold.
    pub connects: Vec<(String, String)>,
}

/// The passage facts of `layout`.
///
/// # Errors
///
/// `core.planning.invalid_input` for an outline that is not one simple loop, or a type not
/// in the catalogue.
pub fn passages(
    c: &Catalogue,
    layout: &LayoutIn,
    rel: &[PairRule],
) -> Result<Passages, ModelError> {
    let placed = place(c, &layout.spaces)?;
    let id = |p: &Placed<'_>| p.input.id.clone();
    let mut out = Passages {
        spaces: placed.iter().map(id).collect(),
        entrances: placed
            .iter()
            .filter(|p| is_entrance(p, layout.upper))
            .map(id)
            .collect(),
        ..Passages::default()
    };
    for (i, a) in placed.iter().enumerate() {
        for b in &placed[i + 1..] {
            if !door_wide(a, b) {
                continue;
            }
            out.adjacent.push((id(a), id(b)));
            if may_pass(a, b, layout.upper, rel) {
                out.connects.push((id(a), id(b)));
            }
            if may_pass(b, a, layout.upper, rel) {
                out.connects.push((id(b), id(a)));
            }
        }
    }
    Ok(out)
}

/// Each space reaches an entrance through shared edges of a door's width, passing through
/// circulation, public, semi-private and service spaces; a private room only to its own
/// en-suite as the relationships pair them (D-102 item 2).
fn circulation(
    layout: &LayoutIn,
    placed: &[Placed<'_>],
    rel: &[PairRule],
) -> Result<Vec<Finding>, String> {
    let start: Vec<usize> = (0..placed.len())
        .filter(|i| is_entrance(&placed[*i], layout.upper))
        .collect();
    if start.is_empty() {
        return Err(
            "this level has no entrance: a foyer, an entrance lobby or a reception; on an upper level, a staircase"
                .to_string(),
        );
    }
    let mut reached = vec![false; placed.len()];
    let mut queue: VecDeque<usize> = start.iter().copied().collect();
    for i in &start {
        reached[*i] = true;
    }
    while let Some(i) = queue.pop_front() {
        let from = &placed[i];
        for (j, to) in placed.iter().enumerate() {
            if reached[j] || !door_wide(from, to) {
                continue;
            }
            if may_pass(from, to, layout.upper, rel) {
                reached[j] = true;
                queue.push_back(j);
            }
        }
    }
    Ok(placed
        .iter()
        .zip(reached)
        .filter(|(_, r)| !r)
        .map(|(p, _)| {
            finding(
                "circulation",
                "core.planning.unreachable",
                Severity::Required,
                vec![p.input.id.clone()],
                centre(p),
                format!(
                    "{} cannot be reached from the entrance: it shares no door-wide edge with a corridor or a room one may pass through",
                    p.input.name
                ),
            )
        })
        .collect())
}

/// Dry habitable: not wet, and its reference minimum is a habitable room's.
fn dry_habitable(p: &Placed<'_>) -> bool {
    !p.kind.wet
        && matches!(
            p.kind.minimum.as_deref(),
            Some("habitable_main" | "habitable_other")
        )
}

/// A wet space over a dry habitable one, between this level and the one below or above.
fn wet_stacking(
    c: &Catalogue,
    layout: &LayoutIn,
    placed: &[Placed<'_>],
) -> Result<Vec<Finding>, String> {
    let read = |s| place(c, s).map_err(|e: ModelError| e.message);
    let (below, above) = (read(&layout.below)?, read(&layout.above)?);
    let mut out = Vec::new();
    let mut pair = |wet: &Placed<'_>, dry: &Placed<'_>, here_is_wet: bool| {
        if !(wet.kind.wet && dry_habitable(dry)) {
            return;
        }
        let Ok(over) = geom2d::intersection(&wet.shape, &dry.shape) else {
            return;
        };
        if geom2d::area(&over) <= LENGTH {
            return;
        }
        let at = geom2d::centroid(&over).map_or([0.0, 0.0], |c| [c.x, c.y]);
        let (where_wet, where_dry) = if here_is_wet {
            ("", " on the level below")
        } else {
            (" on the level above", "")
        };
        out.push(finding(
            "wet_stacking",
            "core.planning.wet_over_dry",
            Severity::Preferred,
            vec![wet.input.id.clone(), dry.input.id.clone()],
            at,
            format!(
                "{}{where_wet} stands over {}{where_dry}: wet rooms are best stacked over wet rooms",
                wet.input.name, dry.input.name
            ),
        ));
    };
    for w in placed {
        for d in &below {
            pair(w, d, true);
        }
    }
    for w in &above {
        for d in placed {
            pair(w, d, false);
        }
    }
    Ok(out)
}

/// Where the minimums check takes its room minimums from (B0.6, R22).
#[derive(Debug, Clone)]
pub enum Minimums<'a> {
    /// The B0.11 reference minimums: no sheet is attached.
    Reference,
    /// The attached sheet's room minimums, the reference where it has none.
    Sheet(&'a core_rules::Sheet),
    /// The authority's minimums could not be read, for this reason: the reference
    /// minimums are shown, and the check says so.
    Unavailable(String),
}

/// Where a minimum comes from.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "snake_case", tag = "from")]
pub enum MinimumSource {
    /// The attached sheet: its identifier, the clause or clauses, and the weakest status of
    /// the values used.
    Sheet {
        /// The sheet's identifier.
        sheet: String,
        /// The clause, or the clauses joined by "and".
        clause: String,
        /// The weakest status of the values used.
        status: core_rules::Status,
    },
    /// The B0.11 reference minimum, labelled as such.
    Reference {
        /// Its source, such as "NBC 2016 Part 3, 12.3.1 and 12.3.2".
        source: String,
        /// Why the reference is used.
        note: String,
    },
}

/// The minimum used for one minimum identifier, such as `habitable_other`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct MinimumUsed {
    /// The catalogue's minimum identifier.
    pub id: String,
    /// Minimum area, m², where there is one.
    pub area: Option<f64>,
    /// Minimum width, m, where there is one.
    pub width: Option<f64>,
    /// Where it comes from.
    pub source: MinimumSource,
}

/// The note of a reference minimum used without a sheet.
const UNTIL_SHEET: &str = "A reference until the authority's rule sheet applies";

/// The minimum for the catalogue's minimum identifier `id`: the sheet's where it gives an
/// area or a width, otherwise the reference, labelled; none when neither has one.
#[must_use]
pub fn minimum_for(c: &Catalogue, from: &Minimums<'_>, id: &str) -> Option<MinimumUsed> {
    let reference = |note: String| {
        c.spaces
            .minimums
            .iter()
            .find(|m| m.id == id)
            .map(|m| MinimumUsed {
                id: id.to_string(),
                area: m.area,
                width: m.width,
                source: MinimumSource::Reference {
                    source: m.source.clone(),
                    note,
                },
            })
    };
    match from {
        Minimums::Reference => reference(UNTIL_SHEET.to_string()),
        Minimums::Unavailable(why) => reference(format!(
            "The authority's room minimums could not be read: {why}"
        )),
        Minimums::Sheet(sheet) => {
            let r = core_rules::room_minimum(sheet, id);
            if let Some(no) = &r.reason {
                return reference(format!(
                    "No rule found on sheet {} ({}): the reference minimum is used",
                    sheet.header.id, no.message
                ));
            }
            let mut clauses: Vec<&str> = Vec::new();
            for u in &r.trace.used {
                if !clauses.contains(&u.clause.as_str()) {
                    clauses.push(&u.clause);
                }
            }
            let status = r
                .trace
                .used
                .iter()
                .map(|u| u.status)
                .min()
                .unwrap_or(core_rules::Status::Unverified);
            Some(MinimumUsed {
                id: id.to_string(),
                area: r.area,
                width: r.width,
                source: MinimumSource::Sheet {
                    sheet: sheet.header.id.clone(),
                    clause: clauses.join(" and "),
                    status,
                },
            })
        }
    }
}

/// Where the model's minimums check takes its minimums from: the attached sheet, or the
/// reference without one. A stored sheet that fails its check (one saved by another
/// engine, say) makes the authority's minimums unavailable, with its faults as the reason.
#[must_use]
pub fn minimums_of(m: &crate::object::Model) -> Minimums<'_> {
    match m.project.rules.as_ref().and_then(|r| r.attached.as_ref()) {
        None => Minimums::Reference,
        Some(a) => {
            let faults = core_rules::faults(&a.sheet);
            if faults.is_empty() {
                Minimums::Sheet(&a.sheet)
            } else {
                Minimums::Unavailable(
                    faults
                        .iter()
                        .map(|f| f.message.as_str())
                        .collect::<Vec<_>>()
                        .join("; "),
                )
            }
        }
    }
}

fn status_word(s: core_rules::Status) -> &'static str {
    match s {
        core_rules::Status::Unverified => "unverified",
        core_rules::Status::Community => "community",
        core_rules::Status::Confirmed => "confirmed",
        core_rules::Status::Verified => "verified",
    }
}

/// Area and the shorter side against the type's minimum: the sheet's, a breach the
/// authority's rule names; or the reference, a note marked reference.
fn minimums(
    c: &Catalogue,
    placed: &[Placed<'_>],
    from: &Minimums<'_>,
) -> Result<Vec<Finding>, String> {
    let mut out = Vec::new();
    for p in placed {
        let Some(m) = p
            .kind
            .minimum
            .as_deref()
            .and_then(|id| minimum_for(c, from, id))
        else {
            continue;
        };
        let area = geom2d::area(&p.shape);
        let side =
            geom2d::bounds(&p.shape).map_or(0.0, |b| (b.max.x - b.min.x).min(b.max.y - b.min.y));
        let mut under = Vec::new();
        if let Some(a) = m.area
            && area < a - LENGTH
        {
            under.push(format!("{area:.2} m² against {a:.2} m²"));
        }
        if let Some(w) = m.width
            && side < w - LENGTH
        {
            under.push(format!("{side:.2} m wide against {w:.2} m"));
        }
        if under.is_empty() {
            continue;
        }
        let f = match &m.source {
            MinimumSource::Sheet {
                sheet,
                clause,
                status,
            } => finding(
                "minimums",
                "core.planning.under_minimum",
                Severity::Required,
                vec![p.input.id.clone()],
                centre(p),
                format!(
                    "{} is under the authority's minimum: {} (sheet {sheet}, clause {clause}, {})",
                    p.input.name,
                    under.join(", "),
                    status_word(*status)
                ),
            ),
            MinimumSource::Reference { source, .. } => {
                let mut f = finding(
                    "minimums",
                    "core.planning.under_minimum",
                    Severity::Note,
                    vec![p.input.id.clone()],
                    centre(p),
                    format!(
                        "{} is under the reference minimum: {} ({}). {UNTIL_SHEET}",
                        p.input.name,
                        under.join(", "),
                        source
                    ),
                );
                f.reference = true;
                f
            }
        };
        out.push(f);
    }
    Ok(out)
}

/// A space that needs daylight and has no edge on the block's outside. An edge is outside
/// when it lies on the block's outline, or on the inside face of the outside wall centred on
/// it, half of [`WALL`] in, where the plan snaps a room (B0.18 T22, fault F12).
fn daylight(layout: &LayoutIn, placed: &[Placed<'_>]) -> Result<Vec<Finding>, String> {
    let outline = layout
        .footprint
        .as_ref()
        .ok_or("the level's element has no footprint to find its outside walls")?;
    let outside = geom::outline_shape(outline).map_err(|e| e.message)?;
    let face = geom2d::offset(&outside, -WALL / 2.0, geom2d::Join::Mitre).map_err(|e| e.message)?;
    Ok(placed
        .iter()
        .filter_map(|p| {
            let severity = match p.kind.daylight.as_str() {
                "required" => Severity::Required,
                "preferred" => Severity::Preferred,
                _ => return None,
            };
            if geom2d::shared_boundary(&p.shape, &outside) > LENGTH
                || geom2d::shared_boundary(&p.shape, &face) > LENGTH
            {
                return None;
            }
            Some(finding(
                "daylight",
                "core.planning.no_daylight",
                severity,
                vec![p.input.id.clone()],
                centre(p),
                format!("{} needs daylight and has no outside wall", p.input.name),
            ))
        })
        .collect())
}

/// Two rooms of the level that lie over one another: a note, which stops nothing (D-100).
fn overlap(placed: &[Placed<'_>]) -> Result<Vec<Finding>, String> {
    // Rooms whose boxes do not meet are passed over: a level of 200 rooms has 19,900 pairs.
    let boxes: Vec<_> = placed.iter().map(|p| geom2d::bounds(&p.shape)).collect();
    let apart = |i: usize, j: usize| {
        boxes[i].zip(boxes[j]).is_none_or(|(a, b)| {
            a.max.x <= b.min.x || b.max.x <= a.min.x || a.max.y <= b.min.y || b.max.y <= a.min.y
        })
    };
    let mut out = Vec::new();
    for (i, a) in placed.iter().enumerate() {
        for (j, b) in placed.iter().enumerate().skip(i + 1) {
            if apart(i, j) {
                continue;
            }
            let both = geom2d::intersection(&a.shape, &b.shape).map_err(|e| e.message)?;
            let area = geom2d::area(&both);
            if area <= OVERLAP {
                continue;
            }
            // Two rooms can meet in several places: the note points into the largest.
            let largest = both
                .regions()
                .iter()
                .filter_map(|r| geom2d::Shape::from_region(r.clone()).ok())
                .max_by(|a, b| geom2d::area(a).total_cmp(&geom2d::area(b)));
            let at = largest.and_then(|s| geom2d::centroid(&s));
            out.push(finding(
                "overlap",
                "core.planning.rooms_overlap",
                Severity::Note,
                vec![a.input.id.clone(), b.input.id.clone()],
                at.map_or([0.0, 0.0], |c| [c.x, c.y]),
                format!(
                    "{} and {} overlap by {area:.2} m²",
                    a.input.name, b.input.name
                ),
            ));
        }
    }
    Ok(out)
}

/// One check, run on its own: its findings, or why it could not run.
type Run<'a> = Box<dyn Fn() -> Result<Vec<Finding>, String> + 'a>;

/// `layout.check`: the six checks, each run on its own. A check that cannot run is one
/// `core.planning.check_failed` finding ("The circulation check could not run: …"); the
/// others still report. Findings never stop an edit.
///
/// # Errors
///
/// `core.planning.invalid_input` for an outline that is not one loop or an unknown type on
/// the level itself.
pub fn layout_check(
    c: &Catalogue,
    layout: &LayoutIn,
    rel: &[PairRule],
) -> Result<Vec<Finding>, ModelError> {
    layout_check_with(c, layout, rel, &Minimums::Reference)
}

/// `layout.check` with the room minimums taken from `from` (B0.6, R22): as
/// [`layout_check`], and when the authority's minimums cannot be read, one
/// `core.planning.minimums_unavailable` finding before the reference minimums' findings.
///
/// # Errors
///
/// As [`layout_check`].
pub fn layout_check_with(
    c: &Catalogue,
    layout: &LayoutIn,
    rel: &[PairRule],
    from: &Minimums<'_>,
) -> Result<Vec<Finding>, ModelError> {
    let placed = place(c, &layout.spaces)?;
    let runs: [(&str, &str, Run<'_>); 6] = [
        (
            "adjacency",
            "adjacency",
            Box::new(|| adjacency(c, &placed, rel)),
        ),
        (
            "circulation",
            "circulation",
            Box::new(|| circulation(layout, &placed, rel)),
        ),
        (
            "wet_stacking",
            "wet-stacking",
            Box::new(|| wet_stacking(c, layout, &placed)),
        ),
        (
            "minimums",
            "minimums",
            Box::new(|| {
                let mut out = Vec::new();
                if let Minimums::Unavailable(why) = from {
                    out.push(finding(
                        "minimums",
                        "core.planning.minimums_unavailable",
                        Severity::Note,
                        Vec::new(),
                        [0.0, 0.0],
                        format!(
                            "The authority's room minimums could not be read: {why}. Reference minimums are shown."
                        ),
                    ));
                }
                out.extend(minimums(c, &placed, from)?);
                Ok(out)
            }),
        ),
        (
            "daylight",
            "daylight",
            Box::new(|| daylight(layout, &placed)),
        ),
        ("overlap", "overlap", Box::new(|| overlap(&placed))),
    ];
    let mut out = Vec::new();
    for (check, words, run) in runs {
        match run() {
            Ok(f) => out.extend(f),
            Err(why) => out.push(finding(
                check,
                "core.planning.check_failed",
                Severity::Note,
                Vec::new(),
                [0.0, 0.0],
                format!("The {words} check could not run: {why}"),
            )),
        }
    }
    Ok(out)
}
