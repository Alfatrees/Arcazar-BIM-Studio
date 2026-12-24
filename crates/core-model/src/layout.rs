//! Spaces as flat outlines on a level and the block's grid (B0.12, `core.model`): the
//! commands `space.place`, `space.reshape` and `grid.set`, and what a space reads out.
//!
//! The space's type and the grid's bays are properties (D-072, D-073), set through the
//! B0.11 property checks in the same change as the record, so an agent's values stay
//! proposed until a person confirms them (D-070).

use serde::{Deserialize, Serialize};
use serde_json::{Value, json};

use crate::change::Change;
use crate::command::{add, check_geometry};
use crate::error::{ErrorCode, ModelError};
use crate::geom;
use crate::id::{Author, BlockId, GridId, LevelId, ObjectId, SpaceId};
use crate::object::{Body, Model, Object, Parent, Props, VertexArr};
use crate::programme::known_type;
use crate::property::{self, PropertyLine, SetProperties, bad};

/// `space.place`: a new space of a type, with its outline, on a level.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct SpacePlace {
    /// New identity.
    pub id: SpaceId,
    /// The level it stands on.
    pub level: LevelId,
    /// Its space type, from the space-type library.
    #[serde(rename = "type")]
    pub space_type: String,
    /// Name, such as `Bedroom 2`.
    pub name: String,
    /// Its outline, `[x, y, bulge]` in site metres.
    pub outline: Vec<VertexArr>,
}

/// `space.reshape`: a new outline for a space.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct SpaceReshape {
    /// The space.
    pub id: SpaceId,
    /// Its new outline, `[x, y, bulge]` in site metres.
    pub outline: Vec<VertexArr>,
}

/// `grid.set`: makes or changes a block's rectangular grid.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct GridSet {
    /// The grid: a new identity, or the block's grid to change it.
    pub id: GridId,
    /// The block.
    pub block: BlockId,
    /// Where the first lines meet, site metres.
    pub origin: [f64; 2],
    /// Bay widths across, left to right, metres; each above 0.
    pub across: Vec<f64>,
    /// Bay widths along, bottom to top, metres; each above 0.
    pub along: Vec<f64>,
}

/// What a space reads out: its name, type, colour, area and where it stands.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct SpaceInfo {
    /// Name.
    pub name: String,
    /// Its space type, when set.
    pub space_type: Option<String>,
    /// Its colour as `#RRGGBB`: its own, else its type's.
    pub colour: Option<String>,
    /// The area inside its outline, m²; 0 when it has no outline.
    pub area: f64,
    /// The height of its floor above the site datum, metres: the elevation of a level made
    /// with its block (B0.18), else the block's base level plus the level's elevation.
    pub elevation: f64,
    /// The level it stands on.
    pub level: Option<ObjectId>,
    /// Its outline, when it has one.
    pub outline: Option<Vec<VertexArr>>,
}

fn model_code(e: ModelError, code: &'static str) -> ModelError {
    let c = e.module_code.unwrap_or(code);
    e.with_module_code(c)
}

/// Checks an outline: `core.model.invalid_geometry` "This outline crosses itself …" when
/// it is not one simple loop.
pub(crate) fn outline_ok(outline: &[VertexArr]) -> Result<(), ModelError> {
    match geom::outline_shape(outline) {
        Ok(_) => Ok(()),
        Err(e) if e.code == ErrorCode::InvalidGeometry => Err(ModelError::new(
            ErrorCode::InvalidGeometry,
            format!(
                "This outline crosses itself or does not close: {}",
                e.message
            ),
        )
        .with_module_code("core.model.invalid_geometry")),
        Err(e) => Err(model_code(e, "core.model.invalid_geometry")),
    }
}

fn level_ok(m: &Model, level: &ObjectId) -> Result<(), ModelError> {
    match m.objects.get(level) {
        Some(Object {
            body: Body::Level { .. },
            ..
        }) => Ok(()),
        _ => Err(ModelError::new(
            ErrorCode::UnknownIdentity,
            format!("there is no level {}", level.as_str()),
        )
        .with_module_code("core.model.unknown_level")),
    }
}

/// The change of `first`, then of what `next` makes of the model after it, as one change.
pub(crate) fn then(
    m: &Model,
    first: Change,
    next: impl FnOnce(&Model) -> Result<Change, ModelError>,
) -> Result<Change, ModelError> {
    let mut after = m.clone();
    first.apply(&mut after, true);
    let second = next(&after)?;
    let mut out = first;
    for c in second.objects {
        if let Some(o) = out.objects.iter_mut().find(|o| o.id == c.id) {
            o.after = c.after;
        } else {
            out.objects.push(c);
        }
    }
    if let Some((_, a)) = second.project {
        let b = out
            .project
            .take()
            .map_or_else(|| m.project.clone(), |p| p.0);
        out.project = Some((b, a));
    }
    if let Some((_, a)) = second.site {
        let b = out.site.take().map_or_else(|| m.site.clone(), |p| p.0);
        out.site = Some((b, a));
    }
    if let Some((_, a)) = second.definitions {
        let b = out
            .definitions
            .take()
            .map_or_else(|| m.definitions.clone(), |p| p.0);
        out.definitions = Some((b, a));
    }
    out.added.extend(second.added);
    Ok(out)
}

/// Sets property values on an element through the B0.11 checks.
pub(crate) fn set_props(
    m: &Model,
    element: &ObjectId,
    values: &[(&str, Value)],
    author: &Author,
) -> Result<Change, ModelError> {
    let lines = values
        .iter()
        .map(|(p, v)| PropertyLine {
            element: element.as_str().to_string(),
            property: (*p).to_string(),
            value: v.clone(),
            seen_at: 0,
            by: None,
        })
        .collect();
    property::plan_set(m, &SetProperties { lines }, author, None)
}

pub(crate) fn plan_place(m: &Model, a: &SpacePlace, author: &Author) -> Result<Change, ModelError> {
    level_ok(m, &a.level.any())?;
    known_type(m.catalogue(), &a.space_type)?;
    outline_ok(&a.outline)?;
    let body = Body::Space {
        name: a.name.clone(),
        target_area: None,
        outline: Some(a.outline.clone()),
        fulfils: None,
        aligned_to: Vec::new(),
    };
    let first = add(m, &a.id.any(), &Parent::Object(a.level.any()), body)
        .map_err(|e| model_code(e, "core.model.invalid_argument"))?;
    then(m, first, |after| {
        set_props(
            after,
            &a.id.any(),
            &[("arc.space.type", json!(a.space_type))],
            author,
        )
    })
}

pub(crate) fn plan_reshape(m: &Model, a: &SpaceReshape) -> Result<Change, ModelError> {
    let o = m
        .objects
        .get(&a.id.any())
        .filter(|o| matches!(o.body, Body::Space { .. }))
        .ok_or_else(|| {
            ModelError::new(
                ErrorCode::UnknownIdentity,
                format!("{} is not a space", a.id.as_str()),
            )
            .with_module_code("core.model.unknown_space")
        })?;
    outline_ok(&a.outline)?;
    let mut n = o.clone();
    if let Body::Space { outline, .. } = &mut n.body {
        *outline = Some(a.outline.clone());
    }
    check_geometry(&n.body).map_err(|e| model_code(e, "core.model.invalid_geometry"))?;
    Ok(Change::replace(&a.id.any(), o, n))
}

fn spacing_ok(bays: &[f64], what: &str) -> Result<(), ModelError> {
    if bays.is_empty() {
        return Err(bad(
            "core.model.invalid_spacing",
            format!("give at least one bay {what}"),
        ));
    }
    for (i, b) in bays.iter().enumerate() {
        if !(b.is_finite() && *b > geom2d::tolerance::LENGTH && *b <= geom::COORDINATE_LIMIT) {
            return Err(bad(
                "core.model.invalid_spacing",
                format!(
                    "bay {} {what} is {b} m; a bay must be wider than 0 m",
                    i + 1
                ),
            ));
        }
    }
    Ok(())
}

pub(crate) fn plan_grid(m: &Model, a: &GridSet, author: &Author) -> Result<Change, ModelError> {
    match m.objects.get(&a.block.any()) {
        Some(Object {
            body: Body::Block { .. },
            ..
        }) => {}
        _ => {
            return Err(ModelError::new(
                ErrorCode::UnknownIdentity,
                format!("there is no element {}", a.block.as_str()),
            )
            .with_module_code("core.model.unknown_block"));
        }
    }
    spacing_ok(&a.across, "across")?;
    spacing_ok(&a.along, "along")?;
    for v in a.origin {
        if !(v.is_finite() && v.abs() <= geom::COORDINATE_LIMIT) {
            return Err(bad(
                "core.model.invalid_geometry",
                format!("origin {v} is not within {} m", geom::COORDINATE_LIMIT),
            ));
        }
    }
    let existing = m.grid_of(&a.block.any());
    let first = match (&existing, m.objects.get(&a.id.any())) {
        (Some(g), Some(o)) if *g == a.id.any() => {
            let mut n = o.clone();
            if let Body::Grid { origin, .. } = &mut n.body {
                *origin = a.origin;
            }
            Change::replace(&a.id.any(), o, n)
        }
        (Some(g), _) => {
            return Err(bad(
                "core.model.grid_exists",
                format!(
                    "this element already has grid {}; change that one",
                    g.as_str()
                ),
            ));
        }
        (None, _) => add(
            m,
            &a.id.any(),
            &Parent::Object(a.block.any()),
            Body::Grid {
                name: "Grid".to_string(),
                origin: a.origin,
            },
        )
        .map_err(|e| model_code(e, "core.model.invalid_argument"))?,
    };
    then(m, first, |after| {
        set_props(
            after,
            &a.id.any(),
            &[
                ("arc.grid.form", json!("rectangular")),
                ("arc.grid.spacing_across", json!(a.across)),
                ("arc.grid.spacing_along", json!(a.along)),
            ],
            author,
        )
    })
}

/// A sketch's outline: a box's four corners or a free shape's vertices.
pub(crate) fn sketch_outline(body: &Body) -> Option<Vec<VertexArr>> {
    match body {
        Body::Sketch {
            shape: crate::object::SketchShape::Box { shape, .. },
            ..
        } => Some(geom::box_outline(shape)),
        Body::Sketch {
            shape: crate::object::SketchShape::Free { outline, .. },
            ..
        } => Some(outline.clone()),
        _ => None,
    }
}

/// The object record of a sketch promoted to a room on `level`.
pub(crate) fn promoted_room(
    m: &Model,
    o: &Object,
    level: Option<&ObjectId>,
) -> Result<Object, ModelError> {
    let level = level.ok_or_else(|| {
        bad(
            "core.model.invalid_argument",
            "give the level the room stands on",
        )
    })?;
    level_ok(m, level)?;
    let Body::Sketch {
        label, target_area, ..
    } = &o.body
    else {
        return Err(bad(
            "core.model.invalid_argument",
            format!(
                "only a sketch object can be promoted; this is {}",
                o.body.in_words()
            ),
        ));
    };
    let outline = sketch_outline(&o.body).ok_or_else(|| {
        bad(
            "core.model.invalid_argument",
            "a bubble has no outline to become a room; turn it into a box first",
        )
    })?;
    Ok(Object {
        parent: Parent::Object(level.clone()),
        properties: o.properties.clone(),
        body: Body::Space {
            name: label.clone(),
            target_area: *target_area,
            outline: Some(outline),
            fulfils: None,
            aligned_to: Vec::new(),
        },
    })
}

impl Model {
    /// What a space reads out.
    ///
    /// # Errors
    ///
    /// `core.model.unknown_space` when `id` is not a space; the geometry error of a stored
    /// outline that cannot be read.
    pub fn space_info(&self, id: &ObjectId) -> Result<SpaceInfo, ModelError> {
        let o = self.objects.get(id).ok_or_else(|| {
            ModelError::new(
                ErrorCode::UnknownIdentity,
                format!("{} is not a space", id.as_str()),
            )
            .with_module_code("core.model.unknown_space")
        })?;
        let Body::Space { name, outline, .. } = &o.body else {
            return Err(ModelError::new(
                ErrorCode::UnknownIdentity,
                format!("{} is not a space", id.as_str()),
            )
            .with_module_code("core.model.unknown_space"));
        };
        let text = |props: &Props, p: &str| {
            props
                .get(p)
                .and_then(|r| r.value.as_str())
                .map(str::to_string)
        };
        let space_type = text(&o.properties, "arc.space.type");
        let colour = text(&o.properties, "arc.space.colour").or_else(|| {
            space_type
                .as_deref()
                .and_then(|t| self.catalogue().space_type(t))
                .map(|t| t.colour.clone())
        });
        let area = match outline {
            Some(v) => geom2d::area(&geom::outline_shape(v)?),
            None => 0.0,
        };
        let (level, elevation) = match &o.parent {
            Parent::Object(l) => {
                let lv = self.objects.get(l);
                let (z, made) = match lv.map(|x| &x.body) {
                    Some(Body::Level {
                        elevation, floor, ..
                    }) => (*elevation, floor.is_some()),
                    _ => (0.0, false),
                };
                // A level made with its block (B0.18) stands above the site datum already.
                let base = match lv.map(|x| &x.parent) {
                    _ if made => 0.0,
                    Some(Parent::Object(b)) => match self.objects.get(b).map(|x| &x.body) {
                        Some(Body::Block { base_level, .. }) => *base_level,
                        _ => 0.0,
                    },
                    _ => 0.0,
                };
                (Some(l.clone()), base + z)
            }
            Parent::Site => (None, 0.0),
        };
        Ok(SpaceInfo {
            name: name.clone(),
            space_type,
            colour,
            area,
            elevation,
            level,
            outline: outline.clone(),
        })
    }
}
