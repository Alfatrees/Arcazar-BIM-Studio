//! The single entry point of the core (D6). The browser, the Python server and the command
//! line reach the model only through this crate, and all three call it the same way:
//! every call takes JSON text and returns JSON text, `{"ok": <answer>}` or
//! `{"error": {"code": <code>, "message": <text>}}`. The shapes are in [`shapes`].
//!
//! Nothing here reads a clock, a file or the network: callers supply the time and the
//! saved state, and store what is returned.

pub mod canvas;
pub mod coordinate;
pub mod plot;
pub mod quantity;
pub mod register;
#[cfg(feature = "schema")]
pub mod schema;
pub mod shapes;
// The display source of `tessellate`, built here on the old model: `tessellate` itself moved
// to the new model in B0.14 T9, and this crate is deleted in step 13 (T14).
#[doc(hidden)]
#[path = "../../tessellate/src/lib.rs"]
pub mod tessellate;

pub use canvas::{angle, measure};
pub use coordinate::read_coordinate;
pub use plot::{
    close_traverse, north_angle, read_dxf, to_geo, to_local, translate_outline, traverse_bearings,
    traverse_sides_angles,
};
pub use quantity::{format_quantity, parse_quantity, read_quantity};

use model::{ErrorCode, ModelError, OptionRecord, SavedState, Session};
use serde::Serialize;
use serde::de::DeserializeOwned;
use serde_json::{Value, json};

use crate::shapes::{
    ApplyAnswer, ApplyRequest, BranchAnswer, BranchRequest, ChildInfo, HistoryArgs, IdArgs,
    LayerRefusal, LayerText, LayersAnswer, LayersRequest, LocationAnswer, ObjectAnswer, OpenAnswer,
    OpenRequest, OptionsAnswer, QueryRequest, Recomputed, ScriptAnswer, ScriptRequest, ScriptStep,
    SiteAnswer, StepRequest, StepsAnswer,
};

/// The names of the questions [`Project::query`] answers (B0.5: listed in the schema, so
/// the screen's bindings can be checked against them).
pub const QUERIES: &[&str] = &[
    "object",
    "children",
    "site_totals",
    "history",
    "options",
    "site",
    "steps",
    "project",
    "elements",
    "readiness",
    "definitions",
    "show",
    "read",
    "element_properties",
    "read_property",
    "space",
    "grid",
    "programme.from_template",
    "programme.totals",
    "adjacency.score",
    "planning.conflicts",
    "grid.propose",
    "planning.snap",
    "planning.snap_move",
    "grid.start",
    "layout.check",
    "templates",
    "relations",
    "space_types",
];

/// The display data of a project (B0.5): flat arrays for the graphics card and their index.
#[derive(Debug, Clone, Default)]
pub struct DisplayData {
    /// x, y, z of every vertex, metres.
    pub positions: Vec<f32>,
    /// Three vertex indices per triangle.
    pub indices: Vec<u32>,
    /// x0, y0, z0, x1, y1, z1 of every line segment, metres.
    pub lines: Vec<f32>,
    /// `{"ok": DisplayIndex}` or the error JSON text.
    pub index: String,
}

/// The most history entries one `history` query returns.
pub const HISTORY_LIMIT: u64 = 1000;

/// An error as it crosses the boundary: its code, its message and, when there is one, the
/// module's own code (D-091 item 4) and the numbers behind the message (B0.18).
fn error_json(e: &ModelError) -> String {
    let mut error = json!({"code": e.code.as_str(), "message": e.message});
    if let Some(m) = e.module_code {
        error["module"] = json!(m);
    }
    // The numbers behind the message, in metres, so a screen can write them in the
    // project's units (B0.18, D-127 item 2).
    if let Some(d) = &e.detail {
        error["detail"] = d.clone();
    }
    model::canonical(&json!({ "error": error }))
}

/// The module code of a request that cannot be read (D-091 item 4).
pub const BAD_REQUEST: &str = "core.api.bad_request";

fn ok_json<T: Serialize>(answer: &T) -> String {
    match serde_json::to_value(answer) {
        Ok(v) => model::canonical(&json!({ "ok": v })),
        Err(e) => error_json(&ModelError::new(
            ErrorCode::InvalidArgument,
            format!("answer could not be written: {e}"),
        )),
    }
}

fn respond<T: Serialize>(r: Result<T, ModelError>) -> String {
    match r {
        Ok(a) => ok_json(&a),
        Err(e) => error_json(&e),
    }
}

fn read<T: DeserializeOwned>(what: &str, text: &str) -> Result<T, ModelError> {
    serde_json::from_str(text).map_err(|e| {
        ModelError::new(ErrorCode::InvalidArgument, format!("{what}: {e}"))
            .with_module_code(BAD_REQUEST)
    })
}

/// The arguments of a question, read; a fault is a bad request.
fn read_args<T: DeserializeOwned>(name: &str, v: &Value) -> Result<T, ModelError> {
    serde_json::from_value(v.clone()).map_err(|e| {
        ModelError::new(ErrorCode::InvalidArgument, format!("{name}: {e}"))
            .with_module_code(BAD_REQUEST)
    })
}

/// The layout a planning question names: a level of the model, or one given in full.
fn layout_of(
    m: &model::Model,
    r: shapes::LayoutRef,
) -> Result<model::planning::LayoutIn, ModelError> {
    match r {
        shapes::LayoutRef::Level(id) => model::planning::LayoutIn::from_model(m, &id),
        shapes::LayoutRef::Given(l) => Ok(l),
    }
}

/// The grid a planning question names: a grid of the model, or one given in full.
fn grid_of(m: &model::Model, r: shapes::GridRef) -> Result<model::planning::GridIn, ModelError> {
    match r {
        shapes::GridRef::Grid(id) => model::planning::GridIn::from_model(m, &id),
        shapes::GridRef::Given(g) => Ok(g),
    }
}

fn applied(s: &Session, a: model::Applied) -> Result<ApplyAnswer, ModelError> {
    let (rows, removed) = register::rows(s, model::catalogue::catalogue(), &a.elements)?;
    Ok(ApplyAnswer {
        entry: a.entry,
        changed: a.changed,
        recomputed: a
            .recomputed
            .into_iter()
            .map(|(target, value)| Recomputed { target, value })
            .collect(),
        save_state_due: a.save_state_due,
        rows,
        removed,
    })
}

/// One open project option: a handle on the model.
#[derive(Debug, Clone)]
pub struct Project {
    session: Session,
    branches: Vec<OptionRecord>,
    opened: String,
}

impl Project {
    /// The programme a planning question names, or the project's own.
    fn programme(
        &self,
        given: Option<model::programme::Programme>,
    ) -> Result<model::programme::Programme, ModelError> {
        given
            .or_else(|| self.session.model().project.programme.clone())
            .ok_or_else(|| {
                ModelError::new(
                    ErrorCode::InvalidArgument,
                    "The project has no programme yet: choose a template or add rows first",
                )
                .with_module_code("core.planning.invalid_input")
            })
    }

    /// Opens a project option from an [`OpenRequest`]: its project and option, an optional
    /// saved state and the entries after it. The answer ([`OpenAnswer`]) is kept in
    /// [`Project::opened`]: the `upgrade` entries the caller must append, the last sequence
    /// and the state hash.
    ///
    /// # Errors
    ///
    /// The error JSON text when the request cannot be read or the history cannot be replayed.
    pub fn open(request: &str) -> Result<Self, String> {
        let open = || -> Result<(Session, OpenAnswer), ModelError> {
            let r: OpenRequest = read("open", request)?;
            let saved: Option<SavedState> = match r.saved_state {
                None => None,
                Some(v) => Some(serde_json::from_value(v).map_err(|e| {
                    ModelError::new(ErrorCode::InvalidArgument, format!("saved state: {e}"))
                })?),
            };
            let (session, upgrades) = Session::open(r.project, r.option, saved, r.entries)?;
            let answer = OpenAnswer {
                upgrades,
                sequence: session.sequence(),
                state_hash: session.state_hash(),
            };
            Ok((session, answer))
        };
        match open() {
            Ok((session, answer)) => Ok(Self {
                session,
                branches: Vec::new(),
                opened: ok_json(&answer),
            }),
            Err(e) => Err(error_json(&e)),
        }
    }

    /// The answer to the `open` call, as JSON text.
    #[must_use]
    pub fn opened(&self) -> String {
        self.opened.clone()
    }

    /// Applies one command, from an [`ApplyRequest`]. Answer: [`ApplyAnswer`].
    pub fn apply(&mut self, request: &str) -> String {
        let r = read::<ApplyRequest>("apply", request)
            .and_then(|r| self.session.apply(r.command, r.author, r.time));
        respond(r.and_then(|a| applied(&self.session, a)))
    }

    /// Undoes the last command still in effect, from a [`StepRequest`]. Answer: [`ApplyAnswer`].
    pub fn undo(&mut self, request: &str) -> String {
        let r =
            read::<StepRequest>("undo", request).and_then(|r| self.session.undo(r.author, r.time));
        respond(r.and_then(|a| applied(&self.session, a)))
    }

    /// Redoes the last undone command, from a [`StepRequest`]. Answer: [`ApplyAnswer`].
    pub fn redo(&mut self, request: &str) -> String {
        let r =
            read::<StepRequest>("redo", request).and_then(|r| self.session.redo(r.author, r.time));
        respond(r.and_then(|a| applied(&self.session, a)))
    }

    /// Answers a named question, from a [`QueryRequest`]: `object`, `children`,
    /// `site_totals`, `history`, `options`, `site` (the location and the plot's outline),
    /// `steps` (the entries undo and redo would act on) or `project` (name, units, number
    /// format); and for planning (B0.12) `space`, `grid`, `programme.from_template`,
    /// `programme.totals`, `adjacency.score`, `planning.conflicts`, `grid.propose`,
    /// `planning.snap`, `planning.snap_move` (B0.18), `grid.start` (B0.18), `layout.check`,
    /// `templates`, `relations` and `space_types` (B0.18), which compute and never change the
    /// model.
    /// Short answers only, never geometry in bulk.
    pub fn query(&self, request: &str) -> String {
        let answer = || -> Result<Value, ModelError> {
            let r: QueryRequest = read("query", request)?;
            let args = if r.args.is_null() {
                json!({})
            } else {
                r.args.clone()
            };
            let to = |v: Result<Value, serde_json::Error>| {
                v.map_err(|e| ModelError::new(ErrorCode::InvalidArgument, format!("answer: {e}")))
            };
            let parse = |v: &Value| -> Result<IdArgs, ModelError> { read_args(&r.name, v) };
            match r.name.as_str() {
                "object" => {
                    let id = parse(&args)?.id;
                    let m = self.session.model();
                    let key = model::Id::parse(&id)?;
                    let o = m.objects.get(&key).ok_or_else(|| {
                        ModelError::new(ErrorCode::UnknownIdentity, format!("no object {id}"))
                    })?;
                    let info = self.session.object(&id).ok_or_else(|| {
                        ModelError::new(ErrorCode::UnknownIdentity, format!("no object {id}"))
                    })?;
                    to(serde_json::to_value(ObjectAnswer {
                        id: info.id,
                        kind: info.kind,
                        parent: info.parent,
                        parameters: serde_json::to_value(o).map_err(|e| {
                            ModelError::new(ErrorCode::InvalidArgument, format!("object {id}: {e}"))
                        })?,
                        values: self.session.values(&id).into_iter().collect(),
                    }))
                }
                "children" => {
                    let id = parse(&args)?.id;
                    if id != model::SITE && self.session.object(&id).is_none() {
                        return Err(ModelError::new(
                            ErrorCode::UnknownIdentity,
                            format!("no object {id}"),
                        ));
                    }
                    let kids: Vec<ChildInfo> = self
                        .session
                        .objects()
                        .into_iter()
                        .filter(|o| o.parent == id)
                        .map(|o| ChildInfo {
                            id: o.id,
                            kind: o.kind,
                            shape: o.shape,
                        })
                        .collect();
                    to(serde_json::to_value(kids))
                }
                // The site's location and plot as stored ([`model::SiteInfo`]), so a reopened
                // project shows its pin and plot again; the north angle also in degrees.
                "site" => {
                    let site = &self.session.model().site;
                    to(serde_json::to_value(SiteAnswer {
                        location: site.location.map(|l| LocationAnswer {
                            latitude: l.latitude,
                            longitude: l.longitude,
                            north_angle: l.north_angle,
                            north_angle_deg: l.north_angle.to_degrees(),
                        }),
                        plot: site.plot.clone(),
                    }))
                }
                // The site's derived values, and the footprint they imply: the area the
                // counted objects cover on the plot, coverage × plot area (B0.5 Figures). It
                // is worked out here, not stored, so the model and its state hash are as before.
                "site_totals" => {
                    let mut totals = self
                        .session
                        .values(model::SITE)
                        .into_iter()
                        .collect::<std::collections::BTreeMap<_, _>>();
                    if let (Some(c), Some(a)) =
                        (totals.get("ground_coverage"), totals.get("plot_area"))
                    {
                        let footprint = c * a;
                        totals.insert("footprint_area".into(), footprint);
                    }
                    to(serde_json::to_value(totals))
                }
                "history" => {
                    let h: HistoryArgs = read_args("history", &args)?;
                    let limit = h.limit.unwrap_or(100).min(HISTORY_LIMIT);
                    let from = h.from.unwrap_or(1);
                    let list: Vec<&model::Entry> = self
                        .session
                        .history()
                        .iter()
                        .filter(|e| e.sequence >= from)
                        .take(usize::try_from(limit).unwrap_or(usize::MAX))
                        .collect();
                    to(serde_json::to_value(list))
                }
                // The command entries undo and redo would act on now (B0.5 review: the
                // server applies an undo or a redo only if it acts on the entry named).
                "steps" => to(serde_json::to_value(StepsAnswer {
                    undo: self.session.undo_target(),
                    redo: self.session.redo_target(),
                })),
                // Register rows of every element, or of one kind, or of those with a question
                // open (B0.11, D-091).
                "elements" => {
                    let a: shapes::ElementsArgs = read_args("elements", &args)?;
                    let rows = register::all(&self.session, model::catalogue::catalogue())?
                        .into_iter()
                        .filter(|r| a.kind.as_ref().is_none_or(|k| &r.kind == k))
                        .filter(|r| !a.needs_input || !r.missing.is_empty())
                        .collect::<Vec<_>>();
                    to(serde_json::to_value(rows))
                }
                // Levels and questions of one element or of all (B0.11 module B2).
                "readiness" => {
                    let a: shapes::ReadinessArgs = read_args("readiness", &args)?;
                    let list = model::lod::readiness(
                        &self.session,
                        model::catalogue::catalogue(),
                        a.element.as_deref(),
                    )?;
                    to(serde_json::to_value(list))
                }
                // The Properties panel's questions (B0.11 D1, D-097): values shown and text
                // read in the project's units, through `core.units`.
                "show" => {
                    let a: shapes::ShowArgs = read_args("show", &args)?;
                    let u = self.session.unit_choice();
                    let texts = a
                        .values
                        .iter()
                        .map(|v| model::show(v.value, v.quantity, v.context, &u))
                        .collect();
                    to(serde_json::to_value(shapes::ShowAnswer { texts }))
                }
                "read" => {
                    let a: shapes::ReadArgs = read_args("read", &args)?;
                    let value = units::parse(&a.text, a.quantity, &self.session.unit_choice())
                        .map_err(|e| {
                            ModelError::new(ErrorCode::InvalidArgument, e.message)
                                .with_module_code(e.code)
                        })?;
                    to(serde_json::to_value(crate::shapes::QuantityAnswer {
                        value,
                    }))
                }
                "element_properties" => {
                    let a: shapes::ElementArgs = read_args("element_properties", &args)?;
                    let (position, properties) = self.session.shown_properties(&a.element)?;
                    to(serde_json::to_value(shapes::ElementPropertiesAnswer {
                        position,
                        properties,
                    }))
                }
                "read_property" => {
                    let a: shapes::ReadPropertyArgs = read_args("read_property", &args)?;
                    let value = self.session.read_answer(&a.element, &a.property, &a.text)?;
                    to(serde_json::to_value(shapes::ValueAnswer { value }))
                }
                // The project's own property definitions, retired ones included (D-088).
                "definitions" => to(serde_json::to_value(&self.session.model().definitions)),
                // The project's name, units and number format, for showing numbers.
                "project" => to(serde_json::to_value(&self.session.model().project)),
                "options" => to(serde_json::to_value(OptionsAnswer {
                    option: self.session.option().clone(),
                    branches: self.branches.clone(),
                })),
                // B0.12: a space's area, floor height and colour, and a grid's lines, worked
                // out by the core for the screens to draw.
                "space" => {
                    let id = model::Id::parse(&parse(&args)?.id)?;
                    to(serde_json::to_value(self.session.model().space_info(&id)?))
                }
                "grid" => {
                    let id = model::Id::parse(&parse(&args)?.id)?;
                    let m = self.session.model();
                    let bays = m.grid_bays(&id)?;
                    to(serde_json::to_value(shapes::GridAnswer {
                        lines: m.grid_lines(&id)?,
                        across: bays.across,
                        along: bays.along,
                    }))
                }
                // B0.12 module `core.planning`: read-outs, computed and never stored.
                // The standard templates, for the template picker.
                "templates" => {
                    let set = model::templates::standard();
                    let list: Vec<shapes::TemplateInfo> = set
                        .ids()
                        .filter_map(|id| set.get(id))
                        .map(|t| shapes::TemplateInfo {
                            template: t.template.clone(),
                            label: t.label.clone(),
                            project_type: t.project_type.clone(),
                            grid_range: t.grid_range,
                            about: t.about.clone(),
                        })
                        .collect();
                    to(serde_json::to_value(list))
                }
                // B0.18 T10 (R13): every space type of the library, by label, for "Add room".
                "space_types" => {
                    let mut list: Vec<shapes::SpaceTypeInfo> = model::catalogue::catalogue()
                        .spaces
                        .types
                        .iter()
                        .map(|t| shapes::SpaceTypeInfo {
                            space_type: t.id.clone(),
                            label: t.label.clone(),
                        })
                        .collect();
                    list.sort_by(|a, b| a.label.cmp(&b.label));
                    to(serde_json::to_value(list))
                }
                // The relationships between space types: the library's, with the project's
                // changes over them, for the Adjacency matrix.
                "relations" => to(serde_json::to_value(model::programme::relations(
                    self.session.model(),
                ))),
                "programme.from_template" => {
                    let a: shapes::FromTemplateArgs = read_args(&r.name, &args)?;
                    to(serde_json::to_value(model::planning::from_template(
                        &a.template,
                        a.copies,
                    )?))
                }
                "programme.totals" => {
                    let a: shapes::TotalsArgs = read_args(&r.name, &args)?;
                    let p = self.programme(a.programme)?;
                    to(serde_json::to_value(shapes::TotalsAnswer {
                        totals: model::planning::totals_placed(&p, self.session.model())?,
                        placed: model::planning::placed(self.session.model()),
                        placed_rows: model::planning::placed_rows(&p, self.session.model()),
                    }))
                }
                "adjacency.score" => {
                    let a: shapes::LayoutArgs = read_args(&r.name, &args)?;
                    let m = self.session.model();
                    let layout = layout_of(m, a.layout)?;
                    let rel = model::programme::relations(m);
                    to(serde_json::to_value(model::planning::adjacency_score(
                        &layout, &rel,
                    )?))
                }
                "layout.check" => {
                    let a: shapes::LayoutArgs = read_args(&r.name, &args)?;
                    let m = self.session.model();
                    let layout = layout_of(m, a.layout)?;
                    let rel = model::programme::relations(m);
                    to(serde_json::to_value(model::planning::layout_check(
                        &layout, &rel,
                    )?))
                }
                "planning.conflicts" => {
                    let a: shapes::ConflictsArgs = read_args(&r.name, &args)?;
                    let m = self.session.model();
                    to(serde_json::to_value(model::planning::conflicts(
                        &layout_of(m, a.layout)?,
                        &grid_of(m, a.grid)?,
                        a.wall,
                        a.column,
                    )?))
                }
                "grid.propose" => {
                    let a: shapes::ProposeArgs = read_args(&r.name, &args)?;
                    let p = self.programme(a.programme)?;
                    to(serde_json::to_value(model::planning::propose(
                        &p,
                        a.range,
                        a.footprint,
                        a.wall,
                    )?))
                }
                "planning.snap" => {
                    let a: shapes::SnapArgs = read_args(&r.name, &args)?;
                    let m = self.session.model();
                    to(serde_json::to_value(model::planning::snap(
                        &layout_of(m, a.layout)?,
                        &grid_of(m, a.grid)?,
                        a.axis,
                        a.at,
                        a.wall,
                        a.exclude.as_deref(),
                        a.room,
                    )?))
                }
                "planning.snap_move" => {
                    let a: shapes::SnapMoveArgs = read_args(&r.name, &args)?;
                    let m = self.session.model();
                    let level = model::Id::parse(&a.level)?;
                    let layout = model::planning::LayoutIn::from_model(m, &level)?;
                    let grid = model::planning::level_grid(m, &level)?;
                    let outline = model::planning::snap_move(
                        &layout,
                        grid.as_ref(),
                        &a.outline,
                        &a.handle,
                        a.wall,
                        a.exclude.as_deref(),
                    )?;
                    to(serde_json::to_value(shapes::SnapMoveAnswer { outline }))
                }
                "grid.start" => {
                    let a: shapes::GridStartArgs = read_args(&r.name, &args)?;
                    let m = self.session.model();
                    let block = model::Id::parse(&a.block)?;
                    let footprint = model::planning::block_footprint(m, &block)?;
                    let size = [a.across.iter().sum(), a.along.iter().sum()];
                    let turn = model::planning::block_grid_rotation(m, &block)?;
                    to(serde_json::to_value(model::planning::grid_start(
                        &footprint, a.at, size, turn,
                    )?))
                }
                other => Err(ModelError::new(
                    ErrorCode::InvalidArgument,
                    format!("no question named {other:?}; ask {}", QUERIES.join(", ")),
                )),
            }
        };
        respond(answer())
    }

    /// The display data of the present model, for the plan and 3D windows
    /// ([`DisplayData`], index [`shapes::DisplayIndex`]).
    #[must_use]
    pub fn display(&self) -> DisplayData {
        match tessellate::display(self.session.model()) {
            Ok(d) => {
                let index = shapes::DisplayIndex {
                    objects: d
                        .objects
                        .iter()
                        .map(|o| shapes::DisplayObjectAnswer {
                            id: o.id.clone(),
                            kind: o.kind.to_string(),
                            vertices: [o.vertices.start, o.vertices.count],
                            triangles: [o.triangles.start, o.triangles.count],
                            segments: [o.segments.start, o.segments.count],
                            base: o.base,
                            height: o.height,
                            floors: o.floors,
                        })
                        .collect(),
                };
                DisplayData {
                    positions: d.positions,
                    indices: d.indices,
                    lines: d.lines,
                    index: ok_json(&index),
                }
            }
            Err(e) => DisplayData {
                index: error_json(&e),
                ..DisplayData::default()
            },
        }
    }

    /// SHA-256 of the canonical form of the model, as 64 hex digits.
    #[must_use]
    pub fn state_hash(&self) -> String {
        self.session.state_hash()
    }

    /// A saved state of the present model. Answer: the saved state, opaque to the caller.
    #[must_use]
    pub fn save_state(&self) -> String {
        ok_json(&self.session.save_state())
    }

    /// A new option starting from the present state, from a [`BranchRequest`]. Answer:
    /// [`BranchAnswer`], with the new option's first saved state.
    pub fn branch(&mut self, request: &str) -> String {
        let r = read::<BranchRequest>("branch", request)
            .and_then(|r| self.session.branch(r.option, &r.name));
        match r {
            Ok((record, state)) => {
                self.branches.push(record.clone());
                match serde_json::to_value(&state) {
                    Ok(saved_state) => ok_json(&BranchAnswer {
                        option: record,
                        saved_state,
                    }),
                    Err(e) => error_json(&ModelError::new(
                        ErrorCode::InvalidArgument,
                        format!("saved state: {e}"),
                    )),
                }
            }
            Err(e) => error_json(&e),
        }
    }
}

/// Checks a catalogue's office and project layers over the standard built into the core
/// (B0.11 module C4, D-095), from a [`LayersRequest`]. Answer: [`LayersAnswer`], with each
/// layer refused and why; the layers below a refused one stay in use. Holds no project: the
/// server asks it before it stores a layer.
#[must_use]
pub fn check_layers(request: &str) -> String {
    let check = || -> Result<LayersAnswer, ModelError> {
        let r: LayersRequest = read("check_layers", request)?;
        let pair = |l: &Option<LayerText>| l.as_ref().map(|l| (l.file.clone(), l.text.clone()));
        let (office, project) = (pair(&r.office), pair(&r.project));
        let resolved = model::catalogue::resolve(
            model::catalogue::catalogue(),
            office.as_ref().map(|(f, t)| (f.as_str(), t.as_str())),
            project.as_ref().map(|(f, t)| (f.as_str(), t.as_str())),
        );
        Ok(LayersAnswer {
            catalogue_version: resolved.recorded_version,
            standard_version: resolved.standard_version,
            refused: resolved
                .refused
                .iter()
                .map(|e| LayerRefusal {
                    code: e.code().to_string(),
                    message: e.message.clone(),
                })
                .collect(),
            notes: resolved.notes,
        })
    };
    respond(check())
}

/// Runs a command script ([`ScriptRequest`], the form of `tests/model/script-500.json`) on an
/// empty model and answers with the step count and the state hash ([`ScriptAnswer`]). Used
/// by check V7 to compare the native, browser and Python builds.
#[must_use]
pub fn run_script(request: &str) -> String {
    let run = || -> Result<ScriptAnswer, ModelError> {
        let r: ScriptRequest = read("script", request)?;
        let id = |s: &str| model::Id::parse(s);
        let mut session = Session::new(
            id("0193d000000070008000000000000001")?,
            id("0193d000000070008000000000000002")?,
        );
        for (i, step) in r.steps.iter().enumerate() {
            let k = i64::try_from(i).unwrap_or(i64::MAX);
            let time = r.time_start.saturating_add(r.time_step.saturating_mul(k));
            let author = r.author.clone();
            let at =
                |e: ModelError| ModelError::new(e.code, format!("step {}: {}", i + 1, e.message));
            match step {
                ScriptStep::Apply { command } => {
                    session.apply(command.clone(), author, time).map_err(at)?
                }
                ScriptStep::Undo => session.undo(author, time).map_err(at)?,
                ScriptStep::Redo => session.redo(author, time).map_err(at)?,
            };
        }
        Ok(ScriptAnswer {
            steps: r.steps.len() as u64,
            state_hash: session.state_hash(),
        })
    };
    respond(run())
}
