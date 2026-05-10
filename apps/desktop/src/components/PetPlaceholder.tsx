interface PetPlaceholderProps {
  state: "idle" | "loading" | "happy" | "error";
  size?: number;
  message?: string;
}

export function PetPlaceholder({ state, size = 160, message }: PetPlaceholderProps) {
  const emojiMap: Record<string, string> = {
    idle: "🐧",
    loading: "🐧",
    happy: "🐧",
    error: "🐧",
  };

  const labelMap: Record<string, string> = {
    idle: "咕咕在等你...",
    loading: "咕咕正在检查...",
    happy: "咕咕准备好了！",
    error: "咕咕遇到问题了...",
  };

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
        {emojiMap[state]}
      </div>
      <p style={{ marginTop: "1rem", fontSize: "1.1rem", color: "#a0b4c8" }}>
        {message ?? labelMap[state]}
      </p>
    </div>
  );
}
