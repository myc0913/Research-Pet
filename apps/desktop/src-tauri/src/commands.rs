use serde::Serialize;
use tauri::Manager;

use crate::sidecar;

#[derive(Serialize)]
pub struct SecureKeyResult {
    pub found: bool,
}

#[derive(Serialize)]
pub struct BackendStatus {
    pub running: bool,
    pub port: u16,
    pub data_dir: String,
    pub log_dir: String,
}

/// Return the current backend process status and configured paths.
#[tauri::command]
pub fn get_backend_status() -> BackendStatus {
    let port = 18080u16;
    let running = std::net::TcpStream::connect(format!("127.0.0.1:{}", port)).is_ok();

    BackendStatus {
        running,
        port,
        data_dir: get_default_data_dir(),
        log_dir: format!("{}/logs", get_default_data_dir()),
    }
}

/// Return the configured user data directory path.
#[tauri::command]
pub fn get_data_dir() -> String {
    get_default_data_dir()
}

// Must match the Tauri BUNDLEID (tauri.conf.json identifier) so the
// NSIS uninstaller "delete app data" checkbox removes the correct directory.
fn get_default_data_dir() -> String {
    if cfg!(target_os = "windows") {
        let appdata = std::env::var("APPDATA").unwrap_or_else(|_| {
            let home = std::env::var("USERPROFILE").unwrap_or_default();
            format!("{}\\AppData\\Roaming", home)
        });
        format!("{}\\com.researchpet.app", appdata)
    } else if cfg!(target_os = "macos") {
        let home = std::env::var("HOME").unwrap_or_default();
        format!("{}/Library/Application Support/com.researchpet.app", home)
    } else {
        let data_home = std::env::var("XDG_DATA_HOME").unwrap_or_else(|_| {
            let home = std::env::var("HOME").unwrap_or_default();
            format!("{}/.local/share", home)
        });
        format!("{}/com.researchpet.app", data_home)
    }
}

// ── Secure key store (OS credential manager) ───────────────────

/// Store a secret in the OS credential store.
/// Verifies the write by reading back immediately with a fresh Entry.
/// Only returns Ok if the roundtrip succeeds.
#[tauri::command]
pub fn set_secure_key(service: String, account: String, secret: String) -> Result<(), String> {
    eprintln!("set_secure_key: service={service} account={account} attempting write");

    let entry = keyring::Entry::new(&service, &account).map_err(|e| {
        eprintln!("set_secure_key: service={service} account={account} entry creation failed: {e}");
        format!("无法访问系统凭据存储: {e}")
    })?;

    entry.set_password(&secret).map_err(|e| {
        eprintln!("set_secure_key: service={service} account={account} write failed: {e}");
        format!("无法保存 API Key: {e}")
    })?;

    eprintln!(
        "set_secure_key: service={service} account={account} password write ok, starting read-back"
    );

    // Read-back verification with a fresh Entry
    let verify_entry = keyring::Entry::new(&service, &account).map_err(|e| {
        eprintln!(
            "set_secure_key: service={service} account={account} read-back entry creation failed: {e}"
        );
        format!("无法验证 API Key 保存状态: {e}")
    })?;

    let read_back = verify_entry.get_password().map_err(|e| {
        eprintln!("set_secure_key: service={service} account={account} read-back failed: {e}");
        format!("API Key 保存后无法读取，请检查系统凭据存储是否可用。详情: {e}")
    })?;

    // Verify the read-back value matches what we wrote
    if read_back != secret {
        eprintln!(
            "set_secure_key: service={service} account={account} read-back value mismatch (len write={} read={})",
            secret.len(),
            read_back.len()
        );
        return Err("API Key 保存验证失败：读回的值与写入值不匹配。".to_string());
    }

    eprintln!("set_secure_key: service={service} account={account} read-back ok");
    Ok(())
}

/// Check whether a secret exists. Never returns the secret value.
/// Uses info-level style for expected missing keys (not error-style).
#[tauri::command]
pub fn get_secure_key(service: String, account: String) -> Result<SecureKeyResult, String> {
    let entry = keyring::Entry::new(&service, &account).map_err(|e| {
        eprintln!("get_secure_key: service={service} account={account} entry creation failed: {e}");
        format!("无法访问系统凭据存储: {e}")
    })?;

    match entry.get_password() {
        Ok(_) => {
            eprintln!("get_secure_key: service={service} account={account} found");
            Ok(SecureKeyResult { found: true })
        }
        Err(keyring::Error::NoEntry) => {
            eprintln!(
                "get_secure_key: service={service} account={account} not found (no entry yet)"
            );
            Ok(SecureKeyResult { found: false })
        }
        Err(e) => {
            eprintln!("get_secure_key: service={service} account={account} error: {e}");
            Err(format!("无法读取 API Key: {e}"))
        }
    }
}

/// Retrieve the raw secret value. Used internally before making API calls.
#[tauri::command]
pub fn get_secure_key_value(service: String, account: String) -> Result<String, String> {
    eprintln!("get_secure_key_value: service={service} account={account} attempting read");

    let entry = keyring::Entry::new(&service, &account).map_err(|e| {
        eprintln!(
            "get_secure_key_value: service={service} account={account} entry creation failed: {e}"
        );
        format!("无法访问系统凭据存储: {e}")
    })?;

    let secret = entry.get_password().map_err(|e| {
        eprintln!("get_secure_key_value: service={service} account={account} read failed: {e}");
        format!("未找到 API Key，请重新保存。详情: {e}")
    })?;

    // Log only that we succeeded, never the value
    eprintln!(
        "get_secure_key_value: service={service} account={account} read ok (len={})",
        secret.len()
    );
    Ok(secret)
}

/// Show and focus the main research workspace window.
/// Called from the mini pet window on double-click.
#[tauri::command]
pub fn focus_main_window(app: tauri::AppHandle) -> Result<(), String> {
    match app.get_webview_window("main") {
        Some(window) => {
            window.show().map_err(|e| format!("无法显示主窗口: {e}"))?;
            window
                .set_focus()
                .map_err(|e| format!("无法聚焦主窗口: {e}"))?;
            eprintln!("focus_main_window: main window shown and focused");
            Ok(())
        }
        None => {
            eprintln!("focus_main_window: main window not found");
            Err("主窗口未找到".to_string())
        }
    }
}

/// Show the mini pet floating window (restore after hide).
/// Called from the tray menu or frontend command callers.
#[tauri::command]
pub fn show_pet_window(app: tauri::AppHandle) -> Result<(), String> {
    match app.get_webview_window("pet") {
        Some(window) => {
            window
                .show()
                .map_err(|e| format!("无法显示宠物窗口: {e}"))?;
            window
                .set_focus()
                .map_err(|e| format!("无法聚焦宠物窗口: {e}"))?;
            eprintln!("show_pet_window: pet window shown and focused");
            Ok(())
        }
        None => {
            eprintln!("show_pet_window: pet window not found");
            Err("宠物窗口未找到".to_string())
        }
    }
}

/// Start native OS window dragging for the mini pet window.
/// Called from the dedicated pet-body drag handle.
#[tauri::command]
pub fn start_drag_pet_window(app: tauri::AppHandle) -> Result<(), String> {
    match app.get_webview_window("pet") {
        Some(window) => {
            window
                .start_dragging()
                .map_err(|e| format!("Unable to start pet window drag: {e}"))?;
            eprintln!("start_drag_pet_window: native drag started");
            Ok(())
        }
        None => {
            eprintln!("start_drag_pet_window: pet window not found");
            Err("Pet window not found".to_string())
        }
    }
}

/// Hide only the mini pet window. Main research workspace remains open/usable.
#[tauri::command]
pub fn hide_pet_window(app: tauri::AppHandle) -> Result<(), String> {
    match app.get_webview_window("pet") {
        Some(window) => {
            window
                .hide()
                .map_err(|e| format!("Unable to hide pet window: {e}"))?;
            eprintln!("hide_pet_window: pet window hidden");
            Ok(())
        }
        None => {
            eprintln!("hide_pet_window: pet window not found");
            Err("Pet window not found".to_string())
        }
    }
}

/// Exit the whole app from tray/menu command callers, including backend sidecar cleanup.
#[tauri::command]
pub fn exit_app(app: tauri::AppHandle) -> Result<(), String> {
    eprintln!("exit_app: requested; stopping backend sidecar and exiting");
    sidecar::stop_backend(&app, "mini-pet-exit-command");
    app.exit(0);
    Ok(())
}

/// Delete a secret from the OS credential store.
#[tauri::command]
pub fn delete_secure_key(service: String, account: String) -> Result<(), String> {
    eprintln!("delete_secure_key: service={service} account={account} attempting delete");

    let entry = keyring::Entry::new(&service, &account).map_err(|e| {
        eprintln!(
            "delete_secure_key: service={service} account={account} entry creation failed: {e}"
        );
        format!("无法访问系统凭据存储: {e}")
    })?;

    entry.delete_credential().map_err(|e| {
        eprintln!("delete_secure_key: service={service} account={account} delete failed: {e}");
        format!("无法删除 API Key: {e}")
    })?;

    eprintln!("delete_secure_key: service={service} account={account} deleted ok");
    Ok(())
}

// ── Phase 5-C2: Drop-to-pet PDF staging ──────────────────────────────

use base64::{Engine as _, engine::general_purpose::STANDARD as BASE64};
use std::sync::Mutex;

const MAX_PDF_BYTES: u64 = 100 * 1024 * 1024; // 100 MB
const PDF_EXT: &str = ".pdf";

pub struct StagedPdf {
    pub file_name: String,
    pub file_size: u64,
    pub data: Vec<u8>,
}

pub struct StagedPdfState(pub Mutex<Option<StagedPdf>>);

#[derive(Serialize)]
pub struct StagedPdfMeta {
    pub file_name: String,
    pub file_size: u64,
}

#[derive(Serialize)]
pub struct StagedPdfPayload {
    pub file_name: String,
    pub file_size: u64,
    pub mime_type: String,
    pub data_base64: String,
}

/// Stage a dropped PDF file for later consumption by the main window.
/// Reads the file bytes into managed state and returns metadata.
#[tauri::command]
pub fn stage_dropped_pdf(
    path: String,
    state: tauri::State<StagedPdfState>,
) -> Result<StagedPdfMeta, String> {
    eprintln!("stage_dropped_pdf: path={path}");

    // Validate .pdf extension (case-insensitive)
    let path_lower = path.to_lowercase();
    if !path_lower.ends_with(PDF_EXT) {
        eprintln!("stage_dropped_pdf: rejected non-PDF path={path}");
        return Err("只支持导入 PDF 文件（.pdf）。请拖入一个 PDF 文件。".to_string());
    }

    // Extract file name
    let file_name = std::path::Path::new(&path)
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_else(|| "unknown.pdf".to_string());

    // Check file size before reading
    let metadata = std::fs::metadata(&path).map_err(|e| {
        eprintln!("stage_dropped_pdf: cannot stat path={path}: {e}");
        format!("无法读取文件信息: {e}")
    })?;

    let file_size = metadata.len();
    if file_size > MAX_PDF_BYTES {
        eprintln!("stage_dropped_pdf: file too large ({file_size} bytes) path={path}");
        return Err(format!(
            "PDF 文件过大（{} MB）。MVP 限制为 100 MB 以内。",
            file_size / (1024 * 1024)
        ));
    }

    if file_size == 0 {
        eprintln!("stage_dropped_pdf: empty file path={path}");
        return Err("PDF 文件为空，无法导入。".to_string());
    }

    // Read file bytes
    let data = std::fs::read(&path).map_err(|e| {
        eprintln!("stage_dropped_pdf: read failed path={path}: {e}");
        format!("无法读取 PDF 文件: {e}")
    })?;

    eprintln!(
        "stage_dropped_pdf: read {} bytes from {file_name}",
        data.len()
    );

    // Store in managed state
    let staged = StagedPdf {
        file_name: file_name.clone(),
        file_size,
        data,
    };

    let mut guard = state.0.lock().map_err(|e| {
        eprintln!("stage_dropped_pdf: lock failed: {e}");
        "内部状态错误，请重试。".to_string()
    })?;

    *guard = Some(staged);

    eprintln!("stage_dropped_pdf: staged ok file_name={file_name} size={file_size}");
    Ok(StagedPdfMeta {
        file_name,
        file_size,
    })
}

/// Consume the staged PDF and return its data as base64.
/// Clears the staged state after consumption.
#[tauri::command]
pub fn consume_staged_pdf(
    state: tauri::State<StagedPdfState>,
) -> Result<Option<StagedPdfPayload>, String> {
    eprintln!("consume_staged_pdf: attempting consume");

    let mut guard = state.0.lock().map_err(|e| {
        eprintln!("consume_staged_pdf: lock failed: {e}");
        "内部状态错误，请重试。".to_string()
    })?;

    let staged = match guard.take() {
        Some(s) => s,
        None => {
            eprintln!("consume_staged_pdf: no staged PDF");
            return Ok(None);
        }
    };

    let data_base64 = BASE64.encode(&staged.data);

    eprintln!(
        "consume_staged_pdf: consumed file_name={} size={} base64_len={}",
        staged.file_name,
        staged.file_size,
        data_base64.len()
    );

    Ok(Some(StagedPdfPayload {
        file_name: staged.file_name,
        file_size: staged.file_size,
        mime_type: "application/pdf".to_string(),
        data_base64,
    }))
}

/// Check whether a PDF is currently staged (without consuming it).
#[tauri::command]
pub fn check_staged_pdf(
    state: tauri::State<StagedPdfState>,
) -> Result<Option<StagedPdfMeta>, String> {
    let guard = state.0.lock().map_err(|e| {
        eprintln!("check_staged_pdf: lock failed: {e}");
        "内部状态错误，请重试。".to_string()
    })?;

    match &*guard {
        Some(staged) => {
            eprintln!(
                "check_staged_pdf: staged file_name={} size={}",
                staged.file_name, staged.file_size
            );
            Ok(Some(StagedPdfMeta {
                file_name: staged.file_name.clone(),
                file_size: staged.file_size,
            }))
        }
        None => {
            eprintln!("check_staged_pdf: no staged PDF");
            Ok(None)
        }
    }
}
