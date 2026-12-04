/** Owner 引用计数 class 管理（2026-12-04，阶段 3.3b-1）。 */
export type ApplyOwnedClasses = (element: Element) => void

interface ClassesEntry {
  original: Map<string, boolean>
  owners: Map<symbol, ApplyOwnedClasses>
}

const registries = new WeakMap<Element, Map<string, ClassesEntry>>()
let ownerSequence = 0

/** 首次记录 class 原始状态；apply 由调用方切换；最后 dispose 恢复原始状态。 */
export function installOwnedClasses(element: Element, classes: string[], apply: ApplyOwnedClasses): () => void {
  const key = classes.join('\u0000')
  let registry = registries.get(element)
  if (registry === undefined) {
    registry = new Map()
    registries.set(element, registry)
  }
  let entry = registry.get(key)
  if (entry === undefined) {
    entry = { original: new Map(classes.map(name => [name, element.classList.contains(name)])), owners: new Map() }
    registry.set(key, entry)
  }
  const owner = Symbol(`owned-classes-${++ownerSequence}`)
  entry.owners.set(owner, apply)
  apply(element)

  let disposed = false
  return () => {
    if (disposed) return
    disposed = true
    entry.owners.delete(owner)
    if (entry.owners.size > 0) {
      const next = [...entry.owners.values()].at(-1)
      next?.(element)
      return
    }
    registry.delete(key)
    if (registries.get(element)?.size === 0) registries.delete(element)
    for (const [name, present] of entry.original) element.classList.toggle(name, present)
  }
}
