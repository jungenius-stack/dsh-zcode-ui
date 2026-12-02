/**
 * 只读 CDP 连接器：给活体采样脚本用，不写 DOM、不 reload、不点任何东西。
 *
 * 为什么不用现成脚本（zcode-lab/tools/zcode-probe.mjs）：
 *   历史脚本靠 fetch(`http://127.0.0.1:${port}/json/list`) 找页面。
 *   当前 ZCode 构建禁用了 HTTP `/json/*`（见 docs/HANDOFF.md §3.2），那条路会直接失败。
 *
 * 现在的两条发现路径（按顺序试）：
 *   1. HTTP `/json/version` → browser webSocketDebuggerUrl（老版本/DSH 9223 可用）
 *   2. `<user-data-dir>/DevToolsActivePort` 的第二行 → `/devtools/browser/<guid>`（新 ZCode 用这条）
 * 拿到 browser ws 后统一走 Target.getTargets → Target.attachToTarget(flatten:true)，
 * 不需要页面级 ws URL，也不需要任何 HTTP 端点。
 *
 * 方案本身已在本机用 Playwright 的 Chromium 实测跑通（2026-12-01）：
 * DevToolsActivePort 可读、browser ws 可连、attach 后 Runtime.evaluate 能执行页面 JS。
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const sleepTimeout = (ms, label) => new Promise((_, rej) => setTimeout(() => rej(new Error(`${label} 超时 ${ms}ms`)), ms))

async function probeHttp(port, timeout) {
  for (const path of ['/json/version', '/json/list']) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}${path}`, { signal: AbortSignal.timeout(timeout) })
      if (!res.ok) continue
      const data = await res.json()
      if (path === '/json/version' && data.webSocketDebuggerUrl) return { mode: 'http', browserWs: data.webSocketDebuggerUrl }
      if (path === '/json/list' && Array.isArray(data) && data.length) return { mode: 'http-list', pages: data }
    } catch { /* 端口不通或端点被禁：继续下一条路径 */ }
  }
  return null
}

function probeActivePort(profileDir) {
  const candidates = [profileDir, '/tmp/zcode-cdp']
    .filter(Boolean).map(dir => resolve(dir, 'DevToolsActivePort'))
  for (const file of candidates) {
    try {
      const [port, guid] = readFileSync(file, 'utf8').trim().split('\n')
      if (guid?.startsWith('/devtools/browser/')) {
        return { mode: 'devtools-active-port', file, browserWs: `ws://127.0.0.1:${port}${guid}` }
      }
    } catch { /* 文件不存在：继续下一个候选 */ }
  }
  return null
}

/** 打开只读 CDP 会话。调用方负责 close()。 */
export async function connect({ port = 9224, profile = '/tmp/zcode-cdp', timeout = 8000, targetMatch, forceActivePort = false } = {}) {
  const http = forceActivePort ? null : await probeHttp(port, timeout)
  const active = http ? null : probeActivePort(profile)
  const discovered = http ?? active
  if (!discovered) {
    throw new Error([
      `连不上 ${port} 端口，也没有找到 DevToolsActivePort 文件。`,
      `检查：lsof -iTCP:${port} -sTCP:LISTEN -P -n`,
      `检查：ls -l ${resolve(profile, 'DevToolsActivePort')}`,
      'ZCode 若强制占用 9229，启动时必须带 ZCODE_DISABLE_FIXED_REMOTE_DEBUGGING_PORT=1。',
    ].join('\n'))
  }

  let pages = discovered.pages ?? null
  let wsUrl
  if (pages) {
    const choice = (targetMatch ? pages.find(t => t.type === 'page' && (t.url ?? '').includes(targetMatch)) : null)
      ?? pages.find(t => t.type === 'page')
    if (!choice) throw new Error('HTTP 列表里没有可采的 page 目标')
    pages.selected = choice
    wsUrl = choice.webSocketDebuggerUrl
  } else {
    wsUrl = discovered.browserWs
  }

  const ws = new WebSocket(wsUrl)
  await Promise.race([
    new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error(`WebSocket 连不上：${wsUrl}`)) }),
    sleepTimeout(timeout, 'WebSocket 建连'),
  ])

  let id = 0
  const pending = new Map()
  ws.onmessage = event => {
    let msg
    try { msg = JSON.parse(event.data) } catch { return }
    if (msg.id && pending.has(msg.id)) {
      const { resolve: ok, reject: fail } = pending.get(msg.id)
      pending.delete(msg.id)
      msg.error ? fail(new Error(msg.error.message)) : ok(msg.result)
    }
  }
  const send = (method, params = {}, sessionId) => {
    const i = ++id
    const p = new Promise((resolve, reject) => {
      pending.set(i, { resolve, reject })
      setTimeout(() => { if (pending.delete(i)) reject(new Error(`${method} 超时`)) }, timeout)
    })
    ws.send(JSON.stringify({ id: i, method, params, ...(sessionId ? { sessionId } : {}) }))
    return p
  }

  let sessionId
  let directPage = false
  if (pages) {
    directPage = true
  } else {
    const { targetInfos } = await send('Target.getTargets')
    pages = targetInfos.map(t => ({ ...t, webSocketDebuggerUrl: `ws://127.0.0.1:${port}/devtools/page/${t.targetId}` }))
    const choice = targetMatch
      ? pages.find(t => t.type === 'page' && (t.url ?? '').includes(targetMatch))
      : pages.filter(t => t.type === 'page').sort((a, b) => (b.url ?? '').length - (a.url ?? '').length)[0]
    if (!choice) throw new Error(`没有匹配「${targetMatch ?? 'page'}」的页面目标：${JSON.stringify(pages.map(t => ({ type: t.type, url: t.url })))}`)
    ;({ sessionId } = await send('Target.attachToTarget', { targetId: choice.targetId, flatten: true }))
    pages.selected = choice
  }

  if (!directPage) await send('Runtime.enable', {}, sessionId).catch(() => {})
  if (!directPage) await send('Page.enable', {}, sessionId).catch(() => {})

  const evaluate = async expression => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, sessionId)
    if (r.exceptionDetails) {
      throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text ?? 'Runtime.evaluate 异常')
    }
    return r.result?.value
  }

  const screenshot = async () => {
    const r = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false }, sessionId)
    return Buffer.from(r.data, 'base64')
  }

  return {
    mode: discovered.mode,
    port,
    target: pages.selected ?? pages[0],
    targets: pages.filter(t => t.type === 'page').map(t => ({ type: t.type, url: t.url, title: t.title })),
    evaluate,
    screenshot,
    close: () => ws.close(),
    // 只给高级用法留口子；调用方必须自己保证只读。
    _send: (method, params) => send(method, params, sessionId),
  }
}
