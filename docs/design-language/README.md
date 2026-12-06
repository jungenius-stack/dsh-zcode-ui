# 设计语言模型（阶段 2.1）

> 当前状态：90 个批准基线角色已迁移为类型化 `model.json`；模型由生成器产出，校验器与回归测试已接入 `test:tools`。
> 证据锚仍是 `docs/baselines/zcode-4.1.2.json`，本目录不替代、不修改批准基线，也不改任何视觉实现或令牌值。

## 模型统计

| 项 | 值 |
|---|---|
| 角色总数 | **90** |
| primitive | **47** |
| semantic | **28** |
| component | **15** |
| referenceOnly | **6** |
| references 非空 | **10** |
| references 为空 | **80** |

## 三层含义

| layer | 含义 | 当前模型的例子 |
|---|---|---|
| `primitive` | 原始色板、字号刻度、间距基数、圆角刻度、动效时长与曲线 | `spacing.base`、`radii.xs`、`motion.defaultTransition` |
| `semantic` | 背景、前景、边框、交互、焦点、状态、滚动条等用途化角色 | `colors.background`、`colors.border`、`colors.terminalBlue` |
| `component` | 设置标题、按钮、气泡、菜单、侧栏、输入区、轮次导航等具体用途 | `components.settingsTitle`、`components.switchDefault`、`components.userBubble` |

ID 与批准基线完全一致，**不重命名**。ID 前缀是基线分类，不强制等于 layer/type；例如 `radii.shadowMd` 保留前缀，但 `layer: semantic`、`type: shadow`。

## 基线是证据锚，model 是类型化视图

`model.json` 由 `scripts/generate-design-model.mjs` 从以下输入生成，不允许手写：

- `docs/baselines/zcode-4.1.2.json`：角色值、证据、消费点的唯一真源；
- `docs/design-language/classification.json`：每个角色的 `layer` / `type` / `referenceOnlyReason`，属于模型结构元数据，不是第二套角色值；
- `docs/design-language/references.json`：每个角色的显式 `references` 数组，不靠名字猜。

生成规则：

- `id`：基线 key；
- `value`：基线 `computed` 对象，或 `{ "tokenRef": "<角色 ID>" }`；
- `description`：基线 `scope`；
- `evidence.refs`：基线证据引用数组；
- `evidence.baselineStatus`：基线原始状态；
- `consumption.consumedBy`：基线消费点；标记 referenceOnly 的角色改存理由；
- `layer` / `type` / `references` / `referenceOnly` 理由：来自分类表与引用表。

批准基线的 SHA 写入 `source.baselineSha256`。基线变化而 model 未重生成，校验器必须报红。

## evidence 状态映射

`evidence.baselineStatus` 保留基线原始状态；`evidence.status` 只使用 `live` / `static` / `inferred`。

| baselineStatus | status |
|---|---|
| `live+static` | `live` |
| `static+live-light-only` | `static` |
| `static+live-at30` | `static` |
| `static-runtime-unverified` | `static` |
| `static` | `static` |
| `live` | `live` |
| `inferred` | `inferred` |

## 引用关系与已知边界

`references` 记录角色之间的显式派生/消费关系；允许同层 primitive 派生（例如字号档相对 `uiFontSizeBase`），但禁止自引用、缺失 ID、更高层反向引用与环。

当前 10 条非空引用全部有直接证据：

- 9 个 typography 角色（`fontSize2xs` … `fontSizeXl`、`settingsTitle`、`settingsTitleLg`）的 `raw` 明确包含 `var(--ui-font-size)`，因此引用 `typography.uiFontSizeBase`；
- `components.settingsTitle` 的 `raw` 明确包含 `text-ui-settings-title` 与 `lg:text-ui-settings-title-lg`，且 source/computed 与两个 typography 角色一致，因此引用 `typography.settingsTitle` 与 `typography.settingsTitleLg`。

其余 80 个角色写 `[]`：没有明确父角色，不做名字猜测。包括 primitive 根角色、字面量/复合组件值，以及下面的颜色边界。

> colors 的 primitive 色板不在当前 90 角色内，semantic 颜色暂时 references: []，这是已知的模型边界，不是漏填。

## 已确认的分类修正

| 角色 | layer | type | consumption |
|---|---|---|---|
| `radii.shadowSm` | `semantic` | `shadow` | `referenceOnly: true`；理由：consumedBy 明确写着“对应 .shadow-md，不是本档” |
| `radii.shadowMd` / `radii.shadow2xl` | `semantic` | `shadow` | 正常 `consumedBy` |
| `radii.startupBadgeShadow` | `component` | `shadow` | 正常 `consumedBy` |
| `radii.full` | `primitive` | `composite` | 保留 `visualIntent` + `numericEquivalence` 对象 |
| `components.pluginPageMarker` | `component` | `composite` | `referenceOnly: true`；理由：活体识别标记，不是消费角色 |
| `typography.settingsTitle` / `typography.settingsTitleLg` | `semantic` | `composite` | 正常 `consumedBy` |
| `motion.defaultTransition` | `primitive` | `composite` | 正常 `consumedBy` |
| `motion.collapse` | `primitive` | `composite` | 正常 `consumedBy` |
| `motion.reducedMotion` | `primitive` | `composite` | `referenceOnly: true`；理由：命中次数元数据，不是消费角色 |
| `motion.workflowMotion` | `primitive` | `composite` | `referenceOnly: true`；理由：当前未复刻 |
| `components.composerThoughtSlider` | `component` | `composite` | `referenceOnly: true`；理由：DSH 无对应渲染面 |

普通 `value` 对象至少有一个属性；空对象不合法。复合值统一用 `type: composite`，保留完整 `computed` 对象。

## referenceOnly 清单

当前共 6 个：

1. `radii.shadowSm`：对应 `.shadow-md`，不是本档；
2. `radii.workspacePanel`：DSH 无对应渲染面；
3. `motion.reducedMotion`：命中次数元数据，不是消费角色；
4. `motion.workflowMotion`：当前未复刻；
5. `components.pluginPageMarker`：活体识别标记，不是消费角色；
6. `components.composerThoughtSlider`：DSH 无对应渲染面。

## 组件状态矩阵（阶段 2.3）

`components.json` 是 `model.json` 之上的组件/状态视图，**只引用角色 ID，不复制角色值**。当前覆盖六个 P0 组件：

| 组件 | 状态数 | applicable | N/A |
|---|---:|---:|---:|
| `settings-page` | 10 | 8 | 2 |
| `sidebar` | 10 | 10 | 0 |
| `composer` | 10 | 7 | 3 |
| `user-bubble` | 10 | 5 | 5 |
| `tool-menu` | 10 | 6 | 4 |
| `turn-navigator` | 10 | 6 | 4 |
| **合计** | **60** | **42** | **18** |

规则：

- 每个 applicable 状态必须写 `target`（root 或具体子目标选择器）与至少一个 `roleRefs`；
- 复合组件的 hover/focus/disabled/selected 必须能指出具体子目标，指不出就 N/A；
- `hostAnchors` 只能使用 `src/client/host-anchor-contract.ts` 的真实锚点；
- N/A 只表示该状态在组件上不存在，不表示没测试或没证据；缺测试/缺证据写 `gaps`；
- `coverage=full` 表示 evidence 与 tests 都存在；`partial` 表示只有其一；`none` 表示两者都没有；
- 当前 33 个 full、9 个 partial、18 个 none（N/A），共 13 条 gap；
- `deviationIds` 目前全部为 `[]`：`docs/DEVIATIONS.md` 尚无机器可读偏离 ID，矩阵不发明编号。

校验命令：

```bash
node scripts/verify-components.mjs
```

校验器检查 AJV schema、六个 P0、每组件 10 状态、roleRef 存在且非 referenceOnly、hostAnchor 存在、coverage 与 evidence/tests 一致、partial/none 必须有 gap，以及引用文件存在。

## 正式偏离登记（阶段 2.5）

`docs/design-language/deviations.json` 是偏离登记的唯一真源，`docs/DEVIATIONS.md` 由它生成：

- `deviations.schema.json`：类别、角色/组件引用、审批、复核与解决/退役条件；
- `scripts/verify-deviations.mjs`：schema、ID、引用、evidence 与治理字段校验；
- `scripts/generate-deviations.mjs`：生成正式文档；`--check` 检测漂移；
- `deviations-draft.md`：保留 2.5 扫描、推理与六项最终裁决过程。

当前 42 条：deviation 13 / scope-exclusion 8 / verification-gap 10 / aligned-reference 11；状态 active 23 / monitoring 8 / resolved 11。

```bash
node scripts/verify-deviations.mjs
node scripts/generate-deviations.mjs
node scripts/generate-deviations.mjs --check
```

deviation 与 scope-exclusion 必须有 `approvedBy/approvedAt`；active 项必须有 `owner/reviewBy` 与 `resolutionCondition` 或 `retireWhen`；verification-gap 必须有 `resolutionCondition`。

## 生成覆盖率、缺口与令牌文档（阶段 2.4）

以下四个文件全部由 `scripts/generate-design-docs.mjs` 从 `model.json` + `components.json` 生成，禁止手改：

- `generated/coverage.md`：角色覆盖、组件覆盖、referenceOnly 与 N/A 清单；
- `generated/gaps.md`：partial/none、consumable 未引用角色、有实现无测试、有测试无证据；N/A 只在附录；
- `generated/tokens.md`：按 layer/type 展示角色值、证据、references、消费点与 deprecated；
- `generated/metrics.json`：机器可读指标。

当前口径：90 角色 / 6 referenceOnly / 84 consumable；29 个 consumable 角色被 applicable 状态引用，55 个未引用；60 状态 / 42 applicable / 18 N/A；33 full / 9 partial / 0 applicable none / 13 gaps。applicableCoverage=0.785714，evidenceCoverage=1，testCoverage=0.785714。

分母规则：

- N/A 不计入 applicable 覆盖率分母；
- referenceOnly 不计入 consumable 角色分母；
- 每组指标同时保存在 `metrics.json` 的 `states` 与 `components` 中。

```bash
node scripts/generate-design-docs.mjs   # 生成四个文件
node scripts/verify-design-docs.mjs     # 临时重生成并逐字节比较，漂移即红
```

`verify-design-docs` 已纳入 `test:tools` 与 `gate` 的 `design-docs` lane。旧 `docs/COVERAGE-MATRIX.md` 已退役为指路文件，历史版本归档在 `docs/history/COVERAGE-MATRIX-v2.2.0.md`。

## ZCODE-DESIGN 生成物（阶段 2.6b-1）

`docs/ZCODE-DESIGN.md` 由 `scripts/generate-zcode-design.mjs` 从 model、components、deviations、批准基线与 `docs/baseline.json` 生成：

```bash
node scripts/generate-zcode-design.mjs
node scripts/verify-zcode-design.mjs
```

文档包含输入 SHA、三层模型、颜色/排版/间距/圆角/阴影/动效角色、六 P0 状态覆盖、active deviation 摘要、证据与批准入口。旧 §9/§10/§12 的运行时引用保留兼容入口。

旧文档已归档：

- `docs/history/ZCODE-DESIGN-legacy.md`
- `docs/history/COVERAGE-MATRIX-v2.2.0.md`

`docs/COVERAGE-MATRIX.md` 仅作退役指路，不再维护评分。

## 文档治理校验（阶段 2.6b-2b）

`scripts/verify-doc-governance.mjs` 锁定当前文档治理规则：

- ZCODE-DESIGN 与生成结果逐字节一致；
- COVERAGE-MATRIX 已退役且指向 generated/history；
- README/HANDOFF 版本与 package.json 一致；
- README 双语 peer 范围与 package.json 一致；
- 过期规格与旧 peer 范围不得回流；
- README/HANDOFF/KNOWN-ISSUES 的 CI 状态一致且当前为 BLOCKED；
- 八份当前文档的本地 Markdown 链接完整；
- HANDOFF 必须标明“阶段 2 完成”并指向“阶段 3”。

```bash
node scripts/verify-doc-governance.mjs
```

该校验已纳入 `test:tools` 与 `gate` 的 `doc-governance` lane。**阶段 2 完成，进入阶段 3。**

## 令牌三层 inventory（阶段 3.1）

`token-layers.json` 只读清点 `ZCODE_LIGHT` / `ZCODE_DARK` / `ZCODE_STRUCTURAL`，记录每个 token 的主题、layer、type、modelRoleRefs、兼容理由与当前消费点。本阶段不切换运行时令牌。

- 总数 **207**：primitive **64** / semantic **64** / component **1** / compatibility **78**；
- modelRole 映射 **79** 个 token；未分类 **0**；
- `scripts/generate-token-maps.mjs` 从 inventory + model 生成临时映射；
- `node scripts/generate-token-maps.mjs --check` 与当前 `src/client/zcode-tokens.ts` 逐 token 比较：**0 diff**；
- `tests/token-layers.test.mjs` 锁定分层规则、引用完整性与 characterization。

compatibility 清单及逐项理由见 `token-layers.json`；`src/client/zcode-tokens.ts` 未修改。

## 运行时令牌切换到生成源（阶段 3.2）

- `src/client/zcode-tokens.ts` 现在是**兼容入口**：只保留 `TokenMap`、`renderTokenBlock` 与三个映射的 re-export；
- `src/client/zcode-tokens.generated.ts` 是**生成产物**，文件头标注勿手改；
- 真源仍是 `token-layers.json` + `model.json`；

```bash
node scripts/generate-token-maps.mjs --typescript
node scripts/generate-token-maps.mjs --check
```

`--check` 同时校验生成 TS 逐字节一致、入口未回退手写映射、token 集合/值 0 diff。3.1 snapshot 固定在 `tests/fixtures/zcode-token-maps-3.1.json`，防回退测试在 `tests/token-cutover.test.mjs`。

迁移前后 token 集合/值 SHA 均为 `995cd5ab32b2bced6a13d264518cecce2fe1cc6d3c4d333358696f1591604e85`；`renderTokenBlock` 输出 SHA 均为 `4bfca934e8fcda1c25296ef31b34cebfb891e74aa36edd2007e9c5ea859482a5`。

## 主题信号归一化（阶段 3.3a）

`src/client/theme-signal.ts` 提供纯函数 `resolveZCodeTheme(doc)`：

1. body 或 root 的 `data-ds-dark-theme` → dark；
2. root/body 的 `theme-zai-dark` class → dark；
3. `theme-zai-light` class → light；
4. 默认 light。

不读取 `prefers-color-scheme`，显式浅色不会被系统深色误切。`syncZCodeTheme` 复用该函数，但忽略自身镜像 class，避免移除宿主属性后被旧 class 锁死。皮肤 `DARK_SELECTOR` 覆盖四种信号，特异性均为 `(0,3,1)`，高于浅色 `(0,2,1)`；皮肤版本升至 `1.6.1`。本步未改 style owner/refcount 或 dispose 恢复。

## 样式、属性与主题 class 所有权（阶段 3.3b-1）

新增 `owned-style.ts` / `owned-attribute.ts` / `owned-classes.ts`：

- 每次安装生成唯一 owner，按 key/element/class 集合引用计数；
- 最后一个 owner dispose 才删除 style、恢复属性或恢复 class 原始状态；
- dispose 幂等；
- 同 key style 内容冲突时更新为新内容并 `console.warn`，不静默复用；
- `installSkin`、`installThemeStyle`、`installComposerVisuals`、`installConversationLayout`、`syncZCodeTheme` 已接入。

本步未改 CSS/令牌值、主题解析结果、皮肤版本或 listener/timer 清理。

## 轮次导航完整卸载（阶段 3.3b-2a）

`turn-rail-zcode.ts` 的 per-rail 状态新增 `disposers`、`originalDom`、scheduler 与动画 scroller 记录：

- scroll / pointer / focus / click 监听全部由 disposer 管理；
- flash timeout、preview 双 rAF + timeout、click rAF 统一调度并在 stop 时清理；
- `scroll-anim.ts` 新增幂等 `cancelScrollAnimation(scroller)`；
- stop 断开 observer、取消 timer/rAF/scroll animation、恢复按钮/rail/preview 样式与 ARIA、恢复标记并清空 rails；
- 重新 observe 不重复绑定。

本步未改轮次导航视觉、几何或动效参数。

## 用户气泡清理与宽度重算（阶段 3.3b-2b-1）

`user-bubble-collapse.ts` 新增 per-bubble 快照与生命周期守卫：

- 首次 sync 记录 max-height 值/priority、两个 data 属性与已有 toggle；
- 每个内容容器建立 ResizeObserver，宽度变化排队重算 overflow/collapsed；
- 400ms motion 兜底 timeout、rAF 与 pending 在 dispose 时统一清理；
- `disposed` 守卫阻止迟到 schedule/flush/queue；
- cleanup 恢复原始 max-height/ARIA/data/toggle 状态并删除 WeakMap 项；
- 重新安装不重复 observer。

本步未改 120px、mask、按钮或动效参数。

## cost-meter chip 生命周期（阶段 3.3b-2b-2）

`cost-meter-chip.ts` 改为多 owner 引用计数：

- 每次安装增加 owner，最后一个 dispose 才断开 root/chip observer；
- `BoundState` 记录 observer 与 `COMPACT_ATTR` 原值；
- `Set` 跟踪已绑定 chip，root scan 时清理已脱离 DOM 的 chip；
- 最终清理恢复属性、删除 Set/WeakMap 项并归零 owner；
- 重新安装不重复 observer。

本步未改溢出判定、补偿样式或阈值。

## 设置导航图标生命周期（阶段 3.3b-2b-3）

`settings-nav-icons.ts` 为每个被修改的按钮与 SVG 保存原始快照：

- 最后 dispose 恢复 SVG innerHTML、全部 attributes、about 标记与 order 值/优先级；
- 多 owner 引用计数，重复安装共享一个 root observer 与一条 rAF 调度；
- dispose 断开 observer、取消挂起帧，迟到回调不再修改 DOM；
- 运行中替换 SVG 时恢复旧节点并绑定新节点，新增导航按钮同样受管理；
- 按钮脱离 DOM 时恢复并释放追踪，避免反复打开设置累积强引用；
- 重新安装捕获新快照，dispose 幂等。

本步未改图标路径、viewBox/fill 目标值、置底 order、布局参数或宿主锚点。

## 生命周期测试夹具（阶段 3.4-0）

`tests/helpers/lifecycle-harness.mjs` 提供可复用的 JSDOM 生命周期夹具：

- 完整安装/恢复 DOM 全局（含 bare `AbortController` / `AbortSignal`），bare/window 的 timer/rAF/observer 共享同一实现；
- 只 patch JSDOM EventTarget，记录 capture 匹配、once 与 AbortSignal 失效；
- fake clock 统一控制 `Date.now`、timer 与 rAF timestamp；
- 记录显式 `queueMicrotask` 并提供 `flushMicrotasks`；**不拦截原生 Promise 的微任务调度**；
- 支持串行/重叠 install/dispose 10 次、迟到回调注入与 `assertNoLeaks`；
- 防污染自测覆盖 JSDOM 内部 listener、串行恢复、失败恢复与并发夹具禁用。

本步只新增测试基建，不改生产代码、视觉值或运行时行为。

## 谁生成、谁校验、什么时候重跑

```bash
node scripts/generate-design-model.mjs          # 生成 docs/design-language/model.json
node scripts/generate-design-model.mjs --check  # 只检查漂移，不写文件
node scripts/verify-design-model.mjs            # schema + 跨记录规则校验
```

校验器检查：

- AJV schema；
- 角色集合与基线完全一致，无新增、无删除、无重命名；
- `source.roleCount === roles.length`；
- `source.baselineSha256 === 基线文件真实 SHA`；
- `references` 无自引用、ID 全部存在、无环、无反向高层引用；
- `deprecated.replacement` 存在；
- `evidence.status` 映射符合上表；
- model 的 value/description/evidence/consumption/references 逐字段等于生成结果。

重跑时机：

1. `docs/baselines/zcode-4.1.2.json` 的值、证据或角色集合变化；
2. `classification.json`、`references.json` 或 referenceOnly 理由变化；
3. schema 升级。

基线或生成配置变化后，必须重跑生成器并提交 `model.json`；只改基线不重生成，校验器必须失败。

## 当前交付范围

本阶段包含 `schema.json`、`classification.json`、`references.json`、`model.json`、生成器、校验器、`tests/design-model.test.mjs`，阶段 2.3 的 `components.json`、`components.schema.json`、`scripts/verify-components.mjs`、`tests/components.test.mjs`，阶段 2.4 的 `generated/` 四个文件、`scripts/generate-design-docs.mjs`、`scripts/verify-design-docs.mjs`、`tests/design-docs.test.mjs`，阶段 2.5 的 `deviations-draft.md`、`deviations.json`、`deviations.schema.json`、`scripts/verify-deviations.mjs`、`scripts/generate-deviations.mjs`、`tests/deviations.test.mjs`，阶段 2.6b-1 的 `docs/ZCODE-DESIGN.md`、`scripts/generate-zcode-design.mjs`、`scripts/verify-zcode-design.mjs`、`tests/zcode-design-doc.test.mjs` 与 `docs/history/` 归档，以及阶段 3.1 的 `token-layers.json`、`scripts/generate-token-maps.mjs`、`scripts/lib/token-layers.mjs`、`tests/token-layers.test.mjs`，阶段 3.2 的 `src/client/zcode-tokens.generated.ts`、`tests/token-cutover.test.mjs`、`tests/fixtures/zcode-token-maps-3.1.json`；3.1 不修改 `src/`、样式、令牌值或批准基线，3.2 只切换令牌生成源并重建仓库 `lib/`，不部署。

## 黄金样本（阶段 4.1）

`docs/design-language/golden/` 是组件×状态的目标快照机器，不是当前实现的快照：

- `schema.json`：单样本 JSON Schema 2020-12；`README.md`：状态机、字段表、审批流程、截图策略；
- `samples/` 放样本、`approvals/` 放人工审批记录，`index.json` 是生成索引（禁止手改）；
- sampleId 规则 `<component>-<state>-<theme>-<viewportW>-dpr<d>-<变体值>-r<N>`，校验器会从字段重算比对；
- 状态机：`candidate → approved / rejected`，`approved → superseded / revoked`；
- **没有 approve CLI，也没有任何自动批准路径**：只能人工写 `approvals/<YYYY-MM-DD>.json` 再把样本改成 `approved`；
- 4.1 只交付机器，`samples/` 与 `approvals/` 为空（0 样本）；真实样本由 4.4 活体采集补齐。

```bash
node scripts/verify-golden-samples.mjs        # 校验 schema / SHA / 审批 / 基线一致性
node scripts/generate-golden-index.mjs        # 重算 index.json
node scripts/generate-golden-index.mjs --check
```
