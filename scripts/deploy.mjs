/**
 * 显式部署：把当前构建产物写入 DSH profile 的插件目录。
 *
 * 默认 dry-run（只读）：输出目标路径、旧指纹、新指纹、回滚方式。
 * 真实写入必须同时满足：
 *   --apply --approval <审批记录> [--migrate-symlink]
 *
 * A2 迁移（2026-12-03 用户裁决）：
 *   - 活动部署位应从“指向仓库的软链”改为“实体副本”；
 *   - 目标是软链时，本脚本拒绝写入，除非显式 --migrate-symlink；
 *   - 迁移本身是一次部署，必须先 dry-run 并经用户批准。
 *
 * 用法:
 *   node scripts/deploy.mjs [--profile desktop] [--target <path>] [--repo <path>] [--json]
 *   node scripts/deploy.mjs --apply --approval <记录> [--migrate-symlink] [--keep <n>]
 *
 * --keep <n>（2026-12-27）：部署成功后只保留最近 n 份备份（.bak-* / .symlink-* 及其 .txt 记录）
 * 与部署清单，更早的删除。不传 = 不清理（此前每次部署都留一份完整副本，从无上限）。
 */
import { cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readlinkSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { DEPLOY_ENTRIES, deploySet, diffFileSets, hashPairs, hashRuntime } from './lib/runtime-files.mjs'

const REPO_DEFAULT = join(dirname(fileURLToPath(import.meta.url)), '..')

function arg(name) {
  const i = process.argv.indexOf(name)
  return i >= 0 ? process.argv[i + 1] : undefined
}
function flag(name) {
  return process.argv.includes(name)
}
function fail(message) {
  console.error(`✗ ${message}`)
  process.exit(2)
}

// 参数守卫：拒绝未知位置参数与未知开关。
// 动机：`npm run deploy --apply ...` 会被 npm 吞掉 `--apply`，脚本只收到一个位置参数，
// 曾经静默跑成 dry-run 并以 0 退出。出现位置参数必须直接失败。
const VALUE_FLAGS = new Set(['--profile', '--target', '--repo', '--approval', '--manifest', '--keep'])
const BOOL_FLAGS = new Set(['--apply', '--migrate-symlink', '--json'])
const positionals = []
for (let i = 2; i < process.argv.length; i += 1) {
  const token = process.argv[i]
  if (VALUE_FLAGS.has(token)) {
    i += 1
    continue
  }
  if (BOOL_FLAGS.has(token)) continue
  if (token.startsWith('--')) {
    fail(`未知参数：${token}（可用：${[...BOOL_FLAGS, ...VALUE_FLAGS].join(' ')}）`)
  }
  positionals.push(token)
}
if (positionals.length > 0) {
  fail(`检测到位置参数：${positionals.join(' ')}。npm 传参必须写成 \`npm run deploy -- --apply ...\`；直接写 \`npm run deploy --apply\` 会被 npm 吞掉，只会跑 dry-run。`)
}

const REPO = resolve(arg('--repo') ?? REPO_DEFAULT)
const PROFILE = arg('--profile') ?? 'desktop'
const TARGET = resolve(arg('--target') ?? join(homedir(), '.dsh/profiles', PROFILE, 'node_modules/dsh-zcode-ui'))
const APPLY = flag('--apply')
const APPROVAL = arg('--approval')
const MIGRATE_SYMLINK = flag('--migrate-symlink')
const JSON_OUT = flag('--json')
const KEEP_RAW = arg('--keep')
const KEEP = KEEP_RAW === undefined ? null : Number(KEEP_RAW)
if (KEEP !== null && (!Number.isInteger(KEEP) || KEEP < 0)) fail('--keep 需要一个非负整数：保留最近几份备份，其余在部署成功后删除')

function lstatSafe(path) {
  try {
    return lstatSync(path)
  } catch (error) {
    if (error.code === 'ENOENT') return null
    throw error
  }
}

function inspect(target) {
  const st = lstatSafe(target)
  if (!st) return { kind: 'missing', fingerprint: null }
  if (st.isSymbolicLink()) {
    const link = readlinkSync(target)
    try {
      const real = realpathSync(target)
      return { kind: 'symlink', link, real, fingerprint: hashRuntime(real, { entries: DEPLOY_ENTRIES }) }
    } catch {
      return { kind: 'symlink', link, real: null, fingerprint: null }
    }
  }
  if (st.isDirectory()) {
    return { kind: 'directory', fingerprint: hashRuntime(target, { entries: DEPLOY_ENTRIES }) }
  }
  return { kind: 'file', fingerprint: null }
}

function rollbackPlan(before) {
  if (before.kind === 'symlink') {
    return `回滚两步：1) mv ${TARGET} ${TARGET}.failed-<时间戳>；2) mv ${TARGET}.symlink-<时间戳> ${TARGET}（保留 .txt 记录原指向）`
  }
  if (before.kind === 'directory' || before.kind === 'file') {
    return `回滚两步：1) mv ${TARGET} ${TARGET}.failed-<时间戳>；2) mv ${TARGET}.bak-<时间戳> ${TARGET}`
  }
  return `目标原本不存在：rm -rf ${TARGET}`
}

const BACKUP_STAMP = /(^bak-|^symlink-)(\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-\d{3}Z)(\.txt)?$/

/**
 * --keep N：按时间戳把备份与清单配对，保留最近 N 组，其余删除。
 * 只认 TARGET 同目录下、以「<TARGET 名>.bak-<时间戳>」「.symlink-<时间戳>[.txt]」「.deploy-manifest-<时间戳>.json」
 * 命名的邻居；TARGET 本身与其它文件一概不碰。时间戳定宽，字典序即时间序。
 */
function pruneBackups(keep) {
  const parent = dirname(TARGET)
  const base = basename(TARGET)
  const groups = new Map()
  for (const name of readdirSync(parent)) {
    if (!name.startsWith(`${base}.`)) continue
    const suffix = name.slice(base.length + 1)
    const backup = BACKUP_STAMP.exec(suffix)
    const manifest = /^deploy-manifest-(\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-\d{3}Z)\.json$/.exec(suffix)
    const stamp = backup?.[2] ?? manifest?.[1]
    if (stamp === undefined || stamp === null) continue
    groups.set(stamp, [...(groups.get(stamp) ?? []), join(parent, name)])
  }
  const ordered = [...groups.entries()].sort(([left], [right]) => right.localeCompare(left))
  const removed = []
  for (const [, paths] of ordered.slice(keep)) {
    for (const path of paths) {
      rmSync(path, { recursive: true, force: true })
      removed.push(path)
    }
  }
  return removed
}

function copyPairs(pairs, staging) {
  for (const { path, abs, content } of pairs) {
    const dst = join(staging, path)
    mkdirSync(dirname(dst), { recursive: true })
    if (content) writeFileSync(dst, content)
    else cpSync(abs, dst)
  }
}

let next
try {
  next = hashPairs(deploySet(REPO))
} catch (error) {
  fail(error.message)
}

const before = inspect(TARGET)
const diff = diffFileSets(before.fingerprint, next)
const report = {
  mode: APPLY ? 'apply' : 'dry-run',
  profile: PROFILE,
  target: TARGET,
  before: {
    kind: before.kind,
    link: before.link ?? null,
    real: before.real ?? null,
    sha256: before.fingerprint?.sha256 ?? null,
    count: before.fingerprint?.count ?? 0,
  },
  after: { sha256: next.sha256, count: next.count },
  diff: {
    added: diff.added.length,
    changed: diff.changed.length,
    removed: diff.removed.length,
    addedFiles: diff.added,
    changedFiles: diff.changed,
    removedFiles: diff.removed,
  },
  rollback: rollbackPlan(before),
}

if (JSON_OUT) {
  console.log(JSON.stringify(report, null, 2))
} else {
  console.log('部署 dry-run' + (APPLY ? '（apply）' : ''))
  console.log(`  目标路径：${TARGET}`)
  console.log(`  当前形态：${before.kind}${before.kind === 'symlink' ? ` -> ${before.link}` : ''}`)
  console.log(`  旧指纹：${before.fingerprint ? `sha256:${before.fingerprint.sha256.slice(0, 16)}…（${before.fingerprint.count} 文件）` : '（无）'}`)
  console.log(`  新指纹：sha256:${next.sha256.slice(0, 16)}…（${next.count} 文件）`)
  console.log(`  文件差异：+${diff.added.length} ~${diff.changed.length} -${diff.removed.length}`)
  console.log(`  变更文件：${diff.changed.length ? diff.changed.join(', ') : '（无）'}`)
  if (diff.added.length) console.log(`  新增文件：${diff.added.join(', ')}`)
  if (diff.removed.length) console.log(`  删除文件：${diff.removed.join(', ')}`)
  console.log(`  回滚方式：${report.rollback}`)
  if (before.kind === 'symlink') {
    console.log('  ⚠ 目标是软链：写入 lib/ 会经软链直达活动 profile。迁移为实体副本需 --migrate-symlink 且用户批准。')
  }
}

if (!APPLY) {
  process.exit(0)
}

if (!APPROVAL) fail('--apply 需要 --approval <审批记录>（例如工单号或用户批准时间）')
if (before.kind === 'symlink' && !MIGRATE_SYMLINK) {
  fail('目标是软链；迁移为实体副本需显式 --migrate-symlink，且必须先获用户批准')
}

const stamp = new Date().toISOString().replace(/[:.]/g, '-')
const parent = dirname(TARGET)
mkdirSync(parent, { recursive: true })
const staging = mkdtempSync(join(parent, '.dcu-deploy-'))
try {
  copyPairs(deploySet(REPO), staging)
} catch (error) {
  rmSync(staging, { recursive: true, force: true })
  fail(`组装 staging 失败：${error.message}`)
}

let backupPath = null
let symlinkRecord = null
if (before.kind === 'symlink') {
  // 保留软链本体（可 rename），另写一份纯文本记录，便于人工回滚。
  backupPath = `${TARGET}.symlink-${stamp}`
  symlinkRecord = `${backupPath}.txt`
  writeFileSync(symlinkRecord, `${before.link}\n`)
  renameSync(TARGET, backupPath)
} else if (before.kind === 'directory') {
  backupPath = `${TARGET}.bak-${stamp}`
  renameSync(TARGET, backupPath)
} else if (before.kind === 'file') {
  backupPath = `${TARGET}.bak-${stamp}`
  renameSync(TARGET, backupPath)
}

try {
  renameSync(staging, TARGET)
} catch (error) {
  if (backupPath) renameSync(backupPath, TARGET)
  rmSync(staging, { recursive: true, force: true })
  fail(`切换失败，已回滚原目标：${error.message}`)
}

const manifestPath = arg('--manifest')
  ? resolve(arg('--manifest'))
  : `${TARGET}.deploy-manifest-${stamp}.json`

try {
  writeFileSync(manifestPath, JSON.stringify({
    schemaVersion: 1,
    deployedAt: new Date().toISOString(),
    approval: APPROVAL,
    profile: PROFILE,
    target: TARGET,
    previous: report.before,
    deployed: report.after,
    backupPath,
    symlinkRecord,
    rollback: report.rollback,
  }, null, 2) + '\n')
} catch (error) {
  const failedPath = `${TARGET}.failed-${stamp}`
  try {
    renameSync(TARGET, failedPath)
    if (backupPath) renameSync(backupPath, TARGET)
    rmSync(failedPath, { recursive: true, force: true })
  } catch (rollbackError) {
    fail(`清单写入失败，且自动回滚失败：${error.message}；回滚错误：${rollbackError.message}；新产物保留在 ${failedPath}`)
  }
  fail(`清单写入失败，已回滚切换（目标已恢复原状）：${error.message}`)
}

console.log(`✓ 已部署 ${next.count} 个文件到 ${TARGET}`)
console.log(`  部署指纹 sha256:${next.sha256.slice(0, 16)}…`)
console.log(`  审批记录：${APPROVAL}`)
if (symlinkRecord) console.log(`  软链记录：${symlinkRecord}`)
if (backupPath) console.log(`  备份：${backupPath}`)
console.log(`  清单：${manifestPath}`)
if (KEEP !== null) {
  // 清理失败不算部署失败：新产物已就位、回滚备份也在。只报告，让人来看。
  try {
    const removed = pruneBackups(KEEP)
    console.log(`  旧备份清理（--keep ${KEEP}）：删除 ${removed.length} 项`)
    for (const path of removed) console.log(`    - ${path}`)
  } catch (error) {
    console.log(`  ⚠ 旧备份清理失败（--keep ${KEEP}）：${error.message}；备份原样保留，请手动处理`)
  }
}
