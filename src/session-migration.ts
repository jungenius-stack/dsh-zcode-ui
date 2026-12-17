import { lstat, mkdir, open, readdir, readFile, realpath, rename, rm } from 'node:fs/promises'
import { basename, dirname, join, relative, resolve } from 'node:path'
import { randomBytes } from 'node:crypto'

type SessionHeader = Record<string, unknown> & {
  id: string
  cwd?: string
  origin?: string
}

type HostSession = {
  id: string
  header: SessionHeader
  events: readonly unknown[]
}

type SessionStoreEntry = {
  session: HostSession
  announced?: boolean
  detach?: () => void
}

type SessionStore = {
  get: (sessionId: string) => SessionStoreEntry | undefined
  delete: (sessionId: string) => boolean
  set: (sessionId: string, entry: SessionStoreEntry) => unknown
}

type WorkspaceEntity = {
  id: string
  path: string
  title: string
  sessionIds: readonly string[]
  record?: { sessionIds?: readonly string[] }
  attachSession: (sessionId: string) => Promise<void>
  detachSession: (sessionId: string) => Promise<void>
  insertSessionBefore: (sessionId: string, beforeSessionId?: string) => Promise<void>
}

type StoredSession = {
  meta: SessionHeader
  events: readonly unknown[]
  inheritedEventCount?: number
}

type SessionPreparation = {
  session: HostSession
  [Symbol.dispose]: () => void
}

export type SessionHandleLike = {
  header: SessionHeader
  inheritedEventCount?: number
  read: (offset?: number, length?: number) => Promise<{ events: readonly unknown[] }>
  close: () => Promise<void>
}

export type SessionPersistencePort = {
  list: () => Promise<readonly unknown[]>
  readRaw?: (sessionId: string) => Promise<{ meta: SessionHeader; content: string } | undefined>
  loadStored?: (sessionId: string) => Promise<StoredSession | undefined>
  locate?: (meta: SessionHeader) => { path: string } | undefined
  open?: (sessionId: string, access: 'read' | 'write') => Promise<SessionHandleLike>
  resolveCurrentLog?: (sessionId: string) => Promise<string | undefined>
  prepare?: (sessionId: string) => Promise<SessionPreparation>
}

/** 0.3 SessionData：由 ctx.sessionData.open 取得，持有持久化句柄，close() 释放。 */
export type SessionDataLike = {
  close: () => Promise<void>
}

export type SessionMigrationServices = {
  /**
   * 0.3 新增的 SessionData 服务（0.2 无此服务）。存在 open() 时使用 0.3 的会话恢复路径：
   * `sessionData.open(id, { mode: 'write' })` → `sessions.prepare(data, { mode: 'restore' })`。
   */
  sessionData?: {
    open: (sessionId: string, options: { mode: 'read' | 'write' }) => Promise<SessionDataLike>
  }
  agents: {
    get: (sessionId: string) => {
      cancel: (reason: { kind: 'disposed' }) => void
      whenIdle?: () => Promise<void>
      scope?: { dispose?: () => Promise<void> }
    } | undefined
    store?: { delete: (sessionId: string) => boolean }
  }
  sessions: {
    get: (sessionId: string) => HostSession | undefined
    store?: SessionStore
    flush: (session: HostSession) => Promise<void>
    /**
     * 0.2：`prepare(sessionId, { seedSource:'persistence', seed, meta, inheritedEventCount })`；
     * 0.3：`prepare(data: SessionData, { mode: 'create' | 'restore' })`。
     */
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- 0.2/0.3 两套签名在宿主边界分流
    prepare: (input: any, options: any) => HostSession
    enter: (session: HostSession) => () => void
    announce?: (session: HostSession) => void
  }
  sessionPersistence: SessionPersistencePort
  workspaceRegistry: { list: () => readonly WorkspaceEntity[] }
  sessionProjectionCache?: { coldSnapshot?: (sessionId: string) => Promise<unknown> }
  emit?: (event: string, ...args: unknown[]) => void
  logger?: { warn: (message: string) => void; info?: (message: string) => void }
}

export type SessionMoveResult = {
  sessionId: string
  moved: boolean
  fromWorkspaceIds: string[]
  toWorkspaceId: string
  toWorkspaceTitle: string
}

export type SessionMigrationOptions = {
  /** 仅用于隔离测试会话编码失败；生产环境始终使用内置编码器。 */
  encodeArtifact?: typeof encodeSessionArtifact
  /** Agent 空闲等待上限；生产默认 30 秒，测试可注入短值。 */
  idleTimeoutMs?: number
}

export class SessionMoveError extends Error {
  constructor(readonly code: string, message: string, options?: ErrorOptions) {
    super(message, options)
    this.name = 'SessionMoveError'
  }
}

export const SESSION_IDLE_TIMEOUT_MS = 30_000
export const SESSION_MIGRATION_DRAIN_TIMEOUT_MS = 60_000
const MOVING_SESSIONS_KEY = Symbol.for('dsh-zcode-ui.session-migration.moving.v1')

let acceptingMigrations = true
let drainPromise: Promise<void> | undefined
const activeMigrations = new Set<Promise<unknown>>()

function movingSessionRegistry(): Set<string> {
  const store = globalThis as unknown as Record<symbol, unknown>
  let registry = store[MOVING_SESSIONS_KEY] as Set<string> | undefined
  if (registry === undefined) {
    registry = new Set()
    store[MOVING_SESSIONS_KEY] = registry
  }
  return registry
}

function acquireMovingSession(sessionId: string): void {
  const registry = movingSessionRegistry()
  if (registry.has(sessionId)) throw new SessionMoveError('session-move/busy', '该会话正在移动，请稍后重试。')
  registry.add(sessionId)
}

function releaseMovingSession(sessionId: string): void {
  const store = globalThis as unknown as Record<symbol, unknown>
  const registry = store[MOVING_SESSIONS_KEY] as Set<string> | undefined
  if (registry === undefined) return
  registry.delete(sessionId)
  if (registry.size === 0) delete store[MOVING_SESSIONS_KEY]
}

export function activateSessionMigrations(): void {
  acceptingMigrations = true
  drainPromise = undefined
}

export function isSessionMigrationAccepting(): boolean {
  return acceptingMigrations
}

/** 停止接收新迁移并等待在途事务自行结算；超时不强杀文件事务，全局锁由原事务 finally 释放。 */
export function disposeSessionMigrations(timeoutMs = SESSION_MIGRATION_DRAIN_TIMEOUT_MS): Promise<void> {
  acceptingMigrations = false
  if (drainPromise !== undefined) return drainPromise
  const pending = [...activeMigrations]
  if (pending.length === 0) {
    drainPromise = Promise.resolve()
    return drainPromise
  }
  let timer: NodeJS.Timeout | undefined
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      reject(new SessionMoveError('session-move/drain-timeout', '会话迁移安全排空超时，旧事务可能仍在继续。'))
    }, timeoutMs)
    timer.unref?.()
  })
  drainPromise = Promise.race([Promise.allSettled(pending), timeout])
    .then(() => undefined)
    .finally(() => { if (timer !== undefined) clearTimeout(timer) })
  return drainPromise
}

const ZSTD_MAGIC = 4247762216

/** 旧宿主 list() 直接给会话头；0.1.6 起返回 { header, revision }。 */
export function persistedSessionHeader(item: unknown): SessionHeader | undefined {
  if (item === null || typeof item !== 'object') return undefined
  const record = item as Record<string, unknown>
  if (typeof record.id === 'string' && record.id.length > 0) return record as SessionHeader
  const nested = record.header
  if (nested !== null && typeof nested === 'object') {
    const header = nested as Record<string, unknown>
    if (typeof header.id === 'string' && header.id.length > 0) return header as SessionHeader
  }
  return undefined
}

async function listPersistedHeader(persistence: SessionPersistencePort, sessionId: string): Promise<SessionHeader | undefined> {
  for (const item of await persistence.list()) {
    const header = persistedSessionHeader(item)
    if (header?.id === sessionId) return header
  }
  return undefined
}

function isMissingArtifact(error: unknown): boolean {
  if ((error as NodeJS.ErrnoException).code === 'ENOENT') return true
  return (error as Error).name === 'SessionPersistenceNotFoundError'
}

function missingArtifactError(error?: unknown): SessionMoveError {
  return new SessionMoveError('session-move/session-not-found', '读取会话持久化记录失败。', error === undefined ? undefined : { cause: error })
}

async function loadStoredSession(persistence: SessionPersistencePort, sessionId: string): Promise<StoredSession | undefined> {
  try {
    if (typeof persistence.loadStored === 'function') return persistence.loadStored(sessionId)
    if (typeof persistence.open !== 'function') return undefined
    const handle = await persistence.open(sessionId, 'read')
    try {
      const { events } = await handle.read()
      return { meta: handle.header, events, inheritedEventCount: handle.inheritedEventCount }
    } finally {
      await handle.close()
    }
  } catch (error) {
    if (isMissingArtifact(error)) throw missingArtifactError(error)
    throw error
  }
}

function locateArtifact(persistence: SessionPersistencePort, meta: SessionHeader): { path: string } | undefined {
  if (typeof persistence.locate !== 'function') return undefined
  return persistence.locate(meta)
}

async function resolveArtifactPath(persistence: SessionPersistencePort, sessionId: string, meta: SessionHeader): Promise<string | undefined> {
  const located = locateArtifact(persistence, meta)
  if (located?.path !== undefined && located.path !== '') return located.path
  if (typeof persistence.resolveCurrentLog === 'function') return persistence.resolveCurrentLog(sessionId)
  return undefined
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

async function zlibZstd<T extends (data: Buffer, options?: object, callback?: (error: Error | null, output: Buffer) => void) => unknown>(
  name: 'zstdCompress' | 'zstdDecompress',
  data: Buffer,
  options?: object,
): Promise<Buffer> {
  const zlib = await import('node:zlib')
  const transform = zlib[name]
  if (typeof transform !== 'function') {
    throw new SessionMoveError('session-move/zstd-unavailable', '当前 Node.js 运行时不支持 Zstd 会话迁移。')
  }
  return new Promise((resolvePromise, rejectPromise) => {
    const done = (error: Error | null, output: Buffer) => { if (error === null) resolvePromise(output); else rejectPromise(error) }
    if (options === undefined) transform(data, done)
    else transform(data, options, done)
  })
}

async function zstdChecksumOptions(): Promise<object | undefined> {
  const { constants } = await import('node:zlib')
  const flag = constants.ZSTD_c_checksumFlag
  return typeof flag === 'number' ? { params: { [flag]: 1 } } : undefined
}

type DecodedArtifact = {
  firstLine: string
  body: string
  zstd: boolean
  trailingZstd?: Buffer
}

function isSessionGenerationFilename(name: string): boolean {
  return /^session(?:\.v[1-9]\d*)?\.jsonl(?:\.zstd)?$/.test(name)
}

async function decodeArtifactFile(path: string): Promise<DecodedArtifact> {
  let bytes: Buffer
  try {
    bytes = await readFile(path)
  } catch (error) {
    if (isMissingArtifact(error)) throw missingArtifactError(error)
    throw error
  }
  const zstd = path.endsWith('.zstd') || (bytes.length >= 4 && bytes.readUInt32LE(0) === ZSTD_MAGIC)
  if (!zstd) {
    const text = bytes.toString('utf8')
    const newlineIndex = text.indexOf('\n')
    return {
      firstLine: newlineIndex < 0 ? text : text.slice(0, newlineIndex),
      body: newlineIndex < 0 ? '' : text.slice(newlineIndex + 1),
      zstd: false,
    }
  }
  const frameEnd = firstZstdFrameEnd(bytes)
  if (frameEnd === undefined) throw new SessionMoveError('session-move/artifact-invalid', '会话工件头部无法解析。')
  const plaintext = await zlibZstd('zstdDecompress', bytes.subarray(0, frameEnd))
  const text = plaintext.toString('utf8').replace(/\n$/, '')
  return { firstLine: text, body: '', zstd: true, trailingZstd: bytes.subarray(frameEnd) }
}

async function readSessionArtifact(persistence: SessionPersistencePort, sessionId: string, meta: SessionHeader): Promise<{ decoded: DecodedArtifact; path: string }> {
  try {
    const path = await resolveArtifactPath(persistence, sessionId, meta)
    if (path === undefined) throw new SessionMoveError('session-move/path-invalid', '宿主无法定位会话工件。')
    if (typeof persistence.readRaw === 'function') {
      const raw = await persistence.readRaw(sessionId)
      if (raw === undefined) throw missingArtifactError()
      const newlineIndex = raw.content.indexOf('\n')
      return {
        path,
        decoded: {
          firstLine: newlineIndex < 0 ? raw.content : raw.content.slice(0, newlineIndex),
          body: newlineIndex < 0 ? '' : raw.content.slice(newlineIndex + 1),
          zstd: path.endsWith('.zstd'),
        },
      }
    }
    return { path, decoded: await decodeArtifactFile(path) }
  } catch (error) {
    if (error instanceof SessionMoveError) throw error
    if (isMissingArtifact(error)) throw missingArtifactError(error)
    throw error
  }
}

async function encodeRewrittenArtifact(firstLine: string, decoded: DecodedArtifact, encodeArtifact: typeof encodeSessionArtifact): Promise<Uint8Array> {
  if (decoded.zstd && decoded.trailingZstd !== undefined) {
    const headerFrame = await zlibZstd('zstdCompress', Buffer.from(`${firstLine}\n`, 'utf8'), await zstdChecksumOptions())
    return Buffer.concat([headerFrame, decoded.trailingZstd])
  }
  return encodeArtifact(firstLine, decoded.body, decoded.zstd)
}

function rawSessionIds(workspace: WorkspaceEntity): readonly string[] {
  return Array.isArray(workspace.record?.sessionIds) ? workspace.record.sessionIds : workspace.sessionIds
}

function validIdentifier(value: string): boolean {
  return value.length > 0 && value.length <= 512 && !/[\u0000-\u001f\u007f]/.test(value)
}

async function pathExists(path: string): Promise<boolean> {
  try { await lstat(path); return true } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return false
    throw error
  }
}

async function writeTemporaryFile(finalPath: string, data: Uint8Array): Promise<string> {
  const temporaryPath = `${finalPath}.${randomBytes(6).toString('hex')}.tmp`
  const handle = await open(temporaryPath, 'wx', 0o600)
  try {
    await handle.writeFile(data)
    await handle.sync()
  } finally {
    await handle.close()
  }
  return temporaryPath
}

async function encodeSessionArtifact(headerLine: string, body: string, zstd: boolean): Promise<Uint8Array> {
  if (!zstd) return Buffer.from(`${headerLine}\n${body}`, 'utf8')
  const options = await zstdChecksumOptions()
  const headerFrame = await zlibZstd('zstdCompress', Buffer.from(`${headerLine}\n`, 'utf8'), options)
  if (body === '') return headerFrame
  const bodyFrame = await zlibZstd('zstdCompress', Buffer.from(body, 'utf8'), options)
  return Buffer.concat([headerFrame, bodyFrame])
}

type SiblingRewrite = {
  sessionId: string
  targetCwd: string
  encodeArtifact: typeof encodeSessionArtifact
}

class ArtifactDirectoryMove {
  private directoryMoved = false
  private backupCreated = false
  private published = false
  private temporaryPath?: string
  private readonly extraBackups: { path: string; backup: string }[] = []
  private readonly oldDirectory: string
  private readonly newDirectory: string
  private readonly movedOldArtifact: string
  private readonly backupArtifact: string

  constructor(private readonly oldArtifact: string, private readonly newArtifact: string) {
    this.oldDirectory = dirname(oldArtifact)
    this.newDirectory = dirname(newArtifact)
    const relativeArtifact = relative(this.oldDirectory, oldArtifact)
    if (relativeArtifact.startsWith('..') || resolve(this.oldDirectory, relativeArtifact) !== resolve(oldArtifact)) {
      throw new SessionMoveError('session-move/path-invalid', '会话工件路径无效。')
    }
    this.movedOldArtifact = join(this.newDirectory, relativeArtifact)
    this.backupArtifact = join(this.newDirectory, `${basename(oldArtifact)}.${randomBytes(6).toString('hex')}.dcu-backup`)
  }

  async publish(bytes: Uint8Array, siblings?: SiblingRewrite): Promise<void> {
    if (resolve(this.oldDirectory).toLowerCase() === resolve(this.newDirectory).toLowerCase()) {
      throw new SessionMoveError('session-move/path-conflict', '源项目和目标项目使用了相同的会话目录。')
    }
    if (await pathExists(this.newDirectory)) {
      throw new SessionMoveError('session-move/destination-occupied', '目标项目已经存在同名会话工件。')
    }
    try {
      await mkdir(dirname(this.newDirectory), { recursive: true })
      await rename(this.oldDirectory, this.newDirectory)
      this.directoryMoved = true
      await rename(this.movedOldArtifact, this.backupArtifact)
      this.backupCreated = true
      this.temporaryPath = await writeTemporaryFile(this.newArtifact, bytes)
      await rename(this.temporaryPath, this.newArtifact)
      this.temporaryPath = undefined
      this.published = true
      if (siblings !== undefined) await this.rewriteSiblingGenerations(siblings)
    } catch (error) {
      try { await this.rollback() } catch (rollbackError) {
        throw new SessionMoveError('session-move/rollback-failed', '迁移会话工件失败，且自动回滚未完整完成。', { cause: rollbackError })
      }
      if (error instanceof SessionMoveError) throw error
      throw new SessionMoveError('session-move/artifact-failed', '迁移会话工件失败，原会话已恢复。', { cause: error })
    }
  }

  private async rewriteSiblingGenerations(siblings: SiblingRewrite): Promise<void> {
    for (const name of await readdir(this.newDirectory)) {
      if (!isSessionGenerationFilename(name)) continue
      const path = join(this.newDirectory, name)
      if (resolve(path) === resolve(this.newArtifact) || resolve(path) === resolve(this.backupArtifact)) continue
      let decoded: DecodedArtifact
      try { decoded = await decodeArtifactFile(path) } catch { continue }
      let header: SessionHeader
      try { header = JSON.parse(decoded.firstLine) as SessionHeader } catch { continue }
      if (header.id !== siblings.sessionId) continue
      const backup = join(this.newDirectory, `${name}.${randomBytes(6).toString('hex')}.dcu-backup`)
      await rename(path, backup)
      this.extraBackups.push({ path, backup })
      const rewritten = await encodeRewrittenArtifact(JSON.stringify({ ...header, cwd: siblings.targetCwd }), decoded, siblings.encodeArtifact)
      this.temporaryPath = await writeTemporaryFile(path, rewritten)
      await rename(this.temporaryPath, path)
      this.temporaryPath = undefined
    }
  }

  async rollback(): Promise<void> {
    const failures: unknown[] = []
    if (this.temporaryPath !== undefined) {
      try { await rm(this.temporaryPath, { force: true }) } catch (error) { failures.push(error) }
      this.temporaryPath = undefined
    }
    for (const extra of this.extraBackups.splice(0).reverse()) {
      try { await rm(extra.path, { force: true }) } catch (error) { failures.push(error) }
      try { await rename(extra.backup, extra.path) } catch (error) { failures.push(error) }
    }
    if (this.published) {
      try { await rm(this.newArtifact, { force: true }); this.published = false } catch (error) { failures.push(error) }
    }
    if (this.backupCreated) {
      try { await rename(this.backupArtifact, this.movedOldArtifact); this.backupCreated = false } catch (error) { failures.push(error) }
    }
    if (this.directoryMoved) {
      try { await mkdir(dirname(this.oldDirectory), { recursive: true }); await rename(this.newDirectory, this.oldDirectory); this.directoryMoved = false } catch (error) { failures.push(error) }
    }
    if (failures.length > 0) throw new AggregateError(failures, '会话工件回滚失败')
  }

  async commit(logger?: SessionMigrationServices['logger']): Promise<void> {
    const leftovers = [
      ...(this.backupCreated ? [this.backupArtifact] : []),
      ...this.extraBackups.splice(0).map(extra => extra.backup),
    ]
    this.backupCreated = false
    for (const backup of leftovers) {
      try { await rm(backup, { force: true }) } catch (error) {
        logger?.warn(`会话迁移成功，但旧工件备份清理失败：${String(error)}`)
      }
    }
  }
}

type WorkspaceSnapshot = {
  workspace: WorkspaceEntity
  contained: boolean
  beforeId?: string
}

function workspaceSnapshots(workspaces: readonly WorkspaceEntity[], sessionId: string): WorkspaceSnapshot[] {
  return workspaces.map(workspace => {
    const ids = [...rawSessionIds(workspace)]
    const index = ids.indexOf(sessionId)
    return { workspace, contained: index >= 0, beforeId: index >= 0 ? ids[index + 1] : undefined }
  })
}

async function restoreWorkspaceSnapshots(snapshots: readonly WorkspaceSnapshot[], sessionId: string): Promise<void> {
  for (const snapshot of snapshots) {
    if (!snapshot.contained && rawSessionIds(snapshot.workspace).includes(sessionId)) {
      await snapshot.workspace.detachSession(sessionId)
    }
  }
  for (const snapshot of snapshots) {
    if (!snapshot.contained) continue
    if (!rawSessionIds(snapshot.workspace).includes(sessionId)) await snapshot.workspace.attachSession(sessionId)
    const currentIds = rawSessionIds(snapshot.workspace)
    const beforeId = snapshot.beforeId !== undefined && currentIds.includes(snapshot.beforeId) ? snapshot.beforeId : undefined
    await snapshot.workspace.insertSessionBefore(sessionId, beforeId)
  }
}

type EnteredStoredSession = {
  detach: () => void
  /** 0.2 同步释放 SessionPreparation；0.3 关闭 SessionData 句柄（异步）。 */
  releasePreparation: () => void | Promise<void>
}

function releasePreparationSafely(preparation: SessionPreparation | undefined, failures: unknown[]): void {
  try { preparation?.[Symbol.dispose]() } catch (error) { failures.push(error) }
}

function throwWithCleanup(error: unknown, failures: readonly unknown[], message: string): never {
  if (failures.length === 0) throw error
  throw new AggregateError([error, ...failures], message)
}

async function releaseEnteredPlaceholder(placeholder: EnteredStoredSession | undefined): Promise<void> {
  if (placeholder === undefined) return
  const failures: unknown[] = []
  try { placeholder.detach() } catch (error) { failures.push(error) }
  try { await placeholder.releasePreparation() } catch (error) { failures.push(error) }
  if (failures.length > 0) throw new AggregateError(failures, '释放会话占位资源失败')
}

async function enterStoredSession(services: SessionMigrationServices, sessionId: string, stored: StoredSession): Promise<EnteredStoredSession> {
  /*
   * 2026-12-16（DSH 0.3.0-rc.2 `session-data`）：会话恢复 API 重构——
   *   · 0.2：`sessionPersistence.prepare(sessionId)` 返回 { session, [Symbol.dispose] }，
   *          失败时回退 `sessions.prepare(sessionId, { seedSource:'persistence', seed, meta })`；
   *   · 0.3：`sessionPersistence.prepare(id)` 变成了「迁移准备」（返回 { commit }，不是 session）；
   *          `sessions.prepare` 改为 `(data: SessionData, { mode: 'create' | 'restore' })`，
   *          data 必须来自 `sessionData.open(id, { mode: 'write' })`（它同时持有写句柄）。
   * 按 `sessionData.open` 是否存在分流；0.2 没有这个服务。
   */
  if (typeof services.sessionData?.open === 'function') {
    let data: SessionDataLike | undefined
    let session: HostSession
    try {
      data = await services.sessionData.open(sessionId, { mode: 'write' })
      session = services.sessions.prepare(data, { mode: 'restore' })
    } catch (error) {
      await data?.close().catch(() => {})
      throw error
    }
    let detach: () => void
    try {
      detach = services.sessions.enter(session)
    } catch (error) {
      await data.close().catch(() => {})
      throw error
    }
    try {
      services.sessions.announce?.(session)
    } catch (error) {
      try { detach() } catch { /* 保留原始错误 */ }
      await data.close().catch(() => {})
      throw error
    }
    let detached = false
    let released = false
    return {
      detach: () => {
        if (detached) return
        detach()
        detached = true
      },
      releasePreparation: async () => {
        if (released) return
        released = true
        await data.close()
      },
    }
  }
  const preparation = services.sessionPersistence.prepare === undefined
    ? undefined
    : await services.sessionPersistence.prepare(sessionId)
  let session: HostSession
  try {
    session = preparation?.session ?? services.sessions.prepare(sessionId, {
      seedSource: 'persistence',
      seed: stored.events,
      meta: stored.meta,
      inheritedEventCount: stored.inheritedEventCount,
    })
  } catch (error) {
    const failures: unknown[] = []
    releasePreparationSafely(preparation, failures)
    throwWithCleanup(error, failures, '准备会话失败，且持久化资源释放失败')
  }
  let detach: () => void
  try {
    detach = services.sessions.enter(session)
  } catch (error) {
    const failures: unknown[] = []
    releasePreparationSafely(preparation, failures)
    throwWithCleanup(error, failures, '注册会话失败，且持久化资源释放失败')
  }
  try {
    services.sessions.announce?.(session)
  } catch (error) {
    const failures: unknown[] = []
    try { detach() } catch (detachError) { failures.push(detachError) }
    releasePreparationSafely(preparation, failures)
    throwWithCleanup(error, failures, '通知会话失败，且占位资源释放失败')
  }
  let detached = false
  let released = false
  return {
    detach: () => {
      if (detached) return
      detach()
      detached = true
    },
    releasePreparation: () => {
      if (released) return
      released = true
      preparation?.[Symbol.dispose]()
    },
  }
}

function detachOriginalEntry(store: SessionStore | undefined, sessionId: string, entry: SessionStoreEntry | undefined): void {
  if (store === undefined || entry === undefined || store.get(sessionId) !== entry) return
  if (entry.detach === undefined) {
    throw new SessionMoveError('session-move/service-unavailable', '宿主无法安全释放原会话入口。')
  }
  entry.detach()
  if (store.get(sessionId) === entry) {
    throw new SessionMoveError('session-move/quiesce-failed', '原会话入口未能完整释放。')
  }
}

async function rollbackMove(
  services: SessionMigrationServices,
  sessionId: string,
  transaction: ArtifactDirectoryMove,
  snapshots: readonly WorkspaceSnapshot[],
  originalStored: StoredSession,
  originalEntry: SessionStoreEntry | undefined,
  enteredPlaceholder: EnteredStoredSession | undefined,
): Promise<void> {
  const failures: unknown[] = []
  try { enteredPlaceholder?.detach() } catch (error) { failures.push(error) }
  try { enteredPlaceholder?.releasePreparation() } catch (error) { failures.push(error) }
  try { await transaction.rollback() } catch (error) { failures.push(error) }

  let restored: EnteredStoredSession | undefined
  try {
    if (services.sessions.get(sessionId) === undefined) restored = await enterStoredSession(services, sessionId, originalStored)
    await restoreWorkspaceSnapshots(snapshots, sessionId)
  } catch (error) {
    failures.push(error)
  } finally {
    try {
      if (originalEntry === undefined) restored?.detach()
    } catch (error) { failures.push(error) }
    try { await restored?.releasePreparation() } catch (error) { failures.push(error) }
  }
  if (failures.length > 0) throw new AggregateError(failures, '会话迁移回滚失败')
}

async function moveAccounting(target: WorkspaceEntity, snapshots: readonly WorkspaceSnapshot[], sessionId: string): Promise<void> {
  for (const snapshot of snapshots) {
    if (snapshot.workspace.id !== target.id && snapshot.contained) await snapshot.workspace.detachSession(sessionId)
  }
  await target.attachSession(sessionId)
}

function waitForAgentIdle(agent: NonNullable<ReturnType<SessionMigrationServices['agents']['get']>>, timeoutMs: number): Promise<void> {
  const whenIdle = agent.whenIdle
  if (whenIdle === undefined) return Promise.resolve()
  return new Promise<void>((resolve, reject) => {
    let settled = false
    const timer = setTimeout(() => {
      if (settled) return
      settled = true
      reject(new Error('等待 Agent 空闲超时。'))
    }, timeoutMs)
    timer.unref?.()
    let idle: Promise<void>
    try { idle = whenIdle.call(agent) } catch (error) {
      clearTimeout(timer)
      reject(error)
      return
    }
    void idle.then(
      () => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        resolve()
      },
      error => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        reject(error)
      },
    )
  })
}

export function moveSessionToWorkspace(
  services: SessionMigrationServices,
  sessionId: string,
  targetWorkspaceId: string,
  options: SessionMigrationOptions = {},
): Promise<SessionMoveResult> {
  if (!acceptingMigrations) {
    return Promise.reject(new SessionMoveError('session-move/unavailable', '插件正在停用，暂时无法移动会话。'))
  }
  const promise = moveSessionToWorkspaceActive(services, sessionId, targetWorkspaceId, options)
  activeMigrations.add(promise)
  void promise.then(
    () => { activeMigrations.delete(promise) },
    () => { activeMigrations.delete(promise) },
  )
  return promise
}

/**
 * 把持久化会话完整迁移到目标项目。整个会话目录一起移动，当前代际和同目录旧代际的 cwd 一并改写；任何提交前失败都会恢复原工件和项目顺序。
 */
async function moveSessionToWorkspaceActive(
  services: SessionMigrationServices,
  sessionId: string,
  targetWorkspaceId: string,
  options: SessionMigrationOptions = {},
): Promise<SessionMoveResult> {
  if (!validIdentifier(sessionId) || !validIdentifier(targetWorkspaceId)) {
    throw new SessionMoveError('session-move/invalid-request', '会话或目标项目标识无效。')
  }
  acquireMovingSession(sessionId)
  try {
    const workspaces = services.workspaceRegistry.list()
    const target = workspaces.find(workspace => workspace.id === targetWorkspaceId)
    if (target === undefined) throw new SessionMoveError('session-move/workspace-not-found', '目标项目不存在。')
    const snapshots = workspaceSnapshots(workspaces, sessionId)
    const targetSnapshot = snapshots.find(snapshot => snapshot.workspace.id === target.id)
    const sources = snapshots.filter(snapshot => snapshot.contained && snapshot.workspace.id !== target.id)
    if (sources.length > 1 || (targetSnapshot?.contained === true && sources.length > 0)) {
      throw new SessionMoveError('session-move/accounting-invalid', '会话当前的项目归属不一致，无法安全移动。')
    }

    const persistedHeader = await listPersistedHeader(services.sessionPersistence, sessionId)
    if (persistedHeader === undefined) throw new SessionMoveError('session-move/session-not-found', '该会话没有可迁移的持久化记录。')
    if (persistedHeader.origin === 'subagent') throw new SessionMoveError('session-move/subagent-unsupported', '子代理会话不能移动到其他项目。')

    const targetPath = await realpath(target.path)
    let currentPath: string | undefined
    if (persistedHeader.cwd !== undefined) {
      try { currentPath = await realpath(persistedHeader.cwd) } catch { currentPath = undefined }
    }
    if (currentPath === targetPath && targetSnapshot?.contained === true && sources.length === 0) {
      return { sessionId, moved: false, fromWorkspaceIds: [target.id], toWorkspaceId: target.id, toWorkspaceTitle: target.title || target.id }
    }

    const liveSession = services.sessions.get(sessionId)
    const originalEntry = services.sessions.store?.get(sessionId)
    if (liveSession !== undefined && (services.sessions.store === undefined || originalEntry === undefined)) {
      throw new SessionMoveError('session-move/service-unavailable', '宿主无法提供可恢复的会话入口，暂时不能移动活跃会话。')
    }

    // 工作目录已经正确时只修复项目归属，不停止 Agent，也不摘除原会话入口。
    if (currentPath === targetPath) {
      const stored = liveSession === undefined ? await loadStoredSession(services.sessionPersistence, sessionId) : undefined
      if (liveSession === undefined && stored === undefined) {
        throw new SessionMoveError('session-move/session-not-found', '读取会话持久化记录失败。')
      }
      let enteredPlaceholder: EnteredStoredSession | undefined
      let failure: unknown
      try {
        if (stored !== undefined) enteredPlaceholder = await enterStoredSession(services, sessionId, stored)
        await moveAccounting(target, snapshots, sessionId)
      } catch (error) {
        try { await restoreWorkspaceSnapshots(snapshots, sessionId) } catch (rollbackError) {
          failure = new SessionMoveError('session-move/rollback-failed', '恢复项目归属失败。', { cause: rollbackError })
          throw failure
        }
        failure = new SessionMoveError('session-move/accounting-failed', '更新项目归属失败，原会话已恢复。', { cause: error })
        throw failure
      } finally {
        try { await releaseEnteredPlaceholder(enteredPlaceholder) } catch (cleanupError) {
          if (failure !== undefined) throw new AggregateError([failure, cleanupError], '更新项目归属与占位资源清理均失败')
          throw cleanupError
        }
      }
      return {
        sessionId,
        moved: true,
        fromWorkspaceIds: sources.map(snapshot => snapshot.workspace.id),
        toWorkspaceId: target.id,
        toWorkspaceTitle: target.title || target.id,
      }
    }

    const agent = services.agents.get(sessionId)
    try {
      if (agent !== undefined) {
        agent.cancel({ kind: 'disposed' })
        await waitForAgentIdle(agent, options.idleTimeoutMs ?? SESSION_IDLE_TIMEOUT_MS)
      }
      if (liveSession !== undefined) await services.sessions.flush(liveSession)
    } catch (error) {
      throw new SessionMoveError('session-move/quiesce-failed', '会话仍在运行，暂时无法移动。', { cause: error })
    }

    // 刷新完成后再读取，确保迁移工件包含停止前的最后一批事件。
    const originalStored = await loadStoredSession(services.sessionPersistence, sessionId)
    if (originalStored === undefined) throw new SessionMoveError('session-move/session-not-found', '读取会话持久化记录失败。')
    const artifact = await readSessionArtifact(services.sessionPersistence, sessionId, persistedHeader)
    let header: SessionHeader
    try { header = JSON.parse(artifact.decoded.firstLine) as SessionHeader } catch (error) {
      throw new SessionMoveError('session-move/artifact-invalid', '会话工件头部无法解析。', { cause: error })
    }
    if (header.id !== sessionId) throw new SessionMoveError('session-move/artifact-invalid', '会话工件标识与请求不一致。')
    const targetHeader = { ...header, cwd: targetPath }
    const targetMeta = { ...originalStored.meta, cwd: targetPath }
    const newPath = locateArtifact(services.sessionPersistence, targetMeta)?.path
    if (newPath === undefined) throw new SessionMoveError('session-move/path-invalid', '宿主无法定位会话工件。')

    // 编码和路径校验都必须在摘除原 Store 入口前完成，失败时原会话仍可访问。
    const encoder = options.encodeArtifact ?? encodeSessionArtifact
    const bytes = await encodeRewrittenArtifact(JSON.stringify(targetHeader), artifact.decoded, encoder)
    const transaction = new ArtifactDirectoryMove(artifact.path, newPath)

    try {
      await agent?.scope?.dispose?.()
      services.agents.store?.delete(sessionId)
      detachOriginalEntry(services.sessions.store, sessionId, originalEntry)
    } catch (error) {
      if (originalEntry !== undefined && services.sessions.get(sessionId) === undefined) {
        try {
          const restored = await enterStoredSession(services, sessionId, originalStored)
          restored.releasePreparation()
        } catch (restoreError) {
          throw new SessionMoveError('session-move/rollback-failed', '恢复原会话入口失败。', { cause: restoreError })
        }
      }
      throw new SessionMoveError('session-move/quiesce-failed', '会话仍在运行，暂时无法移动。', { cause: error })
    }

    let enteredPlaceholder: EnteredStoredSession | undefined
    try {
      await transaction.publish(bytes, { sessionId, targetCwd: targetPath, encodeArtifact: encoder })
      let movedStored: StoredSession | undefined
      try {
        movedStored = await loadStoredSession(services.sessionPersistence, sessionId)
      } catch (error) {
        throw new SessionMoveError('session-move/validation-failed', '迁移后的会话工件校验失败。', { cause: error })
      }
      if (movedStored === undefined || movedStored.meta.cwd !== targetPath) {
        throw new SessionMoveError('session-move/validation-failed', '迁移后的会话工件校验失败。')
      }
      enteredPlaceholder = await enterStoredSession(services, sessionId, movedStored)
      try {
        await moveAccounting(target, snapshots, sessionId)
      } catch (error) {
        throw new SessionMoveError('session-move/accounting-failed', '更新项目归属失败。', { cause: error })
      }
      await releaseEnteredPlaceholder(enteredPlaceholder)
      enteredPlaceholder = undefined
      await transaction.commit(services.logger)
    } catch (error) {
      try {
        await rollbackMove(services, sessionId, transaction, snapshots, originalStored, originalEntry, enteredPlaceholder)
      } catch (rollbackError) {
        throw new SessionMoveError('session-move/rollback-failed', '会话移动失败，且自动回滚未完整完成。', { cause: rollbackError })
      }
      if (error instanceof SessionMoveError) throw error
      throw new SessionMoveError('session-move/failed', '会话移动失败，原会话已恢复。', { cause: error })
    }

    try { await services.sessionProjectionCache?.coldSnapshot?.(sessionId) } catch (error) {
      services.logger?.warn(`会话已移动，但投影缓存刷新失败：${String(error)}`)
    }
    services.logger?.info?.(`会话 ${sessionId} 已移动到项目 ${target.id}`)
    return {
      sessionId,
      moved: true,
      fromWorkspaceIds: sources.map(snapshot => snapshot.workspace.id),
      toWorkspaceId: target.id,
      toWorkspaceTitle: target.title || target.id,
    }
  } finally {
    releaseMovingSession(sessionId)
  }
}
