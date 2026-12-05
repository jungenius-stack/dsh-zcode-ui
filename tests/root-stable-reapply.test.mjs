/**
 * 3.4-5B：根不变时的 dispose → reapply / 两 owner 中间态。
 *
 * 每个模块同时断言具体资源身份与数量：
 * - 第二个 owner 必须复用同一 observer/listener/style 元素；
 * - 第一个 owner dispose 后资源不得减少；
 * - 最后一个 owner dispose 后资源归零且宿主原值恢复；
 * - 再次 install 必须创建新身份，而不是复用已销毁资源。
 */
import assert from 'node:assert/strict'
import test from 'node:test'
import { JSDOM } from 'jsdom'
import { createLifecycleHarness } from './helpers/lifecycle-harness.mjs'
import { CONVERSATION_HEADER_STYLE_ID, observeConversationHeader } from '../src/client/conversation-header.ts'
import { installTreeKeyboard } from '../src/client/tree-keyboard.ts'
import { installVirtualSkip, VIRTUAL_SKIP_FLAG } from '../src/client/virtual-skip.ts'
import { DOCUMENT_HIDDEN_ATTRIBUTE, installDocumentHiddenMotionPause } from '../src/client/document-hidden-motion-pause.ts'
import { installScrollbarAutohide } from '../src/client/scrollbar-autohide.ts'
import { dedupeTurnRails } from '../src/client/turn-rail-dedupe.ts'
import { CLASSIC_SCROLLBAR_ATTR, observeClassicScrollbar } from '../src/client/classic-scrollbar.ts'

const VIRTUAL_STYLE_ID = 'dsh-zcode-ui/virtual-skip.css'
const TURN_KEEP = 'data-dcu-turn-rail-primary'
const TURN_STALE = 'data-dcu-turn-rail-stale'
const VISKIP_ATTR = 'data-dcu-viskip'

function createDom(html) {
  const dom = new JSDOM(html, { pretendToBeVisual: true, url: 'https://example.test/' })
  dom.window.document.querySelector('body')
  return dom
}

function harness(t, html) {
  return createLifecycleHarness(t, { createDom: () => createDom(html) })
}

function settle(h) {
  h.flushAnimationFrames()
  h.advanceTimers(0)
}

function assertClean(h) {
  h.advanceTimers(0)
  h.assertNoLeaks()
}

function snapshot(h, styleId) {
  return {
    observers: h.active.mutationObservers,
    listeners: h.active.listeners,
    frames: h.active.animationFrames,
    style: styleId === undefined ? null : h.document.getElementById(styleId),
  }
}

function assertCounts(s, { observers, listeners, frames = 0, style = false }) {
  assert.equal(s.observers.length, observers)
  assert.equal(s.listeners.length, listeners)
  assert.equal(s.frames.length, frames)
  if (style) assert.ok(s.style)
  else assert.equal(s.style, null)
}

function assertSameResources(a, b) {
  assert.equal(b.observers.length, a.observers.length)
  assert.equal(b.listeners.length, a.listeners.length)
  for (let index = 0; index < a.observers.length; index += 1) assert.equal(b.observers[index], a.observers[index])
  for (let index = 0; index < a.listeners.length; index += 1) assert.equal(b.listeners[index], a.listeners[index])
  assert.equal(b.style, a.style)
}

function assertNewResources(a, b) {
  for (const observer of a.observers) assert.equal(b.observers.includes(observer), false)
  for (const listener of a.listeners) assert.equal(b.listeners.includes(listener), false)
  if (a.style !== null) assert.notEqual(b.style, a.style)
}

test('conversation-header：两 owner 共享资源，dispose→reapply 创建新身份', t => {
  const h = harness(t, `<header>
    <nav class="host_crumbs"><span class="host_crumbSeg"><button class="host_crumbCurrent">T</button></span></nav>
    <div role="tablist"><button role="tab" aria-selected="true">A</button><button role="tab">B</button></div>
  </header>`)
  const first = observeConversationHeader(h.document)
  settle(h)
  const initial = snapshot(h, CONVERSATION_HEADER_STYLE_ID)
  assertCounts(initial, { observers: 2, listeners: 3, style: true })

  const second = observeConversationHeader(h.document)
  assertSameResources(initial, snapshot(h, CONVERSATION_HEADER_STYLE_ID))
  first()
  assertSameResources(initial, snapshot(h, CONVERSATION_HEADER_STYLE_ID))
  second()
  assertClean(h)
  assert.equal(h.document.getElementById(CONVERSATION_HEADER_STYLE_ID), null)
  assert.equal(h.document.querySelector('[data-dcu-title-folder]'), null)

  const reapply = observeConversationHeader(h.document)
  settle(h)
  const next = snapshot(h, CONVERSATION_HEADER_STYLE_ID)
  assertCounts(next, { observers: 2, listeners: 3, style: true })
  assertNewResources(initial, next)
  reapply()
  assertClean(h)
})

test('tree-keyboard：两 owner 共享 observer/listener，reapply 不重复绑定', t => {
  const h = harness(t, `<div id="tree" role="tree"><div class="wrap"><button role="treeitem" aria-level="9" tabindex="3">A</button></div></div>`)
  const root = h.document.getElementById('tree')
  const first = installTreeKeyboard(root)
  settle(h)
  const initial = snapshot(h)
  assertCounts(initial, { observers: 1, listeners: 2 })

  const second = installTreeKeyboard(root)
  assertSameResources(initial, snapshot(h))
  first()
  assertSameResources(initial, snapshot(h))
  second()
  assertClean(h)
  assert.equal(root.querySelector('.wrap').hasAttribute('role'), false)
  assert.equal(root.querySelector('[role="treeitem"]').getAttribute('aria-level'), '9')

  const reapply = installTreeKeyboard(root)
  settle(h)
  const next = snapshot(h)
  assertCounts(next, { observers: 1, listeners: 2 })
  assertNewResources(initial, next)
  reapply()
  assertClean(h)
})

test('virtual-skip：两 owner 共享 style/observer，reapply 创建新 style', t => {
  const h = harness(t, `<div data-conversation-scroll><div data-slot="conversation.session">${'<div></div>'.repeat(300)}</div></div>`)
  h.window.localStorage.setItem(VIRTUAL_SKIP_FLAG, '1')
  const messages = [...h.document.querySelectorAll('[data-slot="conversation.session"] > div')]
  const first = installVirtualSkip()
  settle(h)
  const initial = snapshot(h, VIRTUAL_STYLE_ID)
  assertCounts(initial, { observers: 1, listeners: 0, style: true })
  assert.equal(messages[0].getAttribute(VISKIP_ATTR), '')

  const second = installVirtualSkip()
  assertSameResources(initial, snapshot(h, VIRTUAL_STYLE_ID))
  first()
  assertSameResources(initial, snapshot(h, VIRTUAL_STYLE_ID))
  second()
  assertClean(h)
  assert.equal(h.document.getElementById(VIRTUAL_STYLE_ID), null)
  assert.equal(messages[0].hasAttribute(VISKIP_ATTR), false)

  const reapply = installVirtualSkip()
  settle(h)
  const next = snapshot(h, VIRTUAL_STYLE_ID)
  assertCounts(next, { observers: 1, listeners: 0, style: true })
  assertNewResources(initial, next)
  reapply()
  assertClean(h)
})

test('document-hidden：两 owner 共享 listener，reapply 不重复绑定', t => {
  const h = harness(t, '<body></body>')
  h.document.documentElement.setAttribute(DOCUMENT_HIDDEN_ATTRIBUTE, 'host-hidden')
  Object.defineProperty(h.document, 'visibilityState', { configurable: true, value: 'hidden' })
  const first = installDocumentHiddenMotionPause()
  const initial = snapshot(h)
  assertCounts(initial, { observers: 0, listeners: 1 })
  assert.equal(h.document.documentElement.getAttribute(DOCUMENT_HIDDEN_ATTRIBUTE), '')

  const second = installDocumentHiddenMotionPause()
  assertSameResources(initial, snapshot(h))
  first()
  assertSameResources(initial, snapshot(h))
  second()
  assertClean(h)
  assert.equal(h.document.documentElement.getAttribute(DOCUMENT_HIDDEN_ATTRIBUTE), 'host-hidden')

  const reapply = installDocumentHiddenMotionPause()
  const next = snapshot(h)
  assertCounts(next, { observers: 0, listeners: 1 })
  assertNewResources(initial, next)
  reapply()
  assertClean(h)
})

test('scrollbar-autohide：两 owner 共享 7 listener/observer，reapply 不重复', t => {
  const h = harness(t, '<div data-conversation-scroll></div>')
  h.document.documentElement.setAttribute('data-dcu-scrollbar-autohide', 'host-value')
  const first = installScrollbarAutohide()
  const initial = snapshot(h)
  assertCounts(initial, { observers: 1, listeners: 7 })
  assert.equal(h.document.documentElement.getAttribute('data-dcu-scrollbar-autohide'), '')

  const second = installScrollbarAutohide()
  assertSameResources(initial, snapshot(h))
  first()
  assertSameResources(initial, snapshot(h))
  second()
  assertClean(h)
  assert.equal(h.document.documentElement.getAttribute('data-dcu-scrollbar-autohide'), 'host-value')

  const reapply = installScrollbarAutohide()
  const next = snapshot(h)
  assertCounts(next, { observers: 1, listeners: 7 })
  assertNewResources(initial, next)
  reapply()
  assertClean(h)
})

test('turn-rail-dedupe：两 owner 共享 observer，reapply 不重复', t => {
  const h = harness(t, `<nav class="dcu-turn-navigator" ${TURN_KEEP}="host-keep-1" ${TURN_STALE}="host-stale-1"></nav>
    <nav class="dcu-turn-navigator" ${TURN_KEEP}="host-keep-2" ${TURN_STALE}="host-stale-2"></nav>`)
  const [firstRail, secondRail] = h.document.querySelectorAll('.dcu-turn-navigator')
  const first = dedupeTurnRails(h.document)
  settle(h)
  const initial = snapshot(h)
  assertCounts(initial, { observers: 1, listeners: 0 })
  assert.equal(firstRail.getAttribute(TURN_KEEP), '')

  const second = dedupeTurnRails(h.document)
  assertSameResources(initial, snapshot(h))
  first()
  assertSameResources(initial, snapshot(h))
  second()
  assertClean(h)
  assert.equal(firstRail.getAttribute(TURN_KEEP), 'host-keep-1')
  assert.equal(secondRail.getAttribute(TURN_STALE), 'host-stale-2')

  const reapply = dedupeTurnRails(h.document)
  settle(h)
  const next = snapshot(h)
  assertCounts(next, { observers: 1, listeners: 0 })
  assertNewResources(initial, next)
  reapply()
  assertClean(h)
})

test('classic-scrollbar：两 owner 共享 resize listener，reapply 不重复', t => {
  const h = harness(t, '<body></body>')
  Object.defineProperty(h.window.HTMLElement.prototype, 'offsetWidth', { configurable: true, get() { return 100 } })
  Object.defineProperty(h.window.HTMLElement.prototype, 'clientWidth', { configurable: true, get() { return 86 } })
  h.document.documentElement.setAttribute(CLASSIC_SCROLLBAR_ATTR, 'host-classic')
  const first = observeClassicScrollbar()
  const initial = snapshot(h)
  assertCounts(initial, { observers: 0, listeners: 1 })
  assert.equal(h.document.documentElement.getAttribute(CLASSIC_SCROLLBAR_ATTR), '')

  const second = observeClassicScrollbar()
  assertSameResources(initial, snapshot(h))
  first()
  assertSameResources(initial, snapshot(h))
  second()
  assertClean(h)
  assert.equal(h.document.documentElement.getAttribute(CLASSIC_SCROLLBAR_ATTR), 'host-classic')

  const reapply = observeClassicScrollbar()
  const next = snapshot(h)
  assertCounts(next, { observers: 0, listeners: 1 })
  assertNewResources(initial, next)
  reapply()
  assertClean(h)
})
