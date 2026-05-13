import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { MiniPetView } from "./MiniPetView";
import { setActivePersona } from "./copywriting";

const { invokeMock } = vi.hoisted(() => ({
  invokeMock: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@tauri-apps/api/core", () => ({
  invoke: invokeMock,
}));

beforeEach(() => {
  invokeMock.mockClear();
  // Reset to gugu-default for consistent test baseline
  setActivePersona("gugu-default");
});

afterEach(() => {
  cleanup();
});

// ── Helpers: dispatch pointer events with correct properties (jsdom lacks PointerEvent) ──

function dispatchPtr(
  element: Element,
  type: "pointerdown" | "pointermove" | "pointerup",
  opts: { pointerId: number; screenX: number; screenY: number; buttons?: number },
) {
  // Use MouseEvent (available in jsdom) + Object.assign to add pointerId.
  // fireEvent.pointerMove does not set screenX/screenY/buttons in this jsdom version.
  const event = Object.assign(
    new MouseEvent(type, {
      bubbles: true,
      cancelable: true,
      button: type === "pointerup" ? 0 : 0,
      buttons: opts.buttons ?? (type === "pointerup" ? 0 : 1),
      screenX: opts.screenX,
      screenY: opts.screenY,
    }),
    { pointerId: opts.pointerId },
  );
  element.dispatchEvent(event);
}

function ptrDown(el: Element, opts: { pointerId: number; screenX: number; screenY: number }) {
  dispatchPtr(el, "pointerdown", { ...opts, buttons: 1 });
}
function ptrMove(el: Element, opts: { pointerId: number; screenX: number; screenY: number }) {
  dispatchPtr(el, "pointermove", { ...opts, buttons: 1 });
}
function ptrUp(el: Element, opts: { pointerId: number; screenX: number; screenY: number }) {
  dispatchPtr(el, "pointerup", { ...opts, buttons: 0 });
}

// ── Phase 5-A preserved behavior ──────────────────────────────────────

describe("MiniPetView preserved behavior", () => {
  it("renders a clean persona pet visual", () => {
    render(<MiniPetView />);

    const petVisual = screen.getByTestId("mini-pet-state-idle");
    expect(petVisual.textContent?.trim().length).toBeGreaterThan(0);
    expect(screen.getByTestId("mini-pet-glow")).toBeDefined();
  });

  it("keeps the pet body interactive without native drag-region semantics", () => {
    render(<MiniPetView />);

    const dragHandle = screen.getByTestId("mini-pet-drag-handle");
    expect(dragHandle.hasAttribute("data-tauri-drag-region")).toBe(false);
    expect(screen.queryByTestId("mini-pet-controls")).toBeNull();
    expect(screen.queryAllByRole("button")).toHaveLength(0);
  });

  it("does not render open, hide, or exit hover buttons", () => {
    render(<MiniPetView />);

    expect(screen.queryByRole("button", { name: /open/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /hide/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /exit/i })).toBeNull();
  });

  it("does not render persistent status text or a large completion mark", () => {
    const { container } = render(<MiniPetView />);

    expect(container.textContent).not.toContain("Open");
    expect(container.textContent).not.toContain("Hide");
    expect(container.textContent).not.toContain("Exit");
    expect(container.textContent).not.toContain("✓");
    expect(container.querySelector("span")).toBeNull();
  });

  it("does not open main on a single click candidate", () => {
    render(<MiniPetView />);
    const dragHandle = screen.getByTestId("mini-pet-drag-handle");

    ptrDown(dragHandle, { pointerId: 1, screenX: 20, screenY: 20 });
    ptrUp(dragHandle, { pointerId: 1, screenX: 20, screenY: 20 });

    expect(invokeMock).not.toHaveBeenCalled();
  });

  it("starts native dragging only after movement exceeds the threshold", () => {
    render(<MiniPetView />);
    const dragHandle = screen.getByTestId("mini-pet-drag-handle");

    ptrDown(dragHandle, { pointerId: 1, screenX: 20, screenY: 20 });
    ptrMove(dragHandle, { pointerId: 1, screenX: 34, screenY: 20 });
    ptrUp(dragHandle, { pointerId: 1, screenX: 34, screenY: 20 });

    expect(invokeMock).toHaveBeenCalledWith("start_drag_pet_window");
    expect(invokeMock).not.toHaveBeenCalledWith("focus_main_window");
  });

  it("double-clicking the pet body opens the main window through custom arbitration", () => {
    render(<MiniPetView />);
    const dragHandle = screen.getByTestId("mini-pet-drag-handle");

    ptrDown(dragHandle, { pointerId: 1, screenX: 20, screenY: 20 });
    ptrUp(dragHandle, { pointerId: 1, screenX: 20, screenY: 20 });
    ptrDown(dragHandle, { pointerId: 2, screenX: 21, screenY: 20 });
    ptrUp(dragHandle, { pointerId: 2, screenX: 21, screenY: 20 });

    expect(invokeMock).toHaveBeenCalledWith("focus_main_window");
  });

  it("does not open main after a drag movement", () => {
    render(<MiniPetView />);
    const dragHandle = screen.getByTestId("mini-pet-drag-handle");

    ptrDown(dragHandle, { pointerId: 1, screenX: 20, screenY: 20 });
    ptrMove(dragHandle, { pointerId: 1, screenX: 42, screenY: 20 });
    ptrUp(dragHandle, { pointerId: 1, screenX: 42, screenY: 20 });
    ptrDown(dragHandle, { pointerId: 2, screenX: 43, screenY: 20 });
    ptrUp(dragHandle, { pointerId: 2, screenX: 43, screenY: 20 });

    expect(invokeMock).toHaveBeenCalledWith("start_drag_pet_window");
    expect(invokeMock).not.toHaveBeenCalledWith("focus_main_window");
  });

  it("does not render developer diagnostics or technical error details", () => {
    const { container } = render(<MiniPetView />);

    expect(container.textContent).not.toContain("provider");
    expect(container.textContent).not.toContain("diagnostic");
    expect(container.textContent).not.toContain("trace");
    expect(container.innerHTML).not.toContain("<details>");
  });

  it("defaults to idle state when no state prop provided", () => {
    render(<MiniPetView />);
    expect(screen.getByTestId("mini-pet-state-idle")).toBeDefined();
  });
});

// ── Phase 5-B1: State visual contract ─────────────────────────────────

describe("MiniPetView state visual contract", () => {
  it("importing state shows file fallback badge", () => {
    render(<MiniPetView state="importing" />);
    expect(screen.getByTestId("mini-pet-state-importing")).toBeDefined();
    const badge = screen.getByTestId("mini-pet-badge");
    expect(badge.textContent).toBe("📄");
  });

  it("reading state shows book fallback badge", () => {
    render(<MiniPetView state="reading" />);
    expect(screen.getByTestId("mini-pet-state-reading")).toBeDefined();
    const badge = screen.getByTestId("mini-pet-badge");
    expect(badge.textContent).toBe("📖");
  });

  it("thinking state shows sparkle fallback badge", () => {
    render(<MiniPetView state="thinking" />);
    const badge = screen.getByTestId("mini-pet-badge");
    expect(badge.textContent).toBe("✨");
  });

  it("error state shows error fallback badge", () => {
    render(<MiniPetView state="error" />);
    expect(screen.getByTestId("mini-pet-state-error")).toBeDefined();
    const badge = screen.getByTestId("mini-pet-badge");
    expect(badge.textContent).toBe("❌");
  });

  it("done state does not show a large checkmark", () => {
    const { container } = render(<MiniPetView state="done" />);
    expect(container.textContent).not.toContain("✓");
  });

  it("done state shows no fallback badge (badge is 'none')", () => {
    render(<MiniPetView state="done" />);
    // "none" badge has empty glyph, so badge div should not be rendered
    expect(screen.queryByTestId("mini-pet-badge")).toBeNull();
  });

  it("idle state shows no fallback badge", () => {
    render(<MiniPetView state="idle" />);
    expect(screen.queryByTestId("mini-pet-badge")).toBeNull();
  });

  it("error state does not expose developer diagnostics", () => {
    const { container } = render(<MiniPetView state="error" />);
    expect(container.textContent).not.toContain("provider");
    expect(container.textContent).not.toContain("diagnostic");
    expect(container.textContent).not.toContain("trace");
    expect(container.innerHTML).not.toContain("<details>");
  });

  it("no hover buttons regardless of state (reading)", () => {
    render(<MiniPetView state="reading" />);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("no hover buttons regardless of state (error)", () => {
    render(<MiniPetView state="error" />);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("no hover buttons regardless of state (done)", () => {
    render(<MiniPetView state="done" />);
    expect(screen.queryByRole("button")).toBeNull();
  });
});

// ── Phase 5-B1: Drag/double-click preserved with state prop ────────────

describe("MiniPetView interaction preserved with state prop", () => {
  it("drag still works with reading state", () => {
    render(<MiniPetView state="reading" />);
    const dragHandle = screen.getByTestId("mini-pet-drag-handle");

    ptrDown(dragHandle, { pointerId: 1, screenX: 20, screenY: 20 });
    ptrMove(dragHandle, { pointerId: 1, screenX: 34, screenY: 20 });
    ptrUp(dragHandle, { pointerId: 1, screenX: 34, screenY: 20 });

    expect(invokeMock).toHaveBeenCalledWith("start_drag_pet_window");
  });

  it("double-click still opens main with thinking state", () => {
    render(<MiniPetView state="thinking" />);
    const dragHandle = screen.getByTestId("mini-pet-drag-handle");

    ptrDown(dragHandle, { pointerId: 1, screenX: 20, screenY: 20 });
    ptrUp(dragHandle, { pointerId: 1, screenX: 20, screenY: 20 });
    ptrDown(dragHandle, { pointerId: 2, screenX: 21, screenY: 20 });
    ptrUp(dragHandle, { pointerId: 2, screenX: 21, screenY: 20 });

    expect(invokeMock).toHaveBeenCalledWith("focus_main_window");
  });
});

// ── Phase 5-B1: Both personas resolve state visuals ────────────────────

describe("MiniPetView state visuals with both personas", () => {
  it("gugu-default shows penguin glyph and badge for reading state", () => {
    render(<MiniPetView state="reading" />);
    const visual = screen.getByTestId("mini-pet-state-reading");
    expect(visual.textContent).toBe("🐧");
    expect(screen.getByTestId("mini-pet-badge").textContent).toBe("📖");
  });

  it("professional-minimal shows restrained glyph and no badge for reading state", () => {
    setActivePersona("professional-minimal");
    render(<MiniPetView state="reading" />);
    const visual = screen.getByTestId("mini-pet-state-reading");
    expect(visual.textContent).toBe("◐");
    // pro-minimal has fallbackMode "effect-only" → no badge
    expect(screen.queryByTestId("mini-pet-badge")).toBeNull();
  });

  it("professional-minimal shows warning glyph for error state", () => {
    setActivePersona("professional-minimal");
    render(<MiniPetView state="error" />);
    const visual = screen.getByTestId("mini-pet-state-error");
    expect(visual.textContent).toBe("✕");
    // pro-minimal: effect-only → no badge even for error
    expect(screen.queryByTestId("mini-pet-badge")).toBeNull();
  });

  it("professional-minimal shows idle glyph correctly", () => {
    setActivePersona("professional-minimal");
    render(<MiniPetView state="idle" />);
    const visual = screen.getByTestId("mini-pet-state-idle");
    expect(visual.textContent).toBe("●");
  });
});

// ── Phase 5-B2: Live task state transport ──────────────────────────

describe("MiniPetView live task state from transport", () => {
  beforeEach(() => {
    localStorage.clear();
    // Reset stored state to idle
    localStorage.setItem("research_pet.pet_task_state", JSON.stringify({
      state: "idle", source: "idle", updatedAt: 1,
    }));
  });

  afterEach(() => {
    localStorage.clear();
  });

  it("defaults to idle when transport has idle", () => {
    render(<MiniPetView />);
    expect(screen.getByTestId("mini-pet-state-idle")).toBeDefined();
  });

  it("renders reading state from transport via localStorage", () => {
    localStorage.setItem("research_pet.pet_task_state", JSON.stringify({
      state: "reading", source: "quick_read", updatedAt: 10,
    }));
    render(<MiniPetView />);
    expect(screen.getByTestId("mini-pet-state-reading")).toBeDefined();
    expect(screen.getByTestId("mini-pet-badge").textContent).toBe("📖");
  });

  it("renders thinking state from transport via localStorage", () => {
    localStorage.setItem("research_pet.pet_task_state", JSON.stringify({
      state: "thinking", source: "ask_paper", updatedAt: 20,
    }));
    render(<MiniPetView />);
    expect(screen.getByTestId("mini-pet-state-thinking")).toBeDefined();
    expect(screen.getByTestId("mini-pet-badge").textContent).toBe("✨");
  });

  it("renders error state from transport via localStorage", () => {
    localStorage.setItem("research_pet.pet_task_state", JSON.stringify({
      state: "error", source: "system", updatedAt: 30,
    }));
    render(<MiniPetView />);
    expect(screen.getByTestId("mini-pet-state-error")).toBeDefined();
    expect(screen.getByTestId("mini-pet-badge").textContent).toBe("❌");
  });

  it("still shows no buttons, text, or diagnostics with live state", () => {
    localStorage.setItem("research_pet.pet_task_state", JSON.stringify({
      state: "reading", source: "quick_read", updatedAt: 40,
    }));
    const { container } = render(<MiniPetView />);
    expect(screen.queryByRole("button")).toBeNull();
    expect(container.textContent).not.toContain("✓");
    expect(container.textContent).not.toContain("provider");
  });

  it("still allows drag with live reading state", () => {
    localStorage.setItem("research_pet.pet_task_state", JSON.stringify({
      state: "reading", source: "quick_read", updatedAt: 50,
    }));
    render(<MiniPetView />);
    const dragHandle = screen.getByTestId("mini-pet-drag-handle");

    ptrDown(dragHandle, { pointerId: 1, screenX: 20, screenY: 20 });
    ptrMove(dragHandle, { pointerId: 1, screenX: 34, screenY: 20 });
    ptrUp(dragHandle, { pointerId: 1, screenX: 34, screenY: 20 });

    expect(invokeMock).toHaveBeenCalledWith("start_drag_pet_window");
  });
});
