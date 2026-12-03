/**
 * 包级产物 manifest（2026-12-03，阶段 1.4）。
 *
 * **文件清单只有一份**：全部来自 runtime-files.mjs 的 DEPLOY_ENTRIES /
 * listRuntimeFiles / deploySet。本模块不新增任何条目列表，只负责把四个位置的
 * 运行时文件算成同一套指纹（路径空间统一为包内相对路径）：
 *
 *   dist/           lib/ 取自 dist/，client.js.sha 由 dist 现算（deploySet）
 *   仓库根           lib/ + assets/ + locale/ + 静态条目 + package.json
 *   部署实体目录      同上
 *   release tarball  解包后的 package/
 *
 * 比较口径里唯一一条特殊规则：
 *   lib/client.js.sha 是构建元数据，builtAt 取 dist/client.js 的 mtime。
 *   内容相同但重跑构建会刷新 mtime → builtAt 变、产物 sha256 不变。因此该文件
 *   按 JSON 里的 sha256 + bytes 比较；这两个字段变了才算漂移。manifest 里仍然
 *   记录文件的原始 SHA-256，另附 `stamp` 字段供比较器使用。
 */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  DEPLOY_ENTRIES,
  deploySet,
  hashPairs,
  hashRuntime,
} from './runtime-files.mjs'

export const MANIFEST_SCHEMA_VERSION = 1
export const STAMP_PATH = 'lib/client.js.sha'

function parseStamp(buffer) {
  try {
    const parsed = JSON.parse(buffer.toString('utf8'))
    if (typeof parsed?.sha256 === 'string' && typeof parsed?.bytes === 'number') {
      return { sha256: parsed.sha256, bytes: parsed.bytes }
    }
  } catch {
    // 坏 JSON 不在这里报错：原始 SHA 仍然参与比较，会作为变更暴露。
  }
  return undefined
}

function attachStamp(manifest, stamp) {
  if (!stamp) return manifest
  return {
    ...manifest,
    files: manifest.files.map(file => (file.path === STAMP_PATH ? { ...file, stamp } : file)),
  }
}

/** 由 { path, abs | content } 列表生成 manifest（dist 期望内容用这条路径）。 */
export function manifestFromPairs(label, pairs, { source } = {}) {
  const stampPair = pairs.find(pair => pair.path === STAMP_PATH && pair.content !== undefined)
  const stamp = stampPair ? parseStamp(stampPair.content) : undefined
  const hashed = hashPairs(pairs)
  return attachStamp({
    schemaVersion: MANIFEST_SCHEMA_VERSION,
    label,
    source,
    count: hashed.count,
    sha256: hashed.sha256,
    files: hashed.files,
  }, stamp)
}

/** 目录形态：仓库根、部署实体目录、解包后的 package/。 */
export function manifestFromDir(label, root, { entries = DEPLOY_ENTRIES, source = root } = {}) {
  const hashed = hashRuntime(root, { entries })
  const stampFile = join(root, STAMP_PATH)
  const stamp = existsSync(stampFile) ? parseStamp(readFileSync(stampFile)) : undefined
  return attachStamp({
    schemaVersion: MANIFEST_SCHEMA_VERSION,
    label,
    source,
    count: hashed.count,
    sha256: hashed.sha256,
    files: hashed.files,
  }, stamp)
}

/** dist/ 作为“包内容”的期望值：lib/ 来自 dist，静态条目来自仓库根。 */
export function manifestFromDist(label, repo) {
  return manifestFromPairs(label, deploySet(repo), { source: join(repo, 'dist') })
}

/** 解包 tarball 并对 package/ 计算 manifest；默认用完即删。 */
export function manifestFromTarball(label, tarball, { keep = false } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'dcu-manifest-'))
  const extract = spawnSync('tar', ['-xzf', tarball, '-C', dir], { encoding: 'utf8' })
  if (extract.status !== 0) {
    rmSync(dir, { recursive: true, force: true })
    throw new Error(`解包 tarball 失败：${(extract.stderr || extract.stdout || '').slice(0, 400)}`)
  }
  const packageDir = join(dir, 'package')
  if (!existsSync(packageDir)) {
    rmSync(dir, { recursive: true, force: true })
    throw new Error(`tarball 内没有 package/ 目录：${tarball}`)
  }
  try {
    return manifestFromDir(label, packageDir, { source: tarball })
  } finally {
    if (!keep) rmSync(dir, { recursive: true, force: true })
  }
}

/**
 * 比较两个 manifest。
 *
 * 返回 { equal, added, removed, changed, equivalent }：
 *   added      right 有、left 没有
 *   removed    left 有、right 没有
 *   changed    两边都有但内容不同
 *   equivalent 原始字节不同、但属于已登记的等价差异（目前只有 client.js.sha 的 builtAt）
 */
export function compareManifests(left, right) {
  const a = new Map(left.files.map(file => [file.path, file]))
  const b = new Map(right.files.map(file => [file.path, file]))
  const added = []
  const removed = []
  const changed = []
  const equivalent = []

  for (const [path, file] of b) {
    const before = a.get(path)
    if (before === undefined) {
      added.push(path)
      continue
    }
    if (before.sha256 === file.sha256) continue
    if (
      before.stamp !== undefined
      && file.stamp !== undefined
      && before.stamp.sha256 === file.stamp.sha256
      && before.stamp.bytes === file.stamp.bytes
    ) {
      equivalent.push({ path, detail: 'builtAt 不同，产物 sha256/bytes 相同' })
      continue
    }
    changed.push(path)
  }
  for (const path of a.keys()) {
    if (!b.has(path)) removed.push(path)
  }

  return {
    equal: added.length === 0 && removed.length === 0 && changed.length === 0,
    added,
    removed,
    changed,
    equivalent,
  }
}

/** 文本输出：文件数、聚合 SHA、逐文件 SHA。 */
export function formatManifest(manifest, { files = true } = {}) {
  const lines = [`[${manifest.label}] 文件 ${manifest.count} · 聚合 SHA-256 ${manifest.sha256}`]
  if (manifest.source) lines.push(`  来源：${manifest.source}`)
  if (files) {
    for (const file of manifest.files) {
      lines.push(`  ${file.sha256}  ${String(file.bytes).padStart(8)}  ${file.path}`)
    }
  }
  return lines.join('\n')
}

/** 把比较结果压成一行可读摘要。 */
export function formatComparison(diff) {
  const parts = []
  if (diff.added.length > 0) parts.push(`多出 ${diff.added.length}`)
  if (diff.removed.length > 0) parts.push(`缺失 ${diff.removed.length}`)
  if (diff.changed.length > 0) parts.push(`变更 ${diff.changed.length}`)
  if (parts.length === 0) {
    return diff.equivalent.length > 0
      ? `一致（${diff.equivalent.length} 个等价差异：builtAt）`
      : '一致'
  }
  return parts.join(' / ')
}
