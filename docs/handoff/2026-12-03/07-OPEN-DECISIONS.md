# 开放决策

这些事不要交给执行 AI 自行猜。给出推荐默认值；用户没改就用默认值，涉及发布/部署仍须明确批准。

## 已裁决（2026-12-03）

- **D-01 发布渠道**：GitHub 直装。用户指示修正发布渠道矛盾，未提出其他渠道。
- **D-08 部署位形态（新增）**：采用 A2。活动部署位由软链改为实体副本；`lib/` 与部署位分离；只有显式 `deploy` 可写；先 dry-run，批准后才切换。
- **D-09 基线证据引用（新增）**：采用 B2。不提交 `design-language/` 原始采集；证据落 `docs/baselines/evidence/2026-12-03/`；refs 解析已提交证据；缺原始目录不得假红；不得跳过校验。

## D-01 发布渠道

**冲突**：README 称 npm 已发布；KNOWN-ISSUES 记录 2026-10-13 决定只走 GitHub 直装。

**推荐默认值**：GitHub 直装。

```bash
dsh plugin --profile web add github:jungenius-stack/dsh-zcode-ui
```

**验收**：README、CHARTER、HANDOFF、KNOWN-ISSUES、package.json 对渠道描述一致。

## D-02 CI 启用

**现状**：只有 `docs/ci/workflow-ci.yml` 模板，没有 `.github/workflows/`。

**推荐默认值**：启用 GitHub Actions，必跑 `gate` + `test:tools`；宿主 lane 发布前或定时跑。

**阻塞**：GitHub token 需要 `workflow` scope。

**验收**：PR required check 实际运行；破坏 gate 自测会使 CI 红。

## D-03 宿主认证版本

**现状**：peer 支持 `>=0.2.0-rc.2 <0.3.0-0`，白名单只到 `0.2.1-rc.2`。

**推荐默认值**：

- 编译基线：0.2.0-rc.2
- 认证运行：0.2.1-rc.2
- 新增版本先显式认证，再扩大支持范围

**验收**：每个声明支持的主版本有认证记录；未认证版本给清晰提示。

## D-04 焦点环策略

**现状**：插件保留 terminal-blue 高对比焦点环，ZCode 最大宗焦点角色是 15% 黑/白。

**推荐默认值**：保留插件高对比方案，登记为可访问性偏离；不要冒充 ZCode 逐值复刻。

**验收**：明暗、hover、selected 背景下焦点环非文本对比度 ≥3:1。

## D-05 思考滑块与数据可视化

**现状**：ZCode 有组件契约，插件当前不渲染。

**推荐默认值**：保持范围排除，不新增功能；登记为 scope exclusion，不是 gap。

**验收**：模型中标为 reference-only / out-of-scope，不进入消费角色分母。

## D-06 宿主消息虚拟化

**现状**：长会话瓶颈在宿主 DOM 规模；插件 `virtual-skip` 无效。

**推荐默认值**：向上游提交 issue/复现；插件只提供版本化夹具和验收，不改宿主。

**验收**：宿主方案落地后，490 步/1000 单元夹具 DOM 与交互指标达标。

## D-07 2.3.11 发布

**现状**：代码与部署已是 2.3.11，但未 tag、未发布，版本账有例外。

**推荐默认值**：先完成阶段 1 的发布/测量修复，再决定是否补发 2.3.11；不要从 dirty 树发布。

**验收**：工作树干净、门禁完整、回滚 runbook 就绪、用户明确批准。
