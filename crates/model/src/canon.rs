//! The canonical text form and the state hash (D5).
//!
//! Canonical form: JSON, keys sorted, no spaces, numbers in the shortest form that reads
//! back to the same value (as `serde_json` writes them), minus zero written as zero. The
//! state hash is SHA-256 of that text, as 64 lower-case hex digits.

use std::collections::BTreeMap;

use serde_json::Value;
use sha2::{Digest, Sha256};

/// The canonical text of a value.
#[must_use]
pub fn canonical(v: &Value) -> String {
    let mut out = Vec::new();
    write(v, &mut out);
    // Only JSON text was written: strings and numbers by `serde_json`, the rest ASCII.
    String::from_utf8(out).unwrap_or_default()
}

/// Writes straight into one buffer: a key or a scalar is not first copied into a string of
/// its own (D-094). The text is the same as before, byte for byte.
fn write(v: &Value, out: &mut Vec<u8>) {
    match v {
        Value::Object(map) => {
            let mut keys: Vec<&String> = map.keys().collect();
            keys.sort();
            out.push(b'{');
            for (i, k) in keys.into_iter().enumerate() {
                if i > 0 {
                    out.push(b',');
                }
                scalar(k, out);
                out.push(b':');
                write(&map[k], out);
            }
            out.push(b'}');
        }
        Value::Array(items) => {
            out.push(b'[');
            for (i, item) in items.iter().enumerate() {
                if i > 0 {
                    out.push(b',');
                }
                write(item, out);
            }
            out.push(b']');
        }
        Value::Number(n) if n.is_f64() && n.as_f64() == Some(0.0) => {
            out.extend_from_slice(b"0.0");
        }
        other => scalar(other, out),
    }
}

/// The canonical text of a table of numbers by target and name, written straight from the
/// table: the same text as [`canonical`] of the table as one value (D-094). Both maps are in
/// key order already. A number is written as `serde_json` writes it, zero as `0.0`, and one
/// that is not finite as `null`, as converting it to a value would.
#[must_use]
pub fn canonical_table(table: &BTreeMap<String, BTreeMap<&'static str, f64>>) -> String {
    let mut out = Vec::new();
    out.push(b'{');
    for (i, (target, values)) in table.iter().enumerate() {
        if i > 0 {
            out.push(b',');
        }
        scalar(target.as_str(), &mut out);
        out.extend_from_slice(b":{");
        for (j, (name, x)) in values.iter().enumerate() {
            if j > 0 {
                out.push(b',');
            }
            scalar(*name, &mut out);
            out.push(b':');
            if *x == 0.0 {
                out.extend_from_slice(b"0.0");
            } else if x.is_finite() {
                scalar(x, &mut out);
            } else {
                out.extend_from_slice(b"null");
            }
        }
        out.push(b'}');
    }
    out.push(b'}');
    String::from_utf8(out).unwrap_or_default()
}

/// A string, number, true, false or null, as `serde_json` writes it.
fn scalar<T: serde::Serialize + ?Sized>(v: &T, out: &mut Vec<u8>) {
    // Writing into memory cannot fail, and these values always serialise.
    let _ = serde_json::to_writer(out, v);
}

/// SHA-256 of the text `write` gives in pieces, as 64 lower-case hex digits: the same as
/// [`sha256_hex`] of the pieces joined, without joining them (D-094).
#[must_use]
pub fn sha256_hex_of(write: impl FnOnce(&mut dyn FnMut(&[u8]))) -> String {
    let mut h = Sha256::new();
    write(&mut |piece| h.update(piece));
    h.finalize().iter().map(|b| format!("{b:02x}")).collect()
}

/// SHA-256 of `text`, as 64 lower-case hex digits.
#[must_use]
pub fn sha256_hex(text: &str) -> String {
    Sha256::digest(text.as_bytes())
        .iter()
        .map(|b| format!("{b:02x}"))
        .collect()
}
