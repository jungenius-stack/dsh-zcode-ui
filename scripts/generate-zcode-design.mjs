/**
 * 从模型、组件、偏离与批准基线生成 docs/ZCODE-DESIGN.md。
 *
 * 输入：
 *   - docs/design-language/model.json
 *   - docs/design-language/components.json
 *   - docs/design-language/deviations.json
 *   - docs/baselines/zcode-4.2.1.json
 *   - docs/baseline.json（批准记录入口）
 *
 * 默认写入；--check 只比较。生成物禁止手改。
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
export const ZCODE_DESIGN_MD = 'docs/ZCODE-DESIGN.md'
export const MODEL_PATH = 'docs/design-language/model.json'
export const COMPONENTS_PATH = 'docs/design-language/components.json'
export const DEVIATIONS_PATH = 'docs/design-language/deviations.json'
export const BASELINE_PATH = 'docs/baselines/zcode-4.2.1.json'
export const BASELINE_FACTS_PATH = 'docs/baseline.json'

const COMPONENT_ORDER = ['settings-page', 'sidebar', 'composer', 'user-bubble', 'tool-menu', 'turn-navigator']
const STATE_ORDER = ['default', 'hover', 'focus', 'disabled', 'loading', 'empty', 'error', 'selected', 'expanded', 'collapsed']
const LAYER_ORDER = ['primitive', 'semantic', 'component']

function sha256File(path) {
  return createHash('sha256').update(readFileSync(path)).digest('hex')
}

function md(value) {
  return String(value)
    .replace(/\\?\|/g, match => match === '|' ? '\\|' : match)
    .replaceAll('\n', '<br>')
}

function code(value) {
  return `\`${md(value).replaceAll('`', '\\`')}\``
}

function list(values) {
  return values.length === 0 ? '—' : values.map(code).join('、')
}

function consumption(role) {
  return role.consumption?.referenceOnly === true
    ? `referenceOnly：${md(role.consumption.reason)}`
    : list(role.consumption?.consumedBy ?? [])
}

function table(lines, headers, rows) {
  lines.push(`| ${headers.join(' | ')} |`)
  lines.push(`| ${headers.map(() => '---').join(' | ')} |`)
  for (const row of rows) lines.push(`| ${row.map(md).join(' | ')} |`)
  lines.push('')
}

function roleRows(roles) {
  return [...roles].sort((a, b) => a.id.localeCompare(b.id)).map(role => [
    role.id,
    role.layer,
    role.type,
    JSON.stringify(role.value),
    role.evidence.status,
    role.references.length > 0 ? role.references.join('、') : '—',
    consumption(role),
  ])
}

export function renderZCodeDesign({ model, components, deviations, baseline, baselineFacts, sha }) {
  const roles = model.roles
  const layerCounts = { primitive: 0, semantic: 0, component: 0 }
  for (const role of roles) layerCounts[role.layer] += 1
  const referenceOnly = roles.filter(role => role.consumption?.referenceOnly === true).length
  const activeDeviations = deviations.records.filter(record => record.status === 'active')
  const approved = baselineFacts.approved
  const baselineVersion = approved.version ?? baseline.version
  const lines = [
    `# ZCode ${baselineVersion} 设计规范（生成物，勿手改）`,
    '',
    '## 1. 生成物声明',
    '',
    '> 本文件由 `scripts/generate-zcode-design.mjs` 从模型、组件矩阵、偏离登记与批准基线生成。',
    '> 不要手改本文件；修改真源后重跑生成器，并用 `scripts/verify-zcode-design.mjs` 校验。',
    '',
    '- 模型真源：`docs/design-language/model.json`',
    '- 组件矩阵：`docs/design-language/components.json`',
    '- 偏离真源：`docs/design-language/deviations.json`',
    `- 批准基线：\`${BASELINE_PATH}\``,
    '- 旧覆盖矩阵已退役：`docs/COVERAGE-MATRIX.md` 仅作指路',
    '- 历史归档：`docs/history/ZCODE-DESIGN-legacy.md`、`docs/history/COVERAGE-MATRIX-v2.2.0.md`',
    '',
    '## 2. 输入与 SHA',
    '',
  ]
  table(lines, ['输入', 'SHA-256'], [
    [MODEL_PATH, sha.model],
    [COMPONENTS_PATH, sha.components],
    [DEVIATIONS_PATH, sha.deviations],
    [BASELINE_PATH, sha.baseline],
  ])

  lines.push('## 3. 三层模型', '')
  table(lines, ['layer', '含义', '角色数'], [
    ['primitive', '原始色板、字号刻度、间距基数、圆角刻度、动效时长与曲线', layerCounts.primitive],
    ['semantic', 'background / foreground / border / interactive / focus / state / scrollbar 等用途角色', layerCounts.semantic],
    ['component', '设置标题、按钮、气泡、菜单、侧栏、输入区、轮次导航等具体用途', layerCounts.component],
  ])
  lines.push(`当前 ${roles.length} 个角色，其中 ${referenceOnly} 个 referenceOnly。ID 与批准基线完全一致，不重命名。`, '')
  lines.push('### 3.1 排版总则与角色入口', '')
  lines.push('排版角色见第 5 章；`--ui-font-size` 的相对刻度与 `typography.uiFontSizeBase` 是唯一基准。旧文档 §3.1 的引用统一到此入口。', '')

  lines.push('## 4. 颜色角色', '')
  table(lines, ['角色 ID', 'layer', 'type', 'value', 'evidence', 'references', 'consumption'], roleRows(roles.filter(role => role.type === 'color')))

  lines.push('## 5. 排版角色', '')
  table(lines, ['角色 ID', 'layer', 'type', 'value', 'evidence', 'references', 'consumption'], roleRows(roles.filter(role => role.id.startsWith('typography.'))))

  lines.push('## 6. 间距、圆角与阴影', '')
  lines.push('### 6.1 间距', '')
  table(lines, ['角色 ID', 'layer', 'type', 'value', 'evidence', 'references', 'consumption'], roleRows(roles.filter(role => role.id.startsWith('spacing.'))))
  lines.push('### 6.2 圆角', '')
  table(lines, ['角色 ID', 'layer', 'type', 'value', 'evidence', 'references', 'consumption'], roleRows(roles.filter(role => role.id.startsWith('radii.') && role.type !== 'shadow')))
  lines.push('### 6.3 阴影', '')
  table(lines, ['角色 ID', 'layer', 'type', 'value', 'evidence', 'references', 'consumption'], roleRows(roles.filter(role => role.type === 'shadow')))
  lines.push('### 6.4 图标与几何入口', '')
  lines.push('图标实现见 `src/client/zcode-icons.tsx`；旧文档 §6.1 的图标基线说明归档在 `docs/history/ZCODE-DESIGN-legacy.md`。', '')

  lines.push('## 7. 动效角色', '')
  table(lines, ['角色 ID', 'layer', 'type', 'value', 'evidence', 'references', 'consumption'], roleRows(roles.filter(role => role.id.startsWith('motion.'))))
  lines.push('### 7.1 动效范围与 reduced-motion', '')
  lines.push('动效只覆盖角色表中登记的意图档；`motion.reducedMotion` 是命中次数元数据，不是消费角色。旧文档 §7.1 的范围说明归档在历史文件。', '')

  lines.push('## 8. 六个 P0 组件与状态覆盖', '')
  const componentRows = COMPONENT_ORDER.map(id => {
    const component = components.components.find(item => item.id === id)
    const applicable = component.states.filter(state => state.applicable)
    return [
      id,
      applicable.length,
      component.states.length - applicable.length,
      applicable.filter(state => state.coverage === 'full').length,
      applicable.filter(state => state.coverage === 'partial').length,
      applicable.filter(state => state.coverage === 'none').length,
      applicable.reduce((sum, state) => sum + state.gaps.length, 0),
    ]
  })
  table(lines, ['组件', 'applicable', 'N/A', 'full', 'partial', 'none', 'gap 数'], componentRows)
  lines.push('### 8.1 状态明细', '')
  const stateRows = []
  for (const id of COMPONENT_ORDER) {
    const component = components.components.find(item => item.id === id)
    for (const stateId of STATE_ORDER) {
      const state = component.states.find(item => item.id === stateId)
      stateRows.push([id, state.id, state.applicable ? '✅' : 'N/A', state.target ?? '—', state.coverage, (state.gaps ?? []).join('；') || (state.applicable ? '—' : state.reason)])
    }
  }
  table(lines, ['组件', '状态', '适用', 'target', 'coverage', 'gap / N/A 理由'], stateRows)

  lines.push('## 9. 侧栏灰阶与几何（兼容入口）', '')
  lines.push('旧源码与注释中的 `docs/ZCODE-DESIGN.md §9` 指侧栏灰阶与几何。当前真源是第 4 章颜色角色、第 8 章组件矩阵与 `src/client/CodexSidebar.tsx`；旧 §9 的提取说明归档在 `docs/history/ZCODE-DESIGN-legacy.md`。', '')
  lines.push('### 9.3 色阶按实际底色取值', '')
  lines.push('次级/最弱文字与侧栏灰阶的 AA 偏离见 D-002；当前角色值以 model 为准，不再在本文复制第二套色阶。', '')
  lines.push('## 10. 外来内容契约（兼容入口）', '')
  lines.push('旧源码与注释中的 `docs/ZCODE-DESIGN.md §10` 指外来内容契约。当前实现与契约正文见 `src/client/foreign-content-contract.ts`；旧 §10 说明归档在 `docs/history/ZCODE-DESIGN-legacy.md`。', '')
  lines.push('## 11. active deviation 摘要', '')
  table(lines, ['ID', '标题', '类别', '角色', '组件', 'reviewBy', '解决/退役条件'], activeDeviations.map(record => [
    record.id,
    record.title,
    record.category,
    record.roleRefs.join('、') || '—',
    record.componentRefs.join('、') || '—',
    record.reviewBy ?? '—',
    record.resolutionCondition ?? record.retireWhen ?? '—',
  ]))
  lines.push('## 12. 宿主锚点清单（兼容入口）', '')
  lines.push('旧源码与注释中的 `docs/ZCODE-DESIGN.md §12` 指宿主锚点清单。当前唯一真源是 `src/client/host-anchor-contract.ts` 的 `HOST_ANCHOR_GROUPS` 与 `UNCHECKED_HOST_ANCHORS`；旧 §12 归档在 `docs/history/ZCODE-DESIGN-legacy.md`。', '')
  lines.push('## 13. 证据与批准记录入口', '')
  table(lines, ['项', '值'], [
    ['批准基线', BASELINE_PATH],
    ['baseline SHA-256', sha.baseline],
    ['证据清单', approved.evidence.manifest],
    ['evidence manifest SHA-256', approved.evidence.manifestSha256],
    ['批准记录', approved.approval.path],
    ['approval ID', approved.approval.id],
    ['approvedBy / approvedAt', `${approved.approval.approvedBy} / ${approved.approval.approvedAt}`],
    ['asar SHA-256', approved.asarSha],
    ['asar styles', approved.asarStyles.map(style => `${style.path} (${style.size} B, ${style.sha256})`).join('；')],
  ])
  lines.push('## 14. 生成文档入口', '')
  lines.push('- 覆盖表：`docs/design-language/generated/coverage.md`')
  lines.push('- 缺口：`docs/design-language/generated/gaps.md`')
  lines.push('- 指标：`docs/design-language/generated/metrics.json`')
  lines.push('- 令牌：`docs/design-language/generated/tokens.md`')
  lines.push('- 偏离登记：`docs/DEVIATIONS.md`（由 `deviations.json` 生成）')
  lines.push('')

  return `${lines.join('\n').replace(/\n+$/, '')}\n`
}

function argValue(name) {
  const index = process.argv.indexOf(name)
  return index >= 0 ? process.argv[index + 1] : undefined
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isMain) {
  const repo = resolve(argValue('--repo') ?? ROOT)
  const outPath = resolve(repo, argValue('--out') ?? ZCODE_DESIGN_MD)
  const readJson = path => JSON.parse(readFileSync(join(repo, path), 'utf8'))
  const model = readJson(MODEL_PATH)
  const components = readJson(COMPONENTS_PATH)
  const deviations = readJson(DEVIATIONS_PATH)
  const baseline = readJson(BASELINE_PATH)
  const baselineFacts = readJson(BASELINE_FACTS_PATH)
  const sha = {
    model: sha256File(join(repo, MODEL_PATH)),
    components: sha256File(join(repo, COMPONENTS_PATH)),
    deviations: sha256File(join(repo, DEVIATIONS_PATH)),
    baseline: sha256File(join(repo, BASELINE_PATH)),
  }
  const rendered = renderZCodeDesign({ model, components, deviations, baseline, baselineFacts, sha })
  const check = process.argv.includes('--check')

  if (check) {
    if (!existsSync(outPath) || readFileSync(outPath, 'utf8') !== rendered) {
      console.error('✗ zcode-design：docs/ZCODE-DESIGN.md 与生成结果不一致（需重跑 scripts/generate-zcode-design.mjs）')
      process.exit(1)
    }
    console.log('✓ zcode-design：docs/ZCODE-DESIGN.md 与生成结果逐字节一致')
  } else {
    mkdirSync(dirname(outPath), { recursive: true })
    writeFileSync(outPath, rendered)
    console.log(`✓ zcode-design：已生成 ${outPath}`)
  }
}
