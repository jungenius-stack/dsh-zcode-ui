/**
 * 3.4-2 Host sessionMove 端点生命周期接线。
 */
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, realpath, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { CODEX_UI_API_ENDPOINTS } from '../src/business-api.ts'
import { apply } from '../src/index.ts'
import { activateSessionMigrations, disposeSessionMigrations } from '../src/session-migration.ts'

const LOCK_KEY = Symbol.for('dsh-zcode-ui.session-migration.moving.v1')

/** 0.3 起路由声明 `auth: 'required'`，宿主把准入后的 Peer 作为 handler 末尾参数交付。 */
const ADMITTED_PEER = { principal: 'test-peer' }

function deferred() {
  let resolve
  const promise = new Promise(res => { resolve = res })
  return { promise, resolve }
}

function responseRecorder() {
  return {
    status: undefined,
    body: undefined,
    writeHead(status) { this.status = status },
    end(body) { this.body = body },
  }
}

async function harness(t, { deferLoad = false } = {}) {
  const root = await realpath(await mkdtemp(join(tmpdir(), 'dcu-session-host-')))
  const workspacePath = join(root, 'workspace')
  await mkdir(workspacePath, { recursive: true })
  const header = { id: 'session-1', cwd: workspacePath }
  const sourceRecord = { sessionIds: ['session-1'] }
  const targetRecord = { sessionIds: [] }
  const loadGate = deferred()
  const loadStarted = deferred()
  const source = {
    id: 'source', path: workspacePath, title: '源项目', record: sourceRecord,
    get sessionIds() { return sourceRecord.sessionIds },
    async attachSession() {},
    async detachSession(id) { sourceRecord.sessionIds = sourceRecord.sessionIds.filter(item => item !== id) },
    async insertSessionBefore() {},
  }
  const target = {
    id: 'target', path: workspacePath, title: '目标项目', record: targetRecord,
    get sessionIds() { return targetRecord.sessionIds },
    async attachSession(id) { if (!targetRecord.sessionIds.includes(id)) targetRecord.sessionIds.unshift(id) },
    async detachSession(id) { targetRecord.sessionIds = targetRecord.sessionIds.filter(item => item !== id) },
    async insertSessionBefore() {},
  }
  const routes = new Map()
  const effects = []
  const services = {
    webServer: {
      register(route) {
        routes.set(route.path, route)
        return () => { routes.delete(route.path) }
      },
    },
    agents: { get: () => undefined },
    sessions: {
      get: () => undefined,
      flush: async () => {},
      prepare: (id, prepared) => ({ id, header: prepared.meta, events: [...prepared.seed] }),
      enter: () => () => {},
    },
    sessionPersistence: {
      list: async () => [header],
      loadStored: async () => {
        loadStarted.resolve()
        if (deferLoad) await loadGate.promise
        return { meta: header, events: [] }
      },
    },
    workspaceRegistry: { list: () => [source, target] },
    tools: { getAll: () => [] },
  }
  const context = {
    inject() {},
    get(key) { return services[key] },
    effect(effect) {
      const dispose = effect()
      if (typeof dispose === 'function') effects.push(dispose)
    },
    emit() {},
    logger: { warn() {}, info() {} },
  }
  apply(context)
  t.after(async () => {
    loadGate.resolve()
    activateSessionMigrations()
    await disposeSessionMigrations(1_000).catch(() => {})
    await rm(root, { recursive: true, force: true })
    delete globalThis[LOCK_KEY]
  })
  const route = routes.get(CODEX_UI_API_ENDPOINTS.sessionMove)
  assert.ok(route)
  const invoke = async () => {
    const response = responseRecorder()
    await route.handler({
      method: 'POST',
      url: CODEX_UI_API_ENDPOINTS.sessionMove,
      headers: { host: 'dsh.example.test', origin: 'https://dsh.example.test', 'sec-fetch-site': 'same-origin', 'content-type': 'application/json' },
      async *[Symbol.asyncIterator]() { yield JSON.stringify({ sessionId: 'session-1', targetWorkspaceId: 'target' }) },
    }, response, ADMITTED_PEER)
    return response
  }
  return { routes, effects, invoke, loadGate, loadStarted }
}

test('sessionMove 停用响应使用明确 unavailable 响应体', async (t) => {
  const h = await harness(t)
  await disposeSessionMigrations()
  const response = await h.invoke()
  assert.equal(response.status, 503)
  assert.deepEqual(JSON.parse(response.body), {
    ok: false,
    code: 'session-move/unavailable',
    error: '插件正在停用，暂时无法移动会话。',
  })
})

test('catalogs effect dispose 异步等待在途迁移安全排空', async (t) => {
  const h = await harness(t, { deferLoad: true })
  const responsePromise = h.invoke()
  await h.loadStarted.promise
  let disposed = false
  const dispose = h.effects[0]().then(() => { disposed = true })
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(disposed, false)
  h.loadGate.resolve()
  const response = await responsePromise
  assert.equal(response.status, 200)
  await dispose
  assert.equal(disposed, true)
  assert.equal(h.routes.size, 0)
  assert.equal(globalThis[LOCK_KEY], undefined)
})
