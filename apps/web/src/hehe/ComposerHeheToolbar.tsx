/* oxlint-disable t3code/no-untranslated-copy -- Hehe Code composer multi-agent quick controls */
import type {
  ProviderDriverKind,
  ProviderInstanceId,
  RuntimeMode,
  ScopedThreadRef,
  ServerProvider,
} from "@t3tools/contracts";
import {
  AlertTriangleIcon,
  BotIcon,
  CheckIcon,
  ClipboardListIcon,
  CodeXmlIcon,
  CompassIcon,
  FileSearchIcon,
  LayersIcon,
  MonitorSmartphoneIcon,
  ScaleIcon,
  Settings2Icon,
  ShieldCheckIcon,
  TerminalIcon,
  ZapIcon,
} from "lucide-react";
import { useEffect, useState } from "react";

import { ComposerControl } from "../components/chat/ComposerControl";
import { useComposerMenuProps } from "../components/chat/composerEventScope";
import { Menu, MenuItem, MenuPopup, MenuSeparator, MenuTrigger } from "../components/ui/menu";
import { SharedTooltipTrigger } from "../components/ui/shared-tooltip";
import { toastManager } from "../components/ui/toast";
import { useStableCallback } from "../hooks/useStableCallback";
import { useThreadCheckpointSummaries } from "../state/entities";
import {
  findHeheBotByHandle,
  formatHeheDriverLabel,
  type HeheBotPreset,
  type HeheHandoffRequest,
  type HeheQuickPrompt,
  matchForbiddenGuardrailPaths,
  resolveBotPreferredProviderPick,
  resolveMatchingGuardrails,
  resolveQuickPromptIconKind,
  setActiveComposerBot,
  setActiveProjectGuardrailKeys,
  subscribeHeheHandoffRequests,
  useActiveComposerBot,
  useHeheBots,
  useHeheGuardrails,
  useHeheQuickPrompts,
} from "./botStore";
import { openHeheStudioDialog } from "./studioStore";

export interface ComposerHeheToolbarProps {
  readonly composerDraftTargetKey: string;
  readonly routeThreadRef: ScopedThreadRef | null;
  readonly activeProjectKeys: ReadonlyArray<string>;
  readonly selectedProvider: ProviderDriverKind;
  readonly providerStatuses: ReadonlyArray<ServerProvider>;
  readonly compatibleRuntimeModes: ReadonlyArray<RuntimeMode>;
  readonly getModelDisabledReason: (
    instanceId: ProviderInstanceId,
    model: string,
  ) => { readonly title: string; readonly description?: string } | null;
  readonly onProviderModelSelect: (
    instanceId: ProviderInstanceId,
    model: string,
    options?: { focusComposer?: boolean },
  ) => void;
  readonly onRuntimeModeChange: (mode: RuntimeMode) => void;
  readonly onApplyPromptText: (text: string) => void;
}

export function ComposerHeheToolbar(props: ComposerHeheToolbarProps) {
  const {
    composerDraftTargetKey,
    routeThreadRef,
    activeProjectKeys,
    providerStatuses,
    compatibleRuntimeModes,
    getModelDisabledReason,
    onProviderModelSelect,
    onRuntimeModeChange,
    onApplyPromptText,
  } = props;

  const checkpointSummaries = useThreadCheckpointSummaries(routeThreadRef);
  const changedFilePaths = Array.from(
    new Set(checkpointSummaries.flatMap((summary) => summary.files.map((file) => file.path))),
  );

  const composerMenuProps = useComposerMenuProps();
  const bots = useHeheBots();
  const activeBot = useActiveComposerBot(composerDraftTargetKey);
  const allGuardrails = useHeheGuardrails();
  const quickPrompts = useHeheQuickPrompts();

  const [botMenuOpen, setBotMenuOpen] = useState(false);
  const [promptMenuOpen, setPromptMenuOpen] = useState(false);

  // Keep active project lookup keys synchronized so formatOutgoingPrompt injects project guardrails.
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- syncs active project lookup keys to botStore for outgoing prompt injection
  useEffect(() => {
    setActiveProjectGuardrailKeys(activeProjectKeys);
  }, [activeProjectKeys]);

  const activeGuardrails = resolveMatchingGuardrails(activeProjectKeys, allGuardrails);
  const violatedPaths = matchForbiddenGuardrailPaths(changedFilePaths, activeGuardrails);

  const activateBotWithEngine = (
    bot: HeheBotPreset | null,
    options?: { readonly avoidDriver?: ProviderDriverKind | null },
  ) => {
    if (!bot) {
      setActiveComposerBot(composerDraftTargetKey, null);
      return;
    }
    setActiveComposerBot(composerDraftTargetKey, bot.id);
    if (bot.runtimeMode && compatibleRuntimeModes.includes(bot.runtimeMode)) {
      onRuntimeModeChange(bot.runtimeMode);
    }
    const pick = resolveBotPreferredProviderPick({
      bot,
      providerStatuses,
      avoidDriver: options?.avoidDriver ?? null,
    });
    if (pick && getModelDisabledReason(pick.instanceId, pick.model) === null) {
      onProviderModelSelect(pick.instanceId, pick.model, { focusComposer: true });
      if (options?.avoidDriver && pick.driver !== options.avoidDriver) {
        toastManager.add({
          type: "info",
          title: `已切换至 ${formatHeheDriverLabel(pick.driver)} 进行异构协同`,
          description: `当前角色：@${bot.handle} · 模型：${pick.model}`,
        });
      }
    }
  };
  const activateBotWithEngineStable = useStableCallback(activateBotWithEngine);

  const handleHandoff = (request: HeheHandoffRequest) => {
    const targetBot = request.botHandle ? findHeheBotByHandle(request.botHandle) : null;
    if (targetBot) {
      activateBotWithEngineStable(targetBot, {
        avoidDriver: request.avoidDriver ?? null,
      });
    }
    onApplyPromptText(request.prompt);
  };
  const handleHandoffStable = useStableCallback(handleHandoff);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- subscribes composer to timeline 1-click relay and cross-review actions
  useEffect(() => {
    return subscribeHeheHandoffRequests(handleHandoffStable);
  }, [handleHandoffStable]);

  return (
    <div className="flex items-center gap-1">
      <Menu open={botMenuOpen} onOpenChange={setBotMenuOpen}>
        <MenuTrigger
          render={
            <ComposerControl size="sm" aria-label="选择 @Bot 协同角色" className="gap-1 px-2" />
          }
        >
          <BotIcon aria-hidden="true" className="size-3.5 shrink-0" />
          <span className="max-w-20 truncate text-xs">
            {activeBot ? `@${activeBot.handle}` : "@角色"}
          </span>
        </MenuTrigger>
        <MenuPopup align="start" {...composerMenuProps}>
          {bots.map((bot) => {
            const isSelected = activeBot?.id === bot.id;
            return (
              <MenuItem
                key={bot.id}
                onClick={() => {
                  activateBotWithEngine(isSelected ? null : bot);
                  setBotMenuOpen(false);
                }}
              >
                <div className="flex min-w-52 items-center justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-2">
                    <span className="mt-0.5 text-muted-foreground">{renderBotRoleIcon(bot)}</span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 font-medium text-xs">
                        <span>@{bot.handle}</span>
                        <span className="text-muted-foreground">· {bot.name}</span>
                      </div>
                      <div className="truncate text-2xs text-muted-foreground">
                        {bot.preferredDriver
                          ? formatHeheDriverLabel(bot.preferredDriver)
                          : bot.description}
                      </div>
                    </div>
                  </div>
                  {isSelected ? (
                    <CheckIcon aria-hidden="true" className="size-3.5 shrink-0 text-primary" />
                  ) : null}
                </div>
              </MenuItem>
            );
          })}
          <MenuSeparator />
          {activeBot ? (
            <MenuItem
              onClick={() => {
                activateBotWithEngine(null);
                setBotMenuOpen(false);
              }}
            >
              清除当前角色 (@{activeBot.handle})
            </MenuItem>
          ) : null}
          <MenuItem
            onClick={() => {
              setBotMenuOpen(false);
              openHeheStudioDialog("bots");
            }}
          >
            <Settings2Icon aria-hidden="true" className="size-3.5" />
            管理多引擎 @Bots…
          </MenuItem>
        </MenuPopup>
      </Menu>

      <Menu open={promptMenuOpen} onOpenChange={setPromptMenuOpen}>
        <MenuTrigger
          render={<ComposerControl size="sm" aria-label="快捷指令模板" className="gap-1 px-1.5" />}
        >
          <ZapIcon aria-hidden="true" className="size-3.5 shrink-0" />
          <span className="hidden text-xs sm:inline">快捷指令</span>
        </MenuTrigger>
        <MenuPopup align="start" {...composerMenuProps}>
          {quickPrompts.map((entry) => (
            <MenuItem
              key={entry.id}
              onClick={() => {
                if (entry.botHandle) {
                  const matchedBot = findHeheBotByHandle(entry.botHandle);
                  if (matchedBot) {
                    activateBotWithEngine(matchedBot, {
                      avoidDriver: entry.botHandle === "审代码" ? props.selectedProvider : null,
                    });
                  }
                }
                onApplyPromptText(entry.prompt);
                setPromptMenuOpen(false);
              }}
            >
              <div className="flex max-w-68 items-start gap-2.5">
                <span className="mt-0.5 text-muted-foreground">{renderQuickPromptIcon(entry)}</span>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium text-xs">{entry.title}</div>
                  <div className="truncate text-2xs text-muted-foreground">{entry.prompt}</div>
                </div>
              </div>
            </MenuItem>
          ))}
          <MenuSeparator />
          <MenuItem
            onClick={() => {
              setPromptMenuOpen(false);
              openHeheStudioDialog("guardrails");
            }}
          >
            <Settings2Icon aria-hidden="true" className="size-3.5" />
            管理红线护栏与快捷指令…
          </MenuItem>
        </MenuPopup>
      </Menu>

      {violatedPaths.length > 0 ? (
        <SharedTooltipTrigger
          label={`检测到禁改路径变动：${violatedPaths.join(", ")}`}
          render={
            <button
              type="button"
              onClick={() => openHeheStudioDialog("guardrails")}
              className="inline-flex items-center gap-1 rounded-md bg-destructive/15 px-2 py-1 font-medium text-2xs text-destructive hover:bg-destructive/20 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
            />
          }
        >
          <AlertTriangleIcon aria-hidden="true" className="size-3 shrink-0" />
          <span className="max-w-28 truncate">触碰红线 ({violatedPaths.length})</span>
        </SharedTooltipTrigger>
      ) : activeGuardrails.length > 0 ? (
        <SharedTooltipTrigger
          label="当前项目已启用代码隔离红线与共享黑板"
          render={
            <button
              type="button"
              onClick={() => openHeheStudioDialog("guardrails")}
              className="hidden items-center gap-1 rounded-md bg-primary/10 px-2 py-1 font-medium text-2xs text-primary hover:bg-primary/15 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring md:inline-flex"
            />
          }
        >
          <ShieldCheckIcon aria-hidden="true" className="size-3 shrink-0" />
          <span>红线护栏</span>
        </SharedTooltipTrigger>
      ) : null}
    </div>
  );
}

function renderBotRoleIcon(bot: HeheBotPreset) {
  switch (bot.handle) {
    case "探索":
      return <CompassIcon aria-hidden="true" className="size-3.5 shrink-0" />;
    case "架构":
      return <LayersIcon aria-hidden="true" className="size-3.5 shrink-0" />;
    case "开发":
      return <CodeXmlIcon aria-hidden="true" className="size-3.5 shrink-0" />;
    case "审代码":
      return <ScaleIcon aria-hidden="true" className="size-3.5 shrink-0" />;
    case "控屏":
      return <MonitorSmartphoneIcon aria-hidden="true" className="size-3.5 shrink-0" />;
    default:
      return <BotIcon aria-hidden="true" className="size-3.5 shrink-0" />;
  }
}

export function renderQuickPromptIcon(entry: HeheQuickPrompt) {
  switch (resolveQuickPromptIconKind(entry)) {
    case "clipboard":
      return <ClipboardListIcon aria-hidden="true" className="size-3.5 shrink-0" />;
    case "search":
      return <FileSearchIcon aria-hidden="true" className="size-3.5 shrink-0" />;
    case "shield":
      return <ShieldCheckIcon aria-hidden="true" className="size-3.5 shrink-0" />;
    case "code":
      return <CodeXmlIcon aria-hidden="true" className="size-3.5 shrink-0" />;
    default:
      return <TerminalIcon aria-hidden="true" className="size-3.5 shrink-0" />;
  }
}
