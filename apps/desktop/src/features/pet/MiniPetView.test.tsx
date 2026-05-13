import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import { MiniPetView } from "./MiniPetView";

const { invokeMock } = vi.hoisted(() => ({
  invokeMock: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@tauri-apps/api/core", () => ({
  invoke: invokeMock,
}));

beforeEach(() => {
  invokeMock.mockClear();
});

afterEach(() => {
  cleanup();
});

describe("MiniPetView", () => {
  it("renders a clean persona pet visual", () => {
    render(<MiniPetView />);

    const petVisual = screen.getByTestId("mini-pet-visual");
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

    fireEvent.pointerDown(dragHandle, { button: 0, pointerId: 1, screenX: 20, screenY: 20 });
    fireEvent.pointerUp(dragHandle, { button: 0, pointerId: 1, screenX: 20, screenY: 20 });

    expect(invokeMock).not.toHaveBeenCalled();
  });

  it("starts native dragging only after movement exceeds the threshold", () => {
    render(<MiniPetView />);
    const dragHandle = screen.getByTestId("mini-pet-drag-handle");

    fireEvent.pointerDown(dragHandle, { button: 0, pointerId: 1, screenX: 20, screenY: 20 });
    fireEvent.pointerMove(dragHandle, {
      buttons: 1,
      pointerId: 1,
      screenX: 34,
      screenY: 20,
    });
    fireEvent.pointerUp(dragHandle, { button: 0, pointerId: 1, screenX: 34, screenY: 20 });

    expect(invokeMock).toHaveBeenCalledWith("start_drag_pet_window");
    expect(invokeMock).not.toHaveBeenCalledWith("focus_main_window");
  });

  it("double-clicking the pet body opens the main window through custom arbitration", () => {
    render(<MiniPetView />);
    const dragHandle = screen.getByTestId("mini-pet-drag-handle");

    fireEvent.pointerDown(dragHandle, { button: 0, pointerId: 1, screenX: 20, screenY: 20 });
    fireEvent.pointerUp(dragHandle, { button: 0, pointerId: 1, screenX: 20, screenY: 20 });
    fireEvent.pointerDown(dragHandle, { button: 0, pointerId: 2, screenX: 21, screenY: 20 });
    fireEvent.pointerUp(dragHandle, { button: 0, pointerId: 2, screenX: 21, screenY: 20 });

    expect(invokeMock).toHaveBeenCalledWith("focus_main_window");
  });

  it("does not open main after a drag movement", () => {
    render(<MiniPetView />);
    const dragHandle = screen.getByTestId("mini-pet-drag-handle");

    fireEvent.pointerDown(dragHandle, { button: 0, pointerId: 1, screenX: 20, screenY: 20 });
    fireEvent.pointerMove(dragHandle, {
      buttons: 1,
      pointerId: 1,
      screenX: 42,
      screenY: 20,
    });
    fireEvent.pointerUp(dragHandle, { button: 0, pointerId: 1, screenX: 42, screenY: 20 });
    fireEvent.pointerDown(dragHandle, { button: 0, pointerId: 2, screenX: 43, screenY: 20 });
    fireEvent.pointerUp(dragHandle, { button: 0, pointerId: 2, screenX: 43, screenY: 20 });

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
});
