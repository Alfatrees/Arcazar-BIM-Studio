//! Derived values, the dependency graph and regeneration (D2, D9).
//!
//! The graph is fixed by the kinds of value:
//! - a block's `footprint_area` depends on its footprint; `built_up_area` on footprint and
//!   floors; `height` on floors and floor height;
//! - a sketch's `area` (and a bubble's `radius`) on its shape;
//! - a zone's `area_total` on the built-up areas of the blocks under it;
//! - the site's `plot_area` and `plot_perimeter` on the plot; `built_up_area` and
//!   `far_achieved` on the counted objects' built-up areas and the plot; `greatest_height`
//!   on their heights; `ground_coverage` on their footprints and the plot.
//!
//! A change marks the values whose inputs it touched; only those are recomputed, and each
//! recomputation is counted. Which values exist, and what they are, depends only on the
//! present model, never on the order of the edits: so a full rebuild and an edit give the
//! same values bit for bit (R1, R2).
//!
//! Ground coverage is kept per cluster of footprints whose boxes overlap (D-030 item 9).
//! Clusters never overlap one another, so the coverage is the sum of the clusters' areas
//! inside the plot, taken in identity order. An edit redoes only the clusters it touches.

use std::collections::{BTreeMap, BTreeSet};

use geom2d::{Bounds, Shape};

use crate::change::Change;
use crate::error::{ErrorCode, ModelError};
use crate::geom;
use crate::id::ObjectId;
use crate::object::{Body, BoxShape, Footprint, Model, Object, Parent, SketchShape, VertexArr};

/// The site's name as a target of values and counters.
pub const SITE: &str = "site";

/// Counters of recomputed values, by (object identity or `site`, value name).
pub type Counters = BTreeMap<(String, String), u64>;

/// Derived values with the caches that make regeneration minimal.
#[derive(Debug, Clone, Default)]
pub struct Derived {
    /// Values by target (identity or `site`) and name.
    pub values: BTreeMap<String, BTreeMap<&'static str, f64>>,
    shapes: BTreeMap<ObjectId, (Shape, Bounds)>,
    plot: Option<Shape>,
    clusters: BTreeMap<Vec<ObjectId>, f64>,
    /// Recomputations since the counters were last taken.
    pub counters: Counters,
}

fn geom_err(e: &geom2d::GeomError) -> ModelError {
    ModelError::new(
        ErrorCode::InvalidGeometry,
        format!("the geometry cannot be computed: {}", e.message),
    )
}

/// Floors and floor height of an object counted in site totals: every block, and sketch
/// boxes and free shapes with floors set. Bubbles never count.
fn counted(o: &Object) -> Option<(u32, Option<f64>)> {
    match &o.body {
        Body::Block {
            floors,
            floor_height,
            ..
        } => Some((*floors, Some(*floor_height))),
        Body::Sketch {
            shape:
                SketchShape::Box {
                    floors: Some(f),
                    floor_height,
                    ..
                }
                | SketchShape::Free {
                    floors: Some(f),
                    floor_height,
                    ..
                },
            ..
        } => Some((*f, *floor_height)),
        _ => None,
    }
}

fn floors_of(o: &Object) -> (Option<u32>, Option<f64>) {
    match &o.body {
        Body::Block {
            floors,
            floor_height,
            ..
        } => (Some(*floors), Some(*floor_height)),
        Body::Sketch {
            shape:
                SketchShape::Box {
                    floors,
                    floor_height,
                    ..
                }
                | SketchShape::Free {
                    floors,
                    floor_height,
                    ..
                },
            ..
        } => (*floors, *floor_height),
        _ => (None, None),
    }
}

/// The part of a record that decides its outline.
#[derive(PartialEq)]
enum Geometry<'a> {
    Footprint(&'a Footprint),
    Box(&'a BoxShape),
    Outline(&'a [VertexArr]),
    Bubble(f64),
}

fn geometry_of(o: &Object) -> Option<Geometry<'_>> {
    match &o.body {
        Body::Block { footprint, .. } => Some(Geometry::Footprint(footprint)),
        Body::Sketch {
            shape: SketchShape::Box { shape, .. },
            ..
        } => Some(Geometry::Box(shape)),
        Body::Sketch {
            shape: SketchShape::Free { outline, .. },
            ..
        } => Some(Geometry::Outline(outline)),
        Body::Sketch {
            shape: SketchShape::Bubble { area, .. },
            ..
        } => Some(Geometry::Bubble(*area)),
        _ => None,
    }
}

fn overlap(a: &Bounds, b: &Bounds) -> bool {
    a.min.x <= b.max.x && b.min.x <= a.max.x && a.min.y <= b.max.y && b.min.y <= a.max.y
}

fn find(parent: &mut [usize], mut i: usize) -> usize {
    while parent[i] != i {
        parent[i] = parent[parent[i]];
        i = parent[i];
    }
    i
}

impl Derived {
    fn count(&mut self, target: &str, name: &'static str) {
        *self
            .counters
            .entry((target.to_string(), name.to_string()))
            .or_insert(0) += 1;
    }

    fn set(&mut self, target: &str, name: &'static str, v: f64) {
        self.values
            .entry(target.to_string())
            .or_default()
            .insert(name, v);
        self.count(target, name);
    }

    fn get(&self, target: &str, name: &str) -> Option<f64> {
        self.values.get(target).and_then(|m| m.get(name)).copied()
    }

    /// A value that must already be computed, such as a block's footprint area, which is
    /// set whenever the block's geometry is. Missing means a fault in this module.
    fn need(&self, target: &str, name: &str) -> Result<f64, ModelError> {
        self.get(target, name).ok_or_else(|| {
            ModelError::new(
                ErrorCode::InvalidGeometry,
                format!("the {name} of {target} was not computed before it was needed"),
            )
        })
    }

    /// The values of an empty model: nothing built, so built-up area and greatest height
    /// are zero. Equal to `rebuild` of an empty model, which cannot fail.
    #[must_use]
    pub fn empty() -> Self {
        let mut d = Self::default();
        d.set(SITE, "built_up_area", 0.0);
        d.set(SITE, "greatest_height", 0.0);
        d.counters.clear();
        d
    }

    fn drop_clusters_with(&mut self, id: &ObjectId) {
        self.clusters.retain(|k, _| !k.contains(id));
    }

    /// Rebuilds every value from the model, as when a model is opened.
    ///
    /// # Errors
    ///
    /// `InvalidGeometry` when a shape cannot be computed.
    pub fn rebuild(m: &Model) -> Result<Self, ModelError> {
        let mut d = Self::default();
        let all = Change {
            site: Some((Default::default(), m.site.clone())),
            objects: m
                .objects
                .iter()
                .map(|(id, o)| crate::change::ObjectChange {
                    id: id.clone(),
                    before: None,
                    after: Some(o.clone()),
                })
                .collect(),
            ..Change::default()
        };
        d.regenerate(m, &all, true)?;
        Ok(d)
    }

    /// Recomputes what `change` touched, `m` being the model after it (forward) or before
    /// it (backward). `forward` says which side of the change set is now in effect.
    ///
    /// # Errors
    ///
    /// `InvalidGeometry` when a shape cannot be computed. The values are then incomplete:
    /// the caller undoes the change and regenerates again.
    pub fn regenerate(
        &mut self,
        m: &Model,
        change: &Change,
        forward: bool,
    ) -> Result<(), ModelError> {
        let mut site_built = !self.values.contains_key(SITE);
        let mut site_height = site_built;
        let mut coverage = false;
        let mut zones: BTreeSet<ObjectId> = BTreeSet::new();

        if let Some((b, a)) = &change.site {
            let (old, new) = if forward { (b, a) } else { (a, b) };
            if old.plot.as_ref().map(|p| &p.outline) != new.plot.as_ref().map(|p| &p.outline)
                || !self.values.contains_key(SITE)
            {
                self.clusters.clear();
                if let Some(site) = self.values.get_mut(SITE) {
                    for k in [
                        "plot_area",
                        "plot_perimeter",
                        "ground_coverage",
                        "far_achieved",
                    ] {
                        site.remove(k);
                    }
                }
                self.plot = match &new.plot {
                    Some(p) => Some(geom::outline_shape(&p.outline)?),
                    None => None,
                };
                if let Some(p) = self.plot.clone() {
                    self.set(SITE, "plot_area", geom2d::area(&p));
                    self.set(SITE, "plot_perimeter", geom2d::perimeter(&p));
                }
                site_built = true;
                site_height = true;
                coverage = true;
            }
        }

        for c in &change.objects {
            let (before, after) = if forward {
                (&c.before, &c.after)
            } else {
                (&c.after, &c.before)
            };
            let key = c.id.as_str();
            let new_or_gone = match (before, after) {
                (Some(b), Some(a)) => {
                    b.body.kind() != a.body.kind() || b.body.shape_kind() != a.body.shape_kind()
                }
                _ => true,
            };
            let was_counted = before.as_ref().and_then(counted).is_some();
            let now_counted = after.as_ref().and_then(counted).is_some();
            let geometry = new_or_gone
                || before.as_ref().and_then(geometry_of) != after.as_ref().and_then(geometry_of);
            let floors =
                new_or_gone || before.as_ref().map(floors_of) != after.as_ref().map(floors_of);
            let moved = before.as_ref().map(|o| &o.parent) != after.as_ref().map(|o| &o.parent);
            for o in [before, after].into_iter().flatten() {
                if let (Body::Block { .. }, Parent::Object(z)) = (&o.body, &o.parent)
                    && (moved || floors || geometry)
                {
                    zones.insert(z.clone());
                }
            }
            if was_counted || now_counted {
                site_built |= geometry || floors || was_counted != now_counted;
                site_height |= floors || was_counted != now_counted;
                coverage |= geometry || was_counted != now_counted;
            }
            if geometry {
                self.drop_clusters_with(&c.id);
            }
            if new_or_gone {
                self.values.remove(key);
                self.shapes.remove(&c.id);
            }
            let Some(o) = after else { continue };
            match &o.body {
                Body::Zone { .. } => {
                    if new_or_gone {
                        zones.insert(c.id.clone());
                    }
                }
                Body::Block {
                    floors: f,
                    floor_height: h,
                    ..
                } => {
                    if geometry {
                        self.reshape(&c.id, o)?;
                        let a = geom2d::area(&self.shapes[&c.id].0);
                        self.set(key, "footprint_area", a);
                    }
                    if geometry || floors {
                        let a = self.need(key, "footprint_area")?;
                        self.set(key, "built_up_area", a * f64::from(*f));
                    }
                    if floors {
                        self.set(key, "height", f64::from(*f) * h);
                    }
                }
                Body::Sketch { shape, .. } => {
                    if geometry {
                        if let SketchShape::Bubble { area, .. } = shape {
                            self.set(key, "area", *area);
                            self.set(key, "radius", geom::bubble_radius(*area));
                        } else {
                            self.reshape(&c.id, o)?;
                            let a = geom2d::area(&self.shapes[&c.id].0);
                            self.set(key, "area", a);
                        }
                    }
                }
                Body::Level { .. } | Body::Space { .. } | Body::Grid { .. } => {}
            }
        }

        for z in zones {
            if !matches!(
                m.objects.get(&z),
                Some(Object {
                    body: Body::Zone { .. },
                    ..
                })
            ) {
                continue;
            }
            let parent = Parent::Object(z.clone());
            let total: f64 = m
                .objects
                .iter()
                .filter(|(_, o)| o.parent == parent && matches!(o.body, Body::Block { .. }))
                .map(|(id, _)| self.need(id.as_str(), "built_up_area"))
                .collect::<Result<Vec<f64>, ModelError>>()?
                .into_iter()
                .fold(0.0, |a, b| a + b);
            self.set(z.as_str(), "area_total", total);
        }
        if site_built {
            let built = self.built_up(m)?;
            self.set(SITE, "built_up_area", built);
            if let Some(pa) = self.get(SITE, "plot_area") {
                self.set(SITE, "far_achieved", built / pa);
            }
        }
        if site_height {
            let h = m
                .objects
                .values()
                .filter_map(counted)
                // A sketch with floors but no floor height has no height yet: left out.
                .filter_map(|(f, h)| h.map(|h| f64::from(f) * h))
                .fold(0.0, f64::max);
            self.set(SITE, "greatest_height", h);
        }
        if coverage && let Some(pa) = self.get(SITE, "plot_area") {
            let covered = self.covered(m)?;
            self.set(SITE, "ground_coverage", covered / pa);
        }
        Ok(())
    }

    fn reshape(&mut self, id: &ObjectId, o: &Object) -> Result<(), ModelError> {
        if let Some(shape) = geom::object_shape(&o.body) {
            let shape = shape?;
            let b = geom2d::bounds(&shape).ok_or_else(|| {
                ModelError::new(ErrorCode::InvalidGeometry, "an outline has no extent")
            })?;
            self.shapes.insert(id.clone(), (shape, b));
        }
        Ok(())
    }

    /// Built-up area: the sum, in identity order, of footprint area times floors over the
    /// counted objects.
    fn built_up(&self, m: &Model) -> Result<f64, ModelError> {
        m.objects
            .iter()
            .filter_map(|(id, o)| {
                let (f, _) = counted(o)?;
                let name = if matches!(o.body, Body::Block { .. }) {
                    "footprint_area"
                } else {
                    "area"
                };
                Some(self.need(id.as_str(), name).map(|a| a * f64::from(f)))
            })
            .collect::<Result<Vec<f64>, ModelError>>()
            .map(|v| v.into_iter().fold(0.0, |a, b| a + b))
    }

    /// The area of the union of the counted footprints, clipped to the plot.
    fn covered(&mut self, m: &Model) -> Result<f64, ModelError> {
        let Some(plot) = self.plot.clone() else {
            return Ok(0.0);
        };
        let mut items: Vec<(&ObjectId, Bounds)> = m
            .objects
            .iter()
            .filter(|(_, o)| counted(o).is_some())
            .filter_map(|(id, _)| self.shapes.get(id).map(|(_, b)| (id, *b)))
            .collect();
        items.sort_by(|a, b| a.1.min.x.total_cmp(&b.1.min.x).then_with(|| a.0.cmp(b.0)));
        let mut parent: Vec<usize> = (0..items.len()).collect();
        let mut active: Vec<usize> = Vec::new();
        for i in 0..items.len() {
            active.retain(|&j| items[j].1.max.x >= items[i].1.min.x);
            for &j in &active {
                if overlap(&items[i].1, &items[j].1) {
                    let (a, b) = (find(&mut parent, i), find(&mut parent, j));
                    parent[a.max(b)] = a.min(b);
                }
            }
            active.push(i);
        }
        let mut groups: BTreeMap<usize, Vec<ObjectId>> = BTreeMap::new();
        for (i, item) in items.iter().enumerate() {
            let r = find(&mut parent, i);
            groups.entry(r).or_default().push(item.0.clone());
        }
        let mut clusters: Vec<Vec<ObjectId>> = groups
            .into_values()
            .map(|mut g| {
                g.sort();
                g
            })
            .collect();
        clusters.sort();
        let mut total = 0.0;
        for key in clusters {
            let area = match self.clusters.get(&key) {
                Some(a) => *a,
                None => {
                    let mut u = self.shapes[&key[0]].0.clone();
                    for id in &key[1..] {
                        u = geom2d::union(&u, &self.shapes[id].0).map_err(|e| geom_err(&e))?;
                    }
                    let inside = geom2d::intersection(&u, &plot).map_err(|e| geom_err(&e))?;
                    let a = geom2d::area(&inside);
                    self.clusters.insert(key, a);
                    a
                }
            };
            total += area;
        }
        Ok(total)
    }
}
