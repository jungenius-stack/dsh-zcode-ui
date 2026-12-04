/**
 * 3.4-2 会话迁移生命周期：activate/dispose、安全排空、drain timeout 与跨模块锁。
 */
import { mkdir, mkdtemp, realpath, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { SessionMigrationServices } from '../src/session-migration.ts'

const LOCK_KEY = Symbol.for('dsh-zcode-ui.session-migration.moving.v1')
const temporaryDirectories: string[] = []
const pendingMoves: Promise<unknown>[] = []
const deferredReleasers: Array<() => void> = []

beforeEach(() => { vi.resetModules() })
afterEach(async () => {
  for (const release of deferredReleasers.splice(0)) release()
  await Promise.allSettled(pendingMoves.splice(0))
  await Promise.all(temporaryDirectories.splice(0).map(path => rm(path, { recursive: true, force: true })))
  delete (globalThis as unknown as Record<symbol, unknown>)[LOCK_KEY]
  vi.resetModules()
})

function deferred() {
  let resolve!: () => void
  const promise = new Promise<void>(res => { resolve = res })
  deferredReleasers.push(resolve)
  return { promise, resolve }
}

function movingLockSize(): number {
  const registry = (globalThis as unknown as Record<symbol, unknown>)[LOCK_KEY] as Set<string> | undefined
  return registry?.size ?? 0
}

async function fixture(options: { deferLoad?: boolean; deferAttach?: boolean; failAttach?: boolean } = {}) {
  const root = await realpath(await mkdtemp(join(tmpdir(), 'dcu-session-lifecycle-')))
  temporaryDirectories.push(root)
  const workspacePath = join(root, 'workspace')
  await mkdir(workspacePath, { recursive: true })
  const header = { id: 'session-1', cwd: workspacePath }
  const sourceRecord = { sessionIds: ['session-1'] }
  const targetRecord = { sessionIds: [] as string[] }
  const loadGate = deferred()
  const attachGate = deferred()
  const loadStarted = deferred()
  const attachStarted = deferred()
  const source = {
    id: 'source', path: workspacePath, title: '源项目', record: sourceRecord,
    get sessionIds() { return sourceRecord.sessionIds },
    async attachSession() {},
    async detachSession(id: string) { sourceRecord.sessionIds = sourceRecord.sessionIds.filter(item => item !== id) },
    async insertSessionBefore() {},
  }
  const target = {
    id: 'target', path: workspacePath, title: '目标项目', record: targetRecord,
    get sessionIds() { return targetRecord.sessionIds },
    async attachSession(id: string) {
      attachStarted.resolve()
      if (options.deferAttach === true) await attachGate.promise
      if (options.failAttach === true) throw new Error('attach failed')
      if (!targetRecord.sessionIds.includes(id)) targetRecord.sessionIds.unshift(id)
    },
    async detachSession(id: string) { targetRecord.sessionIds = targetRecord.sessionIds.filter(item => item !== id) },
    async insertSessionBefore() {},
  }
  const services: SessionMigrationServices = {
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
        if (options.deferLoad === true) await loadGate.promise
        return { meta: header, events: [] }
      },
    },
    workspaceRegistry: { list: () => [source, target] },
  }
  return { services, loadGate, attachGate, loadStarted, attachStarted, sourceRecord, targetRecord }
}

async function loadMigration() {
  return await import('../src/session-migration.ts')
}

test('dispose 后新迁移返回 unavailable，且无锁残留', async () => {
  const migration = await loadMigration()
  const current = await fixture()
  await migration.disposeSessionMigrations()
  await expect(migration.moveSessionToWorkspace(current.services, 'session-1', 'target')).rejects.toMatchObject({ code: 'session-move/unavailable' })
  expect(movingLockSize()).toBe(0)
})

test('dispose 在 loadStored 阶段停止新请求并安全排空', async () => {
  const migration = await loadMigration()
  const current = await fixture({ deferLoad: true })
  const move = migration.moveSessionToWorkspace(current.services, 'session-1', 'target')
  pendingMoves.push(move)
  await current.loadStarted.promise
  let drained = false
  const drain = migration.disposeSessionMigrations(1_000).then(() => { drained = true })
  await expect(migration.moveSessionToWorkspace(current.services, 'session-1', 'target')).rejects.toMatchObject({ code: 'session-move/unavailable' })
  await Promise.resolve()
  expect(drained).toBe(false)
  current.loadGate.resolve()
  await expect(move).resolves.toMatchObject({ moved: true })
  await drain
  expect(movingLockSize()).toBe(0)
})

test('dispose 在项目记账阶段安全排空，不强制中断', async () => {
  const migration = await loadMigration()
  const current = await fixture({ deferAttach: true })
  const move = migration.moveSessionToWorkspace(current.services, 'session-1', 'target')
  pendingMoves.push(move)
  await current.attachStarted.promise
  const drain = migration.disposeSessionMigrations(1_000)
  current.attachGate.resolve()
  await expect(move).resolves.toMatchObject({ moved: true })
  await drain
  expect(movingLockSize()).toBe(0)
})

test('drain 总超时抛出 drain-timeout，旧事务继续且共享锁仍为 busy', async () => {
  const migration = await loadMigration()
  const current = await fixture({ deferLoad: true })
  const move = migration.moveSessionToWorkspace(current.services, 'session-1', 'target')
  pendingMoves.push(move)
  await current.loadStarted.promise
  await expect(migration.disposeSessionMigrations(10)).rejects.toMatchObject({ code: 'session-move/drain-timeout' })
  expect(movingLockSize()).toBe(1)

  vi.resetModules()
  const reloaded = await loadMigration()
  await expect(reloaded.moveSessionToWorkspace(current.services, 'session-1', 'target')).rejects.toMatchObject({ code: 'session-move/busy' })
  current.loadGate.resolve()
  await expect(move).resolves.toMatchObject({ moved: true })
  expect(movingLockSize()).toBe(0)
})

test('同一模块实例 dispose 后 activate 可重新接收迁移', async () => {
  const migration = await loadMigration()
  const first = await fixture()
  await expect(migration.moveSessionToWorkspace(first.services, 'session-1', 'target')).resolves.toMatchObject({ moved: true })
  await migration.disposeSessionMigrations()
  migration.activateSessionMigrations()
  const second = await fixture()
  await expect(migration.moveSessionToWorkspace(second.services, 'session-1', 'target')).resolves.toMatchObject({ moved: true })
  expect(movingLockSize()).toBe(0)
})

test('跨两个模块实例的并发迁移互斥', async () => {
  const first = await loadMigration()
  const current = await fixture({ deferLoad: true })
  const move = first.moveSessionToWorkspace(current.services, 'session-1', 'target')
  pendingMoves.push(move)
  await current.loadStarted.promise
  vi.resetModules()
  const second = await loadMigration()
  await expect(second.moveSessionToWorkspace(current.services, 'session-1', 'target')).rejects.toMatchObject({ code: 'session-move/busy' })
  current.loadGate.resolve()
  await move
  expect(movingLockSize()).toBe(0)
})

test('失败路径无锁残留', async () => {
  const migration = await loadMigration()
  const current = await fixture({ failAttach: true })
  await expect(migration.moveSessionToWorkspace(current.services, 'session-1', 'target')).rejects.toMatchObject({ code: 'session-move/accounting-failed' })
  expect(movingLockSize()).toBe(0)
})

test('正常迁移 10 次无锁残留', async () => {
  const migration = await loadMigration()
  for (let index = 0; index < 10; index += 1) {
    const current = await fixture()
    await expect(migration.moveSessionToWorkspace(current.services, 'session-1', 'target')).resolves.toMatchObject({ moved: true })
    expect(movingLockSize()).toBe(0)
  }
  await migration.disposeSessionMigrations()
})
