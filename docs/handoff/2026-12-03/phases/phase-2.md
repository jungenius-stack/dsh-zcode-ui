# 阶段 2：统一设计语言模型

## 目标

建立唯一真值源，结束 90 角色、69 格矩阵、73 锚点、2 个活体规则各自为政。

## 前置条件

- 阶段 1 已完成，或至少语义基线错误已修且校验已进门禁。
- 用户已确认发布渠道与焦点环默认策略。
- 理解：本阶段只建模型与生成链，不大规模改视觉。

## 任务清单

### 2.1 定义模型 Schema

- [x] 新建 `docs/design-language/model.json`。
- [x] 新建 JSON Schema 校验器。
- [x] 支持 primitive / semantic / component 三层。
- [x] 支持 `$type/$value/$description/$deprecated`。
- [x] 支持主题变体、证据、消费组件、状态、测试位置。
- [x] 区分 `consumable` 与 `reference-only`。

### 2.2 迁移 90 角色

- [x] 90/90 角色迁入模型。
- [x] 修正 `iconBlue`、标题、气泡等过期元数据。
- [x] 阴影角色从 radii 拆到 shadow 类型。
- [x] `pluginPageMarker` 等标记角色标为 reference-only。
- [x] `workflowMotion`、`composerThoughtSlider` 等标为 scope/reference。
- [ ] 每个角色有证据日期与来源。

### 2.3 建组件状态矩阵

- [x] 新建 `docs/design-language/components.json`。
- [x] 先覆盖六个 P0 组件：设置页、侧栏、输入区、用户气泡、工具菜单、轮次导航。
- [x] 每组件明确 default/hover/focus/disabled/loading/empty/error/selected/展开。
- [x] 每状态连接令牌、DOM/ARIA、测试、证据、偏离。**2026-12-07 实测 60/60**：每状态都有 `roleRefs` 或 `applicable: false` + 理由；42 个适用状态已连 `deviationIds`（`scripts/link-deviations.mjs`）。
- [x] 不适用状态写 N/A 与理由。

### 2.4 生成覆盖率与缺口

- [x] 从模型生成 `coverage.md`。
- [x] 从模型生成 `gaps.md`。
- [x] 从模型生成 `tokens.md`。
- [ ] 90 角色各有消费格或 reference-only 标记。
- [x] 每格至少一个角色，无孤儿。
- [x] 停止手写覆盖率总数。

### 2.5 重建偏离登记

- [x] `docs/DEVIATIONS.md` 分为 deviation、scope-exclusion、verification-gap、aligned-reference。
- [ ] 每条偏离有 D-ID、owner、影响、证据、批准、复核日期、fallback、退役条件。
- [x] 矩阵与基线中的偏离结论解析到 D-ID。**2026-12-07**：`deviations.json` 42 条记录的 `componentRefs` 反向派生进 `components.json` 的 42 个适用状态，gate 有 `deviations/component-links` 防走散。
- [x] CONTRIBUTING 指向唯一登记表。

### 2.6 文档真值统一

- [x] ZCODE-DESIGN 改为模型生成视图。
- [x] 删除“代码是真源、先改代码再同步规范”表述。
- [ ] README/HANDOFF/KNOWN-ISSUES 当前值从模型或状态文件生成。
- [ ] 修正发布渠道、peer 范围、784px、脚本数、宿主版本等矛盾。

## 主要文件

- `docs/design-language/model.json`
- `docs/design-language/components.json`
- `docs/design-language/schema.json`
- `docs/baselines/zcode-4.1.2.json`
- `docs/COVERAGE-MATRIX.md`
- `docs/DEVIATIONS.md`
- `docs/ZCODE-DESIGN.md`
- `docs/HANDOFF.md`
- `README.md`
- `README.zh-CN.md`
- `CONTRIBUTING.md`
- `docs/KNOWN-ISSUES.md`

## 验证命令

```bash
node --import tsx scripts/verify-zcode-baseline.mjs
node --import tsx tests/docs-baseline.assert.ts
node tests/run-assertions.mjs
npm run typecheck
```

新增模型校验命令应纳入 `test:tools` 与 `gate`。

## 验收标准

- [x] 90/90 角色有类型、值、说明、证据、消费或参考标记。
- [x] 六个 P0 组件无未解释状态空格。
- [x] 覆盖率矩阵可由模型重新生成，禁止手写总数。
- [x] 所有偏离都有 D-ID 与可证伪复核条件。
- [x] ZCODE-DESIGN 当前值与模型 diff 为零。
- [x] 文档不再声称代码是规范真源。
- [ ] 发布渠道、peer 范围、当前版本、测试口径一致。

## 回滚

- 模型与生成脚本单独提交。
- 旧矩阵保留为历史视图，不删除证据。
- 若生成链不可用，回滚到上一提交，但不得手写新总数掩盖问题。

## 停止条件

- 角色分类需要产品裁决。
- 组件状态在 DSH 无对应面，无法判断 N/A 还是缺失。
- 用户要求改变既有偏离策略。
