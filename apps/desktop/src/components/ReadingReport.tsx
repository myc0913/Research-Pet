import { useEffect, useState } from "react";
import {
  apiClient,
  type ResearchReadingReport,
  type ReportClaim,
  type EvidenceRef,
  type ProviderProfile,
  type ConfidenceLabel,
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
  onReportLoaded?: () => void;
}

type ReportUIStatus =
  | "loading-existing"
  | "no-report"
  | "generating"
  | "ready"
  | "partial"
  | "failed"
  | "provider-missing"
  | "error";

export function ReadingReport({ documentId, defaultProfile, hasKey, onGoToSettings, onReportLoaded }: Props) {
  const copy = getPersonaCopywritingPack();
  const { publishState } = usePetTaskState();
  const [report, setReport] = useState<ResearchReadingReport | null>(null);
  const [uiStatus, setUiStatus] = useState<ReportUIStatus>("loading-existing");
  const [errorMessage, setErrorMessage] = useState("");
  const [diagText, setDiagText] = useState<string | null>(null);
  const [expandedEvidence, setExpandedEvidence] = useState<string | null>(null); // claim_id

  // Load existing report on mount
  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const existing = await apiClient.getDocumentReport(documentId);
        if (!cancelled) {
          setReport(existing);
          setUiStatus(existing.status === "ready" ? "ready"
            : existing.status === "partial" ? "partial"
            : existing.status === "failed" ? "failed"
            : "ready");
          onReportLoaded?.();
        }
      } catch (err) {
        if (!cancelled) {
          const msg = err instanceof Error ? err.message : "";
          if (msg.includes("404") || msg.includes("尚未生成")) {
            setUiStatus("no-report");
          } else {
            setUiStatus("error");
            setErrorMessage(msg || "加载报告失败");
          }
        }
      }
    }
    load();
    return () => { cancelled = true; };
  }, [documentId]);

  const handleGenerate = async () => {
    if (!defaultProfile) {
      setUiStatus("provider-missing");
      return;
    }

    setUiStatus("generating");
    setErrorMessage("");
    publishState("reading", "deep_read", { documentId });

    try {
      const key = await getSecureKeyValue(defaultProfile.profile_id);
      if (!key) {
        setUiStatus("provider-missing");
        setErrorMessage("未找到 API Key，请在 AI 服务配置中保存 API Key。");
        publishState("error", "deep_read", { documentId, temporary: true });
        return;
      }

      const result = await apiClient.readDocument(documentId, {
        provider_name: defaultProfile.provider,
        model: defaultProfile.model,
        base_url: defaultProfile.base_url,
        api_key: key,
      });

      if (result.report) {
        setReport(result.report);
        const s = result.report.status;
        setUiStatus(s === "ready" ? "ready" : s === "partial" ? "partial" : s === "failed" ? "failed" : "ready");
        onReportLoaded?.();
        publishState("done", "deep_read", { documentId, temporary: true });
      } else {
        setUiStatus("failed");
        const diag = result.diagnostics as Record<string, string> | null;
        setErrorMessage(diag?.message || "报告生成失败");
        publishState("error", "deep_read", { documentId, temporary: true });
      }

      if (result.diagnostics && Object.keys(result.diagnostics).length > 0) {
        setDiagText(JSON.stringify(result.diagnostics, null, 2));
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "阅读报告生成失败";
      setUiStatus("error");
      setErrorMessage(msg);
      publishState("error", "deep_read", { documentId, temporary: true });
    }
  };

  // ── Provider missing state ─────────────────────────────────────
  if (uiStatus === "provider-missing" || (!defaultProfile && uiStatus === "no-report")) {
    return (
      <ReportCard>
        <h3 style={sectionTitle}>📖 深度阅读报告</h3>
        <p style={hintText}>
          {!defaultProfile
            ? "尚未配置 AI 服务。请先设置 API 服务商和密钥。"
            : "检测到默认配置但尚未保存 API Key。"}
        </p>
        <button onClick={onGoToSettings} style={actionButtonStyle}>
          前往配置 AI 服务
        </button>
      </ReportCard>
    );
  }

  if (!hasKey && uiStatus === "no-report") {
    return (
      <ReportCard>
        <h3 style={sectionTitle}>📖 深度阅读报告</h3>
        <p style={hintText}>
          检测到默认配置「{defaultProfile?.name}」({defaultProfile?.provider} · {defaultProfile?.model})，但尚未保存 API Key。
        </p>
        <button onClick={onGoToSettings} style={actionButtonStyle}>
          前往保存 API Key
        </button>
      </ReportCard>
    );
  }

  // ── Loading existing ───────────────────────────────────────────
  if (uiStatus === "loading-existing") {
    return (
      <ReportCard>
        <div style={{ textAlign: "center", padding: "1rem" }}>
          <PetAvatar state="loading" size={40} layout="row-centered" />
          <p style={hintText}>{copy.loadingMessage}</p>
        </div>
      </ReportCard>
    );
  }

  // ── No report / generate ───────────────────────────────────────
  if (uiStatus === "no-report") {
    return (
      <ReportCard>
        <h3 style={sectionTitle}>📖 深度阅读报告</h3>
        <p style={hintText}>
{`该文档尚未生成深度阅读报告。${copy.deepReadActionName}并生成一份证据支撑的详细报告。`}
        </p>
        {defaultProfile && (
          <div style={{ color: "#6b7f95", fontSize: "0.8rem", marginBottom: "0.75rem" }}>
            使用配置：{defaultProfile.name} · {defaultProfile.provider} · {defaultProfile.model}
            {" "}
            <button
              onClick={onGoToSettings}
              style={{ background: "none", border: "none", color: "#5a8f6c", cursor: "pointer", fontSize: "0.8rem", textDecoration: "underline" }}
            >
              更改
            </button>
          </div>
        )}
        <button onClick={handleGenerate} style={actionButtonStyle}>
          📖 {copy.deepReadActionName}
        </button>
      </ReportCard>
    );
  }

  // ── Generating ─────────────────────────────────────────────────
  if (uiStatus === "generating") {
    return (
      <ReportCard>
        <h3 style={sectionTitle}>📖 深度阅读报告</h3>
        <div style={{ textAlign: "center", padding: "2rem" }}>
          <PetAvatar state="reading" size={56} layout="row-centered" />
          <p style={{ color: "#a0b4c8", marginTop: "0.75rem", fontSize: "1rem" }}>
            {copy.readingMessage}
          </p>
          <p style={{ color: "#6b7f95", fontSize: "0.8rem", marginTop: "0.5rem" }}>
            深度阅读需要仔细分析全文证据，可能需要较长时间。
          </p>
        </div>
      </ReportCard>
    );
  }

  // ── Error ──────────────────────────────────────────────────────
  if (uiStatus === "error") {
    return (
      <ReportCard>
        <h3 style={sectionTitle}>📖 深度阅读报告</h3>
        <ErrorBox message={errorMessage || "报告生成失败，请重试。"} />
        <div style={{ marginTop: "0.75rem", display: "flex", gap: "0.5rem" }}>
          <button onClick={handleGenerate} style={actionButtonStyle}>
            重试
          </button>
          <button onClick={onGoToSettings} style={secondaryButtonStyle}>
            检查 AI 服务配置
          </button>
        </div>
      </ReportCard>
    );
  }

  // ── Failed ─────────────────────────────────────────────────────
  if (uiStatus === "failed" || (report && report.status === "failed")) {
    return (
      <ReportCard>
        <h3 style={sectionTitle}>📖 深度阅读报告</h3>
        <ErrorBox message={errorMessage || `${copy.errorMessage} 可能是文档内容不足或 AI 服务异常。请重试或检查文档解析状态。`} />
        <div style={{ marginTop: "0.75rem", display: "flex", gap: "0.5rem" }}>
          <button onClick={handleGenerate} style={actionButtonStyle}>
            重试
          </button>
          <button onClick={onGoToSettings} style={secondaryButtonStyle}>
            检查 AI 服务配置
          </button>
        </div>
        {report?.diagnostics && <DeveloperTracePanel diagnostics={report.diagnostics} />}
      </ReportCard>
    );
  }

  // ── No report object ───────────────────────────────────────────
  if (!report) {
    return (
      <ReportCard>
        <h3 style={sectionTitle}>📖 深度阅读报告</h3>
        <p style={hintText}>报告数据暂不可用。</p>
        <button onClick={handleGenerate} style={actionButtonStyle}>
          重新生成
        </button>
      </ReportCard>
    );
  }

  // ── Ready or Partial ───────────────────────────────────────────
  const isPartial = report.status === "partial";

  return (
    <div>
      <ReportCard>
        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: "0.75rem" }}>
          <h3 style={{ ...sectionTitle, margin: 0, flex: 1 }}>📖 深度阅读报告</h3>
          <StatusBadge status={report.status} />
          {isPartial && (
            <span style={{ color: "#f0ad4e", fontSize: "0.75rem" }}>⚠ 部分内容证据不足</span>
          )}
        </div>

        {/* Pet Narration */}
        {report.pet_summary && (
          <PetNarrationCard text={report.pet_summary} confidenceOverview={report.confidence_overview} />
        )}

        {/* Quick Insights */}
        {(report.one_sentence_contribution || report.research_problem || report.method_overview) && (
          <QuickInsightCards report={report} />
        )}

        {/* Regenerate + provider info */}
        <div style={{ marginTop: "0.75rem", display: "flex", alignItems: "center", gap: "1rem", flexWrap: "wrap" }}>
          <button onClick={handleGenerate} style={{ ...actionButtonStyle, padding: "0.35rem 0.9rem", fontSize: "0.8rem" }}>
            重新生成报告
          </button>
          <span style={{ color: "#4a5f75", fontSize: "0.7rem" }}>
            {report.provider} · {report.model}
            {defaultProfile && ` · 配置: ${defaultProfile.name}`}
          </span>
        </div>
      </ReportCard>

      {/* Full Report Accordion */}
      <FullReportAccordion
        report={report}
        expandedEvidence={expandedEvidence}
        onToggleEvidence={(claimId) => setExpandedEvidence(expandedEvidence === claimId ? null : claimId)}
      />

      {/* Developer diagnostics */}
      {report.diagnostics && Object.keys(report.diagnostics).length > 0 && (
        <DeveloperTracePanel diagnostics={report.diagnostics} />
      )}

      {diagText && (
        <details style={{ marginTop: "0.5rem" }}>
          <summary style={{ color: "#4a5f75", fontSize: "0.65rem", cursor: "pointer" }}>生成诊断</summary>
          <pre style={{ fontSize: "0.6rem", color: "#4a5f75", whiteSpace: "pre-wrap", wordBreak: "break-all", maxHeight: 200, overflow: "auto" }}>
            {diagText}
          </pre>
        </details>
      )}
    </div>
  );
}

// ── Sub-components ──────────────────────────────────────────────────────

function PetNarrationCard({ text, confidenceOverview }: {
  text: string;
  confidenceOverview: Record<string, unknown>;
}) {
  const copy = getPersonaCopywritingPack();
  const overview = confidenceOverview as {
    total_claims?: number;
    visible_claims?: number;
    hidden_claims?: number;
    paper_confidence?: string;
    by_confidence?: Record<string, number>;
  };
  const paperConf = overview.paper_confidence;
  const confidenceLabel = paperConf === "sufficient_context" ? "证据充分"
    : paperConf === "partial_context" ? "证据部分充分"
    : paperConf === "insufficient_context" ? "证据不足"
    : null;

  return (
    <div style={{
      background: "rgba(90,143,108,0.06)",
      border: "1px solid rgba(90,143,108,0.15)",
      borderRadius: 10,
      padding: "1rem 1.25rem",
      marginBottom: "0.75rem",
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.5rem" }}>
        <PetAvatar state="done" size={22} layout="inline-tight" />
        <span style={{ color: "#5cb85c", fontWeight: 600, fontSize: "0.9rem" }}>{copy.assistantName}说</span>
      </div>
      <p style={{ color: "#c8d6e5", fontSize: "0.9rem", lineHeight: 1.7, margin: 0 }}>
        {text}
      </p>
      {confidenceLabel && (
        <div style={{ marginTop: "0.5rem", color: "#6b7f95", fontSize: "0.75rem" }}>
          证据评估：{confidenceLabel}
          {overview.visible_claims !== undefined && ` · ${overview.visible_claims}/${overview.total_claims} 条可见论断`}
        </div>
      )}
    </div>
  );
}

function QuickInsightCards({ report }: { report: ResearchReadingReport }) {
  const items: { label: string; value: string }[] = [];
  if (report.one_sentence_contribution) items.push({ label: "核心贡献", value: report.one_sentence_contribution });
  if (report.research_problem) items.push({ label: "研究问题", value: report.research_problem });
  if (report.method_overview) items.push({ label: "方法概述", value: report.method_overview });
  if (items.length === 0) return null;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem", marginBottom: "0.5rem" }}>
      {items.map((item) => (
        <div key={item.label} style={{
          background: "rgba(255,255,255,0.04)",
          borderRadius: 8,
          padding: "0.6rem 0.9rem",
        }}>
          <span style={{ color: "#6b7f95", fontSize: "0.7rem", fontWeight: 600, textTransform: "uppercase" }}>{item.label}</span>
          <p style={{ color: "#c8d6e5", fontSize: "0.85rem", margin: "0.2rem 0 0 0", lineHeight: 1.6 }}>{item.value}</p>
        </div>
      ))}
    </div>
  );
}

function FullReportAccordion({ report, expandedEvidence, onToggleEvidence }: {
  report: ResearchReadingReport;
  expandedEvidence: string | null;
  onToggleEvidence: (claimId: string) => void;
}) {
  const sections: { label: string; claims: ReportClaim[] }[] = [
    { label: "主要贡献", claims: report.key_contributions },
    { label: "实验与结果", claims: report.experiments_and_results },
    { label: "局限性", claims: report.limitations },
    { label: "开放问题", claims: report.open_questions },
  ];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem", marginTop: "0.75rem" }}>
      {sections.map((section) => {
        if (section.claims.length === 0) return null;
        const visibleClaims = section.claims.filter((c) => c.user_visible);
        const hiddenCount = section.claims.length - visibleClaims.length;

        return (
          <details key={section.label} open style={{
            background: "rgba(255,255,255,0.04)",
            borderRadius: 10,
            overflow: "hidden",
          }}>
            <summary style={{
              padding: "0.7rem 1rem",
              cursor: "pointer",
              color: "#a0b4c8",
              fontWeight: 600,
              fontSize: "0.9rem",
              background: "rgba(255,255,255,0.03)",
            }}>
              {section.label} ({visibleClaims.length} 条{hiddenCount > 0 && `，${hiddenCount} 条隐藏`})
            </summary>
            <div style={{ padding: "0.5rem 0.75rem" }}>
              {visibleClaims.length === 0 ? (
                <p style={{ color: "#6b7f95", fontSize: "0.8rem", fontStyle: "italic" }}>暂无可见论断</p>
              ) : (
                visibleClaims.map((claim) => (
                  <ClaimItem
                    key={claim.claim_id}
                    claim={claim}
                    isExpanded={expandedEvidence === claim.claim_id}
                    onToggleEvidence={() => onToggleEvidence(claim.claim_id)}
                  />
                ))
              )}
            </div>
          </details>
        );
      })}

      {/* Important Terms */}
      {report.important_terms && report.important_terms.length > 0 && (
        <details style={{
          background: "rgba(255,255,255,0.04)",
          borderRadius: 10,
          overflow: "hidden",
        }}>
          <summary style={{
            padding: "0.7rem 1rem",
            cursor: "pointer",
            color: "#a0b4c8",
            fontWeight: 600,
            fontSize: "0.9rem",
            background: "rgba(255,255,255,0.03)",
          }}>
            重要术语 ({report.important_terms.length} 个)
          </summary>
          <div style={{ padding: "0.5rem 0.75rem" }}>
            {report.important_terms.map((term, i) => (
              <div key={i} style={{ marginBottom: "0.35rem", paddingLeft: "0.5rem", borderLeft: "2px solid rgba(90,143,108,0.3)" }}>
                <span style={{ color: "#c8d6e5", fontWeight: 600, fontSize: "0.85rem" }}>{term.term}</span>
                {term.definition && (
                  <span style={{ color: "#6b7f95", fontSize: "0.8rem", marginLeft: "0.5rem" }}>— {term.definition}</span>
                )}
              </div>
            ))}
          </div>
        </details>
      )}

      {/* Recommended Reading Order */}
      {report.recommended_reading_order && report.recommended_reading_order.length > 0 && (
        <details style={{
          background: "rgba(255,255,255,0.04)",
          borderRadius: 10,
          overflow: "hidden",
        }}>
          <summary style={{
            padding: "0.7rem 1rem",
            cursor: "pointer",
            color: "#a0b4c8",
            fontWeight: 600,
            fontSize: "0.9rem",
            background: "rgba(255,255,255,0.03)",
          }}>
            推荐阅读顺序
          </summary>
          <div style={{ padding: "0.5rem 0.75rem" }}>
            <ol style={{ color: "#c8d6e5", fontSize: "0.85rem", margin: 0, paddingLeft: "1.5rem", lineHeight: 1.8 }}>
              {report.recommended_reading_order.map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ol>
          </div>
        </details>
      )}

      {/* Evidence Summary */}
      {report.evidence_summary && (
        <div style={{
          background: "rgba(255,255,255,0.03)",
          borderRadius: 8,
          padding: "0.6rem 0.9rem",
          marginTop: "0.25rem",
        }}>
          <span style={{ color: "#6b7f95", fontSize: "0.7rem", fontWeight: 600 }}>证据概述</span>
          <p style={{ color: "#9aafc4", fontSize: "0.8rem", margin: "0.15rem 0 0 0", lineHeight: 1.5 }}>
            {report.evidence_summary}
          </p>
        </div>
      )}
    </div>
  );
}

function ClaimItem({ claim, isExpanded, onToggleEvidence }: {
  claim: ReportClaim;
  isExpanded: boolean;
  onToggleEvidence: () => void;
}) {
  const hasEvidence = claim.evidence_refs.length > 0;

  return (
    <div style={{
      marginBottom: "0.5rem",
      padding: "0.5rem 0.6rem",
      borderRadius: 6,
      background: "rgba(255,255,255,0.03)",
    }}>
      <div style={{ display: "flex", alignItems: "flex-start", gap: "0.4rem" }}>
        <ConfidenceBadge label={claim.confidence_label} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{ color: "#c8d6e5", fontSize: "0.82rem", lineHeight: 1.55, margin: 0 }}>
            {claim.text}
          </p>
          {hasEvidence && (
            <button
              onClick={onToggleEvidence}
              style={{
                background: "none", border: "none",
                color: isExpanded ? "#5cb85c" : "#5a8f6c",
                cursor: "pointer", fontSize: "0.7rem",
                padding: "0.15rem 0", marginTop: "0.2rem",
              }}
            >
              {isExpanded ? "收起证据" : `查看证据 (${claim.evidence_refs.length})`}
            </button>
          )}
        </div>
      </div>
      {isExpanded && hasEvidence && (
        <EvidenceDrawer refs={claim.evidence_refs} />
      )}
    </div>
  );
}

function ConfidenceBadge({ label }: { label: ConfidenceLabel }) {
  const config: Record<ConfidenceLabel, { color: string; bg: string; text: string }> = {
    verified: { color: "#5cb85c", bg: "rgba(92,184,92,0.12)", text: "已验证" },
    ai_generated: { color: "#5bc0de", bg: "rgba(91,192,222,0.12)", text: "AI推断" },
    external: { color: "#f0ad4e", bg: "rgba(240,173,78,0.12)", text: "外部来源" },
    uncertain: { color: "#a0b4c8", bg: "rgba(160,180,200,0.12)", text: "不确定" },
    invalid: { color: "#d9534f", bg: "rgba(217,83,79,0.12)", text: "无效（已隐藏）" },
  };
  const c = config[label] ?? config.uncertain;

  return (
    <span style={{
      display: "inline-block",
      fontSize: "0.65rem",
      fontWeight: 600,
      color: c.color,
      background: c.bg,
      borderRadius: 4,
      padding: "0.1rem 0.4rem",
      flexShrink: 0,
      marginTop: "0.1rem",
    }} title={label === "verified" ? "基于论文证据" : label === "ai_generated" ? "AI模型生成，需谨慎" : label === "external" ? "来自外部来源" : label === "uncertain" ? "证据较弱或不完整" : "因缺乏证据已隐藏"}>
      {c.text}
    </span>
  );
}

function EvidenceDrawer({ refs }: { refs: EvidenceRef[] }) {
  return (
    <div style={{ marginTop: "0.4rem", marginLeft: "0.25rem" }}>
      {refs.map((ref, i) => (
        <div key={i} style={{
          padding: "0.4rem 0.6rem",
          marginBottom: "0.3rem",
          borderRadius: 6,
          background: "rgba(90,143,108,0.06)",
          border: "1px solid rgba(90,143,108,0.1)",
          fontSize: "0.72rem",
        }}>
          <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap", marginBottom: "0.25rem" }}>
            <EvidenceMeta label="证据ID" value={ref.evidence_id} />
            <EvidenceMeta label="页码" value={ref.page_start ? (ref.page_start === ref.page_end ? `第 ${ref.page_start} 页` : `第 ${ref.page_start}-${ref.page_end} 页`) : "—"} />
            <EvidenceMeta label="分块ID" value={ref.chunk_id ?? "—"} />
            {ref.element_type && ref.element_type !== "text" && (
              <EvidenceMeta label="类型" value={ref.element_type} />
            )}
          </div>
          {ref.excerpt && (
            <div style={{
              color: "#9aafc4",
              background: "rgba(0,0,0,0.15)",
              borderRadius: 4,
              padding: "0.35rem 0.5rem",
              lineHeight: 1.5,
              fontStyle: "italic",
            }}>
              "{ref.excerpt}"
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

function EvidenceMeta({ label, value }: { label: string; value: string }) {
  return (
    <span>
      <span style={{ color: "#6b7f95" }}>{label}: </span>
      <code style={{ color: "#a0b4c8", fontSize: "0.7rem" }}>{value}</code>
    </span>
  );
}

function DeveloperTracePanel({ diagnostics }: { diagnostics: Record<string, unknown> }) {
  return (
    <details style={{ marginTop: "0.5rem" }}>
      <summary style={{ color: "#4a5f75", fontSize: "0.65rem", cursor: "pointer" }}>
        开发者诊断信息
      </summary>
      <pre style={{
        fontSize: "0.6rem", color: "#4a5f75", whiteSpace: "pre-wrap",
        wordBreak: "break-all", maxHeight: 200, overflow: "auto",
        background: "rgba(0,0,0,0.2)", borderRadius: 6, padding: "0.5rem",
        marginTop: "0.25rem",
      }}>
        {JSON.stringify(diagnostics, null, 2)}
      </pre>
    </details>
  );
}

function StatusBadge({ status }: { status: string }) {
  const config: Record<string, { color: string; bg: string; label: string }> = {
    ready: { color: "#5cb85c", bg: "rgba(92,184,92,0.15)", label: "✓ 就绪" },
    partial: { color: "#f0ad4e", bg: "rgba(240,173,78,0.15)", label: "⚠ 部分" },
    failed: { color: "#d9534f", bg: "rgba(217,83,79,0.15)", label: "✗ 失败" },
  };
  const c = config[status] ?? { color: "#6b7f95", bg: "rgba(107,127,149,0.15)", label: status };
  return (
    <span style={{
      fontSize: "0.7rem", fontWeight: 600, color: c.color,
      background: c.bg, borderRadius: 6, padding: "0.15rem 0.5rem",
    }}>
      {c.label}
    </span>
  );
}

function ErrorBox({ message }: { message: string }) {
  const copy = getPersonaCopywritingPack();
  const isProviderError = message.includes("API Key") || message.includes("API key")
    || message.includes("认证") || message.includes("auth")
    || message.includes("服务商") || message.includes("Provider")
    || message.includes("config") || message.includes("provider");

  return (
    <div style={{
      background: "rgba(217,83,79,0.1)",
      border: "1px solid rgba(217,83,79,0.25)",
      borderRadius: 8,
      padding: "0.75rem 1rem",
    }}>
      <p style={{ color: "#d9534f", fontSize: "0.85rem", margin: 0, lineHeight: 1.6 }}>
        {isProviderError ? `${copy.assistantName}的大脑还没有配置好，先去设置里检查 Provider。` : message}
      </p>
    </div>
  );
}

// ── Shared styles ────────────────────────────────────────────────────────

function ReportCard({ children }: { children: React.ReactNode }) {
  return (
    <div style={{
      background: "rgba(255,255,255,0.05)",
      borderRadius: 12,
      padding: "1rem 1.25rem",
      marginTop: "1rem",
    }}>
      {children}
    </div>
  );
}

const sectionTitle: React.CSSProperties = {
  color: "#5cb85c",
  fontSize: "1rem",
  fontWeight: 600,
  marginBottom: "0.75rem",
};

const hintText: React.CSSProperties = {
  color: "#a0b4c8",
  fontSize: "0.85rem",
  marginBottom: "0.75rem",
  lineHeight: 1.6,
};

const actionButtonStyle: React.CSSProperties = {
  background: "#5a8f6c",
  border: "none",
  color: "#fff",
  borderRadius: 8,
  padding: "0.5rem 1.2rem",
  cursor: "pointer",
  fontSize: "0.9rem",
  fontWeight: 600,
};

const secondaryButtonStyle: React.CSSProperties = {
  background: "rgba(255,255,255,0.08)",
  border: "1px solid rgba(255,255,255,0.15)",
  color: "#a0b4c8",
  borderRadius: 8,
  padding: "0.5rem 1.2rem",
  cursor: "pointer",
  fontSize: "0.9rem",
};
