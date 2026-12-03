# typography-r2：ZCode 4.1.2 字体排印全量开采与插件 src/client 对齐审计

> 持续开采第 15 轮（surface = `typography`，round 2）。执行时间：2026-12-02 04:36 UTC+08:00。
> 只读采集目录与插件源码；未连接 9224/9223，未启动或重启 ZCode，未改 `src/`、`tests/`、`docs/`。

## 0. 取证口径与复现命令

| 项 | 值 |
|---|---|
| 批次 | `design-language/harvest/4.1.2-272b576b-full`，manifest.mtime `2026-11-30T13:17:10.000Z` |
| asar | `272b576b6ae86aec7a2e3cb9cef55ebc9f629e8f62a24b6d00334cf2c5e7e627`，387,827,873 B |
| catalog | `analysis/catalog.json`，processedAt `2026-12-01T17:05:23.318Z`，扫描 3,311 文件 |
| 主样式表 | `out/renderer/assets/styles-BBAJDbtu.css`（单行压缩，postcss 8.5.9 解析） |
| 其他 CSS | `out/plugin-sandbox/visualize.css`、`out/renderer/assets/pdf-viewer-Dgb4oCkS.css` |
| 对照插件 | `src/client` 下 99 个非 `*.bak-*` 的 `.ts/.tsx` 文件 |

在批次目录可复跑的命令（中间产物只写 `/tmp`，不写采集目录）：

```bash
NODE_PATH=./node_modules node <<'JS' > /tmp/typography_r2_css.json
const fs=require('fs'),postcss=require('postcss');
const files=['out/renderer/assets/styles-BBAJDbtu.css','out/plugin-sandbox/visualize.css','out/renderer/assets/pdf-viewer-Dgb4oCkS.css'];
const TYPO=new Set(['font-family','font-size','line-height','font-weight','letter-spacing','font-style','font-variant','text-transform','font-feature-settings','font-optical-sizing','font-synthesis','font-kerning','-webkit-font-smoothing','-moz-osx-font-smoothing','text-rendering','font-size-adjust','font-stretch']);
const out=[],faces=[];
for(const f of files){const root=postcss.parse(fs.readFileSync(f,'utf8'),{from:f});
root.walkDecls(d=>{const p=d.prop.toLowerCase();if(TYPO.has(p)||(/^--/.test(p)&&/(font|text-ui|leading|tracking|scale|weight|line-height)/i.test(p))){
let sel=d.parent&&d.parent.type==='rule'?d.parent.selector:'';
out.push({file:f,prop:p,value:d.value,selector:sel,line:d.source.start.line,column:d.source.start.column});}});
root.walkAtRules('font-face',a=>{const o={file:f,params:a.params,line:a.source.start.line,decls:{}};a.walkDecls(d=>o.decls[d.prop]=d.value);faces.push(o);});}
}console.log(JSON.stringify({decls:out,faces}));
JS
python3 - <<'PY'
import json
c=json.load(open("analysis/catalog.json"))["signals"]
for k in ["fontFamilies","fontSizes","lineHeights","fontWeights"]:
 print(k,c[k]["distinct"],c[k]["occurrences"],len(c[k]["values"]))
PY
```

**证据层级**：

1. **【已验证·静态】** 本批 asar 解包文件可复跑：`catalog.json` 是全批字面量统计（每个值的 `sources` 最多 3 条，**`count` 是全批总数，不能按 sources 拆分**）；主样式表 postcss 解析给出声明值 + 选择器 + 字符列；`src/client` 逐行扫描给出 file:line。
2. **【已验证·历史活体】** `design-language/03n-typography.md`（2026-10-28 CDP 9224 + asar 双源）记录的 24.5px / 0.35px 等实测值；本轮未连调试端口，不能宣称本批静态文件复现了这些值。
3. **【推断】** 由静态规则计算得到的像素值（如 `calc(4/3)×24px = 32px`）；不是浏览器渲染结果。
4. **【未查证】** 运行时字体是否真的命中、字号设置联动是否生效、非 ja/ko 语言下的 CJK 回退实际字体——本批无渲染证据。

三类数据不可混用：catalog 含大量 `node_modules`（KaTeX / pdfjs / playwright / highlight.js）第三方字体与字号；主样式表才是 ZCode 自身排版规格；`src/client` 是本仓实现。

## 1. 规模与污染分布

### 1.1 catalog 四组排印信号

| 信号键 | distinct | occurrences | `values` 条数 | 带 `out/` 来源的值 | 这组值出现次数之和 | 来源根分布（值×路径条数） |
|---|---:|---:|---:|---:|---:|---|
| `fontFamilies` | 61 | 341 | 61 | 21 | 66 | node_modules 89, out 25 |
| `fontSizes` | 287 | 927 | 287 | 143 | 253 | node_modules 364, out 147 |
| `lineHeights` | 74 | 220 | 74 | 55 | 89 | out 56, node_modules 48 |
| `fontWeights` | 39 | 1,304 | 39 | 27 | 66 | node_modules 32, out 30 |

结论：`fontSizes` 287 个不同值里只有 143 个能在 `out/` 找到来源；`fontWeights` 的 1,304 次出现主要由 node_modules 的 `700`/`bold` 贡献（524 + 508 次）。直接拿 catalog 高频值当 ZCode 规格会系统性高估粗体与 KaTeX 字体。

### 1.2 主样式表声明数（本轮 postcss 口径）

| 属性 | 不同值 | 声明数 | 高频值（次数） |
|---|---:|---:|---|
| `font-family` | 19 | 58 | `KaTeX_Main` (8), `KaTeX_SansSerif` (7), `KaTeX_Fraktur` (4), `KaTeX_Math` (4), `KaTeX_Size1` (4) |
| `font-size` | 131 | 214 | `var(--text-ui-base)` (14), `1em` (12), `.875em` (7), `.857143em` (6), `var(--text-ui-lg)` (5) |
| `line-height` | 44 | 75 | `var(--leading-relaxed)` (7), `1.5` (5), `1.2` (4), `calc(var(--spacing) * 5)` (4), `1.6` (3) |
| `font-weight` | 13 | 64 | `400` (19), `700` (16), `600` (7), `500` (6), `var(--font-weight-medium)` (3) |
| `letter-spacing` | 15 | 17 | `inherit` (2), `var(--tracking-tight)` (2), `-.005em` (1), `-.08px` (1), `-.12px` (1) |
| `font-style` | 2 | 29 | `normal` (17), `italic` (12) |
| `text-transform` | 3 | 5 | `lowercase` (2), `uppercase` (2), `capitalize` (1) |
| `font-feature-settings` | 3 | 4 | `inherit` (2), `var(--default-font-feature-settings,normal)` (1), `var(--default-mono-font-feature-settings,normal)` (1) |
| `-webkit-font-smoothing` | 1 | 1 | `antialiased` (1) |
| `text-rendering` | 1 | 1 | `auto` (1) |

`out/plugin-sandbox/visualize.css` 另有 font-family 4 / font-size 12 / line-height 10 / font-weight 11 次声明，`pdf-viewer-Dgb4oCkS.css` 仅 1 次 `line-height`。二者属于沙箱图表与 PDF 查看器，不参与 ZCode 主界面排版裁决。

**与 r1 的计数差异**：`typography-r1.md` 记 font-family 19/62、font-size 132/215、line-height 52/84、font-weight 14/73；本轮同一文件用 postcss 得到 19/58、131/214、44/75、13/64，并用纯正则独立复算得到 58/214/75/64/17（与上表一致）。r1 的分母无法由当前文件复现，本轮以可复跑的 postcss 数和附录 E 的逐条明细为准。

### 1.3 插件 src/client 声明数

| 属性 | 声明数 | 不同值 | 主要取值 |
|---|---:|---:|---|
| `font-size` | 97 | 18 | `var(--dsw-font-size-sm)` (31), `var(--dsw-font-size-base)` (26), `var(--dsw-font-size-caption)` (16), `var(--dsw-font-size-base,14px)` (4), `var(--dsw-font-size-sm,12px)` (3) |
| `line-height` | 67 | 20 | `20px` (16), `18px` (11), `21px` (9), `16px` (5), `24.5px` (4) |
| `font-weight` | 49 | 3 | `500` (22), `400` (16), `600` (11) |
| `letter-spacing` | 12 | 7 | `0` (4), `normal` (3), `-.5px` (1), `0.025em` (1), `0.35px` (1) |
| `font-family` | 5 | 2 | `var(--dsw-font-family)` (4), `inherit` (1) |
| `font-style` | 2 | 2 | `italic、font-weight:500，边框色 = 10% 前景。` (1), `italic` (1) |

注：逐行正则会把注释里的示例文本也算作命中（附录 G 中 `letter-spacing: -.5px + padding 归零…` 即注释），正文裁决已人工剔除；原始命中保留在附录以便核对，不静默改数。

## 2. ZCode 4.1.2 排印规格（全部取值）

### 2.1 字体栈与 @font-face

主样式表共 24 个 `@font-face`：20 个 KaTeX 族 + 4 个 `ZCode Han JP/SC`（各 400/700 两档），全部集中在 `out/renderer/assets/styles-BBAJDbtu.css` 第 1 列。

| 定义位置 | 令牌/选择器 | 值 |
|---|---|---|
| @1:6110 | `--font-sans` @ `:root,:host` | `ui-sans-serif, system-ui, sans-serif, "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol", "Noto Color Emoji"` |
| @1:6237 | `--font-mono` @ `:root,:host` | `ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", "Microsoft YaHei UI", "Microsoft YaHei", "PingFang SC", "Noto Sans CJK SC", monospace` |
| @1:13764 | `--default-font-family` @ `:root,:host` | `var(--font-sans)` |
| @1:28636 | `--font-sans` @ `:root:lang(ja) [lang]:not(:lang(ja))` | `ui-sans-serif, system-ui, sans-serif, "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol", "Noto Color Emoji"` |
| @1:28763 | `--default-font-family` @ `:root:lang(ja) [lang]:not(:lang(ja))` | `var(--font-sans)` |
| @1:430645 | `--font-mono` @ `:root:lang(ja)` | `ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", "Hiragino Sans", "Hiragino Kaku Gothic ProN", "Yu Gothic UI", "Meiryo", "Noto Sans CJK JP", "Noto Sans JP", "Microsoft YaHei UI", "PingFang SC", monospace` |
| @1:430916 | `--font-mono` @ `:root:lang(ko)` | `ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans CJK KR", "Noto Sans KR", "Microsoft YaHei UI", "PingFang SC", monospace` |
| @1:431921 | `--font-sans` @ `:root:lang(ja)` | `"ZCode Han JP", "ZCode Han SC", ui-sans-serif, system-ui, sans-serif, "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol", "Noto Color Emoji"` |
| @1:432080 | `--default-font-family` @ `:root:lang(ja)` | `var(--font-sans)` |

`ZCode Han JP` / `ZCode Han SC` 的 4 条 `@font-face` **没有打包字体文件**，`src` 全部是 `local()`：

| 族 | weight | src | unicode-range |
|---|---:|---|---|
| `ZCode Han JP` | 400 | `local(HiraginoSans-W3),local(Hiragino Sans W3)` | `U+2E80-2FDF,U+3000-303F,U+3400-4DBF,U+4E00-9FFF,U+F900-FAFF,U+FF00-FFEF` |
| `ZCode Han JP` | 700 | `local(HiraginoSans-W6),local(Hiragino Sans W6)` | `U+2E80-2FDF,U+3000-303F,U+3400-4DBF,U+4E00-9FFF,U+F900-FAFF,U+FF00-FFEF` |
| `ZCode Han SC` | 400 | `local(HiraginoSansGB-W3),local(Hiragino Sans GB W3)` | `U+2E80-2FDF,U+3000-303F,U+3400-4DBF,U+4E00-9FFF,U+F900-FAFF,U+FF00-FFEF` |
| `ZCode Han SC` | 700 | `local(HiraginoSansGB-W6),local(Hiragino Sans GB W6)` | `U+2E80-2FDF,U+3000-303F,U+3400-4DBF,U+4E00-9FFF,U+F900-FAFF,U+FF00-FFEF` |

宿主 `@font-face` 全量（24 条）见附录 F。可判定事实：`ZCode Han` 是 Hiragino 的本地别名，不是随包字体；真实字体落在哪个 OS/语言下由浏览器决定，**【未查证】**。

### 2.2 字号刻度：界面七档 + 设置页两档

`--ui-font-size: 14px` 定义在 `:root` @1:429666；`styles-CcuRr74i.js` 的 `qf()` 把字号设置夹到 `[12,20]` 并 `document.documentElement.style.setProperty("--ui-font-size", …)`。因此下表 px 是 14px 基准下的派生值，不是常量。

| 令牌 | 定义式 | 14px 基准 | 12px 档 | 20px 档 | 定义位置 | 宿主使用证据 |
|---|---|---:|---:|---:|---|---|
| `--text-ui-2xs` | `calc(var(--ui-font-size) - 5px)` | 9px | 7px | 15px | @1:14326 `:root,:host` | `.text-ui-2xs` @1:157543；JS 中 1 处（坐标轴类） |
| `--text-ui-xs` | `calc(var(--ui-font-size) - 4px)` | 10px | 8px | 16px | @1:14281 `:root,:host` | `.text-ui-xs` @1:157798；JS 中 309 次（含复合类名） |
| `--text-ui-sm` | `calc(var(--ui-font-size) - 2px)` | 12px | 10px | 18px | @1:14236 `:root,:host` | `.text-ui-sm` @1:157718；`.text-ui-sm/5` @1:156601；JS 中 678 次 |
| `--text-ui-caption` | `calc(var(--ui-font-size) - 1px)` | 13px | 11px | 19px | @1:14186 `:root,:host` | `.text-ui-caption` @1:157633；JS 中 32 次 |
| `--text-ui-base` | `var(--ui-font-size)` | 14px | 12px | 20px | @1:14151 `:root,:host` | `.text-ui-base` @1:157586；`.text-ui-base/relaxed` @1:156384；JS 中 1,304 次 |
| `--text-ui-lg` | `calc(var(--ui-font-size) + 2px)` | 16px | 14px | 22px | @1:14106 `:root,:host` | `.text-ui-lg` @1:157678；JS 中 69 次 |
| `--text-ui-xl` | `calc(var(--ui-font-size) + 4px)` | 18px | 16px | 24px | @1:14061 `:root,:host` | `.text-ui-xl` @1:157758；JS 中 23 次 |
| `--text-ui-settings-title` | `calc(var(--ui-font-size) + 10px)` | 24px | 22px | 30px | @1:13847 `:root,:host` | `.text-ui-settings-title` @1:156473；JS 中 4 处 h2 |
| `--text-ui-settings-title-lg` | `calc(var(--ui-font-size) + 16px)` | 30px | 28px | 36px | @1:13955 `:root,:host` | `.lg\:text-ui-settings-title-lg` @1:306036；JS 中同一批 h2 的 lg 档 |

**更正 r1**：`typography-r1.md` §4 写「ZCode 无 24/30px 对应、本仓缺档」。本批静态证据表明 24px/30px 在 ZCode 4.1.2 中确为正式令牌 `--text-ui-settings-title` / `--text-ui-settings-title-lg`；"缺档"只对插件 `src/client` 成立，不是 ZCode 没有。两档行高分别为 `calc(4/3)`（14px 基准下 32px）与 `1.2`（36px），定义在 @1:13905 / @1:14016。

宿主还有一套 Tailwind 文字档 `--text-xs…--text-3xl`（.75rem–1.875rem，见附录 H），以及 `--text-mobile-input-safe:16px` @1:14398；它们不是 `text-ui-*` 界面刻度，不能拿来做皮肤对齐。

### 2.3 字重、行高、字距

| 类别 | 令牌 | 值 | 14px 下等价 | 定义位置 |
|---|---|---|---:|---|
|  | `--font-weight-normal` | `400` | — | @1:12715 |
|  | `--font-weight-medium` | `500` | — | @1:12740 |
|  | `--font-weight-semibold` | `600` | — | @1:12765 |
|  | `--font-weight-bold` | `700` | — | @1:12792 |
|  | `--tracking-tight` | `-.025em` | -0.35px | @1:12815 |
|  | `--tracking-normal` | `0em` | 0.00px | @1:12840 |
|  | `--tracking-wide` | `.025em` | 0.35px | @1:12862 |
|  | `--tracking-widest` | `.1em` | 1.40px | @1:12885 |
|  | `--leading-tight` | `1.25` | — | @1:12908 |
|  | `--leading-snug` | `1.375` | — | @1:12929 |
|  | `--leading-normal` | `1.5` | — | @1:12950 |
|  | `--leading-relaxed` | `1.625` | — | @1:12971 |
|  | `--tracking-wf-label` | `.09em` | 1.26px | @1:14372 |

单次工具类（主样式表各出现 1 次）：字距 `-.005em` / `-.08px` / `-.12px` / `-.18px` / `-.035em` / `.08em` / `.114px`；行高 `1.5` / `1.25` / `1.75` / `17px` / `18px` / `26px` / `34px` / `inherit`。逐条选择器与字符列见附录 E。

行高工具 `.leading-5` = `calc(var(--spacing)*5)` = 20px，`.leading-6` = 24px；`.text-ui-sm/5` = 12px/20px，`.text-ui-base/relaxed` = 14px/22.75px（1.625×14，**推断值**）。`.prose` 默认 `line-height:1.75`，14px 下即 24.5px——这是插件历史实测值的静态对应物。

## 3. JS 消费点证据

`out/renderer/assets/styles-CcuRr74i.js` 中排印类名的字面出现次数（子串计数，含复合类名，故不能当元素数）：

| 类名 | 次数 | 主要文件 |
|---|---:|---|
| `text-ui-base` | 1,384 | 主包 `styles-CcuRr74i.js` 占绝大多数 |
| `text-ui-sm` | 704 | 主包 `styles-CcuRr74i.js` 占绝大多数 |
| `font-medium` | 612 | 主包 `styles-CcuRr74i.js` 占绝大多数 |
| `text-ui-xs` | 322 | 主包 `styles-CcuRr74i.js` 占绝大多数 |
| `font-semibold` | 107 | 主包 `styles-CcuRr74i.js` 占绝大多数 |
| `text-ui-lg` | 80 | 主包 `styles-CcuRr74i.js` 占绝大多数 |
| `text-ui-caption` | 36 | 主包 `styles-CcuRr74i.js` 占绝大多数 |
| `leading-relaxed` | 35 | 主包 `styles-CcuRr74i.js` 占绝大多数 |
| `text-ui-xl` | 27 | 主包 `styles-CcuRr74i.js` 占绝大多数 |
| `text-ui-settings-title` | 14 | 主包 `styles-CcuRr74i.js` 占绝大多数 |
| `ui-font-size` | 14 | 主包 `styles-CcuRr74i.js` 占绝大多数 |
| `tracking-tight` | 13 | 主包 `styles-CcuRr74i.js` 占绝大多数 |
| `tracking-wf-label` | 6 | 主包 `styles-CcuRr74i.js` 占绝大多数 |
| `text-ui-2xs` | 4 | 主包 `styles-CcuRr74i.js` 占绝大多数 |
| `font-bold` | 3 | 主包 `styles-CcuRr74i.js` 占绝大多数 |

字号设置的关键片段（同文件原文）：

```js
Nse=`zcode-ui-font-size-px`;
function qf(e){return typeof e==`number`&&Number.isFinite(e)?Math.min(20,Math.max(12,Math.round(e))):14}
function Jf(e){let t=document.documentElement?.style;t?.setProperty&&t.setProperty(`--ui-font-size`,`${qf(e)}px`)}
```

设置页标题消费点（同文件，4 处同型）：

```jsx
<h2 className={`text-ui-settings-title font-semibold tracking-tight text-foreground lg:text-ui-settings-title-lg`}>…</h2>
```

即：24px 档在窄视口生效，`lg:` 以上切到 30px；字重 600；字距 `tracking-tight` = -.025em，在 24px 下为 -0.6px、30px 下为 -0.75px（**推断**，em 计算）。

## 4. 插件 src/client 当前实现

### 4.1 令牌层

`ZCODE_STRUCTURAL`（`src/client/zcode-tokens.ts:524-590`）经 `zcode-skin.ts:98-110` 同时注入 `:root:root` 与 `:root:root body`。排印相关条目：

| 令牌 | 值 | 行号 | 与宿主对应 |
|---|---|---:|---|
| `--dsw-font-family` | `ui-sans-serif, system-ui, …` | 557-558 | 与宿主 `--font-sans` 基档逐字符相同 |
| `--dsh-font-family-code-default` | `ui-monospace, SFMono-Regular, …` | 552-553 | 与宿主 `--font-mono` 基档逐字符相同 |
| `--dsw-font-size-base` | `14px` | 579 | = `--ui-font-size` 默认值，但不是变量引用 |
| `--dsw-font-size-2xs / xs / sm / caption` | `base-5 / -4 / -2 / -1` | 585,584,583,582 | 四档偏移一致 |
| `--dsw-font-size-lg / xl` | `base+2 / +4` | 581,580 | 两档偏移一致 |
| `--dsw-font-size-title / headline / display` | `base+6 / +8 / +20` | 578-576 | 宿主无同名令牌（本仓自有展示档） |

**缺失项**（在 `src/client` 99 个非备份文件中逐行检索，见 §6 复跑命令）：`--text-ui-settings-title` 两档、`--font-weight-*`、`--leading-*`、`--tracking-*` 的 `--dsw-*` 对应令牌均为零命中；`line-height: var(--dsw-…)` 也为零命中，`line-height: var(--dcu-preview-lh)` 仅 2 处。

### 4.2 消费层

字号 97 次声明全部走 `--dsw-font-size-*` / `--dcu-preview-fs` / `--dsh-content-font-size` / 少量 `em`；字体族 5 次中 4 次 `var(--dsw-font-family)`、1 次 `inherit`。

行高 67 次声明以 px 字面量为主：20px×16、18px×11、21px×9、16px×5、24.5px×4、24px×2、26px×2、1×3、1.625×2，另有 `calc(24.5px + delta)`×2、`calc(21px + delta)`×1、`${ZCODE_LINE_HEIGHT}px`×1（常量 24.5，定义于 `conversation-layout.ts`）。完整 file:line 见附录 G。

字重 49 次仅 500×22、400×16、600×11；字距 12 次为 `0`×4、`normal`×3、`-.5px`、`0.025em`、`0.35px`、`-.2px` 各 1，另 1 条为注释误命中。

## 5. 与插件 src/client 的可核对差异（逐项裁决）

| ID | 项 | ZCode 4.1.2 证据 | 插件证据 | 判定 | 影响 |
|---|---|---|---|---|---|
| D1 | 界面七档字号 | `--text-ui-*` 偏移 -5/-4/-2/-1/0/+2/+4，基准 14px（CSS @1:14061-14326） | `zcode-tokens.ts:579-585` 同偏移 | ✅ 已对齐（14px 基准） | 无 |
| D2 | 字号动态缩放 | `--ui-font-size` 可被 JS 设为 12–20px；九档令牌全部引用它 | `--dsw-font-size-base:14px` 是字面量；`src/client` 无 `--ui-font-size` 读取 | ⚠️ 静态已验证不一致；运行时影响未查证 | 用户调 ZCode 字号后，插件区域九档不跟随；正文局部用 `--dsh-content-font-delta` 只为会话列补偿 |
| D3 | 设置页标题 24/30px | `--text-ui-settings-title` = base+10、`-lg` = base+16；JS 中 4 处 h2 使用 | 令牌表无这两档；设置页标题用 `--dsw-font-size-xl`(18px) | ❌ 缺失（对插件而言）；r1 的「ZCode 没有该档」已被本批推翻 | 设置页标题比宿主小 6px / 12px；字距也不同（见 D7） |
| D4 | 行高模型 | 宿主 `--leading-*` 为无量纲 1.25/1.375/1.5/1.625；`.prose` 1.75；px 工具类仅少数 | 插件以 20/18/21/24.5px 等固定 px 为主，仅 2 次 1.625 | ⚠️ 表达模型不同；21px=14×1.5、24.5px=14×1.75 有换算依据 | 字号缩放时 px 行高不跟随；已用 delta 变量补偿的 3 处例外 |
| D5 | 字体栈 | 基档 `--font-sans` / `--font-mono` 与插件逐字符相同；ja/ko 下另有覆盖 | 只注入基档，无 `:lang()` 覆盖；CJK 名被刻意摘除 | ✅ 基档一致；⚠️ 多语言覆盖缺失 | macOS 上 local() 别名与系统回退大概率等价（推断）；非苹果平台未查证 |
| D6 | 字重 700 | 宿主令牌 `--font-weight-bold:700`；`.font-bold` 在主包出现 3 次 | 49 次字重声明只有 400/500/600，无 700 | ⚠️ 差异小且宿主用量低 | 仅影响极少数需要 700 的宿主锚点；是否真被插件表面消费未查证 |
| D7 | 字距 | 宿主 `--tracking-tight:-.025em`、wide `.025em`、wf-label `.09em`；另有 -0.035em 等单次类 | 设置页标题 -.2px（18px 档）、会话列 0.025em + p 0.35px、侧栏 -.5px、另有 0/normal | ❌ 设置页标题档不等价；✅ 会话列 em 形态与 wide 一致 | 24px 标题宿主应为 -0.6px、30px 为 -0.75px；插件 -.2px 差 0.4/0.55px（推断） |
| D8 | catalog 污染 | `fontFamilies` 89/114 路径条来自 node_modules；`fontSizes` 364/511；`fontWeights` 32/62 | 插件不引用这些第三方族 | ℹ️ 统计口径差异，不是实现差异 | 禁止用 catalog 高频值（KaTeX_Main 32、700 524 次）推导皮肤规格 |
| D9 | r1 计数 | 本轮 postcss + 正则双算主样式表为 58/214/75/64/17 | r1 记为 62/215/84/73/17 | ⚠️ r1 分母不可复现 | 本轮附录以逐条明细替代汇总口径 |
| D10 | 展示档 20/22/34 | 宿主 `text-ui-*` 只到 18px，无 title/headline/display 同名令牌 | 本仓自有三档，注释已声明为「有据例外」 | ℹ️ 有意偏离，不判错 | 不要拿这三档去和 ZCode 标题做「对齐」证据 |

### 5.1 证据强度说明

- D2 的「插件无读取」是源码级零命中，可复跑；但用户改字号后 DSH 是否通过宿主继承间接获得缩放，**【未查证】**（本轮未连调试端口）。
- D4 的 24.5px 在 `design-language/03n-typography.md` 有 2026-10-28 活体记录；在本批 `out/**` 的 css/js 中检索 `24.5px` 为零命中（见 §7 命令），唯一静态桥梁是 `.prose{line-height:1.75}`。两者不矛盾：一个是渲染结果，一个是规则比率。
- D5 的字体栈相等是字符串精确比较；`ZCode Han*` 的 `local(HiraginoSans-W3/W6)` 只在 ja 语言选择器下出现，SC 别名同样映射到 Hiragino Sans GB，平台可用性未查证。

## 6. 可执行对齐建议（本轮不改源码）

| 优先级 | 建议 | 具体落点 | 验证方式 |
|---|---|---|---|
| P0 | 补设置页标题两档令牌 | `src/client/zcode-tokens.ts` 的 `ZCODE_STRUCTURAL` 增 `--dsw-font-size-settings-title: calc(var(--dsw-font-size-base) + 10px)`、`-lg: … + 16px`，并把 `settings-page-styles.ts` 的 18px 标题切换过去 | 断言两档在 14px 基准下解析为 24/30px；对照宿主 @1:13847/@1:13955 |
| P0 | 字号基准改为可继承变量 | 把 `--dsw-font-size-base` 由 `14px` 改为 `var(--ui-font-size, 14px)`；因 `zcode-skin.ts:100-101` 注入两个选择器，两处都要由同一个 TokenMap 生效 | 设置 `documentElement.style.--ui-font-size=20px` 后检查九档是否联动；需先确认 DSH 自有组件不会二次缩放 |
| P1 | 引入行高令牌 | `ZCODE_STRUCTURAL` 增 `--dsw-leading-tight:1.25`、`-snug:1.375`、`-normal:1.5`、`-relaxed:1.625`、`--dsw-leading-settings-title:calc(4/3)`、`-lg:1.2` | 与宿主 @1:12908-12971、@1:13905/@1:14016 逐项比对 |
| P1 | 收敛会话列 px 行高 | `conversation-layout.ts` 的 21px/24.5px 保留为「历史活体常量」但改用可变令牌表达（如 `calc(var(--dsw-leading-normal) * var(--dsw-font-size-base))`），保留现有 delta 补偿 | 与 03n 矩阵 A3-A9、B1-B6 对齐；改前先跑现有布局断言 |
| P2 | 设置页标题字距改 em | `settings-page-styles.ts` 的 `letter-spacing:-.2px` 改为 `var(--dsw-tracking-tight, -.025em)`，并新增该令牌 | 24px/30px 下分别应为 -0.6/-0.75px（推断值，需活体验证） |
| P2 | 补齐多语言字体栈 | 若确认目标平台包含日文/韩文界面，按宿主 `:root:lang(ja)` / `:root:lang(ko)` 增 `:lang()` 覆盖 | 需活体截图；本批无法验证 local() 字体是否命中 |
| P2 | 700 字重令牌 | 增 `--dsw-font-weight-bold:700` 并仅用于确需 700 的锚点 | 先查 `font-bold` 的 3 处宿主实例是否落在插件表面 |

所有建议均为待验证方案，不是已实施改动。按用户约束，本轮未写 `src/`、`tests/`、`docs/`。

## 7. 未查证清单（含复跑命令）

```bash
# 24.5px 在本批 out/ 的 css/js 中是否出现（预期 0 命中）
python3 - <<'PY'
import os
hits=[]
for root,_,fs in os.walk("out"):
 for f in fs:
  p=os.path.join(root,f)
  if f.endswith((".css",".js")) and "24.5px" in open(p,encoding="utf8",errors="replace").read(): hits.append(p)
print(hits)
PY
# src/client 是否有 --ui-font-size 运行时读取 / leading / tracking / 700 字重
grep -R -n -E -- "--ui-font-size|leading-tight|tracking-tight|font-weight:700" src/client || true
```

| 项 | 状态 | 原因 |
|---|---|---|
| 24.5px 活体值在本批静态文件中的对应 | 部分验证 | 本批零命中；仅 `.prose` 1.75 比率可解释，历史活体记录在 03n |
| 字号设置改动后插件九档是否跟随 | 未查证 | 未连 9223/9224；源码无读取不等于运行时无继承 |
| `ZCode Han JP/SC` 在 macOS / Windows / Linux 的实际命中 | 未查证 | 只有 `local()` 声明，无字体文件、无渲染证据 |
| 主包 `font-bold` 3 处是否落在插件覆盖的表面 | 未查证 | 需元素级 DOM 检查 |
| `--dsw-font-size-display/headline/title` 的实际消费视觉 | 未查证 | 静态有 1/1/1 处声明，未做截图 |
| r1 汇总数（62/215/84/73）的来源 | 未查证 | 当前文件用两种独立方法都无法复现 |

## 附录 A：catalog fontFamilies 全量（61 值 / 341 次）

`- N × value — sources`；`N` 为全批出现次数，sources 最多 3 条。

- 32 × `KaTeX_Main` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.css
- 27 × `${e.fontFamily` — out/renderer/assets/blockDiagram-DXYQGD6D-DfoWMb5R.js; out/renderer/assets/chunk-4TB4RGXK-WWnTscoL.js; out/renderer/assets/erDiagram-SMLLAGMA-GDRoo7zy.js
- 23 × `KaTeX_SansSerif` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.css
- 18 × `KaTeX_Size1` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.css
- 16 × `KaTeX_Math` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.css
- 16 × `KaTeX_Fraktur` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.css
- 13 × `KaTeX_Typewriter` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.css
- 13 × `KaTeX_Size2` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.css
- 13 × `KaTeX_Size4` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.css
- 12 × `"KaTeX_SansSerif"` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.css
- 11 × `monospace` — node_modules/chevrotain/diagrams/diagrams.css; node_modules/pdfjs-dist/legacy/web/pdf_viewer.css; node_modules/pdfjs-dist/web/pdf_viewer.css
- 11 × `KaTeX_Caligraphic` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.css
- 10 × `KaTeX_AMS` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.css
- 8 × `"KaTeX_Main"` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex.css
- 8 × `KaTeX_Script` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.css
- 8 × `KaTeX_Size3` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.css
- 8 × `system-ui, "Ubuntu", "Droid Sans", sans-serif` — node_modules/playwright-core/lib/vite/htmlReport/report.css; node_modules/playwright-core/lib/vite/recorder/assets/index-BSjZa4pk.css; node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css
- 8 × `"Droid Sans Mono", "monospace", monospace` — node_modules/playwright-core/lib/vite/htmlReport/report.css; node_modules/playwright-core/lib/vite/recorder/assets/index-BSjZa4pk.css; node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css
- 8 × `var(--font-sans)` — out/plugin-sandbox/visualize.css; out/renderer/assets/styles-BBAJDbtu.css
- 5 × `inherit` — node_modules/playwright-core/lib/vite/dashboard/assets/index-CZAYOG76.css; node_modules/playwright-core/lib/vite/recorder/assets/codeMirrorModule-DYBRYzYX.css; node_modules/playwright-core/lib/vite/traceViewer/codeMirrorModule.DYBRYzYX.css
- 5 × `var(--diffs-header-font-family,var(--diffs-header-font-fallback))` — out/renderer/assets/styles-CcuRr74i.js
- 4 × `"KaTeX_Caligraphic"` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex.css
- 4 × `"KaTeX_Fraktur"` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex.css
- 4 × `"KaTeX_Math"` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex.css
- 4 × `var(--font-mono)` — out/plugin-sandbox/visualize.css; out/renderer/assets/styles-BBAJDbtu.css
- 3 × `var(--diffs-font-family,var(--diffs-font-fallback))` — out/renderer/assets/styles-CcuRr74i.js
- 2 × `"KaTeX_AMS"` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex.css
- 2 × `"KaTeX_Script"` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex.css
- 2 × `"KaTeX_Size1"` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex.css
- 2 × `"KaTeX_Size2"` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex.css
- 2 × `"KaTeX_Size3"` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex.css
- 2 × `"KaTeX_Size4"` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex.css
- 2 × `"KaTeX_Typewriter"` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex.css
- 2 × `"Brush script", "Apple Chancery", "Segoe script", "Freestyle Script", "Palace Script MT", "Brush Script MT", TK, cursive, serif` — node_modules/pdfjs-dist/legacy/web/pdf_viewer.css; node_modules/pdfjs-dist/web/pdf_viewer.css
- 2 × `var(--vscode-font-family)` — node_modules/playwright-core/lib/vite/recorder/assets/index-BSjZa4pk.css; node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css
- 2 × `codicon` — node_modules/playwright-core/lib/vite/recorder/assets/index-BSjZa4pk.css; node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css
- 2 × `var(--vscode-editor-font-family)!important` — node_modules/playwright-core/lib/vite/recorder/assets/index-BSjZa4pk.css; node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css
- 2 × `${r.fontFamily` — out/renderer/assets/chunk-ICPOFSXX-g6yFoWUH.js
- 2 × `ZCode Han JP` — out/renderer/assets/styles-BBAJDbtu.css
- 2 × `ZCode Han SC` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `'Monospace'` — node_modules/highlight.js/styles/vs2015.css
- 1 × `-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,Helvetica,Arial,sans-serif` — node_modules/playwright-core/lib/vite/dashboard/assets/index-CZAYOG76.css
- 1 × `SF Mono,Cascadia Code,Fira Code,Consolas,monospace` — node_modules/playwright-core/lib/vite/dashboard/assets/index-CZAYOG76.css
- 1 × `-apple-system,BlinkMacSystemFont,Segoe UI,Helvetica,Arial,sans-serif,"Apple Color Emoji","Segoe UI Emoji"` — node_modules/playwright-core/lib/vite/htmlReport/report.css
- 1 × `var(--vscode-editor-font-family)` — node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css
- 1 × `font-preview` — node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css
- 1 × `Helvetica Neue, Helvetica, Arial` — node_modules/qrcode/node_modules/pngjs/coverage/lcov-report/base.css
- 1 × `Consolas, "Liberation Mono", Menlo, Courier, monospace` — node_modules/qrcode/node_modules/pngjs/coverage/lcov-report/base.css
- 1 × `var(--font-sans) !important` — out/plugin-sandbox/visualize.css
- 1 × `ArialMT, Arial` — out/renderer/assets/chunk-U2HBQHQK-DKmHY0RG.js
- 1 × `'trebuchet ms', verdana, arial, sans-serif` — out/renderer/assets/gitGraphDiagram-UUTBAWPF-D5EK5pPz.js
- 1 × `var(--mermaid-font-family)` — out/renderer/assets/gitGraphDiagram-UUTBAWPF-D5EK5pPz.js
- 1 × ``+n[r].fFamily+`` — out/renderer/assets/lottie_light_canvas--dvBAe0E.js
- 1 × `"${u` — out/renderer/assets/pdf-viewer-DkErNiY0.js
- 1 × `"${this.loadedName` — out/renderer/assets/pdf-viewer-DkErNiY0.js
- 1 × `"${this.cssFontInfo.fontFamily` — out/renderer/assets/pdf-viewer-DkErNiY0.js
- 1 × `var(--default-font-family,ui-sans-serif, system-ui, sans-serif, "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol", "Noto Color Emoji")` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `var(--default-mono-font-family,ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace)` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `${e.altFontFamily` — out/renderer/assets/styles-CcuRr74i.js
- 1 × `${m` — out/renderer/assets/styles-CcuRr74i.js
- 1 × `${this._optionsService.rawOptions.fontFamily` — out/renderer/assets/styles-CcuRr74i.js

## 附录 B：catalog fontSizes 全量（287 值 / 927 次）

- 60 × `1em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.css
- 40 × `13px` — node_modules/pdfjs-dist/legacy/web/pdf_viewer.css; node_modules/pdfjs-dist/web/pdf_viewer.css; node_modules/playwright-core/lib/vite/dashboard/assets/index-CZAYOG76.css
- 21 × `12px` — node_modules/@xyflow/react/dist/style.css; node_modules/pdfjs-dist/legacy/web/pdf_viewer.css; node_modules/pdfjs-dist/web/pdf_viewer.css
- 20 × `1.2em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.css
- 19 × `14px` — node_modules/playwright-core/lib/vite/dashboard/assets/index-CZAYOG76.css; node_modules/playwright-core/lib/vite/htmlReport/report.css; node_modules/playwright-core/lib/vite/recorder/assets/index-BSjZa4pk.css
- 15 × `10px` — node_modules/@xyflow/react/dist/base.css; node_modules/@xyflow/react/dist/style.css; node_modules/pdfjs-dist/legacy/web/pdf_viewer.css
- 15 × `11px` — node_modules/pdfjs-dist/legacy/web/pdf_viewer.css; node_modules/pdfjs-dist/web/pdf_viewer.css; node_modules/playwright-core/lib/vite/dashboard/assets/index-CZAYOG76.css
- 14 × `var(--text-ui-base)` — out/renderer/assets/styles-BBAJDbtu.css
- 12 × `calc(9px * var(--total-scale-factor))` — node_modules/pdfjs-dist/legacy/web/pdf_viewer.css; node_modules/pdfjs-dist/web/pdf_viewer.css; node_modules/react-pdf/dist/Page/AnnotationLayer.css
- 11 × `1.5em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.css
- 10 × `1.6em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.css
- 10 × `1.8em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.css
- 10 × `2em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.css
- 10 × `2.4em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.css
- 10 × `2.88em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.css
- 10 × `1.44em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.css
- 10 × `15px` — node_modules/pdfjs-dist/legacy/web/pdf_viewer.css; node_modules/pdfjs-dist/web/pdf_viewer.css; node_modules/playwright-core/lib/vite/recorder/assets/index-BSjZa4pk.css
- 9 × `18px` — node_modules/chevrotain/diagrams/diagrams.css; node_modules/playwright-core/lib/vite/traceViewer/index.CzXZzn5A.css; out/renderer/assets/blockDiagram-DXYQGD6D-DfoWMb5R.js
- 9 × `.875em` — node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.min.css; out/renderer/assets/styles-BBAJDbtu.css
- 8 × `0.8333333333em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex.css
- 8 × `1.3333333333em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.css
- 8 × `.8333333333em` — node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.min.css
- 7 × `1.25em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.css
- 6 × `.625em` — node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.min.css; out/renderer/assets/styles-BBAJDbtu.css
- 6 × `.75em` — node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.min.css; out/renderer/assets/styles-BBAJDbtu.css
- 6 × `.5em` — node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.min.css; out/renderer/assets/styles-BBAJDbtu.css
- 6 × `44px` — node_modules/pdfjs-dist/legacy/web/pdf_viewer.css; node_modules/pdfjs-dist/web/pdf_viewer.css
- 6 × `.857143em` — out/renderer/assets/styles-BBAJDbtu.css
- 5 × `1px` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.css
- 5 × `1.4em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.css
- 5 × `3.456em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.css
- 5 × `4.148em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.css
- 5 × `4.976em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.css
- 5 × `1.125em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.css
- 5 × `2.16em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.css
- 5 × `2.5925em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.css
- 5 × `3.11em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.css
- 5 × `1.92em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.css
- 5 × `1.728em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.css
- 5 × `2.074em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.css
- 5 × `2.488em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.css
- 5 × `.9em` — node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.min.css; out/renderer/assets/styles-BBAJDbtu.css
- 5 × `var(--text-ui-lg)` — out/renderer/assets/styles-BBAJDbtu.css
- 4 × `1.1666666667em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.css
- 4 × `1.6666666667em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.css
- 4 × `3.4566666667em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.css
- 4 × `4.1466666667em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.css
- 4 × `1.1428571429em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.css
- 4 × `1.2857142857em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.css
- 4 × `1.4285714286em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.css
- 4 × `1.7142857143em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.css
- 4 × `2.0571428571em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.css
- 4 × `2.4685714286em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.css
- 4 × `2.9628571429em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.css
- 4 × `3.5542857143em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.css
- 4 × `0.625em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex.css
- 4 × `0.75em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex.css
- 4 × `0.5555555556em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex.css
- 4 × `0.6666666667em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex.css
- 4 × `1.1111111111em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.css
- 4 × `2.3044444444em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.css
- 4 × `2.7644444444em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.css
- 4 × `0.5em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex.css
- 4 × `0.4166666667em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex.css
- 4 × `1.7283333333em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.css
- 4 × `2.0733333333em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.css
- 4 × `0.3472222222em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex.css
- 4 × `0.6944444444em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex.css
- 4 × `1.4402777778em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.css
- 4 × `1.7277777778em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.css
- 4 × `1.2002314815em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.css
- 4 × `1.4398148148em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.css
- 4 × `1.1996142719em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.css
- 4 × `.5555555556em` — node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.min.css
- 4 × `.6666666667em` — node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.min.css
- 4 × `.4166666667em` — node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.min.css
- 4 × `.3472222222em` — node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.min.css
- 4 × `.6944444444em` — node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.min.css
- 4 × `16px` — node_modules/playwright-core/lib/vite/htmlReport/report.css; node_modules/playwright-core/lib/vite/recorder/assets/index-BSjZa4pk.css; node_modules/playwright-core/lib/vite/traceViewer/index.CzXZzn5A.css
- 4 × `inherit` — node_modules/playwright-core/lib/vite/recorder/assets/codeMirrorModule-DYBRYzYX.css; node_modules/playwright-core/lib/vite/traceViewer/codeMirrorModule.DYBRYzYX.css; out/renderer/assets/styles-BBAJDbtu.css
- 4 × `24px` — node_modules/playwright-core/lib/vite/traceViewer/index.CzXZzn5A.css; node_modules/playwright-core/lib/vite/traceViewer/uiMode.Btcz36p_.css; out/renderer/assets/styles-BBAJDbtu.css
- 4 × `40px` — out/renderer/assets/kanban-definition-6JOO6SKY-D2lSIE-r.js; out/renderer/assets/mindmap-definition-QFDTVHPH-Cfhzvmbm.js; out/renderer/assets/timeline-definition-GMOUNBTQ-CA9rhmVR.js
- 4 × `var(--text-ui-sm)` — out/renderer/assets/styles-BBAJDbtu.css
- 4 × `.833333em` — out/renderer/assets/styles-BBAJDbtu.css
- 3 × `.6em` — node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.min.css; out/renderer/assets/styles-BBAJDbtu.css
- 3 × `.7em` — node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.min.css; out/renderer/assets/styles-BBAJDbtu.css
- 3 × `.8em` — node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.min.css; out/renderer/assets/styles-BBAJDbtu.css
- 3 × `var(--font-size-small)` — out/plugin-sandbox/visualize.css
- 3 × `1.28571em` — out/renderer/assets/styles-BBAJDbtu.css
- 3 × `var(--text-ui-xs)` — out/renderer/assets/styles-BBAJDbtu.css
- 3 × `var(--text-mobile-input-safe)` — out/renderer/assets/styles-BBAJDbtu.css
- 2 × `0.7142857143em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex.css
- 2 × `0.8571428571em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex.css
- 2 × `0.875em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex.css
- 2 × `0.7777777778em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex.css
- 2 × `0.8888888889em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex.css
- 2 × `0.6em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex.css
- 2 × `0.7em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex.css
- 2 × `0.8em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex.css
- 2 × `0.9em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex.css
- 2 × `0.5833333333em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex.css
- 2 × `0.4861111111em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex.css
- 2 × `0.2893518519em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex.css
- 2 × `0.4050925926em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex.css
- 2 × `0.462962963em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex.css
- 2 × `0.5208333333em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex.css
- 2 × `0.5787037037em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex.css
- 2 × `0.2410800386em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex.css
- 2 × `0.2892960463em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex.css
- 2 × `0.337512054em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex.css
- 2 × `0.3857280617em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex.css
- 2 × `0.4339440694em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex.css
- 2 × `0.4821600771em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex.css
- 2 × `0.5785920926em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex.css
- 2 × `0.6943105111em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex.css
- 2 × `0.8331726133em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex.css
- 2 × `0.2009646302em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex.css
- 2 × `0.2411575563em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex.css
- 2 × `0.2813504823em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex.css
- 2 × `0.3215434084em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex.css
- 2 × `0.3617363344em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex.css
- 2 × `0.4019292605em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex.css
- 2 × `0.4823151125em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex.css
- 2 × `0.578778135em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex.css
- 2 × `0.6945337621em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex.css
- 2 × `0.8336012862em` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex.css
- 2 × `.7142857143em` — node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.min.css
- 2 × `.8571428571em` — node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.min.css
- 2 × `.7777777778em` — node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.min.css
- 2 × `.8888888889em` — node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.min.css
- 2 × `.5833333333em` — node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.min.css
- 2 × `.4861111111em` — node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.min.css
- 2 × `.2893518519em` — node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.min.css
- 2 × `.4050925926em` — node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.min.css
- 2 × `.462962963em` — node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.min.css
- 2 × `.5208333333em` — node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.min.css
- 2 × `.5787037037em` — node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.min.css
- 2 × `.2410800386em` — node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.min.css
- 2 × `.2892960463em` — node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.min.css
- 2 × `.337512054em` — node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.min.css
- 2 × `.3857280617em` — node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.min.css
- 2 × `.4339440694em` — node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.min.css
- 2 × `.4821600771em` — node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.min.css
- 2 × `.5785920926em` — node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.min.css
- 2 × `.6943105111em` — node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.min.css
- 2 × `.8331726133em` — node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.min.css
- 2 × `.2009646302em` — node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.min.css
- 2 × `.2411575563em` — node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.min.css
- 2 × `.2813504823em` — node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.min.css
- 2 × `.3215434084em` — node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.min.css
- 2 × `.3617363344em` — node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.min.css
- 2 × `.4019292605em` — node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.min.css
- 2 × `.4823151125em` — node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.min.css
- 2 × `.578778135em` — node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.min.css
- 2 × `.6945337621em` — node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.min.css
- 2 × `.8336012862em` — node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.min.css
- 2 × `17px` — node_modules/pdfjs-dist/legacy/web/pdf_viewer.css; node_modules/pdfjs-dist/web/pdf_viewer.css
- 2 × `max(15px, calc(10px * var(--total-scale-factor)))` — node_modules/pdfjs-dist/legacy/web/pdf_viewer.css; node_modules/pdfjs-dist/web/pdf_viewer.css
- 2 × `calc(100px * var(--total-scale-factor))` — node_modules/pdfjs-dist/legacy/web/pdf_viewer.css; node_modules/pdfjs-dist/web/pdf_viewer.css
- 2 × `32px` — node_modules/playwright-core/lib/vite/htmlReport/report.css; out/renderer/assets/vennDiagram-DHZGUBPP-CPLMQ9rG.js
- 2 × `70%` — node_modules/playwright-core/lib/vite/recorder/assets/codeMirrorModule-DYBRYzYX.css; node_modules/playwright-core/lib/vite/traceViewer/codeMirrorModule.DYBRYzYX.css
- 2 × `var(--vscode-font-size)` — node_modules/playwright-core/lib/vite/recorder/assets/index-BSjZa4pk.css; node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css
- 2 × `var(--vscode-editor-font-size)!important` — node_modules/playwright-core/lib/vite/recorder/assets/index-BSjZa4pk.css; node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css
- 2 × `30px` — node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css; out/renderer/assets/styles-BBAJDbtu.css
- 2 × `80%` — node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css; out/renderer/assets/styles-BBAJDbtu.css
- 2 × `var(--font-size-normal)` — out/plugin-sandbox/visualize.css
- 2 × `var(--font-size-h2)` — out/plugin-sandbox/visualize.css
- 2 × `${r.fontSize` — out/renderer/assets/chunk-ICPOFSXX-g6yFoWUH.js
- 2 × `${t` — out/renderer/assets/diagram-5BDNPKRD-Czgh3B5l.js; out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js
- 2 × `${e.commitLabelFontSize` — out/renderer/assets/gitGraphDiagram-UUTBAWPF-D5EK5pPz.js
- 2 × `${e.fontSize` — out/renderer/assets/ishikawaDiagram-UXIWVN3A-CywP6nji.js; out/renderer/assets/requirementDiagram-MS252O5E-Bi7HZt9S.js
- 2 × `1.42857em` — out/renderer/assets/styles-BBAJDbtu.css
- 2 × `.888889em` — out/renderer/assets/styles-BBAJDbtu.css
- 2 × `var(--text-2xl)` — out/renderer/assets/styles-BBAJDbtu.css
- 2 × `var(--text-3xl)` — out/renderer/assets/styles-BBAJDbtu.css
- 2 × `var(--text-lg)` — out/renderer/assets/styles-BBAJDbtu.css
- 2 × `var(--text-xl)` — out/renderer/assets/styles-BBAJDbtu.css
- 2 × `1.33333em` — out/renderer/assets/styles-BBAJDbtu.css
- 2 × `.555556em` — out/renderer/assets/styles-BBAJDbtu.css
- 2 × `.666667em` — out/renderer/assets/styles-BBAJDbtu.css
- 2 × `.416667em` — out/renderer/assets/styles-BBAJDbtu.css
- 2 × `.347222em` — out/renderer/assets/styles-BBAJDbtu.css
- 2 × `.694444em` — out/renderer/assets/styles-BBAJDbtu.css
- 2 × `var(--diffs-font-size,13px)` — out/renderer/assets/styles-CcuRr74i.js
- 2 × `.75rem` — out/renderer/assets/styles-CcuRr74i.js
- 2 × `48px` — out/renderer/assets/vennDiagram-DHZGUBPP-CPLMQ9rG.js
- 1 × `9px` — node_modules/playwright-core/lib/vite/dashboard/assets/index-CZAYOG76.css
- 1 × `var(--vscode-editor-font-size)` — node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css
- 1 × `20px` — node_modules/qrcode/node_modules/pngjs/coverage/lcov-report/base.css
- 1 × `var(--font-size-base)` — out/plugin-sandbox/visualize.css
- 1 × `var(--font-size-h1)` — out/plugin-sandbox/visualize.css
- 1 × `var(--font-size-h3)` — out/plugin-sandbox/visualize.css
- 1 × `var(--font-size-tooltip)` — out/plugin-sandbox/visualize.css
- 1 × `max(16px, var(--font-size-normal))` — out/plugin-sandbox/visualize.css
- 1 × `67.75px` — out/renderer/assets/chunk-U2HBQHQK-DKmHY0RG.js
- 1 × `38px` — out/renderer/assets/diagram-G4DWMVQ6-CkRem-U0.js
- 1 × `28px` — out/renderer/assets/diagram-G4DWMVQ6-CkRem-U0.js
- 1 × `${n.labelFontSize` — out/renderer/assets/diagram-G4DWMVQ6-CkRem-U0.js
- 1 × `${n.valueFontSize` — out/renderer/assets/diagram-G4DWMVQ6-CkRem-U0.js
- 1 × `${n.titleFontSize` — out/renderer/assets/diagram-G4DWMVQ6-CkRem-U0.js
- 1 × `${t.fontSize` — out/renderer/assets/diagram-MMDJMWI5-BiZFJm_k.js
- 1 × `${n.axisLabelFontSize` — out/renderer/assets/diagram-MMDJMWI5-BiZFJm_k.js
- 1 × `${n.legendFontSize` — out/renderer/assets/diagram-MMDJMWI5-BiZFJm_k.js
- 1 × `${t.byteFontSize` — out/renderer/assets/diagram-TYMM5635-DIWAd8Yq.js
- 1 × `${t.labelFontSize` — out/renderer/assets/diagram-TYMM5635-DIWAd8Yq.js
- 1 × `${t.titleFontSize` — out/renderer/assets/diagram-TYMM5635-DIWAd8Yq.js
- 1 × `.6rem` — out/renderer/assets/esm-kDyo5ZDJ.js
- 1 × `${e.tagLabelFontSize` — out/renderer/assets/gitGraphDiagram-UUTBAWPF-D5EK5pPz.js
- 1 × `${e.pieTitleTextSize` — out/renderer/assets/pieDiagram-DEJITSTG-BU49A_4u.js
- 1 × `${e.pieSectionTextSize` — out/renderer/assets/pieDiagram-DEJITSTG-BU49A_4u.js
- 1 × `${e.pieLegendTextSize` — out/renderer/assets/pieDiagram-DEJITSTG-BU49A_4u.js
- 1 × ``+zu(r+``)+`px` — out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js
- 1 × ``+zu(o+``)+`px` — out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js
- 1 × `0.875rem` — out/renderer/assets/previewPaneOfficeDocxContent-BdrP7BMq.js
- 1 × `${p.size` — out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js
- 1 × `75%` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `2.25em` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `1rem` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `.875rem` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `2.14286em` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `var(--v4-draft-greeting-font-size,30px)` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `var(--text-base)` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `var(--text-sm)` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `var(--text-ui-settings-title)` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `var(--text-xs)` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `.85em` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `.92rem` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `.95em` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `7px` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `8px` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `10.5px` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `12.5px` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `clamp(24px,7cqw,48px)` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `var(--text-ui-2xs)` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `var(--text-ui-caption)` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `var(--text-ui-xl)` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `var(--text-ui-settings-title-lg)` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `1.16667em` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `1.66667em` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `3.45667em` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `4.14667em` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `.714286em` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `1.14286em` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `1.71429em` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `2.05714em` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `2.46857em` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `2.96286em` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `3.55429em` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `.777778em` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `1.11111em` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `2.30444em` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `2.76444em` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `.583333em` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `1.72833em` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `2.07333em` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `.486111em` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `1.44028em` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `1.72778em` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `.289352em` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `.405093em` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `.462963em` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `.520833em` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `.578704em` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `1.20023em` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `1.43981em` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `.24108em` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `.289296em` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `.337512em` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `.385728em` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `.433944em` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `.48216em` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `.578592em` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `.694311em` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `.833173em` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `1.19961em` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `.200965em` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `.241158em` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `.281351em` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `.321543em` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `.361736em` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `.401929em` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `.482315em` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `.578778em` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `.694534em` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `.833601em` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `52px` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `${this._optionsService.rawOptions.fontSize` — out/renderer/assets/styles-CcuRr74i.js

## 附录 C：catalog lineHeights 全量（74 值 / 220 次）

- 31 × `normal` — node_modules/@xterm/xterm/css/xterm.css; node_modules/pdfjs-dist/legacy/web/pdf_viewer.css; node_modules/pdfjs-dist/web/pdf_viewer.css
- 16 × `24px` — node_modules/playwright-core/lib/vite/htmlReport/report.css; node_modules/playwright-core/lib/vite/recorder/assets/index-BSjZa4pk.css; node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css
- 12 × `1.2` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.css
- 11 × `1` — node_modules/pdfjs-dist/legacy/web/pdf_viewer.css; node_modules/pdfjs-dist/web/pdf_viewer.css; node_modules/playwright-core/lib/vite/dashboard/assets/index-CZAYOG76.css
- 10 × `18px` — node_modules/playwright-core/lib/vite/htmlReport/report.css; node_modules/playwright-core/lib/vite/recorder/assets/index-BSjZa4pk.css; node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css
- 7 × `0` — node_modules/katex/dist/katex-swap.css; node_modules/katex/dist/katex-swap.min.css; node_modules/katex/dist/katex.css
- 7 × `20px` — node_modules/playwright-core/lib/vite/htmlReport/report.css; node_modules/playwright-core/lib/vite/recorder/assets/index-BSjZa4pk.css; node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css
- 7 × `var(--leading-relaxed)` — out/renderer/assets/styles-BBAJDbtu.css
- 6 × `inherit` — node_modules/pdfjs-dist/legacy/web/pdf_viewer.css; node_modules/pdfjs-dist/web/pdf_viewer.css; node_modules/playwright-core/lib/vite/recorder/assets/codeMirrorModule-DYBRYzYX.css
- 6 × `28px` — node_modules/playwright-core/lib/vite/recorder/assets/index-BSjZa4pk.css; node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css
- 5 × `1.25` — node_modules/playwright-core/lib/vite/htmlReport/report.css; out/plugin-sandbox/visualize.css; out/renderer/assets/styles-BBAJDbtu.css
- 5 × `16px` — node_modules/playwright-core/lib/vite/htmlReport/report.css; node_modules/playwright-core/lib/vite/recorder/assets/index-BSjZa4pk.css; node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css
- 5 × `1.5` — out/renderer/assets/styles-BBAJDbtu.css
- 4 × `150%` — node_modules/pdfjs-dist/legacy/web/pdf_viewer.css; node_modules/pdfjs-dist/web/pdf_viewer.css
- 4 × `1.35` — node_modules/pdfjs-dist/legacy/web/pdf_viewer.css; node_modules/pdfjs-dist/web/pdf_viewer.css
- 4 × `calc(var(--spacing) * 5)` — out/renderer/assets/styles-BBAJDbtu.css
- 3 × `32px` — node_modules/playwright-core/lib/vite/htmlReport/report.css; node_modules/playwright-core/lib/vite/traceViewer/index.CzXZzn5A.css
- 3 × `initial` — node_modules/playwright-core/lib/vite/htmlReport/report.css; node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css; out/renderer/assets/chunk-4TB4RGXK-WWnTscoL.js
- 3 × `1.6` — out/renderer/assets/styles-BBAJDbtu.css
- 3 × `1.71429` — out/renderer/assets/styles-BBAJDbtu.css
- 2 × `19.5px` — node_modules/pdfjs-dist/legacy/web/pdf_viewer.css; node_modules/pdfjs-dist/web/pdf_viewer.css
- 2 × `var(--freetext-line-height)` — node_modules/pdfjs-dist/legacy/web/pdf_viewer.css; node_modules/pdfjs-dist/web/pdf_viewer.css
- 2 × `38px` — node_modules/playwright-core/lib/vite/htmlReport/report.css
- 2 × `17px` — node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css; out/renderer/assets/styles-BBAJDbtu.css
- 2 × `22px` — node_modules/playwright-core/lib/vite/traceViewer/uiMode.Btcz36p_.css; out/renderer/assets/styles-BBAJDbtu.css
- 2 × `var(--line-height-normal)` — out/plugin-sandbox/visualize.css
- 2 × `1.33333` — out/renderer/assets/styles-BBAJDbtu.css
- 2 × `1.42857` — out/renderer/assets/styles-BBAJDbtu.css
- 2 × `1.75` — out/renderer/assets/styles-BBAJDbtu.css
- 2 × `1.55556` — out/renderer/assets/styles-BBAJDbtu.css
- 2 × `var(--tw-leading,var(--text-2xl--line-height))` — out/renderer/assets/styles-BBAJDbtu.css
- 2 × `var(--tw-leading,var(--text-lg--line-height))` — out/renderer/assets/styles-BBAJDbtu.css
- 2 × `calc(var(--spacing) * 6)` — out/renderer/assets/styles-BBAJDbtu.css
- 2 × `var(--diffs-line-height,20px)` — out/renderer/assets/styles-CcuRr74i.js
- 1 × `40px` — node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css
- 1 × `23px` — node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css
- 1 × `48px` — node_modules/playwright-core/lib/vite/traceViewer/index.CzXZzn5A.css
- 1 × `1.3` — out/plugin-sandbox/visualize.css
- 1 × `var(--line-height-tooltip)` — out/plugin-sandbox/visualize.css
- 1 × `var(--line-height-small)` — out/plugin-sandbox/visualize.css
- 1 × `1`` — out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js
- 1 × ``+zu(t+``)+`px`` — out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js
- 1 × ``+i+`px`)` — out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js
- 1 × `${Math.max(t+5,Math.round(t*1.45))` — out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js
- 1 × `calc(1 / .75)` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `calc(1.25 / .875)` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `calc(1.5 / 1)` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `calc(1.75 / 1.125)` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `calc(1.75 / 1.25)` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `calc(2 / 1.5)` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `calc(2.25 / 1.875)` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `calc(4 / 3)` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `1.11111` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `1.4` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `1.66667` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `var(--tw-leading,var(--text-3xl--line-height))` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `var(--tw-leading,var(--text-base--line-height))` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `var(--tw-leading,var(--text-sm--line-height))` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `var(--tw-leading,var(--text-ui-settings-title--line-height))` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `var(--tw-leading,var(--text-xl--line-height))` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `var(--tw-leading,var(--text-xs--line-height))` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `calc(var(--spacing) * 3)` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `calc(var(--spacing) * 4)` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `calc(var(--spacing) * 4.5)` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `calc(var(--spacing) * 7)` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `1.15` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `26px` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `34px` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `var(--leading-normal)` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `var(--leading-snug)` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `var(--leading-tight)` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `var(--tw-leading,var(--text-ui-settings-title-lg--line-height))` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `.95` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `1.25rem` — out/renderer/assets/styles-CcuRr74i.js

## 附录 D：catalog fontWeights 全量（39 值 / 1,304 次）

- 524 × `700` — node_modules/highlight.js/styles/1c-light.min.css; node_modules/highlight.js/styles/a11y-dark.min.css; node_modules/highlight.js/styles/a11y-light.min.css
- 508 × `bold` — node_modules/chevrotain/diagrams/diagrams.css; node_modules/highlight.js/styles/1c-light.css; node_modules/highlight.js/styles/a11y-dark.css
- 86 × `400` — node_modules/highlight.js/styles/docco.min.css; node_modules/highlight.js/styles/grayscale.min.css; node_modules/highlight.js/styles/idea.min.css
- 60 × `normal` — node_modules/highlight.js/styles/docco.css; node_modules/highlight.js/styles/grayscale.css; node_modules/highlight.js/styles/idea.css
- 21 × `600` — node_modules/playwright-core/lib/vite/dashboard/assets/index-CZAYOG76.css; node_modules/playwright-core/lib/vite/htmlReport/report.css; node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css
- 16 × `590` — node_modules/pdfjs-dist/legacy/web/pdf_viewer.css; node_modules/pdfjs-dist/web/pdf_viewer.css
- 13 × `500` — node_modules/playwright-core/lib/vite/dashboard/assets/index-CZAYOG76.css; node_modules/playwright-core/lib/vite/htmlReport/report.css; node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css
- 12 × `var(--font-weight-medium)` — out/plugin-sandbox/visualize.css; out/renderer/assets/styles-BBAJDbtu.css
- 9 × `bolder` — node_modules/highlight.js/styles/xt256.css; node_modules/highlight.js/styles/xt256.min.css; out/renderer/assets/chunk-4TB4RGXK-WWnTscoL.js
- 7 × `var(--font-weight-normal)` — out/plugin-sandbox/visualize.css; out/renderer/assets/styles-BBAJDbtu.css
- 7 × `${e.noteFontWeight` — out/renderer/assets/gitGraphDiagram-UUTBAWPF-D5EK5pPz.js; out/renderer/assets/sequenceDiagram-FGHM5R23-D0k37j_S.js
- 4 × `inherit` — node_modules/pdfjs-dist/legacy/web/pdf_viewer.css; node_modules/pdfjs-dist/web/pdf_viewer.css; out/renderer/assets/styles-BBAJDbtu.css
- 4 × `274` — node_modules/pdfjs-dist/legacy/web/pdf_viewer.css; node_modules/pdfjs-dist/web/pdf_viewer.css
- 4 × `var(--font-weight-semibold)` — out/renderer/assets/styles-BBAJDbtu.css
- 2 × `var(--vscode-font-weight)` — node_modules/playwright-core/lib/vite/recorder/assets/index-BSjZa4pk.css; node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css
- 2 × `var(--vscode-editor-font-weight)!important` — node_modules/playwright-core/lib/vite/recorder/assets/index-BSjZa4pk.css; node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css
- 2 × `800` — out/renderer/assets/styles-BBAJDbtu.css
- 2 × `var(--font-weight-bold)` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `unset` — node_modules/playwright-core/lib/vite/htmlReport/report.css
- 1 × `var(--vscode-editor-font-weight)` — node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css
- 1 × `var(--font-weight-medium, 500)` — out/plugin-sandbox/visualize.css
- 1 × `bolder`])` — out/renderer/assets/chunk-5FUZZQ4R-CfDKbOOR.js
- 1 × `bolder`)&&n(g).selectAll(`tspan`).attr(`font-weight`,``),v=g.children.length` — out/renderer/assets/chunk-5FUZZQ4R-CfDKbOOR.js
- 1 × `${this.cssFontInfo.fontWeight` — out/renderer/assets/pdf-viewer-DkErNiY0.js
- 1 × ``+zu(i+``),valueStyle:`font-size:`+zu(o+``)+`px` — out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js
- 1 × ``+zu(s+``)` — out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js
- 1 × `bold`),t.lines.forEach(function(e){if(e.errors.length>0){a(h(e.number,4)+`\|  `,`background-color:yellow` — out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js
- 1 × `bold`),a(e.line+n,`color:red` — out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js
- 1 × `bold`)` — out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js
- 1 × `bold`),a(h(`\| `,6)),a(i+n,`font-weight:bold`)` — out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js
- 1 × `bold`,`color:red`):console.log(l+n+s),a.raise(l)` — out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js
- 1 × `700`),p.italic&&d.push(`font-style:italic`),p.underline&&p.underline!==`none`&&d.push(`text-decoration:underline`),p.strikethrough&&d.push(`text-decoration:line-through`)` — out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js
- 1 × `initial` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `900` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `300` — out/renderer/assets/styles-BBAJDbtu.css
- 1 × `light-dark(var(--diffs-token-light-font-weight,inherit),var(--diffs-token-dark-font-weight,inherit))` — out/renderer/assets/styles-CcuRr74i.js
- 1 × `${this._optionsService.rawOptions.fontWeight` — out/renderer/assets/styles-CcuRr74i.js
- 1 × `${this._optionsService.rawOptions.fontWeightBold` — out/renderer/assets/styles-CcuRr74i.js
- 1 × `${e.fontWeight` — out/renderer/assets/timeline-definition-GMOUNBTQ-CA9rhmVR.js

## 附录 E：主样式表排印声明全量（逐条）

格式：`prop: value` — 选择器 — `file@line:column`（`atrule` 非空时附在末尾）。仅列 3 个 CSS 文件，按属性分组。

### E.1 `font-family`（62 条）

- `font-family: var(--default-font-family,ui-sans-serif, system-ui, sans-serif, "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol", "Noto Color Emoji")` — `html,:host` — `out/renderer/assets/styles-BBAJDbtu.css@1:25241` — `@layer base`
- `font-family: var(--default-mono-font-family,ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace)` — `code,kbd,samp,pre` — `out/renderer/assets/styles-BBAJDbtu.css@1:25982` — `@layer base`
- `font-family: var(--font-sans)` — `:root:lang(ja) [lang]:not(:lang(ja))` — `out/renderer/assets/styles-BBAJDbtu.css@1:28802` — `@layer base`
- `font-family: inherit` — `.prose :where(kbd):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:42217` — `@layer utilities`
- `font-family: inherit` — `.prose :where(pre code):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:43722` — `@layer utilities`
- `font-family: var(--font-mono)` — `.font-mono` — `out/renderer/assets/styles-BBAJDbtu.css@1:155621` — `@layer utilities`
- `font-family: var(--font-sans)` — `.font-sans` — `out/renderer/assets/styles-BBAJDbtu.css@1:155661` — `@layer utilities`
- `font-family: var(--font-sans)` — `.placeholder\:font-sans::placeholder` — `out/renderer/assets/styles-BBAJDbtu.css@1:223353` — `@layer utilities`
- `font-family: var(--font-mono)` — `.before\:font-mono:before` — `out/renderer/assets/styles-BBAJDbtu.css@1:228660` — `@layer utilities`
- `font-family: KaTeX_AMS` — `` — `out/renderer/assets/styles-BBAJDbtu.css@1:381114` — `@font-face `
- `font-family: KaTeX_Caligraphic` — `` — `out/renderer/assets/styles-BBAJDbtu.css@1:381368` — `@font-face `
- `font-family: KaTeX_Caligraphic` — `` — `out/renderer/assets/styles-BBAJDbtu.css@1:381645` — `@font-face `
- `font-family: KaTeX_Fraktur` — `` — `out/renderer/assets/styles-BBAJDbtu.css@1:381931` — `@font-face `
- `font-family: KaTeX_Fraktur` — `` — `out/renderer/assets/styles-BBAJDbtu.css@1:382192` — `@font-face `
- `font-family: KaTeX_Main` — `` — `out/renderer/assets/styles-BBAJDbtu.css@1:382462` — `@font-face `
- `font-family: KaTeX_Main` — `` — `out/renderer/assets/styles-BBAJDbtu.css@1:382711` — `@font-face `
- `font-family: KaTeX_Main` — `` — `out/renderer/assets/styles-BBAJDbtu.css@1:382978` — `@font-face `
- `font-family: KaTeX_Main` — `` — `out/renderer/assets/styles-BBAJDbtu.css@1:383233` — `@font-face `
- `font-family: KaTeX_Math` — `` — `out/renderer/assets/styles-BBAJDbtu.css@1:383491` — `@font-face `
- `font-family: KaTeX_Math` — `` — `out/renderer/assets/styles-BBAJDbtu.css@1:383758` — `@font-face `
- `font-family: KaTeX_SansSerif` — `` — `out/renderer/assets/styles-BBAJDbtu.css@1:384013` — `@font-face `
- `font-family: KaTeX_SansSerif` — `` — `out/renderer/assets/styles-BBAJDbtu.css@1:384282` — `@font-face `
- `font-family: KaTeX_SansSerif` — `` — `out/renderer/assets/styles-BBAJDbtu.css@1:384557` — `@font-face `
- `font-family: KaTeX_Script` — `` — `out/renderer/assets/styles-BBAJDbtu.css@1:384835` — `@font-face `
- `font-family: KaTeX_Size1` — `` — `out/renderer/assets/styles-BBAJDbtu.css@1:385101` — `@font-face `
- `font-family: KaTeX_Size2` — `` — `out/renderer/assets/styles-BBAJDbtu.css@1:385363` — `@font-face `
- `font-family: KaTeX_Size3` — `` — `out/renderer/assets/styles-BBAJDbtu.css@1:385625` — `@font-face `
- `font-family: KaTeX_Size4` — `` — `out/renderer/assets/styles-BBAJDbtu.css@1:390706` — `@font-face `
- `font-family: KaTeX_Typewriter` — `` — `out/renderer/assets/styles-BBAJDbtu.css@1:390968` — `@font-face `
- `font-family: KaTeX_Main` — `.katex .textrm` — `out/renderer/assets/styles-BBAJDbtu.css@1:391808`
- `font-family: KaTeX_SansSerif` — `.katex .textsf` — `out/renderer/assets/styles-BBAJDbtu.css@1:391846`
- `font-family: KaTeX_Typewriter` — `.katex .texttt` — `out/renderer/assets/styles-BBAJDbtu.css@1:391889`
- `font-family: KaTeX_Math` — `.katex .mathnormal` — `out/renderer/assets/styles-BBAJDbtu.css@1:391937`
- `font-family: KaTeX_Main` — `.katex .mathit` — `out/renderer/assets/styles-BBAJDbtu.css@1:391993`
- `font-family: KaTeX_Main` — `.katex .mathbf` — `out/renderer/assets/styles-BBAJDbtu.css@1:392082`
- `font-family: KaTeX_Math` — `.katex .boldsymbol` — `out/renderer/assets/styles-BBAJDbtu.css@1:392140`
- `font-family: KaTeX_AMS` — `.katex .amsrm,.katex .mathbb,.katex .textbb` — `out/renderer/assets/styles-BBAJDbtu.css@1:392241`
- `font-family: KaTeX_Caligraphic` — `.katex .mathcal` — `out/renderer/assets/styles-BBAJDbtu.css@1:392279`
- `font-family: KaTeX_Fraktur` — `.katex .mathfrak,.katex .textfrak` — `out/renderer/assets/styles-BBAJDbtu.css@1:392343`
- `font-family: KaTeX_Fraktur` — `.katex .mathboldfrak,.katex .textboldfrak` — `out/renderer/assets/styles-BBAJDbtu.css@1:392411`
- `font-family: KaTeX_Typewriter` — `.katex .mathtt` — `out/renderer/assets/styles-BBAJDbtu.css@1:392468`
- `font-family: KaTeX_Script` — `.katex .mathscr,.katex .textscr` — `out/renderer/assets/styles-BBAJDbtu.css@1:392529`
- `font-family: KaTeX_SansSerif` — `.katex .mathsf,.katex .textsf` — `out/renderer/assets/styles-BBAJDbtu.css@1:392584`
- `font-family: KaTeX_SansSerif` — `.katex .mathboldsf,.katex .textboldsf` — `out/renderer/assets/styles-BBAJDbtu.css@1:392650`
- `font-family: KaTeX_SansSerif` — `.katex .mathitsf,.katex .mathsfit,.katex .textitsf` — `out/renderer/assets/styles-BBAJDbtu.css@1:392745`
- `font-family: KaTeX_Main` — `.katex .mainrm` — `out/renderer/assets/styles-BBAJDbtu.css@1:392806`
- `font-family: KaTeX_Size1` — `.katex .delimsizing.size1` — `out/renderer/assets/styles-BBAJDbtu.css@1:406123`
- `font-family: KaTeX_Size2` — `.katex .delimsizing.size2` — `out/renderer/assets/styles-BBAJDbtu.css@1:406173`
- `font-family: KaTeX_Size3` — `.katex .delimsizing.size3` — `out/renderer/assets/styles-BBAJDbtu.css@1:406223`
- `font-family: KaTeX_Size4` — `.katex .delimsizing.size4` — `out/renderer/assets/styles-BBAJDbtu.css@1:406273`
- `font-family: KaTeX_Size1` — `.katex .delimsizing.mult .delim-size1>span` — `out/renderer/assets/styles-BBAJDbtu.css@1:406340`
- `font-family: KaTeX_Size4` — `.katex .delimsizing.mult .delim-size4>span` — `out/renderer/assets/styles-BBAJDbtu.css@1:406407`
- `font-family: KaTeX_Size1` — `.katex .op-symbol.small-op` — `out/renderer/assets/styles-BBAJDbtu.css@1:406569`
- `font-family: KaTeX_Size2` — `.katex .op-symbol.large-op` — `out/renderer/assets/styles-BBAJDbtu.css@1:406620`
- `font-family: ZCode Han JP` — `` — `out/renderer/assets/styles-BBAJDbtu.css@1:431151` — `@font-face `
- `font-family: ZCode Han JP` — `` — `out/renderer/assets/styles-BBAJDbtu.css@1:431340` — `@font-face `
- `font-family: ZCode Han SC` — `` — `out/renderer/assets/styles-BBAJDbtu.css@1:431529` — `@font-face `
- `font-family: ZCode Han SC` — `` — `out/renderer/assets/styles-BBAJDbtu.css@1:431723` — `@font-face `
- `font-family: var(--font-sans)` — `html > body` — `out/plugin-sandbox/visualize.css@178:3`
- `font-family: var(--font-mono)` — `code:not(pre code)` — `out/plugin-sandbox/visualize.css@245:3`
- `font-family: var(--font-sans)` — `.btn, .nav-link, .form-check-input, .form-control, .form-range, .form-select` — `out/plugin-sandbox/visualize.css@529:3`
- `font-family: var(--font-sans)` — `.viz-carousel-controls` — `out/plugin-sandbox/visualize.css@714:3`

### E.2 `font-size`（226 条）

- `font-size: inherit` — `h1,h2,h3,h4,h5,h6` — `out/renderer/assets/styles-BBAJDbtu.css@1:25730` — `@layer base`
- `font-size: 1em` — `code,kbd,samp,pre` — `out/renderer/assets/styles-BBAJDbtu.css@1:26271` — `@layer base`
- `font-size: 80%` — `small` — `out/renderer/assets/styles-BBAJDbtu.css@1:26291` — `@layer base`
- `font-size: 75%` — `sub,sup` — `out/renderer/assets/styles-BBAJDbtu.css@1:26337` — `@layer base`
- `font-size: 1.25em` — `.prose :where([class~=lead]):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:37478` — `@layer utilities`
- `font-size: 2.25em` — `.prose :where(h1):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:40549` — `@layer utilities`
- `font-size: 1.5em` — `.prose :where(h2):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:40845` — `@layer utilities`
- `font-size: 1.25em` — `.prose :where(h3):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:41143` — `@layer utilities`
- `font-size: .875em` — `.prose :where(kbd):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:42237` — `@layer utilities`
- `font-size: .875em` — `.prose :where(code):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:42370` — `@layer utilities`
- `font-size: .875em` — `.prose :where(h2 code):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:42829` — `@layer utilities`
- `font-size: .9em` — `.prose :where(h3 code):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:42936` — `@layer utilities`
- `font-size: .875em` — `.prose :where(pre):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:43524` — `@layer utilities`
- `font-size: inherit` — `.prose :where(pre code):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:43704` — `@layer utilities`
- `font-size: .875em` — `.prose :where(table):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:44142` — `@layer utilities`
- `font-size: .875em` — `.prose :where(figcaption):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:45477` — `@layer utilities`
- `font-size: 1rem` — `.prose` — `out/renderer/assets/styles-BBAJDbtu.css@1:47110` — `@layer utilities`
- `font-size: .875rem` — `.prose-sm` — `out/renderer/assets/styles-BBAJDbtu.css@1:49767` — `@layer utilities`
- `font-size: 1.28571em` — `.prose-sm :where([class~=lead]):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:50053` — `@layer utilities`
- `font-size: 2.14286em` — `.prose-sm :where(h1):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:50357` — `@layer utilities`
- `font-size: 1.42857em` — `.prose-sm :where(h2):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:50503` — `@layer utilities`
- `font-size: 1.28571em` — `.prose-sm :where(h3):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:50658` — `@layer utilities`
- `font-size: .857143em` — `.prose-sm :where(kbd):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:51475` — `@layer utilities`
- `font-size: .857143em` — `.prose-sm :where(code):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:51571` — `@layer utilities`
- `font-size: .9em` — `.prose-sm :where(h2 code):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:51670` — `@layer utilities`
- `font-size: .888889em` — `.prose-sm :where(h3 code):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:51764` — `@layer utilities`
- `font-size: .857143em` — `.prose-sm :where(pre):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:52020` — `@layer utilities`
- `font-size: .857143em` — `.prose-sm :where(table):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:54207` — `@layer utilities`
- `font-size: .857143em` — `.prose-sm :where(figcaption):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:55410` — `@layer utilities`
- `font-size: var(--text-2xl)` — `.text-2xl` — `out/renderer/assets/styles-BBAJDbtu.css@1:155700` — `@layer utilities`
- `font-size: var(--text-3xl)` — `.text-3xl` — `out/renderer/assets/styles-BBAJDbtu.css@1:155795` — `@layer utilities`
- `font-size: var(--text-3xl)` — `.text-3xl\/\[1\.2\]` — `out/renderer/assets/styles-BBAJDbtu.css@1:155900` — `@layer utilities`
- `font-size: var(--v4-draft-greeting-font-size,30px)` — `.text-\[length\:var\(--v4-draft-greeting-font-size\,30px\)\]\/\[1\.2\]` — `out/renderer/assets/styles-BBAJDbtu.css@1:156013` — `@layer utilities`
- `font-size: var(--text-base)` — `.text-base` — `out/renderer/assets/styles-BBAJDbtu.css@1:156090` — `@layer utilities`
- `font-size: var(--text-lg)` — `.text-lg` — `out/renderer/assets/styles-BBAJDbtu.css@1:156186` — `@layer utilities`
- `font-size: var(--text-sm)` — `.text-sm` — `out/renderer/assets/styles-BBAJDbtu.css@1:156278` — `@layer utilities`
- `font-size: var(--text-ui-base)` — `.text-ui-base\/relaxed` — `out/renderer/assets/styles-BBAJDbtu.css@1:156384` — `@layer utilities`
- `font-size: var(--text-ui-settings-title)` — `.text-ui-settings-title` — `out/renderer/assets/styles-BBAJDbtu.css@1:156473` — `@layer utilities`
- `font-size: var(--text-ui-sm)` — `.text-ui-sm\/5` — `out/renderer/assets/styles-BBAJDbtu.css@1:156601` — `@layer utilities`
- `font-size: var(--text-ui-sm)` — `.text-ui-sm\/relaxed` — `out/renderer/assets/styles-BBAJDbtu.css@1:156687` — `@layer utilities`
- `font-size: var(--text-ui-xs)` — `.text-ui-xs\/relaxed` — `out/renderer/assets/styles-BBAJDbtu.css@1:156771` — `@layer utilities`
- `font-size: var(--text-xl)` — `.text-xl` — `out/renderer/assets/styles-BBAJDbtu.css@1:156843` — `@layer utilities`
- `font-size: var(--text-xl)` — `.text-xl\/\[1\.2\]` — `out/renderer/assets/styles-BBAJDbtu.css@1:156945` — `@layer utilities`
- `font-size: var(--text-xs)` — `.text-xs` — `out/renderer/assets/styles-BBAJDbtu.css@1:156995` — `@layer utilities`
- `font-size: .85em` — `.text-\[0\.85em\]` — `out/renderer/assets/styles-BBAJDbtu.css@1:157096` — `@layer utilities`
- `font-size: .92rem` — `.text-\[0\.92rem\]` — `out/renderer/assets/styles-BBAJDbtu.css@1:157131` — `@layer utilities`
- `font-size: .95em` — `.text-\[0\.95em\]` — `out/renderer/assets/styles-BBAJDbtu.css@1:157166` — `@layer utilities`
- `font-size: 7px` — `.text-\[7px\]` — `out/renderer/assets/styles-BBAJDbtu.css@1:157196` — `@layer utilities`
- `font-size: 8px` — `.text-\[8px\]` — `out/renderer/assets/styles-BBAJDbtu.css@1:157224` — `@layer utilities`
- `font-size: 10.5px` — `.text-\[10\.5px\]` — `out/renderer/assets/styles-BBAJDbtu.css@1:157256` — `@layer utilities`
- `font-size: 10px` — `.text-\[10px\]` — `out/renderer/assets/styles-BBAJDbtu.css@1:157288` — `@layer utilities`
- `font-size: 12.5px` — `.text-\[12\.5px\]` — `out/renderer/assets/styles-BBAJDbtu.css@1:157321` — `@layer utilities`
- `font-size: 16px` — `.text-\[16px\]` — `out/renderer/assets/styles-BBAJDbtu.css@1:157353` — `@layer utilities`
- `font-size: 30px` — `.text-\[30px\]` — `out/renderer/assets/styles-BBAJDbtu.css@1:157383` — `@layer utilities`
- `font-size: clamp(24px,7cqw,48px)` — `.text-\[clamp\(24px\,7cqw\,48px\)\]` — `out/renderer/assets/styles-BBAJDbtu.css@1:157434` — `@layer utilities`
- `font-size: var(--text-mobile-input-safe)` — `.text-mobile-input-safe` — `out/renderer/assets/styles-BBAJDbtu.css@1:157490` — `@layer utilities`
- `font-size: var(--text-ui-2xs)` — `.text-ui-2xs` — `out/renderer/assets/styles-BBAJDbtu.css@1:157543` — `@layer utilities`
- `font-size: var(--text-ui-base)` — `.text-ui-base` — `out/renderer/assets/styles-BBAJDbtu.css@1:157586` — `@layer utilities`
- `font-size: var(--text-ui-caption)` — `.text-ui-caption` — `out/renderer/assets/styles-BBAJDbtu.css@1:157633` — `@layer utilities`
- `font-size: var(--text-ui-lg)` — `.text-ui-lg` — `out/renderer/assets/styles-BBAJDbtu.css@1:157678` — `@layer utilities`
- `font-size: var(--text-ui-sm)` — `.text-ui-sm` — `out/renderer/assets/styles-BBAJDbtu.css@1:157718` — `@layer utilities`
- `font-size: var(--text-ui-xl)` — `.text-ui-xl` — `out/renderer/assets/styles-BBAJDbtu.css@1:157758` — `@layer utilities`
- `font-size: var(--text-ui-xs)` — `.text-ui-xs` — `out/renderer/assets/styles-BBAJDbtu.css@1:157798` — `@layer utilities`
- `font-size: var(--text-ui-base)` — `.group-data-\[size\=sm\]\/avatar\:text-ui-base:is(:where(.group\/avatar)[data-size=sm] *)` — `out/renderer/assets/styles-BBAJDbtu.css@1:217928` — `@layer utilities`
- `font-size: var(--text-ui-base)` — `.file\:text-ui-base\/relaxed::file-selector-button` — `out/renderer/assets/styles-BBAJDbtu.css@1:222884` — `@layer utilities`
- `font-size: var(--text-ui-base)` — `.file\:text-ui-base::file-selector-button` — `out/renderer/assets/styles-BBAJDbtu.css@1:222991` — `@layer utilities`
- `font-size: var(--text-ui-base)` — `.placeholder\:text-ui-base::placeholder` — `out/renderer/assets/styles-BBAJDbtu.css@1:223422` — `@layer utilities`
- `font-size: 13px` — `.before\:text-\[13px\]:before` — `out/renderer/assets/styles-BBAJDbtu.css@1:228745` — `@layer utilities`
- `font-size: var(--text-ui-xs)` — `:is(.\*\*\:data-\[slot\=kbd\]\:text-ui-xs *)[data-slot=kbd]` — `out/renderer/assets/styles-BBAJDbtu.css@1:279996` — `@layer utilities`
- `font-size: var(--text-mobile-input-safe)` — `.max-md\:text-mobile-input-safe` — `out/renderer/assets/styles-BBAJDbtu.css@1:296336` — `@media not all and (width>=48rem) \| @layer utilities`
- `font-size: var(--text-2xl)` — `.sm\:text-2xl` — `out/renderer/assets/styles-BBAJDbtu.css@1:301572` — `@media (width>=40rem) \| @layer utilities`
- `font-size: var(--text-ui-base)` — `.sm\:text-ui-base` — `out/renderer/assets/styles-BBAJDbtu.css@1:301675` — `@media (width>=40rem) \| @layer utilities`
- `font-size: var(--text-ui-lg)` — `.sm\:text-ui-lg` — `out/renderer/assets/styles-BBAJDbtu.css@1:301721` — `@media (width>=40rem) \| @layer utilities`
- `font-size: var(--text-ui-sm)` — `.sm\:text-ui-sm` — `out/renderer/assets/styles-BBAJDbtu.css@1:301765` — `@media (width>=40rem) \| @layer utilities`
- `font-size: var(--text-ui-base)` — `.md\:text-ui-base\/relaxed` — `out/renderer/assets/styles-BBAJDbtu.css@1:304503` — `@media (width>=48rem) \| @layer utilities`
- `font-size: var(--text-ui-base)` — `.md\:text-ui-base` — `out/renderer/assets/styles-BBAJDbtu.css@1:304586` — `@media (width>=48rem) \| @layer utilities`
- `font-size: var(--text-ui-settings-title-lg)` — `.lg\:text-ui-settings-title-lg` — `out/renderer/assets/styles-BBAJDbtu.css@1:306036` — `@media (width>=64rem) \| @layer utilities`
- `font-size: var(--text-lg)` — `.prose-h1\:text-lg :where(h1):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:327236` — `@layer utilities`
- `font-size: var(--text-ui-lg)` — `.prose-h1\:text-ui-lg :where(h1):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:327405` — `@layer utilities`
- `font-size: var(--text-ui-base)` — `.prose-h2\:text-ui-base :where(h2):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:327521` — `@layer utilities`
- `font-size: var(--text-ui-lg)` — `.prose-h2\:text-ui-lg :where(h2):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:327637` — `@layer utilities`
- `font-size: var(--text-ui-base)` — `.prose-h3\:text-ui-base :where(h3):not(:where([class~=not-prose],[class~=not-prose] *)),.prose-h4\:text-ui-base :where(h4):not(:where([class~=not-prose],[class~=not-prose] *)),.prose-h5\:text-ui-base :where(h5):not(:where([class~=not-prose],[class~=not-prose] *)),.prose-h6\:text-ui-base :where(h6):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:328017` — `@layer utilities`
- `font-size: var(--text-mobile-input-safe)` — `.compact-web\:text-mobile-input-safe:where(:root:not(.platform-mac-desktop,.platform-windows-desktop,.platform-linux-desktop) *)` — `out/renderer/assets/styles-BBAJDbtu.css@1:348854` — `@media not all and (width>=40rem) \| @layer utilities`
- `font-size: var(--text-ui-base)` — `:is(.\*\*\:\[\[cmdk-group-heading\]\]\:text-ui-base *)[cmdk-group-heading]` — `out/renderer/assets/styles-BBAJDbtu.css@1:360345` — `@layer utilities`
- `font-size: 1px` — `.katex .vlist-s` — `out/renderer/assets/styles-BBAJDbtu.css@1:393288`
- `font-size: 1em` — `.katex .fontsize-ensurer.reset-size1.size1,.katex .sizing.reset-size1.size1` — `out/renderer/assets/styles-BBAJDbtu.css@1:394687`
- `font-size: 1.2em` — `.katex .fontsize-ensurer.reset-size1.size2,.katex .sizing.reset-size1.size2` — `out/renderer/assets/styles-BBAJDbtu.css@1:394777`
- `font-size: 1.4em` — `.katex .fontsize-ensurer.reset-size1.size3,.katex .sizing.reset-size1.size3` — `out/renderer/assets/styles-BBAJDbtu.css@1:394869`
- `font-size: 1.6em` — `.katex .fontsize-ensurer.reset-size1.size4,.katex .sizing.reset-size1.size4` — `out/renderer/assets/styles-BBAJDbtu.css@1:394961`
- `font-size: 1.8em` — `.katex .fontsize-ensurer.reset-size1.size5,.katex .sizing.reset-size1.size5` — `out/renderer/assets/styles-BBAJDbtu.css@1:395053`
- `font-size: 2em` — `.katex .fontsize-ensurer.reset-size1.size6,.katex .sizing.reset-size1.size6` — `out/renderer/assets/styles-BBAJDbtu.css@1:395145`
- `font-size: 2.4em` — `.katex .fontsize-ensurer.reset-size1.size7,.katex .sizing.reset-size1.size7` — `out/renderer/assets/styles-BBAJDbtu.css@1:395235`
- `font-size: 2.88em` — `.katex .fontsize-ensurer.reset-size1.size8,.katex .sizing.reset-size1.size8` — `out/renderer/assets/styles-BBAJDbtu.css@1:395327`
- `font-size: 3.456em` — `.katex .fontsize-ensurer.reset-size1.size9,.katex .sizing.reset-size1.size9` — `out/renderer/assets/styles-BBAJDbtu.css@1:395420`
- `font-size: 4.148em` — `.katex .fontsize-ensurer.reset-size1.size10,.katex .sizing.reset-size1.size10` — `out/renderer/assets/styles-BBAJDbtu.css@1:395516`
- `font-size: 4.976em` — `.katex .fontsize-ensurer.reset-size1.size11,.katex .sizing.reset-size1.size11` — `out/renderer/assets/styles-BBAJDbtu.css@1:395612`
- `font-size: .833333em` — `.katex .fontsize-ensurer.reset-size2.size1,.katex .sizing.reset-size2.size1` — `out/renderer/assets/styles-BBAJDbtu.css@1:395706`
- `font-size: 1em` — `.katex .fontsize-ensurer.reset-size2.size2,.katex .sizing.reset-size2.size2` — `out/renderer/assets/styles-BBAJDbtu.css@1:395802`
- `font-size: 1.16667em` — `.katex .fontsize-ensurer.reset-size2.size3,.katex .sizing.reset-size2.size3` — `out/renderer/assets/styles-BBAJDbtu.css@1:395892`
- `font-size: 1.33333em` — `.katex .fontsize-ensurer.reset-size2.size4,.katex .sizing.reset-size2.size4` — `out/renderer/assets/styles-BBAJDbtu.css@1:395988`
- `font-size: 1.5em` — `.katex .fontsize-ensurer.reset-size2.size5,.katex .sizing.reset-size2.size5` — `out/renderer/assets/styles-BBAJDbtu.css@1:396084`
- `font-size: 1.66667em` — `.katex .fontsize-ensurer.reset-size2.size6,.katex .sizing.reset-size2.size6` — `out/renderer/assets/styles-BBAJDbtu.css@1:396176`
- `font-size: 2em` — `.katex .fontsize-ensurer.reset-size2.size7,.katex .sizing.reset-size2.size7` — `out/renderer/assets/styles-BBAJDbtu.css@1:396272`
- `font-size: 2.4em` — `.katex .fontsize-ensurer.reset-size2.size8,.katex .sizing.reset-size2.size8` — `out/renderer/assets/styles-BBAJDbtu.css@1:396362`
- `font-size: 2.88em` — `.katex .fontsize-ensurer.reset-size2.size9,.katex .sizing.reset-size2.size9` — `out/renderer/assets/styles-BBAJDbtu.css@1:396454`
- `font-size: 3.45667em` — `.katex .fontsize-ensurer.reset-size2.size10,.katex .sizing.reset-size2.size10` — `out/renderer/assets/styles-BBAJDbtu.css@1:396549`
- `font-size: 4.14667em` — `.katex .fontsize-ensurer.reset-size2.size11,.katex .sizing.reset-size2.size11` — `out/renderer/assets/styles-BBAJDbtu.css@1:396647`
- `font-size: .714286em` — `.katex .fontsize-ensurer.reset-size3.size1,.katex .sizing.reset-size3.size1` — `out/renderer/assets/styles-BBAJDbtu.css@1:396743`
- `font-size: .857143em` — `.katex .fontsize-ensurer.reset-size3.size2,.katex .sizing.reset-size3.size2` — `out/renderer/assets/styles-BBAJDbtu.css@1:396839`
- `font-size: 1em` — `.katex .fontsize-ensurer.reset-size3.size3,.katex .sizing.reset-size3.size3` — `out/renderer/assets/styles-BBAJDbtu.css@1:396935`
- `font-size: 1.14286em` — `.katex .fontsize-ensurer.reset-size3.size4,.katex .sizing.reset-size3.size4` — `out/renderer/assets/styles-BBAJDbtu.css@1:397025`
- `font-size: 1.28571em` — `.katex .fontsize-ensurer.reset-size3.size5,.katex .sizing.reset-size3.size5` — `out/renderer/assets/styles-BBAJDbtu.css@1:397121`
- `font-size: 1.42857em` — `.katex .fontsize-ensurer.reset-size3.size6,.katex .sizing.reset-size3.size6` — `out/renderer/assets/styles-BBAJDbtu.css@1:397217`
- `font-size: 1.71429em` — `.katex .fontsize-ensurer.reset-size3.size7,.katex .sizing.reset-size3.size7` — `out/renderer/assets/styles-BBAJDbtu.css@1:397313`
- `font-size: 2.05714em` — `.katex .fontsize-ensurer.reset-size3.size8,.katex .sizing.reset-size3.size8` — `out/renderer/assets/styles-BBAJDbtu.css@1:397409`
- `font-size: 2.46857em` — `.katex .fontsize-ensurer.reset-size3.size9,.katex .sizing.reset-size3.size9` — `out/renderer/assets/styles-BBAJDbtu.css@1:397505`
- `font-size: 2.96286em` — `.katex .fontsize-ensurer.reset-size3.size10,.katex .sizing.reset-size3.size10` — `out/renderer/assets/styles-BBAJDbtu.css@1:397603`
- `font-size: 3.55429em` — `.katex .fontsize-ensurer.reset-size3.size11,.katex .sizing.reset-size3.size11` — `out/renderer/assets/styles-BBAJDbtu.css@1:397701`
- `font-size: .625em` — `.katex .fontsize-ensurer.reset-size4.size1,.katex .sizing.reset-size4.size1` — `out/renderer/assets/styles-BBAJDbtu.css@1:397797`
- `font-size: .75em` — `.katex .fontsize-ensurer.reset-size4.size2,.katex .sizing.reset-size4.size2` — `out/renderer/assets/styles-BBAJDbtu.css@1:397890`
- `font-size: .875em` — `.katex .fontsize-ensurer.reset-size4.size3,.katex .sizing.reset-size4.size3` — `out/renderer/assets/styles-BBAJDbtu.css@1:397982`
- `font-size: 1em` — `.katex .fontsize-ensurer.reset-size4.size4,.katex .sizing.reset-size4.size4` — `out/renderer/assets/styles-BBAJDbtu.css@1:398075`
- `font-size: 1.125em` — `.katex .fontsize-ensurer.reset-size4.size5,.katex .sizing.reset-size4.size5` — `out/renderer/assets/styles-BBAJDbtu.css@1:398165`
- `font-size: 1.25em` — `.katex .fontsize-ensurer.reset-size4.size6,.katex .sizing.reset-size4.size6` — `out/renderer/assets/styles-BBAJDbtu.css@1:398259`
- `font-size: 1.5em` — `.katex .fontsize-ensurer.reset-size4.size7,.katex .sizing.reset-size4.size7` — `out/renderer/assets/styles-BBAJDbtu.css@1:398352`
- `font-size: 1.8em` — `.katex .fontsize-ensurer.reset-size4.size8,.katex .sizing.reset-size4.size8` — `out/renderer/assets/styles-BBAJDbtu.css@1:398444`
- `font-size: 2.16em` — `.katex .fontsize-ensurer.reset-size4.size9,.katex .sizing.reset-size4.size9` — `out/renderer/assets/styles-BBAJDbtu.css@1:398536`
- `font-size: 2.5925em` — `.katex .fontsize-ensurer.reset-size4.size10,.katex .sizing.reset-size4.size10` — `out/renderer/assets/styles-BBAJDbtu.css@1:398631`
- `font-size: 3.11em` — `.katex .fontsize-ensurer.reset-size4.size11,.katex .sizing.reset-size4.size11` — `out/renderer/assets/styles-BBAJDbtu.css@1:398728`
- `font-size: .555556em` — `.katex .fontsize-ensurer.reset-size5.size1,.katex .sizing.reset-size5.size1` — `out/renderer/assets/styles-BBAJDbtu.css@1:398821`
- `font-size: .666667em` — `.katex .fontsize-ensurer.reset-size5.size2,.katex .sizing.reset-size5.size2` — `out/renderer/assets/styles-BBAJDbtu.css@1:398917`
- `font-size: .777778em` — `.katex .fontsize-ensurer.reset-size5.size3,.katex .sizing.reset-size5.size3` — `out/renderer/assets/styles-BBAJDbtu.css@1:399013`
- `font-size: .888889em` — `.katex .fontsize-ensurer.reset-size5.size4,.katex .sizing.reset-size5.size4` — `out/renderer/assets/styles-BBAJDbtu.css@1:399109`
- `font-size: 1em` — `.katex .fontsize-ensurer.reset-size5.size5,.katex .sizing.reset-size5.size5` — `out/renderer/assets/styles-BBAJDbtu.css@1:399205`
- `font-size: 1.11111em` — `.katex .fontsize-ensurer.reset-size5.size6,.katex .sizing.reset-size5.size6` — `out/renderer/assets/styles-BBAJDbtu.css@1:399295`
- `font-size: 1.33333em` — `.katex .fontsize-ensurer.reset-size5.size7,.katex .sizing.reset-size5.size7` — `out/renderer/assets/styles-BBAJDbtu.css@1:399391`
- `font-size: 1.6em` — `.katex .fontsize-ensurer.reset-size5.size8,.katex .sizing.reset-size5.size8` — `out/renderer/assets/styles-BBAJDbtu.css@1:399487`
- `font-size: 1.92em` — `.katex .fontsize-ensurer.reset-size5.size9,.katex .sizing.reset-size5.size9` — `out/renderer/assets/styles-BBAJDbtu.css@1:399579`
- `font-size: 2.30444em` — `.katex .fontsize-ensurer.reset-size5.size10,.katex .sizing.reset-size5.size10` — `out/renderer/assets/styles-BBAJDbtu.css@1:399674`
- `font-size: 2.76444em` — `.katex .fontsize-ensurer.reset-size5.size11,.katex .sizing.reset-size5.size11` — `out/renderer/assets/styles-BBAJDbtu.css@1:399772`
- `font-size: .5em` — `.katex .fontsize-ensurer.reset-size6.size1,.katex .sizing.reset-size6.size1` — `out/renderer/assets/styles-BBAJDbtu.css@1:399868`
- `font-size: .6em` — `.katex .fontsize-ensurer.reset-size6.size2,.katex .sizing.reset-size6.size2` — `out/renderer/assets/styles-BBAJDbtu.css@1:399959`
- `font-size: .7em` — `.katex .fontsize-ensurer.reset-size6.size3,.katex .sizing.reset-size6.size3` — `out/renderer/assets/styles-BBAJDbtu.css@1:400050`
- `font-size: .8em` — `.katex .fontsize-ensurer.reset-size6.size4,.katex .sizing.reset-size6.size4` — `out/renderer/assets/styles-BBAJDbtu.css@1:400141`
- `font-size: .9em` — `.katex .fontsize-ensurer.reset-size6.size5,.katex .sizing.reset-size6.size5` — `out/renderer/assets/styles-BBAJDbtu.css@1:400232`
- `font-size: 1em` — `.katex .fontsize-ensurer.reset-size6.size6,.katex .sizing.reset-size6.size6` — `out/renderer/assets/styles-BBAJDbtu.css@1:400323`
- `font-size: 1.2em` — `.katex .fontsize-ensurer.reset-size6.size7,.katex .sizing.reset-size6.size7` — `out/renderer/assets/styles-BBAJDbtu.css@1:400413`
- `font-size: 1.44em` — `.katex .fontsize-ensurer.reset-size6.size8,.katex .sizing.reset-size6.size8` — `out/renderer/assets/styles-BBAJDbtu.css@1:400505`
- `font-size: 1.728em` — `.katex .fontsize-ensurer.reset-size6.size9,.katex .sizing.reset-size6.size9` — `out/renderer/assets/styles-BBAJDbtu.css@1:400598`
- `font-size: 2.074em` — `.katex .fontsize-ensurer.reset-size6.size10,.katex .sizing.reset-size6.size10` — `out/renderer/assets/styles-BBAJDbtu.css@1:400694`
- `font-size: 2.488em` — `.katex .fontsize-ensurer.reset-size6.size11,.katex .sizing.reset-size6.size11` — `out/renderer/assets/styles-BBAJDbtu.css@1:400790`
- `font-size: .416667em` — `.katex .fontsize-ensurer.reset-size7.size1,.katex .sizing.reset-size7.size1` — `out/renderer/assets/styles-BBAJDbtu.css@1:400884`
- `font-size: .5em` — `.katex .fontsize-ensurer.reset-size7.size2,.katex .sizing.reset-size7.size2` — `out/renderer/assets/styles-BBAJDbtu.css@1:400980`
- `font-size: .583333em` — `.katex .fontsize-ensurer.reset-size7.size3,.katex .sizing.reset-size7.size3` — `out/renderer/assets/styles-BBAJDbtu.css@1:401071`
- `font-size: .666667em` — `.katex .fontsize-ensurer.reset-size7.size4,.katex .sizing.reset-size7.size4` — `out/renderer/assets/styles-BBAJDbtu.css@1:401167`
- `font-size: .75em` — `.katex .fontsize-ensurer.reset-size7.size5,.katex .sizing.reset-size7.size5` — `out/renderer/assets/styles-BBAJDbtu.css@1:401263`
- `font-size: .833333em` — `.katex .fontsize-ensurer.reset-size7.size6,.katex .sizing.reset-size7.size6` — `out/renderer/assets/styles-BBAJDbtu.css@1:401355`
- `font-size: 1em` — `.katex .fontsize-ensurer.reset-size7.size7,.katex .sizing.reset-size7.size7` — `out/renderer/assets/styles-BBAJDbtu.css@1:401451`
- `font-size: 1.2em` — `.katex .fontsize-ensurer.reset-size7.size8,.katex .sizing.reset-size7.size8` — `out/renderer/assets/styles-BBAJDbtu.css@1:401541`
- `font-size: 1.44em` — `.katex .fontsize-ensurer.reset-size7.size9,.katex .sizing.reset-size7.size9` — `out/renderer/assets/styles-BBAJDbtu.css@1:401633`
- `font-size: 1.72833em` — `.katex .fontsize-ensurer.reset-size7.size10,.katex .sizing.reset-size7.size10` — `out/renderer/assets/styles-BBAJDbtu.css@1:401728`
- `font-size: 2.07333em` — `.katex .fontsize-ensurer.reset-size7.size11,.katex .sizing.reset-size7.size11` — `out/renderer/assets/styles-BBAJDbtu.css@1:401826`
- `font-size: .347222em` — `.katex .fontsize-ensurer.reset-size8.size1,.katex .sizing.reset-size8.size1` — `out/renderer/assets/styles-BBAJDbtu.css@1:401922`
- `font-size: .416667em` — `.katex .fontsize-ensurer.reset-size8.size2,.katex .sizing.reset-size8.size2` — `out/renderer/assets/styles-BBAJDbtu.css@1:402018`
- `font-size: .486111em` — `.katex .fontsize-ensurer.reset-size8.size3,.katex .sizing.reset-size8.size3` — `out/renderer/assets/styles-BBAJDbtu.css@1:402114`
- `font-size: .555556em` — `.katex .fontsize-ensurer.reset-size8.size4,.katex .sizing.reset-size8.size4` — `out/renderer/assets/styles-BBAJDbtu.css@1:402210`
- `font-size: .625em` — `.katex .fontsize-ensurer.reset-size8.size5,.katex .sizing.reset-size8.size5` — `out/renderer/assets/styles-BBAJDbtu.css@1:402306`
- `font-size: .694444em` — `.katex .fontsize-ensurer.reset-size8.size6,.katex .sizing.reset-size8.size6` — `out/renderer/assets/styles-BBAJDbtu.css@1:402399`
- `font-size: .833333em` — `.katex .fontsize-ensurer.reset-size8.size7,.katex .sizing.reset-size8.size7` — `out/renderer/assets/styles-BBAJDbtu.css@1:402495`
- `font-size: 1em` — `.katex .fontsize-ensurer.reset-size8.size8,.katex .sizing.reset-size8.size8` — `out/renderer/assets/styles-BBAJDbtu.css@1:402591`
- `font-size: 1.2em` — `.katex .fontsize-ensurer.reset-size8.size9,.katex .sizing.reset-size8.size9` — `out/renderer/assets/styles-BBAJDbtu.css@1:402681`
- `font-size: 1.44028em` — `.katex .fontsize-ensurer.reset-size8.size10,.katex .sizing.reset-size8.size10` — `out/renderer/assets/styles-BBAJDbtu.css@1:402775`
- `font-size: 1.72778em` — `.katex .fontsize-ensurer.reset-size8.size11,.katex .sizing.reset-size8.size11` — `out/renderer/assets/styles-BBAJDbtu.css@1:402873`
- `font-size: .289352em` — `.katex .fontsize-ensurer.reset-size9.size1,.katex .sizing.reset-size9.size1` — `out/renderer/assets/styles-BBAJDbtu.css@1:402969`
- `font-size: .347222em` — `.katex .fontsize-ensurer.reset-size9.size2,.katex .sizing.reset-size9.size2` — `out/renderer/assets/styles-BBAJDbtu.css@1:403065`
- `font-size: .405093em` — `.katex .fontsize-ensurer.reset-size9.size3,.katex .sizing.reset-size9.size3` — `out/renderer/assets/styles-BBAJDbtu.css@1:403161`
- `font-size: .462963em` — `.katex .fontsize-ensurer.reset-size9.size4,.katex .sizing.reset-size9.size4` — `out/renderer/assets/styles-BBAJDbtu.css@1:403257`
- `font-size: .520833em` — `.katex .fontsize-ensurer.reset-size9.size5,.katex .sizing.reset-size9.size5` — `out/renderer/assets/styles-BBAJDbtu.css@1:403353`
- `font-size: .578704em` — `.katex .fontsize-ensurer.reset-size9.size6,.katex .sizing.reset-size9.size6` — `out/renderer/assets/styles-BBAJDbtu.css@1:403449`
- `font-size: .694444em` — `.katex .fontsize-ensurer.reset-size9.size7,.katex .sizing.reset-size9.size7` — `out/renderer/assets/styles-BBAJDbtu.css@1:403545`
- `font-size: .833333em` — `.katex .fontsize-ensurer.reset-size9.size8,.katex .sizing.reset-size9.size8` — `out/renderer/assets/styles-BBAJDbtu.css@1:403641`
- `font-size: 1em` — `.katex .fontsize-ensurer.reset-size9.size9,.katex .sizing.reset-size9.size9` — `out/renderer/assets/styles-BBAJDbtu.css@1:403737`
- `font-size: 1.20023em` — `.katex .fontsize-ensurer.reset-size9.size10,.katex .sizing.reset-size9.size10` — `out/renderer/assets/styles-BBAJDbtu.css@1:403829`
- `font-size: 1.43981em` — `.katex .fontsize-ensurer.reset-size9.size11,.katex .sizing.reset-size9.size11` — `out/renderer/assets/styles-BBAJDbtu.css@1:403927`
- `font-size: .24108em` — `.katex .fontsize-ensurer.reset-size10.size1,.katex .sizing.reset-size10.size1` — `out/renderer/assets/styles-BBAJDbtu.css@1:404025`
- `font-size: .289296em` — `.katex .fontsize-ensurer.reset-size10.size2,.katex .sizing.reset-size10.size2` — `out/renderer/assets/styles-BBAJDbtu.css@1:404122`
- `font-size: .337512em` — `.katex .fontsize-ensurer.reset-size10.size3,.katex .sizing.reset-size10.size3` — `out/renderer/assets/styles-BBAJDbtu.css@1:404220`
- `font-size: .385728em` — `.katex .fontsize-ensurer.reset-size10.size4,.katex .sizing.reset-size10.size4` — `out/renderer/assets/styles-BBAJDbtu.css@1:404318`
- `font-size: .433944em` — `.katex .fontsize-ensurer.reset-size10.size5,.katex .sizing.reset-size10.size5` — `out/renderer/assets/styles-BBAJDbtu.css@1:404416`
- `font-size: .48216em` — `.katex .fontsize-ensurer.reset-size10.size6,.katex .sizing.reset-size10.size6` — `out/renderer/assets/styles-BBAJDbtu.css@1:404514`
- `font-size: .578592em` — `.katex .fontsize-ensurer.reset-size10.size7,.katex .sizing.reset-size10.size7` — `out/renderer/assets/styles-BBAJDbtu.css@1:404611`
- `font-size: .694311em` — `.katex .fontsize-ensurer.reset-size10.size8,.katex .sizing.reset-size10.size8` — `out/renderer/assets/styles-BBAJDbtu.css@1:404709`
- `font-size: .833173em` — `.katex .fontsize-ensurer.reset-size10.size9,.katex .sizing.reset-size10.size9` — `out/renderer/assets/styles-BBAJDbtu.css@1:404807`
- `font-size: 1em` — `.katex .fontsize-ensurer.reset-size10.size10,.katex .sizing.reset-size10.size10` — `out/renderer/assets/styles-BBAJDbtu.css@1:404907`
- `font-size: 1.19961em` — `.katex .fontsize-ensurer.reset-size10.size11,.katex .sizing.reset-size10.size11` — `out/renderer/assets/styles-BBAJDbtu.css@1:405001`
- `font-size: .200965em` — `.katex .fontsize-ensurer.reset-size11.size1,.katex .sizing.reset-size11.size1` — `out/renderer/assets/styles-BBAJDbtu.css@1:405099`
- `font-size: .241158em` — `.katex .fontsize-ensurer.reset-size11.size2,.katex .sizing.reset-size11.size2` — `out/renderer/assets/styles-BBAJDbtu.css@1:405197`
- `font-size: .281351em` — `.katex .fontsize-ensurer.reset-size11.size3,.katex .sizing.reset-size11.size3` — `out/renderer/assets/styles-BBAJDbtu.css@1:405295`
- `font-size: .321543em` — `.katex .fontsize-ensurer.reset-size11.size4,.katex .sizing.reset-size11.size4` — `out/renderer/assets/styles-BBAJDbtu.css@1:405393`
- `font-size: .361736em` — `.katex .fontsize-ensurer.reset-size11.size5,.katex .sizing.reset-size11.size5` — `out/renderer/assets/styles-BBAJDbtu.css@1:405491`
- `font-size: .401929em` — `.katex .fontsize-ensurer.reset-size11.size6,.katex .sizing.reset-size11.size6` — `out/renderer/assets/styles-BBAJDbtu.css@1:405589`
- `font-size: .482315em` — `.katex .fontsize-ensurer.reset-size11.size7,.katex .sizing.reset-size11.size7` — `out/renderer/assets/styles-BBAJDbtu.css@1:405687`
- `font-size: .578778em` — `.katex .fontsize-ensurer.reset-size11.size8,.katex .sizing.reset-size11.size8` — `out/renderer/assets/styles-BBAJDbtu.css@1:405785`
- `font-size: .694534em` — `.katex .fontsize-ensurer.reset-size11.size9,.katex .sizing.reset-size11.size9` — `out/renderer/assets/styles-BBAJDbtu.css@1:405883`
- `font-size: .833601em` — `.katex .fontsize-ensurer.reset-size11.size10,.katex .sizing.reset-size11.size10` — `out/renderer/assets/styles-BBAJDbtu.css@1:405983`
- `font-size: 1em` — `.katex .fontsize-ensurer.reset-size11.size11,.katex .sizing.reset-size11.size11` — `out/renderer/assets/styles-BBAJDbtu.css@1:406083`
- `font-size: var(--text-ui-lg)` — `.highspeed-sidebar-share-card__model` — `out/renderer/assets/styles-BBAJDbtu.css@1:419568`
- `font-size: var(--text-ui-base)` — `.highspeed-sidebar-share-card__description` — `out/renderer/assets/styles-BBAJDbtu.css@1:420340`
- `font-size: var(--text-ui-base)` — `.highspeed-sidebar-share-card__view` — `out/renderer/assets/styles-BBAJDbtu.css@1:420789`
- `font-size: 12px` — `.highspeed-share-dialog__benefit` — `out/renderer/assets/styles-BBAJDbtu.css@1:423125`
- `font-size: 11px` — `.highspeed-share-dialog__pill` — `out/renderer/assets/styles-BBAJDbtu.css@1:423424`
- `font-size: 52px` — `.highspeed-share-dialog__metric-value` — `out/renderer/assets/styles-BBAJDbtu.css@1:424129`
- `font-size: 24px` — `.highspeed-share-dialog__metric-suffix` — `out/renderer/assets/styles-BBAJDbtu.css@1:424263`
- `font-size: 13px` — `.highspeed-share-dialog__metric-label` — `out/renderer/assets/styles-BBAJDbtu.css@1:424409`
- `font-size: var(--font-size-normal)` — `html > body` — `out/plugin-sandbox/visualize.css@179:3`
- `font-size: var(--font-size-h1)` — `h1` — `out/plugin-sandbox/visualize.css@213:3`
- `font-size: var(--font-size-h2)` — `h2` — `out/plugin-sandbox/visualize.css@219:3`
- `font-size: var(--font-size-h3)` — `h3, h4, h5, h6` — `out/plugin-sandbox/visualize.css@228:3`
- `font-size: var(--font-size-small)` — `code:not(pre code)` — `out/plugin-sandbox/visualize.css@246:3`
- `font-size: var(--font-size-tooltip)` — `.tooltip` — `out/plugin-sandbox/visualize.css@399:3`
- `font-size: var(--font-size-h2)` — `.viz-stat-value` — `out/plugin-sandbox/visualize.css@420:3`
- `font-size: var(--font-size-small)` — `small, .text-small, .viz-badge` — `out/plugin-sandbox/visualize.css@479:3`
- `font-size: var(--font-size-normal)` — `.btn, .nav-link, .form-check-input, .form-control, .form-range, .form-select` — `out/plugin-sandbox/visualize.css@530:3`
- `font-size: 13px` — `.viz-carousel-controls` — `out/plugin-sandbox/visualize.css@716:3`
- `font-size: var(--font-size-small)` — `.viz-carousel-options > button` — `out/plugin-sandbox/visualize.css@839:3`
- `font-size: max(16px, var(--font-size-normal))` — `.form-control,   .form-select` — `out/plugin-sandbox/visualize.css@1238:5` — `@media (pointer: coarse)`

### E.3 `line-height`（86 条）

- `line-height: 1.5` — `html,:host` — `out/renderer/assets/styles-BBAJDbtu.css@1:25225` — `@layer base`
- `line-height: 0` — `sub,sup` — `out/renderer/assets/styles-BBAJDbtu.css@1:26351` — `@layer base`
- `line-height: 1` — `::-webkit-calendar-picker-indicator` — `out/renderer/assets/styles-BBAJDbtu.css@1:28286` — `@layer base`
- `line-height: 1.6` — `.prose :where([class~=lead]):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:37495` — `@layer utilities`
- `line-height: 1.11111` — `.prose :where(h1):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:40582` — `@layer utilities`
- `line-height: 1.33333` — `.prose :where(h2):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:40877` — `@layer utilities`
- `line-height: 1.6` — `.prose :where(h3):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:41176` — `@layer utilities`
- `line-height: 1.5` — `.prose :where(h4):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:41454` — `@layer utilities`
- `line-height: 1.71429` — `.prose :where(pre):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:43557` — `@layer utilities`
- `line-height: inherit` — `.prose :where(pre code):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:43742` — `@layer utilities`
- `line-height: 1.71429` — `.prose :where(table):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:44159` — `@layer utilities`
- `line-height: 1.42857` — `.prose :where(figcaption):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:45494` — `@layer utilities`
- `line-height: 1.75` — `.prose` — `out/renderer/assets/styles-BBAJDbtu.css@1:47125` — `@layer utilities`
- `line-height: 1.71429` — `.prose-sm` — `out/renderer/assets/styles-BBAJDbtu.css@1:49785` — `@layer utilities`
- `line-height: 1.55556` — `.prose-sm :where([class~=lead]):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:50073` — `@layer utilities`
- `line-height: 1.2` — `.prose-sm :where(h1):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:50377` — `@layer utilities`
- `line-height: 1.4` — `.prose-sm :where(h2):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:50523` — `@layer utilities`
- `line-height: 1.55556` — `.prose-sm :where(h3):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:50678` — `@layer utilities`
- `line-height: 1.42857` — `.prose-sm :where(h4):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:50817` — `@layer utilities`
- `line-height: 1.66667` — `.prose-sm :where(pre):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:52040` — `@layer utilities`
- `line-height: 1.5` — `.prose-sm :where(table):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:54227` — `@layer utilities`
- `line-height: 1.33333` — `.prose-sm :where(figcaption):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:55430` — `@layer utilities`
- `line-height: var(--tw-leading,var(--text-2xl--line-height))` — `.text-2xl` — `out/renderer/assets/styles-BBAJDbtu.css@1:155726` — `@layer utilities`
- `line-height: var(--tw-leading,var(--text-3xl--line-height))` — `.text-3xl` — `out/renderer/assets/styles-BBAJDbtu.css@1:155821` — `@layer utilities`
- `line-height: 1.2` — `.text-3xl\/\[1\.2\]` — `out/renderer/assets/styles-BBAJDbtu.css@1:155926` — `@layer utilities`
- `line-height: 1.2` — `.text-\[length\:var\(--v4-draft-greeting-font-size\,30px\)\]\/\[1\.2\]` — `out/renderer/assets/styles-BBAJDbtu.css@1:156063` — `@layer utilities`
- `line-height: var(--tw-leading,var(--text-base--line-height))` — `.text-base` — `out/renderer/assets/styles-BBAJDbtu.css@1:156117` — `@layer utilities`
- `line-height: var(--tw-leading,var(--text-lg--line-height))` — `.text-lg` — `out/renderer/assets/styles-BBAJDbtu.css@1:156211` — `@layer utilities`
- `line-height: var(--tw-leading,var(--text-sm--line-height))` — `.text-sm` — `out/renderer/assets/styles-BBAJDbtu.css@1:156303` — `@layer utilities`
- `line-height: var(--leading-relaxed)` — `.text-ui-base\/relaxed` — `out/renderer/assets/styles-BBAJDbtu.css@1:156414` — `@layer utilities`
- `line-height: var(--tw-leading,var(--text-ui-settings-title--line-height))` — `.text-ui-settings-title` — `out/renderer/assets/styles-BBAJDbtu.css@1:156513` — `@layer utilities`
- `line-height: calc(var(--spacing) * 5)` — `.text-ui-sm\/5` — `out/renderer/assets/styles-BBAJDbtu.css@1:156629` — `@layer utilities`
- `line-height: var(--leading-relaxed)` — `.text-ui-sm\/relaxed` — `out/renderer/assets/styles-BBAJDbtu.css@1:156715` — `@layer utilities`
- `line-height: var(--leading-relaxed)` — `.text-ui-xs\/relaxed` — `out/renderer/assets/styles-BBAJDbtu.css@1:156799` — `@layer utilities`
- `line-height: var(--tw-leading,var(--text-xl--line-height))` — `.text-xl` — `out/renderer/assets/styles-BBAJDbtu.css@1:156868` — `@layer utilities`
- `line-height: 1.2` — `.text-xl\/\[1\.2\]` — `out/renderer/assets/styles-BBAJDbtu.css@1:156970` — `@layer utilities`
- `line-height: var(--tw-leading,var(--text-xs--line-height))` — `.text-xs` — `out/renderer/assets/styles-BBAJDbtu.css@1:157020` — `@layer utilities`
- `line-height: calc(var(--spacing) * 3)` — `.leading-3` — `out/renderer/assets/styles-BBAJDbtu.css@1:157875` — `@layer utilities`
- `line-height: calc(var(--spacing) * 4)` — `.leading-4` — `out/renderer/assets/styles-BBAJDbtu.css@1:157961` — `@layer utilities`
- `line-height: calc(var(--spacing) * 4.5)` — `.leading-4\.5` — `out/renderer/assets/styles-BBAJDbtu.css@1:158052` — `@layer utilities`
- `line-height: calc(var(--spacing) * 5)` — `.leading-5` — `out/renderer/assets/styles-BBAJDbtu.css@1:158140` — `@layer utilities`
- `line-height: calc(var(--spacing) * 6)` — `.leading-6` — `out/renderer/assets/styles-BBAJDbtu.css@1:158226` — `@layer utilities`
- `line-height: calc(var(--spacing) * 7)` — `.leading-7` — `out/renderer/assets/styles-BBAJDbtu.css@1:158312` — `@layer utilities`
- `line-height: 1.5` — `.leading-\[1\.5\]` — `out/renderer/assets/styles-BBAJDbtu.css@1:158384` — `@layer utilities`
- `line-height: 1.6` — `.leading-\[1\.6\]` — `out/renderer/assets/styles-BBAJDbtu.css@1:158435` — `@layer utilities`
- `line-height: 1.15` — `.leading-\[1\.15\]` — `out/renderer/assets/styles-BBAJDbtu.css@1:158488` — `@layer utilities`
- `line-height: 1.25` — `.leading-\[1\.25\]` — `out/renderer/assets/styles-BBAJDbtu.css@1:158542` — `@layer utilities`
- `line-height: 1.75` — `.leading-\[1\.75\]` — `out/renderer/assets/styles-BBAJDbtu.css@1:158596` — `@layer utilities`
- `line-height: 17px` — `.leading-\[17px\]` — `out/renderer/assets/styles-BBAJDbtu.css@1:158649` — `@layer utilities`
- `line-height: 18px` — `.leading-\[18px\]` — `out/renderer/assets/styles-BBAJDbtu.css@1:158702` — `@layer utilities`
- `line-height: 26px` — `.leading-\[26px\]` — `out/renderer/assets/styles-BBAJDbtu.css@1:158755` — `@layer utilities`
- `line-height: 34px` — `.leading-\[34px\]` — `out/renderer/assets/styles-BBAJDbtu.css@1:158808` — `@layer utilities`
- `line-height: inherit` — `.leading-\[inherit\]` — `out/renderer/assets/styles-BBAJDbtu.css@1:158867` — `@layer utilities`
- `line-height: 1` — `.leading-none` — `out/renderer/assets/styles-BBAJDbtu.css@1:158916` — `@layer utilities`
- `line-height: var(--leading-normal)` — `.leading-normal` — `out/renderer/assets/styles-BBAJDbtu.css@1:158981` — `@layer utilities`
- `line-height: var(--leading-relaxed)` — `.leading-relaxed` — `out/renderer/assets/styles-BBAJDbtu.css@1:159068` — `@layer utilities`
- `line-height: var(--leading-snug)` — `.leading-snug` — `out/renderer/assets/styles-BBAJDbtu.css@1:159150` — `@layer utilities`
- `line-height: var(--leading-tight)` — `.leading-tight` — `out/renderer/assets/styles-BBAJDbtu.css@1:159231` — `@layer utilities`
- `line-height: var(--leading-relaxed)` — `.file\:text-ui-base\/relaxed::file-selector-button` — `out/renderer/assets/styles-BBAJDbtu.css@1:222914` — `@layer utilities`
- `line-height: var(--tw-leading,var(--text-2xl--line-height))` — `.sm\:text-2xl` — `out/renderer/assets/styles-BBAJDbtu.css@1:301598` — `@media (width>=40rem) \| @layer utilities`
- `line-height: calc(var(--spacing) * 5)` — `.sm\:leading-5` — `out/renderer/assets/styles-BBAJDbtu.css@1:301846` — `@media (width>=40rem) \| @layer utilities`
- `line-height: calc(var(--spacing) * 6)` — `.sm\:leading-6` — `out/renderer/assets/styles-BBAJDbtu.css@1:301936` — `@media (width>=40rem) \| @layer utilities`
- `line-height: var(--leading-relaxed)` — `.md\:text-ui-base\/relaxed` — `out/renderer/assets/styles-BBAJDbtu.css@1:304533` — `@media (width>=48rem) \| @layer utilities`
- `line-height: calc(var(--spacing) * 5)` — `.md\:leading-5` — `out/renderer/assets/styles-BBAJDbtu.css@1:304669` — `@media (width>=48rem) \| @layer utilities`
- `line-height: var(--leading-relaxed)` — `.md\:leading-relaxed` — `out/renderer/assets/styles-BBAJDbtu.css@1:304763` — `@media (width>=48rem) \| @layer utilities`
- `line-height: var(--tw-leading,var(--text-ui-settings-title-lg--line-height))` — `.lg\:text-ui-settings-title-lg` — `out/renderer/assets/styles-BBAJDbtu.css@1:306079` — `@media (width>=64rem) \| @layer utilities`
- `line-height: var(--tw-leading,var(--text-lg--line-height))` — `.prose-h1\:text-lg :where(h1):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:327261` — `@layer utilities`
- `line-height: normal` — `.xterm-char-measure-element` — `out/renderer/assets/styles-BBAJDbtu.css@1:378640`
- `line-height: 0` — `.katex .smash` — `out/renderer/assets/styles-BBAJDbtu.css@1:393883`
- `line-height: 22px` — `.highspeed-sidebar-share-card__model` — `out/renderer/assets/styles-BBAJDbtu.css@1:419697`
- `line-height: 20px` — `.highspeed-sidebar-share-card__description` — `out/renderer/assets/styles-BBAJDbtu.css@1:420412`
- `line-height: 20px` — `.highspeed-sidebar-share-card__view` — `out/renderer/assets/styles-BBAJDbtu.css@1:420898`
- `line-height: 1.5` — `.highspeed-share-dialog__benefit` — `out/renderer/assets/styles-BBAJDbtu.css@1:423140`
- `line-height: 16px` — `.highspeed-share-dialog__pill` — `out/renderer/assets/styles-BBAJDbtu.css@1:423439`
- `line-height: .95` — `.highspeed-share-dialog__metric-value` — `out/renderer/assets/styles-BBAJDbtu.css@1:424160`
- `line-height: var(--line-height-normal)` — `html > body` — `out/plugin-sandbox/visualize.css@181:3`
- `line-height: 1.25` — `h1` — `out/plugin-sandbox/visualize.css@215:3`
- `line-height: 1.25` — `h2` — `out/plugin-sandbox/visualize.css@221:3`
- `line-height: 1.3` — `h3, h4, h5, h6` — `out/plugin-sandbox/visualize.css@230:3`
- `line-height: var(--line-height-tooltip)` — `.tooltip` — `out/plugin-sandbox/visualize.css@400:3`
- `line-height: 1.25` — `.viz-stat-value` — `out/plugin-sandbox/visualize.css@422:3`
- `line-height: var(--line-height-small)` — `small, .text-small, .viz-badge` — `out/plugin-sandbox/visualize.css@480:3`
- `line-height: var(--line-height-normal)` — `.btn, .nav-link, .form-check-input, .form-control, .form-range, .form-select` — `out/plugin-sandbox/visualize.css@532:3`
- `line-height: 1` — `.btn:is(.btn-xs, .btn-sm, .btn-lg)` — `out/plugin-sandbox/visualize.css@639:3`
- `line-height: 18px` — `.viz-carousel-controls` — `out/plugin-sandbox/visualize.css@718:3`
- `line-height: 1` — `.textLayer` — `out/renderer/assets/pdf-viewer-Dgb4oCkS.css@1:593`

### E.4 `font-weight`（75 条）

- `font-weight: inherit` — `h1,h2,h3,h4,h5,h6` — `out/renderer/assets/styles-BBAJDbtu.css@1:25748` — `@layer base`
- `font-weight: bolder` — `b,strong` — `out/renderer/assets/styles-BBAJDbtu.css@1:25945` — `@layer base`
- `font-weight: bolder` — `:where(select:is([multiple],[size])) optgroup` — `out/renderer/assets/styles-BBAJDbtu.css@1:27145` — `@layer base`
- `font-weight: 500` — `.prose :where(a):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:37609` — `@layer utilities`
- `font-weight: 600` — `.prose :where(strong):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:37753` — `@layer utilities`
- `font-weight: 400` — `.prose :where(ol>li):not(:where([class~=not-prose],[class~=not-prose] *))::marker` — `out/renderer/assets/styles-BBAJDbtu.css@1:39435` — `@layer utilities`
- `font-weight: 600` — `.prose :where(dt):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:39683` — `@layer utilities`
- `font-weight: 500` — `.prose :where(blockquote):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:40153` — `@layer utilities`
- `font-weight: 800` — `.prose :where(h1):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:40566` — `@layer utilities`
- `font-weight: 900` — `.prose :where(h1 strong):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:40694` — `@layer utilities`
- `font-weight: 700` — `.prose :where(h2):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:40861` — `@layer utilities`
- `font-weight: 800` — `.prose :where(h2 strong):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:40989` — `@layer utilities`
- `font-weight: 600` — `.prose :where(h3):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:41160` — `@layer utilities`
- `font-weight: 700` — `.prose :where(h3 strong):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:41284` — `@layer utilities`
- `font-weight: 600` — `.prose :where(h4):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:41438` — `@layer utilities`
- `font-weight: 700` — `.prose :where(h4 strong):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:41562` — `@layer utilities`
- `font-weight: 500` — `.prose :where(kbd):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:42254` — `@layer utilities`
- `font-weight: 600` — `.prose :where(code):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:42387` — `@layer utilities`
- `font-weight: 400` — `.prose :where(pre):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:43541` — `@layer utilities`
- `font-weight: inherit` — `.prose :where(pre code):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:43670` — `@layer utilities`
- `font-weight: 600` — `.prose :where(thead th):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:44539` — `@layer utilities`
- `font-weight: var(--font-weight-bold)` — `.font-bold` — `out/renderer/assets/styles-BBAJDbtu.css@1:159316` — `@layer utilities`
- `font-weight: var(--font-weight-medium)` — `.font-medium` — `out/renderer/assets/styles-BBAJDbtu.css@1:159408` — `@layer utilities`
- `font-weight: var(--font-weight-normal)` — `.font-normal` — `out/renderer/assets/styles-BBAJDbtu.css@1:159502` — `@layer utilities`
- `font-weight: var(--font-weight-semibold)` — `.font-semibold` — `out/renderer/assets/styles-BBAJDbtu.css@1:159600` — `@layer utilities`
- `font-weight: var(--font-weight-medium)` — `.file\:font-medium::file-selector-button` — `out/renderer/assets/styles-BBAJDbtu.css@1:223105` — `@layer utilities`
- `font-weight: var(--font-weight-semibold)` — `.prose-headings\:font-semibold :where(h1,h2,h3,h4,h5,h6,th):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:326926` — `@layer utilities`
- `font-weight: var(--font-weight-medium)` — `:is(.\*\*\:\[\[cmdk-group-heading\]\]\:font-medium *)[cmdk-group-heading]` — `out/renderer/assets/styles-BBAJDbtu.css@1:360492` — `@layer utilities`
- `font-weight: var(--font-weight-normal)` — `.\[\&\>span\]\:font-normal>span` — `out/renderer/assets/styles-BBAJDbtu.css@1:371247` — `@layer utilities`
- `font-weight: 400` — `` — `out/renderer/assets/styles-BBAJDbtu.css@1:381154` — `@font-face `
- `font-weight: 700` — `` — `out/renderer/assets/styles-BBAJDbtu.css@1:381416` — `@font-face `
- `font-weight: 400` — `` — `out/renderer/assets/styles-BBAJDbtu.css@1:381693` — `@font-face `
- `font-weight: 700` — `` — `out/renderer/assets/styles-BBAJDbtu.css@1:381975` — `@font-face `
- `font-weight: 400` — `` — `out/renderer/assets/styles-BBAJDbtu.css@1:382236` — `@font-face `
- `font-weight: 700` — `` — `out/renderer/assets/styles-BBAJDbtu.css@1:382503` — `@font-face `
- `font-weight: 700` — `` — `out/renderer/assets/styles-BBAJDbtu.css@1:382752` — `@font-face `
- `font-weight: 400` — `` — `out/renderer/assets/styles-BBAJDbtu.css@1:383019` — `@font-face `
- `font-weight: 400` — `` — `out/renderer/assets/styles-BBAJDbtu.css@1:383274` — `@font-face `
- `font-weight: 700` — `` — `out/renderer/assets/styles-BBAJDbtu.css@1:383532` — `@font-face `
- `font-weight: 400` — `` — `out/renderer/assets/styles-BBAJDbtu.css@1:383799` — `@font-face `
- `font-weight: 700` — `` — `out/renderer/assets/styles-BBAJDbtu.css@1:384059` — `@font-face `
- `font-weight: 400` — `` — `out/renderer/assets/styles-BBAJDbtu.css@1:384328` — `@font-face `
- `font-weight: 400` — `` — `out/renderer/assets/styles-BBAJDbtu.css@1:384603` — `@font-face `
- `font-weight: 400` — `` — `out/renderer/assets/styles-BBAJDbtu.css@1:384878` — `@font-face `
- `font-weight: 400` — `` — `out/renderer/assets/styles-BBAJDbtu.css@1:385143` — `@font-face `
- `font-weight: 400` — `` — `out/renderer/assets/styles-BBAJDbtu.css@1:385405` — `@font-face `
- `font-weight: 400` — `` — `out/renderer/assets/styles-BBAJDbtu.css@1:385667` — `@font-face `
- `font-weight: 400` — `` — `out/renderer/assets/styles-BBAJDbtu.css@1:390748` — `@font-face `
- `font-weight: 400` — `` — `out/renderer/assets/styles-BBAJDbtu.css@1:391015` — `@font-face `
- `font-weight: 700` — `.katex .textbf` — `out/renderer/assets/styles-BBAJDbtu.css@1:391744`
- `font-weight: 700` — `.katex .mathbf` — `out/renderer/assets/styles-BBAJDbtu.css@1:392105`
- `font-weight: 700` — `.katex .boldsymbol` — `out/renderer/assets/styles-BBAJDbtu.css@1:392181`
- `font-weight: 700` — `.katex .mathboldfrak,.katex .textboldfrak` — `out/renderer/assets/styles-BBAJDbtu.css@1:392437`
- `font-weight: 700` — `.katex .mathboldsf,.katex .textboldsf` — `out/renderer/assets/styles-BBAJDbtu.css@1:392678`
- `font-weight: 600` — `.highspeed-sidebar-share-card__model` — `out/renderer/assets/styles-BBAJDbtu.css@1:419681`
- `font-weight: 400` — `.highspeed-sidebar-share-card__view` — `out/renderer/assets/styles-BBAJDbtu.css@1:420882`
- `font-weight: 500` — `.highspeed-share-dialog__metric-value` — `out/renderer/assets/styles-BBAJDbtu.css@1:424144`
- `font-weight: 300` — `.highspeed-share-dialog__metric-label` — `out/renderer/assets/styles-BBAJDbtu.css@1:424424`
- `font-weight: 500` — `.highspeed-share-dialog__stats-label` — `out/renderer/assets/styles-BBAJDbtu.css@1:425019`
- `font-weight: 500` — `.highspeed-share-dialog__saved` — `out/renderer/assets/styles-BBAJDbtu.css@1:425184`
- `font-weight: 400` — `` — `out/renderer/assets/styles-BBAJDbtu.css@1:431176` — `@font-face `
- `font-weight: 700` — `` — `out/renderer/assets/styles-BBAJDbtu.css@1:431365` — `@font-face `
- `font-weight: 400` — `` — `out/renderer/assets/styles-BBAJDbtu.css@1:431554` — `@font-face `
- `font-weight: 700` — `` — `out/renderer/assets/styles-BBAJDbtu.css@1:431748` — `@font-face `
- `font-weight: var(--font-weight-normal)` — `html > body` — `out/plugin-sandbox/visualize.css@180:3`
- `font-weight: var(--font-weight-medium, 500)` — `a` — `out/plugin-sandbox/visualize.css@191:3`
- `font-weight: var(--font-weight-medium)` — `h1` — `out/plugin-sandbox/visualize.css@214:3`
- `font-weight: var(--font-weight-medium)` — `h2` — `out/plugin-sandbox/visualize.css@220:3`
- `font-weight: var(--font-weight-medium)` — `h3, h4, h5, h6` — `out/plugin-sandbox/visualize.css@229:3`
- `font-weight: var(--font-weight-medium)` — `b, strong, th` — `out/plugin-sandbox/visualize.css@236:3`
- `font-weight: 600` — `.table :is(caption, thead th)` — `out/plugin-sandbox/visualize.css@285:3`
- `font-weight: var(--font-weight-medium)` — `.viz-stat-value` — `out/plugin-sandbox/visualize.css@421:3`
- `font-weight: var(--font-weight-medium)` — `.viz-badge` — `out/plugin-sandbox/visualize.css@473:3`
- `font-weight: var(--font-weight-normal)` — `.btn, .nav-link, .form-check-input, .form-control, .form-range, .form-select` — `out/plugin-sandbox/visualize.css@531:3`
- `font-weight: var(--font-weight-normal)` — `.viz-carousel-controls` — `out/plugin-sandbox/visualize.css@717:3`

### E.5 `letter-spacing`（17 条）

- `letter-spacing: inherit` — `button,input,select,optgroup,textarea` — `out/renderer/assets/styles-BBAJDbtu.css@1:26829` — `@layer base`
- `letter-spacing: inherit` — `::file-selector-button` — `out/renderer/assets/styles-BBAJDbtu.css@1:27013` — `@layer base`
- `letter-spacing: -.005em` — `.tracking-\[-0\.005em\]` — `out/renderer/assets/styles-BBAJDbtu.css@1:159686` — `@layer utilities`
- `letter-spacing: -.08px` — `.tracking-\[-0\.08px\]` — `out/renderer/assets/styles-BBAJDbtu.css@1:159753` — `@layer utilities`
- `letter-spacing: -.12px` — `.tracking-\[-0\.12px\]` — `out/renderer/assets/styles-BBAJDbtu.css@1:159819` — `@layer utilities`
- `letter-spacing: -.18px` — `.tracking-\[-0\.18px\]` — `out/renderer/assets/styles-BBAJDbtu.css@1:159885` — `@layer utilities`
- `letter-spacing: -.035em` — `.tracking-\[-0\.035em\]` — `out/renderer/assets/styles-BBAJDbtu.css@1:159953` — `@layer utilities`
- `letter-spacing: .08em` — `.tracking-\[0\.08em\]` — `out/renderer/assets/styles-BBAJDbtu.css@1:160018` — `@layer utilities`
- `letter-spacing: .114px` — `.tracking-\[0\.114px\]` — `out/renderer/assets/styles-BBAJDbtu.css@1:160083` — `@layer utilities`
- `letter-spacing: var(--tracking-normal)` — `.tracking-normal` — `out/renderer/assets/styles-BBAJDbtu.css@1:160159` — `@layer utilities`
- `letter-spacing: var(--tracking-tight)` — `.tracking-tight` — `out/renderer/assets/styles-BBAJDbtu.css@1:160249` — `@layer utilities`
- `letter-spacing: var(--tracking-wf-label)` — `.tracking-wf-label` — `out/renderer/assets/styles-BBAJDbtu.css@1:160344` — `@layer utilities`
- `letter-spacing: var(--tracking-wide)` — `.tracking-wide` — `out/renderer/assets/styles-BBAJDbtu.css@1:160434` — `@layer utilities`
- `letter-spacing: var(--tracking-widest)` — `.tracking-widest` — `out/renderer/assets/styles-BBAJDbtu.css@1:160524` — `@layer utilities`
- `letter-spacing: var(--tracking-tight)` — `.prose-headings\:tracking-tight :where(h1,h2,h3,h4,h5,h6,th):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:327116` — `@layer utilities`
- `letter-spacing: -.09em` — `.highspeed-share-dialog__metric-value` — `out/renderer/assets/styles-BBAJDbtu.css@1:424107`
- `letter-spacing: normal` — `.highspeed-share-dialog__metric-suffix` — `out/renderer/assets/styles-BBAJDbtu.css@1:424241`

### E.6 `font-style`（29 条）

- `font-style: italic` — `.prose :where(blockquote):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:40135` — `@layer utilities`
- `font-style: italic` — `.italic` — `out/renderer/assets/styles-BBAJDbtu.css@1:171912` — `@layer utilities`
- `font-style: normal` — `` — `out/renderer/assets/styles-BBAJDbtu.css@1:381136` — `@font-face `
- `font-style: normal` — `` — `out/renderer/assets/styles-BBAJDbtu.css@1:381398` — `@font-face `
- `font-style: normal` — `` — `out/renderer/assets/styles-BBAJDbtu.css@1:381675` — `@font-face `
- `font-style: normal` — `` — `out/renderer/assets/styles-BBAJDbtu.css@1:381957` — `@font-face `
- `font-style: normal` — `` — `out/renderer/assets/styles-BBAJDbtu.css@1:382218` — `@font-face `
- `font-style: normal` — `` — `out/renderer/assets/styles-BBAJDbtu.css@1:382485` — `@font-face `
- `font-style: italic` — `` — `out/renderer/assets/styles-BBAJDbtu.css@1:382734` — `@font-face `
- `font-style: italic` — `` — `out/renderer/assets/styles-BBAJDbtu.css@1:383001` — `@font-face `
- `font-style: normal` — `` — `out/renderer/assets/styles-BBAJDbtu.css@1:383256` — `@font-face `
- `font-style: italic` — `` — `out/renderer/assets/styles-BBAJDbtu.css@1:383514` — `@font-face `
- `font-style: italic` — `` — `out/renderer/assets/styles-BBAJDbtu.css@1:383781` — `@font-face `
- `font-style: normal` — `` — `out/renderer/assets/styles-BBAJDbtu.css@1:384041` — `@font-face `
- `font-style: italic` — `` — `out/renderer/assets/styles-BBAJDbtu.css@1:384310` — `@font-face `
- `font-style: normal` — `` — `out/renderer/assets/styles-BBAJDbtu.css@1:384585` — `@font-face `
- `font-style: normal` — `` — `out/renderer/assets/styles-BBAJDbtu.css@1:384860` — `@font-face `
- `font-style: normal` — `` — `out/renderer/assets/styles-BBAJDbtu.css@1:385125` — `@font-face `
- `font-style: normal` — `` — `out/renderer/assets/styles-BBAJDbtu.css@1:385387` — `@font-face `
- `font-style: normal` — `` — `out/renderer/assets/styles-BBAJDbtu.css@1:385649` — `@font-face `
- `font-style: normal` — `` — `out/renderer/assets/styles-BBAJDbtu.css@1:390730` — `@font-face `
- `font-style: normal` — `` — `out/renderer/assets/styles-BBAJDbtu.css@1:390997` — `@font-face `
- `font-style: italic` — `.katex .textit` — `out/renderer/assets/styles-BBAJDbtu.css@1:391775`
- `font-style: italic` — `.katex .mathnormal` — `out/renderer/assets/styles-BBAJDbtu.css@1:391960`
- `font-style: italic` — `.katex .mathit` — `out/renderer/assets/styles-BBAJDbtu.css@1:392016`
- `font-style: normal` — `.katex .mathrm` — `out/renderer/assets/styles-BBAJDbtu.css@1:392049`
- `font-style: italic` — `.katex .boldsymbol` — `out/renderer/assets/styles-BBAJDbtu.css@1:392163`
- `font-style: italic` — `.katex .mathitsf,.katex .mathsfit,.katex .textitsf` — `out/renderer/assets/styles-BBAJDbtu.css@1:392773`
- `font-style: normal` — `.katex .mainrm` — `out/renderer/assets/styles-BBAJDbtu.css@1:392829`

### E.7 `text-transform`（5 条）

- `text-transform: capitalize` — `.capitalize` — `out/renderer/assets/styles-BBAJDbtu.css@1:171806` — `@layer utilities`
- `text-transform: lowercase` — `.lowercase` — `out/renderer/assets/styles-BBAJDbtu.css@1:171843` — `@layer utilities`
- `text-transform: uppercase` — `.uppercase` — `out/renderer/assets/styles-BBAJDbtu.css@1:171879` — `@layer utilities`
- `text-transform: uppercase` — `.first-letter\:uppercase:first-letter` — `out/renderer/assets/styles-BBAJDbtu.css@1:221416` — `@layer utilities`
- `text-transform: lowercase` — `.highspeed-share-dialog__metric-label` — `out/renderer/assets/styles-BBAJDbtu.css@1:424364`

### E.8 `font-feature-settings`（4 条）

- `font-feature-settings: var(--default-font-feature-settings,normal)` — `html,:host` — `out/renderer/assets/styles-BBAJDbtu.css@1:25395` — `@layer base`
- `font-feature-settings: var(--default-mono-font-feature-settings,normal)` — `code,kbd,samp,pre` — `out/renderer/assets/styles-BBAJDbtu.css@1:26125` — `@layer base`
- `font-feature-settings: inherit` — `button,input,select,optgroup,textarea` — `out/renderer/assets/styles-BBAJDbtu.css@1:26767` — `@layer base`
- `font-feature-settings: inherit` — `::file-selector-button` — `out/renderer/assets/styles-BBAJDbtu.css@1:26951` — `@layer base`

### E.9 `-webkit-font-smoothing`（2 条）

- `-webkit-font-smoothing: antialiased` — `:root.platform-mac-desktop.font-smoothing-enabled` — `out/renderer/assets/styles-BBAJDbtu.css@1:429952`
- `-webkit-font-smoothing: antialiased` — `.btn, .nav-link` — `out/plugin-sandbox/visualize.css@558:3`

### E.10 `text-rendering`（1 条）

- `text-rendering: auto` — `.katex` — `out/renderer/assets/styles-BBAJDbtu.css@1:391241`

## 附录 F：@font-face 全量（24 条）

- `out/renderer/assets/styles-BBAJDbtu.css@1` — `font-display: block`; `font-family: KaTeX_AMS`; `font-style: normal`; `font-weight: 400`; `src: url(./KaTeX_AMS-Regular-BQhdFMY1.woff2)format("woff2"),url(./KaTeX_AMS-Regular-DMm9YOAa.woff)format("woff"),url(./KaTeX_AMS-Regular-DRggAlZN.ttf)format("truetype")`
- `out/renderer/assets/styles-BBAJDbtu.css@1` — `font-display: block`; `font-family: KaTeX_Caligraphic`; `font-style: normal`; `font-weight: 700`; `src: url(./KaTeX_Caligraphic-Bold-Dq_IR9rO.woff2)format("woff2"),url(./KaTeX_Caligraphic-Bold-BEiXGLvX.woff)format("woff"),url(./KaTeX_Caligraphic-Bold-ATXxdsX0.ttf)format("truetype")`
- `out/renderer/assets/styles-BBAJDbtu.css@1` — `font-display: block`; `font-family: KaTeX_Caligraphic`; `font-style: normal`; `font-weight: 400`; `src: url(./KaTeX_Caligraphic-Regular-Di6jR-x-.woff2)format("woff2"),url(./KaTeX_Caligraphic-Regular-CTRA-rTL.woff)format("woff"),url(./KaTeX_Caligraphic-Regular-wX97UBjC.ttf)format("truetype")`
- `out/renderer/assets/styles-BBAJDbtu.css@1` — `font-display: block`; `font-family: KaTeX_Fraktur`; `font-style: normal`; `font-weight: 700`; `src: url(./KaTeX_Fraktur-Bold-CL6g_b3V.woff2)format("woff2"),url(./KaTeX_Fraktur-Bold-BsDP51OF.woff)format("woff"),url(./KaTeX_Fraktur-Bold-BdnERNNW.ttf)format("truetype")`
- `out/renderer/assets/styles-BBAJDbtu.css@1` — `font-display: block`; `font-family: KaTeX_Fraktur`; `font-style: normal`; `font-weight: 400`; `src: url(./KaTeX_Fraktur-Regular-CTYiF6lA.woff2)format("woff2"),url(./KaTeX_Fraktur-Regular-Dxdc4cR9.woff)format("woff"),url(./KaTeX_Fraktur-Regular-CB_wures.ttf)format("truetype")`
- `out/renderer/assets/styles-BBAJDbtu.css@1` — `font-display: block`; `font-family: KaTeX_Main`; `font-style: normal`; `font-weight: 700`; `src: url(./KaTeX_Main-Bold-Cx986IdX.woff2)format("woff2"),url(./KaTeX_Main-Bold-Jm3AIy58.woff)format("woff"),url(./KaTeX_Main-Bold-waoOVXN0.ttf)format("truetype")`
- `out/renderer/assets/styles-BBAJDbtu.css@1` — `font-display: block`; `font-family: KaTeX_Main`; `font-style: italic`; `font-weight: 700`; `src: url(./KaTeX_Main-BoldItalic-DxDJ3AOS.woff2)format("woff2"),url(./KaTeX_Main-BoldItalic-SpSLRI95.woff)format("woff"),url(./KaTeX_Main-BoldItalic-DzxPMmG6.ttf)format("truetype")`
- `out/renderer/assets/styles-BBAJDbtu.css@1` — `font-display: block`; `font-family: KaTeX_Main`; `font-style: italic`; `font-weight: 400`; `src: url(./KaTeX_Main-Italic-NWA7e6Wa.woff2)format("woff2"),url(./KaTeX_Main-Italic-BMLOBm91.woff)format("woff"),url(./KaTeX_Main-Italic-3WenGoN9.ttf)format("truetype")`
- `out/renderer/assets/styles-BBAJDbtu.css@1` — `font-display: block`; `font-family: KaTeX_Main`; `font-style: normal`; `font-weight: 400`; `src: url(./KaTeX_Main-Regular-B22Nviop.woff2)format("woff2"),url(./KaTeX_Main-Regular-Dr94JaBh.woff)format("woff"),url(./KaTeX_Main-Regular-ypZvNtVU.ttf)format("truetype")`
- `out/renderer/assets/styles-BBAJDbtu.css@1` — `font-display: block`; `font-family: KaTeX_Math`; `font-style: italic`; `font-weight: 700`; `src: url(./KaTeX_Math-BoldItalic-CZnvNsCZ.woff2)format("woff2"),url(./KaTeX_Math-BoldItalic-iY-2wyZ7.woff)format("woff"),url(./KaTeX_Math-BoldItalic-B3XSjfu4.ttf)format("truetype")`
- `out/renderer/assets/styles-BBAJDbtu.css@1` — `font-display: block`; `font-family: KaTeX_Math`; `font-style: italic`; `font-weight: 400`; `src: url(./KaTeX_Math-Italic-t53AETM-.woff2)format("woff2"),url(./KaTeX_Math-Italic-DA0__PXp.woff)format("woff"),url(./KaTeX_Math-Italic-flOr_0UB.ttf)format("truetype")`
- `out/renderer/assets/styles-BBAJDbtu.css@1` — `font-display: block`; `font-family: KaTeX_SansSerif`; `font-style: normal`; `font-weight: 700`; `src: url(./KaTeX_SansSerif-Bold-D1sUS0GD.woff2)format("woff2"),url(./KaTeX_SansSerif-Bold-DbIhKOiC.woff)format("woff"),url(./KaTeX_SansSerif-Bold-CFMepnvq.ttf)format("truetype")`
- `out/renderer/assets/styles-BBAJDbtu.css@1` — `font-display: block`; `font-family: KaTeX_SansSerif`; `font-style: italic`; `font-weight: 400`; `src: url(./KaTeX_SansSerif-Italic-C3H0VqGB.woff2)format("woff2"),url(./KaTeX_SansSerif-Italic-DN2j7dab.woff)format("woff"),url(./KaTeX_SansSerif-Italic-YYjJ1zSn.ttf)format("truetype")`
- `out/renderer/assets/styles-BBAJDbtu.css@1` — `font-display: block`; `font-family: KaTeX_SansSerif`; `font-style: normal`; `font-weight: 400`; `src: url(./KaTeX_SansSerif-Regular-DDBCnlJ7.woff2)format("woff2"),url(./KaTeX_SansSerif-Regular-CS6fqUqJ.woff)format("woff"),url(./KaTeX_SansSerif-Regular-BNo7hRIc.ttf)format("truetype")`
- `out/renderer/assets/styles-BBAJDbtu.css@1` — `font-display: block`; `font-family: KaTeX_Script`; `font-style: normal`; `font-weight: 400`; `src: url(./KaTeX_Script-Regular-D3wIWfF6.woff2)format("woff2"),url(./KaTeX_Script-Regular-D5yQViql.woff)format("woff"),url(./KaTeX_Script-Regular-C5JkGWo-.ttf)format("truetype")`
- `out/renderer/assets/styles-BBAJDbtu.css@1` — `font-display: block`; `font-family: KaTeX_Size1`; `font-style: normal`; `font-weight: 400`; `src: url(./KaTeX_Size1-Regular-mCD8mA8B.woff2)format("woff2"),url(./KaTeX_Size1-Regular-C195tn64.woff)format("woff"),url(./KaTeX_Size1-Regular-Dbsnue_I.ttf)format("truetype")`
- `out/renderer/assets/styles-BBAJDbtu.css@1` — `font-display: block`; `font-family: KaTeX_Size2`; `font-style: normal`; `font-weight: 400`; `src: url(./KaTeX_Size2-Regular-Dy4dx90m.woff2)format("woff2"),url(./KaTeX_Size2-Regular-oD1tc_U0.woff)format("woff"),url(./KaTeX_Size2-Regular-B7gKUWhC.ttf)format("truetype")`
- `out/renderer/assets/styles-BBAJDbtu.css@1` — `font-display: block`; `font-family: KaTeX_Size3`; `font-style: normal`; `font-weight: 400`; `src: url(data:font/woff2;base64,d09GMgABAAAAAA4oAA4AAAAAHbQAAA3TAAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAABmAAgRQIDgmcDBEICo1oijYBNgIkA14LMgAEIAWJAAeBHAyBHBvbGiMRdnO0IkRRkiYDgr9KsJ1NUAf2kILNxgUmgqIgq1P89vcbIcmsQbRps3vCcXdYOKSWEPEKgZgQkprQQsxIXUgq0DqpGKmIvrgkeVGtEQD9DzAO29fM9jYhxZEsL2FeURH2JN4MIcTdO049NCVdxQ/w9NrSYFEBKTDKpLKfNkCGDc1RwjZLQcm3vqJ2UW9Xfa3tgAHz6ivp6vgC2yD4/6352ndnN0X0TL7seypkjZlMsjmZnf0Mm5Q+JykRWQBKCVCVPbARPXWyQtb5VgLB6Biq7/Uixcj2WGqdI8tGSgkuRG+t910GKP2D7AQH0DB9FMDW/obJZ8giFI3Wg8Cvevz0M+5m0rTh7XDBlvo9Y4vm13EXmfttwI4mBo1EG15fxJhUiCLbiiyCf/ZA6MFAhg3pGIZGdGIVjtPn6UcMk9A/UUr9PhoNsCENw1APAq0gpH73e+M+0ueyHbabc3vkbcdtzcf/fiy+NxQEjf9ud/ELBHAXJ0nk4z+MXH2Ev/kWyV4k7SkvpPc9Qr38F6RPWnM9cN6DJ0AdD1BhtgABtmoRoFCvPsBAumNm6soZG2Gk5GyVTo2sJncSyp0jQTYoR6WDvTwaaEcHsxHfvuWhHA3a6bN7twRKtcGok6NsCi7jYRrM2jExsUFMxMQYuJbMhuWNOumEJy9hi29Dmg5zMp/A5+hhPG19j1vBrq8JTLr8ki5VLPmG/PynJHVul440bxg5xuymHUFPBshC+nA9I1FmwbRBTNHAcik3Oae0cxKoI3MOriM42UrPe51nsaGxJ+WfXubAsP84aabUlQSJ1IiE0iPETLUU4CATgfXSCSpuRFRmCGbO+wSpAnzaeaCYW1VNEysRtuXCEL1kUFUbbtMv3Tilt/1c11jt3Q5bbMa84cpWipp8Elw3MZhOHsOlwwVUQM3lAR35JiFQbaYCRnMF2lxAWoOg2gyoIV4PouX8HytNIfLhqpJtXB4vjiViUI8IJ7bkC4ikkQvKksnOTKICwnqWSZ9YS5f0WCxmpgjbIq7EJcM4aI2nmhLNY2JIUgOjXZFWBHb+x5oh6cwb0Tv1ackHdKi0I9OO2wE9aogIOn540CCCziyhN+IaejtgAONKznHlHyutPrHGwCx9S6B8kfS4Mfi4Eyv7OU730bT1SCBjt834cXsf43zVjPUqqJjgrjeGnBxSG4aYAKFuVbeCfkDIjAqMb6yLNIbCuvXhMH2/+k2vkNpkORhR59N1CkzoOENvneIosjYmuTxlhUzaGEJQ/iWqx4dmwpmKjrwTiTGTCVozNAYqk/zXOndWxuWSmJkQpJw3pK5KX6QrLt5LATMqpmPAQhkhK6PUjzHUn7E0gHE0kPE0iKkolgkUx9SZmVAdDgpffdyJKg3k7VmzYGCwVXGz/tXmkOIp+vcWs+EMuhhvN0h9uhfzWJziBQmCREGSIFmQIkgVpAnSBRmC//6hkLZwaVhwxlrJSOdqlFtOYxlau9F2QN5Y98xmIAsiM1HVp2VFX+DHHGg6Ecjh3vmqtidX3qHI2qycTk/iwxSt5UzTmEP92ZBnEWTk4Mx8Mpl78ZDokxg/KWb+Q0QkvdKVmq3TMW+RXEgrsziSAfNXFMhDc60N5N9jQzjfO0kBKpUZl0ZmwJ41j/B9Hz6wmRaJB84niNmQrzp9eSlQCDDzazGDdVi3P36VZQ+Jy4f9UBNp+3zTjqI4abaFAm+GShVaXlsGdF3FYzZcDI6cori4kMxUECl9IjJZpzkvitAoxKue+90pDMvcKRxLl53TmOKCmV/xRolNKSqqUxc6LStOETmFOiLZZptlZepcKiAzteG8PEdpnQpbOMNcMsR4RR2Bs0cKFEvSmIjAFcnarqwUL4lDhHmnVkwu1IwshbiCcgvOheZuYyOteufZZwlcTlLgnZ3o/WcYdzZHW/WGaqaVfmTZ1aWCceJjkbZqsfbkOtcFlUZM/jy+hXHDbaUobWqqXaeWobbLO99yG5N3U4wxco0rQGGcOLASFMXeJoham8M+/x6O2WywK2l4HGbq1CoUyC/IZikQhdq3SiuNrvAEj0AVu9x2x3lp/xWzahaxidezFVtdcb5uEnzyl0ZmYiuKI0exvCd4Xc9CV1KB0db00z92wDPde0kukbvZIWN6jUWFTmPIC/Y4UPCm8UfDTFZpZNon1qLFTkBhxzB+FjQRA2Q/YRJT8pQigslMaUpFyAG8TMlXigiqmAZX4xgijKjRlGpLE0GdplRfCaJo0JQaSxNBk6ZmMzcya0FmrcisDdn0Q3HI2sWSppYigmlM1XT/kLQZSNpMJG0WkjYbSZuDpM1F0uYhFc1HxU4m1QJjDK6iL0S5uSj5rgXc3RejEigtcRBtqYPQsiTskmO5vosV+q4VGIKbOkDg0jtRrq+Em1YloaTFar3EGr1EUC8R0kus1Uus00usL97ABr2BjXoDm/QGNhuWtMVBKOwg/i78lT7hBsAvDmwHc/ao3vmUbBmhjeYySZNWvGkfZAgISDSaDo1SVpzGDsAEkF8B+gEapViUoZgUWXcRIGFZNm6gWbAKk0bp0k1MHG9fLYtV4iS2SmLEQFARzRcnf9PUS0LVn05/J9MiRRBU3v2IrvW974v4N00L7ZMk0wXP1409CHo/an8zTRHD3eSJ6m8D4YMkZNl3M79sqeuAsr/m3f+8/yl7A50aiAEJgeBeMWzu7ui9UfUBCe2TIqZIoOd/3/udRBOQidQZUERzb2/VwZN1H/Sju82ew2H2Wfr6qvfVf3hqwDvAIpkQVFy4B9Pe9e4/XvPeceu7h3dvO56iJPf0+A6cqA2ip18ER+iFgggiuOkvj24bby0N9j2UHIkgqIt+sVgfodC4YghLSMjSZbH0VR/6dMDrYJeKHilKTemt6v6kvzvn3/RrdWtr0GoN/xL+Sex/cPYLUpepx9cz/D46UPU5KXgAQa+NDps1v6J3xP1i2HtaDB0M9aX2deA7SYff//+gUCovMmIK/qfsFcOk+4Y5ZN97XlG6zebqtMbKgeRFi51vnxTQYBUik2rS/Cn6PC8ADR8FGxsRPB82dzfND90gIcshOcYUkfjherBz53odpm6TP8txlwOZ71xmfHHOvq053qFF/MRlS3jP0ELudrf2OeN8DHvp6ZceLe8qKYvWz/7yp0u4dKPfli3CYq0O13Ih71mylJ80tOi10On8wi+F4+LWgDPeJ30msSQt9/vkmHq9/Lvo2b461mP801v3W4xTcs6CbvF9UDdrSt+A8OUbpSh55qAUFXWznBBfdeJ8a4d7ugT5tvxUza3h9m4H7ptTqiG4z0g5dc0X29OcGlhpGFMpQo9ytTS+NViZpNdvU4kWx+LKxNY10kQ1yqGXrhe4/1nvP7E+nd5A92TtaRplbHSqoIdOqtRWti+fkB5/n1+/VvCmz12pG1kpQWsfi1ftlBobm0bpngs16CHkbIwdLnParxtTV3QYRlfJ0KFskH7pdN/YDn+yRuSd7sNH3aO0DYPggk6uWuXrfOc+fa3VTxFVvKaNxHsiHmsXyCLIE5yuOeN3/Jdf8HBL/5M6shjyhxHx9BjB1O0+4NLOnjLLSxwO7ukN4jMbOIcD879KLSi6Pk61Oqm2377n8079PXEEQ7cy7OKEC9nbpet118fxweTafpt69x/Bt8UqGzNQt7aelpc44dn5cqhwf71+qKp/Zf/+a0zcizOUWpl/iBcSXip0pplkatCchoH5c5aUM8I7/dWxAej8WicPL1URFZ9BDJelUwEwTkGqUhgSlydVes95YdXvhh9Gfz/aeFWvgVb4tuLbcv4+wLdutVZv/cUonwBD/6eDlE0aSiKK/uoH3+J1wDE/jMVqY2ysGufN84oIXB0sPzy8ollX/LegY74DgJXJR57sn+VGza0x3DnuIgABFM15LmajjjsNlYj+JEZGbuRYcAMOWxFkPN2w6Wd46xo4gVWQR/X4lyI/R6K/YK0110GzudPRW7Y+UOBGTfNNzHeYT0fiH0taunBpq9HEW8OKSaBGj21L0MqenEmNRWBAWDWAk4CpNoEZJ2tTaPFgbQYj8HxtFilErs3BTRwT8uO1NXQaWfIotchmPkAF5mMBAliEmZiOGVgCG9LgRzpscMAOOwowlT3JhusdazXGSC/hxR3UlmWVwWHpOIKheqONvjyhSiTHIkVUco5bnji8m//zL7PKaT1Vl5I6UE609f+gkr6MZKVyKc7zJRmCahLsdlyA5fdQkRSan9LgnnLEyGSkaKJCJog0wAgvepWBt80+1yKln1bMVtCljfNWDueKLsWwaEbBSfSPTEmVRsUcYYMnEjcjeyCZzBXK9E9BYBXLKjOSpUDR+nEV3TFSUdQaz+ot98QxgXwx0GQ+EEUAKB2qZPkQQ0GqFD8UPFMqyaCHM24BZmSGic9EYMagKizOw9Hz50DMrDLrqqLkTAhplMictiCAx5S3BIUQdeJeLnBy2CNtMfz6cV4u8XKoFZQesbf9YZiIERiHjaNodDW6LgcirX/mPnJIkBGDUpTBhSa0EIr38D5hCIszhCM8URGBqImoWjpvpt1ebu/v3Gl3qJfMnNM+9V+kiRFyROTPHQWOcs1dNW94/ukKMPZBvDi55i5CttdeJz84DLngLqjcdwEZ87bFFR8CIG35OAkDVN6VRDZ7aq67NteYqZ2lpT8oYB2CytoBd6VuAx4WgiAsnuj3WohG+LugzXiQRDeM3XYXlULv4dp5VFYC)format("woff2"),url(./KaTeX_Size3-Regular-CTq5MqoE.woff)format("woff"),url(./KaTeX_Size3-Regular-DgpXs0kz.ttf)format("truetype")`
- `out/renderer/assets/styles-BBAJDbtu.css@1` — `font-display: block`; `font-family: KaTeX_Size4`; `font-style: normal`; `font-weight: 400`; `src: url(./KaTeX_Size4-Regular-Dl5lxZxV.woff2)format("woff2"),url(./KaTeX_Size4-Regular-BF-4gkZK.woff)format("woff"),url(./KaTeX_Size4-Regular-DWFBv043.ttf)format("truetype")`
- `out/renderer/assets/styles-BBAJDbtu.css@1` — `font-display: block`; `font-family: KaTeX_Typewriter`; `font-style: normal`; `font-weight: 400`; `src: url(./KaTeX_Typewriter-Regular-CO6r4hn1.woff2)format("woff2"),url(./KaTeX_Typewriter-Regular-C0xS9mPB.woff)format("woff"),url(./KaTeX_Typewriter-Regular-D3Ib7_Hf.ttf)format("truetype")`
- `out/renderer/assets/styles-BBAJDbtu.css@1` — `font-family: ZCode Han JP`; `font-weight: 400`; `src: local(HiraginoSans-W3),local(Hiragino Sans W3)`; `unicode-range: U+2E80-2FDF,U+3000-303F,U+3400-4DBF,U+4E00-9FFF,U+F900-FAFF,U+FF00-FFEF`
- `out/renderer/assets/styles-BBAJDbtu.css@1` — `font-family: ZCode Han JP`; `font-weight: 700`; `src: local(HiraginoSans-W6),local(Hiragino Sans W6)`; `unicode-range: U+2E80-2FDF,U+3000-303F,U+3400-4DBF,U+4E00-9FFF,U+F900-FAFF,U+FF00-FFEF`
- `out/renderer/assets/styles-BBAJDbtu.css@1` — `font-family: ZCode Han SC`; `font-weight: 400`; `src: local(HiraginoSansGB-W3),local(Hiragino Sans GB W3)`; `unicode-range: U+2E80-2FDF,U+3000-303F,U+3400-4DBF,U+4E00-9FFF,U+F900-FAFF,U+FF00-FFEF`
- `out/renderer/assets/styles-BBAJDbtu.css@1` — `font-family: ZCode Han SC`; `font-weight: 700`; `src: local(HiraginoSansGB-W6),local(Hiragino Sans GB W6)`; `unicode-range: U+2E80-2FDF,U+3000-303F,U+3400-4DBF,U+4E00-9FFF,U+F900-FAFF,U+FF00-FFEF`

## 附录 G：插件 src/client 排印声明全量（逐条）

格式：`file:line` — kind — `prop: value` — 该行原文（截断 220 字符）。`css` = CSS 声明正则命中，`js` = 对象键命中，`custom` = 自定义属性命中；注释误命中保留原始行便于核对。

- `src/client/AboutSection.tsx:37` — css — `font-size: var(--dsw-font-size-title)` — `.dcu-about{color:var(--dsw-alias-label-primary)}.dcu-about h2{margin:0;font-size:var(--dsw-font-size-title);line-height:calc(var(--dsw-font-size-title) + 8px)}.dcu-about-intro{margin:6px 0 var(--dcu-space-6);color:var(--`
- `src/client/AboutSection.tsx:37` — css — `line-height: calc(var(--dsw-font-size-title) + 8px)` — `.dcu-about{color:var(--dsw-alias-label-primary)}.dcu-about h2{margin:0;font-size:var(--dsw-font-size-title);line-height:calc(var(--dsw-font-size-title) + 8px)}.dcu-about-intro{margin:6px 0 var(--dcu-space-6);color:var(--`
- `src/client/AboutSection.tsx:37` — css — `font-size: var(--dsw-font-size-caption)` — `.dcu-about{color:var(--dsw-alias-label-primary)}.dcu-about h2{margin:0;font-size:var(--dsw-font-size-title);line-height:calc(var(--dsw-font-size-title) + 8px)}.dcu-about-intro{margin:6px 0 var(--dcu-space-6);color:var(--`
- `src/client/AboutSection.tsx:37` — css — `line-height: 20px` — `.dcu-about{color:var(--dsw-alias-label-primary)}.dcu-about h2{margin:0;font-size:var(--dsw-font-size-title);line-height:calc(var(--dsw-font-size-title) + 8px)}.dcu-about-intro{margin:6px 0 var(--dcu-space-6);color:var(--`
- `src/client/AboutSection.tsx:37` — css — `font-size: var(--dsw-font-size-base)` — `.dcu-about{color:var(--dsw-alias-label-primary)}.dcu-about h2{margin:0;font-size:var(--dsw-font-size-title);line-height:calc(var(--dsw-font-size-title) + 8px)}.dcu-about-intro{margin:6px 0 var(--dcu-space-6);color:var(--`
- `src/client/AboutSection.tsx:37` — css — `line-height: 20px` — `.dcu-about{color:var(--dsw-alias-label-primary)}.dcu-about h2{margin:0;font-size:var(--dsw-font-size-title);line-height:calc(var(--dsw-font-size-title) + 8px)}.dcu-about-intro{margin:6px 0 var(--dcu-space-6);color:var(--`
- `src/client/AboutSection.tsx:37` — css — `font-size: var(--dsw-font-size-caption)` — `.dcu-about{color:var(--dsw-alias-label-primary)}.dcu-about h2{margin:0;font-size:var(--dsw-font-size-title);line-height:calc(var(--dsw-font-size-title) + 8px)}.dcu-about-intro{margin:6px 0 var(--dcu-space-6);color:var(--`
- `src/client/AboutSection.tsx:37` — css — `line-height: 24px` — `.dcu-about{color:var(--dsw-alias-label-primary)}.dcu-about h2{margin:0;font-size:var(--dsw-font-size-title);line-height:calc(var(--dsw-font-size-title) + 8px)}.dcu-about-intro{margin:6px 0 var(--dcu-space-6);color:var(--`
- `src/client/AboutSection.tsx:37` — css — `font-size: var(--dsw-font-size-caption)` — `.dcu-about{color:var(--dsw-alias-label-primary)}.dcu-about h2{margin:0;font-size:var(--dsw-font-size-title);line-height:calc(var(--dsw-font-size-title) + 8px)}.dcu-about-intro{margin:6px 0 var(--dcu-space-6);color:var(--`
- `src/client/AboutSection.tsx:37` — css — `line-height: 20px` — `.dcu-about{color:var(--dsw-alias-label-primary)}.dcu-about h2{margin:0;font-size:var(--dsw-font-size-title);line-height:calc(var(--dsw-font-size-title) + 8px)}.dcu-about-intro{margin:6px 0 var(--dcu-space-6);color:var(--`
- `src/client/AboutSection.tsx:37` — css — `font-weight: 600` — `.dcu-about{color:var(--dsw-alias-label-primary)}.dcu-about h2{margin:0;font-size:var(--dsw-font-size-title);line-height:calc(var(--dsw-font-size-title) + 8px)}.dcu-about-intro{margin:6px 0 var(--dcu-space-6);color:var(--`
- `src/client/AboutSection.tsx:37` — css — `font-size: var(--dsw-font-size-sm)` — `.dcu-about{color:var(--dsw-alias-label-primary)}.dcu-about h2{margin:0;font-size:var(--dsw-font-size-title);line-height:calc(var(--dsw-font-size-title) + 8px)}.dcu-about-intro{margin:6px 0 var(--dcu-space-6);color:var(--`
- `src/client/AboutSection.tsx:37` — css — `font-size: var(--dsw-font-size-sm)` — `.dcu-about{color:var(--dsw-alias-label-primary)}.dcu-about h2{margin:0;font-size:var(--dsw-font-size-title);line-height:calc(var(--dsw-font-size-title) + 8px)}.dcu-about-intro{margin:6px 0 var(--dcu-space-6);color:var(--`
- `src/client/AboutSection.tsx:37` — css — `font-size: var(--dsw-font-size-sm)` — `.dcu-about{color:var(--dsw-alias-label-primary)}.dcu-about h2{margin:0;font-size:var(--dsw-font-size-title);line-height:calc(var(--dsw-font-size-title) + 8px)}.dcu-about-intro{margin:6px 0 var(--dcu-space-6);color:var(--`
- `src/client/AboutSection.tsx:37` — css — `font-size: var(--dsw-font-size-sm)` — `.dcu-about{color:var(--dsw-alias-label-primary)}.dcu-about h2{margin:0;font-size:var(--dsw-font-size-title);line-height:calc(var(--dsw-font-size-title) + 8px)}.dcu-about-intro{margin:6px 0 var(--dcu-space-6);color:var(--`
- `src/client/AboutSection.tsx:37` — css — `line-height: 18px` — `.dcu-about{color:var(--dsw-alias-label-primary)}.dcu-about h2{margin:0;font-size:var(--dsw-font-size-title);line-height:calc(var(--dsw-font-size-title) + 8px)}.dcu-about-intro{margin:6px 0 var(--dcu-space-6);color:var(--`
- `src/client/AboutSection.tsx:37` — css — `font-size: var(--dsw-font-size-sm)` — `.dcu-about{color:var(--dsw-alias-label-primary)}.dcu-about h2{margin:0;font-size:var(--dsw-font-size-title);line-height:calc(var(--dsw-font-size-title) + 8px)}.dcu-about-intro{margin:6px 0 var(--dcu-space-6);color:var(--`
- `src/client/AboutSection.tsx:37` — css — `line-height: 18px` — `.dcu-about{color:var(--dsw-alias-label-primary)}.dcu-about h2{margin:0;font-size:var(--dsw-font-size-title);line-height:calc(var(--dsw-font-size-title) + 8px)}.dcu-about-intro{margin:6px 0 var(--dcu-space-6);color:var(--`
- `src/client/AboutSection.tsx:37` — css — `font-size: var(--dsw-font-size-sm)` — `.dcu-about{color:var(--dsw-alias-label-primary)}.dcu-about h2{margin:0;font-size:var(--dsw-font-size-title);line-height:calc(var(--dsw-font-size-title) + 8px)}.dcu-about-intro{margin:6px 0 var(--dcu-space-6);color:var(--`
- `src/client/AboutSection.tsx:38` — css — `font-size: var(--dsw-font-size-sm)` — `.dcu-about-title-row{display:flex;align-items:center;gap:8px;min-width:0}.dcu-about-links{display:flex;align-items:center;gap:4px}.dcu-about-external-link{display:inline-flex;align-items:center;gap:var(--dcu-space-1);min`
- `src/client/AboutSection.tsx:38` — css — `font-weight: 500` — `.dcu-about-title-row{display:flex;align-items:center;gap:8px;min-width:0}.dcu-about-links{display:flex;align-items:center;gap:4px}.dcu-about-external-link{display:inline-flex;align-items:center;gap:var(--dcu-space-1);min`
- `src/client/AboutSection.tsx:38` — css — `line-height: 18px` — `.dcu-about-title-row{display:flex;align-items:center;gap:8px;min-width:0}.dcu-about-links{display:flex;align-items:center;gap:4px}.dcu-about-external-link{display:inline-flex;align-items:center;gap:var(--dcu-space-1);min`
- `src/client/AboutSection.tsx:39` — css — `font-family: inherit` — `.dcu-about-version{margin-left:8px;color:var(--dsw-alias-label-tertiary);font-family:inherit;font-size:var(--dsw-font-size-sm);font-weight:500;line-height:18px;letter-spacing:0;white-space:nowrap;vertical-align:baseline}`
- `src/client/AboutSection.tsx:39` — css — `font-size: var(--dsw-font-size-sm)` — `.dcu-about-version{margin-left:8px;color:var(--dsw-alias-label-tertiary);font-family:inherit;font-size:var(--dsw-font-size-sm);font-weight:500;line-height:18px;letter-spacing:0;white-space:nowrap;vertical-align:baseline}`
- `src/client/AboutSection.tsx:39` — css — `font-weight: 500` — `.dcu-about-version{margin-left:8px;color:var(--dsw-alias-label-tertiary);font-family:inherit;font-size:var(--dsw-font-size-sm);font-weight:500;line-height:18px;letter-spacing:0;white-space:nowrap;vertical-align:baseline}`
- `src/client/AboutSection.tsx:39` — css — `line-height: 18px` — `.dcu-about-version{margin-left:8px;color:var(--dsw-alias-label-tertiary);font-family:inherit;font-size:var(--dsw-font-size-sm);font-weight:500;line-height:18px;letter-spacing:0;white-space:nowrap;vertical-align:baseline}`
- `src/client/AboutSection.tsx:39` — css — `letter-spacing: 0` — `.dcu-about-version{margin-left:8px;color:var(--dsw-alias-label-tertiary);font-family:inherit;font-size:var(--dsw-font-size-sm);font-weight:500;line-height:18px;letter-spacing:0;white-space:nowrap;vertical-align:baseline}`
- `src/client/AboutSection.tsx:51` — css — `font-size: var(--dsw-font-size-sm)` — `.dcu-about-downloads{display:inline-flex;align-items:center;gap:4px;flex:none;color:var(--dsw-alias-label-secondary);font-size:var(--dsw-font-size-sm);line-height:20px;font-weight:400;font-variant-numeric:tabular-nums;te`
- `src/client/AboutSection.tsx:51` — css — `line-height: 20px` — `.dcu-about-downloads{display:inline-flex;align-items:center;gap:4px;flex:none;color:var(--dsw-alias-label-secondary);font-size:var(--dsw-font-size-sm);line-height:20px;font-weight:400;font-variant-numeric:tabular-nums;te`
- `src/client/AboutSection.tsx:51` — css — `font-weight: 400` — `.dcu-about-downloads{display:inline-flex;align-items:center;gap:4px;flex:none;color:var(--dsw-alias-label-secondary);font-size:var(--dsw-font-size-sm);line-height:20px;font-weight:400;font-variant-numeric:tabular-nums;te`
- `src/client/CodexSidebar.tsx:108` — css — `font-weight: 500` — `.dcu-global-panel[aria-current=page]{background:var(--dcu-sidebar-selected);font-weight:500}`
- `src/client/CodexSidebar.tsx:158` — css — `line-height: 0` — `.dcu-icon,.dcu-menu button,.dcu-footer-link{appearance:none;border:0;background:transparent;color:inherit;font:inherit;cursor:pointer;transition:background-color var(--dcu-motion-feedback-duration) var(--dcu-motion-feedb`
- `src/client/CodexSidebar.tsx:163` — css — `font-size: var(--dsw-font-size-base)` — `.dcu-menu{padding:0 8px 8px;display:grid;gap:4px}.dcu-menu button,.dcu-footer-link{display:grid;grid-template-columns:16px minmax(0,1fr) auto;column-gap:8px;align-items:center;width:100%;min-height:32px;padding:0 10px;bo`
- `src/client/CodexSidebar.tsx:163` — css — `line-height: 21px` — `.dcu-menu{padding:0 8px 8px;display:grid;gap:4px}.dcu-menu button,.dcu-footer-link{display:grid;grid-template-columns:16px minmax(0,1fr) auto;column-gap:8px;align-items:center;width:100%;min-height:32px;padding:0 10px;bo`
- `src/client/CodexSidebar.tsx:163` — css — `font-weight: 400` — `.dcu-menu{padding:0 8px 8px;display:grid;gap:4px}.dcu-menu button,.dcu-footer-link{display:grid;grid-template-columns:16px minmax(0,1fr) auto;column-gap:8px;align-items:center;width:100%;min-height:32px;padding:0 10px;bo`
- `src/client/CodexSidebar.tsx:164` — css — `font-family: var(--dsw-font-family)` — `.dcu-menu-icon{display:grid;place-items:center start;width:16px;height:16px}.dcu-menu-kbd{display:inline-flex;align-items:center;justify-content:center;gap:1px;min-width:16px;height:16px;padding:0 6px;border-radius:var(-`
- `src/client/CodexSidebar.tsx:164` — css — `font-size: var(--dsw-font-size-xs)` — `.dcu-menu-icon{display:grid;place-items:center start;width:16px;height:16px}.dcu-menu-kbd{display:inline-flex;align-items:center;justify-content:center;gap:1px;min-width:16px;height:16px;padding:0 6px;border-radius:var(-`
- `src/client/CodexSidebar.tsx:164` — css — `font-weight: 500` — `.dcu-menu-icon{display:grid;place-items:center start;width:16px;height:16px}.dcu-menu-kbd{display:inline-flex;align-items:center;justify-content:center;gap:1px;min-width:16px;height:16px;padding:0 6px;border-radius:var(-`
- `src/client/CodexSidebar.tsx:164` — css — `line-height: 1` — `.dcu-menu-icon{display:grid;place-items:center start;width:16px;height:16px}.dcu-menu-kbd{display:inline-flex;align-items:center;justify-content:center;gap:1px;min-width:16px;height:16px;padding:0 6px;border-radius:var(-`
- `src/client/CodexSidebar.tsx:164` — css — `letter-spacing: 0` — `.dcu-menu-icon{display:grid;place-items:center start;width:16px;height:16px}.dcu-menu-kbd{display:inline-flex;align-items:center;justify-content:center;gap:1px;min-width:16px;height:16px;padding:0 6px;border-radius:var(-`
- `src/client/CodexSidebar.tsx:165` — css — `font-size: var(--dsw-font-size-caption)` — `.dcu-extensions-group{display:grid}.dcu-extension-leading{position:relative;display:block;width:16px;height:16px}.dcu-extension-leading svg{position:absolute;inset:0;transition:opacity var(--dcu-motion-feedback-duration)`
- `src/client/CodexSidebar.tsx:165` — css — `font-weight: 400` — `.dcu-extensions-group{display:grid}.dcu-extension-leading{position:relative;display:block;width:16px;height:16px}.dcu-extension-leading svg{position:absolute;inset:0;transition:opacity var(--dcu-motion-feedback-duration)`
- `src/client/CodexSidebar.tsx:189` — css — `font-size: var(--dsw-font-size-caption)` — `.dcu-foot .cm-simple-summary,.dcu-foot .cm-foot{display:flex;align-items:center;justify-content:space-between;gap:8px;background:transparent;font-size:var(--dsw-font-size-caption);font-weight:500;line-height:18px;color:v`
- `src/client/CodexSidebar.tsx:189` — css — `font-weight: 500` — `.dcu-foot .cm-simple-summary,.dcu-foot .cm-foot{display:flex;align-items:center;justify-content:space-between;gap:8px;background:transparent;font-size:var(--dsw-font-size-caption);font-weight:500;line-height:18px;color:v`
- `src/client/CodexSidebar.tsx:189` — css — `line-height: 18px` — `.dcu-foot .cm-simple-summary,.dcu-foot .cm-foot{display:flex;align-items:center;justify-content:space-between;gap:8px;background:transparent;font-size:var(--dsw-font-size-caption);font-weight:500;line-height:18px;color:v`
- `src/client/CodexSidebar.tsx:190` — css — `font-weight: 400` — `.dcu-foot .cm-balance-name{color:var(--dcu-sidebar-secondary);font-weight:400}`
- `src/client/CodexSidebar.tsx:196` — css — `font-size: var(--dsw-font-size-caption)` — `.dcu-foot .cm-num{font-size:var(--dsw-font-size-caption);font-weight:400;font-variant-numeric:tabular-nums;color:var(--dcu-sidebar-primary)}`
- `src/client/CodexSidebar.tsx:196` — css — `font-weight: 400` — `.dcu-foot .cm-num{font-size:var(--dsw-font-size-caption);font-weight:400;font-variant-numeric:tabular-nums;color:var(--dcu-sidebar-primary)}`
- `src/client/CodexSidebar.tsx:197` — css — `font-size: var(--dsw-font-size-sm)` — `.dcu-foot .cm-peak-classic{font-size:var(--dsw-font-size-sm);line-height:16px;color:var(--dcu-sidebar-tertiary)}`
- `src/client/CodexSidebar.tsx:197` — css — `line-height: 16px` — `.dcu-foot .cm-peak-classic{font-size:var(--dsw-font-size-sm);line-height:16px;color:var(--dcu-sidebar-tertiary)}`
- `src/client/CodexSidebar.tsx:207` — css — `letter-spacing: -.5px` — `.dcu-foot .cm-footer-stack.simple .cm-peak-classic-chip[data-dcu-cm-compact]{letter-spacing:-.5px;padding-left:0;padding-right:0;margin-left:-8px}`
- `src/client/CodexSidebar.tsx:213` — css — `font-size: var(--dsw-font-size-sm)` — `.dcu-foot .cm-peak-classic-chip{display:block;width:fit-content;max-width:100%;margin-left:auto;margin-right:auto;text-align:center;font-size:var(--dsw-font-size-sm);font-weight:400;color:var(--dcu-sidebar-secondary)}`
- `src/client/CodexSidebar.tsx:213` — css — `font-weight: 400` — `.dcu-foot .cm-peak-classic-chip{display:block;width:fit-content;max-width:100%;margin-left:auto;margin-right:auto;text-align:center;font-size:var(--dsw-font-size-sm);font-weight:400;color:var(--dcu-sidebar-secondary)}`
- `src/client/CodexSidebar.tsx:238` — css — `font-size: var(--dsw-font-size-sm)` — `.dcu-root .dcu-foot .cm-peak-strip{display:flex;align-items:center;gap:6px;margin-top:4px;min-width:0;font-size:var(--dsw-font-size-sm);line-height:16px;color:var(--dcu-sidebar-tertiary)}`
- `src/client/CodexSidebar.tsx:238` — css — `line-height: 16px` — `.dcu-root .dcu-foot .cm-peak-strip{display:flex;align-items:center;gap:6px;margin-top:4px;min-width:0;font-size:var(--dsw-font-size-sm);line-height:16px;color:var(--dcu-sidebar-tertiary)}`
- `src/client/CodexSidebar.tsx:239` — css — `font-size: var(--dsw-font-size-sm)` — `.dcu-root .dcu-foot .cm-peak-chip{min-width:0;overflow:hidden;text-overflow:ellipsis;font-size:var(--dsw-font-size-sm);font-weight:400;color:var(--dcu-sidebar-secondary)}`
- `src/client/CodexSidebar.tsx:239` — css — `font-weight: 400` — `.dcu-root .dcu-foot .cm-peak-chip{min-width:0;overflow:hidden;text-overflow:ellipsis;font-size:var(--dsw-font-size-sm);font-weight:400;color:var(--dcu-sidebar-secondary)}`
- `src/client/CodexSidebar.tsx:343` — css — `font-size: var(--dsw-font-size-sm)` — `.dcu-dependency-notice{margin:0 8px 8px;border:1px solid var(--dcu-sidebar-border);border-radius:var(--dsw-radius-lg);padding:8px;color:var(--dcu-sidebar-secondary);font-size:var(--dsw-font-size-sm);line-height:18px}`
- `src/client/CodexSidebar.tsx:343` — css — `line-height: 18px` — `.dcu-dependency-notice{margin:0 8px 8px;border:1px solid var(--dcu-sidebar-border);border-radius:var(--dsw-radius-lg);padding:8px;color:var(--dcu-sidebar-secondary);font-size:var(--dsw-font-size-sm);line-height:18px}`
- `src/client/CodexSidebar.tsx:348` — css — `font-size: var(--dsw-font-size-base)` — `圆角 2xl/bg/border 与 ZCode 逐值一致（card #2b2b2b/#fff + border 10%）维持原令牌。 */animation:dcu-search-dialog-in var(--dcu-motion-enter-duration) var(--dcu-motion-enter-ease)}@keyframes dcu-search-scrim-in{from{opacity:0}to{opacity:`
- `src/client/CodexSidebar.tsx:348` — css — `font-weight: 500` — `圆角 2xl/bg/border 与 ZCode 逐值一致（card #2b2b2b/#fff + border 10%）维持原令牌。 */animation:dcu-search-dialog-in var(--dcu-motion-enter-duration) var(--dcu-motion-enter-ease)}@keyframes dcu-search-scrim-in{from{opacity:0}to{opacity:`
- `src/client/CodexSidebar.tsx:352` — css — `font-weight: 600` — `.dcu-search-hit{background:transparent;color:var(--dcu-sidebar-primary);font-weight:600}`
- `src/client/CodexSidebar.tsx:354` — css — `font-size: var(--dsw-font-size-sm)` — `.dcu-search-hint{display:flex;flex-wrap:wrap;gap:12px;margin-top:8px;padding:8px 8px 2px;border-top:1px solid var(--dcu-sidebar-border);color:var(--dcu-sidebar-tertiary);font-size:var(--dsw-font-size-sm);line-height:16px`
- `src/client/CodexSidebar.tsx:354` — css — `line-height: 16px` — `.dcu-search-hint{display:flex;flex-wrap:wrap;gap:12px;margin-top:8px;padding:8px 8px 2px;border-top:1px solid var(--dcu-sidebar-border);color:var(--dcu-sidebar-tertiary);font-size:var(--dsw-font-size-sm);line-height:16px`
- `src/client/CodexSidebar.tsx:356` — css — `font-family: var(--dsw-font-family)` — `.dcu-search-hint kbd{display:inline-flex;align-items:center;justify-content:center;min-width:16px;height:16px;padding:0 6px;border-radius:var(--dsw-radius-md);background:var(--dcu-surface);color:var(--dcu-kbd-foreground,`
- `src/client/CodexSidebar.tsx:356` — css — `font-size: var(--dsw-font-size-2xs)` — `.dcu-search-hint kbd{display:inline-flex;align-items:center;justify-content:center;min-width:16px;height:16px;padding:0 6px;border-radius:var(--dsw-radius-md);background:var(--dcu-surface);color:var(--dcu-kbd-foreground,`
- `src/client/CodexSidebar.tsx:356` — css — `line-height: 1` — `.dcu-search-hint kbd{display:inline-flex;align-items:center;justify-content:center;min-width:16px;height:16px;padding:0 6px;border-radius:var(--dsw-radius-md);background:var(--dcu-surface);color:var(--dcu-kbd-foreground,`
- `src/client/CodexSidebar.tsx:356` — css — `font-size: var(--dsw-font-size-sm)` — `.dcu-search-hint kbd{display:inline-flex;align-items:center;justify-content:center;min-width:16px;height:16px;padding:0 6px;border-radius:var(--dsw-radius-md);background:var(--dcu-surface);color:var(--dcu-kbd-foreground,`
- `src/client/CodexSidebar.tsx:360` — css — `font-size: var(--dsw-font-size-base)` — `.dcu-search-empty{padding:20px 16px;text-align:center;color:var(--dcu-sidebar-tertiary);font-size:var(--dsw-font-size-base);line-height:1.625}@media (prefers-reduced-motion:reduce){.dcu-expanded-shell,.dcu-root.dcu-compa`
- `src/client/CodexSidebar.tsx:360` — css — `line-height: 1.625` — `.dcu-search-empty{padding:20px 16px;text-align:center;color:var(--dcu-sidebar-tertiary);font-size:var(--dsw-font-size-base);line-height:1.625}@media (prefers-reduced-motion:reduce){.dcu-expanded-shell,.dcu-root.dcu-compa`
- `src/client/CodexSidebar.tsx:409` — css — `line-height: 20px` — `[data-conversation-scroll] [data-input-scroll] [data-lexical-editor=true]{min-height:40px;padding:0;line-height:20px}`
- `src/client/CodexSidebar.tsx:731` — css — `font-size: var(--dcu-preview-fs)` — `font-size: var(--dcu-preview-fs);`
- `src/client/CodexSidebar.tsx:732` — css — `line-height: var(--dcu-preview-lh)` — `line-height: var(--dcu-preview-lh);`
- `src/client/CodexSidebar.tsx:733` — css — `font-weight: 500` — `font-weight: 500;`
- `src/client/CodexSidebar.tsx:740` — css — `font-size: var(--dcu-preview-fs)` — `font-size: var(--dcu-preview-fs);`
- `src/client/CodexSidebar.tsx:741` — css — `line-height: var(--dcu-preview-lh)` — `line-height: var(--dcu-preview-lh);`
- `src/client/CodexSidebar.tsx:742` — css — `font-weight: 400` — `font-weight: 400;`
- `src/client/CodexWorkspaceBrowser.tsx:203` — css — `letter-spacing: 0` — `.dcu-wb-section-head{position:relative;display:flex;align-items:center;min-height:28px;padding:0;border-radius:var(--dsw-radius-lg)}.dcu-wb-section-head:hover .dcu-wb-actions{display:flex}.dcu-wb-section-label{position:r`
- `src/client/CodexWorkspaceBrowser.tsx:210` — css — `font-size: var(--dsw-font-size-sm)` — `.dcu-wb-collections{display:grid;min-width:0;gap:4px}.dcu-wb-collection,.dcu-wb-ungrouped{position:relative;min-width:0;overflow:visible}.dcu-wb-collection-head{display:flex;align-items:center;min-height:28px;padding:0 4`
- `src/client/CodexWorkspaceBrowser.tsx:210` — css — `font-weight: 500` — `.dcu-wb-collections{display:grid;min-width:0;gap:4px}.dcu-wb-collection,.dcu-wb-ungrouped{position:relative;min-width:0;overflow:visible}.dcu-wb-collection-head{display:flex;align-items:center;min-height:28px;padding:0 4`
- `src/client/CodexWorkspaceBrowser.tsx:210` — css — `line-height: 1` — `.dcu-wb-collections{display:grid;min-width:0;gap:4px}.dcu-wb-collection,.dcu-wb-ungrouped{position:relative;min-width:0;overflow:visible}.dcu-wb-collection-head{display:flex;align-items:center;min-height:28px;padding:0 4`
- `src/client/CodexWorkspaceBrowser.tsx:220` — css — `font-size: var(--dsw-font-size-base)` — `.dcu-wb-project-title,.dcu-wb-session-title{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:var(--dsw-font-size-base);line-height:20px}`
- `src/client/CodexWorkspaceBrowser.tsx:220` — css — `line-height: 20px` — `.dcu-wb-project-title,.dcu-wb-session-title{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:var(--dsw-font-size-base);line-height:20px}`
- `src/client/CodexWorkspaceBrowser.tsx:221` — css — `font-weight: 400` — `.dcu-wb-project-title{flex:1;font-weight:400;color:var(--dcu-sidebar-primary)}`
- `src/client/CodexWorkspaceBrowser.tsx:239` — css — `font-size: var(--dsw-font-size-sm)` — `.dcu-wb-session-title{flex:1;margin-left:0}.dcu-wb-session-title-text{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.dcu-wb-session-time{position:absolute;right:8px;top:50%;transform:translateY(`
- `src/client/CodexWorkspaceBrowser.tsx:239` — css — `line-height: 18px` — `.dcu-wb-session-title{flex:1;margin-left:0}.dcu-wb-session-title-text{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.dcu-wb-session-time{position:absolute;right:8px;top:50%;transform:translateY(`
- `src/client/CodexWorkspaceBrowser.tsx:239` — css — `font-weight: 400` — `.dcu-wb-session-title{flex:1;margin-left:0}.dcu-wb-session-title-text{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.dcu-wb-session-time{position:absolute;right:8px;top:50%;transform:translateY(`
- `src/client/CodexWorkspaceBrowser.tsx:239` — css — `font-size: var(--dsw-font-size-sm)` — `.dcu-wb-session-title{flex:1;margin-left:0}.dcu-wb-session-title-text{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.dcu-wb-session-time{position:absolute;right:8px;top:50%;transform:translateY(`
- `src/client/CodexWorkspaceBrowser.tsx:239` — css — `line-height: 16px` — `.dcu-wb-session-title{flex:1;margin-left:0}.dcu-wb-session-title-text{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.dcu-wb-session-time{position:absolute;right:8px;top:50%;transform:translateY(`
- `src/client/CodexWorkspaceBrowser.tsx:290` — css — `font-size: var(--dsw-font-size-base)` — `.dcu-wb-tip{position:fixed;z-index:10050;min-width:220px;max-width:280px;padding:var(--dcu-space-2) var(--dcu-space-3);border:1px solid var(--dcu-sidebar-border);border-radius:var(--dsw-radius-xl);background:var(--dcu-ti`
- `src/client/CodexWorkspaceBrowser.tsx:290` — css — `line-height: 20px` — `.dcu-wb-tip{position:fixed;z-index:10050;min-width:220px;max-width:280px;padding:var(--dcu-space-2) var(--dcu-space-3);border:1px solid var(--dcu-sidebar-border);border-radius:var(--dsw-radius-xl);background:var(--dcu-ti`
- `src/client/CodexWorkspaceBrowser.tsx:290` — css — `font-weight: 500` — `.dcu-wb-tip{position:fixed;z-index:10050;min-width:220px;max-width:280px;padding:var(--dcu-space-2) var(--dcu-space-3);border:1px solid var(--dcu-sidebar-border);border-radius:var(--dsw-radius-xl);background:var(--dcu-ti`
- `src/client/CodexWorkspaceBrowser.tsx:290` — css — `font-size: var(--dsw-font-size-base)` — `.dcu-wb-tip{position:fixed;z-index:10050;min-width:220px;max-width:280px;padding:var(--dcu-space-2) var(--dcu-space-3);border:1px solid var(--dcu-sidebar-border);border-radius:var(--dsw-radius-xl);background:var(--dcu-ti`
- `src/client/CodexWorkspaceBrowser.tsx:290` — css — `line-height: 20px` — `.dcu-wb-tip{position:fixed;z-index:10050;min-width:220px;max-width:280px;padding:var(--dcu-space-2) var(--dcu-space-3);border:1px solid var(--dcu-sidebar-border);border-radius:var(--dsw-radius-xl);background:var(--dcu-ti`
- `src/client/CodexWorkspaceBrowser.tsx:292` — css — `font-size: var(--dsw-font-size-sm)` — `.dcu-wb-pending{position:absolute;right:10px;top:50%;display:flex;align-items:center;max-width:88px;height:20px;margin:0;padding:0 8px;border-radius:var(--dsw-radius-full);transform:translateY(-50%);color:var(--dcu-state`
- `src/client/CodexWorkspaceBrowser.tsx:292` — css — `font-weight: 500` — `.dcu-wb-pending{position:absolute;right:10px;top:50%;display:flex;align-items:center;max-width:88px;height:20px;margin:0;padding:0 8px;border-radius:var(--dsw-radius-full);transform:translateY(-50%);color:var(--dcu-state`
- `src/client/CodexWorkspaceBrowser.tsx:292` — css — `line-height: 16px` — `.dcu-wb-pending{position:absolute;right:10px;top:50%;display:flex;align-items:center;max-width:88px;height:20px;margin:0;padding:0 8px;border-radius:var(--dsw-radius-full);transform:translateY(-50%);color:var(--dcu-state`
- `src/client/CodexWorkspaceBrowser.tsx:293` — css — `font-size: var(--dsw-font-size-base)` — `.dcu-wb-empty{padding:8px 12px;color:var(--dcu-sidebar-tertiary);font-size:var(--dsw-font-size-base)} /* night2 surface-5 M4（12/8）+ night3 M3（14px/21px，layout 检查 :97 已同步 14/21） */`
- `src/client/CodexWorkspaceBrowser.tsx:300` — css — `font-weight: 500` — `.dcu-wb-delete-button.dcu-wb-delete-button{background:var(--dcu-state-error-fill);border-color:transparent;color:var(--dcu-state-error-foreground,#fff)!important;font-weight:500}.dcu-wb-delete-button.dcu-wb-delete-button`
- `src/client/CodexWorkspaceBrowser.tsx:301` — css — `font-size: var(--dsw-font-size-caption)` — `.dcu-wb-delete-copy{margin:0;color:var(--dcu-sidebar-secondary);font-size:var(--dsw-font-size-caption);line-height:20px}`
- `src/client/CodexWorkspaceBrowser.tsx:301` — css — `line-height: 20px` — `.dcu-wb-delete-copy{margin:0;color:var(--dcu-sidebar-secondary);font-size:var(--dsw-font-size-caption);line-height:20px}`
- `src/client/CodexWorkspaceBrowser.tsx:302` — css — `font-size: var(--dsw-font-size-sm)` — `.dcu-wb-move-target{display:flex;min-width:0;align-items:center;gap:8px;margin-top:4px;color:var(--dcu-sidebar-primary);font:14px/20px var(--dsw-font-family)}.dcu-wb-move-target svg{flex:none;color:var(--dcu-sidebar-seco`
- `src/client/CodexWorkspaceBrowser.tsx:322` — css — `font-size: var(--dsw-font-size-base)` — `const typographyStyles = `.dcu-wb{--dcu-wb-disclosure-duration:var(--dcu-motion-move-duration);--dcu-wb-disclosure-ease:var(--dcu-motion-move-ease);font:14px/20px var(--dsw-font-family)}.dcu-wb-section-label{color:var(--`
- `src/client/CodexWorkspaceBrowser.tsx:322` — css — `line-height: 21px` — `const typographyStyles = `.dcu-wb{--dcu-wb-disclosure-duration:var(--dcu-motion-move-duration);--dcu-wb-disclosure-ease:var(--dcu-motion-move-ease);font:14px/20px var(--dsw-font-family)}.dcu-wb-section-label{color:var(--`
- `src/client/CodexWorkspaceBrowser.tsx:322` — css — `font-weight: 500` — `const typographyStyles = `.dcu-wb{--dcu-wb-disclosure-duration:var(--dcu-motion-move-duration);--dcu-wb-disclosure-ease:var(--dcu-motion-move-ease);font:14px/20px var(--dsw-font-family)}.dcu-wb-section-label{color:var(--`
- `src/client/CodexWorkspaceBrowser.tsx:322` — css — `font-family: var(--dsw-font-family)` — `const typographyStyles = `.dcu-wb{--dcu-wb-disclosure-duration:var(--dcu-motion-move-duration);--dcu-wb-disclosure-ease:var(--dcu-motion-move-ease);font:14px/20px var(--dsw-font-family)}.dcu-wb-section-label{color:var(--`
- `src/client/CodexWorkspaceBrowser.tsx:322` — css — `letter-spacing: 0` — `const typographyStyles = `.dcu-wb{--dcu-wb-disclosure-duration:var(--dcu-motion-move-duration);--dcu-wb-disclosure-ease:var(--dcu-motion-move-ease);font:14px/20px var(--dsw-font-family)}.dcu-wb-section-label{color:var(--`
- `src/client/CodexWorkspaceBrowser.tsx:322` — css — `font-size: var(--dsw-font-size-base)` — `const typographyStyles = `.dcu-wb{--dcu-wb-disclosure-duration:var(--dcu-motion-move-duration);--dcu-wb-disclosure-ease:var(--dcu-motion-move-ease);font:14px/20px var(--dsw-font-family)}.dcu-wb-section-label{color:var(--`
- `src/client/CodexWorkspaceBrowser.tsx:322` — css — `line-height: 21px` — `const typographyStyles = `.dcu-wb{--dcu-wb-disclosure-duration:var(--dcu-motion-move-duration);--dcu-wb-disclosure-ease:var(--dcu-motion-move-ease);font:14px/20px var(--dsw-font-family)}.dcu-wb-section-label{color:var(--`
- `src/client/CodexWorkspaceBrowser.tsx:322` — css — `font-weight: 400` — `const typographyStyles = `.dcu-wb{--dcu-wb-disclosure-duration:var(--dcu-motion-move-duration);--dcu-wb-disclosure-ease:var(--dcu-motion-move-ease);font:14px/20px var(--dsw-font-family)}.dcu-wb-section-label{color:var(--`
- `src/client/CodexWorkspaceBrowser.tsx:322` — css — `font-size: var(--dsw-font-size-base)` — `const typographyStyles = `.dcu-wb{--dcu-wb-disclosure-duration:var(--dcu-motion-move-duration);--dcu-wb-disclosure-ease:var(--dcu-motion-move-ease);font:14px/20px var(--dsw-font-family)}.dcu-wb-section-label{color:var(--`
- `src/client/CodexWorkspaceBrowser.tsx:322` — css — `line-height: 21px` — `const typographyStyles = `.dcu-wb{--dcu-wb-disclosure-duration:var(--dcu-motion-move-duration);--dcu-wb-disclosure-ease:var(--dcu-motion-move-ease);font:14px/20px var(--dsw-font-family)}.dcu-wb-section-label{color:var(--`
- `src/client/CodexWorkspaceBrowser.tsx:322` — css — `font-weight: 500` — `const typographyStyles = `.dcu-wb{--dcu-wb-disclosure-duration:var(--dcu-motion-move-duration);--dcu-wb-disclosure-ease:var(--dcu-motion-move-ease);font:14px/20px var(--dsw-font-family)}.dcu-wb-section-label{color:var(--`
- `src/client/CodexWorkspaceBrowser.tsx:322` — css — `font-size: var(--dsw-font-size-base)` — `const typographyStyles = `.dcu-wb{--dcu-wb-disclosure-duration:var(--dcu-motion-move-duration);--dcu-wb-disclosure-ease:var(--dcu-motion-move-ease);font:14px/20px var(--dsw-font-family)}.dcu-wb-section-label{color:var(--`
- `src/client/CodexWorkspaceBrowser.tsx:322` — css — `line-height: 21px` — `const typographyStyles = `.dcu-wb{--dcu-wb-disclosure-duration:var(--dcu-motion-move-duration);--dcu-wb-disclosure-ease:var(--dcu-motion-move-ease);font:14px/20px var(--dsw-font-family)}.dcu-wb-section-label{color:var(--`
- `src/client/CodexWorkspaceBrowser.tsx:344` — css — `font-size: var(--dsw-font-size-base)` — `.dcu-wb-collection-body>.dcu-wb-empty,.dcu-wb-nochat{font-size:var(--dsw-font-size-base);line-height:21px;color:var(--dcu-sidebar-tertiary)} /* night3 surface-5 M3 已落：14px/21px（text-ui-base/21px，N1 活体 8/8 实测档）；M4 项目内 px-`
- `src/client/CodexWorkspaceBrowser.tsx:344` — css — `line-height: 21px` — `.dcu-wb-collection-body>.dcu-wb-empty,.dcu-wb-nochat{font-size:var(--dsw-font-size-base);line-height:21px;color:var(--dcu-sidebar-tertiary)} /* night3 surface-5 M3 已落：14px/21px（text-ui-base/21px，N1 活体 8/8 实测档）；M4 项目内 px-`
- `src/client/CodexWorkspaceBrowser.tsx:358` — css — `font-size: var(--dsw-font-size-base)` — `.dcu-wb-collection-label{gap:4px;min-height:32px;font-size:var(--dsw-font-size-base);font-weight:400}`
- `src/client/CodexWorkspaceBrowser.tsx:358` — css — `font-weight: 400` — `.dcu-wb-collection-label{gap:4px;min-height:32px;font-size:var(--dsw-font-size-base);font-weight:400}`
- `src/client/CodexWorkspaceBrowser.tsx:362` — css — `font-size: var(--dsw-font-size-sm)` — `.dcu-wb-collection-count{flex:none;font-size:var(--dsw-font-size-sm);font-weight:500} /* night2 surface-9 M2：宽栏档字重随药丸升 500；原 padding-left:8px 是裸文字时代的右侧间隔 hack，药丸自带内距后保留会变成胶囊左内距（bg 内不对称），故移除——最窄间距场景（标题省略到底）依赖 margin-left:`
- `src/client/CodexWorkspaceBrowser.tsx:362` — css — `font-weight: 500` — `.dcu-wb-collection-count{flex:none;font-size:var(--dsw-font-size-sm);font-weight:500} /* night2 surface-9 M2：宽栏档字重随药丸升 500；原 padding-left:8px 是裸文字时代的右侧间隔 hack，药丸自带内距后保留会变成胶囊左内距（bg 内不对称），故移除——最窄间距场景（标题省略到底）依赖 margin-left:`
- `src/client/ConnectorsSection.tsx:25` — css — `font-size: var(--dsw-font-size-xl)` — `.dcu-connectors{color:var(--dsw-alias-label-primary)}.dcu-connectors h2{margin:0;font-size:var(--dsw-font-size-xl);font-weight:600}.dcu-connectors p{margin:6px 0 var(--dcu-space-4);color:var(--dsw-alias-label-secondary);`
- `src/client/ConnectorsSection.tsx:25` — css — `font-weight: 600` — `.dcu-connectors{color:var(--dsw-alias-label-primary)}.dcu-connectors h2{margin:0;font-size:var(--dsw-font-size-xl);font-weight:600}.dcu-connectors p{margin:6px 0 var(--dcu-space-4);color:var(--dsw-alias-label-secondary);`
- `src/client/ConnectorsSection.tsx:25` — css — `font-size: var(--dsw-font-size-sm)` — `.dcu-connectors{color:var(--dsw-alias-label-primary)}.dcu-connectors h2{margin:0;font-size:var(--dsw-font-size-xl);font-weight:600}.dcu-connectors p{margin:6px 0 var(--dcu-space-4);color:var(--dsw-alias-label-secondary);`
- `src/client/ConnectorsSection.tsx:25` — css — `font-weight: 600` — `.dcu-connectors{color:var(--dsw-alias-label-primary)}.dcu-connectors h2{margin:0;font-size:var(--dsw-font-size-xl);font-weight:600}.dcu-connectors p{margin:6px 0 var(--dcu-space-4);color:var(--dsw-alias-label-secondary);`
- `src/client/ConnectorsSection.tsx:25` — css — `font-size: var(--dsw-font-size-sm)` — `.dcu-connectors{color:var(--dsw-alias-label-primary)}.dcu-connectors h2{margin:0;font-size:var(--dsw-font-size-xl);font-weight:600}.dcu-connectors p{margin:6px 0 var(--dcu-space-4);color:var(--dsw-alias-label-secondary);`
- `src/client/ConnectorsSection.tsx:25` — css — `font-size: var(--dsw-font-size-sm)` — `.dcu-connectors{color:var(--dsw-alias-label-primary)}.dcu-connectors h2{margin:0;font-size:var(--dsw-font-size-xl);font-weight:600}.dcu-connectors p{margin:6px 0 var(--dcu-space-4);color:var(--dsw-alias-label-secondary);`
- `src/client/ConnectorsSection.tsx:25` — css — `font-size: var(--dsw-font-size-sm)` — `.dcu-connectors{color:var(--dsw-alias-label-primary)}.dcu-connectors h2{margin:0;font-size:var(--dsw-font-size-xl);font-weight:600}.dcu-connectors p{margin:6px 0 var(--dcu-space-4);color:var(--dsw-alias-label-secondary);`
- `src/client/ConnectorsSection.tsx:56` — custom — `--text: #262626` — `const frameLightTheme = `:root{color-scheme:light;--bg:#f8f8f8;--card:#ffffff;--line:rgba(13,13,13,.1);--text:#262626;--text-2:#5c5c5c;--muted:#686868;--accent:#000000;--accent-hover:#404040;--accent-light:rgba(13,13,13,`
- `src/client/ConnectorsSection.tsx:56` — custom — `--text-2: #5c5c5c` — `const frameLightTheme = `:root{color-scheme:light;--bg:#f8f8f8;--card:#ffffff;--line:rgba(13,13,13,.1);--text:#262626;--text-2:#5c5c5c;--muted:#686868;--accent:#000000;--accent-hover:#404040;--accent-light:rgba(13,13,13,`
- `src/client/ConnectorsSection.tsx:57` — custom — `--text: #d4d4d4` — `const frameDarkTheme = `:root{color-scheme:dark;--bg:#161616;--card:#2b2b2b;--line:rgba(255,255,255,.1);--text:#d4d4d4;--text-2:#8f8f8f;--muted:#888888;--accent:#ffffff;--accent-hover:#d4d4d4;--accent-light:rgba(255,255,`
- `src/client/ConnectorsSection.tsx:57` — custom — `--text-2: #8f8f8f` — `const frameDarkTheme = `:root{color-scheme:dark;--bg:#161616;--card:#2b2b2b;--line:rgba(255,255,255,.1);--text:#d4d4d4;--text-2:#8f8f8f;--muted:#888888;--accent:#ffffff;--accent-hover:#d4d4d4;--accent-light:rgba(255,255,`
- `src/client/InputHistoryDock.tsx:19` — css — `font-size: var(--dsw-font-size-sm)` — `color:var(--dsw-alias-label-caption);font-size:var(--dsw-font-size-sm);line-height:18px;`
- `src/client/InputHistoryDock.tsx:19` — css — `line-height: 18px` — `color:var(--dsw-alias-label-caption);font-size:var(--dsw-font-size-sm);line-height:18px;`
- `src/client/TurnNavigator.tsx:35` — css — `line-height: 32px` — `.dcu-turn-summary{position:absolute;left:16px;top:var(--dcu-summary-top,50%);transform:translateY(-50%);box-sizing:border-box;width:max-content;max-width:240px;height:32px;padding:0 12px;border-radius:var(--dsw-radius-2x`
- `src/client/archive-confirm.ts:39` — css — `font-size: var(--dsw-font-size-lg)` — `.dcu-archive-title{margin:0;font-size:var(--dsw-font-size-lg);line-height:26px;font-weight:600}`
- `src/client/archive-confirm.ts:39` — css — `line-height: 26px` — `.dcu-archive-title{margin:0;font-size:var(--dsw-font-size-lg);line-height:26px;font-weight:600}`
- `src/client/archive-confirm.ts:39` — css — `font-weight: 600` — `.dcu-archive-title{margin:0;font-size:var(--dsw-font-size-lg);line-height:26px;font-weight:600}`
- `src/client/archive-confirm.ts:40` — css — `font-size: var(--dsw-font-size-base)` — `.dcu-archive-desc{margin:8px 0 0;color:var(--dcu-tip-secondary);font-size:var(--dsw-font-size-base);line-height:24px}`
- `src/client/archive-confirm.ts:40` — css — `line-height: 24px` — `.dcu-archive-desc{margin:8px 0 0;color:var(--dcu-tip-secondary);font-size:var(--dsw-font-size-base);line-height:24px}`
- `src/client/archive-confirm.ts:42` — css — `font-size: var(--dsw-font-size-base)` — `.dcu-archive-btn{appearance:none;min-height:36px;padding:0 16px;border:0;border-radius:var(--dsw-radius-lg);background:var(--dcu-secondary-bg);color:inherit;font:inherit;font-size:var(--dsw-font-size-base);cursor:pointer`
- `src/client/archive-confirm.ts:45` — css — `font-weight: 500` — `.dcu-archive-confirm{background:var(--dcu-state-error-fill);color:#fff;font-weight:500}`
- `src/client/composer-tool-menus.ts:6` — css — `font-size: var(--dsw-font-size-caption)` — `[class*="_heroWorkspaceRow"] button{min-height:28px;border-radius:var(--dsw-radius-full);font-size:var(--dsw-font-size-caption);line-height:20px}`
- `src/client/composer-tool-menus.ts:6` — css — `line-height: 20px` — `[class*="_heroWorkspaceRow"] button{min-height:28px;border-radius:var(--dsw-radius-full);font-size:var(--dsw-font-size-caption);line-height:20px}`
- `src/client/composer-tool-menus.ts:30` — css — `font-size: var(--dsw-font-size-base)` — `:is([data-dcu-tool-menu],[class*="_heroWorkspaceRow"] [data-gitgraph-popover]) :is([role=menuitem],[role=menuitemradio],[role=menuitemcheckbox],[role=option]){box-sizing:border-box;min-height:28px;padding:0 8px;gap:8px;b`
- `src/client/composer-tool-menus.ts:30` — css — `line-height: 21px` — `:is([data-dcu-tool-menu],[class*="_heroWorkspaceRow"] [data-gitgraph-popover]) :is([role=menuitem],[role=menuitemradio],[role=menuitemcheckbox],[role=option]){box-sizing:border-box;min-height:28px;padding:0 8px;gap:8px;b`
- `src/client/composer-tool-menus.ts:42` — css — `font-size: var(--dsw-font-size-caption)` — `[data-dcu-tool-empty]{padding:var(--dcu-space-2);font-size:var(--dsw-font-size-caption);color:var(--dsw-alias-label-secondary)}`
- `src/client/composer-tool-menus.ts:52` — css — `font-size: var(--dsw-font-size-base)` — `[data-conversation-scroll] [data-trigger-menu] [role=option]{box-sizing:border-box;width:100%;min-width:0;min-height:28px;padding:0 8px;gap:8px;border-radius:var(--dsw-radius-md);font-size:var(--dsw-font-size-base);line-`
- `src/client/composer-tool-menus.ts:52` — css — `line-height: 21px` — `[data-conversation-scroll] [data-trigger-menu] [role=option]{box-sizing:border-box;width:100%;min-width:0;min-height:28px;padding:0 8px;gap:8px;border-radius:var(--dsw-radius-md);font-size:var(--dsw-font-size-base);line-`
- `src/client/conversation-header.ts:52` — css — `line-height: 20px` — `header [data-dcu-inline-tabs] [role=tab]{box-sizing:border-box;position:relative;z-index:1;height:26px;padding:3px var(--dcu-space-2);margin:0;line-height:20px;color:var(--dsw-alias-label-tertiary);border:0;box-shadow:no`
- `src/client/conversation-header.ts:52` — css — `font-size: var(--dsw-font-size-caption)` — `header [data-dcu-inline-tabs] [role=tab]{box-sizing:border-box;position:relative;z-index:1;height:26px;padding:3px var(--dcu-space-2);margin:0;line-height:20px;color:var(--dsw-alias-label-tertiary);border:0;box-shadow:no`
- `src/client/conversation-header.ts:53` — css — `font-weight: 500` — `header [data-dcu-inline-tabs] [role=tab][aria-selected=true],header [data-dcu-inline-tabs] [role=tab][data-state=active]{color:var(--dsw-alias-button-info-fill);font-weight:500}`
- `src/client/conversation-header.ts:69` — css — `font-size: var(--dsw-font-size-base)` — `header [data-dcu-inline-tabs] [role="tab"].ST7X_W_tab{font-size:var(--dsw-font-size-base);font-weight:600}`
- `src/client/conversation-header.ts:69` — css — `font-weight: 600` — `header [data-dcu-inline-tabs] [role="tab"].ST7X_W_tab{font-size:var(--dsw-font-size-base);font-weight:600}`
- `src/client/conversation-layout.ts:107` — css — `line-height: ${ZCODE_LINE_HEIGHT` — `[data-conversation-scroll] .icaHSq_column p{line-height:${ZCODE_LINE_HEIGHT}px}`
- `src/client/conversation-layout.ts:119` — css — `font-size: var(--dsw-font-size-sm,12px)` — `font-size:var(--dsw-font-size-sm,12px);`
- `src/client/conversation-layout.ts:120` — css — `line-height: 21px` — `line-height:21px;`
- `src/client/conversation-layout.ts:204` — css — `line-height: calc(21px + var(--dsh-content-font-delta,0px))` — `line-height:calc(21px + var(--dsh-content-font-delta,0px));`
- `src/client/conversation-layout.ts:210` — css — `letter-spacing: normal` — `[data-conversation-scroll] .icaHSq_column .IzP3Va_bubble{letter-spacing:normal}`
- `src/client/conversation-layout.ts:278` — css — `font-size: var(--dsw-font-size-base,14px)` — `font-size:var(--dsw-font-size-base,14px);`
- `src/client/conversation-layout.ts:320` — css — `font-size: var(--dsw-font-size-sm,12px)` — `font-size:var(--dsw-font-size-sm,12px);`
- `src/client/conversation-layout.ts:338` — css — `letter-spacing: 0.025em` — `[data-conversation-scroll] .icaHSq_column{letter-spacing:0.025em}`
- `src/client/conversation-layout.ts:339` — css — `letter-spacing: 0.35px` — `[data-conversation-scroll] .icaHSq_column p{letter-spacing:0.35px}`
- `src/client/conversation-layout.ts:347` — css — `letter-spacing: normal` — `[data-conversation-scroll] .icaHSq_column code{letter-spacing:normal}`
- `src/client/conversation-layout.ts:348` — css — `letter-spacing: normal` — `[data-conversation-scroll] .icaHSq_column kbd{letter-spacing:normal;box-shadow:0 0 0 1px var(--dcu-kbd-shadow),0 3px 0 var(--dcu-kbd-shadow);border-radius:var(--dsw-radius-md);padding:.1875em .375em;font-size:.875em;font`
- `src/client/conversation-layout.ts:348` — css — `font-size: .875em` — `[data-conversation-scroll] .icaHSq_column kbd{letter-spacing:normal;box-shadow:0 0 0 1px var(--dcu-kbd-shadow),0 3px 0 var(--dcu-kbd-shadow);border-radius:var(--dsw-radius-md);padding:.1875em .375em;font-size:.875em;font`
- `src/client/conversation-layout.ts:348` — css — `font-weight: 500` — `[data-conversation-scroll] .icaHSq_column kbd{letter-spacing:normal;box-shadow:0 0 0 1px var(--dcu-kbd-shadow),0 3px 0 var(--dcu-kbd-shadow);border-radius:var(--dsw-radius-md);padding:.1875em .375em;font-size:.875em;font`
- `src/client/conversation-layout.ts:351` — css — `font-size: var(--dsw-font-size-xl,18px)` — `[data-conversation-scroll] .icaHSq_column h1{font-size:var(--dsw-font-size-xl,18px);line-height:31.5px;font-weight:600;margin:24px 0 16px}`
- `src/client/conversation-layout.ts:351` — css — `line-height: 31.5px` — `[data-conversation-scroll] .icaHSq_column h1{font-size:var(--dsw-font-size-xl,18px);line-height:31.5px;font-weight:600;margin:24px 0 16px}`
- `src/client/conversation-layout.ts:351` — css — `font-weight: 600` — `[data-conversation-scroll] .icaHSq_column h1{font-size:var(--dsw-font-size-xl,18px);line-height:31.5px;font-weight:600;margin:24px 0 16px}`
- `src/client/conversation-layout.ts:352` — css — `font-size: var(--dsw-font-size-lg,16px)` — `[data-conversation-scroll] .icaHSq_column h2{font-size:var(--dsw-font-size-lg,16px);line-height:28px;font-weight:600;margin:24px 0 16px}`
- `src/client/conversation-layout.ts:352` — css — `line-height: 28px` — `[data-conversation-scroll] .icaHSq_column h2{font-size:var(--dsw-font-size-lg,16px);line-height:28px;font-weight:600;margin:24px 0 16px}`
- `src/client/conversation-layout.ts:352` — css — `font-weight: 600` — `[data-conversation-scroll] .icaHSq_column h2{font-size:var(--dsw-font-size-lg,16px);line-height:28px;font-weight:600;margin:24px 0 16px}`
- `src/client/conversation-layout.ts:354` — css — `font-size: var(--dsw-font-size-base,14px)` — `[data-conversation-scroll] .icaHSq_column h4{font-size:var(--dsw-font-size-base,14px);line-height:24.5px;font-weight:600;margin:24px 0 16px}`
- `src/client/conversation-layout.ts:354` — css — `line-height: 24.5px` — `[data-conversation-scroll] .icaHSq_column h4{font-size:var(--dsw-font-size-base,14px);line-height:24.5px;font-weight:600;margin:24px 0 16px}`
- `src/client/conversation-layout.ts:354` — css — `font-weight: 600` — `[data-conversation-scroll] .icaHSq_column h4{font-size:var(--dsw-font-size-base,14px);line-height:24.5px;font-weight:600;margin:24px 0 16px}`
- `src/client/conversation-layout.ts:355` — css — `font-size: var(--dsw-font-size-base,14px)` — `[data-conversation-scroll] .icaHSq_column h5{font-size:var(--dsw-font-size-base,14px);line-height:24.5px;font-weight:500;margin:24px 0 16px}`
- `src/client/conversation-layout.ts:355` — css — `line-height: 24.5px` — `[data-conversation-scroll] .icaHSq_column h5{font-size:var(--dsw-font-size-base,14px);line-height:24.5px;font-weight:500;margin:24px 0 16px}`
- `src/client/conversation-layout.ts:355` — css — `font-weight: 500` — `[data-conversation-scroll] .icaHSq_column h5{font-size:var(--dsw-font-size-base,14px);line-height:24.5px;font-weight:500;margin:24px 0 16px}`
- `src/client/conversation-layout.ts:356` — css — `font-size: var(--dsw-font-size-base,14px)` — `[data-conversation-scroll] .icaHSq_column h6{font-size:var(--dsw-font-size-base,14px);line-height:24.5px;font-weight:400;margin:24px 0 16px}`
- `src/client/conversation-layout.ts:356` — css — `line-height: 24.5px` — `[data-conversation-scroll] .icaHSq_column h6{font-size:var(--dsw-font-size-base,14px);line-height:24.5px;font-weight:400;margin:24px 0 16px}`
- `src/client/conversation-layout.ts:356` — css — `font-weight: 400` — `[data-conversation-scroll] .icaHSq_column h6{font-size:var(--dsw-font-size-base,14px);line-height:24.5px;font-weight:400;margin:24px 0 16px}`
- `src/client/conversation-layout.ts:361` — css — `line-height: 24.5px` — `[data-conversation-scroll] .icaHSq_column li{padding-left:4px;line-height:24.5px}`
- `src/client/conversation-layout.ts:380` — css — `font-size: var(--dsw-font-size-sm,12px)` — `font-size:var(--dsw-font-size-sm,12px);`
- `src/client/conversation-layout.ts:394` — css — `font-weight: 500` — `font-weight:500;`
- `src/client/conversation-layout.ts:406` — css — `font-style: italic、font-weight:500，边框色 = 10% 前景。` — `margin-block 1.6em（22px）、font-style:italic、font-weight:500，边框色 = 10% 前景。`
- `src/client/conversation-layout.ts:423` — css — `font-size: var(--dsh-content-font-size,14px)` — `font-size:var(--dsh-content-font-size,14px);`
- `src/client/conversation-layout.ts:424` — css — `line-height: calc(24.5px + var(--dsh-content-font-delta,0px))` — `line-height:calc(24.5px + var(--dsh-content-font-delta,0px));`
- `src/client/conversation-layout.ts:437` — css — `font-size: var(--dsh-content-font-size,14px)` — `font-size:var(--dsh-content-font-size,14px);`
- `src/client/conversation-layout.ts:438` — css — `line-height: calc(24.5px + var(--dsh-content-font-delta,0px))` — `line-height:calc(24.5px + var(--dsh-content-font-delta,0px));`
- `src/client/conversation-layout.ts:442` — css — `font-weight: 400` — `font-weight:400;`
- `src/client/conversation-layout.ts:465` — css — `font-style: italic` — `font-style:italic;`
- `src/client/conversation-layout.ts:466` — css — `font-weight: 500` — `font-weight:500;`
- `src/client/conversation-layout.ts:493` — css — `font-weight: 500` — `[data-conversation-scroll] .icaHSq_column strong{font-weight:500}`
- `src/client/conversation-layout.ts:505` — css — `font-size: var(--dsw-font-size-base)` — `font-size:var(--dsw-font-size-base);`
- `src/client/cost-meter-chip.ts:5` — css — `letter-spacing: -.5px + padding 归零 + margin-left:-8px，凑出 25px 让长文本单行放下。` — `*   letter-spacing:-.5px + padding 归零 + margin-left:-8px，凑出 25px 让长文本单行放下。`
- `src/client/new-conversation-style.ts:15` — css — `font-size: var(--dsw-font-size-display)` — `[data-phase=hero] [class*="_composerHero"] [class$="_headline"]{grid-template-columns:46px auto auto;font-size:var(--dsw-font-size-display);line-height:calc(var(--dsw-font-size-display) + 10px)}`
- `src/client/new-conversation-style.ts:15` — css — `line-height: calc(var(--dsw-font-size-display) + 10px)` — `[data-phase=hero] [class*="_composerHero"] [class$="_headline"]{grid-template-columns:46px auto auto;font-size:var(--dsw-font-size-display);line-height:calc(var(--dsw-font-size-display) + 10px)}`
- `src/client/new-conversation-style.ts:19` — css — `font-weight: 400` — `[data-phase=hero] [class*="_heroWorkspaceRow"]>[class$="_workspace"]{min-width:0;max-width:100%;font-weight:400}`
- `src/client/new-conversation-style.ts:26` — css — `line-height: 18px` — `.dcu-home-card>span{min-width:0;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;white-space:normal;line-height:18px;text-wrap:pretty}`
- `src/client/settings-page-styles.ts:50` — custom — `--sp-text: var(--dsw-alias-label-primary)` — `--sp-card:var(--dsw-alias-settings-card-fill);--sp-border:var(--dsw-alias-border-l2);--sp-text:var(--dsw-alias-label-primary);--sp-muted:#6b6b6b;--sp-muted-on-card:#6b6b6b;--sp-hover:var(--dsw-alias-interactive-bg-hover)`
- `src/client/settings-page-styles.ts:62` — custom — `--sp-text: var(--dcu-sidebar-navigation,#262626)` — `.dcu-settings-nav{--sp-text:var(--dcu-sidebar-navigation,#262626);--sp-muted:var(--dcu-sidebar-secondary,#5c5c5c);--sp-hover:var(--dcu-sidebar-hover,rgba(13,13,13,.05));--sp-active:var(--dcu-sidebar-selected,rgba(13,13,1`
- `src/client/settings-page-styles.ts:69` — custom — `--sp-text: var(--dcu-sidebar-navigation,#d4d4d4)` — `body[data-ds-dark-theme] .dcu-settings-nav{--sp-text:var(--dcu-sidebar-navigation,#d4d4d4);--sp-muted:var(--dcu-sidebar-secondary,#888888);--sp-hover:var(--dcu-sidebar-selected,rgba(255,255,255,.1));--sp-active:var(--dcu`
- `src/client/settings-page-styles.ts:74` — css — `font-size: var(--dsw-font-size-caption)` — `.dcu-settings-search input{width:100%;min-width:0;border:0;background:transparent;color:var(--sp-text);outline:none;font-size:var(--dsw-font-size-caption)}`
- `src/client/settings-page-styles.ts:75` — css — `line-height: 20px` — `.dcu-settings-search input[type=search]{appearance:none;padding:0;border-radius:0;box-shadow:none;line-height:20px}`
- `src/client/settings-page-styles.ts:79` — css — `font-size: var(--dsw-font-size-sm)` — `.dcu-settings-group-label{margin:0 10px 4px;color:var(--dcu-settings-group-label,#595959);font-size:var(--dsw-font-size-sm);font-weight:500}`
- `src/client/settings-page-styles.ts:79` — css — `font-weight: 500` — `.dcu-settings-group-label{margin:0 10px 4px;color:var(--dcu-settings-group-label,#595959);font-size:var(--dsw-font-size-sm);font-weight:500}`
- `src/client/settings-page-styles.ts:80` — css — `font-size: var(--dcu-settings-nav-size,var(--dsw-font-size-base))!important` — `.dcu-settings-link{display:flex;align-items:center;gap:8px;height:32px;min-height:32px;min-width:0;width:100%;padding:0 10px;border:0;border-radius:var(--dsw-radius-xl);overflow:hidden;background:transparent;color:var(--`
- `src/client/settings-page-styles.ts:90` — css — `font-size: var(--dsw-font-size-caption)` — `.dcu-settings-empty{padding:8px;color:var(--sp-muted);font-size:var(--dsw-font-size-caption)}`
- `src/client/settings-page-styles.ts:106` — css — `font-size: var(--dsw-font-size-xl)` — `.dcu-settings-heading h1,.dcu-settings-inner:is([data-settings-section=models],[data-settings-section=plugins],[data-settings-section=agent-presets]) [class$="_section"]>h2:is([class$="_title"],[class$="_heading"]){margi`
- `src/client/settings-page-styles.ts:106` — css — `line-height: 26px` — `.dcu-settings-heading h1,.dcu-settings-inner:is([data-settings-section=models],[data-settings-section=plugins],[data-settings-section=agent-presets]) [class$="_section"]>h2:is([class$="_title"],[class$="_heading"]){margi`
- `src/client/settings-page-styles.ts:106` — css — `font-weight: 600` — `.dcu-settings-heading h1,.dcu-settings-inner:is([data-settings-section=models],[data-settings-section=plugins],[data-settings-section=agent-presets]) [class$="_section"]>h2:is([class$="_title"],[class$="_heading"]){margi`
- `src/client/settings-page-styles.ts:106` — css — `letter-spacing: -.2px` — `.dcu-settings-heading h1,.dcu-settings-inner:is([data-settings-section=models],[data-settings-section=plugins],[data-settings-section=agent-presets]) [class$="_section"]>h2:is([class$="_title"],[class$="_heading"]){margi`
- `src/client/settings-page-styles.ts:107` — css — `font-size: var(--dsw-font-size-base)` — `.dcu-settings-inner:is([data-settings-section=models],[data-settings-section=plugins],[data-settings-section=agent-presets]) [class$="_section"]>p[class$="_intro"]{margin:0;font-size:var(--dsw-font-size-base);line-height`
- `src/client/settings-page-styles.ts:107` — css — `line-height: 22px` — `.dcu-settings-inner:is([data-settings-section=models],[data-settings-section=plugins],[data-settings-section=agent-presets]) [class$="_section"]>p[class$="_intro"]{margin:0;font-size:var(--dsw-font-size-base);line-height`
- `src/client/settings-page-styles.ts:111` — css — `font-size: var(--dsw-font-size-sm)` — `.dcu-settings-actions button{font-size:var(--dsw-font-size-sm)}`
- `src/client/settings-page-styles.ts:114` — css — `font-size: var(--dsw-font-size-lg)` — `.dcu-settings-general-group h2{margin:0 0 16px;font-size:var(--dsw-font-size-lg);font-weight:600;color:var(--sp-text)}`
- `src/client/settings-page-styles.ts:114` — css — `font-weight: 600` — `.dcu-settings-general-group h2{margin:0 0 16px;font-size:var(--dsw-font-size-lg);font-weight:600;color:var(--sp-text)}`
- `src/client/settings-page-styles.ts:125` — css — `font-size: var(--dsw-font-size-base)` — `font-size:var(--dsw-font-size-base);`
- `src/client/settings-page-styles.ts:131` — css — `font-size: var(--dsw-font-size-caption)` — `.dcu-settings-row button{font-size:var(--dsw-font-size-caption);border-radius:var(--dsw-radius-lg)}`
- `src/client/settings-page-styles.ts:133` — css — `font-size: var(--dsw-font-size-base)` — `.dcu-settings-document{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:16px 0;font-size:var(--dsw-font-size-base);line-height:20px}`
- `src/client/settings-page-styles.ts:133` — css — `line-height: 20px` — `.dcu-settings-document{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:16px 0;font-size:var(--dsw-font-size-base);line-height:20px}`
- `src/client/settings-page-styles.ts:134` — css — `font-size: var(--dsw-font-size-base)` — `.dcu-settings-developer-tools{display:flex;align-items:center;justify-content:space-between;gap:24px;width:100%;padding:12px 0;font-size:var(--dsw-font-size-base);line-height:20px}`
- `src/client/settings-page-styles.ts:134` — css — `line-height: 20px` — `.dcu-settings-developer-tools{display:flex;align-items:center;justify-content:space-between;gap:24px;width:100%;padding:12px 0;font-size:var(--dsw-font-size-base);line-height:20px}`
- `src/client/settings-page-styles.ts:136` — css — `font-size: var(--dsw-font-size-base)` — `.dcu-settings-developer-tools-title{font-size:var(--dsw-font-size-base);line-height:20px;font-weight:400;color:var(--sp-text)}`
- `src/client/settings-page-styles.ts:136` — css — `line-height: 20px` — `.dcu-settings-developer-tools-title{font-size:var(--dsw-font-size-base);line-height:20px;font-weight:400;color:var(--sp-text)}`
- `src/client/settings-page-styles.ts:136` — css — `font-weight: 400` — `.dcu-settings-developer-tools-title{font-size:var(--dsw-font-size-base);line-height:20px;font-weight:400;color:var(--sp-text)}`
- `src/client/settings-page-styles.ts:137` — css — `font-size: var(--dsw-font-size-caption)` — `.dcu-settings-developer-tools-description{margin-top:4px;font-size:var(--dsw-font-size-caption);line-height:18px;color:var(--sp-muted)}`
- `src/client/settings-page-styles.ts:137` — css — `line-height: 18px` — `.dcu-settings-developer-tools-description{margin-top:4px;font-size:var(--dsw-font-size-caption);line-height:18px;color:var(--sp-muted)}`
- `src/client/settings-page-styles.ts:141` — css — `font-size: var(--dsw-font-size-caption)` — `.dcu-settings-developer-tools-error{margin-top:4px;font-size:var(--dsw-font-size-caption);line-height:18px;color:var(--dcu-state-error-text)}`
- `src/client/settings-page-styles.ts:141` — css — `line-height: 18px` — `.dcu-settings-developer-tools-error{margin-top:4px;font-size:var(--dsw-font-size-caption);line-height:18px;color:var(--dcu-state-error-text)}`
- `src/client/settings-page-styles.ts:155` — css — `font-size: var(--dsw-font-size-sm)` — `.dcu-settings-document p{margin:4px 0 0;font-size:var(--dsw-font-size-sm);color:var(--sp-muted);overflow-wrap:anywhere}`
- `src/client/settings-page-styles.ts:156` — css — `font-size: var(--dsw-font-size-caption)` — `.dcu-settings-document button{flex:none;min-height:32px;padding:6px var(--dcu-space-3);border:0;border-radius:var(--dsw-radius-lg);background:var(--sp-hover);color:var(--sp-text);font:inherit;font-size:var(--dsw-font-siz`
- `src/client/settings-page-styles.ts:209` — css — `font-size: var(--dsw-font-size-headline)` — `@media(max-width:600px){.dcu-settings-page{grid-template-columns:1fr;grid-template-rows:auto minmax(0,1fr)}.dcu-settings-nav{padding:8px 12px;max-height:220px;border-right:0;border-bottom:1px solid var(--sp-border)}.dcu-`
- `src/client/skin-envelope.ts:61` — css — `font-family: var(--dsw-font-family)` — ``${SURFACE_LIST}{font-family:var(--dsw-font-family)}`,`
- `src/client/zcode-theme.ts:51` — custom — `--dcu-state-success-text: #176c31` — `--dcu-state-success-text:#176c31;--dcu-state-error-text:#b3261e;--dcu-state-warn-text:#8a4b00;`
- `src/client/zcode-theme.ts:51` — custom — `--dcu-state-error-text: #b3261e` — `--dcu-state-success-text:#176c31;--dcu-state-error-text:#b3261e;--dcu-state-warn-text:#8a4b00;`
- `src/client/zcode-theme.ts:51` — custom — `--dcu-state-warn-text: #8a4b00` — `--dcu-state-success-text:#176c31;--dcu-state-error-text:#b3261e;--dcu-state-warn-text:#8a4b00;`
- `src/client/zcode-theme.ts:77` — custom — `--dcu-state-success-text: #46bf72` — `--dcu-state-success-text:#46bf72;--dcu-state-error-text:#ff5c5c;--dcu-state-warn-text:#ff8a30;`
- `src/client/zcode-theme.ts:77` — custom — `--dcu-state-error-text: #ff5c5c` — `--dcu-state-success-text:#46bf72;--dcu-state-error-text:#ff5c5c;--dcu-state-warn-text:#ff8a30;`
- `src/client/zcode-theme.ts:77` — custom — `--dcu-state-warn-text: #ff8a30` — `--dcu-state-success-text:#46bf72;--dcu-state-error-text:#ff5c5c;--dcu-state-warn-text:#ff8a30;`
- `src/client/zcode-theme.ts:197` — css — `font-size: var(--dsw-font-size-sm)` — `.dcu-state,.dcu-wb-error{display:block;padding:8px 10px;border-radius:var(--dsw-radius-lg);font-size:var(--dsw-font-size-sm);line-height:20px;color:var(--dcu-sidebar-secondary)}`
- `src/client/zcode-theme.ts:197` — css — `line-height: 20px` — `.dcu-state,.dcu-wb-error{display:block;padding:8px 10px;border-radius:var(--dsw-radius-lg);font-size:var(--dsw-font-size-sm);line-height:20px;color:var(--dcu-sidebar-secondary)}`
- `src/client/zcode-theme.ts:439` — css — `font-size: var(--dsw-font-size-base)` — `.dcu-ctx-menu button[role=menuitem]{gap:8px;padding:4px 8px;border-radius:var(--dsw-radius-md);font-size:var(--dsw-font-size-base);line-height:1.625}`
- `src/client/zcode-theme.ts:439` — css — `line-height: 1.625` — `.dcu-ctx-menu button[role=menuitem]{gap:8px;padding:4px 8px;border-radius:var(--dsw-radius-md);font-size:var(--dsw-font-size-base);line-height:1.625}`

## 附录 H：主样式表全部 text/leading/tracking/font 自定义属性（109 条）

- `--tw-leading: initial` — `*,:before,:after,::backdrop` — `out/renderer/assets/styles-BBAJDbtu.css@1:4405`
- `--tw-font-weight: initial` — `*,:before,:after,::backdrop` — `out/renderer/assets/styles-BBAJDbtu.css@1:4426`
- `--tw-tracking: initial` — `*,:before,:after,::backdrop` — `out/renderer/assets/styles-BBAJDbtu.css@1:4451`
- `--font-sans: ui-sans-serif, system-ui, sans-serif, "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol", "Noto Color Emoji"` — `:root,:host` — `out/renderer/assets/styles-BBAJDbtu.css@1:6110`
- `--font-mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", "Microsoft YaHei UI", "Microsoft YaHei", "PingFang SC", "Noto Sans CJK SC", monospace` — `:root,:host` — `out/renderer/assets/styles-BBAJDbtu.css@1:6237`
- `--text-xs: .75rem` — `:root,:host` — `out/renderer/assets/styles-BBAJDbtu.css@1:12307`
- `--text-xs--line-height: calc(1 / .75)` — `:root,:host` — `out/renderer/assets/styles-BBAJDbtu.css@1:12324`
- `--text-sm: .875rem` — `:root,:host` — `out/renderer/assets/styles-BBAJDbtu.css@1:12361`
- `--text-sm--line-height: calc(1.25 / .875)` — `:root,:host` — `out/renderer/assets/styles-BBAJDbtu.css@1:12379`
- `--text-base: 1rem` — `:root,:host` — `out/renderer/assets/styles-BBAJDbtu.css@1:12420`
- `--text-base--line-height: calc(1.5 / 1)` — `:root,:host` — `out/renderer/assets/styles-BBAJDbtu.css@1:12437`
- `--text-lg: 1.125rem` — `:root,:host` — `out/renderer/assets/styles-BBAJDbtu.css@1:12476`
- `--text-lg--line-height: calc(1.75 / 1.125)` — `:root,:host` — `out/renderer/assets/styles-BBAJDbtu.css@1:12495`
- `--text-xl: 1.25rem` — `:root,:host` — `out/renderer/assets/styles-BBAJDbtu.css@1:12537`
- `--text-xl--line-height: calc(1.75 / 1.25)` — `:root,:host` — `out/renderer/assets/styles-BBAJDbtu.css@1:12555`
- `--text-2xl: 1.5rem` — `:root,:host` — `out/renderer/assets/styles-BBAJDbtu.css@1:12596`
- `--text-2xl--line-height: calc(2 / 1.5)` — `:root,:host` — `out/renderer/assets/styles-BBAJDbtu.css@1:12614`
- `--text-3xl: 1.875rem` — `:root,:host` — `out/renderer/assets/styles-BBAJDbtu.css@1:12652`
- `--text-3xl--line-height: calc(2.25 / 1.875)` — `:root,:host` — `out/renderer/assets/styles-BBAJDbtu.css@1:12672`
- `--font-weight-normal: 400` — `:root,:host` — `out/renderer/assets/styles-BBAJDbtu.css@1:12715`
- `--font-weight-medium: 500` — `:root,:host` — `out/renderer/assets/styles-BBAJDbtu.css@1:12740`
- `--font-weight-semibold: 600` — `:root,:host` — `out/renderer/assets/styles-BBAJDbtu.css@1:12765`
- `--font-weight-bold: 700` — `:root,:host` — `out/renderer/assets/styles-BBAJDbtu.css@1:12792`
- `--tracking-tight: -.025em` — `:root,:host` — `out/renderer/assets/styles-BBAJDbtu.css@1:12815`
- `--tracking-normal: 0em` — `:root,:host` — `out/renderer/assets/styles-BBAJDbtu.css@1:12840`
- `--tracking-wide: .025em` — `:root,:host` — `out/renderer/assets/styles-BBAJDbtu.css@1:12862`
- `--tracking-widest: .1em` — `:root,:host` — `out/renderer/assets/styles-BBAJDbtu.css@1:12885`
- `--leading-tight: 1.25` — `:root,:host` — `out/renderer/assets/styles-BBAJDbtu.css@1:12908`
- `--leading-snug: 1.375` — `:root,:host` — `out/renderer/assets/styles-BBAJDbtu.css@1:12929`
- `--leading-normal: 1.5` — `:root,:host` — `out/renderer/assets/styles-BBAJDbtu.css@1:12950`
- `--leading-relaxed: 1.625` — `:root,:host` — `out/renderer/assets/styles-BBAJDbtu.css@1:12971`
- `--default-font-family: var(--font-sans)` — `:root,:host` — `out/renderer/assets/styles-BBAJDbtu.css@1:13764`
- `--text-ui-settings-title: calc(var(--ui-font-size) + 10px)` — `:root,:host` — `out/renderer/assets/styles-BBAJDbtu.css@1:13847`
- `--text-ui-settings-title--line-height: calc(4 / 3)` — `:root,:host` — `out/renderer/assets/styles-BBAJDbtu.css@1:13905`
- `--text-ui-settings-title-lg: calc(var(--ui-font-size) + 16px)` — `:root,:host` — `out/renderer/assets/styles-BBAJDbtu.css@1:13955`
- `--text-ui-settings-title-lg--line-height: 1.2` — `:root,:host` — `out/renderer/assets/styles-BBAJDbtu.css@1:14016`
- `--text-ui-xl: calc(var(--ui-font-size) + 4px)` — `:root,:host` — `out/renderer/assets/styles-BBAJDbtu.css@1:14061`
- `--text-ui-lg: calc(var(--ui-font-size) + 2px)` — `:root,:host` — `out/renderer/assets/styles-BBAJDbtu.css@1:14106`
- `--text-ui-base: var(--ui-font-size)` — `:root,:host` — `out/renderer/assets/styles-BBAJDbtu.css@1:14151`
- `--text-ui-caption: calc(var(--ui-font-size) - 1px)` — `:root,:host` — `out/renderer/assets/styles-BBAJDbtu.css@1:14186`
- `--text-ui-sm: calc(var(--ui-font-size) - 2px)` — `:root,:host` — `out/renderer/assets/styles-BBAJDbtu.css@1:14236`
- `--text-ui-xs: calc(var(--ui-font-size) - 4px)` — `:root,:host` — `out/renderer/assets/styles-BBAJDbtu.css@1:14281`
- `--text-ui-2xs: calc(var(--ui-font-size) - 5px)` — `:root,:host` — `out/renderer/assets/styles-BBAJDbtu.css@1:14326`
- `--tracking-wf-label: .09em` — `:root,:host` — `out/renderer/assets/styles-BBAJDbtu.css@1:14372`
- `--text-mobile-input-safe: 16px` — `:root,:host` — `out/renderer/assets/styles-BBAJDbtu.css@1:14398`
- `--font-sans: ui-sans-serif, system-ui, sans-serif, "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol", "Noto Color Emoji"` — `:root:lang(ja) [lang]:not(:lang(ja))` — `out/renderer/assets/styles-BBAJDbtu.css@1:28636`
- `--default-font-family: var(--font-sans)` — `:root:lang(ja) [lang]:not(:lang(ja))` — `out/renderer/assets/styles-BBAJDbtu.css@1:28763`
- `--tw-leading: calc(var(--spacing) * 3)` — `.leading-3` — `out/renderer/assets/styles-BBAJDbtu.css@1:157837`
- `--tw-leading: calc(var(--spacing) * 4)` — `.leading-4` — `out/renderer/assets/styles-BBAJDbtu.css@1:157923`
- `--tw-leading: calc(var(--spacing) * 4.5)` — `.leading-4\.5` — `out/renderer/assets/styles-BBAJDbtu.css@1:158012`
- `--tw-leading: calc(var(--spacing) * 5)` — `.leading-5` — `out/renderer/assets/styles-BBAJDbtu.css@1:158102`
- `--tw-leading: calc(var(--spacing) * 6)` — `.leading-6` — `out/renderer/assets/styles-BBAJDbtu.css@1:158188`
- `--tw-leading: calc(var(--spacing) * 7)` — `.leading-7` — `out/renderer/assets/styles-BBAJDbtu.css@1:158274`
- `--tw-leading: 1.5` — `.leading-\[1\.5\]` — `out/renderer/assets/styles-BBAJDbtu.css@1:158367`
- `--tw-leading: 1.6` — `.leading-\[1\.6\]` — `out/renderer/assets/styles-BBAJDbtu.css@1:158418`
- `--tw-leading: 1.15` — `.leading-\[1\.15\]` — `out/renderer/assets/styles-BBAJDbtu.css@1:158470`
- `--tw-leading: 1.25` — `.leading-\[1\.25\]` — `out/renderer/assets/styles-BBAJDbtu.css@1:158524`
- `--tw-leading: 1.75` — `.leading-\[1\.75\]` — `out/renderer/assets/styles-BBAJDbtu.css@1:158578`
- `--tw-leading: 17px` — `.leading-\[17px\]` — `out/renderer/assets/styles-BBAJDbtu.css@1:158631`
- `--tw-leading: 18px` — `.leading-\[18px\]` — `out/renderer/assets/styles-BBAJDbtu.css@1:158684`
- `--tw-leading: 26px` — `.leading-\[26px\]` — `out/renderer/assets/styles-BBAJDbtu.css@1:158737`
- `--tw-leading: 34px` — `.leading-\[34px\]` — `out/renderer/assets/styles-BBAJDbtu.css@1:158790`
- `--tw-leading: inherit` — `.leading-\[inherit\]` — `out/renderer/assets/styles-BBAJDbtu.css@1:158846`
- `--tw-leading: 1` — `.leading-none` — `out/renderer/assets/styles-BBAJDbtu.css@1:158901`
- `--tw-leading: var(--leading-normal)` — `.leading-normal` — `out/renderer/assets/styles-BBAJDbtu.css@1:158946`
- `--tw-leading: var(--leading-relaxed)` — `.leading-relaxed` — `out/renderer/assets/styles-BBAJDbtu.css@1:159032`
- `--tw-leading: var(--leading-snug)` — `.leading-snug` — `out/renderer/assets/styles-BBAJDbtu.css@1:159117`
- `--tw-leading: var(--leading-tight)` — `.leading-tight` — `out/renderer/assets/styles-BBAJDbtu.css@1:159197`
- `--tw-font-weight: var(--font-weight-bold)` — `.font-bold` — `out/renderer/assets/styles-BBAJDbtu.css@1:159275`
- `--tw-font-weight: var(--font-weight-medium)` — `.font-medium` — `out/renderer/assets/styles-BBAJDbtu.css@1:159365`
- `--tw-font-weight: var(--font-weight-normal)` — `.font-normal` — `out/renderer/assets/styles-BBAJDbtu.css@1:159459`
- `--tw-font-weight: var(--font-weight-semibold)` — `.font-semibold` — `out/renderer/assets/styles-BBAJDbtu.css@1:159555`
- `--tw-tracking: -.005em` — `.tracking-\[-0\.005em\]` — `out/renderer/assets/styles-BBAJDbtu.css@1:159664`
- `--tw-tracking: -.08px` — `.tracking-\[-0\.08px\]` — `out/renderer/assets/styles-BBAJDbtu.css@1:159732`
- `--tw-tracking: -.12px` — `.tracking-\[-0\.12px\]` — `out/renderer/assets/styles-BBAJDbtu.css@1:159798`
- `--tw-tracking: -.18px` — `.tracking-\[-0\.18px\]` — `out/renderer/assets/styles-BBAJDbtu.css@1:159864`
- `--tw-tracking: -.035em` — `.tracking-\[-0\.035em\]` — `out/renderer/assets/styles-BBAJDbtu.css@1:159931`
- `--tw-tracking: .08em` — `.tracking-\[0\.08em\]` — `out/renderer/assets/styles-BBAJDbtu.css@1:159998`
- `--tw-tracking: .114px` — `.tracking-\[0\.114px\]` — `out/renderer/assets/styles-BBAJDbtu.css@1:160062`
- `--tw-tracking: var(--tracking-normal)` — `.tracking-normal` — `out/renderer/assets/styles-BBAJDbtu.css@1:160122`
- `--tw-tracking: var(--tracking-tight)` — `.tracking-tight` — `out/renderer/assets/styles-BBAJDbtu.css@1:160213`
- `--tw-tracking: var(--tracking-wf-label)` — `.tracking-wf-label` — `out/renderer/assets/styles-BBAJDbtu.css@1:160305`
- `--tw-tracking: var(--tracking-wide)` — `.tracking-wide` — `out/renderer/assets/styles-BBAJDbtu.css@1:160399`
- `--tw-tracking: var(--tracking-widest)` — `.tracking-widest` — `out/renderer/assets/styles-BBAJDbtu.css@1:160487`
- `--tw-font-weight: var(--font-weight-medium)` — `.file\:font-medium::file-selector-button` — `out/renderer/assets/styles-BBAJDbtu.css@1:223062`
- `--tw-leading: calc(var(--spacing) * 5)` — `.sm\:leading-5` — `out/renderer/assets/styles-BBAJDbtu.css@1:301808`
- `--tw-leading: calc(var(--spacing) * 6)` — `.sm\:leading-6` — `out/renderer/assets/styles-BBAJDbtu.css@1:301898`
- `--tw-leading: calc(var(--spacing) * 5)` — `.md\:leading-5` — `out/renderer/assets/styles-BBAJDbtu.css@1:304631`
- `--tw-leading: var(--leading-relaxed)` — `.md\:leading-relaxed` — `out/renderer/assets/styles-BBAJDbtu.css@1:304727`
- `--tw-font-weight: var(--font-weight-semibold)` — `.prose-headings\:font-semibold :where(h1,h2,h3,h4,h5,h6,th):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:326881`
- `--tw-tracking: var(--tracking-tight)` — `.prose-headings\:tracking-tight :where(h1,h2,h3,h4,h5,h6,th):not(:where([class~=not-prose],[class~=not-prose] *))` — `out/renderer/assets/styles-BBAJDbtu.css@1:327080`
- `--tw-font-weight: var(--font-weight-medium)` — `:is(.\*\*\:\[\[cmdk-group-heading\]\]\:font-medium *)[cmdk-group-heading]` — `out/renderer/assets/styles-BBAJDbtu.css@1:360449`
- `--tw-font-weight: var(--font-weight-normal)` — `.\[\&\>span\]\:font-normal>span` — `out/renderer/assets/styles-BBAJDbtu.css@1:371204`
- `--ui-font-size: 14px` — `:root` — `out/renderer/assets/styles-BBAJDbtu.css@1:429666`
- `--font-mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", "Hiragino Sans", "Hiragino Kaku Gothic ProN", "Yu Gothic UI", "Meiryo", "Noto Sans CJK JP", "Noto Sans JP", "Microsoft YaHei UI", "PingFang SC", monospace` — `:root:lang(ja)` — `out/renderer/assets/styles-BBAJDbtu.css@1:430645`
- `--font-mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans CJK KR", "Noto Sans KR", "Microsoft YaHei UI", "PingFang SC", monospace` — `:root:lang(ko)` — `out/renderer/assets/styles-BBAJDbtu.css@1:430916`
- `--font-sans: "ZCode Han JP", "ZCode Han SC", ui-sans-serif, system-ui, sans-serif, "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol", "Noto Color Emoji"` — `:root:lang(ja)` — `out/renderer/assets/styles-BBAJDbtu.css@1:431921`
- `--default-font-family: var(--font-sans)` — `:root:lang(ja)` — `out/renderer/assets/styles-BBAJDbtu.css@1:432080`
- `--font-size-base: var(--font-text-md-size, 14px)` — `:root` — `out/plugin-sandbox/visualize.css@82:3`
- `--font-sans: -apple-system, system-ui, "Segoe UI", sans-serif` — `:root` — `out/plugin-sandbox/visualize.css@97:3`
- `--font-mono: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "Liberation Mono",     monospace` — `:root` — `out/plugin-sandbox/visualize.css@98:3`
- `--font-size-normal: var(--font-size-base)` — `:root` — `out/plugin-sandbox/visualize.css@101:3`
- `--font-size-tooltip: calc(var(--font-size-base) - 1px)` — `:root` — `out/plugin-sandbox/visualize.css@102:3`
- `--font-size-small: var(--font-text-sm-size, calc(var(--font-size-base) - 2px))` — `:root` — `out/plugin-sandbox/visualize.css@103:3`
- `--font-size-h1: var(--font-heading-md-size, calc(var(--font-size-base) + 4px))` — `:root` — `out/plugin-sandbox/visualize.css@104:3`
- `--font-size-h2: var(--font-heading-sm-size, calc(var(--font-size-base) + 2px))` — `:root` — `out/plugin-sandbox/visualize.css@105:3`
- `--font-size-h3: var(--font-heading-xs-size, var(--font-size-base))` — `:root` — `out/plugin-sandbox/visualize.css@106:3`
- `--font-weight-normal: 400` — `:root` — `out/plugin-sandbox/visualize.css@107:3`
- `--font-weight-medium: 500` — `:root` — `out/plugin-sandbox/visualize.css@108:3`

## 下一轮

`state.cursor` 从 2（typography）推进到 3（motion），round 仍为 2；下一份报告为 `analysis/motion-r2.md`，核对 `--dcu-motion-*` 与宿主 `durations` / `easings` 信号。
