//! V10, second part: 100,000 random inputs, including numbers that are not finite, through
//! every public function. Passes when nothing panics. Behind the `slow` feature, run by
//! `just test-all`: `cargo test -p geom2d --features slow fuzz`.

#![cfg(feature = "slow")]

use geom2d::testkit::{self, Rng};

#[test]
fn fuzz_100000_random_inputs_do_not_panic() {
    let seed = testkit::seed("fuzz_100000_random_inputs_do_not_panic", 0xB02_F022);
    let mut rng = Rng::new(seed);
    for _ in 0..100_000 {
        testkit::hammer(&mut rng);
    }
}
