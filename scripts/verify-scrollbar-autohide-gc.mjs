/**
 * 3.4-4a-1 手动 GC 专项：验证 detached 滚动容器不会由 scrollbar controller 强引用。
 * 故意不接入 test:tools；仅使用 node --expose-gc 手动运行。
 */
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { installScrollbarAutohide } from '../src/client/scrollbar-autohide.ts'

if (typeof globalThis.gc !== 'function') {
  throw new Error('该脚本必须使用 node --expose-gc 运行')
}

const keys = [
  'window', 'document', 'navigator', 'Node', 'Element', 'HTMLElement',
  'Event', 'MouseEvent', 'MutationObserver', 'ResizeObserver',
  'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame',
]
const saved = new Map(keys.map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]))
const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', { pretendToBeVisual: true })
dom.window.document.querySelector('body')
dom.window.matchMedia = () => ({ matches: false })

function defineValue(key, value) {
  Object.defineProperty(globalThis, key, { configurable: true, writable: true, enumerable: true, value })
}

defineValue('window', dom.window)
defineValue('document', dom.window.document)
defineValue('navigator', dom.window.navigator)
defineValue('Node', dom.window.Node)
defineValue('Element', dom.window.Element)
defineValue('HTMLElement', dom.window.HTMLElement)
defineValue('Event', dom.window.Event)
defineValue('MouseEvent', dom.window.MouseEvent)
defineValue('MutationObserver', dom.window.MutationObserver)
defineValue('ResizeObserver', dom.window.ResizeObserver)
defineValue('getComputedStyle', dom.window.getComputedStyle.bind(dom.window))
defineValue('requestAnimationFrame', dom.window.requestAnimationFrame.bind(dom.window))
defineValue('cancelAnimationFrame', dom.window.cancelAnimationFrame.bind(dom.window))

let dispose
let container
try {
  dispose = installScrollbarAutohide()
  container = dom.window.document.createElement('div')
  container.setAttribute('data-conversation-scroll', '')
  dom.window.document.body.append(container)
  container.dispatchEvent(new dom.window.Event('scroll'))
  assert.equal(container.hasAttribute('data-dcu-scrollbar-active'), true)

  const weak = new WeakRef(container)
  container.remove()
  // 等待真实 MutationObserver 完成 detached prune；此后容器上的 active 标记应已清除。
  await new Promise(resolve => setTimeout(resolve, 20))
  assert.equal(container.hasAttribute('data-dcu-scrollbar-active'), false)
  container = null

  dispose()
  dispose = null

  let collected = false
  for (let attempt = 0; attempt < 20; attempt += 1) {
    globalThis.gc()
    await new Promise(resolve => setImmediate(resolve))
    collected = weak.deref() === undefined
    if (collected) break
  }
  assert.equal(collected, true, 'detached 滚动容器仍被 controller 强引用')
  console.log('scrollbar-autohide GC: PASS')
} finally {
  dispose?.()
  container = null
  dom.window.close()
  for (const [key, descriptor] of saved) {
    if (descriptor === undefined) delete globalThis[key]
    else Object.defineProperty(globalThis, key, descriptor)
  }
}
