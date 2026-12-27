export const COMPOSER_MIN_WIDTH = 640
export const COMPOSER_EDGE_BUDGET = 176
/** 按用户要求用最窄宽度替代宿主自适应默认；已有有效偏好不重置，拖拽起点沿用宿主存储。 */
export function initializeComposerWidth(storage: Pick<Storage, 'getItem' | 'setItem'>): void {
  const key = 'dsh.conversation.contentWidth'
  try {
    const saved = Number(storage.getItem(key))
    if (Number.isFinite(saved) && saved > 0) return
    storage.setItem(key, String(COMPOSER_MIN_WIDTH))
  } catch (error) {
    console.warn('[dsh-zcode-ui] 无法初始化输入区宽度，将使用宿主默认值。', error)
  }
}
/** 新建页没有宿主 WidthHandle，补充同一宽度偏好的拖拽入口。 */
export function observeHeroWidthHandles(label: string | (() => string)): () => void {
  const mounted = new Map<HTMLElement, () => void>()
  const style = document.createElement('style')
  // 2026-10-28：删掉手柄的 ::after 竖线（原为 100px 渐变线，hover/focus/dragging 时亮起）。
  // 用户反馈这条线在阅读时会突然亮出来、像内容分隔线。拖动能力与 col-resize 光标保留。
  style.textContent = `[data-phase=hero]:has([data-conversation-scroll]){position:relative}[data-dcu-width-handle]{position:absolute;top:0;bottom:0;width:32px;padding:0;border:0;background:transparent;cursor:col-resize;touch-action:none;z-index:8;outline-offset:-5px}[data-dcu-width-handle=left]{right:calc(50% + var(--dsh-chat-user-width,640px) / 2 + 16px);left:auto}[data-dcu-width-handle=right]{left:calc(50% + var(--dsh-chat-user-width,640px) / 2 + 16px);right:auto}[data-phase=hero]:has([data-conversation-composer-overlay]) [data-dcu-width-handle]{display:none}`
  document.head.append(style)
  /*
   * 2026-12-16（DSH 0.3.0-rc.2）：0.3 的 hero 卡片宽度由 ZCode 布局常量固定为 848+16=864
   * （见 new-conversation-style.ts），而本手柄按 --dsh-chat-user-width（640）定位并 z-index:8 通高，
   * 实测落在 864 卡片内部：左柄 x=404..436 正好盖住「选择工作区」按钮中心（x=351..469, y=648..676），
   * 点击被拦截；右柄 x=1108..1140 盖住模型按钮右缘。0.3 宿主自己在 active 阶段渲染原生
   * widthHandle（[data-width-handle]），hero 阶段无需插件再补一套；检测到 0.3 的
   * [data-conversation-content][data-conversation-variant] 就不挂 hero 手柄（0.2 无此属性，行为不变）。
   */
  const hostOwnsWidthHandles = () =>
    document.querySelector('[data-conversation-content][data-conversation-variant]') !== null
  const sync = () => {
    for (const [root, dispose] of mounted) {
      if (!root.isConnected || root.dataset.phase !== 'hero') { dispose(); mounted.delete(root) }
    }
    if (hostOwnsWidthHandles()) return
    for (const root of document.querySelectorAll<HTMLElement>('[data-phase=hero]')) {
      if (mounted.has(root) || !root.querySelector('[data-conversation-scroll]')) continue
      const clamp = (value: number) => Math.min(Math.max(COMPOSER_MIN_WIDTH, value), Math.max(COMPOSER_MIN_WIDTH, root.clientWidth - COMPOSER_EDGE_BUDGET))
      const current = () => {
        const raw = getComputedStyle(root).getPropertyValue('--dsh-chat-user-width')
        return clamp(parseFloat(raw) || COMPOSER_MIN_WIDTH)
      }
      const publish = (width: number, save: boolean) => {
        const value = clamp(width)
        root.style.setProperty('--dsh-chat-user-width', `${value}px`)
        if (save) {
          try { localStorage.setItem('dsh.conversation.contentWidth', String(value)) }
          catch (error) { console.warn('[dsh-zcode-ui] 无法保存输入区宽度。', error) }
        }
      }
      const handleAborts: AbortController[] = []
      const handles = ['left', 'right'].map(side => {
        const abort = new AbortController()
        handleAborts.push(abort)
        const handle = document.createElement('button')
        handle.type = 'button'
        handle.dataset.dcuWidthHandle = side
        handle.setAttribute('aria-label', typeof label === 'function' ? label() : label)
        let origin = 0
        let initial = COMPOSER_MIN_WIDTH
        let dragging = false
        handle.addEventListener('pointerdown', event => {
          if (event.button !== 0) return
          event.preventDefault()
          origin = event.clientX
          initial = current()
          dragging = true
          handle.dataset.dragging = ''
          handle.setPointerCapture(event.pointerId)
        }, { signal: abort.signal })
        handle.addEventListener('pointermove', event => {
          if (dragging) publish(initial + (event.clientX - origin) * (side === 'right' ? 2 : -2), false)
        }, { signal: abort.signal })
        handle.addEventListener('pointerup', event => {
          if (!dragging) return
          publish(initial + (event.clientX - origin) * (side === 'right' ? 2 : -2), true)
          dragging = false
          delete handle.dataset.dragging
          handle.releasePointerCapture(event.pointerId)
        }, { signal: abort.signal })
        handle.addEventListener('lostpointercapture', () => {
          if (dragging) publish(initial, false)
          dragging = false
          delete handle.dataset.dragging
        }, { signal: abort.signal })
        handle.addEventListener('keydown', event => {
          if (!['ArrowLeft', 'ArrowRight', 'Home'].includes(event.key)) return
          event.preventDefault()
          const delta = (event.key === 'ArrowRight' ? 1 : -1) * (side === 'right' ? 1 : -1) * 20
          publish(event.key === 'Home' ? COMPOSER_MIN_WIDTH : current() + delta, true)
        }, { signal: abort.signal })
        root.append(handle)
        return handle
      })
      mounted.set(root, () => {
        for (const abort of handleAborts) abort.abort()
        handles.forEach(handle => handle.remove())
      })
    }
  }
  const observer = new MutationObserver(sync)
  observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-phase'] })
  sync()
  return () => { observer.disconnect(); mounted.forEach(dispose => dispose()); mounted.clear(); style.remove() }
}
