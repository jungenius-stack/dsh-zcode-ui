/**
 * 3.1 回归：令牌分层 inventory 与 characterization。
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import {
  characterizeTokenMaps,
  generateTokenMaps,
  loadCurrentTokenMaps,
  tokenInventoryStats,
  validateTokenLayers,
} from '../scripts/lib/token-layers.mjs'

const REPO = dirname(dirname(fileURLToPath(import.meta.url)))
const readJson = path => JSON.parse(readFileSync(join(REPO, path), 'utf8'))
const layers = readJson('docs/design-language/token-layers.json')
const model = readJson('docs/design-language/model.json')
const current = loadCurrentTokenMaps(REPO)

test('每个 token 都有 name/layer/type，且没有未分类', () => {
  const result = validateTokenLayers({ layers, model })
  assert.equal(result.ok, true, result.errors.join('\n'))
  for (const token of layers.tokens) {
    assert.ok(token.name)
    assert.ok(token.layer)
    assert.ok(token.type)
  }
  assert.equal(tokenInventoryStats(layers).unclassified, 0)
})

test('primitive 不被 component 直接引用；component 只引用 semantic/component', () => {
  const mutated = structuredClone(layers)
  const component = mutated.tokens.find(token => token.layer === 'component')
  const primitive = mutated.tokens.find(token => token.layer === 'primitive')
  component.refs.push({ theme: component.themes[0], token: primitive.name })
  component.modelRoleRefs.push('radii.xl')
  const result = validateTokenLayers({ layers: mutated, model })
  assert.equal(result.ok, false)
  assert.ok(result.errors.some(error => error.includes('component 直接引用 primitive')), result.errors.join('\n'))
})

test('compatibility 必须有理由', () => {
  const mutated = structuredClone(layers)
  const compatibility = mutated.tokens.find(token => token.layer === 'compatibility')
  delete compatibility.compatibilityReason
  const result = validateTokenLayers({ layers: mutated, model })
  assert.equal(result.ok, false)
  assert.ok(result.errors.some(error => error.includes('compatibility 缺少 compatibilityReason')), result.errors.join('\n'))
})

test('modelRoleRefs 全部存在于 model.json', () => {
  const result = validateTokenLayers({ layers, model })
  assert.equal(result.ok, true, result.errors.join('\n'))
  const roleIds = new Set(model.roles.map(role => role.id))
  for (const token of layers.tokens) for (const roleRef of token.modelRoleRefs ?? []) assert.ok(roleIds.has(roleRef), roleRef)
})

test('生成映射与当前映射逐项一致（0 diff）', () => {
  const generated = generateTokenMaps({ layers, model })
  const result = characterizeTokenMaps({ current, generated })
  assert.equal(result.ok, true, JSON.stringify(result.diffs, null, 2))
  assert.equal(result.diffs.length, 0)
})

test('缺字段 → 红', () => {
  const mutated = structuredClone(layers)
  delete mutated.tokens[0].type
  const result = validateTokenLayers({ layers: mutated, model })
  assert.equal(result.ok, false)
  assert.ok(result.errors.some(error => error.includes('缺少 type')), result.errors.join('\n'))
})

test('生成映射改一个值 → characterization 红', () => {
  const generated = generateTokenMaps({ layers, model })
  const name = Object.keys(generated.ZCODE_LIGHT)[0]
  generated.ZCODE_LIGHT[name] = '#000000'
  const result = characterizeTokenMaps({ current, generated })
  assert.equal(result.ok, false)
  assert.equal(result.diffs.length, 1)
  assert.equal(result.diffs[0].token, name)
})

test('inventory 统计稳定：207 token，79 modelRole 映射，0 未分类', () => {
  const stats = tokenInventoryStats(layers)
  assert.equal(stats.total, 207)
  assert.equal(stats.modelRoleMappings, 79)
  assert.equal(stats.unclassified, 0)
  assert.deepEqual(stats.byLayer, { primitive: 64, semantic: 64, component: 1, compatibility: 78 })
})
