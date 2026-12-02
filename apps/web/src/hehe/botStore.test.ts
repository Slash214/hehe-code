import { resolveUserMessagePresentation } from "@t3tools/client-runtime/user-message";
import { ProviderDriverKind } from "@t3tools/contracts";
import { afterEach, describe, expect, it } from "vite-plus/test";

import { formatOutgoingPrompt } from "../components/ChatView.logic";
import {
  HEHE_STARTER_BOT_TEMPLATES,
  matchComposerBotPresets,
  resetDefaultHeheBots,
  resolveOutgoingHeheBot,
  setActiveComposerBot,
  upsertHeheBot,
} from "./botStore";

describe("hehe @Bot preset system", () => {
  afterEach(() => {
    resetDefaultHeheBots();
    setActiveComposerBot("draft:test", null);
  });

  it("matches @架构 by Chinese handle and English alias", () => {
    const bots = [...HEHE_STARTER_BOT_TEMPLATES];
    expect(matchComposerBotPresets(bots, "开发").map((b) => b.handle)).toEqual(["开发"]);
    expect(matchComposerBotPresets(bots, "review").map((b) => b.handle)).toEqual(["审代码"]);
    expect(matchComposerBotPresets(bots, "ego").map((b) => b.handle)).toEqual(["控屏"]);
  });

  it("injects <hehe_bot_role> on @架构 mention and unwraps cleanly for user bubble", () => {
    const outgoing = formatOutgoingPrompt({
      provider: ProviderDriverKind.make("codex"),
      model: "gpt-5.4",
      models: [],
      effort: null,
      text: "@架构 帮我拆解一下多端同步方案",
      botTargetKey: "draft:test",
    });

    expect(outgoing).toContain('<hehe_bot_role handle="@架构" name="架构师">');
    expect(outgoing).toContain("@架构 帮我拆解一下多端同步方案");

    const presentation = resolveUserMessagePresentation({
      role: "user",
      text: outgoing,
    });
    expect(presentation.text).toBe("@架构 帮我拆解一下多端同步方案");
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
