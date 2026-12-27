/**
 * 3.4-3 客户端迟到回调回归。
 *
 * 非 React 模块使用全局 assertNoLeaks；React 场景记录 mount 后 baseline，
 * 只断言模块新增资源归零，并显式验证模块在 baseline 中登记的 timer/rAF/listener 已释放。
 */
import assert from 'node:assert/strict'
import { createRequire, registerHooks } from 'node:module'
import test from 'node:test'
import { createElement } from 'react'
import { JSDOM } from 'jsdom'
import { createLifecycleHarness } from './helpers/lifecycle-harness.mjs'
import { observeConversationHeader } from '../src/client/conversation-header.ts'
import { observeOfficialTurnNavigators } from '../src/client/official-turn-navigator.ts'
import { observeHostAnchors } from '../src/client/host-anchor-contract.ts'
import { observeSlimSidebar } from '../src/client/sidebar-width.ts'
import { useArchiveConfirm } from '../src/client/archive-confirm.ts'

registerHooks({
  load(url, context, nextLoad) {
    if (url.endsWith('.css')) {
      return { format: 'module', source: 'export default new Proxy({}, { get: (_target, key) => String(key) })', shortCircuit: true }
    }
    return nextLoad(url, context)
  },
})
const { ChannelBrowser } = await import('../src/client/ChannelBrowser.tsx')
const { CodexSidebar } = await import('../src/client/CodexSidebar.tsx')

const { createRoot } = createRequire(import.meta.url)('react-dom/client')
const { flushSync } = createRequire(import.meta.url)('react-dom')
const translate = key => key

function createDom(html = '<!doctype html><html><head></head><body></body></html>') {
  const dom = new JSDOM(html, { pretendToBeVisual: true })
  // 预初始化 JSDOM 选择器引擎，避免其惰性 Window 监听器被夹具记成模块泄漏。
  dom.window.document.querySelector('body')
  return dom
}

function harness(t, html) {
  return createLifecycleHarness(t, { createDom: () => createDom(html) })
}

function deferred() {
  let resolve
  let reject
  const promise = new Promise((res, rej) => { resolve = res; reject = rej })
  return { promise, resolve, reject }
}

function channelResponse(groups = []) {
  return { ok: true, json: async () => ({ groups }) }
}

async function settlePromiseChain() {
  for (let index = 0; index < 16; index += 1) await Promise.resolve()
  await new Promise(resolve => setImmediate(resolve))
  for (let index = 0; index < 4; index += 1) await Promise.resolve()
}

function stubMatchMedia(window, matches = false) {
  window.matchMedia = () => ({ matches, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })
}

function activeSnapshot(h) {
  return {
    listeners: new Set(h.active.listeners),
    mutationObservers: new Set(h.active.mutationObservers),
    resizeObservers: new Set(h.active.resizeObservers),
    timeouts: new Set(h.active.timeouts),
    intervals: new Set(h.active.intervals),
    animationFrames: new Set(h.active.animationFrames),
    microtasks: new Set(h.active.microtasks),
  }
}

function assertNoNewActive(h, baseline, label) {
  const current = activeSnapshot(h)
  for (const kind of Object.keys(baseline)) {
    const added = [...current[kind]].filter(record => !baseline[kind].has(record))
    assert.equal(added.length, 0, `${label}: 新增未释放的 ${kind}（${added.length}）`)
  }
}

function assertRecordInactive(h, kind, record, label) {
  assert.equal(h.active[kind].includes(record), false, `${label}: ${kind} 仍活动`)
}

function assertRecordsInactive(h, kind, records, label) {
  for (const record of records) assertRecordInactive(h, kind, record, label)
}

async function renderRoot(container, element) {
  const root = createRoot(container)
  flushSync(() => { root.render(element) })
  return root
}

test('conversation-header：dispose 后注入已排队 tab click rAF，不重建 slider', t => {
  const h = harness(t, '<header><div role="tablist"><button role="tab" aria-selected="true">对话</button></div></header>')
  const stop = observeConversationHeader(h.document)
  h.flushAnimationFrames()
  const tab = h.document.querySelector('[role="tab"]')
  tab.click()
  assert.equal(h.active.animationFrames.length, 1)
  stop()
  h.injectLateCallbacks()
  assert.equal(h.document.querySelector('[data-dcu-tab-slider]'), null)
  h.assertNoLeaks()
})

test('conversation-header：10 次 install/dispose 无残留', t => {
  const h = harness(t, '<header><div role="tablist"><button role="tab" aria-selected="true">对话</button></div></header>')
  h.cycle(() => {
    const stop = observeConversationHeader(h.document)
    h.flushAnimationFrames()
    h.document.querySelector('[role="tab"]').click()
    return stop
  }, 10)
})

test('official-turn-navigator：dispose 后注入 400ms motion timeout，不重新打标', async t => {
  const h = harness(t, '<body><nav style="--turn-natural-height:72px"><button aria-label="跳转到第 1 轮"></button></nav></body>')
  h.document.body.setAttribute('data-dcu-sidebar-motion', 'collapse')
  const stop = observeOfficialTurnNavigators(h.document, async () => new Response(JSON.stringify({ capabilities: { officialTurnNavigator: false } })))
  h.flushAnimationFrames()
  assert.equal(h.active.timeouts.filter(record => record.delay === 400).length, 1)
  stop()
  h.injectLateCallbacks()
  h.flushAnimationFrames()
  await Promise.resolve()
  h.flushMicrotasks()
  assert.equal(h.document.querySelector('nav')?.hasAttribute('data-dcu-official-turn-navigator'), false)
  h.assertNoLeaks()
})

test('host-anchor-contract：dispose 后注入排队 rAF，不执行锚点告警', t => {
  const h = harness(t, '<body></body>')
  const warnings = []
  t.mock.method(console, 'warn', (...args) => { warnings.push(args) })
  const stop = observeHostAnchors(h.document.body)
  const scope = h.document.createElement('div')
  scope.dataset.phase = 'hero'
  h.document.body.append(scope)
  h.triggerMutation([{ type: 'childList', target: h.document.body, addedNodes: [scope], removedNodes: [] }])
  assert.equal(h.active.animationFrames.length, 1)
  stop()
  h.injectLateCallbacks()
  assert.equal(warnings.length, 0)
  h.assertNoLeaks()
})

test('host-anchor-contract：dispose 后注入 16ms fallback timeout，不执行锚点告警', t => {
  const h = harness(t, '<body></body>')
  const warnings = []
  t.mock.method(console, 'warn', (...args) => { warnings.push(args) })
  const stop = observeHostAnchors(h.document.body)
  const previousFrame = globalThis.requestAnimationFrame
  globalThis.requestAnimationFrame = undefined
  try {
    const scope = h.document.createElement('div')
    scope.dataset.phase = 'hero'
    h.document.body.append(scope)
    h.triggerMutation([{ type: 'childList', target: h.document.body, addedNodes: [scope], removedNodes: [] }])
    assert.equal(h.active.timeouts.filter(record => record.delay === 16).length, 1)
    stop()
    h.injectLateCallbacks()
    assert.equal(warnings.length, 0)
    h.assertNoLeaks()
  } finally {
    globalThis.requestAnimationFrame = previousFrame
  }
})

test('host-anchor-contract：10 次 install/dispose 无 observer/rAF/timeout 残留', t => {
  const h = harness(t, '<body></body>')
  const warnings = []
  t.mock.method(console, 'warn', (...args) => { warnings.push(args) })
  const identities = []
  /*
   * 阶段 6.3 起这里注册 **2 个**观察器：一个盯 root 的 childList，另一个专门盯
   * documentElement 上的 data-dcu-sidebar-motion（动画落定要补跑一次，见 host-anchor-contract.ts）。
   * 断言从「新增 1 个」改成「新增 2 个」，两个都必须互不相同、且 stop 后都被摘掉——
   * 只数总数会放过「新的那个忘了 disconnect」。
   */
  const OBSERVERS_PER_INSTALL = 2
  for (let index = 0; index < 10; index += 1) {
    const before = h.active.mutationObservers.length
    const stop = observeHostAnchors(h.document.body)
    assert.equal(h.active.mutationObservers.length, before + OBSERVERS_PER_INSTALL)
    for (let offset = 0; offset < OBSERVERS_PER_INSTALL; offset += 1) {
      const observer = h.active.mutationObservers[before + offset]
      assert.ok(observer, `第 ${offset + 1} 个观察器应已注册`)
      assert.equal(identities.includes(observer), false, '每次 install 必须新建观察器，不能复用上一次的')
      identities.push(observer)
    }
    stop()
    assert.equal(h.active.mutationObservers.length, before, 'stop 必须把两个观察器都摘掉')
    assert.equal(h.active.animationFrames.length, 0)
    assert.equal(h.active.timeouts.length, 0)
  }
  assert.equal(warnings.length, 0)
  h.assertNoLeaks()
})

test('sidebar-width：dispose 恢复原始 transition，迟到第二帧不写回', t => {
  const h = harness(t, '<body><div id="frame" style="grid-template-columns:280px minmax(0px, 1fr) 0px;transition:width 200ms"><div data-side="sidebar" class="handle" style="left:280px;transition:left 200ms"></div></div></body>')
  const frame = h.document.getElementById('frame')
  const handle = frame.querySelector('[data-side="sidebar"]')
  const originalFrameTransition = frame.style.transition
  const originalHandleTransition = handle.style.transition
  const stop = observeSlimSidebar()
  assert.equal(frame.style.transition, 'none')
  assert.equal(handle.style.transition, 'none')
  h.flushAnimationFrames()
  assert.equal(h.active.animationFrames.length, 1)
  stop()
  assert.equal(frame.style.transition, originalFrameTransition)
  assert.equal(handle.style.transition, originalHandleTransition)
  const grid = frame.style.gridTemplateColumns
  const frameTransition = frame.style.transition
  const handleTransition = handle.style.transition
  h.injectLateCallbacks()
  assert.equal(frame.style.gridTemplateColumns, grid)
  assert.equal(frame.style.transition, frameTransition)
  assert.equal(handle.style.transition, handleTransition)
  h.assertNoLeaks()
})

test('archive-confirm：pending 打开/关闭切换后 mounted 仍有效', async t => {
  const h = harness(t)
  stubMatchMedia(h.window)
  const container = h.document.createElement('div')
  h.document.body.append(container)
  let api
  function Probe() { api = useArchiveConfirm(translate); return api.dialog }
  const root = await renderRoot(container, createElement(Probe))
  let keydownListener
  try {
    flushSync(() => { api.request('one', '任务一', () => {}) })
    keydownListener = h.active.listeners.find(record => record.target === h.window && record.type === 'keydown' && record.capture && record.listener?.name === 'onKeyDown')
    assert.ok(keydownListener)
    assert.ok(h.document.querySelector('.dcu-archive-dialog'))
    flushSync(() => { h.document.querySelector('.dcu-archive-btn').click() })
    flushSync(() => { h.advanceTimers(100) })
    assert.equal(h.document.querySelector('.dcu-archive-dialog'), null)
    assertRecordInactive(h, 'listeners', keydownListener, 'archive-confirm pending close')
    flushSync(() => { api.request('two', '任务二', () => {}) })
    keydownListener = h.active.listeners.find(record => record.target === h.window && record.type === 'keydown' && record.capture && record.listener?.name === 'onKeyDown')
    assert.ok(keydownListener)
    assert.ok(h.document.querySelector('.dcu-archive-dialog'))
    flushSync(() => { h.document.querySelector('.dcu-archive-btn').click() })
    flushSync(() => { h.advanceTimers(100) })
    assert.equal(h.document.querySelector('.dcu-archive-dialog'), null)
  } finally {
    flushSync(() => { root.unmount() })
    if (keydownListener !== undefined) assertRecordInactive(h, 'listeners', keydownListener, 'archive-confirm unmount')
    container.remove()
  }
})

test('archive-confirm：unmount 清除 100ms timer，迟到 finish 不恢复焦点', async t => {
  const h = harness(t)
  stubMatchMedia(h.window)
  const container = h.document.createElement('div')
  const trigger = h.document.createElement('button')
  h.document.body.append(trigger, container)
  trigger.focus()
  let api
  function Probe() { api = useArchiveConfirm(translate); return api.dialog }
  const root = await renderRoot(container, createElement(Probe))
  try {
    flushSync(() => { api.request('one', '任务一', () => {}) })
    h.advanceTimers(0)
    const baseline = activeSnapshot(h)
    const keydownListener = h.active.listeners.find(record => record.target === h.window && record.type === 'keydown' && record.capture && record.listener?.name === 'onKeyDown')
    assert.ok(keydownListener)
    flushSync(() => { h.document.querySelector('.dcu-archive-btn').click() })
    const timer = h.active.timeouts.find(record => record.delay === 100)
    assert.ok(timer)
    flushSync(() => { root.unmount() })
    assertRecordInactive(h, 'timeouts', timer, 'archive-confirm')
    assertRecordInactive(h, 'listeners', keydownListener, 'archive-confirm')
    h.injectLateCallbacks()
    assert.notEqual(h.document.activeElement, trigger)
    assertNoNewActive(h, baseline, 'archive-confirm')
  } finally {
    flushSync(() => { root.unmount() })
    container.remove()
    trigger.remove()
  }
})

test('ChannelBrowser：unmount 后迟到 resolve 收尾不改 DOM', async t => {
  const h = harness(t)
  Object.defineProperty(h.document, 'visibilityState', { configurable: true, value: 'visible' })
  const request = deferred()
  t.mock.method(globalThis, 'fetch', async () => request.promise)
  const container = h.document.createElement('div')
  h.document.body.append(container)
  const sessions = { byId: {} }
  const root = await renderRoot(container, createElement(ChannelBrowser, {
    openSession() {}, archiveSession: async () => {}, deleteSession: async () => {}, forkSession: async () => {}, renameSession: async () => {},
    useSessions: selector => selector(sessions), t: translate,
  }))
  const baseline = activeSnapshot(h)
  const timeout = h.active.timeouts.find(record => record.delay === 8_000)
  const interval = h.active.intervals.find(record => record.delay === 4_000)
  const listener = h.active.listeners.find(record => record.target === h.document && record.type === 'visibilitychange')
  assert.ok(timeout)
  assert.ok(interval)
  assert.ok(listener)
  try {
    flushSync(() => { root.unmount() })
    assertRecordInactive(h, 'timeouts', timeout, 'ChannelBrowser')
    assertRecordInactive(h, 'intervals', interval, 'ChannelBrowser')
    assertRecordInactive(h, 'listeners', listener, 'ChannelBrowser')
    h.injectLateCallbacks()
    request.resolve(channelResponse([{ id: 'late', label: '迟到分组', sessions: [] }]))
    await settlePromiseChain()
    assert.equal(container.innerHTML, '')
    assertNoNewActive(h, baseline, 'ChannelBrowser late resolve')
  } finally {
    request.resolve(channelResponse())
    await settlePromiseChain()
    flushSync(() => { root.unmount() })
    container.remove()
  }
})

test('ChannelBrowser：unmount 后迟到 reject 收尾不改 DOM', async t => {
  const h = harness(t)
  Object.defineProperty(h.document, 'visibilityState', { configurable: true, value: 'visible' })
  const request = deferred()
  t.mock.method(globalThis, 'fetch', async () => request.promise)
  const container = h.document.createElement('div')
  h.document.body.append(container)
  const sessions = { byId: {} }
  const root = await renderRoot(container, createElement(ChannelBrowser, {
    openSession() {}, archiveSession: async () => {}, deleteSession: async () => {}, forkSession: async () => {}, renameSession: async () => {},
    useSessions: selector => selector(sessions), t: translate,
  }))
  const baseline = activeSnapshot(h)
  try {
    flushSync(() => { root.unmount() })
    h.injectLateCallbacks()
    request.reject(new Error('late channel failure'))
    await settlePromiseChain()
    assert.equal(container.innerHTML, '')
    assertNoNewActive(h, baseline, 'ChannelBrowser late reject')
  } finally {
    request.reject(new Error('cleanup'))
    await settlePromiseChain()
    flushSync(() => { root.unmount() })
    container.remove()
  }
})

test('ChannelBrowser：旧 effect finally 迟到时不清除新 effect timeout 或改写 DOM', async t => {
  const h = harness(t)
  Object.defineProperty(h.document, 'visibilityState', { configurable: true, value: 'visible' })
  const requests = [deferred(), deferred()]
  let call = 0
  t.mock.method(globalThis, 'fetch', async () => requests[call++].promise)
  const container = h.document.createElement('div')
  h.document.body.append(container)
  const sessions = { byId: {} }
  const props = {
    openSession() {}, archiveSession: async () => {}, deleteSession: async () => {}, forkSession: async () => {}, renameSession: async () => {},
    useSessions: selector => selector(sessions),
  }
  const originalClearTimeout = h.window.clearTimeout
  const clearTimeoutCalls = []
  h.window.clearTimeout = id => {
    clearTimeoutCalls.push(id)
    return originalClearTimeout(id)
  }
  const root = await renderRoot(container, createElement(ChannelBrowser, { ...props, t: translate }))
  const oldTimeout = h.active.timeouts.find(record => record.delay === 8_000)
  assert.ok(oldTimeout)
  try {
    flushSync(() => { root.render(createElement(ChannelBrowser, { ...props, t: key => `en:${key}` })) })
    clearTimeoutCalls.length = 0
    const baseline = activeSnapshot(h)
    const newTimeout = h.active.timeouts.find(record => record.delay === 8_000)
    assert.ok(newTimeout)
    assert.notEqual(newTimeout, oldTimeout)
    assertRecordInactive(h, 'timeouts', oldTimeout, 'ChannelBrowser old effect')
    const htmlBeforeOldResponse = container.innerHTML
    requests[0].resolve(channelResponse([{ id: 'old', label: '旧分组', sessions: [{ sessionId: 'im:old', title: '旧会话', running: false }] }]))
    await settlePromiseChain()
    assert.equal(clearTimeoutCalls.includes(oldTimeout.id), false, '旧请求 finally 不得调用 clearTimeout(旧 timeout ID)')
    assert.equal(h.active.timeouts.includes(newTimeout), true, '旧请求 finally 不得清除新 effect timeout')
    assert.equal(container.innerHTML, htmlBeforeOldResponse, '旧 effect 迟到响应不得改写 DOM')
    assertNoNewActive(h, baseline, 'ChannelBrowser old finally')
    requests[1].resolve(channelResponse([{ id: 'new', label: '新分组', sessions: [{ sessionId: 'im:new', title: '新会话', running: false }] }]))
    await settlePromiseChain()
    assert.match(container.textContent, /新会话/)
    flushSync(() => { root.unmount() })
    assertRecordInactive(h, 'timeouts', newTimeout, 'ChannelBrowser new effect')
  } finally {
    h.window.clearTimeout = originalClearTimeout
    for (const request of requests) request.resolve(channelResponse())
    await settlePromiseChain()
    flushSync(() => { root.unmount() })
    container.remove()
  }
})

test('archive-confirm：10 次 mount/unmount 清除退场 timer', async t => {
  const h = harness(t)
  stubMatchMedia(h.window)
  const container = h.document.createElement('div')
  h.document.body.append(container)
  try {
    for (let index = 0; index < 10; index += 1) {
      let api
      function Probe() { api = useArchiveConfirm(translate); return api.dialog }
      const root = await renderRoot(container, createElement(Probe))
      flushSync(() => { api.request('one', '任务一', () => {}) })
      h.advanceTimers(0)
      const baseline = activeSnapshot(h)
      const keydownListener = h.active.listeners.find(record => record.target === h.window && record.type === 'keydown' && record.capture && record.listener?.name === 'onKeyDown')
      assert.ok(keydownListener)
      flushSync(() => { h.document.querySelector('.dcu-archive-btn').click() })
      const timer = h.active.timeouts.find(record => record.delay === 100)
      assert.ok(timer)
      flushSync(() => { root.unmount() })
      assertRecordInactive(h, 'timeouts', timer, 'archive-confirm')
      assertRecordInactive(h, 'listeners', keydownListener, 'archive-confirm')
      assertNoNewActive(h, baseline, `archive-confirm cycle ${index + 1}`)
    }
  } finally {
    container.remove()
  }
})

test('ChannelBrowser：两个实例 cleanup 互不取消且请求收尾后再断言', async t => {
  const h = harness(t)
  Object.defineProperty(h.document, 'visibilityState', { configurable: true, value: 'visible' })
  const requests = [deferred(), deferred()]
  let call = 0
  t.mock.method(globalThis, 'fetch', async () => requests[call++].promise)
  const containers = [h.document.createElement('div'), h.document.createElement('div')]
  h.document.body.append(...containers)
  const sessions = { byId: {} }
  const roots = []
  try {
    for (const container of containers) {
      roots.push(await renderRoot(container, createElement(ChannelBrowser, {
        openSession() {}, archiveSession: async () => {}, deleteSession: async () => {}, forkSession: async () => {}, renameSession: async () => {},
        useSessions: selector => selector(sessions), t: translate,
      })))
    }
    const baseline = activeSnapshot(h)
    const timeouts = h.active.timeouts.filter(record => record.delay === 8_000)
    const intervals = h.active.intervals.filter(record => record.delay === 4_000)
    const listeners = h.active.listeners.filter(record => record.target === h.document && record.type === 'visibilitychange')
    assert.equal(timeouts.length, 2)
    assert.equal(intervals.length, 2)
    assert.equal(listeners.length, 2)
    flushSync(() => { roots[0].unmount() })
    assertRecordInactive(h, 'timeouts', timeouts[0], 'ChannelBrowser first')
    assertRecordInactive(h, 'intervals', intervals[0], 'ChannelBrowser first')
    assertRecordInactive(h, 'listeners', listeners[0], 'ChannelBrowser first')
    requests[0].resolve(channelResponse([{ id: 'first', label: '第一组', sessions: [{ sessionId: 'im:first', title: '第一会话', running: false }] }]))
    await settlePromiseChain()
    assert.equal(containers[0].innerHTML, '')
    assert.equal(h.active.timeouts.includes(timeouts[1]), true)
    assert.equal(h.active.intervals.includes(intervals[1]), true)
    assert.equal(h.active.listeners.includes(listeners[1]), true)
    flushSync(() => { roots[1].unmount() })
    assertRecordInactive(h, 'timeouts', timeouts[1], 'ChannelBrowser second')
    assertRecordInactive(h, 'intervals', intervals[1], 'ChannelBrowser second')
    assertRecordInactive(h, 'listeners', listeners[1], 'ChannelBrowser second')
    requests[1].reject(new Error('late second channel failure'))
    await settlePromiseChain()
    h.injectLateCallbacks()
    assert.equal(containers[1].innerHTML, '')
    assertNoNewActive(h, baseline, 'ChannelBrowser multi-owner')
  } finally {
    for (const request of requests) request.resolve(channelResponse())
    await settlePromiseChain()
    for (const root of roots) flushSync(() => { root.unmount() })
    for (const container of containers) container.remove()
  }
})

test('CodexSidebar：拖拽 collapse 双 rAF 在 unmount 后不 toggle', async t => {
  const h = harness(t)
  stubMatchMedia(h.window)
  const frame = h.document.createElement('div')
  frame.style.gridTemplateColumns = '280px minmax(0px, 1fr) 0px'
  const handle = h.document.createElement('div')
  handle.className = 'handle'
  handle.dataset.side = 'sidebar'
  frame.append(handle)
  h.document.body.append(frame)
  const container = h.document.createElement('div')
  h.document.body.append(container)
  const sessions = { ids: [], byId: {} }
  const workspaces = { items: [], archivedSessionIds: [] }
  let toggles = 0
  const root = await renderRoot(container, createElement(CodexSidebar, {
    width: 280, collapsed: false, renderSlot: () => null, t: translate,
    useSessions: selector => selector(sessions), useWorkspaces: selector => selector(workspaces),
    openSession() {}, startSession() {}, toggleSidebar: () => { toggles += 1 },
    archiveSession: async () => {}, deleteSession: async () => {}, forkSession: async () => {}, renameSession: async () => {}, openPath() {},
  }))
  const baseline = activeSnapshot(h)
  const pointerListeners = h.active.listeners
    .filter(record => record.target === h.window && ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'].includes(record.type))
  assert.equal(pointerListeners.length, 4)
  try {
    const down = new h.window.MouseEvent('pointerdown', { bubbles: true })
    Object.defineProperties(down, { pointerId: { value: 1 }, clientX: { value: 300 } })
    handle.dispatchEvent(down)
    const up = new h.window.MouseEvent('pointerup', { bubbles: true })
    Object.defineProperties(up, { pointerId: { value: 1 }, clientX: { value: 0 } })
    h.window.dispatchEvent(up)
    h.flushAnimationFrames()
    assert.equal(h.active.animationFrames.length, 1)
    flushSync(() => { root.unmount() })
    assertRecordsInactive(h, 'listeners', pointerListeners, 'CodexSidebar')
    h.injectLateCallbacks()
    assert.equal(toggles, 0)
    assertNoNewActive(h, baseline, 'CodexSidebar')
  } finally {
    flushSync(() => { root.unmount() })
    // React 19：unmount 的被动卸载效果由 scheduler 的 setImmediate 任务冲刷（react-dom 该回调读
    // window.event）。等它跑完再让 t.after 拆掉全局 window，否则会以 uncaughtException 形式在
    // 测试结束后报 ReferenceError: window is not defined。
    await new Promise(resolve => setImmediate(resolve))
    container.remove()
    frame.remove()
  }
})
