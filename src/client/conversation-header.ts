import { restoreOfficialUserBubbles } from './conversation-bubbles.ts'
import { acquireOwnedController } from './owned-controller.ts'
import { installOwnedStyle } from './owned-style.ts'
import { DomSnapshotBook, type DomNodeSnapshot } from './dom-snapshot.ts'

export const CONVERSATION_HEADER_STYLE_ID = 'dcu-conversation-header-style'
const RESOURCE_KEY = 'dsh-zcode-ui/conversation-header'
export const HEADER_PROJECT_TIP_EVENT = 'dcu-header-project-tip'
export const HEADER_SESSION_MENU_EVENT = 'dcu-header-session-menu'

// 宿主 header 的结构是 header > titleRow > titleCluster > [crumbs, headerActions] + headerUtilities，
// 页签（role=tablist）是 header 的直接子节点。这里只用 display:contents 把标题行摊平、
// 再用 order 重排为 [面包屑][操作区][页签][扩展区]，绝不物理搬移 React 管理的节点，
// 否则宿主重渲染时会因节点父级脱钩抛 NotFoundError 导致整个界面白屏。
// crumbs 不能 flex:1：标题会吃掉中间空间，把官方 header.actions（标准模式 / Agent Team）
// 一起顶到最右侧。操作区必须紧贴标题；页签用 margin-left:auto 靠右，扩展区跟在页签后面。
// 顶栏也不能 wrap：换行按 flex-basis 的内容宽度判定，收缩发生在换行之后，crumbs 改成
// flex:0 1 auto 后长标题会让 order 最大的右栏入口掉到第二行左侧。nowrap 让宽度不足时
// 只收缩 crumbs（min-width:0）。标题截断依赖宿主 .crumbs{overflow:hidden} 和
// .crumb{text-overflow:ellipsis}，插件不重复写 overflow。控件带恒为 34px 单行。
export const CONVERSATION_HEADER_STYLE = `
/* HD2（2026-10-27 顶栏对齐 03e）：左右内边距归一为 24px。
   宿主原本是 padding:10px 28px 0 20px（左 20 / 右 28，不对称，疑为侧栏适配残留）。
   实测页签距右边界 266px —— 28px 并不贴合任何元素，纯粹是宿主的非对称习惯。
   注入试验：对称 24px 后页签右距 266→262，无布局冲突、无水平溢出。 */
/* HD1 高度补偿：border-box 下加 1px 边框会把总高顶到 49，内容区整体下移 1px（实测 scrollTop 48→49）。
   ZCode 的 48 是含边框的总高，故 min-height 减 1 补偿，恢复总高 48。 */
header:has([data-dcu-inline-tabs]){box-sizing:border-box;display:flex;flex-wrap:nowrap;align-items:center;gap:var(--dcu-space-2);min-height:calc(var(--dcu-header-height,48px) - 1px);padding-top:calc((var(--dcu-header-height,48px) - 28px - 1px)/2);padding-bottom:calc((var(--dcu-header-height,48px) - 28px - 1px)/2);padding-left:24px;padding-right:24px;border-bottom:1px solid rgba(13,13,13,.05)}
/* 1.1.37：没有内联页签但存在面包屑的旧版宿主，同样按 34px 控件带重排（紧凑顶栏覆盖面）。 */
header:not(:has([data-dcu-inline-tabs])):has([class*="crumbCurrent"]){box-sizing:border-box;display:flex;flex-wrap:nowrap;align-items:center;gap:var(--dcu-space-2);min-height:calc(var(--dcu-header-height,48px) - 1px);padding-top:calc((var(--dcu-header-height,48px) - 28px - 1px)/2);padding-bottom:calc((var(--dcu-header-height,48px) - 28px - 1px)/2);padding-left:24px;padding-right:24px;border-bottom:1px solid rgba(13,13,13,.05)}
/* HD1：--dcu-header-border 只在 .dcu-root 作用域内定义，header 不在其内、变量解析为空，
   整条 border 会被丢弃（与 composer 那次同一个坑）。改为在本作用域直接给值：
   默认（浅色）黑 5%，深色分支白 5%。 */
body[data-ds-dark-theme] header:has([data-dcu-inline-tabs]),
body[data-ds-dark-theme] header:not(:has([data-dcu-inline-tabs])):has([class*="crumbCurrent"]){border-bottom:1px solid rgba(255,255,255,.05)}
html.theme-zai-dark header:has([data-dcu-inline-tabs]),
html.theme-zai-dark header:not(:has([data-dcu-inline-tabs])):has([class*="crumbCurrent"]){border-bottom:1px solid rgba(255,255,255,.05)}
header:has([data-dcu-inline-tabs]):after{display:none;content:none}
header:not(:has([data-dcu-inline-tabs])):has([class*="crumbCurrent"]):after{display:none;content:none}
header:has([data-dcu-inline-tabs]) [class*="titleRow"],header:not(:has([data-dcu-inline-tabs])):has([class*="crumbCurrent"]) [class*="titleRow"],header:has([data-dcu-inline-tabs]) [class*="titleCluster"],header:not(:has([data-dcu-inline-tabs])):has([class*="crumbCurrent"]) [class*="titleCluster"]{display:contents}
header:has([data-dcu-inline-tabs]) [class*="crumbs"],header:not(:has([data-dcu-inline-tabs])):has([class*="crumbCurrent"]) [class*="crumbs"]{order:1;flex:0 1 auto;min-width:0}
header:has([data-dcu-inline-tabs]) [class*="headerActions"],header:not(:has([data-dcu-inline-tabs])):has([class*="crumbCurrent"]) [class*="headerActions"]{order:2;flex:none}
/* 旧版宿主没有页签带（order:3）占位，动作区需要 margin-right:auto 把扩展区顶到右侧。 */
header:not(:has([data-dcu-inline-tabs])):has([class*="crumbCurrent"]) [class*="headerActions"]{margin-right:auto}
header [data-dcu-inline-tabs]{box-sizing:border-box;order:3;flex:none;display:flex;align-items:center;gap:0;margin:0 0 0 auto;padding:0;height:28px;position:relative;z-index:1;overflow:hidden;border:1px solid var(--dsw-alias-border-subtle);border-radius:var(--dsw-radius-lg);background:var(--dsw-alias-background-secondary)}
/* 2026-12-15（0.3 适配）：宿主 0.3 在页签外层多了一层 kiGsTW_tabs 包裹，带 margin-top:10px；
   插件标记 [data-dcu-inline-tabs] 落在内层 kiGsTW_viewTabs 上，外层 margin 把顶栏从 48 撑到 58。
   只命中「包住插件页签的那一层」，不改其它 _tabs 模块。 */
header[class*="_header"] [class*="_tabs"]:has([data-dcu-inline-tabs]){margin-top:0}
header:has([data-dcu-inline-tabs]) [class*="headerUtilities"]{order:4;flex:none}
header:not(:has([data-dcu-inline-tabs])):has([class*="crumbCurrent"]) [class*="headerUtilities"]{order:4;flex:none}
/* 新版角落插槽被 display:contents 摊平后，需要独立排序并撤销嵌套布局的边距补偿。 */
header:has([data-dcu-inline-tabs]) [data-conversation-header-corner],header:not(:has([data-dcu-inline-tabs])):has([class*="crumbCurrent"]) [data-conversation-header-corner]{order:5;flex:none;margin-left:0;margin-right:0}
header [data-dcu-tab-slider]{position:absolute;left:0;top:0;height:26px;border-radius:var(--dsw-radius-md);background:color-mix(in srgb,var(--dsw-alias-button-info-fill) 18%,transparent);pointer-events:none;z-index:0;opacity:0;transform:translateX(0);width:0;transition:transform var(--dcu-motion-move-duration) var(--dcu-motion-move-ease),width var(--dcu-motion-move-duration) var(--dcu-motion-move-ease),opacity var(--dcu-motion-move-duration) var(--dcu-motion-move-ease)}
/* 顶栏统一使用 34px 控件带：与宿主扩展常用的 top:3px + 28px 图标按钮同心。
   better-sidebar 0.18.0 收起时会把开关组改到 14px（按官方 padding-top:12px 算），
   这里只在紧凑顶栏存在时扣回 3px，不搬 DOM、不跟展开/收起跳动。 */
body[data-dsh-sidebar-collapsed]:has([data-dcu-inline-tabs]) [data-dsh-toggle-cluster]{top:calc(3px + env(safe-area-inset-top))}
body[data-dsh-sidebar-collapsed][data-dsh-title-bar-compat]:has([data-dcu-inline-tabs]) [data-dsh-toggle-cluster]{top:calc(var(--dsh-title-bar-strip, 40px) + 3px)}
/* 2026-12-15（0.3 适配）：宿主 0.3 的 kiGsTW_tab 类带 min-height:35px（命中区扩展），
   优先级高于本条的 height:26px，实测页签被撑到 35px、顶栏总高 58px。补 min-height:0 收回 26px。 */
header [data-dcu-inline-tabs] [role=tab]{box-sizing:border-box;position:relative;z-index:1;height:26px;min-height:0;padding:3px var(--dcu-space-2);margin:0;line-height:20px;color:var(--dsw-alias-label-tertiary);border:0;box-shadow:none;background:transparent;font-size:var(--dsw-font-size-caption);white-space:nowrap}
header [data-dcu-inline-tabs] [role=tab][aria-selected=true],header [data-dcu-inline-tabs] [role=tab][data-state=active]{color:var(--dsw-alias-button-info-fill);font-weight:500}
header [data-dcu-inline-tabs] [role=tab]+[role=tab]{border-left:1px solid var(--dsw-alias-border-subtle)}
header [data-dcu-inline-tabs] [role=tab]:after,header [data-dcu-inline-tabs] [role=tab]:before{display:none!important;content:none!important;background:transparent!important;height:0!important}
header [data-dcu-inline-tabs] [role=tab]:focus-visible{outline:2px solid var(--dsw-focus-ring-color,var(--dcu-focus));outline-offset:-2px}
header [data-dcu-title-folder],header [data-dcu-title-more]{appearance:none;border:0;background:transparent;color:var(--dsw-alias-label-tertiary,currentColor);display:inline-grid;place-items:center;padding:0;cursor:pointer;border-radius:var(--dsw-radius-lg)}
header [data-dcu-title-folder]{width:28px;height:28px;flex:none}
header [data-dcu-title-more]{width:28px;height:28px;flex:none}
header [data-dcu-title-folder]:hover,header [data-dcu-title-more]:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(255,255,255,.1));color:var(--dsw-alias-label-primary,currentColor)}
header [data-dcu-title-folder] svg,header [data-dcu-title-more] svg{display:block}
/* HD3（2026-10-27 顶栏对齐 03e）：页签字号/字重对齐 ZCode 标题口径。
   ZCode 顶栏标题实测 14px / font-weight 600；DSH 页签原为 13px / 500。
   只调字号与字重，不动高度（26px）与内边距 —— 那是宿主结构，见 HD5 单独处理。 */
/* 特异性必须高于插件自身已有的 header [data-dcu-inline-tabs] [role="tab"]（0,2,1），
   否则虽然排在后面也压不过去（实测第一版只写旧哈希类 ST7X_W_tab 完全无效——历史值，0.3 起该哈希族已消失）。 */
/* ZCode 顶栏标题 14px/600。字号必须走令牌（--dsw-font-size-base = 14px），
   字面值会被 design-system 断言拦截。
   2026-12-15（0.3 适配）：宿主页签类从 ST7X_W_tab 换成 kiGsTW_tab / nOwKkW_tab，
   按块名 _tab 锚定；仍在 [data-dcu-inline-tabs] [role="tab"] 作用域内，只命中页签按钮。 */
header [data-dcu-inline-tabs] [role="tab"][class*="_tab"]{font-size:var(--dsw-font-size-base);font-weight:600}
/* HD5（2026-10-27 顶栏对齐 03e）：顶栏内的图标按钮从 16×20 / 20×20 统一到 28×28 + 圆角 8px。
   ZCode 实测顶栏按钮默认 28×28 / radius 8px（唯一例外是「打开方式」触发器 20×28 无圆角）。
   ⚠ 这是本轮风险最高的一项：放大后整排按钮变宽，可能挤压标题。已在 1280 与窄窗口各截图复核。
   限定在 header 内，不波及页签与内容区。 */
/* ⚠ 选择器修正（2026-10-27）：ST7X_W_header 本身就是 <header>（历史值；0.3 起
   header 的类名是 kiGsTW_header，改用块名 header[class*="_header"]），
   第一版写成 header 空格 ST7X_W_header button（即 header 的后代里的 ST7X_W_header），
   永远匹配不到，实测按钮仍是 16×20/4px。改为直接命中 header 内的 button，
   并用 :not([role="tab"]) 排除页签、用 _header 块名限定在顶栏自己的按钮上。 */
/* 2026-10-27 回滚：第一版作用于 header 内所有 button，实测把顶栏从 48 撑到 55px
   （内容高 0、padding 按 28px 基准算，按钮放大后公式失配），
   并连带使页签规则失效（tabFs 14→13）。改为只作用于**可见**且非页签的图标按钮，
   并用 overflow 限制不影响高度。 */
/* HD5（2026-10-27 顶栏对齐 03e）：图标按钮从小尺寸统一到 28×28 + 圆角 8px。

   ⚠ 踩过的两次坑，都写在这里避免重犯：
   1) 第一版用 header button 一刀切 → 把 headerUtilities 内部按钮全放大，
      实测顶栏 48→55px、HD3 页签规则连带失效。
   2) 第二版按「子节点只有 svg」判定 → 「访达」是 IMG、「更多打开方式」无子节点，两者被漏掉。
      另外把文字按钮（「会话管理」88×28）强制成方形会**竖排折行**
      （实测截图里变成「会话管 理」两行）。

   最终策略：按结构分三条，各管一类，都不碰文字按钮。
     A. crumbSeg 内按钮（面包屑图标）
     B. headerUtilities 内**含 svg** 的按钮（纯图标，天然排除文字按钮）
     C. 两个非 svg 的特殊按钮「访达」「更多打开方式」，按 aria 精确命中
   headerUtilities 容器固定 28px 高，放大其子按钮不会改变容器高度（已实测）。 */
/* 2026-12-15（0.3 适配，P1-1）：三条结构化规则按块名重写。
   0.3 活体：旧哈希族 ST7X_W 命中 0；header = kiGsTW_header，面包屑容器块名从
   crumbSeg 变为 crumbs（kiGsTW_crumbs），工具区块名 _headerUtilities 不变。 */
header[class*="_header"] [class*="_crumbs"] button:not([role="tab"]),
/* ⚠ :has(svg) 是**后代**匹配 —— 「会话管理」内部 SPAN 里也有 svg，会被误命中后压成 28 宽折行。
   必须用「直接子节点只有 svg」：:has(> svg):not(:has(> :not(svg)))。
   实测该写法对图标按钮=true，对「会话管理」(kids=SPAN、内含 svg)=false。 */
header[class*="_header"] [class*="_headerUtilities"] button:not([role="tab"]):has(> svg):not(:has(> :not(svg))),
/* 「访达」「更多打开方式」两颗特殊按钮只能按 aria 命中（见 night-audit-batch-12 的 HD5）。
   2026-12-27：标签来自宿主语言表的 app.finder / path.more——英文界面是 Finder /
   More ways to open（Windows：File Explorer，Linux：Files），只认中文时英文界面这两颗静默不命中。 */
header[class*="_header"] button[aria-label*="访达"],
header[class*="_header"] button[aria-label*="打开方式"],
header[class*="_header"] button[aria-label*="Finder"],
header[class*="_header"] button[aria-label*="File Explorer"],
header[class*="_header"] button[aria-label*="Files"],
header[class*="_header"] button[aria-label*="ways to open"]{
  box-sizing:border-box;
  display:inline-flex;align-items:center;justify-content:center;
  width:28px;height:28px;min-width:28px;min-height:28px;
  padding:0;
  border-radius:var(--dsw-radius-lg);
}
/* 2026-12-07（4.5 活体对比）：排除轮次刻度按钮。
   本规则特异性 (0,3,2) 一直压过 TurnNavigator 的 .dcu-turn-link（0,1,0），
   把轮次刻度圆角从 ZCode 实测的 4px 顶成 8px（radius-lg）。
   证据：golden/captures/4.1.2/turn-navigator-default-light-1280.json 的 turn-item
   圆角 4px；DSH 同元素实测 8px，且逐条扫描确认命中本规则。
   刻度是纯图形控件（空文本 button 加伪元素画线），不属顶栏按钮的圆角语义。
   注意：本文件是模板字符串，注释里不得出现反引号。 */
header[class*="_header"] button:not([role="tab"]):not(.dcu-turn-link){border-radius:var(--dsw-radius-lg)}

`

const FOLDER_SVG = '<svg viewBox="0 0 16 16" width="16" height="16" fill="none" aria-hidden="true"><path fill="currentColor" transform="translate(1.5 2.429)" d="M5.05582 0.518756L4.50669 0.86654L5.05582 0.518756ZM13 9.4837L13.65 9.4837L13.65 3.53962L13 3.53962L12.35 3.53962L12.35 9.4837L13 9.4837ZM11.3264 1.86603L11.3264 1.21603L6.52313 1.21603L6.52313 1.86603L6.52313 2.51603L11.3264 2.51603L11.3264 1.86603ZM5.58054 1.34727L6.12968 0.999489L5.60495 0.170972L5.05582 0.518756L4.50669 0.86654L5.03141 1.69506L5.58054 1.34727ZM4.11323 1.23058e-13L4.11323 -0.65L1.67359 -0.65L1.67359 5.00699e-14L1.67359 0.65L4.11323 0.65L4.11323 1.23058e-13ZM0 1.67359L-0.65 1.67359L-0.65 9.4837L0 9.4837L0.65 9.4837L0.65 1.67359L0 1.67359ZM11.3264 11.1573L11.3264 10.5073L1.67359 10.5073L1.67359 11.1573L1.67359 11.8073L11.3264 11.8073L11.3264 11.1573ZM0 9.4837L-0.65 9.4837C-0.65 10.767 0.390308 11.8073 1.67359 11.8073L1.67359 11.1573L1.67359 10.5073C1.10828 10.5073 0.65 10.049 0.65 9.4837L0 9.4837ZM1.67359 5.00699e-14L1.67359 -0.65C0.390307 -0.65 -0.65 0.390309 -0.65 1.67359L0 1.67359L0.65 1.67359C0.65 1.10828 1.10828 0.65 1.67359 0.65L1.67359 5.00699e-14ZM5.05582 0.518756L5.60495 0.170972C5.28121 -0.340193 4.71829 -0.65 4.11323 -0.65L4.11323 1.23058e-13L4.11323 0.65C4.27282 0.65 4.4213 0.731715 4.50669 0.86654L5.05582 0.518756ZM6.52313 1.86603L6.52313 1.21603C6.36354 1.21603 6.21507 1.13431 6.12968 0.999489L5.58054 1.34727L5.03141 1.69506C5.35515 2.20622 5.91808 2.51603 6.52313 2.51603L6.52313 1.86603ZM13 3.53962L13.65 3.53962C13.65 2.25634 12.6097 1.21603 11.3264 1.21603L11.3264 1.86603L11.3264 2.51603C11.8917 2.51603 12.35 2.97431 12.35 3.53962L13 3.53962ZM13 9.4837L12.35 9.4837C12.35 10.049 11.8917 10.5073 11.3264 10.5073L11.3264 11.1573L11.3264 11.8073C12.6097 11.8073 13.65 10.767 13.65 9.4837L13 9.4837Z"/></svg>'
const MORE_SVG = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><circle cx="4" cy="8" r="1.15" fill="currentColor"/><circle cx="8" cy="8" r="1.15" fill="currentColor"/><circle cx="12" cy="8" r="1.15" fill="currentColor"/></svg>'

export function findConversationTablist(root: ParentNode): HTMLElement | undefined {
  if ('matches' in root && typeof root.matches === 'function' && root.matches('[role=tablist]')) {
    return root as HTMLElement
  }
  return root.querySelector<HTMLElement>('header [role=tablist]') ?? undefined
}

/** 只给宿主页签打内联标记，视觉重排交给样式表；DOM 结构保持宿主原样。 */
export function placeConversationTabs(root: ParentNode): boolean {
  const tabs = findConversationTablist(root)
  if (tabs === undefined || tabs.dataset.dcuInlineTabs === '') return false
  tabs.dataset.dcuInlineTabs = ''
  return true
}

export type HeaderAnchorDetail = {
  left: number
  top: number
  getRect: () => DOMRect
  toggle?: boolean
}

function emit(name: string, target: HTMLElement, extra: Partial<HeaderAnchorDetail> = {}): void {
  const box = target.getBoundingClientRect()
  target.dispatchEvent(new CustomEvent<HeaderAnchorDetail>(name, {
    bubbles: true,
    detail: {
      left: box.right + 8,
      top: box.top,
      getRect: () => target.getBoundingClientRect(),
      ...extra,
    },
  }))
}

/** 与 user-bubble-collapse 同一判定：界面语言不是中文时给英文，读屏用户才听得到按钮名。 */
function headerButtonLabel(doc: Document, zh: string, en: string): string {
  const lang = (doc.documentElement.lang || (typeof navigator === 'undefined' ? '' : navigator.language) || 'zh').toLowerCase()
  return lang.startsWith('zh') ? zh : en
}

function buildTitleButton(doc: Document, marker: 'folder' | 'more', svg: string, event: string, extra?: Partial<HeaderAnchorDetail>, signal?: AbortSignal): HTMLButtonElement {
  const button = doc.createElement('button')
  button.type = 'button'
  /* DS4（03h 细节清扫）：这两个按钮是**插件自己渲染**的纯图标按钮，
     此前没有 aria-label —— 实测是全局可见按钮里唯一 2 个无标签项。
     按实际功能命名：folder = 打开所在的文件夹/项目；more = 更多操作菜单。
     2026-12-27：文案随界面语言走，不再写死中文。 */
  button.setAttribute('aria-label', marker === 'folder' ? headerButtonLabel(doc, '打开所在项目', 'Open containing project') : headerButtonLabel(doc, '更多操作', 'More actions'))
  if (marker === 'folder') button.dataset.dcuTitleFolder = ''
  else button.dataset.dcuTitleMore = ''
  button.innerHTML = svg
  button.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); emit(event, button, extra) }, signal === undefined ? undefined : { signal })
  return button
}

export interface ConversationHeaderOwnership {
  readonly book: DomSnapshotBook
  title?: HTMLElement
  readonly titleNodes: {
    folder?: DomNodeSnapshot
    more?: DomNodeSnapshot
  }
  readonly titleAborts: {
    folder?: AbortController
    more?: AbortController
  }
  tabs?: HTMLElement
  slider?: DomNodeSnapshot
}

const staleHeaderOwnership = new WeakMap<Document, ConversationHeaderOwnership>()

function clearHeaderOwnership(ownership: ConversationHeaderOwnership): void {
  ownership.title = undefined
  ownership.tabs = undefined
  ownership.slider = undefined
  delete ownership.titleNodes.folder
  delete ownership.titleNodes.more
  delete ownership.titleAborts.folder
  delete ownership.titleAborts.more
  ownership.book.clear()
}

function retryStaleHeaderOwnership(doc: Document): void {
  const stale = staleHeaderOwnership.get(doc)
  if (stale === undefined) return
  staleHeaderOwnership.delete(doc)
  const errors: unknown[] = []
  try { releaseTitleNodes(stale) } catch (error) { errors.push(error) }
  try { releaseSlider(stale) } catch (error) { errors.push(error) }
  if (errors.length === 0) {
    try { stale.book.restoreAll() } catch (error) { errors.push(error) }
  }
  if (errors.length > 0) {
    staleHeaderOwnership.set(doc, stale)
    throw new AggregateError(errors, 'conversation-header: 残留插件节点重试失败')
  }
  clearHeaderOwnership(stale)
}

function releaseTitleNode(ownership: ConversationHeaderOwnership, key: 'folder' | 'more'): void {
  const snapshot = ownership.titleNodes[key]
  if (snapshot === undefined) return
  const abort = ownership.titleAborts[key]
  const errors: unknown[] = []
  try { abort?.abort() } catch (error) { errors.push(error) }
  try { snapshot.removeIfOwned() } catch (error) { errors.push(error) }
  if (errors.length > 0) {
    // 删除失败时保留 snapshot/abort，供下次安装重试；不能把 dead marker 当宿主节点。
    throw new AggregateError(errors, 'conversation-header: 标题按钮回收失败')
  }
  ownership.book.releaseNode(snapshot)
  delete ownership.titleNodes[key]
  delete ownership.titleAborts[key]
}

function releaseTitleNodes(ownership: ConversationHeaderOwnership): void {
  const errors: unknown[] = []
  for (const key of ['folder', 'more'] as const) {
    try { releaseTitleNode(ownership, key) } catch (error) { errors.push(error) }
  }
  if (errors.length > 0) throw new AggregateError(errors, 'conversation-header: 旧标题按钮回收失败')
  ownership.title = undefined
}

function releaseSlider(ownership: ConversationHeaderOwnership): void {
  const snapshot = ownership.slider
  if (snapshot === undefined) return
  snapshot.removeIfOwned()
  ownership.book.releaseNode(snapshot)
  ownership.slider = undefined
}

/** 在标题前后插入文件夹/三点按钮：只插入插件自己的节点，不搬移宿主标题。 */
export function decorateConversationTitle(root: ParentNode, ownership?: ConversationHeaderOwnership): boolean {
  const title = root.querySelector<HTMLElement>('header [class*="crumbCurrent"]')
  if (ownership === undefined) {
    // 兼容独立调用：保持历史清理/装饰行为；controller 路径始终使用所有权快照。
    if (title === null) return false
    const scope = title.closest('header') ?? title.ownerDocument
    for (const stale of scope.querySelectorAll('[data-dcu-title-folder], [data-dcu-title-more]')) {
      if (stale.previousElementSibling !== title && stale.nextElementSibling !== title) stale.remove()
    }
    const folder = title.previousElementSibling
    const more = title.nextElementSibling
    if (folder?.matches('[data-dcu-title-folder]') === true && more?.matches('[data-dcu-title-more]') === true) return false
    folder?.matches('[data-dcu-title-folder]') === true && folder.remove()
    more?.matches('[data-dcu-title-more]') === true && more.remove()
    const doc = title.ownerDocument
    title.before(buildTitleButton(doc, 'folder', FOLDER_SVG, HEADER_PROJECT_TIP_EVENT, { toggle: true }))
    title.after(buildTitleButton(doc, 'more', MORE_SVG, HEADER_SESSION_MENU_EVENT))
    return true
  }

  if (title === null) {
    releaseTitleNodes(ownership)
    return false
  }
  if (ownership.title !== title) {
    releaseTitleNodes(ownership)
    ownership.title = title
  }

  const folder = title.previousElementSibling
  const more = title.nextElementSibling
  if (ownership.titleNodes.folder?.node !== folder) releaseTitleNode(ownership, 'folder')
  if (ownership.titleNodes.more?.node !== more) releaseTitleNode(ownership, 'more')

  const folderOwned = ownership.titleNodes.folder?.node === folder
  const moreOwned = ownership.titleNodes.more?.node === more
  const folderMarker = folder?.matches('[data-dcu-title-folder]') === true
  const moreMarker = more?.matches('[data-dcu-title-more]') === true
  // 宿主替换占据了 marker 位置：不删除、不 adopt，也不生成重复 marker。
  if ((folderMarker && !folderOwned) || (moreMarker && !moreOwned)) return false
  if (folderOwned && moreOwned) return false

  const parent = title.parentElement
  if (parent === null) return false
  const doc = title.ownerDocument
  let changed = false
  if (!folderMarker) {
    const abort = new AbortController()
    const button = buildTitleButton(doc, 'folder', FOLDER_SVG, HEADER_PROJECT_TIP_EVENT, { toggle: true }, abort.signal)
    ownership.titleAborts.folder = abort
    ownership.titleNodes.folder = ownership.book.ownNode(button, parent, title, { siblingSensitive: false })
    title.before(button)
    changed = true
  }
  if (!moreMarker) {
    const abort = new AbortController()
    const button = buildTitleButton(doc, 'more', MORE_SVG, HEADER_SESSION_MENU_EVENT, undefined, abort.signal)
    ownership.titleAborts.more = abort
    ownership.titleNodes.more = ownership.book.ownNode(button, parent, title.nextSibling, { siblingSensitive: false })
    title.after(button)
    changed = true
  }
  return changed
}


export function selectedConversationTab(tabs: HTMLElement): HTMLElement | undefined {
  return tabs.querySelector<HTMLElement>('[role=tab][aria-selected=true], [role=tab][data-state=active]') ?? undefined
}

export function syncTabSlider(root: ParentNode, ownership?: ConversationHeaderOwnership): void {
  const tabs = findConversationTablist(root)
  if (tabs === undefined) {
    if (ownership !== undefined) releaseSlider(ownership)
    return
  }
  const doc = tabs.ownerDocument
  if (ownership === undefined) {
    let slider = tabs.querySelector<HTMLElement>('[data-dcu-tab-slider]')
    if (slider === null) {
      slider = doc.createElement('span')
      slider.dataset.dcuTabSlider = ''
      tabs.prepend(slider)
    }
    const selected = selectedConversationTab(tabs)
    if (selected === undefined) {
      slider.style.opacity = '0'
      return
    }
    const listBox = tabs.getBoundingClientRect()
    const tabBox = selected.getBoundingClientRect()
    slider.style.opacity = '1'
    slider.style.width = `${Math.max(0, tabBox.width)}px`
    slider.style.transform = `translateX(${Math.max(0, tabBox.left - listBox.left)}px)`
    return
  }

  if (ownership.tabs !== tabs) {
    releaseSlider(ownership)
    ownership.tabs = tabs
  }
  let slider = ownership.slider?.node as HTMLElement | undefined
  if (slider === undefined || slider.parentNode !== tabs) {
    releaseSlider(ownership)
    // 宿主替换占了 marker 位置：不删除、不 adopt，也不生成重复 slider。
    if (tabs.querySelector('[data-dcu-tab-slider]') !== null) return
    const created = doc.createElement('span')
    created.dataset.dcuTabSlider = ''
    ownership.slider = ownership.book.ownNode(created, tabs, tabs.firstChild, { siblingSensitive: false })
    tabs.prepend(created)
    slider = created
  }

  const selected = selectedConversationTab(tabs)
  if (selected === undefined) {
    slider.style.opacity = '0'
    return
  }
  const listBox = tabs.getBoundingClientRect()
  const tabBox = selected.getBoundingClientRect()
  slider.style.opacity = '1'
  slider.style.width = `${Math.max(0, tabBox.width)}px`
  slider.style.transform = `translateX(${Math.max(0, tabBox.left - listBox.left)}px)`
}

function watchTabSelection(tabs: HTMLElement, ownership?: ConversationHeaderOwnership): () => void {
  tabs.dataset.dcuTabWatch = ''
  let active = true
  let frame: number | undefined
  const sync = (): void => { if (active) syncTabSlider(tabs, ownership) }
  const onClick = (): void => {
    if (!active || frame !== undefined) return
    frame = window.requestAnimationFrame(() => {
      frame = undefined
      if (active) sync()
    })
  }
  const observer = new MutationObserver(sync)
  observer.observe(tabs, { attributes: true, subtree: true, attributeFilter: ['aria-selected', 'data-state'] })
  tabs.addEventListener('click', onClick)
  return () => {
    if (!active) return
    active = false
    observer.disconnect()
    tabs.removeEventListener('click', onClick)
    if (frame !== undefined) window.cancelAnimationFrame(frame)
    frame = undefined
    delete tabs.dataset.dcuTabWatch
  }
}
const CONVERSATION_BUBBLE_SELECTOR = '[data-time-hover-root],[data-dcu-user-card],[data-dcu-user-source]'

type ConversationMutationImpact = {
  headerChanged: boolean
  bubbleRoots: Set<Element>
}

function inspectConversationNode(node: Node, impact: ConversationMutationImpact, includeDescendants: boolean): void {
  if (!(node instanceof Element)) return
  if (node.matches('header') || node.closest('header') !== null || (includeDescendants && node.querySelector('header') !== null)) {
    impact.headerChanged = true
  }
  const row = node.closest('[data-time-hover-root]')
  if (row !== null) {
    impact.bubbleRoots.add(row)
    return
  }
  if (node.matches(CONVERSATION_BUBBLE_SELECTOR) || (includeDescendants && node.querySelector(CONVERSATION_BUBBLE_SELECTOR) !== null)) {
    impact.bubbleRoots.add(node)
  }
}

function conversationMutationImpact(records: readonly MutationRecord[]): ConversationMutationImpact {
  const impact: ConversationMutationImpact = { headerChanged: false, bubbleRoots: new Set() }
  for (const record of records) {
    inspectConversationNode(record.target, impact, false)
    for (const node of record.addedNodes) inspectConversationNode(node, impact, true)
    for (const node of record.removedNodes) {
      if (node instanceof Element && (node.matches('header') || node.querySelector('header') !== null)) impact.headerChanged = true
    }
  }
  return impact
}

interface ConversationHeaderController {
  dispose: () => void
}

function createConversationHeaderController(doc: Document): ConversationHeaderController {
  const ownership: ConversationHeaderOwnership = { book: new DomSnapshotBook(), titleNodes: {}, titleAborts: {} }
  let styleOwner: (() => void) | undefined
  let observer: MutationObserver | undefined
  let applying = false
  let active = true
  let frame: number | undefined
  let headerPending = true
  const bubbleRoots = new Set<Element>()
  let watchedTabs: HTMLElement | undefined
  let stopWatchingTabs: (() => void) | undefined

  const run = (): void => {
    frame = undefined
    if (!active || applying) return
    applying = true
    try {
      const roots = [...bubbleRoots]
      bubbleRoots.clear()
      for (const root of roots) restoreOfficialUserBubbles(root)
      if (headerPending) {
        headerPending = false
        placeConversationTabs(doc)
        const tabs = findConversationTablist(doc)
        if (tabs !== watchedTabs) {
          stopWatchingTabs?.()
          watchedTabs = tabs
          stopWatchingTabs = tabs === undefined ? undefined : watchTabSelection(tabs, ownership)
        }
        syncTabSlider(doc, ownership)
        decorateConversationTitle(doc, ownership)
      }
    } finally {
      applying = false
    }
  }
  const sync = (): void => {
    if (!active || frame !== undefined) return
    frame = window.requestAnimationFrame(run)
  }

  const dispose = (): void => {
    if (!active) return
    active = false
    const errors: unknown[] = []
    let ownershipDirty = false
    const attempt = (cleanup: () => void): void => {
      try { cleanup() } catch (error) { errors.push(error) }
    }
    try {
      attempt(() => observer?.disconnect())
      attempt(() => stopWatchingTabs?.())
      const pendingFrame = frame
      if (pendingFrame !== undefined) attempt(() => window.cancelAnimationFrame(pendingFrame))
      attempt(() => styleOwner?.())
      try { releaseTitleNodes(ownership) } catch (error) { errors.push(error); ownershipDirty = true }
      try { releaseSlider(ownership) } catch (error) { errors.push(error); ownershipDirty = true }
      if (!ownershipDirty) attempt(() => ownership.book.restoreAll())
      if (ownershipDirty) staleHeaderOwnership.set(doc, ownership)
    } finally {
      observer = undefined
      stopWatchingTabs = undefined
      watchedTabs = undefined
      frame = undefined
      styleOwner = undefined
      headerPending = false
      bubbleRoots.clear()
      if (!ownershipDirty) clearHeaderOwnership(ownership)
    }
    if (errors.length > 0) throw new AggregateError(errors, 'conversation-header: teardown 清理失败')
  }

  try {
    retryStaleHeaderOwnership(doc)
    styleOwner = installOwnedStyle(doc, { id: CONVERSATION_HEADER_STYLE_ID }, CONVERSATION_HEADER_STYLE)
    restoreOfficialUserBubbles(doc)
    sync()
    observer = new MutationObserver(records => {
      if (!active) return
      const impact = conversationMutationImpact(records)
      if (!impact.headerChanged && impact.bubbleRoots.size === 0) return
      headerPending ||= impact.headerChanged
      for (const root of impact.bubbleRoots) bubbleRoots.add(root)
      sync()
    })
    observer.observe(doc.body, { childList: true, subtree: true })
    return { dispose }
  } catch (error) {
    try {
      dispose()
    } catch (cleanupError) {
      const details = cleanupError instanceof AggregateError ? cleanupError.errors : [cleanupError]
      throw new AggregateError([error, ...details], 'conversation-header: 安装失败且清理异常')
    }
    throw error
  }
}

/** 观察会话顶栏与用户气泡；多 owner 共享 observer/tab watcher/rAF/style/插件节点。 */
export function observeConversationHeader(doc: Document = document): () => void {
  if (doc.head === null || doc.body === null) return () => {}
  return acquireOwnedController(
    doc.documentElement,
    RESOURCE_KEY,
    () => createConversationHeaderController(doc),
    controller => controller.dispose(),
  )
}
