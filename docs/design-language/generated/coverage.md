# 覆盖率（生成物，勿手改）

> 由 `scripts/generate-design-docs.mjs` 从 `model.json` + `components.json` 生成。

## 汇总

- 角色：90 总计 / 6 referenceOnly / 84 consumable
- 组件状态：60 总计 / 42 applicable / 18 N/A
- 覆盖：33 full / 9 partial / 0 applicable none
- applicableCoverage=0.785714；evidenceCoverage=1；testCoverage=0.785714

## 角色覆盖

| 角色 ID | layer | type | evidence | 被组件状态引用 | 消费点 |
| --- | --- | --- | --- | --- | --- |
| colors.background | semantic | color | static | ✅ | `src/client/zcode-tokens.ts ZCODE_LIGHT/ZCODE_DARK background aliases`, `docs/ZCODE-DESIGN.md` |
| colors.border | semantic | color | static | ✅ | `src/client/zcode-tokens.ts border/scrollbar aliases` |
| colors.borderHover | semantic | color | static | — | `src/client/zcode-tokens.ts hover border aliases`, `src/client/zcode-tokens.ts --dsw-focus-ring-color` |
| colors.brand | semantic | color | static | — | `src/client/zcode-tokens.ts --dcu-primary mapping` |
| colors.card | semantic | color | static | — | `src/client/zcode-tokens.ts card aliases` |
| colors.destructive | semantic | color | static | ✅ | `src/client/zcode-tokens.ts state destructive fill`, `src/client/zcode-theme.ts state error text（AA 偏离另记）` |
| colors.foreground | semantic | color | live | ✅ | `src/client/zcode-tokens.ts foreground aliases`, `src/client/settings-page-styles.ts` |
| colors.foregroundSubtle | semantic | color | static | ✅ | `src/client/zcode-tokens.ts secondary aliases`, `docs/LIVE-COMPARE-2026-12-02.md §二` |
| colors.foregroundSubtlest | semantic | color | static | — | `src/client/zcode-tokens.ts subtlest aliases`, `docs/HANDOFF.md §8.2`, `docs/LIVE-COMPARE-2026-12-02.md §二` |
| colors.iconBlue | semantic | color | static | — | `src/client/zcode-tokens.ts --dsw-alias-icon-blue（亮 #0066dd / 暗 #80beff，与 terminal-blue 分角色）` |
| colors.input | semantic | color | static | ✅ | `src/client/zcode-tokens.ts input aliases` |
| colors.menu | semantic | color | static | ✅ | `src/client/zcode-tokens.ts --dsw-specific-menu`, `src/client/zcode-theme.ts --dcu-tip-bg` |
| colors.panel | semantic | color | static | ✅ | `src/client/zcode-tokens.ts panel aliases` |
| colors.primary | semantic | color | static | — | `src/client/zcode-tokens.ts --dcu-primary mapping` |
| colors.selected | semantic | color | static | ✅ | `src/client/zcode-tokens.ts selected aliases` |
| colors.sidebar | semantic | color | static | ✅ | `src/client/zcode-tokens.ts ZCODE_LIGHT/ZCODE_DARK sidebar aliases` |
| colors.success | semantic | color | static | — | `src/client/zcode-tokens.ts state success fill`, `src/client/zcode-theme.ts state success text（AA 偏离另记）` |
| colors.surface | semantic | color | static | ✅ | `src/client/zcode-tokens.ts surface aliases`, `src/client/zcode-tokens.ts --dsw-specific-bubble` |
| colors.terminalBlue | semantic | color | static | ✅ | `src/client/zcode-tokens.ts --dsw-focus-ring-color`, `src/client/zcode-theme.ts --dcu-focus（宿主最大宗焦点角色另为 border-hover）` |
| colors.tooltip | semantic | color | static | — | `src/client/zcode-tokens.ts tooltip aliases`, `src/client/zcode-theme.ts --dcu-tip-bg` |
| colors.tooltipForeground | semantic | color | static | — | `src/client/zcode-tokens.ts --dsw-alias-tooltip-label` |
| colors.userMessageBubble | semantic | color | static | ✅ | `src/client/zcode-tokens.ts --dsw-specific-bubble（rgba 0.05 / 0.08，与 0.051 / 0.078 为 8-bit 量化差）` |
| colors.warning | semantic | color | static | — | `src/client/zcode-tokens.ts state warning fill`, `src/client/zcode-theme.ts state warning text（AA 偏离另记）` |
| components.alertDialog | component | dimension | static | — | `src/client/archive-confirm.ts width/padding/radius/shadow/duration 已对齐；底色 100% vs 98% 待活体` |
| components.composerThoughtSlider | component | composite | static | — | referenceOnly：DSH 无对应渲染面 |
| components.dialog | component | dimension | static | — | `src/client 对话框/归档确认设计对照` |
| components.installedGroupHeading | component | dimension | live | — | `src/client/settings-page-styles.ts 插件分组标题候选对照` |
| components.kbd | component | dimension | static | — | `src/client/CodexSidebar.tsx .dcu-menu-kbd（几何对齐；min-width 16px 为插件自设）` |
| components.pluginPageMarker | component | composite | live | — | referenceOnly：活体识别标记，不是消费角色 |
| components.settingsTitle | component | composite | live | — | `src/client/zcode-tokens.ts --dsw-font-size-settings-title-lg（base+16px=30px）`, `src/client/settings-page-styles.ts .dcu-settings-heading h1（@media ≥1024px 消费 lg 档）` |
| components.startupBadge | component | dimension | static | — | `src/client/startup-splash.ts .dcu-splash-badge` |
| components.switchDefault | component | dimension | live | — | `src/client/settings-page-styles.ts .dcu-settings-switch（已对齐）` |
| components.turnNavigatorItem | component | dimension | static | ✅ | `src/client/official-turn-navigator.ts 锚点`, `src/client/TurnNavigator.tsx 自绘轨道（24×10/8×2，与基线 computed 一致）` |
| components.userBubble | component | dimension | static | — | `src/client/user-bubble-collapse.ts 折叠交互`, `src/client/conversation-layout.ts 气泡几何（宿主 .IzP3Va_userRow/.IzP3Va_userStack + [data-v4-user-input-bubble]）` |
| motion.collapse | primitive | composite | static | ✅ | `src/client/zcode-theme.ts --dcu-motion-collapse-duration/ease` |
| motion.defaultTransition | primitive | composite | static | ✅ | `src/client/zcode-theme.ts --dcu-motion-feedback-duration/ease` |
| motion.duration100 | primitive | duration | static | — | `src/client/archive-confirm.ts ARCHIVE_EXIT_MS=100（数值一致，旧注释写法待修）` |
| motion.easeOut | primitive | string | static | — | `src/client/zcode-theme.ts --dcu-motion-move-ease` |
| motion.move | primitive | duration | static | — | `src/client/zcode-theme.ts --dcu-motion-move-duration/ease`, `src/client/CodexWorkspaceBrowser.tsx disclosure duration/ease` |
| motion.reducedMotion | primitive | composite | static | — | referenceOnly：命中次数元数据，不是消费角色 |
| motion.turnNavigatorEnter | component | duration | static | ✅ | `src/client/TurnNavigator.tsx 当前无 enter 动画，差异已登记` |
| motion.workflowMotion | primitive | composite | static | — | referenceOnly：当前未复刻 |
| motion.zcodeEnter | primitive | duration | static | — | `src/client/zcode-theme.ts --dcu-motion-enter 为 150ms/.2,0,0,1，已裁决不机械跟随` |
| motion.zcodeReveal | primitive | duration | static | — | `当前 src/client 无同名消费；作为宿主角色存档` |
| radii.2xl | primitive | dimension | static | ✅ | `src/client/zcode-tokens.ts --dsw-radius-2xl`, `src/client/archive-confirm.ts` |
| radii.3xl | primitive | dimension | static | — | `src/client/startup-splash.ts .dcu-splash-badge（字面量 24px）`, `当前无 --dsw-radius-3xl 令牌` |
| radii.full | primitive | composite | static | — | `src/client switch 999px`, `src/client/CodexSidebar.tsx 搜索胶囊 9999px` |
| radii.lg | primitive | dimension | static | ✅ | `src/client/zcode-tokens.ts --dsw-radius-lg` |
| radii.md | primitive | dimension | static | ✅ | `src/client/zcode-tokens.ts --dsw-radius-md` |
| radii.shadow2xl | semantic | shadow | static | — | `src/client/archive-confirm.ts rgba(0,0,0,.25)（近似等价）` |
| radii.shadowMd | semantic | shadow | static | — | `src/client/zcode-theme.ts --dcu-tip-shadow（几何与 alpha 等价）` |
| radii.shadowSm | semantic | shadow | static | — | referenceOnly：consumedBy 明确写着“对应 .shadow-md，不是本档” |
| radii.sm | primitive | dimension | static | — | `src/client/zcode-tokens.ts --dsw-radius-sm`, `src/client/CodexSidebar.tsx .dcu-menu-kbd` |
| radii.startupBadgeShadow | component | shadow | static | — | `src/client/startup-splash.ts .dcu-splash-badge（规范化后逐字一致）` |
| radii.workspacePanel | component | dimension | static | — | referenceOnly：原生窗口框，插件不渲染；16px 弹层令牌是另一角色 |
| radii.xl | primitive | dimension | static | ✅ | `src/client/zcode-tokens.ts --dsw-radius-xl`, `userBubble 默认类` |
| radii.xs | primitive | dimension | static | ✅ | `src/client/zcode-tokens.ts --dsw-radius-xs` |
| spacing.base | primitive | dimension | static | — | `src/client/zcode-theme.ts --dcu-space-1/2/3/4/6 = 4/8/12/16/24px` |
| spacing.conversationInset | component | dimension | static | — | `src/client/conversation-layout.ts 会话列宽度/内距候选角色` |
| spacing.four | primitive | dimension | static | ✅ | `src/client/zcode-theme.ts --dcu-space-4` |
| spacing.half | primitive | dimension | static | — | `src/client 2px 光学/发丝级间距` |
| spacing.one | primitive | dimension | static | — | `src/client/zcode-theme.ts --dcu-space-1` |
| spacing.oneAndHalf | primitive | dimension | static | — | `src/client 6px 间距（如键帽 px-1.5）` |
| spacing.six | primitive | dimension | static | — | `src/client/zcode-theme.ts --dcu-space-6` |
| spacing.three | primitive | dimension | static | ✅ | `src/client/zcode-theme.ts --dcu-space-3` |
| spacing.two | primitive | dimension | static | — | `src/client/zcode-theme.ts --dcu-space-2` |
| typography.fontMono | primitive | fontFamily | static | — | `src/client/zcode-tokens.ts --dsh-font-family-code-default` |
| typography.fontSans | primitive | fontFamily | static | ✅ | `src/client/zcode-tokens.ts --dsw-font-family` |
| typography.fontSize2xs | primitive | dimension | static | — | `src/client/zcode-tokens.ts --dsw-font-size-2xs` |
| typography.fontSizeBase | primitive | dimension | static | ✅ | `src/client/zcode-tokens.ts --dsw-font-size-base` |
| typography.fontSizeCaption | primitive | dimension | static | ✅ | `src/client/zcode-tokens.ts --dsw-font-size-caption` |
| typography.fontSizeLg | primitive | dimension | static | — | `src/client/zcode-tokens.ts --dsw-font-size-lg` |
| typography.fontSizeSm | primitive | dimension | static | ✅ | `src/client/zcode-tokens.ts --dsw-font-size-sm` |
| typography.fontSizeXl | primitive | dimension | static | — | `src/client/zcode-tokens.ts --dsw-font-size-xl` |
| typography.fontSizeXs | primitive | dimension | static | — | `src/client/zcode-tokens.ts --dsw-font-size-xs` |
| typography.fontWeightBold | primitive | fontWeight | static | — | `当前 src/client 无 700 声明，差异已登记` |
| typography.fontWeightMedium | primitive | fontWeight | static | ✅ | `src/client font-weight:500 declarations` |
| typography.fontWeightNormal | primitive | fontWeight | static | — | `src/client font-weight:400 declarations` |
| typography.fontWeightSemibold | primitive | fontWeight | static | — | `src/client font-weight:600 declarations`, `settingsTitleLg` |
| typography.leadingNormal | primitive | number | static | — | `src/client/conversation-layout.ts 21px（换算一致，px 不随字号缩放）` |
| typography.leadingRelaxed | primitive | number | static | — | `src/client 局部 line-height:1.625` |
| typography.leadingSnug | primitive | number | static | — | `src/client 行高以 px 为主，未建立对应令牌` |
| typography.leadingTight | primitive | number | static | — | `src/client 行高以 px 为主，未建立对应令牌` |
| typography.proseLineHeight | primitive | number | static | — | `src/client/conversation-layout.ts 24.5px / ZCODE_LINE_HEIGHT` |
| typography.settingsTitle | semantic | composite | static | — | `src/client/zcode-tokens.ts --dsw-font-size-settings-title（base+10px=24px）`, `src/client/settings-page-styles.ts .dcu-settings-heading h1 消费该令牌` |
| typography.settingsTitleLg | semantic | composite | live | — | `src/client/zcode-tokens.ts --dsw-font-size-settings-title-lg（base+16px=30px）`, `src/client/settings-page-styles.ts @media(min-width:1024px) h1 消费该令牌` |
| typography.trackingNormal | primitive | number | static | — | `src/client letter-spacing:0/normal declarations` |
| typography.trackingTight | primitive | number | static | — | `settingsTitleLg`, `src/client/conversation-layout.ts 0.025em wide 对应角色` |
| typography.trackingWide | primitive | number | static | — | `src/client/conversation-layout.ts letter-spacing:0.025em` |
| typography.uiFontSizeBase | primitive | dimension | static | — | `src/client/zcode-tokens.ts --dsw-font-size-base:var(--ui-font-size,14px)` |

## 组件覆盖

| 组件 | applicable | N/A | full | partial | none | gap 数 |
| --- | --- | --- | --- | --- | --- | --- |
| settings-page | 8 | 2 | 6 | 2 | 0 | 2 |
| sidebar | 10 | 0 | 9 | 1 | 0 | 2 |
| composer | 7 | 3 | 6 | 1 | 0 | 3 |
| user-bubble | 5 | 5 | 3 | 2 | 0 | 2 |
| tool-menu | 6 | 4 | 3 | 3 | 0 | 3 |
| turn-navigator | 6 | 4 | 6 | 0 | 0 | 1 |

## referenceOnly 清单

| 角色 ID | layer | type | 理由 |
| --- | --- | --- | --- |
| components.composerThoughtSlider | component | composite | DSH 无对应渲染面 |
| components.pluginPageMarker | component | composite | 活体识别标记，不是消费角色 |
| motion.reducedMotion | primitive | composite | 命中次数元数据，不是消费角色 |
| motion.workflowMotion | primitive | composite | 当前未复刻 |
| radii.shadowSm | semantic | shadow | consumedBy 明确写着“对应 .shadow-md，不是本档” |
| radii.workspacePanel | component | dimension | 原生窗口框，插件不渲染；16px 弹层令牌是另一角色 |

## N/A 清单

| 组件 | 状态 | 理由 |
| --- | --- | --- |
| settings-page | expanded | 页面打开/关闭属于路由与挂载生命周期，aria-expanded 属于触发按钮 |
| settings-page | collapsed | 页面打开/关闭属于路由与挂载生命周期，aria-expanded 属于触发按钮 |
| composer | selected | 当前权限模式是子 chip 的状态，不是输入区根组件状态 |
| composer | expanded | 输入区随内容自适应增高，没有展开/折叠结构；附件轨道与工具菜单是子组件 |
| composer | collapsed | 输入区随内容自适应增高，没有展开/折叠结构；附件轨道与工具菜单是子组件 |
| user-bubble | disabled | toggle 无 disabled 分支，气泡本体是展示容器 |
| user-bubble | loading | 用户消息提交后才出现，无流式/加载分支 |
| user-bubble | empty | 由已提交的用户消息创建；仅附件消息也有内容，不是空气泡 |
| user-bubble | error | 错误/重试行属于宿主消息结构，不是 v4 用户气泡组件状态 |
| user-bubble | selected | 无组件选中态；原生文本选择不算组件状态 |
| tool-menu | loading | 菜单无加载分支 |
| tool-menu | error | 菜单无错误分支 |
| tool-menu | expanded | 菜单是临时浮层，开/关由触发器管理，菜单本体无 disclosure 结构 |
| tool-menu | collapsed | 菜单是临时浮层，开/关由触发器管理，菜单本体无 disclosure 结构 |
| turn-navigator | disabled | 轮次按钮无 disabled 状态 |
| turn-navigator | error | 导航不渲染错误；聊天错误在其他组件 |
| turn-navigator | expanded | 无 disclosure 结构；hover 预览浮层不算展开/折叠 |
| turn-navigator | collapsed | 无 disclosure 结构；hover 预览浮层不算展开/折叠 |

