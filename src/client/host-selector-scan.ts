/**
 * 宿主 CSS 选择器锚点的纯解析工具。
 *
 * 静态契约检查不能只匹配 `_foo`：ZCode/DSH 的 CSS Module 还大量使用
 * `wXeviG_trigger`、`ST7X_W_header` 这类完整哈希前缀。这里统一抽取
 * `[class*=...]` / `[class^=...]` / `[class$=...]` / `[class~=...]` 的锚点，
 * 供登记表与 CI 使用。
 */
export type HostSelectorSource = { readonly name: string; readonly text: string }

/** 去掉模块分隔尾下划线，保留完整哈希前缀身份。 */
export function normalizeHostSelectorAnchor(value: string): string {
  return value.trim().replace(/_+$/, '')
}

/** 抽取源码中的所有宿主类名锚点，按首次出现顺序去重。 */
export function extractHostSelectorAnchors(source: string): string[] {
  const anchors = new Set<string>()
  const pattern = /\[class[*^$|]?=?(["']?)([^"'\]]+)\1\]|\.([A-Za-z_][A-Za-z0-9_-]*)/g
  for (const match of source.matchAll(pattern)) {
    const value = match[2] ?? match[3]
    if (!value || (match[3] !== undefined && (!value.includes('_') || !/[a-z]/.test(value) || value.startsWith('__dcu')))) continue
    const anchor = normalizeHostSelectorAnchor(value)
    if (anchor !== '') anchors.add(anchor)
  }
  return [...anchors]
}

/** 返回源码中出现、但没有在登记表中的锚点。 */
export function findUnregisteredHostSelectorAnchors(
  sources: readonly HostSelectorSource[],
  registered: ReadonlySet<string>,
): string[] {
  const used = new Set<string>()
  for (const source of sources) {
    for (const anchor of extractHostSelectorAnchors(source.text)) used.add(anchor)
  }
  return [...used].filter(anchor => !registered.has(anchor)).sort()
}
