//! The engine: values in force, envelope, permissible figures, checks and room minimums.
//! Ordinary tested code; every output carries its trace (B0.6 section 5).

use crate::error::RuleError;
use crate::format::{Amount, Method, Range, Row, Sheet, Value};
use crate::results::{
    BlockCheck, Envelope, FarCheck, Figure, LimitCheck, Need, Obligation, ObligationKind, Outcome,
    Permissible, Permission, Permitted, Resolved, RoomMinimum, SiteCheck, Trace, Used,
};
use crate::site::{Block, Role, Site};
use geom2d::tolerance::{same_area, same_length};
use geom2d::{Outline, Region, Shape, Vertex};

/// What a value's conditions are read against.
struct Facts {
    area: f64,
    road: Option<f64>,
    height: Option<f64>,
    class: Option<crate::format::AreaClass>,
}

fn region(outline: &[[f64; 3]]) -> Region {
    Region::new(
        Outline::new(
            outline
                .iter()
                .map(|v| Vertex::new(v[0], v[1], v[2]))
                .collect(),
        ),
        vec![],
    )
}

fn shape(outline: &[[f64; 3]]) -> Result<Shape, RuleError> {
    let r = region(outline);
    geom2d::validate(&r).map_err(|e| RuleError::plot_invalid(&e.message))?;
    Shape::from_region(r).map_err(|e| RuleError::plot_invalid(&e.message))
}

/// The plot's shape and area, after checking the site.
fn plot(site: &Site) -> Result<(Shape, f64), RuleError> {
    if site.edges.len() != site.outline.len() {
        return Err(RuleError::plot_invalid(&format!(
            "{} edges are described for {} sides",
            site.edges.len(),
            site.outline.len()
        )));
    }
    let s = shape(&site.outline)?;
    let a = geom2d::area(&s);
    Ok((s, a))
}

/// The road width that governs: the widest front's (B0.6 section 5). `None` when a front has
/// no road width or there is no front.
fn road(site: &Site) -> Option<f64> {
    let fronts: Vec<Option<f64>> = site
        .edges
        .iter()
        .filter(|e| e.role == Role::Front)
        .map(|e| e.road_width.filter(|w| w.is_finite() && *w >= 0.0))
        .collect();
    if fronts.is_empty() || fronts.iter().any(Option::is_none) {
        return None;
    }
    fronts.into_iter().flatten().reduce(f64::max)
}

fn facts(site: &Site, area: f64, height: Option<f64>) -> Facts {
    Facts {
        area,
        road: road(site),
        height: height.filter(|h| h.is_finite()),
        class: site.area_class,
    }
}

fn find<'a>(sheet: &'a Sheet, key: &str) -> Option<&'a Value> {
    sheet.values.iter().find(|v| v.key == key)
}

/// A value, or one row of its table, as a result names it: the row's own clause, source and
/// amending order where it has them.
#[must_use]
pub fn used(v: &Value, row: Option<usize>, value: &Amount) -> Used {
    // A row quoted on its own cites its own clause.
    let at = row.and_then(|i| v.rows.as_ref()?.get(i));
    let answer = v
        .answers
        .iter()
        .rev()
        .find(|(r, _)| r.is_none() || *r == row);
    let row_clause = at
        .and_then(|r| r.clause.clone())
        .filter(|c| !c.trim().is_empty());
    Used {
        key: v.key.clone(),
        row,
        value: value.clone(),
        clause: row_clause.unwrap_or_else(|| v.clause.clone()),
        source: at
            .and_then(|r| r.source.clone())
            .unwrap_or_else(|| v.source.clone()),
        amended_by: at.and_then(|r| r.amended_by.clone()),
        condition: at.and_then(|r| r.condition.clone()),
        status: v.status,
        by_answer: answer.map(|(_, a)| a.clone()),
        assurance: v.assurance,
        guidance: v.guidance.clone(),
    }
}

fn trace_of(items: Vec<Used>) -> Trace {
    let unverified = items.iter().any(Used::is_unverified);
    Trace {
        used: items,
        unverified,
        notes: vec![],
    }
}

fn merge(a: &mut Trace, b: Trace) {
    a.unverified |= b.unverified;
    a.used.extend(b.used);
    a.notes.extend(b.notes);
}

/// Whether `x` lies in `[from, to)`, a bound being met within the shared tolerance.
fn within(x: f64, r: Range, same: fn(f64, f64) -> bool) -> bool {
    let above = r.0.is_none_or(|a| x >= a || same(x, a));
    let below = r.1.is_none_or(|b| x < b && !same(x, b));
    above && below
}

/// Whether a row's conditions hold; `Err` names a missing fact.
fn holds(row: &Row, f: &Facts, key: &str, skip_area: bool) -> Result<bool, RuleError> {
    if let (Some(r), false) = (row.plot_area, skip_area)
        && !within(f.area, r, same_area)
    {
        return Ok(false);
    }
    if let Some(r) = row.road_width {
        let Some(w) = f.road else {
            return Err(RuleError::road_width_needed(key));
        };
        if !within(w, r, same_length) {
            return Ok(false);
        }
    }
    if let Some(r) = row.height {
        let Some(h) = f.height else {
            return Err(RuleError::fact_needed("building height", key));
        };
        if !within(h, r, same_length) {
            return Ok(false);
        }
    }
    if let Some(c) = row.area_class {
        let Some(have) = f.class else {
            return Err(RuleError::fact_needed(
                "area class (built-up or non-built-up)",
                key,
            ));
        };
        if c != have {
            return Ok(false);
        }
    }
    Ok(true)
}

/// The row in force: the first whose conditions all hold, or for `largest` the one of them
/// with the greatest value.
fn pick(v: &Value, f: &Facts) -> Result<(Option<usize>, Amount), RuleError> {
    match (&v.value, &v.rows) {
        (Some(a), _) => Ok((None, a.clone())),
        (None, Some(rows)) => {
            let mut found: Option<(usize, &Amount)> = None;
            for (i, row) in rows.iter().enumerate() {
                if !holds(row, f, &v.key, false)? {
                    continue;
                }
                if v.method != Some(Method::Largest) {
                    return Ok((Some(i), row.value.clone()));
                }
                let larger = match (&row.value, found) {
                    (Amount::Number(x), Some((_, Amount::Number(y)))) => x > y,
                    _ => found.is_none(),
                };
                if larger {
                    found = Some((i, &row.value));
                }
            }
            found
                .map(|(i, a)| (Some(i), a.clone()))
                .ok_or_else(|| RuleError::no_rule(&v.key))
        }
        (None, None) => Err(RuleError::no_rule(&v.key)),
    }
}

/// The height from which a setback may be larger. With nothing built yet no height is known, and
/// the setback is that of a low building, with this height as its condition (B0.22): an empty
/// plot shows what can be built on it. Where a use has setbacks for tall buildings only, a low
/// one has no rule: that is said, not asked for as a height that no field takes.
fn taller_from(v: &Value) -> Option<f64> {
    let rows = || v.rows.iter().flatten();
    let tall_only = v.key.starts_with("setback.")
        && rows().next().is_some()
        && rows().all(|r| r.height.is_some_and(|h| h.0.is_some_and(|a| a > 0.0)));
    if v.method != Some(Method::Largest) && !tall_only {
        return None;
    }
    rows().filter_map(|r| r.height?.0).reduce(f64::min)
}

/// The value in force for `key`, falling back from `setback.side_1`/`_2` to `setback.side`.
fn value_in_force(sheet: &Sheet, key: &str, f: &Facts) -> Resolved {
    let fallback = match key {
        "setback.side_1" | "setback.side_2" => Some("setback.side"),
        _ => None,
    };
    let Some(v) = find(sheet, key).or_else(|| fallback.and_then(|k| find(sheet, k))) else {
        return no_value(key, RuleError::no_rule(key));
    };
    let taller = taller_from(v).filter(|_| f.height.is_none());
    let low = Facts {
        height: f.height.or(taller.map(|_| 0.0)),
        ..*f
    };
    match pick(v, &low) {
        Ok((row, a)) => {
            let mut u = used(v, row, &a);
            if let Some(h) = taller {
                let low = format!("for a building below {h} m; a taller one may need more");
                u.condition = Some(match u.condition {
                    Some(c) => format!("{c}; {low}"),
                    None => low,
                });
            }
            Resolved {
                key: key.to_string(),
                value: Some(a),
                reason: None,
                trace: trace_of(vec![u]),
            }
        }
        Err(e) => no_value(key, e),
    }
}

fn no_value(key: &str, e: RuleError) -> Resolved {
    Resolved {
        key: key.to_string(),
        value: None,
        reason: Some(e),
        trace: Trace::default(),
    }
}

/// The value in force for one key on this site.
#[must_use]
pub fn resolve(sheet: &Sheet, site: &Site, key: &str) -> Resolved {
    match plot(site) {
        Ok((_, area)) => value_in_force(sheet, key, &facts(site, area, site.building_height)),
        Err(e) => no_value(key, e),
    }
}

fn number(r: &Resolved) -> Result<f64, RuleError> {
    match (&r.value, &r.reason) {
        (Some(Amount::Number(n)), _) if n.is_finite() => Ok(*n),
        (_, Some(e)) => Err(e.clone()),
        _ => Err(RuleError::sheet_invalid(&r.key, "a number is needed here")),
    }
}

/// The setback key an edge's value is resolved by: `setback.front`, `setback.rear`,
/// `setback.side_1` or `setback.side_2` (B0.8: the report marks each side by its own value).
#[must_use]
pub fn setback_key(e: &crate::site::EdgeFacts) -> &'static str {
    match (e.role, e.side_two) {
        (Role::Front, _) => "setback.front",
        (Role::Rear, _) => "setback.rear",
        (Role::Side, false) => "setback.side_1",
        (Role::Side, true) => "setback.side_2",
    }
}

/// The setback of one edge: that of its role. Where the sheet says so (`setback.second_road`),
/// a side on a road takes at least the front's, also before its proposed role is accepted
/// (B0.22 R4). A rear on a road is one the person marked, and keeps its own, but never stands
/// on the boundary.
#[must_use]
pub fn edge_setback(sheet: &Sheet, site: &Site, e: &crate::site::EdgeFacts) -> Resolved {
    match plot(site) {
        Ok((_, area)) => edge_value(sheet, e, &facts(site, area, site.building_height)),
        Err(fault) => no_value(setback_key(e), fault),
    }
}

fn edge_value(sheet: &Sheet, e: &crate::site::EdgeFacts, f: &Facts) -> Resolved {
    let own = value_in_force(sheet, setback_key(e), f);
    let Some(Amount::Number(x)) = own.value else {
        return own;
    };
    if e.road_width.is_none() || !(e.role == Role::Side || same_length(x, 0.0)) {
        return own;
    }
    let says = value_in_force(sheet, "setback.second_road", f);
    if says.value.is_none() {
        return own;
    }
    let mut front = value_in_force(sheet, "setback.front", f);
    if matches!(front.value, Some(Amount::Number(y)) if y <= x) {
        return own;
    }
    merge(&mut front.trace, says.trace);
    front
}

/// The envelope's area as it was before B0.27, each edge set back by its own distance, m²; none
/// when it is the same, within 0.01 m². For the notice of B0.27 R8.
#[must_use]
pub fn area_by_edge(sheet: &Sheet, site: &Site) -> Option<f64> {
    let now = envelope(sheet, site).ok()?.area;
    let own: Vec<f64> = site
        .edges
        .iter()
        .map(|e| number(&edge_setback(sheet, site, e)).ok())
        .collect::<Option<_>>()?;
    let before = geom2d::area(&geom2d::offset_per_edge(&region(&site.outline), &own).ok()?);
    ((before - now).abs() > 0.01).then_some(before)
}

fn envelope_with(sheet: &Sheet, site: &Site, f: &Facts) -> Result<(Envelope, Shape), RuleError> {
    if !site.edges.iter().any(|e| e.role == Role::Front) {
        return Err(RuleError::front_needed());
    }
    if site.rear_unclear {
        return Err(RuleError::rear_needed());
    }
    let mut trace = Trace::default();
    let mut setbacks = Vec::with_capacity(site.edges.len());
    for e in &site.edges {
        let r = edge_value(sheet, e, f);
        setbacks.push(number(&r)?);
        // Each value once: a corner side adds its own clause to the front's.
        trace.unverified |= r.trace.unverified;
        for u in r.trace.used {
            if !trace.used.iter().any(|x| x.key == u.key) {
                trace.used.push(u);
            }
        }
    }
    // A side has one setback, the deepest its edges ask for (B0.27 R5, R7), and says so.
    let plot = region(&site.outline);
    let sides = crate::sides::runs(site);
    let setbacks = geom2d::side_distances(plot.outer(), &sides, &setbacks);
    let out = geom2d::setback(&plot, &setbacks, &sides)
        .map_err(|e| RuleError::plot_invalid(&e.message))?;
    trace.notes = sheet
        .header
        .not_expressed
        .iter()
        .map(|n| format!("not checked: notes to clause {} ({})", n.clause, n.text))
        .collect();
    let outlines = out
        .regions()
        .iter()
        .flat_map(|r| r.outlines())
        .map(|o| o.vertices().iter().map(|v| [v.x, v.y, v.bulge]).collect())
        .collect();
    let env = Envelope {
        outlines,
        area: geom2d::area(&out),
        setbacks,
        trace,
    };
    Ok((env, out))
}

/// The buildable envelope: each plot edge moved in by the setback of its role.
///
/// # Errors
///
/// `core.rules.front_needed` when no edge is a front; `no_rule`, `road_width_needed` or `fact_needed` for a setback that cannot be
/// resolved; `plot_invalid` for a faulty plot.
pub fn envelope(sheet: &Sheet, site: &Site) -> Result<Envelope, RuleError> {
    let (_, area) = plot(site)?;
    envelope_with(sheet, site, &facts(site, area, site.building_height)).map(|(e, _)| e)
}

fn figure(value: Result<Amount, RuleError>, trace: Trace) -> Figure {
    match value {
        Ok(v) => Figure {
            value: Some(v),
            reason: None,
            trace,
        },
        Err(e) => Figure {
            value: None,
            reason: Some(e),
            trace,
        },
    }
}

/// Floor area at the base ratio: the plot times the row in force, or summed by slices for a
/// telescopic table. Also the nominal ratio of the slab the plot falls in.
fn base_area(sheet: &Sheet, f: &Facts) -> Result<(f64, f64, Trace), RuleError> {
    let Some(v) = find(sheet, "far.base") else {
        return Err(RuleError::no_rule("far.base"));
    };
    if !matches!(v.method, Some(Method::Telescopic | Method::OneBelow)) {
        let (row, a) = pick(v, f)?;
        let Amount::Number(ratio) = a else {
            return Err(RuleError::sheet_invalid("far.base", "a number is needed"));
        };
        return Ok((f.area * ratio, ratio, trace_of(vec![used(v, row, &a)])));
    }
    let Some(rows) = &v.rows else {
        return Err(RuleError::no_rule("far.base"));
    };
    // The rows that hold on every condition but plot area, in order.
    let mut slabs = Vec::new();
    for (i, row) in rows.iter().enumerate() {
        if holds(row, f, "far.base", true)? {
            let Amount::Number(ratio) = row.value else {
                return Err(RuleError::sheet_invalid("far.base", "a number is needed"));
            };
            slabs.push((i, row.plot_area.unwrap_or(Range(None, None)), ratio));
        }
    }
    let Some(first) = slabs.first() else {
        return Err(RuleError::no_rule("far.base"));
    };
    if first
        .1
        .0
        .is_some_and(|lo| f.area < lo && !same_area(f.area, lo))
    {
        return Err(RuleError::no_rule("far.base"));
    }
    if v.method == Some(Method::OneBelow) {
        return one_below(v, f, &slabs);
    }
    let (mut sum, mut from, mut nominal, mut items) = (0.0, 0.0_f64, None, Vec::new());
    for (i, range, ratio) in &slabs {
        let to = range.1.unwrap_or(f64::INFINITY);
        let slice = f.area.min(to) - from;
        let own = within(f.area, *range, same_area);
        if slice > 0.0 {
            sum += slice * ratio;
        }
        if slice > 0.0 || own {
            items.push(used(v, Some(*i), &Amount::Number(*ratio)));
        }
        if own {
            nominal = Some(*ratio);
        }
        from = to;
        // A plot exactly on this slab's upper bound belongs to the next slab (R3).
        if f.area < to && !same_area(f.area, to) {
            break;
        }
    }
    match nominal {
        Some(n) if from >= f.area || same_area(from, f.area) => Ok((sum, n, trace_of(items))),
        _ => Err(RuleError::no_rule("far.base")),
    }
}

/// Floor area by the row the plot falls in and the one before it: up to where its own row starts
/// at the rate before, the rest at its own.
fn one_below(
    v: &Value,
    f: &Facts,
    slabs: &[(usize, Range, f64)],
) -> Result<(f64, f64, Trace), RuleError> {
    let own = slabs
        .iter()
        .position(|(_, range, _)| within(f.area, *range, same_area))
        .ok_or_else(|| RuleError::no_rule("far.base"))?;
    let (row, range, ratio) = slabs[own];
    let item = |row: usize, ratio: f64| used(v, Some(row), &Amount::Number(ratio));
    let Some((below, _, before)) = own.checked_sub(1).map(|i| slabs[i]) else {
        return Ok((f.area * ratio, ratio, trace_of(vec![item(row, ratio)])));
    };
    let from = range.0.unwrap_or(0.0);
    let sum = from * before + (f.area - from) * ratio;
    let items = vec![item(below, before), item(row, ratio)];
    Ok((sum, ratio, trace_of(items)))
}

fn amount_figure(sheet: &Sheet, key: &str, f: &Facts, times: Option<f64>) -> Figure {
    let r = value_in_force(sheet, key, f);
    let value = match (&r.value, &r.reason) {
        (Some(Amount::Number(n)), _) => Ok(Amount::Number(times.map_or(*n, |t| t * n))),
        (Some(w @ Amount::Word(_)), _) => Ok(w.clone()),
        (None, Some(e)) => Err(e.clone()),
        (None, None) => Err(RuleError::no_rule(key)),
    };
    figure(value, r.trace)
}

fn permissible_with(sheet: &Sheet, f: &Facts) -> Permissible {
    let base = match base_area(sheet, f) {
        Ok((a, _, t)) => figure(Ok(Amount::Number(a)), t),
        Err(e) => figure(Err(e), Trace::default()),
    };
    Permissible {
        base_floor_area: base,
        max_floor_area: amount_figure(sheet, "far.max", f, Some(f.area)),
        coverage_area: amount_figure(sheet, "coverage.max", f, Some(f.area)),
        height: amount_figure(sheet, "height.max", f, None),
    }
}

/// The permissible figures: floor area at the base and maximum ratios, coverage and height.
#[must_use]
pub fn permissible(sheet: &Sheet, site: &Site) -> Permissible {
    match plot(site) {
        Ok((_, area)) => permissible_with(sheet, &facts(site, area, site.building_height)),
        Err(e) => {
            let none = || figure(Err(e.clone()), Trace::default());
            Permissible {
                base_floor_area: none(),
                max_floor_area: none(),
                coverage_area: none(),
                height: none(),
            }
        }
    }
}

/// A limit check; `same` is the tolerance of the measure: `same_area` or `same_length`.
fn limit(
    used: f64,
    limit: Option<f64>,
    reason: Option<RuleError>,
    trace: Trace,
    same: fn(f64, f64) -> bool,
) -> LimitCheck {
    let outcome = match (limit, &reason) {
        (_, Some(_)) => Outcome::NotComputable,
        (Some(l), None) if used > l && !same(used, l) => Outcome::Fail,
        _ => Outcome::Pass,
    };
    LimitCheck {
        used,
        limit,
        ratio: None,
        outcome,
        reason,
        trace,
    }
}

fn not_computable(e: RuleError) -> LimitCheck {
    limit(0.0, None, Some(e), Trace::default(), same_length)
}

fn far_not_computable(used: f64, e: RuleError) -> FarCheck {
    FarCheck {
        used,
        base: None,
        max: None,
        used_ratio: None,
        base_ratio: None,
        max_ratio: None,
        purchasable: 0.0,
        charge: None,
        outcome: Outcome::NotComputable,
        obligations: vec![],
        reason: Some(e),
        trace: Trace::default(),
    }
}

/// Floor area ratio with purchasable FAR (UP bye-laws 2025 § 9.2; D-147 item 5).
fn far_check(sheet: &Sheet, f: &Facts, site: &Site, used: f64) -> FarCheck {
    let (base, nominal, mut trace) = match base_area(sheet, f) {
        Ok(b) => b,
        Err(e) => return far_not_computable(used, e),
    };
    let max = value_in_force(sheet, "far.max", f);
    let max_area = match &max.value {
        Some(Amount::Number(n)) => Some(f.area * n),
        _ => None,
    };
    let mut check = FarCheck {
        used,
        base: Some(base),
        max: max_area,
        used_ratio: Some(used / f.area),
        base_ratio: Some(base / f.area),
        max_ratio: max_area.map(|m| m / f.area),
        purchasable: 0.0,
        charge: None,
        outcome: Outcome::Pass,
        obligations: vec![],
        reason: None,
        trace: Trace::default(),
    };
    if used <= base || same_area(used, base) {
        check.trace = trace;
        return check;
    }
    // Above the base: purchasable only where the sheet gives a maximum. No row for this site
    // means none can be bought (fail); a missing fact means the answer is not known yet.
    if max.value.is_none() {
        merge(&mut trace, max.trace);
        match max.reason {
            Some(e) if e.code != "core.rules.no_rule" => {
                check.outcome = Outcome::NotComputable;
                check.reason = Some(e);
            }
            _ => check.outcome = Outcome::Fail,
        }
        check.trace = trace;
        return check;
    }
    merge(&mut trace, max.trace);
    if max_area.is_some_and(|m| used > m && !same_area(used, m)) {
        check.outcome = Outcome::Fail;
        check.trace = trace;
        return check;
    }
    let extra = used - base;
    check.purchasable = extra;
    let factor = value_in_force(sheet, "far.purchasable.factor", f);
    let min_road = value_in_force(sheet, "far.purchasable.min_road", f);
    let (p, need) = match (number(&factor), number(&min_road)) {
        (Ok(p), Ok(n)) => (p, n),
        (Err(e), _) | (_, Err(e)) => {
            check.outcome = Outcome::NotComputable;
            check.reason = Some(e);
            check.trace = trace;
            return check;
        }
    };
    let (factor_clause, road_clause) = (
        factor.trace.used[0].clause.clone(),
        min_road.trace.used[0].clause.clone(),
    );
    merge(&mut trace, factor.trace);
    merge(&mut trace, min_road.trace);
    check.trace = trace;
    // A road of 0 m is no condition: the width is not asked for.
    if !same_length(need, 0.0) {
        let Some(width) = f.road else {
            check.outcome = Outcome::NotComputable;
            check.reason = Some(RuleError::road_width_needed("far.purchasable.min_road"));
            return check;
        };
        let met = width >= need || same_length(width, need);
        check.obligations.push(Obligation {
            kind: ObligationKind::SiteCondition,
            text: format!(
                "Purchasable FAR needs a road at least {need} m wide; the road is {width} m"
            ),
            clause: road_clause,
            amount: None,
            met: Some(met),
        });
        if !met {
            check.outcome = Outcome::Fail;
            return check;
        }
    }
    let approval = Obligation {
        kind: ObligationKind::Approval,
        text: "Purchasable FAR is not granted as of right; the authority's approval is needed"
            .to_string(),
        clause: factor_clause.clone(),
        amount: None,
        met: None,
    };
    // Above the purchasable share of the base (§ 9.2.3, rounded as its Note-2 asks) the floor
    // area is premium, at another rate: no charge is better than one too low. A sheet that does
    // not state the share, as those of Uttar Pradesh before version 3, gives none either.
    let share = value_in_force(sheet, "far.purchasable.share", f);
    let withheld = match (&share.value, share.reason) {
        (Some(Amount::Number(part)), _) => {
            let most = (nominal * part * 100.0).round() / 100.0 * f.area;
            (extra > most && !same_area(extra, most)).then(|| RuleError::premium_charge(most))
        }
        (Some(_), _) => None,
        (None, Some(e)) if e.code != "core.rules.no_rule" => {
            check.outcome = Outcome::NotComputable;
            check.reason = Some(e);
            return check;
        }
        (None, _) => Some(RuleError::share_not_stated()),
    };
    if withheld.is_some() {
        merge(&mut check.trace, share.trace);
        check.reason = withheld;
        check.obligations.push(approval);
        check.outcome = Outcome::PassWithConditions;
        return check;
    }
    let Some(rate) = site.circle_rate.filter(|r| r.is_finite() && *r >= 0.0) else {
        check.outcome = Outcome::NotComputable;
        check.reason = Some(RuleError::fact_needed(
            "circle rate",
            "far.purchasable.factor",
        ));
        return check;
    };
    if nominal <= 0.0 {
        check.outcome = Outcome::NotComputable;
        check.reason = Some(RuleError::sheet_invalid(
            "far.base",
            "a ratio above zero is needed",
        ));
        return check;
    }
    // C = Le × Rc × P, where Le is the purchasable area divided by the slab's base ratio.
    let charge = extra / nominal * rate * p;
    check.charge = Some(charge);
    check.obligations.push(Obligation {
        kind: ObligationKind::Fee,
        text: format!(
            "Charge for purchasable FAR: C = Le × Rc × P = ({extra:.2} ÷ {nominal}) × {rate} × {p}"
        ),
        clause: factor_clause,
        amount: Some(charge),
        met: None,
    });
    check.obligations.push(approval);
    check.outcome = Outcome::PassWithConditions;
    check
}

/// One need against the site. A condition the application cannot see leaves a need that is met
/// as not known; a need that is not met stays not met whatever the condition.
fn need(sheet: &Sheet, key: &str, f: &Facts, front: bool, trace: &mut Trace) -> Need {
    let r = value_in_force(sheet, key, f);
    let used = r.trace.used.first().cloned();
    let actual = if key == "road.min_width" {
        f.road
    } else {
        Some(f.area)
    };
    let limit = match r.value {
        Some(Amount::Number(n)) => Some(n),
        _ => None,
    };
    let road_reason = || {
        if front {
            RuleError::road_width_needed(key)
        } else {
            RuleError::front_needed()
        }
    };
    let (met, reason) = match (&r.value, limit, actual) {
        (Some(Amount::Word(w)), _, _) if w == "no_restriction" => (Some(true), None),
        (_, Some(_), None) => (None, Some(road_reason())),
        (_, Some(l), Some(a)) => (
            Some(match key {
                "road.min_width" => a >= l || same_length(a, l),
                "plot.max_area" => a < l && !same_area(a, l),
                _ => a >= l || same_area(a, l),
            }),
            None,
        ),
        _ => (
            None,
            Some(match r.reason {
                Some(e) if e.code == "core.rules.road_width_needed" => road_reason(),
                Some(e) => e,
                None => RuleError::no_rule(key),
            }),
        ),
    };
    let condition = used.as_ref().and_then(|u| u.condition.clone());
    merge(trace, r.trace);
    Need {
        key: key.to_string(),
        limit,
        actual,
        met: met.filter(|m| !m || condition.is_none()),
        condition,
        clause: used.map(|u| u.clause),
        reason,
    }
}

/// Whether the use is permitted on this plot and road. A sheet states `no_restriction` where
/// the bye-law sets no limit, so a key it does not hold is a rule not known: also the greatest
/// plot, which no Uttar Pradesh sheet before version 3 looked for.
fn permission(sheet: &Sheet, site: &Site, f: &Facts) -> Permission {
    let front = site.edges.iter().any(|e| e.role == Role::Front);
    let mut trace = Trace::default();
    let needs: Vec<Need> = ["plot.min_area", "plot.max_area", "road.min_width"]
        .into_iter()
        .map(|k| need(sheet, k, f, front, &mut trace))
        .collect();
    let outcome = if needs.iter().any(|n| n.met == Some(false)) {
        Permitted::NotPermitted
    } else if needs.iter().all(|n| n.met == Some(true)) {
        Permitted::Permitted
    } else {
        Permitted::NotKnown
    };
    Permission {
        outcome,
        needs,
        trace,
    }
}

/// The subjects no sheet of this version is checked for, named so nobody takes silence for a
/// pass (B0.22 R9). Their rules are B1.3.
#[must_use]
pub fn not_checked(sheet: &Sheet) -> Vec<&'static str> {
    let mut out = vec![
        "Parking",
        "Basement",
        "Distance between buildings",
        "Fire safety certificate",
    ];
    if sheet.header.use_type.contains("group-housing") {
        out.push("Open space of group housing");
    }
    out
}

/// Every check of the site and its blocks. Advice only: nothing is refused.
#[must_use]
pub fn check(sheet: &Sheet, site: &Site, blocks: &[Block]) -> SiteCheck {
    let floor_area: f64 = blocks.iter().map(|b| b.floor_area).sum();
    let tallest = blocks.iter().map(|b| b.height).reduce(f64::max);
    let (plot, area) = match plot(site) {
        Ok(p) => p,
        Err(e) => {
            return SiteCheck {
                permission: Permission {
                    outcome: Permitted::NotKnown,
                    needs: vec![],
                    trace: Trace::default(),
                },
                blocks: vec![],
                envelope_reason: Some(e.clone()),
                coverage: not_computable(e.clone()),
                far: far_not_computable(floor_area, e.clone()),
                height: not_computable(e),
            };
        }
    };
    let f = facts(site, area, site.building_height.or(tallest));
    // A block number that is not finite or is below zero cannot be checked (rust-core rules).
    let bad = |what: &str, ok: &dyn Fn(&Block) -> bool| {
        blocks
            .iter()
            .position(|b| !ok(b))
            .map(|i| RuleError::block_invalid(i, what))
    };
    let bad_area = bad("its floor area is not a number of zero or more", &|b| {
        b.floor_area.is_finite() && b.floor_area >= 0.0
    });
    let bad_height = bad("its height is not a number of zero or more", &|b| {
        b.height.is_finite() && b.height >= 0.0
    });
    let env = envelope_with(sheet, site, &f);
    let footprints: Vec<Option<Shape>> = blocks.iter().map(|b| shape(&b.footprint).ok()).collect();
    let block_checks = footprints
        .iter()
        .enumerate()
        .map(|(index, fp)| {
            let outside = match (&env, fp) {
                (Ok((_, e)), Some(s)) => geom2d::difference(s, e).ok().map(|d| geom2d::area(&d)),
                _ => None,
            };
            match outside {
                Some(a) if same_area(a, 0.0) || a < 0.0 => BlockCheck {
                    index,
                    area_outside: 0.0,
                    outcome: Outcome::Pass,
                },
                Some(a) => BlockCheck {
                    index,
                    area_outside: a,
                    outcome: Outcome::Fail,
                },
                None => BlockCheck {
                    index,
                    area_outside: 0.0,
                    outcome: Outcome::NotComputable,
                },
            }
        })
        .collect::<Vec<_>>();
    let bad_footprint = footprints
        .iter()
        .position(Option::is_none)
        .map(|i| RuleError::block_invalid(i, "its footprint is not a closed outline"));
    let covered = footprints
        .iter()
        .flatten()
        .try_fold(Shape::empty(), |acc, s| geom2d::union(&acc, s))
        // Of the plot: what stands outside it covers none of it, and is told by the envelope. The
        // model's own figure is the same (B0.26 F13).
        .and_then(|u| geom2d::intersection(&u, &plot))
        .map_or(0.0, |u| geom2d::area(&u));
    // Coverage: a fraction of the plot, or the envelope itself ("after setbacks").
    let cov = value_in_force(sheet, "coverage.max", &f);
    let coverage = match (&cov.value, &cov.reason) {
        _ if bad_footprint.is_some() => limit(covered, None, bad_footprint, cov.trace, same_area),
        (Some(Amount::Number(n)), _) => limit(covered, Some(area * n), None, cov.trace, same_area),
        (Some(Amount::Word(_)), _) => match &env {
            Ok((e, _)) => {
                let mut t = cov.trace;
                merge(&mut t, e.trace.clone());
                let mut l = limit(covered, Some(e.area), None, t, same_area);
                if block_checks.iter().any(|b| b.outcome == Outcome::Fail) {
                    l.outcome = Outcome::Fail;
                }
                l
            }
            Err(e) => limit(covered, None, Some(e.clone()), cov.trace, same_area),
        },
        (None, e) => limit(covered, None, e.clone(), cov.trace, same_area),
    };
    let h = value_in_force(sheet, "height.max", &f);
    let used_height = tallest.unwrap_or(0.0);
    let height = match (&h.value, &h.reason) {
        _ if bad_height.is_some() => limit(0.0, None, bad_height, h.trace, same_length),
        (Some(Amount::Number(n)), _) => limit(used_height, Some(*n), None, h.trace, same_length),
        (Some(Amount::Word(_)), _) => limit(used_height, None, None, h.trace, same_length),
        (None, e) => limit(used_height, None, e.clone(), h.trace, same_length),
    };
    SiteCheck {
        permission: permission(sheet, site, &f),
        blocks: block_checks,
        envelope_reason: env.as_ref().err().cloned(),
        coverage: LimitCheck {
            ratio: coverage.limit.map(|l| l / area),
            ..coverage
        },
        far: match bad_area {
            Some(e) => far_not_computable(floor_area, e),
            None => far_check(sheet, &f, site, floor_area),
        },
        height,
    }
}

/// The room minimum for a room type, by the catalogue's minimum identifier.
#[must_use]
pub fn room_minimum(sheet: &Sheet, id: &str) -> RoomMinimum {
    let get = |m: &str| {
        let key = format!("room.min.{id}.{m}");
        find(sheet, &key).and_then(|v| match &v.value {
            Some(a @ Amount::Number(n)) if n.is_finite() => Some((*n, used(v, None, a))),
            _ => None,
        })
    };
    let (area, width) = (get("area"), get("width"));
    let mut items = Vec::new();
    items.extend(area.iter().map(|(_, u)| u.clone()));
    items.extend(width.iter().map(|(_, u)| u.clone()));
    let reason =
        (area.is_none() && width.is_none()).then(|| RuleError::no_rule(&format!("room.min.{id}")));
    RoomMinimum {
        area: area.map(|(n, _)| n),
        width: width.map(|(n, _)| n),
        reason,
        trace: trace_of(items),
    }
}
