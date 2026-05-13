/** Phase 5-B2: Cross-window pet task state transport.
 *
 *  Uses localStorage as the transport medium so the main window can publish
 *  task state and the mini pet window can subscribe without Tauri Rust changes.
 *  localStorage `storage` events fire in cross-window contexts within the
 *  same origin (Tauri WebView2 / browser).
 *
 *  Phase 5-C2: Extended with PendingDropSnapshot for drop-to-pet import.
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

/** Active TTL timer handle for auto-expiry. */
let ttlTimer: ReturnType<typeof setTimeout> | null = null;

/** Schedule auto-expiry when the snapshot has an expiresAt.
 *  Clears any previous timer; fires listeners when TTL elapses. */
function scheduleTtlExpiry(snapshot: PetTaskStateSnapshot): void {
  if (ttlTimer !== null) {
    clearTimeout(ttlTimer);
    ttlTimer = null;
  }
  if (!snapshot.expiresAt) return;

  const remaining = snapshot.expiresAt - Date.now();
  if (remaining <= 0) {
    // Already expired — force re-evaluation
    const current = applyTTL(snapshot);
    if (current.state !== snapshot.state) {
      writeStored(current);
      for (const fn of listeners) {
        try { fn(current); } catch { /* swallow */ }
      }
    }
    return;
  }

  ttlTimer = setTimeout(() => {
    ttlTimer = null;
    const current = getPetTaskState();
    // getPetTaskState already applies TTL and writes back if expired
    for (const fn of listeners) {
      try { fn(current); } catch { /* swallow */ }
    }
  }, remaining + 50); // small buffer to ensure Date.now() >= expiresAt
}

// ── Public API ────────────────────────────────────────────────────────

export function getPetTaskState(): PetTaskStateSnapshot {
  const stored = readStored();
  if (!stored) {
    const idle = idleSnapshot();
    writeStored(idle);
    scheduleTtlExpiry(idle);
    return idle;
  }
  const current = applyTTL(stored);
  if (current.updatedAt !== stored.updatedAt) {
    writeStored(current);
  }
  scheduleTtlExpiry(current);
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
  scheduleTtlExpiry(current);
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

// ── Phase 5-C2: Pending drop transport for drop-to-pet import ──────────

export interface PendingDropSnapshot {
  file_name: string;
  timestamp: number;
  /** Monotonic counter to detect stale/duplicate notifications. */
  seq: number;
}

const PENDING_DROP_KEY = "research_pet.pending_drop";
const PENDING_DROP_EVENT = "research_pet:pending_drop";
const PENDING_DROP_MAX_AGE_MS = 120_000; // 2 minutes — drop is stale after this

let pendingDropSeq = 0;

export function setPendingDrop(file_name: string): void {
  try {
    if (typeof localStorage === "undefined") return;
    pendingDropSeq += 1;
    const snapshot: PendingDropSnapshot = {
      file_name,
      timestamp: Date.now(),
      seq: pendingDropSeq,
    };
    localStorage.setItem(PENDING_DROP_KEY, JSON.stringify(snapshot));
  } catch {
    // storage full — silently ignore
  }
}

export function getPendingDrop(): PendingDropSnapshot | null {
  try {
    if (typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(PENDING_DROP_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PendingDropSnapshot;
    // Validate required fields
    if (!parsed.file_name || typeof parsed.timestamp !== "number" || typeof parsed.seq !== "number") {
      return null;
    }
    // Stale check
    if (Date.now() - parsed.timestamp > PENDING_DROP_MAX_AGE_MS) {
      clearPendingDrop();
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearPendingDrop(): void {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.removeItem(PENDING_DROP_KEY);
  } catch {
    // ignore
  }
}

/** Subscribe to pending drop changes (cross-window via storage event). */
type PendingDropListener = (snapshot: PendingDropSnapshot | null) => void;
const pendingDropListeners = new Set<PendingDropListener>();

export function subscribePendingDrop(fn: PendingDropListener): () => void {
  pendingDropListeners.add(fn);
  return () => { pendingDropListeners.delete(fn); };
}

if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key !== PENDING_DROP_KEY) return;
    const snapshot = getPendingDrop();
    for (const fn of pendingDropListeners) {
      try { fn(snapshot); } catch { /* swallow */ }
    }
  });

  // Same-window custom event for test / same-window notification
  window.addEventListener(PENDING_DROP_EVENT, () => {
    const snapshot = getPendingDrop();
    for (const fn of pendingDropListeners) {
      try { fn(snapshot); } catch { /* swallow */ }
    }
  });
}

export function dispatchPendingDropEvent(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(PENDING_DROP_EVENT));
  }
}
