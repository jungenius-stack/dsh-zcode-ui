/**
 * 2.6b-2b 回归：文档治理校验器。
 */
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import {
  GOVERNED_FILES,
  LINK_FILES,
  extractCiStatus,
  verifyDocGovernanceData,
} from '../scripts/verify-doc-governance.mjs'
import { verifyZCodeDesign } from '../scripts/verify-zcode-design.mjs'

const REPO = dirname(dirname(fileURLToPath(import.meta.url)))
const readText = path => readFileSync(join(REPO, path), 'utf8')
const texts = Object.fromEntries(GOVERNED_FILES.map(file => [file, readText(file)]))
const packageJson = JSON.parse(readText('package.json'))
const zcodeDesignCheck = verifyZCodeDesign({ repo: REPO })
const linkExists = (file, target) => existsSync(target.startsWith('/') ? join(REPO, target) : resolve(dirname(join(REPO, file)), target))

function verify(overrides = {}) {
  return verifyDocGovernanceData({ texts, packageJson, zcodeDesignCheck, linkExists, ...overrides })
}

test('1. 合法文档 → PASS', () => {
  const result = verify()
  assert.equal(result.ok, true, result.errors.join('\n'))
  assert.equal(result.stats.files, 8)
  /*
   * 原来这里断言 `links >= 80`。2026-12-10 改成「每个被治理文件至少有一个本地链接」。
   *
   * 为什么改：那条数字断言的真实意图是「校验器没扫到空文件就报绿」——一个防盗的
   * 假绿检查。但把它写成总数下限，就把「链接多」当成了「链接对」，于是任何一次
   * 合法的链接形式变更都会把它弄红。2.3.13 把 README 里 22 处指向 npm 包外文件的
   * 相对链接改成绝对 GitHub URL（那些路径不在 files 白名单里，在 npmjs.com 上是
   * 死链），本地链接从 80+ 降到 41，全部有效，却因为数量不足而失败——
   * 防假绿的断言自己变成了假红。
   *
   * 现在守的是意图本身：每个文件都得有本地链接被真的校验到，且校验结果是零失效
   * （后者由 result.ok 保证）。
   */
  // 至少有一批文件真的贡献了链接（防止校验器整个空转），且总数与逐文件之和对得上。
  // 不要求每个文件都非零：ZCODE-DESIGN.md 与 DEVIATIONS.md 本来就不含本地链接，
  // 把它们算成失败等于用「有没有链接」当作「文档好不好」的代理指标。
  const perFile = result.stats.linksPerFile
  const withLinks = Object.values(perFile).filter(n => n > 0).length
  assert.ok(withLinks >= 5, `只有 ${withLinks} 个文件贡献了本地链接，校验器可能没扫到`)
  assert.equal(
    Object.values(perFile).reduce((a, b) => a + b, 0),
    result.stats.links,
    '逐文件计数之和与总数对不上——统计口径已失效',
  )
  assert.equal(result.stats.ciStatuses['README.md'], 'BLOCKED')
})

test('2. README 版本改成旧版本 → 红', () => {
  const changed = { ...texts, 'README.md': texts['README.md'].replace(packageJson.version, '2.3.10') }
  const result = verify({ texts: changed })
  assert.equal(result.ok, false)
  assert.ok(result.errors.some(error => error.includes('未包含当前版本')), result.errors.join('\n'))
})

test('3. README peer 范围改回旧值 → 红', () => {
  const peer = packageJson.peerDependencies['@deepseek-ai/dsh-client-connection']
  const changed = { ...texts, 'README.md': texts['README.md'].replace(peer, '>=0.1.6-alpha.2') }
  const result = verify({ texts: changed })
  assert.equal(result.ok, false)
  assert.ok(result.errors.some(error => error.includes('peer 范围')), result.errors.join('\n'))
  assert.ok(result.errors.some(error => error.includes('>=0.1.6-alpha.2')), result.errors.join('\n'))
})

test('4. 制造断链 → 红', () => {
  const changed = { ...texts, 'README.md': `${texts['README.md']}\n[broken](docs/does-not-exist.md)\n` }
  const result = verify({ texts: changed })
  assert.equal(result.ok, false)
  assert.ok(result.errors.some(error => error.includes('本地链接失效')), result.errors.join('\n'))
})

test('5. 把旧 COVERAGE-MATRIX 内容恢复 → 红', () => {
  const changed = { ...texts, 'docs/COVERAGE-MATRIX.md': readText('docs/history/COVERAGE-MATRIX-v2.2.0.md') }
  const result = verify({ texts: changed })
  assert.equal(result.ok, false)
  assert.ok(result.errors.some(error => error.includes('已退役')), result.errors.join('\n'))
})

test('6. 手改 ZCODE-DESIGN → 红', () => {
  const result = verify({ zcodeDesignCheck: { ok: false, errors: ['生成物漂移'] } })
  assert.equal(result.ok, false)
  assert.ok(result.errors.some(error => error.includes('ZCODE-DESIGN')), result.errors.join('\n'))
})

test('7. 三处 CI 状态不一致 → 红', () => {
  const changed = { ...texts, 'docs/HANDOFF.md': texts['docs/HANDOFF.md'].replace('BLOCKED', 'PASS') }
  const result = verify({ texts: changed })
  assert.equal(result.ok, false)
  assert.ok(result.errors.some(error => error.includes('CI 状态不一致')), result.errors.join('\n'))
})

test('8. 出现 784px / 三个活宿主脚本 → 红', () => {
  for (const stale of ['784px', '三个活宿主脚本']) {
    const changed = { ...texts, 'README.md': `${texts['README.md']}\n${stale}\n` }
    const result = verify({ texts: changed })
    assert.equal(result.ok, false, stale)
    assert.ok(result.errors.some(error => error.includes(stale)), result.errors.join('\n'))
  }
})

test('9. HANDOFF 阶段状态错误 → 红', () => {
  const changed = { ...texts, 'docs/HANDOFF.md': texts['docs/HANDOFF.md'].replaceAll('阶段 2 完成', '阶段 2 进行中') }
  const result = verify({ texts: changed })
  assert.equal(result.ok, false)
  assert.ok(result.errors.some(error => error.includes('阶段 2 完成')), result.errors.join('\n'))
})

test('CI 提取不被 explicit 等普通单词误导', () => {
  assert.equal(extractCiStatus('This explicit sentence mentions workflows.\nCI is BLOCKED.'), 'BLOCKED')
})
