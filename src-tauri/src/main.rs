#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
use enigo::{Button, Direction, Enigo, Mouse, Settings};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering::SeqCst};
use std::{thread, time::Duration};
use tauri::{AppHandle, Emitter, Manager};
use tauri_plugin_global_shortcut::GlobalShortcutExt;

// Each start or stop bumps RUN, so an old click thread notices and exits.
static RUN: AtomicU64 = AtomicU64::new(0);
static HOTKEY: AtomicBool = AtomicBool::new(false);

#[tauri::command]
fn who_am_i() -> (String, String) {
    let user = std::env::var("USER").or_else(|_| std::env::var("USERNAME"));
    let computer = gethostname::gethostname().to_string_lossy().into_owned();
    (computer, user.unwrap_or_else(|_| "Unknown user".into()))
}

#[tauri::command]
fn save_converted(name: String, data: Vec<u8>, app: AppHandle) -> Result<String, String> {
    use std::io::Write;
    let dir = app.path().download_dir().map_err(|e| e.to_string())?;
    let name = std::path::Path::new(&name).file_name().ok_or("Bad file name")?.to_string_lossy().into_owned();
    for n in 0..100 {
        let path = dir.join(if n == 0 { name.clone() } else { format!("{n}-{name}") });
        // create_new never overwrites an existing file
        match std::fs::OpenOptions::new().write(true).create_new(true).open(&path) {
            Ok(mut file) => {
                file.write_all(&data).map_err(|e| e.to_string())?;
                return Ok(path.display().to_string());
            }
            Err(e) if e.kind() == std::io::ErrorKind::AlreadyExists => continue,
            Err(e) => return Err(e.to_string()),
        }
    }
    Err("Too many files with that name".into())
}

#[tauri::command]
fn stop_clicking() {
    RUN.fetch_add(1, SeqCst);
}

#[tauri::command]
fn start_clicking(ms: u64, app: AppHandle) -> Result<(), String> {
    if cfg!(target_os = "linux") && std::env::var_os("WAYLAND_DISPLAY").is_some() {
        return Err("The autoclicker needs an X11 session, not Wayland.".into());
    }
    if !HOTKEY.load(SeqCst) {
        return Err("F8 is taken by another app, so clicking is disabled.".into());
    }
    let id = RUN.fetch_add(1, SeqCst) + 1;
    thread::spawn(move || {
        thread::sleep(Duration::from_secs(3));
        if RUN.load(SeqCst) != id {
            return;
        }
        let Ok(mut mouse) = Enigo::new(&Settings::default()) else {
            let _ = app.emit("clicker", "Could not control the mouse. Check permissions.");
            return;
        };
        while RUN.load(SeqCst) == id {
            if mouse.button(Button::Left, Direction::Click).is_err() {
                let _ = app.emit("clicker", "Clicking failed. Check permissions.");
                break;
            }
            thread::sleep(Duration::from_millis(ms.clamp(20, 10_000)));
        }
    });
    Ok(())
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .setup(|app| {
            let ok = app.global_shortcut().on_shortcut("F8", |app, _, _| {
                stop_clicking();
                let _ = app.emit("clicker", "Stopped.");
            });
            HOTKEY.store(ok.is_ok(), SeqCst);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![start_clicking, stop_clicking, who_am_i, save_converted])
        .run(tauri::generate_context!())
        .expect("failed to start Toolbox");
}
