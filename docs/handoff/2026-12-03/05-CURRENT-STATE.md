# 交接时当前状态

> 采集时间：2026-12-03  
> 分支：`align/zcode-4.1.2`  
> HEAD：`befae42`  
> 版本：`2.3.11`

## 1. Git 状态

交接包生成时工作树：

```text
 M CONTRIBUTING.md
 M README.md
 M README.zh-CN.md
 M docs/HANDOFF.md
 M docs/KNOWN-ISSUES.md
?? AGENTS.md
?? docs/CHARTER.md
?? docs/handoff/
```

**这些修改尚未提交。** 阶段 1 的第一件事就是审查并提交治理文档与交接包，然后清理工作树。

## 2. 最近提交

```text
befae42 chore: sync local deployment fingerprint
468ab9c docs: record final alignment commit
3ebde64 feat: align ZCode 4.1.2 and harden verification
5f6ad62 docs: establish verified ZCode 4.1.2 semantic baseline
2f674b3 fix(gate): make test results truthful and content-based
```

## 3. 测试快照

| 检查 | 结果 |
|---|---|
| `npm run typecheck` | 通过 |
| `npm run test:unit` | 58 文件 / 426 通过 / 1 跳过 |
| `npm run test:tools` | 通过 |
| `node tests/run-assertions.mjs` | 66 PASS / 3 NOT_APPLICABLE / 0 FAIL |
| `npm run test:layout` | 23/23 通过 |
| `node scripts/verify-asar-freshness.mjs` | 通过 |
| `node --import tsx scripts/verify-zcode-baseline.mjs` | 90 角色通过 |
| `node --import tsx tests/docs-baseline.assert.ts` | 通过 |

限制：本次没有启动活动宿主，没有重跑 `gate:host`；宿主相关结论来自 2.3.11 部署后的既有记录与静态审计。

## 4. 部署状态

- 活动部署目录：`~/.dsh/profiles/desktop/node_modules/dsh-zcode-ui`
- 当前为仓库软链，内容与仓库 `lib/` 同源。
- `lib/client.js` 与 `dist/client.js` SHA-256 一致：`e87be9ee44bc7921…`
- 用户报告活动 DSH 已停止。
- 2.3.11 未发布、未打 `v2.3.11` tag。

## 5. 模型与证据现状

| 项目 | 状态 |
|---|---|
| `docs/baselines/zcode-4.1.2.json` | 90 角色 / 6 类 |
| 含任意活体证据 | 9/90 |
| 自动活体比较 | 2/90 |
| `docs/COVERAGE-MATRIX.md` | v2.2.0 / 69 格 |
| `docs/design-language/model.json` | 不存在 |
| `docs/design-language/components.json` | 不存在 |
| 宿主锚点 | 73 登记 / 9 运行时硬检查 |

## 6. 已知文档矛盾

- README 称 npm 已发布；KNOWN-ISSUES 称只走 GitHub 直装。
- README peer 下界写 `>=0.1.6-alpha.2`，实际为 `>=0.2.0-rc.2`。
- README 仍写 784px 固定正文列，当前为 848/1104 双档。
- ZCODE-DESIGN 多值过期。
- DEVIATIONS 混入对齐项与证据缺口。
- `gate.mjs` 仍写三个活宿主脚本，实际四个。
- `tsdown.config.ts` 指向不存在的 `safe-sync.sh`。

这些都在阶段 1–2 的修正范围内。
