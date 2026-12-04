/** Owner 引用计数属性（2026-12-04，阶段 3.3b-1）。 */
interface AttributeEntry {
  original: string | null
  owners: Map<symbol, string>
}

const registries = new WeakMap<Element, Map<string, AttributeEntry>>()
let ownerSequence = 0

/** 首次记录原值，多 owner 复用；最后 dispose 恢复原值。 */
export function installOwnedAttribute(element: Element, name: string, value: string): () => void {
  let registry = registries.get(element)
  if (registry === undefined) {
    registry = new Map()
    registries.set(element, registry)
  }
  let entry = registry.get(name)
  if (entry === undefined) {
    entry = { original: element.getAttribute(name), owners: new Map() }
    registry.set(name, entry)
  }
  const owner = Symbol(`owned-attribute-${++ownerSequence}`)
  entry.owners.set(owner, value)
  element.setAttribute(name, value)

  let disposed = false
  return () => {
    if (disposed) return
    disposed = true
    entry.owners.delete(owner)
    if (entry.owners.size > 0) {
      element.setAttribute(name, [...entry.owners.values()].at(-1) ?? value)
      return
    }
    registry.delete(name)
    if (registries.get(element)?.size === 0) registries.delete(element)
    if (entry.original === null) element.removeAttribute(name)
    else element.setAttribute(name, entry.original)
  }
}
