/**
 * 3.3a：主题信号归一化与皮肤选择器覆盖。
 */
import assert from 'node:assert/strict'
import test from 'node:test'
import { JSDOM } from 'jsdom'
import { resolveZCodeTheme } from '../src/client/theme-signal.ts'
import { syncZCodeTheme } from '../src/client/zcode-theme.ts'
import { renderSkinCss } from '../src/client/zcode-skin.ts'
import { ZCODE_DARK, ZCODE_LIGHT, renderTokenBlock } from '../src/client/zcode-tokens.ts'

function makeDoc({ bodyDark = false, rootDark = false, rootClass = '', bodyClass = '' } = {}) {
  const dom = new JSDOM('<!doctype html><html><body></body></html>')
  if (bodyDark) dom.window.document.body.setAttribute('data-ds-dark-theme', '')
  if (rootDark) dom.window.document.documentElement.setAttribute('data-ds-dark-theme', '')
  if (rootClass) dom.window.document.documentElement.className = rootClass
  if (bodyClass) dom.window.document.body.className = bodyClass
  return dom
}

const tick = () => new Promise(resolve => setTimeout(resolve, 0))

test('body-only dark → dark', () => {
  const dom = makeDoc({ bodyDark: true })
  assert.equal(resolveZCodeTheme(dom.window.document), 'dark')
})

test('root-only dark → dark', () => {
  const dom = makeDoc({ rootDark: true })
  assert.equal(resolveZCodeTheme(dom.window.document), 'dark')
})

test('root class theme-zai-dark → dark', () => {
  const dom = makeDoc({ rootClass: 'theme-zai-dark' })
  assert.equal(resolveZCodeTheme(dom.window.document), 'dark')
})

test('body class theme-zai-dark → dark', () => {
  const dom = makeDoc({ bodyClass: 'theme-zai-dark' })
  assert.equal(resolveZCodeTheme(dom.window.document), 'dark')
})

test('theme-zai-light + 系统深色 → light（不读 matchMedia）', () => {
  const dom = makeDoc({ rootClass: 'theme-zai-light' })
  dom.window.matchMedia = () => { throw new Error('不得读取 prefers-color-scheme') }
  assert.equal(resolveZCodeTheme(dom.window.document), 'light')
})

test('无信号 → light', () => {
  const dom = makeDoc()
  assert.equal(resolveZCodeTheme(dom.window.document), 'light')
})

test('生成的皮肤 CSS 含全部四种暗色选择器，且暗色块在浅色块之后', () => {
  const css = renderSkinCss()
  const darkSelectors = [
    ':root:root body[data-ds-dark-theme]',
    ':root:root[data-ds-dark-theme] body',
    ':root:root.theme-zai-dark body',
    ':root:root body.theme-zai-dark',
  ]
  for (const selector of darkSelectors) assert.ok(css.includes(selector), selector)
  const lightBlock = renderTokenBlock(':root:root body', ZCODE_LIGHT)
  const darkBlock = renderTokenBlock(darkSelectors.join(','), ZCODE_DARK)
  assert.ok(css.indexOf(lightBlock) >= 0)
  assert.ok(css.indexOf(darkBlock) > css.indexOf(lightBlock))
})

function specificity(selector) {
  const ids = (selector.match(/#[\w-]+/g) ?? []).length
  const classes = (selector.match(/\.[\w-]+|\[[^\]]+\]|:(?!:)[\w-]+/g) ?? []).length
  const elements = (selector.match(/(^|[\s>+~])([a-zA-Z][\w-]*)/g) ?? []).length
  return [ids, classes, elements]
}

function atLeast(a, b) {
  for (let index = 0; index < a.length; index += 1) {
    if (a[index] > b[index]) return true
    if (a[index] < b[index]) return false
  }
  return true
}

test('暗色选择器特异性不低于浅色', () => {
  const light = specificity(':root:root body')
  for (const selector of [
    ':root:root body[data-ds-dark-theme]',
    ':root:root[data-ds-dark-theme] body',
    ':root:root.theme-zai-dark body',
    ':root:root body.theme-zai-dark',
  ]) assert.equal(atLeast(specificity(selector), light), true, selector)
})

test('jsdom 集成：root 属性 → body 属性 → 移除，class 镜像正确', async () => {
  const dom = makeDoc({ rootDark: true })
  const previousDocument = globalThis.document
  const previousObserver = globalThis.MutationObserver
  globalThis.document = dom.window.document
  globalThis.MutationObserver = dom.window.MutationObserver
  const root = dom.window.document.documentElement
  const body = dom.window.document.body
  try {
    const dispose = syncZCodeTheme()
    assert.equal(root.classList.contains('theme-zai-dark'), true)

    root.removeAttribute('data-ds-dark-theme')
    body.setAttribute('data-ds-dark-theme', '')
    await tick()
    assert.equal(root.classList.contains('theme-zai-dark'), true)

    body.removeAttribute('data-ds-dark-theme')
    await tick()
    assert.equal(root.classList.contains('theme-zai-dark'), false)
    assert.equal(root.classList.contains('theme-zai-light'), true)
    dispose()
  } finally {
    globalThis.document = previousDocument
    globalThis.MutationObserver = previousObserver
  }
})
