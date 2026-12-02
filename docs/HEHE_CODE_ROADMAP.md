# 呵呵 Code (Hehe Code) 二开架构与路线图

> 仓库：`https://github.com/Slash214/hehe-code`（基于 `pingdotgg/t3code` MIT 协议定制）
> 定位：**零遥测 · 极速轻量 · `@Bot` 专属智能体编排 · iOS 远程监工 · 真实登录态浏览器与后台桌面操控** 的个人 AI 研发控制台。

---

## 一、分支与低维护策略

- `upstream-sync`：跟踪上游 `pingdotgg/t3code` 稳定提交，不做私有改动。
- `main`：**呵呵 Code** 主分支。遵循 **“薄改动底座 + 高内聚扩展模块”** 原则（不破坏上游核心接口签名），后续仅在需要同步底层 CLI 协议更新或关键修复时从 `upstream` 按需 `cherry-pick`。

---

## 二、分阶段演进路线

### Phase 1：纯净极速底座（已完成代码改造）

1. **源码级彻底去遥测与去云端依赖**
   - `apps/server/src/telemetry/AnalyticsService.ts`：移除硬编码 PostHog Key、`ingest.t3.codes`、后台定时上传协程与退出刷写，改为零分配空实现。
   - `apps/server/src/telemetry/Identify.ts`：停用 `anonymous-id` 读写与 `getServerOwners` 采集。
   - `packages/shared/src/otelEnvironment.ts`、`apps/web/src/cloud/publicConfig.ts`、`apps/server/src/cloud/publicConfig.ts`：永久关闭 Axiom 中继追踪与官方云端配置探测。
   - `apps/desktop/src/app/DesktopClerk.ts`、`apps/desktop/src/preload.ts`：跳过 `@clerk/electron` 桥接初始化（保留单实例锁、协议唤醒与本地 Codex OAuth 回调）。
   - `apps/desktop/src/updates/DesktopUpdatePolicy.ts`：默认关闭后台自动更新检查（`mode: "off"`），同时不触发企业策略对 WSL 的限制。
2. **性能瘦身与去卡顿**
   - `packages/shared/src/observability.ts`：默认关闭 `server.trace.ndjson` / `desktop.trace.ndjson` 全量细粒度刷盘（原版高频序列化 SQLite/RPC 产生百 MB 级磁盘 I/O；现改为仅当 `HEHECODE_TRACE_FILE=1` 时按需开启诊断）。
   - `apps/desktop/src/preload.ts`：缓存静态品牌信息与本地环境启用状态，对 `getLocalEnvironmentBootstraps` 增加 500ms 微缓存，消除输入框打字渲染时的千次级 `ipcRenderer.sendSync` 主线程阻塞。
   - `packages/contracts/src/settings.ts`：默认 `DEFAULT_GLASS_OPACITY = 100`（默认关闭 Windows Chromium 高开销毛玻璃模糊合成，保留设置项可手动开启）。
3. **品牌与 iOS PWA 就绪**
   - 桌面端、Web 标题、PWA `manifest.webmanifest` 与 iOS Safari 主屏幕元数据统一为 **呵呵 Code**（App ID：`com.slash214.hehecode`）。

---

### Phase 2：`@Bot` 专属智能体系统 + iOS 手机端进度与审批中心（已完成代码改造）

1. **`@Bot` 预设智能体调度（`apps/web/src/hehe/botStore.ts`）**
   - **开箱即用预设与模板**：默认内置 **`@架构`（高推理档位 · 负责拆解方案与架构设计）**，并在「呵呵工作台 · 我的 `@Bots`」内置一键模板（`@开发`、`@审代码`、`@控屏`），支持随时新建、编辑、删除自定义角色。
   - **统一 `@` 菜单置顶联动**：在聊天框输入 `@` 时，`我的 Bot` 永远置顶显示在候选列表最上方（下方保留文件、模型与跨会话引用，兼容肌肉记忆）；选中后自动联动对应的权限档位与推理强度，并在输入框上方展示可一键切换/移除的 `@Bot` 胶囊。
   - **无污染角色注入与中途接力**：发送时自动注入 `<hehe_bot_role>` 系统指令，聊天气泡自动净化展示纯净文本；同一会话中途随时输入 `@另一个Bot` 即可无缝切换角色接力。

2. **iOS 手机端远程监工闭环（`HeheStudioDialog.tsx` + `BarkNotificationReactor.ts`）**
   - **移动端「实时监工看板」**：侧边栏底部新增手机监工快捷入口（自动适配 iPhone Safari 底部抽屉），按 **「待你拍板（审批 / 提问 / 方案确认）→ 正在运行 → 最近就绪」** 分组汇总所有环境的主任务，一键直达对应会话拍板。
   - **Bark（APNs）锁屏推送服务（`apps/server/src/hehe/BarkNotificationReactor.ts`）**：订阅服务端 `MilestoneHub` 事件流，当主任务等待审批/输入、执行完成或异常中断时，直连用户配置的 Bark 服务发送 iOS 时效性锁屏通知（携带直达会话路由 Deep Link），并支持一键发送测试通知到 iPhone。

---

### Phase 3：融合 `ego lite`（已登录浏览器）+ `Cua Driver`（后台桌面软件控制）+ 高帧率 UI 微动效（已完成代码改造）

1. **`ego lite` 深度集成（`ExternalAutomationReactor.ts` + `HeheStudioDialog.tsx`）**
   - 服务端启动自动向 `~/.agents/skills/ego-browser/SKILL.md` 下发多 Space 隔离操作规范，并自动探测本机 `ego` CLI 版本。
   - 「呵呵工作台 · 浏览器与控屏」内置 **「一键迁移 Chrome 登录态」**（`ego import chrome`）与 **「唤起 ego 窗口接手」**（`ego open`）快捷按钮，配合 Bark 锁屏推送无缝处理二次验证。

2. **`Cua Driver` 深度集成（一键全局 MCP 挂载 + `@控屏` 角色内置）**
   - 服务端自动向 `~/.agents/skills/cua-driver/SKILL.md` 下发后台虚拟光标与多步打包操作规范。
   - 工作台提供 **「一键全局挂载 `cua-driver` MCP」** 开关，无需手改任何 JSON，所有新建/续接的智能体会话自动获得原生窗口树读取与后台虚拟光标操控能力；开箱默认内置 **`@控屏`** 角色（`full-access` 档位）。

3. **克制的高帧率 UI 动效体系（`apps/web/src/components/ui/*`）**
   - 根级挂载 `HeheMotionProvider`（`LazyMotion` + `domAnimation` + `MotionConfig reducedMotion="user"`）。
   - 精准落点：欢迎空状态页 `AnimatedGridPattern` + `@Bot` 弹簧放大 `Dock` + `BlurFade`；运行态输入框纯 GPU `BorderBeam` 流光 + `AnimatedShinyText`；用量统计 `NumberTicker`（直接驱动 DOM 文本节点，零 React 重渲染）；审批通过轻量 `canvas-confetti`；侧边栏工具按钮弹簧反馈。
   - **性能红线**：聊天消息列表（`LegendList`）、Diff 视图（`@pierre/diffs`）与终端（Ghostty/xterm）保持零重度动画，杜绝虚拟滚动掉帧。
