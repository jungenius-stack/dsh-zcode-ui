/** 3.4-4b-2：composer-tool-menus DOM 快照与生命周期回归。 */
import assert from 'node:assert/strict'
import test from 'node:test'
import { JSDOM } from 'jsdom'
import { createLifecycleHarness } from './helpers/lifecycle-harness.mjs'
import { observeComposerToolMenus } from '../src/client/composer-tool-menus.ts'

const MENU_ATTR = 'data-dcu-tool-menu'
const FILTERED_ATTR = 'data-dcu-tool-filtered'
const STYLE_PROPERTIES = ['--dcu-tool-menu-x', '--dcu-tool-menu-y', '--dcu-tool-menu-height', '--dcu-tool-menu-shift', 'max-width']
const COPY = { search: '搜索', empty: '无结果' }

/**
 * 夹具按核实过的真实结构搭（2026-12-07，GLM 审计第 4 批）。
 *
 * 宿主 Menu（@deepseek-ai/dsh-client-ui-primitives 0.2.0-rc.2，lib/index.js 的
 * Menu / MenuSurface / renderEntry）：
 *
 *   div[role=menu]
 *     ├─ div[aria-hidden]                      材质层，菜单根的第一个子级
 *     ├─ div._viewport[role=presentation]
 *     │    └─ div（条目包裹层）> button[role=menuitem]
 *     └─ div                                   页脚
 *
 * 旧夹具把条目写成 viewport 的直接子按钮。搜索框的键盘处理找的是「直接子级里面的 button」，
 * 在旧夹具下永远找不到目标，键盘路径在单测里是死代码。
 *
 * 工具按钮：
 *   输入卡片  [data-conversation-scroll] > … > [data-composer-card] > … > button[aria-haspopup][aria-expanded]
 *            活体只读采集（2026-12-07）：三个真实工具按钮（加号 listbox / 模型芯片 menu / 第三方 dialog），
 *            都不是卡片的直接子级。
 *   工作区行  [data-conversation-scroll] > … > div._heroWorkspaceRow > button（宿主 WorkspaceChip，行的首个子级）
 *            宿主包 ConversationRoot.js：行在 scrollBody[data-conversation-scroll] 之内。
 *            这两条只有宿主包源码证据，没有在活体的 hero 页上看过。
 */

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

function toolButton(h) {
  const button = h.document.createElement('button')
  button.type = 'button'
  button.setAttribute('aria-haspopup', 'menu')
  button.setAttribute('aria-expanded', 'false')
  return button
}

function addTrigger(h, project = false) {
  const scroller = h.document.createElement('section')
  scroller.setAttribute('data-conversation-scroll', '')
  let trigger
  let sibling
  if (project) {
    const wrapper = h.document.createElement('div')
    wrapper.className = 'wSkVaW_heroWorkspaceRow'
    trigger = toolButton(h)
    wrapper.append(trigger)
    // 行内第二个按钮（工作区槽位里的动作钮）：不是首个子级，不算项目菜单的触发器。
    sibling = toolButton(h)
    sibling.textContent = 'slot action'
    wrapper.append(sibling)
    scroller.append(wrapper)
  } else {
    const card = h.document.createElement('div')
    card.setAttribute('data-composer-card', '')
    const bar = h.document.createElement('div')
    trigger = toolButton(h)
    bar.append(trigger)
    card.append(bar)
    scroller.append(card)
  }
  trigger.getBoundingClientRect = () => ({ top: 100, bottom: 140, left: 100, right: 140, width: 40, height: 40 })
  h.document.body.append(scroller)
  return { trigger, sibling }
}

function addMenu(h, { portal = false, rows = ['Alpha', 'Beta'] } = {}) {
  const menu = h.document.createElement('div')
  menu.setAttribute('role', 'menu')
  if (portal) menu.style.position = 'fixed'
  const material = h.document.createElement('div')
  material.setAttribute('aria-hidden', 'true')
  const viewport = h.document.createElement('div')
  viewport.className = 'xQ7bR2_viewport'
  viewport.setAttribute('role', 'presentation')
  for (const text of rows) {
    const wrap = h.document.createElement('div')
    wrap.className = 'xQ7bR2_itemWrap'
    const button = h.document.createElement('button')
    button.type = 'button'
    button.setAttribute('role', 'menuitem')
    button.textContent = text
    wrap.append(button)
    viewport.append(wrap)
  }
  const footer = h.document.createElement('div')
  menu.append(material, viewport, footer)
  menu.getClientRects = () => [{}]
  menu.getBoundingClientRect = () => ({ top: 100, bottom: 300, left: 100, right: portal ? 1300 : 400, width: portal ? 1200 : 300, height: 200 })
  h.document.body.append(menu)
  return { menu, viewport, rows: [...viewport.children], buttons: [...viewport.querySelectorAll('button')] }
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
  const { trigger } = addTrigger(h)
  const dispose = observeComposerToolMenus(COPY)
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

test('composer filtered 行：过滤真的改动属性，dispose 后精确恢复（删掉的补回、加上的清掉）', t => {
  const h = harness(t)
  const { trigger } = addTrigger(h, true)
  const dispose = observeComposerToolMenus(COPY)
  const { menu, rows } = mountMenu(h, trigger, { project: true })
  rows[0].setAttribute(FILTERED_ATTR, 'host-row')
  const input = menu.querySelector('input')
  assert.ok(input)
  // 2026-12-07（GLM 审计第 4 批）：旧用例查的是 Beta——不匹配的 Alpha 本来就带属性、匹配的 Beta
  // 本来就没有，插件对两行都是空操作，恢复逻辑对不对都会绿。查 Alpha 才两个方向都走到。
  input.value = 'Alpha'
  input.dispatchEvent(new h.window.Event('input', { bubbles: true }))
  assert.equal(rows[0].hasAttribute(FILTERED_ATTR), false, '匹配行上宿主原有的标记被插件摘掉')
  assert.equal(rows[1].getAttribute(FILTERED_ATTR), '', '不匹配行被插件加上标记')

  dispose()
  assert.equal(rows[0].getAttribute(FILTERED_ATTR), 'host-row', '宿主原有的标记必须原值恢复')
  assert.equal(rows[1].hasAttribute(FILTERED_ATTR), false, '插件加上的标记必须清掉')
  h.assertNoLeaks()
})

test('composer ResizeObserver dispose 后迟到 callback 不写样式', t => {
  const h = harness(t)
  const { trigger } = addTrigger(h)
  const dispose = observeComposerToolMenus(COPY)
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
  const { trigger } = addTrigger(h, true)
  const dispose = observeComposerToolMenus(COPY)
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

  const remount = observeComposerToolMenus(COPY)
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
  assert.equal(rows[0].hasAttribute(FILTERED_ATTR), false, '卸载后插件加上的过滤标记必须清掉')
  h.assertNoLeaks()
})

test('composer disconnected menu sync 清理属性/style/created nodes', t => {
  const h = harness(t)
  const { trigger } = addTrigger(h, true)
  const dispose = observeComposerToolMenus(COPY)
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
  const { trigger } = addTrigger(h, true)
  const dispose = observeComposerToolMenus(COPY)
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
  const { trigger } = addTrigger(h, true)
  const dispose = observeComposerToolMenus(COPY)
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
  const { trigger } = addTrigger(h, true)
  for (let index = 0; index < 10; index += 1) {
    const dispose = observeComposerToolMenus(COPY)
    const { menu } = mountMenu(h, trigger, { project: true })
    dispose()
    menu.remove()
    h.assertNoLeaks()
  }
})

test('composer 搜索框键盘：ArrowDown 聚焦第一个未过滤条目里的按钮，Enter 触发它', t => {
  const h = harness(t)
  const { trigger } = addTrigger(h, true)
  const dispose = observeComposerToolMenus(COPY)
  const { menu, buttons } = mountMenu(h, trigger, { project: true })
  const input = menu.querySelector('input')
  assert.ok(input)
  const clicked = []
  const listeners = buttons.map((button, index) => {
    const listener = () => { clicked.push(index) }
    button.addEventListener('click', listener)
    return [button, listener]
  })
  const press = key => {
    const event = new h.window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
    input.dispatchEvent(event)
    return event
  }
  input.focus()
  assert.equal(press('ArrowDown').defaultPrevented, true)
  assert.equal(h.document.activeElement, buttons[0])
  // 过滤掉第一行后，可选项变成第二行——条目是「包裹层 > 按钮」，不是 viewport 的直接子按钮。
  input.value = 'Beta'
  input.dispatchEvent(new h.window.Event('input', { bubbles: true }))
  assert.equal(press('ArrowDown').defaultPrevented, true)
  assert.equal(h.document.activeElement, buttons[1])
  press('Enter')
  assert.deepEqual(clicked, [1])
  // 收尾：用例自己加的监听要摘掉；jsdom 的 focus() 会排一个 0 延迟定时器，把假时钟推一下让它落定。
  for (const [button, listener] of listeners) button.removeEventListener('click', listener)
  dispose()
  h.advanceTimers(0)
  h.assertNoLeaks()
})

test('composer 用键盘打开工具按钮（Enter / 空格 / 下方向键）同样记下锚点', t => {
  const h = harness(t)
  const { trigger } = addTrigger(h)
  const dispose = observeComposerToolMenus(COPY)
  const keydown = key => trigger.dispatchEvent(new h.window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
  for (const key of ['Enter', ' ', 'ArrowDown']) {
    keydown(key)
    const { menu } = addMenu(h)
    mutate(h, [menu], [])
    assert.equal(menu.getAttribute(MENU_ATTR), 'inline', `按 ${key} 打开工具后，随后出现的菜单必须被挂载`)
    // 挂载后窗口即关闭；把假时钟推过 1 秒，下一轮从干净状态开始。
    h.advanceTimers(1000)
  }
  keydown('Escape')
  const { menu } = addMenu(h)
  mutate(h, [menu], [])
  assert.equal(menu.hasAttribute(MENU_ATTR), false, '不在名单里的键不记锚点')
  dispose()
  h.assertNoLeaks()
})

test('composer 锚点 1 秒后过期：过了窗口才出现的菜单不挂载', t => {
  const h = harness(t)
  const { trigger } = addTrigger(h)
  const dispose = observeComposerToolMenus(COPY)
  capture(h, trigger)
  h.advanceTimers(999)
  const late = addMenu(h)
  h.advanceTimers(2)
  mutate(h, [late.menu], [])
  assert.equal(late.menu.hasAttribute(MENU_ATTR), false, '过期后出现的菜单不得被接管')
  // 对照：窗口内出现的同一结构会被挂载。
  capture(h, trigger)
  const inTime = addMenu(h)
  mutate(h, [inTime.menu], [])
  assert.equal(inTime.menu.getAttribute(MENU_ATTR), 'inline')
  dispose()
  h.assertNoLeaks()
})

test('composer 点击前已在 DOM 里的菜单不被接管', t => {
  const h = harness(t)
  const { trigger } = addTrigger(h)
  const dispose = observeComposerToolMenus(COPY)
  const existing = addMenu(h)
  mutate(h, [existing.menu], [])
  assert.equal(existing.menu.hasAttribute(MENU_ATTR), false)
  capture(h, trigger)
  const fresh = addMenu(h)
  mutate(h, [fresh.menu], [])
  assert.equal(existing.menu.hasAttribute(MENU_ATTR), false, '点击前已存在的菜单不得被接管')
  assert.equal(fresh.menu.getAttribute(MENU_ATTR), 'inline')
  dispose()
  h.assertNoLeaks()
})

test('composer 嵌在别的菜单里的子菜单不单独挂载', t => {
  const h = harness(t)
  const { trigger } = addTrigger(h, true)
  const dispose = observeComposerToolMenus(COPY)
  const parent = mountMenu(h, trigger, { project: true })
  h.advanceTimers(1000)
  capture(h, trigger)
  // 宿主把子菜单渲染在条目包裹层里，仍在父菜单的 [role=menu] 之内。
  const submenu = h.document.createElement('div')
  submenu.setAttribute('role', 'menu')
  submenu.getClientRects = () => [{}]
  parent.rows[0].append(submenu)
  const fresh = addMenu(h)
  mutate(h, [submenu, fresh.menu], [])
  assert.equal(submenu.hasAttribute(MENU_ATTR), false, '子菜单不得被单独挂载')
  assert.equal(fresh.menu.getAttribute(MENU_ATTR), 'inline')
  dispose()
  h.assertNoLeaks()
})

test('composer 工作区行里只有首个子级按钮算项目菜单的触发器', t => {
  const h = harness(t)
  const { sibling } = addTrigger(h, true)
  const dispose = observeComposerToolMenus(COPY)
  const { menu } = mountMenu(h, sibling, {})
  assert.equal(menu.getAttribute(MENU_ATTR), 'inline', '仍是工具菜单，照常处理')
  assert.equal(menu.querySelector('input'), null, '非首个子级按钮打开的菜单不注入项目搜索框')
  assert.equal(menu.querySelector('[data-dcu-tool-empty]'), null)
  dispose()
  h.assertNoLeaks()
})

test('composer viewport 不是菜单根的直接子级时不注入搜索框', t => {
  const h = harness(t)
  const { trigger } = addTrigger(h, true)
  const dispose = observeComposerToolMenus(COPY)
  capture(h, trigger)
  const { menu, viewport } = addMenu(h)
  const layer = h.document.createElement('div')
  viewport.replaceWith(layer)
  layer.append(viewport)
  mutate(h, [menu], [])
  assert.equal(menu.getAttribute(MENU_ATTR), 'inline', '仍按工具菜单处理')
  assert.equal(menu.querySelector('input'), null, 'viewport 不是直接子级时不注入搜索框')
  dispose()
  h.assertNoLeaks()
})

/*
 * 2026-12-18（0.3 活体）：宿主语言包在插件 apply 之后才就绪，apply 时求值的文案会冻结成英文
 * （中文界面里项目菜单出现 "Search projects" / "No matching projects"）。
 * 文案改为字符串或取值函数：挂载时再求值，语言切换后新挂载的菜单拿到当前语言。
 */
test('项目菜单文案取值函数在挂载时求值：语言包晚于 apply 就绪也不冻结成英文', t => {
  const h = harness(t)
  const { trigger } = addTrigger(h, true)
  let locale = 'en'
  const dispose = observeComposerToolMenus({
    search: () => locale === 'zh' ? '搜索项目' : 'Search projects',
    empty: () => locale === 'zh' ? '没有匹配的项目' : 'No matching projects',
  })
  locale = 'zh'
  const { menu } = mountMenu(h, trigger, { project: true })
  const input = menu.querySelector('input')
  assert.ok(input)
  assert.equal(input.placeholder, '搜索项目', '搜索框占位符必须取挂载时的语言')
  assert.equal(input.getAttribute('aria-label'), '搜索项目')
  const empty = menu.querySelector('[data-dcu-tool-empty]')
  assert.ok(empty)
  assert.equal(empty.textContent, '没有匹配的项目', '空态文案必须取挂载时的语言')
  dispose()
  h.assertNoLeaks()
})
