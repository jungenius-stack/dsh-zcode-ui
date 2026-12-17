/**
 * 业务 REST 的准入边界（2026-12-15 按 DSH 0.2.2-rc.2 `connection-page-peer` 重写）。
 *
 * 0.3 之前：插件自己调 `connection.requestRejection(request)` 判 401/403。
 * 0.3 之后：该方法已随 BrowserAuth / admitConnection 一起移除，准入改由 WebServer 路由的
 * `auth` 策略承担——宿主在调用 handler 之前完成登录校验与来源检查，并把准入后的 Peer
 * 作为 handler 末尾参数交付。
 *
 * 因此本断言锁的是新的边界：
 *   1. 五条业务路由都显式声明 `auth: 'required'`（不靠默认值）；
 *   2. 宿主没交付 Peer（准入层未生效）时，handler 必须按 503 拒绝并留诊断日志，
 *      且必须在读取请求体、进入业务操作之前拒绝；
 *   3. 宿主交付 Peer 时，handler 正常放行（不再有插件自判的 401/403）。
 */
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { apply } from '../src/index.ts'

const expectedPaths = [
  '/api/dsh-codex-ui/connectors',
  '/api/dsh-codex-ui/dependencies',
  '/api/dsh-codex-ui/open-in-explorer',
  '/api/dsh-codex-ui/preferences',
  '/api/dsh-codex-ui/session-move',
]
const oldPrefix = '/api/michengai/codex-ui/'

type ResponseRecorder = {
  status?: number
  headers?: Record<string, string>
  body?: string
  writeHead(status: number, headers?: Record<string, string>): void
  end(body?: string): void
}
type Route = {
  kind: 'exact'
  path: string
  auth?: string
  handler(request: ReturnType<typeof createRequest>, response: ResponseRecorder, peer?: unknown): Promise<void>
}

const ADMITTED_PEER = { principal: 'test-peer' }
const authenticationWarnings: string[] = []
const routes = new Map<string, Route>()
const disposers: Array<() => void> = []
const directory = await mkdtemp(join(tmpdir(), 'dcu-business-rest-'))
const previousProfileDir = process.env.DSH_PROFILE_DIR
process.env.DSH_PROFILE_DIR = directory

const services: Record<string, unknown> = {
  webServer: {
    register(route: Route) {
      routes.set(route.path, route)
      return () => { routes.delete(route.path) }
    },
  },
  agents: { get: () => undefined },
  sessions: {
    get: () => undefined,
    flush: async () => {},
    prepare: () => { throw new Error('认证测试不应创建会话') },
    enter: () => { throw new Error('认证测试不应进入会话') },
  },
  sessionPersistence: {
    list: async () => [],
    readRaw: async () => undefined,
    loadStored: async () => undefined,
    locate: () => undefined,
  },
  tools: { getAll: () => [] },
  workspaceRegistry: { list: () => [{ path: directory }] },
}
const context = {
  inject() {},
  get(key: string) { return services[key] },
  effect(effect: () => void | (() => void)) {
    const dispose = effect()
    if (typeof dispose === 'function') disposers.push(dispose)
  },
  emit() {},
  logger: { warn(format: string) { authenticationWarnings.push(format) }, info() {} },
}

function createRequest(method: string, chunks: string[] = []) {
  return {
    method,
    url: '/',
    headers: {
      host: 'dsh.example.test',
      origin: 'https://dsh.example.test',
      'sec-fetch-site': 'same-origin',
      'content-type': 'application/json',
    },
    socket: { remoteAddress: '127.0.0.1' },
    async *[Symbol.asyncIterator]() { for (const chunk of chunks) yield chunk },
  }
}

async function invoke(path: string, method: string, peer: unknown, chunks: string[] = []) {
  const response: ResponseRecorder = {
    writeHead(status, headers) { response.status = status; response.headers = headers },
    end(body) { response.body = body },
  }
  const route = routes.get(path)
  assert.ok(route, `缺少业务路由 ${path}`)
  await route.handler({ ...createRequest(method, chunks), url: path }, response, peer)
  return response
}

try {
  apply(context as never)
  assert.deepEqual([...routes.keys()].sort(), expectedPaths.slice().sort())
  assert.equal([...routes.keys()].some(path => path.startsWith(oldPrefix)), false)

  // 1. 五条路由都必须显式声明 auth: 'required'
  for (const path of expectedPaths) {
    assert.equal(routes.get(path)?.auth, 'required', `${path} 必须显式声明 auth: 'required'`)
  }

  // 2. 宿主未交付 Peer ⇒ 503，且必须在读请求体之前拒绝
  for (const [path, method] of [
    [expectedPaths[0], 'GET'],
    [expectedPaths[1], 'GET'],
    [expectedPaths[2], 'POST'],
    [expectedPaths[3], 'GET'],
    [expectedPaths[4], 'POST'],
  ] as const) {
    let bodyRead = false
    const response: ResponseRecorder = {
      writeHead(status, headers) { response.status = status; response.headers = headers },
      end(body) { response.body = body },
    }
    await routes.get(path)!.handler({
      ...createRequest(method), url: path,
      async *[Symbol.asyncIterator]() { bodyRead = true; yield '{}' },
    }, response, undefined)
    assert.equal(response.status, 503, `${path} 在宿主未交付 Peer 时必须返回 503`)
    assert.equal(response.headers?.['cache-control'], 'no-store')
    assert.equal(bodyRead, false, `${path} 必须在读取请求体之前拒绝`)
  }
  const unavailableMove = await invoke(expectedPaths[4], 'POST', undefined)
  assert.deepEqual(JSON.parse(unavailableMove.body ?? '{}'), { ok: false, code: 'session-move/service-unavailable', error: '宿主认证服务暂不可用。' })
  assert.equal(authenticationWarnings.length > 0, true, '宿主准入层未生效必须记录服务端诊断日志')
  assert.match(authenticationWarnings.at(-1) ?? '', /准入 Peer/)

  // 3. 宿主交付 Peer ⇒ 正常放行（插件不再自判 401/403）
  const saved = await invoke(expectedPaths[3], 'PUT', ADMITTED_PEER, [JSON.stringify({ pinnedWorkspaceIds: [], workspaceGroups: [] })])
  assert.equal(saved.status, 200, '宿主已准入的请求必须放行')
  assert.equal((await invoke(expectedPaths[0], 'GET', ADMITTED_PEER)).status, 200, '连接器目录在准入后必须可用')
  assert.equal((await invoke(expectedPaths[1], 'GET', ADMITTED_PEER)).status, 200, '依赖面板在准入后必须可用')
} finally {
  for (const dispose of disposers.reverse()) await dispose()
  if (previousProfileDir === undefined) delete process.env.DSH_PROFILE_DIR
  else process.env.DSH_PROFILE_DIR = previousProfileDir
  await rm(directory, { recursive: true, force: true })
}
