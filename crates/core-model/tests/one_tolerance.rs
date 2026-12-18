//! B0.14 V1 (R7): every threshold of the model comes from the tolerance module of `geom2d`.
//! No source line of this crate writes a bare small number: a literal in exponent form
//! (`1e-9`, `1e-12`) or a decimal with four zeros after the point (`0.0000…`).

use std::path::{Path, PathBuf};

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

/// The bare thresholds on one line, comments left out.
fn bare(line: &str) -> Vec<String> {
    let code = line.split("//").next().unwrap_or("");
    let bytes = code.as_bytes();
    let mut found = Vec::new();
    let mut i = 0;
    while i < bytes.len() {
        let starts = bytes[i].is_ascii_digit()
            && (i == 0 || !(bytes[i - 1].is_ascii_alphanumeric() || bytes[i - 1] == b'_'));
        if !starts {
            i += 1;
            continue;
        }
        let mut j = i;
        while j < bytes.len()
            && (bytes[j].is_ascii_alphanumeric()
                || bytes[j] == b'.'
                || bytes[j] == b'_'
                || (bytes[j] == b'-' && j > 0 && bytes[j - 1] == b'e'))
        {
            j += 1;
        }
        let literal = &code[i..j];
        let exponent =
            literal.contains("e-") && literal.chars().next().is_some_and(|c| c.is_ascii_digit());
        if exponent || literal.starts_with("0.0000") {
            found.push(literal.to_string());
        }
        i = j.max(i + 1);
    }
    found
}

#[test]
fn v1_no_bare_threshold_in_the_model_crate() {
    let root = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("src");
    let mut files = Vec::new();
    sources(&root, &mut files);
    assert!(files.len() > 10, "the scan found the sources");
    let mut faults = Vec::new();
    for file in files {
        let text = std::fs::read_to_string(&file).unwrap();
        for (n, line) in text.lines().enumerate() {
            let trimmed = line.trim_start();
            if trimmed.starts_with("//") {
                continue;
            }
            for literal in bare(line) {
                faults.push(format!("{}:{}: {literal}", file.display(), n + 1));
            }
        }
    }
    assert!(
        faults.is_empty(),
        "bare thresholds; use geom2d::tolerance:\n{}",
        faults.join("\n")
    );
}

#[test]
fn v1_the_scan_finds_what_it_looks_for() {
    assert_eq!(bare("if a < b - 1e-9 {"), ["1e-9"]);
    assert_eq!(bare("x.abs() < 1e-12 // turned"), ["1e-12"]);
    assert_eq!(bare("let t = 0.000001;"), ["0.000001"]);
    assert!(bare("let w = 0.23; let n = 1_000; let v = id2e;").is_empty());
    assert!(bare("let t = LENGTH; // not 1e-9").is_empty());
}
