import { describe, it, expect, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { PersonaProvider } from "./PersonaContext";
import { PetStateDisplay, type TaskState } from "./PetStateDisplay";
import { setActivePersona } from "./copywriting";

afterEach(() => {
  cleanup();
  localStorage.clear();
  setActivePersona("gugu-default");
});

function renderWithProvider(state: TaskState, showName?: boolean) {
  return render(
    <PersonaProvider>
      <PetStateDisplay state={state} showName={showName} />
    </PersonaProvider>,
  );
}

describe("PetStateDisplay", () => {
  it("renders idle message for default persona", () => {
    renderWithProvider("idle");
    expect(screen.getByText("咕咕在等你...")).toBeDefined();
  });

  it("renders loading message for default persona", () => {
    renderWithProvider("loading");
    expect(screen.getByText("咕咕正在检查...")).toBeDefined();
  });

  it("renders reading message for default persona", () => {
    renderWithProvider("reading");
    expect(screen.getByText("咕咕正在阅读中，请稍候...")).toBeDefined();
  });

  it("renders done message for default persona", () => {
    renderWithProvider("done");
    expect(screen.getByText("咕咕准备好了！")).toBeDefined();
  });

  it("renders error message for default persona", () => {
    renderWithProvider("error");
    expect(screen.getByText("咕咕遇到问题了...")).toBeDefined();
  });

  it("renders professional persona message after switch (idle)", () => {
    setActivePersona("professional-minimal");
    renderWithProvider("idle");
    expect(screen.getByText("就绪，等待指令。")).toBeDefined();
  });

  it("renders professional persona message after switch (reading)", () => {
    setActivePersona("professional-minimal");
    renderWithProvider("reading");
    expect(screen.getByText("阅读中，请稍候...")).toBeDefined();
  });

  it("renders professional persona message after switch (done)", () => {
    setActivePersona("professional-minimal");
    renderWithProvider("done");
    expect(screen.getByText("操作完成。")).toBeDefined();
  });

  it("renders with assistant name prefix when showName is true", () => {
    renderWithProvider("done", true);
    expect(screen.getByText("咕咕: 咕咕准备好了！")).toBeDefined();
  });

  it("renders with professional assistant name prefix when showName is true", () => {
    setActivePersona("professional-minimal");
    renderWithProvider("done", true);
    expect(screen.getByText("科研助手: 操作完成。")).toBeDefined();
  });

  it("renders all 11 task states without crashing", () => {
    const allStates: TaskState[] = [
      "idle", "loading", "importing", "parsing", "reading",
      "thinking", "recommending", "done", "warning", "error", "resting",
    ];
    for (const state of allStates) {
      const { unmount } = render(
        <PersonaProvider>
          <PetStateDisplay state={state} />
        </PersonaProvider>,
      );
      // Should not have crashed — just verify something rendered
      const el = document.body.textContent ?? "";
      expect(el.length).toBeGreaterThan(0);
      unmount();
    }
  });
});
