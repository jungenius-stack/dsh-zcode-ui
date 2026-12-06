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

## 4.1 的交付范围

4.1 只交付**机器**：schema、README、索引生成器、校验器、夹具与测试。
`samples/` 与 `approvals/` 此刻为空（只有 `.gitkeep`），`index.json` 的 `total` 为 0。
真实样本由 4.4 的活体采集补齐；在补齐之前不得对外宣称"黄金样本已建立"。
