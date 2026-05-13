import { useState, useEffect } from "react";
import { PersonaProvider, usePersona } from "../features/pet/PersonaContext";
import { PersonaSelector } from "../features/pet/PersonaSelector";
import { PetAvatar } from "../features/pet/PetAvatar";
import { markOnboardingComplete } from "../features/onboarding/onboardingState";
import { apiClient } from "../api/client";

type Step = "welcome" | "persona" | "provider" | "first-pdf" | "trust" | "finish";

const STEPS: Step[] = ["welcome", "persona", "provider", "first-pdf", "trust", "finish"];

const STEP_LABELS: Record<Step, string> = {
  welcome: "欢迎",
  persona: "角色",
  provider: "AI 服务",
  "first-pdf": "导入论文",
  trust: "可信阅读",
  finish: "完成",
};

interface Props {
  onEnterApp: () => void;
}

export function OnboardingPage({ onEnterApp }: Props) {
  const [stepIndex, setStepIndex] = useState(0);
  const step = STEPS[stepIndex];

  const handleNext = () => {
    if (stepIndex < STEPS.length - 1) {
      setStepIndex(stepIndex + 1);
    }
  };

  const handleBack = () => {
    if (stepIndex > 0) {
      setStepIndex(stepIndex - 1);
    }
  };

  const handleSkip = () => {
    markOnboardingComplete();
    onEnterApp();
  };

  const handleFinish = () => {
    markOnboardingComplete();
    onEnterApp();
  };

  return (
    <PersonaProvider>
      <div style={pageStyle}>
        <div style={cardStyle}>
          <StepIndicator current={stepIndex} labels={STEP_LABELS} steps={STEPS} />

          <div style={contentStyle}>
            {step === "welcome" && <WelcomeStep />}
            {step === "persona" && <PersonaStep />}
            {step === "provider" && <ProviderStep />}
            {step === "first-pdf" && <FirstPdfStep />}
            {step === "trust" && <TrustStep />}
            {step === "finish" && <FinishStep />}
          </div>

          <div style={navStyle}>
            <div>
              {stepIndex > 0 && (
                <button onClick={handleBack} style={secondaryButtonStyle}>
                  ← 上一步
                </button>
              )}
            </div>
            <div style={{ display: "flex", gap: "0.5rem" }}>
              {step !== "finish" && (
                <button onClick={handleSkip} style={skipButtonStyle}>
                  跳过引导
                </button>
              )}
              {step === "finish" ? (
                <button onClick={handleFinish} style={primaryButtonStyle}>
                  开始使用
                </button>
              ) : (
                <button onClick={handleNext} style={primaryButtonStyle}>
                  下一步 →
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </PersonaProvider>
  );
}

function StepIndicator({ current, labels, steps }: { current: number; labels: Record<Step, string>; steps: Step[] }) {
  return (
    <div style={{ display: "flex", gap: "0.3rem", marginBottom: "2rem", justifyContent: "center", flexWrap: "wrap" }}>
      {steps.map((s, i) => (
        <div
          key={s}
          style={{
            padding: "0.25rem 0.6rem",
            borderRadius: 6,
            fontSize: "0.7rem",
            fontWeight: i === current ? 700 : 400,
            background: i === current ? "rgba(90,143,108,0.2)" : "rgba(255,255,255,0.04)",
            color: i === current ? "#5cb85c" : i < current ? "#5a8f6c" : "#4a5f75",
            border: i === current ? "1px solid rgba(90,143,108,0.4)" : "1px solid transparent",
          }}
        >
          {i + 1}. {labels[s]}
        </div>
      ))}
    </div>
  );
}

function WelcomeStep() {
  return (
    <div>
      <div style={{ textAlign: "center", marginBottom: "1rem" }}>
        <PetAvatar state="idle" size={56} layout="row-centered" />
      </div>
      <h1 style={{ color: "#c8d6e5", fontSize: "1.4rem", textAlign: "center", marginBottom: "1rem" }}>
        欢迎来到 Research Pet
      </h1>
      <p style={paragraphStyle}>
        Research Pet 是一个桌面科研阅读助手，帮助你导入论文 PDF、快速总结、深度阅读并基于证据提问。
      </p>
      <p style={paragraphStyle}>
        桌面宠物会陪伴你的研究过程，用友好的方式展示任务进度。
      </p>
      <p style={paragraphStyle}>
        你的数据保存在本地，不会上传到任何云端服务。
      </p>
    </div>
  );
}

function PersonaStep() {
  return (
    <div>
      <h2 style={stepHeadingStyle}>选择你的研究伙伴</h2>
      <p style={{ ...paragraphStyle, marginBottom: "1.25rem" }}>
        你可以选择宠物角色的风格。不同风格只会改变表达方式和外观，不会影响阅读和分析的质量。
      </p>
      <PersonaSelector />
    </div>
  );
}

function ProviderStep() {
  const [checking, setChecking] = useState(true);
  const [configured, setConfigured] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function check() {
      try {
        const profiles = await apiClient.listProfiles();
        if (!cancelled) {
          setConfigured(profiles.length > 0);
          setError(false);
        }
      } catch {
        if (!cancelled) setError(true);
      } finally {
        if (!cancelled) setChecking(false);
      }
    }
    check();
    return () => { cancelled = true; };
  }, []);

  return (
    <div>
      <h2 style={stepHeadingStyle}>配置 AI 服务</h2>
      <p style={paragraphStyle}>
        Research Pet 需要连接 AI 大模型来阅读和分析论文。支持 OpenAI、DeepSeek、LongCat 等兼容服务商。
      </p>

      {/* Live status */}
      <div style={{ ...statusBoxStyle, background: checking || error ? "rgba(240,173,78,0.08)" : configured ? "rgba(92,184,92,0.08)" : "rgba(240,173,78,0.08)", borderColor: checking || error ? "rgba(240,173,78,0.2)" : configured ? "rgba(92,184,92,0.2)" : "rgba(240,173,78,0.2)" }}>
        {checking && (
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <span style={{ fontSize: "1rem" }}>◐</span>
            <span style={{ color: "#f0ad4e", fontSize: "0.85rem" }}>正在检查 AI 服务配置...</span>
          </div>
        )}
        {!checking && !error && configured && (
          <div>
            <span style={{ color: "#5cb85c", fontWeight: 600 }}>✓ 已检测到 AI 服务配置</span>
            <p style={{ color: "#6b7f95", fontSize: "0.8rem", marginTop: "0.3rem", marginBottom: 0 }}>
              你可以继续配置更多服务商，或进入主界面开始使用。
            </p>
          </div>
        )}
        {!checking && !error && !configured && (
          <div>
            <span style={{ color: "#f0ad4e", fontWeight: 600 }}>尚未检测到已保存的 AI Provider 配置</span>
            <p style={{ color: "#6b7f95", fontSize: "0.8rem", marginTop: "0.3rem", marginBottom: 0 }}>
              你需要在「AI 服务配置」中选择服务商、填写 API Key 并保存配置。进入主界面后，可以在首页进行设置。
            </p>
          </div>
        )}
        {!checking && error && (
          <div>
            <span style={{ color: "#6b7f95", fontWeight: 600 }}>无法检查 AI 服务配置</span>
            <p style={{ color: "#6b7f95", fontSize: "0.8rem", marginTop: "0.3rem", marginBottom: 0 }}>
              后端服务可能尚未启动。进入主界面后，系统会自动检测后端状态并引导你配置 AI 服务。
            </p>
          </div>
        )}
      </div>

      <p style={{ ...paragraphStyle, marginTop: "1rem" }}>
        你需要在「AI 服务配置」页面中设置：
      </p>
      <ul style={{ color: "#a0b4c8", fontSize: "0.9rem", lineHeight: 1.8, marginBottom: "1.25rem" }}>
        <li>选择服务商（推荐 LongCat 或 DeepSeek）</li>
        <li>填写 API Key</li>
        <li>测试连接</li>
      </ul>
      <p style={paragraphStyle}>
        进入主界面后，可以在首页点击「AI 服务配置」进行设置。
      </p>
    </div>
  );
}

function FirstPdfStep() {
  const [checking, setChecking] = useState(true);
  const [docCount, setDocCount] = useState(0);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function check() {
      try {
        const data = await apiClient.listDocuments();
        if (!cancelled) {
          setDocCount(data.documents.length);
          setError(false);
        }
      } catch {
        if (!cancelled) setError(true);
      } finally {
        if (!cancelled) setChecking(false);
      }
    }
    check();
    return () => { cancelled = true; };
  }, []);

  return (
    <div>
      <h2 style={stepHeadingStyle}>导入第一篇论文</h2>
      <p style={paragraphStyle}>
        Research Pet 支持导入 PDF 格式的论文文档。
      </p>

      {/* Live status */}
      <div style={{ ...statusBoxStyle, background: checking || error ? "rgba(240,173,78,0.08)" : docCount > 0 ? "rgba(92,184,92,0.08)" : "rgba(240,173,78,0.08)", borderColor: checking || error ? "rgba(240,173,78,0.2)" : docCount > 0 ? "rgba(92,184,92,0.2)" : "rgba(240,173,78,0.2)" }}>
        {checking && (
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <span style={{ fontSize: "1rem" }}>◐</span>
            <span style={{ color: "#f0ad4e", fontSize: "0.85rem" }}>正在检查文档库...</span>
          </div>
        )}
        {!checking && !error && docCount > 0 && (
          <div>
            <span style={{ color: "#5cb85c", fontWeight: 600 }}>✓ 文档库已有 {docCount} 篇论文</span>
            <p style={{ color: "#6b7f95", fontSize: "0.8rem", marginTop: "0.3rem", marginBottom: 0 }}>
              你可以继续导入更多论文，或进入主界面开始阅读。
            </p>
          </div>
        )}
        {!checking && !error && docCount === 0 && (
          <div>
            <span style={{ color: "#f0ad4e", fontWeight: 600 }}>文档库还没有论文</span>
            <p style={{ color: "#6b7f95", fontSize: "0.8rem", marginTop: "0.3rem", marginBottom: 0 }}>
              进入主界面后，在文档库点击「导入 PDF」即可导入你的第一篇论文。
            </p>
          </div>
        )}
        {!checking && error && (
          <div>
            <span style={{ color: "#6b7f95", fontWeight: 600 }}>无法检查文档库状态</span>
            <p style={{ color: "#6b7f95", fontSize: "0.8rem", marginTop: "0.3rem", marginBottom: 0 }}>
              后端服务可能尚未启动。进入主界面后，系统会自动检测状态并引导你导入 PDF。
            </p>
          </div>
        )}
      </div>

      <p style={{ ...paragraphStyle, marginTop: "1rem" }}>
        进入文档库后，点击「导入 PDF」按钮选择文件即可。导入后系统会自动解析文本内容。
      </p>
      <p style={paragraphStyle}>
        支持拖放文件到浏览器窗口（桌面版支持从资源管理器拖放）。
      </p>
      <div style={{ textAlign: "center", fontSize: "2.5rem", marginTop: "1rem" }}>📄→📚</div>
    </div>
  );
}

function TrustStep() {
  return (
    <div>
      <h2 style={stepHeadingStyle}>可信阅读</h2>
      <p style={paragraphStyle}>
        Research Pet 的阅读报告基于证据，而不是凭空生成：
      </p>
      <ul style={{ color: "#a0b4c8", fontSize: "0.9rem", lineHeight: 1.8, marginBottom: "1.25rem" }}>
        <li>每条结论都标注了证据来源（页码、段落）</li>
        <li>你可以随时查看结论对应的原文摘录</li>
        <li>AI 生成的推断会明确标注，不会伪装成论文原文</li>
        <li>无法找到证据支持的问题，会诚实告知「论文未提供足够信息」</li>
      </ul>
      <p style={paragraphStyle}>
        所有分析结果和原始 PDF 都存储在本地，不会离开你的设备。
      </p>
    </div>
  );
}

function FinishStep() {
  const { persona } = usePersona();

  return (
    <div style={{ textAlign: "center" }}>
      <div style={{ marginBottom: "1rem" }}>
        <PetAvatar state="done" size={56} layout="row-centered" />
      </div>
      <h2 style={{ ...stepHeadingStyle, textAlign: "center" }}>准备就绪！</h2>
      <p style={paragraphStyle}>
        你的研究伙伴<span style={{ color: "#c8d6e5", fontWeight: 600 }}> {persona.displayName} </span>
        已经准备好了。
      </p>
      <p style={paragraphStyle}>
        接下来你可以：配置 AI 服务 → 导入论文 PDF → 开始阅读分析。
      </p>
      <p style={{ color: "#6b7f95", fontSize: "0.8rem", marginTop: "1.5rem" }}>
        随时可以在主界面调整这些设置。
      </p>
    </div>
  );
}

// ── Shared styles ──────────────────────────────────────────────────────

const pageStyle: React.CSSProperties = {
  width: "100%",
  minHeight: "100vh",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "1.5rem",
};

const cardStyle: React.CSSProperties = {
  width: "100%",
  maxWidth: 560,
  background: "rgba(255,255,255,0.04)",
  borderRadius: 16,
  padding: "2rem",
  border: "1px solid rgba(255,255,255,0.06)",
};

const contentStyle: React.CSSProperties = {
  minHeight: 220,
};

const navStyle: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  marginTop: "1.5rem",
  paddingTop: "1rem",
  borderTop: "1px solid rgba(255,255,255,0.05)",
};

const stepHeadingStyle: React.CSSProperties = {
  color: "#c8d6e5",
  fontSize: "1.15rem",
  fontWeight: 600,
  marginBottom: "0.75rem",
};

const paragraphStyle: React.CSSProperties = {
  color: "#a0b4c8",
  fontSize: "0.9rem",
  lineHeight: 1.7,
  marginBottom: "0.75rem",
};

const primaryButtonStyle: React.CSSProperties = {
  background: "#5a8f6c",
  border: "none",
  color: "#fff",
  borderRadius: 8,
  padding: "0.5rem 1.5rem",
  cursor: "pointer",
  fontSize: "0.9rem",
  fontWeight: 600,
};

const secondaryButtonStyle: React.CSSProperties = {
  background: "rgba(255,255,255,0.08)",
  border: "1px solid rgba(255,255,255,0.1)",
  color: "#a0b4c8",
  borderRadius: 8,
  padding: "0.5rem 1.2rem",
  cursor: "pointer",
  fontSize: "0.85rem",
};

const statusBoxStyle: React.CSSProperties = {
  padding: "0.75rem 1rem",
  borderRadius: 8,
  border: "1px solid",
  marginBottom: "0.75rem",
};

const skipButtonStyle: React.CSSProperties = {
  background: "transparent",
  border: "none",
  color: "#4a5f75",
  borderRadius: 8,
  padding: "0.5rem 0.75rem",
  cursor: "pointer",
  fontSize: "0.8rem",
  textDecoration: "underline",
};
