//! Check V13 (R14), and the dependency part of V9 (R10): the dependency trees of the model
//! (`core-model`, the old `model` until B0.14 T14) and `core-api` hold no browser, windowing, network, clock or random-number crate.

use std::process::Command;

/// Crates tied to a screen, a browser, a network, a clock or a random number generator.
const FORBIDDEN: &[&str] = &[
    "wasm-bindgen",
    "js-sys",
    "web-sys",
    "gloo",
    "winit",
    "wgpu",
    "glutin",
    "sdl2",
    "minifb",
    "tokio",
    "async-std",
    "reqwest",
    "hyper",
    "ureq",
    "curl",
    "mio",
    "socket2",
    "rustls",
    "native-tls",
    "openssl",
    "chrono",
    "time",
    "rand",
    "rand_core",
    "getrandom",
    "uuid",
    "pyo3",
];

#[test]
fn no_screen_in_the_dependency_trees() {
    for krate in ["core-model", "core-api"] {
        let out = Command::new(env!("CARGO"))
            .args([
                "tree", "--locked", "-p", krate, "-e", "normal", "--prefix", "none", "--format",
                "{p}",
            ])
            .current_dir(env!("CARGO_MANIFEST_DIR"))
            .output()
            .expect("cargo tree runs");
        assert!(
            out.status.success(),
            "cargo tree -p {krate} failed: {}",
            String::from_utf8_lossy(&out.stderr)
        );
        let text = String::from_utf8(out.stdout).unwrap();
        let names: Vec<&str> = text
            .lines()
            .filter_map(|l| l.split_whitespace().next())
            .collect();
        println!(
            "{krate}: {} crates in the tree: {}",
            names.len(),
            names.join(", ")
        );
        let bad: Vec<&&str> = names.iter().filter(|n| FORBIDDEN.contains(n)).collect();
        assert!(bad.is_empty(), "{krate} depends on {bad:?}");
    }
}
