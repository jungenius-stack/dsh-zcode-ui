import { createRequire } from 'node:module'
import { act, createElement, type ReactNode } from 'react'
import { expect, test, vi } from 'vitest'
import { TurnNavigator } from '../src/client/TurnNavigator.tsx'

const createRoot = (createRequire(import.meta.url)('react-dom/client') as {
  createRoot: (container: Element) => { render: (node: ReactNode) => void; unmount: () => void }
}).createRoot

const reactActEnvironment = globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
reactActEnvironment.IS_REACT_ACT_ENVIRONMENT = true

async function renderNavigator(props: Record<string, unknown>) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  await act(async () => { root.render(createElement(TurnNavigator, props as never)) })
  return {
    container,
    links: () => [...container.querySelectorAll<HTMLButtonElement>('.dcu-turn-link')],
    unmount: async () => {
      await act(async () => { root.unmount() })
      container.remove()
    },
  }
}

test('alpha.5 尚未注入 useChat 时轮次导航安全返回空态', async () => {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  const snapshot = {
    sessionId: 'session-alpha',
    queue: [],
    pendingSubmissions: [],
    running: false,
    subagent: null,
    removed: false,
    openState: 'open',
    openError: null,
    hasMore: false,
    loadingOlder: false,
    promptError: null,
    blank: false,
    lastAgentError: null,
    promptAttempted: false,
    awaitingFirstTurn: false,
  }
  const useSession = <T,>(selector: (value: typeof snapshot) => T): T => selector(snapshot)

  try {
    await expect(act(async () => {
      root.render(createElement(TurnNavigator, {
        useSession,
        t: (key: string) => key,
      } as never))
    })).resolves.toBeUndefined()
    expect(container.querySelector('.dcu-turn-navigator')).toBeNull()
  } finally {
    await act(async () => { root.unmount() })
    container.remove()
  }
})

test('旧版 useSession.chat 仍可渲染轮次导航', async () => {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  const chat = {
    order: ['user-1'],
    nodes: {
      get: () => ({ key: 'user-1', kind: 'user', data: { content: [{ type: 'text', text: '旧版问题' }] } }),
    },
  }
  const useSession = <T,>(selector: (value: { chat: typeof chat }) => T): T => selector({ chat })

  try {
    await act(async () => {
      root.render(createElement(TurnNavigator, {
        useSession,
        t: (key: string) => key,
      } as never))
    })
    expect(container.querySelectorAll('.dcu-turn-link')).toHaveLength(1)
  } finally {
    await act(async () => { root.unmount() })
    container.remove()
  }
})

/*
 * 宿主契约：会话级槽位的标准 props 里带 useChat（dsh-client-ui-chat 的 SessionStandardProps），
 * 活体 DSH 0.2.1-rc.2 与最低支持版本 0.2.0-rc.2 都注入它。上面两条用例走的旧版 useSession.chat
 * 只在更早的宿主上出现。实现要是哪天忽略 useChat、退回旧版路径，当前宿主上一个刻度都画不出来，
 * 而只测旧版路径的用例照样绿。
 */
test('宿主给了 useChat 时按 ChatSnapshot 渲染：只收用户轮、摘要截断、首轮为当前', async () => {
  const long = '很'.repeat(80)
  const nodes: Record<string, { key: string; kind: string; data: { content?: unknown; blocks?: unknown } }> = {
    'user-1': { key: 'user-1', kind: 'user', data: { content: [{ type: 'text', text: '第一问' }] } },
    // 助手节点也带 content：过滤形同虚设时它会被算成一条轮次，链接数直接对上。
    'assistant-1': { key: 'assistant-1', kind: 'assistant', data: { content: [{ type: 'text', text: '回答' }], blocks: [] } },
    'user-2': { key: 'user-2', kind: 'user', data: { content: [{ type: 'image', source: 'a.png' }, { type: 'text', text: long }] } },
    'user-3': { key: 'user-3', kind: 'user', data: { content: [{ type: 'text', text: '第三问' }] } },
  }
  const chat = { order: ['user-1', 'assistant-1', 'user-2', 'user-3'], nodes: { get: (key: string) => nodes[key] } }
  const useChat = vi.fn(<T,>(selector: (snapshot: typeof chat) => T) => selector(chat))
  const useSession = vi.fn(<T,>(selector: (snapshot: object) => T) => selector({}))

  const view = await renderNavigator({
    useChat,
    useSession,
    t: (key: string, params?: { index: number; summary: string }) => key === 'turns.jump' && params ? `${params.index}:${params.summary}` : key,
  })
  try {
    const links = view.links()
    // 三条用户轮；助手节点不算。
    expect(links).toHaveLength(3)
    expect(links.map(link => link.getAttribute('aria-label'))).toEqual([
      '1:第一问',
      `2:${'很'.repeat(72)}…`,
      '3:第三问',
    ])
    expect(links.map(link => link.getAttribute('aria-current'))).toEqual(['true', null, null])
    expect(useChat).toHaveBeenCalled()
    expect(useSession, '有 useChat 时不得再走旧版 useSession.chat').not.toHaveBeenCalled()
  } finally {
    await view.unmount()
  }
})

test('order 里有查不到的节点键时跳过，不抛错', async () => {
  const nodes: Record<string, { key: string; kind: string; data: { content: unknown } }> = {
    'user-1': { key: 'user-1', kind: 'user', data: { content: [{ type: 'text', text: '唯一一问' }] } },
  }
  const chat = { order: ['missing-before', 'user-1', 'missing-after'], nodes: { get: (key: string) => nodes[key] } }
  const view = await renderNavigator({
    useChat: <T,>(selector: (snapshot: typeof chat) => T) => selector(chat),
    t: (key: string, params?: { index: number; summary: string }) => key === 'turns.jump' && params ? `${params.index}:${params.summary}` : key,
  })
  try {
    expect(view.links()).toHaveLength(1)
    expect(view.links()[0].getAttribute('aria-label')).toBe('1:唯一一问')
  } finally {
    await view.unmount()
  }
})

test('非用户节点即使 data 含 content 形状也不计入轮次', async () => {
  // 助手、工具结果、上下文消息都可能带 content 数组。只按「data.content 里有 text」过滤会多算，
  // 而 kind 过滤才是宿主契约（ChatNodeKind）。这里把各类非用户节点都摆上。
  const text = { content: [{ type: 'text', text: '不该成为轮次' }] }
  const nodes: Record<string, { key: string; kind: string; data: { content: unknown } }> = {
    'user-1': { key: 'user-1', kind: 'user', data: { content: [{ type: 'text', text: '真正的提问' }] } },
    'assistant-1': { key: 'assistant-1', kind: 'assistant-step', data: text },
    'tool-1': { key: 'tool-1', kind: 'tool', data: text },
    'context-1': { key: 'context-1', kind: 'context', data: text },
    'tail-1': { key: 'tail-1', kind: 'turn-tail', data: text },
  }
  const chat = { order: Object.keys(nodes), nodes: { get: (key: string) => nodes[key] } }
  const view = await renderNavigator({
    useChat: <T,>(selector: (snapshot: typeof chat) => T) => selector(chat),
    t: (key: string, params?: { index: number; summary: string }) => key === 'turns.jump' && params ? `${params.index}:${params.summary}` : key,
  })
  try {
    expect(view.links().map(link => link.getAttribute('aria-label'))).toEqual(['1:真正的提问'])
  } finally {
    await view.unmount()
  }
})
