# 交接文档：dsh-zcode-ui 的 ZCode 继承工程

> 面向：下一个对话里的自己（或接手的人）。
> 初写于 2026-11-03；2026-12-27 更新。分支 `fix/audit-2026-12-27`，版本 **2.4.0**；阶段 1–3 完成，阶段 4–6 部分完成（余项见 `handoff/2026-12-03/09-PROGRESS.md`）。CI 远端 **BLOCKED**（未推送 / 缺 `workflow` scope）。
> 本文是**状态与交接入口**：目标、现状、废弃路线、下一步、硬规则都在这里。
> **最高执行规则是 [`CHARTER.md`](CHARTER.md)**；以后所有优化、测试、发布与部署都必须先读并遵守总纲。冲突时以总纲为准。
> **真实架构、命令与禁止事项见根目录 [`AGENTS.md`](../AGENTS.md)**：本仓库是注入 DSH 宿主的换皮插件，不是独立 App，也没有 Tauri/`src-tauri`/`ChatView`。

---

## 一、总目标（一句话）

**把 `dsh-zcode-ui` 做成 ZCode 视觉与交互语言的忠实复刻——每一个数值、每一条动效、每一处文案，都能追溯到对 ZCode 本体的实测或源码取证；并用回归断言把「已对齐」锁死，防止回退。**

展开成三条可判定的判据：

1. **可追溯**：任何视觉决策背后要么是 CDP 活体读数，要么是 asar 里的源码/样式原文，要么是设计语言文档里的实测记录（带章节号）。**不允许"感觉像"。**
2. **可验证**：已对齐的点写成断言（当前 69 个脚本 / 66 通过 / 3 不适用），改坏立刻报红；结构性差异写成文档登记，不靠记忆。
3. **可解释的偏离**：凡是与 ZCode 不同之处，必须能回答"为什么不同"（宿主约束 / 无障碍 / 性能 / 结构差异），并登记在册。

**采集 ZCode 的手段（按可信度排序）**：
- **9224 CDP 活体**（最强）：连进运行中的 ZCode，读 computed style、触发交互、截图
- **运行时样式表**（强）：`design-language/night2/zcode-live-styles.css`（480,065 字节，ZCode 真正加载的那份）
- **asar 源码**（强）：`/Applications/ZCode.app/Contents/Resources/app.asar`（341MB）
- **设计语言文档**（中）：`design-language/*.md`（63 份），是前人的实测记录
- **tokens.json / spec.json**（弱）：**可能是基础层而非运行时值，已被证明会撒谎**（见废弃清单）

---

## 二、现在做到哪一步

### 2.1 硬指标

| 项 | 当前值 |
|---|---|
| 版本 | **2.4.0**（`package.json`；`fix/audit-2026-12-27`） |
| Node | 支持 `^22.19.0 || >=24.0.0`；本机当前使用 **22.23.4**。默认 PATH 曾解析到 **22.12.0**（低于要求）；`gate` 已在任何 lane 前增加预检，不满足时退出 2 并给出建议版本。 |
| 阶段 | **阶段 1 完成；阶段 2 完成；进入阶段 3** |
| Git | 阶段 1/2 提交均在 `align/zcode-4.1.2`；最新提交见 `git log` |
| 断言 | **69 个脚本 / 66 通过 / 3 不适用 / 0 失败**（42 TS + 27 MJS） |
| 单元 / 集成 | **59 个 spec 文件 / 438 通过 / 1 跳过** |
| 布局检查 | **23 项非部署检查全过**；`gate:host` 在 DSH 0.2.1-rc.2 隔离宿主通过 |
| CI | `.github/workflows/ci.yml` 已入库；远端实际运行 **BLOCKED**（未推送 / push 凭据缺 `workflow` scope） |
| 门禁 | 2026-12-04 最终复验：`npm run gate` **524/524 PASS**；CI 远端仍 BLOCKED |
| 设计语言文档 | `docs/design-language/` 下 model / components / deviations / generated；旧文档归档在 `docs/history/` |
| 4.1.2 全量采集 | **31,903 文件 / 379,469,029 字节**（`harvest/4.1.2-272b576b-full/manifest.json`，不是早期 dry-run 的 5,417 文件） |

### 2.2 已完成的扫描规模

| 轮次 | 范围 | 结果 |
|---|---|---|
| 夜间第一批（10-29/30） | 20 批 × 96 模块 | 103 条可修差异全部落地；新增 20 份断言 |
| night2 深扫（11-02/03） | **14 个界面面** | 差异 **173** 条（可机械 87 / 触裁决 48 / 需活体 38），复核成立 162，**落地 74** |
| 9224 活体实测 | 双主题令牌 + 交互 | **3 处色值更正**（侧栏底/设置页底/浮层字）+ 菜单/⌘K/焦点环数据 |

**14 个面**：菜单、悬停卡 tooltip、对话框、toast、空态、滚动条、焦点键盘、禁用加载、徽标、markdown、设置页、频道定时归档、无参照二轮、主题层叠。

### 2.3 needs-live 38 条的最终分布

- **17 条已收口**（改完 或 确认本来就对）
- **12 条登记不改**（宿主组件差异 8 + 既有裁决维持 4）
- **7 条待人眼目检**（观感类，脚本给不了）
- **2 条已采完、结论是不动**（设置页开关/下拉，均为宿主组件）

---

## 三、之前废弃了什么（别再走一遍）

### 3.1 被实测推翻的"事实"

| 曾以为 | 实际 | 教训 |
|---|---|---|
| 浅色侧栏底 `#f5f5f5`（tokens.json `oklch(97%)`） | **`#f0f0f0`** | tokens.json 记的是**基础层**，运行时被 `.theme-zai-light` 覆盖 |
| 浅色设置页底 `#fafafa` | **`#f8f8f8`** | 同上，取 `--color-background` |
| 浮层主文字 `#0a0a0a` | **`#0d0d0d`** | 按 tooltip 配对"推断"过猛，实测是 `--color-tooltip-foreground` |
| 折叠动画走 move 档 `(0,0,.2,1)` | **collapse 档 `(.4,0,.2,1)`** | ZCode 用 `.3s ease-in-out`，其主题把该关键字重定义了 |
| 归档是"行内两步换钮" | **模态确认弹窗** | 旧结论引的是**我们自己的代码注释**——循环论证 |
| ZCode 菜单内距 `0 10px` | 右键菜单是 `4px 8px`（且是宿主组件） | 不同表面不同值，别混用 |
| 轮次刻度过渡 200ms | **150ms** | asar `duration-150 ease-out` |
| 设置页开关/下拉是"我们的组件" | **都是宿主组件** | 改宿主规格 ≠ 改插件规格 |

### 3.2 踩过并修复的工程坑

| 坑 | 表现 | 解法 |
|---|---|---|
| **ZCode 调试端口** | 传 9224 无效 | **内置强制 9229**，须设 `ZCODE_DISABLE_FIXED_REMOTE_DEBUGGING_PORT=1`；旧记录称该构建禁用 HTTP `/json/*`，**2026-12-02 本次实跑已返回 200，不再把禁用当现行结论**（端口生命周期仍受单实例锁影响）；`open -n` 会被单实例锁踢掉（表现为"5 秒死"） |
| **判断端口是否活着** | 查日志里的 `DevTools listening` 行 | 日志是历史记录，进程退了还留着 → **必须查 `lsof -iTCP:9224` 真实监听** |
| **工作流用 `Date.now()`** | 秒挂 | 沙盒要求可复现，禁用 |
| **`world.run('sleep',['300'])`** | 撞默认 300s 超时自杀 | 不要阻塞等待外部条件 |
| **门禁在高负载下假红** | 22 项布局全崩、vitest "无法判定" | 14 子代理 + 22 浏览器检查并发导致（历史规模）；**复跑即绿**，别据此回退代码 |
| **`scrollbar-gutter:stable`** | 永久吃 15px，Pro 设置页不再随主栏伸展 | 回退为 `scrollbar-width:thin` |
| **`.assert.ts` 过不了 tsc** | 612 条断言被门禁全撤 | 断言文件一律 **`.assert.mjs`**（纯 JS，无类型标注） |
| **断言锁了错值** | 正确代码反被拦 | 发现旧断言写着"实测"但值是猜的 → 必须连证据一起更正 |
| **2.2.0 覆盖了 2.1.0 的对齐** | `search.empty` 从「没有找到相关任务」变回「暂无相关结果」 | 发版前跑一次术语键比对 |
| **宿主 Menu 想改就改** | 会波及所有宿主界面 | 宿主 primitives 差异一律**登记不改** |

### 3.3 已否决的方案（有结论，别再提）

- **OpenDesign 的"半透明侧栏"**：9 组合实测，半透明 60/75% 无一全项达 WCAG AA（分组标题最低 1.86:1），**保持实色**；"条件半透明"挂账 P3。
- **断言写在 `.assert.ts`**：见上。
- **用 tokens.json 当运行时真值**：见上。
- **改 ZCode 内置 9229 端口**：不改，改用环境变量压制它。

---

## 四、下一步：阶段 3 — 令牌、组件与生命周期 correctness

1. **3.1 令牌三层重构**：以 model 的 primitive / semantic / component 为骨架，清理消费边界。
2. **3.2 死令牌与字面量清理**：只删经证明无消费的角色，不改批准基线值。
3. **3.3 主题信号归一**：统一亮暗主题与宿主信号，避免多套判定并存。
4. **3.4 生命周期层**：把安装、卸载、热更新与宿主重建纳入显式状态。
5. **3.5 焦点与状态修复**：消费 components.json 中的 gap，优先处理 user-bubble focus 等可访问性缺口。
6. **3.6 行为测试**：把状态矩阵转成可执行回归，继续不让 N/A 冒充“没测试”。

### 固定流程（每轮都这么做）

```
采集（9224 活体 / 运行时样式表 / asar）
  → 写面报告（差异表 + 证据 + 分类 mechanical/deviation/needs-live）
  → 独立复核（另一双眼睛重跑提取）
  → 落地（只落 mechanical 且 verified）
  → node tests/run-assertions.mjs  →  node scripts/gate.mjs（含干净构建）
  → 门禁红了：git restore 该文件，不硬顶
  → 发版：package.json + 双 CHANGELOG + tag + GitHub Release
```

---

## 五、硬规则（违反会出事）

### 运行环境
- **绝不重启 ZCode**（除非用户明确要求）；9224 只读，不改状态、不 `Page.reload`
- DSH 重启必须走 `restart-with-debug.sh`，且**先备份** `~/.dsh/profiles/desktop/package.json` 与 `cordis.patch.yml`
- 判断进程/端口用 `lsof`，**不信日志**

### 代码
- **断言文件一律 `.assert.mjs`**（纯 JS，无 TS 语法），仓库里 `.assert.ts` 会被 `tsc` 拦
- 改代码前先 grep 断言库：**很多断言锁着旧值**，改了要连证据一起更正
- 模板字符串里的 CSS 注释**禁止出现反引号**
- 文件行数有预算（`structure-budget.assert.mjs`），加行前先看
- 圆角/颜色字面量有白名单（`design-system.assert.ts`），新增要登记理由

### 工作流
- 沙盒禁用 `Date.now()` / `Math.random()` / `fetch`
- 不要用阻塞 `sleep` 等外部条件（撞 `world.run` 默认 300s 超时）
- 改脚本会重置在飞的子代理 → **一次性想清楚再改**
- 门禁非零先复跑一次再裁决（高负载会假红）

### 版本
- 打 tag 必须同步 CHANGELOG 章节（`version-ledger.assert.ts` 会拦）
- 文档里的数字（断言数等）与 `docs/baseline.json` 必须一致（`docs-baseline.assert.ts` 会拦）
- 改断言数后要跑 `node --import tsx scripts/baseline.mjs` 重生成基线

---

## 六、关键文件地图

```
dsh-zcode-ui/                              插件仓库（公开：jungenius-stack/dsh-zcode-ui）
├── AGENTS.md                               Agent 入口（真实架构、命令、禁止事项）
├── docs/CHARTER.md                         ★ 最高执行总纲（以后所有优化都按它）
├── src/                                    Host 侧（Node，16 个文件）
│   ├── index.ts                            Host 入口（cordis 插件）
│   ├── business-api.ts                     Host HTTP 端点
│   ├── dependency-manager.ts               依赖面板（运行 pnpm，能改写 node_modules）
│   ├── session-migration.ts                会话跨工作区移动
│   ├── workspace-groups.ts / workspace-preferences.ts   工作区分组与偏好
│   └── session-title*.ts                   first-prompt 标题生命周期
├── src/client/                             客户端侧（100 个文件）
│   ├── zcode-theme.ts                     主题样式与同步
│   ├── zcode-tokens.ts                    令牌映射表
│   ├── CodexSidebar.tsx                   侧栏壳（菜单/搜索面板/页签）
│   ├── session-tree.tsx                   会话树
│   ├── CodexWorkspaceBrowser.tsx          工作区树（会话行/拖拽/悬停卡）
│   ├── ChannelBrowser.tsx                 频道浏览（注意大小写）
│   ├── conversation-layout.ts             会话区排版（码块/表格/气泡）
│   ├── conversation-header.ts             会话顶栏
│   ├── composer-tool-menus.ts             输入区工具菜单
│   ├── TurnNavigator.tsx / turn-rail-zcode.ts   轮次导航
│   ├── settings-page-styles.ts            设置页样式
│   └── archive-confirm.ts / locales.ts    归档确认 / 文案表
├── cordis.patch.yml                        注入清单（只允许 insert，不得 disabled）
├── tests/                                  spec / assert / 工具测试（数以 docs/baseline.json 为准）
├── scripts/                                生成器、校验器与 gate（LAYOUT 23 项）
├── lib/                                    构建产物（宿主实际加载这里）
├── docs/BASELINE.md                        基线数字
├── docs/design-language/
│   ├── model.json                         90 角色类型化视图
│   ├── components.json                    六 P0 组件状态矩阵
│   ├── deviations.json                    偏离登记真源
│   └── generated/                         coverage / gaps / tokens / metrics 生成物
└── docs/history/                           旧 COVERAGE-MATRIX 与 ZCODE-DESIGN 归档

design-language/                           设计语言知识库（**不在 git 里**，最脆弱）
├── 01…08*.md                              63 份实测文档
├── night-audit/                           第一批：20 批报告 + 早报 + 增补
└── night2/                                night2：14 面报告 + 活体数据 + 样式表
    ├── NIGHT2-REPORT.md                   总报
    ├── surface-1…14.md                    逐面报告（含复核节）
    ├── live-findings.md                   9224 活体令牌对照
    ├── live-interactive-findings.md       交互实测（菜单/⌘K/设置页）
    ├── zcode-live-styles.css              ★ ZCode 运行时样式表（480KB，最强证据源）
    └── live-verdicts.md                   needs-live 逐条裁决
```

---

## 七、新对话开场（直接粘）

> 接手 `dsh-zcode-ui` 的 ZCode 继承工程。先读 `docs/HANDOFF.md`（就是本文），它写了总目标、现状、废弃路线和硬规则。
> 当前版本 2.4.0，分支 `fix/audit-2026-12-27`；阶段 0–6 已提交，最新提交见 `git log`。
> 发布状态（2026-12-10）：v2.3.11 / v2.3.12 已打 tag 并发布 npm，2.3.12 的 GitHub Release 已建。
> 2.3.13 已发布（npm 渠道表述、12 个断链、homepage）；2.3.14 换 README 截图；2.3.15 已发布（首图合成）；2.3.16 修 hero 工作区条与输入卡宽度不同源，待发布。
> 未获用户明确批准前不推送、不发布。
> 要采集就按 `design-language/night2/live-readonly.mjs` 的只读模式起步；需要弹菜单时先确认用户空闲。
> 硬规则：不重启 ZCode、断言用 .mjs、改代码前先查断言是否锁着旧值。

---

## 八、2026-12-01：全量继承到新工作区（本节之后的路径以本仓库根为准）

ZCode 侧的工作根是 `~/Downloads/优化UI插件区/`，它同时装着三样东西：仓库本体 `uiplug/`、
设计语言知识库 `design-language/`、以及夜跑产物。现在这个仓库根**就是**新的工作根，
三样东西按"谁被代码引用"重新落位：

| 落点 | 内容 | 状态 |
|---|---|---|
| `design-language/`（仓库根） | 985 文件 / 40MB，**自带独立 git 仓库**，`night15/night15.workflow.ts` 为未提交修改 | 已 `.gitignore` |
| `cdp-capture/`（仓库根） | 49 文件 CDP 实测数据，被 `sidebar-width.ts` / `zcode-theme.ts` / 多个断言按相对路径引用 | 已 `.gitignore` |
| `zcode-lab/` | 89 份报告 + 458 个 workflow 脚本 + 截图录屏证据，映射表见 `zcode-lab/INDEX.md` | 已 `.gitignore` |

逐文件 sha256 校验：三处均"缺失 0 / 多出 0 / 内容不同 0"。`uiplug/`（本仓库副本）与
`.cache/`（100MB Swift 缓存）按设计未继承，理由同上表所在文档。

### 8.1 继承后第一次体检的结论（2026-12-01 实跑）

| 项 | 结果 | 命令 |
|---|---|---|
| 类型检查 | 通过，零输出 | `npx tsc --noEmit` |
| 断言套件 | **64 通过 / 3 跳过 / 1 失败**（68 脚本） | `node tests/run-assertions.mjs` |
| 失败项 | `docs-baseline.assert.ts` | — |
| 构建产物新鲜度 | 通过（部署位是软链，与仓库同源） | `node scripts/verify-bundle-freshness.mjs` |
| DSH 宿主指向 | `~/.dsh/profiles/desktop/package.json` 的 `link:` 已指向本仓库 | — |

### 8.2 唯一失败项的根因：ZCode 已从 3.17.2 升到 4.1.2

`docs-baseline` 比对的不是代码，是**装机 ZCode 的编译样式表指纹**。本机 ZCode 已于
2026-11-30 升级到 **4.1.2**（asar 387,827,873 字节），样式表随之变化：

```
基线登记：styles-DoQBb7i7.css  491,148 B  sha256 124fa3de…
磁盘实况：styles-BBAJDbtu.css  493,689 B  sha256 3cd9d32f…   asarMtime 2026-11-30T13:17:10Z
```

这条红是**哨兵按设计工作**，不是继承弄坏了仓库。处置顺序按 HANDOFF 第四节的老规矩：
先对照上游变化 → 再决定是否重定基线。**不要直接跑 `baseline.mjs` 把红刷绿**，那等于
把"未复核的上游漂移"盖章成新真值。

漂移量已量化（旧快照 `design-language/night2/zcode-live-styles.css` vs 新 asar 抽取）：

| 口径 | 数值 |
|---|---|
| CSS 变量总数 | 589 → 599 |
| 共有变量 | 587 |
| 值发生变化 | **11** |
| 新增变量 | **12**（含 `--zcode-enter-duration: .26s`、`--zcode-reveal-ease: ease-out`、`--conversation-inset: 16px/48px`、`--v4-message-inline-padding: 0px`） |
| 仅旧版有 | 2 |

值变化的 11 个里，与皮肤相关的主要是前景色三兄弟：`--color-foreground`（neutral-800/300 →
neutral-900/100）、`--color-foreground-subtle`（neutral-800 60% → neutral-900 70%）、
`--color-foreground-subtlest`（Zai 覆盖层：亮色 neutral-900 **40%** / 暗色 neutral-300 **30%**；旧句「40% → 70%」把不同上下文混读了，已更正）。其余为 `--font-mono` 多语言字体栈、
`--tw-*` 内部量。**核心底色未变**（`--color-background` 浅色仍 `#f8f8f8`）。

结论：这是"局部复核"级别的漂移，不是"全量重做"。但**下一步任何 UI 对齐都必须以 4.1.2 为准**，
不要继续引用 3.16.3/3.17.x 的账本数值（第 29 号报告早已把这条列为头号真坑）。

### 8.3 已收口（2026-12-01 当晚）

上面那条红已经处理完，处置过程与证据见 `docs/PLUGIN-CONFIG-2026-12-01.md`：

- 主文字色跟到 4.1.2（浅 `#171717` / 暗 `#f5f5f5`），依据是同内容比色的 ΔL\* 7.4 / 11.6；
  ZCode 同时调整的 α 阶梯**没有跟**——暗色跟进去会把 secondary 压到 5.10:1、subtlest 压到 2.21:1，
  本仓按 AA 保持原 α，已登记为可解释偏离。
- `docs/baseline.json` 已重定（asar 哨兵换成 `styles-BBAJDbtu.css` / `3cd9d32f…`），
  前提是 11 处变值已逐个查过消费点（全部是注释，零运行时影响）。
- 插件设置区版式一并修好（说明左缘 +320px→0、头部死空 76px→0、标题到分组 162px→54px），
  新增 `scripts/verify-plugin-config-layout.mjs` 并接进 `gate.mjs` 的 LAYOUT（布局项 22→23）。
- `npm run gate` **全绿**：断言 0 失败、vitest 全过、布局 23/23、上游哨兵通过。

## 九、2026-12-02：阶段 1 证据与基线修正（已提交）

- `docs/baselines/zcode-4.1.2.json` 按语义角色登记 4.1.2 的 colors / typography / spacing / radii / motion / components；
  每条包含 `version`、`asarSha`、`source`、`scope`、`raw`、`computed`、`evidence`、`consumedBy`、`verifiedOn`。
  数据只取自 `design-language/harvest/4.1.2-272b576b-full/analysis/*-r2.md`，不把 catalog 的第三方高频值当 ZCode 规格。
- `scripts/zcode-design-mine.mjs` 已修：`.15s` 不再截成 `15s`；屏蔽 SVG path 的 `d` 属性；标题从 manifest 动态读版本；
  每个信号按来源拆 `zcode` / `thirdParty` / `mixed`，每值记录完整命中来源分类，避免把 node_modules 或打包第三方库混进宿主规格。
- **活体证据更正**：`zcode-settings.json` 是命令面板，`[data-plugin-panel] found=0`；其中插件页旧结论已撤回。
  真正的插件页已补采为 `zcode-plugins-live.json` + `.png`：可见 H2「插件」30px/36px/600/-0.75px（y=53）、
  H3「已安装 4」（y=181）、开关 32×18；常规页与外观页补采也均为相同 class 与 30px/36px/600/-0.75px，
  三页支持 lg 视口下设置页标题全局一致（活体 + 静态双证；窄屏 24px 仍待活体）。ZCode 没有 `[data-plugin-panel]`，
  正确页面标记是可见标题文本 + class + 几何；页内搜索仍待补。详见 `docs/LIVE-COMPARE-2026-12-02.md`。
- 解析器最小测试：`node tests/zcode-design-mine.test.mjs`。阶段 1 不改 `src/`、`package.json`、`scripts/gate.mjs` 或 `tests/run-assertions.mjs`。

## 十、2026-12-02：阶段 0–6 全量执行结果

- **阶段 0**：现有 12-01/02 成果拆为两个提交；后续工作位于 `align/zcode-4.1.2`。
- **阶段 2**：修复 vitest TDZ、产物新鲜度 mtime 假红、写死路径与 SKIP 假绿；`test` 不再构建或写部署目录。
- **阶段 3**：设置标题 30/36/-0.75（窄屏 24/32/-0.6）、toast 前景、v4 气泡 5%/8%、icon-blue、轮次 fallback 8×2/24×10 已落地；base 字号消费 `--ui-font-size`。
- **阶段 4**：新增完整哈希前缀扫描与登记契约（73 个锚点）；夜审第 8 批改为 AST + 语义选择器；新增活宿主锚点检查。
- **阶段 5**：新增只读双端采集对比工具；ZCode 插件页/常规页/外观页已补采；DSH 0.2.1-rc.2 隔离宿主门禁通过，页面无未捕获异常。
- **阶段 6**：版本推进到 2.3.11，双 CHANGELOG、README、CONTRIBUTING、BASELINE、KNOWN-ISSUES 已同步；有意偏离集中登记在 `docs/DEVIATIONS.md`；版本账把 2.3.11 登记为“待发布”。

最终验证：

| 项 | 结果 |
|---|---|
| TypeScript | 通过 |
| vitest | 59 文件 / 438 通过 / 1 跳过 |
| 断言 | 66 PASS / 0 SKIP / 3 NOT_APPLICABLE / 0 FAIL |
| 非部署布局 | 21/21 通过 |
| 隔离真实宿主 | DSH 0.2.1-rc.2 通过；轮次预览因夹具无 turn 明确跳过 |
| 活动部署 | **未同步**；因此部署指纹/部署一致性两项不作为本轮通过项 |

发布前仍需人工确认：同步活动部署、重启应用、补 `v2.3.11` tag、删除版本账例外、推送与发布。

## 十一、2026-12-28：ZCode 4.2.1 基线重定

ZCode 本机已从 4.1.2 升到 **4.2.1**（asar `e2b3ef59…`，样式表 `styles-BkfqZoBi.css` 494,688 B / 哈希 `1bb0510d…`；主 JS `styles-7PG7NJkP.js`）。按 CHARTER §6.6 升级协议：

1. 采集新 asar 指纹：`design-language/harvest/4.2.1-e2b3ef59-full`（31,904 文件 / 362.2 MB，`zcode-design-harvest.mjs --full`）。
2. 角色级 diff：`node scripts/role-diff.mjs` → **90 个角色 0 变化**（46 个映射到 CSS 的角色逐项相等；441 个 CSS 变量亮/暗 0 变化；JS 字号 clamp 0 变化；主样式表 4,789 条规则 0 条改值，仅 18 新增 + 6 删除的 Tailwind 工具类）。
3. 人工裁决：接受新上游（用户 2026-12-28 会话授权）。
4. 重采受影响真值：4.2.1 的 5 份 `analysis/*-r2.md`（`design-language/harvest/4.2.1-e2b3ef59-full/analysis/`，已复制到 `docs/baselines/evidence/2026-12-28/`）+ 4 份 4.2.1 活体证据（`zcode-lab/live-2026-12-28/`：命令面板 items、常规/外观/插件三页 headings；1728×1026 / dpr2，已脱敏）。
5. 新批准基线 `docs/baselines/zcode-4.2.1.json`（90 角色 / 115 条引用 / 9 个证据文件）+ 批准记录 `docs/baselines/approvals/2026-12-28.json`（`owner-approved-2026-12-28-zcode-4.2.1-rebaseline`）。旧 `zcode-4.1.2.json` 与 `evidence/2026-12-03/` 保留（历史追溯）；`latestApproval` 按日期取到 2026-12-28。
6. 黄金样本：`settings-page-default-light-1280-dpr2-wide-r2`（4.2.1 活体捕获 `captures/4.2.1/settings-title-light-1280.json`），r1 转 superseded；新批准 `golden/approvals/2026-12-28.json`（旧 12-27 批准文件删除，历史在 git）。`verify-golden-samples` 现在只对 candidate/approved 强制 source 版本等于当前基线（历史状态保留原指纹）。
7. 代码/文档同步：`scripts/lib/approved-baseline.mjs`（APPROVED_BASELINE/EVIDENCE_MANIFEST 指向 4.2.1/2026-12-28）、`scripts/lib/zcode-baseline.mjs`（EVIDENCE_DIR=2026-12-28）、`build-baseline-evidence.mjs`（BASELINE_PATH 4.2.1 / LIVE_ROOT live-2026-12-28）、`generate-design-model.mjs` / `generate-zcode-design.mjs`（BASELINE_PATH 4.2.1，标题版本读批准记录）、`generate-deviations.mjs`（标题版本读批准记录）、`verify-zcode-baseline.mjs`（基线路径 + README 链接检查 + plugin-panel 缺省容忍）、`verify-golden-samples.mjs`（版本检查仅 candidate/approved）、deviation/model/classification/schema 引用改 4.2.1。生成物（`docs/baseline.json`、`docs/BASELINE.md`、`docs/ZCODE-DESIGN.md`、`docs/DEVIATIONS.md`、`docs/design-language/model.json`、`docs/design-language/generated/*`）已重生。

验证：`node scripts/gate.mjs` **608/608 PASS / 0 FAIL / 4 N/A**（含 sentinel PASS、role-diff 报告 same-as-approved、golden 3/3、live-rules 7/7、a11y-live、responsive-live 18/18）；`node scripts/build-baseline-evidence.mjs --check` → 9 文件 / 2026-12-28。
