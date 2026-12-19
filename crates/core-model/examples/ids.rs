//! Writes the catalogue's IDS 1.0 files, one per stage, into the folder given (B0.11, R11):
//! `cargo run -p core-model --example ids -- <folder>`. A stage with nothing required gets no file.

use std::path::PathBuf;

fn main() -> std::process::ExitCode {
    let Some(folder) = std::env::args().nth(1).map(PathBuf::from) else {
        eprintln!("give the folder to write into");
        return std::process::ExitCode::FAILURE;
    };
    let bundle = core_model::Bundle::standard();
    let c = bundle.catalogue();
    for stage in &c.stages {
        if let Ok(xml) = c.ids(stage) {
            let file = folder.join(format!("arcazar-{stage}.ids"));
            if let Err(e) = std::fs::write(&file, xml) {
                eprintln!("{}: {e}", file.display());
                return std::process::ExitCode::FAILURE;
            }
            println!("{}", file.display());
        }
    }
    std::process::ExitCode::SUCCESS
}
