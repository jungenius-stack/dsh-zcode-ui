/**
 * 部署一致性断言（2026-10-27 新增；2026-12-03 阶段 1.4 改为复用包级 manifest）。
 *
 * 背景：`dsh-zcode-ui` 已从软链改为**实体目录**部署（软链假设实验）。
 * 这带来一个新风险：仓库 `lib/` 与部署目录变成**两份拷贝**，会漂移。
 *
 * 1.4 起不再只比 3 个 .js/.mjs，而是复用 scripts/lib/artifact-manifest.mjs
 * 的完整运行时清单（lib/*、assets、locale、cordis.patch.yml、package.json）。
 * 仓库路径由脚本自身位置推导，不再写死。
 *
 * 判定口径与包级 manifest 一致：
 *   - 默认仅报告漂移（1.4 先观察真实噪声，不挡日常 gate）；
 *   - 发布 lane 传 --require 才硬失败。
 * 软链形态天然同源，直接跳过。
 *
 * 用法: node scripts/verify-deploy-parity.mjs [--repo <path>] [--deploy <path>] [--require]
 */
import { existsSync, lstatSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { compareManifests, manifestFromDir } from './lib/artifact-manifest.mjs'

function argValue(name) {
  const index = process.argv.indexOf(name)
  return index >= 0 ? process.argv[index + 1] : undefined
}

const REPO = resolve(argValue('--repo') ?? join(dirname(fileURLToPath(import.meta.url)), '..'))
const DEPLOY_ROOT = resolve(
  argValue('--deploy')
  ?? process.env.DCU_DEPLOY_DIR
  ?? join(homedir(), '.dsh/profiles/desktop/node_modules/dsh-zcode-ui'),
)
const REQUIRE = process.argv.includes('--require')

if (!existsSync(DEPLOY_ROOT)) {
  // 2026-12-27：此前打印「跳过」却以 0 退出；gate 只认 NOT_APPLICABLE / SKIP 开头，于是把这条记成 PASS——
  // 干净检出 / CI 上没有部署位，这是一条假绿。按 NOT_APPLICABLE 输出并在允许清单登记，到期自动变 FAIL。
  console.log('NOT_APPLICABLE: 部署目录不存在（干净检出 / CI 无部署位），无从比对')
  process.exit(0)
}

// 软链形态天然一致，无需比对
let isSymlink = false
try { isSymlink = lstatSync(DEPLOY_ROOT).isSymbolicLink() } catch {}
if (isSymlink) {
  console.log('· 部署位是软链（已回滚），一致性与仓库同源，跳过逐字节比对')
  process.exit(0)
}

const repo = manifestFromDir('repo', REPO)
const deploy = manifestFromDir('deploy', DEPLOY_ROOT)
const diff = compareManifests(repo, deploy)

console.log(`仓库：${repo.count} 文件 · 聚合 SHA-256 ${repo.sha256}`)
console.log(`部署：${deploy.count} 文件 · 聚合 SHA-256 ${deploy.sha256}`)

if (diff.equal) {
  const note = diff.equivalent.length > 0
    ? `（${diff.equivalent.length} 个等价差异：仅 client.js.sha 的 builtAt）`
    : ''
  console.log(`✓ 部署一致性：${repo.count} 个运行时文件在仓库与部署实体目录一致${note}`)
  process.exit(0)
}

const detail = [
  ...diff.added.map(path => `部署位多出：${path}`),
  ...diff.removed.map(path => `部署位缺失：${path}`),
  ...diff.changed.map(path => `内容不同：${path}`),
]

if (REQUIRE) {
  console.error(`✗ 仓库与部署实体目录不一致（--require）：`)
  for (const line of detail) console.error(`  · ${line}`)
  console.error('  先跑 npm run deploy 做 dry-run，确认后加 --apply 与审批记录。')
  process.exit(1)
}

console.log('⚠ 仓库与部署实体目录不一致（默认仅报告；发布 lane 加 --require 硬失败）：')
for (const line of detail) console.log(`  · ${line}`)
console.log('  先跑 npm run deploy 做 dry-run，确认后加 --apply 与审批记录。')
process.exit(0)
