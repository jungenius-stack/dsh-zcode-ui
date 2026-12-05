/**
 * 3.4-4a-2a：classic-scrollbar 与 document-hidden-motion-pause 的动态属性 owner 回归。
 */
import assert from 'node:assert/strict'
import test from 'node:test'
import { JSDOM } from 'jsdom'
import { createLifecycleHarness } from './helpers/lifecycle-harness.mjs'
import { observeClassicScrollbar, CLASSIC_SCROLLBAR_ATTR } from '../src/client/classic-scrollbar.ts'
import { installDocumentHiddenMotionPause, DOCUMENT_HIDDEN_ATTRIBUTE } from '../src/client/document-hidden-motion-pause.ts'

function createDom() {
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', { pretendToBeVisual: true })
  dom.window.document.querySelector('body')
  return dom
}

function harness(t) {
  return createLifecycleHarness(t, { createDom: () => createDom() })
}

function stubScrollbarWidth(h, readWidth) {
  Object.defineProperty(h.window.HTMLElement.prototype, 'offsetWidth', {
    configurable: true,
    get() { return 100 },
  })
  Object.defineProperty(h.window.HTMLElement.prototype, 'clientWidth', {
    configurable: true,
    get() { return 100 - readWidth() },
  })
}

function resizeListeners(h) {
  return h.active.listeners.filter(record => record.target === h.window && record.type === 'resize')
}

function visibilityListeners(h) {
  return h.active.listeners.filter(record => record.target === h.document && record.type === 'visibilitychange')
}

function setVisibility(h, value) {
  Object.defineProperty(h.document, 'visibilityState', { configurable: true, value })
  h.document.dispatchEvent(new h.window.Event('visibilitychange'))
}

test('同一 documentElement 上 classic 与 document-hidden 两个 resourceKey 互不影响', t => {
  const h = harness(t)
  stubScrollbarWidth(h, () => 14)
  h.document.documentElement.setAttribute(CLASSIC_SCROLLBAR_ATTR, 'host-classic')
  h.document.documentElement.setAttribute(DOCUMENT_HIDDEN_ATTRIBUTE, 'host-hidden')
  setVisibility(h, 'hidden')

  const disposeClassic = observeClassicScrollbar()
  const disposeHidden = installDocumentHiddenMotionPause()
  assert.equal(h.document.documentElement.getAttribute(CLASSIC_SCROLLBAR_ATTR), '')
  assert.equal(h.document.documentElement.getAttribute(DOCUMENT_HIDDEN_ATTRIBUTE), '')

  disposeClassic()
  assert.equal(h.document.documentElement.getAttribute(CLASSIC_SCROLLBAR_ATTR), 'host-classic')
  assert.equal(h.document.documentElement.getAttribute(DOCUMENT_HIDDEN_ATTRIBUTE), '')
  disposeHidden()
  assert.equal(h.document.documentElement.getAttribute(DOCUMENT_HIDDEN_ATTRIBUTE), 'host-hidden')
  h.assertNoLeaks()
})

test('classic-scrollbar：10 owner 共享 resize listener，最后恢复宿主原值', t => {
  const h = harness(t)
  stubScrollbarWidth(h, () => 14)
  h.document.documentElement.setAttribute(CLASSIC_SCROLLBAR_ATTR, 'host-classic')
  const disposers = Array.from({ length: 10 }, () => observeClassicScrollbar())
  assert.equal(resizeListeners(h).length, 1)
  assert.equal(h.document.documentElement.getAttribute(CLASSIC_SCROLLBAR_ATTR), '')

  for (const dispose of disposers.slice(0, 9)) dispose()
  assert.equal(resizeListeners(h).length, 1)
  assert.equal(h.document.documentElement.getAttribute(CLASSIC_SCROLLBAR_ATTR), '')
  disposers[9]()
  disposers[9]()
  assert.equal(h.document.documentElement.getAttribute(CLASSIC_SCROLLBAR_ATTR), 'host-classic')
  h.assertNoLeaks()
})

test('classic-scrollbar：resize 动态 set/remove，最后恢复宿主原值', t => {
  const h = harness(t)
  let width = 14
  stubScrollbarWidth(h, () => width)
  h.document.documentElement.setAttribute(CLASSIC_SCROLLBAR_ATTR, 'host-classic')
  const dispose = observeClassicScrollbar()
  assert.equal(h.document.documentElement.getAttribute(CLASSIC_SCROLLBAR_ATTR), '')

  width = 0
  h.window.dispatchEvent(new h.window.Event('resize'))
  assert.equal(h.active.animationFrames.length, 1)
  h.flushAnimationFrames()
  assert.equal(h.document.documentElement.hasAttribute(CLASSIC_SCROLLBAR_ATTR), false)

  width = 14
  h.window.dispatchEvent(new h.window.Event('resize'))
  h.flushAnimationFrames()
  assert.equal(h.document.documentElement.getAttribute(CLASSIC_SCROLLBAR_ATTR), '')
  dispose()
  assert.equal(h.document.documentElement.getAttribute(CLASSIC_SCROLLBAR_ATTR), 'host-classic')
  h.assertNoLeaks()
})

test('classic-scrollbar：最后 dispose 后迟到 resize/rAF 不改变宿主原值', t => {
  const h = harness(t)
  stubScrollbarWidth(h, () => 14)
  h.document.documentElement.setAttribute(CLASSIC_SCROLLBAR_ATTR, 'host-classic')
  const dispose = observeClassicScrollbar()
  const listener = resizeListeners(h)[0]
  assert.ok(listener)
  h.window.dispatchEvent(new h.window.Event('resize'))
  assert.equal(h.active.animationFrames.length, 1)

  dispose()
  listener.listener()
  h.injectLateCallbacks()
  assert.equal(h.document.documentElement.getAttribute(CLASSIC_SCROLLBAR_ATTR), 'host-classic')
  h.assertNoLeaks()
})

test('document-hidden：10 owner 共享 visibilitychange listener，最后恢复宿主原值', t => {
  const h = harness(t)
  h.document.documentElement.setAttribute(DOCUMENT_HIDDEN_ATTRIBUTE, 'host-hidden')
  setVisibility(h, 'hidden')
  const disposers = Array.from({ length: 10 }, () => installDocumentHiddenMotionPause())
  assert.equal(visibilityListeners(h).length, 1)
  assert.equal(h.document.documentElement.getAttribute(DOCUMENT_HIDDEN_ATTRIBUTE), '')

  for (const dispose of disposers.slice(0, 9)) dispose()
  assert.equal(visibilityListeners(h).length, 1)
  assert.equal(h.document.documentElement.getAttribute(DOCUMENT_HIDDEN_ATTRIBUTE), '')
  disposers[9]()
  disposers[9]()
  assert.equal(h.document.documentElement.getAttribute(DOCUMENT_HIDDEN_ATTRIBUTE), 'host-hidden')
  h.assertNoLeaks()
})

test('document-hidden：visibilitychange 动态 set/remove，最后恢复宿主原值', t => {
  const h = harness(t)
  h.document.documentElement.setAttribute(DOCUMENT_HIDDEN_ATTRIBUTE, 'host-hidden')
  setVisibility(h, 'visible')
  const dispose = installDocumentHiddenMotionPause()
  assert.equal(h.document.documentElement.hasAttribute(DOCUMENT_HIDDEN_ATTRIBUTE), false)

  setVisibility(h, 'hidden')
  assert.equal(h.document.documentElement.getAttribute(DOCUMENT_HIDDEN_ATTRIBUTE), '')
  setVisibility(h, 'visible')
  assert.equal(h.document.documentElement.hasAttribute(DOCUMENT_HIDDEN_ATTRIBUTE), false)
  dispose()
  assert.equal(h.document.documentElement.getAttribute(DOCUMENT_HIDDEN_ATTRIBUTE), 'host-hidden')
  h.assertNoLeaks()
})

test('document-hidden：最后 dispose 后迟到 visibilitychange 不改变宿主原值', t => {
  const h = harness(t)
  h.document.documentElement.setAttribute(DOCUMENT_HIDDEN_ATTRIBUTE, 'host-hidden')
  setVisibility(h, 'hidden')
  const dispose = installDocumentHiddenMotionPause()
  const listener = visibilityListeners(h)[0]
  assert.ok(listener)

  dispose()
  listener.listener()
  assert.equal(h.document.documentElement.getAttribute(DOCUMENT_HIDDEN_ATTRIBUTE), 'host-hidden')
  h.assertNoLeaks()
})

test('classic-scrollbar：create 中途失败清理属性/listener，可重新安装', t => {
  const h = harness(t)
  stubScrollbarWidth(h, () => 14)
  h.document.documentElement.setAttribute(CLASSIC_SCROLLBAR_ATTR, 'host-classic')
  const nativeAddEventListener = h.window.addEventListener
  h.window.addEventListener = function (type, listener, options) {
    if (type === 'resize') throw new Error('resize install failed')
    return nativeAddEventListener.call(this, type, listener, options)
  }
  try {
    assert.throws(() => observeClassicScrollbar(), /resize install failed/)
  } finally {
    h.window.addEventListener = nativeAddEventListener
  }
  assert.equal(h.document.documentElement.getAttribute(CLASSIC_SCROLLBAR_ATTR), 'host-classic')
  assert.equal(resizeListeners(h).length, 0)
  h.assertNoLeaks()

  const dispose = observeClassicScrollbar()
  dispose()
  assert.equal(h.document.documentElement.getAttribute(CLASSIC_SCROLLBAR_ATTR), 'host-classic')
  h.assertNoLeaks()
})

test('document-hidden：create 中途失败清理属性/listener，可重新安装', t => {
  const h = harness(t)
  h.document.documentElement.setAttribute(DOCUMENT_HIDDEN_ATTRIBUTE, 'host-hidden')
  setVisibility(h, 'hidden')
  const nativeAddEventListener = h.document.addEventListener
  h.document.addEventListener = function (type, listener, options) {
    if (type === 'visibilitychange') throw new Error('visibility install failed')
    return nativeAddEventListener.call(this, type, listener, options)
  }
  try {
    assert.throws(() => installDocumentHiddenMotionPause(), /visibility install failed/)
  } finally {
    h.document.addEventListener = nativeAddEventListener
  }
  assert.equal(h.document.documentElement.getAttribute(DOCUMENT_HIDDEN_ATTRIBUTE), 'host-hidden')
  assert.equal(visibilityListeners(h).length, 0)
  h.assertNoLeaks()

  const dispose = installDocumentHiddenMotionPause()
  dispose()
  assert.equal(h.document.documentElement.getAttribute(DOCUMENT_HIDDEN_ATTRIBUTE), 'host-hidden')
  h.assertNoLeaks()
})

test('classic-scrollbar：teardown listener 异常仍恢复根属性并清空 registry', t => {
  const h = harness(t)
  stubScrollbarWidth(h, () => 14)
  h.document.documentElement.setAttribute(CLASSIC_SCROLLBAR_ATTR, 'host-classic')
  const dispose = observeClassicScrollbar()
  const listener = resizeListeners(h)[0]
  assert.ok(listener)
  const nativeRemoveEventListener = h.window.removeEventListener
  h.window.removeEventListener = function (type, removed, options) {
    if (type === 'resize') throw new Error('resize remove failed')
    return nativeRemoveEventListener.call(this, type, removed, options)
  }
  assert.throws(() => dispose(), error => error instanceof AggregateError
    && error.errors.some(item => item instanceof Error && item.message === 'resize remove failed'))
  h.window.removeEventListener = nativeRemoveEventListener
  h.window.removeEventListener('resize', listener.listener)
  assert.equal(h.document.documentElement.getAttribute(CLASSIC_SCROLLBAR_ATTR), 'host-classic')
  h.assertNoLeaks()

  const reinstall = observeClassicScrollbar()
  reinstall()
  assert.equal(h.document.documentElement.getAttribute(CLASSIC_SCROLLBAR_ATTR), 'host-classic')
  h.assertNoLeaks()
})

test('document-hidden：teardown listener 异常仍恢复根属性并清空 registry', t => {
  const h = harness(t)
  h.document.documentElement.setAttribute(DOCUMENT_HIDDEN_ATTRIBUTE, 'host-hidden')
  setVisibility(h, 'hidden')
  const dispose = installDocumentHiddenMotionPause()
  const listener = visibilityListeners(h)[0]
  assert.ok(listener)
  const nativeRemoveEventListener = h.document.removeEventListener
  h.document.removeEventListener = function (type, removed, options) {
    if (type === 'visibilitychange') throw new Error('visibility remove failed')
    return nativeRemoveEventListener.call(this, type, removed, options)
  }
  assert.throws(() => dispose(), error => error instanceof AggregateError
    && error.errors.some(item => item instanceof Error && item.message === 'visibility remove failed'))
  h.document.removeEventListener = nativeRemoveEventListener
  h.document.removeEventListener('visibilitychange', listener.listener)
  assert.equal(h.document.documentElement.getAttribute(DOCUMENT_HIDDEN_ATTRIBUTE), 'host-hidden')
  h.assertNoLeaks()

  const reinstall = installDocumentHiddenMotionPause()
  reinstall()
  assert.equal(h.document.documentElement.getAttribute(DOCUMENT_HIDDEN_ATTRIBUTE), 'host-hidden')
  h.assertNoLeaks()
})

test('classic-scrollbar：10 次 install/dispose 无残留', t => {
  const h = harness(t)
  stubScrollbarWidth(h, () => 14)
  h.cycle(() => observeClassicScrollbar(), 10)
})

test('document-hidden：10 次 install/dispose 无残留', t => {
  const h = harness(t)
  h.cycle(() => installDocumentHiddenMotionPause(), 10)
})
