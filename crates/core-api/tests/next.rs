//! B0.14 T9: what the interface adds on the new model. The engine handshake (R18, the core
//! half of V18), `submit` through `core.authority` (R4, R29), the refusal of a command that
//! writes a computed link (D-133), the graph's links as a question, and the undo steps and
//! texts every answer hands the host.
//!
//! Expected values are worked out by hand beside each check, never from the code under test.

use core_api::{Project, accepts, engine};
use serde_json::{Value, json};

const P: &str = "0193d000000070008000000000000001";
const O: &str = "0193d000000070008000000000000002";
const A: &str = "0193d000000070008000000000000003";
const BLOCK: &str = "0193c000000070008000000000000001";
const GROUND: &str = "0193c000000070008000000000000002";
const FIRST: &str = "0193c000000070008000000000000003";

fn parse(text: &str) -> Value {
    serde_json::from_str(text).unwrap()
}

/// The planning contract's setup (`tests/fixtures/planning-contract.json`): a block
/// "House" with two levels.
fn house() -> Project {
    let mut p = Project::open(&json!({"project": P, "option": O}).to_string()).unwrap();
    for c in house_commands() {
        let a =
            parse(&p.apply(&json!({"command": c, "author": {"person": A}, "time": 1}).to_string()));
        assert!(a.get("ok").is_some(), "{a}");
    }
    p
}

/// The commands of [`house`].
fn house_commands() -> [Value; 3] {
    [
        json!({"name": "block.add", "version": 1, "args": {"id": BLOCK, "parent": "site",
            "name": "House", "footprint": {"box": {"centre": [10.0, 7.5], "width": 20.0,
            "depth": 15.0, "rotation": 0.0}}, "floors": 2, "floor_height": 3.0,
            "base_level": 0.6}}),
        json!({"name": "level.add", "version": 1, "args": {"id": GROUND, "parent": BLOCK,
            "name": "Ground", "elevation": 0.0}}),
        json!({"name": "level.add", "version": 1, "args": {"id": FIRST, "parent": BLOCK,
            "name": "First", "elevation": 3.0}}),
    ]
}

fn rename(id: &str, name: &str) -> Value {
    json!({"name": "object.set_parameter", "version": 1,
        "args": {"id": id, "name": "name", "value": name}})
}

fn delete(id: &str) -> Value {
    json!({"name": "object.delete", "version": 1, "args": {"id": id}})
}

fn submit(p: &mut Project, base: u64, command: Value) -> Value {
    parse(
        &p.submit(
            &json!({"command": command, "author": {"person": A}, "time": 2,
            "base": {"epoch": 1, "sequence": base}})
            .to_string(),
        ),
    )
}

// The handshake (R18) ---

#[test]
fn the_engine_names_its_version_and_every_command_version_it_writes() {
    let e = parse(&engine());
    // The engine of B0.14 is 0.14.0, as the card's own message has it.
    assert_eq!(e["ok"]["engine"], "0.14.0", "{e}");
    // The commands and versions it writes are those whose argument schemas are recorded in
    // `crates/core-model/schema/commands/` (`<name>.v<version>.json`), each at its highest
    // recorded version: 28 commands (B0.14 T11a adds `project.upgrade_catalogue` to the 27
    // before, D-135), `block.add` and `sketch.promote` at version 2.
    let dir =
        std::path::PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../core-model/schema/commands");
    let mut recorded = std::collections::BTreeMap::new();
    for f in std::fs::read_dir(dir).unwrap() {
        let file = f.unwrap().file_name().into_string().unwrap();
        let stem = file.strip_suffix(".json").unwrap();
        let (name, version) = stem.rsplit_once(".v").unwrap();
        let version: u64 = version.parse().unwrap();
        let top = recorded.entry(name.to_string()).or_insert(version);
        *top = (*top).max(version);
    }
    let given: std::collections::BTreeMap<String, u64> = e["ok"]["commands"]
        .as_array()
        .unwrap()
        .iter()
        .map(|c| {
            (
                c["name"].as_str().unwrap().to_string(),
                c["version"].as_u64().unwrap(),
            )
        })
        .collect();
    // 28 to B0.14, and the six rule commands of B0.6 (`rules.attach` to `rules.detach`),
    // `rules.govern` of B0.20, and `rules.restore` and `rules.mark_unverified` of B0.9;
    // `project.set_drawing_scale` of B0.24; `site.set_front`, `site.set_side` and
    // `site.set_bend` of B0.27, and its `rules.answer`; `view.set`, `view.delete`,
    // `view.add_section`, `layer.lock` and `layer.keep_set` of B0.28.
    assert_eq!(given.len(), 47, "{e}");
    assert_eq!(given["block.add"], 2);
    assert_eq!(given["sketch.promote"], 2);
    assert_eq!(given, recorded);
}

#[test]
fn a_peer_on_the_same_minor_engine_is_accepted_and_another_is_refused() {
    // 0.x: the minor number marks a change that does not work with the last; a patch does.
    for same in ["0.14.0", "0.14.7"] {
        let a = parse(&accepts(&json!({"engine": same}).to_string()));
        assert_eq!(a["ok"]["engine"], "0.14.0", "{a}");
    }
    let a = parse(&accepts(&json!({"engine": "0.15.0"}).to_string()));
    assert_eq!(a["error"]["module"], "core.api.engine_mismatch", "{a}");
    assert_eq!(
        a["error"]["message"],
        "This page runs engine 0.15.0 and the server 0.14.0. Reload the page"
    );
    for bad in [json!({"engine": "fourteen"}), json!({})] {
        let a = parse(&accepts(&bad.to_string()));
        assert_eq!(a["error"]["module"], "core.api.bad_request", "{a}");
    }
}

#[test]
fn opening_names_the_epoch_a_base_is_made_in() {
    let p = house();
    let saved = parse(&p.save_state())["ok"].clone();
    let q = Project::open(&json!({"project": P, "option": O, "saved_state": saved}).to_string())
        .unwrap();
    let o = parse(&q.opened());
    assert_eq!(o["ok"]["epoch"], 1, "{o}");
    assert_eq!(o["ok"]["sequence"], 3, "{o}");
}

// `submit` through `core.authority` (R4, R29) ---

#[test]
fn submit_refuses_a_stale_command_naming_the_change_set_and_applies_a_rebasable_one() {
    let mut p = house();
    // On base 3: the level is renamed (entry 4), then deleted on the same base.
    let a = submit(&mut p, 3, rename(GROUND, "Plinth"));
    assert_eq!(a["ok"]["entry"]["sequence"], 4, "{a}");
    let before = p.state_hash();
    let e = submit(&mut p, 3, delete(GROUND));
    assert_eq!(e["error"]["module"], "core.authority.stale_base", "{e}");
    assert_eq!(e["error"]["detail"], json!({"conflicts": [4]}), "{e}");
    assert_eq!(p.state_hash(), before, "nothing is written");
    // A rename is rebasable: made on base 3 too, it is checked again and applied (entry 5),
    // keeping its base.
    let a = submit(&mut p, 3, rename(GROUND, "Ground floor"));
    assert_eq!(a["ok"]["entry"]["sequence"], 5, "{a}");
    assert_eq!(
        a["ok"]["entry"]["base"],
        json!({"epoch": 1, "sequence": 3}),
        "{a}"
    );
}

#[test]
fn submit_refuses_a_command_with_no_base() {
    let mut p = house();
    let e = parse(&p.submit(
        &json!({"command": rename(GROUND, "x"), "author": {"person": A}, "time": 2}).to_string(),
    ));
    assert_eq!(e["error"]["module"], "core.authority.stale_base", "{e}");
}

// D-133: a command that writes a computed link is refused before it reaches the model ---

#[test]
fn a_command_writing_a_computed_link_is_refused_by_apply_and_submit() {
    let mut p = house();
    let before = p.state_hash();
    // The two forms `core_graph::refuse_derived` refuses (T7): a command whose name has a
    // part naming a computed link, and arguments that use one as a key. (A value under
    // `name` is free text: a level may be called "Reaches".)
    for c in [
        json!({"name": "space.reaches", "version": 1, "args": {"id": GROUND}}),
        json!({"name": "space.link", "version": 1,
            "args": {"id": GROUND, "adjacent_to": [FIRST]}}),
    ] {
        let e =
            parse(&p.apply(&json!({"command": c, "author": {"person": A}, "time": 2}).to_string()));
        assert_eq!(e["error"]["module"], "core.graph.derived_write", "{e}");
        let e = submit(&mut p, 3, c);
        assert_eq!(e["error"]["module"], "core.graph.derived_write", "{e}");
    }
    assert_eq!(p.state_hash(), before);
}

// The graph's links, asked as a question ---

#[test]
fn links_answers_the_graph_query_by_kind_and_from() {
    let p = house();
    let ask = |args: Value| parse(&p.query(&json!({"name": "links", "args": args}).to_string()));
    // The site holds the block; the block holds its two levels, in identity order.
    let a = ask(json!({"kind": "Contains", "from": "site"}));
    assert_eq!(a["ok"], json!([format!("object:{BLOCK}")]), "{a}");
    let a = ask(json!({"kind": "Contains", "from": format!("object:{BLOCK}")}));
    assert_eq!(
        a["ok"],
        json!([format!("object:{GROUND}"), format!("object:{FIRST}")]),
        "{a}"
    );
    for bad in [
        json!({"kind": "Near", "from": "site"}),
        json!({"kind": "Contains", "from": "somewhere"}),
    ] {
        let a = ask(bad);
        assert_eq!(a["error"]["module"], "core.api.bad_request", "{a}");
    }
}

// What the host keeps (R10, R14) ---

#[test]
fn every_answer_hands_the_host_its_undo_steps_and_texts() {
    let mut p = Project::open(&json!({"project": P, "option": O}).to_string()).unwrap();
    let c = json!({"name": "block.add", "version": 1, "args": {"id": BLOCK, "parent": "site",
        "name": "House", "footprint": {"box": {"centre": [10.0, 7.5], "width": 20.0,
        "depth": 15.0, "rotation": 0.0}}, "floors": 2, "floor_height": 3.0, "base_level": 0.6}});
    let a = parse(&p.apply(&json!({"command": c, "author": {"person": A}, "time": 1}).to_string()));
    // The step names the actor who made it (D-134).
    assert_eq!(a["ok"]["stacks"]["ops"][0]["op"], "push_undo", "{a}");
    assert_eq!(
        a["ok"]["stacks"]["ops"][0]["step"]["actor"],
        format!("person:{A}"),
        "{a}"
    );
    // The block's name is a text the host keeps.
    let texts = a["ok"]["texts"].to_string();
    assert!(texts.contains("House"), "{a}");
    let u = parse(&p.undo(&json!({"author": {"person": A}, "time": 2}).to_string()));
    assert_eq!(u["ok"]["stacks"]["ops"][1]["op"], "push_redo", "{u}");
    assert_eq!(
        u["ok"]["stacks"]["ops"][1]["step"]["actor"],
        format!("person:{A}"),
        "{u}"
    );
}

#[test]
fn a_history_handed_back_as_given_reopens_with_its_texts() {
    // Until the host keeps texts (T11–T13), the entries and saved states it stores carry
    // them: a project reopened from them reads its names again.
    let mut p = house();
    let saved = parse(&p.save_state())["ok"].clone();
    let a = parse(
        &p.apply(
            &json!({"command": rename(GROUND, "Plinth"), "author": {"person": A}, "time": 2})
                .to_string(),
        ),
    );
    let entry = a["ok"]["entry"].clone();
    let q = Project::open(
        &json!({"project": P, "option": O, "saved_state": saved, "entries": [entry]}).to_string(),
    )
    .unwrap();
    assert_eq!(q.state_hash(), p.state_hash());
    let name = |id: &str| {
        let o = parse(&q.query(&json!({"name": "object", "args": {"id": id}}).to_string()));
        o["ok"]["parameters"]["name"].clone()
    };
    assert_eq!(name(BLOCK), "House");
    assert_eq!(name(GROUND), "Plinth");
}

// R16, V10: a history the engine before B0.14 stored is refused as an old format ---

#[test]
fn a_history_stored_before_b014_is_refused_as_an_old_format() {
    // `apps/web/src/state/fixtures/old-ft-project.json`: three entries stored by the engine
    // of B0.18, whose saved format was 3; its entries carry no `engine`.
    let path = std::path::PathBuf::from(env!("CARGO_MANIFEST_DIR"))
        .join("../../apps/web/src/state/fixtures/old-ft-project.json");
    let f: Value = serde_json::from_str(&std::fs::read_to_string(path).unwrap()).unwrap();
    let e = parse(&Project::open(&f["open"].to_string()).unwrap_err());
    assert_eq!(e["error"]["module"], "core.model.old_format", "{e}");
    assert_eq!(
        e["error"]["message"],
        "This project was saved in an older format (3) and cannot be opened. Make it again in this version"
    );
}

// Review round 1, findings 1.2 and 1.3: a malformed entry is a bad request ---

#[test]
fn an_entry_that_is_not_an_object_is_a_bad_request_not_an_old_format() {
    let request = json!({"project": P, "option": O, "entries": [1]}).to_string();
    let e = parse(&Project::open(&request).unwrap_err());
    assert_eq!(e["error"]["module"], "core.api.bad_request", "{e}");
}

#[test]
fn an_entry_with_a_field_it_does_not_have_is_refused() {
    let mut p = house();
    let a = parse(&p.apply(
        &json!({"command": rename(BLOCK, "Home"), "author": {"person": A}, "time": 2}).to_string(),
    ));
    let mut entry = a["ok"]["entry"].clone();
    entry["upgradeof"] = json!(null);
    let saved = parse(&house().save_state())["ok"].clone();
    let request = json!({"project": P, "option": O, "saved_state": saved, "entries": [entry]});
    let e = parse(&Project::open(&request.to_string()).unwrap_err());
    assert_eq!(e["error"]["module"], "core.api.bad_request", "{e}");
    assert!(
        e["error"]["message"]
            .as_str()
            .unwrap()
            .contains("upgradeof"),
        "{e}"
    );
}

// Review round 1, finding 3.1: the result fingerprint, combined here (D-133) ---

#[test]
fn fingerprints_give_the_stored_state_and_the_result_combined_from_values_and_links() {
    use model::{Author, BranchId, Bundle, Context, PersonId, ProjectId, Session};
    let p = house();
    let f = parse(&p.query(&json!({"name": "fingerprints"}).to_string()))["ok"].clone();
    // The same three commands applied to the model itself.
    let mut s = Session::new(
        ProjectId::parse(P).unwrap(),
        BranchId::parse(O).unwrap(),
        Bundle::standard(),
    );
    let h =
        parse(&p.query(&json!({"name": "history", "args": {"from": 1, "limit": 10}}).to_string()));
    assert_eq!(h["ok"].as_array().unwrap().len(), 3, "{h}");
    let made = house_commands();
    for c in made {
        let by = Author::person(PersonId::parse(A).unwrap());
        s.apply(serde_json::from_value(c).unwrap(), &Context::new(by, 1))
            .unwrap();
    }
    // The stored-state fingerprint is the model's; the result fingerprint is the SHA-256 of
    // the canonical JSON {"graph": <core.graph's>, "values": <core.model's computed values'>}.
    assert_eq!(f["stored"], s.stored_fingerprint());
    let both = json!({"graph": core_graph::graph_fingerprint(&s),
        "values": s.result_values_fingerprint()});
    assert_eq!(f["result"], model::sha256_hex(&model::canonical(&both)));
    // A project opened again from its saved state gives both again.
    let again = Project::open(
        &json!({"project": P, "option": O, "saved_state": parse(&p.save_state())["ok"]})
            .to_string(),
    )
    .unwrap();
    let g = parse(&again.query(&json!({"name": "fingerprints"}).to_string()))["ok"].clone();
    assert_eq!(f, g);
}

// The history as the screens read it: each command as it was sent ---

#[test]
fn the_history_hands_out_each_command_with_its_texts_as_sent() {
    // The pipeline's browser walks (pull request 169): the command line showed
    // `Add box "{"text_id":…}"`. A stored command holds its texts by reference (R14); the
    // history question, which the screens read, gives each command as it was sent.
    let p = house();
    let h =
        parse(&p.query(&json!({"name": "history", "args": {"from": 1, "limit": 10}}).to_string()));
    let names: Vec<&Value> = h["ok"]
        .as_array()
        .unwrap()
        .iter()
        .map(|e| &e["command"]["args"]["name"])
        .collect();
    // The names `house_commands` sent: "House", "Ground", "First".
    assert_eq!(names, [&json!("House"), &json!("Ground"), &json!("First")]);
    // Opened again from a saved state and an entry as handed out, the entry's command reads
    // as sent: the value "Plinth" of the rename.
    let mut q = house();
    let saved = parse(&q.save_state())["ok"].clone();
    let a = parse(
        &q.apply(
            &json!({"command": rename(GROUND, "Plinth"), "author": {"person": A}, "time": 2})
                .to_string(),
        ),
    );
    let again = Project::open(
        &json!({"project": P, "option": O, "saved_state": saved, "entries": [a["ok"]["entry"]]})
            .to_string(),
    )
    .unwrap();
    let h = parse(&again.query(&json!({"name": "history", "args": {"from": 4}}).to_string()));
    assert_eq!(h["ok"][0]["command"]["args"]["value"], "Plinth", "{h}");
}
