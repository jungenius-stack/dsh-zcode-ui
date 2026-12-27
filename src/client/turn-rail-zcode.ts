/**
 * 宿主轮次导航 → ZCode 3.16.3 索引 hover 递进。
 *
 * 背景：宿主 nav[aria-label="轮次导航"] 的动效只做「当前条」：
 *   静息 scaleX(.4) → hover 条 scaleX(.9)，邻居完全不动（2026-10-26 CDP 实测）。
 * ZCode 的动效是**递进波**：hover 第 N 条时，±2 条一起胀开：
 *   距离 0 → 12px × 2.6 = 31.2px，opacity 1
 *   距离 1 → 12px × 1.7 = 20.4px，opacity .86
 *   距离 2 → 12px × 1.25 = 15px，opacity .72
 *   距离 ≥3 → 12px × 1，opacity .58
 * 全部过渡 .15s cubic-bezier(0, 0, .2, 1)。
 *
 * 宿主只给一个状态位，无法从 CSS 表达「按距离递进」，所以这里接管指针：
 * 监听 nav 上的 pointermove，按 clientY 反算命中的第几条，再给每条按钮的
 * ::before 写内联 --dcu-zcode-* 变量。
 *
 * 规格来源：优化UI插件区/ZCODE-INDEX-SPEC.md（CDP 实测，非推测）。
 */

import { animateScroll, cancelScrollAnimation, conversationScroller } from './scroll-anim.ts'

const NAV_SELECTOR = 'nav[data-dcu-official-turn-navigator]'
const BUTTON_SELECTOR = 'button'
const ITEM_HEIGHT = 10
const TAILWIND_EASE_OUT = 'cubic-bezier(0, 0, 0.2, 1)'
const DURATION = '0.15s'
const IDLE_OPACITY = '0.58'
/**
 * 距离 → [缩放, 透明度, 是否用全前景色]。
 *
 * 前两列来自 CDP 实测；第三列来自 ZCode bundle 源码 + 实测：
 * hover d0 时 `colorTone: 'focus'` → `bg-foreground`（全前景色），
 * 而静息与 d1/d2 都是 `oklab(0.87 0 0 / 0.3)`（30% 半透明）。
 * 只调 opacity 不变色会让峰值一眼看出不是 ZCode（2026-10-26 对照报告坑 2）。
 */
const WAVE: readonly [number, number, boolean][] = [
  [2.6, 1, true],
  [1.7, 0.86, false],
  [1.25, 0.72, false],
]
/** 当前轮（滚动所在位置）的静息强调：ZCode 实测 opacity .9 + 全前景色。 */
const ACTIVE_OPACITY = '0.9'

type StyleSnapshot = Map<string, string | null>
type AttributeSnapshot = Map<string, string | null>
type MarkedRail = HTMLElement & { __dcuZcodeBound?: boolean; __dcuSmoothBound?: boolean }

interface ButtonSnapshot {
  style: StyleSnapshot
  attributes: AttributeSnapshot
}

interface RailDomSnapshot {
  railStyle: StyleSnapshot
  railAttributes: AttributeSnapshot
  markers: { zcodeBound: boolean | undefined; smoothBound: boolean | undefined }
  buttons: Map<HTMLElement, ButtonSnapshot>
  previews: Map<HTMLElement, StyleSnapshot>
}

interface RailScheduler {
  timeout(callback: () => void, ms: number): number
  raf(callback: () => void): number
  clear(): void
}

interface RailState {
  buttons: HTMLElement[]
  activeIndex: number | null
  /** 是否已真正写过一次样式；undefined = 有待写（配合 syncButtonCount 重建）。 */
  applied?: boolean
  disposers: Array<() => void>
  originalDom: RailDomSnapshot
  scheduler: RailScheduler
  animatedScrollers: Set<HTMLElement>
  clickCleanups: Set<() => void>
}

const rails = new Map<HTMLElement, RailState>()
let observer: MutationObserver | undefined
/** 窗口/容器尺寸变化时重算内容高（切会话不改 DOM，但会改视口高度 → clamp 边界变）。 */
let sizeObserver: ResizeObserver | undefined
let bound = false
/**
 * 观察器的工作按帧合并（2026-12-27）。此前回调里同步跑 scan()：文档任何位置每有一批节点增删
 * （流式输出、侧栏刷新）就做一次全文档查询 + 读写交替的强制布局 + 逐刻度写内联样式；
 * 它写到官方轨 nav 上的 --dcu-* 还会叫醒 official-turn-navigator 再扫一遍。
 * 现在回调只记「这一帧要做什么」，布局读写一帧最多一次。
 */
let observerFrame: number | undefined
let observerPendingAttributes = false
let observerPendingChildren = false
let observerMotionSettled = false

const BUTTON_STYLE_KEYS = ['--dcu-zcode-scale', '--dcu-zcode-opacity', '--dcu-zcode-color']
const BUTTON_ATTRIBUTE_KEYS = ['aria-posinset', 'aria-setsize']
const RAIL_STYLE_KEYS = ['--dcu-rail-content-h', '--dcu-rail-slot-top']
const RAIL_ATTRIBUTE_KEYS = ['aria-busy', 'data-dcu-rail-unloaded']
const PREVIEW_STYLE_KEYS = ['--dcu-preview-top', '--dcu-preview-shift']

function snapshotStyle(element: HTMLElement, keys: string[]): StyleSnapshot {
  const snapshot: StyleSnapshot = new Map()
  for (const key of keys) {
    const value = element.style.getPropertyValue(key)
    snapshot.set(key, value === '' ? null : value)
  }
  return snapshot
}

function restoreStyle(element: HTMLElement, snapshot: StyleSnapshot): void {
  for (const [key, value] of snapshot) {
    if (value === null) element.style.removeProperty(key)
    else element.style.setProperty(key, value)
  }
}

function snapshotAttributes(element: HTMLElement, keys: string[]): AttributeSnapshot {
  const snapshot: AttributeSnapshot = new Map()
  for (const key of keys) snapshot.set(key, element.getAttribute(key))
  return snapshot
}

function restoreAttributes(element: HTMLElement, snapshot: AttributeSnapshot): void {
  for (const [key, value] of snapshot) {
    if (value === null) element.removeAttribute(key)
    else element.setAttribute(key, value)
  }
}

function snapshotButton(button: HTMLElement): ButtonSnapshot {
  return {
    style: snapshotStyle(button, BUTTON_STYLE_KEYS),
    attributes: snapshotAttributes(button, BUTTON_ATTRIBUTE_KEYS),
  }
}

function ensureButtonSnapshot(state: RailState, button: HTMLElement): void {
  if (state.originalDom.buttons.has(button)) return
  state.originalDom.buttons.set(button, snapshotButton(button))
}

function ensurePreviewSnapshot(state: RailState, preview: HTMLElement): void {
  if (state.originalDom.previews.has(preview)) return
  state.originalDom.previews.set(preview, snapshotStyle(preview, PREVIEW_STYLE_KEYS))
}

function snapshotRailDom(rail: MarkedRail): RailDomSnapshot {
  const snapshot: RailDomSnapshot = {
    railStyle: snapshotStyle(rail, RAIL_STYLE_KEYS),
    railAttributes: snapshotAttributes(rail, RAIL_ATTRIBUTE_KEYS),
    markers: { zcodeBound: rail.__dcuZcodeBound, smoothBound: rail.__dcuSmoothBound },
    buttons: new Map(),
    previews: new Map(),
  }
  rail.querySelectorAll<HTMLElement>(BUTTON_SELECTOR).forEach(button => snapshot.buttons.set(button, snapshotButton(button)))
  const preview = rail.querySelector<HTMLElement>(PREVIEW_SELECTOR)
  if (preview !== null) snapshot.previews.set(preview, snapshotStyle(preview, PREVIEW_STYLE_KEYS))
  return snapshot
}

function restoreRailDom(rail: MarkedRail, state: RailState): void {
  for (const [button, snapshot] of state.originalDom.buttons) {
    restoreStyle(button, snapshot.style)
    restoreAttributes(button, snapshot.attributes)
  }
  for (const [preview, snapshot] of state.originalDom.previews) restoreStyle(preview, snapshot)
  restoreStyle(rail, state.originalDom.railStyle)
  restoreAttributes(rail, state.originalDom.railAttributes)
  if (state.originalDom.markers.zcodeBound === undefined) delete rail.__dcuZcodeBound
  else rail.__dcuZcodeBound = state.originalDom.markers.zcodeBound
  if (state.originalDom.markers.smoothBound === undefined) delete rail.__dcuSmoothBound
  else rail.__dcuSmoothBound = state.originalDom.markers.smoothBound
}

function createScheduler(): RailScheduler {
  const timeouts = new Set<number>()
  const rafs = new Set<number>()
  return {
    timeout(callback, ms) {
      const id = window.setTimeout(() => {
        timeouts.delete(id)
        callback()
      }, ms)
      timeouts.add(id)
      return id
    },
    raf(callback) {
      const id = requestAnimationFrame(() => {
        rafs.delete(id)
        callback()
      })
      rafs.add(id)
      return id
    },
    clear() {
      for (const id of timeouts) window.clearTimeout(id)
      for (const id of rafs) cancelAnimationFrame(id)
      timeouts.clear()
      rafs.clear()
    },
  }
}

function applyHover(rail: HTMLElement, hoverIndex: number | null): void {
  const state = rails.get(rail)
  if (state === undefined) return
  // 用哨兵 undefined 表示「尚未写过」，区别于 null（静息态）。
  // 否则 syncButtonCount 重建 state（activeIndex=null）后紧接着 applyHover(rail, null)
  // 会被早退挡掉，当前轮高亮永远不生效。
  if (state.activeIndex === hoverIndex && hoverIndex !== null) return
  if (state.activeIndex === hoverIndex && state.applied === true) return
  state.activeIndex = hoverIndex
  state.applied = true
  // 当前轮：宿主自己维护 aria-current 并随滚动更新，直接读它，不要用指针几何重算
  // （重算会因 scroller 滚动位移而错位，见对照报告坑 3）。
  const activeButton = rail.querySelector<HTMLElement>('button[aria-current]')
  state.buttons.forEach((button, index) => {
    const distance = hoverIndex === null ? Number.POSITIVE_INFINITY : Math.abs(index - hoverIndex)
    const wave = WAVE[distance]
    const scale = wave === undefined ? 1 : wave[0]
    // 静息时：当前轮用 .9 强调；其余 .58。hover 时整条波覆盖，当前轮让位（ZCode 语义）。
    const isActive = button === activeButton
    const opacity = wave === undefined
      ? (hoverIndex === null && isActive ? ACTIVE_OPACITY : IDLE_OPACITY)
      : String(wave[1])
    const full = wave !== undefined && wave[2]
    button.style.setProperty('--dcu-zcode-scale', String(scale))
    button.style.setProperty('--dcu-zcode-opacity', opacity)
    if (full || (hoverIndex === null && isActive)) {
      button.style.setProperty('--dcu-zcode-color', 'var(--dsw-alias-label-primary)')
    } else {
      button.style.removeProperty('--dcu-zcode-color')
    }
  })
  /* 时序：applyHover 跑在 pointermove 里，此刻预览框的内容与高度都还是上一条的
     （实测滞后一拍：idx20 该补 9px 却读到 h=98 没补；idx30 该补 0 却按旧值补了 9px）。
     双 rAF 后宿主已完成内容渲染与布局，量到的 height 才对应本条。
     再叠一层 setTimeout(0) 是因为宿主在 rAF 之后还有一次状态提交。 */
  if (hoverIndex !== null) {
    state.scheduler.raf(() => {
      state.scheduler.raf(() => {
        state.scheduler.timeout(() => { fixPreviewOffset(rail) }, 0)
      })
    })
  }
}

function indexFromPoint(rail: HTMLElement, clientY: number): number | null {
  const state = rails.get(rail)
  if (state === undefined || state.buttons.length === 0) return null
  // 优先用按钮自身几何逐个命中——不依赖「nav 顶部 + 固定 10px 反推」，
  // 因为 nav 内含 scroller（max-height 420px、可滚动），滚动后 nav rect 不含
  // 滚动位移，反推会整体错位（2026-10-26 对照报告坑 3，39 条即贴上限）。
  for (let index = 0; index < state.buttons.length; index += 1) {
    const rect = state.buttons[index].getBoundingClientRect()
    if (rect.height > 0 && clientY >= rect.top && clientY < rect.bottom) return index
  }
  // 兜底：找不到精确命中时按 marks 容器（自带滚动位移）平均分配。
  const first = state.buttons[0].getBoundingClientRect()
  const last = state.buttons[state.buttons.length - 1].getBoundingClientRect()
  const span = last.bottom - first.top
  if (span <= 0) return null
  const ratio = (clientY - first.top) / span
  if (ratio < 0 || ratio >= 1) return null
  return Math.min(state.buttons.length - 1, Math.floor(ratio * state.buttons.length))
}

/**
 * G5（04-open-gaps）：补齐读屏用的次级 aria 属性。
 *
 * ZCode：每个刻度带 aria-posinset（第几条）/ aria-setsize（共几条），
 * nav 在水合期间带 aria-busy="true"。
 *
 * 近似说明（按要求写明近似）：
 * 宿主没有暴露「是否已水合完成」的状态，这里用「未加载刻度占比」近似 ——
 * 仍有 markUnloaded 的条目时视为仍在加载，给 nav 挂 aria-busy="true"。
 * 这是近似，不是宿主的真实水合信号。
 */
function applyAriaMetadata(rail: HTMLElement, buttons: HTMLElement[]): void {
  const size = buttons.length
  let unloaded = 0
  const state = rails.get(rail)
  buttons.forEach((button, index) => {
    if (state !== undefined) ensureButtonSnapshot(state, button)
    button.setAttribute('aria-posinset', String(index + 1))
    button.setAttribute('aria-setsize', String(size))
    if (button.className.includes('Unloaded')) unloaded += 1
  })
  if (unloaded > 0) {
    rail.setAttribute('aria-busy', 'true')
    rail.setAttribute('data-dcu-rail-unloaded', String(unloaded))
  } else {
    rail.removeAttribute('aria-busy')
    rail.removeAttribute('data-dcu-rail-unloaded')
  }
}

function syncButtonCount(rail: HTMLElement): void {
  const buttons = Array.from(rail.querySelectorAll<HTMLElement>(BUTTON_SELECTOR))
  let state = rails.get(rail)
  if (state === undefined) {
    state = {
      buttons: [],
      activeIndex: null,
      applied: false,
      disposers: [],
      originalDom: snapshotRailDom(rail as MarkedRail),
      scheduler: createScheduler(),
      animatedScrollers: new Set(),
      clickCleanups: new Set(),
    }
    rails.set(rail, state)
  }
  buttons.forEach(button => ensureButtonSnapshot(state, button))
  applyAriaMetadata(rail, buttons)
  if (state.buttons.length !== buttons.length) {
    state.buttons = buttons
    state.activeIndex = null
    state.applied = false
    buttons.forEach((button) => {
      button.style.setProperty('--dcu-zcode-scale', '1')
      button.style.setProperty('--dcu-zcode-opacity', IDLE_OPACITY)
    })
    return
  }
  state.buttons = buttons
}

function bindRail(rail: HTMLElement): void {
  const marked = rail as MarkedRail
  const existing = rails.get(rail)
  if (existing !== undefined && marked.__dcuZcodeBound === true) {
    syncButtonCount(rail)
    return
  }
  syncButtonCount(rail)
  const state = rails.get(rail)
  if (state === undefined) return
  marked.__dcuZcodeBound = true
  state.disposers.push(installClickSmooth(rail, state))
  // 先应用一次静息态，让「当前轮」的强调立即生效（否则要等第一次 hover）。
  applyHover(rail, null)
  const listen = <K extends keyof HTMLElementEventMap>(
    type: K,
    listener: (event: HTMLElementEventMap[K]) => void,
    options?: boolean | AddEventListenerOptions,
  ): void => {
    rail.addEventListener(type, listener, options)
    state.disposers.push(() => rail.removeEventListener(type, listener, options))
  }
  // 宿主滚动时会改 aria-current，跟着重算一次静息强调。
  listen('scroll', () => { applyHover(rail, rails.get(rail)?.activeIndex ?? null) }, true)
  listen('pointermove', (event) => {
    applyHover(rail, indexFromPoint(rail, event.clientY))
  })
  listen('pointerleave', () => {
    applyHover(rail, null)
  })
  /* 键盘焦点波：ZCode 在 onFocus 时也会触发 ±2 条的递进（源码 visualFocus）。
     指针事件不会因 focus 触发，必须单独接 focusin/focusout，否则键盘用户
     看不到任何焦点反馈（2026-10-26 验收实测：focus 第 10 条时 litIdx=-1）。 */
  listen('focusin', (event) => {
    const target = event.target
    if (!(target instanceof HTMLElement)) return
    const index = rails.get(rail)?.buttons.indexOf(target) ?? -1
    if (index >= 0) applyHover(rail, index)
  })
  listen('focusout', (event) => {
    const next = event.relatedTarget
    if (next instanceof Node && rail.contains(next)) return
    applyHover(rail, null)
  })
}

/**
 * G3（04-open-gaps）：让当前条始终留在 rail 视野内。
 *
 * ZCode：aria-current 变化时 `scrollToIndex(active, align:'auto')`，
 * 当前条永不被滚出导航区。
 * DSH 之前完全没有这个机制：rail 可滚（如 45 条 = 450px > 420px）时，
 * 用户滚会话到中段，当前条可能在 rail 视口外，rail 永远停在原位。
 *
 * 注意：只滚 **rail 内部 scroller**，不要用 scrollIntoView 的默认行为
 * ——它会连带滚动所有可滚祖先，把会话区（[data-conversation-scroll]）也拽走。
 * 这里手算偏移，直接改 rail scroller 的 scrollTop。
 */
function keepActiveVisible(rail: HTMLElement): void {
  const active = rail.querySelector<HTMLElement>('button[aria-current]')
  if (active === null) return
  // 宿主的可滚动容器是 rail 内第一个 overflow-y:auto 的后代
  let scroller: HTMLElement | null = null
  for (const el of Array.from(rail.querySelectorAll<HTMLElement>('*'))) {
    const overflowY = window.getComputedStyle(el).overflowY
    if (overflowY === 'auto' || overflowY === 'scroll') {
      scroller = el
      break
    }
  }
  if (scroller === null) return
  const box = scroller.getBoundingClientRect()
  const rect = active.getBoundingClientRect()
  if (rect.height <= 0 || box.height <= 0) return
  // align:'auto' 语义：完全可见就不动；越界多少补多少，不做居中。
  if (rect.top < box.top) {
    scroller.scrollTop -= box.top - rect.top
  } else if (rect.bottom > box.bottom) {
    scroller.scrollTop += rect.bottom - box.bottom
  }
}

function scan(): void {
  /* 宿主切会话、轮次退到 2 以下时会整个卸掉 nav，不会通知本插件。留在 rails 里的条目
     会带走监听、定时器、滚动动画和观察器订阅 —— 每切一次会话积一份，直到整插件停用。
     这里在每轮 scan 里回收已脱离文档的轨道。 */
  for (const [rail, state] of rails) {
    if (rail.isConnected) continue
    disposeRail(rail, state)
    rails.delete(rail)
  }
  document.querySelectorAll<HTMLElement>(NAV_SELECTOR).forEach((rail) => {
    bindRail(rail)
    syncContentHeight(rail)
    // observe() 幂等：放这里而不是安装时一次性观察，懒挂载的新 rail 才不会被漏掉。
    sizeObserver?.observe(rail)
    /* 宿主的 aria-current 是「随滚动异步出现」的：nav 刚挂载时还没有任何一条被标记，
       此时 applyHover(rail, null) 写不出当前轮强调。每次 scan 都重算一次，
       MutationObserver 会在 aria-current 加上/变化时再触发 scan。 */
    const state = rails.get(rail)
    if (state !== undefined) {
      state.applied = false
      applyHover(rail, state.activeIndex)
    }
  })
}

/** 内容高度的自定义属性；CSS 侧用它算居中边界（见 CodexSidebar 的 nav 定位规则）。 */
const CONTENT_H_VAR = '--dcu-rail-content-h'

/**
 * 把导航的**真实内容高度**写进 CSS 变量（2026-11-11）。
 *
 * 为什么需要：宿主 `.JXrxFq_frame` 自带
 *   `max-height: min(max(0px, railBand - 64px), 420px); overflow: visible`
 * ——盒子高度被 420px 上限截断，但内容不被截（overflow 可见），多出的部分直接溢出到
 * 盒子之外。而 `translateY(-50%)` 是按**盒子**高度算的，盒子被截得越矮，视觉中心越偏上。
 * 刻度少（3~8 个，内容 30~80px）时盒子≈内容，偏差不可见；刻度多到 40+ 时内容 400px+，
 * 盒子被截在 420px，偏差可达 20px 以上 —— 这就是「不同会话位置不一样」的机制。
 *
 * CSS 侧解掉 max-height 后盒子恒等于内容高，此时 clamp 需要一个「内容高」输入。
 * 这里用首末按钮的**几何跨度**算，而不是读 `rail.offsetHeight`：后者正是被截断过的
 * 那个不可信的值，读了等于没修。
 */
function syncContentHeight(rail: HTMLElement): void {
  const buttons = rail.querySelectorAll<HTMLElement>(BUTTON_SELECTOR)
  if (buttons.length === 0) {
    rail.style.removeProperty(CONTENT_H_VAR)
    return
  }
  const first = buttons[0].getBoundingClientRect()
  const last = buttons[buttons.length - 1].getBoundingClientRect()
  const contentH = Math.round(last.bottom - first.top)
  if (contentH > 0) rail.style.setProperty(CONTENT_H_VAR, `${contentH}px`)
  syncSlotAnchor(rail)
}

/** 定位祖先顶部相对视口顶的距离（CSS 里 top 是相对它算的）。 */
const SLOT_ANCHOR_VAR = '--dcu-rail-slot-top'

/**
 * 把定位祖先的顶边位置写进变量（2026-11-11 四修，居中对齐 ZCode 的关键一步）。
 *
 * 为什么必须实测：DSH 的 nav 是 `position:absolute`，其 `top` 相对 `.JXrxFq_slot` 解析，
 * 而 slot 本身位于标题栏下方（实测 y=48，高度 0）。所以直接写 `top:50dvh` 会落到
 * 48 + 410 = 458，比目标（会话面板中心 434）低 24px —— 这个偏差就是用户看到的「没居中」。
 *
 * ZCode 不需要这步，因为它的索引栏相对的就是面板容器本身（父容器 top=53 高 743，
 * `top-1/2` 直接命中面板中心）。DSH 的 slot 是 0 高占位节点，百分比对它无意义，
 * 只能把「面板中心 − slot顶」换算成像素。
 *
 * 用实测而非硬编码 48：标题栏高度在 mac/Windows/全屏三种状态下不同。
 */
function syncSlotAnchor(rail: HTMLElement): void {
  const parent = rail.offsetParent
  if (!(parent instanceof HTMLElement)) {
    rail.style.removeProperty(SLOT_ANCHOR_VAR)
    return
  }
  const top = Math.round(parent.getBoundingClientRect().top)
  rail.style.setProperty(SLOT_ANCHOR_VAR, `${top}px`)
}

/**
 * 浮层垂直补偿（只在宿主**未钳制**时生效）。
 *
 * 宿主定位：`top = --turn-preview-center - 50`（固定 50，不是 height/2），
 * 且两端会被钳制：顶部 `top >= 0`、底部 `top <= 容器高 - 框高 - 2`。
 * 框高常态 98px，此时 `-50` 恰好≈半高，看不出问题；
 * 但「只有提问、没有回答」的轮次框高只有 40px，按 50 偏移就偏上 30px。
 *
 * 2026-10-26 验收补充：均匀补偿 `(98px - 100%)/2` 在**钳制区**会变成双重位移
 * （宿主先钳 top，我再 translate，实测 idx3 偏差 35px、idx42 偏差 -35px）。
 * 所以必须判断「理想 top 是否越界」：越界说明宿主已经钳过，不能再补偿。
 */
/**
 * 悬停预览框。宿主结构（2026-12-07 核对活体 0.2.1-rc.2 app.asar 与 chat@0.2.0-rc.2 源码）：
 * nav.frame > div[role=tooltip].<hash>_preview，带内联 --turn-preview-center。
 * 块名 preview 稳定、哈希前缀随构建变，所以优先按 role=tooltip 定位——只认哈希类名的话，
 * 宿主换一次构建（0.2.0-rc.2 的 eGxaPq_ 与 0.2.1-rc.2 的 JXrxFq_ 就不一样）顶对齐就静默失效。
 */
const PREVIEW_SELECTOR = '[role="tooltip"], [class*="_preview"]'
const PREVIEW_HALF = 50
const PREVIEW_NORMAL_H = 98

function fixPreviewOffset(rail: HTMLElement): void {
  const preview = rail.querySelector<HTMLElement>(PREVIEW_SELECTOR)
  if (preview === null) return
  const state = rails.get(rail)
  if (state !== undefined) ensurePreviewSnapshot(state, preview)
  const railRect = rail.getBoundingClientRect()
  const rect = preview.getBoundingClientRect()
  if (rect.height <= 0) return
  const target = Number.parseFloat(preview.style.getPropertyValue('--turn-preview-center'))
  if (!Number.isFinite(target)) return
  /*
   * 只在「宿主未钳制」时补偿高度差；一旦钳制就设 0。
   *
   * 原因（2026-10-26 实测三次确认）：宿主先把 top 夹到 [0, railH - h - 2]，
   * 钳制后框已经贴着容器边缘。此时若再加任何 offset，等于在已贴边的位置上
   * 再推一把，会把框推离目标更远——实测加「贴边避让」后末条误差从 -35px 恶化到 -69px。
   * 所以钳制区的正确做法是 offset = 0，让宿主的贴边行为自己生效。
   */
  /*
   * 2026-10-26 起改为 **ZCode 口径：顶对齐**（CDP 实测 ZCode 三条刻度 topDelta 恒为 0）。
   * 顶对齐后不再需要任何垂直补偿：浮层顶 = 当前 hover 刻度顶，
   * 也就不会出现「居中在容器两端被钳位导致 28~48px 偏差」的问题。
   *
   * 宿主的 top 由 --turn-preview-center（中心位置）驱动，我们要把它换算成刻度顶：
   *   previewTop = 刻度顶相对导航的偏移 = center - 5（每条刻度高 10px，中心距顶 5px）
   * 这里直接读被 hover 的按钮几何，不猜。
   */
  const hoverIndex = state?.activeIndex
  const activeButton = hoverIndex !== null && hoverIndex !== undefined
    ? state?.buttons[hoverIndex]
    : null
  if (activeButton !== undefined && activeButton !== null) {
    const btnRect = activeButton.getBoundingClientRect()
    preview.style.setProperty('--dcu-preview-top', `${btnRect.top - railRect.top}px`)
  }
  preview.style.setProperty('--dcu-preview-shift', '0px')
}

/**
 * 点击刻度的平滑滚动。
 *
 * 宿主点击后是**瞬跳**（实测 scrollTop 7796 → 5231，只有 2 个不同值，bigJump=true）。
 * ZCode 是 `behavior:'smooth'` 的缓动动画，这是用户「一比一复刻」口径里最明显的一项。
 *
 * 做法（不逆向宿主内部映射，零猜测）：
 *   capture 阶段拦下 click → 记 scrollTop₀ → 放行宿主完成跳转
 *   → 下一帧读 scrollTop₁ → 回写 scrollTop₀ → 自己缓动到 scrollTop₁。
 *
 * 为什么不用容器上的 `scroll-behavior:smooth`：
 * 宿主「跟随底部」会在每次流式 tick 赋值 scrollTop，那条 CSS 会把那些赋值
 * 也变成动画，导致滚动永远追不上新消息（报告二已把这个陷阱拦下）。
 * 这里只在点击时临时接管，动画结束立刻释放，不影响跟随底部。
 */

/**
 * 点击后的即时反馈（解决「点了没反应」）。
 *
 * 实测（五轮验收报告坑 2）：点击远距离刻度时，宿主跨数万像素挂载内容需要 ~1 秒，
 * 这段期间 scrollTop 完全不动、界面上没有任何变化——用户会以为点击没生效而重复点。
 * 这段等待是宿主侧成本，插件无法缩短，但可以**把「无响应」变成「已受理」**：
 * 让被点击的刻度立刻进入 peak 态（scaleX 2.6 / 全前景色），停留 ~260ms 再交还给正常 hover 逻辑。
 *
 * 纯视觉、不改滚动、无副作用；即使后续宿主跳转失败，用户也只会看到刻度闪了一下。
 */
const CLICK_FEEDBACK_MS = 260

function flashClickedTick(rail: HTMLElement, button: HTMLElement, state: RailState): void {
  button.style.setProperty('--dcu-zcode-scale', '2.6')
  button.style.setProperty('--dcu-zcode-opacity', '1')
  button.style.setProperty('--dcu-zcode-color', 'var(--dsw-alias-label-primary)')
  state.scheduler.timeout(() => {
    // 交还：把当前 hover 状态重新应用一次，避免与指针位置脱节。
    const current = rails.get(rail)
    if (current !== undefined) {
      current.applied = false
      applyHover(rail, current.activeIndex)
    }
  }, CLICK_FEEDBACK_MS)
}

function installClickSmooth(rail: HTMLElement, state: RailState): () => void {
  const marked = rail as MarkedRail
  if (marked.__dcuSmoothBound === true) return () => {}
  marked.__dcuSmoothBound = true
  const clickListener = (event: MouseEvent): void => {
    const target = event.target
    if (!(target instanceof Element)) return
    const button = target.closest('button')
    if (button === null || !rail.contains(button)) return
    const scroller = conversationScroller()
    if (scroller === null) return
    // 已加载的轮次才有意义；markUnloaded 的按钮点下去会触发异步加载，交给宿主。
    if (button.className.includes('Unloaded')) return

    /* 保留原有“放行宿主跳转 → capture scroll 同步回滚 → 自己缓动”的口径；
       这里只把临时监听、rAF 与动画 scroller 纳入 per-rail 清理。 */
    const from = scroller.scrollTop
    flashClickedTick(rail, button, state)
    let hijacked = false
    let cleaned = false
    const cleanup = (): void => {
      if (cleaned) return
      cleaned = true
      scroller.removeEventListener('scroll', onScroll, true)
      state.clickCleanups.delete(cleanup)
    }
    const onScroll = (): void => {
      if (hijacked) return
      const now = scroller.scrollTop
      if (Math.abs(now - from) < 4) return
      hijacked = true
      scroller.scrollTop = from
      cleanup()
      animateScroll(scroller, now)
      state.animatedScrollers.add(scroller)
    }
    state.clickCleanups.add(cleanup)
    scroller.addEventListener('scroll', onScroll, true)
    // 兜底：若宿主这一下没有改 scrollTop（比如点的是当前轮），1 帧后自行卸掉监听。
    state.scheduler.raf(() => {
      if (!hijacked) cleanup()
    })
  }
  rail.addEventListener('click', clickListener, true)
  let disposed = false
  return () => {
    if (disposed) return
    disposed = true
    rail.removeEventListener('click', clickListener, true)
    for (const cleanup of [...state.clickCleanups]) cleanup()
    state.clickCleanups.clear()
  }
}

/** 把观察器回调记下的工作合并到下一帧执行；同一帧内到达的多批变更只跑一次。 */
function scheduleObserverWork(): void {
  if (observerFrame !== undefined) return
  observerFrame = requestAnimationFrame(() => {
    observerFrame = undefined
    const attributes = observerPendingAttributes
    const children = observerPendingChildren
    const settled = observerMotionSettled
    observerPendingAttributes = false
    observerPendingChildren = false
    observerMotionSettled = false
    /* 2026-11-04（用户报「开合一路掉帧」）：侧栏开合会改 grid-template-columns 等 style，
       飞行期间每帧都有 DOM 写入，而导航与刻度不可能在飞行中变化——跳过，落定后补跑一次。
       判定留在帧里做：标记在场且这一帧不是「刚被移除」就空转。 */
    if (document.documentElement.hasAttribute('data-dcu-sidebar-motion') && !settled) return
    if (attributes) {
      document.querySelectorAll<HTMLElement>(NAV_SELECTOR).forEach((rail) => {
        const state = rails.get(rail)
        if (state === undefined) return
        state.applied = false
        applyHover(rail, state.activeIndex)
        keepActiveVisible(rail)
      })
    }
    if (children || settled) scan()
  })
}

/** 启动：宿主导航是懒挂载的，用 MutationObserver 等它出现。 */
export function observeZcodeTurnRail(): void {
  if (bound || typeof document === 'undefined') return
  bound = true
  /* 尺寸观察器必须先建后 scan —— scan 里会对每条 rail 调 observe()，
     并把内容高写进 CSS 变量。放在 scan 之后建会让首屏那次测量白跑。 */
  if (typeof ResizeObserver === 'function') {
    sizeObserver = new ResizeObserver(() => {
      document.querySelectorAll<HTMLElement>(NAV_SELECTOR).forEach(syncContentHeight)
    })
  }
  scan()
  observer = new MutationObserver((records) => {
    /* 属性变更（aria-current 移位）不改变 DOM 结构，只走 applyHover + keepActiveVisible 这条轻路径；
       scan 里有「applied=false 后重量」的逻辑，也足够让高亮跟上。
       2026-10-26 验收实测：只订阅 childList 时，滚到中段/底部后高亮钉在旧条
       （aria-current=32 而强调仍是 18），滚动到顶恰好碰上一次 childList 才碰巧对。 */
    if (records.some((record) => record.type === 'attributes')) observerPendingAttributes = true
    else observerPendingChildren = true
    if (records.some((record) => record.attributeName === 'data-dcu-sidebar-motion')) observerMotionSettled = true
    scheduleObserverWork()
  })
  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['aria-current'],
  })
}

/** 释放一条轨道的全部挂载：监听、定时器、滚动动画、原始值还原、观察器退订。 */
function disposeRail(rail: HTMLElement, state: RailState): void {
  state.scheduler.clear()
  for (const dispose of state.disposers) dispose()
  for (const scroller of state.animatedScrollers) cancelScrollAnimation(scroller)
  sizeObserver?.unobserve(rail)
  restoreRailDom(rail as MarkedRail, state)
}

export function stopZcodeTurnRail(): void {
  observer?.disconnect()
  observer = undefined
  if (observerFrame !== undefined) cancelAnimationFrame(observerFrame)
  observerFrame = undefined
  observerPendingAttributes = false
  observerPendingChildren = false
  observerMotionSettled = false
  sizeObserver?.disconnect()
  sizeObserver = undefined
  for (const [rail, state] of rails) disposeRail(rail, state)
  rails.clear()
  bound = false
}

/** 导出给断言用：距离 → 期望的实际宽度。 */
export function zcodeTickWidth(distance: number): number {
  const wave = WAVE[distance]
  return 12 * (wave === undefined ? 1 : wave[0])
}

export const ZCODE_RAIL_TIMING = { duration: DURATION, easing: TAILWIND_EASE_OUT, itemHeight: ITEM_HEIGHT }
