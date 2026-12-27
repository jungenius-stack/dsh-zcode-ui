/**
 * 3.3b-2b-1：用户气泡清理、宽度重算与重新安装。
 */
import assert from 'node:assert/strict'
import test from 'node:test'
import { JSDOM } from 'jsdom'
import { installUserBubbleCollapse } from '../src/client/user-bubble-collapse.ts'

const GLOBAL_KEYS = ['window', 'document', 'HTMLElement', 'HTMLButtonElement', 'Node', 'MutationObserver', 'ResizeObserver']

function harness(t) {
  const dom = new JSDOM('<!doctype html><html lang="zh-CN"><head></head><body></body></html>', { pretendToBeVisual: true })
  const saved = Object.fromEntries(GLOBAL_KEYS.map(key => [key, globalThis[key]]))
  const resizeObservers = []
  class MockResizeObserver {
    constructor(callback) {
      this.callback = callback
      this.observed = []
      this.disconnectCount = 0
      resizeObservers.push(this)
    }
    observe(element) { this.observed.push(element) }
    disconnect() { this.disconnectCount += 1 }
  }
  const frames = new Map()
  let frameSequence = 0
  dom.window.requestAnimationFrame = callback => {
    const id = ++frameSequence
    frames.set(id, callback)
    return id
  }
  dom.window.cancelAnimationFrame = id => { frames.delete(id) }
  Object.assign(globalThis, {
    window: dom.window,
    document: dom.window.document,
    HTMLElement: dom.window.HTMLElement,
    HTMLButtonElement: dom.window.HTMLButtonElement,
    Node: dom.window.Node,
    MutationObserver: dom.window.MutationObserver,
    ResizeObserver: MockResizeObserver,
  })

  const scroller = dom.window.document.createElement('div')
  scroller.setAttribute('data-conversation-scroll', '')
  // 2026-12-07（假绿审计修正）：夹具必须造**真实宿主结构**。旧夹具用
  // setAttribute('data-v4-user-input-bubble') 造了一个宿主不提供的属性
  // （DSH 0.2.1-rc.2 的真实气泡只有哈希类名），导致这 12 条生命周期测试
  // 只命中旧选择器分支，线上真正走的新结构发现路径一次都没执行过。
  const flow = dom.window.document.createElement('div')
  flow.setAttribute('data-chat-flow-kind', 'user')
  const node = dom.window.document.createElement('div')
  node.setAttribute('data-slot', 'conversation.chat.node')
  const bubble = dom.window.document.createElement('div')
  bubble.className = 'IzP3Va_bubble'
  const content = dom.window.document.createElement('span')
  content.textContent = '很长'
  let scrollHeight = 200
  Object.defineProperty(content, 'scrollHeight', { configurable: true, get: () => scrollHeight })
  content.getBoundingClientRect = () => ({ width: 100, height: scrollHeight, top: 0, bottom: scrollHeight, left: 0, right: 100 })
  bubble.append(content)
  node.append(bubble)
  flow.append(node)
  scroller.append(flow)
  dom.window.document.body.append(scroller)

  const flushFrames = () => {
    const pending = [...frames.values()]
    frames.clear()
    for (const callback of pending) callback(0)
  }
  t.after(() => {
    dom.window.close()
    for (const key of GLOBAL_KEYS) {
      if (saved[key] === undefined) delete globalThis[key]
      else globalThis[key] = saved[key]
    }
  })
  return {
    dom, bubble, content, resizeObservers, frames, flushFrames,
    setScrollHeight(value) { scrollHeight = value },
  }
}

test('安装后修改 maxHeight，dispose 恢复原值与 priority', (t) => {
  const h = harness(t)
  h.content.style.setProperty('max-height', '80px', 'important')
  const dispose = installUserBubbleCollapse()
  assert.equal(h.content.style.maxHeight, '120px')
  h.content.style.maxHeight = '999px'
  dispose()
  assert.equal(h.content.style.maxHeight, '80px')
  assert.equal(h.content.style.getPropertyPriority('max-height'), 'important')
})

test('原有 data 属性恢复', (t) => {
  const h = harness(t)
  h.bubble.setAttribute('data-dcu-bubble-overflow', 'host-overflow')
  h.bubble.setAttribute('data-dcu-bubble-state', 'host-state')
  const dispose = installUserBubbleCollapse()
  dispose()
  assert.equal(h.bubble.getAttribute('data-dcu-bubble-overflow'), 'host-overflow')
  assert.equal(h.bubble.getAttribute('data-dcu-bubble-state'), 'host-state')
})

test('motion 等待中 dispose，400ms 后无 rAF/sync', async (t) => {
  const h = harness(t)
  const motion = h.dom.window.document.createElement('div')
  motion.setAttribute('data-dcu-sidebar-motion', '')
  h.dom.window.document.body.append(motion)
  let rafCalls = 0
  h.dom.window.requestAnimationFrame = callback => {
    rafCalls += 1
    return h.dom.window.setTimeout(() => callback(0), 0)
  }
  const dispose = installUserBubbleCollapse()
  dispose()
  await new Promise(resolve => setTimeout(resolve, 420))
  assert.equal(rafCalls, 0)
  assert.equal(h.content.style.maxHeight, '')
})

test('ResizeObserver 被 disconnect', (t) => {
  const h = harness(t)
  const dispose = installUserBubbleCollapse()
  assert.equal(h.resizeObservers.length, 1)
  assert.equal(h.resizeObservers[0].disconnectCount, 0)
  dispose()
  assert.equal(h.resizeObservers[0].disconnectCount, 1)
})

test('容器宽度变化触发重新计算', (t) => {
  const h = harness(t)
  const dispose = installUserBubbleCollapse()
  assert.equal(h.bubble.getAttribute('data-dcu-bubble-state'), 'collapsed')
  h.setScrollHeight(100)
  h.resizeObservers[0].callback([{ contentRect: { width: 200 } }])
  assert.equal(h.frames.size, 1)
  h.flushFrames()
  assert.equal(h.bubble.hasAttribute('data-dcu-bubble-overflow'), false)
  assert.equal(h.content.style.maxHeight, '')
  dispose()
})

test('window resize 触发重新计算', (t) => {
  const h = harness(t)
  const dispose = installUserBubbleCollapse()
  assert.equal(h.bubble.getAttribute('data-dcu-bubble-state'), 'collapsed')
  h.setScrollHeight(100)
  h.dom.window.dispatchEvent(new h.dom.window.Event('resize'))
  assert.equal(h.frames.size, 1)
  h.flushFrames()
  assert.equal(h.bubble.hasAttribute('data-dcu-bubble-overflow'), false)
  assert.equal(h.content.style.maxHeight, '')
  dispose()
})

test('重新安装不重复 observer', (t) => {
  const h = harness(t)
  const first = installUserBubbleCollapse()
  first()
  const second = installUserBubbleCollapse()
  assert.equal(h.resizeObservers.length, 2)
  assert.equal(h.resizeObservers[0].disconnectCount, 1)
  assert.equal(h.resizeObservers[1].disconnectCount, 0)
  assert.equal(h.resizeObservers[1].observed.length, 1)
  second()
})

test('正常折叠/展开行为不变', (t) => {
  const h = harness(t)
  const dispose = installUserBubbleCollapse()
  const toggle = h.bubble.querySelector('.dcu-bubble-toggle')
  assert.ok(toggle)
  toggle.click()
  assert.equal(h.bubble.getAttribute('data-dcu-bubble-state'), 'expanded')
  assert.equal(h.content.style.maxHeight, '200px')
  toggle.click()
  assert.equal(h.bubble.getAttribute('data-dcu-bubble-state'), 'collapsed')
  assert.equal(h.content.style.maxHeight, '120px')
  dispose()
})

test('dispose 幂等', (t) => {
  const h = harness(t)
  const dispose = installUserBubbleCollapse()
  dispose()
  assert.doesNotThrow(() => dispose())
  assert.equal(h.resizeObservers[0].disconnectCount, 1)
})

test('原有 plugin toggle 在 cleanup 后保留', (t) => {
  const h = harness(t)
  const toggle = h.dom.window.document.createElement('button')
  toggle.className = 'dcu-bubble-toggle'
  h.bubble.append(toggle)
  const dispose = installUserBubbleCollapse()
  dispose()
  assert.equal(toggle.isConnected, true)
})

test('10 次 install/dispose 无 RO/rAF/属性残留', (t) => {
  const h = harness(t)
  for (let index = 0; index < 10; index += 1) {
    const before = h.resizeObservers.length
    const dispose = installUserBubbleCollapse()
    assert.equal(h.resizeObservers.length, before + 1)
    assert.equal(h.bubble.getAttribute('data-dcu-bubble-state'), 'collapsed')
    dispose()
    assert.equal(h.resizeObservers[before].disconnectCount, 1)
    assert.equal(h.bubble.hasAttribute('data-dcu-bubble-overflow'), false)
    assert.equal(h.content.style.maxHeight, '')
    assert.equal(h.frames.size, 0)
  }
})

test('侧栏 motion 属性移除后补跑重算', async (t) => {
  const h = harness(t)
  const motion = h.dom.window.document.createElement('div')
  motion.setAttribute('data-dcu-sidebar-motion', '')
  h.dom.window.document.body.append(motion)
  h.setScrollHeight(200)
  const dispose = installUserBubbleCollapse()
  assert.equal(h.bubble.hasAttribute('data-dcu-bubble-state'), false)
  assert.equal(h.frames.size, 0)

  motion.removeAttribute('data-dcu-sidebar-motion')
  await new Promise(resolve => setTimeout(resolve, 0))
  assert.equal(h.frames.size, 1)
  h.flushFrames()
  assert.equal(h.bubble.getAttribute('data-dcu-bubble-state'), 'collapsed')
  assert.equal(h.content.style.maxHeight, '120px')
  dispose()
})

/*
 * 2026-12-27：气泡脱离文档后必须回收。此前跟踪集合只在整插件停用时清空，
 * 每切一次会话，旧会话的全部气泡连同各自的 ResizeObserver 都被强引用到停用为止。
 */
test('气泡脱离文档后：ResizeObserver 断开、原始值还原；重新挂回按干净状态重新处理', async (t) => {
  const h = harness(t)
  h.bubble.setAttribute('data-dcu-bubble-state', 'host-state')
  const dispose = installUserBubbleCollapse()
  assert.equal(h.content.style.maxHeight, '120px')
  const observer = h.resizeObservers.at(-1)
  assert.equal(observer.disconnectCount, 0)

  h.bubble.remove()
  await new Promise(resolve => setTimeout(resolve, 0))
  assert.equal(observer.disconnectCount, 1, '脱离文档后它的 ResizeObserver 必须被断开')
  assert.equal(h.content.style.maxHeight, '', '脱离文档时还原插件写入的 max-height')
  assert.equal(h.bubble.getAttribute('data-dcu-bubble-state'), 'host-state')

  // 同一个节点被宿主重新挂回：当作新气泡重新处理，不能把插件上次写入的值当成原始值。
  h.dom.window.document.querySelector('[data-slot]').append(h.bubble)
  await new Promise(resolve => setTimeout(resolve, 0))
  h.flushFrames()
  assert.equal(h.content.style.maxHeight, '120px')
  dispose()
  assert.equal(h.content.style.maxHeight, '')
  assert.equal(h.bubble.getAttribute('data-dcu-bubble-state'), 'host-state')
})
