/** 3.4-4b-2：composer-tool-menus DOM 快照与生命周期回归。 */
import assert from 'node:assert/strict'
import test from 'node:test'
import { JSDOM } from 'jsdom'
import { createLifecycleHarness } from './helpers/lifecycle-harness.mjs'
import { observeComposerToolMenus } from '../src/client/composer-tool-menus.ts'

const MENU_ATTR = 'data-dcu-tool-menu'
const FILTERED_ATTR = 'data-dcu-tool-filtered'
const STYLE_PROPERTIES = ['--dcu-tool-menu-x', '--dcu-tool-menu-y', '--dcu-tool-menu-height', '--dcu-tool-menu-shift', 'max-width']

function aggregateContains(error, message) {
  if (error instanceof AggregateError) return error.errors.some(item => aggregateContains(item, message))
  return error instanceof Error && error.message === message
}

function createDom() {
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', { pretendToBeVisual: true })
  dom.window.document.querySelector('body')
  return dom
}

function harness(t) {
  return createLifecycleHarness(t, { createDom: () => createDom() })
}

function addTrigger(h, project = false) {
  const scroller = h.document.createElement('section')
  scroller.setAttribute('data-conversation-scroll', '')
  let trigger
  if (project) {
    const wrapper = h.document.createElement('div')
    wrapper.className = '_heroWorkspaceRow'
    trigger = h.document.createElement('button')
    wrapper.append(trigger)
    scroller.append(wrapper)
  } else {
    const card = h.document.createElement('div')
    card.setAttribute('data-composer-card', '')
    trigger = h.document.createElement('button')
    trigger.setAttribute('aria-haspopup', 'menu')
    card.append(trigger)
    scroller.append(card)
  }
  trigger.getBoundingClientRect = () => ({ top: 100, bottom: 140, left: 100, right: 140, width: 40, height: 40 })
  h.document.body.append(scroller)
  return trigger
}

function addMenu(h, { project = false, portal = false, rows = ['Alpha', 'Beta'] } = {}) {
  const menu = h.document.createElement('div')
  menu.setAttribute('role', 'menu')
  if (portal) menu.style.position = 'fixed'
  const viewport = h.document.createElement('div')
  viewport.className = '_viewport'
  for (const text of rows) {
    const row = h.document.createElement('button')
    row.textContent = text
    viewport.append(row)
  }
  menu.append(viewport)
  menu.getClientRects = () => [{}]
  menu.getBoundingClientRect = () => ({ top: 100, bottom: 300, left: 100, right: portal ? 1300 : 400, width: portal ? 1200 : 300, height: 200 })
  h.document.body.append(menu)
  return { menu, viewport, rows: [...viewport.children] }
}

function capture(h, trigger) {
  trigger.dispatchEvent(new h.window.MouseEvent('pointerdown', { bubbles: true }))
}

function bodyObserver(h) {
  return h.active.mutationObservers.find(record => record.targets.some(item => item.target === h.document.body))
}

function mutate(h, addedNodes, removedNodes) {
  const observer = bodyObserver(h)
  assert.ok(observer)
  h.triggerMutation([{ type: 'childList', target: h.document.body, addedNodes, removedNodes }], observer)
}

function mountMenu(h, trigger, options) {
  capture(h, trigger)
  const result = addMenu(h, options)
  mutate(h, [result.menu], [])
  return result
}

test('composer menu dispose 恢复属性/CSS 变量/max-width 原值与 priority', t => {
  const h = harness(t)
  const trigger = addTrigger(h)
  const dispose = observeComposerToolMenus({ search: '搜索', empty: '无结果' })
  capture(h, trigger)
  const { menu } = addMenu(h, { portal: true })
  menu.setAttribute(MENU_ATTR, 'host-menu')
  const hostValues = Object.fromEntries(STYLE_PROPERTIES.map(property => [property, property === 'max-width' ? '777px' : `host-${property}`]))
  for (const property of STYLE_PROPERTIES) menu.style.setProperty(property, hostValues[property], 'important')
  mutate(h, [menu], [])
  assert.equal(menu.getAttribute(MENU_ATTR), 'portal')
  assert.equal(menu.style.getPropertyValue('max-width'), '1000px')

  dispose()
  assert.equal(menu.getAttribute(MENU_ATTR), 'host-menu')
  for (const property of STYLE_PROPERTIES) {
    assert.equal(menu.style.getPropertyValue(property), hostValues[property])
    assert.equal(menu.style.getPropertyPriority(property), 'important')
  }
  h.assertNoLeaks()
})

test('composer filtered 行按原属性存在性/值精确恢复', t => {
  const h = harness(t)
  const trigger = addTrigger(h, true)
  const dispose = observeComposerToolMenus({ search: '搜索', empty: '无结果' })
  const { menu, rows } = mountMenu(h, trigger, { project: true })
  rows[0].setAttribute(FILTERED_ATTR, 'host-row')
  const input = menu.querySelector('input')
  assert.ok(input)
  input.value = 'Beta'
  input.dispatchEvent(new h.window.Event('input', { bubbles: true }))
  assert.equal(rows[0].hasAttribute(FILTERED_ATTR), true)
  assert.equal(rows[1].hasAttribute(FILTERED_ATTR), false)

  dispose()
  assert.equal(rows[0].getAttribute(FILTERED_ATTR), 'host-row')
  assert.equal(rows[1].hasAttribute(FILTERED_ATTR), false)
  h.assertNoLeaks()
})

test('composer ResizeObserver dispose 后迟到 callback 不写样式', t => {
  const h = harness(t)
  const trigger = addTrigger(h)
  const dispose = observeComposerToolMenus({ search: '搜索', empty: '无结果' })
  const { menu } = mountMenu(h, trigger, { portal: true })
  const resize = h.active.resizeObservers[0]
  assert.ok(resize)
  dispose()
  const before = STYLE_PROPERTIES.map(property => menu.style.getPropertyValue(property))
  resize.callback([], resize)
  assert.deepEqual(STYLE_PROPERTIES.map(property => menu.style.getPropertyValue(property)), before)
  h.assertNoLeaks()
})

test('composer created node 同 parent 移动后 dispose 均移除，重新挂载搜索正常', t => {
  const h = harness(t)
  const trigger = addTrigger(h, true)
  const dispose = observeComposerToolMenus({ search: '搜索', empty: '无结果' })
  const { menu, rows } = mountMenu(h, trigger, { project: true })
  const input = menu.querySelector('input')
  const empty = menu.querySelector('[data-dcu-tool-empty]')
  assert.ok(input)
  assert.ok(empty)
  menu.append(input)
  assert.equal(input.parentNode, menu)
  assert.equal(input.nextSibling, null)

  dispose()
  assert.equal(input.parentNode, null)
  assert.equal(empty.parentNode, null)

  const remount = observeComposerToolMenus({ search: '搜索', empty: '无结果' })
  menu.remove()
  capture(h, trigger)
  h.document.body.append(menu)
  mutate(h, [menu], [])
  const nextInput = menu.querySelector('input')
  assert.ok(nextInput)
  nextInput.value = 'Beta'
  nextInput.dispatchEvent(new h.window.Event('input', { bubbles: true }))
  assert.equal(rows[0].hasAttribute(FILTERED_ATTR), true)
  assert.equal(rows[1].hasAttribute(FILTERED_ATTR), false)
  remount()
  h.assertNoLeaks()
})

test('composer disconnected menu sync 清理属性/style/created nodes', t => {
  const h = harness(t)
  const trigger = addTrigger(h, true)
  const dispose = observeComposerToolMenus({ search: '搜索', empty: '无结果' })
  const { menu } = mountMenu(h, trigger, { project: true })
  const input = menu.querySelector('input')
  const empty = menu.querySelector('[data-dcu-tool-empty]')
  menu.remove()
  mutate(h, [], [menu])
  assert.equal(menu.hasAttribute(MENU_ATTR), false)
  assert.equal(input?.parentNode ?? null, null)
  assert.equal(empty?.parentNode ?? null, null)
  dispose()
  h.assertNoLeaks()
})

test('composer mount 中途失败恢复属性/style/created nodes，可重新挂载', t => {
  const h = harness(t)
  const trigger = addTrigger(h, true)
  const dispose = observeComposerToolMenus({ search: '搜索', empty: '无结果' })
  capture(h, trigger)
  const { menu } = addMenu(h, { project: true })
  menu.setAttribute(MENU_ATTR, 'host-menu')
  const NativeResizeObserver = globalThis.ResizeObserver
  globalThis.ResizeObserver = class {
    observe() { throw new Error('menu resize failed') }
    disconnect() {}
  }
  try {
    assert.throws(() => mutate(h, [menu], []), /menu resize failed/)
  } finally {
    globalThis.ResizeObserver = NativeResizeObserver
  }
  assert.equal(menu.getAttribute(MENU_ATTR), 'host-menu')
  assert.equal(menu.querySelector('input'), null)
  assert.equal(menu.querySelector('[data-dcu-tool-empty]'), null)

  menu.remove()
  capture(h, trigger)
  h.document.body.append(menu)
  mutate(h, [menu], [])
  assert.ok(menu.querySelector('input'))
  dispose()
  h.assertNoLeaks()
})

test('composer teardown 单个恢复异常仍删除 mounted entry，可重新挂载', t => {
  const h = harness(t)
  const trigger = addTrigger(h, true)
  const dispose = observeComposerToolMenus({ search: '搜索', empty: '无结果' })
  capture(h, trigger)
  const { menu } = addMenu(h, { project: true })
  menu.setAttribute(MENU_ATTR, 'host-menu')
  mutate(h, [menu], [])
  const nativeSetAttribute = menu.setAttribute.bind(menu)
  menu.setAttribute = (name, value) => {
    if (name === MENU_ATTR && value === 'host-menu') throw new Error('menu restore failed')
    nativeSetAttribute(name, value)
  }
  menu.remove()
  assert.throws(() => mutate(h, [], [menu]), error => aggregateContains(error, 'menu restore failed'))
  menu.setAttribute = nativeSetAttribute

  capture(h, trigger)
  h.document.body.append(menu)
  mutate(h, [menu], [])
  assert.ok(menu.querySelector('input'), '已销毁 menu 的 mounted entry 必须删除，允许重新挂载')
  dispose()
  h.assertNoLeaks()
})

test('composer 10 次 install/mount/dispose 无残留', t => {
  const h = harness(t)
  const trigger = addTrigger(h, true)
  for (let index = 0; index < 10; index += 1) {
    const dispose = observeComposerToolMenus({ search: '搜索', empty: '无结果' })
    const { menu } = mountMenu(h, trigger, { project: true })
    dispose()
    menu.remove()
    h.assertNoLeaks()
  }
})
