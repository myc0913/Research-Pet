import { useEffect, useRef, useState } from "react";
import { apiClient, type DocumentListItem } from "../api/client";
import { getPersonaCopywritingPack } from "../features/pet/copywriting";

interface Props {
  onSelectDocument: (id: string) => void;
  onBackToHome: () => void;
}

export function DocumentLibraryPage({ onSelectDocument, onBackToHome }: Props) {
  const copy = getPersonaCopywritingPack();
  const [documents, setDocuments] = useState<DocumentListItem[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [errorMessage, setErrorMessage] = useState("");
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadDocuments = async () => {
    try {
      setStatus("loading");
      const data = await apiClient.listDocuments();
      setDocuments(data.documents);
      setStatus("ready");
    } catch (err) {
      setStatus("error");
      setErrorMessage(err instanceof Error ? err.message : "加载文档列表失败");
    }
  };

  useEffect(() => {
    loadDocuments();
  }, []);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImporting(true);
    setImportError("");
    try {
      await apiClient.importAndParse(file);
      await loadDocuments();
    } catch (err) {
      setImportError(err instanceof Error ? err.message : "导入失败");
    } finally {
      setImporting(false);
      // Reset input so same file can be imported again
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleDelete = async (id: string, title: string) => {
    // Simple confirmation in lieu of a modal
    if (!window.confirm(`确定要删除 "${title}" 吗？此操作不可撤销。`)) return;
    try {
      await apiClient.deleteDocument(id);
      setDocuments((prev) => prev.filter((d) => d.document_id !== id));
    } catch (err) {
      // Keep it simple: let the user retry
    }
  };

  return (
    <div style={{ width: "100%", maxWidth: 800, padding: "1.5rem", margin: "0 auto" }}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", gap: "1rem", marginBottom: "1.5rem" }}>
        <button onClick={onBackToHome} style={backButtonStyle}>
          ← 首页
        </button>
        <h2 style={{ fontSize: "1.5rem", color: "#c8d6e5", flex: 1 }}>文档库</h2>
        <button
          onClick={() => fileInputRef.current?.click()}
          disabled={importing}
          style={importButtonStyle}
        >
          {importing ? "导入中..." : "导入 PDF"}
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,application/pdf"
          style={{ display: "none" }}
          onChange={handleFileSelect}
        />
      </div>

      {importError && (
        <div style={errorBannerStyle}>
          <span>导入失败: {importError}</span>
        </div>
      )}

      {/* Empty state */}
      {status === "ready" && documents.length === 0 && (
        <EmptyState onImport={() => fileInputRef.current?.click()} />
      )}

      {/* Error state */}
      {status === "error" && (
        <div style={{ textAlign: "center", padding: "3rem 1rem" }}>
          <div style={{ fontSize: "3rem", marginBottom: "1rem" }}>🐧</div>
          <p style={{ color: "#d9534f", marginBottom: "0.5rem" }}>{copy.assistantName}连不上后端了...</p>
          <p style={{ color: "#6b7f95", fontSize: "0.85rem", marginBottom: "1rem" }}>
            {errorMessage}
          </p>
          <button onClick={loadDocuments} style={retryButtonStyle}>
            重试
          </button>
        </div>
      )}

      {/* Loading state */}
      {status === "loading" && (
        <div style={{ textAlign: "center", padding: "3rem 1rem" }}>
          <div style={{ fontSize: "3rem", animation: "bounce 1s infinite" }}>🐧</div>
          <p style={{ color: "#6b7f95" }}>{copy.loadingMessage}</p>
        </div>
      )}

      {/* Document list */}
      {status === "ready" && documents.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
          {documents.map((doc) => (
            <DocumentCard
              key={doc.document_id}
              doc={doc}
              onClick={() => onSelectDocument(doc.document_id)}
              onDelete={() => handleDelete(doc.document_id, doc.title)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function EmptyState({ onImport }: { onImport: () => void }) {
  return (
    <div style={{ textAlign: "center", padding: "3rem 1rem" }}>
      <div style={{ fontSize: "4rem", marginBottom: "1rem" }}>📄</div>
      <p style={{ color: "#c8d6e5", fontSize: "1.1rem", marginBottom: "0.5rem" }}>
        还没有文档
      </p>
      <p style={{ color: "#6b7f95", marginBottom: "1.5rem", fontSize: "0.9rem" }}>
        导入一篇 PDF 论文开始阅读吧
      </p>
      <button onClick={onImport} style={importPromptButtonStyle}>
        导入 PDF
      </button>
    </div>
  );
}

function DocumentCard({
  doc,
  onClick,
  onDelete,
}: {
  doc: DocumentListItem;
  onClick: () => void;
  onDelete: () => void;
}) {
  return (
    <div
      style={{
        background: "rgba(255,255,255,0.06)",
        borderRadius: 12,
        padding: "1rem 1.25rem",
        cursor: "pointer",
        display: "flex",
        alignItems: "center",
        gap: "1rem",
        transition: "background 0.15s",
      }}
      onMouseEnter={(e) => (e.currentTarget.style.background = "rgba(255,255,255,0.1)")}
      onMouseLeave={(e) => (e.currentTarget.style.background = "rgba(255,255,255,0.06)")}
      onClick={onClick}
    >
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ color: "#c8d6e5", fontWeight: 600, marginBottom: "0.25rem", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {doc.title}
        </div>
        <div style={{ fontSize: "0.8rem", color: "#6b7f95" }}>
          {doc.page_count > 0 && `${doc.page_count} 页 · `}
          {formatFileSize(doc.file_size)} · {formatTime(doc.created_at)}
        </div>
      </div>
      <StatusBadge status={doc.status} />
      <button
        onClick={(e) => {
          e.stopPropagation();
          onDelete();
        }}
        style={{
          background: "transparent",
          border: "none",
          color: "#6b7f95",
          cursor: "pointer",
          fontSize: "0.85rem",
          padding: "0.25rem 0.5rem",
        }}
        title="删除"
      >
        ✕
      </button>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { color: string; label: string }> = {
    imported: { color: "#f0ad4e", label: "已导入" },
    parsed: { color: "#5cb85c", label: "已解析" },
    error: { color: "#d9534f", label: "错误" },
  };
  const info = map[status] ?? { color: "#6b7f95", label: status };
  return (
    <span
      style={{
        color: info.color,
        fontSize: "0.75rem",
        fontWeight: 600,
        padding: "0.15rem 0.5rem",
        background: "rgba(255,255,255,0.05)",
        borderRadius: 8,
      }}
    >
      {info.label}
    </span>
  );
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatTime(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleDateString("zh-CN", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
  } catch {
    return iso;
  }
}

// Inline styles

const backButtonStyle: React.CSSProperties = {
  background: "rgba(255,255,255,0.08)",
  border: "1px solid rgba(255,255,255,0.1)",
  color: "#a0b4c8",
  borderRadius: 8,
  padding: "0.4rem 0.8rem",
  cursor: "pointer",
  fontSize: "0.85rem",
};

const importButtonStyle: React.CSSProperties = {
  background: "#5a8f6c",
  border: "none",
  color: "#fff",
  borderRadius: 8,
  padding: "0.4rem 1rem",
  cursor: "pointer",
  fontSize: "0.9rem",
  fontWeight: 600,
};

const retryButtonStyle: React.CSSProperties = {
  background: "rgba(255,255,255,0.1)",
  border: "1px solid rgba(255,255,255,0.15)",
  color: "#a0b4c8",
  borderRadius: 8,
  padding: "0.4rem 1.2rem",
  cursor: "pointer",
  fontSize: "0.9rem",
};

const importPromptButtonStyle: React.CSSProperties = {
  background: "#5a8f6c",
  border: "none",
  color: "#fff",
  borderRadius: 8,
  padding: "0.5rem 1.5rem",
  cursor: "pointer",
  fontSize: "0.95rem",
  fontWeight: 600,
};

const errorBannerStyle: React.CSSProperties = {
  background: "rgba(217,83,79,0.15)",
  border: "1px solid rgba(217,83,79,0.3)",
  borderRadius: 8,
  padding: "0.75rem 1rem",
  marginBottom: "1rem",
  color: "#d9534f",
  fontSize: "0.85rem",
};
