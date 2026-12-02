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
- **已登录浏览器与后台桌面操控增强（Phase 3 规划）**
  - 深度联动 **[ego lite](https://github.com/citrolabs/ego-lite)**（一键复用 Chrome 登录态，多 Agent 独立后台 Space 并行不抢标签页）。
  - 深度接入 **[Cua Driver](https://cua.ai/docs/cua-driver)**（Win32 / UI Automation / Accessibility 语义节点后台操控，多步动作打包执行，不抢物理鼠标）。

完整二开架构与路线图见：[docs/HEHE_CODE_ROADMAP.md](./docs/HEHE_CODE_ROADMAP.md)。

---

## 开源协议与商标说明

- 本仓库源代码遵循 [MIT License](./LICENSE)。
- 本项目为非官方独立定制版本（Unofficial Fork），不隶属于 T3 Tools, Inc.；原上游项目商标政策参见 [TRADEMARK.md](./TRADEMARK.md)。
