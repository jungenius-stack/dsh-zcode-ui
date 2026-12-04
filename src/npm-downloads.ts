/** 关于页使用的 npm 累计下载量；历史不完整时返回 undefined，不把局部统计当总量。 */
import { DependencyInstallCancelledError, installSignalWithTimeout, throwIfInstallCancelled } from './install-cancellation.ts'

const cache = new Map<string, { value: number | undefined; expires: number }>()
const pending = new Map<string, Promise<number | undefined>>()
// 关于页一次查十几个包。不限流时 registry 排队会吃完 5 秒超时，下载量就变成「—」。
const QUERY_LIMIT = 4
let activeQueries = 0

type QueryWaiter = {
  signal?: AbortSignal
  settled: boolean
  resolve: () => void
  reject: (error: unknown) => void
  onAbort?: () => void
}

const queryWaiters: QueryWaiter[] = []

function cleanupWaiter(waiter: QueryWaiter): void {
  if (waiter.onAbort !== undefined) waiter.signal?.removeEventListener('abort', waiter.onAbort)
}

function settleWaiter(waiter: QueryWaiter, error?: unknown): void {
  if (waiter.settled) return
  waiter.settled = true
  cleanupWaiter(waiter)
  const index = queryWaiters.indexOf(waiter)
  if (index >= 0) queryWaiters.splice(index, 1)
  if (error === undefined) waiter.resolve()
  else waiter.reject(error)
}

function acquireQuery(signal?: AbortSignal): Promise<void> {
  throwIfInstallCancelled(signal)
  if (activeQueries < QUERY_LIMIT) {
    activeQueries += 1
    return Promise.resolve()
  }
  return new Promise<void>((resolve, reject) => {
    const waiter: QueryWaiter = { signal, settled: false, resolve, reject }
    waiter.onAbort = () => settleWaiter(waiter, new DependencyInstallCancelledError())
    queryWaiters.push(waiter)
    signal?.addEventListener('abort', waiter.onAbort, { once: true })
    if (signal?.aborted === true) waiter.onAbort()
  })
}

function releaseQuery(): void {
  while (queryWaiters.length > 0) {
    const waiter = queryWaiters.shift()!
    if (waiter.settled) continue
    settleWaiter(waiter)
    return
  }
  activeQueries -= 1
}

/**
 * pending 共享语义：
 * - 关于页先发起的请求继续由共享任务完成；安装调用方取消只立即拒绝自己，不 abort 共享 fetch；
 * - 安装先发起的请求持有内部 controller；安装取消会 abort 底层 fetch，并立即拒绝调用方。
 */
function waitForShared(request: Promise<number | undefined>, signal?: AbortSignal): Promise<number | undefined> {
  if (signal === undefined) {
    return request.catch(error => {
      if (error instanceof DependencyInstallCancelledError) return undefined
      throw error
    })
  }
  throwIfInstallCancelled(signal)
  return new Promise<number | undefined>((resolve, reject) => {
    let settled = false
    const cleanup = (): void => { signal.removeEventListener('abort', onAbort) }
    const onAbort = (): void => {
      if (settled) return
      settled = true
      cleanup()
      reject(new DependencyInstallCancelledError())
    }
    signal.addEventListener('abort', onAbort, { once: true })
    void request.then(
      value => {
        if (settled) return
        settled = true
        cleanup()
        resolve(value)
      },
      error => {
        if (settled) return
        settled = true
        cleanup()
        reject(error)
      },
    )
    if (signal.aborted) onAbort()
  })
}

export function npmTotalDownloads(packageName: string, signal?: AbortSignal): Promise<number | undefined> {
  throwIfInstallCancelled(signal)
  const hit = cache.get(packageName)
  if (hit !== undefined && hit.expires > Date.now()) return Promise.resolve(hit.value)
  const active = pending.get(packageName)
  if (active !== undefined) return waitForShared(active, signal)

  const controller = new AbortController()
  const onOwnerAbort = (): void => { controller.abort() }
  if (signal?.aborted === true) controller.abort()
  else signal?.addEventListener('abort', onOwnerAbort, { once: true })

  const request = (async () => {
    await acquireQuery(controller.signal)
    try {
      return await query(packageName, controller.signal)
    } finally {
      releaseQuery()
    }
  })().then(value => {
    // 失败也短暂缓存，避免不可用时每次进入关于页都重复访问 npm。
    cache.set(packageName, { value, expires: Date.now() + (value === undefined ? 5 * 60_000 : 6 * 60 * 60_000) })
    return value
  }).finally(() => {
    signal?.removeEventListener('abort', onOwnerAbort)
    if (pending.get(packageName) === request) pending.delete(packageName)
  })
  pending.set(packageName, request)
  // 共享任务可能被所有调用方放弃；保留 pending 清理，同时避免未处理 rejection。
  void request.catch(() => {})
  return waitForShared(request, signal)
}

async function query(packageName: string, signal?: AbortSignal): Promise<number | undefined> {
  try {
    throwIfInstallCancelled(signal)
    const encoded = encodeURIComponent(packageName)
    // 创建日和下载量不能共用一个超时：关于页会并行查十几个包，前面的 registry 排队会把后面的下载请求掐掉。
    const metadata = await fetch(`https://registry.npmjs.org/${encoded}`, { signal: installSignalWithTimeout(signal, 5_000) })
    throwIfInstallCancelled(signal)
    if (!metadata.ok) return undefined
    const manifest = await metadata.json() as { time?: { created?: unknown } } | null
    throwIfInstallCancelled(signal)
    const created = manifest?.time?.created
    if (typeof created !== 'string') return undefined
    const createdAt = Date.parse(created)
    // npm 的公开下载记录始于 2015-01-10；更早创建的包不足以据此证明全历史总量。
    if (!Number.isFinite(createdAt) || createdAt < Date.parse('2015-01-10T00:00:00Z') || createdAt > Date.now()) return undefined
    const day = 86_400_000
    const start = Math.floor(createdAt / day) * day
    const end = Math.floor(Date.now() / day) * day - day
    if (start > end) return 0
    const ranges: Array<{ start: string; end: string }> = []
    // point 接口会静默截短超长区间；每段最多一年且首尾不重叠，并核对响应区间。
    for (let from = start; from <= end; from += 365 * day) {
      ranges.push({ start: new Date(from).toISOString().slice(0, 10), end: new Date(Math.min(from + 364 * day, end)).toISOString().slice(0, 10) })
    }
    const values = await Promise.all(ranges.map(async range => {
      const response = await fetch(`https://api.npmjs.org/downloads/point/${range.start}:${range.end}/${encoded}`, { signal: installSignalWithTimeout(signal, 5_000) })
      throwIfInstallCancelled(signal)
      if (!response.ok) return undefined
      const data: unknown = await response.json()
      throwIfInstallCancelled(signal)
      if (data === null || typeof data !== 'object') return undefined
      const { package: name, downloads, start: responseStart, end: responseEnd } = data as Record<string, unknown>
      return name === packageName && responseStart === range.start && responseEnd === range.end && typeof downloads === 'number' && Number.isSafeInteger(downloads) && downloads >= 0 ? downloads : undefined
    }))
    throwIfInstallCancelled(signal)
    if (values.some(value => value === undefined)) return undefined
    const total = values.reduce<number>((sum, value) => sum + value!, 0)
    return Number.isSafeInteger(total) ? total : undefined
  } catch (error) {
    // 安装取消必须向上传播；超时、离线及无效响应仍表示统计缺失。
    throwIfInstallCancelled(signal)
    return undefined
  }
}
