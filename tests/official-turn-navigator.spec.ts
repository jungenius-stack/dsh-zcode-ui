import { afterEach, expect, test, vi } from 'vitest'
import { markOfficialTurnNavigators, observeOfficialTurnNavigators } from '../src/client/official-turn-navigator.ts'

afterEach(() => {
  document.body.replaceChildren()
  delete document.documentElement.dataset.dcuOfficialTurnNavigatorSupported
  vi.restoreAllMocks()
})

function officialNavigator(): HTMLElement {
  const nav = document.createElement('nav')
  nav.style.setProperty('--turn-natural-height', '72px')
  const marks = document.createElement('div')
  const button = document.createElement('button')
  button.type = 'button'
  button.setAttribute('aria-label', '跳转到第 1 轮')
  marks.append(button)
  const tooltip = document.createElement('div')
  tooltip.role = 'tooltip'
  nav.append(marks, tooltip)
  return nav
}

test('实际官方导航不依赖宿主层级也能获得稳定标记', () => {
  const wrapper = document.createElement('section')
  const nested = document.createElement('aside')
  const nav = officialNavigator()
  nested.append(nav)
  wrapper.append(nested)
  document.body.append(wrapper)

  expect(markOfficialTurnNavigators(document)).toBe(1)
  expect(nav.dataset.dcuOfficialTurnNavigator).toBe('true')
  expect(nav.querySelector('button')?.dataset.dcuOfficialTurnMark).toBeUndefined()
  expect(nav.querySelector('[role="tooltip"]')?.getAttribute('data-dcu-official-turn-tooltip')).toBeNull()
})

test('普通导航不会被误认为官方轮次导航', () => {
  const nav = document.createElement('nav')
  nav.append(document.createElement('button'))
  document.body.append(nav)

  expect(markOfficialTurnNavigators(document)).toBe(0)
  expect(nav.hasAttribute('data-dcu-official-turn-navigator')).toBe(false)
})

test('0.1.7 官方导航不再内联高度变量时仍按刻度按钮识别', () => {
  const nav = document.createElement('nav')
  nav.setAttribute('aria-label', '轮次导航')
  const button = document.createElement('button')
  button.type = 'button'
  button.setAttribute('aria-label', '跳转到第 1 轮')
  button.dataset.index = '0'
  nav.append(button)
  document.body.append(nav)

  expect(markOfficialTurnNavigators(document)).toBe(1)
  expect(nav.dataset.dcuOfficialTurnNavigator).toBe('true')
})

test('带标签的侧栏导航没有轮次刻度时不会被标记', () => {
  const nav = document.createElement('nav')
  nav.setAttribute('aria-label', '主导航')
  const button = document.createElement('button')
  button.type = 'button'
  button.setAttribute('aria-label', '新任务')
  nav.append(button)
  document.body.append(nav)

  expect(markOfficialTurnNavigators(document)).toBe(0)
})

test('观察器会标记稍后挂载的官方导航并在停用时清理', async () => {
  const stop = observeOfficialTurnNavigators(document, async () => new Response(JSON.stringify({
    capabilities: { officialTurnNavigator: false },
  })))
  const nav = officialNavigator()
  document.body.append(nav)
  await new Promise(resolve => setTimeout(resolve, 20))

  expect(nav.dataset.dcuOfficialTurnNavigator).toBe('true')
  stop()
  expect(nav.hasAttribute('data-dcu-official-turn-navigator')).toBe(false)
})

test('capability 声称支持但 DOM 无官方导航时，不得隐藏自绘轨（2026-12-07 实测修正）', async () => {
  // 真实事故：DSH 0.2.1-rc.2 的 capabilities 返回 officialTurnNavigator: true，
  // 但会话里官方导航并未渲染（nav 数 0）。旧实现只看 capability 就设 SUPPORTED，
  // CSS 立刻把自绘轨 display:none —— 用户侧轮次导航整体消失且无报错。
  // 新语义：SUPPORTED 只表示「官方导航确实在 DOM 里」。
  const stop = observeOfficialTurnNavigators(document, async () => new Response(JSON.stringify({
    capabilities: { officialTurnNavigator: true },
  }), { status: 200 }))
  await new Promise(resolve => setTimeout(resolve, 0))
  // DOM 里没有官方 nav → 属性必须为 false，自绘轨保持可见。
  expect(document.documentElement.hasAttribute('data-dcu-official-turn-navigator-supported')).toBe(false)

  // 官方导航真的挂载后才允许隐藏自绘轨。
  document.body.append(officialNavigator())
  await new Promise(resolve => setTimeout(resolve, 0))
  await new Promise(resolve => requestAnimationFrame(() => resolve(undefined)))
  expect(document.documentElement.dataset.dcuOfficialTurnNavigatorSupported).toBe('true')

  stop()
  expect(document.documentElement.hasAttribute('data-dcu-official-turn-navigator-supported')).toBe(false)
})

test('全局观察：任何 childList 变更都按帧调度（官方导航是懒挂载的）', async () => {
  document.body.append(officialNavigator())
  let queuedFrame: FrameRequestCallback | undefined
  const requestFrame = vi.spyOn(window, 'requestAnimationFrame').mockImplementation(callback => {
    queuedFrame = callback
    return 1
  })
  const stop = observeOfficialTurnNavigators(document, async () => new Response(JSON.stringify({
    capabilities: { officialTurnNavigator: false },
  })))
  expect(requestFrame).toHaveBeenCalledTimes(1)
  queuedFrame?.(0)

  // 2026-10-18：原先这条断言要求「插入无关 <p> 不调度」——正是这个优化造成漏检。
  // 实测宿主先插入空的 <div class="JXrxFq_slot">，19ms 后才把 nav 填进去；
  // 那次「填充」如果被过滤掉，官方导航就永远标不上，本插件会以为宿主没有官方刻度，
  // 自绘的那条便一直存在（视觉上就是「左右各一条索引栏」）。
  // 现在所有 childList 变更都会调度，rAF 已做合并，代价可忽略。
  document.body.append(document.createElement('p'))
  await Promise.resolve()
  expect(requestFrame).toHaveBeenCalledTimes(2)
  queuedFrame?.(0)

  document.body.append(officialNavigator())
  await Promise.resolve()
  expect(requestFrame).toHaveBeenCalledTimes(3)
  stop()
})

test('10 次 install/dispose 无 observer/rAF 残留，迟到 promise/rAF 不改标记', async () => {
  const observers: Array<{ disconnected: boolean }> = []
  class TrackedObserver {
    disconnected = false
    constructor(_callback: MutationCallback) { observers.push(this) }
    observe() {}
    disconnect() { this.disconnected = true }
  }
  const previousObserver = globalThis.MutationObserver
  vi.stubGlobal('MutationObserver', TrackedObserver)
  const frameCallbacks: FrameRequestCallback[] = []
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation(callback => {
    frameCallbacks.push(callback)
    return frameCallbacks.length
  })
  vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {})
  const nav = officialNavigator()
  document.body.append(nav)
  try {
    for (let index = 0; index < 10; index += 1) {
      const before = observers.length
      const stop = observeOfficialTurnNavigators(document, async () => new Response(JSON.stringify({
        capabilities: { officialTurnNavigator: false },
      })))
      expect(observers.length).toBe(before + 1)
      const pending = frameCallbacks.splice(0)
      for (const callback of pending) callback(0)
      await Promise.resolve()
      await Promise.resolve()
      expect(nav.dataset.dcuOfficialTurnNavigator).toBe('true')
      stop()
      expect(observers[before]!.disconnected).toBe(true)
      expect(nav.hasAttribute('data-dcu-official-turn-navigator')).toBe(false)
      expect(document.documentElement.hasAttribute('data-dcu-official-turn-navigator-supported')).toBe(false)
      expect(frameCallbacks.length).toBe(0)
    }

    let release!: (value: Response) => void
    const stop = observeOfficialTurnNavigators(document, () => new Promise<Response>(resolve => { release = resolve }))
    const lateFrame = frameCallbacks.splice(0)[0]
    stop()
    lateFrame?.(0)
    release(new Response(JSON.stringify({ capabilities: { officialTurnNavigator: true } })))
    await Promise.resolve()
    await Promise.resolve()
    expect(nav.hasAttribute('data-dcu-official-turn-navigator')).toBe(false)
    expect(document.documentElement.hasAttribute('data-dcu-official-turn-navigator-supported')).toBe(false)
  } finally {
    vi.stubGlobal('MutationObserver', previousObserver)
  }
})
