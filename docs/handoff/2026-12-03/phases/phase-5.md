# 阶段 5：消费角色级升级 diff

## 目标

ZCode 升级后直接得到“哪些消费角色变了”，而不是原始 CSS 变量噪声。

## 前置条件

- 阶段 2 模型可用。
- 阶段 4 黄金样本与批准机制可用。
- 用户理解：升级 diff 是决策输入，不自动批准新基线。

## 任务清单

### 5.1 完整上游指纹

- [ ] 哨兵校验完整 asar SHA、版本、关键 renderer 资产。
- [ ] 支持 `--asar` / `--plist` / 环境变量。
- [ ] 路径缺失返回明确 NOT_APPLICABLE。
- [ ] JS-only 升级也能发现。

### 5.2 建角色解析图

- [ ] 原始变量/JS 信号 → 语义角色。
- [ ] 语义角色 → 组件/状态。
- [ ] 组件/状态 → 消费文件/测试。
- [ ] 无法解析的信号进入 unresolved 队列。

### 5.3 角色级 diff

- [ ] 输出 added。
- [ ] 输出 changed，含旧值/新值/来源。
- [ ] 输出 deprecated。
- [ ] 输出 unresolved。
- [ ] 关联受影响组件、状态、测试、黄金样本。

### 5.4 噪声比

- [ ] 统计原始变量变化数。
- [ ] 统计消费角色变化数。
- [ ] 输出噪声比与限制因素。
- [ ] 未消费变量变化不得进入角色 diff。

### 5.5 批准门禁

- [ ] 观测变化不自动更新 approved 基线。
- [ ] 更新必须附角色 diff 与人工批准记录。
- [ ] 生成器不得直接洗绿哨兵。

## 主要文件

- `scripts/zcode-design-harvest.mjs`
- `scripts/zcode-design-mine.mjs`
- `scripts/verify-asar-freshness.mjs`
- `scripts/baseline.mjs`
- `docs/design-language/model.json`
- `docs/design-language/golden/`
- 新增 upgrade-diff 脚本与测试

## 验证命令

```bash
npm run test:tools
node --import tsx scripts/verify-zcode-baseline.mjs
node scripts/verify-asar-freshness.mjs
```

构造三类升级样本：

1. 只改未消费变量。
2. 改已消费角色但变量名不变。
3. 改 JS 驱动角色。

## 验收标准

- [ ] 未消费变量变化 → 角色 diff 为空。
- [ ] 已消费角色变化 → 必须报告。
- [ ] JS 驱动变化 → 必须发现。
- [ ] 输出包含 added/changed/deprecated/unresolved。
- [ ] 噪声比可复算。
- [ ] 生成器不能自动批准基线。
- [ ] 非 macOS/CI 可用指定 asar 运行。

## 回滚

- diff 脚本与模型解析分开提交。
- 旧 harvest 结果保留为历史，不覆盖。
- 误报角色变化可修解析规则，不得改基线迁就。

## 停止条件

- 上游资产无法合法获取。
- 角色解析需要产品裁决。
- 用户要求自动接受上游变化。
