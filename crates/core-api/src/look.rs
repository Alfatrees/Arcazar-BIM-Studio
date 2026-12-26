//! The question `massing.look` (B0.7 repairs): what a person should look at before they keep a
//! design. Why each broken rule is broken, in the project's units; and what is odd though no rule
//! forbids it (D-100: a note, never a refusal): very low floors, rooms left above a lowered roof,
//! more floors than the condition of the height names.

use core_rules::{Outcome, Trace};
use geom2d::tolerance;
use model::{Body, Model, ObjectId, Parent, Session, SketchShape};
use serde::Serialize;
use units::{Context, Quantity, UnitChoice};

/// A floor lower than this is unusual, m (D-172 item 8): a reference, never a limit.
const LOW_FLOOR: f64 = 2.75;

/// A broken rule, in words.
#[derive(Debug, Clone, Serialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct Broken {
    /// `coverage`, `far`, `height` or `envelope`.
    pub rule: String,
    /// The element that reaches outside, for `envelope`.
    pub element: Option<ObjectId>,
    /// What is used, what is allowed, and the clause.
    pub text: String,
    /// The limit it is held to, m² or m; none for `envelope`.
    pub limit: Option<f64>,
    /// The clause of that limit.
    pub clause: Option<String>,
}

/// `massing.look`'s answer.
#[derive(Debug, Clone, Serialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct LookAnswer {
    /// The rules broken, each with its figures.
    pub broken: Vec<Broken>,
    /// What is odd though no rule forbids it.
    pub odd: Vec<String>,
    /// The share of the plot that is covered; none without a plot or a bye-law.
    pub coverage_share: Option<f64>,
    /// The floor area divided by the plot's area; none without a plot or a bye-law.
    pub floor_area_ratio: Option<f64>,
}

/// Answers `massing.look`.
pub(crate) fn look(session: &Session) -> LookAnswer {
    let m = session.model();
    let u = session.unit_choice();
    let mut found = LookAnswer {
        broken: Vec::new(),
        odd: Vec::new(),
        coverage_share: None,
        floor_area_ratio: None,
    };
    let mut limit = None;
    if let Ok(r) = model::rules::results(m) {
        let plot = session
            .values(model::SITE)
            .into_iter()
            .find(|(k, _)| k == "plot_area");
        if let Some((_, plot)) = plot
            && plot > tolerance::AREA
        {
            found.coverage_share = Some(r.check.coverage.used / plot);
            found.floor_area_ratio = Some(r.check.far.used / plot);
        }
        let mut over = |rule: &str, outcome, used, allowed, q, trace: &Trace, key: &str| {
            if outcome != Outcome::Fail {
                return;
            }
            let shown = |v| model::show(v, q, Context::Drawing, &u);
            let mut text = shown(used);
            if let Some(allowed) = allowed {
                text += &format!(", and {} is allowed", shown(allowed));
            }
            let by = trace.used.iter().find(|x| x.key == key);
            if let Some(by) = by {
                let whose = if by.by_answer.is_some() {
                    ", by your answer"
                } else {
                    ""
                };
                text += &format!(" (clause {}{whose})", by.clause);
            }
            found.broken.push(Broken {
                rule: rule.to_string(),
                element: None,
                text,
                limit: allowed,
                clause: by.map(|x| x.clause.clone()),
            });
        };
        let c = &r.check;
        let (cover, far, high) = (&c.coverage, &c.far, &c.height);
        over(
            "coverage",
            cover.outcome,
            cover.used,
            cover.limit,
            Quantity::Area,
            &cover.trace,
            "coverage.max",
        );
        // The greatest floor area where that is passed. Below it the base decides: the part
        // above cannot be bought here, and the core says why.
        let (allowed, by) = match far.max {
            Some(max) if far.used > max && !tolerance::same_area(far.used, max) => {
                (far.max, "far.max")
            }
            _ => (far.base, "far.base"),
        };
        over(
            "far",
            far.outcome,
            far.used,
            allowed,
            Quantity::Area,
            &far.trace,
            by,
        );
        over(
            "height",
            high.outcome,
            high.used,
            high.limit,
            Quantity::Length,
            &high.trace,
            "height.max",
        );
        if let Some(b) = found.broken.iter_mut().find(|b| b.rule == "far") {
            for need in far.obligations.iter().filter(|o| o.met == Some(false)) {
                b.text += &format!(". {} (clause {})", need.text, need.clause);
            }
        }
        for (b, id) in c.blocks.iter().zip(&r.blocks) {
            if b.outcome == Outcome::Fail {
                let out = model::show(b.area_outside, Quantity::Area, Context::Drawing, &u);
                found.broken.push(Broken {
                    rule: "envelope".to_string(),
                    element: Some(id.clone()),
                    text: format!("{out} lies outside"),
                    limit: None,
                    clause: None,
                });
            }
        }
        limit = r.permissible.height.trace.used.iter().find_map(|used| {
            let said = used.condition.as_deref()?;
            Some((
                floors_at_most(said)?,
                format!("{said} (clause {})", used.clause),
            ))
        });
    }
    for (id, o) in &m.objects {
        // A sketch with floors is held to the rules like an element, so it is looked at too.
        if let Body::Sketch {
            label,
            shape:
                SketchShape::Box {
                    floors: Some(floors),
                    floor_height: Some(height),
                    ..
                }
                | SketchShape::Free {
                    floors: Some(floors),
                    floor_height: Some(height),
                    ..
                },
            ..
        } = &o.body
        {
            odd(&mut found.odd, label, *floors, *height, limit.as_ref(), &u);
        }
        if let Body::Block {
            name,
            floors,
            floor_height,
            base_level,
            ..
        } = &o.body
        {
            let roof = base_level + f64::from(*floors) * floor_height;
            odd(
                &mut found.odd,
                name,
                *floors,
                *floor_height,
                limit.as_ref(),
                &u,
            );
            match rooms_above(m, id, roof) {
                0 => {}
                1 => found
                    .odd
                    .push(format!("1 room stands above the roof of {name}")),
                n => found
                    .odd
                    .push(format!("{n} rooms stand above the roof of {name}")),
            }
        }
    }
    found
}

fn odd(
    out: &mut Vec<String>,
    name: &str,
    floors: u32,
    height: f64,
    limit: Option<&(u32, String)>,
    u: &UnitChoice,
) {
    if height < LOW_FLOOR && !tolerance::same_length(height, LOW_FLOOR) {
        let shown = |v| model::show(v, Quantity::Length, Context::Drawing, u);
        out.push(format!(
            "{name} has floors {} high; below {} is unusually low",
            shown(height),
            shown(LOW_FLOOR)
        ));
    }
    if let Some((most, said)) = limit
        && floors > *most
    {
        out.push(format!(
            "{name} has {floors} floors, and the height allowed is on a condition: {said}"
        ));
    }
}

/// The rooms of `block` whose floor stands at its roof or above it.
fn rooms_above(m: &Model, block: &ObjectId, roof: f64) -> usize {
    let of_block = |level: &ObjectId| {
        m.objects
            .get(level)
            .is_some_and(|l| l.parent == Parent::Object(block.clone()))
    };
    m.objects
        .iter()
        .filter(|(_, o)| matches!(o.body, Body::Space { .. }))
        .filter(|(_, o)| matches!(&o.parent, Parent::Object(l) if of_block(l)))
        .filter(|(id, _)| {
            m.space_info(id)
                .is_ok_and(|s| s.elevation > roof || tolerance::same_length(s.elevation, roof))
        })
        .count()
}

/// The number of floors a condition of the bye-law names: "three floors at most, with stilts"
/// gives 3. `None` when it names none.
#[must_use]
pub fn floors_at_most(condition: &str) -> Option<u32> {
    const WORDS: [&str; 8] = [
        "one", "two", "three", "four", "five", "six", "seven", "eight",
    ];
    let words: Vec<&str> = condition.split_whitespace().collect();
    let at = words.windows(4).find(|w| {
        matches!(w[1], "floors" | "storeys") && w[2] == "at" && w[3].trim_end_matches(',') == "most"
    })?;
    let n = WORDS.iter().position(|w| *w == at[0])?;
    u32::try_from(n + 1).ok()
}
