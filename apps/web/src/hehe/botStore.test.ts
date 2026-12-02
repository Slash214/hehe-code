import { resolveUserMessagePresentation } from "@t3tools/client-runtime/user-message";
import { ProviderDriverKind, ProviderInstanceId, type ServerProvider } from "@t3tools/contracts";
import { afterEach, describe, expect, it } from "vite-plus/test";

import { formatOutgoingPrompt } from "../components/ChatView.logic";
import {
  deleteHeheGuardrail,
  HEHE_STARTER_BOT_TEMPLATES,
  matchComposerBotPresets,
  matchForbiddenGuardrailPaths,
  resetDefaultHeheBots,
  resolveBotPreferredProviderPick,
  resolveOutgoingHeheBot,
  setActiveComposerBot,
  setActiveProjectGuardrailKeys,
  upsertHeheBot,
  upsertHeheGuardrail,
} from "./botStore";

describe("hehe multi-engine @Bot, guardrails & handoff system", () => {
  afterEach(() => {
    resetDefaultHeheBots();
    setActiveComposerBot("draft:test", null);
    setActiveProjectGuardrailKeys([]);
    deleteHeheGuardrail("d:/repo/app");
  });

  it("matches @Bot roles by Chinese handle and English alias", () => {
    const bots = [...HEHE_STARTER_BOT_TEMPLATES];
    expect(matchComposerBotPresets(bots, "开发").map((b) => b.handle)).toEqual(["开发"]);
    expect(matchComposerBotPresets(bots, "review").map((b) => b.handle)).toEqual(["审代码"]);
    expect(matchComposerBotPresets(bots, "gemini").map((b) => b.handle)).toEqual(["探索"]);
    expect(matchComposerBotPresets(bots, "ego").map((b) => b.handle)).toEqual(["控屏"]);
  });

  it("injects both <hehe_project_guardrails> and <hehe_bot_role> and unwraps cleanly for user bubble", () => {
    upsertHeheGuardrail({
      projectKey: "d:/repo/app",
      label: "双端改造隔离规范",
      enabled: true,
      rulesPrompt: "新增类统一放在 feature_custom 包下",
      forbiddenGlobs: ["PublishTaskDialog"],
      sharedScratchpad: "已对齐 12 条接口契约",
    });
    setActiveProjectGuardrailKeys(["d:/repo/app"]);

    const outgoing = formatOutgoingPrompt({
      provider: ProviderDriverKind.make("codex"),
      model: "gpt-5.4",
      models: [],
      effort: null,
      text: "@架构 帮我拆解一下多端同步方案",
      botTargetKey: "draft:test",
    });

    expect(outgoing).toContain('<hehe_project_guardrails project="双端改造隔离规范">');
    expect(outgoing).toContain("新增类统一放在 feature_custom 包下");
    expect(outgoing).toContain('<hehe_bot_role handle="@架构" name="架构师">');
    expect(outgoing).toContain("@架构 帮我拆解一下多端同步方案");

    const presentation = resolveUserMessagePresentation({
      role: "user",
      text: outgoing,
    });
    expect(presentation.text).toBe("@架构 帮我拆解一下多端同步方案");
  });

  it("detects forbidden path modifications via guardrail glob matcher", () => {
    const violations = matchForbiddenGuardrailPaths(
      [
        "app/src/main/java/com/edu/feature_custom/GroupSubmitDialog.kt",
        "app/src/main/java/com/edu/legacy/PublishTaskDialog.kt",
      ],
      [
        {
          projectKey: "*",
          label: "红线",
          enabled: true,
          rulesPrompt: "",
          forbiddenGlobs: ["PublishTaskDialog", "core/auth/*"],
          sharedScratchpad: "",
        },
      ],
    );
    expect(violations).toEqual(["app/src/main/java/com/edu/legacy/PublishTaskDialog.kt"]);
  });

  it("picks cross-provider instance when avoidDriver is requested for adversarial review", () => {
    const reviewer = HEHE_STARTER_BOT_TEMPLATES.find((b) => b.handle === "审代码")!;
    const mockProviders = [
      {
        instanceId: ProviderInstanceId.make("codex"),
        driver: ProviderDriverKind.make("codex"),
        displayName: "Codex",
        enabled: true,
        installed: true,
        status: "ready",
        models: [{ slug: "gpt-5.4", name: "GPT-5.4", isCustom: false }],
      },
      {
        instanceId: ProviderInstanceId.make("cursor"),
        driver: ProviderDriverKind.make("cursor"),
        displayName: "Grok Build",
        enabled: true,
        installed: true,
        status: "ready",
        models: [{ slug: "grok-4", name: "Grok 4", isCustom: false }],
      },
    ] as unknown as ReadonlyArray<ServerProvider>;

    const pick = resolveBotPreferredProviderPick({
      bot: reviewer,
      providerStatuses: mockProviders,
      avoidDriver: ProviderDriverKind.make("codex"),
    });
    expect(pick?.driver).toBe("cursor");
    expect(pick?.model).toBe("grok-4");
  });

  it("supports pinned target bot and mid-session @Bot handoff override", () => {
    const reviewer = HEHE_STARTER_BOT_TEMPLATES.find((b) => b.handle === "审代码")!;
    upsertHeheBot(reviewer);
    setActiveComposerBot("draft:test", "builtin-architect");

    const pinnedBot = resolveOutgoingHeheBot("先评估数据库索引策略", "draft:test");
    expect(pinnedBot?.handle).toBe("架构");

    const handoffBot = resolveOutgoingHeheBot("@审代码 检查刚才的 SQL 迁移脚本", "draft:test");
    expect(handoffBot?.handle).toBe("审代码");
  });
});
