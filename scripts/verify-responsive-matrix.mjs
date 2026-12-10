#!/usr/bin/env node
/**
 * 响应式矩阵（阶段 6.6 的「390/900/1280 × DPR 1/1.25/2 × 明暗」一条）。
 *
 * ## 检什么
 *
 * 每一格查三件事：
 *   1. **没有横向溢出**：`scrollWidth <= clientWidth + 1`（1px 容差给亚像素舍入）。
 *   2. **没有「零尺寸但仍可聚焦」的控件**：窄屏下隐藏控件是合理的，但只藏视觉、不摘
 *      `tabindex` 会造出「看不见却 Tab 得到」的陷阱。
 *   3. **可见控件仍 >= 24×24**（WCAG 2.5.8 AA，与 6.6 的 a11y 要求同一条线）。
 *
 * ## 为什么用真实页面
 *
 * 响应式规则全部来自本插件样式表的层叠结果。合成页只能验证「我以为的层叠」——
 * 这正是 §72 记过的坑（手写合成页与真实宿主结构不同，测了个假的）。
 *
 * ## 边界
 *
 * 通过 `Emulation.setDeviceMetricsOverride` 改视口/DPR、切 `body[data-ds-dark-theme]` 改主题。
 * **不 reload、不导航**；每轮结束恢复原值，跑完再恢复一次。只动这两个环境量，不改页面内容。
 *
 * 用法：
 *   node --import tsx scripts/verify-responsive-matrix.mjs --port 9223 [--json]
 *
 * 退出码：0 通过 / 1 有不达标格 / 2 端口或证据无效。
 */
import { connect } from './zcode-cdp.mjs'

const argv = process.argv.slice(2)
const arg = (name, fallback) => {
  const index = argv.indexOf(name)
  return index >= 0 ? argv[index + 1] ?? fallback : fallback
}
const port = Number(arg('--port', '9223'))
const json = argv.includes('--json')

export const VIEWPORTS = [
  { width: 390, height: 844, label: '390-phone' },
  { width: 900, height: 800, label: '900-tablet' },
  { width: 1280, height: 800, label: '1280-desktop' },
]
export const DPRS = [1, 1.25, 2]
export const THEMES = ['light', 'dark']

const PROBE = `(() => {
  const doc = document.documentElement
  const body = document.body
  const overflow = doc.scrollWidth - doc.clientWidth
  const focusable = [...document.querySelectorAll('button,[role="button"],a[href],[tabindex]')]
  /*
   * 「被祖先藏起来」必须沿祖先链判，只看元素自身的 display 会漏掉最常见的形态：
   * 窄屏下侧栏自动收起，把整个 .dcu-expanded-shell 设成 display:none，
   * 里面的按钮自身仍是 display:flex、尺寸 0——不沿祖先查就会把「合理隐藏」报成缺陷。
   * 反过来，真正要抓的是「元素可见、尺寸为 0、但仍可 Tab」：那才是看不见却掉得进去的陷阱。
   */
  const hiddenByAncestor = el => {
    let cur = el
    while (cur !== null && cur !== document.body) {
      const style = getComputedStyle(cur)
      if (style.display === 'none' || style.visibility === 'hidden') return true
      if (cur.hasAttribute('hidden') || cur.getAttribute('aria-hidden') === 'true' || cur.hasAttribute('inert')) return true
      cur = cur.parentElement
    }
    return false
  }
  const zeroSizedFocusable = focusable.filter(el => {
    const box = el.getBoundingClientRect()
    if (box.width > 0 && box.height > 0) return false
    if (hiddenByAncestor(el)) return false
    // 自身尺寸为 0 但确实「在场且可聚焦」才算：还要排除位于 0 高度裁剪容器里的
    // （overflow:hidden 且高度 0 的祖先——同样用户看不见）。
    let cur = el.parentElement
    while (cur !== null && cur !== document.body) {
      const rect = cur.getBoundingClientRect()
      const style = getComputedStyle(cur)
      if (rect.height === 0 && style.overflow === 'hidden') return false
      cur = cur.parentElement
    }
    return el.tabIndex >= 0
  }).map(el => String(el.className || el.tagName).split(' ')[0])
  const undersized = focusable.filter(el => {
    const box = el.getBoundingClientRect()
    if (!(box.width > 0 && box.height > 0)) return false
    if (hiddenByAncestor(el)) return false
    return box.width < 24 || box.height < 24
  }).map(el => {
    const box = el.getBoundingClientRect()
    const cls = String(el.className || el.tagName).split(' ')[0]
    return cls.startsWith('dcu-') ? cls + ':' + Math.round(box.width) + 'x' + Math.round(box.height) : null
  }).filter(Boolean)
  return {
    overflow,
    zeroSizedFocusable: [...new Set(zeroSizedFocusable)],
    pluginUndersized: [...new Set(undersized)],
    viewport: [innerWidth, innerHeight],
    dpr: devicePixelRatio,
    theme: body.hasAttribute('data-ds-dark-theme') ? 'dark' : 'light',
    present: {
      sidebar: document.querySelector('.dcu-root') !== null,
      composer: document.querySelector('[data-composer-card]') !== null,
      scroll: document.querySelector('[data-conversation-scroll]') !== null,
    },
  }
})()`

let session
try {
  session = await connect({ port })
  const send = session._send

  // 原始状态：跑完必须恢复，否则会给用户留下一个 390px 宽的窗口。
  const original = await session.evaluate(
    '({ width: innerWidth, height: innerHeight, dpr: devicePixelRatio, dark: document.body.hasAttribute("data-ds-dark-theme") })',
  )

  const cells = []
  const failures = []
  try {
    for (const viewport of VIEWPORTS) {
      for (const dpr of DPRS) {
        for (const theme of THEMES) {
          await send('Emulation.setDeviceMetricsOverride', {
            width: viewport.width,
            height: viewport.height,
            deviceScaleFactor: dpr,
            mobile: viewport.width < 500,
          })
          await session.evaluate(`document.body.toggleAttribute('data-ds-dark-theme', ${theme === 'dark'}); true`)
          /*
           * 让布局与样式重算落地再测，否则读到的是上一格的尺寸。
           *
           * 2026-12-10：原来只等双 rAF。窗口不可见时（最小化、或在别的桌面/
           * Space，document.visibilityState === 'hidden'）浏览器会**完全暂停 rAF**，
           * 这个 Promise 永远不 resolve，整条 lane 以「Runtime.evaluate 超时」失败。
           * 发布门禁不该依赖「窗口必须在前台」——那样它在本机常年假红，
           * 而假红的门禁比没有门禁更糟（§72 记过的同一形态）。
           * 改成「双 rAF 与 setTimeout 谁先到算谁」：前台时仍走 rAF（精确等一帧），
           * 后台时 120ms 兜底（hidden 页面 setTimeout 会被节流到 ~1s，仍在 CDP 超时内）。
           */
          await session.evaluate(`
            new Promise(resolve => {
              let done = false
              const finish = () => { if (!done) { done = true; resolve(true) } }
              requestAnimationFrame(() => requestAnimationFrame(finish))
              setTimeout(finish, 120)
            })
          `)

          const probe = await session.evaluate(PROBE)
          const cell = { viewport: viewport.label, width: viewport.width, dpr, theme, ...probe }
          cell.ok = probe.overflow <= 1 && probe.zeroSizedFocusable.length === 0 && probe.pluginUndersized.length === 0
          cells.push(cell)
          if (!cell.ok) {
            const reasons = []
            if (probe.overflow > 1) reasons.push(`横向溢出 ${probe.overflow}px`)
            if (probe.zeroSizedFocusable.length > 0) reasons.push(`零尺寸可聚焦 ${probe.zeroSizedFocusable.join(',')}`)
            if (probe.pluginUndersized.length > 0) reasons.push(`插件控件过小 ${probe.pluginUndersized.join(',')}`)
            failures.push(`${viewport.label} @${dpr}x ${theme}：${reasons.join('；')}`)
          }
        }
      }
    }
  } finally {
    // 无论成败都恢复：先清 emulation，再还原主题。
    await send('Emulation.clearDeviceMetricsOverride', {}).catch(() => {})
    await session.evaluate(
      `document.body.toggleAttribute('data-ds-dark-theme', ${original.dark}); true`,
    ).catch(() => {})
  }

  const report = {
    schemaVersion: 1,
    date: new Date().toISOString().slice(0, 10),
    environment: { restored: original, matrix: { viewports: VIEWPORTS.map(v => v.width), dprs: DPRS, themes: THEMES } },
    cells: cells.map(cell => ({
      viewport: cell.viewport, width: cell.width, dpr: cell.dpr, theme: cell.theme,
      overflow: cell.overflow, zeroSizedFocusable: cell.zeroSizedFocusable,
      pluginUndersized: cell.pluginUndersized, ok: cell.ok,
    })),
    failures,
    ok: failures.length === 0,
  }

  if (json) {
    console.log(JSON.stringify(report, null, 2))
  } else {
    console.log(`· responsive：${VIEWPORTS.length} 视口 × ${DPRS.length} DPR × ${THEMES.length} 主题 = ${cells.length} 格`)
    const byOk = cells.filter(cell => cell.ok).length
    console.log(`  通过 ${byOk}/${cells.length}`)
    for (const failure of failures.slice(0, 12)) console.error(`✗ ${failure}`)
    if (failures.length > 12) console.error(`  …还有 ${failures.length - 12} 条`)
    console.log(failures.length === 0 ? '✓ 矩阵全部通过' : `✗ ${failures.length} 格不达标`)
  }
  process.exit(report.ok ? 0 : 1)
} catch (error) {
  console.error(`[FAIL] ${error.message}`)
  process.exit(2)
} finally {
  session?.close()
}
