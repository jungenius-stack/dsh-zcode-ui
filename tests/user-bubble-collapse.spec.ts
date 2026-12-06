// @vitest-environment jsdom
import { beforeEach, expect, test } from 'vitest'
import { syncUserBubble } from '../src/client/user-bubble-collapse.ts'

interface Fixture {
  bubble: HTMLElement
  content: HTMLElement
}

/**
 * 宿主结构（2026-12-07 实测 DSH 0.2.1-rc.2 真实会话）：
 *   [data-chat-flow-kind="user"] > [data-slot="conversation.chat.node"] > div > div.…bubble
 *
 * 关键教训：此前夹具用 `bubble.setAttribute('data-v4-user-input-bubble','')` 造标记，
 * 但真实宿主的气泡**只有哈希类名、没有 data 属性**——夹具替宿主满足了一个不存在的
 * 条件，于是单测全绿而线上样式与折叠功能整体失效。
 * 现在默认造真实结构；`legacy: true` 才造旧标记，用于覆盖兼容分支。
 */
function fixture(text: string, scrollHeight: number, options: { legacy?: boolean } = {}): Fixture {
  // 真实宿主气泡一定在会话滚动容器内（选择器第一段就是这个约束），夹具照此搭建。
  const scroll = document.createElement('div')
  scroll.setAttribute('data-conversation-scroll', '')
  const holder = document.createElement('div')
  holder.setAttribute('data-chat-flow-kind', 'user')
  const node = document.createElement('div')
  node.setAttribute('data-slot', 'conversation.chat.node')
  const row = document.createElement('div')
  const stack = document.createElement('div')
  const bubble = document.createElement('div')
  if (options.legacy === true) bubble.setAttribute('data-v4-user-input-bubble', '')
  else bubble.className = 'IzP3Va_bubble'
  const content = document.createElement('span')
  content.textContent = text
  Object.defineProperty(content, 'scrollHeight', { configurable: true, get: () => scrollHeight })
  bubble.append(content)
  stack.append(bubble)
  row.append(stack)
  node.append(row)
  holder.append(node)
  scroll.append(holder)
  document.body.append(scroll)
  return { bubble, content }
}

beforeEach(() => {
  document.body.innerHTML = ''
  document.documentElement.lang = 'zh-CN'
})

test('短气泡不折叠、不注入按钮', () => {
  const { bubble, content } = fixture('你好', 46)
  syncUserBubble(bubble)
  expect(bubble.hasAttribute('data-dcu-bubble-overflow')).toBe(false)
  expect(bubble.hasAttribute('data-dcu-bubble-state')).toBe(false)
  expect(content.style.maxHeight).toBe('')
  expect(bubble.querySelector('.dcu-bubble-toggle')).toBeNull()
})

test('长气泡折叠到 120px 并出现「展开」钮', () => {
  const { bubble, content } = fixture('很长', 1580)
  syncUserBubble(bubble)
  expect(bubble.getAttribute('data-dcu-bubble-overflow')).toBe('')
  expect(bubble.getAttribute('data-dcu-bubble-state')).toBe('collapsed')
  expect(content.style.maxHeight).toBe('120px')
  const toggle = bubble.querySelector<HTMLButtonElement>('.dcu-bubble-toggle')
  expect(toggle).not.toBeNull()
  expect(toggle?.getAttribute('aria-expanded')).toBe('false')
  expect(toggle?.getAttribute('aria-label')).toBe('展开')
})

test('折叠按钮可键盘聚焦（button + tabIndex 0 + aria 状态）', () => {
  const { bubble } = fixture('很长', 1580)
  syncUserBubble(bubble)
  const toggle = bubble.querySelector<HTMLButtonElement>('.dcu-bubble-toggle')
  expect(toggle).not.toBeNull()
  expect(toggle!.tagName).toBe('BUTTON')
  expect(toggle!.type).toBe('button')
  expect(toggle!.tabIndex).toBe(0)
  expect(toggle!.hasAttribute('aria-expanded')).toBe(true)
  expect(toggle!.getAttribute('aria-label')).toBe('展开')
})

test('点击展开取 max(scrollHeight,120)，再点收起', () => {
  const { bubble, content } = fixture('很长', 1580)
  syncUserBubble(bubble)
  const toggle = bubble.querySelector<HTMLButtonElement>('.dcu-bubble-toggle')!

  toggle.click()
  expect(bubble.getAttribute('data-dcu-bubble-state')).toBe('expanded')
  expect(content.style.maxHeight).toBe('1580px')
  expect(toggle.getAttribute('aria-expanded')).toBe('true')
  expect(toggle.getAttribute('aria-label')).toBe('收起')

  toggle.click()
  expect(bubble.getAttribute('data-dcu-bubble-state')).toBe('collapsed')
  expect(content.style.maxHeight).toBe('120px')
  expect(toggle.getAttribute('aria-expanded')).toBe('false')
})

test('溢出阈值是 120+1：121 折叠，120 不折叠', () => {
  const exact = fixture('刚好', 120)
  syncUserBubble(exact.bubble)
  expect(exact.bubble.hasAttribute('data-dcu-bubble-overflow')).toBe(false)

  const over = fixture('多一像素', 121)
  syncUserBubble(over.bubble)
  expect(over.bubble.hasAttribute('data-dcu-bubble-overflow')).toBe(false)

  const over2 = fixture('多两像素', 122)
  syncUserBubble(over2.bubble)
  expect(over2.bubble.hasAttribute('data-dcu-bubble-overflow')).toBe(true)
})

test('只处理用户气泡：不在 flow-kind=user 之下的 bubble 类节点不折叠、不标记', () => {
  // 2026-12-07 语义更新：判据从「有 data-v4 属性」改为「在 flow-kind=user 之下」。
  // 真实宿主的气泡没有 data 属性（只有哈希类名），旧判据在线上从不成立。
  // 这条用例改为验证：**位置不对**的 bubble 类节点必须被忽略。
  const scroll = document.createElement('div')
  scroll.setAttribute('data-conversation-scroll', '')
  const assistantFlow = document.createElement('div')
  assistantFlow.setAttribute('data-chat-flow-kind', 'assistant-step')
  const bubble = document.createElement('div')
  bubble.className = 'IzP3Va_bubble'
  const content = document.createElement('span')
  content.textContent = '回答尾部'
  Object.defineProperty(content, 'scrollHeight', { configurable: true, get: () => 1580 })
  bubble.append(content)
  assistantFlow.append(bubble)
  scroll.append(assistantFlow)
  document.body.append(scroll)

  syncUserBubble(bubble)
  expect(bubble.hasAttribute('data-dcu-bubble-overflow')).toBe(false)
  expect(bubble.hasAttribute('data-dcu-bubble-state')).toBe(false)
  expect(content.style.maxHeight).toBe('')
  expect(bubble.querySelector('.dcu-bubble-toggle')).toBeNull()
})

test('正文变化后回到折叠态', () => {
  const { bubble, content } = fixture('很长', 1580)
  syncUserBubble(bubble)
  bubble.querySelector<HTMLButtonElement>('.dcu-bubble-toggle')!.click()
  expect(bubble.getAttribute('data-dcu-bubble-state')).toBe('expanded')

  content.textContent = '很长，而且改了'
  syncUserBubble(bubble)
  expect(bubble.getAttribute('data-dcu-bubble-state')).toBe('collapsed')
  expect(content.style.maxHeight).toBe('120px')
})
