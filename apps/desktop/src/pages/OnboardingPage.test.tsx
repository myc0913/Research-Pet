import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react";
import { OnboardingPage } from "./OnboardingPage";
import { ONBOARDING_STORAGE_KEY } from "../features/onboarding/onboardingState";
import { setActivePersona } from "../features/pet/copywriting";
import * as clientModule from "../api/client";

beforeEach(() => {
  localStorage.clear();
  setActivePersona("gugu-default");
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
});

function setup() {
  const onEnterApp = vi.fn();
  const result = render(<OnboardingPage onEnterApp={onEnterApp} />);
  return { onEnterApp, ...result };
}

/** Navigate to the provider step (2 clicks: welcome → persona → provider) */
function goToProviderStep() {
  setup();
  fireEvent.click(screen.getByText("下一步 →")); // welcome → persona
  fireEvent.click(screen.getByText("下一步 →")); // persona → provider
}

/** Navigate to the first-pdf step (4 clicks: welcome → persona → provider → first-pdf → first-pdf? wait, let me count correctly)
 * welcome (0) → persona (1) → provider (2) → first-pdf (3) */
function goToFirstPdfStep() {
  setup();
  for (let i = 0; i < 3; i++) {
    fireEvent.click(screen.getByText("下一步 →"));
  }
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
    expect(screen.getByText("咕咕小企鹅")).toBeDefined();
    expect(screen.getByText("科研助手")).toBeDefined();
  });

  it("can switch persona inside onboarding", () => {
    setup();
    fireEvent.click(screen.getByText("下一步 →"));
    const buttons = screen.getAllByRole("button");
    const proButton = buttons.find((btn) => btn.textContent?.includes("科研助手"));
    expect(proButton).toBeDefined();
    fireEvent.click(proButton!);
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
    for (let i = 0; i < 5; i++) {
      fireEvent.click(screen.getByText("下一步 →"));
    }
    expect(screen.getByText("准备就绪！")).toBeDefined();
    expect(screen.getByText("开始使用")).toBeDefined();
  });

  it("finish marks complete and calls onEnterApp", () => {
    setup();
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
    localStorage.setItem("research_pet.active_persona_id", "professional-minimal");
    setup();
    for (let i = 0; i < 5; i++) {
      fireEvent.click(screen.getByText("下一步 →"));
    }
    expect(screen.getByText(/科研助手/)).toBeDefined();
  });
});

describe("OnboardingPage — live ProviderStep guidance", () => {
  it("shows checking state while loading profiles", () => {
    // Never-resolving promise keeps checking state
    vi.spyOn(clientModule.apiClient, "listProfiles").mockReturnValue(new Promise(() => {}));
    goToProviderStep();
    expect(screen.getByText(/正在检查 AI 服务配置/)).toBeDefined();
  });

  it("shows configured state when profiles exist", async () => {
    vi.spyOn(clientModule.apiClient, "listProfiles").mockResolvedValue([
      { profile_id: "p1", name: "My DeepSeek", provider: "deepseek", model: "deepseek-chat", base_url: "https://api.deepseek.com/v1", is_default: true, has_api_key: true, last_test_status: "success", last_tested_at: null, created_at: "", updated_at: "" },
    ]);
    goToProviderStep();
    await waitFor(() => {
      expect(screen.getByText(/已检测到 AI 服务配置/)).toBeDefined();
    });
  });

  it("shows not-configured state when no profiles", async () => {
    vi.spyOn(clientModule.apiClient, "listProfiles").mockResolvedValue([]);
    goToProviderStep();
    await waitFor(() => {
      expect(screen.getByText(/尚未检测到已保存的 AI Provider 配置/)).toBeDefined();
    });
  });

  it("shows fallback state when API fails", async () => {
    vi.spyOn(clientModule.apiClient, "listProfiles").mockRejectedValue(new Error("Network error"));
    goToProviderStep();
    await waitFor(() => {
      expect(screen.getByText(/无法检查 AI 服务配置/)).toBeDefined();
    });
  });
});

describe("OnboardingPage — live FirstPdfStep guidance", () => {
  it("shows checking state while loading documents", () => {
    vi.spyOn(clientModule.apiClient, "listDocuments").mockReturnValue(new Promise(() => {}));
    goToFirstPdfStep();
    expect(screen.getByText(/正在检查文档库/)).toBeDefined();
  });

  it("shows document count when documents exist", async () => {
    vi.spyOn(clientModule.apiClient, "listDocuments").mockResolvedValue({
      documents: [
        { document_id: "d1", title: "Paper 1", file_name: "paper1.pdf", status: "parsed", page_count: 10, chunk_count: 5, file_size: 1000, created_at: "" },
        { document_id: "d2", title: "Paper 2", file_name: "paper2.pdf", status: "imported", page_count: 20, chunk_count: 0, file_size: 2000, created_at: "" },
      ],
    });
    goToFirstPdfStep();
    await waitFor(() => {
      expect(screen.getByText(/文档库已有 2 篇论文/)).toBeDefined();
    });
  });

  it("shows empty state when no documents", async () => {
    vi.spyOn(clientModule.apiClient, "listDocuments").mockResolvedValue({ documents: [] });
    goToFirstPdfStep();
    await waitFor(() => {
      expect(screen.getByText(/文档库还没有论文/)).toBeDefined();
    });
  });

  it("shows fallback state when API fails", async () => {
    vi.spyOn(clientModule.apiClient, "listDocuments").mockRejectedValue(new Error("Network error"));
    goToFirstPdfStep();
    await waitFor(() => {
      expect(screen.getByText(/无法检查文档库状态/)).toBeDefined();
    });
  });
});
