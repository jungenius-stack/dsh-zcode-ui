# ZCode 4.2.1 设计规范（生成物，勿手改）

## 1. 生成物声明

> 本文件由 `scripts/generate-zcode-design.mjs` 从模型、组件矩阵、偏离登记与批准基线生成。
> 不要手改本文件；修改真源后重跑生成器，并用 `scripts/verify-zcode-design.mjs` 校验。

- 模型真源：`docs/design-language/model.json`
- 组件矩阵：`docs/design-language/components.json`
- 偏离真源：`docs/design-language/deviations.json`
- 批准基线：`docs/baselines/zcode-4.2.1.json`
- 旧覆盖矩阵已退役：`docs/COVERAGE-MATRIX.md` 仅作指路
- 历史归档：`docs/history/ZCODE-DESIGN-legacy.md`、`docs/history/COVERAGE-MATRIX-v2.2.0.md`

## 2. 输入与 SHA

| 输入 | SHA-256 |
| --- | --- |
| docs/design-language/model.json | d582dcfb12c2e0f35613ad1ea2469a2053fc53f08346e9ca4e6e60330a121899 |
| docs/design-language/components.json | a7cbc9f88478b84718236db42cb9eba1026915350cb523cd2ecf3bae216b6584 |
| docs/design-language/deviations.json | 337d8ae074e02c56c0e880ea9b5018d56a9f0a445a585ef1fda441cff0e3b5c0 |
| docs/baselines/zcode-4.2.1.json | 0ec4e78e06105b8e1d3343823702f0ad1f28b6d3e16394049e6fa7edcce5b983 |

## 3. 三层模型

| layer | 含义 | 角色数 |
| --- | --- | --- |
| primitive | 原始色板、字号刻度、间距基数、圆角刻度、动效时长与曲线 | 47 |
| semantic | background / foreground / border / interactive / focus / state / scrollbar 等用途角色 | 28 |
| component | 设置标题、按钮、气泡、菜单、侧栏、输入区、轮次导航等具体用途 | 15 |

当前 90 个角色，其中 6 个 referenceOnly。ID 与批准基线完全一致，不重命名。

### 3.1 排版总则与角色入口

排版角色见第 5 章；`--ui-font-size` 的相对刻度与 `typography.uiFontSizeBase` 是唯一基准。旧文档 §3.1 的引用统一到此入口。

## 4. 颜色角色

| 角色 ID | layer | type | value | evidence | references | consumption |
| --- | --- | --- | --- | --- | --- | --- |
| colors.background | semantic | color | {"light":"#f8f8f8","dark":"#161616"} | static | — | `src/client/zcode-tokens.ts ZCODE_LIGHT/ZCODE_DARK background aliases`、`docs/ZCODE-DESIGN.md` |
| colors.border | semantic | color | {"light":"rgba(13,13,13,0.102)","dark":"rgba(255,255,255,0.102)"} | static | — | `src/client/zcode-tokens.ts border/scrollbar aliases` |
| colors.borderHover | semantic | color | {"light":"rgba(13,13,13,0.149)","dark":"rgba(255,255,255,0.149)"} | static | — | `src/client/zcode-tokens.ts hover border aliases`、`src/client/zcode-tokens.ts --dsw-focus-ring-color` |
| colors.brand | semantic | color | {"light":"#000000","dark":"#ffffff"} | static | — | `src/client/zcode-tokens.ts --dcu-primary mapping` |
| colors.card | semantic | color | {"light":"#ffffff","dark":"#2b2b2b"} | static | — | `src/client/zcode-tokens.ts card aliases` |
| colors.destructive | semantic | color | {"light":"#e03131","dark":"#ff5c5c"} | static | — | `src/client/zcode-tokens.ts state destructive fill`、`src/client/zcode-theme.ts state error text（AA 偏离另记）` |
| colors.foreground | semantic | color | {"lightApprox":"#171717","darkApprox":"#f5f5f5"} | live | — | `src/client/zcode-tokens.ts foreground aliases`、`src/client/settings-page-styles.ts` |
| colors.foregroundSubtle | semantic | color | {"lightAlpha":0.7,"darkAlpha":0.6,"lightLive":"rgba(23,23,23,0.702)","darkLive":null} | static | — | `src/client/zcode-tokens.ts secondary aliases`、`docs/LIVE-COMPARE-2026-12-02.md §二` |
| colors.foregroundSubtlest | semantic | color | {"lightAlpha":0.4,"darkAlpha":0.3,"lightLive":"rgba(22,22,22,0.400)","darkLive":null} | static | — | `src/client/zcode-tokens.ts subtlest aliases`、`docs/HANDOFF.md §8.2`、`docs/LIVE-COMPARE-2026-12-02.md §二` |
| colors.iconBlue | semantic | color | {"light":"#0066dd","dark":"#80beff"} | static | — | `src/client/zcode-tokens.ts --dsw-alias-icon-blue（亮 #0066dd / 暗 #80beff，与 terminal-blue 分角色）` |
| colors.input | semantic | color | {"light":"#ffffff","dark":"#2b2b2b"} | static | — | `src/client/zcode-tokens.ts input aliases` |
| colors.menu | semantic | color | {"light":"#ffffff","dark":"#2b2b2b"} | static | — | `src/client/zcode-tokens.ts --dsw-specific-menu`、`src/client/zcode-theme.ts --dcu-tip-bg` |
| colors.panel | semantic | color | {"light":"#ffffff","dark":"#202020"} | static | — | `src/client/zcode-tokens.ts panel aliases` |
| colors.primary | semantic | color | {"light":"#000000","dark":"#ffffff"} | static | — | `src/client/zcode-tokens.ts --dcu-primary mapping` |
| colors.selected | semantic | color | {"lightAlpha":0.051,"darkAlpha":0.102} | static | — | `src/client/zcode-tokens.ts selected aliases` |
| colors.sidebar | semantic | color | {"light":"#f0f0f0","dark":"#161616"} | static | — | `src/client/zcode-tokens.ts ZCODE_LIGHT/ZCODE_DARK sidebar aliases` |
| colors.success | semantic | color | {"light":"#1e8a3e","dark":"#46bf72"} | static | — | `src/client/zcode-tokens.ts state success fill`、`src/client/zcode-theme.ts state success text（AA 偏离另记）` |
| colors.surface | semantic | color | {"lightAlpha":0.031,"darkAlpha":0.051} | static | — | `src/client/zcode-tokens.ts surface aliases`、`src/client/zcode-tokens.ts --dsw-specific-bubble` |
| colors.terminalBlue | semantic | color | {"light":"#0b7fff","dark":"#4099ff"} | static | — | `src/client/zcode-tokens.ts --dsw-focus-ring-color`、`src/client/zcode-theme.ts --dcu-focus（宿主最大宗焦点角色另为 border-hover）` |
| colors.tooltip | semantic | color | {"light":"#f0f0f0","dark":"#2b2b2b"} | static | — | `src/client/zcode-tokens.ts tooltip aliases`、`src/client/zcode-theme.ts --dcu-tip-bg` |
| colors.tooltipForeground | semantic | color | {"light":"#0d0d0d","dark":"#f8f8f8"} | static | — | `src/client/zcode-tokens.ts --dsw-alias-tooltip-label` |
| colors.userMessageBubble | semantic | color | {"lightAlpha":0.051,"darkAlpha":0.078} | static | — | `src/client/zcode-tokens.ts --dsw-specific-bubble（rgba 0.05 / 0.08，与 0.051 / 0.078 为 8-bit 量化差）` |
| colors.warning | semantic | color | {"light":"#e07b00","dark":"#ff8a30"} | static | — | `src/client/zcode-tokens.ts state warning fill`、`src/client/zcode-theme.ts state warning text（AA 偏离另记）` |

## 5. 排版角色

| 角色 ID | layer | type | value | evidence | references | consumption |
| --- | --- | --- | --- | --- | --- | --- |
| typography.fontMono | primitive | fontFamily | {"runtimeFamily":null} | static | — | `src/client/zcode-tokens.ts --dsh-font-family-code-default` |
| typography.fontSans | primitive | fontFamily | {"runtimeFamily":null} | static | — | `src/client/zcode-tokens.ts --dsw-font-family` |
| typography.fontSize2xs | primitive | dimension | {"base14Px":9,"base12Px":7,"base20Px":15} | static | typography.uiFontSizeBase | `src/client/zcode-tokens.ts --dsw-font-size-2xs` |
| typography.fontSizeBase | primitive | dimension | {"base14Px":14,"base12Px":12,"base20Px":20} | static | typography.uiFontSizeBase | `src/client/zcode-tokens.ts --dsw-font-size-base` |
| typography.fontSizeCaption | primitive | dimension | {"base14Px":13,"base12Px":11,"base20Px":19} | static | typography.uiFontSizeBase | `src/client/zcode-tokens.ts --dsw-font-size-caption` |
| typography.fontSizeLg | primitive | dimension | {"base14Px":16,"base12Px":14,"base20Px":22} | static | typography.uiFontSizeBase | `src/client/zcode-tokens.ts --dsw-font-size-lg` |
| typography.fontSizeSm | primitive | dimension | {"base14Px":12,"base12Px":10,"base20Px":18} | static | typography.uiFontSizeBase | `src/client/zcode-tokens.ts --dsw-font-size-sm` |
| typography.fontSizeXl | primitive | dimension | {"base14Px":18,"base12Px":16,"base20Px":24} | static | typography.uiFontSizeBase | `src/client/zcode-tokens.ts --dsw-font-size-xl` |
| typography.fontSizeXs | primitive | dimension | {"base14Px":10,"base12Px":8,"base20Px":16} | static | typography.uiFontSizeBase | `src/client/zcode-tokens.ts --dsw-font-size-xs` |
| typography.fontWeightBold | primitive | fontWeight | {"weight":700} | static | — | `当前 src/client 无 700 声明，差异已登记` |
| typography.fontWeightMedium | primitive | fontWeight | {"weight":500} | static | — | `src/client font-weight:500 declarations` |
| typography.fontWeightNormal | primitive | fontWeight | {"weight":400} | static | — | `src/client font-weight:400 declarations` |
| typography.fontWeightSemibold | primitive | fontWeight | {"weight":600} | static | — | `src/client font-weight:600 declarations`、`settingsTitleLg` |
| typography.leadingNormal | primitive | number | {"ratio":1.5,"at14Px":21} | static | — | `src/client/conversation-layout.ts 21px（换算一致，px 不随字号缩放）` |
| typography.leadingRelaxed | primitive | number | {"ratio":1.625,"at14Px":22.75} | static | — | `src/client 局部 line-height:1.625` |
| typography.leadingSnug | primitive | number | {"ratio":1.375} | static | — | `src/client 行高以 px 为主，未建立对应令牌` |
| typography.leadingTight | primitive | number | {"ratio":1.25} | static | — | `src/client 行高以 px 为主，未建立对应令牌` |
| typography.proseLineHeight | primitive | number | {"ratio":1.75,"at14Px":24.5} | static | — | `src/client/conversation-layout.ts 24.5px / ZCODE_LINE_HEIGHT` |
| typography.settingsTitle | semantic | composite | {"base14Px":24,"lineHeightPx":32,"fontWeight":600,"letterSpacingPx":-0.6} | static | typography.uiFontSizeBase | `src/client/zcode-tokens.ts --dsw-font-size-settings-title（base+10px=24px）`、`src/client/settings-page-styles.ts .dcu-settings-heading h1 消费该令牌` |
| typography.settingsTitleLg | semantic | composite | {"base14Px":30,"lineHeightPx":36,"fontWeight":600,"letterSpacingPx":-0.75} | live | typography.uiFontSizeBase | `src/client/zcode-tokens.ts --dsw-font-size-settings-title-lg（base+16px=30px）`、`src/client/settings-page-styles.ts @media(min-width:1024px) h1 消费该令牌` |
| typography.trackingNormal | primitive | number | {"at14Px":0} | static | — | `src/client letter-spacing:0/normal declarations` |
| typography.trackingTight | primitive | number | {"at14Px":-0.35,"at30Px":-0.75} | static | — | `settingsTitleLg`、`src/client/conversation-layout.ts 0.025em wide 对应角色` |
| typography.trackingWide | primitive | number | {"at14Px":0.35} | static | — | `src/client/conversation-layout.ts letter-spacing:0.025em` |
| typography.uiFontSizeBase | primitive | dimension | {"defaultPx":14,"minPx":12,"maxPx":20} | static | — | `src/client/zcode-tokens.ts --dsw-font-size-base:var(--ui-font-size,14px)` |

## 6. 间距、圆角与阴影

### 6.1 间距

| 角色 ID | layer | type | value | evidence | references | consumption |
| --- | --- | --- | --- | --- | --- | --- |
| spacing.base | primitive | dimension | {"px":4,"varRefs":936,"calcMultiplierDeclarations":925,"distinctMultipliers":69} | static | — | `src/client/zcode-theme.ts --dcu-space-1/2/3/4/6 = 4/8/12/16/24px` |
| spacing.conversationInset | component | dimension | {"basePx":16,"min800Px":48} | static | — | `src/client/conversation-layout.ts 会话列宽度/内距候选角色` |
| spacing.four | primitive | dimension | {"px":16} | static | — | `src/client/zcode-theme.ts --dcu-space-4` |
| spacing.half | primitive | dimension | {"px":2} | static | — | `src/client 2px 光学/发丝级间距` |
| spacing.one | primitive | dimension | {"px":4} | static | — | `src/client/zcode-theme.ts --dcu-space-1` |
| spacing.oneAndHalf | primitive | dimension | {"px":6} | static | — | `src/client 6px 间距（如键帽 px-1.5）` |
| spacing.six | primitive | dimension | {"px":24} | static | — | `src/client/zcode-theme.ts --dcu-space-6` |
| spacing.three | primitive | dimension | {"px":12} | static | — | `src/client/zcode-theme.ts --dcu-space-3` |
| spacing.two | primitive | dimension | {"px":8} | static | — | `src/client/zcode-theme.ts --dcu-space-2` |

### 6.2 圆角

| 角色 ID | layer | type | value | evidence | references | consumption |
| --- | --- | --- | --- | --- | --- | --- |
| radii.2xl | primitive | dimension | {"px":16} | static | — | `src/client/zcode-tokens.ts --dsw-radius-2xl`、`src/client/archive-confirm.ts` |
| radii.3xl | primitive | dimension | {"px":24} | static | — | `src/client/startup-splash.ts .dcu-splash-badge（字面量 24px）`、`当前无 --dsw-radius-3xl 令牌` |
| radii.full | primitive | composite | {"visualIntent":"pill/circle","numericEquivalence":false} | static | — | `src/client switch 999px`、`src/client/CodexSidebar.tsx 搜索胶囊 9999px` |
| radii.lg | primitive | dimension | {"px":8} | static | — | `src/client/zcode-tokens.ts --dsw-radius-lg` |
| radii.md | primitive | dimension | {"px":6} | static | — | `src/client/zcode-tokens.ts --dsw-radius-md` |
| radii.sm | primitive | dimension | {"px":4} | static | — | `src/client/zcode-tokens.ts --dsw-radius-sm`、`src/client/CodexSidebar.tsx .dcu-menu-kbd` |
| radii.workspacePanel | component | dimension | {"windowsPx":6,"macOS26PlusPx":12,"macOSOlderPx":6,"nonDesktopPx":12} | static | — | referenceOnly：原生窗口框，插件不渲染；16px 弹层令牌是另一角色 |
| radii.xl | primitive | dimension | {"px":12} | static | — | `src/client/zcode-tokens.ts --dsw-radius-xl`、`userBubble 默认类` |
| radii.xs | primitive | dimension | {"px":2} | static | — | `src/client/zcode-tokens.ts --dsw-radius-xs` |

### 6.3 阴影

| 角色 ID | layer | type | value | evidence | references | consumption |
| --- | --- | --- | --- | --- | --- | --- |
| radii.shadow2xl | semantic | shadow | {"alphaApprox":0.251} | static | — | `src/client/archive-confirm.ts rgba(0,0,0,.25)（近似等价）` |
| radii.shadowMd | semantic | shadow | {"alphaApprox":0.102} | static | — | `src/client/zcode-theme.ts --dcu-tip-shadow（几何与 alpha 等价）` |
| radii.shadowSm | semantic | shadow | {"alphaApprox":0.102} | static | — | referenceOnly：consumedBy 明确写着“对应 .shadow-md，不是本档” |
| radii.startupBadgeShadow | component | shadow | {"alpha":0.2} | static | — | `src/client/startup-splash.ts .dcu-splash-badge（规范化后逐字一致）` |

### 6.4 图标与几何入口

图标实现见 `src/client/zcode-icons.tsx`；旧文档 §6.1 的图标基线说明归档在 `docs/history/ZCODE-DESIGN-legacy.md`。

## 7. 动效角色

| 角色 ID | layer | type | value | evidence | references | consumption |
| --- | --- | --- | --- | --- | --- | --- |
| motion.collapse | primitive | composite | {"durationMs":300,"browserDefaultEasing":"cubic-bezier(.42,0,.58,1)"} | static | — | `src/client/zcode-theme.ts --dcu-motion-collapse-duration/ease` |
| motion.defaultTransition | primitive | composite | {"durationMs":150,"timingFunction":"cubic-bezier(0.4,0,0.2,1)"} | static | — | `src/client/zcode-theme.ts --dcu-motion-feedback-duration/ease` |
| motion.duration100 | primitive | duration | {"durationMs":100} | static | — | `src/client/archive-confirm.ts ARCHIVE_EXIT_MS=100（数值一致，旧注释写法待修）` |
| motion.easeOut | primitive | string | {"timingFunction":"cubic-bezier(0,0,0.2,1)"} | static | — | `src/client/zcode-theme.ts --dcu-motion-move-ease` |
| motion.move | primitive | duration | {"durationMs":200} | static | — | `src/client/zcode-theme.ts --dcu-motion-move-duration/ease`、`src/client/CodexWorkspaceBrowser.tsx disclosure duration/ease` |
| motion.reducedMotion | primitive | composite | {"cssBlocks":22,"jsOccurrences":28} | static | — | referenceOnly：命中次数元数据，不是消费角色 |
| motion.turnNavigatorEnter | component | duration | {"durationMs":180} | static | — | `src/client/TurnNavigator.tsx 当前无 enter 动画，差异已登记` |
| motion.workflowMotion | primitive | composite | {"fastMs":120,"baseMs":160,"enterMs":200,"inkMs":320,"beatMs":1600,"easeVarRefs":53} | static | — | referenceOnly：当前未复刻 |
| motion.zcodeEnter | primitive | duration | {"durationMs":260,"varRefsEach":2} | static | — | `src/client/zcode-theme.ts --dcu-motion-enter 为 150ms/.2,0,0,1，已裁决不机械跟随` |
| motion.zcodeReveal | primitive | duration | {"durationMs":300,"varRefsEach":2} | static | — | `当前 src/client 无同名消费；作为宿主角色存档` |

### 7.1 动效范围与 reduced-motion

动效只覆盖角色表中登记的意图档；`motion.reducedMotion` 是命中次数元数据，不是消费角色。旧文档 §7.1 的范围说明归档在历史文件。

## 8. 六个 P0 组件与状态覆盖

| 组件 | applicable | N/A | full | partial | none | gap 数 |
| --- | --- | --- | --- | --- | --- | --- |
| settings-page | 8 | 2 | 6 | 2 | 0 | 2 |
| sidebar | 10 | 0 | 9 | 1 | 0 | 2 |
| composer | 7 | 3 | 6 | 1 | 0 | 3 |
| user-bubble | 5 | 5 | 3 | 2 | 0 | 2 |
| tool-menu | 6 | 4 | 3 | 3 | 0 | 3 |
| turn-navigator | 6 | 4 | 6 | 0 | 0 | 1 |

### 8.1 状态明细

| 组件 | 状态 | 适用 | target | coverage | gap / N/A 理由 |
| --- | --- | --- | --- | --- | --- |
| settings-page | default | ✅ | [data-dcu-settings-page] | full | — |
| settings-page | hover | ✅ | .dcu-settings-link:hover | partial | 设置导航 hover 无专门交互测试 |
| settings-page | focus | ✅ | .dcu-settings-link:focus-visible | full | — |
| settings-page | disabled | ✅ | .dcu-settings-switch:disabled | full | — |
| settings-page | loading | ✅ | .dcu-connector-skeleton | partial | 设置子区加载骨架无专门测试 |
| settings-page | empty | ✅ | .dcu-settings-empty | full | — |
| settings-page | error | ✅ | .dcu-about-message[data-error=true] | full | — |
| settings-page | selected | ✅ | .dcu-settings-link[aria-current=page] | full | — |
| settings-page | expanded | N/A | — | none | 页面打开/关闭属于路由与挂载生命周期，aria-expanded 属于触发按钮 |
| settings-page | collapsed | N/A | — | none | 页面打开/关闭属于路由与挂载生命周期，aria-expanded 属于触发按钮 |
| sidebar | default | ✅ | .dcu-root | full | — |
| sidebar | hover | ✅ | .dcu-wb-session:hover | full | — |
| sidebar | focus | ✅ | .dcu-wb-session:focus-visible | full | — |
| sidebar | disabled | ✅ | .dcu-menu button:disabled | partial | 侧栏禁用菜单项无专门测试 |
| sidebar | loading | ✅ | .dcu-wb-running,.dcu-wb-pending | full | — |
| sidebar | empty | ✅ | .dcu-wb-empty | full | — |
| sidebar | error | ✅ | .dcu-wb-error[role=alert] | full | — |
| sidebar | selected | ✅ | .dcu-wb-session[aria-selected=true] | full | 项目当前态以 aria-expanded 表达，未伪造项目 aria-selected |
| sidebar | expanded | ✅ | .dcu-expanded-shell,.dcu-wb-project-head[aria-expanded=true] | full | — |
| sidebar | collapsed | ✅ | .dcu-root.dcu-compact,.dcu-wb-project-head[aria-expanded=false] | full | — |
| composer | default | ✅ | [data-composer-card] | full | — |
| composer | hover | ✅ | [data-composer-card] button[class*="_add"]:hover | full | — |
| composer | focus | ✅ | [data-composer-card] :is(button,select):focus-visible | full | — |
| composer | disabled | ✅ | [data-composer-card] button[class$=_primary]:disabled | partial | 发送键 disabled 无专门交互测试 |
| composer | loading | ✅ | [data-composer-card] | full | 宿主 phase 尚未映射到 root aria-busy；测试覆盖 phase，不覆盖 DOM 状态 |
| composer | empty | ✅ | [data-composer-card] [data-input-scroll] | full | — |
| composer | error | ✅ | [data-composer-card] | full | claimed 状态无专用错误 DOM/aria 映射 |
| composer | selected | N/A | — | none | 当前权限模式是子 chip 的状态，不是输入区根组件状态 |
| composer | expanded | N/A | — | none | 输入区随内容自适应增高，没有展开/折叠结构；附件轨道与工具菜单是子组件 |
| composer | collapsed | N/A | — | none | 输入区随内容自适应增高，没有展开/折叠结构；附件轨道与工具菜单是子组件 |
| user-bubble | default | ✅ | [data-v4-user-input-bubble] | full | — |
| user-bubble | hover | ✅ | .dcu-bubble-toggle:hover | partial | toggle hover 无专门交互测试 |
| user-bubble | focus | ✅ | .dcu-bubble-toggle:focus-visible | partial | 缺 focus-visible 样式；无焦点态测试 |
| user-bubble | disabled | N/A | — | none | toggle 无 disabled 分支，气泡本体是展示容器 |
| user-bubble | loading | N/A | — | none | 用户消息提交后才出现，无流式/加载分支 |
| user-bubble | empty | N/A | — | none | 由已提交的用户消息创建；仅附件消息也有内容，不是空气泡 |
| user-bubble | error | N/A | — | none | 错误/重试行属于宿主消息结构，不是 v4 用户气泡组件状态 |
| user-bubble | selected | N/A | — | none | 无组件选中态；原生文本选择不算组件状态 |
| user-bubble | expanded | ✅ | [data-v4-user-input-bubble][data-dcu-bubble-state=expanded] | full | — |
| user-bubble | collapsed | ✅ | [data-v4-user-input-bubble][data-dcu-bubble-state=collapsed] | full | — |
| tool-menu | default | ✅ | [data-dcu-tool-menu] | full | — |
| tool-menu | hover | ✅ | [data-dcu-tool-menu] [role=menuitem]:hover | partial | 菜单项 hover 无专门交互测试 |
| tool-menu | focus | ✅ | [data-dcu-tool-filter]:focus-visible | full | — |
| tool-menu | disabled | ✅ | [data-dcu-tool-menu] :is([role=menuitem],[role=option]):disabled | partial | 禁用菜单项无专门测试 |
| tool-menu | loading | N/A | — | none | 菜单无加载分支 |
| tool-menu | empty | ✅ | [data-dcu-tool-empty] | partial | 过滤空态无专门测试 |
| tool-menu | error | N/A | — | none | 菜单无错误分支 |
| tool-menu | selected | ✅ | [data-dcu-tool-menu] [aria-selected=true],[data-dcu-tool-menu] [aria-checked=true] | full | — |
| tool-menu | expanded | N/A | — | none | 菜单是临时浮层，开/关由触发器管理，菜单本体无 disclosure 结构 |
| tool-menu | collapsed | N/A | — | none | 菜单是临时浮层，开/关由触发器管理，菜单本体无 disclosure 结构 |
| turn-navigator | default | ✅ | [data-dcu-official-turn-navigator],.dcu-turn-navigator | full | — |
| turn-navigator | hover | ✅ | [data-dcu-official-turn-navigator] button:hover,.dcu-turn-link:hover | full | — |
| turn-navigator | focus | ✅ | [data-dcu-official-turn-navigator] button:focus-visible,.dcu-turn-link:focus-visible | full | — |
| turn-navigator | disabled | N/A | — | none | 轮次按钮无 disabled 状态 |
| turn-navigator | loading | ✅ | [data-dcu-official-turn-navigator][aria-busy=true] | full | — |
| turn-navigator | empty | ✅ | [data-dcu-official-turn-empty] | full | 自绘空态返回 null，无可见/可访问空提示 |
| turn-navigator | error | N/A | — | none | 导航不渲染错误；聊天错误在其他组件 |
| turn-navigator | selected | ✅ | [data-dcu-official-turn-navigator] button[aria-current],.dcu-turn-link[aria-current] | full | — |
| turn-navigator | expanded | N/A | — | none | 无 disclosure 结构；hover 预览浮层不算展开/折叠 |
| turn-navigator | collapsed | N/A | — | none | 无 disclosure 结构；hover 预览浮层不算展开/折叠 |

## 9. 侧栏灰阶与几何（兼容入口）

旧源码与注释中的 `docs/ZCODE-DESIGN.md §9` 指侧栏灰阶与几何。当前真源是第 4 章颜色角色、第 8 章组件矩阵与 `src/client/CodexSidebar.tsx`；旧 §9 的提取说明归档在 `docs/history/ZCODE-DESIGN-legacy.md`。

### 9.3 色阶按实际底色取值

次级/最弱文字与侧栏灰阶的 AA 偏离见 D-002；当前角色值以 model 为准，不再在本文复制第二套色阶。

## 10. 外来内容契约（兼容入口）

旧源码与注释中的 `docs/ZCODE-DESIGN.md §10` 指外来内容契约。当前实现与契约正文见 `src/client/foreign-content-contract.ts`；旧 §10 说明归档在 `docs/history/ZCODE-DESIGN-legacy.md`。

## 11. active deviation 摘要

| ID | 标题 | 类别 | 角色 | 组件 | reviewBy | 解决/退役条件 |
| --- | --- | --- | --- | --- | --- | --- |
| D-001 | 焦点环使用 terminal-blue 高对比方案 | deviation | colors.terminalBlue、colors.borderHover | settings-page、sidebar、composer、user-bubble、tool-menu、turn-navigator | 2027-03-31 | ZCode 焦点语义统一，或插件证明同等可读性后复核。 |
| D-002 | AA 色彩阶梯：次级/最弱文字、侧栏灰阶、状态文字 | deviation | colors.foregroundSubtle、colors.foregroundSubtlest、colors.sidebar、colors.success、colors.warning、colors.destructive | settings-page、sidebar、composer、user-bubble、tool-menu、turn-navigator | 2027-03-31 | 重新完成双主题全角色对比度矩阵，并批准任何向上游值靠拢的变更。 |
| D-003 | 插件页标题文案保留“插件配置” | deviation | components.settingsTitle、typography.settingsTitle | settings-page | 2027-03-31 | 产品明确决定逐字复制 ZCode 时移除。 |
| D-004 | 侧栏固定 264px | deviation | — | sidebar | 2027-03-31 | DSH 侧栏布局重做后重新评估。 |
| D-005 | 单行省略：标题 ellipsis、工具摘要保持单行 | deviation | — | sidebar | 2027-03-31 | 用户重新评估行密度，或宿主提供不改变布局的渐隐/截断能力时复核。 |
| D-006 | 工具卡限高与字号优先宿主/用户设置 | deviation | — | — | 2027-03-31 | 用户调整密度决策，或宿主代码字号设置与 ZCode 统一后复核。 |
| D-007 | zcodeEnter 不机械跟随 260ms 曲线 | deviation | motion.zcodeEnter | — | 2027-03-31 | 动效体系统一或用户明确要求逐值复刻时复核。 |
| D-008 | 用户气泡折叠钮位置适配 DSH 动作行 | deviation | components.userBubble | user-bubble | 2027-03-31 | DSH 用户气泡结构不再带常驻动作行，或用户接受 ZCode 式覆盖位置时复核。 |
| D-009 | 设置页布局：无 scrollbar gutter、内容列 864px | deviation | — | settings-page | 2027-03-31 | 宿主滚动条占位模型变化，或用户决定逐值同构 896px 时复核。 |
| D-010 | 侧栏运行/待处理状态定位与颜色 | deviation | colors.foregroundSubtle、colors.selected | sidebar | 2027-03-31 | 侧栏状态槽架构重做或用户接受位置迁移时复核。 |
| D-011 | 空置顶容器不可聚焦且 hover 边框 16% | deviation | colors.borderHover、radii.lg | sidebar | 2027-03-31 | 树键盘契约允许独立焦点目标，或宿主提供 15% 边框档时复核。 |
| D-012 | 官方轮次导航不设内部滚动 | deviation | components.turnNavigatorItem | turn-navigator | 2027-03-31 | 预览浮层移出 nav 或宿主改成 body 级浮层后复核。 |
| D-013 | 工具卡背景不落 ZCode 死类 | deviation | — | — | 2027-03-31 | ZCode 修复 bg-muted/15 死类并出现可用 --color-muted 后重新裁决。 |
| D-021 | 设置标题窄屏活体证据缺失 | verification-gap | typography.settingsTitle、components.settingsTitle | settings-page | 2026-12-31 | 补采 ZCode 窄屏设置页并与插件逐值比对。 |
| D-022 | AlertDialog 背景 98% 待活体 | verification-gap | components.alertDialog | — | 2026-12-31 | 活体测量 ZCode 与 DSH 对话框背景 alpha，并决定是否改为 98%。 |
| D-023 | 待处理胶囊 data-state 语义不一致 | verification-gap | — | sidebar | 2026-12-31 | 同步修改 data-state 与测试，确认 success 语义后关闭。 |
| D-024 | 权限菜单 R4 缺独有锚点 | verification-gap | — | tool-menu | 2026-12-31 | 确认权限菜单独有锚点并重做宽度收窄，或正式接受当前行为。 |
| D-025 | 轮次导航 loading 近似与 enter 动效缺口 | verification-gap | components.turnNavigatorItem、motion.turnNavigatorEnter | turn-navigator | 2026-12-31 | 宿主暴露真实水合状态，并决定实现或正式排除 enter 动效。 |
| D-026 | 链接 hover 态未活体采样 | verification-gap | colors.iconBlue | — | 2026-12-31 | 补采 ZCode 与 DSH 链接 hover 态并记录。 |
| D-027 | 官方导航互斥边界会出现“两条都没有” | verification-gap | components.turnNavigatorItem | turn-navigator | 2026-12-31 | 修复互斥条件并补边界回归测试。 |
| D-028 | fontWeightBold 无 700 消费证据 | verification-gap | typography.fontWeightBold | — | 2026-12-31 | 确认 700 是否为当前组件必需；补消费/证据或正式排除。 |
| D-040 | 根节点/body/head 替换未在当前宿主观测到，3.4-5 根重绑暂缓 | verification-gap | — | — | 2026-12-31 | 宿主版本变化，或任何场景观测到 documentElement/body/head 替换时重测；若真实发生，只对实际受影响模块补最小重绑。 |
| D-041 | composer loading 无独立可访问忙碌态 | verification-gap | — | composer | 2026-12-31 | 宿主提供独立 loading 信号并登记为锚点，或正式登记 settling 且能区分 loading 与 parentAvailabilityPending。 |

## 12. 宿主锚点清单（兼容入口）

旧源码与注释中的 `docs/ZCODE-DESIGN.md §12` 指宿主锚点清单。当前唯一真源是 `src/client/host-anchor-contract.ts` 的 `HOST_ANCHOR_GROUPS` 与 `UNCHECKED_HOST_ANCHORS`；旧 §12 归档在 `docs/history/ZCODE-DESIGN-legacy.md`。

## 13. 证据与批准记录入口

| 项 | 值 |
| --- | --- |
| 批准基线 | docs/baselines/zcode-4.2.1.json |
| baseline SHA-256 | 0ec4e78e06105b8e1d3343823702f0ad1f28b6d3e16394049e6fa7edcce5b983 |
| 证据清单 | docs/baselines/evidence/2026-12-28/evidence-manifest.json |
| evidence manifest SHA-256 | 8c1a381f667701e61cebcb30baba82d8d652a8693be7f7e9761957ec7fe182ab |
| 批准记录 | docs/baselines/approvals/2026-12-28.json |
| approval ID | owner-approved-2026-12-28-zcode-4.2.1-rebaseline |
| approvedBy / approvedAt | jungenius-stack / 2026-12-28 |
| asar SHA-256 | e2b3ef59732d81ff0f2d0e232e8edf37ce21cdd55c0331499896ce184542fd34 |
| asar styles | /out/renderer/assets/styles-BkfqZoBi.css (494688 B, 1bb0510d057bbd5df02ae772b020b294699d2d2aa4acb528fa30877b5c9b998a) |

## 14. 生成文档入口

- 覆盖表：`docs/design-language/generated/coverage.md`
- 缺口：`docs/design-language/generated/gaps.md`
- 指标：`docs/design-language/generated/metrics.json`
- 令牌：`docs/design-language/generated/tokens.md`
- 偏离登记：`docs/DEVIATIONS.md`（由 `deviations.json` 生成）
