/** Phase 5-C1.1.1: Open external URLs in the system browser.
 *  Uses @tauri-apps/plugin-shell open() in Tauri; falls back to
 *  window.open() in browser dev mode. Graceful error handling. */

let _tauriShellOpen: ((url: string) => Promise<void>) | null | undefined = undefined;

async function getShellOpen(): Promise<((url: string) => Promise<void>) | null> {
  if (_tauriShellOpen !== undefined) return _tauriShellOpen;
  try {
    const mod = await import("@tauri-apps/plugin-shell");
    _tauriShellOpen = mod.open;
    return _tauriShellOpen;
  } catch {
    _tauriShellOpen = null;
    return null;
  }
}

export async function openExternalUrl(url: string): Promise<{ success: boolean; error?: string }> {
  if (!url || !url.startsWith("http")) {
    return { success: false, error: "无效的 URL" };
  }

  const shellOpen = await getShellOpen();
  if (shellOpen) {
    try {
      await shellOpen(url);
      return { success: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      // Friendly message for common Tauri permission issues
      if (msg.includes("not allowed") || msg.includes("permission")) {
        return { success: false, error: "系统不支持直接打开链接，请手动复制 URL 在浏览器中打开。" };
      }
      return { success: false, error: `无法打开链接: ${msg}` };
    }
  }

  // Dev/browser fallback
  try {
    window.open(url, "_blank", "noopener,noreferrer");
    return { success: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { success: false, error: `无法打开链接: ${msg}` };
  }
}
