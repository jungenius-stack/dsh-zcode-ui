/**
 * 1.2 拆分回归：sync:repo 只写 lib/，deploy 默认 dry-run、写入需审批、软链需显式迁移。
 * 全部在临时目录执行，不触碰仓库 lib/ 与活动 profile。
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'

const REPO = dirname(dirname(fileURLToPath(import.meta.url)))
const SYNC = join(REPO, 'scripts', 'sync-dist.mjs')
const DEPLOY = join(REPO, 'scripts', 'deploy.mjs')

function temp(prefix) {
  return mkdtempSync(join(tmpdir(), `dcu-${prefix}-`))
}

function write(path, content) {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, content)
}

function makeRepo({ client = 'export const marker = "new"\n' } = {}) {
  const repo = temp('repo')
  write(join(repo, 'dist', 'client.js'), client)
  write(join(repo, 'dist', 'index.mjs'), 'export const index = 1\n')
  write(join(repo, 'lib', 'stale.txt'), 'old\n')
  write(join(repo, 'assets', 'logo.txt'), 'asset\n')
  write(join(repo, 'locale', 'zh.json'), '{}\n')
  write(join(repo, 'cordis.patch.yml'), 'insert: []\n')
  write(join(repo, 'README.md'), 'readme\n')
  write(join(repo, 'LICENSE'), 'license\n')
  write(join(repo, 'package.json'), JSON.stringify({ name: 'fixture', version: '0.0.0' }, null, 2) + '\n')
  return repo
}

function run(script, args) {
  return spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' })
}

test('sync-dist 只写仓库 lib/，保留未在 dist 中的文件', () => {
  const repo = makeRepo()
  const result = run(SYNC, ['--root', repo])
  assert.equal(result.status, 0, result.stderr)
  assert.equal(readFileSync(join(repo, 'lib', 'client.js'), 'utf8'), 'export const marker = "new"\n')
  assert.equal(readFileSync(join(repo, 'lib', 'stale.txt'), 'utf8'), 'old\n')
  assert.ok(existsSync(join(repo, 'lib', 'client.js.sha')))
  rmSync(repo, { recursive: true, force: true })
})

test('sync-dist 拒绝语法错误的 client.js', () => {
  const repo = makeRepo({ client: 'export const = broken\n' })
  const before = readFileSync(join(repo, 'lib', 'stale.txt'), 'utf8')
  const result = run(SYNC, ['--root', repo])
  assert.equal(result.status, 1)
  assert.match(result.stderr, /语法错误/)
  assert.equal(readFileSync(join(repo, 'lib', 'stale.txt'), 'utf8'), before)
  assert.ok(!existsSync(join(repo, 'lib', 'client.js')))
  rmSync(repo, { recursive: true, force: true })
})

test('deploy 默认 dry-run：输出四项且不写盘', () => {
  const repo = makeRepo()
  const target = join(temp('target-parent'), 'dsh-zcode-ui')
  const result = run(DEPLOY, ['--repo', repo, '--target', target, '--json'])
  assert.equal(result.status, 0, result.stderr)
  const report = JSON.parse(result.stdout)
  assert.equal(report.mode, 'dry-run')
  assert.equal(report.target, target)
  assert.equal(report.before.kind, 'missing')
  assert.match(report.after.sha256, /^[a-f0-9]{64}$/)
  assert.ok(report.rollback.length > 0)
  assert.ok(!existsSync(target), 'dry-run 不得创建目标')
  rmSync(repo, { recursive: true, force: true })
})

test('deploy apply 必须带审批记录', () => {
  const repo = makeRepo()
  const target = join(temp('target-parent'), 'dsh-zcode-ui')
  const result = run(DEPLOY, ['--repo', repo, '--target', target, '--apply'])
  assert.equal(result.status, 2)
  assert.match(result.stderr, /--approval/)
  assert.ok(!existsSync(target))
  rmSync(repo, { recursive: true, force: true })
})

test('deploy apply 到不存在目标：创建实体目录与清单', () => {
  const repo = makeRepo()
  const parent = temp('target-parent')
  const target = join(parent, 'dsh-zcode-ui')
  const result = run(DEPLOY, ['--repo', repo, '--target', target, '--apply', '--approval', 'test-approval'])
  assert.equal(result.status, 0, result.stderr)
  assert.ok(existsSync(join(target, 'lib', 'client.js')))
  assert.ok(existsSync(join(target, 'package.json')))
  assert.equal(lstatSync(target).isDirectory(), true)
  const manifests = readdirSync(parent).filter(name => name.startsWith('dsh-zcode-ui.deploy-manifest-'))
  assert.equal(manifests.length, 1, '必须写一份部署清单')
  const manifest = JSON.parse(readFileSync(join(parent, manifests[0]), 'utf8'))
  assert.equal(manifest.approval, 'test-approval')
  assert.match(manifest.deployed.sha256, /^[a-f0-9]{64}$/)
  rmSync(repo, { recursive: true, force: true })
})

test('deploy apply 到已有实体目录：保留备份并可还原', () => {
  const repo = makeRepo()
  const target = join(temp('target-parent'), 'dsh-zcode-ui')
  write(join(target, 'lib', 'client.js'), 'export const marker = "old"\n')
  write(join(target, 'package.json'), '{}\n')
  const result = run(DEPLOY, ['--repo', repo, '--target', target, '--apply', '--approval', 'test-approval'])
  assert.equal(result.status, 0, result.stderr)
  assert.equal(readFileSync(join(target, 'lib', 'client.js'), 'utf8'), 'export const marker = "new"\n')
  const backup = result.stdout.match(/^\s*备份：(.+)$/m)?.[1]?.trim()
  assert.ok(backup && existsSync(backup), '必须留下备份目录')
  assert.equal(readFileSync(join(backup, 'lib', 'client.js'), 'utf8'), 'export const marker = "old"\n')
  rmSync(repo, { recursive: true, force: true })
})

test('deploy 拒绝直接写软链，显式迁移后改为实体副本', () => {
  const repo = makeRepo()
  const linkTarget = temp('link-target')
  write(join(linkTarget, 'lib', 'client.js'), 'export const marker = "linked"\n')
  const parent = temp('target-parent')
  const target = join(parent, 'dsh-zcode-ui')
  symlinkSync(linkTarget, target, 'dir')

  const refused = run(DEPLOY, ['--repo', repo, '--target', target, '--apply', '--approval', 'test-approval'])
  assert.equal(refused.status, 2)
  assert.match(refused.stderr, /migrate-symlink/)
  assert.equal(lstatSync(target).isSymbolicLink(), true)

  const migrated = run(DEPLOY, ['--repo', repo, '--target', target, '--apply', '--approval', 'test-approval', '--migrate-symlink'])
  assert.equal(migrated.status, 0, migrated.stderr)
  assert.equal(lstatSync(target).isDirectory(), true)
  assert.equal(readFileSync(join(target, 'lib', 'client.js'), 'utf8'), 'export const marker = "new"\n')
  const record = migrated.stdout.match(/软链记录：(.+)/)?.[1]?.trim()
  assert.ok(record && existsSync(record))
  assert.equal(readFileSync(record, 'utf8').trim(), linkTarget)
  rmSync(repo, { recursive: true, force: true })
})
