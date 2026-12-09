//! A DXF file is untrusted input (engineering rule 4.6): the reader must never panic on it.
//! The hand-written fixtures are mutated at random, line by line and byte by byte, and each
//! result is read. Seeded; replay with `GEOM_SEED=<seed>`.

use geom2d::LengthUnit;
use geom2d::testkit::{Rng, seed};
use interop::read_dxf_outlines;

const FILES: [&str; 4] = [
    "f5-metres.dxf",
    "f7-arc.dxf",
    "two-outlines.dxf",
    "hostile-text.dxf",
];
const RUNS: usize = 3000;
/// Values a mutated line may take: numbers at the edges, wrong types and DXF keywords.
const LINES: [&str; 16] = [
    "",
    "-1",
    "0",
    "1e308",
    "-1e308",
    "NaN",
    "inf",
    "99999999999",
    "-2147483649",
    "SECTION",
    "ENDSEC",
    "EOF",
    "VERTEX",
    "SEQEND",
    "LWPOLYLINE",
    "\u{0}\u{ff}",
];

#[test]
fn dxf_mutated_files_never_panic() {
    let mut rng = Rng::new(seed("dxf_mutated_files_never_panic", 20_261_210));
    let texts: Vec<String> = FILES
        .iter()
        .map(|f| {
            std::fs::read_to_string(format!(
                "{}/../../tests/dxf/{f}",
                env!("CARGO_MANIFEST_DIR")
            ))
            .unwrap()
        })
        .collect();
    let (mut read, mut refused) = (0, 0);
    for _ in 0..RUNS {
        let text = &texts[rng.int(0, texts.len() - 1)];
        let mut lines: Vec<String> = text.lines().map(str::to_string).collect();
        for _ in 0..rng.int(1, 4) {
            let i = rng.int(0, lines.len() - 1);
            match rng.int(0, 3) {
                0 => lines[i] = LINES[rng.int(0, LINES.len() - 1)].to_string(),
                1 => {
                    lines.remove(i);
                }
                2 => {
                    let copy = lines[i].clone();
                    lines.insert(i, copy);
                }
                _ => lines.truncate(i),
            }
            if lines.is_empty() {
                break;
            }
        }
        let mut bytes = lines.join("\n").into_bytes();
        if rng.chance(0.2) && !bytes.is_empty() {
            let k = rng.int(0, bytes.len() - 1);
            bytes[k] = (rng.next_u64() & 0xff) as u8;
        }
        let units = if rng.chance(0.5) {
            None
        } else {
            Some(LengthUnit::Metres)
        };
        match read_dxf_outlines(&bytes, units) {
            Ok(r) => {
                read += 1;
                for o in &r.outlines {
                    assert!(o.area.is_finite() && o.area > 0.0, "{o:?}");
                }
            }
            Err(_) => refused += 1,
        }
    }
    println!("{RUNS} mutated files: {read} read, {refused} refused, no panic");
}
