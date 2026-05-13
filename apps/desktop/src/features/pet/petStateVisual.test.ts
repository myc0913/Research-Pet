import { describe, it, expect } from "vitest";
import type { PetTaskState, PetSkin, MiniPetVisualState } from "./personaTypes";
import {
  resolveMiniPetVisualState,
  getGlyph,
  resolveFallbackBadge,
  resolveFallbackEffect,
  DEFAULT_STATE_VISUALS,
  FALLBACK_GLYPH,
} from "./petStateVisual";

const ALL_STATES: PetTaskState[] = [
  "idle", "loading", "importing", "parsing", "reading",
  "thinking", "recommending", "done", "warning", "error", "resting",
];

// Skin with all PetTaskState glyphs.
const FULL_SKIN: PetSkin = {
  id: "test-full",
  displayName: "Test Full",
  assetStyle: "emoji",
  fallbackMode: "badge-overlay",
  stateAssetMap: Object.fromEntries(
    ALL_STATES.map((s) => [s, `[${s}]`]),
  ) as Record<PetTaskState, string>,
};

// Skin with only idle (minimal)
const IDLE_ONLY_SKIN: PetSkin = {
  id: "test-idle-only",
  displayName: "Test Idle Only",
  assetStyle: "css_placeholder",
  fallbackMode: "badge-overlay",
  stateAssetMap: { idle: "●" },
};

// Skin with empty stateAssetMap
const EMPTY_SKIN: PetSkin = {
  id: "test-empty",
  displayName: "Test Empty",
  assetStyle: "emoji",
  fallbackMode: "badge-overlay",
  stateAssetMap: undefined,
};

// Skin with effect-only mode (restrained)
const EFFECT_ONLY_SKIN: PetSkin = {
  id: "test-effect-only",
  displayName: "Test Effect Only",
  assetStyle: "css_placeholder",
  fallbackMode: "effect-only",
  stateAssetMap: { idle: "●", error: "✕" },
};

// Skin with base-only mode
const BASE_ONLY_SKIN: PetSkin = {
  id: "test-base-only",
  displayName: "Test Base Only",
  assetStyle: "emoji",
  fallbackMode: "base-only",
  stateAssetMap: { idle: "🐧" },
};

const GUGU_PNG_SKIN: PetSkin = {
  id: "gugu-default",
  displayName: "Gugu PNG",
  assetStyle: "png",
  fallbackMode: "badge-overlay",
  stateAssetMap: { idle: "馃惂" },
};

function assertValidVisualState(vs: MiniPetVisualState, expectedState: PetTaskState) {
  expect(vs.state).toBe(expectedState);
  expect(vs.glyph).toBeTruthy();
  expect(typeof vs.glyph).toBe("string");
  expect(vs.glyph.length).toBeGreaterThan(0);
  expect([
    "none", "file", "search", "book", "question",
    "folder", "sparkle", "warning", "error", "sleep",
  ]).toContain(vs.fallbackBadge);
  expect([
    "none", "pulse", "float", "blink", "shake-soft", "glow", "dim",
  ]).toContain(vs.fallbackEffect);
  expect(vs.ariaLabel).toBeTruthy();
  expect(typeof vs.ariaLabel).toBe("string");
  expect(vs.ariaLabel.length).toBeGreaterThan(0);
  expect(vs.testId).toBe(`mini-pet-state-${expectedState}`);
  expect(vs.priority).toBe(0);
  expect(vs.durationPolicy).toBe("persistent");
}

// ── All states resolve ────────────────────────────────────────────────

describe("resolveMiniPetVisualState all 11 states", () => {
  ALL_STATES.forEach((state) => {
    it(`resolves valid visual state for "${state}"`, () => {
      const vs = resolveMiniPetVisualState(state, FULL_SKIN);
      assertValidVisualState(vs, state);
      // With full skin, glyph should match exact state mapping
      expect(vs.glyph).toBe(`[${state}]`);
    });
  });
});

// ── Fallback when stateAssetMap is sparse or empty ────────────────────

describe("fallback when stateAssetMap is sparse or empty", () => {
  it("uses idle glyph when state not in stateAssetMap", () => {
    const vs = resolveMiniPetVisualState("reading", IDLE_ONLY_SKIN);
    expect(vs.state).toBe("reading");
    expect(vs.glyph).toBe("●"); // falls back to idle
    // Badge should still work because fallbackMode is "badge-overlay"
    expect(vs.fallbackBadge).toBe("book");
  });

  it("uses FALLBACK_GLYPH when stateAssetMap is undefined", () => {
    const vs = resolveMiniPetVisualState("reading", EMPTY_SKIN);
    expect(vs.state).toBe("reading");
    expect(vs.glyph).toBe(FALLBACK_GLYPH);
  });

  it("uses FALLBACK_GLYPH when stateAssetMap has no idle", () => {
    const skin: PetSkin = {
      id: "no-idle",
      displayName: "No Idle",
      assetStyle: "emoji",
      fallbackMode: "badge-overlay",
      stateAssetMap: { reading: "📖" },
    };
    const vs = resolveMiniPetVisualState("done", skin);
    // "done" not in map, "idle" not in map → FALLBACK_GLYPH
    expect(vs.glyph).toBe(FALLBACK_GLYPH);
  });

  it("returns safe default with null skin", () => {
    const vs = resolveMiniPetVisualState("idle", null);
    assertValidVisualState(vs, "idle");
    expect(vs.glyph).toBe(FALLBACK_GLYPH);
  });

  it("returns safe default with undefined skin", () => {
    const vs = resolveMiniPetVisualState("idle", undefined);
    assertValidVisualState(vs, "idle");
    expect(vs.glyph).toBe(FALLBACK_GLYPH);
  });
});

// ── Unknown state falls back safely ───────────────────────────────────

describe("unknown state falls back safely", () => {
  it("returns idle visuals for bogus state", () => {
    const vs = resolveMiniPetVisualState("bogus" as PetTaskState, FULL_SKIN);
    expect(vs.state).toBe("idle");
    expect(vs.glyph).toBe("[idle]");
    // idle default: badge="none", effect="none"
    expect(vs.fallbackBadge).toBe("none");
    expect(vs.fallbackEffect).toBe("none");
  });
});

// ── fallbackMode controls badge visibility ────────────────────────────

describe("fallbackMode controls badge visibility", () => {
  it('badge-overlay shows badge for reading state', () => {
    const vs = resolveMiniPetVisualState("reading", FULL_SKIN);
    expect(vs.fallbackBadge).toBe("book");
    expect(vs.fallbackEffect).toBe("float");
  });

  it('badge-overlay shows badge for error state', () => {
    const vs = resolveMiniPetVisualState("error", FULL_SKIN);
    expect(vs.fallbackBadge).toBe("error");
    expect(vs.fallbackEffect).toBe("shake-soft");
  });

  it('effect-only resolves badge to "none" for all non-idle states', () => {
    const vs = resolveMiniPetVisualState("reading", EFFECT_ONLY_SKIN);
    // Effect still present
    expect(vs.fallbackEffect).toBe("float");
    // Badge suppressed
    expect(vs.fallbackBadge).toBe("none");
  });

  it('effect-only resolves badge to "none" for error state', () => {
    const vs = resolveMiniPetVisualState("error", EFFECT_ONLY_SKIN);
    expect(vs.fallbackEffect).toBe("shake-soft");
    expect(vs.fallbackBadge).toBe("none");
    // But error glyph is from skin (exact match exists)
    expect(vs.glyph).toBe("✕");
  });

  it('base-only resolves both badge and effect to "none"', () => {
    const vs = resolveMiniPetVisualState("reading", BASE_ONLY_SKIN);
    expect(vs.fallbackBadge).toBe("none");
    expect(vs.fallbackEffect).toBe("none");
  });
});

// ── Private helpers ───────────────────────────────────────────────────

describe("getGlyph three-tier fallback", () => {
  it("returns exact state match from skin", () => {
    expect(getGlyph("reading", FULL_SKIN)).toBe("[reading]");
  });

  it("falls back to idle when state not in map", () => {
    expect(getGlyph("reading", IDLE_ONLY_SKIN)).toBe("●");
  });

  it("falls back to FALLBACK_GLYPH when no idle in map", () => {
    const skin: PetSkin = {
      id: "partial",
      displayName: "Partial",
      assetStyle: "emoji",
      fallbackMode: "badge-overlay",
      stateAssetMap: { reading: "📖" },
    };
    expect(getGlyph("done", skin)).toBe(FALLBACK_GLYPH);
  });
});

describe("resolveFallbackBadge respects mode", () => {
  it("returns the default badge for badge-overlay mode", () => {
    expect(resolveFallbackBadge("reading", FULL_SKIN)).toBe("book");
    expect(resolveFallbackBadge("error", FULL_SKIN)).toBe("error");
    expect(resolveFallbackBadge("idle", FULL_SKIN)).toBe("none");
  });

  it('returns "none" for effect-only mode', () => {
    expect(resolveFallbackBadge("reading", EFFECT_ONLY_SKIN)).toBe("none");
  });

  it('returns "none" for base-only mode', () => {
    expect(resolveFallbackBadge("reading", BASE_ONLY_SKIN)).toBe("none");
  });
});

describe("resolveFallbackEffect respects mode", () => {
  it("returns the default effect for badge-overlay mode", () => {
    expect(resolveFallbackEffect("reading", FULL_SKIN)).toBe("float");
    expect(resolveFallbackEffect("error", FULL_SKIN)).toBe("shake-soft");
    expect(resolveFallbackEffect("idle", FULL_SKIN)).toBe("none");
  });

  it("returns the default effect for effect-only mode", () => {
    expect(resolveFallbackEffect("reading", EFFECT_ONLY_SKIN)).toBe("float");
  });

  it('returns "none" for base-only mode', () => {
    expect(resolveFallbackEffect("reading", BASE_ONLY_SKIN)).toBe("none");
  });
});

// ── visualMode resolution ─────────────────────────────────────────────

describe("visualMode resolution from skin.assetStyle", () => {
  it('returns "image" when the gugu skin has assetStyle "png"', () => {
    const vs = resolveMiniPetVisualState("idle", GUGU_PNG_SKIN);
    expect(vs.visualMode).toBe("image");
    expect(vs.imageAssetId).toBe("gugu_idle.png");
  });

  it('returns "glyph" when skin has assetStyle "emoji"', () => {
    const vs = resolveMiniPetVisualState("idle", FULL_SKIN);
    expect(vs.visualMode).toBe("glyph");
  });

  it('returns "glyph" when skin has assetStyle "css_placeholder"', () => {
    const vs = resolveMiniPetVisualState("idle", IDLE_ONLY_SKIN);
    expect(vs.visualMode).toBe("glyph");
  });

  it('returns "glyph" for null skin fallback', () => {
    const vs = resolveMiniPetVisualState("idle", null);
    expect(vs.visualMode).toBe("glyph");
    expect(vs.glyph).toBe(FALLBACK_GLYPH);
  });

  it("falls back to glyph for an unknown png skin", () => {
    const unknownPngSkin: PetSkin = {
      id: "unknown-png",
      displayName: "Unknown PNG",
      assetStyle: "png",
      fallbackMode: "badge-overlay",
      stateAssetMap: { idle: "fallback" },
    };
    const vs = resolveMiniPetVisualState("reading", unknownPngSkin);
    expect(vs.visualMode).toBe("glyph");
    expect(vs.imageSrc).toBeUndefined();
    expect(vs.glyph).toBe("fallback");
  });
});

describe("gugu PNG asset mapping through visual state", () => {
  it.each([
    ["reading", "gugu_reading.png", "book", "float", true],
    ["thinking", "gugu_thinking.png", "sparkle", "blink", true],
    ["done", "gugu_success.png", "none", "glow", true],
    ["warning", "gugu_error.png", "warning", "shake-soft", true],
    ["error", "gugu_error.png", "error", "shake-soft", true],
  ] as const)(
    "maps %s to %s while preserving fallback protocol",
    (state, assetId, badge, effect, dedicated) => {
      const vs = resolveMiniPetVisualState(state, GUGU_PNG_SKIN);
      expect(vs.visualMode).toBe("image");
      expect(vs.imageAssetId).toBe(assetId);
      expect(vs.fallbackBadge).toBe(badge);
      expect(vs.fallbackEffect).toBe(effect);
      expect(vs.imageIsDedicated).toBe(dedicated);
    },
  );

  it.each([
    ["importing", "file", "pulse", false],
    ["parsing", "folder", "pulse", false],
    ["recommending", "sparkle", "glow", false],
  ] as const)("uses idle PNG plus fallback accent for %s", (state, badge, effect, dedicated) => {
    const vs = resolveMiniPetVisualState(state, GUGU_PNG_SKIN);
    expect(vs.visualMode).toBe("image");
    expect(vs.imageAssetId).toBe("gugu_idle.png");
    expect(vs.fallbackBadge).toBe(badge);
    expect(vs.fallbackEffect).toBe(effect);
    expect(vs.imageIsDedicated).toBe(dedicated);
  });

  it("idle state has dedicated image and no badge", () => {
    const vs = resolveMiniPetVisualState("idle", GUGU_PNG_SKIN);
    expect(vs.visualMode).toBe("image");
    expect(vs.imageAssetId).toBe("gugu_idle.png");
    expect(vs.imageIsDedicated).toBe(true);
    expect(vs.fallbackBadge).toBe("none");
  });
});

// ── All default state visuals are complete ────────────────────────────

describe("DEFAULT_STATE_VISUALS completeness", () => {
  it("has entries for all 11 PetTaskState values", () => {
    ALL_STATES.forEach((state) => {
      expect(DEFAULT_STATE_VISUALS[state]).toBeDefined();
      expect(DEFAULT_STATE_VISUALS[state].badge).toBeDefined();
      expect(DEFAULT_STATE_VISUALS[state].effect).toBeDefined();
    });
  });
});
