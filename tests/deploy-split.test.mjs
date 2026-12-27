/**
 * 1.2 拆分回归：sync:repo 只写 lib/，deploy 默认 dry-run、写入需审批、软链需显式迁移。
 * 覆盖：changedFiles 输出、两步回滚、manifest 写失败自动回滚、pack-staging CLI 直跑。
 * 全部在临时目录执行，不触碰仓库 lib/ 与活动 profile。
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import {
  existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync,
  readlinkSync, renameSync, rmSync, symlinkSync, writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'

const REPO = dirname(dirname(fileURLToPath(import.meta.url)))
const SYNC = join(REPO, 'scripts', 'sync-dist.mjs')
const DEPLOY = join(REPO, 'scripts', 'deploy.mjs')
const PACK = join(REPO, 'scripts', 'pack-staging.mjs')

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

test('deploy 默认 dry-run：输出四项、changedFiles 列表且不写盘', () => {
  const repo = makeRepo()
  const target = join(temp('target-parent'), 'dsh-zcode-ui')
  write(join(target, 'lib', 'client.js'), 'export const marker = "old"\n')
  write(join(target, 'package.json'), readFileSync(join(repo, 'package.json'), 'utf8'))

  const text = run(DEPLOY, ['--repo', repo, '--target', target])
  assert.equal(text.status, 0, text.stderr)
  assert.match(text.stdout, /变更文件：lib\/client\.js/)
  assert.match(text.stdout, /回滚两步/)

  const json = run(DEPLOY, ['--repo', repo, '--target', target, '--json'])
  assert.equal(json.status, 0, json.stderr)
  const report = JSON.parse(json.stdout)
  assert.equal(report.mode, 'dry-run')
  assert.equal(report.before.kind, 'directory')
  assert.match(report.after.sha256, /^[a-f0-9]{64}$/)
  assert.deepEqual(report.diff.changedFiles, ['lib/client.js'])
  assert.ok(Array.isArray(report.diff.addedFiles))
  assert.ok(Array.isArray(report.diff.removedFiles))
  assert.ok(report.rollback.includes('failed-<时间戳>'))
  assert.equal(readFileSync(join(target, 'lib', 'client.js'), 'utf8'), 'export const marker = "old"\n')
  rmSync(repo, { recursive: true, force: true })
})

test('deploy 拒绝位置参数（npm 吞参陷阱）与未知开关', () => {
  const positional = run(DEPLOY, ['user-approved-2026-12-03'])
  assert.equal(positional.status, 2)
  assert.match(positional.stderr, /位置参数/)
  assert.match(positional.stderr, /npm run deploy -- --apply/)

  const unknown = run(DEPLOY, ['--applyy'])
  assert.equal(unknown.status, 2)
  assert.match(unknown.stderr, /未知参数/)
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

/*
 * 2026-12-27：--keep N。此前每次部署都留一份完整副本和清单，从无上限（本机一度堆到 31 份 / 104MB）。
 * 默认不传 = 不清理，保持既有行为；传了才按时间戳保留最近 N 组。
 */
test('deploy --keep N：部署成功后只保留最近 N 组备份与清单；不带 --keep 不动旧备份', () => {
  const repo = makeRepo()
  const parent = temp('target-parent')
  const target = join(parent, 'dsh-zcode-ui')
  write(join(target, 'lib', 'client.js'), 'export const marker = "v0"\n')
  write(join(target, 'package.json'), '{}\n')
  const backups = () => readdirSync(parent).filter(name => name.startsWith('dsh-zcode-ui.bak-')).sort()
  const manifests = () => readdirSync(parent).filter(name => name.startsWith('dsh-zcode-ui.deploy-manifest-'))
  const deploy = (version, extra = []) => {
    write(join(repo, 'dist', 'client.js'), `export const marker = "${version}"\n`)
    return run(DEPLOY, ['--repo', repo, '--target', target, '--apply', '--approval', 'test-approval', ...extra])
  }

  for (const version of ['v1', 'v2']) assert.equal(deploy(version).status, 0)
  assert.equal(backups().length, 2, '不带 --keep 时两份备份都保留')
  assert.equal(manifests().length, 2)

  const pruned = deploy('v3', ['--keep', '1'])
  assert.equal(pruned.status, 0, pruned.stderr)
  assert.match(pruned.stdout, /--keep 1/)
  assert.equal(backups().length, 1, '--keep 1 后只剩最近一份备份')
  assert.equal(manifests().length, 1, '清单与备份同步清理')
  assert.equal(readFileSync(join(parent, backups()[0], 'lib', 'client.js'), 'utf8'), 'export const marker = "v2"\n', '留下的是上一轮（v2）')
  assert.equal(readFileSync(join(target, 'lib', 'client.js'), 'utf8'), 'export const marker = "v3"\n', '活动目录不受清理影响')

  const invalid = deploy('v4', ['--keep', 'abc'])
  assert.equal(invalid.status, 2)
  assert.match(invalid.stderr, /--keep/)
  assert.equal(readFileSync(join(target, 'lib', 'client.js'), 'utf8'), 'export const marker = "v3"\n', '非法 --keep 在写盘前就被拒绝')
  rmSync(repo, { recursive: true, force: true })
})

test('实体目录部署后：两步回滚恢复原目录，不产生嵌套备份', () => {
  const repo = makeRepo()
  const target = join(temp('target-parent'), 'dsh-zcode-ui')
  write(join(target, 'lib', 'client.js'), 'export const marker = "old"\n')
  write(join(target, 'package.json'), '{}\n')
  const result = run(DEPLOY, ['--repo', repo, '--target', target, '--apply', '--approval', 'test-approval'])
  assert.equal(result.status, 0, result.stderr)
  assert.equal(readFileSync(join(target, 'lib', 'client.js'), 'utf8'), 'export const marker = "new"\n')
  const backup = result.stdout.match(/^\s*备份：(.+)$/m)?.[1]?.trim()
  assert.ok(backup && existsSync(backup), '必须留下备份目录')

  // 按 DEPLOYMENT.md 的两步回滚执行
  const failed = `${target}.failed-test`
  renameSync(target, failed)
  renameSync(backup, target)

  assert.equal(lstatSync(target).isDirectory(), true)
  assert.equal(readFileSync(join(target, 'lib', 'client.js'), 'utf8'), 'export const marker = "old"\n')
  assert.ok(!existsSync(join(target, basename(backup))), '目标内不得多一层备份目录')
  rmSync(failed, { recursive: true, force: true })
  rmSync(repo, { recursive: true, force: true })
})

test('deploy 拒绝直接写软链；迁移后两步回滚恢复软链本身', () => {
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

  const linkBackup = migrated.stdout.match(/^\s*备份：(.+)$/m)?.[1]?.trim()
  const record = migrated.stdout.match(/^\s*软链记录：(.+)$/m)?.[1]?.trim()
  assert.ok(linkBackup && existsSync(linkBackup), '必须保留原软链')
  assert.ok(record && existsSync(record))
  assert.equal(readFileSync(record, 'utf8').trim(), linkTarget)

  // 两步回滚：移走实体目录，再把软链本体移回目标
  const failed = `${target}.failed-test`
  renameSync(target, failed)
  renameSync(linkBackup, target)

  assert.equal(lstatSync(target).isSymbolicLink(), true)
  assert.equal(readlinkSync(target), linkTarget)
  assert.ok(!existsSync(join(linkTarget, basename(linkBackup))), '软链目标内不得多一层备份')
  rmSync(failed, { recursive: true, force: true })
  rmSync(repo, { recursive: true, force: true })
})

test('manifest 写入失败：自动回滚到原目标并报告', () => {
  const repo = makeRepo()
  const parent = temp('target-parent')
  const target = join(parent, 'dsh-zcode-ui')
  write(join(target, 'lib', 'client.js'), 'export const marker = "old"\n')
  write(join(target, 'package.json'), '{}\n')
  const manifestDir = join(parent, 'manifest-is-a-directory')
  mkdirSync(manifestDir)

  const result = run(DEPLOY, [
    '--repo', repo, '--target', target, '--apply', '--approval', 'test-approval',
    '--manifest', manifestDir,
  ])
  assert.equal(result.status, 2)
  assert.match(result.stderr, /已回滚切换/)
  assert.equal(readFileSync(join(target, 'lib', 'client.js'), 'utf8'), 'export const marker = "old"\n')
  assert.ok(!existsSync(join(target, 'lib', 'index.mjs')), '新产物不得残留')
  rmSync(repo, { recursive: true, force: true })
})

test('pack-staging CLI 直跑：主分支执行并产出 tarball', () => {
  const repo = makeRepo()
  const out = temp('pack-out')
  const result = run(PACK, ['--repo', repo, '--out', out])
  assert.equal(result.status, 0, result.stderr)
  assert.match(result.stdout, /tarball:/)
  const tarballs = readdirSync(out).filter(name => name.endsWith('.tgz'))
  assert.equal(tarballs.length, 1)
  assert.ok(existsSync(join(out, tarballs[0])))
  rmSync(repo, { recursive: true, force: true })
})
