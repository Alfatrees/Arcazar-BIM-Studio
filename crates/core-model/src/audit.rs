//! The core's part of the self-audit (B0.9, R17, R27, R28): a read-only look at a saved
//! state and the entries after it, as they are stored.
//!
//! Opening a branch refuses what is wrong, so it cannot say what is wrong. The audit applies
//! the stored facts without those refusals and runs each check by itself: one that fails, or
//! even panics, is reported and the others go on. It changes nothing; a repair it names is an
//! ordinary command, for a person to keep.

use std::collections::{BTreeMap, BTreeSet};
use std::panic::{AssertUnwindSafe, catch_unwind};

use core_rules::{Sheet, Status};
use geom2d::math::sqrt;
use serde::Serialize;
use serde_json::{Value, json};

use crate::bundle::Bundle;
use crate::canon::{canonical, sha256_hex};
use crate::change::Change;
use crate::command::{allowed_parents, numbers_ok};
use crate::entry::{Entry, EntryKind, RawCommand};
use crate::error::{ErrorCode, ModelError};
use crate::geom;
use crate::id::{BranchId, ObjectId, ProjectId};
use crate::links;
use crate::marks;
use crate::object::{Body, EdgeData, EntryMethod, Model, Object, Parent, PlotClosing, PlotEntry};
use crate::session::{Opening, Session, holds_text};
use crate::texts::{Book, Texts};

/// An earlier saved state with the entries up to the newest one.
#[derive(Debug, Clone, Default)]
pub struct Earlier {
    /// The state; none when the option has none before it.
    pub saved: Option<Value>,
    /// The entries after it, up to the newest saved state.
    pub entries: Vec<Value>,
}

/// What is audited: the branch as stored, and what it is compared with.
#[derive(Debug, Clone)]
pub struct AuditInput {
    /// The project.
    pub project: ProjectId,
    /// The branch.
    pub branch: BranchId,
    /// The bundle of the project's pin.
    pub bundle: Bundle,
    /// The newest saved state, as stored.
    pub saved: Option<Value>,
    /// The entries after it, as stored.
    pub entries: Vec<Value>,
    /// The texts behind the references.
    pub texts: Texts,
    /// The state before the newest one, to replay from.
    pub earlier: Option<Earlier>,
    /// Every sequence number stored for the branch.
    pub sequences: Option<Vec<u64>>,
    /// The branch's last sequence, as its own record says.
    pub last: u64,
    /// The library's copy of the attached sheet's version.
    pub library: Option<Sheet>,
    /// The elements to check one by one; all of them when none is given.
    pub scope: Option<BTreeSet<String>>,
}

/// One thing that is wrong.
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Finding {
    /// Where: `site`, `history`, `saved state N`, an element's identity or a rule's key.
    pub place: String,
    /// The element's name, when it has one.
    pub name: Option<String>,
    /// What should be, in words, metres and square metres.
    pub expected: String,
    /// What is.
    pub found: String,
    /// The change since which it is so, when known.
    pub since: Option<u64>,
    /// The command that puts it right, or partly right.
    pub command: Option<RawCommand>,
    /// True when the command puts it only partly right.
    pub partly: bool,
    /// What it would take, when no command puts it wholly right.
    pub needs: Option<String>,
}

/// How a check went.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum State {
    /// It ran.
    Done,
    /// It had nothing to work from: not a finding, and not a clean bill either.
    NotRun,
    /// It could not finish.
    Failed,
}

/// An error of one check.
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct CheckError {
    /// Always `core.model.check_failed`.
    pub code: String,
    /// In words.
    pub message: String,
}

/// The answer of one check.
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct CheckResult {
    /// The check.
    pub check: String,
    /// How it went.
    pub state: State,
    /// For a check not run: the check whose finding it waits for, or what was not given.
    pub waits_for: Option<String>,
    /// What it found.
    pub findings: Vec<Finding>,
    /// For a failed one: why.
    pub error: Option<CheckError>,
}

/// The audit's answer.
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Audit {
    /// The last change audited.
    pub sequence: u64,
    /// Every check, in the order they ran.
    pub checks: Vec<CheckResult>,
    /// How many objects each per-object check looked at.
    pub counts: BTreeMap<String, u64>,
    /// Whether the branch opens and its values can be worked out.
    pub opens: bool,
    /// The newest saved state as the history gives it, when the stored one differs.
    pub restored: Option<Value>,
}

/// A change set as read, with what is stored for it.
struct Fact {
    change: Change,
    stored: Value,
}

/// What a check looks at.
pub struct View<'a> {
    input: &'a AuditInput,
    model: &'a Model,
    /// The last change of each place, by `site`, `project` or identity.
    changed: &'a BTreeMap<String, u64>,
    facts: &'a [Fact],
    /// The objects to look at one by one.
    objects: Vec<(&'a ObjectId, &'a Object)>,
}

/// A check: its name and what it does.
#[derive(Clone, Copy)]
pub struct Check {
    id: &'static str,
    each: bool,
    run: fn(&View<'_>) -> Result<Vec<Finding>, ModelError>,
}

impl Check {
    /// A check of the whole project.
    #[must_use]
    pub const fn new(
        id: &'static str,
        run: fn(&View<'_>) -> Result<Vec<Finding>, ModelError>,
    ) -> Self {
        Self {
            id,
            each: false,
            run,
        }
    }

    const fn each(
        id: &'static str,
        run: fn(&View<'_>) -> Result<Vec<Finding>, ModelError>,
    ) -> Self {
        Self {
            id,
            each: true,
            run,
        }
    }
}

const GAPLESS: &str = "int.history_gapless";
const SNAPSHOT: &str = "int.snapshot_matches_replay";
const UNCHANGED: &str = "rule.verified_unchanged";

/// The checks of the history, then those of the model, in order (B0.9 section 8).
pub const CHECKS: &[Check] = &[
    Check::new(GAPLESS, |_| Ok(Vec::new())),
    Check::new(SNAPSHOT, |_| Ok(Vec::new())),
    Check::new("geo.plot_closed", plot_closed),
    Check::new("geo.plot_valid", plot_valid),
    Check::each("geo.footprint_valid", footprint_valid),
    Check::each("int.parent_exists", parent_exists),
    Check::each("int.children_valid", children_valid),
    Check::each("int.values_possible", values_possible),
    Check::each("int.no_computed_link", no_computed_link),
    Check::each("int.links_inside_project", links_inside_project),
    Check::new("rule.value_has_source", value_has_source),
    Check::new(UNCHANGED, verified_unchanged),
];

fn unreadable(sequence: u64, reason: impl std::fmt::Display) -> ModelError {
    ModelError::new(
        ErrorCode::InvalidArgument,
        format!("The saved state at sequence {sequence} cannot be read: {reason}."),
    )
    .with_module_code("core.model.unreadable_state")
}

/// Audits a branch with the standard checks.
///
/// # Errors
///
/// `core.model.unreadable_state` when the state or an entry cannot be read and nothing
/// before it gives it back.
pub fn audit(input: AuditInput) -> Result<Audit, ModelError> {
    audit_with(input, CHECKS)
}

/// Audits a branch with these checks.
///
/// # Errors
///
/// As [`audit`].
pub fn audit_with(input: AuditInput, checks: &[Check]) -> Result<Audit, ModelError> {
    let gap = gap(&input);
    let snapshot = snapshot(&input);
    let start = snapshot.restored.as_ref().or(input.saved.as_ref()).cloned();
    let mut raw = Raw::read(&input, start.as_ref())?;
    raw.replay(&input)?;

    // Every model check waits for the history: a gap after the newest saved state leaves no
    // present model, and a damaged state with nothing before it leaves none to trust.
    let waits = if raw.sequence < input.last {
        Some(GAPLESS)
    } else if !snapshot.findings.is_empty() && snapshot.restored.is_none() {
        Some(SNAPSHOT)
    } else {
        None
    };
    let view = View {
        input: &input,
        model: &raw.model,
        changed: &raw.changed,
        facts: &raw.facts,
        objects: objects(&input, &raw.model),
    };
    let mut results = Vec::with_capacity(checks.len());
    let mut counts = BTreeMap::new();
    for c in checks {
        let mut r = CheckResult {
            check: c.id.to_string(),
            state: State::Done,
            waits_for: None,
            findings: Vec::new(),
            error: None,
        };
        let not_run = |r: &mut CheckResult, why: &str| {
            r.state = State::NotRun;
            r.waits_for = Some(why.to_string());
        };
        if c.id == GAPLESS {
            match &gap {
                Some(g) => r.findings.clone_from(g),
                None => not_run(&mut r, "sequences"),
            }
        } else if c.id == SNAPSHOT {
            r.findings.clone_from(&snapshot.findings);
            if let Some(why) = &snapshot.not_run {
                not_run(&mut r, why);
            }
        } else if let Some(w) = waits {
            not_run(&mut r, w);
        } else if c.id == UNCHANGED && input.library.is_none() && attached(&raw.model).is_some() {
            not_run(&mut r, "library");
        } else {
            if c.each {
                counts.insert(c.id.to_string(), view.objects.len() as u64);
            }
            // A check only reads, so one that panics leaves nothing half done.
            let failed = |reason: String| CheckError {
                code: "core.model.check_failed".to_string(),
                message: format!("Check {} could not finish: {reason}.", c.id),
            };
            match catch_unwind(AssertUnwindSafe(|| (c.run)(&view))) {
                Ok(Ok(found)) => r.findings = found,
                Ok(Err(e)) => r.error = Some(failed(e.message)),
                Err(p) => {
                    let said = p
                        .downcast_ref::<&str>()
                        .map(ToString::to_string)
                        .or_else(|| p.downcast_ref::<String>().cloned());
                    r.error = Some(failed(said.unwrap_or_else(|| "it stopped".to_string())));
                }
            }
            if r.error.is_some() {
                r.state = State::Failed;
            }
        }
        results.push(r);
    }
    let opens = waits.is_none()
        && snapshot.findings.is_empty()
        && crate::derived::Derived::rebuild(&raw.model).is_ok();
    Ok(Audit {
        sequence: raw.sequence,
        checks: results,
        counts,
        opens,
        restored: snapshot.restored,
    })
}

// ---- the history ----

/// The changes missing from the branch, in one finding; none when the numbers were not given.
fn gap(input: &AuditInput) -> Option<Vec<Finding>> {
    let have: BTreeSet<u64> = input.sequences.as_ref()?.iter().copied().collect();
    let last = input.last.max(have.last().copied().unwrap_or(0));
    let missing: Vec<u64> = (1..=last).filter(|n| !have.contains(n)).collect();
    let Some(first) = missing.first().copied() else {
        return Some(Vec::new());
    };
    let shown: Vec<String> = missing.iter().take(5).map(u64::to_string).collect();
    let more = if missing.len() > 5 {
        format!(" and {} more", missing.len() - 5)
    } else {
        String::new()
    };
    Some(vec![Finding {
        place: "history".to_string(),
        name: None,
        expected: format!("Every change from 1 to {last}"),
        found: format!(
            "{} {}{more} missing",
            if missing.len() == 1 {
                "change"
            } else {
                "changes"
            },
            shown.join(", ")
        ),
        since: Some(first),
        command: None,
        partly: false,
        needs: Some(
            "The history cannot be made again from itself. The design as it was before the gap \
             can be opened as a new option. Closing the gap is a repair of the application itself"
                .to_string(),
        ),
    }])
}

#[derive(Default)]
struct Snapshot {
    findings: Vec<Finding>,
    not_run: Option<String>,
    restored: Option<Value>,
}

/// The newest saved state against the replay from the state before it, or, with nothing
/// before it, against its own fingerprint.
fn snapshot(input: &AuditInput) -> Snapshot {
    let mut out = Snapshot::default();
    let Some(stored) = &input.saved else {
        return out;
    };
    let sequence = |s: Option<&Value>| s.and_then(|s| s.get("sequence")).and_then(Value::as_u64);
    let finding = |n: u64, found: String, needs: Option<&str>| Finding {
        place: format!("saved state {n}"),
        name: None,
        expected: "The design as the history gives it".to_string(),
        found,
        since: Some(n),
        command: None,
        partly: false,
        needs: needs.map(str::to_string),
    };
    let Some(earlier) = &input.earlier else {
        let own = stored.get("fingerprint").and_then(Value::as_str);
        if stored.is_object() && own != Some(fingerprint(stored).as_str()) {
            out.findings.push(finding(
                sequence(Some(stored)).unwrap_or(0),
                "It is not what it was saved as".to_string(),
                Some("No saved state stands before it, so nothing can give it back"),
            ));
        }
        return out;
    };
    let mut entries = Vec::with_capacity(earlier.entries.len());
    for e in &earlier.entries {
        match serde_json::from_value::<Entry>(e.clone()) {
            Ok(e) => entries.push(e),
            Err(_) => {
                out.not_run = Some(GAPLESS.to_string());
                return out;
            }
        }
    }
    let saved = match earlier
        .saved
        .clone()
        .map(serde_json::from_value)
        .transpose()
    {
        Ok(s) => s,
        Err(_) => {
            out.not_run = Some("earlier".to_string());
            return out;
        }
    };
    let opened = Session::open(Opening {
        project: input.project.clone(),
        branch: input.branch.clone(),
        bundle: input.bundle.clone(),
        saved,
        entries,
        stacks: Default::default(),
        texts: input.texts.clone(),
    });
    let Ok(replayed) = opened.map(|s| json!(s.save_state())) else {
        // The entries between have a gap, or a change among them cannot be worked out.
        out.not_run = Some(GAPLESS.to_string());
        return out;
    };
    // Another version may write the same design in another way, and that is no damage.
    if stored.is_object() && stored["format"] != replayed["format"] {
        out.not_run = Some("another_version".to_string());
        return out;
    }
    if replayed != *stored {
        let n = sequence(Some(&replayed)).unwrap_or(0);
        let mut places = Vec::new();
        differences(stored, &replayed, &mut String::new(), &mut places);
        let found = if stored.is_object() {
            let said: Vec<String> = places.iter().map(|p| part(p, &replayed, input)).collect();
            format!("It differs in {}", said.join("; "))
        } else {
            "It cannot be read".to_string()
        };
        out.findings.push(finding(n, found, None));
        out.restored = Some(replayed);
    }
    out
}

/// A place of a stored state in words: `floors of House` for an element's own field.
fn part(path: &str, state: &Value, input: &AuditInput) -> String {
    let Some((id, field)) = path
        .strip_prefix("model/objects/")
        .and_then(|p| p.split_once('/'))
    else {
        return path.trim_start_matches("model/").replace('/', ", ");
    };
    let record = &state["model"]["objects"][id];
    let name = ["name", "label"]
        .iter()
        .find_map(|k| serde_json::from_value(record[k].clone()).ok())
        .and_then(|r| input.texts.text(&r));
    format!(
        "{} of {}",
        field.replace('/', ", ").replace('_', " "),
        name.unwrap_or(id)
    )
}

/// The first places where two values differ, at most five.
fn differences(a: &Value, b: &Value, at: &mut String, out: &mut Vec<String>) {
    if out.len() >= 5 || a == b {
        return;
    }
    let (Value::Object(x), Value::Object(y)) = (a, b) else {
        out.push(at.trim_start_matches('/').to_string());
        return;
    };
    let keys: BTreeSet<&String> = x.keys().chain(y.keys()).collect();
    for k in keys {
        let len = at.len();
        at.push('/');
        at.push_str(k);
        let none = Value::Null;
        differences(
            x.get(k).unwrap_or(&none),
            y.get(k).unwrap_or(&none),
            at,
            out,
        );
        at.truncate(len);
    }
}

/// The fingerprint of a stored state, worked out from the file alone: as
/// [`Session::stored_fingerprint`], whose stored form the file holds.
fn fingerprint(stored: &Value) -> String {
    let m = &stored["model"];
    let mut v = json!({
        "objects": m["objects"],
        "pin": stored["pin"],
        "project": m["project"],
        "site": m["site"],
    });
    if let Some(d) = m.get("definitions") {
        v["definitions"] = d.clone();
    }
    sha256_hex(&canonical(&v))
}

// ---- the model as stored ----

/// The model with every stored fact applied, whatever it says.
struct Raw {
    model: Model,
    book: Book,
    sequence: u64,
    changed: BTreeMap<String, u64>,
    facts: Vec<Fact>,
}

impl Raw {
    fn read(input: &AuditInput, saved: Option<&Value>) -> Result<Self, ModelError> {
        let mut raw = Self {
            model: Model {
                bundle: input.bundle.clone(),
                ..Model::default()
            },
            book: Book::new(input.texts.clone()),
            sequence: 0,
            changed: BTreeMap::new(),
            facts: Vec::new(),
        };
        let Some(saved) = saved else {
            // As a new branch starts, with its own defaults.
            raw.model = Session::new(
                input.project.clone(),
                input.branch.clone(),
                input.bundle.clone(),
            )
            .model()
            .clone();
            return Ok(raw);
        };
        let n = saved.get("sequence").and_then(Value::as_u64);
        let fail = |e: &dyn std::fmt::Display| unreadable(n.unwrap_or(0), e);
        let mut shown = saved
            .get("model")
            .cloned()
            .ok_or_else(|| fail(&"it holds no design"))?;
        raw.sequence = n.ok_or_else(|| fail(&"it has no sequence"))?;
        let stored = shown.clone();
        raw.book.show(&mut shown).map_err(|e| fail(&e.message))?;
        raw.model = serde_json::from_value(shown).map_err(|e| fail(&e))?;
        raw.model.bundle = input.bundle.clone();
        let m = &raw.model;
        raw.book.learn_model(&stored, &|p| holds_text(m, p));
        raw.changed = saved
            .get("changed")
            .cloned()
            .map(serde_json::from_value)
            .transpose()
            .map_err(|e| fail(&e))?
            .unwrap_or_default();
        if let Some(stored) = saved.get("property_changed") {
            let marks = marks::deserialize(stored.clone()).map_err(|e| fail(&e))?;
            marks::fill(&mut raw.changed, &marks);
        }
        Ok(raw)
    }

    /// Applies the entries in order, up to the first gap.
    fn replay(&mut self, input: &AuditInput) -> Result<(), ModelError> {
        for e in &input.entries {
            let next = self.sequence + 1;
            let e: Entry = serde_json::from_value(e.clone())
                .map_err(|x| unreadable(next, format!("change {next}: {x}")))?;
            if e.sequence != next {
                return Ok(());
            }
            if e.kind != EntryKind::Upgrade {
                let bad =
                    |x: &dyn std::fmt::Display| unreadable(next, format!("change {next}: {x}"));
                let mut shown = e.change.clone();
                self.book.show(&mut shown).map_err(|x| bad(&x.message))?;
                let change: Change = serde_json::from_value(shown).map_err(|x| bad(&x))?;
                change.apply(&mut self.model, true);
                let m = &self.model;
                self.book.learn_change(&e.change, &|p| holds_text(m, p));
                for place in change.changed() {
                    self.changed.insert(place, next);
                }
                self.facts.push(Fact {
                    change,
                    stored: e.change,
                });
            }
            self.sequence = next;
        }
        Ok(())
    }
}

/// The objects a check looks at one by one: all, or those in scope and those left under an
/// element in scope that is gone.
fn objects<'a>(input: &AuditInput, m: &'a Model) -> Vec<(&'a ObjectId, &'a Object)> {
    let Some(scope) = &input.scope else {
        return m.objects.iter().collect();
    };
    m.objects
        .iter()
        .filter(|(id, o)| {
            scope.contains(id.as_str())
                || matches!(&o.parent, Parent::Object(p)
                    if scope.contains(p.as_str()) && !m.objects.contains_key(p))
        })
        .collect()
}

fn attached(m: &Model) -> Option<&crate::rules::Attached> {
    m.project.rules.as_ref()?.attached.as_ref()
}

impl View<'_> {
    fn at(&self, place: &str) -> Finding {
        let name = ObjectId::parse(place)
            .ok()
            .and_then(|id| self.model.objects.get(&id))
            .and_then(|o| name(&o.body));
        Finding {
            place: place.to_string(),
            name,
            expected: String::new(),
            found: String::new(),
            since: self.changed.get(place).copied(),
            command: None,
            partly: false,
            needs: None,
        }
    }

    fn rule(&self, key: &str) -> Finding {
        Finding {
            since: self.changed.get("project").copied(),
            ..self.at(key)
        }
    }
}

fn name(b: &Body) -> Option<String> {
    match b {
        Body::Zone { name, .. }
        | Body::Block { name, .. }
        | Body::Level { name, .. }
        | Body::Space { name, .. }
        | Body::Grid { name, .. } => Some(name.clone()),
        Body::Sketch { label, .. } => Some(label.clone()),
    }
}

fn command(name: &str, args: Value) -> Option<RawCommand> {
    Some(RawCommand {
        name: name.to_string(),
        version: 1,
        args,
    })
}

/// A length in words, to the millimetre.
fn metres(v: f64) -> String {
    let text = format!("{v:.3}");
    format!("{} m", text.trim_end_matches('0').trim_end_matches('.'))
}

// ---- geometry ----

fn plot_closed(v: &View<'_>) -> Result<Vec<Finding>, ModelError> {
    let Some(p) = &v.model.site.plot else {
        return Ok(Vec::new());
    };
    let (corners, sides) = (p.outline.len(), p.edges.len());
    if corners == sides || corners < 2 {
        return Ok(Vec::new());
    }
    let mut f = v.at("site");
    f.expected = "A boundary whose last side returns to the first corner".to_string();
    if corners != sides + 1 {
        f.found = format!("{sides} sides for {corners} corners");
        f.needs = Some("Draw the boundary again".to_string());
        return Ok(vec![f]);
    }
    let (first, last) = (p.outline[0], p.outline[corners - 1]);
    let (dx, dy) = (first[0] - last[0], first[1] - last[1]);
    let gap = sqrt(dx * dx + dy * dy);
    f.found = format!(
        "The side from corner {corners} to corner 1 is missing: a gap of {}",
        metres(gap)
    );
    // The side added continues the one before it: the same role and the same road.
    let mut edges = p.edges.clone();
    let like = edges.last().copied();
    edges.extend(like);
    let entry = PlotEntry {
        misclosure: gap,
        closing: PlotClosing::StraightEdge,
        ..p.entry.unwrap_or(PlotEntry {
            method: EntryMethod::Trace,
            misclosure: 0.0,
            closing: PlotClosing::None,
            source_units: None,
            rotation: None,
        })
    };
    let mut outline = p.outline.clone();
    outline[corners - 1][2] = 0.0;
    let edges: Vec<EdgeData> = edges;
    f.command = command(
        "site.set_plot",
        json!({"outline": outline, "edges": edges, "entry": entry}),
    );
    Ok(vec![f])
}

fn plot_valid(v: &View<'_>) -> Result<Vec<Finding>, ModelError> {
    let Some(p) = &v.model.site.plot else {
        return Ok(Vec::new());
    };
    let Err(e) = geom::outline_shape(&p.outline) else {
        return Ok(Vec::new());
    };
    let mut f = v.at("site");
    f.expected = "A boundary that does not cross or touch itself".to_string();
    f.found = sides(&e.message);
    f.needs = Some("Draw the boundary again".to_string());
    Ok(vec![f])
}

/// The geometry layer counts edges from 0 and names its outline; a person counts sides from
/// 1. Anything else is passed on as it is.
fn sides(message: &str) -> String {
    let crossing = message
        .rsplit_once("edges ")
        .and_then(|(_, rest)| rest.strip_suffix(" cross or touch"))
        .and_then(|two| two.split_once(" and "))
        .and_then(|(a, b)| Some((a.parse::<usize>().ok()?, b.parse::<usize>().ok()?)));
    match crossing {
        Some((a, b)) => format!("Its sides {} and {} cross or touch", a + 1, b + 1),
        None => message.to_string(),
    }
}

fn footprint_valid(v: &View<'_>) -> Result<Vec<Finding>, ModelError> {
    Ok(v.objects
        .iter()
        .filter_map(|(id, o)| {
            let e = geom::object_shape(&o.body)?.err()?;
            let mut f = v.at(id.as_str());
            f.expected = "A shape with a width and a depth above 0 m, not crossing itself".into();
            f.found = sides(&e.message);
            f.needs = Some("Give the element its width and depth, or delete it".to_string());
            Some(f)
        })
        .collect())
}

// ---- integrity ----

/// Whether an object's own children rule applies: a level, a room or a grid cannot stand on
/// the site, so without its parent it has no place left.
fn is_part(o: &Object) -> bool {
    !allowed_parents(o.body.kind()).contains(&"site")
}

fn parent_exists(v: &View<'_>) -> Result<Vec<Finding>, ModelError> {
    Ok(v.objects
        .iter()
        .filter(|(_, o)| {
            matches!(&o.parent, Parent::Object(p) if !v.model.objects.contains_key(p))
                && !is_part(o)
        })
        .map(|(id, _)| {
            let mut f = v.at(id.as_str());
            f.expected = "A parent that is in the project".to_string();
            f.found = "Its parent does not exist".to_string();
            f.command = command(
                "object.reparent",
                json!({"id": id.as_str(), "parent": "site"}),
            );
            f
        })
        .collect())
}

fn children_valid(v: &View<'_>) -> Result<Vec<Finding>, ModelError> {
    let mut out = Vec::new();
    for (id, o) in &v.objects {
        let kind = o.body.kind();
        let parent = match &o.parent {
            Parent::Site => Some("site"),
            Parent::Object(p) => v.model.objects.get(p).map(|p| p.body.kind()),
        };
        if parent.is_some_and(|k| allowed_parents(kind).contains(&k))
            || (parent.is_none() && !is_part(o))
        {
            continue;
        }
        let mut f = v.at(id.as_str());
        f.expected = "Every part stands in an element that can hold it".to_string();
        if parent.is_none() {
            f.found = "It was left behind when its element was removed".to_string();
            f.command = command("object.delete", json!({"id": id.as_str()}));
        } else {
            f.found = "It stands in an element that cannot hold it".to_string();
            f.needs = Some("Delete it and draw it again in its place".to_string());
        }
        out.push(f);
    }
    Ok(out)
}

fn values_possible(v: &View<'_>) -> Result<Vec<Finding>, ModelError> {
    Ok(v.objects
        .iter()
        .filter_map(|(id, o)| {
            let e = numbers_ok(&o.body).err()?;
            let mut f = v.at(id.as_str());
            f.expected = "Figures that a building can have".to_string();
            f.found = e.message;
            let what = match &o.body {
                Body::Block { floors, .. } if *floors == 0 => "number of floors",
                _ => "right figure",
            };
            f.needs = Some(format!("Give the element its {what}"));
            Some(f)
        })
        .collect())
}

fn no_computed_link(v: &View<'_>) -> Result<Vec<Finding>, ModelError> {
    let mut out = Vec::new();
    for (id, _) in &v.objects {
        // The newest stored record of the object: in the last change that touched it, or in
        // the saved state.
        let from_change = v.facts.iter().rev().find_map(|f| {
            let i = f.change.objects.iter().position(|c| c.id == **id)?;
            f.stored.pointer(&format!("/objects/{i}/after"))
        });
        let record = from_change.or_else(|| {
            v.input
                .saved
                .as_ref()?
                .pointer(&format!("/model/objects/{}", id.as_str()))
        });
        let held: Vec<&str> = record
            .and_then(Value::as_object)
            .into_iter()
            .flat_map(|o| o.keys())
            .filter(|k| links::names_computed(k))
            .map(String::as_str)
            .collect();
        if held.is_empty() {
            continue;
        }
        let mut f = v.at(id.as_str());
        f.expected = "Relations between rooms are worked out, never stored".to_string();
        f.found = format!("Its record holds {}", held.join(", "));
        f.needs =
            Some("A repair of the application itself; the stored relation is not used".to_string());
        out.push(f);
    }
    Ok(out)
}

fn links_inside_project(v: &View<'_>) -> Result<Vec<Finding>, ModelError> {
    let mut out = Vec::new();
    for (id, o) in &v.objects {
        let Body::Space { aligned_to, .. } = &o.body else {
            continue;
        };
        // A grid that was here and was removed is no grid of another project.
        let foreign: BTreeSet<&str> = aligned_to
            .iter()
            .filter(|l| !v.model.used.contains(&l.grid.any()))
            .map(|l| l.grid.as_str())
            .collect();
        if foreign.is_empty() {
            continue;
        }
        let mut f = v.at(id.as_str());
        f.expected = "Links to elements of this project only".to_string();
        f.found = format!(
            "It is aligned to {}, which is not in this project",
            foreign.into_iter().collect::<Vec<_>>().join(", ")
        );
        f.needs = Some("A repair of the application itself".to_string());
        out.push(f);
    }
    Ok(out)
}

// ---- rules ----

fn value_has_source(v: &View<'_>) -> Result<Vec<Finding>, ModelError> {
    let Some(at) = attached(v.model) else {
        return Ok(Vec::new());
    };
    let linked: BTreeSet<&str> = at
        .sheet
        .header
        .sources
        .iter()
        .filter(|s| !s.url.trim().is_empty())
        .map(|s| s.id.as_str())
        .collect();
    let mut out = Vec::new();
    for r in &at.sheet.values {
        let mut lacks = Vec::new();
        if !linked.contains(r.source.as_str()) {
            lacks.push("a source with a link");
        }
        if r.clause.trim().is_empty() {
            lacks.push("a clause");
        }
        if lacks.is_empty() {
            continue;
        }
        let mut f = v.rule(&r.key);
        f.expected = "A source with a link, and the clause".to_string();
        f.found = format!("It lacks {}", lacks.join(" and "));
        f.needs = Some("A source, from research or from you".to_string());
        if r.status != Status::Unverified {
            f.command = command("rules.mark_unverified", json!({"key": r.key}));
            f.partly = true;
        }
        out.push(f);
    }
    Ok(out)
}

fn verified_unchanged(v: &View<'_>) -> Result<Vec<Finding>, ModelError> {
    let (Some(at), Some(library)) = (attached(v.model), &v.input.library) else {
        return Ok(Vec::new());
    };
    let mut out = Vec::new();
    for r in &at.sheet.values {
        // A value the designer corrected says so: it is `confirmed` and names them.
        if r.status == Status::Confirmed {
            continue;
        }
        let Some(own) = library.values.iter().find(|l| l.key == r.key) else {
            continue;
        };
        if r.same_figures(own) {
            continue;
        }
        let mut f = v.rule(&r.key);
        f.expected = figures(own);
        f.found = figures(r);
        f.command = command("rules.restore", json!({"key": r.key, "value": own}));
        out.push(f);
    }
    Ok(out)
}

/// A value's figure with its unit, or its table's.
fn figures(v: &core_rules::Value) -> String {
    let unit = match v.unit.as_str() {
        "m" => " m",
        "m2" => " m²",
        "INR/m2" => " ₹ per m²",
        _ => "",
    };
    let one = |a: &core_rules::Amount| format!("{}{unit}", json!(a));
    match (&v.value, &v.rows) {
        (Some(a), _) => one(a),
        (None, Some(rows)) => rows
            .iter()
            .map(|r| one(&r.value))
            .collect::<Vec<_>>()
            .join(", "),
        (None, None) => "no figure".to_string(),
    }
}
