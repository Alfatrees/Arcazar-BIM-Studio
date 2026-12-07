//! Spatial index for snapping and selection (B0.2, deliverable D2).
//!
//! Items are shapes known by an identity the caller gives. The index answers two questions:
//! which vertex, edge midpoint and edge point lie nearest a point, and which items lie wholly
//! inside a box. rstar is used only inside this crate.
//!
//! Answers are exact: the tree only narrows the search to the edges whose bounds meet the
//! query, and every candidate is then measured with `geom2d`'s own functions, in order of
//! item identity and edge number. So the answer is the one a search over every edge gives,
//! ties included.

use std::collections::BTreeMap;

use geom2d::math::dist;
use geom2d::{Edge, Point2, Shape};
use rstar::{AABB, RTree, RTreeObject};

/// A vertex or midpoint found near a point.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Hit {
    /// Identity of the item it belongs to.
    pub item: u64,
    /// Its position, in metres.
    pub point: Point2,
    /// Its distance from the query point, in metres.
    pub distance: f64,
}

/// The nearest point on an edge.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct EdgeHit {
    /// Identity of the item it belongs to.
    pub item: u64,
    /// Number of the edge within the item, counting every edge of every outline in order.
    pub edge: usize,
    /// The nearest point on that edge, in metres.
    pub point: Point2,
    /// Its distance from the query point, in metres.
    pub distance: f64,
}

/// The answer to [`SpatialIndex::nearest`]. Each part is `None` when nothing lies within the
/// radius.
#[derive(Debug, Clone, Copy, PartialEq, Default)]
pub struct Nearest {
    /// The nearest vertex.
    pub vertex: Option<Hit>,
    /// The nearest edge midpoint.
    pub midpoint: Option<Hit>,
    /// The nearest point on any edge.
    pub edge: Option<EdgeHit>,
}

/// One edge of one item, as the tree holds it.
#[derive(Debug, Clone, Copy)]
struct EdgeEntry {
    item: u64,
    number: usize,
    edge: Edge,
    envelope: AABB<[f64; 2]>,
}

impl PartialEq for EdgeEntry {
    fn eq(&self, other: &Self) -> bool {
        self.item == other.item && self.number == other.number
    }
}

impl RTreeObject for EdgeEntry {
    type Envelope = AABB<[f64; 2]>;
    fn envelope(&self) -> Self::Envelope {
        self.envelope
    }
}

/// The bounds of one item, as the tree holds them.
#[derive(Debug, Clone, Copy)]
struct ItemEntry {
    item: u64,
    envelope: AABB<[f64; 2]>,
}

impl PartialEq for ItemEntry {
    fn eq(&self, other: &Self) -> bool {
        self.item == other.item
    }
}

impl RTreeObject for ItemEntry {
    type Envelope = AABB<[f64; 2]>;
    fn envelope(&self) -> Self::Envelope {
        self.envelope
    }
}

fn aabb(min: Point2, max: Point2) -> AABB<[f64; 2]> {
    AABB::from_corners([min.x, min.y], [max.x, max.y])
}

/// An index of shapes by identity.
#[derive(Debug, Default)]
pub struct SpatialIndex {
    edges: RTree<EdgeEntry>,
    items: RTree<ItemEntry>,
    /// Each item's edge entries and bounds entry, so it can be removed.
    held: BTreeMap<u64, (Vec<EdgeEntry>, Option<ItemEntry>)>,
}

impl SpatialIndex {
    /// An empty index.
    #[must_use]
    pub fn new() -> Self {
        Self::default()
    }

    /// Adds the shape under `item`, replacing any shape already held under it. An empty
    /// shape is held but has nothing to find.
    pub fn insert(&mut self, item: u64, shape: &Shape) {
        self.remove(item);
        let entries: Vec<EdgeEntry> = shape
            .edges()
            .enumerate()
            .map(|(number, edge)| {
                let b = edge.bounds();
                EdgeEntry {
                    item,
                    number,
                    edge,
                    envelope: aabb(b.min, b.max),
                }
            })
            .collect();
        for e in &entries {
            self.edges.insert(*e);
        }
        let bounds = geom2d::bounds(shape).map(|b| ItemEntry {
            item,
            envelope: aabb(b.min, b.max),
        });
        if let Some(b) = bounds {
            self.items.insert(b);
        }
        self.held.insert(item, (entries, bounds));
    }

    /// Removes the item. Returns true when it was held.
    pub fn remove(&mut self, item: u64) -> bool {
        let Some((entries, bounds)) = self.held.remove(&item) else {
            return false;
        };
        for e in &entries {
            self.edges.remove(e);
        }
        if let Some(b) = bounds {
            self.items.remove(&b);
        }
        true
    }

    /// The nearest vertex, edge midpoint and edge point within `radius` metres of `p`,
    /// boundary included. Ties go to the lower item identity, then the lower edge number.
    /// A point that is not finite, or a radius that is negative or not a number, finds
    /// nothing.
    #[must_use]
    pub fn nearest(&self, p: Point2, radius: f64) -> Nearest {
        let mut best = Nearest::default();
        if !(p.x.is_finite() && p.y.is_finite()) || radius.is_nan() || radius < 0.0 {
            return best;
        }
        let query = AABB::from_corners([p.x - radius, p.y - radius], [p.x + radius, p.y + radius]);
        let mut found: Vec<&EdgeEntry> =
            self.edges.locate_in_envelope_intersecting(query).collect();
        found.sort_unstable_by_key(|e| (e.item, e.number));
        let better = |d: f64, cur: Option<f64>| d <= radius && cur.is_none_or(|c| d < c);
        for e in found {
            let d = dist(p, e.edge.start);
            if better(d, best.vertex.map(|h| h.distance)) {
                best.vertex = Some(Hit {
                    item: e.item,
                    point: e.edge.start,
                    distance: d,
                });
            }
            let m = e.edge.midpoint();
            let d = dist(p, m);
            if better(d, best.midpoint.map(|h| h.distance)) {
                best.midpoint = Some(Hit {
                    item: e.item,
                    point: m,
                    distance: d,
                });
            }
            let c = e.edge.closest_point(p);
            let d = dist(p, c);
            if better(d, best.edge.map(|h| h.distance)) {
                best.edge = Some(EdgeHit {
                    item: e.item,
                    edge: e.number,
                    point: c,
                    distance: d,
                });
            }
        }
        best
    }

    /// The items whose shapes lie wholly inside the box from `min` to `max`, boundary
    /// included, in increasing order of identity. A box with a corner that is not a number
    /// holds nothing.
    #[must_use]
    pub fn within(&self, min: Point2, max: Point2) -> Vec<u64> {
        if [min.x, min.y, max.x, max.y].iter().any(|v| v.is_nan()) || min.x > max.x || min.y > max.y
        {
            return Vec::new();
        }
        let mut out: Vec<u64> = self
            .items
            .locate_in_envelope(aabb(min, max))
            .map(|e| e.item)
            .collect();
        out.sort_unstable();
        out
    }
}
