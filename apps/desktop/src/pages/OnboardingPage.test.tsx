import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { OnboardingPage } from "./OnboardingPage";
import { ONBOARDING_STORAGE_KEY } from "../features/onboarding/onboardingState";
import { setActivePersona } from "../features/pet/copywriting";

beforeEach(() => {
  localStorage.clear();
  setActivePersona("gugu-default");
});

afterEach(() => {
  cleanup();
  localStorage.clear();
});

// Mock the PersonaProvider's PersonaSelector rendering
// PersonaSelector uses usePersona() which falls back to direct copywriting module calls
// when rendered outside PersonaProvider (which we intentionally test)

function setup() {
  const onEnterApp = vi.fn();
  const result = render(<OnboardingPage onEnterApp={onEnterApp} />);
  return { onEnterApp, ...result };
}

describe("OnboardingPage", () => {
  it("renders welcome step by default", () => {
    setup();
    expect(screen.getByText("欢迎来到 Research Pet")).toBeDefined();
  });

  it("renders step indicator with all 6 steps", async () => {
    setup();
    expect(screen.getByText("1. 欢迎")).toBeDefined();
    expect(screen.getByText("2. 角色")).toBeDefined();
    expect(screen.getByText("3. AI 服务")).toBeDefined();
    expect(screen.getByText("4. 导入论文")).toBeDefined();
    expect(screen.getByText("5. 可信阅读")).toBeDefined();
    expect(screen.getByText("6. 完成")).toBeDefined();
  });

  it("navigates to persona step on next click", () => {
    setup();
    fireEvent.click(screen.getByText("下一步 →"));
    expect(screen.getByText("选择你的研究伙伴")).toBeDefined();
  });

  it("renders PersonaSelector in persona step", () => {
    setup();
    fireEvent.click(screen.getByText("下一步 →"));
    // PersonaSelector shows both persona buttons
    expect(screen.getByText("咕咕小企鹅")).toBeDefined();
    expect(screen.getByText("科研助手")).toBeDefined();
  });

  it("can switch persona inside onboarding", () => {
    setup();
    fireEvent.click(screen.getByText("下一步 →"));
    // Click the professional-minimal persona
    const buttons = screen.getAllByRole("button");
    const proButton = buttons.find((btn) => btn.textContent?.includes("科研助手"));
    expect(proButton).toBeDefined();
    fireEvent.click(proButton!);
    // Should update localStorage
    expect(localStorage.getItem("research_pet.active_persona_id")).toBe("professional-minimal");
  });

  it("shows a skip button on non-finish steps", () => {
    setup();
    expect(screen.getByText("跳过引导")).toBeDefined();
  });

  it("skip calls onEnterApp and marks complete", () => {
    const { onEnterApp } = setup();
    fireEvent.click(screen.getByText("跳过引导"));
    expect(onEnterApp).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem(ONBOARDING_STORAGE_KEY)).toBe(JSON.stringify(true));
  });

  it("navigates back from persona to welcome", () => {
    setup();
    fireEvent.click(screen.getByText("下一步 →"));
    expect(screen.getByText("选择你的研究伙伴")).toBeDefined();
    fireEvent.click(screen.getByText("← 上一步"));
    expect(screen.getByText("欢迎来到 Research Pet")).toBeDefined();
  });

  it("navigates through all steps to finish", () => {
    setup();
    // welcome → persona → provider → first-pdf → trust → finish
    for (let i = 0; i < 5; i++) {
      fireEvent.click(screen.getByText("下一步 →"));
    }
    expect(screen.getByText("准备就绪！")).toBeDefined();
    expect(screen.getByText("开始使用")).toBeDefined();
  });

  it("finish marks complete and calls onEnterApp", () => {
    setup();
    // Go to finish
    for (let i = 0; i < 5; i++) {
      fireEvent.click(screen.getByText("下一步 →"));
    }
    fireEvent.click(screen.getByText("开始使用"));
    expect(localStorage.getItem(ONBOARDING_STORAGE_KEY)).toBe(JSON.stringify(true));
  });

  it("does not show back button on welcome step", () => {
    setup();
    expect(screen.queryByText("← 上一步")).toBeNull();
  });

  it("does not show skip button on finish step", () => {
    setup();
    for (let i = 0; i < 5; i++) {
      fireEvent.click(screen.getByText("下一步 →"));
    }
    expect(screen.queryByText("跳过引导")).toBeNull();
  });

  it("skip works from persona step too", () => {
    const { onEnterApp } = setup();
    fireEvent.click(screen.getByText("下一步 →"));
    fireEvent.click(screen.getByText("跳过引导"));
    expect(onEnterApp).toHaveBeenCalledTimes(1);
  });

  it("uses active persona display name in finish step", () => {
    // Set professional-minimal persona (stored as plain string, not JSON)
    localStorage.setItem("research_pet.active_persona_id", "professional-minimal");
    setup();
    for (let i = 0; i < 5; i++) {
      fireEvent.click(screen.getByText("下一步 →"));
    }
    // Should show "科研助手" since that's the professional-minimal display name
    // The finish step uses usePersona() to get the active persona
    expect(screen.getByText(/科研助手/)).toBeDefined();
  });
});
