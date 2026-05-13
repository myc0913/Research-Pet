import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  getPetTaskState,
  setPetTaskState,
  resetPetTaskState,
  subscribePetTaskState,
  TTL_DONE,
  TTL_ERROR,
  SAME_WINDOW_EVENT,
  setPendingDrop,
  getPendingDrop,
  clearPendingDrop,
  subscribePendingDrop,
  dispatchPendingDropEvent,
} from "./petTaskState";
import type { PendingDropSnapshot } from "./petTaskState";

// Clear localStorage and reset state between tests
beforeEach(() => {
  localStorage.clear();
  resetPetTaskState();
});

afterEach(() => {
  localStorage.clear();
});

describe("getPetTaskState", () => {
  it("defaults to idle when no state stored", () => {
    const s = getPetTaskState();
    expect(s.state).toBe("idle");
    expect(s.source).toBe("idle");
    expect(s.updatedAt).toBeGreaterThan(0);
    expect(s.expiresAt).toBeUndefined();
  });

  it("returns idle when stored data is corrupt", () => {
    localStorage.setItem("research_pet.pet_task_state", "not-json");
    const s = getPetTaskState();
    expect(s.state).toBe("idle");
  });

  it("returns idle when stored state is invalid", () => {
    localStorage.setItem("research_pet.pet_task_state", JSON.stringify({ state: "bogus", source: "idle", updatedAt: 1 }));
    const s = getPetTaskState();
    expect(s.state).toBe("idle");
  });
});

describe("setPetTaskState", () => {
  it("stores and retrieves a valid state", () => {
    setPetTaskState({ state: "reading", source: "quick_read" });
    const s = getPetTaskState();
    expect(s.state).toBe("reading");
    expect(s.source).toBe("quick_read");
  });

  it("notifies subscribers", () => {
    const fn = vi.fn();
    subscribePetTaskState(fn);
    setPetTaskState({ state: "thinking", source: "ask_paper" });
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn.mock.calls[0][0].state).toBe("thinking");
  });

  it("allows unsubscribing", () => {
    const fn = vi.fn();
    const unsub = subscribePetTaskState(fn);
    unsub();
    setPetTaskState({ state: "error", source: "system" });
    expect(fn).not.toHaveBeenCalled();
  });

  it("sets updatedAt monotonically increasing", () => {
    setPetTaskState({ state: "reading", source: "quick_read" });
    const first = getPetTaskState();
    setPetTaskState({ state: "done", source: "quick_read" });
    const second = getPetTaskState();
    expect(second.updatedAt).toBeGreaterThan(first.updatedAt);
  });
});

describe("resetPetTaskState", () => {
  it("returns to idle", () => {
    setPetTaskState({ state: "reading", source: "quick_read" });
    resetPetTaskState();
    const s = getPetTaskState();
    expect(s.state).toBe("idle");
    expect(s.source).toBe("idle");
  });
});

describe("TTL / temporary states", () => {
  it("returns idle when done state has expired", () => {
    const past = Date.now() - 1;
    localStorage.setItem("research_pet.pet_task_state", JSON.stringify({
      state: "done", source: "quick_read", updatedAt: 1, expiresAt: past,
    }));
    const s = getPetTaskState();
    expect(s.state).toBe("idle");
  });

  it("returns done when done state has not expired", () => {
    const future = Date.now() + 10000;
    localStorage.setItem("research_pet.pet_task_state", JSON.stringify({
      state: "done", source: "quick_read", updatedAt: 2, expiresAt: future,
    }));
    const s = getPetTaskState();
    expect(s.state).toBe("done");
  });

  it("returns idle when error state has expired", () => {
    const past = Date.now() - 1;
    localStorage.setItem("research_pet.pet_task_state", JSON.stringify({
      state: "error", source: "system", updatedAt: 1, expiresAt: past,
    }));
    const s = getPetTaskState();
    expect(s.state).toBe("idle");
  });

  it("TTL constants are reasonable", () => {
    expect(TTL_DONE).toBeGreaterThan(0);
    expect(TTL_ERROR).toBeGreaterThan(TTL_DONE);
  });
});

describe("cross-window notification", () => {
  it("same-window custom event notifies subscribers", () => {
    const fn = vi.fn();
    subscribePetTaskState(fn);
    setPetTaskState({ state: "reading", source: "quick_read" });
    fn.mockClear();

    window.dispatchEvent(new CustomEvent(SAME_WINDOW_EVENT));
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("storage event from other window notifies subscribers", () => {
    const fn = vi.fn();
    subscribePetTaskState(fn);
    fn.mockClear();

    // Write to localStorage first (simulates cross-window: window A writes, window B gets event)
    localStorage.setItem("research_pet.pet_task_state", JSON.stringify({
      state: "thinking", source: "ask_paper", updatedAt: 9,
    }));

    // Simulate cross-window storage event
    window.dispatchEvent(new StorageEvent("storage", {
      key: "research_pet.pet_task_state",
      newValue: localStorage.getItem("research_pet.pet_task_state"),
    }));

    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn.mock.calls[0][0].state).toBe("thinking");
  });

  it("storage event for other key is ignored", () => {
    const fn = vi.fn();
    subscribePetTaskState(fn);
    fn.mockClear();

    window.dispatchEvent(new StorageEvent("storage", {
      key: "some_other_key",
      newValue: "ignored",
    }));

    expect(fn).not.toHaveBeenCalled();
  });
});

describe("all PetTaskState values", () => {
  const states = ["idle", "loading", "importing", "parsing", "reading",
    "thinking", "recommending", "done", "warning", "error", "resting"] as const;

  it("all valid states can be set and retrieved", () => {
    for (const state of states) {
      setPetTaskState({ state, source: "system" });
      expect(getPetTaskState().state).toBe(state);
    }
  });
});

describe("listener errors are swallowed", () => {
  it("other listeners still fire after one throws", () => {
    const goodFn = vi.fn();
    const badFn = vi.fn(() => { throw new Error("boom"); });
    subscribePetTaskState(badFn);
    subscribePetTaskState(goodFn);

    // Should not throw
    expect(() => setPetTaskState({ state: "reading", source: "system" })).not.toThrow();
    expect(goodFn).toHaveBeenCalledTimes(1);
  });
});

// ── Phase 5-C2: Pending drop transport ──────────────────────────────

describe("pending drop transport", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it("getPendingDrop returns null when no drop stored", () => {
    expect(getPendingDrop()).toBeNull();
  });

  it("setPendingDrop stores and getPendingDrop retrieves", () => {
    setPendingDrop("paper.pdf");
    const pending = getPendingDrop();
    expect(pending).not.toBeNull();
    expect(pending!.file_name).toBe("paper.pdf");
    expect(pending!.timestamp).toBeGreaterThan(0);
    expect(pending!.seq).toBeGreaterThan(0);
  });

  it("clearPendingDrop removes stored drop", () => {
    setPendingDrop("paper.pdf");
    clearPendingDrop();
    expect(getPendingDrop()).toBeNull();
  });

  it("getPendingDrop returns null for corrupt JSON", () => {
    localStorage.setItem("research_pet.pending_drop", "not-json");
    expect(getPendingDrop()).toBeNull();
  });

  it("getPendingDrop returns null for missing file_name field", () => {
    localStorage.setItem("research_pet.pending_drop", JSON.stringify({ timestamp: 1, seq: 1 }));
    expect(getPendingDrop()).toBeNull();
  });

  it("getPendingDrop returns null for missing timestamp field", () => {
    localStorage.setItem("research_pet.pending_drop", JSON.stringify({ file_name: "a.pdf", seq: 1 }));
    expect(getPendingDrop()).toBeNull();
  });

  it("getPendingDrop returns null for stale drop", () => {
    const staleTimestamp = Date.now() - 130_000; // older than 2-minute max age
    localStorage.setItem("research_pet.pending_drop", JSON.stringify({
      file_name: "stale.pdf", timestamp: staleTimestamp, seq: 1,
    }));
    expect(getPendingDrop()).toBeNull();
    // Stale key should be cleaned up
    expect(localStorage.getItem("research_pet.pending_drop")).toBeNull();
  });

  it("getPendingDrop returns valid for recent drop", () => {
    localStorage.setItem("research_pet.pending_drop", JSON.stringify({
      file_name: "fresh.pdf", timestamp: Date.now() - 5000, seq: 1,
    }));
    const pending = getPendingDrop();
    expect(pending).not.toBeNull();
    expect(pending!.file_name).toBe("fresh.pdf");
  });

  it("seq increases monotonically across setPendingDrop calls", () => {
    setPendingDrop("first.pdf");
    const first = getPendingDrop()!;
    setPendingDrop("second.pdf");
    const second = getPendingDrop()!;
    expect(second.seq).toBeGreaterThan(first.seq);
  });

  it("subscribePendingDrop notifies on storage event", () => {
    const fn = vi.fn();
    subscribePendingDrop(fn);

    // Simulate cross-window storage event
    localStorage.setItem("research_pet.pending_drop", JSON.stringify({
      file_name: "cross.pdf", timestamp: Date.now(), seq: 5,
    }));
    window.dispatchEvent(new StorageEvent("storage", {
      key: "research_pet.pending_drop",
      newValue: localStorage.getItem("research_pet.pending_drop"),
    }));

    expect(fn).toHaveBeenCalledTimes(1);
    const snapshot = fn.mock.calls[0][0] as PendingDropSnapshot;
    expect(snapshot.file_name).toBe("cross.pdf");
  });

  it("subscribePendingDrop ignores storage events for other keys", () => {
    const fn = vi.fn();
    subscribePendingDrop(fn);

    window.dispatchEvent(new StorageEvent("storage", {
      key: "some_other_key",
      newValue: "ignored",
    }));

    expect(fn).not.toHaveBeenCalled();
  });

  it("subscribePendingDrop unsubscribes correctly", () => {
    const fn = vi.fn();
    const unsub = subscribePendingDrop(fn);
    unsub();

    localStorage.setItem("research_pet.pending_drop", JSON.stringify({
      file_name: "unsub.pdf", timestamp: Date.now(), seq: 10,
    }));
    window.dispatchEvent(new StorageEvent("storage", {
      key: "research_pet.pending_drop",
      newValue: localStorage.getItem("research_pet.pending_drop"),
    }));

    expect(fn).not.toHaveBeenCalled();
  });

  it("dispatchPendingDropEvent notifies same-window subscribers", () => {
    const fn = vi.fn();
    subscribePendingDrop(fn);

    setPendingDrop("same-window.pdf");
    dispatchPendingDropEvent();

    expect(fn).toHaveBeenCalledTimes(1);
    const snapshot = fn.mock.calls[0][0] as PendingDropSnapshot;
    expect(snapshot.file_name).toBe("same-window.pdf");
  });

  it("setting pending drop does not affect pet task state", () => {
    setPetTaskState({ state: "reading", source: "quick_read" });
    setPendingDrop("paper.pdf");

    // Pet task state should still be reading
    expect(getPetTaskState().state).toBe("reading");

    // Clear pending drop
    clearPendingDrop();

    // Pet task state should still be reading
    expect(getPetTaskState().state).toBe("reading");
  });

  it("pending drop with non-numeric timestamp returns null", () => {
    localStorage.setItem("research_pet.pending_drop", JSON.stringify({
      file_name: "a.pdf", timestamp: "not-a-number", seq: 1,
    }));
    expect(getPendingDrop()).toBeNull();
  });

  it("pending drop with non-numeric seq returns null", () => {
    localStorage.setItem("research_pet.pending_drop", JSON.stringify({
      file_name: "a.pdf", timestamp: Date.now(), seq: "not-a-number",
    }));
    expect(getPendingDrop()).toBeNull();
  });
});
