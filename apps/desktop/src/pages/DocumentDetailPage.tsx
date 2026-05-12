import { useEffect, useState } from "react";
import { apiClient, type DocumentDetailResponse, type QuickSummary, type ProviderProfile } from "../api/client";
import { getSecureKeyValue } from "../api/secureKeyStore";
import { ReadingReport } from "../components/ReadingReport";
import { AskThisPaperChat } from "../components/AskThisPaperChat";

interface Props {
  documentId: string;
  onBack: () => void;
  onGoToSettings: () => void;
}

export function DocumentDetailPage({ documentId, onBack, onGoToSettings }: Props) {
  const [doc, setDoc] = useState<DocumentDetailResponse | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [errorMessage, setErrorMessage] = useState("");

  // Summarize state
  const [summarizing, setSummarizing] = useState(false);
  const [summary, setSummary] = useState<QuickSummary | null>(null);
  const [summaryError, setSummaryError] = useState("");
  const [summaryDiag, setSummaryDiag] = useState<Record<string, unknown> | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(true);

  // Auto-loaded profile state
  const [defaultProfile, setDefaultProfile] = useState<ProviderProfile | null>(null);
  const [hasKey, setHasKey] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        setStatus("loading");
        const data = await apiClient.getDocument(documentId);
        if (!cancelled) {
          setDoc(data);
          setStatus("ready");
        }
      } catch (err) {
        if (!cancelled) {
          setStatus("error");
          setErrorMessage(err instanceof Error ? err.message : "加载失败");
        }
      }
    }

    load();
    return () => { cancelled = true; };
  }, [documentId]);

  // Load default profile and existing summary on mount
  useEffect(() => {
    let cancelled = false;

    async function loadProfileAndSummary() {
      // Load default profile
      try {
        const profiles = await apiClient.listProfiles();
        const def = profiles.find((p) => p.is_default) ?? profiles[0] ?? null;
        if (!cancelled) setDefaultProfile(def);
        if (def) {
          const keyExists = await import("../api/secureKeyStore").then((m) =>
            m.hasSecureKey(def.profile_id),
          );
          if (!cancelled) setHasKey(keyExists);
        }
      } catch {
        // No profiles yet
      }

      // Load existing summary
      try {
        setSummaryLoading(true);
        const existing = await apiClient.getSummary(documentId);
        if (!cancelled) setSummary(existing);
      } catch {
        // No summary yet — that's fine
      } finally {
        if (!cancelled) setSummaryLoading(false);
      }
    }

    loadProfileAndSummary();
    return () => { cancelled = true; };
  }, [documentId]);

  const handleSummarize = async () => {
    if (!defaultProfile) return;

    setSummarizing(true);
    setSummaryError("");
    setSummary(null);
    setSummaryDiag(null);

    try {
      const key = await getSecureKeyValue(defaultProfile.profile_id);
      if (!key) {
        setSummaryError("未找到 API Key，请在 AI 服务配置中保存 API Key。");
        setSummarizing(false);
        return;
      }

      const result = await apiClient.summarizeDocument(documentId, {
        provider_name: defaultProfile.provider,
        model: defaultProfile.model,
        base_url: defaultProfile.base_url,
        api_key: key,
      });
      setSummary(result.summary);
      setSummaryDiag(result.diagnostics);
    } catch (err) {
      setSummaryError(err instanceof Error ? err.message : "总结生成失败");
    } finally {
      setSummarizing(false);
    }
  };

  if (status === "loading") {
    return (
      <div style={{ textAlign: "center", padding: "3rem" }}>
        <div style={{ fontSize: "3rem", animation: "bounce 1s infinite" }}>🐧</div>
        <p style={{ color: "#6b7f95" }}>咕咕正在加载文档...</p>
      </div>
    );
  }

  if (status === "error" || !doc) {
    return (
      <div style={{ textAlign: "center", padding: "3rem" }}>
        <p style={{ color: "#d9534f", marginBottom: "1rem" }}>{errorMessage || "文档加载失败"}</p>
        <button onClick={onBack} style={backButtonStyle}>
          ← 返回文档库
        </button>
      </div>
    );
  }

  return (
    <div style={{ width: "100%", maxWidth: 800, padding: "1.5rem", margin: "0 auto" }}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", gap: "1rem", marginBottom: "1.5rem" }}>
        <button onClick={onBack} style={backButtonStyle}>
          ← 文档库
        </button>
        <h2 style={{ fontSize: "1.3rem", color: "#c8d6e5", flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {doc.title}
        </h2>
      </div>

      {/* Metadata */}
      <div style={{
        background: "rgba(255,255,255,0.05)",
        borderRadius: 12,
        padding: "1rem 1.25rem",
        marginBottom: "1rem",
      }}>
        <MetaRow label="文件名" value={doc.file_name} />
        <MetaRow label="状态" value={<StatusLabel status={doc.status} />} />
        <MetaRow label="页数" value={doc.page_count > 0 ? `${doc.page_count} 页` : "—"} />
        <MetaRow label="文本块" value={`${doc.chunk_count} 个`} />
        <MetaRow label="文件大小" value={formatFileSize(doc.file_size)} />
        <MetaRow label="导入时间" value={formatTime(doc.created_at)} />
        <details style={{ marginTop: "0.5rem" }}>
          <summary style={{ color: "#6b7f95", fontSize: "0.75rem", cursor: "pointer" }}>
            校验和
          </summary>
          <code style={{ fontSize: "0.7rem", color: "#4a5f75", wordBreak: "break-all" }}>
            {doc.file_sha256}
          </code>
        </details>
      </div>

      {/* Text preview */}
      <div style={{
        background: "rgba(255,255,255,0.05)",
        borderRadius: 12,
        padding: "1rem 1.25rem",
      }}>
        <h3 style={{ color: "#a0b4c8", fontSize: "1rem", marginBottom: "0.75rem" }}>
          文本预览
        </h3>
        {doc.text_preview ? (
          <pre style={{
            color: "#c8d6e5",
            fontSize: "0.85rem",
            lineHeight: 1.7,
            whiteSpace: "pre-wrap",
            wordBreak: "break-word",
            maxHeight: 500,
            overflow: "auto",
          }}>
            {doc.text_preview}
          </pre>
        ) : (
          <p style={{ color: "#6b7f95", fontSize: "0.85rem" }}>
            {doc.status === "imported"
              ? "文档尚未解析。返回文档库并点击解析按钮以提取文本。"
              : "未提取到文本内容。"}
          </p>
        )}
      </div>

      {/* Summarize section */}
      {doc.status === "parsed" && (
        <div style={{ marginTop: "1rem" }}>
          {/* No profile configured */}
          {!defaultProfile && !summary && (
            <div style={{
              background: "rgba(255,255,255,0.05)",
              borderRadius: 12,
              padding: "1.25rem",
              textAlign: "center",
            }}>
              <p style={{ color: "#a0b4c8", marginBottom: "0.75rem" }}>
                尚未配置 AI 服务。请先设置 API 服务商和密钥。
              </p>
              <button onClick={onGoToSettings} style={summarizeButtonStyle}>
                前往配置 AI 服务
              </button>
            </div>
          )}

          {/* Profile exists but no key */}
          {defaultProfile && !hasKey && !summary && (
            <div style={{
              background: "rgba(255,255,255,0.05)",
              borderRadius: 12,
              padding: "1.25rem",
              textAlign: "center",
            }}>
              <p style={{ color: "#a0b4c8", marginBottom: "0.5rem" }}>
                检测到默认配置「{defaultProfile.name}」
                ({defaultProfile.provider} · {defaultProfile.model})，但尚未保存 API Key。
              </p>
              <button onClick={onGoToSettings} style={summarizeButtonStyle}>
                前往保存 API Key
              </button>
            </div>
          )}

          {/* Ready to summarize */}
          {defaultProfile && hasKey && !summary && !summarizing && (
            <div style={{
              background: "rgba(255,255,255,0.05)",
              borderRadius: 12,
              padding: "1.25rem",
            }}>
              <div style={{ color: "#6b7f95", fontSize: "0.8rem", marginBottom: "0.75rem" }}>
                使用默认配置：{defaultProfile.name} · {defaultProfile.provider} · {defaultProfile.model}
                {" "}
                <button
                  onClick={onGoToSettings}
                  style={{ background: "none", border: "none", color: "#5a8f6c", cursor: "pointer", fontSize: "0.8rem", textDecoration: "underline" }}
                >
                  更改
                </button>
              </div>
              <button
                onClick={handleSummarize}
                style={summarizeButtonStyle}
              >
                📖 让咕咕快速读一下
              </button>
            </div>
          )}

          {/* Summarizing */}
          {summarizing && (
            <div style={{
              background: "rgba(255,255,255,0.05)",
              borderRadius: 12,
              padding: "1.5rem",
              textAlign: "center",
            }}>
              <div style={{ fontSize: "2rem", animation: "bounce 1s infinite" }}>🐧</div>
              <p style={{ color: "#6b7f95", marginTop: "0.5rem" }}>咕咕正在阅读中，请稍候...</p>
            </div>
          )}

          {summaryError && (
            <div style={{
              marginTop: "0.75rem", padding: "0.75rem", borderRadius: 8,
              background: "rgba(217,83,79,0.12)", border: "1px solid rgba(217,83,79,0.3)",
              color: "#d9534f", fontSize: "0.85rem",
            }}>
              {summaryError}
              {summaryError.includes("API Key") && (
                <button
                  onClick={onGoToSettings}
                  style={{
                    background: "none", border: "none", color: "#5a8f6c",
                    cursor: "pointer", fontSize: "0.85rem", textDecoration: "underline",
                    display: "block", marginTop: "0.5rem",
                  }}
                >
                  前往配置 API Key →
                </button>
              )}
            </div>
          )}

          {/* Summary card */}
          {summary && (
            <SummaryCard
              summary={summary}
              diagnostics={summaryDiag}
              profile={defaultProfile}
            />
          )}
        </div>
      )}

      {/* Loading existing summary */}
      {summaryLoading && !summary && doc.status === "parsed" && (
        <div style={{ textAlign: "center", color: "#6b7f95", fontSize: "0.8rem", marginTop: "0.5rem" }}>
          检查已有总结...
        </div>
      )}

      {/* Deep reading report section */}
      {doc.status === "parsed" && (
        <ReadingReport
          documentId={documentId}
          defaultProfile={defaultProfile}
          hasKey={hasKey}
          onGoToSettings={onGoToSettings}
        />
      )}

      {/* Ask This Paper section */}
      {doc.status === "parsed" && (
        <AskThisPaperChat
          documentId={documentId}
          defaultProfile={defaultProfile}
          hasKey={hasKey}
          onGoToSettings={onGoToSettings}
        />
      )}
    </div>
  );
}

function MetaRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div style={{ display: "flex", marginBottom: "0.35rem", fontSize: "0.85rem" }}>
      <span style={{ color: "#6b7f95", width: 100, flexShrink: 0 }}>{label}</span>
      <span style={{ color: "#c8d6e5" }}>{value}</span>
    </div>
  );
}

function SummaryCard({
  summary,
  diagnostics,
  profile,
}: {
  summary: QuickSummary;
  diagnostics: Record<string, unknown> | null;
  profile: ProviderProfile | null;
}) {
  return (
    <div style={{
      background: "rgba(90,143,108,0.08)",
      border: "1px solid rgba(90,143,108,0.2)",
      borderRadius: 12,
      padding: "1rem 1.25rem",
    }}>
      <h3 style={{ color: "#5cb85c", fontSize: "1rem", marginBottom: "0.75rem" }}>
        📖 快速总结
      </h3>

      <SummaryField label="一句话总结" value={summary.one_sentence_summary} />
      {summary.research_problem && <SummaryField label="研究问题" value={summary.research_problem} />}
      {summary.method_overview && <SummaryField label="方法概述" value={summary.method_overview} />}
      {summary.key_contributions.length > 0 && (
        <SummaryListField label="主要贡献" items={summary.key_contributions} />
      )}
      {summary.limitations.length > 0 && (
        <SummaryListField label="局限性" items={summary.limitations} />
      )}
      <SummaryField label="置信度" value={
        summary.confidence_note === "sufficient_context" ? "✓ 上下文充分"
          : summary.confidence_note === "partial_context" ? "⚠ 上下文部分充分"
          : "✗ 上下文不足"
      } />

      <div style={{ marginTop: "0.5rem", color: "#4a5f75", fontSize: "0.7rem" }}>
        {summary.provider} · {summary.model}
        {profile && ` · 配置: ${profile.name}`}
      </div>

      {diagnostics && (
        <details style={{ marginTop: "0.5rem" }}>
          <summary style={{ color: "#4a5f75", fontSize: "0.7rem", cursor: "pointer" }}>
            诊断信息
          </summary>
          <pre style={{ fontSize: "0.65rem", color: "#4a5f75", whiteSpace: "pre-wrap", wordBreak: "break-all" }}>
            {JSON.stringify(diagnostics, null, 2)}
          </pre>
        </details>
      )}
    </div>
  );
}

function SummaryField({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ marginBottom: "0.5rem" }}>
      <span style={{ color: "#6b7f95", fontSize: "0.75rem", fontWeight: 600 }}>{label}</span>
      <p style={{ color: "#c8d6e5", fontSize: "0.85rem", margin: "0.15rem 0 0 0", lineHeight: 1.6 }}>{value}</p>
    </div>
  );
}

function SummaryListField({ label, items }: { label: string; items: string[] }) {
  return (
    <div style={{ marginBottom: "0.5rem" }}>
      <span style={{ color: "#6b7f95", fontSize: "0.75rem", fontWeight: 600 }}>{label}</span>
      <ul style={{ color: "#c8d6e5", fontSize: "0.85rem", margin: "0.15rem 0 0 0", paddingLeft: "1.25rem", lineHeight: 1.6 }}>
        {items.map((item, i) => <li key={i}>{item}</li>)}
      </ul>
    </div>
  );
}

function StatusLabel({ status }: { status: string }) {
  const map: Record<string, { color: string; label: string }> = {
    imported: { color: "#f0ad4e", label: "已导入 (待解析)" },
    parsed: { color: "#5cb85c", label: "已解析" },
    error: { color: "#d9534f", label: "解析失败" },
  };
  const info = map[status] ?? { color: "#6b7f95", label: status };
  return <span style={{ color: info.color, fontWeight: 600 }}>{info.label}</span>;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatTime(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleDateString("zh-CN", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

const backButtonStyle: React.CSSProperties = {
  background: "rgba(255,255,255,0.08)",
  border: "1px solid rgba(255,255,255,0.1)",
  color: "#a0b4c8",
  borderRadius: 8,
  padding: "0.4rem 0.8rem",
  cursor: "pointer",
  fontSize: "0.85rem",
};

const summarizeButtonStyle: React.CSSProperties = {
  background: "#5a8f6c",
  border: "none",
  color: "#fff",
  borderRadius: 8,
  padding: "0.6rem 1.5rem",
  cursor: "pointer",
  fontSize: "0.95rem",
  fontWeight: 600,
};
