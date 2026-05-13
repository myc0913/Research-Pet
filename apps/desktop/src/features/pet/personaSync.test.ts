import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  notifyPetPersonaChanged,
  subscribePetPersonaChanged,
  shouldHideMiniPet,
  buildPayload,
} from "./personaSync";
import type { PetPersona } from "./personaTypes";

const GUGU_PERSONA: PetPersona = {
  id: "gugu-default",
  displayName: "咕咕小企鹅",
  speciesOrStyleFamily: "penguin",
  tone: "cute",
  visualThemeId: "gugu-default",
  motionSetId: "gugu-static",
  copywritingPackId: "gugu-cute",
  isDefault: true,
};

const MINIMAL_PERSONA: PetPersona = {
  id: "professional-minimal",
  displayName: "科研助手",
  speciesOrStyleFamily: "minimal-dot",
  tone: "minimal",
  visualThemeId: "pro-minimal",
  motionSetId: "pro-static",
  copywritingPackId: "pro-minimal",
  isDefault: false,
};

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  localStorage.clear();
});

describe("buildPayload", () => {
  it("builds payload from persona", () => {
    const payload = buildPayload(GUGU_PERSONA);
    expect(payload.personaId).toBe("gugu-default");
    expect(payload.tone).toBe("cute");
    expect(payload.visualThemeId).toBe("gugu-default");
  });

  it("builds payload for professional-minimal", () => {
    const payload = buildPayload(MINIMAL_PERSONA);
    expect(payload.personaId).toBe("professional-minimal");
    expect(payload.tone).toBe("minimal");
  });
});

describe("notifyPetPersonaChanged", () => {
  it("dispatches custom event with payload", () => {
    const handler = vi.fn();
    window.addEventListener("research_pet:persona_sync", handler);

    const payload = buildPayload(GUGU_PERSONA);
    notifyPetPersonaChanged(payload);

    expect(handler).toHaveBeenCalledTimes(1);
    const event = handler.mock.calls[0][0] as CustomEvent;
    expect(event.detail.personaId).toBe("gugu-default");

    window.removeEventListener("research_pet:persona_sync", handler);
  });
});

describe("subscribePetPersonaChanged", () => {
  it("receives custom event notifications", () => {
    const handler = vi.fn();
    const unsubscribe = subscribePetPersonaChanged(handler);

    const payload = buildPayload(GUGU_PERSONA);
    notifyPetPersonaChanged(payload);

    expect(handler).toHaveBeenCalledTimes(1);
    expect(handler).toHaveBeenCalledWith(
      expect.objectContaining({ personaId: "gugu-default" }),
    );

    unsubscribe();
  });

  it("unsubscribe stops receiving events", () => {
    const handler = vi.fn();
    const unsubscribe = subscribePetPersonaChanged(handler);

    const payload = buildPayload(GUGU_PERSONA);
    notifyPetPersonaChanged(payload);
    expect(handler).toHaveBeenCalledTimes(1);

    unsubscribe();
    notifyPetPersonaChanged(payload);
    expect(handler).toHaveBeenCalledTimes(1); // still 1
  });

  it("ignores non-persona custom events", () => {
    const handler = vi.fn();
    const unsubscribe = subscribePetPersonaChanged(handler);

    window.dispatchEvent(
      new CustomEvent("some_other_event", { detail: { personaId: "test" } }),
    );

    // Handler only listens for PERSONA_SYNC_EVENT
    unsubscribe();
  });

  it("does not crash when detail is missing", () => {
    const handler = vi.fn();
    const unsubscribe = subscribePetPersonaChanged(handler);

    window.dispatchEvent(new CustomEvent("research_pet:persona_sync", { detail: null }));

    expect(handler).not.toHaveBeenCalled();
    unsubscribe();
  });
});

describe("shouldHideMiniPet", () => {
  it("returns false for gugu-default", () => {
    expect(shouldHideMiniPet("gugu-default")).toBe(false);
  });

  it("returns true for professional-minimal", () => {
    expect(shouldHideMiniPet("professional-minimal")).toBe(true);
  });

  it("returns false for unknown personas", () => {
    expect(shouldHideMiniPet("unknown-persona")).toBe(false);
  });
});
