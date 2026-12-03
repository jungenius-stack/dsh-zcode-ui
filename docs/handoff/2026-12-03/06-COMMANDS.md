# 命令与环境

## 1. 日常基线

```bash
npm run typecheck
npm run test:unit
```

需要检查源码契约时：

```bash
node tests/run-assertions.mjs
```

需要检查工具自身时：

```bash
npm run test:tools
```

## 2. 完整本地门禁

```bash
npm run gate
```

等价于类型检查、断言、Vitest、23 项布局、asar 哨兵。

改完 `src` 后先构建并同步仓库产物，再跑门禁：

```bash
npm run build
npm run sync:repo
```

同步只写仓库 `lib/`，不写部署位。写活动部署位必须显式 `npm run deploy --apply --approval <记录>`；默认 dry-run，只输出目标路径、旧/新指纹与回滚方式。

## 3. 真实宿主

```bash
npm run gate:host
```

它会打包、装进隔离 `DSH_HOME`、启动真实 `dsh web`，跑四个活宿主脚本。

**当前已知问题**：它构建 `dist/` 却打包 `lib/`，阶段 1 必须修。

手动兼容 harness：

```bash
npm run test:compat
```

需要三个环境变量：

- `DCU_DSH_BIN`
- `DCU_E2E_TARBALL`
- `DCU_E2E_VERSION`

版本必须在白名单内。一般直接用 `gate:host`。

## 4. 活体锚点

DSH 已启动且 9223 可连时：

```bash
npm run test:live-anchors
```

不要为了跑它擅自启动用户活动宿主；优先在 `gate:host` 隔离宿主内执行。

## 5. 基线校验

```bash
node --import tsx scripts/verify-zcode-baseline.mjs
node --import tsx tests/docs-baseline.assert.ts
node scripts/verify-asar-freshness.mjs
node scripts/verify-bundle-freshness.mjs
node scripts/verify-deploy-parity.mjs
```

## 6. 宿主 CLI

本机路径：

```text
/Applications/DeepSeek Harness.app/Contents/Resources/runtime/cli/bin/dsh
```

版本：

```bash
'/Applications/DeepSeek Harness.app/Contents/Resources/runtime/cli/bin/dsh' --version
```

启动：

```bash
dsh web --no-open --port <n>
```

## 7. 环境坑

- 本机 `pnpm` 不能直接用，脚本统一用 `npm run` / `node`。
- 不要把 DSH 自带 Node 24 放到 PATH 前面；用 Node 22.22.x。
- 布局脚本需要 Playwright Chromium：
  ```bash
  ./node_modules/.bin/playwright install chromium
  ```
- 不要刷新活动 DSH 页面来验证插件；先构建同步，再重启应用。
- `npm run release` 现在等于 `release:prepare`（构建 + 测试 + 打包），不部署、不推送、不打 tag。
- 不要把 `design-language/`、`cdp-capture/`、`zcode-lab/` 加进 git。

## 8. 每个阶段的验证组合

| 阶段 | 最低验证 |
|---|---|
| 1 发布与测量 | typecheck、unit、tools、assertions、layout、gate:host 隔离标记测试 |
| 2 统一模型 | model schema、baseline、docs-baseline、生成物 diff |
| 3 correctness | unit、assertions、layout、黄金样本、install/dispose 测试 |
| 4 黄金/活体 | 采集对比、gate:host、真实轮次 fixture、锚点检查 |
| 5 升级 diff | 构造未消费/已消费/JS 驱动三类升级样本 |
| 6 加固 | 选择器契约、性能 lane、a11y、跨平台矩阵 |
