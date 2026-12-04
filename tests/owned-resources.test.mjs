/**
 * 3.3b-1：style / attribute / theme class 的所有权与引用计数。
 */
import assert from 'node:assert/strict'
import test from 'node:test'
import { JSDOM } from 'jsdom'
import { installOwnedStyle } from '../src/client/owned-style.ts'
import { installOwnedAttribute } from '../src/client/owned-attribute.ts'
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
