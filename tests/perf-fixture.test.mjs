/**
 * 性能夹具的确定性校验（阶段 6.5）。
 *
 * 为什么需要它：夹具是提交入库的产物，但它由 `scripts/build-perf-fixture.mjs` 从真实快照生成。
 * 生成器一改（换 seed、改长度分布、改脱敏规则），提交的夹具就悄悄过期——性能 lane 会继续
 * 用旧夹具跑出「通过」，而测试的其实不是当前生成器定义的那份数据。
 *
 * 本文件守三件事：
 *   1. 夹具与生成器当前输出逐字节一致（`--check`）；
 *   2. 夹具规模达到 6.5 的下限（步数 / 节点估算），否则「长会话」名不副实；
 *   3. 夹具不含真实内容：只保留长度与结构，文本是合成的。
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import test from 'node:test'

// 仓库路径含空格（"WorkBuddy AI"），必须用 fileURLToPath 而不是 URL.pathname——
// pathname 会把空格编码成 %20，spawn 的 cwd 因此指向一个不存在的目录。
const rootPath = fileURLToPath(new URL('..', import.meta.url)).replace(/\/$/, '')
// 注意：必须基于仓库根解析，不能基于 import.meta.url（那会落到 tests/scripts/…）。
const scriptPath = `${rootPath}/scripts/build-perf-fixture.mjs`
const fixtureFile = `${rootPath}/scripts/fixtures/perf-session-490.json`
/** 三个场景的夹具（见 build-perf-fixture.mjs 的 VARIANTS）。 */
const VARIANTS = [
  { name: 'default', path: `${rootPath}/scripts/fixtures/perf-session-490.json`, minSteps: 400, minNodes: 15000 },
  { name: 'large', path: `${rootPath}/scripts/fixtures/perf-session-1040.json`, minSteps: 1000, minNodes: 40000 },
  { name: 'subagent', path: `${rootPath}/scripts/fixtures/perf-session-490-subagent.json`, minSteps: 400, minNodes: 15000 },
]
const sourceFile = `${rootPath}/scripts/fixtures/real-session-messages.json`
// 用字符串路径而不是 URL：仓库路径含空格，URL 拼接容易出编码问题。
const fixturePath = fixtureFile
const fixture = JSON.parse(readFileSync(fixturePath, 'utf8'))

test('三个场景的夹具都与生成器输出一致（生成器改了就必须重建）', () => {
  for (const variant of VARIANTS) {
    const result = spawnSync(process.execPath, [scriptPath, '--check', '--variant', variant.name], {
      cwd: rootPath,
      encoding: 'utf8',
    })
    assert.equal(result.status, 0, `${variant.name} 夹具与生成器不一致：${result.stderr || result.stdout}`)
  }
})

test('每个场景的规模达到各自下限（large 必须到 5 万节点量级）', () => {
  for (const variant of VARIANTS) {
    const data = JSON.parse(readFileSync(variant.path, 'utf8'))
    assert.ok(data.stats.steps >= variant.minSteps, `${variant.name} 步数 ${data.stats.steps} < ${variant.minSteps}`)
    assert.ok(data.stats.estimatedNodes >= variant.minNodes, `${variant.name} 节点估计 ${data.stats.estimatedNodes} < ${variant.minNodes}`)
  }
  // subagent 场景必须真的含子代理调用，否则测的还是普通会话。
  const subagent = JSON.parse(readFileSync(VARIANTS[2].path, 'utf8'))
  assert.ok(subagent.stats.subagentCalls > 100, `子代理场景只含 ${subagent.stats.subagentCalls} 次 subagent_* 调用`)
  assert.equal(subagent.scenario, 'subagent-heavy')
})

test('夹具规模达到长会话下限', () => {
  assert.ok(fixture.stats.steps >= 400, `步数 ${fixture.stats.steps} 不足 400，不是长会话`)
  assert.ok(fixture.stats.estimatedNodes >= 15000, `节点估算 ${fixture.stats.estimatedNodes} 不足 15000`)
  // 结构多样性：全是一模一样的步没有测的意义。
  assert.ok(fixture.stats.codeBlockSteps > 0, '夹具里没有代码块步骤，测不到代码卡渲染')
  assert.ok(fixture.stats.toolCalls > fixture.stats.steps, '工具调用总数应多于步数（多数步骤不止一个工具）')
})

test('夹具已脱敏：不含源快照的真实文本', () => {
  const source = JSON.parse(readFileSync(sourceFile, 'utf8'))
  // 取源快照里最长的三条消息，确认它们的内容没有出现在夹具里。
  const longest = source
    .filter(item => typeof item.t === 'string' && item.t.length > 500)
    .sort((left, right) => right.t.length - left.t.length)
    .slice(0, 3)
  const fixtureText = readFileSync(fixturePath, 'utf8')
  for (const item of longest) {
    const probe = item.t.slice(0, 40).replace(/\s+/g, ' ')
    assert.equal(fixtureText.includes(probe), false, `夹具里出现了源快照的真实文本片段：${probe.slice(0, 30)}…`)
  }
  // 只记源快照哈希，不记内容。
  assert.match(fixture.source.sha256, /^[0-9a-f]{64}$/, '夹具应记录源快照 sha256')
})

test('夹具确定性：同一 seed 两次生成结果相同', () => {
  const first = spawnSync(process.execPath, [scriptPath, '--check'], { cwd: rootPath, encoding: 'utf8' })
  const second = spawnSync(process.execPath, [scriptPath, '--check'], { cwd: rootPath, encoding: 'utf8' })
  assert.equal(first.status, 0)
  assert.equal(second.status, 0)
  assert.equal(first.stdout, second.stdout, '两次 --check 输出不一致：生成器有非确定性')
})
