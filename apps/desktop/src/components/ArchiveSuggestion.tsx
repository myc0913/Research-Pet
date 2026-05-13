import { useEffect, useState } from "react";
import { apiClient, type ArchiveSuggestionItem, type ArchiveSuggestionResponse } from "../api/client";
import { getPersonaCopywritingPack } from "../features/pet/copywriting";
import { usePetTaskState } from "../features/pet/usePetTaskState";

interface Props {
  documentId: string;
  refreshKey?: number;
  onProjectAdded?: (projectId: string) => void;
}

export function ArchiveSuggestion({ documentId, refreshKey, onProjectAdded }: Props) {
  const copy = getPersonaCopywritingPack();
  const { publishState } = usePetTaskState();
  const [data, setData] = useState<ArchiveSuggestionResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [addingId, setAddingId] = useState<string | null>(null);
  const [addedIds, setAddedIds] = useState<Set<string>>(new Set());
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(new Set());
  const [addError, setAddError] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError("");
      publishState("recommending", "archive", { documentId });
      try {
        const result = await apiClient.getArchiveSuggestions(documentId);
        if (!cancelled) {
          setData(result);
          // Reset dismissed/added when suggestions change
          setDismissedIds(new Set());
          publishState("done", "archive", { documentId, temporary: true });
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "加载建议失败");
          publishState("error", "archive", { documentId, temporary: true });
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, [documentId, refreshKey]);

  const handleAccept = async (item: ArchiveSuggestionItem) => {
    setAddingId(item.project_id);
    setAddError("");
    try {
      const result = await apiClient.addDocumentToProject(item.project_id, documentId);
      if (result.status === "already_present") {
        setAddedIds((prev) => new Set(prev).add(item.project_id));
      } else {
        setAddedIds((prev) => new Set(prev).add(item.project_id));
        onProjectAdded?.(item.project_id);
      }
    } catch (err) {
      setAddError(err instanceof Error ? err.message : "添加失败");
    } finally {
      setAddingId(null);
    }
  };

  const handleDismiss = (projectId: string) => {
    setDismissedIds((prev) => new Set(prev).add(projectId));
  };

  if (loading) {
    return (
      <div style={{ color: "#6b7f95", fontSize: "0.8rem", padding: "0.5rem 0" }}>
        {copy.recommendingMessage}
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ color: "#6b7f95", fontSize: "0.8rem", padding: "0.5rem 0" }}>
        归档建议暂时不可用。
      </div>
    );
  }

  if (!data) return null;

  // No projects
  if (data.status === "no_projects") {
    return (
      <div style={{
        background: "rgba(255,255,255,0.04)",
        borderRadius: 10,
        padding: "0.75rem 1rem",
      }}>
        <div style={{ color: "#a0b4c8", fontSize: "0.85rem", fontWeight: 600, marginBottom: "0.35rem" }}>
          推荐归档项目
        </div>
        <div style={{ color: "#6b7f95", fontSize: "0.8rem" }}>
          {data.user_message}
        </div>
      </div>
    );
  }

  // No signal
  if (data.status === "no_signal") {
    const isNoDocSignals = data.no_signal_reason === "document_has_no_signals";
    return (
      <div style={{
        background: "rgba(240,173,78,0.04)",
        borderRadius: 10,
        padding: "0.75rem 1rem",
      }}>
        <div style={{ color: "#a0b4c8", fontSize: "0.85rem", fontWeight: 600, marginBottom: "0.35rem" }}>
          推荐归档项目
        </div>
        <div style={{ color: "#6b7f95", fontSize: "0.8rem", lineHeight: 1.5 }}>
          {data.user_message}
        </div>
        {!isNoDocSignals && (
          <div style={{ color: "#5a6f7f", fontSize: "0.7rem", marginTop: "0.35rem" }}>
            仍可使用上方「加入项目」手动归档。
          </div>
        )}
      </div>
    );
  }

  // Already archived
  if (data.status === "already_archived") {
    return (
      <div style={{
        background: "rgba(90,143,108,0.06)",
        border: "1px solid rgba(90,143,108,0.15)",
        borderRadius: 10,
        padding: "0.75rem 1rem",
      }}>
        <div style={{ color: "#a0b4c8", fontSize: "0.85rem", fontWeight: 600, marginBottom: "0.35rem" }}>
          推荐归档项目
        </div>
        <div style={{ color: "#5cb85c", fontSize: "0.8rem" }}>
          {data.user_message}
        </div>
      </div>
    );
  }

  // Failed
  if (data.status === "failed") {
    return (
      <div style={{ color: "#6b7f95", fontSize: "0.8rem", padding: "0.5rem 0" }}>
        归档建议暂时不可用。
      </div>
    );
  }

  // Filter out dismissed suggestions
  const visibleSuggestions = data.suggestions.filter(
    (s) => !dismissedIds.has(s.project_id)
  );

  if (visibleSuggestions.length === 0) return null;

  return (
    <div style={{
      background: "rgba(255,255,255,0.04)",
      borderRadius: 10,
      padding: "0.75rem 1rem",
    }}>
      <div style={{ color: "#a0b4c8", fontSize: "0.85rem", fontWeight: 600, marginBottom: "0.5rem" }}>
        {copy.archiveSuggestionActionName}
      </div>
      <div style={{ color: "#6b7f95", fontSize: "0.75rem", marginBottom: "0.6rem" }}>
        基于标题和摘要的轻量判断，可能适合以下项目：
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
        {visibleSuggestions.map((item) => {
          const isAdded = addedIds.has(item.project_id) || item.already_added;
          const isAdding = addingId === item.project_id;

          return (
            <div
              key={item.project_id}
              style={{
                background: isAdded
                  ? "rgba(90,143,108,0.08)"
                  : "rgba(0,0,0,0.12)",
                border: isAdded
                  ? "1px solid rgba(90,143,108,0.3)"
                  : "1px solid rgba(255,255,255,0.06)",
                borderRadius: 8,
                padding: "0.55rem 0.7rem",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "0.35rem" }}>
                <div style={{ flex: "1 1 auto", minWidth: 0 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.4rem", flexWrap: "wrap" }}>
                    <span style={{ color: "#c8d6e5", fontSize: "0.85rem", fontWeight: 600 }}>
                      {item.project_name}
                    </span>
                    <ConfidenceBadge confidence={item.confidence} />
                    {isAdded && (
                      <span style={{ color: "#5cb85c", fontSize: "0.7rem" }}>
                        已加入
                      </span>
                    )}
                  </div>
                  <div style={{ color: "#6b7f95", fontSize: "0.75rem", marginTop: "0.2rem" }}>
                    {item.reason}
                  </div>
                </div>

                <div style={{ display: "flex", gap: "0.35rem", flexShrink: 0 }}>
                  {!isAdded && (
                    <button
                      onClick={() => handleAccept(item)}
                      disabled={isAdding}
                      style={{
                        background: "#5a8f6c",
                        border: "none",
                        color: "#fff",
                        borderRadius: 6,
                        padding: "0.3rem 0.6rem",
                        cursor: isAdding ? "default" : "pointer",
                        fontSize: "0.75rem",
                        opacity: isAdding ? 0.6 : 1,
                        whiteSpace: "nowrap",
                      }}
                    >
                      {isAdding ? "..." : "加入这个项目"}
                    </button>
                  )}
                  <button
                    onClick={() => handleDismiss(item.project_id)}
                    style={{
                      background: "transparent",
                      border: "1px solid rgba(255,255,255,0.1)",
                      color: "#6b7f95",
                      borderRadius: 6,
                      padding: "0.3rem 0.5rem",
                      cursor: "pointer",
                      fontSize: "0.7rem",
                      whiteSpace: "nowrap",
                    }}
                  >
                    忽略
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {addError && (
        <div style={{ color: "#d9534f", fontSize: "0.75rem", marginTop: "0.5rem" }}>
          {addError}
        </div>
      )}
    </div>
  );
}

function ConfidenceBadge({ confidence }: { confidence: string }) {
  const colors: Record<string, { bg: string; color: string; label: string }> = {
    high: { bg: "rgba(90,143,108,0.2)", color: "#5cb85c", label: "较匹配" },
    medium: { bg: "rgba(240,173,78,0.15)", color: "#f0ad4e", label: "可能匹配" },
    low: { bg: "rgba(107,127,149,0.15)", color: "#6b7f95", label: "弱关联" },
  };
  const c = colors[confidence] ?? colors.low;
  return (
    <span style={{
      background: c.bg,
      color: c.color,
      borderRadius: 4,
      padding: "0.1rem 0.4rem",
      fontSize: "0.65rem",
      fontWeight: 600,
    }}>
      {c.label}
    </span>
  );
}
