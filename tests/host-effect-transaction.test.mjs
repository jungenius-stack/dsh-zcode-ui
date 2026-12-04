/**
 * 3.4-1 catalogs effect 事务清理回归。
 *
 * 事务边界：只覆盖 catalogs effect 拥有的 ForegroundExplorer 与五个业务路由；
 * 不宣称 registerOnboardingSettings 或整个 apply() 原子回滚。
 */
import assert from 'node:assert/strict'
import test from 'node:test'
import { CODEX_UI_API_ENDPOINTS } from '../src/business-api.ts'
import { apply } from '../src/index.ts'
import { ForegroundExplorer } from '../src/native-explorer.ts'

const expectedPaths = [
  CODEX_UI_API_ENDPOINTS.connectors,
  CODEX_UI_API_ENDPOINTS.dependencies,
  CODEX_UI_API_ENDPOINTS.openInExplorer,
  CODEX_UI_API_ENDPOINTS.preferences,
  CODEX_UI_API_ENDPOINTS.sessionMove,
]

function makeContext({ register, effects = [] }) {
  const services = {
    webServer: { register },
    agents: { get: () => undefined },
    sessions: { get: () => undefined, flush: async () => {}, prepare: () => {}, enter: () => {} },
    sessionPersistence: { list: async () => [], readRaw: async () => undefined, loadStored: async () => undefined, locate: () => undefined },
    tools: { schemas: () => [] },
    workspaceRegistry: { list: () => [] },
  }
  return {
    inject() {},
    get(key) { return services[key] },
    effect(effect) {
      const dispose = effect()
      if (typeof dispose === 'function') effects.push(dispose)
    },
    emit() {},
    logger: { warn() {}, info() {} },
  }
}

test('正常注册五个路由，dispose 后全部移除并清理 Explorer', async (t) => {
  const routes = new Map()
  const effects = []
  let explorerDisposals = 0
  t.mock.method(ForegroundExplorer.prototype, 'dispose', function () { explorerDisposals += 1 })
  const context = makeContext({
    effects,
    register(route) {
      routes.set(route.path, route)
      return () => { routes.delete(route.path) }
    },
  })
  apply(context)
  assert.deepEqual([...routes.keys()].sort(), expectedPaths.slice().sort())
  assert.equal(effects.length, 1)
  await effects[0]()
  assert.equal(routes.size, 0)
  assert.equal(explorerDisposals, 1)
})

test('路由注册中途失败：回滚已注册路由并清理 Explorer', (t) => {
  const routes = new Map()
  const disposed = []
  let explorerDisposals = 0
  t.mock.method(ForegroundExplorer.prototype, 'dispose', function () { explorerDisposals += 1 })
  let registrations = 0
  const context = makeContext({
    register(route) {
      registrations += 1
      if (registrations === 3) throw new Error('register boom')
      routes.set(route.path, route)
      return () => { disposed.push(route.path); routes.delete(route.path) }
    },
  })
  assert.throws(() => apply(context), error => {
    assert.ok(error instanceof AggregateError)
    assert.match(error.errors[0]?.message ?? '', /register boom/)
    return true
  })
  assert.equal(routes.size, 0)
  assert.equal(disposed.length, 2)
  assert.equal(explorerDisposals, 1)
})

test('任一步清理抛错仍执行后续清理，最后聚合报告', async (t) => {
  const routes = new Map()
  const effects = []
  const calls = []
  let explorerDisposals = 0
  t.mock.method(ForegroundExplorer.prototype, 'dispose', function () { explorerDisposals += 1; calls.push('explorer') })
  const context = makeContext({
    effects,
    register(route) {
      routes.set(route.path, route)
      return () => {
        calls.push(route.path)
        routes.delete(route.path)
        if (route.path === CODEX_UI_API_ENDPOINTS.connectors) throw new Error('connectors cleanup boom')
        if (route.path === CODEX_UI_API_ENDPOINTS.preferences) throw new Error('preferences cleanup boom')
      }
    },
  })
  apply(context)
  await assert.rejects(() => effects[0](), error => {
    assert.ok(error instanceof AggregateError)
    assert.equal(error.errors.length, 2)
    assert.deepEqual(error.errors.map(item => item.message).sort(), ['connectors cleanup boom', 'preferences cleanup boom'])
    return true
  })
  assert.equal(routes.size, 0)
  assert.equal(explorerDisposals, 1)
  for (const path of expectedPaths) assert.ok(calls.includes(path), path)
})

test('正常 effect install/dispose 10 次无路由或 Explorer 残留', async (t) => {
  const routes = new Map()
  const effects = []
  let explorerDisposals = 0
  t.mock.method(ForegroundExplorer.prototype, 'dispose', function () { explorerDisposals += 1 })
  const context = makeContext({
    effects,
    register(route) {
      routes.set(route.path, route)
      return () => { routes.delete(route.path) }
    },
  })
  for (let index = 0; index < 10; index += 1) {
    apply(context)
    assert.equal(routes.size, 5)
    const dispose = effects.pop()
    await dispose()
    assert.equal(routes.size, 0)
  }
  assert.equal(effects.length, 0)
  assert.equal(explorerDisposals, 10)
})
