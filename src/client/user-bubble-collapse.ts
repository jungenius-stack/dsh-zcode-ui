/**
 * G18 用户气泡长文本折叠 —— 对齐 ZCode（asar 静态提取 + 9224 活页实测，2026-10-28）。
 *
 * ZCode 真实参数（MessageResponse 的 O4t 组件）：
 *   折叠高度 120px；溢出判定 scrollHeight > 120 + 1；
 *   展开高度 max(scrollHeight, 120)px；过渡走 collapse 档令牌（300ms / .4,0,.2,1）；
 *   溢出且未展开时内容底部渐隐（mask 70% → 100%）；prefers-reduced-motion 关闭过渡；
 *   展开钮仅在溢出时出现，aria-expanded / aria-label=展开|收起，图标 16px；
 *   正文变化后回到折叠态。
 *
 * 宿主结构（2026-12-07 实测，DSH 0.2.1-rc.2）：
 *   [data-chat-flow-kind="user"] > [data-slot="conversation.chat.node"]
 *     > div > div > <气泡（MessageItem 模块哈希类名）>
 *
 * 历史：此前只认 `[data-v4-user-input-bubble]`，但该属性在 0.2.1-rc.2 的**真实会话里
 * 并不存在**（实测气泡只有 class，无任何 data 属性）。后果是气泡样式 8 处规则与
 * 折叠功能整体失效，而单测因为自己 setAttribute 造了该属性所以一直绿。
 *
 * 现在的取法（三层，稳定优先、旧的兜底）：
 *   1. `[data-message-bubble]` —— 宿主公开属性（DSH 0.3.0 起）。气泡本体在 0.3
 *      迁到 `dsh-client-ui-primitives` 的 `UserMessageBubble`，由它带出这个属性；
 *      不依赖哈希、不依赖块名，是三层里唯一由宿主主动承诺的锚。
 *   2. `[class*="bubble"]` —— 0.2.x 的取法：宿主 MessageItem 模块的哈希类名，
 *      块名稳定、哈希随构建变。0.3 起 MessageItem 里已无此 local，仅作旧宿主兜底。
 *   3. `[data-v4-user-input-bubble]` —— 更早的标记，只在夹具/回退路径出现。
 *
 * 退役条件：确认插件已不再支持 0.2.x 时，删掉第 2、3 层（登记在 host-anchor-contract.ts）。
 * 0.3.0 的退役条件（宿主提供稳定槽位）已满足，本次即按它收口。
 */

/**
 * 气泡选择器（两段式）：
 *   BASE  —— 稳定语义锚点：宿主标记"这是一条用户消息"的属性；
 *   LEAF  —— 该消息里的气泡容器。优先 `[data-message-bubble]`（0.3 起宿主公开属性），
 *            再用 `class*="bubble"`（0.2.x 的块名片段）兜底。
 *
 * 故意**不**用 `[data-v4-user-input-bubble]` 作唯一判据：该属性在 DSH 0.2.1-rc.2
 * 的真实会话里不存在，只认它会让整个气泡子系统静默失效（2026-12-07 实测）。
 */
const BUBBLE_BASE_SELECTOR = '[data-conversation-scroll] [data-chat-flow-kind="user"]'
/** 0.3 起宿主公开属性；不属于任何 CSS module，宿主重建也不会变。 */
const BUBBLE_ATTR_SELECTOR = '[data-message-bubble]'
/** 0.2.x 的块名片段：哈希随构建变，块名稳定。旧宿主兜底。 */
const BUBBLE_LEAF_SELECTOR = '[class*="bubble"]'
/** 三层合一的叶子选择器：新的先命中，旧的兜底。 */
const BUBBLE_ANY_LEAF_SELECTOR = `${BUBBLE_ATTR_SELECTOR}, ${BUBBLE_LEAF_SELECTOR}`
/** 旧版标记：某些场景（隔离宿主夹具）仍会带，保留以兼容既有测试与回退路径。 */
const LEGACY_BUBBLE_SELECTOR = '[data-conversation-scroll] [data-v4-user-input-bubble]'

/**
 * 取「当前文档里所有用户气泡」，新结构优先、旧标记兜底。
 *
 * 为什么不在 CSS/查询里用一个 `:is(A, B)` 复合选择器：新旧结构的气泡分别是
 * 「flow-kind=user 下的 class*=bubble」与「带 data-v4 属性的任意节点」，
 * 前者还要排除嵌套命中（bubble 内可能还有 class 含 bubble 的装饰节点）。
 * 用函数收口比写一条长选择器更容易读，也便于测试单独覆盖两个分支。
 */
function collectBubbles(root: ParentNode = document): HTMLElement[] {
  const fresh: HTMLElement[] = []
  for (const base of root.querySelectorAll<HTMLElement>(BUBBLE_BASE_SELECTOR)) {
    // 先按公开属性取（0.3+）；命中过就不再用块名片段，避免新旧两条规则同时收进同一层嵌套。
    const byAttr = [...base.querySelectorAll<HTMLElement>(BUBBLE_ATTR_SELECTOR)]
    const candidates = byAttr.length > 0 ? byAttr : [...base.querySelectorAll<HTMLElement>(BUBBLE_LEAF_SELECTOR)]
    for (const leaf of candidates) {
      // 只取最外层气泡容器：若其祖先（在 base 之内）已带 bubble 类，说明这是装饰子节点。
      let nested = false
      for (let p = leaf.parentElement; p !== null && p !== base; p = p.parentElement) {
        if (p.matches(BUBBLE_ANY_LEAF_SELECTOR)) { nested = true; break }
      }
      if (!nested) fresh.push(leaf)
    }
  }
  const legacy = [...root.querySelectorAll<HTMLElement>(LEGACY_BUBBLE_SELECTOR)]
  // 去重：旧标记节点可能同时满足新结构。
  const seen = new Set<HTMLElement>(fresh)
  return [...fresh, ...legacy.filter(node => !seen.has(node))]
}

/** 从任意节点回溯到它所属的气泡容器；不在气泡内返回 null。 */
function bubbleOf(node: Element | null): HTMLElement | null {
  if (node === null) return null
  const legacy = node.closest<HTMLElement>(LEGACY_BUBBLE_SELECTOR)
  if (legacy !== null) return legacy
  const leaf = node.closest<HTMLElement>(BUBBLE_ANY_LEAF_SELECTOR)
  if (leaf === null) return null
  return leaf.closest<HTMLElement>(BUBBLE_BASE_SELECTOR) !== null ? leaf : null
}
/** 侧栏开合动画期间的标记（与 official-turn-navigator / sidebar-width 共用同一属性名）。 */
const SIDEBAR_MOTION_ATTRIBUTE = 'data-dcu-sidebar-motion'
const TOGGLE_CLASS = 'dcu-bubble-toggle'
const OVERFLOW_ATTR = 'data-dcu-bubble-overflow'
const STATE_ATTR = 'data-dcu-bubble-state'

/** ZCode 折叠高度（内容区，不含气泡 padding）。 */
const COLLAPSED_PX = 120
/** ZCode 的溢出余量：scrollHeight > 120 + 1 才算溢出，避免 1px 取整误判。 */
const OVERFLOW_SLACK = 1

const CHEVRON =
  '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6.5 8 10l4-3.5"/></svg>'

const TOGGLE_CLEANUP = Symbol('dcu-bubble-toggle-cleanup')
type OwnedToggle = HTMLButtonElement & { [TOGGLE_CLEANUP]?: () => void }

interface BubbleState {
  content: HTMLElement
  text: string
  expanded: boolean
  originalMaxHeight: string
  originalMaxHeightPriority: string
  originalOverflowAttr: string | null
  originalStateAttr: string | null
  originalToggle: HTMLButtonElement | null
  originalToggleNext: Node | null
  hadToggle: boolean
  resizeObserver?: ResizeObserver
  lastWidth: number
  onResize?: (bubble: HTMLElement) => void
  disposed: boolean
}

const states = new WeakMap<HTMLElement, BubbleState>()
const trackedBubbles = new Set<HTMLElement>()

function toggleLabel(expanded: boolean): string {
  const lang = (document.documentElement.lang || navigator.language || 'zh').toLowerCase()
  const zh = lang.startsWith('zh')
  if (expanded) return zh ? '收起' : 'Collapse'
  return zh ? '展开' : 'Expand'
}

function findToggle(bubble: HTMLElement): HTMLButtonElement | null {
  for (const child of bubble.children) {
    if (child instanceof HTMLButtonElement && child.classList.contains(TOGGLE_CLASS)) return child
  }
  return null
}

function removeToggle(bubble: HTMLElement): void {
  const button = findToggle(bubble) as OwnedToggle | null
  button?.[TOGGLE_CLEANUP]?.()
  button?.remove()
}

function ensureToggle(bubble: HTMLElement, state: BubbleState): HTMLButtonElement {
  const existing = findToggle(bubble) as OwnedToggle | null
  const button: OwnedToggle = existing ?? document.createElement('button')
  button[TOGGLE_CLEANUP]?.()
  if (existing === null) {
    button.type = 'button'
    button.className = TOGGLE_CLASS
    button.innerHTML = CHEVRON
    bubble.append(button)
  }
  const listener = (): void => {
    if (state.disposed) return
    state.expanded = !state.expanded
    apply(bubble, state)
  }
  button.addEventListener('click', listener)
  button[TOGGLE_CLEANUP] = () => {
    button.removeEventListener('click', listener)
    delete button[TOGGLE_CLEANUP]
  }
  return button
}

function contentOf(bubble: HTMLElement): HTMLElement | null {
  for (const child of bubble.children) {
    if (child.classList.contains(TOGGLE_CLASS)) continue
    return child instanceof HTMLElement ? child : null
  }
  return null
}

function apply(bubble: HTMLElement, state: BubbleState): void {
  if (state.disposed) return
  const content = state.content
  const fullHeight = content.scrollHeight
  const overflow = fullHeight > COLLAPSED_PX + OVERFLOW_SLACK
  if (!overflow) {
    content.style.maxHeight = ''
    bubble.removeAttribute(OVERFLOW_ATTR)
    bubble.removeAttribute(STATE_ATTR)
    removeToggle(bubble)
    state.expanded = false
    return
  }

  const collapsed = !state.expanded
  bubble.setAttribute(OVERFLOW_ATTR, '')
  bubble.setAttribute(STATE_ATTR, collapsed ? 'collapsed' : 'expanded')
  content.style.maxHeight = `${collapsed ? COLLAPSED_PX : Math.max(fullHeight, COLLAPSED_PX)}px`

  const button = ensureToggle(bubble, state)
  button.setAttribute('aria-expanded', String(state.expanded))
  button.setAttribute('aria-label', toggleLabel(state.expanded))
  button.title = toggleLabel(state.expanded)
}

function ensureResizeObserver(bubble: HTMLElement, state: BubbleState): void {
  if (state.disposed || state.onResize === undefined || state.resizeObserver !== undefined || typeof ResizeObserver !== 'function') return
  let lastWidth = state.lastWidth
  state.resizeObserver = new ResizeObserver(entries => {
    if (state.disposed) return
    const width = entries[0]?.contentRect.width ?? state.content.getBoundingClientRect().width
    if (width === lastWidth) return
    lastWidth = width
    state.lastWidth = width
    state.onResize?.(bubble)
  })
  state.resizeObserver.observe(state.content)
}

/**
 * 同步单个 v4 用户气泡的折叠状态。数据属性是用户轮的充分判据，
 * 避免旧版那样把应答尾部误判成用户提问。
 */
export function syncUserBubble(bubble: HTMLElement, onResize?: (bubble: HTMLElement) => void): void {
  // 只处理真正的用户气泡：旧标记（data-v4）或新结构（flow-kind=user 下的 *bubble）。
  // 不能对任意节点生效——宿主里不少元素的 class 也含 "bubble"，那是装饰节点。
  if (bubbleOf(bubble) !== bubble) return
  const content = contentOf(bubble)
  if (content === null) return

  let state = states.get(bubble)
  if (state?.disposed === true) return
  if (state === undefined) {
    const toggle = findToggle(bubble)
    state = {
      content,
      text: content.textContent ?? '',
      expanded: false,
      originalMaxHeight: content.style.getPropertyValue('max-height'),
      originalMaxHeightPriority: content.style.getPropertyPriority('max-height'),
      originalOverflowAttr: bubble.getAttribute(OVERFLOW_ATTR),
      originalStateAttr: bubble.getAttribute(STATE_ATTR),
      originalToggle: toggle,
      originalToggleNext: toggle?.nextSibling ?? null,
      hadToggle: toggle !== null,
      lastWidth: content.getBoundingClientRect().width,
      onResize,
      disposed: false,
    }
    states.set(bubble, state)
    trackedBubbles.add(bubble)
  } else {
    if (state.content !== content) {
      state.resizeObserver?.disconnect()
      state.resizeObserver = undefined
      state.content = content
      state.originalMaxHeight = content.style.getPropertyValue('max-height')
      state.originalMaxHeightPriority = content.style.getPropertyPriority('max-height')
      state.lastWidth = content.getBoundingClientRect().width
    }
    if (onResize !== undefined) state.onResize = onResize
    if (state.text !== (content.textContent ?? '')) {
      // ZCode：正文变化后回到折叠态。
      state.text = content.textContent ?? ''
      state.expanded = false
    }
  }
  ensureResizeObserver(bubble, state)
  apply(bubble, state)
}

/** 还原一个气泡的原始 DOM 并释放它的资源；已脱离文档的和停用时统一走这里。 */
function releaseBubble(bubble: HTMLElement, state: BubbleState): void {
  state.disposed = true
  state.resizeObserver?.disconnect()
  state.resizeObserver = undefined
  if (state.originalMaxHeight === '') state.content.style.removeProperty('max-height')
  else state.content.style.setProperty('max-height', state.originalMaxHeight, state.originalMaxHeightPriority)
  if (state.originalOverflowAttr === null) bubble.removeAttribute(OVERFLOW_ATTR)
  else bubble.setAttribute(OVERFLOW_ATTR, state.originalOverflowAttr)
  if (state.originalStateAttr === null) bubble.removeAttribute(STATE_ATTR)
  else bubble.setAttribute(STATE_ATTR, state.originalStateAttr)
  if (state.hadToggle) {
    if (state.originalToggle !== null && !state.originalToggle.isConnected) {
      const next = state.originalToggleNext?.parentNode === bubble ? state.originalToggleNext : null
      bubble.insertBefore(state.originalToggle, next)
    }
  } else {
    removeToggle(bubble)
  }
  states.delete(bubble)
}

/**
 * 回收已脱离文档的气泡（2026-12-27）。此前 trackedBubbles 只在整插件停用时清空：
 * 每切一次会话，旧会话的全部用户气泡连同各自的 ResizeObserver 都被强引用到停用为止。
 * 先还原再释放：宿主若把同一个节点重新挂回（虚拟列表等情形），观察器会把它当新气泡处理，
 * 不能把插件上次写入的值当成「原始值」存下来。
 */
function pruneDetachedBubbles(): number {
  let released = 0
  for (const bubble of trackedBubbles) {
    if (bubble.isConnected) continue
    const state = states.get(bubble)
    if (state !== undefined) releaseBubble(bubble, state)
    trackedBubbles.delete(bubble)
    released += 1
  }
  return released
}

function cleanup(): void {
  for (const bubble of trackedBubbles) {
    const state = states.get(bubble)
    if (state === undefined) continue
    releaseBubble(bubble, state)
  }
  trackedBubbles.clear()
}

/**
 * 安装折叠控制器：首次扫描 + MutationObserver（新增节点/正文变化）+ 窗口/容器宽度重算。
 * 返回卸载函数，行为与 installConversationLayout 等模块一致。
 */
export function installUserBubbleCollapse(): () => void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return () => {}

  let disposed = false
  let frame = 0
  let motionTimeout = 0
  let pending = new Set<HTMLElement>()
  let waitingForMotion = false

  const motionActive = (): boolean => document.querySelector(`[${SIDEBAR_MOTION_ATTRIBUTE}]`) !== null

  const schedule = (): void => {
    if (disposed || frame !== 0) return
    frame = window.requestAnimationFrame(flush)
  }

  const armMotionTimeout = (): void => {
    if (disposed) return
    if (motionTimeout !== 0) window.clearTimeout(motionTimeout)
    motionTimeout = window.setTimeout(() => {
      motionTimeout = 0
      if (disposed) return
      if (waitingForMotion && !motionActive()) schedule()
    }, 400)
  }

  const flush = (): void => {
    frame = 0
    if (disposed) return
    // 2026-10-30（夜审批次 20）：侧栏开合动画期间布局每帧被改写，而 syncUserBubble 会读
    // scrollHeight（强制同步布局）。动画期间气泡的尺寸不会变，整批延后到动画结束即可。
    // 与 official-turn-navigator 同一套写法：跳过 → 属性移除时补跑 → 400ms 兜底
    // （宿主要是连属性一起重建、移除事件没触达观察器，这条兜底负责收尾）。
    if (motionActive()) {
      waitingForMotion = true
      armMotionTimeout()
      return
    }
    waitingForMotion = false
    const batch = pending
    pending = new Set()
    for (const bubble of batch) syncUserBubble(bubble, queue)
  }

  const queue = (bubble: HTMLElement): void => {
    if (disposed) return
    pending.add(bubble)
    schedule()
  }

  const queueFrom = (node: Node): void => {
    if (!(node instanceof HTMLElement)) return
    // 2026-12-07（假绿审计发现）：`collectBubbles(node)` 用 node.querySelectorAll，
    // **不含 node 自己**。若宿主把整条用户消息一次性插入（addedNode 就是
    // [data-chat-flow-kind="user"] 那个节点），collectBubbles 从后代找得到气泡
    // （气泡是它的后代），但如果 addedNode 恰好是气泡本身，两条路径都会落空。
    // 因此显式补一次「node 自身是气泡」的判定，不依赖宿主插入粒度。
    if (bubbleOf(node) === node) queue(node)
    for (const inner of collectBubbles(node)) queue(inner)
  }

  const observer = new MutationObserver(records => {
    if (disposed) return
    // 只有节点被移走才可能留下脱离文档的气泡；纯新增/正文变化的批次不遍历跟踪集合。
    if (records.some(record => record.removedNodes.length > 0)) pruneDetachedBubbles()
    for (const record of records) {
      if (record.type === 'attributes') {
        // 动画结束（属性被移除）时把跳过的那批补跑一次。
        if (waitingForMotion && motionActive() === false) schedule()
        continue
      }
      if (record.type === 'characterData') {
        const bubble = bubbleOf(record.target.parentElement)
        if (bubble) queue(bubble)
        continue
      }
      for (const node of record.addedNodes) queueFrom(node)
    }
  })
  observer.observe(document.body, {
    childList: true,
    characterData: true,
    subtree: true,
    attributes: true,
    attributeFilter: [SIDEBAR_MOTION_ATTRIBUTE],
  })

  const onResize = (): void => {
    if (disposed) return
    for (const bubble of collectBubbles()) queue(bubble)
  }
  window.addEventListener('resize', onResize)

  // 首次扫描同样受守卫约束：安装时若正好在开合动画中，走队列而不是立刻读布局。
  if (motionActive()) {
    waitingForMotion = true
    for (const bubble of collectBubbles()) pending.add(bubble)
    armMotionTimeout()
  } else {
    for (const bubble of collectBubbles()) syncUserBubble(bubble, queue)
  }

  let disposeCalled = false
  return () => {
    if (disposeCalled) return
    disposeCalled = true
    disposed = true
    observer.disconnect()
    window.removeEventListener('resize', onResize)
    if (frame !== 0) window.cancelAnimationFrame(frame)
    frame = 0
    if (motionTimeout !== 0) window.clearTimeout(motionTimeout)
    motionTimeout = 0
    pending.clear()
    cleanup()
  }
}
