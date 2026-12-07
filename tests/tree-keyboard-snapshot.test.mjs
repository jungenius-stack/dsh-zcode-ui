/** 3.4-4b-1：tree-keyboard 快照恢复与 detached/迟到回调回归。 */
import assert from 'node:assert/strict'
import test from 'node:test'
import { JSDOM } from 'jsdom'
import { createLifecycleHarness } from './helpers/lifecycle-harness.mjs'
import { installTreeKeyboard } from '../src/client/tree-keyboard.ts'

const KEEP = 'data-dcu-turn-rail-primary'
const UNUSED = 'data-unused'

function createDom() {
  const dom = new JSDOM(`<!doctype html><html><body>
    <div id="tree" role="tree">
      <div class="wrapper">
        <button id="first" role="treeitem" aria-level="9" tabindex="3">First</button>
        <div role="group">
          <div class="member"><div id="second" role="treeitem" tabindex="5">Second</div></div>
        </div>
      </div>
    </div>
  </body></html>`, { pretendToBeVisual: true })
  dom.window.document.querySelector('body')
  return dom
}

function harness(t) {
  return createLifecycleHarness(t, { createDom: () => createDom() })
}

function snapshot(target) {
  return {
    role: target.getAttribute('role'),
    level: target.getAttribute('aria-level'),
    tabindex: target.getAttribute('tabindex'),
  }
}

test('tree-keyboard dispose 恢复 role/aria-level/tabindex 原值', t => {
  const h = harness(t)
  const root = h.document.getElementById('tree')
  const wrapper = root.querySelector('.wrapper')
  const first = root.querySelector('#first')
  const second = root.querySelector('#second')
  const dispose = installTreeKeyboard(root)

  /*
   * 6.6 定稿：包裹层归一只标 presentation。
   * 曾改成 group，依据是「treeitem 的直接父级必须是 group」——那条前提已被实验推翻：
   * axe 的 getMissingContext 会穿透 presentation 与无名 div；真正断链的是
   * 「带 aria-label 的 presentation」（见 tests/tree-aria-parents.spec.ts）。
   */
  assert.equal(wrapper.getAttribute('role'), 'presentation')
  assert.equal(first.getAttribute('aria-level'), '1')
  assert.equal(first.getAttribute('tabindex'), '0')
  assert.equal(second.getAttribute('aria-level'), '2')
  dispose()

  assert.equal(wrapper.hasAttribute('role'), false)
  assert.deepEqual(snapshot(first), { role: 'treeitem', level: '9', tabindex: '3' })
  assert.deepEqual(snapshot(second), { role: 'treeitem', level: null, tabindex: '5' })
  h.assertNoLeaks()
})

test('tree-keyboard 多 owner 共享 observer/listener，最后 owner 恢复', t => {
  const h = harness(t)
  const root = h.document.getElementById('tree')
  const first = root.querySelector('#first')
  const firstOwner = installTreeKeyboard(root)
  const secondOwner = installTreeKeyboard(root)
  assert.equal(h.active.mutationObservers.length, 1)
  assert.equal(h.active.listeners.length, 2)

  firstOwner()
  assert.equal(first.getAttribute('aria-level'), '1')
  assert.equal(h.active.mutationObservers.length, 1)
  secondOwner()
  assert.equal(first.getAttribute('aria-level'), '9')
  h.assertNoLeaks()
})

test('tree-keyboard detached 节点恢复并释放，重新插入不继承旧插件属性', t => {
  const h = harness(t)
  const root = h.document.getElementById('tree')
  const second = root.querySelector('#second')
  const dispose = installTreeKeyboard(root)
  assert.equal(second.getAttribute('aria-level'), '2')

  second.remove()
  h.triggerMutation([{ type: 'childList', target: root, addedNodes: [], removedNodes: [second] }])
  assert.deepEqual(snapshot(second), { role: 'treeitem', level: null, tabindex: '5' })

  root.querySelector('[role="group"]').append(second)
  assert.deepEqual(snapshot(second), { role: 'treeitem', level: null, tabindex: '5' })
  h.triggerMutation([{ type: 'childList', target: root, addedNodes: [second], removedNodes: [] }])
  assert.equal(second.getAttribute('aria-level'), '2')
  dispose()
  h.assertNoLeaks()
})

test('tree-keyboard 节点替换后旧节点恢复，新节点捕获自己的原值', t => {
  const h = harness(t)
  const root = h.document.getElementById('tree')
  const first = root.querySelector('#first')
  const dispose = installTreeKeyboard(root)

  first.remove()
  const replacement = h.document.createElement('button')
  replacement.setAttribute('role', 'treeitem')
  replacement.setAttribute('aria-level', '7')
  replacement.setAttribute('tabindex', '4')
  root.prepend(replacement)
  h.triggerMutation([{ type: 'childList', target: root, addedNodes: [replacement], removedNodes: [first] }])
  assert.deepEqual(snapshot(first), { role: 'treeitem', level: '9', tabindex: '3' })
  assert.equal(replacement.getAttribute('aria-level'), '1')
  assert.equal(replacement.getAttribute('tabindex'), '0')

  dispose()
  assert.deepEqual(snapshot(replacement), { role: 'treeitem', level: '7', tabindex: '4' })
  h.assertNoLeaks()
})

test('tree-keyboard dispose 后迟到 observer callback 不改变 DOM/ARIA', t => {
  const h = harness(t)
  const root = h.document.getElementById('tree')
  const first = root.querySelector('#first')
  const wrapper = root.querySelector('.wrapper')
  const dispose = installTreeKeyboard(root)
  const observer = h.active.mutationObservers[0]
  assert.ok(observer)
  dispose()
  const before = {
    first: snapshot(first),
    wrapperRole: wrapper.getAttribute('role'),
  }

  observer.callback([], observer)
  assert.deepEqual(snapshot(first), before.first)
  assert.equal(wrapper.getAttribute('role'), before.wrapperRole)
  h.assertNoLeaks()
})

test('tree-keyboard create 失败恢复已写属性，可重新安装', t => {
  const h = harness(t)
  const root = h.document.getElementById('tree')
  const first = root.querySelector('#first')
  const wrapper = root.querySelector('.wrapper')
  // 假观察器继承夹具的记录型 MockMutationObserver：实例照常登记，只是 observe 必抛。
  // 2026-12-07（GLM 审计第 2 批）：原先换成不登记的裸 class，记录表永远是空的，
  // 下面「无残留 observer」那句断言恒真。
  const RecordingMutationObserver = globalThis.MutationObserver
  globalThis.MutationObserver = class extends RecordingMutationObserver {
    observe() { throw new Error('tree observer failed') }
  }
  try {
    assert.throws(() => installTreeKeyboard(root), /tree observer failed/)
  } finally {
    globalThis.MutationObserver = RecordingMutationObserver
  }
  assert.equal(wrapper.hasAttribute('role'), false)
  assert.deepEqual(snapshot(first), { role: 'treeitem', level: '9', tabindex: '3' })
  assert.equal(h.active.listeners.length, 0)
  // observer 在 observe 抛错前已经 new 出来：它必须被 disconnect，否则是一处无人持有的监听。
  assert.equal(h.records.mutationObservers.length, 1)
  assert.equal(h.active.mutationObservers.length, 0)
  h.assertNoLeaks()

  const dispose = installTreeKeyboard(root)
  dispose()
  h.assertNoLeaks()
})

test('tree-keyboard 10 次 install/dispose 无残留', t => {
  const h = harness(t)
  const root = h.document.getElementById('tree')
  h.cycle(() => installTreeKeyboard(root), 10)
})

test('tree-keyboard 不写入无关属性', t => {
  const h = harness(t)
  const root = h.document.getElementById('tree')
  root.setAttribute(KEEP, 'host')
  root.setAttribute(UNUSED, 'host')
  const dispose = installTreeKeyboard(root)
  dispose()
  assert.equal(root.getAttribute(KEEP), 'host')
  assert.equal(root.getAttribute(UNUSED), 'host')
  h.assertNoLeaks()
})
