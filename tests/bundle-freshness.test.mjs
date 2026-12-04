/**
 * A2 产物新鲜度语义回归：仓库硬校验，部署默认报告、--require 阻断。
 */
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { DEPLOY_DRIFT_MESSAGE, verifyBundleFreshness } from '../scripts/verify-bundle-freshness.mjs'

const REPO = dirname(dirname(fileURLToPath(import.meta.url)))

function fixture(t, { repoContent = 'bundle\n', deployContent = repoContent, recordedSha } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'dcu-freshness-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const repo = join(root, 'repo')
  const deployRoot = join(root, 'deploy')
  mkdirSync(join(repo, 'lib'), { recursive: true })
  mkdirSync(join(repo, 'dist'), { recursive: true })
  writeFileSync(join(repo, 'lib/client.js'), repoContent)
  writeFileSync(join(repo, 'dist/client.js'), repoContent)
  if (deployContent !== null) {
    mkdirSync(join(deployRoot, 'lib'), { recursive: true })
    writeFileSync(join(deployRoot, 'lib/client.js'), deployContent)
    const sha256 = recordedSha ?? createHash('sha256').update(deployContent).digest('hex')
    writeFileSync(join(deployRoot, 'lib/client.js.sha'), JSON.stringify({ sha256, builtAt: 'test' }))
  }
  return { repo, deployRoot }
}

test('dist/lib 不一致 → 红', (t) => {
  const { repo, deployRoot } = fixture(t)
  writeFileSync(join(repo, 'dist/client.js'), 'different\n')
  const result = verifyBundleFreshness({ repo, deployRoot })
  assert.equal(result.ok, false)
  assert.equal(result.status, 'FAIL')
  assert.ok(result.errors.some(error => error.includes('dist/client.js 与 lib/client.js 内容不同')))
})

test('部署位缺失 → NOT_APPLICABLE', (t) => {
  const { repo, deployRoot } = fixture(t, { deployContent: null })
  const result = verifyBundleFreshness({ repo, deployRoot })
  assert.equal(result.ok, true)
  assert.equal(result.status, 'NOT_APPLICABLE')
})

test('部署指纹不符，默认 → 0 并报告', (t) => {
  const { repo, deployRoot } = fixture(t, { recordedSha: '0'.repeat(64) })
  const result = verifyBundleFreshness({ repo, deployRoot })
  assert.equal(result.ok, true)
  assert.equal(result.status, 'PASS')
  assert.ok(result.warnings.some(warning => warning.includes(DEPLOY_DRIFT_MESSAGE)))
})

test('部署指纹不符，--require → 1', (t) => {
  const { repo, deployRoot } = fixture(t, { recordedSha: '0'.repeat(64) })
  const result = verifyBundleFreshness({ repo, deployRoot, requireDeployment: true })
  assert.equal(result.ok, false)
  assert.equal(result.status, 'FAIL')
})

test('仓库/部署 client.js 不同，默认 → 0 并报告', (t) => {
  const { repo, deployRoot } = fixture(t, { deployContent: 'old bundle\n' })
  const result = verifyBundleFreshness({ repo, deployRoot })
  assert.equal(result.ok, true)
  assert.ok(result.warnings.some(warning => warning.includes(DEPLOY_DRIFT_MESSAGE)))
})

test('仓库/部署 client.js 不同，--require → 1', (t) => {
  const { repo, deployRoot } = fixture(t, { deployContent: 'old bundle\n' })
  const result = verifyBundleFreshness({ repo, deployRoot, requireDeployment: true })
  assert.equal(result.ok, false)
})

test('仓库 dist/lib 一致且部署旧 → 默认通过', (t) => {
  const { repo, deployRoot } = fixture(t, { deployContent: 'old bundle\n' })
  const result = verifyBundleFreshness({ repo, deployRoot })
  assert.equal(result.ok, true)
  assert.equal(result.repoSynced, true)
  assert.equal(result.deploymentStatus, 'stale')
})

test('release lane 使用 --require，日常 gate 不使用', () => {
  const release = readFileSync(join(REPO, 'scripts/release-prepare.mjs'), 'utf8')
  const gate = readFileSync(join(REPO, 'scripts/gate.mjs'), 'utf8')
  assert.match(release, /verify-bundle-freshness\.mjs', '--require'/)
  assert.doesNotMatch(gate, /verify-bundle-freshness\.mjs', '--require'/)
})
