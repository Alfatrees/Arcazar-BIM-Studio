//! The views of a project (B0.28 R1 to R3): the plans of its levels and of the whole site, an
//! elevation of each side of the plot, the sections a person or an agent added, and the 3D view.
//! All but the sections follow from the model: a level or a side that comes or goes brings or takes
//! its view. What is kept of them, names and settings, is in `kept`.

use crate::id::ObjectId;
use crate::kept::{ViewPlace, ViewSettings};
use crate::object::{Body, Model, Object, Parent, Role};
use crate::sides::sides;
use geom2d::math;
use serde::{Deserialize, Serialize};

/// What a view is.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "snake_case")]
pub enum ViewKind {
    /// Seen from above.
    Plan,
    /// Seen level from one side.
    Elevation,
    /// Cut by an upright plane, and what is behind it.
    Section,
    /// The whole model in space.
    Model,
}

/// A view of the project.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct View {
    /// What it is known by: `plan.site`, `plan.<level>`, `elevation.<number of the edge>`,
    /// `elevation.north` and so on, `3d`.
    pub key: String,
    /// Its kind.
    pub kind: ViewKind,
    /// Its name.
    pub name: String,
    /// The levels a plan shows: those of every element at one height.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub levels: Vec<ObjectId>,
    /// The height of a level's plan above the site datum, metres: two levels of different
    /// elements may have one name.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub up: Option<f64>,
    /// The way an elevation looks, radians, counter-clockwise from the model's x axis.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub looks: Option<f64>,
    /// The line of a section or of an added elevation, metres.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub line: Option<[[f64; 2]; 2]>,
    /// Whether a person or an agent added it: it can then be moved and deleted.
    #[serde(default)]
    pub added: bool,
    /// The name a person gave it, which `name` shows.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub own_name: Option<String>,
    /// Its settings.
    #[serde(default)]
    pub settings: ViewSettings,
}

/// How high a level stands above the site datum, metres; none for what is no level. One made
/// with its element says so itself; one added by hand counts from the base of its element.
#[must_use]
pub fn level_up(m: &Model, o: &Object) -> Option<f64> {
    let Body::Level {
        elevation, floor, ..
    } = o.body
    else {
        return None;
    };
    let base = match &o.parent {
        Parent::Object(b) if floor.is_none() => match m.objects.get(b).map(|b| &b.body) {
            Some(Body::Block { base_level, .. }) => *base_level,
            _ => 0.0,
        },
        _ => 0.0,
    };
    Some(base + elevation)
}

/// The levels of the model by height, the lowest first: height above the site datum, m, name,
/// and the level of each element there.
#[must_use]
pub fn levels(m: &Model) -> Vec<(f64, String, Vec<ObjectId>)> {
    let mut all: Vec<(f64, String, ObjectId)> = m
        .objects
        .iter()
        .filter_map(|(id, o)| match &o.body {
            Body::Level { name, .. } => Some((level_up(m, o)?, name.clone(), id.clone())),
            _ => None,
        })
        .collect();
    all.sort_by(|a, b| a.0.total_cmp(&b.0));
    let mut out: Vec<(f64, String, Vec<ObjectId>)> = Vec::new();
    for (up, name, id) in all {
        match out.last_mut() {
            Some(last) if geom2d::tolerance::same_length(last.0, up) => {
                if !last.1.split(", ").any(|n| n == name) {
                    last.1 = format!("{}, {name}", last.1);
                }
                last.2.push(id);
            }
            _ => out.push((up, name, vec![id])),
        }
    }
    out
}

/// The key of each plan, given the levels of each. What is kept belongs to one plan only: the one
/// with the level its key names, or, once that level is gone, the lowest one with another of the
/// levels it was kept for. Any other plan goes by its first level.
fn plan_keys(m: &Model, plans: &[(f64, String, Vec<ObjectId>)]) -> Vec<String> {
    let key = |id: &ObjectId| format!("plan.{}", id.as_str());
    let all = &m.project.views;
    let mut out: Vec<Option<String>> = plans
        .iter()
        .map(|(_, _, ids)| ids.iter().map(key).find(|k| all.contains_key(k)))
        .collect();
    let there: std::collections::BTreeSet<String> =
        plans.iter().flat_map(|p| p.2.iter().map(key)).collect();
    for (k, v) in all.iter().filter(|(k, _)| !there.contains(*k)) {
        let of = |ids: &[ObjectId]| v.levels.iter().any(|l| ids.contains(l));
        if let Some(i) = (0..plans.len()).find(|&i| out[i].is_none() && of(&plans[i].2)) {
            out[i] = Some(k.clone());
        }
    }
    out.into_iter()
        .zip(plans)
        .map(|(k, p)| k.unwrap_or_else(|| key(&p.2[0])))
        .collect()
}

/// The view with this key; a plan also by any of its levels, an elevation by any edge of its side.
#[must_use]
pub fn find(m: &Model, key: &str) -> Option<View> {
    let mut all = views(m);
    if let Some(i) = all.iter().position(|v| v.key == key) {
        return Some(all.swap_remove(i));
    }
    let level = key.strip_prefix("plan.");
    let edge = key
        .strip_prefix("elevation.")
        .and_then(|e| e.parse::<usize>().ok());
    let side = edge.and_then(|e| sides(m).sides.into_iter().find(|s| s.edges.contains(&e)));
    let of_side = |v: &View| {
        side.as_ref()
            .is_some_and(|s| s.edges.iter().any(|e| v.key == format!("elevation.{e}")))
    };
    all.into_iter()
        .find(|v| of_side(v) || v.levels.iter().any(|l| Some(l.as_str()) == level))
}

/// The views of the project, in the order a list shows them.
#[must_use]
pub fn views(m: &Model) -> Vec<View> {
    let view = |key: String, kind, name: String| View {
        key,
        kind,
        name,
        levels: Vec::new(),
        up: None,
        looks: None,
        line: None,
        added: false,
        own_name: None,
        settings: ViewSettings::default(),
    };
    let mut out = vec![view(
        "plan.site".into(),
        ViewKind::Plan,
        "Whole site".into(),
    )];
    let plans = levels(m);
    let keys = plan_keys(m, &plans);
    for ((up, name, ids), key) in plans.into_iter().zip(keys) {
        out.push(View {
            levels: ids,
            up: Some(up),
            ..view(key, ViewKind::Plan, name)
        });
    }
    let of = sides(m).sides;
    for s in &of {
        let role = match s.role {
            Some(Role::Front) => "Front elevation",
            Some(Role::Rear) => "Rear elevation",
            Some(Role::Side) => "Side elevation",
            None => "Elevation",
        };
        // By its edge and not by its letter, which moves with the front.
        let edge = s.edges.iter().map(|e| format!("elevation.{e}"));
        let kept = edge.clone().find(|k| m.project.views.contains_key(k));
        let key = kept.or_else(|| edge.clone().next()).unwrap_or_default();
        // The plot lies to the left of its side, so an elevation looks to the left of it.
        let [x, y] = s.along;
        out.push(View {
            looks: Some(math::atan2(x, -y)),
            ..view(key, ViewKind::Elevation, format!("{role} {}", s.letter))
        });
    }
    if of.is_empty() {
        let north = m.site.location.as_ref().map_or(0.0, |l| l.north_angle);
        // The north elevation is the face seen from the north, so it looks south.
        for (side, quarters) in [
            ("north", -1.0),
            ("east", 2.0),
            ("south", 1.0),
            ("west", 0.0),
        ] {
            let looks = north + std::f64::consts::FRAC_PI_2 * quarters;
            let (first, rest) = side.split_at(1);
            let name = format!("{}{rest} elevation", first.to_uppercase());
            out.push(View {
                looks: Some(looks),
                ..view(format!("elevation.{side}"), ViewKind::Elevation, name)
            });
        }
    }
    let mut added: Vec<View> = m
        .project
        .views
        .iter()
        .filter_map(|(key, v)| {
            let (kind, line) = match v.place.as_ref()? {
                ViewPlace::Section(line) => (ViewKind::Section, line),
                ViewPlace::Elevation(line) => (ViewKind::Elevation, line),
            };
            Some(View {
                line: Some(*line),
                added: true,
                ..view(key.clone(), kind, String::new())
            })
        })
        .collect();
    out.append(&mut added);
    out.push(view("3d".into(), ViewKind::Model, "Whole project".into()));
    for v in &mut out {
        if let Some(kept) = m.project.views.get(&v.key) {
            v.own_name.clone_from(&kept.name);
            if let Some(name) = &kept.name {
                v.name.clone_from(name);
            }
            v.settings = kept.settings.clone();
        }
    }
    out.sort_by_key(|v| v.kind as u8);
    // The project's own names follow the model, so one can come to be another view's: the later
    // one then shows a number.
    let mut taken = std::collections::BTreeSet::new();
    for v in &mut out {
        let base = v.name.clone();
        let mut n = 1;
        while !taken.insert(v.name.clone()) {
            n += 1;
            v.name = format!("{base} ({n})");
        }
    }
    out
}
