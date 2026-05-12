import { useEffect, useState } from "react";
import {
  apiClient,
  type ProjectDetailResponse,
  type ProjectDocumentEntry,
} from "../api/client";
import { getPersonaCopywritingPack } from "../features/pet/copywriting";

interface Props {
  projectId: string;
  onBack: () => void;
  onOpenDocument: (documentId: string, projectName: string) => void;
}

export function ProjectDetailPage({ projectId, onBack, onOpenDocument }: Props) {
  const copy = getPersonaCopywritingPack();
  const [data, setData] = useState<ProjectDetailResponse | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [errorMessage, setErrorMessage] = useState("");
  const [removing, setRemoving] = useState<string | null>(null);

  const load = async () => {
    try {
      setStatus("loading");
      const result = await apiClient.getProject(projectId);
      setData(result);
      setStatus("ready");
    } catch (err) {
      setStatus("error");
      setErrorMessage(err instanceof Error ? err.message : "加载项目失败");
    }
  };

  useEffect(() => {
    load();
  }, [projectId]);

  const handleRemove = async (documentId: string) => {
    setRemoving(documentId);
    try {
      await apiClient.removeDocumentFromProject(projectId, documentId);
      if (data) {
        setData({
          ...data,
          documents: data.documents.filter((d) => d.document_id !== documentId),
          project: {
            ...data.project,
            document_ids: data.project.document_ids.filter((id) => id !== documentId),
          },
        });
      }
    } catch (err) {
      // Silently handle — user can retry
    } finally {
      setRemoving(null);
    }
  };

  if (status === "loading") {
    return (
      <div style={{ textAlign: "center", padding: "3rem" }}>
        <div style={{ fontSize: "3rem", animation: "bounce 1s infinite" }}>🐧</div>
        <p style={{ color: "#6b7f95" }}>{copy.loadingMessage}</p>
      </div>
    );
  }

  if (status === "error" || !data) {
    return (
      <div style={{ textAlign: "center", padding: "3rem" }}>
        <p style={{ color: "#d9534f", marginBottom: "1rem" }}>{errorMessage || "加载失败"}</p>
        <button onClick={onBack} style={backButtonStyle}>← 返回项目列表</button>
      </div>
    );
  }

  const { project, documents } = data;

  return (
    <div style={{ width: "100%", maxWidth: 720, padding: "1.5rem", margin: "0 auto" }}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", gap: "1rem", marginBottom: "1.5rem" }}>
        <button onClick={onBack} style={backButtonStyle}>
          项目列表
        </button>
        <h2 style={{ fontSize: "1.3rem", color: "#c8d6e5", flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {project.name}
        </h2>
      </div>

      {/* Project meta */}
      <div style={{
        background: "rgba(255,255,255,0.05)",
        borderRadius: 12,
        padding: "1rem 1.25rem",
        marginBottom: "1rem",
      }}>
        {project.description && (
          <p style={{ color: "#a0b4c8", fontSize: "0.85rem", margin: "0 0 0.5rem 0" }}>
            {project.description}
          </p>
        )}
        <MetaRow label="论文数量" value={`${documents.length} 篇`} />
        <MetaRow label="创建时间" value={formatTime(project.created_at)} />
      </div>

      {/* Documents */}
      <div style={{
        background: "rgba(255,255,255,0.05)",
        borderRadius: 12,
        padding: "1rem 1.25rem",
      }}>
        <h3 style={{ color: "#a0b4c8", fontSize: "1rem", marginBottom: "0.75rem" }}>
          已归档论文 ({documents.length})
        </h3>

        {documents.length === 0 && (
          <p style={{ color: "#6b7f95", fontSize: "0.85rem", textAlign: "center", padding: "1rem 0" }}>
            项目中还没有论文。在文档详情页将论文添加到项目。
          </p>
        )}

        {documents.map((doc) => (
          <DocumentRow
            key={doc.document_id}
            doc={doc}
            projectName={project.name}
            onOpen={onOpenDocument}
            onRemove={handleRemove}
            removing={removing === doc.document_id}
          />
        ))}
      </div>
    </div>
  );
}

function DocumentRow({
  doc,
  projectName,
  onOpen,
  onRemove,
  removing,
}: {
  doc: ProjectDocumentEntry;
  projectName: string;
  onOpen: (id: string, projectName: string) => void;
  onRemove: (id: string) => void;
  removing: boolean;
}) {
  const isDeleted = doc.status === "unknown";

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: "0.5rem",
        padding: "0.6rem 0",
        borderBottom: "1px solid rgba(255,255,255,0.05)",
      }}
    >
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
          <span style={{ color: isDeleted ? "#6b7f95" : "#c8d6e5", fontSize: "0.85rem", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {doc.title || doc.file_name || doc.document_id}
          </span>
        </div>
        <div style={{ color: "#4a5f75", fontSize: "0.7rem", marginTop: "0.15rem" }}>
          {doc.status === "parsed" ? "已解析" : doc.status === "imported" ? "已导入" : doc.status}
          {doc.created_at && ` · ${formatTime(doc.created_at)}`}
        </div>
      </div>
      {!isDeleted && (
        <button
          onClick={() => onOpen(doc.document_id, projectName)}
          style={{
            background: "rgba(90,143,108,0.15)",
            border: "1px solid rgba(90,143,108,0.3)",
            color: "#5cb85c",
            borderRadius: 6,
            padding: "0.25rem 0.6rem",
            cursor: "pointer",
            fontSize: "0.75rem",
            whiteSpace: "nowrap",
          }}
        >
          查看
        </button>
      )}
      <button
        onClick={() => onRemove(doc.document_id)}
        disabled={removing}
        style={{
          background: "rgba(217,83,79,0.15)",
          border: "1px solid rgba(217,83,79,0.2)",
          color: "#d9534f",
          borderRadius: 6,
          padding: "0.25rem 0.6rem",
          cursor: removing ? "default" : "pointer",
          fontSize: "0.75rem",
          whiteSpace: "nowrap",
          opacity: removing ? 0.5 : 1,
        }}
      >
        {removing ? "..." : "移除"}
      </button>
    </div>
  );
}

function MetaRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div style={{ display: "flex", marginBottom: "0.3rem", fontSize: "0.85rem" }}>
      <span style={{ color: "#6b7f95", width: 100, flexShrink: 0 }}>{label}</span>
      <span style={{ color: "#c8d6e5" }}>{value}</span>
    </div>
  );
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
