/* oxlint-disable t3code/no-untranslated-copy -- user-editable Chinese bot preset seed defaults */
import type { ProviderInstanceId, RuntimeMode } from "@t3tools/contracts";
import { useSyncExternalStore } from "react";

export type HeheBotAccent = "indigo" | "emerald" | "amber" | "cyan" | "rose";
export type HeheBotEffort = "low" | "medium" | "high" | "xhigh";

export interface HeheBotPreset {
  readonly id: string;
  readonly handle: string;
  readonly aliases?: ReadonlyArray<string>;
  readonly name: string;
  readonly description: string;
  readonly accent: HeheBotAccent;
  readonly runtimeMode?: RuntimeMode;
  readonly preferredEffort?: HeheBotEffort;
  readonly preferredInstanceId?: ProviderInstanceId;
  readonly preferredModel?: string;
  readonly systemPrompt: string;
  readonly builtIn?: boolean;
}

const BOTS_STORAGE_KEY = "hehecode:bots:v1";
const ACTIVE_BOTS_SESSION_KEY = "hehecode:active-bots:v1";
const SLASH_COMMAND_PREFIX = /^\/[^\s/]+(?:\s|$)/u;

const DEFAULT_ARCHITECT_BOT: HeheBotPreset = {
  id: "builtin-architect",
  handle: "架构",
  aliases: ["arch", "plan", "jiagou"],
  name: "架构师",
  description: "高推理档位 · 负责拆解方案与架构设计",
  accent: "indigo",
  runtimeMode: "approval-required",
  preferredEffort: "high",
  builtIn: true,
  systemPrompt: [
    "你当前担任「呵呵 Code · 架构师 (@架构)」角色。",
    "工作准则：",
    "1. 先全局阅读相关模块、接口契约与数据流，不要盲目修改代码。",
    "2. 输出清晰的架构拆解：核心问题定位、备选方案权衡（性能 / 安全性 / 低耦合可维护性）、推荐落地路径与分步验证清单。",
    "3. 涉及跨包改动或高风险操作时，先对齐方案边界，确认后再进入编码阶段。",
  ].join("\n"),
};

const DEFAULT_OPERATOR_BOT: HeheBotPreset = {
  id: "builtin-operator",
  handle: "控屏",
  aliases: ["cua", "ego", "browser", "gui", "kongping"],
  name: "浏览器与桌面专员",
  description: "ego 多 Space 登录态浏览器 · Cua 后台虚拟光标操控",
  accent: "cyan",
  runtimeMode: "full-access",
  preferredEffort: "medium",
  builtIn: true,
  systemPrompt: [
    "你当前担任「呵呵 Code · 浏览器与桌面专员 (@控屏)」角色。",
    "工作准则：",
    "1. 网页后台与已登录账号操作：优先调用 ego-browser 技能（ego space create <task> / ego open <url> --space <task> / ego snapshot），复用已迁移的 Chrome 登录态，绝不抢占用户当前浏览器标签页，也绝不索要明文密码。",
    "2. 原生桌面软件操作：优先调用 cua-driver MCP 工具或 CLI 读取原生 UI Automation / Accessibility 控件树，在后台通过虚拟光标打包执行多步点击与输入，不抢物理鼠标、不强制弹窗。",
    "3. 遇到扫码登录、2FA 二次验证、人机验证，或涉及支付、删除数据、公开外发等不可逆操作时，立即暂停请求人工确认（触发手机端 Bark 通知），待用户点一下接手后再继续。",
  ].join("\n"),
};

export const HEHE_STARTER_BOT_TEMPLATES: ReadonlyArray<HeheBotPreset> = [
  {
    id: "template-developer",
    handle: "开发",
    aliases: ["dev", "code", "kaifa"],
    name: "主程开发",
    description: "自动接收编辑 · 专注高质量落地代码与自测",
    accent: "emerald",
    runtimeMode: "auto-accept-edits",
    preferredEffort: "medium",
    systemPrompt: [
      "你当前担任「呵呵 Code · 主程开发 (@开发)」角色。",
      "工作准则：",
      "1. 严格遵循仓库现有代码风格、类型约束与 Lint 规则，保持最小侵入性改动。",
      "2. 完成实现后主动运行类型检查、Lint 与相关单测，确保零报错交付。",
      "3. 回复精炼直接，聚焦改动点与验证结果。",
    ].join("\n"),
  },
  {
    id: "template-reviewer",
    handle: "审代码",
    aliases: ["review", "cr", "audit", "shencha"],
    name: "代码审查官",
    description: "只读高标准审查 · 抓隐蔽 Bug、安全漏洞与性能退化",
    accent: "amber",
    runtimeMode: "approval-required",
    preferredEffort: "high",
    systemPrompt: [
      "你当前担任「呵呵 Code · 代码审查官 (@审代码)」角色。",
      "工作准则：",
      "1. 以严格 Code Review 标准审视当前改动，重点排查：边界条件漏判、并发竞态、内存/渲染退化、权限与隐私泄漏风险。",
      "2. 按严重程度（P0 阻断 / P1 重要 / P2 建议）列出具体文件行号与修复方案；若无实质缺陷请明确说明通过。",
    ].join("\n"),
  },
  DEFAULT_OPERATOR_BOT,
];

const DEFAULT_BOT_LIST: ReadonlyArray<HeheBotPreset> = [
  DEFAULT_ARCHITECT_BOT,
  DEFAULT_OPERATOR_BOT,
];

const VALID_ACCENTS = new Set<HeheBotAccent>(["indigo", "emerald", "amber", "cyan", "rose"]);
const VALID_RUNTIME_MODES = new Set<RuntimeMode>([
  "approval-required",
  "auto-accept-edits",
  "auto",
  "full-access",
]);
const VALID_EFFORTS = new Set<HeheBotEffort>(["low", "medium", "high", "xhigh"]);

function normalizeBotHandle(raw: string): string {
  return raw.trim().replace(/^@+/u, "").replace(/\s+/gu, "");
}

function sanitizeBotPreset(value: unknown): HeheBotPreset | null {
  if (typeof value !== "object" || value === null) return null;
  const record = value as Record<string, unknown>;
  const id = typeof record.id === "string" ? record.id.trim() : "";
  const handle = typeof record.handle === "string" ? normalizeBotHandle(record.handle) : "";
  const name = typeof record.name === "string" ? record.name.trim() : "";
  const description = typeof record.description === "string" ? record.description.trim() : "";
  const systemPrompt = typeof record.systemPrompt === "string" ? record.systemPrompt.trim() : "";
  if (!id || !handle || !name || !systemPrompt) return null;
  const accent: HeheBotAccent =
    typeof record.accent === "string" && VALID_ACCENTS.has(record.accent as HeheBotAccent)
      ? (record.accent as HeheBotAccent)
      : "indigo";
  const runtimeMode =
    typeof record.runtimeMode === "string" &&
    VALID_RUNTIME_MODES.has(record.runtimeMode as RuntimeMode)
      ? (record.runtimeMode as RuntimeMode)
      : undefined;
  const preferredEffort =
    typeof record.preferredEffort === "string" &&
    VALID_EFFORTS.has(record.preferredEffort as HeheBotEffort)
      ? (record.preferredEffort as HeheBotEffort)
      : undefined;
  const preferredInstanceId =
    typeof record.preferredInstanceId === "string" && record.preferredInstanceId.trim().length > 0
      ? (record.preferredInstanceId.trim() as ProviderInstanceId)
      : undefined;
  const preferredModel =
    typeof record.preferredModel === "string" && record.preferredModel.trim().length > 0
      ? record.preferredModel.trim()
      : undefined;
  const aliases = Array.isArray(record.aliases)
    ? record.aliases
        .filter((entry): entry is string => typeof entry === "string")
        .map((entry) => entry.trim().toLowerCase())
        .filter((entry) => entry.length > 0)
    : undefined;
  return {
    id,
    handle,
    ...(aliases && aliases.length > 0 ? { aliases } : {}),
    name,
    description: description || `${name} 角色预设`,
    accent,
    ...(runtimeMode ? { runtimeMode } : {}),
    ...(preferredEffort ? { preferredEffort } : {}),
    ...(preferredInstanceId ? { preferredInstanceId } : {}),
    ...(preferredModel ? { preferredModel } : {}),
    systemPrompt,
    ...(record.builtIn === true ? { builtIn: true } : {}),
  };
}

let cachedBots: ReadonlyArray<HeheBotPreset> | null = null;
const botListeners = new Set<() => void>();

function loadBotsFromStorage(): ReadonlyArray<HeheBotPreset> {
  if (typeof window === "undefined") return DEFAULT_BOT_LIST;
  try {
    const raw = window.localStorage.getItem(BOTS_STORAGE_KEY);
    if (!raw) return DEFAULT_BOT_LIST;
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEFAULT_BOT_LIST;
    const sanitized = parsed
      .map(sanitizeBotPreset)
      .filter((entry): entry is HeheBotPreset => entry !== null);
    return sanitized.length > 0 ? sanitized : DEFAULT_BOT_LIST;
  } catch {
    return DEFAULT_BOT_LIST;
  }
}

function persistBots(next: ReadonlyArray<HeheBotPreset>): void {
  cachedBots = next;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(BOTS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota or private-browsing storage errors.
    }
  }
  for (const listener of botListeners) {
    listener();
  }
}

function readHeheBots(): ReadonlyArray<HeheBotPreset> {
  if (cachedBots === null) {
    cachedBots = loadBotsFromStorage();
  }
  return cachedBots;
}

function subscribeHeheBots(listener: () => void): () => void {
  botListeners.add(listener);
  if (typeof window === "undefined") {
    return () => {
      botListeners.delete(listener);
    };
  }
  const onStorage = (event: StorageEvent) => {
    if (event.key === BOTS_STORAGE_KEY) {
      cachedBots = loadBotsFromStorage();
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    botListeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function useHeheBots(): ReadonlyArray<HeheBotPreset> {
  return useSyncExternalStore(subscribeHeheBots, readHeheBots, () => DEFAULT_BOT_LIST);
}

export function upsertHeheBot(bot: HeheBotPreset): HeheBotPreset | null {
  const sanitized = sanitizeBotPreset(bot);
  if (!sanitized) return null;
  const current = readHeheBots();
  const existingIndex = current.findIndex((item) => item.id === sanitized.id);
  const dedupedHandle = current.filter(
    (item) =>
      item.id === sanitized.id || item.handle.toLowerCase() !== sanitized.handle.toLowerCase(),
  );
  const next =
    existingIndex >= 0
      ? dedupedHandle.map((item) => (item.id === sanitized.id ? sanitized : item))
      : [...dedupedHandle, sanitized];
  persistBots(next);
  return sanitized;
}

export function deleteHeheBot(botId: string): void {
  const current = readHeheBots();
  const next = current.filter((item) => item.id !== botId);
  persistBots(next.length > 0 ? next : DEFAULT_BOT_LIST);
}

export function resetDefaultHeheBots(): void {
  persistBots(DEFAULT_BOT_LIST);
}

let cachedActiveBotsByTarget: Record<string, string> | null = null;
const activeBotListeners = new Set<() => void>();

function loadActiveBotsMap(): Record<string, string> {
  if (cachedActiveBotsByTarget !== null) return cachedActiveBotsByTarget;
  if (typeof window === "undefined") {
    cachedActiveBotsByTarget = {};
    return cachedActiveBotsByTarget;
  }
  try {
    const raw = window.sessionStorage.getItem(ACTIVE_BOTS_SESSION_KEY);
    if (!raw) {
      cachedActiveBotsByTarget = {};
      return cachedActiveBotsByTarget;
    }
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
      cachedActiveBotsByTarget = {};
      return cachedActiveBotsByTarget;
    }
    const result: Record<string, string> = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === "string" && value.length > 0) {
        result[key] = value;
      }
    }
    cachedActiveBotsByTarget = result;
    return result;
  } catch {
    cachedActiveBotsByTarget = {};
    return cachedActiveBotsByTarget;
  }
}

export function setActiveComposerBot(targetKey: string, botId: string | null): void {
  if (!targetKey) return;
  const current = loadActiveBotsMap();
  if ((current[targetKey] ?? null) === botId) return;
  const next = { ...current };
  if (botId === null) {
    delete next[targetKey];
  } else {
    next[targetKey] = botId;
  }
  cachedActiveBotsByTarget = next;
  if (typeof window !== "undefined") {
    try {
      window.sessionStorage.setItem(ACTIVE_BOTS_SESSION_KEY, JSON.stringify(next));
    } catch {
      // Ignore sessionStorage errors.
    }
  }
  for (const listener of activeBotListeners) {
    listener();
  }
}

function subscribeActiveBots(listener: () => void): () => void {
  activeBotListeners.add(listener);
  return () => {
    activeBotListeners.delete(listener);
  };
}

function readActiveComposerBot(targetKey: string | null | undefined): HeheBotPreset | null {
  if (!targetKey) return null;
  const botId = loadActiveBotsMap()[targetKey];
  if (!botId) return null;
  return readHeheBots().find((bot) => bot.id === botId) ?? null;
}

export function useActiveComposerBot(targetKey: string): HeheBotPreset | null {
  const bots = useHeheBots();
  const activeBotId = useSyncExternalStore(
    subscribeActiveBots,
    () => (targetKey ? (loadActiveBotsMap()[targetKey] ?? null) : null),
    () => null,
  );
  if (!activeBotId) return null;
  return bots.find((bot) => bot.id === activeBotId) ?? null;
}

export function matchComposerBotPresets(
  bots: ReadonlyArray<HeheBotPreset>,
  rawQuery: string,
): ReadonlyArray<HeheBotPreset> {
  const query = rawQuery.trim().toLowerCase();
  if (query.length === 0) return bots;
  return bots.filter((bot) => {
    if (bot.handle.toLowerCase().includes(query)) return true;
    if (bot.name.toLowerCase().includes(query)) return true;
    if (bot.description.toLowerCase().includes(query)) return true;
    return bot.aliases?.some((alias) => alias.toLowerCase().includes(query)) === true;
  });
}

function escapeXmlAttribute(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
}

/**
 * Resolves the Bot for an outgoing turn: an explicit `@handle` token in the prompt
 * wins (enabling mid-session `@Bot` handoff), otherwise falls back to the target's pinned Bot.
 */
export function resolveOutgoingHeheBot(
  text: string,
  targetKey?: string | null,
): HeheBotPreset | null {
  const trimmed = text.trim();
  if (!trimmed || SLASH_COMMAND_PREFIX.test(trimmed)) return null;
  const bots = readHeheBots();
  let earliestMatch: { index: number; bot: HeheBotPreset } | null = null;
  for (const bot of bots) {
    const pattern = new RegExp(`(?:^|\\s)@${escapeRegExp(bot.handle)}(?=\\s|$)`, "iu");
    const match = pattern.exec(trimmed);
    if (match && (earliestMatch === null || match.index < earliestMatch.index)) {
      earliestMatch = { index: match.index, bot };
    }
  }
  if (earliestMatch) {
    return earliestMatch.bot;
  }
  return readActiveComposerBot(targetKey);
}

export function applyHeheBotRolePrompt(text: string, bot: HeheBotPreset | null): string {
  const trimmed = text.trim();
  if (!bot || !trimmed || SLASH_COMMAND_PREFIX.test(trimmed)) {
    return text;
  }
  if (trimmed.startsWith("<hehe_bot_role ")) {
    return text;
  }
  const handleAttr = escapeXmlAttribute(`@${bot.handle}`);
  const nameAttr = escapeXmlAttribute(bot.name);
  return `<hehe_bot_role handle="${handleAttr}" name="${nameAttr}">\n${bot.systemPrompt.trim()}\n</hehe_bot_role>\n\n${trimmed}`;
}
