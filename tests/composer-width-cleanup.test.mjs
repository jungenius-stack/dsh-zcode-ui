/**
 * 3.4-6：observeHeroWidthHandles 的重复安装/卸载回归。
 */
import assert from 'node:assert/strict'
import test from 'node:test'
import { JSDOM } from 'jsdom'
import { createLifecycleHarness } from './helpers/lifecycle-harness.mjs'
import { observeHeroWidthHandles } from '../src/client/composer-width.ts'

function createDom() {
  const dom = new JSDOM('<!doctype html><html><head></head><body><section data-phase="hero"><div data-conversation-scroll></div></section></body></html>', { pretendToBeVisual: true })
  dom.window.document.querySelector('body')
  return dom
}

function harness(t) {
  return createLifecycleHarness(t, { createDom: () => createDom() })
}

test('observeHeroWidthHandles 10 次 install/dispose 清理 observer/style/handles/listener', t => {
  const h = harness(t)
  const identities = []
  for (let index = 0; index < 10; index += 1) {
    const before = h.active.mutationObservers.length
    const dispose = observeHeroWidthHandles('调整输入区宽度')
    assert.equal(h.active.mutationObservers.length, before + 1)
    const observer = h.active.mutationObservers[before]
    assert.ok(observer)
    assert.equal(identities.includes(observer), false)
    identities.push(observer)
    assert.equal(h.document.querySelectorAll('[data-dcu-width-handle]').length, 2)
    assert.equal(h.document.querySelectorAll('head style').length, 1)
    assert.equal(h.active.listeners.length, 10)

    dispose()
    assert.equal(h.active.mutationObservers.length, before)
    assert.equal(h.document.querySelectorAll('[data-dcu-width-handle]').length, 0)
    assert.equal(h.document.querySelectorAll('head style').length, 0)
    assert.equal(h.active.listeners.length, 0)
  }
  h.assertNoLeaks()
})

test('dispose 后 hero handle active listeners 为 0', t => {
  const h = harness(t)
  const dispose = observeHeroWidthHandles('调整输入区宽度')
  assert.equal(h.active.listeners.length, 10)
  dispose()
  assert.equal(h.active.listeners.length, 0)
  h.assertNoLeaks()
})

/*
 * 2026-12-16（DSH 0.3.0-rc.2）：0.3 的 [data-conversation-content] 带 data-conversation-variant；
 * hero 卡片固定 864 宽，而插件手柄按 640 定位且 z-index:8 通高，会盖住工作区选择按钮与输入区控件。
 * 检测到 0.3 宿主就不挂 hero 手柄（active 阶段由宿主原生 [data-width-handle] 负责）。
 */
test('0.3 宿主（data-conversation-variant）不挂 hero 宽度手柄，避免遮挡 hero 控件', t => {
  const h = createLifecycleHarness(t, { createDom: () => new JSDOM('<!doctype html><html><head></head><body><section data-phase="hero"><div data-conversation-content data-conversation-variant="main"><div data-conversation-scroll></div></div></section></body></html>', { pretendToBeVisual: true }) })
  const dispose = observeHeroWidthHandles('调整输入区宽度')
  // JSDOM 首次解析会挂 9 个 window 内部监听（focus/keydown 等），这里只比较手柄自身有没有新增监听。
  assert.equal(h.document.querySelectorAll('[data-dcu-width-handle]').length, 0)
  assert.equal(h.active.listeners.filter(entry => entry.type === 'pointerdown').length, 0, '0.3 宿主下不得挂 hero 手柄的指针监听')
  dispose()
  assert.equal(h.document.querySelectorAll('[data-dcu-width-handle]').length, 0)
})
