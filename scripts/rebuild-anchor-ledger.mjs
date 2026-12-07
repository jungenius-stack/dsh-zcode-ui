#!/usr/bin/env node
/**
 * 一键重建锚点治理账本：解活体宿主包 → 用它们算 owner → 写回账本。
 *
 * 为什么单独一个脚本而不是 npm script 里串命令：
 *   - 需要把解出的目录路径传给下一步，shell 串接在 Windows 上不可移植；
 *   - 解不出来时（没装 DSH / 结构变了）必须**降级而不是失败**：账本仍可重建，
 *     只是 owner 退化成从 node_modules 算，并在输出里明说。
 *
 * 用法：
 *   node scripts/rebuild-anchor-ledger.mjs            # 尝试解活体包，解不到就降级
 *   node scripts/rebuild-anchor-ledger.mjs --strict   # 解不到即失败（CI/发布前用）
 *
 * 退出码：0 成功（含降级）/ 2 既解不到活体包又被 --strict 要求 / 1 重建后校验不通过。
 */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const strict = process.argv.includes('--strict')

const run = (args) => spawnSync(process.execPath, args, { cwd: ROOT, encoding: 'utf8' })

let hostRoot
const scratch = mkdtempSync(join(tmpdir(), 'dcu-anchor-rebuild-'))
try {
  const extracted = run(['scripts/extract-host-packages.mjs', '--out', scratch, '--json'])
  if (extracted.status === 0) {
    try {
      const summary = JSON.parse(extracted.stdout)
      if (typeof summary.outDir === 'string' && existsSync(summary.outDir)) hostRoot = summary.outDir
    } catch { /* 输出不是 JSON：按解不出处理 */ }
  }

  if (hostRoot === undefined) {
    const reason = (extracted.stderr || extracted.stdout || '未知原因').trim().split('\n')[0]
    if (strict) {
      console.error(`✗ --strict：解不出活体宿主包（${reason}）`)
      console.error('  账本会退化成只从 node_modules 算 owner（哈希全部归属不了）。')
      process.exit(2)
    }
    console.warn(`⚠ 解不出活体宿主包（${reason}）`)
    console.warn('  降级：只用 node_modules 重建，owner 会大面积退化为 unknown。')
  } else {
    console.log(`· 使用活体宿主包：${hostRoot}`)
  }

  const args = ['--import', 'tsx', 'scripts/anchor-governance.mjs', '--write']
  if (hostRoot !== undefined) args.push('--host-root', hostRoot)
  const rebuilt = run(args)
  process.stdout.write(rebuilt.stdout ?? '')
  if (rebuilt.status !== 0) {
    process.stderr.write(rebuilt.stderr ?? '')
    process.exit(1)
  }

  const verified = run(['--import', 'tsx', 'scripts/anchor-governance.mjs'])
  process.stdout.write(verified.stdout ?? '')
  if (verified.status !== 0) {
    process.stderr.write(verified.stderr ?? '')
    process.exit(1)
  }
} finally {
  rmSync(scratch, { recursive: true, force: true })
}
