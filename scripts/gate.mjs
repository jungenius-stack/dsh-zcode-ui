/**
 * 本地门禁：把「能自动跑的真检查」串成一条命令，供 pre-push 钩子与将来的 CI 共用。
 *
 * 设计原则（2026-12-03，阶段 1.7 重构）：
 *   - 所有 lane 统一产出 PASS / FAIL / SKIP / NOT_APPLICABLE / BLOCKED；
 *   - 每条结果带 lane、检查名、原因；N/A 还必须来自带到期日的允许清单；
 *   - 关键 lane 的 SKIP 一律阻断，N/A 到期自动变 FAIL；
 *   - 汇总按 lane 输出执行数 / PASS / FAIL / SKIP / N/A / BLOCKED，
 *     关键跳过数为 0 才显示「通过」。
 *
 * 覆盖 lane：类型检查、断言套件、vitest（含 skipped 用例）、布局脚本、
 * 语义基线、产物 manifest、干净构建、上游哨兵、设计文档、偏离登记、文档治理。活宿主门禁是独立重型档（npm run gate:host）。
 * 干净构建默认启用；本地可用 `npm run gate -- --skip-clean-build` 跳过那一次构建，CI 不得跳过。
 *
 * 未纳入的检查及原因见 docs/KNOWN-ISSUES.md §6：
 *   - 需要活宿主的四个脚本（verify-compat-host / verify-settings-exit /
 *     verify-session-features-host / verify-workspace-shortcuts-host）：
 *     依赖 DCU_DSH_URL 等环境与隔离 profile，由 gate:host 覆盖。
 *
 * 历史更正（2026-10-19）：此前这里写着「vitest 本机缺 rolldown 原生绑定，起不来」，
 * 与第 3 步的代码直接矛盾——vitest 一直在跑。「缺绑定」早已查明是误判，
 * 真因是 Node 24 的代码签名（macOS 报 different Team IDs），见 KNOWN-ISSUES §5。
 */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  STATUS,
  formatSummary,
  loadAllowlist,
  makeResult,
  summarize,
} from './lib/lane-result.mjs'
import { formatNodePrecheckError, isSupportedNode } from './lib/node-version.mjs'

if (!isSupportedNode(process.version)) {
  console.error(formatNodePrecheckError(process.version))
  process.exit(2)
}

const NODE = process.execPath
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const skipCleanBuild = process.argv.includes('--skip-clean-build')

const LAYOUT = [
  ['scripts/verify-workspace-drop-layout.mjs', ['--run']],
  ['scripts/verify-sidebar-transition.mjs', []],
  ['scripts/verify-sidebar-expand-control.mjs', []],
  ['scripts/verify-sidebar-titlebar.mjs', []],
  ['scripts/verify-running-indicator.mjs', []],
  ['scripts/verify-motion-budget.mjs', []],
  ['scripts/verify-session-coarse-actions.mjs', []],
  ['scripts/verify-composer-style.mjs', []],
  ['scripts/verify-new-conversation.mjs', []],
  ['scripts/verify-composer-tools.mjs', []],
  ['scripts/verify-hero-width.mjs', []],
  ['scripts/verify-settings-backdrop.mjs', []],
  ['scripts/verify-settings-geometry.mjs', []],
  // 2026-12-01：插件设置区版式（标题唯一 / 说明靠左 / 工具靠右 / 头部无死空 / 标题到分组 ≤60px）。
  // 夹具里的官方页样式抄自装机 asar，不是照记忆重写；官方改版后需重抄，见脚本头注释。
  ['scripts/verify-plugin-config-layout.mjs', []],
  ['scripts/verify-upstream-style-regressions.mjs', []],
  // 2026-10-27：dsh-zcode-ui 改为实体目录部署后，仓库 lib/ 与部署目录是两份拷贝。
  // 本脚本逐字节比对，防止只写一份导致漂移（软链形态会自动跳过）。
  // TCP-02 回归（2026-10-27 第 26 轮）：外部写 scrollTop 时插件必须让位。
  // 反向验证过：去掉入口基线比对后本脚本会红（距底 18000+px、80+ 向上拖拽帧）。
  // 产物新鲜度（2026-10-27 第 27 轮）：防止「页面跑的是旧 bundle」导致验收误判。
  // 产物完整性（2026-10-27 第 27 轮事故）：部署产物里必须有源码定义的符号。
  // 残缺包能通过语法校验、也能通过哈希自洽，只有这条能拦住。
  ['scripts/verify-bundle-integrity.mjs', []],
  ['scripts/verify-bundle-freshness.mjs', []],
  ['scripts/verify-scroll-yield.mjs', []],
  ['scripts/verify-deploy-parity.mjs', []],
  ['scripts/verify-state-shells.mjs', []],
  ['scripts/verify-a11y-and-overflow.mjs', []],
  // 2026-10-18：关系型/全量型断言（设计审计 §07 的 A2/A3/A4/A6）。
  // 与上面 16 个「单点阈值」脚本互补——那一批量的是「某个值对不对」，
  // 这一个量的是「两个值之间的关系对不对」（缩进、组界、滚动边界、色板单一真源）。
  ['scripts/verify-tree-hierarchy-relations.mjs', []],
  // 2026-10-19：轮次索引栏与侧栏开合的逐帧同步（内容列是伪滑动，索引栏按真实几何定位，
  // 两者曾出现最大 77px 偏差——用户报的「索引漂移」）。
  ['scripts/verify-turn-rail-sync.mjs', []],
]

/** 去掉 ANSI 颜色码：vitest 的 `FAIL` 带颜色时前面是转义序列，会破坏行首匹配。 */
const stripAnsi = text => text.replace(/\u001B\[[0-9;]*m/g, '')

const run = (args, label) => {
  const started = Date.now()
  const result = spawnSync(NODE, args, { cwd: root, encoding: 'utf8', env: { ...process.env, NO_COLOR: '1', FORCE_COLOR: '0' } })
  const seconds = ((Date.now() - started) / 1000).toFixed(1)
  const output = stripAnsi(`${result.stdout ?? ''}${result.stderr ?? ''}`).trim()
  const ok = result.status === 0
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}  (${seconds}s)`)
  if (!ok && output !== '') console.log(output.split('\n').slice(-6).map(line => `      ${line}`).join('\n'))
  return { ok, output }
}

const results = []
const add = (lane, check, status, reason) => results.push(makeResult({ lane, check, status, reason }))
const firstLine = text => text.split('\n').map(line => line.trim()).find(Boolean) ?? '无输出'
const lastLines = (text, count = 6) => {
  const trimmed = text.trim()
  return trimmed === '' ? '进程非零退出且无输出' : trimmed.split('\n').slice(-count).join(' | ')
}

function parseJsonOutput(text) {
  try { return JSON.parse(text) } catch { /* 继续尝试最后一行 */ }
  const lines = text.trim().split('\n')
  try { return JSON.parse(lines[lines.length - 1]) } catch { return null }
}

console.log('== 1/12 类型检查 ==')
const typecheck = run(['node_modules/typescript/bin/tsc', '--noEmit'], 'tsc --noEmit')
add('typecheck', 'tsc --noEmit', typecheck.ok ? STATUS.PASS : STATUS.FAIL, typecheck.ok ? 'ok' : lastLines(typecheck.output))

console.log('\n== 2/12 断言套件（tests/run-assertions.mjs）==')
const assertions = run(['tests/run-assertions.mjs', '--json'], 'run-assertions')
const assertionReport = parseJsonOutput(assertions.output)
if (assertionReport === null) {
  add('assertions', 'suite', STATUS.BLOCKED, `无法解析 --json 输出：${lastLines(assertions.output)}`)
} else if (!Array.isArray(assertionReport.results) || assertionReport.results.length === 0) {
  add('assertions', 'suite', STATUS.BLOCKED, '断言套件返回 0 条结果')
} else {
  for (const item of assertionReport.results) {
    add('assertions', item.check, item.status, item.reason ?? item.status)
  }
}

console.log('\n== 3/12 vitest（tests/**/*.spec.ts）==')
// 用 JSON reporter 拿逐用例状态：skipped 用例必须进汇总，不能只靠汇总行的数字。
// `--configLoader runner` 与只读文件系统兼容；worker 数上限原因见 KNOWN-ISSUES §5/§6。
const vitestDir = mkdtempSync(join(tmpdir(), 'dcu-gate-vitest-'))
const vitestJson = join(vitestDir, 'report.json')
const vitest = run([
  'node_modules/vitest/vitest.mjs', 'run', '--configLoader', 'runner',
  `--maxWorkers=${process.env.VITEST_MAX_WORKERS ?? 4}`,
  '--reporter=default', '--reporter=json', `--outputFile=${vitestJson}`,
], 'vitest run')
let vitestReport = null
if (existsSync(vitestJson)) {
  try { vitestReport = JSON.parse(readFileSync(vitestJson, 'utf8')) } catch { vitestReport = null }
}
if (vitestReport === null) {
  const reason = /Cannot find native binding|different Team IDs/.test(vitest.output)
    ? '环境错误：当前 Node 加载不了 rolldown 原生绑定（见 docs/KNOWN-ISSUES.md §5）'
    : /EPERM|EACCES|EROFS|read-only file system/.test(vitest.output)
      ? '环境错误：写不了 node_modules/.vite-temp（只读文件系统或受限沙箱）'
      : `未生成 JSON 报告：${lastLines(vitest.output)}`
  add('vitest', 'report', STATUS.BLOCKED, reason)
} else {
  let cases = 0
  for (const file of vitestReport.testResults ?? []) {
    const rel = relative(root, file.name).split(sep).join('/')
    const assertionsOfFile = file.assertionResults ?? []
    for (const assertion of assertionsOfFile) {
      cases += 1
      const status = assertion.status === 'failed'
        ? STATUS.FAIL
        : assertion.status === 'passed' ? STATUS.PASS : STATUS.SKIP
      const reason = status === STATUS.FAIL
        ? (file.message || (assertion.failureMessages ?? []).join(' ') || '失败')
        : status === STATUS.SKIP ? '用例被跳过' : 'ok'
      add('vitest', `${rel}::${assertion.title}`, status, reason)
    }
    if (assertionsOfFile.length === 0) {
      add('vitest', rel, file.status === 'failed' ? STATUS.FAIL : STATUS.PASS, file.message || file.status)
    }
  }
  if (cases === 0) add('vitest', 'report', STATUS.BLOCKED, 'JSON 报告没有任何用例')
}
rmSync(vitestDir, { recursive: true, force: true })

console.log('\n== 4/12 真浏览器布局检查 ==')
for (const [script, extra] of LAYOUT) {
  const result = run([script, ...extra], script)
  if (!result.ok) {
    add('layout', script, STATUS.FAIL, lastLines(result.output))
  } else if (/^NOT_APPLICABLE\b/m.test(result.output)) {
    add('layout', script, STATUS.NOT_APPLICABLE, firstLine(result.output))
  } else if (/^SKIP\b/m.test(result.output)) {
    add('layout', script, STATUS.SKIP, firstLine(result.output))
  } else {
    add('layout', script, STATUS.PASS, 'ok')
  }
}

console.log('\n== 5/12 语义基线 ==')
const zcodeBaseline = run(['scripts/verify-zcode-baseline.mjs'], 'verify-zcode-baseline')
add(
  'semantic-baseline',
  'verify-zcode-baseline',
  zcodeBaseline.ok ? STATUS.PASS : STATUS.FAIL,
  zcodeBaseline.ok ? 'ok' : lastLines(zcodeBaseline.output),
)

console.log('\n== 6/12 产物 manifest ==')
// 干净检出没有 dist/（gitignore）；产物 manifest 与干净构建都需要它，先补一次构建。
if (!existsSync(join(root, 'dist', 'client.js'))) {
  console.log('· dist/ 不存在，先构建一次（npm run build）…')
  const bootstrap = spawnSync('npm', ['run', 'build'], { cwd: root, stdio: 'inherit' })
  if (bootstrap.status !== 0) {
    add('artifact-manifest', 'dist-bootstrap', STATUS.FAIL, `npm run build 退出 ${bootstrap.status ?? 'unknown'}`)
  }
}
const artifactManifest = run(['scripts/verify-artifact-manifest.mjs', '--no-files'], 'verify-artifact-manifest')
add(
  'artifact-manifest',
  'verify-artifact-manifest',
  artifactManifest.ok ? STATUS.PASS : STATUS.FAIL,
  artifactManifest.ok
    ? (artifactManifest.output.includes('⚠ 仓库 ↔ 部署位') ? 'dist/tarball 一致；部署位漂移仅报告' : 'ok')
    : lastLines(artifactManifest.output),
)

console.log('\n== 7/12 干净构建 ==')
if (skipCleanBuild) {
  console.log('· --skip-clean-build：跳过隔离构建（CI 必须启用，不传该参数）')
} else {
  const cleanBuild = run(['scripts/verify-clean-build.mjs'], 'verify-clean-build')
  add(
    'clean-build',
    'verify-clean-build',
    cleanBuild.ok ? STATUS.PASS : STATUS.FAIL,
    cleanBuild.ok ? 'ok' : lastLines(cleanBuild.output),
  )
}

console.log('\n== 8/12 上游哨兵 ==')
const asarSentinel = run(['scripts/verify-asar-freshness.mjs'], 'verify-asar-freshness')
if (asarSentinel.ok && /^NOT_APPLICABLE\b/m.test(asarSentinel.output)) {
  add('sentinel', 'no-zcode', STATUS.NOT_APPLICABLE, firstLine(asarSentinel.output))
} else {
  add(
    'sentinel',
    'verify-asar-freshness',
    asarSentinel.ok ? STATUS.PASS : STATUS.FAIL,
    asarSentinel.ok ? 'ok' : lastLines(asarSentinel.output),
  )
}

console.log('\n== 9/12 设计文档 ==')
const designDocs = run(['scripts/verify-design-docs.mjs'], 'verify-design-docs')
add(
  'design-docs',
  'verify-design-docs',
  designDocs.ok ? STATUS.PASS : STATUS.FAIL,
  designDocs.ok ? 'ok' : lastLines(designDocs.output),
)

console.log('\n== 10/12 偏离登记 ==')
const deviations = run(['scripts/verify-deviations.mjs'], 'verify-deviations')
add(
  'deviations',
  'verify-deviations',
  deviations.ok ? STATUS.PASS : STATUS.FAIL,
  deviations.ok ? 'ok' : lastLines(deviations.output),
)
const deviationsGenerated = run(['scripts/generate-deviations.mjs', '--check'], 'generate-deviations --check')
add(
  'deviations',
  'generate-deviations --check',
  deviationsGenerated.ok ? STATUS.PASS : STATUS.FAIL,
  deviationsGenerated.ok ? 'ok' : lastLines(deviationsGenerated.output),
)

console.log('\n== 11/12 黄金样本 ==')
const goldenVerify = run(['scripts/verify-golden-samples.mjs'], 'verify-golden-samples')
add(
  'golden',
  'verify-golden-samples',
  goldenVerify.ok ? STATUS.PASS : STATUS.FAIL,
  goldenVerify.ok ? firstLine(goldenVerify.output) : lastLines(goldenVerify.output),
)
const goldenIndex = run(['scripts/generate-golden-index.mjs', '--check'], 'generate-golden-index --check')
add(
  'golden',
  'generate-golden-index --check',
  goldenIndex.ok ? STATUS.PASS : STATUS.FAIL,
  goldenIndex.ok ? 'ok' : lastLines(goldenIndex.output),
)
// 2026-12-06（4.5-A）：活体规则门禁。把已批准黄金样本对应的
// 「ZCode 采集 ↔ DSH 采集」对比接进 gate；采集文件缺失时为 N/A（干净检出）。
const liveRules = run(['scripts/verify-live-rules.mjs'], 'verify-live-rules')
if (liveRules.ok && /^· live-rules：.*不适用/m.test(liveRules.output)) {
  add('golden', 'verify-live-rules', STATUS.NOT_APPLICABLE, firstLine(liveRules.output))
} else {
  add(
    'golden',
    'verify-live-rules',
    liveRules.ok ? STATUS.PASS : STATUS.FAIL,
    liveRules.ok ? firstLine(liveRules.output) : lastLines(liveRules.output),
  )
}

console.log('\n== 12/13 角色级升级 diff ==')
// 2026-12-07（5.5）：把 role-diff 接进快速门禁，作为**诊断**而非判罚。
//
// 判定口径（与 sentinel lane 同模式）：
//   - asar 缺失（CI / 其他机器）→ NOT_APPLICABLE，走允许清单；
//   - exit 2（asar 损坏 / 基线不可读）→ BLOCKED，这是真的坏输入；
//   - exit 1（有角色变化）→ **PASS + 报告**：上游升级是待人工裁决的输入，
//     不是本仓库的回归。真正的"上游变了没处理"由 sentinel lane 硬失败。
//
// 为什么 exit 1 不 FAIL：role-diff 的价值是"把变化归到角色级供人看"。把它变成
// 硬失败会让升级期间日常门禁长期红，逼人加豁免——那正是 5.5 要防的"洗绿"。
const roleDiff = run(['scripts/role-diff.mjs'], 'role-diff')
if (/NOT_APPLICABLE/.test(roleDiff.output)) {
  add('role-diff', 'no-zcode', STATUS.NOT_APPLICABLE, firstLine(roleDiff.output))
} else if (/FAIL role-diff/.test(roleDiff.output)) {
  add('role-diff', 'role-diff', STATUS.BLOCKED, lastLines(roleDiff.output))
} else if (/asar 与批准基线一致/.test(roleDiff.output)) {
  add('role-diff', 'same-as-approved', STATUS.PASS, 'asar 与批准基线同源，角色变化 0')
} else {
  add('role-diff', 'upstream-drift', STATUS.PASS, `${firstLine(roleDiff.output)}（仅报告，判定由 sentinel 与人）`)
}

console.log('\n== 13/13 文档治理 ==')
const docGovernance = run(['scripts/verify-doc-governance.mjs'], 'verify-doc-governance')
add(
  'doc-governance',
  'verify-doc-governance',
  docGovernance.ok ? STATUS.PASS : STATUS.FAIL,
  docGovernance.ok ? 'ok' : lastLines(docGovernance.output),
)

// 阶段 6.2：锚点治理账本。断言套件里的 tests/anchor-governance.assert.ts 已守字段合法性；
// 这里再跑一次生成器本身，让「hard-check/warning/reference 分布 + owner 未知数」在 gate
// 汇总里有一行读数——只看断言 PASS 看不出「账本正在退化成一片 unknown」这种趋势。
console.log('\n== 锚点治理 ==')
const anchorGovernance = run(['scripts/anchor-governance.mjs'], 'anchor-governance')
add(
  'anchor-governance',
  'ledger',
  anchorGovernance.ok ? STATUS.PASS : STATUS.FAIL,
  anchorGovernance.ok
    ? (anchorGovernance.output.split('\n').find(line => line.startsWith('  hard-check'))?.trim() ?? 'ok')
    : lastLines(anchorGovernance.output),
)

// 阶段 6.5：性能 lane。用版本化夹具跑三次，输出波动范围与阈值判定。
// 需要 chromium：拿不到就报 SKIP（走允许清单，带到期日），绝不静默 PASS——
// 「没测」和「测了通过」在性能这件事上必须分开，否则回归永远不会被看见。
/*
 * 阶段 1.8「test:tools 纳入 gate」——此前 gate 只跑 assertions（*.assert.*）与 vitest（*.spec.ts），
 * **完全不跑 node:test（*.test.mjs）**。那 46 个文件、225 个用例（tree-keyboard 快照恢复、
 * clean-build 隔离构建、锚点哨兵生命周期、性能夹具确定性…）在 gate 里从未执行过，
 * 只有单独 `npm run test:tools` 时才跑。这是本仓库最宽的一处门禁缺口。
 */
/*
 * 阶段 2「矩阵与基线中的偏离结论解析到 D-ID」：deviations.json 的 42 条记录各自声明了
 * componentRefs（影响哪些组件），这里校验 components.json 的组件级 deviationIds 与之双向一致。
 * 不做这一步时，从组件出发查不到「这个状态为什么和 ZCode 不一样」，只能反着翻 42 条记录。
 */
console.log('\n== 偏离 ↔ 组件链接 ==')
const deviationLinks = run(['--import', 'tsx', 'scripts/link-deviations.mjs'], 'link-deviations')
add(
  'deviations',
  'component-links',
  deviationLinks.ok ? STATUS.PASS : STATUS.FAIL,
  deviationLinks.ok ? (deviationLinks.output.trim().split('\n').pop() ?? 'ok') : lastLines(deviationLinks.output),
)

console.log('\n== node:test 工具链 ==')
/*
 * 读 package.json 时允许失败：gate 的自测夹具（tests/gate-selftest.test.mjs）会造一个
 * 只有 scripts/ 与 node_modules/ 的最小仓库，没有 package.json。那种情况下
 * 「没有 node:test 可跑」是正确结论，不该判红——但要显式记成 SKIP 而不是 PASS，
 * 否则夹具里的门禁会假装这层覆盖存在。
 */
let toolsFiles = []
try {
  const toolsScript = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).scripts?.['test:tools'] ?? ''
  toolsFiles = toolsScript.replace(/^node --test\s*/, '').split(/\s+/).filter(Boolean)
} catch { /* 无 package.json：最小夹具仓库 */ }
const toolsLane = toolsFiles.length === 0
  ? { ok: true, skipped: true, output: '无 package.json 或没有 test:tools 脚本' }
  /*
   * 必须带 `--import tsx`：其中三个文件（client-late-callbacks / host-effect-transaction /
   * session-migration-host）会 import `.tsx` 源码，裸 node 会报 ERR_UNKNOWN_FILE_EXTENSION。
   * `npm run test:tools` 能过是因为 npm 环境里 tsx 已注册——gate 自己 spawn 时没有，
   * 所以第一次接进 gate 时这三个文件整文件失败。
   */
  : run(['--import', 'tsx', '--test'].concat(toolsFiles), 'test-tools')
add(
  'test-tools',
  'node-test',
  toolsLane.skipped === true ? STATUS.SKIP : toolsLane.ok ? STATUS.PASS : STATUS.FAIL,
  toolsLane.skipped === true
    ? toolsLane.output
    : toolsLane.ok
      ? (toolsLane.output.split('\n').filter(line => /^# (tests|pass|fail)/.test(line)).map(line => line.replace(/^# /, '')).join(' / ') || 'ok')
      : lastLines(toolsLane.output),
)

console.log('\n== 性能 lane ==')
/*
 * 三个场景各跑一遍（阶段 6.5 要求的运行形态）：
 *   default  490 步 / 约 2.3 万节点——日常会话
 *   large   1040 步 / 约 5 万节点——超长会话
 *   subagent 490 步 / 嵌套子代理卡片——同轮多子代理
 * 用一份夹具放大只能证明线性外推，所以三种形状必须分开测。
 */
for (const scenario of ['default', 'large', 'subagent']) {
  const perfLane = run(['scripts/perf-lane.mjs', '--json', '--scenario', scenario], `perf-lane-${scenario}`)
  let perfSummary = ''
  try {
    const parsed = JSON.parse(perfLane.output.slice(perfLane.output.indexOf('{')))
    perfSummary = parsed.environment === undefined
      ? ''
      : `p95 ${Math.max(...parsed.runs.map(run => run.p95))}ms / 波动 ${(parsed.spread.ratio * 100).toFixed(1)}% / ${parsed.runs[0]?.nodes ?? 0} 节点`
  } catch { /* 输出不是 JSON：下面按失败处理 */ }
  if (perfLane.ok) {
    add('perf-lane', scenario, STATUS.PASS, perfSummary || 'ok')
    continue
  }
  if (/无法启动 chromium|Cannot find module 'playwright'|Executable doesn't exist/.test(perfLane.output)) {
    // 环境没有浏览器：这是「没测」，不是「不适用」；状态用 SKIP，靠允许清单给出到期日。
    add('perf-lane', scenario, STATUS.SKIP, `无 chromium，未执行（${lastLines(perfLane.output).slice(0, 100)}）`)
    continue
  }
  add('perf-lane', scenario, STATUS.FAIL, lastLines(perfLane.output))
}

/*
 * 阶段 6.6：可访问性与响应式矩阵。
 *
 * 这两项都**依赖活宿主**（9223 上跑着的 DSH）。没开就报 SKIP 走允许清单——
 * 「没测」和「测了通过」必须分开，尤其 a11y：一个静默的 PASS 会让无障碍回归永远不被发现。
 *
 * 只把**插件自己的**控件问题判成失败（脚本内部按 dcu- 前缀分栏）；宿主/第三方的问题
 * 如实打印但不阻断，因为本插件改不了它们。
 */
console.log('\n== 可访问性 / 响应式 ==')
for (const [lane, script, label] of [
  ['a11y-live', 'scripts/verify-a11y-live.mjs', 'live-audit'],
  ['responsive-live', 'scripts/verify-responsive-matrix.mjs', 'viewport-matrix'],
]) {
  const result = run(['--import', 'tsx', script, '--port', '9223'], lane)
  if (result.ok) {
    add(lane, label, STATUS.PASS, lastLines(result.output).split('\n').filter(Boolean)[0] ?? 'ok')
    continue
  }
  /*
   * 2026-12-27：这条判定此前是 /…|connect/i。
   * - 无边界的 connect 会把任何输出里带 connect / Connection / disconnect 的**真实回归**降级成 SKIP；
   * - 而脚本在没有宿主时的真实输出是 zcode-cdp 的「[FAIL] 连不上 9223 端口，也没有找到 DevToolsActivePort
   *   文件」，四个旧备选一个都不命中——干净检出 / CI 上其实落到了下面的 FAIL 分支。
   * 现在只认精确的错误码与脚本自己的提示语。
   */
  if (/EADDRNOTAVAIL|ECONNREFUSED|没有可用的调试端口|\[FAIL\] 连不上 \d+ 端口/.test(result.output)) {
    add(lane, label, STATUS.SKIP, `活宿主不可用（9223 未开），未执行：${lastLines(result.output).slice(0, 100)}`)
    continue
  }
  /*
   * 活体测的是**部署位**的构建，不是仓库源码。源码里的修复没部署时，这里必然红——
   * 那条红说明的是「工作树领先于部署」，不是「回归」。
   *
   * 两者必须分开，否则会出现两种坏结果：要么每次改完源码 gate 就红（逼人忽略这条 lane），
   * 要么把这类红也记成 PASS（真正回归时看不出来）。做法：比对部署位指纹与仓库 lib 指纹，
   * 不一致就报 SKIP 并写明「工作树领先于部署，先 npm run deploy」。
   */
  // --require：默认模式只报告不失败（exit 0），拿它做分支判断会永远走「一致」那一支。
  const parity = run(['scripts/verify-deploy-parity.mjs', '--require'], 'deploy-parity')
  if (!parity.ok) {
    add(lane, label, STATUS.SKIP, `部署位与仓库 lib 不一致（工作树领先），活体测的是旧构建；先 npm run build && npm run sync:repo && npm run deploy。${lastLines(result.output).slice(0, 90)}`)
    continue
  }
  add(lane, label, STATUS.FAIL, lastLines(result.output))
}

let allowlist
try {
  allowlist = loadAllowlist(root)
} catch (error) {
  console.error(`\n✗ 允许清单不可用：${error.message}`)
  process.exit(1)
}

const summary = summarize(results, { allowlist })
if (skipCleanBuild) console.log('· 干净构建 lane 未执行（--skip-clean-build）；CI 必须启用。')
console.log(formatSummary(summary))
process.exit(summary.exitCode)
