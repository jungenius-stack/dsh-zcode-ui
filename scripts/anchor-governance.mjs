#!/usr/bin/env node
/**
 * 锚点治理账本（阶段 6.2）。
 *
 * ## 它解决什么
 *
 * `src/client/host-anchor-contract.ts` 登记了 73 个宿主 CSS-module 锚点，但每条只有
 * `anchor` + `why` 两个字段。缺的是**决策信息**：
 *   - 这个锚点失效时界面上会少什么（fallback）；
 *   - 什么条件下必须删掉它、改用稳定契约（retireWhen）；
 *   - 谁在用它（consumedBy）、哪个组件状态依赖它（components）；
 *   - 它是硬性门禁、可观察告警，还是仅作历史备查（classification）。
 *
 * 没有这些，新增锚点时没人需要回答「它凭什么存在、什么时候该走」，6.4 的退役也就没有输入。
 *
 * ## 三档可信度（关键设计）
 *
 * 73 条逐条手写等于编数据。本账本把每个字段的来源标出来：
 *   - `extracted`：从 `why` 文本或源码里**直接读到**的（如「失效后果：…」）；
 *   - `inferred`：由机械规则推出的（如参与运行时自检 → hard-check）；
 *   - `unknown`：**无法从仓内确定**，显式标注并写明原因（如纯块名在多个宿主包命中）。
 *
 * 校验器只强求「字段存在且格式合法」，不把 `unknown` 当失败——但指标报告会分开计数，
 * 让「73/73 有字段」和「73/73 都清楚」不会混为一谈。
 *
 * ## 用法
 *
 *   node --import tsx scripts/anchor-governance.mjs            # 校验（gate / test:tools 用）
 *   node --import tsx scripts/anchor-governance.mjs --write    # 从事实重建账本
 *   node --import tsx scripts/anchor-governance.mjs --json     # 机器可读结果
 *
 * 退出码：0 通过 / 1 不一致 / 2 输入不可读。
 */
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { HOST_ANCHOR_GROUPS, UNCHECKED_HOST_ANCHORS } from '../src/client/host-anchor-contract.ts'
import { extractHostSelectorAnchors, normalizeHostSelectorAnchor } from '../src/client/host-selector-scan.ts'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
export const LEDGER_PATH = 'docs/design-language/anchor-governance.json'

export const CLASSIFICATIONS = ['hard-check', 'warning', 'reference']
export const FIELD_SOURCES = ['extracted', 'inferred', 'unknown']

/** 复核期限：进入下一个大版本前必须重看。过期即红，逼着人要么续期要么退役。 */
const REVIEW_BY_DEFAULT = '2027-06-30'
/** `reference` 类（旧版兜底 / 第三方前缀）更早复核：它们最可能是该删的那批。 */
const REVIEW_BY_REFERENCE = '2027-03-31'

const readJson = path => JSON.parse(readFileSync(resolve(ROOT, path), 'utf8'))

/** 源码里谁在引用这个锚点。只读 src/client 下除锚点模块自身的 ts/tsx。 */
function sourceConsumers() {
  const dir = resolve(ROOT, 'src/client')
  const files = readdirSync(dir)
    .filter(name => /\.(ts|tsx)$/.test(name))
    .filter(name => name !== 'host-anchor-contract.ts' && name !== 'host-selector-scan.ts')
    .map(name => ({ name, text: readFileSync(join(dir, name), 'utf8') }))
  return anchor => {
    const token = anchor
      .replace(/^\[class([*^$|~]?)=?\s*["']?/, '')
      .replace(/["'\]]$/, '')
      .replace(/^\./, '')
    return files.filter(file => file.text.includes(token)).map(file => file.name)
  }
}

/** components.json 里哪些组件状态把该锚点列进 hostAnchors。键与账本一致（走 extract）。 */
function componentMap() {
  const components = readJson('docs/design-language/components.json')
  const map = new Map()
  const list = components.components ?? components
  const keyOf = anchor => extractHostSelectorAnchors(anchor)[0] ?? normalizeHostSelectorAnchor(anchor)
  for (const [id, component] of Object.entries(list)) {
    for (const state of component.states ?? []) {
      for (const anchor of state.hostAnchors ?? []) {
        const key = keyOf(anchor)
        if (!map.has(key)) map.set(key, [])
        map.get(key).push(`${id}/${state.id}`)
      }
    }
  }
  return map
}

/**
 * 哪些宿主包产出这个锚点。
 *
 * 归属只能靠**哈希前缀**：`JXrxFq_preview` 里的 `JXrxFq` 是某个构建的 CSS-module 前缀。
 * 纯块名（`_section`、`_header`）会在多个包、多个模块里同时出现，那种情况必须记 `unknown`
 * 而不是挑一个看起来最像的——挑错比不知道更糟。
 *
 * 搜索根有两个来源，都要搜：
 *   1. 仓库 node_modules（最低支持版本 0.2.0-rc.2，哈希前缀与活体不同）；
 *   2. `--host-root` 指向的活体包目录（从 app.asar 解出，见 scripts/extract-host-packages.mjs）。
 * 每个命中都带 origin，避免「owner 已知」被读成「已在活体核实」。
 */
function hostOwners(extraRoots = []) {
  const packages = []
  const pnpm = resolve(ROOT, 'node_modules/.pnpm')
  if (existsSync(pnpm)) {
    for (const entry of readdirSync(pnpm)) {
      const match = entry.match(/^@deepseek-ai\+(dsh-client-ui-[^@]+)@/)
      if (match === null) continue
      const lib = join(pnpm, entry, 'node_modules', '@deepseek-ai', match[1], 'lib')
      if (!existsSync(lib)) continue
      const texts = readdirSync(lib)
        .filter(name => /\.(js|mjs)$/.test(name))
        .map(name => join(lib, name))
        .filter(path => statSync(path).isFile())
        .map(path => readFileSync(path, 'utf8'))
      if (texts.length > 0) packages.push({ name: match[1], origin: 'node_modules', text: texts.join('\n') })
    }
  }
  for (const root of extraRoots) {
    if (!existsSync(root)) continue
    for (const entry of readdirSync(root, { withFileTypes: true })) {
      if (!entry.isDirectory() || !entry.name.startsWith('dsh-client-ui-')) continue
      const lib = join(root, entry.name, 'lib')
      if (!existsSync(lib)) continue
      const texts = readdirSync(lib)
        .filter(name => /\.(js|mjs)$/.test(name))
        .map(name => join(lib, name))
        .filter(path => statSync(path).isFile())
        .map(path => readFileSync(path, 'utf8'))
      if (texts.length > 0) packages.push({ name: entry.name, origin: 'live-asar', text: texts.join('\n') })
    }
  }
  return anchor => {
    const token = anchor
      .replace(/^\[class([*^$|~]?)=?\s*["']?/, '')
      .replace(/["'\]]$/, '')
      .replace(/^\./, '')
    const hasHash = /^_?[A-Za-z0-9]+_[A-Za-z]/.test(token) && !/^_[A-Za-z]+$/.test(token)
    const hits = packages.filter(pkg => pkg.text.includes(token))
    const names = [...new Set(hits.map(pkg => pkg.name))]
    const origins = [...new Set(hits.map(pkg => pkg.origin))].sort()

    // 带哈希前缀 + 唯一命中：真归属。哈希是构建期的模块指纹，不会跨包重名。
    if (hasHash && names.length === 1) {
      return { packages: names, origins, confident: true, basis: 'hash' }
    }
    if (hasHash && names.length > 1) {
      return { packages: names, confident: false, reason: `该哈希串在 ${names.length} 个宿主包里出现` }
    }
    // 带哈希但一处都没命中：说明这个构建里没有它。
    if (hasHash) {
      return {
        packages: [],
        confident: false,
        reason: extraRoots.length === 0
          ? '当前 node_modules 只有最低支持版本（0.2.0-rc.2）的包；该哈希来自更新的宿主构建，用 --host-root 指向活体包可归属'
          : '当前 node_modules 与 --host-root 的活体包都没有该哈希；可能来自更早的构建或已被上游移除',
      }
    }
    /*
     * 裸块名（`titleCluster`、`themeCube`、`widthHandle`）的唯一命中**不是归属证据**：
     * 它只是「这个英文词恰好只在这一个包里出现」。同类块名换一个构建就可能出现在别的包，
     * 而且块名本身不携带所属模块的信息。所以记 `weak`：仍给出候选包，但 source 仍是 unknown，
     * 让人知道「这是线索，不是事实」。
     */
    if (names.length === 1) {
      return {
        packages: names,
        origins,
        confident: false,
        basis: 'weak',
        reason: '裸块名的唯一命中不能证明归属：块名不携带所属模块信息，换一个构建可能出现在别的包。仅作线索',
      }
    }
    return { packages: [], confident: false, reason: '纯块名会在多个宿主包与模块里重复出现，无法从已安装源码唯一归属' }
  }
}

/** 从 `why` 文本里抽「失效后果」。没写就按渲染条件推断，绝不编具体后果。 */
function extractFallback(why) {
  const match = why.match(/失效后果[：:]([^。]+)。?/)
  if (match !== null) return { value: match[1].trim(), source: 'extracted' }
  const safe = why.match(/缺失即([^（(，,。]+)/)
  if (safe !== null) return { value: `不生效（安全降级）：${safe[1].trim()}`, source: 'extracted' }
  // HOST_ANCHOR_GROUPS 的 consequence 字段本身就是「这组锚点缺失意味着什么」，
  // 只是没写成「失效后果：」前缀。它同样是仓内原文，按 extracted 记。
  if (/会(?:整块|全部|整体)?失效|会退回|只剩|失去/.test(why)) {
    return { value: why.replace(/。$/, ''), source: 'extracted' }
  }
  // 「只在 X 时渲染」只说明前置条件，不说明后果：这是当前的通用事实，不是这一条的专属后果。
  // 记 inferred 并写清「无自动告警」，不假装知道界面会缺哪一块。
  if (/只在/.test(why)) {
    return { value: '该前置条件下相关规则不生效；无运行时告警，需人工比对', source: 'inferred' }
  }
  if (/不参与自检|无法从 DOM 先验判定/.test(why)) {
    return { value: '该锚点失效时对应规则静默不生效；无运行时告警，需靠人工比对', source: 'inferred' }
  }
  return { value: 'unknown', source: 'unknown' }
}

/** 从 `why` 文本里抽「退役条件」。没写就记 review-on-host-upgrade。 */
function extractRetire(why) {
  const match = why.match(/退役条件[：:]([^。]+)。?/)
  if (match !== null) return { value: match[1].trim(), source: 'extracted' }
  return { value: 'review-on-host-upgrade（宿主提供稳定 data 属性/slot/公开服务时删除）', source: 'inferred' }
}

/**
 * 分类。只按可验证的事实推，不按重要性拍脑袋：
 *   - 参与运行时自检（HOST_ANCHOR_GROUPS）→ hard-check：缺失会打警告。
 *   - 旧版结构兜底（`IzP3Va_*`）或第三方前缀（`dsh-po-`、`ppByMG_*`、`oB5zFG_`、`icaHSq_*`）→ reference。
 *   - 其余 → warning：有安全降级或静默失效，但目前不可自动判定前置条件。
 */
function classify(anchor, inCheckedGroup) {
  if (inCheckedGroup) return 'hard-check'
  if (/^IzP3Va_/.test(anchor) || /^dsh-po-/.test(anchor) || /^(?:ppByMG|oB5zFG|icaHSq)_/.test(anchor)) return 'reference'
  return 'warning'
}

export function buildLedger({ hostRoots = [] } = {}) {
  const consumersOf = sourceConsumers()
  const componentsOf = componentMap()
  const ownersOf = hostOwners(hostRoots)
  const entries = []

  const push = (anchor, scope, why, inCheckedGroup) => {
    // 同一个比较键必须贯穿账本、契约与扫描器：`extractHostSelectorAnchors` 会把
    // `[class$="_stack"]` 归一成 `_stack`，而 `normalizeHostSelectorAnchor` 保留原样。
    // 用后者当账本键会让「集合一致」永远对不上（不同函数、不同粒度）。
    const key = extractHostSelectorAnchors(anchor)[0] ?? normalizeHostSelectorAnchor(anchor)
    const owner = ownersOf(key)
    const fallback = extractFallback(why)
    const retire = extractRetire(why)
    const classification = classify(key, inCheckedGroup)
    entries.push({
      anchor: key,
      scope: scope || null,
      classification,
      owner: {
        packages: owner.packages,
        // 命中来自哪个搜索根：node_modules（最低支持版本）还是 live-asar（活体解出的包）。
        // 少了这个字段，「owner 已知」会被读成「已在活体核实」。
        ...(owner.origins === undefined ? {} : { origins: owner.origins }),
        confident: owner.confident,
        // basis：hash = 哈希前缀唯一命中（可信）；weak = 裸块名唯一命中（只是线索）。
        ...(owner.basis === undefined ? {} : { basis: owner.basis }),
        ...(owner.confident ? {} : { reason: owner.reason }),
        source: owner.confident ? 'extracted' : 'unknown',
      },
      fallback,
      retireWhen: retire,
      reviewBy: classification === 'reference' ? REVIEW_BY_REFERENCE : REVIEW_BY_DEFAULT,
      consumedBy: consumersOf(key),
      components: componentsOf.get(key) ?? [],
      why,
    })
  }

  for (const group of HOST_ANCHOR_GROUPS) {
    for (const anchor of group.anchors) push(anchor, group.scope, group.consequence, true)
  }
  for (const entry of UNCHECKED_HOST_ANCHORS) push(entry.anchor, '', entry.why, false)

  entries.sort((left, right) => left.anchor.localeCompare(right.anchor))
  return {
    schemaVersion: 1,
    generatedBy: 'scripts/anchor-governance.mjs',
    note: '本文件是锚点治理的唯一真源。锚点集合必须与 src/client/host-anchor-contract.ts 完全一致；--write 会从该文件与源码重建，人工只在需要覆盖推断值时手改。',
    fields: {
      classification: CLASSIFICATIONS,
      sources: FIELD_SOURCES,
    },
    entries: entries.map((entry, index) => ({ id: `HA-${String(index + 1).padStart(3, '0')}`, ...entry })),
  }
}

/** 校验：锚点集合一致、字段齐全、枚举合法、reviewBy 是日期且未过期、consumedBy 非空。 */
export function verifyLedger(ledger, today = new Date()) {
  const errors = []
  const warnings = []

  const contractAnchors = new Set([
    ...HOST_ANCHOR_GROUPS.flatMap(group => group.anchors.flatMap(extractHostSelectorAnchors)),
    // 与 buildLedger 用同一个键：先过 extractHostSelectorAnchors，取不到才退回 normalize。
    ...UNCHECKED_HOST_ANCHORS.map(entry => extractHostSelectorAnchors(entry.anchor)[0] ?? normalizeHostSelectorAnchor(entry.anchor)),
  ])
  const ledgerAnchors = new Set(ledger.entries.map(entry => entry.anchor))

  for (const anchor of contractAnchors) {
    if (!ledgerAnchors.has(anchor)) errors.push(`锚点在契约里但没有治理条目：${anchor}（跑 --write）`)
  }
  for (const anchor of ledgerAnchors) {
    if (!contractAnchors.has(anchor)) errors.push(`治理条目已过期：${anchor} 不在 host-anchor-contract.ts 里（删掉或补回契约）`)
  }

  const ids = new Set()
  for (const entry of ledger.entries) {
    const where = `${entry.id ?? '?'}（${entry.anchor}）`
    if (typeof entry.id !== 'string' || !/^HA-\d{3}$/.test(entry.id)) errors.push(`${where}：id 必须是 HA-### 形式`)
    else if (ids.has(entry.id)) errors.push(`${where}：id 重复`)
    else ids.add(entry.id)

    if (!CLASSIFICATIONS.includes(entry.classification)) errors.push(`${where}：classification 必须是 ${CLASSIFICATIONS.join(' / ')}`)
    if (entry.classification === 'hard-check' && (entry.scope === null || entry.scope === '')) {
      errors.push(`${where}：hard-check 必须有 scope（运行时要按作用域判定）`)
    }

    for (const field of ['owner', 'fallback', 'retireWhen']) {
      const value = entry[field]
      if (value === undefined || value === null) { errors.push(`${where}：缺 ${field}`); continue }
      if (!FIELD_SOURCES.includes(value.source)) errors.push(`${where}：${field}.source 必须是 ${FIELD_SOURCES.join(' / ')}`)
      if (typeof value.value === 'string' && value.value.trim() === '') errors.push(`${where}：${field}.value 不得为空串`)
    }
    if (entry.owner.source === 'unknown' && (entry.owner.reason ?? '') === '') errors.push(`${where}：owner 未知时必须写 reason`)
    if (entry.owner.source !== 'unknown' && (entry.owner.packages ?? []).length === 0) errors.push(`${where}：owner 声称已知但 packages 为空`)
    if (entry.fallback.source === 'unknown' && entry.fallback.value !== 'unknown') {
      errors.push(`${where}：fallback 标 unknown 时 value 必须是 "unknown"`)
    }

    if (typeof entry.reviewBy !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(entry.reviewBy)) {
      errors.push(`${where}：reviewBy 必须是 YYYY-MM-DD`)
    } else if (Date.parse(`${entry.reviewBy}T23:59:59Z`) < today.getTime()) {
      errors.push(`${where}：reviewBy ${entry.reviewBy} 已过期——要么续期，要么按 retireWhen 退役`)
    }

    if (!Array.isArray(entry.consumedBy)) errors.push(`${where}：consumedBy 必须是数组`)
    if (!Array.isArray(entry.components)) errors.push(`${where}：components 必须是数组`)
    if (entry.consumedBy.length === 0) warnings.push(`${where}：源码里没有直接引用——可能是注释残留或动态拼接，复核一下`)
  }

  return { errors, warnings }
}

/** 指标：把「有字段」和「清楚」分开统计。 */
export function ledgerMetrics(ledger) {
  const by = (field, source) => ledger.entries.filter(entry => {
    const value = entry[field]
    return value?.source === source
  }).length
  return {
    total: ledger.entries.length,
    classification: Object.fromEntries(CLASSIFICATIONS.map(item => [item, ledger.entries.filter(entry => entry.classification === item).length])),
    owner: { extracted: by('owner', 'extracted'), unknown: by('owner', 'unknown') },
    fallback: { extracted: by('fallback', 'extracted'), inferred: by('fallback', 'inferred'), unknown: by('fallback', 'unknown') },
    retireWhen: { extracted: by('retireWhen', 'extracted'), inferred: by('retireWhen', 'inferred') },
    withComponents: ledger.entries.filter(entry => entry.components.length > 0).length,
    withoutConsumers: ledger.entries.filter(entry => entry.consumedBy.length === 0).length,
  }
}

const isMain = process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href
if (isMain) {
  const write = process.argv.includes('--write')
  const json = process.argv.includes('--json')
  // --host-root 可重复；指向从 app.asar 解出的宿主包目录（含 dsh-client-ui-* 子目录）。
  const hostRoots = process.argv.flatMap((token, index) => token === '--host-root' && process.argv[index + 1] ? [resolve(process.argv[index + 1])] : [])

  if (write) {
    const ledger = buildLedger({ hostRoots })
    writeFileSync(resolve(ROOT, LEDGER_PATH), `${JSON.stringify(ledger, null, 2)}\n`)
    const metrics = ledgerMetrics(ledger)
    console.log(`✓ 已重建 ${LEDGER_PATH}：${metrics.total} 条`)
    console.log(`  classification: ${JSON.stringify(metrics.classification)}`)
    console.log(`  owner 已知 ${metrics.owner.extracted} / 未知 ${metrics.owner.unknown}${hostRoots.length > 0 ? `（含 ${hostRoots.length} 个活体包根）` : '（未指定 --host-root，只搜了 node_modules）'}`)
    console.log(`  fallback 提取 ${metrics.fallback.extracted} / 推断 ${metrics.fallback.inferred} / 未知 ${metrics.fallback.unknown}`)
    console.log(`  有组件映射 ${metrics.withComponents} 条，无直接消费者 ${metrics.withoutConsumers} 条`)
    process.exit(0)
  }

  if (!existsSync(resolve(ROOT, LEDGER_PATH))) {
    console.error(`✗ 找不到 ${LEDGER_PATH}；先跑 --write 生成`)
    process.exit(2)
  }
  const ledger = JSON.parse(readFileSync(resolve(ROOT, LEDGER_PATH), 'utf8'))
  const { errors, warnings } = verifyLedger(ledger)
  const metrics = ledgerMetrics(ledger)

  if (json) {
    console.log(JSON.stringify({ errors, warnings, metrics }, null, 2))
  } else {
    for (const warning of warnings) console.log(`⚠ ${warning}`)
    for (const error of errors) console.error(`✗ ${error}`)
    console.log(`· anchor-governance：${metrics.total} 条 / ${errors.length} 错 / ${warnings.length} 警告`)
    console.log(`  hard-check ${metrics.classification['hard-check']} · warning ${metrics.classification.warning} · reference ${metrics.classification.reference}`)
    console.log(`  owner 已知 ${metrics.owner.extracted} / 未知 ${metrics.owner.unknown}；fallback 提取 ${metrics.fallback.extracted} / 推断 ${metrics.fallback.inferred} / 未知 ${metrics.fallback.unknown}`)
  }
  process.exit(errors.length === 0 ? 0 : 1)
}
