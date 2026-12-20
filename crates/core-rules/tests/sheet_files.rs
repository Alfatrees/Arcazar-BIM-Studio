//! V22 (R20): a faulty sheet file is refused alone, naming the file and the line; the last
//! good version stays in use; every other sheet loads.

mod common;
use common::*;
use std::collections::BTreeMap;

#[test]
fn sheet_files_planted_faulty_file_is_refused_alone() {
    let a = text("TEST-A");
    let c = text("TEST-C");
    // TEST-B cut short after its fifth line: not JSON from line 5 on.
    let b: String = text("TEST-B")
        .lines()
        .take(5)
        .collect::<Vec<_>>()
        .join("\n");
    let set = core_rules::load_set(
        &[
            ("TEST-A.json", &a),
            ("TEST-B.json", &b),
            ("TEST-C.json", &c),
        ],
        &BTreeMap::new(),
    );
    assert_eq!(
        set.sheets.keys().collect::<Vec<_>>(),
        ["TEST-A.json", "TEST-C.json"]
    );
    assert_eq!(set.faults.len(), 1);
    let f = &set.faults[0];
    assert_eq!(f.file, "TEST-B.json");
    assert_eq!(f.line, 5, "the end of the cut text");
    assert!(f.faults[0].code == "core.rules.sheet_invalid");
    assert!(
        f.faults[0].message.contains("TEST-B.json line 5"),
        "{}",
        f.faults[0].message
    );
    assert!(!f.last_good_kept);
}

#[test]
fn sheet_files_broken_new_version_keeps_the_last_good_one() {
    // A new version of TEST-A whose far.base carries the wrong unit: refused at the line of
    // that key; the good version given stays in use.
    let good = sheet("TEST-A");
    let broken = text("TEST-A").replacen("\"ratio\"", "\"m\"", 1);
    let line = broken
        .lines()
        .position(|l| l.contains("\"key\": \"far.base\""))
        .unwrap()
        + 1;
    let last = BTreeMap::from([("TEST-A.json".to_string(), good.clone())]);
    let d = text("TEST-D");
    let set = core_rules::load_set(&[("TEST-A.json", &broken), ("TEST-D.json", &d)], &last);
    assert_eq!(set.sheets.get("TEST-A.json"), Some(&good));
    assert!(set.sheets.contains_key("TEST-D.json"));
    let f = &set.faults[0];
    assert_eq!(
        (f.file.as_str(), f.line, f.last_good_kept),
        ("TEST-A.json", line, true)
    );
    assert!(
        f.faults[0].message.contains("far.base"),
        "{}",
        f.faults[0].message
    );
}

#[test]
fn sheet_files_every_shipped_up_sheet_loads_as_a_set() {
    let files = up_files();
    let refs: Vec<(&str, &str)> = files
        .iter()
        .map(|(n, t)| (n.as_str(), t.as_str()))
        .collect();
    let set = core_rules::load_set(&refs, &BTreeMap::new());
    assert!(set.faults.is_empty(), "{:?}", set.faults);
    assert_eq!(set.sheets.len(), files.len());
}

#[test]
fn sheet_files_review_header_fault_names_its_line_and_twin_names_are_refused() {
    // Review finding 7: a fault at the header names the header's line, not line 1; a second
    // file of the same name is refused, not silently put in place of the first.
    let broken = text("TEST-A").replacen("\"version\": \"1\"", "\"version\": \"\"", 1);
    let line = broken
        .lines()
        .position(|l| l.contains("\"header\""))
        .unwrap()
        + 1;
    let set = core_rules::load_set(&[("TEST-A.json", &broken)], &BTreeMap::new());
    assert_eq!(set.faults[0].line, line);
    let a = text("TEST-A");
    let b = text("TEST-B");
    let set = core_rules::load_set(&[("X.json", &a), ("X.json", &b)], &BTreeMap::new());
    assert_eq!(set.sheets.get("X.json"), Some(&sheet("TEST-A")));
    assert_eq!(set.faults.len(), 1);
    assert!(set.faults[0].faults[0].message.contains("more than once"));
}
