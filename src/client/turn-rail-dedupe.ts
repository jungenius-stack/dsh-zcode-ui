/**
 * 同 id 索引栏去重。
 *
 * 背景（2026-10-19 实测）：`dsh-zcode-ui` 是 `@michengai/dsh-codex-ui` 的 fork，两个包
 * 可能同时装进同一个 DSH profile（本机 desktop profile 就是如此）。两者都往
 * `conversation.session.header.utilities` 注册 `id: 'turn-navigator'`，而 slot 注册表按
 * 「包 + id」区分，于是同一个 id 会被渲染成**两条并排的索引栏**——用户看到的现象是
 * 「左右各一条、位置互相错开」，并且滚动/折叠时两条不同步，看起来就像「漂移」。
 *
 * 与其依赖对方的包名或类名，这里只做一个最小判断：页面里若有多个自绘索引栏，
 * 只保留**最先出现在文档顺序里的那一条**，其余打上 `data-dcu-turn-rail-stale` 退场。
 * 之所以保留第一条而不是「保留自己的」：先挂载者通常是用户当前实际在用的那套皮肤，
 * 贸然抢占会让正在生效的皮肤突然消失。
 *
 * 多 owner 共享 body observer/rAF；KEEP/STALE 由动态属性 owner 管理，
 * detached rail 恢复原值并释放跟踪，最后一个 owner dispose 时清理全部标记。
 */

import { acquireOwnedController } from './owned-controller.ts'
import { installOwnedDynamicAttribute, type OwnedDynamicAttribute } from './owned-dynamic-attribute.ts'

const RAIL = '.dcu-turn-navigator'
const KEEP = 'data-dcu-turn-rail-primary'
const STALE = 'data-dcu-turn-rail-stale'
const RESOURCE_KEY = 'dsh-zcode-ui/turn-rail-dedupe'

type RailMarkers = {
  keep: OwnedDynamicAttribute
  stale: OwnedDynamicAttribute
}

interface TurnRailDedupeController {
  dispose: () => void
}

function createTurnRailDedupeController(doc: Document): TurnRailDedupeController {
  const win = doc.defaultView
  if (win === null) throw new Error('turn-rail-dedupe: 文档没有 defaultView')

  const markers = new Map<HTMLElement, RailMarkers>()
  let observer: MutationObserver | undefined
  let frame: number | undefined
  let disposed = false

  const ensureMarkers = (rail: HTMLElement): RailMarkers => {
    let handles = markers.get(rail)
    if (handles === undefined) {
      handles = {
        keep: installOwnedDynamicAttribute(rail, KEEP, RESOURCE_KEY),
        stale: installOwnedDynamicAttribute(rail, STALE, RESOURCE_KEY),
      }
      markers.set(rail, handles)
    }
    return handles
  }

  const pruneDetachedRails = (): void => {
    if (disposed) return
    const errors: unknown[] = []
    for (const [rail, handles] of markers) {
      // 只处理 detached；连接中的 rail 必须保留 handle 与当前状态。
      if (rail.isConnected) continue
      try { handles.keep.dispose() } catch (error) { errors.push(error) }
      try { handles.stale.dispose() } catch (error) { errors.push(error) }
      markers.delete(rail)
    }
    if (errors.length > 0) throw new AggregateError(errors, 'turn-rail-dedupe: detached rail 清理失败')
  }

  const reconcile = (): void => {
    if (disposed) return
    pruneDetachedRails()
    const rails = [...doc.querySelectorAll<HTMLElement>(RAIL)]
    for (const rail of rails) ensureMarkers(rail)

    if (rails.length <= 1) {
      // 回到单条时清掉 stale，避免皮肤切换后残留。
      if (rails.length === 1) {
        const handles = ensureMarkers(rails[0]!)
        handles.stale.remove()
        handles.keep.set('')
      }
      return
    }

    const [primary, ...rest] = rails
    const primaryMarkers = ensureMarkers(primary!)
    primaryMarkers.keep.set('')
    primaryMarkers.stale.remove()
    for (const rail of rest) {
      const handles = ensureMarkers(rail)
      handles.stale.set('')
      handles.keep.remove()
    }
  }

  const schedule = (): void => {
    if (disposed || frame !== undefined) return
    frame = win.requestAnimationFrame(() => {
      frame = undefined
      if (!disposed) reconcile()
    })
  }

  const onMutation = (): void => {
    if (!disposed) schedule()
  }

  const dispose = (): void => {
    if (disposed) return
    disposed = true
    const errors: unknown[] = []
    const attempt = (cleanup: () => void): void => {
      try { cleanup() } catch (error) { errors.push(error) }
    }

    try {
      attempt(() => observer?.disconnect())
      const pendingFrame = frame
      if (pendingFrame !== undefined) attempt(() => win.cancelAnimationFrame(pendingFrame))
    } finally {
      try {
        for (const handles of markers.values()) {
          attempt(() => handles.keep.dispose())
          attempt(() => handles.stale.dispose())
        }
      } finally {
        markers.clear()
        frame = undefined
      }
    }

    if (errors.length > 0) throw new AggregateError(errors, 'turn-rail-dedupe: teardown 清理失败')
  }

  try {
    observer = new MutationObserver(onMutation)
    observer.observe(doc.body, { childList: true, subtree: true })
    schedule()
    return { dispose }
  } catch (error) {
    const cleanupErrors: unknown[] = []
    try {
      try { observer?.disconnect() } catch (cleanupError) { cleanupErrors.push(cleanupError) }
      if (frame !== undefined) {
        try { win.cancelAnimationFrame(frame) } catch (cleanupError) { cleanupErrors.push(cleanupError) }
      }
      for (const handles of markers.values()) {
        try { handles.keep.dispose() } catch (cleanupError) { cleanupErrors.push(cleanupError) }
        try { handles.stale.dispose() } catch (cleanupError) { cleanupErrors.push(cleanupError) }
      }
    } finally {
      markers.clear()
      frame = undefined
    }
    if (cleanupErrors.length > 0) {
      throw new AggregateError([error, ...cleanupErrors], 'turn-rail-dedupe: 安装失败且清理异常')
    }
    throw error
  }
}

/** 观察索引栏增删；多 owner 共享 controller，最后一个 owner 清理全部插件标记。 */
export function dedupeTurnRails(doc: Document = document): () => void {
  if (doc.body === null) return () => {}
  return acquireOwnedController(
    doc.documentElement,
    RESOURCE_KEY,
    () => createTurnRailDedupeController(doc),
    controller => controller.dispose(),
  )
}
