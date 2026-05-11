import { useEffect, useState } from "react";
import { apiClient, type DocumentDetailResponse } from "../api/client";

interface Props {
  documentId: string;
  onBack: () => void;
}

export function DocumentDetailPage({ documentId, onBack }: Props) {
  const [doc, setDoc] = useState<DocumentDetailResponse | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [errorMessage, setErrorMessage] = useState("");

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
