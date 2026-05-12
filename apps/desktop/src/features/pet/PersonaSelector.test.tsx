import { describe, it, expect, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { PersonaProvider } from "./PersonaContext";
import { PersonaSelector } from "./PersonaSelector";
import { setActivePersona } from "./copywriting";

afterEach(() => {
  cleanup();
  localStorage.clear();
  setActivePersona("gugu-default");
});

function setup() {
  return render(
    <PersonaProvider>
      <PersonaSelector />
    </PersonaProvider>,
  );
}

/** Get the persona card button by its display name */
function getPersonaButton(name: string): HTMLElement {
  const buttons = screen.getAllByRole("button");
  const match = buttons.find((btn) => btn.textContent?.includes(name));
  if (!match) throw new Error(`No persona button found with text "${name}"`);
  return match;
}

function isActiveButton(btn: HTMLElement): boolean {
  return btn.style.background.includes("rgba(90, 143, 108, 0.12)");
}

describe("PersonaSelector", () => {
  it("renders both built-in personas", () => {
    setup();
    expect(getPersonaButton("咕咕小企鹅")).toBeDefined();
    expect(getPersonaButton("科研助手")).toBeDefined();
  });

  it("shows the default persona as selected initially", () => {
    setup();
    expect(isActiveButton(getPersonaButton("咕咕小企鹅"))).toBe(true);
  });

  it("switches to professional/minimal persona on click", () => {
    setup();
    fireEvent.click(getPersonaButton("科研助手"));
    expect(isActiveButton(getPersonaButton("科研助手"))).toBe(true);
  });

  it("shows tone labels for both personas", () => {
    setup();
    // Use getAllByText since tone chips exist once per persona
    expect(screen.getByText("可爱")).toBeDefined();
    expect(screen.getByText("极简")).toBeDefined();
  });

  it("shows default badge on the default persona", () => {
    setup();
    expect(screen.getByText("(默认)")).toBeDefined();
  });

  it("persists the selected persona to localStorage", () => {
    localStorage.clear();
    setup();
    fireEvent.click(getPersonaButton("科研助手"));
    expect(localStorage.getItem("research_pet.active_persona_id")).toBe("professional-minimal");
  });

  it("restores persona from localStorage on mount", () => {
    localStorage.clear();
    localStorage.setItem("research_pet.active_persona_id", "professional-minimal");
    setup();
    expect(isActiveButton(getPersonaButton("科研助手"))).toBe(true);
  });

  it("falls back to default when localStorage has invalid id", () => {
    localStorage.clear();
    localStorage.setItem("research_pet.active_persona_id", "nonexistent");
    setup();
    expect(isActiveButton(getPersonaButton("咕咕小企鹅"))).toBe(true);
  });
});
