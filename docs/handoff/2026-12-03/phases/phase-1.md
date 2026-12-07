# 阶段 1：发布与测量纠错

> 修订：2026-12-03（按用户裁决 A2 / B2 调整顺序、范围与验收）

## 目标

让“门禁绿”重新代表：当前源码、当前证据、当前包。消除假绿、隐式部署和不可复现基线。

## 已裁决前提

| 决策 | 内容 |
|---|---|
| **A2 部署位解耦** | 活动部署位从“指向仓库的软链”改为“实体副本”；仓库 `lib/` 与部署位彻底分离；只有显式 `deploy` 可以写部署位；`deploy` 先只做 dry-run，输出目标路径、旧指纹、新指纹、回滚方式，用户批准后才切换。 |
| **B2 证据引用** | 不把 `design-language/` 的原始采集提交进 git；新建 `docs/baselines/evidence/2026-12-03/`，含 `evidence-manifest.json`（角色 ID、证据文件、SHA-256、来源路径、采集日期）与必要摘录；`zcode-4.1.2.json` 的 `refs` 改为解析已提交证据；gate 只校验已提交证据，原始目录不存在时不得假红；不得用“跳过证据校验”解决问题。 |
| **D-01 发布渠道** | 采用推荐默认值：GitHub 直装。 |

## 前置条件

- 已读 `01-CHARTER.md`、`02-AGENTS.md`、`03-AUDIT.md`。
- 用户已明确允许修改仓库文件。
- 理解：本阶段不发布、不部署活动 DSH、不打 tag、不推送。
- 理解：1.2 结束时停在 dry-run 审批点，不切换活动 profile。

## 任务清单

### 1.1 文档矛盾修正（不重复提交治理文档）

- [x] 确认 `3efc303` 已入库 `AGENTS.md`、`docs/CHARTER.md` 与交接包，**不重复提交**。
- [x] 修 peer 范围：`>=0.1.6-alpha.2` → `>=0.2.0-rc.2 <0.3.0-0`（`README.md`、`README.zh-CN.md`）。
- [x] 修正文列宽：`784px` → 当前实测 848 / 1104 双档（改前先从 `conversation-layout.ts` 取证）。
- [x] 修命令口径：`pnpm gate:host` → `npm run gate:host`。
- [x] 统一发布渠道：GitHub 直装；移除 npm badge 与“按包名安装（推荐）”，说明 npm 历史版本不作为支持渠道。
- [x] 修 `tsdown.config.ts` 对不存在的 `design-language/automation/safe-sync.sh` 的引用。
- [x] 修 `gate.mjs` 注释“三个活宿主脚本” → 实际四个（含 `verify-workspace-shortcuts-host`）。
- [ ] 验证后单独提交；工作树干净。

### 1.2 部署位解耦与脚本拆分

- [x] `build`：只生成 `dist/`，不写 `lib/`、不写部署位。
- [x] `sync:repo`：只更新仓库 `lib/`。
- [x] `deploy`：默认 dry-run；输出目标路径、旧指纹、新指纹、回滚方式；真实写入必须显式参数 + 审批记录。
- [x] `release:prepare`：构建、测试、打包，不部署、不推送、不打 tag。
- [x] 文档化“软链 → 实体副本”迁移方案；**未获批准不得切换活动 profile**。
- [ ] 更新 README / CONTRIBUTING / CHARTER 的命令说明。
- [x] 验收：`build` 后 `lib/` 无变化；`sync:repo` 后仅 `lib/` 变；`release:prepare` 后无 tag、无 push、部署位指纹不变；`deploy --dry-run` 输出四项且不写盘。

### 1.3 修 `gate:host` 旧包假绿

- [x] 复用 1.2 的干净打包原语。
- [x] 构建到隔离 staging，在 staging 内组装 `lib/` 并 `npm pack`。
- [x] 校验 tarball 内运行时产物与当前 `dist/` 逐字节一致。
- [x] 不写仓库 `lib/`，不写活动部署位。
- [x] 增加回归测试：改源码标记、不同步 `lib/`，`gate:host` 仍测新代码。
- [x] 验收：tarball 含新标记；跑前跑后 `lib/` 与部署位 SHA 不变。

### 1.4 包级产物 manifest

- [x] 为 `package.json.files` 中**全部**运行时文件生成 manifest，不只 `client.js`。
- [x] 分别校验 `dist/`、`lib/`、tarball、部署位（软链需 `realpath` 后比内容）。
- [x] 删除 `verify-deploy-parity.mjs` 的写死路径。
- [x] 每个产物被单独篡改都必须使门禁失败（至少覆盖 `lib/client.js`、`lib/index.mjs`、`assets/*`、`locale/*.json`、`cordis.patch.yml`）。

### 1.5 语义基线修复并入 gate（B2）

- [x] 修 `iconBlue.computed.light` 为 `#0066dd`（附 asar 内 `#06d` 原文行）。
- [x] 更新过期 `consumedBy`（标题、气泡、icon-blue）。
- [x] 建 `docs/baselines/evidence/2026-12-03/evidence-manifest.json` 与必要摘录。
- [x] `refs` 改为解析已提交证据；引用支持 `path:line`，不得静默跳过。
- [x] 增加颜色/rem/alpha/duration 规范化校验。
- [x] `verify-zcode-baseline.mjs` 纳入 `gate` 与 `test:tools`。
- [x] 测试从角色模型读期望值，删除重复亮/暗断言。
- [x] 验收：缺 `design-language/` 不假红；删改证据或单边改基线/实现必红。

### 1.6 分离批准基线与本机观测

- [x] 批准基线只保存版本化静态事实。
- [x] 本机 asar 哈希只作为运行时观测，不写入提交基线。
- [x] 哨兵变化只报告，禁止自动重刷 approved 基线。
- [x] 验收：无 ZCode、相同 ZCode、不同 ZCode 三环境下提交基线 diff 为空。

### 1.7 统一跳过语义

- [x] 所有 lane 输出 PASS / FAIL / SKIP / NOT_APPLICABLE。
- [x] 关键 SKIP 全部阻断。
- [ ] N/A 必须来自带到期日与对象存在性守卫的允许清单。
- [x] Vitest skipped、布局 N/A、host 条件跳过纳入汇总。
- [x] 汇总显示执行数、跳过数、N/A 数。

### 1.8 CI 与干净构建

- [x] `test:tools` 纳入 `gate`。**2026-12-07 完成**：gate 新增 `test-tools` 关键 lane，46 文件 / 465 用例；含 tsx 加载器与夹具降级处理。。
- [x] 将 `docs/ci/workflow-ci.yml` 启用为真实 workflow；缺 workflow scope 时明确 `BLOCKED`，不得写成通过。
- [x] CI 跑 `test:tools` + `gate`。
- [x] CI 干净构建并比较提交的 `lib/`。
- [ ] PR required check 阻止未通过合并。

## 主要文件

- `scripts/gate-host.mjs`
- `scripts/sync-dist.mjs`
- `scripts/deploy.mjs`（新增）
- `scripts/artifact-manifest.mjs`（新增）
- `scripts/verify-bundle-freshness.mjs`
- `scripts/verify-bundle-integrity.mjs`
- `scripts/verify-deploy-parity.mjs`
- `scripts/verify-zcode-baseline.mjs`
- `scripts/baseline.mjs`
- `scripts/gate.mjs`
- `tests/run-assertions.mjs`
- `tests/design-system.assert.ts`
- `docs/baselines/zcode-4.1.2.json`
- `docs/baselines/evidence/2026-12-03/`（新增）
- `package.json`
- `.github/workflows/`（需授权）

## 验证命令

```bash
npm run typecheck
npm run test:tools
npm run test:unit
node tests/run-assertions.mjs
npm run test:layout
node --import tsx scripts/verify-zcode-baseline.mjs
node --import tsx tests/docs-baseline.assert.ts
npm run gate:host
```

## 验收标准

- [x] 改源码不同步 `lib/`，gate 必红。
- [x] `gate:host` 测当前源码，且不写仓库 `lib/`、不写活动 profile。
- [x] `deploy --dry-run` 输出目标路径、旧指纹、新指纹、回滚方式，且不写盘。
- [x] `release:prepare` 不部署、不推送、不打 tag。
- [x] 五类运行时产物单独篡改都能被发现。
- [x] 无 ZCode 的干净环境可复现批准基线。
- [x] 证据引用解析到已提交文件；缺原始采集目录不假红。
- [x] 单边改基线或实现，gate 必红。
- [x] 任一关键 lane 注入 SKIP，gate 必红。
- [x] CI required check 实际运行，或明确 `BLOCKED`。

## 回滚

- 每个任务单独提交。
- 保留旧脚本与旧 manifest 的 git 历史。
- 不触碰活动部署位；如误写，立即用上一 manifest 恢复并报告。
- 部署位切换前保留上一 tarball、manifest 与软链目标记录。

## 停止条件

- 需要 GitHub workflow scope。
- 需要修改宿主依赖或运行时。
- 发布渠道仍无法裁决。
- 部署位切换未获批准。
- 原子发布集改造会影响活动部署且用户未批准。
- 同一类修法连续失败两次。
