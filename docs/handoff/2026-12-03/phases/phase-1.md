# 阶段 1：发布与测量纠错

## 目标

让“门禁绿”重新代表：当前源码、当前证据、当前包。消除假绿、隐式部署和不可复现基线。

## 前置条件

- 已读 `01-CHARTER.md`、`02-AGENTS.md`、`03-AUDIT.md`。
- 用户已明确允许修改仓库文件。
- 理解：本阶段不发布、不部署活动 DSH、不打 tag。

## 任务清单

### 1.1 治理文档入库

- [ ] 审查当前 5 个修改文档与 2 个新增治理文件。
- [ ] 修正文档矛盾（发布渠道、peer 范围、脚本数、状态快照）。
- [ ] 提交 `AGENTS.md`、`docs/CHARTER.md` 与交接包。
- [ ] 确认工作树干净。

### 1.2 修 `gate:host` 旧包假绿

- [ ] 构建到临时 staging。
- [ ] 从 staging 同步仓库 `lib/` 或直接组装 tarball。
- [ ] 校验 tarball 内产物与当前 `dist/` 逐字节一致。
- [ ] 不写活动部署目录。
- [ ] 增加回归测试：改源码标记不同步 `lib/`，`gate:host` 仍测新代码。

### 1.3 拆开构建、同步、部署、发布

- [ ] `build`：只生成 `dist/`。
- [ ] `sync:repo`：只更新仓库 `lib/`。
- [ ] `deploy`：显式部署，要求目标 profile 与审批记录。
- [ ] `release:prepare`：构建、测试、打包，不部署、不推送、不打 tag。
- [ ] 更新 README/CONTRIBUTING/CHARTER 命令说明。

### 1.4 包级产物 manifest

- [ ] 为 `package.json.files` 中所有运行时文件生成 manifest。
- [ ] 校验 `dist/`、`lib/`、部署位、tarball。
- [ ] 发布集原子切换或至少完整 staging + manifest 原子发布。
- [ ] 删除 `verify-deploy-parity.mjs` 写死路径。
- [ ] 每个产物被单独篡改都必须使门禁失败。

### 1.5 修语义基线并纳入 gate

- [ ] 修 `iconBlue.computed.light` 为 `#0066dd`。
- [ ] 更新过期 `consumedBy`（标题、气泡、icon-blue）。
- [ ] 证据引用支持 `path:line`，不得静默跳过。
- [ ] 增加颜色/rem/alpha/duration 规范化校验。
- [ ] `verify-zcode-baseline.mjs` 纳入 `gate` 与 `test:tools`。
- [ ] 测试从角色模型读期望值，删除重复亮/暗断言。

### 1.6 分离批准基线与本机观测

- [ ] 批准基线只保存版本化静态事实。
- [ ] 本机 asar 哈希作为运行时观测，不写入提交基线。
- [ ] 哨兵变化只报告，不自动更新 approved 基线。
- [ ] 无 ZCode、相同 ZCode、不同 ZCode 三环境结果一致。

### 1.7 统一跳过语义

- [ ] 所有 lane 输出 PASS/FAIL/SKIP/NOT_APPLICABLE。
- [ ] 关键 SKIP 全部阻断。
- [ ] N/A 必须来自带到期日的允许清单。
- [ ] Vitest skipped、布局 N/A、host 条件跳过都纳入汇总。
- [ ] 汇总显示执行数、跳过数、N/A 数。

### 1.8 CI 与干净构建

- [ ] 将 `docs/ci/workflow-ci.yml` 启用为真实 workflow（需用户提供 scope）。
- [ ] CI 跑 `test:tools` + `gate`。
- [ ] CI 干净构建并比较提交的 `lib/`。
- [ ] PR required check 阻止未通过合并。

## 主要文件

- `scripts/gate-host.mjs`
- `scripts/sync-dist.mjs`
- `scripts/verify-bundle-freshness.mjs`
- `scripts/verify-bundle-integrity.mjs`
- `scripts/verify-deploy-parity.mjs`
- `scripts/verify-zcode-baseline.mjs`
- `scripts/baseline.mjs`
- `scripts/gate.mjs`
- `tests/run-assertions.mjs`
- `tests/design-system.assert.ts`
- `docs/baselines/zcode-4.1.2.json`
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

- [ ] 改源码不同步 `lib/`，gate 必红。
- [ ] `gate:host` 测当前源码，且不写活动 profile。
- [ ] `release:prepare` 不部署、不推送、不打 tag。
- [ ] 五个运行时产物单独篡改都能被发现。
- [ ] 无 ZCode 的干净环境可复现批准基线。
- [ ] 单边改基线或实现，gate 必红。
- [ ] 任一关键 lane 注入 SKIP，gate 必红。
- [ ] CI required check 实际运行。

## 回滚

- 每个任务单独提交。
- 保留旧脚本与旧 manifest 的 git 历史。
- 不触碰活动部署位；如误写，立即用上一 manifest 恢复并报告。

## 停止条件

- 需要 GitHub workflow scope。
- 需要修改宿主依赖或运行时。
- 发布渠道仍无法裁决。
- 原子发布集改造会影响活动部署且用户未批准。
