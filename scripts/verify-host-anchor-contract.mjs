#!/usr/bin/env node
/**
 * 活宿主锚点契约：在真实 DSH 页面里检查关键宿主选择器。
 *
 * 用法：
 *   node --import tsx scripts/verify-host-anchor-contract.mjs --port 9223
 *
 * 只读：不点击、不导航、不 reload、不改 DOM。
 * exit 0=契约在场；1=关键锚点缺失；2=端口/证据无效。
 */
import { connect } from './zcode-cdp.mjs'
import { HOST_ANCHOR_GROUPS } from '../src/client/host-anchor-contract.ts'

const argv = process.argv.slice(2)
const arg = (name, fallback) => {
  const i = argv.indexOf(name)
  return i >= 0 ? argv[i + 1] ?? fallback : fallback
}
const port = Number(arg('--port', '9223'))
const profile = arg('--profile', '/tmp/dsh-cdp')

let session
try {
  session = await connect({ port, profile })
  const report = await session.evaluate(`(() => {
    const groups = ${JSON.stringify(HOST_ANCHOR_GROUPS)}
    const missing = []
    const checked = []
    for (const group of groups) {
      const scope = document.querySelector(group.scope)
      if (!scope) continue
      checked.push(group.scope)
      for (const anchor of group.anchors) {
        if (!scope.querySelector(anchor)) missing.push({ scope: group.scope, anchor, consequence: group.consequence })
      }
    }
    return {
      url: location.href,
      viewport: [innerWidth, innerHeight],
      dpr: devicePixelRatio,
      checked,
      missing,
    }
  })()`)
  console.log(JSON.stringify(report, null, 2))
  if (report.checked.length === 0) {
    console.error('[FAIL] 没有命中任何宿主作用域，活体证据不足')
    process.exitCode = 2
  } else if (report.missing.length > 0) {
    console.error(`[FAIL] ${report.missing.length} 个关键宿主锚点缺失`)
    process.exitCode = 1
  } else {
    console.log(`✓ 活宿主锚点契约通过：${report.checked.length} 个作用域 / ${HOST_ANCHOR_GROUPS.reduce((n, g) => n + g.anchors.length, 0)} 个锚点`)
  }
} catch (error) {
  console.error(`[FAIL] ${error.message}`)
  process.exitCode = 2
} finally {
  session?.close()
}
