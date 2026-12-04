# 设计语言模型（阶段 2.1）

> 当前状态：schema 草案，仅定义模型结构；尚未生成 `model.json`，尚未迁移 90 角色。
> 证据锚仍是 `docs/baselines/zcode-4.1.2.json`，本目录不替代、不修改批准基线。

## 三层含义

| layer | 含义 | 当前基线的例子 |
|---|---|---|
| `primitive` | 原始色板、字号刻度、间距基数、圆角刻度、动效时长与曲线 | `spacing.base`、`radii.xs`、`motion.defaultTransition` |
| `semantic` | 背景、前景、边框、交互、焦点、状态、滚动条等用途化角色 | `colors.background`、`colors.border`、`colors.terminalBlue` |
| `component` | 设置标题、按钮、气泡、菜单、侧栏、输入区、轮次导航等具体用途 | `components.settingsTitle`、`components.switchDefault`、`components.userBubble` |

ID 与批准基线完全一致，**不重命名**。ID 前缀是基线分类，不强制等于 layer/type；例如 `radii.shadowMd` 保留前缀，但 `layer: semantic`、`type: shadow`。

## 基线是证据锚，model 是类型化视图

`model.json` 必须由生成器从 `zcode-4.1.2.json` 生成，不允许手写第二套角色数据：

- `id`：基线 key；
- `value`：基线 `computed` 对象，或 `{ "tokenRef": "<角色 ID>" }`；
- `description`：基线 `scope`；
- `evidence.refs`：基线证据引用数组；
- `consumption.consumedBy`：基线消费点；
- `layer` / `type` / `references` / `referenceOnly` 理由：模型结构元数据，由生成器的分类表与引用表提供。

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

`references` 记录角色之间的 layer 引用；primitive 根角色允许空数组。

> colors 的 primitive 色板不在当前 90 角色内，semantic 颜色暂时 references: []，这是已知的模型边界，不是漏填。

校验器必须检查：

- `references` 不允许自引用；
- `references` 中每个 ID 必须存在；
- `deprecated.replacement` 必须存在；
- `source.roleCount === roles.length`；
- `source.baselineSha256 === 基线文件真实 SHA`；
- model 角色集合与基线角色集合必须完全一致，无新增、无删除、无重命名。

## 已确认的分类修正

| 角色 | layer | type | consumption |
|---|---|---|---|
| `radii.shadowSm` | `semantic` | `shadow` | `referenceOnly: true`；理由：consumedBy 明确写着“对应 .shadow-md，不是本档” |
| `radii.shadowMd` / `radii.shadow2xl` | `semantic` | `shadow` | 正常 `consumedBy` |
| `radii.startupBadgeShadow` | `component` | `shadow` | 正常 `consumedBy` |
| `radii.full` | `primitive` | `composite` | 保留 `visualIntent` + `numericEquivalence` 对象 |
| `components.pluginPageMarker` | `component` | `composite` | `referenceOnly: true`；理由：活体识别标记，不是消费角色 |
| `typography.settingsTitle` / `typography.settingsTitleLg` | `semantic` | `composite` | 正常 `consumedBy` |
| `motion.reducedMotion` | `primitive` | `number` | `referenceOnly: true`；理由：命中次数元数据，不是消费角色 |
| `motion.workflowMotion` | `primitive` | `duration` | `referenceOnly: true`；理由：当前未复刻 |
| `components.composerThoughtSlider` | `component` | `dimension` | `referenceOnly: true`；理由：DSH 无对应渲染面 |

普通 `value` 对象至少有一个属性；空对象不合法。复合值统一用 `type: composite`，保留完整 `computed` 对象。

## 谁生成、谁校验、什么时候重跑

阶段 2.1 迁移时将新增：

```bash
node scripts/generate-design-model.mjs   # 从批准基线 + 分类/引用表生成 docs/design-language/model.json
node scripts/verify-design-model.mjs     # schema + 角色集合 + SHA + references + deprecated 校验
```

重跑时机：

1. `docs/baselines/zcode-4.1.2.json` 的值、证据或角色集合变化；
2. 分类表、引用表或 referenceOnly 理由变化；
3. schema 升级。

基线或生成配置变化后，必须重跑生成器并提交 `model.json`；只改基线不重生成，校验器必须失败。

## 当前交付范围

本提交只包含 `schema.json` 与本说明；不包含 `model.json`、生成器、校验器或角色迁移。
