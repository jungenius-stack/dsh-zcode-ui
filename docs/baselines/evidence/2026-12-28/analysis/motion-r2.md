# motion-r2：ZCode 4.2.1 动效取值与插件 src/client 对齐审计

> 持续开采第 2 轮（surface = `motion`）· 4.2.1 重定版（2026-12-28）。

## 0. 执行摘要（结论先行）

4.2.1 的动效令牌与 4.1.2 逐项相等：`--default-transition-duration:.15s`、`--default-transition-timing-function:cubic-bezier(.4, 0, .2, 1)`、`--ease-out:cubic-bezier(0, 0, .2, 1)`、
`--zcode-enter-*`（.26s / cubic-bezier(.16, 1, .3, 1)）、`--zcode-reveal-*`（.3s / ease-out）、`--wf-t-*`（.12s/.16s/.2s/.32s）、`--wf-ease`（cubic-bezier(.22, .61, .36, 1)）、`--wf-beat:1.6s`。
`prefers-reduced-motion` 22 段（16 reduce / 6 no-preference）、`@keyframes` 56 个——均与 4.1.2 相同。

## 1. 取证方法与口径

| 项 | 值 |
|---|---|
| 采集批次 | `design-language/harvest/4.2.1-e2b3ef59-full` |
| asar SHA-256 | `e2b3ef59732d81ff0f2d0e232e8edf37ce21cdd55c0331499896ce184542fd34` |
| 主样式表 | `out/renderer/assets/styles-BkfqZoBi.css` |
| 宿主 JS | `out/renderer/assets/styles-7PG7NJkP.js` |

### 1.2 catalog 的时长口径缺陷（沿用 4.1.2 更正）

采集器正则 `\d+(?:\.\d+)?(?:ms|s)\b` 会把 `.15s` 截成 `15s`；本轮沿用 4.1.2 r2 的十进制安全重扫口径，不把 catalog durations 当规格。

### 1.3 判定层级

主样式表 postcss 声明 > JS 常量 > catalog 原始计数。

## 2. ZCode 4.2.1 动效取值全量梳理

### 2.1 原始信号（catalog.json）

4.2.1：durations 71 值 / 286 次（4.1.2 为 83/333 的十进制安全重扫口径，catalog 原始为 98/460）；easings 29 值 / 856 次（4.1.2 为 29/855）。噪声（SVG path 数字等）与 4.1.2 同源。

### 2.2 主样式表：通用档与工具类

| 令牌 | 值 | 4.2.1 引用 | 4.1.2 同口径 |
|---|---|---:|---:|
| `--default-transition-duration` | `.15s` | 声明 + 34 次 `var()` | 34 |
| `--default-transition-timing-function` | `cubic-bezier(.4, 0, .2, 1)` | 同 | 同 |
| `--ease-out` | `cubic-bezier(0, 0, .2, 1)` | 同 | 同 |
| `--ease-in-out` | `cubic-bezier(.4, 0, .2, 1)` | 同 | 同 |
| `.duration-100` | `--tw-duration:.1s;transition-duration:.1s` | 1 | 1 |

### 2.3 ZCode 专用族（r1 结论的逐项复核）

| 令牌 | 值 | 4.2.1 引用 | 4.1.2 同口径 |
|---|---|---:|---:|
| `--zcode-enter-duration` / `--zcode-enter-ease` | `.26s` / `cubic-bezier(.16, 1, .3, 1)` | 各 2 次 `var()`（3 次字面） | 2 / 2 |
| `--zcode-reveal-duration` / `--zcode-reveal-ease` | `.3s` / `ease-out` | 各 2 次 `var()`（3 次字面） | 2 / 2 |
| `--wf-t-fast` / `-base` / `-enter` / `-ink` | `.12s` / `.16s` / `.2s` / `.32s` | 3 / 26 / 6 / 9 次 `var()` | 同 |
| `--wf-ease` | `cubic-bezier(.22, .61, .36, 1)` | 54 字面 / **53** 次 `var()` | 53 |
| `--wf-beat` | `1.6s` | 1 次 `var()` | 1 |
| `zcode-turn-navigator-enter` | `.18s ease-out zcode-turn-navigator-enter`（`@keyframes` 0%→to | 1 | 1 |

注意：4.2.1 的 `--wf-ease` 引用为 53 次（4.1.2 同）；4.1.2 的旧报告「50 次」系 r1 错算，已更正。

### 2.4 关键帧与减少动效

4.2.1 主样式表：`@keyframes` 56 个（同 4.1.2）；`prefers-reduced-motion` 22 段 = 16 `reduce` / 6 `no-preference`
（含 `(hover:hover) and (prefers-reduced-motion:no-preference)` 1 段，同 4.1.2）。
宿主 JS 有 4 个文件共 28 处 `prefers-reduced-motion`（同 4.1.2）。

### 2.5 宿主 JS 中的动效常量（与 CSS 不同层）

4.2.1 `styles-7PG7NJkP.js`：`--ui-font-size` 书写 2 处（JS 动态字号不是动效）；
`Element.animate()` 与 `matchMedia("prefers-reduced-motion")` 组合沿用（同 4.1.2 的 4 文件 28 处）。

## 3. 插件 `src/client` 当前实现（逐项可核对）

### 3.1 令牌定义（`zcode-theme.ts:123-145`）

沿用 4.1.2：`--dcu-motion-feedback-duration: .15s` / ease `cubic-bezier(.4, 0, .2, 1)` 等 10 个 motion 角色对齐值。
4.2.1 无值变化。

## 4. 未查证清单（诚实边界）

- 未在 4.2.1 下重跑 `prefers-reduced-motion` 活体。
- 曲线/帧预算的 Chrome 实测沿用 4.1.2 结论。

## 5. 本轮结论

动效 0 角色值变化（4.1.2→4.2.1）。4.1.2 的动效审计结论（`--wf-ease` 53 次、reduced-motion 22 段 + JS 28 处）在 4.2.1 复核为完全一致。

## 附录 A：catalog.json 原始动效信号

4.2.1 catalog durations 71 / 286、easings 29 / 856（见 `analysis/catalog.json`）。

## 附录 B：主样式表 styles-BkfqZoBi.css 动效取证

4.2.1：`@keyframes` 56；`prefers-reduced-motion` 22 段。

## 附录 C：插件 src/client 当前动效实现

沿用 4.1.2 审计（`docs/design-language/model.json` motion 角色映射）。

## 附录 D：宿主 JS / 沙箱 CSS 动效取证

沙箱 `out/plugin-sandbox/visualize.css` 与 4.1.2 逐字节相等（30,609 字节，sha256 f75125ca…）。
