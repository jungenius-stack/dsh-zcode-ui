# 2026-12-03 全量审计

> 范围：真值模型、代码与组件、验证与证据、运行与发布  
> 方式：四路只读审计 + 本地测试复跑 + 坑卡引擎 deep  
> 结论：当前回归网健康，但 CHARTER 要求的模型、批准基线、语义升级和适配器退役尚未建成。

## 1. 当前健康度

| 检查 | 结果 |
|---|---|
| TypeScript | 通过 |
| Vitest | 58 文件 / 426 通过 / 1 跳过 |
| 断言套件 | 66 PASS / 3 NOT_APPLICABLE / 0 FAIL |
| 浏览器布局 | 23/23 通过 |
| ZCode asar 哨兵 | 通过 |
| 语义基线校验 | 90 角色 / 6 类，通过 |
| 文档基线 | 通过 |

这些结果证明“现有回归网没有红”，不证明“已符合 CHARTER”。

## 2. 当前家底

| 项目 | 当前值 |
|---|---:|
| 语义角色 | 90 |
| 含任意活体证据角色 | 9/90 |
| 自动活体比较规则 | 2/90 |
| 覆盖率矩阵 | v2.2.0 / 69 格 |
| 宿主锚点 | 73 登记 / 9 运行时硬检查 |
| 客户端文件 | 100 |
| Host 侧文件 | 16 |
| 目标模型文件 | `model.json` / `components.json` 均不存在 |

## 3. P0：发布与测量假绿

### 3.1 `gate:host` 可能测旧包

- 证据：`scripts/gate-host.mjs:50-57` 先 `npm run build`，再 `npm pack`。
- `build` 输出 `dist/`；包入口和 `files` 指向 `lib/`。
- 风险：源码改了但忘同步 `lib/`，活宿主测的是旧 bundle。
- 验收：改源码标记不同步 `lib/`，`gate:host` 安装包必须包含新标记，且不得写活动 profile。

### 3.2 `build:sync` / `release` 隐式部署

- 证据：`package.json:105-106`；`scripts/sync-dist.mjs:28,46-56`。
- 风险：构建/测试命令可能修改活动 DSH profile。
- 验收：拆成 `build`、`sync:repo`、`deploy`、`release:prepare`；只有显式 `deploy` 写部署位。

### 3.3 语义基线有真实错误且未进门禁

- `iconBlue.raw.light = #06d`，正确为 `#0066dd`，`computed.light` 却写 `#0000dd`。
- `consumedBy` 仍写旧 18px 标题、旧气泡、旧 terminal-blue。
- `verify-zcode-baseline.mjs` 不在 `gate`、`test:tools`、`gate:host`。
- 测试仍硬编码视觉值，与基线形成双真源。
- `design-system.assert.ts:275-276` 两条焦点环断言正则完全相同。
- 验收：修数据、纳入 gate、测试消费模型；单边改基线或实现必须红。

### 3.4 批准基线与本机观测混用

- `baseline.mjs:167` 把本机 `collectZcodeAsarStyles()` 写进提交基线。
- 无 ZCode 的 CI 会与 `null` 不一致；不同装机版本会被迫重写基线。
- 哨兵失败提示重跑 `baseline.mjs`，存在自动洗绿通道。
- 验收：批准基线与本机观测分离；观测变化不得自动批准。

### 3.5 没有批准的黄金样本

- 90 角色无批准人、批准日期、批准版本、状态、DOM、截图、测试位置。
- 9/90 有活体证据，2/90 自动比较。
- 验收：缺来源或批准记录的 baseline 不得标记 approved。

## 4. P1：模型与代码正确性

### 4.1 90 角色不是三层令牌模型

- 全部缺 `$type/$value/$description/$deprecated`、组件 ID、状态 ID、测试位置。
- `zcode-tokens.ts` 扁平混合原始色、语义别名、组件补漏。
- `--dcu-*`、`--sp-*` 与 `--dsw-*` 形成并行命名空间。
- 验收：建立 primitive/semantic/component 模型，CSS 变量由模型生成。

### 4.2 覆盖率矩阵与角色脱节

- `docs/COVERAGE-MATRIX.md` 仍标 v2.2.0 / 69 格。
- 无 `roleId/componentId/stateId/anchorId/testId/deviationId`。
- 统计手写，B17 仍是旧 `36×10 / 12×2`。
- 验收：矩阵由模型生成，90 角色各有归属或 reference-only。

### 4.3 偏离登记混乱

- `docs/DEVIATIONS.md` 混入已对齐项、证据缺口、范围排除。
- 缺 D-ID、owner、影响、证据、批准、复核日期。
- `CONTRIBUTING.md` 仍指向 KNOWN-ISSUES 旧章节。
- 验收：偏离、范围排除、证据缺口、对齐参考分类登记。

### 4.4 主题信号半套切换

- `syncZCodeTheme()` 接受 root/body 暗色属性，皮肤只覆盖 body。
- root-only 时 `--dcu-*` 切暗，`--dsw-*` 仍亮。
- 验收：三种主题信号结果一致，卸载恢复原 class。

### 4.5 侧栏键盘焦点被清除

- `CodexWorkspaceBrowser.tsx:218` 设置 `outline:0`，无替代焦点环。
- 验收：键盘遍历焦点始终可见，非文本对比度 ≥3:1。

### 4.6 卸载与恢复不完整

- style 无 owner/refcount。
- 主题 class 卸载不恢复。
- 轮次导航 listener/timer/ARIA/内联变量可能残留。
- 气泡、cost-meter、设置图标有迟到回调或属性残留风险。
- 验收：install/dispose 10 次无残留。

### 4.7 选择器契约漏报

- 扫描器漏 `.-gRAhq_summary`。
- 64/73 锚点无 owner/fallback/退役条件。
- 锚点 observer 不观察 motion 属性，动画结束可能漏最终检查。
- 验收：AST/CSS parser + 生命周期字段 + 行为测试。

## 5. P1：证据与升级链

### 5.1 活体对比器与真实采集不兼容

- 对比器要求 `items`；`zcode-plugins-live.json` 使用 `headings/switches/buttons`。
- 只校验 DPR，不校验页面、主题、视口、字号、状态、版本。
- 验收：schema 适配器 + 环境强校验。

### 5.2 上游 diff 仍是原始变量集合

- 只比较 CSS 变量名 added/removed/changed。
- 不解析 alias、不过滤消费角色、不关联组件/状态/测试、不扫 JS 驱动变化。
- 哨兵只看 styles。
- 验收：角色级新增/变更/废弃/无法解析 + 噪声比。

## 6. P2：运行、性能与文档

- 长会话历史数据指向宿主消息虚拟化；`virtual-skip` 无效，不应优先启用。
- DPR、Windows/Linux、真实宿主可访问性覆盖不足。
- README 发布渠道、peer 范围、784px 规格过期。
- ZCODE-DESIGN 多值过期且声称代码是真源。
- `gate.mjs` 仍写三个活宿主脚本，实际四个。
- `tsdown.config.ts` 指向不存在的 `safe-sync.sh`。

## 7. 总结

当前最缺的不是更多断言，而是：

1. 修发布/测量假绿。
2. 建唯一模型。
3. 修主题、焦点、生命周期correctness。
4. 建批准黄金样本。
5. 建角色级升级 diff。
6. 给哈希适配器退役机制。
