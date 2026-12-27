/**
 * 3.3b-2a：轮次导航完整卸载与重新启用。
 *
 * 轨道形状按 DSH 宿主的真实结构搭（2026-12-07 核对：活体 0.2.1-rc.2 的 app.asar 与宿主包
 * dsh-client-ui-chat@0.2.0-rc.2 源码一致）：
 *   div.slot > nav.frame > div.scroller（overflow-y:auto）> div.marks > button[type=button][data-index]
 *   悬停预览是 nav 的直接子级 div[role=tooltip]，带内联 --turn-preview-center。
 * CSS-module 哈希前缀随宿主构建变（0.2.0-rc.2 = eGxaPq_，0.2.1-rc.2 = JXrxFq_），默认取活体的。
 * 旧夹具把刻度直接挂在 nav 下、预览框没有 role，是照着实现里的选择器搭的。
 */
import assert from 'node:assert/strict'
import test from 'node:test'
import { JSDOM } from 'jsdom'
import { observeZcodeTurnRail, stopZcodeTurnRail } from '../src/client/turn-rail-zcode.ts'
import { scrollAnims } from '../src/client/scroll-anim.ts'

const GLOBAL_KEYS = [
  'window', 'document', 'HTMLElement', 'Element', 'Node', 'MutationObserver',
  'ResizeObserver', 'requestAnimationFrame', 'cancelAnimationFrame',
]

function harness(t, { hash = 'JXrxFq' } = {}) {
  const dom = new JSDOM('<!doctype html><html><head></head><body><div data-conversation-scroll></div></body></html>', { pretendToBeVisual: true })
  const saved = Object.fromEntries(GLOBAL_KEYS.map(key => [key, globalThis[key]]))
  const frames = new Map()
  const timers = new Map()
  const clearedTimeouts = []
  let frameSequence = 0
  const requestFrame = callback => {
    const id = ++frameSequence
    frames.set(id, callback)
    return id
  }
  const cancelFrame = id => {
    frames.delete(id)
  }
  const nativeSetTimeout = dom.window.setTimeout.bind(dom.window)
  const nativeClearTimeout = dom.window.clearTimeout.bind(dom.window)
  dom.window.setTimeout = (callback, delay, ...rest) => {
    const id = nativeSetTimeout(callback, delay, ...rest)
    timers.set(id, delay)
    return id
  }
  dom.window.clearTimeout = id => {
    clearedTimeouts.push(id)
    timers.delete(id)
    return nativeClearTimeout(id)
  }
  const resizeObservers = []
  class TrackedResizeObserver {
    observed = new Set()
    disconnected = false

    constructor(callback) { this.callback = callback; resizeObservers.push(this) }
    observe(target) { this.observed.add(target) }
    unobserve(target) { this.observed.delete(target) }
    disconnect() {
      this.disconnected = true
      this.observed.clear()
    }
  }
  Object.assign(globalThis, {
    window: dom.window,
    document: dom.window.document,
    HTMLElement: dom.window.HTMLElement,
    Element: dom.window.Element,
    Node: dom.window.Node,
    MutationObserver: dom.window.MutationObserver,
    ResizeObserver: TrackedResizeObserver,
    requestAnimationFrame: requestFrame,
    cancelAnimationFrame: cancelFrame,
  })
  dom.window.requestAnimationFrame = requestFrame
  dom.window.cancelAnimationFrame = cancelFrame
  dom.window.matchMedia = () => ({ matches: false })

  /*
   * 监听台账：轨道和会话滚动容器上仍然在册的监听。
   * 只看「停用后样式不再变」看不出泄漏——停用时注册表已清空，漏掉的 pointer/scroll/focus 监听
   * 一进来就因找不到状态而早退，样式当然不变。
   */
  const listeners = []
  const captureOf = options => (typeof options === 'object' && options !== null ? options.capture === true : options === true)
  const track = target => {
    const add = target.addEventListener.bind(target)
    const remove = target.removeEventListener.bind(target)
    target.addEventListener = (type, handler, options) => {
      listeners.push({ target, type, handler, capture: captureOf(options) })
      return add(type, handler, options)
    }
    target.removeEventListener = (type, handler, options) => {
      const capture = captureOf(options)
      const index = listeners.findIndex(entry => entry.target === target && entry.type === type && entry.handler === handler && entry.capture === capture)
      if (index >= 0) listeners.splice(index, 1)
      return remove(type, handler, options)
    }
  }

  const scroller = dom.window.document.querySelector('[data-conversation-scroll]')
  Object.defineProperty(scroller, 'clientHeight', { value: 100, configurable: true })
  track(scroller)
  const rail = dom.window.document.createElement('nav')
  rail.setAttribute('data-dcu-official-turn-navigator', '')
  rail.style.setProperty('--dcu-rail-content-h', '77px')
  rail.style.setProperty('--dcu-rail-slot-top', '12px')
  rail.setAttribute('aria-busy', 'false')
  rail.setAttribute('data-dcu-rail-unloaded', '9')
  rail.getBoundingClientRect = () => ({ top: 0, bottom: 50, left: 0, right: 10, width: 10, height: 50 })
  const railScroller = dom.window.document.createElement('div')
  railScroller.className = `${hash}_scroller`
  railScroller.style.overflowY = 'auto'
  const marks = dom.window.document.createElement('div')
  marks.className = `${hash}_marks`
  const buttons = []
  for (let index = 0; index < 5; index += 1) {
    const button = dom.window.document.createElement('button')
    button.type = 'button'
    button.dataset.index = String(index)
    button.className = `${hash}_mark`
    button.style.setProperty('--dcu-zcode-scale', '1.1')
    button.style.setProperty('--dcu-zcode-opacity', '0.7')
    button.style.setProperty('--dcu-zcode-color', 'red')
    button.setAttribute('aria-posinset', '99')
    button.setAttribute('aria-setsize', '99')
    button.getBoundingClientRect = () => ({ top: index * 10, bottom: index * 10 + 10, left: 0, right: 8, width: 8, height: 10 })
    if (index === 0) button.setAttribute('aria-current', 'true')
    marks.append(button)
    buttons.push(button)
  }
  railScroller.append(marks)
  const preview = dom.window.document.createElement('div')
  preview.setAttribute('role', 'tooltip')
  preview.className = `${hash}_preview`
  preview.style.setProperty('--dcu-preview-top', '3px')
  preview.style.setProperty('--dcu-preview-shift', '4px')
  preview.style.setProperty('--turn-preview-center', '50px')
  preview.getBoundingClientRect = () => ({ top: 0, bottom: 98, left: 0, right: 100, width: 100, height: 98 })
  rail.append(railScroller, preview)
  track(rail)
  dom.window.document.body.append(rail)

  const flushFrames = () => {
    const pending = [...frames.values()]
    frames.clear()
    for (const callback of pending) callback(0)
  }
  const click = () => buttons[0].dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
  const hover = () => rail.dispatchEvent(new dom.window.MouseEvent('pointermove', { bubbles: true, clientY: 5 }))
  /** 让真实的 MutationObserver 回调跑完，再跑完它排下的那一帧（2026-12-27 起扫描按帧合并，在 rAF 里做）。 */
  const settle = () => new Promise(resolve => setTimeout(() => { flushFrames(); resolve() }, 0))
  /** 只让观察器回调跑完、不跑帧——用来断言「一帧最多排一次工作」。 */
  const drainObserver = () => new Promise(resolve => setTimeout(resolve, 0))

  t.after(() => {
    stopZcodeTurnRail()
    dom.window.close()
    for (const key of GLOBAL_KEYS) {
      if (saved[key] === undefined) delete globalThis[key]
      else globalThis[key] = saved[key]
    }
  })
  return {
    dom, hash, rail, railScroller, marks, buttons, preview, scroller, frames, timers, clearedTimeouts,
    resizeObservers, listeners, flushFrames, click, hover, settle, drainObserver,
  }
}

function styleSnapshot(button) {
  return ['--dcu-zcode-scale', '--dcu-zcode-opacity', '--dcu-zcode-color'].map(name => button.style.getPropertyValue(name))
}

test('bind 后 stop：样式不再变，且轨道与会话滚动容器上没有残留监听', (t) => {
  const h = harness(t)
  observeZcodeTurnRail()
  h.hover()
  assert.equal(h.buttons[0].style.getPropertyValue('--dcu-zcode-scale'), '2.6')
  // 对照：绑定时确实挂了监听。少了它，下面的「没有残留」在监听从来挂不上时也照样绿。
  assert.ok(h.listeners.length > 0)
  stopZcodeTurnRail()
  const before = h.buttons.map(styleSnapshot)
  h.hover()
  h.rail.dispatchEvent(new h.dom.window.Event('scroll'))
  h.buttons[0].dispatchEvent(new h.dom.window.FocusEvent('focusin', { bubbles: true }))
  h.buttons[0].dispatchEvent(new h.dom.window.FocusEvent('focusout', { bubbles: true }))
  h.click()
  assert.deepEqual(h.buttons.map(styleSnapshot), before)
  assert.deepEqual(h.listeners, [])
})

test('stop 后点击反馈的 260ms 定时器被清除', (t) => {
  const h = harness(t)
  observeZcodeTurnRail()
  h.click()
  const flash = [...h.timers].filter(([, delay]) => delay === 260).map(([id]) => id)
  assert.equal(flash.length, 1)
  stopZcodeTurnRail()
  for (const id of flash) assert.ok(h.clearedTimeouts.includes(id), `定时器 ${id} 没被清除`)
})

test('ARIA 属性恢复原状', (t) => {
  const h = harness(t)
  observeZcodeTurnRail()
  assert.equal(h.buttons[0].getAttribute('aria-posinset'), '1')
  stopZcodeTurnRail()
  assert.equal(h.buttons[0].getAttribute('aria-posinset'), '99')
  assert.equal(h.buttons[0].getAttribute('aria-setsize'), '99')
  assert.equal(h.rail.getAttribute('aria-busy'), 'false')
  assert.equal(h.rail.getAttribute('data-dcu-rail-unloaded'), '9')
})

for (const hash of ['JXrxFq', 'eGxaPq']) {
  test(`未加载刻度的计数与 aria-busy 跟着刻度状态走（哈希 ${hash}_）`, async (t) => {
    const h = harness(t, { hash })
    // 宿主：未加载的刻度带 <hash>_markUnloaded。块名 markUnloaded 在两个构建里不变，变的只是前缀。
    h.buttons[4].classList.add(`${hash}_markUnloaded`)
    observeZcodeTurnRail()
    assert.equal(h.rail.getAttribute('aria-busy'), 'true')
    assert.equal(h.rail.getAttribute('data-dcu-rail-unloaded'), '1')

    h.buttons[4].classList.remove(`${hash}_markUnloaded`)
    h.marks.append(h.dom.window.document.createElement('button'))
    await h.settle()
    assert.equal(h.rail.getAttribute('aria-busy'), null)
    assert.equal(h.rail.getAttribute('data-dcu-rail-unloaded'), null)
  })
}

test('内联样式恢复原状', (t) => {
  const h = harness(t)
  observeZcodeTurnRail()
  stopZcodeTurnRail()
  assert.deepEqual(styleSnapshot(h.buttons[0]), ['1.1', '0.7', 'red'])
  assert.equal(h.rail.style.getPropertyValue('--dcu-rail-content-h'), '77px')
  assert.equal(h.rail.style.getPropertyValue('--dcu-rail-slot-top'), '12px')
})

test('preview 样式恢复', async (t) => {
  const h = harness(t)
  observeZcodeTurnRail()
  h.hover()
  h.flushFrames()
  h.flushFrames()
  await new Promise(resolve => setTimeout(resolve, 0))
  assert.equal(h.preview.style.getPropertyValue('--dcu-preview-shift'), '0px')
  stopZcodeTurnRail()
  assert.equal(h.preview.style.getPropertyValue('--dcu-preview-top'), '3px')
  assert.equal(h.preview.style.getPropertyValue('--dcu-preview-shift'), '4px')
})

test('预览框按 role=tooltip 也找得到：换一个构建哈希照样顶对齐', async (t) => {
  const h = harness(t, { hash: 'eGxaPq' })
  observeZcodeTurnRail()
  h.hover()
  h.flushFrames()
  h.flushFrames()
  await new Promise(resolve => setTimeout(resolve, 0))
  // 顶对齐：被悬停的是第 0 条（top 0），预览框顶边落在相对轨道 0px 处。
  assert.equal(h.preview.style.getPropertyValue('--dcu-preview-top'), '0px')
  assert.equal(h.preview.style.getPropertyValue('--dcu-preview-shift'), '0px')
  stopZcodeTurnRail()
  assert.equal(h.preview.style.getPropertyValue('--dcu-preview-top'), '3px')
  assert.equal(h.preview.style.getPropertyValue('--dcu-preview-shift'), '4px')
})

test('标记删除或恢复原始状态', (t) => {
  const h = harness(t)
  observeZcodeTurnRail()
  assert.equal(h.rail.__dcuZcodeBound, true)
  assert.equal(h.rail.__dcuSmoothBound, true)
  stopZcodeTurnRail()
  assert.equal('__dcuZcodeBound' in h.rail, false)
  assert.equal('__dcuSmoothBound' in h.rail, false)
})

test('scroll animation 被取消', (t) => {
  const h = harness(t)
  observeZcodeTurnRail()
  h.click()
  h.scroller.scrollTop = 500
  h.scroller.dispatchEvent(new h.dom.window.Event('scroll'))
  assert.equal(scrollAnims.has(h.scroller), true)
  stopZcodeTurnRail()
  assert.equal(scrollAnims.has(h.scroller), false)
})

test('stop 幂等', (t) => {
  const h = harness(t)
  observeZcodeTurnRail()
  stopZcodeTurnRail()
  assert.doesNotThrow(() => stopZcodeTurnRail())
  assert.deepEqual(styleSnapshot(h.buttons[0]), ['1.1', '0.7', 'red'])
})

test('重新 observe 后轨道上只有一份指针监听', (t) => {
  const h = harness(t)
  observeZcodeTurnRail()
  stopZcodeTurnRail()
  observeZcodeTurnRail()
  // 数的是「现在在册的」，不是「这次加了几次」：停用没摘掉上一份的话，这里会是 2。
  assert.equal(h.listeners.filter(entry => entry.target === h.rail && entry.type === 'pointermove').length, 1)
  assert.equal(h.rail.__dcuZcodeBound, true)
})

/*
 * 真正会走到「已绑定」守卫的路径：文档里出现任何变更都会触发 scan()，而 scan() 对每条在册轨道
 * 都调 bindRail。流式输出时每来一批内容就扫一次——守卫一旦失效，每扫一次就往轨道上叠一层监听。
 * 上面那条「先 stop 再 observe」走的是全新绑定，永远碰不到守卫。
 */
test('文档反复变更时，已绑定的轨道不会叠加监听', async (t) => {
  const h = harness(t)
  observeZcodeTurnRail()
  await Promise.resolve()
  const pointerBefore = h.listeners.filter(entry => entry.target === h.rail && entry.type === 'pointermove').length
  assert.equal(pointerBefore, 1)

  for (let index = 0; index < 5; index += 1) {
    h.dom.window.document.body.append(h.dom.window.document.createElement('p'))
    await h.settle()
  }

  assert.equal(h.listeners.filter(entry => entry.target === h.rail && entry.type === 'pointermove').length, 1)
  assert.equal(h.rail.__dcuZcodeBound, true)
})

/*
 * 2026-12-27：观察器的工作按帧合并。流式输出时文档每批节点增删都会触发回调，
 * 修复前每批都同步 scan()（全文档查询 + 强制布局 + 逐刻度写样式）；现在回调只记标记，
 * 一帧最多排一个 rAF，布局读写一帧一次。
 */
test('文档一批批变更时，观察器每帧最多排一次工作', async (t) => {
  const h = harness(t)
  observeZcodeTurnRail()
  h.flushFrames()
  for (let index = 0; index < 5; index += 1) {
    h.dom.window.document.body.append(h.dom.window.document.createElement('p'))
    await h.drainObserver()
    assert.equal(h.frames.size, 1, `第 ${index + 1} 批变更后应当只有一个待执行帧`)
  }
  h.flushFrames()
  await h.drainObserver()
  assert.equal(h.frames.size, 0, '帧跑完后不得再自我排队（本模块不写 aria-current）')
})

test('飞行期间到达的变更在落定后补跑', async (t) => {
  const h = harness(t)
  observeZcodeTurnRail()
  h.flushFrames()
  const doc = h.dom.window.document
  doc.documentElement.setAttribute('data-dcu-sidebar-motion', '')
  h.rail.remove()
  await h.settle()
  // 飞行中：不做布局读写，旧轨的状态还没释放。
  assert.equal('__dcuZcodeBound' in h.rail, true)
  doc.documentElement.removeAttribute('data-dcu-sidebar-motion')
  doc.body.append(doc.createElement('p'))
  await h.settle()
  assert.equal('__dcuZcodeBound' in h.rail, false, '落定后的下一批变更必须把飞行期间欠下的回收补上')
})

test('正常 bind 状态下重新启用前后视觉输出一致', (t) => {
  const h = harness(t)
  observeZcodeTurnRail()
  h.hover()
  const first = h.buttons.map(styleSnapshot)
  const firstAria = h.buttons.map(button => [button.getAttribute('aria-posinset'), button.getAttribute('aria-setsize')])
  stopZcodeTurnRail()
  observeZcodeTurnRail()
  h.hover()
  assert.deepEqual(h.buttons.map(styleSnapshot), first)
  assert.deepEqual(h.buttons.map(button => [button.getAttribute('aria-posinset'), button.getAttribute('aria-setsize')]), firstAria)
})

test('ResizeObserver 随启用观察轨道、随停用断开', (t) => {
  const h = harness(t)
  observeZcodeTurnRail()
  const observer = h.resizeObservers.at(-1)
  assert.equal(h.resizeObservers.length, 1)
  assert.equal(observer.observed.has(h.rail), true)
  stopZcodeTurnRail()
  assert.equal(observer.disconnected, true)
  assert.equal(observer.observed.size, 0)
})

/*
 * 宿主卸掉官方轨（切会话、轮次退到 2 以下）时不会调用本插件的 stop。轨道的状态——监听、定时器、
 * 滚动动画、ResizeObserver 订阅、原始值快照——必须在下一次观察回调里自己释放，
 * 否则每切一次会话就留一份，直到整插件停用才清。
 */
test('宿主把轨道移出文档后，观察回调释放它的状态', async (t) => {
  const h = harness(t)
  observeZcodeTurnRail()
  h.click()
  h.scroller.scrollTop = 500
  h.scroller.dispatchEvent(new h.dom.window.Event('scroll'))
  // 对照：确实有东西需要释放。
  assert.equal(scrollAnims.has(h.scroller), true)
  assert.ok(h.listeners.length > 0)
  const observer = h.resizeObservers.at(-1)

  h.rail.remove()
  await h.settle()

  assert.equal('__dcuZcodeBound' in h.rail, false)
  assert.equal('__dcuSmoothBound' in h.rail, false)
  assert.equal(scrollAnims.has(h.scroller), false)
  assert.deepEqual(h.listeners, [])
  assert.equal(observer.observed.has(h.rail), false)
  assert.deepEqual(styleSnapshot(h.buttons[0]), ['1.1', '0.7', 'red'])
})

test('10 次 observe/stop 无绑定/样式/scrollAnims/监听残留', async (t) => {
  const h = harness(t)
  for (let index = 0; index < 10; index += 1) {
    observeZcodeTurnRail()
    await Promise.resolve()
    assert.equal(h.rail.__dcuZcodeBound, true)
    const observer = h.resizeObservers.at(-1)
    h.hover()
    h.click()
    h.scroller.scrollTop = 500 + index
    h.scroller.dispatchEvent(new h.dom.window.Event('scroll'))
    assert.equal(scrollAnims.has(h.scroller), true)
    stopZcodeTurnRail()
    assert.equal('__dcuZcodeBound' in h.rail, false)
    assert.equal('__dcuSmoothBound' in h.rail, false)
    assert.equal(scrollAnims.has(h.scroller), false)
    assert.deepEqual(styleSnapshot(h.buttons[0]), ['1.1', '0.7', 'red'])
    assert.equal(h.frames.size, 0)
    assert.deepEqual(h.listeners, [])
    assert.equal(observer.disconnected, true)
  }
})
