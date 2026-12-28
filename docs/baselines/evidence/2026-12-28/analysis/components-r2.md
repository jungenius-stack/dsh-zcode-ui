# components-r2：ZCode 4.2.1 组件规格与插件 src/client 对齐审计

> 持续开采第 2 轮（surface = `components`）· 4.2.1 重定版（2026-12-28）。

## 0. 结论先行

4.2.1 与 4.1.2 的组件级取值（settingsTitle / switchDefault / dialog / alertDialog / userBubble / turnNavigatorItem / kbd / composerThoughtSlider / installedGroupHeading）逐项相等。
4.2.1 的 JS 只有类名结构与文件 hash 变化（`styles-7PG7NJkP.js`），组件 JSX 类与 CSS 声明同 4.1.2（两版 `styles-*.css` 4789 vs 4777 规则，0 条规则改值；仅 18 条新增 + 6 条删除的 Tailwind 工具类）。

## 1. 取证口径与可复跑命令

| 项 | 值 |
|---|---|
| 采集批次 | `design-language/harvest/4.2.1-e2b3ef59-full` |
| asar SHA-256 | `e2b3ef59732d81ff0f2d0e232e8edf37ce21cdd55c0331499896ce184542fd34` |
| 主样式表 | `out/renderer/assets/styles-BkfqZoBi.css`（4789 规则 / 677 at-rule） |
| 宿主 JS | `out/renderer/assets/styles-7PG7NJkP.js`（7,350,101 B） |
| 宿主 HTML | `out/renderer/index.html`（30,620 B，内联 style 与 4.1.2 逐字节相等 2,127 B） |

```bash
grep -c 'data-slot' out/renderer/assets/styles-7PG7NJkP.js
```

## 2. catalog 的 components 信号核查（无该键）

catalog 无 `components` 信号键（同 4.1.2）。

## 3. 组件层全部取值：规模、家族、来源路径

### 3.1 家族汇总

`data-slot` 出现 157 次（4.1.2 为 157）；`data-state` 55；`aria-invalid` 42；data/aria 属性选择器计法同 4.1.2。
`data-slot` 名称 108 个（"button"、"dialog-content"、"kbd"、"switch" 等）。

### 3.2 关键属性取值（真实属性选择器）

同 4.1.2（见 §4 逐条）。

### 3.3 全量附录索引

catalog.json 全量值表（4.2.1 与 4.1.2 同源扫描口径）。

## 4. 关键组件规格（逐条可核对，含宿主 JSX 原文）

### 4.1 通用对话框：100ms 是独立工具类，不是合并变体

4.2.1 `styles-7PG7NJkP.js` 的 `data-slot":\`dialog-content\`` 原文（与 4.1.2 相同类串）：

```
fixed top-1/2 left-1/2 z-50 grid w-full max-w-[calc(100%-2rem)] grid-cols-[minmax(0,1fr)] -translate-x-1/2 -translate-y-1/2 gap-4 rounded-2xl border border-popover-border bg-popover p-4 text-ui-base/relaxed text-foreground shadow-md duration-100 outline-none data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 [app-region:no-drag]
```

`alert-dialog-content` 原文（同 4.1.2）：

```
fixed top-1/2 left-1/2 z-50 grid w-full max-w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 gap-5 rounded-2xl border-none bg-popover/98 p-5 text-ui-base/relaxed text-foreground ring-border shadow-2xl duration-100 outline-none ... sm:max-w-md
```

**裁决**：`.duration-100`=`--tw-duration:.1s;transition-duration:.1s`（1 次）；`data-closed:zoom-out-95` 9 次（4.1.2 同）。C2 的 `ARCHIVE_EXIT_MS=100` 与宿主一致，保留。

### 4.2 `composer-thought-slider`：宿主 DOM 契约完整还原

4.2.1 JS 原文（同 4.1.2）：

```jsx
<div className="composer-thought-slider relative h-8 w-full rounded-full" data-disabled={A}>
  <div data-testid="composer-thought-track" data-progress={M?j:0}
       className="absolute inset-x-0 top-1 h-6 overflow-hidden rounded-full bg-foreground/10">
    <div className="composer-thought-slider-fill absolute inset-y-0 left-0 overflow-hidden rounded-full"
         style={{width: `calc(14px + (100% - 28px) * ${j/100})`}}>
  <div className="composer-thought-slider-thumb absolute top-0.5 size-7 rounded-full shadow-sm"
       style={{left: `calc((100% - 28px) * ${j/100})`}} />
  <input type="range" ... className="composer-thought-range absolute inset-0 m-0 h-8 w-full ..." />
</div>
```

关键规格（与 4.1.2 相同）：track h-6（24px）、thumb size-7（28px）、fill width `calc(14px + (100% - 28px) * p)`、thumb left `calc((100% - 28px) * p)`、input h-8（32px）。

### 4.3 轮次导航：宿主明文类与自绘 `data-testid` 同时存在

4.2.1 JS 原文（同 4.1.2）：

```jsx
className="flex h-2.5 w-6 items-center justify-start rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-input-border-focused focus-visible:ring-offset-2 focus-visible:ring-offset-background"
  <span className="zcode-turn-navigator-enter block">
    <span className="block h-0.5 w-2 origin-left rounded-full transition-[height,opacity,transform,background-color] duration-150 ease-out motion-reduce:transition-none" />
```

CSS：`@keyframes zcode-turn-navigator-enter{0%{opacity:0;transform:translate(-6px)}to{opacity:1;transform:translate(0)}}`；
`@media (prefers-reduced-motion:no-preference){.zcode-turn-navigator-enter{animation:.18s ease-out zcode-turn-navigator-enter}}`；
`v4-turn-navigator` / `v4-turn-navigator-item` / `v4-turn-navigator-tooltip` 均在场（6 次字面，同 4.1.2）。

### 4.4 高速分享弹窗

4.2.1 `--highspeed-share-dialog-box-shadow` 同 4.1.2（light: `0 22px 6px #0000, ...`；`.highspeed-share-dialog__card` 规则同值）。

### 4.5 工作区表情 `wf-face`

`wf-face` 家族规则与 4.1.2 相同（`--wf-*` 与 `data-expression=*` 等）。

### 4.6 v4 用户气泡：JSX 类与后续 CSS 分支仍不一致

4.2.1 JS 原文（同 4.1.2）：

```jsx
<div data-v4-user-input-bubble="true" className="flex max-w-full flex-col gap-2 rounded-xl rounded-tr-xs border border-border bg-surface px-4 py-3 text-ui-base text-foreground @min-[624px]/conversation:max-w-xl">
```

CSS 后续三条独立规则（同 4.1.2）：`[data-v4-user-input-bubble]{corner-shape:squircle;border-radius:24px}`、
`{background-color:var(--color-user-message-bubble);border-width:0;border-top-right-radius:12px}`、`{border-top-right-radius:24px}`。
4.2.1 的 CSS 中 `[data-v4-user-input-bubble]` 3 次、`corner-shape:squircle` 4 次（同 4.1.2）。

### 4.7 `data-slot` 原语清单

108 个 `data-slot` 名，含 `dialog-content`、`alert-dialog-content`、`kbd`、`switch`、`button`、`collapsible` 等（与 4.1.2 同）。

## 5. 宿主 JS / HTML 证据（P2 与 O）

### 5.1 关键字符串分布

`data-slot` 157（JS） / `data-state` 55 / `aria-invalid` 42（均与 4.1.2 相同）。

### 5.2 组件级 JSX 证据

见 §4 各原文。

## 6. 插件 `src/client` 当前实现（可核对）

### 6.1 规模与命名

插件 109 个非备份 ts/tsx（4.1.2 为 99 个；新增为审计/适配代码）。

### 6.2 关键组件实现与宿主对照

| 组件 | ZCode 4.2.1（静态） | 插件实现 | 判定 |
|---|---|---|---|
| `settingsTitle` | H2 `text-ui-settings-title` 30/36/600/-0.75（三页活体，见 live） | `.dcu-settings-heading h1` 消费 `--dsw-font-size-settings-title-lg` | 已对齐 |
| `installedGroupHeading` | H3 `flex h-7 items-center gap-1.5 text-ui-base font-medium text-foreground` 14/21/500，h 28，y 181 | `.dcu-settings-heading h3` 等 | 已对齐 |
| `switchDefault` | `h-[18px] w-[32px] p-px`；thumb `size-4`；checked translate `calc(100%-2px)`；32×18 | `.dcu-settings-switch` 32×18 | 已对齐 |
| `dialog` | `rounded-2xl p-4 gap-4 duration-100 shadow-md` | 按基线 | 已对齐 |
| `alertDialog` | `rounded-2xl p-5 gap-5 ring-border shadow-2xl bg-popover/98 sm:max-w-md` | 按基线 | 已对齐 |
| `userBubble` | `rounded-xl rounded-tr-xs …` + squircle 24px 分支 | `.dcu-user-bubble` 24px | 已对齐（D-002） |
| `turnNavigatorItem` | `h-2.5 w-6 rounded-sm`；内层 `h-0.5 w-2`；`duration-150` | `TurnNavigator.tsx` 24×10 / 8×2 | 已对齐 |
| `kbd` | `rounded-md h-4 px-1.5 text-ui-xs text-tooltip-tag-foreground`（10px/500/6px/16px） | 按基线 | 已对齐 |
| `startupBadge` | 96×96 / radius 24 / shadow 0.2 | startup-splash 96/24 | 已对齐 |
| `composerThoughtSlider` | track 24 / thumb 28 / input 32 / inset 14 | 按基线 | 已对齐 |

### 6.3 文案键与证据链（新增裁决）

4.2.1 与 4.1.2 相同：`taskDeleteTitle` 10 次、`taskArchiveTitle` 0（沿用 4.1.2 的按键裁决）。

### 6.4 属性契约对照

同 4.1.2（`data-slot` / `data-state` / `aria-invalid` 家族）。

## 7. 与插件 `src/client` 的可核对差异清单

4.2.1 与 4.1.2 的组件取值逐项相等（§6.2 表），差异清单沿用 4.1.2 r2 第 7 节（无新增）。

## 8. 可执行对齐建议（按证据强度排序）

无新增。

## 9. 明确未查证 / 不可见

- 4.2.1 组件的活体交互态（hover/focus/disabled）未在本轮静态采集内重验。
- `corner-shape` 运行时支持、`data-closed` 分支实际生效以浏览器为准。

## 附录 A：P1 全部 class token

见 `analysis/catalog.json`（4.2.1 扫描）。

## 附录 D：核心组件族 CSS 规则逐条

规则数同 4.1.2（见 `out/renderer/assets/styles-BkfqZoBi.css`）。
