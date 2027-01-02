/// The commands a page may call. Each window's page is given only its own, in `capabilities/`.
const COMMANDS: &[&str] = &[
    "start_state",
    "choose_folder",
    "copy_present",
    "choose_person",
    "begin",
    "find_folder",
    "no_copy",
    "session_code",
    "open_outside",
    "show_folder",
    "new_window",
    "may_close",
];

fn main() {
    // The start screen is our own page inside the program, so it carries the fonts itself.
    let fonts = "../../../packs/report-templates/feasibility-1/fonts";
    println!("cargo::rerun-if-changed={fonts}");
    for font in ["Geist-Regular.ttf", "Geist-SemiBold.ttf"] {
        std::fs::copy(format!("{fonts}/{font}"), format!("start/{font}")).expect("the font");
    }
    let manifest = tauri_build::AppManifest::new().commands(COMMANDS);
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(manifest))
        .expect("the shell's settings are right");
}
