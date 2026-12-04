/**
 * 2.6b-1 回归：ZCODE-DESIGN 生成物与 COVERAGE-MATRIX 退役指路。
 */
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { renderZCodeDesign } from '../scripts/generate-zcode-design.mjs'
import { verifyZCodeDesign, verifyZCodeDesignData } from '../scripts/verify-zcode-design.mjs'

const REPO = dirname(dirname(fileURLToPath(import.meta.url)))
const readJson = path => JSON.parse(readFileSync(join(REPO, path), 'utf8'))
const readText = path => readFileSync(join(REPO, path), 'utf8')
const sha256 = path => createHash('sha256').update(readFileSync(join(REPO, path))).digest('hex')

const model = readJson('docs/design-language/model.json')
const components = readJson('docs/design-language/components.json')
const deviations = readJson('docs/design-language/deviations.json')
const baseline = readJson('docs/baselines/zcode-4.1.2.json')
const baselineFacts = readJson('docs/baseline.json')
const sha = {
  model: sha256('docs/design-language/model.json'),
  components: sha256('docs/design-language/components.json'),
  deviations: sha256('docs/design-language/deviations.json'),
  baseline: sha256('docs/baselines/zcode-4.1.2.json'),
}
const rendered = renderZCodeDesign({ model, components, deviations, baseline, baselineFacts, sha })
const committed = readText('docs/ZCODE-DESIGN.md')

test('生成器幂等，docs/ZCODE-DESIGN.md 逐字节一致', () => {
  assert.equal(rendered, committed)
  assert.equal(verifyZCodeDesign({ repo: REPO }).ok, true)
})

test('手改 ZCODE-DESIGN → 红', () => {
  const result = verifyZCodeDesignData({ rendered, committed: `${committed}\ntampered\n` })
  assert.equal(result.ok, false)
  assert.ok(result.errors.some(error => error.includes('漂移')), result.errors.join('\n'))
})

test('COVERAGE-MATRIX 含退役声明与正确指针', () => {
  const text = readText('docs/COVERAGE-MATRIX.md')
  assert.match(text, /已退役/)
  assert.match(text, /不是真源/)
  assert.match(text, /docs\/design-language\/generated\/coverage\.md/)
  assert.match(text, /docs\/design-language\/generated\/gaps\.md/)
  assert.match(text, /docs\/design-language\/generated\/metrics\.json/)
  assert.match(text, /docs\/history\/COVERAGE-MATRIX-v2\.2\.0\.md/)
})

test('model/baseline/deviations SHA 正确', () => {
  assert.ok(rendered.includes(sha.model))
  assert.ok(rendered.includes(sha.baseline))
  assert.ok(rendered.includes(sha.deviations))
  assert.ok(rendered.includes(sha.components))
})

test('14 个章节与旧 §9/§10/§12 兼容入口齐全', () => {
  const sections = [...committed.matchAll(/^## (\d+)\./gm)].map(match => Number(match[1]))
  assert.deepEqual(sections, Array.from({ length: 14 }, (_, index) => index + 1))
  assert.match(committed, /^## 9\. 侧栏灰阶与几何（兼容入口）/m)
  assert.match(committed, /^## 10\. 外来内容契约（兼容入口）/m)
  assert.match(committed, /^## 12\. 宿主锚点清单（兼容入口）/m)
})
