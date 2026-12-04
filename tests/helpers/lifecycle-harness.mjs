/**
 * 3.4-0 生命周期测试夹具。
 *
 * 契约：
 * - 完整安装并恢复 JSDOM DOM 全局（含 AbortController/AbortSignal）；bare/window 的 timer/rAF/observer 使用同一实现；
 * - 只 patch JSDOM EventTarget，不 patch Node EventTarget；
 * - listener 记录 capture 匹配、once 自动失效与 AbortSignal 失效；
 * - fake clock 同时控制 Date.now、timer 与 rAF timestamp；
 * - 记录显式 queueMicrotask；不拦截原生 Promise 的微任务调度；
 * - 同一时刻只允许一个活动夹具，t.after/失败路径自动恢复。
 */
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'

let activeHarness = null
let sequence = 0

const GLOBAL_KEYS = [
  'window', 'document', 'navigator',
  'Node', 'Element', 'Document', 'DocumentFragment',
  'HTMLElement', 'HTMLButtonElement', 'HTMLInputElement', 'HTMLTextAreaElement',
  'SVGElement', 'SVGSVGElement', 'Event', 'CustomEvent', 'MouseEvent', 'FocusEvent', 'KeyboardEvent',
  'AbortController', 'AbortSignal',
  'getComputedStyle', 'MutationObserver', 'ResizeObserver',
  'requestAnimationFrame', 'cancelAnimationFrame',
  'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'queueMicrotask', 'Date',
]

const WINDOW_KEYS = [
  'MutationObserver', 'ResizeObserver',
  'requestAnimationFrame', 'cancelAnimationFrame',
  'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'queueMicrotask', 'Date',
]

function defineValue(target, key, value) {
  Object.defineProperty(target, key, { configurable: true, writable: true, enumerable: true, value })
}

function restoreDescriptor(target, key, descriptor) {
  if (descriptor === undefined) delete target[key]
  else Object.defineProperty(target, key, descriptor)
}

function normalizeListenerOptions(options) {
  if (typeof options === 'boolean') return { capture: options, once: false, passive: false, signal: undefined }
  return {
    capture: options?.capture === true,
    once: options?.once === true,
    passive: options?.passive === true,
    signal: options?.signal,
  }
}

export function createLifecycleHarness(t, options = {}) {
  if (activeHarness !== null) throw new Error('生命周期夹具禁止并发：已有活动夹具未恢复')
  const token = {}
  let dom
  try {
    const createDom = options.createDom ?? (() => new JSDOM(options.html ?? '<!doctype html><html><head></head><body></body></html>', {
      pretendToBeVisual: true,
      ...options.jsdomOptions,
    }))
    dom = options.dom ?? createDom()
    if (dom?.window?.EventTarget?.prototype === undefined) throw new Error('生命周期夹具需要有效的 JSDOM window')
  } catch (error) {
    if (activeHarness === token) activeHarness = null
    throw error
  }
  const { window } = dom
  const savedGlobals = new Map()
  const savedWindow = new Map()
  const savedEventTarget = new Map()
  const nativeDate = window.Date
  const nativeAdd = window.EventTarget.prototype.addEventListener
  const nativeRemove = window.EventTarget.prototype.removeEventListener
  let now = options.startTime ?? 0
  let restored = false
  let restoring = false
  let nextTimerId = 1
  let nextFrameId = 1
  let nextMicrotaskId = 1
  const timerQueue = []
  const frameQueue = []
  const microtaskQueue = []
  const records = {
    listeners: [],
    mutationObservers: [],
    resizeObservers: [],
    timeouts: [],
    intervals: [],
    animationFrames: [],
    microtasks: [],
  }

  class FakeDate extends nativeDate {
    constructor(...args) {
      if (args.length === 0) super(now)
      else super(...args)
    }
    static now() { return now }
  }

  class MockMutationObserver {
    constructor(callback) {
      this.callback = callback
      this.targets = []
      this.disconnected = false
      this.disconnectCount = 0
      records.mutationObservers.push(this)
    }
    observe(target, observerOptions) {
      this.disconnected = false
      this.targets.push({ target, options: observerOptions })
    }
    disconnect() {
      this.disconnected = true
      this.disconnectCount += 1
      this.targets = []
    }
    takeRecords() { return [] }
  }

  class MockResizeObserver {
    constructor(callback) {
      this.callback = callback
      this.targets = []
      this.disconnected = false
      this.disconnectCount = 0
      records.resizeObservers.push(this)
    }
    observe(target, observerOptions) {
      this.disconnected = false
      this.targets.push({ target, options: observerOptions })
    }
    unobserve(target) {
      this.targets = this.targets.filter(item => item.target !== target)
    }
    disconnect() {
      this.disconnected = true
      this.disconnectCount += 1
      this.targets = []
    }
  }

  function scheduleTimer(kind, callback, delay, args) {
    assert.equal(typeof callback, 'function', `${kind} callback 必须是函数`)
    const id = nextTimerId++
    const normalizedDelay = kind === 'interval' ? Math.max(1, Number(delay) || 0) : Math.max(0, Number(delay) || 0)
    const record = {
      id,
      kind,
      callback,
      args,
      delay: normalizedDelay,
      due: now + normalizedDelay,
      cleared: false,
      fired: false,
    }
    ;(kind === 'interval' ? records.intervals : records.timeouts).push(record)
    timerQueue.push(record)
    return id
  }

  function clearTimer(id) {
    for (const record of [...records.timeouts, ...records.intervals]) {
      if (record.id === id) record.cleared = true
    }
  }

  function requestFrame(callback) {
    assert.equal(typeof callback, 'function', 'requestAnimationFrame callback 必须是函数')
    const id = nextFrameId++
    const record = { id, callback, cancelled: false, fired: false, timestamp: undefined }
    records.animationFrames.push(record)
    frameQueue.push(record)
    return id
  }

  function cancelFrame(id) {
    for (const record of records.animationFrames) {
      if (record.id === id) record.cancelled = true
    }
  }

  function queueMicrotask(callback) {
    assert.equal(typeof callback, 'function', 'queueMicrotask callback 必须是函数')
    const id = nextMicrotaskId++
    const record = { id, callback, flushed: false }
    records.microtasks.push(record)
    microtaskQueue.push(record)
  }

  function advanceTimers(ms) {
    assert.ok(Number.isFinite(ms) && ms >= 0, 'advanceTimers(ms) 需要非负有限数')
    const target = now + ms
    let guard = 0
    while (true) {
      const next = timerQueue
        .filter(record => !record.cleared && !record.fired && record.due <= target)
        .sort((a, b) => a.due - b.due || a.id - b.id)[0]
      if (next === undefined) break
      guard += 1
      assert.ok(guard < 10000, 'fake clock  timer 执行次数超过 10000，可能存在零延迟 interval')
      now = next.due
      if (next.kind === 'interval') next.due += next.delay
      else {
        next.fired = true
        next.cleared = true
      }
      next.callback(...next.args)
    }
    now = target
  }

  function flushAnimationFrames(step = 16) {
    assert.ok(Number.isFinite(step) && step >= 0, 'flushAnimationFrames(step) 需要非负有限数')
    const batch = frameQueue.splice(0)
    if (batch.length === 0) return
    now += step
    const timestamp = now
    for (const record of batch) {
      if (record.cancelled || record.fired) continue
      record.fired = true
      record.timestamp = timestamp
      record.callback(timestamp)
    }
  }

  function flushMicrotasks() {
    let guard = 0
    while (microtaskQueue.length > 0) {
      guard += 1
      assert.ok(guard < 10000, 'flushMicrotasks 执行次数超过 10000')
      const record = microtaskQueue.shift()
      if (record.flushed) continue
      record.flushed = true
      record.callback()
    }
  }

  function injectLateCallbacks() {
    for (const record of [...records.timeouts, ...records.intervals]) {
      if (!record.cleared || record.fired) continue
      record.injected = true
      record.callback(...record.args)
    }
    for (const record of records.animationFrames) {
      if (!record.cancelled || record.fired) continue
      record.injected = true
      record.callback(record.timestamp ?? now)
    }
  }

  function triggerMutation(mutationRecords, observer) {
    const targets = observer === undefined
      ? records.mutationObservers.filter(item => !item.disconnected)
      : [observer]
    for (const item of targets) item.callback(mutationRecords, item)
  }

  function triggerResize(entries, observer) {
    const targets = observer === undefined
      ? records.resizeObservers.filter(item => !item.disconnected)
      : [observer]
    for (const item of targets) item.callback(entries, item)
  }

  function assertNoLeaks() {
    const problems = []
    const activeListeners = records.listeners.filter(record => record.active)
    const activeMutations = records.mutationObservers.filter(record => !record.disconnected)
    const activeResizes = records.resizeObservers.filter(record => !record.disconnected)
    const activeTimeouts = records.timeouts.filter(record => !record.cleared && !record.fired)
    const activeIntervals = records.intervals.filter(record => !record.cleared && !record.fired)
    const activeFrames = records.animationFrames.filter(record => !record.cancelled && !record.fired)
    const activeMicrotasks = records.microtasks.filter(record => !record.flushed)
    if (activeListeners.length > 0) problems.push(`active listeners: ${activeListeners.length}`)
    if (activeMutations.length > 0) problems.push(`active MutationObserver: ${activeMutations.length}`)
    if (activeResizes.length > 0) problems.push(`active ResizeObserver: ${activeResizes.length}`)
    if (activeTimeouts.length > 0) problems.push(`pending timeout: ${activeTimeouts.length}`)
    if (activeIntervals.length > 0) problems.push(`pending interval: ${activeIntervals.length}`)
    if (activeFrames.length > 0) problems.push(`pending rAF: ${activeFrames.length}`)
    if (activeMicrotasks.length > 0) problems.push(`pending queueMicrotask: ${activeMicrotasks.length}`)
    assert.equal(problems.length, 0, `生命周期资源泄漏：\n${problems.join('\n')}`)
    return {
      listeners: 0,
      mutationObservers: 0,
      resizeObservers: 0,
      timeouts: 0,
      intervals: 0,
      animationFrames: 0,
      microtasks: 0,
    }
  }

  function restore() {
    if (restored) return
    restored = true
    restoring = true
    for (const [key, descriptor] of savedEventTarget) restoreDescriptor(window.EventTarget.prototype, key, descriptor)
    for (const [key, descriptor] of savedWindow) restoreDescriptor(window, key, descriptor)
    for (const [key, descriptor] of savedGlobals) restoreDescriptor(globalThis, key, descriptor)
    if (activeHarness === token) activeHarness = null
    try { dom.window.close() } catch { /* 已关闭时忽略 */ } finally { restoring = false }
  }

  activeHarness = token
  try {
    savedEventTarget.set('addEventListener', Object.getOwnPropertyDescriptor(window.EventTarget.prototype, 'addEventListener'))
    savedEventTarget.set('removeEventListener', Object.getOwnPropertyDescriptor(window.EventTarget.prototype, 'removeEventListener'))

    const patchedAdd = function addEventListener(type, listener, listenerOptions) {
      if (restoring) return nativeAdd.call(this, type, listener, listenerOptions)
      const normalized = normalizeListenerOptions(listenerOptions)
      if (listener === null || (typeof listener !== 'function' && typeof listener?.handleEvent !== 'function')) {
        return nativeAdd.call(this, type, listener, listenerOptions)
      }
      const duplicate = records.listeners.find(record => record.active
        && record.target === this
        && record.type === String(type)
        && record.listener === listener
        && record.capture === normalized.capture)
      if (duplicate !== undefined) return
      const record = {
        id: ++sequence,
        target: this,
        type: String(type),
        listener,
        options: listenerOptions,
        capture: normalized.capture,
        once: normalized.once,
        passive: normalized.passive,
        signal: normalized.signal,
        active: true,
      }
      let onAbort
      const deactivate = () => {
        if (!record.active) return
        record.active = false
        nativeRemove.call(record.target, record.type, wrapped, record.capture)
        if (record.signal !== undefined) nativeRemove.call(record.signal, 'abort', onAbort)
      }
      const wrapped = function wrappedListener(event) {
        if (!record.active) return
        if (record.once) deactivate()
        if (typeof record.listener === 'function') record.listener.call(this, event)
        else record.listener.handleEvent(event)
      }
      if (normalized.signal?.aborted === true) {
        record.active = false
        records.listeners.push(record)
        return
      }
      nativeAdd.call(this, type, wrapped, { capture: normalized.capture, passive: normalized.passive })
      record.wrapped = wrapped
      records.listeners.push(record)
      if (normalized.signal !== undefined) {
        onAbort = () => deactivate()
        record.onAbort = onAbort
        nativeAdd.call(normalized.signal, 'abort', onAbort)
        if (normalized.signal.aborted) deactivate()
      }
    }
    const patchedRemove = function removeEventListener(type, listener, listenerOptions) {
      if (restoring) return nativeRemove.call(this, type, listener, listenerOptions)
      const capture = typeof listenerOptions === 'boolean' ? listenerOptions : listenerOptions?.capture === true
      for (const record of records.listeners) {
        if (record.active
          && record.target === this
          && record.type === String(type)
          && record.listener === listener
          && record.capture === capture) {
          record.active = false
          nativeRemove.call(record.target, record.type, record.wrapped, record.capture)
          if (record.signal !== undefined) nativeRemove.call(record.signal, 'abort', record.onAbort)
        }
      }
    }
    Object.defineProperty(window.EventTarget.prototype, 'addEventListener', { configurable: true, writable: true, value: patchedAdd })
    Object.defineProperty(window.EventTarget.prototype, 'removeEventListener', { configurable: true, writable: true, value: patchedRemove })

    for (const key of WINDOW_KEYS) savedWindow.set(key, Object.getOwnPropertyDescriptor(window, key))
    defineValue(window, 'MutationObserver', MockMutationObserver)
    defineValue(window, 'ResizeObserver', MockResizeObserver)
    defineValue(window, 'requestAnimationFrame', requestFrame)
    defineValue(window, 'cancelAnimationFrame', cancelFrame)
    defineValue(window, 'setTimeout', (callback, delay, ...args) => scheduleTimer('timeout', callback, delay, args))
    defineValue(window, 'clearTimeout', clearTimer)
    defineValue(window, 'setInterval', (callback, delay, ...args) => scheduleTimer('interval', callback, delay, args))
    defineValue(window, 'clearInterval', clearTimer)
    defineValue(window, 'queueMicrotask', queueMicrotask)
    defineValue(window, 'Date', FakeDate)

    const globals = {
      window,
      document: window.document,
      navigator: window.navigator,
      Node: window.Node,
      Element: window.Element,
      Document: window.Document,
      DocumentFragment: window.DocumentFragment,
      HTMLElement: window.HTMLElement,
      HTMLButtonElement: window.HTMLButtonElement,
      HTMLInputElement: window.HTMLInputElement,
      HTMLTextAreaElement: window.HTMLTextAreaElement,
      SVGElement: window.SVGElement,
      SVGSVGElement: window.SVGSVGElement,
      Event: window.Event,
      CustomEvent: window.CustomEvent,
      MouseEvent: window.MouseEvent,
      FocusEvent: window.FocusEvent,
      KeyboardEvent: window.KeyboardEvent,
      AbortController: window.AbortController,
      AbortSignal: window.AbortSignal,
      getComputedStyle: window.getComputedStyle.bind(window),
      MutationObserver: MockMutationObserver,
      ResizeObserver: MockResizeObserver,
      requestAnimationFrame: requestFrame,
      cancelAnimationFrame: cancelFrame,
      setTimeout: window.setTimeout,
      clearTimeout: window.clearTimeout,
      setInterval: window.setInterval,
      clearInterval: window.clearInterval,
      queueMicrotask,
      Date: FakeDate,
    }
    for (const key of GLOBAL_KEYS) savedGlobals.set(key, Object.getOwnPropertyDescriptor(globalThis, key))
    for (const [key, value] of Object.entries(globals)) defineValue(globalThis, key, value)
  } catch (error) {
    restore()
    throw error
  }

  const harness = {
    dom,
    window,
    document: window.document,
    records,
    get now() { return now },
    active: {
      get listeners() { return records.listeners.filter(record => record.active) },
      get mutationObservers() { return records.mutationObservers.filter(record => !record.disconnected) },
      get resizeObservers() { return records.resizeObservers.filter(record => !record.disconnected) },
      get timeouts() { return records.timeouts.filter(record => !record.cleared && !record.fired) },
      get intervals() { return records.intervals.filter(record => !record.cleared && !record.fired) },
      get animationFrames() { return records.animationFrames.filter(record => !record.cancelled && !record.fired) },
      get microtasks() { return records.microtasks.filter(record => !record.flushed) },
    },
    advanceTimers,
    flushAnimationFrames,
    flushMicrotasks,
    injectLateCallbacks,
    triggerMutation,
    triggerResize,
    assertNoLeaks,
    cycle(install, count = 10) {
      const report = []
      for (let index = 0; index < count; index += 1) {
        const dispose = install(harness)
        assert.equal(typeof dispose, 'function', `第 ${index + 1} 次 install 必须返回 dispose`)
        dispose()
        assertNoLeaks()
        report.push(index + 1)
      }
      return report
    },
    overlap(install, count = 10) {
      const disposers = []
      for (let index = 0; index < count; index += 1) {
        const dispose = install(harness)
        assert.equal(typeof dispose, 'function', `第 ${index + 1} 次 install 必须返回 dispose`)
        disposers.push(dispose)
      }
      for (const dispose of disposers.reverse()) dispose()
      assertNoLeaks()
      return disposers.length
    },
    async runWithAutoRestore(fn) {
      try { return await fn(harness) } finally { restore() }
    },
    restore,
  }
  t?.after?.(() => harness.restore())
  return harness
}
