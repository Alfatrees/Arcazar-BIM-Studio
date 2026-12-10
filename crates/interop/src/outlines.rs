//! Closed outlines of a DXF drawing, in our own types.

use geom2d::tolerance::LENGTH;
use geom2d::{LengthUnit, Outline, Point2, Region, Shape, Vertex, area, bounds, math, perimeter};

use crate::dxf_text::{self, RawPolyline};
use crate::error::{InteropError, InteropErrorCode};

/// One closed outline found in a drawing.
#[derive(Debug, Clone, PartialEq)]
pub struct DxfOutline {
    /// The layer it is drawn on.
    pub layer: String,
    /// The outline in metres, in the file's own vertex order, moved so that `centre` is at
    /// the origin. Arcs are kept as bulges.
    pub outline: Outline,
    /// Where the origin of `outline` lies in the drawing's own coordinates, in metres: the
    /// centre of the outline's bounding box, arcs included.
    pub centre: Point2,
    /// Area, m², computed by `geom2d`; arcs count exactly.
    pub area: f64,
    /// Perimeter, metres.
    pub perimeter: f64,
    /// True when an edge is an arc.
    pub has_arcs: bool,
}

impl DxfOutline {
    /// The outline turned by `rotation` radians, counter-clockwise, about its centre, which
    /// stays at the origin: the outline placed at the site pin.
    #[must_use]
    pub fn placed(&self, rotation: f64) -> Outline {
        let (c, s) = (math::cos(rotation), math::sin(rotation));
        Outline::new(
            self.outline
                .vertices()
                .iter()
                .map(|v| Vertex::new(v.x * c - v.y * s, v.x * s + v.y * c, v.bulge))
                .collect(),
        )
    }
}

/// A closed polyline that could not be used, and why.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct DxfSkipped {
    /// The layer it is drawn on.
    pub layer: String,
    /// Why it was left out.
    pub reason: String,
}

/// What a drawing holds.
#[derive(Debug, Clone, PartialEq)]
pub struct DxfOutlines {
    /// The unit the drawing's header states, if any.
    pub file_units: Option<LengthUnit>,
    /// The unit used: the one given by the caller, else the header's.
    pub units: LengthUnit,
    /// The closed outlines, in the file's order.
    pub outlines: Vec<DxfOutline>,
    /// Closed polylines that are not valid outlines.
    pub skipped: Vec<DxfSkipped>,
}

/// Reads the closed outlines of an ASCII DXF drawing.
///
/// `units` is the person's choice of the drawing's unit. When it is `None`, the header's
/// `$INSUNITS` is used. A polyline counts as closed when the file marks it closed, or when
/// its last vertex lies on its first; every other polyline, line and text is ignored.
///
/// # Errors
///
/// `UnreadableFile` when the bytes are not a DXF drawing; `UnitsNeeded` when `units` is
/// `None` and the header gives no unit (no `$INSUNITS`, or "unitless", or a unit not listed
/// in [`LengthUnit`]).
pub fn read_dxf_outlines(
    bytes: &[u8],
    units: Option<LengthUnit>,
) -> Result<DxfOutlines, InteropError> {
    let drawing = dxf_text::load(bytes).map_err(|e| {
        InteropError::new(
            InteropErrorCode::UnreadableFile,
            format!("the file could not be read as a DXF drawing: {e}"),
        )
    })?;
    let used = match (units, drawing.units) {
        (Some(u), _) | (None, Some(u)) => u,
        (None, None) => {
            let names: Vec<&str> = LengthUnit::ALL.iter().map(|u| u.name()).collect();
            return Err(InteropError::new(
                InteropErrorCode::UnitsNeeded,
                format!(
                    "the drawing does not say its unit of length ($INSUNITS is {}); say which it is: {}",
                    drawing.units_code,
                    names.join(", ")
                ),
            ));
        }
    };
    let mut outlines = Vec::new();
    let mut skipped = Vec::new();
    for p in &drawing.polylines {
        match outline(p, used.metres()) {
            Ok(Some(o)) => outlines.push(o),
            Ok(None) => {}
            Err(reason) => skipped.push(DxfSkipped {
                layer: p.layer.clone(),
                reason,
            }),
        }
    }
    Ok(DxfOutlines {
        file_units: drawing.units,
        units: used,
        outlines,
        skipped,
    })
}

/// The outline of one polyline, in metres; `None` for an open polyline; the reason when a
/// closed one is not a valid outline.
fn outline(p: &RawPolyline, scale: f64) -> Result<Option<DxfOutline>, String> {
    let mut v: Vec<Vertex> = p
        .vertices
        .iter()
        .map(|&(x, y, b)| Vertex::new(x * scale, y * scale, b))
        .collect();
    if v.iter()
        .any(|q| !q.x.is_finite() || !q.y.is_finite() || !q.bulge.is_finite())
    {
        return if p.closed {
            Err("a coordinate or bulge is not a finite number".to_string())
        } else {
            Ok(None)
        };
    }
    // A last vertex lying on the first repeats it: the polyline is closed.
    let ends_on_start = v.len() > 1 && {
        let (a, b) = (v[0], v[v.len() - 1]);
        math::dist(a.point(), b.point()) <= LENGTH
    };
    if ends_on_start {
        v.pop();
    } else if !p.closed {
        return Ok(None);
    }
    if v.is_empty() {
        return Err("it has no vertices".to_string());
    }
    // Measured from its first vertex, so that large survey coordinates keep their digits.
    let first = v[0].point();
    let relative = |dx: f64, dy: f64| -> Vec<Vertex> {
        v.iter()
            .map(|q| Vertex::new(q.x - dx, q.y - dy, q.bulge))
            .collect()
    };
    let shape = |vs: Vec<Vertex>| {
        Shape::from_region(Region::new(Outline::new(vs), vec![])).map_err(|e| e.message)
    };
    let s = shape(relative(first.x, first.y))?;
    let b = bounds(&s).ok_or_else(|| "it encloses nothing".to_string())?;
    let centre = Point2::new(
        first.x + (b.min.x + b.max.x) / 2.0,
        first.y + (b.min.y + b.max.y) / 2.0,
    );
    let centred = relative(centre.x, centre.y);
    let s = shape(centred.clone())?;
    Ok(Some(DxfOutline {
        layer: p.layer.clone(),
        has_arcs: s.has_arcs(),
        area: area(&s),
        perimeter: perimeter(&s),
        outline: Outline::new(centred),
        centre,
    }))
}
