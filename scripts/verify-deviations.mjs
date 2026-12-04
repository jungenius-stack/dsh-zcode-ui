/**
 * 偏离登记校验器（2026-12-04，阶段 2.5 正式化）。
 *
 * 校验 AJV schema、ID 唯一、roleRefs/componentRefs 存在、evidence 文件存在，
 * 以及 active / deviation / scope-exclusion / verification-gap 的治理字段。
 *
 * 用法: node scripts/verify-deviations.mjs [--repo <path>]
 */
import Ajv from 'ajv/dist/2020.js'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
export const DEVIATIONS_PATH = 'docs/design-language/deviations.json'
export const DEVIATIONS_SCHEMA_PATH = 'docs/design-language/deviations.schema.json'
export const MODEL_PATH = 'docs/design-language/model.json'
export const COMPONENTS_PATH = 'docs/design-language/components.json'

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'))
}

export function compileDeviationsSchema(schema) {
  const ajv = new Ajv({ strict: false, allErrors: true, formats: { date: true } })
  return ajv.compile(schema)
}

function referencePath(reference) {
  return reference
    .split('::')[0]
    .split('#')[0]
    .replace(/:\d+(?:[-–]\d+)?$/, '')
}

/** 纯数据校验，便于测试注入篡改。 */
export function verifyDeviationsData({ registry, model, components, repo = ROOT, ajvValidate }) {
  const errors = []
  const stats = {
    records: 0,
    categories: { deviation: 0, 'scope-exclusion': 0, 'verification-gap': 0, 'aligned-reference': 0 },
    statuses: { active: 0, monitoring: 0, resolved: 0 },
  }

  if (!ajvValidate(registry)) {
    for (const error of ajvValidate.errors ?? []) errors.push(`schema ${error.instancePath || '/'} ${error.message}`)
  }

  const records = Array.isArray(registry?.records) ? registry.records : []
  const ids = records.map(record => record.id)
  if (new Set(ids).size !== ids.length) errors.push('偏离 ID 重复')

  const roleIds = new Set((model?.roles ?? []).map(role => role.id))
  const componentIds = new Set((components?.components ?? []).map(component => component.id))

  for (const record of records) {
    stats.records += 1
    stats.categories[record.category] = (stats.categories[record.category] ?? 0) + 1
    stats.statuses[record.status] = (stats.statuses[record.status] ?? 0) + 1
    const label = record.id

    for (const roleRef of record.roleRefs ?? []) {
      if (!roleIds.has(roleRef)) errors.push(`${label} roleRef 不存在：${roleRef}`)
    }
    for (const componentRef of record.componentRefs ?? []) {
      if (!componentIds.has(componentRef)) errors.push(`${label} componentRef 不存在：${componentRef}`)
    }
    for (const reference of record.evidence ?? []) {
      const path = referencePath(reference)
      if (path === '' || !existsSync(join(repo, path))) errors.push(`${label} evidence 文件不存在：${reference}`)
    }

    if (record.status === 'active') {
      if (!record.owner) errors.push(`${label} active 项缺少 owner`)
      if (!record.reviewBy) errors.push(`${label} active 项缺少 reviewBy`)
      if (!record.resolutionCondition && !record.retireWhen) errors.push(`${label} active 项缺少 resolutionCondition/retireWhen`)
    }
    if (record.category === 'deviation' || record.category === 'scope-exclusion') {
      if (!record.approvedBy || !record.approvedAt) errors.push(`${label} deviation/scope-exclusion 缺少 approvedBy/approvedAt`)
    }
    if (record.category === 'verification-gap' && !record.resolutionCondition) {
      errors.push(`${label} verification-gap 缺少 resolutionCondition`)
    }
  }

  return { ok: errors.length === 0, errors, stats }
}

export function verifyDeviations({ repo = ROOT } = {}) {
  const registry = readJson(join(repo, DEVIATIONS_PATH))
  const schema = readJson(join(repo, DEVIATIONS_SCHEMA_PATH))
  const model = readJson(join(repo, MODEL_PATH))
  const components = readJson(join(repo, COMPONENTS_PATH))
  const ajvValidate = compileDeviationsSchema(schema)
  return verifyDeviationsData({ registry, model, components, repo, ajvValidate })
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isMain) {
  const args = process.argv.slice(2)
  const value = name => {
    const index = args.indexOf(name)
    return index >= 0 ? args[index + 1] : undefined
  }
  try {
    const result = verifyDeviations({ repo: resolve(value('--repo') ?? ROOT) })
    if (!result.ok) {
      console.error(`✗ deviations：${result.errors.length} 项失败`)
      for (const error of result.errors) console.error(`  · ${error}`)
      process.exit(1)
    }
    const stats = result.stats
    console.log(
      `✓ deviations：${stats.records} 条 / deviation ${stats.categories.deviation} / scope-exclusion ${stats.categories['scope-exclusion']} / `
      + `verification-gap ${stats.categories['verification-gap']} / aligned-reference ${stats.categories['aligned-reference']} / `
      + `active ${stats.statuses.active} / monitoring ${stats.statuses.monitoring} / resolved ${stats.statuses.resolved}`,
    )
  } catch (error) {
    console.error(`✗ deviations：${error.message}`)
    process.exit(1)
  }
}
