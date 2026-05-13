import { useCallback, useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { apiClient, type DocumentListItem } from "../api/client";
import { computeFileSha256 } from "../api/fileUtils";
import { PetPanel } from "../features/pet/PetPanel";
import { usePetTaskState } from "../features/pet/usePetTaskState";
import {
  getPendingDrop,
  clearPendingDrop,
  subscribePendingDrop,
} from "../features/pet/petTaskState";

interface Props {
  onSelectDocument: (id: string) => void;
  onBackToHome: () => void;
}

type DuplicateAction = "open_existing" | "force_import";

interface DuplicateDecision {
  sha256: string;
  file_name: string;
  existing_doc_id: string;
  existing_title: string;
  file: File;
}

export function DocumentLibraryPage({ onSelectDocument, onBackToHome }: Props) {
  const { publishState } = usePetTaskState();
  const [documents, setDocuments] = useState<DocumentListItem[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [errorMessage, setErrorMessage] = useState("");
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState("");
  const [dropMessage, setDropMessage] = useState("");
  const [duplicateDecision, setDuplicateDecision] = useState<DuplicateDecision | null>(null);
  const [preflightActive, setPreflightActive] = useState(false);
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

  // ── Phase 5-C2.1: Shared import handler with duplicate preflight ──

  const executeImport = useCallback(
    async (file: File) => {
      setImporting(true);
      setImportError("");
      setDropMessage("");
      publishState("importing", "import");
      try {
        await apiClient.importAndParse(file);
        await loadDocuments();
        publishState("done", "import", { temporary: true });
      } catch (err) {
        setImportError(err instanceof Error ? err.message : "导入失败");
        publishState("error", "import", { temporary: true });
      } finally {
        setImporting(false);
      }
    },
    [publishState],
  );

  /** Shared preflight entry point for both manual and drop-to-pet paths. */
  const startImportFlow = useCallback(
    async (file: File, source: "manual" | "mini_pet_drop") => {
      setImportError("");
      setDuplicateDecision(null);

      if (source === "mini_pet_drop") {
        setDropMessage("已从桌面宠物接收 PDF，正在检查…");
      }

      setPreflightActive(true);
      try {
        // Compute SHA256 client-side
        const sha256 = await computeFileSha256(file);

        // Check against existing documents (by matching file_size first, then detail)
        const list = await apiClient.listDocuments();
        const candidates = list.documents.filter(
          (d) => d.file_size === file.size,
        );

        for (const candidate of candidates) {
          try {
            const detail = await apiClient.getDocument(candidate.document_id);
            if (detail.file_sha256 === sha256) {
              // Exact duplicate found — show decision UI
              setDuplicateDecision({
                sha256,
                file_name: file.name,
                existing_doc_id: detail.document_id,
                existing_title: detail.title,
                file,
              });
              setPreflightActive(false);
              publishState("warning", "import", {
                temporary: true,
                reason: "检测到重复文档",
              });
              return;
            }
          } catch {
            // Skip documents that fail to load detail
          }
        }

        // No duplicate found — proceed with import
        if (source === "mini_pet_drop") {
          setDropMessage("已从桌面宠物接收 PDF，正在导入…");
        }
        await executeImport(file);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setImportError(`导入检查失败: ${msg}`);
        publishState("error", "import", { temporary: true });
      } finally {
        setPreflightActive(false);
      }
    },
    [executeImport, publishState],
  );

  const handleDuplicateAction = useCallback(
    async (action: DuplicateAction) => {
      if (!duplicateDecision) return;

      if (action === "open_existing") {
        setDuplicateDecision(null);
        publishState("done", "import", { temporary: true });
        onSelectDocument(duplicateDecision.existing_doc_id);
        return;
      }

      if (action === "force_import") {
        const file = duplicateDecision.file;
        setDuplicateDecision(null);
        setDropMessage("正在强制导入重复文档…");
        await executeImport(file);
        return;
      }
    },
    [duplicateDecision, executeImport, publishState, onSelectDocument],
  );

  const cancelDuplicate = useCallback(() => {
    setDuplicateDecision(null);
    setDropMessage("");
    publishState("idle", "import");
  }, [publishState]);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await startImportFlow(file, "manual");
    // Reset input so same file can be imported again
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  // ── Phase 5-C2: Pending drop detection (drop-to-pet import) ──────

  const processPendingDrop = useCallback(async () => {
    const pending = getPendingDrop();
    if (!pending) return;

    clearPendingDrop();

    try {
      // Consume the staged PDF from Rust managed state
      const payload = await invoke("consume_staged_pdf");
      if (!payload) {
        // No staged PDF — may have been consumed already
        return;
      }

      const { file_name, data_base64 } = payload as {
        file_name: string;
        file_size: number;
        data_base64: string;
      };

      if (!data_base64 || !file_name) return;

      // Convert base64 to File
      const byteChars = atob(data_base64);
      const byteNumbers = new Array(byteChars.length);
      for (let i = 0; i < byteChars.length; i++) {
        byteNumbers[i] = byteChars.charCodeAt(i);
      }
      const byteArray = new Uint8Array(byteNumbers);
      const blob = new Blob([byteArray], { type: "application/pdf" });
      const file = new File([blob], file_name, { type: "application/pdf" });

      await startImportFlow(file, "mini_pet_drop");
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg) {
        setImportError(`从桌面宠物导入失败: ${msg}`);
      }
      publishState("error", "import", { temporary: true });
    }
  }, [startImportFlow, publishState]);

  useEffect(() => {
    // Check on mount
    processPendingDrop();

    // Listen for cross-window pending drop notifications
    const unsubscribe = subscribePendingDrop((snapshot) => {
      if (snapshot) {
        processPendingDrop();
      }
    });

    return unsubscribe;
  }, [processPendingDrop]);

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

      {dropMessage && (
        <div style={dropMessageBannerStyle}>
          <span>{dropMessage}</span>
        </div>
      )}

      {preflightActive && !dropMessage && (
        <div style={dropMessageBannerStyle}>
          <span>正在检查重复文档…</span>
        </div>
      )}

      {duplicateDecision && (
        <div style={duplicatePanelStyle}>
          <div style={{ marginBottom: "0.5rem", fontWeight: 600, color: "#f0ad4e" }}>
            检测到重复文档
          </div>
          <div style={{ color: "#c8d6e5", marginBottom: "0.25rem", fontSize: "0.85rem" }}>
            文件 <strong>{duplicateDecision.file_name}</strong> 已经导入过。
          </div>
          <div style={{ color: "#6b7f95", marginBottom: "0.75rem", fontSize: "0.8rem" }}>
            已存在: {duplicateDecision.existing_title}
          </div>
          <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
            <button
              onClick={() => handleDuplicateAction("open_existing")}
              style={duplicateOpenButtonStyle}
            >
              打开已有文档
            </button>
            <button
              onClick={() => handleDuplicateAction("force_import")}
              style={duplicateForceButtonStyle}
            >
              仍然导入
            </button>
            <button
              onClick={cancelDuplicate}
              style={duplicateCancelButtonStyle}
            >
              取消
            </button>
          </div>
        </div>
      )}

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
        <div style={{ textAlign: "center" }}>
          <PetPanel state="error" compact />
          <p style={{ color: "#d9534f", fontSize: "0.85rem", marginBottom: "1rem" }}>
            {errorMessage}
          </p>
          <button onClick={loadDocuments} style={retryButtonStyle}>
            重试
          </button>
        </div>
      )}

      {/* Loading state */}
      {status === "loading" && (
        <PetPanel state="loading" compact />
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

const dropMessageBannerStyle: React.CSSProperties = {
  background: "rgba(90,143,108,0.15)",
  border: "1px solid rgba(90,143,108,0.3)",
  borderRadius: 8,
  padding: "0.75rem 1rem",
  marginBottom: "1rem",
  color: "#5a8f6c",
  fontSize: "0.85rem",
};

const duplicatePanelStyle: React.CSSProperties = {
  background: "rgba(240,173,78,0.1)",
  border: "1px solid rgba(240,173,78,0.3)",
  borderRadius: 8,
  padding: "0.75rem 1rem",
  marginBottom: "1rem",
};

const duplicateOpenButtonStyle: React.CSSProperties = {
  background: "#5a8f6c",
  border: "none",
  color: "#fff",
  borderRadius: 6,
  padding: "0.35rem 0.75rem",
  cursor: "pointer",
  fontSize: "0.85rem",
  fontWeight: 600,
};

const duplicateForceButtonStyle: React.CSSProperties = {
  background: "rgba(240,173,78,0.25)",
  border: "1px solid rgba(240,173,78,0.4)",
  color: "#f0ad4e",
  borderRadius: 6,
  padding: "0.35rem 0.75rem",
  cursor: "pointer",
  fontSize: "0.85rem",
};

const duplicateCancelButtonStyle: React.CSSProperties = {
  background: "rgba(255,255,255,0.05)",
  border: "1px solid rgba(255,255,255,0.1)",
  color: "#6b7f95",
  borderRadius: 6,
  padding: "0.35rem 0.75rem",
  cursor: "pointer",
  fontSize: "0.85rem",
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
