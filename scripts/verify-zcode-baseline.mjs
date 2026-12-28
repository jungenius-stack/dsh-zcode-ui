/**
 * 阶段 1 基线校验（2026-12-03，阶段 1.5 重构）。
 *
 * 结构、规范化、证据引用、实现消费点四类检查都在
 * `scripts/lib/zcode-baseline.mjs`（可单测）；本文件只做 CLI 编排：
 *   - 从已提交证据清单读 harvest 摘要（缺 design-language/ 不假红）；
 *   - 校验 docs/baseline.json 的计数与 README 数字；
 *   - 汇总错误/告警并决定退出码。
 *
 * 证据口径见 docs/handoff/2026-12-03/phases/phase-1.md（B2）。
 */
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { computeBaseline } from './baseline.mjs'
import { EVIDENCE_DIR, validateBaseline } from './lib/zcode-baseline.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const read = path => readFileSync(resolve(root, path), 'utf8')
const json = path => JSON.parse(read(path))

const baselinePath = process.env.DCU_APPROVED_BASELINE ?? 'docs/baselines/zcode-4.2.1.json'
const baseline = json(baselinePath)
const evidence = json(`${EVIDENCE_DIR}/evidence-manifest.json`)
const manifest = evidence.harvest
const counts = json('docs/baseline.json').counts
const pkg = json('package.json')

const failures = []
const warnings = []

if (!manifest || typeof manifest !== 'object') {
  failures.push(`证据清单缺少 harvest 摘要：${EVIDENCE_DIR}/evidence-manifest.json`)
} else {
  const harvestManifest = resolve(root, baseline.harvest, 'manifest.json')
  if (!existsSync(harvestManifest)) {
    warnings.push(`原始 harvest manifest 不存在：${baseline.harvest}/manifest.json（仅用已提交证据摘要）`)
  } else {
    const real = JSON.parse(readFileSync(harvestManifest, 'utf8'))
    if (
      real.version !== manifest.version
      || real.asar?.sha256 !== manifest.asarSha
      || JSON.stringify(real.counts) !== JSON.stringify(manifest.counts)
    ) {
      warnings.push('原始 harvest manifest 与已提交证据摘要不一致（1.6 处理哨兵；本次不失败）')
    }
  }
}

const result = validateBaseline({ root, baseline, manifest })
failures.push(...result.errors)
warnings.push(...result.warnings)

if (!/^\d+\.\d+\.\d+$/.test(pkg.version)) {
  failures.push(`package.json version 不是语义化版本：${pkg.version}`)
}

try {
  const actual = computeBaseline().counts
  if (JSON.stringify(actual) !== JSON.stringify(counts)) {
    failures.push(`docs/baseline.json 计数与实测不一致：登记 ${JSON.stringify(counts)}，实测 ${JSON.stringify(actual)}`)
  }
} catch (error) {
  failures.push(`computeBaseline() 失败：${error.message}`)
}

if (baseline.roles?.components?.settingsTitle?.evidence?.status !== 'live+static') {
  failures.push('components.settingsTitle 必须是 live+static（静态规则 + 三页活体）')
}

// 采集脚本曾把插件页标成 plugin-panel；这条防止错误标注回流。
// 2026-12-28（4.2.1 重定）：新采集物的 zcode preset 已不含 plugin-panel 条目（该条目是 4.1.2 的
// 历史采集遗留）；`found=0` 或条目缺席都算「没有把插件页标成 plugin-panel」，但若存在且 found>0 仍必红。
const mislabeledPath = resolve(root, EVIDENCE_DIR, 'live', 'zcode-settings.json')
if (!existsSync(mislabeledPath)) {
  failures.push(`缺少活体证据：${EVIDENCE_DIR}/live/zcode-settings.json`)
} else {
  const mislabeled = JSON.parse(readFileSync(mislabeledPath, 'utf8'))
  const pluginPanel = mislabeled.items?.find(item => item.name === 'plugin-panel')
  if (pluginPanel !== undefined && pluginPanel.found !== 0) failures.push('zcode-settings.json 不应把插件页标成 plugin-panel')
  const rootItem = mislabeled.items?.find(item => item.name === 'root')
  if (!rootItem?.text?.startsWith('命令面板')) failures.push('zcode-settings.json 的 root 文本应为命令面板')
}

for (const file of ['README.md', 'README.zh-CN.md']) {
  const text = read(file)
  if (!text.includes(pkg.version)) failures.push(`${file} 缺少当前版本 ${pkg.version}`)
  const assertOk = text.includes(`${counts.assertScripts} contract assertions`)
    || text.includes(`${counts.assertScripts} 个契约断言`)
  if (!assertOk) failures.push(`${file} 断言数未同步（应为 ${counts.assertScripts}）`)
  const specOk = text.includes(`${counts.specFiles} unit/integration test files`)
    || text.includes(`${counts.specFiles} 个单元/集成测试文件`)
  if (!specOk) failures.push(`${file} spec 数未同步（应为 ${counts.specFiles}）`)
  const layoutOk = text.includes(`${counts.layoutScripts} real-browser layout checks`)
    || text.includes(`${counts.layoutScripts} 个真机布局脚本`)
  if (!layoutOk) failures.push(`${file} 布局数未同步（应为 ${counts.layoutScripts}）`)
  if (!text.includes(baselinePath)) failures.push(`${file} 缺少基线链接（应为 ${baselinePath}）`)
}

for (const warning of warnings) console.warn(`⚠ ${warning}`)

if (failures.length > 0) {
  console.error(`✗ zcode-baseline：${failures.length} 项失败`)
  for (const failure of failures) console.error(`  · ${failure}`)
  process.exit(1)
}

console.log(
  `✓ zcode-baseline: ${result.stats.roles} 个语义角色 / ${Object.keys(baseline.roles).length} 类 / `
  + `${result.stats.refs} 条证据引用 / ${result.stats.evidenceFiles} 个已提交证据 / `
  + `${result.stats.implementationChecks} 项实现对照 / 文档计数一致`,
)
