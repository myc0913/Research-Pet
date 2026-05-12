import { usePersona } from "./PersonaContext";

const toneLabel: Record<string, string> = {
  cute: "可爱",
  academic: "学术",
  minimal: "极简",
  energetic: "活力",
};

const personaDescription: Record<string, string> = {
  "gugu-default": "圆润小企鹅研究伴侣，亲切可爱但保持学术严谨。",
  "professional-minimal": "简洁专业风格，适合偏好高效学术工具的用户。",
};

export function PersonaSelector() {
  const { persona: active, personas, setPersona } = usePersona();

  return (
    <div>
      <h3 style={{ color: "#a0b4c8", fontSize: "1rem", fontWeight: 600, marginBottom: "0.75rem" }}>
        宠物角色
      </h3>
      <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
        {personas.map((p) => {
          const isActive = p.id === active.id;
          return (
            <button
              key={p.id}
              onClick={() => setPersona(p.id)}
              style={{
                display: "flex",
                alignItems: "flex-start",
                gap: "0.75rem",
                width: "100%",
                background: isActive ? "rgba(90,143,108,0.12)" : "rgba(0,0,0,0.15)",
                border: isActive ? "1px solid rgba(90,143,108,0.4)" : "1px solid rgba(255,255,255,0.06)",
                borderRadius: 10,
                padding: "0.75rem 1rem",
                cursor: "pointer",
                textAlign: "left",
                color: "#c8d6e5",
              }}
            >
              <span style={{ fontSize: "1.5rem", flexShrink: 0 }}>
                {p.tone === "cute" ? "🐧" : "●"}
              </span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.2rem" }}>
                  <span style={{ fontWeight: 600, fontSize: "0.9rem" }}>
                    {p.displayName}
                    {p.isDefault && (
                      <span style={{ color: "#6b7f95", fontWeight: 400, fontSize: "0.7rem", marginLeft: "0.4rem" }}>
                        (默认)
                      </span>
                    )}
                  </span>
                  <span style={{
                    background: "rgba(255,255,255,0.06)",
                    borderRadius: 4,
                    padding: "0.1rem 0.4rem",
                    fontSize: "0.65rem",
                    color: "#6b7f95",
                  }}>
                    {toneLabel[p.tone] ?? p.tone}
                  </span>
                  {isActive && (
                    <span style={{ color: "#5cb85c", fontSize: "0.75rem" }}>✓</span>
                  )}
                </div>
                <div style={{ color: "#5a6f85", fontSize: "0.75rem", lineHeight: 1.5 }}>
                  {personaDescription[p.id] ?? ""}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
