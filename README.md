# 呵呵 Code (Hehe Code)

<p align="center">
  <img src="./assets/prod/logo.svg" width="88" height="88" alt="呵呵 Code Logo" />
</p>

**面向 Codex (GPT) + Grok Build (Cursor) + Antigravity (Gemini) + Claude 的官方原生多引擎协同开发工作台**

- **个人开源仓库**：https://github.com/Slash214/hehe-code
- **核心定位**：零遥测 · 纯本地可控 · 多引擎异构协同编排 · 代码隔离红线护栏 · iOS 扫码远程监工与锁屏推送

> **声明（Disclaimer）**：本项目（**呵呵 Code / Hehe Code**）由 [@Slash214](https://github.com/Slash214) 基于开源项目 `pingdotgg/t3code`（MIT License）深度定制演进，属于独立的个人二开版本，与原上游团队无隶属或官方背书关系。

---

## 核心特性

### 1. 四大官方原生引擎一等公民协同

- **Codex (`CodexDriver`)**：OpenAI 官方 CLI / ChatGPT 订阅直连，擅长复杂编码落地、修硬核 Bug 与终端自测闭环（默认绑定 `@架构` / `@开发`）。
- **Grok Build (`CursorDriver`)**：Cursor 官方 `@cursor/sdk` 原生驱动，支持直接调用 Cursor 账号内的 **Grok / Composer / Claude** 模型（默认绑定 `@审代码` 做异构交叉盲审）。
- **Antigravity (`AntigravityDriver`)**：Google 官方 Antigravity ACP 协议直连，原生驱动 **Gemini** 超长上下文与多模态能力（默认绑定 `@探索` 全局走读双端仓库、原型与接口文档）。
- **Claude (`ClaudeDriver`)**：Anthropic 官方 Claude Code SDK 原生驱动，随时平滑接入协同。

### 2. 多引擎角色绑定、一键接力与异构盲审

- **跨端实时同步 `@Bots`**：所有自定义 `@Bot`、红线规则与快捷指令落盘服务端 `ServerSettings`，电脑、MacBook 与 iPhone Safari 实时同步。
- **输入框全场景 `@角色` 与 `⚡ 快捷指令` 栏**：支持在老会话与新会话随时一键切换角色并自动联动切换底层引擎与权限档位。
- **回复下方一键接力流转**：任意方案回复底部支持一键 **「交给 `@开发` 按此方案落地」** 与 **「交给 `@审代码` 异构盲审 Diff」**（自动避开当前编码引擎，杜绝同源盲区）。

### 3. 项目级代码隔离红线护栏与共享交接黑板

- 支持按项目或全局配置**团队分工与代码隔离规范**、**禁改目录/文件名匹配词**与**共享交接黑板（Shared Scratchpad）**。
- 每次发消息自动置顶注入规则防遗忘（聊天气泡自动净身不乱屏）；一旦检测到改动触碰禁改路径，输入框底部实时亮起红字预警。

### 4. iOS 扫码免密移动监工、手机一键跑脚本与 APNs 锁屏推送

- **扫码秒连**：呵呵工作台内置局域网 / Tailscale 带 Token 配对二维码，iPhone 相机一扫即进 Safari 全屏 PWA 监工台，无需额外安装手机端软件。
- **手机端一键跑电脑脚本**：会话卡片直出当前项目脚本（如编译打包、`.bat` 平板推包脚本），手机点一下即可在电脑后台终端执行。
- **Bark (APNs) 锁屏推送**：Agent 等待审批、完成或异常时秒推 iPhone 锁屏通知，点击横幅直达对应会话拍板。

### 5. 已登录浏览器（ego lite）与后台桌面控屏（Cua Driver）

- 内置 **`@控屏`** 角色与 `ExternalAutomationReactor`，自动向 `~/.agents/skills` 下发标准化技能，支持一键迁移 Chrome 登录态与一键全局挂载 `cua-driver` 后台虚拟光标 MCP。

### 6. 源码级零遥测与 60fps 极速性能红线

- 彻底移除 PostHog、Axiom、Clerk 与后台静默更新检查；关闭高频 `*.trace.ndjson` 磁盘刷写与同步 IPC 阻塞；严守聊天虚拟列表（`LegendList`）、Diff 与终端零重动画性能红线。

---

## 开源协议

- 遵循 [MIT License](./LICENSE)。
