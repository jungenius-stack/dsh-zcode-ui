# 执行进度

> 执行者：WorkBuddy AI（小克）
> 开始日期：2026-12-03
> 当前阶段：**6.2 锚点治理进行中**；1–5 已完成（见下方状态表），6.1 已完成，6.3–6.6 未开始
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

> **阶段 1–3 已归档**：[09-PROGRESS-ARCHIVE-1.md](09-PROGRESS-ARCHIVE-1.md)
> **阶段 4–5 已归档**：[09-PROGRESS-ARCHIVE-2.md](09-PROGRESS-ARCHIVE-2.md)
> 拆分于 2026-12-07，原因：原文件 137KB，每次会话固定读取约 5 万 token，成本过高。
> 主文件现约 4KB，只保留状态表、进行中的阶段 6 与当前状态。

## 阶段 4 / 5 状态校准（2026-12-07）

> **背景**：`phases/phase-4.md` 与 `phase-5.md` 的清单此前 **0 勾选**，而主文件头部写「阶段 1–5 完成」——
> 两者矛盾。本次按**提交线与仓库实物**逐项核对，结果如下。核对口径：只认能被第三方复跑的
> 证据（脚本、测试、库内文件），不认提交信息里的自述。

### 阶段 4

| 任务 | 状态 | 依据 |
|---|---|---|
| 4.1 黄金样本 schema | **DONE** | `golden/schema.json` 的 required 覆盖角色/组件/状态/环境/来源/截图/优先级；`status` 枚举五态（candidate/approved/rejected/superseded/revoked）；`verify-golden-samples.mjs` 强制 approved 必须有 `approvals/*.json` 里 sampleId + sha256 匹配的条目、`approvedBy`/`approvedAt` 必填 |
| 4.2 建 10 个 P0 黄金页面/状态 | **部分完成（1/10）** | 库内只有 1 个 approved 样本 `settings-page-default-light-1280-dpr2-wide-r1`。其余 P0 页面走的是「活体规则」而非黄金样本，见 4.5 |
| 4.3 双 schema + 环境一致性 | **DONE** | `compare-live-captures.mjs` 同时支持 `items` 与 `headings/switches/buttons`；退出码 3 = `INVALID_ENVIRONMENT`，与 PASS/DIFF 分开 |
| 4.4 接入 gate:host | **DONE** | `verify-compat-host.mjs` 有 `DCU_SEED_ROUNDS=1` 的确定性轮次，断言刻度数 = 夹具轮数；测试报送 `⚠ 跳过` 而非静默放过 |
| 4.5 扩展活体规则 | **完成 5/6 个 P0 页面** | `verify-live-rules.mjs` 的 `LIVE_RULES` 当前 6 条（设置标题、开关、输入区、用户气泡、轮次刻度、工具菜单）。**侧栏不作为黄金样本**，理由已落 `golden/sidebar-investigation-2026-12-07.json`：两侧会话项结构不对等（ZCode `[data-project-sidebar-panel]` vs DSH `role=treeitem`）、ZCode 标题有隐私风险、背景差异根因是第三方玻璃插件未启用 |

**4.2 与 4.5 的口径冲突**：原计划「10 个 P0 黄金页面」被实际执行成了「6 个活体规则 + 1 个黄金样本」。
两种证明方式不等价（黄金样本比截图+计算样式，活体规则只比指定角色的指定属性）。需要用户裁决：
是补足黄金样本数量，还是把验收口径改成「活体规则覆盖 P0 页面」。

### 阶段 5

| 任务 | 状态 | 依据 |
|---|---|---|
| 5.1 完整上游指纹 | **DONE** | `role-diff.mjs` 支持 `--asar` / `--plist` / `DCU_ZCODE_ASAR` 环境变量；路径缺失返回退出码 3 NOT_APPLICABLE 并明写「不猜、不伪装通过」；`verify-asar-freshness.mjs` 校验 asar SHA 与版本 |
| 5.2 角色解析图 | **DONE** | `role-diff.mjs` 从原始变量解析到语义角色，未映射的进 `unresolved` |
| 5.3 角色级 diff | **DONE** | 输出 added / changed / deprecated / unresolved 四类 |
| 5.4 噪声比 | **DONE** | `stats.noiseRatio = rawVariablesChanged / rolesChanged`，角色 0 变化时为 `null` 而非伪造数值 |
| 5.5 批准门禁 | **DONE** | `role-diff` 以**非关键 lane** 接入 gate（`4222ab4`）；观测变化不自动写 approved 基线 |

> 阶段 5 的 6 条验收全部落在上面这些脚本里，可由 `npm run gate` 的 `role-diff` lane 复跑。

## 阶段 6：适配器退役与运行加固

- [x] 6.1 选择器解析 — **DONE**（`f97e4b2`：正则改词法解析，剥注释、还原转义引号；锚点 78 → 76）
- [x] 6.2 锚点治理 — **DONE（2026-12-07）**
  - 新增 `docs/design-language/anchor-governance.json`：73 条账本，每条带
    `id / classification / owner / fallback / retireWhen / reviewBy / consumedBy / components / why`。
  - 新增 `scripts/anchor-governance.mjs`：从 `host-anchor-contract.ts` + 源码 + `components.json` 重建；
    `--write` 生成，默认校验（集合一致、字段合法、reviewBy 未过期）。
  - 分类实测：**hard-check 10 / warning 51 / reference 12**。
  - 可信度分档：fallback **71 条从源提取 / 2 条推断 / 0 条未知**；owner **0 条已知**
    （node_modules 只有 0.2.0-rc.2 的 `eGxaPq_`，活体 0.2.1-rc.2 的哈希无法归属——记 unknown 并写原因，不猜）。
  - 新增 `tests/anchor-governance.assert.ts` + gate 的 `anchor-governance` lane。
  - 双向验证：新增未治理锚点 → 红（`锚点在契约里但没有治理条目`）；登记但源码无引用 → 红（`找不到使用点`）。
  - **owner 已补（同日后续）**：新增 `scripts/extract-host-packages.mjs`，从本机 DSH 的 `app.asar`
    解出活体 0.2.1-rc.2 的 54 个宿主 UI 包到临时目录（**不动仓库 node_modules / package.json**），
    再用 `--host-root` 喂给生成器。结果：**哈希归属 29 条 / 裸块名线索 14 条 / 无法归属 30 条**。
    一键入口 `npm run anchors:rebuild`（解活体包 → 算归属 → 重建 → 校验；解不出来时降级并告警，
    `--strict` 下失败）。
  - 裸块名（`titleCluster`、`themeCube`）即使只在某一个活体包里出现也不算归属：块名不携带所属模块
    信息，换构建就可能换包。账本用 `owner.basis: weak` 标成线索，`source` 仍是 unknown。
  - 仍未完成：30 条无法归属的里，多数是纯块名（`_section`、`_header` 在两个版本、多个包里都出现），
    这是真实的信息上限，不是工具缺陷。6.4 的退役动作可以用那 29 条哈希归属先做。
- [x] 6.3 运行时契约 — **DONE（2026-12-07）**
  - observer 观察 `data-dcu-sidebar-motion`：动画开始跳过、结束补跑（原实现只订阅 childList，
    属性变更收不到，动画期间的变化要等下一次无关 DOM 变更才被发现）。
  - 锚点恢复后清除 `reported` 状态：原来的去重集合只加不删，恢复后二次失效会被永久吞掉。
  - 新增 `tests/host-anchor-sentinel.test.mjs`（9 例）覆盖判定、告警文案、去重与恢复、动画补跑、
    生命周期；此前只有一条接线正则。
  - `verify-host-anchor-contract.mjs` 输出真实覆盖分母（作用域 N/M、锚点 K/L）并逐条列出跳过原因。
    活体实测：作用域 1/3、锚点 4/10（当前页面只有 `[data-composer-card]` 在场）。
  - 顺带更正 `client-late-callbacks.test.mjs` 的观察器计数（1 → 2，且断言两个都摘掉）。
- [x] 6.4 适配器退役 — **DONE（部分，见遗留）**
  - **先挖出两个更严重的问题**（详见 KNOWN-ISSUES 第 78 条）：
    1. 「非用户轮间距清零」写的是 `column > flowItem`（直接子代），宿主在中间插了无名包裹 div，
       实测命中 **0**，这条规则从未生效。改成后代后三个非用户轮 margin-top 从 16/16/12 → 0/0/0。
    2. 注释把 `IzP3Va_*` 标成「旧版兜底」，实际它是**当前活体**的哈希；最低支持版 0.2.0-rc.2
       用 `Sixlwa_`，那四条规则在下限版本上一条都命中不了。
  - 退役 4 条 `IzP3Va_*`（userRow / userStack / attachmentRow / retryRow），改用块名片段
    `[class*="userRow"]` 等 + `[data-chat-flow-kind="user"]` 作用域：两个版本都覆盖。
    活体验证 lost 0 / gained 0，覆盖不缩小。
  - 登记表腾退 4 条、新增 4 条（写明失效后果），`components.json` 的 hostAnchors 同步。
  - **遗留**：「连续两个 ZCode 版本稳定后删旧实现」无法执行——本轮只有 DSH 的 0.2.0-rc.2 与
    0.2.1-rc.2 两个样本，不存在第三个版本可对照。轮次导航的 `JXrxFq_*`（6 条）也没有稳定替代物。
- [x] 6.5 性能 lane — **DONE（6.5 六条里完成 5 条，见遗留）**
  - 新增 `scripts/build-perf-fixture.mjs` → `scripts/fixtures/perf-session-490.json`：
    490 步、脱敏（保留长度分布/代码块占比 3.6%/工具密度，文本合成），同 seed 可复现，`--check` 校验。
  - 新增 `scripts/perf-lane.mjs`：输出 p50/p95/max、长任务、节点数、CSS 规则数、环境、日期；
    **三次连跑**给波动范围（实测 p95 16.7–21.5ms，抖动 28.7%）；阈值判定用三次里最差的一次。
  - 实测 **23755 节点**（目标约 2.3 万）。第一版只测出 7282——「490 步」不等于「2.3 万节点」，
    按活体每行密度（平均 31 节点/行）重构后才到位。
  - 插件归因长任务 **3 次全为 0**；明确检测并拒绝 `virtual-skip`。
  - 接入 gate 为 `perf-lane`（非关键），拿不到 chromium 时报 SKIP 并在允许清单登记到期日。
  - 新增 `tests/perf-fixture.test.mjs`（4 例）：夹具与生成器一致、规模下限、已脱敏、确定性。
  - **遗留**：「5 万节点轮次滚动」与「多子代理」两个场景没单独建；数字来自合成页而非真实宿主；
    22 个旧 `perf-*.mjs` 未标注是否已被取代。
- [ ] 6.6 可访问性与跨平台 — **部分完成（4 项做了，3 项做不了）**
  - `scripts/verify-a11y-live.mjs`：真实页面审计（名称/角色/键盘可达/焦点顺序/目标尺寸/模态限制），
    按 `dcu-` 前缀把插件与宿主的成分分开，只把插件的问题判红。
  - `scripts/verify-responsive-matrix.mjs`：3 视口 × 3 DPR × 2 主题 = 18 格，查横向溢出 /
    零尺寸可聚焦 / 控件尺寸；用 CDP Emulation，跑完恢复原值。
  - 修了 2 个真实缺陷：`.dcu-brand` 22 → 24px、`.dcu-wb-more` 20×20 → 24×24（WCAG 2.5.8 AA）。
  - 抓到自己 2 个审计 bug：roving tabindex 被误判成不可达；祖先 `display:none` 漏判导致 18 格全假红。
  - lane 区分「未部署」与「真回归」：部署位指纹与仓库 lib 不一致时报 SKIP 并提示先 deploy
    （踩坑：`verify-deploy-parity.mjs` 默认只报告不失败，必须加 `--require`）。
  - **做不了的 3 项**：axe（需新增 `axe-core` 全局依赖，待用户批准）、Windows 滚动条、
    Linux/Windows 干净克隆门禁（本机只有 macOS；远端 CI 仍 BLOCKED）。

**验收证据**：

```text
命令：
性能样本与波动：
平台矩阵：
未执行项：
回滚点：
```

## 发布闸门

- [ ] 版本与双 CHANGELOG 更新（当前 2.3.11，未发布；里程碑表要求阶段 1 就到 2.3.12）
- [ ] 全量 gate / gate:host / 黄金 / diff / 性能通过
- [ ] 回滚 runbook 与上一 tarball 就绪
- [ ] 用户批准部署 — **已执行一次**（2026-12-07，六批审计修复）
- [ ] 用户批准打 tag / 发布
- [ ] 删除版本账未发布例外

## 当前状态（2026-12-07）

- 分支 `align/zcode-4.1.2`，HEAD `ec93fda`，工作树干净，**未推送**。
- `npm run gate` 585/585（typecheck 1 / 断言 66 / vitest 483 / 布局 23），FAIL 0 SKIP 0，4 项 N/A 带到期日。
- `npm run test:tools` 225/225。
- 活动 DSH 已部署 `ec93fda` 构建（部署位指纹 `1f7d0602…`），需重启桌面端生效。
- 测试可信度审计（GLM 六批）已结束，19/172 个测试文件，挖出 5 处源码缺陷，全部已修并部署。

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
