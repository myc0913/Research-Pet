/** Phase 5-C1.1: First-run onboarding state persisted to localStorage.
 *  Safe fallback for corrupt/invalid data; no backend calls required. */

export const ONBOARDING_STORAGE_KEY = "research_pet.onboarding_completed";

export function isOnboardingCompleted(): boolean {
  try {
    if (typeof localStorage === "undefined") return false;
    const raw = localStorage.getItem(ONBOARDING_STORAGE_KEY);
    if (raw === null) return false;
    // Tolerate only valid JSON with truthy boolean value
    const parsed = JSON.parse(raw);
    return parsed === true;
  } catch {
    // Corrupt or invalid → treat as not completed (safe default)
    return false;
  }
}

export function markOnboardingComplete(): void {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(ONBOARDING_STORAGE_KEY, JSON.stringify(true));
  } catch {
    // storage unavailable — silently ignore, in-memory state still works
  }
}

/** Reset onboarding so it shows again on next App render.
 *  Only removes the onboarding flag. Does NOT touch documents, provider
 *  config, persona, projects, reports, or any other data. */
export function resetOnboarding(): void {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.removeItem(ONBOARDING_STORAGE_KEY);
  } catch {
    // silently ignore
  }
}

/** @deprecated Use resetOnboarding() instead. */
export function resetOnboardingForTesting(): void {
  resetOnboarding();
}
