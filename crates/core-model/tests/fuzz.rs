//! Check V8 (R9), the long run: 100,000 malformed inputs. Each is refused with an error, or
//! happens to be valid; a refusal never changes the model, and nothing panics. Slow tier:
//! `cargo test -p core-model --features slow --test fuzz`. Seed printed; replay with MODEL_SEED.

#![cfg(feature = "slow")]

mod common;

#[test]
fn fuzz_100000_malformed_inputs() {
    common::malformed_run("fuzz_100000_malformed_inputs", 0xB03_F022, 100_000);
}
