/**
 * 干净构建比对（2026-12-03，阶段 1.8）。
 *
 * 口径：一次隔离构建的 `dist/` 必须与仓库提交的 `lib/` 逐文件一致。
 * 唯一允许的差异是 `lib/client.js.sha` 的 `builtAt`（构建时钟，不是内容）；
 * 该文件只比较 `sha256` 与 `bytes`。
 *
 * 本模块只做纯比对，不跑构建、不写文件，便于回归测试。
 */
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

export const STAMP_FILE = 'client.js.sha'

export function sha256(buffer) {
  return createHash('sha256').update(buffer).digest('hex')
}

/** 递归列出目录下所有文件（POSIX 相对路径，已排序）。 */
export function listFiles(root) {
  if (!existsSync(root)) return []
  const out = []
  const walk = dir => {
    for (const name of readdirSync(dir).sort()) {
      const full = join(dir, name)
      if (statSync(full).isDirectory()) walk(full)
      else if (statSync(full).isFile()) out.push(relative(root, full).split(sep).join('/'))
    }
  }
  walk(root)
  return out.sort()
}

/**
 * 比较 dist 与 lib。
 * 返回 { ok, errors, files }；errors 是可直接打印的中文原因。
 */
export function compareDistToLib({ distDir, libDir }) {
  const errors = []
  if (!existsSync(distDir)) return { ok: false, errors: [`构建产物目录不存在：${distDir}`], files: [] }
  if (!existsSync(libDir)) return { ok: false, errors: [`仓库 lib/ 不存在：${libDir}`], files: [] }

  const distFiles = listFiles(distDir)
  const libFiles = listFiles(libDir)
  const expectedLib = new Set([...distFiles, STAMP_FILE])

  for (const file of distFiles) {
    if (!libFiles.includes(file)) errors.push(`lib/ 缺少 ${file}`)
  }
  for (const file of libFiles) {
    if (!expectedLib.has(file)) errors.push(`lib/ 多出 ${file}（不在本次构建产物中）`)
  }

  for (const file of distFiles) {
    if (!libFiles.includes(file)) continue
    const built = readFileSync(join(distDir, file))
    const committed = readFileSync(join(libDir, file))
    if (!built.equals(committed)) errors.push(`${file} 内容不同（构建产物 ${built.length} B / lib ${committed.length} B）`)
  }

  const stampPath = join(libDir, STAMP_FILE)
  if (!existsSync(stampPath)) {
    errors.push(`lib/${STAMP_FILE} 缺失`)
  } else {
    let stamp
    try {
      stamp = JSON.parse(readFileSync(stampPath, 'utf8'))
    } catch (error) {
      errors.push(`lib/${STAMP_FILE} 不是合法 JSON：${error.message}`)
    }
    if (stamp !== undefined) {
      const clientPath = join(distDir, 'client.js')
      if (!existsSync(clientPath)) {
        errors.push('构建产物缺少 client.js，无法核对 client.js.sha')
      } else {
        const client = readFileSync(clientPath)
        if (stamp.sha256 !== sha256(client)) errors.push(`client.js.sha 的 sha256 与构建产物不一致`)
        if (stamp.bytes !== client.length) errors.push(`client.js.sha 的 bytes 与构建产物不一致（${stamp.bytes} vs ${client.length}）`)
      }
    }
  }

  return { ok: errors.length === 0, errors, files: distFiles }
}
