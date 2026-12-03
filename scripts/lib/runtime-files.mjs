/**
 * 运行时文件清单与指纹（只读）。
 *
 * 口径来自 package.json.files：lib / assets / locale / cordis.patch.yml /
 * CHANGELOG*.md / LICENSE / README*.md；package.json 由 npm 隐式包含，
 * 部署实体目录也必须带上，因此单独列入 DEPLOY_ENTRIES。
 *
 * 用途：
 *   - deploy.mjs 计算部署位的新旧指纹；
 *   - pack-staging.mjs 组装打包目录；
 *   - 1.4 的 artifact manifest 复用同一份清单，避免第二套口径。
 */
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

/** npm 包内会发布的运行时条目（不含 package.json，npm 自动包含）。 */
export const RUNTIME_ENTRIES = [
  'lib',
  'assets',
  'locale',
  'cordis.patch.yml',
  'CHANGELOG.md',
  'CHANGELOG.zh-CN.md',
  'LICENSE',
  'README.md',
  'README.zh-CN.md',
]

/** 部署实体目录需要的全部条目（含 package.json）。 */
export const DEPLOY_ENTRIES = [...RUNTIME_ENTRIES, 'package.json']

/** 除 lib 以外的静态条目，打包/部署时从仓库根直接复制。 */
export const STATIC_ENTRIES = DEPLOY_ENTRIES.filter(entry => entry !== 'lib')

function walk(root, entry, out) {
  const abs = join(root, entry)
  if (!existsSync(abs)) return
  const st = statSync(abs)
  if (st.isDirectory()) {
    for (const name of readdirSync(abs).sort()) walk(root, join(entry, name), out)
  } else if (st.isFile()) {
    out.push(entry.split(sep).join('/'))
  }
}

/** 列出 root 下所有运行时文件的相对路径（POSIX 分隔符，已排序）。 */
export function listRuntimeFiles(root, { entries = RUNTIME_ENTRIES } = {}) {
  const out = []
  for (const entry of entries) walk(root, entry, out)
  return out.sort()
}

/** 对一组 { path, abs } 或 { path, content } 计算聚合指纹与逐文件明细。 */
export function hashPairs(pairs) {
  const sorted = [...pairs].sort((a, b) => a.path.localeCompare(b.path))
  const aggregate = createHash('sha256')
  const files = []
  for (const { path, abs, content } of sorted) {
    const buf = content ?? readFileSync(abs)
    const sha256 = createHash('sha256').update(buf).digest('hex')
    files.push({ path, sha256, bytes: buf.length })
    aggregate.update(path)
    aggregate.update('\0')
    aggregate.update(sha256)
    aggregate.update('\n')
  }
  return { sha256: aggregate.digest('hex'), count: files.length, files }
}

/** 对某个已存在的目录（仓库 lib/ 或部署实体目录）计算指纹。 */
export function hashRuntime(root, opts) {
  const entries = opts?.entries ?? RUNTIME_ENTRIES
  return hashPairs(listRuntimeFiles(root, { entries }).map(path => ({ path, abs: join(root, path) })))
}

/** 生成 client.js 产物指纹（builtAt 取文件 mtime，保证同一构建多次计算结果稳定）。 */
export function clientStamp(dist) {
  const client = join(dist, 'client.js')
  const buf = readFileSync(client)
  return {
    sha256: createHash('sha256').update(buf).digest('hex'),
    builtAt: statSync(client).mtime.toISOString(),
    bytes: buf.length,
  }
}

/** client.js.sha 的序列化结果，sync / pack / deploy 三处共用同一格式。 */
export function clientStampJson(dist) {
  return JSON.stringify(clientStamp(dist), null, 2) + '\n'
}

/**
 * 计算“部署后”的文件集合：lib/ 取自 dist/，其余静态条目取自仓库根。
 * 不写盘，只返回 { path, abs | content } 列表。
 */
export function deploySet(repo, { dist = join(repo, 'dist') } = {}) {
  if (!existsSync(dist)) {
    throw new Error(`dist/ 不存在：${dist}（先运行 npm run build）`)
  }
  const pairs = []
  for (const name of readdirSync(dist).sort()) {
    const abs = join(dist, name)
    if (!statSync(abs).isFile()) continue
    pairs.push({ path: `lib/${name}`, abs })
  }
  pairs.push({ path: 'lib/client.js.sha', content: Buffer.from(clientStampJson(dist)) })
  for (const entry of STATIC_ENTRIES) {
    for (const path of listRuntimeFiles(repo, { entries: [entry] })) {
      pairs.push({ path, abs: join(repo, path) })
    }
  }
  return pairs
}

/** 比较两个指纹结果，输出新增/变更/删除的文件路径。 */
export function diffFileSets(before, after) {
  const a = new Map((before?.files ?? []).map(file => [file.path, file.sha256]))
  const b = new Map((after?.files ?? []).map(file => [file.path, file.sha256]))
  const added = []
  const removed = []
  const changed = []
  for (const [path, sha] of b) {
    if (!a.has(path)) added.push(path)
    else if (a.get(path) !== sha) changed.push(path)
  }
  for (const path of a.keys()) {
    if (!b.has(path)) removed.push(path)
  }
  return { added, removed, changed }
}

/** 人类可读的相对路径（用于日志）。 */
export function rel(root, abs) {
  return relative(root, abs) || '.'
}
