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
