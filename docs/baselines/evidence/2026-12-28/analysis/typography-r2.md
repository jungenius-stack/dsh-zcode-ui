# typography-r2：ZCode 4.2.1 排印规格与插件 src/client 对齐审计

> 持续开采第 2 轮（surface = `typography`）· 4.2.1 重定版（2026-12-28）。

## 0. 取证口径与复现命令

| 项 | 值 |
|---|---|
| 采集批次 | `design-language/harvest/4.2.1-e2b3ef59-full` |
| asar SHA-256 | `e2b3ef59732d81ff0f2d0e232e8edf37ce21cdd55c0331499896ce184542fd34` |
| 主样式表 | `out/renderer/assets/styles-BkfqZoBi.css` |
| 宿主 JS | `out/renderer/assets/styles-7PG7NJkP.js` |

```bash
node -e 'const s=require("fs").readFileSync("out/renderer/assets/styles-BkfqZoBi.css","utf8"); for (const p of ["--ui-font-size:","--font-weight-normal:","--tracking-tight:","--leading-normal:"]) console.log(p, s.includes(p))'
```

## 1. 规模与污染分布

| 指标 | 4.2.1 | 4.1.2 同口径 |
|---|---:|---:|
| `font-family` 声明 | 58 | 58 |
| `font-size` 声明 | 214 | 214 |
| `line-height` 声明 | 75 | 75 |
| `font-weight` 声明 | 64 | 64 |
| `letter-spacing` 声明 | 17 | 17 |
| `@font-face` | 24 | 24（20 KaTeX + 4 ZCode Han） |

排印声明全量内容逐一相等（两版 `styles-*.css` 解析比 0 差异）。

## 2. ZCode 4.2.1 排印规格（全部取值）

### 2.1 字体栈与 @font-face

主样式表共 24 个 `@font-face`（20 个 KaTeX 族 + 4 个 `ZCode Han JP/SC`）。关键令牌：

| 令牌 | 值 |
|---|---|
| `--font-sans` | `ui-sans-serif, system-ui, sans-serif, "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol", "Noto Color Emoji"` |
| `--font-mono` | `ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", "Microsoft YaHei UI", "Microsoft YaHei", "PingFang SC", "Noto Sans CJK SC", monospace` |

`ZCode Han JP/SC` 4 条 `@font-face` 无打包字体，`src` 全部 `local()`（Hiragino）。

### 2.2 字号刻度：界面七档 + 设置页两档

`--ui-font-size: 14px`；JS 的 `qf()` 夹到 `[12,20]` 并写入 `--ui-font-size`（4.2.1 的 `styles-7PG7NJkP.js` 里 `Math.min(20,Math.max(12,Math.round(e)))` 3 处，`--ui-font-size` 2 处写入，与 4.1.2 完全同值）。

| 令牌 | 定义式 | 14px 基准 | 12px 档 | 20px 档 |
|---|---|---:|---:|---:|
| `--text-ui-2xs` | `calc(var(--ui-font-size) - 5px)` | 9px | 7px | 15px |
| `--text-ui-xs` | `calc(var(--ui-font-size) - 4px)` | 10px | 8px | 16px |
| `--text-ui-sm` | `calc(var(--ui-font-size) - 2px)` | 12px | 10px | 18px |
| `--text-ui-caption` | `calc(var(--ui-font-size) - 1px)` | 13px | 11px | 19px |
| `--text-ui-base` | `var(--ui-font-size)` | 14px | 12px | 20px |
| `--text-ui-lg` | `calc(var(--ui-font-size) + 2px)` | 16px | 14px | 22px |
| `--text-ui-xl` | `calc(var(--ui-font-size) + 4px)` | 18px | 16px | 24px |
| `--text-ui-settings-title` | `calc(var(--ui-font-size) + 10px)` | 24px | 22px | 30px |
| `--text-ui-settings-title-lg` | `calc(var(--ui-font-size) + 16px)` | 30px | 28px | 36px |

两档设置页标题行高分别为 `calc(4 / 3)`（14px 基准 32px）与 `1.2`（36px），
定义在 `--text-ui-settings-title--line-height` / `--text-ui-settings-title-lg--line-height`（与 4.1.2 相同）。

### 2.3 字重、行高、字距

| 令牌 | 值 | 14px 下等价 |
|---|---|---|
| `--font-weight-normal` | `400` | — |
| `--font-weight-medium` | `500` | — |
| `--font-weight-semibold` | `600` | — |
| `--font-weight-bold` | `700` | — |
| `--tracking-tight` | `-.025em` | -0.35px |
| `--tracking-normal` | `0em` | 0.00px |
| `--tracking-wide` | `.025em` | 0.35px |
| `--leading-tight` | `1.25` | — |
| `--leading-snug` | `1.375` | — |
| `--leading-normal` | `1.5` | — |
| `--leading-relaxed` | `1.625` | — |

`.prose` 默认 `line-height:1.75`（14px 下 24.5px）——与 4.1.2 相同。全部值与 4.1.2 逐项相等（0 变化）。

## 3. JS 消费点证据

`styles-7PG7NJkP.js` 中 `text-ui-*` 类名字面出现次数（子串计数，4.1.2 为括号值）：
`text-ui-base` 1304（1304）、`text-ui-sm` 699（678）、`text-ui-xs` 311（309）、`text-ui-lg` 70（69）、`text-ui-caption` 32（32）、`text-ui-xl` 24（23）、`text-ui-settings-title` 4（4）、`text-ui-settings-title-lg` 2（2）、`text-ui-2xs` 1（1）。
差异是代码打包引入的复合类名计数变化，不是规格变化。

## 4. 插件 src/client 当前实现

沿用 4.1.2 审计结论：插件 `zcode-tokens.ts` 消费 `--dsw-font-size-settings-title` / `-lg` 等。

## 5. 与插件 src/client 的可核对差异（逐项裁决）

### 5.1 证据强度说明

4.2.1 与 4.1.2 排印角色逐项相等（字体栈 / 9 档字号 / 4 字重 / 3 字距 / 4 行高 / prose 24.5px），
既有裁决（`settingsTitle` 24/32/600/-0.6 与 30/36/600/-0.75 等）结论不变。

## 6. 可执行对齐建议

无新增；4.1.2 的 typography 对齐（settingsTitle / settingsTitleLg / uiFontSizeBase）继续有效。

## 7. 未查证清单（含复跑命令）

- 未做 4.2.1 的窄屏活体验证（settingsTitle 24px 档）。
- `ZCode Han` 字体落盘行为未查证（与 4.1.2 同）。

## 附录 A：catalog fontFamilies 全量

4.2.1 catalog：fontFamilies 61 值 / 341 次；fontSizes 287 / 927；lineHeights 74 / 220；fontWeights 39 / 1,304（与 4.1.2 逐项相等）。
