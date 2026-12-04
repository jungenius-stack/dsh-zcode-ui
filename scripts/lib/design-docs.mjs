/**
 * 设计文档生成（2026-12-04，阶段 2.4）。
 *
 * 唯一输入：docs/design-language/model.json + docs/design-language/components.json。
 * 输出四个确定性文件：coverage.md / gaps.md / tokens.md / metrics.json。
 * 不写时间戳、不读本机状态，重复生成必须逐字节一致。
 */

export const GENERATED_FILES = ['coverage.md', 'gaps.md', 'tokens.md', 'metrics.json']

export const COMPONENT_ORDER = ['settings-page', 'sidebar', 'composer', 'user-bubble', 'tool-menu', 'turn-navigator']
export const STATE_ORDER = ['default', 'hover', 'focus', 'disabled', 'loading', 'empty', 'error', 'selected', 'expanded', 'collapsed']
const LAYER_ORDER = ['primitive', 'semantic', 'component']

function ratio(numerator, denominator) {
  return denominator === 0 ? 0 : Number((numerator / denominator).toFixed(6))
}

function stateMetrics(states) {
  const applicable = states.filter(state => state.applicable)
  const full = applicable.filter(state => state.coverage === 'full').length
  const partial = applicable.filter(state => state.coverage === 'partial').length
  const none = applicable.filter(state => state.coverage === 'none').length
  return {
    totalStates: states.length,
    applicableStates: applicable.length,
    notApplicableStates: states.length - applicable.length,
    fullStates: full,
    partialStates: partial,
    applicableNoneStates: none,
    gapCount: applicable.reduce((sum, state) => sum + (state.gaps?.length ?? 0), 0),
    applicableCoverage: ratio(full, applicable.length),
    evidenceCoverage: ratio(applicable.filter(state => (state.evidence?.length ?? 0) > 0).length, applicable.length),
    testCoverage: ratio(applicable.filter(state => (state.tests?.length ?? 0) > 0).length, applicable.length),
  }
}

export function computeDesignMetrics(model, componentsDocument) {
  const roles = model.roles
  const referenceOnly = roles.filter(role => role.consumption?.referenceOnly === true)
  const consumable = roles.filter(role => role.consumption?.referenceOnly !== true)
  const referenced = new Set()
  for (const component of componentsDocument.components) {
    for (const state of component.states) {
      if (state.applicable) for (const roleRef of state.roleRefs) referenced.add(roleRef)
    }
  }
  const rolesByEvidenceStatus = { live: 0, static: 0, inferred: 0 }
  for (const role of roles) rolesByEvidenceStatus[role.evidence.status] += 1

  const components = {}
  for (const id of COMPONENT_ORDER) {
    const component = componentsDocument.components.find(item => item.id === id)
    components[id] = stateMetrics(component.states)
  }

  return {
    roles: {
      totalRoles: roles.length,
      referenceOnlyRoles: referenceOnly.length,
      consumableRoles: consumable.length,
      rolesReferencedByApplicableStates: referenced.size,
      consumableRolesNotReferenced: consumable.filter(role => !referenced.has(role.id)).length,
      rolesByEvidenceStatus,
    },
    states: stateMetrics(componentsDocument.components.flatMap(component => component.states)),
    components,
  }
}

function md(value) {
  return String(value)
    .replace(/\\?\|/g, match => match === '|' ? '\\|' : match)
    .replaceAll('\n', '<br>')
}

function code(value) {
  return `\`${md(value).replaceAll('`', '\\`')}\``
}

function formatList(items) {
  return items.length === 0 ? '—' : items.map(code).join(', ')
}

function formatConsumption(role) {
  if (role.consumption?.referenceOnly === true) return `referenceOnly：${md(role.consumption.reason)}`
  return formatList(role.consumption?.consumedBy ?? [])
}

function formatDeprecated(role) {
  if (role.deprecated === undefined) return '—'
  const reason = role.deprecated.reason ? ` — ${md(role.deprecated.reason)}` : ''
  return `${code(role.deprecated.replacement)}${reason}`
}

function table(lines, headers, rows) {
  lines.push(`| ${headers.join(' | ')} |`)
  lines.push(`| ${headers.map(() => '---').join(' | ')} |`)
  for (const row of rows) lines.push(`| ${row.map(md).join(' | ')} |`)
  lines.push('')
}

function renderCoverage(model, componentsDocument, metrics) {
  const referenced = new Set()
  for (const component of componentsDocument.components) {
    for (const state of component.states) if (state.applicable) for (const ref of state.roleRefs) referenced.add(ref)
  }

  const lines = [
    '# 覆盖率（生成物，勿手改）',
    '',
    '> 由 `scripts/generate-design-docs.mjs` 从 `model.json` + `components.json` 生成。',
    '',
    '## 汇总',
    '',
    `- 角色：${metrics.roles.totalRoles} 总计 / ${metrics.roles.referenceOnlyRoles} referenceOnly / ${metrics.roles.consumableRoles} consumable`,
    `- 组件状态：${metrics.states.totalStates} 总计 / ${metrics.states.applicableStates} applicable / ${metrics.states.notApplicableStates} N/A`,
    `- 覆盖：${metrics.states.fullStates} full / ${metrics.states.partialStates} partial / ${metrics.states.applicableNoneStates} applicable none`,
    `- applicableCoverage=${metrics.states.applicableCoverage}；evidenceCoverage=${metrics.states.evidenceCoverage}；testCoverage=${metrics.states.testCoverage}`,
    '',
    '## 角色覆盖',
    '',
  ]
  table(lines, ['角色 ID', 'layer', 'type', 'evidence', '被组件状态引用', '消费点'], [...model.roles]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map(role => [role.id, role.layer, role.type, role.evidence.status, referenced.has(role.id) ? '✅' : '—', formatConsumption(role)]))

  lines.push('## 组件覆盖', '')
  table(lines, ['组件', 'applicable', 'N/A', 'full', 'partial', 'none', 'gap 数'], COMPONENT_ORDER.map(id => {
    const item = metrics.components[id]
    return [id, item.applicableStates, item.notApplicableStates, item.fullStates, item.partialStates, item.applicableNoneStates, item.gapCount]
  }))

  lines.push('## referenceOnly 清单', '')
  const referenceOnly = model.roles.filter(role => role.consumption?.referenceOnly === true).sort((a, b) => a.id.localeCompare(b.id))
  if (referenceOnly.length === 0) lines.push('无。', '')
  else table(lines, ['角色 ID', 'layer', 'type', '理由'], referenceOnly.map(role => [role.id, role.layer, role.type, role.consumption.reason]))

  lines.push('## N/A 清单', '')
  const naRows = []
  for (const component of componentsDocument.components) {
    for (const stateId of STATE_ORDER) {
      const state = component.states.find(item => item.id === stateId)
      if (state?.applicable === false) naRows.push([component.id, state.id, state.reason])
    }
  }
  if (naRows.length === 0) lines.push('无。', '')
  else table(lines, ['组件', '状态', '理由'], naRows)

  return `${lines.join('\n')}\n`
}

function renderGaps(model, componentsDocument, metrics) {
  const lines = [
    '# 缺口（生成物，勿手改）',
    '',
    '> 只列真实缺口；N/A 不计入 applicable 分母，单独放在附录。',
    '',
    '## partial 状态', '',
  ]
  const partialRows = []
  const noneRows = []
  const noTestRows = []
  const noEvidenceRows = []
  for (const component of componentsDocument.components) {
    for (const stateId of STATE_ORDER) {
      const state = component.states.find(item => item.id === stateId)
      if (state?.applicable !== true) continue
      if (state.coverage === 'partial') partialRows.push([component.id, state.id, state.target, (state.gaps ?? []).join('；')])
      if (state.coverage === 'none') noneRows.push([component.id, state.id, state.target, (state.gaps ?? []).join('；')])
      if ((state.evidence?.length ?? 0) > 0 && (state.tests?.length ?? 0) === 0) noTestRows.push([component.id, state.id, state.evidence.length, (state.gaps ?? []).join('；')])
      if ((state.tests?.length ?? 0) > 0 && (state.evidence?.length ?? 0) === 0) noEvidenceRows.push([component.id, state.id, state.tests.length, (state.gaps ?? []).join('；')])
    }
  }
  if (partialRows.length === 0) lines.push('无。', '')
  else table(lines, ['组件', '状态', 'target', 'gap'], partialRows)

  lines.push('## applicable 且 coverage=none', '')
  if (noneRows.length === 0) lines.push('无。', '')
  else table(lines, ['组件', '状态', 'target', 'gap'], noneRows)

  const referenced = new Set()
  for (const component of componentsDocument.components) {
    for (const state of component.states) if (state.applicable) for (const ref of state.roleRefs) referenced.add(ref)
  }
  const unreferenced = model.roles
    .filter(role => role.consumption?.referenceOnly !== true && !referenced.has(role.id))
    .sort((a, b) => a.id.localeCompare(b.id))
  lines.push('## consumable 但无组件状态引用', '', `共 ${unreferenced.length} 个。`, '')
  if (unreferenced.length === 0) lines.push('无。', '')
  else table(lines, ['角色 ID', 'layer', 'type', 'evidence', '消费点'], unreferenced.map(role => [role.id, role.layer, role.type, role.evidence.status, formatConsumption(role)]))

  lines.push('## 有实现无测试', '')
  if (noTestRows.length === 0) lines.push('无。', '')
  else table(lines, ['组件', '状态', 'evidence 数', 'gap'], noTestRows)

  lines.push('## 有测试无证据', '')
  if (noEvidenceRows.length === 0) lines.push('无。', '')
  else table(lines, ['组件', '状态', 'tests 数', 'gap'], noEvidenceRows)

  lines.push('## 附录：N/A（不计入缺口）', '')
  const naRows = []
  for (const component of componentsDocument.components) {
    for (const stateId of STATE_ORDER) {
      const state = component.states.find(item => item.id === stateId)
      if (state?.applicable === false) naRows.push([component.id, state.id, state.reason])
    }
  }
  if (naRows.length === 0) lines.push('无。', '')
  else table(lines, ['组件', '状态', '理由'], naRows)

  return `${lines.join('\n')}\n`
}

function renderTokens(model) {
  const lines = [
    '# 令牌（生成物，勿手改）',
    '',
    '> 来源仍是 `model.json`；这里只展示值，不修改模型或令牌实现。',
    '',
  ]
  for (const layer of LAYER_ORDER) {
    const layerRoles = model.roles.filter(role => role.layer === layer)
    const types = [...new Set(layerRoles.map(role => role.type))].sort()
    for (const type of types) {
      const roles = layerRoles.filter(role => role.type === type).sort((a, b) => a.id.localeCompare(b.id))
      lines.push(`## ${layer} / ${type}`, '')
      for (const role of roles) {
        lines.push(`### ${code(role.id)}`, '')
        lines.push(`- description：${md(role.description)}`)
        lines.push(`- value：${code(JSON.stringify(role.value))}`)
        lines.push(`- evidence：${code(role.evidence.status)}（baselineStatus：${code(role.evidence.baselineStatus)}）`)
        lines.push(`- references：${formatList(role.references)}`)
        lines.push(`- consumption：${formatConsumption(role)}`)
        lines.push(`- deprecated：${formatDeprecated(role)}`)
        lines.push('')
      }
    }
  }
  return `${lines.join('\n')}\n`
}

/** 生成四个文件的内容与 metrics；不写盘。 */
export function generateDesignDocs({ model, components }) {
  const metrics = computeDesignMetrics(model, components)
  const files = {
    'coverage.md': renderCoverage(model, components, metrics),
    'gaps.md': renderGaps(model, components, metrics),
    'tokens.md': renderTokens(model),
    'metrics.json': `${JSON.stringify(metrics, null, 2)}\n`,
  }
  return { metrics, files }
}

/** 比较提交产物与重新生成的内容。 */
export function verifyDesignDocsData({ generated, expected }) {
  const errors = []
  for (const name of GENERATED_FILES) {
    const actual = generated?.[name]
    const wanted = expected?.files?.[name]
    if (actual === undefined) errors.push(`缺少生成物：${name}`)
    else if (actual !== wanted) errors.push(`生成物漂移：${name}（需重跑 scripts/generate-design-docs.mjs）`)
  }
  return { ok: errors.length === 0, errors }
}
