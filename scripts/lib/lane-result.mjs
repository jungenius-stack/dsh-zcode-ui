/**
 * 统一结果模型（2026-12-03，阶段 1.7）。
 *
 * 目标：所有 lane 用同一种结果说话，门禁只看这一份汇总。
 *
 *   PASS / FAIL / SKIP / NOT_APPLICABLE / BLOCKED
 *
 * 每条结果必须带 lane、检查名、原因；NOT_APPLICABLE 还必须带到期日。
 * 规则：
 *   - 关键 lane 的 SKIP 一律阻断；
 *   - NOT_APPLICABLE 必须来自 scripts/lane-allowlist.json（带理由与到期日）；
 *   - 允许清单到期 → 自动 FAIL；
 *   - SKIP 若命中允许清单 → 转成 NOT_APPLICABLE（仍受到期日约束）。
 *
 * 本模块不跑检查、不写文件；gate.mjs / gate-host.mjs 只负责采集结果。
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

export const STATUS = Object.freeze({
  PASS: 'PASS',
  FAIL: 'FAIL',
  SKIP: 'SKIP',
  NOT_APPLICABLE: 'NOT_APPLICABLE',
  BLOCKED: 'BLOCKED',
})

export const LANES = Object.freeze({
  typecheck: { label: '类型检查', critical: true },
  assertions: { label: '断言套件', critical: true },
  vitest: { label: 'vitest', critical: true },
  layout: { label: '布局脚本', critical: true },
  'semantic-baseline': { label: '语义基线', critical: true },
  'artifact-manifest': { label: '产物 manifest', critical: true },
  'clean-build': { label: '干净构建', critical: true },
  sentinel: { label: '上游哨兵', critical: true },
  'design-docs': { label: '设计文档', critical: true },
  deviations: { label: '偏离登记', critical: true },
  'doc-governance': { label: '文档治理', critical: true },
  'role-diff': { label: '角色级升级 diff', critical: false },
  'anchor-governance': { label: '锚点治理账本', critical: true },
  'test-tools': { label: 'node:test 工具链', critical: true },
  'perf-lane': { label: '性能 lane', critical: false },
  'a11y-live': { label: '可访问性审计', critical: false },
  'responsive-live': { label: '响应式矩阵', critical: false },
  golden: { label: '黄金样本', critical: true },
  'gate-host': { label: '活宿主门禁', critical: true },
})

const STATUS_VALUES = new Set(Object.values(STATUS))
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

export function todayISO(now = new Date()) {
  return now.toISOString().slice(0, 10)
}

/**
 * 构造并校验一条结果。NOT_APPLICABLE 的到期日允许先留空，
 * 由 summarize() 从允许清单补齐；汇总后的结果一定带 dueDate。
 */
export function makeResult({ lane, check, status, reason, dueDate }) {
  if (!LANES[lane]) throw new Error(`未知 lane：${lane}`)
  if (typeof check !== 'string' || check.trim() === '') throw new Error(`${lane} 的结果缺少检查名`)
  if (!STATUS_VALUES.has(status)) throw new Error(`${lane}/${check} 的状态非法：${status}`)
  if (typeof reason !== 'string' || reason.trim() === '') throw new Error(`${lane}/${check} 缺少原因`)
  if (status !== STATUS.NOT_APPLICABLE && dueDate !== undefined) {
    throw new Error(`${lane}/${check} 只有 NOT_APPLICABLE 才带到期日`)
  }
  if (dueDate !== undefined && !DATE_PATTERN.test(dueDate)) {
    throw new Error(`${lane}/${check} 的到期日必须是 YYYY-MM-DD：${dueDate}`)
  }
  return { lane, check, status, reason, ...(dueDate === undefined ? {} : { dueDate }) }
}

/** 读取允许清单；格式错误直接抛错（配置错误不应被当成通过）。 */
export function loadAllowlist(root) {
  const path = join(root, 'scripts/lane-allowlist.json')
  const data = JSON.parse(readFileSync(path, 'utf8'))
  if (data.schemaVersion !== 1) throw new Error(`允许清单 schemaVersion 必须是 1，实际 ${data.schemaVersion}`)
  if (!Array.isArray(data.entries)) throw new Error('允许清单 entries 必须是数组')
  for (const entry of data.entries) {
    if (!LANES[entry.lane]) throw new Error(`允许清单 lane 未知：${entry.lane}`)
    if (typeof entry.check !== 'string' || entry.check.trim() === '') {
      throw new Error(`允许清单 ${entry.lane} 缺少 check`)
    }
    if (typeof entry.reason !== 'string' || entry.reason.trim() === '') {
      throw new Error(`允许清单 ${entry.lane}/${entry.check} 缺少 reason`)
    }
    if (!DATE_PATTERN.test(entry.dueDate ?? '')) {
      throw new Error(`允许清单 ${entry.lane}/${entry.check} 缺少合法 dueDate`)
    }
  }
  return data.entries
}

function findAllowlistEntry(allowlist, lane, check) {
  const candidates = allowlist
    .filter(entry => entry.lane === lane && (check === entry.check || check.startsWith(entry.check)))
    .sort((a, b) => b.check.length - a.check.length)
  return candidates[0] ?? null
}

function applyAllowlist(result, allowlist, today) {
  if (result.status !== STATUS.SKIP && result.status !== STATUS.NOT_APPLICABLE) return result
  const entry = findAllowlistEntry(allowlist, result.lane, result.check)
  if (entry === null) {
    // 未登记的 N/A 不能静默豁免；未登记的 SKIP 保持 SKIP（关键 lane 会阻断）。
    if (result.status === STATUS.NOT_APPLICABLE) {
      return { ...result, status: STATUS.FAIL, reason: `NOT_APPLICABLE 未登记允许清单：${result.reason}` }
    }
    return result
  }
  if (entry.dueDate < today) {
    return {
      ...result,
      status: STATUS.FAIL,
      reason: `允许清单已到期（${entry.dueDate}）：${entry.reason}`,
    }
  }
  return {
    ...result,
    status: STATUS.NOT_APPLICABLE,
    reason: entry.reason,
    dueDate: entry.dueDate,
  }
}

/**
 * 汇总结果。返回 { ok, exitCode, results, lanes, totals, criticalSkips, failures }。
 * ok 的条件：没有 FAIL / BLOCKED，且关键跳过数为 0。
 */
export function summarize(rawResults, { allowlist = [], today = todayISO() } = {}) {
  const results = rawResults.map(result => applyAllowlist(makeResult(result), allowlist, today))
  for (const result of results) {
    if (result.status === STATUS.NOT_APPLICABLE && !DATE_PATTERN.test(result.dueDate ?? '')) {
      throw new Error(`${result.lane}/${result.check} 的 NOT_APPLICABLE 汇总后仍缺少到期日`)
    }
  }

  const laneIds = Object.keys(LANES).filter(lane => results.some(result => result.lane === lane))
  const lanes = laneIds.map(id => {
    const items = results.filter(result => result.lane === id)
    const count = status => items.filter(item => item.status === status).length
    const pass = count(STATUS.PASS)
    const fail = count(STATUS.FAIL)
    const skip = count(STATUS.SKIP)
    const notApplicable = count(STATUS.NOT_APPLICABLE)
    const blocked = count(STATUS.BLOCKED)
    return {
      id,
      label: LANES[id].label,
      total: items.length,
      executed: pass + fail + blocked,
      pass,
      fail,
      skip,
      notApplicable,
      blocked,
      criticalSkips: items.filter(item => item.status === STATUS.SKIP && LANES[id].critical).length,
    }
  })

  const totals = lanes.reduce((sum, lane) => ({
    total: sum.total + lane.total,
    executed: sum.executed + lane.executed,
    pass: sum.pass + lane.pass,
    fail: sum.fail + lane.fail,
    skip: sum.skip + lane.skip,
    notApplicable: sum.notApplicable + lane.notApplicable,
    blocked: sum.blocked + lane.blocked,
  }), { total: 0, executed: 0, pass: 0, fail: 0, skip: 0, notApplicable: 0, blocked: 0 })

  const criticalSkips = lanes.reduce((sum, lane) => sum + lane.criticalSkips, 0)
  const failures = results.filter(result => result.status === STATUS.FAIL || result.status === STATUS.BLOCKED)
  const ok = failures.length === 0 && criticalSkips === 0

  return { ok, exitCode: ok ? 0 : 1, results, lanes, totals, criticalSkips, failures }
}

/** 每 lane 一行：执行数 / PASS / FAIL / SKIP / N/A / BLOCKED。 */
export function formatSummary(summary) {
  const header = [
    'lane'.padEnd(20),
    '执行'.padStart(4),
    'PASS'.padStart(5),
    'FAIL'.padStart(5),
    'SKIP'.padStart(5),
    'N/A'.padStart(5),
    'BLOCKED'.padStart(8),
  ].join(' ')
  const lines = ['', '== 结果汇总（PASS / FAIL / SKIP / NOT_APPLICABLE / BLOCKED）==', header]
  for (const lane of summary.lanes) {
    lines.push([
      lane.id.padEnd(20),
      String(lane.executed).padStart(4),
      String(lane.pass).padStart(5),
      String(lane.fail).padStart(5),
      String(lane.skip).padStart(5),
      String(lane.notApplicable).padStart(5),
      String(lane.blocked).padStart(8),
    ].join(' '))
  }
  lines.push([
    'TOTAL'.padEnd(20),
    String(summary.totals.executed).padStart(4),
    String(summary.totals.pass).padStart(5),
    String(summary.totals.fail).padStart(5),
    String(summary.totals.skip).padStart(5),
    String(summary.totals.notApplicable).padStart(5),
    String(summary.totals.blocked).padStart(8),
  ].join(' '))

  const details = summary.results.filter(result => result.status !== STATUS.PASS)
  if (details.length > 0) {
    lines.push('', '非 PASS 明细：')
    for (const result of details) {
      const due = result.dueDate ? `（到期 ${result.dueDate}）` : ''
      lines.push(`  ${result.status.padEnd(15)} [${result.lane}] ${result.check} — ${result.reason}${due}`)
    }
  }

  lines.push('', `关键跳过：${summary.criticalSkips}`)
  lines.push(`结论：${summary.ok ? '通过' : '未通过'}`)
  return lines.join('\n')
}

/**
 * 把一条 compat check 文本分类成结果状态。
 *
 * 三种前缀，优先级从高到低：
 *   `⚠ 跳过`   → SKIP（该检查本次没执行）
 *   `⚠ 未验证` → SKIP（该验但没验成；语义仍是"没真正执行"，不是"不适用"）
 *   其余        → PASS
 *
 * 两种 SKIP 都走允许清单：必须显式登记 reason + dueDate，不会静默放行。
 * 这里刻意不引入 NOT_APPLICABLE —— N/A 表示"不适用"，未验证是"该验没验成"。
 */
export function classifyCompatCheck(check) {
  const text = String(check)
  if (text.includes('⚠ 跳过')) return { status: STATUS.SKIP, reason: text }
  if (text.includes('⚠ 未验证')) return { status: STATUS.SKIP, reason: text }
  return { status: STATUS.PASS, reason: 'ok' }
}

/**
 * compat harness 的 checks → 结果。
 * 分类规则见 {@link classifyCompatCheck}；SKIP 是否可豁免交给允许清单。
 */
export function compatChecksToResults(checks) {
  return checks.map(check => {
    const text = String(check)
    const { status, reason } = classifyCompatCheck(text)
    return makeResult({
      lane: 'gate-host',
      check: text,
      status,
      reason,
    })
  })
}
