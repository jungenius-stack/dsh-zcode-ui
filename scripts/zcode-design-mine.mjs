/**
 * ZCode 设计语言开采器：从「全量采集」出来的 asar 原始资产里，穷举所有设计信号。
 *
 * 输入：design-language/harvest/<version>-<sha8>-full/（--full 采集的目录，自动取最新）
 * 输出：同目录下 analysis/catalog.json + catalog.md
 *
 * 口径：不设上限——扫描全部 CSS（asar 内每个 .css）与 out/renderer 下全部 .js，
 * 穷举 CSS 变量、颜色字面量、字体栈、字号/行高、动效时长与曲线、圆角、阴影、间距/留白。
 * 每个值保留出现次数与 3 个来源路径（用于回溯；这是溯源样例数，不是无限存储）。
 * ZCode 自身与第三方来源分表统计；node_modules 与已知打包第三方资产不会混成宿主规格。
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

/** 兼容 .15s / 0.15s；负向后顾防止从 1.706s 或标识符中间截取。 */
export const durationPattern = /(?<![\w.-])(?:\d+(?:\.\d+)?|\.\d+)(?:ms|s)\b/g
export const easingPattern = /cubic-bezier\([^)]*\)|\b(?:ease-in-out|ease-in|ease-out|linear|ease)\b/g

/** SVG path 的 d 是坐标/指令串，1.706s 里的 s 是曲线指令，不是秒。扫描前整段屏蔽。 */
export function stripSvgPaths(text) {
  return text
    .replace(/<path\b[^>]*\bd\s*=\s*(?:"[^"]*"|'[^']*'|\{[^}]*\})[^>]*>/gi, ' ')
    // Lucide 等图标包把 path 序列化成 ["path", { d: `M…s…` }]，不是 JSX。
    .replace(/\[\s*['"`]path['"`]\s*,\s*\{\s*d\s*:\s*(?:`[^`]*`|'[^']*'|"[^"]*")[^}]*\}/gi, ' ')
    // D3 等运行时 DOM 构造器：.append("path").attr("d", `M…s…`)。
    .replace(/\.attr\(\s*['"`]d['"`]\s*,\s*(?:`[^`]*`|'[^']*'|"[^"]*")\s*\)/gi, ' ')
}

const THIRD_PARTY = /(?:^|\/)(?:node_modules|katex|recharts|xterm|mermaid|pdfjs-dist|highlight\.js|playwright-core)(?:\/|$)|(?:^|\/)(?:pptx[\w-]*|katex[\w-]*|chart-[\w-]+|[\w-]+Diagram[\w-]*)\.(?:js|css)$/i

/** 路径分类是保守启发式：out/ 中打包的已知第三方渲染器也归 thirdParty，不冒充 ZCode 自身。 */
export function sourceOrigin(relativePath) {
  return THIRD_PARTY.test(relativePath) ? 'thirdParty' : 'zcode'
}

function provenanceOf(counts) {
  const present = Object.entries(counts).filter(([, count]) => count > 0).map(([origin]) => origin)
  return present.length === 1 ? present[0] : 'mixed'
}

export function mineHarvest(harvestDir, { processedAt = new Date().toISOString() } = {}) {
  const manifest = JSON.parse(readFileSync(join(harvestDir, 'manifest.json'), 'utf8'))
  const files = []
  const walk = dir => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, entry.name)
      if (entry.isDirectory()) walk(p)
      else if (entry.name.endsWith('.css') || (p.includes('/out/renderer/') && entry.name.endsWith('.js'))) files.push(p)
    }
  }
  walk(harvestDir)

  const bucket = () => ({ values: new Map() })
  const add = (b, rawValue, source, normalize = v => v.trim()) => {
    const value = normalize(rawValue)
    if (!value) return
    const relative = source.replace(`${harvestDir}/`, '')
    const origin = sourceOrigin(relative)
    if (!b.values.has(value)) b.values.set(value, { count: 0, sources: new Set(), originCounts: { zcode: 0, thirdParty: 0 } })
    const item = b.values.get(value)
    item.count += 1
    item.originCounts[origin] += 1
    if (item.sources.size < 3) item.sources.add(relative)
  }

  const signals = {
    cssVariables: bucket(), colors: bucket(), fontFamilies: bucket(),
    fontSizes: bucket(), lineHeights: bucket(), fontWeights: bucket(),
    durations: bucket(), easings: bucket(), radii: bucket(), shadows: bucket(),
    spacing: bucket(),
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

  for (const file of files) {
    const text = stripSvgPaths(readFileSync(file, 'utf8'))
    for (const [key, [re, group]] of Object.entries(patterns)) {
      re.lastIndex = 0
      for (const m of text.matchAll(re)) add(signals[key], m[group], file)
    }
    for (const re of colorPatterns) { re.lastIndex = 0; for (const m of text.matchAll(re)) add(signals.colors, m[0], file) }
    durationPattern.lastIndex = 0; for (const m of text.matchAll(durationPattern)) add(signals.durations, m[0], file)
    easingPattern.lastIndex = 0; for (const m of text.matchAll(easingPattern)) add(signals.easings, m[0], file)
  }

  const serialize = b => [...b.values.entries()]
    .map(([value, info]) => ({
      value, count: info.count, provenance: provenanceOf(info.originCounts), originCounts: info.originCounts,
      sources: [...info.sources],
    }))
    .sort((a, z) => z.count - a.count)
  const out = {
    version: manifest.version,
    asarSha: manifest.asar?.sha256 ?? null,
    processedAt,
    harvestDir: harvestDir.replace(`${ROOT}/`, ''),
    filesScanned: files.length,
    originPolicy: 'node_modules and known bundled third-party assets = thirdParty; other scanned paths = zcode; mixed = both',
    signals: {},
    signalsByOrigin: { zcode: {}, thirdParty: {} },
  }
  for (const [key, b] of Object.entries(signals)) {
    const rows = serialize(b)
    out.signals[key] = { distinct: rows.length, occurrences: rows.reduce((s, r) => s + r.count, 0), values: rows }
    for (const origin of ['zcode', 'thirdParty']) {
      const own = rows.filter(row => row.originCounts[origin] > 0)
        .map(row => ({ ...row, count: row.originCounts[origin] }))
      out.signalsByOrigin[origin][key] = {
        distinct: own.length, occurrences: own.reduce((s, r) => s + r.count, 0), values: own,
      }
    }
  }
  return out
}

async function main() {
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
  const out = mineHarvest(harvestDir)
  const analysisDir = join(harvestDir, 'analysis')
  mkdirSync(analysisDir, { recursive: true })
  writeFileSync(join(analysisDir, 'catalog.json'), `${JSON.stringify(out, null, 2)}\n`)

  const lines = [
    `# ZCode ${out.version} 设计信号全量目录`, '',
    `- 采集目录：${out.harvestDir}`,
    `- 扫描文件：${out.filesScanned}（全 asar 的 CSS + out/renderer 下全部 JS）`,
    `- 生成时间：${out.processedAt}`,
    `- 来源口径：${out.originPolicy}`, '',
    '## 来源分离汇总', '',
    '| 来源 | 信号 | 不同值 | 出现次数 |', '|---|---|---:|---:|',
  ]
  for (const origin of ['zcode', 'thirdParty']) {
    for (const [key, s] of Object.entries(out.signalsByOrigin[origin])) lines.push(`| ${origin} | ${key} | ${s.distinct} | ${s.occurrences} |`)
  }
  lines.push('', '## 全量汇总（mixed 值在两侧都计数，不可相加当总次数）', '',
    '| 信号 | 不同值 | 出现次数 |', '|---|---:|---:|')
  for (const [key, s] of Object.entries(out.signals)) lines.push(`| ${key} | ${s.distinct} | ${s.occurrences} |`)
  for (const [key, s] of Object.entries(out.signals)) {
    lines.push('', `## ${key} — 全量来源中最多的 20 个值`, '')
    for (const row of s.values.slice(0, 20)) lines.push(`- \`${row.value}\` × ${row.count} [${row.provenance}] — ${row.sources.join(', ')}`)
  }
  writeFileSync(join(analysisDir, 'catalog.md'), `${lines.join('\n')}\n`)
  console.log(`✓ 开采完成：${join(analysisDir, 'catalog.json')}（ZCode ${out.version}）`)
  console.log(`  扫描 ${out.filesScanned} 文件`)
  for (const origin of ['zcode', 'thirdParty']) {
    console.log(`  [${origin}]`)
    for (const [key, s] of Object.entries(out.signalsByOrigin[origin])) console.log(`    ${key.padEnd(14)} 不同值 ${String(s.distinct).padStart(6)} / 出现 ${s.occurrences}`)
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => { console.error('[FAIL]', error); process.exitCode = 1 })
}
