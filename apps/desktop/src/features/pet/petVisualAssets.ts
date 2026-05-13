import type { PetSkin, PetTaskState } from "./personaTypes";

import guguErrorSrc from "../../assets/pet/gugu/gugu_error.png";
import guguIdleSrc from "../../assets/pet/gugu/gugu_idle.png";
import guguReadingSrc from "../../assets/pet/gugu/gugu_reading.png";
import guguSuccessSrc from "../../assets/pet/gugu/gugu_success.png";
import guguThinkingSrc from "../../assets/pet/gugu/gugu_thinking.png";

export interface PetImageAsset {
  src: string;
  assetId: string;
  alt: string;
}

export type PetImageAssetState = PetTaskState | "success" | "asking" | "archiving";

const GUGU_PNG_SKIN_IDS = new Set(["gugu-default", "gugu-png"]);

/** States that have a dedicated (non-idle-fallback) PNG asset. */
const DEDICATED_ASSET_STATES = new Set<PetImageAssetState>([
  "idle",
  "reading",
  "thinking",
  "asking",
  "done",
  "success",
  "warning",
  "error",
]);

const guguIdleAsset: PetImageAsset = {
  src: guguIdleSrc,
  assetId: "gugu_idle.png",
  alt: "Gugu penguin idle",
};

export const guguPetAssetMap: Record<PetImageAssetState, PetImageAsset> = {
  idle: guguIdleAsset,
  loading: guguIdleAsset,
  importing: guguIdleAsset,
  parsing: guguIdleAsset,
  reading: {
    src: guguReadingSrc,
    assetId: "gugu_reading.png",
    alt: "Gugu penguin reading",
  },
  thinking: {
    src: guguThinkingSrc,
    assetId: "gugu_thinking.png",
    alt: "Gugu penguin thinking",
  },
  asking: {
    src: guguThinkingSrc,
    assetId: "gugu_thinking.png",
    alt: "Gugu penguin thinking",
  },
  recommending: guguIdleAsset,
  done: {
    src: guguSuccessSrc,
    assetId: "gugu_success.png",
    alt: "Gugu penguin success",
  },
  success: {
    src: guguSuccessSrc,
    assetId: "gugu_success.png",
    alt: "Gugu penguin success",
  },
  warning: {
    src: guguErrorSrc,
    assetId: "gugu_error.png",
    alt: "Gugu penguin warning",
  },
  error: {
    src: guguErrorSrc,
    assetId: "gugu_error.png",
    alt: "Gugu penguin error",
  },
  archiving: guguIdleAsset,
  resting: guguIdleAsset,
};

export function resolvePetAssetForState(
  state: PetImageAssetState,
  skin: PetSkin | null | undefined,
): PetImageAsset | null {
  if (!skin || skin.assetStyle !== "png" || !GUGU_PNG_SKIN_IDS.has(skin.id)) {
    return null;
  }

  return guguPetAssetMap[state] ?? guguIdleAsset;
}

/** Returns true when the state has a dedicated PNG asset (not an idle fallback).
 *  Used by the visual state resolver to signal when the lower-right badge
 *  can be hidden for gugu PNG skin. */
export function hasDedicatedGuguAsset(state: PetImageAssetState, skin: PetSkin | null | undefined): boolean {
  if (!skin || skin.assetStyle !== "png" || !GUGU_PNG_SKIN_IDS.has(skin.id)) {
    return false;
  }
  return DEDICATED_ASSET_STATES.has(state);
}

/** Per-state image calibration for baseline/size stabilization.
 *  All PNGs share the same native dimensions (1254x1254) and use
 *  object-fit: contain, so defaults are neutral. Tune here if needed. */
export interface PetImageCalibration {
  scale: number;
  translateY: number;
}

export const DEFAULT_CALIBRATION: PetImageCalibration = { scale: 1, translateY: 0 };

export const PET_IMAGE_CALIBRATION: Partial<Record<PetImageAssetState, PetImageCalibration>> = {
  // All states use neutral defaults; tune per-state if visual drift is observed.
};

export function getPetImageCalibration(state: PetImageAssetState): PetImageCalibration {
  return PET_IMAGE_CALIBRATION[state] ?? DEFAULT_CALIBRATION;
}
