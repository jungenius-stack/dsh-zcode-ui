/**
 * 活体端口自检（只读）：确认 ZCode/DSH 的 CDP 是否可用、采到了哪个页面、当前主题是什么。
 *
 * 用法：
 *   node scripts/zcode-live-probe.mjs                                  # 9224 ZCode
 *   node scripts/zcode-live-probe.mjs --port 9223 --profile /tmp/x      # 9223 DSH
 *   node scripts/zcode-live-probe.mjs --json 'document.title'           # 跑一条只读表达式
 *
 * 副作用：只读。不发点击、不导航、不 reload、不改 DOM、不写文件。
 * 判定表：
 *   exit 0 且 reachable=true  → 可以继续采样
 *   exit 2                    → 端口/目标不可用，按输出的 lsof 命令自查
 *   exit 1                    → 连上了但表达式报错，修表达式再试
 */
import { connect } from './zcode-cdp.mjs'

const argv = process.argv.slice(2)
const arg = (name, fallback) => {
  const i = argv.indexOf(name)
  return i >= 0 ? (argv[i + 1] ?? fallback) : fallback
}
const port = Number(arg('--port', '9224'))
const profile = arg('--profile', '/tmp/zcode-cdp')
const targetMatch = arg('--target', undefined)
const expression = arg('--json', undefined)
const forceActivePort = argv.includes('--force-active-port')

let session
try {
  session = await connect({ port, profile, targetMatch, forceActivePort })
  const env = await session.evaluate(`(() => ({
    url: location.href,
    title: document.title,
    dpr: devicePixelRatio,
    viewport: [innerWidth, innerHeight],
    htmlClass: document.documentElement.className,
    bodyDark: document.body?.hasAttribute('data-ds-dark-theme') ?? null,
    zaiLight: !!document.querySelector('.theme-zai-light'),
    zaiDark: !!document.querySelector('.theme-zai-dark'),
    pluginPanels: document.querySelectorAll('[data-plugin-panel]').length,
    switches: document.querySelectorAll('[role=switch]').length,
  }))()`)
  const report = {
    reachable: true,
    discovery: session.mode,
    port,
    selected: { url: session.target?.url, title: session.target?.title },
    pageTargets: session.targets,
    env,
  }
  if (expression !== undefined) {
    report.custom = { expression, value: await session.evaluate(expression) }
  }
  console.log(JSON.stringify(report, null, 2))
} catch (error) {
  console.error(`[FAIL] ${error.message}`)
  process.exitCode = expression !== undefined && error.message.includes('Runtime.evaluate') ? 1 : 2
} finally {
  session?.close()
}
