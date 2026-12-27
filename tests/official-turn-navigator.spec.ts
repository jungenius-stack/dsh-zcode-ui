import { afterEach, expect, test, vi } from 'vitest'
import { markOfficialTurnNavigators, observeOfficialTurnNavigators } from '../src/client/official-turn-navigator.ts'

const MARKED = 'data-dcu-official-turn-navigator'
const EMPTY = 'data-dcu-official-turn-empty'
const SUPPORTED = 'data-dcu-official-turn-navigator-supported'

afterEach(() => {
  document.body.replaceChildren()
  document.body.removeAttribute('data-dcu-sidebar-motion')
  for (const attribute of [SUPPORTED, 'data-dcu-sidebar-motion']) document.documentElement.removeAttribute(attribute)
  // 先还原 spy 再还原时钟：留着接管 requestAnimationFrame 的假时钟会给出不匹配的帧句柄。
  vi.restoreAllMocks()
  // stubGlobal 装的假 MutationObserver 不在 restoreAllMocks 的管辖范围内；不摘掉的话，
  // 它会被后面每个用例继承，观察器永远收不到回调。
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

type RailOptions = { hash?: string; turns?: number; marksHeight?: number }

/**
 * DSH 官方轮次导航的真实结构（2026-12-07 核对）：活体 0.2.1-rc.2 的 app.asar 与宿主包
 * `dsh-client-ui-chat@0.2.0-rc.2` 的源码一致——
 *   div.slot > nav.frame[aria-label=轮次导航]
 *     div.scroller（overflow-y:auto）> div.marks > button[type=button][data-index][aria-label=跳转到第 N 轮]
 *     div[role=tooltip].preview（悬停时才渲染，带内联 --turn-preview-center）
 * 刻度文案：已加载「跳转到第 {turn} 轮」，未加载「加载并跳转到第 {turn} 轮」。
 * 宿主只在会话有 2 轮以上时渲染它（源码 `if (items.length < 2) return null`）。
 * CSS-module 哈希前缀随构建变：0.2.0-rc.2 是 eGxaPq_，0.2.1-rc.2 是 JXrxFq_（默认取活体的）。
 * 旧夹具是 0.1.5 的形状（内联 --turn-natural-height、刻度不带 data-index），支持的宿主都不渲染那种结构。
 */
function hostRail({ hash = 'JXrxFq', turns = 3, marksHeight = 0 }: RailOptions = {}) {
  const slot = document.createElement('div')
  slot.className = `${hash}_slot`
  const nav = document.createElement('nav')
  nav.className = `${hash}_frame`
  nav.setAttribute('aria-label', '轮次导航')
  const scroller = document.createElement('div')
  scroller.className = `${hash}_scroller`
  const marks = document.createElement('div')
  marks.className = `${hash}_marks`
  const buttons = Array.from({ length: turns }, (_, index) => {
    const button = document.createElement('button')
    button.type = 'button'
    button.dataset.index = String(index)
    button.className = `${hash}_mark`
    button.setAttribute('aria-label', `跳转到第 ${index + 1} 轮`)
    return button
  })
  marks.append(...buttons)
  scroller.append(marks)
  nav.append(scroller)
  slot.append(nav)
  // jsdom 没有布局；刻度容器的高度由用例指定（G11 的前提是「有高度」）。
  marks.getBoundingClientRect = () => ({ height: marksHeight, width: 10, top: 0, bottom: marksHeight, left: 0, right: 10, x: 0, y: 0 }) as DOMRect
  return { slot, nav, scroller, marks, buttons }
}

/** 0.1.5 时代的形状：自然高度写在进行内样式，刻度不带 data-index。 */
function legacyRail(): HTMLElement {
  const nav = document.createElement('nav')
  nav.style.setProperty('--turn-natural-height', '72px')
  const marks = document.createElement('div')
  const button = document.createElement('button')
  button.type = 'button'
  button.setAttribute('aria-label', '跳转到第 1 轮')
  marks.append(button)
  nav.append(marks, document.createElement('div'))
  return nav
}

const capabilities = (officialTurnNavigator: boolean) => async () => new Response(JSON.stringify({ capabilities: { officialTurnNavigator } }))
const nextFrame = (): Promise<void> => new Promise(resolve => requestAnimationFrame(() => resolve()))

test('宿主当前形状的官方导航不依赖外层层级，获得稳定标记且不给内部部件打标', () => {
  const wrapper = document.createElement('section')
  const nested = document.createElement('aside')
  const { slot, nav, buttons } = hostRail()
  nested.append(slot)
  wrapper.append(nested)
  document.body.append(wrapper)

  expect(markOfficialTurnNavigators(document)).toBe(1)
  expect(nav.getAttribute(MARKED)).toBe('true')
  expect(nav.hasAttribute(EMPTY)).toBe(false)
  for (const button of buttons) {
    expect(button.hasAttribute('data-dcu-official-turn-mark')).toBe(false)
    expect(button.hasAttribute(MARKED)).toBe(false)
  }
  // 再跑一遍是幂等的：标记数不累加，按钮不被重复打标。
  expect(markOfficialTurnNavigators(document)).toBe(1)
})

test('构建哈希不同的宿主（0.2.0-rc.2 是 eGxaPq_）仍按带 data-index 的刻度按钮识别', () => {
  const { slot, nav } = hostRail({ hash: 'eGxaPq' })
  document.body.append(slot)

  expect(markOfficialTurnNavigators(document)).toBe(1)
  expect(nav.getAttribute(MARKED)).toBe('true')
})

test('普通导航不会被误认为官方轮次导航', () => {
  const nav = document.createElement('nav')
  nav.append(document.createElement('button'))
  document.body.append(nav)

  expect(markOfficialTurnNavigators(document)).toBe(0)
  expect(nav.hasAttribute(MARKED)).toBe(false)
})

test('插件自绘的轮次导航不会被当成官方轨（否则会被 CSS 藏掉）', () => {
  // 活体形状：nav.dcu-turn-navigator[aria-label=当前会话轮次导航] > style + div.dcu-turn-scroll > ol > li > button.dcu-turn-link
  const nav = document.createElement('nav')
  nav.className = 'dcu-turn-navigator'
  nav.setAttribute('aria-label', '当前会话轮次导航')
  const scroll = document.createElement('div')
  scroll.className = 'dcu-turn-scroll'
  const list = document.createElement('ol')
  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'dcu-turn-link'
  button.setAttribute('aria-label', '跳转到第 1 轮：旧问题')
  list.append(button)
  scroll.append(list)
  nav.append(scroll)
  document.body.append(nav)

  expect(markOfficialTurnNavigators(document)).toBe(0)
  expect(nav.hasAttribute(MARKED)).toBe(false)
  // 标记本身不是终点：SUPPORTED 一旦置位，CSS 就会把自绘轨 display:none —— 那才是用户看到的后果。
  // 直接跑观察器的结算逻辑，确认这一步不会把自绘轨判成「宿主已提供官方轨」。
  expect(document.documentElement.hasAttribute(SUPPORTED)).toBe(false)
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

test('遗留形状（0.1.5：内联自然高度变量、刻度不带 data-index）仍能识别', () => {
  const nav = legacyRail()
  document.body.append(nav)

  expect(markOfficialTurnNavigators(document)).toBe(1)
  expect(nav.getAttribute(MARKED)).toBe('true')
})

/*
 * G11：会话深度压缩后，宿主刻度容器有高度却一个刻度都不渲染（2026-10-27 实测 572px、children=0）。
 * 这时官方轨没有任何可见刻度，必须打上空轨标记，让自绘导航接管。此前这段逻辑只有别的文件里的正则锁。
 */
test('压缩后刻度容器有高度但零刻度：认出官方轨并标记为空轨，交给自绘接管', () => {
  const { slot, nav, marks } = hostRail({ turns: 0, marksHeight: 572 })
  document.body.append(slot)

  expect(marks.children).toHaveLength(0)
  expect(markOfficialTurnNavigators(document)).toBe(1)
  expect(nav.getAttribute(MARKED)).toBe('true')
  expect(nav.getAttribute(EMPTY)).toBe('true')
})

test('刻度容器没有高度、或已经有刻度时，不打空轨标记', () => {
  const flat = hostRail({ turns: 0, marksHeight: 0 })
  const filled = hostRail({ turns: 3, marksHeight: 30 })
  document.body.append(flat.slot, filled.slot)

  expect(markOfficialTurnNavigators(document)).toBe(2)
  expect(flat.nav.hasAttribute(EMPTY)).toBe(false)
  expect(filled.nav.hasAttribute(EMPTY)).toBe(false)
})

test('宿主恢复刻度后撤掉空轨标记，自绘轨交还给官方轨', () => {
  const { slot, nav, marks } = hostRail({ turns: 0, marksHeight: 572 })
  document.body.append(slot)
  markOfficialTurnNavigators(document)
  expect(nav.getAttribute(EMPTY)).toBe('true')

  marks.append(document.createElement('button'))
  markOfficialTurnNavigators(document)

  expect(nav.getAttribute(MARKED)).toBe('true')
  expect(nav.hasAttribute(EMPTY)).toBe(false)
})

test('零刻度的轨道认不出来：不打标记，自绘轨靠「没认出官方轨」保持可见', () => {
  // 零刻度 = 宿主按 `if (items.length < 2) return null` 不渲染刻度按钮的形态。
  // 识别依据看块名 `_marks` 是否存在且有盒子（见 markOfficialTurnNavigators 的选择器注释）。
  // 2026-12-15 更新（DSH 0.3.0-rc.2 升级）：识别已改为块名片段，不再依赖哈希前缀，
  // 所以这条用例不再用「换一个哈希前缀」来模拟认不出——换哈希现在也能认出（这是想要的：
  // 0.3 把整族哈希都换了，认不出会导致自绘轨与官方轨并存，见 §1.15.8/1.15.9）。
  // 改成把刻度容器整个抽空：这才是 0.3 上「确实没有刻度」的真实形态。
  const { slot, nav, scroller } = hostRail({ turns: 0, marksHeight: 0 })
  document.body.append(slot)
  scroller.replaceChildren()

  expect(markOfficialTurnNavigators(document)).toBe(0)
  expect(nav.hasAttribute(MARKED)).toBe(false)
})

test('换了构建哈希前缀但块名在：仍然认得出来（0.3.0 起的行为）', () => {
  // 本仓经历过 0.2.0(eGxaPq_) → 0.2.1(JXrxFq_) → 0.3.0(_4if9eW) 三次换前缀；
  // 块名 marks/frame/mark 一直没变。认不出来的代价是自绘轨与官方轨并存，
  // 所以这里把「换前缀仍要认出」写成契约。
  const { slot, nav } = hostRail({ hash: 'zzzzzz', turns: 3, marksHeight: 40 })
  document.body.append(slot)

  expect(markOfficialTurnNavigators(document)).toBe(1)
  expect(nav.getAttribute(MARKED)).toBe('true')
})

test('官方轨退化成普通导航后，旧标记被清掉', () => {
  const { slot, nav, scroller } = hostRail()
  document.body.append(slot)
  expect(markOfficialTurnNavigators(document)).toBe(1)

  // 宿主把刻度容器整个移除，nav 只剩空壳：不能再算官方轨。
  scroller.replaceChildren()

  expect(markOfficialTurnNavigators(document)).toBe(0)
  expect(nav.hasAttribute(MARKED)).toBe(false)
})

test('观察器会标记稍后挂载的官方导航并在停用时清理', async () => {
  const stop = observeOfficialTurnNavigators(document, capabilities(false))
  const { slot, nav } = hostRail()
  document.body.append(slot)
  await nextFrame()

  expect(nav.getAttribute(MARKED)).toBe('true')
  stop()
  expect(nav.hasAttribute(MARKED)).toBe(false)
  expect(document.documentElement.hasAttribute(SUPPORTED)).toBe(false)
})

test('capability 声称支持但 DOM 无官方导航时，不得隐藏自绘轨（2026-12-07 实测修正）', async () => {
  // 真实事故：DSH 0.2.1-rc.2 的 capabilities 返回 officialTurnNavigator: true，但那一刻 DOM 里官方导航
  // 一个都没有（宿主只在会话有 2 轮以上时才渲染它，单轮会话里 nav 数就是 0）。旧实现只看 capability
  // 就设 SUPPORTED，CSS 立刻把自绘轨 display:none —— 用户侧轮次导航整体消失且无报错。
  // 现在的语义：SUPPORTED 只表示「官方导航确实在 DOM 里」。
  const stop = observeOfficialTurnNavigators(document, capabilities(true))
  await nextFrame()
  expect(document.documentElement.hasAttribute(SUPPORTED)).toBe(false)

  // 官方导航真的挂载后才允许隐藏自绘轨。
  document.body.append(hostRail().slot)
  await nextFrame()
  await nextFrame()
  expect(document.documentElement.getAttribute(SUPPORTED)).toBe('true')

  // 官方导航又被宿主卸掉：标记必须跟着撤。
  document.body.replaceChildren()
  await nextFrame()
  expect(document.documentElement.hasAttribute(SUPPORTED)).toBe(false)

  stop()
  expect(document.documentElement.hasAttribute(SUPPORTED)).toBe(false)
})

test('全局观察：任何 childList 变更都按帧调度（官方导航是懒挂载的）', async () => {
  document.body.append(hostRail().slot)
  let queuedFrame: FrameRequestCallback | undefined
  const requestFrame = vi.spyOn(window, 'requestAnimationFrame').mockImplementation(callback => {
    queuedFrame = callback
    return 1
  })
  const stop = observeOfficialTurnNavigators(document, capabilities(false))
  expect(requestFrame).toHaveBeenCalledTimes(1)
  queuedFrame?.(0)

  // 2026-10-18：原先这条断言要求「插入无关 <p> 不调度」——正是这个优化造成漏检。
  // 实测宿主先插入空的 slot，19ms 后才把 nav 填进去；那次「填充」如果被过滤掉，官方导航就永远标不上，
  // 本插件会以为宿主没有官方刻度，自绘的那条便一直存在（视觉上就是「左右各一条索引栏」）。
  // 现在所有 childList 变更都会调度，rAF 已做合并，代价可忽略。
  document.body.append(document.createElement('p'))
  await Promise.resolve()
  expect(requestFrame).toHaveBeenCalledTimes(2)
  queuedFrame?.(0)

  document.body.append(hostRail().slot)
  await Promise.resolve()
  expect(requestFrame).toHaveBeenCalledTimes(3)
  stop()
})

/*
 * 2026-10-28 性能修复（T2 深审）：侧栏开合动画期间宿主每帧写 style，观察器每帧触发；run 里要读布局
 * （querySelectorAll('nav') + 刻度容器 getBoundingClientRect），读一次就强制同步布局一次——实测 900ms
 * 开合内 Layout 33 次 / 232ms，就是用户感知到的那一下卡顿。动画期间必须一次布局都不读。
 * 此前只有「停用后迟到的兜底定时器不重新打标」有用例（client-late-callbacks），正向行为没人守。
 */
test('侧栏开合动画期间不读布局、不重新标记，动画结束后补跑', async () => {
  const { slot, nav, marks } = hostRail()
  let layoutReads = 0
  marks.getBoundingClientRect = () => { layoutReads += 1; return { height: 0 } as DOMRect }
  document.body.append(slot)
  document.body.setAttribute('data-dcu-sidebar-motion', '')
  const stop = observeOfficialTurnNavigators(document, capabilities(false))
  await nextFrame()
  await nextFrame()

  expect(nav.hasAttribute(MARKED)).toBe(false)
  expect(layoutReads).toBe(0)

  document.body.removeAttribute('data-dcu-sidebar-motion')
  await nextFrame()

  expect(nav.getAttribute(MARKED)).toBe('true')
  expect(layoutReads).toBe(1)
  stop()
})

test('动画结束的事件没送到观察器时，400ms 兜底补跑标记', async () => {
  vi.useFakeTimers()
  // 观察器收得到 mutation 但从不回调 —— 模拟「宿主拿掉动画标记，这次变更没送到观察器」。
  class SilentObserver {
    observe() {}
    disconnect() {}
  }
  vi.stubGlobal('MutationObserver', SilentObserver)
  const frames: FrameRequestCallback[] = []
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation(callback => { frames.push(callback); return frames.length })
  vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {})
  const flushFrames = (): void => { for (const callback of frames.splice(0)) callback(0) }
  const { slot, nav } = hostRail()
  document.body.append(slot)
  document.body.setAttribute('data-dcu-sidebar-motion', '')
  const stop = observeOfficialTurnNavigators(document, capabilities(false))
  // 首帧：动画标记在场 → 不标记，只排下 400ms 兜底。
  flushFrames()
  expect(nav.hasAttribute(MARKED)).toBe(false)

  document.body.removeAttribute('data-dcu-sidebar-motion')
  await Promise.resolve()
  vi.advanceTimersByTime(399)
  flushFrames()
  expect(nav.hasAttribute(MARKED)).toBe(false)

  vi.advanceTimersByTime(1)
  flushFrames()
  expect(nav.getAttribute(MARKED)).toBe('true')
  stop()
})

test('导航自身的内联样式变更也会触发重扫（不必等 childList）', async () => {
  // 观察器的 attributeFilter 只有 style 与侧栏动画标记；0.1.5 形状的宿主把自然高度写进
  // nav 的 style 里，只认 childList 的话这种「同一节点改样式」的变化会被漏掉。
  const { slot, nav } = hostRail()
  document.body.append(slot)
  const stop = observeOfficialTurnNavigators(document, capabilities(false))
  await nextFrame()
  await nextFrame()
  expect(nav.getAttribute(MARKED)).toBe('true')

  nav.removeAttribute(MARKED)
  nav.style.setProperty('--turn-natural-height', '72px')
  await nextFrame()

  expect(nav.getAttribute(MARKED)).toBe('true')
  stop()
})

test('插件自己写到官方轨上的 --dcu-* 样式不触发重扫（否则与 turn-rail 互相唤醒）', async () => {
  // 2026-12-27：turn-rail-zcode 每次同步都往 nav 写 --dcu-rail-content-h / 锚点变量，
  // 这些变更此前会让本模块每帧把全文档的 nav 重新标记一遍。
  const { slot, nav } = hostRail()
  document.body.append(slot)
  const stop = observeOfficialTurnNavigators(document, capabilities(false))
  await nextFrame()
  await nextFrame()
  expect(nav.getAttribute(MARKED)).toBe('true')

  nav.removeAttribute(MARKED)
  nav.style.setProperty('--dcu-rail-content-h', '77px')
  await nextFrame()
  await nextFrame()
  expect(nav.hasAttribute(MARKED)).toBe(false)

  // 对照：宿主自己写 style（非 --dcu-*）仍然要触发重扫。
  nav.style.setProperty('--turn-natural-height', '72px')
  await nextFrame()
  expect(nav.getAttribute(MARKED)).toBe('true')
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
  const { slot, nav } = hostRail()
  document.body.append(slot)
  try {
    for (let index = 0; index < 10; index += 1) {
      const before = observers.length
      const stop = observeOfficialTurnNavigators(document, capabilities(false))
      expect(observers.length).toBe(before + 1)
      const pending = frameCallbacks.splice(0)
      for (const callback of pending) callback(0)
      await Promise.resolve()
      await Promise.resolve()
      expect(nav.getAttribute(MARKED)).toBe('true')
      stop()
      expect(observers[before]!.disconnected).toBe(true)
      expect(nav.hasAttribute(MARKED)).toBe(false)
      expect(document.documentElement.hasAttribute(SUPPORTED)).toBe(false)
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
    expect(nav.hasAttribute(MARKED)).toBe(false)
    expect(document.documentElement.hasAttribute(SUPPORTED)).toBe(false)
  } finally {
    vi.stubGlobal('MutationObserver', previousObserver)
  }
})
