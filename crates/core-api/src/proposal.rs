//! The questions `proposal.shapes` and `proposal.difference` (B0.27 R17): an agent's proposal as
//! a ghost over the design that stands. The first describes a design in shapes and figures and is
//! asked of the agent's option; the second sets that answer beside the design it is asked of, so
//! it stays true while a person works on. Neither changes a model.

use std::collections::BTreeMap;

use geom2d::{Shape, tolerance};
use model::{Body, ErrorCode, Model, ModelError, Session, SketchShape};
use serde::{Deserialize, Serialize};

/// One element, room or sketch of a design, as a ghost of it is drawn.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct ProposedElement {
    /// Its identity.
    pub id: String,
    /// `block`, `sketch` or `space`.
    pub kind: String,
    /// Its name.
    pub name: String,
    /// Its outline and holes on the plan, each closed, m.
    pub rings: Vec<Vec<[f64; 2]>>,
    /// The lines of it in 3D, `[x, y, z, x, y, z]`, m.
    pub lines: Vec<[f64; 6]>,
    /// Its faces in 3D as triangles, `[x, y, z]` three times, m; none when flat.
    pub faces: Vec<[f64; 9]>,
    /// Height of its underside, m.
    pub base: f64,
    /// From its underside to its top, m; 0 when flat.
    pub height: f64,
    /// Its floors; 0 when flat.
    pub floors: u32,
}

/// The figures of a design that a proposal is judged by.
#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct ProposalFigures {
    /// Elements with floors.
    pub elements: u32,
    /// Floor area of all, m².
    pub floor_area: f64,
    /// Ground they cover, m²; none without a plot.
    pub coverage: Option<f64>,
    /// The greatest height, m.
    pub height: f64,
}

/// `proposal.shapes`'s answer.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct ProposalShapes {
    /// The elements, rooms and sketches, in identity order.
    pub elements: Vec<ProposedElement>,
    /// The figures of the whole.
    pub figures: ProposalFigures,
}

/// `proposal.difference`'s arguments.
#[derive(Debug, Clone, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct ProposalDifferenceArgs {
    /// What `proposal.shapes` said of the proposal.
    pub proposal: ProposalShapes,
}

/// What a proposal does with an element.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "snake_case")]
pub enum Change {
    /// It is new.
    Added,
    /// It stands elsewhere, or has another size or height.
    Changed,
    /// It goes.
    Removed,
}

/// One element a proposal changes.
#[derive(Debug, Clone, Serialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct ProposedChange {
    /// What happens to it.
    pub change: Change,
    /// The element as proposed; as it stands now when it goes.
    pub element: ProposedElement,
}

/// `proposal.difference`'s answer.
#[derive(Debug, Clone, Serialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct ProposalDifference {
    /// What changes, in identity order.
    pub changes: Vec<ProposedChange>,
    /// The figures as the design stands.
    pub before: ProposalFigures,
    /// The figures as proposed.
    pub after: ProposalFigures,
}

fn unreadable(e: geom2d::GeomError) -> ModelError {
    ModelError::new(
        ErrorCode::InvalidGeometry,
        format!("proposal: {}", e.message),
    )
}

/// The name of what a ghost is drawn of, and none for what has no shape of its own.
fn name_of(body: &Body) -> Option<&String> {
    match body {
        Body::Block { name, .. } | Body::Space { name, .. } => Some(name),
        Body::Sketch { label, .. } => Some(label),
        _ => None,
    }
}

fn rings(shape: &Shape) -> Result<Vec<Vec<[f64; 2]>>, ModelError> {
    let flat = geom2d::flatten(shape, tolerance::DISPLAY_SAGITTA).map_err(unreadable)?;
    Ok(flat
        .regions()
        .iter()
        .flat_map(|r| std::iter::once(r.outer()).chain(r.holes()))
        .map(|o| o.vertices().iter().map(|v| [v.x, v.y]).collect())
        .collect())
}

fn elements(m: &Model) -> Result<Vec<ProposedElement>, ModelError> {
    let drawn = tessellate::display(m)?;
    let by_id: BTreeMap<&str, &tessellate::DisplayObject> =
        drawn.objects.iter().map(|o| (o.id.as_str(), o)).collect();
    let mut found = Vec::new();
    for (id, o) in &m.objects {
        let Some(name) = name_of(&o.body) else {
            continue;
        };
        let shape = match &o.body {
            Body::Sketch {
                shape: SketchShape::Bubble { centre, area },
                ..
            } => tessellate::circle(*centre, *area)?,
            body => match model::object_shape(body) {
                Some(shape) => shape?,
                None => continue,
            },
        };
        let rings = rings(&shape)?;
        let (lines, faces, base, height, floors) = if let Some(d) = by_id.get(id.as_str()) {
            let from = d.segments.start as usize * 6;
            let ends = &drawn.lines[from..from + d.segments.count as usize * 6];
            let lines = ends
                .as_chunks::<6>()
                .0
                .iter()
                .map(|l| l.map(f64::from))
                .collect();
            let faces = if d.height > 0.0 {
                let from = d.triangles.start as usize;
                drawn.indices[from..from + d.triangles.count as usize]
                    .as_chunks::<3>()
                    .0
                    .iter()
                    .map(|t| {
                        std::array::from_fn(|i| {
                            f64::from(drawn.positions[t[i / 3] as usize * 3 + i % 3])
                        })
                    })
                    .collect()
            } else {
                Vec::new()
            };
            (lines, faces, d.base, d.height, d.floors)
        } else {
            // A room: flat, on its level.
            let z = m.space_info(id)?.elevation;
            let lines = rings
                .iter()
                .flat_map(|r| r.iter().zip(r.iter().cycle().skip(1)))
                .map(|(a, b)| [a[0], a[1], z, b[0], b[1], z])
                .collect();
            (lines, Vec::new(), z, 0.0, 0)
        };
        found.push(ProposedElement {
            id: id.as_str().to_string(),
            kind: o.body.kind().to_string(),
            name: name.clone(),
            rings,
            lines,
            faces,
            base,
            height,
            floors,
        });
    }
    Ok(found)
}

fn figures(session: &Session) -> ProposalFigures {
    let totals: BTreeMap<String, f64> = session.values(model::SITE).into_iter().collect();
    let of = |name: &str| totals.get(name).copied().unwrap_or(0.0);
    ProposalFigures {
        elements: u32::try_from(model::rules::blocks(session.model()).len()).unwrap_or(u32::MAX),
        floor_area: of("built_up_area"),
        coverage: totals
            .get("ground_coverage")
            .zip(totals.get("plot_area"))
            .map(|(share, plot)| share * plot),
        height: of("greatest_height"),
    }
}

/// Answers `proposal.shapes`.
///
/// # Errors
///
/// `InvalidGeometry` for a shape that cannot be drawn, which the model's own checks prevent.
pub(crate) fn shapes(session: &Session) -> Result<ProposalShapes, ModelError> {
    Ok(ProposalShapes {
        elements: elements(session.model())?,
        figures: figures(session),
    })
}

/// Whether two elements stand in the same place with the same size: a name is no shape.
fn same(a: &ProposedElement, b: &ProposedElement) -> bool {
    let near = tolerance::same_length;
    let points = |e: &ProposedElement| e.rings.iter().map(Vec::len).collect::<Vec<_>>();
    a.floors == b.floors
        && near(a.base, b.base)
        && near(a.height, b.height)
        && points(a) == points(b)
        && a.rings
            .iter()
            .flatten()
            .zip(b.rings.iter().flatten())
            .all(|(p, q)| near(p[0], q[0]) && near(p[1], q[1]))
}

/// Answers `proposal.difference`.
///
/// # Errors
///
/// As [`shapes`].
pub(crate) fn difference(
    session: &Session,
    a: ProposalDifferenceArgs,
) -> Result<ProposalDifference, ModelError> {
    let by_id = |all: Vec<ProposedElement>| -> BTreeMap<String, ProposedElement> {
        all.into_iter().map(|e| (e.id.clone(), e)).collect()
    };
    let mut now = by_id(elements(session.model())?);
    let mut changes = BTreeMap::new();
    for (id, element) in by_id(a.proposal.elements) {
        let change = match now.remove(&id) {
            None => Change::Added,
            Some(stands) if same(&stands, &element) => continue,
            Some(_) => Change::Changed,
        };
        changes.insert(id, ProposedChange { change, element });
    }
    for (id, element) in now {
        let change = Change::Removed;
        changes.insert(id, ProposedChange { change, element });
    }
    Ok(ProposalDifference {
        changes: changes.into_values().collect(),
        before: figures(session),
        after: a.proposal.figures,
    })
}
