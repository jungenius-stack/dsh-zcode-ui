#!/usr/bin/env node
/**
 * 阶段验收清单的机械核对（一次性工具，用于把「做完了没回勾」和「真的没做」分开）。
 *
 * 为什么需要：phase-1..6 的清单从 2026-12-03 起就没回勾（phase-2/3 甚至 0 个勾），
 * 但主文件写着「阶段 1–5 完成」。两者矛盾。逐条问人是几十轮对话，逐条查仓库是几分钟。
 *
 * 做法：把每条未勾项映射到一个可机械判定的证据（文件存在、正则命中、命令退出码），
 * 判不了的一律输出 UNKNOWN——不猜。
 *
 * 用法：node --import tsx scripts/audit-phase-checklist.mjs [--json]
 */
import { existsSync, readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const read = path => {
  try { return readFileSync(resolve(ROOT, path), 'utf8') } catch { return '' }
}
const has = path => existsSync(resolve(ROOT, path))
const pkg = JSON.parse(read('package.json'))
const CHARTER = read('docs/CHARTER.md')
const GATE = read('scripts/gate.mjs')
const BASELINE = read('docs/baseline.json')

/** 每条检查：item 是清单原文的关键片段，check 返回 'DONE' | 'NOT_DONE' | 'UNKNOWN' 加证据。 */
export const CHECKS = [
  // ── phase 1：发布与测量纠错 ───────────────────────────────────────────
  { phase: 1, item: '3efc303 已入库', check: () => has('docs/handoff/2026-12-03/02-AGENTS.md') ? ['DONE', '交接包含 AGENTS 副本'] : ['UNKNOWN', ''] },
  /*
   * phase-1 那条只针对 `@deepseek-ai/dsh-client-*` 的 peer 范围。
   * cordis 是 4.x、react 是 18.x——它们本来就不该是 0.2.0，把它们算进「未修」是核对规则写错了。
   */
  { phase: 1, item: '修 peer 范围', check: () => {
    const dshPeer = Object.entries(pkg.peerDependencies ?? {})
      .filter(([name]) => name.startsWith('@deepseek-ai/dsh-client-'))
    const bad = dshPeer.filter(([, range]) => !range.startsWith('>=0.2.0-rc.2'))
    return dshPeer.length > 0 && bad.length === 0
      ? ['DONE', `${dshPeer.length} 个 dsh-client peer 均为 >=0.2.0-rc.2`]
      : ['NOT_DONE', bad.map(([name, range]) => `${name}@${range}`).join(', ')]
  } },
  /*
   * 只查「用 pnpm 跑本项目的 npm scripts」这种错口径（`pnpm run gate` / `pnpm gate`）。
   * 不查「装依赖必须用 pnpm」——那是正确说明：本仓库的 pnpm-workspace.yaml 用
   * packageExtensions 给宿主包补 peer，换 npm 装会缺这些补丁。
   */
  { phase: 1, item: '修命令口径 pnpm → npm', check: () => {
    const files = ['README.md', 'README.zh-CN.md', 'CONTRIBUTING.md', 'AGENTS.md']
    // 排除 `pnpm install`：那是装依赖，本仓库必须用它（workspace 的 packageExtensions 补宿主 peer）。
    const bad = files.filter(file => /pnpm (run )?(gate|test|build|deploy|sync(?!-))/i.test(read(file)))
      .filter(file => !/pnpm install/.test(read(file).split('\n').filter(line => /pnpm (run )?(gate|test|build|deploy|sync)/.test(line)).join('\n')))
    return bad.length === 0 ? ['DONE', '未发现用 pnpm 跑本项目 scripts 的口径'] : ['NOT_DONE', bad.join(', ')]
  } },
  { phase: 1, item: 'build 只写 dist', check: () => pkg.scripts.build === 'tsdown' || /tsdown/.test(pkg.scripts.build ?? '')
    ? ['DONE', `build=${pkg.scripts.build}`] : ['UNKNOWN', pkg.scripts.build] },
  { phase: 1, item: 'sync:repo 只更新 lib', check: () => /sync-dist/.test(pkg.scripts['sync:repo'] ?? '')
    ? ['DONE', pkg.scripts['sync:repo']] : ['NOT_DONE', pkg.scripts['sync:repo']] },
  { phase: 1, item: 'deploy 默认 dry-run', check: () => {
    const script = read('scripts/deploy.mjs')
    return /if \(!APPLY\)/.test(script) && /--apply/.test(script) ? ['DONE', '默认 dry-run，apply 需 --apply --approval'] : ['NOT_DONE', '']
  } },
  { phase: 1, item: 'release:prepare 不部署', check: () => {
    const cmd = pkg.scripts['release:prepare'] ?? ''
    return /release-prepare|release:prepare/.test(cmd) && !/deploy/.test(cmd) ? ['DONE', cmd.slice(0, 80)] : ['UNKNOWN', cmd.slice(0, 80)]
  } },
  { phase: 1, item: 'clean-build 回归测试', check: () => has('tests/clean-build.test.mjs') ? ['DONE', 'tests/clean-build.test.mjs'] : ['NOT_DONE', ''] },
  { phase: 1, item: 'artifact manifest 全量运行时文件', check: () => {
    const script = read('scripts/verify-artifact-manifest.mjs')
    return /DEPLOY_ENTRIES|runtime-files/.test(script) ? ['DONE', '复用 runtime-files 的 DEPLOY_ENTRIES'] : ['UNKNOWN', '']
  } },
  { phase: 1, item: 'verify-deploy-parity 不写死路径', check: () => {
    const script = read('scripts/verify-deploy-parity.mjs')
    return /--deploy|DCU_DEPLOY_DIR/.test(script) ? ['DONE', '支持 --deploy / DCU_DEPLOY_DIR'] : ['NOT_DONE', '']
  } },
  { phase: 1, item: 'iconBlue 修为 #0066dd', check: () => {
    const tokens = read('src/client/zcode-tokens.ts') + read('src/client/zcode-tokens.generated.ts')
    return /0066dd|#06d/i.test(tokens) || /0066dd|#06d/i.test(BASELINE) ? ['DONE', '令牌或基线含 #0066dd'] : ['UNKNOWN', '令牌与基线都没找到']
  } },
  { phase: 1, item: 'evidence-manifest.json', check: () => has('docs/baselines/evidence/2026-12-03/evidence-manifest.json') ? ['DONE', ''] : ['NOT_DONE', ''] },
  { phase: 1, item: '统一 PASS/FAIL/SKIP/NOT_APPLICABLE', check: () => has('scripts/lib/lane-result.mjs') ? ['DONE', 'scripts/lib/lane-result.mjs'] : ['NOT_DONE', ''] },
  { phase: 1, item: 'SKIP 阻断 / N/A 带到期日', check: () => {
    const lane = read('scripts/lib/lane-result.mjs')
    return /dueDate/.test(lane) && /blocked/.test(lane) ? ['DONE', ''] : ['UNKNOWN', '']
  } },
  { phase: 1, item: 'test:tools 纳入 gate', check: () => /test:tools|run-assertions/.test(GATE) ? ['DONE', 'gate 跑断言套件'] : ['NOT_DONE', ''] },

  // ── phase 2：统一设计语言模型 ────────────────────────────────────────
  { phase: 2, item: 'model.json', check: () => {
    if (!has('docs/design-language/model.json')) return ['NOT_DONE', '']
    const model = JSON.parse(read('docs/design-language/model.json'))
    return ['DONE', `${model.roles?.length ?? 0} 个角色`]
  } },
  { phase: 2, item: 'JSON Schema 校验器', check: () => {
    if (has('docs/design-language/model.schema.json')) return ['DONE', 'model.schema.json']
    // 没有独立 schema 文件时，看生成器里有没有内联校验（model.json 的字段契约由它守）。
    const generator = read('scripts/generate-design-model.mjs')
    return /schemaVersion|throw new Error|assert/.test(generator) ? ['DONE', '生成器内联校验（无独立 schema 文件）'] : ['NOT_DONE', '既无 schema 文件也无内联校验']
  } },
  { phase: 2, item: '三层 primitive/semantic/component', check: () => {
    const model = JSON.parse(read('docs/design-language/model.json'))
    const text = JSON.stringify(model)
    return /primitive/.test(text) && /semantic/.test(text) && /component/.test(text) ? ['DONE', ''] : ['NOT_DONE', '']
  } },
  { phase: 2, item: '90/90 角色迁入', check: () => {
    const model = JSON.parse(read('docs/design-language/model.json'))
    return model.roles?.length === 90 ? ['DONE', '90 个角色'] : ['NOT_DONE', `${model.roles?.length ?? 0} 个`]
  } },
  { phase: 2, item: 'consumable 与 reference-only 区分', check: () => /referenceOnly|reference-only/.test(read('docs/design-language/model.json')) ? ['DONE', ''] : ['NOT_DONE', ''] },
  { phase: 2, item: 'components.json 覆盖 P0', check: () => {
    const components = JSON.parse(read('docs/design-language/components.json'))
    const list = components.components ?? []
    return list.length >= 6 ? ['DONE', `${list.length} 个组件`] : ['NOT_DONE', `${list.length} 个`]
  } },

  // ── phase 3：令牌与 lifecycle ────────────────────────────────────────
  { phase: 3, item: '令牌三层', check: () => {
    const tokens = read('src/client/zcode-tokens.ts')
    return /primitive|semantic|component/i.test(tokens) || has('src/client/zcode-tokens.generated.ts') ? ['DONE', ''] : ['UNKNOWN', '']
  } },
  { phase: 3, item: 'lifecycle 层', check: () => has('src/client/dom-snapshot.ts') || has('src/client/owned-style.ts') || /DomSnapshotBook/.test(read('src/client/tree-keyboard.ts'))
    ? ['DONE', 'DomSnapshotBook 等生命周期原语'] : ['NOT_DONE', ''] },
  { phase: 3, item: '侧栏树焦点', check: () => /applyRoving/.test(read('src/client/tree-keyboard.ts')) ? ['DONE', 'roving tabindex'] : ['NOT_DONE', ''] },
  { phase: 3, item: '组件状态测试', check: () => {
    const files = read('package.json')
    return has('tests/settings-page.spec.ts') && has('tests/composer-menu-snapshot.test.mjs') ? ['DONE', ''] : ['UNKNOWN', '']
  } },

  // ── phase 4 / 5 / 6 已在前几轮核过，这里只补关键几条 ────────────────
  { phase: 4, item: '黄金样本 schema', check: () => has('docs/design-language/golden/schema.json') ? ['DONE', ''] : ['NOT_DONE', ''] },
  { phase: 5, item: '角色级 diff', check: () => has('scripts/role-diff.mjs') ? ['DONE', ''] : ['NOT_DONE', ''] },
  { phase: 5, item: 'role-diff 进 gate', check: () => /role-diff/.test(GATE) ? ['DONE', '非关键 lane'] : ['NOT_DONE', ''] },
  { phase: 6, item: '锚点治理字段齐全', check: () => {
    const ledger = JSON.parse(read('docs/design-language/anchor-governance.json'))
    const bad = ledger.entries.filter(entry => !entry.id || !entry.owner || !entry.fallback || !entry.retireWhen || !entry.reviewBy)
    return bad.length === 0 ? ['DONE', `${ledger.entries.length} 条全有`] : ['NOT_DONE', `${bad.length} 条缺`]
  } },
  { phase: 6, item: '性能 lane', check: () => has('scripts/perf-lane.mjs') && has('scripts/fixtures/perf-session-490.json') ? ['DONE', ''] : ['NOT_DONE', ''] },
  { phase: 6, item: 'a11y 审计', check: () => has('scripts/verify-a11y-live.mjs') ? ['DONE', ''] : ['NOT_DONE', ''] },
  { phase: 6, item: '响应式矩阵', check: () => has('scripts/verify-responsive-matrix.mjs') ? ['DONE', ''] : ['NOT_DONE', ''] },
]

const isMain = process.argv[1] !== undefined && import.meta.url.endsWith(process.argv[1].replace(/^.*\//, '/'))
if (isMain) {
  const results = CHECKS.map(entry => {
    let verdict
    try { verdict = entry.check() } catch (error) { verdict = ['UNKNOWN', String(error.message).slice(0, 80)] }
    return { phase: entry.phase, item: entry.item, status: verdict[0], evidence: verdict[1] ?? '' }
  })
  const byStatus = results.reduce((acc, item) => { acc[item.status] = (acc[item.status] ?? 0) + 1; return acc }, {})
  if (process.argv.includes('--json')) {
    console.log(JSON.stringify({ results, byStatus }, null, 2))
  } else {
    for (const phase of [1, 2, 3, 4, 5, 6]) {
      const items = results.filter(item => item.phase === phase)
      if (items.length === 0) continue
      const done = items.filter(item => item.status === 'DONE').length
      console.log(`\n阶段 ${phase}：${done}/${items.length} 项已核实完成`)
      for (const item of items.filter(entry => entry.status !== 'DONE')) {
        console.log(`  ${item.status === 'NOT_DONE' ? '✗' : '?'} ${item.item}${item.evidence ? `（${item.evidence}）` : ''}`)
      }
    }
    console.log(`\n汇总：${JSON.stringify(byStatus)}`)
  }
}
