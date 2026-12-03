/**
 * 在隔离 staging 目录组装插件并打包，产物来自当前 dist/，不读仓库 lib/。
 *
 * 这是 1.2 拆出的“干净打包原语”，供 release:prepare 与 gate:host 复用：
 *   - 静态条目（assets / locale / cordis.patch.yml / README 等）从仓库根复制；
 *   - lib/ 由 dist/ 逐文件复制而来，确保打的是当前源码构建；
 *   - npm pack 在 staging 内执行，不触碰仓库、不写部署位。
 *
 * 用法: node scripts/pack-staging.mjs [--repo <path>] [--out <dir>] [--keep]
 */
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { STATIC_ENTRIES, clientStampJson } from './lib/runtime-files.mjs'

const REPO_DEFAULT = join(dirname(fileURLToPath(import.meta.url)), '..')

export function packStaging({ repo = REPO_DEFAULT, outDir = join(repo, 'dist-artifacts'), keep = false } = {}) {
  const dist = join(repo, 'dist')
  if (!existsSync(dist)) throw new Error(`dist/ 不存在：${dist}（先运行 npm run build）`)

  mkdirSync(outDir, { recursive: true })
  const staging = mkdtempSync(join(tmpdir(), 'dcu-pack-'))

  try {
    for (const entry of STATIC_ENTRIES) {
      const src = join(repo, entry)
      if (!existsSync(src)) continue
      cpSync(src, join(staging, entry), { recursive: true })
    }
    cpSync(join(repo, 'package.json'), join(staging, 'package.json'))

    mkdirSync(join(staging, 'lib'), { recursive: true })
    for (const name of readdirSync(dist)) {
      const src = join(dist, name)
      if (!statSync(src).isFile()) continue
      cpSync(src, join(staging, 'lib', name))
    }
    writeFileSync(join(staging, 'lib', 'client.js.sha'), clientStampJson(dist))

    const pack = spawnSync('npm', ['pack', '--pack-destination', outDir], { cwd: staging, encoding: 'utf8' })
    if (pack.status !== 0) {
      throw new Error(`npm pack 失败：${(pack.stderr || pack.stdout || '').slice(0, 600)}`)
    }
    const filename = (pack.stdout || '').trim().split('\n').pop()?.trim()
    if (!filename) throw new Error('npm pack 未返回文件名')
    const tarball = join(outDir, filename)
    if (!existsSync(tarball)) throw new Error(`tarball 不存在：${tarball}`)
    const sha256 = createHash('sha256').update(readFileSync(tarball)).digest('hex')
    return { tarball, sha256, staging: keep ? staging : null, bytes: statSync(tarball).size }
  } finally {
    if (!keep) rmSync(staging, { recursive: true, force: true })
  }
}

const isMain = process.argv[1]
  && pathToFileURL(resolve(process.argv[1])).href === import.meta.url

if (isMain) {
  const arg = name => {
    const i = process.argv.indexOf(name)
    return i >= 0 ? process.argv[i + 1] : undefined
  }
  const repo = resolve(arg('--repo') ?? REPO_DEFAULT)
  const outDir = resolve(arg('--out') ?? join(repo, 'dist-artifacts'))
  const result = packStaging({ repo, outDir, keep: process.argv.includes('--keep') })
  console.log(`✓ tarball: ${result.tarball}`)
  console.log(`  sha256: ${result.sha256}`)
  console.log(`  bytes: ${result.bytes}`)
  if (result.staging) console.log(`  staging: ${result.staging}`)
}
