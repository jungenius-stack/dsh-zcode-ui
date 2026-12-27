/**
 * DSH 0.3.0-rc.2 适配回归（2026-12-15，TICKET P0-1 / P1-1 / P1-2 / P1-3 / L-2 / L-3）。
 *
 * 这些断言锁的是「0.3 升级后改对了什么」，不是某个界面像素：
 *   - P0-1 模型按钮禁用态不得被插件染成全不透明（每条选择器都必须带 :not(:disabled)）；
 *   - P1-1 顶栏选择器按 0.3 块名重写，可执行位不再有 ST7X_W 旧哈希；
 *   - P1-2 浮层 elevation 从锁哈希改为语义挂载，且不回到全局；
 *   - P1-3 `[class*="_mark"]` 过宽会误伤 markdown，刻度一律用 `[class*="_marks"] > *`；
 *   - L-2 `data-input-mirror` 死规则已删除；
 *   - L-3 设置触发器不再保留 `[aria-haspopup="dialog"]` 宽兜底。
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'
import { extractHostSelectorAnchors } from '../src/client/host-selector-scan.ts'
import { SETTINGS_TRIGGER_SELECTOR } from '../src/client/settings-navigation.ts'
import { UNCHECKED_HOST_ANCHORS } from '../src/client/host-anchor-contract.ts'

const read = name => readFileSync(new URL(`../src/client/${name}`, import.meta.url), 'utf8')

// ── P0-1 模型按钮禁用态 ────────────────────────────────────────────────────
const sidebar = read('CodexSidebar.tsx')
const modelBlockStart = sidebar.indexOf('/* 2026-12-07（4.5 活体对比）：模型选择器补前景色。')
const modelBlockEnd = sidebar.indexOf('/* 「优化」按钮', modelBlockStart)
assert.ok(modelBlockStart > 0 && modelBlockEnd > modelBlockStart, '找不到模型选择器着色规则块')
const modelBlock = sidebar.slice(modelBlockStart, modelBlockEnd)
const modelSelectors = modelBlock
  .split('\n')
  .map(line => line.trim())
  .filter(line => line.includes('[aria-label*="选择模型"]'))
assert.equal(modelSelectors.length, 8, `模型选择器规则应有 8 条选择器（浅色 2 + 深色 6），实际 ${modelSelectors.length}`)
for (const selector of modelSelectors) {
  assert.match(selector, /:not\(:disabled\)/, `P0-1：模型选择器规则缺少 :not(:disabled)：${selector}`)
  // 后代 `*` 必须写在 :not(:disabled) 之后，否则子元素仍被染
  assert.ok(!/\[aria-label\*="选择模型"\]\s+\*/.test(selector), `P0-1：后代 * 必须跟在 :not(:disabled) 之后：${selector}`)
}

// ── P1-1 顶栏块名重写 ──────────────────────────────────────────────────────
const header = read('conversation-header.ts')
const headerAnchors = extractHostSelectorAnchors(header)
assert.deepEqual(
  headerAnchors.filter(anchor => anchor.startsWith('ST7X_W')),
  [],
  `P1-1：conversation-header.ts 可执行位仍残留 ST7X_W 旧哈希锚点：${headerAnchors.filter(anchor => anchor.startsWith('ST7X_W')).join(', ')}`,
)
assert.match(header, /header \[data-dcu-inline-tabs\] \[role="tab"\]\[class\*="_tab"\]\{font-size:var\(--dsw-font-size-base\);font-weight:600\}/, 'P1-1：HD3 页签规则必须按块名 _tab 锚定')
assert.match(header, /header\[class\*="_header"\] \[class\*="_crumbs"\] button:not\(\[role="tab"\]\),/, 'P1-1：HD5 选择器 A 必须改用 _crumbs（0.3 块名，crumbSeg 已消失）')
assert.match(header, /header\[class\*="_header"\] \[class\*="_headerUtilities"\] button:not\(\[role="tab"\]\):has\(> svg\):not\(:has\(> :not\(svg\)\)\),/, 'P1-1：HD5 选择器 B 必须按块名 _headerUtilities')
assert.match(header, /header\[class\*="_header"\] button\[aria-label\*="访达"\],\s*header\[class\*="_header"\] button\[aria-label\*="打开方式"\],\s*header\[class\*="_header"\] button\[aria-label\*="Finder"\],[^}]*button\[aria-label\*="ways to open"\]\{/, 'P1-1：HD5 选择器 C 必须按块名 _header（2026-12-27 起同时认英文标签）')
assert.match(header, /header\[class\*="_header"\] button:not\(\[role="tab"\]\):not\(\.dcu-turn-link\)\{border-radius:var\(--dsw-radius-lg\)\}/, 'P1-1：圆角规则必须按块名 _header')
assert.match(header, /header\[class\*="_header"\] \[class\*="_tabs"\]:has\(\[data-dcu-inline-tabs\]\)\{margin-top:0\}/, 'P1-1：必须消掉 0.3 外层 _tabs 的 margin-top:10px，否则顶栏 58px 而非 48px')

// ── P1-2 浮层 elevation 语义挂载 ───────────────────────────────────────────
const theme = read('zcode-theme.ts')
assert.ok(theme.includes(':is([role="menu"], [role="listbox"], [data-model-menu], [data-dcu-tool-menu])[class]{'), 'P1-2：浮层 elevation 必须按语义挂载（role=menu/listbox、data-model-menu、data-dcu-tool-menu）')
assert.equal(theme.includes('[class*="_surface_ri079"]{'), false, 'P1-2：不得再保留 _surface_ri079 哈希选择器（0.3 活体 0 命中）')
assert.match(theme, /:is\(\[role="menu"\], \[role="listbox"\], \[data-model-menu\], \[data-dcu-tool-menu\]\)\[class\]\{\s*--dsw-elevation-stroke:0 0 0 1px var\(--dcu-tip-border\);\s*--dsw-elevation-prominent:var\(--dsw-elevation-stroke\),var\(--dcu-tip-shadow\);/, 'P1-2：elevation 值必须保持不变')
assert.doesNotMatch(theme, /^:root\{--dsw-elevation-stroke:/m, 'P1-2：不得改成全局 elevation（会波及对话框/tooltip/图片预览）')

// ── P1-3 `_mark` 收窄 + 纯 markdown fixture 计数 0 ──────────────────────────
const contractAnchors = UNCHECKED_HOST_ANCHORS.map(entry => entry.anchor)
assert.equal(contractAnchors.includes('_mark'), false, 'P1-3：契约表不得再登记过宽的 _mark（会命中 _8_ESW_markdown）')
for (const anchor of ['_marks', '_tab', '_tabs', 'data-model-menu', 'data-message-bubble']) {
  assert.ok(contractAnchors.includes(anchor), `契约表缺少锚点登记：${anchor}`)
}
for (const retired of ['_surface_ri079', 'ST7X_W', 'ST7X_W_header', 'ST7X_W_crumbSeg', 'ST7X_W_headerUtilities', 'ST7X_W_tab']) {
  assert.equal(contractAnchors.includes(retired), false, `契约表仍登记已退役锚点：${retired}`)
}
const markdownOnly = new JSDOM('<!doctype html><body><div class="_8_ESW_markdown"><p class="_8_ESW_markdown"><span>text</span></p></div></body>').window.document
assert.ok(markdownOnly.querySelectorAll('[class*="_mark"]:not([class*="_marks"])').length > 0, '对照组：宽选择器确实会误伤 markdown（证明收窄必要）')
assert.equal(markdownOnly.querySelectorAll('[class*="_marks"] > *').length, 0, 'P1-3：纯 markdown fixture 里收窄后的刻度选择器计数必须为 0')
const withMarks = new JSDOM('<!doctype html><body><div class="_8_ESW_markdown"></div><div class="_4if9eW_marks"><button class="_4if9eW_mark"></button><button class="_4if9eW_mark"></button></div></body>').window.document
assert.equal(withMarks.querySelectorAll('[class*="_marks"] > *').length, 2, 'P1-3：收窄后的选择器必须命中真实刻度按钮')

// ── L-2 data-input-mirror 死规则已删 ───────────────────────────────────────
assert.doesNotMatch(sidebar, /^\[data-conversation-scroll\] \[data-input-mirror\]\{/m, 'L-2：data-input-mirror 死规则必须删除')

// ── L-3 设置触发器兜底收窄 ─────────────────────────────────────────────────
assert.equal(SETTINGS_TRIGGER_SELECTOR, '[data-dcu-settings-trigger]', 'L-3：SETTINGS_TRIGGER_SELECTOR 不得再含 [aria-haspopup="dialog"] 宽兜底')

// ── 2026-12-16：macOS 桌面窗口拖拽区（0.3 base.css 用 data-window-drag）────────────
assert.match(sidebar, /<header className="dcu-head" data-window-drag>/, '侧栏头部必须标 data-window-drag，否则 macOS 桌面无法从侧栏拖窗')
assert.match(sidebar, /<div className="dcu-window-drag" data-window-drag aria-hidden="true" \/>/, 'darwin 顶部净空必须有 data-window-drag 拖拽条（官方 SidebarRoot 的 topStrip 已被插件侧栏覆盖）')
assert.match(sidebar, /html\[data-platform=darwin\]:not\(\[data-fullscreen\]\) \.dcu-window-drag\{[^}]*height:var\(--dcu-sidebar-top-clearance/, '拖拽条高度必须跟随侧栏顶部净空')
const settingsPage = readFileSync(new URL('../src/client/CodexSettingsPage.tsx', import.meta.url), 'utf8')
assert.match(settingsPage, /<nav className="dcu-settings-nav" data-window-drag/, '设置页导航必须标 data-window-drag（整页 portal 默认 no-drag，否则设置页无法拖窗）')
assert.match(settingsPage, /<header className="dcu-settings-heading" data-window-drag/, '设置页标题栏必须标 data-window-drag')
assert.match(settingsPage, /<label className="dcu-settings-search" data-window-drag-exclude>/, '设置页搜索框 label 必须 data-window-drag-exclude，避免点搜索框变成拖窗')
assert.match(sidebar, /\[class\*="widthHandle"\]\{display:none\}/, '0.3 固定列宽后宿主宽度手柄拖拽不再生效，必须整只隐藏（避免 col-resize 光标与无效拖动）')

console.log('upgrade-030-adaptation: P0-1/P1-1/P1-2/P1-3/L-2/L-3/window-drag 断言全部通过')

// ── 2026-12-18：Menu 锚点 API 从 getAnchorRect（0.2）换成 anchorPoint（0.3）────────────
// 0.3 primitives 的 Menu 不再读 getAnchorRect：顶栏「更多操作」菜单掉到侧栏会话行附近，
// 右键菜单不跟鼠标。调用点必须同时传 anchorPoint（0.3）并保留 getAnchorRect（0.2）。
const hostMenuCompat = read('host-menu.tsx')
const workspaceBrowser = read('CodexWorkspaceBrowser.tsx')
assert.match(hostMenuCompat, /anchorPoint\?: MenuAnchorPoint/, 'host-menu 兼容层必须补齐 0.3 Menu 的 anchorPoint prop 类型')
assert.match(workspaceBrowser, /anchorPoint=\{menuAt === undefined \? undefined : \{ x: menuAt\.x, y: menuAt\.y \}\}/, '项目右键菜单必须把指针坐标传给 0.3 Menu 的 anchorPoint')
assert.match(workspaceBrowser, /anchorPoint=\{sessionMenuAt === undefined \? undefined : \{ x: sessionMenuAt\.x, y: sessionMenuAt\.y \}\}/, '会话右键菜单必须把指针坐标传给 0.3 Menu 的 anchorPoint')
assert.match(workspaceBrowser, /anchorPoint=\{\(\(\) => \{ const rect = headerMenu\.getRect\(\); return \{ x: rect\.left, y: rect\.bottom \} \}\)\(\)\}/, '顶栏「更多操作」菜单必须用按钮矩形换算 anchorPoint，否则会锚到侧栏占位 span')
assert.match(workspaceBrowser, /anchor=\{sessionMenuAt === undefined \? <button/, '右键菜单使用 anchorPoint 时 anchor 必须为 null，避免可见按钮被根 span 的 fixed 定位拽到坐标点')
const sessionTree = read('session-tree.tsx')
assert.match(sessionTree, /anchorPoint=\{menuPoint === undefined \? undefined : \{ x: menuPoint\.x, y: menuPoint\.y \}\}/, '会话树右键菜单必须把指针坐标传给 0.3 Menu 的 anchorPoint')
assert.match(sessionTree, /anchor=\{menuPoint === undefined \? <button/, '会话树右键菜单使用 anchorPoint 时 anchor 必须为 null')
// 文案惰性求值：apply 时求值会冻结成宿主默认英文
const clientEntry = read('index.ts')
assert.match(clientEntry, /observeComposerToolMenus\(\{ search: \(\) => t\('home\.projectSearch'\), empty: \(\) => t\('home\.projectEmpty'\) \}\)/, '项目菜单文案必须惰性求值（0.3 语言包晚于 apply 就绪）')
assert.match(clientEntry, /observeHeroWidthHandles\(\(\) => t\('home\.resizeInput'\)\)/, 'hero 宽度手柄 aria-label 必须惰性求值')
assert.match(sidebar, /\[t\('sidebar\.marketplace'\), t\('sidebar\.builtinPlugins'\), t\('settings\.pluginConfig'\)\]/, '0.3 设置导航无插件市场/内置插件分区：插件入口必须回退到本插件注册的「插件配置」分区，否则点击无反应')

console.log('upgrade-030-adaptation: P0-1/P1-1/P1-2/P1-3/L-2/L-3/window-drag/menu-anchor 断言全部通过')
