//! The sides of the plot as a person marks them (B0.27 R1 to R4, R6): the front, a corrected
//! role, a second road, a side split or joined, each with who said it.
//!
//! What a person marked is kept by an edge or a corner of the outline, never by a letter, which
//! moves with the front. The roles of the other sides are worked out by `core.rules` and
//! written into the plot's edges, so whatever reads an edge reads the same role. A plot without
//! marks keeps the roles it was stored with.

use serde::{Deserialize, Serialize};

use crate::change::Change;
use crate::command::{SetBend, SetFront, SetSide};
use crate::error::{ErrorCode, ModelError, invalid};
use crate::id::Author;
use crate::object::{EdgeData, Model, Plot, Role};
use core_rules::BendRead;
use geom2d::math::{cross, dist, dot, norm, sub};
use geom2d::{Edge, Outline, Point2, Side, Vertex};

/// Two corners closer than this, m, are the same corner of a plot drawn again.
const SAME_CORNER: f64 = 0.01;
/// A side drawn again this near its old line, m, is the same side.
const BESIDE: f64 = 2.0;
/// The cosine of 5 degrees: edges that turn less apart run the same way.
const SAME_WAY: f64 = 0.9962;

/// What a person marked on a plot.
#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct Marks {
    /// An edge of the side marked as the front, where one is: letter A stands there.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub front: Option<usize>,
    /// The sides whose role a person gave, the front among them.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub sides: Vec<SideMark>,
    /// The corners a person split or joined.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub bends: Vec<BendMark>,
}

/// A side's role as a person gave it.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct SideMark {
    /// An edge of the side.
    pub edge: usize,
    /// The role.
    pub role: Role,
    /// The width of the road it faces, m.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub road_width: Option<f64>,
    /// Who gave it; none for a role the plot had before anyone marked its sides.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub by: Option<String>,
}

/// A corner as a person reads it.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct BendMark {
    /// The corner.
    pub vertex: usize,
    /// One side there, or a new one.
    pub joined: bool,
    /// Who said so.
    pub by: String,
}

/// One side of the plot, for the screen, the report and the agents (`site.sides`).
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct PlotSide {
    /// Its letter: A at the front, then anticlockwise.
    pub letter: String,
    /// Its edges, counted from 0, in the outline's order.
    pub edges: Vec<usize>,
    /// Its length along its edges, m.
    pub length: f64,
    /// Its role; none where the rear is not clear and a person must say.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub role: Option<Role>,
    /// The role was worked out from the front, not given by a person.
    pub worked_out: bool,
    /// Who gave the role, where it is known.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub by: Option<String>,
    /// The width of the road it faces, m.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub road_width: Option<f64>,
    /// The middle of the side, m.
    pub at: [f64; 2],
    /// Its direction there, of length one, with the plot on its left.
    pub along: [f64; 2],
}

/// A bend near the limit of 5 degrees, or one a person decided.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct PlotBend {
    /// The corner, counted from 0.
    pub vertex: usize,
    /// Where it is, m.
    pub at: [f64; 2],
    /// The whole bend, degrees; none for a corner decided by hand away from the limit.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub degrees: Option<f64>,
    /// Read as one side.
    pub joined: bool,
    /// Who decided it; none for the rule.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub by: Option<String>,
}

/// The answer to `site.sides`.
#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct PlotSides {
    /// The sides in the order of their letters; none without a plot.
    pub sides: Vec<PlotSide>,
    /// The bends a person should see.
    pub bends: Vec<PlotBend>,
    /// The front is not marked yet.
    pub front_needed: bool,
    /// The front is marked and the rear is not clear.
    pub rear_needed: bool,
}

/// An edge of the plot as stored. A damaged plot may have more corners than edges (the
/// self-audit's `geo.plot_closed`): an edge it lacks has no role and no road.
fn stored(p: &Plot, edge: usize) -> EdgeData {
    p.edges.get(edge).copied().unwrap_or(EdgeData {
        role: Role::Side,
        road_width: None,
    })
}

fn outline(p: &Plot) -> Outline {
    Outline::new(
        p.outline
            .iter()
            .map(|&[x, y, b]| Vertex::new(x, y, b))
            .collect(),
    )
}

/// The corners a person decided, as the rules read them.
pub(crate) fn bends(p: &Plot) -> Vec<BendRead> {
    p.marks
        .iter()
        .flat_map(|m| &m.bends)
        .map(|b| BendRead {
            vertex: b.vertex,
            joined: b.joined,
        })
        .collect()
}

fn runs(p: &Plot, o: &Outline) -> Vec<Side> {
    let hand: Vec<geom2d::ByHand> = bends(p)
        .iter()
        .map(|b| geom2d::ByHand {
            vertex: b.vertex,
            joined: b.joined,
        })
        .collect();
    geom2d::sides_by_hand(o, geom2d::SIDE_LIMIT, &hand)
}

/// The edges and the length of each side.
pub(crate) fn lengths(p: &Plot) -> Vec<(Vec<usize>, f64)> {
    let o = outline(p);
    let of = |s: &Side| (s.edges(o.len()).collect(), s.length);
    runs(p, &o).iter().map(of).collect()
}

fn has(s: &Side, edge: usize, n: usize) -> bool {
    s.edges(n).any(|e| e == edge)
}

fn to_rules(r: Role) -> core_rules::Role {
    match r {
        Role::Front => core_rules::Role::Front,
        Role::Rear => core_rules::Role::Rear,
        Role::Side => core_rules::Role::Side,
    }
}

fn from_rules(r: core_rules::Role) -> Role {
    match r {
        core_rules::Role::Front => Role::Front,
        core_rules::Role::Rear => Role::Rear,
        core_rules::Role::Side => Role::Side,
    }
}

/// The marks on each side (its front, else the newest, where two sides were joined), and the
/// roles worked out;
/// without a marked front, a side nobody marked is a side.
fn worked<'a>(
    marks: &'a Marks,
    o: &Outline,
    sides: &[Side],
) -> Vec<(Option<&'a SideMark>, Option<Role>)> {
    let n = o.len();
    let own: Vec<Option<&SideMark>> = sides
        .iter()
        .map(|s| {
            let on = || marks.sides.iter().rev().filter(|k| has(s, k.edge, n));
            on().find(|k| k.role == Role::Front).or_else(|| on().next())
        })
        .collect();
    let given: Vec<_> = own.iter().map(|k| k.map(|k| to_rules(k.role))).collect();
    let front = marks
        .front
        .and_then(|f| sides.iter().position(|s| has(s, f, n)));
    let roles = match front {
        Some(f) => core_rules::sides::side_roles(o, sides, f, &given),
        None => given
            .into_iter()
            .map(|r| r.or(Some(core_rules::Role::Side)))
            .collect(),
    };
    own.into_iter()
        .zip(roles.into_iter().map(|r| r.map(from_rules)))
        .collect()
}

/// The rear of a marked plot is not clear, so no envelope can be drawn (R2).
pub(crate) fn rear_unclear(p: &Plot) -> bool {
    let Some(marks) = &p.marks else { return false };
    let o = outline(p);
    worked(marks, &o, &runs(p, &o))
        .iter()
        .any(|(_, role)| role.is_none())
}

/// Writes the role and the road of each side into the edges it is made of.
fn settle(p: &mut Plot) {
    let Some(marks) = &p.marks else { return };
    let o = outline(p);
    let sides = runs(p, &o);
    let mut edges = p.edges.clone();
    for (s, (mark, role)) in sides.iter().zip(worked(marks, &o, &sides)) {
        for e in s.edges(o.len()) {
            edges[e] = EdgeData {
                role: role.unwrap_or(Role::Side),
                road_width: mark.and_then(|k| k.road_width),
            };
        }
    }
    p.edges = edges;
}

fn person(author: &Author) -> Result<String, ModelError> {
    if author.agent_run.is_some() {
        return Err(ModelError::new(
            ErrorCode::InvalidArgument,
            "only a person can mark the sides of the plot; an agent may suggest it instead",
        )
        .with_module_code("core.model.sides_need_a_person"));
    }
    Ok(author.person.as_str().to_string())
}

/// The plot with its marks. A plot marked edge by edge before B0.27 keeps what was marked: its
/// roads and roles become marks without a name, with the longest front as the front. A boundary
/// that is not closed takes no mark: that would even its edges and hide what is to be mended.
fn marked(m: &Model) -> Result<(Plot, Marks), ModelError> {
    let plot = m
        .site
        .plot
        .clone()
        .ok_or_else(|| invalid("the site has no plot yet; set it with site.set_plot"))?;
    if plot.edges.len() != plot.outline.len() {
        return Err(invalid(format!(
            "the boundary of the plot is not closed: it has {} corners and {} edges. Mend it from its issue, or draw the plot again",
            plot.outline.len(),
            plot.edges.len()
        )));
    }
    if let Some(marks) = plot.marks.clone() {
        return Ok((plot, marks));
    }
    let o = outline(&plot);
    let mut marks = Marks::default();
    let mut longest = 0.0;
    for s in runs(&plot, &o) {
        let of = |r: Role| s.edges(o.len()).find(|&e| plot.edges[e].role == r);
        let road = s.edges(o.len()).find_map(|e| plot.edges[e].road_width);
        let found = of(Role::Front)
            .map(|e| (e, Role::Front))
            .or_else(|| of(Role::Rear).map(|e| (e, Role::Rear)))
            .or_else(|| road.map(|_| (s.first, Role::Side)));
        let Some((edge, role)) = found else { continue };
        if role == Role::Front && s.length > longest {
            (longest, marks.front) = (s.length, Some(edge));
        }
        marks.sides.push(SideMark {
            edge,
            role,
            road_width: road,
            by: None,
        });
    }
    Ok((plot, marks))
}

fn change(m: &Model, mut plot: Plot, marks: Marks) -> Result<Change, ModelError> {
    plot.marks = Some(marks);
    settle(&mut plot);
    let mut after = m.site.clone();
    after.plot = Some(plot);
    if after == m.site {
        return Err(invalid("the sides of the plot are already so"));
    }
    Ok(Change::site(m.site.clone(), after))
}

fn side_of(plot: &Plot, marks: &Marks, edge: usize) -> Result<Vec<usize>, ModelError> {
    let n = plot.outline.len();
    if edge >= n {
        return Err(invalid(format!(
            "edge {edge} does not exist; the plot has {n} edges, from 0"
        )));
    }
    let mut p = plot.clone();
    p.marks = Some(marks.clone());
    Ok(runs(&p, &outline(plot))
        .iter()
        .find(|s| has(s, edge, n))
        .map(|s| s.edges(n).collect())
        .unwrap_or_default())
}

/// Plans `site.set_front`. The front before it is no front any more, and a rear taken over from
/// an older plot goes with it; a second road stays.
pub(crate) fn plan_front(m: &Model, a: &SetFront, author: &Author) -> Result<Change, ModelError> {
    let by = person(author)?;
    let (plot, mut marks) = marked(m)?;
    let own = side_of(&plot, &marks, a.edge)?;
    let before = match marks.front {
        Some(f) => side_of(&plot, &marks, f)?,
        None => Vec::new(),
    };
    marks.sides.retain(|k| {
        !own.contains(&k.edge)
            && !before.contains(&k.edge)
            && !(k.by.is_none() && k.role == Role::Rear)
    });
    marks.front = Some(a.edge);
    marks.sides.push(SideMark {
        edge: a.edge,
        role: Role::Front,
        road_width: a.road_width,
        by: Some(by),
    });
    change(m, plot, marks)
}

/// Plans `site.set_side`. When the front is taken back, another front of the plot is the front.
pub(crate) fn plan_side(m: &Model, a: &SetSide, author: &Author) -> Result<Change, ModelError> {
    let by = person(author)?;
    if a.role.is_none() && a.road_width.is_some() {
        return Err(invalid("a side that faces a road needs its role as well"));
    }
    let (plot, mut marks) = marked(m)?;
    let own = side_of(&plot, &marks, a.edge)?;
    marks.sides.retain(|k| !own.contains(&k.edge));
    if marks.front.is_some_and(|f| own.contains(&f)) && a.role != Some(Role::Front) {
        let other = marks.sides.iter().rev().find(|k| k.role == Role::Front);
        marks.front = other.map(|k| k.edge);
    }
    if let Some(role) = a.role {
        if role == Role::Front && marks.front.is_none() {
            marks.front = Some(a.edge);
        }
        marks.sides.push(SideMark {
            edge: a.edge,
            role,
            road_width: a.road_width,
            by: Some(by),
        });
    }
    change(m, plot, marks)
}

/// Plans `site.set_bend`.
pub(crate) fn plan_bend(m: &Model, a: &SetBend, author: &Author) -> Result<Change, ModelError> {
    let by = person(author)?;
    let (plot, mut marks) = marked(m)?;
    if a.vertex >= plot.outline.len() {
        return Err(invalid(format!(
            "corner {} does not exist; the plot has {} corners, from 0",
            a.vertex,
            plot.outline.len()
        )));
    }
    let known = marks.bends.len();
    marks.bends.retain(|b| b.vertex != a.vertex);
    if a.joined.is_none() && marks.bends.len() == known {
        return Err(invalid(
            "nobody decided this corner: the rule reads it already",
        ));
    }
    if let Some(joined) = a.joined {
        marks.bends.push(BendMark {
            vertex: a.vertex,
            joined,
            by,
        });
    }
    change(m, plot, marks)
}

/// Whether an edge says more than that it is a side.
fn said(e: &EdgeData) -> bool {
    e.role != Role::Side || e.road_width.is_some()
}

/// Takes the marks and roles of a plot over to the same plot corrected by hand, where `from` says
/// for each edge which edges it came from. Each part of a side that was divided keeps what the
/// side was, and a side joined to the front is the front.
pub(crate) fn follow(
    before: Option<&Plot>,
    now: &mut Plot,
    from: &[Vec<usize>],
) -> Result<(), ModelError> {
    let old = before.ok_or_else(|| invalid("there is no plot yet that the edges came from"))?;
    let (n, sides) = (now.outline.len(), old.outline.len());
    let names = |own: &Vec<usize>| {
        let each: std::collections::BTreeSet<_> = own.iter().collect();
        each.len() == own.len() && own.iter().all(|&e| e < sides)
    };
    if from.len() != n || !from.iter().all(names) {
        return Err(invalid(format!(
            "from_edges names, for each of the {n} edges, edges of the plot before, each once, from 0 to {}",
            sides.saturating_sub(1)
        )));
    }
    if now.edges.iter().any(said) {
        return Err(invalid(
            "the roles come from the plot before: give either from_edges or roles, not both",
        ));
    }
    let Some(marks) = &old.marks else {
        for (e, own) in now.edges.iter_mut().zip(from) {
            let known = || own.iter().map(|&i| stored(old, i)).filter(said);
            let front = known().find(|k| k.role == Role::Front);
            if let Some(k) = front.or_else(|| known().next()) {
                *e = k;
            }
        }
        return Ok(());
    };
    // A corner is still there where the edge before it did not come from the same old edge.
    let vertex = |i: usize| {
        (0..n).find(|&j| from[j].first() == Some(&i) && from[(j + n - 1) % n].last() != Some(&i))
    };
    let bends = marks.bends.iter().filter_map(|k| {
        Some(BendMark {
            vertex: vertex(k.vertex)?,
            ..k.clone()
        })
    });
    now.marks = Some(Marks {
        bends: bends.collect(),
        ..Marks::default()
    });
    let (was, is) = (runs(old, &outline(old)), runs(now, &outline(now)));
    // The sides that came from the old side of an edge: an edge of each, and its length.
    let on = |edge: usize| -> Vec<(usize, f64)> {
        let Some(own) = was.iter().find(|s| has(s, edge, sides)) else {
            return Vec::new();
        };
        let came = |j: &usize| from[*j].iter().any(|&e| has(own, e, sides));
        is.iter()
            .filter_map(|s| Some((s.edges(n).find(came)?, s.length)))
            .collect()
    };
    let kept = marks.sides.iter().flat_map(|k| {
        on(k.edge)
            .into_iter()
            .map(|(edge, _)| SideMark { edge, ..k.clone() })
    });
    // One mark for each side, the one that counts there, so that they never pile up.
    let all = Marks {
        sides: kept.collect(),
        ..Marks::default()
    };
    let counts = worked(&all, &outline(now), &is);
    let sides = counts.into_iter().filter_map(|(k, _)| k.cloned()).collect();
    let front = marks.front.and_then(|f| {
        let all = on(f).into_iter();
        all.reduce(|a, b| if b.1 > a.1 { b } else { a })
    });
    if let Some(kept) = &mut now.marks {
        (kept.sides, kept.front) = (sides, front.map(|(e, _)| e));
    }
    settle(now);
    Ok(())
}

/// For each edge of a plot, the edge of the plot drawn after it that is the same side, if it still
/// exists; and whether the corners kept their order.
pub(crate) fn successors(old: &Plot, now: &Plot) -> (Vec<Option<usize>>, bool) {
    let (a, b) = (outline(old), outline(now));
    let (was, is): (Vec<Edge>, Vec<Edge>) = (a.edges().collect(), b.edges().collect());
    let n = was.len();
    let near = |p: Point2, q: Point2| dist(p, q) <= SAME_CORNER;
    // The same land from another corner, or the other way round, is no plot that was moved.
    let stays = was
        .iter()
        .filter(|x| is.iter().any(|y| near(x.start, y.start)))
        .count();
    let pairs = || was.iter().zip(&is);
    let same = pairs().filter(|(x, y)| near(x.start, y.start)).count();
    let round = a.signed_area() * b.signed_area();
    let in_order = n == is.len()
        && round > 0.0
        && (same * 2 >= n
            || stays * 2 <= n
                && pairs().all(|(x, y)| (x.length() - y.length()).abs() <= SAME_CORNER));
    // The land lies at the same side of an edge that stayed: a plot next door runs the other way.
    let inside = |x: &Edge, y: &Edge| dot(sub(x.end, x.start), sub(y.end, y.start)) * round > 0.0;
    let edge = |i: usize| -> Option<usize> {
        if in_order {
            return Some(i);
        }
        let e = was.get(i)?;
        [SAME_CORNER, BESIDE].into_iter().find_map(|reach| {
            (0..is.len())
                .filter(|&j| inside(e, &is[j]))
                .map(|j| (j, shared(e, &is[j], reach)))
                .filter(|&(_, l)| l > SAME_CORNER)
                .max_by(|x, y| x.1.total_cmp(&y.1))
                .map(|(j, _)| j)
        })
    };
    ((0..n).map(edge).collect(), in_order)
}

/// Takes a person's marks over to a plot drawn again, for each side that still exists (R3).
/// A plot that had some of its corners moved keeps its sides in their order, and so does one
/// that was moved or turned as a whole; otherwise a side is the one that runs along the same
/// line, or beside it. Roles given with the new plot stand where they say otherwise.
pub(crate) fn carry(before: Option<&Plot>, now: &mut Plot) {
    let Some((old, marks)) = before.and_then(|p| Some((p, p.marks.as_ref()?))) else {
        return;
    };
    let (next, in_order) = successors(old, now);
    let edge = |i: usize| next.get(i).copied().flatten();
    let (was, is) = (outline(old), outline(now));
    let (was, is): (Vec<Edge>, Vec<Edge>) = (was.edges().collect(), is.edges().collect());
    let near = |p: Point2, q: Point2| dist(p, q) <= SAME_CORNER;
    let vertex = |i: usize| -> Option<usize> {
        if in_order {
            return Some(i);
        }
        let v = was.get(i)?.start;
        is.iter().position(|e| near(e.start, v))
    };
    let kept = Marks {
        front: marks.front.and_then(edge),
        sides: marks
            .sides
            .iter()
            .filter_map(|k| {
                Some(SideMark {
                    edge: edge(k.edge)?,
                    ..k.clone()
                })
            })
            .collect(),
        bends: marks
            .bends
            .iter()
            .filter_map(|k| {
                Some(BendMark {
                    vertex: vertex(k.vertex)?,
                    ..k.clone()
                })
            })
            .collect(),
    };
    // Without the front it had, the plot is a new one: the roles given with it stand. One whose
    // front was not marked yet keeps what a person did mark on it.
    let any = !kept.sides.is_empty() || !kept.bends.is_empty();
    if kept.front.is_some() || marks.front.is_none() && any {
        let mut marked = now.clone();
        marked.marks = Some(kept);
        settle(&mut marked);
        let agrees = now.edges.iter().zip(&marked.edges);
        if agrees.into_iter().all(|(a, b)| !said(a) || a == b) {
            *now = marked;
        }
    }
}

/// The length two edges run along the same line, m: none when they turn away from each other
/// or lie further than `reach` apart.
fn shared(a: &Edge, b: &Edge, reach: f64) -> f64 {
    let (u, v) = (sub(a.end, a.start), sub(b.end, b.start));
    let (l, k) = (norm(u), norm(v));
    if l == 0.0 || k == 0.0 || dot(u, v).abs() < SAME_WAY * l * k {
        return 0.0;
    }
    let along = |p: Point2| dot(sub(p, a.start), u) / l;
    let off = |p: Point2| (cross(u, sub(p, a.start)) / l).abs();
    let (s, t) = (along(b.start), along(b.end));
    if off(b.start).min(off(b.end)) > reach {
        return 0.0;
    }
    s.max(t).min(l) - s.min(t).max(0.0)
}

/// Answers `site.sides`.
#[must_use]
pub fn sides(m: &Model) -> PlotSides {
    let Some(plot) = &m.site.plot else {
        return PlotSides::default();
    };
    let o = outline(plot);
    let n = o.len();
    let found = runs(plot, &o);
    let back = o.signed_area() < 0.0;
    let of: Vec<(Option<&SideMark>, Option<Role>)> = match &plot.marks {
        Some(marks) => worked(marks, &o, &found),
        // Marked edge by edge: the side has the first of front, rear and side among its edges.
        None => found
            .iter()
            .map(|s| {
                let any = |r: Role| s.edges(n).any(|e| stored(plot, e).role == r);
                let role = [Role::Front, Role::Rear].into_iter().find(|&r| any(r));
                (None, Some(role.unwrap_or(Role::Side)))
            })
            .collect(),
    };
    let front = plot
        .marks
        .as_ref()
        .and_then(|k| k.front)
        .and_then(|f| found.iter().position(|s| has(s, f, n)))
        .or_else(|| {
            (0..found.len())
                .filter(|&i| of[i].1 == Some(Role::Front))
                .max_by(|&a, &b| found[a].length.total_cmp(&found[b].length).then(b.cmp(&a)))
        });
    let letters = core_rules::sides::letters(&o, found.len(), front.unwrap_or(0));
    let mut sides: Vec<(usize, PlotSide)> = found
        .iter()
        .enumerate()
        .map(|(i, s)| {
            let (mark, role) = of[i];
            let (at, way) = core_rules::sides::middle(&o, s);
            let turn = if back { -1.0 } else { 1.0 };
            let first = front.unwrap_or(0);
            let count = found.len();
            let place = if back {
                first + count - i
            } else {
                i + count - first
            } % count;
            let side = PlotSide {
                letter: letters[i].clone(),
                edges: s.edges(n).collect(),
                length: s.length,
                role,
                worked_out: plot.marks.is_some() && mark.is_none() && front.is_some(),
                by: mark.and_then(|k| k.by.clone()),
                road_width: s.edges(n).find_map(|e| stored(plot, e).road_width),
                at: [at.x, at.y],
                along: [way.x * turn, way.y * turn],
            };
            (place, side)
        })
        .collect();
    sides.sort_by_key(|(place, _)| *place);
    let at = |v: usize| {
        let p = o.vertices()[v].point();
        [p.x, p.y]
    };
    let by_hand = plot
        .marks
        .as_ref()
        .map(|k| k.bends.clone())
        .unwrap_or_default();
    // What the rule itself would read, so a person sees the bend they changed.
    let rule = geom2d::near_bends(&o, &geom2d::sides(&o, geom2d::SIDE_LIMIT));
    let mut bends: Vec<PlotBend> = by_hand
        .iter()
        .filter(|b| b.vertex < n)
        .map(|b| PlotBend {
            vertex: b.vertex,
            at: at(b.vertex),
            degrees: rule
                .iter()
                .find(|r| r.vertex == b.vertex)
                .map(|r| r.turn.to_degrees()),
            joined: b.joined,
            by: Some(b.by.clone()),
        })
        .collect();
    bends.extend(
        rule.iter()
            .filter(|r| !by_hand.iter().any(|b| b.vertex == r.vertex))
            .map(|r| PlotBend {
                vertex: r.vertex,
                at: at(r.vertex),
                degrees: Some(r.turn.to_degrees()),
                joined: r.joined,
                by: None,
            }),
    );
    bends.sort_by_key(|b| b.vertex);
    PlotSides {
        front_needed: front.is_none(),
        rear_needed: of.iter().any(|(_, r)| r.is_none()),
        sides: sides.into_iter().map(|(_, s)| s).collect(),
        bends,
    }
}
