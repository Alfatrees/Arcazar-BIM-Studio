//! Check V2 (R3): 500 cases of 100 random valid commands. After 100 undos the hash equals
//! the start; after 100 redos it equals the end. Seed printed; replay with MODEL_SEED.

mod common;

use common::{author, empty, random_command, raw, seed};
use geom2d::testkit::Rng;

#[test]
fn undo_redo_random_500_cases_of_100_commands() {
    let seed = seed("undo_redo_random", 0xB03_0002);
    let mut rng = Rng::new(seed);
    let mut n = 0u64;
    for case in 0..500 {
        let mut s = empty();
        // A random start: a plot and up to 20 commands, so undo starts from a varied model.
        for _ in 0..rng.int(1, 20) {
            let c = random_command(&mut rng, &s, &mut n);
            s.apply(raw(&c), author(), 0)
                .unwrap_or_else(|e| panic!("case {case}: {e}\n{c}"));
        }
        let start = s.state_hash();
        for k in 0..100 {
            let c = random_command(&mut rng, &s, &mut n);
            s.apply(raw(&c), author(), k)
                .unwrap_or_else(|e| panic!("case {case} command {k}: {e}\n{c}"));
        }
        let end = s.state_hash();
        for k in 0..100 {
            s.undo(author(), k)
                .unwrap_or_else(|e| panic!("case {case} undo {k}: {e}"));
        }
        assert_eq!(s.state_hash(), start, "case {case}: after 100 undos");
        for k in 0..100 {
            s.redo(author(), k)
                .unwrap_or_else(|e| panic!("case {case} redo {k}: {e}"));
        }
        assert_eq!(s.state_hash(), end, "case {case}: after 100 redos");
    }
}
