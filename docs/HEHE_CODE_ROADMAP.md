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

### Phase 2：`@Bot` 专属智能体系统 + iOS 手机端进度与审批中心

1. **`@Bot` 预设智能体调度**
   - **数据结构**（存储在 `.t3/userdata/bots.json` + 设置页可视化管理）：
     - `id` / `handle`（如 `@架构`、`@前端`、`@后端`、`@控屏`、`@浏览器`、`@审代码`）
     - 绑定的 `providerInstanceId` + `model` + 推理档位（Effort）
     - 专属 `systemPrompt` + 默认挂载的 `skills` / `mcpServers`
     - 默认权限模式（只读 / 自动编辑 / 完全访问）与默认运行环境（本机 Windows / 远端 MacBook / Colab）
   - **输入框交互**：
     - `@` 优先唤起专属 Bot 面板（文件引用调整为 `#` 或在 `@` 面板下方分组展示），选中后以胶囊标签展示当前调度 Bot；
     - 支持同一会话内中途 `@另一个Bot` 无缝接力上下文。

2. **iOS 手机端远程监工闭环（Tailscale + Safari PWA + Bark APNs 推送）**
   - **零云端连接**：通过 Tailscale Serve 暴露私网 HTTPS 地址，iPhone Safari 打开后“添加到主屏幕”即以全屏独立 App（`呵呵 Code`）运行。
   - **移动端专属“监工视图”**：
     - 顶部汇总所有主机（Windows / MacBook / Colab）的运行中会话、当前 `@Bot`、步骤进度；
     - 针对触屏优化的大尺寸 **「批准 / 拒绝 / 追加指令 / 停止」** 审批卡片。
   - **Bark 原生推送钩子（`apps/server`）**：
     - 配置你的 iOS Bark 推送 Key（支持自建或官方 APNs 通道）；
     - 当会话 **等待权限审批 / 任务完成 / 运行报错 / 浏览器需人工接手** 时秒推 iPhone 锁屏通知，点击通知携带 Deep Link 直接跳回对应会话页面。

---

### Phase 3：融合 `ego lite`（已登录浏览器）+ `Cua Driver`（后台桌面软件控制）

1. **`ego lite` 深度集成（解决网页登录态、防风控与多任务并发）**
   - 内置 `citrolabs/ego-lite`（MIT）的 `ego-browser` Skill 与状态探针，开箱即用。
   - 首次引导一键继承本机 Chrome 登录态、Cookie、书签与扩展；每个 Agent 会话分配独立后台 **Space** 并行操作网页，不抢占日常浏览标签页。
   - 会话栏增加 **「切到 ego Space 接手」** 快捷动作，遇到验证码或二次确认时一键切过去点一下即可继续（同时联动 Bark 推送提醒）。

2. **`Cua Driver` 深度集成（解决 Windows / macOS 原生桌面软件操控）**
   - 接入 `@trycua/cua-driver`（Windows 下直接走进程内 Rust 运行时：Win32 + UI Automation + 窗口消息；macOS 下走 Accessibility + 独立虚拟光标）及 `cua-driver mcp`。
   - 默认绑定给 **`@控屏` Bot**：
     - 直接读取目标桌面软件的原生按钮、输入框与菜单节点，后台操作不抢物理鼠标、不强制弹前台；
     - 支持多步动作打包一次执行，大幅降低截图轮询延迟与 Token 消耗。
