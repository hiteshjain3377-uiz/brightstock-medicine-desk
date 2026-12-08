//! MEDIco Local app core, shared by the Windows desktop build and the Android build.
mod local_commands;
use local_commands::*;
use std::sync::Mutex;
use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default().plugin(tauri_plugin_dialog::init());

    // Updater and process restart are desktop-only plugins.
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    let builder = builder
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_updater::Builder::new().build());

    builder
        .setup(|app| {
            // Missing configuration does not create an empty pharmacy database.
            // A missing drive is reported by commands instead of overwriting data.
            let db = load(app.handle()).unwrap_or(None);
            app.manage(NativeLocalState(Mutex::new(db)));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            local_pick_folder,
            local_platform,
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
            local_dump,
            local_save_export
        ])
        .run(tauri::generate_context!())
        .expect("MEDIco Local could not start");
}
