import { getPersonaCopywritingPack, getPersonaSkin } from "../features/pet/copywriting";
import { resolveMiniPetVisualState } from "../features/pet/petStateVisual";
import type { PetTaskState } from "../features/pet/personaTypes";
import { PetVisualRenderer } from "../features/pet/PetVisualRenderer";

/** Map legacy PetMood to PetTaskState. */
function moodToTaskState(mood: "idle" | "loading" | "happy" | "warning" | "error"): PetTaskState {
  switch (mood) {
    case "happy":
      return "done";
    case "loading":
      return "loading";
    case "warning":
      return "warning";
    case "error":
      return "error";
    default:
      return "idle";
  }
}

interface PetPlaceholderProps {
  state: "idle" | "loading" | "happy" | "warning" | "error";
  size?: number;
  message?: string;
}

export function PetPlaceholder({ state, size = 160, message }: PetPlaceholderProps) {
  const copy = getPersonaCopywritingPack();
  const skin = getPersonaSkin();

  const labelMap: Record<string, string> = {
    idle: copy.idleMessage,
    loading: copy.loadingMessage,
    happy: copy.doneMessage,
    warning: copy.warningMessage,
    error: copy.errorMessage,
  };

  const taskState = moodToTaskState(state);
  const visualState = resolveMiniPetVisualState(taskState, skin);

  return (
    <div style={{ textAlign: "center", padding: "2rem" }}>
      <div
        style={{
          lineHeight: 1,
          filter:
            state === "loading" ? "brightness(0.8) saturate(0.5)" : undefined,
          animation: state === "loading" ? "bounce 1s infinite" : undefined,
        }}
      >
        <PetVisualRenderer visualState={visualState} size={size} />
      </div>
      <p style={{ marginTop: "1rem", fontSize: "1.1rem", color: "#a0b4c8" }}>
        {message ?? labelMap[state] ?? copy.idleMessage}
      </p>
    </div>
  );
}
