// MENUfy desktop shell (Tauri 2).
//
// Owns the local SQLite file at <app_data_dir>/shop.db and exposes a small set
// of commands the React app can call via @tauri-apps/api/core `invoke()`.

#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use rusqlite::{types::ValueRef, Connection, ToSql};
use serde::{Deserialize, Serialize};
use std::{fs, path::PathBuf, sync::Mutex};
use tauri::{Manager, State};

// ---------- DB plumbing ----------

struct DbState(Mutex<Connection>);

fn db_path(app: &tauri::AppHandle) -> PathBuf {
    let dir = app.path().app_data_dir().expect("app data dir");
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

/// Bind serde_json values as SQLite params.
fn json_to_sql(v: &serde_json::Value) -> Box<dyn ToSql> {
    match v {
        serde_json::Value::Null => Box::new(Option::<String>::None),
        serde_json::Value::Bool(b) => Box::new(*b as i64),
        serde_json::Value::Number(n) => {
            if let Some(i) = n.as_i64() {
                Box::new(i)
            } else if let Some(f) = n.as_f64() {
                Box::new(f)
            } else {
                Box::new(n.to_string())
            }
        }
        serde_json::Value::String(s) => Box::new(s.clone()),
        _ => Box::new(v.to_string()), // arrays/objects → JSON text
    }
}

#[tauri::command]
fn db_query(args: QueryArgs, state: State<DbState>) -> Result<Vec<serde_json::Value>, String> {
    let conn = state.0.lock().map_err(|e| e.to_string())?;
    let mut stmt = conn.prepare(&args.sql).map_err(|e| e.to_string())?;
    let col_count = stmt.column_count();
    let col_names: Vec<String> = (0..col_count)
        .map(|i| stmt.column_name(i).unwrap_or("?").to_string())
        .collect();

    let boxed: Vec<Box<dyn ToSql>> = args.params.iter().map(json_to_sql).collect();
    let refs: Vec<&dyn ToSql> = boxed.iter().map(|b| b.as_ref()).collect();

    let rows = stmt
        .query_map(refs.as_slice(), |row| {
            let mut obj = serde_json::Map::new();
            for (i, name) in col_names.iter().enumerate() {
                let json = match row.get_ref(i).unwrap_or(ValueRef::Null) {
                    ValueRef::Null => serde_json::Value::Null,
                    ValueRef::Integer(n) => serde_json::Value::from(n),
                    ValueRef::Real(f) => serde_json::Value::from(f),
                    ValueRef::Text(t) => serde_json::Value::String(
                        String::from_utf8_lossy(t).to_string(),
                    ),
                    ValueRef::Blob(_) => serde_json::Value::Null,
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
    let boxed: Vec<Box<dyn ToSql>> = args.params.iter().map(json_to_sql).collect();
    let refs: Vec<&dyn ToSql> = boxed.iter().map(|b| b.as_ref()).collect();
    conn.execute(&args.sql, refs.as_slice())
        .map_err(|e| e.to_string())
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

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_shell::init())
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
