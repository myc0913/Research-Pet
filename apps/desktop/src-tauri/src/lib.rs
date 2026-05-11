mod commands;
mod sidecar;

use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    eprintln!(
        "Research Pet Tauri process started with pid {}",
        std::process::id()
    );

    let app = tauri::Builder::default()
        .manage(sidecar::BackendSidecarState::default())
        .plugin(tauri_plugin_shell::init())
        .setup(|app| {
            if let Err(error) = sidecar::start_backend(app.handle()) {
                eprintln!("Backend sidecar did not start automatically: {error}");
            }

            let window = app.get_webview_window("main").unwrap();
            // Open devtools in debug mode for development convenience
            #[cfg(debug_assertions)]
            {
                window.open_devtools();
            }
            Ok(())
        })
        .on_window_event(|window, event| {
            if window.label() == "main"
                && matches!(event, tauri::WindowEvent::CloseRequested { .. })
            {
                eprintln!("main window CloseRequested received; stopping backend sidecar");
                let app_handle = window.app_handle().clone();
                sidecar::stop_backend(&app_handle, "main-window-close-requested");
                app_handle.exit(0);
            }
        })
        .invoke_handler(tauri::generate_handler![
            commands::get_backend_status,
            commands::get_data_dir,
            commands::set_secure_key,
            commands::get_secure_key,
            commands::get_secure_key_value,
            commands::delete_secure_key,
        ])
        .build(tauri::generate_context!())
        .expect("error while building tauri application");

    app.run(|app_handle, event| match event {
        tauri::RunEvent::ExitRequested { .. } => {
            eprintln!("RunEvent::ExitRequested received; stopping backend sidecar");
            sidecar::stop_backend(app_handle, "run-event-exit-requested");
        }
        tauri::RunEvent::Exit => {
            eprintln!("RunEvent::Exit received; stopping backend sidecar");
            sidecar::stop_backend(app_handle, "run-event-exit");
        }
        _ => {}
    });
}
