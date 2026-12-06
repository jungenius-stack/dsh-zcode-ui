/**
 * 只读活体采样：把当前页面的计算样式与几何落盘，供对齐裁决用。
 *
 * 用法：
 *   node scripts/zcode-live-capture.mjs --preset zcode --out zcode-lab/live-2026-12-02 --label zcode-settings
 *   node scripts/zcode-live-capture.mjs --port 9223 --preset dsh --out zcode-lab/live-2026-12-02 --label dsh-settings
 *   node scripts/zcode-live-capture.mjs --selectors ./my-selectors.json --label custom
 *
 * 副作用：只在 --out 目录写 JSON/PNG；对 CDP 目标**只读**——
 *   不点击、不导航、不 reload、不改 DOM、不发 Input.* 命令。
 * 前置：页面必须由人先手动打开到目标界面（设置页尤其如此，历史 CDP 点击打不开）。
 *
 * 判定表（每条 selector）：
 *   found=0        → 本次未采到，不能据此断言"没有该元素"
 *   found>0        → styles/geom 可读，可作为规格候选
 *   颜色字段是 #rrggbb → canvas 归一化成功；仍是 oklch/color-mix → 判定无效，重采
 */
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { connect } from './zcode-cdp.mjs'

const argv = process.argv.slice(2)
const arg = (name, fallback) => {
  const i = argv.indexOf(name)
  return i >= 0 ? (argv[i + 1] ?? fallback) : fallback
}
const flag = name => argv.includes(name)

const port = Number(arg('--port', '9224'))
const profile = arg('--profile', '/tmp/zcode-cdp')
const targetMatch = arg('--target', undefined)
const out = resolve(arg('--out', 'zcode-lab/live-capture'))
const label = arg('--label', `capture-${port}`).replace(/[^\w.\-]/g, '_')
const preset = arg('--preset', 'zcode')
const selectorsFile = arg('--selectors', undefined)
const noShot = flag('--no-shot')
const forceActivePort = flag('--force-active-port')
// 2026-12-07：脱敏开关。采到用户气泡、会话列表这类**含真实对话内容**的元素时，
// `text` 字段会把用户原文写进 JSON，一旦提交就永久留在 git 历史里。
// 加 --redact-text 后只保留长度（形如 <redacted:len=42>），去掉内容；
// 长度信息保留是为了仍能区分"空/短/长文本"，不至于把这类差异一起抹掉。
const redactText = flag('--redact-text')

const PRESETS = {
  zcode: {
    'root': ':root',
    'body': 'body',
    'foreground': '.text-foreground',
    'foreground-subtle': '.text-foreground-subtle',
    'foreground-subtlest': '.text-foreground-subtlest',
    // ZCode 4.1.2 设置页标题是全局语义类；插件页没有 DSH 的 [data-plugin-panel] 结构。
    'settings-title': 'h2.text-ui-settings-title',
    'switch': '[role=switch]',
    'sidebar-slot': '[data-slot=sidebar]',
    'tree-item': '[role=treeitem]',
    'table': 'table',
    'th': 'th',
    'td': 'td',
    'katex': '.katex',
    'katex-display': '.katex-display',
    'pre': 'pre',
    'inline-code': ':not(pre) > code',
    'image': 'img',
  },
  dsh: {
    'root': ':root',
    'body': 'body',
    'foreground': '.dcu-settings-page',
    'settings-page': '.dcu-settings-page',
    'settings-heading': '.dcu-settings-heading h1',
    'settings-inner': '.dcu-settings-inner',
    'plugin-config': '.dcu-plugin-config',
    'plugin-panel': '[data-plugin-panel]',
    'plugin-panel-header': '[data-plugin-panel] > header',
    'switch': '.dcu-settings-switch',
    'host-switch': '[role=switch]',
    'sidebar': '.dcu-root',
    'tree-item': '[role=treeitem]',
    'table': '[data-conversation-scroll] table',
    'katex': '.katex',
    'pre': 'pre',
    'inline-code': '[data-conversation-scroll] :not(pre) > code',
    'image': '[data-conversation-scroll] img',
  },
}

const spec = selectorsFile
  ? JSON.parse(readFileSync(resolve(selectorsFile), 'utf8'))
  : PRESETS[preset]
if (!spec || typeof spec !== 'object') {
  console.error(`[FAIL] 没有 preset「${preset}」也没有 --selectors 文件`)
  process.exit(2)
}

const EXPR = `(() => {
  // 颜色一律 canvas 回读：oklch / color-mix / oklab 的字符串形式不能直接比（2026-10-27 翻过车）。
  // 2026-12-02 实机发现：只写 fillStyle 再读回，Chrome 152 对带 alpha 的 oklab() 会原样吐回字符串，
  // 归一化失败。改成「画 1px 再 getImageData」，拿到真实的 sRGB 通道与 alpha。
  const norm = (prop, v) => {
    if (!v) return v
    if (/color|background|border/i.test(prop) && !/width|radius|style/i.test(prop)) {
      const cv = document.createElement('canvas')
      cv.width = cv.height = 1
      const c = cv.getContext('2d', { willReadFrequently: true })
      c.clearRect(0, 0, 1, 1)
      try {
        c.fillStyle = v
        c.fillRect(0, 0, 1, 1)
      } catch { return v }
      const d = c.getImageData(0, 0, 1, 1).data
      const hex = n => n.toString(16).padStart(2, '0')
      return d[3] === 255
        ? '#' + hex(d[0]) + hex(d[1]) + hex(d[2])
        : 'rgba(' + d[0] + ',' + d[1] + ',' + d[2] + ',' + (d[3] / 255).toFixed(3) + ')'
    }
    return v
  }
  const props = ['fontSize','fontWeight','lineHeight','letterSpacing','color','backgroundColor',
    'borderTopWidth','borderTopColor','borderTopLeftRadius','borderTopRightRadius',
    'borderBottomLeftRadius','borderBottomRightRadius',
    'paddingTop','paddingRight','paddingBottom','paddingLeft',
    'marginTop','marginBottom','gap','opacity','boxShadow','outlineWidth']
  const items = []
  for (const [name, sel] of Object.entries(${JSON.stringify(spec)})) {
    try {
      const els = [...document.querySelectorAll(sel)]
      if (!els.length) { items.push({ name, sel, found: 0 }); continue }
      const el = els[0], cs = getComputedStyle(el), r = el.getBoundingClientRect()
      const styles = {}
      for (const p of props) styles[p] = norm(p, cs[p])
      items.push({ name, sel, found: els.length,
        geom: { x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) },
        cls: (el.className || '').toString().slice(0, 100),
        text: ${JSON.stringify(redactText)} === true
          ? (() => { const t = (el.innerText || '').trim(); return t === '' ? '' : '<redacted:len=' + t.length + '>' })()
          : (el.innerText || '').trim().slice(0, 60),
        styles })
    } catch (e) {
      items.push({ name, sel, error: String(e.message) })
    }
  }
  return {
    capturedAt: new Date().toISOString(),
    url: location.href,
    // 2026-12-07：--redact-text 同时脱敏 title。DSH 的 document.title 是**会话标题**
    // （形如「✨ 功能｜<用户输入的主题> — DeepSeek Harness」），属于用户内容；
    // 只脱敏 text 而留下 title 等于没脱敏。只保留应用名部分与长度。
    title: ${JSON.stringify(redactText)} === true
      ? (() => {
          const t = document.title || ''
          const app = (t.split(' — ').pop() || '').trim()
          return app === '' ? '<redacted:len=' + t.length + '>' : '<redacted:len=' + t.length + '> — ' + app
        })()
      : document.title,
    viewport: [innerWidth, innerHeight],
    dpr: devicePixelRatio,
    htmlClass: document.documentElement.className,
    bodyDark: document.body?.hasAttribute('data-ds-dark-theme') ?? null,
    items,
  }
})()`

let session
try {
  session = await connect({ port, profile, targetMatch, forceActivePort })
  const data = await session.evaluate(EXPR)
  data.discovery = session.mode
  data.port = port
  mkdirSync(out, { recursive: true })
  const jsonPath = resolve(out, `${label}.json`)
  writeFileSync(jsonPath, `${JSON.stringify(data, null, 2)}\n`)
  console.log(`✓ ${jsonPath}`)
  console.log(`  目标 ${data.url} ｜ ${data.items.length} 项 ｜ 采到 ${data.items.filter(i => i.found > 0).length} 项`)

  if (!noShot) {
    const png = await session.screenshot()
    const pngPath = resolve(out, `${label}.png`)
    writeFileSync(pngPath, png)
    console.log(`✓ ${pngPath} (${png.length} bytes)`)
  }
} catch (error) {
  console.error(`[FAIL] ${error.message}`)
  process.exitCode = 2
} finally {
  session?.close()
}
