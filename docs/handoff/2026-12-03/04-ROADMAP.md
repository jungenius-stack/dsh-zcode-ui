# 六阶段优化总路线

> 原则：先修测量系统，再建模型；先证明小范围正确，再扩大改变。  
> 每阶段单独验收、单独提交；发布与部署是最后的人工闸门，不属于自动执行范围。

## 阶段 1：发布与测量纠错

**目标**：让“绿”代表当前源码、当前证据、当前包。

**已裁决**（2026-12-03）：

- 部署位采用 A2：软链改实体副本，`lib/` 与部署位分离，只有显式 `deploy` 可写；先 dry-run，批准后才切换。
- 证据采用 B2：不提交 `design-language/` 原始采集；证据落 `docs/baselines/evidence/2026-12-03/`；refs 解析已提交证据；缺原始目录不得假红。
- 发布渠道采用 D-01 默认值：GitHub 直装。

**任务**（按执行顺序）：

1. 1.1 文档矛盾修正：peer 范围、848/1104 列宽、`npm run` 口径、发布渠道、`safe-sync.sh` 引用、活宿主脚本数。治理文档已在 `3efc303` 入库，不重复提交。
2. 1.2 部署位解耦与脚本拆分：`build` / `sync:repo` / `deploy`（先 dry-run）/ `release:prepare`。
3. 1.3 修 `gate:host`：复用 1.2 的干净打包原语，隔离 staging 打包，不写 `lib/`、不写活动 profile；补“改源码不同步 `lib/` 仍测新代码”回归测试。
4. 1.4 包级产物 manifest：校验全部运行时文件，`dist/`、`lib/`、tarball、部署位分别校验。
5. 1.5 语义基线修复并入 gate：修 `iconBlue`、`consumedBy`、证据引用；`verify-zcode-baseline` 纳入 gate 与 `test:tools`；测试消费角色模型。
6. 1.6 分离批准基线与本机观测：本机 asar 哈希只作运行时观测，禁止自动重刷 approved 基线。
7. 1.7 统一 PASS/FAIL/SKIP/NOT_APPLICABLE：关键 SKIP 阻断，N/A 带到期日与存在性守卫。
8. 1.8 CI 与干净构建：`test:tools` 纳入 gate；启用 CI（缺 workflow scope 则明确 `BLOCKED`）；干净构建比较提交的 `lib/`。

**验收**：见 `phases/phase-1.md`。

## 阶段 2：统一设计语言模型

**目标**：建立唯一真值源，结束 90 角色、69 格、73 锚点、2 规则各自为政。

**任务**：

1. 建 `docs/design-language/model.json` 与 JSON Schema。
2. 迁移 90 角色，区分 consumable/reference-only。
3. 建 `components.json`，先覆盖六个 P0 组件。
4. 每个组件明确状态、变体、令牌、DOM/ARIA、测试、证据、偏离。
5. 从模型生成 coverage/gaps/tokens 文档。
6. 重建 DEVIATIONS 分类与 D-ID。
7. ZCODE-DESIGN 改为生成视图。

**验收**：见 `phases/phase-2.md`。

## 阶段 3：令牌、组件与生命周期correctness

**目标**：在不改变已批准视觉的前提下，修正确性与可维护性。

**任务**：

1. 令牌拆 primitive/semantic/component 三层。
2. 删除死令牌与字面量旁路。
3. 统一主题信号，修 root-only 半套主题。
4. 建统一生命周期层，修 style/observer/timer/ARIA 残留。
5. 修侧栏树焦点。
6. 补菜单、气泡、设置页状态。
7. 加组件状态测试。

**验收**：见 `phases/phase-3.md`。

## 阶段 4：批准黄金样本与活体 lane

**目标**：把“看起来一致”变成有来源、有批准、可复跑的证明。

**任务**：

1. 定义黄金样本 schema 与批准记录。
2. 建 10 个 P0 黄金页面/状态。
3. 修采集/对比 schema 适配。
4. 强校验页面、主题、视口、DPR、字号、状态。
5. 活体锚点检查接入 `gate:host`。
6. 隔离宿主预置确定性轮次会话。
7. 活体比较扩展到 P0 角色。

**验收**：见 `phases/phase-4.md`。

## 阶段 5：消费角色级升级 diff

**目标**：ZCode 升级后直接得到“哪些消费角色变了”，而不是原始变量噪声。

**任务**：

1. 完整 asar + renderer 指纹。
2. 支持 `--asar` / `--plist` / 环境变量。
3. 建原始信号 → 角色 → 组件/状态 → 测试解析图。
4. 输出新增、变更、废弃、无法解析。
5. 计算噪声比。
6. 基线更新必须附角色 diff 与人工批准。

**验收**：见 `phases/phase-5.md`。

## 阶段 6：适配器退役与运行加固

**目标**：减少哈希耦合，补性能、可访问性、跨平台证据。

**任务**：

1. AST/CSS parser 替换选择器正则。
2. 73 锚点补 owner/fallback/retireWhen/reviewBy。
3. 明确 hard-check/warning/reference。
4. 修 motion 属性漏检。
5. 稳定 data 属性/slot 优先，哈希 fallback 有期限。
6. 建可复现性能 lane。
7. 推宿主消息虚拟化，插件只做复现与验收。
8. 补真实宿主 a11y 与 Windows/Linux、DPR 矩阵。

**验收**：见 `phases/phase-6.md`。

## 发布闸门（六阶段之后）

1. 更新版本、双 CHANGELOG、README、HANDOFF、KNOWN-ISSUES。
2. 完整跑 gate、gate:host、黄金 lane、升级 diff、性能 lane。
3. 回滚 runbook 纳入版本控制，保留上一 tarball 与 manifest。
4. 用户审批后部署、打 tag、发布。
5. 删除版本账“未发布”例外。

## 建议里程碑

| 版本 | 内容 |
|---|---|
| 2.3.12 | 阶段 1：发布与测量纠错 |
| 2.3.13 | 阶段 2–3：统一模型 + correctness |
| 2.3.14 | 阶段 4–5：黄金样本 + 语义 diff |
| 2.3.15 | 阶段 6 + 发布闸门 |
