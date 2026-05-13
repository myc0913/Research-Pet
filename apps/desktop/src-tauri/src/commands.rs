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

fn get_default_data_dir() -> String {
    if cfg!(target_os = "windows") {
        let appdata = std::env::var("APPDATA").unwrap_or_else(|_| {
            let home = std::env::var("USERPROFILE").unwrap_or_default();
            format!("{}\\AppData\\Roaming", home)
        });
        format!("{}\\ResearchPet", appdata)
    } else if cfg!(target_os = "macos") {
        let home = std::env::var("HOME").unwrap_or_default();
        format!("{}/Library/Application Support/ResearchPet", home)
    } else {
        let data_home = std::env::var("XDG_DATA_HOME").unwrap_or_else(|_| {
            let home = std::env::var("HOME").unwrap_or_default();
            format!("{}/.local/share", home)
        });
        format!("{}/ResearchPet", data_home)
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
