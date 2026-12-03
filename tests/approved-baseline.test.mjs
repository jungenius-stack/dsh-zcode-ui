/**
 * 1.6 回归：批准基线与本机观测分离。
 *
 * 覆盖：
 *   - docs/baseline.json 只含批准事实，不含本机 asar 观测；
 *   - 批准基线/证据清单被改但无批准记录 → 必红；
 *   - --observe 只写观测，不改批准基线；
 *   - 观测文件变化不影响 computeBaseline；
 *   - 无 ZCode / 不同 ZCode 下 docs-baseline 结果稳定；
 *   - 哨兵无 ZCode → NOT_APPLICABLE；批准 vs 观测变化 → 需人工裁决。
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { computeBaseline } from '../scripts/baseline.mjs'
import { APPROVALS_DIR, loadApprovedFacts } from '../scripts/lib/approved-baseline.mjs'
import { compareApprovedSnapshot } from '../scripts/verify-asar-freshness.mjs'

const REPO = dirname(dirname(fileURLToPath(import.meta.url)))
const BASELINE = 'docs/baselines/zcode-4.1.2.json'
const EVIDENCE = 'docs/baselines/evidence/2026-12-03/evidence-manifest.json'

function makeApprovalRoot() {
  const root = mkdtempSync(join(tmpdir(), 'dcu-approval-'))
  mkdirSync(dirname(join(root, APPROVALS_DIR)), { recursive: true })
  cpSync(join(REPO, APPROVALS_DIR), join(root, APPROVALS_DIR), { recursive: true })
  mkdirSync(dirname(join(root, BASELINE)), { recursive: true })
  cpSync(join(REPO, BASELINE), join(root, BASELINE))
  mkdirSync(dirname(join(root, EVIDENCE)), { recursive: true })
  cpSync(join(REPO, EVIDENCE), join(root, EVIDENCE))
  return root
}

test('docs/baseline.json 只含批准事实，不含本机 asar 观测', () => {
  const committed = JSON.parse(readFileSync(join(REPO, 'docs/baseline.json'), 'utf8'))
  assert.equal(committed.structure.zcodeAsarStyles, undefined, '批准基线不得写入本机 styles 观测')
  assert.equal(committed.approved.version, '4.1.2')
  assert.match(committed.approved.asarSha, /^[0-9a-f]{64}$/)
  assert.match(committed.approved.evidence.manifestSha256, /^[0-9a-f]{64}$/)
  assert.ok(Array.isArray(committed.approved.asarStyles) && committed.approved.asarStyles.length > 0)

  const live = computeBaseline()
  assert.equal(live.structure.zcodeAsarStyles, undefined)
  assert.equal(live.approved.asarSha, committed.approved.asarSha)
})

test('批准基线被改但无批准记录 → 必红', () => {
  const root = makeApprovalRoot()
  const baselinePath = join(root, BASELINE)
  const original = readFileSync(baselinePath, 'utf8')
  const tampered = original.replace('"verifiedOn": "2026-12-02"', '"verifiedOn": "2026-12-03"')
  assert.notEqual(tampered, original, '夹具必须真的改到批准基线')
  writeFileSync(baselinePath, tampered)
  assert.throws(() => loadApprovedFacts(root), /批准基线被改但无批准记录/)
  rmSync(root, { recursive: true, force: true })
})

test('证据清单被改但无批准记录 → 必红', () => {
  const root = makeApprovalRoot()
  const evidencePath = join(root, EVIDENCE)
  const original = readFileSync(evidencePath, 'utf8')
  const tampered = original.replace('"schemaVersion": 1', '"schemaVersion": 2')
  assert.notEqual(tampered, original, '夹具必须真的改到证据清单')
  writeFileSync(evidencePath, tampered)
  assert.throws(() => loadApprovedFacts(root), /证据清单被改但无批准记录/)
  rmSync(root, { recursive: true, force: true })
})

test('--observe 只写观测，不修改批准基线', () => {
  const baselinePath = join(REPO, 'docs/baseline.json')
  const before = readFileSync(baselinePath)
  const result = spawnSync(process.execPath, ['--import', 'tsx', 'scripts/baseline.mjs', '--observe'], {
    cwd: REPO,
    encoding: 'utf8',
    env: { ...process.env, DCU_ZCODE_ASAR: '/nonexistent/zcode.asar' },
  })
  assert.equal(result.status, 0, result.stderr)
  assert.match(result.stdout, /NOT_APPLICABLE/)
  assert.equal(readFileSync(baselinePath).equals(before), true, '观测模式不得改写批准基线')

  const date = new Date().toISOString().slice(0, 10)
  rmSync(join(REPO, 'docs/baselines/observations', `${date}.json`), { force: true })
})

test('观测文件变化不影响 computeBaseline', () => {
  const dir = join(REPO, 'docs/baselines/observations')
  mkdirSync(dir, { recursive: true })
  const file = join(dir, '2099-01-01.json')
  const before = JSON.stringify(computeBaseline())
  writeFileSync(file, JSON.stringify({ status: 'OBSERVED', asarSha256: 'f'.repeat(64) }))
  const after = JSON.stringify(computeBaseline())
  assert.equal(after, before, '观测文件不得进入批准基线')
  rmSync(file, { force: true })
})

test('无 ZCode / 不同 ZCode 下 docs-baseline 结果稳定', () => {
  const envs = [
    process.env.DCU_ZCODE_ASAR ?? '/Applications/ZCode.app/Contents/Resources/app.asar',
    '/etc/hosts',
    '/nonexistent/zcode.asar',
  ]
  const outputs = envs.map(asarPath => {
    const result = spawnSync(process.execPath, ['--import', 'tsx', 'tests/docs-baseline.assert.ts'], {
      cwd: REPO,
      encoding: 'utf8',
      env: { ...process.env, DCU_ZCODE_ASAR: asarPath },
    })
    assert.equal(result.status, 0, `${asarPath}: ${result.stderr}`)
    return result.stdout.trim()
  })
  assert.equal(new Set(outputs).size, 1, '批准基线断言不应随本机 asar 变化')
})

test('无 ZCode 时哨兵标记 NOT_APPLICABLE', () => {
  const result = spawnSync(process.execPath, ['scripts/verify-asar-freshness.mjs'], {
    cwd: REPO,
    encoding: 'utf8',
    env: { ...process.env, DCU_ZCODE_ASAR: '/nonexistent/zcode.asar' },
  })
  assert.equal(result.status, 0, result.stderr)
  assert.match(result.stdout, /^NOT_APPLICABLE\b/m)
})

test('批准 vs 观测比较：一致通过，变化明确标记需人工裁决', () => {
  const facts = loadApprovedFacts(REPO)
  const same = compareApprovedSnapshot(facts, { asarSha256: facts.asarSha, styles: facts.asarStyles })
  assert.equal(same.ok, true)

  const changed = compareApprovedSnapshot(facts, {
    asarSha256: 'f'.repeat(64),
    styles: [{ path: '/out/renderer/assets/styles-XXXXXXXX.css', size: 1, sha256: 'e'.repeat(64) }],
  })
  assert.equal(changed.ok, false)
  assert.ok(changed.changes.some(line => line.includes('asar SHA')))
  assert.ok(changed.changes.some(line => line.includes('styles 指纹')))
})
