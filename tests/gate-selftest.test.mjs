import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdtempSync, mkdirSync, copyFileSync, readFileSync, writeFileSync, utimesSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { runAssertions } from './run-assertions.mjs'
import { isSupportedNode } from '../scripts/lib/node-version.mjs'

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..')
const fixture = (t) => {
  const root = mkdtempSync(join(tmpdir(), 'zcode-gate-selftest-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  mkdirSync(join(root, 'scripts'), { recursive: true })
  return root
}
const write = (file, content) => {
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, content)
}
const run = (script, root, extraEnv = {}) => spawnSync(process.execPath, [script], {
  cwd: root,
  encoding: 'utf8',
  env: { ...process.env, HOME: root, ...extraEnv },
})

// 回归：vitestEnvUnwritable 曾在 vitestFailedFiles 声明前读取它，环境错误直接 TDZ 崩溃。
test('vitest 环境错误应给出可诊断失败，不触发 TDZ', (t) => {
  const root = fixture(t)
  copyFileSync(join(REPO, 'scripts/gate.mjs'), join(root, 'scripts/gate.mjs'))
  copyFileSync(join(REPO, 'scripts/lane-allowlist.json'), join(root, 'scripts/lane-allowlist.json'))
  mkdirSync(join(root, 'scripts/lib'), { recursive: true })
  copyFileSync(join(REPO, 'scripts/lib/lane-result.mjs'), join(root, 'scripts/lib/lane-result.mjs'))
  copyFileSync(join(REPO, 'scripts/lib/node-version.mjs'), join(root, 'scripts/lib/node-version.mjs'))
  const gate = readFileSync(join(root, 'scripts/gate.mjs'), 'utf8')
  for (const match of gate.matchAll(/\['(scripts\/verify-[^']+\.mjs)'/g)) {
    write(join(root, match[1]), "console.log('PASS')\n")
  }
  write(join(root, 'scripts/verify-zcode-baseline.mjs'), "console.log('PASS')\n")
  write(join(root, 'scripts/verify-artifact-manifest.mjs'), "console.log('PASS')\n")
  write(join(root, 'scripts/verify-clean-build.mjs'), "console.log('PASS')\n")
  write(join(root, 'scripts/verify-design-docs.mjs'), "console.log('PASS')\n")
  write(join(root, 'scripts/verify-deviations.mjs'), "console.log('PASS')\n")
  write(join(root, 'scripts/generate-deviations.mjs'), "console.log('PASS')\n")
  write(join(root, 'scripts/verify-asar-freshness.mjs'), "console.log('NOT_APPLICABLE verify-asar-freshness：本机未装 ZCode')\n")
  write(join(root, 'tests/run-assertions.mjs'), `console.log(${JSON.stringify(JSON.stringify({
    lane: 'assertions',
    results: [{ check: 'stub', status: 'PASS', reason: 'ok' }],
    summary: { total: 1, pass: 1, skip: 0, notApplicable: 0, fail: 0 },
  }))})\n`)
  write(join(root, 'node_modules/typescript/bin/tsc'), 'process.exit(0)\n')
  write(join(root, 'node_modules/vitest/vitest.mjs'), "console.error('EPERM: read-only file system'); process.exit(1)\n")

  const result = run(join(root, 'scripts/gate.mjs'), root)
  assert.equal(result.status, 1)
  assert.doesNotMatch(result.stdout + result.stderr, /ReferenceError|before initialization/)
  assert.match(result.stdout, /BLOCKED\s+\[vitest\] report — 环境错误：写不了 node_modules\/\.vite-temp/)
  assert.match(result.stdout, /NOT_APPLICABLE\s+\[sentinel\] no-zcode/)
})

test('SHA 相同但 mtime 不同应通过新鲜度，mtime 仅诊断', (t) => {
  const root = fixture(t)
  copyFileSync(join(REPO, 'scripts/verify-bundle-freshness.mjs'), join(root, 'scripts/verify-bundle-freshness.mjs'))
  const lib = join(root, 'lib/client.js')
  const dist = join(root, 'dist/client.js')
  const deploy = join(root, '.dsh/profiles/desktop/node_modules/dsh-zcode-ui/lib/client.js')
  const content = 'identical bundle\n'
  write(lib, content)
  write(dist, content)
  write(deploy, content)
  const digest = createHash('sha256').update(content).digest('hex')
  write(join(dirname(deploy), 'client.js.sha'), JSON.stringify({ sha256: digest, builtAt: 'test' }))
  utimesSync(lib, new Date('2026-01-01'), new Date('2026-01-01'))
  utimesSync(dist, new Date('2026-01-02'), new Date('2026-01-02'))

  const result = run(join(root, 'scripts/verify-bundle-freshness.mjs'), root)
  assert.equal(result.status, 0, result.stdout + result.stderr)
  assert.match(result.stdout, /内容 SHA-256 一致/)
  assert.match(result.stdout, /诊断：.*mtime.*不作为失败条件/)
})

test('部署指纹不匹配默认报告，--require 才失败', (t) => {
  const root = fixture(t)
  copyFileSync(join(REPO, 'scripts/verify-bundle-freshness.mjs'), join(root, 'scripts/verify-bundle-freshness.mjs'))
  const content = 'bundle\n'
  write(join(root, 'lib/client.js'), content)
  write(join(root, 'dist/client.js'), content)
  const deployDir = join(root, '.dsh/profiles/desktop/node_modules/dsh-zcode-ui/lib')
  write(join(deployDir, 'client.js'), content)
  write(join(deployDir, 'client.js.sha'), JSON.stringify({ sha256: '0'.repeat(64), builtAt: 'test' }))

  const soft = run(join(root, 'scripts/verify-bundle-freshness.mjs'), root)
  assert.equal(soft.status, 0, soft.stdout + soft.stderr)
  assert.match(soft.stdout + soft.stderr, /仓库产物已同步；部署位仍是旧版。需要显式 deploy 审批后同步/)

  const strict = spawnSync(process.execPath, [join(root, 'scripts/verify-bundle-freshness.mjs'), '--require'], {
    cwd: root,
    encoding: 'utf8',
    env: { ...process.env, HOME: root },
  })
  assert.equal(strict.status, 1, strict.stdout + strict.stderr)
  assert.match(strict.stdout + strict.stderr, /需要显式 deploy 审批后同步/)
})

test('无部署目录的新鲜度检查为 NOT_APPLICABLE', (t) => {
  const root = fixture(t)
  copyFileSync(join(REPO, 'scripts/verify-bundle-freshness.mjs'), join(root, 'scripts/verify-bundle-freshness.mjs'))
  write(join(root, 'lib/client.js'), 'bundle\n')
  write(join(root, 'dist/client.js'), 'bundle\n')
  const result = run(join(root, 'scripts/verify-bundle-freshness.mjs'), root)
  assert.equal(result.status, 0, result.stdout + result.stderr)
  assert.match(result.stdout, /^NOT_APPLICABLE:/m)
})

test('完整性检查无产物必须失败，且不依赖本机绝对路径', (t) => {
  const root = fixture(t)
  const source = readFileSync(join(REPO, 'scripts/verify-bundle-integrity.mjs'), 'utf8')
  assert.doesNotMatch(source, /['"]\/Users\//)
  const script = join(root, 'scripts/verify-bundle-integrity.mjs')
  write(script, source)

  const result = run(script, root)
  assert.equal(result.status, 1)
  assert.match(result.stderr, /缺少关键产物|未找到任何产物文件/)
})

test('完整性检查接受四个符号都有定义的产物', (t) => {
  const root = fixture(t)
  const script = join(root, 'scripts/verify-bundle-integrity.mjs')
  copyFileSync(join(REPO, 'scripts/verify-bundle-integrity.mjs'), script)
  write(join(root, 'lib/client.js'), 'function conversationScroller() {}\nfunction animateScroll() {}\nfunction slideTail() {}\nconst scrollAnims = new WeakMap()\n')
  const result = run(script, root)
  assert.equal(result.status, 0, result.stdout + result.stderr)
})

test('断言分类：PASS、关键 SKIP 拦截、三个 fork 脚本 NOT_APPLICABLE', async (t) => {
  const root = fixture(t)
  write(join(root, 'pass.assert.mjs'), "console.log('ok')\n")
  write(join(root, 'skip.assert.mjs'), "console.log('SKIP: missing prerequisite')\n")
  write(join(root, 'fail.assert.mjs'), 'process.exit(2)\n')
  for (const name of ['codex-suite.assert.ts', 'codex-suite-installer.assert.mjs', 'release-pipeline.assert.mjs']) {
    write(join(root, name), "console.log('SKIP: fork does not contain upstream monorepo')\n")
  }

  const suite = runAssertions({ directory: root })
  assert.deepEqual(suite.results.map(item => [item.name, item.status]), [
    ['codex-suite-installer.assert.mjs', 'NOT_APPLICABLE'],
    ['codex-suite.assert.ts', 'NOT_APPLICABLE'],
    ['fail.assert.mjs', 'FAIL'],
    ['pass.assert.mjs', 'PASS'],
    ['release-pipeline.assert.mjs', 'NOT_APPLICABLE'],
    ['skip.assert.mjs', 'SKIP'],
  ])
  assert.equal(suite.passed.length, 1)
  assert.equal(suite.notApplicable.length, 3)
  assert.equal(suite.skipped.length, 1)
  assert.equal(suite.failed.length, 1)
  assert.equal(suite.blocked.length, 2)
})

test('布局脚本非零退出且 stdout/stderr 都为空时，gate 正常汇总 FAIL', (t) => {
  const root = fixture(t)
  copyFileSync(join(REPO, 'scripts/gate.mjs'), join(root, 'scripts/gate.mjs'))
  copyFileSync(join(REPO, 'scripts/lane-allowlist.json'), join(root, 'scripts/lane-allowlist.json'))
  mkdirSync(join(root, 'scripts/lib'), { recursive: true })
  copyFileSync(join(REPO, 'scripts/lib/lane-result.mjs'), join(root, 'scripts/lib/lane-result.mjs'))
  copyFileSync(join(REPO, 'scripts/lib/node-version.mjs'), join(root, 'scripts/lib/node-version.mjs'))

  const gate = readFileSync(join(root, 'scripts/gate.mjs'), 'utf8')
  for (const match of gate.matchAll(/\['(scripts\/verify-[^']+\.mjs)'/g)) {
    write(join(root, match[1]), "console.log('PASS')\n")
  }
  write(join(root, 'scripts/verify-workspace-drop-layout.mjs'), 'process.exit(1)\n')
  write(join(root, 'scripts/generate-deviations.mjs'), "console.log('PASS')\n")
  write(join(root, 'scripts/verify-asar-freshness.mjs'), "console.log('NOT_APPLICABLE verify-asar-freshness：本机未装 ZCode')\n")
  write(join(root, 'dist/client.js'), '// fixture\n')
  write(join(root, 'tests/run-assertions.mjs'), `console.log(${JSON.stringify(JSON.stringify({
    lane: 'assertions',
    results: [{ check: 'stub', status: 'PASS', reason: 'ok' }],
    summary: { total: 1, pass: 1, skip: 0, notApplicable: 0, fail: 0 },
  }))})\n`)
  write(join(root, 'node_modules/typescript/bin/tsc'), 'process.exit(0)\n')
  write(join(root, 'node_modules/vitest/vitest.mjs'), `
const fs = require('node:fs')
const arg = process.argv.find(value => value.startsWith('--outputFile='))
fs.writeFileSync(arg.slice('--outputFile='.length), JSON.stringify({
  testResults: [{ name: 'fixture.spec.ts', status: 'passed', assertionResults: [{ title: 'ok', status: 'passed' }] }],
}))
`)

  const result = run(join(root, 'scripts/gate.mjs'), root)
  assert.equal(result.status, 1, result.stdout + result.stderr)
  assert.match(result.stdout, /FAIL\s+\[layout\] scripts\/verify-workspace-drop-layout\.mjs/)
  assert.match(result.stdout, /进程非零退出且无输出/)
  assert.doesNotMatch(result.stdout + result.stderr, /缺少原因|lane-result.*异常/)
})

test('Node 版本判断：22.12/23.x 不支持，22.19/22.23/24 支持', () => {
  assert.equal(isSupportedNode('22.12.0'), false)
  assert.equal(isSupportedNode('22.19.0'), true)
  assert.equal(isSupportedNode('22.23.4'), true)
  assert.equal(isSupportedNode('24.0.0'), true)
  assert.equal(isSupportedNode('23.1.0'), false)
})

test('gate 在 Node 22.12.0 下退出 2，且不运行任何 lane', () => {
  const result = spawnSync(process.execPath, [
    '-e',
    "Object.defineProperty(process, 'version', { value: 'v22.12.0' }); import('./scripts/gate.mjs')",
  ], { cwd: REPO, encoding: 'utf8' })
  assert.equal(result.status, 2, result.stdout + result.stderr)
  assert.match(result.stderr, /v22\.12\.0/)
  assert.match(result.stderr, /\^22\.19\.0 \|\| >=24\.0\.0/)
  assert.match(result.stderr, /22\.23\.4/)
  assert.doesNotMatch(result.stdout, /== 1\/12/)
})
