/**
 * ZCode 设计语言开采器：从「全量采集」出来的 asar 原始资产里，穷举所有设计信号。
 *
 * 输入：design-language/harvest/<version>-<sha8>-full/（--full 采集的目录，自动取最新）
 * 输出：同目录下 analysis/catalog.json + catalog.md
 *
 * 口径：不设上限——扫描全部 CSS（asar 内每个 .css）与 out/renderer 下全部 .js，
 * 穷举 CSS 变量、颜色字面量、字体栈、字号/行高、动效时长与曲线、圆角、阴影、间距/留白。
 * 每个值保留出现次数与 3 个来源路径（用于回溯；这是溯源样例数，不是无限存储）。
 *
 * 只写 analysis/；不碰插件 src/tests/docs；不 git、不发布、不连 CDP。
 *
 * 用法：node scripts/zcode-design-mine.mjs [--harvest <dir>]
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const HARVEST = resolve(ROOT, 'design-language/harvest')
const argv = process.argv.slice(2)
const arg = (name, fallback) => { const i = argv.indexOf(name); return i >= 0 ? argv[i + 1] : fallback }

const explicit = arg('--harvest', null)
const dirs = explicit
  ? [resolve(explicit)]
  : readdirSync(HARVEST).filter(n => /^v?\d/.test(n) && n.endsWith('-full')).sort().map(n => join(HARVEST, n))
const harvestDir = dirs.at(-1)
if (!harvestDir || !existsSync(harvestDir)) {
  console.error('[FAIL] 找不到 --full 采集目录。先跑：node scripts/zcode-design-harvest.mjs --full')
  process.exit(2)
}

/** 递归收集目标文件：全 asar 的 CSS + renderer 下全部 JS。 */
const files = []
const walk = dir => {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name)
    if (entry.isDirectory()) walk(p)
    else if (entry.name.endsWith('.css') || (p.includes('/out/renderer/') && entry.name.endsWith('.js'))) files.push(p)
  }
}
walk(harvestDir)

/** value → { count, sources:Set }，不去重值、不设上限。 */
const bucket = () => ({ values: new Map() })
const add = (b, value, source, normalize = v => v.trim()) => {
  const v = normalize(value)
  if (!v) return
  if (!b.values.has(v)) b.values.set(v, { count: 0, sources: new Set() })
  const item = b.values.get(v)
  item.count += 1
  if (item.sources.size < 3) item.sources.add(source.replace(`${harvestDir}/`, ''))
}

const catalog = {
  processedAt: new Date().toISOString(),
  harvestDir: harvestDir.replace(`${ROOT}/`, ''),
  filesScanned: files.length,
  signals: {
    cssVariables: bucket(), colors: bucket(), fontFamilies: bucket(),
    fontSizes: bucket(), lineHeights: bucket(), fontWeights: bucket(),
    durations: bucket(), easings: bucket(), radii: bucket(), shadows: bucket(),
    spacing: bucket(),
  },
}

const patterns = {
  cssVariables: [/(--[a-z0-9-]+)\s*:\s*([^;}]+)/gi, 2],
  fontFamilies: [/font-family\s*:\s*([^;}]+)/gi, 1],
  fontSizes: [/font-size\s*:\s*([^;}]+)/gi, 1],
  lineHeights: [/line-height\s*:\s*([^;}]+)/gi, 1],
  fontWeights: [/font-weight\s*:\s*([^;}]+)/gi, 1],
  radii: [/border-radius\s*:\s*([^;}]+)/gi, 1],
  shadows: [/box-shadow\s*:\s*([^;}]+)/gi, 1],
  spacing: [/(?:padding|margin|gap)(?:-[\w]+)?\s*:\s*([^;}]+)/gi, 1],
}
const colorPatterns = [/#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})\b/gi, /rgba?\([^)]*\)/gi, /okl(?:ch|ab)\([^)]*\)/gi, /hsla?\([^)]*\)/gi]
const durationPattern = /\d+(?:\.\d+)?(?:ms|s)\b/g
const easingPattern = /cubic-bezier\([^)]*\)|\b(?:ease-in-out|ease-in|ease-out|linear|ease)\b/g

for (const file of files) {
  const text = readFileSync(file, 'utf8')
  const source = file
  for (const [key, [re, group]] of Object.entries(patterns)) {
    re.lastIndex = 0
    for (const m of text.matchAll(re)) add(catalog.signals[key], m[group], source)
  }
  for (const re of colorPatterns) { re.lastIndex = 0; for (const m of text.matchAll(re)) add(catalog.signals.colors, m[0], source) }
  durationPattern.lastIndex = 0; for (const m of text.matchAll(durationPattern)) add(catalog.signals.durations, m[0], source)
  easingPattern.lastIndex = 0; for (const m of text.matchAll(easingPattern)) add(catalog.signals.easings, m[0], source)
}

const out = {
  processedAt: catalog.processedAt,
  harvestDir: catalog.harvestDir,
  filesScanned: catalog.filesScanned,
  signals: {},
}
for (const [key, b] of Object.entries(catalog.signals)) {
  const rows = [...b.values.entries()]
    .map(([value, info]) => ({ value, count: info.count, sources: [...info.sources] }))
    .sort((a, z) => z.count - a.count)
  out.signals[key] = { distinct: rows.length, occurrences: rows.reduce((s, r) => s + r.count, 0), values: rows }
}

const analysisDir = join(harvestDir, 'analysis')
mkdirSync(analysisDir, { recursive: true })
writeFileSync(join(analysisDir, 'catalog.json'), `${JSON.stringify(out, null, 2)}\n`)

const lines = [
  '# ZCode 4.1.2 设计信号全量目录',
  '',
  `- 采集目录：${out.harvestDir}`,
  `- 扫描文件：${out.filesScanned}（全 asar 的 CSS + out/renderer 下全部 JS）`,
  `- 生成时间：${out.processedAt}`,
  '',
  '| 信号 | 不同值 | 出现次数 |',
  '|---|---:|---:|',
]
for (const [key, s] of Object.entries(out.signals)) lines.push(`| ${key} | ${s.distinct} | ${s.occurrences} |`)
for (const [key, s] of Object.entries(out.signals)) {
  lines.push('', `## ${key} — 出现最多的 20 个值`, '')
  for (const row of s.values.slice(0, 20)) lines.push(`- \`${row.value}\` × ${row.count} — ${row.sources.join(', ')}`)
}
writeFileSync(join(analysisDir, 'catalog.md'), `${lines.join('\n')}\n`)

console.log(`✓ 开采完成：${join(analysisDir, 'catalog.json')}`)
console.log(`  扫描 ${out.filesScanned} 文件`)
for (const [key, s] of Object.entries(out.signals)) console.log(`  ${key.padEnd(14)} 不同值 ${String(s.distinct).padStart(6)} / 出现 ${s.occurrences}`)
