/**
 * 宿主锚点契约 —— 上游哈希类名锚点的存在性自检。
 *
 * ## 为什么需要它
 *
 * 本插件走**令牌优先**策略，皮肤层（`zcode-skin.ts`）不针对宿主类名写任何规则。
 * 但「宿主集成层」必须依赖上游的 CSS Module 哈希类名才能定位元素——
 * 新建会话页的排版、输入壳的发送键、工作区行、工具菜单，都是靠
 * `[class*="_composerHero"]`、`[class$=_primary]` 这类锚点接上去的。
 *
 * 这类锚点的风险不是「会不会变」，而是**变了没人知道**：上游改一次构建，
 * 哈希后缀或块名一变，选择器就选不中任何元素——样式表还在、代码也没报错，
 * 只是界面悄悄少了一块。用户不会截图来投诉「我的新建会话页排版不对」，
 * 他们只会觉得「这个插件好像没什么效果」。
 *
 * 这与 `foreign-content-contract.ts` 面对的是同一类问题（第三方改名 → 静默失效），
 * 处理方式也一致：**把静默失效变成响亮失效**。
 *
 * ## 为什么只检查一部分锚点
 *
 * 18 个锚点里，多数只在特定状态下出现（工具菜单内部、设置页某个分区）。
 * 无条件检查它们会制造大量误报，而**误报比不报更糟**——用户会学会忽略这条警告。
 * 因此这里只登记**前置条件可确定**的锚点：作用域容器在场时，组内锚点就必须在场。
 * 其余锚点登记在 `docs/ZCODE-DESIGN.md` §12 的清单里备查，但不参与运行时自检。
 */

/** 一组共享同一前置条件的宿主锚点。 */
export interface HostAnchorGroup {
  /** 作用域容器。只有它存在于文档中时，才检查组内锚点。 */
  readonly scope: string
  /** 这组锚点集体缺失意味着什么（写进警告，让人一眼知道影响面）。 */
  readonly consequence: string
  /** 组内锚点（CSS 选择器片段，相对于 scope 查找）。 */
  readonly anchors: readonly string[]
}

/**
 * 参与运行时自检的锚点组。
 *
 * 新增依赖上游哈希类名的代码时，**必须**把锚点登记到这里（`tests/design-system.assert.ts`
 * 会校验源码里用到的锚点都在本表中），否则上游改名后仍然是静默失效。
 */
export const HOST_ANCHOR_GROUPS: readonly HostAnchorGroup[] = [
  {
    scope: '[data-phase=hero]',
    consequence: '新建会话页的整体排版（hero 标题、引导区宽度、工作区行）会整块失效',
    anchors: [
      '[class*="_composerHero"]',
      '[class$="_stack"]',
      '[class$="_headline"]',
      '[class*="_heroWorkspaceRow"]',
      '[class$="_fishHitbox"]',
    ],
  },
  {
    scope: '[data-composer-card]',
    consequence: '发送键会退回宿主默认配色，加号的悬停底与输入壳尺寸规则失效',
    /*
     * 2026-12-14（DSH 0.3.0-rc.2 升级）：两条锁哈希前缀的锚点失效。
     *   0.2.1-rc.2 活体：访问模式 = `wXeviG_trigger`，模型选择 = `cl2Rlq_trigger`；
     *   0.3.0-rc.2 活体：访问模式 = `SJRB_q_trigger`，模型选择 = `htuFrW_trigger`。
     * 块名 `trigger` 两版都在，变的只是构建哈希前缀——正是 HOST-UPGRADE-PROTOCOL §2.2
     * 「判断没断只能按块名」说的那种情形。因此改用块名片段 `[class*="_trigger"]`，
     * 再用 aria-label 区分两个按钮（宿主两个版本的标签都稳定）。
     * 活体验证（0.3.0-rc.2 @9223）：新选择器 permission=1 / model=1，旧哈希各 0。
     */
    anchors: ['[class$=_primary]', '[class*="_add"]', '[class*="_trigger"]'],
  },
  {
    scope: '[data-conversation-scroll] .md-code-block',
    consequence: 'D1 围栏码卡只剩令牌底色：头部条退回宿主深条、码体失去 shiki 底/字与圆角',
    anchors: ['[class*="_bannerWrap"]'],
  },
]

/** 缺失的锚点描述，形如 `[data-phase=hero] > [class$="_headline"]`。 */
export type MissingHostAnchor = string

/**
 * 全部已知锚点清单中**不参与自检**的那部分。
 *
 * 它们都只在特定状态下出现（菜单打开、有附件、某个设置分区被选中），前置条件无法
 * 从 DOM 本身判断，无条件检查只会制造误报。这里登记备查，并在上游改名时靠人工比对。
 *
 * `tests/design-system.assert.ts` 会校验「源码里出现的每个锚点都在清单里」（本表 ∪
 * `HOST_ANCHOR_GROUPS`）——新增锚点必须显式回答一次「它能不能自检」。
 */
export const UNCHECKED_HOST_ANCHORS: readonly { readonly anchor: string; readonly why: string }[] = [
  { anchor: '_section', why: '只在设置页的特定分区渲染，分区结构各不相同。失效后果：设置页分区正文的标题/导语排版规则整块失效（models/plugins/agent-presets 三个分区）' },
  { anchor: '_title', why: '同上：分区标题只在部分分区存在。失效后果：分区标题的字号/字重/间距回落宿主默认值' },
  { anchor: '_heading', why: '同上。失效后果：设置壳标题与官方页自带标题的去重规则失效，标题会重复出现' },
  { anchor: '_intro', why: '关于页的可选导语段。失效后果：导语段落的行高与颜色回落宿主默认值（可见差异）' },
  { anchor: '_detailsCol', why: '设置页详情列，窄屏下会被移除。失效后果：mica 原生背景下详情列失去不透明白底，设置页透出模糊背景' },
  { anchor: '_centerCol', why: '同上。失效后果：mica 原生背景下中列失去不透明白底，设置页透出模糊背景' },
  { anchor: '_viewport', why: '只在工具菜单/弹层打开时出现。失效后果：菜单视口不再限制高度，长菜单溢出到屏幕外且无法滚动' },
  { anchor: '_itemIcon', why: '同上。失效后果：菜单项图标回落宿主默认尺寸（16px 规则失效）' },
  { anchor: '_danger', why: '树菜单危险行（Menu.module 的 .danger 块，_danger_<hash>）：只在右键菜单打开且含 danger 项时出现（night2 surface-1 #4 危险行高亮注入）；前置条件无法从 DOM 先验判定，不参与自检。失效后果：删除行高亮回落红薄底（安全降级）' },
  { anchor: '_footer', why: '同上。失效后果：菜单底部区失去固定高度与上内距，菜单末项贴边' },
  { anchor: '_selected', why: '只在菜单项被选中时出现。失效后果：选中项的强调底色规则失效，选中态与普通项无视觉区分' },
  { anchor: '_rail', why: '只在输入框有附件时出现。失效后果：附件条与输入框之间的 -6px 负边距失效，附件区多出一条空隙' },
  { anchor: '_toBottomSlot', why: '只在会话未位于底部时渲染（回到底部按钮出现时）' },
  { anchor: '_workspace', why: '只在 hero 的工作区行存在时渲染（无工作区时整行不渲染）' },
  { anchor: '_leadingSeat', why: '标题栏左侧座位：只在桌面标题栏布局下渲染；关合侧栏去重时用 :has(button[aria-label=打开侧边栏]) 限定，缺失即不隐藏（安全降级）' },
  { anchor: 'widthHandle', why: '会话区拖动改宽的手柄：只在会话视图渲染；插件固定 ZCode 列宽后拖拽不再改变视觉宽度（2026-12-17 活体实测），只用于整只隐藏（display:none），缺失即无操作（安全降级）' },
  { anchor: '_markdown', why: 'markdown 宿主容器的模块名锚（_markdown_<hash>）：只在会话含 markdown 消息时渲染，空会话/新会话页没有——前置条件无法从 DOM 先验判定，不参与运行时自检。失效后果：⑧ 的 p 段后距静默失效（段落变密，目检可发现）' },
  { anchor: '_header', why: '顶栏/代码卡头部共用块名 `_header`：① 会话顶栏 `<header class="kiGsTW_header">`（0.3 活体；0.2.x 为 ST7X_W_header，已退役）——顶栏图标按钮几何、页签字号、圆角规则都挂在 `header[class*="_header"]` 上，失效后果：整套顶栏样式静默失效；② 代码卡头部条内容行（_header_<hash>）：只在含代码块的会话渲染——失效后果：头部字号回落宿主 11px（批次1 已对齐 text-ui-base 14px）。2026-12-15 0.3 适配把两处合并登记到同一块名条目' },
  { anchor: '_language', why: '代码卡语言标签（_language_<hash>）：只在含代码块的会话渲染——前置条件无法先验判定，不参与运行时自检。失效后果：标签色回落宿主 50%（批次1R 已对齐全前景）' },
  { anchor: '_action', why: '代码卡动作钮（_action_<hash>，换行/复制）：只在含代码块的会话渲染——前置条件无法先验判定，不参与运行时自检。失效后果：钮几何回落宿主 24×24（批次1R 已对齐 28×28/r8）' },
  { anchor: '_ioCard', why: '工具卡展开体卡片（_ioCard_<hash>，MessageItem.module）：只在工具卡展开时渲染——前置条件无法先验判定，不参与运行时自检。失效后果：圆角/边回落宿主 8px/0.5px（批次7 已对齐 xl/1px/l2）' },
  { anchor: '_ioSection', why: '工具卡展开体输出区（_ioSection_<hash>）：只在工具卡展开时渲染——同上不参与自检。失效后果：内距回落宿主 12/16（批次7 已对齐 12/12）' },
  { anchor: '_thinkBody', why: '推理块内容体（[class*="_thinkBody"] 块名片段，不锁哈希）：只在思考块展开时渲染。失效后果：推理竖线消失。2026-12-14：0.2.1→0.3.0 升级后 HiSsxa 哈希前缀消失、块名存活，故改为块名' },
  { anchor: '_tab', why: '顶栏页签块名（[class*="_tab"]，0.3 活体 kiGsTW_tab / nOwKkW_tab）：只在会话视图页签渲染。失效后果：HD3 页签 14px/600 规则失效（回落宿主 13px/500）。2026-12-15 由 ST7X_W_tab 迁移' },
  { anchor: '_tabs', why: '顶栏页签外层包裹（[class*="_tabs"]，0.3 活体 kiGsTW_tabs，宿主带 10px 上外边距）：只在会话视图渲染。失效后果：顶栏总高被撑到 58px（目标 48px）；用 :has([data-dcu-inline-tabs]) 限定只命中包住插件页签的那一层' },
  { anchor: 'data-model-menu', why: '模型选择菜单的宿主公开属性（0.3.0 npm dsh-client-ui-model-selection / dsh-client-ui-agent-team 与桌面 app.asar 实测存在）：只在模型菜单打开时渲染，前置条件无法从 DOM 先验判定。失效后果：模型菜单的 elevation 语义挂载（P1-2）失效、回落宿主默认描边' },
  { anchor: 'data-message-bubble', why: '用户消息气泡的宿主公开属性（0.3.0 primitives UserMessageBubble）：只在用户消息渲染。2026-12-15 登记：user-bubble-collapse.ts 与 components.json 已消费它，作为 [class*="bubble"] 的替代主锚；退役条件：宿主提供独立 data-slot（如 conversation.user.bubble）时删除' },
  /*
   * 2026-12-15（DSH 0.3.0-rc.2，P1-1）：退役 5 条 ST7X_W_* 锁哈希锚点
   * （ST7X_W / ST7X_W_crumbSeg / ST7X_W_header / ST7X_W_headerUtilities / ST7X_W_tab）。
   * 0.3 活体：`[class*="ST7X_W"]` = 0，顶栏族换成 `kiGsTW_*`，且块名 `crumbSeg` → `crumbs`。
   * 插件已改为块名选择器（`header[class*="_header"]` / `_headerUtilities` / `_crumbs` / `_tab` / `_tabs`），
   * 不再引用旧前缀。退役条件（已满足）：确认不再支持 0.2.x，或旧前缀在桌面构建中不再出现时删除。
   * 保留此注释作为历史记录；旧前缀重新启用时需重新登记并补使用点。
   */
  { anchor: '_card', why: '用户消息卡片/审批卡（[class*="_card"] 块名片段，不锁哈希）：只在对应卡片渲染。失效后果：用户气泡底色与圆角规则失效。2026-12-14：gOeFyG 哈希前缀在 0.3 消失、块名存活' },
  /*
   * 6.4 退役与新登记（2026-12-07）。
   *
   * 退役：`IzP3Va_userRow` / `IzP3Va_userStack` / `IzP3Va_attachmentRow` / `IzP3Va_retryRow`
   * 曾作「旧版结构兜底」登记，实际方向搞反了——`IzP3Va_` 是当前活体（0.2.1-rc.2）的
   * MessageItem 哈希前缀，仓库 node_modules 里的最低支持版本（0.2.0-rc.2）用 `Sixlwa_`，
   * 那四条规则在 0.2.0-rc.2 上一条都命中不了。
   *
   * 取代：改用「块名片段」写法（`[class*="userRow"]` 等），不锁哈希前缀，两个版本都覆盖。
   * 这类片段仍要登记——它依赖块名不变，只是不依赖哈希，失效风险比锁哈希低一档。
   * 活体实测新旧选择器命中的元素集合完全一致（lost 0 / gained 0）。
   */
  { anchor: 'userRow', why: '用户轮行（[class*="userRow"] 块名片段，不锁哈希）：只在用户消息渲染。失效后果：用户轮行内间距 4px 失效（气泡与动作行之间变松）。替代物：待宿主提供 user 轮专用 slot' },
  { anchor: 'userStack', why: '用户轮堆栈（[class*="userStack"] 块名片段，不锁哈希）：只在用户消息渲染。失效后果：用户轮右对齐与 576px 限宽同时失效（气泡左对齐、可撑满整行）' },
  { anchor: 'attachmentRow', why: '附件行（[class*="attachmentRow"] 块名片段，不锁哈希）：只在消息含附件渲染。失效后果：附件图失去 1px 描边与 xl 圆角' },
  { anchor: 'retryRow', why: '重试行（[class*="retryRow"] 块名片段，不锁哈希）：只在消息可重试渲染。失效后果：重试摘要文字回落宿主 50% 前景（偏亮）' },
  { anchor: 'bubble', why: '用户气泡类名片段（[class*="bubble"]，命中宿主 MessageItem 模块的哈希类名）。2026-12-07 实测：DSH 0.2.1-rc.2 的真实会话里气泡只有哈希类名、没有 data-v4-user-input-bubble 属性；插件此前 7 处 CSS 与折叠逻辑全依赖该属性，因而整体失效且无报错。现用 [data-chat-flow-kind="user"] 限定作用域后再取该类名片段。退役条件：DSH 0.3 起气泡本体已无此 local（迁到 primitives 的 UserMessageBubble，改用宿主公开属性 data-message-bubble），本分支降级为 0.2.x 兜底；确认不再支持 0.2.x 时删除。失效后果：0.2.x 上的气泡圆角/内边距/行高与折叠钮失效（静默）' },
  { anchor: '_frame', why: '轮次导航外框（[class*="_frame"] 块名片段）。2026-12-15 复核：0.3 活体 `_frame` 命中 2 个（PIRFFq_frame / tnXGgG_frame，均**不是**轮次导航），官方轮次导航的外框是 dsh-client-ui-chat 的 `_4if9eW_frame`（单轮会话宿主不渲染，见 official-turn-navigator.ts 注释）。块名本身存活但已不是唯一含义，消费方必须再按结构限定。失效后果：预览边框、圆角与高度上限失效' },
  { anchor: '_marks', why: '轮次刻度容器（[class*="_marks"] 块名片段）：**同时是「这是官方轮次导航」的识别依据**（official-turn-navigator.ts）。刻度本体一律用 `[class*="_marks"] > *` 取，不得写成 `[class*="_mark"]`——后者会误伤 `_8_ESW_markdown`（0.3 活体 5 处，P1-3）。失效后果：识别失败 → 插件自绘一条，可能与官方并存（历史坑 1.15.8/1.15.9）' },
  { anchor: '_preview', why: '悬停预览框（[class*="_preview"] 块名片段）：只在悬停/预览态渲染。失效后果：预览排版与过渡失效' },
  { anchor: '_previewPrompt', why: '预览提示词（[class*="_previewPrompt"] 块名片段）：只在预览态渲染。失效后果：提示词排版失效' },
  { anchor: '_previewResponse', why: '预览响应（[class*="_previewResponse"] 块名片段）：只在预览态渲染。失效后果：响应排版失效' },
  { anchor: '_slot', why: '导航槽位容器（[class*="_slot"] 块名片段）：nav 的 top 相对它解析，**懒挂载检测也用它**。失效后果：轮次导航顶对齐静默失效' },
  { anchor: 'sidebarCol', why: '侧栏列块名（[class*="sidebarCol"]，0.3 活体实测 DIV.PIRFFq_sidebarCol，宿主 dsh-client-ui-layout）：只在侧栏渲染。2026-12-15 由已退役的 0.2.x 完整哈希名 `_6Qf49G_sidebarCol` 迁到块名——哈希每次重建都换，块名不换。失效后果：侧栏列的组件-宿主映射失去治理锚点（本插件可执行代码不直接消费它，components.json 用它标注 sidebar 组件对应的宿主模块）' },
  /*
   * 2026-12-15（DSH 0.3.0-rc.2）：退役 4 条锁哈希锚点。
   * 活体 9223 实测 `_6Qf49G_sidebarCol` / `_8HJdBW_group` / `_item_4ub78_90` / `_text_1rdzk_17`
   * 全部 0 命中（0.2.x 的构建哈希，0.3 已换族）。其中前三条在源码里只剩注释（CodexSidebar.tsx:121、
   * zcode-skin.ts:70、composer-tool-menus.ts:57），第四条原是 G1 工具摘要行的可执行选择器，
   * 已改写为 `[data-tool] [class*="_summary"]`（见 conversation-layout.ts G1 段）。
   * 退役条件（已满足）：确认不再支持 0.2.x，且源码可执行位不再引用这些完整哈希名。
   * 保留此注释作为历史记录；旧前缀重新启用时需重新登记并补使用点。
   */
  /*
   * 2026-12-15（DSH 0.3.0-rc.2）：G1 工具摘要行改用宿主公开属性 `data-tool` 锚定作用域。
   * 它不登记进本表：`extractHostSelectorAnchors` 只认 `[class*=…]` 与裸类选择器，
   * `[data-tool]` 两者都不是，登记后会被 design-system.assert 的「清单里有但源码与组件矩阵
   * 都不再使用」判成残留；它的来龙去脉写在该规则自己的注释里（conversation-layout.ts G1 段）。
   */
  { anchor: '_summary', why: '工具摘要文本块名（[class*="_summary"]）：0.3 起摘要文本本身就是该元素，不再有嵌套 _text 子元素；同模块还有 _summarySuffix / _errorSummary / _stoppedSummary，用 :not([class*="_summarySuffix"]) 排掉后缀。作用域由宿主公开属性 data-tool 限定。失效后果：G1 主文本字号/前景回落宿主值' },
  { anchor: '_summarySuffix', why: '工具摘要后缀块名（[class*="_summarySuffix"]，0.3 dsh-client-ui-tool 的 ToolRow）：G1 用 :not() 显式排除它——ZCode 口径下后缀属次要信息，应保持宿主弱一档。只作为排除项出现，不参与自检' },
  { anchor: 'markdownPreview', why: 'trajectory 包的 markdown 预览块名（rh_gBW_markdownPreview）：⑧ 正文段距规则改用无尾下划线的 [class*="_markdown"] 后，必须用 :not() 排掉它，否则工具轨迹预览里的 p 会被误改段距。只作为排除项出现，不参与自检' },
  { anchor: 'markdownPayload', why: 'trajectory 包的 markdown 载荷块名（rh_gBW_markdownPayload）：同 markdownPreview，⑧ 规则用 :not() 排除。只作为排除项出现，不参与自检' },
  { anchor: 'crumbCurrent', why: '顶栏当前面包屑：只在会话视图渲染。失效后果：当前页签定位规则失效' },
  { anchor: 'crumbs', why: '顶栏面包屑容器：只在会话视图渲染。失效后果：面包屑布局规则失效' },
  { anchor: '_crumbs', why: '顶栏面包屑容器块名（[class*="_crumbs"]，0.3 活体 kiGsTW_crumbs；0.2.x 块名 crumbSeg 已消失）：只在会话视图渲染。失效后果：HD5 面包屑图标按钮 28×28 规则失效（回落宿主小尺寸）' },
  { anchor: '_actions', why: '会话/外来表面操作组（[class*="_actions"] 块名片段）：只在操作行渲染。失效后果：操作按钮排序、几何与悬停显隐失效' },
  { anchor: 'dsh-po-', why: '第三方 prompt-optimizer 前缀：只在插件安装时渲染。失效后果：外来按钮胶囊圆角收敛失效' },
  { anchor: 'headerActions', why: '顶栏操作区模块：只在会话视图渲染。失效后果：顶栏操作区布局失效' },
  { anchor: 'headerUtilities', why: '顶栏工具区模块：只在会话视图渲染。失效后果：顶栏工具区布局失效' },
  { anchor: '_headerUtilities', why: '顶栏右侧工具区块名（[class*="_headerUtilities"]，0.3 活体 kiGsTW_headerUtilities）：只在会话视图渲染。失效后果：HD5 工具区纯图标按钮 28×28 规则失效' },
  { anchor: '_column', why: '会话内容列（[class*="_column"] 块名片段）：活体 0.3 实测唯一命中（tnXGgG_column, maxWidth 824px, 含 107 flowItem），是 67 条排版规则的作用域限定符。失效后果：内容列限宽、行高、字距、标题/列表/码块排版整块失效' },
  { anchor: '_flowItem', why: '会话轮次项（[class*="_flowItem"] 块名片段）：活体 0.3 命中 107 个。失效后果：轮次间距与悬停动作行显隐失效' },
  // 2026-12-07（6.1 重写选择器解析后清理）：原 `icaHSq_toBottomSlot` 已移除。
  // 代码与 components.json 都改用片段匹配（`[class*="toBottomSlot"]` 语义由
  // composer-visuals 的 `_add` 片段同理覆盖），完整哈希名只剩注释里的文档价值。
  // 保留此注释以留存历史；若将来需要按完整哈希名定位，重新登记并同时补使用点。
  { anchor: '_timeStart', why: '外来表面开始时间标签（[class*="_timeStart"] 块名片段）。失效后果：时间标签定位失效' },
  { anchor: '_timeEnd', why: '外来表面结束时间标签（[class*="_timeEnd"] 块名片段）。失效后果：时间标签定位失效' },
  { anchor: 'selector', why: '设置页选择器模块：只在设置页选择控件渲染。失效后果：选择控件高度/字号收敛失效' },
  { anchor: 'themeCube', why: '设置页主题块模块：只在主题设置渲染。失效后果：主题块排除规则失效' },
  { anchor: 'titleCluster', why: '顶栏标题簇模块：只在会话视图渲染。失效后果：标题簇布局失效' },
  { anchor: 'titleRow', why: '顶栏标题行模块：只在会话视图渲染。失效后果：标题行布局失效' },
  // 2026-12-07（6.1 清理）：原 `yhfFVG_add` 已移除。代码与 components.json 统一用
  // 片段 `[class*="_add"]`（见 composer.default / hover / focus 的 hostAnchors），
  // 完整哈希名只剩注释里的文档价值。重新按全名定位时须同时补使用点。
]

/** 在给定根节点下审计锚点，返回缺失项。作用域不在场时跳过该组（不报）。 */
export function findMissingHostAnchors(root: ParentNode): MissingHostAnchor[] {
  const missing: MissingHostAnchor[] = []
  for (const group of HOST_ANCHOR_GROUPS) {
    const scope = root.querySelector(group.scope)
    if (scope === null) continue
    for (const anchor of group.anchors) {
      if (scope.querySelector(anchor) === null) missing.push(`${group.scope} > ${anchor}`)
    }
  }
  return missing
}

/** 缺失项反查它属于哪一组（用于警告文案）。 */
const groupOf = (missing: MissingHostAnchor): HostAnchorGroup | undefined =>
  HOST_ANCHOR_GROUPS.find(group => missing.startsWith(`${group.scope} > `))

/**
 * 缺失确认窗口（ms）。
 *
 * 2026-12-16（0.3 活体）：`[data-composer-card]` 先于输入区按钮挂载——
 * 卡片出现后的首帧只有 2 个按钮，`[class*="_trigger"]` 约 380ms 后才随控件挂载。
 * 旧实现在首帧就判「锚点缺失」并告警，于是每次刷新/切换会话都刷一条误报，
 * 真正的上游改名反而会被这条噪声淹没。
 *
 * 因此缺失必须持续到窗口结束才告警；期间锚点补齐则取消，不报警。
 * 取 1500ms：覆盖 0.3 实测的懒挂载间隔（~380ms）并在 CPU 高负载/慢机下留足余量；
 * 600ms 在并行跑单测+多浏览器时仍会误报（2026-12-18 全量审计实测）。对真实失效只延迟 1.5s。
 */
export const HOST_ANCHOR_STABILITY_MS = 1500

/**
 * 持续审计宿主锚点：作用域在场但锚点缺失即报警。
 * 同一组缺失只报一次（上游改名会同时打掉一整组，重复报没有新信息）。
 *
 * 缺失需在 `HOST_ANCHOR_STABILITY_MS` 内持续存在才告警，避免懒挂载首帧误报。
 *
 * @param root - 观察根节点，默认 `document.body`。
 * @returns dispose 函数。
 */
export function observeHostAnchors(root: HTMLElement | null = typeof document === 'undefined' ? null : document.body): () => void {
  if (root === null) return () => {}
  const reported = new Set<string>()
  const pending = new Map<string, { timer: number; signature: string }>()
  let active = true
  let scheduled = false
  let frame: number | undefined
  let timeout: number | undefined

  const clearPending = (scope: string): void => {
    const entry = pending.get(scope)
    if (entry === undefined) return
    window.clearTimeout(entry.timer)
    pending.delete(scope)
  }

  const check = (): void => {
    frame = undefined
    timeout = undefined
    scheduled = false
    if (!active) return
    // 2026-10-28（T2 深审）：侧栏开合动画期间每帧都有 DOM 写入 → 观察器每帧调度一次，
    // 而一次审计要对每组作用域做 querySelector（全文档走查）。
    // 动画期间锚点不可能改名或消失，跳过；动画结束后的下一批 mutation 会自然再跑。
    if (typeof document !== 'undefined' && document.querySelector('[data-dcu-sidebar-motion]') !== null) return
    const missing = findMissingHostAnchors(root)
    // 按组聚合，避免一次改名刷出 5 条几乎相同的警告。
    const byScope = new Map<string, MissingHostAnchor[]>()
    for (const item of missing) {
      const scope = item.split(' > ')[0]
      byScope.set(scope, [...(byScope.get(scope) ?? []), item])
    }
    /*
     * 6.3「锚点恢复后清除告警状态」：这里必须把**已经不在缺失列表里**的作用域从 reported 删掉。
     *
     * 只加不删的后果不是重复刷屏（那是靠 reported 挡住的），而是更隐蔽的一种：锚点恢复后，
     * 上游又改了一次名让同一个作用域再次缺失——这一组还被 reported 记着，**再也不会告警**。
     * 用户的界面在那次二次改名后静默失效，哨兵一声不吭，而响一声正是它存在的唯一理由。
     * 去重语义应当是「同一次失效只报一次」，不是「同一作用域一辈子只报一次」。
     */
    for (const scope of [...reported]) {
      if (!byScope.has(scope)) reported.delete(scope)
    }
    for (const scope of [...pending.keys()]) {
      if (!byScope.has(scope)) clearPending(scope)
    }
    for (const [scope, items] of byScope) {
      if (reported.has(scope)) continue
      const signature = items.join('|')
      const existing = pending.get(scope)
      if (existing !== undefined) {
        if (existing.signature === signature) continue
        clearPending(scope)
      }
      const timer = window.setTimeout(() => {
        pending.delete(scope)
        if (!active || reported.has(scope)) return
        // 窗口结束时重新读一遍 DOM：懒挂载补齐了就不报，真缺才报。
        const latest = findMissingHostAnchors(root).filter(item => item.startsWith(`${scope} > `))
        if (latest.length === 0) return
        reported.add(scope)
        const consequence = groupOf(latest[0])?.consequence ?? '相关样式会静默失效'
        console.warn(
          `[dsh-zcode-ui] 宿主锚点失效：${scope} 在场，但契约锚点缺失 ${latest.map(item => item.split(' > ')[1]).join('、')}。`
          + ` 后果：${consequence}。`
          + ' 多半是上游改了 CSS Module 的块名或哈希——请更新 HOST_ANCHOR_GROUPS 与对应样式'
          + '（见 docs/ZCODE-DESIGN.md §12）。',
        )
      }, HOST_ANCHOR_STABILITY_MS)
      pending.set(scope, { timer, signature })
    }
  }

  const schedule = (): void => {
    if (!active || scheduled) return
    scheduled = true
    // 宿主一次状态切换会连打多个 mutation，合并到下一帧再查，避免重复计算。
    if (typeof requestAnimationFrame === 'function') frame = requestAnimationFrame(check)
    else timeout = window.setTimeout(check, 16)
  }

  /*
   * 6.3「observer 观察 motion 属性或动画落定显式触发」。
   *
   * 原来只订阅 `{ childList: true, subtree: true }`，漏了两条路径：
   *   · 动画**开始**时若没有 childList 变更，观察器根本不触发，check() 也就不会跑；
   *   · 动画**结束**时移除 motion 属性是一次 attribute 变更，订阅里没有它，落定后不会补跑。
   * 于是「恰好发生在动画期间的锚点变化」要等到下一次无关的 DOM 变更才被发现。
   *
   * 现在订阅 motion 属性本身：挂上时 check() 会走动画跳过分支（不读布局），
   * 移除时正好是落定，补跑一次。属性挂在 documentElement 上（见 sidebar-width.ts），
   * 在 `root = body` 时它是 root 的父级，所以用一个独立观察器盯 documentElement 的这一个属性。
   */
  const observer = new MutationObserver(schedule)
  observer.observe(root, { childList: true, subtree: true })
  // 6.3：motion 属性挂在 documentElement 上（见 sidebar-width.ts）。它不在 `root`（通常是
  // document.body）的子树里，所以必须单独观察这一个属性；否则动画结束时摘标记不会触发补跑。
  const motionTarget = typeof document === 'undefined' ? null : document.documentElement
  let motionObserver: MutationObserver | undefined
  if (motionTarget !== null) {
    const target: Node = motionTarget
    motionObserver = new MutationObserver(records => {
      if (records.some(record => record.attributeName === 'data-dcu-sidebar-motion')) schedule()
    })
    motionObserver.observe(target, { attributes: true, attributeFilter: ['data-dcu-sidebar-motion'] })
  }
  check()
  return () => {
    if (!active) return
    active = false
    observer.disconnect()
    motionObserver?.disconnect()
    if (frame !== undefined) cancelAnimationFrame(frame)
    if (timeout !== undefined) window.clearTimeout(timeout)
    for (const scope of [...pending.keys()]) clearPending(scope)
    pending.clear()
    frame = undefined
    timeout = undefined
    scheduled = false
  }
}
