# 令牌（生成物，勿手改）

> 来源仍是 `model.json`；这里只展示值，不修改模型或令牌实现。

## primitive / composite

### `motion.collapse`

- description：[data-zcode-collapsible-animate-close=true]；CSS 关键字 ease-in-out
- value：`{"durationMs":300,"browserDefaultEasing":"cubic-bezier(.42,0,.58,1)"}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：`src/client/zcode-theme.ts --dcu-motion-collapse-duration/ease`
- deprecated：—

### `motion.defaultTransition`

- description：:root,:host 通用过渡；.transition* 引用 34 次
- value：`{"durationMs":150,"timingFunction":"cubic-bezier(0.4,0,0.2,1)"}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：`src/client/zcode-theme.ts --dcu-motion-feedback-duration/ease`
- deprecated：—

### `motion.reducedMotion`

- description：CSS 逐组件停动画 + JS matchMedia 取消动画；不是全局 0ms 令牌
- value：`{"cssBlocks":22,"jsOccurrences":28}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：referenceOnly：命中次数元数据，不是消费角色
- deprecated：—

### `motion.workflowMotion`

- description：.wf-motion 工作流组件私有档
- value：`{"fastMs":120,"baseMs":160,"enterMs":200,"inkMs":320,"beatMs":1600,"easeVarRefs":53}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：referenceOnly：当前未复刻
- deprecated：—

### `radii.full`

- description：全圆形状；不同上下文字面量不同
- value：`{"visualIntent":"pill/circle","numericEquivalence":false}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：`src/client switch 999px`, `src/client/CodexSidebar.tsx 搜索胶囊 9999px`
- deprecated：—

## primitive / dimension

### `radii.2xl`

- description：全局圆角令牌；16px 根字号
- value：`{"px":16}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：`src/client/zcode-tokens.ts --dsw-radius-2xl`, `src/client/archive-confirm.ts`
- deprecated：—

### `radii.3xl`

- description：全局圆角令牌 + 启动徽标；16px 根字号
- value：`{"px":24}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：`src/client/startup-splash.ts .dcu-splash-badge（字面量 24px）`, `当前无 --dsw-radius-3xl 令牌`
- deprecated：—

### `radii.lg`

- description：全局圆角令牌；16px 根字号
- value：`{"px":8}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：`src/client/zcode-tokens.ts --dsw-radius-lg`
- deprecated：—

### `radii.md`

- description：全局圆角令牌；16px 根字号
- value：`{"px":6}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：`src/client/zcode-tokens.ts --dsw-radius-md`
- deprecated：—

### `radii.sm`

- description：全局圆角令牌；16px 根字号
- value：`{"px":4}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：`src/client/zcode-tokens.ts --dsw-radius-sm`, `src/client/CodexSidebar.tsx .dcu-menu-kbd`
- deprecated：—

### `radii.xl`

- description：全局圆角令牌；16px 根字号
- value：`{"px":12}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：`src/client/zcode-tokens.ts --dsw-radius-xl`, `userBubble 默认类`
- deprecated：—

### `radii.xs`

- description：全局圆角令牌；16px 根字号
- value：`{"px":2}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：`src/client/zcode-tokens.ts --dsw-radius-xs`
- deprecated：—

### `spacing.base`

- description：Tailwind 间距基数；rem 按 16px 根字号换算
- value：`{"px":4,"varRefs":933,"calcMultiplierDeclarations":849,"distinctMultipliers":69}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：`src/client/zcode-theme.ts --dcu-space-1/2/3/4/6 = 4/8/12/16/24px`
- deprecated：—

### `spacing.four`

- description：calc(var(--spacing) * N) 高频乘数
- value：`{"px":16}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：`src/client/zcode-theme.ts --dcu-space-4`
- deprecated：—

### `spacing.half`

- description：calc(var(--spacing) * N) 高频乘数
- value：`{"px":2}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：`src/client 2px 光学/发丝级间距`
- deprecated：—

### `spacing.one`

- description：calc(var(--spacing) * N) 高频乘数
- value：`{"px":4}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：`src/client/zcode-theme.ts --dcu-space-1`
- deprecated：—

### `spacing.oneAndHalf`

- description：calc(var(--spacing) * N) 高频乘数
- value：`{"px":6}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：`src/client 6px 间距（如键帽 px-1.5）`
- deprecated：—

### `spacing.six`

- description：calc(var(--spacing) * N) 高频乘数
- value：`{"px":24}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：`src/client/zcode-theme.ts --dcu-space-6`
- deprecated：—

### `spacing.three`

- description：calc(var(--spacing) * N) 高频乘数
- value：`{"px":12}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：`src/client/zcode-theme.ts --dcu-space-3`
- deprecated：—

### `spacing.two`

- description：calc(var(--spacing) * N) 高频乘数
- value：`{"px":8}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：`src/client/zcode-theme.ts --dcu-space-2`
- deprecated：—

### `typography.fontSize2xs`

- description：text-ui 七档
- value：`{"base14Px":9,"base12Px":7,"base20Px":15}`
- evidence：`static`（baselineStatus：`static`）
- references：`typography.uiFontSizeBase`
- consumption：`src/client/zcode-tokens.ts --dsw-font-size-2xs`
- deprecated：—

### `typography.fontSizeBase`

- description：text-ui 七档
- value：`{"base14Px":14,"base12Px":12,"base20Px":20}`
- evidence：`static`（baselineStatus：`static`）
- references：`typography.uiFontSizeBase`
- consumption：`src/client/zcode-tokens.ts --dsw-font-size-base`
- deprecated：—

### `typography.fontSizeCaption`

- description：text-ui 七档
- value：`{"base14Px":13,"base12Px":11,"base20Px":19}`
- evidence：`static`（baselineStatus：`static`）
- references：`typography.uiFontSizeBase`
- consumption：`src/client/zcode-tokens.ts --dsw-font-size-caption`
- deprecated：—

### `typography.fontSizeLg`

- description：text-ui 七档
- value：`{"base14Px":16,"base12Px":14,"base20Px":22}`
- evidence：`static`（baselineStatus：`static`）
- references：`typography.uiFontSizeBase`
- consumption：`src/client/zcode-tokens.ts --dsw-font-size-lg`
- deprecated：—

### `typography.fontSizeSm`

- description：text-ui 七档
- value：`{"base14Px":12,"base12Px":10,"base20Px":18}`
- evidence：`static`（baselineStatus：`static`）
- references：`typography.uiFontSizeBase`
- consumption：`src/client/zcode-tokens.ts --dsw-font-size-sm`
- deprecated：—

### `typography.fontSizeXl`

- description：text-ui 七档
- value：`{"base14Px":18,"base12Px":16,"base20Px":24}`
- evidence：`static`（baselineStatus：`static`）
- references：`typography.uiFontSizeBase`
- consumption：`src/client/zcode-tokens.ts --dsw-font-size-xl`
- deprecated：—

### `typography.fontSizeXs`

- description：text-ui 七档
- value：`{"base14Px":10,"base12Px":8,"base20Px":16}`
- evidence：`static`（baselineStatus：`static`）
- references：`typography.uiFontSizeBase`
- consumption：`src/client/zcode-tokens.ts --dsw-font-size-xs`
- deprecated：—

### `typography.uiFontSizeBase`

- description：界面全局可调基准，默认值
- value：`{"defaultPx":14,"minPx":12,"maxPx":20}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：`src/client/zcode-tokens.ts --dsw-font-size-base（当前固定 14px，不跟随宿主）`
- deprecated：—

## primitive / duration

### `motion.duration100`

- description：dialog 独立 duration-100 类 + data-closed:animate-out；不是连写变体
- value：`{"durationMs":100}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：`src/client/archive-confirm.ts ARCHIVE_EXIT_MS=100（数值一致，旧注释写法待修）`
- deprecated：—

### `motion.move`

- description：duration-200 + ease-out；侧栏 JS 与 switch 沙箱旁证
- value：`{"durationMs":200}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：`src/client/zcode-theme.ts --dcu-motion-move-duration/ease`, `src/client/CodexWorkspaceBrowser.tsx disclosure duration/ease`
- deprecated：—

### `motion.zcodeEnter`

- description：流式文字/聊天加载私有族，不是插件通用 enter 档
- value：`{"durationMs":260,"varRefsEach":2}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：`src/client/zcode-theme.ts --dcu-motion-enter 为 150ms/.2,0,0,1，已裁决不机械跟随`
- deprecated：—

### `motion.zcodeReveal`

- description：流式 reveal 私有族
- value：`{"durationMs":300,"varRefsEach":2}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：`当前 src/client 无同名消费；作为宿主角色存档`
- deprecated：—

## primitive / fontFamily

### `typography.fontMono`

- description：:root,:host 基档；ja/ko 有覆盖
- value：`{"runtimeFamily":null}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：`src/client/zcode-tokens.ts --dsh-font-family-code-default`
- deprecated：—

### `typography.fontSans`

- description：:root,:host 基档
- value：`{"runtimeFamily":null}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：`src/client/zcode-tokens.ts --dsw-font-family`
- deprecated：—

## primitive / fontWeight

### `typography.fontWeightBold`

- description：全局字重令牌；宿主用量低
- value：`{"weight":700}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：`当前 src/client 无 700 声明，差异已登记`
- deprecated：—

### `typography.fontWeightMedium`

- description：全局字重令牌
- value：`{"weight":500}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：`src/client font-weight:500 declarations`
- deprecated：—

### `typography.fontWeightNormal`

- description：全局字重令牌
- value：`{"weight":400}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：`src/client font-weight:400 declarations`
- deprecated：—

### `typography.fontWeightSemibold`

- description：全局字重令牌
- value：`{"weight":600}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：`src/client font-weight:600 declarations`, `settingsTitleLg`
- deprecated：—

## primitive / number

### `typography.leadingNormal`

- description：全局行高令牌
- value：`{"ratio":1.5,"at14Px":21}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：`src/client/conversation-layout.ts 21px（换算一致，px 不随字号缩放）`
- deprecated：—

### `typography.leadingRelaxed`

- description：全局行高令牌
- value：`{"ratio":1.625,"at14Px":22.75}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：`src/client 局部 line-height:1.625`
- deprecated：—

### `typography.leadingSnug`

- description：全局行高令牌
- value：`{"ratio":1.375}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：`src/client 行高以 px 为主，未建立对应令牌`
- deprecated：—

### `typography.leadingTight`

- description：全局行高令牌
- value：`{"ratio":1.25}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：`src/client 行高以 px 为主，未建立对应令牌`
- deprecated：—

### `typography.proseLineHeight`

- description：.prose 富文本；14px 基准
- value：`{"ratio":1.75,"at14Px":24.5}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：`src/client/conversation-layout.ts 24.5px / ZCODE_LINE_HEIGHT`
- deprecated：—

### `typography.trackingNormal`

- description：全局字距令牌
- value：`{"at14Px":0}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：`src/client letter-spacing:0/normal declarations`
- deprecated：—

### `typography.trackingTight`

- description：全局字距令牌
- value：`{"at14Px":-0.35,"at30Px":-0.75}`
- evidence：`static`（baselineStatus：`static+live-at30`）
- references：—
- consumption：`settingsTitleLg`, `src/client/conversation-layout.ts 0.025em wide 对应角色`
- deprecated：—

### `typography.trackingWide`

- description：全局字距令牌
- value：`{"at14Px":0.35}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：`src/client/conversation-layout.ts letter-spacing:0.025em`
- deprecated：—

## primitive / string

### `motion.easeOut`

- description：全局位移曲线；不是 --ease-in-out
- value：`{"timingFunction":"cubic-bezier(0,0,0.2,1)"}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：`src/client/zcode-theme.ts --dcu-motion-move-ease`
- deprecated：—

## semantic / color

### `colors.background`

- description：Zai light / dark
- value：`{"light":"#f8f8f8","dark":"#161616"}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：`src/client/zcode-tokens.ts ZCODE_LIGHT/ZCODE_DARK background aliases`, `docs/ZCODE-DESIGN.md`
- deprecated：—

### `colors.border`

- description：Zai light / dark
- value：`{"light":"rgba(13,13,13,0.102)","dark":"rgba(255,255,255,0.102)"}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：`src/client/zcode-tokens.ts border/scrollbar aliases`
- deprecated：—

### `colors.borderHover`

- description：Zai light / dark
- value：`{"light":"rgba(13,13,13,0.149)","dark":"rgba(255,255,255,0.149)"}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：`src/client/zcode-tokens.ts hover border aliases`, `src/client/zcode-tokens.ts --dsw-focus-ring-color`
- deprecated：—

### `colors.brand`

- description：Zai light / dark
- value：`{"light":"#000000","dark":"#ffffff"}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：`src/client/zcode-tokens.ts --dcu-primary mapping`
- deprecated：—

### `colors.card`

- description：Zai light / dark
- value：`{"light":"#ffffff","dark":"#2b2b2b"}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：`src/client/zcode-tokens.ts card aliases`
- deprecated：—

### `colors.destructive`

- description：Zai light / dark；状态填充档
- value：`{"light":"#e03131","dark":"#ff5c5c"}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：`src/client/zcode-tokens.ts state destructive fill`, `src/client/zcode-theme.ts state error text（AA 偏离另记）`
- deprecated：—

### `colors.foreground`

- description：Zai light / dark
- value：`{"lightApprox":"#171717","darkApprox":"#f5f5f5"}`
- evidence：`live`（baselineStatus：`live+static`）
- references：—
- consumption：`src/client/zcode-tokens.ts foreground aliases`, `src/client/settings-page-styles.ts`
- deprecated：—

### `colors.foregroundSubtle`

- description：Zai light / dark
- value：`{"lightAlpha":0.7,"darkAlpha":0.6,"lightLive":"rgba(23,23,23,0.702)","darkLive":null}`
- evidence：`static`（baselineStatus：`static+live-light-only`）
- references：—
- consumption：`src/client/zcode-tokens.ts secondary aliases`, `docs/LIVE-COMPARE-2026-12-02.md §二`
- deprecated：—

### `colors.foregroundSubtlest`

- description：Zai light / dark（不是 :root 基底的 40%/30%，也不是旧文档误写的 70%）
- value：`{"lightAlpha":0.4,"darkAlpha":0.3,"lightLive":"rgba(22,22,22,0.400)","darkLive":null}`
- evidence：`static`（baselineStatus：`static+live-light-only`）
- references：—
- consumption：`src/client/zcode-tokens.ts subtlest aliases`, `docs/HANDOFF.md §8.2`, `docs/LIVE-COMPARE-2026-12-02.md §二`
- deprecated：—

### `colors.iconBlue`

- description：Zai light / dark；--color-icon-blue = --color-terminal-bright-blue
- value：`{"light":"#0066dd","dark":"#80beff"}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：`src/client/zcode-tokens.ts --dsw-alias-icon-blue（亮 #0066dd / 暗 #80beff，与 terminal-blue 分角色）`
- deprecated：—

### `colors.input`

- description：Zai light / dark
- value：`{"light":"#ffffff","dark":"#2b2b2b"}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：`src/client/zcode-tokens.ts input aliases`
- deprecated：—

### `colors.menu`

- description：Zai light / dark
- value：`{"light":"#ffffff","dark":"#2b2b2b"}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：`src/client/zcode-tokens.ts --dsw-specific-menu`, `src/client/zcode-theme.ts --dcu-tip-bg`
- deprecated：—

### `colors.panel`

- description：Zai light / dark
- value：`{"light":"#ffffff","dark":"#202020"}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：`src/client/zcode-tokens.ts panel aliases`
- deprecated：—

### `colors.primary`

- description：Zai light / dark
- value：`{"light":"#000000","dark":"#ffffff"}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：`src/client/zcode-tokens.ts --dcu-primary mapping`
- deprecated：—

### `colors.selected`

- description：Zai light / dark
- value：`{"lightAlpha":0.051,"darkAlpha":0.102}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：`src/client/zcode-tokens.ts selected aliases`
- deprecated：—

### `colors.sidebar`

- description：Zai light / dark
- value：`{"light":"#f0f0f0","dark":"#161616"}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：`src/client/zcode-tokens.ts ZCODE_LIGHT/ZCODE_DARK sidebar aliases`
- deprecated：—

### `colors.success`

- description：Zai light / dark；状态填充档
- value：`{"light":"#1e8a3e","dark":"#46bf72"}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：`src/client/zcode-tokens.ts state success fill`, `src/client/zcode-theme.ts state success text（AA 偏离另记）`
- deprecated：—

### `colors.surface`

- description：Zai light / dark
- value：`{"lightAlpha":0.031,"darkAlpha":0.051}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：`src/client/zcode-tokens.ts surface aliases`, `src/client/zcode-tokens.ts --dsw-specific-bubble`
- deprecated：—

### `colors.terminalBlue`

- description：Zai light / dark；不是 --color-icon-blue
- value：`{"light":"#0b7fff","dark":"#4099ff"}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：`src/client/zcode-tokens.ts --dsw-focus-ring-color`, `src/client/zcode-theme.ts --dcu-focus（宿主最大宗焦点角色另为 border-hover）`
- deprecated：—

### `colors.tooltip`

- description：Zai light / dark
- value：`{"light":"#f0f0f0","dark":"#2b2b2b"}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：`src/client/zcode-tokens.ts tooltip aliases`, `src/client/zcode-theme.ts --dcu-tip-bg`
- deprecated：—

### `colors.tooltipForeground`

- description：Zai light / dark
- value：`{"light":"#0d0d0d","dark":"#f8f8f8"}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：`src/client/zcode-tokens.ts --dsw-alias-tooltip-label`
- deprecated：—

### `colors.userMessageBubble`

- description：Zai light / dark；v4 属性选择器，不是 --color-surface
- value：`{"lightAlpha":0.051,"darkAlpha":0.078}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：`src/client/zcode-tokens.ts --dsw-specific-bubble（rgba 0.05 / 0.08，与 0.051 / 0.078 为 8-bit 量化差）`
- deprecated：—

### `colors.warning`

- description：Zai light / dark；状态填充档
- value：`{"light":"#e07b00","dark":"#ff8a30"}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：`src/client/zcode-tokens.ts state warning fill`, `src/client/zcode-theme.ts state warning text（AA 偏离另记）`
- deprecated：—

## semantic / composite

### `typography.settingsTitle`

- description：设置页 H2；lg 断点以上；14px 基准
- value：`{"base14Px":24,"lineHeightPx":32,"fontWeight":600,"letterSpacingPx":-0.6}`
- evidence：`static`（baselineStatus：`static`）
- references：`typography.uiFontSizeBase`
- consumption：`src/client/zcode-tokens.ts --dsw-font-size-settings-title（base+10px=24px）`, `src/client/settings-page-styles.ts .dcu-settings-heading h1 消费该令牌`
- deprecated：—

### `typography.settingsTitleLg`

- description：设置页 H2；lg 断点以上；14px 基准
- value：`{"base14Px":30,"lineHeightPx":36,"fontWeight":600,"letterSpacingPx":-0.75}`
- evidence：`live`（baselineStatus：`live+static`）
- references：`typography.uiFontSizeBase`
- consumption：`src/client/zcode-tokens.ts --dsw-font-size-settings-title-lg（base+16px=30px）`, `src/client/settings-page-styles.ts @media(min-width:1024px) h1 消费该令牌`
- deprecated：—

## semantic / shadow

### `radii.shadow2xl`

- description：alert-dialog 使用 .shadow-2xl
- value：`{"alphaApprox":0.251}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：`src/client/archive-confirm.ts rgba(0,0,0,.25)（近似等价）`
- deprecated：—

### `radii.shadowMd`

- description：普通 dialog 使用 .shadow-md
- value：`{"alphaApprox":0.102}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：`src/client/zcode-theme.ts --dcu-tip-shadow（几何与 alpha 等价）`
- deprecated：—

### `radii.shadowSm`

- description：全局阴影声明；CSS 无 var 引用，实际同效果走 .shadow-sm 类
- value：`{"alphaApprox":0.102}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：referenceOnly：consumedBy 明确写着“对应 .shadow-md，不是本档”
- deprecated：—

## component / composite

### `components.composerThoughtSlider`

- description：宿主 composer 组件；插件未实现，不判缺陷
- value：`{"trackHeightPx":24,"thumbPx":28,"inputHeightPx":32,"inlineInsetPx":14}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：referenceOnly：DSH 无对应渲染面
- deprecated：—

### `components.pluginPageMarker`

- description：ZCode 设置 → 插件页活体识别；不是 data-plugin-panel
- value：`{"selector":"h2.text-ui-settings-title","requiresVisibleText":"插件","zcodeHasDataPluginPanel":false}`
- evidence：`live`（baselineStatus：`live`）
- references：—
- consumption：referenceOnly：活体识别标记，不是消费角色
- deprecated：—

### `components.settingsTitle`

- description：设置页 H2；插件/常规/外观三页 lg 活体
- value：`{"fontSizePx":30,"lineHeightPx":36,"fontWeight":600,"letterSpacingPx":-0.75,"color":"oklch(0.205 0 0)","liveViewport":[1728,1084]}`
- evidence：`live`（baselineStatus：`live+static`）
- references：`typography.settingsTitle`, `typography.settingsTitleLg`
- consumption：`src/client/zcode-tokens.ts --dsw-font-size-settings-title-lg（base+16px=30px）`, `src/client/settings-page-styles.ts .dcu-settings-heading h1（@media ≥1024px 消费 lg 档）`
- deprecated：—

## component / dimension

### `components.alertDialog`

- description：alert-dialog content
- value：`{"maxWidthPx":448,"paddingPx":20,"gapPx":20,"radiusPx":16,"exitMs":100,"backgroundAlpha":0.98}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：`src/client/archive-confirm.ts width/padding/radius/shadow/duration 已对齐；底色 100% vs 98% 待活体`
- deprecated：—

### `components.dialog`

- description：普通 dialog content
- value：`{"radiusPx":16,"paddingPx":16,"gapPx":16,"fontSizePx":14,"lineHeightPx":22.75,"exitMs":100}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：`src/client 对话框/归档确认设计对照`
- deprecated：—

### `components.installedGroupHeading`

- description：ZCode 插件页分组标题
- value：`{"fontSizePx":14,"lineHeightPx":21,"fontWeight":500,"heightPx":28,"gapPx":6,"y":181}`
- evidence：`live`（baselineStatus：`live+static`）
- references：—
- consumption：`src/client/settings-page-styles.ts 插件分组标题候选对照`
- deprecated：—

### `components.kbd`

- description：ZCode 实际 kbd 变体，不是 shadcn 默认
- value：`{"heightPx":16,"radiusPx":6,"paddingXPx":6,"fontSizePx":10,"fontWeight":500}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：`src/client/CodexSidebar.tsx .dcu-menu-kbd（几何对齐；min-width 16px 为插件自设）`
- deprecated：—

### `components.startupBadge`

- description：启动页独立标度
- value：`{"widthPx":96,"heightPx":96,"radiusPx":24,"shadowAlpha":0.2}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：`src/client/startup-splash.ts .dcu-splash-badge`
- deprecated：—

### `components.switchDefault`

- description：data-size=default；插件页活体
- value：`{"widthPx":32,"heightPx":18,"paddingPx":1,"thumbPx":16,"checkedTravelPx":14}`
- evidence：`live`（baselineStatus：`live+static`）
- references：—
- consumption：`src/client/settings-page-styles.ts .dcu-settings-switch（已对齐）`
- deprecated：—

### `components.turnNavigatorItem`

- description：宿主官方 v4-turn-navigator；data-testid 仍存在
- value：`{"itemWidthPx":24,"itemHeightPx":10,"tickWidthPx":8,"tickHeightPx":2,"radiusPx":4,"focusRingPx":2,"focusOffsetPx":2,"tickDurationMs":150}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：`src/client/official-turn-navigator.ts 锚点`, `src/client/TurnNavigator.tsx 自绘轨道（36×10/12×2，差异已登记）`
- deprecated：—

### `components.userBubble`

- description：v4 用户气泡；JSX 与后续 CSS 分支竞争，运行时终态未查证
- value：`{"defaultRadiusPx":12,"defaultTailRadiusPx":2,"squircleRadiusPx":24,"paddingXPx":16,"paddingYPx":12,"gapPx":8,"maxWidthPx":576}`
- evidence：`static`（baselineStatus：`static-runtime-unverified`）
- references：—
- consumption：`src/client/user-bubble-collapse.ts 折叠交互`, `src/client/conversation-layout.ts 气泡几何（宿主 .IzP3Va_userRow/.IzP3Va_userStack + [data-v4-user-input-bubble]）`
- deprecated：—

### `radii.workspacePanel`

- description：运行时 --workspace-panel-radius；平台分支，不是面板令牌
- value：`{"windowsPx":6,"macOS26PlusPx":12,"macOSOlderPx":6,"nonDesktopPx":12}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：`src/client/zcode-tokens.ts --dsw-radius-panel（16px，0 消费点，注释所称宿主 28px 未复现）`
- deprecated：—

### `spacing.conversationInset`

- description：会话列响应式内缩；运行时变量
- value：`{"basePx":16,"min800Px":48}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：`src/client/conversation-layout.ts 会话列宽度/内距候选角色`
- deprecated：—

## component / duration

### `motion.turnNavigatorEnter`

- description：轮次导航单组件；prefers-reduced-motion:no-preference
- value：`{"durationMs":180}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：`src/client/TurnNavigator.tsx 当前无 enter 动画，差异已登记`
- deprecated：—

## component / shadow

### `radii.startupBadgeShadow`

- description：启动页 96×96 徽标；独立于应用内圆角标度
- value：`{"alpha":0.2}`
- evidence：`static`（baselineStatus：`static`）
- references：—
- consumption：`src/client/startup-splash.ts .dcu-splash-badge（规范化后逐字一致）`
- deprecated：—

