import type { PetPersona, PetCopywritingPack, PetSkin } from "./personaTypes";

// ── Built-in Personas ──────────────────────────────────────────────

const GUGU_DEFAULT: PetPersona = {
  id: "gugu-default",
  displayName: "咕咕小企鹅",
  speciesOrStyleFamily: "penguin",
  tone: "cute",
  visualThemeId: "gugu-emoji",
  motionSetId: "gugu-static",
  copywritingPackId: "gugu-cute",
  isDefault: true,
};

const PROFESSIONAL_MINIMAL: PetPersona = {
  id: "professional-minimal",
  displayName: "科研助手",
  speciesOrStyleFamily: "minimal-dot",
  tone: "minimal",
  visualThemeId: "pro-minimal",
  motionSetId: "pro-static",
  copywritingPackId: "pro-minimal",
  isDefault: false,
};

// ── Built-in Copywriting Packs ─────────────────────────────────────

const GUGU_CUTE_COPY: PetCopywritingPack = {
  id: "gugu-cute",
  assistantName: "咕咕",
  tagline: "你的科研小伙伴",
  quickReadActionName: "让咕咕快速读一下",
  deepReadActionName: "让咕咕深度阅读",
  askPaperActionName: "问问咕咕这篇论文",
  archiveSuggestionActionName: "咕咕建议归档",
  idleMessage: "咕咕在等你...",
  loadingMessage: "咕咕正在检查...",
  importingMessage: "咕咕正在导入文件...",
  parsingMessage: "咕咕正在解析文档...",
  readingMessage: "咕咕正在阅读中，请稍候...",
  thinkingMessage: "咕咕正在思考...",
  recommendingMessage: "咕咕正在看看有没有合适的项目...",
  doneMessage: "咕咕准备好了！",
  warningMessage: "咕咕觉得有点不对劲...",
  errorMessage: "咕咕遇到问题了...",
  restingMessage: "咕咕在休息中...",
};

const PRO_MINIMAL_COPY: PetCopywritingPack = {
  id: "pro-minimal",
  assistantName: "科研助手",
  tagline: "专注论文阅读",
  quickReadActionName: "快速阅读",
  deepReadActionName: "深度阅读",
  askPaperActionName: "询问本文",
  archiveSuggestionActionName: "归档建议",
  idleMessage: "就绪，等待指令。",
  loadingMessage: "检查中...",
  importingMessage: "导入文件中...",
  parsingMessage: "解析文档中...",
  readingMessage: "阅读中，请稍候...",
  thinkingMessage: "分析中...",
  recommendingMessage: "评估归档选项...",
  doneMessage: "操作完成。",
  warningMessage: "注意：检测到异常。",
  errorMessage: "出现错误。",
  restingMessage: "待机中。",
};

// ── Built-in Skins (placeholder) ───────────────────────────────────

const GUGU_EMOJI_SKIN: PetSkin = {
  id: "gugu-emoji",
  displayName: "咕咕默认",
  assetStyle: "emoji",
  fallbackMode: "badge-overlay",
  stateAssetMap: {
    idle: "🐧",
    loading: "🐧",
    importing: "🐧",
    parsing: "🐧",
    reading: "🐧",
    thinking: "🐧",
    recommending: "🐧",
    done: "🐧",
    warning: "🐧",
    error: "🐧",
    resting: "🐧",
  },
};

const PRO_MINIMAL_SKIN: PetSkin = {
  id: "pro-minimal",
  displayName: "极简",
  assetStyle: "css_placeholder",
  fallbackMode: "effect-only",
  stateAssetMap: {
    idle: "●",
    loading: "◐",
    importing: "◐",
    parsing: "◐",
    reading: "◐",
    thinking: "◐",
    recommending: "◐",
    done: "○",
    warning: "△",
    error: "✕",
    resting: "○",
  },
};

// ── Registry ───────────────────────────────────────────────────────

const personas: Map<string, PetPersona> = new Map([
  [GUGU_DEFAULT.id, GUGU_DEFAULT],
  [PROFESSIONAL_MINIMAL.id, PROFESSIONAL_MINIMAL],
]);

const copywritingPacks: Map<string, PetCopywritingPack> = new Map([
  [GUGU_CUTE_COPY.id, GUGU_CUTE_COPY],
  [PRO_MINIMAL_COPY.id, PRO_MINIMAL_COPY],
]);

const skins: Map<string, PetSkin> = new Map([
  [GUGU_EMOJI_SKIN.id, GUGU_EMOJI_SKIN],
  [PRO_MINIMAL_SKIN.id, PRO_MINIMAL_SKIN],
]);

// ── Active Persona (frontend-only, persisted to localStorage) ──────

export const PERSONA_STORAGE_KEY = "research_pet.active_persona_id";

let activePersonaId = GUGU_DEFAULT.id;

function loadFromStorage(): string | null {
  try {
    if (typeof localStorage !== "undefined") {
      return localStorage.getItem(PERSONA_STORAGE_KEY);
    }
  } catch {
    // localStorage unavailable (e.g. SSR, sandboxed iframe)
  }
  return null;
}

function saveToStorage(personaId: string): void {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(PERSONA_STORAGE_KEY, personaId);
    }
  } catch {
    // storage full or unavailable — silently ignore, in-memory state still works
  }
}

export function initPersonaFromStorage(): void {
  const stored = loadFromStorage();
  if (stored && personas.has(stored)) {
    activePersonaId = stored;
  }
}

// ── Public API ─────────────────────────────────────────────────────

export function getActivePersona(): PetPersona {
  return personas.get(activePersonaId) ?? GUGU_DEFAULT;
}

export function setActivePersona(personaId: string): void {
  if (personas.has(personaId)) {
    activePersonaId = personaId;
    saveToStorage(personaId);
  }
}

export function getPersonaCopywritingPack(personaId?: string): PetCopywritingPack {
  const persona = personaId ? personas.get(personaId) : getActivePersona();
  if (!persona) return GUGU_CUTE_COPY;
  return copywritingPacks.get(persona.copywritingPackId) ?? GUGU_CUTE_COPY;
}

export function getPersonaSkin(personaId?: string): PetSkin {
  const persona = personaId ? personas.get(personaId) : getActivePersona();
  if (!persona) return GUGU_EMOJI_SKIN;
  return skins.get(persona.visualThemeId) ?? GUGU_EMOJI_SKIN;
}

export type CopyKey =
  | "assistantName"
  | "tagline"
  | "quickReadActionName"
  | "deepReadActionName"
  | "askPaperActionName"
  | "archiveSuggestionActionName"
  | "idleMessage"
  | "loadingMessage"
  | "importingMessage"
  | "parsingMessage"
  | "readingMessage"
  | "thinkingMessage"
  | "recommendingMessage"
  | "doneMessage"
  | "warningMessage"
  | "errorMessage"
  | "restingMessage";

export function resolvePetCopy(personaId: string, key: CopyKey): string {
  const pack = getPersonaCopywritingPack(personaId);
  return pack[key];
}

export function listPersonas(): PetPersona[] {
  return Array.from(personas.values());
}
