//! Maintenance commands for staged Local cutover; no online fallback.
use medico_local_core::{LocalDatabase, Status};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::{fs, path::PathBuf, sync::Mutex};
use tauri::{Manager, State};
#[cfg(not(any(target_os = "android", target_os = "ios")))]
use tauri_plugin_dialog::DialogExt;

pub struct NativeLocalState(pub Mutex<Option<LocalDatabase>>);
#[derive(Serialize, Deserialize)]
pub struct Location {
    pub folder: PathBuf,
    pub store_id: String,
}
fn path(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let dir = app.path().app_config_dir().map_err(|e| e.to_string())?;
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(dir.join("medico-local-location.json"))
}
fn save(app: &tauri::AppHandle, location: &Location) -> Result<(), String> {
    let path = path(app)?;
    let staged = path.with_extension("tmp");
    fs::write(
        &staged,
        serde_json::to_vec(location).map_err(|e| e.to_string())?,
    )
    .map_err(|e| e.to_string())?;
    fs::rename(staged, path).map_err(|e| e.to_string())
}
pub fn load(app: &tauri::AppHandle) -> Result<Option<LocalDatabase>, String> {
    let p = path(app)?;
    if !p.exists() {
        return Ok(None);
    }
    let location: Location = serde_json::from_slice(&fs::read(p).map_err(|e| e.to_string())?)
        .map_err(|e| e.to_string())?;
    LocalDatabase::open(&location.folder, &location.store_id).map(Some)
}
#[cfg(not(any(target_os = "android", target_os = "ios")))]
#[tauri::command]
pub fn local_pick_folder(app: tauri::AppHandle) -> Option<String> {
    app.dialog()
        .file()
        .blocking_pick_folder()
        .and_then(|p| p.into_path().ok())
        .map(|p| p.to_string_lossy().into())
}
/// Phones have no folder picker. `place` is "app" (private app storage, default) or "storage"
/// (the app's own folder in phone storage); neither needs a storage permission. Each store gets its own subfolder.
#[cfg(any(target_os = "android", target_os = "ios"))]
#[tauri::command]
pub fn local_pick_folder(
    app: tauri::AppHandle,
    place: Option<String>,
    store_id: Option<String>,
) -> Option<String> {
    let base = match place.as_deref() {
        Some("storage") => app.path().document_dir().ok()?.join("MEDIco Data"),
        _ => app.path().app_data_dir().ok()?.join("pharmacy-data"),
    };
    let dir = match store_id {
        Some(id) => {
            let safe: String = id
                .chars()
                .filter(|c| c.is_ascii_alphanumeric() || *c == '-')
                .collect();
            if safe.is_empty() {
                base
            } else {
                base.join(safe)
            }
        }
        None => base,
    };
    fs::create_dir_all(&dir).ok()?;
    Some(dir.to_string_lossy().into())
}
/// Operating system of the running app ("windows", "android", ...), so the screen can offer phone setup.
#[tauri::command]
pub fn local_platform() -> &'static str {
    std::env::consts::OS
}
#[tauri::command]
pub fn local_status(state: State<NativeLocalState>) -> Result<Status, String> {
    let db = state.0.lock().map_err(|e| e.to_string())?;
    db.as_ref().ok_or("No pharmacy database opened")?.status()
}
#[tauri::command]
pub fn local_unlock(password: String, state: State<NativeLocalState>) -> Result<(), String> {
    state
        .0
        .lock()
        .map_err(|e| e.to_string())?
        .as_mut()
        .ok_or("No pharmacy database opened")?
        .unlock(&password)
}
#[tauri::command]
pub fn local_lock(state: State<NativeLocalState>) -> Result<(), String> {
    if let Some(db) = state.0.lock().map_err(|e| e.to_string())?.as_mut() {
        db.lock();
    }
    Ok(())
}
#[tauri::command]
pub fn local_open(
    folder: String,
    store_id: String,
    password: String,
    app: tauri::AppHandle,
    state: State<NativeLocalState>,
) -> Result<Status, String> {
    let location = Location {
        folder: folder.into(),
        store_id,
    };
    let mut db = LocalDatabase::open(&location.folder, &location.store_id)?;
    db.unlock(&password)?;
    let status = db.status()?;
    save(&app, &location)?;
    *state.0.lock().map_err(|e| e.to_string())? = Some(db);
    Ok(status)
}
#[tauri::command]
pub fn local_backup(state: State<NativeLocalState>) -> Result<String, String> {
    let db = state.0.lock().map_err(|e| e.to_string())?;
    db.as_ref()
        .ok_or("No pharmacy database opened")?
        .backup(false)
        .map(|p| p.to_string_lossy().into())
}
#[tauri::command]
pub fn local_restore(source: String, state: State<NativeLocalState>) -> Result<(), String> {
    state
        .0
        .lock()
        .map_err(|e| e.to_string())?
        .as_mut()
        .ok_or("No pharmacy database opened")?
        .restore(&PathBuf::from(source))
}
#[tauri::command]
pub fn local_move(
    destination: String,
    app: tauri::AppHandle,
    state: State<NativeLocalState>,
) -> Result<(), String> {
    let mut guard = state.0.lock().map_err(|e| e.to_string())?;
    let db = guard.as_ref().ok_or("No pharmacy database opened")?;
    let old = db.status()?;
    let destination = PathBuf::from(destination);
    db.copy_to_location(&destination)?;
    let next = db.reopen_at(&destination)?;
    save(
        &app,
        &Location {
            folder: destination,
            store_id: old.store_id,
        },
    )?;
    *guard = Some(next);
    Ok(())
}
#[tauri::command]
pub fn local_import(
    collections: std::collections::BTreeMap<String, Vec<Value>>,
    state: State<NativeLocalState>,
) -> Result<usize, String> {
    state
        .0
        .lock()
        .map_err(|e| e.to_string())?
        .as_mut()
        .ok_or("No pharmacy database opened")?
        .import_browser(&collections)
}
#[tauri::command]
pub fn local_list(
    collection: String,
    state: State<NativeLocalState>,
) -> Result<Vec<Value>, String> {
    state
        .0
        .lock()
        .map_err(|e| e.to_string())?
        .as_ref()
        .ok_or("No pharmacy database opened")?
        .list(&collection)
}

// Writes reach the file only through local_mirror (validated, store-bound, atomic).
// Arbitrary SQL is never exposed to the webview.

#[tauri::command]
pub fn local_create(
    folder: String,
    store_id: String,
    password: String,
    app: tauri::AppHandle,
    state: State<NativeLocalState>,
) -> Result<Status, String> {
    let location = Location { folder: folder.into(), store_id };
    let db = LocalDatabase::create(&location.folder, &location.store_id, &password)?;
    let status = db.status()?;
    save(&app, &location)?;
    *state.0.lock().map_err(|e| e.to_string())? = Some(db);
    Ok(status)
}
#[tauri::command]
pub fn local_mirror(
    request_id: String,
    changes: Vec<medico_local_core::Mutation>,
    state: State<NativeLocalState>,
) -> Result<(), String> {
    state.0.lock().map_err(|e| e.to_string())?
        .as_mut().ok_or("No pharmacy database opened")?
        .mirror(&request_id, &changes)
}
#[tauri::command]
pub fn local_dump(
    state: State<NativeLocalState>,
) -> Result<std::collections::BTreeMap<String, Vec<Value>>, String> {
    state.0.lock().map_err(|e| e.to_string())?
        .as_ref().ok_or("No pharmacy database opened")?
        .dump()
}

fn sanitize_export_filename(filename: &str) -> String {
    let base = std::path::Path::new(filename)
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("export.bin");
    let cleaned: String = base
        .chars()
        .map(|c| match c {
            '<' | '>' | ':' | '"' | '/' | '\\' | '|' | '?' | '*' => '_',
            c if c.is_control() => '_',
            c => c,
        })
        .collect();
    let trimmed = cleaned.trim_matches(|c: char| c == ' ' || c == '.');
    if trimmed.is_empty() {
        "export.bin".to_string()
    } else {
        trimmed.to_string()
    }
}

#[cfg(not(any(target_os = "android", target_os = "ios")))]
#[tauri::command]
pub fn local_save_export(
    app: tauri::AppHandle,
    filename: String,
    bytes: Vec<u8>,
) -> Result<Option<String>, String> {
    let safe_name = sanitize_export_filename(&filename);
    let mut dialog = app.dialog().file().set_file_name(&safe_name);
    if let Ok(dir) = app.path().download_dir() {
        dialog = dialog.set_directory(dir);
    }
    let Some(file_path) = dialog.blocking_save_file() else {
        return Ok(None);
    };
    let dest = file_path.into_path().map_err(|e| e.to_string())?;
    if let Some(parent) = dest.parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    fs::write(&dest, &bytes).map_err(|e| e.to_string())?;
    Ok(Some(dest.to_string_lossy().into_owned()))
}

#[cfg(any(target_os = "android", target_os = "ios"))]
#[tauri::command]
pub fn local_save_export(
    app: tauri::AppHandle,
    filename: String,
    bytes: Vec<u8>,
) -> Result<Option<String>, String> {
    let safe_name = sanitize_export_filename(&filename);
    let mut candidates: Vec<PathBuf> = Vec::new();
    if let Ok(dir) = app.path().download_dir() {
        candidates.push(dir);
    }
    if let Ok(dir) = app.path().document_dir() {
        candidates.push(dir.join("MEDIco Exports"));
    }
    if let Ok(dir) = app.path().app_data_dir() {
        candidates.push(dir.join("exports"));
    }

    let mut last_err = String::from("No writable folder found on this device");
    for dir in candidates {
        if let Err(e) = fs::create_dir_all(&dir) {
            last_err = e.to_string();
            continue;
        }
        let dest = dir.join(&safe_name);
        match fs::write(&dest, &bytes) {
            Ok(()) => return Ok(Some(dest.to_string_lossy().into_owned())),
            Err(e) => last_err = e.to_string(),
        }
    }
    Err(last_err)
}
