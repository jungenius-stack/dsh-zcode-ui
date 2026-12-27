import { CODEX_UI_API_ENDPOINTS } from '../business-api.ts'

const OFFICIAL_TURN_NAVIGATOR_ATTRIBUTE = 'data-dcu-official-turn-navigator'
// 仅用于清除旧版注入或热更新残留；新版不再给内部部件添加这些属性。
const OFFICIAL_TURN_MARK_ATTRIBUTE = 'data-dcu-official-turn-mark'
const OFFICIAL_TURN_TOOLTIP_ATTRIBUTE = 'data-dcu-official-turn-tooltip'
const OFFICIAL_TURN_NAVIGATOR_SUPPORTED_ATTRIBUTE = 'data-dcu-official-turn-navigator-supported'
/** G11：宿主 marks 有高度但零刻度时标记，交由自绘导航接管。 */
const OFFICIAL_TURN_EMPTY_ATTRIBUTE = 'data-dcu-official-turn-empty'
/** 侧栏开合动画期间打在同 frame 上的标记（sidebar-width.ts 写入），用于暂停布局读取。 */
const SIDEBAR_MOTION_ATTRIBUTE = 'data-dcu-sidebar-motion'
const CAPABILITIES_ENDPOINT = `${CODEX_UI_API_ENDPOINTS.dependencies}?action=capabilities`

function isOfficialTurnNavigator(element: Element): element is HTMLElement {
  if (!(element instanceof HTMLElement) || element.tagName !== 'NAV') return false
  /*
   * 结构锚点（2026-12-07 对活体 DSH 0.2.1-rc.2 复核；2026-12-15 对 0.3.0-rc.2 复测）：
   *   · 真正在 DSH 上命中的是后两条——刻度容器 div.<hash>_marks（0.2.0=eGxaPq_ /
   *     0.2.1=JXrxFq_ / 0.3=_4if9eW_；块名 marks 稳定，哈希前缀随构建变），或带
   *     button[type=button][data-index][aria-label] 的刻度按钮；
   *   · 0.3.0 活体（6 轮会话，117 flowItem）：官方轨仍在，结构为
   *     div.tnXGgG_frame > div._4if9eW_slot > nav._4if9eW_frame[aria-label="轮次导航"]
   *       > div._4if9eW_scroller > div._4if9eW_marks > button._4if9eW_mark[data-index]
   *     （marks 容器 76 个刻度按钮，实测识别成功且自绘轨 display:none）。
   *     宿主只在会话 ≥2 轮时渲染官方轨（源码 `if(items.length<2)return null`）：
   *     1 轮会话里 nav 不存在是宿主预期行为，不能据此判定「官方轨消失」。
   *   · 前两条 [data-testid="v4-turn-navigator"] 与 .relative.w-9 来自 **ZCode** 的 asar
   *     （night7 采集），在 DSH 主包里 0 命中，只是此前被误标为主锚。保留为无害回退，
   *     新环境不要依赖它们。
   * 用结构判定而不是「必须已有按钮」——G11 要解决的正是「按钮一个都没有」的形态，
   * 若把「有按钮」当前置条件，就永远识别不到那种 nav，接管逻辑也就永远不触发。
   * 显式排除插件自绘轨 .dcu-turn-navigator：它也是 <nav>，且带 button[aria-label]，
   * 绝不能因为任何结构巧合被认成官方轨（否则会被 supported=true 的 CSS 藏掉）。
   */
  if (element.classList.contains('dcu-turn-navigator')) return false
  if (element.matches('[data-testid="v4-turn-navigator"]')) return true
  const hasMarks = element.querySelector('[class*="_marks"]') !== null
  if (hasMarks) return true
  if (element.querySelector('button[type="button"][aria-label]') === null) return false
  // 0.1.5 把自然高度写进行内样式；0.1.7 起刻度按钮带 data-index。
  return element.style.getPropertyValue('--turn-natural-height') !== ''
    || element.querySelector('button[type="button"][data-index][aria-label]') !== null
}

/** 标记实际挂载的官方轮次导航，避免依赖宿主样式文件名或会话 DOM 层级。 */
export function markOfficialTurnNavigators(root: ParentNode = document): number {
  for (const element of root.querySelectorAll(`[${OFFICIAL_TURN_NAVIGATOR_ATTRIBUTE}]`)) {
    if (isOfficialTurnNavigator(element)) continue
    element.removeAttribute(OFFICIAL_TURN_NAVIGATOR_ATTRIBUTE)
    for (const part of element.querySelectorAll(`[${OFFICIAL_TURN_MARK_ATTRIBUTE}],[${OFFICIAL_TURN_TOOLTIP_ATTRIBUTE}]`)) {
      part.removeAttribute(OFFICIAL_TURN_MARK_ATTRIBUTE)
      part.removeAttribute(OFFICIAL_TURN_TOOLTIP_ATTRIBUTE)
    }
  }
  for (const element of root.querySelectorAll('nav')) {
    if (!isOfficialTurnNavigator(element)) continue
    element.setAttribute(OFFICIAL_TURN_NAVIGATOR_ATTRIBUTE, 'true')
    markEmptyMarks(element)
  }
  return root.querySelectorAll(`[${OFFICIAL_TURN_NAVIGATOR_ATTRIBUTE}]`).length
}

/**
 * G11：宿主 marks 容器「有高度但零刻度」时打标记，让自绘导航接管。
 *
 * 背景（2026-10-27 实测）：会话深度压缩后，宿主刻度容器（div.<hash>_marks）会同时满足
 *   ① 高度正常（572px，说明宿主知道轮次数）
 *   ② 子元素 = 0，innerHTML 空串，3 秒 MutationObserver 零事件（宿主根本不渲染按钮）
 * 整条索引就在视觉上消失了。ZCode 靠目录水合保证压缩下索引仍完整，这是真实能力差。
 *
 * 插件侧本来就有完整自绘导航（TurnNavigator.tsx，数据源是会话锚点、与宿主 marks 无关），
 * 只是被一条 CSS 在「宿主支持」时隐藏了。这里只负责「让 CSS 知道现在该接管」，不改宿主 DOM、
 * 不写会话数据。
 *
 * 交还条件：marks.children > 0 时立刻移除该属性，自绘退回 display:none。
 * 注：`.relative.w-9` 是 ZCode asar 的类名，DSH 上不命中，保留为无害回退（见识别函数注释）。
 */
function markEmptyMarks(nav: HTMLElement): void {
  const marks = nav.querySelector<HTMLElement>('.relative.w-9, [class*="_marks"]')
  if (marks === null) {
    nav.removeAttribute(OFFICIAL_TURN_EMPTY_ATTRIBUTE)
    return
  }
  const hasBox = marks.getBoundingClientRect().height > 0
  const isEmpty = marks.children.length === 0
  if (hasBox && isEmpty) nav.setAttribute(OFFICIAL_TURN_EMPTY_ATTRIBUTE, 'true')
  else nav.removeAttribute(OFFICIAL_TURN_EMPTY_ATTRIBUTE)
}

function nodeTouchesTurnNavigator(node: Node): boolean {
  return node instanceof Element && (
    node.matches(`nav,[${OFFICIAL_TURN_NAVIGATOR_ATTRIBUTE}]`)
    || node.closest(`[${OFFICIAL_TURN_NAVIGATOR_ATTRIBUTE}]`) !== null
    || node.querySelector(`nav,[${OFFICIAL_TURN_NAVIGATOR_ATTRIBUTE}]`) !== null
  )
}

function nodeInsideTurnNavigator(node: Node): boolean {
  return node instanceof Element && (
    node.matches(`[${OFFICIAL_TURN_NAVIGATOR_ATTRIBUTE}]`)
    || node.closest(`[${OFFICIAL_TURN_NAVIGATOR_ATTRIBUTE}]`) !== null
  )
}

/**
 * 插件自己往官方轨 nav 上写的是 --dcu-* 自定义属性（turn-rail-zcode 的内容高与槽位锚点）。
 * 这类变更既不影响「是不是官方轨」，也不影响 marks 的高度与刻度数，却会让本观察器
 * 每帧把全文档的 nav 重新标记一遍（2026-12-27：两个观察器互相唤醒的另一半）。
 * 只比较去掉 --dcu-* 声明之后的 style，其余没变就不算相关变更。
 */
function pluginOnlyStyleChange(record: MutationRecord): boolean {
  if (record.attributeName !== 'style' || !(record.target instanceof Element)) return false
  const hostStyle = (value: string | null): string => (value ?? '')
    .split(';')
    .map(part => part.trim())
    .filter(part => part !== '' && !part.startsWith('--dcu-'))
    .sort()
    .join(';')
  return hostStyle(record.oldValue) === hostStyle(record.target.getAttribute('style'))
}

function turnNavigatorMutationRelevant(records: readonly MutationRecord[]): boolean {
  return records.some(record => record.type === 'attributes'
    ? record.target instanceof Element && record.target.matches('nav') && !pluginOnlyStyleChange(record)
    : nodeInsideTurnNavigator(record.target)
      || [...record.addedNodes].some(nodeTouchesTurnNavigator)
      || [...record.removedNodes].some(nodeTouchesTurnNavigator))
}

async function runtimeSupportsOfficialTurnNavigator(fetchImpl: typeof fetch): Promise<boolean> {
  try {
    const response = await fetchImpl(CAPABILITIES_ENDPOINT, { cache: 'no-store' })
    if (!response.ok) return false
    const payload = await response.json() as unknown
    if (payload === null || typeof payload !== 'object') return false
    const capabilities = (payload as Record<string, unknown>).capabilities
    return capabilities !== null && typeof capabilities === 'object'
      && (capabilities as Record<string, unknown>).officialTurnNavigator === true
  } catch {
    return false
  }
}

/** 官方导航可能在会话切换后异步挂载；仅对相关变更按帧检测，并在停用时清理标记。 */
export function observeOfficialTurnNavigators(doc: Document = document, fetchImpl: typeof fetch = fetch): () => void {
  if (doc.body === null || doc.documentElement === null) return () => {}
  let active = true
  let frame: number | undefined
  let motionTimer: number | undefined
  let pending = false
  const run = (): void => {
    frame = undefined
    if (!active) return
    // 2026-10-28 性能修复（T2 深审）：侧栏开合动画期间每帧都有 style 写入 → 观察器每帧触发 →
    // 这里做「全文档 querySelectorAll('nav') + marks.getBoundingClientRect()」，而 marks 的布局
    // 正被动画改写，读取即强制同步布局。实测 900ms 开合内 Layout 33 次 / 232ms、
    // getBoundingClientRect 累计 249ms —— 就是用户感知到的那一下卡顿。
    // 动画期间导航与刻度不可能变化，直接跳过；属性移除（动画结束）时由观察器补跑。
    if (doc.querySelector(`[${SIDEBAR_MOTION_ATTRIBUTE}]`) !== null) {
      pending = true
      // 兜底：宿主要是连属性一起重建、移除事件没触达观察器，400ms 后自己补一次。
      if (motionTimer !== undefined) window.clearTimeout(motionTimer)
      motionTimer = window.setTimeout(() => {
        motionTimer = undefined
        if (!active) return
        if (pending && doc.querySelector(`[${SIDEBAR_MOTION_ATTRIBUTE}]`) === null) schedule()
      }, 400)
      return
    }
    pending = false
    // 先标记官方 nav，再按"实际标记数"决定是否隐藏自绘轨。
    // 顺序不能反：标记是本帧刚写入的，属性必须读同一帧的结果。
    const marked = markOfficialTurnNavigators(doc)
    if (marked > 0) doc.documentElement.setAttribute(OFFICIAL_TURN_NAVIGATOR_SUPPORTED_ATTRIBUTE, 'true')
    else doc.documentElement.removeAttribute(OFFICIAL_TURN_NAVIGATOR_SUPPORTED_ATTRIBUTE)
  }
  const schedule = (): void => {
    if (!active || frame !== undefined) return
    frame = window.requestAnimationFrame(run)
  }
  // 2026-10-18：官方轮次导航是**懒挂载**的。实测点击会话后，先是 <div class="JXrxFq_slot">
  // 插入（此刻内部还是空的，querySelector('nav') 为 null），19ms 之后 nav 才被填进去。
  // 旧实现只在挂载瞬间判定一次，那一帧 nav 还不存在 → 永远标不上 → 本插件以为「宿主没有
  // 官方导航」，于是自绘的那条一直存在，视觉上就是「左右各一条索引栏」。
  // 因此只要 childList 有变更就调度一次（markOfficialTurnNavigators 本身是幂等的，
  // 且已被 rAF 合并），不再依赖那次注定落空的「插入节点自身匹配 nav」判定。
  const observer = new MutationObserver(records => {
    // 开合动画的开始/结束都记在这条属性上：结束时补跑一次（run 在动画期间是空转的）。
    if (records.some(record => record.type === 'attributes' && record.attributeName === SIDEBAR_MOTION_ATTRIBUTE)) {
      if (doc.querySelector(`[${SIDEBAR_MOTION_ATTRIBUTE}]`) === null) schedule()
      return
    }
    if (records.some(record => record.type === 'childList') || turnNavigatorMutationRelevant(records)) schedule()
  })
  // attributeOldValue：pluginOnlyStyleChange 要比较变更前后的 style，才能认出插件自己写的那部分。
  observer.observe(doc.body, { childList: true, subtree: true, attributes: true, attributeOldValue: true, attributeFilter: ['style', SIDEBAR_MOTION_ATTRIBUTE] })
  schedule()
  // 2026-12-07 实测修正：capability 接口声称 `officialTurnNavigator: true`（宿主版本能力），
  // 但真实会话里官方导航**并没有渲染**（DOM 中 nav 数 0）。旧实现只看 capability 就设
  // SUPPORTED 属性，CSS 立刻把自绘轨 display:none —— 结果 DSH 上轮次导航整体不可见，
  // 且无任何报错。
  //
  // 现在 SUPPORTED 属性只表示「官方导航确实在 DOM 里」：由 run() 每帧按"标记数 > 0"重算，
  // capability 为 false 时始终不设（让自绘轨接管）。run 在动画期间空转、结束补跑，
  // 因此属性也会随会话切换正确翻转。
  void runtimeSupportsOfficialTurnNavigator(fetchImpl).then(supported => {
    if (!active) return
    if (!supported) {
      doc.documentElement.removeAttribute(OFFICIAL_TURN_NAVIGATOR_SUPPORTED_ATTRIBUTE)
      schedule()
      return
    }
    // 宿主声明支持：DOM 里有官方 nav 才隐藏自绘轨；没有就保持自绘轨可见。
    schedule()
  })
  return () => {
    if (!active) return
    active = false
    observer.disconnect()
    if (frame !== undefined) window.cancelAnimationFrame(frame)
    frame = undefined
    if (motionTimer !== undefined) window.clearTimeout(motionTimer)
    motionTimer = undefined
    doc.documentElement.removeAttribute(OFFICIAL_TURN_NAVIGATOR_SUPPORTED_ATTRIBUTE)
    for (const element of doc.querySelectorAll(`[${OFFICIAL_TURN_NAVIGATOR_ATTRIBUTE}],[${OFFICIAL_TURN_MARK_ATTRIBUTE}],[${OFFICIAL_TURN_TOOLTIP_ATTRIBUTE}]`)) {
      element.removeAttribute(OFFICIAL_TURN_NAVIGATOR_ATTRIBUTE)
      element.removeAttribute(OFFICIAL_TURN_EMPTY_ATTRIBUTE)
      element.removeAttribute(OFFICIAL_TURN_MARK_ATTRIBUTE)
      element.removeAttribute(OFFICIAL_TURN_TOOLTIP_ATTRIBUTE)
    }
  }
}
