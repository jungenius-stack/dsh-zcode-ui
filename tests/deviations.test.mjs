/**
 * 2.5 正式化回归：偏离登记。
 *
 * 覆盖 schema、ID、roleRefs/componentRefs、evidence、active 治理字段、
 * deviation/scope 审批、verification-gap 解决条件，以及生成物漂移。
 */
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { renderDeviations } from '../scripts/generate-deviations.mjs'
import {
  compileDeviationsSchema,
  verifyDeviationsData,
} from '../scripts/verify-deviations.mjs'

const REPO = dirname(dirname(fileURLToPath(import.meta.url)))
const readJson = path => JSON.parse(readFileSync(path, 'utf8'))
const registry = readJson(join(REPO, 'docs/design-language/deviations.json'))
const model = readJson(join(REPO, 'docs/design-language/model.json'))
const components = readJson(join(REPO, 'docs/design-language/components.json'))
const schema = readJson(join(REPO, 'docs/design-language/deviations.schema.json'))
const ajvValidate = compileDeviationsSchema(schema)

function verify(overrides = {}) {
  return verifyDeviationsData({ registry, model, components, repo: REPO, ajvValidate, ...overrides })
}

function first(predicate) {
  const index = registry.records.findIndex(predicate)
  assert.ok(index >= 0, 'fixture record not found')
  return index
}

test('合法登记通过，43 条与分类/状态计数正确', () => {
  const result = verify()
  assert.equal(result.ok, true, result.errors.join('\n'))
  assert.equal(result.stats.records, 43)
  assert.deepEqual(result.stats.categories, {
    deviation: 13,
    'scope-exclusion': 8,
    'verification-gap': 10,
    'aligned-reference': 12,
  })
  assert.deepEqual(result.stats.statuses, { active: 23, monitoring: 8, resolved: 12 })
})

test('ID 重复 → 红', () => {
  const mutated = structuredClone(registry)
  mutated.records[1].id = mutated.records[0].id
  const result = verify({ registry: mutated })
  assert.equal(result.ok, false)
  assert.ok(result.errors.some(error => error.includes('ID 重复')), result.errors.join('\n'))
})

test('不存在的 roleRef / componentRef → 红', () => {
  const badRole = structuredClone(registry)
  badRole.records[first(record => record.roleRefs.length > 0)].roleRefs = ['colors.nope']
  assert.equal(verify({ registry: badRole }).ok, false)

  const badComponent = structuredClone(registry)
  badComponent.records[first(record => record.componentRefs.length > 0)].componentRefs = ['not-a-component']
  assert.equal(verify({ registry: badComponent }).ok, false)
})

test('evidence 文件不存在 → 红', () => {
  const mutated = structuredClone(registry)
  mutated.records[0].evidence.push('docs/does-not-exist.mjs::missing')
  const result = verify({ registry: mutated })
  assert.equal(result.ok, false)
  assert.ok(result.errors.some(error => error.includes('evidence 文件不存在')), result.errors.join('\n'))
})

test('active 缺 owner / reviewBy / 解决条件 → 红', () => {
  const index = first(record => record.status === 'active')
  for (const field of ['owner', 'reviewBy', 'resolutionCondition']) {
    const mutated = structuredClone(registry)
    delete mutated.records[index][field]
    assert.equal(verify({ registry: mutated }).ok, false, field)
  }
})

test('deviation / scope-exclusion 缺批准 → 红', () => {
  for (const category of ['deviation', 'scope-exclusion']) {
    for (const field of ['approvedBy', 'approvedAt']) {
      const mutated = structuredClone(registry)
      const index = first(record => record.category === category)
      delete mutated.records[index][field]
      assert.equal(verify({ registry: mutated }).ok, false, `${category}.${field}`)
    }
  }
})

test('verification-gap 缺 resolutionCondition → 红', () => {
  const mutated = structuredClone(registry)
  const index = first(record => record.category === 'verification-gap')
  delete mutated.records[index].resolutionCondition
  assert.equal(verify({ registry: mutated }).ok, false)
})

test('非法类别 / 状态 → 红', () => {
  const badCategory = structuredClone(registry)
  badCategory.records[0].category = 'unknown'
  assert.equal(verify({ registry: badCategory }).ok, false)

  const badStatus = structuredClone(registry)
  badStatus.records[0].status = 'unknown'
  assert.equal(verify({ registry: badStatus }).ok, false)
})

test('docs/DEVIATIONS.md 与登记逐字节一致，篡改即红', () => {
  const rendered = renderDeviations(registry)
  const committed = readFileSync(join(REPO, 'docs/DEVIATIONS.md'), 'utf8')
  assert.equal(committed, rendered)

  const dir = mkdtempSync(join(tmpdir(), 'dcu-deviations-'))
  try {
    const path = join(dir, 'DEVIATIONS.md')
    writeFileSync(path, rendered)
    assert.equal(readFileSync(path, 'utf8'), rendered)
    writeFileSync(path, `${rendered}\ntampered\n`)
    assert.notEqual(readFileSync(path, 'utf8'), rendered)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
