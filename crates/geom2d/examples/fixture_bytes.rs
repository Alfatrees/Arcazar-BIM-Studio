//! The native half of check V12: runs the fixture set and 200 random cases, and writes
//! every result as raw bytes. `just geometry-same` compares the file with the WebAssembly
//! run's.
//!
//! Usage: `fixture_bytes <fixtures.json> <output file>`

use std::process::ExitCode;

fn main() -> ExitCode {
    let args: Vec<String> = std::env::args().collect();
    let [_, input, output] = args.as_slice() else {
        eprintln!("usage: fixture_bytes <fixtures.json> <output file>");
        return ExitCode::FAILURE;
    };
    let text = match std::fs::read_to_string(input) {
        Ok(t) => t,
        Err(e) => {
            eprintln!("cannot read {input}: {e}");
            return ExitCode::FAILURE;
        }
    };
    let bytes = match geom2d::testkit_bytes::fixture_bytes(&text) {
        Ok(b) => b,
        Err(e) => {
            eprintln!("cannot run the fixtures: {e}");
            return ExitCode::FAILURE;
        }
    };
    if let Some(folder) = std::path::Path::new(output).parent() {
        let _ = std::fs::create_dir_all(folder);
    }
    if let Err(e) = std::fs::write(output, &bytes) {
        eprintln!("cannot write {output}: {e}");
        return ExitCode::FAILURE;
    }
    println!("native: {} bytes written to {output}", bytes.len());
    ExitCode::SUCCESS
}
