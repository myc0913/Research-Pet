use std::net::TcpStream;
use std::sync::Mutex;
use std::thread;
use std::time::{Duration, Instant};

#[cfg(windows)]
use std::os::windows::process::CommandExt;
#[cfg(windows)]
use std::path::PathBuf;
#[cfg(windows)]
use std::process::Command as StdCommand;

use tauri::{AppHandle, Manager, Runtime};
use tauri_plugin_shell::{
    process::{CommandChild, CommandEvent},
    ShellExt,
};

const BACKEND_HOST: &str = "127.0.0.1";
const BACKEND_PORT: u16 = 18080;
const BACKEND_SIDECAR: &str = "binaries/research-pet-backend";
const BACKEND_STOP_TIMEOUT: Duration = Duration::from_secs(3);
const BACKEND_STOP_POLL_INTERVAL: Duration = Duration::from_millis(100);
#[cfg(windows)]
const CREATE_NO_WINDOW: u32 = 0x08000000;

#[derive(Default)]
pub struct BackendSidecarState {
    child: Mutex<Option<CommandChild>>,
}

impl Drop for BackendSidecarState {
    fn drop(&mut self) {
        if let Ok(child_slot) = self.child.get_mut() {
            if let Some(child) = child_slot.take() {
                stop_owned_child(child, "BackendSidecarState::drop");
            }
        }
    }
}

pub fn is_backend_running() -> bool {
    TcpStream::connect((BACKEND_HOST, BACKEND_PORT)).is_ok()
}

pub fn start_backend<R: Runtime>(app: &AppHandle<R>) -> Result<(), String> {
    if is_backend_running() {
        eprintln!(
            "backend sidecar is already listening on {BACKEND_HOST}:{BACKEND_PORT}; no owned child handle was created"
        );
        return Ok(());
    }

    let state = app.state::<BackendSidecarState>();
    let mut child_slot = state
        .child
        .lock()
        .map_err(|_| "backend sidecar state lock poisoned".to_string())?;

    if let Some(child) = child_slot.as_ref() {
        eprintln!(
            "backend sidecar start requested, but owned pid {} already exists",
            child.pid()
        );
        return Ok(());
    }

    let parent_pid = std::process::id().to_string();
    eprintln!("spawning backend sidecar {BACKEND_SIDECAR} with parent pid {parent_pid}");

    let (mut rx, child) = app
        .shell()
        .sidecar(BACKEND_SIDECAR)
        .map_err(|error| format!("failed to prepare backend sidecar: {error}"))?
        .args(["--parent-pid", parent_pid.as_str()])
        .env("RP_APP_ENV", "prod")
        .env("RP_BACKEND_HOST", BACKEND_HOST)
        .env("RP_BACKEND_PORT", BACKEND_PORT.to_string())
        .spawn()
        .map_err(|error| format!("failed to spawn backend sidecar: {error}"))?;

    let pid = child.pid();
    eprintln!("backend sidecar spawned pid {pid}; parent pid {parent_pid}");
    *child_slot = Some(child);

    tauri::async_runtime::spawn(async move {
        while let Some(event) = rx.recv().await {
            match event {
                CommandEvent::Stdout(line) => {
                    eprintln!(
                        "[research-pet-backend:{pid}] {}",
                        String::from_utf8_lossy(&line)
                    );
                }
                CommandEvent::Stderr(line) => {
                    eprintln!(
                        "[research-pet-backend:{pid}] {}",
                        String::from_utf8_lossy(&line)
                    );
                }
                CommandEvent::Terminated(payload) => {
                    eprintln!(
                        "[research-pet-backend:{pid}] terminated with code {:?}",
                        payload.code
                    );
                    break;
                }
                CommandEvent::Error(error) => {
                    eprintln!("[research-pet-backend:{pid}] {error}");
                }
                _ => {}
            }
        }
    });

    Ok(())
}

pub fn stop_backend<R: Runtime>(app: &AppHandle<R>, reason: &str) {
    eprintln!("stop_backend called: {reason}");

    let state = app.state::<BackendSidecarState>();
    let child = {
        let Ok(mut child_slot) = state.child.lock() else {
            eprintln!("failed to lock backend sidecar state during shutdown: {reason}");
            return;
        };

        match child_slot.as_ref() {
            Some(child) => {
                eprintln!(
                    "stop_backend owned pid at stop time: {} ({reason})",
                    child.pid()
                );
            }
            None => {
                eprintln!("stop_backend has no owned child handle at stop time ({reason})");
            }
        }

        child_slot.take()
    };

    match child {
        Some(child) => stop_owned_child(child, reason),
        None if is_backend_running() => {
            eprintln!(
                "backend sidecar stop requested, but no owned process handle is stored; port {BACKEND_PORT} is still listening"
            );
            if kill_backend_listener_if_safe(reason) {
                let _ = wait_for_backend_to_stop(None, reason);
            }
        }
        None => {
            eprintln!("backend sidecar stop requested; already stopped ({reason})");
        }
    }
}

fn stop_owned_child(child: CommandChild, reason: &str) {
    let pid = child.pid();

    match child.kill() {
        Ok(()) => {
            eprintln!("child.kill succeeded for backend sidecar pid {pid} ({reason})");
        }
        Err(error) => {
            eprintln!("child.kill failed for backend sidecar pid {pid}: {error} ({reason})");
        }
    }

    kill_owned_process_tree(pid, reason);

    if !wait_for_backend_to_stop(Some(pid), reason) && kill_backend_listener_if_safe(reason) {
        let _ = wait_for_backend_to_stop(Some(pid), "post-listener-fallback");
    }
}

fn wait_for_backend_to_stop(pid: Option<u32>, reason: &str) -> bool {
    let deadline = Instant::now() + BACKEND_STOP_TIMEOUT;
    while Instant::now() < deadline {
        if !is_backend_running() {
            match pid {
                Some(pid) => {
                    eprintln!("backend sidecar pid {pid} released port {BACKEND_PORT} ({reason})")
                }
                None => eprintln!("backend port {BACKEND_PORT} released ({reason})"),
            }
            return true;
        }
        thread::sleep(BACKEND_STOP_POLL_INTERVAL);
    }

    match pid {
        Some(pid) => eprintln!(
            "backend sidecar pid {pid} did not release port {BACKEND_PORT} within {:?} ({reason})",
            BACKEND_STOP_TIMEOUT
        ),
        None => eprintln!(
            "backend port {BACKEND_PORT} remained listening for {:?} ({reason})",
            BACKEND_STOP_TIMEOUT
        ),
    }
    false
}

#[cfg(windows)]
fn kill_owned_process_tree(pid: u32, reason: &str) {
    let _ = run_taskkill(pid, "owned backend sidecar", reason);
}

#[cfg(not(windows))]
fn kill_owned_process_tree(_pid: u32, _reason: &str) {}

#[cfg(windows)]
fn kill_backend_listener_if_safe(reason: &str) -> bool {
    let listener_pids = backend_listener_pids();
    if listener_pids.is_empty() {
        eprintln!(
            "port {BACKEND_PORT} is still listening, but netstat did not identify a listener pid ({reason})"
        );
        return false;
    }

    let mut killed = false;
    for pid in listener_pids {
        match describe_windows_process(pid) {
            Some(info) => {
                eprintln!(
                    "port {BACKEND_PORT} listener pid {} name='{}' path='{}' command='{}' ({reason})",
                    info.pid, info.name, info.executable_path, info.command_line
                );

                if is_research_pet_backend_process(&info) {
                    killed |= run_taskkill(pid, "verified backend listener fallback", reason);
                } else {
                    eprintln!(
                        "refusing to kill pid {pid}; process does not match Research Pet backend safety rules ({reason})"
                    );
                }
            }
            None => {
                eprintln!(
                    "refusing to kill pid {pid}; could not describe listener process ({reason})"
                );
            }
        }
    }

    killed
}

#[cfg(not(windows))]
fn kill_backend_listener_if_safe(_reason: &str) -> bool {
    false
}

#[cfg(windows)]
fn run_taskkill(pid: u32, label: &str, reason: &str) -> bool {
    let pid_arg = pid.to_string();
    eprintln!("running taskkill /PID {pid} /T /F for {label} ({reason})");

    match StdCommand::new("taskkill")
        .args(["/PID", pid_arg.as_str(), "/T", "/F"])
        .creation_flags(CREATE_NO_WINDOW)
        .status()
    {
        Ok(status) if status.success() => {
            eprintln!("taskkill succeeded for {label} pid {pid} ({reason})");
            true
        }
        Ok(status) => {
            eprintln!("taskkill for {label} pid {pid} exited with status {status} ({reason})");
            false
        }
        Err(error) => {
            eprintln!("failed to run taskkill for {label} pid {pid}: {error} ({reason})");
            false
        }
    }
}

#[cfg(windows)]
fn backend_listener_pids() -> Vec<u32> {
    let Ok(output) = StdCommand::new("netstat")
        .args(["-ano", "-p", "tcp"])
        .creation_flags(CREATE_NO_WINDOW)
        .output()
    else {
        eprintln!("failed to run netstat while looking for port {BACKEND_PORT} listener");
        return Vec::new();
    };

    let stdout = String::from_utf8_lossy(&output.stdout);
    let mut pids = Vec::new();
    for line in stdout.lines() {
        let parts: Vec<&str> = line.split_whitespace().collect();
        if parts.len() < 5
            || !parts
                .iter()
                .any(|part| part.eq_ignore_ascii_case("LISTENING"))
        {
            continue;
        }

        let local_address = parts[1];
        if !address_uses_backend_port(local_address) {
            continue;
        }

        if let Some(pid_text) = parts.last() {
            if let Ok(pid) = pid_text.parse::<u32>() {
                if !pids.contains(&pid) {
                    pids.push(pid);
                }
            }
        }
    }
    pids
}

#[cfg(windows)]
fn address_uses_backend_port(address: &str) -> bool {
    address
        .rsplit_once(':')
        .and_then(|(_, port)| port.parse::<u16>().ok())
        .is_some_and(|port| port == BACKEND_PORT)
}

#[cfg(windows)]
#[derive(Debug)]
struct WindowsProcessInfo {
    pid: u32,
    name: String,
    executable_path: String,
    command_line: String,
}

#[cfg(windows)]
fn describe_windows_process(pid: u32) -> Option<WindowsProcessInfo> {
    query_process_with_cim(pid).or_else(|| query_process_with_tasklist(pid))
}

#[cfg(windows)]
fn query_process_with_cim(pid: u32) -> Option<WindowsProcessInfo> {
    let script = format!(
        r#"$p = Get-CimInstance Win32_Process -Filter "ProcessId = {pid}"; if ($null -ne $p) {{ [Console]::WriteLine(($p.ProcessId.ToString() + "`t" + $p.Name + "`t" + $p.ExecutablePath + "`t" + $p.CommandLine)) }}"#
    );

    let output = StdCommand::new("powershell")
        .args(["-NoProfile", "-Command", script.as_str()])
        .creation_flags(CREATE_NO_WINDOW)
        .output()
        .ok()?;

    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr);
        eprintln!("Get-CimInstance failed for pid {pid}: {stderr}");
        return None;
    }

    let stdout = String::from_utf8_lossy(&output.stdout);
    let line = stdout.lines().find(|line| !line.trim().is_empty())?;
    let mut fields = line.splitn(4, '\t');
    let parsed_pid = fields
        .next()
        .and_then(|value| value.trim().parse::<u32>().ok())
        .unwrap_or(pid);

    Some(WindowsProcessInfo {
        pid: parsed_pid,
        name: fields.next().unwrap_or_default().trim().to_string(),
        executable_path: fields.next().unwrap_or_default().trim().to_string(),
        command_line: fields.next().unwrap_or_default().trim().to_string(),
    })
}

#[cfg(windows)]
fn query_process_with_tasklist(pid: u32) -> Option<WindowsProcessInfo> {
    let pid_filter = format!("PID eq {pid}");
    let output = StdCommand::new("tasklist")
        .args(["/FI", pid_filter.as_str(), "/FO", "CSV", "/NH"])
        .creation_flags(CREATE_NO_WINDOW)
        .output()
        .ok()?;

    if !output.status.success() {
        return None;
    }

    let stdout = String::from_utf8_lossy(&output.stdout);
    let line = stdout
        .lines()
        .find(|line| !line.trim().is_empty() && !line.starts_with("INFO:"))?;
    let fields = parse_csv_line(line);
    let name = fields.first()?.trim().to_string();

    Some(WindowsProcessInfo {
        pid,
        name,
        executable_path: String::new(),
        command_line: String::new(),
    })
}

#[cfg(windows)]
fn parse_csv_line(line: &str) -> Vec<String> {
    let mut fields = Vec::new();
    let mut current = String::new();
    let mut in_quotes = false;

    for ch in line.chars() {
        match ch {
            '"' => in_quotes = !in_quotes,
            ',' if !in_quotes => {
                fields.push(current.clone());
                current.clear();
            }
            _ => current.push(ch),
        }
    }
    fields.push(current);
    fields
}

#[cfg(windows)]
fn is_research_pet_backend_process(info: &WindowsProcessInfo) -> bool {
    let name = info.name.to_ascii_lowercase();
    let executable_path = normalize_windows_path(&info.executable_path);
    let command_line = normalize_windows_path(&info.command_line);

    if name.contains("research-pet-backend")
        || executable_path.contains("research-pet-backend")
        || command_line.contains("research-pet-backend")
    {
        return true;
    }

    if !name.contains("backend") {
        return false;
    }

    expected_sidecar_dir()
        .map(|dir| {
            executable_path.starts_with(&normalize_windows_path(dir.to_string_lossy().as_ref()))
        })
        .unwrap_or(false)
}

#[cfg(windows)]
fn expected_sidecar_dir() -> Option<PathBuf> {
    std::env::current_exe()
        .ok()
        .and_then(|path| path.parent().map(|parent| parent.join("binaries")))
}

#[cfg(windows)]
fn normalize_windows_path(value: &str) -> String {
    value.replace('/', "\\").to_ascii_lowercase()
}
