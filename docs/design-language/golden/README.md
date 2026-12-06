# 黄金样本（golden samples）

## 这是什么

一份黄金样本 = **经证据确认的 ZCode 目标快照**：它记录 ZCode 在某个组件 / 状态 / 主题 /
视口 / DPR / 字号下的计算样式与几何，并绑定 ZCode 版本、asar SHA、采集文件 SHA 与审批记录。
它描述**目标**，不是当前实现的快照。

## 不是什么

- 不是"测试快照生成器"：不从我们的实现里反推期望值；
- 不自动批准、不自动更新基线；
- 不是 `docs/baselines/zcode-4.1.2.json` 的替代品：baseline 是角色值的真源，golden 是
  组件×状态的证据快照，两者互相校验。

## 目录结构

```text
docs/design-language/golden/
  schema.json           # 单样本 JSON Schema（2020-12）
  README.md             # 本文件
  index.json            # 生成索引（禁止手改）
  samples/              # 样本 JSON；4.1 只有 .gitkeep
  approvals/            # 人工审批记录；4.1 只有 .gitkeep
```

## sampleId 生成规则

```text
<component>-<state>-<theme>-<viewportW>-dpr<d>-<变体值按 variant 键名字母序以 - 连接>-r<N>
```

示例：`user-bubble-collapsed-light-1280-dpr2-overflow-r1`

约束：

- 只允许小写字母、数字与连字符；
- 必须匹配 `^[a-z0-9-]+-r\d+$`；
- 校验器会**从字段重算**并与 `sampleId` 完全比对，不一致即红；
- 同一逻辑组合（component+state+variant+theme+viewport+dpr+rootFontSize）按 `r<N>` 递增。

## 状态机

```text
                 人工写审批记录 + 改 status
   candidate ─────────────────────────────▶ approved
       │                                       │  │
       │ 人工驳回                               │  │ 被新样本替代
       ▼                                       ▼  ▼
    rejected                              superseded  revoked
```

规则：

- 没有 CLI、没有 approve 子命令；`approved` 只能由人写 `approvals/<YYYY-MM-DD>.json`
  并手动把样本 `status` 改成 `approved`；
- `rejected` 必须带 `rejectedBy` / `rejectedAt` / `reason`；
- `superseded` 必须带 `approvalId` 与 `supersededBy`，后者指向一个存在且 `approved` 的样本；
- `revoked` 必须带 `approvalId` / `revokedBy` / `revokedAt` / `reason`；
- 任何状态都不允许删历史样本；替代只产生新样本 + 旧样本转 `superseded`。

## 各状态必填 / 禁止字段

| 状态 | 必填 | 禁止 |
|---|---|---|
| `candidate` | schema 基础字段 | `approvalId`、`supersededBy`、`rejectedBy`、`rejectedAt`、`revokedBy`、`revokedAt`、`reason` |
| `approved` | `approvalId` + 审批记录中 sampleId/sha256 匹配 | `supersededBy`、`rejectedBy`、`rejectedAt`、`revokedBy`、`revokedAt` |
| `rejected` | `rejectedBy`、`rejectedAt`、`reason` | `approvalId`、`supersededBy`、`revokedBy`、`revokedAt` |
| `superseded` | `approvalId`、`supersededBy` | `rejectedBy`、`rejectedAt`、`revokedBy`、`revokedAt` |
| `revoked` | `approvalId`、`revokedBy`、`revokedAt`、`reason` | `supersededBy`、`rejectedBy`、`rejectedAt` |

## 审批流程（无 CLI）

1. 采集并写入 `samples/<sampleId>.json`，`status: "candidate"`；
2. 人工核对证据：ZCode 版本、asar SHA、采集文件 SHA、角色 props 是否可信；
3. 人工写 `approvals/<YYYY-MM-DD>.json`，至少包含：

```json
{
  "schemaVersion": 1,
  "approvedBy": "<人工填写>",
  "approvedAt": "YYYY-MM-DD",
  "zcode": { "version": "<baseline approved.version>", "asarSha256": "<baseline approved.asarSha>" },
  "entries": [
    { "sampleId": "<id>", "sha256": "<该样本文件原文 SHA>", "approvalId": "<id>" }
  ],
  "indexSha256": "<当前 index.json 原文 SHA>"
}
```

4. 手动把样本 `status` 改成 `approved` 并填 `approvalId`；
5. 跑索引生成器与校验器：

```bash
node scripts/generate-golden-index.mjs
node scripts/generate-golden-index.mjs --check
node scripts/verify-golden-samples.mjs
```

要点：

- 校验器自己算样本 SHA，"改了样本但没改审批记录"必然 red；
- 同一 `sampleId` 在两份审批记录里 SHA 不同 → 歧义 → red；
- 审批记录的 `indexSha256` 必须等于当前 `index.json` 的 SHA，防止审批后偷改索引；
- 没有"自动 approve"路径，也不提供任何绕过参数。

## 截图策略

| policy | 含义 | 校验行为 |
|---|---|---|
| `local-only`（默认） | PNG 留在 gitignored 的 `zcode-lab/`，仓库只钉 SHA | 文件缺失只进 `stats.screenshots.unverified`，不 PASS 也不 FAIL |
| `committed` | PNG 提交入库 | 文件必须存在且 SHA 匹配，否则 red |
| `none` | 无截图 | 必须在 `notes` 说明原因 |

默认 `local-only` 的理由：PNG 体积大、二进制 diff 无意义，SHA 才是可校验的证据。

## 可提交采集目录约定

`docs/design-language/golden/captures/` 存放**可提交**的活体采集 JSON，
供黄金样本的 `source.capturePath` 引用。

### 位置

```text
docs/design-language/golden/captures/<zcode-version>/<capture-name>.json
例：captures/4.1.2/sidebar-default-light-1280.json
```

按 **ZCode 版本**分目录。ZCode 升级后旧采集仍然留着、可追溯，
不会被新一批采集覆盖掉。

### 为什么需要它

4.1 的校验器要求 `source.capturePath` 指向的文件**真实存在**，且
`captureSha256` 与 `itemSha256` 必须对上（`scripts/verify-golden-samples.mjs` 的 A–E 检查）。
也就是说，黄金样本引用的采集**必须进仓库**，否则校验器直接判红。
采集放在被 gitignore 的目录里，等于让黄金样本永远无法通过校验。

### 为什么不复用现有目录

| 目录 | 为什么不能放 |
|---|---|
| `zcode-lab/` | 已被 `.gitignore` 忽略（历史事故产物，含本机路径与账户信息） |
| `cdp-capture/` | 同样被 `.gitignore` 忽略 |
| `/design-language/` | 独立 git 仓库的知识库，不归本仓库版本控制 |

所以三者都不能放可提交采集。

### 内容红线

1. **只允许** `zcode-live-capture.mjs` 的原始输出结构（items 型或 headings 型）。
   不要手改字段、不要裁剪成自定义格式。
2. **不得含隐私内容**。采集本身带 `url` 字段；若其中含本机用户名或绝对路径，
   提交前替换为占位符，并在对应的 report / 提交说明里写清**替换了什么**。
3. **不得含截图 PNG**。截图仍走 `local-only` 策略，只在样本里钉 SHA。
4. **单文件 ≤ 512 KB**。超过就拆分（按状态或按页面）或裁剪无关条目，
   不要塞一个大文件进来。

### 与 .gitignore 的关系

本目录**不在** `.gitignore` 里，会被提交。
不要为了让某次提交通过而去修改 `.gitignore` 的现有条目——
那会把 `zcode-lab/` 这类含本机信息的历史产物一并放进来。

## 证据闭环（itemSha256.v1）

只填 SHA 不算证据：校验器必须能顺着指针读回原文并核对值。对**每个**样本，
不论 status，都执行下面五条。

- **A. 证据文件必须存在**：`source.capturePath` 指向的文件必须可读；缺失即红。
- **B. 文件 SHA 必须对上**：该文件内容的 SHA-256 必须等于 `source.captureSha256`。
- **C. 条目必须命中**：采集文件必须含 `items`；按 `source.itemName` 找到条目，
  找不到或 `found === 0` 都判红——`found=0` 的条目是"选择器没选中"，不能当规格。
- **D. itemSha256 必须对上**：`itemSha256 = sha256(JSON.stringify(item))`。
- **E. 值必须逐项相等**：`roles[].props` 每项必须严格等于该条目 `styles[key]`；
  `roles[].geometry` 的键只能是 `x` / `y` / `w` / `h`（**不接受 `width` / `height`**），
  值必须等于 `geom` 同名项。

### itemSha256.v1 口径

```text
itemSha256 = sha256(JSON.stringify(item))
```

- `item` 是 `JSON.parse(captureText).items[i]` 得到的那个对象，**原样序列化**；
- **不做 key 排序、不做数值重排、不重新格式化**；
- 换言之：谁重排了 key，谁的 SHA 就会变——这是刻意的，便于发现夹具被手改；
- 若 4.4 需要另一种规范化口径，**升 v2 并在 README 写清新口径**，
  不得就地修改 v1 的语义（历史样本必须仍可按 v1 复算）。

### props 必须照抄采集器的归一化值

采集器 `zcode-live-capture.mjs` 在写出前已把颜色归一化：

| 采集器输出 | 样本必须写 | 不能写 |
|---|---|---|
| 不透明色 | `#171717` | `rgb(23, 23, 23)` |
| 半透明色 | `rgba(13,13,13,0.05)` | `rgba(13, 13, 13, 0.05)`（带空格） |
| 长度 | `14px` | `14` |

长度一律带单位，颜色一律按上面的形式。样本里若写别的格式，E 会判红——
**不要**在样本里"美化"证据。

### tolerance 不参与 E

`roles[].tolerance` 是**对 DSH 实现比较时**允许的偏差，不是对 ZCode 证据的容差。
因此 E 不比对 tolerance；它的约束只有一条：非 0 值必须带引用 `D-xxx` 的
`toleranceReason`。

### evidenceUnavailableReason 不是逃生门

`source.evidenceUnavailableReason` 只在证据文件确实无法入库时使用，且必须：

1. 是非空字符串；
2. 匹配 `/D-\d{3}/`，指向 `deviations.json` 里**已登记**的条目；
3. 该条目的存在本身要被复核（reviewBy 到期即重新评估）。

它只豁免 A（文件缺失），**不豁免** B/C/D/E——也就是说，即便文件在，
SHA、条目、值仍要全部对上。没有"全跳过"的开关。

## 4.1 的交付范围

4.1 只交付**机器**：schema、README、索引生成器、校验器、夹具与测试。
`samples/` 与 `approvals/` 此刻为空（只有 `.gitkeep`），`index.json` 的 `total` 为 0。
真实样本由 4.4 的活体采集补齐；在补齐之前不得对外宣称"黄金样本已建立"。
