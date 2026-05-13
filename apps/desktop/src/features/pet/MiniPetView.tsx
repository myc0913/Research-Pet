import { useCallback, useEffect, useRef } from "react";
import type { CSSProperties, PointerEvent } from "react";
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { PersonaProvider, usePersona } from "./PersonaContext";
import type { PetTaskState, FallbackBadge } from "./personaTypes";
import { resolveMiniPetVisualState } from "./petStateVisual";
import { usePetTaskState } from "./usePetTaskState";
import { setPendingDrop } from "./petTaskState";
import { PetVisualRenderer } from "./PetVisualRenderer";
import { subscribePetPersonaChanged, shouldHideMiniPet } from "./personaSync";

type PetCommand = "focus_main_window" | "start_drag_pet_window";

const DRAG_THRESHOLD_PX = 6;
const DOUBLE_CLICK_WINDOW_MS = 450;
const DOUBLE_CLICK_DISTANCE_PX = 8;

// ── Phase 5-B1.1: CSS-only pet effect keyframes ───────────────────────

const PET_EFFECT_CSS = `
/* ── Mini Pet State Effects ── */

.pet-effect-pulse {
  animation: pet-pulse 2s ease-in-out infinite;
}

.pet-effect-float {
  animation: pet-float 3s ease-in-out infinite;
}

.pet-effect-blink {
  animation: pet-blink 2.5s ease-in-out infinite;
}

.pet-effect-shake-soft {
  animation: pet-shake-soft 0.5s ease-in-out;
}

.pet-effect-glow {
  animation: pet-glow 1.5s ease-in-out infinite;
}

.pet-effect-dim {
  opacity: 0.65;
  filter: drop-shadow(0 3px 8px rgba(0,0,0,0.3)) saturate(0.6);
  transition: opacity 0.4s ease, filter 0.4s ease;
}

/* ── Keyframes ── */

@keyframes pet-pulse {
  0%, 100% { transform: scale(1); opacity: 1; }
  50%      { transform: scale(0.95); opacity: 0.82; }
}

@keyframes pet-float {
  0%, 100% { transform: translateY(0); }
  50%      { transform: translateY(-3px); }
}

@keyframes pet-blink {
  0%, 100% { opacity: 1; }
  35%      { opacity: 1; }
  50%      { opacity: 0.7; }
  85%      { opacity: 1; }
}

@keyframes pet-shake-soft {
  0%, 100% { transform: translateX(0); }
  15%      { transform: translateX(-2px); }
  35%      { transform: translateX(2px); }
  55%      { transform: translateX(-1.5px); }
  75%      { transform: translateX(1px); }
  90%      { transform: translateX(-0.5px); }
}

@keyframes pet-glow {
  0%, 100% { filter: drop-shadow(0 5px 14px rgba(0,0,0,0.36)); }
  50%      { filter: drop-shadow(0 5px 18px rgba(96,176,214,0.28)) drop-shadow(0 5px 14px rgba(0,0,0,0.36)); }
}

/* ── State-transition keyframes (Phase 5-D0.3) ── */

.pet-transition {
  transform-origin: center bottom;
}

/* Done/success: short pop */
@keyframes pet-transition-done {
  0%   { transform: scale(1); }
  40%  { transform: scale(1.08) translateY(-3px); }
  100% { transform: scale(1) translateY(0); }
}
.pet-transition-done {
  animation: pet-transition-done 0.5s ease-out;
}

/* Error/warning: short shake */
@keyframes pet-transition-error {
  0%, 100% { transform: translateX(0); }
  15%      { transform: translateX(-3px); }
  35%      { transform: translateX(3px); }
  55%      { transform: translateX(-2px); }
  75%      { transform: translateX(2px); }
  90%      { transform: translateX(-1px); }
}
.pet-transition-error,
.pet-transition-warning {
  animation: pet-transition-error 0.5s ease-in-out;
}

/* Thinking: subtle breathing/tilt */
@keyframes pet-transition-thinking {
  0%, 100% { transform: scale(1) rotate(0deg); }
  50%      { transform: scale(1.03) rotate(0.5deg); }
}
.pet-transition-thinking {
  animation: pet-transition-thinking 3s ease-in-out infinite;
}

/* Reading: subtle bob */
@keyframes pet-transition-reading {
  0%, 100% { transform: translateY(0); }
  50%      { transform: translateY(-2px); }
}
.pet-transition-reading {
  animation: pet-transition-reading 3.5s ease-in-out infinite;
}

/* Idle/importing/parsing/recommending: only CSS opacity transition (no infinite loop) */
.pet-transition-idle,
.pet-transition-importing,
.pet-transition-parsing,
.pet-transition-recommending,
.pet-transition-loading,
.pet-transition-resting {
  animation: none;
}

/* ── Reduced motion ── */

@media (prefers-reduced-motion: reduce) {
  .pet-effect-pulse,
  .pet-effect-float,
  .pet-effect-blink,
  .pet-effect-glow,
  .pet-effect-shake-soft,
  .pet-transition-done,
  .pet-transition-error,
  .pet-transition-warning,
  .pet-transition-thinking,
  .pet-transition-reading {
    animation: none;
  }
  .pet-effect-pulse { opacity: 0.92; }
  .pet-effect-float { transform: translateY(-2px); }
  .pet-effect-blink { opacity: 0.85; }
  .pet-effect-glow {
    filter: drop-shadow(0 5px 16px rgba(96,176,214,0.2)) drop-shadow(0 5px 14px rgba(0,0,0,0.36));
  }
  .pet-transition-thinking { transform: scale(1.01); }
  .pet-transition-reading { transform: translateY(-1px); }
}
`;

interface ActivePointer {
  pointerId: number;
  startScreenX: number;
  startScreenY: number;
  dragStarted: boolean;
}

interface ClickCandidate {
  screenX: number;
  screenY: number;
  timestampMs: number;
}

const BADGE_GLYPHS: Record<FallbackBadge, string> = {
  none: "",
  file: "📄",
  search: "🔍",
  book: "📖",
  question: "❓",
  folder: "📁",
  sparkle: "✨",
  warning: "⚠️",
  error: "❌",
  sleep: "💤",
};

function getDistance(x1: number, y1: number, x2: number, y2: number) {
  return Math.hypot(x2 - x1, y2 - y1);
}

interface MiniPetInnerProps {
  state: PetTaskState;
}

function MiniPetInner({ state: propState }: MiniPetInnerProps) {
  const { persona, skin } = usePersona();
  const { state: liveState, publishState } = usePetTaskState();

  // Live transport state takes precedence; prop acts as fallback (tests).
  const taskState: PetTaskState = liveState !== "idle" ? liveState : propState;

  const visualState = resolveMiniPetVisualState(taskState, skin);

  const activePointerRef = useRef<ActivePointer | null>(null);
  const lastClickRef = useRef<ClickCandidate | null>(null);

  // ── Professional-minimal mini pet visibility policy ──────────────
  // When persona changes at runtime, hide/show the mini pet window.
  // hide() on already-hidden and show() on already-shown are no-ops.
  useEffect(() => {
    const applyVisibility = async () => {
      try {
        const win = getCurrentWindow();
        if (shouldHideMiniPet(persona.id)) {
          await win.hide();
        } else {
          await win.show();
        }
      } catch {
        // Not in Tauri context (browser dev mode) — ignore
      }
    };
    applyVisibility();
  }, [persona.id]);

  // ── Runtime persona/style sync ───────────────────────────────────
  // PersonaContext handles cross-window sync via storage events.
  // This subscription ensures the mini pet window responds to persona
  // changes even when the mini pet window itself initiated them.
  useEffect(() => {
    return subscribePetPersonaChanged(() => {
      // PersonaProvider already updates persona/skin state via its own
      // storage/custom event listeners. This handler ensures the mini
      // pet window show/hide reacts even if the event fires before
      // React has re-rendered with the new persona.
    });
  }, []);

  useEffect(() => {
    document.documentElement.style.background = "transparent";
    document.body.style.background = "transparent";
    document.body.style.margin = "0";
    document.body.style.padding = "0";
    document.body.style.overflow = "hidden";

    const root = document.getElementById("root");
    if (root) {
      root.style.background = "transparent";
      root.style.display = "flex";
      root.style.alignItems = "center";
      root.style.justifyContent = "center";
      root.style.minHeight = "100vh";
    }

    // Inject pet effect CSS (self-cleaning on unmount)
    const styleEl = document.createElement("style");
    styleEl.setAttribute("data-pet-effects", "");
    styleEl.textContent = PET_EFFECT_CSS;
    document.head.appendChild(styleEl);

    return () => {
      if (styleEl.parentNode) {
        styleEl.parentNode.removeChild(styleEl);
      }
    };
  }, []);

  // ── Phase 5-C2: Drag-drop PDF import ─────────────────────────────
  const pendingDropRef = useRef(false);

  useEffect(() => {
    let unlisten: (() => void) | undefined;

    const setupDragDrop = async () => {
      try {
        const window = getCurrentWindow();
        unlisten = await window.onDragDropEvent((event) => {
          // Don't process if we already have a pending drop
          if (pendingDropRef.current) return;

          if (event.payload.type === "over") {
            // Check if any dragged file is PDF for cursor feedback
            // (browser shows default cursor; no action needed for MVP)
            return;
          }

          if (event.payload.type === "leave") {
            return;
          }

          if (event.payload.type === "drop") {
            const paths: string[] = event.payload.paths;
            if (!paths || paths.length === 0) return;

            // Find first PDF
            const pdfPath = paths.find(
              (p) => p.toLowerCase().endsWith(".pdf"),
            );

            if (!pdfPath) {
              // No PDF in drop — publish warning only
              publishState("warning", "import", {
                temporary: true,
                reason: "拖入的文件不是 PDF",
              });
              return;
            }

            // Multiple files warning — only first PDF accepted for MVP
            const pdfCount = paths.filter((p) =>
              p.toLowerCase().endsWith(".pdf"),
            ).length;
            if (paths.length > 1 || pdfCount > 1) {
              console.info(
                `mini pet drop: ${paths.length} files (${pdfCount} PDFs), accepting first PDF only`,
              );
            }

            pendingDropRef.current = true;

            // Stage the PDF via Rust command
            invoke("stage_dropped_pdf", { path: pdfPath })
              .then((meta: unknown) => {
                const { file_name } = meta as {
                  file_name: string;
                  file_size: number;
                };
                // Set transient pending drop flag for main window
                setPendingDrop(file_name);
                // Publish importing state
                publishState("importing", "import", {
                  reason: "从桌面宠物接收 PDF",
                });
                // Focus main window
                invoke("focus_main_window").catch(() => {
                  /* ignore — main window may already be visible */
                });
                // Reset pending flag after a short delay to allow
                // main window to pick up the drop
                setTimeout(() => {
                  pendingDropRef.current = false;
                }, 3000);
              })
              .catch((error: unknown) => {
                const msg =
                  error instanceof Error ? error.message : String(error);
                console.error("mini pet drop: stage failed:", msg);
                publishState("error", "import", {
                  temporary: true,
                  reason: msg || "无法读取 PDF 文件",
                });
                pendingDropRef.current = false;
              });
          }
        });
      } catch {
        // Not in Tauri context (browser dev mode) — silently ignore
      }
    };

    setupDragDrop();

    return () => {
      if (unlisten) unlisten();
    };
  }, [publishState]);

  const runCommand = useCallback((command: PetCommand, actionLabel: string) => {
    console.info(`mini pet ${actionLabel}`);
    void invoke(command).catch((error) => {
      console.error(`mini pet ${actionLabel} failed:`, error);
    });
  }, []);

  const handlePetPointerDown = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      if (event.button !== 0) {
        return;
      }

      event.stopPropagation();
      event.preventDefault();

      activePointerRef.current = {
        pointerId: event.pointerId,
        startScreenX: event.screenX,
        startScreenY: event.screenY,
        dragStarted: false,
      };

      if (event.currentTarget.setPointerCapture) {
        event.currentTarget.setPointerCapture(event.pointerId);
      }
    },
    [],
  );

  const handlePetPointerMove = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      const activePointer = activePointerRef.current;
      if (!activePointer || activePointer.pointerId !== event.pointerId) {
        return;
      }

      event.stopPropagation();

      if (activePointer.dragStarted || event.buttons === 0) {
        return;
      }

      const distance = getDistance(
        activePointer.startScreenX,
        activePointer.startScreenY,
        event.screenX,
        event.screenY,
      );

      if (distance < DRAG_THRESHOLD_PX) {
        return;
      }

      activePointer.dragStarted = true;
      lastClickRef.current = null;
      runCommand("start_drag_pet_window", "drag threshold exceeded");
    },
    [runCommand],
  );

  const handlePetPointerUp = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      const activePointer = activePointerRef.current;
      if (!activePointer || activePointer.pointerId !== event.pointerId) {
        return;
      }

      event.stopPropagation();
      event.preventDefault();

      if (event.currentTarget.releasePointerCapture) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }

      activePointerRef.current = null;

      const distance = getDistance(
        activePointer.startScreenX,
        activePointer.startScreenY,
        event.screenX,
        event.screenY,
      );

      if (activePointer.dragStarted || distance >= DRAG_THRESHOLD_PX) {
        lastClickRef.current = null;
        return;
      }

      const now = Date.now();
      const lastClick = lastClickRef.current;
      const isDoubleClick =
        lastClick !== null &&
        now - lastClick.timestampMs <= DOUBLE_CLICK_WINDOW_MS &&
        getDistance(lastClick.screenX, lastClick.screenY, event.screenX, event.screenY) <=
          DOUBLE_CLICK_DISTANCE_PX;

      if (isDoubleClick) {
        lastClickRef.current = null;
        runCommand("focus_main_window", "body double-click open main");
        return;
      }

      lastClickRef.current = {
        screenX: event.screenX,
        screenY: event.screenY,
        timestampMs: now,
      };
    },
    [runCommand],
  );

  const handlePetPointerCancel = useCallback((event: PointerEvent<HTMLDivElement>) => {
    event.stopPropagation();
    activePointerRef.current = null;
    lastClickRef.current = null;
  }, []);

  const rootStyle: CSSProperties = {
    width: "100vw",
    height: "100vh",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    userSelect: "none",
    WebkitUserSelect: "none",
    background: "transparent",
    boxSizing: "border-box",
  };

  const petBodyStyle: CSSProperties = {
    position: "relative",
    width: "124px",
    height: "124px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    cursor: "grab",
    background: "transparent",
    borderRadius: "50%",
    touchAction: "none",
  };

  const glowStyle: CSSProperties = {
    position: "absolute",
    width: "112px",
    height: "112px",
    borderRadius: "50%",
    background:
      "radial-gradient(circle, rgba(96, 176, 214, 0.22) 0%, rgba(96, 176, 214, 0.08) 42%, transparent 72%)",
    filter: "blur(1px)",
    pointerEvents: "none",
  };

  const badgeStyle: CSSProperties = {
    position: "absolute",
    bottom: "4px",
    right: "4px",
    fontSize: "20px",
    lineHeight: 1,
    pointerEvents: "none",
    zIndex: 2,
    filter: "drop-shadow(0 1px 3px rgba(0,0,0,0.4))",
    opacity: 1,
    transition: "opacity 0.25s ease",
  };

  const effectClass =
    visualState.fallbackEffect !== "none"
      ? `pet-effect-${visualState.fallbackEffect}`
      : undefined;

  // ── Badge policy for gugu PNG skin ───────────────────────────────
  // Hide lower-right badge when a dedicated state PNG provides the visual cue.
  // States using idle fallback (importing/parsing/recommending) keep the badge.
  const showBadge =
    visualState.fallbackBadge !== "none" &&
    !(visualState.visualMode === "image" && visualState.imageIsDedicated);

  const badgeGlyph = showBadge ? BADGE_GLYPHS[visualState.fallbackBadge] : "";

  // ── CSS-only state transition class ──────────────────────────────
  const transitionClass = `pet-transition pet-transition-${taskState}`;
  return (
    <div data-testid="mini-pet-root" style={rootStyle}>
      <div
        data-testid="mini-pet-drag-handle"
        data-pet-drag-handle
        onPointerDown={handlePetPointerDown}
        onPointerMove={handlePetPointerMove}
        onPointerUp={handlePetPointerUp}
        onPointerCancel={handlePetPointerCancel}
        style={petBodyStyle}
        aria-label={`${persona.displayName} desktop pet mascot — ${visualState.ariaLabel}`}
      >
        <div data-testid="mini-pet-glow" style={glowStyle} />
        <PetVisualRenderer
          visualState={visualState}
          size={86}
          className={[effectClass, transitionClass].filter(Boolean).join(" ")}
        />
        {showBadge && (
          <div data-testid="mini-pet-badge" style={badgeStyle} aria-hidden="true">
            {badgeGlyph}
          </div>
        )}
      </div>
    </div>
  );
}

interface MiniPetViewProps {
  /** Current task state. Defaults to "idle" when not provided
   *  (e.g., in the Tauri pet window before state wiring). */
  state?: PetTaskState;
}

/** Mini floating pet view rendered in the standalone "pet" Tauri window. */
export function MiniPetView({ state = "idle" }: MiniPetViewProps) {
  return (
    <PersonaProvider>
      <MiniPetInner state={state} />
    </PersonaProvider>
  );
}
