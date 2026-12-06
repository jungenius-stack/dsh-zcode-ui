import { createRequire } from 'node:module'
import { act, createElement, type ReactNode } from 'react'
import { afterEach, expect, test, vi } from 'vitest'
import { AboutSection } from '../src/client/AboutSection.tsx'
import { ConnectorsSection, type ConnectorsSectionProps } from '../src/client/ConnectorsSection.tsx'
import { UserFacingError } from '../src/client/user-error.ts'

const createRoot = (createRequire(import.meta.url)('react-dom/client') as {
  createRoot: (container: Element) => { render: (node: ReactNode) => void; unmount: () => void }
}).createRoot

const reactActEnvironment = globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
reactActEnvironment.IS_REACT_ACT_ENVIRONMENT = true

class TestIntersectionObserver {
  static current: TestIntersectionObserver | undefined
  readonly root = null
  readonly rootMargin = '0px'
  readonly thresholds = [0.2]

  constructor(private readonly callback: IntersectionObserverCallback) {
    TestIntersectionObserver.current = this
  }

  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
  takeRecords(): IntersectionObserverEntry[] { return [] }

  emit(isIntersecting: boolean): void {
    this.callback([{ isIntersecting } as IntersectionObserverEntry], this as unknown as IntersectionObserver)
  }
}

async function flush(): Promise<void> {
  await act(async () => {
    await Promise.resolve()
    await new Promise(resolve => window.setTimeout(resolve, 0))
  })
}

afterEach(() => {
  TestIntersectionObserver.current = undefined
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

/** 文案函数直接回 key：断言里出现的就是插件自己的文案键，不掺翻译。 */
const T = ((key: string) => key) as never
const sessionStoreOf = (current?: string) => ({ getSnapshot: () => ({ current, ids: [], byId: {} }), subscribe: () => () => {} })

/** 一条真实形状的依赖状态（AboutSection 的 isDependencyStatus：id 在托管表里，包名/已安装/可更新齐全）。 */
const SKILLS = { id: 'skills', packageName: '@michengai/dsh-skills-manager', installed: true, updateAvailable: false, version: '1.2.3' }
const skillsResponse = () => new Response(JSON.stringify({ dependencies: [SKILLS] }), { status: 200 })

/** 挂载一个设置分区并等首轮请求落地；调用方在 finally 里 unmount。 */
async function mountSection(node: ReactNode) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  await act(async () => { root.render(node) })
  await flush()
  return { container, unmount: () => act(async () => { root.unmount() }) }
}

const failureAlert = (container: Element) => container.querySelector('.dcu-about-message[role="alert"]')?.textContent

test.each([401, 403, 503])('依赖读取 HTTP %s 显示专属提示而非通用失败', async status => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status })))
  const { container, unmount } = await mountSection(createElement(AboutSection, { t: T }))
  try {
    const expected = status === 401 ? 'errors.unauthorized' : status === 403 ? 'errors.forbidden' : 'errors.serviceUnavailable'
    expect(failureAlert(container)).toBe(expected)
  } finally { await unmount() }
})

test.each([404, 500])('依赖读取 HTTP %s 没有专属提示时回退通用失败', async status => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status })))
  const { container, unmount } = await mountSection(createElement(AboutSection, { t: T }))
  try {
    expect(failureAlert(container)).toBe('about.statusFailed')
    // 回退态不能顺带画出依赖行或骨架：那是「失败了却像在加载」。
    expect(container.querySelector('article.dcu-about-dependency')).toBeNull()
    expect(container.querySelector('[aria-label="about.loading"]')).toBeNull()
  } finally { await unmount() }
})

test.each([
  ['网络异常', () => Promise.reject(new Error('ECONNREFUSED'))],
  ['返回格式无效', () => Promise.resolve(new Response(JSON.stringify({ dependencies: [{ id: 'skills' }] }), { status: 200 }))],
])('依赖读取%s时回退通用失败', async (_name, respond) => {
  vi.stubGlobal('fetch', vi.fn(respond))
  const { container, unmount } = await mountSection(createElement(AboutSection, { t: T }))
  try { expect(failureAlert(container)).toBe('about.statusFailed') } finally { await unmount() }
})

test('依赖读取成功时渲染依赖行，不留加载骨架和失败提示', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => skillsResponse()))
  const { container, unmount } = await mountSection(createElement(AboutSection, { t: T }))
  try {
    const row = container.querySelector('article.dcu-about-dependency')
    expect(row, '就绪后必须画出依赖行，而不是停在骨架').not.toBeNull()
    expect(row?.textContent).toContain('@michengai/dsh-skills-manager · 1.2.3')
    expect(row?.querySelector('.dcu-about-status')?.getAttribute('data-installed')).toBe('true')
    expect(container.querySelector('[aria-label="about.loading"]')).toBeNull()
    expect(container.querySelector('.dcu-about-message')).toBeNull()
  } finally { await unmount() }
})

test('关于页已有数据刷新失败时保留已渲染的依赖行并显示非阻断提示', async () => {
  vi.stubGlobal('IntersectionObserver', TestIntersectionObserver)
  const fetcher = vi.fn()
    .mockResolvedValueOnce(skillsResponse())
    .mockRejectedValueOnce(new Error('网络暂时不可用'))
  vi.stubGlobal('fetch', fetcher)
  const { container, unmount } = await mountSection(createElement(AboutSection, { t: T }))
  try {
    expect(container.querySelectorAll('article.dcu-about-dependency')).toHaveLength(1)
    expect(container.textContent).not.toContain('about.refreshFailed')

    await act(async () => {
      TestIntersectionObserver.current?.emit(false)
      TestIntersectionObserver.current?.emit(true)
    })
    await flush()

    // 旧断言只查 `.dcu-about-dependencies` 非空：加载骨架也带这个类名，空列表同样算数——
    // 刷新失败时把列表清空它照样绿。现在查的是那一条依赖行还在、没退回骨架、也没变成失败态。
    expect(container.querySelectorAll('article.dcu-about-dependency')).toHaveLength(1)
    expect(container.querySelector('.dcu-about-dependency')?.textContent).toContain('@michengai/dsh-skills-manager · 1.2.3')
    expect(container.querySelector('[aria-label="about.loading"]')).toBeNull()
    expect(failureAlert(container)).toBeUndefined()
    expect(container.textContent).toContain('about.refreshFailed')
    expect(fetcher).toHaveBeenCalledTimes(2)
  } finally { await unmount() }
})

test.each([401, 403, 503])('连接器读取 HTTP %s 显示专属提示', async status => {
  vi.stubGlobal('fetch', vi.fn(async input => new Response('', { status: input === '/mcp-connector/ui/' ? 404 : status })))
  const { container, unmount } = await mountSection(createElement(ConnectorsSection, { sessionStore: sessionStoreOf('session-a') as never, startPromptSession: async () => {}, t: T }))
  try {
    const expected = status === 401 ? 'errors.unauthorized' : status === 403 ? 'errors.forbidden' : 'errors.serviceUnavailable'
    expect(container.querySelector('.dcu-connector-empty[role="alert"]')?.textContent).toBe(expected)
  } finally { await unmount() }
})

test('连接器读取 HTTP 500 没有专属提示时回退通用失败', async () => {
  vi.stubGlobal('fetch', vi.fn(async input => new Response('', { status: input === '/mcp-connector/ui/' ? 404 : 500 })))
  const { container, unmount } = await mountSection(createElement(ConnectorsSection, { sessionStore: sessionStoreOf('session-a') as never, startPromptSession: async () => {}, t: T }))
  try {
    expect(container.querySelector('.dcu-connector-empty[role="alert"]')?.textContent).toBe('connectors.failed')
    expect(container.querySelector('[aria-label="connectors.loading"]')).toBeNull()
  } finally { await unmount() }
})

test('连接器目录读取成功时渲染工具目录', async () => {
  const catalog = JSON.stringify({ connectors: [{ name: '文件系统', tools: [{ name: 'read_file', description: '读取文件' }] }] })
  vi.stubGlobal('fetch', vi.fn(async input => input === '/mcp-connector/ui/' ? new Response('', { status: 404 }) : new Response(catalog, { status: 200 })))
  const { container, unmount } = await mountSection(createElement(ConnectorsSection, { sessionStore: sessionStoreOf('session-a') as never, startPromptSession: async () => {}, t: T }))
  try {
    const connector = container.querySelector('article.dcu-connector')
    expect(connector, '目录读回后必须画出连接器卡片，而不是停在骨架').not.toBeNull()
    expect(connector?.textContent).toContain('文件系统')
    expect(container.querySelectorAll('.dcu-connector-tool')).toHaveLength(1)
    expect(container.querySelector('[role="alert"]')).toBeNull()
    expect(container.querySelector('[aria-label="connectors.loading"]')).toBeNull()
  } finally { await unmount() }
})

test('连接器市场使用 GET 探测并在成功后显示内嵌页面', async () => {
  const fetcher = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
    return new Response('', { status: init?.method === 'HEAD' ? 405 : 200 })
  })
  vi.stubGlobal('fetch', fetcher)
  const { container, unmount } = await mountSection(createElement(ConnectorsSection, { sessionStore: sessionStoreOf() as never, startPromptSession: async () => {}, t: T }))
  try {
    expect(fetcher).toHaveBeenCalledWith('/mcp-connector/ui/', expect.objectContaining({ method: 'GET' }))
    expect(container.querySelector('.dcu-connector-frame')).not.toBeNull()
  } finally { await unmount() }
})

const PROMPT_REQUEST_TYPE = 'mcp-connector:start-session'
const PROMPT_RESULT_TYPE = 'mcp-connector:start-session-result'
const REQUEST = { type: PROMPT_REQUEST_TYPE, requestId: 'req-1', prompt: '帮我接一个数据库' }

/**
 * 市场页 iframe 向父页面发 Prompt 请求的桥（ConnectorsSection.tsx 的 ConnectorMarket）。
 * iframe 里是第三方页面，什么 message 都可能发进来，所以来源、窗口、内容三项逐条试。
 */
async function mountMarket(startPromptSession: ConnectorsSectionProps['startPromptSession'] = async () => {}) {
  vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 200 })))
  const { container, unmount } = await mountSection(createElement(ConnectorsSection, { sessionStore: sessionStoreOf() as never, startPromptSession, t: T }))
  const frame = container.querySelector<HTMLIFrameElement>('iframe.dcu-connector-frame')!
  // 用一个假窗口顶替 iframe 的 contentWindow：event.source 的身份比对由测试完全掌控，不依赖 jsdom 的 iframe 窗口。
  const frameWindow = { postMessage: vi.fn() }
  Object.defineProperty(frame, 'contentWindow', { value: frameWindow, configurable: true })
  const send = async (data: unknown, init: { origin?: string; source?: unknown } = {}) => {
    await act(async () => {
      window.dispatchEvent(new MessageEvent('message', { data, origin: init.origin ?? window.location.origin, source: (init.source ?? frameWindow) as Window }))
    })
  }
  return { frameWindow, send, unmount }
}

test('市场 iframe 的合法 Prompt 请求：开新会话，并把成功结果回给同一个窗口', async () => {
  const startPromptSession = vi.fn(async () => {})
  const { frameWindow, send, unmount } = await mountMarket(startPromptSession)
  try {
    await send(REQUEST)
    expect(startPromptSession).toHaveBeenCalledTimes(1)
    expect(startPromptSession).toHaveBeenCalledWith('帮我接一个数据库')
    expect(frameWindow.postMessage).toHaveBeenCalledTimes(1)
    expect(frameWindow.postMessage).toHaveBeenCalledWith({ type: PROMPT_RESULT_TYPE, requestId: 'req-1', ok: true, message: 'connectors.promptReady' }, window.location.origin)
  } finally { await unmount() }
})

test.each([
  ['普通 Error 脱敏成通用提示', new Error('工作区还没准备好'), 'errors.generic'],
  ['UserFacingError 原样回传', new UserFacingError('请先选择工作区'), '请先选择工作区'],
])('Prompt 处理失败时把 %s 回给 iframe', async (_name, error, message) => {
  const { frameWindow, send, unmount } = await mountMarket(async () => { throw error })
  try {
    await send(REQUEST)
    expect(frameWindow.postMessage).toHaveBeenCalledWith({ type: PROMPT_RESULT_TYPE, requestId: 'req-1', ok: false, message }, window.location.origin)
    expect(JSON.stringify(frameWindow.postMessage.mock.calls)).not.toContain('工作区还没准备好')
  } finally { await unmount() }
})

test.each([
  ['别的 origin', { origin: 'https://evil.example' }],
  ['别的窗口', { source: {} }],
])('来自%s的 Prompt 请求被忽略：不开会话、不回复', async (_name, init) => {
  const startPromptSession = vi.fn(async () => {})
  const { frameWindow, send, unmount } = await mountMarket(startPromptSession)
  try {
    await send(REQUEST, init)
    expect(startPromptSession).not.toHaveBeenCalled()
    expect(frameWindow.postMessage).not.toHaveBeenCalled()
  } finally { await unmount() }
})

test.each([
  ['类型不对', { type: 'mcp-connector:other', requestId: 'req-1', prompt: 'x' }],
  ['没有 requestId', { type: PROMPT_REQUEST_TYPE, requestId: '', prompt: 'x' }],
  ['prompt 为空', { type: PROMPT_REQUEST_TYPE, requestId: 'req-1', prompt: '   ' }],
  ['不是对象', PROMPT_REQUEST_TYPE],
])('内容不合法的 message（%s）被忽略', async (_name, data) => {
  const startPromptSession = vi.fn(async () => {})
  const { frameWindow, send, unmount } = await mountMarket(startPromptSession)
  try {
    await send(data)
    expect(startPromptSession).not.toHaveBeenCalled()
    expect(frameWindow.postMessage).not.toHaveBeenCalled()
  } finally { await unmount() }
})

test('连接器页卸载时移除 message 监听', async () => {
  const removeListener = vi.spyOn(window, 'removeEventListener')
  const { unmount } = await mountMarket()
  await unmount()
  expect(removeListener.mock.calls.filter(call => call[0] === 'message')).toHaveLength(1)
})
