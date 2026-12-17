import { mkdir, mkdtemp, readFile, realpath, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { moveSessionToWorkspace, persistedSessionHeader, SessionMoveError, type SessionMigrationServices } from '../src/session-migration.ts'

const temporaryDirectories: string[] = []

afterEach(async () => {
  const { rm } = await import('node:fs/promises')
  await Promise.all(temporaryDirectories.splice(0).map(path => rm(path, { recursive: true, force: true })))
  delete (globalThis as unknown as Record<symbol, unknown>)[Symbol.for('dsh-zcode-ui.session-migration.moving.v1')]
})

function movingLockSize(): number {
  const registry = (globalThis as unknown as Record<symbol, unknown>)[Symbol.for('dsh-zcode-ui.session-migration.moving.v1')] as Set<string> | undefined
  return registry?.size ?? 0
}

type FixtureOptions = {
  encodeFailure?: boolean
  emitFailure?: boolean
  failLoadStored?: boolean
  failTargetAttach?: boolean
  failEnter?: boolean
  failPlaceholderDetach?: boolean
  failPlaceholderDetachOnce?: boolean
  flushWritesEvent?: boolean
  live?: boolean
  persistence?: 'legacy' | 'handle'
  sameWorkspacePath?: boolean
  strictPersistenceOwner?: boolean
  usePersistencePrepare?: boolean
  withoutSessionStore?: boolean
  pendingWhenIdle?: boolean
}

async function fixture(options: FixtureOptions = {}) {
  // 必须 realpath：生产代码用 realpath(target.path) 规范化目标路径（src/session-migration.ts），
  // 而 macOS 的 tmpdir 是 /var/... 的符号链接，realpath 得到 /private/var/...。夹具若保留原始串，
  // 下面 sessionPersistence.locate 的 `meta.cwd === targetPath` 永远不成立 → 返回旧工件 →
  // 迁移守卫按设计拦下"同目录迁移"。Linux 上没有这个符号链接，所以上游 CI 从未暴露（见 §9）。
  const root = await realpath(await mkdtemp(join(tmpdir(), 'dcu-session-move-')))
  temporaryDirectories.push(root)
  const sourcePath = join(root, 'source-workspace')
  const targetPath = options.sameWorkspacePath === true ? sourcePath : join(root, 'target-workspace')
  const oldDirectory = join(root, 'artifacts', 'source', 'session-1')
  const newDirectory = join(root, 'artifacts', 'target', 'session-1')
  const oldArtifact = join(oldDirectory, 'session.jsonl')
  const newArtifact = join(newDirectory, 'session.jsonl')
  await Promise.all([mkdir(sourcePath, { recursive: true }), mkdir(targetPath, { recursive: true }), mkdir(oldDirectory, { recursive: true })])
  const header = { id: 'session-1', cwd: sourcePath, createdAt: '2026-09-03T00:00:00.000Z' }
  const event = { type: 'session/title', title: '迁移测试' }
  await writeFile(oldArtifact, `${JSON.stringify(header)}\n${JSON.stringify(event)}\n`, 'utf8')
  await writeFile(join(oldDirectory, 'attachment.bin'), '保留附件', 'utf8')

  const sourceRecord = { sessionIds: ['before', 'session-1', 'after'] }
  const targetRecord = { sessionIds: [] as string[] }
  const source = {
    id: 'source', path: sourcePath, title: '源项目', record: sourceRecord,
    get sessionIds() { return sourceRecord.sessionIds },
    async attachSession(id: string) { if (!sourceRecord.sessionIds.includes(id)) sourceRecord.sessionIds.unshift(id) },
    async detachSession(id: string) { sourceRecord.sessionIds = sourceRecord.sessionIds.filter(item => item !== id) },
    async insertSessionBefore(id: string, beforeId?: string) {
      const ids = sourceRecord.sessionIds.filter(item => item !== id)
      const index = beforeId === undefined ? ids.length : ids.indexOf(beforeId)
      ids.splice(index < 0 ? ids.length : index, 0, id)
      sourceRecord.sessionIds = ids
    },
  }
  const target = {
    id: 'target', path: targetPath, title: '目标项目', record: targetRecord,
    get sessionIds() { return targetRecord.sessionIds },
    async attachSession(id: string) {
      if (options.failTargetAttach === true) throw new Error('目标项目写入失败')
      if (!targetRecord.sessionIds.includes(id)) targetRecord.sessionIds.unshift(id)
    },
    async detachSession(id: string) { targetRecord.sessionIds = targetRecord.sessionIds.filter(item => item !== id) },
    async insertSessionBefore() {},
  }

  const store: NonNullable<SessionMigrationServices['sessions']['store']> = new Map()
  let originalDetachCalls = 0
  let preparationDisposeCalls = 0
  let placeholderDetachCalls = 0
  let persistenceOwnerActive = options.live === true
  const originalEntry: ReturnType<typeof store.get> = options.live === true
    ? {
        session: { id: 'session-1', header, events: [event] },
        announced: true,
        detach: () => {
          originalDetachCalls += 1
          persistenceOwnerActive = false
          store.delete('session-1')
        },
      }
    : undefined
  if (originalEntry !== undefined) store.set('session-1', originalEntry)

  const lifecycle: string[] = []
  const flushedEvent = { type: 'message', text: '刷新时写入的最后事件' }

  const services: SessionMigrationServices = {
    agents: {
      get: () => options.live === true ? {
        cancel: () => { lifecycle.push('cancel') },
        whenIdle: async () => {
          lifecycle.push('idle')
          if (options.pendingWhenIdle === true) await new Promise(() => {})
        },
        scope: { dispose: async () => { lifecycle.push('dispose') } },
      } : undefined,
      store: { delete: () => true },
    },
    sessions: {
      get: id => store.get(id)?.session,
      store: options.withoutSessionStore === true ? undefined : store,
      flush: async session => {
        lifecycle.push('flush')
        if (options.flushWritesEvent === true) {
          await writeFile(oldArtifact, `${JSON.stringify(header)}\n${JSON.stringify(event)}\n${JSON.stringify(flushedEvent)}\n`, 'utf8')
          ;(session.events as unknown[]).push(flushedEvent)
        }
      },
      prepare: (id, prepared) => ({ id, header: prepared.meta, events: [...prepared.seed] }),
      enter: session => {
        if (options.failEnter === true) throw new Error('session enter failed')
        if (options.strictPersistenceOwner === true && persistenceOwnerActive) {
          throw new Error(`session "${session.id}" already has a live persistence owner (gateway/internal)`)
        }
        persistenceOwnerActive = true
        const entry = {
          session,
          announced: false,
          detach: () => {
            placeholderDetachCalls += 1
            if (options.failPlaceholderDetach === true || (options.failPlaceholderDetachOnce === true && placeholderDetachCalls === 1)) throw new Error('placeholder detach failed')
            persistenceOwnerActive = false
            if (store.get(session.id) === entry) store.delete(session.id)
          },
        }
        store.set(session.id, entry)
        return entry.detach
      },
    },
    sessionPersistence: options.persistence === 'handle'
      ? {
          list: async () => [{ header, revision: 1 }],
          open: async (id: string) => {
            lifecycle.push('open')
            const moved = await exists(newArtifact)
            if (options.failLoadStored === true && moved) throw new Error('open after move failed')
            const content = await readPersistedText(moved ? newArtifact : oldArtifact)
            const lines = content.trimEnd().split('\n')
            const meta = JSON.parse(lines[0] ?? '{}')
            return {
              header: meta,
              inheritedEventCount: 0,
              read: async () => ({ events: lines.slice(1).map(line => JSON.parse(line)) }),
              close: async () => { lifecycle.push('close') },
            }
          },
          resolveCurrentLog: async () => await exists(newArtifact) ? newArtifact : oldArtifact,
          locate: (meta: { cwd?: string }) => ({ path: meta.cwd === targetPath && options.sameWorkspacePath !== true ? newArtifact : oldArtifact }),
        }
      : {
          list: async () => [header],
          readRaw: async () => {
            lifecycle.push('readRaw')
            return { meta: header, content: await readFile(oldArtifact, 'utf8') }
          },
          locate: (meta: { cwd?: string }) => ({ path: meta.cwd === targetPath && options.sameWorkspacePath !== true ? newArtifact : oldArtifact }),
          loadStored: async () => {
            const moved = await exists(newArtifact)
            if (options.failLoadStored === true && moved) return undefined
            const content = await readFile(moved ? newArtifact : oldArtifact, 'utf8')
            const lines = content.trimEnd().split('\n')
            return { meta: JSON.parse(lines[0] ?? '{}'), events: lines.slice(1).map(line => JSON.parse(line)) }
          },
        },
    workspaceRegistry: { list: () => [source, target] },
    emit: options.emitFailure === true ? () => { throw new Error('通知失败') } : undefined,
  }
  if (options.usePersistencePrepare === true) {
    services.sessionPersistence.prepare = async id => {
      if (persistenceOwnerActive) throw new Error(`session "${id}" already has a live persistence owner`)
      const stored = services.sessionPersistence.loadStored === undefined
        ? await loadFromHandle(services, id)
        : await services.sessionPersistence.loadStored(id)
      if (stored === undefined) throw new Error(`session "${id}" not found`)
      return {
        session: services.sessions.prepare(id, {
          seedSource: 'persistence',
          seed: stored.events,
          meta: stored.meta,
          inheritedEventCount: stored.inheritedEventCount,
        }),
        [Symbol.dispose]: () => { preparationDisposeCalls += 1 },
      }
    }
  }
  return { services, sourcePath, targetPath, oldDirectory, newDirectory, oldArtifact, newArtifact, sourceRecord, targetRecord, store, originalEntry, lifecycle, flushedEvent, originalDetachCalls: () => originalDetachCalls, preparationDisposeCalls: () => preparationDisposeCalls, placeholderDetachCalls: () => placeholderDetachCalls, persistenceOwnerActive: () => persistenceOwnerActive }
}

const ZSTD_MAGIC = 4247762216

async function exists(path: string): Promise<boolean> {
  try { await stat(path); return true } catch { return false }
}

function firstZstdFrameEnd(buffer: Buffer): number | undefined {
  if (buffer.length < 4 || buffer.readUInt32LE(0) !== ZSTD_MAGIC) return undefined
  let offset = 4
  if (offset >= buffer.length) return undefined
  const descriptor = buffer.readUInt8(offset)
  offset += 1
  if ((descriptor & 24) !== 0) return undefined
  const contentSizeFlag = descriptor >>> 6
  const singleSegment = (descriptor & 32) !== 0
  const checksum = (descriptor & 4) !== 0
  const dictionaryFlag = descriptor & 3
  const dictionaryBytes = dictionaryFlag === 3 ? 4 : dictionaryFlag
  const contentSizeBytes = contentSizeFlag === 0 ? (singleSegment ? 1 : 0) : 1 << contentSizeFlag
  offset += (singleSegment ? 0 : 1) + dictionaryBytes + contentSizeBytes
  for (;;) {
    if (buffer.length - offset < 3) return undefined
    const blockHeader = buffer.readUIntLE(offset, 3)
    offset += 3
    const lastBlock = (blockHeader & 1) !== 0
    const blockType = blockHeader >>> 1 & 3
    const blockSize = blockHeader >>> 3
    if (blockType === 3) return undefined
    const payloadBytes = blockType === 1 ? 1 : blockSize
    if (buffer.length - offset < payloadBytes) return undefined
    offset += payloadBytes
    if (lastBlock) break
  }
  if (checksum) {
    if (buffer.length - offset < 4) return undefined
    offset += 4
  }
  return offset
}

async function readPersistedText(path: string): Promise<string> {
  const bytes = await readFile(path)
  if (bytes.length < 4 || bytes.readUInt32LE(0) !== ZSTD_MAGIC) return bytes.toString('utf8')
  const zlib = await import('node:zlib')
  const { promisify } = await import('node:util')
  const decompress = promisify(zlib.zstdDecompress)
  const parts: Buffer[] = []
  let rest = bytes
  while (rest.length > 0) {
    const end = firstZstdFrameEnd(rest)
    if (end === undefined) throw new Error(`incomplete zstd frame in ${path}`)
    parts.push(await decompress(rest.subarray(0, end)))
    rest = rest.subarray(end)
  }
  return Buffer.concat(parts).toString('utf8')
}

async function writeChecksummedZstd(path: string, frames: readonly string[]): Promise<void> {
  const zlib = await import('node:zlib')
  const { promisify } = await import('node:util')
  const compress = promisify(zlib.zstdCompress)
  const options = { params: { [zlib.constants.ZSTD_c_checksumFlag]: 1 } }
  const encoded = await Promise.all(frames.map(frame => compress(Buffer.from(frame, 'utf8'), options)))
  await writeFile(path, Buffer.concat(encoded))
}

async function loadFromHandle(services: SessionMigrationServices, id: string) {
  const handle = await services.sessionPersistence.open?.(id, 'read')
  if (handle === undefined) return undefined
  try {
    const { events } = await handle.read()
    return { meta: handle.header, events, inheritedEventCount: handle.inheritedEventCount }
  } finally {
    await handle.close()
  }
}

describe('持久化列表解包', () => {
  test('兼容旧版直接返回的会话头', () => {
    expect(persistedSessionHeader({ id: 'session-1', cwd: '/tmp' })).toEqual({ id: 'session-1', cwd: '/tmp' })
  })

  test('兼容 0.1.6 list() 的 { header, revision } 快照', () => {
    expect(persistedSessionHeader({ header: { id: 'session-1', cwd: '/tmp', origin: 'chat' }, revision: 3 })).toEqual({
      id: 'session-1',
      cwd: '/tmp',
      origin: 'chat',
    })
  })
})

describe('会话跨项目迁移', () => {
  test('同步改写 cwd、保留历史和会话目录中的附属文件', async () => {
    const current = await fixture()
    const result = await moveSessionToWorkspace(current.services, 'session-1', 'target')

    expect(result).toMatchObject({ moved: true, sessionId: 'session-1', fromWorkspaceIds: ['source'], toWorkspaceId: 'target' })
    const lines = (await readFile(current.newArtifact, 'utf8')).trimEnd().split('\n')
    expect(JSON.parse(lines[0] ?? '{}').cwd).toBe(current.targetPath)
    expect(JSON.parse(lines[1] ?? '{}')).toEqual({ type: 'session/title', title: '迁移测试' })
    expect(await readFile(join(current.newDirectory, 'attachment.bin'), 'utf8')).toBe('保留附件')
    expect(await exists(current.oldDirectory)).toBe(false)
    expect(current.sourceRecord.sessionIds).toEqual(['before', 'after'])
    expect(current.targetRecord.sessionIds).toEqual(['session-1'])
  })

  test('迁移后读取校验失败时恢复原目录和项目归属', async () => {
    const current = await fixture({ failLoadStored: true })

    await expect(moveSessionToWorkspace(current.services, 'session-1', 'target')).rejects.toMatchObject({
      code: 'session-move/validation-failed',
    } satisfies Partial<SessionMoveError>)
    expect(JSON.parse((await readFile(current.oldArtifact, 'utf8')).split('\n')[0] ?? '{}').cwd).toBe(current.sourcePath)
    expect(await readFile(join(current.oldDirectory, 'attachment.bin'), 'utf8')).toBe('保留附件')
    expect(await exists(current.newDirectory)).toBe(false)
    expect(current.sourceRecord.sessionIds).toEqual(['before', 'session-1', 'after'])
    expect(current.targetRecord.sessionIds).toEqual([])
  })

  test('目标项目记账失败时恢复磁盘、原顺序和原会话入口', async () => {
    const current = await fixture({ failTargetAttach: true, live: true, strictPersistenceOwner: true, usePersistencePrepare: true })

    await expect(moveSessionToWorkspace(current.services, 'session-1', 'target')).rejects.toMatchObject({
      code: 'session-move/accounting-failed',
    } satisfies Partial<SessionMoveError>)
    expect(JSON.parse((await readFile(current.oldArtifact, 'utf8')).split('\n')[0] ?? '{}').cwd).toBe(current.sourcePath)
    expect(await exists(current.newDirectory)).toBe(false)
    expect(current.sourceRecord.sessionIds).toEqual(['before', 'session-1', 'after'])
    expect(current.targetRecord.sessionIds).toEqual([])
    expect(current.store.get('session-1')).toBeDefined()
    expect(current.store.get('session-1')).not.toBe(current.originalEntry)
    expect(current.store.get('session-1')?.session.header.cwd).toBe(current.sourcePath)
    expect(current.persistenceOwnerActive()).toBe(true)
  })

  test('先停止 Agent 并刷新，再读取包含最后事件的迁移工件', async () => {
    const current = await fixture({ live: true, flushWritesEvent: true })

    await moveSessionToWorkspace(current.services, 'session-1', 'target')

    const lines = (await readFile(current.newArtifact, 'utf8')).trimEnd().split('\n')
    expect(lines.slice(1).map(line => JSON.parse(line))).toContainEqual(current.flushedEvent)
    expect(current.lifecycle.slice(0, 4)).toEqual(['cancel', 'idle', 'flush', 'readRaw'])
    expect(current.originalDetachCalls()).toBe(1)
    expect(current.store.get('session-1')).toBeUndefined()
  })

  test('注册迁移后的会话前先释放旧持久化所有者', async () => {
    const current = await fixture({ live: true, strictPersistenceOwner: true, usePersistencePrepare: true })

    await expect(moveSessionToWorkspace(current.services, 'session-1', 'target')).resolves.toMatchObject({ moved: true })

    expect(current.originalDetachCalls()).toBe(1)
    expect(current.persistenceOwnerActive()).toBe(false)
    expect(current.store.get('session-1')).toBeUndefined()
  })

  test('工件编码失败时保留原 Host 会话入口', async () => {
    const current = await fixture({ live: true })
    const encodeArtifact = vi.fn(async () => { throw new Error('编码失败') })

    await expect(moveSessionToWorkspace(current.services, 'session-1', 'target', { encodeArtifact })).rejects.toThrow('编码失败')

    expect(current.store.get('session-1')).toBe(current.originalEntry)
    expect(current.originalDetachCalls()).toBe(0)
    expect(await exists(current.oldArtifact)).toBe(true)
    expect(await exists(current.newDirectory)).toBe(false)
  })

  test('工作目录已是目标路径时只修复项目归属并保留原 Host 会话入口', async () => {
    const current = await fixture({ live: true, sameWorkspacePath: true })

    const result = await moveSessionToWorkspace(current.services, 'session-1', 'target')

    expect(result.moved).toBe(true)
    expect(current.sourceRecord.sessionIds).toEqual(['before', 'after'])
    expect(current.targetRecord.sessionIds).toEqual(['session-1'])
    expect(current.store.get('session-1')).toBe(current.originalEntry)
  })

  test('迁移成功后的通知异常不影响成功结果', async () => {
    const current = await fixture({ emitFailure: true })

    await expect(moveSessionToWorkspace(current.services, 'session-1', 'target')).resolves.toMatchObject({ moved: true })
    expect(await exists(current.newArtifact)).toBe(true)
    expect(current.targetRecord.sessionIds).toEqual(['session-1'])
  })

  test('活跃会话缺少可恢复 Store 时拒绝迁移', async () => {
    const current = await fixture({ live: true, withoutSessionStore: true })

    await expect(moveSessionToWorkspace(current.services, 'session-1', 'target')).rejects.toMatchObject({
      code: 'session-move/service-unavailable',
    } satisfies Partial<SessionMoveError>)
    expect(current.lifecycle).toEqual([])
    expect(await exists(current.oldArtifact)).toBe(true)
  })

  test('sessions.enter 抛错时释放 preparation', async () => {
    const current = await fixture({ sameWorkspacePath: true, usePersistencePrepare: true, failEnter: true })

    await expect(moveSessionToWorkspace(current.services, 'session-1', 'target')).rejects.toMatchObject({
      code: 'session-move/accounting-failed',
    } satisfies Partial<SessionMoveError>)
    expect(current.preparationDisposeCalls()).toBe(1)
  })

  test('placeholder detach 抛错仍释放 preparation', async () => {
    const current = await fixture({ sameWorkspacePath: true, usePersistencePrepare: true, failPlaceholderDetach: true })

    await expect(moveSessionToWorkspace(current.services, 'session-1', 'target')).rejects.toBeInstanceOf(AggregateError)
    expect(current.preparationDisposeCalls()).toBe(1)
  })

  test('placeholder detach 首次失败后 rollback 重试成功，SessionStore 无残留', async () => {
    const current = await fixture({ usePersistencePrepare: true, failPlaceholderDetachOnce: true })

    await expect(moveSessionToWorkspace(current.services, 'session-1', 'target')).rejects.toMatchObject({
      code: 'session-move/failed',
    } satisfies Partial<SessionMoveError>)
    expect(current.placeholderDetachCalls()).toBeGreaterThanOrEqual(2)
    expect(current.store.get('session-1')).toBeUndefined()
    expect(current.persistenceOwnerActive()).toBe(false)
    expect(JSON.parse((await readFile(current.oldArtifact, 'utf8')).split('\n')[0] ?? '{}').cwd).toBe(current.sourcePath)
    expect(await exists(current.newDirectory)).toBe(false)
  })

  test('whenIdle 永久 pending 时有界退出且不残留全局锁', async () => {
    const current = await fixture({ live: true, pendingWhenIdle: true })

    await expect(moveSessionToWorkspace(current.services, 'session-1', 'target', { idleTimeoutMs: 10 })).rejects.toMatchObject({
      code: 'session-move/quiesce-failed',
    } satisfies Partial<SessionMoveError>)
    expect(movingLockSize()).toBe(0)
  })
})

describe('DSH 0.1.6 SessionHandle 持久化', () => {
  test('list 快照加上 open/locate 也能搬会话目录并改写 cwd', async () => {
    const current = await fixture({ persistence: 'handle' })
    const result = await moveSessionToWorkspace(current.services, 'session-1', 'target')

    expect(result).toMatchObject({ moved: true, sessionId: 'session-1', fromWorkspaceIds: ['source'], toWorkspaceId: 'target' })
    const lines = (await readFile(current.newArtifact, 'utf8')).trimEnd().split('\n')
    expect(JSON.parse(lines[0] ?? '{}').cwd).toBe(current.targetPath)
    expect(JSON.parse(lines[1] ?? '{}')).toEqual({ type: 'session/title', title: '迁移测试' })
    expect(await readFile(join(current.newDirectory, 'attachment.bin'), 'utf8')).toBe('保留附件')
    expect(await exists(current.oldDirectory)).toBe(false)
    expect(current.sourceRecord.sessionIds).toEqual(['before', 'after'])
    expect(current.targetRecord.sessionIds).toEqual(['session-1'])
    expect(current.lifecycle).toContain('open')
  })

  test('工作目录已是目标路径时，冷会话通过 open 修复项目归属', async () => {
    const current = await fixture({ persistence: 'handle', sameWorkspacePath: true })
    const result = await moveSessionToWorkspace(current.services, 'session-1', 'target')
    expect(result.moved).toBe(true)
    expect(current.sourceRecord.sessionIds).toEqual(['before', 'after'])
    expect(current.targetRecord.sessionIds).toEqual(['session-1'])
  })

  test('open 校验失败时恢复原目录和项目归属', async () => {
    const current = await fixture({ persistence: 'handle', failLoadStored: true })
    await expect(moveSessionToWorkspace(current.services, 'session-1', 'target')).rejects.toMatchObject({
      code: 'session-move/validation-failed',
    } satisfies Partial<SessionMoveError>)
    expect(JSON.parse((await readFile(current.oldArtifact, 'utf8')).split('\n')[0] ?? '{}').cwd).toBe(current.sourcePath)
    expect(await exists(current.newDirectory)).toBe(false)
    expect(current.sourceRecord.sessionIds).toEqual(['before', 'session-1', 'after'])
  })

  test('list 可见但磁盘无工件时按会话不存在处理，不抛裸 ENOENT', async () => {
    const current = await fixture({ persistence: 'handle' })
    const { rm } = await import('node:fs/promises')
    await rm(current.oldArtifact)
    current.services.sessionPersistence.open = async () => ({
      header: { id: 'session-1', cwd: current.sourcePath },
      inheritedEventCount: 0,
      read: async () => ({ events: [{ type: 'session/title', title: '迁移测试' }] }),
      close: async () => {},
    })

    await expect(moveSessionToWorkspace(current.services, 'session-1', 'target')).rejects.toMatchObject({
      code: 'session-move/session-not-found',
    } satisfies Partial<SessionMoveError>)
    expect(await exists(current.newDirectory)).toBe(false)
    expect(current.sourceRecord.sessionIds).toEqual(['before', 'session-1', 'after'])
  })

  test('双代际目录会改写随目录搬走的旧代际 cwd', async () => {
    const current = await fixture({ persistence: 'handle' })
    const leftoverHeader = { id: 'session-1', cwd: current.sourcePath, createdAt: '2026-01-01T00:00:00.000Z' }
    const leftoverEvent = { type: 'session/title', title: '旧代际' }
    const leftover = join(current.oldDirectory, 'session.jsonl.zstd')
    await writeChecksummedZstd(leftover, [`${JSON.stringify(leftoverHeader)}\n`, `${JSON.stringify(leftoverEvent)}\n`])

    await moveSessionToWorkspace(current.services, 'session-1', 'target')

    const movedLeftover = join(current.newDirectory, 'session.jsonl.zstd')
    const leftoverLines = (await readPersistedText(movedLeftover)).trimEnd().split('\n')
    expect(JSON.parse(leftoverLines[0] ?? '{}').cwd).toBe(current.targetPath)
    expect(JSON.parse(leftoverLines[1] ?? '{}')).toEqual(leftoverEvent)
    const currentLines = (await readFile(current.newArtifact, 'utf8')).trimEnd().split('\n')
    expect(JSON.parse(currentLines[0] ?? '{}').cwd).toBe(current.targetPath)
    expect(await readFile(join(current.newDirectory, 'attachment.bin'), 'utf8')).toBe('保留附件')
    expect(await exists(current.oldDirectory)).toBe(false)
  })

  test('checksummed zstd 多帧只改写头部并原样保留后续事件帧', async () => {
    const current = await fixture({ persistence: 'handle' })
    const header = { id: 'session-1', cwd: current.sourcePath, createdAt: '2026-09-03T00:00:00.000Z' }
    const event = { type: 'session/title', title: '迁移测试' }
    await writeChecksummedZstd(current.oldArtifact, [`${JSON.stringify(header)}\n`, `${JSON.stringify(event)}\n`])
    const original = await readFile(current.oldArtifact)
    const originalHeaderEnd = firstZstdFrameEnd(original)
    expect(originalHeaderEnd).toBeDefined()
    const originalBody = original.subarray(originalHeaderEnd!)

    await moveSessionToWorkspace(current.services, 'session-1', 'target')

    const moved = await readFile(current.newArtifact)
    expect(moved.readUInt32LE(0)).toBe(ZSTD_MAGIC)
    const movedHeaderEnd = firstZstdFrameEnd(moved)
    expect(movedHeaderEnd).toBeDefined()
    expect(moved.subarray(movedHeaderEnd!)).toEqual(originalBody)
    const lines = (await readPersistedText(current.newArtifact)).trimEnd().split('\n')
    expect(JSON.parse(lines[0] ?? '{}').cwd).toBe(current.targetPath)
    expect(JSON.parse(lines[1] ?? '{}')).toEqual(event)
    expect(await readFile(join(current.newDirectory, 'attachment.bin'), 'utf8')).toBe('保留附件')
  })
  /*
   * 2026-12-16（DSH 0.3.0-rc.2 `session-data`）：0.3 把会话恢复改成
   * `sessionData.open(id, { mode:'write' })` → `sessions.prepare(data, { mode:'restore' })`；
   * 旧的 `sessionPersistence.prepare(id)` 在 0.3 变成迁移准备（返回 { commit }），不再是 SessionPreparation。
   * 这条用例锁住 0.3 分支：不得再调 sessionPersistence.prepare，且 data 句柄必须 close。
   */
  test('0.3 SessionData 恢复路径：sessionData.open + sessions.prepare(data, { mode: restore })', async () => {
    const current = await fixture({ persistence: 'handle' })
    const calls: string[] = []
    const data = { close: async () => { calls.push('data.close') } }
    current.services.sessionData = {
      open: async (id, options) => {
        calls.push(`data.open:${id}:${options.mode}`)
        return data
      },
    }
    current.services.sessions.prepare = (input, options) => {
      calls.push(`sessions.prepare:${input === data}:${options.mode}`)
      return { id: 'session-1', header: { id: 'session-1', cwd: current.targetPath }, events: [] }
    }
    current.services.sessions.announce = () => { calls.push('announce') }
    const legacyPrepare = vi.fn()
    current.services.sessionPersistence.prepare = legacyPrepare

    await moveSessionToWorkspace(current.services, 'session-1', 'target')

    expect(calls).toEqual([
      'data.open:session-1:write',
      'sessions.prepare:true:restore',
      'announce',
      'data.close',
    ])
    expect(legacyPrepare).not.toHaveBeenCalled()
    expect(current.targetRecord.sessionIds).toContain('session-1')
  })

})
