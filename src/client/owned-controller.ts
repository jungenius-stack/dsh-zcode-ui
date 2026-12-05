/**
 * 按 target + 稳定资源名隔离的 controller owner/refcount。
 *
 * 同一 Document/Element 可以同时承载多个独立资源；只有 target 与 resourceKey
 * 都相同才共享 controller。最后一个 owner dispose 时清理 registry 并执行 teardown。
 */

export type OwnedResourceKey = string

interface ControllerEntry<T> {
  value: T
  owners: Set<symbol>
  teardown: (value: T) => void
}

const registries = new WeakMap<object, Map<OwnedResourceKey, ControllerEntry<unknown>>>()

/**
 * 获取一个共享 controller 的 owner。
 *
 * create() 成功后才注册 entry；create() 失败不会留下半初始化状态。
 * 返回的 disposer 幂等，最后一个 owner 才执行 teardown。
 */
export function acquireOwnedController<T>(
  target: object,
  resourceKey: OwnedResourceKey,
  create: () => T,
  teardown: (value: T) => void,
): () => void {
  let registry = registries.get(target)
  const createdRegistry = registry === undefined
  if (registry === undefined) {
    registry = new Map()
    registries.set(target, registry)
  }

  let entry = registry.get(resourceKey) as ControllerEntry<T> | undefined
  if (entry === undefined) {
    // 先创建再注册：create 抛错时不能留下可复用的半初始化 entry。
    let value: T
    try {
      value = create()
    } catch (error) {
      if (createdRegistry && registry.size === 0) registries.delete(target)
      throw error
    }
    entry = { value, owners: new Set(), teardown }
    registry.set(resourceKey, entry as ControllerEntry<unknown>)
  }

  const owner = Symbol(resourceKey)
  entry.owners.add(owner)
  let disposed = false

  return () => {
    if (disposed) return
    disposed = true
    entry.owners.delete(owner)
    if (entry.owners.size > 0) return

    // 先摘 registry，再执行 teardown：即使 teardown 抛错，后续安装也会创建新 controller。
    registry.delete(resourceKey)
    if (registry.size === 0) registries.delete(target)
    entry.teardown(entry.value)
  }
}
