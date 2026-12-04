/** Owner 引用计数样式表（2026-12-04，阶段 3.3b-1）。 */
export type OwnedStyleKey = { id: string } | { dataPluginCss: string }

export interface InstallOwnedStyleOptions {
  plugin?: string
}

interface StyleEntry {
  element: HTMLStyleElement
  created: boolean
  originalCss: string | null
  owners: Map<symbol, string>
}

const registries = new WeakMap<Document, Map<string, StyleEntry>>()
let ownerSequence = 0

function keyLabel(key: OwnedStyleKey): string {
  return 'id' in key ? `#${key.id}` : `[data-plugin-css="${key.dataPluginCss}"]`
}

function findStyle(doc: Document, key: OwnedStyleKey): HTMLStyleElement | null {
  return [...doc.querySelectorAll<HTMLStyleElement>('style')].find(element =>
    'id' in key ? element.id === key.id : element.getAttribute('data-plugin-css') === key.dataPluginCss,
  ) ?? null
}

function latestCss(entry: StyleEntry): string | undefined {
  return [...entry.owners.values()].at(-1)
}

/**
 * 安装一个按 owner 引用计数的 style。
 * 同 key 多 owner 复用同一元素；内容冲突时更新并告警；最后 dispose 才删除/恢复。
 */
export function installOwnedStyle(
  doc: Document,
  key: OwnedStyleKey,
  css: string,
  options: InstallOwnedStyleOptions = {},
): () => void {
  let registry = registries.get(doc)
  if (registry === undefined) {
    registry = new Map()
    registries.set(doc, registry)
  }
  const label = keyLabel(key)
  let entry = registry.get(label)
  if (entry === undefined) {
    const existing = findStyle(doc, key)
    const element = existing ?? doc.createElement('style')
    if (existing === null) doc.head.appendChild(element)
    if ('id' in key) element.id = key.id
    else element.setAttribute('data-plugin-css', key.dataPluginCss)
    if (options.plugin !== undefined) element.setAttribute('data-plugin', options.plugin)
    entry = { element, created: existing === null, originalCss: existing?.textContent ?? null, owners: new Map() }
    registry.set(label, entry)
  }

  const owner = Symbol(`owned-style-${++ownerSequence}`)
  const previousCss = entry.element.textContent
  entry.owners.set(owner, css)
  if (previousCss !== css) {
    if (previousCss !== null && previousCss !== '') {
      console.warn(`[owned-style] 内容冲突：${label}，已更新为新内容`)
    }
    entry.element.textContent = css
  }

  let disposed = false
  return () => {
    if (disposed) return
    disposed = true
    entry.owners.delete(owner)
    if (entry.owners.size > 0) {
      const next = latestCss(entry)
      if (next !== undefined && entry.element.textContent !== next) entry.element.textContent = next
      return
    }
    registry.delete(label)
    if (registries.get(doc)?.size === 0) registries.delete(doc)
    if (entry.created) entry.element.remove()
    else entry.element.textContent = entry.originalCss
  }
}
