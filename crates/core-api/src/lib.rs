//! The single entry point of the core (D6). The browser, the Python server and the command
//! line reach the model only through this crate, and all three call it the same way:
//! every call takes JSON text and returns JSON text, `{"ok": <answer>}` or
//! `{"error": {"code": <code>, "message": <text>}}`. The shapes are in [`shapes`].
//!
//! Nothing here reads a clock, a file or the network: callers supply the time and the
//! saved state, and store what is returned.

mod annotations;
mod annotations_sheet;
mod audit;
pub mod bridge;
pub mod canvas;
pub mod coordinate;
mod governing;
mod look;
mod massing;
pub mod plot;
mod proposal;
pub mod quantity;
pub mod register;
pub mod report;
mod rule_questions;
#[cfg(feature = "schema")]
pub mod schema;
pub mod shapes;
mod table;
mod view_drawing;

pub use audit::audit;
pub use canvas::{angle, measure};
pub use coordinate::read_coordinate;
pub use model::rules::floors_at_most;
pub use plot::{
    close_traverse, north_angle, read_dxf, to_geo, to_local, translate_outline, traverse_bearings,
    traverse_sides_angles,
};
pub use quantity::{format_quantity, in_units, parse_quantity, read_quantity};
pub use table::{read_table, write_table};

use model::{ErrorCode, ModelError, OptionRecord, Session};
use serde::de::DeserializeOwned;
use serde::{Deserialize, Serialize};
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
    // B0.27: the sides of the plot, with their letters and roles.
    "site.sides",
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
    // B0.15: the programme beside the design, by row, department and storey.
    "programme.comparison",
    // B0.15: a table into proposed rows, what they would change, and the table to export.
    "programme.read_table",
    "programme.difference",
    "programme.table",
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
    "links",
    "fingerprints",
    "pin",
    "kind_definitions",
    // B0.8 module C: the report's figures and drawings (`report`).
    "report_data",
    "drawing",
    // B0.6 module D: the rule questions (`rule_questions::ON_PROJECT`).
    "rules.load",
    "rules.resolve",
    "rules.envelope",
    "rules.permissible",
    "rules.room_minimum",
    "rules.check",
    "rules.results",
    "rules.update_preview",
    // B0.20 module C: the rules that govern an element.
    "rules.governing",
    // B0.20 module D: every value of the attached sheet, row by row.
    "rules.table",
    // B0.21: the plan's labels (`annotations`).
    "annotations.plan",
    // B0.24: the text of the drawing, on the sheet at the project's scale (`annotations_sheet`).
    "annotations.sheet",
    // B0.7: equal elements inside the buildable shape (`massing`).
    "massing.propose",
    "massing.met",
    // B0.7 repairs: what a person should look at before keeping a design (`look`).
    "massing.look",
    // B0.27 R17: an agent's proposal as a ghost over the design (`proposal`).
    "proposal.shapes",
    "proposal.difference",
    // B0.28: the views of the project, and the drawing of an elevation or a section
    // (`view_drawing`).
    "views",
    "view.drawing",
    "view.plan",
    "layers",
];

/// The rule questions among [`QUERIES`], as the project routes them (B0.6 module D); a test
/// holds the two lists equal.
pub const RULES_ON_PROJECT: &[&str] = rule_questions::ON_PROJECT;

/// The names of the questions [`rules`] answers without a project (B0.6 module D).
pub const RULES_QUESTIONS: &[&str] = rule_questions::WITHOUT_PROJECT;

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

/// The saved format of the engine before B0.14, whose entries carry no `engine`.
const LAST_OLD_FORMAT: u32 = 3;

/// Refuses an open request whose entries were stored by the engine before B0.14 (R16): every
/// entry written since names its engine. An entry without one is of format 3 or older and
/// cannot be replayed as facts: it has no change set.
fn old_entries(request: &str) -> Result<(), ModelError> {
    let Ok(v) = serde_json::from_str::<Value>(request) else {
        return Ok(());
    };
    let old = v["entries"].as_array().is_some_and(|list| {
        list.iter()
            .any(|e| e.as_object().is_some_and(|o| !o.contains_key("engine")))
    });
    if old {
        return Err(ModelError::new(
            ErrorCode::UnsupportedFormatVersion,
            format!(
                "This project was saved in an older format ({LAST_OLD_FORMAT}) and cannot be \
                 opened. Make it again in this version"
            ),
        )
        .with_module_code("core.model.old_format"));
    }
    Ok(())
}

/// Puts the text behind each text reference (`{"text_id", "version"}`) of a command in its
/// place, as the command was sent. A reference whose text is not held is left as it is.
fn as_sent(value: &mut Value, texts: &model::Texts) {
    match value {
        Value::Object(o) => {
            let reference = (o.len() == 2)
                .then(|| serde_json::from_value::<model::TextRef>(Value::Object(o.clone())).ok())
                .flatten();
            if let Some(text) = reference.as_ref().and_then(|r| texts.text(r)) {
                *value = Value::String(text.to_string());
            } else {
                o.values_mut().for_each(|v| as_sent(v, texts));
            }
        }
        Value::Array(list) => list.iter_mut().for_each(|v| as_sent(v, texts)),
        _ => {}
    }
}

/// A refusal of a request that cannot be read.
fn bad_request(message: String) -> ModelError {
    ModelError::new(ErrorCode::InvalidArgument, message).with_module_code(BAD_REQUEST)
}

/// A node of the design graph from its text form (as `core_graph::Node` writes it).
fn node(text: &str) -> Result<core_graph::Node, ModelError> {
    use core_graph::Node;
    let bad = || {
        bad_request(format!(
            "no node {text:?}: write site, object:<id>, row:<n>, department:<unit>, grid_line:<grid>/<across|along>/<n>, entry:<n> or branch:<id>"
        ))
    };
    if text == "site" {
        return Ok(Node::Site);
    }
    let (kind, rest) = text.split_once(':').ok_or_else(bad)?;
    let number = |t: &str| t.parse::<u64>().map_err(|_| bad());
    match kind {
        "object" => Ok(Node::Object(
            model::ObjectId::parse(rest).map_err(|_| bad())?,
        )),
        "row" => Ok(Node::Row(u32::try_from(number(rest)?).map_err(|_| bad())?)),
        "department" if !rest.is_empty() => Ok(Node::Department(rest.to_string())),
        "entry" => Ok(Node::Entry(number(rest)?)),
        "branch" => Ok(Node::Branch(
            model::BranchId::parse(rest).map_err(|_| bad())?,
        )),
        "grid_line" => {
            let mut parts = rest.split('/');
            let (Some(grid), Some(axis), Some(index), None) =
                (parts.next(), parts.next(), parts.next(), parts.next())
            else {
                return Err(bad());
            };
            let axis = match axis {
                "across" => model::grid::Axis::Across,
                "along" => model::grid::Axis::Along,
                _ => return Err(bad()),
            };
            Ok(Node::GridLine {
                grid: model::ObjectId::parse(grid).map_err(|_| bad())?,
                axis,
                index: u32::try_from(number(index)?).map_err(|_| bad())?,
            })
        }
        _ => Err(bad()),
    }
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

/// The context of an apply request: author, time, and the client identity, base and group
/// when given.
fn context(r: ApplyRequest) -> model::Context {
    let mut c = model::Context::new(r.author, r.time);
    if let Some(id) = &r.client_id {
        c = c.client(id);
    }
    if let Some(b) = r.base {
        c = c.base(b.epoch, b.sequence);
    }
    if let Some(g) = &r.group {
        c = c.group(g);
    }
    c
}

fn applied(s: &Session, a: model::Applied) -> Result<ApplyAnswer, ModelError> {
    let (rows, removed) = register::rows(s, s.bundle().catalogue(), &a.elements)?;
    Ok(ApplyAnswer {
        entry: shapes::EntryOut {
            entry: a.entry,
            texts: a.texts.clone(),
            stacks: a.stacks.clone(),
        },
        changed: a.changed,
        recomputed: a
            .recomputed
            .into_iter()
            .map(|(target, value)| Recomputed { target, value })
            .collect(),
        save_state_due: a.save_state_due,
        rows,
        removed,
        stacks: a.stacks,
        texts: a.texts,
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
            old_entries(request)?;
            let r: OpenRequest = read("open", request)?;
            let o = bridge::opened(r.saved_state, r.entries, r.texts, r.stacks)?;
            // The bundle of the project's pin, as the server stores it (R40); the shipped one
            // for the tools and tests that keep no store (D-135).
            let bundle = bundle_of(r.bundle)?;
            // Checked whether or not a saved state is given, which `Session::open` checks too
            // (review of T11a).
            if let Some(pin) = r.pin.as_ref().filter(|p| *p != bundle.fingerprint()) {
                return Err(ModelError::new(
                    ErrorCode::InvalidArgument,
                    format!(
                        "This project is pinned to catalogue {} and was offered {}; it is \
                         never computed from another catalogue",
                        pin.get(..12).unwrap_or(pin),
                        bundle.fingerprint().get(..12).unwrap_or_default()
                    ),
                )
                .with_module_code("core.model.bundle_mismatch"));
            }
            let session = Session::open(model::Opening {
                project: r.project,
                branch: r.option,
                bundle,
                saved: o.saved,
                entries: o.entries,
                stacks: o.stacks,
                texts: o.texts,
            })?;
            let answer = OpenAnswer {
                upgrades: session.upgrades().to_vec(),
                sequence: session.sequence(),
                epoch: session.epoch(),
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
        let r = read::<ApplyRequest>("apply", request).and_then(|r| {
            let command = r.command.clone();
            core_graph::refuse_derived(&command)?;
            self.session.apply(command, &context(r))
        });
        respond(r.and_then(|a| applied(&self.session, a)))
    }

    /// Submits one command made on a base, from an [`ApplyRequest`] with its `base`, through
    /// `core.authority` (R4, R29): a command made on an older state that touches what has
    /// changed since is checked again if rebasable and otherwise refused with
    /// `core.authority.stale_base`, naming the change sets in its `detail`. Answer:
    /// [`ApplyAnswer`].
    pub fn submit(&mut self, request: &str) -> String {
        let r = read::<ApplyRequest>("submit", request).and_then(|r| {
            let command = r.command.clone();
            core_graph::refuse_derived(&command)?;
            let head = core_authority::Head {
                branch: self.session.option().clone(),
                epoch: self.session.epoch(),
                sequence: self.session.sequence(),
            };
            let done = core_authority::submit(&mut self.session, &head, command, &context(r))?;
            Ok(done.applied)
        });
        respond(r.and_then(|a| applied(&self.session, a)))
    }

    /// Undoes the last command still in effect, from a [`StepRequest`]. Answer: [`ApplyAnswer`].
    pub fn undo(&mut self, request: &str) -> String {
        let r = read::<StepRequest>("undo", request)
            .and_then(|r| self.session.undo(&model::Context::new(r.author, r.time)));
        respond(r.and_then(|a| applied(&self.session, a)))
    }

    /// Redoes the last undone command, from a [`StepRequest`]. Answer: [`ApplyAnswer`].
    pub fn redo(&mut self, request: &str) -> String {
        let r = read::<StepRequest>("redo", request)
            .and_then(|r| self.session.redo(&model::Context::new(r.author, r.time)));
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
                "site.sides" => to(serde_json::to_value(model::sides::sides(
                    self.session.model(),
                ))),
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
                    // B0.14: each command as it was sent, its text references read back,
                    // for the screens; the stored entries keep the references (R14).
                    let mut v = to(serde_json::to_value(list))?;
                    if let Some(entries) = v.as_array_mut() {
                        for e in entries {
                            if let Some(c) = e.get_mut("command") {
                                as_sent(c, self.session.texts());
                            }
                        }
                    }
                    Ok(v)
                }
                // What the project's catalogue is pinned to: its standard bundle, and its last
                // approved upgrade (catalogue version, layer versions, preview), if any
                // (B0.14, R11, D-135).
                "pin" => {
                    let _: shapes::StepsArgs = read_args("pin", &args)?;
                    // The saved state's pin keeps the standard bundle and its version; the last
                    // approved upgrade is the model's own record, in its history and stored
                    // fingerprint. This answer joins the two.
                    let pin = self.session.pin();
                    let last = self.session.model().project.upgrade.as_ref();
                    to(serde_json::to_value(shapes::PinAnswer {
                        standard: pin.standard.clone(),
                        catalogue_version: last.map_or_else(
                            || pin.catalogue_version.clone(),
                            |u| u.catalogue_version.clone(),
                        ),
                        office: last.and_then(|u| u.office),
                        project: last.and_then(|u| u.project),
                        preview: last.map(|u| u.preview.clone()),
                    }))
                }
                // The catalogue's definitions of the properties of the kinds the model has, by
                // identity, for the register to store (B0.14, R41). The project's own
                // definitions are not among them: `definitions` gives those, and the register
                // stores both (D-135 item 4).
                "kind_definitions" => {
                    let _: shapes::StepsArgs = read_args("kind_definitions", &args)?;
                    let m = self.session.model();
                    let mut kinds: std::collections::BTreeSet<&str> =
                        ["project", "site"].into_iter().collect();
                    kinds.extend(m.objects.values().map(|o| o.body.kind()));
                    let defs = self.session.bundle().catalogue().definitions_of(&kinds);
                    to(serde_json::to_value(defs))
                }
                // The command entries undo and redo would act on now (B0.5 review: the
                // server applies an undo or a redo only if it acts on the entry named). One
                // pair of stacks per branch, whoever made the change (D-134).
                "steps" => {
                    let _: shapes::StepsArgs = read_args("steps", &args)?;
                    let (undo, redo) = (self.session.undo_target(), self.session.redo_target());
                    to(serde_json::to_value(StepsAnswer { undo, redo }))
                }
                // Register rows of every element, or of one kind, or of those with a question
                // open (B0.11, D-091).
                "elements" => {
                    let a: shapes::ElementsArgs = read_args("elements", &args)?;
                    let rows = register::all(&self.session, self.session.bundle().catalogue())?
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
                        self.session.bundle().catalogue(),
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
                    let value = match a.quantity {
                        shapes::TypedAs::Plain(kind) => quantity::plain_number(&a.text, kind)?,
                        shapes::TypedAs::Quantity(q) => {
                            units::parse(&a.text, q, &self.session.unit_choice()).map_err(|e| {
                                ModelError::new(ErrorCode::InvalidArgument, e.message)
                                    .with_module_code(e.code)
                            })?
                        }
                    };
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
                    let set = self.session.bundle().templates();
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
                    let mut list: Vec<shapes::SpaceTypeInfo> = self
                        .session
                        .bundle()
                        .catalogue()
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
                        self.session.bundle(),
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
                "programme.comparison" => {
                    let a: model::planning::ComparisonArgs = read_args(&r.name, &args)?;
                    let p = self.programme(None)?;
                    let comparison = model::planning::comparison(&p, self.session.model(), &a)?;
                    let site = self.session.values(model::SITE);
                    let value = |key: &str| site.iter().find(|v| v.0 == key).map(|v| v.1);
                    let allowed = model::rules::results(self.session.model())
                        .ok()
                        .and_then(|r| r.check.far.base);
                    to(serde_json::to_value(shapes::ComparisonAnswer {
                        comparison,
                        ratio_used: value("far_achieved"),
                        ratio_allowed: value("plot_area")
                            .filter(|a| *a > geom2d::tolerance::AREA)
                            .and_then(|a| Some(allowed? / a)),
                    }))
                }
                "programme.read_table" => {
                    let a: model::planning::ReadTableArgs = read_args(&r.name, &args)?;
                    let units = self.session.unit_choice();
                    to(serde_json::to_value(model::planning::read_table(
                        self.session.model(),
                        units,
                        &a,
                    )?))
                }
                "programme.difference" => {
                    let a: shapes::DifferenceArgs = read_args(&r.name, &args)?;
                    to(serde_json::to_value(model::planning::difference(
                        self.session.model(),
                        &a.programme,
                    )))
                }
                "programme.table" => {
                    let p = self.programme(None)?;
                    to(serde_json::to_value(model::planning::table(
                        self.session.model().catalogue(),
                        &p,
                    )?))
                }
                "adjacency.score" => {
                    let a: shapes::LayoutArgs = read_args(&r.name, &args)?;
                    let m = self.session.model();
                    let layout = layout_of(m, a.layout)?;
                    let rel = model::programme::relations(m);
                    to(serde_json::to_value(model::planning::adjacency_score(
                        self.session.bundle().catalogue(),
                        &layout,
                        &rel,
                    )?))
                }
                "layout.check" => {
                    let a: shapes::LayoutArgs = read_args(&r.name, &args)?;
                    let m = self.session.model();
                    let layout = layout_of(m, a.layout)?;
                    let rel = model::programme::relations(m);
                    // B0.6: the room minimums of the attached sheet, the reference where it
                    // has none (R22; module C review, finding 3).
                    to(serde_json::to_value(model::planning::layout_check_with(
                        self.session.bundle().catalogue(),
                        &layout,
                        &rel,
                        &model::planning::minimums_of(m),
                    )?))
                }
                "planning.conflicts" => {
                    let a: shapes::ConflictsArgs = read_args(&r.name, &args)?;
                    let m = self.session.model();
                    to(serde_json::to_value(model::planning::conflicts(
                        self.session.bundle().catalogue(),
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
                        self.session.bundle().catalogue(),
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
                        self.session.bundle().catalogue(),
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
                        self.session.bundle().catalogue(),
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
                // B0.14: the design graph's links of one kind from one node, in their text
                // form. A graph is made for each question: its memo cannot cross threads,
                // and the Python binding moves the project between them.
                "links" => {
                    let a: shapes::LinksArgs = read_args(&r.name, &args)?;
                    let kind = core_graph::Link::ALL
                        .into_iter()
                        .find(|k| k.name() == a.kind)
                        .ok_or_else(|| {
                            let names: Vec<&str> =
                                core_graph::Link::ALL.iter().map(|k| k.name()).collect();
                            bad_request(format!(
                                "no link named {:?}; ask {}",
                                a.kind,
                                names.join(", ")
                            ))
                        })?;
                    let from = node(&a.from)?;
                    let to_nodes = core_graph::Graph::new().query(&self.session, kind, &from)?;
                    to(serde_json::to_value(
                        to_nodes.iter().map(ToString::to_string).collect::<Vec<_>>(),
                    ))
                }
                // B0.14 (D-133): the stored-state fingerprint, and the result fingerprint
                // combined from the model's computed values and the graph's computed links.
                "fingerprints" => {
                    let s = &self.session;
                    let both = serde_json::json!({
                        "graph": core_graph::graph_fingerprint(s),
                        "values": s.result_values_fingerprint(),
                    });
                    to(serde_json::to_value(shapes::Fingerprints {
                        stored: s.stored_fingerprint(),
                        result: model::sha256_hex(&model::canonical(&both)),
                    }))
                }
                "report_data" => {
                    let a: report::ReportArgs = read_args("report_data", &args)?;
                    to(serde_json::to_value(report::report_data(
                        &self.session,
                        &a,
                    )?))
                }
                "drawing" => {
                    let a: report::DrawingArgs = read_args("drawing", &args)?;
                    to(serde_json::to_value(report::drawing(&self.session, &a)?))
                }
                "annotations.sheet" => {
                    let a: annotations_sheet::SheetTextArgs =
                        read_args("annotations.sheet", &args)?;
                    to(serde_json::to_value(annotations_sheet::sheet(
                        &self.session,
                        &a,
                    )?))
                }
                "annotations.plan" => {
                    let a: annotations::PlanLabelsArgs = read_args("annotations.plan", &args)?;
                    to(serde_json::to_value(annotations::plan(&self.session, &a)?))
                }
                "massing.met" => {
                    let a: massing::MetArgs = read_args("massing.met", &args)?;
                    to(serde_json::to_value(massing::met(&self.session, &a)?))
                }
                "massing.look" => to(serde_json::to_value(look::look(&self.session))),
                "views" => to(serde_json::to_value(model::views::views(
                    self.session.model(),
                ))),
                "layers" => to(serde_json::to_value(model::kept::layers(
                    self.session.model(),
                ))),
                "view.drawing" => {
                    let a: view_drawing::ViewDrawingArgs = read_args("view.drawing", &args)?;
                    to(serde_json::to_value(view_drawing::view_drawing(
                        &self.session,
                        &a,
                    )?))
                }
                "view.plan" => {
                    let a: view_drawing::ViewPlanArgs = read_args("view.plan", &args)?;
                    to(serde_json::to_value(view_drawing::view_plan(
                        self.session.model(),
                        &a,
                    )?))
                }
                "proposal.shapes" => to(serde_json::to_value(proposal::shapes(&self.session)?)),
                "proposal.difference" => {
                    let a: proposal::ProposalDifferenceArgs =
                        read_args("proposal.difference", &args)?;
                    to(serde_json::to_value(proposal::difference(
                        &self.session,
                        a,
                    )?))
                }
                "massing.propose" => {
                    let a: massing::MassingArgs = read_args("massing.propose", &args)?;
                    to(serde_json::to_value(massing::propose(&self.session, &a)?))
                }
                "rules.governing" => {
                    let id = parse(&args)?.id;
                    if id != model::SITE && self.session.object(&id).is_none() {
                        return Err(ModelError::new(
                            ErrorCode::UnknownIdentity,
                            format!("no object {id}"),
                        ));
                    }
                    let found = governing::governing(&self.session, &id);
                    to(serde_json::to_value(
                        found.map_err(|e| model::rules::model_error(&e))?,
                    ))
                }
                "rules.update_preview" => rule_questions::update_preview(&self.session, &args),
                "rules.table" => {
                    let _: rule_questions::NoArgs = read_args("rules.table", &args)?;
                    let found = governing::attached_table(&self.session);
                    to(serde_json::to_value(
                        found.map_err(|e| model::rules::model_error(&e))?,
                    ))
                }
                name if name.starts_with("rules.") => {
                    rule_questions::answer(name, &args, Some(self.session.model()))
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
        respond(bridge::save_state(&self.session))
    }

    /// A new option starting from the present state, from a [`BranchRequest`]. Answer:
    /// [`BranchAnswer`], with the new option's first saved state.
    pub fn branch(&mut self, request: &str) -> String {
        let r = read::<BranchRequest>("branch", request)
            .and_then(|r| self.session.branch(r.option, &r.name));
        match r {
            Ok((record, state)) => {
                self.branches.push(record.clone());
                // A new option starts with no undo steps.
                match bridge::saved_out(&state, self.session.texts(), &model::Stacks::default()) {
                    Ok(saved_state) => ok_json(&BranchAnswer {
                        option: record,
                        saved_state,
                    }),
                    Err(e) => error_json(&e),
                }
            }
            Err(e) => error_json(&e),
        }
    }
}

/// The engine version and the version of every command it writes (R18). Answer:
/// [`shapes::EngineAnswer`].
#[must_use]
pub fn engine() -> String {
    let registry = model::Registry::standard();
    let commands = model::COMMANDS
        .iter()
        .filter_map(|name| {
            registry
                .current_version(name)
                .map(|version| shapes::CommandVersion {
                    name: (*name).to_string(),
                    version,
                })
        })
        .collect();
    ok_json(&shapes::EngineAnswer {
        engine: model::ENGINE.to_string(),
        commands,
    })
}

/// A rule question asked without a project (B0.6 module D, R12), from a
/// [`shapes::QueryRequest`] whose name is one of [`RULES_QUESTIONS`]: `rules.load {text}`,
/// `rules.resolve {sheet, site, key}`, `rules.envelope {sheet, site}`, `rules.permissible
/// {sheet, site}`, `rules.room_minimum {sheet, minimum}`, `rules.check {sheet, site, blocks}`,
/// and for the rule language's test packs `rules.evaluate {pack, facts}` and
/// `rules.run_tests {pack}`, and `rules.place {places, latitude, longitude}` for the state and
/// authorities of a pin (B0.20). A sheet is the rule sheet (format 1) as JSON and is checked as
/// `core.rules` loads it. Answers are those of `core.rules`; errors carry its codes unchanged.
/// The server asks it to check a library sheet; the browser and Python give the same answers.
#[must_use]
pub fn rules(request: &str) -> String {
    respond(read::<QueryRequest>("rules", request).and_then(|r| {
        let args = if r.args.is_null() { json!({}) } else { r.args };
        rule_questions::answer(&r.name, &args, None)
    }))
}

/// The module code of a peer whose engine this one does not work with (R18).
pub const ENGINE_MISMATCH: &str = "core.api.engine_mismatch";

/// The major and minor numbers of an engine version `MAJOR.MINOR.PATCH`.
fn major_minor(version: &str) -> Option<(u64, u64)> {
    let mut parts = version.split('.');
    let n = |p: Option<&str>| p.and_then(|t| t.parse::<u64>().ok());
    let (major, minor, patch) = (n(parts.next()), n(parts.next()), n(parts.next()));
    match (major, minor, patch, parts.next()) {
        (Some(a), Some(b), Some(_), None) => Some((a, b)),
        _ => None,
    }
}

/// Whether this engine works with a peer's, from an [`shapes::AcceptsRequest`] (R18): the
/// same major and minor numbers (a patch changes nothing the two exchange). Answer: this
/// engine's version, as [`shapes::EngineAnswer`] without the commands; or
/// `core.api.engine_mismatch` "This page runs engine <peer> and the server <this>. Reload
/// the page".
///
/// The server calls it, with the engine the page names (from the page's [`engine`]); the page
/// shows the server's refusal. Called the other way round, the sentence would name the two
/// engines the wrong way round, so the page does not call it with the server's engine.
#[must_use]
pub fn accepts(request: &str) -> String {
    let check = || -> Result<Value, ModelError> {
        let r: shapes::AcceptsRequest = read("accepts", request)?;
        let peer = major_minor(&r.engine).ok_or_else(|| {
            bad_request(format!(
                "engine {:?} is not a version MAJOR.MINOR.PATCH",
                r.engine
            ))
        })?;
        if Some(peer) != major_minor(model::ENGINE) {
            return Err(ModelError::new(
                ErrorCode::InvalidArgument,
                format!(
                    "This page runs engine {} and the server {}. Reload the page",
                    r.engine,
                    model::ENGINE
                ),
            )
            .with_module_code(ENGINE_MISMATCH));
        }
        Ok(json!({ "engine": model::ENGINE }))
    };
    respond(check())
}

/// `params_hash`: the arguments of a command as sent, `{"args": ...}`.
#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
struct ParamsHashRequest {
    args: Value,
}

/// The parameter hash of a command's arguments as sent (R13): the SHA-256, 64 lower-case hex
/// digits, of their canonical text, exactly as an entry records it. The server asks it to
/// check a resend whose client id it stored before the saved state its model opened from
/// (B0.14 T12). Answer: `{"params_hash": "<hex>"}`; an unreadable request is
/// `core.api.bad_request`.
#[must_use]
pub fn params_hash(request: &str) -> String {
    respond(
        read::<ParamsHashRequest>("params_hash", request)
            .map(|r| json!({ "params_hash": model::sha256_hex(&model::canonical(&r.args)) })),
    )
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
        let standard = model::Bundle::standard();
        let resolved = model::catalogue::resolve(
            standard.catalogue(),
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

/// The bundle a request names, or the shipped one when it names none.
fn bundle_of(b: Option<shapes::BundleFiles>) -> Result<model::Bundle, ModelError> {
    b.map_or_else(
        || Ok(model::Bundle::standard()),
        |b| model::Bundle::from_files(b.files),
    )
}

/// The bundle built into this core, with its fingerprint, for the server to store in its file
/// store under that fingerprint when a project is made (B0.14, R40, D-135).
#[must_use]
pub fn standard_bundle() -> String {
    let b = model::Bundle::standard();
    respond(Ok(shapes::StandardBundle {
        fingerprint: b.fingerprint().to_string(),
        files: b.files().to_vec(),
    }))
}

/// The preview of a layer upgrade ([`shapes::PreviewRequest`]): every resolved value that
/// would change between the layers at the pinned versions and at the new ones, over the
/// project's bundle, and the fingerprint an approval names (B0.14, R33, D-135).
#[must_use]
pub fn preview_layers(request: &str) -> String {
    let preview = || -> Result<shapes::PreviewAnswer, ModelError> {
        let r: shapes::PreviewRequest = read("preview_layers", request)?;
        let bundle = bundle_of(r.bundle)?;
        fn pair(l: &Option<shapes::VersionedLayer>) -> Option<(&str, &str)> {
            l.as_ref().map(|l| (l.file.as_str(), l.text.as_str()))
        }
        let resolve = |v: &shapes::LayerVersions| {
            model::catalogue::resolve(bundle.catalogue(), pair(&v.office), pair(&v.project))
        };
        let (from, to) = (resolve(&r.from), resolve(&r.to));
        // A layer this core refuses would be measured as the layers below it: the preview
        // would list values going back, ready to approve (review of T11a). Refused instead.
        if let Some(e) = to.refused.first().or_else(|| from.refused.first()) {
            return Err(
                ModelError::new(ErrorCode::InvalidArgument, e.message.clone())
                    .with_module_code(e.code()),
            );
        }
        let changes: Vec<shapes::PreviewChange> =
            model::catalogue::changes(&from.catalogue, &to.catalogue)
                .into_iter()
                .map(|c| shapes::PreviewChange {
                    path: c.path,
                    old: c.old,
                    new: c.new,
                })
                .collect();
        let version = |l: &Option<shapes::VersionedLayer>| l.as_ref().map(|l| l.version);
        let whole = json!({
            "bundle": bundle.fingerprint(),
            "from": {"office": version(&r.from.office), "project": version(&r.from.project)},
            "to": {"office": version(&r.to.office), "project": version(&r.to.project)},
            "changes": changes,
            "catalogue_version": to.recorded_version,
        });
        Ok(shapes::PreviewAnswer {
            fingerprint: model::sha256_hex(&model::canonical(&whole)),
            changes,
            catalogue_version: to.recorded_version,
        })
    };
    respond(preview())
}

/// Runs a command script ([`ScriptRequest`], the form of `tests/model/script-500.json`) on an
/// empty model and answers with the step count and the state hash ([`ScriptAnswer`]). Used
/// by check V7 to compare the native, browser and Python builds.
#[must_use]
pub fn run_script(request: &str) -> String {
    let run = || -> Result<ScriptAnswer, ModelError> {
        let r: ScriptRequest = read("script", request)?;
        let mut session = Session::new(
            model::ProjectId::parse("0193d000000070008000000000000001")?,
            model::BranchId::parse("0193d000000070008000000000000002")?,
            model::Bundle::standard(),
        );
        for (i, step) in r.steps.iter().enumerate() {
            let k = i64::try_from(i).unwrap_or(i64::MAX);
            let time = r.time_start.saturating_add(r.time_step.saturating_mul(k));
            let ctx = model::Context::new(r.author.clone(), time);
            let at =
                |e: ModelError| ModelError::new(e.code, format!("step {}: {}", i + 1, e.message));
            match step {
                ScriptStep::Apply { command } => {
                    session.apply(command.clone(), &ctx).map_err(at)?
                }
                ScriptStep::Undo => session.undo(&ctx).map_err(at)?,
                ScriptStep::Redo => session.redo(&ctx).map_err(at)?,
            };
        }
        Ok(ScriptAnswer {
            steps: r.steps.len() as u64,
            state_hash: session.state_hash(),
        })
    };
    respond(run())
}
