// MENUfy desktop shell (Tauri 2).
//
// Owns the local SQLite file at <app_data_dir>/shop.db and exposes a small set
// of commands the React app can call via @tauri-apps/api/core `invoke()`.
//
// Build with `npm run tauri dev` (dev) or `npm run tauri build` (installers).

#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use rusqlite::{Connection, params};
use serde::{Deserialize, Serialize};
use std::{
    fs,
    path::PathBuf,
    sync::Mutex,
};
use tauri::{Manager, State};

// ---------- DB plumbing ----------

struct DbState(Mutex<Connection>);

fn db_path(app: &tauri::AppHandle) -> PathBuf {
    let dir = app
        .path()
        .app_data_dir()
        .expect("app data dir");
    fs::create_dir_all(&dir).ok();
    dir.join("shop.db")
}

fn open_db(path: &PathBuf) -> Connection {
    let conn = Connection::open(path).expect("open sqlite");
    conn.execute_batch(include_str!("../migrations/001_init.sql"))
        .expect("apply migrations");
    conn
}

// ---------- Commands ----------

#[derive(Serialize, Deserialize)]
struct QueryArgs {
    sql: String,
    #[serde(default)]
    params: Vec<serde_json::Value>,
}

#[tauri::command]
fn db_query(args: QueryArgs, state: State<DbState>) -> Result<Vec<serde_json::Value>, String> {
    let conn = state.0.lock().map_err(|e| e.to_string())?;
    let mut stmt = conn.prepare(&args.sql).map_err(|e| e.to_string())?;
    let col_count = stmt.column_count();
    let col_names: Vec<String> = (0..col_count)
        .map(|i| stmt.column_name(i).unwrap_or("?").to_string())
        .collect();

    let rows = stmt
        .query_map([], |row| {
            let mut obj = serde_json::Map::new();
            for (i, name) in col_names.iter().enumerate() {
                let v: rusqlite::types::Value = row.get(i).unwrap_or(rusqlite::types::Value::Null);
                let json = match v {
                    rusqlite::types::Value::Null => serde_json::Value::Null,
                    rusqlite::types::Value::Integer(n) => serde_json::Value::from(n),
                    rusqlite::types::Value::Real(f) => serde_json::Value::from(f),
                    rusqlite::types::Value::Text(s) => serde_json::Value::String(s),
                    rusqlite::types::Value::Blob(b) => serde_json::Value::String(base64_encode(&b)),
                };
                obj.insert(name.clone(), json);
            }
            Ok(serde_json::Value::Object(obj))
        })
        .map_err(|e| e.to_string())?;

    let mut out = Vec::new();
    for r in rows {
        out.push(r.map_err(|e| e.to_string())?);
    }
    Ok(out)
}

#[tauri::command]
fn db_execute(args: QueryArgs, state: State<DbState>) -> Result<usize, String> {
    let conn = state.0.lock().map_err(|e| e.to_string())?;
    conn.execute(&args.sql, params![]).map_err(|e| e.to_string())
}

#[tauri::command]
fn db_backup_to(dest_path: String, app: tauri::AppHandle) -> Result<String, String> {
    let src = db_path(&app);
    fs::copy(&src, &dest_path).map_err(|e| e.to_string())?;
    Ok(dest_path)
}

#[tauri::command]
fn db_restore_from(src_path: String, app: tauri::AppHandle) -> Result<(), String> {
    let dest = db_path(&app);
    fs::copy(&src_path, &dest).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
fn install_id(app: tauri::AppHandle) -> Result<String, String> {
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    fs::create_dir_all(&dir).ok();
    let file = dir.join("install_id");
    if let Ok(s) = fs::read_to_string(&file) {
        let trimmed = s.trim().to_string();
        if !trimmed.is_empty() {
            return Ok(trimmed);
        }
    }
    let new_id = uuid::Uuid::new_v4().to_string();
    fs::write(&file, &new_id).map_err(|e| e.to_string())?;
    Ok(new_id)
}

fn base64_encode(b: &[u8]) -> String {
    // tiny inline base64 (we don't want to pull a crate just for blob logging).
    const ALPHA: &[u8] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut out = String::new();
    for chunk in b.chunks(3) {
        let n = (chunk.get(0).copied().unwrap_or(0) as u32) << 16
            | (chunk.get(1).copied().unwrap_or(0) as u32) << 8
            | (chunk.get(2).copied().unwrap_or(0) as u32);
        out.push(ALPHA[((n >> 18) & 0x3f) as usize] as char);
        out.push(ALPHA[((n >> 12) & 0x3f) as usize] as char);
        out.push(if chunk.len() > 1 { ALPHA[((n >> 6) & 0x3f) as usize] as char } else { '=' });
        out.push(if chunk.len() > 2 { ALPHA[(n & 0x3f) as usize] as char } else { '=' });
    }
    out
}

fn main() {
    tauri::Builder::default()
        .setup(|app| {
            let path = db_path(app.handle());
            let conn = open_db(&path);
            app.manage(DbState(Mutex::new(conn)));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            db_query,
            db_execute,
            db_backup_to,
            db_restore_from,
            install_id
        ])
        .run(tauri::generate_context!())
        .expect("error while running MENUfy desktop");
}
