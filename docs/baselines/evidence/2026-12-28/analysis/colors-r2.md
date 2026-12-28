# colors-r2：ZCode 4.2.1 颜色全量开采与插件 src/client 对齐审计

> 持续开采第 2 轮（surface = `colors`）· 4.2.1 重定版（2026-12-28 重算）。
> 只读采集目录与插件源码；未连 9224/9223，未启动或重启 ZCode，未改 `src/`、`tests/`、`docs/`。

## 0. 取证口径与复现命令

| 项 | 值 |
|---|---|
| 采集批次 | `design-language/harvest/4.2.1-e2b3ef59-full` |
| 采集时间 / 模式 / 版本 | `2026-12-27T14:53:39.044Z` / `full` / `4.2.1` |
| asar SHA-256 | `e2b3ef59732d81ff0f2d0e232e8edf37ce21cdd55c0331499896ce184542fd34` |
| 主样式表 | `out/renderer/assets/styles-BkfqZoBi.css`（manifest.mainCss，单行压缩） |
| catalog 生成时间 / 扫描文件数 | `2026-12-27T14:55:48.914Z` / 3,312 |
| 对照插件 | `src/client/zcode-tokens.ts`、`zcode-theme.ts`、`zcode-skin.ts`、`CodexSidebar.tsx` 等 109 个非备份文件 |

复现命令（在批次目录执行）：

```bash
node -e 'const s=require("fs").readFileSync("out/renderer/assets/styles-BkfqZoBi.css","utf8"); console.log((s.match(/#[0-9a-fA-F]{3,8}\b/g)||[]).length)'
python3 - <<'PY'
import json
c=json.load(open("analysis/catalog.json"))["signals"]["colors"]
print(c["distinct"], c["occurrences"])
PY
```

**三层数据必须分清**：

1. `catalog.json → signals.colors` 是**跨全批文件的字面量统计**：7,858 个值 / 65,919 次出现（4.1.2 为 7,858 / 65,933；差 −14 次归因于第三方资产版本变化）。
2. 主样式表 postcss 解析给出**声明值内的颜色字面量 + 选择器 + 字符列**，是 ZCode 自身配色的裁决层。
3. 插件 `src/client` 的色字面量单独扫描，用来做可核对差异；不含 `*.bak-*` 备份文件。

证据标签：**【已验证】**=本批静态文件可复跑；**【推断】**=基于静态证据的解释；**【未查证】**=本批无证据或需活体验证。

## 1. 规模与分布

| 指标 | 数值 | 说明 |
|---|---:|---|
| catalog colors | 7,858 / 65,919 | distinct 值 / 出现次数 |
| 主样式表 hex 颜色字面量 | 1,039 | 与 4.1.2 同口径 1,039 相等 |
| 主样式表 `--color-*` 声明 | 920 次 / 345 名 | 与 4.1.2 完全一致 |
| 主样式表自定义属性（`--*`） | 599 名 / 1,699 次声明 | 4.1.2 同为 599 个自定义属性 |

### 1.1 catalog 来源路径分布

catalog 的 `sources` 每值最多 3 条路径（采集器限制），不能按路径拆 count。
4.2.1 的第三方色板（playwright-core / pdfjs-dist / highlight 主题）与 4.1.2 同源。

### 1.2 主样式表字面量类型与上下文

| 类型 | 次数 | 说明 |
|---|---:|---|
| hex（3/4/6/8 位） | 1,039 | 含 `#0000`、`#ffffff1a` 等透明简写；4.1.2 同口径 1,039 |
| 函数式 | 665 | `color-mix()`、`oklch()`、`oklab()`、`rgb()`、`light-dark()`；嵌套函数只计外层；4.1.2 同口径 665 |
| 命名 | 117 | `transparent` / `currentcolor`；4.1.2 同口径 117 |

`--color-*` 声明所在选择器（4.2.1 实测）：`:root,:host` 297；`.dark` 208；`.theme-zai-light` 169；`.theme-zai-dark` 169；`:root` 45；`.dark,.theme-zai-dark` 32。与 4.1.2 逐项相等（297/208/169/169/45/32）。

## 2. ZCode 4.2.1 的主题模型

宿主 JS 把 `zai-light` / `zai-dark` 作为类挂到 `document.documentElement`：
`out/renderer/assets/styles-7PG7NJkP.js` 有
`document.documentElement.classList.toggle("theme-zai-light"/"theme-zai-dark", ...)`（与 4.1.2 相同）。
`:root,:host` 是基底，`.dark` 是通用暗色，`.theme-zai-light` / `.theme-zai-dark` 是实际生效的 Zai 覆盖层。

### 2.1 核心语义色四上下文矩阵

4.2.1 实测（与 4.1.2 逐项相等）：

| 令牌 | :root,:host | .dark | .theme-zai-light | .theme-zai-dark |
|---|---|---|---|---|
| `--color-background` | `var(--color-neutral-50)` | `var(--color-neutral-900)` | `#f8f8f8` | `#161616` |
| `--color-sidebar` | `var(--color-neutral-100)` | `var(--color-neutral-950)` | `#f0f0f0` | `#161616` |
| `--color-panel` | `var(--color-neutral-100)` | `var(--color-neutral-900)` | `#fff` | `#202020` |
| `--color-card` | `var(--color-white)` | `var(--color-neutral-800)` | `#fff` | `#2b2b2b` |
| `--color-input` | `var(--color-white)` | `var(--color-neutral-800)` | `#fff` | `#2b2b2b` |
| `--color-menu` | `var(--color-white)` | `var(--color-neutral-950)` | `#fff` | `#2b2b2b` |
| `--color-tooltip` | `var(--color-neutral-100)` | `var(--color-neutral-900)` | `#f0f0f0` | `#2b2b2b` |
| `--color-tooltip-foreground` | `var(--color-neutral-950)` | `var(--color-neutral-50)` | `#0d0d0d` | `#f8f8f8` |
| `--color-border` | `#0a0a0a1a` | `#fafafa1a` | `#0d0d0d1a` | `#ffffff1a` |
| `--color-border-hover` | `#0a0a0a33` | `#fafafa4d` | `#0d0d0d26` | `#ffffff26` |
| `--color-foreground` | `var(--color-neutral-700)` | `var(--color-neutral-200)` | `var(--color-neutral-900)` | `var(--color-neutral-100)` |
| `--color-foreground-subtle` | `#404040b3` | `#e5e5e599` | `#171717b3` | `#d4d4d499` |
| `--color-foreground-subtlest` | `#40404066` | `#e5e5e54d` | `#17171766` | `#d4d4d44d` |
| `--color-brand` | `var(--color-sky-400)` | `var(--color-sky-500)` | `#000` | `#fff` |
| `--color-primary` | `var(--color-neutral-950)` | `var(--color-neutral-50)` | `#000` | `#fff` |
| `--color-accent` | `var(--color-sky-50)` | `#052f4a80` | `#ebf4ff` | `#001d3d` |
| `--color-hover` | `var(--color-neutral-200)` | `var(--color-surface-hover)` | `#0d0d0d0d` | `#ffffff0d` |
| `--color-selected` | `#0a0a0a1a` | `#ffffff1a` | `#0d0d0d0d` | `#ffffff1a` |
| `--color-surface` | `#0a0a0a08` | `#ffffff0d` | `#0d0d0d08` | `#ffffff0d` |
| `--color-surface-hover` | `#0a0a0a0d` | `#ffffff1a` | `#0d0d0d0d` | `#ffffff1a` |
| `--color-user-message-bubble` | `#0a0a0a0d` | `#ffffff14` | `#0d0d0d0d` | `#ffffff14` |
| `--color-toast` | `var(--color-white)` | `var(--color-neutral-900)` | `#fff` | `#2b2b2b` |
| `--color-input-border-focused` | `var(--color-brand)` | `var(--color-brand)` | `var(--color-border-hover)` | `var(--color-border-hover)` |
| `--color-icon-blue` | `var(--color-terminal-bright-blue)` | — | — | — |
| `--color-terminal-blue` | `var(--color-sky-500)` | `var(--color-sky-600)` | `#0b7fff` | `#4099ff` |
| `--color-terminal-bright-blue` | `var(--color-sky-500)` | `var(--color-sky-600)` | `#06d` | `#80beff` |
| `--color-success` | `var(--color-green-600)` | `var(--color-green-500)` | `#1e8a3e` | `#46bf72` |
| `--color-warning` | `var(--color-yellow-600)` | `var(--color-yellow-500)` | `#e07b00` | `#ff8a30` |
| `--color-destructive` | `var(--color-red-600)` | `var(--color-red-500)` | `#e03131` | `#ff5c5c` |
| `--color-usage-chart-1` | `var(--color-sky-600)` | `var(--color-sky-500)` | `#0b7fff` | `#4099ff` |
| `--color-usage-chart-2` | `var(--color-teal-600)` | `var(--color-teal-400)` | `#1e8a3e` | `#46bf72` |
| `--color-usage-chart-3` | `var(--color-violet-600)` | `var(--color-violet-400)` | `#9e77ed` | `#7b5ce5` |
| `--color-usage-chart-4` | `var(--color-rose-500)` | `var(--color-rose-400)` | `#e03131` | `#ff5c5c` |
| `--color-usage-chart-5` | `var(--color-indigo-500)` | `var(--color-indigo-400)` | `#e07b00` | `#ff8a30` |
| `--color-usage-chart-6` | `var(--color-cyan-600)` | `var(--color-cyan-400)` | `#0aa7a7` | `#42c8c8` |

**4.1.2 → 4.2.1 差异**：0 个语义色值变化。441 个 CSS 自定义属性在亮/暗两套下逐项相等（`design-language/harvest/4.2.1-e2b3ef59-full` vs 4.1.2 的 `styles-*.css` 全量比对，0 差异；`--tw-translate-y` / `--tw-shadow` 是 Tailwind 私有量，不是角色）。

### 2.2 基础色阶（OKLCH）

`:root,:host` 定义 148 个 `--color-<family>-<n>` 色阶（4.2.1 实测与 4.1.2 相同）：

| 令牌 | OKLCH | 近似 hex |
|---|---|---:|
| `--color-neutral-50` | `98.5% 0 0` | `#fafafa` |
| `--color-neutral-100` | `97% 0 0` | `#f5f5f5` |
| `--color-neutral-200` | `92.2% 0 0` | `#e5e5e5` |
| `--color-neutral-300` | `87% 0 0` | `#d4d4d4` |
| `--color-neutral-700` | `37.1% 0 0` | `#404040` |
| `--color-neutral-800` | `26.9% 0 0` | `#262626` |
| `--color-neutral-900` | `20.5% 0 0` | `#171717` |
| `--color-neutral-950` | `14.5% 0 0` | `#0a0a0a` |
| `--color-sky-400` | `74.6% .16 232.661` | `#00bcff` |
| `--color-sky-500` | `68.5% .169 237.323` | `#00a6f4` |
| `--color-sky-600` | `58.8% .158 241.966` | `#0084d1` |

## 3. JS 与消费点证据

4.2.1 `styles-7PG7NJkP.js` 中：

| 证据 | 静态计数 | 说明 |
|---|---:|---|
| `focus-visible:ring-input-border-focused` | 54 | 最大宗焦点类（同 4.1.2） |
| `ring-input-border-focused` 合计 | 55 JS + 4 CSS = 59 | 同 4.1.2 |
| `focus-visible:ring-ring/40` / `ring-ring` / `outline-ring` | 19 / 47 / 9 | `--color-ring` 主样式表 3 次 `var()` 消费、**无声明**（同 4.1.2） |
| `focus-visible:ring-icon-blue` | 0 | 同 4.1.2 |
| `text-icon-blue` / `bg-icon-blue` / `border-icon-blue` | 19 / 7 / 6 JS（4.1.2 为 25 / 10 / 7） | 主要走文字/背景/边框 |
| `--color-icon-blue` | CSS 8 | 1 定义 + 7 消费 |
| `--color-terminal-blue` | CSS 4 + JS 1 | 同 4.1.2 |
| `bg-toast` | JS 1 + CSS 3 | 同 4.1.2 |
| `data-v4-user-input-bubble` | CSS 3 + JS 2 | 同 4.1.2 |
| `IzP3Va_bubble` | 0 | 同 4.1.2（旧类名不存在） |

## 4. 与插件 `src/client` 的可核对差异（逐项裁决）

| # | 角色 | ZCode 4.2.1 取值（静态证据） | 插件当前值（文件:行） | 判定 |
|---|---|---|---|---|
| D1 | 焦点环 | 宿主最大宗焦点是 `focus-visible:ring-input-border-focused` 54 次（Zai 下 `#0d0d0d26`/`#ffffff26`） | `--dsw-focus-ring-color` = `#0b7fff` / `#4099ff`（terminal-blue） | **登记偏离**（D-001，同 4.1.2） |
| D2 | 图标蓝 | `--color-icon-blue: var(--color-terminal-bright-blue)`：Zai `#06d` / `#80beff` | 同值 | **已对齐** |
| D3 | toast 文字 | 宿主 `bg-toast text-ui-base text-foreground`：Zai `--color-foreground` ≈ `#171717` / `#f5f5f5` | 同值 | **已对齐** |
| D4 | 用户气泡 | `[data-v4-user-input-bubble]{background-color:var(--color-user-message-bubble)}`：Zai `#0d0d0d0d` / `#ffffff14` | `--dsw-specific-bubble` 5%/8% | **已对齐** |
| D5 | 中性透明基色 | Zai 覆盖层硬编码 `#0d0d0d`；`:root` 基底 neutral-950 | 同 4.1.2 | **已对齐 Zai 分支** |
| D6 | 状态填充 | `--color-success/destructive/warning`：Zai `#1e8a3e`/`#e03131`/`#e07b00`；暗 `#46bf72`/`#ff5c5c`/`#ff8a30` | 同 4.1.2 | **已对齐** |
| D9 | tooltip | `--color-tooltip` Zai `#f0f0f0`/`#2b2b2b`；foreground `#0d0d0d`/`#f8f8f8` | 同值 | **已对齐** |
| D10 | 滚动条 | `*{scrollbar-color:var(--color-border) transparent}`；Zai `#0d0d0d1a`/`#ffffff1a` | 同值 | **已对齐** |

**4.1.2 → 4.2.1 结论**：颜色角色 0 变化；插件与 ZCode 的偏离登记（D-001/D-002 等）结论不变。

## 5. 可执行对齐建议

无新增。4.2.1 与 4.1.2 颜色角色逐项相等（见 §2.1 与全量 CSS 变量量测），既有偏离由 `docs/design-language/deviations.json` 继续管辖。

## 6. 未查证清单

- 未连接 9224/9223 做本轮颜色静态比对的活体复核（活体证据来自 `zcode-lab/live-2026-12-28`，已另行采集）。
- OKLCH→hex 为静态换算，未用浏览器 getComputedStyle 验证。
- 插件 `src/client` 色字面量未在 4.2.1 下重扫（沿用 4.1.2 的 941 次 / 296 值口径）。

## 附录 A：4.2.1 核心语义色四上下文（原始表格）

见 §2.1 的 36 行矩阵，全部值由 `out/renderer/assets/styles-BkfqZoBi.css` 的 `.theme-zai-light`/`.theme-zai-dark`/`:root,:host`/`.dark` 声明逐条提取。
