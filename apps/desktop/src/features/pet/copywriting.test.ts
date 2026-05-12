import { describe, it, expect } from "vitest";
import {
  getActivePersona,
  setActivePersona,
  getPersonaCopywritingPack,
  getPersonaSkin,
  resolvePetCopy,
  listPersonas,
} from "./copywriting";
import type { CopyKey } from "./copywriting";

describe("getActivePersona", () => {
  it("returns the default gugu persona by default", () => {
    // Reset to default before test
    setActivePersona("gugu-default");
    const persona = getActivePersona();
    expect(persona.id).toBe("gugu-default");
    expect(persona.displayName).toBe("咕咕小企鹅");
    expect(persona.tone).toBe("cute");
    expect(persona.isDefault).toBe(true);
  });

  it("falls back to default when unknown persona id is set", () => {
    setActivePersona("nonexistent-persona");
    const persona = getActivePersona();
    // setActivePersona ignores unknown ids, so active stays at last known
    // getActivePersona returns default if activePersonaId is not in registry
    expect(persona.id).toBe("gugu-default");
    expect(persona.isDefault).toBe(true);
  });
});

describe("setActivePersona", () => {
  it("switches to professional/minimal persona", () => {
    setActivePersona("professional-minimal");
    const persona = getActivePersona();
    expect(persona.id).toBe("professional-minimal");
    expect(persona.displayName).toBe("科研助手");
    expect(persona.tone).toBe("minimal");
    expect(persona.isDefault).toBe(false);
  });

  it("ignores unknown persona ids", () => {
    setActivePersona("gugu-default");
    setActivePersona("nonexistent");
    const persona = getActivePersona();
    expect(persona.id).toBe("gugu-default");
  });
});

describe("getPersonaCopywritingPack", () => {
  it("returns cute gugu copy for default persona", () => {
    setActivePersona("gugu-default");
    const pack = getPersonaCopywritingPack();
    expect(pack.id).toBe("gugu-cute");
    expect(pack.assistantName).toBe("咕咕");
    // tone lives on PetPersona, not PetCopywritingPack
    expect(pack.quickReadActionName).toBe("让咕咕快速读一下");
    expect(pack.deepReadActionName).toBe("让咕咕深度阅读");
    expect(pack.askPaperActionName).toBe("问问咕咕这篇论文");
    expect(pack.archiveSuggestionActionName).toBe("咕咕建议归档");
  });

  it("returns professional/minimal copy when switched", () => {
    setActivePersona("professional-minimal");
    const pack = getPersonaCopywritingPack();
    expect(pack.id).toBe("pro-minimal");
    expect(pack.assistantName).toBe("科研助手");
    expect(pack.quickReadActionName).toBe("快速阅读");
    expect(pack.deepReadActionName).toBe("深度阅读");
    expect(pack.askPaperActionName).toBe("询问本文");
    expect(pack.archiveSuggestionActionName).toBe("归档建议");
  });

  it("falls back to gugu-cute for unknown persona id", () => {
    const pack = getPersonaCopywritingPack("nonexistent");
    expect(pack.id).toBe("gugu-cute");
    expect(pack.assistantName).toBe("咕咕");
  });

  it("returns all required task state messages for default persona", () => {
    setActivePersona("gugu-default");
    const pack = getPersonaCopywritingPack();
    expect(pack.idleMessage).toBeTruthy();
    expect(pack.loadingMessage).toBeTruthy();
    expect(pack.importingMessage).toBeTruthy();
    expect(pack.parsingMessage).toBeTruthy();
    expect(pack.readingMessage).toBeTruthy();
    expect(pack.thinkingMessage).toBeTruthy();
    expect(pack.recommendingMessage).toBeTruthy();
    expect(pack.doneMessage).toBeTruthy();
    expect(pack.warningMessage).toBeTruthy();
    expect(pack.errorMessage).toBeTruthy();
    expect(pack.restingMessage).toBeTruthy();
  });

  it("returns all required task state messages for professional persona", () => {
    setActivePersona("professional-minimal");
    const pack = getPersonaCopywritingPack();
    expect(pack.idleMessage).toBeTruthy();
    expect(pack.loadingMessage).toBeTruthy();
    expect(pack.importingMessage).toBeTruthy();
    expect(pack.parsingMessage).toBeTruthy();
    expect(pack.readingMessage).toBeTruthy();
    expect(pack.thinkingMessage).toBeTruthy();
    expect(pack.recommendingMessage).toBeTruthy();
    expect(pack.doneMessage).toBeTruthy();
    expect(pack.warningMessage).toBeTruthy();
    expect(pack.errorMessage).toBeTruthy();
    expect(pack.restingMessage).toBeTruthy();
  });
});

describe("resolvePetCopy", () => {
  it("resolves a specific key for default persona", () => {
    setActivePersona("gugu-default");
    const msg = resolvePetCopy("gugu-default", "readingMessage");
    expect(msg).toBe("咕咕正在阅读中，请稍候...");
  });

  it("resolves a specific key for professional persona", () => {
    const msg = resolvePetCopy("professional-minimal", "readingMessage");
    expect(msg).toBe("阅读中，请稍候...");
  });

  it("returns different labels for different personas for the same key", () => {
    const cuteLabel = resolvePetCopy("gugu-default", "quickReadActionName");
    const proLabel = resolvePetCopy("professional-minimal", "quickReadActionName");
    expect(cuteLabel).not.toBe(proLabel);
    expect(cuteLabel).toBe("让咕咕快速读一下");
    expect(proLabel).toBe("快速阅读");
  });

  it("falls back to gugu-cute copy for unknown persona", () => {
    const msg = resolvePetCopy("unknown-id", "doneMessage");
    expect(msg).toBe("咕咕准备好了！");
  });
});

describe("getPersonaSkin", () => {
  it("returns emoji skin for default persona", () => {
    setActivePersona("gugu-default");
    const skin = getPersonaSkin();
    expect(skin.id).toBe("gugu-emoji");
    expect(skin.assetStyle).toBe("emoji");
    expect(skin.stateAssetMap.idle).toBe("🐧");
  });

  it("returns css placeholder skin for professional persona", () => {
    setActivePersona("professional-minimal");
    const skin = getPersonaSkin();
    expect(skin.id).toBe("pro-minimal");
    expect(skin.assetStyle).toBe("css_placeholder");
  });

  it("falls back to emoji skin for unknown persona", () => {
    const skin = getPersonaSkin("nonexistent");
    expect(skin.id).toBe("gugu-emoji");
  });
});

describe("listPersonas", () => {
  it("returns both built-in personas", () => {
    const all = listPersonas();
    expect(all.length).toBe(2);
    const ids = all.map((p) => p.id);
    expect(ids).toContain("gugu-default");
    expect(ids).toContain("professional-minimal");
  });

  it("both personas have all required fields", () => {
    const all = listPersonas();
    for (const p of all) {
      expect(p.id).toBeTruthy();
      expect(p.displayName).toBeTruthy();
      expect(p.speciesOrStyleFamily).toBeTruthy();
      expect(p.tone).toBeTruthy();
      expect(p.visualThemeId).toBeTruthy();
      expect(p.motionSetId).toBeTruthy();
      expect(p.copywritingPackId).toBeTruthy();
      expect(typeof p.isDefault).toBe("boolean");
    }
  });
});

describe("persona boundary: presentation only, never research", () => {
  const relevantCopyKeys: CopyKey[] = [
    "assistantName",
    "tagline",
    "quickReadActionName",
    "deepReadActionName",
    "askPaperActionName",
    "archiveSuggestionActionName",
    "idleMessage",
    "loadingMessage",
    "importingMessage",
    "parsingMessage",
    "readingMessage",
    "thinkingMessage",
    "recommendingMessage",
    "doneMessage",
    "warningMessage",
    "errorMessage",
    "restingMessage",
  ];

  it("switching persona changes labels/messages but not copy key set", () => {
    // Both personas must have the same set of copy keys
    const cutePack = getPersonaCopywritingPack("gugu-default");
    const proPack = getPersonaCopywritingPack("professional-minimal");

    for (const key of relevantCopyKeys) {
      expect(cutePack[key]).toBeTruthy();
      expect(proPack[key]).toBeTruthy();
    }
  });

  it("action identity keys differ between personas (proving persona switching affects labels)", () => {
    const cutePack = getPersonaCopywritingPack("gugu-default");
    const proPack = getPersonaCopywritingPack("professional-minimal");

    // At least one label should differ between personas
    const differences = relevantCopyKeys.filter(
      (key) => cutePack[key] !== proPack[key]
    );
    expect(differences.length).toBeGreaterThan(0);

    // The key names themselves are the same contract (same CopyKey set)
    // Persona switching changes values, not which keys exist
  });
});
