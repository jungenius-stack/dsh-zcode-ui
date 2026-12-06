/**
 * 宿主 CSS 选择器锚点的纯解析工具（阶段 6.1 重写）。
 *
 * 为什么重写：旧实现是单条正则，把**注释、字符串字面量、CSS 规则体**里的类名
 * 一并算成"使用中的宿主锚点"，产生两类错：
 *
 *   误报——注释 `// 见 .IzP3Va_bubble 的说明` 里的类名被当成在用锚点，
 *          导致登记表被迫收录历史/说明性类名；
 *   漏报——源码里带转义引号的写法 `<code>[class*=\"wXeviG_trigger\"]</code>`
 *          匹配不到，而这是真实存在的写法。
 *
 * 现在按**词法阶段**处理：
 *   1. 剥掉注释（`//` 与块注释），用等长空白替换以保留位置；
 *   2. 还原转义引号；
 *   3. 再抽类名，只信「属性选择器值」与「裸类选择器」两种真实用法。
 *
 * 不引新依赖：本仓库的选择器都写在字符串字面量或样式块里，词法剥离够用，
 * 且比纯正则少误报。动态拼接的选择器按 6.1 要求登记为 unresolved，不猜。
 */
export type HostSelectorSource = { readonly name: string; readonly text: string }

/** 去掉模块分隔尾下划线，保留完整哈希前缀身份。 */
export function normalizeHostSelectorAnchor(value: string): string {
  return value.trim().replace(/_+$/, '')
}

/**
 * 剥离注释，用等长空白替换（保留换行与字符位置）。
 *
 * 字符串与模板字符串原样保留——里面的类名是真实使用，不能剥。
 */
export function stripComments(source: string): string {
  let out = ''
  let i = 0
  while (i < source.length) {
    const two = source.slice(i, i + 2)
    if (two === '//') {
      while (i < source.length && source[i] !== '\n') {
        out += ' '
        i += 1
      }
      continue
    }
    if (two === '/*') {
      out += '  '
      i += 2
      while (i < source.length && source.slice(i, i + 2) !== '*/') {
        out += source[i] === '\n' ? '\n' : ' '
        i += 1
      }
      if (i < source.length) {
        out += '  '
        i += 2
      }
      continue
    }
    const quote = source[i]
    if (quote === '"' || quote === "'" || quote === '`') {
      out += quote
      i += 1
      while (i < source.length) {
        const ch = source[i]
        if (ch === '\\') {
          out += source[i] + (source[i + 1] ?? '')
          i += 2
          continue
        }
        out += ch
        i += 1
        if (ch === quote) break
      }
      continue
    }
    out += source[i]
    i += 1
  }
  return out
}

/** 把源码里的转义引号还原，便于后续匹配。 */
function unescapeQuotes(text: string): string {
  return text.replace(/\\(["'`])/g, '$1')
}

/**
 * 抽取源码中的所有宿主类名锚点，按首次出现顺序去重。
 *
 * 判据：
 *   - `[class*=...]` 等属性选择器的值，**无论有无下划线都算**
 *     （显式声明"我在找宿主类名片段"，如 `[class*="plainname"]`）；
 *   - `.foo_bar` 形式的裸类选择器，只收**含下划线且含小写字母**的
 *     （ZCode/DSH 的 CSS Module 哈希命名），排除 `.d-none` 工具类与 `__dcu` 自有前缀。
 *
 * 注释已在词法阶段剥离，因此注释里的类名不会被误收。
 */
export function extractHostSelectorAnchors(source: string): string[] {
  const anchors = new Set<string>()
  const cleaned = unescapeQuotes(stripComments(source))
  const pattern = /\[class([*^$|~]?)=?\s*(["']?)([^"'\]]+)\2\]|\.([A-Za-z_][A-Za-z0-9_-]*)/g
  for (const match of cleaned.matchAll(pattern)) {
    const attributeValue = match[3]
    const bareClass = match[4]
    if (attributeValue !== undefined) {
      const anchor = normalizeHostSelectorAnchor(attributeValue)
      if (anchor !== '') anchors.add(anchor)
      continue
    }
    if (bareClass === undefined) continue
    if (!bareClass.includes('_') || !/[a-z]/.test(bareClass) || bareClass.startsWith('__dcu')) continue
    const anchor = normalizeHostSelectorAnchor(bareClass)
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
