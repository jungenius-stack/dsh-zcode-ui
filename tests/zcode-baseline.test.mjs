/**
 * 1.5 回归：语义基线校验。
 *
 * 覆盖：
 *   - 颜色 / rem / alpha / duration 规范化；
 *   - path:line 与 §locator 拆分；
 *   - iconBlue 改错、删除任一角色、只改实现不改基线 → 必红；
 *   - 已提交证据缺失/被改 → 必红；缺 design-language/ → 不假红。
 */
import assert from 'node:assert/strict'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import {
  EVIDENCE_DIR,
  normalizeColor,
  normalizeDurationMs,
  normalizeLengthPx,
  parseEvidenceRef,
  validateBaseline,
} from '../scripts/lib/zcode-baseline.mjs'

const REPO = dirname(dirname(fileURLToPath(import.meta.url)))
const baseline = JSON.parse(readFileSync(join(REPO, 'docs/baselines/zcode-4.1.2.json'), 'utf8'))
const evidence = JSON.parse(readFileSync(join(REPO, EVIDENCE_DIR, 'evidence-manifest.json'), 'utf8'))
const manifest = evidence.harvest
const tokens = readFileSync(join(REPO, 'src/client/zcode-tokens.generated.ts'), 'utf8')
const settingsCss = readFileSync(join(REPO, 'src/client/settings-page-styles.ts'), 'utf8')

function validate(overrides = {}) {
  return validateBaseline({ root: REPO, baseline, manifest, ...overrides })
}

function makeEvidenceOnlyRoot() {
  const root = mkdtempSync(join(tmpdir(), 'dcu-baseline-root-'))
  mkdirSync(dirname(join(root, EVIDENCE_DIR)), { recursive: true })
  cpSync(join(REPO, EVIDENCE_DIR), join(root, EVIDENCE_DIR), { recursive: true })
  mkdirSync(join(root, 'docs'), { recursive: true })
  cpSync(join(REPO, 'docs/LIVE-COMPARE-2026-12-02.md'), join(root, 'docs/LIVE-COMPARE-2026-12-02.md'))
  mkdirSync(join(root, 'tests'), { recursive: true })
  cpSync(join(REPO, 'tests/design-system.assert.ts'), join(root, 'tests/design-system.assert.ts'))
  return root
}

test('规范化：颜色 #06d、rem→px、alpha、duration', () => {
  assert.deepEqual(normalizeColor('#06d'), { hex: '#0066dd', alpha: 1 })
  assert.deepEqual(normalizeColor('#0d0d0d0d'), { hex: '#0d0d0d', alpha: 13 / 255 })
  assert.equal(normalizeLengthPx('.25rem'), 4)
  assert.equal(normalizeLengthPx('1.5rem；.startup-logo-shell border-radius:24px'), 24)
  assert.equal(normalizeLengthPx('12px'), 12)
  assert.equal(normalizeDurationMs('.15s'), 150)
  assert.equal(normalizeDurationMs('300ms'), 300)
})

test('证据引用拆分 path:line 与 locator', () => {
  const lineRef = parseEvidenceRef('analysis/colors-r2.md:151 §2.1, D2')
  assert.equal(lineRef.path, 'analysis/colors-r2.md')
  assert.equal(lineRef.line, 151)
  assert.equal(lineRef.locator, '§2.1, D2')

  const liveRef = parseEvidenceRef('zcode-settings-常规-live.json:670 起')
  assert.equal(liveRef.path, 'zcode-settings-常规-live.json')
  assert.equal(liveRef.line, 670)
  assert.equal(liveRef.locator, '起')

  const sectionRef = parseEvidenceRef('analysis/typography-r2.md §2.2–2.3, D3, D7')
  assert.equal(sectionRef.path, 'analysis/typography-r2.md')
  assert.equal(sectionRef.line, undefined)
  assert.equal(sectionRef.locator, '§2.2–2.3, D3, D7')
})

test('当前仓库基线通过全部校验', () => {
  const result = validate()
  assert.equal(result.ok, true, result.errors.join('\n'))
  assert.equal(result.stats.roles, 90)
  assert.equal(result.stats.evidenceFiles, 9)
  assert.ok(result.stats.refs >= 100)
  assert.ok(result.stats.implementationChecks >= 10)
})

test('iconBlue computed 改错必红', () => {
  const mutated = structuredClone(baseline)
  mutated.roles.colors.iconBlue.computed.light = '#0000dd'
  const result = validate({ baseline: mutated })
  assert.equal(result.ok, false)
  assert.ok(
    result.errors.some(error => error.includes('colors.iconBlue.computed.light')),
    result.errors.join('\n'),
  )
})

test('删除任一必需角色必红', () => {
  for (const id of ['colors.iconBlue', 'typography.settingsTitle', 'components.settingsTitle', 'motion.defaultTransition']) {
    const [category, name] = id.split('.')
    const mutated = structuredClone(baseline)
    delete mutated.roles[category][name]
    const result = validate({ baseline: mutated })
    assert.equal(result.ok, false, `删除 ${id} 后必须失败`)
    assert.ok(result.errors.some(error => error.includes(id)), `${id} 未出现在错误中：${result.errors.join('\n')}`)
  }
})

test('只改实现不改基线必红', () => {
  const badTokens = tokens.replace("'--dsw-alias-icon-blue': '#0066dd'", "'--dsw-alias-icon-blue': '#123456'")
  assert.notEqual(badTokens, tokens, '夹具必须真的改到实现')
  const tokenResult = validate({ sources: { tokens: badTokens } })
  assert.equal(tokenResult.ok, false)
  assert.ok(tokenResult.errors.some(error => error.includes('--dsw-alias-icon-blue')))

  const badCss = settingsCss.replace('font-size:var(--dsw-font-size-settings-title)', 'font-size:18px')
  assert.notEqual(badCss, settingsCss, '夹具必须真的改到设置标题')
  const cssResult = validate({ sources: { settingsCss: badCss } })
  assert.equal(cssResult.ok, false)
  assert.ok(cssResult.errors.some(error => error.includes('18px')))
})

test('带 :line 的引用不导致路径解析失败；行号越界必红', () => {
  const withLine = structuredClone(baseline)
  withLine.roles.colors.iconBlue.evidence.refs = ['analysis/colors-r2.md:151 §2.1, D2']
  const ok = validate({ baseline: withLine })
  assert.equal(ok.ok, true, ok.errors.join('\n'))

  const badLine = structuredClone(baseline)
  badLine.roles.colors.iconBlue.evidence.refs = ['analysis/colors-r2.md:999999 §2.1, D2']
  const bad = validate({ baseline: badLine })
  assert.equal(bad.ok, false)
  assert.ok(bad.errors.some(error => error.includes('行号越界')), bad.errors.join('\n'))
  assert.equal(bad.errors.some(error => error.includes('无法解析')), false)
})

test('缺 design-language/ 不假红，只告警', () => {
  const root = makeEvidenceOnlyRoot()
  const result = validateBaseline({
    root,
    baseline,
    manifest,
    sources: { tokens, settingsCss },
  })
  assert.equal(result.ok, true, result.errors.join('\n'))
  assert.ok(result.warnings.some(warning => warning.includes('原始采集目录不存在')), result.warnings.join('\n'))
  rmSync(root, { recursive: true, force: true })
})

test('已提交证据被改或缺失必红', () => {
  const root = makeEvidenceOnlyRoot()
  const target = join(root, EVIDENCE_DIR, 'analysis', 'colors-r2.md')
  writeFileSync(target, `${readFileSync(target, 'utf8')}\ntampered\n`)
  const tampered = validateBaseline({ root, baseline, manifest, sources: { tokens, settingsCss } })
  assert.equal(tampered.ok, false)
  assert.ok(tampered.errors.some(error => error.includes('SHA 不一致')), tampered.errors.join('\n'))

  rmSync(join(root, EVIDENCE_DIR, 'live', 'zcode-settings.json'))
  const missing = validateBaseline({ root, baseline, manifest, sources: { tokens, settingsCss } })
  assert.equal(missing.ok, false)
  assert.ok(missing.errors.some(error => error.includes('已提交证据不存在')), missing.errors.join('\n'))
  rmSync(root, { recursive: true, force: true })
})
