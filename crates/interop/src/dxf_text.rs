//! A narrow reader of ASCII DXF: the header's unit and every polyline, nothing else.
//!
//! A DXF file is a list of pairs of lines: a group code (a whole number) and a value. The
//! reader walks the pairs once. In the HEADER section it keeps `$INSUNITS`. In the ENTITIES
//! section it keeps LWPOLYLINE entities and POLYLINE entities with their VERTEX entities;
//! every other entity, and every other section, is passed over without its values being
//! read. Text, in any entity, is never read into anything, and no message repeats the
//! file's own words.
//!
//! It is our own code, the route out named in the register for the `dxf` crate (D-049): that
//! crate reads the clock and draws random identifiers whenever it loads a drawing, which the
//! core may not do (engineering rule 2.4, B0.3 check V13).

use geom2d::LengthUnit;

/// One polyline as drawn, in drawing units.
pub(crate) struct RawPolyline {
    /// Its layer.
    pub layer: String,
    /// True when the file marks it closed.
    pub closed: bool,
    /// `(x, y, bulge)` of each vertex, in the plane of the drawing seen from above.
    pub vertices: Vec<(f64, f64, f64)>,
}

/// What the reader needs from a drawing.
pub(crate) struct RawDrawing {
    /// The unit in the header, when it is one we know. `None` for no `$INSUNITS`, for
    /// "unitless", and for units no site drawing uses (miles, microns, light years …).
    pub units: Option<LengthUnit>,
    /// The `$INSUNITS` code, 0 when absent, for the message when the unit is not known.
    pub units_code: i64,
    /// Every LWPOLYLINE and 2D or 3D POLYLINE in the ENTITIES section, in order.
    pub polylines: Vec<RawPolyline>,
}

/// The unit of a `$INSUNITS` code, for the codes a site drawing uses.
fn unit(code: i64) -> Option<LengthUnit> {
    match code {
        1 => Some(LengthUnit::Inches),
        2 => Some(LengthUnit::Feet),
        4 => Some(LengthUnit::Millimetres),
        5 => Some(LengthUnit::Centimetres),
        6 => Some(LengthUnit::Metres),
        7 => Some(LengthUnit::Kilometres),
        10 => Some(LengthUnit::Yards),
        14 => Some(LengthUnit::Decimetres),
        21 => Some(LengthUnit::UsSurveyFeet),
        _ => None,
    }
}

/// One group code and its value, with the line number of the code (from 1).
struct Pair<'a> {
    line: usize,
    code: i64,
    value: &'a str,
}

impl Pair<'_> {
    fn number(&self) -> Result<f64, String> {
        self.value.parse::<f64>().map_err(|_| {
            format!(
                "line {}: the value of group code {} is not a number",
                self.line + 1,
                self.code
            )
        })
    }

    fn whole(&self) -> Result<i64, String> {
        self.value.parse::<i64>().map_err(|_| {
            format!(
                "line {}: the value of group code {} is not a whole number",
                self.line + 1,
                self.code
            )
        })
    }
}

/// The pairs of the file, in order.
fn pairs(text: &str) -> Result<Vec<Pair<'_>>, String> {
    let lines: Vec<&str> = text.lines().map(str::trim).collect();
    let mut out = Vec::with_capacity(lines.len() / 2);
    let mut i = 0;
    while i < lines.len() {
        if i + 1 == lines.len() && lines[i].is_empty() {
            break;
        }
        let code = lines[i]
            .parse::<i64>()
            .map_err(|_| format!("line {}: a group code (a whole number) was expected", i + 1))?;
        if i + 1 == lines.len() {
            return Err(format!(
                "line {}: the file ends between a group code and its value",
                i + 1
            ));
        }
        out.push(Pair {
            line: i,
            code,
            value: lines[i + 1],
        });
        i += 2;
    }
    Ok(out)
}

/// Which entity the pairs being read belong to.
enum Current {
    /// Any entity this reader passes over.
    Other,
    /// An LWPOLYLINE.
    Light(Poly),
    /// A POLYLINE, whose VERTEX entities follow it.
    Heavy(Poly),
    /// A VERTEX of the POLYLINE before it: x, y, bulge, and its flags (group 70).
    Vertex(Poly, [f64; 3], i64),
}

/// A polyline being read.
struct Poly {
    layer: String,
    flags: i64,
    normal_z: f64,
    vertices: Vec<(f64, f64, f64)>,
    /// The VERTEX flags (group 70) of a POLYLINE's vertices, one each; empty for an
    /// LWPOLYLINE, whose vertices have none.
    vertex_flags: Vec<i64>,
}

/// POLYLINE flag: spline-fit vertices have been added.
const SPLINE_FIT: i64 = 4;
/// VERTEX flag: a vertex made by spline fitting, on the curve.
const FIT_VERTEX: i64 = 8;
/// VERTEX flag: a spline frame control point, which pulls the curve and is not on it.
const FRAME_POINT: i64 = 16;

impl Poly {
    fn new() -> Self {
        Self {
            layer: String::new(),
            flags: 0,
            normal_z: 1.0,
            vertices: Vec::new(),
            vertex_flags: Vec::new(),
        }
    }

    /// The finished polyline, seen from above: one drawn with its extrusion direction
    /// pointing down (a mirrored object coordinate system) changes the sign of x and of
    /// the bulges. Polygon meshes and polyface meshes are not outlines: `None`.
    ///
    /// Spline frame control points are not on the outline and are left out. A spline-fit
    /// polyline is its fit vertices; a curve-fit one is all its other vertices, which lie on
    /// its curve (B0.5 review, finding 8).
    fn finish(self) -> Option<RawPolyline> {
        if self.flags & (16 | 64) != 0 {
            return None;
        }
        let flags = self.vertex_flags;
        let flag = |i: usize| flags.get(i).copied().unwrap_or(0);
        let fitted = self.flags & SPLINE_FIT != 0
            && (0..self.vertices.len()).any(|i| flag(i) & FIT_VERTEX != 0);
        let keep = |i: usize| {
            if fitted {
                flag(i) & FIT_VERTEX != 0
            } else {
                flag(i) & FRAME_POINT == 0
            }
        };
        let flip = self.normal_z < 0.0;
        Some(RawPolyline {
            layer: self.layer,
            closed: self.flags & 1 != 0,
            vertices: self
                .vertices
                .into_iter()
                .enumerate()
                .filter(|(i, _)| keep(*i))
                .map(|(_, (x, y, b))| if flip { (-x, y, -b) } else { (x, y, b) })
                .collect(),
        })
    }
}

/// Reads the drawing. Binary DXF is refused with a message saying how to save it as text.
pub(crate) fn load(bytes: &[u8]) -> Result<RawDrawing, String> {
    if bytes.starts_with(b"AutoCAD Binary DXF") {
        return Err("binary DXF is not read; save the drawing as ASCII DXF".to_string());
    }
    // Numbers and keywords are plain ASCII in every DXF; layer names written in an older
    // code page lose their accented letters here, and nothing else.
    let text = String::from_utf8_lossy(bytes);
    let pairs = pairs(&text)?;
    let mut drawing = RawDrawing {
        units: None,
        units_code: 0,
        polylines: Vec::new(),
    };
    let mut section = "";
    let mut current = Current::Other;
    let mut i = 0;
    while i < pairs.len() {
        let p = &pairs[i];
        match (p.code, p.value) {
            (0, "SECTION") => {
                current = finish(current, &mut drawing);
                section = pairs
                    .get(i + 1)
                    .filter(|n| n.code == 2)
                    .map_or("", |n| n.value);
            }
            (0, "ENDSEC") => {
                current = finish(current, &mut drawing);
                section = "";
            }
            (0, "EOF") => break,
            (9, "$INSUNITS") if section == "HEADER" => {
                if let Some(v) = pairs.get(i + 1).filter(|n| n.code == 70) {
                    drawing.units_code = v.whole()?;
                    drawing.units = unit(drawing.units_code);
                    i += 1;
                }
            }
            (0, kind) if section == "ENTITIES" => {
                current = match (kind, finish_vertex(current)) {
                    ("VERTEX", Current::Heavy(poly)) => Current::Vertex(poly, [0.0; 3], 0),
                    ("SEQEND", Current::Heavy(poly)) => {
                        drawing.polylines.extend(poly.finish());
                        Current::Other
                    }
                    (kind, open) => {
                        finish(open, &mut drawing);
                        match kind {
                            "LWPOLYLINE" => Current::Light(Poly::new()),
                            "POLYLINE" => Current::Heavy(Poly::new()),
                            _ => Current::Other,
                        }
                    }
                };
            }
            _ => read_value(&mut current, p)?,
        }
        i += 1;
    }
    finish(current, &mut drawing);
    Ok(drawing)
}

/// Reads one pair into the entity being read.
fn read_value(current: &mut Current, p: &Pair<'_>) -> Result<(), String> {
    match current {
        Current::Other => {}
        Current::Light(poly) => match p.code {
            8 => poly.layer = p.value.to_string(),
            70 => poly.flags = p.whole()?,
            230 => poly.normal_z = p.number()?,
            10 => poly.vertices.push((p.number()?, 0.0, 0.0)),
            20 => {
                if let Some(v) = poly.vertices.last_mut() {
                    v.1 = p.number()?;
                }
            }
            42 => {
                if let Some(v) = poly.vertices.last_mut() {
                    v.2 = p.number()?;
                }
            }
            _ => {}
        },
        Current::Heavy(poly) => match p.code {
            8 => poly.layer = p.value.to_string(),
            70 => poly.flags = p.whole()?,
            230 => poly.normal_z = p.number()?,
            _ => {}
        },
        Current::Vertex(_, v, flags) => match p.code {
            10 => v[0] = p.number()?,
            20 => v[1] = p.number()?,
            42 => v[2] = p.number()?,
            70 => *flags = p.whole()?,
            _ => {}
        },
    }
    Ok(())
}

/// A VERTEX being read is added to its POLYLINE, which is still open.
fn finish_vertex(current: Current) -> Current {
    match current {
        Current::Vertex(mut poly, [x, y, b], flags) => {
            poly.vertices.push((x, y, b));
            poly.vertex_flags.push(flags);
            Current::Heavy(poly)
        }
        other => other,
    }
}

/// The entity being read is complete: a polyline is kept.
fn finish(current: Current, drawing: &mut RawDrawing) -> Current {
    match finish_vertex(current) {
        Current::Light(poly) | Current::Heavy(poly) => drawing.polylines.extend(poly.finish()),
        Current::Other | Current::Vertex(..) => {}
    }
    Current::Other
}
