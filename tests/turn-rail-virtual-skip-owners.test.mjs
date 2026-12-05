/**
 * 3.4-4a-2b：turn-rail-dedupe 与 virtual-skip 的动态标记、detached 回收和多 owner 回归。
 */
import assert from 'node:assert/strict'
import test from 'node:test'
import { JSDOM } from 'jsdom'
import { createLifecycleHarness } from './helpers/lifecycle-harness.mjs'
import { dedupeTurnRails } from '../src/client/turn-rail-dedupe.ts'
import { installVirtualSkip, VIRTUAL_SKIP_FLAG } from '../src/client/virtual-skip.ts'

const KEEP = 'data-dcu-turn-rail-primary'
const STALE = 'data-dcu-turn-rail-stale'
const UNIT_ATTR = 'data-dcu-viskip'
const STYLE_ID = 'dsh-zcode-ui/virtual-skip.css'

function createDom() {
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
    pretendToBeVisual: true,
    url: 'https://example.test/',
  })
  dom.window.document.querySelector('body')
  return dom
}

function harness(t) {
  return createLifecycleHarness(t, { createDom: () => createDom() })
}

function addRail(h, attributes = {}) {
  const rail = h.document.createElement('nav')
  rail.className = 'dcu-turn-navigator'
  for (const [name, value] of Object.entries(attributes)) rail.setAttribute(name, value)
  h.document.body.append(rail)
  return rail
}

function addSession(h, count = 300) {
  const scroller = h.document.createElement('div')
  scroller.setAttribute('data-conversation-scroll', '')
  const session = h.document.createElement('div')
  session.setAttribute('data-slot', 'conversation.session')
  for (let index = 0; index < count; index += 1) session.append(h.document.createElement('div'))
  scroller.append(session)
  h.document.body.append(scroller)
  return { scroller, session, messages: [...session.children] }
}

function enableVirtualSkip(h) {
  h.window.localStorage.setItem(VIRTUAL_SKIP_FLAG, '1')
}

function styleElement(h) {
  return h.document.getElementById(STYLE_ID)
}

function observerCount(h) {
  return h.active.mutationObservers.length
}

function assertClean(h) {
  // JSDOM 解析 <style> 会排一个 0ms 原生 timeout；先结算再断言生命周期资源。
  h.advanceTimers(0)
  h.assertNoLeaks()
}

function aggregateContains(error, message) {
  if (error instanceof AggregateError) return error.errors.some(item => aggregateContains(item, message))
  return error instanceof Error && error.message === message
}

test('同 documentElement 上 turn-rail 与 virtual-skip 两个 resourceKey 互不影响', t => {
  const h = harness(t)
  enableVirtualSkip(h)
  const first = addRail(h, { [KEEP]: 'host-keep-1', [STALE]: 'host-stale-1' })
  const second = addRail(h, { [KEEP]: 'host-keep-2', [STALE]: 'host-stale-2' })
  const { messages } = addSession(h)
  messages[0].setAttribute(UNIT_ATTR, 'host-unit')
  const hostStyle = h.document.createElement('style')
  hostStyle.id = STYLE_ID
  hostStyle.textContent = 'host-css'
  h.document.head.append(hostStyle)

  const disposeRails = dedupeTurnRails()
  const disposeVirtual = installVirtualSkip()
  h.flushAnimationFrames()
  assert.equal(observerCount(h), 2)
  assert.equal(first.getAttribute(KEEP), '')
  assert.equal(second.getAttribute(STALE), '')
  assert.notEqual(styleElement(h)?.textContent, 'host-css')
  assert.equal(messages[0].getAttribute(UNIT_ATTR), '')

  disposeRails()
  assert.equal(first.getAttribute(KEEP), 'host-keep-1')
  assert.equal(second.getAttribute(STALE), 'host-stale-2')
  assert.equal(observerCount(h), 1)
  assert.notEqual(styleElement(h)?.textContent, 'host-css')
  assert.equal(messages[0].getAttribute(UNIT_ATTR), '')

  disposeVirtual()
  assert.equal(styleElement(h)?.textContent, 'host-css')
  assert.equal(messages[0].getAttribute(UNIT_ATTR), 'host-unit')
  assertClean(h)
})

test('turn-rail：10 owner 共享 observer/rAF，最后恢复全部标记原值', t => {
  const h = harness(t)
  const first = addRail(h, { [KEEP]: 'host-keep-1', [STALE]: 'host-stale-1' })
  const second = addRail(h, { [KEEP]: 'host-keep-2', [STALE]: 'host-stale-2' })
  const disposers = Array.from({ length: 10 }, () => dedupeTurnRails())
  assert.equal(observerCount(h), 1)
  assert.equal(h.active.animationFrames.length, 1)
  h.flushAnimationFrames()
  assert.equal(first.getAttribute(KEEP), '')
  assert.equal(first.hasAttribute(STALE), false)
  assert.equal(second.getAttribute(STALE), '')
  assert.equal(second.hasAttribute(KEEP), false)

  for (const dispose of disposers.slice(0, 9)) dispose()
  assert.equal(observerCount(h), 1)
  assert.equal(first.getAttribute(KEEP), '')
  assert.equal(second.getAttribute(STALE), '')
  disposers[9]()
  disposers[9]()
  assert.equal(first.getAttribute(KEEP), 'host-keep-1')
  assert.equal(first.getAttribute(STALE), 'host-stale-1')
  assert.equal(second.getAttribute(KEEP), 'host-keep-2')
  assert.equal(second.getAttribute(STALE), 'host-stale-2')
  assertClean(h)
})

test('turn-rail：无关 childList mutation 保留连接中 KEEP/STALE，后续 reconcile 正常', t => {
  const h = harness(t)
  const first = addRail(h)
  const second = addRail(h)
  const dispose = dedupeTurnRails()
  h.flushAnimationFrames()
  assert.equal(first.getAttribute(KEEP), '')
  assert.equal(second.getAttribute(STALE), '')

  h.triggerMutation([{ type: 'childList', target: h.document.body, addedNodes: [], removedNodes: [] }])
  h.flushAnimationFrames()
  assert.equal(first.getAttribute(KEEP), '')
  assert.equal(second.getAttribute(STALE), '')
  assert.equal(observerCount(h), 1)

  const third = addRail(h)
  h.triggerMutation([{ type: 'childList', target: h.document.body, addedNodes: [third], removedNodes: [] }])
  h.flushAnimationFrames()
  assert.equal(first.getAttribute(KEEP), '')
  assert.equal(second.getAttribute(STALE), '')
  assert.equal(third.getAttribute(STALE), '')
  dispose()
  assertClean(h)
})

test('turn-rail：detached rail 恢复原值、释放跟踪，重新插入不继承旧标记', t => {
  const h = harness(t)
  const first = addRail(h, { [KEEP]: 'host-keep-1', [STALE]: 'host-stale-1' })
  const second = addRail(h, { [KEEP]: 'host-keep-2', [STALE]: 'host-stale-2' })
  const dispose = dedupeTurnRails()
  h.flushAnimationFrames()

  second.remove()
  h.triggerMutation([{ type: 'childList', target: h.document.body, addedNodes: [], removedNodes: [second] }])
  h.flushAnimationFrames()
  assert.equal(second.getAttribute(KEEP), 'host-keep-2')
  assert.equal(second.getAttribute(STALE), 'host-stale-2')
  assert.equal(first.getAttribute(KEEP), '')

  h.document.body.append(second)
  assert.equal(second.getAttribute(KEEP), 'host-keep-2')
  assert.equal(second.getAttribute(STALE), 'host-stale-2')
  h.triggerMutation([{ type: 'childList', target: h.document.body, addedNodes: [second], removedNodes: [] }])
  h.flushAnimationFrames()
  assert.equal(second.getAttribute(STALE), '')

  first.remove()
  const replacement = addRail(h, { [KEEP]: 'replacement-keep', [STALE]: 'replacement-stale' })
  h.triggerMutation([{ type: 'childList', target: h.document.body, addedNodes: [replacement], removedNodes: [first] }])
  h.flushAnimationFrames()
  assert.equal(first.getAttribute(KEEP), 'host-keep-1')
  assert.equal(first.getAttribute(STALE), 'host-stale-1')
  assert.equal(second.getAttribute(KEEP), '')
  assert.equal(replacement.getAttribute(STALE), '')
  dispose()
  assertClean(h)
})

test('turn-rail：最后 dispose 后迟到 observer/rAF 不重新打标', t => {
  const h = harness(t)
  const first = addRail(h, { [KEEP]: 'host-keep', [STALE]: 'host-stale' })
  const second = addRail(h)
  const dispose = dedupeTurnRails()
  h.flushAnimationFrames()
  const observer = h.active.mutationObservers[0]
  assert.ok(observer)
  h.triggerMutation([{ type: 'childList', target: h.document.body, addedNodes: [], removedNodes: [] }], observer)
  assert.equal(h.active.animationFrames.length, 1)

  dispose()
  observer.callback([], observer)
  h.injectLateCallbacks()
  assert.equal(first.getAttribute(KEEP), 'host-keep')
  assert.equal(first.getAttribute(STALE), 'host-stale')
  assert.equal(second.hasAttribute(KEEP), false)
  assert.equal(second.hasAttribute(STALE), false)
  assertClean(h)
})

test('virtual-skip：opt-out 不创建 observer/style/标记', t => {
  const h = harness(t)
  addSession(h)
  const dispose = installVirtualSkip()
  assert.equal(observerCount(h), 0)
  assert.equal(styleElement(h), null)
  assert.equal(h.document.querySelector(`[${UNIT_ATTR}]`), null)
  dispose()
  assertClean(h)
})

test('virtual-skip：10 owner 共享 observer/style，最后恢复宿主原 CSS 与标记原值', t => {
  const h = harness(t)
  enableVirtualSkip(h)
  const { messages } = addSession(h)
  messages[0].setAttribute(UNIT_ATTR, 'host-unit')
  const hostStyle = h.document.createElement('style')
  hostStyle.id = STYLE_ID
  hostStyle.textContent = 'host-css'
  h.document.head.append(hostStyle)

  const disposers = Array.from({ length: 10 }, () => installVirtualSkip())
  assert.equal(observerCount(h), 1)
  assert.equal(h.document.querySelectorAll(`[${UNIT_ATTR}]`).length, 300)
  assert.equal(messages[0].getAttribute(UNIT_ATTR), '')
  assert.notEqual(styleElement(h)?.textContent, 'host-css')

  for (const dispose of disposers.slice(0, 9)) dispose()
  assert.equal(observerCount(h), 1)
  assert.equal(h.document.querySelectorAll(`[${UNIT_ATTR}]`).length, 300)
  disposers[9]()
  disposers[9]()
  assert.equal(styleElement(h)?.textContent, 'host-css')
  assert.equal(messages[0].getAttribute(UNIT_ATTR), 'host-unit')
  assert.equal(h.document.querySelectorAll(`[${UNIT_ATTR}]`).length, 1)
  assertClean(h)
})

test('virtual-skip：deactivate 后重新激活，最终恢复宿主原 CSS 与属性原值', t => {
  const h = harness(t)
  enableVirtualSkip(h)
  const { scroller, session, messages } = addSession(h)
  messages[0].setAttribute(UNIT_ATTR, 'host-unit')
  const hostStyle = h.document.createElement('style')
  hostStyle.id = STYLE_ID
  hostStyle.textContent = 'host-css'
  h.document.head.append(hostStyle)
  const dispose = installVirtualSkip()
  assert.notEqual(styleElement(h)?.textContent, 'host-css')
  assert.equal(messages[0].getAttribute(UNIT_ATTR), '')

  scroller.remove()
  h.triggerMutation([{ type: 'childList', target: h.document.body, addedNodes: [], removedNodes: [scroller] }])
  assert.equal(styleElement(h)?.textContent, 'host-css')
  assert.equal(messages[0].getAttribute(UNIT_ATTR), 'host-unit')
  assert.equal(h.document.querySelectorAll(`[${UNIT_ATTR}]`).length, 0)

  h.document.body.append(scroller)
  assert.equal(styleElement(h)?.textContent, 'host-css')
  assert.equal(messages[0].getAttribute(UNIT_ATTR), 'host-unit')
  h.triggerMutation([{ type: 'childList', target: h.document.body, addedNodes: [scroller], removedNodes: [] }])
  assert.notEqual(styleElement(h)?.textContent, 'host-css')
  assert.equal(messages[0].getAttribute(UNIT_ATTR), '')
  assert.ok(session.isConnected)
  dispose()
  assert.equal(styleElement(h)?.textContent, 'host-css')
  assert.equal(messages[0].getAttribute(UNIT_ATTR), 'host-unit')
  assertClean(h)
})

test('virtual-skip：detached 消息节点恢复原值、释放跟踪，重新插入不继承旧标记', t => {
  const h = harness(t)
  enableVirtualSkip(h)
  const { session, messages } = addSession(h)
  messages[0].setAttribute(UNIT_ATTR, 'host-unit')
  const dispose = installVirtualSkip()
  assert.equal(messages[0].getAttribute(UNIT_ATTR), '')

  messages[0].remove()
  h.triggerMutation([{ type: 'childList', target: session, addedNodes: [], removedNodes: [messages[0]] }])
  assert.equal(messages[0].getAttribute(UNIT_ATTR), 'host-unit')
  session.prepend(messages[0])
  assert.equal(messages[0].getAttribute(UNIT_ATTR), 'host-unit')
  h.triggerMutation([{ type: 'childList', target: session, addedNodes: [messages[0]], removedNodes: [] }])
  assert.equal(messages[0].getAttribute(UNIT_ATTR), '')
  dispose()
  assertClean(h)
})

test('virtual-skip：最后 dispose 后迟到 observer 不重新安装 style/标记', t => {
  const h = harness(t)
  enableVirtualSkip(h)
  const { messages } = addSession(h)
  const dispose = installVirtualSkip()
  const observer = h.active.mutationObservers[0]
  assert.ok(observer)
  dispose()
  observer.callback([], observer)
  assert.equal(styleElement(h), null)
  assert.equal(h.document.querySelector(`[${UNIT_ATTR}]`), null)
  assert.equal(messages[0].hasAttribute(UNIT_ATTR), false)
  assertClean(h)
})

test('turn-rail：create 失败不注册 controller，可重新安装', t => {
  const h = harness(t)
  addRail(h)
  const NativeMutationObserver = globalThis.MutationObserver
  globalThis.MutationObserver = class {
    observe() { throw new Error('rail observer failed') }
    disconnect() {}
  }
  try {
    assert.throws(() => dedupeTurnRails(), /rail observer failed/)
  } finally {
    globalThis.MutationObserver = NativeMutationObserver
  }
  assert.equal(observerCount(h), 0)
  assertClean(h)
  const dispose = dedupeTurnRails()
  dispose()
  assertClean(h)
})

test('virtual-skip：create 中途失败清理 style/标记，可重新安装', t => {
  const h = harness(t)
  enableVirtualSkip(h)
  const { messages } = addSession(h)
  messages[0].setAttribute(UNIT_ATTR, 'host-unit')
  const nativeAppendChild = h.document.head.appendChild
  h.document.head.appendChild = function (node) {
    if (node instanceof h.window.HTMLStyleElement) throw new Error('style append failed')
    return nativeAppendChild.call(this, node)
  }
  try {
    assert.throws(() => installVirtualSkip(), /style append failed/)
  } finally {
    h.document.head.appendChild = nativeAppendChild
  }
  assert.equal(styleElement(h), null)
  assert.equal(messages[0].getAttribute(UNIT_ATTR), 'host-unit')
  assert.equal(h.document.querySelectorAll(`[${UNIT_ATTR}]`).length, 1)
  assertClean(h)

  const dispose = installVirtualSkip()
  dispose()
  assert.equal(messages[0].getAttribute(UNIT_ATTR), 'host-unit')
  assertClean(h)
})

test('turn-rail：teardown 单个 marker 异常仍清理其他节点并清空 registry', t => {
  const h = harness(t)
  const first = addRail(h, { [KEEP]: 'host-keep-1', [STALE]: 'host-stale-1' })
  const second = addRail(h, { [KEEP]: 'host-keep-2', [STALE]: 'host-stale-2' })
  const dispose = dedupeTurnRails()
  h.flushAnimationFrames()
  const nativeSetAttribute = second.setAttribute.bind(second)
  second.setAttribute = (name, value) => {
    if (name === KEEP && value === 'host-keep-2') throw new Error('marker restore failed')
    nativeSetAttribute(name, value)
  }
  assert.throws(() => dispose(), error => error instanceof AggregateError
    && error.errors.some(item => item instanceof Error && item.message === 'marker restore failed'))
  second.setAttribute = nativeSetAttribute
  assert.equal(first.getAttribute(KEEP), 'host-keep-1')
  assert.equal(first.getAttribute(STALE), 'host-stale-1')
  assertClean(h)

  const reinstall = dedupeTurnRails()
  h.flushAnimationFrames()
  reinstall()
  assertClean(h)
})

test('virtual-skip：teardown 单个 marker 异常仍恢复 style 并清空 registry', t => {
  const h = harness(t)
  enableVirtualSkip(h)
  const { messages } = addSession(h)
  messages[0].setAttribute(UNIT_ATTR, 'host-unit')
  const hostStyle = h.document.createElement('style')
  hostStyle.id = STYLE_ID
  hostStyle.textContent = 'host-css'
  h.document.head.append(hostStyle)
  const dispose = installVirtualSkip()
  const nativeSetAttribute = messages[0].setAttribute.bind(messages[0])
  messages[0].setAttribute = (name, value) => {
    if (name === UNIT_ATTR && value === 'host-unit') throw new Error('message restore failed')
    nativeSetAttribute(name, value)
  }
  assert.throws(() => dispose(), error => aggregateContains(error, 'message restore failed'))
  messages[0].setAttribute = nativeSetAttribute
  messages[0].setAttribute(UNIT_ATTR, 'new-host')
  assert.equal(styleElement(h)?.textContent, 'host-css')
  assertClean(h)

  const reinstall = installVirtualSkip()
  reinstall()
  assert.equal(styleElement(h)?.textContent, 'host-css')
  assert.equal(messages[0].getAttribute(UNIT_ATTR), 'new-host')
  assertClean(h)
})

test('turn-rail：10 次 install/dispose 无残留', t => {
  const h = harness(t)
  addRail(h)
  addRail(h)
  h.cycle(() => dedupeTurnRails(), 10)
})

test('virtual-skip：10 次 install/dispose 无残留', t => {
  const h = harness(t)
  enableVirtualSkip(h)
  addSession(h)
  for (let index = 0; index < 10; index += 1) {
    const dispose = installVirtualSkip()
    dispose()
    h.advanceTimers(0)
    h.assertNoLeaks()
  }
})
