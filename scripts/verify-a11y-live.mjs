#!/usr/bin/env node
/**
 * 可访问性审计（阶段 6.6）。
 *
 * ## 它解决什么
 *
 * 现有的 `scripts/verify-a11y-and-overflow.mjs` 测的是**手写合成页**上的对比度与
 * `:focus-visible`，不是真实宿主，也不覆盖「控件有没有名字、目标够不够大、焦点顺序对不对」。
 * 6.6 要求的七项里，有五项可以在真实页面上机械判定。
 *
 * ## 检什么
 *
 *   1. **可访问名称**：每个可见控件必须有 `aria-label` / `aria-labelledby` / 文本内容 /
 *      内含 `img[alt]`。空名称的按钮对读屏用户等于不存在。
 *   2. **目标尺寸**：WCAG 2.5.8（AA）要求 24×24 CSS px。例外是「内联于句子中的链接」与
 *      「有足够间距」——本脚本按最严口径报全部不达标项，再按类名前缀分成插件/宿主两栏，
 *      因为宿主的问题本插件改不了。
 *   3. **键盘可达**：可见且非 disabled 的控件必须能通过 Tab 到达（`tabIndex >= 0` 或原生可聚焦），
 *      且不应出现 `tabindex` 大于 0 的正数（那会打乱文档顺序）。
 *   4. **焦点顺序**：Tab 序列里不应出现「视觉在左、Tab 在后」的倒置。用元素几何 x 坐标近似判定。
 *   5. **模态限制**：`aria-modal=true` 的对话框打开时，焦点必须留在其中。
 *
 * ## 不检什么
 *
 * - **axe 规则集**：仓库没有 axe-core，引入它属于「新增全局依赖」，按 AGENTS.md 需要用户批准。
 *   本脚本是它的一个子集，不是替代品——报告里如实标注这一点。
 * - **对比度**：已有 `verify-a11y-and-overflow.mjs` 在合成页上测过；真实页面的对比度受宿主主题影响，
 *   混在两个脚本里会让「插件的问题」和「宿主的问题」分不清。
 * - **Windows/Linux**：本机只有 macOS，跨平台部分无法执行，报告里标 NOT_EXECUTED。
 *
 * ## 用法
 *
 *   node --import tsx scripts/verify-a11y-live.mjs --port 9223
 *   node --import tsx scripts/verify-a11y-live.mjs --port 9223 --json
 *
 * 只读：不点击、不导航、不 reload。
 * 退出码：0 通过 / 1 有不达标项 / 2 端口或证据无效。
 */
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { connect } from './zcode-cdp.mjs'

const argv = process.argv.slice(2)
const arg = (name, fallback) => {
  const index = argv.indexOf(name)
  return index >= 0 ? argv[index + 1] ?? fallback : fallback
}
const port = Number(arg('--port', '9223'))
const json = argv.includes('--json')

/** 在页面里跑：全部判定都在真实 DOM 上做，不依赖任何注入的测试代码。 */
const AUDIT = `(() => {
  const MIN_TARGET = 24
  const visible = el => {
    const box = el.getBoundingClientRect()
    const style = getComputedStyle(el)
    return box.width > 0 && box.height > 0
      && style.visibility !== 'hidden' && style.display !== 'none'
      && el.closest('[hidden],[aria-hidden="true"],[inert]') === null
  }
  const controls = [...document.querySelectorAll('button, [role="button"], a[href], input, select, textarea, [tabindex]')]
    .filter(visible)

  /*
   * roving tabindex 组：ARIA 的 tree / listbox / radiogroup / tablist / grid 都要求
   * 「整组只有一个 tabbable 项，其余 tabIndex=-1 由方向键接管」。这不算「键盘不可达」，
   * 要判的恰恰相反——整组**一个 tabbable 都没有**才是缺陷（键盘根本进不了这棵树）。
   * 本仓库的 workspace tree 用的就是这套（见 src/client/tree-keyboard.ts 的 applyRoving）。
   */
  const ROVING_ROLES = ['tree', 'listbox', 'radiogroup', 'tablist', 'grid']
  const rovingGroups = new Map()
  for (const role of ROVING_ROLES) {
    for (const group of document.querySelectorAll('[role="' + role + '"]')) {
      const members = [...group.querySelectorAll('[role="treeitem"],[role="option"],[role="radio"],[role="tab"],[role="row"],[role="gridcell"]')]
        .filter(visible)
      if (members.length === 0) continue
      const tabbable = members.filter(member => member.tabIndex >= 0).length
      const record = { role, tabbable, size: members.length }
      for (const member of members) rovingGroups.set(member, record)
    }
  }
  const rovingWithoutTabbable = []
  for (const record of new Set(rovingGroups.values())) {
    if (record.tabbable === 0) rovingWithoutTabbable.push(record)
  }

  // 1. 可访问名称
  const noName = []
  // 2. 目标尺寸
  const tooSmall = []
  // 3. 键盘可达
  const unreachable = []
  const positiveTabIndex = []
  // 4. 焦点顺序
  const order = []

  for (const el of controls) {
    const name = (el.getAttribute('aria-label') ?? '').trim()
      || (el.getAttribute('aria-labelledby') !== null ? 'labelledby' : '')
      || (el.textContent ?? '').trim()
      || (el.querySelector('img[alt]') !== null ? 'img-alt' : '')
    if (name === '') noName.push(describe(el))

    const box = el.getBoundingClientRect()
    if (box.width < MIN_TARGET || box.height < MIN_TARGET) {
      tooSmall.push({ ...describe(el), w: Math.round(box.width), h: Math.round(box.height) })
    }

    const tabIndex = el.tabIndex
    if (tabIndex >= 0) {
      if (tabIndex > 0) positiveTabIndex.push({ ...describe(el), tabIndex })
      const style = getComputedStyle(el)
      if (style.visibility !== 'hidden' && !el.hasAttribute('disabled')) {
        order.push({ x: Math.round(box.left), y: Math.round(box.top), el: describe(el) })
      }
    } else if (!el.hasAttribute('disabled') && el.getAttribute('aria-disabled') !== 'true') {
      // 键盘不可达的判定必须排除 roving tabindex 组。
      // ARIA 的 tree / listbox / radiogroup / tablist / grid 都规定：整组只留一个 tabbable 项，
      // 其余 tabIndex=-1 由方向键接管。把组内 -1 报成「不可达」是假阳性——
      // 真正该报的是「整组一个 tabbable 都没有」，那由下面的 rovingGroups 单独判定。
      const group = rovingGroups.get(el)
      if (group === undefined || group.tabbable === 0) unreachable.push(describe(el))
    }
  }

  function describe(el) {
    const cls = String(el.className || '').split(' ').filter(Boolean)[0] || el.tagName.toLowerCase()
    return { cls, tag: el.tagName.toLowerCase() }
  }

  // 焦点顺序：按 Tab 序（DOM 序）比较相邻两项的 x/y，检测明显倒置。
  // 判据保守：只有当「后一项的 y 明显小于前一项」且「x 也靠左」时才算倒置，
  // 避免把多列布局误报成错误。
  const inversions = []
  for (let i = 1; i < order.length; i += 1) {
    const prev = order[i - 1]
    const next = order[i]
    if (next.y < prev.y - 40 && next.x < prev.x) {
      inversions.push({ prev: prev.el, next: next.el, dy: prev.y - next.y })
    }
  }

  // 5. 模态限制：有 aria-modal 对话框时，检查文档里是否存在不在其中的可聚焦元素
  const modal = document.querySelector('[aria-modal="true"]')
  const modalViolations = modal === null ? [] : controls
    .filter(el => !modal.contains(el) && el.tabIndex >= 0 && !el.hasAttribute('disabled'))
    .map(describe)

  // 按类名前缀分栏：dcu-* 是本插件的，其余是宿主或第三方的。
  const isPlugin = item => item.cls.startsWith('dcu-')
  const split = list => ({
    plugin: list.filter(isPlugin),
    other: list.filter(item => !isPlugin(item)),
  })

  return {
    url: location.href,
    viewport: [innerWidth, innerHeight],
    dpr: devicePixelRatio,
    theme: document.body.hasAttribute('data-ds-dark-theme') ? 'dark' : 'light',
    totals: { controls: controls.length },
    noName: split(noName),
    tooSmall: split(tooSmall),
    unreachable: split(unreachable),
    positiveTabIndex: split(positiveTabIndex),
    inversions: split(inversions.map(item => item.next)),
    rovingGroups: [...new Set(rovingGroups.values())],
    rovingWithoutTabbable,
    modal: { present: modal !== null, violations: split(modalViolations) },
  }
})()`

let session
try {
  session = await connect({ port })
  const report = await session.evaluate(AUDIT)

  /*
   * axe-core：把整个包注入页面跑一次，只统计**插件元素上的** serious/critical。
   *
   * 为什么只算插件的：这套 DOM 里 90% 是宿主的，宿主的问题本插件改不了。把宿主的问题
   * 也判红会让 lane 长期假红，最后没人看。判据按「违规节点的最近 .dcu-* 祖先」归属——
   * `target` 是选择器数组，直接用它匹配比解析字符串稳。
   *
   * axe 是 devDependency，运行时产物里没有它；这里通过 evaluate 注入源码文本，
   * 不在页面里留任何引用。
   */
  const axeSource = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8')
  await session.evaluate(`${axeSource}\n;true`)
  const axeResult = await session.evaluate(`(async () => {
    const result = await window.axe.run(document, {
      resultTypes: ['violations'],
      // 只跑影响级别够得着的规则；'minor'/'moderate' 不参与判定但仍记录条数。
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'] },
    })
    /*
     * 归属判定看**元素自身**，不看祖先。
     *
     * 看祖先会把宿主元素误判成插件的：.cm-foot 是宿主渲染的连接器脚注，但它挂在
     * 插件的 dcu-footer-actions 插槽容器里；.ZogL4G_trigger 同理挂在侧栏根下。
     * 判据收紧为「自身 className 含 dcu- 段，或自身带 data-dcu* 属性」。
     */
    const isPluginTarget = target => {
      if (Array.isArray(target)) target = target[0]
      if (typeof target !== 'string') return false
      let el
      try { el = document.querySelector(target) } catch { return false }
      if (el === null) return false
      if (/(^|\\s)dcu-/.test(String(el.className || ''))) return true
      return [...el.attributes].some(attr => attr.name.startsWith('data-dcu'))
    }
    const summarize = violation => {
      const pluginNodes = violation.nodes.filter(node => isPluginTarget(node.target))
      return {
        id: violation.id,
        impact: violation.impact,
        help: violation.help,
        nodeCount: violation.nodes.length,
        pluginNodeCount: pluginNodes.length,
        pluginTargets: pluginNodes.slice(0, 3).map(node => String(node.target)),
      }
    }
    const all = result.violations.map(summarize)
    return {
      version: window.axe.version,
      totals: { violations: all.length },
      blocking: all.filter(item => (item.impact === 'serious' || item.impact === 'critical') && item.pluginNodeCount > 0),
      pluginAny: all.filter(item => item.pluginNodeCount > 0),
      hostOnly: all.filter(item => item.pluginNodeCount === 0).length,
    }
  })()`)
  report.axe = axeResult

  // 只把**插件自己的**问题判成失败；宿主/第三方的问题如实报告但不阻断，
  // 因为本插件改不了它们，判红只会让门禁长期假红。
  const pluginFailures = []
  if (report.noName.plugin.length > 0) pluginFailures.push(`${report.noName.plugin.length} 个插件控件没有可访问名称`)
  /*
   * 目标尺寸的具名例外（2026-12-08）。
   *
   * `.dcu-turn-link` 是轮次导航的刻度条：24×10。这两个数来自 ZCode 4.1.2 活体实测
   * （命中区 24 宽、刻度行高 10，见 TurnNavigator.tsx 的 ZCODE_TICK_* 常量与「刻度尺寸」注释）。
   * CHARTER 规定无版本化证据不改视觉值，所以不能为凑 24×24 把行高拉到 24——那会把
   * 29 条刻度摊成 3 倍高，导航条完全变形，且与 ZCode 不符。
   *
   * 为什么可以接受：WCAG 2.5.8 自带 spacing 例外（目标四周留出足够空隙时小目标仍合规），
   * 且这组控件由方向键/点击精确命中，不是需要盲点的独立按钮。
   * 处置：登记在 docs/KNOWN-ISSUES.md §82.6 作为已裁决偏离。此例外**只按类名放行这一种控件**，
   * 其他任何插件控件小于 24×24 仍照旧判红——不是整体放宽阈值。
   */
  const TARGET_SIZE_EXEMPT = new Set(['dcu-turn-link'])
  const isTargetSizeExempt = item => String(item.cls ?? '').split(' ').filter(Boolean)
    .some(name => TARGET_SIZE_EXEMPT.has(name))
  const tooSmallBlocking = report.tooSmall.plugin.filter(item => !isTargetSizeExempt(item))
  if (tooSmallBlocking.length > 0) pluginFailures.push(`${tooSmallBlocking.length} 个插件控件小于 24×24`)
  if (report.unreachable.plugin.length > 0) pluginFailures.push(`${report.unreachable.plugin.length} 个插件控件键盘不可达`)
  if (report.positiveTabIndex.plugin.length > 0) pluginFailures.push(`${report.positiveTabIndex.plugin.length} 个插件控件用了正数 tabindex`)
  if (report.inversions.plugin.length > 0) pluginFailures.push(`${report.inversions.plugin.length} 处插件焦点顺序倒置`)
  if (report.rovingWithoutTabbable.length > 0) {
    pluginFailures.push(`${report.rovingWithoutTabbable.length} 个 roving 组没有任何 tabbable 项（键盘进不去）`)
  }
  if (report.axe.blocking.length > 0) {
    pluginFailures.push(`axe serious/critical 命中插件元素 ${report.axe.blocking.length} 条规则（${report.axe.blocking.map(item => item.id).join(', ')}）`)
  }
  if (report.modal.present && report.modal.violations.plugin.length > 0) {
    pluginFailures.push(`模态对话框打开时有 ${report.modal.violations.plugin.length} 个插件控件仍可聚焦`)
  }

  if (json) {
    console.log(JSON.stringify({ report, pluginFailures, ok: pluginFailures.length === 0 }, null, 2))
  } else {
    console.log(`· a11y：${report.totals.controls} 个可见控件（${report.theme} / ${report.viewport.join('x')} / dpr ${report.dpr}）`)
    console.log(`  无名称：插件 ${report.noName.plugin.length} / 其他 ${report.noName.other.length}`)
    console.log(`  小于 24×24：插件 ${report.tooSmall.plugin.length} / 其他 ${report.tooSmall.other.length}`)
    console.log(`  键盘不可达：插件 ${report.unreachable.plugin.length} / 其他 ${report.unreachable.other.length}`)
    console.log(`  正数 tabindex：插件 ${report.positiveTabIndex.plugin.length} / 其他 ${report.positiveTabIndex.other.length}`)
    console.log(`  焦点顺序倒置：插件 ${report.inversions.plugin.length} / 其他 ${report.inversions.other.length}`)
    console.log(`  模态限制：${report.modal.present ? `打开中，越界 ${report.modal.violations.plugin.length} 个（插件）` : '当前无 aria-modal 对话框'}`)
    if (report.rovingGroups.length > 0) {
      console.log(`  roving 组：${report.rovingGroups.map(g => `${g.role} ${g.tabbable}/${g.size} 可 Tab`).join('；')}`)
    }
    if (report.tooSmall.plugin.length > 0) {
      for (const item of report.tooSmall.plugin.slice(0, 8)) console.log(`    · ${item.cls} ${item.w}×${item.h}`)
    }
    for (const failure of pluginFailures) console.error(`✗ ${failure}`)
    console.log(pluginFailures.length === 0 ? '✓ 插件自身的可访问性检查通过' : `✗ ${pluginFailures.length} 项插件问题`)
    console.log(`  axe ${report.axe.version}：${report.axe.totals.violations} 条违规，其中插件元素 ${report.axe.pluginAny.length} 条、serious/critical 插件命中 ${report.axe.blocking.length} 条（宿主独占 ${report.axe.hostOnly} 条不参与判定）`)
    for (const item of report.axe.blocking.slice(0, 5)) {
      console.log(`    · [${item.impact}] ${item.id}：${item.help}（插件节点 ${item.pluginNodeCount} 个）`)
    }
    console.log('  注：对比度另由 verify-a11y-and-overflow.mjs 在合成页覆盖。')
  }
  process.exit(pluginFailures.length === 0 ? 0 : 1)
} catch (error) {
  console.error(`[FAIL] ${error.message}`)
  process.exit(2)
} finally {
  session?.close()
}
