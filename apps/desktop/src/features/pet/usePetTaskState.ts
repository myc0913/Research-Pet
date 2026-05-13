/** Phase 5-B2: React hook for pet task state transport.
 *
 *  Consumed by MiniPetView (mini pet window) to read live task state,
 *  and by main-window components to publish task state events.
 */

import { useState, useEffect, useCallback } from "react";
import type { PetTaskState } from "./personaTypes";
import type { PetTaskStateSnapshot, TaskSource } from "./petTaskState";
import {
  getPetTaskState,
  setPetTaskState as publish,
  resetPetTaskState as reset,
  subscribePetTaskState,
  TTL_DONE,
  TTL_ERROR,
  TTL_WARNING,
  SAME_WINDOW_EVENT,
} from "./petTaskState";

export type { PetTaskStateSnapshot, TaskSource };

export function usePetTaskState() {
  const [snapshot, setSnapshot] = useState<PetTaskStateSnapshot>(getPetTaskState);

  useEffect(() => {
    const unsubscribe = subscribePetTaskState((s) => setSnapshot(s));
    return unsubscribe;
  }, []);

  const publishState = useCallback(
    (state: PetTaskState, source: TaskSource, opts?: { reason?: string; documentId?: string; temporary?: boolean }) => {
      let expiresAt: number | undefined;
      if (opts?.temporary) {
        const ttl =
          state === "done" ? TTL_DONE :
          state === "error" ? TTL_ERROR :
          state === "warning" ? TTL_WARNING :
          undefined;
        if (ttl !== undefined) {
          expiresAt = Date.now() + ttl;
        }
      }
      publish({
        state,
        source,
        reason: opts?.reason,
        documentId: opts?.documentId,
        expiresAt,
      });
      // Fire same-window custom event for immediate local notification
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent(SAME_WINDOW_EVENT));
      }
    },
    [],
  );

  const resetState = useCallback(() => {
    reset();
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent(SAME_WINDOW_EVENT));
    }
  }, []);

  return {
    /** Current resolved task state (TTL already applied). */
    state: snapshot.state,
    /** Full snapshot for diagnostics. */
    snapshot,
    /** Publish a new task state event. */
    publishState,
    /** Reset to idle. */
    resetState,
  };
}
