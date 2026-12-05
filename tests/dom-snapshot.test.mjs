/** 3.4-4b-1：DOM 快照簿契约测试。 */
import assert from 'node:assert/strict'
import test from 'node:test'
import { JSDOM } from 'jsdom'
import { DomSnapshotBook } from '../src/client/dom-snapshot.ts'

function element() {
  return new JSDOM('<!doctype html><html><body></body></html>').window.document.createElement('div')
}

function hasInlineProperty(style, property) {
  for (let index = 0; index < style.length; index += 1) {
    if (style.item(index) === property) return true
  }
  return false
}

function aggregateContains(error, message) {
  if (error instanceof AggregateError) return error.errors.some(item => aggregateContains(item, message))
  return error instanceof Error && error.message === message
}

test('属性快照区分 null、空字符串与普通字符串', () => {
  for (const original of [null, '', 'host-value']) {
    const target = element()
    if (original !== null) target.setAttribute('data-snapshot', original)
    const book = new DomSnapshotBook()
    book.captureAttribute(target, 'data-snapshot')
    target.setAttribute('data-snapshot', 'plugin')
    book.restoreAll()
    assert.equal(target.getAttribute('data-snapshot'), original)
  }
})

test('inline style 快照保留 value/priority，不存在时恢复为不存在', () => {
  const target = element()
  target.style.setProperty('--snapshot-value', 'host', 'important')
  const book = new DomSnapshotBook()
  book.captureInlineStyle(target, '--snapshot-value')
  book.captureInlineStyle(target, '--snapshot-missing')
  target.style.setProperty('--snapshot-value', 'plugin')
  target.style.setProperty('--snapshot-missing', 'plugin', 'important')
  book.restoreAll()

  assert.equal(target.style.getPropertyValue('--snapshot-value'), 'host')
  assert.equal(target.style.getPropertyPriority('--snapshot-value'), 'important')
  assert.equal(hasInlineProperty(target.style, '--snapshot-missing'), false)
})

test('restoreAll 单项异常不跳过其他项，最终仍清空快照簿', () => {
  const first = element()
  const second = element()
  first.setAttribute('data-snapshot', 'first-host')
  second.setAttribute('data-snapshot', 'second-host')
  const book = new DomSnapshotBook()
  book.captureAttribute(first, 'data-snapshot')
  book.captureAttribute(second, 'data-snapshot')
  first.setAttribute('data-snapshot', 'plugin')
  second.setAttribute('data-snapshot', 'plugin')

  const nativeSetAttribute = first.setAttribute.bind(first)
  first.setAttribute = (name, value) => {
    if (name === 'data-snapshot' && value === 'first-host') throw new Error('restore failed')
    nativeSetAttribute(name, value)
  }
  assert.throws(() => book.restoreAll(), error => aggregateContains(error, 'restore failed'))
  first.setAttribute = nativeSetAttribute
  assert.equal(second.getAttribute('data-snapshot'), 'second-host')

  // 快照簿已清空：再次捕获应记录当前物理值，而不是复用旧原值。
  first.setAttribute('data-snapshot', 'new-host')
  const recaptured = book.captureAttribute(first, 'data-snapshot')
  recaptured.restore()
  assert.equal(first.getAttribute('data-snapshot'), 'new-host')
})

test('owned node 在 parent/nextSibling 未变时由 restoreAll 移除', () => {
  const dom = new JSDOM('<!doctype html><html><body><main><i></i><section id="owned"></section><b></b></main></body></html>')
  const parent = dom.window.document.querySelector('main')
  const node = dom.window.document.getElementById('owned')
  const nextSibling = node.nextSibling
  const book = new DomSnapshotBook()
  book.ownNode(node, parent, nextSibling)
  book.restoreAll()
  assert.equal(node.parentNode, null)
})

test('宿主在同一 parent 内移动 owned node 后不误删', () => {
  const dom = new JSDOM('<!doctype html><html><body><main><i></i><section id="owned"></section><b></b></main></body></html>')
  const parent = dom.window.document.querySelector('main')
  const node = dom.window.document.getElementById('owned')
  const nextSibling = node.nextSibling
  const book = new DomSnapshotBook()
  book.ownNode(node, parent, nextSibling)

  parent.append(node)
  assert.equal(node.parentNode, parent)
  assert.notEqual(node.nextSibling, nextSibling)
  book.restoreAll()
  assert.equal(node.parentNode, parent)
})

test('siblingSensitive:false 的 owned node 同 parent 移动后仍移除', () => {
  const dom = new JSDOM('<!doctype html><html><body><main><i></i><section id="owned"></section><b></b></main></body></html>')
  const parent = dom.window.document.querySelector('main')
  const node = dom.window.document.getElementById('owned')
  const nextSibling = node.nextSibling
  const book = new DomSnapshotBook()
  book.ownNode(node, parent, nextSibling, { siblingSensitive: false })

  parent.append(node)
  assert.equal(node.parentNode, parent)
  assert.notEqual(node.nextSibling, nextSibling)
  book.restoreAll()
  assert.equal(node.parentNode, null)
})

test('owned node 父节点被替换后不误删', () => {
  const dom = new JSDOM('<!doctype html><html><body><main id="first"><section id="owned"></section></main><main id="second"></main></body></html>')
  const first = dom.window.document.getElementById('first')
  const second = dom.window.document.getElementById('second')
  const node = dom.window.document.getElementById('owned')
  const book = new DomSnapshotBook()
  book.ownNode(node, first, null)
  second.append(node)
  book.restoreAll()
  assert.equal(node.parentNode, second)
})

test('releaseNode 后 restoreAll 不再处理该节点', () => {
  const dom = new JSDOM('<!doctype html><html><body><main><section id="released"></section><section id="owned"></section></main></body></html>')
  const parent = dom.window.document.querySelector('main')
  const released = dom.window.document.getElementById('released')
  const owned = dom.window.document.getElementById('owned')
  const book = new DomSnapshotBook()
  const releasedSnapshot = book.ownNode(released, parent, null, { siblingSensitive: false })
  book.ownNode(owned, parent, null, { siblingSensitive: false })
  book.releaseNode(releasedSnapshot)
  book.restoreAll()
  assert.equal(released.parentNode, parent)
  assert.equal(owned.parentNode, null)
})

test('restoreDetached 只处理属性/inline style，不处理 owned node', () => {
  const dom = new JSDOM('<!doctype html><html><body><main><section id="owned"></section></main></body></html>')
  const parent = dom.window.document.querySelector('main')
  const node = dom.window.document.getElementById('owned')
  const book = new DomSnapshotBook()
  book.ownNode(node, parent, null)
  book.captureAttribute(node, 'data-snapshot')
  node.setAttribute('data-snapshot', 'plugin')

  book.restoreDetached(() => false)
  assert.equal(node.hasAttribute('data-snapshot'), false)
  assert.equal(node.parentNode, parent)
  book.restoreAll()
  assert.equal(node.parentNode, null)
})

test('restoreAll 移除 owned node 抛错时仍清空 Set', () => {
  const dom = new JSDOM('<!doctype html><html><body><main><section id="owned"></section></main></body></html>')
  const parent = dom.window.document.querySelector('main')
  const node = dom.window.document.getElementById('owned')
  const book = new DomSnapshotBook()
  const snapshot = book.ownNode(node, parent, null)
  const nativeRemoveChild = parent.removeChild.bind(parent)
  parent.removeChild = () => { throw new Error('remove failed') }
  assert.throws(() => book.restoreAll(), error => aggregateContains(error, 'remove failed'))
  parent.removeChild = nativeRemoveChild
  assert.equal(snapshot.removeIfOwned(), false)
})
