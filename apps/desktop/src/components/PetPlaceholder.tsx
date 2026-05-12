import { getPersonaCopywritingPack, getPersonaSkin } from "../features/pet/copywriting";

interface PetPlaceholderProps {
  state: "idle" | "loading" | "happy" | "error";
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
    error: copy.errorMessage,
  };

  const emojiMap = skin.stateAssetMap;

  return (
    <div style={{ textAlign: "center", padding: "2rem" }}>
      <div
        style={{
          fontSize: `${size}px`,
          lineHeight: 1,
          filter:
            state === "loading" ? "brightness(0.8) saturate(0.5)" : undefined,
          animation: state === "loading" ? "bounce 1s infinite" : undefined,
        }}
      >
        {emojiMap[state] ?? "🐧"}
      </div>
      <p style={{ marginTop: "1rem", fontSize: "1.1rem", color: "#a0b4c8" }}>
        {message ?? labelMap[state] ?? copy.idleMessage}
      </p>
    </div>
  );
}
