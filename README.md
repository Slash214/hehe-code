# 呵呵 Code (Hehe Code)

**隐私优先 · 零遥测 · 极速轻量 · `@Bot` 专属智能体编排 · 移动端远程监工的个人 AI 研发控制台**

> **声明（Disclaimer）**：本项目（**呵呵 Code / Hehe Code**）是基于开源项目 `pingdotgg/t3code`（MIT License）独立演进的**非官方（Unofficial）个人定制分支**，与 T3 Tools, Inc. 没有任何隶属、合作或官方背书关系。

---

## 核心特性与定制方向

- **源码级零遥测与纯本地可控（Phase 1 已落地）**
  - 源码级彻底移除 PostHog 上报（`AnalyticsService`）、身份追踪（`Identify`）、Axiom 中继追踪、Clerk 登录桥接及后台自动更新检查。
  - 所有会话、工作区状态与配置仅保存在本地 SQLite 与本地目录，支持局域网与 Tailscale 私网直连。
- **性能瘦身与低延迟交互（Phase 1 已落地）**
  - 默认关闭高频细粒度 `*.trace.ndjson` 磁盘刷写（仅在设置 `HEHECODE_TRACE_FILE=1` 时按需开启诊断）。
  - 优化 Electron 预加载层高频同步 IPC（`sendSync`）调用缓存，消除输入框打字与切换时的渲染阻塞。
  - 默认关闭 Windows 下高 GPU 开销的毛玻璃模糊合成。
- **`@Bot` 专属智能体团队（Phase 2 已落地）**
  - 内置 `@架构`（高推理拆解方案）及一键模板（`@开发`、`@审代码`、`@控屏`），输入框敲击 `@` 置顶唤起专属 Bot、自动切换权限与推理档位，并支持会话中途 `@` 无缝接力。
- **iOS 远程进度看板与审批闭环（Phase 2 已落地）**
  - 内置「呵呵工作台 · 移动监工看板」+ 服务端 **Bark（APNs）** 锁屏通知服务，搭配 Tailscale 私网与 iPhone Safari 主屏幕 PWA，任务待审批、完成或异常时秒推锁屏通知并一键跳回拍板。
- **已登录浏览器与后台桌面操控增强（Phase 3 已落地）**
  - 内置 **`@控屏`** 专属角色与服务端 `ExternalAutomationReactor`（启动自动向 `~/.agents/skills` 下发 `ego-browser` 与 `cua-driver` 标准化技能，实时探测本机工具就绪状态）。
  - 深度联动 **[ego lite](https://github.com/citrolabs/ego-lite)**（工作台支持一键触发 `ego import chrome` 迁移 Chrome 登录态与书签，多任务独立后台 Space 并行不抢标签页，遇扫码/验证码一键唤起 `ego` 窗口人工接手）。
  - 深度接入 **[Cua Driver](https://cua.ai/docs/cua-driver)**（工作台一键将 `cua-driver` MCP 全局挂载到所有智能体会话，后台独立虚拟光标读取原生控件树打包执行，不抢物理鼠标）。
- **克制丝滑的高帧率 UI 动效（已落地）**
  - 保留 `@base-ui/react` + Tailwind 4 + CVA 极速底座，按需接入 `motion`（`LazyMotion` + `domAnimation` + `m`）与 Magic UI 微交互：欢迎空状态页 `AnimatedGridPattern` + `@Bot` 悬浮 `Dock`、Agent 运行态输入框 `BorderBeam` 流光与 `AnimatedShinyText`、Token/花费统计 `NumberTicker` 零重绘滚动、审批通过礼花反馈；**严格避开聊天虚拟列表（`LegendList`）、Diff 视图与终端**，确保满帧零掉帧。

完整二开架构与路线图见：[docs/HEHE_CODE_ROADMAP.md](./docs/HEHE_CODE_ROADMAP.md)。

---

## 开源协议与商标说明

- 本仓库源代码遵循 [MIT License](./LICENSE)。
- 本项目为非官方独立定制版本（Unofficial Fork），不隶属于 T3 Tools, Inc.；原上游项目商标政策参见 [TRADEMARK.md](./TRADEMARK.md)。
