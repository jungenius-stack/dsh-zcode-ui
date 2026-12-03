# 阶段 4：批准黄金样本与活体 lane

## 目标

把“看起来一致”变成有来源、有批准、可复跑的证明。

## 前置条件

- 阶段 2 模型与阶段 3 correctness 已完成。
- 用户明确允许采集 ZCode 活体页面。
- 理解：未批准样本只能标 candidate，不能自动更新基线。

## 任务清单

### 4.1 黄金样本 schema

- [ ] 定义角色、组件、状态、主题、视口、DPR、字号。
- [ ] DOM 摘要、计算样式、截图。
- [ ] ZCode 版本、asar SHA、来源路径。
- [ ] 批准人、批准日期、批准版本。
- [ ] candidate / approved / rejected 状态机。

### 4.2 建 10 个 P0 黄金页面/状态

- [ ] 设置页标题与分区。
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

### 4.3 修采集与对比 schema

- [ ] 适配 `items` 与 `headings/switches/buttons`。
- [ ] 强制页面身份、可见元素、主题、视口、DPR、字号、状态一致。
- [ ] 不一致返回 `INVALID_ENVIRONMENT`，不得 PASS/DIFF 混用。
- [ ] 隐藏元素不得作为规格。
- [ ] 当前真实采集文件可直接比较。

### 4.4 接入 gate:host

- [ ] 活体锚点检查进入隔离宿主。
- [ ] 预置确定性会话：至少 3 轮、长消息、代码块、工具调用。
- [ ] 官方轮次导航 preview/hover/click/reduced-motion 真跑。
- [ ] 意外跳过使 lane 失败。
- [ ] 报告检查的作用域、锚点、跳过组及原因。

### 4.5 扩展活体规则

- [ ] 从 2 个角色扩展到 P0 角色。
- [ ] 规则使用规范角色 ID。
- [ ] 已登记活体偏离必须有规则或未覆盖原因。
- [ ] 活体覆盖率进入指标报告。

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

- [ ] 缺来源或批准记录的 baseline 不能 approved。
- [ ] 错页、隐藏元素、主题/视口/DPR/字号不一致必须失败。
- [ ] `gate:host` 关键 SKIP=0。
- [ ] 官方轮次导航 preview/hover/click/reduced-motion 真跑。
- [ ] 活体锚点检查覆盖所有预期作用域，或明确报告未覆盖。
- [ ] P0 角色活体覆盖率可自动计算。

## 回滚

- 黄金样本按批次批准，不一次覆盖全部。
- 保留 candidate 与 rejected 样本及原因。
- 活体 lane 失败不得自动重采后覆盖 approved。

## 停止条件

- ZCode 页面无法稳定复现。
- 需要用户人工批准基线。
- 活体环境与模型要求不一致且无法控制。
