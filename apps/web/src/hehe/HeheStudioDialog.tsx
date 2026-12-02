import {
  type EnvironmentThreadShell,
  threadRuntimeIsActive,
} from "@t3tools/client-runtime/state/shell";
import {
  DEFAULT_HEHE_BARK_SERVER_URL,
  DEFAULT_HEHE_BARK_SOUND,
  DEFAULT_SERVER_SETTINGS,
  McpServerName,
  TrimmedNonEmptyString,
  type RuntimeMode,
} from "@t3tools/contracts";
import { useNavigate } from "@tanstack/react-router";
import { T, useGT } from "gt-react";
import {
  BellRingIcon,
  BotIcon,
  CheckCircle2Icon,
  CopyIcon,
  ExternalLinkIcon,
  MonitorSmartphoneIcon,
  PencilIcon,
  PlayCircleIcon,
  PlusIcon,
  RefreshCwIcon,
  RotateCcwIcon,
  SendIcon,
  ShieldAlertIcon,
  SmartphoneIcon,
  Trash2Icon,
} from "lucide-react";
import { useState } from "react";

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
import { Switch } from "../components/ui/switch";
import { Textarea } from "../components/ui/textarea";
import { toastManager } from "../components/ui/toast";
import { writeTextToClipboard } from "../hooks/useCopyToClipboard";
import { useEnvironmentSettings, useUpdatePrimarySettings } from "../hooks/useSettings";
import { cn, randomUUID } from "../lib/utils";
import { useVisibleThreadShells } from "../state/entities";
import { useEnvironments, usePrimaryEnvironment } from "../state/environments";
import {
  deleteHeheBot,
  HEHE_STARTER_BOT_TEMPLATES,
  type HeheBotEffort,
  type HeheBotPreset,
  resetDefaultHeheBots,
  upsertHeheBot,
  useHeheBots,
} from "./botStore";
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

interface BotFormDraft {
  readonly id: string;
  readonly handle: string;
  readonly name: string;
  readonly description: string;
  readonly runtimeMode: "" | RuntimeMode;
  readonly preferredEffort: "" | HeheBotEffort;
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
    systemPrompt: bot.systemPrompt,
  };
}

export function HeheStudioDialog() {
  const gt = useGT();
  const dialog = useHeheStudioDialogState();

  return (
    <Dialog open={dialog.open} onOpenChange={setHeheStudioDialogOpen}>
      <DialogPopup className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            <T>呵呵工作台 · 智能体与远程控制中心</T>
          </DialogTitle>
          <DialogDescription>
            <T>手机端监工审批、@Bot 专属角色编排、ego 浏览器与 Cua 桌面控屏、iOS 锁屏推送。</T>
          </DialogDescription>
          <div className="mt-2 grid grid-cols-2 gap-1.5 rounded-xl bg-muted p-1 sm:grid-cols-4">
            <TabButton
              active={dialog.tab === "supervisor"}
              onClick={() => setHeheStudioDialogTab("supervisor")}
              label={gt("移动监工")}
              icon={<SmartphoneIcon aria-hidden="true" className="size-3.5 shrink-0" />}
            />
            <TabButton
              active={dialog.tab === "bots"}
              onClick={() => setHeheStudioDialogTab("bots")}
              label={gt("我的 @Bots")}
              icon={<BotIcon aria-hidden="true" className="size-3.5 shrink-0" />}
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
        "flex min-h-9 items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors",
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
  const { environments } = useEnvironments();
  const envLabelMap = new Map(environments.map((env) => [env.environmentId, env.label]));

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

  return (
    <div className="flex flex-col gap-4 pb-2">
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

      {pendingShells.length > 0 ? (
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-primary">
            <ShieldAlertIcon aria-hidden="true" className="size-4 shrink-0" />
            <T>等待审批或确认（优先处理）</T>
          </div>
          {pendingShells.map((shell) => (
            <div
              key={`${shell.environmentId}:${shell.id}`}
              className="flex flex-col gap-2.5 rounded-xl border border-primary/30 bg-primary/5 p-3"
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
            <button
              key={`${shell.environmentId}:${shell.id}`}
              type="button"
              onClick={() => openThread(shell)}
              className="flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border border-border bg-card p-3 text-left transition-colors hover:bg-accent/50"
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
          ))}
        </div>
      ) : null}

      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
          <CheckCircle2Icon aria-hidden="true" className="size-4 shrink-0" />
          <T>最近会话</T>
        </div>
        {settledShells.length === 0 && pendingShells.length === 0 && runningShells.length === 0 ? (
          <div className="rounded-xl border border-border bg-card p-4 text-xs text-muted-foreground">
            <T>当前暂无活跃会话。在输入框敲击 @ 即可召唤 @架构 或 @控屏 发起新任务。</T>
          </div>
        ) : (
          settledShells.map((shell) => (
            <button
              key={`${shell.environmentId}:${shell.id}`}
              type="button"
              onClick={() => openThread(shell)}
              className="flex min-h-11 w-full items-center justify-between gap-3 rounded-xl border border-border bg-card px-3 py-2.5 text-left transition-colors hover:bg-accent/50"
            >
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm text-foreground">
                  {shell.title || gt("Untitled thread")}
                </div>
                {shell.branch ? (
                  <div className="truncate text-xs text-muted-foreground">{shell.branch}</div>
                ) : null}
              </div>
              <span className="shrink-0 text-xs text-muted-foreground">
                <T>打开</T>
              </span>
            </button>
          ))
        )}
      </div>

      <div className="rounded-xl border border-border bg-muted/50 p-3 text-xs text-muted-foreground">
        <div className="font-medium text-foreground">
          <T>iOS 手机远程监工小贴士</T>
        </div>
        <p className="mt-1">
          <T>
            电脑与 iPhone 登录同一 Tailscale 账号后，在 iPhone Safari 打开本机地址并点击「分享 ·
            添加到主屏幕」，即可获得全屏原生 App 级体验，配合「iOS 锁屏推送」随时远程审批。
          </T>
        </p>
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

      <div className="rounded-xl border border-border bg-muted/45 p-3 text-xs text-muted-foreground">
        <span className="font-medium text-foreground">
          <T>推荐用法：</T>
        </span>{" "}
        <T>
          在聊天框输入 @控屏（或点击欢迎页底部的 @控屏 Dock 图标），Agent 会自动切换到全权限档位并按
          ego Space 隔离 + Cua 虚拟光标规范执行跨软件与网页后台任务。
        </T>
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
      title: gt("已保存 Bot 预设"),
      description: `@${saved.handle} · ${saved.name}`,
    });
  };

  return (
    <div className="flex flex-col gap-4 pb-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs text-muted-foreground">
          <T>在聊天输入框输入 @ 即可置顶召唤这些专属角色，也支持会话中途随时 @ 切换角色接力。</T>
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
                title: gt("已恢复默认 @架构 与 @控屏 预设"),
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
            <T>编辑 @Bot 角色预设</T>
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <label className="text-xs text-muted-foreground">
                <T>触发词（无需输入 @，如：架构）</T>
              </label>
              <Input
                value={editingDraft.handle}
                placeholder={gt("例如：架构 / 前端 / 测试")}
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

          <div className="flex flex-col gap-1">
            <label className="text-xs text-muted-foreground">
              <T>菜单简介（显示在 @ 弹窗列表右侧）</T>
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
            <T>一键添加常用角色模板</T>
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
          <T>呵呵工作台：iOS 锁屏推送 · @Bot 编排 · ego 浏览器与 Cua 控屏</T>
        </div>
        <div className="text-xs text-muted-foreground">
          <T>配置 iPhone 远程审批提醒、@架构 / @控屏 角色预设及后台桌面与登录态浏览器能力。</T>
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
