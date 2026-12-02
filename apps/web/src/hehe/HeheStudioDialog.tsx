/* oxlint-disable t3code/no-untranslated-copy -- Hehe Code studio modal panels */
import {
  type EnvironmentThreadShell,
  threadRuntimeIsActive,
} from "@t3tools/client-runtime/state/shell";
import { squashAtomCommandFailure } from "@t3tools/client-runtime/state/runtime";
import {
  AuthAccessWriteScope,
  AuthStandardClientScopes,
  AuthTerminalOperateScope,
  DEFAULT_HEHE_BARK_SERVER_URL,
  DEFAULT_HEHE_BARK_SOUND,
  DEFAULT_SERVER_SETTINGS,
  isProviderAvailable,
  McpServerName,
  type ProjectScript,
  type ProviderDriverKind,
  type RuntimeMode,
  TrimmedNonEmptyString,
} from "@t3tools/contracts";
import {
  projectScriptCwd,
  projectScriptRuntimeEnv,
  projectScriptTerminalInput,
  resolveProjectScripts,
} from "@t3tools/shared/projectScripts";
import { useNavigate } from "@tanstack/react-router";
import { T, useGT } from "gt-react";
import {
  BellRingIcon,
  BotIcon,
  CheckCircle2Icon,
  CopyIcon,
  CpuIcon,
  ExternalLinkIcon,
  MonitorSmartphoneIcon,
  PencilIcon,
  PlayCircleIcon,
  PlayIcon,
  PlusIcon,
  QrCodeIcon,
  RefreshCwIcon,
  RotateCcwIcon,
  SendIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  SmartphoneIcon,
  Trash2Icon,
  ZapIcon,
} from "lucide-react";
import { useEffect, useState } from "react";

import {
  isQrShareableEndpoint,
  resolveAdvertisedEndpointPairingUrl,
  resolveCurrentOriginPairingUrl,
} from "../components/settings/ConnectionsSettings.logic";
import { AnimatedShinyText } from "../components/ui/animated-shiny-text";
import { Badge } from "../components/ui/badge";
import { BlurFade } from "../components/ui/blur-fade";
import { Button } from "../components/ui/button";
import {
  Dialog,
  DialogDescription,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
} from "../components/ui/dialog";
import { Input } from "../components/ui/input";
import { NumberTicker } from "../components/ui/number-ticker";
import { QRCodeSvg } from "../components/ui/qr-code";
import { Switch } from "../components/ui/switch";
import { Textarea } from "../components/ui/textarea";
import { toastManager } from "../components/ui/toast";
import { writeTextToClipboard } from "../hooks/useCopyToClipboard";
import { useEnvironmentSettings, useUpdatePrimarySettings } from "../hooks/useSettings";
import { useStableCallback } from "../hooks/useStableCallback";
import { cn, randomUUID } from "../lib/utils";
import { authEnvironment } from "../state/auth";
import { useProjects, useVisibleThreadShells } from "../state/entities";
import {
  useEnvironmentProviders,
  useEnvironments,
  usePrimaryEnvironment,
} from "../state/environments";
import { readEnvironmentScope } from "../state/session";
import { terminalEnvironment } from "../state/terminal";
import { useAtomCommand } from "../state/use-atom-command";
import {
  deleteHeheBot,
  deleteHeheGuardrail,
  deleteHeheQuickPrompt,
  formatHeheDriverLabel,
  HEHE_STARTER_BOT_TEMPLATES,
  type HeheBotEffort,
  type HeheBotPreset,
  registerHeheServerStudioSync,
  resetDefaultHeheBots,
  resetDefaultHeheQuickPrompts,
  upsertHeheBot,
  upsertHeheGuardrail,
  upsertHeheQuickPrompt,
  useHeheBots,
  useHeheGuardrails,
  useHeheQuickPrompts,
} from "./botStore";
import { renderQuickPromptIcon } from "./ComposerHeheToolbar";
import {
  createTestPushTimestamp,
  type HeheStudioTab,
  openHeheStudioDialog,
  setHeheStudioDialogOpen,
  setHeheStudioDialogTab,
  suggestCurrentWebOrigin,
  useHeheStudioDialogState,
} from "./studioStore";

const CUA_MCP_SERVER_NAME = McpServerName.make("cua-driver");

const OFFICIAL_ENGINE_CARDS: ReadonlyArray<{
  readonly driver: string;
  readonly label: string;
  readonly subtitle: string;
}> = [
  { driver: "codex", label: "Codex (GPT)", subtitle: "OpenAI 官方 CLI" },
  { driver: "cursor", label: "Grok Build", subtitle: "Cursor 官方 SDK" },
  { driver: "antigravity", label: "Antigravity", subtitle: "Google Gemini ACP" },
  { driver: "claudeAgent", label: "Claude", subtitle: "Anthropic 官方 SDK" },
];

function isNeedsAttentionShell(shell: EnvironmentThreadShell): boolean {
  return shell.hasPendingApprovals || shell.hasPendingUserInput || shell.hasActionableProposedPlan;
}

function isRunningShell(shell: EnvironmentThreadShell): boolean {
  return !isNeedsAttentionShell(shell) && threadRuntimeIsActive(shell.runtime);
}

export function useHeheAttentionCount(): {
  readonly pendingCount: number;
  readonly runningCount: number;
} {
  const shells = useVisibleThreadShells(true);
  let pendingCount = 0;
  let runningCount = 0;
  for (const shell of shells) {
    if (shell.archivedAt !== null || shell.deletedAt !== null) continue;
    if (shell.lineage.relationshipToParent === "subagent") continue;
    if (isNeedsAttentionShell(shell)) {
      pendingCount += 1;
    } else if (isRunningShell(shell)) {
      runningCount += 1;
    }
  }
  return { pendingCount, runningCount };
}

export function HeheStudioSyncBridge() {
  const primaryEnvironment = usePrimaryEnvironment();
  const updateSettings = useUpdatePrimarySettings();
  const studio = useEnvironmentSettings(
    primaryEnvironment?.environmentId ?? ("local" as never),
    (settings) => settings.heheStudio,
  );
  const persistPatch = useStableCallback(
    (patch: {
      bots?: Parameters<typeof registerHeheServerStudioSync>[0]["studio"] extends
        | { readonly bots: infer B }
        | undefined
        ? B
        : never;
      guardrails?: ReadonlyArray<
        NonNullable<
          Parameters<typeof registerHeheServerStudioSync>[0]["studio"]
        >["guardrails"][number]
      >;
      quickPrompts?: Parameters<typeof registerHeheServerStudioSync>[0]["studio"] extends
        | { readonly quickPrompts: infer Q }
        | undefined
        ? Q
        : never;
    }) => {
      if (!primaryEnvironment) return;
      updateSettings({ heheStudio: patch });
    },
  );

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- syncs cross-device ServerSettings.heheStudio with client store
  useEffect(() => {
    registerHeheServerStudioSync({
      studio: primaryEnvironment ? studio : undefined,
      persistPatch: primaryEnvironment ? persistPatch : null,
    });
  }, [primaryEnvironment, studio, persistPatch]);

  return null;
}

interface BotFormDraft {
  readonly id: string;
  readonly handle: string;
  readonly name: string;
  readonly description: string;
  readonly runtimeMode: "" | RuntimeMode;
  readonly preferredEffort: "" | HeheBotEffort;
  readonly preferredDriver: string;
  readonly preferredModel: string;
  readonly systemPrompt: string;
}

function emptyBotDraft(): BotFormDraft {
  return {
    id: `bot-${randomUUID()}`,
    handle: "",
    name: "",
    description: "",
    runtimeMode: "approval-required",
    preferredEffort: "high",
    preferredDriver: "",
    preferredModel: "",
    systemPrompt: "",
  };
}

function draftFromBot(bot: HeheBotPreset): BotFormDraft {
  return {
    id: bot.id,
    handle: bot.handle,
    name: bot.name,
    description: bot.description,
    runtimeMode: bot.runtimeMode ?? "",
    preferredEffort: bot.preferredEffort ?? "",
    preferredDriver: bot.preferredDriver ?? "",
    preferredModel: bot.preferredModel ?? "",
    systemPrompt: bot.systemPrompt,
  };
}

export function HeheStudioDialog() {
  const gt = useGT();
  const dialog = useHeheStudioDialogState();

  return (
    <Dialog open={dialog.open} onOpenChange={setHeheStudioDialogOpen}>
      <DialogPopup className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>
            <T>呵呵工作台 · 多引擎智能体与远程控制中心</T>
          </DialogTitle>
          <DialogDescription>
            <T>
              Codex (GPT) + Grok Build (Cursor) + Antigravity (Gemini) + Claude 官方协同 ·
              扫码移动监工 · 红线护栏 · ego 浏览器与 Cua 控屏。
            </T>
          </DialogDescription>
          <div className="mt-2 grid grid-cols-2 gap-1 rounded-xl bg-muted p-1 sm:grid-cols-5">
            <TabButton
              active={dialog.tab === "supervisor"}
              onClick={() => setHeheStudioDialogTab("supervisor")}
              label={gt("移动监工")}
              icon={<SmartphoneIcon aria-hidden="true" className="size-3.5 shrink-0" />}
            />
            <TabButton
              active={dialog.tab === "bots"}
              onClick={() => setHeheStudioDialogTab("bots")}
              label={gt("多引擎 @Bots")}
              icon={<BotIcon aria-hidden="true" className="size-3.5 shrink-0" />}
            />
            <TabButton
              active={dialog.tab === "guardrails"}
              onClick={() => setHeheStudioDialogTab("guardrails")}
              label={gt("红线与黑板")}
              icon={<ShieldCheckIcon aria-hidden="true" className="size-3.5 shrink-0" />}
            />
            <TabButton
              active={dialog.tab === "automation"}
              onClick={() => setHeheStudioDialogTab("automation")}
              label={gt("浏览器与控屏")}
              icon={<MonitorSmartphoneIcon aria-hidden="true" className="size-3.5 shrink-0" />}
            />
            <TabButton
              active={dialog.tab === "bark"}
              onClick={() => setHeheStudioDialogTab("bark")}
              label={gt("iOS 锁屏推送")}
              icon={<BellRingIcon aria-hidden="true" className="size-3.5 shrink-0" />}
            />
          </div>
        </DialogHeader>
        <DialogPanel className="max-h-96 sm:max-h-128">
          <BlurFade key={dialog.tab} duration={0.2} yOffset={4}>
            {dialog.tab === "supervisor" ? <SupervisorTabPanel /> : null}
            {dialog.tab === "bots" ? <BotsTabPanel /> : null}
            {dialog.tab === "guardrails" ? <GuardrailsTabPanel /> : null}
            {dialog.tab === "automation" ? <AutomationTabPanel /> : null}
            {dialog.tab === "bark" ? <BarkTabPanel /> : null}
          </BlurFade>
        </DialogPanel>
      </DialogPopup>
    </Dialog>
  );
}

function TabButton(props: {
  readonly active: boolean;
  readonly label: string;
  readonly icon: React.ReactNode;
  readonly onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={props.onClick}
      className={cn(
        "flex min-h-9 items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
        props.active
          ? "bg-background text-foreground shadow-xs"
          : "text-muted-foreground hover:text-foreground",
      )}
    >
      {props.icon}
      <span className="truncate">{props.label}</span>
    </button>
  );
}

function SupervisorTabPanel() {
  const gt = useGT();
  const navigate = useNavigate();
  const shells = useVisibleThreadShells(true);
  const projects = useProjects();
  const { environments } = useEnvironments();
  const primaryEnvironment = usePrimaryEnvironment();
  const providersByEnv = useEnvironmentProviders();
  const primaryProviders = primaryEnvironment
    ? (providersByEnv.get(primaryEnvironment.environmentId) ?? [])
    : [];
  const primarySettings = useEnvironmentSettings(
    primaryEnvironment?.environmentId ?? ("local" as never),
    (settings) => settings,
  );

  const openTerminalCommand = useAtomCommand(terminalEnvironment.open, { reportFailure: false });
  const writeTerminalCommand = useAtomCommand(terminalEnvironment.write, { reportFailure: false });
  const createPairingCredential = useAtomCommand(authEnvironment.createPairingCredential, {
    reportFailure: false,
  });

  const [pairingQrOpen, setPairingQrOpen] = useState(false);
  const [creatingQr, setCreatingQr] = useState(false);
  const [pairingCredential, setPairingCredential] = useState<string | null>(null);
  const [selectedEndpointId, setSelectedEndpointId] = useState<string | null>(null);
  const [runningScriptKey, setRunningScriptKey] = useState<string | null>(null);

  const envLabelMap = new Map(environments.map((env) => [env.environmentId, env.label]));
  const projectMap = new Map(
    projects.map((proj) => [`${proj.environmentId}:${proj.id}`, proj] as const),
  );

  const activeMainShells = shells.filter(
    (shell) =>
      shell.archivedAt === null &&
      shell.deletedAt === null &&
      shell.lineage.relationshipToParent !== "subagent",
  );

  const pendingShells = activeMainShells.filter(isNeedsAttentionShell);
  const runningShells = activeMainShells.filter(isRunningShell);
  const settledShells = activeMainShells
    .filter((shell) => !isNeedsAttentionShell(shell) && !isRunningShell(shell))
    .slice(0, 8);

  const openThread = (shell: EnvironmentThreadShell) => {
    setHeheStudioDialogOpen(false);
    void navigate({
      to: "/$environmentId/$threadId",
      params: { environmentId: shell.environmentId, threadId: shell.id },
    });
  };

  const generateMobileQr = async () => {
    if (!primaryEnvironment) return;
    if (!readEnvironmentScope(primaryEnvironment.environmentId, AuthAccessWriteScope)) {
      toastManager.add({
        type: "warning",
        title: "当前连接无权签发新设备配对码",
        description: "请在电脑桌面端打开呵呵工作台生成扫码链接。",
      });
      return;
    }
    setCreatingQr(true);
    try {
      const scopes = AuthStandardClientScopes.filter((scope) =>
        readEnvironmentScope(primaryEnvironment.environmentId, scope),
      );
      const result = await createPairingCredential({
        environmentId: primaryEnvironment.environmentId,
        input: { label: "iPhone 移动监工", scopes },
      });
      if (result._tag === "Success") {
        setPairingCredential(result.value.credential);
        setPairingQrOpen(true);
      } else {
        const err = squashAtomCommandFailure(result);
        toastManager.add({
          type: "error",
          title: "生成配对码失败",
          description: err instanceof Error ? err.message : "请前往设置页检查网络监听状态。",
        });
      }
    } finally {
      setCreatingQr(false);
    }
  };

  const advertisedEndpoints = (primaryEnvironment?.serverConfig?.advertisedEndpoints ?? []).filter(
    (ep) => ep.status !== "unavailable" && isQrShareableEndpoint(ep),
  );

  const qrOptions = pairingCredential
    ? advertisedEndpoints.map((ep) => ({
        id: ep.id,
        label: ep.label,
        url: resolveAdvertisedEndpointPairingUrl(ep, pairingCredential),
      }))
    : [];

  const fallbackOriginUrl = pairingCredential
    ? resolveCurrentOriginPairingUrl(pairingCredential)
    : null;
  const activeQrUrl =
    qrOptions.find((opt) => opt.id === selectedEndpointId)?.url ??
    qrOptions[0]?.url ??
    fallbackOriginUrl;

  const triggerProjectScript = async (shell: EnvironmentThreadShell, script: ProjectScript) => {
    const project = projectMap.get(`${shell.environmentId}:${shell.projectId}`);
    if (!project) return;
    if (!readEnvironmentScope(shell.environmentId, AuthTerminalOperateScope)) {
      toastManager.add({
        type: "warning",
        title: "当前会话缺少终端执行权限",
      });
      return;
    }
    const busyKey = `${shell.id}:${script.id}`;
    setRunningScriptKey(busyKey);
    try {
      const terminalId = `hehe-script-${script.id}`;
      const cwd = projectScriptCwd({
        project: { cwd: project.workspaceRoot },
        worktreePath: shell.worktreePath,
      });
      const opened = await openTerminalCommand({
        environmentId: shell.environmentId,
        input: {
          threadId: shell.id,
          terminalId,
          cwd,
          ...(shell.worktreePath ? { worktreePath: shell.worktreePath } : {}),
          env: projectScriptRuntimeEnv({
            project: { cwd: project.workspaceRoot },
            worktreePath: shell.worktreePath,
          }),
          cols: 120,
          rows: 30,
        },
      });
      if (opened._tag === "Failure") {
        throw squashAtomCommandFailure(opened);
      }
      const written = await writeTerminalCommand({
        environmentId: shell.environmentId,
        input: {
          threadId: shell.id,
          terminalId,
          data: projectScriptTerminalInput(script.command),
        },
      });
      if (written._tag === "Failure") {
        throw squashAtomCommandFailure(written);
      }
      toastManager.add({
        type: "success",
        title: `已在后台终端启动脚本：${script.name}`,
        description: `${project.name} · ${script.command}`,
      });
    } catch (error) {
      toastManager.add({
        type: "error",
        title: `脚本启动失败：${script.name}`,
        description: error instanceof Error ? error.message : String(error),
      });
    } finally {
      setRunningScriptKey(null);
    }
  };

  const renderShellScriptButtons = (shell: EnvironmentThreadShell) => {
    if (!primaryEnvironment || shell.environmentId !== primaryEnvironment.environmentId) {
      return null;
    }
    const project = projectMap.get(`${shell.environmentId}:${shell.projectId}`);
    if (!project) return null;
    const scripts = resolveProjectScripts(primarySettings, {
      id: project.id,
      scripts: project.scripts,
    });
    if (scripts.length === 0) return null;
    return (
      <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-border/60 pt-2">
        <span className="text-2xs text-muted-foreground">快捷脚本：</span>
        {scripts.slice(0, 4).map((script) => {
          const isBusy = runningScriptKey === `${shell.id}:${script.id}`;
          return (
            <Button
              key={script.id}
              size="xs"
              variant="outline"
              disabled={isBusy}
              onClick={() => void triggerProjectScript(shell, script)}
            >
              <PlayIcon aria-hidden="true" className="size-3" />
              {isBusy ? "启动中…" : script.name}
            </Button>
          );
        })}
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-4 pb-2">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {OFFICIAL_ENGINE_CARDS.map((engine) => {
          const matching = primaryProviders.filter((p) => p.driver === engine.driver);
          const readyInstance = matching.find((p) => isProviderAvailable(p));
          const modelCount = readyInstance?.models.length ?? 0;
          return (
            <div
              key={engine.driver}
              className={cn(
                "flex flex-col justify-between rounded-xl border p-2.5",
                readyInstance
                  ? "border-primary/30 bg-primary/5"
                  : "border-border bg-card opacity-80",
              )}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="truncate font-semibold text-xs text-foreground">
                  {engine.label}
                </span>
                <CpuIcon
                  aria-hidden="true"
                  className={cn(
                    "size-3.5 shrink-0",
                    readyInstance ? "text-primary" : "text-muted-foreground",
                  )}
                />
              </div>
              <div className="mt-1 text-2xs text-muted-foreground">
                {readyInstance ? `官方已就绪 · ${modelCount} 模型` : `${engine.subtitle} · 待登录`}
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-xl border border-primary/30 bg-primary/10 p-3">
          <div className="text-xs text-muted-foreground">
            <T>待你拍板</T>
          </div>
          <div className="mt-1 text-xl font-semibold text-primary">
            <NumberTicker value={pendingShells.length} />
          </div>
        </div>
        <div className="rounded-xl border border-border bg-card p-3">
          <div className="text-xs text-muted-foreground">
            <T>正在运行</T>
          </div>
          <div className="mt-1 text-xl font-semibold text-foreground">
            <NumberTicker value={runningShells.length} />
          </div>
        </div>
        <div className="rounded-xl border border-border bg-card p-3">
          <div className="text-xs text-muted-foreground">
            <T>最近就绪</T>
          </div>
          <div className="mt-1 text-xl font-semibold text-foreground">
            <NumberTicker value={settledShells.length} />
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-2.5 rounded-xl border border-border bg-card p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 font-medium text-xs text-foreground">
              <QrCodeIcon aria-hidden="true" className="size-3.5 text-primary" />
              <span>iPhone / 平板扫码免密直连监工台</span>
            </div>
            <div className="mt-0.5 text-2xs text-muted-foreground">
              无需装客户端，手机相机扫码即在 Safari 打开全功能 PWA 监工台（局域网或 Tailscale）
            </div>
          </div>
          <Button
            size="xs"
            variant={pairingQrOpen ? "outline" : "default"}
            disabled={!primaryEnvironment || creatingQr}
            onClick={() => {
              if (pairingQrOpen && pairingCredential) {
                setPairingQrOpen(false);
              } else {
                void generateMobileQr();
              }
            }}
          >
            <QrCodeIcon aria-hidden="true" className="size-3" />
            {creatingQr ? "生成中…" : pairingQrOpen ? "收起二维码" : "生成扫码直连"}
          </Button>
        </div>

        {pairingQrOpen && activeQrUrl ? (
          <div className="mt-1 flex flex-col items-center gap-3 border-t border-border/60 pt-3 sm:flex-row sm:items-start">
            <div className="shrink-0 rounded-xl bg-white p-2.5 shadow-xs">
              <QRCodeSvg
                value={activeQrUrl}
                size={136}
                level="M"
                marginSize={1}
                title="iPhone 扫码直连呵呵 Code"
              />
            </div>
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              {qrOptions.length > 1 ? (
                <div className="flex flex-wrap gap-1.5">
                  {qrOptions.map((opt) => (
                    <Button
                      key={opt.id}
                      size="xs"
                      variant={opt.url === activeQrUrl ? "default" : "outline"}
                      onClick={() => setSelectedEndpointId(opt.id)}
                    >
                      {opt.label}
                    </Button>
                  ))}
                </div>
              ) : qrOptions.length === 0 ? (
                <div className="text-2xs text-warning-foreground">
                  提示：当前仅检测到本机回环地址，若需手机扫码请开启 Tailscale 或使用 --host
                  局域网监听。
                </div>
              ) : null}
              <div className="rounded-lg border border-border bg-muted/40 p-2 font-mono text-2xs break-all text-muted-foreground">
                {activeQrUrl}
              </div>
              <div className="flex items-center gap-2">
                <Button
                  size="xs"
                  variant="outline"
                  onClick={() => {
                    void writeTextToClipboard(activeQrUrl).then(() => {
                      toastManager.add({ type: "success", title: "已复制手机免密直连地址" });
                    });
                  }}
                >
                  <CopyIcon aria-hidden="true" className="size-3" />
                  复制直连链接
                </Button>
              </div>
            </div>
          </div>
        ) : null}
      </div>

      {pendingShells.length > 0 ? (
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-primary">
            <ShieldAlertIcon aria-hidden="true" className="size-4 shrink-0" />
            <T>等待审批或确认（优先处理）</T>
          </div>
          {pendingShells.map((shell) => (
            <div
              key={`${shell.environmentId}:${shell.id}`}
              className="flex flex-col gap-2 rounded-xl border border-primary/30 bg-primary/5 p-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium text-foreground">
                    {shell.title || gt("Untitled thread")}
                  </div>
                  <div className="mt-0.5 truncate text-xs text-muted-foreground">
                    {envLabelMap.get(shell.environmentId) ?? shell.environmentId}
                    {shell.branch ? ` · ${shell.branch}` : ""}
                  </div>
                </div>
                <Badge variant="default">
                  {shell.hasPendingApprovals
                    ? gt("等待审批")
                    : shell.hasPendingUserInput
                      ? gt("等待输入")
                      : gt("方案待确认")}
                </Badge>
              </div>
              <Button size="sm" className="w-full" onClick={() => openThread(shell)}>
                <T>立即进入会话拍板</T>
              </Button>
              {renderShellScriptButtons(shell)}
            </div>
          ))}
        </div>
      ) : null}

      {runningShells.length > 0 ? (
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
            <PlayCircleIcon aria-hidden="true" className="size-4 shrink-0 text-primary" />
            <T>正在执行中</T>
          </div>
          {runningShells.map((shell) => (
            <div
              key={`${shell.environmentId}:${shell.id}`}
              className="rounded-xl border border-border bg-card p-3"
            >
              <button
                type="button"
                onClick={() => openThread(shell)}
                className="flex w-full items-center justify-between gap-3 text-left"
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium text-foreground">
                    {shell.title || gt("Untitled thread")}
                  </div>
                  <div className="mt-0.5 truncate text-xs text-muted-foreground">
                    {envLabelMap.get(shell.environmentId) ?? shell.environmentId}
                    {shell.branch ? ` · ${shell.branch}` : ""}
                  </div>
                </div>
                <AnimatedShinyText className="shrink-0">
                  <T>思考中 · 查看</T>
                </AnimatedShinyText>
              </button>
              {renderShellScriptButtons(shell)}
            </div>
          ))}
        </div>
      ) : null}

      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
          <CheckCircle2Icon aria-hidden="true" className="size-4 shrink-0" />
          <T>最近会话与一键脚本</T>
        </div>
        {settledShells.length === 0 && pendingShells.length === 0 && runningShells.length === 0 ? (
          <div className="rounded-xl border border-border bg-card p-4 text-xs text-muted-foreground">
            <T>
              当前暂无活跃会话。在输入框点击 @角色 即可召唤 @探索 (Gemini)、@架构、@开发 (GPT) 或
              @审代码 (Grok) 协同开工。
            </T>
          </div>
        ) : (
          settledShells.map((shell) => (
            <div
              key={`${shell.environmentId}:${shell.id}`}
              className="rounded-xl border border-border bg-card px-3 py-2.5"
            >
              <button
                type="button"
                onClick={() => openThread(shell)}
                className="flex w-full items-center justify-between gap-3 text-left"
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm text-foreground">
                    {shell.title || gt("Untitled thread")}
                  </div>
                  {shell.branch ? (
                    <div className="truncate text-xs text-muted-foreground">{shell.branch}</div>
                  ) : null}
                </div>
                <span className="shrink-0 text-xs text-primary">
                  <T>打开</T>
                </span>
              </button>
              {renderShellScriptButtons(shell)}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

function GuardrailsTabPanel() {
  const projects = useProjects();
  const guardrails = useHeheGuardrails();
  const quickPrompts = useHeheQuickPrompts();

  const [selectedProjectKey, setSelectedProjectKey] = useState("*");
  const [labelDraft, setLabelDraft] = useState("全局通用规范");
  const [rulesDraft, setRulesDraft] = useState("");
  const [globsDraft, setGlobsDraft] = useState("");
  const [scratchpadDraft, setScratchpadDraft] = useState("");

  const [qpTitle, setQpTitle] = useState("");
  const [qpBotHandle, setQpBotHandle] = useState("");
  const [qpPrompt, setQpPrompt] = useState("");

  const loadGuardrailIntoForm = (key: string, defaultLabel: string) => {
    setSelectedProjectKey(key);
    const existing = guardrails.find((item) => item.projectKey === key);
    if (existing) {
      setLabelDraft(existing.label);
      setRulesDraft(existing.rulesPrompt);
      setGlobsDraft(existing.forbiddenGlobs.join("\n"));
      setScratchpadDraft(existing.sharedScratchpad);
    } else {
      setLabelDraft(defaultLabel);
      setRulesDraft("");
      setGlobsDraft("");
      setScratchpadDraft("");
    }
  };

  const saveGuardrail = () => {
    const saved = upsertHeheGuardrail({
      projectKey: selectedProjectKey,
      label: labelDraft.trim() || selectedProjectKey,
      enabled: true,
      rulesPrompt: rulesDraft,
      forbiddenGlobs: globsDraft
        .split(/\r?\n/u)
        .map((line) => line.trim())
        .filter((line) => line.length > 0),
      sharedScratchpad: scratchpadDraft,
    });
    if (saved) {
      toastManager.add({
        type: "success",
        title: `已保存红线护栏与共享黑板：${saved.label}`,
        description: "后续无论使用 GPT、Grok、Gemini 还是 Claude 均自动生效并实时检测越界改动。",
      });
    }
  };

  const addQuickPrompt = () => {
    const saved = upsertHeheQuickPrompt({
      id: `qp-${randomUUID()}`,
      title: qpTitle,
      prompt: qpPrompt,
      ...(qpBotHandle.trim() ? { botHandle: qpBotHandle.trim() } : {}),
    });
    if (!saved) {
      toastManager.add({
        type: "warning",
        title: "请填写快捷指令标题与内容",
      });
      return;
    }
    setQpTitle("");
    setQpBotHandle("");
    setQpPrompt("");
    toastManager.add({
      type: "success",
      title: `已添加快捷指令：${saved.title}`,
    });
  };

  return (
    <div className="flex flex-col gap-4 pb-2">
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-3.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-sm font-semibold text-foreground">
              1. 项目代码隔离红线与跨引擎共享黑板
            </div>
            <p className="text-xs text-muted-foreground">
              配置团队禁改路径、分包规范与实时对齐的交接进展，所有引擎发消息自动置顶注入，误改禁区即刻预警。
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <label className="text-xs text-muted-foreground">作用范围（全局或指定项目）</label>
            <select
              value={selectedProjectKey}
              aria-label="选择红线作用项目"
              onChange={(event) => {
                const key = event.target.value;
                const matchedProj = projects.find((p) => p.workspaceRoot === key);
                loadGuardrailIntoForm(
                  key,
                  key === "*" ? "全局通用规范" : (matchedProj?.name ?? key),
                );
              }}
              className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-xs text-foreground"
            >
              <option value="*">* 全局所有项目通用</option>
              {projects.map((proj) => (
                <option key={`${proj.environmentId}:${proj.id}`} value={proj.workspaceRoot}>
                  {proj.name} ({proj.workspaceRoot})
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs text-muted-foreground">规则名称标识</label>
            <Input
              value={labelDraft}
              placeholder="例如：双端小组提交改造隔离红线"
              onChange={(event) => setLabelDraft(event.target.value)}
            />
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-xs text-muted-foreground">
            团队分工与架构隔离规范（每次向任意引擎提问自动携带）
          </label>
          <Textarea
            rows={3}
            value={rulesDraft}
            placeholder="例如：请勿改动同事负责的发布弹窗主流程；所有新增类统一放在 feature_custom 包下，对原有类做最小触碰..."
            onChange={(event) => setRulesDraft(event.target.value)}
          />
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-xs text-muted-foreground">
            禁改文件/目录匹配词（每行一个，支持通配符 *，Agent 一旦改动输入框立即红字报警）
          </label>
          <Textarea
            rows={2}
            value={globsDraft}
            placeholder={"PublishTaskDialog\nlegacy_workflow/*"}
            onChange={(event) => setGlobsDraft(event.target.value)}
          />
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-xs text-muted-foreground">
            项目共享交接黑板（记录已对齐接口结论、墨刀原型路径等，新开任意引擎会话秒懂上下文）
          </label>
          <Textarea
            rows={3}
            value={scratchpadDraft}
            placeholder="例如：已对齐 12 条 Apifox 接口；平板装机脚本位于 D:\MacBook\更新学生端_develop到平板.bat..."
            onChange={(event) => setScratchpadDraft(event.target.value)}
          />
        </div>

        <div className="flex justify-end">
          <Button size="sm" onClick={saveGuardrail}>
            保存红线与共享黑板
          </Button>
        </div>

        {guardrails.length > 0 ? (
          <div className="mt-1 flex flex-col gap-2 border-t border-border/60 pt-3">
            <div className="text-xs font-medium text-muted-foreground">已配置的红线条目</div>
            {guardrails.map((entry) => (
              <div
                key={entry.projectKey}
                className="flex items-center justify-between gap-2 rounded-lg border border-border bg-muted/30 px-3 py-2"
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-medium text-foreground">
                    {entry.label} · 禁改项 {entry.forbiddenGlobs.length} 条
                  </div>
                  <div className="truncate text-2xs text-muted-foreground">
                    {entry.rulesPrompt || entry.sharedScratchpad || entry.projectKey}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <Switch
                    size="sm"
                    checked={entry.enabled}
                    aria-label="启用红线"
                    onCheckedChange={(checked) =>
                      upsertHeheGuardrail({ ...entry, enabled: Boolean(checked) })
                    }
                  />
                  <Button
                    size="icon-xs"
                    variant="ghost"
                    aria-label="编辑红线"
                    onClick={() => loadGuardrailIntoForm(entry.projectKey, entry.label)}
                  >
                    <PencilIcon aria-hidden="true" className="size-3.5" />
                  </Button>
                  <Button
                    size="icon-xs"
                    variant="ghost"
                    aria-label="删除红线"
                    onClick={() => deleteHeheGuardrail(entry.projectKey)}
                  >
                    <Trash2Icon aria-hidden="true" className="size-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        ) : null}
      </div>

      <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
            <ZapIcon aria-hidden="true" className="size-4 text-primary" />
            <span>2. 快捷指令模板（输入框一键填入，解放手机打字）</span>
          </div>
          <Button
            size="xs"
            variant="outline"
            onClick={() => {
              resetDefaultHeheQuickPrompts();
              toastManager.add({ type: "info", title: "已恢复默认快捷指令" });
            }}
          >
            恢复默认
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <Input
            value={qpTitle}
            placeholder="按钮标题（如：输出交接总结）"
            onChange={(event) => setQpTitle(event.target.value)}
          />
          <Input
            value={qpBotHandle}
            placeholder="联动角色（可选，如：审代码）"
            onChange={(event) => setQpBotHandle(event.target.value)}
          />
          <Button size="sm" onClick={addQuickPrompt}>
            <PlusIcon aria-hidden="true" className="size-3.5" />
            新增快捷指令
          </Button>
        </div>
        <Textarea
          rows={2}
          value={qpPrompt}
          placeholder="点击后自动填入输入框的完整提示词内容..."
          onChange={(event) => setQpPrompt(event.target.value)}
        />

        <div className="flex flex-col gap-1.5">
          {quickPrompts.map((qp) => (
            <div
              key={qp.id}
              className="flex items-center justify-between gap-2.5 rounded-lg border border-border bg-muted/25 px-3 py-2"
            >
              <span className="text-muted-foreground">{renderQuickPromptIcon(qp)}</span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs font-medium text-foreground">
                  {qp.title}
                  {qp.botHandle ? ` (@${qp.botHandle})` : ""}
                </div>
                <div className="truncate text-2xs text-muted-foreground">{qp.prompt}</div>
              </div>
              <Button
                size="icon-xs"
                variant="ghost"
                aria-label="删除快捷指令"
                onClick={() => deleteHeheQuickPrompt(qp.id)}
              >
                <Trash2Icon aria-hidden="true" className="size-3.5" />
              </Button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function AutomationTabPanel() {
  const gt = useGT();
  const primaryEnvironment = usePrimaryEnvironment();
  const updateSettings = useUpdatePrimarySettings();
  const persistedAutomation = useEnvironmentSettings(
    primaryEnvironment?.environmentId ?? ("local" as never),
    (settings) => settings.heheAutomation,
  );
  const persistedMcpServers = useEnvironmentSettings(
    primaryEnvironment?.environmentId ?? ("local" as never),
    (settings) => settings.mcpServers,
  );

  const automation = primaryEnvironment
    ? persistedAutomation
    : DEFAULT_SERVER_SETTINGS.heheAutomation;
  const mcpServers = primaryEnvironment ? persistedMcpServers : DEFAULT_SERVER_SETTINGS.mcpServers;
  const cuaMcpEnabled = mcpServers[CUA_MCP_SERVER_NAME]?.enabled === true;

  const toggleCuaMcp = (nextEnabled: boolean) => {
    if (nextEnabled) {
      updateSettings({
        mcpServers: {
          [CUA_MCP_SERVER_NAME]: {
            enabled: true,
            transport: {
              type: "stdio",
              command: TrimmedNonEmptyString.make("npx"),
              args: ["-y", "@trycua/cua-driver", "mcp"],
              env: [],
            },
          },
        },
      });
      toastManager.add({
        type: "success",
        title: gt("已挂载 Cua Driver MCP"),
        description: gt("所有新建或续接的智能体会话均可直接调用后台虚拟光标操控桌面软件。"),
      });
    } else {
      updateSettings({
        mcpServers: {
          [CUA_MCP_SERVER_NAME]: null,
        },
      });
      toastManager.add({
        type: "info",
        title: gt("已移除 Cua Driver MCP 挂载"),
      });
    }
  };

  const copyCommand = (cmd: string, label: string) => {
    void writeTextToClipboard(cmd).then(() => {
      toastManager.add({
        type: "success",
        title: gt("已复制命令"),
        description: label,
      });
    });
  };

  return (
    <div className="flex flex-col gap-3.5 pb-2">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card p-3">
        <div className="min-w-0 flex-1">
          <div className="text-sm font-medium text-foreground">
            <T>自动下发 ego-browser 与 cua-driver 智能体技能</T>
          </div>
          <div className="truncate text-xs text-muted-foreground">
            {automation.skillsProvisionedPath ? (
              `${gt("已写入目录")}: ${automation.skillsProvisionedPath}`
            ) : (
              <T>启动服务端时自动向 ~/.agents/skills 写入标准化操作手册</T>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            size="xs"
            variant="outline"
            disabled={!primaryEnvironment}
            onClick={() => {
              updateSettings({
                heheAutomation: { probeRequestedAt: createTestPushTimestamp() },
              });
              toastManager.add({
                type: "info",
                title: gt("正在重新探测本机 ego 与 Cua 环境..."),
              });
            }}
          >
            <RefreshCwIcon aria-hidden="true" className="size-3" />
            <T>检测环境</T>
          </Button>
          <Switch
            checked={automation.autoProvisionSkills}
            disabled={!primaryEnvironment}
            aria-label={gt("Auto-provision agent skills")}
            onCheckedChange={(checked) =>
              updateSettings({ heheAutomation: { autoProvisionSkills: Boolean(checked) } })
            }
          />
        </div>
      </div>

      <div className="flex flex-col gap-2.5 rounded-xl border border-border bg-card p-3.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold text-foreground">
                <T>1. Cua Driver · 后台无感操控桌面软件</T>
              </span>
              <Badge variant={cuaMcpEnabled ? "default" : "secondary"} size="sm">
                {cuaMcpEnabled ? gt("MCP 已全局挂载") : gt("MCP 未挂载")}
              </Badge>
              {automation.cuaDetected ? (
                <Badge variant="outline" size="sm">
                  {automation.cuaVersion}
                </Badge>
              ) : null}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              <T>
                直接读取原生窗口按钮与输入框控件树，拥有独立虚拟光标，后台多步打包执行，不抢物理鼠标、不弹前台。
              </T>
            </p>
          </div>
          <Switch
            checked={cuaMcpEnabled}
            disabled={!primaryEnvironment}
            aria-label={gt("Enable Cua Driver MCP server")}
            onCheckedChange={(checked) => toggleCuaMcp(Boolean(checked))}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <Button
            size="xs"
            variant="outline"
            onClick={() =>
              copyCommand("npm install -g @trycua/cua-driver", "npm install -g @trycua/cua-driver")
            }
          >
            <CopyIcon aria-hidden="true" className="size-3" />
            <T>复制全局安装命令</T>
          </Button>
          <a
            href="https://cua.ai/docs/cua-driver"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
          >
            <T>查看 Cua Driver 文档</T>
            <ExternalLinkIcon aria-hidden="true" className="size-3" />
          </a>
        </div>
      </div>

      <div className="flex flex-col gap-2.5 rounded-xl border border-border bg-card p-3.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold text-foreground">
                <T>2. ego lite · 人与 AI 共用的多 Space 登录态浏览器</T>
              </span>
              <Badge variant={automation.egoDetected ? "default" : "secondary"} size="sm">
                {automation.egoDetected
                  ? `${gt("已就绪")} · ${automation.egoVersion}`
                  : gt("待安装 ego CLI")}
              </Badge>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              <T>
                一键继承本机 Chrome
                登录态与书签（X、邮箱、云后台免扫码直进），每个任务运行在独立后台 Space
                不抢当前标签页；遇验证码可随时一键切过去点一下接手。
              </T>
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <Button
            size="xs"
            disabled={!primaryEnvironment || !automation.egoDetected}
            onClick={() => {
              updateSettings({
                heheAutomation: { importChromeRequestedAt: createTestPushTimestamp() },
              });
              toastManager.add({
                type: "info",
                title: gt("已触发 Chrome 登录态迁移"),
                description: gt("正在本机执行 ego import chrome..."),
              });
            }}
          >
            <T>一键迁移 Chrome 登录态</T>
          </Button>
          <Button
            size="xs"
            variant="outline"
            disabled={!primaryEnvironment || !automation.egoDetected}
            onClick={() => {
              updateSettings({
                heheAutomation: { openEgoRequestedAt: createTestPushTimestamp() },
              });
              toastManager.add({
                type: "info",
                title: gt("正在本机唤起 ego Space 窗口"),
              });
            }}
          >
            <T>唤起 ego 窗口接手</T>
          </Button>
          <a
            href="https://github.com/citrolabs/ego-lite"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
          >
            <T>下载 ego lite (GitHub)</T>
            <ExternalLinkIcon aria-hidden="true" className="size-3" />
          </a>
        </div>
      </div>
    </div>
  );
}

function BotsTabPanel() {
  const gt = useGT();
  const bots = useHeheBots();
  const [editingDraft, setEditingDraft] = useState<BotFormDraft | null>(null);

  const availableTemplates = HEHE_STARTER_BOT_TEMPLATES.filter(
    (tpl) => !bots.some((bot) => bot.handle.toLowerCase() === tpl.handle.toLowerCase()),
  );

  const saveDraft = () => {
    if (!editingDraft) return;
    const saved = upsertHeheBot({
      id: editingDraft.id,
      handle: editingDraft.handle,
      name: editingDraft.name,
      description: editingDraft.description,
      accent: "indigo",
      ...(editingDraft.runtimeMode ? { runtimeMode: editingDraft.runtimeMode } : {}),
      ...(editingDraft.preferredEffort ? { preferredEffort: editingDraft.preferredEffort } : {}),
      ...(editingDraft.preferredDriver
        ? { preferredDriver: editingDraft.preferredDriver as ProviderDriverKind }
        : {}),
      ...(editingDraft.preferredModel.trim()
        ? { preferredModel: editingDraft.preferredModel.trim() }
        : {}),
      systemPrompt: editingDraft.systemPrompt,
    });
    if (!saved) {
      toastManager.add({
        type: "error",
        title: gt("请填写完整 Bot 信息"),
        description: gt("触发词 (@handle)、角色名称与系统角色指令均不能为空。"),
      });
      return;
    }
    setEditingDraft(null);
    toastManager.add({
      type: "success",
      title: gt("已保存并跨端同步 Bot 预设"),
      description: `@${saved.handle} · ${saved.name}`,
    });
  };

  return (
    <div className="flex flex-col gap-4 pb-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs text-muted-foreground">
          <T>
            支持为每个角色绑定专属官方引擎（GPT / Grok / Gemini / Claude），电脑与手机端实时同步。
          </T>
        </div>
        <div className="flex items-center gap-1.5">
          <Button
            size="xs"
            variant="outline"
            onClick={() => {
              resetDefaultHeheBots();
              setEditingDraft(null);
              toastManager.add({
                type: "info",
                title: gt("已恢复五大默认协同角色预设"),
              });
            }}
          >
            <RotateCcwIcon aria-hidden="true" className="size-3.5" />
            <T>重置默认</T>
          </Button>
          <Button size="xs" onClick={() => setEditingDraft(emptyBotDraft())}>
            <PlusIcon aria-hidden="true" className="size-3.5" />
            <T>新建 @Bot</T>
          </Button>
        </div>
      </div>

      {editingDraft !== null ? (
        <div className="flex flex-col gap-3 rounded-xl border border-primary/30 bg-card p-3.5">
          <div className="text-xs font-semibold text-foreground">
            <T>编辑多引擎 @Bot 角色预设</T>
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <label className="text-xs text-muted-foreground">
                <T>触发词（无需输入 @，如：架构）</T>
              </label>
              <Input
                value={editingDraft.handle}
                placeholder={gt("例如：架构 / 开发 / 审代码")}
                onChange={(event) =>
                  setEditingDraft({ ...editingDraft, handle: event.target.value })
                }
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs text-muted-foreground">
                <T>角色名称</T>
              </label>
              <Input
                value={editingDraft.name}
                placeholder={gt("例如：架构师")}
                onChange={(event) => setEditingDraft({ ...editingDraft, name: event.target.value })}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <label className="text-xs text-muted-foreground">
                <T>绑定首选官方引擎（召唤或接力时自动切换）</T>
              </label>
              <select
                value={editingDraft.preferredDriver}
                aria-label="首选官方引擎"
                onChange={(event) =>
                  setEditingDraft({ ...editingDraft, preferredDriver: event.target.value })
                }
                className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-xs text-foreground"
              >
                <option value="">跟随当前会话引擎</option>
                <option value="codex">Codex (OpenAI GPT)</option>
                <option value="cursor">Grok Build (Cursor SDK)</option>
                <option value="antigravity">Antigravity (Google Gemini)</option>
                <option value="claudeAgent">Claude (Anthropic SDK)</option>
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs text-muted-foreground">
                <T>指定模型 Slug（可选，留空用该引擎默认主力模型）</T>
              </label>
              <Input
                value={editingDraft.preferredModel}
                placeholder="例如：gpt-5.4 / grok-4 / claude-opus-4-6"
                onChange={(event) =>
                  setEditingDraft({ ...editingDraft, preferredModel: event.target.value })
                }
              />
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-xs text-muted-foreground">
              <T>菜单简介</T>
            </label>
            <Input
              value={editingDraft.description}
              placeholder={gt("高推理档位 · 负责拆解方案与架构设计")}
              onChange={(event) =>
                setEditingDraft({ ...editingDraft, description: event.target.value })
              }
            />
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <label className="text-xs text-muted-foreground">
                <T>召唤时自动切换权限档位</T>
              </label>
              <select
                value={editingDraft.runtimeMode}
                aria-label={gt("Default runtime mode")}
                onChange={(event) =>
                  setEditingDraft({
                    ...editingDraft,
                    runtimeMode: event.target.value as "" | RuntimeMode,
                  })
                }
                className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-xs text-foreground"
              >
                <option value="">{gt("保持当前会话权限不变")}</option>
                <option value="approval-required">{gt("需人工审批 (approval-required)")}</option>
                <option value="auto-accept-edits">
                  {gt("自动接受文件修改 (auto-accept-edits)")}
                </option>
                <option value="auto">{gt("智能自动权限 (auto)")}</option>
                <option value="full-access">{gt("全权限放行 (full-access)")}</option>
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs text-muted-foreground">
                <T>默认推理档位</T>
              </label>
              <select
                value={editingDraft.preferredEffort}
                aria-label={gt("Default reasoning effort")}
                onChange={(event) =>
                  setEditingDraft({
                    ...editingDraft,
                    preferredEffort: event.target.value as "" | HeheBotEffort,
                  })
                }
                className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-xs text-foreground"
              >
                <option value="">{gt("跟随当前输入框推理设置")}</option>
                <option value="low">{gt("轻量快速 (low)")}</option>
                <option value="medium">{gt("均衡推理 (medium)")}</option>
                <option value="high">{gt("深度推理 (high)")}</option>
                <option value="xhigh">{gt("极限思考 (xhigh)")}</option>
              </select>
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-xs text-muted-foreground">
              <T>系统角色指令（发送时自动注入给底层 Agent，不会污染聊天气泡）</T>
            </label>
            <Textarea
              rows={4}
              value={editingDraft.systemPrompt}
              placeholder={gt("描述该角色的工作边界、输出规范与代码质量要求...")}
              onChange={(event) =>
                setEditingDraft({ ...editingDraft, systemPrompt: event.target.value })
              }
            />
          </div>

          <div className="flex items-center justify-end gap-2">
            <Button size="sm" variant="ghost" onClick={() => setEditingDraft(null)}>
              <T>取消</T>
            </Button>
            <Button size="sm" onClick={saveDraft}>
              <T>保存 @Bot</T>
            </Button>
          </div>
        </div>
      ) : null}

      <div className="flex flex-col gap-2">
        {bots.map((bot) => (
          <div
            key={bot.id}
            className="flex flex-col gap-2 rounded-xl border border-border bg-card p-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-sm font-semibold text-primary">@{bot.handle}</span>
                  <span className="text-sm font-medium text-foreground">{bot.name}</span>
                  {bot.preferredDriver ? (
                    <Badge variant="default" size="sm">
                      {formatHeheDriverLabel(bot.preferredDriver)}
                    </Badge>
                  ) : null}
                  {bot.runtimeMode ? (
                    <Badge variant="secondary" size="sm">
                      {bot.runtimeMode}
                    </Badge>
                  ) : null}
                  {bot.preferredEffort ? (
                    <Badge variant="outline" size="sm">
                      {bot.preferredEffort}
                    </Badge>
                  ) : null}
                </div>
                <p className="mt-0.5 text-xs text-muted-foreground">{bot.description}</p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <Button
                  size="icon-xs"
                  variant="ghost"
                  aria-label={gt("Edit Bot")}
                  onClick={() => setEditingDraft(draftFromBot(bot))}
                >
                  <PencilIcon aria-hidden="true" className="size-3.5" />
                </Button>
                {bots.length > 1 ? (
                  <Button
                    size="icon-xs"
                    variant="ghost"
                    aria-label={gt("Delete Bot")}
                    onClick={() => deleteHeheBot(bot.id)}
                  >
                    <Trash2Icon aria-hidden="true" className="size-3.5" />
                  </Button>
                ) : null}
              </div>
            </div>
          </div>
        ))}
      </div>

      {availableTemplates.length > 0 ? (
        <div className="flex flex-col gap-2 rounded-xl border border-border bg-muted/40 p-3">
          <div className="text-xs font-medium text-foreground">
            <T>一键补齐缺失的角色模板</T>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {availableTemplates.map((tpl) => (
              <Button
                key={tpl.id}
                size="xs"
                variant="outline"
                onClick={() => {
                  upsertHeheBot(tpl);
                  toastManager.add({
                    type: "success",
                    title: gt("已添加角色模板"),
                    description: `@${tpl.handle} · ${tpl.name}`,
                  });
                }}
              >
                <PlusIcon aria-hidden="true" className="size-3" />@{tpl.handle} · {tpl.name}
              </Button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function BarkTabPanel() {
  const gt = useGT();
  const primaryEnvironment = usePrimaryEnvironment();
  const updateSettings = useUpdatePrimarySettings();
  const persistedBark = useEnvironmentSettings(
    primaryEnvironment?.environmentId ?? ("local" as never),
    (settings) => settings.heheBark,
  );
  const bark = primaryEnvironment ? persistedBark : DEFAULT_SERVER_SETTINGS.heheBark;

  const [deviceKeyDraft, setDeviceKeyDraft] = useState<string | null>(null);
  const [serverUrlDraft, setServerUrlDraft] = useState<string | null>(null);
  const [webUrlDraft, setWebUrlDraft] = useState<string | null>(null);

  const effectiveDeviceKey = deviceKeyDraft ?? bark.deviceKey;
  const effectiveServerUrl = serverUrlDraft ?? bark.serverUrl;
  const effectiveWebUrl = webUrlDraft ?? bark.publicWebBaseUrl;

  const saveTextFields = () => {
    updateSettings({
      heheBark: {
        deviceKey: effectiveDeviceKey.trim(),
        serverUrl: effectiveServerUrl.trim() || DEFAULT_HEHE_BARK_SERVER_URL,
        publicWebBaseUrl: effectiveWebUrl.trim(),
        sound: bark.sound || DEFAULT_HEHE_BARK_SOUND,
      },
    });
    setDeviceKeyDraft(null);
    setServerUrlDraft(null);
    setWebUrlDraft(null);
    toastManager.add({
      type: "success",
      title: gt("已保存 Bark 锁屏推送配置"),
    });
  };

  const sendTestPush = () => {
    const trimmedKey = effectiveDeviceKey.trim();
    if (!trimmedKey) {
      toastManager.add({
        type: "warning",
        title: gt("请先填写 Bark Device Key"),
        description: gt("在 iPhone App Store 免费下载 Bark，复制首页专属 Key 粘贴到此处。"),
      });
      return;
    }
    updateSettings({
      heheBark: {
        enabled: true,
        deviceKey: trimmedKey,
        serverUrl: effectiveServerUrl.trim() || DEFAULT_HEHE_BARK_SERVER_URL,
        publicWebBaseUrl: effectiveWebUrl.trim(),
        testRequestedAt: createTestPushTimestamp(),
      },
    });
    setDeviceKeyDraft(null);
    setServerUrlDraft(null);
    setWebUrlDraft(null);
    toastManager.add({
      type: "info",
      title: gt("已向服务端发起测试推送"),
      description: gt("请留意你的 iPhone 锁屏或顶部横幅通知。"),
    });
  };

  return (
    <div className="flex flex-col gap-3.5 pb-2">
      <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-3">
        <div className="min-w-0 flex-1">
          <div className="text-sm font-medium text-foreground">
            <T>启用 iOS Bark (APNs) 锁屏通知</T>
          </div>
          <div className="text-xs text-muted-foreground">
            <T>仅直连你配置的 Bark 地址，零第三方统计追踪。</T>
          </div>
        </div>
        <Switch
          checked={bark.enabled}
          disabled={!primaryEnvironment}
          aria-label={gt("Enable Bark notifications")}
          onCheckedChange={(checked) => updateSettings({ heheBark: { enabled: Boolean(checked) } })}
        />
      </div>

      <div className="flex flex-col gap-2.5 rounded-xl border border-border bg-card p-3">
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-foreground">
            <T>Bark Device Key（必填）</T>
          </label>
          <Input
            type="password"
            value={effectiveDeviceKey}
            placeholder={gt("粘贴 iPhone Bark App 内的 Device Key")}
            onChange={(event) => setDeviceKeyDraft(event.target.value)}
          />
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-foreground">
            <T>Bark 服务器地址（支持自建）</T>
          </label>
          <Input
            value={effectiveServerUrl}
            placeholder={DEFAULT_HEHE_BARK_SERVER_URL}
            onChange={(event) => setServerUrlDraft(event.target.value)}
          />
        </div>

        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-medium text-foreground">
              <T>点击锁屏通知直达地址（推荐填 Tailscale 域名）</T>
            </label>
            <button
              type="button"
              onClick={() => setWebUrlDraft(suggestCurrentWebOrigin())}
              className="text-xs text-primary hover:underline"
            >
              <T>填入当前地址</T>
            </button>
          </div>
          <Input
            value={effectiveWebUrl}
            placeholder={gt("例如：https://my-pc.tailxxxx.ts.net")}
            onChange={(event) => setWebUrlDraft(event.target.value)}
          />
        </div>

        <div className="mt-1 flex flex-wrap items-center justify-end gap-2">
          <Button
            size="sm"
            variant="outline"
            disabled={!primaryEnvironment}
            onClick={saveTextFields}
          >
            <T>保存配置</T>
          </Button>
          <Button size="sm" disabled={!primaryEnvironment} onClick={sendTestPush}>
            <SendIcon aria-hidden="true" className="size-3.5" />
            <T>发送测试推送到 iPhone</T>
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-2 rounded-xl border border-border bg-card p-3">
        <div className="text-xs font-semibold text-foreground">
          <T>触发时机</T>
        </div>
        <label className="flex items-center justify-between gap-3 py-1 text-xs text-foreground">
          <span>
            <T>Agent 等待人工审批或补充提问时（时效性高优推送）</T>
          </span>
          <Switch
            size="sm"
            checked={bark.notifyOnApproval}
            disabled={!primaryEnvironment}
            onCheckedChange={(checked) =>
              updateSettings({ heheBark: { notifyOnApproval: Boolean(checked) } })
            }
          />
        </label>
        <label className="flex items-center justify-between gap-3 py-1 text-xs text-foreground">
          <span>
            <T>主任务顺利执行完成时</T>
          </span>
          <Switch
            size="sm"
            checked={bark.notifyOnCompleted}
            disabled={!primaryEnvironment}
            onCheckedChange={(checked) =>
              updateSettings({ heheBark: { notifyOnCompleted: Boolean(checked) } })
            }
          />
        </label>
        <label className="flex items-center justify-between gap-3 py-1 text-xs text-foreground">
          <span>
            <T>主任务报错或异常中断时</T>
          </span>
          <Switch
            size="sm"
            checked={bark.notifyOnFailed}
            disabled={!primaryEnvironment}
            onCheckedChange={(checked) =>
              updateSettings({ heheBark: { notifyOnFailed: Boolean(checked) } })
            }
          />
        </label>
      </div>
    </div>
  );
}

export function HeheStudioSettingsRow(props: { readonly defaultTab?: HeheStudioTab | undefined }) {
  return (
    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-muted/35 px-3.5 py-2.5">
      <div className="min-w-0 flex-1">
        <div className="text-xs font-medium text-foreground">
          <T>呵呵工作台：多引擎 @Bots · 红线护栏 · 扫码移动监工 · iOS 推送</T>
        </div>
        <div className="text-xs text-muted-foreground">
          <T>
            配置 Codex (GPT) / Grok (Cursor) / Antigravity (Gemini) / Claude
            角色绑定、代码红线与远程控制。
          </T>
        </div>
      </div>
      <Button
        size="xs"
        variant="outline"
        onClick={() => openHeheStudioDialog(props.defaultTab ?? "bark")}
      >
        <T>打开配置台</T>
      </Button>
    </div>
  );
}
