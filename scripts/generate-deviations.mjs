/**
 * 从 docs/design-language/deviations.json 生成正式 docs/DEVIATIONS.md。
 *
 * 默认写入；--check 只比较，不写文件。生成物禁止手改。
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { loadApprovedFacts } from './lib/approved-baseline.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
export const DEVIATIONS_JSON = 'docs/design-language/deviations.json'
export const DEVIATIONS_MD = 'docs/DEVIATIONS.md'

const CATEGORY_ORDER = ['deviation', 'scope-exclusion', 'verification-gap', 'aligned-reference']
const CATEGORY_LABEL = {
  deviation: '有意偏离',
  'scope-exclusion': '范围排除',
  'verification-gap': '证据缺口',
  'aligned-reference': '已对齐参考',
}

function md(value) {
  return String(value).replaceAll('|', '\\|').replaceAll('\n', '<br>')
}

function list(values) {
  return values.length === 0 ? '—' : values.map(value => `\`${md(value)}\``).join('、')
}

/** 基线版本：从最新批准记录读取，读不到时回退 4.2.1（当前批准基线）。 */
function currentZcodeVersion() {
  try {
    return loadApprovedFacts(ROOT).version
  } catch {
    return '4.2.1'
  }
}

export function renderDeviations(registry, { zcodeVersion = null } = {}) {
  const records = registry.records
  const categoryCount = category => records.filter(record => record.category === category).length
  const statusCount = status => records.filter(record => record.status === status).length
  const version = zcodeVersion ?? currentZcodeVersion()
  const lines = [
    `# 与 ZCode ${version} 的偏离登记（生成物，勿手改）`,
    '',
    '> 由 `scripts/generate-deviations.mjs` 从 `docs/design-language/deviations.json` 生成。',
    '> 唯一真源是 `deviations.json`；本文件只作阅读视图。修改登记请改 JSON 后重跑生成器。',
    '',
    '## 汇总',
    '',
    `- 类别：deviation ${categoryCount('deviation')} / scope-exclusion ${categoryCount('scope-exclusion')} / verification-gap ${categoryCount('verification-gap')} / aligned-reference ${categoryCount('aligned-reference')}`,
    `- 状态：active ${statusCount('active')} / monitoring ${statusCount('monitoring')} / resolved ${statusCount('resolved')}`,
    '',
  ]

  for (const category of CATEGORY_ORDER) {
    const items = records.filter(record => record.category === category)
    if (items.length === 0) continue
    lines.push(`## ${CATEGORY_LABEL[category]}（${category}）`, '')
    for (const record of items) {
      lines.push(`### ${record.id} ${record.title}`, '')
      lines.push(`- 类别：\`${record.category}\``)
      lines.push(`- 角色：${list(record.roleRefs)}`)
      lines.push(`- 组件：${list(record.componentRefs)}`)
      lines.push(`- ZCode 期望：${md(record.zcode)}`)
      lines.push(`- 插件实际：${md(record.plugin)}`)
      lines.push(`- 理由：${md(record.reason)}`)
      lines.push(`- 影响：${md(record.impact)}`)
      lines.push(`- 证据：${list(record.evidence)}`)
      lines.push(`- owner：\`${md(record.owner)}\``)
      if (record.approvedBy !== undefined) lines.push(`- 批准：${md(record.approvedBy)} / ${record.approvedAt}`)
      if (record.reviewBy !== undefined) lines.push(`- 复核日期：${record.reviewBy}`)
      if (record.resolutionCondition !== undefined) lines.push(`- 解决条件：${md(record.resolutionCondition)}`)
      if (record.retireWhen !== undefined) lines.push(`- 退役条件：${md(record.retireWhen)}`)
      lines.push(`- 状态：\`${record.status}\``)
      lines.push('')
    }
  }

  return `${lines.join('\n').replace(/\n+$/, '')}\n`
}

function argValue(name) {
  const index = process.argv.indexOf(name)
  return index >= 0 ? process.argv[index + 1] : undefined
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isMain) {
  const repo = resolve(argValue('--repo') ?? ROOT)
  const outPath = resolve(repo, argValue('--out') ?? DEVIATIONS_MD)
  const registry = JSON.parse(readFileSync(join(repo, DEVIATIONS_JSON), 'utf8'))
  const rendered = renderDeviations(registry)
  const check = process.argv.includes('--check')

  if (check) {
    if (!existsSync(outPath) || readFileSync(outPath, 'utf8') !== rendered) {
      console.error('✗ deviations：docs/DEVIATIONS.md 与生成结果不一致（需重跑 scripts/generate-deviations.mjs）')
      process.exit(1)
    }
    console.log(`✓ deviations：docs/DEVIATIONS.md 与 ${registry.records.length} 条登记逐字节一致`)
  } else {
    mkdirSync(dirname(outPath), { recursive: true })
    writeFileSync(outPath, rendered)
    console.log(`✓ deviations：已由 ${registry.records.length} 条登记生成 ${outPath}`)
  }
}
