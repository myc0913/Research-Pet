/** Frontend persona contract — Phase 5-A0.
 *  Persona changes affect presentation only:
 *  labels, messages, visual state expression, copywriting tone.
 *  Never: scientific claims, evidence rules, provider behavior, retrieval, reading logic.
 */

export type PersonaTone = "cute" | "academic" | "minimal" | "energetic";

export interface PetPersona {
  id: string;
  displayName: string;
  speciesOrStyleFamily: string;
  tone: PersonaTone;
  visualThemeId: string;
  motionSetId: string;
  copywritingPackId: string;
  isDefault: boolean;
}

export interface PetCopywritingPack {
  id: string;
  assistantName: string;
  tagline: string;
  quickReadActionName: string;
  deepReadActionName: string;
  askPaperActionName: string;
  archiveSuggestionActionName: string;
  idleMessage: string;
  loadingMessage: string;
  importingMessage: string;
  parsingMessage: string;
  readingMessage: string;
  thinkingMessage: string;
  recommendingMessage: string;
  doneMessage: string;
  warningMessage: string;
  errorMessage: string;
  restingMessage: string;
}

// ── Phase 5-B1: Skin-Agnostic Pet Task State ──────────────────────────

/** Semantic task state independent from any specific pet image or mascot.
 *  These 11 states form the stable contract across all personas/skins. */
export type PetTaskState =
  | "idle"
  | "loading"
  | "importing"
  | "parsing"
  | "reading"
  | "thinking"
  | "recommending"
  | "done"
  | "warning"
  | "error"
  | "resting";

// ── Phase 5-B1: Mini Pet State Visual Contract ────────────────────────

export type FallbackBadge =
  | "none"
  | "file"
  | "search"
  | "book"
  | "question"
  | "folder"
  | "sparkle"
  | "warning"
  | "error"
  | "sleep";

export type FallbackEffect =
  | "none"
  | "pulse"
  | "float"
  | "blink"
  | "shake-soft"
  | "glow"
  | "dim";

export type DurationPolicy = "persistent" | "temporary";

/** How MiniPetView should render the main visual body. */
export type VisualRenderMode = "glyph" | "image";

/** Resolved visual state for the mini pet window.
 *  Produced by the resolver, consumed by MiniPetView. */
export interface MiniPetVisualState {
  state: PetTaskState;
  /** How to render the main pet body:
   *  - "glyph": render glyph as text (emoji / CSS dot character).
   *  - "image": render a static transparent image asset. */
  visualMode: VisualRenderMode;
  /** The main pet glyph/emoji to render (used when visualMode === "glyph"). */
  glyph: string;
  /** Static transparent image asset URL (used when visualMode === "image"). */
  imageSrc?: string;
  /** Stable asset identifier for tests/diagnostics; not user-visible. */
  imageAssetId?: string;
  /** Accessible image label when visualMode === "image". */
  imageAlt?: string;
  /** When true, the image asset is a dedicated state image (not an idle fallback).
   *  Gugu PNG skin uses this to hide the lower-right badge for states that
   *  have their own PNG. */
  imageIsDedicated?: boolean;
  /** Small accent icon shown near the pet body (e.g. book, sparkle). */
  fallbackBadge: FallbackBadge;
  /** CSS effect class to apply (e.g. pulse, float, glow). */
  fallbackEffect: FallbackEffect;
  /** For future multi-state ordering; currently always 0. */
  priority: number;
  /** Whether this visual state is persistent or transient. */
  durationPolicy: DurationPolicy;
  /** Accessible label for screen readers. */
  ariaLabel: string;
  /** Stable test identifier. */
  testId?: string;
}

// ── Phase 5-B1: Updated PetSkin ───────────────────────────────────────

export interface PetSkin {
  id: string;
  displayName: string;
  assetStyle: "emoji" | "png" | "css_placeholder";
  /** Per-state glyph mapping using PetTaskState keys.
   *  Skins may omit states; the resolver falls back to idle glyph then hardcoded default.
   *  Old PetMood keys ("idle", "loading", "error") are coincidentally valid PetTaskState values,
   *  but "happy" is not — skins should map "done" directly instead. */
  stateAssetMap?: Partial<Record<PetTaskState, string>>;
  /** Controls how fallback accents are composed when stateAssetMap lacks a state entry.
   *  - "badge-overlay": show badge + effect (default for gugu)
   *  - "effect-only": show effect only, no badge (restrained, for professional/minimal)
   *  - "base-only": glyph only, no badge or effect */
  fallbackMode: "badge-overlay" | "effect-only" | "base-only";
}
