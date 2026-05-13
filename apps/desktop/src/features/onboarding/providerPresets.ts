/** Phase 5-C1.1: Frontend provider presets — convenience defaults only.
 *  Presets fill form fields; user can manually edit base_url/model after selection.
 *  No API keys stored here. No guarantee of provider availability implied. */

export interface ProviderPreset {
  id: string;
  displayName: string;
  description: string;
  apiKeyHelpUrl: string;
  defaultBaseUrl: string;
  recommendedModels: string[];
  defaultModel: string;
  isCustom: boolean;
}

const PRESETS: ProviderPreset[] = [
  {
    id: "longcat",
    displayName: "LongCat",
    description: "OpenAI 兼容 API，适合中文论文阅读与分析",
    apiKeyHelpUrl: "https://longcat.chat/platform/api_keys",
    defaultBaseUrl: "https://api.longcat.chat/openai",
    recommendedModels: ["LongCat-Flash-Lite"],
    defaultModel: "LongCat-Flash-Lite",
    isCustom: false,
  },
  {
    id: "deepseek",
    displayName: "DeepSeek",
    description: "高性价比大模型，支持长上下文",
    apiKeyHelpUrl: "https://platform.deepseek.com/api_keys",
    defaultBaseUrl: "https://api.deepseek.com",
    recommendedModels: ["deepseek-chat", "deepseek-reasoner"],
    defaultModel: "deepseek-chat",
    isCustom: false,
  },
  {
    id: "openai",
    displayName: "OpenAI",
    description: "GPT 系列模型，广泛兼容",
    apiKeyHelpUrl: "https://platform.openai.com/api-keys",
    defaultBaseUrl: "https://api.openai.com/v1",
    recommendedModels: ["gpt-4.1-mini", "gpt-4.1", "gpt-4o"],
    defaultModel: "gpt-4.1-mini",
    isCustom: false,
  },
  {
    id: "custom",
    displayName: "自定义",
    description: "手动填写 Base URL 和模型名称",
    apiKeyHelpUrl: "",
    defaultBaseUrl: "",
    recommendedModels: [],
    defaultModel: "",
    isCustom: true,
  },
];

export function listProviderPresets(): ProviderPreset[] {
  return PRESETS;
}

export function getProviderPreset(id: string): ProviderPreset | undefined {
  return PRESETS.find((p) => p.id === id);
}
