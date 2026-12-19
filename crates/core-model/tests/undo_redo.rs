//! Check V2 (R3): 500 cases of 100 random valid commands. After undoing every step the hash
//! equals the start; after redoing them it equals the end. Seed printed; replay with MODEL_SEED.
//! The commands are drawn over the whole command set (specification 8.3); the test fails
//! if any command of the registry was never drawn (20 since B0.11, some given by an agent
//! run so that `property.confirm` has proposed values to confirm).
//! An approved catalogue upgrade (`project.upgrade_catalogue`) is no undo step (D-135): it is
//! drawn like every command, undo and redo pass over it, and the state after the undos is the
//! start with the last upgrade drawn still in effect.

mod common;

use common::{author_of, empty, random_command, raw, seed};
use geom2d::testkit::Rng;

#[test]
fn undo_redo_random_500_cases_of_100_commands() {
    let seed = seed("undo_redo_random", 0xB03_0002);
    let mut rng = Rng::new(seed);
    let mut n = 0u64;
    let mut drawn = std::collections::BTreeSet::new();
    for case in 0..500 {
        let mut s = empty();
        // A random start: a plot and up to 20 commands, so undo starts from a varied model.
        for _ in 0..rng.int(1, 20) {
            let c = random_command(&mut rng, &s, &mut n);
            s.apply(raw(&c), &core_model::Context::new(author_of(&c), 0))
                .unwrap_or_else(|e| panic!("case {case}: {e}\n{c}"));
        }
        let at_start = s.clone();
        // Each undo is made by the author of the latest command still in effect, each redo by
        // the author of the next one to redo; with one pair of stacks per branch (D-134) any
        // author's would do the same. An upgrade is no undo step: the last one drawn stays.
        let mut authors = Vec::new();
        let mut last_upgrade = None;
        for k in 0..100 {
            let c = random_command(&mut rng, &s, &mut n);
            drawn.insert(c["name"].as_str().unwrap_or_default().to_string());
            if c["name"] == "project.upgrade_catalogue" {
                last_upgrade = Some(c.clone());
            } else {
                authors.push(author_of(&c));
            }
            s.apply(raw(&c), &core_model::Context::new(author_of(&c), k))
                .unwrap_or_else(|e| panic!("case {case} command {k}: {e}\n{c}"));
        }
        let end = s.state_hash();
        for (k, who) in authors.iter().rev().enumerate() {
            s.undo(&core_model::Context::new(who.clone(), k as i64))
                .unwrap_or_else(|e| panic!("case {case} undo {k}: {e}"));
        }
        // The start, with the last upgrade drawn applied to it.
        let mut expected = at_start;
        if let Some(c) = &last_upgrade {
            expected
                .apply(raw(c), &core_model::Context::new(author_of(c), 0))
                .unwrap_or_else(|e| panic!("case {case}: {e}\n{c}"));
        }
        assert_eq!(
            s.state_hash(),
            expected.state_hash(),
            "case {case}: after the undos"
        );
        for (k, who) in authors.iter().enumerate() {
            s.redo(&core_model::Context::new(who.clone(), k as i64))
                .unwrap_or_else(|e| panic!("case {case} redo {k}: {e}"));
        }
        assert_eq!(s.state_hash(), end, "case {case}: after the redos");
    }
    let all: std::collections::BTreeSet<String> = core_model::COMMANDS
        .iter()
        .map(|c| (*c).to_string())
        .collect();
    println!(
        "undo_redo_random: {} of {} commands drawn",
        drawn.len(),
        all.len()
    );
    assert_eq!(drawn, all, "every command is drawn at least once");
}
