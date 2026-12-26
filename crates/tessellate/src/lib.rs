//! Display data for the plan and 3D windows (B0.5, deliverable D12).
//!
//! Everything the screen draws of the model is built here, from the model's own shapes
//! (`model::object_shape`), so the drawing cannot disagree with the figures:
//!
//! - the plot outline, flat at height 0;
//! - each sketch box and free shape: extruded to floors × floor height when it has floors,
//!   with a line round it at every floor, else flat; arcs flattened through `geom2d`;
//! - each bubble: a flat circle of its area (never counted in the site's totals);
//! - each block: its footprint extruded from its base level.
//!
//! The output is compact, for 5,000 boxes and more: one flat array of positions (x, y, z
//! as 32-bit floats, metres, x east, y north, z up), one array of triangle indices
//! (32-bit), one flat array of line segments (two points each), and a short index of
//! objects with the ranges they use. Zones, levels and spaces have no geometry of their
//! own and are not drawn.

use geom2d::{Outline, Point2, Region, Shape, Vertex};
use model::{Body, ErrorCode, Model, ModelError, SketchShape};

/// The sagitta used to flatten arcs for display, metres.
pub const SAGITTA: f64 = geom2d::tolerance::DISPLAY_SAGITTA;

/// A range of a flat array: its first element and how many there are, in the unit named
/// by the field that holds it.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub struct Range {
    /// First element.
    pub start: u32,
    /// Number of elements.
    pub count: u32,
}

/// One drawn object and where its data lies.
#[derive(Debug, Clone, PartialEq)]
pub struct DisplayObject {
    /// The object's identity, or `site` for the plot.
    pub id: String,
    /// `plot`, `box`, `bubble`, `free` (sketch objects) or `block`.
    pub kind: &'static str,
    /// Its vertices, counted in vertices (three floats each) of [`Display::positions`].
    pub vertices: Range,
    /// Its triangles, counted in indices (three per triangle) of [`Display::indices`].
    pub triangles: Range,
    /// Its line segments, counted in segments (six floats each) of [`Display::lines`].
    pub segments: Range,
    /// Height of its underside, metres.
    pub base: f64,
    /// Height from its underside to its top, metres; 0 when flat.
    pub height: f64,
    /// Number of floors; 0 when flat.
    pub floors: u32,
}

/// The display data of a whole model.
#[derive(Debug, Clone, PartialEq, Default)]
pub struct Display {
    /// x, y, z of every vertex, metres.
    pub positions: Vec<f32>,
    /// Three indices into the vertices for each triangle, counter-clockwise seen from
    /// outside.
    pub indices: Vec<u32>,
    /// x0, y0, z0, x1, y1, z1 of every line segment, metres.
    pub lines: Vec<f32>,
    /// The objects, the plot first, then in identity order.
    pub objects: Vec<DisplayObject>,
}

/// The display data of the model.
///
/// # Errors
///
/// `InvalidGeometry` if a shape of the model cannot be built or triangulated, which the
/// model's own checks prevent.
pub fn display(model: &Model) -> Result<Display, ModelError> {
    let mut d = Display::default();
    if let Some(plot) = &model.site.plot {
        let shape = model::outline_shape(&plot.outline)?;
        d.add("site".to_string(), "plot", &shape, Rise::FLAT)?;
    }
    for (id, o) in &model.objects {
        let (kind, rise) = match &o.body {
            Body::Sketch { shape, .. } => match shape {
                SketchShape::Box {
                    floors,
                    floor_height,
                    ..
                } => ("box", Rise::of(0.0, *floors, *floor_height)),
                SketchShape::Free {
                    floors,
                    floor_height,
                    ..
                } => ("free", Rise::of(0.0, *floors, *floor_height)),
                SketchShape::Bubble { centre, area } => {
                    d.add(
                        id.as_str().to_string(),
                        "bubble",
                        &circle(*centre, *area)?,
                        Rise::FLAT,
                    )?;
                    continue;
                }
            },
            Body::Block {
                floors,
                floor_height,
                base_level,
                ..
            } => (
                "block",
                Rise::of(*base_level, Some(*floors), Some(*floor_height)),
            ),
            _ => continue,
        };
        if let Some(shape) = model::object_shape(&o.body) {
            d.add(id.as_str().to_string(), kind, &shape?, rise)?;
        }
    }
    Ok(d)
}

/// Where a shape stands: its base and, when it rises, its floors and floor height.
#[derive(Debug, Clone, Copy)]
struct Rise {
    base: f64,
    floors: u32,
    floor_height: f64,
}

impl Rise {
    const FLAT: Self = Self {
        base: 0.0,
        floors: 0,
        floor_height: 0.0,
    };

    /// Extruded when both floors and floor height are set, else flat at `base`.
    fn of(base: f64, floors: Option<u32>, floor_height: Option<f64>) -> Self {
        match (floors, floor_height) {
            (Some(floors), Some(floor_height)) => Self {
                base,
                floors,
                floor_height,
            },
            _ => Self { base, ..Self::FLAT },
        }
    }

    fn height(self) -> f64 {
        f64::from(self.floors) * self.floor_height
    }
}

/// A flat circle of `area` m² about `centre`: two half-circle arcs, flattened later.
///
/// # Errors
///
/// `InvalidGeometry` for an area or a centre that makes no circle.
pub fn circle(centre: [f64; 2], area: f64) -> Result<Shape, ModelError> {
    let r = model::bubble_radius(area);
    let [x, y] = centre;
    Shape::from_region(Region::new(
        Outline::new(vec![Vertex::new(x + r, y, 1.0), Vertex::new(x - r, y, 1.0)]),
        vec![],
    ))
    .map_err(geometry)
}

fn geometry(e: geom2d::GeomError) -> ModelError {
    ModelError::new(
        ErrorCode::InvalidGeometry,
        format!("display: {}", e.message),
    )
}

fn count(n: usize) -> Result<u32, ModelError> {
    u32::try_from(n).map_err(|_| {
        ModelError::new(
            ErrorCode::InvalidGeometry,
            "display: the model has too much geometry for 32-bit indices",
        )
    })
}

impl Display {
    fn vertex(&mut self, x: f64, y: f64, z: f64) {
        self.positions.extend([x as f32, y as f32, z as f32]);
    }

    fn segment(&mut self, a: Point2, b: Point2, za: f64, zb: f64) {
        self.lines.extend([
            a.x as f32, a.y as f32, za as f32, b.x as f32, b.y as f32, zb as f32,
        ]);
    }

    /// Adds one object: its shape flat at its base, or extruded with a line round it at
    /// every floor and an upright line at each of its corners (arcs' chord points get none).
    fn add(
        &mut self,
        id: String,
        kind: &'static str,
        shape: &Shape,
        rise: Rise,
    ) -> Result<(), ModelError> {
        let mesh = geom2d::triangulate(shape, SAGITTA).map_err(geometry)?;
        let flat = geom2d::flatten(shape, SAGITTA).map_err(geometry)?;
        let first_vertex = count(self.positions.len() / 3)?;
        let first_index = count(self.indices.len())?;
        let first_segment = count(self.lines.len() / 6)?;
        let (base, top) = (rise.base, rise.base + rise.height());
        let n = count(mesh.positions.len())?;

        // Top (or the only) face, counter-clockwise seen from above.
        for p in &mesh.positions {
            self.vertex(p.x, p.y, top);
        }
        self.indices
            .extend(mesh.triangles.iter().flatten().map(|i| first_vertex + i));
        if rise.floors > 0 {
            // Bottom face, turned to face down.
            for p in &mesh.positions {
                self.vertex(p.x, p.y, base);
            }
            for t in &mesh.triangles {
                self.indices
                    .extend([t[0], t[2], t[1]].map(|i| first_vertex + n + i));
            }
            // Walls: a quad per edge, its own four corners, facing out (outer outlines run
            // counter-clockwise and holes clockwise, so outside is to the right).
            for e in flat.edges() {
                let w = count(self.positions.len() / 3)?;
                self.vertex(e.start.x, e.start.y, base);
                self.vertex(e.end.x, e.end.y, base);
                self.vertex(e.end.x, e.end.y, top);
                self.vertex(e.start.x, e.start.y, top);
                self.indices.extend([w, w + 1, w + 2, w, w + 2, w + 3]);
            }
        }
        for k in 0..=rise.floors {
            let z = base + f64::from(k) * rise.floor_height;
            for e in flat.edges() {
                self.segment(e.start, e.end, z, z);
            }
        }
        if rise.floors > 0 {
            for e in shape.edges() {
                self.segment(e.start, e.start, base, top);
            }
        }
        let vertices = count(self.positions.len() / 3)? - first_vertex;
        let triangles = count(self.indices.len())? - first_index;
        let segments = count(self.lines.len() / 6)? - first_segment;
        self.objects.push(DisplayObject {
            id,
            kind,
            vertices: Range {
                start: first_vertex,
                count: vertices,
            },
            triangles: Range {
                start: first_index,
                count: triangles,
            },
            segments: Range {
                start: first_segment,
                count: segments,
            },
            base,
            height: rise.height(),
            floors: rise.floors,
        });
        Ok(())
    }
}
