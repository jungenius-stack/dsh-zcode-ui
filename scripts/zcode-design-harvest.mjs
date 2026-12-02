/**
 * ZCode 设计资产「夜跑」采集器（静态、无人值守、只增不改）。
 *
 * 做什么：
 *   读装机 ZCode 的 app.asar（不启动、不连接、不 reload），把「设计语言」相关的原始资产
 *   按版本号 + 内容哈希分目录落到 design-language/harvest/<version>-<sha8>/：
 *     - out/renderer/ 下全部文件   实际加载的 UI 产物（CSS/JS/资源）
 *     - 全 asar 里的 .css 文件     第三方与设计令牌样式（546 个 / 2.6MB）
 *     - 任意 locale/ 目录下文件    第三方库的本地化（实测 696 个全是 dayjs/zod/d3/yargs，
 *                                  ZCode 自己的界面文案在 out/renderer 的 JS 里，不在这些 JSON 中）
 *   同时写 manifest.json（哈希、版本、计数），并在 manifest.diff 里给出 CSS 变量增删改。
 *
 * 边界（重要）：
 *   - 只写 design-language/harvest/；不碰 src/、tests/、docs/ 的插件源码与断言
 *   - 不 git commit / push / publish
 *   - asar 哈希没变就完全不写（避免每晚 54MB 把磁盘吃满）
 *   - 只增不删；历史批次保留，回滚=改用旧目录
 *
 * 用法：node scripts/zcode-design-harvest.mjs [--dry-run]
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const ASAR = '/Applications/ZCode.app/Contents/Resources/app.asar'
const PLIST = '/Applications/ZCode.app/Contents/Info.plist'
const HARVEST = resolve(ROOT, 'design-language/harvest')
const dryRun = process.argv.includes('--dry-run')
/** --full = 全量开采：asar 里每一个有内容的文件都落盘，不做任何范围过滤、不设上限。 */
const full = process.argv.includes('--full')
const mode = full ? 'full' : 'design'

if (!existsSync(ASAR)) {
  console.error(`[FAIL] 找不到 ${ASAR}；本机未安装 ZCode 时本脚本应当跳过，不是失败`)
  process.exit(0)
}

const buf = readFileSync(ASAR)
const sha = createHash('sha256').update(buf).digest('hex')
const jsonLen = buf.readUInt32LE(12)
const headerSize = buf.readUInt32LE(4)
const header = JSON.parse(buf.slice(16, 16 + jsonLen).toString('utf8'))
const dataBase = 8 + headerSize

const version = (() => {
  try {
    const plist = readFileSync(PLIST, 'utf8')
    return plist.match(/CFBundleShortVersionString<\/key>\s*<string>([^<]+)</)?.[1] ?? 'unknown'
  } catch { return 'unknown' }
})()

const entries = []
const walk = (node, path) => {
  if (node.files) {
    for (const [name, child] of Object.entries(node.files)) walk(child, `${path}/${name}`)
    return
  }
  const wanted = full
    || path.startsWith('/out/renderer/')
    || path.endsWith('.css')
    || /\/(locale|locales)\//i.test(path)
  if (wanted && Number(node.size) > 0 && node.offset !== undefined) {
    entries.push({ path: path.slice(1), offset: Number(node.offset), size: Number(node.size) })
  }
}
walk(header, '')

const cssFiles = entries.filter(e => e.path.endsWith('.css'))
const renderer = entries.filter(e => e.path.startsWith('out/renderer/'))
const locales = entries.filter(e => /\/(locale|locales)\//i.test(e.path))
const totalBytes = entries.reduce((sum, e) => sum + e.size, 0)

const summary = {
  capturedAt: new Date().toISOString(),
  mode,
  version,
  asar: { path: ASAR, sha256: sha, size: buf.length, mtime: statSync(ASAR).mtime.toISOString() },
  counts: { files: entries.length, bytes: totalBytes, css: cssFiles.length, renderer: renderer.length, locale: locales.length },
}

if (dryRun) {
  console.log(JSON.stringify({ dryRun: true, ...summary }, null, 2))
  process.exit(0)
}

mkdirSync(HARVEST, { recursive: true })
// 每种模式各自比对自己的上一批：全量与筛选版互不干扰，避免"筛选版哈希相同"把全量跳过。
const prevDirs = readdirSync(HARVEST).filter(n => /^v?\d/.test(n) && (full ? n.endsWith('-full') : !n.endsWith('-full'))).sort()
const prevDir = prevDirs.at(-1)
const prevManifest = prevDir && existsSync(join(HARVEST, prevDir, 'manifest.json'))
  ? JSON.parse(readFileSync(join(HARVEST, prevDir, 'manifest.json'), 'utf8'))
  : null

if (prevManifest?.asar?.sha256 === sha) {
  console.log(`✓ 哈希未变（${sha.slice(0, 12)}），本轮不写任何文件；上次采集 ${prevManifest.capturedAt}`)
  process.exit(0)
}

/** 从 CSS 原文抽变量名 → 值集合，用于跨版本对照。 */
const varsOf = css => {
  const map = new Map()
  for (const match of css.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;}]+)/gi)) {
    const key = match[1]
    if (!map.has(key)) map.set(key, new Set())
    map.get(key).add(match[2].trim())
  }
  return map
}
const readCss = entry => buf.slice(dataBase + entry.offset, dataBase + entry.offset + entry.size).toString('utf8')
const mainCss = cssFiles.find(e => /out\/renderer\/assets\/styles-/.test(e.path)) ?? cssFiles[0]
const diffVars = (oldMap, newMap) => {
  const added = [], removed = [], changed = []
  for (const [k, v] of newMap) {
    if (!oldMap.has(k)) added.push(k)
    else if ([...oldMap.get(k)].sort().join('|') !== [...v].sort().join('|')) changed.push(k)
  }
  for (const k of oldMap.keys()) if (!newMap.has(k)) removed.push(k)
  return { added, removed, changed }
}

const tmp = join(HARVEST, `.tmp-${sha.slice(0, 8)}-${mode}`)
rmSync(tmp, { recursive: true, force: true })
mkdirSync(tmp, { recursive: true })

for (const entry of entries) {
  const target = join(tmp, entry.path)
  mkdirSync(dirname(target), { recursive: true })
  writeFileSync(target, buf.slice(dataBase + entry.offset, dataBase + entry.offset + entry.size))
}

let diff = null
if (prevManifest) {
  const prevCssEntry = prevManifest.mainCss
  const prevPath = prevCssEntry && join(HARVEST, prevDir, prevCssEntry)
  if (prevPath && existsSync(prevPath)) {
    diff = diffVars(varsOf(readFileSync(prevPath, 'utf8')), varsOf(readCss(mainCss)))
  }
}

summary.mainCss = mainCss?.path ?? null
summary.previous = prevDir ? { dir: prevDir, sha256: prevManifest?.asar?.sha256 ?? null } : null
summary.diff = diff
writeFileSync(join(tmp, 'manifest.json'), `${JSON.stringify(summary, null, 2)}\n`)

const finalDir = join(HARVEST, `${version}-${sha.slice(0, 8)}${full ? '-full' : ''}`)
rmSync(finalDir, { recursive: true, force: true })
renameSync(tmp, finalDir)

console.log(`✓ 采集完成：${finalDir}`)
console.log(`  ${summary.counts.files} 文件 / ${(summary.counts.bytes / 1048576).toFixed(1)}MB ｜ CSS ${summary.counts.css} ｜ renderer ${summary.counts.renderer} ｜ locale ${summary.counts.locale}`)
if (diff) console.log(`  CSS 变量差异：新增 ${diff.added.length} / 删除 ${diff.removed.length} / 变值 ${diff.changed.length}`)
else console.log('  首次采集，无上一批次可比')
