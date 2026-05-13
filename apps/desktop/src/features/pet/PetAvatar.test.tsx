import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { PetAvatar } from "./PetAvatar";
import { PersonaProvider } from "./PersonaContext";
import { setActivePersona } from "./copywriting";
import type { PetAvatarLayout } from "./PetAvatar";

beforeEach(() => {
  localStorage.clear();
  setActivePersona("gugu-default");
});

afterEach(() => {
  cleanup();
  localStorage.clear();
});

function renderPetAvatar(
  state?: Parameters<typeof PetAvatar>[0]["state"],
  size?: number,
  layout?: PetAvatarLayout,
) {
  return render(
    <PersonaProvider>
      <PetAvatar state={state} size={size} layout={layout} />
    </PersonaProvider>,
  );
}

// Helper: find the data-pet-layout span ancestor of the visual renderer
function getLayoutAttr() {
  const el = document.querySelector("[data-pet-layout]");
  return el?.getAttribute("data-pet-layout") ?? null;
}

// Helper: get the wrapper element's computed style is hard in JSDOM,
// so we use data attributes and element existence for assertions.

describe("PetAvatar", () => {
  it("renders gugu PNG for default persona (idle)", () => {
    renderPetAvatar("idle", 32);
    const img = screen.getByTestId("gugu-png-pet-asset");
    expect(img.tagName.toLowerCase()).toBe("img");
    const visual = screen.getByTestId("mini-pet-state-idle");
    expect(visual.getAttribute("data-pet-visual-mode")).toBe("image");
    expect(visual.getAttribute("data-pet-asset-id")).toBe("gugu_idle.png");
  });

  it("renders gugu PNG for reading state", () => {
    renderPetAvatar("reading", 40);
    const visual = screen.getByTestId("mini-pet-state-reading");
    expect(visual.getAttribute("data-pet-visual-mode")).toBe("image");
    expect(visual.getAttribute("data-pet-asset-id")).toBe("gugu_reading.png");
  });

  it("renders gugu PNG for thinking state", () => {
    renderPetAvatar("thinking", 32);
    const visual = screen.getByTestId("mini-pet-state-thinking");
    expect(visual.getAttribute("data-pet-visual-mode")).toBe("image");
    expect(visual.getAttribute("data-pet-asset-id")).toBe("gugu_thinking.png");
  });

  it("renders gugu PNG for done state", () => {
    renderPetAvatar("done", 48);
    const visual = screen.getByTestId("mini-pet-state-done");
    expect(visual.getAttribute("data-pet-visual-mode")).toBe("image");
    expect(visual.getAttribute("data-pet-asset-id")).toBe("gugu_success.png");
  });

  it("renders gugu PNG for error/warning state", () => {
    renderPetAvatar("error", 32);
    const visual = screen.getByTestId("mini-pet-state-error");
    expect(visual.getAttribute("data-pet-visual-mode")).toBe("image");
    expect(visual.getAttribute("data-pet-asset-id")).toBe("gugu_error.png");
  });

  it("renders glyph for professional-minimal persona", () => {
    setActivePersona("professional-minimal");
    renderPetAvatar("idle", 32);
    const visual = screen.getByTestId("mini-pet-state-idle");
    expect(visual.getAttribute("data-pet-visual-mode")).toBe("glyph");
    expect(visual.textContent).toBe("●");
  });

  it("does not render gugu PNG for professional-minimal", () => {
    setActivePersona("professional-minimal");
    renderPetAvatar("idle", 32);
    expect(screen.queryByTestId("gugu-png-pet-asset")).toBeNull();
  });

  it("defaults to idle state", () => {
    render(<PersonaProvider><PetAvatar /></PersonaProvider>);
    const visual = screen.getByTestId("mini-pet-state-idle");
    expect(visual).toBeDefined();
  });

  it("renders with custom size", () => {
    renderPetAvatar("idle", 64);
    const img = screen.getByTestId("gugu-png-pet-asset");
    expect(img).toBeDefined();
  });

  it("does not render badge (mascot-only)", () => {
    renderPetAvatar("reading", 32);
    expect(screen.queryByTestId("mini-pet-badge")).toBeNull();
  });
});

// ── D0.4-A3: Layout contract tests ────────────────────────────────────

describe("PetAvatar layout contract", () => {
  it("default layout is inline-tight", () => {
    render(<PersonaProvider><PetAvatar /></PersonaProvider>);
    expect(getLayoutAttr()).toBe("inline-tight");
  });

  it("inline-tight sets data-pet-layout attribute", () => {
    renderPetAvatar("idle", 32, "inline-tight");
    expect(getLayoutAttr()).toBe("inline-tight");
  });

  it("row-centered sets data-pet-layout attribute", () => {
    renderPetAvatar("idle", 32, "row-centered");
    expect(getLayoutAttr()).toBe("row-centered");
  });

  it("home-centered sets data-pet-layout attribute", () => {
    renderPetAvatar("idle", 140, "home-centered");
    expect(getLayoutAttr()).toBe("home-centered");
  });

  it("inline-tight does not add margin auto", () => {
    renderPetAvatar("idle", 32, "inline-tight");
    const visual = screen.getByTestId("mini-pet-state-idle");
    const style = visual.getAttribute("style") ?? "";
    expect(style).not.toContain("margin-left");
    expect(style).not.toContain("margin-right");
  });

  it("row-centered does not add margin auto", () => {
    renderPetAvatar("idle", 32, "row-centered");
    const visual = screen.getByTestId("mini-pet-state-idle");
    const style = visual.getAttribute("style") ?? "";
    expect(style).not.toContain("margin-left");
    expect(style).not.toContain("margin-right");
  });

  it("home-centered does not add margin auto", () => {
    renderPetAvatar("idle", 140, "home-centered");
    const visual = screen.getByTestId("mini-pet-state-idle");
    const style = visual.getAttribute("style") ?? "";
    expect(style).not.toContain("margin-left");
    expect(style).not.toContain("margin-right");
  });

  it("inline-tight has inline-flex display", () => {
    renderPetAvatar("idle", 32, "inline-tight");
    const visual = screen.getByTestId("mini-pet-state-idle");
    const style = visual.getAttribute("style") ?? "";
    expect(style).toContain("inline-flex");
  });

  it("professional-minimal works with all layout variants", () => {
    setActivePersona("professional-minimal");
    for (const layout of ["inline-tight", "row-centered", "home-centered"] as const) {
      const { unmount } = render(
        <PersonaProvider>
          <PetAvatar state="idle" size={32} layout={layout} />
        </PersonaProvider>,
      );
      expect(screen.queryByTestId("gugu-png-pet-asset")).toBeNull();
      expect(getLayoutAttr()).toBe(layout);
      unmount();
    }
  });
});

// ── D0.4-A4: personaId override ───────────────────────────────────────

describe("PetAvatar personaId override", () => {
  it("shows gugu PNG when personaId is gugu-default", () => {
    // Even when active persona is professional-minimal
    setActivePersona("professional-minimal");
    render(
      <PersonaProvider>
        <PetAvatar personaId="gugu-default" state="idle" size={28} />
      </PersonaProvider>,
    );
    expect(screen.getByTestId("gugu-png-pet-asset")).toBeDefined();
    const visual = screen.getByTestId("mini-pet-state-idle");
    expect(visual.getAttribute("data-pet-visual-mode")).toBe("image");
  });

  it("shows glyph when personaId is professional-minimal", () => {
    setActivePersona("gugu-default");
    render(
      <PersonaProvider>
        <PetAvatar personaId="professional-minimal" state="idle" size={28} />
      </PersonaProvider>,
    );
    expect(screen.queryByTestId("gugu-png-pet-asset")).toBeNull();
    const visual = screen.getByTestId("mini-pet-state-idle");
    expect(visual.getAttribute("data-pet-visual-mode")).toBe("glyph");
  });

  it("falls back to context skin when personaId is omitted", () => {
    setActivePersona("gugu-default");
    render(
      <PersonaProvider>
        <PetAvatar state="idle" size={28} />
      </PersonaProvider>,
    );
    expect(screen.getByTestId("gugu-png-pet-asset")).toBeDefined();
  });
});
