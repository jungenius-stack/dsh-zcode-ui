/**
 * 组件状态矩阵校验器（2026-12-04，阶段 2.3）。
 *
 * 校验：
 *   - AJV: docs/design-language/components.schema.json；
 *   - 六个 P0 组件齐全、ID 唯一；每组件 10 个状态齐全、ID 唯一；
 *   - roleRefs 全部存在于 model.json，且不能引用 referenceOnly 角色；
 *   - hostAnchors 全部存在于 host-anchor-contract.ts；
 *   - applicable=false 必须有理由；applicable=true 必须有 target 与 roleRefs；
 *   - coverage 必须与 evidence/tests 实际存在性一致；partial/none 必须写 gap；
 *   - evidence/tests 引用的文件必须存在。
 *
 * 用法: node scripts/verify-components.mjs [--repo <path>]
 */
import Ajv from 'ajv/dist/2020.js'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import ts from 'typescript'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
export const COMPONENTS_PATH = 'docs/design-language/components.json'
export const COMPONENTS_SCHEMA_PATH = 'docs/design-language/components.schema.json'
export const MODEL_PATH = 'docs/design-language/model.json'
export const HOST_ANCHOR_PATH = 'src/client/host-anchor-contract.ts'

export const P0_COMPONENT_IDS = ['settings-page', 'sidebar', 'composer', 'user-bubble', 'tool-menu', 'turn-navigator']
export const STATE_IDS = ['default', 'hover', 'focus', 'disabled', 'loading', 'empty', 'error', 'selected', 'expanded', 'collapsed']

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'))
}

export function compileComponentsSchema(schema) {
  const ajv = new Ajv({ strict: false, allErrors: true })
  return ajv.compile(schema)
}

/** 从 host-anchor-contract.ts 的 AST 抽取真实 anchors，不靠正则猜。 */
export function loadHostAnchors(repo = ROOT) {
  const path = join(repo, HOST_ANCHOR_PATH)
  const source = readFileSync(path, 'utf8')
  const sourceFile = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
  const anchors = new Set()
  const visit = node => {
    if (ts.isPropertyAssignment(node)) {
      const name = node.name.getText(sourceFile).replace(/["']/g, '')
      if (name === 'anchors' && ts.isArrayLiteralExpression(node.initializer)) {
        for (const element of node.initializer.elements) {
          if (ts.isStringLiteral(element)) anchors.add(element.text)
        }
      }
      if (name === 'anchor' && ts.isStringLiteral(node.initializer)) {
        anchors.add(node.initializer.text)
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(sourceFile)
  return [...anchors].sort()
}

function referencePath(reference) {
  return reference
    .split('::')[0]
    .split('#')[0]
    .replace(/:\d+(?:[-–]\d+)?$/, '')
}

function sameSet(actual, expected) {
  const a = [...actual].sort()
  const b = [...expected].sort()
  return JSON.stringify(a) === JSON.stringify(b)
}

/** 纯数据校验，便于测试注入篡改。 */
export function verifyComponentsData({ document, model, hostAnchors, repo = ROOT, ajvValidate }) {
  const errors = []
  const stats = {
    components: 0,
    states: 0,
    applicable: 0,
    notApplicable: 0,
    coverage: { full: 0, partial: 0, none: 0 },
    gaps: 0,
  }

  if (!ajvValidate(document)) {
    for (const error of ajvValidate.errors ?? []) {
      errors.push(`schema ${error.instancePath || '/'} ${error.message}`)
    }
  }

  const components = Array.isArray(document?.components) ? document.components : []
  const componentIds = components.map(component => component.id)
  if (new Set(componentIds).size !== componentIds.length) errors.push('组件 ID 重复')
  if (!sameSet(componentIds, P0_COMPONENT_IDS)) {
    errors.push(`P0 组件集合不完整：期望 ${P0_COMPONENT_IDS.join('、')}，实际 ${componentIds.join('、')}`)
  }

  const modelRoles = new Map((model?.roles ?? []).map(role => [role.id, role]))
  const hostAnchorSet = new Set(hostAnchors)

  for (const component of components) {
    stats.components += 1
    const states = Array.isArray(component.states) ? component.states : []
    const stateIds = states.map(state => state.id)
    if (new Set(stateIds).size !== stateIds.length) errors.push(`${component.id} 状态 ID 重复`)
    if (!sameSet(stateIds, STATE_IDS)) errors.push(`${component.id} 状态集合不完整`)

    const variantIds = (component.variants ?? []).map(variant => variant.id)
    if (new Set(variantIds).size !== variantIds.length) errors.push(`${component.id} variant ID 重复`)

    for (const state of states) {
      stats.states += 1
      const label = `${component.id}.${state.id}`
      if (state.applicable) stats.applicable += 1
      else stats.notApplicable += 1
      stats.coverage[state.coverage] = (stats.coverage[state.coverage] ?? 0) + 1
      stats.gaps += (state.gaps ?? []).length

      for (const roleRef of state.roleRefs ?? []) {
        const role = modelRoles.get(roleRef)
        if (role === undefined) errors.push(`${label} roleRef 不存在：${roleRef}`)
        else if (role.consumption?.referenceOnly === true) errors.push(`${label} roleRef 是 referenceOnly 角色：${roleRef}`)
      }
      for (const anchor of state.hostAnchors ?? []) {
        if (!hostAnchorSet.has(anchor)) errors.push(`${label} hostAnchor 不存在：${anchor}`)
      }

      const expectedCoverage = (state.evidence?.length ?? 0) > 0 && (state.tests?.length ?? 0) > 0
        ? 'full'
        : (state.evidence?.length ?? 0) > 0 || (state.tests?.length ?? 0) > 0 ? 'partial' : 'none'
      if (state.coverage !== expectedCoverage) {
        errors.push(`${label} coverage=${state.coverage} 与 evidence/tests 实际存在性不一致（应为 ${expectedCoverage}）`)
      }
      if (state.applicable && state.coverage !== 'full' && (state.gaps?.length ?? 0) === 0) {
        errors.push(`${label} coverage=${state.coverage} 必须写 gap`)
      }

      for (const reference of [...(state.evidence ?? []), ...(state.tests ?? [])]) {
        const path = referencePath(reference)
        if (path === '' || !existsSync(join(repo, path))) errors.push(`${label} 引用文件不存在：${reference}`)
      }
    }
  }

  return { ok: errors.length === 0, errors, stats }
}

export function verifyComponents({ repo = ROOT } = {}) {
  const document = readJson(join(repo, COMPONENTS_PATH))
  const schema = readJson(join(repo, COMPONENTS_SCHEMA_PATH))
  const model = readJson(join(repo, MODEL_PATH))
  const hostAnchors = loadHostAnchors(repo)
  const ajvValidate = compileComponentsSchema(schema)
  return verifyComponentsData({ document, model, hostAnchors, repo, ajvValidate })
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isMain) {
  const args = process.argv.slice(2)
  const value = name => {
    const index = args.indexOf(name)
    return index >= 0 ? args[index + 1] : undefined
  }
  try {
    const result = verifyComponents({ repo: resolve(value('--repo') ?? ROOT) })
    if (!result.ok) {
      console.error(`✗ components：${result.errors.length} 项失败`)
      for (const error of result.errors) console.error(`  · ${error}`)
      process.exit(1)
    }
    const stats = result.stats
    console.log(
      `✓ components：${stats.components} 个 P0 组件 / ${stats.states} 个状态 / applicable ${stats.applicable} / N/A ${stats.notApplicable} / `
      + `full ${stats.coverage.full} / partial ${stats.coverage.partial} / none ${stats.coverage.none} / gaps ${stats.gaps}`,
    )
  } catch (error) {
    console.error(`✗ components：${error.message}`)
    process.exit(1)
  }
}
