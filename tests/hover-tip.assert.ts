import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'
import { HOVER_TIP_SHOW_DELAY_MS, WORKSPACE_HOVER_CARD_WIDTH } from '../src/client/hover-shell.tsx'
import { clampHoverCardPosition, formatCompactTime, formatHoverTime, hoverCardAnchor } from '../src/client/hover-tip.ts'
import { sidebarWidthDuringDrag, shouldCollapseOnSidebarDrag } from '../src/client/sidebar-drag.ts'
import { applySidebarWidth, applySlimSidebar, observeSlimSidebar, parseSidebarGrid, restoreHostSidebar } from '../src/client/sidebar-width.ts'

assert.deepEqual(hoverCardAnchor({ right: 260, top: 120 }), { left: 268, top: 120 })
assert.deepEqual(clampHoverCardPosition(10, 10, 240, 120, 800, 600), { left: 10, top: 10 })
assert.deepEqual(clampHoverCardPosition(700, 560, 240, 120, 800, 600), { left: 552, top: 472 })

const now = 1_700_000_000_000
const hoverTime = (locale: 'zh' | 'en') => (key: string, params?: Record<string, unknown>): string => {
  const count = String(params?.count ?? '')
  const dictionary = locale === 'zh'
    ? { 'time.justNow': '刚刚', 'time.justNowShort': '刚刚', 'time.minutes': `${count}分`, 'time.hours': `${count}小时`, 'time.days': `${count}天`, 'time.weeks': `${count}周`, 'time.months': `${count}个月`, 'time.years': `${count}年` }
    : { 'time.justNow': 'Just now', 'time.justNowShort': 'now', 'time.minutes': `${count}m`, 'time.hours': `${count}h`, 'time.days': `${count}d`, 'time.weeks': `${count}w`, 'time.months': `${count}mo`, 'time.years': `${count}y` }
  return dictionary[key as keyof typeof dictionary]
}
assert.equal(formatHoverTime(now - 10_000, hoverTime('zh'), now), '刚刚')
assert.equal(formatHoverTime(now - 59_999, hoverTime('zh'), now), '刚刚')
assert.equal(formatHoverTime(now - 60_000, hoverTime('zh'), now), '1分')
assert.equal(formatHoverTime(now - 7 * 60_000, hoverTime('zh'), now), '7分')
assert.equal(formatHoverTime(now - 2 * 3600_000, hoverTime('zh'), now), '2小时')
assert.equal(formatHoverTime(now - 23 * 3600_000, hoverTime('zh'), now), '23小时')
assert.equal(formatHoverTime(now - 24 * 3600_000, hoverTime('zh'), now), '1天')
assert.equal(formatHoverTime(now - 3 * 86400_000, hoverTime('zh'), now), '3天')
assert.equal(formatHoverTime(now - 7 * 86400_000, hoverTime('zh'), now), '1周')
assert.equal(formatHoverTime(now - 29 * 86400_000, hoverTime('zh'), now), '4周')
assert.equal(formatHoverTime(now - 30 * 86400_000, hoverTime('zh'), now), '1个月')
assert.equal(formatHoverTime(now - 400 * 86400_000, hoverTime('zh'), now), '1年')
assert.equal(formatHoverTime(now - 10_000, hoverTime('en'), now), 'Just now')
assert.equal(formatCompactTime(now - 10_000, hoverTime('en'), now), 'now')
assert.equal(formatCompactTime(now - 10_000, hoverTime('zh'), now), '刚刚')
assert.equal(formatHoverTime(now - 7 * 60_000, hoverTime('en'), now), '7m')
assert.equal(formatHoverTime(now - 2 * 3600_000, hoverTime('en'), now), '2h')
assert.equal(formatHoverTime(now - 3 * 86400_000, hoverTime('en'), now), '3d')
assert.equal(formatHoverTime(now - 8 * 86400_000, hoverTime('en'), now), '1w')
assert.equal(formatHoverTime(now - 60 * 86400_000, hoverTime('en'), now), '2mo')
assert.equal(formatHoverTime(now - 400 * 86400_000, hoverTime('en'), now), '1y')

// 2026-10-26：收起判定由「起始宽的一半」改为「越过 MIN 的超出量 + 32px 保护」。
// 旧判定与「拖到 MIN」脱钩，实测 264 起拖时产生 104px 死区（宽度卡住但未收起）。
// 改判后死区恒定 32px，与起始宽度无关。此处按新语义双向断言。
// MIN=200。240 起拖：可缩 40px；再超出 32px 即 72px 时收起。
assert.equal(shouldCollapseOnSidebarDrag(240, 300, 300 - 72), true, '越过 MIN 满 32px 保护量应收起')
assert.equal(shouldCollapseOnSidebarDrag(240, 300, 300 - 71), false, '差 1px 未满保护量不得收起')
assert.equal(shouldCollapseOnSidebarDrag(240, 300, 300 - 40), false, '刚拖到 MIN 时不得收起')
// 起始宽已等于 MIN（可缩空间为 0）：仅靠保护量判定，避免抖一下就整栏收起。
assert.equal(shouldCollapseOnSidebarDrag(200, 400, 400 - 31), false, 'MIN 起拖 31px 不收起')
assert.equal(shouldCollapseOnSidebarDrag(200, 400, 400 - 32), true, 'MIN 起拖满 32px 收起')
assert.equal(sidebarWidthDuringDrag(240, 300, 301), 241, '从默认宽度向右轻拖必须连续增长，不能回弹到宿主下限')
assert.equal(sidebarWidthDuringDrag(240, 300, 299), 239, '从 240 向左轻拖 1px 必须如实变 239（MIN=200 后不再被夹住）')
assert.equal(sidebarWidthDuringDrag(240, 300, 0), 200, '左拖触底必须夹在 MIN=200')
assert.equal(sidebarWidthDuringDrag(300, 300, 250), 250, '自定义宽度左拖时必须按实际位移连续缩小')

assert.deepEqual(parseSidebarGrid('280px minmax(0, 1fr) 0px')?.sidebar, 280)
assert.deepEqual(parseSidebarGrid('264px minmax(0px, 1fr) 0px')?.sidebar, 264, '解析器只做字面提取，与默认宽度无关')
assert.deepEqual(parseSidebarGrid('280px minmax(0px, 1fr) minmax(0px, 480px)')?.sidebar, 280, '0.1.7 右栏轨道必须仍能识别侧栏列')
assert.deepEqual(parseSidebarGrid('280px minmax(400px, 1fr) minmax(0px, 537.5px)')?.sidebar, 280, '右栏展开时也必须识别侧栏列')

const sidebarDom = new JSDOM('<div id="frame" style="grid-template-columns: 360px minmax(0px, 1fr) 0px"><div data-side="sidebar"></div></div>')
const sidebarFrame = sidebarDom.window.document.getElementById('frame') as HTMLElement
const sidebarHandle = sidebarFrame.querySelector<HTMLElement>('[data-side="sidebar"]')
assert.equal(applySlimSidebar(sidebarFrame), true)
assert.equal(sidebarFrame.style.gridTemplateColumns, '264px minmax(0px, 1fr) 0px')
assert.equal(sidebarFrame.hasAttribute('data-dcu-codex-sidebar-initialized'), true)
assert.equal(sidebarHandle?.style.left, '264px')
assert.equal(applySidebarWidth(sidebarFrame, 241), true)
assert.equal(sidebarFrame.style.gridTemplateColumns, '241px minmax(0px, 1fr) 0px')
sidebarFrame.style.gridTemplateColumns = '320px minmax(0px, 1fr) 0px'
assert.equal(applySlimSidebar(sidebarFrame), true)
assert.equal(sidebarFrame.style.gridTemplateColumns, '241px minmax(0px, 1fr) 0px', '宿主重绘后必须恢复当前可见宽度')

const hostFrame = new JSDOM('<div id="host" style="grid-template-columns: 280px minmax(0px, 1fr) minmax(0px, 480px)"><div data-side="sidebar"></div></div>').window.document.getElementById('host') as HTMLElement
assert.equal(applySlimSidebar(hostFrame), true, '0.1.7 默认 280px 列必须能被收成内容宽度')
assert.equal(hostFrame.style.gridTemplateColumns, '264px minmax(0px, 1fr) minmax(0px, 480px)', '收窄侧栏时必须保留 0.1.7 右栏轨道（默认宽 264）')
assert.equal(hostFrame.style.getPropertyValue('--dcu-sidebar-expanded-width'), '264px')
restoreHostSidebar(hostFrame)
assert.equal(hostFrame.style.gridTemplateColumns, '280px minmax(0px, 1fr) minmax(0px, 480px)', '没有快照时卸载必须退回官方默认 280px')
assert.equal(hostFrame.hasAttribute('data-dcu-codex-sidebar-initialized'), false)
assert.equal(hostFrame.style.getPropertyValue('--dcu-sidebar-expanded-width'), '')

const restoreDom = new JSDOM('<body><div id="frame" style="grid-template-columns: 320px minmax(0px, 1fr) 0px"><div data-side="sidebar" style="left:320px"></div></div></body>', { pretendToBeVisual: true })
const previousWindow = globalThis.window
const previousDocument = globalThis.document
Object.assign(globalThis, { window: restoreDom.window, document: restoreDom.window.document, MutationObserver: restoreDom.window.MutationObserver })
restoreDom.window.requestAnimationFrame = (callback: FrameRequestCallback) => { callback(0); return 1 }
restoreDom.window.cancelAnimationFrame = () => {}
const disposeSlim = observeSlimSidebar()
const restoreFrame = restoreDom.window.document.getElementById('frame') as HTMLElement
assert.equal(restoreFrame.style.gridTemplateColumns, '264px minmax(0px, 1fr) 0px')
disposeSlim()
assert.equal(restoreFrame.style.gridTemplateColumns, '320px minmax(0px, 1fr) 0px', '卸载必须恢复插件改写前的宿主列宽')
assert.equal(restoreFrame.querySelector<HTMLElement>('[data-side="sidebar"]')?.style.left, '320px')
Object.assign(globalThis, { window: previousWindow, document: previousDocument })

const sidebarWidth = readFileSync(new URL('../src/client/sidebar-width.ts', import.meta.url), 'utf8')
assert.doesNotMatch(sidebarWidth, /slimedSidebarWidth|slimedGridTemplate|HOST_SIDEBAR_/, '固定侧边栏宽度不得保留旧的宽度映射逻辑')
assert.doesNotMatch(sidebarWidth, /localStorage|sessionStorage/, '固定侧边栏宽度不得写入浏览器存储')
assert.match(sidebarWidth, /pauseInitialSidebarTransition/, '首次覆盖宿主默认宽度时必须暂停宽度过渡')
assert.match(sidebarWidth, /initialRestoreFrame = window\.requestAnimationFrame\([\s\S]*?initialRestoreSecondFrame = window\.requestAnimationFrame\([\s\S]*?restorePendingInitialTransition\(\)/, '首次宽度切换绘制完成后必须恢复正常拖拽过渡，并登记两级 rAF 以便卸载取消')
assert.match(sidebarWidth, /restoreInitialTransition = restoreTransition/, '冷启动双 rAF 必须保存原始 transition 恢复闭包')
assert.match(sidebarWidth, /const restorePendingInitialTransition = \(\): void => \{[\s\S]*?const restore = restoreInitialTransition[\s\S]*?restoreInitialTransition = undefined[\s\S]*?restore\?\.\(\)/, 'transition 恢复 helper 必须调用并清空闭包，保证 dispose 幂等')

const hoverShell = readFileSync(new URL('../src/client/hover-shell.tsx', import.meta.url), 'utf8')
assert.match(hoverShell, /clearTimeout\(hideTipTimer\.current\)/, '悬停层卸载必须清掉延迟关闭定时器')
assert.match(hoverShell, /HoverValueContext/, '悬停值必须与树的 dispatch 分上下文，避免整树重绘')
// 2026-10-30（夜审批次 16）：asar 主 bundle 的 tooltip Provider 为
// `delayDuration:300, skipDelayDuration:0, alwaysDelay:true`，全局档 300ms；
// 原 1000ms 是本仓自定的防闪现值，与参考产品不一致，已对齐。
assert.equal(HOVER_TIP_SHOW_DELAY_MS, 300, '悬停卡显示延迟必须 300ms（ZCode tooltip Provider delayDuration:300）')
assert.equal(WORKSPACE_HOVER_CARD_WIDTH, 316, '项目悬浮卡片宽度必须与 Codex 一致')
assert.match(hoverShell, /showTipTimer/, '首次悬停必须用独立定时器，离开时取消')
assert.match(hoverShell, /immediate/, '点击文件夹必须能立刻出卡片')

const hoverCard = readFileSync(new URL('../src/client/workspace-hover-card.tsx', import.meta.url), 'utf8')
assert.doesNotMatch(hoverCard, /title=\{hoverTip\.path\}/, '悬停卡片路径不得再套原生 title，避免叠出浏览器 tips')
assert.match(hoverCard, /dcu-wb-tip-workspace/, '项目悬浮卡片必须使用独立的 Codex 尺寸样式')
assert.match(hoverCard, /dcu-wb-tip-pin/, '项目悬浮卡片右上角必须提供置顶操作')
assert.match(hoverCard, /ZIconChannels/, '项目任务摘要必须使用对话图标（图标语言已统一为 Lucide，见 docs/ZCODE-DESIGN.md §6.4）')
assert.match(hoverCard, /ZIconSettings/, '重命名项目必须使用设置图标（同上）')
assert.doesNotMatch(hoverCard, /<svg/, '项目悬浮卡片不得保留手绘图标')

const workspaceBrowser = readFileSync(new URL('../src/client/CodexWorkspaceBrowser.tsx', import.meta.url), 'utf8')
assert.match(workspaceBrowser, /\.dcu-wb-tip-workspace\{width:316px;/, '项目悬浮卡片必须使用 Codex 的固定宽度')
assert.match(workspaceBrowser, /\.dcu-wb-tip-path-copy\{[^}]*overflow-wrap:anywhere;[^}]*white-space:normal/, '项目路径必须完整换行，不能截断成省略号')
