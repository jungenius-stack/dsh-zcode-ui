/**
 * 1.7 回归：统一结果模型。
 *
 * 覆盖：
 *   - 每个 lane 注入一次 SKIP → exitCode 1；
 *   - N/A 未登记 / 到期 → FAIL；登记且未到期 → 不阻断；
 *   - SKIP 命中允许清单 → 转 N/A；未命中 → 阻断；
 *   - compat checks 的「⚠ 跳过」处理；
 *   - 允许清单格式校验。
 */
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import {
  LANES,
  STATUS,
  compatChecksToResults,
  formatSummary,
  loadAllowlist,
  makeResult,
  summarize,
  todayISO,
} from '../scripts/lib/lane-result.mjs'

const REPO = dirname(dirname(fileURLToPath(import.meta.url)))
const TODAY = '2026-12-03'
const FUTURE = '2099-12-31'
const PAST = '2000-01-01'

test('makeResult 校验 lane / 检查名 / 原因 / 到期日', () => {
  assert.throws(() => makeResult({ lane: 'nope', check: 'x', status: STATUS.PASS, reason: 'ok' }), /未知 lane/)
  assert.throws(() => makeResult({ lane: 'sentinel', check: '', status: STATUS.PASS, reason: 'ok' }), /缺少检查名/)
  assert.throws(() => makeResult({ lane: 'sentinel', check: 'x', status: STATUS.PASS, reason: '' }), /缺少原因/)
  assert.throws(() => makeResult({ lane: 'sentinel', check: 'x', status: STATUS.PASS, reason: 'ok', dueDate: FUTURE }), /只有 NOT_APPLICABLE/)
  assert.doesNotThrow(() => makeResult({ lane: 'sentinel', check: 'x', status: STATUS.NOT_APPLICABLE, reason: '不适用', dueDate: FUTURE }))
})

test('关键 lane 注入 SKIP 必须阻断；非关键 lane 只记录不阻断', () => {
  for (const [lane, meta] of Object.entries(LANES)) {
    const result = makeResult({ lane, check: `${lane}-注入检查`, status: STATUS.SKIP, reason: '注入跳过' })
    const summary = summarize([result], { allowlist: [], today: TODAY })
    // criticalSkips 只统计关键 lane 的 SKIP（见 summarize 实现）。
    if (meta.critical) {
      assert.ok(summary.criticalSkips >= 1, `${lane} 的关键跳过计数必须 > 0`)
      assert.equal(summary.exitCode, 1, `关键 lane ${lane} 的 SKIP 必须阻断`)
      assert.equal(summary.ok, false)
    } else {
      // 非关键 lane（如 role-diff 这类诊断工具）：SKIP 计入 skip 总数，但不阻断门禁。
      assert.equal(summary.criticalSkips, 0, `非关键 lane ${lane} 不应计入关键跳过`)
      assert.ok(summary.totals.skip >= 1, `非关键 lane ${lane} 的 SKIP 仍须被记录`)
      assert.equal(summary.ok, true, `非关键 lane ${lane} 的 SKIP 不应单独阻断`)
    }
  }
})

test('N/A 未登记允许清单 → FAIL', () => {
  const result = makeResult({ lane: 'sentinel', check: 'no-zcode', status: STATUS.NOT_APPLICABLE, reason: '无 ZCode' })
  const summary = summarize([result], { allowlist: [], today: TODAY })
  assert.equal(summary.ok, false)
  assert.equal(summary.results[0].status, STATUS.FAIL)
  assert.match(summary.results[0].reason, /未登记允许清单/)
})

test('N/A 到期自动变 FAIL', () => {
  const allowlist = [{ lane: 'sentinel', check: 'no-zcode', reason: 'CI 无 ZCode', dueDate: PAST }]
  const result = makeResult({ lane: 'sentinel', check: 'no-zcode', status: STATUS.NOT_APPLICABLE, reason: '无 ZCode' })
  const summary = summarize([result], { allowlist, today: TODAY })
  assert.equal(summary.ok, false)
  assert.equal(summary.results[0].status, STATUS.FAIL)
  assert.match(summary.results[0].reason, /已到期/)
})

test('普通 N/A（已登记、未到期）不阻断', () => {
  const allowlist = [{ lane: 'sentinel', check: 'no-zcode', reason: 'CI 无 ZCode', dueDate: FUTURE }]
  const result = makeResult({ lane: 'sentinel', check: 'no-zcode', status: STATUS.NOT_APPLICABLE, reason: '无 ZCode' })
  const summary = summarize([result], { allowlist, today: TODAY })
  assert.equal(summary.ok, true)
  assert.equal(summary.exitCode, 0)
  assert.equal(summary.results[0].status, STATUS.NOT_APPLICABLE)
  assert.equal(summary.results[0].dueDate, FUTURE)
  assert.equal(summary.totals.notApplicable, 1)
})

test('SKIP 命中允许清单 → 转 N/A；未命中 → 阻断', () => {
  const entry = {
    lane: 'gate-host',
    check: '⚠ 跳过「官方轮次导航预览」',
    reason: '隔离夹具会话无轮次',
    dueDate: FUTURE,
  }
  const results = compatChecksToResults(['普通检查', '⚠ 跳过「官方轮次导航预览」：无轮次'])

  const blocked = summarize(results, { allowlist: [], today: TODAY })
  assert.equal(blocked.ok, false)
  assert.equal(blocked.criticalSkips, 1)

  const allowed = summarize(results, { allowlist: [entry], today: TODAY })
  assert.equal(allowed.ok, true)
  assert.equal(allowed.results[1].status, STATUS.NOT_APPLICABLE)
  assert.equal(allowed.results[1].dueDate, FUTURE)
})

// ── 4.2-fix：三种前缀分类（`⚠ 跳过` / `⚠ 未验证` / 其余）────────────────────
// `⚠ 未验证` 必须归 SKIP 而不是 PASS：它是"该验没验成"，不是"通过"。

test('分类：`⚠ 跳过` 前缀 → SKIP，reason 是原文', () => {
  const [result] = compatChecksToResults(['⚠ 跳过「官方轮次导航预览」：本次未启用确定性轮次'])
  assert.equal(result.status, STATUS.SKIP)
  assert.match(result.reason, /⚠ 跳过/)
})

test('分类：`⚠ 未验证` 前缀 → SKIP，不静默算 PASS', () => {
  const text = '⚠ 未验证「官方更多操作入口及 Session ZIP 下载」：宿主未发出 download 事件'
  const [result] = compatChecksToResults([text])
  assert.equal(result.status, STATUS.SKIP, '`⚠ 未验证` 必须归 SKIP，不能是 PASS')
  assert.equal(result.reason, text, 'reason 必须是原文，供允许清单登记')
})

test('分类：普通文本 → PASS，reason 为 ok', () => {
  const [result] = compatChecksToResults(['真实长消息无展开覆盖、官方轮次导航预览向右并保留动画'])
  assert.equal(result.status, STATUS.PASS)
  assert.equal(result.reason, 'ok')
})

test('分类：混合三条 → SKIP / SKIP / PASS，SKIP 的 reason 是原文', () => {
  const skipText = '⚠ 跳过「官方轮次导航预览」：本次未启用确定性轮次'
  const unverifiedText = '⚠ 未验证「官方更多操作入口及 Session ZIP 下载」：未发出 download 事件'
  const passText = '设置页打开、Escape 关闭与焦点恢复'
  const results = compatChecksToResults([skipText, unverifiedText, passText])
  assert.deepEqual(results.map(result => result.status), [STATUS.SKIP, STATUS.SKIP, STATUS.PASS])
  assert.equal(results[0].reason, skipText)
  assert.equal(results[1].reason, unverifiedText)
})

test('BLOCKED 一律阻断', () => {
  const result = makeResult({ lane: 'vitest', check: 'report', status: STATUS.BLOCKED, reason: '没有 JSON 报告' })
  const summary = summarize([result], { allowlist: [], today: TODAY })
  assert.equal(summary.ok, false)
  assert.equal(summary.exitCode, 1)
  assert.equal(summary.totals.blocked, 1)
})

test('汇总输出包含每 lane 计数、关键跳过与结论', () => {
  const results = [
    makeResult({ lane: 'assertions', check: 'a', status: STATUS.PASS, reason: 'ok' }),
    makeResult({ lane: 'assertions', check: 'b', status: STATUS.SKIP, reason: '跳过' }),
    makeResult({ lane: 'sentinel', check: 'no-zcode', status: STATUS.NOT_APPLICABLE, reason: '无 ZCode' }),
  ]
  const allowlist = [{ lane: 'sentinel', check: 'no-zcode', reason: 'CI 无 ZCode', dueDate: FUTURE }]
  const summary = summarize(results, { allowlist, today: TODAY })
  const text = formatSummary(summary)
  assert.match(text, /assertions/)
  assert.match(text, /sentinel/)
  assert.match(text, /关键跳过：1/)
  assert.match(text, /结论：未通过/)
  assert.match(text, /N\/A/)
})

test('允许清单缺 dueDate 直接报错', () => {
  const root = mkdtempSync(join(tmpdir(), 'dcu-allowlist-'))
  mkdirSync(join(root, 'scripts'), { recursive: true })
  writeFileSync(join(root, 'scripts', 'lane-allowlist.json'), JSON.stringify({
    schemaVersion: 1,
    entries: [{ lane: 'sentinel', check: 'no-zcode', reason: '无 ZCode' }],
  }))
  assert.throws(() => loadAllowlist(root), /dueDate/)
  rmSync(root, { recursive: true, force: true })
})

test('仓库允许清单条目合法且未过期', () => {
  const entries = loadAllowlist(REPO)
  // 下限是"不许被误删到几乎清空"的守卫，不是精确计数。
  // 2026-12-06（4.2）：gate-host 那条 reason 被改写为"仅在 DCU_SEED_ROUNDS=0 时命中"，
  // 条目本身保留，总数仍为 7，因此下限维持 7。
  assert.ok(entries.length >= 7)
  for (const entry of entries) {
    assert.ok(entry.dueDate >= todayISO(), `${entry.lane}/${entry.check} 已过期（${entry.dueDate}）`)
  }
})

test('两条门禁都用统一汇总决定退出码', () => {
  const gate = readFileSync(join(REPO, 'scripts', 'gate.mjs'), 'utf8')
  assert.match(gate, /summarize\(results, \{ allowlist \}\)/)
  assert.match(gate, /process\.exit\(summary\.exitCode\)/)
  assert.match(gate, /tests\/run-assertions\.mjs', '--json'/)

  const host = readFileSync(join(REPO, 'scripts', 'gate-host.mjs'), 'utf8')
  assert.match(host, /compatChecksToResults\(checks\)/)
  assert.match(host, /process\.exit\(summary\.exitCode\)/)
})
