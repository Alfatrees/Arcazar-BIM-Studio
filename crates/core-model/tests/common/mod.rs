//! Shared helpers for the B0.3 acceptance tests: fixture reading, running script steps,
//! the seed of random runs, and a generator of random valid commands drawn from the
//! present state of the model (specification 8.3).
#![allow(dead_code, clippy::disallowed_methods)]

use std::path::PathBuf;

use core_model::{
    AgentRunId, Author, BranchId, ModelError, PersonId, ProjectId, RawCommand, Session,
};
use geom2d::testkit::Rng;
use serde_json::{Value, json};

/// The project and option every test runs in.
pub fn project() -> ProjectId {
    ProjectId::parse("0193d000000070008000000000000001").unwrap()
}
pub fn option() -> BranchId {
    BranchId::parse("0193d000000070008000000000000002").unwrap()
}
pub fn author() -> Author {
    Author::person(PersonId::parse("0193d000000070008000000000000003").unwrap())
}

/// A fixture file of `tests/model/`.
pub fn fixture(name: &str) -> Value {
    let path = PathBuf::from(env!("CARGO_MANIFEST_DIR"))
        .join("../../tests/model")
        .join(name);
    let text = std::fs::read_to_string(&path).unwrap_or_else(|e| panic!("{}: {e}", path.display()));
    serde_json::from_str(&text).unwrap()
}

/// A raw command from its JSON form `{name, version, args}`. A drawn command may carry
/// `"agent": true` (see [`author_of`]); that mark is not part of the command.
pub fn raw(v: &Value) -> RawCommand {
    let mut v = v.clone();
    if let Some(o) = v.as_object_mut() {
        o.remove("agent");
    }
    serde_json::from_value(v).unwrap()
}

/// The test agent run, started by the test person.
pub fn agent() -> Author {
    Author::agent_run(
        AgentRunId::parse("0193d0000000700080000000000000aa").unwrap(),
        author().person,
    )
}

/// Who gives a drawn command: the agent run when it is marked `"agent": true`, otherwise
/// the test person.
pub fn author_of(c: &Value) -> Author {
    if c["agent"] == json!(true) {
        agent()
    } else {
        author()
    }
}

/// An empty model in the test project and option.
pub fn empty() -> Session {
    Session::new(project(), option(), core_model::Bundle::standard())
}

/// Runs one script step (`{op: apply, command}`, `{op: undo}` or `{op: redo}`) at `time`.
pub fn step(s: &mut Session, v: &Value, time: i64) -> Result<(), ModelError> {
    match v["op"].as_str().unwrap() {
        "apply" => s
            .apply(
                raw(&v["command"]),
                &core_model::Context::new(author(), time),
            )
            .map(|_| ()),
        "undo" => s
            .undo(&core_model::Context::new(author(), time))
            .map(|_| ()),
        "redo" => s
            .redo(&core_model::Context::new(author(), time))
            .map(|_| ()),
        other => panic!("unknown op {other}"),
    }
}

/// Applies a plain command (`{name, version, args}`), panicking with its error if refused.
pub fn apply(s: &mut Session, v: &Value, time: i64) {
    if let Err(e) = s.apply(raw(v), &core_model::Context::new(author(), time)) {
        panic!("command refused: {e}\n{v}");
    }
}

/// Each level of `s` that holds a room, as the planning checks read it, through
/// [`record_layout`].
pub fn record_levels(s: &Session) {
    let m = s.model();
    let rules = core_model::programme::relations(m);
    for (id, o) in &m.objects {
        if matches!(o.body, core_model::Body::Level { .. })
            && let Ok(l) = core_model::planning::LayoutIn::from_model(m, id)
            && !l.spaces.is_empty()
        {
            record_layout(&l, &rules);
        }
    }
}

/// A layout of the B0.12 planning tests, for `core.graph`'s check V14 (B0.14), kept in
/// `tests/planning/layouts/<test>-<hash>.json`, named by the test and its content. With
/// `RECORD_LAYOUTS=1` (`just record-layouts`) it is written; otherwise its file must be
/// there, so a planning test that changes a layout fails until the layouts are recorded
/// again.
pub fn record_layout(
    layout: &core_model::planning::LayoutIn,
    rules: &[core_model::programme::PairRule],
) {
    let test = std::thread::current()
        .name()
        .unwrap_or("test")
        .replace("::", "-");
    let body = json!({"layout": layout, "rules": rules});
    let hash = core_model::sha256_hex(&core_model::canonical(&body));
    let dir = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../../tests/planning/layouts");
    let file = dir.join(format!("{test}-{}.json", &hash[..12]));
    if std::env::var("RECORD_LAYOUTS").is_err() {
        assert!(
            file.exists(),
            "a planning layout is not recorded for core.graph's V14: run `just record-layouts`"
        );
        return;
    }
    std::fs::create_dir_all(&dir).unwrap();
    let text =
        serde_json::to_string_pretty(&json!({"test": test, "layout": layout, "rules": rules}))
            .unwrap();
    std::fs::write(file, text + "\n").unwrap();
}

/// The seed of a random test: `MODEL_SEED` if set, otherwise `default`. Printed.
pub fn seed(test: &str, default: u64) -> u64 {
    let seed = std::env::var("MODEL_SEED")
        .ok()
        .and_then(|s| s.parse().ok())
        .unwrap_or(default);
    println!("{test}: seed {seed} (replay with MODEL_SEED={seed})");
    seed
}

/// A fresh identity for a random test: never one the model has seen, since `n` only grows.
pub fn fresh(n: &mut u64) -> String {
    *n += 1;
    format!("0193e0000000700080{n:014x}")
}

fn r3(x: f64) -> f64 {
    (x * 1000.0).round() / 1000.0
}

fn ell(x: f64, y: f64, s: f64) -> Value {
    json!([
        [x, y, 0.0],
        [x + 2.0 * s, y, 0.0],
        [x + 2.0 * s, y + s, 0.0],
        [x + s, y + s, 0.0],
        [x + s, y + 2.0 * s, 0.0],
        [x, y + 2.0 * s, 0.0]
    ])
}

fn pick<'a, T>(rng: &mut Rng, v: &'a [T]) -> Option<&'a T> {
    if v.is_empty() {
        None
    } else {
        Some(&v[rng.int(0, v.len() - 1)])
    }
}

/// One random valid command, built from what the model holds now. `n` numbers new
/// identities. The plot is set first if the model has none.
pub fn random_command(rng: &mut Rng, s: &Session, n: &mut u64) -> Value {
    if !s.has_plot() {
        return json!({"name": "site.set_plot", "version": 1, "args": {
            "outline": [[0.0, 0.0, 0.0], [30.0, 0.0, 0.0], [30.0, 40.0, 0.0], [0.0, 40.0, 0.0]],
            "edges": [{"role": "front", "road_width": 12.0}, {"role": "side", "road_width": null},
                      {"role": "rear", "road_width": null}, {"role": "side", "road_width": null}]}});
    }
    // What stands on a locked layer cannot be changed (B0.28 R11): the next command unlocks it.
    if let Some(l) = s.model().project.locked_layers.first() {
        return json!({"name": "layer.lock", "version": 1, "args": {"layer": l, "locked": false}});
    }
    let objs = s.objects();
    let of = |k: &str| -> Vec<String> {
        objs.iter()
            .filter(|o| o.kind == k)
            .map(|o| o.id.clone())
            .collect()
    };
    let (zones, blocks, levels, sketches) = (of("zone"), of("block"), of("level"), of("sketch"));
    let movable: Vec<String> = blocks.iter().chain(sketches.iter()).cloned().collect();
    loop {
        let (x, y) = (r3(rng.range(-5.0, 35.0)), r3(rng.range(-5.0, 45.0)));
        let c = match rng.int(0, 38) {
            0 | 1 => {
                let mut parents = vec!["site".to_string(), "site".to_string()];
                parents.extend(blocks.iter().cloned());
                parents.extend(levels.iter().cloned());
                let parent = pick(rng, &parents).unwrap().clone();
                let floors = if rng.chance(0.5) {
                    json!(rng.int(1, 8))
                } else {
                    Value::Null
                };
                let fh = if floors.is_null() {
                    Value::Null
                } else {
                    json!(r3(rng.range(2.8, 4.0)))
                };
                let shape = match rng.int(0, 2) {
                    0 => {
                        json!({"box": {"centre": [x, y], "width": r3(rng.range(2.0, 12.0)), "depth": r3(rng.range(2.0, 12.0)), "rotation": r3(rng.range(-3.0, 3.0)), "floors": floors, "floor_height": fh}})
                    }
                    1 => json!({"bubble": {"centre": [x, y], "area": r3(rng.range(5.0, 100.0))}}),
                    _ => {
                        json!({"free": {"outline": ell(x, y, r3(rng.range(1.0, 5.0))), "floors": floors, "floor_height": fh}})
                    }
                };
                json!({"name": "sketch.add", "version": 1, "args": {"id": fresh(n), "parent": parent, "label": "s", "target_area": null, "shape": shape}})
            }
            2 => {
                let mut parents = vec!["site".to_string()];
                parents.extend(zones.iter().cloned());
                let parent = pick(rng, &parents).unwrap().clone();
                json!({"name": "block.add", "version": 1, "args": {"id": fresh(n), "parent": parent, "name": "b",
                    "footprint": {"box": {"centre": [x, y], "width": r3(rng.range(3.0, 15.0)), "depth": r3(rng.range(3.0, 15.0)), "rotation": r3(rng.range(-1.0, 1.0))}},
                    "floors": rng.int(1, 12), "floor_height": r3(rng.range(2.8, 4.0)), "base_level": 0.0}})
            }
            3 => {
                json!({"name": "zone.add", "version": 1, "args": {"id": fresh(n), "parent": "site", "name": "z", "use": "residential"}})
            }
            4 => match pick(rng, &blocks) {
                Some(b) => {
                    json!({"name": "level.add", "version": 1, "args": {"id": fresh(n), "parent": b, "name": "l", "elevation": r3(rng.range(0.0, 30.0))}})
                }
                None => continue,
            },
            5 => match pick(rng, &levels) {
                Some(l) => {
                    json!({"name": "space.add", "version": 1, "args": {"id": fresh(n), "parent": l, "name": "r", "target_area": r3(rng.range(5.0, 50.0))}})
                }
                None => continue,
            },
            6 | 7 => match pick(rng, &movable) {
                Some(i) => {
                    let o = objs.iter().find(|o| &o.id == i).unwrap();
                    let mv = json!([r3(rng.range(-2.0, 2.0)), r3(rng.range(-2.0, 2.0))]);
                    if o.shape.as_deref() == Some("box") && rng.chance(0.3) {
                        json!({"name": "object.transform", "version": 1, "args": {"id": i, "move": null, "rotate": null, "size": {"width": r3(rng.range(2.0, 12.0)), "depth": r3(rng.range(2.0, 12.0))}}})
                    } else if o.shape.as_deref() != Some("bubble") && rng.chance(0.3) {
                        json!({"name": "object.transform", "version": 1, "args": {"id": i, "move": null, "rotate": r3(rng.range(-1.0, 1.0)), "size": null}})
                    } else {
                        json!({"name": "object.transform", "version": 1, "args": {"id": i, "move": mv, "rotate": null, "size": null}})
                    }
                }
                None => continue,
            },
            8 => match pick(rng, &blocks) {
                Some(b) => {
                    json!({"name": "object.set_parameter", "version": 1, "args": {"id": b, "name": "floors", "value": rng.int(1, 15)}})
                }
                None => continue,
            },
            9 => {
                let ok: Vec<String> = objs
                    .iter()
                    .filter(|o| o.kind == "sketch" && o.parent == "site" && o.promotable)
                    .map(|o| o.id.clone())
                    .collect();
                match pick(rng, &ok) {
                    Some(i) => {
                        json!({"name": "sketch.promote", "version": 1, "args": {"id": i, "kind": "block"}})
                    }
                    None => continue,
                }
            }
            10 => {
                if objs.len() < 6 {
                    continue;
                }
                let ids: Vec<String> = objs.iter().map(|o| o.id.clone()).collect();
                json!({"name": "object.delete", "version": 1, "args": {"id": pick(rng, &ids).unwrap()}})
            }
            11 => {
                let free: Vec<String> = objs
                    .iter()
                    .filter(|o| o.shape.as_deref() == Some("free"))
                    .map(|o| o.id.clone())
                    .collect();
                match pick(rng, &free) {
                    Some(i) => {
                        json!({"name": "object.set_outline", "version": 1, "args": {"id": i, "outline": ell(x, y, r3(rng.range(1.0, 5.0)))}})
                    }
                    None => continue,
                }
            }
            13 => {
                let units = *pick(rng, &["m", "mm", "ft"]).unwrap();
                let grouping = *pick(rng, &["indian", "international"]).unwrap();
                json!({"name": "project.set_info", "version": 1, "args": {"name": format!("P{}", rng.int(0, 99)), "units": units,
                    "number_format": {"decimals": rng.int(0, 6), "grouping": grouping}}})
            }
            14 => {
                json!({"name": "site.set_location", "version": 1, "args": {"latitude": r3(rng.range(-89.0, 89.0)),
                    "longitude": r3(rng.range(-179.0, 179.0)), "north_angle": r3(rng.range(-3.0, 3.0))}})
            }
            15 => {
                let (w, d) = (r3(rng.range(20.0, 45.0)), r3(rng.range(25.0, 50.0)));
                json!({"name": "site.set_plot", "version": 1, "args": {
                    "outline": [[0.0, 0.0, 0.0], [w, 0.0, 0.0], [w, d, 0.0], [0.0, d, 0.0]],
                    "edges": [{"role": "front", "road_width": r3(rng.range(6.0, 20.0))}, {"role": "side", "road_width": null},
                              {"role": "rear", "road_width": null}, {"role": "side", "road_width": null}]}})
            }
            16 => {
                let Some(o) = pick(rng, &objs) else { continue };
                // Every parent the object's kind allows, other than its present one.
                let mut parents: Vec<String> = match o.kind.as_str() {
                    "zone" => vec!["site".to_string()],
                    "block" => std::iter::once("site".to_string())
                        .chain(zones.iter().cloned())
                        .collect(),
                    "level" => blocks.clone(),
                    "space" => levels.clone(),
                    "grid" => blocks.clone(),
                    _ => std::iter::once("site".to_string())
                        .chain(blocks.iter().cloned())
                        .chain(levels.iter().cloned())
                        .collect(),
                };
                parents.retain(|p| *p != o.parent);
                let Some(p) = pick(rng, &parents) else {
                    continue;
                };
                json!({"name": "object.reparent", "version": 1, "args": {"id": o.id, "parent": p}})
            }
            17 => {
                let Some(o) = pick(rng, &objs) else { continue };
                let (name, value) = match (o.kind.as_str(), rng.int(0, 2)) {
                    ("zone", 0) => ("name", json!("z2")),
                    ("zone", _) => ("use", json!("commercial")),
                    ("block", 0) => ("name", json!("b2")),
                    ("block", 1) => ("floor_height", json!(r3(rng.range(2.8, 4.0)))),
                    ("block", _) => ("base_level", json!(r3(rng.range(0.0, 3.0)))),
                    ("level", 0) => ("name", json!("l2")),
                    ("level", _) => ("elevation", json!(r3(rng.range(0.0, 30.0)))),
                    ("space", 0) => ("name", json!("r2")),
                    ("space", 1) => ("target_area", Value::Null),
                    ("space", _) => ("target_area", json!(r3(rng.range(5.0, 50.0)))),
                    ("grid", _) => ("name", json!("g2")),
                    (_, 0) => ("label", json!("s2")),
                    (_, 1) => ("target_area", json!(r3(rng.range(5.0, 80.0)))),
                    _ if o.shape.as_deref() == Some("bubble") => {
                        ("area", json!(r3(rng.range(5.0, 100.0))))
                    }
                    _ if rng.chance(0.5) => (
                        "floors",
                        if rng.chance(0.3) {
                            Value::Null
                        } else {
                            json!(rng.int(1, 8))
                        },
                    ),
                    _ => ("floor_height", json!(r3(rng.range(2.8, 4.0)))),
                };
                json!({"name": "object.set_parameter", "version": 1, "args": {"id": o.id, "name": name, "value": value}})
            }
            18 => {
                // B0.11: a property value, by a person or an agent run.
                let mut elements = vec!["project".to_string(), "site".to_string()];
                elements.extend(objs.iter().map(|o| o.id.clone()));
                let e = pick(rng, &elements).unwrap().clone();
                let kind = match e.as_str() {
                    "project" | "site" => e.clone(),
                    _ => objs.iter().find(|o| o.id == e).unwrap().kind.clone(),
                };
                let own: Vec<String> = s
                    .model()
                    .definitions
                    .iter()
                    .filter(|(_, d)| !d.retired && d.kinds.contains(&kind))
                    .map(|(id, _)| id.clone())
                    .collect();
                let (property, value) = match (kind.as_str(), rng.int(0, 2)) {
                    ("project", _) => (
                        "arc.project.client".to_string(),
                        json!(format!("C{}", rng.int(0, 9))),
                    ),
                    ("block", 0) => ("arc.fire_rating".to_string(), json!(rng.int(0, 480))),
                    ("block", 1) if !own.is_empty() => (
                        pick(rng, &own).unwrap().clone(),
                        json!(r3(rng.range(0.0, 10.0))),
                    ),
                    ("block", _) => ("arc.width".to_string(), json!(r3(rng.range(3.0, 15.0)))),
                    (_, 0) => ("arc.comments".to_string(), Value::Null),
                    _ => (
                        "arc.comments".to_string(),
                        json!(format!("note {}", rng.int(0, 99))),
                    ),
                };
                let free = objs
                    .iter()
                    .any(|o| o.id == e && o.shape.as_deref() == Some("free"));
                if property == "arc.width" && free {
                    continue;
                }
                json!({"name": "object.set_properties", "version": 1, "agent": rng.chance(0.5),
                    "args": {"lines": [{"element": e, "property": property, "value": value, "seen_at": s.sequence()}]}})
            }
            19 => {
                json!({"name": "property.define", "version": 1, "args": {"id": format!("prj.p{}", fresh(n)),
                    "label": "P", "type": "number", "min": 0.0, "max": 10.0, "kinds": ["block"]}})
            }
            20 => {
                let live: Vec<String> = s
                    .model()
                    .definitions
                    .iter()
                    .filter(|(_, d)| !d.retired)
                    .map(|(id, _)| id.clone())
                    .collect();
                match pick(rng, &live) {
                    Some(id) => {
                        json!({"name": "property.retire", "version": 1, "args": {"id": id}})
                    }
                    None => continue,
                }
            }
            21 => {
                let mut elements = vec!["project".to_string(), "site".to_string()];
                elements.extend(objs.iter().map(|o| o.id.clone()));
                let proposed: Vec<(String, String)> = elements
                    .iter()
                    .flat_map(|e| {
                        s.properties(e)
                            .unwrap()
                            .into_iter()
                            .filter(|r| r.given.as_ref().is_some_and(|g| g.proposed))
                            .map(move |r| (e.clone(), r.id))
                    })
                    .collect();
                match pick(rng, &proposed) {
                    Some((e, p)) => json!({"name": "property.confirm", "version": 1,
                        "args": {"lines": [{"element": e, "property": p}]}}),
                    None => continue,
                }
            }
            22 => {
                if rng.chance(0.5) || objs.is_empty() {
                    let m = *pick(rng, &["D1", "D2", "D3", "D4", "D5", "D6"]).unwrap();
                    json!({"name": "lod.set_target", "version": 1, "args": {"scope": "project", "level": m}})
                } else {
                    let o = pick(rng, &objs).unwrap();
                    if o.kind == "sketch" {
                        continue;
                    }
                    let l = *pick(rng, &["brief", "lod100", "lod200", "lod300", "lod350"]).unwrap();
                    json!({"name": "lod.set_target", "version": 1, "args": {"scope": o.id, "level": l}})
                }
            }
            // B0.12: the programme, the relationships, spaces with outlines and the grid.
            23 => {
                if rng.chance(0.2) {
                    json!({"name": "programme.set", "version": 1, "args": {"programme": null}})
                } else {
                    let rows: Vec<Value> = (0..rng.int(1, 4))
                        .map(|_| {
                            let t =
                                *pick(rng, &["bedroom", "kitchen", "living_room", "common_toilet"])
                                    .unwrap();
                            let size = if rng.chance(0.7) {
                                json!(*pick(rng, &["S", "M", "L"]).unwrap())
                            } else {
                                json!([r3(rng.range(1.5, 6.0)), r3(rng.range(1.5, 6.0))])
                            };
                            json!({"type": t, "count": rng.int(1, 4), "size": size})
                        })
                        .collect();
                    json!({"name": "programme.set", "version": 1, "args": {"programme": {
                        "circulation": r3(rng.range(0.0, 0.4)), "rows": rows}}})
                }
            }
            24 => {
                let types = ["kitchen", "dining", "bedroom", "passage", "utility"];
                let a = rng.int(0, types.len() - 1);
                let b = (a + rng.int(1, types.len() - 1)) % types.len();
                let relation = match rng.int(0, 5) {
                    0 => Value::Null,
                    1 => json!("adjacent"),
                    2 => json!("near"),
                    3 => json!("apart"),
                    4 => json!("not_from"),
                    _ => json!("none"),
                };
                json!({"name": "adjacency.set", "version": 1, "args": {"a": types[a], "b": types[b], "relation": relation}})
            }
            25 => match pick(rng, &levels) {
                Some(l) => {
                    let (w, d) = (r3(rng.range(1.5, 6.0)), r3(rng.range(1.5, 6.0)));
                    let t = *pick(rng, &["bedroom", "kitchen", "passage", "store"]).unwrap();
                    json!({"name": "space.place", "version": 1, "args": {"id": fresh(n), "level": l, "type": t,
                        "name": "p", "outline": [[x, y, 0.0], [x + w, y, 0.0], [x + w, y + d, 0.0], [x, y + d, 0.0]]}})
                }
                None => continue,
            },
            26 => {
                let shaped: Vec<String> = s
                    .model()
                    .objects
                    .iter()
                    .filter(|(_, o)| {
                        matches!(
                            o.body,
                            core_model::Body::Space {
                                outline: Some(_),
                                ..
                            }
                        )
                    })
                    .map(|(id, _)| id.as_str().to_string())
                    .collect();
                match pick(rng, &shaped) {
                    Some(i) => {
                        let (w, d) = (r3(rng.range(1.5, 6.0)), r3(rng.range(1.5, 6.0)));
                        json!({"name": "space.reshape", "version": 1, "args": {"id": i,
                            "outline": [[x, y, 0.0], [x + w, y, 0.0], [x + w, y + d, 0.0], [x, y + d, 0.0]]}})
                    }
                    None => continue,
                }
            }
            27 => match pick(rng, &blocks) {
                Some(b) => {
                    let bid = core_model::ObjectId::parse(b).unwrap();
                    let gid = s
                        .model()
                        .grid_of(&bid)
                        .map_or_else(|| fresh(n), |g| g.as_str().to_string());
                    let bays = |rng: &mut Rng| -> Vec<f64> {
                        (0..rng.int(1, 4))
                            .map(|_| r3(rng.range(3.0, 6.0)))
                            .collect()
                    };
                    let (across, along) = (bays(rng), bays(rng));
                    json!({"name": "grid.set", "version": 1, "args": {"id": gid, "block": b,
                        "origin": [x, y], "across": across, "along": along}})
                }
                None => continue,
            },
            29 => {
                // B0.14: a room linked to a row of its own type and to a grid's first line.
                let rooms = of("space");
                let Some(r) = pick(rng, &rooms) else { continue };
                let rid = core_model::ObjectId::parse(r).unwrap();
                let kind = s.model().objects[&rid]
                    .properties
                    .get("arc.space.type")
                    .and_then(|p| p.value.as_str())
                    .unwrap_or("")
                    .to_string();
                let rows = s
                    .model()
                    .project
                    .programme
                    .as_ref()
                    .map(|p| p.rows.clone())
                    .unwrap_or_default();
                let fulfils = rows
                    .iter()
                    .position(|w| w.space_type == kind)
                    .filter(|_| rng.chance(0.7))
                    .map(|i| json!({"row": i, "type": kind}));
                // A grid of the room's own block (its level's parent).
                let m = s.model();
                let block = match &m.objects[&rid].parent {
                    core_model::Parent::Object(l) => m.objects.get(l).map(|l| l.parent.clone()),
                    core_model::Parent::Site => None,
                };
                let grids: Vec<String> = of("grid")
                    .into_iter()
                    .filter(|g| {
                        let gid = core_model::ObjectId::parse(g).unwrap();
                        Some(m.objects[&gid].parent.clone()) == block
                    })
                    .collect();
                let aligned: Vec<Value> = pick(rng, &grids)
                    .filter(|_| rng.chance(0.7))
                    .map(|g| json!({"grid": g, "axis": "across", "index": 0}))
                    .into_iter()
                    .collect();
                json!({"name": "space.link", "version": 1, "args": {"id": r, "fulfils": fulfils, "aligned_to": aligned}})
            }
            28 => {
                json!({"name": "project.set_stage", "version": 1, "args": {"stage": format!("P{}", rng.int(0, 13))}})
            }
            // A person's approved upgrade (D-135): never an agent's, which is refused. Each
            // names its own preview, as each real one does (the counter keeps them apart).
            30 => {
                *n += 1;
                let preview = format!("{:032x}{:032x}", *n, rng.int(0, 1_000_000));
                json!({"name": "project.upgrade_catalogue", "version": 1, "args": {"catalogue_version": "2.5.0", "office": rng.int(1, 9), "project": null, "preview": preview}})
            }
            // The rule commands of B0.6, on the synthetic sheet TEST-C (one unverified value,
            // so a confirmation has something to confirm).
            31 => rules_command(rng, s, n),
            // A person's choice, refused to an agent's run (B0.24 R26).
            32 => {
                json!({"name": "project.set_drawing_scale", "version": 1, "args": {"scale": rng.int(1, 50) * 100}})
            }
            // A person marks the plot's sides (B0.27), refused to an agent's run. Edge 1 stays a
            // side, as `rules_command` needs it.
            33 => sides_command(rng, s),
            // The views and layers of B0.28.
            34..=38 => match views_command(rng, s, n) {
                Some(c) => c,
                None => continue,
            },
            _ => {
                json!({"name": "site.set_edge", "version": 1, "args": {"index": rng.int(0, 3), "role": "side", "road_width": r3(rng.range(6.0, 20.0))}})
            }
        };
        return c;
    }
}

/// A random valid command on the sides of the present plot: the front at its bottom or top, a
/// second road on its left side, a corner split or given back to the rule.
fn sides_command(rng: &mut Rng, s: &Session) -> Value {
    let road = r3(rng.range(6.0, 20.0));
    match rng.int(0, 2) {
        0 => {
            json!({"name": "site.set_front", "version": 1, "args": {"edge": rng.int(0, 1) * 2, "road_width": road}})
        }
        1 => {
            json!({"name": "site.set_side", "version": 1, "args": {"edge": 3, "role": "side", "road_width": road}})
        }
        _ => {
            let vertex = rng.int(0, 3);
            let marks = s.model().site.plot.as_ref().and_then(|p| p.marks.as_ref());
            let split = marks.is_some_and(|m| m.bends.iter().any(|b| b.vertex == vertex));
            let joined = if split { Value::Null } else { json!(false) };
            json!({"name": "site.set_bend", "version": 1, "args": {"vertex": vertex, "joined": joined}})
        }
    }
}

/// One of the five commands of B0.28, none where the model has nothing for it. A person gives
/// them; a section through an element may come from an agent's run.
fn views_command(rng: &mut Rng, s: &Session, n: &mut u64) -> Option<Value> {
    let m = s.model();
    let layer = |rng: &mut Rng| core_model::kept::LAYERS[rng.int(0, 10)].0;
    let all = core_model::views::views(m);
    Some(match rng.int(0, 4) {
        0 => {
            // A new section, or one of the views in the list: an added one keeps its place.
            let v = pick(rng, &all).filter(|_| rng.chance(0.6));
            let id = fresh(n);
            let (key, place) = match v {
                Some(v) => (v.key.clone(), v.line.map(|l| json!({"section": l}))),
                None => {
                    let x = r3(rng.range(1.0, 29.0));
                    (
                        id.clone(),
                        Some(json!({"section": [[x, -1.0], [x + 0.5, 41.0]]})),
                    )
                }
            };
            json!({"name": "view.set", "version": 1, "args": {"key": key, "name": format!("View {id}"),
                "place": place, "settings": {"scale": rng.int(1, 50) * 10, "grid": rng.chance(0.5),
                    "layers": {"hidden": [layer(rng)], "faded": [layer(rng)]}}}})
        }
        1 => {
            let kept: Vec<&str> = all
                .iter()
                .filter(|v| m.project.views.contains_key(&v.key))
                .map(|v| v.key.as_str())
                .collect();
            json!({"name": "view.delete", "version": 1, "args": {"key": pick(rng, &kept)?}})
        }
        2 => {
            let shaped: Vec<String> = s
                .objects()
                .iter()
                .filter(|o| o.kind == "block" || o.shape.as_deref() == Some("free"))
                .map(|o| o.id.clone())
                .collect();
            let way = *pick(rng, &["along", "across"])?;
            json!({"name": "view.add_section", "version": 1, "agent": rng.chance(0.5),
                "args": {"id": fresh(n), "through": pick(rng, &shaped)?, "way": way}})
        }
        3 => {
            // The envelope follows the rules: it has nothing to lock.
            let l = layer(rng);
            if l == "envelope" {
                return None;
            }
            json!({"name": "layer.lock", "version": 1, "args": {"layer": l, "locked": true}})
        }
        _ => {
            let name = format!("Set {}", rng.int(0, 3));
            let there = m.project.layer_sets.iter().any(|x| x.name == name);
            let states = if there && rng.chance(0.4) {
                Value::Null
            } else {
                json!({"solo": layer(rng)})
            };
            json!({"name": "layer.keep_set", "version": 1, "args": {"name": name, "states": states}})
        }
    })
}

/// The synthetic rule sheet `TEST-C` of `tests/rules/sheets/`.
pub fn test_sheet() -> Value {
    static SHEET: std::sync::OnceLock<Value> = std::sync::OnceLock::new();
    SHEET
        .get_or_init(|| {
            let path = PathBuf::from(env!("CARGO_MANIFEST_DIR"))
                .join("../../tests/rules/sheets/TEST-C.json");
            serde_json::from_str(&std::fs::read_to_string(path).unwrap()).unwrap()
        })
        .clone()
}

/// A random valid rule command for the present state: attach, set the facts, confirm,
/// correct, update to another version, or detach (B0.6); restore or mark unverified (B0.9).
fn rules_command(rng: &mut Rng, s: &Session, n: &mut u64) -> Value {
    let rules = s
        .model()
        .project
        .rules
        .as_deref()
        .cloned()
        .unwrap_or_default();
    let facts = |rng: &mut Rng| {
        let class = match rng.int(0, 2) {
            0 => Value::Null,
            1 => json!("built_up"),
            _ => json!("non_built_up"),
        };
        // Edge 1 of the drawn plot is a side, and `site.set_edge` only ever makes sides.
        let side_two = if rng.chance(0.5) {
            json!([1])
        } else {
            json!([])
        };
        json!({"name": "rules.set_facts", "version": 1, "args": {"facts": {
            "area_class": class, "side_two": side_two,
            "circle_rate": r3(rng.range(1000.0, 90000.0))}}})
    };
    let Some(a) = rules.attached else {
        if rng.chance(0.7) {
            return json!({"name": "rules.attach", "version": 1, "args": {"sheet": test_sheet(), "authority": null}});
        }
        return facts(rng);
    };
    // Read through JSON, so the crates that share these helpers need no rule crate.
    let rear = |sheet: &Value| {
        sheet["values"]
            .as_array()
            .and_then(|v| v.iter().find(|v| v["key"] == "setback.rear"))
            .cloned()
            .unwrap_or(Value::Null)
    };
    let held = rear(&serde_json::to_value(&a.sheet).unwrap());
    match rng.int(0, 7) {
        // Only what there is to put back, and only a value someone has checked.
        6 if held["value"].as_f64() != rear(&test_sheet())["value"].as_f64() => {
            json!({"name": "rules.restore", "version": 1, "args": {"key": "setback.rear", "value": rear(&test_sheet())}})
        }
        7 if held["status"] != "unverified" => {
            json!({"name": "rules.mark_unverified", "version": 1, "args": {"key": "setback.rear"}})
        }
        0 => {
            *n += 1;
            json!({"name": "rules.confirm", "version": 1, "args": {"key": "coverage.max", "name": format!("person {n}"), "date": "2026-12-20"}})
        }
        1 => {
            let now = held["value"].as_f64().unwrap_or(3.0);
            let mut to = r3(rng.range(2.0, 6.0));
            if to == now {
                to += 0.5;
            }
            json!({"name": "rules.correct", "version": 1, "args": {"key": "setback.rear", "row": null, "value": to, "name": "a person", "date": "2026-12-20", "note": null}})
        }
        2 => {
            *n += 1;
            let mut sheet = test_sheet();
            sheet["header"]["version"] = json!(format!("r{n}"));
            json!({"name": "rules.update", "version": 1, "args": {"sheet": sheet}})
        }
        3 => json!({"name": "rules.detach", "version": 1, "args": {}}),
        4 => {
            *n += 1;
            json!({"name": "rules.govern", "version": 1, "args": {"sheet": null, "authority": format!("authority {n}")}})
        }
        5 => {
            *n += 1;
            json!({"name": "rules.answer", "version": 1, "args": {
                "question": format!("question {}", rng.int(0, 2)), "answer": format!("answer {n}"),
                "source": "a letter", "name": "a person", "date": "2026-12-26",
                "figures": [{"sheet": a.sheet.header.id, "key": "coverage.max", "value": r3(rng.range(0.3, 0.6))}]}})
        }
        _ => facts(rng),
    }
}

/// A random malformation of a valid command's text: a key dropped or renamed, a value
/// replaced by another type, a huge or not-finite number, cut text, or random bytes.
pub fn malform(rng: &mut Rng, valid: &Value) -> String {
    let mut v = valid.clone();
    let junk = [
        Value::Null,
        serde_json::json!(-1),
        serde_json::json!(1e308),
        serde_json::json!("x"),
        serde_json::json!([]),
        serde_json::json!({}),
        serde_json::json!(true),
        serde_json::json!(4_294_967_296_u64),
        serde_json::json!("0193d0000000700080000000000000zz"),
    ];
    match rng.int(0, 6) {
        0 => {
            if let Some(o) = v["args"].as_object_mut() {
                let keys: Vec<String> = o.keys().cloned().collect();
                if !keys.is_empty() {
                    o.remove(&keys[rng.int(0, keys.len() - 1)]);
                }
            }
        }
        1 => {
            if let Some(o) = v["args"].as_object_mut() {
                let keys: Vec<String> = o.keys().cloned().collect();
                if !keys.is_empty() {
                    let k = &keys[rng.int(0, keys.len() - 1)];
                    o.insert(k.clone(), junk[rng.int(0, junk.len() - 1)].clone());
                }
            }
        }
        2 => v["version"] = junk[rng.int(0, junk.len() - 1)].clone(),
        3 => v["name"] = junk[rng.int(0, junk.len() - 1)].clone(),
        4 => {
            let text = v.to_string();
            let cut = rng.int(0, text.len());
            return text[..cut].to_string();
        }
        5 => {
            let text = v
                .to_string()
                .replace("0.0", "1e999")
                .replace("1.0", "-1e999");
            return text;
        }
        _ => {
            let n = rng.int(0, 40);
            return (0..n).map(|_| char::from(rng.int(32, 126) as u8)).collect();
        }
    }
    v.to_string()
}

/// Runs `cases` malformed inputs on a model built from the first 60 script steps.
pub fn malformed_run(test: &str, default_seed: u64, cases: usize) {
    let seed = seed(test, default_seed);
    let mut rng = Rng::new(seed);
    let script = fixture("script-500.json");
    let steps = script["steps"].as_array().unwrap();
    let valid: Vec<&Value> = steps
        .iter()
        .filter(|s| s["op"] == "apply")
        .map(|s| &s["command"])
        .collect();
    let mut s = empty();
    for (i, st) in steps.iter().take(60).enumerate() {
        step(&mut s, st, i as i64).unwrap();
    }
    let mut refused = 0;
    for case in 0..cases {
        let pick = rng.int(0, valid.len() - 1);
        let text = malform(&mut rng, valid[pick]);
        let hash = s.state_hash();
        match s.apply_text(&text, &core_model::Context::new(author(), case as i64)) {
            Ok(_) => {
                // The malformation happened to leave a valid command: take it back.
                s.undo(&core_model::Context::new(author(), case as i64))
                    .unwrap();
            }
            Err(e) => {
                refused += 1;
                assert!(!e.message.is_empty(), "case {case}: empty message");
                assert_eq!(
                    s.state_hash(),
                    hash,
                    "case {case}: refused but the model changed: {text}"
                );
            }
        }
    }
    println!("{test}: {cases} malformed inputs, {refused} refused, no panic");
}
