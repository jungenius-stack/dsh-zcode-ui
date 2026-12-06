import test from 'node:test'
import assert from 'node:assert/strict'
import { compare } from '../scripts/compare-live-captures.mjs'

const capture = items => ({ items })
const item = (name, styles = {}, geom = {}) => ({ name, found: 1, styles, geom })

test('语义角色一致时全部通过', () => {
  const zcode = capture([
    item('settings-title', { fontSize: '30px', lineHeight: '36px', fontWeight: '600', letterSpacing: '-0.75px', color: '#171717' }, { h: 36 }),
    item('body', { color: '#171717' }),
    item('foreground', { color: '#171717' }),
    item('switch', { backgroundColor: '#000000', borderTopLeftRadius: '1.67772e+07px' }, { w: 32, h: 18 }),
  ])
  const dsh = capture([
    item('settings-heading', { fontSize: '30px', lineHeight: '36px', fontWeight: '600', letterSpacing: '-0.75px', color: '#171717' }, { h: 36 }),
    item('body', { color: '#171717' }),
    item('foreground', { color: '#171717' }),
    item('switch', { backgroundColor: '#000000', borderTopLeftRadius: '1.67772e+07px' }, { w: 32, h: 18 }),
  ])
  const results = compare(zcode, dsh)
  assert.deepEqual(results.filter(r => r.status !== 'PASS'), [])
})

test('标题字号差异被报告', () => {
  const zcode = capture([item('settings-title', { fontSize: '30px' }, { h: 36 })])
  const dsh = capture([item('settings-heading', { fontSize: '18px' }, { h: 26 })])
  const result = compare(zcode, dsh).find(r => r.role === 'settings-title')
  assert.equal(result.status, 'DIFF')
  assert.ok(result.diffs.some(d => d.prop === 'fontSize'))
  assert.ok(result.diffs.some(d => d.prop === 'h'))
})

test('缺少活体证据时标记 MISSING，不假装通过', () => {
  const result = compare(capture([]), capture([])).find(r => r.role === 'settings-title')
  assert.equal(result.status, 'MISSING')
  assert.equal(result.zcode, false)
  assert.equal(result.dsh, false)
})

// ── 4.3：双 schema 归一化、环境闸、能力边界 ────────────────────────────────
import {
  RULES,
  checkEnvironment,
  compareCaptures,
  compareNormalized,
  deriveTheme,
  normalizeCapture,
} from '../scripts/compare-live-captures.mjs'

const ENV = { viewport: [1440, 900], dpr: 2, htmlClass: 'theme-zai-light', bodyDark: false, url: 'file:///app/index.html', title: 'ZCode' }

/** items 型夹具：带 root（供根字号）、settings-title、foreground、switch、composer-input。 */
const itemsCapture = (overrides = {}) => ({
  ...ENV,
  ...overrides,
  items: [
    { name: 'root', found: 1, styles: { fontSize: '16px' }, geom: { x: 0, y: 0, w: 1440, h: 900 } },
    { name: 'settings-title', found: 1, styles: { fontSize: '30px', lineHeight: '36px', fontWeight: '600', letterSpacing: '-0.75px', color: '#171717' }, geom: { h: 36 } },
    { name: 'foreground', found: 1, styles: { color: '#171717' }, geom: { h: 20 } },
    // 2026-12-07：switch 规则已停比 fontSize/lineHeight/color（开关无文字，那三项是继承值）。
    { name: 'switch', found: 1, styles: { backgroundColor: '#000000', borderTopLeftRadius: '1.67772e+07px', paddingTop: '1px' }, geom: { w: 32, h: 18 } },
    { name: 'composer-input', found: 1, styles: { fontSize: '14px', lineHeight: '20px', color: '#171717', backgroundColor: 'rgba(0,0,0,0.000)', paddingTop: '0px', borderTopLeftRadius: '0px' }, geom: { w: 886, h: 40 } },
    // 2026-12-07：user-bubble 规则只比样式（不提供 geom，规则也不要求）。
    { name: 'user-bubble', found: 1, styles: { fontSize: '14px', lineHeight: '21px', color: '#171717', backgroundColor: 'rgba(20,20,20,0.051)', paddingTop: '12px', paddingRight: '16px', paddingBottom: '12px', paddingLeft: '16px', borderTopLeftRadius: '24px', borderTopRightRadius: '24px', borderBottomRightRadius: '24px', borderBottomLeftRadius: '24px' }, geom: { w: 300, h: 45 } },
    // 2026-12-07：turn-navigator-item 只比图形与配色（不比字号行高：刻度是空文本按钮，继承值）。
    { name: 'turn-item', found: 1, styles: { color: '#171717', backgroundColor: 'rgba(0,0,0,0.000)', borderTopLeftRadius: '4px', opacity: '1', boxShadow: 'none' }, geom: { w: 24, h: 10 } },
    // 2026-12-07：tool-menu 两个 chip，只比配色形状与尺寸（不比宽度/字号）。
    { name: 'tool-menu-add', found: 1, styles: { color: '#171717', backgroundColor: 'rgba(0,0,0,0.000)', borderTopLeftRadius: '8px', opacity: '1', boxShadow: 'none' }, geom: { w: 28, h: 28 } },
    { name: 'tool-menu-model', found: 1, styles: { color: '#171717', backgroundColor: 'rgba(0,0,0,0.000)', borderTopLeftRadius: '8px', opacity: '1', boxShadow: 'none' }, geom: { w: 198, h: 28 } },
  ],
})

/** headings 型夹具：标题用 ASCII 文本，归一化后正好是角色名。 */
const headingsCapture = (overrides = {}) => ({
  ...ENV,
  ...overrides,
  headings: [
    { tag: 'H2', text: 'Settings Title', fontSize: '30px', lineHeight: '36px', fontWeight: '600', letterSpacing: '-0.75px', color: '#171717', geom: { x: 0, y: 0, w: 100, h: 36 } },
    { tag: 'H2', text: 'Settings Heading', fontSize: '30px', lineHeight: '36px', fontWeight: '600', letterSpacing: '-0.75px', color: '#171717', geom: { x: 0, y: 40, w: 100, h: 36 } },
    { tag: 'P', text: 'Foreground', fontSize: '14px', lineHeight: '21px', fontWeight: '400', letterSpacing: 'normal', color: '#171717', geom: { x: 0, y: 80, w: 100, h: 20 } },
  ],
  switches: [
    { tag: 'BUTTON', text: '', fontSize: '14px', lineHeight: '21px', color: '#171717', backgroundColor: '#000000', geom: { x: 0, y: 0, w: 32, h: 18 } },
  ],
  buttons: [{ text: '自动化', aria: null, title: null }, { text: '插件市场', aria: null, title: null }],
})

test('4.3-1. items vs items 全一致 → 全 PASS', () => {
  const result = compareCaptures({ zcode: normalizeCapture(itemsCapture(), 'z'), dsh: normalizeCapture(itemsCapture(), 'd') })
  assert.equal(result.environment.ok, true)
  assert.deepEqual(result.results.filter(r => r.status !== 'PASS'), [])
})

test('4.3-2. headings vs headings 全一致 → 全 PASS', () => {
  const result = compareCaptures({ zcode: normalizeCapture(headingsCapture(), 'z'), dsh: normalizeCapture(headingsCapture(), 'd') })
  assert.equal(result.environment.ok, true)
  assert.deepEqual(result.results.filter(r => r.status !== 'PASS'), [])
})

test('4.3-3. items vs headings 跨 schema 比较同一角色，不因 schema 不同报错', () => {
  const result = compareCaptures({ zcode: normalizeCapture(itemsCapture(), 'z'), dsh: normalizeCapture(headingsCapture(), 'd') })
  assert.deepEqual(result.schema, { zcode: 'items', dsh: 'headings' })
  assert.equal(result.environment.ok, true)
  const title = result.results.find(r => r.role === 'settings-title')
  assert.equal(title.status, 'PASS', 'items 的 styles 与 headings 的扁平字段应能对齐比较')
})

test('4.3-4. dpr 不同 → INVALID_ENVIRONMENT，results 为空，不产生 PASS/DIFF', () => {
  const result = compareCaptures({ zcode: normalizeCapture(itemsCapture({ dpr: 2 }), 'z'), dsh: normalizeCapture(itemsCapture({ dpr: 1 }), 'd') })
  assert.equal(result.environment.code, 'INVALID_ENVIRONMENT')
  assert.deepEqual(result.results, [], '环境不一致时不得产出任何 PASS/DIFF')
  assert.equal(result.ok, false)
  assert.ok(result.environment.diffs.some(d => d.field === 'dpr'))
})

test('4.3-5. viewport 不同且无 waiver → INVALID_ENVIRONMENT', () => {
  const result = compareCaptures({ zcode: normalizeCapture(itemsCapture(), 'z'), dsh: normalizeCapture(itemsCapture({ viewport: [1728, 1084] }), 'd') })
  assert.equal(result.environment.code, 'INVALID_ENVIRONMENT')
  assert.deepEqual(result.results, [])
  assert.ok(result.environment.diffs.some(d => d.field === 'viewport'))
})

test('4.3-6. viewport 不同但给了 waiver + reason → 通过环境闸并留记录', () => {
  const result = compareCaptures({
    zcode: normalizeCapture(itemsCapture(), 'z'),
    dsh: normalizeCapture(itemsCapture({ viewport: [1728, 1084] }), 'd'),
    expectations: { allowViewportDiff: true, reason: '不同批次采集，viewport 不可比' },
  })
  assert.equal(result.environment.ok, true)
  assert.deepEqual(result.environment.waivers, [{ field: 'viewport', reason: '不同批次采集，viewport 不可比' }])
  assert.ok(result.results.length > 0)
})

test('4.3-7. theme 推导：htmlClass / bodyDark / unknown，且 unknown vs light 判 INVALID', () => {
  assert.equal(deriveTheme({ htmlClass: 'theme-zai-dark x' }), 'dark')
  assert.equal(deriveTheme({ bodyDark: true }), 'dark')
  assert.equal(deriveTheme({ htmlClass: 'no-theme-marker' }), 'unknown')
  const result = compareCaptures({
    zcode: normalizeCapture(itemsCapture({ htmlClass: 'no-theme-marker', bodyDark: undefined }), 'z'),
    dsh: normalizeCapture(itemsCapture(), 'd'),
  })
  assert.equal(result.environment.code, 'INVALID_ENVIRONMENT', 'unknown 不许猜成 light')
  assert.ok(result.environment.diffs.some(d => d.field === 'theme'))
})

test('4.3-8. 规则要 styles 但条目是 buttons（styles=null）→ UNSUPPORTED，不是 PASS 也不是 DIFF', () => {
  const z = normalizeCapture(headingsCapture(), 'z')
  const d = normalizeCapture(headingsCapture(), 'd')
  const rules = {
    'button-styles': { appliesTo: ['headings'], requires: ['styles'], styles: ['color'], aliases: { zcode: ['button:0'], dsh: ['button:0'] } },
  }
  const { results: [result] } = compareNormalized(z, d, rules)
  assert.equal(result.status, 'UNSUPPORTED')
  assert.ok(result.unsupported.length > 0)
})

test('4.3-9. 只有一边有该角色 → MISSING（保持现有行为）', () => {
  const z = normalizeCapture(itemsCapture(), 'z')
  const d = normalizeCapture({ ...itemsCapture(), items: itemsCapture().items.filter(i => i.name !== 'foreground') }, 'd')
  const { results: [result] } = compareNormalized(z, d, { foreground: RULES.foreground })
  assert.equal(result.status, 'MISSING')
  assert.equal(result.zcode, true)
  assert.equal(result.dsh, false)
})

test('4.3-10. 输入既无 items 也无 headings → 明确抛错', () => {
  assert.throws(() => normalizeCapture({ capturedAt: 'x', viewport: [1, 1] }, 'bad'), /既没有 items 也没有 headings/)
})

test('4.3-11. headings 名字归一化：两条相同 text → 生成唯一名（含 #index）', () => {
  const capture = normalizeCapture({
    ...ENV,
    headings: [
      { tag: 'H2', text: 'Same Title', fontSize: '14px', color: '#111111', geom: { h: 20 } },
      { tag: 'H2', text: 'Same Title', fontSize: '16px', color: '#222222', geom: { h: 22 } },
    ],
  }, 'z')
  assert.ok(capture.entries.has('same-title'))
  assert.ok(capture.entries.has('same-title#1'), '重名必须追加 #index，不能互相覆盖')
  assert.equal(capture.entries.get('same-title#1').styles.fontSize, '16px')
  assert.equal(capture.entries.get('same-title#1').rawText, 'Same Title', '原始 text 必须保留供报告显示')
})

test('4.3-12. 豁免缺 reason（空字符串）→ 报错，不静默接受', () => {
  const env = normalizeCapture(itemsCapture(), 'z').env
  assert.throws(
    () => checkEnvironment(env, env, { allowViewportDiff: true, reason: '   ' }),
    /waiver reason/,
  )
})

// ── 4.3-fix：schema 适用性（appliesTo 用 every-on-schemas）─────────────────
// "schema 表达不了"必须记进 skippedBySchema，不能变成 results 里的 MISSING ——
// 否则会被读成"采集缺失"，让人去追不存在的问题。

test('4.3-13. items vs headings：headings-only 规则被跳过，不出现在 results 里', () => {
  const z = normalizeCapture(itemsCapture(), 'z')
  const d = normalizeCapture(headingsCapture(), 'd')
  const { results, skippedBySchema } = compareNormalized(z, d, RULES)
  const skippedRoles = skippedBySchema.map(item => item.role)
  assert.ok(skippedRoles.includes('settings-heading'), 'settings-heading 应因 items 侧表达不了而跳过')
  assert.ok(skippedRoles.includes('button-existence'), 'button-existence 应因 items 侧表达不了而跳过')
  assert.equal(results.some(r => r.role === 'settings-heading'), false, '跳过的规则不得进 results（尤其不能是 MISSING）')
  assert.equal(results.some(r => r.role === 'button-existence'), false)
  // 2026-12-07：composer-input 的 appliesTo 是 ['items']，headings 侧表达不了，
  // 因此也进 skippedBySchema。跳过的语义是"该 schema 表达不了此角色"，不是错误。
  assert.ok(skippedRoles.includes('composer-input'), 'composer-input 应因 headings 侧表达不了而跳过')
  assert.ok(skippedRoles.includes('user-bubble'), 'user-bubble 应因 headings 侧表达不了而跳过')
  assert.ok(skippedRoles.includes('turn-navigator-item'), 'turn-navigator-item 应因 headings 侧表达不了而跳过')
  assert.equal(skippedBySchema.length, 7)
  assert.deepEqual(skippedBySchema.find(i => i.role === 'settings-heading').schemas.sort(), ['headings', 'items'])
})

test('4.3-14. headings vs headings：headings-only 规则正常执行，skippedBySchema 为空', () => {
  const z = normalizeCapture(headingsCapture(), 'z')
  const d = normalizeCapture(headingsCapture(), 'd')
  const { results, skippedBySchema } = compareNormalized(z, d, RULES)
  // headings vs headings：settings-heading 与 button-existence 正常执行；
  // composer-input 只适用 items，两侧都是 headings，故被跳过（跳过的语义是
  // "该 schema 表达不了此角色"，不是失败）。
  assert.deepEqual(skippedBySchema.map(item => item.role).sort(), ['composer-input', 'tool-menu-add', 'tool-menu-model', 'turn-navigator-item', 'user-bubble'])
  assert.ok(results.some(r => r.role === 'settings-heading'))
  assert.ok(results.some(r => r.role === 'button-existence'))
})

test('4.3-15. items vs items：headings-only 规则被跳过，results 里没有它们', () => {
  const z = normalizeCapture(itemsCapture(), 'z')
  const d = normalizeCapture(itemsCapture(), 'd')
  const { results, skippedBySchema } = compareNormalized(z, d, RULES)
  assert.equal(skippedBySchema.length, 2)
  assert.deepEqual(skippedBySchema.map(item => item.role).sort(), ['button-existence', 'settings-heading'])
  assert.equal(results.some(r => r.role === 'settings-heading'), false)
  assert.equal(results.some(r => r.role === 'button-existence'), false)
  // 双 schema 规则仍要正常执行
  assert.ok(results.some(r => r.role === 'settings-title'))
})
