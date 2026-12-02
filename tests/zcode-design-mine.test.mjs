/** 最小解析器回归：时长前导点、SVG path 噪声、manifest 标题版本、来源分离。 */
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { durationPattern, mineHarvest, sourceOrigin, stripSvgPaths } from '../scripts/zcode-design-mine.mjs'

const durations = text => {
  durationPattern.lastIndex = 0
  return [...text.matchAll(durationPattern)].map(m => m[0])
}
assert.deepEqual(durations('.15s .26s 0.15s 150ms 15s'), ['.15s', '.26s', '0.15s', '150ms', '15s'])
assert.deepEqual(durations(stripSvgPaths('<path d="M0 0c.196-.88.802-1.706s.826-.606 706.802s 802s"/>')), [], 'SVG 坐标伪值先由 stripSvgPaths 屏蔽')
assert.equal(stripSvgPaths('<path d="M0 0c.196-.88.478-1.381.802-1.706s.826-.606"/>'), ' ')
assert.equal(stripSvgPaths(`<path d={'M0 0 1.706s'} class="x"/>`), ' ')
assert.equal(stripSvgPaths('<div class="keep">.15s</div>'), '<div class="keep">.15s</div>')
assert.deepEqual(durations(stripSvgPaths('[`path`,{d:`M16 16s-1.5-2-4-2-4 2-4 2`,key:`x`}]')), [], 'Lucide path 数组也须屏蔽')
assert.deepEqual(durations(stripSvgPaths('.append(`path`).attr(`d`,`M0 0s-16-7.164-16-16`)')), [], 'D3 path attr 也须屏蔽')

const dir = mkdtempSync(join(tmpdir(), 'zcode-design-mine-'))
try {
  mkdirSync(join(dir, 'out/renderer/assets'), { recursive: true })
  mkdirSync(join(dir, 'node_modules/katex/dist'), { recursive: true })
  writeFileSync(join(dir, 'manifest.json'), JSON.stringify({ version: '9.8.7-test', asar: { sha256: 'abc123' } }))
  writeFileSync(join(dir, 'out/renderer/assets/styles-test.css'), [
    ':root{--duration-a:.15s;--duration-b:.26s;color:#171717}',
    '.a{transition-duration:.15s}',
  ].join('\n'))
  writeFileSync(join(dir, 'out/renderer/assets/icon-test.js'), '<svg><path d="M0 0c.196-.88.802-1.706s.826-.606"/></svg>')
  writeFileSync(join(dir, 'node_modules/katex/dist/katex.css'), '.katex{transition-duration:.15s;color:#171717}')
  writeFileSync(join(dir, 'out/renderer/assets/pptxRenderer-test.js'), 'const duration=.15s')
  writeFileSync(join(dir, 'out/renderer/assets/app-test.js'), 'const duration=.15s')

  const catalog = mineHarvest(dir, { processedAt: '2026-12-02T00:00:00.000Z' })
  assert.equal(catalog.version, '9.8.7-test', '版本必须来自 manifest，不写死 4.1.2')
  assert.equal(catalog.asarSha, 'abc123')
  assert.equal(catalog.filesScanned, 5)
  assert.ok(!catalog.signals.durations.values.some(row => /^(?:15|26)s$|1\.706s|706\.802s|802s$/.test(row.value)))

  const own = catalog.signalsByOrigin.zcode.durations.values.find(row => row.value === '.15s')
  const third = catalog.signalsByOrigin.thirdParty.durations.values.find(row => row.value === '.15s')
  assert.equal(own.count, 3, `宿主 CSS 两条 + JSX 一条；path 坐标不得计入：${JSON.stringify(own)}`)
  assert.equal(third.count, 2, 'node_modules 与打包第三方各一条')
  assert.equal(catalog.signalsByOrigin.zcode.colors.values.find(row => row.value === '#171717').count, 1)
  assert.equal(catalog.signalsByOrigin.thirdParty.colors.values.find(row => row.value === '#171717').count, 1)
  assert.equal(catalog.signals.durations.values.find(row => row.value === '.15s').provenance, 'mixed')
  assert.equal(sourceOrigin('node_modules/katex/dist/katex.css'), 'thirdParty')
  assert.equal(sourceOrigin('out/renderer/assets/styles-BBAJDbtu.css'), 'zcode')
  console.log('✓ zcode-design-mine: 前导点时长、SVG path 屏蔽、manifest 版本、来源分离均通过')
} finally {
  rmSync(dir, { recursive: true, force: true })
}
