# 与 ZCode 4.1.2 的偏离登记（生成物，勿手改）

> 由 `scripts/generate-deviations.mjs` 从 `docs/design-language/deviations.json` 生成。
> 唯一真源是 `deviations.json`；本文件只作阅读视图。修改登记请改 JSON 后重跑生成器。

## 汇总

- 类别：deviation 13 / scope-exclusion 8 / verification-gap 10 / aligned-reference 12
- 状态：active 23 / monitoring 8 / resolved 12

## 有意偏离（deviation）

### D-001 焦点环使用 terminal-blue 高对比方案

- 类别：`deviation`
- 角色：`colors.terminalBlue`、`colors.borderHover`
- 组件：`settings-page`、`sidebar`、`composer`、`user-bubble`、`tool-menu`、`turn-navigator`
- ZCode 期望：最大宗焦点类使用 15% 中性 input-border-focused，基档映射 brand
- 插件实际：亮 #0b7fff / 暗 #4099ff，消费 terminal-blue
- 理由：键盘焦点必须保持清晰；不把 terminal-blue 冒充 icon-blue
- 影响：所有键盘焦点环颜色
- 证据：`docs/design-language/deviations-draft.md::T-DEV-001`、`src/client/zcode-skin.ts:80-86`、`src/client/zcode-tokens.ts:507`
- owner：`repo`
- 批准：J管 / 2026-12-04
- 复核日期：2027-03-31
- 解决条件：ZCode 焦点语义统一，或插件证明同等可读性后复核。
- 状态：`active`

### D-002 AA 色彩阶梯：次级/最弱文字、侧栏灰阶、状态文字

- 类别：`deviation`
- 角色：`colors.foregroundSubtle`、`colors.foregroundSubtlest`、`colors.sidebar`、`colors.success`、`colors.warning`、`colors.destructive`
- 组件：`settings-page`、`sidebar`、`composer`、`user-bubble`、`tool-menu`、`turn-navigator`
- ZCode 期望：次级文字亮色 70% neutral-900；侧栏活体主色 #171717、70%/40%；状态色随上游
- 插件实际：次级亮色 60%；最弱 40%/30%；侧栏保留 AA secondary/tertiary；状态文字使用 AA 档
- 理由：直接照搬会牺牲 DSH 真实底色上的可读性
- 影响：弱化文字、侧栏、loading/error/warning 的对比度
- 证据：`docs/design-language/deviations-draft.md::T-DEV-002`、`src/client/zcode-theme.ts:51`、`src/client/zcode-theme.ts:77`、`src/client/zcode-theme.ts:191`
- owner：`repo`
- 批准：J管 / 2026-12-04
- 复核日期：2027-03-31
- 解决条件：重新完成双主题全角色对比度矩阵，并批准任何向上游值靠拢的变更。
- 状态：`active`

### D-003 插件页标题文案保留“插件配置”

- 类别：`deviation`
- 角色：`components.settingsTitle`、`typography.settingsTitle`
- 组件：`settings-page`
- ZCode 期望：插件
- 插件实际：插件配置
- 理由：DSH 设置分区明确是“配置”，避免与插件市场混淆
- 影响：设置导航与标题文案
- 证据：`docs/design-language/deviations-draft.md::T-DEV-003`、`src/client/locales.ts:56`、`src/client/CodexSettingsPage.tsx:217`
- owner：`repo`
- 批准：J管 / 2026-12-04
- 复核日期：2027-03-31
- 解决条件：产品明确决定逐字复制 ZCode 时移除。
- 状态：`active`

### D-004 侧栏固定 264px

- 类别：`deviation`
- 角色：—
- 组件：`sidebar`
- ZCode 期望：由窗口布局决定
- 插件实际：固定展开宽度 264px
- 理由：DSH 宿主结构约束
- 影响：侧栏与内容列宽度
- 证据：`docs/design-language/deviations-draft.md::T-DEV-004`、`src/client/CodexSidebar.tsx:249`
- owner：`repo`
- 批准：J管 / 2026-12-04
- 复核日期：2027-03-31
- 解决条件：DSH 侧栏布局重做后重新评估。
- 状态：`active`

### D-005 单行省略：标题 ellipsis、工具摘要保持单行

- 类别：`deviation`
- 角色：—
- 组件：`sidebar`
- ZCode 期望：标题 mask 渐隐；工具摘要 line-clamp-3
- 插件实际：标题 ellipsis；工具摘要沿用宿主单行省略
- 理由：保持 DSH 行密度；2026-11-01 用户对 TC6 拍板
- 影响：长标题/工具摘要信息密度
- 证据：`docs/design-language/deviations-draft.md::T-DEV-005`、`docs/COVERAGE-MATRIX.md:111`、`docs/COVERAGE-MATRIX.md:207`、`src/client/CodexWorkspaceBrowser.tsx:220`、`src/client/conversation-layout.ts:500-507`
- owner：`repo`
- 批准：J管 / 2026-12-04
- 复核日期：2027-03-31
- 解决条件：用户重新评估行密度，或宿主提供不改变布局的渐隐/截断能力时复核。
- 状态：`active`

### D-006 工具卡限高与字号优先宿主/用户设置

- 类别：`deviation`
- 角色：—
- 组件：—
- ZCode 期望：max-h-60=240 / bash 5lh=100；14/20
- 插件实际：ioSection 150px；代码字号跟随 --dsh-code-font-size（11/16，比率 1.45）
- 理由：改截断会改变整页密度；覆盖会破坏用户代码字号设置
- 影响：工具输出滚动与可读性
- 证据：`docs/design-language/deviations-draft.md::T-DEV-006`、`docs/COVERAGE-MATRIX.md:207`、`src/client/conversation-layout.ts:515-521`
- owner：`repo`
- 批准：J管 / 2026-12-04
- 复核日期：2027-03-31
- 解决条件：用户调整密度决策，或宿主代码字号设置与 ZCode 统一后复核。
- 状态：`active`

### D-007 zcodeEnter 不机械跟随 260ms 曲线

- 类别：`deviation`
- 角色：`motion.zcodeEnter`
- 组件：—
- ZCode 期望：260ms / cubic-bezier(.16,1,.3,1)
- 插件实际：150ms / cubic-bezier(.2,0,0,1)
- 理由：已裁决不机械跟随，使用仓内 canonical enter 档
- 影响：入场动效节奏
- 证据：`docs/design-language/deviations-draft.md::T-DEV-007`、`docs/design-language/generated/tokens.md::motion.zcodeEnter`、`src/client/zcode-theme.ts:142`
- owner：`repo`
- 批准：J管 / 2026-12-04
- 复核日期：2027-03-31
- 解决条件：动效体系统一或用户明确要求逐值复刻时复核。
- 状态：`active`

### D-008 用户气泡折叠钮位置适配 DSH 动作行

- 类别：`deviation`
- 角色：`components.userBubble`
- 组件：`user-bubble`
- ZCode 期望：ZCode 无宿主动作行，折叠钮不占正文右侧空位
- 插件实际：折叠态放宿主动作行右侧；展开态独占一行居中
- 理由：避免压住渐隐正文；DSH 自带常驻动作行
- 影响：折叠钮位置与气泡内容占位
- 证据：`docs/design-language/deviations-draft.md::T-DEV-008`、`src/client/conversation-layout.ts:222-250`、`src/client/user-bubble-collapse.ts:82-105`
- owner：`repo`
- 批准：J管 / 2026-12-04
- 复核日期：2027-03-31
- 解决条件：DSH 用户气泡结构不再带常驻动作行，或用户接受 ZCode 式覆盖位置时复核。
- 状态：`active`

### D-009 设置页布局：无 scrollbar gutter、内容列 864px

- 类别：`deviation`
- 角色：—
- 组件：`settings-page`
- ZCode 期望：scrollbar-gutter:stable；max-w-4xl=896px
- 插件实际：thin + scrollbar-color，无 gutter；内容列 864px，model-pro 100%
- 理由：stable 在 DSH 永久预留 15px；864px 保持约 65–70 字符/行
- 影响：设置页内容宽度与行宽
- 证据：`docs/design-language/deviations-draft.md::T-DEV-009`、`docs/design-language/deviations-draft.md::T-DEV-010`、`src/client/settings-page-styles.ts:92-103`、`scripts/verify-settings-geometry.mjs`
- owner：`repo`
- 批准：J管 / 2026-12-04
- 复核日期：2027-03-31
- 解决条件：宿主滚动条占位模型变化，或用户决定逐值同构 896px 时复核。
- 状态：`active`

### D-010 侧栏运行/待处理状态定位与颜色

- 类别：`deviation`
- 角色：`colors.foregroundSubtle`、`colors.selected`
- 组件：`sidebar`
- ZCode 期望：运行中在右侧元信息泳道、foreground-subtle；官方注意徽章形态
- 插件实际：运行中在行首 16×20 槽、sidebar-tertiary；待处理胶囊 absolute right:10px
- 理由：行首槽是既有架构；颜色按侧栏 AA 重取
- 影响：状态图标/胶囊位置与颜色
- 证据：`docs/design-language/deviations-draft.md::T-DEV-011`、`src/client/session-tree.tsx:174-179`、`src/client/CodexWorkspaceBrowser.tsx:292`、`docs/KNOWN-ISSUES.md`
- owner：`repo`
- 批准：J管 / 2026-12-04
- 复核日期：2027-03-31
- 解决条件：侧栏状态槽架构重做或用户接受位置迁移时复核。
- 状态：`active`

### D-011 空置顶容器不可聚焦且 hover 边框 16%

- 类别：`deviation`
- 角色：`colors.borderHover`、`radii.lg`
- 组件：`sidebar`
- ZCode 期望：可聚焦虚线落区；hover border-hover 15%
- 插件实际：无焦点 div；hover 使用宿主 border-l4 16%
- 理由：role=tree 内放可聚焦非 treeitem 会违反键盘契约；宿主无 15% 档
- 影响：键盘可达性与边框色
- 证据：`docs/design-language/deviations-draft.md::T-DEV-012`、`src/client/zcode-theme.ts:473-482`、`src/client/CodexWorkspaceBrowser.tsx:1094`
- owner：`repo`
- 批准：J管 / 2026-12-04
- 复核日期：2027-03-31
- 解决条件：树键盘契约允许独立焦点目标，或宿主提供 15% 边框档时复核。
- 状态：`active`

### D-012 官方轮次导航不设内部滚动

- 类别：`deviation`
- 角色：`components.turnNavigatorItem`
- 组件：`turn-navigator`
- ZCode 期望：内部滚动，预览浮层挂在 body 级
- 插件实际：overflow:visible，避免裁掉 nav 后代预览
- 理由：宿主预览是 nav 后代；移出 nav 是独立改动
- 影响：长轮次列表的溢出行为
- 证据：`docs/design-language/deviations-draft.md::T-DEV-013`、`src/client/CodexSidebar.tsx:573-582`
- owner：`repo`
- 批准：J管 / 2026-12-04
- 复核日期：2027-03-31
- 解决条件：预览浮层移出 nav 或宿主改成 body 级浮层后复核。
- 状态：`active`

### D-013 工具卡背景不落 ZCode 死类

- 类别：`deviation`
- 角色：—
- 组件：—
- ZCode 期望：源码字符串 bg-muted/15，但主题无 --color-muted、编译 0 命中
- 插件实际：保留 DSH 实底（码块令牌）
- 理由：用户批准；照抄死类会制造缺陷观感，ZCode 修复 bg-muted/15 死类后复核
- 影响：工具卡背景密度
- 证据：`docs/design-language/deviations-draft.md::T-DEV-014`、`docs/COVERAGE-MATRIX.md:207`、`src/client/conversation-layout.ts:515-518`
- owner：`repo`
- 批准：J管 / 2026-12-04
- 复核日期：2027-03-31
- 解决条件：ZCode 修复 bg-muted/15 死类并出现可用 --color-muted 后重新裁决。
- 状态：`active`

## 范围排除（scope-exclusion）

### D-014 宿主 Switch primitive 不由皮肤接管

- 类别：`scope-exclusion`
- 角色：`components.switchDefault`
- 组件：`settings-page`
- ZCode 期望：32×18
- 插件实际：宿主 Switch 仍 36×20；插件自有 Switch 32×18
- 理由：宿主 primitives 不由皮肤接管
- 影响：宿主原生开关外观
- 证据：`docs/design-language/deviations-draft.md::T-SCOPE-001`、`src/client/settings-page-styles.ts:148-155`
- owner：`repo`
- 批准：J管 / 2026-12-04
- 复核日期：2027-03-31
- 退役条件：DSH 宿主 Switch 升级，或插件正式接管该 primitive。
- 状态：`monitoring`

### D-015 插件页内搜索不新增

- 类别：`scope-exclusion`
- 角色：—
- 组件：`settings-page`
- ZCode 期望：ZCode 是否存在仍待活体补证
- 插件实际：不新增搜索
- 理由：皮肤层不复制宿主缺失的结构功能
- 影响：插件页无搜索
- 证据：`docs/design-language/deviations-draft.md::T-SCOPE-002`
- owner：`repo`
- 批准：J管 / 2026-12-04
- 复核日期：2027-03-31
- 退役条件：ZCode 插件页搜索被确认且 DSH 提供可用槽位。
- 状态：`monitoring`

### D-016 思考滑块与数据可视化六色板不实现

- 类别：`scope-exclusion`
- 角色：`components.composerThoughtSlider`
- 组件：`composer`
- ZCode 期望：完整思考滑块契约 + 六色图表板
- 插件实际：不实现
- 理由：插件当前无对应渲染面
- 影响：当前界面无该组件
- 证据：`docs/design-language/deviations-draft.md::T-SCOPE-003`、`src/client/zcode-tokens.ts:573-574`
- owner：`repo`
- 批准：J管 / 2026-12-04
- 复核日期：2027-03-31
- 退役条件：插件接入思考滑块或图表组件。
- 状态：`monitoring`

### D-017 原生窗口圆角不属于插件渲染面

- 类别：`scope-exclusion`
- 角色：`radii.workspacePanel`
- 组件：—
- ZCode 期望：Windows 6px / macOS≥26 12px / 其它 macOS 6px / 非桌面 12px
- 插件实际：插件不渲染窗口外框；16px --dsw-radius-panel 是弹层表面，不是该角色
- 理由：原生窗口层不由插件控制；不能把 6/12 误套到内容面板
- 影响：无当前界面影响；避免角色映射错误
- 证据：`docs/design-language/deviations-draft.md::T-SCOPE-004`、`docs/baselines/zcode-4.1.2.json#roles.radii.workspacePanel`、`src/client/zcode-tokens.ts:532-542`
- owner：`repo`
- 批准：J管 / 2026-12-04
- 复核日期：2027-03-31
- 退役条件：插件开始渲染原生窗口外框，或 model 角色定义被正式重写。
- 状态：`monitoring`

### D-018 工具调用 progress 状态不做

- 类别：`scope-exclusion`
- 角色：—
- 组件：—
- ZCode 期望：TC3 progress
- 插件实际：宿主无 progress，插件不做
- 理由：宿主缺对应状态面
- 影响：无进度 UI
- 证据：`docs/design-language/deviations-draft.md::T-SCOPE-005`、`docs/COVERAGE-MATRIX.md:207`
- owner：`repo`
- 批准：J管 / 2026-12-04
- 复核日期：2027-03-31
- 退役条件：宿主暴露可用 progress 状态。
- 状态：`monitoring`

### D-019 代码块语言 lowercase 不落

- 类别：`scope-exclusion`
- 角色：—
- 组件：—
- ZCode 期望：语言标签 lowercase
- 插件实际：中文“代码块”无大小写语义，不落 transform
- 理由：当前标签文本无对应语义
- 影响：中文无影响；其他 locale 未验证
- 证据：`docs/design-language/deviations-draft.md::T-SCOPE-006`、`src/client/conversation-layout.ts:284-288`
- owner：`repo`
- 批准：J管 / 2026-12-04
- 复核日期：2027-03-31
- 退役条件：DSH 在非中文 locale 提供有大小写语义的语言标签。
- 状态：`monitoring`

### D-020 消息虚拟化优化暂不做

- 类别：`scope-exclusion`
- 角色：—
- 组件：—
- ZCode 期望：—（非 ZCode 设计角色）
- 插件实际：保留探测函数，不继续加重/改判据
- 理由：1.13× 收益换不确定性，暂不做
- 影响：无虚拟化性能收益
- 证据：`docs/design-language/deviations-draft.md::T-SCOPE-007`、`src/client/virtual-skip.ts:169-179`
- owner：`repo`
- 批准：J管 / 2026-12-04
- 复核日期：2027-03-31
- 退役条件：消息层结构稳定，且性能收益明确大于不确定性。
- 状态：`monitoring`

### D-042 无轮次时不渲染空提示

- 类别：`scope-exclusion`
- 角色：—
- 组件：`turn-navigator`
- ZCode 期望：轮次索引仅在存在轮次时出现
- 插件实际：TurnNavigator 在 turns.length === 0 时返回 null；data-dcu-official-turn-empty 只是官方导航接管信号，不是空提示 UI
- 理由：无轮次时索引没有可用目标，空容器或空提示无信息价值，不为占位硬加 UI
- 影响：无轮次状态无可见空提示
- 证据：`src/client/TurnNavigator.tsx::turns.length === 0`、`src/client/official-turn-navigator.ts::markEmptyMarks`、`tests/turn-navigator.spec.ts::alpha.5 尚未注入 useChat 时轮次导航安全返回空态`、`docs/design-language/components.json::turn-navigator.empty`
- owner：`repo`
- 批准：J管 / 2026-12-06
- 复核日期：2026-12-31
- 退役条件：宿主或 ZCode 明确要求无轮次时展示空提示，或 turns.length === 0 仍存在可导航目标。
- 状态：`monitoring`

## 证据缺口（verification-gap）

### D-021 设置标题窄屏活体证据缺失

- 类别：`verification-gap`
- 角色：`typography.settingsTitle`、`components.settingsTitle`
- 组件：`settings-page`
- ZCode 期望：24/32/600/-0.6
- 插件实际：静态规格已落地，未做窄屏活体
- 理由：只有静态证据
- 影响：窄屏标题视觉未验证
- 证据：`docs/design-language/deviations-draft.md::T-GAP-001`、`src/client/settings-page-styles.ts:108`、`src/client/settings-page-styles.ts:210`
- owner：`repo`
- 复核日期：2026-12-31
- 解决条件：补采 ZCode 窄屏设置页并与插件逐值比对。
- 状态：`active`

### D-022 AlertDialog 背景 98% 待活体

- 类别：`verification-gap`
- 角色：`components.alertDialog`
- 组件：—
- ZCode 期望：bg-popover/98
- 插件实际：100% 背景
- 理由：底色差异未做活体裁决
- 影响：对话框背景 alpha
- 证据：`docs/design-language/deviations-draft.md::T-GAP-002`、`docs/baselines/zcode-4.1.2.json#roles.components.alertDialog`、`docs/design-language/generated/tokens.md::components.alertDialog`、`src/client/archive-confirm.ts`
- owner：`repo`
- 复核日期：2026-12-31
- 解决条件：活体测量 ZCode 与 DSH 对话框背景 alpha，并决定是否改为 98%。
- 状态：`active`

### D-023 待处理胶囊 data-state 语义不一致

- 类别：`verification-gap`
- 角色：—
- 组件：`sidebar`
- ZCode 期望：视觉为 success 绿系药丸
- 插件实际：data-state="warning"，测试按字面锁定
- 理由：warning→success 语义重估待测试轮同步
- 影响：CSS/辅助技术语义可能误读
- 证据：`docs/design-language/deviations-draft.md::T-GAP-003`、`src/client/session-tree.tsx:164-168`、`tests/session-tree.assert.ts:41`
- owner：`repo`
- 复核日期：2026-12-31
- 解决条件：同步修改 data-state 与测试，确认 success 语义后关闭。
- 状态：`active`

### D-024 权限菜单 R4 缺独有锚点

- 类别：`verification-gap`
- 角色：—
- 组件：`tool-menu`
- ZCode 期望：—（插件布局回归，非 ZCode 角色）
- 插件实际：原 :has(._item_4ub78_90) 回退，暂不重做
- 理由：通用类名会误伤会话/任务/项目菜单；需先确认独有锚点
- 影响：权限菜单宽度可能再次溢出
- 证据：`docs/design-language/deviations-draft.md::T-GAP-004`、`src/client/composer-tool-menus.ts:54-61`
- owner：`repo`
- 复核日期：2026-12-31
- 解决条件：确认权限菜单独有锚点并重做宽度收窄，或正式接受当前行为。
- 状态：`active`

### D-025 轮次导航 loading 近似与 enter 动效缺口

- 类别：`verification-gap`
- 角色：`components.turnNavigatorItem`、`motion.turnNavigatorEnter`
- 组件：`turn-navigator`
- ZCode 期望：真实水合状态；180ms ease-out enter
- 插件实际：aria-busy 用未加载刻度占比近似；当前无 enter 动画
- 理由：宿主未暴露水合状态；enter 缺失无正式决策
- 影响：加载提示可能误报；入场动效缺失
- 证据：`docs/design-language/deviations-draft.md::T-GAP-005`、`docs/design-language/deviations-draft.md::T-UNC-004`、`src/client/turn-rail-zcode.ts:125-128`、`docs/baselines/zcode-4.1.2.json#roles.motion.turnNavigatorEnter`、`docs/design-language/generated/tokens.md::motion.turnNavigatorEnter`、`src/client/TurnNavigator.tsx`
- owner：`repo`
- 复核日期：2026-12-31
- 解决条件：宿主暴露真实水合状态，并决定实现或正式排除 enter 动效。
- 状态：`active`

### D-026 链接 hover 态未活体采样

- 类别：`verification-gap`
- 角色：`colors.iconBlue`
- 组件：—
- ZCode 期望：icon-blue + hover dotted
- 插件实际：静态无下划线两边一致；hover 未采
- 理由：证据不足
- 影响：hover 可供性未验证
- 证据：`docs/design-language/deviations-draft.md::T-GAP-006`、`src/client/conversation-layout.ts:482-484`
- owner：`repo`
- 复核日期：2026-12-31
- 解决条件：补采 ZCode 与 DSH 链接 hover 态并记录。
- 状态：`active`

### D-027 官方导航互斥边界会出现“两条都没有”

- 类别：`verification-gap`
- 角色：`components.turnNavigatorItem`
- 组件：`turn-navigator`
- ZCode 期望：官方/自绘导航互斥，始终有一条
- 插件实际：supported=true 但官方 nav 未挂载时两条都不显示
- 理由：UX3 未改
- 影响：边界状态下无轮次索引
- 证据：`docs/design-language/deviations-draft.md::T-GAP-007`、`docs/COVERAGE-MATRIX.md:112`
- owner：`repo`
- 复核日期：2026-12-31
- 解决条件：修复互斥条件并补边界回归测试。
- 状态：`active`

### D-028 fontWeightBold 无 700 消费证据

- 类别：`verification-gap`
- 角色：`typography.fontWeightBold`
- 组件：—
- ZCode 期望：700
- 插件实际：当前 src 无 700 声明
- 理由：旧说明称差异已登记，但正式表无决策；不能据此判定 deviation
- 影响：潜在粗体层级缺失或角色未使用
- 证据：`docs/design-language/deviations-draft.md::T-UNC-003`、`docs/baselines/zcode-4.1.2.json#roles.typography.fontWeightBold`、`docs/design-language/generated/tokens.md::typography.fontWeightBold`
- owner：`repo`
- 复核日期：2026-12-31
- 解决条件：确认 700 是否为当前组件必需；补消费/证据或正式排除。
- 状态：`active`

### D-040 根节点/body/head 替换未在当前宿主观测到，3.4-5 根重绑暂缓

- 类别：`verification-gap`
- 角色：—
- 组件：—
- ZCode 期望：—（非 ZCode 设计角色）
- 插件实际：当前 DSH 0.2.1-rc.2 未观察到 documentElement/body/head 替换；不做 12 文件根重绑
- 理由：隔离宿主启动、设置页、会话切换、侧栏开合、窗口缩放五类场景 0 次替换；插件 style 无移除/替换；tree/footer identity 稳定；hero 根替换由现有 body observer 覆盖
- 影响：根替换场景仍未验证；当前不增加重绑复杂度
- 证据：`docs/handoff/2026-12-03/09-PROGRESS.md::3.4-5 证据`、`src/client/index.ts::apply 中 ctx.effect 安装点`、`src/client/CodexWorkspaceBrowser.tsx::CodexWorkspaceTree treeRef useEffect`、`src/client/CodexSidebar.tsx::footRef auditForeignFooterContent useEffect`、`src/client/composer-width.ts::observeHeroWidthHandles`、`src/client/owned-style.ts::installOwnedStyle`
- owner：`repo`
- 复核日期：2026-12-31
- 解决条件：宿主版本变化，或任何场景观测到 documentElement/body/head 替换时重测；若真实发生，只对实际受影响模块补最小重绑。
- 状态：`active`

### D-041 composer loading 无独立可访问忙碌态

- 类别：`verification-gap`
- 角色：—
- 组件：`composer`
- ZCode 期望：加载态有明确可访问忙碌信号
- 插件实际：不写 aria-busy：宿主只输出 data-phase=settling（settling 计算式为 shellPhase==='blank' && openState==='loading' && summaryBlank!==true \|\| parentAvailabilityPending），且 settling 期间 composerSeat 为 visibility:hidden
- 理由：settling 同时覆盖会话打开加载与 parentAvailabilityPending（可续接子会话的父级可用性未返回），后者不是内容加载中；DSH 0.2.0-rc.2 全量搜索 aria-busy/data-loading 均 0 命中，DOM 无法区分两种来源，不能安全标注忙碌态
- 影响：加载期间屏幕阅读器无忙碌提示；不做错误标注
- 证据：`docs/baselines/evidence/2026-12-03/analysis/components-r2.md::data-phase 统计（无 settling）`、`src/client/host-anchor-contract.ts::HOST_ANCHOR_GROUPS`
- owner：`repo`
- 复核日期：2026-12-31
- 解决条件：宿主提供独立 loading 信号并登记为锚点，或正式登记 settling 且能区分 loading 与 parentAvailabilityPending。
- 状态：`active`

## 已对齐参考（aligned-reference）

### D-029 图标蓝、最弱文字、主文字/toast、品牌色已对齐

- 类别：`aligned-reference`
- 角色：`colors.iconBlue`、`colors.foregroundSubtlest`、`colors.foreground`、`colors.brand`、`colors.primary`
- 组件：`settings-page`、`sidebar`、`composer`、`user-bubble`、`tool-menu`、`turn-navigator`
- ZCode 期望：icon-blue #0066dd/#80beff；最弱 40%/30%；主文字/toast/品牌 #000/#fff
- 插件实际：同值
- 理由：已对齐；F6 旧矩阵“保留 DSH 品牌色”与当前源码冲突，以当前源码为准
- 影响：参考基线
- 证据：`docs/design-language/deviations-draft.md::T-REF-001`、`docs/design-language/deviations-draft.md::T-UNC-002`、`src/client/zcode-theme.ts:20-21`、`src/client/zcode-tokens.ts:123`、`src/client/zcode-tokens.ts:366`
- owner：`repo`
- 退役条件：ZCode 4.1.2 基线变化或当前实现漂移时重新打开。
- 状态：`resolved`

### D-030 v4 用户气泡 5%/8% 与 data-v4 结构

- 类别：`aligned-reference`
- 角色：`colors.userMessageBubble`、`components.userBubble`
- 组件：`user-bubble`
- ZCode 期望：5%/8%；12/2 圆角；16/12 padding；max 576
- 插件实际：同值，使用 [data-v4-user-input-bubble]
- 理由：已对齐
- 影响：参考基线；折叠钮位置另见 D-008
- 证据：`docs/design-language/deviations-draft.md::T-REF-002`、`src/client/zcode-tokens.ts:280`、`src/client/zcode-tokens.ts:515`、`src/client/conversation-layout.ts:198-210`
- owner：`repo`
- 退役条件：ZCode 4.1.2 基线变化或当前实现漂移时重新打开。
- 状态：`resolved`

### D-031 轮次导航 24×10 / 8×2

- 类别：`aligned-reference`
- 角色：`components.turnNavigatorItem`
- 组件：`turn-navigator`
- ZCode 期望：命中区 24×10；tick 8×2
- 插件实际：当前自绘轨道一致
- 理由：已对齐；旧 consumedBy 36×10/12×2 已失效
- 影响：参考基线
- 证据：`docs/design-language/deviations-draft.md::T-REF-003`、`src/client/TurnNavigator.tsx:19-24`、`src/client/TurnNavigator.tsx:52-55`、`docs/baselines/zcode-4.1.2.json#roles.components.turnNavigatorItem`
- owner：`repo`
- 退役条件：ZCode 4.1.2 基线变化或当前实现漂移时重新打开。
- 状态：`resolved`

### D-032 设置标题宽屏 30/36/-0.75

- 类别：`aligned-reference`
- 角色：`typography.settingsTitleLg`、`components.settingsTitle`
- 组件：`settings-page`
- ZCode 期望：30/36/600/-0.75
- 插件实际：base+16，≥1024px 消费 lg 档
- 理由：已对齐
- 影响：参考基线
- 证据：`docs/design-language/deviations-draft.md::T-REF-004`、`src/client/zcode-tokens.ts:589`、`src/client/settings-page-styles.ts:210`
- owner：`repo`
- 退役条件：ZCode 4.1.2 基线变化或当前实现漂移时重新打开。
- 状态：`resolved`

### D-033 uiFontSizeBase 已消费 --ui-font-size

- 类别：`aligned-reference`
- 角色：`typography.uiFontSizeBase`
- 组件：`settings-page`、`sidebar`、`composer`、`user-bubble`、`tool-menu`、`turn-navigator`
- ZCode 期望：--ui-font-size:14px，JS 夹到 12–20
- 插件实际：--dsw-font-size-base:var(--ui-font-size,14px)
- 理由：已对齐；旧 consumedBy“固定 14px”已失效
- 影响：参考基线
- 证据：`docs/design-language/deviations-draft.md::T-REF-005`、`src/client/zcode-tokens.ts:587`、`docs/baselines/zcode-4.1.2.json#roles.typography.uiFontSizeBase`
- owner：`repo`
- 退役条件：ZCode 4.1.2 基线变化或当前实现漂移时重新打开。
- 状态：`resolved`

### D-034 工具卡/对话框几何、阴影、动效与摘要对齐

- 类别：`aligned-reference`
- 角色：`components.alertDialog`、`radii.shadow2xl`、`motion.duration100`
- 组件：—
- ZCode 期望：AlertDialog 448/20/16/100ms；shadow alpha≈0.251；工具摘要主文本 foreground、14px
- 插件实际：几何一致；shadow rgba .25；duration 100ms；TC1/TC2/TC5 摘要已落
- 理由：数值一致或 8-bit 近似等价
- 影响：参考基线；AlertDialog 底色另见 D-022
- 证据：`docs/design-language/deviations-draft.md::T-REF-006`、`docs/design-language/deviations-draft.md::T-REF-010`、`docs/baselines/zcode-4.1.2.json#roles.components.alertDialog`、`docs/design-language/generated/tokens.md`、`src/client/archive-confirm.ts`、`docs/COVERAGE-MATRIX.md:207`、`src/client/conversation-layout.ts:500-507`
- owner：`repo`
- 退役条件：ZCode 4.1.2 基线变化或当前实现漂移时重新打开。
- 状态：`resolved`

### D-035 插件自有 Switch 32×18

- 类别：`aligned-reference`
- 角色：`components.switchDefault`
- 组件：`settings-page`
- ZCode 期望：32×18
- 插件实际：插件自有开关 32×18
- 理由：已对齐；宿主 Switch 另见 D-014
- 影响：参考基线
- 证据：`docs/design-language/deviations-draft.md::T-REF-007`、`src/client/settings-page-styles.ts:148-155`
- owner：`repo`
- 退役条件：ZCode 4.1.2 基线变化或当前实现漂移时重新打开。
- 状态：`resolved`

### D-036 浮层不透明表面，旧毛玻璃偏离已推翻

- 类别：`aligned-reference`
- 角色：`colors.menu`、`radii.shadowMd`
- 组件：`tool-menu`
- ZCode 期望：菜单/composer 不透明，无毛玻璃
- 插件实际：不透明；旧“维持毛玻璃”裁决被用户截图否证
- 理由：已按活体重新对齐
- 影响：参考基线
- 证据：`docs/design-language/deviations-draft.md::T-REF-008`、`src/client/zcode-theme.ts:410-425`、`src/client/composer-tool-menus.ts:15`
- owner：`repo`
- 退役条件：ZCode 4.1.2 基线变化或当前实现漂移时重新打开。
- 状态：`resolved`

### D-037 权限 chip 完全访问警告色忠实复刻

- 类别：`aligned-reference`
- 角色：`colors.warning`
- 组件：`composer`
- ZCode 期望：#e07b00/#ff8a30
- 插件实际：同值
- 理由：用户明示保持一致；已知上游 AA 问题，不是插件偏离
- 影响：参考基线，附可访问性 caveat
- 证据：`docs/design-language/deviations-draft.md::T-REF-009`、`src/client/CodexSidebar.tsx:436-451`
- owner：`repo`
- 退役条件：ZCode 4.1.2 基线变化或当前实现漂移时重新打开。
- 状态：`resolved`

### D-038 字体栈 CJK 前置与弹层 16px 圆角

- 类别：`aligned-reference`
- 角色：`typography.fontSans`、`typography.fontMono`、`radii.2xl`
- 组件：`settings-page`、`tool-menu`
- ZCode 期望：等宽栈前置 CJK；弹层 rounded-2xl=16
- 插件实际：同源实现
- 理由：已对齐
- 影响：参考基线
- 证据：`docs/design-language/deviations-draft.md::T-REF-011`、`src/client/zcode-tokens.ts:522-524`、`src/client/zcode-tokens.ts:532-542`
- owner：`repo`
- 退役条件：ZCode 4.1.2 基线变化或当前实现漂移时重新打开。
- 状态：`resolved`

### D-039 C11 ARIA 树键盘模型已实现

- 类别：`aligned-reference`
- 角色：—
- 组件：`sidebar`
- ZCode 期望：ARIA tree：roving tabindex、方向键、Home/End、aria-level、presentation 归一化
- 插件实际：当前 tree-keyboard.ts 实现上述模型；Enter/Space 由行内元素处理
- 理由：旧矩阵🔀标记已失效，以当前源码为准
- 影响：参考基线
- 证据：`docs/design-language/deviations-draft.md::T-UNC-001`、`docs/COVERAGE-MATRIX.md:112`、`src/client/tree-keyboard.ts:1-26`
- owner：`repo`
- 退役条件：ZCode 4.1.2 基线变化或当前实现漂移时重新打开。
- 状态：`resolved`

### D-043 会话滚动条静息常显（推翻 night2 的自动隐藏口径）

- 类别：`aligned-reference`
- 角色：—
- 组件：—
- ZCode 期望：ZCode 4.2.0 应用本体 app.asar 全局规则 *{scrollbar-width:thin;scrollbar-color:var(--color-border) transparent}，--color-border = color-mix(in oklab, var(--color-neutral-950) 10%, transparent)：会话区滚动条全程常显 10%，无自动隐藏、无熄灭计时。
- 插件实际：zcode-theme.ts 滚动条段静息档 --dsh-scrollbar-thumb: var(--dsw-alias-scrollbar-bg-l1)（亮 rgba(10,10,10,.1) / 暗 rgba(255,255,255,.1)）常显；滚动中/悬停提亮到 --dsw-alias-scrollbar-hover-l1（30%），拖拽 45%。活体实测：静息 rgba(10,10,10,0.1) → 滚动中 rgba(64,64,64,0.3) → 停 1.3s 回落 rgba(10,10,10,0.1)。
- 理由：night2 surface-6 M5 的「静息 transparent → 1s 熄灭」取自 ZCode 3.x 工作区根实现（JS 侧另有一套自绘滚动条），不是 4.1.2/4.2.0 会话区口径；原口径下滚动条静息完全不可见，用户报「滚动时看不到自己在长对话里的位置」。用户 2026-12-08 选择「滚动时显形即可」，故按 4.2.0 常显口径修正——这是推翻旧偏离、回到 ZCode 本体的对齐。
- 影响：会话区右缘常驻一条 10% 灰条（宽 5px + 3px 透明边）。比原先「静息全透明」更显眼，但这是 ZCode 4.2.0 的实际形态。状态机（active/hover/dragging 三档 + 总闸 html[data-dcu-scrollbar-autohide]）完全保留，模块不在场时仍回落宿主默认。
- 证据：`docs/KNOWN-ISSUES.md::§82.1 证据 2（ZCode 4.2.0 app.asar 全局 scrollbar 规则与 --color-border 原文）`、`src/client/zcode-theme.ts::静息常显`、`src/client/scrollbar-autohide.ts::data-dcu-scrollbar-active`、`tests/scrollbar-idle-visible.assert.ts::静息档不得为透明`、`tests/scrollbar-autohide-owner.test.mjs::滚动→停歇完整周期内 active 必然清除`
- owner：`repo`
- 批准：J管 / 2026-12-08
- 复核日期：2026-12-31
- 退役条件：ZCode 会话区改回自动隐藏，或 4.x 后续版本把 * 规则从会话区排除。
- 状态：`resolved`
