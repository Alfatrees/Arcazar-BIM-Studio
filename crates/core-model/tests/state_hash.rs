//! B0.11 D-094: the canonical text is kept per object and updated only for what a change
//! touches. This checks that the text so kept is always the text made from scratch: after
//! every step of 200 cases of 60 random steps (valid commands, malformed ones, undos and
//! redos) the canonical text equals that of the same model opened afresh from its saved
//! state, which builds the text whole; and the state hash, made from the text in pieces, is
//! SHA-256 of the whole text. Seed printed; replay with MODEL_SEED.

mod common;

use common::{author, author_of, empty, malform, random_command, raw, seed};
use core_model::Session;
use geom2d::testkit::Rng;

fn afresh(s: &Session) -> Session {
    Session::open(core_model::Opening {
        project: common::project(),
        branch: common::option(),
        bundle: core_model::Bundle::standard(),
        saved: Some(s.save_state()),
        entries: vec![],
        stacks: core_model::Stacks::default(),
        texts: core_model::Texts::default(),
    })
    .map(|s| {
        let u = s.upgrades().to_vec();
        (s, u)
    })
    .expect("a saved state opens")
    .0
}

#[test]
fn the_kept_canonical_text_is_always_the_text_made_from_scratch() {
    let seed = seed("state_hash_kept", 0xB0B_0094);
    let mut rng = Rng::new(seed);
    let mut n = 0u64;
    for case in 0..200 {
        let mut s = empty();
        for k in 0..60_i64 {
            match rng.int(0, 9) {
                0 | 1 => {
                    let _ = s.undo(&core_model::Context::new(author(), k));
                }
                2 => {
                    let _ = s.redo(&core_model::Context::new(author(), k));
                }
                3 => {
                    // A refused change, or one that happens to be valid.
                    let c = random_command(&mut rng, &s, &mut n);
                    let _ = s.apply_text(
                        &malform(&mut rng, &c),
                        &core_model::Context::new(author(), k),
                    );
                }
                _ => {
                    let c = random_command(&mut rng, &s, &mut n);
                    s.apply(raw(&c), &core_model::Context::new(author_of(&c), k))
                        .unwrap_or_else(|e| panic!("case {case} step {k}: {e}\n{c}"));
                }
            }
            assert_eq!(
                s.canonical(),
                afresh(&s).canonical(),
                "case {case} step {k}: the kept text differs from the text made afresh"
            );
            assert_eq!(
                s.state_hash(),
                core_model::sha256_hex(&s.canonical()),
                "case {case} step {k}: the hash is not SHA-256 of the text"
            );
        }
    }
}
