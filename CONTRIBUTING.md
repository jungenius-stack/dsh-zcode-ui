# 参与开发 / 本地验证

本文件只讲**怎么把仓库跑起来并验证**。已知问题与环境遗留在
[`docs/KNOWN-ISSUES.md`](docs/KNOWN-ISSUES.md)；与 ZCode 的有意偏离、范围排除、证据缺口与已对齐参考在
[`docs/DEVIATIONS.md`](docs/DEVIATIONS.md)（由 `docs/design-language/deviations.json` 生成）。

**最高执行规则是 [`docs/CHARTER.md`](docs/CHARTER.md)。** 所有代码、设计令牌、组件状态、宿主选择器、测试、发布与部署都必须遵守总纲；冲突时以总纲为准。

## 环境要求

- **Node 22.22.x**（`package.json` 的 `engines` 是 `^22.19.0 || >=24.0.0`，但见下条）。
  - ⚠️ **不要把 DSH 自带的 Node 24 放到 PATH 前面**：它在 macOS 上加载不了 rolldown 的原生绑定
    （`code signature ... different Team IDs`），会让 `vitest` / `tsdown` 直接失败。
    本机可用 `~/.workbuddy/binaries/node/versions/22.22.2-6/bin`。
- **Playwright 自带的 Chromium**（23 个真机布局脚本要用，一次性安装）：
  ```bash
  ./node_modules/.bin/playwright install chromium
  ```
- `pnpm` **仅用于安装依赖**；开发与验证统一使用 `npm run` / `node`。

## 五层验证

| 层级 | 命令 | 说明 |
| --- | --- | --- |
| 类型 | `npm run typecheck` | `tsc --noEmit`，覆盖 `src` 与 `tests` |
| 单元/集成 | `npm run test:unit`（或 `node node_modules/vitest/vitest.mjs run`） | 58 文件（用例数见 [`docs/BASELINE.md`](docs/BASELINE.md)） |
| 工具自测 | `npm run test:tools` | 生成器、校验器、门禁与文档回归 |
| 断言套件 | `node tests/run-assertions.mjs` | 源码级契约断言，69 个脚本（通过 / 跳过见 [`docs/BASELINE.md`](docs/BASELINE.md)） |
| 真机布局 | `npm run test:layout` | 23 个 Chromium 脚本，量真实几何与交互 |
| **快速门禁（推荐）** | `npm run gate` | 上面各层串成一条；耗时见 [`docs/BASELINE.md`](docs/BASELINE.md) 实跑快照 |

**本仓库是插件，不是独立 App**：没有 `dev` / `start` 脚本，界面必须由宿主加载（`dsh web --no-open --port <n>`）。
日常改动的基线验证是 `npm run typecheck` + `npm run test:unit`；提交前再跑 `npm run gate`。

构建与部署是分开的：`npm run build` 只写 `dist/`；`npm run sync:repo` 只更新仓库 `lib/`；写活动部署位必须显式 `npm run deploy --apply --approval <记录>`（默认 dry-run，只输出目标路径、旧/新指纹与回滚方式）。

`npm run gate` 的豁免集中在 `scripts/lane-allowlist.json`（每条带理由与到期日）；
到期会自动变红。本地想跳过干净构建那一次构建，用 `npm run gate -- --skip-clean-build`；
CI 不传该参数。

## 重型档：真实宿主兼容验证

改了宿主交互（插槽、注入、CLI/安装流程）时跑：

```bash
npm run gate:host
```

它会自动打包插件 → 装进一个隔离 `DSH_HOME` → 起真实的 `dsh web` → 跑四个活宿主脚本
（`verify-compat-host` / `verify-settings-exit` / `verify-session-features-host` / `verify-workspace-shortcuts-host`），约 1～2 分钟。
CLI 默认取 DSH 桌面版 App 内的那份，可用 `DCU_DSH_BIN` 覆盖；版本不写死，直接读 `dsh --version`。

## CI

`.github/workflows/ci.yml` 与本地 `pre-push` 跑同一份 `node scripts/gate.mjs`，并额外执行
`npm run test:tools` 与 `npm run build` 后的 `dist/` ↔ `lib/` 逐文件比对。
CI 必须启用干净构建 lane（不要传 `--skip-clean-build`）。

远端是否已实际运行见 README「已知限制」的 CI 条目：仓库侧 workflow 已入库，
但在带 `workflow` scope 的推送成功前，状态是 **BLOCKED**，不是通过。

## 生成物规则

以下文件禁止手改，必须修改真源后重跑生成器：

- `docs/ZCODE-DESIGN.md` ← model / components / deviations / 批准基线；
- `docs/DEVIATIONS.md` ← `docs/design-language/deviations.json`；
- `docs/design-language/generated/*` ← model + components。

常用命令：

```bash
node scripts/generate-design-model.mjs
node scripts/generate-design-docs.mjs
node scripts/generate-deviations.mjs
node scripts/generate-zcode-design.mjs
node scripts/verify-design-model.mjs
node scripts/verify-design-docs.mjs
node scripts/verify-deviations.mjs
node scripts/verify-zcode-design.mjs
```

真源入口：

- `docs/design-language/model.json`
- `docs/design-language/components.json`
- `docs/design-language/deviations.json`

## 提交

- pre-push 钩子会在推送前跑快速门禁（每个克隆启用一次）：
  ```bash
  git config core.hooksPath .githooks
  ```
  临时跳过用 `git push --no-verify`。
- **断言文件第一条不匹配就会抛错**，直接跑只看得到一条失败。要一次看全部：
  ```bash
  node scripts/collect-assert-mismatches.mjs tests/<name>.assert.ts
  ```

## 改断言时的两条约定

1. **不要把「代码现在怎样」直接写成契约**：先与 `docs/ZCODE-DESIGN.md` 对照，
   该值确实是设计意图才写进断言。
2. **设计变更要登记**：与设计文档矛盾、或本 fork 有意改掉的（例如导航层级、毛玻璃降级、
   任务频道页签形态、文件夹图标语义），登记到 `docs/DEVIATIONS.md` 的真源
   `docs/design-language/deviations.json`，再运行 `node scripts/generate-deviations.mjs`；
   不要伪装成“必须如此”，也不要再登记到 `docs/KNOWN-ISSUES.md` §3.1。

## 版本号规则

本仓库遵循 [Semantic Versioning](https://semver.org/lang/zh-CN/)，按**插件对外的可见契约**
判定段位，而不是按改动行数：

| 段位 | 何时 +1 | 本插件的判定依据 |
| --- | --- | --- |
| **MAJOR** | 破坏性变更 | 安装 id、包名、插槽名、内部 REST 命名空间（`/api/dsh-codex-ui/*`）发生改变；或移除已被消费的 `--dcu-*` / `--dsw-*` 令牌 |
| **MINOR** | 向后兼容地新增 | 新增令牌、新增断言、新增门禁、新增可见的界面元素或交互 |
| **PATCH** | 向后兼容地修复 | 只改数值、文案或样式，不新增也不移除任何能力 |

**两个容易判错的边界**：

- **纯视觉调整（改色值、字重、动效时长）算 PATCH**——能力没变，只是取值变了。
- **新增一档令牌算 MINOR**——即使当前只有本插件在消费它，下游也可能已经写进自己的样式。

发布时同步三处：`package.json` 的 `version`、`CHANGELOG.md` 与 `CHANGELOG.zh-CN.md`
的版本标题，以及 `git tag -a v<version>`。三处不一致会让使用者无法判断自己装的是哪一版。
