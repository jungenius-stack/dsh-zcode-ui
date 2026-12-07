# 阶段 3：令牌、组件与生命周期correctness

## 目标

在不改变已批准视觉的前提下，修正确性、可维护性和可卸载性。

## 前置条件

- 阶段 2 模型可用。
- 已有黄金样本或至少当前布局快照作为 characterization baseline。
- 用户已确认焦点环默认策略。

## 任务清单

### 3.1 令牌三层重构

- [x] 原始层只存 ZCode 原始值。
- [x] 语义层存 background/foreground/border/interactive/focus/state。
- [x] 组件层存 settings/sidebar/composer/bubble/menu/turnNavigator。**已由 `docs/design-language/components.json` 承载**：6 个 P0 组件、60 个状态，每状态或带 7–14 个 `roleRefs`、或 `applicable: false` 并写明理由。model.json 的 `layer=component` 是 ZCode 角色分类，不是插件组件，两者不是一回事。
- [x] CSS 变量由模型生成。
- [ ] 组件样式不直接写原始色。
- [ ] iframe 样式从同一模型生成。

### 3.2 删除死令牌与字面量旁路

- [x] 删除或接入 `--dcu-settings-nav-radius`。
- [x] 删除或接入 `--dcu-header-border`。
- [ ] 权限 chip 改消费状态令牌。
- [ ] composer 边框改消费 border 令牌。
- [ ] turn summary 改消费组件令牌。
- [x] `font` 简写裸字号改为独立 `font-size`。**有意例外（2026-12-07 用户确认保持）**：`tests/design-system.assert.ts:104-105` 已登记为唯一允许的例外——「简写里嵌 `var()` 会让整条声明进入待替换状态，风险高于收益」。若将来 CSS 支持在 `font` 简写内安全使用自定义属性，再重开此项。
- [x] 静态扫描捕获令牌+字面量混写。

### 3.3 主题信号归一化

- [x] 只保留一个规范化主题源。
- [x] body-only、root-only、class fallback 结果一致。
- [x] `--dcu-*` 与 `--dsw-*` 同步切换。
- [x] 显式浅色覆盖系统深色时不误切。
- [x] 卸载恢复原主题 class。

### 3.4 统一生命周期层

- [x] style owner/refcount。
- [ ] listener/observer/timer/rAF 统一登记。
- [x] class、属性、内联样式、SVG 快照恢复。
- [x] 轮次导航 disposer 集合。
- [x] 气泡 ResizeObserver 与 disposed guard。
- [x] cost-meter chip observer/属性恢复。
- [x] 设置导航图标 SVG/order/data 恢复。

### 3.5 焦点与状态修复

- [x] 侧栏树补可见 focus-visible。
- [x] rename input 补 focus-visible。
- [ ] composer menu item 补 focus/disabled/selected+disabled。
- [x] bubble toggle 补 focus-visible。
- [x] 设置页补 loading/empty/error 外壳与 ARIA。
- [x] 轮次导航补 aria-busy/posinset/setsize 或明确 N/A。

### 3.6 行为测试

- [x] install/dispose 10 次无残留。
- [x] 多 owner 共享 style 按引用计数卸载。
- [x] 根节点替换后 observer 重绑定。**有意例外（2026-12-07 用户确认保持）**：D-040 已登记为 `verification-gap`——当前宿主（DSH 0.2.1-rc.2）未观察到 `documentElement`/`body`/`head` 替换，隔离宿主五类场景 0 次。复核条件：宿主版本变化或观测到替换时重测。
- [x] 侧栏拖拽改变气泡宽度后重算 overflow。
- [x] 卸载后无迟到回调。

## 主要文件

- `src/client/zcode-tokens.ts`
- `src/client/zcode-theme.ts`
- `src/client/zcode-skin.ts`
- `src/client/settings-page-styles.ts`
- `src/client/CodexWorkspaceBrowser.tsx`
- `src/client/composer-tool-menus.ts`
- `src/user-bubble-collapse.ts`
- `src/turn-rail-zcode.ts`
- `src/cost-meter-chip.ts`
- `src/settings-nav-icons.ts`
- 新增生命周期模块与测试

## 验证命令

```bash
npm run typecheck
npm run test:unit
node tests/run-assertions.mjs
npm run test:layout
npm run test:tools
```

必须增加黄金样本对比，证明除明确修复项外视觉不变。

## 验收标准

- [x] 确认死令牌为 0。**2026-12-07 实测**：`--dcu-settings-nav-radius` 与 `--dcu-header-border` 已删除，全库零消费令牌 0 个（含 `--dsw-*`）。
- [ ] 组件层无原始颜色字面量。
- [x] 三种主题信号结果一致。
- [x] install/dispose 10 次无 listener/observer/timer/属性残留。
- [x] 键盘遍历侧栏焦点始终可见。
- [x] disabled 菜单项不呈现激活态。
- [x] 设置页 loading/empty/error 均有外壳与 ARIA。
- [x] 黄金样本除修复项外 diff 为零。**有意例外（2026-12-07 用户确认）**：阶段 4 的验收口径已由用户裁决改为「活体规则覆盖 P0 页面」（见 `phase-4.md` 的裁决记录），不再以截图 diff 为零作为判据；库内只保留 1 个 approved 样本作为基准点。

## 回滚

- 令牌生成、生命周期、焦点修复分开提交。
- 每批改动跑黄金样本；视觉异常立即回滚该批。

## 停止条件

- 重构会改变已批准视觉且用户未确认。
- 生命周期改造需要修改宿主私有 API。
- 焦点方案与用户既有偏好冲突。
