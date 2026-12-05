/**
 * 3.3b-1：style / attribute / theme class 的所有权与引用计数。
 */
import assert from 'node:assert/strict'
import test from 'node:test'
import { JSDOM } from 'jsdom'
import { installOwnedStyle } from '../src/client/owned-style.ts'
import { installOwnedAttribute } from '../src/client/owned-attribute.ts'
import { installOwnedDynamicAttribute } from '../src/client/owned-dynamic-attribute.ts'
import { installOwnedClasses } from '../src/client/owned-classes.ts'
import { installSkin, SKIN_ATTRIBUTE, SKIN_VERSION } from '../src/client/zcode-skin.ts'
import { installThemeStyle, syncZCodeTheme } from '../src/client/zcode-theme.ts'
import { installComposerVisuals, COMPOSER_VISUALS_STYLE_ID } from '../src/client/composer-visuals.ts'
import { installConversationLayout } from '../src/client/conversation-layout.ts'

function dom() {
  return new JSDOM('<!doctype html><html><head></head><body></body></html>')
}

test('style 安装两次，dispose 一次后仍存在，第二次后删除', () => {
  const { document } = dom().window
  const first = installOwnedStyle(document, { id: 'owned-style' }, 'a{}')
  const second = installOwnedStyle(document, { id: 'owned-style' }, 'a{}')
  assert.equal(document.querySelectorAll('#owned-style').length, 1)
  first()
  assert.equal(document.querySelectorAll('#owned-style').length, 1)
  second()
  assert.equal(document.querySelectorAll('#owned-style').length, 0)
})

test('style 内容冲突会更新并告警', () => {
  const { document } = dom().window
  const warnings = []
  const originalWarn = console.warn
  console.warn = message => warnings.push(message)
  try {
    const first = installOwnedStyle(document, { dataPluginCss: 'conflict' }, 'a{}')
    const second = installOwnedStyle(document, { dataPluginCss: 'conflict' }, 'b{}')
    assert.equal(document.querySelector('style[data-plugin-css="conflict"]').textContent, 'b{}')
    assert.ok(warnings.some(message => message.includes('内容冲突')))
    first()
    assert.equal(document.querySelector('style[data-plugin-css="conflict"]').textContent, 'b{}')
    second()
  } finally {
    console.warn = originalWarn
  }
})

test('attribute 安装两次，最后一次 dispose 恢复原值', () => {
  const { document } = dom().window
  const element = document.documentElement
  element.setAttribute('data-owner-test', 'original')
  const first = installOwnedAttribute(element, 'data-owner-test', 'first')
  const second = installOwnedAttribute(element, 'data-owner-test', 'second')
  first()
  assert.equal(element.getAttribute('data-owner-test'), 'second')
  second()
  assert.equal(element.getAttribute('data-owner-test'), 'original')
})

test('dynamic attribute：set 默认空串，toggle 基于 owner 逻辑值，dispose 后 no-op', () => {
  const { document } = dom().window
  const element = document.createElement('div')
  const first = installOwnedDynamicAttribute(element, 'data-dynamic', 'resource/first')
  const second = installOwnedDynamicAttribute(element, 'data-dynamic', 'resource/second')

  first.set()
  assert.equal(element.getAttribute('data-dynamic'), '')
  first.toggle()
  assert.equal(element.getAttribute('data-dynamic'), null)
  first.toggle()
  assert.equal(element.getAttribute('data-dynamic'), '')

  first.remove()
  second.set('second')
  assert.equal(element.getAttribute('data-dynamic'), 'second')
  // first 的逻辑值是 null，即使物理属性是 second，toggle 也应写入空串。
  first.toggle()
  assert.equal(element.getAttribute('data-dynamic'), '')

  first.dispose()
  second.dispose()
  first.set('late')
  first.remove()
  first.toggle()
  assert.equal(element.getAttribute('data-dynamic'), null)
})

test('dynamic attribute：最后 owner 恢复 null、空字符串与普通原值', () => {
  const { document } = dom().window
  for (const original of [null, '', 'host-value']) {
    const element = document.createElement('div')
    if (original !== null) element.setAttribute('data-dynamic', original)
    const handle = installOwnedDynamicAttribute(element, 'data-dynamic', 'resource/original')
    handle.set('plugin')
    handle.dispose()
    assert.equal(element.getAttribute('data-dynamic'), original)
  }
})

test('dynamic attribute：单调 sequence 决定 last-writer-wins，非最后 writer dispose 不写物理属性', () => {
  const { document } = dom().window
  const element = document.createElement('div')
  element.setAttribute('data-dynamic', 'host')
  const writes = []
  const nativeSetAttribute = element.setAttribute.bind(element)
  const nativeRemoveAttribute = element.removeAttribute.bind(element)
  element.setAttribute = (name, value) => { writes.push(['set', name, value]); nativeSetAttribute(name, value) }
  element.removeAttribute = name => { writes.push(['remove', name]); nativeRemoveAttribute(name) }

  const first = installOwnedDynamicAttribute(element, 'data-dynamic', 'resource/first')
  const second = installOwnedDynamicAttribute(element, 'data-dynamic', 'resource/second')
  const third = installOwnedDynamicAttribute(element, 'data-dynamic', 'resource/third')
  first.set('first')
  second.set('second')
  third.set('third')
  assert.equal(element.getAttribute('data-dynamic'), 'third')

  third.dispose()
  assert.equal(element.getAttribute('data-dynamic'), 'second')
  const writesBeforeNonLastDispose = writes.length
  first.dispose()
  assert.equal(writes.length, writesBeforeNonLastDispose, '非最后 writer dispose 不得改写物理属性')
  assert.equal(element.getAttribute('data-dynamic'), 'second')

  // 相同值也必须递增 sequence 并执行写操作。
  const writesBeforeSameValue = writes.length
  second.set('second')
  assert.equal(writes.length, writesBeforeSameValue + 1)
  second.dispose()
  assert.equal(element.getAttribute('data-dynamic'), 'host')
})

test('dynamic attribute：尚未写操作时 dispose 非最后 owner 不改物理属性', () => {
  const { document } = dom().window
  const element = document.createElement('div')
  element.setAttribute('data-dynamic', 'host')
  const writes = []
  const nativeSetAttribute = element.setAttribute.bind(element)
  const nativeRemoveAttribute = element.removeAttribute.bind(element)
  element.setAttribute = (name, value) => { writes.push(['set', name, value]); nativeSetAttribute(name, value) }
  element.removeAttribute = name => { writes.push(['remove', name]); nativeRemoveAttribute(name) }

  const first = installOwnedDynamicAttribute(element, 'data-dynamic', 'resource/first')
  const second = installOwnedDynamicAttribute(element, 'data-dynamic', 'resource/second')
  first.dispose()
  assert.equal(writes.length, 0)
  assert.equal(element.getAttribute('data-dynamic'), 'host')
  second.dispose()
  assert.equal(element.getAttribute('data-dynamic'), 'host')
})

test('dynamic attribute：安装 owner 失败删除空 entry，可重新安装', () => {
  const { document } = dom().window
  const element = document.createElement('div')
  element.setAttribute('data-dynamic', 'host')
  const nativeMapSet = Map.prototype.set
  Map.prototype.set = function (key, value) {
    if (value && value.resourceKey === 'resource/fail') throw new Error('owner register failed')
    return nativeMapSet.call(this, key, value)
  }
  try {
    assert.throws(() => installOwnedDynamicAttribute(element, 'data-dynamic', 'resource/fail'), /owner register failed/)
  } finally {
    Map.prototype.set = nativeMapSet
  }

  const handle = installOwnedDynamicAttribute(element, 'data-dynamic', 'resource/ok')
  handle.set('plugin')
  handle.dispose()
  assert.equal(element.getAttribute('data-dynamic'), 'host')
})

test('dynamic attribute：恢复抛错仍清 registry，重新安装捕获新原值', () => {
  const { document } = dom().window
  const element = document.createElement('div')
  const first = installOwnedDynamicAttribute(element, 'data-dynamic', 'resource/first')
  first.set('plugin')
  const nativeRemoveAttribute = element.removeAttribute.bind(element)
  element.removeAttribute = () => { throw new Error('restore failed') }
  assert.throws(() => first.dispose(), /restore failed/)
  element.removeAttribute = nativeRemoveAttribute

  const second = installOwnedDynamicAttribute(element, 'data-dynamic', 'resource/second')
  second.dispose()
  assert.equal(element.getAttribute('data-dynamic'), 'plugin')
})

test('theme class 安装两次，最后一次 dispose 恢复原始 class', () => {
  const { document } = dom().window
  const root = document.documentElement
  root.className = 'host-root theme-zai-light'
  const apply = () => {
    root.classList.toggle('theme-zai-light', false)
    root.classList.toggle('theme-zai-dark', true)
    root.classList.toggle('dark', true)
  }
  const first = installOwnedClasses(root, ['theme-zai-light', 'theme-zai-dark', 'dark'], apply)
  const second = installOwnedClasses(root, ['theme-zai-light', 'theme-zai-dark', 'dark'], apply)
  first()
  assert.equal(root.classList.contains('theme-zai-dark'), true)
  second()
  assert.equal(root.classList.contains('theme-zai-dark'), false)
  assert.equal(root.classList.contains('theme-zai-light'), true)
  assert.equal(root.classList.contains('host-root'), true)
})

test('无重复 style，dispose 幂等', () => {
  const { document } = dom().window
  const first = installOwnedStyle(document, { id: 'once' }, 'a{}')
  const second = installOwnedStyle(document, { id: 'once' }, 'a{}')
  assert.equal(document.querySelectorAll('#once').length, 1)
  first()
  first()
  assert.equal(document.querySelectorAll('#once').length, 1)
  second()
  second()
  assert.equal(document.querySelectorAll('#once').length, 0)
})

test('composer/conversation layout 使用 owned style', () => {
  const { document } = dom().window
  const previousDocument = globalThis.document
  globalThis.document = document
  try {
    const composerFirst = installComposerVisuals()
    const composerSecond = installComposerVisuals()
    const conversationFirst = installConversationLayout()
    const conversationSecond = installConversationLayout()
    assert.equal(document.querySelectorAll(`#${COMPOSER_VISUALS_STYLE_ID}`).length, 1)
    assert.equal(document.querySelectorAll('#dcu-conversation-layout').length, 1)
    composerFirst()
    conversationFirst()
    assert.equal(document.querySelectorAll(`#${COMPOSER_VISUALS_STYLE_ID}`).length, 1)
    assert.equal(document.querySelectorAll('#dcu-conversation-layout').length, 1)
    composerSecond()
    conversationSecond()
    assert.equal(document.querySelectorAll(`#${COMPOSER_VISUALS_STYLE_ID}`).length, 0)
    assert.equal(document.querySelectorAll('#dcu-conversation-layout').length, 0)
  } finally {
    globalThis.document = previousDocument
  }
})

test('jsdom 集成：重复注册部分注销后保留，全部注销后恢复宿主原始状态', async () => {
  const instance = dom()
  const { document } = instance.window
  const root = document.documentElement
  root.className = 'host-root theme-zai-light'
  root.setAttribute(SKIN_ATTRIBUTE, 'host-skin')
  document.body.setAttribute('data-ds-dark-theme', '')
  const previousDocument = globalThis.document
  const previousObserver = globalThis.MutationObserver
  globalThis.document = document
  globalThis.MutationObserver = instance.window.MutationObserver
  try {
    const first = [
      installSkin(document),
      installThemeStyle(),
      installComposerVisuals(),
      installConversationLayout(),
      syncZCodeTheme(),
    ]
    const second = [
      installSkin(document),
      installThemeStyle(),
      installComposerVisuals(),
      installConversationLayout(),
      syncZCodeTheme(),
    ]
    const pluginStyles = () => document.querySelectorAll('style[data-plugin-css], #dcu-composer-visuals-style, #dcu-conversation-layout').length
    assert.equal(pluginStyles(), 4)
    assert.equal(root.getAttribute(SKIN_ATTRIBUTE), SKIN_VERSION)
    assert.equal(root.classList.contains('theme-zai-dark'), true)

    for (const dispose of first) dispose()
    assert.equal(pluginStyles(), 4)
    assert.equal(root.getAttribute(SKIN_ATTRIBUTE), SKIN_VERSION)
    assert.equal(root.classList.contains('theme-zai-dark'), true)

    for (const dispose of second) dispose()
    assert.equal(pluginStyles(), 0)
    assert.equal(root.getAttribute(SKIN_ATTRIBUTE), 'host-skin')
    assert.equal(root.classList.contains('theme-zai-dark'), false)
    assert.equal(root.classList.contains('theme-zai-light'), true)
    assert.equal(root.classList.contains('host-root'), true)
    assert.equal(document.body.hasAttribute('data-ds-dark-theme'), true)
  } finally {
    globalThis.document = previousDocument
    globalThis.MutationObserver = previousObserver
  }
})
