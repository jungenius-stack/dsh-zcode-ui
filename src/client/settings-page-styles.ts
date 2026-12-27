/**
 * Codex 设置页的局部 tokens 与布局，不覆盖宿主其他弹窗。
 *
 * ── -sp-* 令牌收归（2026-10-14）──────────────────────────────────────────────
 * 背景：KNOWN-ISSUES §22.3 登记的「两套并行命名空间」。逐项核对后确认，
 * 其中 6 个在明暗两套下的**计算值都与宿主语义令牌逐一相等**（用真实 Chromium 比对过
 * computed value，见交付说明），即它们只是宿主令牌的复制品。复制品会漂移——
 * 改宿主色板时设置页不会跟着变。现改为引用宿主令牌，零视觉变更、单一真源：
 *   -sp-bg        -> --dsw-alias-bg-base
 *   -sp-card      -> --dsw-alias-settings-card-fill
 *   -sp-border    -> --dsw-alias-border-l2
 *   -sp-text      -> --dsw-alias-label-primary
 *   -sp-hover     -> --dsw-alias-interactive-bg-hover
 *   -sp-active    -> --dcu-sidebar-selected
 *
 * 两个例外保留为字面量，并注明**为什么令牌化不了**（而不是「暂时懒得改」）：
 *   -sp-muted：亮色要 #6b6b6b（等于 static-400），但暗色要 #8f8f8f，
 *     而 #8f8f8f 在暗色主题下**没有任何令牌等于它**——静态色阶在明暗之间是**反向**的
 *     （static-500 亮色是 #8f8f8f、暗色却是 #5c5c5c），按档位号引用会拿到相反的值。
 *   -sp-muted-on-card：亮色同样 #6b6b6b；暗色 #9a9a9a 等于暗色下的 static-300，
 *     但亮色下 static-300 是 #545454，一个令牌覆盖不了两套。
 * 强行令牌化必然改变暗色外观，故保留字面量。这两档的对比度取值理由见下。
 *
 * --sp-muted 与 --sp-muted-on-card 必须分开（2026-10-14）：同一处文字落在两种底色上，
 * 而「色阶必须按实际所在底色取值」是本仓的既定制度（docs/ZCODE-DESIGN.md §9.3）。
 * 此前搜索框的图标与占位符直接用 --sp-muted，而它的底是 --sp-card——
 * 暗色下 #8f8f8f on #2b2b2b 实测 4.38:1，低于 WCAG AA 的 4.5:1。
 * 卡片档：亮 #6b6b6b（5.33:1 on #fff）/ 暗 #9a9a9a（5.03:1 on #2b2b2b）。
 *
 * var(--dcu-*) 的回退值是**兜底**，必须与 zcode-theme.ts 的真值一致——
 * 曾经这里留着修复前的 #777777（3.93:1，§9.2 已判定不达标），一旦变量作用域缺失
 * 就会静默退回不达标状态，且没有任何报错。
 *
 * ⚠️ 本文件头注释里**不得出现反引号**：多个布局脚本用 indexOf 定位第一个反引号
 * 来切样式表（另一些改用变量名正则）。文件头一旦有反引号，切片会从注释开始，
 * 把 CSS 切碎——2026-10-14 已因此让 verify-settings-backdrop /
 * verify-settings-geometry 量到错误宽度而假失败。
 */
export const settingsPageStyles = `
.dcu-settings-page{/* TA1 分层（03g，2026-10-27）：设置页整页背景用 ZCode 的**内容画布层** rgb(250)
   = --color-background oklch(98.5% 0 0)，宿主 --dsw-alias-bg-base 是 rgb(248)。
   注意：整页底色来自 --sp-bg（不是 --dcu-sidebar-background，后者只驱动导航栏）。
   写法：在设置页作用域内**覆盖宿主令牌本身**，--sp-bg 仍直接引用它（满足断言）。 */
--dsw-alias-bg-base:var(--dcu-settings-page-bg,#fafafa);
--sp-bg:var(--dsw-alias-bg-base);--sp-nav:var(--dcu-sidebar-background,#f0f0f0);/* S2（03f）：ZCode 分区卡片底色 #161616（深）/ #fbfbfb（浅），
   宿主 --dsw-alias-settings-card-fill 是 #2b2b2b（深）。
   在设置页作用域内覆盖宿主令牌本身，--sp-card 仍直接引用它（满足断言），
   但本页内取值改由 --dcu-settings-card-fill 决定（主题层定义深色 #161616）。 */
--dsw-alias-settings-card-fill:var(--dcu-settings-card-fill,#fafafa);
--sp-card:var(--dsw-alias-settings-card-fill);--sp-border:var(--dsw-alias-border-l2);--sp-text:var(--dsw-alias-label-primary);--sp-muted:#6b6b6b;--sp-muted-on-card:#6b6b6b;--sp-hover:var(--dsw-alias-interactive-bg-hover);--sp-active:var(--dcu-sidebar-selected);position:fixed;inset:0;z-index:1000;display:grid;grid-template-columns:clamp(240px,var(--dcu-sidebar-expanded-width,240px),min(520px,calc(100vw - 320px))) minmax(0,1fr);background:var(--sp-bg);color:var(--sp-text);font:var(--dsw-font-size-base)/1.5 var(--dsw-font-family);text-align:left;isolation:isolate}
/* TA1：深色设置页底必须显式回落，否则会继承浅色定义里的 #fafafa → 亮底深色页。
   ⚠ 不能写 var(--dsw-alias-bg-base)：上面已把 --dsw-alias-bg-base 定义成
   var(--dcu-settings-page-bg, …)，两者互引会形成循环 → 解析为空 → 底色变透明（实测踩过）。
   深色画布取 ZCode --color-background dark = #161616。 */
body[data-ds-dark-theme] .dcu-settings-page{--sp-muted:#8f8f8f;--sp-muted-on-card:#9a9a9a;color-scheme:dark;
  --dcu-settings-page-bg:var(--dcu-settings-page-bg-dark);
  --dsw-alias-bg-base:var(--dcu-settings-page-bg-dark);}
.dcu-settings-page *{box-sizing:border-box}
.dcu-settings-page button,.dcu-settings-page input{font:inherit}
.dcu-settings-page button{cursor:pointer}
.dcu-settings-page :focus-visible{outline:2px solid var(--dsw-focus-ring-color,var(--dcu-focus));outline-offset:3px}
.dcu-settings-nav{--sp-text:var(--dcu-sidebar-navigation,#262626);--sp-muted:var(--dcu-sidebar-secondary,#5c5c5c);--sp-hover:var(--dcu-sidebar-hover,rgba(13,13,13,.05));--sp-active:var(--dcu-sidebar-selected,rgba(13,13,13,.05));--sp-border:var(--dcu-sidebar-border,rgba(13,13,13,.1));display:flex;flex-direction:column;min-height:0;padding:18px 8px;background:var(--sp-nav);box-shadow:inset -1px 0 var(--sp-border);overflow-y:auto}
/* macOS 普通窗口的原生按钮覆盖 Web 内容；沿用宿主标题栏安全区，仅抬高设置导航。 */
html[data-platform=darwin]:not([data-fullscreen]) .dcu-settings-nav{padding-top:calc(var(--dsh-frame-top-clearance,48px) + 8px)}
/* night2 surface-11 M2/M3：导航悬停底 = 选中底（ZCode k1n hover 与 active 同吃 bg-surface-hover，
   暗 = .1 白，与选中同值）；分组标签 = ZCode text-remote-foreground-muted 专用档
   （--dcu-settings-group-label，zcode-theme.ts night2 块；不复用 --sp-muted 的侧栏 secondary 档，
   on 导航底双主题均过 AA）。 */
body[data-ds-dark-theme] .dcu-settings-nav{--sp-text:var(--dcu-sidebar-navigation,#d4d4d4);--sp-muted:var(--dcu-sidebar-secondary,#888888);--sp-hover:var(--dcu-sidebar-selected,rgba(255,255,255,.1));--sp-active:var(--dcu-sidebar-selected,rgba(255,255,255,.1));--sp-border:var(--dcu-sidebar-border,rgba(255,255,255,.1))}
.dcu-settings-back{display:flex;align-items:center;flex-shrink:0;gap:8px;width:100%;height:32px;padding:0 8px;border:0;border-radius:var(--dsw-radius-xl);background:var(--dcu-surface,rgba(13,13,13,.03));color:var(--sp-text);text-align:left;transition:background-color var(--dcu-motion-feedback-duration) var(--dcu-motion-feedback-ease)}
.dcu-settings-back:hover,.dcu-settings-link:hover{background:var(--sp-hover)}
.dcu-settings-search{display:flex;align-items:center;gap:8px;padding:var(--dcu-space-2);margin:var(--dcu-space-3) 0 var(--dcu-space-4);background:var(--sp-card,#fff);border:1px solid var(--sp-border);border-radius:var(--dsw-radius-lg);color:var(--sp-muted-on-card)}
.dcu-settings-search:focus-within{border-color:var(--dcu-focus,#0b7fff)}
.dcu-settings-search input{width:100%;min-width:0;border:0;background:transparent;color:var(--sp-text);outline:none;font-size:var(--dsw-font-size-caption)}
.dcu-settings-search input[type=search]{appearance:none;padding:0;border-radius:0;box-shadow:none;line-height:20px}
.dcu-settings-search input:focus,.dcu-settings-search input:focus-visible{outline:none;box-shadow:none}
.dcu-settings-search input::placeholder{color:var(--sp-muted-on-card)}
.dcu-settings-group{flex-shrink:0;margin:0 0 16px}
.dcu-settings-group-label{margin:0 10px 4px;color:var(--dcu-settings-group-label,#595959);font-size:var(--dsw-font-size-sm);font-weight:500}
.dcu-settings-link{display:flex;align-items:center;gap:8px;height:32px;min-height:32px;min-width:0;width:100%;padding:0 10px;border:0;border-radius:var(--dsw-radius-xl);overflow:hidden;background:transparent;color:var(--sp-text);text-align:left;font-size:var(--dcu-settings-nav-size,var(--dsw-font-size-base))!important;transition:background-color var(--dcu-motion-feedback-duration) var(--dcu-motion-feedback-ease)}
/* 行高 32 与内收焦点圈维持既有裁决；行距对齐 ZCode 组内 space-y-1=4px（夜3 surface-11 M5
   复核 verified，renderer@6455081）。旧值 1px 引 Codex Desktop 行距体系，已废。 */
.dcu-settings-link+.dcu-settings-link{margin-top:var(--dcu-space-1)}
.dcu-settings-back:focus-visible,.dcu-settings-link:focus-visible{outline-offset:-2px}
.dcu-settings-link[aria-current=page]{background:var(--sp-active)}
/* night2 surface-11 M1：图标色 = 前景（ZCode 图标槽 text-foreground 同前景；复核更正：
   zai 亮前景实为 #262626=neutral-800，与 --dcu-sidebar-navigation 同值，文字侧本就对齐）。 */
.dcu-settings-link svg{flex:none;color:var(--sp-text);opacity:1}
.dcu-settings-link span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dcu-settings-empty{padding:8px;color:var(--sp-muted);font-size:var(--dsw-font-size-caption)}
/* night2 surface-6 M7 的**回退态**（2026-11-04 night9 更正注释；实现未变，此前注释与
   实现矛盾——注释写「拆 thin + 补 gutter」，实现一直是 thin 且无 gutter）。
   ZCode 设置 main 用 [scrollbar-gutter:stable]（js@6457453），但 DSH 宿主下照抄会
   **永久预留 15px**，使 .dcu-settings-inner 恒比主栏窄（实测 1345 vs 1360），与
   「Pro 设置页随主栏伸展」契约冲突。故保留 thin + scrollbar-color、不声明 gutter。
   这是 HANDOFF 3.2 记录过的权衡后偏离，不是漏实现；若宿主滚动条占位模型变化可重估。 */
.dcu-settings-main{min-width:0;min-height:0;overflow:auto;overscroll-behavior:contain;background:var(--sp-bg);scrollbar-width:thin;scrollbar-color:var(--sp-border) transparent}
/* night2 surface-11 M10：内容列 = ZCode hR（px-4 pt-0 pb-8，lg:px-8 lg:pb-10 → 0/32/40）。
   宽度是有意偏离（2026-11-04 night9 登记）：ZCode 用 max-w-4xl=896px，本仓取 864px 的易读
   宽度（约 65-70 字符/行），由 scripts/verify-settings-geometry.mjs 锁定并守护。
   若要逐值同构，改 896 需同步改该布局脚本；当前按「可解释的偏离」保留。 */
.dcu-settings-inner{width:min(100%,864px);margin:0 auto;padding:0 32px 40px}
/* 模型 Pro 的多列表格按主栏宽度伸展；其他设置页仍保持易读的常规宽度。 */
.dcu-settings-inner[data-settings-section=dsh-model-pro]{width:100%}
.dcu-settings-heading{display:flex;align-items:center;justify-content:space-between;gap:24px;margin-bottom:32px}
/* ZCode 4.1.2 设置标题：默认窄屏 24/32/600/-0.6，lg 起 30/36/600/-0.75。
   使用独立 settings-title 令牌，通用 xl 仍是正文标题的 18px 档。 */
.dcu-settings-heading h1,.dcu-settings-inner:is([data-settings-section=models],[data-settings-section=plugins],[data-settings-section=agent-presets]) [class$="_section"]>h2:is([class$="_title"],[class$="_heading"]){margin:0;font-size:var(--dsw-font-size-settings-title);line-height:calc(var(--dsw-font-size-base) + 18px);font-weight:600;letter-spacing:-.025em}
.dcu-settings-inner:is([data-settings-section=models],[data-settings-section=plugins],[data-settings-section=agent-presets]) [class$="_section"]>p[class$="_intro"]{margin:0;font-size:var(--dsw-font-size-base);line-height:22px}
.dcu-settings-heading[data-own-title=false]{justify-content:flex-end;margin-bottom:32px}
.dcu-settings-heading:not(:has(h1,button,a,[role=button])){display:none}
.dcu-settings-actions{display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;color:var(--sp-muted)}
.dcu-settings-actions button{font-size:var(--dsw-font-size-sm)}
.dcu-settings-general-group{margin-bottom:44px}
/* night2 surface-11 M9：分组标题（h2）= ZCode 小节标题档 text-ui-lg（+2=16px）font-semibold。 */
.dcu-settings-general-group h2{margin:0 0 16px;font-size:var(--dsw-font-size-lg);font-weight:600;color:var(--sp-text)}
.dcu-settings-card{border:1px solid var(--sp-border);border-radius:var(--dsw-radius-xl);background:var(--sp-card);padding:0 16px;overflow:hidden}
/* S3（03f 设置页）：下拉控件对齐 ZCode 的 h32 / r8 / fs14。
   宿主下拉实测 h36 / r8 / fs13（类名 Mka9mW_selector / AsDdya_selector / _28qALa_selector 等，
   都是 CSS Modules 哈希前缀，无法枚举全）。改用结构判据：「通用」区内所有 selector 类。
   注意排除主题选择块（-I09Na_themeCube，它 h81 是有意的大块，不该压成 32）。
   字号走令牌 --dsw-font-size-base（14px），写死会被 design-system 断言拦截。
   2026-12-27：作用域从整页收到 .dcu-settings-general——第三方设置分区也渲染在本插件的
   设置页里，其类名含 selector 的元素（下拉面板、选项行）此前会被一律压成 32px 高。 */
.dcu-settings-general [class*=selector]:not([class*=themeCube]){
  box-sizing:border-box;
  height:32px;
  min-height:32px;
  font-size:var(--dsw-font-size-base);
}

.dcu-settings-row+.dcu-settings-row{border-top:1px solid var(--sp-border)}
.dcu-settings-row>[data-slot]{display:contents}
.dcu-settings-row>[data-slot]>*{padding:12px 0!important;border-bottom:0!important;margin:0!important;min-width:0}
/* 2026-12-06（4.5 活体对比）：:not(.dcu-settings-switch) 修特异性覆盖。
   本规则（0,1,1）一直压过开关自身那条全圆角声明（0,1,0），把它压成圆角矩形。
   证据：captures/4.1.2/settings-title-light-1280.json 的 switch 条目 computed radius
   为 1.67772e+07px（= rounded-full 全圆），而 DSH 侧同元素实测 8px。
   排除开关后，开关按自己那条全圆角声明渲染。 */
.dcu-settings-row button:not(.dcu-settings-switch){font-size:var(--dsw-font-size-caption);border-radius:var(--dsw-radius-lg)}
.dcu-settings-row input{max-width:100%}
.dcu-settings-document{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:16px 0;font-size:var(--dsw-font-size-base);line-height:20px}
.dcu-settings-developer-tools{display:flex;align-items:center;justify-content:space-between;gap:24px;width:100%;padding:12px 0;font-size:var(--dsw-font-size-base);line-height:20px}
.dcu-settings-developer-tools-copy{min-width:0}
.dcu-settings-developer-tools-title{font-size:var(--dsw-font-size-base);line-height:20px;font-weight:400;color:var(--sp-text)}
.dcu-settings-developer-tools-description{margin-top:4px;font-size:var(--dsw-font-size-caption);line-height:18px;color:var(--sp-muted)}
/* 2026-10-18（设计审计 P0-3）：原为字面量 #f87171 —— 亮色档 on #f8f8f8 只有 2.60:1
   （AA 需 4.5），且是全仓唯一没走令牌的错误文字色。改为语义令牌后亮 6.15:1 / 暗 5.98:1。
   令牌挂在 :root（不是侧栏作用域），设置页 portal 到 body 也能取到 —— 同 zcode-theme.ts 的说明。 */
.dcu-settings-developer-tools-error{margin-top:4px;font-size:var(--dsw-font-size-caption);line-height:18px;color:var(--dcu-state-error-text)}
/* 2026-11-01 几何对齐 ZCode v3.17.1 switch.tsx（双源：GitHub 源码 + 装机 asar 编译 CSS 一致）：
   default 轨道 h-[18px] w-[32px]、p-px、thumb size-4(16)、checked 位移 calc(100%-2px)、
   thumb 无阴影（ring-0）。旧值 36×20/2px/14/16px 是 DSH 内部值，矩阵曾误记为 ZCode 规格。 */
.dcu-settings-switch{box-sizing:border-box;position:relative;flex:0 0 auto;width:32px;height:18px;padding:1px;border:0;border-radius:999px;background:color-mix(in srgb,var(--dcu-primary,#000) 30%,transparent);cursor:pointer;outline:none;transition:background-color var(--dcu-motion-feedback-duration) var(--dcu-motion-feedback-ease)}
.dcu-settings-switch:focus-visible{outline:2px solid var(--dsw-focus-ring-color,var(--dcu-focus));outline-offset:2px}
/* night2 surface-11 M8：轨道 transition-all + 命中区外扩（ZCode after:-inset-x-3/-inset-y-2 = 横 ±12px / 纵 ±8px；150ms 曲线 = tailwind 默认 = 本仓 feedback 档，见 A13）。 */
.dcu-settings-switch::after{content:"";position:absolute;inset:-8px -12px}
.dcu-settings-switch[aria-checked=true]{background:var(--dsw-alias-brand-primary,#000)}
/* night2 surface-8 #1：禁用 cursor 对齐 ZCode Switch data-disabled:cursor-not-allowed（opacity .5 两端一致）。 */
.dcu-settings-switch:disabled{cursor:not-allowed;opacity:.5}
.dcu-settings-switch-thumb{display:block;width:16px;height:16px;border-radius:50%;background:var(--dsw-alias-switch-thumb,#fff);transition:transform var(--dcu-motion-feedback-duration) var(--dcu-motion-feedback-ease);pointer-events:none}
.dcu-settings-switch[aria-checked=true] .dcu-settings-switch-thumb{background:var(--dsw-alias-label-primary-foreground,#fff);transform:translateX(calc(100% - 2px))}
.dcu-settings-document-copy{min-width:0}
.dcu-settings-document p{margin:4px 0 0;font-size:var(--dsw-font-size-sm);color:var(--sp-muted);overflow-wrap:anywhere}
.dcu-settings-document button{flex:none;min-height:32px;padding:6px var(--dcu-space-3);border:0;border-radius:var(--dsw-radius-lg);background:var(--sp-hover);color:var(--sp-text);font:inherit;font-size:var(--dsw-font-size-caption);cursor:pointer;transition:background-color var(--dcu-motion-feedback-duration) var(--dcu-motion-feedback-ease)}
.dcu-settings-document button:hover:not(:disabled){background:color-mix(in srgb,var(--sp-text) 14%,transparent)}
.dcu-settings-document button:focus-visible{outline:2px solid var(--dsw-focus-ring-color,var(--dcu-focus));outline-offset:3px}
.dcu-settings-document button:disabled{opacity:.55;cursor:wait}
.dcu-settings-trigger{appearance:none;box-sizing:border-box;display:flex;align-items:center;border:0;border-radius:var(--dsw-radius-lg);background:transparent;color:var(--dcu-sidebar-navigation,inherit);height:36px;min-height:36px;padding:0 4px;width:100%;font:400 var(--dsw-font-size-base)/20px var(--dsw-font-family);text-align:left;cursor:pointer;transition:background-color var(--dcu-motion-feedback-duration) var(--dcu-motion-feedback-ease),color var(--dcu-motion-feedback-duration) var(--dcu-motion-feedback-ease),transform var(--dcu-motion-move-duration) var(--dcu-motion-move-ease)}
.dcu-settings-trigger-content{display:grid;grid-template-columns:20px minmax(0,1fr);column-gap:8px;align-items:center;width:100%;min-width:0}
.dcu-settings-trigger-content svg{display:block;width:16px;height:16px;color:var(--dcu-sidebar-icon,currentColor);transition:transform var(--dcu-motion-move-duration) var(--dcu-motion-move-ease)}
.dcu-settings-trigger:hover{background:var(--dcu-sidebar-hover,rgba(127,127,127,.12));color:var(--dcu-sidebar-primary,inherit)}
.dcu-settings-trigger:hover svg{transform:rotate(18deg)}
.dcu-settings-trigger:active{transform:scale(.98)}
.dcu-settings-trigger:focus-visible{outline:2px solid var(--dsw-focus-ring-color,var(--dcu-focus));outline-offset:2px;background:var(--dcu-sidebar-hover,rgba(127,127,127,.12))}
.dcu-settings-trigger[data-wide=false]{justify-content:center;width:36px;padding:0!important}
.dcu-settings-trigger[data-wide=false] .dcu-settings-trigger-content{grid-template-columns:16px;justify-content:center}
.dcu-settings-page{animation:dcu-settings-enter var(--dcu-motion-enter-duration) var(--dcu-motion-enter-ease)}
.dcu-settings-nav{animation:dcu-settings-nav-enter var(--dcu-motion-enter-duration) var(--dcu-motion-enter-ease)}
.dcu-settings-inner{animation:dcu-settings-content-enter var(--dcu-motion-enter-duration) var(--dcu-motion-enter-ease)}
.dcu-settings-back,.dcu-settings-link{transition:background-color var(--dcu-motion-feedback-duration) var(--dcu-motion-feedback-ease),color var(--dcu-motion-feedback-duration) var(--dcu-motion-feedback-ease)}
@keyframes dcu-settings-enter{from{opacity:0}to{opacity:1}}
@keyframes dcu-settings-nav-enter{from{opacity:0;transform:translateX(-6px)}to{opacity:1;transform:none}}
@keyframes dcu-settings-content-enter{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
/* 只有 Desktop 明确提供系统背景材质时才贯通透明层，普通浏览器保持实色。 */
html[data-dsh-native-backdrop=mica]:has(.dcu-root),html[data-dsh-native-backdrop=mica]:has(.dcu-root) body,html[data-dsh-native-backdrop=mica] #root,html[data-dsh-native-backdrop=mica] #root>[data-slot=root],html[data-dsh-native-backdrop=mica] #root>[data-slot=root]>div{background:transparent!important}
html[data-dsh-native-backdrop=mica] #root>[data-slot=root]>div>div:has(>[data-slot=sidebar]){background:transparent!important}
html[data-dsh-native-backdrop=mica] #root :is([class$="_centerCol"],[class$="_detailsCol"]){background:var(--dsw-alias-bg-base,#fff)}
html[data-dsh-native-backdrop=mica] :is(.dcu-root,.dcu-settings-nav){background:rgba(255,255,255,.18)}
html[data-dsh-native-backdrop=mica] body[data-ds-dark-theme] :is(.dcu-root,.dcu-settings-nav){background:rgba(20,23,22,.18)}
/* 会话折叠容器显式设了 visible，必须同时隐藏隔离分支的后代，避免穿透透明设置页。 */
html[data-dsh-native-backdrop=mica] body:has(.dcu-settings-page) .dcu-root :is([inert],[inert] *){visibility:hidden!important}
/* 同步隐藏本设置页隔离的外部 portal，保留引导模态及其他组件自己的 inert 语义。 */
body:has(.dcu-settings-page) :is([data-dcu-settings-isolated],[data-dcu-settings-isolated] *){visibility:hidden!important}
body:has(.dcu-settings-page) > [role=alert]{visibility:visible!important}
html[data-dsh-native-backdrop=mica] .dcu-settings-page,html[data-dsh-native-backdrop=mica] body:has(.dcu-settings-page) .dcu-root{background:transparent}

/* 2026-12-01 插件区版式修复（实测见 scripts/verify-plugin-config-layout.mjs）：
   官方页头部结构是 header.pageHead > div.pageHeading(h1 + div.pageIntro>span + 信息钮) + div.toolbar，
   说明文字是 span 不是 p。旧规则 :is(h1,p) 只隐藏了标题，justify-content:flex-end 又把
   「说明 + 工具」一起推到右边（实测说明左缘偏 320px）；pageHead 的 padding-top 还留着
   28px + macOS 顶部安全区 = 76px，与皮肤自己画的标题重复留白，标题到第一个分组实测 162px。
   现在：标题仍由皮肤画（与其它分区一致），官方页只留「说明靠左 + 工具靠右」一行，
   头部上内边距归零，标题与说明按宿主原本的 title/intro 关系收紧到 8px。 */
.dcu-plugin-config [data-plugin-panel]{height:auto;padding:0;overflow:visible;align-items:stretch;gap:16px}
.dcu-plugin-config [data-plugin-panel]>*{max-width:none}
.dcu-plugin-config [data-plugin-panel]>header{padding-top:0;align-items:center}
.dcu-plugin-config [data-plugin-panel]>header h1{display:none}
.dcu-settings-inner[data-settings-section=plugin-config] .dcu-settings-heading{margin-bottom:8px}
@media(prefers-reduced-motion:reduce){.dcu-settings-trigger,.dcu-settings-trigger-content svg,.dcu-settings-back,.dcu-settings-link{transition:none}.dcu-settings-trigger:hover svg,.dcu-settings-trigger:active{transform:none}.dcu-settings-page,.dcu-settings-nav,.dcu-settings-inner{animation:none}}
.dcu-settings-page [data-slot="settings.section"]{min-width:0}
.dcu-settings-inner:has(.dcu-connector-frame){height:100%;display:flex;flex-direction:column}
.dcu-settings-inner:has(.dcu-connector-frame)>.dcu-settings-heading{flex:none}
.dcu-settings-page .dcu-connectors:has(>.dcu-connector-frame){display:flex;flex-direction:column;flex:1 1 0;min-height:0}
.dcu-settings-page .dcu-connector-frame{flex:1 1 0;min-height:0;height:100%}

@media(min-width:1024px){.dcu-settings-heading h1,.dcu-settings-inner:is([data-settings-section=models],[data-settings-section=plugins],[data-settings-section=agent-presets]) [class$="_section"]>h2:is([class$="_title"],[class$="_heading"]){font-size:var(--dsw-font-size-settings-title-lg);line-height:calc(var(--dsw-font-size-base) + 22px)}}
@media(max-width:900px){.dcu-settings-inner{padding:32px 28px}.dcu-settings-heading{align-items:flex-start;flex-direction:column;gap:12px}}
@media(max-width:600px){.dcu-settings-page{grid-template-columns:1fr;grid-template-rows:auto minmax(0,1fr)}.dcu-settings-nav{padding:8px 12px;max-height:220px;border-right:0;border-bottom:1px solid var(--sp-border)}.dcu-settings-search{margin:6px 0}.dcu-settings-groups{display:flex;gap:8px;overflow-x:auto;flex:none}.dcu-settings-group{display:flex;gap:4px;margin:0;flex:none}.dcu-settings-group-label{display:none}.dcu-settings-link{width:auto;min-height:40px;flex:none}.dcu-settings-link+.dcu-settings-link{margin-top:0}.dcu-settings-inner{padding:32px 16px}.dcu-settings-heading{margin-bottom:28px}.dcu-settings-card{padding:0 12px}.dcu-settings-row>[data-slot]>*{flex-wrap:wrap;gap:12px!important}.dcu-settings-general-group{margin-bottom:32px}}
`
