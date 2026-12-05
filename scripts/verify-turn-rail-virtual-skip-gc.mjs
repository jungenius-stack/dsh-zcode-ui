/**
 * 3.4-4a-2b 手动 GC 专项：验证 detached rail 与消息节点不会被 controller 强引用。
 * 故意不接入 test:tools；仅使用 node --expose-gc 手动运行。
 *
 * JSDOM 的选择器缓存会强引用 detached 节点，因此 GC 判据使用最小 DOM 双对象；
 * 真实 DOM 行为由 tests/turn-rail-virtual-skip-owners.test.mjs 覆盖。
 */
import assert from 'node:assert/strict'
import { dedupeTurnRails } from '../src/client/turn-rail-dedupe.ts'
import { installVirtualSkip, VIRTUAL_SKIP_FLAG } from '../src/client/virtual-skip.ts'

if (typeof globalThis.gc !== 'function') {
  throw new Error('该脚本必须使用 node --expose-gc 运行')
}

const KEEP = 'data-dcu-turn-rail-primary'
const STALE = 'data-dcu-turn-rail-stale'
const UNIT_ATTR = 'data-dcu-viskip'
const STYLE_ID = 'dsh-zcode-ui/virtual-skip.css'

class FakeElement {
  constructor() {
    this.attrs = new Map()
    this.children = []
    this.isConnected = true
  }
  getAttribute(name) { return this.attrs.get(name) ?? null }
  setAttribute(name, value) { this.attrs.set(name, String(value)) }
  removeAttribute(name) { this.attrs.delete(name) }
  hasAttribute(name) { return this.attrs.has(name) }
}

class FakeStyleElement extends FakeElement {
  constructor() {
    super()
    this.id = ''
    this.textContent = ''
  }
  remove() { this.isConnected = false }
}

const observers = []
class ManualMutationObserver {
  constructor(callback) {
    this.callback = callback
    this.disconnected = false
    observers.push(this)
  }
  observe() {}
  disconnect() { this.disconnected = true }
  takeRecords() { return [] }
}

const saved = new Map(['window', 'document', 'HTMLElement', 'MutationObserver']
  .map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]))

function defineValue(key, value) {
  Object.defineProperty(globalThis, key, { configurable: true, writable: true, enumerable: true, value })
}

function restoreGlobals() {
  for (const [key, descriptor] of saved) {
    if (descriptor === undefined) delete globalThis[key]
    else Object.defineProperty(globalThis, key, descriptor)
  }
}

function installGlobals(doc, win) {
  defineValue('window', win)
  defineValue('document', doc)
  defineValue('HTMLElement', FakeElement)
  defineValue('MutationObserver', ManualMutationObserver)
}

function createFrameWindow() {
  let sequence = 0
  const frames = new Map()
  return {
    requestAnimationFrame(callback) { frames.set(++sequence, callback); return sequence },
    cancelAnimationFrame(id) { frames.delete(id) },
    flush() {
      const batch = [...frames.values()]
      frames.clear()
      for (const callback of batch) callback(0)
    },
  }
}

async function assertCollected(weak, label) {
  // 不在循环中 deref：WeakRef.deref() 会把目标保留到当前 job 结束。
  for (let attempt = 0; attempt < 20; attempt += 1) {
    globalThis.gc()
    await new Promise(resolve => setImmediate(resolve))
  }
  assert.equal(weak.deref(), undefined, `${label} 仍被 controller 强引用`)
}

async function detachedRailWeakRef() {
  const rails = []
  const win = createFrameWindow()
  const doc = {
    documentElement: new FakeElement(),
    body: new FakeElement(),
    defaultView: win,
    querySelectorAll() { return rails },
  }
  installGlobals(doc, win)
  try {
    const dispose = dedupeTurnRails()
    const keeper = new FakeElement()
    const rail = new FakeElement()
    rails.push(keeper, rail)
    win.flush()
    assert.equal(keeper.getAttribute(KEEP), '')
    assert.equal(rail.getAttribute(STALE), '')

    const weak = new WeakRef(rail)
    rail.isConnected = false
    rails.splice(rails.indexOf(rail), 1)
    const observer = observers.at(-1)
    observer.callback([], observer)
    win.flush()
    assert.equal(rail.hasAttribute(KEEP), false)
    assert.equal(rail.hasAttribute(STALE), false)
    // 保持 controller 存活，先验证 detached prune 已释放目标，再由调用方 dispose。
    return { weak, dispose }
  } finally {
    restoreGlobals()
  }
}

async function detachedMessageWeakRef() {
  const messages = []
  for (let index = 0; index < 300; index += 1) messages.push(new FakeElement())
  const session = new FakeElement()
  session.children = messages
  session.getElementsByTagName = () => messages
  let style
  const doc = {
    documentElement: new FakeElement(),
    body: new FakeElement(),
    head: { appendChild(element) { element.isConnected = true; return element } },
    querySelector() { return session },
    querySelectorAll(selector) { return selector === 'style' && style !== undefined ? [style] : [] },
    createElement() { style = new FakeStyleElement(); return style },
  }
  const win = { localStorage: { getItem(key) { return key === VIRTUAL_SKIP_FLAG ? '1' : null } } }
  installGlobals(doc, win)
  try {
    const dispose = installVirtualSkip()
    assert.equal(style?.id, STYLE_ID)
    assert.equal(messages[0].getAttribute(UNIT_ATTR), '')

    const target = messages[0]
    const weak = new WeakRef(target)
    target.isConnected = false
    messages.shift()
    // 保持有效结构，避免 deactivate 替 prune 清理 Map，确保 GC 只验证 detached prune。
    messages.push(new FakeElement())
    const observer = observers.at(-1)
    observer.callback([], observer)
    assert.equal(target.hasAttribute(UNIT_ATTR), false)
    // 保持 controller 存活，先验证 detached prune 已释放目标，再由调用方 dispose。
    return { weak, dispose }
  } finally {
    restoreGlobals()
  }
}

const railCase = await detachedRailWeakRef()
try {
  await assertCollected(railCase.weak, 'detached turn rail')
} finally {
  railCase.dispose()
  observers.length = 0
}
console.log('turn-rail GC: PASS')

const messageCase = await detachedMessageWeakRef()
try {
  await assertCollected(messageCase.weak, 'detached virtual-skip message')
} finally {
  messageCase.dispose()
  observers.length = 0
}
console.log('virtual-skip GC: PASS')
