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
 * 宿主结构（4.1.2 v4 契约）：[data-v4-user-input-bubble] > 内容节点 > 正文。
 * 根节点是 display:contents，没有盒子可限高 —— 由 conversation-layout 的 CSS 把它
 * 变成块盒（只改属性）。本模块只写 inline max-height、注入一个按钮、维护
 * data-dcu-bubble-* 状态；不隐藏、不搬移、不拆分宿主任何节点。
 *
 * 历史教训：旧版「用户卡片 + 长文本展开」因改写气泡结构、且把 data 标记误打到
 * 应答尾部而被撤回（见 conversation-bubbles.ts 与 tests/conversation-bubbles.assert.ts）。
 * 因此这里只认 v4 数据属性标记的气泡，不碰附件/引用节点。
 */

const BUBBLE_SELECTOR = '[data-conversation-scroll] [data-v4-user-input-bubble]'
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
  if (!bubble.matches('[data-v4-user-input-bubble]')) return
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

function cleanup(): void {
  for (const bubble of trackedBubbles) {
    const state = states.get(bubble)
    if (state === undefined) continue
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
    const owner = node.closest<HTMLElement>(BUBBLE_SELECTOR)
    if (owner !== null) queue(owner)
    if (node.matches(BUBBLE_SELECTOR)) queue(node)
    for (const inner of node.querySelectorAll<HTMLElement>(BUBBLE_SELECTOR)) queue(inner)
  }

  const observer = new MutationObserver(records => {
    if (disposed) return
    for (const record of records) {
      if (record.type === 'attributes') {
        // 动画结束（属性被移除）时把跳过的那批补跑一次。
        if (waitingForMotion && motionActive() === false) schedule()
        continue
      }
      if (record.type === 'characterData') {
        const bubble = record.target.parentElement?.closest<HTMLElement>(BUBBLE_SELECTOR)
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
    for (const bubble of document.querySelectorAll<HTMLElement>(BUBBLE_SELECTOR)) queue(bubble)
  }
  window.addEventListener('resize', onResize)

  // 首次扫描同样受守卫约束：安装时若正好在开合动画中，走队列而不是立刻读布局。
  if (motionActive()) {
    waitingForMotion = true
    for (const bubble of document.querySelectorAll<HTMLElement>(BUBBLE_SELECTOR)) pending.add(bubble)
    armMotionTimeout()
  } else {
    for (const bubble of document.querySelectorAll<HTMLElement>(BUBBLE_SELECTOR)) syncUserBubble(bubble, queue)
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
