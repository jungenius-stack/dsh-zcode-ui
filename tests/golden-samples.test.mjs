/**
 * 黄金样本机器回归（2026-12-06，阶段 4.1）。
 *
 * 全部走 verifyGoldenData 纯函数：夹具以文本形式注入，SHA 由校验器自己算，
 * 所以"改了样本但没改审批记录"这类篡改会自然暴露，不需要测试手算 SHA。
 */
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { buildGoldenIndex, renderGoldenIndex } from '../scripts/generate-golden-index.mjs'
import { CAPTURE_PROPS } from '../scripts/lib/capture-props.mjs'
import { goldenIdPrefix, verifyGoldenData } from '../scripts/verify-golden-samples.mjs'

const REPO = dirname(dirname(fileURLToPath(import.meta.url)))
const FIXTURES = join(REPO, 'tests', 'fixtures', 'golden')

const sha256 = text => createHash('sha256').update(text, 'utf8').digest('hex')
const read = name => readFileSync(join(FIXTURES, name), 'utf8')
const readJson = name => JSON.parse(read(name))
/**
 * 审批夹具允许缺失：变异验证会临时删掉它，此时应让校验器报"缺少审批记录条目"，
 * 而不是让测试辅助函数先抛 ENOENT 把真正的断言盖掉。
 */
const readApproval = name => {
  try {
    return read(name)
  } catch {
    return null
  }
}

const COMPONENTS = JSON.parse(readFileSync(join(REPO, 'docs/design-language/components.json'), 'utf8'))
const MODEL = JSON.parse(readFileSync(join(REPO, 'docs/design-language/model.json'), 'utf8'))
const BASELINE = JSON.parse(readFileSync(join(REPO, 'docs/baseline.json'), 'utf8'))
const BASELINE_FACTS = { version: BASELINE.approved.version, asarSha: BASELINE.approved.asarSha }

const BASE_SAMPLES = {
  'candidate.json': read('candidate.json'),
  'approved.json': read('approved.json'),
  'rejected.json': read('rejected.json'),
}

/**
 * 组装一份自洽的输入：先按样本重建 index，再把 approvals 的 indexSha256 对齐到新 index。
 *
 * 这样每个用例只需要表达"它要测的那一处篡改"，不会同时撞上索引漂移这条无关错误。
 */
function inputs({ samples = BASE_SAMPLES, approvals = [readApproval('approvals/2026-12-06.json')].filter(text => text !== null), linkExists } = {}) {
  const sampleFiles = Object.entries(samples).map(([name, text]) => ({ path: join(FIXTURES, name), text }))
  const built = buildGoldenIndex(sampleFiles)
  assert.deepEqual(built.errors, [], '夹具本身必须可索引')
  const indexText = renderGoldenIndex(built.index)
  const indexSha = sha256(indexText)

  const approvalFiles = approvals.map((text, index) => {
    const record = JSON.parse(text)
    record.indexSha256 = indexSha
    return { path: join(FIXTURES, 'approvals', `record-${index}.json`), text: `${JSON.stringify(record, null, 2)}\n` }
  })

  return {
    sampleFiles,
    approvalFiles,
    indexText,
    model: MODEL,
    components: COMPONENTS,
    baselineFacts: BASELINE_FACTS,
    repo: REPO,
    linkExists: linkExists ?? (() => false),
  }
}

/** 篡改一个样本：返回新的 samples 映射（文本已重新序列化）。 */
function mutateSample(name, mutate) {
  const sample = readJson(name)
  mutate(sample)
  return { ...BASE_SAMPLES, [name]: `${JSON.stringify(sample, null, 2)}\n` }
}

function expectFail(result, pattern) {
  assert.equal(result.ok, false, '必须判红')
  assert.ok(
    result.errors.some(error => pattern.test(error)),
    `错误信息应匹配 ${pattern}，实际：\n${result.errors.join('\n')}`,
  )
}

test('1. 合法夹具通过，计数与分母正确', () => {
  const result = verifyGoldenData(inputs())
  assert.deepEqual(result.errors, [])
  assert.equal(result.ok, true)
  assert.equal(result.stats.total, 3)
  assert.equal(result.stats.byStatus.candidate, 1)
  assert.equal(result.stats.byStatus.approved, 1)
  assert.equal(result.stats.byStatus.rejected, 1)
  assert.equal(result.stats.byStatus.superseded, 0)
  assert.equal(result.stats.byStatus.revoked, 0)
  assert.equal(result.stats.rolesCovered, 1)
  assert.equal(result.stats.consumableRoles, MODEL.roles.filter(role => role.consumption?.referenceOnly !== true).length)
  assert.deepEqual(result.stats.screenshots, { committed: 0, localOnly: 2, none: 1, unverified: 2 })
})

test('2. approved 带匹配审批记录通过', () => {
  const result = verifyGoldenData(inputs())
  assert.equal(result.ok, true)
  assert.equal(result.stats.byStatus.approved, 1)
})

test('3. 删掉审批记录 → approved 红', () => {
  const result = verifyGoldenData(inputs({ approvals: [] }))
  expectFail(result, /缺少审批记录条目/)
})

test('4. 改样本一个字符（不改审批记录）→ SHA 不匹配 → 红', () => {
  const samples = mutateSample('approved.json', sample => {
    sample.roles[0].props.fontSize = '15px'
  })
  const result = verifyGoldenData(inputs({ samples }))
  expectFail(result, /样本 SHA 与审批记录不匹配/)
})

test('5. roleId 不存在于 model → 红', () => {
  const samples = mutateSample('candidate.json', sample => {
    sample.roles[0].roleId = 'colors.notARealRole'
  })
  const result = verifyGoldenData(inputs({ samples }))
  expectFail(result, /不存在于 model\.json/)
})

test('6. roleId 是 referenceOnly → 红', () => {
  const samples = mutateSample('candidate.json', sample => {
    sample.roles[0].roleId = 'components.pluginPageMarker'
  })
  const result = verifyGoldenData(inputs({ samples }))
  expectFail(result, /referenceOnly/)
})

test('7. props 出现白名单外的键 → 红', () => {
  const samples = mutateSample('candidate.json', sample => {
    sample.roles[0].props.transform = 'none'
  })
  const result = verifyGoldenData(inputs({ samples }))
  expectFail(result, /白名单外的键/)
})

test('8. sampleId 与字段重算不一致 → 红', () => {
  const samples = mutateSample('candidate.json', sample => {
    sample.sampleId = 'user-bubble-collapsed-dark-1280-dpr2-overflow-r1'
  })
  const result = verifyGoldenData(inputs({ samples }))
  expectFail(result, /sampleId 与字段重算不一致/)
})

test('9. 同组合两个 approved → 红', () => {
  const duplicate = readJson('approved.json')
  duplicate.sampleId = 'user-bubble-default-light-1280-dpr2-short-r2'
  const approval = JSON.parse(readApproval('approvals/2026-12-06.json'))
  approval.entries.push({
    sampleId: duplicate.sampleId,
    sha256: '0000000000000000000000000000000000000000000000000000000000000000',
    approvalId: 'golden-dup',
  })
  const samples = { ...BASE_SAMPLES, 'approved-copy.json': `${JSON.stringify(duplicate, null, 2)}\n` }
  const approvals = [`${JSON.stringify(approval, null, 2)}\n`]
  const result = verifyGoldenData(inputs({ samples, approvals }))
  expectFail(result, /同一组合出现多个 approved/)
})

test('10. 非 0 tolerance 缺 toleranceReason → 红', () => {
  const samples = mutateSample('candidate.json', sample => {
    sample.roles[0].tolerance = { fontSize: 0.5 }
  })
  const result = verifyGoldenData(inputs({ samples }))
  expectFail(result, /缺少 toleranceReason/)
})

test('10b. toleranceReason 不含 deviation ID → 红', () => {
  const samples = mutateSample('candidate.json', sample => {
    sample.roles[0].tolerance = { fontSize: 0.5 }
    sample.roles[0].toleranceReason = '光线原因'
  })
  const result = verifyGoldenData(inputs({ samples }))
  expectFail(result, /必须引用 deviation ID/)
})

test('11. candidate 带 approvalId → 红', () => {
  const samples = mutateSample('candidate.json', sample => {
    sample.approvalId = 'golden-illegal'
  })
  const result = verifyGoldenData(inputs({ samples }))
  expectFail(result, /candidate 不得带 approvalId/)
})

test('12. source.asarSha256 与批准基线不符 → 红', () => {
  const samples = mutateSample('candidate.json', sample => {
    sample.source.asarSha256 = 'f'.repeat(64)
  })
  const result = verifyGoldenData(inputs({ samples }))
  expectFail(result, /asarSha256 与批准基线/)
})

test('13. 同一 sampleId 出现在两份审批记录且 SHA 不同 → 红', () => {
  const approval = JSON.parse(readApproval('approvals/2026-12-06.json'))
  const conflicting = structuredClone(approval)
  conflicting.entries[0].sha256 = 'e'.repeat(64)
  const result = verifyGoldenData(inputs({ approvals: [`${JSON.stringify(approval, null, 2)}\n`, `${JSON.stringify(conflicting, null, 2)}\n`] }))
  expectFail(result, /审批歧义/)
})

test('14. local-only 截图文件缺失 → 不计 FAIL，unverified 计数', () => {
  const result = verifyGoldenData(inputs())
  assert.equal(result.ok, true)
  assert.equal(result.stats.screenshots.localOnly, 2)
  assert.equal(result.stats.screenshots.unverified, 2)
})

test('15. schemaVersion=2 → 红', () => {
  const samples = mutateSample('candidate.json', sample => {
    sample.schemaVersion = 2
  })
  const result = verifyGoldenData(inputs({ samples }))
  expectFail(result, /schemaVersion 必须是 1/)
})

test('16. CAPTURE_PROPS 与 zcode-live-capture.mjs 的 props 数组逐项一致', () => {
  const source = readFileSync(join(REPO, 'scripts', 'zcode-live-capture.mjs'), 'utf8')
  // 精确锚定 `const props = [...]` 这一处数组字面量，不做模糊匹配。
  const match = /const props = \[([^[\]]*)\]/.exec(source)
  assert.ok(match, '必须在 zcode-live-capture.mjs 中找到 const props = [...] 字面量')
  const captured = [...match[1].matchAll(/'([a-zA-Z]+)'/g)].map(item => item[1])
  assert.deepEqual(captured, CAPTURE_PROPS, 'CAPTURE_PROPS 必须与活体采集脚本的 props 数组完全一致（含顺序）')
})

test('17. 索引生成器幂等且按 sampleId 升序', () => {
  const sampleFiles = Object.entries(BASE_SAMPLES).map(([name, text]) => ({ path: name, text }))
  const first = buildGoldenIndex(sampleFiles)
  const second = buildGoldenIndex([...sampleFiles].reverse())
  assert.deepEqual(first.errors, [])
  assert.equal(renderGoldenIndex(first.index), renderGoldenIndex(second.index))
  const ids = first.index.samples.map(sample => sample.sampleId)
  assert.deepEqual(ids, [...ids].sort())
  assert.equal(first.index.counts.total, 3)
})

test('18. sampleId 前缀重算规则与夹具自洽', () => {
  for (const text of Object.values(BASE_SAMPLES)) {
    const sample = JSON.parse(text)
    const match = /^(.*)-r(\d+)$/.exec(sample.sampleId)
    assert.ok(match, `${sample.sampleId} 必须匹配 ^[a-z0-9-]+-r\\d+$`)
    assert.equal(match[1], goldenIdPrefix(sample), `${sample.sampleId} 的前缀必须能由字段重算`)
  }
})
