import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup, act } from "@testing-library/react";
import { MiniPetView } from "./MiniPetView";
import { setActivePersona } from "./copywriting";

const { invokeMock } = vi.hoisted(() => ({
  invokeMock: vi.fn().mockResolvedValue(undefined),
}));

// Drag-drop callback storage for tests
type DragDropCallback = (event: {
  payload: { type: "over" | "drop" | "leave"; paths?: string[] };
}) => void;
let dropCallback: DragDropCallback | null = null;

const unlistenMock = vi.fn();

const { onDragDropEventMock } = vi.hoisted(() => ({
  onDragDropEventMock: vi.fn((cb: DragDropCallback) => {
    dropCallback = cb;
    return Promise.resolve(unlistenMock);
  }),
}));

vi.mock("@tauri-apps/api/core", () => ({
  invoke: invokeMock,
}));

vi.mock("@tauri-apps/api/window", () => ({
  getCurrentWindow: () => ({
    onDragDropEvent: onDragDropEventMock,
  }),
}));

beforeEach(() => {
  invokeMock.mockClear();
  onDragDropEventMock.mockClear();
  unlistenMock.mockClear();
  dropCallback = null;
  localStorage.clear();
  // Reset to gugu-default for consistent test baseline
  setActivePersona("gugu-default");
  // Reset pet task state to idle
  localStorage.setItem(
    "research_pet.pet_task_state",
    JSON.stringify({ state: "idle", source: "idle", updatedAt: 1 }),
  );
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

// ── Phase 5-C2: Drag-drop PDF import ────────────────────────────────

describe("MiniPetView drag-drop PDF import", () => {
  it("registers drag-drop listener on mount", () => {
    render(<MiniPetView />);
    expect(onDragDropEventMock).toHaveBeenCalledTimes(1);
  });

  it("unregisters drag-drop listener on unmount", async () => {
    const { unmount } = render(<MiniPetView />);
    // Wait for the async onDragDropEvent setup to complete before unmounting
    await vi.waitFor(() => {
      expect(onDragDropEventMock).toHaveBeenCalled();
    });
    unmount();
    expect(unlistenMock).toHaveBeenCalledTimes(1);
  });

  it("valid PDF drop calls stage_dropped_pdf and focus_main_window", async () => {
    invokeMock.mockResolvedValue({ file_name: "paper.pdf", file_size: 1024 });
    render(<MiniPetView />);

    // Simulate Tauri drag-drop event with PDF
    await act(async () => {
      dropCallback!({
        payload: {
          type: "drop",
          paths: ["C:\\Users\\test\\paper.pdf"],
        },
      });
    });

    // Should call stage_dropped_pdf
    expect(invokeMock).toHaveBeenCalledWith("stage_dropped_pdf", {
      path: "C:\\Users\\test\\paper.pdf",
    });

    // Should call focus_main_window after staging succeeds
    expect(invokeMock).toHaveBeenCalledWith("focus_main_window");

    // Should set pending drop in localStorage
    const pendingRaw = localStorage.getItem("research_pet.pending_drop");
    expect(pendingRaw).not.toBeNull();
    const pending = JSON.parse(pendingRaw!);
    expect(pending.file_name).toBe("paper.pdf");
  });

  it("non-PDF drop publishes warning and does not call stage_dropped_pdf", async () => {
    render(<MiniPetView />);

    await act(async () => {
      dropCallback!({
        payload: {
          type: "drop",
          paths: ["C:\\Users\\test\\image.png"],
        },
      });
    });

    // Should NOT call stage_dropped_pdf
    expect(invokeMock).not.toHaveBeenCalledWith("stage_dropped_pdf", expect.anything());

    // Should publish warning task state
    const stateRaw = localStorage.getItem("research_pet.pet_task_state");
    expect(stateRaw).not.toBeNull();
    const state = JSON.parse(stateRaw!);
    expect(state.state).toBe("warning");
    expect(state.source).toBe("import");
  });

  it("non-PDF drop with mixed files publishes warning", async () => {
    // Mixed files but NONE is PDF
    render(<MiniPetView />);

    await act(async () => {
      dropCallback!({
        payload: {
          type: "drop",
          paths: ["C:\\a.txt", "C:\\b.docx"],
        },
      });
    });

    expect(invokeMock).not.toHaveBeenCalledWith("stage_dropped_pdf", expect.anything());

    const stateRaw = localStorage.getItem("research_pet.pet_task_state");
    const state = JSON.parse(stateRaw!);
    expect(state.state).toBe("warning");
  });

  it("drop with no paths does nothing", async () => {
    render(<MiniPetView />);

    await act(async () => {
      dropCallback!({
        payload: {
          type: "drop",
          paths: [],
        },
      });
    });

    expect(invokeMock).not.toHaveBeenCalledWith("stage_dropped_pdf", expect.anything());
  });

  it("over and leave events do not trigger import", async () => {
    render(<MiniPetView />);

    await act(async () => {
      dropCallback!({ payload: { type: "over" } });
    });
    expect(invokeMock).not.toHaveBeenCalledWith("stage_dropped_pdf", expect.anything());

    await act(async () => {
      dropCallback!({ payload: { type: "leave" } });
    });
    expect(invokeMock).not.toHaveBeenCalledWith("stage_dropped_pdf", expect.anything());
  });

  it("case-insensitive PDF extension matching", async () => {
    invokeMock.mockResolvedValue({ file_name: "Paper.PDF", file_size: 2048 });
    render(<MiniPetView />);

    await act(async () => {
      dropCallback!({
        payload: {
          type: "drop",
          paths: ["C:\\Users\\test\\Paper.PDF"],
        },
      });
    });

    expect(invokeMock).toHaveBeenCalledWith("stage_dropped_pdf", {
      path: "C:\\Users\\test\\Paper.PDF",
    });
  });

  it("first PDF accepted among mixed files", async () => {
    invokeMock.mockResolvedValue({ file_name: "first.pdf", file_size: 1024 });
    render(<MiniPetView />);

    await act(async () => {
      dropCallback!({
        payload: {
          type: "drop",
          paths: ["C:\\image.png", "C:\\first.pdf", "C:\\second.pdf"],
        },
      });
    });

    // Should call stage_dropped_pdf with first PDF found
    expect(invokeMock).toHaveBeenCalledWith("stage_dropped_pdf", {
      path: "C:\\first.pdf",
    });
  });

  it("stage_dropped_pdf failure publishes error", async () => {
    invokeMock.mockRejectedValueOnce(new Error("文件过大"));
    render(<MiniPetView />);

    await act(async () => {
      dropCallback!({
        payload: {
          type: "drop",
          paths: ["C:\\big.pdf"],
        },
      });
    });

    // Should NOT focus main window on failure
    expect(invokeMock).not.toHaveBeenCalledWith("focus_main_window");

    // Should publish error task state
    const stateRaw = localStorage.getItem("research_pet.pet_task_state");
    const state = JSON.parse(stateRaw!);
    expect(state.state).toBe("error");
    expect(state.source).toBe("import");
  });
});

describe("MiniPetView drag-drop preserves existing behavior", () => {
  it("drag-to-move still works after drag-drop listener registered", () => {
    render(<MiniPetView />);
    const dragHandle = screen.getByTestId("mini-pet-drag-handle");

    ptrDown(dragHandle, { pointerId: 1, screenX: 20, screenY: 20 });
    ptrMove(dragHandle, { pointerId: 1, screenX: 34, screenY: 20 });
    ptrUp(dragHandle, { pointerId: 1, screenX: 34, screenY: 20 });

    expect(invokeMock).toHaveBeenCalledWith("start_drag_pet_window");
    expect(onDragDropEventMock).toHaveBeenCalledTimes(1);
  });

  it("double-click still works after drag-drop listener registered", () => {
    render(<MiniPetView />);
    const dragHandle = screen.getByTestId("mini-pet-drag-handle");

    ptrDown(dragHandle, { pointerId: 1, screenX: 20, screenY: 20 });
    ptrUp(dragHandle, { pointerId: 1, screenX: 20, screenY: 20 });
    ptrDown(dragHandle, { pointerId: 2, screenX: 21, screenY: 20 });
    ptrUp(dragHandle, { pointerId: 2, screenX: 21, screenY: 20 });

    expect(invokeMock).toHaveBeenCalledWith("focus_main_window");
  });

  it("no text/buttons/panels added for drag-drop", () => {
    const { container } = render(<MiniPetView />);

    expect(container.textContent).not.toContain("drop");
    expect(container.textContent).not.toContain("import here");
    expect(container.textContent).not.toContain("drag");
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("still mascot-only after drag-drop listener registered", () => {
    const { container } = render(<MiniPetView />);

    expect(container.textContent).not.toContain("✓");
    expect(container.textContent).not.toContain("Open");
    expect(container.textContent).not.toContain("provider");
    expect(container.innerHTML).not.toContain("<details>");
  });
});
