/**
 * 1.4 回归：包级产物 manifest。
 *
 * 覆盖：
 *   - dist / 仓库 / 部署位 / tarball 四个位置的 manifest 口径；
 *   - 逐文件篡改（manifest 里的每一个运行时文件）都必须被发现；
 *   - lib/client.js.sha 仅 builtAt 变化不算漂移，sha256 变化算；
 *   - CLI 的判定规则：dist↔仓库失败、tarball↔dist 失败、仓库↔部署默认报告、
 *     --require 硬失败；
 *   - verify-deploy-parity 复用 manifest、支持 --require，且不写死仓库路径。
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import {
  STAMP_PATH,
  compareManifests,
  manifestFromDir,
  manifestFromDist,
  manifestFromTarball,
} from '../scripts/lib/artifact-manifest.mjs'
import { clientStampJson } from '../scripts/lib/runtime-files.mjs'
import { packStaging } from '../scripts/pack-staging.mjs'

const REPO = dirname(dirname(fileURLToPath(import.meta.url)))

function write(path, content) {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, content)
}

function tempDir(prefix) {
  return mkdtempSync(join(tmpdir(), prefix))
}

function cloneDir(src) {
  const dst = join(tempDir('dcu-manifest-copy-'), 'repo')
  cpSync(src, dst, { recursive: true })
  return dst
}

function removeTree(path) {
  rmSync(dirname(path), { recursive: true, force: true })
}

function makeFixture() {
  const repo = join(tempDir('dcu-manifest-fixture-'), 'repo')
  mkdirSync(repo, { recursive: true })

  write(join(repo, 'dist', 'client.js'), 'export const client = "CLIENT_A"\n')
  write(join(repo, 'dist', 'index.mjs'), 'export const index = "INDEX_A"\n')
  write(join(repo, 'dist', 'index.d.mts'), 'export declare const index: string\n')
  write(join(repo, 'dist', 'session-title-plugin.mjs'), 'export const title = "TITLE_A"\n')

  // 已执行 sync:repo 的仓库 lib/
  cpSync(join(repo, 'dist'), join(repo, 'lib'), { recursive: true })
  write(join(repo, 'lib', 'client.js.sha'), clientStampJson(join(repo, 'dist')))

  write(join(repo, 'assets', 'icon.png'), 'PNG-A')
  write(join(repo, 'assets', 'screenshots', 'collapsed.png'), 'PNG-B')
  write(join(repo, 'locale', 'en.json'), '{"hello":"Hello"}\n')
  write(join(repo, 'locale', 'zh.json'), '{"hello":"你好"}\n')
  write(join(repo, 'cordis.patch.yml'), 'patch: A\n')
  write(join(repo, 'README.md'), '# fixture A\n')
  write(join(repo, 'LICENSE'), 'Apache-2.0 A\n')
  write(join(repo, 'package.json'), JSON.stringify({
    name: 'artifact-manifest-fixture',
    version: '0.0.0',
    files: ['lib', 'assets', 'locale', 'cordis.patch.yml', 'README.md', 'LICENSE'],
  }, null, 2) + '\n')
  return repo
}

function packFixture(repo) {
  const outDir = tempDir('dcu-manifest-out-')
  return packStaging({ repo, outDir })
}

function runScript(script, args) {
  const result = spawnSync(process.execPath, [join(REPO, 'scripts', script), ...args], { encoding: 'utf8' })
  let json
  try { json = JSON.parse(result.stdout) } catch { json = null }
  return { status: result.status, stdout: result.stdout, stderr: result.stderr, json }
}

test('dist manifest 与已同步仓库一致：文件数、聚合 SHA、逐文件 SHA 齐全', () => {
  const repo = makeFixture()
  const dist = manifestFromDist('dist', repo)
  const synced = manifestFromDir('repo', repo)

  assert.equal(dist.count, 13)
  assert.equal(synced.count, 13)
  assert.equal(dist.sha256, synced.sha256)
  assert.equal(compareManifests(synced, dist).equal, true)

  for (const file of dist.files) {
    assert.match(file.sha256, /^[0-9a-f]{64}$/)
    assert.equal(typeof file.bytes, 'number')
    assert.equal(file.path.startsWith('/'), false)
  }
  const paths = dist.files.map(file => file.path)
  for (const required of ['lib/client.js', STAMP_PATH, 'assets/icon.png', 'locale/en.json', 'cordis.patch.yml', 'package.json']) {
    assert.ok(paths.includes(required), `manifest 必须覆盖 ${required}`)
  }
  removeTree(repo)
})

test('tarball 内 package/ 与 dist 一致', () => {
  const repo = makeFixture()
  const packed = packFixture(repo)
  const dist = manifestFromDist('dist', repo)
  const tar = manifestFromTarball('tarball', packed.tarball)

  assert.equal(tar.count, dist.count)
  assert.equal(tar.sha256, dist.sha256)
  assert.equal(compareManifests(dist, tar).equal, true)
  removeTree(repo)
})

/**
 * 篡改某个位置里的单个文件。lib/client.js.sha 改 sha256 字段（改 builtAt
 * 属于已登记的等价差异，不算篡改）。
 */
function tamper(path) {
  if (path.endsWith(STAMP_PATH)) {
    const stamp = JSON.parse(readFileSync(path, 'utf8'))
    stamp.sha256 = '0'.repeat(64)
    writeFileSync(path, JSON.stringify(stamp, null, 2) + '\n')
    return
  }
  writeFileSync(path, `${readFileSync(path, 'utf8')}tampered\n`)
}

test('篡改仓库 lib/ 的每个文件都会被 dist↔仓库比较发现', () => {
  const repo = makeFixture()
  const dist = manifestFromDist('dist', repo)

  // 静态条目（assets/locale/package.json 等）在 dist 期望值里也取自仓库根，
  // 两边同源、不可能产生差异；它们由部署位与 tarball 两条比较覆盖（见下）。
  for (const file of dist.files.filter(entry => entry.path.startsWith('lib/'))) {
    const copy = cloneDir(repo)
    tamper(join(copy, file.path))

    const diff = compareManifests(manifestFromDir('repo', copy), manifestFromDist('dist', copy))
    assert.equal(diff.equal, false, `篡改 ${file.path} 后必须被发现`)
    assert.ok(diff.changed.includes(file.path), `${file.path} 应落在 changed：${JSON.stringify(diff)}`)
    removeTree(copy)
  }
  removeTree(repo)
})

test('篡改 dist 的每个产物文件都会被 dist↔仓库比较发现', () => {
  const repo = makeFixture()
  const dist = manifestFromDist('dist', repo)

  for (const file of dist.files.filter(entry => entry.path.startsWith('lib/') && entry.path !== STAMP_PATH)) {
    const copy = cloneDir(repo)
    const abs = join(copy, 'dist', file.path.slice('lib/'.length))
    writeFileSync(abs, `${readFileSync(abs, 'utf8')}tampered\n`)

    const diff = compareManifests(manifestFromDir('repo', copy), manifestFromDist('dist', copy))
    assert.equal(diff.equal, false, `篡改 dist/${file.path.slice('lib/'.length)} 后必须被发现`)
    assert.ok(diff.changed.includes(file.path), `${file.path} 应落在 changed：${JSON.stringify(diff)}`)
    removeTree(copy)
  }
  removeTree(repo)
})

test('篡改部署位的每个运行时文件都会被仓库↔部署比较发现', () => {
  const repo = makeFixture()
  const repoManifest = manifestFromDir('repo', repo)

  for (const file of repoManifest.files) {
    const deploy = cloneDir(repo)
    tamper(join(deploy, file.path))

    const diff = compareManifests(repoManifest, manifestFromDir('deploy', deploy))
    assert.equal(diff.equal, false, `篡改部署位的 ${file.path} 后必须被发现`)
    assert.ok(diff.changed.includes(file.path), `${file.path} 应落在 changed：${JSON.stringify(diff)}`)
    removeTree(deploy)
  }
  removeTree(repo)
})

test('篡改 tarball 内 package/ 的每个运行时文件都会被 dist↔tarball 发现', () => {
  const repo = makeFixture()
  const dist = manifestFromDist('dist', repo)
  const packed = packFixture(repo)
  const extractDir = tempDir('dcu-manifest-inner-')
  const extract = spawnSync('tar', ['-xzf', packed.tarball, '-C', extractDir], { encoding: 'utf8' })
  assert.equal(extract.status, 0, extract.stderr)
  const packageDir = join(extractDir, 'package')

  for (const file of dist.files) {
    const copy = join(tempDir('dcu-manifest-inner-copy-'), 'package')
    cpSync(packageDir, copy, { recursive: true })
    tamper(join(copy, file.path))

    const diff = compareManifests(dist, manifestFromDir('tarball', copy))
    assert.equal(diff.equal, false, `篡改 tarball 内的 ${file.path} 后必须被发现`)
    assert.ok(diff.changed.includes(file.path), `${file.path} 应落在 changed：${JSON.stringify(diff)}`)
    removeTree(copy)
  }
  rmSync(extractDir, { recursive: true, force: true })
  removeTree(repo)
})

test('client.js.sha 仅 builtAt 变化不算漂移，sha256 变化算', () => {
  const repo = makeFixture()
  const dist = manifestFromDist('dist', repo)
  const copy = cloneDir(repo)
  const stampPath = join(copy, STAMP_PATH)
  const stamp = JSON.parse(readFileSync(stampPath, 'utf8'))
  stamp.builtAt = '2030-01-01T00:00:00.000Z'
  writeFileSync(stampPath, JSON.stringify(stamp, null, 2) + '\n')

  const changed = manifestFromDir('repo', copy)
  const rawDist = dist.files.find(file => file.path === STAMP_PATH)
  const rawRepo = changed.files.find(file => file.path === STAMP_PATH)
  assert.notEqual(rawRepo.sha256, rawDist.sha256, '原始字节 SHA 必须不同，证明确实只忽略了 builtAt')

  const diff = compareManifests(changed, dist)
  assert.equal(diff.equal, true)
  assert.equal(diff.equivalent.length, 1)
  assert.equal(diff.equivalent[0].path, STAMP_PATH)
  removeTree(copy)
  removeTree(repo)
})

test('CLI：四个位置全绿时 exit 0，JSON 含四份 manifest', () => {
  const repo = makeFixture()
  const deploy = cloneDir(repo)
  const packed = packFixture(repo)

  const result = runScript('verify-artifact-manifest.mjs', [
    '--repo', repo, '--deploy', deploy, '--tarball', packed.tarball, '--json',
  ])
  assert.equal(result.status, 0, result.stderr)
  assert.equal(result.json.ok, true)
  for (const label of ['dist', 'repo', 'deploy', 'tarball']) {
    assert.equal(result.json.manifests[label].count, 13, `${label} 文件数`)
    assert.match(result.json.manifests[label].sha256, /^[0-9a-f]{64}$/)
    assert.equal(result.json.manifests[label].files.length, 13)
  }
  removeTree(deploy)
  removeTree(repo)
})

test('CLI：dist 与仓库不一致时 exit 1 并提示 sync:repo', () => {
  const repo = makeFixture()
  write(join(repo, 'dist', 'index.mjs'), 'export const index = "INDEX_TAMPERED"\n')
  const deploy = cloneDir(repo)
  const packed = packFixture(repo) // 用篡改后的 dist 打包，隔离出 dist↔仓库这一条

  const result = runScript('verify-artifact-manifest.mjs', [
    '--repo', repo, '--deploy', deploy, '--tarball', packed.tarball, '--json',
  ])
  assert.equal(result.status, 1)
  assert.equal(result.json.ok, false)
  assert.equal(result.json.comparisons.distVsRepo.equal, false)
  assert.ok(result.json.comparisons.distVsRepo.changed.includes('lib/index.mjs'))
  assert.ok(result.json.failures.some(failure => failure.id === 'dist-vs-repo'))
  assert.ok(result.json.failures.find(failure => failure.id === 'dist-vs-repo').hint.includes('sync:repo'))

  const text = runScript('verify-artifact-manifest.mjs', [
    '--repo', repo, '--deploy', deploy, '--tarball', packed.tarball,
  ])
  assert.equal(text.status, 1)
  assert.match(text.stdout, /npm run sync:repo/)
  removeTree(deploy)
  removeTree(repo)
})

test('CLI：tarball 与 dist 不一致时 exit 1', () => {
  const repo = makeFixture()
  const deploy = cloneDir(repo)
  const packed = packFixture(repo)

  const extractDir = tempDir('dcu-manifest-tamper-')
  const extract = spawnSync('tar', ['-xzf', packed.tarball, '-C', extractDir], { encoding: 'utf8' })
  assert.equal(extract.status, 0, extract.stderr)
  write(join(extractDir, 'package', 'lib', 'index.mjs'), 'export const index = "TARBALL_TAMPERED"\n')
  const tampered = join(extractDir, 'tampered.tgz')
  const repack = spawnSync('tar', ['-czf', tampered, '-C', extractDir, 'package'], {
    encoding: 'utf8',
    env: { ...process.env, COPYFILE_DISABLE: '1' },
  })
  assert.equal(repack.status, 0, repack.stderr)

  const result = runScript('verify-artifact-manifest.mjs', [
    '--repo', repo, '--deploy', deploy, '--tarball', tampered, '--json',
  ])
  assert.equal(result.status, 1)
  assert.equal(result.json.ok, false)
  assert.equal(result.json.comparisons.tarballVsDist.equal, false)
  assert.ok(result.json.comparisons.tarballVsDist.changed.includes('lib/index.mjs'))
  assert.ok(result.json.failures.some(failure => failure.id === 'tarball-vs-dist'))
  rmSync(extractDir, { recursive: true, force: true })
  removeTree(deploy)
  removeTree(repo)
})

test('CLI：仓库与部署位不一致默认仅报告，--require 才 exit 1', () => {
  const repo = makeFixture()
  const deploy = cloneDir(repo)
  write(join(deploy, 'lib', 'index.mjs'), 'export const index = "DEPLOY_TAMPERED"\n')
  const packed = packFixture(repo)

  const report = runScript('verify-artifact-manifest.mjs', [
    '--repo', repo, '--deploy', deploy, '--tarball', packed.tarball, '--json',
  ])
  assert.equal(report.status, 0, report.stderr)
  assert.equal(report.json.ok, true)
  assert.equal(report.json.comparisons.repoVsDeploy.equal, false)
  assert.ok(report.json.comparisons.repoVsDeploy.changed.includes('lib/index.mjs'))

  const required = runScript('verify-artifact-manifest.mjs', [
    '--repo', repo, '--deploy', deploy, '--tarball', packed.tarball, '--json', '--require',
  ])
  assert.equal(required.status, 1)
  assert.equal(required.json.ok, false)
  assert.ok(required.json.failures.some(failure => failure.id === 'repo-vs-deploy'))
  removeTree(deploy)
  removeTree(repo)
})

test('verify-deploy-parity 复用 manifest：默认报告、--require 硬失败、软链跳过', () => {
  const repo = makeFixture()
  const deploy = cloneDir(repo)
  write(join(deploy, 'lib', 'index.mjs'), 'export const index = "DEPLOY_TAMPERED"\n')

  const report = runScript('verify-deploy-parity.mjs', ['--repo', repo, '--deploy', deploy])
  assert.equal(report.status, 0, report.stderr)
  assert.match(report.stdout, /⚠ 仓库与部署实体目录不一致/)
  assert.match(report.stdout, /13 文件/)

  const required = runScript('verify-deploy-parity.mjs', ['--repo', repo, '--deploy', deploy, '--require'])
  assert.equal(required.status, 1)
  assert.match(required.stderr, /--require/)

  const symlink = join(tempDir('dcu-manifest-link-'), 'dsh-zcode-ui')
  spawnSync('ln', ['-s', repo, symlink])
  const skipped = runScript('verify-deploy-parity.mjs', ['--repo', repo, '--deploy', symlink])
  assert.equal(skipped.status, 0, skipped.stderr)
  assert.match(skipped.stdout, /软链/)
  rmSync(dirname(symlink), { recursive: true, force: true })
  removeTree(deploy)
  removeTree(repo)
})

test('两个校验脚本都不写死仓库路径', () => {
  for (const script of ['verify-artifact-manifest.mjs', 'verify-deploy-parity.mjs']) {
    const source = readFileSync(join(REPO, 'scripts', script), 'utf8')
    assert.doesNotMatch(source, /\/Users\/m1/, `${script} 不应包含本机绝对路径`)
  }
})
