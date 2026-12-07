#!/usr/bin/env node
/**
 * 从活体应用包里解出宿主 UI 包，供锚点归属计算用（阶段 6.2 的配套工具）。
 *
 * ## 为什么需要它
 *
 * 仓库 node_modules 里只有**最低支持版本**（0.2.0-rc.2）的宿主包，哈希前缀是 `eGxaPq_`；
 * 活体跑的是 0.2.1-rc.2，哈希是 `JXrxFq_`。锚点治理要回答「这个锚点属于哪个宿主包」，
 * 只查 node_modules 只能得到一片 unknown。
 *
 * ## 边界（重要）
 *
 * 它**不往仓库里装任何宿主依赖**。AGENTS.md 规定 `@deepseek-ai/*` 是不可变源，
 * 版本范围也不得改。这里只是把已安装的应用包解到临时目录，读文本、算归属，
 * 用完即弃；`package.json` / lockfile / node_modules 一个字节都不动。
 *
 * ## 用法
 *
 *   node scripts/extract-host-packages.mjs                    # 默认找本机 DSH 应用
 *   node scripts/extract-host-packages.mjs --asar <path>      # 指定 app.asar
 *   node scripts/extract-host-packages.mjs --out <dir>        # 指定输出目录
 *   node scripts/extract-host-packages.mjs --json             # 机器可读摘要
 *
 * 输出目录结构：`<out>/<pkg>/lib/{client,index}.js` + `package.json`，
 * 可直接喂给 `scripts/anchor-governance.mjs --host-root <out>`。
 *
 * 退出码：0 成功 / 2 找不到 asar 或解出 0 个包。
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const DEFAULT_ASAR = '/Applications/DeepSeek Harness.app/Contents/Resources/app.asar'

function arg(name) {
  const index = process.argv.indexOf(name)
  return index >= 0 ? process.argv[index + 1] : undefined
}

/**
 * 最小 asar 读取。结构依据 `scripts/verify-asar-freshness.mjs`（已在多轮提取中验证）：
 * header JSON 长度在 offset 12，JSON 从 16 开始，data base = 8 + headerSize。
 */
export function readAsarIndex(asarPath) {
  const buf = readFileSync(asarPath)
  const jsonLen = buf.readUInt32LE(12)
  const headerSize = buf.readUInt32LE(4)
  const header = JSON.parse(buf.slice(16, 16 + jsonLen).toString('utf8'))
  const dataBase = 8 + headerSize
  const files = new Map()
  const walk = (node, prefix) => {
    if (node.files) {
      for (const [name, child] of Object.entries(node.files)) walk(child, `${prefix}/${name}`)
      return
    }
    const offset = dataBase + Number(node.offset)
    files.set(prefix, { offset, size: Number(node.size) })
  }
  walk(header, '')
  return { buf, files, dataBase }
}

/** 解出所有 `@deepseek-ai/dsh-client-ui-*` 包的 lib/*.js 与 package.json。 */
export function extractHostPackages(asarPath, outDir) {
  const { buf, files } = readAsarIndex(asarPath)
  rmSync(outDir, { recursive: true, force: true })
  const written = []
  for (const [path, { offset, size }] of files) {
    if (!/\/@deepseek-ai\/dsh-client-ui-[^/]+\/(lib\/(client|index)\.(js|mjs)|package\.json)$/.test(path)) continue
    const match = path.match(/\/@deepseek-ai\/(dsh-client-ui-[^/]+)\//)
    if (match === null) continue
    const relative = path.replace(/^.*\/@deepseek-ai\//, '')
    const target = join(outDir, relative)
    mkdirSync(dirname(target), { recursive: true })
    writeFileSync(target, buf.slice(offset, offset + size))
    written.push({ package: match[1], path: relative, from: path })
  }
  // 版本清单：只读 package.json 的 name/version，不信任其它字段。
  const versions = {}
  for (const pkgDir of readdirSync(outDir)) {
    const manifest = join(outDir, pkgDir, 'package.json')
    if (!existsSync(manifest)) continue
    try {
      const parsed = JSON.parse(readFileSync(manifest, 'utf8'))
      if (typeof parsed?.name === 'string' && typeof parsed?.version === 'string') versions[parsed.name] = parsed.version
    } catch { /* 解出损坏的 package.json 不影响归属计算，跳过 */ }
  }
  return { written, versions, packages: Object.keys(versions).length }
}

const isMain = process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href
if (isMain) {
  const asarPath = resolve(arg('--asar') ?? DEFAULT_ASAR)
  if (!existsSync(asarPath)) {
    console.error(`✗ 找不到应用包：${asarPath}`)
    console.error('  用 --asar <path> 指定，或确认本机装了 DSH 桌面端。')
    process.exit(2)
  }
  const outDir = resolve(arg('--out') ?? join(tmpdir(), 'dcu-host-packages'))
  const result = extractHostPackages(asarPath, outDir)
  if (result.packages === 0) {
    console.error(`✗ 从 ${asarPath} 解出 0 个宿主 UI 包（结构可能变了）`)
    process.exit(2)
  }
  if (process.argv.includes('--json')) {
    console.log(JSON.stringify({ outDir, packages: result.packages, versions: result.versions, files: result.written.length }, null, 2))
  } else {
    console.log(`✓ 解出 ${result.packages} 个宿主 UI 包（${result.written.length} 个文件）到 ${outDir}`)
    const sample = Object.entries(result.versions).filter(([name]) => /(chat|conversation|primitives|layout|sidebar)$/.test(name))
    for (const [name, version] of sample) console.log(`  ${name}@${version}`)
    console.log(`\n下一步：node --import tsx scripts/anchor-governance.mjs --write --host-root ${outDir}`)
  }
}
