/**
 * 锚点治理门禁（阶段 6.2）。
 *
 * 为什么需要它：`src/client/host-anchor-contract.ts` 只回答「源码用了哪些宿主锚点」，
 * 不回答「它凭什么存在、失效时缺什么、什么时候该删、谁负责」。没有后四项，
 * 新增锚点的人不需要做任何决策，6.4 的适配器退役也就没有输入。
 *
 * 本文件守三件事：
 *   1. **集合一致**：契约里的每个锚点在治理账本里有且只有一条，反之亦然。
 *   2. **字段齐全且合法**：id / classification / owner / fallback / retireWhen / reviewBy /
 *      consumedBy / components 全部存在且按枚举取值；`unknown` 必须写原因。
 *   3. **reviewBy 未过期**：过期即红，逼着人要么续期要么按 retireWhen 退役。
 *
 * 另有一条「新增锚点成本」断言：账本条目数不得低于契约锚点数，且每个新锚点都必须
 * 至少触达一个源码文件——防止有人只往登记表里塞锚点、不留使用点。
 *
 * 设计取舍：校验器**不**要求 owner 已知。当前 node_modules 只有最低支持版本
 * （0.2.0-rc.2）的宿主包，活体 0.2.1-rc.2 的哈希无法在此归属；把「不知道」判红
 * 会逼着人编数据。所以 unknown 合法，但指标里单独计数（见 scripts/anchor-governance.mjs）。
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  CLASSIFICATIONS,
  FIELD_SOURCES,
  LEDGER_PATH,
  ledgerMetrics,
  verifyLedger,
} from '../scripts/anchor-governance.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const ledger = JSON.parse(readFileSync(resolve(root, LEDGER_PATH), 'utf8'))
const { errors, warnings } = verifyLedger(ledger)

assert.deepEqual(errors, [], `锚点治理账本不合格：\n${errors.join('\n')}\n（跑 node --import tsx scripts/anchor-governance.mjs --write 重建）`)

const metrics = ledgerMetrics(ledger)
assert.ok(metrics.total >= 60, `治理条目太少（${metrics.total} 条），账本形同虚设`)
assert.equal(metrics.classification['hard-check'] > 0, true, '必须至少有一个 hard-check 锚点：运行时自检才不是空转')

// 分类覆盖：三档都要有实际条目，否则分类只是三个没人用的词。
for (const classification of CLASSIFICATIONS) {
  assert.ok(metrics.classification[classification] > 0, `classification ${classification} 没有任何条目`)
}

// 字段来源覆盖：extracted 必须占多数，否则说明账本基本靠推断，价值有限。
assert.ok(
  metrics.fallback.extracted > metrics.total * 0.6,
  `fallback 从源提取的比例太低（${metrics.fallback.extracted}/${metrics.total}），治理表正在退化成分不清的复述`,
)
type LedgerEntry = {
  readonly id: string
  readonly anchor: string
  readonly classification: string
  readonly consumedBy: readonly string[]
  readonly components: readonly string[]
  readonly owner: { readonly source: string }
  readonly fallback: { readonly source: string }
  readonly retireWhen: { readonly source: string }
}
const entries = (ledger as { entries: LedgerEntry[] }).entries
const withoutConsumers = entries.filter(entry => entry.consumedBy.length === 0)

assert.ok(metrics.withComponents > 0, '没有任何锚点映射到组件状态，6.2 的「补角色/组件/矩阵映射」没有落地')
assert.equal(withoutConsumers.length, 0, `有 ${withoutConsumers.length} 个锚点在源码里找不到使用点：${withoutConsumers.map(entry => entry.anchor).join(', ')}`)

// 每个字段的来源都在枚举内（verifyLedger 已查，这里再锁一次账本结构，防止有人手改绕过）。
for (const entry of ledger.entries) {
  for (const field of ['owner', 'fallback', 'retireWhen']) {
    assert.ok(FIELD_SOURCES.includes(entry[field].source), `${entry.id}（${entry.anchor}）的 ${field}.source 非法`)
  }
}

// 告警不阻断，但要让人看见。
for (const warning of warnings) console.log(`⚠ ${warning}`)

/*
 * owner 的三档必须都表达出来，且 weak 线索不能冒充归属。
 *
 * 背景：仓库 node_modules 只有最低支持版本（0.2.0-rc.2，哈希 eGxaPq_），活体跑 0.2.1-rc.2
 * （哈希 JXrxFq_）。`npm run anchors:rebuild` 会先解活体包再算归属，此时带哈希的锚点能真归属。
 * 但**裸块名**（`titleCluster`、`themeCube`）即使只在活体某一个包里出现，也不能算归属：
 * 块名不携带所属模块信息，换一个构建就可能出现在别的包。账本用 basis 字段区分这两者。
 */
type OwnerEntry = LedgerEntry & {
  readonly owner: {
    readonly source: string
    readonly confident?: boolean
    readonly basis?: string
    readonly reason?: string
    readonly origins?: readonly string[]
    readonly packages: readonly string[]
  }
}
const ownerEntries = entries as OwnerEntry[]
const confident = ownerEntries.filter(entry => entry.owner.confident === true)
const weak = ownerEntries.filter(entry => entry.owner.basis === 'weak')
const unknown = ownerEntries.filter(entry => entry.owner.source === 'unknown' && entry.owner.basis === undefined)

assert.equal(confident.length, metrics.owner.extracted, 'owner.confident 为真的条目数必须与 metrics.owner.extracted 一致')
for (const entry of confident) {
  assert.equal(entry.owner.basis, 'hash', `${entry.anchor} 声称归属可信，但 basis 不是 hash`)
  assert.ok(entry.owner.packages.length > 0, `${entry.anchor} 声称归属可信，但没有包名`)
}
for (const entry of weak) {
  assert.equal(entry.owner.source, 'unknown', `${entry.anchor} 是裸块名线索，不能算已知归属`)
  assert.equal(typeof entry.owner.reason, 'string', `${entry.anchor} 标了 weak 但没有说明`)
}
for (const entry of unknown) {
  assert.equal(typeof entry.owner.reason, 'string', `${entry.anchor} 归属未知但没写原因`)
}

// 若账本是从活体包建的（owner.extracted > 0），必须真的解开了带哈希的那批：
// 轮次导航的 JXrxFq_* 是活体 0.2.1-rc.2 的哈希，仓库 node_modules 里一个都不存在。
const turnRail = ownerEntries.filter(entry => entry.anchor.startsWith('JXrxFq_'))
assert.ok(turnRail.length > 0, '账本里应该有 JXrxFq_* 锚点')

/*
 * 这一条不能写成 `if (metrics.owner.extracted > 0) { … }`：降级重建时 extracted 会一起变成 0，
 * 条件直接把检查跳过，账本悄悄退回「全部 unknown」也没人拦——第一版就是这样假绿的。
 * 正确写法是反过来：JXrxFq_* 是活体 0.2.1-rc.2 的哈希，只要它出现在账本里，
 * 就说明账本应当带着活体归属信息；解不开就是退化了，直接红。
 */
const resolved = turnRail.filter(entry => entry.owner.confident === true)
assert.equal(
  resolved.length,
  turnRail.length,
  `JXrxFq_* 必须全部归属成功（${resolved.length}/${turnRail.length}）。`
  + ' 这些是活体 0.2.1-rc.2 的哈希，仓库 node_modules（0.2.0-rc.2）里一个都没有：'
  + ' 归属为 0 说明账本被降级重建过，跑 npm run anchors:rebuild 而不是裸的 --write。',
)
assert.ok(
  resolved.every(entry => (entry.owner.origins ?? []).includes('live-asar')),
  'JXrxFq_* 的归属必须标 origins: live-asar，否则无法区分「活体核实过」与「从旧包猜的」',
)

console.log(
  `✓ anchor-governance: ${metrics.total} 条 / hard-check ${metrics.classification['hard-check']}`
  + ` · warning ${metrics.classification.warning} · reference ${metrics.classification.reference}`
  + ` / owner 哈希归属 ${confident.length} · 裸块名线索 ${weak.length} · 未知 ${unknown.length}`
  + ` / fallback 提取 ${metrics.fallback.extracted} 推断 ${metrics.fallback.inferred} 未知 ${metrics.fallback.unknown}`,
)
