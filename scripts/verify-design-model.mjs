/**
 * 设计语言模型校验器（2026-12-04，阶段 2.1）。
 *
 * 两层校验：
 *   1. AJV：docs/design-language/schema.json 的结构规则；
 *   2. 跨记录规则：角色集合、基线 SHA、引用存在/自引用/环、deprecated 替代角色、
 *      roleCount、evidence 状态映射，以及 model 必须逐字段等于生成结果。
 *
 * 用法: node scripts/verify-design-model.mjs [--repo <path>]
 */
import Ajv from 'ajv/dist/2020.js'
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { isDeepStrictEqual } from 'node:util'
import {
  BASELINE_PATH,
  CLASSIFICATION_PATH,
  LAYER_RANK,
  LAYERS,
  MODEL_PATH,
  REFERENCES_PATH,
  TYPES,
  mapEvidenceStatus,
  sha256File,
} from './generate-design-model.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
export const SCHEMA_PATH = 'docs/design-language/schema.json'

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

export function compileSchema(schema) {
  const ajv = new Ajv({ strict: false, allErrors: true })
  return ajv.compile(schema)
}

function checkReferenceGraph(references, classificationRoles, baselineIds, label, errors) {
  const graph = references?.roles ?? {}
  for (const [id, refs] of Object.entries(graph)) {
    if (!Array.isArray(refs)) {
      errors.push(`${label} ${id} references 必须是数组`)
      continue
    }
    if (new Set(refs).size !== refs.length) errors.push(`${label} ${id} references 含重复 ID`)
    for (const ref of refs) {
      if (ref === id) errors.push(`${label} ${id} references 不允许自引用`)
      if (!baselineIds.has(ref)) errors.push(`${label} ${id} references 指向不存在的角色：${ref}`)
      else if (classificationRoles[id] && classificationRoles[ref]
        && LAYER_RANK[classificationRoles[ref].layer] > LAYER_RANK[classificationRoles[id].layer]) {
        errors.push(`${label} ${id} references 指向更高层角色：${ref}`)
      }
    }
  }

  const visiting = new Set()
  const visited = new Set()
  const visit = id => {
    if (visiting.has(id)) {
      errors.push(`${label} references 存在环：${id}`)
      return
    }
    if (visited.has(id)) return
    visiting.add(id)
    for (const ref of graph[id] ?? []) visit(ref)
    visiting.delete(id)
    visited.add(id)
  }
  for (const id of Object.keys(graph)) visit(id)
}

/**
 * 纯数据校验，便于测试注入篡改。ajvValidate 由 compileSchema() 生成。
 */
export function verifyDesignModelData({ model, baseline, baselineSha256, classification, references, ajvValidate }) {
  const errors = []
  const stats = { roles: 0, baselineRoles: 0, layers: { primitive: 0, semantic: 0, component: 0 }, referenceOnly: 0, nonEmptyReferences: 0, emptyReferences: 0 }

  if (!ajvValidate(model)) {
    for (const error of ajvValidate.errors ?? []) {
      errors.push(`schema ${error.instancePath || '/'} ${error.message}`)
    }
  }

  const modelRoles = Array.isArray(model?.roles) ? model.roles : []
  const modelById = new Map()
  for (const role of modelRoles) {
    if (!role || typeof role.id !== 'string') {
      errors.push('model.roles 含缺少 id 的记录')
      continue
    }
    if (modelById.has(role.id)) errors.push(`重复角色 ID：${role.id}`)
    modelById.set(role.id, role)
  }

  const baselineById = baselineRoleMap(baseline)
  const baselineIds = [...baselineById.keys()].sort()
  const baselineIdSet = new Set(baselineIds)
  const modelIds = [...modelById.keys()].sort()
  stats.roles = modelRoles.length
  stats.baselineRoles = baselineIds.length

  if (!isDeepStrictEqual(modelIds, baselineIds)) {
    const missing = baselineIds.filter(id => !modelById.has(id))
    const extra = modelIds.filter(id => !baselineIdSet.has(id))
    errors.push(`角色集合与基线不一致：缺少 ${missing.join('、') || '（无）'}；多出 ${extra.join('、') || '（无）'}`)
  }

  if (model?.source?.roleCount !== modelRoles.length) {
    errors.push(`source.roleCount=${model?.source?.roleCount} 与 roles.length=${modelRoles.length} 不一致`)
  }
  if (model?.source?.baselineSha256 !== baselineSha256) {
    errors.push(`source.baselineSha256 与基线真实 SHA 不一致：${model?.source?.baselineSha256} != ${baselineSha256}`)
  }
  if (model?.source?.baseline !== BASELINE_PATH) errors.push(`source.baseline 必须是 ${BASELINE_PATH}`)
  if (model?.source?.version !== baseline.version) errors.push('source.version 与基线版本不一致')
  if (model?.source?.asarSha !== baseline.asarSha) errors.push('source.asarSha 与基线 asarSha 不一致')

  const classificationIds = Object.keys(classification?.roles ?? {}).sort()
  const referencesIds = Object.keys(references?.roles ?? {}).sort()
  if (!isDeepStrictEqual(classificationIds, baselineIds)) errors.push('classification.json 角色集合与基线不一致')
  if (!isDeepStrictEqual(referencesIds, baselineIds)) errors.push('references.json 角色集合与基线不一致')

  for (const [id, entry] of Object.entries(classification?.roles ?? {})) {
    if (!LAYERS.has(entry.layer)) errors.push(`${id} classification.layer 非法：${entry.layer}`)
    if (!TYPES.has(entry.type)) errors.push(`${id} classification.type 非法：${entry.type}`)
    if (entry.referenceOnlyReason !== undefined && (typeof entry.referenceOnlyReason !== 'string' || entry.referenceOnlyReason.trim() === '')) {
      errors.push(`${id} classification.referenceOnlyReason 必须是非空字符串`)
    }
    for (const key of Object.keys(entry)) {
      if (!['layer', 'type', 'referenceOnlyReason'].includes(key)) errors.push(`${id} classification 含未知字段：${key}`)
    }
  }

  checkReferenceGraph(references, classification?.roles ?? {}, baselineIdSet, 'references.json', errors)
  checkReferenceGraph({ roles: Object.fromEntries([...modelById].map(([id, role]) => [id, role.references])) }, classification?.roles ?? {}, baselineIdSet, 'model', errors)

  for (const [id, role] of modelById) {
    const source = baselineById.get(id)
    const meta = classification?.roles?.[id]
    if (!source) continue
    if (!meta) {
      errors.push(`${id} 缺少 classification 元数据`)
      continue
    }

    if (role.layer !== meta.layer) errors.push(`${id} layer 与 classification 不一致`)
    if (role.type !== meta.type) errors.push(`${id} type 与 classification 不一致`)
    if (!isDeepStrictEqual(role.value, source.computed)) errors.push(`${id} value 与基线 computed 不一致`)
    if (role.description !== source.scope) errors.push(`${id} description 与基线 scope 不一致`)

    const expectedStatus = mapEvidenceStatus(source.evidence.status)
    if (role.evidence?.baselineStatus !== source.evidence.status) errors.push(`${id} evidence.baselineStatus 与基线不一致`)
    if (role.evidence?.status !== expectedStatus) errors.push(`${id} evidence.status 映射错误：应为 ${expectedStatus}`)
    if (!isDeepStrictEqual(role.evidence?.refs, source.evidence.refs)) errors.push(`${id} evidence.refs 与基线不一致`)

    if (meta.referenceOnlyReason !== undefined) {
      if (role.consumption?.referenceOnly !== true || role.consumption.reason !== meta.referenceOnlyReason) {
        errors.push(`${id} consumption 必须是 referenceOnly，且理由与 classification 一致`)
      }
    } else if (!isDeepStrictEqual(role.consumption?.consumedBy, source.consumedBy)) {
      errors.push(`${id} consumption.consumedBy 与基线不一致`)
    }

    if (!isDeepStrictEqual(role.references, references?.roles?.[id])) errors.push(`${id} references 与 references.json 不一致`)

    if (role.deprecated !== undefined) {
      if (!baselineIdSet.has(role.deprecated.replacement)) errors.push(`${id} deprecated.replacement 不存在：${role.deprecated.replacement}`)
    }

    stats.layers[role.layer] = (stats.layers[role.layer] ?? 0) + 1
    if (role.consumption?.referenceOnly === true) stats.referenceOnly += 1
    if (Array.isArray(role.references) && role.references.length > 0) stats.nonEmptyReferences += 1
    else stats.emptyReferences += 1
  }

  return { ok: errors.length === 0, errors, stats }
}

/** 从磁盘加载并校验。 */
export function verifyDesignModel({
  repo = ROOT,
  modelPath = MODEL_PATH,
  baselinePath = BASELINE_PATH,
  classificationPath = CLASSIFICATION_PATH,
  referencesPath = REFERENCES_PATH,
  schemaPath = SCHEMA_PATH,
} = {}) {
  const baselineAbs = resolve(repo, baselinePath)
  const model = readJson(resolve(repo, modelPath))
  const baseline = readJson(baselineAbs)
  const classification = readJson(resolve(repo, classificationPath))
  const references = readJson(resolve(repo, referencesPath))
  const schema = readJson(resolve(repo, schemaPath))
  const ajvValidate = compileSchema(schema)
  return verifyDesignModelData({
    model,
    baseline,
    baselineSha256: sha256File(baselineAbs),
    classification,
    references,
    ajvValidate,
  })
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isMain) {
  const args = process.argv.slice(2)
  const value = name => {
    const index = args.indexOf(name)
    return index >= 0 ? args[index + 1] : undefined
  }
  try {
    const result = verifyDesignModel({
      repo: resolve(value('--repo') ?? ROOT),
      modelPath: value('--model'),
      baselinePath: value('--baseline'),
      classificationPath: value('--classification'),
      referencesPath: value('--references'),
      schemaPath: value('--schema'),
    })
    if (!result.ok) {
      console.error(`✗ design-model：${result.errors.length} 项失败`)
      for (const error of result.errors) console.error(`  · ${error}`)
      process.exit(1)
    }
    const stats = result.stats
    console.log(
      `✓ design-model：${stats.roles} 角色 / primitive ${stats.layers.primitive} / semantic ${stats.layers.semantic} / component ${stats.layers.component} / `
      + `referenceOnly ${stats.referenceOnly} / references 非空 ${stats.nonEmptyReferences} / 空 ${stats.emptyReferences}`,
    )
  } catch (error) {
    console.error(`✗ design-model：${error.message}`)
    process.exit(1)
  }
}
