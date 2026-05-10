import { describe, it, expect } from "vitest";
import { apiClient } from "./client";

describe("ApiClient", () => {
  it("should be instantiated", () => {
    expect(apiClient).toBeDefined();
  });

  it("should have expected methods", () => {
    expect(typeof apiClient.getHealthLive).toBe("function");
    expect(typeof apiClient.getHealthReady).toBe("function");
    expect(typeof apiClient.getConfigStatus).toBe("function");
  });
});
