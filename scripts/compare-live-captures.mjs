#!/usr/bin/env node
/**
 * 比较两份活体采集 JSON，按语义角色输出差异（阶段 4.3）。
 *
 * 用法：
 *   node scripts/compare-live-captures.mjs --zcode <json> --dsh <json> [--out <json>]
 *     [--allow-viewport-diff --waiver-reason "..."]

 * 支持两类采集 schema：
 *   items 型    { items:[{ name, found, geom, styles, text, cls }] }
 *   headings 型 { headings:[{ tag, text, fontSize, lineHeight, fontWeight, letterSpacing,
 *                            color, geom }], switches?:[], buttons?:[] }
 *
 * 只比较有意义的语义属性；不比较窗口坐标、文本宽度或页面私有结构。
 *
 * exit 0=全部 PASS，1=存在差异，2=输入/证据无效，3=环境不一致（INVALID_ENVIRONMENT）。
 * 环境不一致时不产出任何 PASS/DIFF —— 不同环境的样式对比没有意义。
 */
import { mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

/** headings 型里可以组装成 styles 的扁平字段（顺序即报告顺序）。 */
const HEADING_STYLE_FIELDS = ['fontSize', 'lineHeight', 'fontWeight', 'letterSpacing', 'color']
/** switches 比 headings 多一个背景色。 */
const SWITCH_STYLE_FIELDS = [...HEADING_STYLE_FIELDS, 'backgroundColor']

/**
 * 角色规则。`requires` 显式声明这条规则需要条目具备什么能力：
 *   styles   条目必须有 styles 对象（buttons 没有）
 *   geometry 条目必须有 geom 对象（buttons 没有）
 *   count    比较数组长度（buttons 只能这样比）
 *
 * `aliases` 让同一角色在两类 schema 下都能命中：
 *   items 型用采集时的 item 名，headings 型用归一化后的标题名。
 */
export const RULES = {
  'settings-title': {
    appliesTo: ['items', 'headings'],
    requires: ['styles', 'geometry'],
    styles: ['fontSize', 'lineHeight', 'fontWeight', 'letterSpacing', 'color'],
    geometry: ['h'],
    aliases: { zcode: ['settings-title'], dsh: ['settings-heading', 'settings-title'] },
  },
  'foreground': {
    appliesTo: ['items', 'headings'],
    requires: ['styles'],
    styles: ['color'],
    aliases: { zcode: ['foreground'], dsh: ['foreground'] },
  },
  'settings-heading': {
    // 只对 headings 型有意义：items 型采集里没有"按标题文本命名"的条目。
    appliesTo: ['headings'],
    requires: ['styles'],
    styles: ['fontSize', 'lineHeight', 'fontWeight', 'letterSpacing', 'color'],
    aliases: { zcode: ['settings-heading'], dsh: ['settings-heading'] },
  },
  'switch-default': {
    appliesTo: ['items', 'headings'],
    requires: ['styles', 'geometry'],
    // 2026-12-06（4.5）：只比开关**自身**的视觉属性。
    // 原先把 fontSize/lineHeight/color 也算进来是错的——开关是空文本的
    // `[role=switch]` 按钮（实测 innerText === ""），这三项是继承自父容器的值，
    // 不是开关规格。实测 DSH 13px/#000000 vs ZCode 14px/#171717 的"差异"
    // 全部来自这个误判，与开关外观无关。
    // 真正决定外观的是：尺寸、内边距、圆角、背景（轨道色）。
    styles: ['backgroundColor', 'borderTopLeftRadius', 'paddingTop'],
    geometry: ['w', 'h'],
    // headings 型的开关按 `switch:<index>` 命名，第一个开关即 switch:0。
    aliases: { zcode: ['switch', 'switch:0'], dsh: ['switch', 'switch:0'] },
  },
  'button-existence': {
    // 只对 headings 型有意义：items 型根本没有 buttons 数组。
    appliesTo: ['headings'],
    requires: ['count'],
    count: 'buttons',
    aliases: {},
  },
  'composer-input': {
    // 2026-12-07（4.4 第 2 个页面）：输入框本体。
    // 两侧结构不同（ZCode 只有 [contenteditable=true]，DSH 有 [data-composer-input=true]），
    // 但**元素语义相同**——都是那个可编辑输入区，因此可以按同一角色比较。
    // 只比输入框自身的排版与底色，不比宽度：两侧容器布局不同
    // （ZCode 886px / DSH 839px），宽度差属于外层容器而非输入框样式。
    appliesTo: ['items'],
    requires: ['styles', 'geometry'],
    styles: ['fontSize', 'lineHeight', 'color', 'backgroundColor', 'paddingTop', 'borderTopLeftRadius'],
    geometry: ['h'],
    aliases: { zcode: ['composer-input'], dsh: ['composer-input'] },
  },
  'user-bubble': {
    // 2026-12-07（4.4 第 4 个页面）：用户气泡本体。
    // 只比气泡自身的排版与形状，**不比高度**：气泡高度随消息内容长度变化
    // （实测 ZCode 45px / DSH 178px，那是内容差异不是样式差异）。
    // 圆角四角都参与比较——2026-12-07 实测 ZCode 是四角等值 24px（squircle 终态），
    // 不是基线 raw 曾记的「rounded-xl + rounded-tr-xs 尾巴」形。
    appliesTo: ['items'],
    requires: ['styles'],
    styles: [
      'fontSize', 'lineHeight', 'color', 'backgroundColor',
      'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft',
      'borderTopLeftRadius', 'borderTopRightRadius', 'borderBottomRightRadius', 'borderBottomLeftRadius',
    ],
    aliases: { zcode: ['user-bubble'], dsh: ['user-bubble'] },
  },
  'turn-navigator-item': {
    // 2026-12-07（4.4 第 5 个页面）：轮次导航的单个刻度按钮。
    // 只比**图形与配色**，不比 fontSize/lineHeight：刻度是空文本 button
    // （两侧实测 innerText === ""），字号行高都是继承值，不是刻度规格；
    // 实测差异（ZCode 16/24 vs DSH 13/18）即来自此，与刻度外观无关。
    // 也不比数量：ZCode 53 个刻度（53 轮）vs DSH 1 个（当前会话 1 轮），随会话变化。
    appliesTo: ['items'],
    requires: ['styles', 'geometry'],
    styles: ['color', 'backgroundColor', 'borderTopLeftRadius', 'opacity', 'boxShadow'],
    geometry: ['w', 'h'],
    aliases: { zcode: ['turn-item'], dsh: ['turn-item'] },
  },
  'tool-menu-add': {
    // 2026-12-07（4.4 第 6 个页面）：输入区「添加上下文」类图标按钮。
    // 只比配色与形状 + 尺寸（两侧都是 28×28 的方形图标钮，宽度稳定可比）。
    appliesTo: ['items'],
    requires: ['styles', 'geometry'],
    styles: ['color', 'backgroundColor', 'borderTopLeftRadius', 'opacity', 'boxShadow'],
    geometry: ['w', 'h'],
    aliases: { zcode: ['tool-menu-add'], dsh: ['tool-menu-add'] },
  },
  'tool-menu-model': {
    // 模型选择 chip。**不比宽度**：文案随当前模型名长短变化
    // （ZCode 197.9px vs DSH 188.4px 即模型名差异），不是样式规格。
    // 也不比 fontSize：chip 内有的带图标有的不带，字号继承链不同。
    appliesTo: ['items'],
    requires: ['styles', 'geometry'],
    styles: ['color', 'backgroundColor', 'borderTopLeftRadius', 'opacity', 'boxShadow'],
    geometry: ['h'],
    aliases: { zcode: ['tool-menu-model'], dsh: ['tool-menu-model'] },
  },
}

/**
 * 4.3 之前的两个角色。保留它只为向后兼容 `compare(zcode, dsh)` 的既有调用方与
 * 既有测试（它们断言"只有这两个角色"的语义）；CLI 与新测试一律走 RULES。
 */
export const LEGACY_RULES = {
  'settings-title': RULES['settings-title'],
  'foreground': RULES['foreground'],
}

/** 把标题文本归一化成条目名：小写、空白折叠成连字符、截断 40、只留 [a-z0-9-]。 */
export function normalizeHeadingName(text) {
  const raw = String(text ?? '')
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
  const truncated = raw.slice(0, 40)
  return truncated === '' ? 'heading' : truncated
}

/** 从 htmlClass / bodyDark 推导主题；推不出就是 unknown，不猜。 */
export function deriveTheme(data) {
  const htmlClass = String(data?.htmlClass ?? '')
  if (htmlClass.includes('theme-zai-dark') || data?.bodyDark === true) return 'dark'
  if (htmlClass.includes('theme-zai-light') || data?.bodyDark === false) return 'light'
  return 'unknown'
}

/** 页面身份：主机 + 路径前缀；title 单独记，但同属 page 字段。 */
export function derivePage(data) {
  const url = String(data?.url ?? '')
  let host = ''
  let path = url
  try {
    const parsed = new URL(url)
    host = `${parsed.protocol}//${parsed.host}`
    path = parsed.pathname
  } catch {
    // 非标准 URL：整串当路径，主机留空。
  }
  return { url, host, path, title: String(data?.title ?? '') }
}

const samePage = (a, b) => {
  if (a.host !== b.host) return false
  // 路径按前缀比较：同一 index.html 带不同 query 视为同一页。
  const [short, long] = a.path.length <= b.path.length ? [a.path, b.path] : [b.path, a.path]
  // 只判主机与路径前缀。title 保留在 env 里供人读，不作 diff 触发条件——
  // headings 型采集本来就没有 title 字段，拿它当判据会把"没采集"误判成"页面不同"。
  return long.startsWith(short)
}

/**
 * 把一份采集归一化成内部统一形态。
 *
 * @returns {{ schema:'items'|'headings', env:object, entries:Map<string,object>, counts:object, raw:object }}
 */
export function normalizeCapture(data, label = 'capture') {
  if (data === null || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error(`${label} 不是 JSON 对象`)
  }
  const hasItems = Array.isArray(data.items)
  const hasHeadings = Array.isArray(data.headings)
  if (!hasItems && !hasHeadings) {
    throw new Error(`${label} 既没有 items 也没有 headings 数组，无法识别采集 schema`)
  }

  const entries = new Map()
  const counts = { buttons: null, switches: null }
  const env = {
    viewport: Array.isArray(data.viewport) ? data.viewport : null,
    dpr: typeof data.dpr === 'number' ? data.dpr : null,
    theme: deriveTheme(data),
    rootFontSize: 'unknown',
    page: derivePage(data),
    htmlClass: data.htmlClass ?? null,
  }

  if (hasItems) {
    for (const item of data.items) {
      if (item === null || typeof item !== 'object') continue
      const name = String(item.name ?? '')
      if (name === '') continue
      entries.set(name, {
        name,
        kind: 'item',
        found: item.found ?? 0,
        geom: item.geom ?? null,
        styles: item.styles ?? null,
        text: item.text ?? '',
        cls: item.cls ?? '',
        rawText: item.text ?? '',
      })
      // root 条目的 fontSize 即根字号。
      if (name === 'root' && typeof item.styles?.fontSize === 'string') {
        env.rootFontSize = item.styles.fontSize
      }
    }
  } else {
    data.headings.forEach((heading, index) => {
      if (heading === null || typeof heading !== 'object') return
      const base = normalizeHeadingName(heading.text)
      // 重名追加 #index，保证不互相覆盖；原始 text 留在 rawText 供报告显示。
      const name = entries.has(base) ? `${base}#${index}` : base
      const styles = {}
      for (const field of HEADING_STYLE_FIELDS) {
        if (heading[field] !== undefined) styles[field] = heading[field]
      }
      entries.set(name, {
        name,
        kind: 'heading',
        found: 1,
        geom: heading.geom ?? null,
        styles,
        text: heading.text ?? '',
        cls: heading.cls ?? '',
        rawText: heading.text ?? '',
        tag: heading.tag ?? null,
      })
    })

    if (Array.isArray(data.switches)) {
      counts.switches = data.switches.length
      data.switches.forEach((node, index) => {
        if (node === null || typeof node !== 'object') return
        const styles = {}
        for (const field of SWITCH_STYLE_FIELDS) {
          if (node[field] !== undefined) styles[field] = node[field]
        }
        entries.set(`switch:${index}`, {
          name: `switch:${index}`,
          kind: 'switch',
          found: 1,
          geom: node.geom ?? null,
          styles,
          text: node.text ?? '',
          cls: node.cls ?? '',
          rawText: node.text ?? '',
        })
      })
    }

    if (Array.isArray(data.buttons)) {
      counts.buttons = data.buttons.length
      data.buttons.forEach((node, index) => {
        // buttons 只有 { text, aria, title }：没有 styles、没有 geom，只能比数量。
        entries.set(`button:${index}`, {
          name: `button:${index}`,
          kind: 'button',
          found: 1,
          geom: null,
          styles: null,
          text: node?.text ?? '',
          aria: node?.aria ?? null,
          title: node?.title ?? null,
          cls: '',
          rawText: node?.text ?? '',
        })
      })
    }
  }

  return { schema: hasItems ? 'items' : 'headings', env, entries, counts, raw: data }
}

/** 按别名找条目；`found === 0` 视为没找到（采集到了但选择器没选中）。 */
function findEntry(capture, aliases) {
  for (const alias of aliases ?? []) {
    const entry = capture.entries.get(alias)
    if (entry !== undefined && entry.found > 0) return entry
  }
  return null
}

/**
 * 解析 page anchor 参数。
 *
 * 支持两种写法：
 *   `settings-title`                       → 两侧共用同一别名表
 *   `zcode=settings-title dsh=settings-heading` → 两侧各自别名（逗号分隔可多个）
 *
 * 为什么需要两种：两侧采集预设的条目名本来就可能不同（ZCode 的 preset 叫
 * `settings-title`，DSH 的 preset 叫 `settings-heading`），这是采集侧的命名差异，
 * 不是页面不同。要求两侧同名等于把采集命名当契约，是错的方向。
 */
export function parsePageAnchor(value) {
  const text = String(value ?? '').trim()
  const sideMatch = (side) => {
    const m = new RegExp(`${side}=([^\\s]+)`).exec(text)
    return m === null ? null : m[1].split(',').map(s => s.trim()).filter(Boolean)
  }
  const zSide = sideMatch('zcode')
  const dSide = sideMatch('dsh')
  if (zSide !== null || dSide !== null) {
    const fallback = [...(zSide ?? []), ...(dSide ?? [])]
    return { zcode: zSide ?? fallback, dsh: dSide ?? fallback }
  }
  const list = text.split(',').map(s => s.trim()).filter(Boolean)
  return { zcode: list, dsh: list }
}

/**
 * 样式值语义等价判定。
 *
 * 为什么需要它：同一个视觉结果可以有多种 CSS 写法，逐字符比较会制造假差异。
 * 目前只处理一条有实测证据的情形：
 *
 *   圆角"全圆"——ZCode 用 Tailwind `rounded-full` 编译成 1.67772e+07px
 *   （= 2^24，一个足够大的哨兵值），DSH 插件写 999px。两者渲染结果相同：
 *   只要半径 ≥ 元素高度的一半（且 ≥ 宽度的一半时左右都圆），四角就是全圆。
 *   实测证据：captures/4.1.2/... 的 switch radius=1.67772e+07px / geom.h=18，
 *   captures/dsh-0.2.1-rc.2/... 同元素 999px / geom.h=18，视觉一致。
 *
 * 不做的事：
 *   - 不做通用数值容差（那会把"30px vs 31px"这类真差异也吞掉）；
 *   - 不按属性名硬编码白名单式的"忽略"，只在**语义确实等价**时判等。
 */
export function styleValuesEquivalent(prop, zValue, dValue, zGeom, dGeom) {
  if (zValue === dValue) return true
  if (!/^border(Top|Bottom)?(Left|Right)?Radius$|^borderRadius$/.test(prop)) return false
  const zpx = parseFloat(String(zValue))
  const dpx = parseFloat(String(dValue))
  if (!Number.isFinite(zpx) || !Number.isFinite(dpx)) return false
  // 两侧都必须"达到全圆"才算等价：半径 >= 自身高度的一半。
  const zn = Number(zGeom?.h ?? 0)
  const dn = Number(dGeom?.h ?? 0)
  if (zn <= 0 || dn <= 0) return false
  return zpx * 2 >= zn && dpx * 2 >= dn
}

/**
 * 环境一致性闸门。
 *
 * 任何一项不一致 → INVALID_ENVIRONMENT，调用方不得继续做角色比较。
 * 豁免必须显式开启且带非空 reason；dpr 不允许豁免。
 *
 * @param {object} zcodeEnv normalizeCapture(...).env
 * @param {object} dshEnv   normalizeCapture(...).env
 * @param {object} expectations { allowViewportDiff, allowThemeDiff, allowPageDiff,
 *                                allowRootFontSizeDiff, allowDprDiff, reason }
 */
export function checkEnvironment(zcodeEnv, dshEnv, expectations = {}, zcodeCapture = null, dshCapture = null) {
  const allow = {
    dpr: false,
    viewport: false,
    theme: false,
    rootFontSize: false,
    page: false,
    ...expectations,
  }
  if (allow.allowDprDiff === true) {
    throw new Error('dpr 不允许豁免：DPR 不同意味着渲染密度不同，任何样式对比都无意义')
  }

  const waivable = [
    ['viewport', allow.allowViewportDiff === true],
    ['theme', allow.allowThemeDiff === true],
    ['rootFontSize', allow.allowRootFontSizeDiff === true],
    ['page', allow.allowPageDiff === true],
  ]
  const reason = allow.reason
  for (const [field, enabled] of waivable) {
    if (enabled && (typeof reason !== 'string' || reason.trim() === '')) {
      throw new Error(`豁免 ${field} 必须提供非空 waiver reason`)
    }
  }

  const diffs = []
  const waivers = []

  if (zcodeEnv.dpr !== dshEnv.dpr) {
    diffs.push({ field: 'dpr', zcode: zcodeEnv.dpr, dsh: dshEnv.dpr })
  }

  const viewportDiffers = JSON.stringify(zcodeEnv.viewport) !== JSON.stringify(dshEnv.viewport)
  if (viewportDiffers) {
    if (allow.allowViewportDiff === true) {
      waivers.push({ field: 'viewport', reason })
    } else {
      diffs.push({ field: 'viewport', zcode: zcodeEnv.viewport, dsh: dshEnv.viewport })
    }
  }

  if (zcodeEnv.theme !== dshEnv.theme) {
    if (allow.allowThemeDiff === true) {
      waivers.push({ field: 'theme', reason })
    } else {
      diffs.push({ field: 'theme', zcode: zcodeEnv.theme, dsh: dshEnv.theme })
    }
  }

  // rootFontSize 只有 items 型才采得到（root 条目的 fontSize）。unknown 表示
  // "这份 schema 表达不了"，属于能力缺口而非不一致：不判 diff，也不静默当成相同。
  const rootKnown = zcodeEnv.rootFontSize !== 'unknown' && dshEnv.rootFontSize !== 'unknown'
  if (rootKnown && zcodeEnv.rootFontSize !== dshEnv.rootFontSize) {
    if (allow.allowRootFontSizeDiff === true) {
      waivers.push({ field: 'rootFontSize', reason })
    } else {
      diffs.push({ field: 'rootFontSize', zcode: zcodeEnv.rootFontSize, dsh: dshEnv.rootFontSize })
    }
  }

  // ── page（页面身份）───────────────────────────────────────────────────────
  //
  // 2026-12-06（4.5）：跨应用比较时 URL **必然不同**——ZCode 是
  // `file:///Applications/ZCode.app/.../index.html`，DSH 是 `dsh-app://app/`。
  // 若仍按 host+path 判等，任何 ZCode↔DSH 对比都会 INVALID_ENVIRONMENT，
  // 这道检查在真实用途里等于恒假。
  //
  // 但也不能删：它的本意是"别拿错页面比"（本该比设置页，却采成了会话页）。
  // 正确的判据不是 URL，而是**该页面的锚点是否命中**。因此改为：
  //   - 调用方给 pageAnchor（如 settings-title）时：两侧都必须命中该条目，
  //     命中即视为同一逻辑页面；一边没命中 → INVALID_ENVIRONMENT；
  //   - 未给 pageAnchor 时：只比对 host+path（保持旧行为），供同应用比较使用。
  const pageAnchor = allow.pageAnchor
  if (typeof pageAnchor === 'string' && pageAnchor !== '') {
    // 两侧条目的名字可能不同（例如 ZCode 采 `settings-title`、DSH 采 `settings-heading`），
    // 因此接受 `zcode=<a,b> dsh=<c,d>` 形式；单值时两侧共用同一别名表。
    const parsed = parsePageAnchor(pageAnchor)
    const zHit = zcodeCapture !== null && findEntry(zcodeCapture, parsed.zcode) !== null
    const dHit = dshCapture !== null && findEntry(dshCapture, parsed.dsh) !== null
    if (!zHit || !dHit) {
      diffs.push({
        field: 'page',
        zcode: zHit ? `anchor:${parsed.zcode.join('|')} 命中` : `anchor:${parsed.zcode.join('|')} 未命中`,
        dsh: dHit ? `anchor:${parsed.dsh.join('|')} 命中` : `anchor:${parsed.dsh.join('|')} 未命中`,
      })
    }
  } else if (!samePage(zcodeEnv.page, dshEnv.page)) {
    if (allow.allowPageDiff === true) {
      waivers.push({ field: 'page', reason })
    } else {
      diffs.push({
        field: 'page',
        zcode: `${zcodeEnv.page.host}${zcodeEnv.page.path}`,
        dsh: `${dshEnv.page.host}${dshEnv.page.path}`,
      })
    }
  }

  return {
    ok: diffs.length === 0,
    code: diffs.length === 0 ? null : 'INVALID_ENVIRONMENT',
    diffs,
    waivers,
  }
}

/**
 * 按规则比较两份**已归一化**的采集。
 *
 * 能力不足不算 PASS、也不算 DIFF：
 *   规则要 styles/geometry 但条目没有 → UNSUPPORTED
 *   规则要 count 但某一边没有该数组 → MISSING
 *
 * 返回值是 `{ results, skippedBySchema }`（4.3-fix 起为对象，不再是裸数组）：
 * 规则只对某些 schema 有意义时（例如 headings 型的 button 计数），若任一侧的 schema
 * 表达不了它，整条规则**不参与比较**，记进 skippedBySchema。
 * 跳过不是"未通过"，不进 results、不影响 exit 码——否则会被读成"采集缺失"。
 */
export function compareNormalized(zcode, dsh, rules = RULES) {
  const results = []
  const skippedBySchema = []
  for (const [role, rule] of Object.entries(rules)) {
    // 判定口径：**每一侧**的 schema 都必须在 appliesTo 里，规则才成立。
    //
    // 注意这里量化的是 schemas 而不是 appliesTo：
    //   schemas.every(s => appliesTo.includes(s))  → 两边都表达得了才跑（正确）
    //   appliesTo.every(s => schemas.includes(s))  → 要求两种 schema 同时出现（错）
    // 后者会让 items vs items 自比时连 settings-title（appliesTo 含两种）也被跳过，
    // 实测会把单 schema 比较的 results 清空。用 some 则相反：只要一边表达得了就跑，
    // 于是 items 那侧凭空产出 MISSING，把"schema 表达不了"误报成"采集缺失"。
    if (Array.isArray(rule.appliesTo)) {
      const schemas = [zcode.schema, dsh.schema]
      if (!schemas.every(schema => rule.appliesTo.includes(schema))) {
        skippedBySchema.push({ role, appliesTo: [...rule.appliesTo], schemas: [...new Set(schemas)] })
        continue
      }
    }
    const zAliases = rule.aliases?.zcode ?? []
    const dAliases = rule.aliases?.dsh ?? []

    if (rule.requires?.includes('count')) {
      const key = rule.count ?? 'buttons'
      const zc = zcode.counts?.[key]
      const dc = dsh.counts?.[key]
      if (zc === null || zc === undefined || dc === null || dc === undefined) {
        results.push({ role, status: 'MISSING', zcode: zc ?? false, dsh: dc ?? false, requires: rule.requires })
        continue
      }
      results.push({
        role,
        status: zc === dc ? 'PASS' : 'DIFF',
        zcode: `${key}:${zc}`,
        dsh: `${key}:${dc}`,
        diffs: zc === dc ? [] : [{ kind: 'count', prop: key, zcode: zc, dsh: dc }],
        requires: rule.requires,
      })
      continue
    }

    const z = findEntry(zcode, zAliases)
    const d = findEntry(dsh, dAliases)
    if (z === null || d === null) {
      results.push({ role, status: 'MISSING', zcode: z !== null, dsh: d !== null, requires: rule.requires })
      continue
    }

    const needsStyles = rule.requires?.includes('styles') === true
    const needsGeometry = rule.requires?.includes('geometry') === true
    const unsupported = []
    if (needsStyles && (z.styles === null || d.styles === null)) {
      unsupported.push(z.styles === null ? `${z.name}.styles` : `${d.name}.styles`)
    }
    if (needsGeometry && (z.geom === null || d.geom === null)) {
      unsupported.push(z.geom === null ? `${z.name}.geom` : `${d.name}.geom`)
    }
    if (unsupported.length > 0) {
      results.push({
        role,
        status: 'UNSUPPORTED',
        zcode: z.name,
        dsh: d.name,
        diffs: [],
        requires: rule.requires,
        unsupported,
      })
      continue
    }


    const diffs = []
    for (const prop of rule.styles ?? []) {
      const zv = z.styles?.[prop]
      const dv = d.styles?.[prop]
      if (styleValuesEquivalent(prop, zv, dv, z.geom, d.geom)) continue
      diffs.push({ kind: 'style', prop, zcode: zv, dsh: dv })
    }
    for (const prop of rule.geometry ?? []) {
      const zv = z.geom?.[prop]
      const dv = d.geom?.[prop]
      if (zv !== dv) diffs.push({ kind: 'geometry', prop, zcode: zv, dsh: dv, tolerance: 0 })
    }
    results.push({
      role,
      status: diffs.length > 0 ? 'DIFF' : 'PASS',
      zcode: z.name,
      dsh: d.name,
      diffs,
      requires: rule.requires,
    })
  }
  return { results, skippedBySchema }
}

/**
 * 向后兼容入口：接受原始采集对象（或已归一化对象），只跑 LEGACY_RULES，**返回结果数组**。
 *
 * 4.3 之前的所有调用方（含既有测试）都走这里，因此这里保持"返回裸数组"的旧形状；
 * 需要 skippedBySchema 的调用方请用 {@link compareNormalized} 或 {@link compareCaptures}。
 */
export const compare = (zcode, dsh, rules = LEGACY_RULES) => {
  const z = zcode.entries instanceof Map ? zcode : normalizeCapture(zcode, 'zcode')
  const d = dsh.entries instanceof Map ? dsh : normalizeCapture(dsh, 'dsh')
  return compareNormalized(z, d, rules).results
}

/** 完整比较：环境闸 → 角色比较。环境不一致时 results 必须为空。 */
export function compareCaptures({ zcode, dsh, expectations = {} }) {
  const environment = checkEnvironment(zcode.env, dsh.env, expectations, zcode, dsh)
  if (!environment.ok) {
    return {
      environment,
      schema: { zcode: zcode.schema, dsh: dsh.schema },
      results: [],
      skippedBySchema: [],
      ok: false,
    }
  }
  // only：只跑指定角色（逗号分隔）。用于 gate lane 先接入已验证的角色，
  // 其余角色（如 switch-default 待 DSH 重启后复采）不阻塞门禁。
  // 未指定时跑全部规则，保持旧行为。
  const onlyList = typeof expectations.only === 'string' && expectations.only.trim() !== ''
    ? expectations.only.split(',').map(s => s.trim()).filter(Boolean)
    : null
  let rules = RULES
  if (onlyList !== null) {
    rules = {}
    for (const role of onlyList) {
      if (RULES[role] === undefined) throw new Error(`未知角色：${role}（可选：${Object.keys(RULES).join(' / ')}）`)
      rules[role] = RULES[role]
    }
  }
  const { results, skippedBySchema } = compareNormalized(zcode, dsh, rules)
  return {
    environment,
    schema: { zcode: zcode.schema, dsh: dsh.schema },
    results,
    skippedBySchema,
    ok: results.every(result => result.status === 'PASS'),
  }
}

export const readCapture = path => {
  let data
  try {
    data = JSON.parse(readFileSync(path, 'utf8'))
  } catch (error) {
    throw new Error(`${path} 读取或解析失败：${error.message}`)
  }
  return normalizeCapture(data, path)
}

const main = () => {
  const argv = process.argv.slice(2)
  const arg = (name, fallback) => {
    const i = argv.indexOf(name)
    return i >= 0 ? argv[i + 1] ?? fallback : fallback
  }
  const has = name => argv.includes(name)
  const zcodePath = resolve(arg('--zcode', ''))
  const dshPath = resolve(arg('--dsh', ''))
  const outPath = arg('--out', '')
  if (!zcodePath || !dshPath) {
    console.error('usage: compare-live-captures.mjs --zcode <json> --dsh <json> [--out <json>] [--page-anchor <entry-name>] [--allow-viewport-diff --waiver-reason <text>]')
    process.exit(2)
  }

  try {
    const zcode = readCapture(zcodePath)
    const dsh = readCapture(dshPath)
    const comparison = compareCaptures({
      zcode,
      dsh,
      expectations: {
        allowViewportDiff: has('--allow-viewport-diff'),
        allowThemeDiff: has('--allow-theme-diff'),
        allowPageDiff: has('--allow-page-diff'),
        allowRootFontSizeDiff: has('--allow-root-font-size-diff'),
        // 2026-12-06（4.5）：跨应用比较时 URL 必然不同，传 --page-anchor <条目名>
        // 改为按"该页面锚点是否命中"判断是否同一逻辑页面（替代 URL 判等）。
        pageAnchor: arg('--page-anchor', ''),
        only: arg('--only', ''),
        reason: arg('--waiver-reason', ''),
      },
    })

    if (comparison.environment.code === 'INVALID_ENVIRONMENT') {
      // 每行一条，便于 grep；不输出任何 PASS/DIFF。
      for (const diff of comparison.environment.diffs) {
        console.error(`[INVALID_ENVIRONMENT] ${diff.field}: zcode=${JSON.stringify(diff.zcode)} dsh=${JSON.stringify(diff.dsh)}`)
      }
      if (outPath) {
        const payload = {
          comparedAt: new Date().toISOString(),
          inputs: { zcode: zcodePath, dsh: dshPath },
          schema: comparison.schema,
          environment: { zcode: zcode.env, dsh: dsh.env, waivers: comparison.environment.waivers },
          results: [],
          skippedBySchema: comparison.skippedBySchema,
          ok: false,
        }
        mkdirSync(dirname(resolve(outPath)), { recursive: true })
        writeFileSync(resolve(outPath), `${JSON.stringify(payload, null, 2)}\n`)
      }
      process.exitCode = 3
      return
    }

    const report = {
      comparedAt: new Date().toISOString(),
      inputs: { zcode: zcodePath, dsh: dshPath },
      schema: comparison.schema,
      environment: {
        zcode: zcode.env,
        dsh: dsh.env,
        waivers: comparison.environment.waivers,
      },
      results: comparison.results,
      skippedBySchema: comparison.skippedBySchema,
      ok: comparison.ok,
    }
    if (outPath) {
      mkdirSync(dirname(resolve(outPath)), { recursive: true })
      writeFileSync(resolve(outPath), `${JSON.stringify(report, null, 2)}\n`)
    }
    // 因 schema 不适用而省略的规则单独提示：它是"不适用"，不进 results、不影响 exit 码，
    // 但必须让人看见，否则"少了 2 条"会被误读成采集缺失。
    if (report.skippedBySchema.length > 0) {
      const detail = report.skippedBySchema
        .map(item => `${item.role}(${item.schemas.join('|')})`)
        .join('、')
      console.log(`· 因 schema 不适用省略 ${report.skippedBySchema.length} 条规则：${detail}`)
    }
    console.log(JSON.stringify(report, null, 2))
    process.exitCode = report.ok ? 0 : 1
  } catch (error) {
    console.error(`[FAIL] ${error.message}`)
    process.exitCode = 2
  }
}

// 用 realpath 比较：macOS 的 /tmp 是 /private/tmp 的符号链接，直接比 resolve 会让
// 脚本经符号链接路径调用时**静默什么都不做并 exit 0**（假绿）。
const invokedDirectly = (() => {
  if (!process.argv[1]) return false
  try {
    return import.meta.url === pathToFileURL(realpathSync(resolve(process.argv[1]))).href
  } catch {
    return false
  }
})()
if (invokedDirectly) main()
