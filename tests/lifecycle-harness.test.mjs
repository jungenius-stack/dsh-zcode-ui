/**
 * 3.4-0 生命周期夹具自测：记录、调度、恢复与防污染。
 */
import assert from 'node:assert/strict'
import test from 'node:test'
import { JSDOM } from 'jsdom'
import { createLifecycleHarness } from './helpers/lifecycle-harness.mjs'

test('完整安装 DOM 全局，bare/window 共享 timer/rAF/observer，恢复后还原', (t) => {
  const original = Object.fromEntries(['window', 'document', 'navigator', 'HTMLElement', 'SVGElement', 'Node', 'Event', 'CustomEvent', 'AbortController', 'AbortSignal', 'getComputedStyle', 'MutationObserver', 'ResizeObserver', 'setTimeout', 'requestAnimationFrame', 'Date']
    .map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]))
  const h = createLifecycleHarness(t)
  try {
    assert.equal(globalThis.window, h.window)
    assert.equal(globalThis.document, h.document)
    assert.equal(globalThis.HTMLElement, h.window.HTMLElement)
    assert.equal(globalThis.SVGElement, h.window.SVGElement)
    assert.equal(globalThis.Node, h.window.Node)
    assert.equal(globalThis.Event, h.window.Event)
    assert.equal(globalThis.CustomEvent, h.window.CustomEvent)
    assert.equal(globalThis.AbortController, h.window.AbortController)
    assert.equal(globalThis.AbortSignal, h.window.AbortSignal)
    assert.equal(typeof globalThis.getComputedStyle, 'function')
    assert.equal(globalThis.getComputedStyle(h.document.body).display, h.window.getComputedStyle(h.document.body).display)
    assert.equal(globalThis.setTimeout, h.window.setTimeout)
    assert.equal(globalThis.requestAnimationFrame, h.window.requestAnimationFrame)
    assert.equal(globalThis.MutationObserver, h.window.MutationObserver)
    assert.equal(globalThis.ResizeObserver, h.window.ResizeObserver)
  } finally {
    h.restore()
  }
  for (const [key, descriptor] of Object.entries(original)) {
    if (descriptor === undefined) assert.equal(key in globalThis, false, key)
    else assert.deepEqual(Object.getOwnPropertyDescriptor(globalThis, key), descriptor, key)
  }
})

test('只 patch JSDOM EventTarget，不 patch Node EventTarget', (t) => {
  const nodeAdd = globalThis.EventTarget.prototype.addEventListener
  const nodeRemove = globalThis.EventTarget.prototype.removeEventListener
  const h = createLifecycleHarness(t)
  assert.equal(globalThis.EventTarget.prototype.addEventListener, nodeAdd)
  assert.equal(globalThis.EventTarget.prototype.removeEventListener, nodeRemove)
  assert.notEqual(globalThis.EventTarget, h.window.EventTarget)
})

test('listener capture 匹配：移除 capture 不影响 bubble', (t) => {
  const h = createLifecycleHarness(t)
  const button = h.document.createElement('button')
  let calls = 0
  const listener = () => { calls += 1 }
  button.addEventListener('click', listener, true)
  button.addEventListener('click', listener, false)
  button.removeEventListener('click', listener, true)
  button.click()
  assert.equal(calls, 1)
  assert.equal(h.active.listeners.length, 1)
  button.removeEventListener('click', listener, false)
  h.assertNoLeaks()
})

test('listener once 自动失效', (t) => {
  const h = createLifecycleHarness(t)
  const button = h.document.createElement('button')
  let calls = 0
  button.addEventListener('click', () => { calls += 1 }, { once: true })
  button.click()
  button.click()
  assert.equal(calls, 1)
  assert.equal(h.active.listeners.length, 0)
  h.assertNoLeaks()
})

test('listener AbortSignal 失效', (t) => {
  const h = createLifecycleHarness(t)
  const button = h.document.createElement('button')
  const controller = new h.window.AbortController()
  let calls = 0
  button.addEventListener('click', () => { calls += 1 }, { signal: controller.signal })
  controller.abort()
  button.click()
  assert.equal(calls, 0)
  assert.equal(h.active.listeners.length, 0)
  h.assertNoLeaks()
})

test('bare AbortController 与 JSDOM EventTarget 兼容，abort 后 listener 失效', (t) => {
  const h = createLifecycleHarness(t)
  const button = h.document.createElement('button')
  const controller = new AbortController()
  let calls = 0
  button.addEventListener('click', () => { calls += 1 }, { signal: controller.signal })
  controller.abort()
  button.click()
  assert.equal(calls, 0)
  assert.equal(h.active.listeners.length, 0)
  h.assertNoLeaks()
})

test('fake clock 控制 Date.now、timer、rAF timestamp，bare/window 不双重记录', (t) => {
  const h = createLifecycleHarness(t, { startTime: 1000 })
  let timeoutAt
  let frameAt
  h.window.setTimeout(() => { timeoutAt = Date.now() }, 10)
  globalThis.setTimeout(() => {}, 5)
  assert.equal(h.records.timeouts.length, 2)
  h.advanceTimers(9)
  assert.equal(timeoutAt, undefined)
  h.advanceTimers(1)
  assert.equal(timeoutAt, 1010)
  requestAnimationFrame(timestamp => { frameAt = timestamp })
  h.flushAnimationFrames()
  assert.equal(frameAt, 1026)
  assert.equal(Date.now(), 1026)
  assert.equal(new Date().getTime(), 1026)
  h.assertNoLeaks()
})

test('interval 由 fake clock 驱动并可清除', (t) => {
  const h = createLifecycleHarness(t)
  let ticks = 0
  const id = setInterval(() => { ticks += 1 }, 5)
  h.advanceTimers(12)
  assert.equal(ticks, 2)
  clearInterval(id)
  h.assertNoLeaks()
})

test('queueMicrotask 记录与 flush；原生 Promise 生命周期明确不覆盖', async (t) => {
  const h = createLifecycleHarness(t)
  const order = []
  queueMicrotask(() => {
    order.push(1)
    queueMicrotask(() => order.push(3))
  })
  h.window.queueMicrotask(() => order.push(2))
  assert.equal(h.records.microtasks.length, 2)
  h.flushMicrotasks()
  assert.deepEqual(order, [1, 2, 3])
  const before = h.records.microtasks.length
  await Promise.resolve().then(() => order.push(4))
  assert.equal(h.records.microtasks.length, before)
  h.assertNoLeaks()
})

test('MutationObserver/ResizeObserver 记录、触发与 disconnect', (t) => {
  const h = createLifecycleHarness(t)
  let mutationCalls = 0
  let resizeCalls = 0
  const mutation = new MutationObserver(() => { mutationCalls += 1 })
  const resize = new ResizeObserver(() => { resizeCalls += 1 })
  mutation.observe(h.document.body, { childList: true })
  resize.observe(h.document.body)
  h.triggerMutation([{ type: 'childList' }])
  h.triggerResize([{ contentRect: { width: 100 } }])
  assert.equal(mutationCalls, 1)
  assert.equal(resizeCalls, 1)
  mutation.disconnect()
  resize.disconnect()
  h.assertNoLeaks()
})

function installDummyResources(h) {
  const element = h.document.createElement('div')
  h.document.body.append(element)
  const listener = () => {}
  element.addEventListener('click', listener)
  const mutation = new MutationObserver(() => {})
  mutation.observe(element, { childList: true })
  const resize = new ResizeObserver(() => {})
  resize.observe(element)
  const timeout = setTimeout(() => {}, 1000)
  const frame = requestAnimationFrame(() => {})
  queueMicrotask(() => {})
  return () => {
    element.removeEventListener('click', listener)
    mutation.disconnect()
    resize.disconnect()
    clearTimeout(timeout)
    cancelAnimationFrame(frame)
    h.flushMicrotasks()
    element.remove()
  }
}

test('串行 install/dispose 10 次无残留', (t) => {
  const h = createLifecycleHarness(t)
  assert.deepEqual(h.cycle(installDummyResources, 10), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
})

test('10 个 owner 重叠安装后逐个 dispose 无残留', (t) => {
  const h = createLifecycleHarness(t)
  assert.equal(h.overlap(installDummyResources, 10), 10)
})

test('迟到 timeout/rAF 回调可注入，且不重新变成 active 资源', (t) => {
  const h = createLifecycleHarness(t)
  let timeoutCalls = 0
  let frameCalls = 0
  setTimeout(() => { timeoutCalls += 1 }, 10)
  requestAnimationFrame(() => { frameCalls += 1 })
  clearTimeout(h.records.timeouts[0].id)
  cancelAnimationFrame(h.records.animationFrames[0].id)
  h.injectLateCallbacks()
  assert.equal(timeoutCalls, 1)
  assert.equal(frameCalls, 1)
  h.assertNoLeaks()
})

test('防污染：JSDOM 构造失败释放并发锁，后续夹具可正常创建', (t) => {
  assert.throws(() => createLifecycleHarness(t, {
    createDom() { throw new Error('jsdom boom') },
  }), /jsdom boom/)
  const h = createLifecycleHarness(t)
  assert.ok(h.document)
  h.restore()
})

test('防污染：JSDOM 预先挂载的内部 listener 不计入', (t) => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>')
  let calls = 0
  dom.window.addEventListener('load', () => { calls += 1 })
  const h = createLifecycleHarness(t, { dom })
  assert.equal(h.records.listeners.length, 0)
  dom.window.dispatchEvent(new dom.window.Event('load'))
  assert.equal(calls, 1)
  h.assertNoLeaks()
})

test('防污染：两个夹具串行创建并完整恢复', (t) => {
  const originalDocument = globalThis.document
  const originalWindow = globalThis.window
  const first = createLifecycleHarness(t)
  first.restore()
  assert.equal(globalThis.document, originalDocument)
  assert.equal(globalThis.window, originalWindow)
  const second = createLifecycleHarness(t)
  assert.equal(globalThis.document, second.document)
  assert.equal(globalThis.window, second.window)
  second.restore()
  assert.equal(globalThis.document, originalDocument)
  assert.equal(globalThis.window, originalWindow)
})

test('防污染：失败路径自动恢复全局对象', async (t) => {
  const originalDocument = globalThis.document
  const originalWindow = globalThis.window
  const h = createLifecycleHarness(t)
  await assert.rejects(h.runWithAutoRestore(async () => { throw new Error('boom') }), /boom/)
  assert.equal(globalThis.document, originalDocument)
  assert.equal(globalThis.window, originalWindow)
})

test('防污染：禁止并发活动夹具', (t) => {
  const first = createLifecycleHarness(t)
  assert.throws(() => createLifecycleHarness(t), /禁止并发/)
  first.restore()
})
