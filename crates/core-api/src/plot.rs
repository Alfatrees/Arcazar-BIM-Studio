//! The arithmetic of finding the site and entering the plot (B0.5), as JSON calls like
//! [`crate::run_script`]: local coordinates, traverses, closing, and DXF outlines. None of
//! them changes a model; their answers feed `site.set_location` and `site.set_plot`.
//!
//! Angles the person types (bearings, interior angles) cross the boundary in degrees, in
//! fields named `_deg`; they are turned to radians here, once. Everything stored is in
//! radians.

use geom2d::local::{GeoPoint, LocalFrame};
use geom2d::survey::{self, Closing, Misclosure, Traverse};
use geom2d::{GeomError, Outline, Point2, Region, Shape, Vertex};
use model::{COORDINATE_LIMIT, ErrorCode, ModelError, PlotClosing, SourceUnits, VertexArr};

use crate::shapes::{
    BearingsRequest, CloseAnswer, CloseRequest, DxfAnswer, DxfOutlineAnswer, DxfRequest,
    DxfSkippedAnswer, MisclosureAnswer, NorthAngleAnswer, NorthAngleRequest, Place,
    SidesAnglesRequest, ToGeoAnswer, ToGeoRequest, ToLocalAnswer, ToLocalRequest, TranslateAnswer,
    TranslateRequest, TraverseAnswer,
};
use crate::{read, respond};

/// A geometry error as it crosses the boundary: bad numbers are the caller's arguments;
/// anything else is geometry that cannot be made.
fn geom(e: GeomError) -> ModelError {
    use geom2d::ErrorCode as G;
    let code = match e.code {
        G::NotFinite | G::Unsupported | G::TooFewVertices | G::ZeroLengthEdge => {
            ErrorCode::InvalidArgument
        }
        _ => ErrorCode::InvalidGeometry,
    };
    ModelError::new(code, e.message)
}

fn frame(pin: Place) -> Result<LocalFrame, ModelError> {
    LocalFrame::new(GeoPoint::new(pin.latitude, pin.longitude)).map_err(geom)
}

/// `to_local`: [`crate::shapes::ToLocalRequest`] → [`crate::shapes::ToLocalAnswer`].
#[must_use]
pub fn to_local(request: &str) -> String {
    respond(read::<ToLocalRequest>("to_local", request).and_then(|r| {
        let f = frame(r.pin)?;
        let points = r
            .places
            .iter()
            .map(|p| {
                let q = f
                    .to_local(GeoPoint::new(p.latitude, p.longitude))
                    .map_err(geom)?;
                Ok([q.x, q.y])
            })
            .collect::<Result<_, ModelError>>()?;
        Ok(ToLocalAnswer { points })
    }))
}

/// `to_geo`: [`crate::shapes::ToGeoRequest`] → [`crate::shapes::ToGeoAnswer`].
#[must_use]
pub fn to_geo(request: &str) -> String {
    respond(read::<ToGeoRequest>("to_geo", request).and_then(|r| {
        let f = frame(r.pin)?;
        let places = r
            .points
            .iter()
            .map(|&[x, y]| {
                let g = f.to_geo(Point2::new(x, y)).map_err(geom)?;
                Ok(Place {
                    latitude: g.latitude,
                    longitude: g.longitude,
                })
            })
            .collect::<Result<_, ModelError>>()?;
        Ok(ToGeoAnswer { places })
    }))
}

fn misclosure(m: Misclosure) -> MisclosureAnswer {
    MisclosureAnswer {
        dx: m.dx,
        dy: m.dy,
        length: m.length,
    }
}

fn traverse_answer(t: &Traverse) -> TraverseAnswer {
    TraverseAnswer {
        points: t.points().iter().map(|p| [p.x, p.y]).collect(),
        misclosure: misclosure(t.misclosure()),
        angular_misclosure_deg: t.angular_misclosure().map(f64::to_degrees),
    }
}

fn radians(degrees: &[f64]) -> Vec<f64> {
    degrees.iter().map(|d| d.to_radians()).collect()
}

/// `traverse_sides_angles`: [`crate::shapes::SidesAnglesRequest`] →
/// [`crate::shapes::TraverseAnswer`].
#[must_use]
pub fn traverse_sides_angles(request: &str) -> String {
    respond(
        read::<SidesAnglesRequest>("traverse_sides_angles", request).and_then(|r| {
            let t = survey::from_sides_and_angles(
                Point2::new(r.start[0], r.start[1]),
                r.first_bearing_deg.to_radians(),
                &r.sides,
                &radians(&r.interior_angles_deg),
            )
            .map_err(geom)?;
            Ok(traverse_answer(&t))
        }),
    )
}

/// `traverse_bearings`: [`crate::shapes::BearingsRequest`] → [`crate::shapes::TraverseAnswer`].
#[must_use]
pub fn traverse_bearings(request: &str) -> String {
    respond(
        read::<BearingsRequest>("traverse_bearings", request).and_then(|r| {
            let t = survey::from_bearings(
                Point2::new(r.start[0], r.start[1]),
                &radians(&r.bearings_deg),
                &r.distances,
            )
            .map_err(geom)?;
            Ok(traverse_answer(&t))
        }),
    )
}

fn vertices(o: &Outline) -> Vec<VertexArr> {
    o.vertices().iter().map(|v| [v.x, v.y, v.bulge]).collect()
}

/// Each edge's length along its line or arc, metres, in the outline's order.
fn edge_lengths(o: &Outline) -> Vec<f64> {
    o.edges().map(|e| e.length()).collect()
}

/// `close_traverse`: [`crate::shapes::CloseRequest`] → [`crate::shapes::CloseAnswer`].
///
/// The outline must be a valid plot outline: a traverse whose sides cross is refused with
/// `InvalidGeometry`.
#[must_use]
pub fn close_traverse(request: &str) -> String {
    respond(
        read::<CloseRequest>("close_traverse", request).and_then(|r| {
            let t =
                Traverse::from_points(r.points.iter().map(|&[x, y]| Point2::new(x, y)).collect())
                    .map_err(geom)?;
            let closing = match r.closing {
                PlotClosing::None => Closing::None,
                PlotClosing::StraightEdge => Closing::StraightEdge,
                PlotClosing::Compass => Closing::Compass,
            };
            let mut outline = t.close(closing);
            if let Some(bulges) = &r.bulges {
                let corners = outline.vertices();
                if r.closing != PlotClosing::None || bulges.len() != corners.len() {
                    return Err(ModelError::new(
                        ErrorCode::InvalidArgument,
                        "Curved sides need one bulge for each side, and an outline that closes.",
                    ));
                }
                let curved: Vec<VertexArr> = corners
                    .iter()
                    .zip(bulges)
                    .map(|(v, &b)| [v.x, v.y, b])
                    .collect();
                model::outline_shape(&curved)?;
                outline = Outline::new(
                    curved
                        .iter()
                        .map(|&[x, y, b]| Vertex::new(x, y, b))
                        .collect(),
                );
            }
            let shape = Shape::from_region(Region::new(outline.clone(), vec![])).map_err(|e| {
                ModelError::new(
                    ErrorCode::InvalidGeometry,
                    format!("the closed outline is not a valid plot: {}", e.message),
                )
            })?;
            Ok(CloseAnswer {
                outline: vertices(&outline),
                area: geom2d::area(&shape),
                perimeter: geom2d::perimeter(&shape),
                edge_lengths: edge_lengths(&outline),
                misclosure: misclosure(t.misclosure()),
            })
        }),
    )
}

/// `translate_outline`: [`crate::shapes::TranslateRequest`] →
/// [`crate::shapes::TranslateAnswer`] (B0.18 R26, Move plot). Every corner moves by `dx` east
/// and `dy` north, metres; bulges are kept, so arcs stay arcs and the area is unchanged. The
/// model is not touched: the screen stores the answer with `site.set_plot`.
///
/// Errors `InvalidArgument` for an outline with no corners, a distance that is not a finite
/// number, or a corner taken beyond the coordinate limit ("The move would take the plot more
/// than 100 km from the site pin."); `InvalidGeometry` for an outline
/// that is not a valid plot.
#[must_use]
pub fn translate_outline(request: &str) -> String {
    respond(
        read::<TranslateRequest>("translate_outline", request).and_then(|r| {
            if r.outline.is_empty() {
                return Err(ModelError::new(
                    ErrorCode::InvalidArgument,
                    "There is no plot outline to move.",
                ));
            }
            for (way, d) in [("east", r.dx), ("north", r.dy)] {
                if !d.is_finite() {
                    return Err(ModelError::new(
                        ErrorCode::InvalidArgument,
                        format!("The distance {way} must be a number of metres."),
                    ));
                }
            }
            model::outline_shape(&r.outline)?;
            let moved: Vec<VertexArr> = r
                .outline
                .iter()
                .map(|v| [v[0] + r.dx, v[1] + r.dy, v[2]])
                .collect();
            if moved
                .iter()
                .any(|v| v[0].abs() > COORDINATE_LIMIT || v[1].abs() > COORDINATE_LIMIT)
            {
                return Err(ModelError::new(
                    ErrorCode::InvalidArgument,
                    format!(
                        "The move would take the plot more than {} km from the site pin.",
                        COORDINATE_LIMIT / 1000.0
                    ),
                ));
            }
            let shape = model::outline_shape(&moved)?;
            Ok(TranslateAnswer {
                outline: moved,
                area: geom2d::area(&shape),
            })
        }),
    )
}

/// `north_angle`: [`crate::shapes::NorthAngleRequest`] → [`crate::shapes::NorthAngleAnswer`]:
/// the typed degrees as the radians `site.set_location` stores. Errors `InvalidArgument` for
/// a request that cannot be read.
#[must_use]
pub fn north_angle(request: &str) -> String {
    respond(
        read::<NorthAngleRequest>("north_angle", request).map(|r| NorthAngleAnswer {
            north_angle: r.north_angle_deg.to_radians(),
        }),
    )
}

/// An error of the drawing reader as an answer; a value that cannot be used carries the
/// module code `core.interop.invalid`.
pub(crate) fn interop_error(e: interop::InteropError) -> ModelError {
    match e.code {
        interop::InteropErrorCode::UnitsNeeded => {
            ModelError::new(ErrorCode::UnitsNeeded, e.message)
        }
        interop::InteropErrorCode::UnreadableFile => {
            ModelError::new(ErrorCode::UnreadableFile, e.message)
        }
        interop::InteropErrorCode::TableUnreadable => {
            ModelError::new(ErrorCode::UnreadableFile, e.message)
                .with_module_code("core.interop.table_unreadable")
        }
        interop::InteropErrorCode::TableTooLarge => {
            ModelError::new(ErrorCode::UnreadableFile, e.message)
                .with_module_code("core.interop.table_too_large")
        }
        interop::InteropErrorCode::Invalid => {
            ModelError::new(ErrorCode::InvalidArgument, e.message)
                .with_module_code("core.interop.invalid")
        }
    }
}

/// `read_dxf`: the drawing's bytes and a [`crate::shapes::DxfRequest`] →
/// [`crate::shapes::DxfAnswer`]. Errors `UnitsNeeded` and `UnreadableFile` as in
/// `interop::read_dxf_outlines`; `InvalidArgument` for a request that cannot be read or a
/// rotation that is not finite, for a `known` outline not in the drawing, and (module code
/// `core.interop.invalid`) for a known length that is not more than 0 or an edge with no
/// length, as in `interop::scaled_to_known_edge`. The rotation is typed in degrees; the answer gives it in
/// radians, for `site.set_plot`.
#[must_use]
pub fn read_dxf(bytes: &[u8], request: &str) -> String {
    respond(read::<DxfRequest>("read_dxf", request).and_then(|r| {
        let rotation = r.rotation_deg.unwrap_or(0.0).to_radians();
        if !rotation.is_finite() {
            return Err(ModelError::new(
                ErrorCode::InvalidArgument,
                "read_dxf: the rotation must be a finite number of degrees",
            ));
        }
        let mut d =
            interop::read_dxf_outlines(bytes, r.units.map(|u| u.0)).map_err(interop_error)?;
        if let Some(k) = r.known {
            let count = d.outlines.len();
            let o = d.outlines.get_mut(k.outline).ok_or_else(|| {
                ModelError::new(
                    ErrorCode::InvalidArgument,
                    format!(
                        "read_dxf: there is no outline {} in the drawing; it has {count}",
                        k.outline
                    ),
                )
                .with_module_code(crate::BAD_REQUEST)
            })?;
            *o = interop::scaled_to_known_edge(o, k.edge, k.length).map_err(interop_error)?;
        }
        Ok(DxfAnswer {
            file_units: d.file_units.map(SourceUnits),
            units: SourceUnits(d.units),
            rotation,
            outlines: d
                .outlines
                .iter()
                .map(|o| {
                    let placed = o.placed(rotation);
                    DxfOutlineAnswer {
                        layer: o.layer.clone(),
                        outline: vertices(&placed),
                        centre: [o.centre.x, o.centre.y],
                        area: o.area,
                        perimeter: o.perimeter,
                        edge_lengths: edge_lengths(&placed),
                        has_arcs: o.has_arcs,
                    }
                })
                .collect(),
            skipped: d
                .skipped
                .into_iter()
                .map(|s| DxfSkippedAnswer {
                    layer: s.layer,
                    reason: s.reason,
                })
                .collect(),
        })
    }))
}
