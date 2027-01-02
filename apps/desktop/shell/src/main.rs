//! The window of Arcazar BIM Studio, and the life of the programs behind it (B1.22).
//!
//! It starts our server, which starts the database, shows a start screen of its own meanwhile, and
//! then opens the screens that the server sends. Their page may call the commands of
//! `capabilities/page.json` and no others.

#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod code;
mod job;
mod server;

use code::Secret;
use job::Job;
use rfd::{MessageButtons, MessageDialog, MessageDialogResult, MessageLevel};
use serde::{Deserialize, Serialize};
use server::{Said, Server};
use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, AtomicU32, Ordering::SeqCst};
use std::sync::{Arc, Mutex, MutexGuard};
use std::time::{Duration, Instant};
use tauri::webview::NewWindowResponse;
use tauri::{AppHandle, Manager, State, Url, WebviewUrl, WebviewWindowBuilder, WindowEvent};

const NAME: &str = "Arcazar BIM Studio";
/// How long a page may take to say whether it may close, and the server to stop (R20).
const PAGE_ANSWERS: Duration = Duration::from_secs(10);
const SERVER_STOPS: Duration = Duration::from_secs(20);
/// A server that ends by itself is started again so often in this time (R22).
const RESTARTS: usize = 3;
const WITHIN: Duration = Duration::from_secs(600);

/// What the start screen shows.
#[derive(Clone, Serialize, Default)]
struct StartState {
    /// `ask` for the folder at the first start; then what is being done; or `failed`.
    step: &'static str,
    message: String,
    folder: String,
    /// Whose projects stand in the earlier folder, where one of them must be chosen.
    persons: Vec<server::Person>,
    /// The folder is not where it was: the person is asked to show it.
    gone: bool,
}

/// Kept for this Windows person, outside the data folder: where that folder is.
#[derive(Serialize, Deserialize)]
struct Place {
    data: PathBuf,
    /// The first window as it was closed last: left, top, width and height, and whether it filled
    /// the screen.
    #[serde(default)]
    window: Option<(f64, f64, f64, f64, bool)>,
}

struct Shell {
    program: PathBuf,
    job: Job,
    secret: Secret,
    state: Mutex<StartState>,
    data: Mutex<PathBuf>,
    address: Mutex<Option<Url>>,
    server: Mutex<Option<Server>>,
    restarts: Mutex<Vec<Instant>>,
    closing: AtomicBool,
    /// Until this folder has started once.
    first: AtomicBool,
    /// A person has worked in this folder before, so it is never made anew.
    kept: AtomicBool,
    windows: AtomicU32,
    /// The windows that were asked whether they may close, and have not answered.
    asked: Mutex<HashMap<String, Instant>>,
}

type Held = Arc<Shell>;

/// A lock that another thread broke is still good here: each holds one plain value.
fn held<T>(lock: &Mutex<T>) -> MutexGuard<'_, T> {
    lock.lock().unwrap_or_else(|broken| broken.into_inner())
}

impl Shell {
    fn show(&self, step: &'static str, message: &str) {
        *held(&self.state) = StartState {
            step,
            message: message.to_owned(),
            folder: held(&self.data).display().to_string(),
            persons: Vec::new(),
            gone: false,
        };
    }
}

fn place_file(app: &AppHandle) -> PathBuf {
    app.path()
        .app_config_dir()
        .unwrap_or_else(|_| PathBuf::from("."))
        .join("place.json")
}

fn read_place(app: &AppHandle) -> Option<Place> {
    serde_json::from_str(&std::fs::read_to_string(place_file(app)).ok()?).ok()
}

fn keep_place(app: &AppHandle, place: &Place) {
    let file = place_file(app);
    let _ = file.parent().map(std::fs::create_dir_all);
    let _ = std::fs::write(file, serde_json::to_string(place).unwrap_or_default());
}

/// Remembers where a window stands, for the first one of the next start.
fn keep_window(window: &tauri::Window) -> Option<()> {
    let app = window.app_handle();
    let mut place = read_place(app)?;
    let filled = window.is_maximized().ok()?;
    if window.is_minimized().ok()? {
        return None;
    }
    let scale = window.scale_factor().ok()?;
    let at = window.outer_position().ok()?.to_logical::<f64>(scale);
    let size = window.inner_size().ok()?.to_logical::<f64>(scale);
    // A window that fills the screen keeps the size it had before.
    place.window = match place.window {
        Some((x, y, w, h, _)) if filled => Some((x, y, w, h, true)),
        _ => Some((at.x, at.y, size.width, size.height, filled)),
    };
    keep_place(app, &place);
    Some(())
}

// The commands of the start screen.

#[tauri::command]
fn start_state(shell: State<'_, Held>) -> StartState {
    held(&shell.state).clone()
}

/// Lets the person choose a folder; gives it with what is wrong with it.
#[tauri::command]
async fn choose_folder(
    shell: State<'_, Held>,
    folder: Option<String>,
) -> Result<(String, Vec<String>), String> {
    let chosen = match folder {
        Some(named) => PathBuf::from(named),
        None => match rfd::AsyncFileDialog::new()
            .set_title("Where should your projects be kept?")
            .pick_folder()
            .await
        {
            // Our own folder inside the one they chose, unless they chose an empty or former one.
            Some(found) => ours_in(found.path()),
            None => held(&shell.data).clone(),
        },
    };
    let faults = server::place_faults(&shell.program, &chosen, &shell.job)?;
    *held(&shell.data) = chosen.clone();
    Ok((chosen.display().to_string(), faults))
}

fn ours_in(folder: &Path) -> PathBuf {
    let empty = folder.read_dir().is_ok_and(|mut f| f.next().is_none());
    if empty || folder.join("arcazar.json").is_file() {
        folder.to_owned()
    } else {
        folder.join("Arcazar")
    }
}

/// Starts, on the folder shown: after the question of the first start, and by Try again. A first
/// start that failed asks again.
#[tauri::command]
fn begin(app: AppHandle, shell: State<'_, Held>) {
    if shell.first.load(SeqCst) && held(&shell.state).step == "failed" {
        return shell.show("ask", "");
    }
    start_server(&app, &shell, None);
}

/// The folder was moved: the person shows where it is now. One that holds no projects is offered as
/// a new folder, in the words of the first start.
#[tauri::command]
async fn find_folder(app: AppHandle, shell: State<'_, Held>) -> Result<(), String> {
    let chosen = rfd::AsyncFileDialog::new()
        .set_title("Where are your projects now? Choose their folder.")
        .pick_folder()
        .await;
    if let Some(found) = chosen {
        let folder = ours_in(found.path());
        let there = folder.join("arcazar.json").is_file();
        *held(&shell.data) = folder;
        if there {
            start_server(&app, &shell, None);
        } else {
            shell.first.store(true, SeqCst);
            shell.kept.store(false, SeqCst);
            shell.show("ask", "");
        }
    }
    Ok(())
}

/// The first start with the projects of the earlier application, whose folder the person shows.
#[tauri::command]
async fn copy_present(app: AppHandle, shell: State<'_, Held>) -> Result<(), String> {
    let chosen = rfd::AsyncFileDialog::new()
        .set_title("Where is the earlier Arcazar? Choose its folder.")
        .pick_folder()
        .await;
    if let Some(earlier) = chosen {
        start_server(&app, &shell, Some(earlier.path()));
    }
    Ok(())
}

/// None of the persons: the copy is taken away again, and the first start asks as before.
#[tauri::command]
async fn no_copy(shell: State<'_, Held>) -> Result<(), String> {
    let running = held(&shell.server).take();
    shell.show("database", "");
    if let Some(mut running) = running {
        running.stop(SERVER_STOPS);
    }
    shell.show("ask", "");
    Ok(())
}

/// Whose projects are wanted, of those the start screen names.
#[tauri::command]
fn choose_person(shell: State<'_, Held>, user: &str) {
    let known = held(&shell.state).persons.iter().any(|p| p.user == user);
    if known && let Some(running) = held(&shell.server).as_mut() {
        shell.show("copying", "");
        running.answer(user);
    }
}

// The commands of the page.

#[tauri::command]
fn session_code(shell: State<'_, Held>) -> String {
    shell.secret.code()
}

#[tauri::command]
fn open_outside(url: Url) -> Result<(), String> {
    outside(&url)
}

/// Shows one of two folders. The page names which, and never a path.
#[tauri::command]
fn show_folder(shell: State<'_, Held>, which: &str) -> Result<(), String> {
    let data = held(&shell.data).clone();
    let folder = match which {
        "data" => data,
        // A start that failed early has no log yet.
        "logs" if data.join("logs").is_dir() => data.join("logs"),
        "logs" => data,
        _ => return Err("no such folder".into()),
    };
    open_with_windows(folder.as_os_str())
}

#[tauri::command]
async fn new_window(app: AppHandle, path: String) -> Result<(), String> {
    open_page(&app, &path).map_err(|e| e.to_string())
}

/// The page's answer to being asked whether its window may close.
#[tauri::command]
fn may_close(window: tauri::WebviewWindow, shell: State<'_, Held>, may: bool) {
    if held(&shell.asked).remove(window.label()).is_some() && may {
        let _ = window.destroy();
    }
}

// Addresses outside.

/// Opens an address of the internet in the person's ordinary browser (R24). Some authorities' pages
/// have no `https`.
fn outside(url: &Url) -> Result<(), String> {
    if !matches!(url.scheme(), "https" | "http") {
        return Err("only an address of the internet is opened".into());
    }
    open_with_windows(url.as_str().as_ref())
}

#[cfg(windows)]
fn open_with_windows(what: &std::ffi::OsStr) -> Result<(), String> {
    use std::os::windows::ffi::OsStrExt;
    use windows_sys::Win32::UI::{Shell::ShellExecuteW, WindowsAndMessaging::SW_SHOWNORMAL};
    let wide = |s: &std::ffi::OsStr| s.encode_wide().chain([0]).collect::<Vec<u16>>();
    let (verb, what) = (wide("open".as_ref()), wide(what));
    let none = std::ptr::null();
    let done = unsafe {
        ShellExecuteW(
            std::ptr::null_mut(),
            verb.as_ptr(),
            what.as_ptr(),
            none,
            none,
            SW_SHOWNORMAL,
        )
    };
    // Windows answers a number over 32 when it worked.
    if done as usize > 32 {
        Ok(())
    } else {
        Err("Windows could not open it".into())
    }
}

#[cfg(not(windows))]
fn open_with_windows(_: &std::ffi::OsStr) -> Result<(), String> {
    Err("only on Windows".into())
}

// The life of the server.

fn start_server(app: &AppHandle, shell: &Held, copy_from: Option<&Path>) {
    let mut running = held(&shell.server);
    if running.as_mut().is_some_and(|s| !s.ended()) {
        return;
    }
    shell.show("database", "");
    let data = held(&shell.data).clone();
    let (to_app, to_shell, kept) = (app.clone(), shell.clone(), data.clone());
    let told = move |said| match said {
        Said::Making => to_shell.show("making", ""),
        Said::Copying => to_shell.show("copying", ""),
        Said::Persons { persons } => {
            to_shell.show("persons", "");
            held(&to_shell.state).persons = persons;
        }
        Said::Database => to_shell.show("database", ""),
        Said::Tables => to_shell.show("tables", ""),
        Said::Server => to_shell.show("server", ""),
        Said::Ready { address } => {
            keep_place(
                &to_app,
                &Place {
                    data: kept.clone(),
                    window: read_place(&to_app).and_then(|p| p.window),
                },
            );
            to_shell.first.store(false, SeqCst);
            to_shell.kept.store(true, SeqCst);
            ready(&to_app, &to_shell, &address);
        }
        Said::Failed { code, message } => {
            to_shell.show("failed", &message);
            held(&to_shell.state).gone = code == "infra.localdb.folder_gone";
        }
    };
    match Server::start(
        &shell.program,
        &data,
        shell.kept.load(SeqCst),
        copy_from,
        &shell.secret,
        &shell.job,
        told,
    ) {
        Ok(started) => *running = Some(started),
        Err(_) => cannot_start(
            shell,
            "a file of the program is missing; install Arcazar again, your projects stay",
        ),
    }
}

fn cannot_start(shell: &Shell, reason: &str) {
    let folder = held(&shell.data).display().to_string();
    shell.show(
        "failed",
        &format!(
            "Arcazar could not start: {reason}. Your projects are in {folder}; do not delete it. \
             Press Try again. If it fails again, restart the computer and open Arcazar once more."
        ),
    );
}

fn ready(app: &AppHandle, shell: &Held, address: &str) {
    let Ok(url) = Url::parse(address) else {
        return cannot_start(shell, "the part that keeps your work did not answer");
    };
    *held(&shell.address) = Some(url);
    // After a restart the pages are there, and go on by themselves.
    let open = app.webview_windows().keys().any(|k| k.starts_with("page-"));
    if !open && let Err(error) = open_page(app, "/") {
        return cannot_start(shell, &format!("the window did not open ({error})"));
    }
    if let Some(start) = app.get_webview_window("start") {
        let _ = start.destroy();
    }
}

/// Looks every half second whether the server still runs, and starts it again when it does not.
/// Where that fails, the start screen comes back once with the reason.
fn watch(app: &AppHandle, shell: &Held) {
    let mut told = false;
    loop {
        std::thread::sleep(Duration::from_millis(500));
        if shell.closing.load(SeqCst) {
            return;
        }
        for (label, since) in held(&shell.asked).clone() {
            if since.elapsed() > PAGE_ANSWERS {
                held(&shell.asked).remove(&label);
                ask_the_person(app, &label);
            }
        }
        if held(&shell.state).step == "failed" {
            if !told {
                let _ = open_start(app);
            }
            told = true;
            continue;
        }
        told = false;
        if !held(&shell.server).as_mut().is_some_and(Server::ended) {
            continue;
        }
        // It may just have said why, and its line is still on the way.
        std::thread::sleep(Duration::from_millis(300));
        if held(&shell.state).step == "failed" {
            continue;
        }
        *held(&shell.server) = None;
        let mut restarts = held(&shell.restarts);
        restarts.retain(|t| t.elapsed() < WITHIN);
        if restarts.len() < RESTARTS {
            restarts.push(Instant::now());
            drop(restarts);
            start_server(app, shell, None);
        } else {
            restarts.clear();
            cannot_start(shell, "it stopped three times in ten minutes");
        }
    }
}

/// The page did not answer in time.
fn ask_the_person(app: &AppHandle, label: &str) {
    let Some(window) = app.get_webview_window(label) else {
        return;
    };
    let close = MessageDialog::new()
        .set_level(MessageLevel::Warning)
        .set_title(NAME)
        .set_description(
            "This window does not answer. Changes it has not yet saved would be lost. Close it?",
        )
        .set_buttons(MessageButtons::YesNo)
        .show();
    if close == MessageDialogResult::Yes {
        let _ = window.destroy();
    }
}

// The windows.

fn open_start(app: &AppHandle) -> tauri::Result<()> {
    if let Some(there) = app.get_webview_window("start") {
        return there.set_focus();
    }
    WebviewWindowBuilder::new(app, "start", WebviewUrl::App("index.html".into()))
        .title(NAME)
        .inner_size(620.0, 460.0)
        .resizable(false)
        .center()
        .build()
        .map(|_| ())
}

/// Opens a window on a page of ours. `path` is a path of our own address, and nothing else.
fn open_page(app: &AppHandle, path: &str) -> tauri::Result<()> {
    let shell = app.state::<Held>();
    let Some(home) = held(&shell.address).clone() else {
        return open_start(app);
    };
    let mut url = home.join(path).unwrap_or_else(|_| home.clone());
    if url.origin() != home.origin() {
        url = home.clone();
    }
    let number = shell.windows.fetch_add(1, SeqCst) + 1;
    let was = read_place(app).and_then(|p| p.window);
    let mut window =
        WebviewWindowBuilder::new(app, format!("page-{number}"), WebviewUrl::External(url));
    window = match was {
        // Only where a screen still is: one may have been unplugged since.
        Some((x, y, w, h, filled))
            if number == 1
                && app
                    .monitor_from_point(x + 60.0, y + 20.0)
                    .is_ok_and(|m| m.is_some()) =>
        {
            window.inner_size(w, h).position(x, y).maximized(filled)
        }
        _ => window.inner_size(1440.0, 900.0).maximized(number == 1),
    };
    window
        .title(NAME)
        .min_inner_size(900.0, 600.0)
        // The page's own storage stands in the data folder, with everything else of the person.
        .data_directory(held(&shell.data).join("window"))
        .initialization_script(include_str!("page.js"))
        // The page takes files that are dropped on it.
        .disable_drag_drop_handler()
        .zoom_hotkeys_enabled(true)
        .on_navigation({
            let home = home.clone();
            move |to| {
                let ours = to.origin() == home.origin() || to.scheme() == "blob";
                if !ours {
                    let _ = outside(to);
                }
                ours
            }
        })
        .on_new_window({
            let app = app.clone();
            move |to, _| {
                if to.origin() == home.origin() {
                    // Not from inside this call, in which Windows waits for the answer.
                    let app = app.clone();
                    std::thread::spawn(move || open_page(&app, to.path()));
                } else {
                    let _ = outside(&to);
                }
                NewWindowResponse::Deny
            }
        })
        .build()
        .map(|_| ())
}

fn on_window(window: &tauri::Window, event: &WindowEvent) {
    let shell = window.state::<Held>();
    match event {
        WindowEvent::CloseRequested { api, .. } if window.label().starts_with("page-") => {
            api.prevent_close();
            keep_window(window);
            held(&shell.asked)
                .entry(window.label().to_owned())
                .or_insert_with(Instant::now);
            if let Some(page) = window.app_handle().get_webview_window(window.label()) {
                let _ = page.eval("window.arcazarShell.asked()");
            }
        }
        WindowEvent::Destroyed => {
            held(&shell.asked).remove(window.label());
        }
        _ => {}
    }
}

/// The last window is closed: the server stops, then the database, then we end (R20).
fn stop(shell: &Shell) {
    if shell.closing.swap(true, SeqCst) {
        return;
    }
    if let Some(mut running) = held(&shell.server).take() {
        running.stop(SERVER_STOPS);
    }
    shell.job.end();
}

/// The folder that holds our programs: the one of this program, or the one named for trials.
fn program_folder() -> PathBuf {
    std::env::current_exe()
        .ok()
        .and_then(|exe| exe.parent().map(Path::to_owned))
        .unwrap_or_default()
}

/// `--data <folder>` names the data folder for this start, in place of the kept one.
fn named_data() -> Option<PathBuf> {
    let mut given = std::env::args_os().skip_while(|a| a != "--data");
    given.nth(1).map(PathBuf::from)
}

fn main() {
    let job = match Job::new() {
        Ok(job) => job,
        Err(error) => return plain_message(&error),
    };
    let app = tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _, _| {
            // A second start brings the window forward (R21).
            let windows = app.webview_windows();
            if let Some(window) = windows
                .values()
                .find(|w| w.is_focused().unwrap_or(false))
                .or_else(|| windows.values().next())
            {
                let _ = window.unminimize();
                let _ = window.set_focus();
            }
        }))
        .invoke_handler(tauri::generate_handler![
            start_state,
            choose_folder,
            copy_present,
            choose_person,
            begin,
            find_folder,
            no_copy,
            session_code,
            open_outside,
            show_folder,
            new_window,
            may_close
        ])
        .on_window_event(on_window)
        .setup(move |app| {
            let handle = app.handle().clone();
            let named = named_data();
            let place = read_place(&handle).map(|p| p.data);
            let kept = place.is_some() && named.as_ref().is_none_or(|n| Some(n) == place.as_ref());
            let known = named.or(place);
            let first = known.is_none();
            let data = match known {
                Some(data) => data,
                None => app.path().home_dir()?.join("Arcazar"),
            };
            let shell: Held = Arc::new(Shell {
                program: program_folder(),
                job,
                secret: Secret::new(),
                state: Mutex::default(),
                data: Mutex::new(data),
                address: Mutex::default(),
                server: Mutex::default(),
                restarts: Mutex::default(),
                closing: AtomicBool::new(false),
                first: AtomicBool::new(first),
                kept: AtomicBool::new(kept),
                windows: AtomicU32::new(0),
                asked: Mutex::default(),
            });
            app.manage(shell.clone());
            if first {
                shell.show("ask", "");
            } else {
                start_server(&handle, &shell, None);
            }
            open_start(&handle)?;
            std::thread::spawn(move || watch(&handle, &shell));
            Ok(())
        })
        .build(tauri::generate_context!());
    match app {
        Ok(app) => app.run(|app, event| {
            if let tauri::RunEvent::Exit = event {
                stop(&app.state::<Held>());
            }
        }),
        Err(error) => plain_message(&error.to_string()),
    }
}

/// Where no window can open, the same words stand in a plain message of Windows.
fn plain_message(error: &str) {
    MessageDialog::new()
        .set_level(MessageLevel::Error)
        .set_title(NAME)
        .set_description(format!(
            "Arcazar could not open its window ({error}). If Windows' web component WebView2 is \
             missing, install it from Microsoft, then start again. Your projects are safe."
        ))
        .show();
}
