/** Phase 5-B1: Skin-agnostic mini pet visual state resolver.
 *
 *  Maps PetTaskState → MiniPetVisualState through the active PetSkin.
 *  Prefers skin-specific state assets; falls back to generic badges/effects.
 *  Safe for unknown states, missing skins, and empty stateAssetMap.
 */

import type {
  PetTaskState,
  PetSkin,
  MiniPetVisualState,
  FallbackBadge,
  FallbackEffect,
} from "./personaTypes";
import { resolvePetAssetForState, hasDedicatedGuguAsset } from "./petVisualAssets";

// ── Default visual mapping (badge + effect per state) ─────────────────

interface StateVisualDefault {
  badge: FallbackBadge;
  effect: FallbackEffect;
}

const DEFAULT_STATE_VISUALS: Record<PetTaskState, StateVisualDefault> = {
  idle:         { badge: "none",     effect: "none" },
  loading:      { badge: "search",   effect: "pulse" },
  importing:    { badge: "file",     effect: "pulse" },
  parsing:      { badge: "folder",   effect: "pulse" },
  reading:      { badge: "book",     effect: "float" },
  thinking:     { badge: "sparkle",  effect: "blink" },
  recommending: { badge: "sparkle",  effect: "glow" },
  done:         { badge: "none",     effect: "glow" },
  warning:      { badge: "warning",  effect: "shake-soft" },
  error:        { badge: "error",    effect: "shake-soft" },
  resting:      { badge: "sleep",    effect: "dim" },
};

/** Ultimate fallback glyph when neither a state-specific nor idle asset exists. */
export const FALLBACK_GLYPH = "🐧";

// ── ARIA labels ───────────────────────────────────────────────────────

const ARIA_LABELS: Record<PetTaskState, string> = {
  idle:          "Pet is idle",
  loading:       "Pet is loading",
  importing:     "Pet is importing a file",
  parsing:       "Pet is parsing a document",
  reading:       "Pet is reading",
  thinking:      "Pet is thinking",
  recommending:  "Pet is generating recommendations",
  done:          "Pet has completed the task",
  warning:       "Pet has detected a warning",
  error:         "Pet has encountered an error",
  resting:       "Pet is resting",
};

// ── Internal helpers (exported for testing) ───────────────────────────

export function getGlyph(state: PetTaskState, skin: PetSkin): string {
  // 1. Exact state match in skin
  if (skin.stateAssetMap?.[state]) {
    return skin.stateAssetMap[state]!;
  }
  // 2. Idle glyph as general fallback (every skin should have idle)
  if (skin.stateAssetMap?.idle) {
    return skin.stateAssetMap.idle;
  }
  // 3. Hardcoded emoji as ultimate safety net
  return FALLBACK_GLYPH;
}

export function resolveFallbackBadge(
  state: PetTaskState,
  skin: PetSkin,
): FallbackBadge {
  const defaults = DEFAULT_STATE_VISUALS[state] ?? DEFAULT_STATE_VISUALS.idle;
  if (skin.fallbackMode === "effect-only" || skin.fallbackMode === "base-only") {
    return "none";
  }
  return defaults.badge;
}

export function resolveFallbackEffect(
  state: PetTaskState,
  skin: PetSkin,
): FallbackEffect {
  const defaults = DEFAULT_STATE_VISUALS[state] ?? DEFAULT_STATE_VISUALS.idle;
  if (skin.fallbackMode === "base-only") {
    return "none";
  }
  return defaults.effect;
}

// ── Main resolver ─────────────────────────────────────────────────────

/** Resolve a complete MiniPetVisualState from a PetTaskState and PetSkin.
 *
 *  Safety guarantees:
 *  - Unknown state → falls back to idle visuals.
 *  - Missing stateAssetMap → uses idle glyph, then FALLBACK_GLYPH.
 *  - Missing skin (null/undefined) → returns idle safe default.
 */
export function resolveMiniPetVisualState(
  state: PetTaskState,
  skin: PetSkin | null | undefined,
): MiniPetVisualState {
  // Safe skin fallback
  const safeSkin: PetSkin = skin ?? {
    id: "fallback",
    displayName: "Fallback",
    assetStyle: "emoji",
    stateAssetMap: { idle: FALLBACK_GLYPH },
    fallbackMode: "badge-overlay",
  };

  // Safe state fallback
  const safeState: PetTaskState =
    state in DEFAULT_STATE_VISUALS ? state : "idle";

  const imageAsset = resolvePetAssetForState(safeState, safeSkin);

  return {
    state: safeState,
    visualMode: imageAsset ? "image" : "glyph",
    glyph: getGlyph(safeState, safeSkin),
    imageSrc: imageAsset?.src,
    imageAssetId: imageAsset?.assetId,
    imageAlt: imageAsset?.alt,
    imageIsDedicated: hasDedicatedGuguAsset(safeState, safeSkin),
    fallbackBadge: resolveFallbackBadge(safeState, safeSkin),
    fallbackEffect: resolveFallbackEffect(safeState, safeSkin),
    priority: 0,
    durationPolicy: "persistent",
    ariaLabel: ARIA_LABELS[safeState],
    testId: `mini-pet-state-${safeState}`,
  };
}

// Export for testing
export { DEFAULT_STATE_VISUALS };
