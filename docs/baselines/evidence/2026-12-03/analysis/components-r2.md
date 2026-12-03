## 0. 结论先行

1. **r1 的「`data-closed:duration-100` 0 命中」结论本身正确，但推论过强。** 4.1.2 宿主确实没有这个**合并后的变体类名字符串**（全 `out/` 原始文本 0 命中），但对话框 JSX 同时使用 `duration-100` 与 `data-closed:animate-out`，主 CSS 里 `.duration-100{--tw-duration:.1s;transition-duration:.1s}` 存在。即「100ms 退场」在宿主有等价证据，只是写法是**两个独立类**，不是 r1/C2 注释里的连写形式。修正建议：改注释写法，不必把 100ms 改成 150ms。
2. **r1 的属性计数既含转义类名假阳性，也不可完全复现。** r1 表记 710，按其自述 `\[([^\]]+)\]` 方法复算只有 646，严格负向后顾口径 635；可归因的 11 次是 `.has-\[\[data-state\=open\]\]...` 这类**转义任意变体类名**中的字符串，剩余 64 次无法用 r1 自述方法复现。分项：`data-state` 111→107（4 次不可复现）、`data-slot` 94→67（23 次不可复现 + 4 次转义）、`aria-invalid` 23→17（6 次转义）。r1 的 class 计数 1567/5940 用修正后的嵌套块配对复算完全一致，可保留。
3. **宿主通用控件没有 `.btn/.dialog/.input` 语义类，证据更进一步。** 主 CSS 的 `data-slot` 只出现 67 次真实选择器；实际对话框规格写在 P2 JSX 的模板字符串里：`duration-100`、`data-closed:animate-out`、`data-closed:zoom-out-95`、`bg-black/60`、`supports-backdrop-filter:backdrop-blur-xs`、`rounded-2xl`、`shadow-md`（普通 dialog）或 `shadow-2xl` + `sm:max-w-md`（alert-dialog）。只扫 CSS 会漏掉组件层一半规格。
4. **`composer-thought-slider` 的 DOM 契约已完整取到**：9 个明文类、6 个 `data-*` 桥接属性（`data-disabled`、`data-max`、`data-highspeed`、`data-composer-thought-stop`、`data-filled`、`data-hovered`）+ `data-testid="composer-thought-slider"`，thumb 与 fill 的定位都是 `calc((100% - 28px) * ${j/100})` 内联样式。插件 `src/client` 对 `thought` 0 命中，**未实现该组件**。
5. **4.1.2 的归档确认文案键已变化**：`confirmDialog.taskArchiveTitle/Description` 与 `sessions.archiveConfirmTitle/Description` 在 `out/` 全量文本中均 0 命中；实际存在 `confirmDialog.taskDeleteTitle/Description`（各 10 次）。插件自有 locale 提供了 `sessions.archiveConfirm*`，因此不会显示裸键，但 C2 注释所引「ZCode 调用现场」属于旧版本证据，需要标注版本。
6. **catalog 没有 components 信号，且代理信号污染严重。** `signals` 只有 11 个键；`cssVariables` 2212 个不同值 / 10307 次中，按组件关键词筛出的 58 个值里 33 个来源**只有** `node_modules/`（pdfjs、playwright 等），25 个含 `out/`。不能把 catalog 的「组件相关变量」当作 ZCode 规格。
7. **插件仍是完全独立的覆盖层。** `src/client` 99 个现行 `.ts/.tsx` 中，宿主 `wf-*/composer-*/highspeed-*/zcode-*` 明文类全部 0 命中；插件 plain `dcu-*` 270 个不同 token / 1466 次、`--dcu-*` 变量 96 个 / 627 次、`data-dcu-*` 45 个 / 244 次（合计 411 个 token / 2337 次）。静态 DOM 是否同时存在两套类属 🚫看不到（禁止连接调试端口）。

## 1. 取证口径与可复跑命令

| 代号 | 来源 | 范围 / 大小 | 用途 |
|---|---|---|---|
| P1 | `out/renderer/assets/styles-BBAJDbtu.css` | 493,681 字符，2 行（单行压缩），5,452 个 `{...}` 块 | 宿主权威选择器、组件族声明、属性变体 |
| P2 | `out/renderer/assets/styles-CcuRr74i.js` | 7,176,374 字符 | 宿主 JSX 里的 className 模板、data-testid、调用现场 |
| O | `out/**` 的 `.css/.js/.json/.html/.svg/.md` | 3,975 文件 / 56,602,333 字节；**排除 `node_modules/`** | 字面量全量出现次数与来源路径 |
| C | `analysis/catalog.json` | 3,311 文件扫描，11 个信号键 | 代理信号核查与污染判定 |
| S | `src/client/**/*.ts(x)` | 99 个现行文件，排除 `.bak-*` | 插件当前实现 |

**解析方法（可复跑）**

- CSS 块配对：`for i,ch in enumerate(css)` 遇 `{` 入栈、遇 `}` 出栈，得 5452 对且 `unclosed=0`；每个 `{` 的选择器起点取「此前最近的 `{` 或 `}` 位置 + 1」，再截断到 `}` 之后。用 `\.([A-Za-z_][\w-]*)` 统计选择器里的类 token。该算法复算出 **1567 个不同类 / 5940 次命中**，与 r1 的 `([^{}]+)\{` 正则结果**逐项完全一致**（两集合差集均为 0）。
- 属性计数用 `(?<!\\)\[\s*((?:data|aria)-[A-Za-z0-9_-]+)...\]`；负向后顾用于排除转义类名片段。r1 的宽松 `\[([^\]]+)\]` 会把 `.has-\[\[data-slot\]\\[aria-invalid\=true\]\]...` 中的类名文字也算作属性选择器；宽松复算 646 与严格 635 之间的 11 次差额即由此产生，而 r1 表记 710 与宽松 646 之间另有 64 次无法用其自述方法复现。
- O 的字面量统计：逐文件 `re.findall(r'[A-Za-z_][A-Za-z0-9_-]*')` 后做 Counter；因此 `data-state=open` 这类含 `=` 的连续串拆为 `data-state` 与 `open`，但**类名 token（含连字符）完整保留**。原始字符串查询（如 `data-closed:duration-100`）另用 `str.count()` 直接扫全文。
- 声明抽取：对每对块取 `css[o+1:c]`，先用 `re.sub(r'\{[^{}]*\}','')` 去掉嵌套块，再按 `;` 切分并要求含 `:`。列号 = `{` 的字符下标 + 1（P1 为单行压缩，故列号即字符位置）。

**最小复跑命令**（在 `design-language/harvest/4.1.2-272b576b-full/` 下）：

```bash
python3 -c "import json; d=json.load(open('analysis/catalog.json')); print(list(d['signals']))"
python3 -c "t=open('out/renderer/assets/styles-BBAJDbtu.css').read(); print(t.count('data-closed:duration-100'), t.count('duration-100'))"
python3 -c "import os; fs=[os.path.join(r,f) for r,d,x in os.walk('out') for f in x if f.endswith(('.js','.css','.json','.html','.svg','.md'))]; print([(f,t.count('confirmDialog.taskArchiveTitle')) for f in fs if (t:=open(f,errors='replace').read()) and 'confirmDialog.taskArchiveTitle' in t])"
```

**判定口径**：✅已验证 = 有静态文件/行号可复跑；⚠️证据不足 = 静态文本只能说明可能性；🚫看不到 = 需运行时 DOM/computed style，本轮硬约束禁止。

## 2. catalog 的 components 信号核查（无该键）

实测 `signals` 键：`cssVariables, colors, fontFamilies, fontSizes, lineHeights, fontWeights, durations, easings, radii, shadows, spacing`（11 个）。**没有 components / copy / states / a11y / responsive / icons / data-visualization 键**。本轮的「全部取值」来自 P1/O 静态提取，不从 catalog 假造。

最接近的代理是 `cssVariables`：2212 个不同值 / 10307 次出现，每项含 `value/count/sources`（sources 最多 3 条样例）。按 `dialog|popover|tooltip|toast|composer|highspeed|wf-|zcode|kbd|button|menu|select|sidebar|bubble|ring` 匹配出 58 个值，其中 33 个来源**仅** `node_modules/`，25 个含 `out/`；含 `out/` 的 25 个完整清单见附录 A0。可见 catalog 的组件信号既不是类名也不是组件规格，且被 pdfjs/playwright 主题变量严重污染。

## 3. 组件层全部取值：规模、家族、来源路径

主样式表共 **1567 个不同 class token / 5940 次选择器命中**；`data/aria` 属性 **73 种 / 635 次严格选择器**（r1 表记 710；按其自述方法复算 646）。O 的 3975 个文本文件中，类名 token 的字面命中另计，不等于 DOM 实例数。

### 3.1 家族汇总

| 家族 | 不同类 | P1 选择器命中 | O 字面命中 | 含命中的文件数 | CSS 规则 / 声明 | 说明 |
|---|---:|---:|---:|---:|---:|---|
| `wf-*` | 66 | 232 | 418 | 2 | 119 / 218 | 工作区角色动画，宿主自有 |
| `composer-*` | 9 | 30 | 43 | 2 | 24 / 52 | 思考滑块 / 状态浮层 |
| `highspeed-*` | 49 | 103 | 157 | 2 | 85 / 340 | 高速模式与分享弹窗 |
| `zcode-*` | 5 | 15 | 25 | 2 | 14 / 37 | ZCode 增强组件 |
| `xterm*` | 24 | 62 | 95 | 2 | 37 / 104 | 终端（第三方） |
| `katex*` | 5 | 393 | 408 | 5 | 230 / 340 | 公式（第三方） |
| `prose*` | 9 | 160 | 173 | 8 | 126 / 334 | 富文本（第三方） |
| `recharts-*` | 12 | 28 | 47 | 5 | 12 / 18 | 图表（第三方） |
| `platform-*` | 4 | 186 | 223 | 3 | 63 / 78 | 平台 / 主题开关 |
| `theme-zai-*` | 2 | 44 | 53 | 5 | 44 / 384 | 明暗主题 |
| `size*` | 33 | 276 | 2239 | 14 | 155 / 185 | 含 Tailwind `size-*` 与 `size1..11`（非组件） |
| `reset-size*` | 11 | 242 | 242 | 1 | 121 / 121 | 尺寸重置基准（非组件） |
| `dcu-*` | 0 | 0 | 0 | 0 | 0 / 0 | 宿主侧 0 命中；插件侧另有体系 |

> `wf-*` 等前缀的 O 字面命中高于 P1 选择器命中，是因为同一字符串同时出现在压缩 CSS 与主 JS 字符串里；两类计数不可相加当作「总实例数」。

### 3.2 关键属性取值（真实属性选择器）

高频取值：`data-state=open` 40、`aria-expanded=true` 25、`data-state=closed` 25、`data-state=active` 23、`data-orientation=vertical` 22、`data-size=sm` 18、`data-active=false` 18、`aria-invalid=true` 17、`data-composer-compact=true` 12、`data-disabled=true` 10。全部 120 组取值 / 516 次见附录 C。

### 3.3 全量附录索引

| 附录 | 内容 | 规模 |
|---|---|---|
| A0 | catalog 组件相关 cssVariables 值（含来源路径） | 58 行 |
| A | P1 全部 class token：P1 命中 / O 文件数 / O 命中 / 来源路径 | 1567 行 |
| B | 全部 data/aria 属性：r1 口径 / 真实口径 / 有值次数 / 来源路径 | 73 行 |
| C | 全部 `属性=值` 组合 | 120 行 |
| D | 核心组件族 CSS 规则逐条（选择器 + 声明 + 字符列） | 见 §D |
| E | 插件 dcu token 全量（plain / var / data 三类 + file:line） | 见 §E |

## 4. 关键组件规格（逐条可核对，含宿主 JSX 原文）

### 4.1 通用对话框：100ms 是独立工具类，不是合并变体

P2（字符 970,237 起）的宿主 JSX：

```js
className: Z(`fixed inset-0 isolate z-50 bg-black/60 duration-100 supports-backdrop-filter:backdrop-blur-xs data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0`, e)
// dialog-content
className: Z(`fixed top-1/2 left-1/2 z-50 grid w-full max-w-[calc(100%-2rem)] grid-cols-[minmax(0,1fr)] -translate-x-1/2 -translate-y-1/2 gap-4 rounded-2xl border border-popover-border bg-popover p-4 text-ui-base/relaxed text-foreground shadow-md duration-100 outline-none data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 [app-region:no-drag]`, e)
// alert-dialog-content（P2 字符 2,106,243 起）
className: Z(`fixed top-1/2 left-1/2 z-50 grid w-full max-w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 gap-5 rounded-2xl border-none bg-popover/98 p-5 text-ui-base/relaxed text-foreground ring-border shadow-2xl duration-100 outline-none data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 sm:max-w-md`, e)
```

P1 对应声明：

| 声明 / 规则 | 字符列 | 原文 | 判定 |
|---|---:|---|---|
| `.duration-100` | 194,912 | `--tw-duration:.1s;transition-duration:.1s` | ✅ 100ms 工具类存在 |
| `.data-\[state\=closed\]\:animate-out[data-state=closed]` | 282,148 | `animation:exit var(--tw-animation-duration,var(--tw-duration,.15s))…` | ✅ 默认 150ms，可被 `duration-100` 覆盖为 100ms |
| `.data-closed\:animate-out:where([data-state=closed]),…` | 330,240 | 同上 | ✅ 宿主同时支持两种状态写法 |
| `.duration-150` | 194,950 | `--tw-duration:.15s;transition-duration:.15s` | ✅ 默认档 |

**裁决**：C2 的 `ARCHIVE_EXIT_MS=100` 与宿主对话框的 `duration-100` 数值一致；r1 §2 #2 建议「改成 150ms」应撤回，保留 100ms，只修正注释中的类名写法。`data-closed:duration-100` 连写在 P1/P2/O 中 0 命中（原始字符串扫描命令见 §1）；但 `duration-100`（P1×1、P2×11、其他×1）与 `data-closed:animate-out`（P1 以转义类名 `.data-closed\:animate-out` 出现 2 条规则；P2 未转义字符串 37 次）分别存在。这是「写法不同、数值相同」，不是「插件臆造 100ms」。

### 4.2 `composer-thought-slider`：宿主 DOM 契约完整还原

P2（字符 3,674,351 起）JSX 摘录（保留原始属性名）：

```jsx
<div className="composer-thought-slider relative h-8 w-full rounded-full" data-disabled={A}>
  <div aria-hidden="true" className="pointer-events-none absolute inset-0">
    <div data-testid="composer-thought-track" data-progress={M?j:0}
         className="absolute inset-x-0 top-1 h-6 overflow-hidden rounded-full bg-foreground/10">
      <div className="absolute inset-0 rounded-full border border-foreground/10" />
      <div className="composer-thought-slider-fill absolute inset-y-0 left-0 overflow-hidden rounded-full"
           data-max={...} data-highspeed={b&&x} style={{width: `calc(14px + (100% - 28px) * ${j/100})`}}>
        <div data-testid="composer-thought-bubbles" className="composer-thought-bubbles absolute inset-0">…</div>
      </div>
    </div>
  </div>
  <div className="absolute inset-x-3.5 inset-y-0 flex items-center justify-between">
    {levels.map(... <span data-composer-thought-stop data-filled={...} data-hovered={...}
                          className="composer-thought-slider-stop size-1 shrink-0 rounded-full" ... />)}
  </div>
  {w ? <div className="composer-thought-slider-thumb absolute top-0.5 size-7 rounded-full shadow-sm"
            style={{left: `calc((100% - 28px) * ${j/100})`}} /> : null}
</div>
<input type="range" ... aria-disabled={A} aria-label={...} aria-valuetext={T}
       data-testid="composer-thought-slider" data-levels={JSON.stringify(...)}
       className="composer-thought-range absolute inset-0 m-0 h-8 w-full cursor-pointer appearance-none bg-transparent outline-none aria-disabled:cursor-default" />
```

P1 的 9 个类（全族 30 次选择器命中）与关键声明：

| 类 | 选择器命中 | 关键声明（字符列） |
|---|---:|---|
| `.composer-thought-slider-thumb` | 2 | `background:var(--composer-thought-slider-thumb);transition:left .12s ease-out`（450） |
| `.composer-thought-slider-fill` | 7 | `background:var(--color-success);transition:width .12s ease-out`（558） |
| `.composer-thought-slider-fill[data-highspeed=true]` | — | `background:var(--color-blue-500)`（723）；`:before` 改为 blue→purple 渐变（1074） |
| `.composer-thought-slider-fill[data-max=true]:before` | — | `opacity:1`（1225） |
| `.composer-status-popover` | 5 | 见附录 D |
| `.composer-thought-range` | 5 | 见附录 D |
| `.composer-thought-slider-stop` | 4 | 见附录 D |
| `.composer-thought-slider` | 3 | 见附录 D |
| `.composer-thought-bubble/.composer-thought-bubbles/.composer-thought-meter-fill` | 2/1/1 | 见附录 D |

`[data-disabled=true]` 下 `opacity:.5`、`:has(input:focus-visible)` 下 `outline:2px solid var(--color-ring);outline-offset:2px` 见 r1 §1.4，本轮用附录 D 的逐条规则复核。**插件对照**：`src/client` 全量 `thought` 命中 0（99 个现行 ts/tsx，Python 逐文件 `str.count`），即该交互面完全由宿主承担，插件没有自绘副本。

### 4.3 轮次导航：宿主明文类与自绘 `data-testid` 同时存在

P2（字符 4,728,868 起）JSX：

```jsx
<button type="button" aria-current={i?"location":undefined} aria-label="jumpToQuery"
        aria-posinset={t+1} aria-setsize={n}
        data-testid={EC(ZWe,e.key)} data-item-index={t} data-turn-id={...}
        data-active={i?"true":"false"} data-running={...}
        className="flex h-2.5 w-6 items-center justify-start rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-input-border-focused focus-visible:ring-offset-2 focus-visible:ring-offset-background">
  <span className="zcode-turn-navigator-enter block" aria-hidden="true">
    <span className="block h-0.5 w-2 origin-left rounded-full transition-[height,opacity,transform,background-color] duration-150 ease-out motion-reduce:transition-none" ... />
  </span>
</button>
```

P1 字符 462,898：`@keyframes zcode-turn-navigator-enter{0%{opacity:0;transform:translate(-6px)}to{opacity:1;transform:translate(0)}}`；`@media (prefers-reduced-motion:no-preference){.zcode-turn-navigator-enter{animation:.18s ease-out zcode-turn-navigator-enter}}`（字符 463,085）。

常量表在 P2 中定义 `XWe='v4-turn-navigator'`、`ZWe='v4-turn-navigator-item'`、`QWe='v4-turn-navigator-tooltip'`，三者共 6 次字面命中（`v4-turn-navigator` 计数），证明 `data-testid="v4-turn-navigator"` 在 4.1.2 **仍然存在**。插件 `official-turn-navigator.ts:18` 的注释称锚点来自 3.17.2 asar，但结论在 4.1.2 仍成立——应更新引用版本而非推翻逻辑。插件 `TurnNavigator.tsx:19-41` 自绘固定轨（`.dcu-turn-navigator` position fixed / width 16px / `::before` tick），`.dcu-turn-link` 用 `--dsw-radius-sm`、focus-visible `box-shadow:0 0 0 2px …`，与宿主的 `ring-2 + ring-offset-2` 不同。两套是否同时可见属 🚫看不到。

### 4.4 高速分享弹窗

P2（字符 2,935,993 起）：`<section className="highspeed-share-dialog__card" data-highspeed-share-dialog-card="true" initial={...opacity:0,rotateY:-72,...} animate={{opacity:1,...}} transition={{duration:.68,ease:[.22,1,.36,1]}}>`，外层 `overlayClassName="highspeed-share-dialog__overlay"`、`className="highspeed-share-dialog__content"`。

P1 字符 421,483：

```css
.highspeed-share-dialog__card{isolation:isolate;border:1px solid var(--color-highspeed-share-dialog-border);background:var(--color-highspeed-share-dialog-surface);color:var(--color-highspeed-share-dialog-foreground);box-shadow:var(--highspeed-share-dialog-box-shadow);transform-style:preserve-3d;backface-visibility:hidden;border-radius:20px;padding:24px;position:relative;overflow:hidden}
```

另有 `@media` 下 `padding:16px`（字符 428,800）。**差异点**：r1 记 `border-radius:20px; padding:24px` 正确，但漏记 3D transform 与响应式 padding 收紧。插件侧 `highspeed-*` 0 命中（未自绘）。

### 4.5 工作区表情 `wf-face`

P1 字符 482,549 一条选择器同时绑定 7 组表情：`data-expression=dots|pill|happy|sleepy|focused|sad|confused` 与对应的 `data-eye-expression=*`；字符 484,015/484,143/484,242 是 `data-motion=dots-wave` 下三只眼睛的错峰动画；字符 481,929 为 `.wf-face-eyes{transform:translate(var(--wf-face-x),var(--wf-face-y));transition:transform .36s ease-in-out}`；字符 485,935 在 reduced-motion 下统一 `transition:none;animation:none`。插件 `wf-face`/`data-eye-expression` 均 0 命中。

### 4.6 v4 用户气泡：JSX 类与后续 CSS 分支仍不一致

P2（字符 2,398,166 起）：

```jsx
<div data-v4-user-input-bubble="true"
     className="flex max-w-full flex-col gap-2 rounded-xl rounded-tr-xs border border-border bg-surface px-4 py-3 text-ui-base text-foreground @min-[624px]/conversation:max-w-xl">
```

P1 后续三条独立规则：`[data-v4-user-input-bubble]{corner-shape:squircle;border-radius:24px}`（486,671）、`{background-color:var(--color-user-message-bubble);border-width:0;border-top-right-radius:12px}`（486,805）、`{border-top-right-radius:24px}`（486,961）。JSX 的 `rounded-xl`（12px）+ `rounded-tr-xs`（2px）+ 1px border 与后加的 24px squircle / 0 border 在同一属性上竞争。哪个分支在运行时生效取决于规则顺序与 `corner-shape` 支持情况，属 🚫看不到；`geometry-r2` 已记录同一冲突，本轮不再重复裁决。

### 4.7 `data-slot` 原语清单

67 次真实 `data-slot` 属性选择器中出现的主要槽位（次数）：`kbd` 9、`select-value` 7、`alert-description` 5、`progress-indicator` 5、`dialog-close` 3、`select-trigger` 3、`combobox-content` 2、`alert-action` 2、`accordion-trigger-icon` 2、`avatar` 2、`dropdown-menu-item` 2、`scroll-area-thumb` 2，等；完整 120 组 `属性=值` 见附录 C。**未见** `.btn/.input/.dialog` 语义类模板，符合 §0 #3。

## 5. 宿主 JS / HTML 证据（P2 与 O）

### 5.1 关键字符串分布（原始 `str.count`，非正则）

| 字符串 | 文件数 | 总次数 | 主要来源（次数） |
|---|---:|---:|---|
| `data-testid` | 6 | 1,489 | P2×1,475；`out/main/index.js`×6；`ArtifactChartView`×4 |
| `data-state` | 6 | 177 | P1×111（含转义类名）；P2×55；`pptxElementReference`×4；`out/main/index.js`×3 |
| `data-slot` | 5 | 264 | P2×157；P1×94（含转义）；`pptxElementReference`×11 |
| `data-closed` | 3 | 72 | P2×37；P1×32；`pptxElementReference`×3 |
| `duration-100` | 3 | 13 | P2×11；P1×1；`pptxElementReference`×1 |
| `composer-thought-slider` | 2 | 23 | P1×18；P2×5 |
| `highspeed-share-dialog` | 2 | 171 | P1×140；P2×31 |
| `wf-face` | 2 | 87 | P1×64；P2×23 |
| `v4-turn-navigator` | 1 | 6 | P2×6（常量表 3 个 + 使用点 3 个） |
| `zcode-turn-navigator-enter` | 2 | 4 | P1×3；P2×1 |
| `confirmDialog.taskDeleteTitle` | 1 | 10 | `IntlProvider-Bn0ooiX2.js`（中/英/日等 10 个语言包） |
| `confirmDialog.taskArchiveTitle` | 0 | 0 | —（原始字符串 0 命中） |
| `sessions.archiveConfirmTitle` | 0 | 0 | —（原始字符串 0 命中） |
| `dcu-` / `data-dcu-` | 0 | 0 | —（宿主侧 0 命中） |

### 5.2 组件级 JSX 证据（P2 字符位）

| 组件 | 字符位 | 关键 className / 属性 | 判定 |
|---|---:|---|---|
| dialog overlay | 970,237 | `fixed inset-0 isolate z-50 bg-black/60 duration-100 supports-backdrop-filter:backdrop-blur-xs data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0` | ✅ |
| dialog content | 970,237 | `max-w-[calc(100%-2rem)] gap-4 rounded-2xl border border-popover-border bg-popover p-4 shadow-md duration-100 … data-closed:zoom-out-95` | ✅ |
| alert-dialog content | 2,106,243 | `gap-5 rounded-2xl border-none bg-popover/98 p-5 ring-border shadow-2xl duration-100 … sm:max-w-md` | ✅ |
| composer thought slider | 3,674,351 | 9 个 `composer-thought-*` 类 + `data-testid=composer-thought-slider` + `calc((100% - 28px) * j/100)` | ✅ |
| turn navigator item | 4,728,868 | `h-2.5 w-6 rounded-sm focus-visible:ring-2 ring-offset-2`；内层 `zcode-turn-navigator-enter` | ✅ |
| highspeed share card | 2,935,993 | `highspeed-share-dialog__card` + framer-motion `rotateY:-72`、`duration:.68` | ✅ |
| v4 user bubble | 2,398,166 | `rounded-xl rounded-tr-xs border border-border bg-surface px-4 py-3` | ✅ |

**对 r1 的修正**：r1 §1.4 写「通用对话框骨架 … `data-[state=closed]:animate-out`（默认 150ms）」只覆盖普通 dialog；alert-dialog 同时有 `duration-100`，且 `shadow-2xl` 而非 `shadow-md`。把两者混为「对话框默认 150ms」会误导 C2 的 100ms 判定。

## 6. 插件 `src/client` 当前实现（可核对）

### 6.1 规模与命名

| 指标 | 数值 | 方法 |
|---|---:|---|
| 现行 `.ts/.tsx` 文件 | 99 | 排除 `.bak-*` |
| plain `dcu-*` token | 270 个 / 1,466 次 | 去掉注释后 `dcu-[A-Za-z0-9_-]+`，排除 `--dcu-` 与 `data-dcu-` 前缀 |
| `dcu-wb-*` | 85 个 / 664 次 | 工作区侧栏族 |
| `--dcu-*` 自定义属性 | 96 个 / 627 次 | 设计令牌 |
| `data-dcu-*` 属性 | 45 个 / 244 次 | 状态桥接 |
| 静态 `className="…"` 中的 dcu 类 | 184 个 / 313 次 | 仅字面量，不含模板拼接 |
| 含 plain dcu 的文件 | 47 / 99 | 其余文件无 dcu 类 |
| 宿主 `wf-*/composer-*/highspeed-*/zcode-*` 命中 | 0 | 99 文件全量 `str.count` |

plain dcu 最多的文件：`CodexWorkspaceBrowser.tsx` 576、`CodexSidebar.tsx` 267、`settings-page-styles.ts` 150、`AboutSection.tsx` 94、`zcode-theme.ts` 47、`session-tree.tsx` 36、`archive-confirm.ts` 35、`ConnectorsSection.tsx` 32、`TurnNavigator.tsx` 28、`new-conversation-style.ts` 22。

### 6.2 关键组件实现与宿主对照

| 组件 | 插件实现（文件:行） | 宿主 4.1.2 证据 | 差异判定 |
|---|---|---|---|
| 归档确认框 | `archive-confirm.ts:34-54`：scrim `rgba(0,0,0,.6)` + `blur(4px)`；dialog `width:min(448px,100%)`、`padding:20px`、`radius:var(--dsw-radius-2xl)`、`shadow:0 25px 50px -12px rgba(0,0,0,.25)`；`role=dialog`、`aria-modal`、`aria-labelledby/describedby`；Enter 确认、Escape 关闭、焦点回落（`:107-131`） | alert-dialog：`sm:max-w-md`=448、`p-5`=20、`rounded-2xl`=16、`shadow-2xl`=`0 25px 50px -12px #00000040`、`duration-100`、`data-closed:zoom-out-95` | ✅ 尺寸/圆角/阴影/时长一致；⚠️ 注释键名旧（见 §6.3）；宿主还有 `ring-border` 但未配 `ring` 宽度，插件 `border:none` 等价 |
| 思考滑块 | `composer-visuals.ts:19-41` 仅改加号静止态与 toBottomSlot 居中；`thought` 全量 0 命中 | `composer-thought-slider` 9 类 / 30 次；thumb `size-7`、fill `calc(14px + (100%-28px)*p)`、track `h-6`、input `h-8` | ✅ 未实现；是否应实现属产品决策 ❓ |
| 轮次导航 | `TurnNavigator.tsx:19-41` 自绘 `.dcu-turn-navigator`（fixed / width 16 / `::before` 12×2 tick / summary 32px / focus `box-shadow:0 0 0 2px`）；`official-turn-navigator.ts:18-27` 依赖 `[data-testid="v4-turn-navigator"]` | 宿主 item `h-2.5 w-6`（10×24）、tick `h-0.5 w-2`（2×8）、`ring-2 + offset-2`、`zcode-turn-navigator-enter` 180ms | ✅ 两套独立；尺寸/焦点表达不同；DOM 是否并存 🚫看不到 |
| 工作区侧栏 | `CodexWorkspaceBrowser.tsx:203-238`：section head `min-height:28px`、collection head `min-height:28px`（窄屏 32）、project head `height:32px`、session `min-height:32px`；`dcu-wb-*` 85 类 / 664 次 | `wf-*` 66 类 / 232 次；`data-expression` 7 种；`data-eye-expression` 12 次 | ✅ 两套独立；宿主有表情系统，插件 0 命中；视觉相似度 🚫看不到 |
| v4 气泡 | `user-bubble-collapse.ts:22` 选择器 `[data-conversation-scroll] .icaHSq_column .IzP3Va_bubble`；只加折叠按钮与 `data-dcu-bubble-state`，不改底色/圆角 | JSX `rounded-xl rounded-tr-xs border bg-surface`；后续 CSS `[data-v4-user-input-bubble]` 24px squircle / 0 border | ✅ 插件不覆盖宿主气泡外观；宿主内部规则冲突仍未查证 |
| 设置页 | `settings-page-styles.ts:70-160`：导航项 `height:32px`、`radius:var(--dsw-radius-xl)`=12、switch `32×18`、thumb `16`、`150ms` feedback | 宿主 `data-slot` 原语与 Tailwind 类；具体设置页 DOM 未在 P2 定位 | ⚠️ 局部可核对；整体视觉 🚫看不到 |
| 上下文菜单 / 浮层 | `zcode-theme.ts:385-448`：`--dsw-specific-menu:#fff/#2b2b2b`、菜单项 `padding:4px 8px`、`radius:var(--dsw-radius-md)`、focus-visible 背景令牌；`--dcu-tip-bg` 浅 `#f0f0f0` / 深 `#2b2b2b` | 宿主 tooltip 变量与 `data-slot` 菜单项；`--color-popover`/`--color-popover-border` 在 P1 出现 1 次 | ⚠️ 令牌层面有据；逐项 DOM 未查证 |

### 6.3 文案键与证据链（新增裁决）

C2 注释（`archive-confirm.ts:8-14`）称 4.1.2 调用现场使用 `confirmDialog.taskArchiveTitle` / `taskArchiveDescription`。实测：

```bash
python3 - <<'PY'
import os
for k in ['confirmDialog.taskArchiveTitle','confirmDialog.taskArchiveDescription','confirmDialog.taskDeleteTitle','sessions.archiveConfirmTitle']:
    hits=[(f,open(f,errors='replace').read().count(k)) for r,d,fs in os.walk('out') for f in [os.path.join(r,x) for x in fs] if f.endswith(('.js','.json'))]
    print(k, sum(c for _,c in hits), [x for x in hits if x[1]])
PY
```

结果：`taskArchiveTitle` 0、`taskArchiveDescription` 0、`taskDeleteTitle` 10（IntlProvider 单文件）、`sessions.archiveConfirmTitle` 0。**结论**：4.1.2 的宿主归档确认文案键已改为 `taskDelete*`（或该交互已并入删除确认）；插件自己的 `locales.ts:180-181` 提供 `sessions.archiveConfirm*`，运行时不会显示裸键，但 C2 注释的「ZCode 调用现场」不能作为 4.1.2 证据，应标注「3.17.2 asar，4.1.2 未复现」。这不是视觉缺陷，是**证据链缺陷**。

### 6.4 属性契约对照

| 维度 | 宿主 | 插件 | 兼容性 |
|---|---|---|---|
| 状态属性 | `data-state`（真实 107 次选择器）、`data-slot`（67）、`data-disabled`（22）、`data-closed`（16） | `data-dcu-*` 45 种 / 244 次；读取宿主 `data-composer-compact` 等少量属性 | 命名空间隔离；无冲突 |
| 类名 | 1567 个 class token；`dcu-*` 0 | 270 个 plain dcu + 96 变量 + 45 属性 | 0 交集 |
| 焦点表达 | `focus-visible:ring-2` + `ring-offset-2`（Tailwind 变量组合） | `outline:2px solid var(--dsw-focus-ring-color,var(--dcu-focus))` 或 `box-shadow:0 0 0 2px` | 视觉近似；逐像素未查证 |
| 动画门控 | 16 段 `prefers-reduced-motion:reduce` + 6 段 `no-preference`（motion-r2 已核） | 多处 `@media (prefers-reduced-motion:reduce)`；archive 直接跳过 100ms 延迟 | 机制一致；覆盖范围未逐组件核对 |

## 7. 与插件 `src/client` 的可核对差异清单

| # | 维度 | ZCode 4.1.2（静态证据） | 插件当前实现 | 证据 | 判定 |
|---|---|---|---|---|---|
| 1 | 100ms 退场 | `duration-100` 独立类存在（P1×1、P2×11）；`data-closed:animate-out` 默认 150ms，可被 100ms 覆盖；合并字符串 `data-closed:duration-100` 0 命中 | `ARCHIVE_EXIT_MS=100`；注释写「对齐 data-closed:duration-100」 | P1/P2/O | ✅ 数值一致，注释写法错；r1「应改 150ms」撤回 |
| 2 | 属性计数 | 严格 `data-state` 107 / `data-slot` 67 / `aria-invalid` 17；合计 635 | — | P1 严格解析 | ✅ r1 表记 710，自述方法复算 646；11 次可归因转义类名，64 次不可复现 |
| 3 | 归档框尺寸 | alert-dialog `sm:max-w-md` 448、`p-5` 20、`rounded-2xl` 16、`shadow-2xl` `0 25px 50px -12px #00000040`、`duration-100` | `min(448px,100%)`、20、`var(--dsw-radius-2xl)`、同阴影、100ms | P2 2,106,243；C2:34-54 | ✅ 五项逐值一致 |
| 4 | 归档框底色 | `bg-popover/98`（98% 不透明） | `--dcu-dialog-bg` 浅 `#fff` / 深 `#2b2b2b`（100%） | P2 2,106,243；zcode-theme.ts:58/81 | ⚠️ 静态值不同；2% 透明度在深色遮罩上的实际差异未查证 |
| 5 | 归档文案键 | `confirmDialog.taskDeleteTitle/Description` 各 10；`taskArchiveTitle`/`sessions.archiveConfirmTitle` 0 | `sessions.archiveConfirm*`（自有 locale） | IntlProvider；locales.ts:180-181 | ✅ 插件不会显示裸键；⚠️ C2 注释引旧版本 |
| 6 | 思考滑块 | 9 类 / 30 次；track `h-6`、thumb `size-7`、fill `calc(14px + (100%-28px)*p)`、input `h-8` | `thought` 0 命中；`composer-visuals.ts` 只改加号与回底按钮 | P1/P2；C1 | ✅ 未实现；是否补齐 ❓产品决策 |
| 7 | 轮次导航 | item 24×10、tick 8×2、`ring-2 + offset-2`、enter 180ms | rail 16 宽、link 36×10、tick 12×2、focus `box-shadow 0 0 0 2px`、无 enter 动画（`TurnNavigator.tsx` 未见 `zcode-turn-navigator-enter`） | P1 462,898/463,085；P2 4,728,868；C3/TurnNavigator | ✅ 静态尺寸/焦点表达不同；是否同屏 🚫看不到 |
| 8 | 侧栏体系 | `wf-*` 66 类 / 232 次；7 种表情；`data-eye-expression` 12 | `dcu-wb-*` 85 类 / 664 次；无 `wf-face` / `data-eye-expression` | P1；CodexWorkspaceBrowser | ✅ 两套独立；视觉相似度 🚫 |
| 9 | data-slot 锚点 | 真实 `data-slot` 选择器 67；`conversation.session` / `sidebar.schedule` / `conversation.input.attachments` / `settings.section` 在 `out/` 静态文本 **0 命中** | 插件用这些锚点做样式挂载（CodexSidebar:166/401、virtual-skip:134、settings-page-styles:202） | P1/O；插件源码 | ⚠️ 可能动态拼接或位于未采集 chunk；`virtual-skip` 默认关闭，影响有限；运行时未查证 |
| 10 | 属性命名 | `data-state` / `data-slot` / `data-disabled` | `data-dcu-*` 45 种 / 244 次；读取宿主 `data-composer-compact` | P1；插件 | ✅ 命名空间隔离；无冲突 |
| 11 | 类名交集 | 1567 个 class token，`dcu-*` 0 | 270 plain dcu / 1466 次 | P1；插件 | ✅ 0 交集；插件是覆盖层 |
| 12 | 焦点表达 | Tailwind `ring-2 + ring-offset-2`；`--color-ring` | `outline:2px` 或 `box-shadow:0 0 0 2px` | P1；插件多处 | ⚠️ 视觉近似；逐像素未查证 |

## 8. 可执行对齐建议（按证据强度排序）

1. **只改注释，不改 100ms**（证据：✅ P1/P2）。把 `archive-confirm.ts:23` 改成「对齐 ZCode alert-dialog 的 `duration-100` + `data-closed:animate-out`（100ms）」，并把 `:47` 的「data-closed:animate-out 100ms」保留。这样既保留正确数值，又不再引用一个不存在的合并类名。影响：可维护性/证据可信度，无视觉变化。
2. **更新归档文案键的版本标注**（证据：✅ 0 命中 / 10 命中）。C2 注释应写「3.17.2 asar 调用现场；4.1.2 已改为 `confirmDialog.taskDelete*`，未复现归档专用键」。插件自身 locale 已自足，不需要改运行时代码；若未来改为复用宿主文案，必须先做 key 探测与 fallback。影响：避免下一次升级时按错误键名改代码。
3. **归档框底色做一次运行时比对**（证据：⚠️ 静态 98% vs 100%）。若实测有可见差异，把 `--dcu-dialog-bg` 改为 `color-mix(in srgb, var(--dcu-dialog-bg) 98%, transparent)` 或直接使用宿主 `--color-popover` 的 98% 表达；若无可视差异，保持现状并在注释注明「宿主 98%，插件 100%，实测无差异」。不要在没有 computed style 的情况下直接改。
4. **思考滑块先做产品决策，不要先写代码**（证据：✅ 宿主有、插件无）。若属于插件要覆盖的交互面，按 §4.2 的 DOM 契约实现（track 24px、thumb 28px、fill 内缩 14px、`data-highspeed` 蓝色分支、`data-disabled` 0.5、focus ring 2px）；若不是，写入「非目标」清单，避免后续轮次反复提出。当前证据不支持「必须补齐」。
5. **轮次导航做一次尺寸/焦点对齐评估**（证据：✅ 静态差异）。宿主 tick 8×2、item 24×10、focus ring 2+offset 2；插件 tick 12×2、link 36×10、box-shadow 2px。若追求逐像素一致，优先改 tick 宽度与 focus 表达；若插件是有意放大命中区（36×10 更易点击），则保留并在注释写明「有意偏离，命中区优先」。两者只能选一个，不要既不文档化又声称对齐。
6. **审计 data-slot 锚点，不要假定 4.1.2 仍有旧槽位**（证据：⚠️ 4 个锚点静态 0 命中）。建议在允许运行时的轮次做一次 `document.querySelector` 探测，或在插件安装时对每个锚点记录 `found/missing` 计数；`virtual-skip` 已默认关闭，可最后处理。静态阶段不要删选择器，也不要断言宿主已移除。
7. **保持 `dcu-*` 命名空间与 `wf-*` 不迁移**（证据：✅ 0 交集 / 两套独立）。宿主 66 个 `wf-*` 是角色动画资产，插件 85 个 `dcu-wb-*` 是侧栏结构；机械迁移会造成双套动画与样式权重冲突。唯一可考虑的是把宿主 `data-expression` 的 7 种状态作为产品清单，确认插件是否需要等价能力；不需要则明确不做。
8. **把「组件契约」变成可失败测试**（证据：✅ 当前仅静态文本）。至少断言三个锚点存在：`[data-testid="v4-turn-navigator"]`、`[data-slot="conversation.session"]`、`[data-slot="settings.section"]`。`v4-turn-navigator` 在 4.1.2 静态文本 6 次命中，`conversation.session` / `settings.section` 均 0 命中；测试应在运行时失败而不是静默 no-op。该建议涉及 tests/，本轮硬约束禁止修改，仅记录。

## 9. 明确未查证 / 不可见

- **运行时 DOM 是否同时存在宿主与插件两套组件**：本轮禁止连接 9224/9223，未观察。所有「同屏/覆盖/双轨」判断均为静态推断。
- **computed style 与像素差异**：`bg-popover/98` vs 插件 100%、`shadow-2xl` 的 `--tw-shadow-color` 实际值、`--dsw-radius-2xl` 运行时是否被覆盖、焦点环颜色，均未量测。
- **`data-slot` 锚点 0 命中的原因**：可能是运行时字符串拼接、lazy chunk 未采集、或 4.1.2 已重命名。静态证据只能说明「本批 out 文本中没有该字面量」，不能断言宿主已移除；需要运行时探测。
- **`corner-shape: squircle` 的浏览器支持与 v4 气泡最终形态**：P1 有规则，运行时是否生效未查证（geometry-r2 已标同一项）。
- **`wf-*` 表情系统的实际动画帧率/可访问性**：只验证了 CSS 选择器与关键帧，未做运行时性能与 reduced-motion 实测。
- **`settings.trigger` 的 1 次命中**位于 `out/renderer/assets/chart-LsLLVFPz.js`，与设置页语义不符，可能是同名无关字符串；未进一步归属。
- **第三方组件（katex/prose/recharts/xterm）**：本轮只做规模与规则计数，未逐项做视觉/行为对齐；它们不属于 ZCode 自有组件层。

---

本轮文件：`analysis/components-r2.md`（写入时间 2026-12-02 08:12–10:05 本地）。本轮只写该报告与 `analysis/state.json`；未改插件 `src/`、`tests/`、`docs/`，未连 9224/9223，未启动或重启 ZCode，未执行任何发布动作。按 state，下一轮为 `surface = copy`（`round=2, cursor=6`）。

## 附录 A0：catalog 组件相关 cssVariables 值（58 项，含来源）

> `value` 是采集器抓到的**变量值/声明片段**（不是变量名）；来源为 catalog 保存的最多 3 条样例，`node_modules/` 占比高。

| 值 | count | 来源路径（最多 3 条） |
|---|---:|---|
| `ButtonText` | 85 | node_modules/pdfjs-dist/legacy/web/pdf_viewer.css, node_modules/pdfjs-dist/web/pdf_viewer.css, node_modules/react-pdf/dist/Page/TextLayer.css |
| `SelectedItem` | 44 | node_modules/pdfjs-dist/legacy/web/pdf_viewer.css, node_modules/pdfjs-dist/web/pdf_viewer.css |
| `ButtonFace` | 30 | node_modules/pdfjs-dist/legacy/web/pdf_viewer.css, node_modules/pdfjs-dist/web/pdf_viewer.css |
| `1px solid ButtonText` | 10 | node_modules/pdfjs-dist/legacy/web/pdf_viewer.css, node_modules/pdfjs-dist/web/pdf_viewer.css |
| `ButtonBorder` | 10 | node_modules/pdfjs-dist/legacy/web/pdf_viewer.css, node_modules/pdfjs-dist/web/pdf_viewer.css |
| `SelectedItemText` | 10 | node_modules/pdfjs-dist/legacy/web/pdf_viewer.css, node_modules/pdfjs-dist/web/pdf_viewer.css |
| `var(--tw-ring-inset,) 0 0 0 calc(2px + var(--tw-ring-offset-width)) var(--tw-ring-color,currentcolor)` | 9 | out/renderer/assets/styles-BBAJDbtu.css |
| `var(--clear-signature-button-color)` | 8 | node_modules/pdfjs-dist/legacy/web/pdf_viewer.css, node_modules/pdfjs-dist/web/pdf_viewer.css |
| `var(--button-primary-fg-color)` | 6 | node_modules/pdfjs-dist/legacy/web/pdf_viewer.css, node_modules/pdfjs-dist/web/pdf_viewer.css |
| `var(--button-secondary-bg-color)` | 6 | node_modules/pdfjs-dist/legacy/web/pdf_viewer.css, node_modules/pdfjs-dist/web/pdf_viewer.css |
| `var(--button-secondary-fg-color)` | 6 | node_modules/pdfjs-dist/legacy/web/pdf_viewer.css, node_modules/pdfjs-dist/web/pdf_viewer.css |
| `var(--dialog-bg-color)` | 6 | node_modules/pdfjs-dist/legacy/web/pdf_viewer.css, node_modules/pdfjs-dist/web/pdf_viewer.css |
| `url(images/comment-closeButton.svg)` | 4 | node_modules/pdfjs-dist/legacy/web/pdf_viewer.css, node_modules/pdfjs-dist/web/pdf_viewer.css |
| `url(images/messageBar_closingButton.svg)` | 4 | node_modules/pdfjs-dist/legacy/web/pdf_viewer.css, node_modules/pdfjs-dist/web/pdf_viewer.css |
| `var(--button-background-color)` | 4 | node_modules/pdfjs-dist/legacy/web/pdf_viewer.css, node_modules/pdfjs-dist/web/pdf_viewer.css |
| `var(--button-comment-color)` | 4 | node_modules/pdfjs-dist/legacy/web/pdf_viewer.css, node_modules/pdfjs-dist/web/pdf_viewer.css |
| `var(--button-primary-bg-color)` | 4 | node_modules/pdfjs-dist/legacy/web/pdf_viewer.css, node_modules/pdfjs-dist/web/pdf_viewer.css |
| `var(--button-signature-color)` | 4 | node_modules/pdfjs-dist/legacy/web/pdf_viewer.css, node_modules/pdfjs-dist/web/pdf_viewer.css |
| `var(--tw-ring-inset,) 0 0 0 calc(0px + var(--tw-ring-offset-width)) var(--tw-ring-color,currentcolor)` | 4 | out/renderer/assets/styles-BBAJDbtu.css |
| `var(--tw-ring-inset,) 0 0 0 calc(1px + var(--tw-ring-offset-width)) var(--tw-ring-color,currentcolor)` | 4 | out/renderer/assets/styles-BBAJDbtu.css |
| `var(--undo-button-fg-color)` | 4 | node_modules/pdfjs-dist/legacy/web/pdf_viewer.css, node_modules/pdfjs-dist/web/pdf_viewer.css |
| `2px solid var(--focus-ring-color)` | 2 | node_modules/pdfjs-dist/legacy/web/pdf_viewer.css, node_modules/pdfjs-dist/web/pdf_viewer.css |
| `light-dark(color-mix(in lab, var(--diffs-computed-diff-line-bg) var(--mix-selection-light), var(--diffs-selection-mix-target)),color-mix(in lab, var(--diffs-computed-diff-line-bg) ` | 2 | out/renderer/assets/styles-CcuRr74i.js |
| `url(images/comment-popup-editButton.svg)` | 2 | node_modules/pdfjs-dist/legacy/web/pdf_viewer.css, node_modules/pdfjs-dist/web/pdf_viewer.css |
| `url(images/toolbarButton-editorHighlight.svg)` | 2 | node_modules/pdfjs-dist/legacy/web/pdf_viewer.css, node_modules/pdfjs-dist/web/pdf_viewer.css |
| `url(images/toolbarButton-menuArrow.svg)` | 2 | node_modules/pdfjs-dist/legacy/web/pdf_viewer.css, node_modules/pdfjs-dist/web/pdf_viewer.css |
| `var(         --hcm-highlight-selected-filter       )` | 2 | node_modules/pdfjs-dist/legacy/web/pdf_viewer.css, node_modules/pdfjs-dist/web/pdf_viewer.css |
| `var(     --button-secondary-border-color   )` | 2 | node_modules/pdfjs-dist/legacy/web/pdf_viewer.css, node_modules/pdfjs-dist/web/pdf_viewer.css |
| `var(--button-background-color-active)` | 2 | node_modules/pdfjs-dist/legacy/web/pdf_viewer.css, node_modules/pdfjs-dist/web/pdf_viewer.css |
| `var(--button-background-color-hover)` | 2 | node_modules/pdfjs-dist/legacy/web/pdf_viewer.css, node_modules/pdfjs-dist/web/pdf_viewer.css |
| `var(--button-primary-active-bg-color)` | 2 | node_modules/pdfjs-dist/legacy/web/pdf_viewer.css, node_modules/pdfjs-dist/web/pdf_viewer.css |
| `var(--button-primary-border-color)` | 2 | node_modules/pdfjs-dist/legacy/web/pdf_viewer.css, node_modules/pdfjs-dist/web/pdf_viewer.css |
| `var(--button-primary-hover-bg-color)` | 2 | node_modules/pdfjs-dist/legacy/web/pdf_viewer.css, node_modules/pdfjs-dist/web/pdf_viewer.css |
| `var(--button-secondary-hover-bg-color)` | 2 | node_modules/pdfjs-dist/legacy/web/pdf_viewer.css, node_modules/pdfjs-dist/web/pdf_viewer.css |
| `var(--comment-button-active-bg)` | 2 | node_modules/pdfjs-dist/legacy/web/pdf_viewer.css, node_modules/pdfjs-dist/web/pdf_viewer.css |
| `var(--comment-button-hover-bg)` | 2 | node_modules/pdfjs-dist/legacy/web/pdf_viewer.css, node_modules/pdfjs-dist/web/pdf_viewer.css |
| `var(--comment-button-selected-bg)` | 2 | node_modules/pdfjs-dist/legacy/web/pdf_viewer.css, node_modules/pdfjs-dist/web/pdf_viewer.css |
| `var(--diffs-bg-selection-number-override,var(--diffs-selection-base))` | 2 | out/renderer/assets/styles-CcuRr74i.js |
| `var(--diffs-computed-selected-line-bg,inherit)` | 2 | out/renderer/assets/styles-CcuRr74i.js |
| `var(--tw-ring-inset,) 0 0 0 var(--tw-ring-offset-width) var(--tw-ring-offset-color)` | 2 | out/renderer/assets/styles-BBAJDbtu.css |
| `"ZCode Han JP", "ZCode Han SC", ui-sans-serif, system-ui, sans-serif, "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol", "Noto Color Emoji"` | 1 | out/renderer/assets/styles-BBAJDbtu.css |
| `16px] [--markdown-table-layout-right-inset:16px] max-md:[--markdown-table-layout-left-inset:8px] max-md:[--markdown-table-layout-right-inset:8px]`,y&&`!overflow-y-hidden`,t&&`min-w` | 1 | out/renderer/assets/styles-CcuRr74i.js |
| `calc(var(--font-size-tooltip) * 1.4285714286)` | 1 | out/plugin-sandbox/visualize.css |
| `light-dark(color-mix(in lab, var(--diffs-computed-selected-line-bg) 97%, var(--diffs-bg-hover-override,var(--diffs-mixer))),color-mix(in lab, var(--diffs-computed-selected-line-bg)` | 1 | out/renderer/assets/styles-CcuRr74i.js |
| `light-dark(color-mix(in lab, var(--diffs-selection-base) 65%, var(--diffs-mixer)),color-mix(in lab, var(--diffs-selection-base) 75%, var(--diffs-mixer)))` | 1 | out/renderer/assets/styles-CcuRr74i.js |
| `var(--color-background)]`],m===`list`&&[`flex w-full items-center gap-3 rounded-lg border p-3`,`hover:bg-accent/50`],g&&[`cursor-pointer hover:border-border-hover hover:text-accent` | 1 | out/renderer/assets/styles-CcuRr74i.js |
| `var(--color-popover)` | 1 | out/renderer/assets/styles-BBAJDbtu.css |
| `var(--color-popover-border)` | 1 | out/renderer/assets/styles-BBAJDbtu.css |
| `var(--diffs-bg-selection-override,var(--diffs-selection-base))` | 1 | out/renderer/assets/styles-CcuRr74i.js |
| `var(--gen-ui-input-border-focused, var(--ring))` | 1 | out/plugin-sandbox/visualize.css |
| `var(--gen-ui-selected, var(--muted))` | 1 | out/plugin-sandbox/visualize.css |
| `var(--shadow-composer-soft)` | 1 | out/renderer/assets/styles-BBAJDbtu.css |
| `var(--tracking-wf-label)` | 1 | out/renderer/assets/styles-BBAJDbtu.css |
| `var(--tw-prose-invert-kbd)` | 1 | out/renderer/assets/styles-BBAJDbtu.css |
| `var(--tw-prose-invert-kbd-shadows)` | 1 | out/renderer/assets/styles-BBAJDbtu.css |
| `var(--tw-ring-inset,) 0 0 0 calc(2px + var(--tw-ring-offset-width)) var(--tw-ring-color,currentcolor)!important` | 1 | out/renderer/assets/styles-BBAJDbtu.css |
| `var(--tw-ring-inset,) 0 0 0 calc(3px + var(--tw-ring-offset-width)) var(--tw-ring-color,currentcolor)` | 1 | out/renderer/assets/styles-BBAJDbtu.css |
| `var(--tw-ring-inset,) 0 0 0 calc(4px + var(--tw-ring-offset-width)) var(--tw-ring-color,currentcolor)` | 1 | out/renderer/assets/styles-BBAJDbtu.css |

## 附录 A：P1 全部 class token（1567 项）

> `P1命中` = 选择器块内 class token 次数；`O文件/O命中` = `out/` 全量文本中同名 token 的分布（词边界，含压缩 CSS 与 JS 字符串）；`来源路径` 为 O 中命中最多的 5 个文件。所有行至少含 P1 作为来源。

| class | P1命中 | O文件 | O命中 | 来源路径（O，最多 5） |
|---|---:|---:|---:|---|
| `katex` | 381 | 5 | 392 | out/renderer/assets/styles-BBAJDbtu.css×381, out/renderer/assets/katex-Ba_XwKQ9.js×4, out/renderer/assets/styles-CcuRr74i.js×4, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×2, out/renderer/assets/flowDiagram-DWJPFMVM-C9VHdESC.js×1 |
| `dark` | 276 | 129 | 842 | out/renderer/assets/styles-CcuRr74i.js×292, out/renderer/assets/styles-BBAJDbtu.css×280, out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js×47, out/renderer/assets/IntlProvider-Bn0ooiX2.js×35, out/renderer/assets/diffs.worker-CAavpt0L.js×14 |
| `group` | 187 | 174 | 2684 | out/renderer/assets/styles-CcuRr74i.js×443, out/host/index.js×441, out/renderer/assets/IntlProvider-Bn0ooiX2.js×368, out/renderer/assets/less-3kz_kZqj.js×193, out/renderer/assets/less-DMvell29.js×193 |
| `hover` | 138 | 38 | 1332 | out/renderer/assets/styles-CcuRr74i.js×691, out/renderer/assets/styles-BBAJDbtu.css×480, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×30, out/renderer/assets/chart-LsLLVFPz.js×27, out/plugin-sandbox/visualize.css×16 |
| `fontsize-ensurer` | 121 | 1 | 121 | out/renderer/assets/styles-BBAJDbtu.css×121 |
| `sizing` | 121 | 10 | 135 | out/renderer/assets/styles-BBAJDbtu.css×121, out/renderer/assets/katex-Ba_XwKQ9.js×6, out/renderer/assets/css-BnjeMrZN.js×1, out/renderer/assets/css-DYLIO3B8.js×1, out/renderer/assets/less-3kz_kZqj.js×1 |
| `data-` | 104 | 9 | 351 | out/renderer/assets/styles-CcuRr74i.js×208, out/renderer/assets/styles-BBAJDbtu.css×131, out/renderer/assets/pptxElementReference-BpYv9E0_.js×5, out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js×2, out/renderer/assets/chart-LsLLVFPz.js×1 |
| `sm` | 100 | 36 | 659 | out/renderer/assets/styles-CcuRr74i.js×435, out/renderer/assets/styles-BBAJDbtu.css×139, out/host/index.js×6, out/main/index.js×5, out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js×5 |
| `prose` | 95 | 8 | 102 | out/renderer/assets/styles-BBAJDbtu.css×95, out/extension-host/index.js×1, out/host/chunk-LKZBOKT2.js×1, out/main/chunk-2UP6ZT6J.js×1, out/renderer/assets/bundle-mjs-C4Qmtn7Y.js×1 |
| `platform-linux-desktop` | 73 | 3 | 88 | out/renderer/assets/styles-BBAJDbtu.css×74, out/renderer/assets/styles-CcuRr74i.js×13, out/renderer/assets/index-C_aBzxsu.js×1 |
| `focus-visible` | 70 | 15 | 696 | out/renderer/assets/styles-CcuRr74i.js×464, out/renderer/assets/styles-BBAJDbtu.css×197, out/plugin-sandbox/visualize.css×12, out/renderer/assets/pptxElementReference-BpYv9E0_.js×6, out/renderer/assets/button-CdMB8iWG.js×4 |
| `group-data-` | 63 | 2 | 126 | out/renderer/assets/styles-BBAJDbtu.css×67, out/renderer/assets/styles-CcuRr74i.js×59 |
| `platform-windows-desktop` | 61 | 3 | 73 | out/renderer/assets/styles-BBAJDbtu.css×61, out/renderer/assets/styles-CcuRr74i.js×11, out/renderer/assets/index-C_aBzxsu.js×1 |
| `after` | 60 | 81 | 852 | out/renderer/assets/styles-CcuRr74i.js×235, out/renderer/assets/styles-BBAJDbtu.css×180, out/renderer/assets/IntlProvider-Bn0ooiX2.js×115, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×43, out/host/index.js×39 |
| `md` | 58 | 52 | 637 | out/renderer/assets/styles-CcuRr74i.js×150, out/renderer/assets/IntlProvider-Bn0ooiX2.js×140, out/renderer/assets/styles-BBAJDbtu.css×60, out/main/index.js×58, out/host/index.js×42 |
| `max-h-` | 56 | 2 | 147 | out/renderer/assets/styles-CcuRr74i.js×86, out/renderer/assets/styles-BBAJDbtu.css×61 |
| `max-md` | 56 | 2 | 155 | out/renderer/assets/styles-CcuRr74i.js×99, out/renderer/assets/styles-BBAJDbtu.css×56 |
| `group-hover` | 55 | 3 | 137 | out/renderer/assets/styles-CcuRr74i.js×76, out/renderer/assets/styles-BBAJDbtu.css×59, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×2 |
| `prose-sm` | 55 | 2 | 56 | out/renderer/assets/styles-BBAJDbtu.css×55, out/renderer/assets/styles-CcuRr74i.js×1 |
| `w-` | 53 | 19 | 210 | out/renderer/assets/styles-CcuRr74i.js×97, out/renderer/assets/styles-BBAJDbtu.css×65, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×5, out/renderer/assets/chunk-U2HBQHQK-DKmHY0RG.js×5, out/renderer/assets/cytoscape.esm-BkOOBMON.js×5 |
| `platform-mac-desktop` | 50 | 3 | 58 | out/renderer/assets/styles-BBAJDbtu.css×50, out/renderer/assets/styles-CcuRr74i.js×7, out/renderer/assets/index-C_aBzxsu.js×1 |
| `text-` | 41 | 6 | 96 | out/renderer/assets/styles-BBAJDbtu.css×45, out/renderer/assets/styles-CcuRr74i.js×45, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×3, out/renderer/assets/less-3kz_kZqj.js×1, out/renderer/assets/less-DMvell29.js×1 |
| `before` | 39 | 68 | 702 | out/renderer/assets/styles-CcuRr74i.js×156, out/renderer/assets/IntlProvider-Bn0ooiX2.js×109, out/renderer/assets/styles-BBAJDbtu.css×97, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×47, out/host/index.js×44 |
| `bg-` | 39 | 4 | 106 | out/renderer/assets/styles-BBAJDbtu.css×51, out/renderer/assets/styles-CcuRr74i.js×50, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×4, out/renderer/assets/chart-LsLLVFPz.js×1 |
| `max-w-` | 37 | 4 | 145 | out/renderer/assets/styles-CcuRr74i.js×97, out/renderer/assets/styles-BBAJDbtu.css×44, out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×2, out/renderer/assets/pptxElementReference-BpYv9E0_.js×2 |
| `grid-cols-` | 36 | 4 | 142 | out/renderer/assets/styles-CcuRr74i.js×84, out/renderer/assets/styles-BBAJDbtu.css×56, out/renderer/assets/AppUsageModelUsagePieChart-DLzIxVrw.js×1, out/renderer/assets/pptxElementReference-BpYv9E0_.js×1 |
| `compact-web` | 35 | 2 | 83 | out/renderer/assets/styles-CcuRr74i.js×48, out/renderer/assets/styles-BBAJDbtu.css×35 |
| `h-` | 31 | 121 | 345 | out/renderer/assets/styles-CcuRr74i.js×62, out/renderer/assets/styles-BBAJDbtu.css×43, out/plugin-sandbox/vendor/d3-7.9.0.min.js×17, out/renderer/material-icons/rojo.svg×14, out/plugin-sandbox/vendor/lucide-1.17.0.js×11 |
| `has-` | 29 | 2 | 65 | out/renderer/assets/styles-CcuRr74i.js×34, out/renderer/assets/styles-BBAJDbtu.css×31 |
| `transition-` | 25 | 3 | 71 | out/renderer/assets/styles-CcuRr74i.js×44, out/renderer/assets/styles-BBAJDbtu.css×25, out/renderer/assets/pptxElementReference-BpYv9E0_.js×2 |
| `aria-` | 24 | 9 | 57 | out/renderer/assets/styles-CcuRr74i.js×25, out/renderer/assets/styles-BBAJDbtu.css×24, out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js×2, out/plugin-sandbox/vendor/lucide-1.17.0.js×1, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×1 |
| `aria-expanded` | 23 | 5 | 139 | out/renderer/assets/styles-CcuRr74i.js×79, out/renderer/assets/styles-BBAJDbtu.css×48, out/renderer/assets/button-CdMB8iWG.js×10, out/renderer/assets/chart-LsLLVFPz.js×1, out/renderer/assets/pptxElementReference-BpYv9E0_.js×1 |
| `size1` | 23 | 1 | 23 | out/renderer/assets/styles-BBAJDbtu.css×23 |
| `size2` | 23 | 1 | 23 | out/renderer/assets/styles-BBAJDbtu.css×23 |
| `size3` | 23 | 1 | 23 | out/renderer/assets/styles-BBAJDbtu.css×23 |
| `size4` | 23 | 1 | 23 | out/renderer/assets/styles-BBAJDbtu.css×23 |
| `theme-zai-dark` | 23 | 4 | 27 | out/renderer/assets/styles-BBAJDbtu.css×23, out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/index-C_aBzxsu.js×1, out/renderer/assets/resource-manager-CLImNXjF.js×1 |
| `reset-size1` | 22 | 1 | 22 | out/renderer/assets/styles-BBAJDbtu.css×22 |
| `reset-size10` | 22 | 1 | 22 | out/renderer/assets/styles-BBAJDbtu.css×22 |
| `reset-size11` | 22 | 1 | 22 | out/renderer/assets/styles-BBAJDbtu.css×22 |
| `reset-size2` | 22 | 1 | 22 | out/renderer/assets/styles-BBAJDbtu.css×22 |
| `reset-size3` | 22 | 1 | 22 | out/renderer/assets/styles-BBAJDbtu.css×22 |
| `reset-size4` | 22 | 1 | 22 | out/renderer/assets/styles-BBAJDbtu.css×22 |
| `reset-size5` | 22 | 1 | 22 | out/renderer/assets/styles-BBAJDbtu.css×22 |
| `reset-size6` | 22 | 1 | 22 | out/renderer/assets/styles-BBAJDbtu.css×22 |
| `reset-size7` | 22 | 1 | 22 | out/renderer/assets/styles-BBAJDbtu.css×22 |
| `reset-size8` | 22 | 1 | 22 | out/renderer/assets/styles-BBAJDbtu.css×22 |
| `reset-size9` | 22 | 1 | 22 | out/renderer/assets/styles-BBAJDbtu.css×22 |
| `size10` | 22 | 1 | 22 | out/renderer/assets/styles-BBAJDbtu.css×22 |
| `size11` | 22 | 1 | 22 | out/renderer/assets/styles-BBAJDbtu.css×22 |
| `size5` | 22 | 1 | 22 | out/renderer/assets/styles-BBAJDbtu.css×22 |
| `size6` | 22 | 1 | 22 | out/renderer/assets/styles-BBAJDbtu.css×22 |
| `size7` | 22 | 1 | 22 | out/renderer/assets/styles-BBAJDbtu.css×22 |
| `size8` | 22 | 1 | 22 | out/renderer/assets/styles-BBAJDbtu.css×22 |
| `size9` | 22 | 1 | 22 | out/renderer/assets/styles-BBAJDbtu.css×22 |
| `theme-zai-light` | 21 | 5 | 26 | out/renderer/assets/styles-BBAJDbtu.css×21, out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/index-C_aBzxsu.js×1, out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js×1, out/renderer/assets/resource-manager-CLImNXjF.js×1 |
| `bg-black` | 20 | 3 | 40 | out/renderer/assets/styles-BBAJDbtu.css×26, out/renderer/assets/styles-CcuRr74i.js×13, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×1 |
| `wf-face` | 20 | 2 | 21 | out/renderer/assets/styles-BBAJDbtu.css×20, out/renderer/assets/styles-CcuRr74i.js×1 |
| `xterm` | 20 | 2 | 27 | out/renderer/assets/styles-BBAJDbtu.css×20, out/renderer/assets/styles-CcuRr74i.js×7 |
| `lg` | 19 | 31 | 407 | out/renderer/assets/styles-CcuRr74i.js×285, out/renderer/assets/styles-BBAJDbtu.css×30, out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js×12, out/host/index.js×9, out/renderer/assets/media-preview-GPGA9dEi.js×7 |
| `bg-background` | 17 | 10 | 259 | out/renderer/assets/styles-CcuRr74i.js×203, out/renderer/assets/styles-BBAJDbtu.css×30, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×15, out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×2, out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js×2 |
| `wf-pill-open` | 17 | 2 | 20 | out/renderer/assets/styles-BBAJDbtu.css×17, out/renderer/assets/styles-CcuRr74i.js×3 |
| `data-active` | 16 | 3 | 113 | out/renderer/assets/styles-BBAJDbtu.css×72, out/renderer/assets/styles-CcuRr74i.js×35, out/renderer/assets/usageStatsUiParts-DUom07mj.js×6 |
| `data-closed` | 16 | 3 | 72 | out/renderer/assets/styles-CcuRr74i.js×37, out/renderer/assets/styles-BBAJDbtu.css×32, out/renderer/assets/pptxElementReference-BpYv9E0_.js×3 |
| `disabled` | 16 | 59 | 1654 | out/renderer/assets/styles-CcuRr74i.js×1067, out/renderer/assets/IntlProvider-Bn0ooiX2.js×113, out/renderer/assets/styles-BBAJDbtu.css×39, out/host/index.js×35, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×32 |
| `bg-surface` | 15 | 7 | 250 | out/renderer/assets/styles-CcuRr74i.js×221, out/renderer/assets/styles-BBAJDbtu.css×22, out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×3, out/renderer/assets/AppUsageDailyModelTrendChart-LkxD38Hi.js×1, out/renderer/assets/AppUsageModelUsagePieChart-DLzIxVrw.js×1 |
| `group-focus-visible` | 14 | 2 | 28 | out/renderer/assets/styles-BBAJDbtu.css×14, out/renderer/assets/styles-CcuRr74i.js×14 |
| `max-sm` | 14 | 4 | 48 | out/renderer/assets/styles-CcuRr74i.js×28, out/renderer/assets/styles-BBAJDbtu.css×18, out/renderer/assets/previewPaneOfficeDocxContent-BdrP7BMq.js×1, out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js×1 |
| `max-lg` | 13 | 2 | 35 | out/renderer/assets/styles-CcuRr74i.js×22, out/renderer/assets/styles-BBAJDbtu.css×13 |
| `rounded-` | 13 | 3 | 64 | out/renderer/assets/styles-CcuRr74i.js×48, out/renderer/assets/styles-BBAJDbtu.css×15, out/renderer/assets/chart-LsLLVFPz.js×1 |
| `data-disabled` | 12 | 2 | 76 | out/renderer/assets/styles-CcuRr74i.js×42, out/renderer/assets/styles-BBAJDbtu.css×34 |
| `data-open` | 12 | 3 | 62 | out/renderer/assets/styles-CcuRr74i.js×35, out/renderer/assets/styles-BBAJDbtu.css×24, out/renderer/assets/pptxElementReference-BpYv9E0_.js×3 |
| `has-data-` | 12 | 3 | 30 | out/renderer/assets/styles-BBAJDbtu.css×12, out/renderer/assets/styles-CcuRr74i.js×10, out/renderer/assets/button-CdMB8iWG.js×8 |
| `is-user` | 12 | 1 | 12 | out/renderer/assets/styles-BBAJDbtu.css×12 |
| `bg-foreground` | 11 | 2 | 33 | out/renderer/assets/styles-BBAJDbtu.css×19, out/renderer/assets/styles-CcuRr74i.js×14 |
| `border-` | 11 | 4 | 45 | out/renderer/assets/styles-CcuRr74i.js×30, out/renderer/assets/styles-BBAJDbtu.css×12, out/renderer/assets/chart-LsLLVFPz.js×2, out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js×1 |
| `border-destructive` | 11 | 4 | 74 | out/renderer/assets/styles-CcuRr74i.js×48, out/renderer/assets/styles-BBAJDbtu.css×20, out/renderer/assets/button-CdMB8iWG.js×3, out/renderer/assets/pptxElementReference-BpYv9E0_.js×3 |
| `file` | 11 | 132 | 2161 | out/renderer/assets/IntlProvider-Bn0ooiX2.js×532, out/renderer/assets/styles-CcuRr74i.js×336, out/host/index.js×148, out/main/chunk-2UP6ZT6J.js×113, out/scheduler/index.js×105 |
| `group-focus-within` | 11 | 2 | 30 | out/renderer/assets/styles-CcuRr74i.js×18, out/renderer/assets/styles-BBAJDbtu.css×12 |
| `text-foreground` | 11 | 17 | 1089 | out/renderer/assets/styles-CcuRr74i.js×977, out/renderer/assets/styles-BBAJDbtu.css×57, out/renderer/assets/pptxElementReference-BpYv9E0_.js×14, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×13, out/renderer/assets/button-CdMB8iWG.js×8 |
| `text-white` | 11 | 2 | 25 | out/renderer/assets/styles-BBAJDbtu.css×13, out/renderer/assets/styles-CcuRr74i.js×12 |
| `data-vertical` | 10 | 2 | 18 | out/renderer/assets/styles-BBAJDbtu.css×10, out/renderer/assets/styles-CcuRr74i.js×8 |
| `focus` | 10 | 33 | 481 | out/renderer/assets/styles-CcuRr74i.js×302, out/renderer/assets/pdf-viewer-DkErNiY0.js×44, out/renderer/assets/styles-BBAJDbtu.css×27, out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js×24, out/main/index.js×19 |
| `focus-within` | 10 | 8 | 67 | out/renderer/assets/styles-BBAJDbtu.css×38, out/renderer/assets/styles-CcuRr74i.js×23, out/renderer/assets/css-BnjeMrZN.js×1, out/renderer/assets/css-DYLIO3B8.js×1, out/renderer/assets/imba-DP_vYhVi.js×1 |
| `highspeed-composer-surface` | 10 | 2 | 11 | out/renderer/assets/styles-BBAJDbtu.css×10, out/renderer/assets/styles-CcuRr74i.js×1 |
| `leading-` | 10 | 2 | 27 | out/renderer/assets/styles-CcuRr74i.js×17, out/renderer/assets/styles-BBAJDbtu.css×10 |
| `min-w-` | 10 | 3 | 30 | out/renderer/assets/styles-CcuRr74i.js×14, out/renderer/assets/styles-BBAJDbtu.css×13, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×3 |
| `bg-destructive` | 9 | 4 | 79 | out/renderer/assets/styles-CcuRr74i.js×53, out/renderer/assets/styles-BBAJDbtu.css×22, out/renderer/assets/button-CdMB8iWG.js×3, out/renderer/assets/pptxElementReference-BpYv9E0_.js×1 |
| `bg-primary` | 9 | 5 | 79 | out/renderer/assets/styles-CcuRr74i.js×45, out/renderer/assets/styles-BBAJDbtu.css×25, out/renderer/assets/pptxElementReference-BpYv9E0_.js×5, out/renderer/assets/button-CdMB8iWG.js×2, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×2 |
| `border-primary` | 9 | 3 | 53 | out/renderer/assets/styles-CcuRr74i.js×30, out/renderer/assets/styles-BBAJDbtu.css×21, out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×2 |
| `border-warning` | 9 | 3 | 40 | out/renderer/assets/styles-CcuRr74i.js×28, out/renderer/assets/styles-BBAJDbtu.css×11, out/renderer/assets/button-CdMB8iWG.js×1 |
| `min-h-` | 9 | 3 | 24 | out/renderer/assets/styles-CcuRr74i.js×13, out/renderer/assets/styles-BBAJDbtu.css×10, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×1 |
| `supports-` | 9 | 3 | 22 | out/renderer/assets/styles-BBAJDbtu.css×11, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×6, out/renderer/assets/styles-CcuRr74i.js×5 |
| `wf-mark` | 9 | 2 | 16 | out/renderer/assets/styles-BBAJDbtu.css×11, out/renderer/assets/styles-CcuRr74i.js×5 |
| `wf-tile-open` | 9 | 2 | 11 | out/renderer/assets/styles-BBAJDbtu.css×9, out/renderer/assets/styles-CcuRr74i.js×2 |
| `z-` | 9 | 3 | 34 | out/renderer/assets/styles-CcuRr74i.js×20, out/renderer/assets/styles-BBAJDbtu.css×9, out/renderer/assets/pptxElementReference-BpYv9E0_.js×5 |
| `group-data-vertical` | 8 | 2 | 16 | out/renderer/assets/styles-BBAJDbtu.css×8, out/renderer/assets/styles-CcuRr74i.js×8 |
| `highspeed-share-dialog__url` | 8 | 2 | 9 | out/renderer/assets/styles-BBAJDbtu.css×8, out/renderer/assets/styles-CcuRr74i.js×1 |
| `left-` | 8 | 4 | 20 | out/renderer/assets/styles-CcuRr74i.js×10, out/renderer/assets/styles-BBAJDbtu.css×8, out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js×1, out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js×1 |
| `marker` | 8 | 46 | 479 | out/renderer/assets/chunk-ENJZ2VHE-BQIjkIxu.js×103, out/host/index.js×62, out/renderer/assets/styles-CcuRr74i.js×56, out/scheduler/index.js×37, out/main/chunk-TQ7RO2B7.js×36 |
| `motion-reduce` | 8 | 4 | 76 | out/renderer/assets/styles-CcuRr74i.js×65, out/renderer/assets/styles-BBAJDbtu.css×8, out/renderer/assets/pptxElementReference-BpYv9E0_.js×2, out/renderer/assets/parts-72Evqkv6.js×1 |
| `wf-lamp` | 8 | 2 | 14 | out/renderer/assets/styles-BBAJDbtu.css×8, out/renderer/assets/styles-CcuRr74i.js×6 |
| `wf-line-open` | 8 | 2 | 10 | out/renderer/assets/styles-BBAJDbtu.css×8, out/renderer/assets/styles-CcuRr74i.js×2 |
| `wf-pill-go` | 8 | 2 | 16 | out/renderer/assets/styles-BBAJDbtu.css×8, out/renderer/assets/styles-CcuRr74i.js×8 |
| `aria-invalid` | 7 | 5 | 87 | out/renderer/assets/styles-CcuRr74i.js×39, out/renderer/assets/styles-BBAJDbtu.css×34, out/renderer/assets/pptxElementReference-BpYv9E0_.js×8, out/renderer/assets/button-CdMB8iWG.js×5, out/renderer/assets/chart-LsLLVFPz.js×1 |
| `bg-success` | 7 | 2 | 70 | out/renderer/assets/styles-CcuRr74i.js×51, out/renderer/assets/styles-BBAJDbtu.css×19 |
| `bg-warning` | 7 | 3 | 53 | out/renderer/assets/styles-CcuRr74i.js×38, out/renderer/assets/styles-BBAJDbtu.css×12, out/renderer/assets/button-CdMB8iWG.js×3 |
| `border-b` | 7 | 5 | 106 | out/renderer/assets/styles-CcuRr74i.js×92, out/renderer/assets/styles-BBAJDbtu.css×10, out/renderer/assets/bundle-mjs-C4Qmtn7Y.js×2, out/renderer/assets/AppUsageModelUsagePieChart-DLzIxVrw.js×1, out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js×1 |
| `border-border` | 7 | 13 | 592 | out/renderer/assets/styles-CcuRr74i.js×543, out/renderer/assets/styles-BBAJDbtu.css×20, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×15, out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×3, out/renderer/assets/pptxElementReference-BpYv9E0_.js×3 |
| `border-t` | 7 | 6 | 102 | out/renderer/assets/styles-CcuRr74i.js×87, out/renderer/assets/styles-BBAJDbtu.css×10, out/renderer/assets/bundle-mjs-C4Qmtn7Y.js×2, out/renderer/assets/CodingPlanUsageBarChart-C5YIM3jq.js×1, out/renderer/assets/pdf-viewer-DkErNiY0.js×1 |
| `composer-thought-slider-fill` | 7 | 2 | 8 | out/renderer/assets/styles-BBAJDbtu.css×7, out/renderer/assets/styles-CcuRr74i.js×1 |
| `data-horizontal` | 7 | 2 | 13 | out/renderer/assets/styles-BBAJDbtu.css×7, out/renderer/assets/styles-CcuRr74i.js×6 |
| `grid-rows-` | 7 | 2 | 25 | out/renderer/assets/styles-CcuRr74i.js×16, out/renderer/assets/styles-BBAJDbtu.css×9 |
| `group-` | 7 | 5 | 12 | out/renderer/assets/styles-BBAJDbtu.css×7, out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/architectureDiagram-Q4EWVU46-2OnQGAF4.js×1, out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js×1, out/renderer/assets/xlsx-worker-DJiDdvsD.js×1 |
| `inner` | 7 | 61 | 128 | out/host/chunk-SL5IL2MO.js×16, out/renderer/assets/styles-BBAJDbtu.css×7, out/renderer/assets/katex-Ba_XwKQ9.js×6, out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js×6, out/plugin-sandbox/gen-ui.js×4 |
| `top-` | 7 | 3 | 27 | out/renderer/assets/styles-CcuRr74i.js×15, out/renderer/assets/styles-BBAJDbtu.css×9, out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js×3 |
| `tracking-` | 7 | 2 | 29 | out/renderer/assets/styles-CcuRr74i.js×22, out/renderer/assets/styles-BBAJDbtu.css×7 |
| `wf-sb` | 7 | 2 | 8 | out/renderer/assets/styles-BBAJDbtu.css×7, out/renderer/assets/styles-CcuRr74i.js×1 |
| `border-amber-500` | 6 | 2 | 9 | out/renderer/assets/styles-BBAJDbtu.css×6, out/renderer/assets/styles-CcuRr74i.js×3 |
| `container` | 6 | 42 | 566 | out/renderer/assets/pdf-viewer-DkErNiY0.js×104, out/renderer/assets/styles-CcuRr74i.js×93, out/renderer/assets/styles-BBAJDbtu.css×77, out/renderer/assets/chunk-K5T4RW27-Dn_3XEkf.js×56, out/renderer/assets/IntlProvider-Bn0ooiX2.js×48 |
| `delimsizing` | 6 | 2 | 10 | out/renderer/assets/styles-BBAJDbtu.css×6, out/renderer/assets/katex-Ba_XwKQ9.js×4 |
| `katex-display` | 6 | 3 | 8 | out/renderer/assets/styles-BBAJDbtu.css×6, out/renderer/assets/katex-Ba_XwKQ9.js×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `last` | 6 | 74 | 195 | out/renderer/assets/styles-CcuRr74i.js×31, out/renderer/assets/IntlProvider-Bn0ooiX2.js×13, out/renderer/assets/styles-BBAJDbtu.css×11, out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js×10, out/renderer/assets/cytoscape.esm-BkOOBMON.js×6 |
| `origin-` | 6 | 5 | 16 | out/renderer/assets/styles-CcuRr74i.js×7, out/renderer/assets/styles-BBAJDbtu.css×6, out/renderer/assets/html-DnwLRcqB.js×1, out/renderer/assets/html-six7ggSM.js×1, out/renderer/assets/pptxElementReference-BpYv9E0_.js×1 |
| `placeholder` | 6 | 161 | 1002 | out/renderer/assets/IntlProvider-Bn0ooiX2.js×417, out/renderer/assets/styles-CcuRr74i.js×192, out/main/index.js×26, out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js×16, out/renderer/assets/styles-BBAJDbtu.css×15 |
| `recharts-sector` | 6 | 2 | 9 | out/renderer/assets/styles-BBAJDbtu.css×6, out/renderer/assets/chart-LsLLVFPz.js×3 |
| `summary-hover-text` | 6 | 2 | 12 | out/renderer/assets/styles-BBAJDbtu.css×6, out/renderer/assets/styles-CcuRr74i.js×6 |
| `vlist-t` | 6 | 2 | 7 | out/renderer/assets/styles-BBAJDbtu.css×6, out/renderer/assets/katex-Ba_XwKQ9.js×1 |
| `wf-pill-avatar` | 6 | 1 | 6 | out/renderer/assets/styles-BBAJDbtu.css×6 |
| `wf-pill-tile` | 6 | 1 | 6 | out/renderer/assets/styles-BBAJDbtu.css×6 |
| `wf-spine-march` | 6 | 2 | 7 | out/renderer/assets/styles-BBAJDbtu.css×6, out/renderer/assets/styles-CcuRr74i.js×1 |
| `wf-station-open` | 6 | 2 | 8 | out/renderer/assets/styles-BBAJDbtu.css×6, out/renderer/assets/styles-CcuRr74i.js×2 |
| `wf-tile` | 6 | 2 | 8 | out/renderer/assets/styles-BBAJDbtu.css×6, out/renderer/assets/styles-CcuRr74i.js×2 |
| `xterm-overline` | 6 | 2 | 7 | out/renderer/assets/styles-BBAJDbtu.css×6, out/renderer/assets/styles-CcuRr74i.js×1 |
| `bg-accent` | 5 | 3 | 27 | out/renderer/assets/styles-CcuRr74i.js×13, out/renderer/assets/styles-BBAJDbtu.css×12, out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×2 |
| `bg-amber-500` | 5 | 2 | 7 | out/renderer/assets/styles-BBAJDbtu.css×5, out/renderer/assets/styles-CcuRr74i.js×2 |
| `bg-background-alt` | 5 | 2 | 21 | out/renderer/assets/styles-CcuRr74i.js×14, out/renderer/assets/styles-BBAJDbtu.css×7 |
| `bg-input` | 5 | 6 | 105 | out/renderer/assets/styles-CcuRr74i.js×77, out/renderer/assets/styles-BBAJDbtu.css×22, out/renderer/assets/button-CdMB8iWG.js×2, out/renderer/assets/pptxElementReference-BpYv9E0_.js×2, out/renderer/assets/pdf-viewer-DkErNiY0.js×1 |
| `bg-popover` | 5 | 3 | 53 | out/renderer/assets/styles-CcuRr74i.js×47, out/renderer/assets/styles-BBAJDbtu.css×5, out/renderer/assets/pptxElementReference-BpYv9E0_.js×1 |
| `bg-white` | 5 | 2 | 46 | out/renderer/assets/styles-CcuRr74i.js×29, out/renderer/assets/styles-BBAJDbtu.css×17 |
| `border-success` | 5 | 2 | 19 | out/renderer/assets/styles-CcuRr74i.js×10, out/renderer/assets/styles-BBAJDbtu.css×9 |
| `clap` | 5 | 2 | 7 | out/renderer/assets/styles-BBAJDbtu.css×5, out/renderer/assets/katex-Ba_XwKQ9.js×2 |
| `composer-status-popover` | 5 | 2 | 6 | out/renderer/assets/styles-BBAJDbtu.css×5, out/renderer/assets/styles-CcuRr74i.js×1 |
| `composer-thought-range` | 5 | 2 | 6 | out/renderer/assets/styles-BBAJDbtu.css×5, out/renderer/assets/styles-CcuRr74i.js×1 |
| `group-data-horizontal` | 5 | 3 | 11 | out/renderer/assets/styles-BBAJDbtu.css×5, out/renderer/assets/styles-CcuRr74i.js×5, out/renderer/assets/usageStatsUiParts-DUom07mj.js×1 |
| `group-has-data-` | 5 | 2 | 6 | out/renderer/assets/styles-BBAJDbtu.css×5, out/renderer/assets/styles-CcuRr74i.js×1 |
| `highspeed-model-trigger-label-sweep` | 5 | 2 | 6 | out/renderer/assets/styles-BBAJDbtu.css×5, out/renderer/assets/styles-CcuRr74i.js×1 |
| `highspeed-share-dialog__download` | 5 | 2 | 6 | out/renderer/assets/styles-BBAJDbtu.css×5, out/renderer/assets/styles-CcuRr74i.js×1 |
| `mtable` | 5 | 8 | 18 | out/renderer/assets/styles-BBAJDbtu.css×5, out/renderer/assets/katex-Ba_XwKQ9.js×4, out/renderer/assets/html-DnwLRcqB.js×2, out/renderer/assets/html-six7ggSM.js×2, out/renderer/assets/previewPaneOfficeDocxContent-BdrP7BMq.js×2 |
| `shadow-` | 5 | 2 | 15 | out/renderer/assets/styles-CcuRr74i.js×8, out/renderer/assets/styles-BBAJDbtu.css×7 |
| `size-` | 5 | 5 | 58 | out/renderer/assets/styles-CcuRr74i.js×25, out/renderer/assets/styles-BBAJDbtu.css×19, out/renderer/assets/button-CdMB8iWG.js×10, out/renderer/assets/cytoscape.esm-BkOOBMON.js×2, out/renderer/assets/identity-Ct1U40Ah.js×2 |
| `text-destructive` | 5 | 9 | 233 | out/renderer/assets/styles-CcuRr74i.js×206, out/renderer/assets/styles-BBAJDbtu.css×18, out/renderer/assets/pdf-viewer-DkErNiY0.js×2, out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js×2, out/plugin-sandbox/visualize.css×1 |
| `text-destructive-foreground` | 5 | 3 | 28 | out/renderer/assets/styles-BBAJDbtu.css×14, out/renderer/assets/styles-CcuRr74i.js×12, out/renderer/assets/button-CdMB8iWG.js×2 |
| `text-git-added` | 5 | 2 | 7 | out/renderer/assets/styles-BBAJDbtu.css×5, out/renderer/assets/styles-CcuRr74i.js×2 |
| `text-git-deleted` | 5 | 2 | 7 | out/renderer/assets/styles-BBAJDbtu.css×5, out/renderer/assets/styles-CcuRr74i.js×2 |
| `text-git-modified` | 5 | 2 | 7 | out/renderer/assets/styles-BBAJDbtu.css×5, out/renderer/assets/styles-CcuRr74i.js×2 |
| `text-git-renamed` | 5 | 2 | 8 | out/renderer/assets/styles-BBAJDbtu.css×5, out/renderer/assets/styles-CcuRr74i.js×3 |
| `text-git-untracked` | 5 | 2 | 7 | out/renderer/assets/styles-BBAJDbtu.css×5, out/renderer/assets/styles-CcuRr74i.js×2 |
| `text-interaction-confirmation-foreground` | 5 | 2 | 13 | out/renderer/assets/styles-BBAJDbtu.css×7, out/renderer/assets/styles-CcuRr74i.js×6 |
| `text-popover-foreground` | 5 | 3 | 14 | out/renderer/assets/styles-CcuRr74i.js×8, out/renderer/assets/styles-BBAJDbtu.css×5, out/renderer/assets/pptxElementReference-BpYv9E0_.js×1 |
| `text-primary-foreground` | 5 | 5 | 40 | out/renderer/assets/styles-CcuRr74i.js×30, out/renderer/assets/styles-BBAJDbtu.css×7, out/renderer/assets/button-CdMB8iWG.js×1, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×1, out/renderer/assets/pptxElementReference-BpYv9E0_.js×1 |
| `text-tooltip-foreground` | 5 | 2 | 11 | out/renderer/assets/styles-CcuRr74i.js×6, out/renderer/assets/styles-BBAJDbtu.css×5 |
| `wf-tile-frame` | 5 | 2 | 7 | out/renderer/assets/styles-BBAJDbtu.css×5, out/renderer/assets/styles-CcuRr74i.js×2 |
| `zcode-reaction-burst` | 5 | 2 | 7 | out/renderer/assets/styles-BBAJDbtu.css×5, out/renderer/assets/styles-CcuRr74i.js×2 |
| `zcode-update-charge-progress` | 5 | 2 | 6 | out/renderer/assets/styles-BBAJDbtu.css×5, out/renderer/assets/styles-CcuRr74i.js×1 |
| `active` | 4 | 47 | 922 | out/renderer/assets/styles-CcuRr74i.js×315, out/main/index.js×97, out/renderer/assets/IntlProvider-Bn0ooiX2.js×96, out/host/index.js×75, out/renderer/assets/chart-LsLLVFPz.js×52 |
| `aspect-` | 4 | 2 | 12 | out/renderer/assets/styles-CcuRr74i.js×7, out/renderer/assets/styles-BBAJDbtu.css×5 |
| `border-emerald-500` | 4 | 2 | 5 | out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/styles-CcuRr74i.js×1 |
| `border-foreground` | 4 | 2 | 11 | out/renderer/assets/styles-BBAJDbtu.css×6, out/renderer/assets/styles-CcuRr74i.js×5 |
| `border-rose-500` | 4 | 2 | 5 | out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/styles-CcuRr74i.js×1 |
| `composer-thought-slider-stop` | 4 | 2 | 5 | out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/styles-CcuRr74i.js×1 |
| `data-selected` | 4 | 2 | 26 | out/renderer/assets/styles-CcuRr74i.js×16, out/renderer/assets/styles-BBAJDbtu.css×10 |
| `data-unchecked` | 4 | 2 | 19 | out/renderer/assets/styles-BBAJDbtu.css×16, out/renderer/assets/styles-CcuRr74i.js×3 |
| `enabled` | 4 | 50 | 1320 | out/renderer/assets/styles-CcuRr74i.js×454, out/host/index.js×289, out/renderer/assets/IntlProvider-Bn0ooiX2.js×176, out/main/index.js×75, out/scheduler/index.js×71 |
| `first` | 4 | 83 | 318 | out/renderer/assets/styles-CcuRr74i.js×72, out/renderer/assets/IntlProvider-Bn0ooiX2.js×58, out/host/index.js×17, out/renderer/assets/chunk-K5T4RW27-Dn_3XEkf.js×12, out/main/index.js×8 |
| `group-has-` | 4 | 2 | 8 | out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/styles-CcuRr74i.js×4 |
| `highspeed-composer-background` | 4 | 2 | 6 | out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/styles-CcuRr74i.js×2 |
| `highspeed-particle-layer` | 4 | 2 | 5 | out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/styles-CcuRr74i.js×1 |
| `katex-html` | 4 | 2 | 5 | out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/katex-Ba_XwKQ9.js×1 |
| `llap` | 4 | 2 | 6 | out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/katex-Ba_XwKQ9.js×2 |
| `onboarding-logo-sweep` | 4 | 2 | 5 | out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/styles-CcuRr74i.js×1 |
| `pl-` | 4 | 2 | 13 | out/renderer/assets/styles-CcuRr74i.js×9, out/renderer/assets/styles-BBAJDbtu.css×4 |
| `recharts-layer` | 4 | 2 | 6 | out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/chart-LsLLVFPz.js×2 |
| `recharts-surface` | 4 | 2 | 6 | out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/chart-LsLLVFPz.js×2 |
| `rlap` | 4 | 2 | 7 | out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/katex-Ba_XwKQ9.js×3 |
| `top-1` | 4 | 3 | 51 | out/renderer/assets/styles-CcuRr74i.js×44, out/renderer/assets/styles-BBAJDbtu.css×5, out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js×2 |
| `vlist` | 4 | 4 | 8 | out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/katex-Ba_XwKQ9.js×2, out/renderer/assets/emacs-lisp-CQEEJiO9.js×1, out/renderer/assets/emacs-lisp-CgmsMEFD.js×1 |
| `w-1` | 4 | 5 | 27 | out/renderer/assets/styles-CcuRr74i.js×18, out/renderer/assets/styles-BBAJDbtu.css×6, out/main/index.js×1, out/renderer/assets/chart-LsLLVFPz.js×1, out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js×1 |
| `wf-face-bounce` | 4 | 2 | 5 | out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/styles-CcuRr74i.js×1 |
| `wf-face-closed` | 4 | 2 | 5 | out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/styles-CcuRr74i.js×1 |
| `wf-face-lids` | 4 | 2 | 5 | out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/styles-CcuRr74i.js×1 |
| `wf-fill-frame` | 4 | 2 | 6 | out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/styles-CcuRr74i.js×2 |
| `wf-ledge-lamp` | 4 | 2 | 5 | out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/styles-CcuRr74i.js×1 |
| `wf-line-icon` | 4 | 2 | 5 | out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/styles-CcuRr74i.js×1 |
| `wf-pill-name` | 4 | 2 | 9 | out/renderer/assets/styles-CcuRr74i.js×5, out/renderer/assets/styles-BBAJDbtu.css×4 |
| `wf-tile-hit` | 4 | 2 | 6 | out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/styles-CcuRr74i.js×2 |
| `window-maximized` | 4 | 2 | 6 | out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/styles-CcuRr74i.js×2 |
| `xterm-screen` | 4 | 2 | 5 | out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/styles-CcuRr74i.js×1 |
| `accent` | 3 | 14 | 31 | out/renderer/assets/katex-Ba_XwKQ9.js×13, out/plugin-sandbox/visualize.css×3, out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/bundle-mjs-C4Qmtn7Y.js×2, out/renderer/assets/chunk-ICPOFSXX-g6yFoWUH.js×1 |
| `animated-gradient-text` | 3 | 2 | 13 | out/renderer/assets/styles-CcuRr74i.js×10, out/renderer/assets/styles-BBAJDbtu.css×3 |
| `bg-border` | 3 | 4 | 63 | out/renderer/assets/styles-CcuRr74i.js×55, out/renderer/assets/styles-BBAJDbtu.css×5, out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×2, out/renderer/assets/pdf-viewer-DkErNiY0.js×1 |
| `bg-card` | 3 | 2 | 115 | out/renderer/assets/styles-CcuRr74i.js×111, out/renderer/assets/styles-BBAJDbtu.css×4 |
| `bg-current` | 3 | 2 | 7 | out/renderer/assets/styles-CcuRr74i.js×4, out/renderer/assets/styles-BBAJDbtu.css×3 |
| `bg-cyan-300` | 3 | 2 | 4 | out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/styles-CcuRr74i.js×1 |
| `bg-emerald-500` | 3 | 2 | 7 | out/renderer/assets/styles-CcuRr74i.js×4, out/renderer/assets/styles-BBAJDbtu.css×3 |
| `bg-foreground-subtlest` | 3 | 2 | 20 | out/renderer/assets/styles-CcuRr74i.js×15, out/renderer/assets/styles-BBAJDbtu.css×5 |
| `bg-hover` | 3 | 5 | 163 | out/renderer/assets/styles-CcuRr74i.js×140, out/renderer/assets/styles-BBAJDbtu.css×17, out/renderer/assets/pptxElementReference-BpYv9E0_.js×3, out/renderer/assets/button-CdMB8iWG.js×2, out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js×1 |
| `bg-icon-blue` | 3 | 2 | 10 | out/renderer/assets/styles-CcuRr74i.js×7, out/renderer/assets/styles-BBAJDbtu.css×3 |
| `bg-red-500` | 3 | 2 | 4 | out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/styles-CcuRr74i.js×1 |
| `bg-sidebar` | 3 | 3 | 16 | out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×7, out/renderer/assets/styles-BBAJDbtu.css×6, out/renderer/assets/styles-CcuRr74i.js×3 |
| `bg-sky-500` | 3 | 2 | 5 | out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/styles-CcuRr74i.js×2 |
| `bg-tag` | 3 | 2 | 29 | out/renderer/assets/styles-CcuRr74i.js×26, out/renderer/assets/styles-BBAJDbtu.css×3 |
| `bg-toast` | 3 | 3 | 5 | out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/pptxElementReference-BpYv9E0_.js×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `bg-violet-500` | 3 | 2 | 4 | out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/styles-CcuRr74i.js×1 |
| `browser-use-viewport` | 3 | 2 | 4 | out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/styles-CcuRr74i.js×1 |
| `cloud-content-dialog` | 3 | 2 | 5 | out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/styles-CcuRr74i.js×2 |
| `composer-thought-slider` | 3 | 2 | 5 | out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/styles-CcuRr74i.js×2 |
| `divide-border` | 3 | 3 | 17 | out/renderer/assets/styles-CcuRr74i.js×11, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×3, out/renderer/assets/styles-BBAJDbtu.css×3 |
| `fix` | 3 | 20 | 43 | out/renderer/assets/IntlProvider-Bn0ooiX2.js×4, out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/swift-C3a4bx3e.js×3, out/renderer/assets/swift-Cqz17KYo.js×3 |
| `flex-` | 3 | 3 | 9 | out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/pptxElementReference-BpYv9E0_.js×2 |
| `gap-` | 3 | 2 | 8 | out/renderer/assets/styles-CcuRr74i.js×5, out/renderer/assets/styles-BBAJDbtu.css×3 |
| `group-open` | 3 | 2 | 7 | out/renderer/assets/styles-CcuRr74i.js×4, out/renderer/assets/styles-BBAJDbtu.css×3 |
| `highspeed-diffusion-canvas` | 3 | 2 | 5 | out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/styles-CcuRr74i.js×2 |
| `highspeed-inline-countdown` | 3 | 2 | 4 | out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/styles-CcuRr74i.js×1 |
| `highspeed-share-dialog__chart-marker` | 3 | 2 | 4 | out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/styles-CcuRr74i.js×1 |
| `highspeed-share-dialog__close` | 3 | 2 | 4 | out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/styles-CcuRr74i.js×1 |
| `highspeed-share-dialog__metric` | 3 | 2 | 4 | out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/styles-CcuRr74i.js×1 |
| `highspeed-share-dialog__stats` | 3 | 2 | 4 | out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/styles-CcuRr74i.js×1 |
| `highspeed-share-dialog__stats-label` | 3 | 2 | 4 | out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/styles-CcuRr74i.js×1 |
| `left-1` | 3 | 3 | 33 | out/renderer/assets/styles-CcuRr74i.js×24, out/renderer/assets/styles-BBAJDbtu.css×7, out/renderer/assets/pptxElementReference-BpYv9E0_.js×2 |
| `lucide` | 3 | 6 | 23 | out/plugin-sandbox/visualize.css×6, out/plugin-sandbox/vendor/manifest.json×5, out/plugin-sandbox/vendor/lucide-1.17.0.js×4, out/plugin-sandbox/visualize.html×4, out/renderer/assets/styles-BBAJDbtu.css×3 |
| `mfrac` | 3 | 8 | 13 | out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/html-DnwLRcqB.js×2, out/renderer/assets/html-six7ggSM.js×2, out/renderer/assets/katex-Ba_XwKQ9.js×2, out/renderer/assets/chunk-ICPOFSXX-g6yFoWUH.js×1 |
| `op-symbol` | 3 | 2 | 4 | out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/katex-Ba_XwKQ9.js×1 |
| `overline` | 3 | 15 | 46 | out/renderer/assets/styles-BBAJDbtu.css×22, out/renderer/assets/katex-Ba_XwKQ9.js×6, out/renderer/assets/styles-CcuRr74i.js×5, out/renderer/assets/diffs.worker-CAavpt0L.js×2, out/renderer/assets/bundle-mjs-C4Qmtn7Y.js×1 |
| `px-` | 3 | 2 | 8 | out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/styles-CcuRr74i.js×4 |
| `py-` | 3 | 2 | 8 | out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/styles-CcuRr74i.js×4 |
| `py-0` | 3 | 5 | 111 | out/renderer/assets/styles-CcuRr74i.js×101, out/renderer/assets/styles-BBAJDbtu.css×5, out/renderer/assets/pptxElementReference-BpYv9E0_.js×3, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×1, out/renderer/assets/usageStatsUiParts-DUom07mj.js×1 |
| `ring-border` | 3 | 2 | 13 | out/renderer/assets/styles-CcuRr74i.js×10, out/renderer/assets/styles-BBAJDbtu.css×3 |
| `ring-brand` | 3 | 2 | 10 | out/renderer/assets/styles-BBAJDbtu.css×6, out/renderer/assets/styles-CcuRr74i.js×4 |
| `shadow-xl` | 3 | 3 | 7 | out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/chart-LsLLVFPz.js×1 |
| `stretchy` | 3 | 3 | 13 | out/renderer/assets/katex-Ba_XwKQ9.js×9, out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/chunk-ICPOFSXX-g6yFoWUH.js×1 |
| `text-slate-200` | 3 | 2 | 7 | out/renderer/assets/styles-BBAJDbtu.css×5, out/renderer/assets/styles-CcuRr74i.js×2 |
| `text-slate-700` | 3 | 2 | 4 | out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/styles-CcuRr74i.js×1 |
| `text-trajectory-assistant` | 3 | 2 | 4 | out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/styles-CcuRr74i.js×1 |
| `text-trajectory-reasoning` | 3 | 2 | 4 | out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/styles-CcuRr74i.js×1 |
| `text-trajectory-tool-call` | 3 | 2 | 4 | out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/styles-CcuRr74i.js×1 |
| `text-trajectory-tool-result` | 3 | 2 | 4 | out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/styles-CcuRr74i.js×1 |
| `text-trajectory-user` | 3 | 2 | 4 | out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/styles-CcuRr74i.js×1 |
| `text-ui-sm` | 3 | 12 | 704 | out/renderer/assets/styles-CcuRr74i.js×678, out/renderer/assets/styles-BBAJDbtu.css×9, out/renderer/assets/AppUsageModelUsagePieChart-DLzIxVrw.js×5, out/renderer/assets/chart-LsLLVFPz.js×2, out/renderer/assets/parts-72Evqkv6.js×2 |
| `underline` | 3 | 190 | 715 | out/renderer/assets/styles-CcuRr74i.js×82, out/renderer/assets/styles-BBAJDbtu.css×47, out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js×25, out/renderer/assets/ocaml-Cw__k4LZ.js×22, out/renderer/assets/ocaml-kwVRNfQX.js×22 |
| `w-0` | 3 | 3 | 16 | out/renderer/assets/styles-CcuRr74i.js×10, out/renderer/assets/styles-BBAJDbtu.css×5, out/renderer/assets/chart-LsLLVFPz.js×1 |
| `w-3` | 3 | 2 | 10 | out/renderer/assets/styles-BBAJDbtu.css×5, out/renderer/assets/styles-CcuRr74i.js×5 |
| `wf-draw` | 3 | 2 | 6 | out/renderer/assets/styles-BBAJDbtu.css×5, out/renderer/assets/styles-CcuRr74i.js×1 |
| `wf-lamp-running` | 3 | 2 | 6 | out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/styles-CcuRr74i.js×3 |
| `wf-more-deck` | 3 | 2 | 4 | out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/styles-CcuRr74i.js×1 |
| `xterm-viewport` | 3 | 2 | 4 | out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/styles-CcuRr74i.js×1 |
| `accent-body` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/katex-Ba_XwKQ9.js×1 |
| `align-` | 2 | 2 | 4 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×2 |
| `base` | 2 | 119 | 623 | out/renderer/assets/objective-cpp-BjvQT2iE.js×53, out/renderer/assets/objective-cpp-Brcy4aOP.js×53, out/renderer/assets/styles-CcuRr74i.js×49, out/renderer/assets/fortran-free-form-DorYBQ2l.js×44, out/renderer/assets/fortran-free-form-XxmGUqxQ.js×44 |
| `bg-blue-200` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `bg-blue-400` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `bg-git-added` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `bg-git-deleted` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `bg-git-descendant` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `bg-git-ignored` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `bg-git-modified` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `bg-git-renamed` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `bg-git-untracked` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `bg-markdown-inline-code` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `bg-sky-200` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `bg-slate-500` | 2 | 1 | 2 | out/renderer/assets/styles-BBAJDbtu.css×2 |
| `border-file-node-foreground` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `border-icon-purple` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `border-none` | 2 | 2 | 6 | out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/styles-CcuRr74i.js×3 |
| `border-orange-500` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `border-red-400` | 2 | 1 | 2 | out/renderer/assets/styles-BBAJDbtu.css×2 |
| `border-red-500` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `border-sky-500` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `border-violet-500` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `border-zinc-500` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `bottom-` | 2 | 3 | 8 | out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/pptxElementReference-BpYv9E0_.js×1 |
| `browser-use-operation-breathe` | 2 | 2 | 5 | out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/styles-CcuRr74i.js×1 |
| `button-gradient` | 2 | 2 | 6 | out/renderer/assets/styles-CcuRr74i.js×4, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `composer-thought-bubble` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `composer-thought-slider-thumb` | 2 | 2 | 5 | out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/styles-CcuRr74i.js×1 |
| `composition-view` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `data-checked` | 2 | 2 | 21 | out/renderer/assets/styles-BBAJDbtu.css×13, out/renderer/assets/styles-CcuRr74i.js×8 |
| `debug` | 2 | 112 | 878 | out/renderer/assets/styles-CcuRr74i.js×216, out/renderer/assets/blockDiagram-DXYQGD6D-DfoWMb5R.js×132, out/host/index.js×84, out/renderer/assets/timeline-definition-GMOUNBTQ-CA9rhmVR.js×29, out/main/index.js×27 |
| `ease-` | 2 | 3 | 4 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/pptxElementReference-BpYv9E0_.js×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `end` | 2 | 616 | 29205 | out/renderer/assets/cpp-BeeW01Xb.js×1115, out/renderer/assets/cpp-Ct-EveMG.js×1115, out/renderer/assets/latex-D7YlmYiw.js×428, out/renderer/assets/latex-DJZtj6W2.js×428, out/renderer/assets/asciidoc-BH_gvVng.js×356 |
| `fill-current` | 2 | 2 | 11 | out/renderer/assets/styles-CcuRr74i.js×9, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `frac-line` | 2 | 2 | 4 | out/renderer/assets/katex-Ba_XwKQ9.js×2, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `gap-0` | 2 | 3 | 124 | out/renderer/assets/styles-CcuRr74i.js×115, out/renderer/assets/styles-BBAJDbtu.css×7, out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×2 |
| `gap-1` | 2 | 14 | 592 | out/renderer/assets/styles-CcuRr74i.js×557, out/renderer/assets/styles-BBAJDbtu.css×9, out/renderer/assets/button-CdMB8iWG.js×4, out/renderer/assets/chart-LsLLVFPz.js×3, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×3 |
| `gap-2` | 2 | 9 | 737 | out/renderer/assets/styles-CcuRr74i.js×708, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×10, out/renderer/assets/styles-BBAJDbtu.css×8, out/renderer/assets/pptxElementReference-BpYv9E0_.js×5, out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×2 |
| `gap-x-1` | 2 | 2 | 13 | out/renderer/assets/styles-CcuRr74i.js×10, out/renderer/assets/styles-BBAJDbtu.css×3 |
| `gap-x-3` | 2 | 5 | 38 | out/renderer/assets/styles-CcuRr74i.js×33, out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/AppUsageDailyModelTrendChart-LkxD38Hi.js×1, out/renderer/assets/ArtifactChartView-DCqbxCEu.js×1, out/renderer/assets/CodingPlanUsageLineChart-DFsqMYV2.js×1 |
| `gap-y-1` | 2 | 4 | 53 | out/renderer/assets/styles-CcuRr74i.js×49, out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/AppUsageModelUsagePieChart-DLzIxVrw.js×1, out/renderer/assets/ArtifactChartView-DCqbxCEu.js×1 |
| `group-aria-expanded` | 2 | 1 | 2 | out/renderer/assets/styles-BBAJDbtu.css×2 |
| `h-0` | 2 | 2 | 27 | out/renderer/assets/styles-CcuRr74i.js×22, out/renderer/assets/styles-BBAJDbtu.css×5 |
| `h-1` | 2 | 73 | 147 | out/renderer/assets/styles-CcuRr74i.js×30, out/plugin-sandbox/vendor/lucide-1.17.0.js×16, out/renderer/material-icons/stryker.svg×8, out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/material-icons/docker.svg×4 |
| `h-2` | 2 | 89 | 167 | out/plugin-sandbox/vendor/lucide-1.17.0.js×50, out/renderer/assets/styles-CcuRr74i.js×15, out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/chart-LsLLVFPz.js×2, out/renderer/assets/flip-vertical-2-Cp7gGlg4.js×2 |
| `h-3` | 2 | 50 | 95 | out/renderer/assets/styles-CcuRr74i.js×20, out/plugin-sandbox/vendor/lucide-1.17.0.js×19, out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/map-pinned-CyDOUFGa.js×2, out/renderer/material-icons/folder-svg-open.svg×2 |
| `hbox` | 2 | 4 | 11 | out/renderer/assets/katex-Ba_XwKQ9.js×7, out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/tex-CErfU59b.js×1, out/renderer/assets/tex-CyIVZK4F.js×1 |
| `hdashline` | 2 | 2 | 7 | out/renderer/assets/katex-Ba_XwKQ9.js×5, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `highspeed-animated-gradient-text` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `highspeed-share-dialog__actions` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `highspeed-share-dialog__brand` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `highspeed-share-dialog__card` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `highspeed-share-dialog__chart-bars` | 2 | 2 | 4 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×2 |
| `highspeed-share-dialog__content` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `highspeed-share-dialog__logo` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `highspeed-share-dialog__saved` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `highspeed-sidebar-share-card__model-text` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `highspeed-sidebar-share-card__view` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `hline` | 2 | 2 | 6 | out/renderer/assets/katex-Ba_XwKQ9.js×4, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `in-data-` | 2 | 2 | 4 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×2 |
| `is-assistant` | 2 | 1 | 2 | out/renderer/assets/styles-BBAJDbtu.css×2 |
| `leading-4` | 2 | 3 | 20 | out/renderer/assets/styles-CcuRr74i.js×17, out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/pptxElementReference-BpYv9E0_.js×1 |
| `left-0` | 2 | 3 | 46 | out/renderer/assets/styles-CcuRr74i.js×41, out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×1 |
| `left-2` | 2 | 3 | 16 | out/renderer/assets/styles-CcuRr74i.js×11, out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×1 |
| `markdown-image-loading-shimmer` | 2 | 2 | 5 | out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/styles-CcuRr74i.js×1 |
| `mb-1` | 2 | 2 | 42 | out/renderer/assets/styles-CcuRr74i.js×39, out/renderer/assets/styles-BBAJDbtu.css×3 |
| `mb-2` | 2 | 4 | 54 | out/renderer/assets/styles-CcuRr74i.js×44, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×6, out/renderer/assets/ArtifactChartView-DCqbxCEu.js×2, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `min-w-0` | 2 | 13 | 1485 | out/renderer/assets/styles-CcuRr74i.js×1450, out/renderer/assets/pptxElementReference-BpYv9E0_.js×9, out/renderer/assets/styles-BBAJDbtu.css×7, out/renderer/assets/AppUsageModelUsagePieChart-DLzIxVrw.js×4, out/renderer/assets/ArtifactChartView-DCqbxCEu.js×4 |
| `min-w-1` | 2 | 2 | 7 | out/renderer/assets/styles-CcuRr74i.js×4, out/renderer/assets/styles-BBAJDbtu.css×3 |
| `min-w-4` | 2 | 2 | 15 | out/renderer/assets/styles-CcuRr74i.js×13, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `ml-` | 2 | 2 | 10 | out/renderer/assets/styles-BBAJDbtu.css×5, out/renderer/assets/styles-CcuRr74i.js×5 |
| `ml-1` | 2 | 3 | 22 | out/renderer/assets/styles-CcuRr74i.js×15, out/renderer/assets/styles-BBAJDbtu.css×5, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×2 |
| `ml-2` | 2 | 2 | 26 | out/renderer/assets/styles-CcuRr74i.js×23, out/renderer/assets/styles-BBAJDbtu.css×3 |
| `motion-safe` | 2 | 2 | 8 | out/renderer/assets/styles-CcuRr74i.js×6, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `mr-1` | 2 | 2 | 16 | out/renderer/assets/styles-CcuRr74i.js×13, out/renderer/assets/styles-BBAJDbtu.css×3 |
| `mt-0` | 2 | 5 | 123 | out/renderer/assets/styles-CcuRr74i.js×113, out/renderer/assets/styles-BBAJDbtu.css×5, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×2, out/renderer/assets/pptxElementReference-BpYv9E0_.js×2, out/renderer/assets/parts-72Evqkv6.js×1 |
| `mt-1` | 2 | 5 | 131 | out/renderer/assets/styles-CcuRr74i.js×121, out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×3, out/renderer/assets/pptxElementReference-BpYv9E0_.js×2, out/renderer/assets/ArtifactChartView-DCqbxCEu.js×1 |
| `mt-2` | 2 | 4 | 85 | out/renderer/assets/styles-CcuRr74i.js×76, out/renderer/assets/styles-BBAJDbtu.css×6, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×2, out/renderer/assets/usageStatsUiParts-DUom07mj.js×1 |
| `mult` | 2 | 14 | 29 | out/renderer/assets/lottie_light_canvas--dvBAe0E.js×7, out/renderer/assets/cytoscape.esm-BkOOBMON.js×3, out/renderer/assets/astro-BN2PrCPW.js×2, out/renderer/assets/astro-DXeCuvxY.js×2, out/renderer/assets/html-DnwLRcqB.js×2 |
| `mx-0` | 2 | 2 | 10 | out/renderer/assets/styles-CcuRr74i.js×6, out/renderer/assets/styles-BBAJDbtu.css×4 |
| `my-0` | 2 | 3 | 15 | out/renderer/assets/styles-BBAJDbtu.css×7, out/renderer/assets/styles-CcuRr74i.js×7, out/renderer/assets/chart-LsLLVFPz.js×1 |
| `outline` | 2 | 71 | 309 | out/renderer/assets/styles-CcuRr74i.js×193, out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js×15, out/renderer/assets/styles-BBAJDbtu.css×14, out/plugin-sandbox/visualize.css×5, out/renderer/assets/pdf-viewer-DkErNiY0.js×5 |
| `outline-hidden` | 2 | 4 | 25 | out/renderer/assets/styles-CcuRr74i.js×13, out/renderer/assets/styles-BBAJDbtu.css×8, out/renderer/assets/chart-LsLLVFPz.js×3, out/renderer/assets/pptxElementReference-BpYv9E0_.js×1 |
| `overline-line` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/katex-Ba_XwKQ9.js×1 |
| `p-0` | 2 | 3 | 102 | out/renderer/assets/styles-CcuRr74i.js×93, out/renderer/assets/styles-BBAJDbtu.css×8, out/renderer/assets/usageStatsUiParts-DUom07mj.js×1 |
| `p-1` | 2 | 14 | 86 | out/renderer/assets/styles-CcuRr74i.js×50, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×13, out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js×5, out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×3, out/renderer/assets/styles-BBAJDbtu.css×3 |
| `p-2` | 2 | 7 | 61 | out/renderer/assets/styles-CcuRr74i.js×44, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×5, out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js×5, out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×2 |
| `p-3` | 2 | 11 | 119 | out/renderer/assets/styles-CcuRr74i.js×101, out/renderer/assets/pdf-viewer-DkErNiY0.js×4, out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×3, out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js×2, out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js×2 |
| `pb-` | 2 | 1 | 2 | out/renderer/assets/styles-BBAJDbtu.css×2 |
| `pb-0` | 2 | 2 | 25 | out/renderer/assets/styles-CcuRr74i.js×19, out/renderer/assets/styles-BBAJDbtu.css×6 |
| `pb-1` | 2 | 2 | 25 | out/renderer/assets/styles-CcuRr74i.js×22, out/renderer/assets/styles-BBAJDbtu.css×3 |
| `pb-2` | 2 | 2 | 34 | out/renderer/assets/styles-CcuRr74i.js×30, out/renderer/assets/styles-BBAJDbtu.css×4 |
| `pb-3` | 2 | 2 | 26 | out/renderer/assets/styles-CcuRr74i.js×22, out/renderer/assets/styles-BBAJDbtu.css×4 |
| `peer` | 2 | 11 | 15 | out/host/index.js×3, out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×2, out/extension-host/index.js×1, out/host/chunk-NTRLNFQR.js×1 |
| `peer-disabled` | 2 | 2 | 4 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×2 |
| `pl-0` | 2 | 2 | 9 | out/renderer/assets/styles-CcuRr74i.js×5, out/renderer/assets/styles-BBAJDbtu.css×4 |
| `pl-1` | 2 | 3 | 35 | out/renderer/assets/styles-CcuRr74i.js×28, out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/button-CdMB8iWG.js×3 |
| `pl-2` | 2 | 3 | 58 | out/renderer/assets/styles-CcuRr74i.js×51, out/renderer/assets/styles-BBAJDbtu.css×6, out/renderer/assets/button-CdMB8iWG.js×1 |
| `pl-3` | 2 | 2 | 39 | out/renderer/assets/styles-CcuRr74i.js×37, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `pl-8` | 2 | 2 | 5 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `platform-linux-window-maximized` | 2 | 2 | 4 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×2 |
| `pr-1` | 2 | 4 | 63 | out/renderer/assets/styles-CcuRr74i.js×50, out/renderer/assets/styles-BBAJDbtu.css×8, out/renderer/assets/button-CdMB8iWG.js×3, out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js×2 |
| `pr-2` | 2 | 3 | 52 | out/renderer/assets/styles-CcuRr74i.js×48, out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/button-CdMB8iWG.js×1 |
| `pr-3` | 2 | 2 | 18 | out/renderer/assets/styles-CcuRr74i.js×16, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `prompt-mention` | 2 | 2 | 6 | out/renderer/assets/styles-CcuRr74i.js×4, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `prose-h1` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `prose-h2` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `prose-headings` | 2 | 2 | 4 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×2 |
| `pt-0` | 2 | 3 | 36 | out/renderer/assets/styles-CcuRr74i.js×30, out/renderer/assets/styles-BBAJDbtu.css×5, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×1 |
| `pt-1` | 2 | 2 | 33 | out/renderer/assets/styles-CcuRr74i.js×30, out/renderer/assets/styles-BBAJDbtu.css×3 |
| `pt-2` | 2 | 2 | 53 | out/renderer/assets/styles-CcuRr74i.js×48, out/renderer/assets/styles-BBAJDbtu.css×5 |
| `px-0` | 2 | 2 | 55 | out/renderer/assets/styles-CcuRr74i.js×45, out/renderer/assets/styles-BBAJDbtu.css×10 |
| `px-1` | 2 | 4 | 157 | out/renderer/assets/styles-CcuRr74i.js×147, out/renderer/assets/styles-BBAJDbtu.css×6, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×3, out/renderer/assets/pdf-viewer-DkErNiY0.js×1 |
| `px-2` | 2 | 10 | 345 | out/renderer/assets/styles-CcuRr74i.js×320, out/renderer/assets/styles-BBAJDbtu.css×7, out/renderer/assets/pptxElementReference-BpYv9E0_.js×6, out/renderer/assets/button-CdMB8iWG.js×4, out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×2 |
| `px-3` | 2 | 8 | 330 | out/renderer/assets/styles-CcuRr74i.js×310, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×9, out/renderer/assets/styles-BBAJDbtu.css×5, out/renderer/assets/pptxElementReference-BpYv9E0_.js×2, out/renderer/assets/AppUsageDailyModelTrendChart-LkxD38Hi.js×1 |
| `px-8` | 2 | 3 | 8 | out/renderer/assets/styles-CcuRr74i.js×4, out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/AppUsageModelUsagePieChart-DLzIxVrw.js×1 |
| `py-1` | 2 | 8 | 195 | out/renderer/assets/styles-CcuRr74i.js×182, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×4, out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/chart-LsLLVFPz.js×1, out/renderer/assets/pdf-viewer-DkErNiY0.js×1 |
| `py-2` | 2 | 5 | 281 | out/renderer/assets/styles-CcuRr74i.js×261, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×12, out/renderer/assets/styles-BBAJDbtu.css×5, out/renderer/assets/pptxElementReference-BpYv9E0_.js×2, out/renderer/assets/AppUsageModelUsagePieChart-DLzIxVrw.js×1 |
| `py-3` | 2 | 8 | 146 | out/renderer/assets/styles-CcuRr74i.js×132, out/renderer/assets/styles-BBAJDbtu.css×5, out/renderer/assets/pptxElementReference-BpYv9E0_.js×4, out/renderer/assets/AppUsageDailyModelTrendChart-LkxD38Hi.js×1, out/renderer/assets/AppUsageModelUsagePieChart-DLzIxVrw.js×1 |
| `recharts-cartesian-grid` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/CartesianChart-DUZzW-KA.js×1 |
| `recharts-cartesian-grid_line` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/chart-LsLLVFPz.js×1 |
| `recharts-curve` | 2 | 2 | 4 | out/renderer/assets/chart-LsLLVFPz.js×2, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `recharts-dot` | 2 | 3 | 4 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/Line-D91N-YMj.js×1, out/renderer/assets/chart-LsLLVFPz.js×1 |
| `recharts-tooltip-cursor` | 2 | 2 | 5 | out/renderer/assets/chart-LsLLVFPz.js×3, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `right-` | 2 | 2 | 8 | out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/styles-CcuRr74i.js×4 |
| `right-0` | 2 | 3 | 23 | out/renderer/assets/styles-CcuRr74i.js×16, out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×3 |
| `right-1` | 2 | 3 | 27 | out/renderer/assets/styles-CcuRr74i.js×19, out/renderer/assets/styles-BBAJDbtu.css×6, out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js×2 |
| `right-2` | 2 | 3 | 31 | out/renderer/assets/styles-CcuRr74i.js×27, out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×1 |
| `right-3` | 2 | 2 | 13 | out/renderer/assets/styles-CcuRr74i.js×11, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `ring-black` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `ring-destructive` | 2 | 4 | 39 | out/renderer/assets/styles-BBAJDbtu.css×18, out/renderer/assets/styles-CcuRr74i.js×15, out/renderer/assets/button-CdMB8iWG.js×3, out/renderer/assets/pptxElementReference-BpYv9E0_.js×3 |
| `ring-icon-blue` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `ring-white` | 2 | 2 | 6 | out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/styles-CcuRr74i.js×2 |
| `rounded-2xl` | 2 | 3 | 50 | out/renderer/assets/styles-CcuRr74i.js×46, out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/pptxElementReference-BpYv9E0_.js×1 |
| `rule` | 2 | 54 | 613 | out/renderer/assets/chunk-K5T4RW27-Dn_3XEkf.js×385, out/renderer/assets/IntlProvider-Bn0ooiX2.js×23, out/renderer/assets/styles-CcuRr74i.js×21, out/renderer/assets/less-3kz_kZqj.js×20, out/renderer/assets/less-DMvell29.js×20 |
| `scrollbar-hide` | 2 | 2 | 11 | out/renderer/assets/styles-CcuRr74i.js×7, out/renderer/assets/styles-BBAJDbtu.css×4 |
| `shadow-lg` | 2 | 6 | 33 | out/renderer/assets/styles-CcuRr74i.js×22, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×4, out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/pptxElementReference-BpYv9E0_.js×2, out/plugin-sandbox/gen-ui.js×1 |
| `shadow-none` | 2 | 3 | 31 | out/renderer/assets/styles-CcuRr74i.js×25, out/renderer/assets/styles-BBAJDbtu.css×5, out/renderer/assets/usageStatsUiParts-DUom07mj.js×1 |
| `shadow-sm` | 2 | 6 | 37 | out/renderer/assets/styles-CcuRr74i.js×30, out/renderer/assets/styles-BBAJDbtu.css×3, out/plugin-sandbox/gen-ui.js×1, out/plugin-sandbox/plugin-sandbox-alias.js×1, out/plugin-sandbox/visualize.css×1 |
| `size-1` | 2 | 5 | 35 | out/renderer/assets/styles-CcuRr74i.js×29, out/renderer/assets/katex-Ba_XwKQ9.js×2, out/renderer/assets/styles-BBAJDbtu.css×2, out/host/index.js×1, out/renderer/assets/pptxElementReference-BpYv9E0_.js×1 |
| `size-2` | 2 | 8 | 67 | out/renderer/assets/styles-CcuRr74i.js×48, out/renderer/assets/styles-BBAJDbtu.css×8, out/renderer/assets/AppUsageDailyModelTrendChart-LkxD38Hi.js×2, out/renderer/assets/AppUsageModelUsagePieChart-DLzIxVrw.js×2, out/renderer/assets/CodingPlanUsageLineChart-DFsqMYV2.js×2 |
| `size-3` | 2 | 4 | 668 | out/renderer/assets/styles-CcuRr74i.js×650, out/renderer/assets/styles-BBAJDbtu.css×13, out/renderer/assets/button-CdMB8iWG.js×3, out/renderer/assets/pptxElementReference-BpYv9E0_.js×2 |
| `size-4` | 2 | 6 | 809 | out/renderer/assets/styles-CcuRr74i.js×790, out/renderer/assets/styles-BBAJDbtu.css×7, out/renderer/assets/button-CdMB8iWG.js×5, out/renderer/assets/pptxElementReference-BpYv9E0_.js×4, out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×2 |
| `space-y-0` | 2 | 2 | 29 | out/renderer/assets/styles-CcuRr74i.js×26, out/renderer/assets/styles-BBAJDbtu.css×3 |
| `space-y-1` | 2 | 2 | 119 | out/renderer/assets/styles-CcuRr74i.js×117, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `space-y-2` | 2 | 2 | 88 | out/renderer/assets/styles-CcuRr74i.js×86, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `stroke-` | 2 | 2 | 5 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `supports-backdrop-filter` | 2 | 2 | 5 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `tag` | 2 | 346 | 5686 | out/renderer/assets/wikitext-Cgl_rGEL.js×458, out/renderer/assets/wikitext-CqmYhmyW.js×458, out/renderer/assets/html-DnwLRcqB.js×312, out/renderer/assets/html-six7ggSM.js×312, out/renderer/assets/pptxElementReference-BpYv9E0_.js×139 |
| `terminal-xterm-shell` | 2 | 2 | 4 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×2 |
| `text-3xl` | 2 | 3 | 7 | out/renderer/assets/styles-BBAJDbtu.css×5, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `text-amber-500` | 2 | 2 | 4 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×2 |
| `text-amber-600` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `text-amber-700` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `text-amber-900` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `text-background` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `text-black` | 2 | 2 | 4 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×2 |
| `text-blue-500` | 2 | 1 | 2 | out/renderer/assets/styles-BBAJDbtu.css×2 |
| `text-blue-600` | 2 | 1 | 2 | out/renderer/assets/styles-BBAJDbtu.css×2 |
| `text-blue-700` | 2 | 1 | 2 | out/renderer/assets/styles-BBAJDbtu.css×2 |
| `text-border` | 2 | 1 | 2 | out/renderer/assets/styles-BBAJDbtu.css×2 |
| `text-brand` | 2 | 2 | 20 | out/renderer/assets/styles-CcuRr74i.js×13, out/renderer/assets/styles-BBAJDbtu.css×7 |
| `text-command-node-foreground` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `text-current` | 2 | 2 | 24 | out/renderer/assets/styles-CcuRr74i.js×18, out/renderer/assets/styles-BBAJDbtu.css×6 |
| `text-cyan-700` | 2 | 1 | 2 | out/renderer/assets/styles-BBAJDbtu.css×2 |
| `text-cyan-900` | 2 | 1 | 2 | out/renderer/assets/styles-BBAJDbtu.css×2 |
| `text-destructive-surface-foreground` | 2 | 2 | 22 | out/renderer/assets/styles-CcuRr74i.js×18, out/renderer/assets/styles-BBAJDbtu.css×4 |
| `text-diff-added` | 2 | 2 | 17 | out/renderer/assets/styles-CcuRr74i.js×15, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `text-diff-removed` | 2 | 2 | 17 | out/renderer/assets/styles-CcuRr74i.js×15, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `text-emerald-600` | 2 | 1 | 2 | out/renderer/assets/styles-BBAJDbtu.css×2 |
| `text-emerald-700` | 2 | 2 | 6 | out/renderer/assets/styles-CcuRr74i.js×4, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `text-emerald-900` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `text-feedback-privacy-hint` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `text-file-node-foreground` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `text-foreground-inverse` | 2 | 2 | 8 | out/renderer/assets/styles-CcuRr74i.js×6, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `text-foreground-subtle` | 2 | 15 | 1520 | out/renderer/assets/styles-CcuRr74i.js×1447, out/renderer/assets/styles-BBAJDbtu.css×27, out/renderer/assets/pptxElementReference-BpYv9E0_.js×10, out/renderer/assets/CodingPlanUsageBarChart-C5YIM3jq.js×7, out/renderer/assets/AppUsageModelUsagePieChart-DLzIxVrw.js×6 |
| `text-foreground-subtlest` | 2 | 6 | 489 | out/renderer/assets/styles-CcuRr74i.js×450, out/renderer/assets/styles-BBAJDbtu.css×35, out/renderer/assets/ArtifactChartView-DCqbxCEu.js×1, out/renderer/assets/parts-72Evqkv6.js×1, out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×1 |
| `text-git-ignored` | 2 | 2 | 4 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×2 |
| `text-gray-700` | 2 | 1 | 2 | out/renderer/assets/styles-BBAJDbtu.css×2 |
| `text-green-500` | 2 | 2 | 4 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×2 |
| `text-green-600` | 2 | 1 | 2 | out/renderer/assets/styles-BBAJDbtu.css×2 |
| `text-green-700` | 2 | 1 | 2 | out/renderer/assets/styles-BBAJDbtu.css×2 |
| `text-icon-blue` | 2 | 2 | 25 | out/renderer/assets/styles-CcuRr74i.js×19, out/renderer/assets/styles-BBAJDbtu.css×6 |
| `text-icon-purple` | 2 | 2 | 5 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `text-idle-task` | 2 | 2 | 9 | out/renderer/assets/styles-CcuRr74i.js×7, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `text-inherit` | 2 | 2 | 4 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×2 |
| `text-orange-600` | 2 | 1 | 2 | out/renderer/assets/styles-BBAJDbtu.css×2 |
| `text-orange-700` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `text-orange-900` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `text-pink-700` | 2 | 1 | 2 | out/renderer/assets/styles-BBAJDbtu.css×2 |
| `text-pink-900` | 2 | 1 | 2 | out/renderer/assets/styles-BBAJDbtu.css×2 |
| `text-plugin-node-foreground` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `text-primary` | 2 | 4 | 17 | out/renderer/assets/styles-CcuRr74i.js×10, out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×2, out/renderer/assets/button-CdMB8iWG.js×1 |
| `text-progress-surface-foreground` | 2 | 2 | 11 | out/renderer/assets/styles-CcuRr74i.js×9, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `text-red-300` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `text-red-400` | 2 | 2 | 5 | out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/styles-CcuRr74i.js×1 |
| `text-red-500` | 2 | 2 | 4 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×2 |
| `text-red-600` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×1 |
| `text-red-700` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×1 |
| `text-red-800` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×1 |
| `text-remote-docker-foreground` | 2 | 2 | 5 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `text-remote-foreground-muted` | 2 | 2 | 133 | out/renderer/assets/styles-CcuRr74i.js×131, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `text-remote-ssh-foreground` | 2 | 2 | 5 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `text-remote-wsl-foreground` | 2 | 2 | 5 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `text-rose-500` | 2 | 1 | 2 | out/renderer/assets/styles-BBAJDbtu.css×2 |
| `text-rose-600` | 2 | 1 | 2 | out/renderer/assets/styles-BBAJDbtu.css×2 |
| `text-rose-700` | 2 | 1 | 2 | out/renderer/assets/styles-BBAJDbtu.css×2 |
| `text-rose-900` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `text-session-node-foreground` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `text-skill-node-foreground` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `text-sky-500` | 2 | 2 | 5 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `text-sky-600` | 2 | 2 | 7 | out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/styles-CcuRr74i.js×3 |
| `text-sky-700` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `text-sky-900` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `text-slate-50` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `text-slate-600` | 2 | 1 | 2 | out/renderer/assets/styles-BBAJDbtu.css×2 |
| `text-slate-900` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `text-subagent-node-foreground` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `text-success` | 2 | 2 | 58 | out/renderer/assets/styles-CcuRr74i.js×54, out/renderer/assets/styles-BBAJDbtu.css×4 |
| `text-success-foreground` | 2 | 2 | 8 | out/renderer/assets/styles-CcuRr74i.js×6, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `text-success-surface-foreground` | 2 | 2 | 14 | out/renderer/assets/styles-CcuRr74i.js×12, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `text-tooltip-tag-foreground` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `text-transparent` | 2 | 2 | 13 | out/renderer/assets/styles-CcuRr74i.js×11, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `text-ui-base` | 2 | 17 | 1384 | out/renderer/assets/styles-CcuRr74i.js×1304, out/renderer/assets/styles-BBAJDbtu.css×30, out/renderer/assets/pptxElementReference-BpYv9E0_.js×20, out/renderer/assets/pdf-viewer-DkErNiY0.js×7, out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×6 |
| `text-ui-xs` | 2 | 6 | 322 | out/renderer/assets/styles-CcuRr74i.js×309, out/renderer/assets/styles-BBAJDbtu.css×7, out/renderer/assets/ArtifactChartView-DCqbxCEu.js×3, out/renderer/assets/parts-72Evqkv6.js×1, out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×1 |
| `text-violet-500` | 2 | 1 | 2 | out/renderer/assets/styles-BBAJDbtu.css×2 |
| `text-violet-700` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `text-violet-900` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `text-warning` | 2 | 4 | 113 | out/renderer/assets/styles-CcuRr74i.js×103, out/renderer/assets/styles-BBAJDbtu.css×8, out/plugin-sandbox/visualize.css×1, out/renderer/assets/pptxElementReference-BpYv9E0_.js×1 |
| `text-warning-foreground` | 2 | 3 | 7 | out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/button-CdMB8iWG.js×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `text-warning-surface-foreground` | 2 | 2 | 26 | out/renderer/assets/styles-CcuRr74i.js×24, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `text-wrap-phrase` | 2 | 2 | 5 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `text-xl` | 2 | 3 | 8 | out/renderer/assets/styles-BBAJDbtu.css×5, out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×1 |
| `text-yellow-500` | 2 | 2 | 4 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×2 |
| `text-yellow-600` | 2 | 1 | 2 | out/renderer/assets/styles-BBAJDbtu.css×2 |
| `text-yellow-700` | 2 | 1 | 2 | out/renderer/assets/styles-BBAJDbtu.css×2 |
| `text-zinc-100` | 2 | 2 | 7 | out/renderer/assets/styles-BBAJDbtu.css×6, out/renderer/assets/styles-CcuRr74i.js×1 |
| `text-zinc-400` | 2 | 1 | 2 | out/renderer/assets/styles-BBAJDbtu.css×2 |
| `text-zinc-800` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `textsf` | 2 | 2 | 10 | out/renderer/assets/katex-Ba_XwKQ9.js×8, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `thinbox` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/katex-Ba_XwKQ9.js×1 |
| `tool-call-progress-indeterminate` | 2 | 2 | 7 | out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/styles-CcuRr74i.js×3 |
| `top-0` | 2 | 4 | 56 | out/renderer/assets/styles-CcuRr74i.js×49, out/renderer/assets/styles-BBAJDbtu.css×5, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×1, out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×1 |
| `top-2` | 2 | 3 | 26 | out/renderer/assets/styles-CcuRr74i.js×20, out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×2 |
| `translate-x-` | 2 | 3 | 9 | out/renderer/assets/styles-BBAJDbtu.css×6, out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/pptxElementReference-BpYv9E0_.js×1 |
| `translate-y-1` | 2 | 3 | 41 | out/renderer/assets/styles-CcuRr74i.js×34, out/renderer/assets/styles-BBAJDbtu.css×5, out/renderer/assets/pptxElementReference-BpYv9E0_.js×2 |
| `underline-line` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/katex-Ba_XwKQ9.js×1 |
| `v4-conversation-inset` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `w-2` | 2 | 3 | 12 | out/renderer/assets/styles-BBAJDbtu.css×5, out/renderer/assets/styles-CcuRr74i.js×5, out/renderer/assets/chart-LsLLVFPz.js×2 |
| `wf-arrive` | 2 | 2 | 24 | out/renderer/assets/styles-CcuRr74i.js×19, out/renderer/assets/styles-BBAJDbtu.css×5 |
| `wf-caret` | 2 | 2 | 5 | out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/styles-CcuRr74i.js×1 |
| `wf-digest-plot` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `wf-face-eyes` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `wf-fill-frame-fresh` | 2 | 2 | 4 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×2 |
| `wf-fill-head` | 2 | 2 | 4 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×2 |
| `wf-foldable` | 2 | 2 | 6 | out/renderer/assets/styles-CcuRr74i.js×4, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `wf-folded` | 2 | 2 | 6 | out/renderer/assets/styles-CcuRr74i.js×4, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `wf-ink` | 2 | 2 | 8 | out/renderer/assets/styles-CcuRr74i.js×6, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `wf-lamp-hole-waiting` | 2 | 2 | 4 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×2 |
| `wf-land` | 2 | 2 | 9 | out/renderer/assets/styles-BBAJDbtu.css×5, out/renderer/assets/styles-CcuRr74i.js×4 |
| `wf-landed` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `wf-line` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `wf-meter-seg` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `wf-more-row` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `wf-pill` | 2 | 2 | 5 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `wf-preview-doc` | 2 | 2 | 4 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×2 |
| `wf-rail-grow` | 2 | 2 | 6 | out/renderer/assets/styles-BBAJDbtu.css×5, out/renderer/assets/styles-CcuRr74i.js×1 |
| `wf-rail-stream` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `wf-scroller` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `wf-slide` | 2 | 2 | 7 | out/renderer/assets/styles-BBAJDbtu.css×5, out/renderer/assets/styles-CcuRr74i.js×2 |
| `wf-station` | 2 | 2 | 4 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×2 |
| `wf-swap` | 2 | 2 | 7 | out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/styles-CcuRr74i.js×3 |
| `wf-unfold` | 2 | 2 | 11 | out/renderer/assets/styles-BBAJDbtu.css×6, out/renderer/assets/styles-CcuRr74i.js×5 |
| `wf-ws-body` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `wf-ws-landed` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `wf-ws-peek` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `wf-ws-rule` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `wf-ws-shine` | 2 | 2 | 5 | out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/styles-CcuRr74i.js×1 |
| `xterm-accessibility-tree` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `xterm-cursor-pointer` | 2 | 2 | 5 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `xterm-decoration` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `xterm-decoration-container` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `xterm-underline-1` | 2 | 1 | 2 | out/renderer/assets/styles-BBAJDbtu.css×2 |
| `xterm-underline-2` | 2 | 1 | 2 | out/renderer/assets/styles-BBAJDbtu.css×2 |
| `xterm-underline-3` | 2 | 1 | 2 | out/renderer/assets/styles-BBAJDbtu.css×2 |
| `xterm-underline-4` | 2 | 1 | 2 | out/renderer/assets/styles-BBAJDbtu.css×2 |
| `xterm-underline-5` | 2 | 1 | 2 | out/renderer/assets/styles-BBAJDbtu.css×2 |
| `zcode-draft-prompt-waterfall` | 2 | 2 | 5 | out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/styles-CcuRr74i.js×1 |
| `zcode-task-interaction-countdown-fill` | 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `absolute` | 1 | 53 | 611 | out/renderer/assets/styles-CcuRr74i.js×309, out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js×61, out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js×59, out/renderer/assets/styles-BBAJDbtu.css×49, out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js×25 |
| `accent-full` | 1 | 2 | 2 | out/renderer/assets/katex-Ba_XwKQ9.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `accent-primary` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `align-baseline` | 1 | 3 | 7 | out/renderer/assets/styles-CcuRr74i.js×4, out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×1 |
| `align-middle` | 1 | 2 | 9 | out/renderer/assets/styles-CcuRr74i.js×8, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `align-top` | 1 | 2 | 7 | out/renderer/assets/styles-CcuRr74i.js×6, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `amsrm` | 1 | 2 | 5 | out/renderer/assets/katex-Ba_XwKQ9.js×4, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `angl` | 1 | 4 | 11 | out/renderer/assets/katex-Ba_XwKQ9.js×8, out/renderer/assets/mdx-2SwlPaZ1.js×1, out/renderer/assets/mdx-c8K4mPrd.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `anglpad` | 1 | 2 | 2 | out/renderer/assets/katex-Ba_XwKQ9.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `animate-in` | 1 | 4 | 25 | out/renderer/assets/styles-CcuRr74i.js×17, out/renderer/assets/styles-BBAJDbtu.css×6, out/renderer/assets/parts-72Evqkv6.js×1, out/renderer/assets/pptxElementReference-BpYv9E0_.js×1 |
| `animate-none` | 1 | 3 | 49 | out/renderer/assets/styles-CcuRr74i.js×38, out/renderer/assets/styles-BBAJDbtu.css×10, out/renderer/assets/parts-72Evqkv6.js×1 |
| `animate-ping` | 1 | 2 | 4 | out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/styles-CcuRr74i.js×1 |
| `animate-pulse` | 1 | 2 | 20 | out/renderer/assets/styles-CcuRr74i.js×15, out/renderer/assets/styles-BBAJDbtu.css×5 |
| `animate-spin` | 1 | 5 | 162 | out/renderer/assets/styles-CcuRr74i.js×155, out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×2, out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×1, out/renderer/assets/pptxElementReference-BpYv9E0_.js×1 |
| `animate-zcode-alarm-ring` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `animated-gradient-text-foreground` | 1 | 2 | 7 | out/renderer/assets/styles-CcuRr74i.js×6, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `animated-gradient-text-subtle` | 1 | 2 | 4 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `appearance-none` | 1 | 3 | 12 | out/renderer/assets/styles-CcuRr74i.js×7, out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×1 |
| `aria-disabled` | 1 | 7 | 37 | out/renderer/assets/styles-CcuRr74i.js×23, out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js×7, out/plugin-sandbox/visualize.css×2, out/renderer/assets/styles-BBAJDbtu.css×2, out/plugin-sandbox/visualize.html×1 |
| `arraycolsep` | 1 | 2 | 4 | out/renderer/assets/katex-Ba_XwKQ9.js×3, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `aspect-square` | 1 | 2 | 4 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `aspect-video` | 1 | 2 | 4 | out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/chart-LsLLVFPz.js×1 |
| `auto-rows-` | 1 | 2 | 5 | out/renderer/assets/styles-CcuRr74i.js×4, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `auto-rows-max` | 1 | 2 | 3 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `auto-rows-min` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `backdrop-blur-` | 1 | 2 | 6 | out/renderer/assets/styles-CcuRr74i.js×4, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `backdrop-blur-2xl` | 1 | 2 | 3 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `backdrop-blur-md` | 1 | 2 | 13 | out/renderer/assets/styles-CcuRr74i.js×11, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `backdrop-blur-sm` | 1 | 3 | 18 | out/renderer/assets/styles-CcuRr74i.js×12, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×4, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `backdrop-blur-xl` | 1 | 2 | 2 | out/renderer/assets/pptxElementReference-BpYv9E0_.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `backdrop-filter-none` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `basis-0` | 1 | 2 | 6 | out/renderer/assets/styles-CcuRr74i.js×4, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `basis-12` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `basis-48` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `basis-64` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `basis-full` | 1 | 2 | 10 | out/renderer/assets/styles-CcuRr74i.js×8, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `bg-amber-300` | 1 | 2 | 5 | out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/styles-CcuRr74i.js×2 |
| `bg-background-win-alt` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `bg-blend-color` | 1 | 1 | 1 | out/renderer/assets/styles-BBAJDbtu.css×1 |
| `bg-blue-100` | 1 | 1 | 1 | out/renderer/assets/styles-BBAJDbtu.css×1 |
| `bg-brand` | 1 | 2 | 20 | out/renderer/assets/styles-CcuRr74i.js×17, out/renderer/assets/styles-BBAJDbtu.css×3 |
| `bg-card-border` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `bg-card-selected` | 1 | 2 | 9 | out/renderer/assets/styles-CcuRr74i.js×7, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `bg-clip-border` | 1 | 2 | 7 | out/renderer/assets/styles-CcuRr74i.js×6, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `bg-clip-padding` | 1 | 2 | 2 | out/renderer/assets/button-CdMB8iWG.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `bg-clip-text` | 1 | 1 | 1 | out/renderer/assets/styles-BBAJDbtu.css×1 |
| `bg-cyan-100` | 1 | 1 | 1 | out/renderer/assets/styles-BBAJDbtu.css×1 |
| `bg-destructive-surface` | 1 | 2 | 21 | out/renderer/assets/styles-CcuRr74i.js×19, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `bg-emerald-300` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `bg-file-node` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `bg-foreground-inverse` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `bg-foreground-subtle` | 1 | 3 | 4 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/pptxElementReference-BpYv9E0_.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `bg-gradient-to-b` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `bg-gradient-to-r` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `bg-gradient-to-t` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `bg-gray-100` | 1 | 1 | 1 | out/renderer/assets/styles-BBAJDbtu.css×1 |
| `bg-green-100` | 1 | 1 | 1 | out/renderer/assets/styles-BBAJDbtu.css×1 |
| `bg-green-500` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `bg-header` | 1 | 2 | 3 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `bg-idle-task-surface` | 1 | 2 | 3 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `bg-inherit` | 1 | 1 | 1 | out/renderer/assets/styles-BBAJDbtu.css×1 |
| `bg-input-focused` | 1 | 5 | 42 | out/renderer/assets/styles-CcuRr74i.js×32, out/renderer/assets/styles-BBAJDbtu.css×7, out/renderer/assets/pdf-viewer-DkErNiY0.js×1, out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×1, out/renderer/assets/pptxElementReference-BpYv9E0_.js×1 |
| `bg-interaction-ask-fill` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `bg-interaction-confirmation-surface` | 1 | 2 | 8 | out/renderer/assets/styles-CcuRr74i.js×6, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `bg-menu` | 1 | 2 | 27 | out/renderer/assets/styles-CcuRr74i.js×25, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `bg-menu-hover` | 1 | 2 | 65 | out/renderer/assets/styles-CcuRr74i.js×55, out/renderer/assets/styles-BBAJDbtu.css×10 |
| `bg-neutral-950` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `bg-orange-100` | 1 | 1 | 1 | out/renderer/assets/styles-BBAJDbtu.css×1 |
| `bg-orange-300` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `bg-orange-500` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `bg-panel` | 1 | 2 | 33 | out/renderer/assets/styles-CcuRr74i.js×32, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `bg-pink-300` | 1 | 1 | 1 | out/renderer/assets/styles-BBAJDbtu.css×1 |
| `bg-primary-foreground` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `bg-progress-surface` | 1 | 2 | 9 | out/renderer/assets/styles-CcuRr74i.js×8, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `bg-progress-surface-foreground` | 1 | 2 | 10 | out/renderer/assets/styles-CcuRr74i.js×9, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `bg-red-100` | 1 | 2 | 2 | out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `bg-red-50` | 1 | 2 | 2 | out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `bg-remote-docker-surface` | 1 | 2 | 4 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `bg-remote-ssh-surface` | 1 | 2 | 4 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `bg-remote-wsl-surface` | 1 | 2 | 4 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `bg-rose-300` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `bg-rose-500` | 1 | 1 | 1 | out/renderer/assets/styles-BBAJDbtu.css×1 |
| `bg-secondary` | 1 | 4 | 23 | out/renderer/assets/styles-BBAJDbtu.css×10, out/renderer/assets/styles-CcuRr74i.js×9, out/renderer/assets/button-CdMB8iWG.js×3, out/renderer/assets/pptxElementReference-BpYv9E0_.js×1 |
| `bg-selected` | 1 | 4 | 70 | out/renderer/assets/styles-CcuRr74i.js×58, out/renderer/assets/styles-BBAJDbtu.css×10, out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×1, out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js×1 |
| `bg-sky-300` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `bg-success-foreground` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `bg-success-surface` | 1 | 2 | 11 | out/renderer/assets/styles-CcuRr74i.js×10, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `bg-surface-hover` | 1 | 4 | 124 | out/renderer/assets/styles-CcuRr74i.js×113, out/renderer/assets/styles-BBAJDbtu.css×9, out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×1, out/renderer/assets/pptxElementReference-BpYv9E0_.js×1 |
| `bg-tooltip` | 1 | 2 | 4 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `bg-tooltip-tag` | 1 | 2 | 3 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `bg-transparent` | 1 | 6 | 149 | out/renderer/assets/styles-CcuRr74i.js×124, out/renderer/assets/styles-BBAJDbtu.css×20, out/renderer/assets/pptxElementReference-BpYv9E0_.js×2, out/renderer/assets/chart-LsLLVFPz.js×1, out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×1 |
| `bg-violet-300` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `bg-voice-input-surface` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `bg-voice-input-wave` | 1 | 2 | 3 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `bg-warning-surface` | 1 | 2 | 21 | out/renderer/assets/styles-CcuRr74i.js×20, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `bg-workspace-admission-unread` | 1 | 2 | 3 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `bg-yellow-100` | 1 | 1 | 1 | out/renderer/assets/styles-BBAJDbtu.css×1 |
| `bg-zinc-100` | 1 | 1 | 1 | out/renderer/assets/styles-BBAJDbtu.css×1 |
| `bg-zinc-300` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `bg-zinc-950` | 1 | 1 | 1 | out/renderer/assets/styles-BBAJDbtu.css×1 |
| `block` | 1 | 474 | 8798 | out/renderer/assets/cpp-BeeW01Xb.js×1858, out/renderer/assets/cpp-Ct-EveMG.js×1858, out/renderer/assets/asciidoc-BH_gvVng.js×258, out/renderer/assets/asciidoc-Cb5hgJXp.js×258, out/renderer/assets/markdown-D_yophVA.js×254 |
| `blur` | 1 | 21 | 141 | out/renderer/assets/styles-CcuRr74i.js×50, out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js×31, out/renderer/assets/pdf-viewer-DkErNiY0.js×18, out/renderer/assets/styles-BBAJDbtu.css×15, out/renderer/assets/bundle-mjs-C4Qmtn7Y.js×4 |
| `blur-3xl` | 1 | 2 | 5 | out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/styles-CcuRr74i.js×2 |
| `boldsymbol` | 1 | 2 | 12 | out/renderer/assets/katex-Ba_XwKQ9.js×11, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `border` | 1 | 185 | 2988 | out/renderer/assets/styles-CcuRr74i.js×539, out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js×97, out/plugin-sandbox/visualize.css×38, out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js×36, out/renderer/assets/catppuccin-frappe-BtdpTNfC.js×31 |
| `border-0` | 1 | 3 | 66 | out/renderer/assets/styles-CcuRr74i.js×60, out/renderer/assets/styles-BBAJDbtu.css×5, out/renderer/assets/pptxElementReference-BpYv9E0_.js×1 |
| `border-2` | 1 | 2 | 8 | out/renderer/assets/styles-CcuRr74i.js×7, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `border-b-` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `border-b-0` | 1 | 3 | 21 | out/renderer/assets/styles-CcuRr74i.js×14, out/renderer/assets/styles-BBAJDbtu.css×6, out/renderer/assets/AppUsageModelUsagePieChart-DLzIxVrw.js×1 |
| `border-b-2` | 1 | 2 | 2 | out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `border-b-border` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `border-border-hover` | 1 | 4 | 42 | out/renderer/assets/styles-CcuRr74i.js×33, out/renderer/assets/styles-BBAJDbtu.css×7, out/renderer/assets/button-CdMB8iWG.js×1, out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×1 |
| `border-brand` | 1 | 2 | 5 | out/renderer/assets/styles-CcuRr74i.js×4, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `border-card` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `border-card-border` | 1 | 2 | 46 | out/renderer/assets/styles-CcuRr74i.js×45, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `border-collapse` | 1 | 15 | 25 | out/renderer/assets/styles-BBAJDbtu.css×5, out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×2, out/renderer/assets/less-3kz_kZqj.js×2, out/renderer/assets/less-DMvell29.js×2 |
| `border-current` | 1 | 3 | 7 | out/renderer/assets/styles-CcuRr74i.js×5, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `border-dashed` | 1 | 5 | 37 | out/renderer/assets/styles-CcuRr74i.js×33, out/renderer/assets/chart-LsLLVFPz.js×1, out/renderer/assets/parts-72Evqkv6.js×1, out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/usageStatsUiParts-DUom07mj.js×1 |
| `border-dotted` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `border-foreground-subtlest` | 1 | 2 | 15 | out/renderer/assets/styles-CcuRr74i.js×14, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `border-git-added` | 1 | 2 | 3 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `border-git-descendant` | 1 | 2 | 3 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `border-hover` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `border-icon-blue` | 1 | 2 | 7 | out/renderer/assets/styles-CcuRr74i.js×6, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `border-input` | 1 | 3 | 6 | out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/pptxElementReference-BpYv9E0_.js×1 |
| `border-input-border` | 1 | 5 | 52 | out/renderer/assets/styles-CcuRr74i.js×47, out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/pdf-viewer-DkErNiY0.js×1, out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×1, out/renderer/assets/pptxElementReference-BpYv9E0_.js×1 |
| `border-input-border-focused` | 1 | 5 | 45 | out/renderer/assets/styles-CcuRr74i.js×34, out/renderer/assets/styles-BBAJDbtu.css×8, out/renderer/assets/pdf-viewer-DkErNiY0.js×1, out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×1, out/renderer/assets/pptxElementReference-BpYv9E0_.js×1 |
| `border-l` | 1 | 3 | 31 | out/renderer/assets/styles-CcuRr74i.js×25, out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/bundle-mjs-C4Qmtn7Y.js×2 |
| `border-l-0` | 1 | 2 | 8 | out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/styles-CcuRr74i.js×4 |
| `border-l-2` | 1 | 2 | 4 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `border-l-4` | 1 | 2 | 2 | out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `border-popover` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `border-popover-border` | 1 | 4 | 42 | out/renderer/assets/styles-CcuRr74i.js×36, out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×2, out/renderer/assets/pptxElementReference-BpYv9E0_.js×2, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `border-progress-surface-foreground` | 1 | 2 | 3 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `border-r` | 1 | 4 | 15 | out/renderer/assets/styles-CcuRr74i.js×10, out/renderer/assets/bundle-mjs-C4Qmtn7Y.js×2, out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×1 |
| `border-r-0` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `border-remote-docker-border` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `border-remote-ssh-border` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `border-remote-wsl-border` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `border-separate` | 1 | 2 | 4 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `border-sidebar` | 1 | 2 | 3 | out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `border-solid` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `border-spacing-0` | 1 | 2 | 4 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `border-t-` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `border-t-border` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `border-t-transparent` | 1 | 2 | 3 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `border-transparent` | 1 | 5 | 73 | out/renderer/assets/styles-CcuRr74i.js×55, out/renderer/assets/styles-BBAJDbtu.css×12, out/renderer/assets/usageStatsUiParts-DUom07mj.js×3, out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×2, out/renderer/assets/button-CdMB8iWG.js×1 |
| `border-y` | 1 | 3 | 7 | out/renderer/assets/styles-CcuRr74i.js×4, out/renderer/assets/bundle-mjs-C4Qmtn7Y.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `border-zinc-800` | 1 | 1 | 1 | out/renderer/assets/styles-BBAJDbtu.css×1 |
| `bottom-0` | 1 | 2 | 22 | out/renderer/assets/styles-CcuRr74i.js×20, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `bottom-1` | 1 | 3 | 9 | out/renderer/assets/styles-CcuRr74i.js×4, out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js×2 |
| `bottom-2` | 1 | 3 | 8 | out/renderer/assets/styles-CcuRr74i.js×4, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×2, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `bottom-24` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `bottom-3` | 1 | 2 | 6 | out/renderer/assets/styles-CcuRr74i.js×5, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `bottom-4` | 1 | 3 | 10 | out/renderer/assets/styles-CcuRr74i.js×7, out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×1 |
| `bottom-6` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `bottom-full` | 1 | 2 | 4 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `bottom-px` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `box-border` | 1 | 2 | 4 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `boxpad` | 1 | 2 | 2 | out/renderer/assets/katex-Ba_XwKQ9.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `brace-center` | 1 | 2 | 2 | out/renderer/assets/katex-Ba_XwKQ9.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `brace-left` | 1 | 2 | 2 | out/renderer/assets/katex-Ba_XwKQ9.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `brace-right` | 1 | 2 | 2 | out/renderer/assets/katex-Ba_XwKQ9.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `break-all` | 1 | 9 | 72 | out/renderer/assets/styles-CcuRr74i.js×63, out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×1, out/renderer/assets/css-BnjeMrZN.js×1, out/renderer/assets/css-DYLIO3B8.js×1 |
| `break-words` | 1 | 3 | 194 | out/renderer/assets/styles-CcuRr74i.js×189, out/renderer/assets/pptxElementReference-BpYv9E0_.js×3, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `cancel-lap` | 1 | 2 | 2 | out/renderer/assets/katex-Ba_XwKQ9.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `cancel-pad` | 1 | 2 | 2 | out/renderer/assets/katex-Ba_XwKQ9.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `capitalize` | 1 | 17 | 24 | out/renderer/assets/styles-CcuRr74i.js×7, out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/bundle-mjs-C4Qmtn7Y.js×1, out/renderer/assets/css-BnjeMrZN.js×1, out/renderer/assets/css-DYLIO3B8.js×1 |
| `cd-arrow-pad` | 1 | 1 | 1 | out/renderer/assets/styles-BBAJDbtu.css×1 |
| `cd-label-left` | 1 | 1 | 1 | out/renderer/assets/styles-BBAJDbtu.css×1 |
| `cd-label-right` | 1 | 1 | 1 | out/renderer/assets/styles-BBAJDbtu.css×1 |
| `cd-vert-arrow` | 1 | 2 | 2 | out/renderer/assets/katex-Ba_XwKQ9.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `chat-composer-input-surface` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `col-align-c` | 1 | 1 | 1 | out/renderer/assets/styles-BBAJDbtu.css×1 |
| `col-align-l` | 1 | 1 | 1 | out/renderer/assets/styles-BBAJDbtu.css×1 |
| `col-align-r` | 1 | 1 | 1 | out/renderer/assets/styles-BBAJDbtu.css×1 |
| `col-span-2` | 1 | 2 | 16 | out/renderer/assets/styles-CcuRr74i.js×14, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `col-span-3` | 1 | 2 | 4 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×2 |
| `col-span-full` | 1 | 2 | 19 | out/renderer/assets/styles-CcuRr74i.js×18, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `col-start-1` | 1 | 2 | 14 | out/renderer/assets/styles-CcuRr74i.js×12, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `col-start-2` | 1 | 3 | 9 | out/renderer/assets/styles-CcuRr74i.js×6, out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/AppUsageModelUsagePieChart-DLzIxVrw.js×1 |
| `col-start-3` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `collapse` | 1 | 21 | 189 | out/renderer/assets/IntlProvider-Bn0ooiX2.js×130, out/renderer/assets/styles-CcuRr74i.js×18, out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js×10, out/renderer/assets/styles-BBAJDbtu.css×5, out/renderer/assets/bundle-mjs-C4Qmtn7Y.js×2 |
| `column-select` | 1 | 2 | 3 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `composer-thought-bubbles` | 1 | 2 | 3 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `composer-thought-meter-fill` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `content-center` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `content-stretch` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `contents` | 1 | 37 | 173 | out/renderer/assets/styles-CcuRr74i.js×75, out/extension-host/index.js×14, out/host/index.js×11, out/renderer/assets/diffs.worker-CAavpt0L.js×8, out/plugin-sandbox/plugin-sandbox-alias.js×7 |
| `cursor-col-resize` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `cursor-default` | 1 | 2 | 51 | out/renderer/assets/styles-CcuRr74i.js×48, out/renderer/assets/styles-BBAJDbtu.css×3 |
| `cursor-ew-resize` | 1 | 2 | 5 | out/renderer/assets/styles-CcuRr74i.js×4, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `cursor-grab` | 1 | 2 | 8 | out/renderer/assets/styles-CcuRr74i.js×7, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `cursor-grabbing` | 1 | 2 | 11 | out/renderer/assets/styles-CcuRr74i.js×9, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `cursor-help` | 1 | 2 | 3 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `cursor-nesw-resize` | 1 | 2 | 3 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `cursor-not-allowed` | 1 | 4 | 44 | out/renderer/assets/styles-CcuRr74i.js×28, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×9, out/renderer/assets/styles-BBAJDbtu.css×5, out/renderer/assets/pptxElementReference-BpYv9E0_.js×2 |
| `cursor-ns-resize` | 1 | 2 | 4 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `cursor-nwse-resize` | 1 | 2 | 3 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `cursor-pointer` | 1 | 3 | 102 | out/renderer/assets/styles-CcuRr74i.js×91, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×9, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `cursor-row-resize` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `cursor-text` | 1 | 2 | 4 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `cursor-zoom-in` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `data-inset` | 1 | 2 | 16 | out/renderer/assets/styles-CcuRr74i.js×14, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `data-placeholder` | 1 | 2 | 5 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `decoration-dashed` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `decoration-dotted` | 1 | 2 | 6 | out/renderer/assets/styles-CcuRr74i.js×5, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `decoration-foreground-subtle` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `delim-size1` | 1 | 2 | 2 | out/renderer/assets/katex-Ba_XwKQ9.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `delim-size4` | 1 | 2 | 2 | out/renderer/assets/katex-Ba_XwKQ9.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `delimcenter` | 1 | 2 | 2 | out/renderer/assets/katex-Ba_XwKQ9.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `divide-y` | 1 | 4 | 17 | out/renderer/assets/styles-CcuRr74i.js×11, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×3, out/renderer/assets/bundle-mjs-C4Qmtn7Y.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `drop-shadow-none` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `duration-` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `duration-100` | 1 | 3 | 13 | out/renderer/assets/styles-CcuRr74i.js×11, out/renderer/assets/pptxElementReference-BpYv9E0_.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `duration-150` | 1 | 3 | 19 | out/renderer/assets/styles-CcuRr74i.js×17, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `duration-200` | 1 | 4 | 25 | out/renderer/assets/styles-CcuRr74i.js×22, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×1, out/renderer/assets/pptxElementReference-BpYv9E0_.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `duration-300` | 1 | 3 | 8 | out/renderer/assets/styles-CcuRr74i.js×6, out/renderer/assets/parts-72Evqkv6.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `duration-500` | 1 | 2 | 7 | out/renderer/assets/styles-CcuRr74i.js×6, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `ease-in-out` | 1 | 12 | 37 | out/renderer/assets/styles-BBAJDbtu.css×20, out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/chart-LsLLVFPz.js×2, out/renderer/assets/cytoscape.esm-BkOOBMON.js×2, out/renderer/assets/less-3kz_kZqj.js×2 |
| `ease-linear` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `ease-out` | 1 | 13 | 71 | out/renderer/assets/styles-CcuRr74i.js×37, out/renderer/assets/styles-BBAJDbtu.css×19, out/renderer/assets/chart-LsLLVFPz.js×2, out/renderer/assets/cytoscape.esm-BkOOBMON.js×2, out/renderer/assets/less-3kz_kZqj.js×2 |
| `empty` | 1 | 106 | 1765 | out/renderer/assets/IntlProvider-Bn0ooiX2.js×1336, out/renderer/assets/styles-CcuRr74i.js×160, out/host/index.js×39, out/extension-host/index.js×15, out/main/chunk-SRBMBWCI.js×15 |
| `enable-mouse-events` | 1 | 2 | 4 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `eqn-num` | 1 | 2 | 2 | out/renderer/assets/katex-Ba_XwKQ9.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `fade-in` | 1 | 3 | 3 | out/renderer/assets/parts-72Evqkv6.js×1, out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `fade-in-0` | 1 | 3 | 21 | out/renderer/assets/styles-CcuRr74i.js×14, out/renderer/assets/styles-BBAJDbtu.css×6, out/renderer/assets/pptxElementReference-BpYv9E0_.js×1 |
| `fbox` | 1 | 2 | 9 | out/renderer/assets/katex-Ba_XwKQ9.js×8, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `fcolorbox` | 1 | 2 | 6 | out/renderer/assets/katex-Ba_XwKQ9.js×5, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `field-sizing-content` | 1 | 3 | 4 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/pptxElementReference-BpYv9E0_.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `field-sizing-fixed` | 1 | 2 | 6 | out/renderer/assets/styles-CcuRr74i.js×5, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `file-application-more-trigger` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `fill-git-added` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `fill-git-descendant` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `fill-git-modified` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `fill-git-renamed` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `fill-none` | 1 | 2 | 3 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `filter` | 1 | 157 | 3479 | out/renderer/assets/styles-CcuRr74i.js×1036, out/host/index.js×518, out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js×174, out/renderer/assets/IntlProvider-Bn0ooiX2.js×124, out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js×112 |
| `first-letter` | 1 | 11 | 13 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/bundle-mjs-C4Qmtn7Y.js×1, out/renderer/assets/css-BnjeMrZN.js×1, out/renderer/assets/css-DYLIO3B8.js×1 |
| `fixed` | 1 | 51 | 153 | out/renderer/assets/styles-CcuRr74i.js×39, out/renderer/assets/pptxElementReference-BpYv9E0_.js×15, out/plugin-sandbox/vendor/floating-ui-dom-1.7.4.min.js×9, out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js×7, out/renderer/assets/styles-BBAJDbtu.css×5 |
| `fleqn` | 1 | 2 | 4 | out/renderer/assets/katex-Ba_XwKQ9.js×3, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `flex` | 1 | 55 | 2300 | out/renderer/assets/styles-CcuRr74i.js×1994, out/renderer/assets/styles-BBAJDbtu.css×65, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×34, out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js×31, out/main/index.js×23 |
| `flex-1` | 1 | 12 | 505 | out/renderer/assets/styles-CcuRr74i.js×481, out/renderer/assets/styles-BBAJDbtu.css×8, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×4, out/renderer/assets/pptxElementReference-BpYv9E0_.js×3, out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×2 |
| `flex-auto` | 1 | 2 | 5 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `flex-col` | 1 | 7 | 502 | out/renderer/assets/styles-CcuRr74i.js×469, out/renderer/assets/styles-BBAJDbtu.css×11, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×9, out/renderer/assets/pptxElementReference-BpYv9E0_.js×7, out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×4 |
| `flex-col-reverse` | 1 | 2 | 5 | out/renderer/assets/styles-CcuRr74i.js×4, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `flex-grow` | 1 | 10 | 17 | out/renderer/assets/styles-BBAJDbtu.css×6, out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/css-BnjeMrZN.js×1, out/renderer/assets/css-DYLIO3B8.js×1, out/renderer/assets/less-3kz_kZqj.js×1 |
| `flex-initial` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `flex-none` | 1 | 3 | 20 | out/renderer/assets/styles-CcuRr74i.js×15, out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/usageStatsUiParts-DUom07mj.js×1 |
| `flex-nowrap` | 1 | 2 | 13 | out/renderer/assets/styles-CcuRr74i.js×9, out/renderer/assets/styles-BBAJDbtu.css×4 |
| `flex-row` | 1 | 2 | 36 | out/renderer/assets/styles-CcuRr74i.js×30, out/renderer/assets/styles-BBAJDbtu.css×6 |
| `flex-wrap` | 1 | 16 | 291 | out/renderer/assets/styles-CcuRr74i.js×260, out/renderer/assets/styles-BBAJDbtu.css×16, out/plugin-sandbox/visualize.css×2, out/main/index.js×1, out/renderer/assets/AppUsageDailyModelTrendChart-LkxD38Hi.js×1 |
| `flow-root` | 1 | 6 | 9 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/bundle-mjs-C4Qmtn7Y.js×1, out/renderer/assets/css-BnjeMrZN.js×1, out/renderer/assets/css-DYLIO3B8.js×1 |
| `font-bold` | 1 | 2 | 4 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `font-medium` | 1 | 12 | 612 | out/renderer/assets/styles-CcuRr74i.js×584, out/renderer/assets/pptxElementReference-BpYv9E0_.js×7, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×4, out/renderer/assets/chart-LsLLVFPz.js×3, out/renderer/assets/styles-BBAJDbtu.css×3 |
| `font-mono` | 1 | 12 | 402 | out/renderer/assets/styles-CcuRr74i.js×373, out/renderer/assets/styles-BBAJDbtu.css×8, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×6, out/renderer/assets/AppUsageModelUsagePieChart-DLzIxVrw.js×4, out/plugin-sandbox/visualize.css×2 |
| `font-normal` | 1 | 2 | 100 | out/renderer/assets/styles-CcuRr74i.js×98, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `font-sans` | 1 | 5 | 44 | out/renderer/assets/styles-CcuRr74i.js×27, out/renderer/assets/styles-BBAJDbtu.css×11, out/plugin-sandbox/visualize.css×4, out/plugin-sandbox/gen-ui.js×1, out/plugin-sandbox/plugin-sandbox-alias.js×1 |
| `font-semibold` | 1 | 4 | 107 | out/renderer/assets/styles-CcuRr74i.js×95, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×9, out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/AppUsageModelUsagePieChart-DLzIxVrw.js×1 |
| `font-smoothing-enabled` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `from-popover` | 1 | 2 | 3 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `from-transparent` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `gap-3` | 1 | 7 | 343 | out/renderer/assets/styles-CcuRr74i.js×334, out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/AppUsageDailyModelTrendChart-LkxD38Hi.js×1, out/renderer/assets/AppUsageModelUsagePieChart-DLzIxVrw.js×1, out/renderer/assets/CodingPlanUsageLineChart-DFsqMYV2.js×1 |
| `gap-3000` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `gap-3001` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `gap-4` | 1 | 5 | 84 | out/renderer/assets/styles-CcuRr74i.js×76, out/renderer/assets/pptxElementReference-BpYv9E0_.js×3, out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/AppUsageModelUsagePieChart-DLzIxVrw.js×1, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×1 |
| `gap-5` | 1 | 2 | 23 | out/renderer/assets/styles-CcuRr74i.js×22, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `gap-6` | 1 | 2 | 17 | out/renderer/assets/styles-CcuRr74i.js×16, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `gap-7` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `gap-8` | 1 | 3 | 5 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/CodingPlanUsageBarChart-C5YIM3jq.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `gap-px` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `gap-x-0` | 1 | 2 | 5 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `gap-x-2` | 1 | 3 | 36 | out/renderer/assets/styles-CcuRr74i.js×34, out/renderer/assets/AppUsageModelUsagePieChart-DLzIxVrw.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `gap-x-4` | 1 | 2 | 16 | out/renderer/assets/styles-CcuRr74i.js×14, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `gap-x-5` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `gap-x-6` | 1 | 2 | 3 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `gap-x-8` | 1 | 2 | 5 | out/renderer/assets/styles-CcuRr74i.js×4, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `gap-y-0` | 1 | 2 | 10 | out/renderer/assets/styles-CcuRr74i.js×9, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `gap-y-2` | 1 | 4 | 16 | out/renderer/assets/styles-CcuRr74i.js×13, out/renderer/assets/AppUsageDailyModelTrendChart-LkxD38Hi.js×1, out/renderer/assets/CodingPlanUsageLineChart-DFsqMYV2.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `gap-y-3` | 1 | 2 | 4 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×2 |
| `gap-y-4` | 1 | 2 | 6 | out/renderer/assets/styles-CcuRr74i.js×5, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `grayscale` | 1 | 17 | 26 | out/renderer/assets/bundle-mjs-C4Qmtn7Y.js×2, out/renderer/assets/css-BnjeMrZN.js×2, out/renderer/assets/css-DYLIO3B8.js×2, out/renderer/assets/less-3kz_kZqj.js×2, out/renderer/assets/less-DMvell29.js×2 |
| `grid` | 1 | 30 | 404 | out/renderer/assets/styles-CcuRr74i.js×224, out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js×35, out/renderer/assets/architectureDiagram-Q4EWVU46-2OnQGAF4.js×28, out/renderer/assets/cose-bilkent-S5V4N54A-8xUWcAPK.js×27, out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js×27 |
| `grid-cols-1` | 1 | 2 | 29 | out/renderer/assets/styles-CcuRr74i.js×26, out/renderer/assets/styles-BBAJDbtu.css×3 |
| `grid-cols-10` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `grid-cols-2` | 1 | 3 | 52 | out/renderer/assets/styles-CcuRr74i.js×44, out/renderer/assets/styles-BBAJDbtu.css×7, out/renderer/assets/AppUsageModelUsagePieChart-DLzIxVrw.js×1 |
| `grid-cols-3` | 1 | 2 | 17 | out/renderer/assets/styles-CcuRr74i.js×10, out/renderer/assets/styles-BBAJDbtu.css×7 |
| `grid-cols-4` | 1 | 2 | 4 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×2 |
| `grid-cols-6` | 1 | 2 | 4 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×2 |
| `grid-cols-7` | 1 | 2 | 4 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `grid-cols-8` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `grid-cols-subgrid` | 1 | 2 | 10 | out/renderer/assets/styles-CcuRr74i.js×9, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `grid-rows-none` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `group-data-selected` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `grow` | 1 | 12 | 17 | out/renderer/assets/bundle-mjs-C4Qmtn7Y.js×3, out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/wasm-Bu84OYbx.js×2, out/renderer/assets/wasm-rrh7z8ID.js×2, out/renderer/assets/applescript-B0VN_RDr.js×1 |
| `grow-0` | 1 | 1 | 1 | out/renderer/assets/styles-BBAJDbtu.css×1 |
| `h-10` | 1 | 5 | 68 | out/renderer/assets/styles-CcuRr74i.js×55, out/renderer/assets/architectureDiagram-Q4EWVU46-2OnQGAF4.js×6, out/renderer/assets/chunk-5FUZZQ4R-CfDKbOOR.js×3, out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/material-icons/travis.svg×1 |
| `h-11` | 1 | 2 | 5 | out/renderer/assets/styles-CcuRr74i.js×4, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `h-12` | 1 | 2 | 25 | out/renderer/assets/styles-CcuRr74i.js×23, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `h-14` | 1 | 4 | 7 | out/renderer/assets/styles-CcuRr74i.js×4, out/renderer/assets/ArtifactChartView-DCqbxCEu.js×1, out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/material-icons/sentry.svg×1 |
| `h-24` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `h-29` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `h-32` | 1 | 2 | 5 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `h-4` | 1 | 46 | 106 | out/renderer/assets/styles-CcuRr74i.js×38, out/plugin-sandbox/vendor/lucide-1.17.0.js×21, out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/table-columns-split-DHSUuKvm.js×2, out/renderer/material-icons/travis.svg×2 |
| `h-40` | 1 | 3 | 5 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/katex-Ba_XwKQ9.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `h-5` | 1 | 35 | 101 | out/renderer/assets/styles-CcuRr74i.js×42, out/plugin-sandbox/vendor/lucide-1.17.0.js×18, out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×2, out/renderer/assets/pptxElementReference-BpYv9E0_.js×2, out/renderer/assets/scroll-text-BxPzay0i.js×2 |
| `h-52` | 1 | 2 | 3 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `h-56` | 1 | 4 | 6 | out/renderer/assets/AppUsageModelUsagePieChart-DLzIxVrw.js×2, out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/ArtifactChartView-DCqbxCEu.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `h-6` | 1 | 41 | 105 | out/renderer/assets/styles-CcuRr74i.js×40, out/plugin-sandbox/vendor/lucide-1.17.0.js×22, out/renderer/assets/pptxElementReference-BpYv9E0_.js×3, out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/button-CdMB8iWG.js×1 |
| `h-60` | 1 | 2 | 2 | out/renderer/assets/AppUsageDailyModelTrendChart-LkxD38Hi.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `h-64` | 1 | 6 | 8 | out/renderer/assets/AppUsageModelUsagePieChart-DLzIxVrw.js×2, out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/CodingPlanUsageBarChart-C5YIM3jq.js×1, out/renderer/assets/CodingPlanUsageLineChart-DFsqMYV2.js×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `h-7` | 1 | 36 | 146 | out/renderer/assets/styles-CcuRr74i.js×87, out/plugin-sandbox/vendor/lucide-1.17.0.js×20, out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/pptxElementReference-BpYv9E0_.js×2, out/renderer/assets/usageStatsUiParts-DUom07mj.js×2 |
| `h-8` | 1 | 13 | 103 | out/renderer/assets/styles-CcuRr74i.js×77, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×5, out/plugin-sandbox/vendor/lucide-1.17.0.js×4, out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/timeline-BJ7WJwfq.js×3 |
| `h-9` | 1 | 10 | 80 | out/renderer/assets/styles-CcuRr74i.js×68, out/plugin-sandbox/vendor/lucide-1.17.0.js×3, out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/folder-pen-C4dBABpt.js×1, out/renderer/assets/settings-2-CUKYpF-K.js×1 |
| `h-96` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `h-auto` | 1 | 3 | 52 | out/renderer/assets/styles-CcuRr74i.js×44, out/renderer/assets/styles-BBAJDbtu.css×7, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×1 |
| `h-dvh` | 1 | 2 | 7 | out/renderer/assets/styles-CcuRr74i.js×6, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `h-full` | 1 | 12 | 224 | out/renderer/assets/styles-CcuRr74i.js×203, out/renderer/assets/styles-BBAJDbtu.css×5, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×3, out/renderer/assets/pptxElementReference-BpYv9E0_.js×2, out/renderer/assets/previewPaneOfficeDocxContent-BdrP7BMq.js×2 |
| `h-px` | 1 | 2 | 44 | out/renderer/assets/styles-CcuRr74i.js×41, out/renderer/assets/styles-BBAJDbtu.css×3 |
| `h-screen` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `halfarrow-left` | 1 | 2 | 2 | out/renderer/assets/katex-Ba_XwKQ9.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `halfarrow-right` | 1 | 2 | 2 | out/renderer/assets/katex-Ba_XwKQ9.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `hidden` | 1 | 65 | 945 | out/renderer/assets/styles-CcuRr74i.js×266, out/renderer/assets/chunk-K5T4RW27-Dn_3XEkf.js×178, out/renderer/assets/styles-BBAJDbtu.css×101, out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js×77, out/renderer/assets/pdf-viewer-DkErNiY0.js×54 |
| `hide-tail` | 1 | 2 | 4 | out/renderer/assets/katex-Ba_XwKQ9.js×3, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `highspeed-particle-canvas` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `highspeed-share-dialog__benefit` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `highspeed-share-dialog__chart` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `highspeed-share-dialog__chart-bars--baseline` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `highspeed-share-dialog__chart-bars--fast` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `highspeed-share-dialog__header` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `highspeed-share-dialog__metric-label` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `highspeed-share-dialog__metric-suffix` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `highspeed-share-dialog__metric-value` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `highspeed-share-dialog__noise` | 1 | 2 | 3 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `highspeed-share-dialog__noise--dark` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `highspeed-share-dialog__noise--light` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `highspeed-share-dialog__overlay` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `highspeed-share-dialog__pill` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `highspeed-share-dialog__stats-header` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `highspeed-sidebar-share-card` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `highspeed-sidebar-share-card-frame` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `highspeed-sidebar-share-card__background` | 1 | 2 | 3 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `highspeed-sidebar-share-card__background--dark` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `highspeed-sidebar-share-card__background--light` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `highspeed-sidebar-share-card__content` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `highspeed-sidebar-share-card__description` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `highspeed-sidebar-share-card__model` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `highspeed-sidebar-share-card__model-icon` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `highspeed-sidebar-share-card__title` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `highspeed-sidebar-share-card__wordmark` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `inline` | 1 | 265 | 1132 | out/renderer/assets/cpp-BeeW01Xb.js×114, out/renderer/assets/cpp-Ct-EveMG.js×114, out/renderer/assets/styles-CcuRr74i.js×105, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×47, out/renderer/assets/chunk-U2HBQHQK-DKmHY0RG.js×43 |
| `inline-block` | 1 | 17 | 83 | out/renderer/assets/styles-BBAJDbtu.css×23, out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js×20, out/renderer/assets/styles-CcuRr74i.js×16, out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js×4, out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js×4 |
| `inline-flex` | 1 | 12 | 329 | out/renderer/assets/styles-CcuRr74i.js×268, out/renderer/assets/styles-BBAJDbtu.css×30, out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js×16, out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js×6, out/plugin-sandbox/visualize.css×2 |
| `inline-grid` | 1 | 5 | 8 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/bundle-mjs-C4Qmtn7Y.js×1, out/renderer/assets/css-BnjeMrZN.js×1, out/renderer/assets/css-DYLIO3B8.js×1 |
| `inset-0` | 1 | 5 | 89 | out/renderer/assets/styles-CcuRr74i.js×79, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×4, out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×2, out/renderer/assets/AppUsageModelUsagePieChart-DLzIxVrw.js×1 |
| `inset-3` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `inset-x-0` | 1 | 2 | 26 | out/renderer/assets/styles-CcuRr74i.js×23, out/renderer/assets/styles-BBAJDbtu.css×3 |
| `inset-x-1` | 1 | 2 | 4 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×2 |
| `inset-x-14` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `inset-x-3` | 1 | 2 | 4 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×2 |
| `inset-x-4` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `inset-x-px` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `inset-y-0` | 1 | 3 | 27 | out/renderer/assets/styles-CcuRr74i.js×22, out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/pptxElementReference-BpYv9E0_.js×1 |
| `inset-y-px` | 1 | 2 | 4 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×2 |
| `invisible` | 1 | 7 | 45 | out/renderer/assets/styles-CcuRr74i.js×21, out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js×16, out/renderer/assets/flowDiagram-DWJPFMVM-C9VHdESC.js×4, out/renderer/assets/blockDiagram-DXYQGD6D-DfoWMb5R.js×1, out/renderer/assets/bundle-mjs-C4Qmtn7Y.js×1 |
| `is-sweep-active` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `isolate` | 1 | 14 | 33 | out/renderer/assets/styles-CcuRr74i.js×11, out/renderer/assets/styles-BBAJDbtu.css×7, out/plugin-sandbox/visualize.css×2, out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js×2, out/renderer/material-icons/python-misc.svg×2 |
| `italic` | 1 | 197 | 1448 | out/renderer/assets/night-owl-Bhbqobtr.js×27, out/renderer/assets/night-owl-yimWKU8t.js×27, out/renderer/assets/night-owl-light-C0FVu_RJ.js×26, out/renderer/assets/night-owl-light-T2sbpfps.js×26, out/renderer/assets/catppuccin-frappe-BtdpTNfC.js×24 |
| `items-baseline` | 1 | 7 | 63 | out/renderer/assets/styles-CcuRr74i.js×55, out/renderer/assets/CodingPlanUsageBarChart-C5YIM3jq.js×2, out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/AppUsageDailyModelTrendChart-LkxD38Hi.js×1, out/renderer/assets/AppUsageModelUsagePieChart-DLzIxVrw.js×1 |
| `items-center` | 1 | 14 | 1586 | out/renderer/assets/styles-CcuRr74i.js×1525, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×23, out/renderer/assets/styles-BBAJDbtu.css×8, out/renderer/assets/pptxElementReference-BpYv9E0_.js×7, out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×4 |
| `items-end` | 1 | 4 | 15 | out/renderer/assets/styles-CcuRr74i.js×11, out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/chart-LsLLVFPz.js×1, out/renderer/assets/pptxElementReference-BpYv9E0_.js×1 |
| `items-start` | 1 | 5 | 134 | out/renderer/assets/styles-CcuRr74i.js×126, out/renderer/assets/pptxElementReference-BpYv9E0_.js×3, out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/chart-LsLLVFPz.js×1, out/renderer/assets/parts-72Evqkv6.js×1 |
| `items-stretch` | 1 | 3 | 7 | out/renderer/assets/styles-CcuRr74i.js×4, out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/chart-LsLLVFPz.js×1 |
| `justify-between` | 1 | 8 | 213 | out/renderer/assets/styles-CcuRr74i.js×204, out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/AppUsageDailyModelTrendChart-LkxD38Hi.js×1, out/renderer/assets/AppUsageModelUsagePieChart-DLzIxVrw.js×1, out/renderer/assets/CodingPlanUsageBarChart-C5YIM3jq.js×1 |
| `justify-center` | 1 | 11 | 389 | out/renderer/assets/styles-CcuRr74i.js×357, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×14, out/renderer/assets/styles-BBAJDbtu.css×8, out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×2, out/renderer/assets/pptxElementReference-BpYv9E0_.js×2 |
| `justify-center-safe` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `justify-end` | 1 | 4 | 97 | out/renderer/assets/styles-CcuRr74i.js×88, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×4, out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×1 |
| `justify-self-end` | 1 | 2 | 6 | out/renderer/assets/styles-CcuRr74i.js×5, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `justify-self-start` | 1 | 2 | 5 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `justify-start` | 1 | 3 | 58 | out/renderer/assets/styles-CcuRr74i.js×54, out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×1 |
| `justify-stretch` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `katex-mathml` | 1 | 2 | 2 | out/renderer/assets/katex-Ba_XwKQ9.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `katex-version` | 1 | 1 | 1 | out/renderer/assets/styles-BBAJDbtu.css×1 |
| `large-op` | 1 | 2 | 2 | out/renderer/assets/katex-Ba_XwKQ9.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `leading-3` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `leading-5` | 1 | 3 | 167 | out/renderer/assets/styles-CcuRr74i.js×161, out/renderer/assets/pptxElementReference-BpYv9E0_.js×3, out/renderer/assets/styles-BBAJDbtu.css×3 |
| `leading-6` | 1 | 2 | 39 | out/renderer/assets/styles-CcuRr74i.js×37, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `leading-7` | 1 | 1 | 1 | out/renderer/assets/styles-BBAJDbtu.css×1 |
| `leading-none` | 1 | 3 | 57 | out/renderer/assets/styles-CcuRr74i.js×55, out/renderer/assets/chart-LsLLVFPz.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `leading-normal` | 1 | 2 | 20 | out/renderer/assets/styles-CcuRr74i.js×16, out/renderer/assets/styles-BBAJDbtu.css×4 |
| `leading-relaxed` | 1 | 2 | 35 | out/renderer/assets/styles-CcuRr74i.js×23, out/renderer/assets/styles-BBAJDbtu.css×12 |
| `leading-snug` | 1 | 3 | 13 | out/renderer/assets/styles-CcuRr74i.js×8, out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/pptxElementReference-BpYv9E0_.js×1 |
| `leading-tight` | 1 | 2 | 8 | out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/styles-CcuRr74i.js×4 |
| `left-3` | 1 | 2 | 5 | out/renderer/assets/styles-CcuRr74i.js×4, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `left-4` | 1 | 4 | 10 | out/renderer/assets/styles-CcuRr74i.js×7, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×1, out/renderer/assets/pptxElementReference-BpYv9E0_.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `left-5` | 1 | 2 | 5 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `left-auto` | 1 | 2 | 4 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×2 |
| `left-px` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `leqno` | 1 | 2 | 14 | out/renderer/assets/katex-Ba_XwKQ9.js×13, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `line-clamp-1` | 1 | 2 | 6 | out/renderer/assets/styles-CcuRr74i.js×4, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `line-clamp-2` | 1 | 2 | 26 | out/renderer/assets/styles-CcuRr74i.js×25, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `line-clamp-3` | 1 | 2 | 8 | out/renderer/assets/styles-CcuRr74i.js×7, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `line-clamp-4` | 1 | 2 | 4 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×2 |
| `line-clamp-6` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `line-clamp-none` | 1 | 1 | 1 | out/renderer/assets/styles-BBAJDbtu.css×1 |
| `line-through` | 1 | 17 | 30 | out/renderer/assets/styles-CcuRr74i.js×7, out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js×4, out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js×3, out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/bundle-mjs-C4Qmtn7Y.js×1 |
| `list-decimal` | 1 | 3 | 5 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `list-disc` | 1 | 3 | 6 | out/renderer/assets/styles-CcuRr74i.js×4, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `list-inside` | 1 | 3 | 4 | out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×2, out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `list-item` | 1 | 11 | 13 | out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/bundle-mjs-C4Qmtn7Y.js×1, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×1, out/renderer/assets/css-BnjeMrZN.js×1, out/renderer/assets/css-DYLIO3B8.js×1 |
| `list-none` | 1 | 2 | 6 | out/renderer/assets/styles-CcuRr74i.js×5, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `list-outside` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `live-region` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `lowercase` | 1 | 31 | 100 | out/renderer/assets/chunk-XPW4576I-DhwJNj0o.js×10, out/extension-host/index.js×9, out/scheduler/index.js×9, out/host/chunk-LKZBOKT2.js×8, out/main/chunk-2UP6ZT6J.js×8 |
| `m-0` | 1 | 2 | 9 | out/renderer/assets/styles-CcuRr74i.js×8, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `m-1` | 1 | 38 | 57 | out/renderer/assets/styles-CcuRr74i.js×8, out/renderer/assets/architectureDiagram-Q4EWVU46-2OnQGAF4.js×3, out/renderer/assets/cytoscape.esm-BkOOBMON.js×3, out/renderer/assets/styles-BBAJDbtu.css×3, out/host/index.js×2 |
| `m-2` | 1 | 26 | 27 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/pptxElementReference-BpYv9E0_.js×1, out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/material-icons/autohotkey.svg×1, out/renderer/material-icons/folder-ansible.svg×1 |
| `m-3` | 1 | 19 | 20 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/material-icons/css-map.svg×1, out/renderer/material-icons/css.svg×1, out/renderer/material-icons/drizzle.svg×1 |
| `m-4` | 1 | 24 | 25 | out/renderer/material-icons/travis.svg×2, out/plugin-sandbox/vendor/lucide-1.17.0.js×1, out/renderer/assets/ice-cream-bowl-D6HKzM6F.js×1, out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `m-auto` | 1 | 2 | 3 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `mainrm` | 1 | 1 | 1 | out/renderer/assets/styles-BBAJDbtu.css×1 |
| `mathbb` | 1 | 2 | 15 | out/renderer/assets/katex-Ba_XwKQ9.js×14, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `mathbf` | 1 | 2 | 10 | out/renderer/assets/katex-Ba_XwKQ9.js×9, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `mathboldfrak` | 1 | 2 | 3 | out/renderer/assets/katex-Ba_XwKQ9.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `mathboldsf` | 1 | 2 | 4 | out/renderer/assets/katex-Ba_XwKQ9.js×3, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `mathcal` | 1 | 2 | 4 | out/renderer/assets/katex-Ba_XwKQ9.js×3, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `mathfrak` | 1 | 2 | 10 | out/renderer/assets/katex-Ba_XwKQ9.js×9, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `mathit` | 1 | 2 | 16 | out/renderer/assets/katex-Ba_XwKQ9.js×15, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `mathitsf` | 1 | 2 | 3 | out/renderer/assets/katex-Ba_XwKQ9.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `mathnormal` | 1 | 2 | 8 | out/renderer/assets/katex-Ba_XwKQ9.js×7, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `mathrm` | 1 | 2 | 20 | out/renderer/assets/katex-Ba_XwKQ9.js×19, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `mathscr` | 1 | 2 | 13 | out/renderer/assets/katex-Ba_XwKQ9.js×12, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `mathsf` | 1 | 2 | 7 | out/renderer/assets/katex-Ba_XwKQ9.js×6, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `mathsfit` | 1 | 2 | 4 | out/renderer/assets/katex-Ba_XwKQ9.js×3, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `mathtt` | 1 | 2 | 7 | out/renderer/assets/katex-Ba_XwKQ9.js×6, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `max-h-128` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `max-h-168` | 1 | 2 | 4 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `max-h-24` | 1 | 2 | 5 | out/renderer/assets/styles-CcuRr74i.js×4, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `max-h-25` | 1 | 2 | 3 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `max-h-32` | 1 | 3 | 5 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `max-h-36` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `max-h-39` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `max-h-40` | 1 | 2 | 10 | out/renderer/assets/styles-CcuRr74i.js×9, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `max-h-48` | 1 | 2 | 4 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `max-h-50` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `max-h-56` | 1 | 2 | 9 | out/renderer/assets/styles-CcuRr74i.js×8, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `max-h-60` | 1 | 2 | 22 | out/renderer/assets/styles-CcuRr74i.js×21, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `max-h-64` | 1 | 2 | 13 | out/renderer/assets/styles-CcuRr74i.js×12, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `max-h-72` | 1 | 2 | 22 | out/renderer/assets/styles-CcuRr74i.js×21, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `max-h-80` | 1 | 2 | 13 | out/renderer/assets/styles-CcuRr74i.js×12, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `max-h-90` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `max-h-96` | 1 | 2 | 4 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `max-h-dvh` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `max-h-full` | 1 | 2 | 7 | out/renderer/assets/styles-CcuRr74i.js×6, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `max-h-none` | 1 | 2 | 7 | out/renderer/assets/styles-CcuRr74i.js×4, out/renderer/assets/styles-BBAJDbtu.css×3 |
| `max-w-0` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `max-w-1` | 1 | 3 | 4 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/pptxElementReference-BpYv9E0_.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `max-w-100` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `max-w-12` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `max-w-14` | 1 | 2 | 2 | out/renderer/assets/pptxElementReference-BpYv9E0_.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `max-w-20` | 1 | 2 | 3 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `max-w-24` | 1 | 2 | 4 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `max-w-25` | 1 | 2 | 3 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `max-w-28` | 1 | 2 | 4 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `max-w-2xl` | 1 | 2 | 18 | out/renderer/assets/styles-CcuRr74i.js×16, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `max-w-32` | 1 | 2 | 7 | out/renderer/assets/styles-CcuRr74i.js×6, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `max-w-36` | 1 | 2 | 4 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `max-w-39` | 1 | 2 | 3 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `max-w-3xl` | 1 | 2 | 5 | out/renderer/assets/styles-CcuRr74i.js×4, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `max-w-40` | 1 | 2 | 10 | out/renderer/assets/styles-CcuRr74i.js×9, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `max-w-44` | 1 | 2 | 3 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `max-w-48` | 1 | 3 | 10 | out/renderer/assets/styles-CcuRr74i.js×7, out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js×1 |
| `max-w-4xl` | 1 | 2 | 11 | out/renderer/assets/styles-CcuRr74i.js×10, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `max-w-52` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `max-w-56` | 1 | 2 | 6 | out/renderer/assets/styles-CcuRr74i.js×5, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `max-w-5xl` | 1 | 2 | 11 | out/renderer/assets/styles-CcuRr74i.js×10, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `max-w-60` | 1 | 2 | 5 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `max-w-64` | 1 | 3 | 15 | out/renderer/assets/styles-CcuRr74i.js×13, out/renderer/assets/AppUsageModelUsagePieChart-DLzIxVrw.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `max-w-6xl` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `max-w-72` | 1 | 3 | 7 | out/renderer/assets/styles-CcuRr74i.js×4, out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/AppUsageModelUsagePieChart-DLzIxVrw.js×1 |
| `max-w-80` | 1 | 2 | 5 | out/renderer/assets/styles-CcuRr74i.js×4, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `max-w-84` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `max-w-96` | 1 | 3 | 5 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/CodingPlanUsageBarChart-C5YIM3jq.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `max-w-fit` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `max-w-full` | 1 | 4 | 125 | out/renderer/assets/styles-CcuRr74i.js×117, out/renderer/assets/styles-BBAJDbtu.css×5, out/renderer/assets/AppUsageModelUsagePieChart-DLzIxVrw.js×2, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×1 |
| `max-w-lg` | 1 | 2 | 16 | out/renderer/assets/styles-CcuRr74i.js×14, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `max-w-md` | 1 | 3 | 23 | out/renderer/assets/styles-CcuRr74i.js×20, out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×1 |
| `max-w-none` | 1 | 2 | 26 | out/renderer/assets/styles-CcuRr74i.js×19, out/renderer/assets/styles-BBAJDbtu.css×7 |
| `max-w-sm` | 1 | 2 | 12 | out/renderer/assets/styles-CcuRr74i.js×10, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `max-w-xl` | 1 | 2 | 20 | out/renderer/assets/styles-CcuRr74i.js×17, out/renderer/assets/styles-BBAJDbtu.css×3 |
| `max-w-xs` | 1 | 2 | 4 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×2 |
| `mb-` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `mb-0` | 1 | 3 | 14 | out/renderer/assets/styles-CcuRr74i.js×9, out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×2 |
| `mb-10` | 1 | 2 | 3 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `mb-3` | 1 | 5 | 28 | out/renderer/assets/styles-CcuRr74i.js×24, out/renderer/assets/AppUsageDailyModelTrendChart-LkxD38Hi.js×1, out/renderer/assets/ArtifactChartView-DCqbxCEu.js×1, out/renderer/assets/CodingPlanUsageLineChart-DFsqMYV2.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `mb-4` | 1 | 2 | 15 | out/renderer/assets/styles-CcuRr74i.js×13, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `mb-6` | 1 | 2 | 6 | out/renderer/assets/styles-CcuRr74i.js×5, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `min-h-0` | 1 | 8 | 246 | out/renderer/assets/styles-CcuRr74i.js×228, out/renderer/assets/styles-BBAJDbtu.css×6, out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js×3, out/renderer/assets/pdf-viewer-DkErNiY0.js×2, out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×2 |
| `min-h-1` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `min-h-10` | 1 | 3 | 11 | out/renderer/assets/styles-CcuRr74i.js×9, out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `min-h-11` | 1 | 2 | 12 | out/renderer/assets/styles-CcuRr74i.js×10, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `min-h-12` | 1 | 2 | 8 | out/renderer/assets/styles-CcuRr74i.js×7, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `min-h-13` | 1 | 2 | 5 | out/renderer/assets/styles-CcuRr74i.js×4, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `min-h-14` | 1 | 2 | 3 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `min-h-16` | 1 | 4 | 6 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×1, out/renderer/assets/pptxElementReference-BpYv9E0_.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `min-h-2` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `min-h-20` | 1 | 2 | 8 | out/renderer/assets/styles-CcuRr74i.js×7, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `min-h-24` | 1 | 2 | 4 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `min-h-28` | 1 | 3 | 8 | out/renderer/assets/styles-CcuRr74i.js×6, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `min-h-29` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `min-h-32` | 1 | 2 | 9 | out/renderer/assets/styles-CcuRr74i.js×8, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `min-h-36` | 1 | 2 | 3 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `min-h-39` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `min-h-4` | 1 | 2 | 14 | out/renderer/assets/styles-CcuRr74i.js×12, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `min-h-40` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `min-h-48` | 1 | 2 | 4 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `min-h-5` | 1 | 2 | 15 | out/renderer/assets/styles-CcuRr74i.js×12, out/renderer/assets/styles-BBAJDbtu.css×3 |
| `min-h-56` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `min-h-6` | 1 | 2 | 4 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `min-h-64` | 1 | 2 | 5 | out/renderer/assets/styles-CcuRr74i.js×4, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `min-h-7` | 1 | 2 | 21 | out/renderer/assets/styles-CcuRr74i.js×20, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `min-h-72` | 1 | 2 | 4 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×2 |
| `min-h-8` | 1 | 2 | 35 | out/renderer/assets/styles-CcuRr74i.js×34, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `min-h-9` | 1 | 2 | 10 | out/renderer/assets/styles-CcuRr74i.js×8, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `min-h-dvh` | 1 | 2 | 4 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `min-h-full` | 1 | 3 | 16 | out/renderer/assets/styles-CcuRr74i.js×14, out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `min-h-lh` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `min-h-screen` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `min-w-10` | 1 | 3 | 10 | out/renderer/assets/styles-CcuRr74i.js×8, out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `min-w-12` | 1 | 2 | 3 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `min-w-14` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `min-w-15` | 1 | 2 | 3 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `min-w-16` | 1 | 2 | 3 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `min-w-2` | 1 | 2 | 4 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `min-w-20` | 1 | 2 | 5 | out/renderer/assets/styles-CcuRr74i.js×4, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `min-w-24` | 1 | 2 | 7 | out/renderer/assets/styles-CcuRr74i.js×6, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `min-w-28` | 1 | 2 | 4 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×2 |
| `min-w-3` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `min-w-32` | 1 | 3 | 15 | out/renderer/assets/styles-CcuRr74i.js×12, out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/chart-LsLLVFPz.js×1 |
| `min-w-36` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `min-w-40` | 1 | 2 | 7 | out/renderer/assets/styles-CcuRr74i.js×6, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `min-w-44` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `min-w-48` | 1 | 2 | 3 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `min-w-5` | 1 | 2 | 4 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `min-w-50` | 1 | 2 | 4 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `min-w-52` | 1 | 2 | 4 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `min-w-6` | 1 | 2 | 3 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `min-w-64` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `min-w-7` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `min-w-72` | 1 | 2 | 2 | out/renderer/assets/CodingPlanUsageBarChart-C5YIM3jq.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `min-w-8` | 1 | 2 | 7 | out/renderer/assets/styles-CcuRr74i.js×6, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `min-w-full` | 1 | 3 | 8 | out/renderer/assets/styles-CcuRr74i.js×6, out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `min-w-max` | 1 | 3 | 7 | out/renderer/assets/styles-CcuRr74i.js×4, out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `min-w-min` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `mix-blend-multiply` | 1 | 2 | 4 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `mix-blend-screen` | 1 | 2 | 6 | out/renderer/assets/styles-CcuRr74i.js×5, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `ml-0` | 1 | 2 | 10 | out/renderer/assets/styles-CcuRr74i.js×7, out/renderer/assets/styles-BBAJDbtu.css×3 |
| `ml-13` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `ml-3` | 1 | 2 | 3 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `ml-4` | 1 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `ml-5` | 1 | 1 | 1 | out/renderer/assets/styles-BBAJDbtu.css×1 |
| `ml-6` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `ml-8` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `ml-9` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `ml-auto` | 1 | 2 | 64 | out/renderer/assets/styles-CcuRr74i.js×60, out/renderer/assets/styles-BBAJDbtu.css×4 |
| `ml-px` | 1 | 2 | 4 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `mml-eqn-num` | 1 | 2 | 2 | out/renderer/assets/katex-Ba_XwKQ9.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `mover` | 1 | 9 | 28 | out/renderer/assets/IntlProvider-Bn0ooiX2.js×9, out/renderer/assets/katex-Ba_XwKQ9.js×9, out/renderer/assets/html-DnwLRcqB.js×2, out/renderer/assets/html-six7ggSM.js×2, out/renderer/assets/previewPaneOfficeDocxContent-BdrP7BMq.js×2 |
| `mr-` | 1 | 2 | 6 | out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/styles-CcuRr74i.js×3 |
| `mr-0` | 1 | 2 | 6 | out/renderer/assets/styles-CcuRr74i.js×5, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `mr-12` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `mr-2` | 1 | 2 | 12 | out/renderer/assets/styles-CcuRr74i.js×10, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `mr-3` | 1 | 2 | 5 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `mr-7` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `mr-8` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `mr-auto` | 1 | 2 | 4 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `mr-px` | 1 | 2 | 4 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `mspace` | 1 | 5 | 17 | out/renderer/assets/katex-Ba_XwKQ9.js×13, out/renderer/assets/chunk-ICPOFSXX-g6yFoWUH.js×1, out/renderer/assets/css-BnjeMrZN.js×1, out/renderer/assets/css-DYLIO3B8.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `msupsub` | 1 | 2 | 2 | out/renderer/assets/katex-Ba_XwKQ9.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `mt-` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `mt-3` | 1 | 3 | 64 | out/renderer/assets/styles-CcuRr74i.js×58, out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/CodingPlanUsageBarChart-C5YIM3jq.js×2 |
| `mt-4` | 1 | 2 | 25 | out/renderer/assets/styles-CcuRr74i.js×22, out/renderer/assets/styles-BBAJDbtu.css×3 |
| `mt-5` | 1 | 2 | 17 | out/renderer/assets/styles-CcuRr74i.js×14, out/renderer/assets/styles-BBAJDbtu.css×3 |
| `mt-6` | 1 | 3 | 23 | out/renderer/assets/styles-CcuRr74i.js×16, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×6, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `mt-8` | 1 | 2 | 13 | out/renderer/assets/styles-CcuRr74i.js×12, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `mt-auto` | 1 | 2 | 5 | out/renderer/assets/styles-CcuRr74i.js×4, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `mt-px` | 1 | 2 | 9 | out/renderer/assets/styles-CcuRr74i.js×8, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `mtr-glue` | 1 | 2 | 2 | out/renderer/assets/katex-Ba_XwKQ9.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `munder` | 1 | 8 | 19 | out/renderer/assets/katex-Ba_XwKQ9.js×8, out/renderer/assets/previewPaneOfficeDocxContent-BdrP7BMq.js×3, out/renderer/assets/html-DnwLRcqB.js×2, out/renderer/assets/html-six7ggSM.js×2, out/renderer/assets/chunk-ICPOFSXX-g6yFoWUH.js×1 |
| `mx-1` | 1 | 4 | 21 | out/renderer/assets/styles-CcuRr74i.js×15, out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×2, out/renderer/assets/pdf-viewer-DkErNiY0.js×1 |
| `mx-2` | 1 | 2 | 8 | out/renderer/assets/styles-CcuRr74i.js×6, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `mx-3` | 1 | 2 | 8 | out/renderer/assets/styles-CcuRr74i.js×6, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `mx-4` | 1 | 3 | 8 | out/renderer/assets/styles-CcuRr74i.js×5, out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×1 |
| `mx-auto` | 1 | 6 | 42 | out/renderer/assets/styles-CcuRr74i.js×36, out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/AppUsageModelUsagePieChart-DLzIxVrw.js×1, out/renderer/assets/pdf-viewer-DkErNiY0.js×1, out/renderer/assets/previewPaneOfficeDocxContent-BdrP7BMq.js×1 |
| `my-1` | 1 | 2 | 20 | out/renderer/assets/styles-CcuRr74i.js×16, out/renderer/assets/styles-BBAJDbtu.css×4 |
| `my-2` | 1 | 2 | 6 | out/renderer/assets/styles-CcuRr74i.js×4, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `my-3` | 1 | 2 | 5 | out/renderer/assets/styles-CcuRr74i.js×4, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `my-4` | 1 | 3 | 15 | out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×7, out/renderer/assets/styles-CcuRr74i.js×7, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `my-6` | 1 | 3 | 4 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `my-auto` | 1 | 2 | 5 | out/renderer/assets/styles-CcuRr74i.js×4, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `my-px` | 1 | 2 | 4 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×2 |
| `newline` | 1 | 86 | 545 | out/renderer/assets/python-B0y9ymKl.js×60, out/renderer/assets/python-B9vhIoPJ.js×60, out/renderer/assets/vyper-CN3OJXY8.js×60, out/renderer/assets/vyper-CT7F0Nue.js×60, out/renderer/assets/mojo-BDidj6Ho.js×58 |
| `no-underline` | 1 | 3 | 5 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/bundle-mjs-C4Qmtn7Y.js×1 |
| `not-last` | 1 | 1 | 1 | out/renderer/assets/styles-BBAJDbtu.css×1 |
| `nulldelimiter` | 1 | 2 | 2 | out/renderer/assets/katex-Ba_XwKQ9.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `object-contain` | 1 | 2 | 28 | out/renderer/assets/styles-CcuRr74i.js×27, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `object-cover` | 1 | 2 | 14 | out/renderer/assets/styles-CcuRr74i.js×13, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `object-top` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `op-limits` | 1 | 2 | 2 | out/renderer/assets/katex-Ba_XwKQ9.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `opacity-0` | 1 | 4 | 97 | out/renderer/assets/styles-CcuRr74i.js×82, out/renderer/assets/styles-BBAJDbtu.css×11, out/renderer/assets/pptxElementReference-BpYv9E0_.js×3, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×1 |
| `opacity-100` | 1 | 4 | 229 | out/renderer/assets/styles-CcuRr74i.js×161, out/renderer/assets/styles-BBAJDbtu.css×64, out/renderer/assets/pptxElementReference-BpYv9E0_.js×3, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×1 |
| `opacity-30` | 1 | 2 | 4 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `opacity-35` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `opacity-40` | 1 | 2 | 15 | out/renderer/assets/styles-CcuRr74i.js×13, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `opacity-50` | 1 | 6 | 43 | out/renderer/assets/styles-CcuRr74i.js×24, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×9, out/renderer/assets/styles-BBAJDbtu.css×6, out/renderer/assets/pptxElementReference-BpYv9E0_.js×2, out/renderer/assets/button-CdMB8iWG.js×1 |
| `opacity-55` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `opacity-60` | 1 | 2 | 23 | out/renderer/assets/styles-CcuRr74i.js×21, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `opacity-70` | 1 | 2 | 16 | out/renderer/assets/styles-CcuRr74i.js×13, out/renderer/assets/styles-BBAJDbtu.css×3 |
| `opacity-80` | 1 | 2 | 10 | out/renderer/assets/styles-CcuRr74i.js×8, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `opacity-85` | 1 | 2 | 3 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `opacity-90` | 1 | 2 | 9 | out/renderer/assets/styles-CcuRr74i.js×7, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `order-1` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `order-2` | 1 | 2 | 5 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `order-3` | 1 | 2 | 4 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×2 |
| `order-4` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `order-first` | 1 | 2 | 3 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `order-last` | 1 | 2 | 5 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `ordinal` | 1 | 26 | 306 | out/renderer/assets/styles-CcuRr74i.js×87, out/scheduler/index.js×47, out/host/index.js×40, out/main/chunk-EQ22FDVW.js×37, out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js×25 |
| `origin-bottom` | 1 | 2 | 3 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `origin-bottom-left` | 1 | 2 | 2 | out/renderer/assets/pptxElementReference-BpYv9E0_.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `origin-center` | 1 | 2 | 2 | out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `origin-left` | 1 | 2 | 4 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `origin-top-left` | 1 | 3 | 3 | out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×1, out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `outline-0` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `outline-2` | 1 | 4 | 11 | out/renderer/assets/styles-CcuRr74i.js×7, out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/emacs-lisp-CQEEJiO9.js×1, out/renderer/assets/emacs-lisp-CgmsMEFD.js×1 |
| `outline-border` | 1 | 1 | 1 | out/renderer/assets/styles-BBAJDbtu.css×1 |
| `outline-foreground` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `outline-none` | 1 | 6 | 166 | out/renderer/assets/styles-CcuRr74i.js×155, out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×3, out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/pdf-viewer-DkErNiY0.js×2, out/renderer/assets/pptxElementReference-BpYv9E0_.js×2 |
| `outline-offset-2` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `outline-solid` | 1 | 1 | 1 | out/renderer/assets/styles-BBAJDbtu.css×1 |
| `overflow-auto` | 1 | 7 | 98 | out/renderer/assets/styles-CcuRr74i.js×92, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×1, out/renderer/assets/pdf-viewer-DkErNiY0.js×1, out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×1, out/renderer/assets/previewPaneOfficeDocxContent-BdrP7BMq.js×1 |
| `overflow-clip` | 1 | 2 | 4 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `overflow-hidden` | 1 | 6 | 292 | out/renderer/assets/styles-CcuRr74i.js×277, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×6, out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×2, out/renderer/assets/pptxElementReference-BpYv9E0_.js×2 |
| `overflow-visible` | 1 | 2 | 14 | out/renderer/assets/styles-CcuRr74i.js×13, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `overflow-x-auto` | 1 | 4 | 23 | out/renderer/assets/styles-CcuRr74i.js×17, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×3, out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js×1 |
| `overflow-x-hidden` | 1 | 3 | 10 | out/renderer/assets/styles-CcuRr74i.js×8, out/renderer/assets/pptxElementReference-BpYv9E0_.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `overflow-y-auto` | 1 | 4 | 123 | out/renderer/assets/styles-CcuRr74i.js×118, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×2, out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×1 |
| `overflow-y-hidden` | 1 | 2 | 9 | out/renderer/assets/styles-CcuRr74i.js×6, out/renderer/assets/styles-BBAJDbtu.css×3 |
| `overflow-y-visible` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `overlay` | 1 | 30 | 130 | out/host/index.js×38, out/main/index.js×12, out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js×12, out/plugin-sandbox/vendor/d3-7.9.0.min.js×11, out/renderer/assets/styles-CcuRr74i.js×8 |
| `overscroll-contain` | 1 | 2 | 15 | out/renderer/assets/styles-CcuRr74i.js×13, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `overscroll-y-contain` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `p-` | 1 | 14 | 27 | out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js×4, out/renderer/assets/chunk-5FUZZQ4R-CfDKbOOR.js×3, out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/styles-CcuRr74i.js×3, out/main/index.js×2 |
| `p-10` | 1 | 2 | 5 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `p-4` | 1 | 9 | 81 | out/renderer/assets/styles-CcuRr74i.js×66, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×7, out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/AppUsageDailyModelTrendChart-LkxD38Hi.js×1, out/renderer/assets/AppUsageModelUsagePieChart-DLzIxVrw.js×1 |
| `p-5` | 1 | 2 | 12 | out/renderer/assets/styles-CcuRr74i.js×10, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `p-6` | 1 | 3 | 30 | out/renderer/assets/styles-CcuRr74i.js×26, out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×1 |
| `p-8` | 1 | 2 | 6 | out/renderer/assets/styles-CcuRr74i.js×4, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `p-px` | 1 | 2 | 6 | out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/styles-CcuRr74i.js×3 |
| `paused` | 1 | 19 | 241 | out/renderer/assets/IntlProvider-Bn0ooiX2.js×89, out/renderer/assets/styles-CcuRr74i.js×53, out/scheduler/index.js×21, out/host/index.js×14, out/host/chunk-LKZBOKT2.js×8 |
| `pb-10` | 1 | 2 | 6 | out/renderer/assets/styles-CcuRr74i.js×4, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `pb-12` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `pb-14` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `pb-20` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `pb-4` | 1 | 2 | 12 | out/renderer/assets/styles-CcuRr74i.js×10, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `pb-5` | 1 | 2 | 9 | out/renderer/assets/styles-CcuRr74i.js×7, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `pb-6` | 1 | 2 | 5 | out/renderer/assets/styles-CcuRr74i.js×4, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `pb-7` | 1 | 2 | 4 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `pb-8` | 1 | 2 | 3 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `pl-10` | 1 | 1 | 1 | out/renderer/assets/styles-BBAJDbtu.css×1 |
| `pl-11` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `pl-24` | 1 | 1 | 1 | out/renderer/assets/styles-BBAJDbtu.css×1 |
| `pl-38` | 1 | 2 | 3 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `pl-4` | 1 | 3 | 9 | out/renderer/assets/styles-CcuRr74i.js×7, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `pl-44` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `pl-48` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `pl-5` | 1 | 2 | 6 | out/renderer/assets/styles-CcuRr74i.js×5, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `pl-58` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `pl-6` | 1 | 3 | 9 | out/renderer/assets/styles-CcuRr74i.js×4, out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×2 |
| `pl-66` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `pl-7` | 1 | 2 | 11 | out/renderer/assets/styles-CcuRr74i.js×9, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `pl-9` | 1 | 2 | 4 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `place-items-center` | 1 | 3 | 18 | out/renderer/assets/styles-CcuRr74i.js×16, out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `pointer-events-auto` | 1 | 4 | 49 | out/renderer/assets/styles-CcuRr74i.js×38, out/renderer/assets/styles-BBAJDbtu.css×7, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×2, out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×2 |
| `pointer-events-none` | 1 | 8 | 192 | out/renderer/assets/styles-CcuRr74i.js×170, out/renderer/assets/styles-BBAJDbtu.css×11, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×3, out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×3, out/renderer/assets/button-CdMB8iWG.js×2 |
| `pr-` | 1 | 2 | 3 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `pr-0` | 1 | 2 | 10 | out/renderer/assets/styles-CcuRr74i.js×8, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `pr-10` | 1 | 2 | 6 | out/renderer/assets/styles-CcuRr74i.js×5, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `pr-11` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `pr-12` | 1 | 2 | 3 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `pr-14` | 1 | 2 | 3 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `pr-16` | 1 | 2 | 3 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `pr-28` | 1 | 2 | 3 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `pr-4` | 1 | 2 | 9 | out/renderer/assets/styles-CcuRr74i.js×7, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `pr-6` | 1 | 2 | 7 | out/renderer/assets/styles-CcuRr74i.js×5, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `pr-7` | 1 | 2 | 4 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `pr-8` | 1 | 2 | 27 | out/renderer/assets/styles-CcuRr74i.js×26, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `pr-9` | 1 | 2 | 5 | out/renderer/assets/styles-CcuRr74i.js×4, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `pr-px` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `prose-h3` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `prose-h4` | 1 | 1 | 1 | out/renderer/assets/styles-BBAJDbtu.css×1 |
| `prose-h5` | 1 | 1 | 1 | out/renderer/assets/styles-BBAJDbtu.css×1 |
| `prose-h6` | 1 | 1 | 1 | out/renderer/assets/styles-BBAJDbtu.css×1 |
| `pstrut` | 1 | 2 | 2 | out/renderer/assets/katex-Ba_XwKQ9.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `pt-` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `pt-10` | 1 | 2 | 4 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×2 |
| `pt-12` | 1 | 2 | 5 | out/renderer/assets/styles-CcuRr74i.js×4, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `pt-14` | 1 | 2 | 4 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `pt-3` | 1 | 2 | 45 | out/renderer/assets/styles-CcuRr74i.js×39, out/renderer/assets/styles-BBAJDbtu.css×6 |
| `pt-4` | 1 | 2 | 16 | out/renderer/assets/styles-CcuRr74i.js×14, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `pt-5` | 1 | 2 | 6 | out/renderer/assets/styles-CcuRr74i.js×5, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `pt-8` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `pt-px` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `px-14` | 1 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `px-4` | 1 | 6 | 234 | out/renderer/assets/styles-CcuRr74i.js×221, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×4, out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/pptxElementReference-BpYv9E0_.js×3, out/renderer/assets/parts-72Evqkv6.js×1 |
| `px-5` | 1 | 2 | 37 | out/renderer/assets/styles-CcuRr74i.js×36, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `px-6` | 1 | 2 | 53 | out/renderer/assets/styles-CcuRr74i.js×49, out/renderer/assets/styles-BBAJDbtu.css×4 |
| `px-7` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `py-10` | 1 | 3 | 9 | out/renderer/assets/styles-CcuRr74i.js×7, out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/usageStatsUiParts-DUom07mj.js×1 |
| `py-12` | 1 | 2 | 4 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `py-16` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `py-4` | 1 | 2 | 28 | out/renderer/assets/styles-CcuRr74i.js×27, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `py-5` | 1 | 2 | 21 | out/renderer/assets/styles-CcuRr74i.js×20, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `py-6` | 1 | 2 | 26 | out/renderer/assets/styles-CcuRr74i.js×24, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `py-7` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `py-8` | 1 | 3 | 15 | out/renderer/assets/styles-CcuRr74i.js×13, out/renderer/assets/parts-72Evqkv6.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `py-px` | 1 | 2 | 21 | out/renderer/assets/styles-CcuRr74i.js×20, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `recharts-polar-grid` | 1 | 1 | 1 | out/renderer/assets/styles-BBAJDbtu.css×1 |
| `recharts-polar-grid_` | 1 | 2 | 2 | out/renderer/assets/chart-LsLLVFPz.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `recharts-reference-line` | 1 | 2 | 2 | out/renderer/assets/ArtifactChartView-DCqbxCEu.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `recharts-reference-line_` | 1 | 2 | 2 | out/renderer/assets/chart-LsLLVFPz.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `relative` | 1 | 44 | 482 | out/renderer/assets/styles-CcuRr74i.js×266, out/renderer/assets/styles-BBAJDbtu.css×37, out/host/index.js×34, out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js×28, out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js×18 |
| `resize` | 1 | 32 | 222 | out/renderer/assets/styles-CcuRr74i.js×114, out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js×24, out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js×14, out/renderer/assets/pptxElementReference-BpYv9E0_.js×7, out/renderer/assets/cytoscape.esm-BkOOBMON.js×6 |
| `resize-none` | 1 | 4 | 10 | out/renderer/assets/styles-CcuRr74i.js×7, out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×1, out/renderer/assets/pptxElementReference-BpYv9E0_.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `resize-y` | 1 | 2 | 4 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `right-12` | 1 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `right-16` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `right-36` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `right-4` | 1 | 4 | 13 | out/renderer/assets/styles-CcuRr74i.js×8, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×2, out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/pptxElementReference-BpYv9E0_.js×1 |
| `right-5` | 1 | 2 | 3 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `right-full` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `right-px` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `ring` | 1 | 14 | 50 | out/plugin-sandbox/vendor/d3-7.9.0.min.js×13, out/plugin-sandbox/visualize.css×9, out/renderer/assets/astro-BN2PrCPW.js×3, out/renderer/assets/astro-DXeCuvxY.js×3, out/renderer/assets/html-DnwLRcqB.js×3 |
| `ring-` | 1 | 2 | 11 | out/renderer/assets/styles-CcuRr74i.js×8, out/renderer/assets/styles-BBAJDbtu.css×3 |
| `ring-0` | 1 | 4 | 30 | out/renderer/assets/styles-CcuRr74i.js×24, out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×1, out/renderer/assets/pptxElementReference-BpYv9E0_.js×1 |
| `ring-1` | 1 | 2 | 32 | out/renderer/assets/styles-CcuRr74i.js×29, out/renderer/assets/styles-BBAJDbtu.css×3 |
| `ring-2` | 1 | 4 | 119 | out/renderer/assets/styles-CcuRr74i.js×105, out/renderer/assets/styles-BBAJDbtu.css×10, out/renderer/assets/pptxElementReference-BpYv9E0_.js×3, out/renderer/assets/button-CdMB8iWG.js×1 |
| `ring-4` | 1 | 2 | 3 | out/renderer/assets/pptxElementReference-BpYv9E0_.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `ring-accent` | 1 | 2 | 3 | out/renderer/assets/pptxElementReference-BpYv9E0_.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `ring-background` | 1 | 1 | 2 | out/renderer/assets/styles-BBAJDbtu.css×2 |
| `ring-border-hover` | 1 | 2 | 5 | out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/styles-CcuRr74i.js×2 |
| `ring-card` | 1 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `ring-input-border-focused` | 1 | 2 | 59 | out/renderer/assets/styles-CcuRr74i.js×55, out/renderer/assets/styles-BBAJDbtu.css×4 |
| `ring-inset` | 1 | 3 | 19 | out/renderer/assets/styles-CcuRr74i.js×16, out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/bundle-mjs-C4Qmtn7Y.js×1 |
| `ring-offset-1` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `ring-offset-background` | 1 | 2 | 5 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `ring-offset-panel` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `ring-popover-border` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `ring-remote-docker-border` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `ring-remote-ssh-border` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `ring-remote-wsl-border` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `root` | 1 | 82 | 743 | out/renderer/assets/styles-CcuRr74i.js×174, out/renderer/assets/styles-BBAJDbtu.css×96, out/renderer/assets/IntlProvider-Bn0ooiX2.js×60, out/extension-host/index.js×51, out/host/index.js×43 |
| `rotate-0` | 1 | 2 | 6 | out/renderer/assets/styles-CcuRr74i.js×5, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `rotate-180` | 1 | 2 | 6 | out/renderer/assets/styles-CcuRr74i.js×4, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `rotate-45` | 1 | 2 | 5 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `rotate-90` | 1 | 2 | 41 | out/renderer/assets/styles-CcuRr74i.js×32, out/renderer/assets/styles-BBAJDbtu.css×9 |
| `rounded` | 1 | 11 | 37 | out/renderer/assets/styles-CcuRr74i.js×15, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×6, out/renderer/assets/bundle-mjs-C4Qmtn7Y.js×3, out/renderer/assets/chunk-ENJZ2VHE-BQIjkIxu.js×3, out/renderer/assets/mindmap-definition-QFDTVHPH-Cfhzvmbm.js×3 |
| `rounded-3xl` | 1 | 2 | 5 | out/renderer/assets/styles-CcuRr74i.js×4, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `rounded-b-` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `rounded-b-2xl` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `rounded-b-md` | 1 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `rounded-b-xl` | 1 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `rounded-bl-2xl` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `rounded-bl-sm` | 1 | 2 | 3 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `rounded-full` | 1 | 9 | 312 | out/renderer/assets/styles-CcuRr74i.js×296, out/renderer/assets/styles-BBAJDbtu.css×5, out/renderer/assets/pptxElementReference-BpYv9E0_.js×3, out/renderer/assets/CodingPlanUsageLineChart-DFsqMYV2.js×2, out/renderer/assets/usageStatsUiParts-DUom07mj.js×2 |
| `rounded-l-md` | 1 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `rounded-l-none` | 1 | 2 | 4 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×2 |
| `rounded-l-xl` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `rounded-lg` | 1 | 8 | 382 | out/renderer/assets/styles-CcuRr74i.js×367, out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/button-CdMB8iWG.js×3, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×3, out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×2 |
| `rounded-md` | 1 | 7 | 237 | out/renderer/assets/styles-CcuRr74i.js×204, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×17, out/renderer/assets/pptxElementReference-BpYv9E0_.js×8, out/renderer/assets/styles-BBAJDbtu.css×5, out/renderer/assets/button-CdMB8iWG.js×1 |
| `rounded-none` | 1 | 2 | 36 | out/renderer/assets/styles-CcuRr74i.js×30, out/renderer/assets/styles-BBAJDbtu.css×6 |
| `rounded-r-` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `rounded-r-full` | 1 | 2 | 3 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `rounded-r-none` | 1 | 2 | 4 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×2 |
| `rounded-r-xl` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `rounded-sm` | 1 | 6 | 98 | out/renderer/assets/styles-CcuRr74i.js×91, out/renderer/assets/button-CdMB8iWG.js×2, out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/AppUsageDailyModelTrendChart-LkxD38Hi.js×1, out/renderer/assets/AppUsageModelUsagePieChart-DLzIxVrw.js×1 |
| `rounded-t-` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `rounded-t-2xl` | 1 | 2 | 3 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `rounded-t-md` | 1 | 1 | 1 | out/renderer/assets/styles-BBAJDbtu.css×1 |
| `rounded-t-xl` | 1 | 2 | 5 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `rounded-tl-2xl` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `rounded-tr-xs` | 1 | 2 | 3 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `rounded-xl` | 1 | 7 | 296 | out/renderer/assets/styles-CcuRr74i.js×284, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×4, out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/AppUsageDailyModelTrendChart-LkxD38Hi.js×1, out/renderer/assets/AppUsageModelUsagePieChart-DLzIxVrw.js×1 |
| `rounded-xs` | 1 | 2 | 10 | out/renderer/assets/styles-CcuRr74i.js×9, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `row-span-2` | 1 | 2 | 4 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×2 |
| `row-start-1` | 1 | 2 | 17 | out/renderer/assets/styles-CcuRr74i.js×15, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `running` | 1 | 37 | 1261 | out/renderer/assets/IntlProvider-Bn0ooiX2.js×462, out/renderer/assets/styles-CcuRr74i.js×315, out/host/index.js×113, out/scheduler/index.js×99, out/host/chunk-V4RAHBWM.js×48 |
| `scale-` | 1 | 5 | 6 | out/renderer/assets/pptxElementReference-BpYv9E0_.js×2, out/renderer/assets/scss-D16u-s-_.js×1, out/renderer/assets/scss-DwSjoOUe.js×1, out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `scale-100` | 1 | 2 | 3 | out/renderer/assets/pptxElementReference-BpYv9E0_.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `scale-y-50` | 1 | 1 | 1 | out/renderer/assets/styles-BBAJDbtu.css×1 |
| `scroll-my-1` | 1 | 1 | 1 | out/renderer/assets/styles-BBAJDbtu.css×1 |
| `scroll-py-1` | 1 | 2 | 4 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `select-none` | 1 | 4 | 39 | out/renderer/assets/styles-CcuRr74i.js×35, out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/button-CdMB8iWG.js×1, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×1 |
| `select-text` | 1 | 3 | 12 | out/renderer/assets/styles-CcuRr74i.js×10, out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `self-baseline` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `self-center` | 1 | 7 | 18 | out/renderer/assets/styles-CcuRr74i.js×9, out/renderer/assets/AppUsageModelUsagePieChart-DLzIxVrw.js×3, out/renderer/assets/CodingPlanUsageLineChart-DFsqMYV2.js×2, out/renderer/assets/AppUsageDailyModelTrendChart-LkxD38Hi.js×1, out/renderer/assets/CodingPlanUsageBarChart-C5YIM3jq.js×1 |
| `self-end` | 1 | 4 | 7 | out/renderer/assets/styles-CcuRr74i.js×4, out/renderer/assets/less-3kz_kZqj.js×1, out/renderer/assets/less-DMvell29.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `self-start` | 1 | 4 | 19 | out/renderer/assets/styles-CcuRr74i.js×16, out/renderer/assets/less-3kz_kZqj.js×1, out/renderer/assets/less-DMvell29.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `self-stretch` | 1 | 2 | 5 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `shadow` | 1 | 138 | 288 | out/renderer/assets/ayu-dark-DPNUNcCk.js×7, out/renderer/assets/ayu-dark-DPNmKUEX.js×7, out/renderer/assets/ayu-light-CP8tw_d5.js×7, out/renderer/assets/ayu-light-DGp3RBJo.js×7, out/renderer/assets/ayu-mirage-BrkROJXt.js×7 |
| `shadow-2xl` | 1 | 2 | 6 | out/renderer/assets/styles-CcuRr74i.js×5, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `shadow-md` | 1 | 7 | 55 | out/renderer/assets/styles-CcuRr74i.js×45, out/renderer/assets/styles-BBAJDbtu.css×5, out/plugin-sandbox/gen-ui.js×1, out/plugin-sandbox/plugin-sandbox-alias.js×1, out/renderer/assets/pdf-viewer-DkErNiY0.js×1 |
| `shadow-xs` | 1 | 2 | 11 | out/renderer/assets/styles-CcuRr74i.js×10, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `shrink` | 1 | 7 | 38 | out/renderer/assets/styles-CcuRr74i.js×29, out/renderer/assets/bundle-mjs-C4Qmtn7Y.js×3, out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/katex-Ba_XwKQ9.js×1, out/renderer/assets/less-3kz_kZqj.js×1 |
| `shrink-0` | 1 | 15 | 1261 | out/renderer/assets/styles-CcuRr74i.js×1218, out/renderer/assets/pptxElementReference-BpYv9E0_.js×12, out/renderer/assets/styles-BBAJDbtu.css×8, out/renderer/assets/ArtifactChartView-DCqbxCEu.js×3, out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×3 |
| `size-10` | 1 | 2 | 19 | out/renderer/assets/styles-CcuRr74i.js×15, out/renderer/assets/styles-BBAJDbtu.css×4 |
| `size-11` | 1 | 2 | 3 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `size-12` | 1 | 2 | 10 | out/renderer/assets/styles-CcuRr74i.js×9, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `size-14` | 1 | 2 | 3 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `size-16` | 1 | 2 | 7 | out/renderer/assets/styles-CcuRr74i.js×6, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `size-20` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `size-24` | 1 | 2 | 4 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `size-40` | 1 | 2 | 4 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `size-5` | 1 | 3 | 115 | out/renderer/assets/styles-CcuRr74i.js×112, out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/button-CdMB8iWG.js×1 |
| `size-6` | 1 | 4 | 41 | out/renderer/assets/styles-CcuRr74i.js×36, out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/button-CdMB8iWG.js×1, out/renderer/assets/pptxElementReference-BpYv9E0_.js×1 |
| `size-64` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `size-7` | 1 | 4 | 27 | out/renderer/assets/styles-CcuRr74i.js×19, out/renderer/assets/styles-BBAJDbtu.css×5, out/renderer/assets/button-CdMB8iWG.js×2, out/renderer/assets/pptxElementReference-BpYv9E0_.js×1 |
| `size-8` | 1 | 3 | 35 | out/renderer/assets/styles-CcuRr74i.js×32, out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/button-CdMB8iWG.js×1 |
| `size-9` | 1 | 2 | 25 | out/renderer/assets/styles-CcuRr74i.js×24, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `size-auto` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `size-full` | 1 | 3 | 55 | out/renderer/assets/styles-CcuRr74i.js×48, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×5, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `size-px` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `slide-in-from-top-2` | 1 | 3 | 11 | out/renderer/assets/styles-CcuRr74i.js×7, out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/pptxElementReference-BpYv9E0_.js×1 |
| `small-op` | 1 | 2 | 2 | out/renderer/assets/katex-Ba_XwKQ9.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `smash` | 1 | 4 | 8 | out/renderer/assets/katex-Ba_XwKQ9.js×5, out/renderer/assets/mdx-2SwlPaZ1.js×1, out/renderer/assets/mdx-c8K4mPrd.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `sout` | 1 | 2 | 6 | out/renderer/assets/katex-Ba_XwKQ9.js×5, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `space-x-2` | 1 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×1 |
| `space-y-3` | 1 | 4 | 84 | out/renderer/assets/styles-CcuRr74i.js×80, out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/AppUsageDailyModelTrendChart-LkxD38Hi.js×1, out/renderer/assets/AppUsageModelUsagePieChart-DLzIxVrw.js×1 |
| `space-y-4` | 1 | 3 | 64 | out/renderer/assets/styles-CcuRr74i.js×61, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `space-y-5` | 1 | 2 | 16 | out/renderer/assets/styles-CcuRr74i.js×15, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `space-y-6` | 1 | 2 | 28 | out/renderer/assets/styles-CcuRr74i.js×27, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `space-y-8` | 1 | 2 | 3 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `sqrt` | 1 | 105 | 423 | out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js×63, out/plugin-sandbox/vendor/d3-7.9.0.min.js×51, out/renderer/assets/cytoscape.esm-BkOOBMON.js×38, out/renderer/assets/architectureDiagram-Q4EWVU46-2OnQGAF4.js×20, out/renderer/assets/lottie_light_canvas--dvBAe0E.js×20 |
| `sr-only` | 1 | 6 | 72 | out/renderer/assets/styles-CcuRr74i.js×64, out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×2, out/plugin-sandbox/visualize.css×1, out/plugin-sandbox/visualize.html×1 |
| `start` | 1 | 169 | 2613 | out/renderer/assets/styles-CcuRr74i.js×487, out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js×390, out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js×213, out/renderer/assets/IntlProvider-Bn0ooiX2.js×159, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×132 |
| `static` | 1 | 209 | 1965 | out/renderer/assets/pdf-viewer-DkErNiY0.js×253, out/extension-host/index.js×192, out/host/index.js×162, out/renderer/assets/styles-CcuRr74i.js×134, out/renderer/assets/cpp-BeeW01Xb.js×110 |
| `sticky` | 1 | 15 | 61 | out/renderer/assets/styles-CcuRr74i.js×26, out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js×10, out/renderer/assets/styles-BBAJDbtu.css×6, out/renderer/assets/diffs.worker-CAavpt0L.js×5, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×3 |
| `stroke-1` | 1 | 1 | 1 | out/renderer/assets/styles-BBAJDbtu.css×1 |
| `stroke-background` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `stroke-border` | 1 | 3 | 11 | out/renderer/assets/styles-BBAJDbtu.css×6, out/renderer/assets/chart-LsLLVFPz.js×4, out/renderer/assets/styles-CcuRr74i.js×1 |
| `stroke-current` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `stroke-destructive` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `stroke-git-added` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `stroke-git-descendant` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `stroke-git-modified` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `stroke-git-renamed` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `stroke-menu` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `strut` | 1 | 2 | 3 | out/renderer/assets/katex-Ba_XwKQ9.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `svg-align` | 1 | 2 | 8 | out/renderer/assets/katex-Ba_XwKQ9.js×7, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `table` | 1 | 183 | 874 | out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js×138, out/renderer/assets/styles-CcuRr74i.js×71, out/renderer/assets/IntlProvider-Bn0ooiX2.js×67, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×61, out/renderer/assets/chunk-U2HBQHQK-DKmHY0RG.js×23 |
| `table-cell` | 1 | 25 | 141 | out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js×108, out/renderer/assets/pptxElementReference-BpYv9E0_.js×4, out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/presentationElementModel-Cw3Thhvw.js×3, out/renderer/assets/sequenceDiagram-FGHM5R23-D0k37j_S.js×2 |
| `table-fixed` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `table-row` | 1 | 14 | 18 | out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js×3, out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/bundle-mjs-C4Qmtn7Y.js×1, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×1, out/renderer/assets/chunk-YE7GQOST-B2Q9Puie.js×1 |
| `tabular-nums` | 1 | 19 | 156 | out/renderer/assets/styles-CcuRr74i.js×127, out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×4, out/plugin-sandbox/visualize.css×3, out/renderer/assets/AppUsageModelUsagePieChart-DLzIxVrw.js×3, out/plugin-sandbox/calendar.js×2 |
| `task-search-result-highlight` | 1 | 1 | 3 | out/renderer/assets/styles-BBAJDbtu.css×3 |
| `task-title-marquee` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `task-title-marquee-track` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `text-2xl` | 1 | 3 | 10 | out/renderer/assets/styles-BBAJDbtu.css×5, out/renderer/assets/styles-CcuRr74i.js×4, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×1 |
| `text-balance` | 1 | 2 | 3 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `text-base` | 1 | 2 | 4 | out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×1 |
| `text-center` | 1 | 8 | 123 | out/renderer/assets/styles-CcuRr74i.js×112, out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×3, out/renderer/assets/pdf-viewer-DkErNiY0.js×2, out/renderer/assets/styles-BBAJDbtu.css×2, out/plugin-sandbox/visualize.css×1 |
| `text-ellipsis` | 1 | 3 | 3 | out/renderer/assets/bundle-mjs-C4Qmtn7Y.js×1, out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `text-left` | 1 | 4 | 182 | out/renderer/assets/styles-CcuRr74i.js×170, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×10, out/renderer/assets/pptxElementReference-BpYv9E0_.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `text-lg` | 1 | 3 | 16 | out/renderer/assets/styles-CcuRr74i.js×9, out/renderer/assets/styles-BBAJDbtu.css×5, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×2 |
| `text-mobile-input-safe` | 1 | 4 | 22 | out/renderer/assets/styles-CcuRr74i.js×12, out/renderer/assets/styles-BBAJDbtu.css×7, out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×2, out/renderer/assets/utils-CyRPqzrt.js×1 |
| `text-pretty` | 1 | 2 | 16 | out/renderer/assets/styles-CcuRr74i.js×14, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `text-right` | 1 | 3 | 51 | out/renderer/assets/styles-CcuRr74i.js×47, out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×1 |
| `text-sm` | 1 | 5 | 51 | out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×22, out/renderer/assets/styles-CcuRr74i.js×22, out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/pptxElementReference-BpYv9E0_.js×2, out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js×2 |
| `text-ui-2xs` | 1 | 2 | 4 | out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/styles-CcuRr74i.js×1 |
| `text-ui-caption` | 1 | 3 | 36 | out/renderer/assets/styles-CcuRr74i.js×32, out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/utils-CyRPqzrt.js×1 |
| `text-ui-lg` | 1 | 3 | 80 | out/renderer/assets/styles-CcuRr74i.js×69, out/renderer/assets/styles-BBAJDbtu.css×10, out/renderer/assets/utils-CyRPqzrt.js×1 |
| `text-ui-settings-title` | 1 | 2 | 5 | out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/styles-CcuRr74i.js×2 |
| `text-ui-xl` | 1 | 3 | 27 | out/renderer/assets/styles-CcuRr74i.js×23, out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/utils-CyRPqzrt.js×1 |
| `text-xs` | 1 | 3 | 9 | out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×5, out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/styles-CcuRr74i.js×1 |
| `textbb` | 1 | 2 | 3 | out/renderer/assets/katex-Ba_XwKQ9.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `textbf` | 1 | 16 | 37 | out/renderer/assets/katex-Ba_XwKQ9.js×12, out/renderer/assets/latex-D7YlmYiw.js×6, out/renderer/assets/latex-DJZtj6W2.js×6, out/renderer/assets/gruvbox-dark-hard-pFfqGur0.js×1, out/renderer/assets/gruvbox-dark-hard-qe9S_2Hi.js×1 |
| `textboldfrak` | 1 | 2 | 3 | out/renderer/assets/katex-Ba_XwKQ9.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `textboldsf` | 1 | 2 | 4 | out/renderer/assets/katex-Ba_XwKQ9.js×3, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `textfrak` | 1 | 2 | 3 | out/renderer/assets/katex-Ba_XwKQ9.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `textit` | 1 | 16 | 39 | out/renderer/assets/katex-Ba_XwKQ9.js×14, out/renderer/assets/latex-D7YlmYiw.js×6, out/renderer/assets/latex-DJZtj6W2.js×6, out/renderer/assets/gruvbox-dark-hard-pFfqGur0.js×1, out/renderer/assets/gruvbox-dark-hard-qe9S_2Hi.js×1 |
| `textitsf` | 1 | 2 | 3 | out/renderer/assets/katex-Ba_XwKQ9.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `textrm` | 1 | 2 | 13 | out/renderer/assets/katex-Ba_XwKQ9.js×12, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `textscr` | 1 | 2 | 2 | out/renderer/assets/katex-Ba_XwKQ9.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `texttt` | 1 | 16 | 35 | out/renderer/assets/katex-Ba_XwKQ9.js×10, out/renderer/assets/latex-D7YlmYiw.js×6, out/renderer/assets/latex-DJZtj6W2.js×6, out/renderer/assets/gruvbox-dark-hard-pFfqGur0.js×1, out/renderer/assets/gruvbox-dark-hard-qe9S_2Hi.js×1 |
| `to-` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `to-transparent` | 1 | 2 | 3 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `top-12` | 1 | 2 | 8 | out/renderer/assets/styles-CcuRr74i.js×5, out/renderer/assets/styles-BBAJDbtu.css×3 |
| `top-14` | 1 | 2 | 3 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `top-16` | 1 | 3 | 6 | out/renderer/assets/pptxElementReference-BpYv9E0_.js×2, out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×2 |
| `top-20` | 1 | 2 | 8 | out/renderer/assets/styles-CcuRr74i.js×5, out/renderer/assets/styles-BBAJDbtu.css×3 |
| `top-3` | 1 | 2 | 12 | out/renderer/assets/styles-CcuRr74i.js×10, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `top-4` | 1 | 3 | 11 | out/renderer/assets/styles-CcuRr74i.js×7, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×2, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `top-5` | 1 | 2 | 3 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `top-6` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `top-7` | 1 | 1 | 1 | out/renderer/assets/styles-BBAJDbtu.css×1 |
| `top-8` | 1 | 2 | 4 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `top-full` | 1 | 3 | 7 | out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×3, out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×2 |
| `top-px` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `touch-manipulation` | 1 | 1 | 1 | out/renderer/assets/styles-BBAJDbtu.css×1 |
| `touch-none` | 1 | 2 | 16 | out/renderer/assets/styles-CcuRr74i.js×15, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `touch-pan-y` | 1 | 2 | 4 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `tracking-normal` | 1 | 2 | 9 | out/renderer/assets/styles-CcuRr74i.js×5, out/renderer/assets/styles-BBAJDbtu.css×4 |
| `tracking-tight` | 1 | 2 | 13 | out/renderer/assets/styles-BBAJDbtu.css×7, out/renderer/assets/styles-CcuRr74i.js×6 |
| `tracking-wf-label` | 1 | 2 | 6 | out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/styles-CcuRr74i.js×2 |
| `tracking-wide` | 1 | 2 | 16 | out/renderer/assets/styles-CcuRr74i.js×12, out/renderer/assets/styles-BBAJDbtu.css×4 |
| `tracking-widest` | 1 | 2 | 6 | out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/styles-CcuRr74i.js×2 |
| `transform` | 1 | 120 | 1297 | out/renderer/assets/styles-CcuRr74i.js×182, out/renderer/assets/chunk-5FUZZQ4R-CfDKbOOR.js×100, out/renderer/assets/styles-BBAJDbtu.css×100, out/renderer/assets/pdf-viewer-DkErNiY0.js×91, out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js×77 |
| `transition` | 1 | 39 | 342 | out/renderer/assets/styles-CcuRr74i.js×66, out/renderer/assets/razor-B37iKsis.js×47, out/renderer/assets/razor-DjMrn0D-.js×47, out/renderer/assets/styles-BBAJDbtu.css×45, out/renderer/assets/jssm-BtagSY7w.js×15 |
| `transition-all` | 1 | 3 | 28 | out/renderer/assets/styles-CcuRr74i.js×14, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×13, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `transition-colors` | 1 | 8 | 191 | out/renderer/assets/styles-CcuRr74i.js×170, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×11, out/renderer/assets/pptxElementReference-BpYv9E0_.js×4, out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×2, out/renderer/assets/button-CdMB8iWG.js×1 |
| `transition-none` | 1 | 2 | 41 | out/renderer/assets/styles-CcuRr74i.js×37, out/renderer/assets/styles-BBAJDbtu.css×4 |
| `transition-opacity` | 1 | 3 | 56 | out/renderer/assets/styles-CcuRr74i.js×51, out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/pptxElementReference-BpYv9E0_.js×1 |
| `transition-shadow` | 1 | 2 | 3 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `transition-transform` | 1 | 3 | 40 | out/renderer/assets/styles-CcuRr74i.js×38, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `translate-x-0` | 1 | 3 | 14 | out/renderer/assets/styles-BBAJDbtu.css×7, out/renderer/assets/styles-CcuRr74i.js×6, out/renderer/assets/pptxElementReference-BpYv9E0_.js×1 |
| `translate-x-full` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `translate-x-px` | 1 | 2 | 4 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×2 |
| `translate-y-0` | 1 | 3 | 18 | out/renderer/assets/styles-CcuRr74i.js×10, out/renderer/assets/styles-BBAJDbtu.css×6, out/renderer/assets/pptxElementReference-BpYv9E0_.js×2 |
| `translate-y-2` | 1 | 2 | 3 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `truncate` | 1 | 39 | 642 | out/renderer/assets/styles-CcuRr74i.js×576, out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js×6, out/renderer/assets/AppUsageModelUsagePieChart-DLzIxVrw.js×5, out/renderer/assets/pptxElementReference-BpYv9E0_.js×4, out/renderer/assets/blade-BNDUniiR.js×3 |
| `underline-offset-2` | 1 | 3 | 18 | out/renderer/assets/styles-CcuRr74i.js×16, out/renderer/assets/pptxElementReference-BpYv9E0_.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `underline-offset-4` | 1 | 3 | 14 | out/renderer/assets/styles-CcuRr74i.js×12, out/renderer/assets/button-CdMB8iWG.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `uppercase` | 1 | 31 | 113 | out/renderer/assets/styles-CcuRr74i.js×30, out/extension-host/index.js×8, out/host/chunk-LKZBOKT2.js×8, out/main/chunk-2UP6ZT6J.js×8, out/plugin-sandbox/gen-ui.js×8 |
| `vbox` | 1 | 4 | 4 | out/renderer/assets/katex-Ba_XwKQ9.js×1, out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/tex-CErfU59b.js×1, out/renderer/assets/tex-CyIVZK4F.js×1 |
| `vertical-separator` | 1 | 2 | 2 | out/renderer/assets/katex-Ba_XwKQ9.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `visible` | 1 | 52 | 479 | out/renderer/assets/styles-CcuRr74i.js×190, out/main/index.js×47, out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js×25, out/renderer/assets/cytoscape.esm-BkOOBMON.js×21, out/renderer/assets/IntlProvider-Bn0ooiX2.js×20 |
| `vlist-r` | 1 | 2 | 4 | out/renderer/assets/katex-Ba_XwKQ9.js×3, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `vlist-s` | 1 | 2 | 2 | out/renderer/assets/katex-Ba_XwKQ9.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `vlist-t2` | 1 | 2 | 2 | out/renderer/assets/katex-Ba_XwKQ9.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `w-10` | 1 | 3 | 4 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/pdf-viewer-DkErNiY0.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `w-11` | 1 | 3 | 4 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/pdf-viewer-DkErNiY0.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `w-12` | 1 | 3 | 5 | out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×2, out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `w-14` | 1 | 2 | 7 | out/renderer/assets/styles-CcuRr74i.js×6, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `w-16` | 1 | 2 | 3 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `w-20` | 1 | 2 | 4 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `w-24` | 1 | 3 | 7 | out/renderer/assets/styles-CcuRr74i.js×5, out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `w-28` | 1 | 2 | 7 | out/renderer/assets/styles-CcuRr74i.js×6, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `w-29` | 1 | 2 | 3 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `w-32` | 1 | 3 | 6 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×1 |
| `w-36` | 1 | 2 | 5 | out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/styles-CcuRr74i.js×2 |
| `w-39` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `w-4` | 1 | 3 | 17 | out/renderer/assets/styles-CcuRr74i.js×15, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `w-40` | 1 | 2 | 11 | out/renderer/assets/styles-CcuRr74i.js×10, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `w-44` | 1 | 2 | 9 | out/renderer/assets/styles-CcuRr74i.js×7, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `w-48` | 1 | 2 | 24 | out/renderer/assets/styles-CcuRr74i.js×20, out/renderer/assets/styles-BBAJDbtu.css×4 |
| `w-5` | 1 | 2 | 13 | out/renderer/assets/styles-CcuRr74i.js×11, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `w-50` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `w-52` | 1 | 2 | 7 | out/renderer/assets/styles-CcuRr74i.js×6, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `w-56` | 1 | 2 | 10 | out/renderer/assets/styles-CcuRr74i.js×8, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `w-6` | 1 | 3 | 20 | out/renderer/assets/styles-CcuRr74i.js×15, out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×1 |
| `w-60` | 1 | 2 | 3 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `w-64` | 1 | 2 | 26 | out/renderer/assets/styles-CcuRr74i.js×22, out/renderer/assets/styles-BBAJDbtu.css×4 |
| `w-7` | 1 | 2 | 13 | out/renderer/assets/styles-CcuRr74i.js×9, out/renderer/assets/styles-BBAJDbtu.css×4 |
| `w-72` | 1 | 3 | 11 | out/renderer/assets/styles-CcuRr74i.js×9, out/renderer/assets/pptxElementReference-BpYv9E0_.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `w-8` | 1 | 4 | 7 | out/renderer/assets/styles-CcuRr74i.js×4, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×1, out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/material-icons/nx.svg×1 |
| `w-80` | 1 | 3 | 23 | out/renderer/assets/styles-CcuRr74i.js×20, out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×1 |
| `w-9` | 1 | 2 | 4 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `w-96` | 1 | 2 | 5 | out/renderer/assets/styles-CcuRr74i.js×4, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `w-auto` | 1 | 4 | 42 | out/renderer/assets/styles-CcuRr74i.js×27, out/renderer/assets/styles-BBAJDbtu.css×13, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×1, out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×1 |
| `w-dvw` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `w-fit` | 1 | 2 | 50 | out/renderer/assets/styles-CcuRr74i.js×47, out/renderer/assets/styles-BBAJDbtu.css×3 |
| `w-full` | 1 | 15 | 509 | out/renderer/assets/styles-CcuRr74i.js×449, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×20, out/renderer/assets/styles-BBAJDbtu.css×17, out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×3, out/renderer/assets/pptxElementReference-BpYv9E0_.js×3 |
| `w-max` | 1 | 4 | 20 | out/renderer/assets/styles-CcuRr74i.js×17, out/renderer/assets/pdf-viewer-DkErNiY0.js×1, out/renderer/assets/previewPaneOfficeDocxContent-BdrP7BMq.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `w-px` | 1 | 4 | 26 | out/renderer/assets/styles-CcuRr74i.js×19, out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×2, out/renderer/assets/pdf-viewer-DkErNiY0.js×1 |
| `w-screen` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `w-sm` | 1 | 1 | 1 | out/renderer/assets/styles-BBAJDbtu.css×1 |
| `wf-agent-pill` | 1 | 2 | 3 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `wf-face-body` | 1 | 2 | 5 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `wf-ghost` | 1 | 2 | 4 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `wf-lit` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `wf-more-face` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `wf-motion` | 1 | 2 | 11 | out/renderer/assets/styles-CcuRr74i.js×10, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `wf-pill-go-rest` | 1 | 2 | 4 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `wf-rail-march` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `wf-stream-flow` | 1 | 2 | 4 | out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/styles-CcuRr74i.js×1 |
| `wf-tail-stub` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `wf-timeline` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `wf-ws-entry` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `whitespace-normal` | 1 | 4 | 32 | out/renderer/assets/styles-CcuRr74i.js×25, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×4, out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/pptxElementReference-BpYv9E0_.js×1 |
| `whitespace-nowrap` | 1 | 5 | 99 | out/renderer/assets/styles-CcuRr74i.js×93, out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/button-CdMB8iWG.js×1, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×1, out/renderer/assets/pptxElementReference-BpYv9E0_.js×1 |
| `whitespace-pre` | 1 | 2 | 4 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `whitespace-pre-line` | 1 | 3 | 13 | out/renderer/assets/styles-CcuRr74i.js×9, out/renderer/assets/pptxElementReference-BpYv9E0_.js×3, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `whitespace-pre-wrap` | 1 | 2 | 100 | out/renderer/assets/styles-CcuRr74i.js×99, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `will-change-transform` | 1 | 2 | 3 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `workspace-remote-connecting-breathe` | 1 | 1 | 3 | out/renderer/assets/styles-BBAJDbtu.css×3 |
| `wrap-anywhere` | 1 | 3 | 4 | out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×2, out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `x-arrow` | 1 | 2 | 2 | out/renderer/assets/katex-Ba_XwKQ9.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `x-arrow-pad` | 1 | 1 | 1 | out/renderer/assets/styles-BBAJDbtu.css×1 |
| `xl` | 1 | 25 | 144 | out/renderer/assets/styles-CcuRr74i.js×25, out/renderer/assets/styles-BBAJDbtu.css×16, out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js×13, out/renderer/assets/xlsx-worker-DJiDdvsD.js×11, out/renderer/assets/pptxElementReference-BpYv9E0_.js×10 |
| `xterm-accessibility` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `xterm-char-measure-element` | 1 | 2 | 6 | out/renderer/assets/styles-CcuRr74i.js×5, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `xterm-decoration-overview-ruler` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `xterm-decoration-top` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `xterm-decoration-top-layer` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `xterm-dim` | 1 | 2 | 5 | out/renderer/assets/styles-CcuRr74i.js×4, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `xterm-helper-textarea` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `xterm-helpers` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `xterm-message` | 1 | 1 | 1 | out/renderer/assets/styles-BBAJDbtu.css×1 |
| `xterm-scroll-area` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `xterm-strikethrough` | 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `z-0` | 1 | 2 | 9 | out/renderer/assets/styles-CcuRr74i.js×7, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `z-1` | 1 | 2 | 6 | out/renderer/assets/styles-CcuRr74i.js×5, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `z-10` | 1 | 4 | 68 | out/renderer/assets/styles-CcuRr74i.js×55, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×6, out/renderer/assets/styles-BBAJDbtu.css×6, out/renderer/assets/AppUsageModelUsagePieChart-DLzIxVrw.js×1 |
| `z-2` | 1 | 3 | 4 | out/renderer/assets/cytoscape.esm-BkOOBMON.js×2, out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `z-20` | 1 | 4 | 31 | out/renderer/assets/styles-CcuRr74i.js×27, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×2, out/renderer/assets/AppUsageModelUsagePieChart-DLzIxVrw.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `z-30` | 1 | 2 | 15 | out/renderer/assets/styles-CcuRr74i.js×14, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `z-40` | 1 | 2 | 9 | out/renderer/assets/styles-CcuRr74i.js×8, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `z-50` | 1 | 3 | 23 | out/renderer/assets/styles-CcuRr74i.js×18, out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js×3, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `zcode-turn-navigator-enter` | 1 | 2 | 4 | out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/styles-CcuRr74i.js×1 |
| `zoom-in-75` | 1 | 2 | 3 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `zoom-in-95` | 1 | 3 | 17 | out/renderer/assets/styles-CcuRr74i.js×11, out/renderer/assets/styles-BBAJDbtu.css×5, out/renderer/assets/pptxElementReference-BpYv9E0_.js×1 |

## 附录 B：P1 全部 data/aria 属性（73 项）

> `r1表记` = components-r1.md §1.3 的公开数字；`宽松` = 用 r1 自述的 `\[([^\]]+)\]` 方法对嵌套感知选择器复算；`真实` = 负向后顾排除转义类名后的属性选择器。`r1表记−真实` 中可归因于转义类名的部分已在正文说明。

| 属性 | r1表记 | 宽松 | 真实 | 有值组合数 / 次数 | O文件 | O命中 | 来源路径（O，最多 5） |
|---|---:|---:|---:|---:|---:|---|
| `data-state` | 111 | 107 | 107 | 8 / 107 | 4 | 173 | out/renderer/assets/styles-BBAJDbtu.css×111, out/renderer/assets/styles-CcuRr74i.js×55, out/renderer/assets/pptxElementReference-BpYv9E0_.js×4, out/main/index.js×3 |
| `data-slot` | 94 | 71 | 67 | 23 / 57 | 5 | 264 | out/renderer/assets/styles-CcuRr74i.js×157, out/renderer/assets/styles-BBAJDbtu.css×94, out/renderer/assets/pptxElementReference-BpYv9E0_.js×11, out/renderer/assets/button-CdMB8iWG.js×1, out/renderer/assets/chart-LsLLVFPz.js×1 |
| `data-active` | 36 | 36 | 36 | 1 / 18 | 3 | 113 | out/renderer/assets/styles-BBAJDbtu.css×72, out/renderer/assets/styles-CcuRr74i.js×35, out/renderer/assets/usageStatsUiParts-DUom07mj.js×6 |
| `data-orientation` | 36 | 36 | 36 | 2 / 36 | 2 | 45 | out/renderer/assets/styles-BBAJDbtu.css×36, out/renderer/assets/styles-CcuRr74i.js×9 |
| `data-size` | 32 | 32 | 32 | 3 / 32 | 3 | 38 | out/renderer/assets/styles-BBAJDbtu.css×32, out/renderer/assets/styles-CcuRr74i.js×5, out/renderer/assets/button-CdMB8iWG.js×1 |
| `aria-expanded` | 25 | 25 | 25 | 1 / 25 | 5 | 139 | out/renderer/assets/styles-CcuRr74i.js×79, out/renderer/assets/styles-BBAJDbtu.css×48, out/renderer/assets/button-CdMB8iWG.js×10, out/renderer/assets/chart-LsLLVFPz.js×1, out/renderer/assets/pptxElementReference-BpYv9E0_.js×1 |
| `aria-orientation` | 24 | 24 | 24 | 2 / 24 | 3 | 35 | out/renderer/assets/styles-BBAJDbtu.css×24, out/renderer/assets/styles-CcuRr74i.js×10, out/renderer/assets/chart-LsLLVFPz.js×1 |
| `data-disabled` | 22 | 22 | 22 | 2 / 16 | 2 | 76 | out/renderer/assets/styles-CcuRr74i.js×42, out/renderer/assets/styles-BBAJDbtu.css×34 |
| `aria-invalid` | 23 | 23 | 17 | 1 / 17 | 5 | 87 | out/renderer/assets/styles-CcuRr74i.js×39, out/renderer/assets/styles-BBAJDbtu.css×34, out/renderer/assets/pptxElementReference-BpYv9E0_.js×8, out/renderer/assets/button-CdMB8iWG.js×5, out/renderer/assets/chart-LsLLVFPz.js×1 |
| `data-composer-compact` | 17 | 17 | 17 | 2 / 16 | 2 | 18 | out/renderer/assets/styles-BBAJDbtu.css×17, out/renderer/assets/styles-CcuRr74i.js×1 |
| `data-highlighted` | 17 | 17 | 17 | 0 / 0 | 2 | 21 | out/renderer/assets/styles-BBAJDbtu.css×17, out/renderer/assets/styles-CcuRr74i.js×4 |
| `data-closed` | 16 | 16 | 16 | 1 / 8 | 3 | 72 | out/renderer/assets/styles-CcuRr74i.js×37, out/renderer/assets/styles-BBAJDbtu.css×32, out/renderer/assets/pptxElementReference-BpYv9E0_.js×3 |
| `data-variant` | 15 | 15 | 15 | 2 / 15 | 5 | 34 | out/renderer/assets/styles-BBAJDbtu.css×15, out/renderer/assets/styles-CcuRr74i.js×15, out/plugin-sandbox/visualize.css×2, out/plugin-sandbox/visualize.html×1, out/renderer/assets/button-CdMB8iWG.js×1 |
| `data-eye-expression` | 12 | 12 | 12 | 7 / 11 | 2 | 14 | out/renderer/assets/styles-BBAJDbtu.css×12, out/renderer/assets/styles-CcuRr74i.js×2 |
| `data-image-thumbnail-trigger` | 24 | 12 | 12 | 0 / 0 | 2 | 38 | out/renderer/assets/styles-BBAJDbtu.css×24, out/renderer/assets/styles-CcuRr74i.js×14 |
| `data-open` | 12 | 12 | 12 | 1 / 6 | 3 | 62 | out/renderer/assets/styles-CcuRr74i.js×35, out/renderer/assets/styles-BBAJDbtu.css×24, out/renderer/assets/pptxElementReference-BpYv9E0_.js×3 |
| `data-align` | 18 | 10 | 10 | 4 / 10 | 3 | 28 | out/renderer/assets/styles-BBAJDbtu.css×18, out/renderer/assets/styles-CcuRr74i.js×9, out/renderer/assets/pptxElementReference-BpYv9E0_.js×1 |
| `data-motion` | 10 | 10 | 10 | 6 / 10 | 2 | 11 | out/renderer/assets/styles-BBAJDbtu.css×10, out/renderer/assets/styles-CcuRr74i.js×1 |
| `data-composer-model-icon` | 9 | 9 | 9 | 1 / 9 | 1 | 9 | out/renderer/assets/styles-BBAJDbtu.css×9 |
| `data-phase` | 8 | 8 | 8 | 3 / 8 | 2 | 14 | out/renderer/assets/styles-BBAJDbtu.css×8, out/renderer/assets/styles-CcuRr74i.js×6 |
| `data-unchecked` | 8 | 8 | 8 | 1 / 4 | 2 | 19 | out/renderer/assets/styles-BBAJDbtu.css×16, out/renderer/assets/styles-CcuRr74i.js×3 |
| `data-checked` | 7 | 7 | 7 | 2 / 4 | 2 | 21 | out/renderer/assets/styles-BBAJDbtu.css×13, out/renderer/assets/styles-CcuRr74i.js×8 |
| `data-expression` | 7 | 7 | 7 | 7 / 7 | 2 | 8 | out/renderer/assets/styles-BBAJDbtu.css×7, out/renderer/assets/styles-CcuRr74i.js×1 |
| `data-separator` | 7 | 7 | 7 | 2 / 7 | 2 | 65 | out/renderer/assets/styles-CcuRr74i.js×58, out/renderer/assets/styles-BBAJDbtu.css×7 |
| `data-side` | 7 | 7 | 7 | 4 / 7 | 2 | 8 | out/renderer/assets/styles-BBAJDbtu.css×7, out/renderer/assets/pptxElementReference-BpYv9E0_.js×1 |
| `data-lamp` | 6 | 6 | 6 | 3 / 6 | 2 | 11 | out/renderer/assets/styles-BBAJDbtu.css×6, out/renderer/assets/styles-CcuRr74i.js×5 |
| `data-rail-position` | 6 | 6 | 6 | 3 / 6 | 2 | 7 | out/renderer/assets/styles-BBAJDbtu.css×6, out/renderer/assets/styles-CcuRr74i.js×1 |
| `data-selected` | 6 | 6 | 6 | 1 / 6 | 2 | 26 | out/renderer/assets/styles-CcuRr74i.js×16, out/renderer/assets/styles-BBAJDbtu.css×10 |
| `data-icon` | 4 | 4 | 4 | 2 / 4 | 2 | 35 | out/renderer/assets/styles-CcuRr74i.js×31, out/renderer/assets/styles-BBAJDbtu.css×4 |
| `data-zcode-collapsible-animate-close` | 4 | 4 | 4 | 1 / 4 | 1 | 4 | out/renderer/assets/styles-BBAJDbtu.css×4 |
| `data-dragging` | 3 | 3 | 3 | 1 / 3 | 2 | 6 | out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/styles-CcuRr74i.js×3 |
| `data-highspeed` | 3 | 3 | 3 | 1 / 3 | 2 | 5 | out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/styles-CcuRr74i.js×2 |
| `data-position` | 4 | 3 | 3 | 1 / 3 | 2 | 6 | out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/styles-CcuRr74i.js×2 |
| `data-reasoning-scroll-mask` | 6 | 3 | 3 | 0 / 0 | 2 | 10 | out/renderer/assets/styles-BBAJDbtu.css×6, out/renderer/assets/styles-CcuRr74i.js×4 |
| `data-v4-user-input-bubble` | 3 | 3 | 3 | 0 / 0 | 2 | 5 | out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/styles-CcuRr74i.js×2 |
| `data-zcode-reveal` | 3 | 3 | 3 | 1 / 1 | 2 | 6 | out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/styles-CcuRr74i.js×3 |
| `data-zcode-reveal-marker` | 3 | 3 | 3 | 1 / 1 | 2 | 5 | out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/styles-CcuRr74i.js×2 |
| `aria-hidden` | 3 | 2 | 2 | 1 / 2 | 19 | 897 | out/renderer/assets/styles-CcuRr74i.js×824, out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js×17, out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js×17, out/renderer/assets/pptxElementReference-BpYv9E0_.js×12, out/main/index.js×4 |
| `data-composer-layout` | 3 | 2 | 2 | 0 / 0 | 2 | 5 | out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/styles-CcuRr74i.js×2 |
| `data-consecutive-summary-group` | 2 | 2 | 2 | 0 / 0 | 2 | 4 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×2 |
| `data-conversation-work-items` | 2 | 2 | 2 | 1 / 1 | 2 | 5 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `data-fill-on` | 2 | 2 | 2 | 1 / 2 | 2 | 6 | out/renderer/assets/styles-CcuRr74i.js×4, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `data-highspeed-entrance` | 2 | 2 | 2 | 1 / 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `data-radix-scroll-area-viewport` | 4 | 2 | 2 | 0 / 0 | 2 | 9 | out/renderer/assets/styles-CcuRr74i.js×5, out/renderer/assets/styles-BBAJDbtu.css×4 |
| `data-workspace-sidebar-resizing` | 3 | 2 | 2 | 1 / 2 | 2 | 5 | out/renderer/assets/styles-BBAJDbtu.css×3, out/renderer/assets/styles-CcuRr74i.js×2 |
| `data-zcode-chat-loading-animate` | 2 | 2 | 2 | 1 / 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `data-zcode-chat-loading-slot` | 4 | 2 | 2 | 0 / 0 | 2 | 7 | out/renderer/assets/styles-BBAJDbtu.css×4, out/renderer/assets/styles-CcuRr74i.js×3 |
| `data-zcode-pptx-render-surface` | 2 | 2 | 2 | 0 / 0 | 2 | 4 | out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js×2, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `data-zcode-stream-animate` | 2 | 2 | 2 | 1 / 2 | 2 | 3 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×1 |
| `aria-disabled` | 1 | 1 | 1 | 1 / 1 | 7 | 37 | out/renderer/assets/styles-CcuRr74i.js×23, out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js×7, out/plugin-sandbox/visualize.css×2, out/renderer/assets/styles-BBAJDbtu.css×2, out/plugin-sandbox/visualize.html×1 |
| `data-align-trigger` | 1 | 1 | 1 | 1 / 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `data-bot-group-delivery` | 2 | 1 | 1 | 0 / 0 | 2 | 6 | out/renderer/assets/styles-CcuRr74i.js×4, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `data-browser-resize-dimmed` | 1 | 1 | 1 | 1 / 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `data-capsule-keep-label` | 2 | 1 | 1 | 1 / 1 | 2 | 4 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×2 |
| `data-composer-model-list` | 2 | 1 | 1 | 0 / 0 | 2 | 4 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×2 |
| `data-composer-provider-list` | 2 | 2 | 1 | 0 / 0 | 2 | 4 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×2 |
| `data-filled` | 1 | 1 | 1 | 1 / 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `data-fork-highlight` | 1 | 1 | 1 | 1 / 1 | 1 | 1 | out/renderer/assets/styles-BBAJDbtu.css×1 |
| `data-hovered` | 1 | 1 | 1 | 1 / 1 | 2 | 16 | out/renderer/assets/styles-CcuRr74i.js×15, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `data-inset` | 1 | 1 | 1 | 0 / 0 | 2 | 16 | out/renderer/assets/styles-CcuRr74i.js×14, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `data-max` | 1 | 1 | 1 | 1 / 1 | 3 | 4 | out/renderer/assets/pptxElementReference-BpYv9E0_.js×2, out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `data-mention-category` | 1 | 1 | 1 | 1 / 1 | 2 | 3 | out/renderer/assets/styles-CcuRr74i.js×2, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `data-placeholder` | 1 | 1 | 1 | 0 / 0 | 2 | 5 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `data-project-sidebar-panel` | 1 | 1 | 1 | 1 / 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `data-radix-popper-content-wrapper` | 1 | 1 | 1 | 0 / 0 | 2 | 2 | out/renderer/assets/pptxElementReference-BpYv9E0_.js×1, out/renderer/assets/styles-BBAJDbtu.css×1 |
| `data-reasoning-content` | 2 | 1 | 1 | 0 / 0 | 2 | 4 | out/renderer/assets/styles-BBAJDbtu.css×2, out/renderer/assets/styles-CcuRr74i.js×2 |
| `data-scrolling` | 1 | 1 | 1 | 1 / 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `data-side-pane-tab-id` | 2 | 1 | 1 | 0 / 0 | 2 | 5 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `data-sidebar-divider-extension` | 1 | 1 | 1 | 0 / 0 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `data-summary-leading-icon` | 2 | 1 | 1 | 0 / 0 | 2 | 5 | out/renderer/assets/styles-CcuRr74i.js×3, out/renderer/assets/styles-BBAJDbtu.css×2 |
| `data-summary-preserve-color` | 1 | 1 | 1 | 0 / 0 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `data-visible` | 1 | 1 | 1 | 1 / 1 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |
| `data-workspace-shell` | 1 | 1 | 1 | 0 / 0 | 2 | 2 | out/renderer/assets/styles-BBAJDbtu.css×1, out/renderer/assets/styles-CcuRr74i.js×1 |

## 附录 C：P1 全部 `属性=值` 组合（120 组 / 516 次）

| 组合 | 次数 | P1 字符列（最多 6） | 来源 |
|---|---:|---|---|
| `data-state=open` | 40 | 218397, 218484, 218571, 218665, 218762, 218853 | P1 |
| `aria-expanded=true` | 25 | 213230, 213351, 265999, 266092, 266180, 266267 | P1 |
| `data-state=closed` | 25 | 218311, 281857, 282148, 282430, 282501, 282577 | P1 |
| `data-state=active` | 23 | 280823, 280916, 280999, 281085, 281301, 334558 | P1 |
| `data-orientation=vertical` | 22 | 216808, 216932, 217052, 217191, 219902, 220018 | P1 |
| `data-active=false` | 18 | 334558, 334706, 334884, 335058, 335281, 335600 | P1 |
| `data-size=sm` | 18 | 212447, 217774, 217927, 218035, 218162, 277561 | P1 |
| `aria-invalid=true` | 17 | 263853, 263980, 264336, 264511, 268090, 268169 | P1 |
| `data-orientation=horizontal` | 14 | 216525, 216668, 219644, 219774, 235409, 235596 | P1 |
| `aria-orientation=horizontal` | 12 | 269293, 269401, 269508, 269609, 269709, 269804 | P1 |
| `aria-orientation=vertical` | 12 | 271011, 271114, 271237, 271329, 271405, 271501 | P1 |
| `data-composer-compact=true` | 12 | 213730, 214288, 214288, 214288, 214288, 214288 | P1 |
| `data-disabled=true` | 10 | 303, 215870, 273991, 274068, 333481, 333649 | P1 |
| `data-variant=line` | 10 | 219325, 286607, 336257, 336257, 336614, 336614 | P1 |
| `data-composer-model-icon=true` | 9 | 214560, 214698, 214838, 214973, 215109, 215274 | P1 |
| `data-size=default` | 9 | 217319, 217480, 277335, 277402, 331756, 331756 | P1 |
| `data-slot=kbd` | 9 | 262878, 262971, 279457, 279532, 279604, 279707 | P1 |
| `data-closed=false` | 8 | 329428, 329584, 329944, 330090, 330240, 330585 | P1 |
| `data-slot=select-value` | 7 | 280101, 280256, 280341, 280425, 280538, 280634 | P1 |
| `data-state=checked` | 7 | 281415, 281509, 281607, 281707, 331046, 331756 | P1 |
| `data-disabled=false` | 6 | 333481, 333649, 333828, 333999, 334144, 334314 | P1 |
| `data-open=false` | 6 | 328183, 328531, 328871, 328997, 329131, 329285 | P1 |
| `data-selected=true` | 6 | 219463, 275671, 333052, 333149, 333248, 363176 | P1 |
| `data-eye-expression=dots` | 5 | 482549, 484015, 484143, 484242, 485935 | P1 |
| `data-size=lg` | 5 | 212276, 217627, 277455, 372445, 372906 | P1 |
| `data-slot=alert-description` | 5 | 278260, 278429, 278598, 278820, 278820 | P1 |
| `data-slot=progress-indicator` | 5 | 467751, 467852, 468094, 468293, 468639 | P1 |
| `data-variant=destructive` | 5 | 286090, 286287, 286455, 362772, 362993 | P1 |
| `data-align=block-end` | 4 | 261922, 264821, 264909, 370037 | P1 |
| `data-align=block-start` | 4 | 261922, 265009, 265101, 370171 | P1 |
| `data-composer-compact=icon` | 4 | 273034, 273174, 273265, 273360 | P1 |
| `data-phase=stable` | 4 | 411467, 411837, 411971, 412390 | P1 |
| `data-separator=hover` | 4 | 276094, 276327, 276474, 276572 | P1 |
| `data-state=indeterminate` | 4 | 283421, 283524, 373619, 373785 | P1 |
| `data-state=unchecked` | 4 | 331990, 332209, 332898, 332898 | P1 |
| `data-unchecked=false` | 4 | 331990, 332209, 332898, 332898 | P1 |
| `data-zcode-collapsible-animate-close=true` | 4 | 464971, 465102, 465660, 465660 | P1 |
| `data-checked=false` | 3 | 331046, 331756, 331756 | P1 |
| `data-dragging=true` | 3 | 274141, 480098, 480148 | P1 |
| `data-highspeed=true` | 3 | 723, 723, 1074 | P1 |
| `data-motion=dots-wave` | 3 | 484015, 484143, 484242 | P1 |
| `data-phase=handoff` | 3 | 411267, 412390, 412678 | P1 |
| `data-position=popper` | 3 | 275469, 275569, 351135 | P1 |
| `data-separator=active` | 3 | 275778, 275888, 275988 | P1 |
| `data-side=left` | 3 | 105, 276779, 276887 | P1 |
| `data-slot=command-input-wrapper` | 3 | 279387, 352091, 352240 | P1 |
| `data-slot=dialog-close` | 3 | 352348, 429302, 429444 | P1 |
| `data-slot=select-trigger` | 3 | 353130, 366947, 367150 | P1 |
| `data-state=delayed-open` | 3 | 282882, 283171, 283259 | P1 |
| `aria-hidden=true` | 2 | 366947, 486596 | P1 |
| `data-fill-on=true` | 2 | 477432, 485771 | P1 |
| `data-highspeed-entrance=restore` | 2 | 414507, 414612 | P1 |
| `data-icon=inline-end` | 2 | 262021, 262127 | P1 |
| `data-icon=inline-start` | 2 | 262238, 262347 | P1 |
| `data-lamp=done` | 2 | 478085, 478210 | P1 |
| `data-lamp=failed` | 2 | 478341, 478468 | P1 |
| `data-lamp=pending` | 2 | 477825, 477953 | P1 |
| `data-motion=blink` | 2 | 482606, 482953 | P1 |
| `data-motion=morph` | 2 | 482739, 483095 | P1 |
| `data-rail-position=above` | 2 | 471403, 471559 | P1 |
| `data-rail-position=below` | 2 | 471120, 471252 | P1 |
| `data-rail-position=full` | 2 | 471718, 471826 | P1 |
| `data-side=right` | 2 | 277006, 277118 | P1 |
| `data-slot=accordion-trigger-icon` | 2 | 277979, 278090 | P1 |
| `data-slot=alert-action` | 2 | 262458, 262546 | P1 |
| `data-slot=avatar` | 2 | 278933, 279255 | P1 |
| `data-slot=combobox-content` | 2 | 261389, 261518 | P1 |
| `data-slot=dropdown-menu-item` | 2 | 352454, 352585 | P1 |
| `data-slot=scroll-area-thumb` | 2 | 352689, 352825 | P1 |
| `data-workspace-sidebar-resizing=true` | 2 | 286790, 375173 | P1 |
| `data-zcode-chat-loading-animate=true` | 2 | 464800, 465660 | P1 |
| `data-zcode-stream-animate=true` | 2 | 464614, 465660 | P1 |
| `aria-disabled=true` | 1 | 265920 | P1 |
| `data-align=inline-end` | 1 | 370309 | P1 |
| `data-align=inline-start` | 1 | 370452 | P1 |
| `data-align-trigger=true` | 1 | 272950 | P1 |
| `data-browser-resize-dimmed=true` | 1 | 469053 | P1 |
| `data-capsule-keep-label=true` | 1 | 263366 | P1 |
| `data-checked=true` | 1 | 213478 | P1 |
| `data-conversation-work-items=group` | 1 | 487447 | P1 |
| `data-expression=confused` | 1 | 482549 | P1 |
| `data-expression=dots` | 1 | 482549 | P1 |
| `data-expression=focused` | 1 | 482549 | P1 |
| `data-expression=happy` | 1 | 482549 | P1 |
| `data-expression=pill` | 1 | 482549 | P1 |
| `data-expression=sad` | 1 | 482549 | P1 |
| `data-expression=sleepy` | 1 | 482549 | P1 |
| `data-eye-expression=confused` | 1 | 482549 | P1 |
| `data-eye-expression=focused` | 1 | 482549 | P1 |
| `data-eye-expression=happy` | 1 | 482549 | P1 |
| `data-eye-expression=pill` | 1 | 482549 | P1 |
| `data-eye-expression=sad` | 1 | 482549 | P1 |
| `data-eye-expression=sleepy` | 1 | 482549 | P1 |
| `data-filled=true` | 1 | 1645 | P1 |
| `data-fork-highlight=true` | 1 | 470112 | P1 |
| `data-hovered=true` | 1 | 1735 | P1 |
| `data-max=true` | 1 | 1225 | P1 |
| `data-mention-category=plugins` | 1 | 486446 | P1 |
| `data-motion=float` | 1 | 483533 | P1 |
| `data-motion=hop` | 1 | 482822 | P1 |
| `data-motion=shake` | 1 | 483641 | P1 |
| `data-phase=diffusing` | 1 | 411133 | P1 |
| `data-project-sidebar-panel=navigation` | 1 | 486596 | P1 |
| `data-scrolling=true` | 1 | 480098 | P1 |
| `data-side=bottom` | 1 | 276670 | P1 |
| `data-side=top` | 1 | 277234 | P1 |
| `data-slot=button-group` | 1 | 265200 | P1 |
| `data-slot=card-action` | 1 | 262671 | P1 |
| `data-slot=card-description` | 1 | 262798 | P1 |
| `data-slot=checkbox-checked-icon` | 1 | 373619 | P1 |
| `data-slot=checkbox-indeterminate-icon` | 1 | 373785 | P1 |
| `data-slot=collapsible-content` | 1 | 363616 | P1 |
| `data-slot=command-shortcut` | 1 | 212757 | P1 |
| `data-slot=input-group-control` | 1 | 263499 | P1 |
| `data-slot=select-scroll-down-button` | 1 | 353044 | P1 |
| `data-slot=select-scroll-up-button` | 1 | 353044 | P1 |
| `data-state=inactive` | 1 | 283335 | P1 |
| `data-visible=true` | 1 | 286679 | P1 |
| `data-zcode-reveal=new` | 1 | 464360 | P1 |
| `data-zcode-reveal-marker=new` | 1 | 464568 | P1 |

## 附录 D：核心组件族 CSS 规则逐条（P1 字符列）

> 选择器起点经嵌套块配对还原；声明去掉嵌套块后按 `;` 切分。`外层` 是该规则所在的 at-rule 前导（若有）。列号 = `{` 的下标 + 1。

### D.1 wf-*（119 规则 / 218 声明）

| 列 | 外层 | 选择器 | 声明 |
|---:|---|---|---|
| 470337 | `` | `.wf-rail-march:after` | `content:""; background:linear-gradient(90deg, transparent, var(--color-warning) 80%); border-radius:9999px; height:1.5px; position:absolute; top:-1.25px; left:0; right:-4px` |
| 470511 | `` | `.wf-lit` | `fill:none; stroke-width:1.5px; stroke-linecap:round` |
| 470577 | `` | `.wf-rail-stream` | `border-top-color:#0000` |
| 470623 | `` | `.wf-rail-stream:before` | `content:""; background:linear-gradient(90deg, var(--color-foreground-subtlest) calc(50% - 11px), transparent calc(50% - 11px) calc(50% + 11px), var(--color-foreground-subtlest) calc(50% + 11px)); border-radius:9999px; height:1px; position:absolute; top:-1px; left:0; right:0` |
| 471011 | `` | `.wf-stream-flow` | `animation:wf-stream-flow 1.2s var(--wf-ease,ease-in-out) infinite` |
| 471120 | `` | `.wf-spine-march[data-rail-position=below]` | `background:linear-gradient(#0000,#cd8900b3)` |
| 471252 | `` | `.wf-spine-march[data-rail-position=below]` | `background:linear-gradient(180deg, transparent, color-mix(in oklab, var(--color-warning) 70%, transparent))` |
| 471403 | `` | `.wf-spine-march[data-rail-position=above]` | `background:linear-gradient(180deg, #cd8900b3, var(--color-warning))` |
| 471559 | `` | `.wf-spine-march[data-rail-position=above]` | `background:linear-gradient(180deg, color-mix(in oklab, var(--color-warning) 70%, transparent), var(--color-warning))` |
| 471718 | `` | `.wf-spine-march[data-rail-position=full]` | `background:#cd8900b3` |
| 471826 | `` | `.wf-spine-march[data-rail-position=full]` | `background:color-mix(in oklab, var(--color-warning) 70%, transparent)` |
| 471908 | `` | `.wf-motion` | `--wf-t-fast:.12s; --wf-t-base:.16s; --wf-t-enter:.2s; --wf-t-ink:.32s; --wf-ease:cubic-bezier(.22, .61, .36, 1); --wf-beat:1.6s` |
| 472040 | `` | `.wf-pill` | `transition:background-color var(--wf-t-base) var(--wf-ease), box-shadow var(--wf-t-base) var(--wf-ease), transform var(--wf-t-fast) var(--wf-ease); box-shadow:inset 0 0 0 1px #0000` |
| 472236 | `` | `.wf-pill-avatar` | `transition:transform var(--wf-t-base) var(--wf-ease), background-color var(--wf-t-base) var(--wf-ease)` |
| 472353 | `` | `.wf-pill-name` | `transition:color var(--wf-t-base) var(--wf-ease)` |
| 472414 | `` | `.wf-pill-go` | `opacity:0; transition:opacity var(--wf-t-base) var(--wf-ease), transform var(--wf-t-base) var(--wf-ease), color var(--wf-t-base) var(--wf-ease); transform:scale(.6)` |
| 472625 | `` | `.wf-pill-open:hover,.wf-pill-open:focus-visible` | `background-color:var(--color-surface-hover); box-shadow:inset 0 0 0 1px var(--wf-avatar,color-mix(in oklab, var(--color-neutral-950) 20%, transparent))` |
| 472870 | `` | `.wf-pill-open:hover,.wf-pill-open:focus-visible` | `box-shadow:inset 0 0 0 1px color-mix(in oklab, var(--wf-avatar,var(--color-border-hover)) 35%, transparent)` |
| 473000 | `` | `.wf-agent-pill:hover` | `box-shadow:none` |
| 473096 | `` | `.wf-pill-open:hover .wf-pill-avatar,.wf-pill-open:focus-visible .wf-pill-avatar` | `background-color:var(--wf-avatar,color-mix(in oklab, var(--color-neutral-950) 20%, transparent)); transform:scale(1.08)` |
| 473341 | `` | `.wf-pill-open:hover .wf-pill-avatar,.wf-pill-open:focus-visible .wf-pill-avatar` | `background-color:color-mix(in oklab, var(--wf-avatar,var(--color-border-hover)) 30%, transparent)` |
| 473516 | `` | `.wf-pill-open:hover .wf-pill-name,.wf-pill-open:focus-visible .wf-pill-name` | `color:var(--color-foreground)` |
| 473618 | `` | `.wf-pill-open:hover .wf-pill-go,.wf-pill-open:focus-visible .wf-pill-go` | `opacity:1; color:var(--color-foreground-subtle); transform:none` |
| 473694 | `` | `.wf-pill-tile` | `transition:background-color var(--wf-t-base) var(--wf-ease), color var(--wf-t-base) var(--wf-ease)` |
| 473869 | `` | `.wf-pill-open:hover .wf-pill-tile,.wf-pill-open:focus-visible .wf-pill-tile` | `background-color:var(--color-hover); color:var(--color-foreground)` |
| 474001 | `` | `.wf-pill-open:hover .wf-mark,.wf-pill-open:focus-visible .wf-mark` | `opacity:0; transform:scale(.6)` |
| 474052 | `` | `.wf-pill-open:active` | `transform:scale(.985)` |
| 474088 | `` | `.wf-more-face` | `box-shadow:0 0 0 1.5px var(--color-background); transition:margin-left var(--wf-t-base) var(--wf-ease); border-radius:35%` |
| 474226 | `` | `.wf-more-deck>*+*` | `margin-left:-5px` |
| 474325 | `` | `.wf-more-row:hover .wf-more-deck>*+*,.wf-more-row:focus-visible .wf-more-deck>*+*` | `margin-left:-2px` |
| 474359 | `` | `.wf-pill-go-rest` | `opacity:1; transform:none` |
| 474398 | `` | `.wf-meter-seg` | `transition:flex-grow var(--wf-t-ink) var(--wf-ease)` |
| 474469 | `` | `.wf-tile-hit:after` | `content:""; border-radius:.5rem; position:absolute; inset:0` |
| 474567 | `` | `.wf-tile:has(.wf-tile-hit:focus-visible)` | `outline:2px solid var(--color-ring)` |
| 474690 | `` | `.wf-tile:has(.wf-tile-hit:focus-visible)` | `outline:2px solid color-mix(in oklab, var(--color-ring) 40%, transparent)` |
| 474806 | `` | `.wf-tile:has(.wf-tile-hit:focus-visible)` | `outline-offset:2px; border-radius:.5rem` |
| 474860 | `` | `.wf-tile-frame` | `transition:border-color var(--wf-t-base) var(--wf-ease), transform var(--wf-t-fast) var(--wf-ease)` |
| 475070 | `` | `:is(.wf-tile:has(.wf-tile-open:hover) .wf-tile-frame,.wf-tile:has(.wf-tile-open:focus-visible) .wf-tile-frame)` | `border-color:var(--color-border-hover)` |
| 475185 | `` | `.wf-tile-open:hover .wf-pill-tile,.wf-tile-open:focus-visible .wf-pill-tile` | `background-color:var(--color-hover); color:var(--color-foreground)` |
| 475323 | `` | `.wf-tile-open:hover .wf-pill-go,.wf-tile-open:focus-visible .wf-pill-go` | `opacity:1; color:var(--color-foreground-subtle); transform:none` |
| 475451 | `` | `.wf-tile-open:hover .wf-mark,.wf-tile-open:focus-visible .wf-mark` | `opacity:0; transform:scale(.6)` |
| 475531 | `` | `.wf-tile:has(.wf-tile-open:active) .wf-tile-frame` | `transform:scale(.99)` |
| 475561 | `` | `.wf-line` | `transition:background-color var(--wf-t-base) var(--wf-ease)` |
| 475635 | `` | `.wf-line-icon` | `transition:color var(--wf-t-base) var(--wf-ease)` |
| 475732 | `` | `.wf-line-open:hover,.wf-line-open:focus-visible` | `background-color:var(--color-surface-hover)` |
| 475852 | `` | `.wf-line-open:hover .wf-line-icon,.wf-line-open:focus-visible .wf-line-icon` | `color:var(--color-foreground)` |
| 475954 | `` | `.wf-line-open:hover .wf-pill-go,.wf-line-open:focus-visible .wf-pill-go` | `opacity:1; color:var(--color-foreground-subtle); transform:none` |
| 476082 | `` | `.wf-line-open:hover .wf-mark,.wf-line-open:focus-visible .wf-mark` | `opacity:0; transform:scale(.6)` |
| 476128 | `` | `.wf-preview-doc` | `transform-origin:0 0; width:200%; height:200%; animation:wf-arrive var(--wf-t-ink,.32s) var(--wf-ease,ease); padding:22px 26px; position:absolute; top:0; left:0; overflow:hidden; transform:scale(.5)` |
| 476330 | `` | `.wf-station` | `transition:color var(--wf-t-base) var(--wf-ease)` |
| 476388 | `` | `.wf-lamp` | `transition:background-color var(--wf-t-ink) var(--wf-ease), border-color var(--wf-t-ink) var(--wf-ease), box-shadow var(--wf-t-base) var(--wf-ease)` |
| 476553 | `` | `.wf-lamp-running` | `box-shadow:0 0 0 3px #cd890033,0 0 0 3px #0000` |
| 476663 | `` | `.wf-lamp-running` | `box-shadow:0 0 0 3px color-mix(in oklab, var(--color-warning) 20%, transparent), 0 0 0 3px transparent` |
| 476789 | `` | `.wf-lamp-hole-waiting` | `box-shadow:0 0 0 3px #cd890033` |
| 476888 | `` | `.wf-lamp-hole-waiting` | `box-shadow:0 0 0 3px color-mix(in oklab, var(--color-warning) 20%, transparent)` |
| 476983 | `` | `.wf-tail-stub` | `-webkit-mask-image:linear-gradient(90deg,#000,#0000); mask-image:linear-gradient(90deg,#000,#0000)` |
| 477091 | `` | `.wf-ghost` | `opacity:.4` |
| 477117 | `` | `.wf-fill-frame` | `fill:none; stroke:var(--color-workflow-trace); stroke-width:1px; stroke-linecap:round; stroke-linejoin:round; stroke-dasharray:1; stroke-dashoffset:1px; opacity:0; transition:opacity .16s var(--wf-ease), stroke-dashoffset 0s linear .16s, stroke 0s linear .16s, stroke-width 0s linear .16s` |
| 477432 | `` | `.wf-fill-frame[data-fill-on=true]` | `opacity:1; stroke-dashoffset:0; transition:stroke-dashoffset .42s var(--wf-ease), opacity 0s` |
| 477544 | `` | `.wf-fill-frame-fresh` | `stroke:var(--color-warning); stroke-width:1.5px; animation:wf-fill-stroke .42s var(--wf-ease)` |
| 477725 | `` | `.wf-fill-head` | `transition:color var(--wf-t-base) var(--wf-ease)` |
| 477825 | `` | `.wf-station-open:hover .wf-lamp[data-lamp=pending]` | `box-shadow:0 0 0 3px #4040401a` |
| 477953 | `` | `.wf-station-open:hover .wf-lamp[data-lamp=pending]` | `box-shadow:0 0 0 3px color-mix(in oklab, var(--color-foreground) 10%, transparent)` |
| 478085 | `` | `.wf-station-open:hover .wf-lamp[data-lamp=done]` | `box-shadow:0 0 0 3px #00a5442e` |
| 478210 | `` | `.wf-station-open:hover .wf-lamp[data-lamp=done]` | `box-shadow:0 0 0 3px color-mix(in oklab, var(--color-success) 18%, transparent)` |
| 478341 | `` | `.wf-station-open:hover .wf-lamp[data-lamp=failed]` | `box-shadow:0 0 0 3px #e400142e` |
| 478468 | `` | `.wf-station-open:hover .wf-lamp[data-lamp=failed]` | `box-shadow:0 0 0 3px color-mix(in oklab, var(--color-destructive) 18%, transparent)` |
| 478561 | `` | `.wf-ink` | `transition:stroke var(--wf-t-ink) var(--wf-ease), fill var(--wf-t-ink) var(--wf-ease), border-color var(--wf-t-ink) var(--wf-ease)` |
| 478703 | `` | `.wf-arrive` | `animation:wf-arrive var(--wf-t-enter) var(--wf-ease)` |
| 478765 | `` | `.wf-mark` | `transform-origin:50%; animation:wf-mark .18s var(--wf-ease); transition:opacity var(--wf-t-base) var(--wf-ease), transform var(--wf-t-base) var(--wf-ease)` |
| 478929 | `` | `.wf-unfold` | `animation:wf-unfold var(--wf-t-enter) var(--wf-ease)` |
| 478991 | `` | `.wf-swap` | `animation:wf-swap var(--wf-t-enter) var(--wf-ease); display:inline-block` |
| 479072 | `` | `.wf-draw` | `stroke-dasharray:1; stroke-dashoffset:1px; animation:wf-draw .42s var(--wf-ease) forwards` |
| 479170 | `` | `.wf-caret` | `animation:1s step-end infinite wf-caret` |
| 479224 | `` | `.wf-rail-grow` | `transform-origin:0; animation:wf-rail-grow var(--wf-t-base) var(--wf-ease)` |
| 479307 | `` | `.wf-land` | `animation:wf-land var(--wf-t-enter) var(--wf-ease)` |
| 479368 | `` | `.wf-slide` | `animation:wf-slide .32s var(--wf-ease)` |
| 479423 | `` | `.wf-digest-plot` | `transition:height var(--wf-t-ink) var(--wf-ease)` |
| 479485 | `` | `.wf-scroller` | `scrollbar-width:none` |
| 479538 | `` | `.wf-scroller::-webkit-scrollbar` | `display:none` |
| 479564 | `` | `.wf-foldable` | `transition:opacity var(--wf-t-base) var(--wf-ease), visibility 0s linear 0s` |
| 479651 | `` | `.wf-folded` | `opacity:0; visibility:hidden; transition:opacity var(--wf-t-base) var(--wf-ease), visibility 0s linear var(--wf-t-base)` |
| 479784 | `` | `.wf-ledge-lamp` | `transition:transform var(--wf-t-base) var(--wf-ease)` |
| 479887 | `` | `.wf-ledge-lamp:hover,.wf-ledge-lamp:focus-visible` | `transform:scale(1.25)` |
| 479916 | `` | `.wf-sb` | `opacity:0; transition:opacity var(--wf-t-base) var(--wf-ease), height var(--wf-t-fast) var(--wf-ease)` |
| 480098 | `` | `.wf-timeline:hover .wf-sb,.wf-sb[data-scrolling=true],.wf-sb[data-dragging=true]` | `opacity:1` |
| 480148 | `` | `.wf-sb:hover,.wf-sb[data-dragging=true]` | `height:4px` |
| 480222 | `` | `.wf-lamp-running` | `animation:wf-beat var(--wf-beat,1.6s) var(--wf-ease,ease-in-out) infinite` |
| 480310 | `` | `.wf-ws-entry` | `transition:background-color var(--wf-t-base) var(--wf-ease)` |
| 480384 | `` | `.wf-ws-landed` | `animation:wf-ws-land 1.4s var(--wf-ease) 1` |
| 480438 | `` | `.wf-landed` | `animation:wf-land 1.2s var(--wf-ease) 1` |
| 480581 | `` | `.wf-landed` | `animation:none` |
| 480609 | `` | `.wf-ws-body` | `animation:wf-unfold var(--wf-t-enter) var(--wf-ease)` |
| 480674 | `` | `.wf-ws-peek` | `animation:wf-unfold var(--wf-t-enter) var(--wf-ease); -webkit-mask-composite:source-in; -webkit-mask-composite:source-in; -webkit-mask-composite:source-in; -webkit-mask-image:linear-gradient(#00000059,#000 40%),linear-gradient(90deg,#000 82%,#0000); mask-image:linear-gradient(#00000059,#000 40%),linear-gradient(90deg,#000 82%,#0000); -webkit-mask-composite:source-in; mask-composite:intersect` |
| 481074 | `` | `.wf-ws-rule` | `transform-origin:0; animation:wf-rail-grow var(--wf-t-ink) var(--wf-ease)` |
| 481160 | `` | `.wf-ws-shine` | `color:#0000; background:linear-gradient(90deg, var(--color-foreground-subtle) 0%, var(--color-foreground) 40%, var(--color-foreground-subtle) 80%); background-size:200% 100%; -webkit-background-clip:text; background-clip:text; animation:2.4s linear infinite wf-ws-shine` |
| 481691 | `` | `.wf-ws-landed,.wf-ws-body,.wf-ws-peek,.wf-ws-rule` | `animation:none` |
| 481719 | `` | `.wf-ws-shine` | `color:var(--color-foreground-subtle); background:0 0; animation:none` |
| 481796 | `` | `.wf-face` | `--wf-face-body:#54b9a6; --wf-face-eye:#fff; --wf-face-x:0px; --wf-face-y:0px; flex-shrink:0; min-width:20px; min-height:20px` |
| 481929 | `` | `.wf-face-eyes` | `transform:translate(var(--wf-face-x), var(--wf-face-y)); transition:transform .36s ease-in-out` |
| 482037 | `` | `.wf-face-lids` | `transform-box:fill-box; transform-origin:50%` |
| 482112 | `` | `.wf-face [data-eye-expression]` | `display:none` |
| 482549 | `` | `.wf-face[data-expression=dots] [data-eye-expression=dots],.wf-face[data-expression=pill] [data-eye-expression=pill],.wf-face[data-expression=happy] [data-eye-expression=happy],.wf-face[data-expression=sleepy] [data-eye-expression=sleepy],.wf-face[data-expressi` | `display:inline` |
| 482606 | `` | `.wf-face[data-motion=blink] .wf-face-lids` | `animation:wf-face-blink var(--wf-face-blink-time,.23s) ease-in-out var(--wf-face-blinks,2)` |
| 482739 | `` | `.wf-face[data-motion=morph] .wf-face-lids` | `animation:.18s ease-in-out wf-face-morph` |
| 482822 | `` | `.wf-face[data-motion=hop] .wf-face-bounce` | `animation:wf-face-hop .24s ease-in-out var(--wf-face-hops,2)` |
| 482899 | `` | `.wf-face-closed` | `opacity:0` |
| 482953 | `` | `.wf-face[data-motion=blink] .wf-face-closed` | `animation:wf-face-closed-blink var(--wf-face-blink-time,.23s) ease-in-out var(--wf-face-blinks,2)` |
| 483095 | `` | `.wf-face[data-motion=morph] .wf-face-closed` | `animation:.18s ease-in-out wf-face-closed-morph` |
| 483533 | `` | `.wf-face[data-motion=float] .wf-face-bounce` | `animation:wf-face-float .6s ease-in-out var(--wf-face-floats,1)` |
| 483641 | `` | `.wf-face[data-motion=shake] .wf-face-bounce` | `animation:wf-face-shake 90ms linear var(--wf-face-shakes,3)` |
| 484015 | `` | `.wf-face[data-motion=dots-wave] [data-eye-expression=dots] circle` | `animation:.5s ease-in-out both wf-face-dot-float` |
| 484143 | `` | `.wf-face[data-motion=dots-wave] [data-eye-expression=dots] circle:nth-child(2)` | `animation-delay:.2s` |
| 484242 | `` | `.wf-face[data-motion=dots-wave] [data-eye-expression=dots] circle:nth-child(3)` | `animation-delay:.4s` |
| 485447 | `` | `.wf-arrive,.wf-mark,.wf-unfold,.wf-swap,.wf-draw,.wf-caret,.wf-rail-grow,.wf-land,.wf-slide,.wf-fill-frame-fresh` | `animation:none` |
| 485471 | `` | `.wf-draw` | `stroke-dashoffset:0` |
| 485771 | `` | `.wf-pill,.wf-pill-avatar,.wf-pill-tile,.wf-pill-name,.wf-pill-go,.wf-mark,.wf-station,.wf-lamp,.wf-ink,.wf-tile-frame,.wf-line,.wf-line-icon,.wf-meter-seg,.wf-digest-plot,.wf-foldable,.wf-folded,.wf-ledge-lamp,.wf-fill-frame,.wf-fill-head,.wf-sb,.wf-fill-frame` | `transition:none` |
| 485803 | `` | `.wf-preview-doc` | `animation:none` |
| 485935 | `` | `.wf-face [data-eye-expression=dots] circle,.wf-face-body,.wf-face-lids,.wf-face-closed,.wf-face-eyes,.wf-face-bounce` | `transition:none; animation:none` |

### D.2 composer-*（24 规则 / 52 声明）

| 列 | 外层 | 选择器 | 声明 |
|---:|---|---|---|
| 155 | `` | `.composer-thought-slider` | `--composer-thought-slider-thumb:var(--color-white); --composer-thought-max-accent:var(--color-blue-500)` |
| 303 | `` | `.composer-thought-slider[data-disabled=true]` | `opacity:.5` |
| 364 | `` | `.composer-thought-slider:has(input:focus-visible)` | `outline:2px solid var(--color-ring); outline-offset:2px` |
| 450 | `` | `.composer-thought-slider-thumb` | `background:var(--composer-thought-slider-thumb); transition:left .12s ease-out` |
| 558 | `` | `.composer-thought-slider-fill` | `background:var(--color-success); transition:width .12s ease-out` |
| 723 | `` | `.composer-thought-slider-fill[data-highspeed=true],[data-highspeed=true]>.composer-thought-meter-fill` | `background:var(--color-blue-500)` |
| 793 | `` | `.composer-thought-slider-fill:before` | `content:""; border-radius:inherit; opacity:0; background:linear-gradient(270deg in oklch shorter hue, var(--composer-thought-max-accent) 0%, var(--color-success) 100%); transition:opacity .2s ease-out; position:absolute; inset:0` |
| 1074 | `` | `.composer-thought-slider-fill[data-highspeed=true]:before` | `background:linear-gradient(90deg in oklab, var(--color-blue-500) 0%, var(--color-purple-500) 100%)` |
| 1225 | `` | `.composer-thought-slider-fill[data-max=true]:before` | `opacity:1` |
| 1260 | `` | `.composer-thought-bubble` | `opacity:0; animation:linear infinite composer-thought-bubble-flow` |
| 1492 | `` | `.composer-thought-slider-stop` | `background:var(--color-foreground-subtlest); transition:scale .12s ease-out,opacity .12s ease-out; scale:1` |
| 1645 | `` | `.composer-thought-slider-stop[data-filled=true]` | `background:var(--color-white); opacity:.3` |
| 1735 | `` | `.composer-thought-slider-stop[data-hovered=true]` | `opacity:1; scale:1.75` |
| 1821 | `` | `.composer-thought-bubbles` | `display:none` |
| 1859 | `` | `.composer-thought-bubble` | `animation:none` |
| 2002 | `` | `.composer-thought-slider-stop,.composer-thought-slider-thumb,.composer-thought-slider-fill,.composer-thought-slider-fill:before` | `transition:none` |
| 2074 | `` | `.composer-thought-range::-webkit-slider-runnable-track` | `background:0 0; height:32px` |
| 2147 | `` | `.composer-thought-range::-webkit-slider-thumb` | `appearance:none; background:0 0; border:0; border-radius:50%; width:28px; height:28px; margin-top:2px` |
| 2285 | `` | `.composer-thought-range::-moz-range-track` | `background:0 0; height:32px` |
| 2354 | `` | `.composer-thought-range::-moz-range-thumb` | `background:0 0; border:0; border-radius:50%; width:28px; height:28px` |
| 2464 | `` | `.composer-thought-range::-moz-range-progress` | `background:0 0` |
| 430265 | `` | `.composer-status-popover` | `box-shadow:var(--shadow-status-panel)` |
| 430385 | `` | `:focus:not(.composer-status-popover),:focus-visible:not(.composer-status-popover)` | `box-shadow:none!important; -webkit-box-shadow:none!important` |
| 430602 | `` | `:focus:not(.composer-status-popover),:focus-visible:not(.composer-status-popover)` | `box-shadow:none!important` |

### D.3 highspeed-*（85 规则 / 340 声明）

| 列 | 外层 | 选择器 | 声明 |
|---:|---|---|---|
| 376200 | `` | `.highspeed-animated-gradient-text .animated-gradient-text` | `--animated-gradient-text-strong:var(--color-icon-purple); --animated-gradient-text-soft:#e12afb38` |
| 376401 | `` | `.highspeed-animated-gradient-text .animated-gradient-text` | `--animated-gradient-text-soft:color-mix(in srgb, var(--color-icon-purple) 22%, transparent)` |
| 410704 | `` | `.highspeed-composer-surface` | `isolation:isolate; border-radius:16px; transition:border-color 1.04s cubic-bezier(.45,0,.55,1),box-shadow 1.04s cubic-bezier(.45,0,.55,1); background-color:var(--color-input)!important; border:1px solid #0000!important` |
| 410994 | `` | `.highspeed-composer-surface:hover,.highspeed-composer-surface:focus-within` | `background-color:var(--color-input-focused)!important; border-color:#0000!important` |
| 411133 | `` | `.highspeed-composer-surface:has([data-phase=diffusing])` | `border:1px solid var(--color-highspeed-composer-border-pre-animation)!important` |
| 411267 | `` | `.highspeed-composer-surface:has([data-phase=handoff])` | `border:1px solid var(--color-highspeed-composer-border-pre-animation)!important; background-color:var(--color-highspeed-composer-surface)!important` |
| 411467 | `` | `.highspeed-composer-surface:has([data-phase=stable])` | `box-shadow:0 0 3px var(--color-highspeed-glow-01), 0 0 4px var(--color-highspeed-glow-04), 0 0 6.8px var(--color-highspeed-glow-15), 0 0 12px var(--color-highspeed-glow-26); border:1px solid var(--color-highspeed-composer-border-idle)!important; background-color:var(--color-highspeed-composer-surface)!important` |
| 411837 | `` | `.highspeed-composer-surface:has([data-phase=stable]):hover` | `border-color:var(--color-highspeed-composer-border-hover)!important` |
| 411971 | `` | `.highspeed-composer-surface:has([data-phase=stable]):focus-within` | `border:1px solid var(--color-highspeed-composer-border-idle)!important; background-color:var(--color-highspeed-composer-surface)!important` |
| 412140 | `` | `.highspeed-composer-background` | `z-index:1` |
| 412176 | `` | `.highspeed-particle-layer` | `opacity:0; transition:opacity .444s cubic-bezier(.45,0,.55,1)` |
| 412390 | `` | `.highspeed-composer-background[data-phase=handoff] .highspeed-particle-layer,.highspeed-composer-background[data-phase=stable] .highspeed-particle-layer` | `opacity:1` |
| 412427 | `` | `.highspeed-particle-canvas` | `contain:strict` |
| 412470 | `` | `.highspeed-diffusion-canvas` | `z-index:1; opacity:1; image-rendering:pixelated; image-rendering:crisp-edges; transition:opacity .52s cubic-bezier(.45,0,.55,1) 24ms` |
| 412678 | `` | `.highspeed-composer-background[data-phase=handoff] .highspeed-diffusion-canvas` | `opacity:0` |
| 412716 | `` | `.highspeed-inline-countdown` | `animation:.42s cubic-bezier(.23,1,.32,1) both highspeed-inline-countdown-enter` |
| 412953 | `` | `.highspeed-model-trigger-label-sweep` | `--highspeed-model-sweep-width:96px; color:#0000; background-color:var(--color-highspeed-accent); background-image:linear-gradient(90deg, transparent 0%, transparent 6%, var(--color-highspeed-model-sweep-highlight) 22%, var(--color-highspeed-model-sweep-highlight) 34%, var(--color-highspeed-model-sweep-highlight) 66%, var(--color-highspeed-model-sweep-highlight) 78%, transparent 94%, transparent 100%)` |
| 413437 | `` | `.highspeed-model-trigger-label-sweep` | `background-image:linear-gradient(90deg, transparent 0%, transparent 6%, color-mix(in oklab, var(--color-highspeed-model-sweep-highlight) 90%, var(--color-highspeed-accent)) 22%, var(--color-highspeed-model-sweep-highlight) 34%, var(--color-highspeed-model-sweep-highlight) 66%, color-mix(in oklab, var(--color-highspeed-model-sweep-highlight) 90%, var(--color-highspeed-accent)) 78%, transparent 94%, transparent 100%)` |
| 413894 | `` | `.highspeed-model-trigger-label-sweep` | `background-position:calc(0% - var(--highspeed-model-sweep-width)) 0; background-repeat:no-repeat; background-size:var(--highspeed-model-sweep-width) 100%; -webkit-text-fill-color:transparent; -webkit-background-clip:text; background-clip:text` |
| 414185 | `` | `.highspeed-model-trigger-label-sweep.is-sweep-active` | `animation:.8s cubic-bezier(.23,1,.32,1) both highspeed-model-trigger-sweep` |
| 414507 | `` | `.highspeed-composer-surface[data-highspeed-entrance=restore]` | `transition:none` |
| 414612 | `` | `.highspeed-composer-surface[data-highspeed-entrance=restore] .highspeed-inline-countdown` | `animation:none` |
| 414720 | `` | `.highspeed-particle-layer,.highspeed-diffusion-canvas` | `transition:none` |
| 414764 | `` | `.highspeed-inline-countdown` | `animation:none` |
| 414816 | `` | `.highspeed-model-trigger-label-sweep` | `color:var(--color-highspeed-accent); -webkit-text-fill-color:currentcolor; background-image:none; animation:none` |
| 418408 | `` | `.highspeed-sidebar-share-card-frame` | `flex:none; align-self:center; width:100%; height:96px` |
| 418489 | `` | `.highspeed-sidebar-share-card` | `isolation:isolate; background:var(--highspeed-sidebar-card-surface); width:100%; height:96px; box-shadow:inset 0 0 0 1px var(--highspeed-sidebar-card-outline); border:0; border-radius:12px; display:flex; position:relative; overflow:visible` |
| 418762 | `` | `.highspeed-sidebar-share-card__background` | `z-index:0; border-radius:inherit; pointer-events:none; -webkit-user-select:none; user-select:none; object-fit:cover; width:100%; height:100%; position:absolute; inset:0` |
| 418971 | `` | `.highspeed-sidebar-share-card__background--light` | `opacity:var(--highspeed-share-card-light-background-opacity)` |
| 419080 | `` | `.highspeed-sidebar-share-card__background--dark` | `opacity:var(--highspeed-share-card-dark-background-opacity)` |
| 419179 | `` | `.highspeed-sidebar-share-card__content` | `z-index:1; width:100%; height:100%; color:var(--color-highspeed-share-foreground); position:relative` |
| 419313 | `` | `.highspeed-sidebar-share-card__title` | `color:var(--color-highspeed-share-foreground); position:absolute; top:14px; left:12px` |
| 419436 | `` | `.highspeed-sidebar-share-card__wordmark` | `opacity:.6; width:52px; height:auto; display:block` |
| 419521 | `` | `.highspeed-sidebar-share-card__model` | `color:var(--color-highspeed-share-foreground); font-size:var(--text-ui-lg); text-align:left; text-overflow:ellipsis; white-space:nowrap; align-items:center; gap:4px; font-weight:600; line-height:22px; display:flex; position:absolute; top:34px; left:12px; right:12px; overflow:hidden` |
| 419832 | `` | `.highspeed-sidebar-share-card__model-icon` | `width:16px; height:16px; color:var(--highspeed-sidebar-model-icon); flex:none` |
| 419949 | `` | `.highspeed-sidebar-share-card__model-text` | `text-overflow:ellipsis; min-width:0; overflow:hidden` |
| 420111 | `` | `.highspeed-sidebar-share-card__model-text` | `background:var(--highspeed-sidebar-model-gradient); color:#0000; -webkit-background-clip:text; background-clip:text; width:fit-content` |
| 420286 | `` | `.highspeed-sidebar-share-card__description` | `color:var(--color-highspeed-share-foreground-subtle); font-size:var(--text-ui-base); text-overflow:ellipsis; white-space:nowrap; line-height:20px; position:absolute; bottom:12px; left:12px; right:84px; overflow:hidden` |
| 420531 | `` | `.highspeed-sidebar-share-card__view` | `border:.4px solid var(--color-highspeed-share-card-view-border); background:linear-gradient(to bottom, var(--color-highspeed-share-card-view-start), var(--color-highspeed-share-card-view-end)); height:24px; color:var(--color-highspeed-share-foreground-subtle); font-size:var(--text-ui-base); border-radius:999px; align-items:center; gap:4px; padding:1px 6px; font-weight:400; line-height:20px; display:inline-flex; position:absolute; bottom:10px; right:10px` |
| 421017 | `` | `.highspeed-sidebar-share-card__view:hover` | `background:var(--color-highspeed-share-control-hover); color:var(--color-highspeed-share-foreground)` |
| 421150 | `` | `.highspeed-share-dialog__content` | `width:calc(100% - 2rem)!important; max-width:436px!important; box-shadow:none!important; background:0 0!important; border:0!important; padding:0!important; display:block!important` |
| 421428 | `` | `.highspeed-share-dialog__overlay[data-state=closed],.highspeed-share-dialog__content[data-state=closed]` | `animation:none!important` |
| 421483 | `` | `.highspeed-share-dialog__card` | `isolation:isolate; border:1px solid var(--color-highspeed-share-dialog-border); background:var(--color-highspeed-share-dialog-surface); color:var(--color-highspeed-share-dialog-foreground); box-shadow:var(--highspeed-share-dialog-box-shadow); transform-style:preserve-3d; backface-visibility:hidden; border-radius:20px; padding:24px; position:relative; overflow:hidden` |
| 421873 | `` | `.highspeed-share-dialog__noise` | `z-index:0; pointer-events:none; opacity:var(--color-highspeed-share-dialog-noise-opacity); background-position:0 0; background-repeat:repeat; background-size:145.402px 145.402px; position:absolute; inset:0` |
| 422109 | `` | `.highspeed-share-dialog__noise--dark` | `opacity:var(--color-highspeed-share-dialog-noise-dark-opacity)` |
| 422210 | `` | `.highspeed-share-dialog__noise--light` | `mix-blend-mode:exclusion; opacity:var(--color-highspeed-share-dialog-noise-light-opacity)` |
| 422331 | `` | `.highspeed-share-dialog__header` | `z-index:1; justify-content:space-between; align-items:center; gap:12px; display:flex; position:relative` |
| 422461 | `` | `.highspeed-share-dialog__brand` | `align-items:center; gap:8px; min-width:0; padding:4px 0; animation:.42s cubic-bezier(.22,1,.36,1) .12s both highspeed-share-dialog-fade-up; display:inline-flex` |
| 422646 | `` | `.highspeed-share-dialog__logo` | `border:.53px solid var(--color-highspeed-share-dialog-logo-border); background:var(--color-highspeed-share-dialog-logo-surface); border-radius:3.2px; flex:none; justify-content:center; align-items:center; width:16px; height:16px; display:inline-flex; overflow:hidden` |
| 422938 | `` | `.highspeed-share-dialog__logo img` | `object-fit:cover; width:12.8px; height:12.8px` |
| 423015 | `` | `.highspeed-share-dialog__benefit` | `min-width:0; color:var(--color-highspeed-share-dialog-benefit-text); white-space:nowrap; text-overflow:ellipsis; font-size:12px; line-height:1.5; overflow:hidden` |
| 423201 | `` | `.highspeed-share-dialog__pill` | `border:.4px solid var(--color-highspeed-share-dialog-muted); height:18px; color:var(--color-highspeed-share-dialog-pill-text); white-space:nowrap; background:0 0; border-radius:99px; flex:none; align-items:center; padding:1px 6px; font-size:11px; line-height:16px; display:inline-flex` |
| 423506 | `` | `.highspeed-share-dialog__close` | `margin:-6px -6px 0 0; color:var(--color-highspeed-share-dialog-muted)!important` |
| 423620 | `` | `.highspeed-share-dialog__close svg` | `width:20px; height:20px` |
| 423680 | `` | `.highspeed-share-dialog__close:hover` | `background:var(--color-highspeed-share-dialog-control-hover)!important; color:var(--color-highspeed-share-dialog-foreground)!important` |
| 423846 | `` | `.highspeed-share-dialog__metric` | `z-index:1; align-items:baseline; gap:10px; margin-top:12px; animation:.46s cubic-bezier(.22,1,.36,1) .23s both highspeed-share-dialog-fade-up; display:flex; position:relative` |
| 424053 | `` | `.highspeed-share-dialog__metric-value` | `color:var(--color-highspeed-share-dialog-foreground); letter-spacing:-.09em; font-size:52px; font-weight:500; line-height:.95; transform:translateY(4px)` |
| 424240 | `` | `.highspeed-share-dialog__metric-suffix` | `letter-spacing:normal; font-size:24px` |
| 424315 | `` | `.highspeed-share-dialog__metric-label` | `color:var(--color-highspeed-share-dialog-muted); text-transform:lowercase; align-self:flex-end; font-size:13px; font-weight:300` |
| 424470 | `` | `.highspeed-share-dialog__stats` | `z-index:1; border-top:1px solid var(--color-highspeed-share-dialog-stats-border); margin-top:16px; padding-top:24px; animation:.46s cubic-bezier(.22,1,.36,1) .3s both highspeed-share-dialog-fade-up; position:relative` |
| 424720 | `` | `.highspeed-share-dialog__stats-header` | `color:var(--color-highspeed-share-dialog-muted); justify-content:space-between; align-items:center; gap:12px; display:flex` |
| 424907 | `` | `.highspeed-share-dialog__stats-label,.highspeed-share-dialog__saved` | `align-items:center; gap:6px; display:inline-flex` |
| 424991 | `` | `.highspeed-share-dialog__stats-label` | `color:var(--color-success); font-weight:500` |
| 425075 | `` | `.highspeed-share-dialog__stats-label svg` | `width:15px; height:15px; color:var(--color-success)` |
| 425156 | `` | `.highspeed-share-dialog__saved` | `color:var(--color-success); font-weight:500` |
| 425230 | `` | `.highspeed-share-dialog__chart` | `border-radius:1px; height:8px; margin-top:6px; position:relative` |
| 425328 | `` | `.highspeed-share-dialog__chart-bars` | `clip-path:inset(0); border-radius:1px; display:block; position:absolute; inset:0` |
| 425451 | `` | `.highspeed-share-dialog__chart-bars--baseline` | `background:var(--color-highspeed-share-dialog-bars-baseline)` |
| 425554 | `` | `.highspeed-share-dialog__chart-bars--fast` | `width:var(--highspeed-share-fast-width,28%); background:linear-gradient(90deg, var(--color-highspeed-share-dialog-bars-start), var(--color-highspeed-share-dialog-bars-mid) 52%, var(--color-highspeed-share-dialog-bars-end)); animation:1.2s cubic-bezier(.33,0,.16,1) .52s both highspeed-share-dialog-fill-grow` |
| 425898 | `` | `.highspeed-share-dialog__chart-marker` | `top:-2px; bottom:-2px; left:var(--highspeed-share-marker-left,calc(72% + 1px)); width:4px; box-shadow:0 0 12px var(--color-highspeed-share-dialog-marker-glow); background:#00a640; border-radius:1px; animation:1.2s cubic-bezier(.33,0,.16,1) .52s both highspeed-share-dialog-marker-sweep,1.2s cubic-bezier(.33,0,.16,1) .52s both highspeed-share-dialog-marker-rise; position:absolute` |
| 426304 | `` | `.highspeed-share-dialog__actions` | `align-items:center; gap:12px; margin-top:32px; animation:.46s cubic-bezier(.22,1,.36,1) .42s both highspeed-share-dialog-fade-up; display:flex` |
| 426506 | `` | `.highspeed-share-dialog__url,.highspeed-share-dialog__download` | `border:1px solid var(--color-highspeed-share-dialog-input-border); min-width:0; height:36px; font:inherit; cursor:pointer; border-radius:8px` |
| 426671 | `` | `.highspeed-share-dialog__url` | `color:var(--color-highspeed-share-dialog-muted); text-align:left; background:0 0; flex:auto; justify-content:space-between; align-items:center; gap:6px; padding:0 6px 0 12px; display:flex; overflow:hidden` |
| 426901 | `` | `.highspeed-share-dialog__url span` | `text-overflow:ellipsis; white-space:nowrap; overflow:hidden` |
| 426992 | `` | `.highspeed-share-dialog__url svg` | `width:20px; height:20px; color:var(--color-highspeed-share-dialog-muted); flex:none; transition:color .16s` |
| 427181 | `` | `.highspeed-share-dialog__url:hover svg,.highspeed-share-dialog__url:focus-visible svg` | `color:var(--color-highspeed-share-dialog-foreground)` |
| 427312 | `` | `.highspeed-share-dialog__url:hover,.highspeed-share-dialog__url:focus-visible` | `background:var(--color-highspeed-share-dialog-control-hover)` |
| 427407 | `` | `.highspeed-share-dialog__download` | `background:var(--color-highspeed-share-dialog-download-surface); color:var(--color-highspeed-share-dialog-download-foreground); white-space:nowrap; border-color:#0000; flex:none; justify-content:center; align-items:center; gap:6px; padding:0 12px; display:inline-flex` |
| 427704 | `` | `.highspeed-share-dialog__download svg` | `width:16px; height:16px` |
| 427815 | `` | `.highspeed-share-dialog__download:hover,.highspeed-share-dialog__download:focus-visible` | `background:var(--color-highspeed-share-dialog-download-hover-surface)` |
| 428588 | `` | `.highspeed-share-dialog__brand,.highspeed-share-dialog__metric,.highspeed-share-dialog__stats,.highspeed-share-dialog__chart-bars,.highspeed-share-dialog__chart-marker,.highspeed-share-dialog__actions` | `clip-path:none; animation:none!important` |
| 428666 | `` | `.highspeed-share-dialog__chart-marker` | `left:var(--highspeed-share-marker-left,calc(72% + 1px)); opacity:1; transform:none` |
| 428800 | `` | `.highspeed-share-dialog__card` | `padding:16px` |
| 428845 | `` | `.highspeed-share-dialog__metric` | `gap:8px` |
| 428884 | `` | `.highspeed-share-dialog__stats` | `margin-top:22px; padding-top:12px` |

### D.4 zcode-*（14 规则 / 37 声明）

| 列 | 外层 | 选择器 | 声明 |
|---:|---|---|---|
| 463085 | `` | `.zcode-turn-navigator-enter` | `animation:.18s ease-out zcode-turn-navigator-enter` |
| 463390 | `` | `.zcode-draft-prompt-waterfall` | `animation:zcode-draft-prompt-waterfall .26s cubic-bezier(.22, 1, .36, 1) var(--zcode-draft-prompt-waterfall-delay,0s) both` |
| 463582 | `` | `.zcode-draft-prompt-waterfall` | `animation:none` |
| 465698 | `` | `.zcode-reaction-burst` | `display:inline-flex; position:relative` |
| 465762 | `` | `.zcode-reaction-burst>svg` | `animation:.45s cubic-bezier(.34,1.56,.64,1) zcode-reaction-pop` |
| 465853 | `` | `.zcode-reaction-burst:after` | `content:""; opacity:0; pointer-events:none; background:0 0; border-radius:50%; width:3px; height:3px; margin:-1.5px 0 0 -1.5px; animation:.56s cubic-bezier(.16,1,.3,1) 60ms forwards zcode-reaction-particles; position:absolute; top:50%; left:50%` |
| 466777 | `` | `.zcode-reaction-burst>svg,.zcode-reaction-burst:after` | `animation:none` |
| 467331 | `` | `.zcode-task-interaction-countdown-fill` | `animation:zcode-task-interaction-countdown var(--zcode-interaction-remaining-ms,240s) linear forwards` |
| 467511 | `` | `.zcode-task-interaction-countdown-fill` | `transform:scaleX(var(--zcode-interaction-progress,1)); animation:none` |
| 467751 | `` | `.zcode-update-charge-progress [data-slot=progress-indicator]` | `position:relative; overflow:hidden` |
| 467852 | `` | `.zcode-update-charge-progress [data-slot=progress-indicator]:after` | `content:""; background:linear-gradient(90deg,#0000,#fafafa9e,#0000); width:min(3.5rem,70%); position:absolute; top:0; bottom:0; left:0` |
| 468094 | `` | `.zcode-update-charge-progress [data-slot=progress-indicator]:after` | `background:linear-gradient(90deg, transparent, color-mix(in oklab, var(--color-primary-foreground) 62%, transparent), transparent)` |
| 468293 | `` | `.zcode-update-charge-progress [data-slot=progress-indicator]:after` | `animation:1.15s cubic-bezier(.65,0,.35,1) infinite zcode-update-charge-sweep; transform:translate(-120%)` |
| 468639 | `` | `.zcode-update-charge-progress [data-slot=progress-indicator]:after` | `opacity:.2; animation:none; transform:none` |

### D.5 v4 / data-v4-user-input-bubble（13 规则 / 18 声明）

| 列 | 外层 | 选择器 | 声明 |
|---:|---|---|---|
| 57608 | `` | `.mb-\[calc\(var\(--v4-floating-composer-dock-height\,0px\)\+12px\)\]` | `margin-bottom:calc(var(--v4-floating-composer-dock-height,0px) + 12px)` |
| 150190 | `` | `.px-\[var\(--v4-message-inline-padding\,8px\)\]` | `padding-inline:var(--v4-message-inline-padding,8px)` |
| 150291 | `` | `.px-\[var\(--v4-message-inline-padding\,16px\)\]` | `padding-inline:var(--v4-message-inline-padding,16px)` |
| 156012 | `` | `.text-\[length\:var\(--v4-draft-greeting-font-size\,30px\)\]\/\[1\.2\]` | `font-size:var(--v4-draft-greeting-font-size,30px); line-height:1.2` |
| 311335 | `` | `.\@md\/conversation\:px-\[var\(--v4-message-inline-padding\,24px\)\]` | `padding-inline:var(--v4-message-inline-padding,24px)` |
| 341242 | `` | `.platform-linux-desktop\:\[--v4-message-inline-padding\:0px\]:where(.platform-linux-desktop,.platform-linux-desktop *)` | `--v4-message-inline-padding:0px` |
| 342273 | `` | `.platform-mac-desktop\:\[--v4-message-inline-padding\:0px\]:where(.platform-mac-desktop,.platform-mac-desktop *)` | `--v4-message-inline-padding:0px` |
| 343415 | `` | `.platform-windows-desktop\:\[--v4-message-inline-padding\:0px\]:where(.platform-windows-desktop,.platform-windows-desktop *)` | `--v4-message-inline-padding:0px` |
| 461981 | `` | `:is(.platform-mac-desktop,.platform-windows-desktop,.platform-linux-desktop) .v4-conversation-inset` | `width:min(100%, calc(100cqw - 2 * var(--conversation-inset,16px))); margin-inline:auto` |
| 462213 | `` | `:is(.platform-mac-desktop,.platform-windows-desktop,.platform-linux-desktop) .v4-conversation-inset` | `transition:--conversation-inset .15s ease-out` |
| 486671 | `` | `[data-v4-user-input-bubble]` | `corner-shape:squircle; border-radius:24px` |
| 486805 | `` | `[data-v4-user-input-bubble]` | `background-color:var(--color-user-message-bubble); border-width:0; border-top-right-radius:12px` |
| 486961 | `` | `[data-v4-user-input-bubble]` | `border-top-right-radius:24px` |

### D.6 data-closed / data-open 变体（62 规则 / 63 声明）

| 列 | 外层 | 选择器 | 声明 |
|---:|---|---|---|
| 218311 | `` | `.group-data-\[state\=closed\]\:-rotate-90:is(:where(.group)[data-state=closed] *)` | `rotate:-90deg` |
| 218397 | `` | `.group-data-\[state\=open\]\:flex:is(:where(.group)[data-state=open] *)` | `display:flex` |
| 218484 | `` | `.group-data-\[state\=open\]\:hidden:is(:where(.group)[data-state=open] *)` | `display:none` |
| 218571 | `` | `.group-data-\[state\=open\]\:inline:is(:where(.group)[data-state=open] *)` | `display:inline` |
| 218665 | `` | `.group-data-\[state\=open\]\:inline-flex:is(:where(.group)[data-state=open] *)` | `display:inline-flex` |
| 218762 | `` | `.group-data-\[state\=open\]\:rotate-90:is(:where(.group)[data-state=open] *)` | `rotate:90deg` |
| 218853 | `` | `.group-data-\[state\=open\]\:rotate-180:is(:where(.group)[data-state=open] *)` | `rotate:180deg` |
| 219001 | `` | `.group-data-\[state\=open\]\:group-hover\:block:is(:where(.group)[data-state=open] *):is(:where(.group):hover *)` | `display:block` |
| 219204 | `` | `.group-data-\[state\=open\]\/button\:rotate-90:is(:where(.group\/button)[data-state=open] *),.group-data-\[state\=open\]\/details\:rotate-90:is(:where(.group\/details)[data-state=open] *)` | `rotate:90deg` |
| 264657 | `` | `.has-\[\[data-state\=open\]\]\:opacity-100:has([data-state=open])` | `opacity:1` |
| 281857 | `` | `.data-\[state\=closed\]\:animate-collapsible-up[data-state=closed]` | `animation:collapsible-up var(--tw-animation-duration,var(--tw-duration,.2s))var(--tw-ease,ease-out)var(--tw-animation-delay,0s)var(--tw-animation-iteration-count,1)var(--tw-animation-direction,normal)var(--tw-animation-fill-mode,none)` |
| 282148 | `` | `.data-\[state\=closed\]\:animate-out[data-state=closed]` | `animation:exit var(--tw-animation-duration,var(--tw-duration,.15s))var(--tw-ease,ease)var(--tw-animation-delay,0s)var(--tw-animation-iteration-count,1)var(--tw-animation-direction,normal)var(--tw-animation-fill-mode,none)` |
| 282430 | `` | `.data-\[state\=closed\]\:overflow-hidden[data-state=closed]` | `overflow:hidden` |
| 282501 | `` | `.data-\[state\=closed\]\:fade-out-0[data-state=closed]` | `--tw-exit-opacity:0` |
| 282577 | `` | `.data-\[state\=closed\]\:zoom-out-95[data-state=closed]` | `--tw-exit-scale:.95` |
| 282675 | `` | `.data-\[state\=closed\]\:\[animation-fill-mode\:forwards\][data-state=closed]` | `animation-fill-mode:forwards` |
| 282767 | `` | `.data-\[state\=closed\]\:slide-out-to-top-2[data-state=closed]` | `--tw-exit-translate-y:calc(2*var(--spacing)*-1)` |
| 283627 | `` | `.data-\[state\=open\]\:animate-collapsible-down[data-state=open]` | `animation:collapsible-down var(--tw-animation-duration,var(--tw-duration,.2s))var(--tw-ease,ease-out)var(--tw-animation-delay,0s)var(--tw-animation-iteration-count,1)var(--tw-animation-direction,normal)var(--tw-animation-fill-mode,none)` |
| 283915 | `` | `.data-\[state\=open\]\:animate-in[data-state=open]` | `animation:enter var(--tw-animation-duration,var(--tw-duration,.15s))var(--tw-ease,ease)var(--tw-animation-delay,0s)var(--tw-animation-iteration-count,1)var(--tw-animation-direction,normal)var(--tw-animation-fill-mode,none)` |
| 284198 | `` | `.data-\[state\=open\]\:border-border-hover[data-state=open]` | `border-color:var(--color-border-hover)` |
| 284305 | `` | `.data-\[state\=open\]\:border-input-border-focused[data-state=open]` | `border-color:var(--color-input-border-focused)` |
| 284418 | `` | `.data-\[state\=open\]\:border-input-border-hover[data-state=open]` | `border-color:var(--color-input-border-hover)` |
| 284512 | `` | `.data-\[state\=open\]\:bg-hover[data-state=open]` | `background-color:var(--color-hover)` |
| 284597 | `` | `.data-\[state\=open\]\:bg-input[data-state=open]` | `background-color:var(--color-input)` |
| 284690 | `` | `.data-\[state\=open\]\:bg-input-focused[data-state=open]` | `background-color:var(--color-input-focused)` |
| 284787 | `` | `.data-\[state\=open\]\:bg-input\/80[data-state=open]` | `background-color:#fffc` |
| 284909 | `` | `.data-\[state\=open\]\:bg-input\/80[data-state=open]` | `background-color:color-mix(in oklab, var(--color-input) 80%, transparent)` |
| 285038 | `` | `.data-\[state\=open\]\:bg-menu-hover[data-state=open]` | `background-color:var(--color-menu-hover)` |
| 285131 | `` | `.data-\[state\=open\]\:bg-selected[data-state=open]` | `background-color:var(--color-selected)` |
| 285223 | `` | `.data-\[state\=open\]\:bg-white\/10[data-state=open]` | `background-color:#ffffff1a` |
| 285349 | `` | `.data-\[state\=open\]\:bg-white\/10[data-state=open]` | `background-color:color-mix(in oklab, var(--color-white) 10%, transparent)` |
| 285469 | `` | `.data-\[state\=open\]\:pt-3[data-state=open]` | `padding-top:calc(var(--spacing) * 3)` |
| 285562 | `` | `.data-\[state\=open\]\:text-foreground[data-state=open]` | `color:var(--color-foreground)` |
| 285644 | `` | `.data-\[state\=open\]\:opacity-100[data-state=open]` | `opacity:1` |
| 285704 | `` | `.data-\[state\=open\]\:fade-in-0[data-state=open]` | `--tw-enter-opacity:0` |
| 285781 | `` | `.data-\[state\=open\]\:text-foreground[data-state=open]` | `--lucide-stroke:currentColor; --lucide-filter:initial` |
| 285885 | `` | `.data-\[state\=open\]\:zoom-in-95[data-state=open]` | `--tw-enter-scale:.95` |
| 285966 | `` | `.data-\[state\=open\]\:slide-in-from-top-2[data-state=open]` | `--tw-enter-translate-y:calc(2*var(--spacing)*-1)` |
| 328183 | `` | `.data-open\:animate-accordion-down:where([data-state=open]),.data-open\:animate-accordion-down:where([data-open]:not([data-open=false]))` | `animation:accordion-down var(--tw-animation-duration,var(--tw-duration,.2s))var(--tw-ease,ease-out)var(--tw-animation-delay,0s)var(--tw-animation-iteration-count,1)var(--tw-animation-direction,normal)var(--tw-animation-fill-mode,none)` |
| 328531 | `` | `.data-open\:animate-in:where([data-state=open]),.data-open\:animate-in:where([data-open]:not([data-open=false]))` | `animation:enter var(--tw-animation-duration,var(--tw-duration,.15s))var(--tw-ease,ease)var(--tw-animation-delay,0s)var(--tw-animation-iteration-count,1)var(--tw-animation-direction,normal)var(--tw-animation-fill-mode,none)` |
| 328871 | `` | `.data-open\:animate-none:where([data-state=open]),.data-open\:animate-none:where([data-open]:not([data-open=false]))` | `animation:none` |
| 328997 | `` | `.data-open\:fade-in-0:where([data-state=open]),.data-open\:fade-in-0:where([data-open]:not([data-open=false]))` | `--tw-enter-opacity:0` |
| 329131 | `` | `.data-open\:zoom-in-95:where([data-state=open]),.data-open\:zoom-in-95:where([data-open]:not([data-open=false]))` | `--tw-enter-scale:.95` |
| 329285 | `` | `.data-open\:slide-in-from-bottom:where([data-state=open]),.data-open\:slide-in-from-bottom:where([data-open]:not([data-open=false]))` | `--tw-enter-translate-y:100%` |
| 329428 | `` | `.data-closed\:hidden:where([data-state=closed]),.data-closed\:hidden:where([data-closed]:not([data-closed=false]))` | `display:none` |
| 329584 | `` | `.data-closed\:animate-accordion-up:where([data-state=closed]),.data-closed\:animate-accordion-up:where([data-closed]:not([data-closed=false]))` | `animation:accordion-up var(--tw-animation-duration,var(--tw-duration,.2s))var(--tw-ease,ease-out)var(--tw-animation-delay,0s)var(--tw-animation-iteration-count,1)var(--tw-animation-direction,normal)var(--tw-animation-fill-mode,none)` |
| 329944 | `` | `.data-closed\:animate-none:where([data-state=closed]),.data-closed\:animate-none:where([data-closed]:not([data-closed=false]))` | `animation:none` |
| 330090 | `` | `.data-closed\:animate-none\!:where([data-state=closed]),.data-closed\:animate-none\!:where([data-closed]:not([data-closed=false]))` | `animation:none!important` |
| 330240 | `` | `.data-closed\:animate-out:where([data-state=closed]),.data-closed\:animate-out:where([data-closed]:not([data-closed=false]))` | `animation:exit var(--tw-animation-duration,var(--tw-duration,.15s))var(--tw-ease,ease)var(--tw-animation-delay,0s)var(--tw-animation-iteration-count,1)var(--tw-animation-direction,normal)var(--tw-animation-fill-mode,none)` |
| 330585 | `` | `.data-closed\:fade-out-0:where([data-state=closed]),.data-closed\:fade-out-0:where([data-closed]:not([data-closed=false]))` | `--tw-exit-opacity:0` |
| 330730 | `` | `.data-closed\:zoom-out-95:where([data-state=closed]),.data-closed\:zoom-out-95:where([data-closed]:not([data-closed=false]))` | `--tw-exit-scale:.95` |
| 330891 | `` | `.data-closed\:slide-out-to-bottom:where([data-state=closed]),.data-closed\:slide-out-to-bottom:where([data-closed]:not([data-closed=false]))` | `--tw-exit-translate-y:100%` |
| 359155 | `` | `.\[\&\:has\(\[data-state\=open\]\)\]\:opacity-100:has([data-state=open])` | `opacity:1` |
| 368532 | `` | `.data-\[state\=closed\]\:\[\&\>div\]\:animate-out[data-state=closed]>div` | `animation:exit var(--tw-animation-duration,var(--tw-duration,.15s))var(--tw-ease,ease)var(--tw-animation-delay,0s)var(--tw-animation-iteration-count,1)var(--tw-animation-direction,normal)var(--tw-animation-fill-mode,none)` |
| 368826 | `` | `.data-\[state\=closed\]\:\[\&\>div\]\:fade-out-0[data-state=closed]>div` | `--tw-exit-opacity:0` |
| 368941 | `` | `.data-\[state\=closed\]\:\[\&\>div\]\:\[animation-fill-mode\:forwards\][data-state=closed]>div` | `animation-fill-mode:forwards` |
| 369038 | `` | `.data-\[state\=open\]\:\[\&\>div\]\:animate-in[data-state=open]>div` | `animation:enter var(--tw-animation-duration,var(--tw-duration,.15s))var(--tw-ease,ease)var(--tw-animation-delay,0s)var(--tw-animation-iteration-count,1)var(--tw-animation-direction,normal)var(--tw-animation-fill-mode,none)` |
| 369328 | `` | `.data-\[state\=open\]\:\[\&\>div\]\:fade-in-0[data-state=open]>div` | `--tw-enter-opacity:0` |
| 421428 | `` | `.highspeed-share-dialog__overlay[data-state=closed],.highspeed-share-dialog__content[data-state=closed]` | `animation:none!important` |
| 464971 | `` | `[data-zcode-collapsible-animate-close=true][data-state=closed]` | `animation:.3s ease-in-out forwards zcode-collapsible-up!important` |
| 465102 | `` | `[data-zcode-collapsible-animate-close=true][data-state=closed]>*` | `animation:.3s ease-in-out forwards zcode-collapsible-fade-out!important` |
| 465660 | `` | `[data-zcode-stream-animate=true],[data-zcode-chat-loading-animate=true],[data-zcode-collapsible-animate-close=true][data-state=closed],[data-zcode-collapsible-animate-close=true][data-state=closed]>*` | `animation:none` |

### D.7 data-slot 原语（63 规则 / 88 声明）

| 列 | 外层 | 选择器 | 声明 |
|---:|---|---|---|
| 212757 | `` | `.group-has-data-\[slot\=command-shortcut\]\/command-item\:hidden:is(:where(.group\/command-item):has([data-slot=command-shortcut]) *),.group-has-\[input\:focus\]\/browser-address\:hidden:is(:where(.group\/browser-address):has(:is(input:focus)) *)` | `display:none` |
| 261389 | `` | `:where([data-slot=combobox-content]) .in-data-\[slot\=combobox-content\]\:focus-within\:border-inherit:focus-within` | `border-color:inherit` |
| 261518 | `` | `:where([data-slot=combobox-content]) .in-data-\[slot\=combobox-content\]\:focus-within\:ring-0:focus-within` | `--tw-ring-shadow:var(--tw-ring-inset,) 0 0 0 calc(0px + var(--tw-ring-offset-width)) var(--tw-ring-color,currentcolor); box-shadow:var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow)` |
| 262458 | `` | `.has-data-\[slot\=alert-action\]\:relative:has([data-slot=alert-action])` | `position:relative` |
| 262546 | `` | `.has-data-\[slot\=alert-action\]\:pr-18:has([data-slot=alert-action])` | `padding-right:calc(var(--spacing) * 18)` |
| 262671 | `` | `.has-data-\[slot\=card-action\]\:grid-cols-\[1fr_auto\]:has([data-slot=card-action])` | `grid-template-columns:1fr auto` |
| 262798 | `` | `.has-data-\[slot\=card-description\]\:grid-rows-\[auto_auto\]:has([data-slot=card-description])` | `grid-template-rows:auto auto` |
| 262878 | `` | `.has-data-\[slot\=kbd\]\:pr-1:has([data-slot=kbd])` | `padding-right:calc(var(--spacing) * 1)` |
| 262971 | `` | `.has-data-\[slot\=kbd\]\:pr-1\.5:has([data-slot=kbd])` | `padding-right:calc(var(--spacing) * 1.5)` |
| 263499 | `` | `.has-\[\[data-slot\=input-group-control\]\:focus-visible\]\:ring-2:has([data-slot=input-group-control]:focus-visible)` | `--tw-ring-shadow:var(--tw-ring-inset,) 0 0 0 calc(2px + var(--tw-ring-offset-width)) var(--tw-ring-color,currentcolor); box-shadow:var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow)` |
| 263853 | `` | `.has-\[\[data-slot\]\[aria-invalid\=true\]\]\:border-destructive:has([data-slot][aria-invalid=true])` | `border-color:var(--color-destructive)` |
| 263980 | `` | `.has-\[\[data-slot\]\[aria-invalid\=true\]\]\:ring-2:has([data-slot][aria-invalid=true])` | `--tw-ring-shadow:var(--tw-ring-inset,) 0 0 0 calc(2px + var(--tw-ring-offset-width)) var(--tw-ring-color,currentcolor); box-shadow:var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow)` |
| 264336 | `` | `.has-\[\[data-slot\]\[aria-invalid\=true\]\]\:ring-destructive\/20:has([data-slot][aria-invalid=true])` | `--tw-ring-color:#e4001433` |
| 264511 | `` | `.has-\[\[data-slot\]\[aria-invalid\=true\]\]\:ring-destructive\/20:has([data-slot][aria-invalid=true])` | `--tw-ring-color:color-mix(in oklab, var(--color-destructive) 20%, transparent)` |
| 265200 | `` | `.has-\[\>\[data-slot\=button-group\]\]\:gap-2:has(>[data-slot=button-group])` | `gap:calc(var(--spacing) * 2)` |
| 277979 | `` | `:is(.\*\*\:data-\[slot\=accordion-trigger-icon\]\:ml-auto *)[data-slot=accordion-trigger-icon]` | `margin-left:auto` |
| 278090 | `` | `:is(.\*\*\:data-\[slot\=accordion-trigger-icon\]\:size-4 *)[data-slot=accordion-trigger-icon]` | `width:calc(var(--spacing) * 4); height:calc(var(--spacing) * 4)` |
| 278260 | `` | `:is(.\*\:data-\[slot\=alert-description\]\:text-destructive-foreground\/90>*)[data-slot=alert-description]` | `color:#ffffffe6` |
| 278429 | `` | `:is(.\*\:data-\[slot\=alert-description\]\:text-destructive-foreground\/90>*)[data-slot=alert-description]` | `color:color-mix(in oklab, var(--color-destructive-foreground) 90%, transparent)` |
| 278598 | `` | `:is(.\*\:data-\[slot\=alert-description\]\:text-warning>*)[data-slot=alert-description]` | `color:var(--color-warning)` |
| 278820 | `` | `:is(.\*\:data-\[slot\=alert-description\]\:text-destructive-foreground\/90>*)[data-slot=alert-description],:is(.\*\:data-\[slot\=alert-description\]\:text-warning>*)[data-slot=alert-description]` | `--lucide-stroke:currentColor; --lucide-filter:initial` |
| 278933 | `` | `:is(.\*\:data-\[slot\=avatar\]\:ring-2>*)[data-slot=avatar]` | `--tw-ring-shadow:var(--tw-ring-inset,) 0 0 0 calc(2px + var(--tw-ring-offset-width)) var(--tw-ring-color,currentcolor); box-shadow:var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow)` |
| 279255 | `` | `:is(.\*\:data-\[slot\=avatar\]\:ring-background>*)[data-slot=avatar]` | `--tw-ring-color:var(--color-background)` |
| 279387 | `` | `:is(.\*\*\:data-\[slot\=command-input-wrapper\]\:h-auto *)[data-slot=command-input-wrapper]` | `height:auto` |
| 279457 | `` | `:is(.\*\*\:data-\[slot\=kbd\]\:relative *)[data-slot=kbd]` | `position:relative` |
| 279532 | `` | `:is(.\*\*\:data-\[slot\=kbd\]\:isolate *)[data-slot=kbd]` | `isolation:isolate` |
| 279604 | `` | `:is(.\*\*\:data-\[slot\=kbd\]\:z-50 *)[data-slot=kbd]` | `z-index:50` |
| 279707 | `` | `:is(.\*\*\:data-\[slot\=kbd\]\:rounded-\[calc\(var\(--radius-sm\)-2px\)\] *)[data-slot=kbd]` | `border-radius:calc(var(--radius-sm) - 2px)` |
| 279810 | `` | `:is(.\*\*\:data-\[slot\=kbd\]\:rounded-sm *)[data-slot=kbd]` | `border-radius:var(--radius-sm)` |
| 279895 | `` | `:is(.\*\*\:data-\[slot\=kbd\]\:px-1 *)[data-slot=kbd]` | `padding-inline:calc(var(--spacing) * 1)` |
| 279995 | `` | `:is(.\*\*\:data-\[slot\=kbd\]\:text-ui-xs *)[data-slot=kbd]` | `font-size:var(--text-ui-xs)` |
| 280101 | `` | `:is(.\*\:data-\[slot\=select-value\]\:line-clamp-1>*)[data-slot=select-value]` | `-webkit-line-clamp:1; -webkit-box-orient:vertical; display:-webkit-box; overflow:hidden` |
| 280256 | `` | `:is(.\*\:data-\[slot\=select-value\]\:flex>*)[data-slot=select-value]` | `display:flex` |
| 280341 | `` | `:is(.\*\:data-\[slot\=select-value\]\:w-full>*)[data-slot=select-value]` | `width:100%` |
| 280425 | `` | `:is(.\*\:data-\[slot\=select-value\]\:min-w-0>*)[data-slot=select-value]` | `min-width:calc(var(--spacing) * 0)` |
| 280538 | `` | `:is(.\*\:data-\[slot\=select-value\]\:items-center>*)[data-slot=select-value]` | `align-items:center` |
| 280634 | `` | `:is(.\*\:data-\[slot\=select-value\]\:justify-end>*)[data-slot=select-value]` | `justify-content:flex-end` |
| 280733 | `` | `:is(.\*\:data-\[slot\=select-value\]\:gap-1\.5>*)[data-slot=select-value]` | `gap:calc(var(--spacing) * 1.5)` |
| 325959 | `` | `.dark\:has-\[\[data-slot\]\[aria-invalid\=true\]\]\:ring-destructive\/40:has([data-slot][aria-invalid=true])` | `--tw-ring-color:#e4001466` |
| 326140 | `` | `.dark\:has-\[\[data-slot\]\[aria-invalid\=true\]\]\:ring-destructive\/40:has([data-slot][aria-invalid=true])` | `--tw-ring-color:color-mix(in oklab, var(--color-destructive) 40%, transparent)` |
| 352091 | `` | `.\[\&_\[data-slot\=command-input-wrapper\]\]\:border-b-0 [data-slot=command-input-wrapper]` | `border-bottom-style:var(--tw-border-style); border-bottom-width:0` |
| 352240 | `` | `.\[\&_\[data-slot\=command-input-wrapper\]\]\:p-0 [data-slot=command-input-wrapper]` | `padding:calc(var(--spacing) * 0)` |
| 352348 | `` | `.\[\&_\[data-slot\=dialog-close\]\]\:rounded-full [data-slot=dialog-close]` | `border-radius:3.40282e38px` |
| 352454 | `` | `.\[\&_\[data-slot\=dropdown-menu-item\]\]\:pr-6 [data-slot=dropdown-menu-item]` | `padding-right:calc(var(--spacing) * 6)` |
| 352585 | `` | `.\[\&_\[data-slot\=dropdown-menu-item\]\]\:whitespace-nowrap [data-slot=dropdown-menu-item]` | `white-space:nowrap` |
| 352689 | `` | `.\[\&_\[data-slot\=scroll-area-thumb\]\]\:\!min-w-1\.5 [data-slot=scroll-area-thumb]` | `min-width:calc(var(--spacing) * 1.5)!important` |
| 352825 | `` | `.\[\&_\[data-slot\=scroll-area-thumb\]\]\:\!bg-transparent [data-slot=scroll-area-thumb]` | `background-color:#0000!important` |
| 353044 | `` | `.\[\&_\[data-slot\=select-scroll-down-button\]\]\:hidden [data-slot=select-scroll-down-button],.\[\&_\[data-slot\=select-scroll-up-button\]\]\:hidden [data-slot=select-scroll-up-button]` | `display:none` |
| 353130 | `` | `.\[\&_\[data-slot\=select-trigger\]\]\:w-full [data-slot=select-trigger]` | `width:100%` |
| 363616 | `` | `.\[\&\>\*\+\*\:not\(\[data-slot\=\'collapsible-content\'\]\)\]\:mt-5>*+:not([data-slot=collapsible-content])` | `margin-top:calc(var(--spacing) * 5)` |
| 366947 | `` | `.has-\[select\[aria-hidden\=true\]\:last-child\]\:\[\&\>\[data-slot\=select-trigger\]\:last-of-type\]\:rounded-r-md:has(:is(select[aria-hidden=true]:last-child))>[data-slot=select-trigger]:last-of-type` | `border-top-right-radius:var(--radius-md); border-bottom-right-radius:var(--radius-md)` |
| 367150 | `` | `.\[\&\>\[data-slot\=select-trigger\]\:not\(\[class\*\=\'w-\'\]\)\]\:w-fit>[data-slot=select-trigger]:not([class*=w-])` | `width:fit-content` |
| 367276 | `` | `.\[\&\>\[data-slot\]\:not\(\:has\(\~\[data-slot\]\)\)\]\:rounded-r-md\!>[data-slot]:not(:has(~[data-slot]))` | `border-top-right-radius:var(--radius-md)!important; border-bottom-right-radius:var(--radius-md)!important` |
| 367489 | `` | `.\[\&\>\[data-slot\]\:not\(\:has\(\~\[data-slot\]\)\)\]\:rounded-b-md\!>[data-slot]:not(:has(~[data-slot]))` | `border-bottom-right-radius:var(--radius-md)!important; border-bottom-left-radius:var(--radius-md)!important` |
| 373619 | `` | `.\[\&\[data-state\=indeterminate\]_\[data-slot\=checkbox-checked-icon\]\]\:hidden[data-state=indeterminate] [data-slot=checkbox-checked-icon]` | `display:none` |
| 373785 | `` | `.\[\&\[data-state\=indeterminate\]_\[data-slot\=checkbox-indeterminate-icon\]\]\:block[data-state=indeterminate] [data-slot=checkbox-indeterminate-icon]` | `display:block` |
| 429302 | `` | `.cloud-content-dialog [data-slot=dialog-close]` | `background-color:var(--media-close-surface); color:var(--media-close-foreground); border:0` |
| 429444 | `` | `.cloud-content-dialog [data-slot=dialog-close]:hover` | `background-color:var(--media-close-surface-hover)` |
| 467751 | `` | `.zcode-update-charge-progress [data-slot=progress-indicator]` | `position:relative; overflow:hidden` |
| 467852 | `` | `.zcode-update-charge-progress [data-slot=progress-indicator]:after` | `content:""; background:linear-gradient(90deg,#0000,#fafafa9e,#0000); width:min(3.5rem,70%); position:absolute; top:0; bottom:0; left:0` |
| 468094 | `` | `.zcode-update-charge-progress [data-slot=progress-indicator]:after` | `background:linear-gradient(90deg, transparent, color-mix(in oklab, var(--color-primary-foreground) 62%, transparent), transparent)` |
| 468293 | `` | `.zcode-update-charge-progress [data-slot=progress-indicator]:after` | `animation:1.15s cubic-bezier(.65,0,.35,1) infinite zcode-update-charge-sweep; transform:translate(-120%)` |
| 468639 | `` | `.zcode-update-charge-progress [data-slot=progress-indicator]:after` | `opacity:.2; animation:none; transform:none` |

### D.8 终端 / 对话框 / 输入面（44 规则 / 116 声明）

| 列 | 外层 | 选择器 | 声明 |
|---:|---|---|---|
| 377842 | `` | `.xterm` | `cursor:text; -webkit-user-select:none; user-select:none; position:relative` |
| 377940 | `` | `.xterm.focus,.xterm:focus` | `outline:none` |
| 377975 | `` | `.xterm .xterm-helpers` | `z-index:5; position:absolute; top:0` |
| 378039 | `` | `.xterm .xterm-helper-textarea` | `opacity:0; z-index:-5; white-space:nowrap; resize:none; border:0; width:0; height:0; margin:0; padding:0; position:absolute; top:0; left:-9999em; overflow:hidden` |
| 378214 | `` | `.xterm .composition-view` | `color:#fff; white-space:nowrap; z-index:1; background:#000; display:none; position:absolute` |
| 378333 | `` | `.xterm .composition-view.active` | `display:block` |
| 378370 | `` | `.xterm .xterm-viewport` | `cursor:default; background-color:#000; position:absolute; inset:0; overflow-y:scroll` |
| 378472 | `` | `.xterm .xterm-screen` | `position:relative` |
| 378518 | `` | `.xterm .xterm-screen canvas` | `position:absolute; top:0; left:0` |
| 378575 | `` | `.xterm .xterm-scroll-area` | `visibility:hidden` |
| 378621 | `` | `.xterm-char-measure-element` | `visibility:hidden; line-height:normal; display:inline-block; position:absolute; top:0; left:-9999em` |
| 378743 | `` | `.xterm.enable-mouse-events` | `cursor:default` |
| 378815 | `` | `.xterm.xterm-cursor-pointer,.xterm .xterm-cursor-pointer` | `cursor:pointer` |
| 378857 | `` | `.xterm.column-select.focus` | `cursor:crosshair` |
| 378936 | `` | `.xterm .xterm-accessibility:not(.debug),.xterm .xterm-message` | `z-index:10; color:#0000; pointer-events:none; position:absolute; inset:0` |
| 379062 | `` | `.xterm .xterm-accessibility-tree:not(.debug) ::selection` | `color:#0000` |
| 379107 | `` | `.xterm .xterm-accessibility-tree` | `-webkit-user-select:text; user-select:text; white-space:pre` |
| 379185 | `` | `.xterm .live-region` | `width:1px; height:1px; position:absolute; left:-9999px; overflow:hidden` |
| 379264 | `` | `.xterm-dim` | `opacity:1!important` |
| 379303 | `` | `.xterm-underline-1` | `text-decoration:underline` |
| 379348 | `` | `.xterm-underline-2` | `-webkit-text-decoration:underline double; text-decoration:underline double` |
| 379441 | `` | `.xterm-underline-3` | `-webkit-text-decoration:underline wavy; text-decoration:underline wavy` |
| 379530 | `` | `.xterm-underline-4` | `-webkit-text-decoration:underline dotted; text-decoration:underline dotted` |
| 379623 | `` | `.xterm-underline-5` | `-webkit-text-decoration:underline dashed; text-decoration:underline dashed` |
| 379713 | `` | `.xterm-overline` | `text-decoration:overline` |
| 379772 | `` | `.xterm-overline.xterm-underline-1` | `text-decoration:underline overline` |
| 379841 | `` | `.xterm-overline.xterm-underline-2` | `-webkit-text-decoration:overline double underline; -webkit-text-decoration:overline double underline; -webkit-text-decoration:overline double underline; text-decoration:overline double underline` |
| 380067 | `` | `.xterm-overline.xterm-underline-3` | `-webkit-text-decoration:overline wavy underline; -webkit-text-decoration:overline wavy underline; -webkit-text-decoration:overline wavy underline; text-decoration:overline wavy underline` |
| 380285 | `` | `.xterm-overline.xterm-underline-4` | `-webkit-text-decoration:overline dotted underline; -webkit-text-decoration:overline dotted underline; -webkit-text-decoration:overline dotted underline; text-decoration:overline dotted underline` |
| 380511 | `` | `.xterm-overline.xterm-underline-5` | `-webkit-text-decoration:overline dashed underline; -webkit-text-decoration:overline dashed underline; -webkit-text-decoration:overline dashed underline; text-decoration:overline dashed underline` |
| 380724 | `` | `.xterm-strikethrough` | `text-decoration:line-through` |
| 380813 | `` | `.xterm-screen .xterm-decoration-container .xterm-decoration` | `z-index:6; position:absolute` |
| 380928 | `` | `.xterm-screen .xterm-decoration-container .xterm-decoration.xterm-decoration-top-layer` | `z-index:7` |
| 380971 | `` | `.xterm-decoration-overview-ruler` | `z-index:8; pointer-events:none; position:absolute; top:0; right:0` |
| 381055 | `` | `.xterm-decoration-top` | `z-index:2; position:relative` |
| 410657 | `` | `.chat-composer-input-surface` | `border-color:#0000` |
| 429155 | `` | `.cloud-content-dialog` | `--media-close-surface:#00000080; --media-close-surface-hover:#000000a6; --media-close-foreground:#fff` |
| 429302 | `` | `.cloud-content-dialog [data-slot=dialog-close]` | `background-color:var(--media-close-surface); color:var(--media-close-foreground); border:0` |
| 429444 | `` | `.cloud-content-dialog [data-slot=dialog-close]:hover` | `background-color:var(--media-close-surface-hover)` |
| 462369 | `` | `.terminal-xterm-shell .xterm-viewport` | `scrollbar-width:none` |
| 462447 | `` | `.terminal-xterm-shell .xterm-viewport::-webkit-scrollbar` | `width:0; height:0; display:none` |
| 468966 | `` | `.browser-use-viewport` | `transition:filter .16s ease-out` |
| 469053 | `` | `.browser-use-viewport[data-browser-resize-dimmed=true]` | `filter:brightness(.88); will-change:filter` |
| 469244 | `` | `.browser-use-viewport` | `transition:none` |

## 附录 E：插件 `src/client` 的 dcu token 全量（411 项）

> 去注释后扫描 99 个现行 `.ts/.tsx`；`plain` = 类名/字符串 token，`var` = `--dcu-*` 自定义属性，`data` = `data-dcu-*`。每项最多列 3 个 `file:line`。

### E.1 plain dcu-*（270 项 / 1,466 次）

| token | 次数 | 文件数 | 位置（最多 3） |
|---|---:|---:|---|
| `dcu-root` | 58 | 8 | src/client/skin-envelope.ts:41, src/client/CodexSidebar.tsx:110, src/client/CodexSidebar.tsx:147 |
| `dcu-wb-session` | 53 | 3 | src/client/CodexWorkspaceBrowser.tsx:212, src/client/CodexWorkspaceBrowser.tsx:215, src/client/CodexWorkspaceBrowser.tsx:215 |
| `dcu-wb-collection-head` | 28 | 2 | src/client/CodexWorkspaceBrowser.tsx:205, src/client/CodexWorkspaceBrowser.tsx:206, src/client/CodexWorkspaceBrowser.tsx:206 |
| `dcu-settings-page` | 25 | 5 | src/client/skin-envelope.ts:42, src/client/zcode-theme.ts:247, src/client/zcode-theme.ts:323 |
| `dcu-wb-drop` | 25 | 3 | src/client/CodexWorkspaceBrowser.tsx:210, src/client/CodexWorkspaceBrowser.tsx:218, src/client/CodexWorkspaceBrowser.tsx:218 |
| `dcu-icon` | 22 | 2 | src/client/CodexSidebar.tsx:158, src/client/CodexSidebar.tsx:158, src/client/CodexSidebar.tsx:158 |
| `dcu-foot` | 21 | 1 | src/client/CodexSidebar.tsx:148, src/client/CodexSidebar.tsx:175, src/client/CodexSidebar.tsx:176 |
| `dcu-wb-section-caret` | 21 | 2 | src/client/CodexWorkspaceBrowser.tsx:203, src/client/CodexWorkspaceBrowser.tsx:203, src/client/CodexWorkspaceBrowser.tsx:203 |
| `dcu-ctx-menu` | 20 | 3 | src/client/zcode-theme.ts:436, src/client/zcode-theme.ts:436, src/client/zcode-theme.ts:437 |
| `dcu-wb-more` | 20 | 3 | src/client/CodexWorkspaceBrowser.tsx:205, src/client/CodexWorkspaceBrowser.tsx:206, src/client/CodexWorkspaceBrowser.tsx:206 |
| `dcu-wb-project-head` | 20 | 4 | src/client/CodexWorkspaceBrowser.tsx:210, src/client/CodexWorkspaceBrowser.tsx:212, src/client/CodexWorkspaceBrowser.tsx:214 |
| `dcu-wb-empty` | 18 | 5 | src/client/zcode-theme.ts:480, src/client/zcode-theme.ts:481, src/client/zcode-theme.ts:484 |
| `dcu-wb-collection-body` | 17 | 1 | src/client/CodexWorkspaceBrowser.tsx:210, src/client/CodexWorkspaceBrowser.tsx:210, src/client/CodexWorkspaceBrowser.tsx:210 |
| `dcu-wb-pending` | 16 | 2 | src/client/CodexWorkspaceBrowser.tsx:242, src/client/CodexWorkspaceBrowser.tsx:242, src/client/CodexWorkspaceBrowser.tsx:246 |
| `dcu-wb-section-body` | 16 | 1 | src/client/CodexWorkspaceBrowser.tsx:158, src/client/CodexWorkspaceBrowser.tsx:203, src/client/CodexWorkspaceBrowser.tsx:203 |
| `dcu-turn-navigator` | 15 | 4 | src/client/CodexSidebar.tsx:489, src/client/CodexSidebar.tsx:489, src/client/CodexSidebar.tsx:498 |
| `dcu-wb-error` | 15 | 5 | src/client/zcode-theme.ts:197, src/client/zcode-theme.ts:198, src/client/CodexWorkspaceBrowser.tsx:297 |
| `dcu-settings-link` | 14 | 2 | src/client/CodexSettingsPage.tsx:238, src/client/settings-page-styles.ts:71, src/client/settings-page-styles.ts:80 |
| `dcu-wb-actions` | 14 | 2 | src/client/CodexWorkspaceBrowser.tsx:203, src/client/CodexWorkspaceBrowser.tsx:243, src/client/CodexWorkspaceBrowser.tsx:245 |
| `dcu-wb-collection-label` | 14 | 1 | src/client/CodexWorkspaceBrowser.tsx:210, src/client/CodexWorkspaceBrowser.tsx:210, src/client/CodexWorkspaceBrowser.tsx:210 |
| `dcu-wb-menu-open` | 14 | 2 | src/client/CodexWorkspaceBrowser.tsx:215, src/client/CodexWorkspaceBrowser.tsx:215, src/client/CodexWorkspaceBrowser.tsx:245 |
| `dcu-settings-inner` | 13 | 2 | src/client/CodexSettingsPage.tsx:246, src/client/settings-page-styles.ts:102, src/client/settings-page-styles.ts:104 |
| `dcu-wb-session-flat` | 13 | 2 | src/client/CodexWorkspaceBrowser.tsx:242, src/client/CodexWorkspaceBrowser.tsx:242, src/client/CodexWorkspaceBrowser.tsx:242 |
| `dcu-turn-link` | 12 | 1 | src/client/TurnNavigator.tsx:33, src/client/TurnNavigator.tsx:34, src/client/TurnNavigator.tsx:36 |
| `dcu-wb-session-top` | 12 | 1 | src/client/CodexWorkspaceBrowser.tsx:242, src/client/CodexWorkspaceBrowser.tsx:242, src/client/CodexWorkspaceBrowser.tsx:242 |
| `dcu-compact-shell` | 11 | 1 | src/client/CodexSidebar.tsx:148, src/client/CodexSidebar.tsx:149, src/client/CodexSidebar.tsx:149 |
| `dcu-settings-trigger` | 11 | 2 | src/client/CodexSettingsPage.tsx:223, src/client/settings-page-styles.ts:160, src/client/settings-page-styles.ts:163 |
| `dcu-wb-project` | 11 | 3 | src/client/CodexWorkspaceBrowser.tsx:204, src/client/CodexWorkspaceBrowser.tsx:215, src/client/CodexWorkspaceBrowser.tsx:215 |
| `dcu-wb-rename-actions` | 11 | 3 | src/client/CodexWorkspaceBrowser.tsx:299, src/client/CodexWorkspaceBrowser.tsx:1129, src/client/CodexWorkspaceBrowser.tsx:1134 |
| `dcu-wb-section-head` | 11 | 2 | src/client/CodexWorkspaceBrowser.tsx:203, src/client/CodexWorkspaceBrowser.tsx:203, src/client/CodexWorkspaceBrowser.tsx:203 |
| `dcu-compact` | 10 | 1 | src/client/CodexSidebar.tsx:149, src/client/CodexSidebar.tsx:149, src/client/CodexSidebar.tsx:176 |
| `dcu-native-workspaces` | 10 | 1 | src/client/CodexSidebar.tsx:166, src/client/CodexSidebar.tsx:166, src/client/CodexSidebar.tsx:166 |
| `dcu-settings-heading` | 10 | 2 | src/client/CodexSettingsPage.tsx:247, src/client/settings-page-styles.ts:105, src/client/settings-page-styles.ts:106 |
| `dcu-wb-brand` | 10 | 2 | src/client/CodexWorkspaceBrowser.tsx:219, src/client/channel-brand.tsx:4, src/client/channel-brand.tsx:7 |
| `dcu-wb-folder` | 10 | 3 | src/client/CodexWorkspaceBrowser.tsx:219, src/client/CodexWorkspaceBrowser.tsx:219, src/client/CodexWorkspaceBrowser.tsx:290 |
| `dcu-wb-session-time` | 10 | 2 | src/client/CodexWorkspaceBrowser.tsx:239, src/client/CodexWorkspaceBrowser.tsx:239, src/client/CodexWorkspaceBrowser.tsx:246 |
| `dcu-desktop-navigation` | 9 | 1 | src/client/DesktopNavigationControls.tsx:5, src/client/DesktopNavigationControls.tsx:6, src/client/DesktopNavigationControls.tsx:7 |
| `dcu-settings-nav` | 9 | 2 | src/client/CodexSettingsPage.tsx:229, src/client/settings-page-styles.ts:62, src/client/settings-page-styles.ts:64 |
| `dcu-settings-search` | 9 | 2 | src/client/CodexSettingsPage.tsx:232, src/client/settings-page-styles.ts:72, src/client/settings-page-styles.ts:73 |
| `dcu-wb-pin-start` | 9 | 2 | src/client/CodexWorkspaceBrowser.tsx:218, src/client/CodexWorkspaceBrowser.tsx:218, src/client/CodexWorkspaceBrowser.tsx:218 |
| `dcu-wb-project-body` | 9 | 3 | src/client/CodexWorkspaceBrowser.tsx:215, src/client/CodexWorkspaceBrowser.tsx:215, src/client/CodexWorkspaceBrowser.tsx:322 |
| `dcu-wb-running` | 9 | 2 | src/client/CodexWorkspaceBrowser.tsx:242, src/client/CodexWorkspaceBrowser.tsx:242, src/client/CodexWorkspaceBrowser.tsx:254 |
| `dcu-wb-section` | 9 | 2 | src/client/CodexWorkspaceBrowser.tsx:202, src/client/CodexWorkspaceBrowser.tsx:202, src/client/CodexWorkspaceBrowser.tsx:218 |
| `dcu-home-card` | 8 | 2 | src/client/new-conversation-style.ts:24, src/client/new-conversation-style.ts:26, src/client/new-conversation-style.ts:27 |
| `dcu-settings-row` | 8 | 2 | src/client/CodexSettingsPage.tsx:263, src/client/settings-page-styles.ts:128, src/client/settings-page-styles.ts:128 |
| `dcu-state` | 8 | 4 | src/client/zcode-theme.ts:197, src/client/CodexWorkspaceBrowser.tsx:1083, src/client/CodexWorkspaceBrowser.tsx:1137 |
| `dcu-wb-delete-button` | 8 | 3 | src/client/CodexWorkspaceBrowser.tsx:300, src/client/CodexWorkspaceBrowser.tsx:300, src/client/CodexWorkspaceBrowser.tsx:300 |
| `dcu-wb-drop-after` | 8 | 2 | src/client/CodexWorkspaceBrowser.tsx:210, src/client/CodexWorkspaceBrowser.tsx:218, src/client/CodexWorkspaceBrowser.tsx:218 |
| `dcu-wb-pin` | 8 | 2 | src/client/CodexWorkspaceBrowser.tsx:251, src/client/CodexWorkspaceBrowser.tsx:252, src/client/CodexWorkspaceBrowser.tsx:253 |
| `dcu-wb-pin-end` | 8 | 2 | src/client/CodexWorkspaceBrowser.tsx:218, src/client/CodexWorkspaceBrowser.tsx:218, src/client/CodexWorkspaceBrowser.tsx:218 |
| `dcu-wb-section-label` | 8 | 1 | src/client/CodexWorkspaceBrowser.tsx:203, src/client/CodexWorkspaceBrowser.tsx:203, src/client/CodexWorkspaceBrowser.tsx:203 |
| `dcu-wb-tree` | 8 | 3 | src/client/CodexWorkspaceBrowser.tsx:200, src/client/CodexWorkspaceBrowser.tsx:201, src/client/CodexWorkspaceBrowser.tsx:327 |
| `dcu-wb-unread` | 8 | 2 | src/client/CodexWorkspaceBrowser.tsx:242, src/client/CodexWorkspaceBrowser.tsx:242, src/client/CodexWorkspaceBrowser.tsx:254 |
| `dcu-bubble-toggle` | 7 | 2 | src/client/conversation-layout.ts:231, src/client/conversation-layout.ts:244, src/client/conversation-layout.ts:245 |
| `dcu-expanded-shell` | 7 | 1 | src/client/CodexSidebar.tsx:148, src/client/CodexSidebar.tsx:149, src/client/CodexSidebar.tsx:149 |
| `dcu-menu` | 7 | 1 | src/client/CodexSidebar.tsx:158, src/client/CodexSidebar.tsx:162, src/client/CodexSidebar.tsx:163 |
| `dcu-settings-document` | 7 | 2 | src/client/SettingsDocumentAction.tsx:34, src/client/settings-page-styles.ts:133, src/client/settings-page-styles.ts:155 |
| `dcu-settings-switch` | 7 | 2 | src/client/settings-page-styles.ts:145, src/client/settings-page-styles.ts:146, src/client/settings-page-styles.ts:148 |
| `dcu-spin` | 7 | 3 | src/client/AboutSection.tsx:238, src/client/AboutSection.tsx:243, src/client/zcode-theme.ts:185 |
| `dcu-wb` | 7 | 3 | src/client/CodexWorkspaceBrowser.tsx:191, src/client/CodexWorkspaceBrowser.tsx:192, src/client/CodexWorkspaceBrowser.tsx:322 |
| `dcu-wb-collection` | 7 | 1 | src/client/CodexWorkspaceBrowser.tsx:210, src/client/CodexWorkspaceBrowser.tsx:210, src/client/CodexWorkspaceBrowser.tsx:211 |
| `dcu-wb-group-member` | 7 | 1 | src/client/CodexWorkspaceBrowser.tsx:210, src/client/CodexWorkspaceBrowser.tsx:210, src/client/CodexWorkspaceBrowser.tsx:210 |
| `dcu-wb-group-order-drop` | 7 | 2 | src/client/CodexWorkspaceBrowser.tsx:210, src/client/CodexWorkspaceBrowser.tsx:210, src/client/CodexWorkspaceBrowser.tsx:328 |
| `dcu-wb-pinned-list` | 7 | 2 | src/client/zcode-theme.ts:480, src/client/zcode-theme.ts:481, src/client/zcode-theme.ts:484 |
| `dcu-wb-quick-actions` | 7 | 2 | src/client/CodexWorkspaceBrowser.tsx:244, src/client/CodexWorkspaceBrowser.tsx:246, src/client/CodexWorkspaceBrowser.tsx:246 |
| `dcu-wb-rename-input` | 7 | 2 | src/client/CodexWorkspaceBrowser.tsx:303, src/client/CodexWorkspaceBrowser.tsx:304, src/client/CodexWorkspaceBrowser.tsx:305 |
| `dcu-about-external-link` | 6 | 1 | src/client/AboutSection.tsx:38, src/client/AboutSection.tsx:38, src/client/AboutSection.tsx:38 |
| `dcu-collapsing` | 6 | 1 | src/client/CodexSidebar.tsx:149, src/client/CodexSidebar.tsx:252, src/client/CodexSidebar.tsx:253 |
| `dcu-connector-frame` | 6 | 2 | src/client/ConnectorsSection.tsx:25, src/client/ConnectorsSection.tsx:122, src/client/settings-page-styles.ts:203 |
| `dcu-extension-items` | 6 | 1 | src/client/CodexSidebar.tsx:165, src/client/CodexSidebar.tsx:165, src/client/CodexSidebar.tsx:165 |
| `dcu-schedule-pane` | 6 | 2 | src/client/CodexSidebar.tsx:166, src/client/CodexSidebar.tsx:166, src/client/CodexSidebar.tsx:166 |
| `dcu-settings-back` | 6 | 2 | src/client/CodexSettingsPage.tsx:230, src/client/settings-page-styles.ts:70, src/client/settings-page-styles.ts:71 |
| `dcu-wb-nochat` | 6 | 2 | src/client/CodexWorkspaceBrowser.tsx:215, src/client/CodexWorkspaceBrowser.tsx:344, src/client/CodexWorkspaceBrowser.tsx:345 |
| `dcu-wb-selected` | 6 | 2 | src/client/CodexWorkspaceBrowser.tsx:215, src/client/CodexWorkspaceBrowser.tsx:322, src/client/CodexWorkspaceBrowser.tsx:322 |
| `dcu-wb-session-title` | 6 | 2 | src/client/CodexWorkspaceBrowser.tsx:220, src/client/CodexWorkspaceBrowser.tsx:239, src/client/CodexWorkspaceBrowser.tsx:322 |
| `dcu-wb-tip` | 6 | 3 | src/client/CodexWorkspaceBrowser.tsx:290, src/client/CodexWorkspaceBrowser.tsx:290, src/client/CodexWorkspaceBrowser.tsx:290 |
| `dcu-wb-tip-row` | 6 | 3 | src/client/CodexWorkspaceBrowser.tsx:290, src/client/CodexWorkspaceBrowser.tsx:290, src/client/CodexWorkspaceBrowser.tsx:290 |
| `dcu-wb-ungrouped` | 6 | 1 | src/client/CodexWorkspaceBrowser.tsx:210, src/client/CodexWorkspaceBrowser.tsx:210, src/client/CodexWorkspaceBrowser.tsx:211 |
| `dcu-about-downloads` | 5 | 1 | src/client/AboutSection.tsx:51, src/client/AboutSection.tsx:51, src/client/AboutSection.tsx:51 |
| `dcu-about-install` | 5 | 1 | src/client/AboutSection.tsx:37, src/client/AboutSection.tsx:37, src/client/AboutSection.tsx:37 |
| `dcu-about-message` | 5 | 1 | src/client/AboutSection.tsx:37, src/client/AboutSection.tsx:37, src/client/AboutSection.tsx:241 |
| `dcu-archive-btn` | 5 | 1 | src/client/archive-confirm.ts:42, src/client/archive-confirm.ts:43, src/client/archive-confirm.ts:44 |
| `dcu-archive-scrim` | 5 | 1 | src/client/archive-confirm.ts:34, src/client/archive-confirm.ts:35, src/client/archive-confirm.ts:50 |
| `dcu-connectors` | 5 | 2 | src/client/ConnectorsSection.tsx:25, src/client/ConnectorsSection.tsx:25, src/client/ConnectorsSection.tsx:25 |
| `dcu-extension-state-arrow` | 5 | 1 | src/client/CodexSidebar.tsx:165, src/client/CodexSidebar.tsx:165, src/client/CodexSidebar.tsx:165 |
| `dcu-home` | 5 | 3 | src/client/skin-envelope.ts:43, src/client/zcode-theme.ts:247, src/client/zcode-theme.ts:323 |
| `dcu-im-tab` | 5 | 1 | src/client/CodexSidebar.tsx:166, src/client/CodexSidebar.tsx:166, src/client/CodexSidebar.tsx:1103 |
| `dcu-plugin-config` | 5 | 2 | src/client/PluginConfigSection.tsx:130, src/client/settings-page-styles.ts:196, src/client/settings-page-styles.ts:197 |
| `dcu-settings-general-group` | 5 | 3 | src/client/SettingsDocumentAction.tsx:31, src/client/CodexSettingsPage.tsx:263, src/client/settings-page-styles.ts:112 |
| `dcu-settings-trigger-content` | 5 | 2 | src/client/settings-page-styles.ts:161, src/client/settings-page-styles.ts:162, src/client/settings-page-styles.ts:168 |
| `dcu-sidebar-compact-in` | 5 | 1 | src/client/CodexSidebar.tsx:149, src/client/CodexSidebar.tsx:155, src/client/CodexSidebar.tsx:176 |
| `dcu-splash-badge` | 5 | 1 | src/client/startup-splash.ts:34, src/client/startup-splash.ts:36, src/client/startup-splash.ts:39 |
| `dcu-wb-collection-actions` | 5 | 1 | src/client/CodexWorkspaceBrowser.tsx:209, src/client/CodexWorkspaceBrowser.tsx:284, src/client/CodexWorkspaceBrowser.tsx:285 |
| `dcu-wb-collection-count` | 5 | 2 | src/client/CodexWorkspaceBrowser.tsx:210, src/client/CodexWorkspaceBrowser.tsx:362, src/client/CodexWorkspaceBrowser.tsx:994 |
| `dcu-wb-delete-copy` | 5 | 3 | src/client/CodexWorkspaceBrowser.tsx:301, src/client/CodexWorkspaceBrowser.tsx:1135, src/client/CodexWorkspaceBrowser.tsx:1139 |
| `dcu-wb-project-title` | 5 | 2 | src/client/CodexWorkspaceBrowser.tsx:220, src/client/CodexWorkspaceBrowser.tsx:221, src/client/CodexWorkspaceBrowser.tsx:322 |
| `dcu-wb-workspace-move-drop` | 5 | 1 | src/client/CodexWorkspaceBrowser.tsx:211, src/client/CodexWorkspaceBrowser.tsx:211, src/client/CodexWorkspaceBrowser.tsx:365 |
| `dcu-about` | 4 | 1 | src/client/AboutSection.tsx:37, src/client/AboutSection.tsx:37, src/client/AboutSection.tsx:37 |
| `dcu-about-dependencies-heading` | 4 | 1 | src/client/AboutSection.tsx:37, src/client/AboutSection.tsx:37, src/client/AboutSection.tsx:37 |
| `dcu-about-dependency` | 4 | 1 | src/client/AboutSection.tsx:37, src/client/AboutSection.tsx:37, src/client/AboutSection.tsx:51 |
| `dcu-about-intro` | 4 | 1 | src/client/AboutSection.tsx:37, src/client/AboutSection.tsx:37, src/client/AboutSection.tsx:235 |
| `dcu-about-progress-fill` | 4 | 2 | src/client/AboutSection.tsx:37, src/client/AboutSection.tsx:37, src/client/AboutSection.tsx:243 |
| `dcu-about-project-link` | 4 | 1 | src/client/AboutSection.tsx:40, src/client/AboutSection.tsx:40, src/client/AboutSection.tsx:40 |
| `dcu-about-pulse` | 4 | 2 | src/client/ConnectorsSection.tsx:36, src/client/ConnectorsSection.tsx:37, src/client/AboutSection.tsx:49 |
| `dcu-about-skeleton-row` | 4 | 1 | src/client/AboutSection.tsx:45, src/client/AboutSection.tsx:46, src/client/AboutSection.tsx:49 |
| `dcu-about-status` | 4 | 1 | src/client/AboutSection.tsx:37, src/client/AboutSection.tsx:37, src/client/AboutSection.tsx:37 |
| `dcu-archive-desc` | 4 | 1 | src/client/archive-confirm.ts:40, src/client/archive-confirm.ts:153, src/client/archive-confirm.ts:156 |
| `dcu-archive-dialog` | 4 | 1 | src/client/archive-confirm.ts:37, src/client/archive-confirm.ts:52, src/client/archive-confirm.ts:54 |
| `dcu-archive-title` | 4 | 1 | src/client/archive-confirm.ts:39, src/client/archive-confirm.ts:152, src/client/archive-confirm.ts:155 |
| `dcu-connector-empty` | 4 | 1 | src/client/ConnectorsSection.tsx:25, src/client/ConnectorsSection.tsx:149, src/client/ConnectorsSection.tsx:151 |
| `dcu-extension-default-icon` | 4 | 1 | src/client/CodexSidebar.tsx:165, src/client/CodexSidebar.tsx:165, src/client/CodexSidebar.tsx:165 |
| `dcu-extension-leading` | 4 | 1 | src/client/CodexSidebar.tsx:165, src/client/CodexSidebar.tsx:165, src/client/CodexSidebar.tsx:360 |
| `dcu-extension-panel` | 4 | 1 | src/client/CodexSidebar.tsx:165, src/client/CodexSidebar.tsx:165, src/client/CodexSidebar.tsx:360 |
| `dcu-extensions-group` | 4 | 1 | src/client/CodexSidebar.tsx:165, src/client/CodexSidebar.tsx:165, src/client/CodexSidebar.tsx:165 |
| `dcu-extensions-toggle` | 4 | 1 | src/client/CodexSidebar.tsx:165, src/client/CodexSidebar.tsx:165, src/client/CodexSidebar.tsx:165 |
| `dcu-footer-link` | 4 | 1 | src/client/CodexSidebar.tsx:158, src/client/CodexSidebar.tsx:159, src/client/CodexSidebar.tsx:163 |
| `dcu-head` | 4 | 1 | src/client/CodexSidebar.tsx:157, src/client/CodexSidebar.tsx:158, src/client/CodexSidebar.tsx:158 |
| `dcu-home-task` | 4 | 2 | src/client/new-conversation-style.ts:29, src/client/new-conversation-style.ts:34, src/client/new-conversation-style.ts:35 |
| `dcu-menu-icon` | 4 | 2 | src/client/CodexSidebar.tsx:164, src/client/CodexSidebar.tsx:164, src/client/CodexSidebar.tsx:748 |
| `dcu-schedule-views` | 4 | 2 | src/client/CodexSidebar.tsx:166, src/client/CodexSidebar.tsx:166, src/client/CodexSidebar.tsx:166 |
| `dcu-search-hint` | 4 | 1 | src/client/CodexSidebar.tsx:354, src/client/CodexSidebar.tsx:355, src/client/CodexSidebar.tsx:356 |
| `dcu-search-input` | 4 | 1 | src/client/CodexSidebar.tsx:348, src/client/CodexSidebar.tsx:348, src/client/CodexSidebar.tsx:348 |
| `dcu-search-row` | 4 | 1 | src/client/CodexSidebar.tsx:348, src/client/CodexSidebar.tsx:348, src/client/CodexSidebar.tsx:348 |
| `dcu-settings-card` | 4 | 3 | src/client/SettingsDocumentAction.tsx:33, src/client/CodexSettingsPage.tsx:263, src/client/settings-page-styles.ts:115 |
| `dcu-settings-seat` | 4 | 1 | src/client/CodexSidebar.tsx:183, src/client/CodexSidebar.tsx:246, src/client/CodexSidebar.tsx:247 |
| `dcu-wb-collections` | 4 | 1 | src/client/CodexWorkspaceBrowser.tsx:210, src/client/CodexWorkspaceBrowser.tsx:352, src/client/CodexWorkspaceBrowser.tsx:353 |
| `dcu-wb-context-anchor` | 4 | 2 | src/client/CodexWorkspaceBrowser.tsx:279, src/client/CodexWorkspaceBrowser.tsx:289, src/client/CodexWorkspaceBrowser.tsx:969 |
| `dcu-wb-drop-indicator` | 4 | 2 | src/client/CodexWorkspaceBrowser.tsx:329, src/client/CodexWorkspaceBrowser.tsx:330, src/client/CodexWorkspaceBrowser.tsx:331 |
| `dcu-wb-project-caret` | 4 | 2 | src/client/CodexWorkspaceBrowser.tsx:214, src/client/CodexWorkspaceBrowser.tsx:214, src/client/CodexWorkspaceBrowser.tsx:214 |
| `dcu-wb-session-more` | 4 | 1 | src/client/CodexWorkspaceBrowser.tsx:347, src/client/CodexWorkspaceBrowser.tsx:348, src/client/CodexWorkspaceBrowser.tsx:349 |
| `dcu-workspaces` | 4 | 1 | src/client/CodexSidebar.tsx:166, src/client/CodexSidebar.tsx:166, src/client/CodexSidebar.tsx:1101 |
| `dcu-about-copy` | 3 | 1 | src/client/AboutSection.tsx:37, src/client/AboutSection.tsx:51, src/client/AboutSection.tsx:242 |
| `dcu-about-dependencies` | 3 | 1 | src/client/AboutSection.tsx:37, src/client/AboutSection.tsx:240, src/client/AboutSection.tsx:242 |
| `dcu-about-name` | 3 | 1 | src/client/AboutSection.tsx:37, src/client/AboutSection.tsx:41, src/client/AboutSection.tsx:242 |
| `dcu-about-name-row` | 3 | 1 | src/client/AboutSection.tsx:41, src/client/AboutSection.tsx:41, src/client/AboutSection.tsx:242 |
| `dcu-about-progress` | 3 | 1 | src/client/AboutSection.tsx:37, src/client/AboutSection.tsx:37, src/client/AboutSection.tsx:243 |
| `dcu-about-title-row` | 3 | 1 | src/client/AboutSection.tsx:38, src/client/AboutSection.tsx:38, src/client/AboutSection.tsx:228 |
| `dcu-archive-confirm` | 3 | 1 | src/client/archive-confirm.ts:45, src/client/archive-confirm.ts:46, src/client/archive-confirm.ts:165 |
| `dcu-brand` | 3 | 1 | src/client/CodexSidebar.tsx:157, src/client/CodexSidebar.tsx:157, src/client/CodexSidebar.tsx:1083 |
| `dcu-connector` | 3 | 1 | src/client/ConnectorsSection.tsx:25, src/client/ConnectorsSection.tsx:25, src/client/ConnectorsSection.tsx:152 |
| `dcu-connector-skeleton-row` | 3 | 1 | src/client/ConnectorsSection.tsx:33, src/client/ConnectorsSection.tsx:36, src/client/ConnectorsSection.tsx:159 |
| `dcu-connector-tool` | 3 | 1 | src/client/ConnectorsSection.tsx:25, src/client/ConnectorsSection.tsx:25, src/client/ConnectorsSection.tsx:152 |
| `dcu-ctx-menu-task` | 3 | 2 | src/client/CodexWorkspaceBrowser.tsx:969, src/client/CodexWorkspaceBrowser.tsx:1126, src/client/session-tree.tsx:216 |
| `dcu-global-panel` | 3 | 2 | src/client/CodexSidebar.tsx:108, src/client/global-panels.tsx:50, src/client/global-panels.tsx:50 |
| `dcu-home-cards` | 3 | 2 | src/client/new-conversation-style.ts:21, src/client/new-conversation-style.ts:38, src/client/NewConversationSuggestions.tsx:63 |
| `dcu-home-details` | 3 | 2 | src/client/new-conversation-style.ts:30, src/client/new-conversation-style.ts:33, src/client/NewConversationSuggestions.tsx:67 |
| `dcu-home-status` | 3 | 2 | src/client/new-conversation-style.ts:30, src/client/new-conversation-style.ts:33, src/client/NewConversationSuggestions.tsx:70 |
| `dcu-home-suggestions` | 3 | 2 | src/client/new-conversation-style.ts:20, src/client/new-conversation-style.ts:31, src/client/NewConversationSuggestions.tsx:62 |
| `dcu-menu-kbd` | 3 | 1 | src/client/CodexSidebar.tsx:164, src/client/CodexSidebar.tsx:164, src/client/CodexSidebar.tsx:758 |
| `dcu-search-dialog` | 3 | 1 | src/client/CodexSidebar.tsx:345, src/client/CodexSidebar.tsx:360, src/client/CodexSidebar.tsx:894 |
| `dcu-search-results` | 3 | 1 | src/client/CodexSidebar.tsx:353, src/client/CodexSidebar.tsx:894, src/client/CodexSidebar.tsx:894 |
| `dcu-search-scrim` | 3 | 1 | src/client/CodexSidebar.tsx:345, src/client/CodexSidebar.tsx:360, src/client/CodexSidebar.tsx:894 |
| `dcu-settings-actions` | 3 | 2 | src/client/CodexSettingsPage.tsx:247, src/client/settings-page-styles.ts:110, src/client/settings-page-styles.ts:111 |
| `dcu-settings-empty` | 3 | 2 | src/client/CodexSettingsPage.tsx:242, src/client/CodexSettingsPage.tsx:243, src/client/settings-page-styles.ts:90 |
| `dcu-settings-group` | 3 | 2 | src/client/CodexSettingsPage.tsx:236, src/client/settings-page-styles.ts:78, src/client/settings-page-styles.ts:209 |
| `dcu-settings-group-label` | 3 | 2 | src/client/CodexSettingsPage.tsx:237, src/client/settings-page-styles.ts:79, src/client/settings-page-styles.ts:209 |
| `dcu-settings-switch-thumb` | 3 | 2 | src/client/settings-page-styles.ts:152, src/client/settings-page-styles.ts:153, src/client/DeveloperToolsRow.tsx:47 |
| `dcu-sidebar-expanded-in` | 3 | 1 | src/client/CodexSidebar.tsx:149, src/client/CodexSidebar.tsx:149, src/client/CodexSidebar.tsx:177 |
| `dcu-splash` | 3 | 1 | src/client/startup-splash.ts:19, src/client/startup-splash.ts:29, src/client/startup-splash.ts:30 |
| `dcu-turn-scroll` | 3 | 1 | src/client/TurnNavigator.tsx:30, src/client/TurnNavigator.tsx:31, src/client/TurnNavigator.tsx:244 |
| `dcu-turn-summary` | 3 | 1 | src/client/TurnNavigator.tsx:35, src/client/TurnNavigator.tsx:43, src/client/TurnNavigator.tsx:262 |
| `dcu-wb-drag-ghost-icon` | 3 | 1 | src/client/CodexWorkspaceBrowser.tsx:109, src/client/CodexWorkspaceBrowser.tsx:218, src/client/CodexWorkspaceBrowser.tsx:218 |
| `dcu-wb-dragging` | 3 | 1 | src/client/CodexWorkspaceBrowser.tsx:218, src/client/CodexWorkspaceBrowser.tsx:954, src/client/CodexWorkspaceBrowser.tsx:988 |
| `dcu-wb-group-drop` | 3 | 1 | src/client/CodexWorkspaceBrowser.tsx:210, src/client/CodexWorkspaceBrowser.tsx:210, src/client/CodexWorkspaceBrowser.tsx:356 |
| `dcu-wb-move-path` | 3 | 1 | src/client/CodexWorkspaceBrowser.tsx:302, src/client/CodexWorkspaceBrowser.tsx:302, src/client/CodexWorkspaceBrowser.tsx:1138 |
| `dcu-wb-move-target` | 3 | 1 | src/client/CodexWorkspaceBrowser.tsx:302, src/client/CodexWorkspaceBrowser.tsx:302, src/client/CodexWorkspaceBrowser.tsx:1138 |
| `dcu-wb-session-move-drop` | 3 | 1 | src/client/CodexWorkspaceBrowser.tsx:215, src/client/CodexWorkspaceBrowser.tsx:215, src/client/CodexWorkspaceBrowser.tsx:953 |
| `dcu-wb-session-title-text` | 3 | 3 | src/client/CodexWorkspaceBrowser.tsx:239, src/client/session-tree.tsx:193, src/client/foreign-surface-discovery.ts:125 |
| `dcu-wb-tip-edit` | 3 | 2 | src/client/CodexWorkspaceBrowser.tsx:290, src/client/CodexWorkspaceBrowser.tsx:290, src/client/workspace-hover-card.tsx:42 |
| `dcu-wb-tip-meta` | 3 | 2 | src/client/CodexWorkspaceBrowser.tsx:290, src/client/CodexWorkspaceBrowser.tsx:290, src/client/workspace-hover-card.tsx:39 |
| `dcu-wb-tip-pin` | 3 | 2 | src/client/CodexWorkspaceBrowser.tsx:290, src/client/CodexWorkspaceBrowser.tsx:290, src/client/workspace-hover-card.tsx:37 |
| `dcu-wb-tip-title` | 3 | 3 | src/client/CodexWorkspaceBrowser.tsx:290, src/client/workspace-hover-card.tsx:31, src/client/session-tree.tsx:58 |
| `dcu-wb-tip-title-main` | 3 | 3 | src/client/CodexWorkspaceBrowser.tsx:290, src/client/workspace-hover-card.tsx:33, src/client/session-tree.tsx:58 |
| `dcu-about-features` | 2 | 1 | src/client/AboutSection.tsx:37, src/client/AboutSection.tsx:237 |
| `dcu-about-links` | 2 | 1 | src/client/AboutSection.tsx:38, src/client/AboutSection.tsx:230 |
| `dcu-about-progress-bar` | 2 | 1 | src/client/AboutSection.tsx:37, src/client/AboutSection.tsx:243 |
| `dcu-about-progress-pct` | 2 | 1 | src/client/AboutSection.tsx:37, src/client/AboutSection.tsx:243 |
| `dcu-about-progress-wave` | 2 | 1 | src/client/AboutSection.tsx:37, src/client/AboutSection.tsx:37 |
| `dcu-about-skeleton-icon` | 2 | 1 | src/client/AboutSection.tsx:47, src/client/AboutSection.tsx:240 |
| `dcu-about-skeleton-line` | 2 | 1 | src/client/AboutSection.tsx:48, src/client/AboutSection.tsx:240 |
| `dcu-about-update-all` | 2 | 1 | src/client/AboutSection.tsx:37, src/client/AboutSection.tsx:238 |
| `dcu-about-version` | 2 | 1 | src/client/AboutSection.tsx:39, src/client/AboutSection.tsx:229 |
| `dcu-archive-actions` | 2 | 1 | src/client/archive-confirm.ts:41, src/client/archive-confirm.ts:159 |
| `dcu-archive-fade` | 2 | 1 | src/client/archive-confirm.ts:34, src/client/archive-confirm.ts:36 |
| `dcu-archive-fade-out` | 2 | 1 | src/client/archive-confirm.ts:50, src/client/archive-confirm.ts:51 |
| `dcu-archive-in` | 2 | 1 | src/client/archive-confirm.ts:37, src/client/archive-confirm.ts:38 |
| `dcu-archive-out` | 2 | 1 | src/client/archive-confirm.ts:52, src/client/archive-confirm.ts:53 |
| `dcu-compact-nav` | 2 | 1 | src/client/CodexSidebar.tsx:164, src/client/CodexSidebar.tsx:1116 |
| `dcu-composer-input` | 2 | 1 | src/client/InputHistoryDock.tsx:15, src/client/InputHistoryDock.tsx:22 |
| `dcu-connector-head` | 2 | 1 | src/client/ConnectorsSection.tsx:25, src/client/ConnectorsSection.tsx:152 |
| `dcu-connector-list` | 2 | 1 | src/client/ConnectorsSection.tsx:25, src/client/ConnectorsSection.tsx:152 |
| `dcu-connector-meta` | 2 | 1 | src/client/ConnectorsSection.tsx:25, src/client/ConnectorsSection.tsx:152 |
| `dcu-connector-skeleton-icon` | 2 | 1 | src/client/ConnectorsSection.tsx:34, src/client/ConnectorsSection.tsx:159 |
| `dcu-connector-skeleton-line` | 2 | 1 | src/client/ConnectorsSection.tsx:35, src/client/ConnectorsSection.tsx:159 |
| `dcu-ctx-menu-in` | 2 | 1 | src/client/zcode-theme.ts:435, src/client/zcode-theme.ts:436 |
| `dcu-extension-panel-inner` | 2 | 1 | src/client/CodexSidebar.tsx:165, src/client/CodexSidebar.tsx:1098 |
| `dcu-footer-actions` | 2 | 1 | src/client/CodexSidebar.tsx:182, src/client/CodexSidebar.tsx:1117 |
| `dcu-head-actions` | 2 | 1 | src/client/CodexSidebar.tsx:157, src/client/CodexSidebar.tsx:1083 |
| `dcu-home-hint` | 2 | 2 | src/client/new-conversation-style.ts:36, src/client/NewConversationSuggestions.tsx:70 |
| `dcu-home-tasks` | 2 | 2 | src/client/new-conversation-style.ts:32, src/client/NewConversationSuggestions.tsx:67 |
| `dcu-im-tabs` | 2 | 1 | src/client/CodexSidebar.tsx:166, src/client/CodexSidebar.tsx:1102 |
| `dcu-new-conversation` | 2 | 1 | src/client/new-conversation-style.ts:3, src/client/new-conversation-style.ts:37 |
| `dcu-schedule-browser` | 2 | 2 | src/client/CodexSidebar.tsx:166, src/client/ScheduleBrowser.tsx:80 |
| `dcu-search-detail` | 2 | 1 | src/client/CodexSidebar.tsx:356, src/client/CodexSidebar.tsx:894 |
| `dcu-search-dialog-in` | 2 | 1 | src/client/CodexSidebar.tsx:348, src/client/CodexSidebar.tsx:348 |
| `dcu-search-empty` | 2 | 1 | src/client/CodexSidebar.tsx:360, src/client/CodexSidebar.tsx:894 |
| `dcu-search-hit` | 2 | 1 | src/client/CodexSidebar.tsx:352, src/client/CodexSidebar.tsx:784 |
| `dcu-search-main` | 2 | 1 | src/client/CodexSidebar.tsx:348, src/client/CodexSidebar.tsx:894 |
| `dcu-search-scrim-in` | 2 | 1 | src/client/CodexSidebar.tsx:345, src/client/CodexSidebar.tsx:348 |
| `dcu-search-section` | 2 | 1 | src/client/CodexSidebar.tsx:348, src/client/CodexSidebar.tsx:894 |
| `dcu-search-title` | 2 | 1 | src/client/CodexSidebar.tsx:348, src/client/CodexSidebar.tsx:894 |
| `dcu-session` | 2 | 1 | src/client/workspace-browser.ts:281, src/client/workspace-browser.ts:284 |
| `dcu-settings-content-enter` | 2 | 1 | src/client/settings-page-styles.ts:171, src/client/settings-page-styles.ts:175 |
| `dcu-settings-developer-tools` | 2 | 2 | src/client/settings-page-styles.ts:134, src/client/DeveloperToolsRow.tsx:31 |
| `dcu-settings-developer-tools-copy` | 2 | 2 | src/client/settings-page-styles.ts:135, src/client/DeveloperToolsRow.tsx:32 |
| `dcu-settings-developer-tools-description` | 2 | 2 | src/client/settings-page-styles.ts:137, src/client/DeveloperToolsRow.tsx:34 |
| `dcu-settings-developer-tools-error` | 2 | 2 | src/client/settings-page-styles.ts:141, src/client/DeveloperToolsRow.tsx:35 |
| `dcu-settings-developer-tools-title` | 2 | 2 | src/client/settings-page-styles.ts:136, src/client/DeveloperToolsRow.tsx:33 |
| `dcu-settings-document-copy` | 2 | 2 | src/client/SettingsDocumentAction.tsx:35, src/client/settings-page-styles.ts:154 |
| `dcu-settings-enter` | 2 | 1 | src/client/settings-page-styles.ts:169, src/client/settings-page-styles.ts:173 |
| `dcu-settings-groups` | 2 | 2 | src/client/CodexSettingsPage.tsx:233, src/client/settings-page-styles.ts:209 |
| `dcu-settings-main` | 2 | 2 | src/client/CodexSettingsPage.tsx:245, src/client/settings-page-styles.ts:97 |
| `dcu-settings-nav-enter` | 2 | 1 | src/client/settings-page-styles.ts:170, src/client/settings-page-styles.ts:174 |
| `dcu-startup-logo-pop` | 2 | 1 | src/client/startup-splash.ts:34, src/client/startup-splash.ts:40 |
| `dcu-state--with-icon` | 2 | 1 | src/client/zcode-theme.ts:201, src/client/zcode-theme.ts:202 |
| `dcu-tip-in` | 2 | 1 | src/client/CodexWorkspaceBrowser.tsx:290, src/client/CodexWorkspaceBrowser.tsx:290 |
| `dcu-tip-out` | 2 | 1 | src/client/CodexWorkspaceBrowser.tsx:290, src/client/CodexWorkspaceBrowser.tsx:290 |
| `dcu-turn-list` | 2 | 1 | src/client/TurnNavigator.tsx:32, src/client/TurnNavigator.tsx:244 |
| `dcu-wb-collection-title` | 2 | 1 | src/client/CodexWorkspaceBrowser.tsx:208, src/client/CodexWorkspaceBrowser.tsx:994 |
| `dcu-wb-drag-ghost` | 2 | 1 | src/client/CodexWorkspaceBrowser.tsx:106, src/client/CodexWorkspaceBrowser.tsx:218 |
| `dcu-wb-drag-ghost-title` | 2 | 1 | src/client/CodexWorkspaceBrowser.tsx:114, src/client/CodexWorkspaceBrowser.tsx:218 |
| `dcu-wb-folder-current` | 2 | 1 | src/client/CodexWorkspaceBrowser.tsx:219, src/client/CodexWorkspaceBrowser.tsx:955 |
| `dcu-wb-move-project` | 2 | 1 | src/client/CodexWorkspaceBrowser.tsx:302, src/client/CodexWorkspaceBrowser.tsx:1138 |
| `dcu-wb-move-target-copy` | 2 | 1 | src/client/CodexWorkspaceBrowser.tsx:302, src/client/CodexWorkspaceBrowser.tsx:1138 |
| `dcu-wb-pending-label` | 2 | 2 | src/client/CodexWorkspaceBrowser.tsx:292, src/client/session-tree.tsx:169 |
| `dcu-wb-rail` | 2 | 1 | src/client/CodexWorkspaceBrowser.tsx:298, src/client/CodexWorkspaceBrowser.tsx:1080 |
| `dcu-wb-section-in` | 2 | 1 | src/client/CodexWorkspaceBrowser.tsx:203, src/client/CodexWorkspaceBrowser.tsx:203 |
| `dcu-wb-session-copy` | 2 | 2 | src/client/CodexWorkspaceBrowser.tsx:239, src/client/session-tree.tsx:207 |
| `dcu-wb-session-drop` | 2 | 1 | src/client/CodexWorkspaceBrowser.tsx:215, src/client/CodexWorkspaceBrowser.tsx:953 |
| `dcu-wb-session-sub` | 2 | 2 | src/client/CodexWorkspaceBrowser.tsx:239, src/client/session-tree.tsx:207 |
| `dcu-wb-tip-path` | 2 | 2 | src/client/CodexWorkspaceBrowser.tsx:290, src/client/workspace-hover-card.tsx:40 |
| `dcu-wb-tip-path-copy` | 2 | 2 | src/client/CodexWorkspaceBrowser.tsx:290, src/client/workspace-hover-card.tsx:40 |
| `dcu-wb-tip-sep` | 2 | 2 | src/client/CodexWorkspaceBrowser.tsx:290, src/client/workspace-hover-card.tsx:42 |
| `dcu-wb-tip-workspace` | 2 | 2 | src/client/CodexWorkspaceBrowser.tsx:290, src/client/workspace-hover-card.tsx:30 |
| `dcu-workspace` | 2 | 1 | src/client/workspace-browser.ts:282, src/client/workspace-browser.ts:285 |
| `dcu-workspace-group` | 2 | 1 | src/client/workspace-browser.ts:283, src/client/workspace-browser.ts:286 |
| `dcu-workspace-group-name` | 2 | 1 | src/client/CodexWorkspaceBrowser.tsx:1130, src/client/CodexWorkspaceBrowser.tsx:1131 |
| `dcu-workspaces-tabs` | 2 | 1 | src/client/CodexSidebar.tsx:166, src/client/CodexSidebar.tsx:1101 |
| `dcu-about-package` | 1 | 1 | src/client/AboutSection.tsx:37 |
| `dcu-about-skeleton` | 1 | 1 | src/client/AboutSection.tsx:240 |
| `dcu-back-to-session` | 1 | 1 | src/client/CodexSidebar.tsx:1089 |
| `dcu-composer-visuals-style` | 1 | 1 | src/client/composer-visuals.ts:17 |
| `dcu-connector-skeleton` | 1 | 1 | src/client/ConnectorsSection.tsx:158 |
| `dcu-conversation-header-style` | 1 | 1 | src/client/conversation-header.ts:3 |
| `dcu-conversation-layout` | 1 | 1 | src/client/conversation-layout.ts:559 |
| `dcu-dependency-notice` | 1 | 1 | src/client/CodexSidebar.tsx:343 |
| `dcu-header-project-tip` | 1 | 1 | src/client/conversation-header.ts:4 |
| `dcu-header-session-menu` | 1 | 1 | src/client/conversation-header.ts:5 |
| `dcu-settings-general` | 1 | 1 | src/client/CodexSettingsPage.tsx:260 |
| `dcu-settings-open-root` | 1 | 1 | src/client/settings-navigation.ts:38 |
| `dcu-settings-open-section` | 1 | 1 | src/client/settings-navigation.ts:37 |
| `dcu-splash-style` | 1 | 1 | src/client/startup-splash.ts:20 |
| `dcu-state--empty` | 1 | 1 | src/client/zcode-theme.ts:199 |
| `dcu-state--error` | 1 | 1 | src/client/zcode-theme.ts:198 |
| `dcu-state-icon` | 1 | 1 | src/client/zcode-theme.ts:202 |
| `dcu-user-bubble-expand-style` | 1 | 1 | src/client/conversation-bubbles.ts:3 |
| `dcu-user-bubble-style` | 1 | 1 | src/client/conversation-bubbles.ts:2 |
| `dcu-virtual-skip` | 1 | 1 | src/client/virtual-skip.ts:102 |
| `dcu-wb-pending-dot` | 1 | 1 | src/client/CodexWorkspaceBrowser.tsx:292 |
| `dcu-wb-ungrouped-member` | 1 | 1 | src/client/CodexWorkspaceBrowser.tsx:1036 |

### E.2 --dcu-* 自定义属性（96 项 / 627 次）

| token | 次数 | 文件数 | 位置（最多 3） |
|---|---:|---:|---|
| `dcu-motion-feedback-duration` | 44 | 10 | src/client/CodexSidebar.tsx:158, src/client/CodexSidebar.tsx:158, src/client/CodexSidebar.tsx:165 |
| `dcu-motion-feedback-ease` | 43 | 10 | src/client/CodexSidebar.tsx:158, src/client/CodexSidebar.tsx:158, src/client/CodexSidebar.tsx:165 |
| `dcu-sidebar-secondary` | 26 | 5 | src/client/CodexSidebar.tsx:164, src/client/CodexSidebar.tsx:164, src/client/CodexSidebar.tsx:164 |
| `dcu-sidebar-primary` | 25 | 4 | src/client/CodexSidebar.tsx:110, src/client/CodexSidebar.tsx:159, src/client/CodexSidebar.tsx:162 |
| `dcu-sidebar-tertiary` | 23 | 3 | src/client/CodexSidebar.tsx:166, src/client/CodexSidebar.tsx:166, src/client/CodexSidebar.tsx:197 |
| `dcu-focus` | 22 | 11 | src/client/CodexSidebar.tsx:484, src/client/CodexSidebar.tsx:726, src/client/AboutSection.tsx:37 |
| `dcu-motion-move-duration` | 21 | 8 | src/client/CodexSidebar.tsx:149, src/client/CodexSidebar.tsx:149, src/client/CodexSidebar.tsx:165 |
| `dcu-space-2` | 20 | 8 | src/client/ConnectorsSection.tsx:25, src/client/AboutSection.tsx:37, src/client/AboutSection.tsx:37 |
| `dcu-motion-move-ease` | 19 | 7 | src/client/CodexSidebar.tsx:149, src/client/CodexSidebar.tsx:149, src/client/CodexSidebar.tsx:165 |
| `dcu-sidebar-hover` | 17 | 5 | src/client/CodexSidebar.tsx:159, src/client/zcode-theme.ts:290, src/client/zcode-theme.ts:343 |
| `dcu-motion-enter-duration` | 15 | 4 | src/client/CodexSidebar.tsx:149, src/client/CodexSidebar.tsx:149, src/client/CodexSidebar.tsx:176 |
| `dcu-sidebar-border` | 14 | 4 | src/client/CodexSidebar.tsx:165, src/client/CodexSidebar.tsx:166, src/client/CodexSidebar.tsx:166 |
| `dcu-motion-enter-ease` | 13 | 4 | src/client/CodexSidebar.tsx:149, src/client/CodexSidebar.tsx:149, src/client/CodexSidebar.tsx:176 |
| `dcu-header-height` | 11 | 2 | src/client/CodexSidebar.tsx:157, src/client/CodexSidebar.tsx:157, src/client/CodexSidebar.tsx:157 |
| `dcu-sidebar-selected` | 11 | 4 | src/client/CodexSidebar.tsx:108, src/client/CodexSidebar.tsx:166, src/client/CodexSidebar.tsx:166 |
| `dcu-space-1` | 11 | 7 | src/client/ConnectorsSection.tsx:25, src/client/ConnectorsSection.tsx:25, src/client/CodexSidebar.tsx:414 |
| `dcu-sidebar-icon` | 8 | 4 | src/client/CodexSidebar.tsx:158, src/client/CodexSidebar.tsx:164, src/client/CodexSidebar.tsx:247 |
| `dcu-motion-exit-duration` | 7 | 3 | src/client/CodexSidebar.tsx:149, src/client/CodexSidebar.tsx:149, src/client/CodexSidebar.tsx:149 |
| `dcu-sidebar-background` | 7 | 3 | src/client/CodexSidebar.tsx:110, src/client/CodexSidebar.tsx:125, src/client/zcode-theme.ts:245 |
| `dcu-sidebar-expanded-width` | 7 | 4 | src/client/CodexSidebar.tsx:249, src/client/CodexSettingsPage.tsx:120, src/client/sidebar-width.ts:324 |
| `dcu-surface` | 7 | 3 | src/client/CodexSidebar.tsx:164, src/client/CodexSidebar.tsx:166, src/client/CodexSidebar.tsx:166 |
| `dcu-tip-shadow` | 7 | 4 | src/client/CodexSidebar.tsx:345, src/client/zcode-theme.ts:58, src/client/zcode-theme.ts:81 |
| `dcu-tw-anim-duration` | 7 | 2 | src/client/zcode-theme.ts:378, src/client/zcode-theme.ts:379, src/client/zcode-theme.ts:436 |
| `dcu-state-error-text` | 6 | 3 | src/client/AboutSection.tsx:37, src/client/AboutSection.tsx:37, src/client/zcode-theme.ts:51 |
| `dcu-tip-primary` | 6 | 3 | src/client/zcode-theme.ts:63, src/client/zcode-theme.ts:84, src/client/CodexWorkspaceBrowser.tsx:290 |
| `dcu-dialog-bg` | 5 | 3 | src/client/CodexSidebar.tsx:345, src/client/CodexSidebar.tsx:348, src/client/zcode-theme.ts:58 |
| `dcu-kbd-foreground` | 5 | 3 | src/client/CodexSidebar.tsx:164, src/client/CodexSidebar.tsx:356, src/client/zcode-theme.ts:67 |
| `dcu-motion-collapse-duration` | 5 | 3 | src/client/CodexSidebar.tsx:165, src/client/CodexSidebar.tsx:165, src/client/zcode-theme.ts:138 |
| `dcu-primary` | 5 | 3 | src/client/CodexSidebar.tsx:472, src/client/CodexSidebar.tsx:473, src/client/zcode-theme.ts:20 |
| `dcu-sidebar-navigation` | 5 | 2 | src/client/zcode-theme.ts:280, src/client/zcode-theme.ts:338, src/client/settings-page-styles.ts:62 |
| `dcu-sidebar-top-clearance` | 5 | 1 | src/client/CodexSidebar.tsx:252, src/client/CodexSidebar.tsx:259, src/client/CodexSidebar.tsx:260 |
| `dcu-space-3` | 5 | 4 | src/client/AboutSection.tsx:37, src/client/zcode-theme.ts:172, src/client/CodexWorkspaceBrowser.tsx:290 |
| `dcu-tick-w` | 5 | 1 | src/client/TurnNavigator.tsx:34, src/client/TurnNavigator.tsx:34, src/client/TurnNavigator.tsx:38 |
| `dcu-tip-bg` | 5 | 3 | src/client/zcode-theme.ts:58, src/client/zcode-theme.ts:81, src/client/CodexWorkspaceBrowser.tsx:290 |
| `dcu-tip-secondary` | 5 | 3 | src/client/zcode-theme.ts:63, src/client/zcode-theme.ts:84, src/client/CodexWorkspaceBrowser.tsx:290 |
| `dcu-wb-slot-left` | 5 | 1 | src/client/CodexWorkspaceBrowser.tsx:238, src/client/CodexWorkspaceBrowser.tsx:242, src/client/CodexWorkspaceBrowser.tsx:242 |
| `dcu-action` | 4 | 1 | src/client/ConnectorsSection.tsx:56, src/client/ConnectorsSection.tsx:57, src/client/ConnectorsSection.tsx:63 |
| `dcu-action-hover` | 4 | 1 | src/client/ConnectorsSection.tsx:56, src/client/ConnectorsSection.tsx:57, src/client/ConnectorsSection.tsx:64 |
| `dcu-composer-shadow` | 4 | 1 | src/client/CodexSidebar.tsx:375, src/client/CodexSidebar.tsx:376, src/client/CodexSidebar.tsx:386 |
| `dcu-kbd-shadow` | 4 | 2 | src/client/zcode-theme.ts:67, src/client/zcode-theme.ts:87, src/client/conversation-layout.ts:348 |
| `dcu-motion-collapse-ease` | 4 | 3 | src/client/CodexSidebar.tsx:165, src/client/CodexSidebar.tsx:165, src/client/zcode-theme.ts:138 |
| `dcu-motion-exit-ease` | 4 | 2 | src/client/CodexSidebar.tsx:149, src/client/CodexSidebar.tsx:149, src/client/CodexSidebar.tsx:149 |
| `dcu-secondary-bg` | 4 | 2 | src/client/zcode-theme.ts:372, src/client/zcode-theme.ts:373, src/client/archive-confirm.ts:42 |
| `dcu-state-error-fill` | 4 | 3 | src/client/zcode-theme.ts:52, src/client/zcode-theme.ts:78, src/client/CodexWorkspaceBrowser.tsx:300 |
| `dcu-state-error-fill-hover` | 4 | 3 | src/client/zcode-theme.ts:52, src/client/zcode-theme.ts:78, src/client/CodexWorkspaceBrowser.tsx:300 |
| `dcu-state-success-text` | 4 | 3 | src/client/AboutSection.tsx:37, src/client/zcode-theme.ts:51, src/client/zcode-theme.ts:77 |
| `dcu-tip-border` | 4 | 2 | src/client/CodexSidebar.tsx:345, src/client/zcode-theme.ts:58, src/client/zcode-theme.ts:81 |
| `dcu-tool-menu-shift` | 4 | 1 | src/client/composer-tool-menus.ts:25, src/client/composer-tool-menus.ts:122, src/client/composer-tool-menus.ts:126 |
| `dcu-wb-dot-left` | 4 | 1 | src/client/CodexWorkspaceBrowser.tsx:238, src/client/CodexWorkspaceBrowser.tsx:242, src/client/CodexWorkspaceBrowser.tsx:242 |
| `dcu-zcode-color` | 4 | 2 | src/client/CodexSidebar.tsx:646, src/client/turn-rail-zcode.ts:83, src/client/turn-rail-zcode.ts:85 |
| `dcu-zcode-opacity` | 4 | 2 | src/client/CodexSidebar.tsx:649, src/client/turn-rail-zcode.ts:81, src/client/turn-rail-zcode.ts:155 |
| `dcu-zcode-scale` | 4 | 2 | src/client/CodexSidebar.tsx:650, src/client/turn-rail-zcode.ts:80, src/client/turn-rail-zcode.ts:154 |
| `dcu-composer-bg` | 3 | 1 | src/client/CodexSidebar.tsx:374, src/client/CodexSidebar.tsx:376, src/client/CodexSidebar.tsx:386 |
| `dcu-composer-border` | 3 | 1 | src/client/CodexSidebar.tsx:375, src/client/CodexSidebar.tsx:376, src/client/CodexSidebar.tsx:386 |
| `dcu-motion-press-duration` | 3 | 2 | src/client/CodexSidebar.tsx:472, src/client/zcode-theme.ts:144, src/client/zcode-theme.ts:221 |
| `dcu-on-action` | 3 | 1 | src/client/ConnectorsSection.tsx:56, src/client/ConnectorsSection.tsx:57, src/client/ConnectorsSection.tsx:63 |
| `dcu-pending-pill-bg` | 3 | 2 | src/client/zcode-theme.ts:491, src/client/zcode-theme.ts:492, src/client/CodexWorkspaceBrowser.tsx:292 |
| `dcu-preview-fs` | 3 | 1 | src/client/CodexSidebar.tsx:699, src/client/CodexSidebar.tsx:731, src/client/CodexSidebar.tsx:740 |
| `dcu-preview-lh` | 3 | 1 | src/client/CodexSidebar.tsx:700, src/client/CodexSidebar.tsx:732, src/client/CodexSidebar.tsx:741 |
| `dcu-primary-foreground` | 3 | 2 | src/client/CodexSidebar.tsx:472, src/client/zcode-theme.ts:20, src/client/zcode-theme.ts:21 |
| `dcu-selected-secondary` | 3 | 2 | src/client/zcode-theme.ts:74, src/client/zcode-theme.ts:90, src/client/CodexWorkspaceBrowser.tsx:322 |
| `dcu-settings-card-fill` | 3 | 2 | src/client/zcode-theme.ts:310, src/client/zcode-theme.ts:355, src/client/settings-page-styles.ts:49 |
| `dcu-settings-group-label` | 3 | 2 | src/client/zcode-theme.ts:508, src/client/zcode-theme.ts:509, src/client/settings-page-styles.ts:79 |
| `dcu-settings-page-bg` | 3 | 2 | src/client/zcode-theme.ts:309, src/client/settings-page-styles.ts:44, src/client/settings-page-styles.ts:56 |
| `dcu-settings-page-bg-dark` | 3 | 2 | src/client/zcode-theme.ts:354, src/client/settings-page-styles.ts:56, src/client/settings-page-styles.ts:57 |
| `dcu-space-4` | 3 | 3 | src/client/ConnectorsSection.tsx:25, src/client/zcode-theme.ts:173, src/client/settings-page-styles.ts:72 |
| `dcu-state-error-foreground` | 3 | 2 | src/client/zcode-theme.ts:503, src/client/zcode-theme.ts:504, src/client/CodexWorkspaceBrowser.tsx:300 |
| `dcu-state-warn-text` | 3 | 2 | src/client/AboutSection.tsx:37, src/client/zcode-theme.ts:51, src/client/zcode-theme.ts:77 |
| `dcu-table-row-hover` | 3 | 2 | src/client/zcode-theme.ts:497, src/client/zcode-theme.ts:498, src/client/conversation-layout.ts:456 |
| `dcu-tick-h` | 3 | 1 | src/client/TurnNavigator.tsx:34, src/client/TurnNavigator.tsx:38, src/client/TurnNavigator.tsx:247 |
| `dcu-tip-hover` | 3 | 2 | src/client/zcode-theme.ts:58, src/client/zcode-theme.ts:81, src/client/CodexWorkspaceBrowser.tsx:290 |
| `dcu-tip-tertiary` | 3 | 2 | src/client/zcode-theme.ts:63, src/client/zcode-theme.ts:84, src/client/CodexWorkspaceBrowser.tsx:290 |
| `dcu-tool-menu-height` | 3 | 1 | src/client/composer-tool-menus.ts:15, src/client/composer-tool-menus.ts:120, src/client/composer-tool-menus.ts:159 |
| `dcu-tool-menu-x` | 3 | 1 | src/client/composer-tool-menus.ts:24, src/client/composer-tool-menus.ts:142, src/client/composer-tool-menus.ts:159 |
| `dcu-tool-menu-y` | 3 | 1 | src/client/composer-tool-menus.ts:24, src/client/composer-tool-menus.ts:143, src/client/composer-tool-menus.ts:159 |
| `dcu-turn-left` | 3 | 2 | src/client/TurnNavigator.tsx:19, src/client/TurnNavigator.tsx:243, src/client/sidebar-width.ts:228 |
| `dcu-wb-disclosure-duration` | 3 | 1 | src/client/CodexWorkspaceBrowser.tsx:322, src/client/CodexWorkspaceBrowser.tsx:322, src/client/CodexWorkspaceBrowser.tsx:322 |
| `dcu-wb-disclosure-ease` | 3 | 1 | src/client/CodexWorkspaceBrowser.tsx:322, src/client/CodexWorkspaceBrowser.tsx:322, src/client/CodexWorkspaceBrowser.tsx:322 |
| `dcu-header-border` | 2 | 1 | src/client/zcode-theme.ts:311, src/client/zcode-theme.ts:356 |
| `dcu-home-icon` | 2 | 2 | src/client/new-conversation-style.ts:28, src/client/NewConversationSuggestions.tsx:63 |
| `dcu-motion-press-ease` | 2 | 2 | src/client/CodexSidebar.tsx:472, src/client/zcode-theme.ts:144 |
| `dcu-official-rail-shift` | 2 | 2 | src/client/CodexSidebar.tsx:658, src/client/sidebar-width.ts:224 |
| `dcu-preview-gap` | 2 | 1 | src/client/CodexSidebar.tsx:701, src/client/CodexSidebar.tsx:739 |
| `dcu-preview-shift` | 2 | 2 | src/client/CodexSidebar.tsx:620, src/client/turn-rail-zcode.ts:355 |
| `dcu-preview-top` | 2 | 2 | src/client/CodexSidebar.tsx:683, src/client/turn-rail-zcode.ts:353 |
| `dcu-rail-slot-top` | 2 | 2 | src/client/CodexSidebar.tsx:568, src/client/turn-rail-zcode.ts:280 |
| `dcu-rail-sync-shift` | 2 | 2 | src/client/TurnNavigator.tsx:28, src/client/sidebar-width.ts:222 |
| `dcu-rail-top-anchor` | 2 | 1 | src/client/CodexSidebar.tsx:568, src/client/CodexSidebar.tsx:569 |
| `dcu-settings-nav-size` | 2 | 2 | src/client/zcode-theme.ts:304, src/client/settings-page-styles.ts:80 |
| `dcu-space-6` | 2 | 2 | src/client/AboutSection.tsx:37, src/client/zcode-theme.ts:174 |
| `dcu-summary-top` | 2 | 1 | src/client/TurnNavigator.tsx:35, src/client/TurnNavigator.tsx:243 |
| `dcu-tick-op` | 2 | 1 | src/client/TurnNavigator.tsx:34, src/client/TurnNavigator.tsx:247 |
| `dcu-wb-inset` | 2 | 1 | src/client/CodexWorkspaceBrowser.tsx:191, src/client/CodexWorkspaceBrowser.tsx:191 |
| `dcu-rail-content-h` | 1 | 1 | src/client/turn-rail-zcode.ts:250 |
| `dcu-settings-nav-radius` | 1 | 1 | src/client/zcode-theme.ts:305 |
| `dcu-sidebar-shift` | 1 | 1 | src/client/sidebar-width.ts:102 |

### E.3 data-dcu-* 属性（45 项 / 244 次）

| token | 次数 | 文件数 | 位置（最多 3） |
|---|---:|---:|---|
| `dcu-inline-tabs` | 32 | 1 | src/client/conversation-header.ts:24, src/client/conversation-header.ts:26, src/client/conversation-header.ts:30 |
| `dcu-official-turn-navigator` | 25 | 4 | src/client/CodexSidebar.tsx:341, src/client/CodexSidebar.tsx:489, src/client/CodexSidebar.tsx:521 |
| `dcu-codex-sidebar-initialized` | 21 | 2 | src/client/CodexSidebar.tsx:145, src/client/CodexSidebar.tsx:273, src/client/CodexSidebar.tsx:274 |
| `dcu-tool-menu` | 21 | 2 | src/client/zcode-theme.ts:385, src/client/zcode-theme.ts:386, src/client/zcode-theme.ts:387 |
| `dcu-sidebar-motion` | 14 | 7 | src/client/CodexSidebar.tsx:145, src/client/CodexSidebar.tsx:341, src/client/CodexSidebar.tsx:341 |
| `dcu-title-folder` | 9 | 2 | src/client/conversation-header.ts:57, src/client/conversation-header.ts:58, src/client/conversation-header.ts:60 |
| `dcu-scrollbar-autohide` | 8 | 2 | src/client/zcode-theme.ts:463, src/client/zcode-theme.ts:464, src/client/zcode-theme.ts:465 |
| `dcu-title-more` | 8 | 1 | src/client/conversation-header.ts:57, src/client/conversation-header.ts:59, src/client/conversation-header.ts:60 |
| `dcu-motion` | 7 | 2 | src/client/CodexSidebar.tsx:322, src/client/CodexSidebar.tsx:328, src/client/CodexSidebar.tsx:330 |
| `dcu-sidebar-column` | 7 | 2 | src/client/CodexSidebar.tsx:125, src/client/CodexSidebar.tsx:125, src/client/CodexSidebar.tsx:339 |
| `dcu-settings-isolated` | 6 | 2 | src/client/CodexSettingsPage.tsx:160, src/client/CodexSettingsPage.tsx:162, src/client/CodexSettingsPage.tsx:209 |
| `dcu-bubble-state` | 5 | 2 | src/client/conversation-layout.ts:227, src/client/conversation-layout.ts:246, src/client/conversation-layout.ts:247 |
| `dcu-center-column` | 5 | 2 | src/client/CodexSidebar.tsx:322, src/client/CodexSidebar.tsx:340, src/client/CodexSidebar.tsx:341 |
| `dcu-tool-filtered` | 5 | 1 | src/client/composer-tool-menus.ts:43, src/client/composer-tool-menus.ts:102, src/client/composer-tool-menus.ts:110 |
| `dcu-rail-sync` | 4 | 2 | src/client/TurnNavigator.tsx:28, src/client/TurnNavigator.tsx:29, src/client/TurnNavigator.tsx:244 |
| `dcu-settings-page` | 4 | 4 | src/client/skin-envelope.ts:44, src/client/CodexSettingsPage.tsx:228, src/client/settings-navigation.ts:69 |
| `dcu-width-handle` | 4 | 1 | src/client/composer-width.ts:20, src/client/composer-width.ts:20, src/client/composer-width.ts:20 |
| `dcu-bubble-overflow` | 3 | 2 | src/client/conversation-layout.ts:223, src/client/conversation-layout.ts:227, src/client/user-bubble-collapse.ts:27 |
| `dcu-classic-scrollbar` | 3 | 3 | src/client/new-conversation-style.ts:9, src/client/conversation-layout.ts:70, src/client/classic-scrollbar.ts:36 |
| `dcu-scrollbar-active` | 3 | 2 | src/client/zcode-theme.ts:464, src/client/zcode-theme.ts:465, src/client/scrollbar-autohide.ts:25 |
| `dcu-scrollbar-dragging` | 3 | 2 | src/client/zcode-theme.ts:468, src/client/zcode-theme.ts:469, src/client/scrollbar-autohide.ts:27 |
| `dcu-scrollbar-hover` | 3 | 2 | src/client/zcode-theme.ts:466, src/client/zcode-theme.ts:467, src/client/scrollbar-autohide.ts:26 |
| `dcu-settings-owner` | 3 | 2 | src/client/CodexSettingsPage.tsx:222, src/client/settings-navigation.ts:40, src/client/settings-navigation.ts:62 |
| `dcu-settings-trigger` | 3 | 2 | src/client/CodexSettingsPage.tsx:223, src/client/settings-navigation.ts:36, src/client/settings-navigation.ts:69 |
| `dcu-tab-slider` | 3 | 1 | src/client/conversation-header.ts:46, src/client/conversation-header.ts:195, src/client/conversation-header.ts:321 |
| `dcu-tool-filter` | 3 | 1 | src/client/composer-tool-menus.ts:34, src/client/composer-tool-menus.ts:41, src/client/composer-tool-menus.ts:89 |
| `dcu-user-source` | 3 | 2 | src/client/conversation-header.ts:234, src/client/conversation-bubbles.ts:10, src/client/conversation-bubbles.ts:14 |
| `dcu-cm-compact` | 2 | 2 | src/client/CodexSidebar.tsx:207, src/client/cost-meter-chip.ts:20 |
| `dcu-expandable-user-bubble` | 2 | 1 | src/client/conversation-bubbles.ts:10, src/client/conversation-bubbles.ts:15 |
| `dcu-nav-icon` | 2 | 1 | src/client/settings-nav-icons.ts:67, src/client/settings-nav-icons.ts:68 |
| `dcu-official-turn-empty` | 2 | 2 | src/client/CodexSidebar.tsx:498, src/client/official-turn-navigator.ts:9 |
| `dcu-official-turn-navigator-supported` | 2 | 2 | src/client/CodexSidebar.tsx:489, src/client/official-turn-navigator.ts:7 |
| `dcu-rail-unloaded` | 2 | 1 | src/client/turn-rail-zcode.ts:140, src/client/turn-rail-zcode.ts:143 |
| `dcu-session` | 2 | 2 | src/client/CodexWorkspaceBrowser.tsx:969, src/client/session-tree.tsx:206 |
| `dcu-settings-about-last` | 2 | 1 | src/client/settings-nav-icons.ts:55, src/client/settings-nav-icons.ts:56 |
| `dcu-tool-empty` | 2 | 1 | src/client/composer-tool-menus.ts:42, src/client/composer-tool-menus.ts:91 |
| `dcu-turn-rail-stale` | 2 | 2 | src/client/CodexSidebar.tsx:504, src/client/turn-rail-dedupe.ts:17 |
| `dcu-user-card` | 2 | 2 | src/client/conversation-header.ts:234, src/client/conversation-bubbles.ts:9 |
| `dcu-group-member` | 1 | 1 | src/client/CodexWorkspaceBrowser.tsx:1013 |
| `dcu-official-turn-mark` | 1 | 1 | src/client/official-turn-navigator.ts:5 |
| `dcu-official-turn-tooltip` | 1 | 1 | src/client/official-turn-navigator.ts:6 |
| `dcu-settings-item` | 1 | 1 | src/client/CodexSettingsPage.tsx:263 |
| `dcu-turn-rail-primary` | 1 | 1 | src/client/turn-rail-dedupe.ts:16 |
| `dcu-ungrouped-member` | 1 | 1 | src/client/CodexWorkspaceBrowser.tsx:1036 |
| `dcu-viskip` | 1 | 1 | src/client/virtual-skip.ts:199 |

