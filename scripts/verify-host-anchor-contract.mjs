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
    const skipped = []
    let anchorsChecked = 0
    let anchorsTotal = 0
    for (const group of groups) {
      anchorsTotal += group.anchors.length
      const scope = document.querySelector(group.scope)
      // 6.3「输出真实覆盖分母」：作用域不在场必须显式记为跳过，不能只从分母里悄悄消失。
      // 否则「检查了 1 个作用域、全通过」和「3 个作用域里 1 个在场、2 个因为页面不对没看」读起来一样。
      if (!scope) { skipped.push({ scope: group.scope, anchors: group.anchors.length, reason: '当前页面没有该作用域' }); continue }
      checked.push(group.scope)
      for (const anchor of group.anchors) {
        anchorsChecked += 1
        if (!scope.querySelector(anchor)) missing.push({ scope: group.scope, anchor, consequence: group.consequence })
      }
    }
    return {
      url: location.href,
      viewport: [innerWidth, innerHeight],
      dpr: devicePixelRatio,
      coverage: { scopesTotal: groups.length, scopesChecked: checked.length, scopesSkipped: skipped.length, anchorsTotal, anchorsChecked },
      checked,
      skipped,
      missing,
    }
  })()`)
  console.log(JSON.stringify(report, null, 2))
  const { coverage } = report
  const denominator = `作用域 ${coverage.scopesChecked}/${coverage.scopesTotal}，锚点 ${coverage.anchorsChecked}/${coverage.anchorsTotal}`
  if (report.checked.length === 0) {
    console.error(`[FAIL] 没有命中任何宿主作用域，活体证据不足（${denominator}）`)
    process.exitCode = 2
  } else if (report.missing.length > 0) {
    console.error(`[FAIL] ${report.missing.length} 个关键宿主锚点缺失（${denominator}）`)
    process.exitCode = 1
  } else {
    // 跳过的作用域逐条列出：全绿时也要看得见「这次到底看了多少」。
    const skippedNote = report.skipped.length === 0
      ? ''
      : `；跳过 ${report.skipped.length} 个：${report.skipped.map(item => `${item.scope}（${item.reason}，${item.anchors} 个锚点未检）`).join('、')}`
    console.log(`✓ 活宿主锚点契约通过：${denominator}${skippedNote}`)
  }
} catch (error) {
  console.error(`[FAIL] ${error.message}`)
  process.exitCode = 2
} finally {
  session?.close()
}
