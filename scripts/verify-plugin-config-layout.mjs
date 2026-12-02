/**
 * 插件设置区的版式回归：标题只有一处、说明靠左、工具靠右、标题到分组不留死空。
 *
 * 为什么需要这个脚本：`settings-page-styles.ts` 里针对官方插件页只有 4 条覆盖规则，
 * 而这 4 条是按「隐藏 h1/p + 整行右对齐」写的。官方页的头部结构是
 *
 *   header.pageHead > div.pageHeading(h1.pageTitle + div.pageIntro>span + 按钮) + div.toolbar
 *
 * 说明文字是 **span 不是 p**，所以 `:is(h1,p)` 只隐藏了标题；`justify-content:flex-end`
 * 把「说明 + 工具」一起推到右边，标题下方还留着 pageHead 的 padding-top（macOS 上是
 * 28px + 顶部安全区）。结果是：自己画的标题 + 一行右对齐的说明 + 一段死空。
 *
 * 夹具里的官方样式是从装机 DSH 应用包里原样抄出来的，不是照记忆重写的：
 *   /Applications/DeepSeek Harness.app/Contents/Resources/app.asar
 *   → /dsh/node_modules/@deepseek-ai/dsh-client-ui-plugin-manager/lib/client.js
 *   → 内联 css 字符串（.ZVcBiW_* 前缀）
 * 抄录日期 2026-12-01。官方改版后本脚本的 `[data-plugin-panel]` 选择器仍成立，
 * 但下面的 ZVcBiW_* 规则需要重新抄一遍——不抄就会静默量错（本仓最忌讳的化石）。
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright'

const source = readFileSync(new URL('../src/client/settings-page-styles.ts', import.meta.url), 'utf8')
const matched = source.match(/(?:export )?const settingsPageStyles = `([\s\S]*?)`/)
assert.ok(matched, 'settings-page-styles.ts 的样式抽取失败（变量名被改时会失败）')
const skin = matched[1]

/** 官方插件页样式原文（抄自 app.asar，见文件头）。只保留版式相关规则。 */
const official = `
.ZVcBiW_page{box-sizing:border-box;height:100%;color:var(--dsw-alias-label-primary);flex-direction:column;align-items:center;gap:32px;padding:0 clamp(24px,4vw,48px) 48px;display:flex;overflow:auto}
.ZVcBiW_page>*{width:100%;max-width:960px}
.ZVcBiW_pageHead{box-sizing:border-box;flex-wrap:wrap;justify-content:space-between;align-items:flex-start;gap:16px;padding-top:28px;display:flex}
[data-platform=darwin] .ZVcBiW_pageHead{padding-top:calc(28px + var(--dsh-frame-top-clearance,0px))}
.ZVcBiW_pageHeading{min-width:0;max-width:100%}
.ZVcBiW_pageTitle{margin:0;font-size:20px;font-weight:500;line-height:28px}
.ZVcBiW_pageIntro{color:var(--dsw-alias-label-secondary);align-items:center;gap:4px;margin:4px 0 0;font-size:13px;line-height:20px;display:flex}
.ZVcBiW_toolbar{white-space:nowrap;flex:none;justify-content:flex-end;align-items:center;gap:16px;display:flex}
.ZVcBiW_group{flex-direction:column;gap:8px;display:flex}
.ZVcBiW_groupHead{align-items:center;gap:8px;display:flex}
.ZVcBiW_groupTitle{flex:1;margin:0;font-size:14px;font-weight:500;line-height:22px}
.ZVcBiW_cards{flex-direction:column;gap:2px;margin:0;padding:0;list-style:none;display:flex}
`

const fixture = `<!doctype html><html data-platform="darwin" style="--dsh-frame-top-clearance:48px;
  --dsw-font-size-base:14px;--dsw-font-size-settings-title:24px;--dsw-font-size-settings-title-lg:30px;
  --dsw-font-size-sm:13px;--dsw-font-size-caption:12px;--dsw-font-family:system-ui;
  --sp-bg:#fff;--sp-text:#0d0d0d;--sp-border:#e5e5e5;--sp-muted:#666">
<head><style>${official}${skin}</style></head><body>
<div class="dcu-settings-page">
  <nav class="dcu-settings-nav"><button class="dcu-settings-back">返回应用</button></nav>
  <main class="dcu-settings-main">
    <div class="dcu-settings-inner" data-settings-section="plugin-config">
      <header class="dcu-settings-heading" data-own-title="true">
        <h1>插件</h1><div class="dcu-settings-actions"></div>
      </header>
      <section class="dcu-plugin-config">
        <section class="ZVcBiW_page" data-plugin-panel>
          <header class="ZVcBiW_pageHead">
            <div class="ZVcBiW_pageHeading">
              <h1 class="ZVcBiW_pageTitle">插件</h1>
              <div class="ZVcBiW_pageIntro"><span>查看和安装插件包，并进行启用、停用和重试等操作。</span>
                <button class="ZVcBiW_infoButton" aria-label="说明">i</button></div>
            </div>
            <div class="ZVcBiW_toolbar"><button>刷新</button><button>添加插件</button></div>
          </header>
          <section class="ZVcBiW_group" data-plugin-group="installed">
            <div class="ZVcBiW_groupHead"><h3 class="ZVcBiW_groupTitle">已安装</h3></div>
            <ul class="ZVcBiW_cards"><li style="height:64px;background:#f5f5f5;border-radius:12px"></li></ul>
          </section>
        </section>
      </section>
    </div>
  </main>
</div></body></html>`

const browser = await chromium.launch({ headless: true })
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, reducedMotion: 'reduce' })
  await page.setContent(fixture)

  const box = (selector) => page.locator(selector).first().evaluate(el => {
    const r = el.getBoundingClientRect()
    return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, width: r.width, height: r.height }
  })

  const inner = await box('.dcu-settings-inner')
  const contentLeft = inner.left + 32
  const contentRight = inner.right - 32
  const ownTitle = await box('.dcu-settings-heading h1')
  const panelHead = await box('[data-plugin-panel] > header')
  const heading = await box('[data-plugin-panel] > header > div')
  const toolbar = await box('.ZVcBiW_toolbar')
  const group = await box('[data-plugin-panel] [data-plugin-group]')
  const visibleTitles = await page.locator('.dcu-settings-inner h1').evaluateAll(
    nodes => nodes.filter(n => n.offsetParent !== null).length,
  )
  const headPaddingTop = await page.locator('[data-plugin-panel] > header')
    .evaluate(el => Number.parseFloat(getComputedStyle(el).paddingTop))
  const panelPaddingBottom = await page.locator('[data-plugin-panel]')
    .evaluate(el => Number.parseFloat(getComputedStyle(el).paddingBottom))

  const gapTitleToGroup = group.top - ownTitle.bottom
  const report = {
    可见标题数: visibleTitles,
    说明左缘与内容左缘差: Math.round(heading.left - contentLeft),
    工具栏右缘与内容右缘差: Math.round(contentRight - toolbar.right),
    头部上内边距: headPaddingTop,
    面板下内边距: panelPaddingBottom,
    标题到分组间距: Math.round(gapTitleToGroup),
  }
  console.log('测量：', JSON.stringify(report, null, 0))

  assert.equal(visibleTitles, 1, '标题只能有一处可见（皮肤画的），官方页的 h1 必须隐藏')
  assert.ok(Math.abs(report.说明左缘与内容左缘差) <= 2,
    `说明文字应贴内容左缘，实测偏 ${report.说明左缘与内容左缘差}px——右对齐说明它被 justify-content:flex-end 推走了`)
  assert.ok(Math.abs(report.工具栏右缘与内容右缘差) <= 2,
    `工具栏应贴内容右缘，实测偏 ${report.工具栏右缘与内容右缘差}px`)
  assert.equal(headPaddingTop, 0,
    `插件页头部不应再有上内边距，实测 ${headPaddingTop}px（宿主默认 28px + macOS 顶部安全区，与皮肤标题重复留白）`)
  assert.ok(gapTitleToGroup <= 60,
    `标题到第一个分组的间距应 ≤60px，实测 ${gapTitleToGroup}px`)

  console.log('✓ 插件设置区版式检查通过')
} finally {
  await browser.close()
}
