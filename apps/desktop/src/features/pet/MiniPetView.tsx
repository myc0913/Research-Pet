import { useCallback, useEffect, useRef } from "react";
import type { CSSProperties, PointerEvent } from "react";
import { invoke } from "@tauri-apps/api/core";
import { PersonaProvider, usePersona } from "./PersonaContext";
import type { PetTaskState, FallbackBadge } from "./personaTypes";
import { resolveMiniPetVisualState } from "./petStateVisual";
import { usePetTaskState } from "./usePetTaskState";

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

/* ── Reduced motion ── */

@media (prefers-reduced-motion: reduce) {
  .pet-effect-pulse,
  .pet-effect-float,
  .pet-effect-blink,
  .pet-effect-glow {
    animation: none;
  }
  .pet-effect-shake-soft {
    animation: none;
  }
  .pet-effect-pulse { opacity: 0.92; }
  .pet-effect-float { transform: translateY(-2px); }
  .pet-effect-blink { opacity: 0.85; }
  .pet-effect-glow {
    filter: drop-shadow(0 5px 16px rgba(96,176,214,0.2)) drop-shadow(0 5px 14px rgba(0,0,0,0.36));
  }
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
  const { state: liveState } = usePetTaskState();

  // Live transport state takes precedence; prop acts as fallback (tests).
  const taskState: PetTaskState = liveState !== "idle" ? liveState : propState;

  const visualState = resolveMiniPetVisualState(taskState, skin);

  const activePointerRef = useRef<ActivePointer | null>(null);
  const lastClickRef = useRef<ClickCandidate | null>(null);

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

  const visualStyle: CSSProperties = {
    position: "relative",
    zIndex: 1,
    fontSize: "86px",
    lineHeight: 1,
    filter: "drop-shadow(0 5px 14px rgba(0,0,0,0.36))",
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
  };

  const effectClass =
    visualState.fallbackEffect !== "none"
      ? `pet-effect-${visualState.fallbackEffect}`
      : undefined;

  const badgeGlyph = BADGE_GLYPHS[visualState.fallbackBadge];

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
        <div
          data-testid={visualState.testId}
          aria-label={visualState.ariaLabel}
          style={visualStyle}
          className={effectClass}
        >
          {visualState.glyph}
        </div>
        {badgeGlyph && (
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
