/**
 * README 截图的拍摄逻辑（被 shoot-readme-screenshots.mjs 调用）。
 *
 * ## 原则
 *
 * 1. **只截隔离实例**——调用方保证 URL 指向一个 DSH_HOME 为空的宿主。
 * 2. **每张图都断言「干净」**——拍之前检查页面上没有真实项目名、账户名、金额。
 *    隔离实例按理是空的，但宿主可能从某处读到默认值；与其相信，不如拍完自己查。
 * 3. **用固定视口**——1440×960 @2x，与旧图同口径，README 排版不会跳。
 *
 * ## 演示数据怎么来
 *
 * 隔离实例是空的，直接截只有引导页。这里用测试夹具插件暴露的
 * `window.__dcuE2E.ctx` 建一个演示工作区，名字是虚构的（路径在临时目录里），
 * 不碰任何真实数据。没有 `__dcuE2E` 时降级为只截空态，不报错。
 */
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright'

const VIEWPORT = { width: 1440, height: 960 }
const DPR = 2

/**
 * 出现这些就说明截到真实数据了，必须停下。
 *
 * 模式来自 2026-12-10 对旧图的逐张核对——旧图里有账户名、余额、五个真实项目名、
 * 几条真实会话标题和本轮费用。全部按**具体值**匹配，不用「测试区」这类宽词：
 * 演示数据里完全可能合法出现那个词，宽匹配只会制造假警报。
 */
const LEAK_PATTERNS = [
  [/Jun\s*Genius/i, '账户名'],
  [/¥\s*\d/, '金额'],
  [/(ai模型|ds\s*flash\s*1017|open\s*design|U2flash)测试区/i, '真实项目名'],
  [/(鹈鹕|潟湖|海边骑行|独立完成新作品)/, '真实会话标题'],
  [/2\.20428918|2\.2238/, '真实费用数字'],
]

/** 关掉首启引导。遮罩会拦截一切 pointer 事件，不关掉后面全点不动。 */
async function dismissOnboarding(page) {
  for (let round = 0; round < 3; round++) {
    for (const name of ['关闭', '继续', '稍后配置', '跳过', '稍后再说']) {
      const button = page.getByRole('button', { name, exact: true })
      if (await button.isVisible().catch(() => false)) await button.click().catch(() => {})
    }
    await page.waitForTimeout(250)
  }
}

/** 等界面稳定：侧栏根 + 皮肤样式都就位。 */
async function waitReady(page) {
  await page.waitForSelector('[data-conversation-scroll], [data-composer-card]', { timeout: 30000 })
  await page.waitForSelector('[data-dcu-codex-sidebar-initialized], .dcu-root', { timeout: 20000 }).catch(() => {})
  await page.waitForTimeout(2000)
}

/**
 * 演示工作区。三个，各有不同话题的会话——为的是让侧栏看起来像真在用，
 * 而不是一条空荡荡的「暂无任务」。
 *
 * 目录名**必须以 /visual 结尾**：夹具（compat-panel 的 shouldSeed）按
 * `session.header.cwd.endsWith('/visual')` 决定要不要播种轮次。
 * 2026-12-11 踩过：用 `.../visual/ui` 时不匹配，会话建出来是空的。
 */
const DEMO_WORKSPACES = [
  { dir: 'ui/visual', title: 'zcode-skin · ui', sessions: 3 },
  { dir: 'web/visual', title: 'zcode-skin · web', sessions: 2 },
  { dir: 'cli/visual', title: 'zcode-skin · cli', sessions: 1 },
]

/** 建演示工作区与会话，没有 E2E 夹具就跳过。返回侧栏会话行数。 */
async function seedDemo(page, workspaceRoot) {
  const hasE2E = await page.waitForFunction(() => !!window.__dcuE2E, { timeout: 10000 }).then(() => true).catch(() => false)
  if (!hasE2E) return 0
  const result = await page.evaluate(async ({ root, workspaces }) => {
    const ctx = window.__dcuE2E.ctx
    const ui = ctx.get('uiWorkspace')
    const created = []
    for (const spec of workspaces) {
      try {
        const item = await ctx.workspaces.create({ path: `${root}/${spec.dir}` })
        await ui.connectWorkspace(item.workspaceId)
        // 默认显示名取路径末段（会全叫 visual），建完立刻改成有意义的名字。
        if (typeof ctx.workspaces.rename === 'function') {
          await ctx.workspaces.rename(item.workspaceId, spec.title).catch(() => {})
        }
        /*
         * 建会话走 startSession。分支顺序要紧：先 uiWorkspace，再 ctx.workspaces
         * （src/client/index.ts:147 的 startWorkspaceSession 就是这么探的）。
         * 2026-12-11 先试的 ctx.workspaces.startSession，报 "is not a function"。
         */
        const start = ui?.startSession ?? ctx.workspaces?.startSession
        if (typeof start !== 'function') { created.push(`${spec.dir}:NO-START`); continue }
        const thisArg = ui?.startSession ? ui : ctx.workspaces
        for (let i = 0; i < spec.sessions; i++) {
          start.call(thisArg, item.workspaceId)
          await new Promise(resolve => setTimeout(resolve, 260))
        }
        created.push(`${spec.title}(${spec.sessions})`)
      } catch (error) {
        created.push(`FAILED:${spec.dir}:${error?.message ?? error}`)
      }
    }
    return created
  }, { root: workspaceRoot, workspaces: DEMO_WORKSPACES }).catch(error => [`THREW:${error?.message ?? error}`])
  console.log(`  建数据结果：${JSON.stringify(result)}`)
  await page.waitForTimeout(2500)
  return page.evaluate(() => document.querySelectorAll('[class*="dcu-wb-session"]').length)
}

async function assertClean(page, label) {
  const text = await page.evaluate(() => document.body.innerText)
  const hits = LEAK_PATTERNS
    .map(([re, why]) => {
      const m = text.match(re)
      return m === null ? null : `${why}「${m[0]}」`
    })
    .filter(Boolean)
  if (hits.length > 0) {
    throw new Error(
      `${label}: 页面上出现了疑似真实数据（${hits.join('、')}）。\n` +
      '拒绝截图——请确认使用的是隔离 DSH_HOME。\n' +
      `页面文本前 600 字：\n${text.slice(0, 600)}`,
    )
  }
}

async function shootOne(page, outDir, name) {
  const path = join(outDir, name)
  await page.screenshot({ path, animations: 'disabled' })
  return path
}

const clickFirst = async (page, selectors) => {
  for (const selector of selectors) {
    const node = page.locator(selector).first()
    if ((await node.count()) > 0) {
      const ok = await node.click({ timeout: 4000 }).then(() => true).catch(() => false)
      if (ok) return true
    }
  }
  return false
}

export async function shoot({ url, outDir, workspace }) {
  mkdirSync(outDir, { recursive: true })
  const browser = await chromium.launch()
  const written = []
  try {
    const context = await browser.newContext({
      viewport: VIEWPORT,
      deviceScaleFactor: DPR,
      locale: 'zh-CN',
      colorScheme: 'light',
    })
    const page = await context.newPage()
    await page.goto(url, { waitUntil: 'domcontentloaded' })
    await waitReady(page)
    // 诊断：把实际连的地址与首屏文本打出来。隔离实例若被判成「干净」但内容可疑，
    // 这两行能立刻区分「截错了实例」与「实例读了共享存储」。
    console.log(`  实际 URL：${page.url()}`)
    const preview = await page.evaluate(() => document.body.innerText.slice(0, 200).replace(/\s+/g, ' '))
    console.log(`  首屏文本：${preview}`)
    await dismissOnboarding(page)
    await waitReady(page)

    /*
     * `DCU_SHOTS_NO_SEED=1` 时跳过造数据，只截纯净主页面。
     *
     * 为什么要这一档：README 首图要「主页面 + 侧栏有内容」，
     * 但 DSH 启动时会自动打开最近一条会话，有会话就回不到 hero——
     * 这是产品行为，十几种绕法都试过（清 localStorage、改 workspace.json、
     * 删会话文件、重启进程）全部无效。
     *
     * 所以分两趟拍再合成：
     *   ① 本档：不造数据 → 截到真正的 hero 主页面（侧栏空）
     *   ② 正常档：造数据 → 截到有内容的侧栏（中间是会话）
     *   然后用 scripts/compose-readme-hero.mjs 把①的中间和②的侧栏拼起来。
     * alt 里写明「合成示意」，与 dsh-endfield-ui 的做法一致。
     */
    const noSeed = process.env.DCU_SHOTS_NO_SEED === '1'
    const workspacePath = workspace ?? '/tmp/dcu-demo-workspace'
    if (noSeed) {
      console.log('  （DCU_SHOTS_NO_SEED=1：只截主页面，不造数据）')
    }
    console.log(`  演示工作区：${workspacePath}`)
    const seeded = noSeed ? 0 : await seedDemo(page, workspacePath)
    if (!noSeed && seeded === 0) console.warn('· 演示数据没造出来，侧栏会是空的')
    else if (!noSeed) {
      // 播种是同步 append 的，给宿主一点时间把会话渲染出来。
      await page.waitForTimeout(2000)
      const state = await page.evaluate(() => ({
        rows: document.querySelectorAll('[class*="dcu-wb-session"]').length,
        text: document.body.innerText.slice(0, 160).replace(/\s+/g, ' '),
      }))
      console.log(`  播种后：会话行 ${state.rows} 个 | ${state.text}`)
    }

    // 播种/点击后焦点会停在某个按钮上，截图里会留一圈焦点环
    // （2026-12-10 首拍：顶部「对话」按钮带蓝框）。焦点环是真实的可访问性行为，
    // 不该为了截图从产品里删掉；但每张图拍之前把它移开，只影响这一帧。
    /*
     * 光 blur() 不够：顶部「对话 / 轨迹」是 roving tabindex 的 tablist，
     * 失焦后宿主会把它重新聚焦（2026-12-10 实测，blur 后焦点环仍在）。
     * 改成把焦点移到一个不可聚焦的容器上——给它一个临时 tabindex=-1 再 focus，
     * 焦点环落在那个透明容器上，肉眼不可见。
     */
    const blurAll = () => page.evaluate(() => {
      const host = document.createElement('div')
      host.setAttribute('tabindex', '-1')
      host.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0'
      document.body.appendChild(host)
      host.focus({ preventScroll: true })
      // 焦点转移完成后再移除会立刻把焦点还回去，所以保留到本页拍完。
      window.__dcuFocusSink = host
    })
    await blurAll()
    await page.waitForTimeout(300)

    await assertClean(page, '首屏')

    // ① 会话页（浅色）——README 顶部大图
    await page.evaluate(() => document.body.removeAttribute('data-ds-dark-theme'))
    await blurAll()
    await page.waitForTimeout(700)
    written.push(await shootOne(page, outDir, noSeed ? 'hero-light.png' : 'conversation-light.png'))

    // ② 会话页（深色）
    await page.evaluate(() => document.body.setAttribute('data-ds-dark-theme', ''))
    await page.waitForTimeout(700)
    await blurAll()
    written.push(await shootOne(page, outDir, noSeed ? 'hero-dark.png' : 'conversation-dark.png'))

    // 探测模式：把侧栏里所有可点控件的 aria-label / title 打出来，
    // 用来确定截图脚本该点哪个选择器（不猜）。
    if (process.env.DCU_SHOTS_PROBE === '1') {
      const controls = await page.evaluate(() =>
        [...document.querySelectorAll('button, [role="button"]')]
          .filter(el => el.getBoundingClientRect().width > 0)
          .slice(0, 40)
          .map(el => ({
            cls: typeof el.className === 'string' ? el.className.split(' ')[0] : '',
            label: el.getAttribute('aria-label') ?? '',
            title: el.getAttribute('title') ?? '',
            text: (el.textContent ?? '').trim().slice(0, 12),
          }))
          .filter(c => c.label || c.title || c.text),
      )
      console.log('  可点控件：')
      for (const c of controls) {
        console.log(`    ${c.cls.padEnd(22)} label="${c.label}" title="${c.title}" text="${c.text}"`)
      }
    }

    // ③④ 收起态（深色 / 浅色）
    // 选择器来自 2026-12-10 在隔离实例上的实测探测（DCU_SHOTS_PROBE=1），不是猜的。
    const collapsed = await clickFirst(page, [
      '[aria-label="收缩侧边栏"]',
      '[aria-label="收起侧栏"]',
    ])
    if (collapsed) {
      await page.waitForTimeout(900)
      await assertClean(page, '收起态')
      written.push(await shootOne(page, outDir, 'collapsed-dark.png'))
      await page.evaluate(() => document.body.removeAttribute('data-ds-dark-theme'))
      await page.waitForTimeout(700)
      written.push(await shootOne(page, outDir, 'collapsed-light.png'))
      await clickFirst(page, ['[aria-label="展开侧边栏"]', '[aria-label="展开侧栏"]'])
      await page.waitForTimeout(900)
    } else {
      console.warn('· 找不到侧栏收起按钮，跳过 collapsed-*')
    }

    // ⑤ 搜索（浅色）
    await page.evaluate(() => document.body.removeAttribute('data-ds-dark-theme'))
    await page.waitForTimeout(400)
    if (await clickFirst(page, ['[aria-label="搜索任务"]'])) {
      await page.waitForTimeout(700)
      await assertClean(page, '搜索')
      written.push(await shootOne(page, outDir, 'search-light.png'))
      await page.keyboard.press('Escape')
      await page.waitForTimeout(400)
    } else {
      console.warn('· 找不到搜索入口，跳过 search-light')
    }

    // ⑥ 设置页（浅色）
    // 两种入口分支（与 scripts/verify-compat-host.mjs 同口径）：
    //   ① 宿主账号菜单里带 [data-dcu-settings-owner] 时，派发 dcu-settings-open-root；
    //   ② 否则找插件自绘的 trigger 直接点。
    const opened = await page.evaluate(() => {
      const owner = document.querySelector('[data-dcu-settings-owner]')
      if (owner !== null) {
        owner.dispatchEvent(new CustomEvent('dcu-settings-open-root', { cancelable: true, bubbles: true }))
        return 'host-account'
      }
      const trigger = document.querySelector('[data-dcu-settings-trigger]')
      if (trigger === null) return 'missing'
      trigger.click()
      return 'plugin-owned'
    })
    if (opened !== 'missing') {
      await page.waitForTimeout(1400)
      /*
       * 打开设置后，键盘焦点会留在「返回应用」上，截图左上角带一圈高原度焦点环
       * （2026-12-10 首拍就是这样）。焦点环是真实的可访问性行为，不该为了截图
       * 从产品里删掉；但截图里留着它只会把读者注意力引到边框上。
       * 处理：把焦点移到一个非交互容器上，让焦点环自然消失——只影响这一帧。
       */
      await page.evaluate(() => {
        if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
      })
      await page.waitForTimeout(400)
      await assertClean(page, '设置页')
      written.push(await shootOne(page, outDir, 'settings-light.png'))
    } else {
      console.warn('· 找不到设置入口，跳过 settings-light')
    }
  } finally {
    await browser.close()
  }
  return written
}
