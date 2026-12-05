/** 3.4-4c：conversation-header 共享 DOM/style owner 回归。 */
import assert from 'node:assert/strict'
import test from 'node:test'
import { JSDOM } from 'jsdom'
import { createLifecycleHarness } from './helpers/lifecycle-harness.mjs'
import {
  CONVERSATION_HEADER_STYLE_ID,
  HEADER_PROJECT_TIP_EVENT,
  HEADER_SESSION_MENU_EVENT,
  observeConversationHeader,
} from '../src/client/conversation-header.ts'

function createDom() {
  const dom = new JSDOM(`<!doctype html><html><head></head><body>
    <header>
      <div class="host_titleRow"><div class="host_titleCluster">
        <nav class="host_crumbs"><span class="host_crumbSeg"><button class="host_crumbCurrent">Title A</button></span></nav>
        <div class="host_headerActions"></div>
      </div><div class="host_headerUtilities"></div></div>
      <div role="tablist"><button role="tab" aria-selected="true">Chat</button><button role="tab">Trace</button></div>
    </header>
  </body></html>`, { pretendToBeVisual: true })
  dom.window.document.querySelector('body')
  return dom
}

function harness(t) {
  return createLifecycleHarness(t, { createDom: () => createDom() })
}

function aggregateContains(error, message) {
  if (error instanceof AggregateError) return error.errors.some(item => aggregateContains(item, message))
  return error instanceof Error && error.message === message
}

function style(doc) {
  return doc.getElementById(CONVERSATION_HEADER_STYLE_ID)
}

function bodyObserver(h) {
  return h.active.mutationObservers.find(record => record.targets.some(item => item.target === h.document.body))
}

function mutateHeader(h, addedNodes, removedNodes) {
  const observer = bodyObserver(h)
  assert.ok(observer)
  h.triggerMutation([{ type: 'childList', target: h.document.body, addedNodes, removedNodes }], observer)
}

function settle(h) {
  h.flushAnimationFrames()
  h.advanceTimers(0)
}

function assertClean(h) {
  h.advanceTimers(0)
  h.assertNoLeaks()
}

test('conversation-header 两个 owner 共享 observer/listener/style/节点，最后 owner 清理', t => {
  const h = harness(t)
  const first = observeConversationHeader(h.document)
  const second = observeConversationHeader(h.document)
  settle(h)
  assert.equal(h.active.mutationObservers.length, 2)
  assert.equal(h.active.listeners.length, 3)
  assert.equal(h.document.querySelectorAll('[data-dcu-title-folder]').length, 1)
  assert.equal(h.document.querySelectorAll('[data-dcu-title-more]').length, 1)
  assert.equal(h.document.querySelectorAll('[data-dcu-tab-slider]').length, 1)
  assert.ok(style(h.document))

  first()
  assert.equal(h.active.mutationObservers.length, 2)
  assert.equal(h.active.listeners.length, 3)
  assert.ok(style(h.document))
  assert.equal(h.document.querySelectorAll('[data-dcu-tab-slider]').length, 1)
  second()
  assert.equal(style(h.document), null)
  assert.equal(h.document.querySelector('[data-dcu-title-folder]'), null)
  assert.equal(h.document.querySelector('[data-dcu-title-more]'), null)
  assert.equal(h.document.querySelector('[data-dcu-tab-slider]'), null)
  assertClean(h)
})

test('conversation-header 标题 A→B 主动回收旧按钮，新按钮正常', t => {
  const h = harness(t)
  const dispose = observeConversationHeader(h.document)
  settle(h)
  const oldTitle = h.document.querySelector('.host_crumbCurrent')
  const oldFolder = h.document.querySelector('[data-dcu-title-folder]')
  const oldMore = h.document.querySelector('[data-dcu-title-more]')
  assert.ok(oldTitle && oldFolder && oldMore)

  const newTitle = h.document.createElement('button')
  newTitle.className = 'host_crumbCurrent'
  newTitle.textContent = 'Title B'
  oldTitle.replaceWith(newTitle)
  mutateHeader(h, [newTitle], [oldTitle])
  settle(h)

  assert.equal(oldFolder.parentNode, null)
  assert.equal(oldMore.parentNode, null)
  assert.equal(h.document.querySelectorAll('[data-dcu-title-folder]').length, 1)
  assert.equal(h.document.querySelectorAll('[data-dcu-title-more]').length, 1)
  assert.equal(newTitle.previousElementSibling?.hasAttribute('data-dcu-title-folder'), true)
  assert.equal(newTitle.nextElementSibling?.hasAttribute('data-dcu-title-more'), true)
  dispose()
  assertClean(h)
})

test('conversation-header tabs 多次重建主动回收旧 slider，无重复绑定', t => {
  const h = harness(t)
  const dispose = observeConversationHeader(h.document)
  settle(h)
  for (let index = 0; index < 3; index += 1) {
    const oldTabs = h.document.querySelector('[role="tablist"]')
    const oldSlider = h.document.querySelector('[data-dcu-tab-slider]')
    assert.ok(oldTabs && oldSlider)
    const nextTabs = h.document.createElement('div')
    nextTabs.setAttribute('role', 'tablist')
    nextTabs.innerHTML = `<button role="tab" aria-selected="true">Chat ${index}</button><button role="tab">Trace</button>`
    oldTabs.replaceWith(nextTabs)
    mutateHeader(h, [nextTabs], [oldTabs])
    settle(h)
    assert.equal(oldSlider.parentNode, null)
    assert.equal(h.document.querySelectorAll('[data-dcu-tab-slider]').length, 1)
    assert.equal(h.active.mutationObservers.length, 2)
    assert.equal(h.active.listeners.length, 3)
  }
  dispose()
  assertClean(h)
})

test('conversation-header 宿主替换按钮/slider 后不误删新节点', t => {
  const h = harness(t)
  const dispose = observeConversationHeader(h.document)
  settle(h)
  const oldFolder = h.document.querySelector('[data-dcu-title-folder]')
  const oldSlider = h.document.querySelector('[data-dcu-tab-slider]')
  assert.ok(oldFolder && oldSlider)

  const hostFolder = h.document.createElement('button')
  hostFolder.setAttribute('data-dcu-title-folder', '')
  oldFolder.replaceWith(hostFolder)
  const hostSlider = h.document.createElement('span')
  hostSlider.setAttribute('data-dcu-tab-slider', '')
  oldSlider.replaceWith(hostSlider)
  mutateHeader(h, [hostFolder, hostSlider], [oldFolder, oldSlider])
  settle(h)
  dispose()

  assert.equal(hostFolder.parentNode !== null, true)
  assert.equal(hostSlider.parentNode !== null, true)
  assert.equal(h.document.querySelector('[data-dcu-title-more]'), null)
  assertClean(h)
})

test('conversation-header 宿主移出原 parent 后 dispose 不误删', t => {
  const h = harness(t)
  const dispose = observeConversationHeader(h.document)
  settle(h)
  const folder = h.document.querySelector('[data-dcu-title-folder]')
  const slider = h.document.querySelector('[data-dcu-tab-slider]')
  assert.ok(folder && slider)
  const external = h.document.createElement('div')
  h.document.body.append(external)
  external.append(folder, slider)
  dispose()
  assert.equal(folder.parentNode, external)
  assert.equal(slider.parentNode, external)
  assertClean(h)
})

test('conversation-header 自建节点同 parent 移动后 dispose 仍移除', t => {
  const h = harness(t)
  const dispose = observeConversationHeader(h.document)
  settle(h)
  const folder = h.document.querySelector('[data-dcu-title-folder]')
  const slider = h.document.querySelector('[data-dcu-tab-slider]')
  const crumbSeg = h.document.querySelector('.host_crumbSeg')
  const tabs = h.document.querySelector('[role="tablist"]')
  assert.ok(folder && slider && crumbSeg && tabs)
  crumbSeg.append(folder)
  tabs.append(slider)
  dispose()
  assert.equal(folder.parentNode, null)
  assert.equal(slider.parentNode, null)
  assertClean(h)
})

test('conversation-header 最后一个 owner 恢复宿主原 CSS', t => {
  const h = harness(t)
  const hostStyle = h.document.createElement('style')
  hostStyle.id = CONVERSATION_HEADER_STYLE_ID
  hostStyle.textContent = 'host-css'
  h.document.head.append(hostStyle)
  const first = observeConversationHeader(h.document)
  const second = observeConversationHeader(h.document)
  settle(h)
  assert.notEqual(style(h.document)?.textContent, 'host-css')
  first()
  assert.notEqual(style(h.document)?.textContent, 'host-css')
  second()
  assert.equal(style(h.document)?.textContent, 'host-css')
  assertClean(h)
})

test('conversation-header dispose 后迟到 body observer/rAF 不重建资源', t => {
  const h = harness(t)
  const dispose = observeConversationHeader(h.document)
  settle(h)
  const observer = bodyObserver(h)
  assert.ok(observer)
  h.document.querySelector('[role="tab"]').click()
  assert.equal(h.active.animationFrames.length, 1)
  dispose()
  observer.callback([{ type: 'childList', target: h.document.body, addedNodes: [], removedNodes: [] }], observer)
  h.injectLateCallbacks()
  assert.equal(style(h.document), null)
  assert.equal(h.document.querySelector('[data-dcu-title-folder]'), null)
  assert.equal(h.document.querySelector('[data-dcu-tab-slider]'), null)
  assertClean(h)
})

test('conversation-header create 失败事务化回滚，可重新安装', t => {
  const h = harness(t)
  const NativeMutationObserver = globalThis.MutationObserver
  globalThis.MutationObserver = class {
    observe() { throw new Error('header observer failed') }
    disconnect() {}
  }
  try {
    assert.throws(() => observeConversationHeader(h.document), /header observer failed/)
  } finally {
    globalThis.MutationObserver = NativeMutationObserver
  }
  assert.equal(style(h.document), null)
  assert.equal(h.document.querySelector('[data-dcu-title-folder]'), null)
  assert.equal(h.document.querySelector('[data-dcu-tab-slider]'), null)
  assertClean(h)

  const dispose = observeConversationHeader(h.document)
  settle(h)
  dispose()
  assertClean(h)
})

test('conversation-header teardown 单个节点异常仍清理其他资源并重装', t => {
  const h = harness(t)
  const dispose = observeConversationHeader(h.document)
  settle(h)
  const folder = h.document.querySelector('[data-dcu-title-folder]')
  const more = h.document.querySelector('[data-dcu-title-more]')
  const slider = h.document.querySelector('[data-dcu-tab-slider]')
  const crumbSeg = h.document.querySelector('.host_crumbSeg')
  assert.ok(folder && more && slider && crumbSeg)
  const nativeRemoveChild = crumbSeg.removeChild.bind(crumbSeg)
  crumbSeg.removeChild = node => {
    if (node === folder) throw new Error('folder remove failed')
    nativeRemoveChild(node)
  }
  assert.throws(() => dispose(), error => aggregateContains(error, 'folder remove failed'))
  crumbSeg.removeChild = nativeRemoveChild
  assert.equal(folder.parentNode, crumbSeg)
  assert.equal(more.parentNode, null)
  assert.equal(slider.parentNode, null)
  assert.equal(style(h.document), null)
  assertClean(h)

  const reinstall = observeConversationHeader(h.document)
  settle(h)
  const nextFolder = h.document.querySelector('[data-dcu-title-folder]')
  const nextMore = h.document.querySelector('[data-dcu-title-more]')
  assert.ok(nextFolder && nextMore)
  assert.notEqual(nextFolder, folder)
  const events = []
  h.window.addEventListener(HEADER_PROJECT_TIP_EVENT, () => events.push('project'), { once: true })
  h.window.addEventListener(HEADER_SESSION_MENU_EVENT, () => events.push('menu'), { once: true })
  nextFolder.click()
  nextMore.click()
  assert.deepEqual(events, ['project', 'menu'])
  reinstall()
  assertClean(h)
})

test('conversation-header 10 次 install/dispose 无泄漏', t => {
  const h = harness(t)
  for (let index = 0; index < 10; index += 1) {
    const dispose = observeConversationHeader(h.document)
    settle(h)
    dispose()
    assertClean(h)
  }
})
