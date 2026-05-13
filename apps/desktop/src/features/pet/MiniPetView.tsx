import { useCallback, useEffect, useRef } from "react";
import type { CSSProperties, PointerEvent } from "react";
import { invoke } from "@tauri-apps/api/core";
import { PersonaProvider, usePersona } from "./PersonaContext";

type PetCommand = "focus_main_window" | "start_drag_pet_window";

const DRAG_THRESHOLD_PX = 6;
const DOUBLE_CLICK_WINDOW_MS = 450;
const DOUBLE_CLICK_DISTANCE_PX = 8;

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

function getDistance(x1: number, y1: number, x2: number, y2: number) {
  return Math.hypot(x2 - x1, y2 - y1);
}

function MiniPetInner() {
  const { persona, skin } = usePersona();
  const petGlyph = skin.stateAssetMap.idle ?? "🐧";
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
        aria-label={`${persona.displayName} desktop pet mascot`}
      >
        <div data-testid="mini-pet-glow" style={glowStyle} />
        <div data-testid="mini-pet-visual" aria-hidden="true" style={visualStyle}>
          {petGlyph}
        </div>
      </div>
    </div>
  );
}

/** Mini floating pet view rendered in the standalone "pet" Tauri window. */
export function MiniPetView() {
  return (
    <PersonaProvider>
      <MiniPetInner />
    </PersonaProvider>
  );
}
