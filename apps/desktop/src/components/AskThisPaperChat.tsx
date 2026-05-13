import { useState } from "react";
import {
  apiClient,
  type AskRequest,
  type AskResponse,
  type CitedChunk,
  type ProviderProfile,
} from "../api/client";
import { getSecureKeyValue } from "../api/secureKeyStore";
import { getPersonaCopywritingPack } from "../features/pet/copywriting";
import { usePetTaskState } from "../features/pet/usePetTaskState";
import { PetAvatar } from "../features/pet/PetAvatar";

interface Props {
  documentId: string;
  defaultProfile: ProviderProfile | null;
  hasKey: boolean;
  onGoToSettings: () => void;
}

type ChatState =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "answer"; response: AskResponse }
  | { kind: "insufficient"; response: AskResponse }
  | { kind: "error"; message: string };

export function AskThisPaperChat({
  documentId,
  defaultProfile,
  hasKey,
  onGoToSettings,
}: Props) {
  const copy = getPersonaCopywritingPack();
  const { publishState } = usePetTaskState();
  const [question, setQuestion] = useState("");
  const [state, setState] = useState<ChatState>({ kind: "idle" });

  const canAsk = defaultProfile && hasKey && question.trim().length > 0;

  const handleAsk = async () => {
    if (!defaultProfile || !question.trim()) return;

    setState({ kind: "loading" });
    publishState("thinking", "ask_paper", { documentId });

    try {
      const key = await getSecureKeyValue(defaultProfile.profile_id);
      if (!key) {
        setState({
          kind: "error",
          message: "未找到 API Key，请在 AI 服务配置中保存 API Key。",
        });
        publishState("error", "ask_paper", { documentId, temporary: true });
        return;
      }

      const req: AskRequest = {
        question: question.trim(),
        provider_name: defaultProfile.provider,
        model: defaultProfile.model,
        base_url: defaultProfile.base_url,
        api_key: key,
      };

      const resp = await apiClient.askDocument(documentId, req);

      if (resp.answer_status === "answered") {
        setState({ kind: "answer", response: resp });
        publishState("done", "ask_paper", { documentId, temporary: true });
      } else if (resp.answer_status === "insufficient_evidence") {
        setState({ kind: "insufficient", response: resp });
        publishState("warning", "ask_paper", { documentId, temporary: true });
      } else {
        setState({
          kind: "error",
          message: resp.user_message || "回答生成失败。",
        });
        publishState("error", "ask_paper", { documentId, temporary: true });
      }
    } catch (err) {
      setState({
        kind: "error",
        message: err instanceof Error ? err.message : "请求失败",
      });
      publishState("error", "ask_paper", { documentId, temporary: true });
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleAsk();
    }
  };

  return (
    <div style={{ marginTop: "1.5rem" }}>
      {/* Section header */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "0.5rem",
          marginBottom: "0.75rem",
        }}
      >
        <span style={{ fontSize: "1.1rem" }}>💬</span>
        <h3 style={{ color: "#a0b4c8", fontSize: "1rem", margin: 0 }}>
          提问这篇论文
        </h3>
        <span
          style={{
            color: "#4a5f75",
            fontSize: "0.7rem",
            background: "rgba(255,255,255,0.05)",
            borderRadius: 4,
            padding: "0.15rem 0.5rem",
          }}
        >
          基于当前论文内容回答
        </span>
      </div>

      {/* No profile */}
      {!defaultProfile && (
        <NoConfigBox
          message="尚未配置 AI 服务。请先设置 API 服务商和密钥。"
          buttonLabel="前往配置 AI 服务"
          onAction={onGoToSettings}
        />
      )}

      {/* Profile but no key */}
      {defaultProfile && !hasKey && (
        <NoConfigBox
          message={`检测到默认配置「${defaultProfile.name}」，但尚未保存 API Key。`}
          buttonLabel="前往保存 API Key"
          onAction={onGoToSettings}
        />
      )}

      {/* Chat input */}
      {defaultProfile && hasKey && (
        <div
          style={{
            background: "rgba(255,255,255,0.05)",
            borderRadius: 12,
            padding: "1rem",
          }}
        >
          <div style={{ display: "flex", gap: "0.5rem" }}>
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={`输入你的问题，${copy.assistantName}会从论文中寻找答案…`}
              disabled={state.kind === "loading"}
              style={{
                flex: 1,
                background: "rgba(0,0,0,0.2)",
                border: "1px solid rgba(255,255,255,0.1)",
                borderRadius: 8,
                padding: "0.6rem 0.8rem",
                color: "#c8d6e5",
                fontSize: "0.85rem",
                outline: "none",
              }}
            />
            <button
              onClick={handleAsk}
              disabled={!canAsk || state.kind === "loading"}
              style={{
                ...askButtonStyle,
                opacity: canAsk && state.kind !== "loading" ? 1 : 0.5,
                cursor:
                  canAsk && state.kind !== "loading" ? "pointer" : "default",
              }}
            >
              提问
            </button>
          </div>
          <div
            style={{
              color: "#4a5f75",
              fontSize: "0.65rem",
              marginTop: "0.4rem",
            }}
          >
            使用 {defaultProfile.name} · {defaultProfile.provider} ·{" "}
            {defaultProfile.model}
          </div>
        </div>
      )}

      {/* Loading */}
      {state.kind === "loading" && (
        <div
          style={{
            background: "rgba(255,255,255,0.05)",
            borderRadius: 12,
            padding: "1.5rem",
            marginTop: "0.75rem",
            textAlign: "center",
          }}
        >
          <PetAvatar state="thinking" size={40} layout="row-centered" />
          <p style={{ color: "#6b7f95", marginTop: "0.5rem" }}>
            {copy.thinkingMessage}
          </p>
        </div>
      )}

      {/* Answer */}
      {state.kind === "answer" && (
        <AnswerDisplay
          response={state.response}
          onAskAnother={() => {
            setQuestion("");
            setState({ kind: "idle" });
          }}
        />
      )}

      {/* Insufficient evidence */}
      {state.kind === "insufficient" && (
        <InsufficientEvidenceDisplay
          response={state.response}
          onAskAnother={() => {
            setQuestion("");
            setState({ kind: "idle" });
          }}
        />
      )}

      {/* Error */}
      {state.kind === "error" && (
        <div
          style={{
            marginTop: "0.75rem",
            padding: "0.75rem",
            borderRadius: 8,
            background: "rgba(217,83,79,0.12)",
            border: "1px solid rgba(217,83,79,0.3)",
            color: "#d9534f",
            fontSize: "0.85rem",
          }}
        >
          <div style={{ marginBottom: "0.5rem" }}>{state.message}</div>
          {state.message.includes("API Key") && (
            <button
              onClick={onGoToSettings}
              style={{
                background: "none",
                border: "none",
                color: "#5a8f6c",
                cursor: "pointer",
                fontSize: "0.85rem",
                textDecoration: "underline",
              }}
            >
              前往配置 API Key →
            </button>
          )}
          <button
            onClick={() => setState({ kind: "idle" })}
            style={{
              background: "none",
              border: "none",
              color: "#a0b4c8",
              cursor: "pointer",
              fontSize: "0.8rem",
              textDecoration: "underline",
              marginLeft: "1rem",
            }}
          >
            重试
          </button>
        </div>
      )}
    </div>
  );
}

function NoConfigBox({
  message,
  buttonLabel,
  onAction,
}: {
  message: string;
  buttonLabel: string;
  onAction: () => void;
}) {
  return (
    <div
      style={{
        background: "rgba(255,255,255,0.05)",
        borderRadius: 12,
        padding: "1.25rem",
        textAlign: "center",
      }}
    >
      <p style={{ color: "#a0b4c8", marginBottom: "0.75rem", fontSize: "0.85rem" }}>
        {message}
      </p>
      <button onClick={onAction} style={settingsButtonStyle}>
        {buttonLabel}
      </button>
    </div>
  );
}

function AnswerDisplay({
  response,
  onAskAnother,
}: {
  response: AskResponse;
  onAskAnother: () => void;
}) {
  return (
    <div
      style={{
        background: "rgba(90,143,108,0.08)",
        border: "1px solid rgba(90,143,108,0.2)",
        borderRadius: 12,
        padding: "1rem 1.25rem",
        marginTop: "0.75rem",
      }}
    >
      {/* Pet message */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "0.5rem",
          marginBottom: "0.75rem",
        }}
      >
        <PetAvatar state="done" size={22} layout="inline-tight" />
        <span style={{ color: "#5cb85c", fontSize: "0.85rem", fontStyle: "italic" }}>
          {response.pet_message}
        </span>
      </div>

      {/* Answer text */}
      <div
        style={{
          color: "#c8d6e5",
          fontSize: "0.9rem",
          lineHeight: 1.8,
          whiteSpace: "pre-wrap",
          wordBreak: "break-word",
        }}
      >
        {response.answer}
      </div>

      {/* Evidence refs */}
      {response.cited_chunks.length > 0 && (
        <div style={{ marginTop: "1rem" }}>
          <div
            style={{
              color: "#6b7f95",
              fontSize: "0.75rem",
              fontWeight: 600,
              marginBottom: "0.5rem",
            }}
          >
            引用来源 ({response.cited_chunks.length})
          </div>
          {response.cited_chunks.map((chunk, i) => (
            <CitedChunkCard key={chunk.evidence_id} chunk={chunk} index={i} />
          ))}
        </div>
      )}

      {/* Status tag */}
      <div
        style={{
          marginTop: "0.75rem",
          display: "flex",
          alignItems: "center",
          gap: "0.5rem",
        }}
      >
        <span
          style={{
            color: "#5cb85c",
            fontSize: "0.7rem",
            background: "rgba(92,184,92,0.15)",
            borderRadius: 4,
            padding: "0.15rem 0.5rem",
          }}
        >
          基于论文内容
        </span>
        <button
          onClick={onAskAnother}
          style={{
            background: "none",
            border: "none",
            color: "#a0b4c8",
            cursor: "pointer",
            fontSize: "0.8rem",
            textDecoration: "underline",
          }}
        >
          继续提问
        </button>
      </div>
    </div>
  );
}

function InsufficientEvidenceDisplay({
  response,
  onAskAnother,
}: {
  response: AskResponse;
  onAskAnother: () => void;
}) {
  return (
    <div
      style={{
        background: "rgba(240,173,78,0.08)",
        border: "1px solid rgba(240,173,78,0.2)",
        borderRadius: 12,
        padding: "1rem 1.25rem",
        marginTop: "0.75rem",
      }}
    >
      {/* Pet message */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "0.5rem",
          marginBottom: "0.75rem",
        }}
      >
        <PetAvatar state="warning" size={22} layout="inline-tight" />
        <span style={{ color: "#f0ad4e", fontSize: "0.85rem", fontStyle: "italic" }}>
          {response.pet_message}
        </span>
      </div>

      {/* Answer (may still contain useful info) */}
      {response.answer && (
        <div
          style={{
            color: "#c8d6e5",
            fontSize: "0.9rem",
            lineHeight: 1.8,
            whiteSpace: "pre-wrap",
            wordBreak: "break-word",
            opacity: 0.85,
          }}
        >
          {response.answer}
        </div>
      )}

      <div
        style={{
          marginTop: "0.75rem",
          display: "flex",
          alignItems: "center",
          gap: "0.5rem",
        }}
      >
        <span
          style={{
            color: "#f0ad4e",
            fontSize: "0.7rem",
            background: "rgba(240,173,78,0.15)",
            borderRadius: 4,
            padding: "0.15rem 0.5rem",
          }}
        >
          证据不足
        </span>
        <button
          onClick={onAskAnother}
          style={{
            background: "none",
            border: "none",
            color: "#a0b4c8",
            cursor: "pointer",
            fontSize: "0.8rem",
            textDecoration: "underline",
          }}
        >
          换个问题试试
        </button>
      </div>
    </div>
  );
}

function CitedChunkCard({
  chunk,
  index,
}: {
  chunk: CitedChunk;
  index: number;
}) {
  return (
    <details
      style={{
        background: "rgba(0,0,0,0.15)",
        borderRadius: 8,
        padding: "0.5rem 0.75rem",
        marginBottom: "0.35rem",
      }}
    >
      <summary
        style={{
          color: "#a0b4c8",
          fontSize: "0.75rem",
          cursor: "pointer",
        }}
      >
        [{index + 1}] 第 {chunk.page_start}
        {chunk.page_start !== chunk.page_end ? `–${chunk.page_end}` : ""} 页
        <span
          style={{
            color: "#4a5f75",
            fontSize: "0.65rem",
            marginLeft: "0.5rem",
          }}
        >
          {chunk.evidence_id}
        </span>
      </summary>
      <pre
        style={{
          color: "#a0b4c8",
          fontSize: "0.8rem",
          lineHeight: 1.6,
          whiteSpace: "pre-wrap",
          wordBreak: "break-word",
          marginTop: "0.4rem",
          paddingLeft: "0.5rem",
          borderLeft: "2px solid rgba(90,143,108,0.3)",
        }}
      >
        {chunk.excerpt}
      </pre>
    </details>
  );
}

const askButtonStyle: React.CSSProperties = {
  background: "#5a8f6c",
  border: "none",
  color: "#fff",
  borderRadius: 8,
  padding: "0.6rem 1.2rem",
  fontSize: "0.85rem",
  fontWeight: 600,
  whiteSpace: "nowrap",
};

const settingsButtonStyle: React.CSSProperties = {
  background: "#5a8f6c",
  border: "none",
  color: "#fff",
  borderRadius: 8,
  padding: "0.6rem 1.5rem",
  cursor: "pointer",
  fontSize: "0.95rem",
  fontWeight: 600,
};
