import { describe, it, expect } from "vitest";
import { apiClient } from "./client";
import { apiUrl, getApiBaseUrl } from "../config/api";

describe("ApiClient", () => {
  it("should be instantiated", () => {
    expect(apiClient).toBeDefined();
  });

  it("should have expected methods", () => {
    expect(typeof apiClient.getHealthLive).toBe("function");
    expect(typeof apiClient.getHealthReady).toBe("function");
    expect(typeof apiClient.getConfigStatus).toBe("function");
  });

  it("uses the Vite proxy in dev mode", () => {
    expect(getApiBaseUrl(undefined, true)).toBe("/api");
  });

  it("uses the sidecar backend origin outside dev mode", () => {
    expect(getApiBaseUrl(undefined, false)).toBe("http://127.0.0.1:18080/api");
  });

  it("builds API URLs through the centralized helper", () => {
    expect(apiUrl("/health/live")).toBe("/api/health/live");
  });
});
