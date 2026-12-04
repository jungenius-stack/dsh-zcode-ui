/**
 * 2.4 回归：设计文档生成与漂移。
 *
 * a) 改 model 值但文档未重生成 → 红
 * b) 改 components coverage/gap 但文档未重生成 → 红
 * c) N/A 不计入 applicable 分母
 * d) referenceOnly 不计入 consumable 分母
 * e) 手改 generated 文件 → 红
 * f) 生成器幂等
 */
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import {
  GENERATED_FILES,
  generateDesignDocs,
  verifyDesignDocsData,
} from '../scripts/lib/design-docs.mjs'
import { verifyDesignDocs } from '../scripts/verify-design-docs.mjs'

const REPO = dirname(dirname(fileURLToPath(import.meta.url)))
const GENERATED_DIR = join(REPO, 'docs/design-language/generated')
const readJson = path => JSON.parse(readFileSync(path, 'utf8'))
const model = readJson(join(REPO, 'docs/design-language/model.json'))
const components = readJson(join(REPO, 'docs/design-language/components.json'))
const expected = generateDesignDocs({ model, components })
const committed = Object.fromEntries(GENERATED_FILES.map(name => [name, readFileSync(join(GENERATED_DIR, name), 'utf8')]))

test('四个生成物与提交产物逐字节一致', () => {
  const result = verifyDesignDocsData({ generated: committed, expected })
  assert.equal(result.ok, true, result.errors.join('\n'))
  assert.equal(verifyDesignDocs({ repo: REPO }).ok, true)
})

test('a) 改 model 值但文档未重生成 → 红', () => {
  const changed = structuredClone(model)
  changed.roles[0].value.light = '#000000'
  const drifted = generateDesignDocs({ model: changed, components })
  const result = verifyDesignDocsData({ generated: committed, expected: drifted })
  assert.equal(result.ok, false)
  assert.ok(result.errors.some(error => error.includes('tokens.md')), result.errors.join('\n'))
})

test('b) 改 components coverage/gap 但文档未重生成 → 红', () => {
  const changed = structuredClone(components)
  const state = changed.components[0].states[0]
  state.coverage = state.coverage === 'full' ? 'partial' : 'full'
  state.gaps = ['注入缺口']
  const drifted = generateDesignDocs({ model, components: changed })
  const result = verifyDesignDocsData({ generated: committed, expected: drifted })
  assert.equal(result.ok, false)
  assert.ok(result.errors.some(error => error.includes('coverage.md')), result.errors.join('\n'))
  assert.ok(result.errors.some(error => error.includes('gaps.md')), result.errors.join('\n'))
})

test('c) N/A 不计入 applicable 分母', () => {
  const metrics = expected.metrics
  assert.equal(metrics.states.totalStates, 60)
  assert.equal(metrics.states.applicableStates, 42)
  assert.equal(metrics.states.notApplicableStates, 18)
  assert.equal(metrics.states.fullStates, 33)
  assert.equal(metrics.states.applicableCoverage, Number((33 / 42).toFixed(6)))
  assert.equal(metrics.states.evidenceCoverage, 1)
  assert.equal(metrics.states.testCoverage, Number((33 / 42).toFixed(6)))
})

test('d) referenceOnly 不计入 consumable 分母', () => {
  const metrics = expected.metrics.roles
  assert.equal(metrics.totalRoles, 90)
  assert.equal(metrics.referenceOnlyRoles, 5)
  assert.equal(metrics.consumableRoles, 85)
  assert.equal(metrics.rolesReferencedByApplicableStates, 29)
  assert.equal(metrics.consumableRolesNotReferenced, 56)
  assert.deepEqual(metrics.rolesByEvidenceStatus, { live: 6, static: 84, inferred: 0 })
})

test('e) 手改 generated 文件 → 红', () => {
  const generated = { ...committed, 'metrics.json': `${committed['metrics.json']}\n/* tampered */\n` }
  const result = verifyDesignDocsData({ generated, expected })
  assert.equal(result.ok, false)
  assert.ok(result.errors.some(error => error.includes('metrics.json')), result.errors.join('\n'))
})

test('f) 生成器幂等', () => {
  const again = generateDesignDocs({ model, components })
  assert.deepEqual(again, expected)
})

test('verify-design-docs 对临时目录逐字节校验', () => {
  const dir = mkdtempSync(join(tmpdir(), 'dcu-design-docs-'))
  try {
    for (const name of GENERATED_FILES) writeFileSync(join(dir, name), committed[name])
    assert.equal(verifyDesignDocs({ repo: REPO, generatedDir: dir }).ok, true)
    writeFileSync(join(dir, 'coverage.md'), `${committed['coverage.md']}\ntampered\n`)
    assert.equal(verifyDesignDocs({ repo: REPO, generatedDir: dir }).ok, false)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('每个组件指标与总指标口径一致', () => {
  const metrics = expected.metrics
  assert.equal(metrics.components['settings-page'].applicableStates, 8)
  assert.equal(metrics.components['sidebar'].applicableStates, 10)
  assert.equal(metrics.components['composer'].applicableStates, 7)
  assert.equal(metrics.components['user-bubble'].applicableStates, 5)
  assert.equal(metrics.components['tool-menu'].applicableStates, 6)
  assert.equal(metrics.components['turn-navigator'].applicableStates, 6)
  assert.equal(
    Object.values(metrics.components).reduce((sum, item) => sum + item.applicableStates, 0),
    metrics.states.applicableStates,
  )
})
