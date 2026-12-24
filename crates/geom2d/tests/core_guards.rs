//! B0.9 V37 (R39; FF-21, INV-04, INV-20): in the source of every core crate, a small number
//! stands only in the tolerance module, and no method is used whose result differs between the
//! native and the WebAssembly builds. The functions of [`geom2d::math`] take their place.

use std::path::{Path, PathBuf};

/// Methods of `f64` that each build takes from its platform's own library.
const METHODS: [&str; 28] = [
    "sin", "cos", "tan", "sin_cos", "asin", "acos", "atan", "atan2", "sinh", "cosh", "tanh",
    "asinh", "acosh", "atanh", "exp", "exp2", "exp_m1", "ln", "ln_1p", "log", "log2", "log10",
    "powf", "powi", "cbrt", "hypot", "mul_add", "gamma",
];
/// What a millimetre and a square millimetre are in metres: a unit, and no tolerance.
const UNITS: [f64; 2] = [0.001, 0.000_001];
/// Below this a number is a threshold and not a size of anything drawn, metres.
const SMALL: f64 = 0.001;

fn sources(dir: &Path, out: &mut Vec<PathBuf>) {
    for entry in std::fs::read_dir(dir).unwrap() {
        let path = entry.unwrap().path();
        if path.is_dir() {
            sources(&path, out);
        } else if path.extension().is_some_and(|e| e == "rs") {
            out.push(path);
        }
    }
}

/// The numbers written in a line of code, with their values.
fn numbers(code: &str) -> Vec<(String, f64)> {
    let b = code.as_bytes();
    let word = |c: u8| c.is_ascii_alphanumeric() || c == b'_';
    let mut found = Vec::new();
    let mut i = 0;
    while i < b.len() {
        if !b[i].is_ascii_digit() || (i > 0 && word(b[i - 1])) {
            i += 1;
            continue;
        }
        let mut j = i;
        while j < b.len()
            && (word(b[j]) || b[j] == b'.' || (b[j] == b'-' && matches!(b[j - 1], b'e' | b'E')))
        {
            j += 1;
        }
        let text = &code[i..j];
        let plain = text.replace('_', "").replace("f64", "").replace("f32", "");
        if let Ok(value) = plain.parse::<f64>() {
            found.push((text.to_string(), value));
        }
        i = j;
    }
    found
}

/// What is wrong in a source: each small number and each method, with its line.
fn faults(name: &str, text: &str) -> Vec<String> {
    let mut found = Vec::new();
    let mut lines = text.lines().enumerate().peekable();
    while let Some((n, line)) = lines.next() {
        // The tests of a file stand at its end.
        let next = lines.peek().map_or("", |(_, l)| l.trim());
        if line.trim() == "#[cfg(test)]" && next.starts_with("mod ") {
            break;
        }
        let code = line.split("//").next().unwrap_or("");
        for (written, value) in numbers(code) {
            let named = ["\"mm", "Millimetres", "::Mm"]
                .iter()
                .any(|u| code.contains(u));
            let unit = UNITS.contains(&value) && named;
            if value > 0.0 && value <= SMALL && !unit {
                found.push(format!("{name}:{}: {written}", n + 1));
            }
        }
        if code.contains("EPSILON") {
            found.push(format!("{name}:{}: EPSILON", n + 1));
        }
        for method in METHODS {
            if code.contains(&format!(".{method}(")) || code.contains(&format!("f64::{method}(")) {
                found.push(format!("{name}:{}: {method}", n + 1));
            }
        }
    }
    found
}

#[test]
fn v37_small_numbers_and_platform_methods_stand_in_one_place() {
    let crates = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("..");
    let mut files = Vec::new();
    for entry in std::fs::read_dir(&crates).unwrap() {
        let src = entry.unwrap().path().join("src");
        if src.is_dir() {
            sources(&src, &mut files);
        }
    }
    assert!(files.len() > 80, "the scan found {} files", files.len());
    let mut found = Vec::new();
    for file in files {
        let name = file
            .strip_prefix(&crates)
            .unwrap()
            .to_string_lossy()
            .replace('\\', "/");
        // The one place, and the test kit's own extreme numbers, built for tests only.
        if ["geom2d/src/tolerance.rs", "geom2d/src/testkit.rs"].contains(&name.as_str()) {
            continue;
        }
        found.extend(faults(&name, &std::fs::read_to_string(&file).unwrap()));
    }
    assert!(
        found.is_empty(),
        "use geom2d::tolerance and geom2d::math:\n{}",
        found.join("\n")
    );
}

#[test]
fn v37_each_planted_breach_is_named() {
    let of = |code: &str| faults("a.rs", code);
    assert_eq!(of("fn f() {}\nif a < 1e-9 {"), ["a.rs:2: 1e-9"]);
    assert_eq!(of("const T: f64 = 0.000_01;"), ["a.rs:1: 0.000_01"]);
    assert_eq!(of("if gap < 0.0005_f64 {"), ["a.rs:1: 0.0005_f64"]);
    assert_eq!(of("let l = dx.hypot(dy);"), ["a.rs:1: hypot"]);
    assert_eq!(of("let s = f64::sin(a);"), ["a.rs:1: sin"]);
    assert_eq!(of("let t = 0.001; // a millimetre"), ["a.rs:1: 0.001"]);
    assert_eq!(of("if common < 1e-6 {"), ["a.rs:1: 1e-6"]);
    assert_eq!(of("let command_gap = 0.001;"), ["a.rs:1: 0.001"]);
    assert_eq!(of("if a < 5e-7f32 {"), ["a.rs:1: 5e-7f32"]);
    assert_eq!(of("if a < f64::EPSILON {"), ["a.rs:1: EPSILON"]);
    let one = "#[cfg(test)]\nuse x::y;\nconst T: f64 = 1e-9;";
    assert_eq!(of(one), ["a.rs:3: 1e-9"]);
}

#[test]
fn v37_what_is_no_breach_is_left_alone() {
    let of = |code: &str| faults("a.rs", code);
    assert!(of("\"mm\" => Some(0.001),\n\"mm2\" => Some(0.000_001),").is_empty());
    assert!(of("let w = 0.23; // not 1e-9\nlet s = math::sin(a);").is_empty());
    assert!(of("fn f() {}\n#[cfg(test)]\nmod tests { const T: f64 = 1e-9; }").is_empty());
}
