/**
 * 2.3 回归：组件状态矩阵。
 *
 * 覆盖任务要求的正反例，并额外锁住 referenceOnly、gap 与引用文件存在性。
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import {
  COMPONENTS_PATH,
  COMPONENTS_SCHEMA_PATH,
  MODEL_PATH,
  P0_COMPONENT_IDS,
  STATE_IDS,
  compileComponentsSchema,
  loadHostAnchors,
  verifyComponentsData,
} from '../scripts/verify-components.mjs'

const REPO = dirname(dirname(fileURLToPath(import.meta.url)))
const readJson = path => JSON.parse(readFileSync(path, 'utf8'))
const document = readJson(join(REPO, COMPONENTS_PATH))
const model = readJson(join(REPO, MODEL_PATH))
const schema = readJson(join(REPO, COMPONENTS_SCHEMA_PATH))
const hostAnchors = loadHostAnchors(REPO)
const ajvValidate = compileComponentsSchema(schema)

function verify(overrides = {}) {
  return verifyComponentsData({ document, model, hostAnchors, repo: REPO, ajvValidate, ...overrides })
}

function firstState(predicate = () => true) {
  for (const component of document.components) {
    for (const state of component.states) if (predicate(state)) return { component, state }
  }
  throw new Error('no matching state')
}

test('合法组件矩阵通过，六个 P0 与 60 状态齐全', () => {
  const result = verify()
  assert.equal(result.ok, true, result.errors.join('\n'))
  assert.equal(result.stats.components, 6)
  assert.equal(result.stats.states, 60)
  assert.equal(result.stats.applicable, 42)
  assert.equal(result.stats.notApplicable, 18)
  assert.deepEqual(result.stats.coverage, { full: 33, partial: 9, none: 18 })
})

test('缺 P0 组件 → 红', () => {
  const mutated = structuredClone(document)
  mutated.components = mutated.components.filter(component => component.id !== 'sidebar')
  const result = verify({ document: mutated })
  assert.equal(result.ok, false)
  assert.ok(result.errors.some(error => error.includes('P0 组件集合不完整')), result.errors.join('\n'))
})

test('不存在的 roleRef → 红', () => {
  const mutated = structuredClone(document)
  const { state } = firstState(item => item.applicable)
  mutated.components.flatMap(component => component.states).find(item => item.id === state.id).roleRefs = ['colors.nope']
  const result = verify({ document: mutated })
  assert.equal(result.ok, false)
  assert.ok(result.errors.some(error => error.includes('roleRef 不存在')), result.errors.join('\n'))
})

test('不存在的 hostAnchor → 红', () => {
  const mutated = structuredClone(document)
  const target = mutated.components[0].states[0]
  target.hostAnchors = ['not-a-real-host-anchor']
  const result = verify({ document: mutated })
  assert.equal(result.ok, false)
  assert.ok(result.errors.some(error => error.includes('hostAnchor 不存在')), result.errors.join('\n'))
})

test('applicable=false 缺 reason → 红', () => {
  const mutated = structuredClone(document)
  const target = mutated.components.flatMap(component => component.states).find(state => state.applicable === false)
  target.reason = null
  const result = verify({ document: mutated })
  assert.equal(result.ok, false)
  assert.ok(result.errors.some(error => error.includes('reason')), result.errors.join('\n'))
})

test('applicable=true 无 roleRef → 红', () => {
  const mutated = structuredClone(document)
  const target = mutated.components[0].states[0]
  target.roleRefs = []
  const result = verify({ document: mutated })
  assert.equal(result.ok, false)
  assert.ok(result.errors.some(error => error.includes('roleRefs')), result.errors.join('\n'))
})

test('coverage 与 evidence/tests 不一致 → 红', () => {
  const mutated = structuredClone(document)
  const target = mutated.components[0].states[0]
  target.coverage = target.coverage === 'full' ? 'none' : 'full'
  const result = verify({ document: mutated })
  assert.equal(result.ok, false)
  assert.ok(result.errors.some(error => error.includes('coverage')), result.errors.join('\n'))
})

test('重复状态 → 红', () => {
  const mutated = structuredClone(document)
  mutated.components[0].states.push(structuredClone(mutated.components[0].states[0]))
  const result = verify({ document: mutated })
  assert.equal(result.ok, false)
  assert.ok(result.errors.some(error => error.includes('状态 ID 重复')), result.errors.join('\n'))
})

test('缺状态 / 重复组件 → 红', () => {
  const missingState = structuredClone(document)
  missingState.components[0].states.pop()
  assert.equal(verify({ document: missingState }).ok, false)

  const duplicateComponent = structuredClone(document)
  duplicateComponent.components[1] = structuredClone(duplicateComponent.components[0])
  assert.equal(verify({ document: duplicateComponent }).ok, false)
})

test('partial 缺 gap / referenceOnly roleRef / 缺引用文件 → 红', () => {
  const noGap = structuredClone(document)
  const partial = noGap.components.flatMap(component => component.states).find(state => state.coverage === 'partial')
  partial.gaps = []
  assert.equal(verify({ document: noGap }).ok, false)

  const referenceOnly = structuredClone(document)
  referenceOnly.components[0].states[0].roleRefs = ['motion.reducedMotion']
  assert.equal(verify({ document: referenceOnly }).ok, false)

  const missingFile = structuredClone(document)
  missingFile.components[0].states[0].evidence.push('docs/does-not-exist.mjs::missing')
  const result = verify({ document: missingFile })
  assert.equal(result.ok, false)
  assert.ok(result.errors.some(error => error.includes('引用文件不存在')), result.errors.join('\n'))
})

test('hostAnchor 清单来自契约 AST，且包含真实锚点', () => {
  assert.ok(hostAnchors.includes('[class$=_primary]'))
  assert.ok(hostAnchors.includes('_viewport'))
  assert.ok(hostAnchors.includes('_card'))
  assert.ok(hostAnchors.includes('data-model-menu'))
  assert.ok(hostAnchors.includes('data-message-bubble'))
  assert.equal(hostAnchors.includes('gOeFyG_card'), false)
  assert.equal(hostAnchors.includes('not-a-real-host-anchor'), false)
  assert.deepEqual(P0_COMPONENT_IDS, ['settings-page', 'sidebar', 'composer', 'user-bubble', 'tool-menu', 'turn-navigator'])
  assert.equal(STATE_IDS.length, 10)
})
