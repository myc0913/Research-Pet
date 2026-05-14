import type { PetCopywritingPack } from "./personaTypes";
import { getPersonaCopywritingPack } from "./copywriting";

export type PetMood = "idle" | "loading" | "happy" | "warning" | "error";

export interface PetState {
  mood: PetMood;
  message: string;
}

export function getBackendStatusMood(
  liveOk: boolean,
  readyOk: boolean,
  copy?: PetCopywritingPack,
): PetState {
  const cw = copy ?? getPersonaCopywritingPack();
  if (!liveOk) {
    return {
      mood: "error",
      message: cw.errorMessage,
    };
  }
  if (!readyOk) {
    return {
      mood: "warning",
      message: cw.warningMessage,
    };
  }
  return {
    mood: "idle",
    message: cw.idleMessage,
  };
}
