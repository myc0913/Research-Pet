import { usePersona } from "./PersonaContext";
import type { CopyKey } from "./copywriting";
import type { PetTaskState } from "./personaTypes";

/** Re-exported for backward compatibility; prefer `PetTaskState` from personaTypes. */
export type TaskState = PetTaskState;

const stateToCopyKey: Record<PetTaskState, CopyKey> = {
  idle: "idleMessage",
  loading: "loadingMessage",
  importing: "importingMessage",
  parsing: "parsingMessage",
  reading: "readingMessage",
  thinking: "thinkingMessage",
  recommending: "recommendingMessage",
  done: "doneMessage",
  warning: "warningMessage",
  error: "errorMessage",
  resting: "restingMessage",
};

interface Props {
  state: PetTaskState;
  /** If true, prefix the message with assistant name (e.g. "咕咕: ..."). Default false. */
  showName?: boolean;
}

export function PetStateDisplay({ state, showName }: Props) {
  const { copywritingPack } = usePersona();
  const copyKey = stateToCopyKey[state];
  const message: string = (copywritingPack as unknown as Record<string, string>)[copyKey] ?? copywritingPack.idleMessage;

  if (showName) {
    return (
      <span style={{ color: "#a0b4c8", fontSize: "0.9rem" }}>
        {copywritingPack.assistantName}: {message}
      </span>
    );
  }

  return (
    <span style={{ color: "#a0b4c8", fontSize: "0.9rem" }}>
      {message}
    </span>
  );
}
