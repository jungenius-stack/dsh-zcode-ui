#!/usr/bin/env node
/**
 * 把偏离登记反向链接到组件矩阵（阶段 2「矩阵与基线中的偏离结论解析到 D-ID」）。
 *
 * ## 为什么需要它
 *
 * `deviations.json` 的 42 条记录每条都有 `componentRefs`（它影响哪些组件），
 * 但 `components.json` 的 60 个状态里 `deviationIds` **全是空的**——正向有、反向没有。
 * 后果：从组件出发查不到「这个状态为什么和 ZCode 不一样」，只能反着翻 42 条记录。
 *
 * 本脚本按 `componentRefs` 反向填 `deviationIds`，让两边对得上。
 *
 * ## 写到哪一级
 *
 * `components.schema.json` 只给 **state** 定义了 `deviationIds`，组件对象没有这个字段
 * （`additionalProperties: false`，写上去会被 schema 拒绝——第一版就是这么撞的）。
 * 所以链接写在组件的**适用状态**（`applicable: true`）上：
 *   · 一条偏离若横跨组件，它就出现在该组件所有适用状态里；
 *   · `applicable: false` 的状态不写——schema 要求它们在 `roleRefs` 为空的同时保持
 *     `coverage: none`，往里塞偏离会制造「不存在的状态也有偏离」这种假精度。
 *
 * ## 用法
 *
 *   node scripts/link-deviations.mjs          # 校验（不一致即退出 1）
 *   node scripts/link-deviations.mjs --write  # 从偏离表重建组件级 deviationIds
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
export const COMPONENTS_PATH = 'docs/design-language/components.json'
export const DEVIATIONS_PATH = 'docs/design-language/deviations.json'

const readJson = path => JSON.parse(readFileSync(resolve(ROOT, path), 'utf8'))

/** 从偏离表算出「组件 → 偏离 ID 列表」。只读 componentRefs，不猜。 */
export function expectedLinks() {
  const deviations = readJson(DEVIATIONS_PATH)
  const records = deviations.records ?? []
  const map = new Map()
  for (const record of records) {
    if (typeof record.id !== 'string') continue
    for (const component of record.componentRefs ?? []) {
      if (!map.has(component)) map.set(component, [])
      map.get(component).push(record.id)
    }
  }
  // 排序保证确定性：同一输入永远得到同一份 JSON。
  for (const ids of map.values()) ids.sort()
  return map
}

/** 组件级 deviationIds 应写在哪：组件对象的顶层字段（不是每个状态）。 */
export function applyLinks(write) {
  const components = readJson(COMPONENTS_PATH)
  const expected = expectedLinks()
  const problems = []
  for (const component of components.components ?? []) {
    const want = expected.get(component.id) ?? []
    for (const state of component.states ?? []) {
      // 不适用状态不写偏离（见文件头）。
      const target = state.applicable === true ? want : []
      const had = Array.isArray(state.deviationIds) ? state.deviationIds : []
      if (JSON.stringify(had) !== JSON.stringify(target)) {
        if (write) state.deviationIds = target
        else problems.push(`${component.id}/${state.id}：deviationIds 是 [${had.join(',')}]，偏离表要求 [${target.join(',')}]`)
      }
    }
  }
  for (const id of expected.keys()) {
    if (!(components.components ?? []).some(component => component.id === id)) {
      problems.push(`偏离表引用了不存在的组件：${id}`)
    }
  }
  if (write && problems.length === 0) {
    writeFileSync(resolve(ROOT, COMPONENTS_PATH), `${JSON.stringify(components, null, 2)}\n`)
  }
  return problems
}

const isMain = process.argv[1] !== undefined && import.meta.url.endsWith(process.argv[1].replace(/^.*\//, '/'))
if (isMain) {
  const write = process.argv.includes('--write')
  const problems = applyLinks(write)
  if (write) {
    const expected = expectedLinks()
    const total = [...expected.values()].reduce((sum, ids) => sum + ids.length, 0)
    console.log(`✓ 已按偏离表重建组件级 deviationIds：${expected.size} 个组件 / ${total} 条链接`)
  } else if (problems.length > 0) {
    for (const problem of problems) console.error(`✗ ${problem}`)
    console.error('  跑 node scripts/link-deviations.mjs --write 重建')
    process.exit(1)
  } else {
    const expected = expectedLinks()
    const total = [...expected.values()].reduce((sum, ids) => sum + ids.length, 0)
    console.log(`✓ 偏离链接一致：${expected.size} 个组件 / ${total} 条链接`)
  }
}
