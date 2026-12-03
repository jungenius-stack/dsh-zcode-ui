import { readdirSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createRequire } from 'node:module'

const TSX = createRequire(import.meta.url).resolve('tsx')
const defaultDirectory = dirname(fileURLToPath(import.meta.url))

// 这三个文件校验的是上游 monorepo 对象，本 fork 根本没有这些测试对象。
// 它们保留原断言以便将来恢复；只有明确登记的“测试对象不存在”才算不适用。
const NOT_APPLICABLE = new Map([
  ['codex-suite.assert.ts', '本 fork 无上游 packages/dsh-codex-suite 聚合包'],
  ['codex-suite-installer.assert.mjs', '本 fork 无上游 packages/dsh-codex-suite-installer 安装器'],
  ['release-pipeline.assert.mjs', '本 fork 无上游发布流水线与 packages 工作区'],
])

export function runAssertions({ directory = defaultDirectory } = {}) {
  const files = readdirSync(directory).filter(name => /\.assert\.(?:mjs|ts)$/.test(name)).sort()
  const results = []

  for (const name of files) {
    const result = spawnSync(process.execPath, ['--import', TSX, resolve(directory, name)], {
      cwd: resolve(directory, '..'),
      encoding: 'utf8',
    })
    if (result.error !== undefined) throw result.error

    const output = `${result.stdout ?? ''}${result.stderr ?? ''}`
    let status
    if (result.status !== 0) status = 'FAIL'
    else if (NOT_APPLICABLE.has(name)) status = 'NOT_APPLICABLE'
    else if (/^SKIP:/m.test(output)) status = 'SKIP'
    else status = 'PASS'

    results.push({ name, output, status })
  }

  return {
    results,
    passed: results.filter(item => item.status === 'PASS'),
    skipped: results.filter(item => item.status === 'SKIP'),
    notApplicable: results.filter(item => item.status === 'NOT_APPLICABLE'),
    failed: results.filter(item => item.status === 'FAIL'),
    // 普通 SKIP 是未执行的关键检查，不能算全绿；只有明确登记的 NOT_APPLICABLE 可豁免。
    blocked: results.filter(item => item.status === 'FAIL' || item.status === 'SKIP'),
  }
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isMain) {
  const suite = runAssertions()

  // 阶段 1.7：gate.mjs 用 JSON 取逐脚本结果，避免再从人类可读文本里反解析。
  if (process.argv.includes('--json')) {
    const reasonOf = ({ name, status, output }) => {
      if (status === 'NOT_APPLICABLE') return NOT_APPLICABLE.get(name) ?? '不适用'
      if (status === 'SKIP') {
        return output.split('\n').map(line => line.trim()).find(line => line.startsWith('SKIP:')) ?? '关键检查被跳过'
      }
      if (status === 'FAIL') {
        return output.split('\n').map(line => line.trim()).find(Boolean) ?? '失败'
      }
      return 'ok'
    }
    console.log(JSON.stringify({
      lane: 'assertions',
      results: suite.results.map(item => ({
        check: item.name,
        status: item.status,
        reason: reasonOf(item),
      })),
      summary: {
        total: suite.results.length,
        pass: suite.passed.length,
        skip: suite.skipped.length,
        notApplicable: suite.notApplicable.length,
        fail: suite.failed.length,
      },
    }))
    process.exit(suite.blocked.length > 0 ? 1 : 0)
  }

  for (const { name, output, status } of suite.results) {
    if (output.trim() !== '') process.stdout.write(output.trimEnd() + '\n')
    if (status === 'SKIP') console.log(`FAIL: ${name} 关键检查被 SKIP，门禁不接受跳过`)
    if (status === 'NOT_APPLICABLE') console.log(`NOT_APPLICABLE: ${name} —— ${NOT_APPLICABLE.get(name)}`)
  }

  for (const { name, output } of suite.failed) {
    console.log(`\n──────── FAIL: ${name} ────────`)
    console.log(output.trim().split('\n').slice(0, 10).join('\n'))
  }
  for (const { name } of suite.skipped) {
    console.log(`\n──────── 关键检查未执行（SKIP）: ${name} ────────`)
    console.log('  请修复执行条件或删除跳过；SKIP 不能算通过。')
  }

  const { passed, skipped, notApplicable, failed, blocked } = suite
  console.log(`\n断言套件：${passed.length} PASS / ${skipped.length} SKIP / ${notApplicable.length} NOT_APPLICABLE / ${failed.length} FAIL（共 ${suite.results.length} 个脚本）`)
  if (skipped.length > 0) console.log(`  关键跳过（门禁拦截）：${skipped.map(item => item.name).join('、')}`)
  if (notApplicable.length > 0) console.log(`  不适用：${notApplicable.map(item => item.name).join('、')}`)
  if (blocked.length > 0) console.log(`  已失败：${blocked.map(item => item.name).join('、')}`)
  process.exit(blocked.length > 0 ? 1 : 0)
}
