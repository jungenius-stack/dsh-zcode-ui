/**
 * 1.3 回归：gate:host 的打包原语必须取 dist/，不能取仓库 lib/。
 * 用两个不同标记分别写进 dist 与 lib，断言 tarball 内是 dist 标记。
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { packStaging } from '../scripts/pack-staging.mjs'

const REPO = dirname(dirname(fileURLToPath(import.meta.url)))

function write(path, content) {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, content)
}

test('pack-staging 取 dist 标记，不取仓库 lib 标记', () => {
  const repo = mkdtempSync(join(tmpdir(), 'dcu-gate-host-fixture-'))
  write(join(repo, 'dist', 'client.js'), 'export const marker = "DIST_ONLY_MARKER"\n')
  write(join(repo, 'dist', 'index.mjs'), 'export const index = 1\n')
  write(join(repo, 'lib', 'client.js'), 'export const marker = "LIB_STALE_MARKER"\n')
  write(join(repo, 'package.json'), JSON.stringify({ name: 'gate-host-fixture', version: '0.0.0', files: ['lib'] }, null, 2) + '\n')
  write(join(repo, 'README.md'), 'fixture\n')

  const outDir = mkdtempSync(join(tmpdir(), 'dcu-gate-host-out-'))
  const packed = packStaging({ repo, outDir })

  const inner = spawnSync('tar', ['-xOf', packed.tarball, 'package/lib/client.js'], { encoding: 'utf8' })
  assert.equal(inner.status, 0, inner.stderr)
  assert.match(inner.stdout, /DIST_ONLY_MARKER/)
  assert.doesNotMatch(inner.stdout, /LIB_STALE_MARKER/)

  const stamp = spawnSync('tar', ['-xOf', packed.tarball, 'package/lib/client.js.sha'], { encoding: 'utf8' })
  assert.equal(stamp.status, 0, stamp.stderr)
  assert.match(stamp.stdout, /"sha256"/)

  assert.equal(readFileSync(join(repo, 'lib', 'client.js'), 'utf8'), 'export const marker = "LIB_STALE_MARKER"\n', '打包不得改写仓库 lib/')
  assert.ok(existsSync(packed.tarball))
  rmSync(repo, { recursive: true, force: true })
  rmSync(outDir, { recursive: true, force: true })
})
