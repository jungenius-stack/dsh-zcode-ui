/**
 * 动态属性 owner：首次记录原值，owner 期间允许动态 set/remove/toggle，
 * 最后一个 owner dispose 时恢复原值。写操作使用单调 sequence 决定 last-writer-wins。
 */
import type { OwnedResourceKey } from './owned-controller.ts'

interface DynamicOwner {
  resourceKey: OwnedResourceKey
  value: string | null
  sequence: number
}

interface DynamicEntry {
  original: string | null
  owners: Map<symbol, DynamicOwner>
  appliedSequence: number
}

export interface OwnedDynamicAttribute {
  set(value?: string): void
  remove(): void
  toggle(force?: boolean): void
  dispose(): void
}

const registries = new WeakMap<Element, Map<string, DynamicEntry>>()
let sequence = 0

function write(element: Element, name: string, value: string | null): void {
  if (value === null) element.removeAttribute(name)
  else element.setAttribute(name, value)
}

function latestOwner(entry: DynamicEntry): DynamicOwner | undefined {
  let latest: DynamicOwner | undefined
  for (const owner of entry.owners.values()) {
    if (latest === undefined || owner.sequence > latest.sequence) latest = owner
  }
  return latest
}

/**
 * 安装一个动态属性 owner。
 *
 * - 首次安装只记录原值，不改写物理属性。
 * - set/remove/toggle 每次都递增 sequence，即使值没有变化。
 * - dispose 非最后 writer 不改物理属性；dispose 最后 writer 应用最近剩余 owner。
 * - dispose 后所有写操作 no-op。
 */
export function installOwnedDynamicAttribute(
  element: Element,
  name: string,
  resourceKey: OwnedResourceKey,
): OwnedDynamicAttribute {
  let registry = registries.get(element)
  const createdRegistry = registry === undefined
  if (registry === undefined) {
    registry = new Map()
    registries.set(element, registry)
  }

  let entry = registry.get(name)
  if (entry === undefined) {
    let original: string | null
    try {
      original = element.getAttribute(name)
    } catch (error) {
      if (createdRegistry && registry.size === 0) registries.delete(element)
      throw error
    }
    entry = { original, owners: new Map(), appliedSequence: 0 }
    registry.set(name, entry)
  }

  let token: symbol
  try {
    token = Symbol(`owned-dynamic-attribute:${resourceKey}`)
    entry.owners.set(token, { resourceKey, value: entry.original, sequence: 0 })
  } catch (error) {
    // 原值已记录但 owner 未注册成功时，不能留下空 entry。
    if (entry.owners.size === 0) {
      registry.delete(name)
      if (registry.size === 0) registries.delete(element)
    }
    throw error
  }

  let disposed = false
  const mutate = (value: string | null): void => {
    if (disposed) return
    const owner = entry.owners.get(token)
    if (owner === undefined) return
    owner.value = value
    owner.sequence = ++sequence
    write(element, name, value)
    entry.appliedSequence = owner.sequence
  }

  return {
    set(value = '') { mutate(value) },
    remove() { mutate(null) },
    toggle(force) {
      if (disposed) return
      if (force !== undefined) {
        mutate(force ? '' : null)
        return
      }
      const owner = entry.owners.get(token)
      if (owner === undefined) return
      // 未传 force 时基于当前 owner 的逻辑值切换，不读取物理属性。
      mutate(owner.value === null ? '' : null)
    },
    dispose() {
      if (disposed) return
      disposed = true
      const owner = entry.owners.get(token)
      entry.owners.delete(token)

      if (entry.owners.size === 0) {
        registry.delete(name)
        if (registry.size === 0) registries.delete(element)
        write(element, name, entry.original)
        return
      }

      // 非最后 writer dispose 不触碰物理属性；尚未发生任何写操作时也不触碰。
      if (entry.appliedSequence !== 0 && owner?.sequence === entry.appliedSequence) {
        const next = latestOwner(entry)
        if (next !== undefined) {
          write(element, name, next.value)
          entry.appliedSequence = next.sequence
        }
      }
    },
  }
}
