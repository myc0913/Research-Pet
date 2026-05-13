/** Phase 5-B2: Cross-window pet task state transport.
 *
 *  Uses localStorage as the transport medium so the main window can publish
 *  task state and the mini pet window can subscribe without Tauri Rust changes.
 *  localStorage `storage` events fire in cross-window contexts within the
 *  same origin (Tauri WebView2 / browser).
 */

import type { PetTaskState } from "./personaTypes";

// ── Types ─────────────────────────────────────────────────────────────

export type TaskSource =
  | "idle"
  | "import"
  | "parse"
  | "quick_read"
  | "deep_read"
  | "ask_paper"
  | "archive"
  | "system";

export interface PetTaskStateSnapshot {
  state: PetTaskState;
  source: TaskSource;
  reason?: string;
  documentId?: string;
  /** Monotonic update counter. Higher = newer. */
  updatedAt: number;
  /** If set, state reverts to idle after this timestamp (ms since epoch). */
  expiresAt?: number;
}

// ── TTL policy (ms) ───────────────────────────────────────────────────

/** Temporary states revert to idle after this duration. */
export const TTL_DONE = 3000;
export const TTL_ERROR = 5000;
export const TTL_WARNING = 5000;

// ── Storage key ───────────────────────────────────────────────────────

const STORAGE_KEY = "research_pet.pet_task_state";

// ── Subscribers ───────────────────────────────────────────────────────

type Listener = (snapshot: PetTaskStateSnapshot) => void;
const listeners = new Set<Listener>();

// ── Monotonic counter ─────────────────────────────────────────────────

let seq = Date.now();

function nextSeq(): number {
  seq = Math.max(seq + 1, Date.now());
  return seq;
}

// ── Idle snapshot factory ─────────────────────────────────────────────

function idleSnapshot(): PetTaskStateSnapshot {
  return {
    state: "idle",
    source: "idle",
    updatedAt: nextSeq(),
  };
}

// ── Read / Write / Expire ─────────────────────────────────────────────

function readStored(): PetTaskStateSnapshot | null {
  try {
    if (typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PetTaskStateSnapshot;
    // Validate state value
    const validStates: PetTaskState[] = [
      "idle", "loading", "importing", "parsing", "reading",
      "thinking", "recommending", "done", "warning", "error", "resting",
    ];
    if (!validStates.includes(parsed.state)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeStored(snapshot: PetTaskStateSnapshot): void {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // storage full or unavailable — silently ignore
  }
}

/** Check TTL and return idle if expired. */
function applyTTL(snapshot: PetTaskStateSnapshot): PetTaskStateSnapshot {
  if (snapshot.expiresAt && Date.now() >= snapshot.expiresAt) {
    return idleSnapshot();
  }
  return snapshot;
}

// ── Public API ────────────────────────────────────────────────────────

export function getPetTaskState(): PetTaskStateSnapshot {
  const stored = readStored();
  if (!stored) {
    const idle = idleSnapshot();
    writeStored(idle);
    return idle;
  }
  const current = applyTTL(stored);
  if (current.updatedAt !== stored.updatedAt) {
    writeStored(current);
  }
  return current;
}

export function setPetTaskState(snapshot: Omit<PetTaskStateSnapshot, "updatedAt">): void {
  const full: PetTaskStateSnapshot = {
    ...snapshot,
    updatedAt: nextSeq(),
  };

  // Persist
  writeStored(full);

  // Notify local subscribers
  const current = getPetTaskState();
  for (const fn of listeners) {
    try { fn(current); } catch { /* swallow listener errors */ }
  }
}

export function resetPetTaskState(): void {
  setPetTaskState({
    state: "idle",
    source: "idle",
  });
}

export function subscribePetTaskState(fn: Listener): () => void {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

// ── Cross-window listener (storage event) ─────────────────────────────

if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key !== STORAGE_KEY) return;
    const current = getPetTaskState();
    for (const fn of listeners) {
      try { fn(current); } catch { /* swallow */ }
    }
  });
}

// ── Same-window custom event (for non-storage-event browsers / test) ───

export const SAME_WINDOW_EVENT = "research_pet:pet_task_state";

if (typeof window !== "undefined") {
  window.addEventListener(SAME_WINDOW_EVENT, () => {
    const current = getPetTaskState();
    for (const fn of listeners) {
      try { fn(current); } catch { /* swallow */ }
    }
  });
}
