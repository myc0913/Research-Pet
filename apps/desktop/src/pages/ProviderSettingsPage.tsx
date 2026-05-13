import { useEffect, useState } from "react";
import { apiClient, type ProviderProfile, type ProviderTestResponse } from "../api/client";
import {
  setSecureKey,
  hasSecureKey,
  getSecureKeyValue,
  deleteSecureKey,
} from "../api/secureKeyStore";
import { PersonaSelector } from "../features/pet/PersonaSelector";
import { listProviderPresets, getProviderPreset } from "../features/onboarding/providerPresets";
import { resetOnboarding } from "../features/onboarding/onboardingState";
import { openExternalUrl } from "../api/openExternalUrl";

const PROVIDERS: Record<string, { label: string; defaultBaseUrl: string; defaultModel: string }> = {
  openai: { label: "OpenAI", defaultBaseUrl: "https://api.openai.com/v1", defaultModel: "gpt-4.1-mini" },
  deepseek: { label: "DeepSeek", defaultBaseUrl: "https://api.deepseek.com", defaultModel: "deepseek-chat" },
  longcat: { label: "LongCat", defaultBaseUrl: "https://api.longcat.chat/openai", defaultModel: "LongCat-Flash-Lite" },
  custom: { label: "自定义", defaultBaseUrl: "", defaultModel: "" },
};

interface Props {
  onBack: () => void;
}

export function ProviderSettingsPage({ onBack }: Props) {
  const [profiles, setProfiles] = useState<ProviderProfile[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Form state
  const [name, setName] = useState("");
  const [providerName, setProviderName] = useState("openai");
  const [model, setModel] = useState("");
  const [baseUrl, setBaseUrl] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [keySaved, setKeySaved] = useState(false);

  // Action state
  const [testResult, setTestResult] = useState<ProviderTestResponse | null>(null);
  const [testing, setTesting] = useState(false);
  const [testError, setTestError] = useState("");
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");

  // Preset state
  const [selectedPresetId, setSelectedPresetId] = useState<string | null>(null);
  const [linkOpenError, setLinkOpenError] = useState("");

  // Load profiles on mount
  useEffect(() => {
    loadProfiles();
  }, []);

  async function loadProfiles() {
    try {
      const list = await apiClient.listProfiles();
      setProfiles(list);
      if (list.length > 0 && !selectedId) {
        const def = list.find((p) => p.is_default) ?? list[0];
        selectProfile(def);
      }
    } catch {
      // No profiles yet — that's fine
    } finally {
      setLoading(false);
    }
  }

  function selectProfile(p: ProviderProfile) {
    setSelectedId(p.profile_id);
    setName(p.name);
    setProviderName(p.provider);
    setModel(p.model);
    setBaseUrl(p.base_url);
    setApiKey("");
    setTestResult(null);
    setTestError("");
    setStatusMsg("");
    // Check if key exists in secure store
    hasSecureKey(p.profile_id).then(setKeySaved);
  }

  function resetForm() {
    setSelectedId(null);
    setName("");
    setProviderName("openai");
    const defs = PROVIDERS.openai;
    setModel(defs.defaultModel);
    setBaseUrl(defs.defaultBaseUrl);
    setApiKey("");
    setKeySaved(false);
    setTestResult(null);
    setTestError("");
    setStatusMsg("");
  }

  async function handleSaveProfile() {
    if (!name.trim()) {
      setStatusMsg("请输入配置名称。");
      return;
    }
    setSaving(true);
    setStatusMsg("");
    try {
      if (selectedId) {
        // Update existing
        const updated = await apiClient.updateProfile(selectedId, {
          name: name.trim(),
          provider: providerName,
          model,
          base_url: baseUrl,
          has_api_key: keySaved || undefined,
        });
        setProfiles((prev) => prev.map((p) => (p.profile_id === updated.profile_id ? updated : p)));
        setStatusMsg("配置已更新。");
      } else {
        // Create new
        const created = await apiClient.createProfile({
          name: name.trim(),
          provider: providerName,
          model,
          base_url: baseUrl,
          is_default: profiles.length === 0,
          has_api_key: false,
        });
        setProfiles((prev) => [...prev, created]);
        setSelectedId(created.profile_id);
        setStatusMsg("配置已创建。");
      }
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "保存失败");
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveKey() {
    if (!apiKey.trim() || !selectedId) return;
    setStatusMsg("");
    const keyToSave = apiKey.trim();
    try {
      // Step 1: write to OS credential store
      await setSecureKey(selectedId, keyToSave);
      // Step 2: immediate read-back to verify the key is retrievable
      const readBack = await getSecureKeyValue(selectedId);
      if (readBack !== keyToSave) {
        setStatusMsg("API Key 保存验证失败：保存后无法读回，请检查系统凭据存储是否可用。");
        setKeySaved(false);
        return;
      }
      // Step 3: only mark saved after successful read-back
      setKeySaved(true);
      setApiKey("");
      setStatusMsg("API Key 已安全保存。");
      // Step 4: update profile's has_api_key flag on backend
      const updated = await apiClient.updateProfile(selectedId, { has_api_key: true });
      setProfiles((prev) => prev.map((p) => (p.profile_id === updated.profile_id ? updated : p)));
    } catch (err) {
      setKeySaved(false);
      setStatusMsg(err instanceof Error ? err.message : "API Key 保存失败");
    }
  }

  async function handleDeleteKey() {
    if (!selectedId) return;
    try {
      await deleteSecureKey(selectedId);
      setKeySaved(false);
      setStatusMsg("API Key 已删除。");
      const updated = await apiClient.updateProfile(selectedId, { has_api_key: false });
      setProfiles((prev) => prev.map((p) => (p.profile_id === updated.profile_id ? updated : p)));
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "删除 API Key 失败");
    }
  }

  async function handleSetDefault() {
    if (!selectedId) return;
    try {
      const updated = await apiClient.setDefaultProfile(selectedId);
      setProfiles((prev) =>
        prev.map((p) => ({ ...p, is_default: p.profile_id === updated.profile_id })),
      );
      setStatusMsg("已设为默认配置。");
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "设置默认失败");
    }
  }

  async function handleTest() {
    if (!selectedId) return;
    setTesting(true);
    setTestResult(null);
    setTestError("");
    try {
      let key = apiKey.trim();
      if (!key) {
        key = (await getSecureKeyValue(selectedId)) ?? "";
      }
      if (!key) {
        setTestError("请先输入并保存 API Key。");
        setTesting(false);
        return;
      }
      const result = await apiClient.testProvider({
        provider_name: providerName,
        model,
        base_url: baseUrl,
        api_key: key,
      });
      setTestResult(result);
      // Update last test status on profile
      const updated = await apiClient.updateProfile(selectedId, {
        last_test_status: result.success ? "success" : "failed",
        last_tested_at: new Date().toISOString(),
      });
      setProfiles((prev) => prev.map((p) => (p.profile_id === updated.profile_id ? updated : p)));
    } catch (err) {
      setTestError(err instanceof Error ? err.message : "测试请求失败");
    } finally {
      setTesting(false);
    }
  }

  async function handleDeleteProfile() {
    if (!selectedId) return;
    if (!confirm("确定要删除这个配置档案吗？")) return;
    try {
      await apiClient.deleteProfile(selectedId);
      await deleteSecureKey(selectedId).catch(() => {});
      setProfiles((prev) => prev.filter((p) => p.profile_id !== selectedId));
      resetForm();
      setStatusMsg("配置已删除。");
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "删除失败");
    }
  }

  function handlePresetSelect(presetId: string) {
    const preset = getProviderPreset(presetId);
    if (!preset) return;
    setSelectedPresetId(presetId);
    if (!preset.isCustom) {
      setProviderName(presetId); // used as profile-friendly provider key
      setBaseUrl(preset.defaultBaseUrl);
      setModel(preset.defaultModel);
    } else {
      setProviderName("custom");
      setBaseUrl("");
      setModel("");
    }
    setTestResult(null);
    setTestError("");
  }

  function handleProviderSwitch(name: string) {
    setProviderName(name);
    const defs = PROVIDERS[name];
    setModel(defs.defaultModel);
    setBaseUrl(defs.defaultBaseUrl);
    setTestResult(null);
    setTestError("");
    setSelectedPresetId(null);
  }

  const selectedProfile = profiles.find((p) => p.profile_id === selectedId);

  return (
    <div style={{ width: "100%", maxWidth: 640, padding: "1.5rem", margin: "0 auto" }}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", gap: "1rem", marginBottom: "1.5rem" }}>
        <button onClick={onBack} style={backButtonStyle}>
          ← 返回
        </button>
        <h2 style={{ fontSize: "1.3rem", color: "#c8d6e5", flex: 1 }}>AI 服务配置</h2>
      </div>

      {/* Profile list */}
      {profiles.length > 0 && (
        <div style={{ marginBottom: "1rem" }}>
          <FieldLabel>已保存的配置</FieldLabel>
          <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
            {profiles.map((p) => (
              <button
                key={p.profile_id}
                onClick={() => selectProfile(p)}
                style={{
                  ...chipStyle,
                  background: p.profile_id === selectedId ? "rgba(90,143,108,0.25)" : "rgba(255,255,255,0.06)",
                  borderColor: p.profile_id === selectedId ? "#5a8f6c" : "rgba(255,255,255,0.1)",
                  color: p.profile_id === selectedId ? "#5cb85c" : "#a0b4c8",
                }}
              >
                {p.name} {p.is_default ? "⭐" : ""}
              </button>
            ))}
            <button onClick={resetForm} style={{ ...chipStyle, background: "rgba(255,255,255,0.04)", color: "#6b7f95" }}>
              + 新建
            </button>
          </div>
        </div>
      )}

      {loading && <p style={{ color: "#6b7f95" }}>加载中...</p>}

      {/* Form */}
      <div style={{
        background: "rgba(255,255,255,0.05)",
        borderRadius: 12,
        padding: "1.25rem",
        marginBottom: "1rem",
      }}>
        {/* Name */}
        <FieldLabel>配置名称</FieldLabel>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="例如: 我的 LongCat"
          style={inputStyle}
        />

        {/* Provider preset picker */}
        <FieldLabel>快速选择服务商（推荐）</FieldLabel>
        <div style={{ display: "flex", gap: "0.5rem", marginBottom: "0.75rem", flexWrap: "wrap" }}>
          {listProviderPresets().map((preset) => {
            const isSelected = selectedPresetId === preset.id;
            return (
              <button
                key={preset.id}
                onClick={() => handlePresetSelect(preset.id)}
                title={preset.description}
                style={{
                  ...chipStyle,
                  background: isSelected ? "rgba(90,143,108,0.25)" : "rgba(255,255,255,0.06)",
                  borderColor: isSelected ? "#5a8f6c" : "rgba(255,255,255,0.1)",
                  color: isSelected ? "#5cb85c" : "#a0b4c8",
                  flexDirection: "column",
                  alignItems: "flex-start",
                  gap: "0.15rem",
                }}
              >
                <span style={{ fontWeight: 600, fontSize: "0.85rem" }}>{preset.displayName}</span>
                <span style={{ fontSize: "0.65rem", opacity: 0.7 }}>{preset.defaultModel || "手动配置"}</span>
              </button>
            );
          })}
        </div>

        {/* Provider selector */}
        <FieldLabel>服务商</FieldLabel>
        <div style={{ display: "flex", gap: "0.35rem", marginBottom: "0.5rem", flexWrap: "wrap" }}>
          {Object.entries(PROVIDERS).map(([key, info]) => (
            <button
              key={key}
              onClick={() => handleProviderSwitch(key)}
              style={{
                ...chipStyle,
                background: providerName === key ? "rgba(90,143,108,0.25)" : "rgba(255,255,255,0.06)",
                borderColor: providerName === key ? "#5a8f6c" : "rgba(255,255,255,0.1)",
                color: providerName === key ? "#5cb85c" : "#a0b4c8",
              }}
            >
              {info.label}
            </button>
          ))}
        </div>

        {/* Base URL */}
        <FieldLabel>Base URL {providerName === "custom" ? "(必填)" : "(可留空)"}</FieldLabel>
        <input
          type="text"
          value={baseUrl}
          onChange={(e) => setBaseUrl(e.target.value)}
          placeholder={PROVIDERS[providerName].defaultBaseUrl || "https://api.openai.com/v1"}
          style={inputStyle}
        />

        {/* Model */}
        <FieldLabel>模型名称</FieldLabel>
        <input
          type="text"
          value={model}
          onChange={(e) => setModel(e.target.value)}
          placeholder={PROVIDERS[providerName].defaultModel || "gpt-4.1-mini"}
          style={inputStyle}
        />
        <div style={{ color: "#4a5f75", fontSize: "0.7rem", marginTop: "0.15rem", marginBottom: "0.25rem" }}>
          模型列表自动获取将在后续 provider helper 中实现。目前请手动填写模型名称或使用预设推荐的模型。
        </div>

        {/* API Key */}
        <FieldLabel>
          API Key
          {selectedPresetId && getProviderPreset(selectedPresetId)?.apiKeyHelpUrl && (
            <button
              onClick={async () => {
                setLinkOpenError("");
                const url = getProviderPreset(selectedPresetId)!.apiKeyHelpUrl;
                const result = await openExternalUrl(url);
                if (!result.success) {
                  setLinkOpenError(result.error ?? "无法打开链接");
                }
              }}
              style={{
                background: "none",
                border: "none",
                color: "#5bc0de",
                fontSize: "0.75rem",
                marginLeft: "0.5rem",
                cursor: "pointer",
                textDecoration: "underline",
                padding: 0,
              }}
            >
              获取 API Key →
            </button>
          )}
        </FieldLabel>
        <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
          <input
            type="password"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder={keySaved ? "•••• 已保存" : "sk-..."}
            style={{ ...inputStyle, marginBottom: 0, flex: 1 }}
          />
          {selectedId && (
            <>
              <button onClick={handleSaveKey} disabled={!apiKey.trim()} style={smallButtonStyle}>
                保存密钥
              </button>
              {keySaved && (
                <button onClick={handleDeleteKey} style={{ ...smallButtonStyle, background: "rgba(217,83,79,0.15)", color: "#d9534f", borderColor: "rgba(217,83,79,0.3)" }}>
                  清除
                </button>
              )}
            </>
          )}
        </div>
        <div style={{ color: keySaved ? "#5cb85c" : "#6b7f95", fontSize: "0.7rem", marginTop: "0.3rem" }}>
          {keySaved ? "✓ API Key 已安全保存" : "API Key 未保存 — 请输入并点击「保存密钥」"}
        </div>
        {linkOpenError && (
          <div style={{ color: "#d9534f", fontSize: "0.7rem", marginTop: "0.25rem" }}>
            {linkOpenError}
          </div>
        )}

        {/* Action buttons */}
        <div style={{ display: "flex", gap: "0.5rem", marginTop: "1rem", flexWrap: "wrap" }}>
          <button onClick={handleSaveProfile} disabled={saving} style={primaryButtonStyle}>
            {saving ? "保存中..." : selectedId ? "更新配置" : "创建配置"}
          </button>
          <button onClick={handleTest} disabled={testing} style={testButtonStyle}>
            {testing ? "测试中..." : "测试连接"}
          </button>
          {selectedId && !selectedProfile?.is_default && (
            <button onClick={handleSetDefault} style={smallButtonStyle}>
              设为默认
            </button>
          )}
          {selectedId && (
            <button onClick={handleDeleteProfile} style={{ ...smallButtonStyle, color: "#d9534f" }}>
              删除配置
            </button>
          )}
        </div>
      </div>

      {/* Status message */}
      {statusMsg && (
        <div style={{
          padding: "0.5rem 0.75rem", borderRadius: 8, marginBottom: "0.75rem",
          background: "rgba(255,255,255,0.05)", color: "#a0b4c8", fontSize: "0.8rem",
        }}>
          {statusMsg}
        </div>
      )}

      {/* Test result */}
      {testResult && (
        <div
          style={{
            padding: "1rem", borderRadius: 10, marginBottom: "0.75rem",
            background: testResult.success ? "rgba(92,184,92,0.12)" : "rgba(217,83,79,0.12)",
            border: `1px solid ${testResult.success ? "rgba(92,184,92,0.3)" : "rgba(217,83,79,0.3)"}`,
          }}
        >
          <div style={{ color: testResult.success ? "#5cb85c" : "#d9534f", fontWeight: 600, marginBottom: "0.3rem" }}>
            {testResult.success ? "✓ 连接成功" : "✗ 连接失败"}
          </div>
          <div style={{ color: "#a0b4c8", fontSize: "0.85rem", marginBottom: "0.3rem" }}>
            {testResult.message}
          </div>
          {testResult.latency_ms > 0 && (
            <div style={{ color: "#6b7f95", fontSize: "0.75rem" }}>
              模型: {testResult.model} · 延迟: {testResult.latency_ms}ms
            </div>
          )}
        </div>
      )}

      {testError && (
        <div style={{
          padding: "1rem", borderRadius: 10, marginBottom: "0.75rem",
          background: "rgba(217,83,79,0.12)", border: "1px solid rgba(217,83,79,0.3)",
          color: "#d9534f", fontSize: "0.85rem",
        }}>
          {testError}
        </div>
      )}

      {/* Persona selection */}
      <div style={{
        background: "rgba(255,255,255,0.05)",
        borderRadius: 12,
        padding: "1.25rem",
        marginBottom: "1rem",
      }}>
        <PersonaSelector />
      </div>

      {/* Reopen onboarding */}
      <div style={{
        background: "rgba(255,255,255,0.05)",
        borderRadius: 12,
        padding: "1.25rem",
        marginBottom: "1rem",
      }}>
        <h3 style={{ color: "#a0b4c8", fontSize: "1rem", fontWeight: 600, marginBottom: "0.5rem" }}>
          新手引导
        </h3>
        <p style={{ color: "#6b7f95", fontSize: "0.8rem", marginBottom: "0.75rem", lineHeight: 1.5 }}>
          重新查看新手引导，回顾 Research Pet 的功能介绍。这只会重新显示引导流程，不会删除你的论文、配置或数据。
        </p>
        <button
          onClick={() => {
            resetOnboarding();
            setStatusMsg("新手引导已重置，下次启动或刷新后将重新显示。");
            setTimeout(() => { window.location.reload(); }, 800);
          }}
          style={{
            background: "rgba(255,255,255,0.08)",
            border: "1px solid rgba(255,255,255,0.1)",
            color: "#5bc0de",
            borderRadius: 8,
            padding: "0.4rem 1rem",
            cursor: "pointer",
            fontSize: "0.85rem",
          }}
        >
          重新查看新手引导
        </button>
      </div>

      {/* Help text */}
      <div style={{ marginTop: "1rem", color: "#4a5f75", fontSize: "0.75rem", lineHeight: 1.6 }}>
        <p>支持所有 OpenAI 兼容 API 的服务商。</p>
        <p>API Key 通过操作系统安全存储保存，不会写入普通配置文件或日志。</p>
        <p>推荐使用 LongCat、OpenAI 或 DeepSeek。</p>
      </div>
    </div>
  );
}

function FieldLabel({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ color: "#6b7f95", fontSize: "0.8rem", marginBottom: "0.3rem", marginTop: "0.5rem" }}>
      {children}
    </div>
  );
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

const chipStyle: React.CSSProperties = {
  border: "1px solid rgba(255,255,255,0.1)",
  borderRadius: 8,
  padding: "0.35rem 0.8rem",
  cursor: "pointer",
  fontSize: "0.85rem",
  fontWeight: 600,
  transition: "background 0.15s",
};

const inputStyle: React.CSSProperties = {
  width: "100%",
  background: "rgba(255,255,255,0.06)",
  border: "1px solid rgba(255,255,255,0.1)",
  borderRadius: 8,
  padding: "0.5rem 0.75rem",
  color: "#c8d6e5",
  fontSize: "0.9rem",
  outline: "none",
  marginBottom: "0.25rem",
  boxSizing: "border-box",
};

const primaryButtonStyle: React.CSSProperties = {
  background: "#5a8f6c",
  border: "none",
  color: "#fff",
  borderRadius: 8,
  padding: "0.45rem 1rem",
  cursor: "pointer",
  fontSize: "0.85rem",
  fontWeight: 600,
};

const testButtonStyle: React.CSSProperties = {
  background: "#3a6f8c",
  border: "none",
  color: "#fff",
  borderRadius: 8,
  padding: "0.45rem 1rem",
  cursor: "pointer",
  fontSize: "0.85rem",
  fontWeight: 600,
};

const smallButtonStyle: React.CSSProperties = {
  background: "rgba(255,255,255,0.08)",
  border: "1px solid rgba(255,255,255,0.1)",
  color: "#a0b4c8",
  borderRadius: 8,
  padding: "0.35rem 0.7rem",
  cursor: "pointer",
  fontSize: "0.8rem",
};
