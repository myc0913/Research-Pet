import { useEffect, useState } from "react";
import { apiClient, type Project } from "../api/client";
import { getPersonaCopywritingPack } from "../features/pet/copywriting";
import { PetAvatar } from "../features/pet/PetAvatar";

interface Props {
  onOpenProject: (id: string) => void;
  onBack: () => void;
}

export function ProjectListPage({ onOpenProject, onBack }: Props) {
  const copy = getPersonaCopywritingPack();
  const [projects, setProjects] = useState<Project[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [errorMessage, setErrorMessage] = useState("");
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [createError, setCreateError] = useState("");

  const loadProjects = async () => {
    try {
      setStatus("loading");
      const data = await apiClient.listProjects();
      setProjects(data.projects);
      setStatus("ready");
    } catch (err) {
      setStatus("error");
      setErrorMessage(err instanceof Error ? err.message : "加载项目列表失败");
    }
  };

  useEffect(() => {
    loadProjects();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;

    setCreating(true);
    setCreateError("");
    try {
      await apiClient.createProject({
        name: newName.trim(),
        description: newDesc.trim(),
      });
      setNewName("");
      setNewDesc("");
      await loadProjects();
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : "创建项目失败");
    } finally {
      setCreating(false);
    }
  };

  return (
    <div style={{ width: "100%", maxWidth: 720, padding: "1.5rem", margin: "0 auto" }}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", gap: "1rem", marginBottom: "1.5rem" }}>
        <button onClick={onBack} style={backButtonStyle}>
          首页
        </button>
        <h2 style={{ fontSize: "1.3rem", color: "#c8d6e5", flex: 1 }}>
          项目
        </h2>
      </div>

      {/* Create project form */}
      <div style={{
        background: "rgba(255,255,255,0.05)",
        borderRadius: 12,
        padding: "1rem 1.25rem",
        marginBottom: "1rem",
      }}>
        <form onSubmit={handleCreate}>
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="新项目名称..."
            style={{
              width: "100%",
              background: "rgba(0,0,0,0.2)",
              border: "1px solid rgba(255,255,255,0.1)",
              borderRadius: 8,
              padding: "0.6rem 0.8rem",
              color: "#c8d6e5",
              fontSize: "0.85rem",
              outline: "none",
              marginBottom: "0.5rem",
            }}
          />
          <input
            type="text"
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
            placeholder="描述 (选填)..."
            style={{
              width: "100%",
              background: "rgba(0,0,0,0.2)",
              border: "1px solid rgba(255,255,255,0.1)",
              borderRadius: 8,
              padding: "0.6rem 0.8rem",
              color: "#c8d6e5",
              fontSize: "0.85rem",
              outline: "none",
              marginBottom: "0.5rem",
            }}
          />
          <button
            type="submit"
            disabled={creating || !newName.trim()}
            style={{
              background: "#5a8f6c",
              border: "none",
              color: "#fff",
              borderRadius: 8,
              padding: "0.5rem 1.2rem",
              cursor: creating ? "default" : "pointer",
              fontSize: "0.85rem",
              fontWeight: 600,
              opacity: creating || !newName.trim() ? 0.5 : 1,
            }}
          >
            {creating ? "创建中..." : "创建项目"}
          </button>
        </form>
        {createError && (
          <p style={{ color: "#d9534f", fontSize: "0.8rem", marginTop: "0.5rem" }}>{createError}</p>
        )}
      </div>

      {/* Loading */}
      {status === "loading" && (
        <div style={{ textAlign: "center", padding: "2rem" }}>
          <PetAvatar state="loading" size={40} layout="row-centered" />
          <p style={{ color: "#6b7f95" }}>{copy.loadingMessage}</p>
        </div>
      )}

      {/* Error */}
      {status === "error" && (
        <div style={{ textAlign: "center", padding: "2rem" }}>
          <p style={{ color: "#d9534f", marginBottom: "0.75rem" }}>{errorMessage}</p>
          <button onClick={loadProjects} style={backButtonStyle}>重试</button>
        </div>
      )}

      {/* Project list */}
      {status === "ready" && projects.length === 0 && (
        <div style={{ textAlign: "center", padding: "2rem", color: "#6b7f95" }}>
          <p>还没有项目。在上面创建一个吧！</p>
        </div>
      )}

      {status === "ready" && projects.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
          {projects.map((p) => (
            <div
              key={p.project_id}
              onClick={() => onOpenProject(p.project_id)}
              style={{
                background: "rgba(255,255,255,0.05)",
                borderRadius: 12,
                padding: "1rem 1.25rem",
                cursor: "pointer",
                transition: "background 0.15s",
              }}
              onMouseEnter={(e) => {
                (e.currentTarget as HTMLDivElement).style.background = "rgba(255,255,255,0.08)";
              }}
              onMouseLeave={(e) => {
                (e.currentTarget as HTMLDivElement).style.background = "rgba(255,255,255,0.05)";
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ color: "#c8d6e5", fontWeight: 600, fontSize: "0.95rem" }}>
                  {p.name}
                </span>
                <span style={{ color: "#4a5f75", fontSize: "0.75rem" }}>
                  {p.document_ids.length} 篇论文
                </span>
              </div>
              {p.description && (
                <p style={{ color: "#6b7f95", fontSize: "0.8rem", margin: "0.25rem 0 0 0" }}>
                  {p.description}
                </p>
              )}
              <div style={{ color: "#4a5f75", fontSize: "0.7rem", marginTop: "0.3rem" }}>
                {formatTime(p.created_at)}
              </div>
            </div>
          ))}
        </div>
      )}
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
