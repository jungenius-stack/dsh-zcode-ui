/**
 * 阶段 5 回归：角色解析图、主题层提取、颜色归一化、角色级 diff。
 *
 * 这些用例的核心目的不是"跑通"，而是锁住三个曾经做错的口径：
 *   1. 主题层优先级（`:root` 基底 vs `.theme-zai-light` 覆盖层）；
 *   2. 颜色归一化（oklch / 8 位 hex / color-mix）；
 *   3. added 只统计语义候选（不把 Tailwind 原始层算成新增角色）。
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import {
  buildRoleResolution,
  cssVariableCandidates,
  effectiveVariables,
  extractThemedCssVariables,
  kebab,
  normalizeColor,
  resolveVariable,
  extractJsSignals,
  diffJsSignals,
} from '../scripts/lib/role-resolution.mjs'
import { buildRoleDiff, extractAlpha } from '../scripts/role-diff.mjs'

const REPO = dirname(dirname(fileURLToPath(import.meta.url)))
const BASELINE = JSON.parse(readFileSync(join(REPO, 'docs/baselines/zcode-4.1.2.json'), 'utf8'))

/** 构造一个最小 CSS：同时含基底与主题层，用于验证优先级。 */
const SAMPLE_CSS = `
:root,:host{--color-background:var(--color-neutral-50);--color-neutral-50:#fafafa;--color-brand:#000;--color-unused-base:#123456}
.theme-zai-light{--color-background:#f8f8f8;--color-brand:#000}
.theme-zai-dark{--color-background:#161616;--color-brand:#fff}
`

test('主题层优先：.theme-zai-light 覆盖 :root 基底', () => {
  const buckets = extractThemedCssVariables(SAMPLE_CSS)
  const light = effectiveVariables(buckets, 'light')
  // 基底是 var(--color-neutral-50)=#fafafa，但覆盖层是 #f8f8f8 —— 必须取后者。
  assert.equal(light.get('--color-background'), '#f8f8f8')
  const dark = effectiveVariables(buckets, 'dark')
  assert.equal(dark.get('--color-background'), '#161616')
})

test('主题层缺失时回落基底', () => {
  const buckets = extractThemedCssVariables(':root{--only-in-base:42px}')
  assert.equal(effectiveVariables(buckets, 'light').get('--only-in-base'), '42px')
})

test('var() 链解析：--a → var(--b) → 字面值', () => {
  const vars = new Map([['--a', 'var(--b)'], ['--b', 'oklch(20.5% 0 0)']])
  assert.equal(resolveVariable('var(--a)', vars).value, 'oklch(20.5% 0 0)')
})

test('var() 链中断时给出 missing，不猜值', () => {
  const result = resolveVariable('var(--nope)', new Map())
  assert.equal(result.missing, '--nope')
})

test('颜色归一化：oklch / 短 hex / 8 位 hex / color-mix', () => {
  // oklch(20.5% 0 0) 与基线 foreground 的 #171717 必须等价。
  assert.equal(normalizeColor('oklch(0.205 0 0)'), '#171717')
  assert.equal(normalizeColor('#fff'), '#ffffff')
  assert.equal(normalizeColor('#0d0d0d1a'), 'rgba(13,13,13,0.102)')
  assert.equal(normalizeColor('color-mix(in oklab, #171717 70%, transparent)'), 'rgba(23,23,23,0.7)')
})

test('alpha 提取：color-mix / rgba / 8 位 hex', () => {
  assert.equal(extractAlpha('color-mix(in oklab, #171717 70%, transparent)'), 0.7)
  assert.equal(extractAlpha('rgba(23,23,23,0.702)'), 0.702)
  assert.equal(extractAlpha('#0d0d0d1a'), Math.round((0x1a / 255) * 1000) / 1000)
  assert.equal(extractAlpha('#171717'), null)
})

test('kebab 与候选变量名', () => {
  assert.equal(kebab('tooltipForeground'), 'tooltip-foreground')
  assert.deepEqual(cssVariableCandidates('colors', 'background'), ['--color-background', '--background'])
})

test('角色解析：能映射的映射，不能映射的进 unmapped 且带原因', () => {
  const vars = new Map([['--color-background', '#f8f8f8']])
  const r = buildRoleResolution({ baseline: BASELINE, cssVariables: vars })
  const background = r.resolved.find(x => x.roleId === 'colors.background')
  assert.equal(background.mode, 'css-variable')
  assert.equal(background.signal, '--color-background')
  const unmapped = r.resolved.filter(x => x.mode === 'unmapped')
  assert.ok(unmapped.length > 0)
  for (const entry of unmapped) assert.ok(typeof entry.reason === 'string' && entry.reason !== '')
})

test('diff：asar 与基线同源时零角色变化（口径正确的判据）', () => {
  // 构造"与基线完全一致"的 CSS：所有已映射角色都给出基线值。
  const vars = new Map()
  for (const [category, roles] of Object.entries(BASELINE.roles)) {
    for (const [name, role] of Object.entries(roles)) {
      const computed = role.computed
      let value = null
      if (typeof computed === 'string') value = computed
      else if (computed !== null && typeof computed === 'object') {
        value = computed.light ?? computed.lightApprox ?? computed.lightLive ?? null
        if (value === null && computed.lightAlpha !== undefined) {
          value = `color-mix(in oklab, #171717 ${Math.round(computed.lightAlpha * 100)}%, transparent)`
        }
      }
      if (value === null) continue
      const candidates = cssVariableCandidates(category, name)
      vars.set(candidates[0], String(value))
    }
  }
  const diff = buildRoleDiff({ baseline: BASELINE, cssVariables: vars })
  assert.deepEqual(diff.changed, [], `同源输入不得报角色变化：${JSON.stringify(diff.changed.slice(0, 3))}`)
  assert.equal(diff.ok, true)
})

test('diff：改了已消费角色必须报 changed', () => {
  const vars = new Map([['--color-background', '#f8f8f8']])
  const diff = buildRoleDiff({ baseline: BASELINE, cssVariables: vars })
  assert.deepEqual(diff.changed, [])
  // 把值改掉就必须报。
  const mutated = new Map([['--color-background', '#ff0000']])
  const diff2 = buildRoleDiff({ baseline: BASELINE, cssVariables: mutated })
  const hit = diff2.changed.find(c => c.roleId === 'colors.background')
  assert.ok(hit !== undefined, '改了 colors.background 必须进 changed')
  assert.equal(hit.expected, '#f8f8f8')
  assert.equal(hit.actual, '#ff0000')
})

test('diff：Tailwind 原始层不得进入 added', () => {
  // 只给色板与框架变量，基线没有对应角色 —— added 必须为空。
  const vars = new Map([
    ['--color-red-500', 'oklch(63.7% .237 25.331)'],
    ['--color-neutral-50', 'oklch(98.5% 0 0)'],
    ['--color-black', '#000'],
    ['--spacing', '0.25rem'],
    ['--container-lg', '32rem'],
    ['--text-xs', '0.75rem'],
    ['--blur-md', '12px'],
  ])
  const diff = buildRoleDiff({ baseline: BASELINE, cssVariables: vars })
  assert.deepEqual(diff.added, [], `原始层变量不得算作新增角色：${JSON.stringify(diff.added)}`)
})

test('diff：新的语义颜色必须进 added', () => {
  const vars = new Map([['--color-background', '#f8f8f8'], ['--color-header', '#ffffff']])
  const diff = buildRoleDiff({ baseline: BASELINE, cssVariables: vars })
  const added = diff.added.find(a => a.signal === '--color-header')
  assert.ok(added !== undefined, '--color-header 是基线没有的语义色，必须进 added')
})

test('噪声比：角色 0 变化时为 null（不是 0，避免误读成"完美"）', () => {
  const vars = new Map([['--color-red-500', '#f00']])
  const diff = buildRoleDiff({ baseline: BASELINE, cssVariables: vars })
  assert.equal(diff.stats.rolesChanged, 0)
  assert.equal(diff.stats.noiseRatio, null)
})

// ── 阶段 5.1 第 3 类验证：JS-only 升级必须被发现 ─────────────────────────────
// 背景：部分角色不是 CSS 变量驱动，而是 JS 里夹取/计算的常量。实测 ZCode 4.1.2 的
// styles-CcuRr74i.js 里有 `Math.min(20,Math.max(12,Math.round(e))):14` 与
// `setProperty("--ui-font-size", ...)`，对应基线 typography.uiFontSizeBase
// = { defaultPx: 14, minPx: 12, maxPx: 20 }。

const JS_OK = 'function qf(e){return Math.min(20,Math.max(12,Math.round(e))):14}function Jf(e){t.setProperty(`--ui-font-size`)}'

test('JS-only：无变化时零 diff（对照）', () => {
  const signals = extractJsSignals(JS_OK)
  assert.equal(signals.maxPx, 20)
  assert.equal(signals.minPx, 12)
  assert.equal(signals.defaultPx, 14)
  assert.equal(signals.writesUiFontSize, true)
  assert.deepEqual(diffJsSignals({ baseline: BASELINE, jsSignals: signals }), [])
})

test('JS-only：clamp 上限变化必须报 changed', () => {
  const signals = extractJsSignals(JS_OK.replace('Math.min(20', 'Math.min(22'))
  const changed = diffJsSignals({ baseline: BASELINE, jsSignals: signals })
  const hit = changed.find(c => c.signal === 'js:maxPx')
  assert.ok(hit !== undefined, '上限 20→22 必须被发现')
  assert.equal(hit.expected, 20)
  assert.equal(hit.actual, 22)
})

test('JS-only：clamp 下限变化必须报 changed', () => {
  const signals = extractJsSignals(JS_OK.replace('Math.max(12', 'Math.max(10'))
  const hit = diffJsSignals({ baseline: BASELINE, jsSignals: signals }).find(c => c.signal === 'js:minPx')
  assert.ok(hit !== undefined)
  assert.equal(hit.actual, 10)
})

test('JS-only：默认值变化必须报 changed', () => {
  const signals = extractJsSignals(JS_OK.replace('):14', '):16'))
  const hit = diffJsSignals({ baseline: BASELINE, jsSignals: signals }).find(c => c.signal === 'js:defaultPx')
  assert.ok(hit !== undefined)
  assert.equal(hit.actual, 16)
})

test('JS-only：--ui-font-size 写入点消失也必须报（机制本身没了）', () => {
  const signals = extractJsSignals('function qf(e){return Math.min(20,Math.max(12,Math.round(e))):14}')
  assert.equal(signals.writesUiFontSize, false)
  const hit = diffJsSignals({ baseline: BASELINE, jsSignals: signals }).find(c => c.signal === 'js:writesUiFontSize')
  assert.ok(hit !== undefined, '写入点消失必须报，不能静默')
  assert.equal(hit.expected, true)
  assert.equal(hit.actual, false)
})

test('JS-only 变化会并入 buildRoleDiff 的 changed（信号名以 js: 前缀区分来源）', () => {
  const signals = extractJsSignals(JS_OK.replace('Math.min(20', 'Math.min(22'))
  const diff = buildRoleDiff({ baseline: BASELINE, cssVariables: new Map(), jsSignals: signals })
  assert.ok(diff.changed.some(c => c.signal === 'js:maxPx'), 'JS 变化必须出现在 changed 里')
})

// ── 阶段 5.5 批准门禁：三条约束必须被可执行断言锁住 ─────────────────────────
// phase-5.md 5.5 要求：
//   1) 观测变化不自动更新 approved 基线；
//   2) 更新必须附角色 diff 与人工批准记录；
//   3) 生成器不得直接洗绿哨兵。
// 现状已满足（role-diff 零写入、无 approve 路径、哨兵与 diff 解耦），
// 这里把它们变成断言，防止将来有人加 `--update` 之类把门禁破掉。

const ROLE_DIFF_SOURCE = readFileSync(join(REPO, 'scripts/role-diff.mjs'), 'utf8')
const RESOLUTION_SOURCE = readFileSync(join(REPO, 'scripts/lib/role-resolution.mjs'), 'utf8')

test('5.5-1 role-diff 不得写任何文件（观测不落地）', () => {
  for (const source of [ROLE_DIFF_SOURCE, RESOLUTION_SOURCE]) {
    assert.equal(/writeFileSync|appendFileSync|mkdirSync|rmSync|unlinkSync/.test(source), false,
      'role-diff 与其 lib 必须是纯只读：写入会让"观测"变成"改基线"')
  }
})

test('5.5-2 role-diff 不得提供自动批准或更新基线的开关', () => {
  // 允许出现的参数只有诊断用的 --asar / --plist / --json。
  assert.equal(/--apply|--update|--write|--approve|--force/.test(ROLE_DIFF_SOURCE), false,
    'role-diff 不得有写入/批准类开关；批准只能由人工写 approvals/<date>.json')
})

test('5.5-3 role-diff 不得写 approvals 或调用批准写入路径', () => {
  assert.equal(/approvals\//.test(ROLE_DIFF_SOURCE.replace(/readFileSync|loadApprovedFacts/g, '')), false,
    'role-diff 只读批准记录，不得构造或写入它')
  assert.equal(/grantApproval|writeApproval|commitApproval/.test(ROLE_DIFF_SOURCE), false)
})

test('5.5-4 哨兵与角色 diff 解耦：哨兵不读角色 diff 结果', () => {
  const sentinel = readFileSync(join(REPO, 'scripts/verify-asar-freshness.mjs'), 'utf8')
  assert.equal(/role-diff|buildRoleDiff|role-resolution/.test(sentinel), false,
    '上游哨兵不得依赖角色 diff：否则 diff 一旦"看起来没问题"就会掩盖真实上游变化')
})

test('5.5-5 role-diff 只借用哨兵的 asar 快照，不依据其 FAIL 结论短路比对', () => {
  // 允许：import { readAsarSnapshot } 取 SHA（那是纯观测）。
  // 禁止：读 compareApprovedSnapshot / loadApprovedFacts 的成败来决定自己要不要比。
  assert.equal(/compareApprovedSnapshot\(/.test(ROLE_DIFF_SOURCE), false,
    'role-diff 不得调用哨兵的比较函数——它必须自己完成角色级比对')
  assert.equal(/\.changes\b/.test(ROLE_DIFF_SOURCE), false,
    'role-diff 不得读取哨兵的 changes 列表')
})
test('5.5-6 noiseRatio 语义：角色 0 变化时必须是 null 而非 0', () => {
  const diff = buildRoleDiff({ baseline: BASELINE, cssVariables: new Map([['--color-red-500', '#f00']]) })
  assert.equal(diff.stats.rolesChanged, 0)
  assert.equal(diff.stats.noiseRatio, null,
    '0 会被误读成"噪声比完美"，null 才表示"没有角色变化可比"')
})
