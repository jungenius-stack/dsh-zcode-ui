/**
 * 用户轮操作行「悬停保持」（hover 边界闪烁修复）。
 *
 * 只能做行为断言，不能做几何断言：JSDOM 没有布局，rect 是 stub 的。
 * 真几何（贴死 0px、8px 带、零位移）由 CDP 活体验收（见交接包 scripts/probe-flicker.mjs）。
 */
import assert from 'node:assert/strict'
import test from 'node:test'
import { JSDOM } from 'jsdom'
import {
  ACTION_EDGE_HIT_ATTRIBUTE,
  ACTION_HOVER_HOLD_ATTRIBUTE,
  ACTION_HOVER_HOLD_STYLE_ID,
  installActionHoverHold,
} from '../src/client/action-hover-hold.ts'

const ROW_RECT = { left: 340, top: 100, right: 1188, bottom: 128, width: 848, height: 28, x: 340, y: 100 }
/** 最后一颗按钮的真实矩形：右缘与行右缘严格重合（这就是要修的那个 0px 贴死）。 */
const BUTTON_RECT = { left: 1160, top: 100, right: 1188, bottom: 128, width: 28, height: 28, x: 1160, y: 100 }

function harness() {
  const dom = new JSDOM(
    '<!doctype html><html><head></head><body><main data-conversation-scroll><div class="icaHSq_column">'
    + '<div class="icaHSq_flowItem" data-chat-flow-kind="user"><div class="ppByMG_actions"><button>删除</button></div></div>'
    + '</div></main></body></html>',
    { pretendToBeVisual: true },
  )
  const { window } = dom
  const row = window.document.querySelector('.icaHSq_flowItem')
  const button = row.querySelector('button')
  // 用固定 rect 替代布局：模拟宿主把最后一颗按钮贴死右边界的几何。
  row.getBoundingClientRect = () => ({ ...ROW_RECT })
  button.getBoundingClientRect = () => ({ ...BUTTON_RECT })
  const move = (x, y) => {
    const event = new window.MouseEvent('pointermove', { bubbles: true })
    Object.defineProperties(event, { clientX: { value: x }, clientY: { value: y } })
    window.document.dispatchEvent(event)
  }
  const frame = () => new Promise(resolve => window.requestAnimationFrame(() => resolve()))
  return { window, document: window.document, row, button, move, frame }
}

test('光标落在行右缘外的 8px 带内时保持显示，移开后释放', async () => {
  const { window, document, row, move, frame } = harness()
  const dispose = installActionHoverHold({ doc: document, win: window })
  try {
    assert.ok(document.getElementById(ACTION_HOVER_HOLD_STYLE_ID), '样式必须装上')

    // 行内：宿主 :hover 本来就算命中，这里同样保持
    move(900, 114); await frame()
    assert.equal(row.hasAttribute(ACTION_HOVER_HOLD_ATTRIBUTE), true, '行内应保持')

    // 右缘外 1px（宽度噪声最容易落到这里）
    move(1189, 114); await frame()
    assert.equal(row.hasAttribute(ACTION_HOVER_HOLD_ATTRIBUTE), true, '右缘外 1px 必须保持')

    // 右缘外 8px：边界上仍保持
    move(1196, 114); await frame()
    assert.equal(row.hasAttribute(ACTION_HOVER_HOLD_ATTRIBUTE), true, '8px 边界必须保持')

    // 右缘外 9px：超出保持带，释放
    move(1197, 114); await frame()
    assert.equal(row.hasAttribute(ACTION_HOVER_HOLD_ATTRIBUTE), false, '超出 8px 必须释放')

    // 下缘外 4px：同样保持（下边界也是贴死的）
    move(900, 132); await frame()
    assert.equal(row.hasAttribute(ACTION_HOVER_HOLD_ATTRIBUTE), true, '下缘外必须保持')

    // 左侧带不扩：行左缘外 20px（列内空白）不保持
    move(320, 114); await frame()
    assert.equal(row.hasAttribute(ACTION_HOVER_HOLD_ATTRIBUTE), false, '左侧不扩')
  } finally {
    dispose()
  }
})

test('卸载后清属性且不再响应，样式一并移除', async () => {
  const { window, document, row, move, frame } = harness()
  const dispose = installActionHoverHold({ doc: document, win: window })
  move(1189, 114); await frame()
  assert.equal(row.hasAttribute(ACTION_HOVER_HOLD_ATTRIBUTE), true)

  dispose()
  assert.equal(row.hasAttribute(ACTION_HOVER_HOLD_ATTRIBUTE), false, '卸载必须清属性')
  assert.equal(document.getElementById(ACTION_HOVER_HOLD_STYLE_ID), null, '卸载必须清样式')

  move(1189, 114); await frame()
  assert.equal(row.hasAttribute(ACTION_HOVER_HOLD_ATTRIBUTE), false, '卸载后不得再写属性')
})

test('同一时刻最多一条行被保持（行间空隙取最近的一条）', async () => {
  const dom = new JSDOM(
    '<!doctype html><html><head></head><body><main data-conversation-scroll><div class="icaHSq_column">'
    + '<div class="icaHSq_flowItem" data-chat-flow-kind="user" id="a"><div class="ppByMG_actions"><button>x</button></div></div>'
    + '<div class="icaHSq_flowItem" data-chat-flow-kind="user" id="b"><div class="ppByMG_actions"><button>y</button></div></div>'
    + '</div></main></body></html>',
    { pretendToBeVisual: true },
  )
  const { window } = dom
  const a = window.document.getElementById('a')
  const b = window.document.getElementById('b')
  a.getBoundingClientRect = () => ({ ...ROW_RECT })
  // 两条行的保持带重叠（a 下缘带 129..136、b 上缘带 130..184），指针落在重叠区时只保留最近的一条
  b.getBoundingClientRect = () => ({ ...ROW_RECT, top: 130, bottom: 158, y: 130 })
  const dispose = installActionHoverHold({ doc: window.document, win: window })
  try {
    const move = (x, y) => {
      const event = new window.MouseEvent('pointermove', { bubbles: true })
      Object.defineProperties(event, { clientX: { value: x }, clientY: { value: y } })
      window.document.dispatchEvent(event)
    }
    move(1189, 134); await new Promise(resolve => window.requestAnimationFrame(() => resolve()))
    const held = [a, b].filter(row => row.hasAttribute(ACTION_HOVER_HOLD_ATTRIBUTE))
    assert.equal(held.length, 1, '重叠区里不得两排同时亮起')
    assert.equal(held[0], b, '取到角点更近的那一条')
  } finally {
    dispose()
  }
})

test('最后一颗按钮被标记为命中扩展，卸载时清掉', async () => {
  const { window, document, row, button } = harness()
  const dispose = installActionHoverHold({ doc: document, win: window })
  assert.equal(button.hasAttribute(ACTION_EDGE_HIT_ATTRIBUTE), true, '安装时就该给最后一颗按钮打标记')
  assert.match(document.getElementById(ACTION_HOVER_HOLD_STYLE_ID).textContent, /data-dcu-edge-hit\]::after/)
  dispose()
  assert.equal(button.hasAttribute(ACTION_EDGE_HIT_ATTRIBUTE), false, '卸载必须清标记')
})

test('点击保护：落在按钮真实矩形外的点击被吞掉，矩形内的照常放行', async () => {
  const { window, document, button } = harness()
  const dispose = installActionHoverHold({ doc: document, win: window })
  let buttonClicks = 0
  const bubbled = []
  button.addEventListener('click', () => { buttonClicks += 1 })
  // 用冒泡终点观察：capture 阶段的吞掉要能阻止事件走到 target 的监听器
  const docBubble = () => { bubbled.push(1) }
  document.addEventListener('click', docBubble)
  try {
    const fire = (x, y, detail = 1) => {
      const event = new window.MouseEvent('click', { bubbles: true, cancelable: true, detail, clientX: x, clientY: y })
      button.dispatchEvent(event)
      return event.defaultPrevented
    }
    // 命中扩展区（右侧 8px，真实矩形外）——必须被吞掉，不能让「点删除」
    const preventedOut = fire(1194, 114)
    assert.equal(preventedOut, true, '扩展区点击必须 preventDefault')
    assert.equal(buttonClicks, 0, '扩展区点击不得触发按钮自己的处理')
    assert.equal(bubbled.length, 0, '扩展区点击不得继续冒泡')

    // 按钮真实矩形内——必须放行
    const preventedIn = fire(1180, 114)
    assert.equal(preventedIn, false, '矩形内点击必须放行')
    assert.equal(buttonClicks, 1, '矩形内点击必须触发按钮处理')
    assert.equal(bubbled.length, 1)

    // 键盘触发（detail=0，没有坐标）——必须放行
    const preventedKey = fire(0, 0, 0)
    assert.equal(preventedKey, false, '键盘触发必须放行')
    assert.equal(buttonClicks, 2)
  } finally {
    document.removeEventListener('click', docBubble)
    dispose()
  }
})
