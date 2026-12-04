/**
 * 设计语言模型生成器（2026-12-04，阶段 2.1）。
 *
 * 唯一输入：
 *   - docs/baselines/zcode-4.1.2.json（批准基线，角色值/证据/消费点的唯一真源）
 *   - docs/design-language/classification.json（layer/type/referenceOnly 结构元数据）
 *   - docs/design-language/references.json（显式角色引用关系）
 *
 * 输出：docs/design-language/model.json。禁止手写 model.json。
 * 默认写入；--check 只比较，不写文件，用于漂移检查。
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
export const BASELINE_PATH = 'docs/baselines/zcode-4.1.2.json'
export const CLASSIFICATION_PATH = 'docs/design-language/classification.json'
export const REFERENCES_PATH = 'docs/design-language/references.json'
export const MODEL_PATH = 'docs/design-language/model.json'

export const LAYERS = new Set(['primitive', 'semantic', 'component'])
export const TYPES = new Set(['color', 'dimension', 'fontFamily', 'fontWeight', 'duration', 'shadow', 'number', 'string', 'composite'])
export const LAYER_RANK = Object.freeze({ primitive: 0, semantic: 1, component: 2 })

export const EVIDENCE_STATUS_MAP = Object.freeze({
  'live+static': 'live',
  'static+live-light-only': 'static',
  'static+live-at30': 'static',
  'static-runtime-unverified': 'static',
  static: 'static',
  live: 'live',
  inferred: 'inferred',
})

export function mapEvidenceStatus(status) {
  const mapped = EVIDENCE_STATUS_MAP[status]
  if (mapped === undefined) throw new Error(`未知基线 evidence.status：${status}`)
  return mapped
}

export function sha256File(path) {
  return createHash('sha256').update(readFileSync(path)).digest('hex')
}

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'))
}

function baselineRoleMap(baseline) {
  const map = new Map()
  for (const [category, roles] of Object.entries(baseline.roles ?? {})) {
    for (const [name, role] of Object.entries(roles ?? {})) map.set(`${category}.${name}`, role)
  }
  return map
}

function assertExactRoleKeys(actual, expected, label) {
  const actualSorted = Object.keys(actual).sort()
  const expectedSorted = [...expected].sort()
  if (JSON.stringify(actualSorted) !== JSON.stringify(expectedSorted)) {
    const missing = expectedSorted.filter(id => !actualSorted.includes(id))
    const extra = actualSorted.filter(id => !expectedSorted.includes(id))
    throw new Error(`${label} 与基线角色集合不一致：缺少 ${missing.join('、') || '（无）'}；多出 ${extra.join('、') || '（无）'}`)
  }
}

function validateClassification(classification, roleMap) {
  if (classification.schemaVersion !== 1) throw new Error('classification.json schemaVersion 必须是 1')
  if (classification.sourceBaseline !== BASELINE_PATH) throw new Error(`classification.sourceBaseline 必须是 ${BASELINE_PATH}`)
  if (!classification.roles || typeof classification.roles !== 'object') throw new Error('classification.roles 必须是对象')
  assertExactRoleKeys(classification.roles, roleMap.keys(), 'classification.json')

  for (const [id, entry] of Object.entries(classification.roles)) {
    if (!LAYERS.has(entry.layer)) throw new Error(`${id} layer 非法：${entry.layer}`)
    if (!TYPES.has(entry.type)) throw new Error(`${id} type 非法：${entry.type}`)
    if (entry.referenceOnlyReason !== undefined && (typeof entry.referenceOnlyReason !== 'string' || entry.referenceOnlyReason.trim() === '')) {
      throw new Error(`${id} referenceOnlyReason 必须是非空字符串`)
    }
    for (const key of Object.keys(entry)) {
      if (!['layer', 'type', 'referenceOnlyReason'].includes(key)) throw new Error(`${id} classification 含未知字段：${key}`)
    }
  }
}

function validateReferences(references, roleMap, classification) {
  if (references.schemaVersion !== 1) throw new Error('references.json schemaVersion 必须是 1')
  if (!references.roles || typeof references.roles !== 'object') throw new Error('references.roles 必须是对象')
  assertExactRoleKeys(references.roles, roleMap.keys(), 'references.json')

  for (const [id, refs] of Object.entries(references.roles)) {
    if (!Array.isArray(refs)) throw new Error(`${id} references 必须是数组`)
    if (new Set(refs).size !== refs.length) throw new Error(`${id} references 含重复 ID`)
    for (const ref of refs) {
      if (ref === id) throw new Error(`${id} references 不允许自引用`)
      if (!roleMap.has(ref)) throw new Error(`${id} references 指向不存在的角色：${ref}`)
      if (LAYER_RANK[classification.roles[ref].layer] > LAYER_RANK[classification.roles[id].layer]) {
        throw new Error(`${id} references 指向更高层角色：${ref}`)
      }
    }
  }

  // 同层引用允许，但必须无环。
  const visiting = new Set()
  const visited = new Set()
  const visit = id => {
    if (visiting.has(id)) throw new Error(`references 存在环：${id}`)
    if (visited.has(id)) return
    visiting.add(id)
    for (const ref of references.roles[id]) visit(ref)
    visiting.delete(id)
    visited.add(id)
  }
  for (const id of Object.keys(references.roles)) visit(id)
}

/** 从批准基线 + 结构元数据构建 model 对象；不写文件。 */
export function buildDesignModel({ baseline, baselineSha256, classification, references }) {
  const roleMap = baselineRoleMap(baseline)
  validateClassification(classification, roleMap)
  validateReferences(references, roleMap, classification)

  const roles = [...roleMap.keys()].sort().map(id => {
    const source = roleMap.get(id)
    const meta = classification.roles[id]
    return {
      id,
      layer: meta.layer,
      type: meta.type,
      value: source.computed,
      description: source.scope,
      evidence: {
        status: mapEvidenceStatus(source.evidence.status),
        baselineStatus: source.evidence.status,
        refs: source.evidence.refs,
      },
      consumption: meta.referenceOnlyReason !== undefined
        ? { referenceOnly: true, reason: meta.referenceOnlyReason }
        : { consumedBy: source.consumedBy },
      references: references.roles[id],
    }
  })

  return {
    schemaVersion: 1,
    source: {
      baseline: BASELINE_PATH,
      baselineSha256,
      version: baseline.version,
      asarSha: baseline.asarSha,
      verifiedOn: baseline.verifiedOn,
      roleCount: roles.length,
    },
    roles,
  }
}

export function summarizeModel(model) {
  const layers = { primitive: 0, semantic: 0, component: 0 }
  let referenceOnly = 0
  let nonEmptyReferences = 0
  for (const role of model.roles) {
    layers[role.layer] += 1
    if (role.consumption.referenceOnly) referenceOnly += 1
    if (role.references.length > 0) nonEmptyReferences += 1
  }
  return { roles: model.roles.length, layers, referenceOnly, nonEmptyReferences, emptyReferences: model.roles.length - nonEmptyReferences }
}

/** 生成或核对 model.json。 */
export function generateDesignModel({
  repo = ROOT,
  baselinePath = BASELINE_PATH,
  classificationPath = CLASSIFICATION_PATH,
  referencesPath = REFERENCES_PATH,
  outPath = MODEL_PATH,
  check = false,
} = {}) {
  const baselineAbs = resolve(repo, baselinePath)
  const classificationAbs = resolve(repo, classificationPath)
  const referencesAbs = resolve(repo, referencesPath)
  const outAbs = resolve(repo, outPath)

  const baseline = readJson(baselineAbs)
  const classification = readJson(classificationAbs)
  const references = readJson(referencesAbs)
  const model = buildDesignModel({
    baseline,
    baselineSha256: sha256File(baselineAbs),
    classification,
    references,
  })
  const serialized = `${JSON.stringify(model, null, 2)}\n`

  if (check) {
    const ok = existsSync(outAbs) && readFileSync(outAbs, 'utf8') === serialized
    return { ok, model, outPath: outAbs, reason: ok ? null : 'model.json 与生成结果不一致（基线或元数据已变，需重跑生成器）' }
  }

  mkdirSync(dirname(outAbs), { recursive: true })
  writeFileSync(outAbs, serialized)
  return { ok: true, model, outPath: outAbs, reason: null }
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isMain) {
  const args = process.argv.slice(2)
  const value = name => {
    const index = args.indexOf(name)
    return index >= 0 ? args[index + 1] : undefined
  }
  try {
    const result = generateDesignModel({
      repo: resolve(value('--repo') ?? ROOT),
      baselinePath: value('--baseline'),
      classificationPath: value('--classification'),
      referencesPath: value('--references'),
      outPath: value('--out'),
      check: args.includes('--check'),
    })
    if (!result.ok) {
      console.error(`✗ design-model：${result.reason}`)
      process.exit(1)
    }
    const stats = summarizeModel(result.model)
    console.log(
      `✓ design-model：${stats.roles} 角色 / primitive ${stats.layers.primitive} / semantic ${stats.layers.semantic} / component ${stats.layers.component} / `
      + `referenceOnly ${stats.referenceOnly} / references 非空 ${stats.nonEmptyReferences} / 空 ${stats.emptyReferences}`,
    )
    console.log(`  输出：${result.outPath}`)
  } catch (error) {
    console.error(`✗ design-model：${error.message}`)
    process.exit(1)
  }
}
