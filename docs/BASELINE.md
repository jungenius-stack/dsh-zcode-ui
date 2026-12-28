# 基线（生成物，勿手改）

> 由 `node --import tsx scripts/baseline.mjs` 生成。
> 静态计数能被 `tests/docs-baseline.assert.ts` 从磁盘独立复算，因此它们是**被断言守护**的数字；
> 本文档里的实跑快照则会随工作树变化——它是观察值，不是契约。

## 静态计数

| 指标 | 值 | 口径 |
| --- | --- | --- |
| 断言脚本 | 72 | `tests/*.assert.{ts,mjs}` |
| ├ TypeScript | 44 | `tests/*.assert.ts` |
| └ ES Module | 28 | `tests/*.assert.mjs` |
| vitest 文件 | 60 | `tests/*.spec.ts` |
| 真机布局脚本 | 23 | `scripts/gate.mjs` 的 LAYOUT（与 package.json test:layout 交叉校验） |
| 令牌 · 明 | 179 | `ZCODE_LIGHT` 键数 |
| 令牌 · 暗 | 179 | `ZCODE_DARK` 键数 |
| 令牌 · 结构 | 28（其中 `--dsw-` 25） | `ZCODE_STRUCTURAL` 键数 |
| 令牌 · 并集 | 207 | 三份映射表的唯一令牌名 |
| 令牌 · `--dsw-` | 204 | 并集中 `--dsw-` 前缀的数量（README 的构词口径） |

## 结构债

| 指标 | 值 | 棘轮 |
| --- | --- | --- |
| `src/client/CodexWorkspaceBrowser.tsx` | 1150 行 | 只降不升（`tests/structure-budget.assert.mjs`） |
| `!important` 出现次数 | 64 | 只降不升 |
| `TODO/FIXME/HACK` 标记 | 0 | 保持为 0 |

## 批准基线（人工批准，非本机观测）

| 项 | 值 |
| --- | --- |
| 批准记录 | `docs/baselines/approvals/2026-12-28.json`（owner-approved-2026-12-28-zcode-4.2.1-rebaseline） |
| 上游版本 | 4.2.1（verifiedOn 2026-12-28） |
| asar SHA-256 | `e2b3ef59732d81ff0f2d0e232e8edf37ce21cdd55c0331499896ce184542fd34` |
| 证据清单 | `docs/baselines/evidence/2026-12-28/evidence-manifest.json`（9 文件 / 90 角色） |
| styles 指纹 | `styles-BkfqZoBi.css` 1bb0510d057bbd5d… |

> 本机 asar 的实时观测只写入 `docs/baselines/observations/`（gitignored），不参与本文件生成。

## 实跑快照

| 项 | 结果 | 退出码 |
| --- | --- | --- |
| 断言套件 | 66 PASS / 0 SKIP / 3 NOT_APPLICABLE / 0 FAIL（共 69 个脚本） | 0 |
| vitest | 426 passed \| 1 skipped (427) | 0 |

采集于 2026-12-02T11:01:15.271Z。
