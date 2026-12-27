//! The questions `views` and `view.drawing` (B0.28 R1, R4 to R6): the views of the project, and an
//! elevation or a section as lines and areas. `core.drawings` works out what is seen; this file
//! hands it the shapes of the model and adds what stands beside them: levels, ground, the rooms
//! that are cut and the height limit. Metres everywhere; `[across, up]`, up from the site datum.

use drawing::{Mass, SeenArea, SeenLine, ViewFrom};
use geom2d::tolerance;
use model::views::{ViewKind, levels};
use model::{Body, ErrorCode, Model, ModelError, Object, ObjectId, Parent, Session};
use serde::{Deserialize, Serialize};
use units::{Context, Quantity};

/// The code of a view that is not there, or is no elevation or section.
const NO_VIEW: &str = "core.api.no_view";

/// `view.drawing`'s arguments: one of the two.
#[derive(Debug, Clone, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct ViewDrawingArgs {
    /// An elevation or a section of the list `views`, by its key.
    #[serde(default)]
    pub key: Option<String>,
    /// A section by its line.
    #[serde(default)]
    pub section: Option<SectionLine>,
}

/// Where a section is cut. It looks to the left of its line, from its start to its end.
#[derive(Debug, Clone, Copy, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct SectionLine {
    /// Its start and its end, metres.
    pub line: [[f64; 2]; 2],
    /// How far behind the line it sees, metres; without it, everything.
    #[serde(default)]
    pub depth: Option<f64>,
}

/// A level beside an elevation or a section.
#[derive(Debug, Clone, Serialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct LevelLine {
    /// Its height, metres.
    pub up: f64,
    /// Its name.
    pub name: String,
    /// Its height in the project's units.
    pub text: String,
}

/// A room where a section cuts it.
#[derive(Debug, Clone, Serialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct RoomCut {
    /// The room.
    pub of: ObjectId,
    /// Its name.
    pub name: String,
    /// Its height in the project's units: the clear height given, else that of its floor.
    pub text: String,
    /// Its lower left corner.
    pub from: [f64; 2],
    /// Its upper right corner.
    pub to: [f64; 2],
}

/// The height the bye-law allows.
#[derive(Debug, Clone, Serialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct HeightLimit {
    /// Metres above the ground.
    pub up: f64,
    /// In the project's units.
    pub text: String,
    /// Nobody has checked the figure yet.
    pub unverified: bool,
}

/// `view.drawing`'s answer.
#[derive(Debug, Clone, Serialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct ViewDrawing {
    /// Elevation or section.
    pub kind: ViewKind,
    /// The name of the view; empty for a section given by its line.
    pub name: String,
    /// The lines of the elements.
    pub lines: Vec<SeenLine>,
    /// Their areas.
    pub areas: Vec<SeenArea>,
    /// The rooms that are cut.
    pub rooms: Vec<RoomCut>,
    /// The levels, the lowest first.
    pub levels: Vec<LevelLine>,
    /// Where the ground begins and ends across; it lies at 0.
    pub ground: [f64; 2],
    /// Where the plot begins and ends across, when there is one in the view.
    pub plot: Option<[f64; 2]>,
    /// The height limit, where one is known.
    pub limit: Option<HeightLimit>,
    /// The lower left and the upper right corner of all of it.
    pub extent: [[f64; 2]; 2],
}

fn no_view(message: impl Into<String>) -> ModelError {
    ModelError::new(ErrorCode::InvalidArgument, message).with_module_code(NO_VIEW)
}

fn drawn<T>(r: Result<T, drawing::DrawingError>) -> Result<T, ModelError> {
    r.map_err(|e| ModelError::new(ErrorCode::InvalidArgument, e.message).with_module_code(e.code))
}

/// The elements with a height, each floor's top beside it.
fn masses(m: &Model) -> Vec<Mass> {
    let (ids, counted) = model::rules::counted(m);
    let floors = |id: &ObjectId| match m.objects.get(id).map(|o| &o.body) {
        Some(Body::Block {
            floors, base_level, ..
        }) => (*floors, *base_level),
        Some(Body::Sketch {
            shape:
                model::SketchShape::Box {
                    floors: Some(f), ..
                }
                | model::SketchShape::Free {
                    floors: Some(f), ..
                },
            ..
        }) => (*f, 0.0),
        _ => (0, 0.0),
    };
    ids.iter()
        .zip(counted)
        .filter(|(_, b)| b.height > tolerance::LENGTH)
        .map(|(id, b)| {
            let (n, base) = floors(id);
            let each = b.height / f64::from(n.max(1));
            Mass {
                id: id.as_str().to_string(),
                footprint: b.footprint,
                base,
                floors: (1..=n.max(1)).map(|i| base + each * f64::from(i)).collect(),
            }
        })
        .collect()
}

/// The floor and the top of a room, metres: its level, and the clear height given or the height
/// of that floor. None where neither says how high it is.
fn heights(m: &Model, room: &Object) -> Option<[f64; 2]> {
    let up = |parent: &Parent| match parent {
        Parent::Object(id) => m.objects.get(id),
        Parent::Site => None,
    };
    let level = up(&room.parent)?;
    let elevation = model::views::level_up(m, level)?;
    let given = room.properties.get("arc.space.clear_height");
    let given = given.and_then(|p| p.value.as_f64());
    let floor = match up(&level.parent).map(|o| &o.body) {
        Some(Body::Block { floor_height, .. }) => Some(*floor_height),
        _ => None,
    };
    let high = given.or(floor).filter(|h| *h > tolerance::LENGTH)?;
    Some([elevation, elevation + high])
}

/// Answers `view.drawing`.
///
/// # Errors
///
/// `core.api.no_view` for a key that names no elevation and no section; `core.api.bad_request` when neither or
/// both of a key and a line are given; the codes of `core.drawings`.
pub(crate) fn view_drawing(
    session: &Session,
    args: &ViewDrawingArgs,
) -> Result<ViewDrawing, ModelError> {
    let m = session.model();
    let mut layers = model::kept::LayerStates::default();
    let (kind, name, section, looks) = match (&args.key, &args.section) {
        (Some(key), None) => {
            let v = model::views::find(m, key)
                .ok_or_else(|| no_view(format!("there is no view {key:?}")))?;
            let depth = v.settings.depth;
            layers = v.settings.layers.unwrap_or_default();
            (
                v.kind,
                v.name,
                v.line.map(|line| SectionLine { line, depth }),
                v.looks,
            )
        }
        (None, Some(s)) => (ViewKind::Section, String::new(), Some(*s), None),
        _ => {
            return Err(ModelError::new(
                ErrorCode::InvalidArgument,
                "view.drawing: give the key of an elevation or a section, or the line of a section",
            )
            .with_module_code(crate::BAD_REQUEST));
        }
    };
    // What the view hides covers nothing either.
    let mut masses = masses(m);
    masses.retain(|a| {
        let on = m.objects.iter().find(|(id, _)| id.as_str() == a.id);
        on.and_then(|(_, o)| model::kept::layer_of(&o.body))
            .is_none_or(|l| layers.shows(l))
    });
    let site = m.site.plot.as_ref();
    let site = site.map(|p| p.outline.clone());
    let plot = site.clone().filter(|_| layers.shows("boundary"));
    let view = match (section, looks) {
        (Some(s), _) => {
            let [a, b] = s.line;
            let along = [b[0] - a[0], b[1] - a[1]];
            let long = geom2d::math::norm(geom2d::Point2::new(along[0], along[1]));
            ViewFrom {
                at: a,
                along: if long > tolerance::LENGTH {
                    along
                } else {
                    // Refused below for its length, and not for its direction.
                    [1.0, 0.0]
                },
                cut: Some([long, s.depth.unwrap_or(tolerance::MAX_COORDINATE)]),
            }
        }
        (None, Some(looks)) => {
            let along = [geom2d::math::sin(looks), -geom2d::math::cos(looks)];
            let mut view = ViewFrom {
                at: [0.0; 2],
                along,
                cut: None,
            };
            // Counted from where the plot begins in the view.
            if let Some(o) = &site {
                let from = drawn(drawing::reach(&view, o))?[0];
                view.at = along.map(|v| v * from);
            }
            view
        }
        (None, None) => return Err(no_view(format!("{name} is no elevation or section"))),
    };
    let seen = drawn(drawing::seen(&masses, &view))?;

    let text = |v: f64| {
        units::format(
            v,
            Quantity::Length,
            &session.unit_choice(),
            Context::Drawing,
        )
        .unwrap_or_else(|e| e.message)
    };
    let mut rooms = Vec::new();
    let drawn_rooms = m.objects.iter().filter(|_| layers.shows("rooms"));
    for (id, o) in drawn_rooms {
        let Body::Space {
            name,
            outline: Some(outline),
            ..
        } = &o.body
        else {
            continue;
        };
        let Some([low, top]) = heights(m, o) else {
            continue;
        };
        for [from, to] in drawn(drawing::cut_spans(&view, outline))? {
            rooms.push(RoomCut {
                of: id.clone(),
                name: name.clone(),
                text: text(top - low),
                from: [from, low],
                to: [to, top],
            });
        }
    }
    let plot = match (&plot, view.cut) {
        (None, _) => None,
        (Some(o), None) => Some(drawn(drawing::reach(&view, o))?),
        (Some(o), Some(_)) => {
            let spans = drawn(drawing::cut_spans(&view, o))?;
            spans.first().zip(spans.last()).map(|(a, b)| [a[0], b[1]])
        }
    };
    let ruled = layers
        .shows("envelope")
        .then(|| model::rules::results(m).ok());
    let limit = ruled.flatten().and_then(|r| {
        let figure = r.permissible.height;
        match figure.value {
            Some(core_rules::Amount::Number(up)) => Some(HeightLimit {
                up,
                text: text(up),
                unverified: figure.trace.unverified,
            }),
            _ => None,
        }
    });
    let levels: Vec<LevelLine> = levels(m)
        .into_iter()
        .map(|(up, name, _)| LevelLine {
            up,
            name,
            text: text(up),
        })
        .collect();

    let mut ground = match view.cut {
        Some([length, _]) => [0.0, length],
        None => plot.unwrap_or([f64::INFINITY, f64::NEG_INFINITY]),
    };
    let (mut low, mut top) = (0.0_f64, limit.as_ref().map_or(0.0, |l| l.up));
    // By the lines: what stands in the ground has no areas in an elevation.
    for [across, up] in seen.lines.iter().flat_map(|l| [l.from, l.to]) {
        ground = [ground[0].min(across), ground[1].max(across)];
        (low, top) = (low.min(up), top.max(up));
    }
    if ground[0] > ground[1] {
        ground = [0.0, 0.0];
    }
    Ok(ViewDrawing {
        kind,
        name,
        lines: seen.lines,
        areas: seen.areas,
        rooms,
        levels,
        extent: [[ground[0], low], [ground[1], top]],
        ground,
        plot,
        limit,
    })
}

/// How far above its level a plan is cut, metres, when the view does not say.
const CUT_HEIGHT: f64 = 1.2;

/// `view.plan`'s arguments.
#[derive(Debug, Clone, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct ViewPlanArgs {
    /// A plan of the list `views`, by its key.
    pub key: String,
}

/// `view.plan`'s answer: what a plan shows (B0.28 R9). An element in neither list is cut, or
/// has no height, and is drawn as it is.
#[derive(Debug, Clone, Default, Serialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct ViewPlan {
    /// The height it is cut at, metres above the site datum; none for the whole site, where
    /// every element is shown with the rooms of its lowest level.
    pub cut: Option<f64>,
    /// How far above its level that is, metres.
    pub cut_height: Option<f64>,
    /// The elements that lie wholly below the cut: seen from above.
    pub below: Vec<ObjectId>,
    /// The elements that begin above it: not seen.
    pub above: Vec<ObjectId>,
    /// The rooms at the cut: those of the level of each element that the cut passes through.
    pub rooms: Vec<ObjectId>,
    /// The rooms of the level beneath, where the view shows it.
    pub rooms_below: Vec<ObjectId>,
}

/// Answers `view.plan`.
///
/// # Errors
///
/// `core.api.no_view` for a key that names no plan.
pub(crate) fn view_plan(m: &Model, args: &ViewPlanArgs) -> Result<ViewPlan, ModelError> {
    let v = model::views::find(m, &args.key)
        .filter(|v| v.kind == ViewKind::Plan)
        .ok_or_else(|| no_view(format!("there is no plan {:?}", args.key)))?;
    let cut_height = v.up.map(|_| v.settings.cut_height.unwrap_or(CUT_HEIGHT));
    let cut = v.up.zip(cut_height).map(|(up, h)| up + h);
    let mut out = ViewPlan {
        cut,
        cut_height,
        ..ViewPlan::default()
    };
    if let Some(cut) = cut {
        for mass in masses(m) {
            let id = ObjectId::parse(&mass.id)?;
            let top = mass.floors.last().copied().unwrap_or(mass.base);
            if top <= cut {
                out.below.push(id);
            } else if mass.base > cut {
                out.above.push(id);
            }
        }
    }
    // The levels of each element, the lowest first.
    let mut of: std::collections::BTreeMap<&ObjectId, Vec<(f64, &ObjectId)>> =
        std::collections::BTreeMap::new();
    for (id, o) in &m.objects {
        if let (Some(up), Parent::Object(parent)) = (model::views::level_up(m, o), &o.parent) {
            of.entry(parent).or_default().push((up, id));
        }
    }
    let (mut on, mut under) = (Vec::new(), Vec::new());
    for (element, mut all) in of {
        all.sort_by(|a, b| a.0.total_cmp(&b.0));
        if out.below.contains(element) || out.above.contains(element) {
            continue;
        }
        let at = match cut {
            None => Some(0),
            Some(cut) => all.iter().rposition(|(up, _)| *up <= cut),
        };
        let Some(at) = at else { continue };
        on.push(all[at].1);
        if at > 0 && v.settings.below == Some(true) {
            under.push(all[at - 1].1);
        }
    }
    // Its own levels, also one near the top of its element, which the cut passes above.
    if cut.is_some() {
        on.extend(v.levels.iter());
    }
    for (id, o) in &m.objects {
        let (Body::Space { .. }, Parent::Object(level)) = (&o.body, &o.parent) else {
            continue;
        };
        if on.contains(&level) {
            out.rooms.push(id.clone());
        } else if under.contains(&level) {
            out.rooms_below.push(id.clone());
        }
    }
    Ok(out)
}
