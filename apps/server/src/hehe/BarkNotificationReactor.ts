import {
  DEFAULT_HEHE_BARK_SERVER_URL,
  DEFAULT_HEHE_BARK_SOUND,
  type HeheBarkSettings,
  type MilestoneEvent,
  type ThreadId,
} from "@t3tools/contracts";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import { HttpClient, HttpClientRequest } from "effect/http";
import * as Layer from "effect/Layer";
import type * as Scope from "effect/Scope";
import * as Stream from "effect/Stream";

import * as ServerEnvironment from "../environment/ServerEnvironment.ts";
import * as MilestoneHub from "../milestones/MilestoneHub.ts";
import * as ProjectionStore from "../orchestration-v2/ProjectionStore.ts";
import { forkParked } from "../serverActivation.ts";
import * as ServerSettings from "../serverSettings.ts";

interface BarkPushMessage {
  readonly title: string;
  readonly body: string;
  readonly level: "active" | "timeSensitive";
  readonly url?: string | undefined;
}

function normalizeBaseUrl(rawUrl: string, fallback = ""): string {
  const trimmed = rawUrl.trim().replace(/\/+$/u, "");
  return trimmed.length > 0 ? trimmed : fallback;
}

function buildThreadDeepLink(
  publicWebBaseUrl: string,
  environmentId: string,
  threadId: ThreadId,
): string | undefined {
  const base = normalizeBaseUrl(publicWebBaseUrl);
  if (!base) return undefined;
  return `${base}/${encodeURIComponent(environmentId)}/${encodeURIComponent(threadId)}`;
}

/** Sends APNs lock-screen notifications via Bark when threads pause for input or settle. */
export class BarkNotificationReactor extends Context.Service<
  BarkNotificationReactor,
  {
    readonly start: () => Effect.Effect<void, never, Scope.Scope>;
  }
>()("t3/hehe/BarkNotificationReactor") {}

const make = Effect.gen(function* () {
  const hub = yield* MilestoneHub.MilestoneHub;
  const projections = yield* ProjectionStore.ProjectionStoreV2;
  const serverSettings = yield* ServerSettings.ServerSettingsService;
  const serverEnvironment = yield* ServerEnvironment.ServerEnvironment;
  const httpClient = yield* HttpClient.HttpClient;

  const sendBarkPush = Effect.fn("hehe.bark.push")(function* (
    bark: HeheBarkSettings,
    message: BarkPushMessage,
  ) {
    const deviceKey = bark.deviceKey.trim();
    if (!deviceKey) return;
    const serverUrl = normalizeBaseUrl(bark.serverUrl, DEFAULT_HEHE_BARK_SERVER_URL);
    const sound = bark.sound.trim() || DEFAULT_HEHE_BARK_SOUND;
    const payload = {
      device_key: deviceKey,
      title: message.title,
      body: message.body,
      group: "hehe-code",
      level: message.level,
      sound,
      ...(message.url ? { url: message.url } : {}),
    };
    const request = HttpClientRequest.post(`${serverUrl}/push`).pipe(
      HttpClientRequest.bodyText(JSON.stringify(payload), "application/json"),
    );
    const response = yield* httpClient.execute(request).pipe(Effect.timeout("10 seconds"));
    if (response.status < 200 || response.status >= 300) {
      yield* Effect.logWarning("Bark push endpoint returned non-2xx status", {
        status: response.status,
        serverUrl,
      });
    }
  });

  const resolveThreadTitle = Effect.fnUntraced(function* (threadId: ThreadId) {
    return yield* projections.getThread(threadId).pipe(
      Effect.map((thread) => thread.title.trim() || "未命名任务"),
      Effect.orElseSucceed(() => "未命名任务"),
    );
  });

  const handleMilestone = Effect.fnUntraced(function* (event: MilestoneEvent) {
    if ("isSubagentChild" in event && event.isSubagentChild) return;
    const settings = yield* serverSettings.getSettings.pipe(Effect.orElseSucceed(() => null));
    const bark = settings?.heheBark;
    if (!bark?.enabled || !bark.deviceKey.trim()) return;

    if (event.type === "thread.needs_input") {
      if (!bark.notifyOnApproval) return;
      const [titleText, environmentId] = yield* Effect.all([
        resolveThreadTitle(event.threadId),
        serverEnvironment.getEnvironmentId,
      ]);
      yield* sendBarkPush(bark, {
        title:
          event.kind === "approval" ? "⏳ 呵呵 Code · 等待你审批" : "💬 呵呵 Code · 等待你输入",
        body: titleText,
        level: "timeSensitive",
        url: buildThreadDeepLink(bark.publicWebBaseUrl, environmentId, event.threadId),
      });
      return;
    }

    if (event.type === "thread.run_settled") {
      if (event.outcome === "completed" && bark.notifyOnCompleted) {
        const [titleText, environmentId] = yield* Effect.all([
          resolveThreadTitle(event.threadId),
          serverEnvironment.getEnvironmentId,
        ]);
        yield* sendBarkPush(bark, {
          title: "✅ 呵呵 Code · 任务已完成",
          body: titleText,
          level: "active",
          url: buildThreadDeepLink(bark.publicWebBaseUrl, environmentId, event.threadId),
        });
        return;
      }
      if (event.outcome === "failed" && bark.notifyOnFailed) {
        const [titleText, environmentId] = yield* Effect.all([
          resolveThreadTitle(event.threadId),
          serverEnvironment.getEnvironmentId,
        ]);
        yield* sendBarkPush(bark, {
          title: "❌ 呵呵 Code · 任务执行异常",
          body: titleText,
          level: "timeSensitive",
          url: buildThreadDeepLink(bark.publicWebBaseUrl, environmentId, event.threadId),
        });
      }
    }
  });

  const start: BarkNotificationReactor["Service"]["start"] = Effect.fn(
    "BarkNotificationReactor.start",
  )(function* () {
    const milestones = yield* hub.subscribe();
    const settingsChanges = yield* serverSettings.subscribeChanges;
    const initialSettings = yield* serverSettings.getSettings.pipe(
      Effect.orElseSucceed(() => null),
    );
    let lastHandledTestAt = initialSettings?.heheBark.testRequestedAt ?? "";

    yield* forkParked(
      Stream.runForEach(milestones, (event) =>
        handleMilestone(event).pipe(
          Effect.catchCause((cause) =>
            Effect.logWarning("Failed to dispatch Bark milestone notification", { cause }),
          ),
        ),
      ),
    );

    yield* forkParked(
      Stream.runForEach(settingsChanges, (nextSettings) =>
        Effect.gen(function* () {
          const requestedAt = nextSettings.heheBark.testRequestedAt;
          if (!requestedAt || requestedAt === lastHandledTestAt) return;
          lastHandledTestAt = requestedAt;
          if (!nextSettings.heheBark.deviceKey.trim()) return;
          const baseUrl = normalizeBaseUrl(nextSettings.heheBark.publicWebBaseUrl);
          yield* sendBarkPush(nextSettings.heheBark, {
            title: "🎉 呵呵 Code · iPhone 推送已连通",
            body: "锁屏通知测试成功！Agent 待审批、完成或异常时会第一时间提醒你。",
            level: "timeSensitive",
            url: baseUrl || undefined,
          });
        }).pipe(
          Effect.catchCause((cause) =>
            Effect.logWarning("Failed to dispatch Bark test notification", { cause }),
          ),
        ),
      ),
    );
  });

  return BarkNotificationReactor.of({ start });
});

export const layer = Layer.effect(BarkNotificationReactor, make);
