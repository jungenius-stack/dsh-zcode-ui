// Windows / 经典滚动条平台适配断言（2026-11-10）
//
// ## 为什么单独一个文件
// 用户朋友的 Windows 真机装了 2.3.7 后反馈「亮色发灰、暗色刻度漂浮」。定位到两条
// 与渲染平台相关的根因，各自落在不同源文件里，不适合塞进既有的按模块分组的批次断言：
//
// 1. **scrollbar-gutter:stable both-edges 在经典滚动条平台吃掉 30–34px**
//    定价前提是「覆盖式滚动条宽度 0」（macOS 实测）。Windows 每边真占 15–20px，
//    both-edges 双边预留让内容宽度凭空少 30–34px：848 主列与 864 输入卡够不到
//    1280 断点、宽档容器查询可能永不触发，内容整体收窄而侧栏/刻度条按完整视口定位
//    → 相对关系错位 = 用户看到的「刻度漂浮」。
//    修法：运行时实测滚动条宽度，>0 就把属性写到 html，CSS 侧降级为单边 stable。
//    **判据必须是实测而非平台名**：Electron 可强制 overlay、Win11 的 overlay 是系统
//    开关（同一台机器能变）、Linux 各桌面环境不一、未来 Chrome 可能把 overlay 推回
//    Windows。这四条里任何一条都能让「猜平台名」的代码在某个真实用户身上选错分支。
//
// 2. **0.5px 边框在 1x 屏没有物理落点**
//    ZCode 的 border-[0.5px] 量于 Retina（DPR 2）。Windows 常见 100%/125% 缩放
//    对应 DPR 1 / 1.25：0.5px 落不到物理像素上，Chromium 要么丢边（输入卡失去轮廓、
//    与背景糊在一起 →「发灰」），要么吸附成 1px 硬线（比设计粗一倍 →「发虚」）。
//    修法：`@media (max-resolution:1.5dppx)` 补到 1px。判据同样用 DPR 而非平台名：
//    外接 2x 屏的 Windows 应保持 0.5px 原设计。
//
// 刻意不锁的项（登记在此，避免后续把差异当缺陷反复"修"）：
//   - 经典平台单边 stable 仍有 15–20px 右 gutter —— 这是保留「滚动条出现/消失右侧
//     不跳」的代价，不是缺陷。
//   - 字体从 SF Pro 落到 Segoe UI 的字形宽度差 —— 由系统决定，皮肤不该硬钉字体名。
//   - 3–6% 黑影在 1x 屏显平 —— 观感差，放大阴影会破坏 macOS 既有对齐。
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (p: string): string => readFileSync(new URL(`../src/client/${p}`, import.meta.url), 'utf8')

const layout = read('conversation-layout.ts')
const sidebar = read('CodexSidebar.tsx')
const scrollbar = read('classic-scrollbar.ts')
const index = read('index.ts')

// ── 1. 运行时实测滚动条宽度，而不是猜平台 ─────────────────────────────────
assert.match(
  scrollbar,
  /probe\.offsetWidth - probe\.clientWidth/,
  'classic-scrollbar 必须用 offsetWidth−clientWidth 实测滚动条占位宽度——猜平台名会在 Electron 强制 overlay / Win11 overlay 开关 / Linux 各家行为上选错分支',
)
assert.match(
  scrollbar,
  /const CLASSIC_THRESHOLD_PX = 2/,
  '判定阈值必须存在且为 2px：覆盖式滚动条宽度 0，经典式至少 10px，2px 用于吸收亚像素舍入',
)
assert.match(
  scrollbar,
  /installOwnedDynamicAttribute\(root, CLASSIC_SCROLLBAR_ATTR, RESOURCE_KEY\)/,
  '经典滚动条开关必须由动态属性 owner 管理，最后 owner 才能恢复宿主原值',
)
assert.match(
  scrollbar,
  /if \(measureScrollbarWidth\(doc\) > CLASSIC_THRESHOLD_PX\) attribute\.set\(''\)\s*else attribute\.remove\(\)/,
  '实测 >0 时必须写 html 属性，overlay 时必须主动摘属性，CSS 侧才有正确开关',
)
assert.match(
  scrollbar,
  /win\.addEventListener\('resize', onResize\)/,
  '必须监听 resize：跨屏拖动与系统缩放会在 overlay/经典之间切换，只测一次会锁在启动时的结论上',
)
assert.match(
  scrollbar,
  /requestAnimationFrame/,
  'resize 重测必须合并到下一帧——拖窗口时每像素一次离屏探针会强制同步布局',
)

// ── 2. CSS 侧：both-edges 保留为默认，仅经典平台降级 ──────────────────────
assert.match(
  layout,
  /\[data-conversation-scroll\]:not\(:has\(\[data-conversation-composer-overlay\]\)\)\{scrollbar-gutter:stable both-edges\}/,
  'both-edges 必须保持为默认（macOS 覆盖式滚动条下它不花钱且能防跳动）；删掉它会改变已校准的 macOS 布局',
)
assert.match(
  layout,
  /html\[data-dcu-classic-scrollbar\] \[data-conversation-scroll\]:not\(:has\(\[data-conversation-composer-overlay\]\)\)\{scrollbar-gutter:stable\}/,
  '经典平台降级规则必须挂在 html[data-dcu-classic-scrollbar] 下，且保留单边 stable（滚动条出现/消失时右侧不跳）',
)

// ── 3. 半像素边框：DPR 判据 + 1px 补偿 ───────────────────────────────────
assert.match(
  sidebar,
  /border:\.5px solid var\(--dcu-composer-border\)/,
  '输入卡保留 ZCode 的 0.5px 原设计（Retina 上细而不虚），不要改成固定 1px',
)
assert.match(
  sidebar,
  /@media \(max-resolution: 1\.5dppx\)\{\[data-conversation-scroll\] \[data-composer-card\]\{border-width:1px\}\}/,
  'DPR ≤1.5 时必须补到 1px：0.5px 在 1x 屏没有物理落点，会丢边或吸硬（用户报的「发灰」主因之一）',
)

// ── 4. 安装接线 ─────────────────────────────────────────────────────────
assert.match(
  index,
  /import \{ observeClassicScrollbar \} from '\.\/classic-scrollbar\.ts'/,
  'index.ts 必须导入 classic-scrollbar 观察器',
)
assert.match(
  index,
  /ctx\.effect\(\(\) => observeClassicScrollbar\(\), '[^']+'\)/,
  '观察器必须挂进 ctx.effect，否则插件卸载时属性残留、重装后不重测',
)

// ── 5. hero（新建会话）态同样降级 ───────────────────────────────────────
// 2026-11-10 首版只改了会话态，漏了这条：用户在新建页停留时仍吃双边 28px。
// 特异性必须够压住原规则 (0,2,1)：本规则为 (0,3,2)。
const hero = read('new-conversation-style.ts')
assert.match(
  hero,
  /\[data-phase=hero\] \[data-conversation-scroll\]\[class\]\{[^}]*scrollbar-gutter:stable both-edges\}/,
  'hero 态保留 both-edges 为默认（勿改成只留单边，会改变 macOS 已校准布局）',
)
assert.match(
  hero,
  /html\[data-dcu-classic-scrollbar\] \[data-phase=hero\] \[data-conversation-scroll\]\[class\]\{scrollbar-gutter:stable\}/,
  'hero 态必须同样挂降级规则——首版漏过这一处，用户停在新建页时仍白吃双边 28px',
)

// ── 6. 多 owner 共享 controller（2026-12-05 生命周期层）────────────────────
assert.match(
  scrollbar,
  /const RESOURCE_KEY = 'dsh-zcode-ui\/classic-scrollbar'/,
  'classic-scrollbar 必须使用稳定 resourceKey，避免与其他 documentElement 资源串扰',
)
assert.match(
  scrollbar,
  /acquireOwnedController\(\s*doc\.documentElement,\s*RESOURCE_KEY/,
  '重复安装必须通过 owned-controller 共享 listener/rAF，最后一个 owner 才清理',
)

console.log('windows-classic-scrollbar: 15 条断言通过')
