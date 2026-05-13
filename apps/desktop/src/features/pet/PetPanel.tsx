import { type ReactNode } from "react";
import { usePersona } from "./PersonaContext";
import { PetStateDisplay, type TaskState } from "./PetStateDisplay";
import { resolveMiniPetVisualState } from "./petStateVisual";
import { PetVisualRenderer } from "./PetVisualRenderer";

/** Map semantic TaskState to PetPlaceholder visual mood. */
function stateToMood(state: TaskState): "idle" | "loading" | "happy" | "error" {
  switch (state) {
    case "loading":
    case "importing":
    case "parsing":
      return "loading";
    case "reading":
    case "thinking":
    case "recommending":
      return "loading";
    case "done":
      return "happy";
    case "error":
      return "error";
    case "warning":
      return "idle";
    case "resting":
      return "idle";
    default:
      return "idle";
  }
}

interface Props {
  state: TaskState;
  /** Reduce visual footprint for embedded use (detail pages, lists). Default false. */
  compact?: boolean;
  /** Override the default page title. If omitted, uses persona displayName. */
  title?: string;
  /** Optional action buttons or additional content rendered below the pet. */
  children?: ReactNode;
}

export function PetPanel({ state, compact, title, children }: Props) {
  const { persona, copywritingPack, skin } = usePersona();

  const visualState = resolveMiniPetVisualState(state, skin);
  const petSize = compact ? 80 : 140;
  const containerPadding = compact ? "0.75rem" : "1.5rem 1rem 1rem";

  return (
    <div
      style={{
        textAlign: "center",
        padding: containerPadding,
        borderRadius: compact ? 10 : 14,
        background: compact ? "rgba(255,255,255,0.03)" : "transparent",
        marginBottom: compact ? "0.5rem" : "1rem",
      }}
    >
      {!compact && (
        <>
          <h1
            style={{
              fontSize: "1.6rem",
              fontWeight: 700,
              marginBottom: "0.15rem",
              color: "#c8d6e5",
            }}
          >
            {title ?? persona.displayName}
          </h1>
          <p style={{ color: "#5a6f85", marginBottom: "0.75rem", fontSize: "0.95rem" }}>
            {copywritingPack.tagline}
          </p>
        </>
      )}

      {/* Pet visual */}
      <div
        style={{
          display: "flex",
          justifyContent: "center",
          lineHeight: 1,
          filter: stateToMood(state) === "loading" ? "brightness(0.8) saturate(0.5)" : undefined,
          animation: stateToMood(state) === "loading" ? "bounce 1s infinite" : undefined,
        }}
      >
        <PetVisualRenderer visualState={visualState} size={petSize} />
      </div>

      {/* State message */}
      <p style={{ marginTop: compact ? "0.3rem" : "0.6rem", marginBottom: 0 }}>
        <PetStateDisplay state={state} />
      </p>

      {/* Action area */}
      {children && (
        <div style={{ marginTop: compact ? "0.5rem" : "1rem" }}>
          {children}
        </div>
      )}
    </div>
  );
}
