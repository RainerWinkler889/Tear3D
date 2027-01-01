use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::io::Read;
use std::path::PathBuf;
use std::process::Command;
use std::sync::Mutex;
use std::time::Duration;
use tauri::{AppHandle, Manager, State};

const DEFAULT_LOCAL_LLM_CMD: &str = "([ -x /opt/homebrew/bin/llama-server ] && /opt/homebrew/bin/llama-server || llama-server) -hf AtomicChat/Inkling-2-Mini-GGUF:AD-IQ3_S --port 8080 --host 127.0.0.1 -c 8192 -np 1 -fa on --jinja --reasoning-effort none --no-reasoning-preserve";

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

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct LaunchTerminalResult {
    already_running: bool,
    launched: bool,
    message: String,
}

fn encode_base64(input: &[u8]) -> String {
    const TABLE: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut out = String::with_capacity(((input.len() + 2) / 3) * 4);
    let mut i = 0;
    while i < input.len() {
        let b0 = input[i] as u32;
        let b1 = if i + 1 < input.len() { input[i + 1] as u32 } else { 0 };
        let b2 = if i + 2 < input.len() { input[i + 2] as u32 } else { 0 };
        let triple = (b0 << 16) | (b1 << 8) | b2;
        out.push(TABLE[((triple >> 18) & 0x3f) as usize] as char);
        out.push(TABLE[((triple >> 12) & 0x3f) as usize] as char);
        if i + 1 < input.len() {
            out.push(TABLE[((triple >> 6) & 0x3f) as usize] as char);
        } else {
            out.push('=');
        }
        if i + 2 < input.len() {
            out.push(TABLE[(triple & 0x3f) as usize] as char);
        } else {
            out.push('=');
        }
        i += 3;
    }
    out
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
        CREATE TABLE IF NOT EXISTS settings (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL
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
fn get_setting(state: State<'_, DbState>, key: String) -> Result<Option<String>, String> {
    let conn = state.conn.lock().map_err(|_| "DB lock poisoned".to_string())?;
    let mut stmt = conn
        .prepare("SELECT value FROM settings WHERE key = ?1")
        .map_err(|e| e.to_string())?;
    let mut rows = stmt.query(params![key]).map_err(|e| e.to_string())?;
    if let Some(row) = rows.next().map_err(|e| e.to_string())? {
        Ok(Some(row.get::<_, String>(0).map_err(|e| e.to_string())?))
    } else {
        Ok(None)
    }
}

#[tauri::command]
fn set_setting(state: State<'_, DbState>, key: String, value: String) -> Result<(), String> {
    let conn = state.conn.lock().map_err(|_| "DB lock poisoned".to_string())?;
    conn.execute(
        "INSERT INTO settings (key, value) VALUES (?1, ?2)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        params![key, value],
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
    timeout_secs: Option<u64>,
) -> Result<FetchResponse, String> {
    if !url.starts_with("http://") && !url.starts_with("https://") {
        return Err("Only http:// and https:// URLs are supported".to_string());
    }
    let read_secs = timeout_secs.unwrap_or(25).clamp(2, 180);
    let connect_secs = read_secs.min(10);
    let agent = ureq::AgentBuilder::new()
        .timeout_read(Duration::from_secs(read_secs))
        .timeout_connect(Duration::from_secs(connect_secs))
        .build();

    let method_upper = method.unwrap_or_else(|| "GET".to_string()).to_uppercase();
    let mut req = match method_upper.as_str() {
        "POST" => agent.post(&url),
        _ => agent.get(&url),
    };
    req = req.set("User-Agent", "Tear3D/0.2 (Local-First Repair Workbench)");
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

#[tauri::command]
fn fetch_image_base64(url: String) -> Result<String, String> {
    if !url.starts_with("http://") && !url.starts_with("https://") {
        return Err("Only http:// and https:// image URLs are supported".to_string());
    }
    let agent = ureq::AgentBuilder::new()
        .timeout_read(Duration::from_secs(20))
        .timeout_connect(Duration::from_secs(8))
        .build();

    let resp = agent
        .get(&url)
        .set("User-Agent", "Tear3D/0.2 (Local-First Repair Workbench)")
        .call()
        .map_err(|e| format!("Image download failed: {e}"))?;

    let raw_ct = resp.content_type().to_string();
    let mime = if raw_ct.starts_with("image/") {
        raw_ct
    } else if url.to_lowercase().ends_with(".png") {
        "image/png".to_string()
    } else if url.to_lowercase().ends_with(".webp") {
        "image/webp".to_string()
    } else {
        "image/jpeg".to_string()
    };

    let mut bytes = Vec::new();
    resp.into_reader()
        .take(15 * 1024 * 1024)
        .read_to_end(&mut bytes)
        .map_err(|e| format!("Failed reading image bytes: {e}"))?;

    if bytes.is_empty() {
        return Err("Downloaded image was empty".to_string());
    }

    let b64 = encode_base64(&bytes);
    Ok(format!("data:{mime};base64,{b64}"))
}

#[tauri::command]
fn launch_local_llm_terminal(command: Option<String>) -> Result<LaunchTerminalResult, String> {
    // Check if llama-server on port 8080 is already reachable before spawning a duplicate Terminal window
    let probe_agent = ureq::AgentBuilder::new()
        .timeout_read(Duration::from_secs(2))
        .timeout_connect(Duration::from_secs(2))
        .build();
    if let Ok(resp) = probe_agent.get("http://127.0.0.1:8080/v1/models").call() {
        if (200..300).contains(&resp.status()) {
            return Ok(LaunchTerminalResult {
                already_running: true,
                launched: false,
                message: "Local Vision-LLM server is already online on http://127.0.0.1:8080".to_string(),
            });
        }
    }

    let cmd = command
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| DEFAULT_LOCAL_LLM_CMD.to_string());

    let escaped = cmd
        .replace('\\', "\\\\")
        .replace('"', "\\\"")
        .replace('\n', " ");

    let script = format!("tell application \"Terminal\" to do script \"{escaped}\"");
    let output = Command::new("osascript")
        .arg("-e")
        .arg("tell application \"Terminal\" to activate")
        .arg("-e")
        .arg(&script)
        .output()
        .map_err(|e| format!("Failed to invoke macOS Terminal via osascript: {e}"))?;

    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr);
        return Err(format!("osascript failed launching Terminal: {stderr}"));
    }

    Ok(LaunchTerminalResult {
        already_running: false,
        launched: true,
        message: "Opened macOS Terminal to start Inkling 2 Mini on port 8080".to_string(),
    })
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
            get_setting,
            set_setting,
            fetch_url,
            fetch_image_base64,
            launch_local_llm_terminal
        ])
        .run(tauri::generate_context!())
        .expect("error while running Tear3D");
}
