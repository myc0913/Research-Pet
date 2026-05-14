import { describe, it, expect } from "vitest";
import { getBackendStatusMood } from "./PetState";
import { getPersonaCopywritingPack } from "./copywriting";

describe("getBackendStatusMood", () => {
  const cuteCopy = getPersonaCopywritingPack("gugu-default");
  const proCopy = getPersonaCopywritingPack("professional-minimal");

  it("returns error when backend is not live (default copy)", () => {
    const result = getBackendStatusMood(false, false);
    expect(result.mood).toBe("error");
    expect(result.message).toBe(cuteCopy.errorMessage);
  });

  it("returns warning when live but not ready (default copy)", () => {
    const result = getBackendStatusMood(true, false);
    expect(result.mood).toBe("warning");
    expect(result.message).toBe(cuteCopy.warningMessage);
  });

  it("returns idle when both live and ready (default copy)", () => {
    const result = getBackendStatusMood(true, true);
    expect(result.mood).toBe("idle");
    expect(result.message).toBe(cuteCopy.idleMessage);
  });

  // ── Persona-driven (explicit copy) ──

  it("uses cute persona messages when cute copy is passed", () => {
    const result = getBackendStatusMood(false, false, cuteCopy);
    expect(result.message).toBe("咕咕遇到问题了...");
  });

  it("uses professional persona messages when pro copy is passed", () => {
    const errorResult = getBackendStatusMood(false, false, proCopy);
    expect(errorResult.message).toBe("出现错误。");

    const warnResult = getBackendStatusMood(true, false, proCopy);
    expect(warnResult.mood).toBe("warning");
    expect(warnResult.message).toBe("注意：检测到异常。");

    const doneResult = getBackendStatusMood(true, true, proCopy);
    expect(doneResult.mood).toBe("idle");
    expect(doneResult.message).toBe("就绪，等待指令。");
  });

  it("both cute and pro personas return non-empty messages for all states", () => {
    const states: [boolean, boolean][] = [[false, false], [true, false], [true, true]];
    for (const [live, ready] of states) {
      const cuteResult = getBackendStatusMood(live, ready, cuteCopy);
      const proResult = getBackendStatusMood(live, ready, proCopy);
      expect(cuteResult.message.length).toBeGreaterThan(0);
      expect(proResult.message.length).toBeGreaterThan(0);
    }
  });

  it("no longer hardcodes 咕咕 when pro persona is used", () => {
    for (const [live, ready] of [[false, false], [true, false], [true, true]] as [boolean, boolean][]) {
      const result = getBackendStatusMood(live, ready, proCopy);
      expect(result.message).not.toContain("咕咕");
    }
  });

  it("contains 咕咕 when using gugu-default copy (idle message)", () => {
    // Default gugu persona messages DO contain 咕咕 — that's expected
    const result = getBackendStatusMood(true, true, cuteCopy);
    expect(result.message).toBe(cuteCopy.idleMessage);
    expect(result.message).toContain("咕咕");
  });
});
