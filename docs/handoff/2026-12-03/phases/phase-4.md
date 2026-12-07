# 阶段 4：批准黄金样本与活体 lane

## 目标

把“看起来一致”变成有来源、有批准、可复跑的证明。

## 前置条件

- 阶段 2 模型与阶段 3 correctness 已完成。
- 用户明确允许采集 ZCode 活体页面。
- 理解：未批准样本只能标 candidate，不能自动更新基线。

## 任务清单

### 4.1 黄金样本 schema

- [x] 定义角色、组件、状态、主题、视口、DPR、字号。
- [x] DOM 摘要、计算样式、截图。
- [x] ZCode 版本、asar SHA、来源路径。
- [x] 批准人、批准日期、批准版本。
- [x] candidate / approved / rejected 状态机。

### 4.2 建 10 个 P0 黄金页面/状态

- [x] 设置页标题与分区。
- [ ] 插件配置页。
- [ ] 侧栏默认态。
- [ ] 侧栏选中/焦点态。
- [ ] 输入区默认态。
- [ ] 输入区焦点/禁用态。
- [ ] 用户气泡默认/折叠/展开。
- [ ] 工具菜单 hover/focus/disabled。
- [ ] 明暗主题切换。
- [ ] 轮次导航默认/hover/current。

每页覆盖 390/900/1280、DPR 1/2、字号 12/14/20 的必要组合。

> **2026-12-07 用户裁决（用户明确同意「按你的建议来」）**：
> 阶段 4 的验收口径改为**「活体规则覆盖 P0 页面」**，不再补足 10 个黄金截图样本。
> 理由：侧栏已证明有些页面两侧结构不对等（ZCode 用 `[data-project-sidebar-panel]`、
> DSH 用 `role=treeitem`），硬凑样本只会产出一个假基线；而 `verify-live-rules.mjs`
> 对 6 个页面比较的是指定角色的指定属性，比截图更窄但更精确、可复跑。
> 因此本节的 10 页面清单里，除「设置页标题」保留为黄金样本外，其余 9 项改为由
> 活体规则覆盖，清单本身保持未勾选状态（作为原始计划的记录），实际覆盖情况见
> `scripts/verify-live-rules.mjs` 的 `LIVE_RULES`。

> **2026-12-07 口径校准**：本节的「10 个 P0 黄金页面」实际执行成了
> **1 个黄金样本 + 6 条活体规则**。已勾选的是真正落地的：设置页标题。
> 其余页面的证明方式是 `verify-live-rules.mjs` 的活体规则（比指定角色的指定属性），
> 与黄金样本（比截图 + 计算样式）不等价，所以这里保持未勾选，等用户裁决口径。
> 侧栏两项不是「没做完」，是**判定不可作为黄金样本**，理由见
> `docs/design-language/golden/sidebar-investigation-2026-12-07.json`（两侧树结构不对等、
> ZCode 标题有隐私风险、背景差异根因是第三方玻璃插件未启用）。

### 4.3 修采集与对比 schema

- [x] 适配 `items` 与 `headings/switches/buttons`。
- [x] 强制页面身份、可见元素、主题、视口、DPR、字号、状态一致。
- [x] 不一致返回 `INVALID_ENVIRONMENT`，不得 PASS/DIFF 混用。
- [x] 隐藏元素不得作为规格。
- [x] 当前真实采集文件可直接比较。

### 4.4 接入 gate:host

- [x] 活体锚点检查进入隔离宿主。
- [x] 预置确定性会话：至少 3 轮、长消息、代码块、工具调用。
- [x] 官方轮次导航 preview/hover/click/reduced-motion 真跑。
- [x] 意外跳过使 lane 失败。
- [x] 报告检查的作用域、锚点、跳过组及原因。

### 4.5 扩展活体规则

- [x] 从 2 个角色扩展到 P0 角色。
- [x] 规则使用规范角色 ID。
- [x] 已登记活体偏离必须有规则或未覆盖原因。（D-040/041/042 三条已在 `docs/DEVIATIONS.md` 登记；D-042 有规则覆盖，D-040/041 为 verification-gap，性质已在偏离表里写明）

> 2026-12-07 核对：D-040/041/042 三条已登记偏离里，D-042（无轮次时不渲染空提示）有规则覆盖；
> D-040（根替换未观测到）与 D-041（composer 无独立忙碌态）属 verification-gap，不是「未覆盖」，
> 但文档里没写清它们与活体规则的关系。此项保持未勾选，需补一句登记。
- [x] 活体覆盖率进入指标报告。

## 主要文件

- `scripts/zcode-live-capture.mjs`
- `scripts/compare-live-captures.mjs`
- `scripts/verify-host-anchor-contract.mjs`
- `scripts/verify-compat-host.mjs`
- `scripts/run-compat-host.mjs`
- `docs/design-language/golden/`
- `tests/compare-live-captures.test.mjs`
- `tests/host-selector-scan.test.mjs`

## 验证命令

```bash
npm run test:tools
npm run gate:host
node --import tsx scripts/verify-host-anchor-contract.mjs --port <isolated-port>
```

新增黄金样本校验命令纳入 `test:tools` 与发布门禁。

## 验收标准

- [x] 缺来源或批准记录的 baseline 不能 approved。
- [x] 错页、隐藏元素、主题/视口/DPR/字号不一致必须失败。
- [x] `gate:host` 关键 SKIP=0。
- [x] 官方轮次导航 preview/hover/click/reduced-motion 真跑。
- [x] 活体锚点检查覆盖所有预期作用域，或明确报告未覆盖。
- [x] P0 角色活体覆盖率可自动计算。

## 回滚

- 黄金样本按批次批准，不一次覆盖全部。
- 保留 candidate 与 rejected 样本及原因。
- 活体 lane 失败不得自动重采后覆盖 approved。

## 停止条件

- ZCode 页面无法稳定复现。
- 需要用户人工批准基线。
- 活体环境与模型要求不一致且无法控制。
