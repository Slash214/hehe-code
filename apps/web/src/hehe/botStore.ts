/* oxlint-disable t3code/no-untranslated-copy -- user-editable Chinese bot, guardrail, and quick-prompt defaults */
import {
  isProviderAvailable,
  type HeheBotSettingEntry,
  type HeheProjectGuardrailEntry,
  type HeheQuickPromptEntry,
  type HeheStudioSettings,
  type ProviderDriverKind,
  type ProviderInstanceId,
  type RuntimeMode,
  type ServerProvider,
} from "@t3tools/contracts";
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
  readonly preferredDriver?: ProviderDriverKind;
  readonly preferredInstanceId?: ProviderInstanceId;
  readonly preferredModel?: string;
  readonly systemPrompt: string;
  readonly builtIn?: boolean;
}

export interface HeheProjectGuardrail {
  readonly projectKey: string;
  readonly label: string;
  readonly enabled: boolean;
  readonly rulesPrompt: string;
  readonly forbiddenGlobs: ReadonlyArray<string>;
  readonly sharedScratchpad: string;
}

export interface HeheQuickPrompt {
  readonly id: string;
  readonly title: string;
  readonly prompt: string;
  readonly botHandle?: string;
}

export interface HeheHandoffRequest {
  readonly mode: "implement" | "review" | "custom";
  readonly botHandle?: string;
  readonly prompt: string;
  readonly avoidDriver?: ProviderDriverKind | null;
}

const BOTS_STORAGE_KEY = "hehecode:bots:v1";
const GUARDRAILS_STORAGE_KEY = "hehecode:guardrails:v1";
const QUICK_PROMPTS_STORAGE_KEY = "hehecode:quick-prompts:v1";
const ACTIVE_BOTS_SESSION_KEY = "hehecode:active-bots:v1";
const SLASH_COMMAND_PREFIX = /^\/[^\s/]+(?:\s|$)/u;

const HEHE_OFFICIAL_DRIVER_LABELS: Readonly<Record<string, string>> = {
  codex: "Codex (GPT)",
  cursor: "Grok Build (Cursor)",
  antigravity: "Antigravity (Gemini)",
  claudeAgent: "Claude",
  opencode: "OpenCode",
};

export function formatHeheDriverLabel(driver: string | null | undefined): string {
  if (!driver) return "跟随当前引擎";
  return HEHE_OFFICIAL_DRIVER_LABELS[driver] ?? driver;
}

const DEFAULT_EXPLORER_BOT: HeheBotPreset = {
  id: "builtin-explorer",
  handle: "探索",
  aliases: ["explore", "gemini", "agy", "tansuo"],
  name: "全仓探索与原型官",
  description: "Antigravity (Gemini) · 超长上下文梳理双端仓库、原型与接口",
  accent: "rose",
  runtimeMode: "approval-required",
  preferredEffort: "medium",
  preferredDriver: "antigravity" as ProviderDriverKind,
  builtIn: true,
  systemPrompt: [
    "你当前担任「呵呵 Code · 全仓探索与原型官 (@探索)」角色。",
    "工作准则：",
    "1. 充分发挥大上下文检索与跨模块关联优势，全面梳理多仓库目录结构、数据实体、接口契约与离线原型。",
    "2. 默认保持只读调查，不擅自改动业务代码；输出带精确文件路径与行号的核对清单和差异点报告。",
  ].join("\n"),
};

const DEFAULT_ARCHITECT_BOT: HeheBotPreset = {
  id: "builtin-architect",
  handle: "架构",
  aliases: ["arch", "plan", "jiagou"],
  name: "架构师",
  description: "高推理档位 · 负责拆解方案与架构设计",
  accent: "indigo",
  runtimeMode: "approval-required",
  preferredEffort: "high",
  preferredDriver: "codex" as ProviderDriverKind,
  builtIn: true,
  systemPrompt: [
    "你当前担任「呵呵 Code · 架构师 (@架构)」角色。",
    "工作准则：",
    "1. 先全局阅读相关模块、接口契约与数据流，不要盲目修改代码。",
    "2. 输出清晰的架构拆解：核心问题定位、备选方案权衡（性能 / 安全性 / 低耦合可维护性）、推荐落地路径与分步验证清单。",
    "3. 涉及跨包改动或高风险操作时，先对齐方案边界，确认后再进入编码阶段。",
  ].join("\n"),
};

const DEFAULT_DEVELOPER_BOT: HeheBotPreset = {
  id: "builtin-developer",
  handle: "开发",
  aliases: ["dev", "code", "gpt", "codex", "kaifa"],
  name: "主程开发",
  description: "Codex (GPT) · 自动接收编辑 · 高效落地代码与编译自测",
  accent: "emerald",
  runtimeMode: "auto-accept-edits",
  preferredEffort: "medium",
  preferredDriver: "codex" as ProviderDriverKind,
  builtIn: true,
  systemPrompt: [
    "你当前担任「呵呵 Code · 主程开发 (@开发)」角色。",
    "工作准则：",
    "1. 严格遵循仓库现有代码风格、项目禁改红线、包名隔离规范与 Lint 规则，保持最小侵入性改动。",
    "2. 完成实现后主动运行类型检查、Lint 与相关单测，确保零报错交付。",
    "3. 回复精炼直接，聚焦改动点与验证结果。",
  ].join("\n"),
};

const DEFAULT_REVIEWER_BOT: HeheBotPreset = {
  id: "builtin-reviewer",
  handle: "审代码",
  aliases: ["review", "cr", "grok", "audit", "shencha"],
  name: "异构审查官",
  description: "Grok Build (Cursor) · 跨模型独立盲审 Diff 与红线越界",
  accent: "amber",
  runtimeMode: "approval-required",
  preferredEffort: "high",
  preferredDriver: "cursor" as ProviderDriverKind,
  builtIn: true,
  systemPrompt: [
    "你当前担任「呵呵 Code · 异构审查官 (@审代码)」角色。",
    "工作准则：",
    "1. 以严格异构交叉 Code Review 标准审视当前改动，重点排查：是否触碰禁改红线路径、接口字段遗漏、边界条件漏判、并发竞态与性能退化。",
    "2. 按严重程度（P0 阻断 / P1 重要 / P2 建议）列出具体文件行号与修复方案；若无实质缺陷请明确说明通过。",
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
  DEFAULT_EXPLORER_BOT,
  DEFAULT_ARCHITECT_BOT,
  DEFAULT_DEVELOPER_BOT,
  DEFAULT_REVIEWER_BOT,
  DEFAULT_OPERATOR_BOT,
];

const DEFAULT_BOT_LIST: ReadonlyArray<HeheBotPreset> = [
  DEFAULT_ARCHITECT_BOT,
  DEFAULT_DEVELOPER_BOT,
  DEFAULT_REVIEWER_BOT,
  DEFAULT_EXPLORER_BOT,
  DEFAULT_OPERATOR_BOT,
];

const DEFAULT_QUICK_PROMPTS: ReadonlyArray<HeheQuickPrompt> = [
  {
    id: "qp-handoff-summary",
    title: "输出交接进度速览",
    prompt:
      "请汇总当前已完成事项、Git 分支状态、已对齐的接口结论与下一步待办清单，输出结构清晰的交接进度速览。",
  },
  {
    id: "qp-api-check",
    title: "对照文档逐项核对接口",
    botHandle: "探索",
    prompt:
      "@探索 请对照接口文档与现有代码实体/页面调用，逐项核对请求路径、入参、返回字段及异常兜底是否有遗漏。",
  },
  {
    id: "qp-guardrail-review",
    title: "异构盲审 Diff 与红线自查",
    botHandle: "审代码",
    prompt:
      "@审代码 请检查当前 git status 与 git diff 的全部未提交改动，核查是否越界修改禁改模块，并排查潜在边界 Bug。",
  },
  {
    id: "qp-implement-plan",
    title: "按敲定方案分步落地",
    botHandle: "开发",
    prompt:
      "@开发 请严格按照上方敲定的技术方案与项目代码隔离规范分步实现代码，完成后运行类型检查与编译验证。",
  },
];

export type HeheQuickPromptIconKind = "clipboard" | "search" | "shield" | "code" | "terminal";

export function resolveQuickPromptIconKind(entry: HeheQuickPrompt): HeheQuickPromptIconKind {
  if (
    entry.id === "qp-handoff-summary" ||
    entry.title.includes("交接") ||
    entry.title.includes("总结")
  ) {
    return "clipboard";
  }
  if (entry.id === "qp-api-check" || entry.botHandle === "探索" || entry.title.includes("核对")) {
    return "search";
  }
  if (
    entry.id === "qp-guardrail-review" ||
    entry.botHandle === "审代码" ||
    entry.title.includes("审")
  ) {
    return "shield";
  }
  if (
    entry.id === "qp-implement-plan" ||
    entry.botHandle === "开发" ||
    entry.title.includes("落地")
  ) {
    return "code";
  }
  return "terminal";
}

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
  const preferredDriver =
    typeof record.preferredDriver === "string" && record.preferredDriver.trim().length > 0
      ? (record.preferredDriver.trim() as ProviderDriverKind)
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
    ...(preferredDriver ? { preferredDriver } : {}),
    ...(preferredInstanceId ? { preferredInstanceId } : {}),
    ...(preferredModel ? { preferredModel } : {}),
    systemPrompt,
    ...(record.builtIn === true ? { builtIn: true } : {}),
  };
}

function sanitizeGuardrail(value: unknown): HeheProjectGuardrail | null {
  if (typeof value !== "object" || value === null) return null;
  const record = value as Record<string, unknown>;
  const projectKey = typeof record.projectKey === "string" ? record.projectKey.trim() : "";
  if (!projectKey) return null;
  const label = typeof record.label === "string" ? record.label.trim() : projectKey;
  const enabled = record.enabled !== false;
  const rulesPrompt = typeof record.rulesPrompt === "string" ? record.rulesPrompt.trim() : "";
  const sharedScratchpad =
    typeof record.sharedScratchpad === "string" ? record.sharedScratchpad.trim() : "";
  const forbiddenGlobs = Array.isArray(record.forbiddenGlobs)
    ? record.forbiddenGlobs
        .filter((entry): entry is string => typeof entry === "string")
        .map((entry) => entry.trim())
        .filter((entry) => entry.length > 0)
    : [];
  return {
    projectKey,
    label: label || projectKey,
    enabled,
    rulesPrompt,
    forbiddenGlobs,
    sharedScratchpad,
  };
}

function stripLeadingEmoji(raw: string): string {
  return raw.replace(/^[\p{Extended_Pictographic}\uFE0F\u200D]+\s*/gu, "").trim();
}

function sanitizeQuickPrompt(value: unknown): HeheQuickPrompt | null {
  if (typeof value !== "object" || value === null) return null;
  const record = value as Record<string, unknown>;
  const id = typeof record.id === "string" ? record.id.trim() : "";
  const title = typeof record.title === "string" ? stripLeadingEmoji(record.title) : "";
  const prompt = typeof record.prompt === "string" ? record.prompt.trim() : "";
  if (!id || !title || !prompt) return null;
  const botHandle =
    typeof record.botHandle === "string" && normalizeBotHandle(record.botHandle).length > 0
      ? normalizeBotHandle(record.botHandle)
      : undefined;
  return {
    id,
    title,
    prompt,
    ...(botHandle ? { botHandle } : {}),
  };
}

let cachedBots: ReadonlyArray<HeheBotPreset> | null = null;
let cachedGuardrails: ReadonlyArray<HeheProjectGuardrail> | null = null;
let cachedQuickPrompts: ReadonlyArray<HeheQuickPrompt> | null = null;
let activeProjectLookupKeys: ReadonlyArray<string> = [];
let serverStudioPersistenceCallback:
  | ((patch: {
      bots?: ReadonlyArray<HeheBotSettingEntry> | null;
      guardrails?: ReadonlyArray<HeheProjectGuardrailEntry>;
      quickPrompts?: ReadonlyArray<HeheQuickPromptEntry> | null;
    }) => void)
  | null = null;

const botListeners = new Set<() => void>();
const guardrailListeners = new Set<() => void>();
const quickPromptListeners = new Set<() => void>();
const handoffListeners = new Set<(request: HeheHandoffRequest) => void>();

function notifySet(listeners: ReadonlySet<() => void>): void {
  for (const listener of listeners) {
    listener();
  }
}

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
    if (sanitized.length === 0) return DEFAULT_BOT_LIST;
    // Upgrade legacy 2-bot default seed seamlessly to include the 5 built-in roles.
    const existingHandles = new Set(sanitized.map((item) => item.handle.toLowerCase()));
    const merged = [...sanitized];
    for (const builtin of DEFAULT_BOT_LIST) {
      if (!existingHandles.has(builtin.handle.toLowerCase())) {
        merged.push(builtin);
      }
    }
    return merged;
  } catch {
    return DEFAULT_BOT_LIST;
  }
}

function loadGuardrailsFromStorage(): ReadonlyArray<HeheProjectGuardrail> {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(GUARDRAILS_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map(sanitizeGuardrail)
      .filter((entry): entry is HeheProjectGuardrail => entry !== null);
  } catch {
    return [];
  }
}

function loadQuickPromptsFromStorage(): ReadonlyArray<HeheQuickPrompt> {
  if (typeof window === "undefined") return DEFAULT_QUICK_PROMPTS;
  try {
    const raw = window.localStorage.getItem(QUICK_PROMPTS_STORAGE_KEY);
    if (!raw) return DEFAULT_QUICK_PROMPTS;
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEFAULT_QUICK_PROMPTS;
    const sanitized = parsed
      .map(sanitizeQuickPrompt)
      .filter((entry): entry is HeheQuickPrompt => entry !== null);
    return sanitized.length > 0 ? sanitized : DEFAULT_QUICK_PROMPTS;
  } catch {
    return DEFAULT_QUICK_PROMPTS;
  }
}

function writeLocalCache(key: string, value: unknown): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors.
  }
}

function encodeBotForServer(bot: HeheBotPreset): HeheBotSettingEntry {
  return {
    id: bot.id as HeheBotSettingEntry["id"],
    handle: bot.handle as HeheBotSettingEntry["handle"],
    ...(bot.aliases && bot.aliases.length > 0
      ? { aliases: bot.aliases as HeheBotSettingEntry["aliases"] }
      : {}),
    name: bot.name as HeheBotSettingEntry["name"],
    description: bot.description,
    accent: bot.accent,
    ...(bot.runtimeMode ? { runtimeMode: bot.runtimeMode } : {}),
    ...(bot.preferredEffort ? { preferredEffort: bot.preferredEffort } : {}),
    ...(bot.preferredDriver ? { preferredDriver: bot.preferredDriver } : {}),
    ...(bot.preferredInstanceId ? { preferredInstanceId: bot.preferredInstanceId } : {}),
    ...(bot.preferredModel
      ? { preferredModel: bot.preferredModel as HeheBotSettingEntry["preferredModel"] }
      : {}),
    systemPrompt: bot.systemPrompt as HeheBotSettingEntry["systemPrompt"],
    ...(bot.builtIn ? { builtIn: true } : {}),
  };
}

function encodeGuardrailForServer(entry: HeheProjectGuardrail): HeheProjectGuardrailEntry {
  return {
    projectKey: entry.projectKey as HeheProjectGuardrailEntry["projectKey"],
    label: entry.label,
    enabled: entry.enabled,
    rulesPrompt: entry.rulesPrompt,
    forbiddenGlobs: entry.forbiddenGlobs as HeheProjectGuardrailEntry["forbiddenGlobs"],
    sharedScratchpad: entry.sharedScratchpad,
  };
}

function encodeQuickPromptForServer(entry: HeheQuickPrompt): HeheQuickPromptEntry {
  return {
    id: entry.id as HeheQuickPromptEntry["id"],
    title: entry.title as HeheQuickPromptEntry["title"],
    prompt: entry.prompt as HeheQuickPromptEntry["prompt"],
    ...(entry.botHandle ? { botHandle: entry.botHandle as HeheQuickPromptEntry["botHandle"] } : {}),
  };
}

export function registerHeheServerStudioSync(input: {
  readonly studio: HeheStudioSettings | undefined;
  readonly persistPatch:
    | ((patch: {
        bots?: ReadonlyArray<HeheBotSettingEntry> | null;
        guardrails?: ReadonlyArray<HeheProjectGuardrailEntry>;
        quickPrompts?: ReadonlyArray<HeheQuickPromptEntry> | null;
      }) => void)
    | null;
}): void {
  serverStudioPersistenceCallback = input.persistPatch;
  const studio = input.studio;
  if (!studio) return;

  if (studio.bots !== null && studio.bots.length > 0) {
    const incomingBots = studio.bots
      .map(sanitizeBotPreset)
      .filter((entry): entry is HeheBotPreset => entry !== null);
    if (incomingBots.length > 0 && JSON.stringify(incomingBots) !== JSON.stringify(cachedBots)) {
      cachedBots = incomingBots;
      writeLocalCache(BOTS_STORAGE_KEY, incomingBots);
      notifySet(botListeners);
    }
  }

  const incomingGuardrails = studio.guardrails
    .map(sanitizeGuardrail)
    .filter((entry): entry is HeheProjectGuardrail => entry !== null);
  if (JSON.stringify(incomingGuardrails) !== JSON.stringify(cachedGuardrails)) {
    cachedGuardrails = incomingGuardrails;
    writeLocalCache(GUARDRAILS_STORAGE_KEY, incomingGuardrails);
    notifySet(guardrailListeners);
  }

  if (studio.quickPrompts !== null && studio.quickPrompts.length > 0) {
    const incomingPrompts = studio.quickPrompts
      .map(sanitizeQuickPrompt)
      .filter((entry): entry is HeheQuickPrompt => entry !== null);
    if (
      incomingPrompts.length > 0 &&
      JSON.stringify(incomingPrompts) !== JSON.stringify(cachedQuickPrompts)
    ) {
      cachedQuickPrompts = incomingPrompts;
      writeLocalCache(QUICK_PROMPTS_STORAGE_KEY, incomingPrompts);
      notifySet(quickPromptListeners);
    }
  }
}

function persistBots(next: ReadonlyArray<HeheBotPreset>): void {
  cachedBots = next;
  writeLocalCache(BOTS_STORAGE_KEY, next);
  serverStudioPersistenceCallback?.({ bots: next.map(encodeBotForServer) });
  notifySet(botListeners);
}

function persistGuardrails(next: ReadonlyArray<HeheProjectGuardrail>): void {
  cachedGuardrails = next;
  writeLocalCache(GUARDRAILS_STORAGE_KEY, next);
  serverStudioPersistenceCallback?.({ guardrails: next.map(encodeGuardrailForServer) });
  notifySet(guardrailListeners);
}

function persistQuickPrompts(next: ReadonlyArray<HeheQuickPrompt>): void {
  cachedQuickPrompts = next;
  writeLocalCache(QUICK_PROMPTS_STORAGE_KEY, next);
  serverStudioPersistenceCallback?.({ quickPrompts: next.map(encodeQuickPromptForServer) });
  notifySet(quickPromptListeners);
}

function readHeheBots(): ReadonlyArray<HeheBotPreset> {
  if (cachedBots === null) {
    cachedBots = loadBotsFromStorage();
  }
  return cachedBots;
}

function readHeheGuardrails(): ReadonlyArray<HeheProjectGuardrail> {
  if (cachedGuardrails === null) {
    cachedGuardrails = loadGuardrailsFromStorage();
  }
  return cachedGuardrails;
}

function readHeheQuickPrompts(): ReadonlyArray<HeheQuickPrompt> {
  if (cachedQuickPrompts === null) {
    cachedQuickPrompts = loadQuickPromptsFromStorage();
  }
  return cachedQuickPrompts;
}

function subscribeHeheBots(listener: () => void): () => void {
  botListeners.add(listener);
  return () => {
    botListeners.delete(listener);
  };
}

function subscribeHeheGuardrails(listener: () => void): () => void {
  guardrailListeners.add(listener);
  return () => {
    guardrailListeners.delete(listener);
  };
}

function subscribeHeheQuickPrompts(listener: () => void): () => void {
  quickPromptListeners.add(listener);
  return () => {
    quickPromptListeners.delete(listener);
  };
}

export function useHeheBots(): ReadonlyArray<HeheBotPreset> {
  return useSyncExternalStore(subscribeHeheBots, readHeheBots, () => DEFAULT_BOT_LIST);
}

export function useHeheGuardrails(): ReadonlyArray<HeheProjectGuardrail> {
  return useSyncExternalStore(subscribeHeheGuardrails, readHeheGuardrails, () => []);
}

export function useHeheQuickPrompts(): ReadonlyArray<HeheQuickPrompt> {
  return useSyncExternalStore(
    subscribeHeheQuickPrompts,
    readHeheQuickPrompts,
    () => DEFAULT_QUICK_PROMPTS,
  );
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

export function upsertHeheGuardrail(entry: HeheProjectGuardrail): HeheProjectGuardrail | null {
  const sanitized = sanitizeGuardrail(entry);
  if (!sanitized) return null;
  const current = readHeheGuardrails();
  const exists = current.some((item) => item.projectKey === sanitized.projectKey);
  const next = exists
    ? current.map((item) => (item.projectKey === sanitized.projectKey ? sanitized : item))
    : [...current, sanitized];
  persistGuardrails(next);
  return sanitized;
}

export function deleteHeheGuardrail(projectKey: string): void {
  persistGuardrails(readHeheGuardrails().filter((item) => item.projectKey !== projectKey));
}

export function upsertHeheQuickPrompt(entry: HeheQuickPrompt): HeheQuickPrompt | null {
  const sanitized = sanitizeQuickPrompt(entry);
  if (!sanitized) return null;
  const current = readHeheQuickPrompts();
  const exists = current.some((item) => item.id === sanitized.id);
  const next = exists
    ? current.map((item) => (item.id === sanitized.id ? sanitized : item))
    : [...current, sanitized];
  persistQuickPrompts(next);
  return sanitized;
}

export function deleteHeheQuickPrompt(id: string): void {
  const next = readHeheQuickPrompts().filter((item) => item.id !== id);
  persistQuickPrompts(next.length > 0 ? next : DEFAULT_QUICK_PROMPTS);
}

export function resetDefaultHeheQuickPrompts(): void {
  persistQuickPrompts(DEFAULT_QUICK_PROMPTS);
}

export function setActiveProjectGuardrailKeys(keys: ReadonlyArray<string>): void {
  activeProjectLookupKeys = keys.map((key) => key.trim()).filter((key) => key.length > 0);
}

export function resolveMatchingGuardrails(
  lookupKeys: ReadonlyArray<string> = activeProjectLookupKeys,
  allGuardrails: ReadonlyArray<HeheProjectGuardrail> = readHeheGuardrails(),
): ReadonlyArray<HeheProjectGuardrail> {
  const normalizedKeys = new Set(lookupKeys.map((key) => key.trim().toLowerCase()));
  return allGuardrails.filter((entry) => {
    if (!entry.enabled) return false;
    if (entry.projectKey === "*") return true;
    const keyLower = entry.projectKey.toLowerCase();
    if (normalizedKeys.has(keyLower)) return true;
    for (const candidate of normalizedKeys) {
      if (candidate.endsWith(`/${keyLower}`) || candidate.endsWith(`\\${keyLower}`)) {
        return true;
      }
    }
    return false;
  });
}

export function matchForbiddenGuardrailPaths(
  changedPaths: ReadonlyArray<string>,
  guardrails: ReadonlyArray<HeheProjectGuardrail>,
): ReadonlyArray<string> {
  const patterns = guardrails
    .filter((entry) => entry.enabled)
    .flatMap((entry) => entry.forbiddenGlobs)
    .map((item) => item.trim().replaceAll("\\", "/").toLowerCase())
    .filter((item) => item.length > 0);
  if (patterns.length === 0 || changedPaths.length === 0) return [];

  const matched: Array<string> = [];
  for (const filePath of changedPaths) {
    const normalized = filePath.replaceAll("\\", "/").toLowerCase();
    const hit = patterns.some((pattern) => {
      const clean = pattern.replace(/^\*\*\/+/u, "").replace(/\/+\*\*$/u, "");
      if (!clean) return false;
      if (!clean.includes("*")) {
        return normalized.includes(clean);
      }
      const regexBody = clean
        .split("*")
        .map((segment) => segment.replace(/[.+?^${}()|[\]\\]/gu, "\\$&"))
        .join(".*");
      return new RegExp(regexBody, "iu").test(normalized);
    });
    if (hit) {
      matched.push(filePath);
    }
  }
  return matched;
}

export function resolveBotPreferredProviderPick(input: {
  readonly bot: HeheBotPreset;
  readonly providerStatuses: ReadonlyArray<ServerProvider>;
  readonly avoidDriver?: ProviderDriverKind | null;
}): {
  readonly instanceId: ProviderInstanceId;
  readonly model: string;
  readonly driver: ProviderDriverKind;
} | null {
  const available = input.providerStatuses.filter(
    (snapshot) => isProviderAvailable(snapshot) && snapshot.models.length > 0,
  );
  if (available.length === 0) return null;

  let candidate: ServerProvider | undefined;
  if (input.bot.preferredInstanceId) {
    candidate = available.find(
      (snapshot) =>
        snapshot.instanceId === input.bot.preferredInstanceId &&
        (!input.avoidDriver || snapshot.driver !== input.avoidDriver),
    );
  }
  if (!candidate && input.bot.preferredDriver) {
    candidate = available.find(
      (snapshot) =>
        snapshot.driver === input.bot.preferredDriver &&
        (!input.avoidDriver || snapshot.driver !== input.avoidDriver),
    );
  }
  if (!candidate && input.avoidDriver) {
    const preferredReviewOrder: ReadonlyArray<string> = [
      "cursor",
      "antigravity",
      "claudeAgent",
      "codex",
    ];
    for (const driver of preferredReviewOrder) {
      if (driver === input.avoidDriver) continue;
      candidate = available.find((snapshot) => snapshot.driver === driver);
      if (candidate) break;
    }
  }
  if (!candidate) return null;

  const preferredModelSlug = input.bot.preferredModel?.trim();
  const matchedModel = preferredModelSlug
    ? candidate.models.find((entry) => entry.slug === preferredModelSlug)
    : undefined;
  const chosenModel = (matchedModel ?? candidate.models[0])?.slug;
  if (!chosenModel) return null;

  return {
    instanceId: candidate.instanceId,
    model: chosenModel,
    driver: candidate.driver,
  };
}

export function emitHeheHandoffRequest(request: HeheHandoffRequest): void {
  for (const listener of handoffListeners) {
    listener(request);
  }
}

export function subscribeHeheHandoffRequests(
  listener: (request: HeheHandoffRequest) => void,
): () => void {
  handoffListeners.add(listener);
  return () => {
    handoffListeners.delete(listener);
  };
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
  notifySet(activeBotListeners);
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

export function findHeheBotByHandle(handle: string): HeheBotPreset | null {
  const normalized = normalizeBotHandle(handle).toLowerCase();
  if (!normalized) return null;
  return readHeheBots().find((bot) => bot.handle.toLowerCase() === normalized) ?? null;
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

export function applyHeheGuardrailsPrompt(
  text: string,
  guardrails: ReadonlyArray<HeheProjectGuardrail> = resolveMatchingGuardrails(),
): string {
  const trimmed = text.trim();
  if (!trimmed || SLASH_COMMAND_PREFIX.test(trimmed) || guardrails.length === 0) {
    return text;
  }
  if (trimmed.includes("<hehe_project_guardrails")) {
    return text;
  }
  const sections: Array<string> = [];
  for (const entry of guardrails) {
    const lines: Array<string> = [];
    if (entry.rulesPrompt.trim()) {
      lines.push(`【项目协作与代码隔离红线 (${entry.label})】\n${entry.rulesPrompt.trim()}`);
    }
    if (entry.forbiddenGlobs.length > 0) {
      lines.push(
        `【严禁修改路径/模块（未获明确授权严禁改动）】\n${entry.forbiddenGlobs.map((g) => `- ${g}`).join("\n")}`,
      );
    }
    if (entry.sharedScratchpad.trim()) {
      lines.push(`【项目共享交接黑板（最新对齐进展）】\n${entry.sharedScratchpad.trim()}`);
    }
    if (lines.length > 0) {
      sections.push(lines.join("\n\n"));
    }
  }
  if (sections.length === 0) {
    return text;
  }
  const labelAttr = escapeXmlAttribute(guardrails.map((item) => item.label).join(", "));
  return `<hehe_project_guardrails project="${labelAttr}">\n${sections.join("\n\n---\n\n")}\n</hehe_project_guardrails>\n\n${text}`;
}

export function applyHeheBotRolePrompt(text: string, bot: HeheBotPreset | null): string {
  const trimmed = text.trim();
  if (!bot || !trimmed || SLASH_COMMAND_PREFIX.test(trimmed)) {
    return text;
  }
  if (trimmed.includes("<hehe_bot_role ")) {
    return text;
  }
  const handleAttr = escapeXmlAttribute(`@${bot.handle}`);
  const nameAttr = escapeXmlAttribute(bot.name);
  return `<hehe_bot_role handle="${handleAttr}" name="${nameAttr}">\n${bot.systemPrompt.trim()}\n</hehe_bot_role>\n\n${trimmed}`;
}
