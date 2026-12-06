# 执行进度

> 执行者：WorkBuddy AI（小克）  
> 开始日期：2026-12-03  
> 当前阶段：阶段 1、2 完成；阶段 3 进行中（3.3 完成，3.4-0 / 3.4-1 / 3.4-2 / 3.4-3 / 3.4-4a-1 / 3.4-4a-2a / 3.4-4a-2b / 3.4-4b-1 / 3.4-4b-2 / 3.4-4c / 3.4-5 / 3.4-6 / 3.5 完成，下一步阶段 4）
> 当前分支：`align/zcode-4.1.2`

## 状态口径

- `TODO`：未开始
- `DOING`：进行中
- `BLOCKED`：阻塞，必须写原因
- `DONE`：完成且验收通过
- `N/A`：不适用，必须写理由与到期日

## 裁决记录（2026-12-03，用户批准）

| ID | 决策 | 影响 |
|---|---|---|
| A2 | 活动部署位由“指向仓库的软链”改为“实体副本”；`lib/` 与部署位分离；只有显式 `deploy` 可写；先 dry-run，批准后切换 | 1.2 只落地 dry-run，不切换 profile |
| B2 | 不提交 `design-language/` 原始采集；证据落 `docs/baselines/evidence/2026-12-03/`；refs 解析已提交证据；缺原始目录不得假红 | 1.5 证据改造 |
| D-01 | 发布渠道采用推荐默认值：GitHub 直装 | 1.1 统一 README/文档口径 |

## 阶段 1：发布与测量纠错

- [x] 1.1 文档矛盾修正（治理文档已在 `3efc303` 入库，不重复提交）— DONE
- [x] 1.2 部署位解耦与脚本拆分（dry-run 已出，活动 profile 未切换）— DONE
- [x] 1.3 修 `gate:host` 旧包假绿 — DONE
- [x] 1.4 包级产物 manifest — DONE
- [x] 1.5 语义基线修复并入 gate（B2 证据）— DONE
- [x] 1.6 分离批准基线与本机观测 — DONE
- [x] 1.7 统一跳过语义 — DONE
- [x] 1.8 CI 与干净构建 — DONE

**1.1 验收证据**：

```text
命令：npm run typecheck；npm run test:tools；node tests/run-assertions.mjs；
      node --import tsx tests/docs-baseline.assert.ts；grep 复查残留
输出：typecheck 通过；test:tools # fail 0；
      断言 66 PASS / 0 SKIP / 3 NOT_APPLICABLE / 0 FAIL（69 脚本）；
      docs-baseline 26 条规则 / 20 处数字一致；
      README 中 784 / 0.1.6-alpha.2 / pnpm gate / safe-sync 残留均为 0。
未执行项：npm run test:unit（本次仅文档与注释，无 src 逻辑变更）；layout；gate:host。
回滚点：本提交（1.1）。
```

**阶段 1 汇总证据（2026-12-03）**：

```text
1.1–1.8 全部 DONE；本地快速门禁与活宿主门禁均通过。
命令：npm run gate；npm run gate:host；npm run test:tools；npm run typecheck；
      node scripts/verify-clean-build.mjs；node --import tsx tests/docs-baseline.assert.ts
输出：gate：520 执行 / 520 PASS / 0 FAIL / 0 SKIP / 4 N/A / 0 BLOCKED，关键跳过 0；
      gate:host：13 PASS + 1 N/A，关键跳过 0；
      干净构建：5 个文件与提交的 lib/ 一致（仅 client.js.sha builtAt 等价）；
      test:tools 72 项 # fail 0；typecheck / docs-baseline 通过。
CI：仓库侧 workflow 已入库；远端实际运行 BLOCKED（未推送 + push 凭据缺 workflow scope）。
未执行：推送、CI 远端运行、部署、发布、打 tag。
阶段结论：本地测量链路已收口（构建/同步/部署/基线/证据/门禁/干净构建）；
          远端 CI 仍需一次带 workflow scope 的推送，才能从 BLOCKED 转为实际运行。
```

**1.2 验收证据**：

```text
命令：npm run typecheck；npm run test:tools；npm run build；npm run deploy（dry-run）；
      npm run release:prepare；node scripts/verify-bundle-{integrity,freshness}.mjs；
      node scripts/verify-deploy-parity.mjs
输出：typecheck 通过；test:tools # fail 0（deploy-split 7/7）；
      build 后 git status lib 为空，lib/client.js mtime/size 不变；
      deploy dry-run：目标为 symlink，旧 08c5f69a…（24 文件），新 a9f3bb3f…（24 文件），
      差异 +0 ~1 -0（仅 client.js.sha 的 builtAt），回滚=重建软链；dry-run 前后目标 lstat 一致；
      release:prepare：tarball 2,372,527 B / sha256 29b35f26…，git tag 数 44 不变，部署位不变；
      tarball 内 lib/client.js SHA = dist/client.js SHA = e87be9ee…；含 lib/client.js.sha；
      integrity / freshness / parity 均通过（parity：软链同源）。
未执行项：活动 profile 切换（A2 迁移，等待用户批准）；npm run gate 全量 layout；gate:host。
回滚点：本提交（1.2）；若已迁移，按 docs/DEPLOYMENT.md 第 6 节两步回滚。
```

**1.2 修订（2026-12-03，用户复核后）**：

```text
命令：node --test tests/deploy-split.test.mjs；npm run test:tools；npm run deploy -- --json
输出：deploy-split 9/9；test:tools # fail 0；
      dry-run changedFiles = ["lib/client.js.sha"]，addedFiles/removedFiles 均为空；
      rollback 文本为两步（先移走当前目标，再恢复备份）。
修复项：
- rollbackPlan 与 docs/DEPLOYMENT.md 改为两步回滚；新增临时目录测试，确认恢复后是
  软链/实体目录本身，目标内无嵌套备份。
- manifest 写入失败自动恢复 backup 并报告“已回滚切换”；新增故障注入测试（--manifest 指向目录）。
- dry-run 文本与 JSON 输出 addedFiles/changedFiles/removedFiles。
- pack-staging CLI guard 改用 pathToFileURL 比较；新增直跑测试。
未执行项：真实迁移（--apply）未执行。→ 已于 2026-12-03 16:23 执行，见下。
回滚点：本修订提交；不涉及部署位。
```

**1.2 迁移执行（2026-12-03，用户批准一次）**：

```text
命令：npm run deploy -- --apply --approval "user-approved-2026-12-03-A2-symlink-to-directory" --migrate-symlink
注意：首次按原文 `npm run deploy --apply ...` 执行时，npm 吞掉参数，仅跑 dry-run 且 exit 0；
      改用 `--` 分隔符后执行。后续应给 deploy 增加“未知位置参数即失败”守卫。
输出：目标由 symlink 变为实体目录；24 文件；部署指纹 d596f7f8…；
      client.js SHA e87be9ee… 与 dist 一致；
      manifest：~/.dsh/profiles/desktop/node_modules/dsh-zcode-ui.deploy-manifest-2026-12-03T08-23-05-675Z.json；
      备份：~/.dsh/profiles/desktop/node_modules/dsh-zcode-ui.symlink-2026-12-03T08-23-05-675Z；
      .txt 记录原指向 ../../../../WorkBuddy AI/2026-10-12-11-04-56/dsh-zcode-ui。
校验：lstat isDirectory=true / isSymbolicLink=false；files=24；version 2.3.11；无 tmp 残留；
      无 dsh web 进程；git clean；tags 44。
未执行：DSH 启动验证、发布、推送、打 tag。
回滚（两步）：
  mv <目标> <目标>.failed-2026-12-03T08-23-05-675Z
  mv <目标>.symlink-2026-12-03T08-23-05-675Z <目标>
```

**1.3 验收证据**：

```text
命令：node --test tests/gate-host-staging.test.mjs；npm run test:tools；
      DCU_EXPECT_MARKER=dcu-gate-marker-1.3-2026-12-03 npm run gate:host
输出：gate-host-staging 1/1（tarball 取 dist 标记，不取 lib 标记）；test:tools # fail 0；
      临时改源码标记、不运行 sync:repo：dist marker=1、lib marker=0；
      gate:host：tarball 容器 1b4ad501…；dist/client.js 与 tarball 内 client.js
      均为 ffab7aa9…（一致）；
      ✓ 安装包包含标记：dcu-gate-marker-1.3-2026-12-03；
      ✓ 活宿主 DOM 包含标记：dcu-gate-marker-1.3-2026-12-03；exit 0；
      隔离证据目录：/private/var/.../T/dcu-compat-host-mKb5EW；
      还原标记并重建后 dist/lib marker 均为 0。
附带修复：run-compat-host 的 `--version` 解析改为扫全部行（Electron 垫片会追加 ERROR 行，
          取最后一行会误判宿主版本）。
未执行：无（gate:host 已真实执行）。
回滚点：本提交。
```

**1.4 验收证据**：

```text
命令：node --test tests/artifact-manifest.test.mjs；npm run test:tools；
      node scripts/verify-artifact-manifest.mjs；
      node scripts/verify-deploy-parity.mjs；node scripts/verify-deploy-parity.mjs --require
输出：artifact-manifest 13/13；test:tools 37 项 # fail 0；
      manifest CLI exit 0：
        [dist] / [repo] / [deploy] / [tarball] 各 24 文件，均输出逐文件 SHA 与聚合 SHA；
        dist↔仓库：一致（1 个等价差异：lib/client.js.sha 的 builtAt）；
        tarball↔dist：一致；
        仓库↔部署：变更 1（package.json，部署位落后于 test:tools 变更），默认仅报告；
      parity 默认 exit 0 并报告同一漂移；--require exit 1。
覆盖：
- 清单复用 runtime-files.mjs（DEPLOY_ENTRIES / listRuntimeFiles / deploySet），无第二套列表；
- 四个位置：dist/、仓库根、部署实体目录、tarball 内 package/；
- 判定：dist↔仓库失败（提示 npm run sync:repo）；tarball↔dist 失败；
  仓库↔部署默认报告、--require 硬失败；
- 回归：逐个篡改 dist 产物、仓库 lib/、部署位、tarball 内文件，13 项全部被发现；
  client.js.sha 仅 builtAt 变化不判失败，sha256 变化判失败；
- verify-deploy-parity 改为复用 manifest（24 文件），仓库路径由脚本位置推导，
  支持 --repo / --deploy / --require。
未执行：部署、发布、推送、打 tag；manifest CLI 未接入 npm run gate
        （留待 1.8 / 发布 lane 决定是否启用 --require）。
回滚点：本提交（1.4）。
```

**1.5 验收证据**：

```text
命令：node scripts/verify-zcode-baseline.mjs；node scripts/build-baseline-evidence.mjs --check；
      node --test tests/zcode-baseline.test.mjs；npm run test:tools；
      node --import tsx tests/design-system.assert.ts；npm run typecheck
输出：zcode-baseline：90 个语义角色 / 6 类 / 115 条证据引用 / 9 个已提交证据 /
      13 项实现对照 / 文档计数一致；
      evidence --check：9 个文件与基线 refs 一致（2.29 MB）；
      zcode-baseline 回归 9/9；test:tools 47 项 # fail 0；设计系统断言全绿；typecheck 通过。
修复：
- iconBlue.computed.light #0000dd → #0066dd（raw #06d 规范化）；证据引用改为
  analysis/colors-r2.md:151 §2.1, D2（asar 内 #06d 原文行）。
- 清理过期 consumedBy：设置标题 18px（fontSizeXl / settingsTitle / settingsTitleLg /
  components.settingsTitle）、旧气泡 .IzP3Va_bubble、旧 icon-blue 误取 terminal-blue。
- 新建 docs/baselines/evidence/2026-12-03/：9 个被 refs 引用的证据文件 +
  evidence-manifest.json（SHA-256 / 来源 / 角色清单 / harvest 摘要）；
  不提交 design-language/ 全量采集。
- verify-zcode-baseline 纳入 test:tools 与 gate（独立项，不进 LAYOUT 计数）；
  版本 / manifest 计数 / 标题值从证据清单与角色模型读取，不写死。
- 规范化校验：颜色 #06d→#0066dd、rem→px、alpha、duration；实现消费点
  （icon-blue / terminal-blue / 焦点环 / 气泡 alpha / 设置标题令牌）单边改实现必红。
- design-system.assert.ts 焦点环亮/暗按 ZCODE_LIGHT/ZCODE_DARK 分别取；
  icon-blue / terminal-blue / toast / 开关几何 / 键帽高度从基线读。
未执行：部署、发布、推送、打 tag；未跑 npm run gate 全量（layout lane 未跑）。
回滚点：本提交（1.5）。
```

**1.6 验收证据**：

```text
命令：node --import tsx scripts/baseline.mjs；node --import tsx scripts/baseline.mjs --observe；
      node --import tsx tests/docs-baseline.assert.ts（DCU_ZCODE_ASAR=/nonexistent、/etc/hosts）；
      node scripts/verify-asar-freshness.mjs（含无 ZCode）；
      node --import tsx --test tests/approved-baseline.test.mjs；npm run test:tools；npm run typecheck
输出：docs/baseline.json 只含 counts / structure / approved（批准记录、4.1.2、asar SHA、
      9 文件 / 90 角色证据摘要、styles 指纹），无 structure.zcodeAsarStyles；
      生成幂等；--observe 写入 docs/baselines/observations/<日期>.json（gitignored），
      docs/baseline.json SHA 前后一致，观测与批准一致；
      docs-baseline 在相同 / 不同 / 无 ZCode 三种环境输出一致（exit 0）；
      verify-asar-freshness 相同 → PASS，无 ZCode → NOT_APPLICABLE；
      approved-baseline 回归 8/8（批准基线/证据被改无记录必红、观测不影响批准基线、
      比较变化标记需人工裁决）；test:tools 55 项 # fail 0；typecheck 通过。
新增：docs/baselines/approvals/2026-12-03.json（人工批准记录，钉住基线/证据 SHA 与
      asar SHA/styles 指纹）；scripts/lib/approved-baseline.mjs；
      tests/approved-baseline.test.mjs；.gitignore 增加 observations/。
未执行：部署、发布、推送、打 tag；未跑 npm run gate 全量（layout lane 未跑）。
回滚点：本提交（1.6）。
```

**1.7 验收证据**：

```text
命令：npm run gate；npm run gate:host；node --test tests/lane-result.test.mjs；
      npm run test:tools；npm run typecheck
输出：gate exit 0：
      typecheck 1/1；assertions 66 PASS + 3 N/A；vitest 426 PASS + 1 N/A（skipped 用例）；
      layout 23 PASS；semantic-baseline 1 PASS；artifact-manifest 1 PASS；sentinel 1 PASS；
      TOTAL 519 执行 / 519 PASS / 0 FAIL / 0 SKIP / 4 N/A / 0 BLOCKED；关键跳过 0；结论通过。
      gate:host exit 0：13 PASS + 1 N/A（「⚠ 跳过 官方轮次导航预览」命中允许清单）；
      关键跳过 0。
      lane-result 10/10（每 lane 注入 SKIP 均 exit 1；N/A 未登记/到期变红；普通 N/A 不阻断；
      SKIP 命中允许清单转 N/A；compat ⚠ 跳过；两条门禁用 summary.exitCode）；
      test:tools 66 项 # fail 0；typecheck 通过。
新增：scripts/lib/lane-result.mjs（PASS/FAIL/SKIP/NOT_APPLICABLE/BLOCKED + 允许清单汇总）；
      scripts/lane-allowlist.json（7 条，均带理由与 2027-03-31 到期日）；
      tests/lane-result.test.mjs。
改造：gate.mjs 七 lane 统一采集 + 每 lane 汇总；vitest 改 JSON reporter（含 skipped 用例）；
      assertions 增 --json；gate-host 解析 compat checks 的「⚠ 跳过」，未登记即阻断；
      run-compat-host 支持外部 DCU_E2E_REPORT。
未执行：部署、发布、推送、打 tag。
回滚点：本提交（1.7）。
```

**1.8 验收证据**：

```text
命令：node scripts/verify-clean-build.mjs；node scripts/verify-clean-build.mjs --dist dist；
      npm run gate；npm run gate -- --skip-clean-build；
      node --test tests/clean-build.test.mjs；npm run test:tools；npm run typecheck；
      node --import tsx tests/docs-baseline.assert.ts
输出：干净构建（隔离输出 + --dist）均 PASS：5 个文件与仓库 lib/ 一致；
      gate exit 0：clean-build lane 1 PASS；TOTAL 520 执行 / 520 PASS / 0 SKIP / 4 N/A；
      gate --skip-clean-build exit 0：clean-build lane 未执行，TOTAL 519；
      clean-build 回归 6/6（builtAt 等价、篡改 lib 必红、改源码不同步必红、workflow 断言）；
      test:tools 72 项 # fail 0；typecheck / docs-baseline 通过。
CI：
- .github/workflows/ci.yml 已创建，与 docs/ci/workflow-ci.yml 逐字节一致；
- 步骤：pnpm install --frozen-lockfile → Playwright → pnpm run build → node scripts/gate.mjs
  → pnpm run test:tools → node scripts/verify-clean-build.mjs --dist dist；
- 头注释不再写死布局脚本数。
- 远端实际运行：BLOCKED（本分支未推送；push 凭据缺 workflow scope；gh 未安装，无法验证）。
未执行：推送、CI 远端运行、部署、发布、打 tag。
回滚点：本提交（1.8）。
```

**1.2 补充：deploy 位置参数守卫（2026-12-03）**：

```text
命令：node --test tests/deploy-split.test.mjs
输出：10/10；位置参数 → exit 2，提示 `npm run deploy -- --apply ...`；
      未知开关（如 --applyy）→ exit 2。
动机：`npm run deploy --apply ...` 会被 npm 吞掉开关，曾静默跑成 dry-run 且 exit 0。
未执行：无。
回滚点：本提交。
```

## 阶段 2：统一设计语言模型（完成）

- [x] 2.1 模型 Schema — DONE
- [x] 2.2 迁移 90 角色 — DONE
- [x] 2.3 组件状态矩阵 — DONE
- [x] 2.4 生成覆盖率与缺口 — DONE
- [x] 2.5 重建偏离登记 — DONE
- [x] 2.6 文档真值统一 — DONE（含 2.6b-2b 文档治理）

**2.1/2.2 验收证据（2026-12-04）**：

```text
命令：node scripts/generate-design-model.mjs；node scripts/generate-design-model.mjs --check；
      node scripts/verify-design-model.mjs；node --test tests/design-model.test.mjs；
      npm run test:tools；npm run typecheck；npm run gate；
      node --import tsx tests/docs-baseline.assert.ts
输出：model 90 角色 / primitive 47 / semantic 28 / component 15 / referenceOnly 5 /
      references 非空 10 / 空 80；生成器 --check 幂等；校验器 exit 0；
      design-model 10/10（a–f + 自引用/缺失引用/deprecated/状态映射/roleCount/SHA/元数据漂移）；
      test:tools 82 项 # fail 0；typecheck / docs-baseline 通过；gate 520/520、关键跳过 0。
referenceOnly：radii.shadowSm、motion.reducedMotion、motion.workflowMotion、
               components.pluginPageMarker、components.composerThoughtSlider。
references 空 80：无明确父角色（含 colors primitive 色板不在 90 角色内的已知边界），不猜名字。
未执行：基线/src/视觉值修改；部署、发布、推送、打 tag。
回滚点：本提交（2.1/2.2）。
```

**2.3 验收证据（2026-12-04）**：

```text
命令：node scripts/verify-components.mjs；node --test tests/components.test.mjs；
      npm run test:tools；npm run typecheck；npm run gate；
      node --import tsx tests/docs-baseline.assert.ts
输出：components 6 个 P0 / 60 状态 / applicable 42 / N/A 18 /
      full 33 / partial 9 / none 18 / gaps 13；校验器 exit 0；
      components 回归 11/11（缺 P0、roleRef/hostAnchor 不存在、N/A 缺理由、
      applicable 无 roleRef、coverage 不一致、重复状态、partial 缺 gap、referenceOnly、缺引用文件）；
      test:tools 93 项 # fail 0；typecheck / docs-baseline 通过；gate 520/520、关键跳过 0。
边界：settings-page expanded/collapsed、composer selected/expanded/collapsed、
      tool-menu expanded/collapsed 均按裁决 N/A；user-bubble focus applicable，
      gap=“缺 focus-visible 样式；无焦点态测试”。
未执行：model/批准基线/src/样式/令牌值修改；部署、发布、推送、打 tag。
回滚点：本提交（2.3）。
```

**2.4 验收证据（2026-12-04）**：

```text
命令：node scripts/generate-design-docs.mjs；node scripts/verify-design-docs.mjs；
      node --test tests/design-docs.test.mjs；npm run test:tools；npm run typecheck；npm run gate
输出：generated/ 四文件由 model + components 生成，verify-design-docs 逐字节一致；
      90 角色 / 5 referenceOnly / 85 consumable / 29 被引用 / 56 未引用；
      evidence status live 6 / static 84 / inferred 0；
      60 状态 / 42 applicable / 18 N/A / 33 full / 9 partial / 0 applicable none / 13 gaps；
      applicableCoverage=0.785714；evidenceCoverage=1；testCoverage=0.785714；
      design-docs 9/9；test:tools 102 项 # fail 0；typecheck 通过；
      gate 最终 521/521、0 SKIP、4 N/A、关键跳过 0，design-docs lane PASS。
门禁波动：前两次 full gate 在高负载（load average 20+）下分别出现
          verify-running-indicator / verify-sidebar-transition 计时型布局失败；
          两脚本单独复跑均 PASS，第三次 full gate 521/521。未改布局脚本或放宽断言。
未执行：model/components/批准基线/src/样式/令牌值修改；旧 COVERAGE-MATRIX 替换；
          部署、发布、推送、打 tag。
回滚点：本提交（2.4）。
```

**2.5 正式化验收证据（2026-12-04）**：

```text
命令：node scripts/verify-deviations.mjs；node scripts/generate-deviations.mjs；
      node scripts/generate-deviations.mjs --check；node --test tests/deviations.test.mjs；
      npm run test:tools；npm run typecheck；npm run gate
输出：deviations.json 39 条：deviation 13 / scope-exclusion 7 / verification-gap 8 /
      aligned-reference 11；active 21 / monitoring 7 / resolved 11。
      六项裁决已写入：C11→aligned-reference（D-039）、F6→aligned-reference（并入 D-029）、
      fontWeightBold→verification-gap（D-028）、turnNavigatorEnter→verification-gap（并入 D-025）、
      workspacePanel→scope-exclusion（D-017）、工具卡背景→deviation（D-013，用户批准）。
      校验器 exit 0；docs/DEVIATIONS.md 由 39 条登记生成且 --check 逐字节一致；
      deviations 回归 9/9；test:tools 111 项 # fail 0；typecheck 通过；
      gate 523/523、0 SKIP、4 N/A、关键跳过 0，deviations lane 2/2 PASS。
未执行：model/components/批准基线/COVERAGE-MATRIX/ZCODE-DESIGN/src/样式/令牌修改；
        部署、发布、推送、打 tag。
回滚点：本提交（2.5）。
```

**2.6a 验收证据（2026-12-04）**：

```text
命令：node scripts/generate-design-model.mjs；node scripts/generate-design-model.mjs --check；
      node scripts/generate-design-docs.mjs；node scripts/verify-design-docs.mjs；
      node --import tsx scripts/baseline.mjs；node scripts/verify-zcode-baseline.mjs；
      node scripts/verify-design-model.mjs；node scripts/verify-components.mjs；
      node scripts/verify-design-docs.mjs；node scripts/verify-deviations.mjs；
      npm run test:tools；npm run typecheck；node --import tsx tests/docs-baseline.assert.ts；npm run gate
输出：baseline SHA f4c2dc412480a8b34f5c7f7f885511fbc35c1eb795323dea161d866c3ef9d4f8
      → 90d9bc003795b8abb7cb4c097d87765d22fd17838da666b05a0e35c184e2c0fe；
      evidence manifest SHA 7d3c1797… 不变；asar SHA/styles 指纹不变；
      新批准记录 docs/baselines/approvals/2026-12-04.json，approvedBy=jungenius-stack；
      model referenceOnly 5→6 / consumable 85→84 / 未引用 56→55；
      generate --check、verify-design-docs、docs-baseline 均通过；
      test:tools 111 项 # fail 0；typecheck 通过；gate 523/523、关键跳过 0。
未执行：COVERAGE-MATRIX/ZCODE-DESIGN/README/HANDOFF/KNOWN-ISSUES/src/样式/令牌修改；
        部署、发布、推送、打 tag。
回滚点：本提交（2.6a）。
```

**2.6b-1 验收证据（2026-12-04）**：

```text
命令：node scripts/generate-zcode-design.mjs；node scripts/verify-zcode-design.mjs；
      node --test tests/zcode-design-doc.test.mjs；npm run test:tools；npm run typecheck；
      node --import tsx tests/docs-baseline.assert.ts；npm run gate
输出：docs/ZCODE-DESIGN.md 14 章，由 model/components/deviations/baseline + baseline facts 生成；
      包含输入 SHA、三层模型、颜色/排版/间距/圆角/阴影/动效、六 P0 状态、
      active deviation 摘要、证据/批准入口；旧 §9/§9.3/§10/§12 保留兼容入口。
      旧文档归档：docs/history/COVERAGE-MATRIX-v2.2.0.md、docs/history/ZCODE-DESIGN-legacy.md；
      docs/COVERAGE-MATRIX.md 改为退役指路，指向 generated coverage/gaps/metrics 与历史归档。
      引用更新：docs/CHARTER.md、docs/SIDEBAR-STRUCTURE-DIFF.md、tests/hover-tip.assert.ts、
                docs/design-language/README.md；历史文件内容未改。
      zcode-design-doc 5/5；test:tools 116 项 # fail 0；typecheck / docs-baseline 通过；
      gate 523/523、0 SKIP、4 N/A、关键跳过 0。
未执行：README/README.zh-CN/HANDOFF/KNOWN-ISSUES/CONTRIBUTING/src/lib/model/components/
        deviations/批准基线/样式/令牌修改；部署、发布、推送、打 tag。
回滚点：本提交（2.6b-1）。
```

**2.6b-2a 验收证据（2026-12-04）**：

```text
命令：git diff --check；npm run typecheck；node --import tsx tests/docs-baseline.assert.ts；
      本地 Markdown 链接检查（README/README.zh-CN/HANDOFF/KNOWN-ISSUES/CONTRIBUTING/09-PROGRESS）
输出：README 双语修正过度宣称，确认 848/1104、peer >=0.2.0-rc.2、版本 2.3.11；
      CI 写明仓库 workflow 已创建、远端未推送/缺 workflow scope、BLOCKED；
      增加 coverage/gaps/ZCODE-DESIGN/DEVIATIONS 入口；命令统一 npm run/node，pnpm 仅安装。
      HANDOFF 顶部更新到 2.6b-2a，文件地图增加 model/components/deviations/generated/history；
      下一步改为阶段 3，删除旧 P0 七条目检，历史记录保留。
      KNOWN-ISSUES 增加当前摘要、四个活宿主脚本、CI BLOCKED、高负载计时布局偶发失败；
      旧 ZCODE-DESIGN 行号证据改指 docs/history/，当前入口指 generated/新规范。
      CONTRIBUTING 增加生成物禁止手改规则、真源入口与 test:tools 命令。
      typecheck / docs-baseline 通过；Markdown 链接 78 条，broken 0；git diff --check 通过。
未执行：CHANGELOG/模型/基线/生成物/src/样式/令牌修改；部署、发布、推送、打 tag。
回滚点：本提交（2.6b-2a）。
```

**2.6b-2b 验收证据（2026-12-04）**：

```text
命令：node scripts/verify-doc-governance.mjs；node --test tests/doc-governance.test.mjs；
      npm run test:tools；npm run typecheck；npm run gate
输出：doc-governance 8 文件 / 85 本地链接 / CI BLOCKED / 版本 2.3.11；
      校验器覆盖生成物新鲜、旧矩阵退役、版本/peer 一致、过期规格、CI 状态、
      本地链接与阶段状态；回归 10/10；test:tools 126 项 # fail 0；typecheck 通过；
      gate 524/524、0 SKIP、4 N/A、关键跳过 0，doc-governance lane PASS。
阶段状态：HANDOFF 顶部改为“阶段 2 完成，进入阶段 3”；09-PROGRESS 标记阶段 2 完成。
未执行：模型/基线/生成物/src/样式/令牌修改；部署、发布、推送、打 tag。
回滚点：本提交（2.6b-2b）。
```

**2.6b-2b 热修：gate 空输出兜底（2026-12-04）**：

```text
缺陷：布局脚本非零退出且 stdout/stderr 都为空时，lastLines('') 返回空串，
      lane-result 因“缺少原因”抛错，gate 自身崩溃。
修复：lastLines 空输出返回“进程非零退出且无输出”；
      firstLine 空输出返回“无输出”。
回归：gate-selftest 新增“布局脚本空输出失败”夹具，gate 正常汇总 FAIL，不抛 lane-result 异常。
验证：node --test tests/gate-selftest.test.mjs 8/8；
      npm run test:tools 127 项 # fail 0；npm run gate 524/524、关键跳过 0。
未执行：部署、发布、推送、打 tag。
回滚点：本提交（gate 空输出兜底）。
```

**Node 运行时预检（2026-12-04）**：

```text
环境偏差：默认 PATH 曾解析到 Node 22.12.0，低于项目要求的 ^22.19.0 || >=24.0.0；
          本机可用版本为 22.23.4。
修复：scripts/lib/node-version.mjs 提供 isSupportedNode 与错误格式化；
      scripts/gate.mjs 在运行任何 lane 前预检，不满足立即退出 2；
      错误信息包含当前版本、支持范围与建议版本。
回归：22.12.0→不支持；22.19.0/22.23.4/24.0.0→支持；23.x→不支持；
      集成测试确认 22.12.0 下退出 2 且不运行 lane。
验证：node --test tests/gate-selftest.test.mjs 10/10；
      真实 Node 22.12.0 二进制运行 gate：exit 2、stdout 0、错误含三要素；
      Node 22.23.4 下 npm run test:tools 129 项 # fail 0；
      Node 22.23.4 下 npm run gate 524/524、0 SKIP、4 N/A、关键跳过 0。
文档：CONTRIBUTING 移除写死 22.22.2 路径，改为 Node ^22.19.0 || >=24.0.0、本机 22.23.4；
      HANDOFF 记录环境偏差与预检修复。
未执行：部署、发布、推送、打 tag。
回滚点：本提交（Node 运行时预检）。
```

**2.6b 后续待处理（历史与禁改范围保留）**：

```text
1. CHANGELOG 与 handoff 历史记录中的旧路径（历史内容，不改写）；
2. deviations.json / deviations-draft / DEVIATIONS.md 中 COVERAGE-MATRIX 行号证据：
   当前由退役指路文件说明应对照 docs/history/COVERAGE-MATRIX-v2.2.0.md；
3. src/lib 中的旧 §9/§9.3/§10/§12 引用：新 ZCODE-DESIGN 已保留兼容章节，源码不改；
4. baseline/model 的 docs/ZCODE-DESIGN.md 消费引用：批准真源不改，路径仍有效。
```

**验收证据**：

```text
命令：
输出：
未执行项：
回滚点：
```

## 阶段 3：令牌、组件与生命周期correctness

- [x] 3.1 令牌三层重构 — 第一步 DONE（未切换运行时）
- [x] 3.2 死令牌与字面量清理 — 生成源切换 DONE（未删令牌/字面量）
- [x] 3.3 主题信号归一化 — 3.3a / 3.3b-1 / 3.3b-2a / 3.3b-2b-1 / 3.3b-2b-2 / 3.3b-2b-3 DONE
- [x] 3.4 生命周期层 — 3.4-0 / 3.4-1 / 3.4-2 / 3.4-3 / 3.4-4a-1 / 3.4-4a-2a / 3.4-4a-2b / 3.4-4b-1 / 3.4-4b-2 / 3.4-4c / 3.4-5 / 3.4-6 DONE
- [x] 3.5 焦点与状态修复 — 收窄范围完成：气泡 toggle focus-visible；composer loading 与轮次导航空态登记为 deviations。
- [x] 3.6 行为测试 — 由 3.4-6 覆盖完成。
  - 说明：install/dispose 10 次无残留 → conversation-header、tree-keyboard、virtual-skip、document-hidden、scrollbar-autohide、turn-rail-dedupe、classic-scrollbar、sidebar-width、composer-tool-menus、user-bubble、cost-meter、settings-nav、turn-rail-zcode、official-turn、host-anchor、foreign-surface、composer-width（对应 conversation-header-owners、tree-keyboard-snapshot、turn-rail-virtual-skip-owners、dynamic-resource-owners、scrollbar-autohide-owner、sidebar-snapshot、composer-menu-snapshot、user-bubble-cleanup、cost-meter-cleanup、settings-nav-icons-cleanup、turn-rail-cleanup、official-turn-navigator.spec、client-late-callbacks、foreign-surface-observer.spec、composer-width-cleanup）；多 owner 共享 style 按引用计数卸载 → tests/owned-resources.test.mjs；根节点替换后 observer 重绑定 → 按 D-040 登记为验证缺口，非 PASS；侧栏拖拽改变气泡宽度后重算 overflow → 容器 RO + window resize + motion 兜底三条路径（tests/user-bubble-cleanup.test.mjs）；卸载后无迟到回调 → tests/client-late-callbacks.test.mjs 七条路径。

**3.1 第一步验收证据（2026-12-04）**：

```text
命令：node scripts/generate-token-maps.mjs --check；node --test tests/token-layers.test.mjs
输出：token-layers.json 207 条：primitive 64 / semantic 64 / component 1 / compatibility 78；
      modelRole 映射 79；未分类 0；compatibility 每条均有理由；
      生成映射与当前 ZCODE_LIGHT/ZCODE_DARK/ZCODE_STRUCTURAL 逐 token 比较 0 diff；
      token-layers 回归 8/8；Node 22.23.4 下 test:tools 137 项 # fail 0；
      typecheck 通过；gate 524/524、0 SKIP、4 N/A、关键跳过 0。
边界：未修改 src/client/zcode-tokens.ts、zcode-theme.ts、settings-page-styles.ts 或任何样式/令牌值；
      零 diff 达成，下一步才进入 3.2 切换/清理。
未执行：部署、发布、推送、打 tag。
回滚点：本提交（3.1 第一步）。
```

**3.2 验收证据（2026-12-04）**：

```text
命令：node scripts/generate-token-maps.mjs --typescript；node scripts/generate-token-maps.mjs --check；
      npm run typecheck；npm run test:unit；node tests/run-assertions.mjs；npm run test:layout；
      npm run gate:host；npm run test:tools；npm run gate
输出：src/client/zcode-tokens.generated.ts SHA 714a6ba05faeaca19215ba0cbbbdf9cb41e4eddb253f3e2102d6d6a6b7932ad1；
      迁移前后 token 集合/值 SHA 均为 995cd5ab32b2bced6a13d264518cecce2fe1cc6d3c4d333358696f1591604e85；
      renderTokenBlock 输出 SHA 均为 4bfca934e8fcda1c25296ef31b34cebfb891e74aa36edd2007e9c5ea859482a5；
      zcode-tokens.ts 仅保留类型/renderTokenBlock/re-export；生成 TS --check 逐字节一致、0 diff；
      token-cutover 6/6；test:tools 143 项 # fail 0；typecheck 通过；
      test:unit 58 文件 / 426 通过 / 1 跳过；assertions 66 PASS / 3 N/A / 0 FAIL；
      test:layout 23 项通过；gate:host 14/14；docs-baseline 通过。
gate：524 项中 523 PASS，唯一 FAIL 为 verify-bundle-freshness：
      仓库 lib 已 build + sync:repo，但活动部署目录仍是旧产物；按“不部署”约束未更新部署位。
      其余 lane 全绿，关键跳过 0。
未执行：zcode-theme.ts/settings-page-styles.ts/其他 src/样式/令牌值修改；部署、发布、推送、打 tag。
回滚点：本提交（3.2）。
```

**产物新鲜度 A2 分离热修（2026-12-04）**：

```text
缺陷：仓库 lib 更新不等于部署位更新；旧校验把仓库↔部署差异当硬失败，导致不部署就无法过 gate。
修复：dist↔lib 仓库检查任何环境硬失败；部署目录不存在为 NOT_APPLICABLE；
      部署指纹不符/仓库↔部署不同默认只报告，--require 才硬失败；
      报告统一为“仓库产物已同步；部署位仍是旧版。需要显式 deploy 审批后同步。”；
      release-prepare 使用 --require，日常 gate 不使用。
验证：bundle-freshness 专项 8/8；gate-selftest 合计 18/18；
      真实脚本默认 exit 0 并报告，--require exit 1；
      Node 22.23.4 下 test:tools 151 项 # fail 0；gate 524/524、关键跳过 0。
未执行：部署、发布、推送、打 tag。
回滚点：本提交（产物新鲜度 A2 分离）。
```

**3.3a 验收证据（2026-12-04）**：

```text
命令：npm run typecheck；npm run test:unit；node tests/run-assertions.mjs；npm run test:layout；
      npm run gate:host；npm run test:tools；npm run gate
输出：theme-signal 纯函数覆盖 body-only / root-only / root class / body class / 显式浅色 / 无信号；
      jsdom 集成验证 root 属性→body 属性→移除时 class 正确切换；
      皮肤 CSS 含四种暗色选择器，特异性 (0,3,1) ≥ 浅色 (0,2,1)，暗色块在浅色块后；
      SKIN_VERSION 1.6.0→1.6.1；主题测试 9/9；test:tools 160 项 # fail 0；
      typecheck 通过；test:unit 426 通过/1 跳过；assertions 66 PASS/3 N/A/0 FAIL；
      test:layout 23 项通过；gate:host 13 PASS/1 N/A；gate 524/524、关键跳过 0。
边界：未改令牌值/颜色/字号/间距/圆角；未改 installThemeStyle/installSkin ownership/dispose；
      未改设置页/会话区/侧栏样式；未读取 prefers-color-scheme。
未执行：部署、发布、推送、打 tag。
回滚点：本提交（3.3a）。
```

**3.3b-1 验收证据（2026-12-04）**：

```text
命令：npm run typecheck；npm run test:unit；node tests/run-assertions.mjs；npm run test:layout；
      npm run gate:host；npm run test:tools；npm run gate
输出：新增 owned-style / owned-attribute / owned-classes；style 多 owner 复用、冲突更新并告警；
      属性与 theme class 最后 dispose 恢复原值；dispose 幂等；
      installSkin/installThemeStyle/installComposerVisuals/installConversationLayout/syncZCodeTheme 已接入；
      owned-resources 7/7（含重复注册 jsdom 集成）；test:tools 167 项 # fail 0；
      typecheck 通过；test:unit 426 通过/1 跳过；assertions 66 PASS/3 N/A/0 FAIL；
      test:layout 23 项通过；gate:host 13 PASS/1 N/A；gate 524/524、关键跳过 0。
边界：未改 CSS/令牌值、主题解析结果、皮肤版本；未改轮次导航/气泡/cost-meter/设置图标清理；
      未改设置页/会话区/侧栏视觉。
未执行：部署、发布、推送、打 tag。
回滚点：本提交（3.3b-1）。
```

**3.3b-2a 验收证据（2026-12-04）**：

```text
命令：npm run typecheck；npm run test:unit；node tests/run-assertions.mjs；npm run test:layout；
      npm run gate:host；npm run test:tools；npm run gate
输出：per-rail disposers/originalDom/scheduler/animatedScrollers 已建立；
      scroll/pointer/focus/click 监听、flash timeout、preview 双 rAF、click rAF 统一清理；
      cancelScrollAnimation 幂等；stop 恢复按钮/rail/preview 样式、ARIA 与标记，清空 rails；
      重新 observe 不重复绑定；turn-rail-cleanup 10/10；test:tools 177 项 # fail 0；
      typecheck 通过；test:unit 426 通过/1 跳过；assertions 66 PASS/3 N/A/0 FAIL；
      test:layout 23 项通过；gate:host 13 PASS/1 N/A；gate 524/524、关键跳过 0。
边界：未改轮次导航视觉/几何/动效参数；未改气泡/cost-meter/设置图标；
      未改令牌/模型/基线/deviations。
未执行：部署、发布、推送、打 tag。
回滚点：本提交（3.3b-2a）。
```

**3.3b-2b-1 验收证据（2026-12-04）**：

```text
命令：npm run typecheck；npm run test:unit；node tests/run-assertions.mjs；npm run test:layout；
      npm run gate:host；npm run test:tools；npm run gate
输出：per-bubble 快照 max-height 值/priority、OVERFLOW_ATTR/STATE_ATTR 与已有 toggle；
      每容器 ResizeObserver 宽度变化 queue 重算；motion timeout/rAF/pending dispose 统一清理；
      disposed 守卫阻断迟到任务；cleanup 恢复原始样式/属性/toggle 并删除 states 项；
      重新安装不重复 observer；user-bubble-cleanup 9/9；test:tools 186 项 # fail 0；
      typecheck 通过；test:unit 426 通过/1 跳过；assertions 66 PASS/3 N/A/0 FAIL；
      test:layout 23 项通过；gate:host 13 PASS/1 N/A；gate 524/524、关键跳过 0。
边界：未改 120px/mask/按钮/动效参数；未改 cost-meter/设置图标/轮次导航；
      未改令牌/模型/基线/deviations。
未执行：部署、发布、推送、打 tag。
回滚点：本提交（3.3b-2b-1）。
```

**3.3b-2b-2 验收证据（2026-12-04）**：

```text
命令：npm run typecheck；npm run test:unit；node tests/run-assertions.mjs；npm run test:layout；
      npm run gate:host；npm run test:tools；npm run gate
输出：observeCostMeterFooter 多 owner 引用计数；最后一个 dispose 才完整清理；
      BoundState 记录 observer 与 COMPACT_ATTR 原值；Set 跟踪绑定 chip；
      root scan 清理 disconnected chip 并恢复属性；最终清理删除 Set/WeakMap 项；
      重新安装不重复 observer；cost-meter-cleanup 7/7；test:tools 193 项 # fail 0；
      typecheck 通过；test:unit 426 通过/1 跳过；assertions 66 PASS/3 N/A/0 FAIL；
      test:layout 23 项通过；gate:host 13 PASS/1 N/A；gate 524/524、关键跳过 0。
边界：未改溢出判定/补偿样式/阈值；未改气泡/设置图标/轮次导航；
      未改令牌/模型/基线/deviations。
未执行：部署、发布、推送、打 tag。
回滚点：本提交（3.3b-2b-2）。
```

**3.3b-2b-3 验收证据（2026-12-04）**：

```text
命令：npm run build；npm run sync:repo；npm run test:tools；npm run gate:host；npm run gate
输出：settings-nav-icons-cleanup 13/13，连同既有 settings-nav-icons 断言 14/14；
      恢复 SVG innerHTML/全部 attributes、about 标记与 order 值/优先级；
      多 owner 共享 observer/rAF，dispose 幂等并取消挂起帧，迟到回调不再改 DOM；
      运行中新增/替换/移除节点均正确清理；未识别按钮不进入追踪集合；
      重新安装捕获新快照；build/sync:repo 通过，仓库 lib 指纹 aaec…→a3adc29b2c584cbc…；
      test:tools 206 项 # fail 0；typecheck 通过；
      gate:host 13 PASS/1 N/A、关键跳过 0；gate 524/524、0 FAIL、0 SKIP、4 N/A、关键跳过 0。
审查：只读复核先发现脱离 DOM 节点与未识别按钮的强引用残留，均已修复并复核闭环。
边界：未改图标路径/viewBox/fill 目标值、置底 order、布局参数或宿主锚点；
      未改令牌/模型/批准基线/deviations。
未执行：部署、发布、推送、打 tag；远端 CI、Windows/Linux 真机；活动 DSH 仍保持旧版。
回滚点：本提交（3.3b-2b-3）。
```

**3.4-0 验收证据（2026-12-04）**：

```text
命令：node --test tests/lifecycle-harness.test.mjs；npm run test:tools；npm run typecheck；npm run gate
输出：lifecycle-harness 18/18；test:tools 224 项 # fail 0；typecheck 通过；
      gate 524/524、0 FAIL、0 SKIP、4 N/A、关键跳过 0。
契约：完整安装/恢复 DOM 全局（含 bare AbortController/AbortSignal），bare/window timer/rAF/observer 共享实现；
      JSDOM 构造或 patch 失败时释放并发锁并恢复已安装全局；
      只 patch JSDOM EventTarget，listener 支持 capture/once/AbortSignal；
      fake clock 控制 Date.now/timer/rAF timestamp；记录 queueMicrotask 并提供 flush；
      显式声明不拦截原生 Promise 微任务；支持 install/dispose 10 次与迟到回调注入；
      防污染自测覆盖 JSDOM 内部 listener、串行恢复、失败恢复、禁止并发夹具。
边界：未改 src/、lib/、dist/、视觉值、令牌、模型、批准基线或 deviations。
未执行：build/sync:repo、gate:host、部署、发布、推送、打 tag；远端 CI、Windows/Linux 真机。
回滚点：本提交（3.4-0）。
```

**3.4-1 验收证据（2026-12-04）**：

```text
命令：node --import tsx --test tests/dependency-install-cancel.test.mjs tests/host-effect-transaction.test.mjs；
      npm run typecheck；npm run test:tools；npm run test:unit；node tests/run-assertions.mjs；
      npm run build；npm run sync:repo；npm run gate；npm run gate:host
输出：Host 生命周期专项 13/13；test:tools 237 项 # fail 0；typecheck 通过；
      test:unit 426 通过/1 跳过；assertions 66 PASS/3 N/A/0 FAIL；
      build/sync:repo 通过；gate 524/524、0 FAIL、0 SKIP、4 N/A、关键跳过 0；
      gate:host 13 PASS/1 N/A、关键跳过 0。
实现：依赖安装引入 generation + AbortSignal session，pre-spawn、Profile 写盘、关键 await、
      mount 等待、hot update 与 parent reload 均有取消守卫；
      runDshPlugin 保留第三参 timeout，signal 作为第四参；
      npmTaggedVersion 合并 install signal 与 5 秒 timeout，取消错误不吞成 undefined；
      monitor 在 finish 移除 abort listener，弱集合去重终止/cancel，active Set 由 finish 释放；
      catalogs effect 注册失败回滚已注册路由与 Explorer，dispose 逐步尝试并聚合错误。
事务边界：只保证 catalogs effect 拥有的 ForegroundExplorer 与五个业务路由；
          不宣称 registerOnboardingSettings 或整个 apply() 原子回滚。
测试隔离：临时 Profile、deferred fetch/beforeProfileWrite fs 注入、fake child/handle；
          测试等待 Promise 结算以释放 installing/session/active Set，Date.now 递增绕过 npm 缓存。
边界：未改 src/client/、session-migration.ts、视觉值、布局参数、宿主锚点、令牌、模型、批准基线或 deviations；
      lib/ 仅通过 build + sync:repo 生成，未手改。
未执行：部署、发布、推送、打 tag；远端 CI、Windows/Linux 真机；活动 DSH 保持旧版。
回滚点：本提交（3.4-1）。
```

**3.4-1 取消盲区修复验收证据（2026-12-05）**：

```text
命令：node --import tsx --test tests/npm-downloads-cancel.test.mjs tests/dependency-install-cancel.test.mjs tests/host-effect-transaction.test.mjs；
      npm run typecheck；npm run test:tools；npm run test:unit；node tests/run-assertions.mjs；
      npm run build；npm run sync:repo；npm run gate；npm run gate:host
输出：取消专项 17/17；test:tools 241 项 # fail 0；typecheck 通过；
      test:unit 426 通过/1 跳过；assertions 66 PASS/3 N/A/0 FAIL；
      build/sync:repo 通过；gate 524/524、0 FAIL、0 SKIP、4 N/A、关键跳过 0；
      gate:host 13 PASS/1 N/A、关键跳过 0；
      N/A 原因：隔离夹具会话无轮次节点，官方轮次导航预览无法渲染。
修复：npmTotalDownloads(packageName, signal?) 支持安装取消；acquireQuery 队列可取消；
      metadata/downloads fetch 均合并 install signal 与 5 秒 timeout；
      取消错误不被 catch 吞成 undefined；dependencyStatuses 将 signal 传入下载统计。
pending 语义：关于页先发起的共享请求不因安装取消而 abort，安装调用方立即拒绝并释放 installing；
            安装先发起的请求持有内部 controller，取消会 abort 底层 fetch。
回归：下载统计挂起时 dispose 不释放 fetch，安装 Promise 快速拒绝且新安装可开始；
      队列请求可取消；metadata 与 downloads fetch 均验证 signal 传播；
      关于页/安装两种 pending 归属分别验证。
边界：未改 src/client/、session-migration.ts、视觉值、布局参数、宿主锚点、令牌、模型、批准基线或 deviations；
      lib/ 仅通过 build + sync:repo 生成，未手改；catalogs effect 事务边界不变。
未执行：部署、发布、推送、打 tag；远端 CI、Windows/Linux 真机；活动 DSH 保持旧版。
回滚点：本提交（3.4-1 取消盲区修复）。
```

**3.4-2 验收证据（2026-12-05）**：

```text
命令：node node_modules/vitest/vitest.mjs run tests/session-migration.spec.ts tests/session-migration-lifecycle.spec.ts；
      node --import tsx --test tests/session-migration-host.test.mjs tests/host-effect-transaction.test.mjs；
      npm run typecheck；npm run test:tools；npm run test:unit；node tests/run-assertions.mjs；
      npm run build；npm run sync:repo；npm run gate；npm run gate:host
输出：会话迁移规格 29/29；Host 迁移/effect 专项 6/6；test:tools 243 项 # fail 0；typecheck 通过；
      test:unit 438 通过/1 跳过；assertions 66 PASS/3 N/A/0 FAIL；
      build/sync:repo 通过；gate 536/536、0 FAIL、0 SKIP、4 N/A、关键跳过 0；
      gate:host 13 PASS/1 N/A、关键跳过 0；
      N/A 原因：隔离夹具会话无轮次节点，官方轮次导航预览无法渲染。
实现：activate/dispose 支持同实例重新激活；dispose 停止新迁移并安全排空在途事务；
      drain 总超时 60 秒，超时抛 session-move/drain-timeout，不强杀文件事务；
      whenIdle 默认 30 秒有界等待；版本化 global symbol 锁跨模块实例共享且空闲删除；
      sessions.enter/detach 异常路径分别释放 preparation，回滚继续聚合错误；
      sessionMove 停用响应固定为 session-move/unavailable；catalogs effect 异步等待 drain。
测试隔离：vi.resetModules 验证跨实例锁；测试等待在途 Promise 结算并删除 global symbol；
            失败路径断言锁为空。
边界：未改 src/client/、视觉值、布局参数、宿主锚点、令牌、模型、批准基线或 deviations；
      未改迁移格式、工件发布、回滚或缓存刷新语义；lib/ 仅通过 build + sync:repo 生成。
未执行：部署、发布、推送、打 tag；远端 CI、Windows/Linux 真机；活动 DSH 保持旧版。
回滚点：本提交（3.4-2）。
```

**3.4-2 验收修复证据（2026-12-05）**：

```text
修复：placeholder detach 仅在成功后设置 detached；rollback 可重试并清除目标 cwd 占位项；
      新增“记账成功 + 首次 detach 失败 + rollback 重试成功 + SessionStore 无残留”回归。
      baseline.mjs 重算 specFiles 58→59，同步 docs/baseline.json、docs/BASELINE.md、
      README.md、README.zh-CN.md、CONTRIBUTING.md。
      稳定 verify-running-indicator 的旋转 SVG 几何采样：先记录动画契约，再冻结 transform 测静态尺寸；
      仅改测试脚本，不改生产样式或布局参数。
复跑：会话迁移规格 29/29；Host 专项 6/6；test:tools 243 项 # fail 0；typecheck 通过；
      test:unit 438 通过/1 跳过；assertions 66 PASS/3 N/A/0 FAIL；build/sync:repo 通过；
      gate 536/536、0 FAIL、0 SKIP、4 N/A、关键跳过 0；gate:host 13 PASS/1 N/A、关键跳过 0。
未执行：部署、发布、推送、打 tag；远端 CI、Windows/Linux 真机；活动 DSH 保持旧版。
回滚点：本提交（3.4-2 验收修复）。
```

**3.4-2 复验修复证据（2026-12-05）**：

```text
修复：verify-running-indicator 静态几何测量后清除 animation/transform 内联样式；
      清除后先断言计算样式 animationName 仍为 dcu-spin，再 emulateMedia reduce 验证 none。
      同步 AGENTS.md 与 docs/HANDOFF.md 当前入口计数：59 spec / 438 通过 / 1 跳过；
      未改写带日期的历史交接段。
复验：node scripts/verify-running-indicator.mjs 通过；test:tools 243 项 # fail 0；typecheck 通过；
      test:unit 438 通过/1 跳过；assertions 66 PASS/3 N/A/0 FAIL；
      gate 536/536、0 FAIL、0 SKIP、4 N/A、关键跳过 0；gate:host 13 PASS/1 N/A、关键跳过 0。
      gate:host N/A 原因：隔离夹具会话无轮次节点，官方轮次导航预览无法渲染。
边界：未改生产样式、布局参数、Host 源码或 lib/；本复验未重跑 build/sync:repo。
未执行：部署、发布、推送、打 tag；远端 CI、Windows/Linux 真机；活动 DSH 保持旧版。
回滚点：本提交（3.4-2 复验修复）。
```

**3.4-3 验收证据（2026-12-05）**：

```text
命令：node --import tsx --test tests/client-late-callbacks.test.mjs；
      npm run test:tools；npm run typecheck；npm run test:unit；node tests/run-assertions.mjs；
      npm run build；npm run sync:repo；npm run gate；npm run gate:host
输出：迟到回调专项 14/14；test:tools 257 项 # fail 0；typecheck 通过；
      test:unit 438 通过/1 跳过；assertions 66 PASS/3 N/A/0 FAIL；
      build/sync:repo 通过；gate 536/536、0 FAIL、0 SKIP、4 N/A、关键跳过 0；
      gate:host 13 PASS/1 N/A、关键跳过 0。
      gate:host N/A 原因：隔离夹具会话无轮次节点，官方轮次导航预览无法渲染。
实现：conversation-header tab click rAF、official-turn-navigator 400ms timeout、
      host-anchor-contract rAF/16ms timeout、sidebar-width 冷启动双 rAF、
      CodexSidebar 拖拽 collapse 双 rAF、archive-confirm 100ms timer、
      ChannelBrowser 8s timeout 均登记 id 并在 cleanup 取消；
      回调入队前与执行前检查 active，cleanup 幂等。
      archive-confirm 使用独立 mount effect 维护 mountedRef，pending 切换不重置挂载状态；
      React 测试记录 mount 后 baseline，只断言模块新增资源归零，并显式验证模块 baseline 资源释放。
回归：七条路径 dispose 后注入迟到回调 DOM/状态不变；conversation-header 10 次循环；
      archive-confirm pending 切换与 10 次 mount/unmount；ChannelBrowser 双实例互不取消。
边界：未改 src/、session-migration.ts、视觉值、布局参数、宿主锚点、令牌、模型、批准基线或 deviations；
      specFiles 仍为 59；lib/ 仅通过 build + sync:repo 生成，未手改。
未执行：部署、发布、推送、打 tag；远端 CI、Windows/Linux 真机；活动 DSH 保持旧版。
回滚点：本提交（3.4-3）。
```

**3.4-3 验收修复证据（2026-12-05）**：

```text
修复：ChannelBrowser finally 仅在 activeTimeout === timeout 时清除并置 undefined；
      新增旧 effect finally 迟到不清除新 effect timeout 回归。
      React activeSnapshot 覆盖 listener/observer/timer/rAF/microtask 七类；
      模块 baseline 资源逐项断言 inactive，archive keydown listener 显式登记；
      变异验证删除 archive keydown cleanup 后专项失败，随后恢复实现。
      sidebar-width 回归记录安装前 frame/handle 原始 transition，dispose 后断言恢复；
      hover-tip 静态正则检查 restoreInitialTransition = restoreTransition，
      以及 helper 调用并清空 closure。
复跑：迟到回调专项 13/13；test:tools 256 项 # fail 0；typecheck 通过；
      test:unit 438 通过/1 跳过；assertions 66 PASS/3 N/A/0 FAIL；build/sync:repo 通过；
      gate 536/536、0 FAIL、0 SKIP、4 N/A、关键跳过 0；
      gate:host 首次因建议菜单视口断言失败，复跑 13 PASS/1 N/A、关键跳过 0。
      gate:host N/A 原因：隔离夹具会话无轮次节点，官方轮次导航预览无法渲染。
边界：未改生产样式、布局参数、Host 源码、session-migration.ts、令牌、模型、基线或 deviations；
      specFiles 仍为 59；lib/ 仅通过 build + sync:repo 生成，未手改。
未执行：部署、发布、推送、打 tag；远端 CI、Windows/Linux 真机；活动 DSH 保持旧版。
回滚点：本提交（3.4-3 验收修复）。
```

**3.4-3 测试假绿修复证据（2026-12-05）**：

```text
修复：旧 effect finally 回归改为 spy/wrap window.clearTimeout，旧请求迟到结算时断言
      未以旧 timeout ID 调用 clearTimeout，并断言新 timeout 仍 active，不依赖 ID 复用。
      unmount 后先 resolve/reject 在途请求，等待完整 then/catch/finally 收尾后再断言 DOM；
      多实例用例同样逐个结算并等待，测试退出前无未收尾请求。
变异验证：恢复 ChannelBrowser 旧 finally 写法后，专项在 clearTimeout 断言处失败；
      移除 disposed guard 后，专项在旧 effect 迟到响应 DOM 断言处失败；生产实现均已恢复。
复跑：迟到回调专项 14/14；test:tools 257 项 # fail 0；typecheck 通过；
      test:unit 438 通过/1 跳过；assertions 66 PASS/3 N/A/0 FAIL；
      gate 首次仅 verify-sidebar-transition 采样失败，复跑 536/536、关键跳过 0；
      gate:host 13 PASS/1 N/A、关键跳过 0。
      gate:host N/A 原因：隔离夹具会话无轮次节点，官方轮次导航预览无法渲染。
边界：仅改 tests/client-late-callbacks.test.mjs 与本进度文档；ChannelBrowser 生产实现无 diff；
      未重跑 build/sync:repo（无生产源码或 lib 变更），gate 的 clean-build 仍通过。
未执行：部署、发布、推送、打 tag；远端 CI、Windows/Linux 真机；活动 DSH 保持旧版。
回滚点：本提交（3.4-3 测试假绿修复）。
```

**3.4-4a-1 验收证据（2026-12-05）**：

```text
命令：node --import tsx --test tests/scrollbar-autohide-owner.test.mjs；
      node --expose-gc --import tsx scripts/verify-scrollbar-autohide-gc.mjs（手动，不接入 test:tools）；
      npm run test:tools；npm run typecheck；npm run test:unit；node tests/run-assertions.mjs；
      npm run build；npm run sync:repo；npm run gate；npm run gate:host
输出：scrollbar owner 行为测试 10/10；GC 专项 PASS；test:tools 267 项 # fail 0；
      typecheck 通过；test:unit 438 通过/1 跳过；assertions 66 PASS/3 N/A/0 FAIL；
      build/sync:repo 通过；gate 536/536、0 FAIL、0 SKIP、4 N/A、关键跳过 0；
      gate:host 13 PASS/1 N/A、关键跳过 0。
      gate:host N/A 原因：隔离夹具会话无轮次节点，官方轮次导航预览无法渲染。
实现：新增 WeakMap<object, Map<ResourceKey, ControllerEntry>> owned-controller；
      create 失败不注册半初始化 entry，最后 owner 先摘 registry 再 teardown。
      scrollbar-autohide 移除根属性 noop 守卫，10 owner 共享一套 listener/observer/state；
      静态根属性由 installOwnedAttribute 恢复；detached 容器清 timer/animation/属性/Map；
      create 中途失败回滚 listener/observer/根属性；teardown 异常聚合后仍执行根属性恢复。
回归：ResourceKey 隔离、同 key 多 owner、create 失败重装、10 owner 中间态、
      静态根属性原值恢复、active 时新增 owner、detached 回收、teardown 异常注入、10 次循环；
      GC 专项使用 WeakRef + 多次 global.gc 验证 detached 容器无强引用。
边界：仅实施 3.4-4a-1；未新增动态属性 helper，未改 classic-scrollbar、
      document-hidden-motion-pause、turn-rail-dedupe、virtual-skip、tree-keyboard、
      sidebar-width、composer-tool-menus、conversation-header；未进入 4a-2。
      未改视觉值、布局参数、宿主锚点、令牌、模型、基线或 deviations；specFiles 仍为 59；
      lib/ 仅通过 build + sync:repo 生成，未手改。
未执行：部署、发布、推送、打 tag；远端 CI、Windows/Linux 真机；活动 DSH 保持旧版。
回滚点：本提交（3.4-4a-1）。
```

**3.4-4a-1 验收修复证据（2026-12-05）**：

```text
修复：pruneDetached 清空 hovered/dragging 引用前，显式移除对应容器的
      active/hover/dragging 属性；最终 dispose 也单独清理不在 states 中的
      hovered/dragging 元素，避免未 scroll 路径残留属性。
回归：新增未 scroll 仅 hover + mousedown 后 detach、直接 dispose、
      重新挂载不继承旧 hover/dragging 三组场景；行为测试 12/12。
复跑：手动 GC 专项 PASS；test:tools 269 项 # fail 0；typecheck 通过；
      test:unit 438 通过/1 跳过；assertions 66 PASS/3 N/A/0 FAIL；
      build/sync:repo 通过；gate 536/536、0 FAIL、0 SKIP、4 N/A、关键跳过 0；
      gate:host 13 PASS/1 N/A、关键跳过 0。
      gate:host N/A 原因：隔离夹具会话无轮次节点，官方轮次导航预览无法渲染。
边界：仅修 scrollbar-autohide 与对应测试/进度/生成产物；未进入 4a-2，
      未改视觉值、布局参数、宿主锚点、令牌、模型、基线或 deviations。
未执行：部署、发布、推送、打 tag；远端 CI、Windows/Linux 真机；活动 DSH 保持旧版。
回滚点：本提交（3.4-4a-1 验收修复）。
```

**3.4-4a-1 连接中状态修复证据（2026-12-05）**：

```text
修复：pruneDetached 仅在确认 hovered/dragging !isConnected 时清理属性和引用；
      连接中的容器在无关 childList mutation 后保留 hover/dragging 状态。
回归：hover + mousedown 后触发无关 mutation，属性仍在；mouseup 清除 dragging；
      pointerleave 清除 hover；现有 detach、直接 dispose、重新挂载回归继续通过。
      行为测试 13/13。
复跑：手动 GC 专项 PASS；test:tools 270 项 # fail 0；typecheck 通过；
      test:unit 438 通过/1 跳过；assertions 66 PASS/3 N/A/0 FAIL；
      build/sync:repo 通过；gate 536/536、0 FAIL、0 SKIP、4 N/A、关键跳过 0；
      gate:host 13 PASS/1 N/A、关键跳过 0。
      gate:host N/A 原因：隔离夹具会话无轮次节点，官方轮次导航预览无法渲染。
边界：仅修 scrollbar-autohide 与对应测试/进度/生成产物；未进入 4a-2。
未执行：部署、发布、推送、打 tag；远端 CI、Windows/Linux 真机；活动 DSH 保持旧版。
回滚点：本提交（3.4-4a-1 连接中状态修复）。
```

**3.4-4a-2a 验收证据（2026-12-05）**：

```text
命令：node --import tsx --test tests/owned-resources.test.mjs tests/dynamic-resource-owners.test.mjs；
      npm run test:tools；npm run typecheck；npm run test:unit；node tests/run-assertions.mjs；
      npm run build；npm run sync:repo；npm run gate；npm run gate:host
输出：helper + 两模块行为测试 26/26；test:tools 289 项 # fail 0；typecheck 通过；
      test:unit 438 通过/1 跳过；assertions 66 PASS/3 N/A/0 FAIL；
      build/sync:repo 通过；gate 536/536、0 FAIL、0 SKIP、4 N/A、关键跳过 0；
      gate:host 13 PASS/1 N/A、关键跳过 0。
      gate:host N/A 原因：隔离夹具会话无轮次节点，官方轮次导航预览无法渲染。
实现：新增 owned-dynamic-attribute，首次记录 null/空串/普通原值；set 默认空串，
      toggle(undefined) 基于 owner 逻辑值；每次 set/remove/toggle 递增单调 sequence；
      非最后 writer dispose 不写物理属性，最后 writer dispose 恢复最近剩余 owner；
      dispose 后写操作 no-op；安装 owner 失败删除空 entry，可重新安装。
      classic-scrollbar 与 document-hidden-motion-pause 接入 owned-controller，
      分别使用独立 resourceKey，共享 resize/visibilitychange listener；
      动态属性最后 owner 恢复宿主原值；create 事务化回滚，teardown 异常聚合后仍恢复属性。
回归：同 documentElement 双 resourceKey、10 owner 中间态、resize/visibility 动态 set/remove、
      最后 dispose 后迟到回调、create 失败重装、teardown 异常、10 次循环；
      document-hidden fakeDoc 补齐 getAttribute/setAttribute/removeAttribute。
      静态断言更新为 owned-controller/动态属性形式，保留原安全语义。
边界：仅实施 3.4-4a-2a；未改 turn-rail-dedupe、virtual-skip、scrollbar-autohide、
      tree-keyboard、sidebar-width、composer-tool-menus、conversation-header；未进入 4a-2b。
      未改视觉值、布局参数、宿主锚点、令牌、模型、基线或 deviations；specFiles 仍为 59；
      lib/ 仅通过 build + sync:repo 生成，未手改。
未执行：GC 专项（2a 无 detached rail/message 跟踪；2b 的 GC 为必交）；
      部署、发布、推送、打 tag；远端 CI、Windows/Linux 真机；活动 DSH 保持旧版。
回滚点：本提交（3.4-4a-2a）。
```

**3.4-4a-2b 验收证据（2026-12-05）**：

```text
命令：node --import tsx --test tests/turn-rail-virtual-skip-owners.test.mjs；
      node --expose-gc --import tsx scripts/verify-turn-rail-virtual-skip-gc.mjs（手动，不接入 test:tools）；
      npm run test:tools；npm run typecheck；npm run test:unit；node tests/run-assertions.mjs；
      npm run build；npm run sync:repo；npm run gate；npm run gate:host
输出：turn-rail/virtual-skip 行为测试 16/16；GC 专项 turn-rail PASS、virtual-skip PASS；
      test:tools 305 项 # fail 0；typecheck 通过；test:unit 438 通过/1 跳过；
      assertions 66 PASS/3 N/A/0 FAIL；build/sync:repo 通过；
      gate 536/536、0 FAIL、0 SKIP、4 N/A、关键跳过 0；gate:host 13 PASS/1 N/A、关键跳过 0。
      gate:host N/A 原因：隔离夹具会话无轮次节点，官方轮次导航预览无法渲染。
实现：turn-rail-dedupe 使用独立 resourceKey，多 owner 共享 body observer/rAF；
      Map 跟踪每条 rail 的 KEEP/STALE 动态属性 handle，prune 只处理 !isConnected；
      teardown 在 finally 中 markers.clear()/frame=undefined，单 handle 异常不跳过其他节点。
      virtual-skip 保持 opt-in 与探测逻辑，多 owner 共享 observer；style 复用 installOwnedStyle；
      UNIT_ATTR 使用动态属性 handle Map，detached prune/deactivate 均释放跟踪；
      styleOwner=undefined 与 messages.clear() 在 finally 执行，异常统一聚合。
回归：同 documentElement 双 resourceKey、10 owner 中间态、连接中 rail 无关 mutation、
      detached rail/message 恢复与重新插入、rail 替换、deactivate→重新激活、
      最后 owner 恢复 style 原 CSS/标记原值、迟到 observer/rAF、create 失败重装、
      teardown 异常、10 次循环；virtual-skip 静态断言更新为 owned-style/动态 owner 形式。
GC：JSDOM 选择器缓存会强引用 detached 节点，故 GC 专项使用最小 DOM 双对象；
      行为测试仍由 JSDOM 覆盖；WeakRef 多轮 global.gc 后统一 deref，避免判据自身保留目标。
边界：仅实施 3.4-4a-2b；未改 scrollbar-autohide、classic-scrollbar、document-hidden-motion-pause、
      tree-keyboard、sidebar-width、composer-tool-menus、conversation-header；未进入 4b。
      未改视觉值、布局参数、宿主锚点、令牌、模型、基线或 deviations；specFiles 仍为 59；
      lib/ 仅通过 build + sync:repo 生成，未手改。
未执行：部署、发布、推送、打 tag；远端 CI、Windows/Linux 真机；活动 DSH 保持旧版。
回滚点：本提交（3.4-4a-2b）。
```

**3.4-4a-2b 验收修复证据（2026-12-05）**：

```text
修复：GC 专项改为 detached prune 后保持 controller 存活，先多轮 global.gc + WeakRef
      断言目标回收，再 dispose；避免最终 teardown 清空 Map 造成假绿。
      virtual-skip.assert.ts 删除任意位置 handle.dispose() 的空转正则，
      UNIT_ATTR 的 deactivate/teardown 连接中节点清理由行为测试承担。
      修正 gate:host 口径为 13 PASS/1 N/A，并登记隔离夹具无轮次节点导致预览 N/A。
变异验证：临时注释 markers.delete(rail) 后 GC 专项在 detached turn rail 处失败；
      临时注释 messages.delete(node) 后 GC 专项在 detached virtual-skip message 处失败；
      两处生产改动均已恢复，生产源码无 diff。
复跑：行为测试 16/16；GC 专项 turn-rail PASS、virtual-skip PASS；
      test:tools 305 项 # fail 0；typecheck 通过；test:unit 438 通过/1 跳过；
      assertions 66 PASS/3 N/A/0 FAIL；gate 536/536、0 FAIL、0 SKIP、4 N/A、关键跳过 0；
      gate:host 13 PASS/1 N/A、关键跳过 0。
      gate:host N/A 原因：隔离夹具会话无轮次节点，官方轮次导航预览无法渲染。
边界：仅改 GC 脚本、virtual-skip 静态断言与本进度文档；未改生产实现或 lib/，
      未重跑 build/sync:repo（无源码/产物变更），gate 的 clean-build 通过；未进入 4b。
未执行：部署、发布、推送、打 tag；远端 CI、Windows/Linux 真机；活动 DSH 保持旧版。
回滚点：本提交（3.4-4a-2b 验收修复）。
```

**3.4-4b-1 验收证据（2026-12-05）**：

```text
命令：node --import tsx --test tests/dom-snapshot.test.mjs tests/tree-keyboard-snapshot.test.mjs；
      npm run test:tools；npm run typecheck；npm run test:unit；node tests/run-assertions.mjs；
      npm run build；npm run sync:repo；npm run gate；npm run gate:host
输出：DOM 快照 + tree-keyboard 行为测试 16/16；现有 tree-keyboard spec 13/13；
      test:tools 321 项 # fail 0；typecheck 通过；test:unit 438 通过/1 跳过；
      assertions 66 PASS/3 N/A/0 FAIL；build/sync:repo 通过；
      gate 536/536、0 FAIL、0 SKIP、4 N/A、关键跳过 0；gate:host 13 PASS/1 N/A、关键跳过 0。
      gate:host N/A 原因：隔离夹具会话无轮次节点，官方轮次导航预览无法渲染。
实现：新增 DomSnapshotBook，属性区分 null/空串/普通值，inline style 记录存在性/value/priority；
      owned node 使用 Set<DomNodeSnapshot>，removeIfOwned 同时校验 parentNode 与 nextSibling；
      restoreAll 单项异常不跳过其他项，finally 清空全部 Map/Set；restoreDetached 只处理
      属性/inline style，owned node 仅由 removeIfOwned/restoreAll 管理。
      tree-keyboard 使用独立 resourceKey 多 owner 共享 observer/listener；refresh 首行检查
      disposed，observer callback 调用前检查 disposed；role/aria-level/tabindex 首次写入前捕获，
      detached 节点恢复并释放，最后 owner restoreAll。
回归：属性/priority、restoreAll 异常清空、owned node 同 parent 移动不误删、
      restoreDetached 不处理 owned node、tree 原值恢复、多 owner、detached、节点替换、
      迟到 observer、create 失败重装、10 次循环。
边界：仅实施 3.4-4b-1；未改 sidebar-width、composer-tool-menus、conversation-header，
      未进入 4b-2；未改视觉值、布局参数、宿主锚点、令牌、模型、基线或 deviations；
      specFiles 仍为 59；lib/ 仅通过 build + sync:repo 生成，未手改。
未执行：部署、发布、推送、打 tag；远端 CI、Windows/Linux 真机；活动 DSH 保持旧版。
回滚点：本提交（3.4-4b-1）。
```

**3.4-4b-2 验收证据（2026-12-05）**：

```text
命令：node --import tsx --test tests/sidebar-snapshot.test.mjs tests/composer-menu-snapshot.test.mjs；
      npm run test:tools；npm run typecheck；npm run test:unit；node tests/run-assertions.mjs；
      npm run build；npm run sync:repo；npm run gate；npm run gate:host
输出：sidebar/composer 行为测试 13/13；现有 sidebar-drag/composer-trigger spec 10/10；
      test:tools 334 项 # fail 0；typecheck 通过；test:unit 438 通过/1 跳过；
      assertions 66 PASS/3 N/A/0 FAIL；build/sync:repo 通过；
      gate 536/536、0 FAIL、0 SKIP、4 N/A、关键跳过 0；gate:host 13 PASS/1 N/A、关键跳过 0。
      gate:host N/A 原因：隔离夹具会话无轮次节点，官方轮次导航预览无法渲染。
实现：sidebar-width 使用 DomSnapshotBook 捕获 grid/handle left/Windows width 的
      存在性/value/priority；collapsed dispose 完整恢复；watchFrame 切换恢复旧 frame；
      snapshot/restState/visibleWidth 在 finally 删除；create/teardown 异常聚合且不跳过清理。
      composer 每个 menu 使用 DomSnapshotBook 恢复属性/CSS 变量/max-width/filtered 行；
      ResizeObserver place 增加 disposed guard；input/empty 使用 ownNode；
      mount 失败回滚 observer/listener/属性/style/created nodes；teardown 异常仍删除 mounted entry。
回归：collapsed 全快照、priority、frame 切换、create 失败重装、teardown 异常注入；
      menu 属性/style/filtered 恢复、迟到 ResizeObserver、created node 同 parent 移动不误删、
      disconnected menu、mount 失败重挂、teardown 异常后重挂、10 次循环。
夹具：真实浏览器 layout 脚本改为合并转译 dom-snapshot + 被测模块；
      sidebar-expand-control 的 unload 断言更新为恢复捕获到的宿主 320px 轨道。
边界：仅实施 3.4-4b-2；未改 conversation-header、tree-keyboard、scrollbar-autohide、
      classic-scrollbar、document-hidden、turn-rail、virtual-skip；未进入 4c。
      未改视觉值、布局参数、宿主锚点、令牌、模型、基线或 deviations；specFiles 仍为 59；
      lib/ 仅通过 build + sync:repo 生成，未手改。
未执行：部署、发布、推送、打 tag；远端 CI、Windows/Linux 真机；活动 DSH 保持旧版。
回滚点：本提交（3.4-4b-2）。
```

**3.4-4b-2 验收修复证据（2026-12-05）**：

```text
命令：node --import tsx --test tests/dom-snapshot.test.mjs tests/sidebar-snapshot.test.mjs
      tests/composer-menu-snapshot.test.mjs；
      npm run test:tools；npm run typecheck；npm run test:unit；node tests/run-assertions.mjs；
      npm run build；npm run sync:repo；npm run gate；npm run gate:host
输出：DOM 快照/sidebar/composer 专项 23/23；test:tools 336 项 # fail 0；typecheck 通过；
      test:unit 438 通过/1 跳过；assertions 66 PASS/3 N/A/0 FAIL；build/sync:repo 通过；
      gate 536/536、0 FAIL、0 SKIP、4 N/A、关键跳过 0；gate:host 14 PASS/0 N/A、关键跳过 0。
修复：InlineStyleSnapshot 暴露 present/value/priority 与 restoreTo(target)；
      sidebar 额外保存 handleLeft 快照，当前 handle 与旧 handle 不同时将原始 left
      应用到当前实例，expanded 启动→手柄重建→dispose 回归通过。
      ownNode 增加 siblingSensitive 选项，默认 true 保持严格身份校验；
      composer input/empty 使用 siblingSensitive:false，同 parent 移动后 dispose 均移除，
      重新挂载搜索回归通过。
边界：仅修复 4b-2 验收问题；未进入 4c，未改视觉值、布局参数、宿主锚点、令牌、模型、
      基线或 deviations；lib/ 仅通过 build + sync:repo 生成，未手改。
未执行：部署、发布、推送、打 tag；远端 CI、Windows/Linux 真机；活动 DSH 保持旧版。
回滚点：本提交（3.4-4b-2 验收修复）。
```

**3.4-4c 验收证据（2026-12-05）**：

```text
命令：node --import tsx --test tests/dom-snapshot.test.mjs tests/conversation-header-owners.test.mjs；
      npm run test:tools；npm run typecheck；npm run test:unit；node tests/run-assertions.mjs；
      npm run build；npm run sync:repo；npm run gate；npm run gate:host
输出：DOM 快照 + conversation-header owner 专项 21/21；现有 header observer spec 1/1；
      3.4-3 header 迟到回调 2/2；test:tools 348 项 # fail 0；typecheck 通过；
      test:unit 438 通过/1 跳过；assertions 66 PASS/3 N/A/0 FAIL；build/sync:repo 通过；
      gate 536/536、0 FAIL、0 SKIP、4 N/A、关键跳过 0；gate:host 13 PASS/1 N/A、关键跳过 0。
      gate:host N/A 原因：隔离夹具会话无轮次节点，官方轮次导航预览无法渲染。
实现：observeConversationHeader 使用 acquireOwnedController，resourceKey 为
      dsh-zcode-ui/conversation-header；多 owner 共享 body observer/tab watcher/rAF/style/节点。
      style 改用 installOwnedStyle；标题按钮/slider 使用 DomSnapshotBook.ownNode。
      标题 A→B 时移除并 release 旧 folder/more snapshot；tabs 重建时移除并 release 旧 slider；
      标题按钮 listener 使用 AbortController，随标题变化/teardown 精确摘除。
      plugin 自建节点 siblingSensitive:false：同 parent 移动可删，移出 parent 放弃删除；
      宿主替换 marker 节点不删除、不 adopt、不生成重复节点。
回归：两个 owner 共享与中间态、标题 A→B、tabs 多次重建无重复绑定、宿主替换/移动、
      同 parent 移动、宿主原 CSS 恢复、迟到 body observer/rAF、create 失败重装、
      teardown 异常后重装、10 次循环。
边界：仅实施 3.4-4c；未进入 3.4-5，未改用户气泡恢复逻辑、sidebar-width、composer-tool-menus、
      tree-keyboard、scrollbar、turn-rail、virtual-skip；未改视觉值、布局参数、宿主锚点、
      令牌、模型、基线或 deviations；specFiles 仍为 59；lib/ 仅通过 build + sync:repo 生成。
未执行：部署、发布、推送、打 tag；远端 CI、Windows/Linux 真机；活动 DSH 保持旧版。
回滚点：本提交（3.4-4c）。
```

**3.4-4c 验收修复证据（2026-12-05）**：

```text
命令：node --import tsx --test tests/dom-snapshot.test.mjs tests/conversation-header-owners.test.mjs；
      npm run test:tools；npm run typecheck；npm run test:unit；node tests/run-assertions.mjs；
      npm run build；npm run sync:repo；npm run gate；npm run gate:host
输出：DOM 快照 + conversation-header owner 专项 21/21；现有 header observer 1/1；
      3.4-3 header 迟到回调 2/2；test:tools 348 项 # fail 0；typecheck 通过；
      test:unit 438 通过/1 跳过；assertions 66 PASS/3 N/A/0 FAIL；build/sync:repo 通过；
      gate 536/536、0 FAIL、0 SKIP、4 N/A、关键跳过 0；gate:host 13 PASS/1 N/A、关键跳过 0。
      gate:host N/A 原因：隔离夹具会话无轮次节点，官方轮次导航预览无法渲染。
修复：标题按钮删除失败时保留 DomNodeSnapshot/AbortController，不清空 ownership；
      module-level WeakMap 记录 stale header ownership，下次安装先重试移除残留节点，
      成功后再创建新 folder/more 与 click listener。slider/style/observer/rAF 仍按原路径清理。
回归：folder removeChild 注入失败→重装→残留 folder 被移除→新 folder/more 存在且可点击；
      more/slider/style 在失败 teardown 时仍清理，重装后无泄漏。
边界：仅修复 4c teardown 异常恢复；未进入 3.4-5，未改视觉值、布局参数、宿主锚点、
      令牌、模型、基线或 deviations；lib/ 仅通过 build + sync:repo 生成，未手改。
未执行：部署、发布、推送、打 tag；远端 CI、Windows/Linux 真机；活动 DSH 保持旧版。
回滚点：本提交（3.4-4c 验收修复）。
```

**3.4-5 A/B 证据（2026-12-05）**：

```text
A. 登记 N/A：
  docs/design-language/deviations.json 新增 D-040（verification-gap / active）：
  当前 DSH 0.2.1-rc.2 未观察到 documentElement/body/head 替换；不做 12 文件根重绑。
  evidence 使用文件路径 + 符号名，不依赖行号；reviewBy 2026-12-31；
  复核条件：宿主版本变化或任何场景观测到根替换时重测。
  生成物 docs/DEVIATIONS.md 与 docs/ZCODE-DESIGN.md 已重生成。
  汇总：40 条 / deviation 13 / scope-exclusion 7 / verification-gap 9 /
        aligned-reference 11 / active 22 / monitoring 7 / resolved 11。

B. 热更新/重复安装复核：
  新增 tests/root-stable-reapply.test.mjs，覆盖 7 个 acquireOwnedController 模块：
  conversation-header、tree-keyboard、virtual-skip、document-hidden-motion-pause、
  scrollbar-autohide、turn-rail-dedupe、classic-scrollbar。
  每个模块断言：两 owner 共享同一 observer/listener/style 身份；第一个 owner dispose
  后资源数不降；最后 owner dispose 后资源归零、宿主原值恢复；再次 install 创建新身份。
  具体计数：header 2 observer/3 listener/1 style；tree 1/2/0；virtual 1/0/1；
  hidden 0/1/0；scrollbar 1/7/0；turn-rail 1/0/0；classic 0/1/0。
  未发现生产缺口，未修改 src/client。

命令：node --import tsx --test tests/root-stable-reapply.test.mjs；
      node scripts/verify-deviations.mjs；node scripts/generate-deviations.mjs --check；
      npm run test:tools；npm run typecheck；npm run test:unit；node tests/run-assertions.mjs；
      npm run gate；npm run gate:host
输出：reapply 专项 7/7；test:tools 355 项 # fail 0；typecheck 通过；
      test:unit 438 通过/1 跳过；assertions 66 PASS/3 N/A/0 FAIL；
      gate 536/536、0 FAIL、0 SKIP、4 N/A、关键跳过 0；
      gate:host 13 PASS/1 N/A、关键跳过 0。
      gate:host N/A 原因：隔离夹具会话无轮次节点，官方轮次导航预览无法渲染。
边界：A 只改文档与 deviations；B 只新增测试；未改生产代码、视觉值、布局参数、
      宿主锚点、令牌、模型、基线或 deviations 语义；lib/ 未变。
未执行：部署、发布、推送、打 tag；远端 CI、Windows/Linux 真机；活动 DSH 保持旧版。
回滚点：本提交（3.4-5 A/B）。
```

**3.4-6 行为测试收口证据（2026-12-05）**：

```text
A. 五条标准盘点：
  1) install/dispose 10 次：9 个核心模块已覆盖；补齐 user-bubble、cost-meter、
     settings-nav-icons、turn-rail-zcode、official-turn-navigator、host-anchor-contract、
     foreign-surface-discovery、composer-width 的 10 次循环。
  2) 多 owner style：owned-resources + header/virtual 已覆盖，不重复。
  3) 根节点替换：D-040 active；当前宿主未观察到替换，登记 N/A，不伪造 PASS。
  4) 气泡宽度重算：补齐三条路径——容器 ResizeObserver、window resize、
     sidebar motion 属性移除后 400ms 兜底补跑；侧栏拖拽无独立代码路径。
  5) 卸载后迟到回调：client-late-callbacks 七条路径已覆盖，不重复。

B. 新增/补充测试：
  - user-bubble-cleanup：10 次循环；window resize；motion 属性移除后补跑重算。
  - cost-meter-cleanup：10 次循环，root/chip observer 逐轮 disconnect、属性恢复。
  - settings-nav-icons-cleanup：10 次循环，observer/rAF/SVG/order 恢复。
  - turn-rail-cleanup：10 次 observe/stop，绑定/样式/scrollAnims 清理。
  - official-turn-navigator.spec.ts：10 次循环 + 迟到 promise/rAF，不重打标。
  - client-late-callbacks.test.mjs：host-anchor-contract 10 次循环，observer 身份不复用。
  - foreign-surface-observer.spec.ts：10 次循环断开 observer；迟到 report timer 不告警。
  - composer-width-cleanup.test.mjs：10 次循环，observer/style/handles 清理。

C. 修复的生产缺口：
  - observeHeroWidthHandles：每个 handle 的 5 个 listener 改由 AbortController 管理；
    root dispose / 最终 dispose 时 abort。测试断言 dispose 后 active listeners=0。
  - observeForeignSurfaces：保存 rAF/timeout id，dispose 时 cancel；增加 disposed guard。
    测试断言 stop 后 pending frames=0，迟到 report timer 不告警。

命令：node --import tsx --test tests/user-bubble-cleanup.test.mjs
      tests/cost-meter-cleanup.test.mjs tests/settings-nav-icons-cleanup.test.mjs
      tests/turn-rail-cleanup.test.mjs tests/composer-width-cleanup.test.mjs；
      npx vitest run tests/official-turn-navigator.spec.ts tests/foreign-surface-observer.spec.ts；
      node --import tsx --test --test-name-pattern="host-anchor-contract"
      tests/client-late-callbacks.test.mjs；
      npm run test:tools；npm run typecheck；npm run test:unit；
      node tests/run-assertions.mjs；npm run build；npm run sync:repo；
      npm run gate；npm run gate:host
输出：P0 47 项（47 pass / 0 skip）；P1 vitest 16 pass / 0 skip；
      host-anchor 3/3；test:tools 212 项（212 pass / 0 skip / 0 fail）；
      typecheck 通过；test:unit 441 通过/1 跳过；assertions 66 PASS/3 N/A/0 FAIL；
      build/sync:repo 通过；gate 539/539、0 FAIL、0 SKIP、4 N/A、关键跳过 0；
      gate:host 13 PASS/1 N/A、关键跳过 0。
      gate:host N/A 原因：隔离夹具会话无轮次节点，官方轮次导航预览无法渲染。
边界：修复两处生产缺口；未改视觉值、布局参数、宿主锚点、令牌、模型、基线或 deviations。
      未进入阶段 4。
未执行：部署、发布、推送、打 tag；远端 CI、Windows/Linux 真机；活动 DSH 保持旧版。
回滚点：本提交（3.4-6）。
```

**3.5 焦点与状态修复证据（2026-12-06）**：

```text
A. 气泡 toggle focus-visible（唯一代码改动）：
  src/client/conversation-layout.ts 在 .dcu-bubble-toggle:hover 后新增
  .dcu-bubble-toggle:focus-visible{outline:2px solid var(--dsw-focus-ring-color,var(--dcu-focus));outline-offset:2px}
  未改尺寸（仍 40×32）/边框/底色/阴影/transition/hover。

B. D-041 登记（不写代码）：
  category verification-gap / componentRefs composer / status active / owner repo / reviewBy 2026-12-31。
  依据：宿主只输出 data-phase=settling，其计算式同时覆盖 openState==='loading' 与
  parentAvailabilityPending；DSH 0.2.0-rc.2 全量搜索 aria-busy/data-loading 均 0 命中，
  DOM 无法区分两种来源，故不标注 aria-busy。settling 亦未登记为契约锚点。
  evidence 使用仓库内路径：components-r2.md 的 data-phase 统计、host-anchor-contract.ts 的
  HOST_ANCHOR_GROUPS。

C. D-042 登记（不写代码）：
  category scope-exclusion / componentRefs turn-navigator / status monitoring /
  owner repo / approvedBy J管 / approvedAt 2026-12-06 / reviewBy 2026-12-31。
  依据：TurnNavigator 在 turns.length === 0 时返回 null；data-dcu-official-turn-empty
  只是官方导航接管信号，不是空提示 UI。未改 components.json 的 empty 状态与 gap 文案。

命令：node scripts/generate-deviations.mjs；node scripts/generate-zcode-design.mjs；
      node scripts/verify-deviations.mjs；node scripts/generate-deviations.mjs --check；
      node --import tsx --test tests/conversation-visuals.assert.ts；
      npx vitest run tests/user-bubble-collapse.spec.ts；
      npm run test:tools；npm run typecheck；npm run test:unit；
      node tests/run-assertions.mjs；npm run build；npm run sync:repo；
      npm run gate；npm run gate:host
输出：deviations 42 条 / deviation 13 / scope-exclusion 8 / verification-gap 10 /
      aligned-reference 11 / active 23 / monitoring 8 / resolved 11；生成物逐字节一致；
      conversation-visuals 断言通过；user-bubble-collapse 7/7；
      test:tools 212 项（212 pass / 0 skip / 0 fail）；typecheck 通过；
      test:unit 442 通过/1 跳过；assertions 66 PASS/3 N/A/0 FAIL；
      build/sync:repo 通过；gate 540/540、0 FAIL、0 SKIP、4 N/A、关键跳过 0；
      gate:host 13 PASS/1 N/A、关键跳过 0。
      gate:host N/A 原因：隔离夹具会话无轮次节点，官方轮次导航预览无法渲染。
边界：仅 A 改代码；B/C 只登记 deviations。未改 components.json、TurnNavigator.tsx、
      其他视觉值、布局参数、宿主锚点、令牌、模型、基线；未新增未登记选择器。
未执行：部署、发布、推送、打 tag；远端 CI、Windows/Linux 真机；活动 DSH 保持旧版。
回滚点：本提交（3.5）。
```

**验收证据**：

```text
命令：
输出：
黄金样本 diff：
未执行项：
回滚点：
```

## 阶段 4：批准黄金样本与活体 lane

- [x] 4.1 黄金样本 schema — schema + candidate/approved 状态机 + 校验器/索引生成器 DONE（0 样本）
- [x] 4.2 确定性轮次会话与轮次导航验收 — 隔离宿主播种四轮、hover/click/reduced-motion 真跑，gate:host N/A 1→0
- [x] 4.3 采集与对比 schema — 双 schema 归一化 + 环境一致性闸门（exit 3）+ 能力边界三态；4.3-fix 修 schema 适用性判定并建可提交采集目录
- [x] 4.4 首个真实 P0 黄金样本（设置页标题）— 活体采集 → candidate → 索引 → 校验 exit 0（1 样本，覆盖 1/84）；4.4-A0 接入 gate 成 golden lane（540→542）；4.4-A 已人工批准（approved 1）
- [ ] 4.4 建 10 个 P0 黄金页面/状态 — **1/10 完成**（设置页标题）；剩余 9 个需逐页采集
- [x] 4.5 扩展活体规则 — **部分完成：可接的 2 条已全部接入**（settings-title / switch-default）；
      另 3 条（foreground / settings-heading / button-existence）各有真实阻碍，未凑数接入，理由见证据块

**验收证据**：

```text
命令：
批准记录：
未执行项：
回滚点：
```

**4.1 验收证据（2026-12-06）**：

```text
交付：docs/design-language/golden/{schema.json,README.md,index.json}；
      samples/.gitkeep 与 approvals/.gitkeep（均为空，0 样本）；
      scripts/lib/capture-props.mjs（22 个属性，顺序照抄活体采集）；
      scripts/verify-golden-samples.mjs（纯函数 verifyGoldenData + CLI）；
      scripts/generate-golden-index.mjs（重算索引 + --check 漂移检测）；
      tests/fixtures/golden/{candidate,approved,rejected,index}.json 与 approvals/2026-12-06.json；
      tests/golden-samples.test.mjs（19 个用例）。
命令：node scripts/verify-golden-samples.mjs
输出：· golden：0 samples（4.1 只交付机器；真实样本由 4.4 活体采集补齐）；exit 0
命令：node scripts/generate-golden-index.mjs --check
输出：✓ golden-index：0 样本与 index.json 逐字节一致；exit 0
命令：node --test tests/golden-samples.test.mjs
输出：# tests 19 / # pass 19 / # fail 0
命令：npm run test:tools
输出：第一段（node --test）# tests 171 / # pass 171 / # fail 0 / skipped 0
      （原 152 + 新增 19）；第二段 # tests 212 / # pass 212 / # fail 0
命令：npm run typecheck
输出：通过
命令：npm run gate
输出：TOTAL 540 / 540 PASS / 0 FAIL / 0 SKIP / 4 N/A；关键跳过 0
      说明：gate 的 lane 为 typecheck、assertions、vitest、layout、语义基线、产物
      manifest、干净构建、哨兵、设计文档、偏离登记、文档治理，不含 test:tools。
      因此新增 19 条不会改变 gate 总数 540；它们计入 test:tools 第一段 152→171。
变异验证：
  1) 删 approvals/2026-12-06.json → 用例 1/2 红，首行错误：
     tests/fixtures/golden/approved.json：approved 样本缺少审批记录条目（user-bubble-default-light-1280-dpr2-short-r1）
  2) 改 approved.json 一个字符 → 用例 1/2 红，首行错误：
     tests/fixtures/golden/approved.json：样本 SHA 与审批记录不匹配（样本 15ae72847d16…，审批 5674756225ef…）
  3) 两夹具 sampleId 改成同一个 → 用例 1 红，首行错误：
     sampleId 重复：user-bubble-collapsed-light-1280-dpr2-overflow-r1（tests/fixtures/golden/candidate.json 与 tests/fixtures/golden/rejected.json）
  三次均还原；还原后 19/19 全绿，src/ lib/ dist/ 与禁改清单 git diff 为空。
批准记录：tests/fixtures/golden/approvals/2026-12-06.json（夹具专用，不覆盖真实样本）；
          approvals/ 真实目录为空，未产出任何真实批准。
未执行项：未跑 gate:host——本步不触碰宿主、不新增选择器、不改运行时；
          活体 lane 接入属 4.4。
回滚点：本提交（4.1）。
```

**4.1-fix 验收证据（2026-12-06）**：

```text
问题（验收实测）：capturePath / captureSha256 / itemSha256 在 schema 里必填，但校验器
一次都没读（grep 计数 0）；asarSha256 可直接从 docs/baseline.json 抄，于是证据指针
可以全是编的，机器仍 exit 0。违反 phase-4「缺来源或批准记录的 baseline 不能 approved」。
修复：在 source 校验之后新增 A-E 五条证据闭环，对每个样本不论 status 都执行——
  A) capturePath 必须存在（唯一例外：source.evidenceUnavailableReason 非空且匹配
     /D-\d{3}/；该字段是 schema 唯一新增的可选字段，不是通用逃生门）；
  B) 文件内容 SHA-256 必须等于 captureSha256（错误带期望/实测前 12 位）；
  C) items 必须含 itemName，且 found>0（found=0 视为选择器没选中，不能当规格）；
  D) itemSha256 = sha256(JSON.stringify(item))，不排序不重排（口径写入 golden/README.md，
     标注 itemSha256.v1）；
  E) roles[].props 逐项严格等于条目 styles，geometry 只允许 x/y/w/h 且等于 geom 同名值；
     tolerance 不参与（那是对 DSH 比较的容差）。
夹具改造：新增 casts/user-bubble-collapsed.json、captures/user-bubble-default.json、
  captures/user-bubble-hover.json 三份采集夹具；三个样本的 capturePath/captureSha256/
  itemSha256 全部改为真实 SHA；props 改为照抄归一化 styles（#171717、rgba(13,13,13,0.05)）；
  geometry 由 {width,height} 改为 {x,y,w,h}。
  rejected 样本的 source.kind 由 asar-static 改为 live-capture，并配真实存在的
  captures/user-bubble-hover.json——理由是 A/B 不带 kind 例外，改 kind 比造一条
  asar-static 的假证据链更诚实；该样本仍保持 rejected，不进入规格。
命令：node scripts/verify-golden-samples.mjs
输出：· golden：0 samples（4.1 只交付机器；真实样本由 4.4 活体采集补齐）；exit 0
命令：node scripts/generate-golden-index.mjs --check
输出：✓ golden-index：0 样本与 index.json 逐字节一致；exit 0
命令：node --test tests/golden-samples.test.mjs
输出：# tests 24 / # pass 24 / # fail 0 / # skipped 0
命令：npm run test:tools
输出：第一段 # tests 176 / # pass 176 / # fail 0 / skipped 0（原 171 + 新增 5）；
      第二段 # tests 212 / # pass 212 / # fail 0
命令：npm run typecheck  输出：通过
命令：npm run gate
输出：TOTAL 540 / 540 PASS / 0 FAIL / 0 SKIP / 4 N/A；关键跳过 0
变异验证（六次，全部还原）：
  1) 删 captures/user-bubble-collapsed.json → 用例 1/2/14/20 红，首行错误：
     tests/fixtures/golden/candidate.json：source.capturePath 指向的证据文件不存在（tests/fixtures/golden/captures/user-bubble-collapsed.json）
  2) 改该采集文件一个字符 → 用例 1/2/14/21 红，首行错误：
     tests/fixtures/golden/candidate.json：证据文件 SHA-256 不匹配（期望 c701b308c6c6…，实测 93fdab69fa00…）
  3) 改采集条目 styles.paddingTop 12px→13px（并同步文件 SHA 以绕过 B）→ 用例 1 红，首行错误：
     tests/fixtures/golden/candidate.json：roles[0].itemSha256 与采集条目不匹配（期望 3a3d3b43c4b6…，样本声明 6591cb3e62d7…）
  4) 采集条目 found 改 0（同步文件 SHA 与 itemSha256 以绕过 B/D）→ 用例 1 红，首行错误：
     tests/fixtures/golden/candidate.json：itemName "userBubble" 在采集文件里 found=0，不能作为规格
  5) 真实 samples/ 放伪造候选（capturePath 不存在、SHA 全 0）→ CLI exit 1，首行错误：
     docs/design-language/golden/samples/forged-candidate.json：source.capturePath 指向的证据文件不存在（zcode-lab/THIS-FILE-DOES-NOT-EXIST.json）
  6) 同上但 status=approved + 手写自洽审批记录（含正确 indexSha256 与样本 SHA）→ 仍 exit 1，
     首行错误同上（A 先于审批链触发，伪造在证据层就被挡下）。
  还原后真实目录只剩 .gitkeep，verify exit 0、index --check 通过、24/24 全绿；
  src/ lib/ dist/ 与禁改清单 git diff 为空。
批准记录：tests/fixtures/golden/approvals/2026-12-06.json（夹具专用）；
          docs/design-language/golden/approvals/ 真实目录仍为空，未产出任何真实批准。
未执行项：未跑 gate:host——本步只改校验器/夹具/文档，不触碰宿主、不新增选择器、
          不改运行时；活体 lane 接入属 4.4。
回滚点：本提交（4.1-fix）。
```

**4.1-fix2 验收证据（2026-12-06）**：

```text
问题（验收实测）：verifyCaptureEvidence 的豁免判定只有 /D-\d{3}/ 正则，
注释与 README 都写"必须指向 deviations.json 里已登记的条目"，但该文件从未被读取。
往真实 samples/ 放样本（capturePath 不存在 + evidenceUnavailableReason="D-999 随便写的"）
机器 exit 0 放行。
修复：新增 isEvidenceExemptionAllowed({ reason, deviations })，三条同时成立才豁免——
  1) reason 非空且 matchAll 出至少一个 D-ID；
  2) 每个 D-ID 在 deviations.records 中存在；
  3) 每个 D-ID 的 category ∈ {verification-gap, scope-exclusion} 且 status !== 'resolved'。
  verifyGoldenData 新增 deviations 入参（缺文件/解析失败按输入不可读处理）；
  loadGoldenInputs 读入 DEVIATIONS_PATH。豁免范围不变：只豁免 A，B/C/D/E 照旧全查。
命令：node scripts/verify-golden-samples.mjs
输出：· golden：0 samples（4.1 只交付机器；真实样本由 4.4 活体采集补齐）；exit 0
命令：node scripts/generate-golden-index.mjs --check
输出：✓ golden-index：0 样本与 index.json 逐字节一致；exit 0
命令：node --test tests/golden-samples.test.mjs
输出：# tests 28 / # pass 28 / # fail 0 / # skipped 0
命令：npm run test:tools
输出：第一段 # tests 180 / # pass 180 / # fail 0 / skipped 0（原 176 + 新增 4）；
      第二段 # tests 212 / # pass 212 / # fail 0
命令：npm run typecheck  输出：通过
命令：npm run gate
输出：TOTAL 540 / 540 PASS / 0 FAIL / 0 SKIP / 4 N/A；关键跳过 0
变异验证（三次，全部还原；首行错误均为断言文案「必须判红」，因为它证明该用例
本应红却拿到了 ok=true）：
  1) 豁免退回正则直通 → 用例 24 红
  2) 去掉 status !== 'resolved' → 用例 26 红
  3) 去掉 category 判断 → 用例 25 红
验收逃逸复现：把 D-999 样本放回真实 samples/ → exit 1，首行错误：
  docs/design-language/golden/samples/escape-d999.json：source.evidenceUnavailableReason 引用了未登记的 D-999
  已删除该样本，真实目录仍只有 .gitkeep。
边界：只改 verify-golden-samples.mjs 与 tests/golden-samples.test.mjs；
      未动 deviations.json、schema.json、golden/README.md 与禁改清单。
未执行项：未跑 gate:host——本步只改校验器与测试，不触碰宿主。
回滚点：本提交（4.1-fix2）。
```

**4.2 验收证据（2026-12-06）**：

```text
交付：scripts/fixtures/rounds-session.json（四轮合成夹具：短/超长 2026 字/含 fenced code/
      含 tool 调用与结果；全中文、无真实人名路径密钥；7.2 KB < 64 KB）；
      scripts/fixtures/compat-panel/index.mjs（DCU_SEED_ROUNDS=1 显式 opt-in，内容从
      夹具读取、读不到即明确报错；未 opt-in 时保持原三条视觉轮次）；
      scripts/verify-compat-host.mjs（轮次段从"跳过"改硬断言；追加点击滚动与
      reduced-motion 两条行为断言；夹具形态断言：第 2 轮 >= 2000 字、每轮 user >= 200 字）；
      scripts/run-compat-host.mjs（默认 DCU_SEED_ROUNDS=1，=0 显式关闭）；
      tests/lane-result.test.mjs（allowlist 下限守卫 7→6，注明原因）。

关键实测更正（本轮最重要的一条）：
  原判据 `[data-dcu-turn]` 与 `[class*="_turn_"]` 在 0.2.1-rc.2 上命中恒为 0——这两个
  选择器从来没成立过，是历史错判据（所以此前只能一直"跳过"）。真实轮次刻度是官方
  nav 内的 button：探针实测 nav 内 4 个 button。已改为按 nav button 计数，且两者都
  只用于检测，未加入 host-anchor-contract.ts。

命令：npm run gate:host（默认播种）
输出：TOTAL 16 / 16 PASS / 0 FAIL / 0 SKIP / 0 N/A；关键跳过 0；结论：通过
      轮次段 checks 实测包含：
        "真实长消息无展开覆盖、官方轮次导航预览向右并保留动画"
        "点击轮次按钮触发内容区滚动"
        "reduced-motion 生效（预览动画名随媒体查询变化）"
命令：DCU_SEED_ROUNDS=0 npm run gate:host
输出：TOTAL 13 / 13 PASS / 0 FAIL / 0 SKIP / 1 N/A；关键跳过 0；结论：通过
      跳过原因措辞已改为："本次未启用确定性轮次（DCU_SEED_ROUNDS≠1），当前会话无消息
      （刻度 0 个、导航 nav 未渲染）。本脚本从不发送消息、不依赖模型与网络；轮次导航的
      行为契约由 DCU_SEED_ROUNDS=1 的 gate:host 覆盖。"
命令：npm run gate
输出：TOTAL 540 / 540 PASS / 0 FAIL / 0 SKIP / 4 N/A；关键跳过 0
命令：npm run test:tools
输出：第一段 180/180、第二段 212/212，# fail 0、# skipped 0
命令：npm run typecheck  输出：通过

allowlist：保留一条但改写语义——由"隔离夹具会话无轮次"改为"仅在 DCU_SEED_ROUNDS=0 时
  出现"。因此条目数仍为 7（4.1 前是 7），但默认 gate:host 的 N/A 从 1 降到 0。
  之所以保留而不是删除：删掉后 `DCU_SEED_ROUNDS=0` 的对照命令会因 SKIP 变成关键跳过
  而 gate:host 退出 1（实测），与"允许显式关闭"的设计意图冲突。

变异验证（三次，全部还原）：
  1) 禁用 append 与 turn/end → FAIL，首行：
     AssertionError [ERR_ASSERTION]: DCU_SEED_ROUNDS=1 时官方轮次导航必须渲染（刻度 0 个、nav 未出现）
  2) 只删 turn/end（保留 turn/start 与消息）→ FAIL，首行：
     AssertionError [ERR_ASSERTION]: 会话移动接口应成功：{"status":500,"body":{"ok":false,"code":"session-move/failed",...}}
  3) 第 2 轮改短（< 2000 字）→ 先补长度断言再验，FAIL，首行：
     AssertionError [ERR_ASSERTION]: 夹具第 2 轮必须是超长文案（>= 2000 字，实测 1895）

已知约束（本轮实测，未修，属宿主侧）：
  静态 append 的 assistant/message 事件会让该会话在宿主的 session-move 与 Session 日志
  导出上失败（menu 可见未禁用但不发 download；move 返回 session-move/failed 500）。
  去掉 assistant 事件后两者均恢复。因此 4.2 的夹具只播 turn/start + user/message + turn/end，
  assistant 与 tool 文案保留在 rounds-session.json 里但暂不 append；待确认宿主要求后再接。
  本步未把这两条写成 PASS：verify-compat-host 里下载未触发时记
  "⚠ 未验证「官方更多操作入口及 Session ZIP 下载」"，不伪造通过。

未执行项：部署、发布、推送、打 tag。
回滚点：本提交（4.2）。
```

**4.2-fix 验收证据（2026-12-06）**：

```text
问题（验收实测）：
  1) 真漏洞：lane-result.compatChecksToResults 只认 `⚠ 跳过`，而 verify-compat-host 用
     `⚠ 未验证`。后者被归为 PASS —— 代码注释写"不写成 PASS"，机制上就是 PASS。
     默认链路不触发（不播 assistant 时下载真 PASS），但启用 assistant 后会静默假绿。
  2) 报告不实：tests/lane-result.test.mjs 注释写"那条 N/A 被删除，7 → 6"，但
     git show 9c348e3 显示 lane-allowlist.json 只改 1 行（改写 reason），条目仍是 7。
     守卫下限被无理由削弱。
  3) 误导性设计：loadRounds() 强制校验 assistant 非空，但 appendRound() 从不 append
     assistant；"第 2 轮 >= 2000 字"量的是不会被渲染的字段。

改动：
  1) scripts/lib/lane-result.mjs：抽出 classifyCompatCheck(text)，三种前缀
     `⚠ 跳过`→SKIP、`⚠ 未验证`→SKIP、其余→PASS；compatChecksToResults 调用它。
     两种 SKIP 都走允许清单，不引入 NOT_APPLICABLE（N/A 是"不适用"，未验证是
     "该验没验成"）。
  2) tests/lane-result.test.mjs：守卫还原为 >= 7 并改掉错误注释；新增 4 条分类测试
     （跳过→SKIP、未验证→SKIP、普通→PASS、混合三条→SKIP/SKIP/PASS 且 reason 为原文）。
  3) scripts/verify-compat-host.mjs：只改注释（前缀保持 `⚠ 未验证`），说明 lane-result
     会归 SKIP 并强制走允许清单，改前缀必须同步分类规则。断言逻辑与顺序未动。
  4) scripts/fixtures/compat-panel/index.mjs：在 assistant 校验旁加注释说明"只校验
     不 append"的原因，校验本身保留。

探针：compatChecksToResults(['正常检查', '⚠ 跳过 xxx', '⚠ 未验证 xxx'])
输出：PASS   | 正常检查
      SKIP   | ⚠ 跳过 xxx
      SKIP   | ⚠ 未验证 xxx

命令：node --test tests/lane-result.test.mjs
输出：# tests 15 / # pass 15 / # fail 0（原 11 + 新增 4）
命令：npm run test:tools
输出：第一段 # tests 184 / # pass 184 / # fail 0（原 180 + 新增 4）；
      第二段 # tests 212 / # pass 212 / # fail 0
命令：npm run typecheck  输出：通过
命令：npm run gate       输出：TOTAL 540 / 540 PASS / 0 FAIL / 0 SKIP / 4 N/A
命令：npm run gate:host  输出：TOTAL 16 / 16 PASS / 0 FAIL / 0 SKIP / 0 N/A；关键跳过 0
命令：DCU_SEED_ROUNDS=0 npm run gate:host
输出：TOTAL 13 / 13 PASS / 0 FAIL / 0 SKIP / 1 N/A；关键跳过 0

变异验证（全部还原）：
  1) 删 `⚠ 未验证` 分支 → 红，首行：
     not ok 8 - 分类：`⚠ 未验证` 前缀 → SKIP，不静默算 PASS
     `⚠ 未验证` 必须归 SKIP，不能是 PASS
  2) 删 `⚠ 跳过` 分支 → 红，首行：
     not ok 6 - SKIP 命中允许清单 → 转 N/A；未命中 → 阻断
  3) 守卫语义：改 >= 6 时 15/15 全绿（证明是下限不是精确计数）；
     临时删掉 sentinel 条目（7→6）且守卫为 >= 7 → 红，首行：
     not ok 14 - 仓库允许清单条目合法且未过期

边界：未改 lane-allowlist.json、rounds-session.json、gate.mjs、run-compat-host.mjs、
      src/、lib/、dist/、docs/design-language/**、docs/baselines/**、
      host-anchor-contract.ts、AGENTS.md。
未执行项：部署、发布、推送、打 tag。
回滚点：本提交（4.2-fix）。
```

**4.3 验收证据（2026-12-06）**：

```text
交付：scripts/compare-live-captures.mjs 重写读取层与规则层（单文件，未新增 lib）；
      tests/compare-live-captures.test.mjs 3 → 15 条。

归一化：
  items 型    item → { name, found, geom, styles, text, cls }
  headings 型 heading 名 = 小写 → 空白折叠为 - → 截断 40 → 去掉非 [a-z0-9-]；
              归一化后为空（例如全中文标题）时回退为 `heading`；
              重名追加 `#<index>`，原始 text 保留在 rawText 供报告显示；
              styles 由扁平字段组装（fontSize/lineHeight/fontWeight/letterSpacing/color）；
              switches → `switch:<index>`（含 backgroundColor，可行走 styles/geom）；
              buttons  → `button:<index>`，只保留 { text, aria, title }，styles=null、geom=null。
  两类都不满足 → 抛错「既没有 items 也没有 headings 数组」，不静默当空。

环境闸门：
  比较 dpr / viewport / theme / rootFontSize / page；任一不一致 → INVALID_ENVIRONMENT，
  results 必须为空，exit 3，stderr 每行 `[INVALID_ENVIRONMENT] <field>: zcode=<x> dsh=<y>`。
  dpr 硬拒绝豁免（allowDprDiff 直接抛错）；其余豁免必须带非空 reason，并记入
  report.environment.waivers。
  两处按规范原文收紧（避免把"没采到"误判成"不一致"）：
    - page 只比主机 + 路径前缀，title 不作触发条件（headings 型本就没有 title）；
    - rootFontSize 仅在两边都已知时比较，unknown 视为该 schema 表达不了。

能力边界：requires=['styles'|'geometry'|'count']；缺 styles/geom → UNSUPPORTED，
  缺 count 数组 → MISSING。二者都不算 PASS、也不算 DIFF。
  规则用 appliesTo 声明适用 schema：settings-heading 与 button-existence 只对 headings 型
  生效，避免 items 型产出无意义 MISSING。

命令：node --test tests/compare-live-captures.test.mjs
输出：# tests 15 / # pass 15 / # fail 0（原 3 条未改动，仍通过）
命令：npm run test:tools
输出：第一段 # tests 196 / # pass 196 / # fail 0（原 184 + 新增 12）；
      第二段 # tests 212 / # pass 212 / # fail 0
命令：npm run typecheck  输出：通过
命令：npm run gate       输出：TOTAL 540 / 540 PASS / 0 FAIL / 0 SKIP / 4 N/A

A) 同文件自比（zcode-settings.json）→ exit 1（**不是 0**）：
   env 闸通过、0 条 DIFF；唯一非 PASS 是 settings-title MISSING。
   该文件的 items 只有 root/body/foreground/switch/... 共 18 项，**没有 settings-title**，
   plugin-panel 与 plugin-panel-header 的 found 均为 0。MISSING 按设计不是 PASS。
   用 4.3 之前的脚本跑同一条命令，同样 ok:false（settings-title MISSING），故非本步引入。

B) 跨 schema + 跨 viewport（zcode-settings vs zcode-settings-常规-live）→ exit 3：
   stdout 0 字节（无任何 PASS/DIFF）；
   stderr：[INVALID_ENVIRONMENT] viewport: zcode=[1202,800] dsh=[1728,1084]

C) 带 viewport 豁免重跑 B → exit 1（角色全 MISSING，因 headings 型标题名与角色名不对应），
   waivers 记录：[{"field":"viewport","reason":"不同批次采集，viewport 不可比"}]

变异验证（四次，全部还原）：
  1) 删 dpr 比较 → not ok 7 - 4.3-4. dpr 不同 → INVALID_ENVIRONMENT…
  2) UNSUPPORTED 改 PASS → not ok 11 - 4.3-8. 规则要 styles 但条目是 buttons…
  3) INVALID 的 exit 3 改 1 → B 命令 exit 由 3 变 1
  4) 删 waiver reason 校验 → not ok 15 - 4.3-12. 豁免缺 reason…（Missing expected exception）

附带修正（本步发现）：isMain 守卫原用 resolve() 比较，脚本经符号链接路径（如 /tmp →
/private/tmp）调用时会**静默不执行并 exit 0**。已改用 realpathSync 比较。

未执行项：未跑 gate:host——本步只改对比器与测试，不碰宿主、不改隔离夹具、不新增 lane，
          也未把对比器接进 gate（留待 4.4/4.5）。部署、发布、推送、打 tag 未做。
回滚点：本提交（4.3）。
```

**4.3-fix 验收证据（2026-12-06）**：

```text
问题：compareNormalized 的 appliesTo 判定用 .some()，跨 schema 时 headings-only 规则
（settings-heading、button-existence）在 items 那侧产出 MISSING，把"schema 表达不了"
误报成"采集缺失"。

签名变更：compareNormalized 由返回裸数组改为返回 { results, skippedBySchema }。
  同步改动的调用点共 4 处：
    - scripts/compare-live-captures.mjs:compare（legacy，取 .results，保持返回裸数组）
    - scripts/compare-live-captures.mjs:compareCaptures（透传 skippedBySchema）
    - tests/compare-live-captures.test.mjs:4.3-8 与 4.3-9（改解构）
  report 增加 skippedBySchema 字段；CLI 有跳过时在 stdout 打一行
  `· 因 schema 不适用省略 N 条规则：<role>(<schemas>)`，不影响 exit 码、不进 results。

**判定口径与需求原文不同（实测后修正）**：需求写的是
  `rule.appliesTo.every(schema => schemas.includes(schema))`
按字面实现要求"两种 schema 同时出现"才运行，实测会让 items vs items 自比时连
settings-title（appliesTo 含两种）也被跳过，把单 schema 比较的 results 清空，
导致既有 3 条中 2 条红、4.3-6 与 4.3-9 也红。正确写法是量化在 schemas 上：
  `schemas.every(schema => rule.appliesTo.includes(schema))`
即"每一侧的 schema 都在 appliesTo 里"。已按后者实现，并在代码注释里写明两种写法的差别。

新增目录：docs/design-language/golden/captures/.gitkeep（git check-ignore 确认未被忽略）；
golden/README.md 新增「可提交采集目录约定」小节：位置按 <zcode-version>/ 分目录、
为什么必须进仓库（A–E 校验要求 capturePath 存在且 SHA 对上）、为什么不复用
zcode-lab/cdp-capture/design-language、四条内容红线（原始结构/隐私替换/无 PNG/≤512KB）、
与 .gitignore 的关系（不改现有条目）。

命令：node --test tests/compare-live-captures.test.mjs
输出：# tests 18 / # pass 18 / # fail 0（原 15 全过 + 新增 3）
命令：npm run test:tools
输出：第一段 # tests 199 / # pass 199 / # fail 0（原 196 + 3）；第二段 212/212
命令：npm run typecheck  输出：通过
命令：npm run gate       输出：TOTAL 540 / 540 PASS / 0 FAIL / 0 SKIP / 4 N/A

A) 同文件自比 → exit 1
   stdout 首行：· 因 schema 不适用省略 2 条规则：settings-heading(items)、button-existence(items)
   states: settings-title:MISSING | foreground:PASS | switch-default:PASS
B) 跨 schema + 跨 viewport → exit 3，stdout 0 字节
   [INVALID_ENVIRONMENT] viewport: zcode=[1202,800] dsh=[1728,1084]
C) 带 viewport 豁免 → exit 1
   stdout 首行：· 因 schema 不适用省略 2 条规则：settings-heading(items|headings)、button-existence(items|headings)
   states: settings-title:MISSING | foreground:MISSING | switch-default:MISSING（由 5 条降到 3 条）
   skippedBySchema 长度 2；waivers: [{"field":"viewport","reason":"不同批次采集，viewport 不可比"}]

变异验证（三次，全部还原）：
  1) every 改回 some → not ok 16 - 4.3-13. items vs headings：headings-only 规则被跳过…
     （仅 13 红；items vs items 下两种量词都跳过 headings-only 规则，故 15 不红）
  2) skippedBySchema 改模块级并移出返回值 → not ok 16 / 17 / 18 三条红
  3) 跳过时不 continue（跳过的规则也进 results）→ not ok 4 / 16 / 18 红

注意：stdout 现在是「提示行 + JSON」，机器消费请用 --out 写文件，或跳过首行再解析。
未执行项：未跑 gate:host——本步只改对比器与测试、新建空目录占位，不碰宿主。
          部署、发布、推送、打 tag 未做。
回滚点：本提交（4.3-fix）。
```

**4.4 验收证据（2026-12-06，单页面版）**：

```text
范围：只采 1 个页面（components.settingsTitle），走通 采集→写样本→索引→校验 全链路；
      样本停在 candidate，未批准；未采第 2/3 个页面。

采集前状态：ZCode 停在会话视图（h2.text-ui-settings-title 命中 0），宽度 1202x800。
  用户授权后手动切到设置页「外观」；宽度由本步用 CDP Runtime.evaluate 调
  window.resizeTo(1280,800) 调整（只改窗口几何，未 reload、未改页面状态、未重启 ZCode）。
  过程记录：System Events / 应用级 AppleScript 均返回 权限违例 -10004；
  Browser.setWindowBounds 返回 'Browser.getWindowForTarget' wasn't found（该构建裁掉 Browser 域）。

采集命令：node scripts/zcode-live-capture.mjs --port 9224 --preset zcode \
  --out docs/design-language/golden/captures/4.1.2 --label settings-title-light-1280 --no-shot
输出：✓ .../captures/4.1.2/settings-title-light-1280.json ｜ 17 项 ｜ 采到 12 项
采集环境：viewport [1280,800] / dpr 2 / htmlClass theme-zai-light … / bodyDark false
settings-title：found=1，geom {x:350.5,y:53,w:59.2,h:36}，cls
  "text-ui-settings-title font-semibold tracking-tight text-foreground lg:text-ui-settings-title-lg"，
  text "外观"；styles 22 项中 fontSize 30px / lineHeight 36px / fontWeight 600 /
  letterSpacing -0.75px / color #171717。
哈希：fileSha256 12abe204dabee2234582db02b15c64a6c01438557c709e2640ed4fe1c946c8c8；
      itemSha256 feba93f796fbd93d24e9683f00b9ca7220df8116fbf2f3eeac771c00eb9bda7b。

样本：docs/design-language/golden/samples/settings-page-default-light-1280-dpr2-wide-r1.json
sampleId 由 goldenIdPrefix 实算：component=settings-page / state=default / theme=light /
  viewport[0]=1280 / dpr2 / variant 非 theme 值 ['wide'] → 
  settings-page-default-light-1280-dpr2-wide-r1
  （需求里写的 ...-dpr2-r1 少了 -wide；layout=wide 是 variant 值，必须进前缀。
   文件名与 sampleId 保持一致，便于对照。）
component=settings-page，state=default，variant {theme:light, layout:wide}（wide 取自
  components.json settings-page variants 的允许值）。

基线对照（docs/baselines/zcode-4.1.2.json components.settingsTitle.computed）：
  fontSize 30px = 30 ✔ ｜ lineHeight 36px = 36 ✔ ｜ fontWeight 600 = 600 ✔
  letterSpacing -0.75px = -0.75 ✔ ｜ geom h 36 = 36 ✔
  基线 liveViewport 是 [1728,1084]；本步在 1280 宽采集仍得 30px，因为
  lg 档断点是 ≥1024px（consumedBy 写明 @media ≥1024px 消费 lg 令牌），
  1280 ≥ 1024 命中 lg 档，不是 base14Px 的 24px 档。
颜色格式：基线记 oklch(0.205 0 0)，采集器经 canvas 归一化为 #171717，同一颜色的不同表示；
  样本 props 按 4.1 的 E 检查照抄归一化值，未写 oklch、未改采集结果。

命令：node scripts/generate-golden-index.mjs        输出：✓ 已写入 1 样本
命令：node scripts/generate-golden-index.mjs --check 输出：✓ 1 样本与 index.json 逐字节一致
命令：node scripts/verify-golden-samples.mjs
输出：✓ golden：1 样本（approved 0 / candidate 1 / rejected 0 / superseded 0 / revoked 0），
      角色覆盖 1/84，截图 committed 0 / local-only 0 / none 1 / unverified 0；exit 0
      —— 4.1 的 A–E 检查首次在真实数据上跑通，未报错，未改校验器。
命令：node --test tests/golden-samples.test.mjs  输出：# tests 28 / # pass 28 / # fail 0
命令：npm run test:tools  输出：第一段 199/199、第二段 212/212，# fail 0、# skipped 0
命令：npm run typecheck   输出：通过
命令：npm run gate        输出：TOTAL 540 / 540 PASS / 0 FAIL / 0 SKIP / 4 N/A
命令：node scripts/verify-doc-governance.mjs  输出：✓ 8 文件 / 85 本地链接 / exit 0

采集文件合规：无 /Users/ 绝对路径（grep 计数 0），16 KB < 512 KB，无 PNG。
附带观察：items 里 table/td/th 的 text 字段含 60 字截断的会话片段（本仓库自己的验收表），
  不含用户名/密钥/绝对路径；按 README 红线属合规，但如果后续希望采集只含目标角色，
  可在 4.5 用更窄的 --selectors 采集。

未执行项：未批准样本（status=candidate，approve 是人工动作）；未采第 2/3 个页面；
  未跑 gate:host（本步只读采集 + 写样本，未改宿主链路、未改隔离夹具）；
  部署、发布、推送、打 tag 未做。
回滚点：本提交（4.4 单页面版）。
```

**4.4-S 验收证据（2026-12-06，补截图，不改批准状态）**：

```text
前置：lsof 确认 ZCode（PID 96806）仍监听 9224；应用版本 4.1.2；
  /Applications/ZCode.app/Contents/Resources/app.asar 的 SHA-256
  = 272b576b6ae86aec7a2e3cb9cef55ebc9f629e8f62a24b6d00334cf2c5e7e627
  与 docs/baseline.json approved.asarSha 完全一致 → 未升级，可继续。
页面：titleHit=1、text "外观"、rect {350.5,53,59.164,36}、inViewport=true、
  display/visibility/opacity 正常、elementFromPoint 命中自身 → 设置页真实可见
  （不是残留在 DOM 里的隐藏节点）。
  viewport [1280,800] / dpr 2 / htmlClass 含 theme-zai-light。

截图：zcode-lab/golden-shots/settings-title-light-1280.png（267154 字节）
  SHA-256 = 36b0427e38d10077866f7a99f53ffa17704ccc608f3a0d2b4e82135fe054cc9d
一致性核对（本次探针 vs 已提交采集）：
  geom 完全相同 {"x":350.5,"y":53,"w":59.2,"h":36}；viewport/dpr/htmlClass 相同；
  fontSize 30px、color #171717 等 5 项 props 逐项相同。

样本改动仅两个字段：screenshot（none → local-only，含 path/sha256/1280x800）与
  notes（末尾追加一句，原文未删）。status 保持 candidate，未写 approvals/，
  未改 props / geometry / itemSha256 / source.*，采集文件未动。
截图副产品的 JSON 已删除（只留 PNG），避免与已提交采集混淆。

命令：node scripts/generate-golden-index.mjs        输出：✓ 已写入 1 样本
命令：node scripts/generate-golden-index.mjs --check 输出：✓ 逐字节一致；exit 0
命令：node scripts/verify-golden-samples.mjs
输出：✓ golden：1 样本（approved 0 / candidate 1 / rejected 0 / superseded 0 / revoked 0），
      角色覆盖 1/84，截图 committed 0 / local-only 1 / none 0 / unverified 0；exit 0

变异（两条，均已还原）：
  V1 把 PNG 改名 → unverified 0 → 1，local-only 仍 1，仍 exit 0（宽松行为符合设计）
  V2 把 screenshot.sha256 改一位 → 仍 exit 0、unverified 0（观察项）
     源码确认原因：scripts/verify-golden-samples.mjs:321-324 的 local-only 分支只做
       screenshots.localOnly += 1 与 exists(screenshot.path) 存在性检查，
      **不比对 sha256**。这是 4.1 设计的已知边界：PNG 不入库，内容 SHA 只在
      committed 策略下才有意义。若要收紧，需另开一步改校验器（本步明确不改）。

命令：node --test tests/golden-samples.test.mjs  输出：# tests 28 / # pass 28 / # fail 0
命令：npm run test:tools  输出：199/199 与 212/212，# fail 0、# skipped 0
命令：npm run typecheck   输出：通过
命令：npm run gate        输出：TOTAL 540 / 540 PASS / 0 FAIL / 0 SKIP / 4 N/A

已知遗留（本步未做，非本步范围）：
  gate 仍无 golden lane（gate.mjs 的显式清单里没有 verify-golden-samples.mjs），
  因此样本改动不会被 npm run gate 拦住——实测把 props.fontSize 改成 31px 后
  gate 仍 540/540 全绿。本步只补截图，未接 lane（那是 4.4-A0 的范围）。
  PNG 只在本机 zcode-lab/，换机器或清理后会变 unverified（设计如此）。

未执行项：未批准（status 仍 candidate）、未写 approvals/、未做 4.4-A0、
  部署、发布、推送、打 tag 未做。
回滚点：本提交（4.4-S）。
```

**4.4-A0 验收证据（2026-12-06，golden 接入 gate）**：

```text
(1) 修 notes 自相矛盾：样本 notes 由「追加式」改写为一段自洽文本，删除
    「本步未截图（--no-shot），故 screenshot.policy=none」整句（与
    policy=local-only 直接冲突），保留四条仍为真的信息（首样本/candidate、
    1280x800·dpr2·浅色·设置页「外观」、oklch vs #171717 同色不同表示、
    截图 local-only 且 SHA 已钉）。JSON diff 只有 notes 一行。
    期间一次失误已修正：先用 json.dump 整形导致 viewport 数组被拆成多行，
    超出了「只改 notes」的范围；已 git checkout 复原，改用纯文本替换，
    最终 diff 仅 notes 一行。

(2) 接 gate：
  scripts/lib/lane-result.mjs  LANES 在 doc-governance 与 gate-host 之间
    插入 golden: { label: '黄金样本', critical: true }（Object.freeze 未变）。
  scripts/gate.mjs  步骤编号 11 → 12（11 处 /11 全部替换，替换后计数 0）；
    在「10/12 偏离登记」块之后、「文档治理」之前插入 11/12 黄金样本段，
    两条检查：verify-golden-samples、generate-golden-index --check；
    文档治理改为 12/12。LAYOUT 数组未动，未删任何现有 lane。
  package.json  test:tools 末尾追加 && node scripts/verify-golden-samples.mjs
    && node scripts/generate-golden-index.mjs --check。
  tests/gate-selftest.test.mjs  217 行断言 /== 1\/11/ → /== 1\/12/。

验证输出：
  npm run gate  → 步骤 1/12 … 12/12 连续；golden lane 2 执行 / 2 PASS / 0 FAIL；
    TOTAL 542 / 542 PASS / 0 FAIL / 0 SKIP / 4 N/A；关键跳过 0；exit 0
  npm run test:tools → 第一段 199/199、第二段 212/212，0 fail 0 skip（脚本校验不计入
    # tests，故仍是 199 而非 199+N）
  npm run typecheck → 通过
  node --test tests/gate-selftest.test.mjs → 10/10
  node --test tests/golden-samples.test.mjs → 28/28
  node scripts/verify-doc-governance.mjs → exit 0

空样本目录（CI 干净检出）：
  node scripts/verify-golden-samples.mjs --repo /tmp/dcu-empty-golden
  → · golden：0 samples（4.1 只交付机器；真实样本由 4.4 活体采集补齐）
  → exit 0
  证明 sampleFiles 为空时不红，test:tools 追加的两条命令在 CI 上安全。

变异验证（四条，全部在真实目录上做，均以 git status 确认改动落到
  docs/design-language/golden/ 下，全部还原）：
  M1 样本 roles[0].props.fontSize "30px" → "31px"
     golden lane 2 执行 / 0 PASS / 2 FAIL；gate exit 1
     FAIL  verify-golden-samples  (0.1s)
           ✗ golden：1 项失败
             · …r1.json：roles[0].props.fontSize 与采集证据不一致（样本 "31px"，采集 "30px"）
  M2 采集文件 text "外观" → "外观X"（样本不动）
     golden 2 / 1 PASS / 1 FAIL；gate exit 1
     FAIL  verify-golden-samples  (0.1s)
           ✗ golden：1 项失败
             · …r1.json：证据文件 SHA-256 不匹配（期望 12abe204dabe…，实测 91ab53e45e98…）
  M3 删采集文件
     golden 2 / 1 PASS / 1 FAIL；gate exit 1
     FAIL  verify-golden-samples  (0.2s)
           ✗ golden：1 项失败
             · …r1.json：source.capturePath 指向的证据文件不存在（…/captures/4.1.2/settings-title-light-1280.json）
  M4 样本 status=candidate → approved + 加 approvalId（不写审批记录）
     golden 2 / 0 PASS / 2 FAIL（两条都红：索引 SHA 随样本变，--check 也 FAIL）
     FAIL  verify-golden-samples  (0.1s)
           ✗ golden：1 项失败
             · …r1.json：approved 样本缺少审批记录条目（settings-page-default-light-1280-dpr2-wide-r1）
     FAIL  generate-golden-index --check  (0.0s)

残留缺口（本步不修，如实记录）：
  .github/workflows/ci.yml 里仍无 golden 检查，CI 远端 BLOCKED 无法验证，
  故本步未改 CI。当前保护只在本机/可跑 gate 的环境生效。
  另外 test:tools 追加的两条命令跑在仓库真实目录上：干净检出（0 样本）exit 0，
  但只要样本存在且被改坏，test:tools 就会红——这正是 4.4-A0 想要的效果。

未执行项：未批准样本（status 仍 candidate）、未写 approvals/、未做 4.5、
  部署、发布、推送、打 tag 未做。
回滚点：本提交（4.4-A0）。
```

**4.4-A 验收证据（2026-12-06，人工批准首个黄金样本）**：

```text
授权：approvedBy = jungenius-stack（用户本人 2026-12-06 批准）；
  approvalId = user-approved-2026-12-06-golden-settings-title。

样本 diff 只有三处（git diff 已确认无第四处）：
  status: candidate → approved
  + 新增 approvalId 一行
  notes: "status=candidate，等待人工批准。" → "status=approved（2026-12-06 用户批准）。"
  props / geometry / itemSha256 / source.* / screenshot.* 均未动。

三方 SHA（均用 shasum -a 256 实算，未用样本内已有值顶替）：
  样本     64bacf457ec24613be8411980e11b20b651b696a7e83acbaefe3e0f0bc3fc486
  index    3263bc1d2820938e7ff5114d25b814bd2635bd7b0f3d17efec8c4b10eb7d2edc
  采集     12abe204dabee2234582db02b15c64a6c01438557c709e2640ed4fe1c946c8c8
  采集文件 SHA 与批准前完全相同 → 采集文件未被改动，样本内 captureSha256 仍成立。
  asarSha256 由 node -e 从 docs/baseline.json 读出：272b576b…e627。

新增 docs/design-language/golden/approvals/2026-12-06.json：
  entries[0] 钉样本 SHA，indexSha256 钉索引 SHA，zcode 段钉 4.1.2 + asarSha。
  顺序严格为「改样本 → 重生成索引 → 算 SHA → 写记录」；README 第 91 行的顺序描述
  与实现不一致（有歧义），本步按校验器实现为准，未改 README（另记债）。

命令：node scripts/verify-golden-samples.mjs
输出：✓ golden：1 样本（approved 1 / candidate 0 / rejected 0 / superseded 0 / revoked 0），
      角色覆盖 1/84，截图 committed 0 / local-only 1 / none 0 / unverified 0；exit 0
命令：node scripts/generate-golden-index.mjs --check  输出：✓ 逐字节一致；exit 0
命令：npm run gate   输出：golden 2 / 2 PASS / 0 FAIL；TOTAL 542 / 542；0 FAIL 0 SKIP 4 N/A
命令：npm run test:tools  输出：199/199 与 212/212，# fail 0、# skipped 0
命令：npm run typecheck   输出：通过
命令：node --test tests/golden-samples.test.mjs  输出：# tests 28 / # pass 28 / # fail 0

变异验证（四条，全部在真实目录，均以 git status 确认改动落在
  docs/design-language/golden/ 下，全部还原）：
  P1 已批准样本 props.fontSize 30px → 31px
     golden 2 / 0 PASS / 2 FAIL；gate exit 1
     ✗ golden：2 项失败
       · …r1.json：roles[0].props.fontSize 与采集证据不一致（样本 "31px"，采集 "30px"）
       · …r1.json：样本 SHA 与审批记录不匹配（样本 345628163da9…，审批 64bacf457ec2…）
     两条同时触发（props 与 SHA 都变），且 --check 也 FAIL（索引 SHA 随样本变）。
  P2 删 approvals/2026-12-06.json
     golden 2 / 1 PASS / 1 FAIL；gate exit 1
     ✗ golden：1 项失败
       · …r1.json：approved 样本缺少审批记录条目（settings-page-default-light-1280-dpr2-wide-r1）
  P3 审批记录 indexSha256 末位 c → 0
     golden 2 / 1 PASS / 1 FAIL；gate exit 1
     ✗ golden：1 项失败
       · approvals/2026-12-06.json：indexSha256 与当前 index.json 的 SHA 不一致——审批后又改过索引或样本集合
  P4 审批记录 entries[0].sha256 末位 6 → 0（样本不动）
     golden 2 / 1 PASS / 1 FAIL；gate exit 1
     ✗ golden：1 项失败
       · …r1.json：样本 SHA 与审批记录不匹配（样本 64bacf457ec2…，审批 64bacf457ec2…）
     注意：该报错把两个 SHA 都截断到 12 位，而差异在最后一位，所以两串看起来相同。
     结论正确（确实不匹配），但文案对定位不友好——登记为观察项，本步不改校验器。

四条还原后：git status 仅剩本步正当改动；verify 重新 exit 0 且 approved 1。

未执行项：未做 4.5；部署、发布、推送、打 tag 未做。
回滚点：本提交（4.4-A）。
```

**4.4-S 截图补全验收证据（2026-12-06）**：

```text
交付：样本 screenshot 由 policy=none 改为 local-only，钉入 PNG SHA-256
      （267154 字节 / 1280x800 / 36b0427e38d1…）；notes 同步改写（原文保留）。
      截图存 zcode-lab/golden-shots/（gitignored，PNG 不入库）。
命令：node scripts/verify-golden-samples.mjs
输出：✓ golden：1 样本（…截图 committed 0 / local-only 1 / none 0 / unverified 0）；exit 0
事前置条件：asar SHA 与基线一致（未升级）；设置页真实可见（inViewport、
      elementFromPoint 命中自身，非隐藏残留）；geom 与已提交采集完全相同。
变异：
  V1 把 PNG 改名 → unverified 0→1，仍 exit 0（local-only 只查存在性，设计如此）
  V2 改 screenshot.sha256 一位 → 仍 exit 0；读源码确认 local-only 分支只 exists()、
     不比对 sha256（4.1 已知边界：PNG 不入库，内容 SHA 仅在 committed 策略下有约束力）
未执行项：未批准（status 仍 candidate）、部署/发布/推送/tag 未做。
回滚点：本提交（4.4-S）。
```

**4.4-A0 接入 gate 验收证据（2026-12-06）**：

```text
缺陷（实测）：真实 golden 数据零自动保护。改真实样本 props.fontSize 为 31px 后
      verify exit 1，但 gate 仍 540/540 全绿——校验器只保护了 tests/fixtures/ 的夹具。
交付：scripts/lib/lane-result.mjs 的 LANES 新增 golden lane（critical）；
      scripts/gate.mjs 步骤编号 /11 → /12（11 处），新增「11/12 黄金样本」两条检查；
      package.json 的 test:tools 末尾追加 verify-golden-samples 与 index --check；
      tests/gate-selftest.test.mjs 的 1/11 断言改 1/12。
命令：npm run gate
输出：TOTAL 540 → 542；golden lane 2/2 PASS；0 FAIL / 0 SKIP / 4 N/A
空目录证明：--repo 指向只含 model/components/baseline/deviations/schema + 空 samples
      的临时副本 → 「· golden：0 samples」exit 0；干净检出不会因新增 lane 变红。
变异（M1–M4，全部打在真实目录，git status 确认改动落在 docs/design-language/golden/）：
  M1 样本 props.fontSize 30px→31px → golden 2/0/2 FAIL
     ✗ golden：1 项失败 · roles[0].props.fontSize 与采集证据不一致（样本 "31px"，采集 "30px"）
  M2 改采集文件一字符 → golden 2/1/1 FAIL
     ✗ 证据文件 SHA-256 不匹配（期望 12abe204dabe…，实测 91ab53e45e98…）
  M3 删采集文件 → golden 2/1/1 FAIL
     ✗ source.capturePath 指向的证据文件不存在
  M4 status=approved + approvalId 但不写审批记录 → golden 2/0/2 FAIL（两条同时红）
     ✗ approved 样本缺少审批记录条目
四条均还原。
操作失误（已自行修正并报告）：首次改 notes 用 json.dump，把 viewport 数组重排成多行，
      超出「只改 notes」约束；git diff 发现后 checkout 复原，改用纯文本替换。
未执行项：CI（.github/workflows/ci.yml）未改——但 CI 跑 gate.mjs 与 test:tools，
      两者都已含 golden 检查，故 CI 覆盖实际已具备；缺口是 CI 远端 BLOCKED 从未跑过。
回滚点：本提交（4.4-A0）。
```

**4.4-A 人工批准验收证据（2026-12-06）**：

```text
批准：approvedBy=jungenius-stack；approvalId=user-approved-2026-12-06-golden-settings-title；
      审批记录 docs/design-language/golden/approvals/2026-12-06.json。
顺序：改样本 status/approvalId/notes → 重生成索引 → 算三方 SHA → 写审批记录
      （README 第 91 行写的「先写记录后改 status」与实现冲突，以校验器为准，登记文档债）。
三方 SHA（命令实算）：
  样本     64bacf457ec24613be8411980e11b20b651b696a7e83acbaefe3e0f0bc3fc486
  index    3263bc1d2820938e7ff5114d25b814bd2635bd7b0f3d17efec8c4b10eb7d2edc
  采集     12abe204dabee2234582db02b15c64a6c01438557c709e2640ed4fe1c946c8c8（未变）
命令：node scripts/verify-golden-samples.mjs
输出：✓ golden：1 样本（approved 1 / candidate 0 / …）角色覆盖 1/84；exit 0
命令：npm run gate → golden 2/2 PASS；TOTAL 542
变异：
  P1 改已批准样本 fontSize 30→31px → golden 2/0/2 FAIL（props 不一致 + 样本 SHA 不匹配）
  P2 删审批记录 → golden 2/1/1 FAIL（approved 样本缺少审批记录条目）
  P3 改审批记录 indexSha256 末位 → FAIL（indexSha256 与当前 index.json 不一致）
  P4 改 entries[0].sha256 末位 → FAIL（样本 SHA 与审批记录不匹配）
  观察项：P4 报错把两个 SHA 都截断到 12 位，差异在最后一位，两串打印相同；
    判定正确但文案不利于定位，本步不改校验器。
样本 diff：恰好三处（status / approvalId / notes 一句），props/geometry/itemSha256/
      source.*/screenshot.* 零改动；viewport 数组未被重排。
未执行项：4.5 未做；部署/发布/推送/tag 未做。
回滚点：本提交（4.4-A）。
```

**4.5 活体规则门禁（部分完成，2026-12-06）**：

```text
范围：4.5 原定「活体规则 2 → P0 扩展」。实际完成 2/5 条可接规则；另 3 条各有真实阻碍。

一、开关圆角真 bug（活体对比首次发现并修复）
现象：DSH 设置页开关是圆角矩形（8px），ZCode 是胶囊形（全圆）。
根因：src/client/settings-page-styles.ts 第 133 行
      `.dcu-settings-row button{border-radius:var(--dsw-radius-lg)}`（特异性 0,1,1）
      压过 `.dcu-settings-switch{...border-radius:999px}`（0,1,0）。
排查证据：187 个样式表可读、0 个被禁；插件 CSS 在第 182 个 style 标签顶层存在、
      无 @media/@layer 包裹；getComputedStyle 仍返回 8px；cloneNode 去掉 class 后
      仍 8px → 证明由更高特异性规则覆盖，不是样式表未加载。
修复：改为 `.dcu-settings-row button:not(.dcu-settings-switch)`（5dc8ff8）。
验证：DSH 重启后实测 .dcu-settings-switch borderTopLeftRadius 由 8px → 999px。
部署：user-approved-2026-12-06-4.5-switch-radius-fix，24 文件，指纹 daaa536c…，
      备份 dsh-zcode-ui.bak-2026-12-06T15-00-04-631Z。

二、对比器两处修正（3e28925）
1) page 检查新增 --page-anchor：跨应用 URL 必然不同（ZCode file://…app.asar/…/index.html
   vs DSH dsh-app://app/），按 host+path 判等会让任何 ZCode↔DSH 对比恒报
   INVALID_ENVIRONMENT。改为按「页面锚点是否命中」判定；支持两侧不同名
   （--page-anchor "zcode=settings-title dsh=settings-heading"）。
2) switch-default 规则停比 fontSize/lineHeight/color：开关是空文本 [role=switch]
   按钮（实测 innerText === ""），三项均为继承值，非开关规格；实测 DSH 13px/#000000
   vs ZCode 14px/#171717 的"差异"全部源自此误判。改为比 backgroundColor /
   borderTopLeftRadius / paddingTop + geometry。
3) 新增 --only <roles> 分批接入。

三、新增门禁 scripts/verify-live-rules.mjs 并接入 gate 的 golden lane
live-rules 1 → 2 条：
  settings-title  PASS（fontSize 30px / lineHeight 36px / fontWeight 600 /
                        letterSpacing -0.75px / color #171717 / geom.h 36 六项全等）
  switch-default  PASS（尺寸 32×18 / padding 1px / 背景 #000000 一致；
                        圆角按全圆语义等价）

四、styleValuesEquivalent（84a5b6d）
圆角"全圆"两侧写法不同：ZCode（Tailwind rounded-full）编译成 1.67772e+07px，
DSH 插件写 999px，渲染结果相同。判据「半径 × 2 ≥ 元素高度」，两侧都须达到全圆。
不做通用数值容差（会吞掉 30px vs 31px 类真差异），不按属性名白名单忽略。

命令：node scripts/verify-live-rules.mjs
输出：✓ live-rules：2/2 条通过（settings-title:PASS switch-default:PASS）；exit 0
命令：npm run gate
输出：golden lane 3/3 PASS；TOTAL 543；0 FAIL / 0 SKIP / 4 N/A
变异：
  A 改 DSH 采集 settings-heading fontSize 30→28px → settings-title DIFF、gate exit 1
  B 改 switch backgroundColor → switch-default DIFF（#000000 vs #ff0000）
  C 改 switch geom 32×18→36×20 → switch-default DIFF（w/h）
  均已还原。

五、未接入的 3 条及原因（不为凑数接入）
  foreground           两侧选择器语义不同：ZCode `.text-foreground` 命中 238 个元素，
                       DSH `.dcu-settings-page` 是页面容器命中 1 个。拿"238 个里的第一个"
                       与"整个页面容器"比颜色，接了是假绿。
  settings-heading     只适用 headings 型采集；当前 DSH 采的是 items 型。
  button-existence     同上。二者需改用 headings 型预设重采才能接入。

未执行项：4.4 剩余 9 个 P0 页面/状态未采（需 ZCode + DSH 逐页采集）；
          部署/发布/推送/tag 未做。
回滚点：5dc8ff8（样式）、3e28925（对比器+门禁）、84a5b6d（switch 规则）。
```

**文档债清理（2026-12-06，同日）**：

```text
1. AGENTS.md 的 tests 计数：135 → 185。旧值漏算了 43 个 *.test.mjs。
   实测构成：103 ts（59 spec + 42 assert + 2 工具）+ 72 mjs（43 test + 27 assert + 2 工具）
   + 10 子目录（helpers 2 + fixtures 8）= 185。
   同文件「git ls-files 391 个」→ 544（实测）。
2. docs/design-language/README.md 偏离条数：39 → 42，并同步分类明细
   （deviation 13 / scope-exclusion 8 / verification-gap 10 / aligned-reference 11；
    active 23 / monitoring 8 / resolved 11）。
验证：typecheck 通过；doc-governance exit 0；docs-baseline 26 条规则全过（exit 0）。
```

## 阶段 5：消费角色级升级 diff

- [ ] 5.1 完整上游指纹
- [ ] 5.2 角色解析图
- [ ] 5.3 角色级 diff
- [ ] 5.4 噪声比
- [ ] 5.5 批准门禁

**验收证据**：

```text
三类升级样本结果：
噪声比：
未执行项：
回滚点：
```

## 阶段 6：适配器退役与运行加固

- [ ] 6.1 选择器解析
- [ ] 6.2 锚点治理
- [ ] 6.3 运行时契约
- [ ] 6.4 适配器退役
- [ ] 6.5 性能 lane
- [ ] 6.6 可访问性与跨平台

**验收证据**：

```text
命令：
性能样本与波动：
平台矩阵：
未执行项：
回滚点：
```

## 发布闸门

- [ ] 版本与双 CHANGELOG 更新
- [ ] 全量 gate / gate:host / 黄金 / diff / 性能通过
- [ ] 回滚 runbook 与上一 tarball 就绪
- [ ] 用户批准部署
- [ ] 用户批准打 tag / 发布
- [ ] 删除版本账未发布例外

## 阻塞记录

```text
日期：
阻塞点：
已尝试：
证据：
需要用户决定：
可选方案与代价：
```

## 偏离与债务

```text
D-ID：
新增适配器：
owner：
fallback：
retireWhen：
reviewBy：
```
