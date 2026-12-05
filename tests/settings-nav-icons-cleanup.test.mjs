/**
 * 3.3b-2b-3：设置导航图标的 DOM 快照、多 owner 与调度清理。
 */
import assert from 'node:assert/strict'
import test from 'node:test'
import { JSDOM } from 'jsdom'
import {
  ABOUT_SETTINGS_NAV_ORDER,
  observeSettingsNavIcons,
} from '../src/client/settings-nav-icons.ts'

function harness(t, { originalAboutLast = null, originalOrder = '', originalOrderPriority = '' } = {}) {
  const dom = new JSDOM(`<!doctype html><html><body>
    <div role="dialog"><nav>
      <button data-host="about" ${originalAboutLast === null ? '' : `data-dcu-settings-about-last="${originalAboutLast}"`}>
        <svg viewBox="0 0 24 24" fill="currentColor" data-host="icon"><path d="host-path"/></svg><span>Codex UI</span>
      </button>
      <button><svg viewBox="0 0 24 24" fill="currentColor"><rect width="24" height="24"/></svg><span>插件</span></button>
      <button><svg><path d="untouched"/></svg><span>侧边卡片</span></button>
    </nav></div>
  </body></html>`)
  const about = dom.window.document.querySelector('[data-host="about"]')
  about.style.setProperty('order', originalOrder, originalOrderPriority)
  const pluginSvg = dom.window.document.querySelectorAll('button svg')[1]
  const originalPluginHTML = pluginSvg.innerHTML
  const originalPluginAttrs = [...pluginSvg.attributes].map(attribute => [attribute.name, attribute.value])
  const saved = {
    document: globalThis.document,
    window: globalThis.window,
    Element: globalThis.Element,
    MutationObserver: globalThis.MutationObserver,
    requestAnimationFrame: globalThis.requestAnimationFrame,
    cancelAnimationFrame: globalThis.cancelAnimationFrame,
  }
  const observers = []
  class MockMutationObserver {
    constructor(callback) {
      this.callback = callback
      this.observed = []
      this.disconnectCount = 0
      observers.push(this)
    }
    observe(target, options) { this.observed.push({ target, options }) }
    disconnect() { this.disconnectCount += 1 }
  }
  let nextFrame = 1
  const frames = new Map()
  const canceledFrames = []
  globalThis.document = dom.window.document
  globalThis.window = dom.window
  globalThis.Element = dom.window.Element
  globalThis.MutationObserver = MockMutationObserver
  globalThis.requestAnimationFrame = callback => {
    const id = nextFrame++
    frames.set(id, callback)
    return id
  }
  globalThis.cancelAnimationFrame = id => {
    canceledFrames.push(id)
    frames.delete(id)
  }
  dom.window.requestAnimationFrame = globalThis.requestAnimationFrame
  dom.window.cancelAnimationFrame = globalThis.cancelAnimationFrame
  const disposers = []
  const install = () => {
    const dispose = observeSettingsNavIcons()
    disposers.push(dispose)
    return dispose
  }
  t.after(() => {
    for (const dispose of disposers) dispose()
    dom.window.close()
    Object.assign(globalThis, saved)
  })
  return {
    dom, about, pluginSvg, originalPluginHTML, originalPluginAttrs,
    observers, frames, canceledFrames, install,
    runFrames() {
      const pending = [...frames.values()]
      frames.clear()
      for (const callback of pending) callback()
    },
  }
}

test('最后 dispose 恢复 SVG innerHTML 和全部 attributes', (t) => {
  const h = harness(t)
  const dispose = h.install()
  assert.equal(h.pluginSvg.getAttribute('data-dcu-nav-icon'), 'plugins')
  assert.equal(h.pluginSvg.innerHTML.includes('M10.3232 9.18164'), true)
  dispose()
  assert.equal(h.pluginSvg.innerHTML, h.originalPluginHTML)
  assert.deepEqual([...h.pluginSvg.attributes].map(attribute => [attribute.name, attribute.value]), h.originalPluginAttrs)
  assert.equal(h.pluginSvg.hasAttribute('data-dcu-nav-icon'), false)
})

test('恢复 about 标记原值与 order 值/优先级', (t) => {
  const h = harness(t, { originalAboutLast: 'host-value', originalOrder: '7', originalOrderPriority: 'important' })
  const dispose = h.install()
  assert.equal(h.about.style.getPropertyValue('order'), ABOUT_SETTINGS_NAV_ORDER)
  dispose()
  assert.equal(h.about.getAttribute('data-dcu-settings-about-last'), 'host-value')
  assert.equal(h.about.style.getPropertyValue('order'), '7')
  assert.equal(h.about.style.getPropertyPriority('order'), 'important')
})

test('原本没有 about 标记和 order 时完整移除', (t) => {
  const h = harness(t)
  const dispose = h.install()
  dispose()
  assert.equal(h.about.hasAttribute('data-dcu-settings-about-last'), false)
  assert.equal(h.about.style.getPropertyValue('order'), '')
  assert.equal(h.about.style.getPropertyPriority('order'), '')
})

test('多 owner 时提前 dispose 不恢复 DOM，也不断开 observer', (t) => {
  const h = harness(t)
  const first = h.install()
  const second = h.install()
  first()
  assert.equal(h.observers[0].disconnectCount, 0)
  assert.equal(h.pluginSvg.getAttribute('data-dcu-nav-icon'), 'plugins')
  assert.equal(h.about.style.getPropertyValue('order'), ABOUT_SETTINGS_NAV_ORDER)
  second()
  assert.equal(h.observers[0].disconnectCount, 1)
  assert.equal(h.pluginSvg.innerHTML, h.originalPluginHTML)
})

test('重复安装只创建一个 observer，最终只断开一次', (t) => {
  const h = harness(t)
  h.install()
  h.install()
  assert.equal(h.observers.length, 1)
  assert.equal(h.observers[0].observed.length, 1)
})

test('dispose 取消挂起 rAF，迟到回调不再修改 DOM', (t) => {
  const h = harness(t)
  const dispose = h.install()
  h.observers[0].callback([{
    target: h.dom.window.document.body,
    addedNodes: [h.about],
    removedNodes: [],
  }])
  assert.equal(h.frames.size, 1)
  const lateCallback = [...h.frames.values()][0]
  dispose()
  assert.equal(h.canceledFrames.length, 1)
  lateCallback()
  assert.equal(h.pluginSvg.innerHTML, h.originalPluginHTML)
  assert.equal(h.about.style.getPropertyValue('order'), '')
})

test('全部 dispose 后重新安装捕获新快照且不重复 observer', (t) => {
  const h = harness(t)
  const first = h.install()
  first()
  h.about.setAttribute('data-dcu-settings-about-last', 'second-host')
  h.about.style.setProperty('order', '3')
  const second = h.install()
  assert.equal(h.observers.length, 2)
  second()
  assert.equal(h.observers[0].disconnectCount, 1)
  assert.equal(h.observers[1].disconnectCount, 1)
  assert.equal(h.about.getAttribute('data-dcu-settings-about-last'), 'second-host')
  assert.equal(h.about.style.getPropertyValue('order'), '3')
})

test('dispose 幂等，不重复恢复或减少其他 owner', (t) => {
  const h = harness(t)
  const first = h.install()
  const second = h.install()
  first()
  assert.doesNotThrow(() => first())
  assert.equal(h.observers[0].disconnectCount, 0)
  second()
  assert.doesNotThrow(() => second())
  assert.equal(h.observers[0].disconnectCount, 1)
})

test('运行中替换 SVG 时恢复旧节点并绑定新节点', (t) => {
  const h = harness(t)
  const dispose = h.install()
  const oldSvg = h.about.querySelector('svg')
  const newSvg = h.dom.window.document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  newSvg.setAttribute('viewBox', '0 0 32 32')
  newSvg.innerHTML = '<circle cx="16" cy="16" r="8"/>'
  oldSvg.replaceWith(newSvg)
  h.observers[0].callback([{ target: h.about, addedNodes: [newSvg], removedNodes: [oldSvg] }])
  h.runFrames()
  assert.equal(oldSvg.hasAttribute('data-dcu-nav-icon'), false)
  assert.equal(oldSvg.innerHTML, '<path d="host-path"></path>')
  assert.equal(newSvg.getAttribute('data-dcu-nav-icon'), 'about')
  dispose()
  assert.equal(newSvg.getAttribute('viewBox'), '0 0 32 32')
  assert.equal(newSvg.innerHTML, '<circle cx="16" cy="16" r="8"></circle>')
})

test('运行中新增导航按钮会应用，卸载后恢复', (t) => {
  const h = harness(t)
  const dispose = h.install()
  const nav = h.dom.window.document.querySelector('nav')
  const button = h.dom.window.document.createElement('button')
  button.innerHTML = '<svg viewBox="0 0 24 24"><path d="new-host"/></svg><span>技能</span>'
  nav.append(button)
  h.observers[0].callback([{ target: nav, addedNodes: [button], removedNodes: [] }])
  h.runFrames()
  const svg = button.querySelector('svg')
  assert.equal(svg.getAttribute('data-dcu-nav-icon'), 'skills')
  dispose()
  assert.equal(svg.hasAttribute('data-dcu-nav-icon'), false)
  assert.equal(svg.getAttribute('viewBox'), '0 0 24 24')
  assert.equal(svg.innerHTML, '<path d="new-host"></path>')
})

test('按钮脱离 DOM 后立即恢复并释放追踪，重新挂载可再次应用', (t) => {
  const h = harness(t, { originalAboutLast: 'host-value', originalOrder: '4' })
  const dispose = h.install()
  const nav = h.dom.window.document.querySelector('nav')
  const svg = h.about.querySelector('svg')
  h.about.remove()
  h.observers[0].callback([{ target: nav, addedNodes: [], removedNodes: [h.about] }])
  h.runFrames()
  assert.equal(h.about.getAttribute('data-dcu-settings-about-last'), 'host-value')
  assert.equal(h.about.style.getPropertyValue('order'), '4')
  assert.equal(svg.getAttribute('viewBox'), '0 0 24 24')
  assert.equal(svg.innerHTML, '<path d="host-path"></path>')
  nav.append(h.about)
  h.observers[0].callback([{ target: nav, addedNodes: [h.about], removedNodes: [] }])
  h.runFrames()
  assert.equal(h.about.style.getPropertyValue('order'), ABOUT_SETTINGS_NAV_ORDER)
  assert.equal(svg.getAttribute('data-dcu-nav-icon'), 'about')
  dispose()
  assert.equal(h.about.getAttribute('data-dcu-settings-about-last'), 'host-value')
  assert.equal(h.about.style.getPropertyValue('order'), '4')
})

test('未识别按钮脱离 DOM 不进入恢复流程，重新挂载仍保持原样', (t) => {
  const h = harness(t)
  const dispose = h.install()
  const nav = h.dom.window.document.querySelector('nav')
  const button = h.dom.window.document.querySelectorAll('button')[2]
  const svg = button.querySelector('svg')
  const before = svg.innerHTML
  button.remove()
  h.observers[0].callback([{ target: nav, addedNodes: [], removedNodes: [button] }])
  h.runFrames()
  assert.equal(svg.innerHTML, before)
  assert.equal(svg.hasAttribute('data-dcu-nav-icon'), false)
  nav.append(button)
  h.observers[0].callback([{ target: nav, addedNodes: [button], removedNodes: [] }])
  h.runFrames()
  dispose()
  assert.equal(svg.innerHTML, before)
  assert.equal(svg.hasAttribute('data-dcu-nav-icon'), false)
})

test('未识别按钮保持不变，重复安装不产生额外修改', (t) => {
  const h = harness(t)
  const untouched = h.dom.window.document.querySelectorAll('button svg')[2]
  const before = untouched.innerHTML
  const dispose = h.install()
  assert.equal(untouched.innerHTML, before)
  assert.equal(untouched.hasAttribute('data-dcu-nav-icon'), false)
  assert.equal(h.observers.length, 1)
  dispose()
})

test('10 次 install/dispose 无 observer/rAF/SVG 残留', (t) => {
  const h = harness(t)
  for (let index = 0; index < 10; index += 1) {
    const before = h.observers.length
    const dispose = h.install()
    assert.equal(h.observers.length, before + 1)
    assert.equal(h.pluginSvg.getAttribute('data-dcu-nav-icon'), 'plugins')
    dispose()
    assert.equal(h.observers[before].disconnectCount, 1)
    assert.equal(h.frames.size, 0)
    assert.equal(h.pluginSvg.innerHTML, h.originalPluginHTML)
    assert.deepEqual([...h.pluginSvg.attributes].map(attribute => [attribute.name, attribute.value]), h.originalPluginAttrs)
    assert.equal(h.about.style.getPropertyValue('order'), '')
  }
})
