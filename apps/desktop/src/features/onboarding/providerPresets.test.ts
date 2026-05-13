import { describe, it, expect } from "vitest";
import { listProviderPresets, getProviderPreset } from "./providerPresets";

describe("providerPresets", () => {
  it("lists all 4 presets", () => {
    const presets = listProviderPresets();
    expect(presets).toHaveLength(4);
  });

  it("includes LongCat, DeepSeek, OpenAI, Custom by id", () => {
    const presets = listProviderPresets();
    const ids = presets.map((p) => p.id);
    expect(ids).toContain("longcat");
    expect(ids).toContain("deepseek");
    expect(ids).toContain("openai");
    expect(ids).toContain("custom");
  });

  it("LongCat has correct defaults", () => {
    const p = getProviderPreset("longcat")!;
    expect(p.displayName).toBe("LongCat");
    expect(p.defaultBaseUrl).toBe("https://api.longcat.chat/openai");
    expect(p.defaultModel).toBe("LongCat-Flash-Lite");
    expect(p.apiKeyHelpUrl).toBe("https://longcat.chat/platform/api_keys");
    expect(p.recommendedModels).toContain("LongCat-Flash-Lite");
    expect(p.isCustom).toBe(false);
  });

  it("DeepSeek has correct defaults", () => {
    const p = getProviderPreset("deepseek")!;
    expect(p.displayName).toBe("DeepSeek");
    expect(p.defaultBaseUrl).toBe("https://api.deepseek.com");
    expect(p.defaultModel).toBe("deepseek-chat");
    expect(p.apiKeyHelpUrl).toBe("https://platform.deepseek.com/api_keys");
    expect(p.isCustom).toBe(false);
  });

  it("OpenAI has correct defaults", () => {
    const p = getProviderPreset("openai")!;
    expect(p.displayName).toBe("OpenAI");
    expect(p.defaultBaseUrl).toBe("https://api.openai.com/v1");
    expect(p.defaultModel).toBe("gpt-4.1-mini");
    expect(p.apiKeyHelpUrl).toBe("https://platform.openai.com/api-keys");
    expect(p.isCustom).toBe(false);
  });

  it("Custom has empty defaults", () => {
    const p = getProviderPreset("custom")!;
    expect(p.displayName).toBe("自定义");
    expect(p.defaultBaseUrl).toBe("");
    expect(p.defaultModel).toBe("");
    expect(p.recommendedModels).toEqual([]);
    expect(p.isCustom).toBe(true);
  });

  it("returns undefined for unknown preset", () => {
    expect(getProviderPreset("nonexistent")).toBeUndefined();
  });

  it("all non-custom presets have all required fields filled", () => {
    const presets = listProviderPresets().filter((p) => !p.isCustom);
    for (const p of presets) {
      expect(p.displayName).toBeTruthy();
      expect(p.description).toBeTruthy();
      expect(p.defaultBaseUrl).toBeTruthy();
      expect(p.defaultModel).toBeTruthy();
      expect(p.recommendedModels.length).toBeGreaterThan(0);
      expect(p.apiKeyHelpUrl).toBeTruthy();
    }
  });
});
