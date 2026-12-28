# geometry-r2：ZCode 4.2.1 几何（间距/圆角/阴影）与插件 src/client 对齐审计

> 持续开采第 2 轮（surface = `geometry`）· 4.2.1 重定版（2026-12-28）。

## 0. 结论先行

4.2.1 与 4.1.2 的几何令牌逐项相等：`--spacing:.25rem`，7 档 `--radius-*` 全部同值，`--shadow-sm/md/lg` 同值，`--conversation-inset:16px`（`@min-[800px]/conversation` 下 48px）同值。
唯一量级变化是 `calc(var(--spacing) * N)` 的出现次数（922→925）与 `var(--spacing)` 引用（933→936），由 Tailwind 工具类增删（4.2.1 主样式表 4789 条规则 vs 4.1.2 4777 条；0 条规则改值）带来，不改变任何 token 值。

## 1. 取证口径

| 项 | 值 |
|---|---|
| 采集批次 | `design-language/harvest/4.2.1-e2b3ef59-full` |
| asar SHA-256 | `e2b3ef59732d81ff0f2d0e232e8edf37ce21cdd55c0331499896ce184542fd34` |
| 主样式表 / 沙箱 | `out/renderer/assets/styles-BkfqZoBi.css` / `out/plugin-sandbox/visualize.css` |
| 宿主 JS / HTML | `out/renderer/assets/styles-7PG7NJkP.js` / `out/renderer/index.html` |

## 2. catalog 几何信号全量统计（4.2.1）

| 信号 | 不同值 | 出现次数 | 4.1.2 同口径 |
|---|---:|---:|---:|
| `radii` | 65 | 326 | 65 / 326 |
| `shadows` | 82 | 175 | 82 / 174 |
| `spacing` | 651 | 3,439 | 649 / 3,435 |

catalog 的 spacing 含第三方高亮主题（`1em`×690 等），与 ZCode 界面无关。

## 3. 主样式表：几何令牌权威定义

| 令牌 | 声明值 | 16px 根字号换算 | 消费/说明 |
|---|---|---:|---|
| `--spacing` | .25rem | 4px | var-ref 936（4.1.2 为 933）；`calc(var(--spacing) * N)` 925 次 / 69 种 N |
| `--radius-xs` | .125rem | 2px | var-ref 2 |
| `--radius-sm` | .25rem | 4px | var-ref 6 |
| `--radius-md` | .375rem | 6px | var-ref 20 |
| `--radius-lg` | .5rem | 8px | var-ref 4 |
| `--radius-xl` | .75rem | 12px | var-ref 18 |
| `--radius-2xl` | 1rem | 16px | var-ref 10 |
| `--radius-3xl` | 1.5rem | 24px | var-ref 1 |
| `--radius-full` | （Tailwind rounded-full → 3.40282e38px 哨兵） | — | 主 CSS 7 次 `3.40282e38px`；`visualize.css` 里 `--radius-full:9999px` |
| `--shadow-sm` | `0 1px 3px 0 #0000001a, 0 1px 2px -1px #0000001a` | alpha≈10.2% | 声明存在，`var()` 引用 0（走 `.shadow-sm` 类） |
| `--shadow-md` | `0 4px 6px -1px #0000001a, 0 2px 4px -2px #0000001a` | alpha≈10.2% | 同上 |
| `--shadow-lg` | `0 10px 15px -3px #0000001a, 0 4px 6px -4px #0000001a` | alpha≈10.2% | 同上 |
| `--shadow-composer-soft` | `0 0 #0000`（默认）/ `.theme-zai-light` 覆盖 | — | var-ref 1 |
| `--shadow-status-panel` | `0 4px 20px #00000014` | alpha≈7.8% | var-ref 1 |
| `--shadow-2xl`（Tailwind `.shadow-2xl` 工具类） | `--tw-shadow:0 25px 50px -12px var(--tw-shadow-color,#00000040)` | alpha≈25.1% | 与 4.1.2 相同（字面量同值） |
| `--conversation-inset` | `16px`；`@min-[800px]/conversation` 下 48px | — | 与 4.1.2 相同 |

运行时变量：`--workspace-panel-radius`（host JS 动态写入）；`--live` 值由 `styles-7PG7NJkP.js` 的
`function P7({isMacDesktop:e,isWindowsDesktop:t,macOSMajorVersion:n}){return t?6:e?(n??0)>=26?12:6:12}`
（4.1.2 的 `M7()` 同表达式，函数名变）：Windows 6px、macOS≥26 12px、其它 macOS 6px、非桌面 12px。

## 4. 主样式表：实际几何声明分布

postcss 解析 4.2.1 主样式表：`border-radius` 78、`box-shadow` 82、`padding` 58、`margin` 19、`gap` 52；
与 4.1.2 逐项相等（78/81→82 的 box-shadow 差 1 条为新增工具类 `shadow-[0_0_0_3px_var(--color-card)]`，值不是新档）。

### 4.1 与 4.1.2 的计数对账

| 属性 | 4.1.2 | 4.2.1 | 差异原因 |
|---|---:|---:|---|
| border-radius | 78 | 78 | 一致 |
| box-shadow | 81 | 82 | +1 工具类（4.2.1 新增 `.shadow-[0_0_0_3px_var(--color-card)]`） |
| padding | 58 | 58 | 一致 |
| margin | 19 | 19 | 一致 |
| gap | 52 | 52 | 一致 |

### 4.2 间距乘数

4.2.1：`calc(var(--spacing) * N)` 共 **925 次**、**69 种 N**（4.1.2 为 922 / 69）。
高频 N：0×108、3×68、2×63、4×60、1×53、6×48、1.5×39、5×38、2.5×33、7×31、.5×29、8×27、10×25。
注意 N 含负值（`-1`×20、`-2`×15 等）与大数（`3000`/`3001` 各 1，动画声明），不应当作间距档位。

## 5. 宿主 JS / HTML 里的几何证据

### 5.1 启动徽标（与插件逐值对齐）

`out/renderer/index.html` 的 `.startup-logo-shell`：`width:96px;height:96px;border-radius:24px`，
`box-shadow:0 20px 25px -5px rgb(0 0 0 / 0.2), 0 8px 10px -6px rgb(0 0 0 / 0.2)`，`transform:scale(0.72)`，
`animation:startup-logo-pop 0.72s cubic-bezier(0.22,1,0.36,1)`（与 4.1.2 的 html 逐字节相等：内联 `<style>` 2,127 字节完全一致）。

### 5.2 v4 用户气泡：静态规则与 4.1.2 相同

主 CSS 三条规则（同 4.1.2）：
`@supports (corner-shape:squircle){[data-v4-user-input-bubble]{corner-shape:squircle;border-radius:24px}}`；
`[data-v4-user-input-bubble]{background-color:var(--color-user-message-bubble);border-width:0;border-top-right-radius:12px}`；
`@supports (corner-shape:squircle){[data-v4-user-input-bubble]{border-top-right-radius:24px}}`。
JS 端 JSX 类 `rounded-xl rounded-tr-xs ...` 同样在（4.2.1 的 `styles-7PG7NJkP.js` 中 `rounded-tr-xs` 2 次，与 4.1.2 相同）。

### 5.3 工作区面板圆角：与 4.1.2 相同

宿主 `--workspace-panel-radius` 由 JS 动态写入：`t?6:e?(n??0)>=26?12:6:12`（4.2.1 `P7()`，4.1.2 `M7()`）。

## 6. 插件 src/client 当前实现

沿用 4.1.2 结论：`zcode-theme.ts` 的 `--dcu-space-1/2/3/4/6` = 4/8/12/16/24px；
`zcode-tokens.ts` 的 `--dsw-radius-*` 对齐 7 档（xs..3xl）+ full 语义。

### 6.3 圆角与阴影

4.2.1 与 4.1.2 同值，`plugin-config-layout` 等已有断言无需改值。

## 7. 差异裁决与可执行建议

无新增（0 角色值变化）。4.1.2 的 D1–D5 结论继续有效。

## 8. 未查证清单

- 未做 4.2.1 的活体几何量测（本轮只做静态；活体采集另见 `zcode-lab/live-2026-12-28`）。

## 9. 复跑命令（否定性断言均附）

```bash
node -e 'const s=require("fs").readFileSync("out/renderer/assets/styles-BkfqZoBi.css","utf8"); console.log("spacing refs", (s.match(/var\(--spacing\)/g)||[]).length, "calcs", (s.match(/calc\(var\(--spacing\)\s*\*\s*-?[\d.]+\)/g)||[]).length)'
node -e 'const s=require("fs").readFileSync("out/renderer/assets/styles-BkfqZoBi.css","utf8"); console.log("radius-full sentinel", (s.match(/3\.40282e38px/g)||[]).length)'
```
