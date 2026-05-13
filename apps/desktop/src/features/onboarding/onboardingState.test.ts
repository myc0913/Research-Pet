import { describe, it, expect, beforeEach, afterEach } from "vitest";
import {
  isOnboardingCompleted,
  markOnboardingComplete,
  resetOnboarding,
  resetOnboardingForTesting,
  ONBOARDING_STORAGE_KEY,
} from "./onboardingState";

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  localStorage.clear();
});

describe("onboardingState", () => {
  describe("isOnboardingCompleted", () => {
    it("returns false when no value stored", () => {
      expect(isOnboardingCompleted()).toBe(false);
    });

    it("returns true when stored as true", () => {
      localStorage.setItem(ONBOARDING_STORAGE_KEY, JSON.stringify(true));
      expect(isOnboardingCompleted()).toBe(true);
    });

    it("returns false for corrupt JSON", () => {
      localStorage.setItem(ONBOARDING_STORAGE_KEY, "not-json");
      expect(isOnboardingCompleted()).toBe(false);
    });

    it("returns false for non-boolean stored value", () => {
      localStorage.setItem(ONBOARDING_STORAGE_KEY, JSON.stringify("yes"));
      expect(isOnboardingCompleted()).toBe(false);
    });

    it("returns false for stored false", () => {
      localStorage.setItem(ONBOARDING_STORAGE_KEY, JSON.stringify(false));
      expect(isOnboardingCompleted()).toBe(false);
    });

    it("returns false for empty object", () => {
      localStorage.setItem(ONBOARDING_STORAGE_KEY, JSON.stringify({}));
      expect(isOnboardingCompleted()).toBe(false);
    });
  });

  describe("markOnboardingComplete", () => {
    it("sets localStorage to true", () => {
      markOnboardingComplete();
      const raw = localStorage.getItem(ONBOARDING_STORAGE_KEY);
      expect(JSON.parse(raw!)).toBe(true);
    });

    it("makes isOnboardingCompleted return true", () => {
      expect(isOnboardingCompleted()).toBe(false);
      markOnboardingComplete();
      expect(isOnboardingCompleted()).toBe(true);
    });
  });

  describe("resetOnboarding", () => {
    it("removes the key from localStorage", () => {
      markOnboardingComplete();
      resetOnboarding();
      expect(localStorage.getItem(ONBOARDING_STORAGE_KEY)).toBeNull();
    });

    it("makes isOnboardingCompleted return false", () => {
      markOnboardingComplete();
      resetOnboarding();
      expect(isOnboardingCompleted()).toBe(false);
    });

    it("is safe when no key exists", () => {
      expect(() => resetOnboarding()).not.toThrow();
    });

    it("does not clear other localStorage keys", () => {
      localStorage.setItem("research_pet.active_persona_id", "gugu-default");
      localStorage.setItem("research_pet.other_key", "test-value");
      markOnboardingComplete();
      resetOnboarding();
      expect(localStorage.getItem(ONBOARDING_STORAGE_KEY)).toBeNull();
      expect(localStorage.getItem("research_pet.active_persona_id")).toBe("gugu-default");
      expect(localStorage.getItem("research_pet.other_key")).toBe("test-value");
    });
  });

  describe("resetOnboardingForTesting", () => {
    it("removes the key from localStorage", () => {
      markOnboardingComplete();
      resetOnboardingForTesting();
      expect(localStorage.getItem(ONBOARDING_STORAGE_KEY)).toBeNull();
    });

    it("is safe when no key exists", () => {
      expect(() => resetOnboardingForTesting()).not.toThrow();
    });
  });

  describe("persistence across simulated restart", () => {
    it("survives localStorage clear/rewrite cycle", () => {
      markOnboardingComplete();
      // Simulate restart: re-read from same localStorage
      expect(isOnboardingCompleted()).toBe(true);
    });
  });
});
