//! B0.14 V3 (R9), slow tier (`just test-slow`): over 10,000 random edit sequences, opening by
//! replaying the stored change sets gives the same stored-state fingerprint as live editing,
//! every time: from no saved state, and from a saved state part-way.
#![cfg(feature = "slow")]

mod common;

#[path = "common/host.rs"]
mod host;

use common::{author, author_of, random_command, seed};
use core_model::{Author, Bundle, PersonId};
use geom2d::testkit::Rng;
use host::Host;

const SEQUENCES: usize = 10_000;
const LONGEST: usize = 24;

#[test]
fn v3_replay_by_change_sets_equals_live_editing() {
    let seed = seed("v3_replay_by_change_sets_equals_live_editing", 0xB014_0003);
    let mut rng = Rng::new(seed);
    let other = Author::person(PersonId::parse("0193d00000007000800000000000000b").unwrap());
    let mut n = 0_u64;
    for run in 0..SEQUENCES {
        let mut h = Host::new(Bundle::standard());
        let steps = rng.int(1, LONGEST);
        let save_at = rng.int(0, steps);
        for step in 0..steps {
            let who = if rng.int(0, 3) == 0 {
                other.clone()
            } else {
                author()
            };
            match rng.int(0, 9) {
                0 => {
                    let _ = h.undo(&who);
                }
                1 => {
                    let _ = h.redo(&who);
                }
                _ => {
                    // A command the generator marks as an agent's is sent by the agent
                    // run, as the older random tests send it.
                    let c = random_command(&mut rng, &h.s, &mut n);
                    let who = if c["agent"] == serde_json::json!(true) {
                        author_of(&c)
                    } else {
                        who
                    };
                    let _ = h.apply(&who, &c);
                }
            }
            if step == save_at {
                h.save();
            }
        }
        let live = h.s.stored_fingerprint();
        h.reopen();
        assert_eq!(
            h.s.stored_fingerprint(),
            live,
            "run {run} of seed {seed}: opening by replay differs from live editing"
        );
        h.saved = None;
        h.reopen();
        assert_eq!(
            h.s.stored_fingerprint(),
            live,
            "run {run} of seed {seed}: replaying the whole log differs from live editing"
        );
    }
}
