# z-index 层级普查表（2026-12-15，DSH 0.3.0-rc.2 适配 L-5）

> 范围：`src/client/` 下全部 `.ts` / `.tsx`（排除 `*.bak-*` 与注释）中的 `z-index` / `zIndex`。
> **本次只普查、不动值**。任何调整需另开条目，并同时复核下表「层叠上下文」列——多数值只在其定位上下文内有效，脱离上下文比大小没有意义。

## 一、插件自有的层级（按数值从低到高）

| 文件:行 | 选择器 / 对象 | 值 | 定位与层叠上下文 | 用途 |
|---|---|---:|---|---|
| `conversation-header.ts:54` | `header [data-dcu-tab-slider]` | 0 | `position:absolute`，父级 `[data-dcu-inline-tabs]` 为 `z-index:1` | 页签选中滑块，压在页签文字之下 |
| `CodexSidebar.tsx:147` | `body[data-we-sidebar-glass] .dcu-root::before` | 0 | `position:absolute` | 第三方毛玻璃侧栏底色层，垫在侧栏内容之下 |
| `CodexSidebar.tsx:331` | `.dcu-root[data-dcu-motion]` | 1 | 开合动画期间生效 | 动画中把外壳抬到位移内容列之上（仅 motion 期间） |
| `conversation-header.ts:45` | `header [data-dcu-inline-tabs]` | 1 | `position:relative` | 页签带自身层叠上下文（容纳滑块与页签） |
| `conversation-header.ts:62` | `header [data-dcu-inline-tabs] [role=tab]` | 1 | `position:relative` | 页签按钮压在滑块（0）之上 |
| `conversation-layout.ts:302` | `.dcu-bubble-toggle` | 1 | 气泡折叠按钮（宿主气泡内） | 折叠钮压在气泡内容之上 |
| `TurnNavigator.tsx:35` | `.dcu-turn-summary` | 2 | `position:absolute`，父级 `nav.dcu-turn-navigator`（`z-index:20`） | 自绘轨 hover 摘要气泡，压在刻度之上 |
| `CodexWorkspaceBrowser.tsx:210` | `.dcu-wb-group-member.dcu-wb-drop::before` 等拖放插入线 | 2 | `position:absolute`，侧栏行内 | 拖放指示线/圆点，压在行内容之上 |
| `CodexWorkspaceBrowser.tsx:218` | `.dcu-wb-pin-end` / `.dcu-wb-pin-start` 与 `*.dcu-wb-drop::before` | 2 | `position:absolute`，置顶区/拖放区 | 置顶区上下落点热区与插入线 |
| `CodexWorkspaceBrowser.tsx:329` | `.dcu-wb-drop-indicator` | 3 | `position:absolute` | 拖放落点指示器（高于插入线 2） |
| `composer-width.ts:20` | `[data-dcu-width-handle]` | 8 | `position:absolute`，hero 输入区 | 会话区左右拖动改宽手柄 |
| `TurnNavigator.tsx:19` | `.dcu-turn-navigator` | 20 | `position:fixed` | 自绘轮次导航轨（与宿主 `overlayLayer` 同为 20，靠 DOM 顺序） |
| `DesktopNavigationControls.tsx:6` | `html[data-windows-titlebar] .dcu-desktop-navigation` | 30 | `position:fixed` | Windows 标题栏导航控件 |
| `sidebar-width.ts:285` | `.dcu-turn-navigator` 内联 `zIndex='0'` | 0（临时） | 开合动画期间由 JS 写入，结束还原 | 自绘轨动画期间压到侧栏面之下防漂移 |
| `composer-tool-menus.ts:17` | `:is([data-dcu-tool-menu],[class*="_heroWorkspaceRow"] [data-gitgraph-popover])` | 1100 | 菜单壳（inline 或 portal `position:fixed`） | 输入区工具菜单 / Git 弹层；与宿主 MenuSurface 默认 z-index 1100 同值 |
| `settings-page-styles.ts:50` | `.dcu-settings-page` | 1000 | `position:fixed; inset:0; isolation:isolate` | 插件设置全屏页（独立层叠上下文） |
| `CodexSidebar.tsx:346` | `.dcu-search-scrim` | 10020 | `position:fixed` | ⌘K 全局搜索遮罩与面板 |
| `CodexWorkspaceBrowser.tsx:218` | `.dcu-wb-drag-ghost` | 10040 | `position:fixed` | 侧栏拖拽跟随幽灵条 |
| `CodexWorkspaceBrowser.tsx:290` | `.dcu-wb-tip` | 10050 | `position:fixed` | 工作区/会话悬停信息卡 |
| `archive-confirm.ts:38` | `.dcu-archive-scrim` | 10060 | `position:fixed` | 归档确认弹窗遮罩 |
| `startup-splash.ts:29` | `#dcu-splash` | 2147483647 | `position:fixed` | 启动闪屏，全局最高 |

## 二、仅出现在注释中的层级（不计入可执行规则）

| 文件:行 | 文本 | 说明 |
|---|---|---|
| `zcode-theme.ts:407` | `z-index:-1` | 描述宿主 `Osz1Ea_material` 子层的定位，不是插件规则 |

## 三、宿主 0.3.0-rc.2 活体对照（2026-12-15 实测，供插件层定位参考）

| 宿主元素 | 值 | 定位 | 备注 |
|---|---:|---|---|
| `Osz1Ea_surface`（菜单壳，`role=menu`） | 1100 | `position:fixed` | 与插件 `[data-dcu-tool-menu]` 的 1100 同值 |
| `Osz1Ea_backing`（菜单背板） | -1 | `position:fixed` | 锚定菜单盒，随菜单移动 |
| `PIRFFq_overlayLayer`（shell 浮层） | 20 | `position:absolute` | 全屏 `pointer-events:none` |
| `_4if9eW_slot`（官方轮次导航槽位） | 7 | `position:sticky` | `tnXGgG_column` 内 |
| `tnXGgG_root` / `tnXGgG_frame` | auto | 普通流 | 不建立额外层级 |

## 四、观察与遗留（本次不改值）

1. **插件层级呈三档断点**：局部叠放（0–8）、浮层/导航（20–30 与 1100）、全屏弹层（1000、10020–10060、`2147483647`）。设置页 1000 低于搜索/归档/拖拽提示（10020+），但与宿主菜单 1100 的关系依赖「设置页 `isolation:isolate` 且菜单 portal 到 body」——当前不冲突，改值时需复核。
2. **自绘轨 20 与宿主 `overlayLayer` 20 同值**：两者当前不重叠；若后续宿主调整 overlayLayer，需要重新比对。
3. **`composer-tool-menus.ts:17` 的 1100** 与宿主 MenuSurface 默认值相同；V-1 实测（见工单）未发现层级打散，本次不动。
4. 本表为人工普查，行号可能随重构漂移；判定以选择器/对象为准。
