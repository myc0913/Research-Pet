mod commands;
mod sidecar;

use tauri::{
    menu::{Menu, MenuItem},
    tray::TrayIconBuilder,
    Manager,
};

const TRAY_ID: &str = "research-pet-tray";
const TRAY_OPEN_MAIN_ID: &str = "open-main";
const TRAY_SHOW_PET_ID: &str = "show-pet";
const TRAY_HIDE_PET_ID: &str = "hide-pet";
const TRAY_EXIT_ID: &str = "exit";

fn setup_tray(app: &tauri::App) -> tauri::Result<()> {
    let open_main = MenuItem::with_id(
        app,
        TRAY_OPEN_MAIN_ID,
        "Open Research Pet / 打开主窗口",
        true,
        None::<&str>,
    )?;
    let show_pet = MenuItem::with_id(
        app,
        TRAY_SHOW_PET_ID,
        "Show Pet / 显示宠物",
        true,
        None::<&str>,
    )?;
    let hide_pet = MenuItem::with_id(
        app,
        TRAY_HIDE_PET_ID,
        "Hide Pet / 隐藏宠物",
        true,
        None::<&str>,
    )?;
    let exit = MenuItem::with_id(app, TRAY_EXIT_ID, "Exit / 退出", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&open_main, &show_pet, &hide_pet, &exit])?;

    let mut tray = TrayIconBuilder::with_id(TRAY_ID)
        .tooltip("Research Pet / 咕咕科研助手")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| {
            let result = match event.id().as_ref() {
                TRAY_OPEN_MAIN_ID => commands::focus_main_window(app.clone()),
                TRAY_SHOW_PET_ID => commands::show_pet_window(app.clone()),
                TRAY_HIDE_PET_ID => commands::hide_pet_window(app.clone()),
                TRAY_EXIT_ID => commands::exit_app(app.clone()),
                _ => Ok(()),
            };

            if let Err(error) = result {
                eprintln!("tray menu action failed: {error}");
            }
        });

    if let Some(icon) = app.default_window_icon().cloned() {
        tray = tray.icon(icon);
    }

    tray.build(app)?;
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    eprintln!(
        "Research Pet Tauri process started with pid {}",
        std::process::id()
    );

    let app = tauri::Builder::default()
        .manage(sidecar::BackendSidecarState::default())
        .manage(commands::StagedPdfState(std::sync::Mutex::new(None)))
        .plugin(tauri_plugin_shell::init())
        .setup(|app| {
            setup_tray(app)?;

            match sidecar::start_backend(app.handle()) {
                Ok(()) => {
                    sidecar::log_sidecar_event("backend sidecar auto-start ok from setup");
                }
                Err(error) => {
                    sidecar::log_sidecar_event(&format!(
                        "BACKEND SIDECAR AUTO-START FAILED: {error}"
                    ));
                }
            }

            let main_window = app.get_webview_window("main").unwrap();
            // Open devtools in debug mode for development convenience
            #[cfg(debug_assertions)]
            {
                main_window.open_devtools();
            }
            Ok(())
        })
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                let label = window.label();
                if label == "pet" {
                    // Closing the mini pet window exits the entire app
                    eprintln!("pet window CloseRequested received; stopping backend sidecar and exiting");
                    let app_handle = window.app_handle().clone();
                    sidecar::stop_backend(&app_handle, "pet-window-close-requested");
                    app_handle.exit(0);
                } else {
                    // Main window: prevent close, hide instead.
                    // The pet mini window stays visible so the user can re-open main via double-click.
                    eprintln!("main window CloseRequested received; hiding main window (pet window remains)");
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            commands::get_backend_status,
            commands::get_data_dir,
            commands::set_secure_key,
            commands::get_secure_key,
            commands::get_secure_key_value,
            commands::delete_secure_key,
            commands::focus_main_window,
            commands::show_pet_window,
            commands::start_drag_pet_window,
            commands::hide_pet_window,
            commands::exit_app,
            commands::stage_dropped_pdf,
            commands::consume_staged_pdf,
            commands::check_staged_pdf,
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
