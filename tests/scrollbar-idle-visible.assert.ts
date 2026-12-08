// 会话滚动条「静息可见」契约断言（2026-12-08）
//
// ## 为什么单独一个文件
// 用户报「滚动时看不到自己在长对话里的位置」。查证发现不是 bug 而是**朝向反了**：
// 插件 night2 的 M5 自动隐藏取自 ZCode 3.x 的工作区根实现（JS 侧另有一套自绘滚动条），
// 静息时把 thumb 设成 transparent、1s 后熄灭。而 ZCode 4.1.2 / 4.2.0 的会话区根本不是这样：
//
//   /Applications/ZCode.app/Contents/Resources/app.asar（4.2.0，活体应用本体）
//     *{scrollbar-width:thin;scrollbar-color:var(--color-border) transparent}
//     --color-border: color-mix(in oklab, var(--color-neutral-950) 10%, transparent)
//
// 即：**全程常显 10%，没有自动隐藏、没有 1s 熄灭**。滚动条在会话区永远画得出来。
//
// 这条契约锁住的就是「静息不得回到 transparent」。四条断言对应四种可能把这条改回去的方式：
//   1. 把静息档直接写回 transparent（night2 原样）；
//   2. 删掉常显基座规则，只留 active/hover/dragging 三档（等价于静息透明）；
//   3. 三档提亮引用 token 名而不是 alias 档 —— 主题翻转会失效，暗色下等于看不见；
//   4. 去掉 scrollbar-color:auto 防线 —— 宿主/第三方若把该可继承属性设成非 auto，
//      Chromium 改用原生渲染并忽略 ::-webkit-scrollbar，上面的变量控制整体失效。
//
// 刻意不锁的项：
//   - 具体提亮到 30% 还是别的档 —— ZCode 4.2.0 滚动/悬停都不改色，提亮是本仓对
//     「长对话定位」的主动增强，不是复刻值，因此只锁「必须引用既有 alias 档」。
//   - 1s/200ms 的动效数值 —— 静息已常显，淡入淡出是否保留属观感，留给后续裁决。
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (p: string): string =>
  readFileSync(new URL(`../src/client/${p}`, import.meta.url), 'utf8')

const theme = read('zcode-theme.ts')

/** 取出 `html[data-dcu-scrollbar-autohide] [data-conversation-scroll]` 的四档规则原文。 */
const idleRule = /html\[data-dcu-scrollbar-autohide\] \[data-conversation-scroll\]\{--dsh-scrollbar-thumb:([^;}\s]+);?([^}]*)\}/

// ── 1. 静息档必须是可见颜色，不得是 transparent / 空 ─────────────────────────
const idle = theme.match(idleRule)
assert.ok(
  idle !== null,
  '必须存在会话滚动区静息档规则（html[data-dcu-scrollbar-autohide] [data-conversation-scroll]{--dsh-scrollbar-thumb:…}）——删掉它等于把静息态交回宿主默认，ZCode 4.2.0 的常显语义随之丢失',
)
const idleValue = idle[1]
assert.ok(
  idleValue !== 'transparent' && idleValue !== '#0000' && idleValue !== 'none',
  `静息档不得为透明（当前 ${idleValue}）。ZCode 4.2.0 会话语义是 scrollbar-color:var(--color-border)（10% 常显），综合截图实测 rgb(224,224,224)；静息透明会让用户在长对话里看不到自己在哪`,
)
assert.match(
  idleValue,
  /var\(--dsw-alias-scrollbar-bg-l[12]\)/,
  `静息档必须引用既有的 scrollbar 底色 alias 档（当前 ${idleValue}）——裸色值会在明暗主题切换时失真，ZCode 的 10% 是随主题推导的`,
)

// ── 2. scrollbar-color:auto 防线必须在同一条规则里 ─────────────────────────
assert.ok(
  idle[2].includes('scrollbar-color:auto'),
  '静息档规则必须同时写 scrollbar-color:auto。该属性可继承，第三方插件若设成非 auto，Chromium 会改用原生滚动条渲染并忽略 ::-webkit-scrollbar 伪元素，上面的 --dsh-scrollbar-thumb 整体失效（night15 cost-meter 灰条三轮才定位的同一类机制）',
)

// ── 3. active / hover / dragging 三档必须齐备且引用 alias 档 ────────────────
for (const [attr, label] of [
  ['data-dcu-scrollbar-active', '滚动中'],
  ['data-dcu-scrollbar-hover', '指针在缘'],
  ['data-dcu-scrollbar-dragging', '拖拽'],
] as const) {
  const rule = new RegExp(
    `html\\[data-dcu-scrollbar-autohide\\] \\[data-conversation-scroll\\]\\[${attr}\\][^}]*\\{--dsh-scrollbar-thumb:([^;}\\s]+)`,
  )
  const m = theme.match(rule)
  assert.ok(m !== null, `${label}态（${attr}）规则缺失——三档由 scrollbar-autohide.ts 挂属性驱动，缺档等于该状态下颜色无定义`)
  const value = m[1]
  assert.ok(
    value.startsWith('var(--') || value.startsWith('color-mix('),
    `${label}态不得使用裸色值（当前 ${value}）——主题翻转时会失真；ZCode 的取值全部经 color-mix 推导`,
  )
}

// ── 4. 状态机属性契约未变（防止有人为了「常显」把整个模块删掉）───────────────
const autohide = read('scrollbar-autohide.ts')
for (const attr of ['data-dcu-scrollbar-active', 'data-dcu-scrollbar-hover', 'data-dcu-scrollbar-dragging']) {
  assert.ok(
    autohide.includes(attr),
    `scrollbar-autohide.ts 必须保留 ${attr} —— 常显是「静息可见」，不是「取消状态机」；四档提亮仍由它驱动`,
  )
}
assert.match(
  autohide,
  /data-dcu-scrollbar-autohide/,
  '总闸属性必须保留：模块不在场时规则整体失效、回落宿主默认，这层「无永久消失」的失败态保护不能丢',
)

console.log('scrollbar-idle-visible: 13 条断言通过')
