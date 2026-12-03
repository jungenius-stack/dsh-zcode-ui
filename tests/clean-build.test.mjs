/**
 * 1.8 回归：干净构建比对与 CI workflow。
 *
 * 覆盖：
 *   - dist 与 lib 逐文件一致 → 通过；
 *   - 只改 client.js.sha 的 builtAt → 通过；
 *   - 篡改 lib 任一其他文件 / 缺文件 / 多文件 / sha256 错 → 必红；
 *   - 改源码不同步 lib/ → 隔离构建 lane 必红；
 *   - CI workflow 启用 gate、test:tools、干净构建，且不跳过干净构建。
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { compareDistToLib, sha256 } from '../scripts/lib/clean-build.mjs'

const REPO = dirname(dirname(fileURLToPath(import.meta.url)))

function write(path, content) {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, content)
}

function makeFixture() {
  const root = mkdtempSync(join(tmpdir(), 'dcu-clean-fixture-'))
  const dist = join(root, 'dist')
  const lib = join(root, 'lib')
  const client = 'console.log("client A")\n'
  write(join(dist, 'client.js'), client)
  write(join(dist, 'index.mjs'), 'export const index = 1\n')
  write(join(lib, 'client.js'), client)
  write(join(lib, 'index.mjs'), 'export const index = 1\n')
  write(join(lib, 'client.js.sha'), `${JSON.stringify({
    sha256: sha256(Buffer.from(client)),
    builtAt: '2026-12-03T00:00:00.000Z',
    bytes: Buffer.byteLength(client),
  }, null, 2)}\n`)
  return { root, dist, lib }
}

test('dist 与 lib 逐文件一致 → 通过', () => {
  const fixture = makeFixture()
  const result = compareDistToLib({ distDir: fixture.dist, libDir: fixture.lib })
  assert.equal(result.ok, true, result.errors.join('\n'))
  assert.deepEqual(result.files, ['client.js', 'index.mjs'])
  rmSync(fixture.root, { recursive: true, force: true })
})

test('只改 client.js.sha 的 builtAt → 通过', () => {
  const fixture = makeFixture()
  const stampPath = join(fixture.lib, 'client.js.sha')
  const stamp = JSON.parse(readFileSync(stampPath, 'utf8'))
  stamp.builtAt = '2030-01-01T00:00:00.000Z'
  writeFileSync(stampPath, `${JSON.stringify(stamp, null, 2)}\n`)

  const result = compareDistToLib({ distDir: fixture.dist, libDir: fixture.lib })
  assert.equal(result.ok, true, result.errors.join('\n'))
  rmSync(fixture.root, { recursive: true, force: true })
})

test('篡改 lib 任一其他文件 → 必红', () => {
  const cases = [
    ['client.js', fixture => writeFileSync(join(fixture.lib, 'client.js'), 'tampered\n'), /client\.js 内容不同/],
    ['index.mjs', fixture => writeFileSync(join(fixture.lib, 'index.mjs'), 'tampered\n'), /index\.mjs 内容不同/],
    ['extra', fixture => writeFileSync(join(fixture.lib, 'extra.mjs'), 'extra\n'), /lib\/ 多出 extra\.mjs/],
    ['missing', fixture => rmSync(join(fixture.lib, 'index.mjs')), /lib\/ 缺少 index\.mjs/],
    ['sha', fixture => {
      const stamp = JSON.parse(readFileSync(join(fixture.lib, 'client.js.sha'), 'utf8'))
      stamp.sha256 = '0'.repeat(64)
      writeFileSync(join(fixture.lib, 'client.js.sha'), `${JSON.stringify(stamp, null, 2)}\n`)
    }, /sha256 与构建产物不一致/],
  ]
  for (const [name, mutate, pattern] of cases) {
    const fixture = makeFixture()
    mutate(fixture)
    const result = compareDistToLib({ distDir: fixture.dist, libDir: fixture.lib })
    assert.equal(result.ok, false, `${name} 必须被发现`)
    assert.ok(result.errors.some(error => pattern.test(error)), `${name}: ${result.errors.join('\n')}`)
    rmSync(fixture.root, { recursive: true, force: true })
  }
})

test('--dist 模式：一致 exit 0，篡改 lib exit 1', () => {
  const fixture = makeFixture()
  const script = join(REPO, 'scripts', 'verify-clean-build.mjs')
  const ok = spawnSync(process.execPath, [script, '--repo', fixture.root, '--dist', fixture.dist], { encoding: 'utf8' })
  assert.equal(ok.status, 0, ok.stdout + ok.stderr)

  writeFileSync(join(fixture.lib, 'index.mjs'), 'tampered\n')
  const bad = spawnSync(process.execPath, [script, '--repo', fixture.root, '--dist', fixture.dist], { encoding: 'utf8' })
  assert.equal(bad.status, 1)
  assert.match(bad.stderr, /index\.mjs 内容不同/)
  rmSync(fixture.root, { recursive: true, force: true })
})

test('改源码不同步 lib/ → 隔离构建 lane 必红', () => {
  const temp = mkdtempSync(join(tmpdir(), 'dcu-clean-repo-'))
  try {
    for (const entry of ['src', 'tests', 'scripts', 'lib', 'tsconfig.json', 'tsdown.config.ts', 'package.json']) {
      cpSync(join(REPO, entry), join(temp, entry), { recursive: true })
    }
    symlinkSync(join(REPO, 'node_modules'), join(temp, 'node_modules'), 'dir')

    const indexPath = join(temp, 'src/client/index.ts')
    writeFileSync(indexPath, `${readFileSync(indexPath, 'utf8')}\nexport const __cleanBuildProbe = 'probe'\n`)

    const result = spawnSync(process.execPath, [
      join(REPO, 'scripts', 'verify-clean-build.mjs'), '--repo', temp,
    ], { cwd: temp, encoding: 'utf8', timeout: 240000 })
    assert.equal(result.status, 1, result.stdout + result.stderr)
    assert.match(result.stderr, /client\.js 内容不同|与仓库 lib\/ 不一致/)
  } finally {
    rmSync(temp, { recursive: true, force: true })
  }
})

test('CI workflow 启用 gate、test:tools 与干净构建', () => {
  const workflow = readFileSync(join(REPO, '.github', 'workflows', 'ci.yml'), 'utf8')
  const template = readFileSync(join(REPO, 'docs', 'ci', 'workflow-ci.yml'), 'utf8')
  assert.equal(workflow, template, '.github/workflows/ci.yml 必须与模板一致')
  assert.match(workflow, /pnpm install --frozen-lockfile/)
  assert.match(workflow, /node scripts\/gate\.mjs/)
  assert.match(workflow, /pnpm run test:tools/)
  assert.match(workflow, /verify-clean-build\.mjs --dist dist/)
  assert.doesNotMatch(workflow, /--skip-clean-build/)
  assert.doesNotMatch(workflow, /\d+ 个布局脚本/)
})
