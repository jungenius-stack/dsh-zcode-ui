/**
 * 角色解析图（阶段 5.2）。
 *
 * 目标：把 asar 里的**原始信号**（CSS 自定义属性、JS 常量）映射到
 * `docs/baselines/zcode-<version>.json` 的 90 个语义角色，以便升级后能回答
 * 「哪些**消费角色**变了」，而不是甩一堆 CSS 变量噪声。
 *
 * 映射依据来自基线自身，不另维护第二份真源：
 *   - 每个角色的 `raw` 字段记录它来自哪个原始值（如 colors.background.raw.light = '#f8f8f8'）；
 *   - 每个角色的 `source` 字段记录它来自哪个 asar 文件（如 out/renderer/assets/styles-*.css）。
 * 因此「角色 → 信号」是可推导的：按 `source` 取文件、按命名约定定位变量、按 `computed` 比对。
 *
 * 命名约定（实测 4.1.2，599 个自定义属性）：
 *   colors.<name>        → `--color-<kebab(name)>`
 *   typography.<name>    → `--ui-font-size` 等，或值直接出现在声明里
 * 无法按约定定位的角色进 unresolved 队列，**不猜**。
 */

/** 把 camelCase 角色名转成 CSS 变量常用的 kebab 片段。 */
export function kebab(name) {
  return name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').replace(/_/g, '-').toLowerCase()
}

/**
 * 为一个角色生成候选 CSS 自定义属性名。
 *
 * 只产出**命名约定能推出**的候选，不做模糊搜索——模糊匹配会把
 * "看起来像"当成"就是这个"，那正是噪声来源。
 */
export function cssVariableCandidates(category, name) {
  const k = kebab(name)
  if (category === 'colors') return [`--color-${k}`, `--${k}`]
  if (category === 'typography') return [`--ui-${k}`, `--${k}`, `--font-${k}`]
  if (category === 'spacing') return [`--${k}`, `--space-${k}`]
  if (category === 'radii') return [`--radius-${k}`, `--${k}`]
  if (category === 'motion') return [`--${k}`, `--duration-${k}`]
  return [`--${k}`]
}

/**
 * JS 信号提取（阶段 5.1「JS-only 升级也要发现」）。
 *
 * 为什么需要它：部分角色不是 CSS 变量驱动的，而是 JS 里夹取/计算的常量。
 * 实测 ZCode 4.1.2 的 `styles-CcuRr74i.js` 里有：
 *   `qf(e){return ... Math.min(20,Math.max(12,Math.round(e))) : 14}`
 *   `setProperty("--ui-font-size", `${qf(e)}px`)`
 * 这条链对应基线的 typography.uiFontSizeBase = { defaultPx: 14, minPx: 12, maxPx: 20 }。
 *
 * 只提取**能被基线字段直接对上**的三类常量，不做泛化 JS 解析：
 *   - clamp 三元组：`Math.min(<max>, Math.max(<min>, ...))` 或取值分支里的默认值；
 *   - 默认字号字面量（`: 14` 形态）；
 *   - `--ui-font-size` 写入点的存在性（存在即说明该机制仍在用）。
 */
export function extractJsSignals(jsText) {
  const signals = {}
  // clamp 三元组：Math.min(A, Math.max(B, ...))
  const clamp = /Math\.min\(\s*(\d+(?:\.\d+)?)\s*,\s*Math\.max\(\s*(\d+(?:\.\d+)?)\s*,/.exec(jsText)
  if (clamp !== null) {
    signals.maxPx = Number(clamp[1])
    signals.minPx = Number(clamp[2])
  }
  // 默认值：`? ... : <n>` 里紧跟 clamp 的默认回落（实测 `: 14`）
  // 原文形如 `Math.min(20,Math.max(12,Math.round(e))):14` —— 两个右括号紧贴冒号。
  const defaultFallback = /Math\.max\(\s*\d+\s*,\s*Math\.round\([^)]*\)\)\)\s*:\s*(\d+(?:\.\d+)?)/.exec(jsText)
  if (defaultFallback !== null) signals.defaultPx = Number(defaultFallback[1])
  // --ui-font-size 写入点：存在即说明"由 JS 控制根字号"这条机制还在
  signals.writesUiFontSize = jsText.includes('--ui-font-size')
  return signals
}

/**
 * 把 JS 信号与基线某角色的 computed 比对，产出 changed 条目。
 *
 * 目前只覆盖 typography.uiFontSizeBase（实测形态）。其它角色若将来需要，
 * 在此按同样的「信号字段名 → computed 字段名」一一对应扩展，不猜。
 */
export function diffJsSignals({ baseline, jsSignals }) {
  const changed = []
  const role = baseline.roles?.typography?.uiFontSizeBase
  if (role === undefined || role.computed === null || typeof role.computed !== 'object') return changed
  const mapping = { defaultPx: 'defaultPx', minPx: 'minPx', maxPx: 'maxPx' }
  // 机制存在性：基线有该角色说明它由 JS 的 --ui-font-size 写入驱动。
  // 若新版 JS 里这个写入点消失，机制本身就没�� —— 必须报，不能静默。
  if (jsSignals.writesUiFontSize === false) {
    changed.push({
      roleId: 'typography.uiFontSizeBase',
      signal: 'js:writesUiFontSize',
      expected: true,
      actual: false,
      rawExpression: 'styles-*.js 中不再出现 --ui-font-size 写入点',
    })
  }

  for (const [signalKey, computedKey] of Object.entries(mapping)) {
    const expected = role.computed[computedKey]
    const actual = jsSignals[signalKey]
    if (expected === undefined || actual === undefined) continue
    if (Number(expected) !== Number(actual)) {
      changed.push({
        roleId: 'typography.uiFontSizeBase',
        signal: `js:${signalKey}`,
        expected: expected,
        actual: actual,
        rawExpression: 'styles-*.js clamp/默认值',
      })
    }
  }
  return changed
}

/**
 * 按**主题层优先级**提取 CSS 自定义属性。
 *
 * 为什么不能用「第一个声明为准」：真实 asar 的 --color-* 在多个选择器下各有一份，
 * 实测分布（colors-r2.md §2.1）：`:root,:host` 297 处、`.dark` 208、
 * `.theme-zai-light` 169、`.theme-zai-dark` 169。
 *
 * 而 analysis 明确记载：`:root,:host` 是**基底**，`.theme-zai-light` / `.theme-zai-dark`
 * 是**实际生效的 Zai 覆盖层**（documentElement.classList.toggle("theme-zai-light"..."theme-zai-dark")）。
 * 基线 computed 取的就是覆盖层的值（如 --color-background 在 .theme-zai-light 下是
 * #f8f8f8，而基底是 var(--color-neutral-50)=#fafafa）。
 *
 * 因此按 selectors 归属分桶收集，取**最高优先级桶**里存在的值；同桶内后声明覆盖先声明
 * （符合 CSS 层叠语义）。
 *
 * @returns {{ light: Map<string,string>, dark: Map<string,string>, base: Map<string,string> }}
 *   light = .theme-zai-light（缺失时回落 base）
 *   dark  = .theme-zai-dark 或 .dark
 *   base  = :root / :host / 无选择器前缀
 */
export function extractThemedCssVariables(css) {
  const buckets = { light: new Map(), dark: new Map(), base: new Map() }
  // 逐条规则解析：选择器块 { ... }。asar 的 CSS 是压缩单行，用非贪婪匹配块内容。
  for (const rule of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selectorText = rule[1].trim()
    const body = rule[2]
    // 跳过 @font-face / @keyframes 这类（body 里没有自定义属性，且 selector 含 @）
    if (selectorText.startsWith('@')) continue
    const isDarkTheme = /\.theme-zai-dark\b/.test(selectorText) || /(^|,)\s*\.dark\b/.test(selectorText)
    const isLightTheme = /\.theme-zai-light\b/.test(selectorText)
    const isBase = /:root|:host/.test(selectorText)
    if (!isDarkTheme && !isLightTheme && !isBase) continue
    const target = isDarkTheme ? buckets.dark : isLightTheme ? buckets.light : buckets.base
    for (const decl of body.matchAll(/(--[a-zA-Z0-9-]+)\s*:\s*([^;}]+)/g)) {
      // 同桶内后声明覆盖先声明（CSS 层叠）。
      target.set(decl[1], decl[2].trim())
    }
  }
  return buckets
}

/** 取某主题下生效的变量表：主题层优先，缺失回落基底。 */
export function effectiveVariables(buckets, theme = 'light') {
  const merged = new Map(buckets.base)
  const layer = theme === 'dark' ? buckets.dark : buckets.light
  for (const [k, v] of layer) merged.set(k, v)
  return merged
}

/** 从 CSS 文本里抓取所有自定义属性声明：name → 原始值（第一个声明为准）。 */
export function extractCssVariables(css) {
  const map = new Map()
  for (const match of css.matchAll(/(--[a-zA-Z0-9-]+)\s*:\s*([^;}]+)/g)) {
    const name = match[1]
    if (!map.has(name)) map.set(name, match[2].trim())
  }
  return map
}

/**
 * 递归解析 `var(--x)` 引用，直到拿到字面值。
 *
 * 为什么必须做：真实 asar 里语义变量几乎都是间接引用
 * （`--color-background: var(--color-neutral-50)` → `oklch(98.5% 0 0)`），
 * 而基线 `computed` 记的是**解析后的值**。不追链就永远比不相等。
 *
 * 环引用或超出深度时返回原表达式并标记 unresolvedReason，不猜。
 */
export function resolveVariable(value, variables, depth = 0) {
  if (depth > 12) return { value, cycle: true }
  const trimmed = String(value).trim()
  // 单层 var() 或无回退值的情形
  const single = /^var\(\s*(--[a-zA-Z0-9-]+)\s*(?:,\s*(.+))?\)$/.exec(trimmed)
  if (single !== null) {
    const target = variables.get(single[1])
    if (target === undefined) return { value: single[2]?.trim() ?? trimmed, missing: single[1] }
    return resolveVariable(target, variables, depth + 1)
  }
  // 复合表达式（如 `var(--a) var(--b)`、calc(...)）：替换其中每个 var() 后返回表达式
  if (trimmed.includes('var(')) {
    let replaced = trimmed
    let guard = 0
    while (replaced.includes('var(') && guard < 12) {
      const before = replaced
      replaced = replaced.replace(/var\(\s*(--[a-zA-Z0-9-]+)\s*(?:,\s*([^)]*))?\)/g, (whole, name, fallback) => {
        const v = variables.get(name)
        if (v === undefined) return fallback !== undefined ? fallback.trim() : whole
        return resolveVariable(v, variables, depth + guard + 1).value
      })
      guard += 1
      if (replaced === before) break
    }
    return { value: replaced }
  }
  return { value: trimmed }
}

/**
 * 把颜色表达式归一化成 `#rrggbb` / `rgba(...)`，便于与基线比对。
 *
 * 只处理基线里真实出现过的形态：hex、rgb()/rgba()、oklch()、以及 `#fff` 这类缩写。
 * oklch 用标准矩阵换算（与浏览器一致的 sRGB primaries / D65 白点）。
 * 无法解析时原样返回，交给上层判 unresolved。
 */
export function normalizeColor(input) {
  const text = String(input).trim().toLowerCase()
  // 8 位 hex（#rrggbbaa）→ rgba()，与基线常见的 rgba(13,13,13,0.102) 对齐。
  const hex8 = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/.exec(text)
  if (hex8 !== null) {
    const a = Math.round((parseInt(hex8[4], 16) / 255) * 1000) / 1000
    return a >= 1
      ? `#${hex8[1]}${hex8[2]}${hex8[3]}`
      : `rgba(${parseInt(hex8[1], 16)},${parseInt(hex8[2], 16)},${parseInt(hex8[3], 16)},${a})`
  }
  if (/^#[0-9a-f]{6}$/.test(text)) return text
  if (/^#[0-9a-f]{3}$/.test(text)) return `#${text[1]}${text[1]}${text[2]}${text[2]}${text[3]}${text[3]}`
  // color-mix(in oklab, <color> <pct>%, transparent) → 半透明同色。
  // 只处理这一种实测形态（基线 foregroundSubtle 70% / foregroundSubtlest 40%）。
  const mix = /^color-mix\(\s*in\s+oklab\s*,\s*(.+?)\s+([\d.]+)%\s*,\s*transparent\s*\)$/.exec(text)
  if (mix !== null) {
    const base = normalizeColor(mix[1])
    const alpha = Math.round((Number(mix[2]) / 100) * 1000) / 1000
    const hex = /^#([0-9a-f]{6})$/.exec(base)
    if (hex !== null) {
      return `rgba(${parseInt(hex[1].slice(0, 2), 16)},${parseInt(hex[1].slice(2, 4), 16)},${parseInt(hex[1].slice(4, 6), 16)},${alpha})`
    }
    return base === text ? text : `${base}/${alpha}`
  }
  const rgba = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+))?\s*\)$/.exec(text)
  if (rgba !== null) {
    const r = Math.round(Number(rgba[1])), g = Math.round(Number(rgba[2])), b = Math.round(Number(rgba[3]))
    const a = rgba[4] === undefined ? 1 : Number(rgba[4])
    return a >= 1 ? `#${[r, g, b].map(v => v.toString(16).padStart(2, '0')).join('')}` : `rgba(${r},${g},${b},${a})`
  }
  const oklch = /^oklch\(\s*([\d.]+)(%?)\s+([\d.-]+)\s+([\d.-]+)(?:\s*\/\s*([\d.]+%?))?\s*\)$/.exec(text)
  if (oklch !== null) {
    const lightness = oklch[2] === '%' ? Number(oklch[1]) / 100 : Number(oklch[1])
    const chroma = Number(oklch[3])
    const hue = (Number(oklch[4]) * Math.PI) / 180
    const rgb = oklchToSrgb(lightness, chroma, hue)
    if (rgb === null) return text
    const [r, g, b] = rgb
    if (oklch[5] === undefined) return `#${[r, g, b].map(v => v.toString(16).padStart(2, '0')).join('')}`
    const a = oklch[5].endsWith('%') ? Number(oklch[5].slice(0, -1)) / 100 : Number(oklch[5])
    return `rgba(${r},${g},${b},${Math.round(a * 1000) / 1000})`
  }
  return text
}

/** OKLCH → sRGB（Ottosson 的 oklab 换算；与 CSS Color 4 参考实现一致）。 */
function oklchToSrgb(L, C, hRad) {
  const a = C * Math.cos(hRad)
  const b = C * Math.sin(hRad)
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b
  const s_ = L - 0.0894841775 * a - 1.2914855480 * b
  const l = l_ ** 3, m = m_ ** 3, s = s_ ** 3
  const lin = [
    +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s,
  ]
  const encode = v => {
    if (!Number.isFinite(v)) return null
    const clamped = Math.min(1, Math.max(0, v))
    const encoded = clamped <= 0.0031308 ? 12.92 * clamped : 1.055 * clamped ** (1 / 2.4) - 0.055
    return Math.round(encoded * 255)
  }
  const out = lin.map(encode)
  return out.includes(null) ? null : out
}

/**
 * 建立「角色 → 信号」解析图。
 *
 * @param {object} input
 * @param {object} input.baseline 批准基线（docs/baselines/zcode-*.json）
 * @param {Map<string,string>} input.cssVariables 从当前 asar CSS 提取的变量表
 * @returns {{ resolved: Array, unresolved: Array, stats: object }}
 *   resolved 每项：{ roleId, category, name, mode, signal, expected, actual }
 *     mode = 'css-variable'     按约定定位到变量
 *     mode = 'unmapped'         该角色本就不来自 CSS 变量（如 JS 常量、复合值）
 */
export function buildRoleResolution({ baseline, cssVariables }) {
  const resolved = []
  const unresolved = []
  let cssMapped = 0
  let unmapped = 0

  for (const [category, roles] of Object.entries(baseline.roles ?? {})) {
    for (const [name, role] of Object.entries(roles ?? {})) {
      const roleId = `${category}.${name}`
      const computed = role.computed
      const raw = role.raw
      const candidates = cssVariableCandidates(category, name)
      let signal = null
      let actual = null
      for (const candidate of candidates) {
        if (cssVariables.has(candidate)) {
          signal = candidate
          actual = cssVariables.get(candidate)
          break
        }
      }
      if (signal === null) {
        // 没有按约定找到变量：登记为 unmapped，不猜。
        unmapped += 1
        resolved.push({
          roleId,
          category,
          name,
          mode: 'unmapped',
          signal: null,
          expected: computed,
          actual: null,
          // 说明该角色为何没有 CSS 信号：来自 JS、复合值、或命名不符合约定。
          reason: typeof raw === 'string' && /JS|js|clamp|calc/.test(raw)
            ? 'raw 描述里含 JS/计算语义，不是单条 CSS 变量'
            : '按命名约定未定位到 CSS 变量',
        })
        continue
      }
      cssMapped += 1
      resolved.push({ roleId, category, name, mode: 'css-variable', signal, expected: computed, actual })
    }
  }

  // unresolved 队列：从 asar CSS 里存在、但没有任何角色认领的变量。
  const claimed = new Set(resolved.filter(r => r.signal !== null).map(r => r.signal))
  for (const [name, value] of cssVariables) {
    if (claimed.has(name)) continue
    unresolved.push({ signal: name, actual: value, reason: '没有任何批准角色按命名约定认领该变量' })
  }

  return {
    resolved,
    unresolved,
    stats: {
      roles: resolved.length,
      cssMapped,
      unmapped,
      cssVariables: cssVariables.size,
      unresolvedVariables: unresolved.length,
    },
  }
}
