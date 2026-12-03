# 阶段 3：令牌、组件与生命周期correctness

## 目标

在不改变已批准视觉的前提下，修正确性、可维护性和可卸载性。

## 前置条件

- 阶段 2 模型可用。
- 已有黄金样本或至少当前布局快照作为 characterization baseline。
- 用户已确认焦点环默认策略。

## 任务清单

### 3.1 令牌三层重构

- [ ] 原始层只存 ZCode 原始值。
- [ ] 语义层存 background/foreground/border/interactive/focus/state。
- [ ] 组件层存 settings/sidebar/composer/bubble/menu/turnNavigator。
- [ ] CSS 变量由模型生成。
- [ ] 组件样式不直接写原始色。
- [ ] iframe 样式从同一模型生成。

### 3.2 删除死令牌与字面量旁路

- [ ] 删除或接入 `--dcu-settings-nav-radius`。
- [ ] 删除或接入 `--dcu-header-border`。
- [ ] 权限 chip 改消费状态令牌。
- [ ] composer 边框改消费 border 令牌。
- [ ] turn summary 改消费组件令牌。
- [ ] `font` 简写裸字号改为独立 `font-size`。
- [ ] 静态扫描捕获令牌+字面量混写。

### 3.3 主题信号归一化

- [ ] 只保留一个规范化主题源。
- [ ] body-only、root-only、class fallback 结果一致。
- [ ] `--dcu-*` 与 `--dsw-*` 同步切换。
- [ ] 显式浅色覆盖系统深色时不误切。
- [ ] 卸载恢复原主题 class。

### 3.4 统一生命周期层

- [ ] style owner/refcount。
- [ ] listener/observer/timer/rAF 统一登记。
- [ ] class、属性、内联样式、SVG 快照恢复。
- [ ] 轮次导航 disposer 集合。
- [ ] 气泡 ResizeObserver 与 disposed guard。
- [ ] cost-meter chip observer/属性恢复。
- [ ] 设置导航图标 SVG/order/data 恢复。

### 3.5 焦点与状态修复

- [ ] 侧栏树补可见 focus-visible。
- [ ] rename input 补 focus-visible。
- [ ] composer menu item 补 focus/disabled/selected+disabled。
- [ ] bubble toggle 补 focus-visible。
- [ ] 设置页补 loading/empty/error 外壳与 ARIA。
- [ ] 轮次导航补 aria-busy/posinset/setsize 或明确 N/A。

### 3.6 行为测试

- [ ] install/dispose 10 次无残留。
- [ ] 多 owner 共享 style 按引用计数卸载。
- [ ] 根节点替换后 observer 重绑定。
- [ ] 侧栏拖拽改变气泡宽度后重算 overflow。
- [ ] 卸载后无迟到回调。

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

- [ ] 确认死令牌为 0。
- [ ] 组件层无原始颜色字面量。
- [ ] 三种主题信号结果一致。
- [ ] install/dispose 10 次无 listener/observer/timer/属性残留。
- [ ] 键盘遍历侧栏焦点始终可见。
- [ ] disabled 菜单项不呈现激活态。
- [ ] 设置页 loading/empty/error 均有外壳与 ARIA。
- [ ] 黄金样本除修复项外 diff 为零。

## 回滚

- 令牌生成、生命周期、焦点修复分开提交。
- 每批改动跑黄金样本；视觉异常立即回滚该批。

## 停止条件

- 重构会改变已批准视觉且用户未确认。
- 生命周期改造需要修改宿主私有 API。
- 焦点方案与用户既有偏好冲突。
