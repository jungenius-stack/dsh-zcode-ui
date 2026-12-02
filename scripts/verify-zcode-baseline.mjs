/** 阶段 1 基线校验：结构、采集身份、文档计数、三页设置标题活体双证。 */
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { computeBaseline } from './baseline.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const read = path => readFileSync(resolve(root, path), 'utf8')
const json = path => JSON.parse(read(path))
const baseline = json('docs/baselines/zcode-4.1.2.json')
const manifest = json('design-language/harvest/4.1.2-272b576b-full/manifest.json')
const counts = json('docs/baseline.json').counts
const pkg = json('package.json')
const required = ['version', 'asarSha', 'source', 'scope', 'raw', 'computed', 'evidence', 'consumedBy']

assert.match(pkg.version, /^\d+\.\d+\.\d+$/)
assert.equal(baseline.version, manifest.version)
assert.equal(baseline.asarSha, manifest.asar.sha256)
assert.equal(manifest.counts.files, 31903)
assert.equal(manifest.counts.bytes, 379469029)
assert.deepEqual(counts, computeBaseline().counts)

const categories = ['colors', 'typography', 'spacing', 'radii', 'motion', 'components']
let roleCount = 0
for (const category of categories) {
  assert.ok(baseline.roles[category] && Object.keys(baseline.roles[category]).length > 0, `缺少角色类别 ${category}`)
  for (const [name, role] of Object.entries(baseline.roles[category])) {
    for (const field of required) assert.ok(role[field] !== undefined, `${category}.${name} 缺少 ${field}`)
    assert.equal(role.version, baseline.version, `${category}.${name} 版本不一致`)
    assert.equal(role.asarSha, baseline.asarSha, `${category}.${name} asar 不一致`)
    assert.ok(Array.isArray(role.source) && role.source.length > 0, `${category}.${name} source 为空`)
    assert.ok(Array.isArray(role.consumedBy) && role.consumedBy.length > 0, `${category}.${name} consumedBy 为空`)
    assert.ok(role.evidence.status && role.evidence.refs?.length > 0, `${category}.${name} evidence 不完整`)
    for (const ref of role.evidence.refs) {
      if (ref.startsWith('analysis/')) {
        assert.ok(existsSync(resolve(root, baseline.harvest, ref.split(' ')[0])), `${category}.${name} 静态证据不存在：${ref}`)
      } else if (ref.includes('zcode-') && ref.endsWith('.json')) {
        assert.ok(existsSync(resolve(root, 'zcode-lab/live-2026-12-02', ref.split(' ')[0])), `${category}.${name} 活体证据不存在：${ref}`)
      }
    }
    roleCount += 1
  }
}

const title = baseline.roles.components.settingsTitle
assert.equal(title.evidence.status, 'live+static')
assert.deepEqual(title.computed, {
  fontSizePx: 30, lineHeightPx: 36, fontWeight: 600, letterSpacingPx: -0.75,
  color: 'oklch(0.205 0 0)', liveViewport: [1728, 1084],
})
const liveFiles = ['zcode-plugins-live.json', 'zcode-settings-常规-live.json', 'zcode-settings-外观-live.json']
for (const file of liveFiles) {
  const live = json(`zcode-lab/live-2026-12-02/${file}`)
  const headings = live.headings ?? live.items
  const h2 = headings.find(h => h.tag === 'H2' && h.fontSize === '30px')
  assert.ok(h2, `${file} 缺少 30px H2`)
  assert.equal(h2.cls, 'text-ui-settings-title font-semibold tracking-tight text-foreground lg:text-ui-settings-title-lg')
  assert.equal(h2.lineHeight, '36px')
  assert.equal(h2.fontWeight, '600')
  assert.equal(h2.letterSpacing, '-0.75px')
}
const mislabeled = json('zcode-lab/live-2026-12-02/zcode-settings.json')
assert.equal(mislabeled.items.find(item => item.name === 'plugin-panel').found, 0)
assert.ok(mislabeled.items.find(item => item.name === 'root').text.startsWith('命令面板'))

assert.deepEqual(
  [baseline.roles.colors.foregroundSubtle.computed.lightAlpha, baseline.roles.colors.foregroundSubtle.computed.darkAlpha],
  [0.7, 0.6],
)
assert.deepEqual(
  [baseline.roles.colors.foregroundSubtlest.computed.lightAlpha, baseline.roles.colors.foregroundSubtlest.computed.darkAlpha],
  [0.4, 0.3],
)
for (const file of ['README.md', 'README.zh-CN.md']) {
  const text = read(file)
  assert.ok(text.includes(pkg.version), `${file} 缺少当前版本`)
  assert.ok(text.includes(`${counts.assertScripts} contract assertions`) || text.includes(`${counts.assertScripts} 个契约断言`), `${file} 断言数未同步`)
  assert.ok(text.includes('58 unit/integration test files') || text.includes('58 个单元/集成测试文件'), `${file} spec 数未同步`)
  assert.ok(text.includes('23 real-browser layout checks') || text.includes('23 个真机布局脚本'), `${file} 布局数未同步`)
  assert.ok(text.includes('docs/baselines/zcode-4.1.2.json'), `${file} 缺少基线链接`)
}
console.log(`✓ zcode-baseline: ${roleCount} 个语义角色 / 6 类 / 三页设置标题 live+static / 文档计数一致`)
