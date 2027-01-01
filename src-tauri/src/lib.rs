use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::Mutex;
use std::time::Duration;
use tauri::{AppHandle, Manager, State};

struct DbState {
    conn: Mutex<Connection>,
    db_path: PathBuf,
}

#[derive(Serialize, Deserialize)]
struct FetchResponse {
    status: u16,
    body: String,
    content_type: String,
}

fn init_db(path: &PathBuf) -> Result<Connection, String> {
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent).map_err(|e| format!("Failed creating app data dir: {e}"))?;
    }
    let conn = Connection::open(path).map_err(|e| format!("Failed opening SQLite db: {e}"))?;
    conn.execute_batch(
        "
        PRAGMA journal_mode = WAL;
        CREATE TABLE IF NOT EXISTS guides (
            id TEXT PRIMARY KEY,
            json TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS progress (
            guide_id TEXT PRIMARY KEY,
            json TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );
        ",
    )
    .map_err(|e| format!("Failed migrating SQLite schema: {e}"))?;
    Ok(conn)
}

#[tauri::command]
fn db_info(state: State<'_, DbState>) -> Result<String, String> {
    Ok(state.db_path.to_string_lossy().to_string())
}

#[tauri::command]
fn list_guides(state: State<'_, DbState>) -> Result<Vec<String>, String> {
    let conn = state.conn.lock().map_err(|_| "DB lock poisoned".to_string())?;
    let mut stmt = conn
        .prepare("SELECT json FROM guides ORDER BY updated_at DESC")
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map([], |row| row.get::<_, String>(0))
        .map_err(|e| e.to_string())?;
    let mut out = Vec::new();
    for row in rows {
        out.push(row.map_err(|e| e.to_string())?);
    }
    Ok(out)
}

#[tauri::command]
fn save_guide(
    state: State<'_, DbState>,
    id: String,
    json: String,
    updated_at: String,
) -> Result<(), String> {
    let conn = state.conn.lock().map_err(|_| "DB lock poisoned".to_string())?;
    conn.execute(
        "INSERT INTO guides (id, json, updated_at) VALUES (?1, ?2, ?3)
         ON CONFLICT(id) DO UPDATE SET json = excluded.json, updated_at = excluded.updated_at",
        params![id, json, updated_at],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
fn delete_guide(state: State<'_, DbState>, id: String) -> Result<(), String> {
    let conn = state.conn.lock().map_err(|_| "DB lock poisoned".to_string())?;
    conn.execute("DELETE FROM guides WHERE id = ?1", params![id])
        .map_err(|e| e.to_string())?;
    conn.execute("DELETE FROM progress WHERE guide_id = ?1", params![id])
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
fn load_progress(state: State<'_, DbState>, guide_id: String) -> Result<Option<String>, String> {
    let conn = state.conn.lock().map_err(|_| "DB lock poisoned".to_string())?;
    let mut stmt = conn
        .prepare("SELECT json FROM progress WHERE guide_id = ?1")
        .map_err(|e| e.to_string())?;
    let mut rows = stmt.query(params![guide_id]).map_err(|e| e.to_string())?;
    if let Some(row) = rows.next().map_err(|e| e.to_string())? {
        let json: String = row.get(0).map_err(|e| e.to_string())?;
        Ok(Some(json))
    } else {
        Ok(None)
    }
}

#[tauri::command]
fn save_progress(
    state: State<'_, DbState>,
    guide_id: String,
    json: String,
    updated_at: String,
) -> Result<(), String> {
    let conn = state.conn.lock().map_err(|_| "DB lock poisoned".to_string())?;
    conn.execute(
        "INSERT INTO progress (guide_id, json, updated_at) VALUES (?1, ?2, ?3)
         ON CONFLICT(guide_id) DO UPDATE SET json = excluded.json, updated_at = excluded.updated_at",
        params![guide_id, json, updated_at],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
fn fetch_url(
    url: String,
    method: Option<String>,
    body: Option<String>,
    headers: Option<HashMap<String, String>>,
) -> Result<FetchResponse, String> {
    if !url.starts_with("http://") && !url.starts_with("https://") {
        return Err("Only http:// and https:// URLs are supported".to_string());
    }
    let agent = ureq::AgentBuilder::new()
        .timeout_read(Duration::from_secs(20))
        .timeout_connect(Duration::from_secs(10))
        .build();

    let method_upper = method.unwrap_or_else(|| "GET".to_string()).to_uppercase();
    let mut req = match method_upper.as_str() {
        "POST" => agent.post(&url),
        _ => agent.get(&url),
    };
    req = req.set("User-Agent", "Tear3D/0.1 (Local-First Repair Workbench)");
    if let Some(hdrs) = headers {
        for (k, v) in hdrs {
            req = req.set(&k, &v);
        }
    }

    let result = if method_upper == "POST" {
        req.send_string(&body.unwrap_or_default())
    } else {
        req.call()
    };

    match result {
        Ok(resp) => {
            let status = resp.status();
            let content_type = resp.content_type().to_string();
            let text = resp
                .into_string()
                .map_err(|e| format!("Failed reading response body: {e}"))?;
            Ok(FetchResponse {
                status,
                body: text,
                content_type,
            })
        }
        Err(ureq::Error::Status(code, resp)) => {
            let content_type = resp.content_type().to_string();
            let text = resp.into_string().unwrap_or_default();
            Ok(FetchResponse {
                status: code,
                body: text,
                content_type,
            })
        }
        Err(e) => Err(format!("Network request failed: {e}")),
    }
}

fn resolve_db_path(app: &AppHandle) -> PathBuf {
    app.path()
        .app_data_dir()
        .unwrap_or_else(|_| PathBuf::from("."))
        .join("tear3d.sqlite3")
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let db_path = resolve_db_path(app.handle());
            let conn = init_db(&db_path).expect("failed to initialize Tear3D SQLite database");
            app.manage(DbState {
                conn: Mutex::new(conn),
                db_path,
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            db_info,
            list_guides,
            save_guide,
            delete_guide,
            load_progress,
            save_progress,
            fetch_url
        ])
        .run(tauri::generate_context!())
        .expect("error while running Tear3D");
}
