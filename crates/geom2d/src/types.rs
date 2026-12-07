//! The value types of the geometry layer. Units are metres. Counter-clockwise is positive.

use crate::arc::Edge;
use crate::error::{ErrorCode, GeomError};

/// A point, in metres.
#[derive(Debug, Clone, Copy, PartialEq, Default)]
pub struct Point2 {
    /// East, in metres.
    pub x: f64,
    /// North, in metres.
    pub y: f64,
}

impl Point2 {
    /// The point `(x, y)`, in metres.
    #[must_use]
    pub const fn new(x: f64, y: f64) -> Self {
        Self { x, y }
    }
}

/// A vertex of an outline: a point and the shape of the edge that leaves it.
///
/// `bulge` 0 means the edge to the next vertex is straight. Otherwise the edge is a circular
/// arc and `bulge` is the tangent of a quarter of the arc's included angle: positive when the
/// arc turns counter-clockwise, 1 for a half circle.
#[derive(Debug, Clone, Copy, PartialEq, Default)]
pub struct Vertex {
    /// East, in metres.
    pub x: f64,
    /// North, in metres.
    pub y: f64,
    /// Bulge of the edge to the next vertex. No unit.
    pub bulge: f64,
}

impl Vertex {
    /// A vertex at `(x, y)` whose edge to the next vertex has this bulge.
    #[must_use]
    pub const fn new(x: f64, y: f64, bulge: f64) -> Self {
        Self { x, y, bulge }
    }

    /// A vertex at `(x, y)` whose edge to the next vertex is straight.
    #[must_use]
    pub const fn line(x: f64, y: f64) -> Self {
        Self { x, y, bulge: 0.0 }
    }

    /// The vertex's position.
    #[must_use]
    pub const fn point(&self) -> Point2 {
        Point2::new(self.x, self.y)
    }
}

/// A closed loop of vertices. The last vertex joins the first: the first is not repeated.
///
/// An outline holds any vertices. [`crate::validate`] says whether they make a valid loop.
#[derive(Debug, Clone, PartialEq, Default)]
pub struct Outline {
    vertices: Vec<Vertex>,
}

impl Outline {
    /// An outline through these vertices, in order. Not checked: see [`crate::validate`].
    #[must_use]
    pub fn new(vertices: Vec<Vertex>) -> Self {
        Self { vertices }
    }

    /// The vertices, in order.
    #[must_use]
    pub fn vertices(&self) -> &[Vertex] {
        &self.vertices
    }

    /// Number of vertices, which is also the number of edges.
    #[must_use]
    pub fn len(&self) -> usize {
        self.vertices.len()
    }

    /// True when the outline has no vertex.
    #[must_use]
    pub fn is_empty(&self) -> bool {
        self.vertices.is_empty()
    }

    /// The edges, in order: edge `i` runs from vertex `i` to vertex `i + 1`, and the last
    /// edge back to vertex 0.
    pub fn edges(&self) -> impl Iterator<Item = Edge> + '_ {
        let n = self.vertices.len();
        (0..n).map(move |i| {
            let a = self.vertices[i];
            let b = self.vertices[(i + 1) % n];
            Edge::new(a.point(), b.point(), a.bulge)
        })
    }

    /// Signed area in square metres: positive when counter-clockwise. Arcs count exactly.
    #[must_use]
    pub fn signed_area(&self) -> f64 {
        self.edges().map(|e| e.area_term()).sum()
    }
}

/// One outer outline, counter-clockwise, and zero or more holes, clockwise.
///
/// Each hole lies inside the outer outline and touches neither it nor another hole. A region
/// holds any outlines. [`crate::validate`] says whether they make a valid region, and
/// [`crate::normalise`] sets the orientations.
#[derive(Debug, Clone, PartialEq, Default)]
pub struct Region {
    outer: Outline,
    holes: Vec<Outline>,
}

impl Region {
    /// A region from its outer outline and its holes. Not checked: see [`crate::validate`].
    #[must_use]
    pub fn new(outer: Outline, holes: Vec<Outline>) -> Self {
        Self { outer, holes }
    }

    /// The outer outline.
    #[must_use]
    pub fn outer(&self) -> &Outline {
        &self.outer
    }

    /// The holes.
    #[must_use]
    pub fn holes(&self) -> &[Outline] {
        &self.holes
    }

    /// The outer outline, then each hole.
    pub fn outlines(&self) -> impl Iterator<Item = &Outline> + '_ {
        std::iter::once(&self.outer).chain(self.holes.iter())
    }

    /// Every edge of the outer outline and of the holes.
    pub fn edges(&self) -> impl Iterator<Item = Edge> + '_ {
        self.outlines().flat_map(Outline::edges)
    }
}

/// Zero or more regions that do not overlap. The result of every operation that can split
/// or empty a region.
///
/// A shape is always valid: it is built by [`Shape::new`], which checks every region, or by
/// an operation of this layer.
#[derive(Debug, Clone, PartialEq, Default)]
pub struct Shape {
    regions: Vec<Region>,
}

impl Shape {
    /// A shape from regions. Each region is checked with [`crate::validate`] and then
    /// normalised. The regions are put in a fixed order: by the lowest, then leftmost, point
    /// of their outer outline.
    ///
    /// # Errors
    ///
    /// The first error [`crate::validate`] finds in a region, or `SelfIntersecting` when two
    /// regions overlap.
    pub fn new(regions: Vec<Region>) -> Result<Self, GeomError> {
        let mut out = Vec::with_capacity(regions.len());
        for (i, region) in regions.iter().enumerate() {
            crate::validate(region)
                .map_err(|e| GeomError::new(e.code, format!("region {i}: {}", e.message)))?;
            out.push(crate::normalise(region));
        }
        for i in 0..out.len() {
            for j in i + 1..out.len() {
                if crate::contain::regions_overlap(&out[i], &out[j]) {
                    return Err(GeomError::new(
                        ErrorCode::SelfIntersecting,
                        format!("regions {i} and {j} overlap"),
                    ));
                }
            }
        }
        Ok(Self::from_normalised(out))
    }

    /// A shape of one region. See [`Shape::new`].
    ///
    /// # Errors
    ///
    /// As [`Shape::new`].
    pub fn from_region(region: Region) -> Result<Self, GeomError> {
        Self::new(vec![region])
    }

    /// The empty shape: no region.
    #[must_use]
    pub fn empty() -> Self {
        Self::default()
    }

    /// Regions already normalised, put in the fixed order. Not checked.
    pub(crate) fn from_normalised(mut regions: Vec<Region>) -> Self {
        regions.sort_by(|a, b| {
            crate::normalise::compare(
                crate::normalise::order_key(a.outer()),
                crate::normalise::order_key(b.outer()),
            )
        });
        Self { regions }
    }

    /// The regions, in their fixed order.
    #[must_use]
    pub fn regions(&self) -> &[Region] {
        &self.regions
    }

    /// True when the shape has no region.
    #[must_use]
    pub fn is_empty(&self) -> bool {
        self.regions.is_empty()
    }

    /// Every edge of every region.
    pub fn edges(&self) -> impl Iterator<Item = Edge> + '_ {
        self.regions.iter().flat_map(Region::edges)
    }

    /// True when any edge is an arc.
    #[must_use]
    pub fn has_arcs(&self) -> bool {
        self.edges().any(|e| e.is_arc())
    }
}

/// How an offset fills a corner that opens up.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum Join {
    /// The two moved edges are extended to meet. When the meeting point is more than
    /// [`crate::tolerance::MITRE_LIMIT`] times the distance from the corner, the corner is cut
    /// square: by a line at right angles to the corner's bisector, at the offset distance
    /// from the original corner.
    Mitre,
    /// A true circular arc about the original corner, with the offset distance as radius.
    Round,
}

/// Triangles covering a shape.
#[derive(Debug, Clone, PartialEq, Default)]
pub struct Mesh2 {
    /// Positions, in metres.
    pub positions: Vec<Point2>,
    /// Each triangle as three indices into `positions`, counter-clockwise.
    pub triangles: Vec<[u32; 3]>,
}

/// An axis-aligned box: the smallest and largest coordinates, in metres.
#[derive(Debug, Clone, Copy, PartialEq, Default)]
pub struct Bounds {
    /// Smallest x and smallest y.
    pub min: Point2,
    /// Largest x and largest y.
    pub max: Point2,
}

impl Bounds {
    /// The box holding both boxes.
    #[must_use]
    pub fn union(self, other: Self) -> Self {
        Self {
            min: Point2::new(self.min.x.min(other.min.x), self.min.y.min(other.min.y)),
            max: Point2::new(self.max.x.max(other.max.x), self.max.y.max(other.max.y)),
        }
    }

    /// True when this box lies wholly inside `other`, boundaries included.
    #[must_use]
    pub fn inside(&self, other: &Self) -> bool {
        self.min.x >= other.min.x
            && self.min.y >= other.min.y
            && self.max.x <= other.max.x
            && self.max.y <= other.max.y
    }
}

/// Where a point lies with respect to a shape.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum Containment {
    /// Inside, further than the length tolerance from the boundary.
    Inside,
    /// Within the length tolerance of the boundary.
    Boundary,
    /// Outside, further than the length tolerance from the boundary.
    Outside,
}

/// The result of [`crate::offset`].
#[derive(Debug, Clone, PartialEq, Default)]
pub struct Offset {
    /// The offset shape. It may have several regions, or none.
    pub shape: Shape,
    /// True when a mitre offset of a shape with arcs could not keep its arcs, and the shape
    /// was flattened at [`crate::tolerance::FALLBACK_SAGITTA`] and offset with straight edges.
    pub fallback: bool,
}
