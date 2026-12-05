/** 3.4-4b-2：sidebar-width DOM 快照恢复回归。 */
import assert from 'node:assert/strict'
import test from 'node:test'
import { JSDOM } from 'jsdom'
import { createLifecycleHarness } from './helpers/lifecycle-harness.mjs'
import { observeSlimSidebar } from '../src/client/sidebar-width.ts'

function createDom() {
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', { pretendToBeVisual: true })
  dom.window.document.querySelector('body')
  return dom
}

function harness(t) {
  return createLifecycleHarness(t, { createDom: () => createDom() })
}

function addFrame(h, id, { collapsed = true, grid = '320px minmax(0px, 1fr) 0px', left = '320px', windowsWidth = '320px' } = {}) {
  const frame = h.document.createElement('div')
  frame.id = id
  frame.style.setProperty('grid-template-columns', grid, 'important')
  frame.style.setProperty('--dsh-windows-sidebar-width', windowsWidth, 'important')
  if (collapsed) frame.setAttribute('data-sidebar-collapsed', '')
  const handle = h.document.createElement('div')
  handle.setAttribute('data-side', 'sidebar')
  handle.style.setProperty('left', left, 'important')
  frame.append(handle)
  h.document.body.append(frame)
  return { frame, handle }
}

function bodyObserver(h) {
  return h.active.mutationObservers.find(record => record.targets.some(item => item.target === h.document.body))
}

test('sidebar collapsed dispose 恢复 grid/handle/Windows width 原值与 priority', t => {
  const h = harness(t)
  h.document.documentElement.setAttribute('data-windows-titlebar', '')
  const { frame, handle } = addFrame(h, 'frame')
  const dispose = observeSlimSidebar()
  assert.equal(frame.style.getPropertyValue('grid-template-columns'), '56px minmax(0px, 1fr) 0px')
  assert.equal(frame.style.getPropertyValue('--dsh-windows-sidebar-width'), '56px')

  dispose()
  assert.equal(frame.style.getPropertyValue('grid-template-columns'), '320px minmax(0px, 1fr) 0px')
  assert.equal(frame.style.getPropertyPriority('grid-template-columns'), 'important')
  assert.equal(handle.style.getPropertyValue('left'), '320px')
  assert.equal(handle.style.getPropertyPriority('left'), 'important')
  assert.equal(frame.style.getPropertyValue('--dsh-windows-sidebar-width'), '320px')
  assert.equal(frame.style.getPropertyPriority('--dsh-windows-sidebar-width'), 'important')
  h.assertNoLeaks()
})

test('sidebar expanded 启动后手柄重建，dispose 恢复当前 handle left 与 grid', t => {
  const h = harness(t)
  const { frame, handle: oldHandle } = addFrame(h, 'frame', { collapsed: false })
  const dispose = observeSlimSidebar()
  assert.equal(frame.style.getPropertyValue('grid-template-columns'), '264px minmax(0px, 1fr) 0px')
  assert.equal(oldHandle.style.getPropertyValue('left'), '264px')

  oldHandle.remove()
  const currentHandle = h.document.createElement('div')
  currentHandle.setAttribute('data-side', 'sidebar')
  currentHandle.style.setProperty('left', '999px', 'important')
  frame.append(currentHandle)
  dispose()

  assert.equal(frame.style.getPropertyValue('grid-template-columns'), '320px minmax(0px, 1fr) 0px')
  assert.equal(currentHandle.style.getPropertyValue('left'), '320px')
  assert.equal(currentHandle.style.getPropertyPriority('left'), 'important')
  assert.equal(oldHandle.style.getPropertyValue('left'), '320px')
  h.assertNoLeaks()
})

test('sidebar frame 切换恢复旧 frame、清理旧状态，新 frame 重新捕获', t => {
  const h = harness(t)
  h.document.documentElement.setAttribute('data-windows-titlebar', '')
  const old = addFrame(h, 'old', { grid: '300px minmax(0px, 1fr) 0px', left: '300px', windowsWidth: '300px' })
  const dispose = observeSlimSidebar()
  assert.equal(old.frame.style.getPropertyValue('grid-template-columns'), '56px minmax(0px, 1fr) 0px')

  old.frame.remove()
  const next = addFrame(h, 'next', { grid: '340px minmax(0px, 1fr) 0px', left: '340px', windowsWidth: '340px' })
  const observer = bodyObserver(h)
  assert.ok(observer)
  h.triggerMutation([{ type: 'childList', target: h.document.body, addedNodes: [next.frame], removedNodes: [old.frame] }], observer)
  h.flushAnimationFrames()

  assert.equal(old.frame.style.getPropertyValue('grid-template-columns'), '300px minmax(0px, 1fr) 0px')
  assert.equal(old.handle.style.getPropertyValue('left'), '300px')
  assert.equal(old.frame.style.getPropertyValue('--dsh-windows-sidebar-width'), '300px')
  assert.equal(next.frame.style.getPropertyValue('grid-template-columns'), '56px minmax(0px, 1fr) 0px')
  dispose()
  assert.equal(next.frame.style.getPropertyValue('grid-template-columns'), '340px minmax(0px, 1fr) 0px')
  assert.equal(next.handle.style.getPropertyValue('left'), '340px')
  assert.equal(next.frame.style.getPropertyValue('--dsh-windows-sidebar-width'), '340px')
  h.assertNoLeaks()
})

test('sidebar create 中途失败恢复已写样式，可重新安装', t => {
  const h = harness(t)
  h.document.documentElement.setAttribute('data-windows-titlebar', '')
  const { frame, handle } = addFrame(h, 'frame')
  const NativeMutationObserver = globalThis.MutationObserver
  globalThis.MutationObserver = class {
    observe() { throw new Error('sidebar observer failed') }
    disconnect() {}
  }
  try {
    assert.throws(() => observeSlimSidebar(), /sidebar observer failed/)
  } finally {
    globalThis.MutationObserver = NativeMutationObserver
  }
  assert.equal(frame.style.getPropertyValue('grid-template-columns'), '320px minmax(0px, 1fr) 0px')
  assert.equal(handle.style.getPropertyValue('left'), '320px')
  assert.equal(frame.style.getPropertyValue('--dsh-windows-sidebar-width'), '320px')
  assert.equal(h.active.mutationObservers.length, 0)
  h.assertNoLeaks()

  const dispose = observeSlimSidebar()
  dispose()
  h.assertNoLeaks()
})

test('sidebar teardown observer 异常仍恢复样式并清理状态', t => {
  const h = harness(t)
  h.document.documentElement.setAttribute('data-windows-titlebar', '')
  const { frame, handle } = addFrame(h, 'frame')
  const dispose = observeSlimSidebar()
  const observer = bodyObserver(h)
  assert.ok(observer)
  const nativeDisconnect = observer.disconnect.bind(observer)
  observer.disconnect = () => { throw new Error('observer disconnect failed') }
  assert.throws(() => dispose(), error => error instanceof AggregateError
    && error.errors.some(item => item instanceof Error && item.message === 'observer disconnect failed'))
  observer.disconnect = nativeDisconnect
  observer.disconnect()
  assert.equal(frame.style.getPropertyValue('grid-template-columns'), '320px minmax(0px, 1fr) 0px')
  assert.equal(handle.style.getPropertyValue('left'), '320px')
  assert.equal(frame.style.getPropertyValue('--dsh-windows-sidebar-width'), '320px')
  h.assertNoLeaks()

  const reinstall = observeSlimSidebar()
  reinstall()
  assert.equal(frame.style.getPropertyValue('grid-template-columns'), '320px minmax(0px, 1fr) 0px')
  h.assertNoLeaks()
})

test('sidebar 10 次 install/dispose 无残留', t => {
  const h = harness(t)
  h.document.documentElement.setAttribute('data-windows-titlebar', '')
  addFrame(h, 'frame')
  h.cycle(() => observeSlimSidebar(), 10)
})
