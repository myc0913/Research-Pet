import { useEffect, useState } from "react";
import { apiClient } from "../api/client";
import { getBackendStatusMood, type PetState } from "../features/pet/PetState";
import { APP_CONFIG } from "../config/app";
import { getPersonaCopywritingPack } from "../features/pet/copywriting";
import { PetPanel } from "../features/pet/PetPanel";
import type { TaskState } from "../features/pet/PetStateDisplay";

type Status = "checking" | "live" | "ready" | "not_ready" | "error";

interface HomePetPageProps {
  onEnterLibrary: () => void;
  onEnterSettings: () => void;
  onEnterProjects: () => void;
}

function moodToTaskState(mood: PetState["mood"]): TaskState {
  switch (mood) {
    case "loading": return "loading";
    case "happy": return "done";
    case "warning": return "warning";
    case "error": return "error";
    default: return "idle";
  }
}

export function HomePetPage({ onEnterLibrary, onEnterSettings, onEnterProjects }: HomePetPageProps) {
  const copy = getPersonaCopywritingPack();
  const [status, setStatus] = useState<Status>("checking");
  const [petState, setPetState] = useState<PetState>({
    mood: "loading",
    message: copy.loadingMessage,
  });

  useEffect(() => {
    let cancelled = false;

    async function checkBackend() {
      try {
        const live = await apiClient.getHealthLive();
        if (cancelled) return;

        if (live.status !== "ok") {
          setStatus("error");
          setPetState({ mood: "error", message: "后端返回了异常状态。" });
          return;
        }

        setStatus("live");

        const ready = await apiClient.getHealthReady();
        if (cancelled) return;

        if (ready.status === "ready") {
          setStatus("ready");
        } else if (ready.status === "not_ready") {
          setStatus("not_ready");
        }

        setPetState(
          getBackendStatusMood(
            live.status === "ok",
            ready.status === "ready",
            copy,
          )
        );
      } catch (err) {
        if (cancelled) return;
        setStatus("error");
        setPetState(
          getBackendStatusMood(false, false, copy)
        );
      }
    }

    checkBackend();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div style={{
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      padding: "1.5rem",
      minHeight: "100%",
    }}>
      <div style={{
        width: "100%",
        maxWidth: 360,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
      }}>
        <PetPanel state={moodToTaskState(petState.mood)} title={APP_CONFIG.displayName}>
        {status === "ready" && (
          <div>
            <button
              onClick={onEnterLibrary}
              style={{
                background: "#5a8f6c",
                border: "none",
                color: "#fff",
                borderRadius: 10,
                padding: "0.6rem 2rem",
                cursor: "pointer",
                fontSize: "1rem",
                fontWeight: 600,
              }}
            >
              📄 进入文档库
            </button>
            <div style={{ marginTop: "0.75rem", display: "flex", justifyContent: "center", gap: "0.75rem", flexWrap: "wrap" }}>
              <button
                onClick={onEnterProjects}
                style={{
                  background: "rgba(90,143,108,0.15)",
                  border: "1px solid rgba(90,143,108,0.3)",
                  color: "#5cb85c",
                  borderRadius: 10,
                  padding: "0.5rem 1.5rem",
                  cursor: "pointer",
                  fontSize: "0.9rem",
                }}
              >
                项目
              </button>
              <button
                onClick={onEnterSettings}
                style={{
                  background: "rgba(255,255,255,0.08)",
                  border: "1px solid rgba(255,255,255,0.1)",
                  color: "#a0b4c8",
                  borderRadius: 10,
                  padding: "0.5rem 1.5rem",
                  cursor: "pointer",
                  fontSize: "0.9rem",
                }}
              >
                ⚙ AI 服务配置
              </button>
            </div>
          </div>
        )}
      </PetPanel>
      </div>

      <div
        style={{
          marginTop: "1.5rem",
          padding: "0.75rem 1.5rem",
          borderRadius: 12,
          background: "rgba(255,255,255,0.05)",
          display: "inline-block",
          textAlign: "left",
          fontSize: "0.8rem",
          color: "#6b7f95",
        }}
      >
        <div>
          后端状态:{" "}
          <StatusBadge status={status} />
        </div>
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: Status }) {
  const colorMap: Record<Status, string> = {
    checking: "#f0ad4e",
    live: "#5bc0de",
    ready: "#5cb85c",
    not_ready: "#f0ad4e",
    error: "#d9534f",
  };
  const labelMap: Record<Status, string> = {
    checking: "检查中...",
    live: "已在线",
    ready: "就绪",
    not_ready: "部分就绪",
    error: "连接失败",
  };
  return (
    <span style={{ color: colorMap[status], fontWeight: 600 }}>
      {labelMap[status]}
    </span>
  );
}
