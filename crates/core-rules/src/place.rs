//! Which state's bye-laws a site's pin falls under, and the authorities near it (B0.20, R4, R5).
//!
//! The places file (`packs/rule-sheets/places.json`) gives each state its outline and its
//! authorities. The outline is an open map, off by up to some kilometres, so near its edge the
//! answer says so and a person decides. An authority is only listed by distance, never assumed.

use crate::error::RuleError;
use geom2d::local::{GeoPoint, LocalFrame, MAX_LOCAL_DISTANCE, straight_distance};
use geom2d::{Containment, Edge, Outline, Point2, Region, Shape, Vertex, contains_point};
use serde::{Deserialize, Serialize};

/// The places file format this version reads.
pub const PLACES_FORMAT: u32 = 1;

/// The states whose bye-laws are held.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct Places {
    /// Always 1.
    pub format: u32,
    /// The states.
    pub states: Vec<State>,
}

/// One state.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct State {
    /// The country's two letters.
    pub country: String,
    /// The state's name.
    pub name: String,
    /// The family of its sheets, as in their headers.
    pub regulatory_family: String,
    /// How near its edge the outline is not trusted, metres.
    pub edge_margin: f64,
    /// Where the outline comes from.
    pub source: PlaceSource,
    /// The regulations its industrial authorities follow instead, in words.
    pub other_regulations: String,
    /// Its authorities.
    pub authorities: Vec<Authority>,
    /// Its outlines, one for each separate part, each as [longitude, latitude] corners in
    /// degrees, not repeated at the end.
    pub outlines: Vec<Vec<[f64; 2]>>,
}

/// Where an outline comes from.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct PlaceSource {
    /// Its title and licence.
    pub title: String,
    /// Its link.
    pub url: String,
}

/// Which law an authority works under.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "snake_case")]
pub enum AuthorityKind {
    /// A development authority: the state's building bye-laws govern.
    Development,
    /// An industrial development authority: its own regulations govern.
    Industrial,
    /// A special area development authority, under an Act of its own: whether the state's
    /// bye-laws bind it is not settled, so none are applied.
    SpecialArea,
}

/// One authority.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct Authority {
    /// Its name.
    pub name: String,
    /// Its other names, such as its name in law.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub aliases: Vec<String>,
    /// Which law it works under.
    pub kind: AuthorityKind,
    /// Its town's latitude, degrees; none when it has no one town.
    pub latitude: Option<f64>,
    /// Its town's longitude, degrees.
    pub longitude: Option<f64>,
    /// Where the coordinates come from.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub source: Option<String>,
}

/// The answer of `rules.place`: the states the pin may lie in. None: no state held.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct PlaceAnswer {
    /// Each state the pin lies in, or lies outside of by less than its margin.
    pub states: Vec<NearState>,
}

/// A state the pin lies in or near.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct NearState {
    /// The state's name.
    pub name: String,
    /// The family of its sheets.
    pub regulatory_family: String,
    /// The regulations its industrial authorities follow instead.
    pub other_regulations: String,
    /// The pin is so near the edge that a person must say which state it is in.
    pub ask: bool,
    /// Its authorities, the nearest town first; those without a town last.
    pub authorities: Vec<NearAuthority>,
}

/// An authority and how far its town is.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct NearAuthority {
    /// Its name.
    pub name: String,
    /// Its other names.
    pub aliases: Vec<String>,
    /// Which law it works under.
    pub kind: AuthorityKind,
    /// From the pin to its town, metres; none when it has no one town.
    pub distance: Option<f64>,
}

fn bad(fault: impl std::fmt::Display) -> RuleError {
    RuleError::place_invalid(&fault.to_string())
}

/// Whether an edge of the outline comes within `margin` metres of the pin. An edge with an end further off
/// than the site grid reaches is left out: no edge of an outline is long enough to come near
/// from there ([`shape`]).
fn near_edge(outline: &[[f64; 2]], margin: f64, frame: &LocalFrame) -> bool {
    let local = |p: &[f64; 2]| frame.to_local(GeoPoint::new(p[1], p[0])).ok();
    let n = outline.len();
    (0..n).any(|i| {
        let (a, b) = (&outline[i], &outline[(i + 1) % n]);
        match (local(a), local(b)) {
            (Some(a), Some(b)) => Edge::new(a, b, 0.0).distance(Point2::new(0.0, 0.0)) <= margin,
            _ => false,
        }
    })
}

/// One of the state's outlines as a shape in degrees, for inside or outside only, checked.
fn shape(state: &State, outline: &[[f64; 2]]) -> Result<Shape, RuleError> {
    let at = |e: &dyn std::fmt::Display| bad(format!("{}: {e}", state.name));
    let n = outline.len();
    if !(state.edge_margin.is_finite() && state.edge_margin >= 0.0) {
        return Err(at(&"the edge margin is not a length"));
    }
    for i in 0..n {
        let (a, b) = (outline[i], outline[(i + 1) % n]);
        let long = straight_distance(GeoPoint::new(a[1], a[0]), GeoPoint::new(b[1], b[0]))
            .map_err(|e| at(&e.message))?;
        if long + state.edge_margin > MAX_LOCAL_DISTANCE {
            return Err(at(&format!("the outline's edge {i} is too long")));
        }
    }
    let corners = outline
        .iter()
        .map(|p| Vertex::new(p[0], p[1], 0.0))
        .collect();
    Shape::from_region(Region::new(Outline::new(corners), Vec::new())).map_err(|e| at(&e.message))
}

/// The states of `places` the pin lies in or near, each with its authorities by distance.
///
/// # Errors
///
/// `core.rules.place_invalid` when the pin is not a place, or the file has a fault.
pub fn place(places: &Places, latitude: f64, longitude: f64) -> Result<PlaceAnswer, RuleError> {
    if places.format != PLACES_FORMAT {
        return Err(bad(format!(
            "the places file is in format {}, not {PLACES_FORMAT}",
            places.format
        )));
    }
    let pin = GeoPoint::new(latitude, longitude);
    let frame = LocalFrame::new(pin).map_err(|e| bad(e.message))?;
    let mut states = Vec::new();
    for state in &places.states {
        if state.outlines.is_empty() {
            return Err(bad(format!("{}: no outline", state.name)));
        }
        let (mut inside, mut ask) = (false, false);
        for outline in &state.outlines {
            let part = shape(state, outline)?;
            inside |=
                contains_point(&part, Point2::new(longitude, latitude)) != Containment::Outside;
            ask |= near_edge(outline, state.edge_margin, &frame);
        }
        if !inside && !ask {
            continue;
        }
        let mut authorities = Vec::new();
        for a in &state.authorities {
            let distance = match (a.latitude, a.longitude) {
                (Some(lat), Some(lon)) => Some(
                    straight_distance(pin, GeoPoint::new(lat, lon))
                        .map_err(|e| bad(format!("{}: {}", a.name, e.message)))?,
                ),
                (None, None) => None,
                _ => return Err(bad(format!("{}: half a coordinate", a.name))),
            };
            authorities.push(NearAuthority {
                name: a.name.clone(),
                aliases: a.aliases.clone(),
                kind: a.kind,
                distance,
            });
        }
        authorities.sort_by(|a, b| {
            let d = |x: &NearAuthority| x.distance.unwrap_or(f64::INFINITY);
            d(a).total_cmp(&d(b)).then_with(|| a.name.cmp(&b.name))
        });
        states.push(NearState {
            name: state.name.clone(),
            regulatory_family: state.regulatory_family.clone(),
            other_regulations: state.other_regulations.clone(),
            ask,
            authorities,
        });
    }
    Ok(PlaceAnswer { states })
}
