import { describe, it, expect } from "vitest";
import { getBackendStatusMood } from "./PetState";

describe("getBackendStatusMood", () => {
  it("returns error when backend is not live", () => {
    const result = getBackendStatusMood(false, false);
    expect(result.mood).toBe("error");
    expect(result.message).toContain("无法连接");
  });

  it("returns error when live but not ready", () => {
    const result = getBackendStatusMood(true, false);
    expect(result.mood).toBe("error");
    expect(result.message).toContain("数据目录");
  });

  it("returns happy when both live and ready", () => {
    const result = getBackendStatusMood(true, true);
    expect(result.mood).toBe("happy");
    expect(result.message).toContain("已就绪");
  });
});
