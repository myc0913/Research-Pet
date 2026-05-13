import { describe, expect, it } from "vitest";
import type { PetSkin } from "./personaTypes";
import {
  resolvePetAssetForState,
  hasDedicatedGuguAsset,
  getPetImageCalibration,
  DEFAULT_CALIBRATION,
} from "./petVisualAssets";

const GUGU_PNG_SKIN: PetSkin = {
  id: "gugu-default",
  displayName: "Gugu",
  assetStyle: "png",
  fallbackMode: "badge-overlay",
  stateAssetMap: { idle: "fallback" },
};

const PRO_MINIMAL_SKIN: PetSkin = {
  id: "pro-minimal",
  displayName: "Minimal",
  assetStyle: "css_placeholder",
  fallbackMode: "effect-only",
  stateAssetMap: { idle: "dot" },
};

describe("resolvePetAssetForState", () => {
  it.each([
    ["idle", "gugu_idle.png"],
    ["reading", "gugu_reading.png"],
    ["thinking", "gugu_thinking.png"],
    ["done", "gugu_success.png"],
    ["success", "gugu_success.png"],
    ["warning", "gugu_error.png"],
    ["error", "gugu_error.png"],
  ] as const)("maps %s to %s", (state, assetId) => {
    expect(resolvePetAssetForState(state, GUGU_PNG_SKIN)?.assetId).toBe(assetId);
  });

  it.each([
    "importing",
    "parsing",
    "recommending",
    "archiving",
    "loading",
    "resting",
  ] as const)("falls back %s to idle asset", (state) => {
    expect(resolvePetAssetForState(state, GUGU_PNG_SKIN)?.assetId).toBe(
      "gugu_idle.png",
    );
  });

  it("maps asking to the thinking asset", () => {
    expect(resolvePetAssetForState("asking", GUGU_PNG_SKIN)?.assetId).toBe(
      "gugu_thinking.png",
    );
  });

  it("does not apply gugu PNG assets to professional-minimal", () => {
    expect(resolvePetAssetForState("reading", PRO_MINIMAL_SKIN)).toBeNull();
  });

  it("does not apply gugu PNG assets to an unknown png skin", () => {
    const unknownSkin: PetSkin = {
      id: "unknown-png",
      displayName: "Unknown",
      assetStyle: "png",
      fallbackMode: "badge-overlay",
      stateAssetMap: { idle: "fallback" },
    };

    expect(resolvePetAssetForState("reading", unknownSkin)).toBeNull();
  });

  it("falls back safely when skin is missing", () => {
    expect(resolvePetAssetForState("idle", null)).toBeNull();
    expect(resolvePetAssetForState("idle", undefined)).toBeNull();
  });
});

// ── Dedicated asset detection ─────────────────────────────────────────

describe("hasDedicatedGuguAsset", () => {
  it.each([
    "idle",
    "reading",
    "thinking",
    "asking",
    "done",
    "success",
    "warning",
    "error",
  ] as const)("returns true for %s (has dedicated PNG)", (state) => {
    expect(hasDedicatedGuguAsset(state, GUGU_PNG_SKIN)).toBe(true);
  });

  it.each([
    "loading",
    "importing",
    "parsing",
    "recommending",
    "resting",
    "archiving",
  ] as const)("returns false for %s (idle fallback)", (state) => {
    expect(hasDedicatedGuguAsset(state, GUGU_PNG_SKIN)).toBe(false);
  });

  it("returns false for professional-minimal (non-png skin)", () => {
    expect(hasDedicatedGuguAsset("reading", PRO_MINIMAL_SKIN)).toBe(false);
  });

  it("returns false for null/undefined skin", () => {
    expect(hasDedicatedGuguAsset("idle", null)).toBe(false);
    expect(hasDedicatedGuguAsset("idle", undefined)).toBe(false);
  });
});

// ── Calibration defaults ─────────────────────────────────────────────

describe("getPetImageCalibration", () => {
  it("returns neutral defaults for all states", () => {
    const states = ["idle", "reading", "thinking", "done", "error"] as const;
    for (const s of states) {
      const c = getPetImageCalibration(s);
      expect(c.scale).toBe(DEFAULT_CALIBRATION.scale);
      expect(c.translateY).toBe(DEFAULT_CALIBRATION.translateY);
    }
  });
});
