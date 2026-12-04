/**
 * 令牌分层与 characterization 纯函数（2026-12-04，阶段 3.1）。
 *
 * 当前运行时映射只从 src/client/zcode-tokens.ts 读取；生成映射只从
 * docs/design-language/token-layers.json + model.json 生成。本模块不写运行时文件。
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import ts from 'typescript'

export const TOKEN_LAYERS_PATH = 'docs/design-language/token-layers.json'
export const MODEL_PATH = 'docs/design-language/model.json'
export const CURRENT_TOKENS_PATH = 'src/client/zcode-tokens.ts'
export const MAP_NAMES = ['ZCODE_LIGHT', 'ZCODE_DARK', 'ZCODE_STRUCTURAL']
export const LAYERS = ['primitive', 'semantic', 'component', 'compatibility']

const THEME_BY_MAP = { ZCODE_LIGHT: 'light', ZCODE_DARK: 'dark', ZCODE_STRUCTURAL: 'structural' }

export function loadCurrentTokenMaps(repo) {
  const path = join(repo, CURRENT_TOKENS_PATH)
  const text = readFileSync(path, 'utf8')
  const sourceFile = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
  const maps = {}
  for (const statement of sourceFile.statements) {
    if (!ts.isVariableStatement(statement)) continue
    for (const declaration of statement.declarationList.declarations) {
      const name = declaration.name.getText(sourceFile)
      if (!MAP_NAMES.includes(name)) continue
      const object = declaration.initializer
      if (!object || !ts.isObjectLiteralExpression(object)) throw new Error(`${name} 不是对象字面量`)
      const map = {}
      for (const property of object.properties) {
        if (!ts.isPropertyAssignment(property)) continue
        if (!ts.isStringLiteral(property.name) || !ts.isStringLiteral(property.initializer)) {
          throw new Error(`${name}.${property.name.getText(sourceFile)} 不是字符串字面量，3.1 只支持静态映射`)
        }
        map[property.name.text] = property.initializer.text
      }
      maps[name] = map
    }
  }
  for (const name of MAP_NAMES) if (!maps[name]) throw new Error(`缺少当前映射 ${name}`)
  return maps
}

function roleValue(role, path) {
  let value = role.value
  for (const segment of path.split('.')) {
    if (value === null || typeof value !== 'object' || !(segment in value)) {
      throw new Error(`角色 ${role.id} 没有值路径 ${path}`)
    }
    value = value[segment]
  }
  return value
}

export function generateTokenMaps({ layers, model }) {
  const roles = new Map(model.roles.map(role => [role.id, role]))
  const maps = { ZCODE_LIGHT: {}, ZCODE_DARK: {}, ZCODE_STRUCTURAL: {} }
  for (const token of layers.tokens) {
    for (const theme of token.themes) {
      const mapName = Object.keys(THEME_BY_MAP).find(name => THEME_BY_MAP[name] === theme)
      if (!mapName) throw new Error(`${token.name} 未知主题 ${theme}`)
      const ref = token.refs?.find(item => item.theme === theme)
      let value
      if (ref?.literal !== undefined) value = ref.literal
      else if (ref?.template !== undefined) value = ref.template
      else if (ref?.token !== undefined) value = `var(${ref.token})`
      else if (ref?.roleId !== undefined) {
        const role = roles.get(ref.roleId)
        if (!role) throw new Error(`${token.name} 引用不存在的角色 ${ref.roleId}`)
        if (ref.path !== undefined) {
          value = roleValue(role, ref.path)
          if (ref.unit !== undefined) value = `${value}${ref.unit}`
        } else if (typeof role.value === 'string') value = role.value
        else throw new Error(`${token.name} 的角色 ${ref.roleId} 需要 path/literal/template`)
      } else if (token.value && typeof token.value === 'object' && token.value[theme] !== undefined) {
        value = token.value[theme]
      } else {
        throw new Error(`${token.name}/${theme} 缺少 value 或 refs`)
      }
      maps[mapName][token.name] = String(value)
    }
  }
  return maps
}

export function characterizeTokenMaps({ current, generated }) {
  const diffs = []
  for (const mapName of MAP_NAMES) {
    const currentMap = current[mapName] ?? {}
    const generatedMap = generated[mapName] ?? {}
    const names = [...new Set([...Object.keys(currentMap), ...Object.keys(generatedMap)])].sort()
    for (const name of names) {
      const hasCurrent = Object.hasOwn(currentMap, name)
      const hasGenerated = Object.hasOwn(generatedMap, name)
      if (hasCurrent && hasGenerated && currentMap[name] === generatedMap[name]) continue
      diffs.push({
        map: mapName,
        token: name,
        current: hasCurrent ? currentMap[name] : null,
        generated: hasGenerated ? generatedMap[name] : null,
        reason: !hasCurrent ? '生成映射多出 token' : !hasGenerated ? '生成映射缺少 token' : '值不一致',
      })
    }
  }
  return { ok: diffs.length === 0, diffs }
}

export function validateTokenLayers({ layers, model }) {
  const errors = []
  const roleIds = new Set(model.roles.map(role => role.id))
  const tokens = Array.isArray(layers?.tokens) ? layers.tokens : []
  const byName = new Map(tokens.map(token => [token.name, token]))
  if (byName.size !== tokens.length) errors.push('token 名称重复')

  for (const token of tokens) {
    const label = token.name ?? '(unnamed)'
    if (!token.name) errors.push('token 缺少 name')
    if (!LAYERS.includes(token.layer)) errors.push(`${label} layer 非法：${token.layer}`)
    if (!token.type) errors.push(`${label} 缺少 type`)
    if (!Array.isArray(token.themes) || token.themes.length === 0) errors.push(`${label} 缺少 themes`)
    if (token.layer === 'compatibility' && !token.compatibilityReason) errors.push(`${label} compatibility 缺少 compatibilityReason`)
    for (const roleRef of token.modelRoleRefs ?? []) {
      if (!roleIds.has(roleRef)) errors.push(`${label} modelRoleRef 不存在：${roleRef}`)
      else if (token.layer === 'component') {
        const role = model.roles.find(item => item.id === roleRef)
        if (role && !['semantic', 'component'].includes(role.layer)) {
          errors.push(`${label} component 直接引用 ${role.layer} modelRole ${roleRef}`)
        }
      }
    }
    for (const ref of token.refs ?? []) {
      if (ref.roleId && !roleIds.has(ref.roleId)) errors.push(`${label} refs.roleId 不存在：${ref.roleId}`)
      if (ref.token && !byName.has(ref.token)) errors.push(`${label} refs.token 不存在：${ref.token}`)
      if (token.layer === 'component' && ref.token) {
        const target = byName.get(ref.token)
        if (target && !['semantic', 'component'].includes(target.layer)) {
          errors.push(`${label} component 直接引用 ${target.layer} token ${ref.token}`)
        }
      }
    }
  }
  return { ok: errors.length === 0, errors }
}

export function tokenInventoryStats(layers) {
  const stats = {
    total: layers.tokens.length,
    byLayer: { primitive: 0, semantic: 0, component: 0, compatibility: 0 },
    modelRoleMappings: 0,
    compatibility: [],
    unclassified: 0,
  }
  for (const token of layers.tokens) {
    if (Object.hasOwn(stats.byLayer, token.layer)) stats.byLayer[token.layer] += 1
    else stats.unclassified += 1
    if ((token.modelRoleRefs?.length ?? 0) > 0) stats.modelRoleMappings += 1
    if (token.layer === 'compatibility') stats.compatibility.push({ name: token.name, reason: token.compatibilityReason })
  }
  return stats
}
