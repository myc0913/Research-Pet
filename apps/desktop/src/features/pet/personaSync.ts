/** Phase 5-D0.4-A: Runtime cross-window persona/style synchronization.
 *
 *  Problem: Changing persona/style in the main window persisted correctly but the
 *  already-running mini pet window did not update until frontend restart.
 *
 *  Design:
 *  - PersonaContext in each window listens for storage events on PERSONA_STORAGE_KEY.
 *  - PersonaSelector calls notifyPetPersonaChanged() after successful persistence,
 *    which dispatches a same-window CustomEvent so PersonaProvider updates immediately.
 *  - The other window receives the storage event and updates its PersonaContext state,
 *    which triggers React re-render in MiniPetView with the new visual.
 *  - Tauri event APIs are not required — localStorage storage events work cross-window
 *    within the same Tauri WebView2 origin.
 *
 *  Professional-minimal mini pet visibility policy:
 *  - gugu/default → floating PNG mini pet visible
 *  - professional-minimal → floating mini pet hidden (tray show/hide/exit still works)
 */

import type { PetPersona } from "./personaTypes";

// ── Event name (same-window) ──────────────────────────────────────────

const PERSONA_SYNC_EVENT = "research_pet:persona_sync";

// ── Payload ────────────────────────────────────────────────────────────

export interface PersonaChangePayload {
  personaId: string;
  personaDisplayName: string;
  tone: string;
  visualThemeId: string;
}

export function buildPayload(persona: PetPersona): PersonaChangePayload {
  return {
    personaId: persona.id,
    personaDisplayName: persona.displayName,
    tone: persona.tone,
    visualThemeId: persona.visualThemeId,
  };
}

// ── Notify (call after persona change persisted) ──────────────────────

/** Dispatch persona change for same-window listeners.
 *  After calling this, PersonaProvider in the current window updates
 *  immediately. The other window receives the update via localStorage
 *  storage event (handled by PersonaContext's existing storage listener). */
export function notifyPetPersonaChanged(payload: PersonaChangePayload): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent(PERSONA_SYNC_EVENT, { detail: payload }),
  );
}

// ── Subscribe ─────────────────────────────────────────────────────────

export type PersonaChangeHandler = (payload: PersonaChangePayload) => void;

/** Subscribe to runtime persona changes (same-window CustomEvent).
 *  Returns an unsubscribe function.
 *  For cross-window changes, PersonaContext already handles storage events. */
export function subscribePetPersonaChanged(
  handler: PersonaChangeHandler,
): () => void {
  if (typeof window === "undefined") return () => {};

  const onCustomEvent = (e: Event) => {
    const detail = (e as CustomEvent<PersonaChangePayload>).detail;
    if (detail && detail.personaId) {
      handler(detail);
    }
  };

  window.addEventListener(PERSONA_SYNC_EVENT, onCustomEvent);

  return () => {
    window.removeEventListener(PERSONA_SYNC_EVENT, onCustomEvent);
  };
}

// ── Professional-minimal mini pet visibility policy ────────────────────

/** Returns true when the persona warrants hiding the floating mini pet window.
 *  MVP policy: professional-minimal → hide; all others → show. */
export function shouldHideMiniPet(personaId: string): boolean {
  return personaId === "professional-minimal";
}
