/**
 * 用户消息操作行的「悬停保持」（修 hover 边界高频闪烁）。
 *
 * ── 问题（2026-12-09 活体实测，CDP 9223）──────────────────────────────
 * 操作行是「hover 才显」的（ZCode 规格：默认 opacity:0，hover 消息行时 opacity:1）。
 * 宿主把用户轮的最后一颗按钮**四条边全部贴死**流式行容器（右/下边距实测 0px），
 * 于是「光标停在删除钮右缘」= 「光标停在悬停边界的悬崖上」：真实鼠标 ±1px 噪声
 * 一跨出容器，行 `:hover` 立刻为 false，整排按钮在 1↔0 之间反复过渡 = 视觉闪烁。
 * 助手行有 595px 右边距，所以只在用户行这一处发生。
 *
 * ── 为什么不用 CSS 补几何 ───────────────────────────────────────────
 * 已实测 8 个 CSS 方案（padding / 负 margin / 伪元素 / transform / 时序）全部有副作用：
 * 要么移动气泡与时间戳，要么把伪元素算进父级 scrollWidth 造成溢出，要么挡住按钮点击。
 * 根因是「命中区就是盒子的几何」，而盒子几何决定内容排布——CSS 里二者不可兼得。
 *
 * 本模块绕开几何：监听指针位置，当光标落在「行盒子 + 右/下各 8px」这条带内时，
 * 给行容器加 `data-dcu-hover-hold`，再由样式表把操作行设为 opacity:1。
 * 零几何改动、零时序改动、不改第三方插件。
 *
 * 纪律：
 *   - 只加一个属性 + 一条 opacity 规则，不动 padding/margin/position；
 *   - 同一时刻**最多一条行**被保持（取最近的一条），避免行间空隙里两排按钮同时亮起；
 *   - 监听器全部可卸载；指针离开窗口、窗口失焦、会话区滚动时立即释放（否则按钮会「粘住」）。
 */

import { installOwnedStyle } from './owned-style.ts'

/** 保持区相对行盒子的外扩量（px）。实测 8px 足够覆盖 ±1px 噪声与手抖，1px 反而更糟。 */
const HOLD_SLACK = 8

/** 被保持的行容器标记。样式表按它生效，不改变任何几何。 */
export const ACTION_HOVER_HOLD_ATTRIBUTE = 'data-dcu-hover-hold'

/** 行内最后一颗按钮的「命中扩展」标记：伪元素把它的悬停区探进容器外的空白 8px。 */
export const ACTION_EDGE_HIT_ATTRIBUTE = 'data-dcu-edge-hit'

export const ACTION_HOVER_HOLD_STYLE_ID = 'dcu-action-hover-hold'

/** 只在会话区、只对用户轮。选择器与 conversation-layout 的归属规则一致（宿主哈希类）。 */
const USER_FLOW_ITEM_SELECTOR = '[data-conversation-scroll] .icaHSq_flowItem[data-chat-flow-kind="user"]'

/**
 * 属性规则的优先级说明：基础规则 `... .icaHSq_flowItem:hover .ppByMG_actions` 是
 * (0,4,0)。这里用 `[data-conversation-scroll] .icaHSq_column .icaHSq_flowItem[attr]
 * .ppByMG_actions` 同为 (0,4,0)，但两条规则都把 opacity 设为 1，先到后到都不影响结果；
 * 对 (0,3,0) 的 `opacity:0` 基础规则则稳定胜出。
 *
 * 第二条（命中扩展）解决的是**另一层闪烁**：光标停在最后一颗按钮右缘时，按钮自己的
 * `:hover` 也在反复丢——于是它的悬停配色（危险色底的 0.14s 过渡）和它的 tooltip
 * 会跟着频闪。整排 opacity 修好以后，这一层仍然肉眼可见，所以必须一起修。
 * 做法：给最后一颗按钮加一个**只吃指针、不吃几何**的伪元素，把悬停区往右、往下
 * 各探 8px 进容器外的空白里；按钮本体位置与尺寸一个像素都不动。
 * 代价：这 8px 也会命中按钮本体（hover/click 都算在按钮上），所以装了
 * 下面的点击保护——落在按钮真实矩形外的点击一律吞掉，不会被误判成「点删除」。
 */
const HOLD_STYLE = `[data-conversation-scroll] .icaHSq_column .icaHSq_flowItem[${ACTION_HOVER_HOLD_ATTRIBUTE}] .ppByMG_actions,
[data-conversation-scroll] .icaHSq_column .icaHSq_flowItem[${ACTION_HOVER_HOLD_ATTRIBUTE}] .d1vkyW_actions{opacity:1}
[data-conversation-scroll] .icaHSq_column .icaHSq_flowItem[data-chat-flow-kind="user"] [${ACTION_EDGE_HIT_ATTRIBUTE}]{position:relative}
[data-conversation-scroll] .icaHSq_column .icaHSq_flowItem[data-chat-flow-kind="user"] [${ACTION_EDGE_HIT_ATTRIBUTE}]::after{content:"";position:absolute;top:0;right:-${HOLD_SLACK}px;bottom:-${HOLD_SLACK}px;left:0;pointer-events:auto}`

/** 命中扩展相对按钮真实矩形的外扩量（px），与保持带同一个值。 */
const CLICK_GUARD_TOLERANCE = 1

type Rect = { left: number; top: number; right: number; bottom: number }

/**
 * 判断光标是否落在「行盒子 + 右/下各 slack」的保持带内。
 * 只向右、向下外扩：左侧与上方是空列与轮间空隙，扩过去会让按钮在无意义的区域亮起。
 */
function isInHoldBand(point: { x: number; y: number }, rect: Rect, slack: number): boolean {
  return point.x >= rect.left && point.x <= rect.right + slack
    && point.y >= rect.top && point.y <= rect.bottom + slack
}

/** 到行「右下角」的距离，用于在多条行同时落带时只保留最近的一条。 */
function distanceToCorner(point: { x: number; y: number }, rect: Rect): number {
  return Math.max(0, point.x - rect.right) + Math.max(0, point.y - rect.bottom)
}

export interface ActionHoverHoldOptions {
  /** 注入窗口与文档，默认全局。测试传 JSDOM 的。 */
  doc?: Document
  win?: Window
}

/**
 * 安装悬停保持。返回卸载函数（与 ctx.effect 的约定一致），卸载时清属性、摘监听。
 */
export function installActionHoverHold(options: ActionHoverHoldOptions = {}): () => void {
  const doc = options.doc ?? document
  const win = options.win ?? window
  const disposeStyle = installOwnedStyle(doc, { id: ACTION_HOVER_HOLD_STYLE_ID }, HOLD_STYLE)

  let held: HTMLElement | null = null
  let frame: number | null = null
  let pending: { x: number; y: number } | null = null
  let disposed = false

  const release = (): void => {
    if (held === null) return
    held.removeAttribute(ACTION_HOVER_HOLD_ATTRIBUTE)
    held = null
  }

  /**
   * 给每条用户行的最后一颗按钮补上「命中扩展」标记。
   * 幂等：宿主/第三方重渲染会换掉按钮节点，所以每次判定都补一遍（只查已遍历到的行，代价可忽略）。
   * 不用 CSS `button:last-child`：最后一颗按钮嵌在槽位 div 里，那个选择器会误命中别的按钮。
   */
  const markEdgeHitButton = (row: HTMLElement): void => {
    const buttons = row.querySelectorAll<HTMLElement>('button')
    const last = buttons[buttons.length - 1]
    if (last && !last.hasAttribute(ACTION_EDGE_HIT_ATTRIBUTE)) last.setAttribute(ACTION_EDGE_HIT_ATTRIBUTE, '')
  }

  /** 按当前指针位置重算：最多一条行被保持。 */
  const apply = (): void => {
    frame = null
    if (disposed || pending === null) return
    let best: HTMLElement | null = null
    let bestDistance = Infinity
    for (const row of doc.querySelectorAll<HTMLElement>(USER_FLOW_ITEM_SELECTOR)) {
      markEdgeHitButton(row)
      const rect = row.getBoundingClientRect()
      // 未布局/隐藏的行（宽高为 0）不参与，否则 0 尺寸盒子会「永久落带」。
      if (rect.width === 0 || rect.height === 0) continue
      if (!isInHoldBand(pending, rect, HOLD_SLACK)) continue
      const distance = distanceToCorner(pending, rect)
      if (distance < bestDistance) {
        best = row
        bestDistance = distance
      }
    }
    if (best === held) return
    release()
    if (best === null) return
    best.setAttribute(ACTION_HOVER_HOLD_ATTRIBUTE, '')
    held = best
  }

  /**
   * 点击保护：命中扩展用的伪元素让按钮的悬停区探出 8px，但点击不该跟着探出去
   * （那会变成「在按钮右边的空白里点一下就删轮次」）。
   * 判据是**指针坐标是否落在按钮真实矩形内**，不是 event.target——伪元素不是 target，
   * 它的事件目标就是这个按钮本体。
   * `detail === 0` 是键盘触发（Enter/Space），没有坐标，必须放行。
   */
  const onClickCapture = (event: MouseEvent): void => {
    if (event.detail === 0) return
    const target = event.target as Element | null
    const button = target?.closest?.(`[${ACTION_EDGE_HIT_ATTRIBUTE}]`) as HTMLElement | null
    if (button === null) return
    const rect = button.getBoundingClientRect()
    if (rect.width === 0 || rect.height === 0) return
    if (event.clientX > rect.right + CLICK_GUARD_TOLERANCE || event.clientY > rect.bottom + CLICK_GUARD_TOLERANCE) {
      event.preventDefault()
      event.stopImmediatePropagation()
    }
  }

  const onPointerMove = (event: PointerEvent): void => {
    // 触摸没有悬停语义；笔与鼠标一样会悬停，保留。
    if (event.pointerType === 'touch') {
      release()
      return
    }
    pending = { x: event.clientX, y: event.clientY }
    if (frame !== null) return
    frame = win.requestAnimationFrame(apply)
  }

  /** 指针离开窗口：没有任何指针了，必须释放，否则属性会永久留在行上。 */
  const onPointerLeave = (): void => {
    pending = null
    release()
  }

  /** 会话区滚动会让缓存的行位置失效；先释放，下一次 pointermove 会重新判定。 */
  const onScroll = (): void => {
    pending = null
    release()
  }

  doc.addEventListener('pointermove', onPointerMove, { passive: true, capture: true })
  doc.addEventListener('pointerleave', onPointerLeave, { passive: true, capture: true })
  doc.addEventListener('scroll', onScroll, { passive: true, capture: true })
  doc.addEventListener('click', onClickCapture, true)
  win.addEventListener('blur', onPointerLeave)

  // 先给已有行补标记：用户可能一进来就把光标停在边界上，此时还没发生 pointermove。
  for (const row of doc.querySelectorAll<HTMLElement>(USER_FLOW_ITEM_SELECTOR)) markEdgeHitButton(row)

  return (): void => {
    if (disposed) return
    disposed = true
    if (frame !== null) {
      win.cancelAnimationFrame(frame)
      frame = null
    }
    pending = null
    doc.removeEventListener('pointermove', onPointerMove, { capture: true })
    doc.removeEventListener('pointerleave', onPointerLeave, { capture: true })
    doc.removeEventListener('scroll', onScroll, { capture: true })
    doc.removeEventListener('click', onClickCapture, true)
    win.removeEventListener('blur', onPointerLeave)
    release()
    for (const button of doc.querySelectorAll<HTMLElement>(`[${ACTION_EDGE_HIT_ATTRIBUTE}]`)) {
      button.removeAttribute(ACTION_EDGE_HIT_ATTRIBUTE)
    }
    disposeStyle()
  }
}
