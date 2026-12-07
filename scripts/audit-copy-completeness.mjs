#!/usr/bin/env node
/**
 * 照抄完成度统计（`docs/design-language/COPY-COMPLETENESS.md` 的数字来源）。
 *
 * ## 它回答什么
 *
 * 「ZCode 里能照搬的值，搬到什么程度了」——只算值，不算设计意图。
 *
 * ## 判据（每条都可机械复算，不猜）
 *
 * 对 `model.json` 的每个角色：
 *   - **inMatrix**：被 `components.json` 的任一状态 `roleRefs` 引用；
 *   - **consumed**：`consumption.consumedBy` 非空且**不含**自述未用的措辞
 *     （「未建立 / 无消费 / 未实现 / 存档」等）；
 *   - **notBuilt**：`consumedBy` 自述「未建立令牌」或「无同名消费」；
 *   - **empty**：`consumedBy` 为空。
 *
 * 为什么要把「consumedBy 自述未用」单独拎出来：早期版本只看「非空」，
 * 于是把 `typography.leadingTight`（原文写着「未建立对应令牌」）算成「已在用」——
 * 一个自述未建的条目被统计成已完成，这是最典型的假绿。
 *
 * ## 用法
 *
 *   node --import tsx scripts/audit-copy-completeness.mjs
 *   node --import tsx scripts/audit-copy-completeness.mjs --json
 *
 * 退出码：0 统计完成（不判定通过与否——完成度是报告，不是门禁）。
 */
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const readJson = path => JSON.parse(readFileSync(resolve(ROOT, path), 'utf8'))

/** `consumedBy` 里出现这些词，说明该角色其实没被插件的值体系消费。 */
const NOT_BUILT = /未建立|无同名消费|无消费|未使用|仅登记|存档|未实现|无可|无对应/
/** 这些措辞明确表示「没有对应物可抄」，不算缺口。 */
const NO_COUNTERPART = /插件未实现|不判缺陷|不是视觉值|宿主|平台|选择器/

export function audit() {
  const model = readJson('docs/design-language/model.json')
  const components = readJson('docs/design-language/components.json')
  const inMatrix = new Set(components.components.flatMap(component => component.states.flatMap(state => state.roleRefs ?? [])))

  const buckets = { inMatrix: [], consumedOnly: [], notBuilt: [], empty: [], noCounterpart: [] }
  for (const role of model.roles) {
    if (inMatrix.has(role.id)) { buckets.inMatrix.push(role.id); continue }
    const text = (role.consumption?.consumedBy ?? []).join(' | ').trim()
    if (text === '') { buckets.empty.push(role.id); continue }
    if (NOT_BUILT.test(text)) {
      // 自述未建，但如果同时说明「宿主无此物」，归为无对应物而不是缺口。
      if (NO_COUNTERPART.test(text) || NO_COUNTERPART.test(role.description ?? '')) buckets.noCounterpart.push({ id: role.id, why: text })
      else buckets.notBuilt.push({ id: role.id, why: text })
      continue
    }
    buckets.consumedOnly.push(role.id)
  }

  return {
    total: model.roles.length,
    referenceOnly: model.roles.filter(role => role.referenceOnly === true).length,
    counts: {
      inMatrix: buckets.inMatrix.length,
      consumedOnly: buckets.consumedOnly.length,
      notBuilt: buckets.notBuilt.length,
      empty: buckets.empty.length,
      noCounterpart: buckets.noCounterpart.length,
    },
    // 「值已搬进源码」= 进了矩阵 + 源码在消费（两种口径都算搬了）。
    copied: buckets.inMatrix.length + buckets.consumedOnly.length,
    gaps: buckets.notBuilt,
    emptyRoles: buckets.empty,
    noCounterpart: buckets.noCounterpart,
  }
}

const isMain = process.argv[1] !== undefined && import.meta.url.endsWith(process.argv[1].replace(/^.*\//, '/'))
if (isMain) {
  const result = audit()
  if (process.argv.includes('--json')) {
    console.log(JSON.stringify(result, null, 2))
  } else {
    console.log(`· 照抄完成度：${result.copied}/${result.total} 个角色的值已进入插件源码`)
    console.log(`  在组件矩阵内 ${result.counts.inMatrix} / 仅源码消费 ${result.counts.consumedOnly}`)
    console.log(`  自述未建令牌 ${result.counts.notBuilt} / consumedBy 为空 ${result.counts.empty} / 宿主无对应物 ${result.counts.noCounterpart}`)
    for (const gap of result.gaps) console.log(`  ✗ ${gap.id}：${gap.why.slice(0, 80)}`)
    for (const id of result.emptyRoles) console.log(`  ? ${id}：consumedBy 为空`)
  }
}
