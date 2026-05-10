use serde::Serialize;

#[derive(Serialize)]
pub struct BackendStatus {
    pub running: bool,
    pub port: u16,
    pub data_dir: String,
    pub log_dir: String,
}

/// Return the current backend process status and configured paths.
/// In Phase 0 dev mode, the backend is started manually; this reports
/// whether the expected port is reachable.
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
