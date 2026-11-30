// 夜间审计 · 批次 2 回归断言（CodexSidebar.tsx）
//
// ## 锁什么
// 本批报告的「对齐项」章节在重写时丢失（只剩差异与无参照），因此这里只锁
// **已被其它批次一手证据确认、且在本文件里落地**的那些点，不凭印象添加：
//
// 1. 侧栏开合与三路同步位移挂 move 档（200ms ease-out）。证据：asar 原文
//    `duration-200 ease-out transition-[width,opacity]` + `--ease-out:cubic-bezier(0, 0, .2, 1)`；
//    02-motion.md:351 校正表；批次 3 已把「200ms + (0,0,.2,1)」记为对齐锚点。
// 2. 扩展组折叠体挂 collapse 档（300ms）。证据：asar `animation:.3s ease-in-out
//    forwards zcode-collapsible-up` + 02-motion 二次校正表「分组折叠体 → 300ms 独立 collapse 档」。
// 3. 开合序列的入场/离场挂 enter/exit 档（150ms）。证据：asar `--animate-in`/`--animate-out`
//    默认 .15s（02-motion 2026-10-29 校正）。
// 4. 头部图标钮 28×28、内部 svg 16×16。证据：04-open-gaps.md:779 顶栏实测 28×28/r8；
//    ZCODE-DESIGN.md:163,181 图标基线 size-4。
// 5. 扩展组左槽 16×16，展开箭头开启时旋转 90°。证据：03b-sidebar.md §5 左槽 16×16。
// 6. reduced-motion 下侧栏位移与开合过渡全关。证据：02-motion §4（CSS motion-reduce 语义）。
//
// 刻意不锁的项（本批报告列为差异或已裁决维持）：
//   - 菜单项内边距 0 8px（ZCode 0 10px，待裁决）
//   - 菜单行高 20px（ZCode 21px，待裁决）
//   - 分区 Tab 档位（ZCode h28/14px，本仓 h24/12px，待裁决）
//   - 收起窄轨 56px（ZCode 无参照，已由 SIDEBAR-STRUCTURE-DIFF §2.1 裁决为有意保留）
//   锁住待改值等于把差异写进契约，那会让后续对齐变成「必须改测试」。
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const sidebar = readFileSync(resolve(root, 'src/client/CodexSidebar.tsx'), 'utf8')

// ── 1. 开合与三路同步位移：move 档 ─────────────────────────────────────────
assert.match(
  sidebar,
  /\.dcu-expanded-shell\{[^}]*transition:opacity var\(--dcu-motion-move-duration\) var\(--dcu-motion-move-ease\),transform var\(--dcu-motion-move-duration\) var\(--dcu-motion-move-ease\)/,
  '展开壳的透明度/位移必须挂 move 档（asar duration-200 ease-out）',
)
assert.match(
  sidebar,
  /\[data-dcu-center-column\]\[data-dcu-motion\]\{transition:transform var\(--dcu-motion-move-duration\) var\(--dcu-motion-move-ease\)/,
  '内容列同步位移必须挂 move 档；换档会让索引栏与内容列错帧（曾出现 77px 漂移）',
)
assert.match(
  sidebar,
  /\[data-side="sidebar"\]\[data-dcu-motion\]\{transition:left var\(--dcu-motion-move-duration\) var\(--dcu-motion-move-ease\)/,
  '侧栏面 left 同步必须挂 move 档',
)
assert.match(
  sidebar,
  /\.dcu-root\[data-dcu-motion\]\{transition:clip-path var\(--dcu-motion-move-duration\) var\(--dcu-motion-move-ease\)/,
  '侧栏裁剪同步必须挂 move 档（clip-path 是三路同步的第三路）',
)

// ── 2. 扩展组折叠体：collapse 档 ───────────────────────────────────────────
assert.match(
  sidebar,
  /\.dcu-extension-panel\{[^}]*transition:grid-template-rows var\(--dcu-motion-collapse-duration\) var\(--dcu-motion-collapse-ease\),opacity var\(--dcu-motion-collapse-duration\) var\(--dcu-motion-collapse-ease\)/,
  '折叠体必须挂 collapse 档 300ms（asar .3s ease-in-out zcode-collapsible-up）',
)

// ── 3. 开合序列：enter/exit 档 ─────────────────────────────────────────────
assert.match(
  sidebar,
  /\.dcu-expanded-shell\{[^}]*animation:dcu-sidebar-expanded-in var\(--dcu-motion-enter-duration\) var\(--dcu-motion-enter-ease\)/,
  '展开壳入场必须挂 enter 档 150ms',
)
assert.match(
  sidebar,
  /\.dcu-root\.dcu-collapsing \.dcu-expanded-shell\{[^}]*transition:opacity var\(--dcu-motion-exit-duration\)/,
  '收起时展开壳离场必须挂 exit 档（离场与入场是两档，不可合并）',
)

// ── 4. 头部图标钮 28×28 / svg 16×16 ───────────────────────────────────────
assert.match(
  sidebar,
  /\.dcu-head \.dcu-icon\{[^}]*width:28px;height:28px/,
  '头部图标钮必须 28×28（04-open-gaps:779 顶栏实测）',
)
assert.match(sidebar, /\.dcu-head \.dcu-icon svg\{display:block;width:16px;height:16px\}/, '头部图标 svg 必须 16×16（图标基线 size-4）')

// ── 5. 扩展组左槽与展开箭头 ───────────────────────────────────────────────
assert.match(sidebar, /\.dcu-extension-leading\{[^}]*width:16px;height:16px/, '扩展组左槽必须 16×16')
assert.match(
  sidebar,
  /\.dcu-extensions-toggle\[aria-expanded=true\] \.dcu-extension-state-arrow\{transform:rotate\(90deg\)\}/,
  '展开态箭头必须旋转 90°（旋转是状态语义，不是装饰）',
)
// 裁决闭环：此内距曾标「待裁决」——定档 ZCode 原值 10px，源码与正则已一致；旧消息写 8px 系改版化石，2026-11-07 修正。
assert.match(
  sidebar,
  /\.dcu-extension-items button\{grid-template-columns:16px minmax\(0,1fr\);min-height:28px;padding:0 10px;border-radius:var\(--dsw-radius-lg\)/,
  '扩展子项必须 16px 图标列 + 28px 最小高 + r-lg + 0 10px 内距（ZCode 原值）',
)

// ── 6. reduced-motion 全关 ─────────────────────────────────────────────────
assert.match(
  sidebar,
  /@media \(prefers-reduced-motion:reduce\)\{[^}]*\[data-dcu-official-turn-navigator\]\{transition:none\}/,
  'reduced-motion 下侧栏位移过渡必须关闭（02-motion §4）',
)

// ── 7. 轮次刻度条垂直居中（2026-11-08 起，2026-11-11 四修定案：对齐 ZCode）──
// 演进了四轮，前三次都错在**参照物**：
//   ① 2026-11-08 滚动区中心（视口/2） → 用户报偏下 68px；
//   ② 2026-11-09 (视口 − 输入框)/2 → 用户报「各会话都不一样」；
//   ③ 2026-11-11 查出宿主 420px 盒子截断（已修），但参照物仍是 342 → 用户报「没居中」；
//   ④ 2026-11-11 用户裁决「和 ZCode 一致」，直接连 9224 CDP 量 ZCode 的真实实现：
//      wrapper 是 `absolute left-3 top-1/2 -translate-y-1/2 max-h-[calc(100%-6rem)] w-9`
//      盒子 101→748（h647），父容器 53→796（h743），**中心都是 424** = 父容器中心。
//      换算到 DSH：父容器 = 会话面板（slot顶 48 → 视口底），中心 = 434。
//      DSH 的 top 相对 .JXrxFq_slot（y=48 高 0），故 top = (视口 − slot顶)/2 = 386。
// 实测锚点（2026-11-11，视口 820）：top 386 → navTop 408 → 中心 **434**，与滚动区中心重合。
// 本条锁的意图：top 必须由「视口 − slot顶」换算（即面板中心），不得退回
// (视口 − 输入框)/2 那一档——后者把刻度放在 342，比 ZCode 的口径高 92px。
assert.match(
  sidebar,
  /--dcu-rail-top-anchor:calc\(\(100dvh - var\(--dcu-rail-slot-top,48px\)\) \/ 2\)/,
  '居中锚点必须是 (视口高 − slot顶)/2——即会话面板中心，与 ZCode 的父容器中心同构；退回 (视口−输入框)/2 会高 92px',
)
assert.match(
  sidebar,
  /top:var\(--dcu-rail-top-anchor\)/,
  'top 必须消费 --dcu-rail-top-anchor，不得写死数值',
)
assert.match(
  sidebar,
  /\[data-dcu-official-turn-navigator\]\[data-dcu-official-turn-navigator\]\{[\s\S]*?transform:translateY\(-50%\)/,
  'translateY(-50%) 必须保留——它是「按盒高居中」的那一步',
)
// 收窄匹配：只在该选择器的属性块内找 overflow-y:auto（[^}]* 会被 calc 里的花括号打断，
// 故用「块内首个 } 之前」的保守扫法）。
{
  const blockMatch = sidebar.match(/\[data-dcu-official-turn-navigator\]\[data-dcu-official-turn-navigator\]\{([^}]*)/)
  const block = blockMatch === null ? '' : blockMatch[1]
  assert.ok(
    !block.includes('overflow-y:auto'),
    '导航容器不得设 overflow-y:auto——DSH 的 hover 预览框是它的后代，实测会被完全裁掉（预览右缘 645 vs nav 右缘 305），hover 预览直接消失',
  )
}

console.log('night-audit-batch-2: 17 条断言通过')
