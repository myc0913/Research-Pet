// Phase 0 sidecar module.
//
// In dev mode, the Python backend is started manually via:
//   cd apps/backend && python -m research_pet.main
//
// The Tauri sidecar manager will be implemented in a later Phase
// once PyInstaller bundling is validated. Phase 0 focuses on the
// dev loop: frontend proxies to the backend, and Tauri displays
// the status.
//
// This module is reserved for future Phase 0/5 work:
//   - start_backend() command
//   - stop_backend() command
//   - sidecar process health monitoring
