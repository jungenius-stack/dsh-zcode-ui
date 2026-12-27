import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'

const sidebar = readFileSync(new URL('../src/client/CodexSidebar.tsx', import.meta.url), 'utf8')
const client = readFileSync(new URL('../src/client/index.ts', import.meta.url), 'utf8')
const locales = readFileSync(new URL('../src/client/locales.ts', import.meta.url), 'utf8')
const workspaceBrowser = readFileSync(new URL('../src/client/CodexWorkspaceBrowser.tsx', import.meta.url), 'utf8')
const scheduleBrowser = readFileSync(new URL('../src/client/ScheduleBrowser.tsx', import.meta.url), 'utf8')
const scheduleSessions = readFileSync(new URL('../src/client/schedule-sessions.ts', import.meta.url), 'utf8')
const sessionRowActions = readFileSync(new URL('../src/client/session-row-actions.tsx', import.meta.url), 'utf8')
const sessionMove = readFileSync(new URL('../src/client/session-move.ts', import.meta.url), 'utf8')
const archiveConfirmSrc = readFileSync(new URL('../src/client/archive-confirm.ts', import.meta.url), 'utf8')
const hoverCard = readFileSync(new URL('../src/client/workspace-hover-card.tsx', import.meta.url), 'utf8')
const sessionTree = readFileSync(new URL('../src/client/session-tree.tsx', import.meta.url), 'utf8')
const settingsNavigation = readFileSync(new URL('../src/client/settings-navigation.ts', import.meta.url), 'utf8')
const automationTaskSettings = readFileSync(new URL('../src/client/automation-task-settings.ts', import.meta.url), 'utf8')
const connectors = readFileSync(new URL('../src/client/ConnectorsSection.tsx', import.meta.url), 'utf8')
const pluginConfig = readFileSync(new URL('../src/client/plugin-config.ts', import.meta.url), 'utf8')
const pluginConfigSection = readFileSync(new URL('../src/client/PluginConfigSection.tsx', import.meta.url), 'utf8')
const globalPanels = readFileSync(new URL('../src/client/global-panels.tsx', import.meta.url), 'utf8')
const settingsPageSource = readFileSync(new URL('../src/client/CodexSettingsPage.tsx', import.meta.url), 'utf8')
const settingsStyles = readFileSync(new URL('../src/client/settings-page-styles.ts', import.meta.url), 'utf8')
const visualSources = [
  sidebar,
  workspaceBrowser,
  connectors,
].join('\n')

assert.doesNotMatch(client, /SkillsSettingsSection|id: 'skills'/, '技能页必须由独立技能管理插件提供')
assert.match(client, /'connectors'/, '连接器必须注册为设置分区')
assert.match(client, /registerPluginConfigSection/, '设置必须另挂一份官方插件管理页，不能改写内置插件')
assert.match(pluginConfig, /id: PLUGIN_CONFIG_SECTION_ID/, '插件配置必须使用独立设置分区 id')
assert.match(pluginConfig, /options.key === OFFICIAL_PLUGINS_PANEL_ID/, '插件配置必须复用官方 main 插件管理页')
assert.match(pluginConfig, /createPluginConfigSection\(Official, \(\) => t\('settings.pluginConfig'\), ctx.slots, bindPluginConfigLocale/, '插件配置必须把官方插槽账本和文案绑定交给设置副本')
assert.match(pluginConfig, /ctx.locale.bind\(ns as never\)/, '官方插件卡片文案必须走宿主 locale.bind')
assert.match(pluginConfigSection, /bindHookSources\(keyedHooks/, '官方 keyedHooks 必须绑成 use 钩子')
assert.match(pluginConfigSection, /'plugins.item'/, '插件配置必须转交官方 plugins.item，不能吞掉宿主插件设置页')
assert.match(pluginConfigSection, /'plugins.bundle.config'/, '插件配置必须转交官方 bundle.config，不能吞掉 PUA 设置')
assert.match(pluginConfig, /store: entry\.store/, '插件配置必须带上官方 store，官方页才能读到导航状态')
assert.match(pluginConfigSection, /'plugins.detail.section'/, '插件配置必须转交官方详情插槽，不能落到设置页出口')
// 2026-12-07（GLM 审计第 5 批）：旧写法匹配 `bindInjectFace|hookPropName`——两个函数只要还定义着就绿，
// 哪怕调用点被删掉。现在锁调用点：官方卡片的 props 必须并入原条目的 inject 面。
assert.match(pluginConfigSection, /\.\.\.bindInjectFace\(entry\.inject\)/, '官方插件卡片必须带上原条目的 inject 面，不能裸挂组件')
assert.match(pluginConfigSection, /getDerivedStateFromError/, '单张官方卡片崩溃时不得拆掉整页插件配置')
assert.doesNotMatch(pluginConfigSection, /emptyRenderSlot|renderSlot: empty/, '插件配置不得再用空 renderSlot 挡住官方配置插槽')
assert.doesNotMatch(pluginConfig, /id: 'plugins'/, '不得改写官方内置插件设置分区')
assert.match(locales, /'settings.pluginConfig': '插件配置'/, '插件配置必须提供中文导航')
assert.match(locales, /'settings.pluginConfig': 'Plugin configuration'/, '插件配置必须提供英文导航')
assert.match(sidebar, /settings:plugin-config/, '全局搜索必须能打开设置里的插件配置')
assert.doesNotMatch(client, /ArchivedSessionsSection|id: 'archived-sessions'/, '归档设置分区必须交由独立归档插件提供')
assert.equal(existsSync(new URL('../src/client/ArchivedSessionsSection.tsx', import.meta.url)), false, '本插件不得保留归档会话设置页面')
assert.match(sidebar, /sidebar\.newTask/, '侧栏必须显示新建任务')
// 2026-11-21 用户裁决（CodexSidebar.tsx 的 EXTENSIONS_GROUP_HIDDEN 注释）：侧栏不再画「扩展管理」整组。
// 这条原来写「必须显示扩展管理分组」，而渲染点一直在 `!EXTENSIONS_GROUP_HIDDEN` 里、常量恒为 true——
// 标题说显示、实际不显示。现在锁真实裁决：整组保持隐藏，标记只能挂在隐藏常量之下。
assert.match(sidebar, /const EXTENSIONS_GROUP_HIDDEN = true/, '扩展管理整组按 2026-11-21 裁决保持隐藏')
assert.match(sidebar, /!EXTENSIONS_GROUP_HIDDEN && <div className="dcu-extensions-group">/, '扩展管理标记只能挂在隐藏常量之下，不得绕开它渲染')
assert.match(sidebar, /sidebar\.experts/, '扩展管理首项必须跳转专家插件')
assert.match(sidebar, /sidebar\.schedule/, '侧栏必须显示定时任务入口')
assert.match(sidebar, /sidebar\.assistant/, '侧栏必须显示 IM 助理入口')
assert.match(sidebar, /selectExternalSection\(t\('sidebar\.experts'\)\)/, '专家菜单必须直达外部专家插件')
assert.match(sidebar, /selectExternalSection\(t\('sidebar\.skills'\)\)/, '技能菜单必须直达外部技能插件')
// 2026-10-12 更新：ZCode 改造后侧栏统一使用 Lucide 图标语言（`ZIconExperts` / `ZIconPlugins`），
// 不再与宿主设置页图标（IconUserOutlineMedium / IconPersonalizationOutlineMedium）同源——这是有意的设计变更。
// 注意原写法用 `[^]*` 跨全文匹配：插件那条会因为 host-icons.ts 的导入而"假通过"，这里改为有界间隔 + 真实图标组件。
assert.match(sidebar, /selectExternalSection\(t\('sidebar\.experts'\)\)[^]{0,200}ZIconExperts/, '专家菜单必须使用插件统一的 Lucide 专家图标')
assert.match(sidebar, /openPlugins\(\)[^]{0,200}ZIconPlugins/, '插件菜单必须使用插件统一的 Lucide 插件图标')
assert.match(sidebar, /selectExternalSection\(t\('sidebar\.schedule'\)\)/, '定时任务必须跳转设置中的定时任务分区')
assert.match(sidebar, /selectExternalSection\(\[t\('sidebar\.imSettings'\), 'IM助理'\]\)/, 'IM 助理必须同时匹配中英文设置分区标题')
// 2026-10-12 更新：本地 ScheduleIcon / ImAssistantIcon 已并入插件的 Lucide 图标集
//（`ZIconSchedule = CalendarClock`、`ZIconAssistant = Bot`），与本文档上方专家/插件图标同源。
// 锁「哪个按钮用哪个图标」而不是标识符：只留 import 行、把按钮里的图标换掉，旧的 `/ZIconSchedule/` 照样绿
// （隐藏的扩展分组里还留着一份同名用法）。间隔用有界惰性匹配，避开 onClick 里箭头函数的 `>`。
assert.match(sidebar, /aria-label=\{t\('sidebar\.schedule'\)\}[^]{0,400}?<ZIconSchedule size=\{16\} \/>/, '定时任务按钮必须使用时钟图标')
assert.match(sidebar, /aria-label=\{t\('sidebar\.assistant'\)\}[^]{0,400}?<ZIconAssistant size=\{16\} \/>/, 'IM 助理按钮必须使用聊天气泡图标')
assert.doesNotMatch(sidebar, /disabled title=\{t\('sidebar\.scheduleUnavailable'\)\}/, '定时任务不得再作为禁用占位')
assert.doesNotMatch(sidebar, /disabled title=\{t\('sidebar\.assistantUnavailable'\)\}/, 'IM 助理不得再作为禁用占位')
assert.doesNotMatch(sidebar, /IconGoalOutline16/, '定时任务不得再使用目标图标')
assert.doesNotMatch(sidebar, /IconAgentPresetOutline16/, 'IM 助理不得再使用 Agent 预设图标')
assert.doesNotMatch(sidebar, /selectSection\(t\('sidebar\.agentPresets'\)\)/, 'IM 助理不得跳转 Agent 预设设置页')
assert.match(sidebar, /selectSection\(t\('about\.nav'\)\)/, '依赖插件缺失时必须跳转关于页面')
assert.match(settingsNavigation, /onMissing\?\.\(\)/, '设置分区不存在时必须通知入口跳转关于页面')
assert.match(settingsNavigation, /pickSettingsSectionButton/, '设置跳转必须按优先标签选择分区')
assert.match(sidebar, /openSettingsSection\(\s*settingsSeat\.current,\s*\[t\('sidebar\.marketplace'\), t\('sidebar\.builtinPlugins'\), t\('settings\.pluginConfig'\)\]/, '插件菜单必须先开插件市场，没有市场再开内置插件；0.3 两者都没有时落到「插件配置」分区')
assert.doesNotMatch(sidebar, /openPluginsEntry|hasPluginsPanel|selectPanel\('plugins'\)/, '侧栏插件不得再打开官方主栏插件面板')
assert.match(globalPanels, /options.id === OFFICIAL_PLUGINS_PANEL_ID/, '官方顶栏插件入口必须隐藏，扩展管理已有入口')
assert.match(settingsPageSource, /active\?\.id === 'plugin-config' \? t\('settings.pluginConfig'\)/, '插件配置必须使用和常规一样的自有标题')
/* 2026-12-01 更正锁定值：旧断言锁的是 `:is(h1,p)`，但官方页的说明文字是 span（不是 p），
   那条选择器里的 p 从来没有命中过任何元素；同一段里的 justify-content:flex-end 反而把
   「说明 + 工具」一起推到右边（夹具实测说明左缘偏 320px）。现在只锁 h1，并新增几何断言
   在 scripts/verify-plugin-config-layout.mjs（左缘/右缘/上内边距/标题到分组间距四项）。
   意图不变：官方页自带标题必须隐藏，避免和设置壳标题重复。 */
assert.match(settingsStyles, /\.dcu-plugin-config \[data-plugin-panel\]>header h1\{display:none\}/, '插件配置必须隐藏官方页自带标题，避免和设置壳标题重复')
assert.match(settingsPageSource, /parentElement === document.body && element.getAttribute\('role'\) === 'alert'/, '设置隔离只放行 body 上的官方 toast，不得按任意 role=alert 放行')
assert.match(settingsPageSource, /body > \[data-dsh-pet-overlay\], body > \[role=alert\]/, '焦点陷阱必须把 body 上的官方 toast 和 pet 一样列入允许根')
assert.match(settingsStyles, /body:has\(\.dcu-settings-page\) > \[role=alert\]\{visibility:visible!important\}/, '设置页打开时必须仍能看见官方启用失败 toast')
// 2026-12-07（GLM 审计第 5 批）：此前还有一条按 id 放行 `#zcode-toast-host` 的分支，是 night2 把
// ZCode 参考应用的 toast 容器当成了 DSH 宿主根。DSH 主包里没有这个 id（活体 0.2.1-rc.2 与最低
// 支持版本 0.2.0-rc.2 的 toast 都是 body 直接子级的 div[role=alert]），该分支已删除。
// 只拦代码写法、不拦注释：注释要留这段来历。
assert.doesNotMatch(settingsPageSource, /\[id=zcode-toast-host\]|\.id ===? ["']zcode-toast-host["']/, 'DSH 没有 #zcode-toast-host；toast 放行只按 body 直接子级的 role=alert，不按 id')
assert.match(settingsStyles, /\.dcu-settings-page\{[^}]*font:var\(--dsw-font-size-base\)\/1\.5 var\(--dsw-font-family\)/, '设置页 portal 到 body 后也必须使用宿主字体与动态 base 字号')
assert.doesNotMatch(settingsStyles, /--dcu-font/, '设置页不得再定义 --dcu-font')
assert.doesNotMatch(settingsStyles, /\.dcu-settings-inner:has\(\.dcu-plugin-config\)\{width:100%/, '插件配置不得撑满主栏，必须沿用常规页宽度')
assert.match(sidebar, /selectSection\(t\('sidebar\.connectors'\)\)/, '连接器菜单必须直达设置内的连接器页')
assert.match(sidebar, /\.dcu-root \.mcpConnectorLauncher,[^}]*display:none!important/, '第三方 MCP 连接器不得再保留独立侧栏入口')
assert.match(connectors, /const MCP_CONNECTOR_UI = '\/mcp-connector\/ui\/'/, '设置连接器页必须探测第三方插件的同源 UI')
assert.match(connectors, /fetch\(MCP_CONNECTOR_UI, \{ method: 'GET', cache: 'no-store'/, '第三方插件必须运行时探测，不能成为硬依赖')
assert.match(connectors, /marketAvailable[^]*ConnectorMarket[^]*NativeConnectorList/, '安装插件时必须显示市场，缺失时必须回退原生工具目录')
assert.match(connectors, /event\.origin !== window\.location\.origin[^]*event\.source !== frameWindow/, 'Prompt 消息桥接必须同时校验来源和 iframe 窗口')
assert.match(connectors, /mcp-connector:start-session-result/, 'Prompt 消息桥接必须向插件页面返回处理结果')
assert.match(client, /conversation\.input\.for\(binding\.ctx(?: as ClientContext)?\)\.setDraft\(prompt\)/, '插件 Prompt 必须写到当前 retain 的 binding 上')
// 两条写草稿的路径各锁各的调用点；旧的 `openConversationWithDraft|hasOpenWorkspace` 任留一个就绿。
assert.match(client, /if \(hasOpenWorkspace\(uiWorkspace\)\) \{/, '已打开工作区时插件 Prompt 走宿主 openWorkspace 回调拿 binding')
assert.match(client, /await openConversationWithDraft\(ctx, ctx\.layout, ctx\.sessions, sessionId, binding => \{/, '未打开工作区时插件 Prompt 必须经 openConversationWithDraft，在拿到 binding 后写草稿')
assert.match(client, /'conversation'\]/, '连接器 Prompt 桥接必须声明对话服务依赖')
assert.doesNotMatch(sidebar, /settings:archives|archives\.title/, '全局搜索不得提供本插件的归档设置入口')
assert.doesNotMatch(sidebar, />归档会话<\/button>/, '底部不得保留独立归档会话按钮')
// 只锁「至少有一处用设置座」不够：把个别调用点的查找根换掉，别处还留着一处就照样绿。
// 查找根一旦放宽，会命中设置座以外的第三方按钮——活体侧栏里带 aria-haspopup="dialog" 的 3 个都是第三方的。
assert.match(sidebar, /openSettingsSection\(settingsSeat\.current,/, '设置跳转必须经过集中兼容层，并以设置座为查找根')
assert.doesNotMatch(sidebar, /openSettingsSection\((?!settingsSeat\.current,)/, '每一处设置跳转都必须以设置座为查找根')
assert.doesNotMatch(sidebar, /\[role="dialog"\]\[aria-labelledby\]\{width:/, '设置使用独立页面后，不得再把第三方确认框强制放大')
assert.match(client, /'sidebar\.workspaces'/, '侧栏必须声明 DSH 工作区插槽')
assert.match(client, /'sidebar\.footer\.action'/, '侧栏必须声明 DSH footer action 插槽')
assert.match(sidebar, /renderSlot\('sidebar\.workspaces'/, '会话区域必须通过工作区插槽渲染')
assert.match(client, /priority: -1/, '自定义工作区树必须以更低优先级覆盖原生浏览器')
assert.match(client, /openPathInHost/, '资源管理器动作必须直接调用 Host，不能经过可被第三方包装的 workspaces.openPath')
assert.doesNotMatch(client, /ctx\.workspaces\.openPath/, '资源管理器动作不得再进入侧边栏文件预览拦截链')
assert.match(workspaceBrowser, /const openPathImmediately[^]*setMenu\(undefined\)[^]*setHeaderMenu\(undefined\)[^]*run\('open-path'/, '资源管理器首次启动较慢时，菜单也必须在点击后立即收起')
assert.match(workspaceBrowser, /\.dcu-wb-rename-input\{[^}]*border:1px solid var\(--dsw-alias-border-l2\)[^}]*border-radius:(?:8px|var\(--dsw-radius-lg\))/, '重命名输入框必须使用弹窗可见的全局边框 token 和矩形圆角')
// 2026-10-14 更正：本条文案一直写「蓝色焦点态」，但正则匹配的是
// --dsw-alias-state-business-primary（亮色 #000000 / 暗色 #ffffff，**黑白**）——
// 文案与判据自相矛盾，实现跟着错的那一半走。现按文案本意改为宿主一等焦点令牌
// （亮 #0b7fff / 暗 #4099ff），与全仓焦点环统一。
assert.match(workspaceBrowser, /\.dcu-wb-rename-input:focus\{[^}]*var\(--dsw-focus-ring-color,var\(--dcu-focus\)\)/, '重命名输入框必须提供清晰的蓝色焦点态')
assert.match(workspaceBrowser, /description=\{t\('sessions\.renameDescription'\)\}/, '项目和会话重命名弹窗必须显示辅助说明')
assert.match(sessionRowActions, /description=\{t\('sessions\.renameDescription'\)\}/, '频道和定时会话的重命名弹窗必须同步辅助说明')
assert.match(workspaceBrowser, /workspace\.pinnedEmpty/, '置顶区域必须支持拖入项目')
assert.match(workspaceBrowser, /if \(!baselinesReady\) return/, '工作区完整基线就绪前不得清理持久化置顶')
assert.match(workspaceBrowser, /prunePinnedWorkspaceIds/, '完整基线就绪后才可清理失效的置顶工作区')
assert.match(workspaceBrowser, /readHostPinnedWorkspaceIds/, '置顶必须从 Host Profile 恢复，不能只依赖当前端口的 localStorage')
assert.match(workspaceBrowser, /pinnedHostDirtyRef/, 'Host hydration 期间的用户操作必须优先，不能被迟到的读取覆盖')
assert.match(workspaceBrowser, /workspaceBaselineRef/, 'Host hydration 完成时必须按最新完整工作区基线清理失效置顶')
assert.match(workspaceBrowser, /PinIcon/, 'pin menu icon')
assert.doesNotMatch(workspaceBrowser, /IconGoalOutline16/, 'unpin must not use goal icon')
assert.match(workspaceBrowser, /dcu-wb-drop::before/, '拖放指示必须是 Codex 细插入线，而不是整块描边')
assert.match(workspaceBrowser, /radial-gradient\(circle at 4px 50%/, '插入线左侧必须有 Codex 小圆点')
assert.match(workspaceBrowser, /dcu-wb-drop-after/, '落在项目下半区必须把插入线画在整个项目组底部，不能插进标题与子会话之间')
assert.match(workspaceBrowser, /zone === 'pinned'/, '拖入置顶必须按最近插入位落点，不能落到最近分区')
assert.match(workspaceBrowser, /dcu-wb-pin-end/, '置顶末尾必须有独立落点，避免滑到项目或最近')
assert.match(workspaceBrowser, /\.dcu-wb-pinned-list\{position:relative\}/, '置顶列表必须成为绝对落点的定位根')
assert.match(workspaceBrowser, /\.dcu-wb-pin-end,.dcu-wb-pin-start\{position:absolute;left:0;right:0;height:8px/, '置顶落点必须悬浮在列表内，不能占文档流')
assert.match(workspaceBrowser, /\.dcu-wb-pin-end\{bottom:-8px\}/, '置顶末尾落点必须落在分区缝里，不能叠在最后一行标题上')
assert.doesNotMatch(workspaceBrowser, /\.dcu-wb-pin-end,.dcu-wb-pin-start\{position:relative;height:8px\}/, '置顶落点不得再插入 8px 把项目分区顶下去')
assert.match(workspaceBrowser, /\.dcu-wb-drag-ghost\{position:fixed;top:8px;left:-9999px/, '拖拽预览必须离屏取样，不能用位移把浏览器拖成并排第二列')
assert.match(workspaceBrowser, /\.dcu-wb-pin-start\.dcu-wb-drop::before\{top:0\}/, '置顶首个独立落点的插入线必须留在占位区域内')
assert.match(workspaceBrowser, /\.dcu-wb-pinned-list>\.dcu-wb-project:first-child\.dcu-wb-drop::before\{top:-4px\}/, '非空置顶区的首位插入线必须落在首项目顶边，不能覆盖置顶标题')
assert.match(workspaceBrowser, /className="dcu-wb-pinned-list"/, '置顶列表必须提供首位落点的独立样式边界')
assert.match(workspaceBrowser, /\.dcu-wb-section-body\[data-open=true\]:has\(\.dcu-wb-drop\),\.dcu-wb-project-body\[data-open=true\]:has\(\.dcu-wb-drop\),\.dcu-wb-collection-body\[data-open=true\]:has\(\.dcu-wb-drop\)\{overflow:visible\}/, '拖拽期间已展开容器必须完整显示跨越行边界的圆点和蓝线')
assert.match(workspaceBrowser, /dcu-wb-drop-after::before[^}]*bottom:-8px/, '下方插入线必须位于最后一行后的间距正中')
assert.doesNotMatch(workspaceBrowser, /\.dcu-wb-project-head\.dcu-wb-drop/, '项目排序蓝线不得挂在标题行上，否则会伪装成拖入子会话')
assert.match(workspaceBrowser, /className=\{`dcu-wb-project[^`]*dropsAfterLast/, '项目排序状态必须附着到整个项目组边界')
assert.match(workspaceBrowser, /const dropsAfterLast = zone === 'projects'/, '置顶末尾只能由 pin-end 画一条线，项目组不得重复绘制')
assert.match(workspaceBrowser, /pinDragActive && pinnedGroups\.length > 0 && <div className=\{`dcu-wb-pin-end/, '空置顶区只能保留一个语义相同的拖放目标')
assert.match(workspaceBrowser, /sessionDropTarget\?\.workspaceId === workspaceId && sessionDropTarget\.ontoProject !== true && sessionDropTarget\.beforeId/, '会话蓝线必须使用与实际排序一致的 beforeId 锚点')
assert.match(workspaceBrowser, /workspaceDropTargetRef\.current = target/, 'dragover 必须同步记录最后一个项目落点，不能只等待 React state')
assert.match(workspaceBrowser, /const target = workspaceDropTargetRef\.current/, '置顶 drop 必须读取同步落点，确保蓝线位置松手后真正生效')
assert.match(workspaceBrowser, /resolvePinnedSectionDrop\(draggedWorkspace, target, pinnedGroups\.length === 0\)/, '空置顶松手时即使 dragleave 清掉蓝线落点也必须置顶')
assert.match(workspaceBrowser, /!\(event\.relatedTarget instanceof Node\) \|\| event\.currentTarget\.contains\(event\.relatedTarget\)/, '松手时 relatedTarget 为空不得清掉置顶落点')
assert.match(workspaceBrowser, /className="dcu-wb-empty" onDragOver=\{/, '空置顶文案必须自己接收项目拖入，不能只依赖 8px 占位槽')
assert.doesNotMatch(workspaceBrowser, /box-shadow:inset 0 2px var\(--dsw-alias-state-business-primary\)/, '置顶拖放不得再使用内阴影蓝条')
assert.match(workspaceBrowser, /function setDragPreview\(/, '会话、项目和分组必须复用稳定的自定义拖拽预览')
assert.match(workspaceBrowser, /setDragPreview\(event\.dataTransfer, workspace\.title, event\.currentTarget\.querySelector\('\.dcu-wb-folder'\)\)/, '项目拖拽预览必须包含文件夹图标')
assert.match(workspaceBrowser, /dataTransfer\.setDragImage\(preview, 16, 15\)/, '自定义拖拽预览必须使用与紧凑胶囊居中的鼠标锚点')
assert.match(workspaceBrowser, /\.dcu-wb-drag-ghost\{[^}]*display:flex[^}]*height:30px[^}]*border-radius:(?:8px|var\(--dsw-radius-lg\))/, '拖拽预览必须使用 Codex 风格的紧凑胶囊')
assert.match(workspaceBrowser, /\.dcu-wb-drag-ghost-icon\{[^}]*width:16px[^}]*height:16px/, '项目拖拽预览图标必须保持 16px')
assert.doesNotMatch(workspaceBrowser, /\.dcu-wb-drag-ghost\{[^}]*opacity:0/, '拖拽预览不得透明，否则浏览器会回退到不稳定的默认快照')
assert.match(workspaceBrowser, /user-select:none/, 'no text selection during drag')
assert.match(workspaceBrowser, /workspace\.recent/, '工作区树必须显示未归组会话的最近分区')
assert.match(workspaceBrowser, /toggleSection\('pinned'\)/, '置顶分区必须可折叠')
assert.match(workspaceBrowser, /toggleSection\('projects'\)/, '项目分区必须可折叠')
assert.match(workspaceBrowser, /toggleSection\('recent'\)/, '最近分区必须可折叠')
assert.match(workspaceBrowser, /dcu-wb-section-caret/, '分区标题必须有 Codex 风格折叠箭头')
assert.match(workspaceBrowser, /\.dcu-wb-section-head \.dcu-wb-section-caret\{position:static;left:auto;top:auto;opacity:\.78\}/, '分区箭头必须常显在标题文字后方')
assert.match(workspaceBrowser, /dcu-wb-section-body\[data-open=false\],\.dcu-wb-project-body\[data-open=false\],\.dcu-wb-collection-body\[data-open=false\]\{display:block;height:0;opacity:0/, '顶层分区、项目和分组必须使用同一收起动画')
assert.doesNotMatch(workspaceBrowser, /transition:grid-template-rows/, '分区展开收缩不得使用高开销的布局动画')
assert.match(workspaceBrowser, /dcu-wb-section-caret svg/, '分区箭头必须使用居中的 SVG chevron')
assert.match(workspaceBrowser, /workspace\.recentEmpty/, '最近分区没有未归组会话时必须显示空态')
assert.match(workspaceBrowser, /workspace\.noChat/, '空项目展开后必须使用暂无聊天的国际化文案')
assert.match(workspaceBrowser, /insertWorkspaceBefore/, '工作区树必须保留项目拖拽排序')
assert.match(workspaceBrowser, /insertSessionBefore/, '工作区树必须保留会话拖拽排序')
assert.doesNotMatch(workspaceBrowser, /sessionDrag\.workspaceId !== workspaceId\) return/, '会话拖拽不得再被限制在所属项目内')
assert.match(workspaceBrowser, /readSessionDrag\(event\.dataTransfer, sessionDrag\?\.sessionId\)/, '项目落点必须从 MIME 读取会话标识，不能只依赖 React 状态')
assert.match(workspaceBrowser, /sessionDropAction\(sourceWorkspaceIdForSession\(draggedSessionId\), workspaceId\)[^]*requestSessionMove\(/, '跨项目落点必须先进入会话迁移确认流程')
assert.match(workspaceBrowser, /const runSessionMoveAction[^]*requestSessionMove\(/, '菜单移动和拖拽必须复用同一会话迁移确认流程')
assert.match(workspaceBrowser, /sessionMoveTarget[^]*sessions\.moveConfirmTitle[^]*sessions\.moveConfirmAction/, '跨项目会话迁移必须显示二次确认弹窗')
assert.match(workspaceBrowser, /expandedForSessionMove\([^]*writeTreeExpansionState\([^]*await moveSession\(/, '确认迁移时必须先同步持久化目标项目展开状态，再调用会话迁移')
assert.match(workspaceBrowser, /ontoProject: true/, '所属项目的文件夹与空白区域必须保留会话排序落点')
assert.match(workspaceBrowser, /\.dcu-wb-project\.dcu-wb-session-drop>\.dcu-wb-project-head\{[^}]*border-radius:(?:8px|var\(--dsw-radius-lg\))[^}]*background:color-mix\(in srgb,var\(--dsw-alias-state-business-primary\) 9%,transparent\)[^}]*outline:2px solid[^}]*outline-offset:-2px/, '拖回当前项目文件夹必须复用跨项目目标的描边、圆角和淡色背景')
assert.doesNotMatch(workspaceBrowser, /\.dcu-wb-project\.dcu-wb-session-drop>\.dcu-wb-project-head\{[^}]*outline:1px solid/, '当前项目文件夹不得继续使用更细的独立描边')
assert.match(workspaceBrowser, /\.dcu-wb-project\.dcu-wb-session-move-drop\{[^}]*border-radius:(?:8px|var\(--dsw-radius-lg\))[^}]*outline:2px solid/, '跨项目拖放必须使用 Codex 风格的整项目高亮轮廓')
assert.match(workspaceBrowser, /\.dcu-wb-project\.dcu-wb-session-move-drop\{[^}]*background:color-mix\(in srgb,var\(--dsw-alias-state-business-primary\) 9%,transparent\)/, '跨项目拖放必须为整个目标项目增加淡色背景')
assert.match(workspaceBrowser, /\.dcu-wb-project\.dcu-wb-session-move-drop>\.dcu-wb-project-head\{background:transparent;outline:0\}/, '跨项目拖放的文件夹标题不得重复叠加悬浮底色')
assert.match(workspaceBrowser, /dcu-wb-workspace-move-drop/, '项目跨分组拖放必须使用整分组高亮状态')
assert.match(workspaceBrowser, /\.dcu-wb-collection\.dcu-wb-workspace-move-drop,\.dcu-wb-ungrouped\.dcu-wb-workspace-move-drop\{[^}]*border-radius:(?:8px|var\(--dsw-radius-lg\))[^}]*background:color-mix\(in srgb,var\(--dsw-alias-state-business-primary\) 9%,transparent\)[^}]*outline:2px solid/, '跨分组拖放必须复用会话跨项目的描边、圆角和淡色背景')
assert.match(workspaceBrowser, /\.dcu-wb-project\.dcu-wb-drop::before,\.dcu-wb-session\.dcu-wb-drop::before[^}]*left:7px;right:8px;top:-8px;height:8px/, '项目与会话排序线必须位于相邻行间距正中，并与 Codex 保持相同横向起点')
// 2026-10-30（夜审批次 10）：ZCode 落点线用 bg-icon-blue（sky-500 系蓝），不是黑白前景色；
// 本仓取同源终端蓝 --dsw-alias-link（#0b7fff）。圆环几何（4px 处 1.75px 空心 / 2-3.75px 实环）不变。
assert.match(workspaceBrowser, /radial-gradient\(circle at 4px 50%,transparent 1\.75px,var\(--dsw-alias-link\) 2px 3\.75px,transparent 4px\)/, '排序线起点必须使用 Codex 风格的 8px 空心圆环（环色 = ZCode icon-blue 系蓝）')
assert.doesNotMatch(workspaceBrowser, /\.dcu-wb-project\.dcu-wb-drop::before,\.dcu-wb-session\.dcu-wb-drop::before\{top:0\}/, '项目与会话排序线不得下沉到目标行内部')
assert.match(workspaceBrowser, /\.dcu-wb-project\.dcu-wb-drop-after::before,\.dcu-wb-session\.dcu-wb-drop-after::before\{top:auto;bottom:-8px\}/, '末尾排序线必须位于最后一行后的间距正中')
assert.doesNotMatch(workspaceBrowser, /exportSession|sessionExportFilename|sessions\.export/, '会话 ZIP 导出入口及实现必须移除')
assert.match(workspaceBrowser, /archiveSession/, '会话菜单必须保留归档操作')
assert.match(workspaceBrowser, /deleteSession/, '会话菜单必须接入归档管理插件提供的永久删除服务')
assert.match(workspaceBrowser, /sessions\.delete/, '会话菜单必须提供删除会话操作')
assert.match(sessionTree, /main-separator[^]*id: 'openPath'[^]*id: 'copyId'[^]*id: 'copyTitle'[^]*id: 'copyPath'[^]*delete-separator[^]*sessions\.delete/, '会话菜单结构对齐 ZCode：路径与复制组以「打开位置」打头，按 ID、标题、工作目录排列，删除位于最底部')
assert.doesNotMatch(sessionTree, /id: 'copyLink'/, '会话菜单不得保留清单外的复制链接入口')
assert.match(client, /remote\.workspaceRegistry/, '删除会话必须复用归档管理插件的远程服务')
assert.match(client, /canDeleteSession: \(\) => hasArchiveSessionDelete\(ctx\.get\('remote\.workspaceRegistry'\)\)/, '侧栏和工作区必须按归档删除能力决定是否显示删除会话')
assert.match(client, /sessionMoveErrorKey\(error\.code\)/, '客户端必须通过受测映射解析会话迁移错误码')
assert.match(sessionMove, /session-move\/service-unavailable[^]*sessions\.moveUnavailable/, '宿主缺少安全迁移能力时必须显示明确的服务不可用提示')
assert.match(sessionMove, /session-move\/rollback-failed[^]*sessions\.moveRollbackFailed/, '自动恢复未完整完成时必须显示独立警告，不能承诺原会话已保留')
assert.match(locales, /'sessions\.moveRollbackFailed': '会话移动失败，自动恢复未完整完成，请查看 DSH 服务端日志。'/, '回滚失败必须提供准确的中文警告')
assert.match(locales, /'sessions\.moveRollbackFailed': 'The conversation could not be moved, and automatic recovery did not complete\. Check the DSH server logs\.'/, '回滚失败必须提供准确的英文警告')
assert.doesNotMatch(visualSources, /--dsw-alias-text-l[123]/, '不得使用宿主未提供的文字色令牌')
assert.match(visualSources, /--dcu-sidebar-primary/, '界面主文字必须使用侧栏自己的语义文字色')
assert.match(workspaceBrowser, /color:var\(--dcu-sidebar-primary\)/, '工作区树主文字必须继承侧栏的柔和主文字色')
assert.match(sidebar, /font:var\(--dsw-font-size-base\)\//, '桌面侧栏基础字号必须消费动态 base（默认 14px）')
assert.match(sidebar, /place-items:center start/, '导航图标必须左对齐到设置图标列')
// 2026-10-12 更新：ZCode 间距刻度用 px-2（8px），导航与页脚共用同一条内衬规则，图标列仍与设置入口对齐。
// 2026-10-30（夜审批次 2）：内边距按 03b-sidebar §1 #14 双端 CDP 实测由 8px 改为 10px。
assert.match(sidebar, /\.dcu-menu button,\.dcu-footer-link\{[^}]*padding:0 10px/, '导航图标必须左移至设置图标列（内距 10px，对齐 ZCode 菜单项）')
assert.match(sidebar, /dcu-search-dialog/, '顶栏搜索必须打开全局搜索面板')
assert.doesNotMatch(workspaceBrowser, /dcu-wb-search/, '工作区区域不得保留重复搜索框')
assert.doesNotMatch(workspaceBrowser, /IconChevronRightOutlineMedium/, '项目树不得保留展开箭头')
assert.match(workspaceBrowser, /toggleGroup\(expandKey, true\)/, '点击项目文件夹必须切换展开状态')
assert.match(workspaceBrowser, /projectFolderPresentation\(isExpanded, workspace\.visibleIds\.some\(id => id === currentSessionId\)\)/, '项目文件夹必须根据展开状态和当前会话决定打开或闭合')
// 2026-10-12 更新：文件夹图标并入 Lucide 集合（ZIconFolderOpen / ZIconFolder）。
// 设计变更登记：ZCode 只区分「展开」与「收起」，不再区分「当前项」与其他展开项的图标样式。
// 2026-10-26：图标补上 strokeWidth={1.5}（ZCode 侧栏图标统一 1.5 描边）。
// 断言意图「开/合两态用不同图标」不变，故用 \\s*strokeWidth=\\{1\.5\\} 容许该属性。
assert.match(workspaceBrowser, /folder\.open \? folder\.current \? <ZIconFolderOpen size=\{16\}\s*(?:strokeWidth=\{1\.5\}\s*)?\/> : <ZIconFolderOpen size=\{16\}\s*(?:strokeWidth=\{1\.5\}\s*)?\/> : <ZIconFolder size=\{16\}\s*(?:strokeWidth=\{1\.5\}\s*)?\/>/, '展开项目用打开文件夹图标、收起项目用闭合图标')
assert.match(workspaceBrowser, /dcu-wb-folder-current/, '当前会话所在项目必须给文件夹加上当前色标记')
assert.match(workspaceBrowser, /\.dcu-wb-folder\.dcu-wb-folder-current\{color:var\(--dsw-alias-state-business-primary\)\}/, '当前项目文件夹必须使用业务蓝')
assert.match(workspaceBrowser, /id: 'openPath'[^]*ZIconFolderOpen size=\{16\}/, '在资源管理器中打开必须继续使用打开文件夹图标')
assert.doesNotMatch(workspaceBrowser, /dcu-wb-project-current/, '项目文件夹不得因当前会话保留选中态')
assert.match(workspaceBrowser, /deleteWorkspace/, '项目菜单必须接入 DSH 公开删除工作区服务')
assert.match(workspaceBrowser, /workspace\.delete/, '项目菜单必须提供删除工作区操作')
assert.match(workspaceBrowser, /function NewSessionIcon\(\)[^]*<ZIconListPen aria-hidden="true" size=\{16\} strokeWidth=\{1\.5\} \/>/, '项目新建会话必须使用 Lucide 的 16px 列表铅笔图标')
assert.match(workspaceBrowser, /aria-label=\{t\('workspace\.newSession'\)\}[^]*<NewSessionIcon \/>/, '项目行的新建会话按钮必须使用独立方框铅笔图标')
assert.match(workspaceBrowser, /const projectMenu[^]*id: 'pin'[^]*id: 'rename'[^]*project-main-separator[^]*id: 'moveToGroup'[^]*submenu:[^]*id: 'openPath'[^]*project-archive-separator[^]*id: 'archiveWorkspace'[^]*project-delete-separator[^]*id: 'delete'/, '项目菜单必须按置顶、重命名、移动分组、资源管理器、归档全部会话、移除排列')
assert.match(workspaceBrowser, /archiveWorkspaceTarget[^]*archiveSession[^]*workspace\.archiveConfirm/, '归档所有会话必须复用会话归档能力并经过确认')
// 2026-10-30（夜审批次 4/6）：ZCode 项目行更名入口叫「编辑」而非「重命名」——
// asar 原文 `"project.edit":`编辑项目`` / `"project.edit":`Edit project``。
assert.match(locales, /'workspace\.rename': '编辑项目'/, '项目更名入口必须用 ZCode 的「编辑项目」文案')
assert.match(locales, /'workspace\.archive': '归档所有会话'/, '项目批量归档操作必须说明实际作用对象')
assert.match(workspaceBrowser, /onContextMenu=\{\(event\) => \{ event\.preventDefault\(\); event\.stopPropagation\(\); dismissTip\(\); setMenu\(\{ id: workspace\.workspaceId, type: 'workspace', x: event\.clientX, y: event\.clientY \}\) \}\}/, '右键项目必须按鼠标位置打开菜单')
assert.match(workspaceBrowser, /aria-label=\{t\('workspace\.actions', \{ name: workspace\.title \}\)\} onClick=\{\(event\) => \{ event\.stopPropagation\(\); dismissTip\(\); setMenu\(/, '点击项目三点菜单时必须先关闭悬停信息卡')
assert.match(workspaceBrowser, /onContextMenu=\{\(event\) => \{ event\.preventDefault\(\); event\.stopPropagation\(\); dismissTip\(\); setMenu\(\{ id, type: 'session', x: event\.clientX, y: event\.clientY \}\) \}\}/, '右键会话必须按鼠标位置打开菜单')
assert.match(workspaceBrowser, /pointerMenuRect/, '右键菜单必须用指针坐标做锚点')
// 2026-10-18（设计审计 P0-4，CODE-040）：原断言锁 `padding-left:30px` 且注释写「必须与项目标题
// 左对齐」——把「两级树被压平」这件事写成了契约，于是修层级会先撞红门禁。改为锁意图：
// 会话行必须相对项目标题右缩进。审计原提案是 42px（缩进 12px）+ 字号降一档，
// 这里只取缩进、不降字号，理由见下方 font-size 断言处的说明。
assert.match(workspaceBrowser, /\.dcu-wb-session\{[^}]*padding-left:40px/, '会话行必须相对项目标题右缩进（两级树必须可分辨），且缩进量落在 4px 标度内')
// 同上（CODE-040）：锁设计意图，不锁字面量。
// 2026-10-26：ZCode 实测分组标题为 14px/500/30%——与正文同字号，靠透明度与字重分层（非缩小字号）。
assert.match(workspaceBrowser, /\.dcu-wb-section-label\{color:var\(--dcu-sidebar-tertiary\);font-size:var\(--dsw-font-size-base\);line-height:21px;font-weight:500/, '置顶项目最近必须使用比导航正文更克制的二级灰标题（ZCode 用 30% 透明度分层，字号走 base 刻度）')
assert.match(workspaceBrowser, /\.dcu-wb-section\+\.dcu-wb-section\{margin-top:12px\}/, '置顶、项目和最近之间必须留出分区间距')
// 2026-10-12 更新：字号改为七档刻度令牌（base = 14px），不再是硬编码 px。
// 2026-10-18（P0-4 决定**不采纳**审计的「会话标题降到 caption(13px)」那半条）：
// 层级区分已由 10px 缩进承担；审计也没给出 ZCode 侧栏把会话字号降到 13px 的一手依据
// （DESIGN.md §Sidebar 只规定 8px 圆角 / 32px 行高，未规定会话行字号）。
// 按「找不到依据的改动不做」原则保持 base 档，断言维持不变。
// 2026-10-27（G13，03b-sidebar 矩阵）：会话标题按 ZCode 实测改为 font-weight:500。
// ZCode 会话行标题实测 500、分组行标题实测 400 —— 两者本来就不同，不能一并锁 400。
assert.match(workspaceBrowser, /\.dcu-wb-session-title\{[^}]*font-size:var\(--dsw-font-size-base\)[^}]*font-weight:500/, '会话标题必须使用刻度 base（14px）与 ZCode 的 500 字重')
assert.match(workspaceBrowser, /\.dcu-wb-project-title\{[^}]*font-size:var\(--dsw-font-size-base\)[^}]*font-weight:400/, '项目标题必须使用刻度 base（14px）与常规字重，不能显得过黑')
assert.match(workspaceBrowser, /dcu-wb-session-time/, '会话行右侧必须显示紧凑相对时间')
// 2026-10-18：时间与行内 quick-actions（归档图标）曾同时用 right:8px，实测完全重叠 20px——
// 归档图标的顶条是 13×3.3 的 rect，叠在时间的数字上，就是「时间左边飘着一条短横线」的观感。
// 2026-10-21 **推翻当时的处方**：1.15.7 判成「两个元素抢同一槽」，把图标推到 right:56px。
// 但时间在悬停时是 visibility:hidden（下面这条规则），根本不需要让位——推走之后图标右边
// 空出 48px，用户看到的就是「归档按钮往左偏」。真正防重叠的不是位移，是**互斥可见**：
// 悬停时时间隐藏、图标显示；不悬停时反过来。实测（Playwright，260px 夹具）改回 right:8px
// 后，图标与时间/⋯ 锚点/待处理胶囊在全部状态下 overlap 均为 0。
// 所以契约改为：图标贴右，并由「悬停隐藏时间」保证两者不同时出现。
assert.match(workspaceBrowser, /\.dcu-wb-session-time\{position:absolute;right:8px/, '会话行时间必须贴在右侧（ZCODE-DESIGN §3.1）')
assert.match(workspaceBrowser, /\.dcu-wb-quick-actions\{position:absolute;right:8px/, '归档图标必须贴右（right:8px）；1.15.7 的 right:56px 会在图标右侧留 48px 空白，即用户报的「往左偏」')
// 防重叠的真正机制：悬停/聚焦/菜单打开/确认态必须隐藏行内时间。图标与时间若同时可见就是横线漂移复发。
assert.match(workspaceBrowser, /\.dcu-wb-session:hover \.dcu-wb-session-time[^{]*\{visibility:hidden\}/, '悬停时必须隐藏行内时间——这是图标贴右后不与时间重叠的唯一保证（不是靠把图标推走）')
assert.match(workspaceBrowser, /<SessionTime time=\{formatCompactTime\(session\.updatedAt, t, now\)\}/, '项目内会话必须把行内短格式相对时间画在右侧')
assert.match(workspaceBrowser, /dcu-wb-tip/, '会话必须提供 Codex 风格悬停卡片')
// 2026-10-12 实测反馈：会话行的时长已在行内右侧常驻、所属项目已由树形层级表达，悬停卡不再重复这两项。
// 注意侧栏工作区树的会话卡是 workspace-hover-card.tsx（同时服务工作区行），与 session-tree.tsx 的
// SessionHoverCard（定时任务/IM 频道）不是同一个组件——此前只修了后者，这里补上。
assert.doesNotMatch(hoverCard, /dcu-wb-tip-time/, '会话悬停卡不得再渲染时长（行内右侧已常驻）')
assert.doesNotMatch(hoverCard, /!workspace && hoverTip\.project !== undefined/, '会话悬停卡不得再渲染项目行（树形层级已表达）')
assert.match(hoverCard, /!workspace && hoverTip\.branch !== undefined/, '会话悬停卡必须保留分支行（侧栏看不到的信息）')
assert.match(workspaceBrowser, /formatHoverTime\(session.updatedAt, t, now\)/, '会话悬停卡片必须使用卡片文案的相对时间')
assert.match(workspaceBrowser, /dcu-wb-project-head[^]*onMouseEnter=\{\(event\) => \{ const box = hoverCardAnchor/, '悬停项目行必须显示卡片')
assert.match(workspaceBrowser, /showTip\(\{ kind: 'workspace'/, '项目文件夹悬停必须显示卡片，供顶栏文件夹复用')
assert.match(hoverCard, /workspace\.edit/, '项目悬停必须提供编辑项目')
assert.doesNotMatch(workspaceBrowser, /dcu-wb-status/, '工作区行不得将运行状态渲染为未读标记')
assert.match(workspaceBrowser, /<SessionRowTitle title=\{session\.displayTitle\} \/>[^]*<SessionState pendingInteraction=\{pendingInteraction\} unread=\{rowUnread\(id\)\} running=\{rowRunning\(id, session\)\}/, '待处理、未读和运行中状态必须走统一优先级；未读与运行中共用行首状态槽（未读优先），待处理胶囊在右侧')
// 2026-10-18（P0-4）：槽位偏移不再写死 8/13px，改由 --dcu-wb-slot-left / --dcu-wb-dot-left
// 在行上声明 —— 否则行内距从 30px 加到 40px 后，absolute 定位的状态槽不跟着走，
// 会漂在行中间（实测「槽↔标题」间隙从 11px 涨到 21px）。断言改锁「必须消费这两个变量」。
assert.match(workspaceBrowser, /\.dcu-wb-unread\{position:absolute;left:var\(--dcu-wb-dot-left\);top:50%;width:6px/, '未读点必须画在行首 16px 状态槽（与运行中转圈同槽居中，对齐 ZCode），且槽位随行内距下发')
assert.match(workspaceBrowser, /\.dcu-wb-pending\{position:absolute;right:10px;top:50%;[^}]*transform:translateY\(-50%\)/, '待处理标签必须固定在会话行右侧')
assert.match(workspaceBrowser, /\.dcu-wb-session:hover \.dcu-wb-quick-actions/, '会话悬停时必须显示 Codex 风格的快捷操作')
// 2026-10-12 更新：ZCode 几何为 8px 圆角、32px 行高（原 Codex 为 10px / 30px）。
assert.match(workspaceBrowser, /\.dcu-wb-project-head,\.dcu-wb-session\{[^}]*border-radius:(?:8px|var\(--dsw-radius-lg\))/, '项目文件夹与会话必须使用 ZCode 的 8px 紧凑圆角')
assert.match(workspaceBrowser, /\.dcu-wb-project-head\{height:32px/, '项目文件夹胶囊必须使用 ZCode 的 32px 高度')
assert.match(workspaceBrowser, /\.dcu-wb-session\{[^}]*min-height:32px/, '会话胶囊必须与项目文件夹保持相同高度')
assert.match(workspaceBrowser, /\.dcu-wb-project-body>\.dcu-wb-session:first-child,\.dcu-wb-project-body>\.dcu-wb-nochat:first-child\{margin-top:4px\}/, '项目与首个会话或空态之间必须保留层级间距')
assert.match(workspaceBrowser, /\.dcu-wb-nochat\{padding:1px 8px 5px 40px\}/, '空聊天必须完整声明四边间距并与会话文字同列（40px），避免依赖旧样式补齐')
// 2026-10-30（夜审批次 11/18 定案）：归档确认改为模态对话框，行内只保留 ZCode 风格的归档图标；
// 点击经 archiveConfirm.request(id, title, run) 走弹窗，确认后由弹窗执行归档。
assert.match(workspaceBrowser, /dcu-wb-quick-actions">[^]*<QuickArchiveIcon \/>/, '会话悬停快捷操作必须保留 ZCode 风格的归档图标')
assert.match(workspaceBrowser, /archiveConfirm\.request\(id, session\.displayTitle, \(\) => \{ void run\('archive'/, '行内归档点击必须经确认弹窗（模态，非行内两步）')
// 2026-10-13 ZCode 对齐：键盘聚焦与悬停同权——均露出快捷操作并让元信息让位。
assert.match(workspaceBrowser, /\.dcu-wb-session:focus-within \.dcu-wb-quick-actions/, '键盘聚焦会话行必须像悬停一样露出快捷操作')
// 2026-10-30：确认态从行内类名换成模态弹窗，`dcu-wb-archive-confirming` 选择器族已删除。
assert.match(workspaceBrowser, /dcu-archive-scrim|archiveConfirm\.dialog/, '归档确认必须渲染模态弹窗（不再依赖行内确认态类名）')
// 2026-10-18：仅靠 opacity:0 隐藏不够。实测反馈里出现过「归档图标的横条残影常显」——
// quick-actions 是 absolute 定位、里面有 13×3.3 的 rect（归档图标顶条），一旦透明层在
// 某些合成/辅助模式下未被真正剔除，就会在标题右侧留下一条短横线。
// visibility 是硬剔除，且不改变布局与动画节奏，因此基础态必须同时给 hidden。
assert.match(workspaceBrowser, /\.dcu-wb-quick-actions\{position:absolute;right:8px;top:50%;display:none/, '快捷操作基础态必须 display:none：visibility:hidden 仍参与布局与绘制，在合成层里会漏出归档图标的顶条（用户看到的「漂移横线」）')
// 2026-10-30：确认钮移入弹窗（.dcu-archive-confirm），仍用错误色**填充档**；
// 前景从 bg-layer-3 换成 #fff（白，已登记 destructive 填充档前景）。
// 底色依旧不得用 --dsw-alias-state-error-primary——该值按填充推导，作按钮底悬停会掉到 3.91:1，见 zcode-theme.ts 状态色分档。
assert.match(archiveConfirmSrc, /\.dcu-archive-confirm\{[^}]*background:var\(--dcu-state-error-fill\)/, '弹窗确认按钮必须使用错误色填充档（悬停走 fill-hover，不掉对比度）')
assert.doesNotMatch(workspaceBrowser, /setPinnedSessionIds|SESSION_PINS_STORAGE_KEY|QuickPinIcon|dcu-wb-quick-pin/, '任务树不得本地维护会话置顶（宿主 pinnedSessionIds 是唯一状态源）')
assert.match(workspaceBrowser, /pinnedFirstSessionIds\(/, '置顶会话必须排在未置顶之前（宿主置顶语义）')
assert.match(workspaceBrowser, /pinCapable && <SessionPinButton pinned=\{pinnedSet\.has\(id\)\}/, '任务树必须在宿主提供 pin 能力时渲染行首置顶按钮')
assert.match(workspaceBrowser, /\.dcu-wb-context-anchor\{opacity:0;pointer-events:none\}/, '右键菜单锚点必须隐藏三点图标')
assert.match(workspaceBrowser, /className="dcu-wb-more dcu-wb-context-anchor"/, '右键菜单必须使用隐藏的三点锚点')
assert.match(workspaceBrowser, /SessionState pendingInteraction=\{pendingInteraction\}[^]*running=\{rowRunning\(id, session\)\}/, '运行会话必须通过统一状态组件在左侧显示状态圈')
// 2026-10-13：转圈改为 ZCode 原版复刻——动画是主题层共享基元 .dcu-spin，本体在会话树里。
// 2026-10-17（CODE-040）：锁意图不锁字面量。ZCode 会话行原文是 size-3.5（14px）；
// 只要仍消费共享 .dcu-spin 基元 + 14px 即可，避免把当时的 16px 写死成契约。
assert.match(readFileSync(new URL('../src/client/session-tree.tsx', import.meta.url), 'utf8'), /<ZIconLoading size=\{14\} className="dcu-spin"/, '运行状态圈必须使用 ZCode 原版转圈（LoaderIcon size-3.5 + 共享 .dcu-spin 基元）')
assert.doesNotMatch(workspaceBrowser, /isPinned && <span className="dcu-wb-pin"/, '项目置顶不应显示星标')
assert.match(workspaceBrowser, /\.dcu-wb-pin\{position:absolute;left:var\(--dcu-wb-slot-left\);top:50%/, '行首置顶按钮必须落在 16px 行首槽（与运行中转圈同格），且槽位随行内距下发')
assert.doesNotMatch(workspaceBrowser, /IconFullscreenOutline16|openWindow|window\.open/, '桌面端嵌入前不得保留在新窗口打开功能')
// 2026-12-07（GLM 审计第 5 批）：这条原来只扫 index.ts，而插槽注册早已搬进各模块——把组件以 `as never`
// 交给 ctx.slots.register 的两处（settings-page-registration.ts）一直在扫描范围外，「不得绕过官方类型」
// 对它们从来不成立。现在改为全目录扫描 + 逐点豁免：每一处类型擦除必须落在某条豁免的匹配范围里，
// 豁免之外新增即红；豁免点消失（类型擦除被消掉）也要把豁免一并删掉，否则同样红。
{
  const typeErasureAllowance: ReadonlyArray<{ file: string; pattern: RegExp; reason: string }> = [
    { file: 'plugin-config.ts', pattern: /ctx\.locale\.bind\(ns as never\)/, reason: '官方插件管理页的命名空间不在本插件的文案键表里；上面那条断言锁的就是这个写法' },
    { file: 'plugin-config.ts', pattern: /translate\(key as never, params as never\)/, reason: '同上：转译第三方命名空间的 key 与参数' },
    { file: 'scrollbar-autohide.ts', pattern: /\] as unknown as Keyframe\[\]/, reason: 'CSS 自定义属性写进 Web Animations 关键帧，lib.dom 没有对应类型；与插槽无关' },
    { file: 'workspace-directory-flow.ts', pattern: /ctx\.slots\.register\.bind\(ctx\.slots\) as unknown as \(options: \{/, reason: '转登记宿主的目录选择器条目；注册表已擦除原组件类型（文件内有说明）' },
    { file: 'settings-page-registration.ts', pattern: /const getSpec = \(ctx\.slots as unknown as \{ spec\?/, reason: '按可选能力读取 slots.spec：没有它的宿主跳过镜像，不当作硬依赖' },
    { file: 'settings-page-registration.ts', pattern: /AliasedCodexSettingsPage as never/, reason: '别名包装后的设置壳组件与 SlotMap 推导的组件类型对不上；契约由 settings-registration.spec.ts 的行为测试兜底' },
    { file: 'settings-page-registration.ts', pattern: /AliasedCodexGeneralSettings as never/, reason: '同上' },
    { file: 'host-menu.tsx', pattern: /HostMenu as unknown as ComponentType/, reason: '0.3 primitives Menu 新增 anchorPoint/anchorRef，仓库类型声明仍是 0.2.0-rc.2；运行时两版宿主各取所需、忽略未知 prop' },
  ]
  const directory = new URL('../src/client/', import.meta.url)
  const hit = new Set<number>()
  for (const name of readdirSync(directory).filter(item => /\.tsx?$/.test(item)).sort()) {
    const text = readFileSync(new URL(name, directory), 'utf8')
    const allowances = typeErasureAllowance
      .map((entry, index) => ({ index, ranges: entry.file === name ? [...text.matchAll(new RegExp(entry.pattern.source, 'g'))].map(match => [match.index ?? -1, (match.index ?? -1) + match[0].length] as const) : [] }))
      .filter(item => item.ranges.length > 0)
    for (const match of text.matchAll(/as never|as unknown as/g)) {
      const line = text.slice(0, match.index).split('\n').length
      const owner = allowances.find(item => item.ranges.some(([start, end]) => (match.index ?? -1) >= start && (match.index ?? -1) < end))
      assert.ok(owner !== undefined, `客户端类型擦除必须逐点登记：${name}:${line} 的「${match[0]}」不在豁免表里`)
      hit.add(owner.index)
    }
  }
  for (const [index, entry] of typeErasureAllowance.entries()) {
    assert.ok(hit.has(index), `豁免点已不存在，请从豁免表删掉：${entry.file} 的 ${entry.pattern}（${entry.reason}）`)
  }
}

assert.match(sidebar, /showCompanionTabs/, '未安装配套插件时不得显示任务/频道/定时页签栏')
assert.match(sidebar, /showChannels && <button type="button" className="dcu-im-tab"/, '频道页签必须在 IM 插槽有注册后才显示')
assert.match(sidebar, /showSchedule && <button type="button" className="dcu-im-tab"/, '定时页签必须在定时插槽有注册后才显示')
assert.match(sidebar, /view: 'overview',[\s\S]*showViewSwitch: false/, '任务概览必须直接渲染卡片，不能嵌套第三层视图切换')
assert.match(sidebar, /\[data-slot="sidebar\.schedule"\][^}]*display:flex!important[^}]*width:100%/, '任务概览插槽必须撑满定时侧栏，不能按内容宽度收缩')
assert.match(sidebar, /\.dcu-expanded-shell\{[^}]*flex:1 1 0[^}]*overflow:hidden/, '长会话列表必须在侧栏内部滚动，不能把底部设置入口挤出视口')
assert.match(client, /companionSlots/, '侧栏必须注入配套插槽占用快照')
assert.match(sidebar, /\.dcu-native-workspaces\{flex-direction:column\}/, '工作区槽位必须纵向排列，避免第三方 Portal 入口把会话树挤成左右两列')
assert.match(sidebar, /\.dcu-native-workspaces>\[data-mcp-connector-top-mount=true\]\{flex:none\}/, 'MCP 连接器入口必须保持独立整行，不能占用会话树的弹性空间')

assert.match(sidebar, /shouldCollapseOnSidebarDrag/, '向左拖动侧栏超过阈值必须自动收缩')

assert.doesNotMatch(client, /observePermissionMenus|permission-i18n/, '权限菜单必须完全沿用官方样式')
assert.doesNotMatch(locales, /permission.read-only.title/, '官方已提供权限文案，插件不得重复维护')

assert.match(client, /observeSlimSidebar/, '展开侧栏必须收到接近 Codex 的列宽')
assert.match(client, /observeSettingsNavIcons/, '旧宿主 dialog 设置仍保留兼容图标观察；新页图标由行为测试验证')

assert.match(client, /registrant: 'zcode-ui-for-dsh'/, '侧栏注册必须带可识别的 ZCode UI id，避免 IM 再包一层页签')
assert.match(sidebar, /ima-tabs/, '配套插件内层任务/频道页签必须隐藏')
assert.match(sidebar, /ChannelBrowser/, '频道必须用任务树同款组件接管，而不是渲染 IM 原生树')
assert.match(sidebar, /ScheduleBrowser/, '定时必须用任务树同款组件接管')
assert.match(sidebar, /ScheduleBrowser[\s\S]*overviewContent=\{scheduleOverviewSlot\}/, '任务概览必须作为定时页内的独立入口，不能替换原会话树')
assert.match(scheduleBrowser, /dcu-schedule-views[\s\S]*ScheduleBrowserTree[\s\S]*overviewContent/, '定时页内层 TAB 必须保留原 ScheduleBrowserTree，并在另一个面板展示任务卡片')
assert.match(scheduleBrowser, /onContextMenu/, '定时执行记录必须保留原右键菜单事件')
assert.match(scheduleSessions, /localeCompare\(right\.label, locale/, '定时执行记录文件夹必须按传入语言稳定排序')
assert.match(scheduleBrowser, /groupScheduleSessions\(items, t\('meta\.locale'\)\)/, '定时执行记录文件夹排序必须跟随当前界面语言')
assert.match(scheduleBrowser, /schedule\.taskSettings/, '执行记录文件夹菜单必须提供任务设置入口')
assert.match(scheduleBrowser, /schedule\.archiveGroup/, '执行记录文件夹菜单必须提供整组归档入口')
assert.match(scheduleBrowser, /setArchiveGroupTarget/, '整组归档必须先进入确认状态，不能点击菜单后直接执行')
assert.match(scheduleBrowser, /archiveScheduleGroup\(target\.sessionIds/, '确认后必须通过可报告逐项结果的归档流程处理整组会话')
assert.match(scheduleBrowser, /schedule\.archiveGroupPartial/, '整组归档部分失败时必须保留剩余会话并明确反馈')
assert.match(sidebar, /openTaskSettings=\{\(request\) => \{[\s\S]*requestAutomationTaskSettings\(request\)/, '任务设置入口必须把目标任务传给定时任务设置页')
assert.match(automationTaskSettings, /sessionStorage\.setItem\(AUTOMATION_TASK_SETTINGS_STORAGE_KEY/, '具体任务设置请求必须跨设置页挂载保存一次')
assert.match(automationTaskSettings, /CustomEvent\(AUTOMATION_TASK_SETTINGS_EVENT/, '已挂载的定时任务设置页必须能即时收到目标任务')
assert.match(readFileSync(new URL('../src/client/ChannelBrowser.tsx', import.meta.url), 'utf8'), /onContextMenu/, '频道会话必须复用任务树右键菜单')
assert.match(sessionTree, /dcu-wb-quick-actions/, '频道会话必须复用任务树悬停按钮')

assert.match(workspaceBrowser, /dismissTip\(\); setMenu/, '右键打开菜单时必须立刻关闭悬停卡片')
assert.match(sessionTree, /options\.pinned === undefined \? \[\] : \[\{ id: 'pin'/, '置顶菜单项必须由调用方声明状态才出现（频道/定时不声明）')
assert.doesNotMatch(readFileSync(new URL('../src/client/ChannelBrowser.tsx', import.meta.url), 'utf8'), /sessionMenuItems\(t, \{[^}]*pinned/, '频道菜单不得提供置顶项')
assert.doesNotMatch(readFileSync(new URL('../src/client/ScheduleBrowser.tsx', import.meta.url), 'utf8'), /sessionMenuItems\(t, \{[^}]*pinned/, '定时菜单不得提供置顶项')
assert.match(sessionTree, /id: 'fork'[\s\S]*ZIconBranch size=\{16\}/, '定时右键继续必须有图标')
assert.doesNotMatch(workspaceBrowser, /standalonePinnedSessionIds|sectionSessionIds|pinSessionAt/, '置顶区只能置顶项目，不得维护独立会话列表')
assert.match(workspaceBrowser, /const pinDragActive = workspaceDragId !== undefined/, '置顶区只能在拖动项目时成为落点')
assert.match(workspaceBrowser, /if \(pinnedGroups\.length === 0 \|\| event\.target === event\.currentTarget \|\| \(event\.target instanceof Element && event\.target\.closest\('\.dcu-wb-section-head'\) !== null\)\)/, '置顶为空时整个空态区域都必须激活首位落点，不能只命中顶部 8px 占位')
assert.match(workspaceBrowser, /pinnedGroups\.length === 0 && <div className="dcu-wb-empty"[\s\S]*?\{t\('workspace\.pinnedEmpty'\)\}<\/div>/, '空置顶落点激活后必须保留空态高度，避免命中区域缩回顶部并闪烁')
assert.match(workspaceBrowser, /<DisclosureBody className="dcu-wb-project-body" open=\{isExpanded\} role="group">[\s\S]*renderedIds\.map/, '置顶项目必须和项目区一样可展开会话并具有展开动画（折叠体需带 role="group" 让 treeitem 归属成立）')
assert.match(workspaceBrowser, /setSessionDropTarget\(beforeId === null \? undefined : \{ workspaceId, beforeId, hoveredId: id \}\)/, '会话行 dragOver 必须把悬停行写入 drop target')
assert.match(workspaceBrowser, /dropAfterSessionId[\s\S]*?sessionDropAfterRowId\(sessionDropTarget, renderedIds\)/, '每个项目每次渲染只算一次会话 after 落点行')
assert.match(workspaceBrowser, /id === dropAfterSessionId/, '会话行 after 线必须只比对唯一落点行')
assert.doesNotMatch(workspaceBrowser, /sessionDropAfterHovered/, '不得再按行调用旧的 after 谓词')
assert.match(workspaceBrowser, /\[id\]: collapseProjectSessionWindow\(\)/, '折叠项目文件夹必须清掉展开窗口')
assert.match(workspaceBrowser, /onClick=\{\(\) => \{ toggleProject\(expandKey, workspaceId\) \}\}/, '点击项目必须走会重置窗口的 toggleProject')
assert.match(workspaceBrowser, /onKeyDown=\{\(event\) => \{\s*if \(event\.key === 'Enter' \|\| event\.key === ' '\)\s*\{\s*event\.preventDefault\(\)\s*;?\s*toggleProject\(expandKey, workspaceId\)/, '键盘展开折叠项目必须 Enter 与空格都走 toggleProject')
assert.match(workspaceBrowser, /\[workspaceId\]: nextProjectSessionWindow\(current\[workspaceId\]\)/, '展开显示必须按 Codex 分页追加窗口')
assert.match(workspaceBrowser, /\.dcu-wb-session-more button\{[^}]*font:13px\/20px var\(--dsw-font-family\)/, '展开显示按钮必须使用宿主字体')
assert.doesNotMatch(workspaceBrowser, /onClick=\{\(\) => \{ if \(zone !== 'pinned'\) toggleGroup/, '置顶项目点击不得被拦截，必须能切换展开状态')
assert.match(workspaceBrowser, /pinnedGroups.map\(workspace => renderGroup\(workspace, 'pinned'\)\)/, '置顶区必须只渲染置顶项目文件夹')
assert.match(locales, /'workspace\.pinnedEmpty': '拖动项目到此处置顶'/, '置顶空态必须明确只接受项目')
