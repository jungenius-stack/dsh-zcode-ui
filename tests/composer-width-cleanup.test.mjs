/**
 * 3.4-6：observeHeroWidthHandles 的重复安装/卸载回归。
 *
 * 已知生产缺口：handles 的 10 个匿名 listener 未在 dispose 时 removeEventListener。
 * 本文件只验证 observer/style/handles 的清理与新身份；listener 缺口用 skip 用例留证，
 * 不在 3.4-6 顺手修改生产代码。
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

test('observeHeroWidthHandles 10 次 install/dispose 清理 observer/style/handles', t => {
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

    dispose()
    assert.equal(h.active.mutationObservers.length, before)
    assert.equal(h.document.querySelectorAll('[data-dcu-width-handle]').length, 0)
    assert.equal(h.document.querySelectorAll('head style').length, 0)
  }
})

test('已知缺口：dispose 后 hero handle listener 应为 0', { skip: 'observeHeroWidthHandles 只 remove 节点，未 removeEventListener；需单独生产修复' }, t => {
  const h = harness(t)
  const dispose = observeHeroWidthHandles('调整输入区宽度')
  assert.equal(h.active.listeners.length, 10)
  dispose()
  assert.equal(h.active.listeners.length, 0)
})
