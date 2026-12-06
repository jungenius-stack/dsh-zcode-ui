# dsh-zcode-ui Agent Instructions

> 本仓库是**注入官方 DSH 宿主的换皮插件**（package `dsh-zcode-ui`），不是独立桌面 App。
> 没有 `ui/`、`src-tauri/`、`vite.config`、`ChatView.tsx`；不是 Tauri、没有 Rust。
> 前端在 `src/client/`，Agent 循环归宿主 `dsh-subagent`，启动靠 `dsh web`。
>
> **不要套用 `../ZCode/AGENTS.md` 的规则。** 那份文件属于隔壁的 ZCode 主仓库
> （`packages/desktop`、`packages/ui`、`apps/zcode-cli` 等 monorepo 结构），
> 与本插件仓库无关；按它去改会指向不存在的文件。

## 最高规则

动手前先读 [`docs/CHARTER.md`](docs/CHARTER.md)。它是本项目最高执行规则，
管代码、设计令牌、组件状态、宿主选择器、测试、文档、发布与部署。

优先级：**用户当前明确指令 > `docs/CHARTER.md` > `docs/HANDOFF.md` > `CONTRIBUTING.md` > `README.md` > 其他文档。**

用户明确要求例外时，必须在交付里写清：绕过了哪条、为什么、影响是什么、如何补回。不得静默例外。

## 一、仓库是什么

| 项 | 事实 |
|---|---|
| 包名 / 版本 | `dsh-zcode-ui` / 见 `package.json` |
| 形态 | DSH 客户端插件（换肤 + 侧栏 + 设置壳 + 标题提供方），不是独立 App |
| 宿主 | `@deepseek-ai/dsh-*`（CLI 命令 `dsh`，profile 在 `~/.dsh`） |
| 构建 | `tsdown`，产物 `lib/*.mjs` + `lib/client.js` |
| 注入方式 | `cordis.patch.yml` 的 `insert` 条目；**不得出现 `disabled: true`** |
| 客户端加载 | `window.__ModuleLoader__.load({ id: "dsh-zcode-ui", factory })` |
| Agent 循环 | 归宿主 `@deepseek-ai/dsh-subagent`；本仓库只渲染其事件、注入服务，不重写循环 |

## 二、真实目录结构

```text
src/                          Host 侧（Node）：插件入口、API、迁移、工作区、标题提供方
  index.ts                    Host 入口（cordis 插件）
  business-api.ts             Host HTTP 端点定义
  host-services.ts            宿主公共服务装配
  dependency-manager.ts       依赖面板（会运行 pnpm，能改写 node_modules）
  session-migration.ts        会话在工作区之间移动
  workspace-groups.ts         工作区分组
  workspace-preferences.ts    工作区偏好持久化
  session-title*.ts           first-prompt 标题生命周期与提供方
src/client/                   客户端侧（约 100 个文件）
  index.ts                    客户端入口（window.__ModuleLoader__ factory）
  CodexSidebar.tsx            侧栏壳
  session-tree.tsx            会话树
  CodexWorkspaceBrowser.tsx   工作区/项目浏览
  ChannelBrowser.tsx          频道浏览（注意大小写：不是 channel-browser.tsx）
  conversation-bubbles.ts     用户气泡与折叠
  conversation-layout.ts      会话区排版（码块/表格/气泡）
  conversation-header.ts      会话顶栏
  composer-tool-menus.ts      输入区工具菜单
  TurnNavigator.tsx           轮次导航（自绘轨）
  turn-rail-zcode.ts          ZCode 风格轮次刻度
  CodexSettingsPage.tsx       设置页（模型/API Key 等宿主分区）
  PluginConfigSection.tsx     插件配置分区
  settings-page-styles.ts     设置页样式
  zcode-tokens.ts             令牌映射表
  zcode-theme.ts              主题样式与同步
  host-anchor-contract.ts     宿主选择器运行时契约
  host-selector-scan.ts       完整哈希前缀扫描
tests/                        185 项：59 *.spec.ts + 42 *.assert.ts + 27 *.assert.mjs + 43 *.test.mjs + 14 工具/夹具
scripts/                      73 个 .mjs；gate 的 LAYOUT 23 项
docs/                         CHARTER、HANDOFF、KNOWN-ISSUES、DEVIATIONS、baselines 等
lib/                          构建产物（提交入库，宿主实际加载这里）
dist/                         tsdown 中间产物（gitignore）
design-language/ cdp-capture/ zcode-lab/   证据资产，gitignore
```

## 三、命令（只用这些）

从仓库根目录执行：

| 用途 | 命令 |
|---|---|
| 类型检查 | `npm run typecheck` |
| 单测（vitest，59 个 spec） | `npm run test:unit` |
| 工具自测 | `npm run test:tools` |
| 契约断言 | `node tests/run-assertions.mjs` |
| 真机布局（23 项 Chromium） | `npm run test:layout` |
| 快速门禁（推荐） | `npm run gate` |
| 重型真实宿主 | `npm run gate:host` |
| 构建（只写 dist） | `npm run build` |
| 同步仓库 lib（不部署） | `npm run sync:repo` |
| 部署（默认 dry-run，写入需审批） | `npm run deploy` |
| 发布准备（构建+测试+打包，不部署） | `npm run release:prepare` |
| 兼容别名（= build + sync:repo） | `npm run build:sync` |
| 隔离宿主兼容 | `npm run test:compat` |
| 活宿主锚点（需 DSH 已开 9223） | `npm run test:live-anchors` |

### 启动与验证边界

- 本插件**没有 `dev` / `start` 脚本**，不能单独运行。要看到界面，必须由宿主加载：
  - 宿主启动：`dsh web --no-open --port <n>`（本机 CLI 在
    `/Applications/DeepSeek Harness.app/Contents/Resources/runtime/cli/bin/dsh`）。
  - 隔离宿主：`npm run gate:host`，它自己打包、装进隔离 `DSH_HOME`、起真实 `dsh web`。
  - `npm run test:compat` 需要 `DCU_DSH_BIN` / `DCU_E2E_TARBALL` / `DCU_E2E_VERSION`
    三个环境变量，且版本必须在白名单内；一般直接用 `gate:host` 更省事。
- **基线验证用 `npm run typecheck` + `npm run test:unit`**（必要时再加 `npm run gate`）。
- `npm run test` 当前等于 typecheck → tools → unit → 断言 → 23 项本地布局；
  它**不会**拉起宿主的 14 万文件采集目录（那些在 `design-language/`、`zcode-lab/`，已 gitignore）。
  但它是分钟级全链，改一个小样式不必每次都跑。
- **不要**把 `design-language/`、`zcode-lab/`、`cdp-capture/` 加进 git。

## 四、改哪里、不改哪里

### 可以改

- `src/client/`：皮肤、侧栏、设置壳、会话渲染补丁。
- `src/` 根：Host 侧插件逻辑、API、迁移、偏好。
- `cordis.patch.yml`：只允许 `insert` 形态，不得禁用官方插件。
- `tests/`、`scripts/`、`docs/`：按 CHARTER 的流程更新。
- `lib/`：只能通过 `npm run build && npm run sync:repo` 生成，不手改。

### 不可改（不可变源）

- `@deepseek-ai/*` 宿主依赖（`devDependencies` / `peerDependencies` 里的那套）。
- 宿主运行时、宿主安装包、`~/.dsh` 中除本插件之外的 profile 内容。
- 宿主的 `dsh-subagent` Agent 循环。
- 第三方插件代码（只能通过外来内容契约收敛样式）。

需要改宿主行为时，先证明宿主有公开槽位/公共服务可用，再在本仓库实现；否则登记为“不可移植”。

## 五、常见错误认知（已核实）

以下说法是错的，别再写进任何文档或计划：

| 错误说法 | 事实 |
|---|---|
| 本仓库是 Tauri 桌面 App，改 `src-tauri/`、`ui/` | 不存在；是 DSH 插件 |
| 有 `ChatView.tsx`、`ModelConfig`、`AgentLoop`、`SessionRuntime`、`ToolCallView` | 这些组件名在本仓库不存在 |
| 用 `vite.config` | 用 `tsdown.config.ts`；测试配置是 `vitest.config.ts` |
| 本仓库跑 Agent 循环，要改 `AgentLoop` | 循环在宿主 `dsh-subagent` |
| 启动用 `npm run dev` / `start` | 没有这两个脚本；靠宿主 `dsh web` 加载 |
| `src/client` 有 116 个文件 | 实际 100 个；116 是 `src/` 全部（含根目录 16 个） |
| 源码里有 `deepseek-reasoner` | `src/` 与 `tests/` 中 grep 为 0 |
| `channel-browser.tsx`、`session-migration.ts` 在 `src/client/` | 实际是 `ChannelBrowser.tsx`；迁移等在 `src/` 根 |
| 仓库有 14 万测试文件，`git add -A` 危险 | `git ls-files` 544 个；`tests/` 185 项；14 万是采集资产且已 gitignore |
| `*.bak-*` 会被提交 | `.gitignore` 已覆盖；不入库 |

## 六、执行规则

1. 若其他项目文档与 `docs/CHARTER.md` 冲突，以 CHARTER 为准。
2. 无版本化 ZCode 证据，不改视觉值。
3. 不自动批准或自动更新黄金基线。
4. 不新增未登记宿主选择器；不新增无退役条件的临时适配器。
5. 未获用户明确批准，不部署、不发布、不推送、不打 tag。
6. 没有已知分母、证据、测试和偏离登记，不宣称“完全对齐”。
7. 同一类修法连续失败两次，先停下来重写前提，再写第三种修法。
8. 报告必须区分：已查证 / 未验证 / 盲区 / 有意偏离。

## 七、交付模板

```text
## 本次变更
- 问题 / 类型 / 影响角色·组件·状态

## 证据
- ZCode 版本 / asar 或活体来源 / 原始值 / 目标值 / 证据等级

## 实现
- 修改文件 / 模型与文档更新 / 宿主契约变化

## 验证
- typecheck / unit / 断言 / 布局 / 活体 / 隔离宿主 / 未执行项及原因

## 风险与回滚
- 最坏影响 / 回滚方式 / 是否需要部署审批

## 债务与偏离
- 新增适配器及退役条件 / 新增或修改偏离 / 遗留问题
```
