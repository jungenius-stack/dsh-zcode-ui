#!/usr/bin/env node
/**
 * 把「主页面」和「有内容的侧栏」合成成 README 首图。
 *
 * ## 为什么需要合成
 *
 * README 首图要的是**主页面 + 侧栏有会话**——这是上游 dsh-codex-ui 展示的形态。
 * 但在 DSH 里做不到：宿主启动时会自动打开最近一条会话，只要侧栏有会话，
 * 界面就是会话页（`data-phase=active`），回不到主页面（`hero`）。
 *
 * 2026-12-11 试过并全部无效：清 localStorage['dsh.sessions.current']、
 * 清 storages/workspace.json 默认工作区的 sessionIds、删会话消息文件、
 * 删整个会话目录、点「新建任务」、startSession()、重启进程。
 * 宿主把「打开了哪条」记在运行时状态里，上面每一条都会被它覆盖回去。
 *
 * 所以分两趟拍、再合成：
 *   ① `hero-{light,dark}.png`        —— 不造数据，纯净主页面（侧栏空）
 *   ② `conversation-{light,dark}.png` —— 造数据后的侧栏（中间是会话）
 * 取②的左侧栏 + ①的其余部分。
 *
 * 合成图在 README 里的 alt 会写明「合成示意」，与 dsh-endfield-ui 用
 * SVG hero 时标注「界面示意」同一做法——不假装它是单张真机截图。
 *
 * ## 用法
 *
 *   node scripts/compose-readme-hero.mjs
 *   node scripts/compose-readme-hero.mjs --dry   # 只报告切分线，不写文件
 */
import { existsSync, readdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const SHOTS = join(REPO, 'assets', 'screenshots')
const DRY = process.argv.includes('--dry')

/** 侧栏与内容区的分界。@2x 截图里是 526px（CSS 263px）。 */
const SPLIT_X = 526
const THEMES = ['light', 'dark']

for (const theme of THEMES) {
  for (const kind of ['hero', 'conversation']) {
    const file = join(SHOTS, `${kind}-${theme}.png`)
    if (!existsSync(file)) {
      console.error(`缺素材：${file}\n先跑 node scripts/shoot-readme-screenshots.mjs（两种模式各一次）`)
      process.exit(2)
    }
  }
}

if (DRY) {
  console.log(`切分线：x = ${SPLIT_X}（@2x，即 CSS ${SPLIT_X / 2}px）`)
  console.log('合成规则：取 conversation-* 的 [0, SPLIT_X) 侧栏 + hero-* 的 [SPLIT_X, ∞) 内容区')
  console.log('素材：')
  for (const name of readdirSync(SHOTS).filter(f => /^(hero|conversation)-/.test(f)).sort()) {
    console.log(`  ${name}`)
  }
  process.exit(0)
}

// 用 Playwright 的页面做合成：canvas 拼两半再导出 PNG，避免引入图像库依赖。
const browser = await chromium.launch()
try {
  const page = await browser.newPage()
  for (const theme of THEMES) {
    const heroPath = join(SHOTS, `hero-${theme}.png`)
    const convPath = join(SHOTS, `conversation-${theme}.png`)
    const outPath = join(SHOTS, `conversation-${theme}.png`)

    const result = await page.evaluate(async ({ heroB64, convB64, splitX, outName }) => {
      const load = src => new Promise((resolveImg, reject) => {
        const img = new Image()
        img.onload = () => resolveImg(img)
        img.onerror = () => reject(new Error('图片解码失败'))
        img.src = src
      })
      const hero = await load(`data:image/png;base64,${heroB64}`)
      const conv = await load(`data:image/png;base64,${convB64}`)
      if (hero.width !== conv.width || hero.height !== conv.height) {
        throw new Error(`两张素材尺寸不一致：${hero.width}x${hero.height} vs ${conv.width}x${conv.height}`)
      }
      const canvas = document.createElement('canvas')
      canvas.width = hero.width
      canvas.height = hero.height
      const g = canvas.getContext('2d')
      // 左：有内容的侧栏（来自会话页那张）
      g.drawImage(conv, 0, 0, splitX, hero.height, 0, 0, splitX, hero.height)
      // 右：主页面（品牌标语 + 新手卡片 + 输入框）
      g.drawImage(hero, splitX, 0, hero.width - splitX, hero.height, splitX, 0, hero.width - splitX, hero.height)
      return { dataUrl: canvas.toDataURL('image/png'), name: outName }
    }, {
      heroB64: (await import('node:fs')).readFileSync(heroPath).toString('base64'),
      convB64: (await import('node:fs')).readFileSync(convPath).toString('base64'),
      splitX: SPLIT_X,
      outName: `conversation-${theme}.png`,
    })

    const base64 = result.dataUrl.replace(/^data:image\/png;base64,/, '')
    const { writeFileSync } = await import('node:fs')
    writeFileSync(outPath, Buffer.from(base64, 'base64'))
    console.log(`✓ 已合成 ${result.name}`)
  }
} finally {
  await browser.close()
}

console.log('\n注意：合成图的 alt 必须写明「合成示意」，README 里已标注。')
