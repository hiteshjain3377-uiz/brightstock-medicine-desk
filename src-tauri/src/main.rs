//! MEDIco Local maintenance shell. Production pharmacy cutover remains gated.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
mod local_commands;
use local_commands::*;
use std::sync::Mutex;
use tauri::Manager;
fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .setup(|app| {
            // Missing configuration does not create an empty pharmacy database.
            // A missing drive is reported by commands instead of overwriting data.
            let db = load(app.handle()).unwrap_or(None);
            app.manage(NativeLocalState(Mutex::new(db)));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            local_pick_folder,
            local_status,
            local_unlock,
            local_lock,
            local_open,
            local_backup,
            local_restore,
            local_move,
            local_import,
            local_list,
            local_create,
            local_mirror,
            local_dump
        ])
        .run(tauri::generate_context!())
        .expect("MEDIco Local could not start");
}
