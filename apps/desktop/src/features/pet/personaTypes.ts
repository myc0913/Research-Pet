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

export interface PetSkin {
  id: string;
  displayName: string;
  assetStyle: "emoji" | "svg_placeholder" | "css_placeholder";
  /** Per-state emoji or placeholder label.
   *  Keys: idle, loading, happy, error (matching existing PetMood). */
  stateAssetMap: Record<string, string>;
}
