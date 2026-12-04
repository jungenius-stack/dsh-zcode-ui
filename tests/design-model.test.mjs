/**
 * 2.1 回归：设计语言模型生成与校验。
 *
 * a) 删除任一角色 → 红
 * b) 角色名改一个字符 → 红
 * c) 缺 type/layer/evidence/references → 红
 * d) consumedBy 为空且无 referenceOnly 理由 → 红
 * e) 基线改值但 model 未重生成 → 红
 * f) 90 角色全部通过 → 绿
 */
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import {
  buildDesignModel,
  generateDesignModel,
  sha256File,
} from '../scripts/generate-design-model.mjs'
import {
  compileSchema,
  verifyDesignModelData,
} from '../scripts/verify-design-model.mjs'

const REPO = dirname(dirname(fileURLToPath(import.meta.url)))
const readJson = path => JSON.parse(readFileSync(path, 'utf8'))
const baselinePath = join(REPO, 'docs/baselines/zcode-4.1.2.json')
const baseline = readJson(baselinePath)
const baselineSha256 = sha256File(baselinePath)
const classification = readJson(join(REPO, 'docs/design-language/classification.json'))
const references = readJson(join(REPO, 'docs/design-language/references.json'))
const model = readJson(join(REPO, 'docs/design-language/model.json'))
const schema = readJson(join(REPO, 'docs/design-language/schema.json'))
const ajvValidate = compileSchema(schema)

function verify(overrides = {}) {
  return verifyDesignModelData({
    model,
    baseline,
    baselineSha256,
    classification,
    references,
    ajvValidate,
    ...overrides,
  })
}

test('f) 90 角色全部通过，且 model 等于生成结果', () => {
  const result = verify()
  assert.equal(result.ok, true, result.errors.join('\n'))
  assert.equal(result.stats.roles, 90)
  assert.deepEqual(result.stats.layers, { primitive: 47, semantic: 28, component: 15 })
  assert.equal(result.stats.referenceOnly, 5)
  assert.equal(result.stats.nonEmptyReferences, 10)
  assert.equal(result.stats.emptyReferences, 80)

  const generated = buildDesignModel({ baseline, baselineSha256, classification, references })
  assert.deepEqual(generated, model, 'model.json 必须逐字段等于生成结果')
})

test('a) 删除任一角色 → 红', () => {
  for (const role of model.roles) {
    const mutated = structuredClone(model)
    mutated.roles = mutated.roles.filter(item => item.id !== role.id)
    const result = verify({ model: mutated })
    assert.equal(result.ok, false, `删除 ${role.id} 后必须失败`)
  }
})

test('b) 角色名改一个字符 → 红', () => {
  const mutated = structuredClone(model)
  mutated.roles[0].id = `${mutated.roles[0].id}X`
  const result = verify({ model: mutated })
  assert.equal(result.ok, false)
  assert.ok(result.errors.some(error => error.includes('角色集合与基线不一致')), result.errors.join('\n'))
})

test('c) 缺 type / layer / evidence / references → 红', () => {
  for (const field of ['type', 'layer', 'evidence', 'references']) {
    const mutated = structuredClone(model)
    delete mutated.roles[0][field]
    const result = verify({ model: mutated })
    assert.equal(result.ok, false, `缺少 ${field} 必须失败`)
  }
})

test('d) consumedBy 为空且无 referenceOnly 理由 → 红', () => {
  const target = model.roles.find(role => role.consumption.referenceOnly !== true)
  const mutated = structuredClone(model)
  mutated.roles.find(role => role.id === target.id).consumption = { consumedBy: [] }
  const result = verify({ model: mutated })
  assert.equal(result.ok, false)
  assert.ok(result.errors.some(error => error.includes('schema')), result.errors.join('\n'))
})

test('e) 基线改值但 model 未重生成 → 红', () => {
  const changed = structuredClone(baseline)
  changed.roles.colors.background.computed.light = '#000000'

  const valueDrift = verify({ baseline: changed })
  assert.equal(valueDrift.ok, false)
  assert.ok(valueDrift.errors.some(error => error.includes('colors.background value')), valueDrift.errors.join('\n'))

  const changedSha = createHash('sha256').update(JSON.stringify(changed)).digest('hex')
  const shaDrift = verify({ baseline: changed, baselineSha256: changedSha })
  assert.equal(shaDrift.ok, false)
  assert.ok(shaDrift.errors.some(error => error.includes('baselineSha256')), shaDrift.errors.join('\n'))
})

test('references 自引用 / 不存在 / deprecated 替代不存在 → 红', () => {
  const selfRef = structuredClone(model)
  selfRef.roles[0].references = [selfRef.roles[0].id]
  assert.equal(verify({ model: selfRef }).ok, false)

  const missingRef = structuredClone(model)
  missingRef.roles[0].references = ['colors.nope']
  assert.equal(verify({ model: missingRef }).ok, false)

  const missingReplacement = structuredClone(model)
  missingReplacement.roles[0].deprecated = { replacement: 'colors.nope' }
  assert.equal(verify({ model: missingReplacement }).ok, false)
})

test('evidence 状态映射错误 / roleCount 错误 / baselineSha 错误 → 红', () => {
  const wrongStatus = structuredClone(model)
  const staticRole = wrongStatus.roles.find(role => role.evidence.status === 'static')
  staticRole.evidence.status = 'live'
  assert.equal(verify({ model: wrongStatus }).ok, false)

  const wrongCount = structuredClone(model)
  wrongCount.source.roleCount = 89
  assert.equal(verify({ model: wrongCount }).ok, false)

  assert.equal(verify({ baselineSha256: '0'.repeat(64) }).ok, false)
})

test('classification / references 元数据单边修改 → 红', () => {
  const wrongClassification = structuredClone(classification)
  wrongClassification.roles['colors.background'].layer = 'primitive'
  assert.equal(verify({ classification: wrongClassification }).ok, false)

  const wrongReferences = structuredClone(references)
  wrongReferences.roles['colors.background'] = ['colors.foreground']
  assert.equal(verify({ references: wrongReferences }).ok, false)
})

test('生成器 --check 能发现 model 漂移且不写文件', () => {
  const dir = mkdtempSync(join(tmpdir(), 'dcu-design-model-'))
  try {
    const out = join(dir, 'model.json')
    const first = generateDesignModel({ repo: REPO, outPath: out })
    assert.equal(first.ok, true)
    assert.equal(generateDesignModel({ repo: REPO, outPath: out, check: true }).ok, true)

    writeFileSync(out, '{}\n')
    assert.equal(generateDesignModel({ repo: REPO, outPath: out, check: true }).ok, false)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
