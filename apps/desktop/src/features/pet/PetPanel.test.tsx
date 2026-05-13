import { describe, it, expect, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { PersonaProvider } from "./PersonaContext";
import { PetPanel } from "./PetPanel";
import { setActivePersona } from "./copywriting";
import type { TaskState } from "./PetStateDisplay";

afterEach(() => {
  cleanup();
  localStorage.clear();
  setActivePersona("gugu-default");
});

function renderPanel(state: TaskState, compact?: boolean, title?: string, children?: React.ReactNode) {
  return render(
    <PersonaProvider>
      <PetPanel state={state} compact={compact} title={title}>
        {children}
      </PetPanel>
    </PersonaProvider>,
  );
}

describe("PetPanel", () => {
  it("renders default gugu persona display name in full mode", () => {
    renderPanel("idle");
    expect(screen.getByText("咕咕小企鹅")).toBeDefined();
  });

  it("renders professional persona display name in full mode", () => {
    setActivePersona("professional-minimal");
    renderPanel("idle");
    expect(screen.getByText("科研助手")).toBeDefined();
  });

  it("renders tagline in full mode", () => {
    renderPanel("idle");
    expect(screen.getByText("你的科研小伙伴")).toBeDefined();
  });

  it("renders professional tagline in full mode", () => {
    setActivePersona("professional-minimal");
    renderPanel("idle");
    expect(screen.getByText("专注论文阅读")).toBeDefined();
  });

  it("renders custom title override", () => {
    renderPanel("idle", false, "自定义标题");
    expect(screen.getByText("自定义标题")).toBeDefined();
  });

  it("does NOT render display name or tagline in compact mode", () => {
    renderPanel("idle", true);
    expect(screen.queryByText("咕咕小企鹅")).toBeNull();
    expect(screen.queryByText("你的科研小伙伴")).toBeNull();
  });

  it("renders state message in compact mode", () => {
    renderPanel("idle", true);
    expect(screen.getByText("咕咕在等你...")).toBeDefined();
  });

  it("renders children when provided", () => {
    renderPanel("done", false, undefined, <button>测试按钮</button>);
    expect(screen.getByText("测试按钮")).toBeDefined();
  });

  it("renders all 11 task states without crashing", () => {
    const allStates: TaskState[] = [
      "idle", "loading", "importing", "parsing", "reading",
      "thinking", "recommending", "done", "warning", "error", "resting",
    ];
    for (const state of allStates) {
      const { unmount } = render(
        <PersonaProvider>
          <PetPanel state={state} />
        </PersonaProvider>,
      );
      expect(document.body.textContent!.length).toBeGreaterThan(0);
      unmount();
    }
  });

  it("renders all 11 task states in compact mode without crashing", () => {
    const allStates: TaskState[] = [
      "idle", "loading", "importing", "parsing", "reading",
      "thinking", "recommending", "done", "warning", "error", "resting",
    ];
    for (const state of allStates) {
      const { unmount } = render(
        <PersonaProvider>
          <PetPanel state={state} compact />
        </PersonaProvider>,
      );
      expect(document.body.textContent!.length).toBeGreaterThan(0);
      unmount();
    }
  });

  it("updates text when persona switches (fresh mount reads new persona)", () => {
    // Initial render with gugu
    const { unmount } = render(
      <PersonaProvider>
        <PetPanel state="idle" />
      </PersonaProvider>,
    );
    expect(screen.getByText("咕咕在等你...")).toBeDefined();
    unmount();

    // Switch persona via module (simulates settings page switch + page navigation)
    setActivePersona("professional-minimal");

    // Fresh mount picks up new persona from localStorage
    render(
      <PersonaProvider>
        <PetPanel state="idle" />
      </PersonaProvider>,
    );
    expect(screen.getByText("就绪，等待指令。")).toBeDefined();
  });

  it("shows different messages for different states with same persona", () => {
    renderPanel("idle");
    expect(screen.getByText("咕咕在等你...")).toBeDefined();

    cleanup();
    renderPanel("error");
    expect(screen.getByText("咕咕遇到问题了...")).toBeDefined();
  });
});
