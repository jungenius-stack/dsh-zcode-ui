/** ZCode 明暗主题信号归一化（2026-12-04，阶段 3.3a）。 */
export type ZCodeTheme = 'light' | 'dark'

export interface ResolveZCodeThemeOptions {
  /** syncZCodeTheme 镜像 class 时忽略 class，避免移除宿主属性后被自身旧 class 锁死。 */
  ignoreThemeClasses?: boolean
}

/**
 * 只读宿主属性与 theme-zai-* class，不读取 prefers-color-scheme。
 * 显式浅色信号优先于系统深色；宿主属性仍是唯一真源。
 */
export function resolveZCodeTheme(doc: Document, options: ResolveZCodeThemeOptions = {}): ZCodeTheme {
  const root = doc.documentElement
  const body = doc.body
  if (body?.hasAttribute('data-ds-dark-theme') === true || root?.hasAttribute('data-ds-dark-theme') === true) {
    return 'dark'
  }
  if (options.ignoreThemeClasses !== true) {
    if (root?.classList.contains('theme-zai-dark') === true || body?.classList.contains('theme-zai-dark') === true) {
      return 'dark'
    }
    if (root?.classList.contains('theme-zai-light') === true || body?.classList.contains('theme-zai-light') === true) {
      return 'light'
    }
  }
  return 'light'
}
