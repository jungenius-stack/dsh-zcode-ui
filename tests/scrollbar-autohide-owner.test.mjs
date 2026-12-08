/**
 * 3.4-4a-1：owned-controller 资源键隔离与 scrollbar-autohide 多 owner 行为回归。
 * GC 强引用验证单独放在 scripts/verify-scrollbar-autohide-gc.mjs，不进入 test:tools。
 */
import assert from 'node:assert/strict'
import test from 'node:test'
import { JSDOM } from 'jsdom'
import { createLifecycleHarness } from './helpers/lifecycle-harness.mjs'
import { acquireOwnedController } from '../src/client/owned-controller.ts'
import { installScrollbarAutohide } from '../src/client/scrollbar-autohide.ts'

function createDom(html = '<!doctype html><html><head></head><body></body></html>') {
  const dom = new JSDOM(html, { pretendToBeVisual: true })
  dom.window.document.querySelector('body')
  return dom
}

function harness(t, html) {
  return createLifecycleHarness(t, { createDom: () => createDom(html) })
}

function scrollContainer(h) {
  const container = h.document.createElement('div')
  container.setAttribute('data-conversation-scroll', '')
  h.document.body.append(container)
  container.dispatchEvent(new h.window.Event('scroll'))
  return container
}

function hoverDragContainer(h) {
  const container = h.document.createElement('div')
  container.setAttribute('data-conversation-scroll', '')
  Object.defineProperties(container, {
    scrollHeight: { value: 200, configurable: true },
    clientHeight: { value: 100, configurable: true },
    scrollWidth: { value: 100, configurable: true },
    clientWidth: { value: 100, configurable: true },
  })
  container.getBoundingClientRect = () => ({ top: 0, left: 0, right: 100, bottom: 100, width: 100, height: 100 })
  h.document.body.append(container)
  container.dispatchEvent(new h.window.MouseEvent('mousemove', { bubbles: true, clientX: 95, clientY: 50 }))
  h.flushAnimationFrames()
  container.dispatchEvent(new h.window.MouseEvent('mousedown', { bubbles: true, clientX: 95, clientY: 50 }))
  return container
}

function listenerCount(h) {
  return h.active.listeners.length
}

function observerCount(h) {
  return h.active.mutationObservers.length
}

test('owned-controller：同 target 不同 ResourceKey 独立计数', () => {
  const target = {}
  let firstCreates = 0
  let firstTeardowns = 0
  let secondCreates = 0
  let secondTeardowns = 0
  const disposeFirst = acquireOwnedController(target, 'resource/first', () => {
    firstCreates += 1
    return { name: 'first' }
  }, () => { firstTeardowns += 1 })
  const disposeSecond = acquireOwnedController(target, 'resource/second', () => {
    secondCreates += 1
    return { name: 'second' }
  }, () => { secondTeardowns += 1 })

  disposeFirst()
  assert.equal(firstTeardowns, 1)
  assert.equal(secondTeardowns, 0)
  assert.equal(secondCreates, 1)
  disposeSecond()
  assert.equal(secondTeardowns, 1)
  assert.equal(firstCreates, 1)
})

test('owned-controller：同 key 多 owner 最后一次 dispose 才 teardown，且幂等', () => {
  const target = {}
  let creates = 0
  let teardowns = 0
  const disposers = Array.from({ length: 10 }, () => acquireOwnedController(target, 'resource/shared', () => {
    creates += 1
    return {}
  }, () => { teardowns += 1 }))

  assert.equal(creates, 1)
  for (const dispose of disposers.slice(0, 9)) dispose()
  assert.equal(teardowns, 0)
  disposers[9]()
  disposers[9]()
  assert.equal(teardowns, 1)
})

test('owned-controller：create 失败不注册半初始化 entry，可重新安装', () => {
  const target = {}
  let attempts = 0
  assert.throws(() => acquireOwnedController(target, 'resource/fail', () => {
    attempts += 1
    throw new Error('create failed')
  }, () => {}), /create failed/)

  const dispose = acquireOwnedController(target, 'resource/fail', () => {
    attempts += 1
    return { ready: true }
  }, () => {})
  assert.equal(attempts, 2)
  dispose()
})

test('scrollbar-autohide：10 owner 逐个 dispose，共享 listener/observer，最后清理', t => {
  const h = harness(t)
  const disposers = Array.from({ length: 10 }, () => installScrollbarAutohide())
  assert.equal(h.document.documentElement.hasAttribute('data-dcu-scrollbar-autohide'), true)
  assert.equal(listenerCount(h), 7)
  assert.equal(observerCount(h), 1)

  for (const dispose of disposers.slice(0, 9)) dispose()
  assert.equal(h.document.documentElement.hasAttribute('data-dcu-scrollbar-autohide'), true)
  assert.equal(listenerCount(h), 7)
  assert.equal(observerCount(h), 1)

  disposers[9]()
  disposers[9]()
  assert.equal(h.document.documentElement.hasAttribute('data-dcu-scrollbar-autohide'), false)
  h.assertNoLeaks()
})

test('scrollbar-autohide：静态根属性原值在最后一个 owner 恢复', t => {
  const h = harness(t)
  h.document.documentElement.setAttribute('data-dcu-scrollbar-autohide', 'host-value')
  const first = installScrollbarAutohide()
  const second = installScrollbarAutohide()
  assert.equal(h.document.documentElement.getAttribute('data-dcu-scrollbar-autohide'), '')
  first()
  assert.equal(h.document.documentElement.getAttribute('data-dcu-scrollbar-autohide'), '')
  second()
  assert.equal(h.document.documentElement.getAttribute('data-dcu-scrollbar-autohide'), 'host-value')
  h.assertNoLeaks()
})

test('scrollbar-autohide：active 时新增 owner，原 owner dispose 不拆状态机', t => {
  const h = harness(t)
  const first = installScrollbarAutohide()
  const container = scrollContainer(h)
  assert.equal(container.hasAttribute('data-dcu-scrollbar-active'), true)
  assert.equal(h.active.timeouts.filter(record => record.delay === 1000).length, 1)

  const second = installScrollbarAutohide()
  first()
  assert.equal(container.hasAttribute('data-dcu-scrollbar-active'), true)
  assert.equal(h.active.timeouts.filter(record => record.delay === 1000).length, 1)
  assert.equal(listenerCount(h), 7)
  assert.equal(observerCount(h), 1)

  second()
  assert.equal(container.hasAttribute('data-dcu-scrollbar-active'), false)
  h.assertNoLeaks()
})

test('scrollbar-autohide：detached 容器清除 timer/属性/状态', t => {
  const h = harness(t)
  const dispose = installScrollbarAutohide()
  const container = scrollContainer(h)
  assert.equal(h.active.timeouts.filter(record => record.delay === 1000).length, 1)

  container.remove()
  h.triggerMutation([{ type: 'childList', target: h.document.body, addedNodes: [], removedNodes: [container] }])
  assert.equal(container.hasAttribute('data-dcu-scrollbar-active'), false)
  assert.equal(h.active.timeouts.filter(record => record.delay === 1000).length, 0)

  h.document.body.append(container)
  container.dispatchEvent(new h.window.Event('scroll'))
  assert.equal(container.hasAttribute('data-dcu-scrollbar-active'), true)
  assert.equal(h.active.timeouts.filter(record => record.delay === 1000).length, 1)
  dispose()
  h.assertNoLeaks()
})

test('scrollbar-autohide：未 scroll 的 hover/dragging detach 后清属性，重新挂载不继承', t => {
  const h = harness(t)
  const dispose = installScrollbarAutohide()
  const container = hoverDragContainer(h)
  assert.equal(container.hasAttribute('data-dcu-scrollbar-hover'), true)
  assert.equal(container.hasAttribute('data-dcu-scrollbar-dragging'), true)
  assert.equal(h.active.timeouts.filter(record => record.delay === 1000).length, 0)

  container.remove()
  h.triggerMutation([{ type: 'childList', target: h.document.body, addedNodes: [], removedNodes: [container] }])
  assert.equal(container.hasAttribute('data-dcu-scrollbar-hover'), false)
  assert.equal(container.hasAttribute('data-dcu-scrollbar-dragging'), false)
  assert.equal(h.active.timeouts.filter(record => record.delay === 1000).length, 0)

  h.document.body.append(container)
  assert.equal(container.hasAttribute('data-dcu-scrollbar-hover'), false)
  assert.equal(container.hasAttribute('data-dcu-scrollbar-dragging'), false)
  container.dispatchEvent(new h.window.MouseEvent('mousemove', { bubbles: true, clientX: 0, clientY: 0 }))
  h.flushAnimationFrames()
  assert.equal(container.hasAttribute('data-dcu-scrollbar-hover'), false)
  assert.equal(container.hasAttribute('data-dcu-scrollbar-dragging'), false)
  dispose()
  h.assertNoLeaks()
})

test('scrollbar-autohide：无关 mutation 保留连接中 hover/dragging，mouseup/pointerleave 正常收尾', t => {
  const h = harness(t)
  const dispose = installScrollbarAutohide()
  const container = hoverDragContainer(h)
  assert.equal(container.hasAttribute('data-dcu-scrollbar-hover'), true)
  assert.equal(container.hasAttribute('data-dcu-scrollbar-dragging'), true)

  h.triggerMutation([{ type: 'childList', target: h.document.body, addedNodes: [], removedNodes: [] }])
  assert.equal(container.hasAttribute('data-dcu-scrollbar-hover'), true)
  assert.equal(container.hasAttribute('data-dcu-scrollbar-dragging'), true)

  h.window.dispatchEvent(new h.window.MouseEvent('mouseup'))
  assert.equal(container.hasAttribute('data-dcu-scrollbar-dragging'), false)
  assert.equal(container.hasAttribute('data-dcu-scrollbar-hover'), true)

  container.dispatchEvent(new h.window.Event('pointerleave'))
  assert.equal(container.hasAttribute('data-dcu-scrollbar-hover'), false)
  dispose()
  h.assertNoLeaks()
})

test('scrollbar-autohide：未 scroll 的 hover/dragging 直接 dispose 也清属性', t => {
  const h = harness(t)
  const dispose = installScrollbarAutohide()
  const container = hoverDragContainer(h)
  assert.equal(container.hasAttribute('data-dcu-scrollbar-hover'), true)
  assert.equal(container.hasAttribute('data-dcu-scrollbar-dragging'), true)
  assert.equal(h.active.timeouts.filter(record => record.delay === 1000).length, 0)

  dispose()
  assert.equal(container.hasAttribute('data-dcu-scrollbar-hover'), false)
  assert.equal(container.hasAttribute('data-dcu-scrollbar-dragging'), false)
  h.assertNoLeaks()
})

test('scrollbar-autohide：create 中途失败清理 listener/observer/根属性并可重装', t => {
  const h = harness(t)
  h.document.documentElement.setAttribute('data-dcu-scrollbar-autohide', 'host-value')
  const NativeMutationObserver = globalThis.MutationObserver
  globalThis.MutationObserver = class {
    observe() { throw new Error('observer install failed') }
    disconnect() {}
  }
  try {
    assert.throws(() => installScrollbarAutohide(), /observer install failed/)
  } finally {
    globalThis.MutationObserver = NativeMutationObserver
  }

  assert.equal(h.document.documentElement.getAttribute('data-dcu-scrollbar-autohide'), 'host-value')
  assert.equal(listenerCount(h), 0)
  assert.equal(observerCount(h), 0)
  h.assertNoLeaks()

  const dispose = installScrollbarAutohide()
  assert.equal(h.document.documentElement.getAttribute('data-dcu-scrollbar-autohide'), '')
  dispose()
  assert.equal(h.document.documentElement.getAttribute('data-dcu-scrollbar-autohide'), 'host-value')
  h.assertNoLeaks()
})

test('scrollbar-autohide：teardown 异常仍恢复根属性并清空 registry', t => {
  const h = harness(t)
  h.document.documentElement.setAttribute('data-dcu-scrollbar-autohide', 'host-value')
  const dispose = installScrollbarAutohide()
  const container = scrollContainer(h)
  const nativeRemoveAttribute = container.removeAttribute.bind(container)
  container.removeAttribute = name => {
    if (name === 'data-dcu-scrollbar-active') throw new Error('removeAttribute failed')
    nativeRemoveAttribute(name)
  }

  assert.throws(() => dispose(), error => error instanceof AggregateError
    && error.errors.some(item => item instanceof Error && item.message === 'removeAttribute failed'))
  assert.equal(h.document.documentElement.getAttribute('data-dcu-scrollbar-autohide'), 'host-value')
  h.assertNoLeaks()

  container.removeAttribute = nativeRemoveAttribute
  container.remove()
  const reinstall = installScrollbarAutohide()
  assert.equal(h.document.documentElement.getAttribute('data-dcu-scrollbar-autohide'), '')
  reinstall()
  assert.equal(h.document.documentElement.getAttribute('data-dcu-scrollbar-autohide'), 'host-value')
  h.assertNoLeaks()
})

test('scrollbar-autohide：10 次 install/dispose 无残留', t => {
  const h = harness(t)
  h.cycle(() => installScrollbarAutohide(), 10)
})

// ── 3.4-4a-1b（2026-12-08）：静息可见契约的运行时侧回归 ─────────────────────────
// 背景见 tests/scrollbar-idle-visible.assert.ts：静息态由 transparent 改为「常显 10%」
// （ZCode 4.2.0 口径）。那支断言锁 CSS 源码，这里锁**运行时行为**——
// 状态机在滚动→停歇的整个周期里只允许在 active/hover/dragging 三档间切换，
// 绝不许把一个「让滚动条消失」的属性留在元素上。
test('scrollbar-autohide：滚动→停歇完整周期内 active 必然清除', async t => {
  const h = harness(t)
  const dispose = installScrollbarAutohide()
  const container = scrollContainer(h)

  assert.equal(container.hasAttribute('data-dcu-scrollbar-active'), true)
  assert.equal(h.active.timeouts.filter(record => record.delay === 1000).length, 1)

  // 跑完那枚 1s idle 计时器：deactivate 必须把属性摘掉，css 才回落到常显档。
  h.advanceTimers(1000)
  assert.equal(
    container.hasAttribute('data-dcu-scrollbar-active'),
    false,
    '停歇 1s 后 active 必须消失——否则滚动条永远停在提亮档，与「静息常显 10%」的契约不符',
  )
  // 关键：1s 之后不许残留任何让它消失的标记；三档全无 = 走静息常显。
  for (const attr of ['data-dcu-scrollbar-hover', 'data-dcu-scrollbar-dragging']) {
    assert.equal(container.hasAttribute(attr), false, `停歇后不得残留 ${attr}`)
  }
  dispose()
  h.assertNoLeaks()
})

test('scrollbar-autohide：常显语义下连续滚动只在 active 档内往复，不产生透明档', async t => {
  const h = harness(t)
  const dispose = installScrollbarAutohide()
  const container = scrollContainer(h)

  // 连续三次滚动：每次都重置 1s 计时器，属性始终 active。
  for (let i = 0; i < 3; i += 1) {
    container.dispatchEvent(new h.window.Event('scroll'))
    assert.equal(container.hasAttribute('data-dcu-scrollbar-active'), true)
    assert.equal(h.active.timeouts.filter(record => record.delay === 1000).length, 1, '每次滚动只允许一枚待触发的 idle 计时器（旧计时器必须被清）')
  }
  h.advanceTimers(1000)
  assert.equal(container.hasAttribute('data-dcu-scrollbar-active'), false)
  dispose()
  h.assertNoLeaks()
})
