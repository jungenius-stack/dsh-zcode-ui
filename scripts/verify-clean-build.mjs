/**
 * 干净构建 lane（2026-12-03，阶段 1.8）。
 *
 * 默认：在当前仓库跑 `npm run typecheck`，再用 tsdown 把产物输出到**临时目录**，
 * 与仓库提交的 `lib/` 逐文件比对。唯一允许的差异是 `client.js.sha` 的 builtAt。
 *
 * `--dist <dir>`：不重新构建，直接比对已有目录（CI 用 `npm run build` 后比对 dist）。
 * `--skip-clean-build` 由 gate.mjs 解析；本脚本本身不接收该参数。
 *
 * 用法:
 *   node scripts/verify-clean-build.mjs [--repo <path>] [--keep]
 *   node scripts/verify-clean-build.mjs [--repo <path>] --dist <dir>
 */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { compareDistToLib } from './lib/clean-build.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

function argValue(name) {
  const index = process.argv.indexOf(name)
  return index >= 0 ? process.argv[index + 1] : undefined
}

const repo = resolve(argValue('--repo') ?? ROOT)
const distArg = argValue('--dist')
const keep = process.argv.includes('--keep')

function fail(message) {
  console.error(`FAIL clean-build：${message}`)
  process.exit(1)
}

const tail = (text, count = 8) => `${text ?? ''}`.trim().split('\n').slice(-count).join('\n')

let distDir = distArg === undefined ? null : resolve(distArg)
let tempDir = null

if (distDir === null) {
  tempDir = mkdtempSync(join(tmpdir(), 'dcu-clean-build-'))
  console.log(`隔离构建输出：${tempDir}`)

  const typecheck = spawnSync('npm', ['run', 'typecheck'], { cwd: repo, encoding: 'utf8' })
  if (typecheck.status !== 0) {
    fail(`npm run typecheck 失败（exit ${typecheck.status ?? 'unknown'}）\n${tail(`${typecheck.stdout ?? ''}${typecheck.stderr ?? ''}`)}`)
  }

  const tsdownBin = join(repo, 'node_modules', '.bin', 'tsdown')
  if (!existsSync(tsdownBin)) fail(`找不到 tsdown：${tsdownBin}（先安装依赖）`)
  const build = spawnSync(tsdownBin, ['--out-dir', tempDir], { cwd: repo, encoding: 'utf8' })
  if (build.status !== 0) {
    fail(`tsdown 构建失败（exit ${build.status ?? 'unknown'}）\n${tail(`${build.stdout ?? ''}${build.stderr ?? ''}`)}`)
  }
  distDir = tempDir
}

try {
  const result = compareDistToLib({ distDir, libDir: join(repo, 'lib') })
  if (!result.ok) {
    console.error('FAIL clean-build：隔离构建产物与仓库 lib/ 不一致')
    for (const error of result.errors) console.error(`  · ${error}`)
    console.error('  处置：确认源码已提交、运行 npm run build && npm run sync:repo，再复跑本检查。')
    process.exit(1)
  }
  console.log(`PASS clean-build：${result.files.length} 个文件与仓库 lib/ 一致（client.js.sha 仅比 sha256/bytes）`)
} finally {
  if (tempDir !== null && !keep) rmSync(tempDir, { recursive: true, force: true })
}
