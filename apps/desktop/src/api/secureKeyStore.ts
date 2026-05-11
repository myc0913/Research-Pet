/**
 * Secure key store backed by OS credential manager via Tauri commands.
 *
 * API key is NEVER stored in localStorage, sessionStorage, or plain JSON.
 * In dev mode (browser without Tauri), a transient in-memory fallback is used.
 *
 * Identity contract: every operation uses getKeyIdentity(profileId) to
 * compute the canonical (service, account) pair. No caller may construct
 * service or account strings directly.
 */

const SERVICE = "research-pet-provider-api-key";

// Transient fallback for dev mode when Tauri invoke is unavailable
const _transientStore = new Map<string, string>();

let _tauriInvoke: ((cmd: string, args?: Record<string, unknown>) => Promise<unknown>) | null = null;

async function getInvoke() {
  if (_tauriInvoke) return _tauriInvoke;
  try {
    const mod = await import("@tauri-apps/api/core");
    _tauriInvoke = mod.invoke;
    return _tauriInvoke;
  } catch {
    return null;
  }
}

/** Canonical identity for a provider profile's secure key. */
export function getKeyIdentity(profileId: string): { service: string; account: string } {
  return { service: SERVICE, account: profileId };
}

export function isSecureStoreAvailable(): Promise<boolean> {
  return getInvoke().then((invoke) => invoke !== null);
}

export async function setSecureKey(profileId: string, secret: string): Promise<void> {
  const invoke = await getInvoke();
  const { service, account } = getKeyIdentity(profileId);
  if (!invoke) {
    console.warn("Tauri secure store unavailable — using transient in-memory key (dev mode)");
    _transientStore.set(account, secret);
    return;
  }
  await invoke("set_secure_key", { service, account, secret });
}

export async function hasSecureKey(profileId: string): Promise<boolean> {
  const invoke = await getInvoke();
  const { service, account } = getKeyIdentity(profileId);
  if (!invoke) {
    return _transientStore.has(account);
  }
  const result = await invoke("get_secure_key", { service, account }) as { found: boolean };
  return result.found;
}

export async function getSecureKeyValue(profileId: string): Promise<string | null> {
  const invoke = await getInvoke();
  const { service, account } = getKeyIdentity(profileId);
  if (!invoke) {
    return _transientStore.get(account) ?? null;
  }
  try {
    return await invoke("get_secure_key_value", { service, account }) as string;
  } catch {
    return null;
  }
}

export async function deleteSecureKey(profileId: string): Promise<void> {
  const invoke = await getInvoke();
  const { service, account } = getKeyIdentity(profileId);
  if (!invoke) {
    _transientStore.delete(account);
    return;
  }
  await invoke("delete_secure_key", { service, account });
}
