//! Check V12 of B0.3: requirement R13's speed budgets, measured natively. Exits with 1 when a
//! median is over its budget, so the pipeline's Speed job fails.
//!
//! - One `object.set_parameter` (floors) on a model of 1,000 blocks: under 1 ms.
//! - One `object.transform` (new width) on the same model, which changes geometry and so
//!   the ground coverage: under 1 ms.
//! - Opening a history of 10,000 commands from a saved state and the 200 entries after it
//!   (the most ever replayed, since a state is due every 200 entries): under 200 ms.
//! - One change and its state hash on a model of 5,000 blocks: under 7.5 ms (B0.11, D-094;
//!   raised from 5 ms in B0.18 with the owner's approval, D-130). The server stores a change in
//!   50 ms on such a model (the B0.11 speed marker), and measured about 13 ms of its own besides
//!   the core; 7.5 ms still leaves more than half as margin. The core takes about 3 ms (median
//!   of 20 pipeline runs: 3.33 ms), but shared pipeline machines read up to 7.06 ms now and then;
//!   the fault D-094 fixed cost 34.7 ms, so the budget still catches it coming back.
//!
//! The 1,000 blocks stand in 25 terraced rows of 40, each block overlapping its neighbours,
//! so a change to one block recomputes the joined footprint of its whole row.
//!
//! Run with `just bench` (or `cargo bench -p model`).

// A benchmark reads the clock; the core itself never does (check V9).
#![allow(clippy::disallowed_types, clippy::disallowed_methods)]

use std::hint::black_box;
use std::process::ExitCode;
use std::time::Instant;

use core_model::{Author, BranchId, PersonId, ProjectId, RawCommand, SavedState, Session};
use serde_json::{Value, json};

const ROWS: usize = 25;
const PER_ROW: usize = 40;

fn id(prefix: u32, n: usize) -> String {
    format!("{prefix:08x}000070008{n:015x}")
}

fn raw(v: &Value) -> RawCommand {
    serde_json::from_value(v.clone()).expect("a well-formed command")
}

fn block_id(n: usize) -> String {
    id(0x0193_b000, n)
}

/// The plot and the 1,000 blocks: block `n` sits in row `n / 40`, place `n % 40`.
fn setup() -> Vec<Value> {
    let mut out = vec![json!({"name": "site.set_plot", "version": 1, "args": {
        "outline": [[0.0, 0.0, 0.0], [410.0, 0.0, 0.0], [410.0, 380.0, 0.0], [0.0, 380.0, 0.0]],
        "edges": [{"role": "front", "road_width": 12.0}, {"role": "side"}, {"role": "rear"}, {"role": "side"}]
    }})];
    for n in 0..ROWS * PER_ROW {
        let (row, place) = (n / PER_ROW, n % PER_ROW);
        out.push(json!({"name": "block.add", "version": 1, "args": {
            "id": block_id(n), "parent": "site", "name": format!("Block {n}"),
            "footprint": {"box": {"centre": [10.0 + 10.0 * place as f64, 10.0 + 15.0 * row as f64],
                                   "width": 12.0, "depth": 10.0, "rotation": 0.0}},
            "floors": 3, "floor_height": 3.2, "base_level": 0.0
        }}));
    }
    out
}

fn floors(n: usize, k: usize) -> Value {
    json!({"name": "object.set_parameter", "version": 1,
           "args": {"id": block_id(n), "name": "floors", "value": 3 + k % 4}})
}

fn width(n: usize, k: usize) -> Value {
    json!({"name": "object.transform", "version": 1,
           "args": {"id": block_id(n), "size": {"width": 11.0 + (k % 3) as f64 * 0.5, "depth": 10.0}}})
}

/// The median time of `runs` calls, in milliseconds.
fn median_ms(runs: usize, mut f: impl FnMut(usize)) -> f64 {
    f(0);
    let mut times: Vec<f64> = (1..=runs)
        .map(|k| {
            let t = Instant::now();
            f(k);
            t.elapsed().as_secs_f64() * 1e3
        })
        .collect();
    times.sort_by(f64::total_cmp);
    times[runs / 2]
}

fn report(what: &str, ms: f64, budget: f64) -> bool {
    let ok = ms < budget;
    println!(
        "{what}: median {ms:.4} ms, budget {budget} ms: {}",
        if ok { "inside" } else { "OVER" }
    );
    ok
}

fn main() -> ExitCode {
    let project = ProjectId::parse(&id(0x0193_d000, 1)).expect("an identity");
    let option = BranchId::parse(&id(0x0193_d000, 2)).expect("an identity");
    let author = Author::person(PersonId::parse(&id(0x0193_d000, 3)).expect("an identity"));
    let mut time = 1_796_688_000_000_i64;
    let mut s = Session::new(
        project.clone(),
        option.clone(),
        core_model::Bundle::standard(),
    );
    for c in setup() {
        s.apply(raw(&c), &core_model::Context::new(author.clone(), time))
            .expect("setup command");
        time += 1;
    }
    let middle = ROWS * PER_ROW / 2;
    let set_parameter = median_ms(1001, |k| {
        black_box(
            s.apply(
                raw(&floors(middle, k)),
                &core_model::Context::new(author.clone(), time),
            )
            .expect("floors"),
        );
    });
    let transform = median_ms(1001, |k| {
        black_box(
            s.apply(
                raw(&width(middle, k)),
                &core_model::Context::new(author.clone(), time),
            )
            .expect("width"),
        );
    });

    // A history of exactly 10,000 commands: the setup, then changes spread over the blocks.
    let mut h = Session::new(
        project.clone(),
        option.clone(),
        core_model::Bundle::standard(),
    );
    let mut saved: Option<SavedState> = None;
    let commands = setup()
        .into_iter()
        .chain((0..).map(|k: usize| {
            let n = (k * 37) % (ROWS * PER_ROW);
            if k.is_multiple_of(2) {
                floors(n, k)
            } else {
                width(n, k)
            }
        }))
        .take(10_000);
    for c in commands {
        let applied = h
            .apply(raw(&c), &core_model::Context::new(author.clone(), time))
            .expect("history command");
        // Keep the saved state before the last one, so opening replays a full 200 entries:
        // the most a caller ever replays, when it has not yet stored the newest state.
        if applied.save_state_due && h.sequence() < 10_000 {
            saved = Some(h.save_state());
        }
        time += 1;
    }
    let saved = saved.expect("a saved state is due every 200 entries");
    let after: Vec<_> = h
        .history()
        .iter()
        .filter(|e| e.sequence > saved.sequence())
        .cloned()
        .collect();
    println!(
        "history: {} entries, last saved state at {}, {} entries after it",
        h.history().len(),
        saved.sequence(),
        after.len()
    );
    let want = h.state_hash();
    let open = median_ms(21, |_| {
        let (opened, _) = Session::open(core_model::Opening {
            project: project.clone(),
            branch: option.clone(),
            bundle: core_model::Bundle::standard(),
            saved: Some(saved.clone()),
            entries: after.clone(),
            stacks: core_model::Stacks::default(),
            texts: core_model::Texts::default(),
        })
        .map(|s| {
            let u = s.upgrades().to_vec();
            (s, u)
        })
        .expect("the history opens");
        assert_eq!(
            opened.state_hash(),
            want,
            "the opened model differs from the one written"
        );
        black_box(opened);
    });

    // 5,000 blocks apart from each other, in 70 columns 20 m apart.
    let mut big = Session::new(
        project.clone(),
        option.clone(),
        core_model::Bundle::standard(),
    );
    for n in 0..5_000 {
        let c = json!({"name": "block.add", "version": 1, "args": {
            "id": id(0x0193_c000, n), "parent": "site", "name": format!("B{n}"),
            "footprint": {"box": {"centre": [20.0 * (n % 70) as f64, 20.0 * (n / 70) as f64],
                                   "width": 10.0, "depth": 12.5, "rotation": 0.0}},
            "floors": 2, "floor_height": 3.0, "base_level": 0.0
        }});
        big.apply(raw(&c), &core_model::Context::new(author.clone(), time))
            .expect("a block");
    }
    let change_and_hash = median_ms(201, |k| {
        let c = json!({"name": "object.transform", "version": 1, "args": {
            "id": id(0x0193_c000, (k * 97) % 5_000),
            "size": {"width": 10.0 + (k % 3) as f64 * 0.5, "depth": 12.5}}});
        big.apply(raw(&c), &core_model::Context::new(author.clone(), time))
            .expect("width");
        black_box(big.state_hash());
    });

    let ok = [
        report("set_parameter (floors), 1,000 blocks", set_parameter, 1.0),
        report("transform (width), 1,000 blocks", transform, 1.0),
        report("open 10,000 commands with saved states", open, 200.0),
        report(
            "one change and its state hash, 5,000 blocks",
            change_and_hash,
            7.5,
        ),
    ];
    if ok.iter().all(|&x| x) {
        ExitCode::SUCCESS
    } else {
        ExitCode::FAILURE
    }
}
