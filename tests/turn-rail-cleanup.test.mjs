/**
 * 3.3b-2a：轮次导航完整卸载与重新启用。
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

function harness(t) {
  const dom = new JSDOM('<!doctype html><html><head></head><body><div data-conversation-scroll></div></body></html>', { pretendToBeVisual: true })
  const saved = Object.fromEntries(GLOBAL_KEYS.map(key => [key, globalThis[key]]))
  const frames = new Map()
  const cancelledFrames = []
  const clearedTimeouts = []
  let frameSequence = 0
  const requestFrame = callback => {
    const id = ++frameSequence
    frames.set(id, callback)
    return id
  }
  const cancelFrame = id => {
    cancelledFrames.push(id)
    frames.delete(id)
  }
  Object.assign(globalThis, {
    window: dom.window,
    document: dom.window.document,
    HTMLElement: dom.window.HTMLElement,
    Element: dom.window.Element,
    Node: dom.window.Node,
    MutationObserver: dom.window.MutationObserver,
    ResizeObserver: undefined,
    requestAnimationFrame: requestFrame,
    cancelAnimationFrame: cancelFrame,
  })
  dom.window.requestAnimationFrame = requestFrame
  dom.window.cancelAnimationFrame = cancelFrame
  dom.window.matchMedia = () => ({ matches: false })
  const nativeClearTimeout = dom.window.clearTimeout.bind(dom.window)
  dom.window.clearTimeout = id => {
    clearedTimeouts.push(id)
    return nativeClearTimeout(id)
  }

  const scroller = dom.window.document.querySelector('[data-conversation-scroll]')
  Object.defineProperty(scroller, 'clientHeight', { value: 100, configurable: true })
  const rail = dom.window.document.createElement('nav')
  rail.setAttribute('data-dcu-official-turn-navigator', '')
  rail.style.setProperty('--dcu-rail-content-h', '77px')
  rail.style.setProperty('--dcu-rail-slot-top', '12px')
  rail.setAttribute('aria-busy', 'false')
  rail.setAttribute('data-dcu-rail-unloaded', '9')
  rail.getBoundingClientRect = () => ({ top: 0, bottom: 50, left: 0, right: 10, width: 10, height: 50 })
  const buttons = []
  for (let index = 0; index < 5; index += 1) {
    const button = dom.window.document.createElement('button')
    button.style.setProperty('--dcu-zcode-scale', '1.1')
    button.style.setProperty('--dcu-zcode-opacity', '0.7')
    button.style.setProperty('--dcu-zcode-color', 'red')
    button.setAttribute('aria-posinset', '99')
    button.setAttribute('aria-setsize', '99')
    button.getBoundingClientRect = () => ({ top: index * 10, bottom: index * 10 + 10, left: 0, right: 8, width: 8, height: 10 })
    if (index === 0) button.setAttribute('aria-current', 'true')
    rail.append(button)
    buttons.push(button)
  }
  const preview = dom.window.document.createElement('div')
  preview.className = 'JXrxFq_preview'
  preview.style.setProperty('--dcu-preview-top', '3px')
  preview.style.setProperty('--dcu-preview-shift', '4px')
  preview.style.setProperty('--turn-preview-center', '50px')
  preview.getBoundingClientRect = () => ({ top: 0, bottom: 98, left: 0, right: 100, width: 100, height: 98 })
  rail.append(preview)
  dom.window.document.body.append(rail)

  const flushFrames = () => {
    const pending = [...frames.values()]
    frames.clear()
    for (const callback of pending) callback(0)
  }
  const click = () => buttons[0].dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
  const hover = () => rail.dispatchEvent(new dom.window.MouseEvent('pointermove', { bubbles: true, clientY: 5 }))

  t.after(() => {
    stopZcodeTurnRail()
    dom.window.close()
    for (const key of GLOBAL_KEYS) {
      if (saved[key] === undefined) delete globalThis[key]
      else globalThis[key] = saved[key]
    }
  })
  return { dom, rail, buttons, preview, scroller, frames, cancelledFrames, clearedTimeouts, flushFrames, click, hover }
}

function styleSnapshot(button) {
  return ['--dcu-zcode-scale', '--dcu-zcode-opacity', '--dcu-zcode-color'].map(name => button.style.getPropertyValue(name))
}

test('bind 后 stop，pointer/scroll/focus/click 不再改变样式', (t) => {
  const h = harness(t)
  observeZcodeTurnRail()
  h.hover()
  assert.equal(h.buttons[0].style.getPropertyValue('--dcu-zcode-scale'), '2.6')
  stopZcodeTurnRail()
  const before = h.buttons.map(styleSnapshot)
  h.hover()
  h.rail.dispatchEvent(new h.dom.window.Event('scroll'))
  h.buttons[0].dispatchEvent(new h.dom.window.FocusEvent('focusin', { bubbles: true }))
  h.buttons[0].dispatchEvent(new h.dom.window.FocusEvent('focusout', { bubbles: true }))
  h.click()
  assert.deepEqual(h.buttons.map(styleSnapshot), before)
})

test('stop 后等待 300ms，flash timeout 不执行且被 clear', async (t) => {
  const h = harness(t)
  observeZcodeTurnRail()
  h.click()
  const before = h.clearedTimeouts.length
  stopZcodeTurnRail()
  assert.ok(h.clearedTimeouts.length > before)
  const snapshot = h.buttons.map(styleSnapshot)
  await new Promise(resolve => setTimeout(resolve, 300))
  assert.deepEqual(h.buttons.map(styleSnapshot), snapshot)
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

test('重新 observe 不重复绑定', async (t) => {
  const h = harness(t)
  observeZcodeTurnRail()
  stopZcodeTurnRail()
  let pointerListeners = 0
  const nativeAdd = h.rail.addEventListener.bind(h.rail)
  h.rail.addEventListener = (type, listener, options) => {
    if (type === 'pointermove') pointerListeners += 1
    return nativeAdd(type, listener, options)
  }
  observeZcodeTurnRail()
  await Promise.resolve()
  assert.equal(pointerListeners, 1)
  assert.equal(h.rail.__dcuZcodeBound, true)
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

test('10 次 observe/stop 无绑定/样式/scrollAnims 残留', async (t) => {
  const h = harness(t)
  for (let index = 0; index < 10; index += 1) {
    observeZcodeTurnRail()
    await Promise.resolve()
    assert.equal(h.rail.__dcuZcodeBound, true)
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
  }
})
