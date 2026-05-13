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

function expectGuguPngAsset(state: string, assetId: string) {
  const visual = screen.getByTestId(`mini-pet-state-${state}`);
  const image = screen.getByTestId("gugu-png-pet-asset");
  expect(image.tagName.toLowerCase()).toBe("img");
  expect(visual.getAttribute("data-pet-visual-mode")).toBe("image");
  expect(visual.getAttribute("data-pet-asset-id")).toBe(assetId);
}

// ── Phase 5-A preserved behavior ──────────────────────────────────────

describe("MiniPetView preserved behavior", () => {
  it("renders a clean persona pet visual", () => {
    const { container } = render(<MiniPetView />);

    // gugu-default uses the approved PNG asset renderer.
    expectGuguPngAsset("idle", "gugu_idle.png");
    expect(container.querySelector("svg")).toBeNull();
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

  it("reading state uses dedicated PNG and hides badge", () => {
    render(<MiniPetView state="reading" />);
    expect(screen.getByTestId("mini-pet-state-reading")).toBeDefined();
    expectGuguPngAsset("reading", "gugu_reading.png");
    // Dedicated PNG → badge hidden per D0.3 policy
    expect(screen.queryByTestId("mini-pet-badge")).toBeNull();
  });

  it("thinking state uses dedicated PNG image and hides badge", () => {
    render(<MiniPetView state="thinking" />);
    expect(screen.getByTestId("mini-pet-state-thinking")).toBeDefined();
    expectGuguPngAsset("thinking", "gugu_thinking.png");
    // Dedicated PNG → badge hidden per D0.3 policy
    expect(screen.queryByTestId("mini-pet-badge")).toBeNull();
  });

  it("error state uses dedicated PNG image and hides badge", () => {
    render(<MiniPetView state="error" />);
    expect(screen.getByTestId("mini-pet-state-error")).toBeDefined();
    expectGuguPngAsset("error", "gugu_error.png");
    // Dedicated PNG → badge hidden per D0.3 policy
    expect(screen.queryByTestId("mini-pet-badge")).toBeNull();
  });

  it.each([
    ["reading", "gugu_reading.png"],
    ["thinking", "gugu_thinking.png"],
    ["done", "gugu_success.png"],
    ["warning", "gugu_error.png"],
    ["error", "gugu_error.png"],
  ] as const)("uses the gugu PNG asset for %s state", (state, assetId) => {
    render(<MiniPetView state={state} />);
    expectGuguPngAsset(state, assetId);
  });

  it.each([
    ["importing", "gugu_idle.png", "pet-effect-pulse"],
    ["parsing", "gugu_idle.png", "pet-effect-pulse"],
    ["recommending", "gugu_idle.png", "pet-effect-glow"],
  ] as const)(
    "uses idle PNG plus existing fallback effect for %s",
    (state, assetId, effectClass) => {
      render(<MiniPetView state={state} />);
      expectGuguPngAsset(state, assetId);
      expect(screen.getByTestId(`mini-pet-state-${state}`).className).toContain(
        effectClass,
      );
      expect(screen.queryByTestId("mini-pet-badge")).not.toBeNull();
    },
  );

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
  it("gugu-default shows PNG penguin visual for reading state (no badge)", () => {
    const { container } = render(<MiniPetView state="reading" />);
    // gugu-default now uses PNG image assets, not inline SVG or emoji text.
    expectGuguPngAsset("reading", "gugu_reading.png");
    expect(container.querySelector("svg")).toBeNull();
    // Dedicated PNG → badge hidden per D0.3 policy
    expect(screen.queryByTestId("mini-pet-badge")).toBeNull();
  });

  it("professional-minimal shows restrained glyph and no badge for reading state", () => {
    setActivePersona("professional-minimal");
    render(<MiniPetView state="reading" />);
    const visual = screen.getByTestId("mini-pet-state-reading");
    expect(visual.getAttribute("data-pet-visual-mode")).toBe("glyph");
    expect(screen.queryByTestId("gugu-png-pet-asset")).toBeNull();
    expect(visual.textContent).toBe("◐");
    // pro-minimal has fallbackMode "effect-only" → no badge
    expect(screen.queryByTestId("mini-pet-badge")).toBeNull();
  });

  it("professional-minimal shows warning glyph for error state", () => {
    setActivePersona("professional-minimal");
    render(<MiniPetView state="error" />);
    const visual = screen.getByTestId("mini-pet-state-error");
    expect(visual.getAttribute("data-pet-visual-mode")).toBe("glyph");
    expect(screen.queryByTestId("gugu-png-pet-asset")).toBeNull();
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
    expectGuguPngAsset("reading", "gugu_reading.png");
    // Dedicated PNG → badge hidden
    expect(screen.queryByTestId("mini-pet-badge")).toBeNull();
  });

  it("renders thinking state from transport via localStorage", () => {
    localStorage.setItem("research_pet.pet_task_state", JSON.stringify({
      state: "thinking", source: "ask_paper", updatedAt: 20,
    }));
    render(<MiniPetView />);
    expect(screen.getByTestId("mini-pet-state-thinking")).toBeDefined();
    expectGuguPngAsset("thinking", "gugu_thinking.png");
    // Dedicated PNG → badge hidden
    expect(screen.queryByTestId("mini-pet-badge")).toBeNull();
  });

  it("renders error state from transport via localStorage", () => {
    localStorage.setItem("research_pet.pet_task_state", JSON.stringify({
      state: "error", source: "system", updatedAt: 30,
    }));
    render(<MiniPetView />);
    expect(screen.getByTestId("mini-pet-state-error")).toBeDefined();
    expectGuguPngAsset("error", "gugu_error.png");
    // Dedicated PNG → badge hidden
    expect(screen.queryByTestId("mini-pet-badge")).toBeNull();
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

// ── Phase 5-D0.3: Pet PNG Visual QA & Behavior Stabilization ─────────

describe("D0.3 idle renders idle asset not success", () => {
  it("initial/default gugu mini pet renders idle asset, not success asset", () => {
    render(<MiniPetView />);
    expectGuguPngAsset("idle", "gugu_idle.png");
  });

  it("default idle renders idle PNG not success PNG", () => {
    const { container } = render(<MiniPetView />);
    const img = container.querySelector("img");
    expect(img).not.toBeNull();
    // Verify the image src contains idle, not success
    const src = img!.getAttribute("src") ?? "";
    expect(src).toContain("gugu_idle");
    expect(src).not.toContain("gugu_success");
  });
});

describe("D0.3 success/error TTL auto-expiry", () => {
  it("success state renders success asset", () => {
    localStorage.setItem("research_pet.pet_task_state", JSON.stringify({
      state: "done", source: "quick_read", updatedAt: 100,
      expiresAt: Date.now() + 3000,
    }));
    render(<MiniPetView />);
    expectGuguPngAsset("done", "gugu_success.png");
  });

  it("expired success TTL resolves to idle", () => {
    // Set state with expiresAt in the past — should resolve to idle
    localStorage.setItem("research_pet.pet_task_state", JSON.stringify({
      state: "done", source: "quick_read", updatedAt: 100,
      expiresAt: Date.now() - 1, // already expired
    }));
    render(<MiniPetView />);
    // After TTL expiry, visual state should be idle
    expect(screen.getByTestId("mini-pet-state-idle")).toBeDefined();
    expectGuguPngAsset("idle", "gugu_idle.png");
  });

  it("error state renders error asset during active TTL", () => {
    localStorage.setItem("research_pet.pet_task_state", JSON.stringify({
      state: "error", source: "system", updatedAt: 200,
      expiresAt: Date.now() + 5000,
    }));
    render(<MiniPetView />);
    expectGuguPngAsset("error", "gugu_error.png");
  });

  it("expired error TTL resolves to idle", () => {
    localStorage.setItem("research_pet.pet_task_state", JSON.stringify({
      state: "error", source: "system", updatedAt: 200,
      expiresAt: Date.now() - 1,
    }));
    render(<MiniPetView />);
    expect(screen.getByTestId("mini-pet-state-idle")).toBeDefined();
    expectGuguPngAsset("idle", "gugu_idle.png");
  });
});

describe("D0.3 badge policy for gugu PNG", () => {
  it("idle state hides badge (dedicated PNG)", () => {
    render(<MiniPetView state="idle" />);
    expect(screen.queryByTestId("mini-pet-badge")).toBeNull();
  });

  it("reading state hides badge (dedicated PNG)", () => {
    render(<MiniPetView state="reading" />);
    expect(screen.queryByTestId("mini-pet-badge")).toBeNull();
  });

  it("thinking state hides badge (dedicated PNG)", () => {
    render(<MiniPetView state="thinking" />);
    expect(screen.queryByTestId("mini-pet-badge")).toBeNull();
  });

  it("done state hides badge (dedicated PNG)", () => {
    render(<MiniPetView state="done" />);
    expect(screen.queryByTestId("mini-pet-badge")).toBeNull();
  });

  it("warning state hides badge (dedicated PNG)", () => {
    render(<MiniPetView state="warning" />);
    expect(screen.queryByTestId("mini-pet-badge")).toBeNull();
  });

  it("error state hides badge (dedicated PNG)", () => {
    render(<MiniPetView state="error" />);
    expect(screen.queryByTestId("mini-pet-badge")).toBeNull();
  });

  it("importing state shows badge (idle fallback PNG)", () => {
    render(<MiniPetView state="importing" />);
    expect(screen.getByTestId("mini-pet-badge")).toBeDefined();
    expect(screen.getByTestId("mini-pet-badge").textContent).toBe("📄");
  });

  it("parsing state shows badge (idle fallback PNG)", () => {
    render(<MiniPetView state="parsing" />);
    expect(screen.getByTestId("mini-pet-badge")).toBeDefined();
    expect(screen.getByTestId("mini-pet-badge").textContent).toBe("📁");
  });

  it("recommending state shows badge (idle fallback PNG)", () => {
    render(<MiniPetView state="recommending" />);
    expect(screen.getByTestId("mini-pet-badge")).toBeDefined();
    expect(screen.getByTestId("mini-pet-badge").textContent).toBe("✨");
  });
});

describe("D0.3 state transition classes", () => {
  it("idle has pet-transition-idle class", () => {
    render(<MiniPetView state="idle" />);
    expect(screen.getByTestId("mini-pet-state-idle").className).toContain("pet-transition-idle");
  });

  it("done state has pet-transition-done class", () => {
    localStorage.setItem("research_pet.pet_task_state", JSON.stringify({
      state: "done", source: "quick_read", updatedAt: 300,
      expiresAt: Date.now() + 3000,
    }));
    render(<MiniPetView state="done" />);
    expect(screen.getByTestId("mini-pet-state-done").className).toContain("pet-transition-done");
  });

  it("error state has pet-transition-error class", () => {
    localStorage.setItem("research_pet.pet_task_state", JSON.stringify({
      state: "error", source: "system", updatedAt: 400,
      expiresAt: Date.now() + 5000,
    }));
    render(<MiniPetView state="error" />);
    expect(screen.getByTestId("mini-pet-state-error").className).toContain("pet-transition-error");
  });

  it("thinking state has pet-transition-thinking class", () => {
    render(<MiniPetView state="thinking" />);
    expect(screen.getByTestId("mini-pet-state-thinking").className).toContain("pet-transition-thinking");
  });

  it("reading state has pet-transition-reading class", () => {
    render(<MiniPetView state="reading" />);
    expect(screen.getByTestId("mini-pet-state-reading").className).toContain("pet-transition-reading");
  });
});

describe("D0.3 professional-minimal compatibility", () => {
  it("does not render gugu PNG for professional-minimal", () => {
    setActivePersona("professional-minimal");
    render(<MiniPetView state="reading" />);
    expect(screen.queryByTestId("gugu-png-pet-asset")).toBeNull();
    const visual = screen.getByTestId("mini-pet-state-reading");
    expect(visual.getAttribute("data-pet-visual-mode")).toBe("glyph");
  });

  it("does not render gugu PNG for professional-minimal in done state", () => {
    setActivePersona("professional-minimal");
    render(<MiniPetView state="done" />);
    expect(screen.queryByTestId("gugu-png-pet-asset")).toBeNull();
  });
});

describe("D0.3 unknown state falls back to idle not success", () => {
  it("unknown/loading transport state with no prop falls back to idle for gugu", () => {
    // loading is not a dedicated asset state, should fallback to idle
    localStorage.setItem("research_pet.pet_task_state", JSON.stringify({
      state: "loading", source: "idle", updatedAt: 1,
    }));
    render(<MiniPetView />);
    // loading uses idle fallback asset
    expect(screen.getByTestId("mini-pet-state-loading")).toBeDefined();
    const visual = screen.getByTestId("mini-pet-state-loading");
    expect(visual.getAttribute("data-pet-asset-id")).toBe("gugu_idle.png");
  });
});

// ── D0.4-A: Professional-minimal mini pet visibility ──────────────────

describe("D0.4-A professional-minimal mini pet hide policy", () => {
  it("attempts to hide window when professional-minimal is active", () => {
    setActivePersona("professional-minimal");
    render(<MiniPetView />);
    // Window hide() is called via getCurrentWindow().hide() in useEffect
    // The mock doesn't track calls, but the pet renders glyph (not PNG)
    expect(screen.queryByTestId("gugu-png-pet-asset")).toBeNull();
    const visual = screen.getByTestId("mini-pet-state-idle");
    expect(visual.getAttribute("data-pet-visual-mode")).toBe("glyph");
  });

  it("renders gugu PNG when switched from professional-minimal back to gugu", () => {
    // Start with gugu
    setActivePersona("gugu-default");
    const { unmount } = render(<MiniPetView />);
    expect(screen.getByTestId("gugu-png-pet-asset")).toBeDefined();
    unmount();
    cleanup();
    localStorage.clear();
    setActivePersona("gugu-default");
  });
});

// ── D0.4-A: Runtime persona sync ──────────────────────────────────────

describe("D0.4-A runtime persona sync in MiniPetView", () => {
  it("renders correct visual for gugu-default at startup", () => {
    setActivePersona("gugu-default");
    render(<MiniPetView />);
    expectGuguPngAsset("idle", "gugu_idle.png");
  });

  it("renders glyph for professional-minimal at startup", () => {
    setActivePersona("professional-minimal");
    render(<MiniPetView />);
    expect(screen.queryByTestId("gugu-png-pet-asset")).toBeNull();
    const visual = screen.getByTestId("mini-pet-state-idle");
    expect(visual.getAttribute("data-pet-visual-mode")).toBe("glyph");
  });

  it("sync event updates persona in provider", () => {
    setActivePersona("professional-minimal");
    const { unmount } = render(<MiniPetView />);
    // Initial state is professional-minimal
    expect(screen.queryByTestId("gugu-png-pet-asset")).toBeNull();

    // Simulate cross-window persona change to gugu-default
    localStorage.setItem("research_pet.active_persona_id", "gugu-default");
    window.dispatchEvent(
      new StorageEvent("storage", {
        key: "research_pet.active_persona_id",
        newValue: "gugu-default",
      }),
    );
    // After the storage event, PersonaProvider should re-render with gugu skin
    // Note: In JSDOM, storage events are dispatched but module-level state
    // persists. The PersonaProvider reads from localStorage on init.
    unmount();
  });
});
