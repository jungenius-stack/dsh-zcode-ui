/**
 * 本地门禁：把「能自动跑的真检查」串成一条命令，供 pre-push 钩子与将来的 CI 共用。
 *
 * 设计原则与 tests/run-assertions.mjs 一致：**跑完全部再汇总**，已知红项显式登记
 * （下面两张表），不静默跳过、也不因为存量红项挡住正常提交；只有**新增**失败才拦截。
 * 登记项一旦转绿会主动提示移除。全部红项与原因见 docs/KNOWN-ISSUES.md §3 / §6。
 *
 * 四步全在这里：类型检查 → 断言套件 → vitest → 真浏览器布局检查。
 * 耗时与用例数以 docs/BASELINE.md 的实跑快照为准，本文件不写死数字（写死必腐烂，见 2026-10-19 体检）。
 *
 * 未纳入的检查及原因见 docs/KNOWN-ISSUES.md §6：
 *   - 需要活宿主的四个脚本（verify-compat-host / verify-settings-exit /
 *     verify-session-features-host / verify-workspace-shortcuts-host）：
 *     依赖 DCU_DSH_URL 等环境与隔离 profile。
 *
 * 历史更正（2026-10-19）：此前这里写着「vitest 本机缺 rolldown 原生绑定，起不来」，
 * 与下面第 3 步的代码直接矛盾——vitest 一直在跑。「缺绑定」早已查明是误判，
 * 真因是 Node 24 的代码签名（macOS 报 different Team IDs），见 KNOWN-ISSUES §5。
 */
import { spawnSync } from 'node:child_process'

const NODE = process.execPath

/**
 * 已登记的断言套件失败（见 KNOWN-ISSUES §3）。2026-10-12 清空：
 * 原先 3 项上游漂移已修（另有 34 处 Codex 时代视觉模式随之一并重定基）。
 * 通过 / 跳过 / 总数见 docs/BASELINE.md，不在注释里写死。
 */
const KNOWN_RED_ASSERT = []

/** 已登记的真浏览器布局失败（见 KNOWN-ISSUES §6）。2026-10-12 清空：LAYOUT 全部转绿。 */
const KNOWN_RED_LAYOUT = []

/**
 * 已登记的 vitest 失败文件（见 KNOWN-ISSUES §9）。2026-10-12 清空：
 * 首测的 20 个用例已逐条定性并修复（全部为测试侧问题）。
 * 文件数与用例数见 docs/BASELINE.md，不在注释里写死。
 */
const KNOWN_RED_VITEST_FILES = []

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
  const result = spawnSync(NODE, args, { encoding: 'utf8', env: { ...process.env, NO_COLOR: '1', FORCE_COLOR: '0' } })
  const seconds = ((Date.now() - started) / 1000).toFixed(1)
  const output = stripAnsi(`${result.stdout ?? ''}${result.stderr ?? ''}`).trim()
  const ok = result.status === 0
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}  (${seconds}s)`)
  if (!ok && output !== '') console.log(output.split('\n').slice(-6).map(line => `      ${line}`).join('\n'))
  return { ok, output }
}

console.log('== 1/4 类型检查 ==')
const typecheck = run(['node_modules/typescript/bin/tsc', '--noEmit'], 'tsc --noEmit')

console.log('\n== 2/4 断言套件（tests/run-assertions.mjs）==')
const assertions = run(['tests/run-assertions.mjs'], 'run-assertions')
const failedAsserts = (/已失败：(.+)/.exec(assertions.output)?.[1] ?? '')
  .split('、').map(name => name.trim()).filter(Boolean)
const newAssertFailures = failedAsserts.filter(name => !KNOWN_RED_ASSERT.includes(name))
// 无法判定：进程非零退出，但没能从输出里解析出失败清单（脚本本身崩了、被信号杀掉、或汇总格式变了）。
// 此时 failedAsserts 为空会被读成「0 项失败」——必须显式拦下，否则崩溃会被当成通过。
const assertUndecided = !assertions.ok && failedAsserts.length === 0
const assertedGreen = KNOWN_RED_ASSERT.filter(name => !failedAsserts.includes(name))

console.log('\n== 3/4 vitest（tests/**/*.spec.ts）==')
// worker 数上限：vitest 默认按 CPU 数起 fork，每个 fork 再拉一套 jsdom 环境。本机 10 核
// 满载（多会话并行）时默认 10 worker 会大面积「Timeout waiting for worker to respond」，
// 进程非零退出却解析不到失败文件——正是下面 vitestUndecided 要拦的形态。
// 4 是实测平衡点（2026-10-19 复测：load 6 时 4 worker 15.0s / 2 worker 24.9s，均 56 文件全绿），
// 所以**不要**为了"减少超时"而调低它——那只会让门禁更慢，且修不了真正的失败原因。
// 可用 VITEST_MAX_WORKERS 覆盖（CI 机器核多负载低时可以放宽）。
//
// 已知启动期失败：vitest 加载 vitest.config.ts 时会写 node_modules/.vite-temp/。
// 只读文件系统或受限沙箱下这里直接 EPERM，进程秒退且**一个用例都没跑**——
// 这种形态极易被误读成"负载太高导致超时"，进而去调 worker 数（无效）。
// --configLoader runner 让 config 以模块方式加载、不落盘，是该形态的正解；
// 它只在配置需要被转译时才有差异，健康环境下与默认行为等价（2026-10-19 实测两次全绿）。
const vitest = run(
  ['node_modules/vitest/vitest.mjs', 'run', '--configLoader', 'runner', `--maxWorkers=${process.env.VITEST_MAX_WORKERS ?? 4}`],
  'vitest run',
)
// 环境错（用错 Node 导致原生绑定被 macOS 签名拦住）必须显式拦下，不能当"通过"。
const vitestEnvBroken = /Cannot find native binding|different Team IDs/.test(vitest.output)
const vitestFailedFiles = [...new Set([...vitest.output.matchAll(/^\s*FAIL\s+(tests\/\S+\.spec\.ts)/gm)].map(match => match[1]))]
// 只读文件系统 / 受限沙箱：vitest 连配置都没加载完就退，一个用例都没跑。
// 与"负载超时"是完全不同的病因，必须分开报，否则会把人引去调 worker 数（无效处方）。
const vitestEnvUnwritable = /EPERM|EACCES|EROFS|read-only file system/.test(vitest.output) && vitestFailedFiles.length === 0
const newVitestFailures = vitestFailedFiles.filter(file => !KNOWN_RED_VITEST_FILES.includes(file))
const vitestGreen = KNOWN_RED_VITEST_FILES.filter(file => !vitestFailedFiles.includes(file))
// 同上一处：EPERM / OOM / 配置报错等**未列入白名单**的启动崩溃，进程非零退出但解析不到 FAIL 文件，
// 原先会直接落到「全部通过」分支（实测过：沙箱不让写 node_modules 时触发 EPERM，汇总行照打「全部通过」）。
const vitestUndecided = !vitest.ok && !vitestEnvBroken && vitestFailedFiles.length === 0

console.log('\n== 4/4 真浏览器布局检查 ==')
const redLayout = new Set(KNOWN_RED_LAYOUT.map(entry => entry.script))
const newLayoutFailures = []
let layoutPassed = 0
for (const [script, extra] of LAYOUT) {
  const { ok } = run([script, ...extra], script)
  if (ok) layoutPassed += 1
  if (ok && redLayout.has(script)) console.log(`      ↑ 已转绿：请从 scripts/gate.mjs 的 KNOWN_RED_LAYOUT 移除 ${script}`)
  if (!ok && !redLayout.has(script)) newLayoutFailures.push(script)
}
for (const name of assertedGreen) console.log(`      ↑ 已转绿：请从 scripts/gate.mjs 的 KNOWN_RED_ASSERT 移除 ${name}`)
for (const file of vitestGreen) console.log(`      ↑ 已转绿：请从 scripts/gate.mjs 的 KNOWN_RED_VITEST_FILES 移除 ${file}`)

console.log('\n== 上游哨兵 ==')
// 2026-11-02 夜跑批次 8：ZCode 上游哈希哨兵（CODE-030 防线）——装机 asar 的 styles-*.css
// 与 docs/baseline.json 登记的哈希比对，上游静默更新立刻红，逼一次全量真值重对照。
// 刻意**不进**上面的 LAYOUT 数组：baseline.mjs 会校验 LAYOUT 与 package.json 的 test:layout
// 清单一致，而 package.json 在禁触清单里（版本三方）——所以哨兵在这里独立跑。
// 本机没装 ZCode（CI）时脚本自跳过（exit 0），不挡 CI。哨兵红没有 KNOWN_RED 豁免：
// 它是行动信号（需要全量重对照），不是可以挂着等修的存量债。
const asarSentinel = run(['scripts/verify-asar-freshness.mjs'], 'verify-asar-freshness')
// verify-asar-freshness 的既有无 ZCode 分支输出 SKIP；汇总时明确标为 NOT_APPLICABLE。
const asarNotApplicable = asarSentinel.ok && (/^NOT_APPLICABLE\b/m.test(asarSentinel.output)
  || /^SKIP verify-asar-freshness.*未装 ZCode/m.test(asarSentinel.output))

console.log('\n== 语义基线 ==')
// 2026-12-03（阶段 1.5）：基线角色、已提交证据、实现消费点三类一起校验。
// 刻意不进 LAYOUT 数组：baseline.mjs 会校验 LAYOUT 与 test:layout 清单一致，
// 而这里需要的是独立门禁项，不是真浏览器布局脚本。
const zcodeBaseline = run(['scripts/verify-zcode-baseline.mjs'], 'verify-zcode-baseline')

console.log('\n== 汇总 ==')
console.log(`类型检查：${typecheck.ok ? '通过' : '失败'}`)
console.log(assertUndecided
  ? '断言套件：**无法判定**——进程非零退出但没有解析到失败清单，请手动跑 `node tests/run-assertions.mjs` 看真实原因'
  : `断言套件：已登记失败 ${failedAsserts.length} 项，新增失败 ${newAssertFailures.length} 项`)
console.log(vitestEnvBroken
  ? 'vitest：**环境错误**——当前 Node 加载不了 rolldown 原生绑定，见 docs/KNOWN-ISSUES.md §5（不要把 DSH 自带 Node 24 放到 PATH 前面）'
  : vitestEnvUnwritable
    ? 'vitest：**环境错误**——写不了 node_modules/.vite-temp（只读文件系统或受限沙箱），一个用例都没跑。这不是负载超时，调 VITEST_MAX_WORKERS 无效；请在可写的检出里重跑，或直接用 `npm run test:unit` 复核'
    : vitestUndecided
      ? 'vitest：**无法判定**——进程非零退出但没有解析到失败文件，请手动跑 `npm run test:unit` 看真实原因'
      : vitestFailedFiles.length === 0
        ? 'vitest：全部通过'
        : `vitest：${vitestFailedFiles.length} 个文件失败（已登记 ${vitestFailedFiles.filter(file => KNOWN_RED_VITEST_FILES.includes(file)).length} 个）/ 新增 ${newVitestFailures.length} 个`)
console.log(`布局检查：${layoutPassed} 通过 / ${KNOWN_RED_LAYOUT.length} 已登记红项 / ${newLayoutFailures.length} 新增失败（共 ${LAYOUT.length} 项）`)
console.log(`上游哨兵：${asarNotApplicable ? 'NOT_APPLICABLE（本机未装 ZCode）' : asarSentinel.ok ? '通过' : '失败'}（装机 asar styles 哈希 vs 基线）`)
console.log(`语义基线：${zcodeBaseline.ok ? '通过' : '失败'}（角色 / 已提交证据 / 实现消费点）`)
console.log('未纳入本档：四个需要活宿主的脚本（verify-compat-host / verify-settings-exit / verify-session-features-host / verify-workspace-shortcuts-host）—— 它们由重型档 npm run gate:host 覆盖，见 docs/KNOWN-ISSUES.md §10.3')

const blocked = !typecheck.ok || vitestEnvBroken || vitestEnvUnwritable || assertUndecided || vitestUndecided || newAssertFailures.length > 0
  || newVitestFailures.length > 0 || newLayoutFailures.length > 0 || !asarSentinel.ok || !zcodeBaseline.ok
if (blocked) {
  if (newAssertFailures.length > 0) console.log(`\n新增断言失败（门禁拦截）：${newAssertFailures.join('、')}`)
  if (newVitestFailures.length > 0) console.log(`\n新增 vitest 失败文件（门禁拦截）：${newVitestFailures.join('、')}`)
  if (newLayoutFailures.length > 0) console.log(`\n新增布局失败（门禁拦截）：${newLayoutFailures.join('、')}`)
  if (!asarSentinel.ok) console.log('\n上游哨兵失败（门禁拦截）：ZCode asar 已更新，需全量重对照后跑 node --import tsx scripts/baseline.mjs 重登基线。')
  if (!zcodeBaseline.ok) console.log('\n语义基线失败（门禁拦截）：见上方 verify-zcode-baseline 输出；不得用跳过证据校验解决。')
  if (!typecheck.ok) console.log('\n类型检查失败（门禁拦截）。')
  if (vitestEnvBroken) console.log('\nvitest 未能运行（环境错误，门禁拦截）：请按 docs/KNOWN-ISSUES.md §5 换用 22.22.2-6 或 PATH 上的 Node 22。')
  if (vitestEnvUnwritable) console.log('\nvitest 未能运行（环境错误，门禁拦截）：当前检出不可写 node_modules，vitest 起不来——这不是负载问题。')
  process.exit(1)
}
console.log('\n门禁通过：无新增失败。')
