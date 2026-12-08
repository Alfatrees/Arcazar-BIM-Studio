//! The command-line build of the core's entry point.
//!
//! - `core-cli run-script <file>`: runs a command script on an empty model and prints the
//!   answer, `{"ok": {"state_hash": …, "steps": …}}` (check V7).
//! - `core-cli empty-hash`: prints the state hash of an empty model.
//! - `core-cli schema`: prints the JSON Schema of the entry point (check V10).
//!
//! Exits with 1 and the error JSON text on failure.

use std::process::ExitCode;

fn main() -> ExitCode {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let out = match args
        .iter()
        .map(String::as_str)
        .collect::<Vec<_>>()
        .as_slice()
    {
        ["run-script", path] => match std::fs::read_to_string(path) {
            Ok(text) => core_api::run_script(&text),
            Err(e) => serde_json::json!({"error": {
                "code": "InvalidArgument",
                "message": format!("cannot read {path}: {e}")
            }})
            .to_string(),
        },
        ["schema"] => {
            return match core_api::schema::schema() {
                Ok(text) => {
                    print!("{text}");
                    ExitCode::SUCCESS
                }
                Err(e) => {
                    eprintln!("schema: {e}");
                    ExitCode::from(1)
                }
            };
        }
        ["empty-hash"] => {
            let request = r#"{"project":"0193d000000070008000000000000001","option":"0193d000000070008000000000000002"}"#;
            match core_api::Project::open(request) {
                Ok(p) => p.state_hash(),
                Err(e) => e,
            }
        }
        _ => {
            eprintln!("usage: core-cli run-script <file> | core-cli empty-hash | core-cli schema");
            return ExitCode::from(2);
        }
    };
    println!("{out}");
    if out.starts_with("{\"error\"") {
        ExitCode::from(1)
    } else {
        ExitCode::SUCCESS
    }
}
