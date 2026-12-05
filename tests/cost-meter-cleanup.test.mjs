/**
 * 3.3b-2b-2：cost-meter chip 多 owner 生命周期与脱离 DOM 清理。
 */
import assert from 'node:assert/strict'
import test from 'node:test'
import { JSDOM } from 'jsdom'
import { observeCostMeterFooter } from '../src/client/cost-meter-chip.ts'

function harness(t, { originalCompact = null } = {}) {
  const dom = new JSDOM('<!doctype html><html><body><div class="cm-footer-stack"><span class="cm-peak-classic-chip">峰时</span></div></body></html>')
  const savedDocument = globalThis.document
  const savedObserver = globalThis.MutationObserver
  const observers = []
  class MockMutationObserver {
    constructor(callback) {
      this.callback = callback
      this.observed = []
      this.disconnectCount = 0
      observers.push(this)
    }
    observe(target, options) { this.observed.push({ target, options }) }
    disconnect() { this.disconnectCount += 1 }
  }
  globalThis.document = dom.window.document
  globalThis.MutationObserver = MockMutationObserver
  const chip = dom.window.document.querySelector('.cm-peak-classic-chip')
  if (originalCompact !== null) chip.setAttribute('data-dcu-cm-compact', originalCompact)
  let scrollWidth = 50
  const clientWidth = 100
  Object.defineProperty(chip, 'scrollWidth', { configurable: true, get: () => scrollWidth })
  Object.defineProperty(chip, 'clientWidth', { configurable: true, get: () => clientWidth })
  const disposers = []
  const install = () => {
    const dispose = observeCostMeterFooter()
    disposers.push(dispose)
    return dispose
  }
  const rootObserver = () => observers.find(observer => observer.observed.some(item => item.target === dom.window.document.body))
  const chipObserver = () => observers.find(observer => observer.observed.some(item => item.target === chip))
  t.after(() => {
    for (const dispose of disposers) dispose()
    dom.window.close()
    globalThis.document = savedDocument
    globalThis.MutationObserver = savedObserver
  })
  return {
    dom, chip, observers, install, rootObserver, chipObserver,
    setScrollWidth(value) { scrollWidth = value },
  }
}

test('安装两次，dispose 一次后 root/chip observer 仍工作', (t) => {
  const h = harness(t)
  const first = h.install()
  const second = h.install()
  assert.equal(h.observers.length, 2)
  first()
  assert.equal(h.rootObserver().disconnectCount, 0)
  assert.equal(h.chipObserver().disconnectCount, 0)
  h.setScrollWidth(200)
  h.chip.textContent = '峰时 · 很长的文本'
  h.chipObserver().callback([])
  assert.equal(h.chip.hasAttribute('data-dcu-cm-compact'), true)
  h.setScrollWidth(50)
  h.rootObserver().callback([])
  assert.equal(h.chip.hasAttribute('data-dcu-cm-compact'), false)
  second()
})

test('最后一次 dispose 后所有 observer 断开', (t) => {
  const h = harness(t)
  const first = h.install()
  const second = h.install()
  first()
  second()
  assert.equal(h.rootObserver().disconnectCount, 1)
  assert.equal(h.chipObserver().disconnectCount, 1)
})

test('COMPACT_ATTR 恢复原值', (t) => {
  const h = harness(t, { originalCompact: 'host-value' })
  const dispose = h.install()
  dispose()
  assert.equal(h.chip.getAttribute('data-dcu-cm-compact'), 'host-value')
})

test('chip 从 DOM 移除后 observer 被清理', (t) => {
  const h = harness(t, { originalCompact: 'host-value' })
  h.install()
  const oldObserver = h.chipObserver()
  h.chip.remove()
  h.rootObserver().callback([])
  assert.equal(oldObserver.disconnectCount, 1)
  assert.equal(h.chip.getAttribute('data-dcu-cm-compact'), 'host-value')
  h.dom.window.document.querySelector('.cm-footer-stack').append(h.chip)
  h.rootObserver().callback([])
  assert.equal(h.observers.length, 3)
  assert.equal(h.observers[2].disconnectCount, 0)
})

test('重新安装不重复 observer', (t) => {
  const h = harness(t)
  const first = h.install()
  first()
  const second = h.install()
  assert.equal(h.observers.length, 4)
  assert.equal(h.observers[0].disconnectCount, 1)
  assert.equal(h.observers[1].disconnectCount, 1)
  assert.equal(h.observers[2].disconnectCount, 0)
  assert.equal(h.observers[3].disconnectCount, 0)
  second()
})

test('dispose 幂等', (t) => {
  const h = harness(t)
  const dispose = h.install()
  dispose()
  assert.doesNotThrow(() => dispose())
  assert.equal(h.rootObserver().disconnectCount, 1)
  assert.equal(h.chipObserver().disconnectCount, 1)
})

test('正常溢出补偿行为不变', (t) => {
  const h = harness(t)
  h.install()
  assert.equal(h.chip.hasAttribute('data-dcu-cm-compact'), false)
  h.setScrollWidth(101)
  h.chipObserver().callback([])
  assert.equal(h.chip.hasAttribute('data-dcu-cm-compact'), false)
  h.setScrollWidth(102)
  h.chipObserver().callback([])
  assert.equal(h.chip.hasAttribute('data-dcu-cm-compact'), true)
  h.setScrollWidth(50)
  h.chipObserver().callback([])
  assert.equal(h.chip.hasAttribute('data-dcu-cm-compact'), false)
})

test('10 次 install/dispose 无 observer/属性残留', (t) => {
  const h = harness(t, { originalCompact: 'host-compact' })
  for (let index = 0; index < 10; index += 1) {
    const before = h.observers.length
    const dispose = h.install()
    assert.equal(h.observers.length, before + 2)
    dispose()
    assert.equal(h.observers[before].disconnectCount, 1)
    assert.equal(h.observers[before + 1].disconnectCount, 1)
    assert.equal(h.chip.getAttribute('data-dcu-cm-compact'), 'host-compact')
  }
})
