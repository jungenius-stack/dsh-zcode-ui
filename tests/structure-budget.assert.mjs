#!/usr/bin/env node
/**
 * 结构债棘轮。
 *
 * 背景：`docs/KNOWN-ISSUES.md` 早在评审阶段就登记过这笔债（「约 690 行的函数；!important 40 处」），
 * 但登记之后没有任何检查会去更新它——2026-10-18 实测已是 1135 行文件 / 741 行函数 / 48 处。数字写下
 * 来的那一刻是对的，之后没有任何机制让它跟上，而它比不记更危险，因为它会让人以为有人管。
 *
 * 判据是**双向**的：涨了报红（防止债务无声扩大），降了也报红（防止预算虚高成无限额度）——
 * 与 `tests/design-system.assert.ts` 的圆角棘轮同一形态。
 *
 * 实测值一律取自 `scripts/baseline.mjs` 的 `computeBaseline()`，本文件不重复实现统计逻辑：
 * 两份实现迟早会分叉，而分叉后的断言会比没有断言更糟。
 */

import { computeBaseline } from '../scripts/baseline.mjs'

/**
 * 预算。下调是进展，上调必须走一次显式编辑并在这里留下理由——
 * 「改一行数字就绿了」与「没有人改」之间的差别，就是这道门存在的全部意义。
 */
const BUDGET = {
  /* 2026-11-08 +5（1136 → 1141）：CodexWorkspaceBrowser.tsx 两段登记注释——
     ① night16 G12 勘误（旧注释 46/56 为化石绝对值，活体实测 34→44）；
     ② flat/top 8px 行首变体「运行时未触发非死代码」登记（三断言+布局检查在用，不删）。
     纯注释行，零逻辑变更；注释即账——防止第四次被化石账本误导。 */
  /* 2026-12-08 +10（1140 → 1150）：CodexWorkspaceBrowser.tsx 的「显示更多」行补
     role="treeitem" + 登记注释。原因：axe 活体报 critical aria-required-children
     （group 里出现无 role 的 button，经 presentation 包裹层穿透成 group 直接子级）。
     CDP 对照实验：加 treeitem 后 aria-required-children / aria-required-parent /
     aria-allowed-role 三条规则全部归零（活体 3 处命中 → 0）。
     注释记录实验结论与「aria-level 交给 assignLevels，不手写」的理由，
     防止下一个人把它当普通按钮改回去。纯注释 + 一个属性，零逻辑分支。 */
  largestClientFileLines: 1150,
  /* 2026-10-26 +2（48 → 50）：
     CodexSidebar.tsx 的 `html[data-dcu-codex-sidebar-initialized] [data-...]{background-color:...!important}`
     用于切断侧栏开合动画期间的壁纸穿透链。实测去掉后 computed 立刻回到 rgba(0,0,0,0)，
     右侧「透明背景」问题复发；宿主对 frame 有更高优先级的底色规则，普通声明压不动。
     只覆盖 background-color，不碰 backdrop-filter / background-image，原生毛玻璃不受影响。 */
  /* 2026-10-26 +2（50 → 52）：
     CodexSidebar.tsx 的浮层改为 ZCode 口径（320px / 左偏 56 / 顶对齐，CDP 实测三条刻度）。
     `top` 必须 !important —— 宿主用 JS 内联写 top（--turn-preview-center 驱动），普通声明压不过内联。
     `left`/`right` 同理是宿主定位属性，夹具实测去掉后 left 立刻回落到 -310。
     其余属性（width/max-width/translate）已用 0,2,2 特异性覆盖，不再占用 !important。 */
  /* 2026-10-27 +2（52 → 54）：
     G11 自绘接管需要 `html:has([data-dcu-official-turn-empty]) .dcu-turn-navigator{display:block!important}`。
     实测不加 !important 会被原有「supported=true 就 display:none」那条压住
     （导航 display 仍是 none、宽高 0、点击打空）。这是**接管态必须赢过隐藏态**的
     语义要求，属于有理由的强制优先级，不是随手加的。 */
  /* 2026-10-27 +1（54 → 55），另 +3 为历史未同步的增量（详见下）：
     本轮 P2 新增 1 处：`button.dsh-po-btn{border-radius:var(--dsw-radius-lg)!important}`。
     原因：那颗「优化」按钮（来自 @y1x1n/dsh-prompt-optimizer）的 999px 是 **JS 内联样式**
     （实测 style 属性里直接写着），内联优先级高于任何选择器，普通 CSS 压不动，
     只有 !important 能改。它挂在 [data-composer-card] 里与宿主按钮同排，不统一会很突兀。
     只此一处、只针对这一颗外来按钮。

     实测总数 58 与登记 54 之间还有 3 处差额，来源是**过去几轮改动未同步预算**（非本轮引入）：
     conversation-layout.ts 的 G11 接管规则（1）、conversation-header.ts（1）、
     virtual-skip.ts（1）。这三处当时没走预算更新，属于本门禁漏记，本轮一并补上。

     2026-10-27 +1（58 → 59）：第 28~30 轮侧栏浮层批次（CodexSidebar.tsx 8 → 18、
     conversation-layout.ts 0 → 1，净增 11）只把预算推到 58，实测 59，漏记 1 处。
     逐处核过用途：全部属于已登记三类（压宿主 JS 内联的 top/left/right 定位、
     接管态必须赢过隐藏态的 display、切宿主底色规则），无新增类别，本条补记差额。 */

    /* 2026-10-29 +1（59 → 60）：正文操作行的图标色统一。
    这一排里 dsh-session-kit 的三个钮（重新生成 / 蒸馏 / 删除）带内联 color
    var(--dsw-alias-label-tertiary)（50%），宿主自己的钮是 100% —— 浅色下前者发灰、
    后者纯黑，肉眼读成「图标粗细不一致」。内联优先级只能用重要级覆盖压过，
    且只此一条、只作用于操作行按钮颜色。无更轻的合法手段（这些按钮不归插件所有）。 */

    /* 2026-11-07 +1（60 → 61）：cost-meter 页脚横向滚动条关掉（CodexSidebar.tsx）。
    第三方插件 dsh-cost-meter 的 cm-footer-stack 被倒计时 chip 撑出横向溢出（用户所见
    可拖动灰条，裁决移除），其样式表注入顺序在皮肤之后，普通同优先级声明被压回 auto
    （CDP computed 实证）——重要级是唯一能保证生效的手段。overflow-x:hidden 无信息损失
    （倒计时尾部本就被视口裁掉）。只此一条、只作用于该页脚容器。 */

    /* 2026-11-11 +1（61 → 62）：轮次索引栏的高度上界（CodexSidebar.tsx）。
    四修后定案：居中改用 ZCode 的口径（top = (视口 − slot顶)/2，不占重要级），
    只留 max-height 一条需要压过宿主 .JXrxFq_frame 的 min(…, 420px)。
    原 +3 里的 overflow-y 与 top:clamp 都已撤销（overflow 会裁掉 hover 预览框，
    实测预览右缘 645 vs nav 右缘 305 被完全裁掉；clamp 随参照物换成 ZCode 口径不再需要）。
    宿主 .JXrxFq_frame 自带 max-height:min(max(0px, railBand-64px), 420px)，普通单类
    选择器但位置靠后且带 contain:layout，实测普通声明压不住（CDP computed 仍是 420px）。
    盒子被截到 420px 而 overflow:visible 时，内容溢到盒外、居中按被截高度算，
    这正是用户报「各会话位置不一样」的根因。只覆盖 max-height 一条即可解掉。 */

    /* 2026-12-10 +2（62 → 64）：操作行高频闪现的真因修复（conversation-layout.ts）。
    宿主把行内按钮的 tooltip 渲染成操作行的**子元素**，并用内联 `position:relative`
    参与 flex 布局（写在内联 style 上，普通声明压不过内联）。后果是插入 tooltip 时
    把右对齐的整排撑宽 140px、按钮被推离光标、tooltip 再消失，形成 ~12Hz 自激振荡
    （活体实测：1.25 秒内 25 次 pointerenter / 52 次 pointerleave）。
    改成 `position:fixed` 后回到它本该在的定位体系（自带的 left/top 本就是 client 坐标）。
    两条规则各自对应一个操作行类名（ppByMG_actions / d1vkyW_actions），所以 +2 不是重复记账。
    活体实测：行宽恒定 204、删除钮右缘恒定 1188（零位移）、90 帧 opacity 最低 1.00，
    tooltip 仍在按钮正下方（dxFromBtn 0 / dyFromBtn 36）。
    这是本文件第二处颜色之外的强制覆盖，理由同第一处：宿主内联声明没有更轻的合法手段。 */
  importantOccurrences: 64,
  todoMarkers: 0,
}

const live = computeBaseline().structure

const failures = []
const ratchets = []

function check(key, label, hint) {
  const current = live[key]
  const budget = BUDGET[key]
  if (current === undefined) {
    failures.push(`${label}：computeBaseline() 没有产出 ${key}——统计口径已失效，不是「没问题」`)
    return
  }
  if (current > budget) {
    failures.push(`${label}：实测 ${current}，预算 ${budget}（超出 ${current - budget}）${hint ? `\n    ${hint}` : ''}`)
    return
  }
  if (current < budget) {
    ratchets.push(`${label}：实测 ${current}，预算 ${budget}——已下降，请把 BUDGET.${key} 下调到 ${current}`)
  }
}

check('largestClientFileLines', `${live.largestClientFile} 行数`)
check('importantOccurrences', '!important 出现次数', '皮肤层覆盖宿主确实需要它，但新增一处也要在这里登记理由。')
check('todoMarkers', 'TODO/FIXME/HACK 标记数')

if (failures.length > 0) {
  console.error('✗ structure-budget: 结构债超出预算')
  for (const line of failures) console.error(`  ${line}`)
  process.exit(1)
}

if (ratchets.length > 0) {
  console.error('✗ structure-budget: 债务已下降，但预算没跟上（否则预算会虚高成无限额度）')
  for (const line of ratchets) console.error(`  ${line}`)
  console.error('  改 BUDGET 后重跑：node --import tsx tests/structure-budget.assert.mjs')
  process.exit(1)
}

console.log(
  `✓ structure-budget: ${live.largestClientFileLines} 行 / ${live.importantOccurrences} 处 !important / ${live.todoMarkers} 个标记，均在预算内`,
)
