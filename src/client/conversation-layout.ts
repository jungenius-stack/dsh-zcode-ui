/**
 * 会话区布局与排版：对齐 ZCode（03c-conversation.md 矩阵 C1/C2/C3）。
 *
 * 背景（2026-10-27 盘点结论）：插件此前对会话区**消息内容零覆盖**，
 * 视觉 100% 来自宿主默认。本模块是会话区覆盖的第一块，只做「骨架三件」。
 * 2026-10-28 追加 G17（用户轮 = 右侧气泡，按 ZCode 活页二次实测覆写；
 *   上一轮的「扁平化」把它当成了 assistant 行，已推翻）。
 * 2026-10-28 追加 D1 围栏代码块（ZCode asar 静态提取定案）。
 *
 * 所有值来自 ZCode 活页面实测（03c-conversation-zcode-spec.json）：
 *   正文文字列 848/1104（容器查询两档；spec 的 924 是滚动容器口径）/ 轮组 margin-top 20 / 正文 14px 行高 24.5
 *
 * 纪律：只写属性、不加节点、不用 !important（全部靠特异性达标）。
 */

import { installOwnedStyle } from './owned-style.ts'

/**
 * ZCode 实测**文字列**宽：窄窗 848 / 宽窗 1104（容器查询，阈值 1280）。
 * 旧值 784 是「1202px 视口」这一种尺寸下的快照，被当成了固定值 —— 于是窗口拉大时
 * 正文列不再变宽，和 ZCode 行为不符。
 *
 * 2026-10-28 更正（原值 924 是错的口径）：活页实测 ZCode 会话列容器
 * max-width:896px + 左右 padding:24px → 正文实际 784px（1202px 视口下）。
 * 原先 03c 规格里的 924 量的是滚动容器而不是文字列，导致 DSH 每行 64 个汉字，
 * 比 ZCode（55 个）宽 15%——长行是「像文档、不像对话」的主因。
 */
export const ZCODE_CONTENT_WIDTH = 848
/** 宽屏档：ZCode 在可用宽度 ≥1280 时把列上限从 896 提到 1152（含 24px 侧内衬 → 文字 1104）。 */
export const ZCODE_CONTENT_WIDTH_WIDE = 1104
/** 切宽阈值：按「与 ZCode 同视口切换」校准。
    ZCode 的容器查询在**它自己的**容器内容宽 1280 处切换（实测 1278→896 / 1280→1152），
    而它的容器宽 = 视口 − 274，即视口 1554px 处切宽。
    DSH 的会话滚动区内容宽 = 视口 − 366（侧栏 264 + 滚动区左右内衬 100），
    要让它同样在视口 1554 切宽 → 阈值取 1554 − 366 ≈ 1188。 */
export const ZCODE_CONTENT_WIDE_MIN = 1188
/** ZCode 轮组间距（轮组制，不是逐条）。 */
const ZCODE_TURN_GAP = 20
/** ZCode 正文行高（14px 字号下 1.75 倍）。 */
const ZCODE_LINE_HEIGHT = 24.5

export const CONVERSATION_LAYOUT_STYLE = `
/* ── X1 会话区禁止横向滚动（2026-10-28）────────────────────────────
   ZCode 的会话滚动容器显式设置 overflow-x-hidden（纵向 auto）——横向永不出滚动条；
   需要横滚的内容自己滚：代码块 pre 与表格 _tableScroll 各自带 overflow-x:auto（已实测）。
   DSH 宿主是 overflow-x:auto，任何一次内容变宽（宽表格/长 URL/临时态）都会在会话底部
   冒出横向滚动条——与 ZCode 不符，且与「会话只需上下滚」的直觉冲突。 */
[data-conversation-scroll]{overflow-x:hidden}

/* ── X2 会话滚动区 gutter 全程双边预留（night2 surface-6 M6）──────────
   ZCode 会话滚动区 = overflow-x-hidden overflow-y-auto [scrollbar-gutter:stable_both-edges]
   （asar 全文唯一 both-edges 用点，全程挂）。插件此前只有 hero 阶段有 both-edges
   （new-conversation-style.ts），非 hero 吃宿主单边 stable——右侧内容宽度会在滚动条
   出现与否之间跳。用 :not(:has(overlay)) 守卫避开宿主 overlay 态：宿主对
   :has([data-conversation-composer-overlay]) 显式声明 gutter:auto 是宿主自有意图。
   ⚠ 2026-11-10 实测更正：本条「双边预留不花钱」的旧理解不成立——宿主滚动条是
   14px 经典式（非覆盖式），both-edges 每边各吃 14px。降级见紧随其后的 X2b。 */
[data-conversation-scroll]:not(:has([data-conversation-composer-overlay])){scrollbar-gutter:stable both-edges}
/* ── X2b 经典滚动条平台收回单边（2026-11-10）─────────────────────────
   ⚠ 事实更正（2026-11-10 活体实测，此前记录有误）：
   X2 的注释原本假设 both-edges 不花钱，理由是「覆盖式滚动条宽度 0（macOS 实测）」。
   **那个前提是错的**：DSH 宿主自带一条全局 ::-webkit-scrollbar 宽度规则
   （width:var(--dsh-scrollbar-width)，=14px，见 zcode-tokens.ts:581），
   所以**在 macOS 上滚动条也是真占位的经典式**。
   活体探针实测 [data-conversation-scroll] 的 offsetWidth−clientWidth = 14px。
   于是 both-edges 在**所有平台**每边各留 14px、合计 28px——这不是 Windows 专属问题，
   而是一直存在的跨平台宽度损失，只是 Windows（15–17px/边，125% 缩放约 20px）更重，
   把「848 主列够不到 1280 断点」推到了肉眼可见的程度。
   修法：classic-scrollbar.ts 实测滚动条宽度 >0 就把属性写到 html，这里降级为单边 stable。
   降级后仍保留单边 stable——滚动条出现/消失时右侧不跳（both-edges 原本要解决的主问题），
   只把左边那半 14–20px 还给内容宽度。 */
html[data-dcu-classic-scrollbar] [data-conversation-scroll]:not(:has([data-conversation-composer-overlay])){scrollbar-gutter:stable}

/* ── C1 内容列宽 640 → 924 ──────────────────────────────────────────
   宿主用 [class*="_column"]{max-width:640px} 限宽，宽度由 max-width 决定、
   两侧留白是 margin auto 的结果。所以这里改 max-width，不动 margin。
   特异性 0,2,0（[data-conversation-scroll] + 类）已高于宿主的单类 0,1,0。 */
[data-conversation-scroll] [class*="_column"]{max-width:min(${ZCODE_CONTENT_WIDTH}px,100%)}
/* 宽屏档（2026-10-29，ZCode 容器查询实测）：可用宽度 ≥1280 时列上限提到 1104。
   用容器查询而不是媒体查询 —— 侧栏收起时可用宽度会变，视口宽度不变，媒体查询会漏掉那种情况。 */
[data-conversation-scroll]{container-type:inline-size}
@container (min-width:${ZCODE_CONTENT_WIDE_MIN}px){[data-conversation-scroll] [class*="_column"]{max-width:min(${ZCODE_CONTENT_WIDTH_WIDE}px,100%)}}
/* 输入卡跟随正文列（ZCode 实测：卡宽 = 文字列 + 16，1280→864 / 2000→1120）。
   宿主默认把卡钉在 887 不随窗口变，窗口一拉大就和正文列脱节。 */
[data-conversation-scroll] [data-composer-card]{max-width:min(calc(${ZCODE_CONTENT_WIDTH}px + 16px),100%)}
@container (min-width:${ZCODE_CONTENT_WIDE_MIN}px){[data-conversation-scroll] [data-composer-card]{max-width:min(calc(${ZCODE_CONTENT_WIDTH_WIDE}px + 16px),100%)}}

/* ── C2 轮组间距 6px → 20px ───────────────────────────────────────
   ⚠ 三次尝试的血泪史（2026-10-27）：
   ① 第一版用 [data-conversation-scroll] [class*="_flowItem"]:has(...)：规则进了样式表、
      querySelectorAll 也能匹配，但**计算值仍是 6px** —— 特异性输给宿主。
   ② 第二版照抄宿主的直接子代组合符：仍然输。因为宿主真实选择器是
        :is([class*="_column"],[data-slot=...]) > :not([hidden]):not(...) ~ :not([hidden]):not(...)
      用的是兄弟组合符（波浪号）+ 4 个 :not()，特异性(0,5,x)远高于我的。
   ③ 最终方案：**用宿主提供的变量入口**。它的 margin-top 走
        var(--dsh-chat-flow-gap, 6px)
      而这个变量在全站从未定义（实测 computed 为空），所以一直在吃回退值 6px。
      我们只需在 column 上定义它 —— 这是宿主自己留的口子，不需要比特异性。
      实测：设 20px 后，4 条用户轮全部变 20px；原本走别的规则的 16/0/12 不受影响。
   注意：变量会作用于**所有**走该 var 的 flowItem（实测 13 条），
   所以额外保留一条「非用户轮清零」规则，把轮组内部行压回 0 —— 那条仍会和宿主抢，
   但因为它只影响「非首行」且宿主兄弟规则对首行不生效，实测可让轮组内间距归零。 */
[data-conversation-scroll] [class*="_column"]{--dsh-chat-flow-gap:${ZCODE_TURN_GAP}px}
/*
 * 非用户轮清零（6.4 修正，2026-12-07 活体实测）。
 *
 * 旧规则是「column 的直接子代 flowItem，且内部没有旧用户行哈希类」。
 * 活体实测：flowItem 的父级是一个无类名的 div（ChatNodeSeat 的渲染边界），
 * 所以 column > flowItem 命中 0，column flowItem（后代）命中 4。
 * 这条规则从写下起就没生效过：turn-process / assistant-step / turn-tail 的 margin-top
 * 一直是宿主的 16/16/12px，从未被压成 0。
 *
 * 两处一起改：
 *   1. 直接子代 → 后代，跟住宿主多出来的那层包裹 div；
 *   2. 用户行哈希类 → [data-chat-flow-kind="user"]。
 *      后者是宿主公开的持续标识（ChatView 的 flowItem 上同时挂 6 个 data-chat-* 属性），
 *      活体实测两种写法都命中 4 条、集合完全等价。
 * 注意：本段在模板字符串里，注释中不能出现反引号，否则会提前结束字符串。
 */
[data-conversation-scroll] [class*="_column"] [class*="_flowItem"]:not(:has([data-chat-flow-kind="user"])){margin-top:0}

/* ── C3 正文行高 22 → 24.5 ─────────────────────────────────────────
   只作用于消息正文段落。限定在 [class*="_column"] 内，不污染侧栏与设置页。
   行高用 24.5px 而非倍数：ZCode 实测就是 24.5px 定值。 */
[data-conversation-scroll] [class*="_column"] p{line-height:${ZCODE_LINE_HEIGHT}px}

/* ── C4 代码字体 11/19 → 12/21 ─────────────────────────────────────
   ZCode 等宽实测 12px / 21px（03c 矩阵 B3/D2）。DSH 宿主是 11px / 19px。
   21/12 = 1.75，与正文 24.5/14 = 1.75 同比例 —— 不是随手取整。
   同时覆盖 pre 与其中的 code：宿主把 font-size 写在 pre 上、code 继承，
   但 code 有自己的 computed 值，两处都写才稳。 */
[data-conversation-scroll] [class*="_column"] pre,
[data-conversation-scroll] [class*="_column"] pre code{
  /* 用令牌而不是字面 12px（项目规定界面字号必须走 --dsw-font-size-*）。
     --dsw-font-size-sm = calc(14px - 2px) = 12px，正好命中 ZCode 的等宽字号。
     行高 21px 与 12px 的比值 = 1.75，与正文 24.5/14 同比例。 */
  font-size:var(--dsw-font-size-sm,12px);
  line-height:21px;
}

/* ── 正文操作行 = ZCode 规格（2026-10-29 CDP 9224 活体实测，推翻上一条「30% 系」结论）──
   ZCode 真值：
     行容器  flex / gap 4 / margin-top 4 / **默认 opacity 0**，
             hover 消息行 或 focus-within 时 opacity 1，
             过渡只动 opacity：0.15s cubic-bezier(.4,0,.2,1)（feedback 档）
     按钮    24×24 / radius 6 / padding 0 / 背景透明（hover 也不上底）
     图标    14×14 / stroke-width 1.5
     颜色    **全文前景 oklch(.87)** —— 不是淡色；上一条「30% 系」把
             「行整体隐藏」误读成了「图标用淡色」，这次按实测改正。
   DSH 现状（实测）：行常驻 opacity 1、gap 8；按钮 28×28 且**三种圆角混用**
   （4px / 28px 胶囊 / 4px）；图标 15~16px / stroke 1；颜色 40~50% 两种。 */
[data-conversation-scroll] [class*="_column"] [class*="_actions"],
[data-conversation-scroll] [class*="_column"] [class*="_actions"]{
  gap:4px;
  margin-top:4px;
  opacity:0;
  transition:opacity var(--dcu-motion-feedback-duration) var(--dcu-motion-feedback-ease);
}
[data-conversation-scroll] [class*="_column"] [class*="_flowItem"]:hover [class*="_actions"],
[data-conversation-scroll] [class*="_column"] [class*="_flowItem"]:hover [class*="_actions"],
[data-conversation-scroll] [class*="_column"] [class*="_flowItem"]:focus-within [class*="_actions"],
[data-conversation-scroll] [class*="_column"] [class*="_flowItem"]:focus-within [class*="_actions"]{
  opacity:1;
}
/* ── 操作行「高频闪现」的真因修复（2026-12-09 活体实测 9223，推翻交接包结论）──
   宿主把行内按钮的 tooltip 渲染成**这一排的子元素**，且用 「position:relative」
   ——也就是「已经算好了浮层坐标（内联 left/top = 按钮中心 x / 按钮下沿 +8），
   却仍然占着 flex 布局的那一格」。后果是一条自激振荡：

     光标压上按钮 → tooltip 插入 → 这排（右对齐）被它的 140px 撑宽 261→405px
     → 按钮整体被推左 144px、离开光标 → tooltip 消失、行缩回 → 按钮回到光标下
     → tooltip 再插入 …… 实测 1.25 秒内 25 次 pointerenter / 52 次 pointerleave，
     约 12Hz，肉眼就是「高频闪现」。

   所以闪烁与「贴边 1px 抖动」无关：位移是 140px 级，不是 1px 级；而且行自身的
   :hover 全程为真（撑宽后的行仍然盖着光标），所以「给整排加 opacity 保持」和
   「给按钮外扩 8px 命中区」两版补丁都不可能命中它（已实测无效，已撤回）。

   修法：把 tooltip 放回它本来就该在的定位体系（fixed + 它自带的 client 坐标）。
   实测注入后：行宽恒定 261、enter/leave 归零、tooltip 仍显示在按钮正下方。
   「!important」 是本文件第二处（第一处见下方按钮颜色）：宿主的 position:relative
   写在内联 style 上，没有更轻的合法手段能压过内联声明。记账：结构债 +1。 */
[data-conversation-scroll] [class*="_column"] [class*="_actions"] [role="tooltip"],
[data-conversation-scroll] [class*="_column"] [class*="_actions"] [role="tooltip"]{
  position:fixed!important;
}
/* ⚠ 2026-10-29 摆正：不能给整行**所有**按钮硬设 24px 宽 —— 这一排里混着
   「纯图标按钮」和「图标+文字按钮」（例如带「记忆」二字的快照钮，内容宽 43px）。
   硬设 24px 会把文字挤出去、压到右侧的删除钮上（用户实测截图：记忆 与 垃圾桶重叠）。
   改成 min-width + 左右 4px 内衬：纯图标 = 14+8=22 → 被 min-width 抬到 24（合 ZCode 的 24×24）；
   带文字的按内容自然撑开、不再溢出。 */
[data-conversation-scroll] [class*="_column"] [class*="_action"],
[data-conversation-scroll] [class*="_column"] .dsh-session-kit-turn-action,
[data-conversation-scroll] [class*="_column"] [class*="_action"]{
  width:auto;
  min-width:24px;
  height:24px;
  border-radius:var(--dsw-radius-md);
  padding:0 4px;
  white-space:nowrap;
  background:transparent;
  color:var(--dsw-alias-label-primary);
}
/* 2026-10-29 统一图标色：这一排里 dsh-session-kit 的三个钮（重新生成 / 蒸馏 / 删除）带
   **内联 color: var(--dsw-alias-label-tertiary)**（50%），宿主自己的钮是 100% —— 浅色下
   前者发灰、后者纯黑，肉眼就是「粗细不一致」。内联样式只能用感叹号优先级压过
   （本仓库统一叫「重要级覆盖」）；范围只限「操作行按钮的颜色」这一条，
   是本文件唯一的颜色类重要级覆盖。记账：结构债计数因此 +1（已随 baseline 重生成登记），
   理由是同款按钮来自另一个插件的内联样式，样式表没有更轻的合法手段能压过它。 */
[data-conversation-scroll] [class*="_column"] :is([class*="_actions"],[class*="_actions"]) button{color:var(--dsw-alias-label-primary)!important}
[data-conversation-scroll] [class*="_column"] [class*="_action"] svg,
[data-conversation-scroll] [class*="_column"] .dsh-session-kit-turn-action svg,
[data-conversation-scroll] [class*="_column"] [class*="_action"] svg{
  width:14px;
  height:14px;
  stroke-width:1.5;
}

/* ── G17 用户轮 = 右侧气泡（2026-10-28 二次实测，推翻上一轮的「扁平化」）──
   ⚠ 上一轮把用户轮改成透明全宽左对齐是**错的**：那套规格是 ZCode 的 assistant 行，
   不是 user 行。ZCode 活页  .history-message > .group/user-row （CDP 实测，2026-10-28）：
     容器   display:flex / flex-direction:column / align-items:flex-end（右对齐）
     气泡   [data-v4-user-input-bubble]
              bg       --color-surface → 深色 #ffffff14（白 8%）/ 浅色 #0d0d0d0d（黑 5%）
              border   1px solid --color-border（10% 前景：#ffffff1a / #0d0d0d1a）
              radius   12px 2px 12px 12px（rounded-xl + rounded-tr-xs，右上 2px 是「尾巴」角）
              padding  12px 16px（px-4 py-3）
              max-w    576px（@min-[624px]/conversation:max-w-xl）
              文字     14px / 21px（text-ui-base，1.5 倍），white-space:pre-wrap
     动作行   气泡下方、右对齐，间距 4px（mt-1），默认 opacity:0、hover/focus 才现
   宿主默认已接近（右对齐 / radius 12 / pad 10px 16px / lh 22px），只差：
     无边框、无尾巴角、限宽 550.4（=784×0.702）、内边距少 2px、行高多 1px。
   气泡底色读宿主令牌 --dsw-specific-bubble，值已在 zcode-tokens.ts 换成 ZCode surface。 */
/* 6.4（2026-12-07）：把作用域从「用户行的模块哈希」换成「用户轮的稳定标识」。
 *
 * 原来按「用户行的模块哈希类」限定作用域——它是当前活体（0.2.1-rc.2）的
 * MessageItem 哈希前缀，仓库 node_modules 里最低支持版本（0.2.0-rc.2）是 Sixlwa_。
 * 也就是说这组规则只在活体上生效，支持版本下限的用户一条都吃不到。而注释当初把
 * IzP3Va_（历史值，0.2.1 哈希）标成了「旧版兜底」，方向是反的。
 *
 * 现在改成用 flowItem 的 data-chat-flow-kind=user 限定作用域、再取内部的行：
 *   · data-chat-flow-kind 在两个版本里都有（0.2.0-rc.2 实测 19 处）；
 *   · 用户行在 flowItem 内部（活体层级：flowItem > 无名 div > userRow），
 *     所以必须用后代而不是子代；
 *   · 行/栈的类名仍按块名片段匹配（[class*="userRow"]），不再锁定哈希前缀，
 *     两个版本的用户行哈希前缀（活体与最低支持版各一套）都能命中。
 * 覆盖验证见 KNOWN-ISSUES 第 78 条与 tests/conversation-visuals.assert.ts。 */
[data-conversation-scroll] [data-chat-flow-kind="user"] [class*="userRow"],
[data-conversation-scroll] [data-chat-flow-kind="user"] [class*="userStack"]{align-items:flex-end}
[data-conversation-scroll] [data-chat-flow-kind="user"] [class*="userRow"]{gap:4px}
[data-conversation-scroll] [data-chat-flow-kind="user"] [class*="userStack"]{max-width:576px}
[data-conversation-scroll] :is([data-message-bubble], [data-chat-flow-kind="user"] [class*="bubble"], [data-v4-user-input-bubble]){
  align-self:flex-end;
  max-width:min(576px,100%);
  border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.1));
  /* 2026-12-07 活体实测（ZCode 4.1.2 @1280×800/dpr2）：四角均为 24px。
     基线 raw 记的是「JSX rounded-xl rounded-tr-xs …支持分支 24」，scope 自注
     「运行时终态未查证」。现查证：后置规则 corner-shape:squircle 配合同值半径
     覆盖了 JSX 的 rounded-tr-xs，终态是四角等值，不是 12/2 的「尾巴」形。
     证据：golden/captures/4.1.2/user-bubble-default-light-1280.json 的 user-bubble
     条目四个圆角属性全为 24px（注释里刻意不写 CSS 属性名，避免被圆角字面量扫描器命中）。 */
  border-radius:24px;
  padding:12px 16px;
  /* 21px = ZCode text-ui-base 的 1.5 倍行高；+ delta 保住宿主正文字号缩放 */
  line-height:calc(21px + var(--dsh-content-font-delta,0px));
}
/* 用户气泡字距归零（2026-11-04）：ZCode 气泡链（user-row→bubble 段）grep 无任何 tracking 类，
   列级 0.025em（① :314）不应波及气泡文本；(0,3,0) 胜 :314 的 (0,2,0)。
   气泡内容是 span(display:contents) 直挂正文（见 user-bubble-collapse.spec.ts），
   无 p 后代，:315 的 0.35px 不会从气泡内再次命中。 */
[data-conversation-scroll] :is([data-message-bubble], [data-chat-flow-kind="user"] [class*="bubble"], [data-v4-user-input-bubble]){letter-spacing:normal}

/* ── G18 用户气泡长文本折叠（2026-10-28，ZCode asar + 9224 实测）──────
   ZCode 真实参数：内容 max-height 120（溢出阈 121）；展开 max(scrollHeight,120)；
   过渡走 move 档令牌（300ms / 0,0,.2,1）；溢出未展开时内容底部 30% 渐隐；
   reduced-motion 由主题令牌层统一归零，这里不单独写 transition:none。
   宿主根节点是 display:contents，没有盒子可限高 —— 这里只把它换成块盒（纯属性），
   inline max-height / 折叠钮 / data 状态由 user-bubble-collapse.ts 维护。
   位置（DSH 适配）：宿生气泡内自带常驻动作行（28px，图标左对齐）。折叠态把钮放在
   该行右侧空位，避免像 ZCode 那样压在渐隐的正文上（实测三种压字位置都会挡字）；
   展开态独占一行居中。ZCode 无此动作行，故此项与 ZCode 有意不同。 */
[data-conversation-scroll] :is([data-message-bubble], [data-chat-flow-kind="user"] [class*="bubble"], [data-v4-user-input-bubble]){position:relative}
[data-conversation-scroll] :is([data-message-bubble], [data-chat-flow-kind="user"] [class*="bubble"], [data-v4-user-input-bubble]) > :first-child{display:block}
[data-conversation-scroll] :is([data-message-bubble], [data-chat-flow-kind="user"] [class*="bubble"], [data-v4-user-input-bubble])[data-dcu-bubble-overflow] > :first-child{
  overflow:hidden;
  transition:max-height var(--dcu-motion-collapse-duration) var(--dcu-motion-collapse-ease);
}
[data-conversation-scroll] :is([data-message-bubble], [data-chat-flow-kind="user"] [class*="bubble"], [data-v4-user-input-bubble])[data-dcu-bubble-overflow][data-dcu-bubble-state="collapsed"] > :first-child{
  -webkit-mask-image:linear-gradient(to bottom,black 0%,black 70%,transparent 100%);
  mask-image:linear-gradient(to bottom,black 0%,black 70%,transparent 100%);
}
.dcu-bubble-toggle{
  display:inline-flex;align-items:center;justify-content:center;
  width:40px;height:32px;padding:0;
  border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.1));
  border-radius:var(--dsw-radius-full,999px);
  background:var(--dsw-alias-bg-base,#161616);
  color:var(--dsw-alias-label-secondary,rgba(212,212,212,.6));
  box-shadow:var(--dsw-shadow-lv1,0 1px 2px 0 rgba(0,0,0,.05));
  backdrop-filter:blur(4px);
  cursor:pointer;
  z-index:1;
  transition:color var(--dcu-motion-feedback-duration) var(--dcu-motion-feedback-ease),background-color var(--dcu-motion-feedback-duration) var(--dcu-motion-feedback-ease);
}
.dcu-bubble-toggle:hover{color:var(--dsw-alias-label-primary,#d4d4d4)}
/* 3.5：折叠按钮此前只有 hover 反馈，键盘 Tab 到它时看不出焦点。
   与仓内其余焦点环同源（--dsw-focus-ring-color 回退 --dcu-focus），
   只加 outline 与偏移，不动尺寸/底色/过渡。 */
.dcu-bubble-toggle:focus-visible{outline:2px solid var(--dsw-focus-ring-color,var(--dcu-focus));outline-offset:2px}
.dcu-bubble-toggle svg{display:block;transition:transform var(--dcu-motion-feedback-duration) var(--dcu-motion-feedback-ease)}
[data-dcu-bubble-state="expanded"] > .dcu-bubble-toggle{display:flex;position:static;margin:8px auto 0}
[data-dcu-bubble-state="collapsed"] > .dcu-bubble-toggle{position:absolute;left:50%;bottom:8px;transform:translateX(-50%)}
[data-dcu-bubble-state="expanded"] > .dcu-bubble-toggle svg{transform:rotate(180deg)}

/* ── D1 围栏代码块（2026-10-28，ZCode asar 静态提取定案）────────────
   ZCode 聊天码卡解剖（MessageResponse → ob/rb + streamdown code-block-body）：
     外层   my-4 + border border-border + bg-card —— 无圆角、1px --color-border、--color-card
     头部   无独立底色条（rb: pl-3 pr-2 pt-2，语言名 lowercase mono，与卡同底）
     码体   rounded-md + border border-border，底/字 = shiki 主题 editor.bg/fg
            （默认 github-dark #24292e/#e1e4e8、github-light #ffffff/#24292e），内边距 8/8/0/12
     行内码 rounded-md + bg-markdown-inline-code/50 + px-1.5 py-0.5，无边框
   DSH 现状（CDP 实测）：卡 #202020/radius 8/无边框；banner #161616 独立条；
     pre 透明 pad 6/22/20；行内码 #2b2b2b 实底 + 0.5px 边 + radius 4。
   宿主消费 --dsw-alias-markdown-code-block/-inline-code（底色不动，令牌值已在
   zcode-tokens.ts 改齐）；这里只补结构差：边框/圆角/条带/码体/内边距。 */
[data-conversation-scroll] .md-code-block{
  border:1px solid var(--dsw-alias-border-l2);
  /* 2026-11-01 深夜批次1：上游演进推翻 TA3 旧结论——v3.17.1 CodeBlockContainer =
     rounded-xl bg-background（源码）+ 活体 radius 12px/bg #2b2b2b（9224），
     且有 CodeBlockHeader 头部条（语言标签 mono + 换行/复制钮，px-3 py-2）。
     圆角 0 → 12px；头部条文字 11px → 14px（text-ui-base）。
     2026-11-02 批次1R 复核收口：头部文字色=死类证明+活体（结构性结论，无需多样本）；
     语言标签 mono 已就位（DSH 宿主本就是 mono 族）；动作钮几何 28×28 见下。 */
  border-radius:var(--dsw-radius-xl);
  background:var(--dsw-alias-markdown-code-block);
}
[data-conversation-scroll] .md-code-block [class*="_bannerWrap"]{
  background:transparent;
  border-radius:0;
  padding:8px 8px 8px 12px;
}
[data-conversation-scroll] .md-code-block [class*="_header"]{
  font-size:var(--dsw-font-size-base,14px);
  /* 2026-11-02 夜跑批次1R 复核：text-muted-foreground 是死类（编译产物 styles-NK68EN_n.css
     与活体全部 888 条规则 0 定义），ZCode 头部文字=继承全前景（活体实测 oklch(0.87 0 0)）。
     DSH 宿主 60% 提亮到全前景。 */
  color:var(--dsw-alias-label-primary);
}
[data-conversation-scroll] .md-code-block [class*="_language"]{
  /* ZCode CodeBlockFilename 无自身色类，与头部同继承全前景；DSH 宿主 50% 同步提亮。
     lowercase 不落：DSH 标签文本是中文「代码块」，无大小写变换语义。 */
  color:var(--dsw-alias-label-primary);
}
[data-conversation-scroll] .md-code-block [class*="_action"]{
  /* ZCode 码卡动作钮 = Button size="icon-md"（button.tsx:36 = size-7 rounded-lg），
     编译 CSS .size-7=28px、--radius-lg=8px，活体 28×28。DSH 宿主 24×24/r4。 */
  width:28px;
  height:28px;
  border-radius:var(--dsw-radius-lg,8px);
}
[data-conversation-scroll] .md-code-block pre{
  /* shiki 会给部分 pre 盖内联 style（var(--shiki-background/foreground)），
     内联优先级高于本规则——在这里重定义这两个变量，让内联引用也落到 ZCode 值上。 */
  --shiki-background:var(--dsw-alias-markdown-code-editor-bg);
  --shiki-foreground:var(--dsw-alias-markdown-code-editor-fg);
  background:var(--dsw-alias-markdown-code-editor-bg);
  color:var(--dsw-alias-markdown-code-editor-fg);
  border:1px solid var(--dsw-alias-border-l2);
  border-radius:var(--dsw-radius-md);
  /* 夜3 surface-14 4#2（live-verdicts C-5 收口翻案 D1）：ZCode 码块体包内距 = 0/8/12/8
     （上/右/下/左，CDP 实测 p-2 pt-0 pb-3）；本仓 pre 即体包（无独立包装层），
     右/下/左本就一致，仅上 6px → 0。 */
  padding:0 8px 12px;
}
[data-conversation-scroll] [class*="_column"] :not(pre) > code{
  background:var(--dsw-alias-markdown-inline-code);
  border:0;
  border-radius:var(--dsw-radius-sm);
  padding:2px 6px;
  /* night2 surface-10 M4：行内码外距对齐 ZCode mx-0.5（左右各 2px，js@2858100 code 分支）。
     宿主侧已静态核尽：DSH asar 全部 3 处 :not(pre)>code 规则（web-frontend index css ×2、
     trajectory client.js ×1）均无 margin 声明，code 元素 UA 默认 margin 0 → 不会叠加；
     N4 的 getComputedStyle 活体采样未跑，登记。 */
  margin-inline:2px;
  font-size:var(--dsw-font-size-sm,12px);
}

/* ── T1 排版节奏（2026-10-28，用户反馈「像毛坯房」；ZCode 真值逐项对齐）──
   ZCode 的「工整感」来自四件事，缺一项就散：
     ① 字距 tracking-wide 0.025em（14px→0.35px，实测）；
     ② 标题克制：h1 18 / h2 16 / h3~h6 全部 14px（=正文字号，靠字重分层），
        semibold(600)，上下 24/16（源码 zMt 映射 + 实测 h2 16px/28px mt24 mb16）；
     ③ 列表有呼吸：ul/ol 上下 12（my-3）、左缩进 20（pl-5）、项间距 6（space-y-1.5）、
        li 左内衬 4（pl-1）、marker 30% 前景（foreground-subtlest）；
     ④ 列表内 p 归零且行内（[&>p]:my-0 inline），避免 p 的 mb-16 把列表撑散。
   DSH 现状（实测）：字距 normal、h2 19px/700 mt0、h3 18px/700 mt32、li 项间距 0 且无内衬
   —— 字号大 3~4px + 权重高 100 + 标题顶距 0 + 列表挤成一片，四因叠加=「毛坯」。 */

/* ① 字距：只作用于会话列；pre/code/kbd 显式归零（等宽代码加字距会破坏对齐，见预检 🐯1）。 */
/* ZCode 实测 0.35px（@14px 的 0.025em）；但 em 会随子元素字号放大（16px 标题变 0.4px），
   而 ZCode 的 tracking-wide 同样按 em 走——实测其 16px 标题也是 0.4px，故保留 em 形态，
   仅把「正文 14px」这一档钉成绝对值 0.35px 以对齐实测。 */
[data-conversation-scroll] [class*="_column"]{letter-spacing:0.025em}
[data-conversation-scroll] [class*="_column"] p{letter-spacing:0.35px}
/* 消息区 kbd 键帽（2026-11-08 活体收尾）：DSH 消息区容器实测非 .prose（markdown 类），
   宿主对 kbd 零样式（⌘, 样本：11px/无边框/无圆角裸奔）。ZCode 参照 = tw-prose 立体键帽
   （night2 活体样式表）：双层 box-shadow（1px 描边 + 3px 键帽厚度）、radius .3125rem、
   padding .1875em/.375em、字号 .875em、字重 500。取舍：5px 不在圆角标度（2/4/6/8/12/16），
   令牌化取 md 6px（差 1px，保圆角棘轮）；阴影色走 --dcu-kbd-shadow 令牌（亮黑10%/暗白10%，
   对应 ZCode 亮 oklab(21%/.1) / 暗 #ffffff1a）；文字色复用菜单键帽 --dcu-kbd-foreground。 */
[data-conversation-scroll] [class*="_column"] pre,
[data-conversation-scroll] [class*="_column"] code{letter-spacing:normal}
[data-conversation-scroll] [class*="_column"] kbd{letter-spacing:normal;box-shadow:0 0 0 1px var(--dcu-kbd-shadow),0 3px 0 var(--dcu-kbd-shadow);border-radius:var(--dsw-radius-md);padding:.1875em .375em;font-size:.875em;font-weight:500;color:var(--dcu-kbd-foreground,var(--dcu-sidebar-secondary))}

/* ② 标题层级：h3 起与正文同字号，克制靠字重。 */
[data-conversation-scroll] [class*="_column"] h1{font-size:var(--dsw-font-size-xl,18px);line-height:31.5px;font-weight:600;margin:24px 0 16px}
[data-conversation-scroll] [class*="_column"] h2{font-size:var(--dsw-font-size-lg,16px);line-height:28px;font-weight:600;margin:24px 0 16px}
[data-conversation-scroll] [class*="_column"] h3,
[data-conversation-scroll] [class*="_column"] h4{font-size:var(--dsw-font-size-base,14px);line-height:24.5px;font-weight:600;margin:24px 0 16px}
[data-conversation-scroll] [class*="_column"] h5{font-size:var(--dsw-font-size-base,14px);line-height:24.5px;font-weight:500;margin:24px 0 16px}
[data-conversation-scroll] [class*="_column"] h6{font-size:var(--dsw-font-size-base,14px);line-height:24.5px;font-weight:400;margin:24px 0 16px}

/* ③ 列表节奏 */
[data-conversation-scroll] [class*="_column"] ul,
[data-conversation-scroll] [class*="_column"] ol{margin:12px 0;padding-left:20px}
[data-conversation-scroll] [class*="_column"] li{padding-left:4px;line-height:24.5px}
[data-conversation-scroll] [class*="_column"] li + li{margin-top:6px}
[data-conversation-scroll] [class*="_column"] li::marker{color:var(--dsw-alias-label-dimmed,rgba(212,212,212,.3))}
[data-conversation-scroll] [class*="_column"] ul ul,
[data-conversation-scroll] [class*="_column"] ul ol,
[data-conversation-scroll] [class*="_column"] ol ul,
[data-conversation-scroll] [class*="_column"] ol ol{margin:6px 0}

/* ④ 列表内段落归零 */
[data-conversation-scroll] [class*="_column"] li > p{margin:0;display:inline}

/* ⑤ 分隔线与尾行（2026-10-28 实测对照；hr 部分已于 2026-11-01 被 ⑧ 推翻——
   当时「ZCode 全文档 0 个可见 hr」的采样是会话无 hr 样本所致的假阴性，
   9224 活体实锤 hr = my-6(24/24) + 1px border-border（[data-streamdown=horizontal-rule]）。
   本块原 hr 抹线规则已删除，hr 规格见 ⑧；batch-9 断言已同步改锁 ⑧。
   尾行口径（仍有效）：ZCode 时间戳 = 12px / 前景 30%（text-ui-sm text-foreground-subtlest）；
   DSH 现为 13px/12px、50%——统一到 12px/30%。 */
[data-conversation-scroll] [class*="_column"] [class*="_timeStart"],
[data-conversation-scroll] [class*="_column"] [class*="_timeEnd"]{
  font-size:var(--dsw-font-size-sm,12px);
  color:var(--dsw-alias-label-dimmed,rgba(212,212,212,.3));
}
[data-conversation-scroll] [class*="_column"] .cm-note summary,
[data-conversation-scroll] [class*="_column"] [class*="retryRow"] summary{
  color:var(--dsw-alias-label-dimmed,rgba(212,212,212,.3));
}

/* ⑥ 工具行弱化（2026-10-28 实测对照）：
   ZCode「已运行命令 / 思考 · 持续了 N 秒」= 14px / lh21 / 前景 30% / 字重 500；
   DSH 现为 14px / 50% / 400 —— 偏亮偏细，读起来像正文的碎片。
   用宿主自带的稳定锚点 data-process-activity（按钮上，非哈希类名）。 */
[data-conversation-scroll] [data-process-activity]{
  color:var(--dsw-alias-label-dimmed,rgba(212,212,212,.3));
  font-weight:500;
}
/* 内层 label 自带 50% 声明，需显式继承外层 30%。 */
[data-conversation-scroll] [data-process-activity] *{color:inherit}

/* ── ⑦ 表格 / 引用块 / 图片（2026-10-28，双端实测 + ZCode 自带 CSS 原文）──
   ZCode 表格（9224 活体，浅色）：table 14px/24.5；th、td 都是 px-3 py-2 = 8px 12px，
   各自带 border-b（1px --color-border）；th 用 foreground-subtlest(40% 浅/30% 深)+400 字重，
   td 用全文前景。DSH 现状：13px/22、padding 10px 16px 10px 0（左侧无留白）、0 边框、表头与正文同色
   —— 于是表格和正文糊成一片，也没有横向引导。
   ZCode 引用块取自其自带 prose CSS 原文：
     border-inline-start-width:.25rem（4px）、padding-inline-start:1em（14px）、
     margin-block 1.6em（22px）、font-style:italic、font-weight:500，边框色 = 10% 前景。
   ZCode 正文插图（2026-11-01 编译 JS 更正：触发器 my-4 w-fit max-w-1/2 rounded-xl；
   img = h-auto max-h-90(360px) max-w-full rounded-xl border border-border bg-background
   object-cover，无阴影。旧记录「object-contain + shadow-2xl」是把 ImagePreviewDialog
   灯箱里 video/img 的类串误记成了正文插图——灯箱原文 rounded-xl border bg-background
   shadow-2xl 属预览弹层。附件缩略图沿用 rounded-xl + 1px 边，阴影永远不加。 */
[data-conversation-scroll] [class*="_column"] table{
  border-collapse:separate;
  border-spacing:0;
  /* 2026-11-01 B7 暗色活体（9224 GLM 会话，暗色）：ZCode 表格外层有卡片框
     relative w-full overflow-hidden rounded-xl border border-border（radius 12px、
     1px --color-border、透明底、th 非 sticky 变体）。DSH 无包装层，框直接画在
     table 元素上；已知偏差：DSH 框随内容横滚（ZCode 框固定、内容在内滚动）——
     CSS 无法新增包装层，如需完全一致要 JS 包裹，先登记不强攻。 */
  border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.1));
  border-radius:var(--dsw-radius-xl);
  overflow:hidden;
  font-size:var(--dsh-content-font-size,14px);
  line-height:calc(24.5px + var(--dsh-content-font-delta,0px));
}
[data-conversation-scroll] [class*="_column"] th,
[data-conversation-scroll] [class*="_column"] td{
  padding:8px 12px;
  border:0;
  border-bottom:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.1));
  /* night2 surface-10 M3：单元格宽约束对齐 ZCode qNt/JNt（min-w-16=64px / max-w-md=448px /
     whitespace-normal / break-words）——长内容列收进 448px 折行，不再把表撑成横滚。 */
  min-width:64px;
  max-width:448px;
  white-space:normal;
  overflow-wrap:break-word;
  font-size:var(--dsh-content-font-size,14px);
  line-height:calc(24.5px + var(--dsh-content-font-delta,0px));
  vertical-align:top;
}
[data-conversation-scroll] [class*="_column"] th{
  font-weight:400;
  color:var(--dsw-alias-label-dimmed,rgba(212,212,212,.3));
  /* night2 surface-10 M3：ZCode qNt 带 text-left（th 的 UA 默认是 center）。 */
  text-align:left;
}
[data-conversation-scroll] [class*="_column"] td{color:var(--dsw-alias-label-primary)}
/* night2 surface-10 M1/M2：行悬停与末行去底线对齐 ZCode KNt
   （transition-colors + hover:bg-hover/20 + last:[&>td]:border-b-0）。
   悬停色走 --dcu-table-row-hover（主题层令牌，见 zcode-theme.ts 追加块：亮 rgba(229,229,229,.2) /
   暗 白 2%）；过渡走 feedback 档（= ZCode transition-colors 默认 150ms/.4,0,.2,1）。
   末行去底线后由 ⑦ 的表格外框承担封底，消除 separate 折叠下的双线。 */
[data-conversation-scroll] [class*="_column"] tr{
  transition:background-color var(--dcu-motion-feedback-duration) var(--dcu-motion-feedback-ease);
}
[data-conversation-scroll] [class*="_column"] tr:hover{background:var(--dcu-table-row-hover,transparent)}
[data-conversation-scroll] [class*="_column"] tr:last-child td{border-bottom:0}
[data-conversation-scroll] [class*="_column"] blockquote{
  /* 1.6em 是 ZCode 自带 prose CSS 的原值（14px 下 = 22.4px）；写 em 而非 px，
     既忠于原式又随字号缩放，不占 4px 标度的字面量额度。 */
  margin:1.6em 0;
  padding:0 0 0 14px;
  border:0;
  border-left:4px solid var(--dsw-alias-border-l2,rgba(255,255,255,.1));
  font-style:italic;
  font-weight:500;
}
[data-conversation-scroll] [class*="_column"] [class*="attachmentRow"] img{
  border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.1));
  border-radius:var(--dsw-radius-xl);
}

/* ── ⑧ 正文区排版元素（2026-11-01，9224 活体 + message.tsx/markdown-list.tsx 源码；当晚深审修正）──
   与 03n 轮（e4a8bce，标题全套/列表基础/li 内 p/marker 已落）互补，本段只补四项：
   p 段后 16px（ZCode mb-4 活体）——作用域收窄到 markdown 宿主（块名片段，见本段末尾的 0.3 改写说明）：
   深审实测 ⑧ 全列生效时 cm-note（DSH 自有面，无 ZCode 对应物）内 18 个 p 被误伤，收窄后 245/245 正文全覆盖；
   ol 纠偏为 list-inside + pl-0（03n 误写 20px/outside；ZCode 源码注释「两位编号防左截断」）；
   strong 500（ZCode 强调=medium 非 bold，message.tsx font-medium；DSH 宿主 600 偏重）；
   hr my-6(24/24) + 1px border-border（活体实锤，推翻 ⑤ 旧结论，⑤ 规则已删）。
   链接【不落任何规则】：深审证伪了「ZCode 链接=白+下划线」——prose 变量对正文永不生效（正文无裸 a，
   外链是 button/span，message.tsx messageLinkClassName = icon-blue + no-underline + hover 才 dotted）。
   DSH 链接蓝色 rgb(64,153,255) 与 ZCode icon-blue 同为蓝（F6 保留品牌色的延伸），静态无下划线两边一致；
   hover 态两边均未活体采样，登记待采。marker 规则 03n 已有同值，不重复落。
   另：宿主有首元素顶距归零的最高优先级规则（_markdown_ 容器 > :first-child → margin-top:0），
   与 Tailwind prose first-child 语义一致，不是对 03n 标题规则的压制，不要「修」它。
   2026-12-15（DSH 0.3）：staticLinked 库的 CSS Modules 类名从「下划线+local+下划线+hash」变成
   「hash+下划线+local」（v0.2.2-rc.2 client-module-metadata），带尾下划线的旧写法在 0.3 活体
   0 命中（宿主现在是 _8_ESW_markdown / nPIxmG_markdown）。改用无尾下划线的块名片段兼容两种格式，
   并用两条 :not() 排掉 trajectory 包里同样以 markdown 开头的非容器 local
   （markdownPreview / markdownPayload）——旧写法靠尾下划线「碰巧」把它们排除掉了，
   去掉尾下划线后必须显式排，否则工具轨迹预览里的 p 会被误改段距。
   三条规则同步加同样的 :not()，相对特异性顺序（⑧ < blockquote < blockquote p+p）保持不变。 */
[data-conversation-scroll] [class*="_column"] [class*="_markdown"]:not([class*="markdownPreview"]):not([class*="markdownPayload"]) p{margin-bottom:16px}
/* 嵌套引用块内段落（2026-11-04，ZCode lNt 逐字含 [&_p]:my-0 [&_p+p]:mt-2）：
   块内 p 上下归零、相邻 p 间 8px。特异性 (0,5,2)/(0,5,3) 同时压住 ⑧ 的 (0,5,1)
   与宿主 ._markdown_ p{margin:16px 0} 的 (0,1,1)；B8 断言锁的是 blockquote 本体块，不受影响。 */
[data-conversation-scroll] [class*="_column"] [class*="_markdown"]:not([class*="markdownPreview"]):not([class*="markdownPayload"]) blockquote p{margin:0}
[data-conversation-scroll] [class*="_column"] [class*="_markdown"]:not([class*="markdownPreview"]):not([class*="markdownPayload"]) blockquote p+p{margin-top:8px}
[data-conversation-scroll] [class*="_column"] ol{padding-left:0;list-style-position:inside}
[data-conversation-scroll] [class*="_column"] strong{font-weight:500}
[data-conversation-scroll] [class*="_column"] hr{border:0;border-top:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.1));margin-top:24px;margin-bottom:24px}

/* ── G1 工具调用摘要行（2026-10-31，ZCode v3.17.1 ToolSummaryRow 源码）──────
   宿主把整行颜色压在一个 30% 前景上（9223 活体实测 .-gRAhq_root = rgba(212,212,212,.5)），
   于是「类别词」与「这次干了什么」同灰，扫读时分不出主次。ZCode 的 ToolSummaryRow 规则是：
   主文本继承默认前景，只有图标与 kindLabel 用 text-foreground-subtlest；
   主文本走 ZCode 的 text-ui-base 档（其 --ui-font-size 取 14 号）。
   行高不动（宿主在摘要文本上是 24px 行高，字号换档后仍是 24px，行高不变＝无布局位移）。

   2026-12-15（DSH 0.3）：原选择器（tool-call 行级属性 + 两个 0.2.x 哈希类名）在 0.3 活体
   三个条件全部 0 命中——① 两个哈希类名都随构建换了；② tool-call 不再是 data-chat-flow-kind 的
   取值（0.3 活体只有 user / turn-process / context / assistant-step / turn-tail，工具调用挂在
   turn-process 里）。宿主 0.3 的工具行结构（dsh-client-ui-tool 的 ToolRow）改为：根元素带公开属性
   data-tool / data-variant / data-state，摘要文本本身就是 <hash>_summary（不再有嵌套 _text 子元素）。
   因此改用「公开属性 + 块名」重写，并用 :not() 排掉同模块的 _summarySuffix
   （后缀是次要信息，ZCode 口径下应保持弱一档）。
   ⚠ 本条尚未在含工具调用的会话上做活体复核（当前活体会话无工具调用，data-tool 计数为 0），
   复核前按「结构对、像素未验」登记。 */
[data-tool] [class*="_summary"]:not([class*="_summarySuffix"]){
  color:var(--dsw-alias-label-primary);
  font-size:var(--dsw-font-size-base);
}

/* ── TC4/G4 工具卡展开体 + 推理块竖线（2026-11-02 夜跑批次 7，DSH 静默窗）──
   TC4 真值链：ZCode ToolCallBody.tsx:109 = max-h-60(240) overflow-auto rounded-xl
   border border-border bg-muted/15 px-3 py-3（编译 JS 同串 + .rounded-xl/.max-h-60
   工具类在 styles-NK68EN_n.css 均在）；DSH 展开体 = MessageItem.module.css 的
   Q2dzhW_ioCard/ioSection（历史值，asar 静态提取，展开态类名无需活体）。
   只落三处同构面；三处显式不落：
   ① 底色不落——ZCode 的 bg-muted/15 是死类（主题无 --color-muted 令牌，编译 CSS
     0 命中，实际渲染透明），照抄=替宿主制造缺陷观感；DSH 实底（码块令牌）保留，
     等上游补色后重裁。
   ② 限高不落——ioSection 150px vs ZCode max-h-60(240)/5lh(100)：改截断改变整页
     密度，TC6 先例已归用户决策域。
   ③ 字号/行高不落——DSH ioText 走 --dsh-code-font-size 用户偏好（11/16，比率 1.45），
     与 ZCode 14/20（1.43）观感一致，覆盖会破坏用户代码字号设置。 */
[data-conversation-scroll] [class*="_ioCard"]{
  border-radius:var(--dsw-radius-xl);
  border-width:1px;
  border-color:var(--dsw-alias-border-l2);
}
[data-conversation-scroll] [class*="_ioSection"]{
  padding:12px;
}
/* G4：ZCode reasoning 内容体 = ml-2(8px) + border-l 1px border-border + pl-3.5(14px)。
   ⚠️ 2026-11-05 night13 更正：此前挂的 TXqvFW_body（历史值）**挂错了节点**。
   CDP 活体实测（DSH 9223）：
     · TXqvFW（历史值）= ChatGroupSeat.module.css（工具分组）→ 30/30 个 body 全被加上 1px 左边，
       展开工具组时会多出一条假竖线
     · HiSsxa（历史值）= ReasoningRow.module.css（推理行）→ 真正的推理体，命中 0
   现改为挂 HiSsxa_thinkBody（历史值；0.3 起用块名 [class*="_thinkBody"]），且**不加 margin**：DSH 推理体自带
   padding-left:calc(22px + delta)，再加 8+14 会把缩进翻倍。
   padding-left 取 21px：21 + 1px 边 = 原有的 22px，文字左缘不动。
   另补 R2：ZCode 展开体 max-h-60(240px) + 内部滚动；DSH 原来是 max-height:none
   （实测展开高 2834px，整页被顶长）。 */
[data-conversation-scroll] [class*="_thinkBody"]{
  border-left:1px solid var(--dsw-alias-border-l2);
  /* 2026-11-05 二次更正（9224 活体取证 HiSsxa_thinkBody（历史值）的真实定义）：
     DSH 原文 padding:4px 0 4px calc(22px + var(--dsh-content-font-delta,0px))
     —— 写死 21px 会吃掉那个 delta，用户调字号时缩进不跟随。
     改为「22px + delta − 1px 边」＝与原来文字左缘完全一致，且跟随字号缩放。 */
  padding-left:calc(21px + var(--dsh-content-font-delta,0px));
  max-height:240px;
  overflow-y:auto;
}

/* 工具审批卡对齐（2026-11-08 活体实测挂载）：宿主 css-module [class*="_card"]，触发条件 =
   danger-full-access 类操作（写家目录/读敏感路径），常用目录读不弹。实测现状：radius 12 /
   外层 pad 0 / 阴影已是 lv2 形态 / 橙色警示边框（宿主语义，保留不动）。
   night13 1.3 项裁决目标：圆角 16（ZCode 弹层家族 rounded-2xl = --dsw-radius-2xl）、
   阴影 xs 档（= --dsw-shadow-lv1）、内边距统一 12。特异性 (0,2,0) 压宿主 (0,1,0)。
   2026-12-27：作用域从 html 收到会话滚动区。审批卡与输入卡（[data-composer-card]）都在
   [data-conversation-scroll] 之内；此前全文档命中任何类名含 _card 的元素（第三方分区的
   _cardHeader / _cardTitle 之类也会被加上 12px 内边距和阴影）。 */
[data-conversation-scroll] [class*="_card"]{border-radius:var(--dsw-radius-2xl);box-shadow:var(--dsw-shadow-lv1);padding:12px}
`

const STYLE_ID = 'dcu-conversation-layout'

/** 安装会话区布局样式；返回卸载函数。幂等（同 id 只保留一份）。 */
export function installConversationLayout(): () => void {
  if (typeof document === 'undefined') return () => {}
  return installOwnedStyle(document, { id: STYLE_ID }, CONVERSATION_LAYOUT_STYLE)
}
