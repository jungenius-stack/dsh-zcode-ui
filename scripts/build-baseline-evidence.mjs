/**
 * 生成/核对已提交的基线证据（2026-12-03，阶段 1.5，B2）。
 *
 * 只做两件事：
 *   1) 把 baseline refs 引用到的 `analysis/*` 与 `zcode-*.json` 复制到
 *      `docs/baselines/evidence/2026-12-28/`（4.2.1 重定后；4.1.2 时为 2026-12-03）；
 *   2) 写 `evidence-manifest.json`：来源路径、SHA-256、字节数、角色、locator，
 *      外加 harvest 摘要（版本/asar/counts），供无 design-language/ 时校验。
 *
 * 不复制整个 harvest，也不改基线；基线更新后需显式重跑本脚本。
 *
 * 用法: node scripts/build-baseline-evidence.mjs [--check]
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { EVIDENCE_DIR, parseEvidenceRef, sha256 } from './lib/zcode-baseline.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const BASELINE_PATH = 'docs/baselines/zcode-4.2.1.json'
const LIVE_ROOT = 'zcode-lab/live-2026-12-28'
const CHECK = process.argv.includes('--check')

const baseline = JSON.parse(readFileSync(join(ROOT, BASELINE_PATH), 'utf8'))
const harvestManifestPath = join(ROOT, baseline.harvest, 'manifest.json')
if (!existsSync(harvestManifestPath)) {
  console.error(`✗ 缺少 harvest manifest：${relative(ROOT, harvestManifestPath)}（先完成 ZCode 采集）`)
  process.exit(1)
}
const harvest = JSON.parse(readFileSync(harvestManifestPath, 'utf8'))

const files = new Map()
for (const [category, roles] of Object.entries(baseline.roles ?? {})) {
  for (const [name, role] of Object.entries(roles ?? {})) {
    const id = `${category}.${name}`
    for (const ref of role.evidence?.refs ?? []) {
      const parsed = parseEvidenceRef(ref)
      let kind
      let sourcePath
      if (parsed.path.startsWith('analysis/')) {
        kind = 'analysis'
        sourcePath = join(baseline.harvest, parsed.path)
      } else if (/^zcode-.*\.json$/.test(parsed.path)) {
        kind = 'live'
        sourcePath = join(LIVE_ROOT, parsed.path)
      } else {
        continue
      }
      const key = `${kind}/${parsed.path.split('/').pop()}`
      if (!files.has(key)) {
        files.set(key, { key, kind, sourcePath, roles: new Set(), locators: new Set() })
      }
      files.get(key).roles.add(id)
      if (parsed.locator) files.get(key).locators.add(parsed.locator)
    }
  }
}

const evidenceRoot = join(ROOT, EVIDENCE_DIR)
const problems = []
const entries = []

for (const file of [...files.values()].sort((a, b) => a.key.localeCompare(b.key))) {
  const sourceAbs = join(ROOT, file.sourcePath)
  if (!existsSync(sourceAbs)) {
    problems.push(`原始证据不存在：${file.sourcePath}`)
    continue
  }
  const buffer = readFileSync(sourceAbs)
  const digest = sha256(buffer)
  const committedPath = file.key
  const targetAbs = join(evidenceRoot, committedPath)

  if (CHECK) {
    if (!existsSync(targetAbs)) problems.push(`已提交证据缺失：${committedPath}`)
    else if (sha256(readFileSync(targetAbs)) !== digest) problems.push(`已提交证据与源不一致：${committedPath}`)
  }

  entries.push({
    id: file.key,
    committedPath,
    sourcePath: file.sourcePath.split('\\').join('/'),
    sha256: digest,
    bytes: buffer.length,
    roles: [...file.roles].sort(),
    locators: [...file.locators].sort(),
  })
}

if (CHECK) {
  const manifestPath = join(evidenceRoot, 'evidence-manifest.json')
  if (!existsSync(manifestPath)) problems.push('已提交证据清单缺失')
  else {
    const committed = JSON.parse(readFileSync(manifestPath, 'utf8'))
    const committedIds = new Set((committed.files ?? []).map(entry => entry.committedPath))
    for (const entry of entries) if (!committedIds.has(entry.committedPath)) problems.push(`证据清单缺少条目：${entry.committedPath}`)
    for (const id of committedIds) if (!entries.some(entry => entry.committedPath === id)) problems.push(`证据清单多出条目：${id}`)
  }
  if (problems.length > 0) {
    console.error('✗ 已提交证据与基线 refs 不一致：')
    for (const problem of problems) console.error(`  · ${problem}`)
    process.exit(1)
  }
  console.log(`✓ 已提交证据与基线一致：${entries.length} 个文件 / ${baseline.verifiedOn}`)
  process.exit(0)
}

// 清掉旧目录，避免基线删掉 refs 后残留过期证据。
rmSync(evidenceRoot, { recursive: true, force: true })
for (const entry of entries) {
  const sourceAbs = join(ROOT, entry.sourcePath)
  const targetAbs = join(evidenceRoot, entry.committedPath)
  mkdirSync(dirname(targetAbs), { recursive: true })
  copyFileSync(sourceAbs, targetAbs)
}

const evidenceManifest = {
  schemaVersion: 1,
  capturedAt: harvest.capturedAt,
  approvedBaseline: BASELINE_PATH,
  policy: '只收录 baseline refs 引用的完整证据文件（保留 path:line 与 §locator 可复核）；不提交 design-language/ 全量采集。',
  sourceRoots: {
    analysis: `${baseline.harvest}/analysis`,
    live: LIVE_ROOT,
  },
  harvest: {
    version: harvest.version,
    asarSha: harvest.asar.sha256,
    capturedAt: harvest.capturedAt,
    counts: harvest.counts,
  },
  roles: [...new Set(entries.flatMap(entry => entry.roles))].sort(),
  files: entries,
}
writeFileSync(join(evidenceRoot, 'evidence-manifest.json'), JSON.stringify(evidenceManifest, null, 2) + '\n')

const bytes = entries.reduce((sum, entry) => sum + entry.bytes, 0)
console.log(`✓ 已写入 ${entries.length} 个证据文件（${(bytes / 1024 / 1024).toFixed(2)} MB）到 ${EVIDENCE_DIR}`)
console.log(`  roles=${new Set(entries.flatMap(entry => entry.roles)).size} / locators=${new Set(entries.flatMap(entry => entry.locators)).size}`)
