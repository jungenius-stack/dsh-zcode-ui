# geometry-r2：ZCode 4.1.2 几何 / 间距 / 圆角 / 阴影深读（对账 geometry-r1）

> 持续开采第 17 轮（surface = geometry，round 2）。本轮只写 `analysis/geometry-r2.md` 与 `analysis/state.json`；未改插件源码，未连 9224/9223，未执行任何发布动作。

## 0. 结论先行

1. **r1 的「几何全部对齐、没有需要改的代码」证据不足。** 本批静态证据显示至少 3 类可核对差异：v4 用户气泡的 `corner-shape: squircle` 分支、宿主动态面板圆角与插件注释中的 28px 说法冲突、阴影阶梯并非逐档一一对应。是否构成视觉缺陷需运行时量测，本轮不做结论。
2. **r1 有 2 处计数口径错误。** 主样式表 `padding` 真实声明 58 条（r1 记 61，多出的 3 条是 `--v4-message-inline-padding:` 自定义属性名被正则误吞）；`box-shadow` 真实声明 81 条（r1 记 84，多出的 2 条是 `--highspeed-share-dialog-box-shadow:` 自定义属性名、1 条是 `-webkit-box-shadow` 前缀重复）。`border-radius` 精确属性 78 条与 r1 一致，但 r1 漏掉 58 条四角专用 `border-*-radius` 声明。
3. **r1 的「24px 档是唯一未使用差异」结论过强。** 主样式表 `:root` 明确声明 `--radius-3xl: 1.5rem`（24px）并被 `.rounded-3xl` 消费 1 次；宿主启动页 `index.html` 内联样式还有 `border-radius:24px`（96×96 徽标），插件启动层用同一字面量对齐。
4. **catalog 的几何信号不可直接当规格。** `radii/shadows/spacing` 共 65/82/649 个不同值、326/174/3435 次出现；但采集器把全 asar CSS 与 renderer JS 一锅扫描，node_modules 占比很高，且每个值只保存 3 条来源样例。`spacing` 正则只覆盖 `padding|margin|gap*`，`radii` 正则只匹配 `border-radius:` 精确属性，不含四角半径。
5. **插件当前实现以 4px 为基数但主要用字面量。** `src/client` 99 个现行 `.ts/.tsx` 中检出 616 条几何声明；351 条间距声明里仅 33 条走 `--dcu-space-*`，119 条是 4 的整倍数字面量、27 条是其它 px 字面量。宿主则用 `calc(var(--spacing) * N)` 849 次、69 种 N 值。基数一致，表达体系不一致。

## 1. 取证口径

| 来源 | 范围 | 方法 | 本报告用途 |
|---|---|---|---|
| `analysis/catalog.json` | 3311 文件：全 asar CSS + `out/renderer` 全部 JS | 采集器正则（`scripts/zcode-design-mine.mjs:68-91`） | 全量取值/次数/来源路径（附录 A–C） |
| `out/renderer/assets/styles-BBAJDbtu.css` | 493,689 字节，单行压缩 | postcss 逐条声明 + 正则交叉复核 | 宿主权威令牌与实际几何声明（§3–4，附录 D） |
| `out/**` 的 JS/CSS/HTML/JSON | renderer、main、host、preload、plugin-sandbox | 字面量与模式计数 | 宿主 JS 动态几何、启动页内联 CSS（§5） |
| `src/client/**/*.ts(x)` | 99 个现行文件；排除 `.bak-*` | 去注释后逐行正则 | 插件实现（§6，附录 E） |

**方法边界**：本轮不连调试端口、不启动 ZCode，因此 computed style、`corner-shape` 支持情况、实际 UI 缩放后的像素值一律写「未查证」。rem→px 换算以浏览器默认根字号 16px 为前提；主样式表未找到 `html/:root` 的 `font-size` 声明（复跑命令见 §9），`--ui-font-size:14px` 是自定义属性而非根字号，宿主 JS 也只 `setProperty("--ui-font-size", …)`。

## 2. catalog 几何信号全量统计

| 信号 | 不同值 | 出现次数 | 记录来源含 `out/` | 记录来源仅 `node_modules/` | 备注 |
|---|---:|---:|---:|---:|---|
| `radii` | 65 | 326 | 41 | 24 | 仅匹配精确 `border-radius:`，不含四角 |
| `shadows` | 82 | 174 | 48 | 34 | 仅匹配 `box-shadow:` 字面声明 |
| `spacing` | 649 | 3435 | 515 | 134 | 仅匹配 `padding|margin|gap(-suffix):` |

来源分类按每个值保存的最多 3 条样例路径判定，只是样例，不是该值的全量来源分布。高频值如 `1em`×690、`3px 5px`×689 来自 highlight.js 主题，与 ZCode 界面无关；`var(--radius-full)`×8 来自 `out/plugin-sandbox/visualize.css`（该文件在 130 行定义 `--radius-full:9999px`），属插件沙箱页，不与主界面混用。

宿主主界面相关的高频取值：间距 `calc(var(--spacing) * 0/2/3/1/4/1.5/6/.5)`（51/38/35/32/28/27/23/16 次）；圆角 `var(--radius-sm/md/lg/xl)` 与 `3.40282e38px`；阴影 39 次 Tailwind 五段变量组合。完整值表见附录 A（radii 65）、B（shadows 82）、C（spacing 649）。

## 3. 主样式表：几何令牌权威定义

列号为主样式表第 1 行的字符列（文件为单行压缩）。`var-ref` 为 `var(--name` 精确出现次数。

| 令牌 | 声明值 | 16px 根字号换算 | 声明列 | var-ref | 消费点 / 状态 |
|---|---|---:|---:|---:|---|
| `--spacing` | .25rem | 4px | 12075 | 933 | Tailwind 间距基数；§4 中 849 次 `calc(var(--spacing) * N)` |
| `--radius-xs` | .125rem | 2px | 12995 | 2 | `.rounded-xs`、`.rounded-tr-xs` |
| `--radius-sm` | .25rem | 4px | 13015 | 6 | `.rounded-sm`、kbd 的 `calc(var(--radius-sm) - 2px)` 等 |
| `--radius-md` | .375rem | 6px | 13034 | 20 | `.rounded-md` 与多个单边/变体类 |
| `--radius-lg` | .5rem | 8px | 13054 | 4 | `.rounded-lg` 等 |
| `--radius-xl` | .75rem | 12px | 13072 | 18 | `.rounded-xl`、v4 气泡 JS 类 `rounded-xl` |
| `--radius-2xl` | 1rem | 16px | 13091 | 10 | `.rounded-2xl`；弹层家族 |
| `--radius-3xl` | 1.5rem | 24px | 13109 | 1 | `.rounded-3xl`（列 97908）；ZCode 侧确有该档；插件无同名令牌但 splash 用 24px 字面量 |
| `--shadow-sm` | 0 1px 3px 0 #0000001a, 0 1px 2px -1px #0000001a | alpha≈10.2% | 13129 | 0 | 已声明但主 CSS 无 `var()` 引用；同名效果走 `.shadow-sm` 类 |
| `--shadow-md` | 0 4px 6px -1px #0000001a, 0 2px 4px -2px #0000001a | alpha≈10.2% | 13189 | 0 | 同上，走 `.shadow-md` |
| `--shadow-lg` | 0 10px 15px -3px #0000001a, 0 4px 6px -4px #0000001a | alpha≈10.2% | 13252 | 0 | 同上，走 `.shadow-lg` |
| `--shadow-composer-soft` | 0 0 #0000（默认）/ 0 1px 3px #0000000a, 0 6px 18px #0000000a（`.theme-zai-light`，列 446428） | light alpha≈3.9% | 429590 | 1 | `.shadow-(--shadow-composer-soft)` |
| `--shadow-status-panel` | 0 4px 20px #00000014 | alpha≈7.8% | 429623 | 1 | `.composer-status-popover` |
| `--highspeed-share-dialog-box-shadow` | light: 0 22px 6px … / dark: 0 63px 18px …（列 415643 / 417460） | — | 415643 | 1 | `.highspeed-share-dialog__card` |

另有 3 个几何相关运行时变量未见静态声明：`--workspace-panel-radius`（CSS 中 8 次 `var()`，值由 host JS 动态写入）、`--conversation-inset`（16px；`@min-[800px]/conversation` 下 48px）、`--v4-message-inline-padding`（三个平台类下 0px）。

## 4. 主样式表：实际几何声明分布

postcss 共解析出 2002 条几何相关声明（含尺寸/定位）。核心家族：

| 家族 | 声明数 | 不同值 | 高频值 |
|---|---:|---:|---|
| 圆角（`border-radius` 精确） | 78 | 37 | `0`×9、`inherit`×5、`3.40282e38px`×5、`var(--radius-lg/xl)` 各 4 |
| 圆角（四角专用） | 58 | — | `border-top-right-radius` 17、`bottom-right` 15、`bottom-left` 14、`top-left` 12 |
| `box-shadow` | 81 | 31 | Tailwind 五段组合×44、`none`×5、`inset 0 0 0 1px #0000`×4 |
| 间距（padding/margin/gap 及后缀） | 640 | — | `calc(var(--spacing) * N)` 为主，详见下节 |
| 边框宽度（含四边/逻辑边） | 63 | — | 精确 `border-width` 19；四角/逻辑边 44 |
| 定位（inset/top/right/bottom/left） | 224 | — | `calc(var(--spacing) * N)` 与百分比混用 |

### 4.1 与 r1 的计数对账

| r1 项 | r1 记 | 本轮 postcss | 差异原因 |
|---|---:|---:|---|
| border-radius | 41 / 78 | 37 / 78（另有四角 58） | 78 次一致；r1 的 41 个「不同值」含 `!important` 后缀，postcss 把 `!important` 拆出；四角属性不在 r1 口径内 |
| padding | 31 / 61 | 28 / 58 | 61 次原始正则多算 3 条 `--v4-message-inline-padding:` 自定义属性名 |
| margin | 12 / 19 | 12 / 19 | 一致 |
| gap | 23 / 72 | 22 / 72 | 72 次一致；不同值差 1 同为 `!important` 归一化 |
| border-width | 7 / 19 | 6 / 19（另有四边 44） | 19 次一致；r1 未计四边/逻辑边 |
| box-shadow | 35 / 84 | 31 / 81 | 84 次原始正则 = 81 真声明 + 2 个自定义属性名 + 1 个 `-webkit-box-shadow` 前缀重复 |

### 4.2 间距乘数

全部几何声明中 `calc(var(--spacing) * N)` 共 **849 次**、**69 种 N**。高频 N：

| N | 0 | 3 | 2 | 4 | 1 | 6 | 1.5 | 2.5 | 5 | 7 | .5 | 8 | 10 | 3.5 | 12 | -1 | 14 | 20 | 64 | -2 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 次数 | 92 | 62 | 58 | 56 | 48 | 42 | 37 | 31 | 29 | 28 | 26 | 25 | 25 | 22 | 17 | 16 | 14 | 13 | 13 | 12 |

注意 N 包含负值、小数以及大数（`3000`、`3001`）；后两者出现在动画相关声明中，不应当作间距档位。插件的 `--dcu-space-1/2/3/4/6` 只覆盖 N=1/2/3/4/6。

## 5. 宿主 JS / HTML 里的几何证据

| 字面量 | 命中文件数 | 总次数 | 主要位置 |
|---|---:|---:|---|
| `--spacing` | 2 | 938 | out/renderer/assets/styles-BBAJDbtu.css×936; out/renderer/assets/styles-CcuRr74i.js×2 |
| `--radius-3xl` | 1 | 2 | out/renderer/assets/styles-BBAJDbtu.css×2 |
| `--radius-2xl` | 3 | 14 | out/renderer/assets/styles-BBAJDbtu.css×12; out/renderer/assets/styles-CcuRr74i.js×1; out/plugin-sandbox/visualize.css×1 |
| `3.40282e38px` | 1 | 7 | out/renderer/assets/styles-BBAJDbtu.css×7 |
| `--shadow-sm` | 5 | 7 | out/renderer/assets/styles-CcuRr74i.js×3; out/renderer/assets/styles-BBAJDbtu.css×1; out/plugin-sandbox/plugin-sandbox-alias.js×1 |
| `--shadow-composer-soft` | 2 | 7 | out/renderer/assets/styles-BBAJDbtu.css×4; out/renderer/assets/styles-CcuRr74i.js×3 |
| `--shadow-status-panel` | 1 | 2 | out/renderer/assets/styles-BBAJDbtu.css×2 |
| `rounded-3xl` | 2 | 5 | out/renderer/assets/styles-CcuRr74i.js×4; out/renderer/assets/styles-BBAJDbtu.css×1 |
| `borderRadius` | 7 | 105 | out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js×29; out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js×25; out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js×21 |
| `border-radius` | 24 | 191 | out/renderer/assets/styles-BBAJDbtu.css×78; out/plugin-sandbox/visualize.css×29; out/renderer/assets/styles-CcuRr74i.js×28 |
| `boxShadow` | 4 | 53 | out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js×28; out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js×15; out/renderer/assets/styles-CcuRr74i.js×7 |
| `box-shadow` | 18 | 142 | out/renderer/assets/styles-BBAJDbtu.css×98; out/plugin-sandbox/visualize.css×12; out/renderer/assets/styles-CcuRr74i.js×10 |

### 5.1 启动徽标（与插件逐值对齐）

`out/renderer/index.html:47` 内联样式：`.startup-logo-shell` 为 96×96、`border-radius:24px`、`box-shadow:0 20px 25px -5px rgb(0 0 0 / 0.2), 0 8px 10px -6px rgb(0 0 0 / 0.2)`；`::before` 用 `border-radius:inherit`。插件 `src/client/startup-splash.ts:33-40` 的 `.dcu-splash-badge` 使用同样的 96×96 / 24px / 双层阴影（规范化空格后字符串完全一致）。这说明 r1「24px 档未使用」的结论过强：插件没定义 3xl 令牌，但启动层用字面量对齐了宿主启动页。

### 5.2 v4 用户气泡：静态规则互相冲突

宿主 JS（`styles-CcuRr74i.js`）给气泡写的 className 是：

```
flex max-w-full flex-col gap-2 rounded-xl rounded-tr-xs border border-border bg-surface px-4 py-3 text-ui-base @min-[624px]/conversation:max-w-xl
```

即 12px 圆角 + 右上 2px「尾巴」+ 1px 边框 + 12px/16px 内边距 + 576px 限宽——与插件 `conversation-layout.ts:198-205` 的注释和声明一致。但主样式表后续有：

| 规则 | 值 | 列 | 条件 |
|---|---|---:|---|
| `[data-v4-user-input-bubble]` | `border-width:0` | 486856 | 无条件 |
| `[data-v4-user-input-bubble]` | `border-top-right-radius:12px` | 486871 | 无条件 |
| `@supports (corner-shape:squircle) [data-v4-user-input-bubble]` | `border-radius:24px` | 486694 | 支持 squircle 时 |
| `@supports (corner-shape:squircle) [data-v4-user-input-bubble]` | `border-top-right-radius:24px` | 486962 | 支持 squircle 时 |
| `@supports (corner-shape:squircle) [data-composer-layout]` | `border-radius:32px` | 486758 | 支持 squircle 时 |

这些属性选择器（特异性 0,1,0）在源码中晚于工具类（列约 9.8 万），按层叠应覆盖 JS 类。插件则以更高特异性的 `.IzP3Va_bubble` 规则强制恢复 2px 尾巴与 1px 边框。**静态差异已证实；哪一套是运行时最终 computed 值、squircle 分支是否在用户机器上生效，均未查证（本轮不连调试端口）。**

### 5.3 工作区面板圆角：插件注释与 4.1.2 采集物冲突

插件 `zcode-tokens.ts:531-538` 注释称宿主在 `:root` 定义 `--dsw-radius-panel:28px` 并被弹层消费，插件用 `:root:root` 覆盖为 16px。本批全采集目录中该令牌 **0 命中**（复跑命令见 §9）。宿主实际做法是把 `--workspace-panel-radius` 以内联样式写入，值来自 `styles-CcuRr74i.js` 的 `function M7({isMacDesktop,e,isWindowsDesktop,t,macOSMajorVersion,n}){return t?6:e?(n??0)>=26?12:6:12}`：Windows 6px、macOS≥26 为 12px、其它 macOS 6px、非桌面 12px。插件定义的 `--dsw-radius-panel` 在 `src/client` 中除定义与注释外 **0 个消费点**。

## 6. 插件 src/client 当前实现

扫描 99 个现行 `.ts/.tsx`（排除 `.bak-*`），去注释后检出几何声明 616 条、几何自定义属性声明 22 条、`var()` 引用 144 次。

| 属性族 | 声明数 |
|---|---:|
| `padding` | 116 |
| `border-radius` | 106 |
| `gap` | 82 |
| `left` | 53 |
| `margin` | 51 |
| `top` | 44 |
| `margin-top` | 30 |
| `box-shadow` | 24 |
| `padding-left` | 16 |
| `right` | 16 |
| `bottom` | 11 |
| `padding-top` | 11 |
| `padding-right` | 11 |
| `margin-bottom` | 11 |
| `inset` | 9 |
| `margin-left` | 7 |
| `margin-right` | 5 |
| `padding-bottom` | 5 |
| `column-gap` | 4 |
| `border-width` | 2 |
| `margin-inline` | 2 |

### 6.1 令牌定义

`src/client/zcode-tokens.ts:524-549` 的 `ZCODE_STRUCTURAL` 提供：`--dsw-radius-xs/sm/md/lg/xl` = 2/4/6/8/12px，`--dsw-radius-panel` = 16px，`--dsw-radius-2xl` = 16px，`--dsw-radius-full` = 999px，`--dsw-shadow-lv1..3`；**没有 `--dsw-radius-3xl`**。`zcode-theme.ts:53-57` 提供 `--dcu-space-1/2/3/4/6` = 4/8/12/16/24px，另有 `--dcu-tip-shadow`、`--dcu-kbd-shadow`、`--dcu-composer-shadow`（默认 `none`）。

### 6.2 间距表达

351 条间距声明：token 33、4 的倍数 px 119、其它 px 27、`0` 56、`auto` 5、复合值/其它 111。最高频字面量为 `8px`×38、`4px`×28、`12px`×19、`2px`×13、`24px`×11。

### 6.3 圆角与阴影

106 条圆角声明中 41 条走 `var(--dsw-radius-lg)`、14 条 md、12 条 xl；另有 5 条 0、4 条 `50%`、2 条 `inherit`、1 条 `999px`、1 条 `9999px`、1 条字面量 `24px`（启动徽标）、1 条 `var(--dsw-radius-xl) 12px 0 0`（新建页 hero 行）、1 条四值尾巴变体。24 条 `box-shadow` 声明中 6 条 `none`、3 条 `var(--dcu-tip-shadow)`、1 条启动徽标阴影与宿主逐字符一致；其余为插件自有字面量。完整逐行见附录 E。

阴影数值对照（`#0000001a` = alpha 10.2%，`#0000000d` = 5.1%，`#00000014` = 7.8%，`#00000040` = 25.1%）：

| 插件令牌/字面量 | 宿主对应 | 裁决 |
|---|---|---|
| `--dcu-tip-shadow` = `0 4px 6px -1px rgba(0,0,0,.1), 0 2px 4px -2px rgba(0,0,0,.1)` | `.shadow-md` = `0 4px 6px -1px #0000001a, 0 2px 4px -2px #0000001a` | 几何与 alpha 等价（记法差异） |
| `--dsw-shadow-lv1` = `0 1px 2px 0 rgba(0,0,0,.05)` | `.shadow-xs` = `0 1px 2px 0 #0000000d` | 近似等价（5% vs 5.1%） |
| `--dsw-shadow-lv2` = `0 2px 8px 0 .04, 0 1px 3px 0 .06` | 宿主无同参数标准档 | 无 1:1 对应 |
| `--dsw-shadow-lv3` = `0 0 1px 0 .2, 0 8px 24px 0 .08` | 宿主无同参数标准档 | 无 1:1 对应 |
| `0 25px 50px -12px rgba(0,0,0,.25)`（archive-confirm） | `.shadow-2xl` = `0 25px 50px -12px #00000040` | 近似等价（25% vs 25.1%） |
| `0 20px 25px -5px .2, 0 8px 10px -6px .2`（splash） | `index.html` 启动徽标同值 | 逐字符一致 |
| `0 4px 12px rgba(0,0,0,.24)`（workspace browser） | host JS 有 `0 4px 12px rgb(0 0 0 / 0.14)`；alpha 差 10 个百分点 | 几何同、alpha 不同；是否缺陷未查证 |
| `0 8px 24px rgba(0,0,0,.28)`（TurnNavigator） | 本批 out/ 中 `8px 24px` 0 命中 | 未找到宿主同规格声明 |

## 7. 差异裁决与可执行建议

| # | 项 | 证据 | 裁决 | 建议（不改本轮代码） |
|---|---|---|---|---|
| D1 | 24px 圆角档 | 宿主 `--radius-3xl:1.5rem` + `.rounded-3xl` 1 次；启动页内联 24px；插件无该令牌但 splash 用 24px 字面量 | r1「唯一未使用差异」结论过强；插件启动层实际已对齐 | 若未来要消费 `.rounded-3xl` 等价档，再加 `--dsw-radius-3xl:24px`；否则保留字面量并在注释中说明来源，不必批量改 |
| D2 | v4 气泡圆角/边框 | JS 类 `rounded-xl rounded-tr-xs border px-4 py-3`；后续 CSS `[data-v4-user-input-bubble]` 设 `border-width:0`、top-right 12px，squircle 分支设 24px | 静态规则冲突已证实；运行时最终值未查证 | 先量测当前构建 computed radius/border；若要跟随宿主增强，用 `@supports (corner-shape:squircle)` 分支镜像 24px/0 边框，否则保留现状 |
| D3 | 面板圆角令牌 | 全采集目录 `--dsw-radius-panel` 0 命中；宿主动态 `--workspace-panel-radius` 由 `M7()` 得 6/12px；插件令牌 0 消费点 | 插件注释的 28px 说法与本批 4.1.2 静态证据冲突（可能来自旧版/活体） | 更新注释或删除死令牌；不要据此认为当前宿主有 28px 面板圆角 |
| D4 | 阴影阶梯 | 宿主有效档为 `.shadow-xs/sm/md/lg/xl/2xl`；`--shadow-sm/md/lg` 声明后 0 次 var 引用；插件 lv1≈xs、tip≈md、lv2/lv3 无对应 | 部分对齐，不能整体机械迁移 | 保持自有 token；仅在替换宿主类名时按等效表映射；不要把 0 引用的 `--shadow-*` 当活跃规格 |
| D5 | 间距表达 | 宿主 933 次 `var(--spacing)`、69 种乘数；插件 351 条间距仅 33 条 token | 基数 4px 一致，体系不同 | 插件自有表面可保留字面量；覆盖宿主 authored 间距时优先用 `calc(var(--spacing)*N)` 语义，避免缩放/主题联动失效 |
| D6 | 全圆角数值 | 宿主 7 处 `3.40282e38px`（含四角）；插件 999px/9999px | 视觉等价仅在元素尺寸小于阈值时成立，非数值等价 | 常规控件无需改；若出现 >999px 宽元素需核对 |
| D7 | 宿主主题阴影令牌 | `--shadow-composer-soft` 浅色双阴影、`--shadow-status-panel` 单阴影在插件 `src/client` 均 0 引用 | 差异存在但未必是缺陷 | 若要把插件状态浮层/输入壳并入宿主主题，可显式消费这两个令牌；本轮仅记录 |

## 8. 未查证清单

- 运行时 computed `border-radius` / `box-shadow` / `border-width`（含 v4 气泡、squircle 分支）：本轮不连调试端口，未查证。
- 用户机器上 `corner-shape: squircle` 是否被 Chromium 支持并命中：未查证。
- `--ui-font-size` 变化是否影响 rem 几何：静态证据显示只 `setProperty("--ui-font-size", …)`、未改根字号；运行时联动未查证。
- 插件注释中的 28px 面板圆角是否来自更早版本或活体 DOM：本批 asar（4.1.2-272b576b）0 命中，未查证。
- 阴影 alpha 差异（24% vs 14%）是否造成可见偏差：未做截图比对，未查证。

## 9. 复跑命令（否定性断言均附）

命令在仓库根目录执行；`H=design-language/harvest/4.1.2-272b576b-full`。

```bash
# 1) 主样式表几何令牌声明与 var 引用（预期 --radius-3xl 1 次声明 / 1 次 var；--shadow-sm/md/lg var=0）
python3 - <<'PY'
import re; s=open('design-language/harvest/4.1.2-272b576b-full/out/renderer/assets/styles-BBAJDbtu.css').read()
for n in ['--spacing','--radius-3xl','--shadow-sm','--shadow-md','--shadow-lg','--workspace-panel-radius']:
 print(n, 'raw=',s.count(n), 'var=',len(re.findall(r'var\(\s*'+re.escape(n)+r'\s*[,)]',s)), 'decl=',len(re.findall(re.escape(n)+r'\s*:',s)))
PY

# 2) 宿主 --dsw-radius-panel 零命中（全采集目录 CSS/JS/HTML/JSON）
python3 - <<'PY'
import os; H='design-language/harvest/4.1.2-272b576b-full'; tok='--dsw-radius-panel'; hits=[]
for dp,dn,fn in os.walk(H):
  for f in fn:
    p=os.path.join(dp,f)
    if not f.endswith(('.css','.js','.cjs','.mjs','.html','.json')): continue
    s=open(p,encoding='utf8',errors='replace').read()
    if tok in s: hits.append((p,s.count(tok)))
print(hits)  # 预期 []
PY

# 3) 根字号声明零命中（排除自定义属性名；只检查 html/:root 选择器块）
python3 - <<'PY'
import re
s=open('design-language/harvest/4.1.2-272b576b-full/out/renderer/assets/styles-BBAJDbtu.css').read()
hits=[]
for m in re.finditer(r'(?<![\w-])font-size\s*:\s*([^;}]+)',s):
    st=s.rfind('}',0,m.start())+1
    sel=s[st:m.start()].split('{')[0].strip()
    if re.search(r'(^|,)\s*(html|:root)\b',sel):
        hits.append((m.start(),sel[-80:],m.group(1)))
print(hits)  # 预期 []
PY

# 4) 主样式表 padding/box-shadow 原始正则 vs postcss 真实声明
python3 - <<'PY'
import re; s=open('design-language/harvest/4.1.2-272b576b-full/out/renderer/assets/styles-BBAJDbtu.css').read()
print('padding raw',len(re.findall(r'padding\s*:',s,re.I)),'box-shadow raw',len(re.findall(r'box-shadow\s*:',s,re.I)))
print('v4-message-inline-padding false positives',len(re.findall(r'--v4-message-inline-padding\s*:',s)),'share-dialog-shadow false positives',len(re.findall(r'--highspeed-share-dialog-box-shadow\s*:',s)))
PY

# 5) 插件几何声明（去注释后逐行）
python3 - <<'PY'
import os,re; fs=[os.path.join(dp,f) for dp,dn,fn in os.walk('src/client') for f in fn if (f.endswith('.ts') or f.endswith('.tsx')) and '.bak-' not in f]
print('files',len(fs))
print('radius-3xl token in client',sum(open(p,encoding='utf8',errors='replace').read().count('--dsw-radius-3xl') for p in fs))
print('panel token occurrences',sum(open(p,encoding='utf8',errors='replace').read().count('--dsw-radius-panel') for p in fs))
PY
```

catalog 全量扫描的正则口径见 `scripts/zcode-design-mine.mjs:68-91`；本轮 postcss 解析脚本与逐条结果已固化在附录 D/E，可据此复算。

---

## 附录 A — catalog radii 全量 65 值

| 值 | 次数 | 采集器记录的来源（最多 3 条） |
|---|---:|---|
| `4px` | 48 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css`, `node_modules/playwright-core/lib/vite/dashboard/assets/index-CZAYOG76.css` |
| `2px` | 26 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css`, `node_modules/playwright-core/lib/vite/dashboard/assets/index-CZAYOG76.css` |
| `0` | 25 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css`, `node_modules/playwright-core/lib/vite/htmlReport/report.css` |
| `50%` | 20 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css`, `node_modules/playwright-core/lib/vite/dashboard/assets/index-CZAYOG76.css` |
| `8px` | 17 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css`, `node_modules/playwright-core/lib/vite/dashboard/assets/index-CZAYOG76.css` |
| `6px` | 17 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css`, `node_modules/playwright-core/lib/vite/dashboard/assets/index-CZAYOG76.css` |
| `100%` | 13 | `node_modules/@xyflow/react/dist/style.css`, `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css` |
| `4px 0 0 4px` | 9 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css`, `node_modules/react-pdf/dist/Page/TextLayer.css` |
| `var(--radius-full)` | 8 | `out/plugin-sandbox/visualize.css` |
| `1px` | 7 | `node_modules/@xyflow/react/dist/base.css`, `node_modules/@xyflow/react/dist/style.css`, `node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css` |
| `0 4px 4px 0` | 7 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css`, `node_modules/react-pdf/dist/Page/TextLayer.css` |
| `var(--toggle-border-radius)` | 6 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css` |
| `3px` | 6 | `node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css`, `node_modules/qrcode/node_modules/pngjs/coverage/lcov-report/base.css`, `out/renderer/assets/styles-BBAJDbtu.css` |
| `var(--radius-sm)` | 6 | `out/plugin-sandbox/visualize.css`, `out/renderer/assets/styles-BBAJDbtu.css` |
| `var(--radius-lg)` | 6 | `out/plugin-sandbox/visualize.css`, `out/renderer/assets/styles-BBAJDbtu.css` |
| `var(--radius-xl)` | 5 | `out/plugin-sandbox/visualize.css`, `out/renderer/assets/styles-BBAJDbtu.css` |
| `var(--radius-md)` | 5 | `out/plugin-sandbox/visualize.css`, `out/renderer/assets/styles-BBAJDbtu.css` |
| `inherit` | 5 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `3.40282e38px` | 5 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `calc(2px * var(--total-scale-factor))` | 4 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css`, `node_modules/react-pdf/dist/Page/AnnotationLayer.css` |
| `var(--tab-panel-border-radius)` | 4 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css` |
| `999px` | 4 | `node_modules/playwright-core/lib/vite/dashboard/assets/index-CZAYOG76.css`, `out/renderer/assets/styles-BBAJDbtu.css` |
| `16px` | 4 | `node_modules/playwright-core/lib/vite/dashboard/assets/index-CZAYOG76.css`, `out/plugin-sandbox/visualize.css`, `out/renderer/assets/styles-BBAJDbtu.css` |
| `12px` | 4 | `node_modules/playwright-core/lib/vite/dashboard/assets/index-CZAYOG76.css`, `node_modules/playwright-core/lib/vite/htmlReport/report.css`, `out/plugin-sandbox/visualize.css` |
| `20px` | 3 | `node_modules/playwright-core/lib/vite/dashboard/assets/index-CZAYOG76.css`, `node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css`, `out/renderer/assets/styles-BBAJDbtu.css` |
| `2em` | 3 | `node_modules/playwright-core/lib/vite/htmlReport/report.css`, `node_modules/playwright-core/lib/vite/traceViewer/uiMode.Btcz36p_.css` |
| `0!important` | 3 | `node_modules/playwright-core/lib/vite/htmlReport/report.css`, `out/renderer/assets/styles-BBAJDbtu.css` |
| `var(--control-radius)` | 3 | `out/plugin-sandbox/visualize.css` |
| `.5rem` | 3 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `var(--message-bar-close-button-border-radius)` | 2 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css` |
| `var(--border-radius-circle)` | 2 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css` |
| `4px 4px 0 0` | 2 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css` |
| `4.5px` | 2 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css` |
| `6px 6px 6px 0` | 2 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css` |
| `6px 6px 0` | 2 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css` |
| `var(--sidebar-border-radius)` | 2 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css` |
| `9px` | 2 | `node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css`, `out/renderer/assets/styles-BBAJDbtu.css` |
| `10px` | 2 | `out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js`, `out/renderer/assets/styles-BBAJDbtu.css` |
| `.3125rem` | 2 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `.25rem` | 2 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `var(--radius-2xl)` | 2 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `calc(var(--radius-sm) - 2px)` | 2 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `9999px` | 2 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `var(--xy-node-border-radius, var(--xy-node-border-radius-default))` | 1 | `node_modules/@xyflow/react/dist/style.css` |
| `8px 8px 0 0` | 1 | `node_modules/playwright-core/lib/vite/dashboard/assets/index-CZAYOG76.css` |
| `12.5px` | 1 | `node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css` |
| `0 !important` | 1 | `out/plugin-sandbox/visualize.css` |
| `14px` | 1 | `out/plugin-sandbox/visualize.css` |
| `calc(var(--radius-lg) - 4px)` | 1 | `out/plugin-sandbox/visualize.css` |
| `2px\`,\` \`+t+\` \`,\`\`):e.splice(0,0,\`%c%s%c\`,\`background: #e6e6e6` | 1 | `out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js` |
| `2px\`,\` \`+t+\` \`,\`\`),e.unshift(console),t=Er.apply(console.error,e),t()` | 1 | `out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js` |
| `.375rem` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `var(--radius-lg)!important` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `var(--radius-xl)!important` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `var(--radius-2xl)!important` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `var(--radius-3xl)` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `5px` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `7px` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `var(--workspace-panel-radius)` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `var(--radius-xs)` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `3.2px` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `99px` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `35%` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `24px` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `32px` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |

## 附录 B — catalog shadows 全量 82 值

| 值 | 次数 | 采集器记录的来源（最多 3 条） |
|---|---:|---|
| `var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow)` | 39 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `none` | 15 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css`, `node_modules/playwright-core/lib/vite/recorder/assets/index-BSjZa4pk.css` |
| `none!important` | 6 | `node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css`, `out/renderer/assets/styles-BBAJDbtu.css`, `out/renderer/assets/styles-CcuRr74i.js` |
| `var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow)!important` | 5 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `0 0.25px 0.75px 0 var(--csstools-light-dark-toggle--54, rgb(0 0 0 / 0.05)), 0 2px 6px 0 var(--csstools-light-dark-toggle--55, rgb(0 0 0 / 0.1))` | 4 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css` |
| `var(--editor-toolbar-shadow)` | 4 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css` |
| `0 0.25px 0.75px var(--csstools-light-dark-toggle--94, rgb(0 0 0 / 0.05)), 0 2px 6px 0 var(--csstools-light-dark-toggle--95, rgb(0 0 0 / 0.1))` | 4 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css` |
| `var(--box-shadow)` | 4 | `node_modules/playwright-core/lib/vite/recorder/assets/index-BSjZa4pk.css`, `node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css` |
| `inset 0 0 0 1px #0000` | 4 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `rgba(0, 0, 0, .133) 0px 1.6px 3.6px 0px, rgba(0, 0, 0, .11) 0px .3px .9px 0px` | 3 | `node_modules/playwright-core/lib/vite/htmlReport/report.css`, `node_modules/playwright-core/lib/vite/recorder/assets/index-BSjZa4pk.css`, `node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css` |
| `var(--vscode-scrollbar-shadow) 0 6px 6px -6px` | 3 | `node_modules/playwright-core/lib/vite/recorder/assets/index-BSjZa4pk.css`, `node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css`, `node_modules/playwright-core/lib/vite/traceViewer/index.CzXZzn5A.css` |
| `var(--dialog-shadow)` | 2 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css` |
| `0 calc(2px * var(--total-scale-factor)) calc(5px * var(--total-scale-factor)) rgb(136 136 136)` | 2 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css` |
| `0 0.25px 0.75px 0 light-dark(rgb(0 0 0 / 0.05), rgb(0 0 0 / 0.2)), 0 2px 6px 0 light-dark(rgb(0 0 0 / 0.1), rgb(0 0 0 / 0.4))` | 2 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css` |
| `var(--comment-button-box-shadow)` | 2 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css` |
| `var(--comment-shadow)` | 2 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css` |
| `var(--alt-text-tooltip-shadow)` | 2 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css` |
| `0 0.25px 0.75px light-dark(rgb(0 0 0 / 0.05), rgb(0 0 0 / 0.2)), 0 2px 6px 0 light-dark(rgb(0 0 0 / 0.1), rgb(0 0 0 / 0.4))` | 2 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css` |
| `var(--sidebar-box-shadow)` | 2 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css` |
| `0 12px 28px #0003,0 2px 4px #0000001a` | 2 | `node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css` |
| `0 2px 10px rgba(255, 255, 0, 1)` | 2 | `node_modules/react-pdf/dist/Page/AnnotationLayer.css`, `node_modules/react-pdf/src/Page/AnnotationLayer.css` |
| `0 calc(2px * var(--total-scale-factor)) calc(5px * var(--total-scale-factor))
    rgba(136, 136, 136, 1)` | 2 | `node_modules/react-pdf/dist/Page/AnnotationLayer.css`, `node_modules/react-pdf/src/Page/AnnotationLayer.css` |
| `inset 0 0 0 1px var(--ring)` | 2 | `out/plugin-sandbox/visualize.css` |
| `var(--xy-controls-box-shadow, var(--xy-controls-box-shadow-default))` | 1 | `node_modules/@xyflow/react/dist/style.css` |
| `var(--xy-node-boxshadow-hover, var(--xy-node-boxshadow-hover-default))` | 1 | `node_modules/@xyflow/react/dist/style.css` |
| `var(--xy-node-boxshadow-selected, var(--xy-node-boxshadow-selected-default))` | 1 | `node_modules/@xyflow/react/dist/style.css` |
| `0 0 rgb(var(--interactive-orange) / .52)` | 1 | `node_modules/playwright-core/lib/vite/dashboard/assets/index-CZAYOG76.css` |
| `0 0 rgb(var(--interactive-orange) / .65)` | 1 | `node_modules/playwright-core/lib/vite/dashboard/assets/index-CZAYOG76.css` |
| `0 0 0 34px rgb(var(--interactive-orange) / .3)` | 1 | `node_modules/playwright-core/lib/vite/dashboard/assets/index-CZAYOG76.css` |
| `0 0 0 74px rgb(var(--interactive-orange) / 0)` | 1 | `node_modules/playwright-core/lib/vite/dashboard/assets/index-CZAYOG76.css` |
| `inset 0 0 0 1px rgb(var(--interactive-orange) / .72),inset 0 0 26px rgb(var(--interactive-orange) / .42)` | 1 | `node_modules/playwright-core/lib/vite/dashboard/assets/index-CZAYOG76.css` |
| `0 0 24px 12px #fff3` | 1 | `node_modules/playwright-core/lib/vite/dashboard/assets/index-CZAYOG76.css` |
| `var(--color-overlay-shadow)` | 1 | `node_modules/playwright-core/lib/vite/dashboard/assets/index-CZAYOG76.css` |
| `var(--color-shadow-small)` | 1 | `node_modules/playwright-core/lib/vite/dashboard/assets/index-CZAYOG76.css` |
| `var(--color-primer-shadow-inset)` | 1 | `node_modules/playwright-core/lib/vite/htmlReport/report.css` |
| `inset 0 -1px 0 var(--color-border-muted)!important` | 1 | `node_modules/playwright-core/lib/vite/htmlReport/report.css` |
| `var(--box-shadow-thick)` | 1 | `node_modules/playwright-core/lib/vite/htmlReport/report.css` |
| `0 0 0 2px var(--vscode-focusBorder)` | 1 | `node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css` |
| `#0002 0 1.6px 10px,#0000001c 0 .3px 10px` | 1 | `node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css` |
| `0 0 0 0.5px var(--border-strong, var(--border))` | 1 | `out/plugin-sandbox/visualize.css` |
| `none !important` | 1 | `out/plugin-sandbox/visualize.css` |
| `0 4px 12px light-dark(rgb(0 0 0 / 6%), rgb(0 0 0 / 25%))` | 1 | `out/plugin-sandbox/visualize.css` |
| `0 0 0 2px var(--ring)` | 1 | `out/plugin-sandbox/visualize.css` |
| `inset 0 0 0 1px var(--primary)` | 1 | `out/plugin-sandbox/visualize.css` |
| `rgba(50, 50, 93, 0.25) 0px 13px 27px -5px, rgba(0, 0, 0, 0.3) 0px 8px 16px -8px` | 1 | `out/renderer/assets/blockDiagram-DXYQGD6D-DfoWMb5R.js` |
| `\`+p),t&&a>0&&i.push(sU(a,n,r)),o&&i.push(\`background-color:\`+o),q([\`width\`,\`color\`,\`radius\`],function(t){var n=\`border-\`+t,r=ew(n),a=e.get(r)` | 1 | `out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js` |
| `0 0 10px rgba(0, 0, 0, 0.5)` | 1 | `out/renderer/assets/previewPaneOfficeDocxContent-BdrP7BMq.js` |
| `0 0 0.25rem rgba(0, 0, 0, 0.25)` | 1 | `out/renderer/assets/previewPaneOfficeDocxContent-BdrP7BMq.js` |
| `${Dt` | 1 | `out/renderer/assets/previewPaneOfficeDocxContent-BdrP7BMq.js` |
| `0px 8px 16px 0px rgba(0,0,0,0.2)` | 1 | `out/renderer/assets/sequenceDiagram-FGHM5R23-D0k37j_S.js` |
| `0 0 0 1px var(--tw-prose-kbd-shadows), 0 3px 0 var(--tw-prose-kbd-shadows)` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `0 0 3px var(--color-highspeed-glow-01), 0 0 4px var(--color-highspeed-glow-04), 0 0 6.8px var(--color-highspeed-glow-15), 0 0 12px var(--color-highspeed-glow-26)` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `0 22px 6px #0000, 0 14px 6px #00000003, 0 8px 5px #0000000d, 0 3px 3px #00000017, 0 1px 2px #0000001a` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `0 63px 18px #0000, 0 41px 16px #00000003, 0 23px 14px #0000000d, 0 10px 10px #00000017, 0 3px 6px #0000001a` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `inset 0 0 0 1px var(--highspeed-sidebar-card-outline)` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `var(--highspeed-share-dialog-box-shadow)` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `0 0 12px var(--color-highspeed-share-dialog-marker-glow)` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `var(--shadow-status-panel)` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `7.7px 2.1px,2.1px 7.7px,-5.7px 5.7px,-7.7px -2.1px,-2.1px -7.7px,5.7px -5.7px` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `15.5px 4.1px 0 -1px,4.1px 15.5px 0 -1px,-11.3px 11.3px 0 -1px,-15.5px -4.1px 0 -1px,-4.1px -15.5px 0 -1px,11.3px -11.3px 0 -1px` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `inset 0 0 0 1px color-mix(in oklab, var(--color-brand) 10%, transparent)` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `inset 0 0 0 1px color-mix(in oklab, var(--color-brand) 18%, transparent)` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `inset 0 0 0 1px color-mix(in oklab, var(--color-brand) 28%, transparent)` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `inset 0 0 0 1px color-mix(in oklab, var(--color-brand) 20%, transparent)` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `inset 0 0 0 1px color-mix(in oklab, var(--color-brand) 32%, transparent)` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `inset 0 0 0 1px var(--wf-avatar,color-mix(in oklab, var(--color-neutral-950) 20%, transparent))` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `inset 0 0 0 1px color-mix(in oklab, var(--wf-avatar,var(--color-border-hover)) 35%, transparent)` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `0 0 0 1.5px var(--color-background)` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `0 0 0 3px #cd890033,0 0 0 3px #0000` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `0 0 0 3px color-mix(in oklab, var(--color-warning) 20%, transparent), 0 0 0 3px transparent` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `0 0 0 3px #cd890033` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `0 0 0 3px color-mix(in oklab, var(--color-warning) 20%, transparent)` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `0 0 0 3px #4040401a` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `0 0 0 3px color-mix(in oklab, var(--color-foreground) 10%, transparent)` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `0 0 0 3px #00a5442e` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `0 0 0 3px color-mix(in oklab, var(--color-success) 18%, transparent)` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `0 0 0 3px #e400142e` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `0 0 0 3px color-mix(in oklab, var(--color-destructive) 18%, transparent)` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `0 0 0 3px color-mix(in oklab, var(--color-warning) 20%, transparent), 0 0 0 3px color-mix(in oklab, var(--color-warning) 35%, transparent)` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `0 0 0 3px color-mix(in oklab, var(--color-warning) 20%, transparent), 0 0 0 8px color-mix(in oklab, var(--color-warning) 0%, transparent)` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `0 4px 12px rgb(0 0 0 / 0.14)` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `${this._optionsService.rawOptions.cursorWidth` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |

## 附录 C — catalog spacing 全量 649 值

| 值 | 次数 | 采集器记录的来源（最多 3 条） |
|---|---:|---|
| `1em` | 690 | `node_modules/highlight.js/styles/1c-light.css`, `node_modules/highlight.js/styles/1c-light.min.css`, `node_modules/highlight.js/styles/a11y-dark.css` |
| `3px 5px` | 689 | `node_modules/highlight.js/styles/1c-light.css`, `node_modules/highlight.js/styles/1c-light.min.css`, `node_modules/highlight.js/styles/a11y-dark.css` |
| `0` | 217 | `node_modules/@xterm/xterm/css/xterm.css`, `node_modules/@xyflow/react/dist/base.css`, `node_modules/@xyflow/react/dist/style.css` |
| `8px` | 94 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css`, `node_modules/playwright-core/lib/vite/dashboard/assets/index-CZAYOG76.css` |
| `4px` | 89 | `node_modules/@xyflow/react/dist/base.css`, `node_modules/@xyflow/react/dist/style.css`, `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css` |
| `calc(var(--spacing) * 0)` | 51 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `16px` | 48 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css`, `node_modules/playwright-core/lib/vite/htmlReport/report.css` |
| `2px` | 38 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css`, `node_modules/playwright-core/lib/vite/dashboard/assets/index-CZAYOG76.css` |
| `calc(var(--spacing) * 2)` | 38 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `12px` | 36 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css`, `node_modules/playwright-core/lib/vite/htmlReport/report.css` |
| `calc(var(--spacing) * 3)` | 35 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `calc(var(--spacing) * 1)` | 32 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `10px` | 31 | `node_modules/@xyflow/react/dist/style.css`, `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css` |
| `calc(var(--spacing) * 4)` | 28 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `calc(var(--spacing) * 1.5)` | 27 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `1px` | 26 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css`, `node_modules/playwright-core/lib/vite/dashboard/assets/index-CZAYOG76.css` |
| `calc(var(--spacing) * 6)` | 23 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `0 4px` | 22 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css`, `node_modules/playwright-core/lib/vite/dashboard/assets/index-CZAYOG76.css` |
| `5px` | 20 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css`, `node_modules/playwright-core/lib/vite/recorder/assets/index-BSjZa4pk.css` |
| `6px` | 19 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css`, `node_modules/playwright-core/lib/vite/dashboard/assets/index-CZAYOG76.css` |
| `3px` | 18 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css`, `node_modules/playwright-core/lib/vite/htmlReport/report.css` |
| `24px` | 17 | `node_modules/playwright-core/lib/vite/dashboard/assets/index-CZAYOG76.css`, `node_modules/playwright-core/lib/vite/htmlReport/report.css`, `node_modules/playwright-core/lib/vite/traceViewer/uiMode.Btcz36p_.css` |
| `2em` | 16 | `node_modules/katex/dist/katex-swap.css`, `node_modules/katex/dist/katex-swap.min.css`, `node_modules/katex/dist/katex.css` |
| `calc(var(--spacing) * .5)` | 16 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `auto` | 15 | `node_modules/playwright-core/lib/vite/dashboard/assets/index-CZAYOG76.css`, `out/renderer/assets/previewPaneOfficeDocxContent-BdrP7BMq.js`, `out/renderer/assets/styles-BBAJDbtu.css` |
| `calc(var(--spacing) * 2.5)` | 15 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `calc(var(--spacing) * 5)` | 14 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `calc(var(--spacing) * 8)` | 14 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `-1px` | 13 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css`, `node_modules/playwright-core/lib/vite/htmlReport/report.css` |
| `0 8px` | 13 | `node_modules/playwright-core/lib/vite/dashboard/assets/index-CZAYOG76.css`, `node_modules/playwright-core/lib/vite/htmlReport/report.css`, `node_modules/playwright-core/lib/vite/traceViewer/uiMode.Btcz36p_.css` |
| `1.25em` | 13 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `32px` | 12 | `node_modules/playwright-core/lib/vite/htmlReport/report.css`, `out/renderer/assets/styles-BBAJDbtu.css` |
| `4px 8px` | 11 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css`, `node_modules/playwright-core/lib/vite/htmlReport/report.css` |
| `1.14286em` | 11 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `calc(var(--spacing) * 10)` | 11 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `0 5px` | 10 | `node_modules/playwright-core/lib/vite/recorder/assets/index-BSjZa4pk.css`, `node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css`, `node_modules/playwright-core/lib/vite/traceViewer/uiMode.Btcz36p_.css` |
| `-2px` | 9 | `node_modules/katex/dist/katex-swap.css`, `node_modules/katex/dist/katex-swap.min.css`, `node_modules/katex/dist/katex.css` |
| `calc(2px * var(--total-scale-factor))` | 8 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css`, `node_modules/react-pdf/dist/Page/AnnotationLayer.css` |
| `calc(var(--spacing) * -1)` | 8 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `1.71429em` | 8 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `.571429em` | 8 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `0 !important` | 7 | `node_modules/qrcode/node_modules/pngjs/coverage/lcov-report/base.css`, `out/plugin-sandbox/visualize.css`, `out/renderer/assets/presentationPdfPrintExport-Dh3wwWUl.js` |
| `a` | 7 | `out/renderer/assets/blockDiagram-DXYQGD6D-DfoWMb5R.js`, `out/renderer/assets/chart-LsLLVFPz.js`, `out/renderer/assets/chunk-ENJZ2VHE-BQIjkIxu.js` |
| `calc(var(--spacing) * 7)` | 7 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `-.2em` | 6 | `node_modules/katex/dist/katex-swap.min.css`, `node_modules/katex/dist/katex.min.css`, `out/renderer/assets/styles-BBAJDbtu.css` |
| `4px 16px` | 6 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css` |
| `calc(5px * var(--total-scale-factor))` | 6 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css`, `node_modules/react-pdf/dist/Page/AnnotationLayer.css` |
| `4px 0` | 6 | `node_modules/playwright-core/lib/vite/htmlReport/report.css`, `node_modules/playwright-core/lib/vite/recorder/assets/codeMirrorModule-DYBRYzYX.css`, `node_modules/playwright-core/lib/vite/traceViewer/codeMirrorModule.DYBRYzYX.css` |
| `-50px` | 6 | `node_modules/playwright-core/lib/vite/recorder/assets/codeMirrorModule-DYBRYzYX.css`, `node_modules/playwright-core/lib/vite/traceViewer/codeMirrorModule.DYBRYzYX.css` |
| `8` | 6 | `out/renderer/assets/chunk-ICPOFSXX-g6yFoWUH.js`, `out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js`, `out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js` |
| `calc(var(--spacing) * -2)` | 6 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `.666667em` | 6 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `calc(var(--spacing) * 3.5)` | 6 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `-50%` | 5 | `node_modules/katex/dist/katex-swap.css`, `node_modules/katex/dist/katex-swap.min.css`, `node_modules/katex/dist/katex.css` |
| `50%` | 5 | `node_modules/katex/dist/katex-swap.css`, `node_modules/katex/dist/katex-swap.min.css`, `node_modules/katex/dist/katex.css` |
| `1em 0` | 5 | `node_modules/katex/dist/katex-swap.css`, `node_modules/katex/dist/katex-swap.min.css`, `node_modules/katex/dist/katex.css` |
| `50px` | 5 | `node_modules/playwright-core/lib/vite/recorder/assets/codeMirrorModule-DYBRYzYX.css`, `node_modules/playwright-core/lib/vite/traceViewer/codeMirrorModule.DYBRYzYX.css`, `node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css` |
| `30px` | 5 | `node_modules/playwright-core/lib/vite/traceViewer/index.CzXZzn5A.css`, `node_modules/playwright-core/lib/vite/traceViewer/uiMode.Btcz36p_.css`, `out/renderer/assets/previewPaneOfficeDocxContent-BdrP7BMq.js` |
| `n` | 5 | `out/renderer/assets/chart-LsLLVFPz.js`, `out/renderer/assets/rough.esm-DAnD2UBO.js`, `out/renderer/assets/styles-CcuRr74i.js` |
| `calc(var(--spacing) * 12)` | 5 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `calc(var(--spacing) * 14)` | 5 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `1ch` | 5 | `out/renderer/assets/styles-CcuRr74i.js` |
| `var(--diffs-gap-inline,var(--diffs-gap-fallback))` | 5 | `out/renderer/assets/styles-CcuRr74i.js` |
| `2px 3px` | 4 | `node_modules/@xyflow/react/dist/base.css`, `node_modules/@xyflow/react/dist/style.css`, `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css` |
| `-0.2em` | 4 | `node_modules/katex/dist/katex-swap.css`, `node_modules/katex/dist/katex.css` |
| `calc(6px * var(--total-scale-factor))` | 4 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css`, `node_modules/react-pdf/dist/Page/AnnotationLayer.css` |
| `3em` | 4 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css`, `out/renderer/assets/styles-BBAJDbtu.css` |
| `16px 0` | 4 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css`, `node_modules/playwright-core/lib/vite/htmlReport/report.css` |
| `8px 16px 16px` | 4 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css` |
| `3.5px` | 4 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css` |
| `22px` | 4 | `node_modules/playwright-core/lib/vite/htmlReport/report.css`, `node_modules/playwright-core/lib/vite/recorder/assets/index-BSjZa4pk.css`, `out/renderer/assets/styles-BBAJDbtu.css` |
| `0!important` | 4 | `node_modules/playwright-core/lib/vite/htmlReport/report.css`, `out/renderer/assets/styles-BBAJDbtu.css` |
| `.1px` | 4 | `node_modules/playwright-core/lib/vite/recorder/assets/codeMirrorModule-DYBRYzYX.css`, `node_modules/playwright-core/lib/vite/traceViewer/codeMirrorModule.DYBRYzYX.css` |
| `-37px` | 4 | `node_modules/rrweb/dist/style.css`, `node_modules/rrweb/dist/style.min.css` |
| `t.gap` | 4 | `out/renderer/assets/architectureDiagram-Q4EWVU46-2OnQGAF4.js` |
| `i` | 4 | `out/renderer/assets/blockDiagram-DXYQGD6D-DfoWMb5R.js`, `out/renderer/assets/pptxElementReference-BpYv9E0_.js` |
| `${s` | 4 | `out/renderer/assets/pptxElementReference-BpYv9E0_.js` |
| `0px` | 4 | `out/renderer/assets/previewPaneOfficeDocxContent-BdrP7BMq.js`, `out/renderer/assets/styles-BBAJDbtu.css` |
| `1.6em` | 4 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `.5em` | 4 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `.75em` | 4 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `-.275rem` | 4 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `var(--diffs-gap-block,var(--diffs-gap-fallback))` | 4 | `out/renderer/assets/styles-CcuRr74i.js` |
| `15px` | 3 | `node_modules/@xyflow/react/dist/base.css`, `node_modules/@xyflow/react/dist/style.css`, `out/plugin-sandbox/visualize.css` |
| `0 .5em` | 3 | `node_modules/katex/dist/katex-swap.min.css`, `node_modules/katex/dist/katex.min.css`, `out/renderer/assets/styles-BBAJDbtu.css` |
| `0 .55556em 0 .27778em` | 3 | `node_modules/katex/dist/katex-swap.min.css`, `node_modules/katex/dist/katex.min.css`, `out/renderer/assets/styles-BBAJDbtu.css` |
| `0 .3em` | 3 | `node_modules/katex/dist/katex-swap.min.css`, `node_modules/katex/dist/katex.min.css`, `out/renderer/assets/styles-BBAJDbtu.css` |
| `0 .2em` | 3 | `node_modules/katex/dist/katex-swap.min.css`, `node_modules/katex/dist/katex.min.css`, `out/renderer/assets/styles-BBAJDbtu.css` |
| `.03889em` | 3 | `node_modules/katex/dist/katex-swap.min.css`, `node_modules/katex/dist/katex.min.css`, `out/renderer/assets/styles-BBAJDbtu.css` |
| `0 .03889em` | 3 | `node_modules/katex/dist/katex-swap.min.css`, `node_modules/katex/dist/katex.min.css`, `out/renderer/assets/styles-BBAJDbtu.css` |
| `9px` | 3 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css`, `out/renderer/assets/styles-BBAJDbtu.css` |
| `0 auto` | 3 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css`, `node_modules/playwright-core/lib/vite/htmlReport/report.css` |
| `0 10px` | 3 | `node_modules/playwright-core/lib/vite/dashboard/assets/index-CZAYOG76.css`, `node_modules/playwright-core/lib/vite/htmlReport/report.css`, `node_modules/playwright-core/lib/vite/traceViewer/uiMode.Btcz36p_.css` |
| `8px 0` | 3 | `node_modules/playwright-core/lib/vite/dashboard/assets/index-CZAYOG76.css`, `node_modules/playwright-core/lib/vite/htmlReport/report.css` |
| `0 24px` | 3 | `node_modules/playwright-core/lib/vite/htmlReport/report.css`, `out/plugin-sandbox/visualize.css` |
| `7px` | 3 | `node_modules/playwright-core/lib/vite/htmlReport/report.css`, `out/renderer/assets/styles-BBAJDbtu.css` |
| `-5px` | 3 | `node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css`, `out/renderer/assets/styles-BBAJDbtu.css` |
| `1px 6px` | 3 | `out/plugin-sandbox/visualize.css`, `out/renderer/assets/styles-BBAJDbtu.css` |
| `\`6px 10px\`` | 3 | `out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js` |
| `\`0 ${4*J` | 3 | `out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js` |
| `\`0 ${Math.max(1,J)` | 3 | `out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js` |
| `calc(var(--spacing) * -3)` | 3 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `calc(var(--spacing) * -4)` | 3 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `.888889em` | 3 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `.857143em` | 3 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `.285714em` | 3 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `calc(var(--spacing) * 8.5)` | 3 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `calc(var(--spacing) * 9)` | 3 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `calc(var(--spacing) * 0)!important` | 3 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `calc(var(--spacing) * 11)` | 3 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `1,width:220` | 3 | `out/renderer/assets/styles-CcuRr74i.js` |
| `-8px` | 2 | `node_modules/chevrotain/diagrams/diagrams.css`, `node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css` |
| `0.2777777778em` | 2 | `node_modules/katex/dist/katex-swap.css`, `node_modules/katex/dist/katex.css` |
| `-0.5555555556em` | 2 | `node_modules/katex/dist/katex-swap.css`, `node_modules/katex/dist/katex.css` |
| `0 0.5em` | 2 | `node_modules/katex/dist/katex-swap.css`, `node_modules/katex/dist/katex.css` |
| `0 0.55556em 0 0.27778em` | 2 | `node_modules/katex/dist/katex-swap.css`, `node_modules/katex/dist/katex.css` |
| `0 0.3em` | 2 | `node_modules/katex/dist/katex-swap.css`, `node_modules/katex/dist/katex.css` |
| `0 0.2em` | 2 | `node_modules/katex/dist/katex-swap.css`, `node_modules/katex/dist/katex.css` |
| `0.03889em` | 2 | `node_modules/katex/dist/katex-swap.css`, `node_modules/katex/dist/katex.css` |
| `0 0.03889em` | 2 | `node_modules/katex/dist/katex-swap.css`, `node_modules/katex/dist/katex.css` |
| `.2777777778em` | 2 | `node_modules/katex/dist/katex-swap.min.css`, `node_modules/katex/dist/katex.min.css` |
| `-.5555555556em` | 2 | `node_modules/katex/dist/katex-swap.min.css`, `node_modules/katex/dist/katex.min.css` |
| `8px 8px 8px 16px` | 2 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css` |
| `16px 8px` | 2 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css` |
| `12px 16px` | 2 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css` |
| `var(--toggle-dot-margin)` | 2 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css` |
| `8px calc(4px + var(--button-dimension))` | 2 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css` |
| `6px 8px 7px` | 2 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css` |
| `var(--editor-toolbar-padding)` | 2 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css` |
| `calc(var(--freetext-padding) * var(--total-scale-factor))` | 2 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css` |
| `24px 10px` | 2 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css` |
| `11px` | 2 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css` |
| `unset` | 2 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css` |
| `var(--sidebar-padding)` | 2 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css` |
| `1px auto -8px` | 2 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css` |
| `-3.5px` | 2 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css` |
| `8px auto -1px` | 2 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css` |
| `var(--pdfViewer-padding-bottom)` | 2 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css` |
| `var(--page-margin)` | 2 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css` |
| `0 auto 10px` | 2 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css` |
| `var(--spreadHorizontalWrapped-margin-LR)` | 2 | `node_modules/pdfjs-dist/legacy/web/pdf_viewer.css`, `node_modules/pdfjs-dist/web/pdf_viewer.css` |
| `0 12px` | 2 | `node_modules/playwright-core/lib/vite/dashboard/assets/index-CZAYOG76.css`, `out/renderer/assets/styles-BBAJDbtu.css` |
| `8px 12px` | 2 | `node_modules/playwright-core/lib/vite/dashboard/assets/index-CZAYOG76.css`, `node_modules/playwright-core/lib/vite/traceViewer/index.CzXZzn5A.css` |
| `0 16px` | 2 | `node_modules/playwright-core/lib/vite/htmlReport/report.css` |
| `0 32px` | 2 | `node_modules/playwright-core/lib/vite/htmlReport/report.css` |
| `24px 0` | 2 | `node_modules/playwright-core/lib/vite/htmlReport/report.css` |
| `32px 0` | 2 | `node_modules/playwright-core/lib/vite/htmlReport/report.css` |
| `0 6px` | 2 | `node_modules/playwright-core/lib/vite/htmlReport/report.css`, `out/plugin-sandbox/visualize.css` |
| `2px 8px` | 2 | `node_modules/playwright-core/lib/vite/htmlReport/report.css` |
| `0 3px 0 5px` | 2 | `node_modules/playwright-core/lib/vite/recorder/assets/codeMirrorModule-DYBRYzYX.css`, `node_modules/playwright-core/lib/vite/traceViewer/codeMirrorModule.DYBRYzYX.css` |
| `.1em .8em` | 2 | `node_modules/playwright-core/lib/vite/recorder/assets/codeMirrorModule-DYBRYzYX.css`, `node_modules/playwright-core/lib/vite/traceViewer/codeMirrorModule.DYBRYzYX.css` |
| `3px 10px` | 2 | `node_modules/playwright-core/lib/vite/recorder/assets/index-BSjZa4pk.css`, `node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css` |
| `8px!important` | 2 | `node_modules/playwright-core/lib/vite/recorder/assets/index-BSjZa4pk.css`, `node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css` |
| `2px 6px 0` | 2 | `node_modules/playwright-core/lib/vite/recorder/assets/index-BSjZa4pk.css`, `node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css` |
| `5px 4px` | 2 | `node_modules/playwright-core/lib/vite/recorder/assets/index-BSjZa4pk.css`, `node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css` |
| `0 2px` | 2 | `node_modules/playwright-core/lib/vite/recorder/assets/index-BSjZa4pk.css`, `node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css` |
| `14px` | 2 | `node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css` |
| `3px 8px` | 2 | `node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css`, `out/plugin-sandbox/visualize.css` |
| `10px 0 0 0` | 2 | `node_modules/qrcode/node_modules/pngjs/coverage/lcov-report/base.css` |
| `20px` | 2 | `node_modules/qrcode/node_modules/pngjs/coverage/lcov-report/base.css` |
| `n.margin` | 2 | `out/renderer/assets/AppUsageModelUsagePieChart-DLzIxVrw.js`, `out/renderer/assets/CartesianChart-DUZzW-KA.js` |
| `n.barCategoryGap,maxBarSize:n.maxBarSize,stackOffset:n.stackOffset,barGap:n.barGap,barSize:n.barSize,syncId:n.syncId,syncMethod:n.syncMethod,className:n.className,reverseStackOrder:n.reverseStackOrder` | 2 | `out/renderer/assets/AppUsageModelUsagePieChart-DLzIxVrw.js`, `out/renderer/assets/CartesianChart-DUZzW-KA.js` |
| `o[0].getParent().paddingLeft,this.left=t-a,this.top=e-a,new u(this.left,this.top))` | 2 | `out/renderer/assets/architectureDiagram-Q4EWVU46-2OnQGAF4.js`, `out/renderer/assets/cose-bilkent-S5V4N54A-8xUWcAPK.js` |
| `f[0].getParent().paddingLeft,this.left=g.x-d,this.right=g.x+g.width+d,this.top=g.y-d,this.bottom=g.y+g.height+d` | 2 | `out/renderer/assets/architectureDiagram-Q4EWVU46-2OnQGAF4.js`, `out/renderer/assets/cose-bilkent-S5V4N54A-8xUWcAPK.js` |
| `e.gap,direction:e.direction` | 2 | `out/renderer/assets/architectureDiagram-Q4EWVU46-2OnQGAF4.js` |
| `e.gap,direction:\`horizontal\`` | 2 | `out/renderer/assets/architectureDiagram-Q4EWVU46-2OnQGAF4.js` |
| `e.gap,direction:\`vertical\`` | 2 | `out/renderer/assets/architectureDiagram-Q4EWVU46-2OnQGAF4.js` |
| `r.gap,direction:r.direction` | 2 | `out/renderer/assets/architectureDiagram-Q4EWVU46-2OnQGAF4.js` |
| `0,margin:0` | 2 | `out/renderer/assets/chart-LsLLVFPz.js`, `out/renderer/assets/styles-CcuRr74i.js` |
| `o` | 2 | `out/renderer/assets/chart-LsLLVFPz.js`, `out/renderer/assets/cytoscape.esm-BkOOBMON.js` |
| `r.width` | 2 | `out/renderer/assets/chunk-5FUZZQ4R-CfDKbOOR.js` |
| `r.diff=-r.padding` | 2 | `out/renderer/assets/chunk-5FUZZQ4R-CfDKbOOR.js` |
| `A` | 2 | `out/renderer/assets/chunk-5FUZZQ4R-CfDKbOOR.js` |
| `f,label:p` | 2 | `out/renderer/assets/chunk-5FUZZQ4R-CfDKbOOR.js` |
| `s,label:c` | 2 | `out/renderer/assets/chunk-5FUZZQ4R-CfDKbOOR.js` |
| `n,getItemKey:r,enabled:i,lanes:a` | 2 | `out/renderer/assets/esm-kDyo5ZDJ.js` |
| `e.padding` | 2 | `out/renderer/assets/mindmap-definition-QFDTVHPH-Cfhzvmbm.js`, `out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js` |
| `\`200px 0px\`` | 2 | `out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js`, `out/renderer/assets/styles-CcuRr74i.js` |
| `!1` | 2 | `out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js`, `out/renderer/assets/styles-CcuRr74i.js` |
| `0,margin:0,lineHeight:1,whiteSpace:\`pre\`,overflow:\`visible\`,boxSizing:\`border-box\`,boxShadow:A?\`0 0 0 2px rgba(191, 219, 254, 0.65)\`:void 0,color:m_(b.color,j)??void 0,fontFamily:h_(b.fontFamily)??void 0` | 2 | `out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js` |
| `\`0 auto\`,pointerEvents:\`none\`,visibility:pr?\`hidden\`:void 0` | 2 | `out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js` |
| `6,fontSize:12` | 2 | `out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js` |
| `0,whiteSpace:\`pre-wrap\`,lineHeight:1.35` | 2 | `out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js` |
| `\`1px 5px\`,background:\`transparent\`,color:\`inherit\`,font:\`inherit\`,fontSize:9,cursor:\`pointer\`` | 2 | `out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js` |
| `2,padding:6,borderRadius:8,border:\`1px solid ${e.documentTheme===\`dark\`?\`rgba(148, 163, 184, 0.3)\`:\`rgba(15, 23, 42, 0.14)\`` | 2 | `out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js` |
| `\`8px 10px\`,textAlign:\`left\`` | 2 | `out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js` |
| `\`8px 12px\`` | 2 | `out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js` |
| `16,textAlign:\`center\`` | 2 | `out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js` |
| `calc(var(--spacing) * -1.5)` | 2 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `calc(var(--spacing) * -.5)` | 2 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `1.2em` | 2 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `.1875em` | 2 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `1.33333em` | 2 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `.8em` | 2 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `.142857em` | 2 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `1.66667em` | 2 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `2.85714em` | 2 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `calc(var(--spacing) * 3)!important` | 2 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `calc(var(--spacing) * 16)` | 2 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `calc(var(--spacing) * 1)!important` | 2 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `calc(var(--spacing) * 20)` | 2 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `calc(var(--spacing) * 24)` | 2 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `[\`padding-top\`,\`padding-right\`,\`padding-bottom\`,\`padding-left\`],"border-radius":[\`border-top-left-radius\`,\`border-top-right-radius\`,\`border-bottom-right-radius\`,\`border-bottom-left-radius\`]` | 2 | `out/renderer/assets/styles-CcuRr74i.js` |
| `20,maxHeight:S` | 2 | `out/renderer/assets/timeline-definition-GMOUNBTQ-CA9rhmVR.js` |
| `20,maxHeight:50` | 2 | `out/renderer/assets/timeline-definition-GMOUNBTQ-CA9rhmVR.js` |
| `K,maxHeight:h` | 2 | `out/renderer/assets/timeline-definition-GMOUNBTQ-CA9rhmVR.js` |
| `4px 2px 4px 8px` | 1 | `node_modules/playwright-core/lib/vite/dashboard/assets/index-CZAYOG76.css` |
| `12px 24px` | 1 | `node_modules/playwright-core/lib/vite/dashboard/assets/index-CZAYOG76.css` |
| `6px 16px` | 1 | `node_modules/playwright-core/lib/vite/dashboard/assets/index-CZAYOG76.css` |
| `6px 12px` | 1 | `node_modules/playwright-core/lib/vite/dashboard/assets/index-CZAYOG76.css` |
| `0 24px 12px` | 1 | `node_modules/playwright-core/lib/vite/dashboard/assets/index-CZAYOG76.css` |
| `5px 12px` | 1 | `node_modules/playwright-core/lib/vite/htmlReport/report.css` |
| `5px 8px` | 1 | `node_modules/playwright-core/lib/vite/htmlReport/report.css` |
| `12px 8px 0` | 1 | `node_modules/playwright-core/lib/vite/htmlReport/report.css` |
| `0 0 10px!important` | 1 | `node_modules/playwright-core/lib/vite/htmlReport/report.css` |
| `4px 8px 0` | 1 | `node_modules/playwright-core/lib/vite/htmlReport/report.css` |
| `0 8px 8px` | 1 | `node_modules/playwright-core/lib/vite/htmlReport/report.css` |
| `24px auto` | 1 | `node_modules/playwright-core/lib/vite/htmlReport/report.css` |
| `0 0 0 5px` | 1 | `node_modules/playwright-core/lib/vite/htmlReport/report.css` |
| `0 0 6px 8px` | 1 | `node_modules/playwright-core/lib/vite/htmlReport/report.css` |
| `0 0 0 15px` | 1 | `node_modules/playwright-core/lib/vite/htmlReport/report.css` |
| `-4px` | 1 | `node_modules/playwright-core/lib/vite/htmlReport/report.css` |
| `8px 10px 8px 32px` | 1 | `node_modules/playwright-core/lib/vite/htmlReport/report.css` |
| `3px 0 3px 36px` | 1 | `node_modules/playwright-core/lib/vite/recorder/assets/index-BSjZa4pk.css` |
| `3px 0 3px 12px` | 1 | `node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css` |
| `4px 0 4px 6px` | 1 | `node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css` |
| `4px 12px` | 1 | `node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css` |
| `25px` | 1 | `node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css` |
| `0 2px 0 3px` | 1 | `node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css` |
| `28px` | 1 | `node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css` |
| `3px 0 3px 14px` | 1 | `node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css` |
| `8px 0 8px 8px` | 1 | `node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css` |
| `16px 16px 16px 6px` | 1 | `node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css` |
| `0 16px 0 8px` | 1 | `node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css` |
| `5px 15px` | 1 | `node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css` |
| `3px 0` | 1 | `node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css` |
| `8px 16px` | 1 | `node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css` |
| `2px 6px` | 1 | `node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css` |
| `2px 4px` | 1 | `node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css` |
| `4px 4px 4px 5px` | 1 | `node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css` |
| `0 16px 0 22px` | 1 | `node_modules/playwright-core/lib/vite/traceViewer/defaultSettingsView.B4dS75f0.css` |
| `30px 0` | 1 | `node_modules/playwright-core/lib/vite/traceViewer/index.CzXZzn5A.css` |
| `0 0 8px 23px` | 1 | `node_modules/playwright-core/lib/vite/traceViewer/uiMode.Btcz36p_.css` |
| `2px 0` | 1 | `node_modules/playwright-core/lib/vite/traceViewer/uiMode.Btcz36p_.css` |
| `0 10px 10px` | 1 | `node_modules/playwright-core/lib/vite/traceViewer/uiMode.Btcz36p_.css` |
| `20px 0` | 1 | `node_modules/qrcode/node_modules/pngjs/coverage/lcov-report/base.css` |
| `10px 0` | 1 | `node_modules/qrcode/node_modules/pngjs/coverage/lcov-report/base.css` |
| `0 20px` | 1 | `node_modules/qrcode/node_modules/pngjs/coverage/lcov-report/base.css` |
| `55px` | 1 | `node_modules/qrcode/node_modules/pngjs/coverage/lcov-report/base.css` |
| `4px 5px` | 1 | `node_modules/qrcode/node_modules/pngjs/coverage/lcov-report/base.css` |
| `0 5px 0 20px` | 1 | `node_modules/qrcode/node_modules/pngjs/coverage/lcov-report/base.css` |
| `0.5em` | 1 | `node_modules/qrcode/node_modules/pngjs/coverage/lcov-report/base.css` |
| `0 auto -48px` | 1 | `node_modules/qrcode/node_modules/pngjs/coverage/lcov-report/base.css` |
| `var(--visualize-paint-gutter, 0px)` | 1 | `out/plugin-sandbox/visualize.css` |
| `calc((var(--line-height-normal, 1.5em) - 8px) / 2)` | 1 | `out/plugin-sandbox/visualize.css` |
| `2px 12px` | 1 | `out/plugin-sandbox/visualize.css` |
| `60px` | 1 | `out/plugin-sandbox/visualize.css` |
| `0 32px 0 8px` | 1 | `out/plugin-sandbox/visualize.css` |
| `6px 3px` | 1 | `out/plugin-sandbox/visualize.css` |
| `76px` | 1 | `out/plugin-sandbox/visualize.css` |
| `y,children:[(0,v.jsx)(h,{vertical:!1,strokeDasharray:\`3 3\`` | 1 | `out/renderer/assets/AppUsageDailyModelTrendChart-LkxD38Hi.js` |
| `8,tickMargin:8` | 1 | `out/renderer/assets/AppUsageDailyModelTrendChart-LkxD38Hi.js` |
| `\`10%\`,barGap:4,margin:{top:5,right:5,bottom:5,left:5` | 1 | `out/renderer/assets/AppUsageModelUsagePieChart-DLzIxVrw.js` |
| `Zt,children:[(0,$.jsx)(be,{cursor:!1,content:l` | 1 | `out/renderer/assets/AppUsageModelUsagePieChart-DLzIxVrw.js` |
| `kt,children:[(0,Q.jsx)(H,{dataKey:i?\`xLabel\`:\`x\`,hide:!0,type:i?\`category\`:\`number\`` | 1 | `out/renderer/assets/ArtifactChartView-DCqbxCEu.js` |
| `Ot,children:[(0,Q.jsx)(Pe,{strokeDasharray:\`3 3\`,vertical:!1` | 1 | `out/renderer/assets/ArtifactChartView-DCqbxCEu.js` |
| `16,tickLine:!1,tickMargin:8,type:i?\`category\`:\`number\`,...i?{` | 1 | `out/renderer/assets/ArtifactChartView-DCqbxCEu.js` |
| `4,width:44,...a?{domain:a,scale:\`log\`` | 1 | `out/renderer/assets/ArtifactChartView-DCqbxCEu.js` |
| `o,orientation:s,interval:c,tickFormatter:l,unit:u,angle:d` | 1 | `out/renderer/assets/CartesianChart-DUZzW-KA.js` |
| `a=0` | 1 | `out/renderer/assets/CartesianChart-DUZzW-KA.js` |
| `5,tickSize:6,tickMargin:2,interval:\`preserveEnd\`,zIndex:O.axis` | 1 | `out/renderer/assets/CartesianChart-DUZzW-KA.js` |
| `l,tickTextProps:u,orientation:d,mirror:f,x:p,y:m,width:g,height:_,tickSize:v,tickMargin:y,fontSize:b,letterSpacing:S,getTicksConfig:C,events:w,axisType:E,axisId:D` | 1 | `out/renderer/assets/CartesianChart-DUZzW-KA.js` |
| `l` | 1 | `out/renderer/assets/CartesianChart-DUZzW-KA.js` |
| `e.tickMargin` | 1 | `out/renderer/assets/CartesianChart-DUZzW-KA.js` |
| `e.padding,stroke:e.stroke,tick:e.tick,tickFormatter:e.tickFormatter,tickLine:e.tickLine,tickMargin:e.tickMargin,tickSize:e.tickSize,tickTextProps:e.tickTextProps,ticks:l,unit:e.unit,width:e.width,x:e.x,y:e.y,axisId:d` | 1 | `out/renderer/assets/CartesianChart-DUZzW-KA.js` |
| `P.minTickGap,mirror:P.mirror,orientation:P.orientation,padding:P.padding,reversed:P.reversed,scale:P.scale,tick:P.tick,tickCount:P.tickCount,tickLine:G.tickLine,tickSize:G.tickSize,type:P.type,niceTicks:P.niceTicks,xAxisId:0` | 1 | `out/renderer/assets/CartesianChart-DUZzW-KA.js` |
| `t.minTickGap,mirror:t.mirror,name:t.name,orientation:t.orientation,padding:t.padding,reversed:t.reversed,scale:t.scale,tick:t.tick,tickCount:t.tickCount,tickFormatter:t.tickFormatter,ticks:t.ticks,type:t.type,unit:t.unit,niceTicks:t.niceTicks` | 1 | `out/renderer/assets/CartesianChart-DUZzW-KA.js` |
| `R.minTickGap,mirror:R.mirror,orientation:R.orientation,padding:R.padding,reversed:R.reversed,scale:R.scale,tick:R.tick,tickCount:R.tickCount,tickLine:G.tickLine,tickSize:G.tickSize,type:R.type,niceTicks:R.niceTicks,width:R.width,yAxisId:0` | 1 | `out/renderer/assets/CartesianChart-DUZzW-KA.js` |
| `t.padding,includeHidden:t.includeHidden,reversed:t.reversed,ticks:t.ticks,width:t.width,orientation:t.orientation,mirror:t.mirror,hide:t.hide,unit:t.unit,name:t.name,angle:t.angle,minTickGap:t.minTickGap,tick:t.tick,tickFormatter:t.tickFormatter,niceTicks:t.niceTicks` | 1 | `out/renderer/assets/CartesianChart-DUZzW-KA.js` |
| `\`10%\`,barGap:4,layout:\`horizontal\`,margin:{top:5,right:5,bottom:5,left:5` | 1 | `out/renderer/assets/CartesianChart-DUZzW-KA.js` |
| `b,children:[(0,y.jsx)(m,{vertical:!1,strokeDasharray:\`3 3\`` | 1 | `out/renderer/assets/CodingPlanUsageBarChart-C5YIM3jq.js` |
| `0,tickMargin:8,tickFormatter:P` | 1 | `out/renderer/assets/CodingPlanUsageBarChart-C5YIM3jq.js` |
| `v,children:[(0,g.jsx)(p,{vertical:!1,strokeDasharray:\`3 3\`` | 1 | `out/renderer/assets/CodingPlanUsageLineChart-DFsqMYV2.js` |
| `0,tickMargin:8,tickFormatter:A` | 1 | `out/renderer/assets/CodingPlanUsageLineChart-DFsqMYV2.js` |
| `r,horizontalPadding:i,centerX:0,centerY:0` | 1 | `out/renderer/assets/architectureDiagram-Q4EWVU46-2OnQGAF4.js` |
| `30,nodeDimensionsIncludeLabels:!1,uniformNodeDimensions:!1,packComponents:!0,step:\`all\`,samplingType:!0,sampleSize:25,nodeSeparation:75,piTol:1e-7,nodeRepulsion:function(e){return 4500` | 1 | `out/renderer/assets/architectureDiagram-Q4EWVU46-2OnQGAF4.js` |
| `1.5*t.getConfigField(\`iconSize\`)` | 1 | `out/renderer/assets/architectureDiagram-Q4EWVU46-2OnQGAF4.js` |
| `\`${s.getConfigField(\`padding\`)` | 1 | `out/renderer/assets/architectureDiagram-Q4EWVU46-2OnQGAF4.js` |
| `g,label:f` | 1 | `out/renderer/assets/blockDiagram-DXYQGD6D-DfoWMb5R.js` |
| `s??d()?.block?.padding??0` | 1 | `out/renderer/assets/blockDiagram-DXYQGD6D-DfoWMb5R.js` |
| `[{gap:S()` | 1 | `out/renderer/assets/bundle-mjs-C4Qmtn7Y.js` |
| `[\`gap-x\`,\`gap-y\`],p:[\`px\`,\`py\`,\`ps\`,\`pe\`,\`pbs\`,\`pbe\`,\`pt\`,\`pr\`,\`pb\`,\`pl\`],px:[\`pr\`,\`pl\`],py:[\`pt\`,\`pb\`],m:[\`mx\`,\`my\`,\`ms\`,\`me\`,\`mbs\`,\`mbe\`,\`mt\`,\`mr\`,\`mb\`,\`ml\`],mx:[\`mr\`,\`ml\`],my:[\`mt\`,\`mb\`],size:[\`w\`,\`h\`],"font-size":[\`leading\`],"fvn-normal":[\`fvn-ordinal\`,\`fvn-slashed-zero\`,\`fvn-figure\`,\`fvn-spacing\`,\`fvn-fraction\`],"fvn-ordinal":[\`fvn-normal\`],"fvn-slashed-zero":[\`fvn-normal\`],"fvn-figure":[\`fvn-normal\`],"fvn-spacing":[\`fvn-normal\`],"fvn-fraction":[\`fvn-normal\`],"line-clamp":[\`display\`,\`overflow\`],rounded:[\`rounded-s\`,\`rounded-e\`,\`rounded-t\`,\`rounded-r\`,\`rounded-b\`,\`rounded-l\`,\`rounded-ss\`,\`rounded-se\`,\`rounded-ee\`,\`rounded-es\`,\`rounded-tl\`,\`rounded-tr\`,\`rounded-br\`,\`rounded-bl\`],"rounded-s":[\`rounded-ss\`,\`rounded-es\`],"rounded-e":[\`rounded-se\`,\`rounded-ee\`],"rounded-t":[\`rounded-tl\`,\`rounded-tr\`],"rounded-r":[\`rounded-tr\`,\`rounded-br\`],"rounded-b":[\`rounded-br\`,\`rounded-bl\`],"rounded-l":[\`rounded-tl\`,\`rounded-bl\`],"border-spacing":[\`border-spacing-x\`,\`border-spacing-y\`],"border-w":[\`border-w-x\`,\`border-w-y\`,\`border-w-s\`,\`border-w-e\`,\`border-w-bs\`,\`border-w-be\`,\`border-w-t\`,\`border-w-r\`,\`border-w-b\`,\`border-w-l\`],"border-w-x":[\`border-w-r\`,\`border-w-l\`],"border-w-y":[\`border-w-t\`,\`border-w-b\`],"border-color":[\`border-color-x\`,\`border-color-y\`,\`border-color-s\`,\`border-color-e\`,\`border-color-bs\`,\`border-color-be\`,\`border-color-t\`,\`border-color-r\`,\`border-color-b\`,\`border-color-l\`],"border-color-x":[\`border-color-r\`,\`border-color-l\`],"border-color-y":[\`border-color-t\`,\`border-color-b\`],translate:[\`translate-x\`,\`translate-y\`,\`translate-none\`],"translate-none":[\`translate\`,\`translate-x\`,\`translate-y\`,\`translate-z\`],"scroll-m":[\`scroll-mx\`,\`scroll-my\`,\`scroll-ms\`,\`scroll-me\`,\`scroll-mbs\`,\`scroll-mbe\`,\`scroll-mt\`,\`scroll-mr\`,\`scroll-mb\`,\`scroll-ml\`],"scroll-mx":[\`scroll-mr\`,\`scroll-ml\`],"scroll-my":[\`scroll-mt\`,\`scroll-mb\`],"scroll-p":[\`scroll-px\`,\`scroll-py\`,\`scroll-ps\`,\`scroll-pe\`,\`scroll-pbs\`,\`scroll-pbe\`,\`scroll-pt\`,\`scroll-pr\`,\`scroll-pb\`,\`scroll-pl\`],"scroll-px":[\`scroll-pr\`,\`scroll-pl\`],"scroll-py":[\`scroll-pt\`,\`scroll-pb\`],touch:[\`touch-x\`,\`touch-y\`,\`touch-pz\`],"touch-x":[\`touch\`],"touch-y":[\`touch\`],"touch-pz":[\`touch\`]` | 1 | `out/renderer/assets/bundle-mjs-C4Qmtn7Y.js` |
| `this.nextData.stopx+e.margin*2,n=t+e.width,r=this.nextData.starty+e.margin*2,i=r+e.height` | 1 | `out/renderer/assets/c4Diagram-AHTNJAMY-CJ_2HmeM.js` |
| `0,margin:0,textAlign:r===\`horizontal\`?i:\`left\`` | 1 | `out/renderer/assets/chart-LsLLVFPz.js` |
| `{top:5,right:5,bottom:5,left:5` | 1 | `out/renderer/assets/chart-LsLLVFPz.js` |
| `Ts,setLayout:Es,setChartSize:Ds,setScale:Os` | 1 | `out/renderer/assets/chart-LsLLVFPz.js` |
| `i,chartWidth:d,chartHeight:f,contextPayload:n` | 1 | `out/renderer/assets/chart-LsLLVFPz.js` |
| `0,padding:10,backgroundColor:\`#fff\`,border:\`1px solid #ccc\`,whiteSpace:\`nowrap\`` | 1 | `out/renderer/assets/chart-LsLLVFPz.js` |
| `5,mirror:!1,name:void 0,orientation:\`bottom\`,padding:{left:0,right:0` | 1 | `out/renderer/assets/chart-LsLLVFPz.js` |
| `5,mirror:!1,name:void 0,orientation:\`left\`,padding:{top:0,bottom:0` | 1 | `out/renderer/assets/chart-LsLLVFPz.js` |
| `t.minTickGap,orientation:t.orientation,tick:t.tick,tickCount:t.tickCount,tickFormatter:t.tickFormatter,ticks:t.ticks,type:t.type,unit:t.unit,axisType:c,categoricalDomain:a,duplicateDomain:i,isCategorical:l,niceTicks:s,range:o,realScaleType:n,scale:r` | 1 | `out/renderer/assets/chart-LsLLVFPz.js` |
| `0,margin:0,border:\`none\`,whiteSpace:\`pre\`` | 1 | `out/renderer/assets/chart-LsLLVFPz.js` |
| `{top:0,right:0,bottom:0,left:0` | 1 | `out/renderer/assets/chart-LsLLVFPz.js` |
| `\`10%\`,barGap:4,barSize:void 0,className:void 0,maxBarSize:void 0,stackOffset:\`none\`,syncId:void 0,syncMethod:\`index\`,baseValue:void 0,reverseStackOrder:!1` | 1 | `out/renderer/assets/chart-LsLLVFPz.js` |
| `n.class.padding??16,shape:\`rect\`,cssStyles:[],look:n.look` | 1 | `out/renderer/assets/chunk-4TB4RGXK-WWnTscoL.js` |
| `n.class.padding??6,cssStyles:[\`text-align: left\`,\`white-space: nowrap\`,\`fill: ${n.themeVariables.noteBkgColor` | 1 | `out/renderer/assets/chunk-4TB4RGXK-WWnTscoL.js` |
| `y,label:u` | 1 | `out/renderer/assets/chunk-5FUZZQ4R-CfDKbOOR.js` |
| `f,label:s` | 1 | `out/renderer/assets/chunk-5FUZZQ4R-CfDKbOOR.js` |
| `t.width)+v` | 1 | `out/renderer/assets/chunk-5FUZZQ4R-CfDKbOOR.js` |
| `t.diff=-t.padding` | 1 | `out/renderer/assets/chunk-5FUZZQ4R-CfDKbOOR.js` |
| `c` | 1 | `out/renderer/assets/chunk-5FUZZQ4R-CfDKbOOR.js` |
| `t.padding||8,centerLabel:!1` | 1 | `out/renderer/assets/chunk-5FUZZQ4R-CfDKbOOR.js` |
| `o,label:s` | 1 | `out/renderer/assets/chunk-5FUZZQ4R-CfDKbOOR.js` |
| `t.padding??0` | 1 | `out/renderer/assets/chunk-5FUZZQ4R-CfDKbOOR.js` |
| `0,rx:0,ry:0,valign:void 0,text:\`\`` | 1 | `out/renderer/assets/chunk-5PVQY5BW-CUdeu1c9.js` |
| `y,cellPadding:null,cellSpacing:null,char:null,charOff:null,classId:null,clear:null,code:null,codeBase:null,codeType:null,color:null,compact:g,declare:g,event:null,face:null,frame:null,frameBorder:null,hSpace:y,leftMargin:y,link:null,longDesc:null,lowSrc:null,marginHeight:y,marginWidth:y,noResize:g,noHref:g,noShade:g,noWrap:g,object:null,profile:null,prompt:null,rev:null,rightMargin:y,rules:null,scheme:null,scrolling:_,standby:null,summary:null,text:null,topMargin:y,valueType:null,version:null,vAlign:null,vLink:null,vSpace:y,allowTransparency:null,autoCorrect:null,autoSave:null,disablePictureInPicture:g,disableRemotePlayback:g,prefix:null,property:null,results:y,security:null,unselectable:null` | 1 | `out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js` |
| `n,stringLength:i` | 1 | `out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js` |
| `r=sv,idleTimeout:i=cv` | 1 | `out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js` |
| `r,threshold:0` | 1 | `out/renderer/assets/chunk-BO2N2NFS-D2n8OaJW.js` |
| `${r` | 1 | `out/renderer/assets/chunk-EDXVE4YY-3XloMySQ.js` |
| `25,subGraphTitleMargin:{top:0,bottom:0` | 1 | `out/renderer/assets/chunk-ICPOFSXX-g6yFoWUH.js` |
| `8,htmlLabels:null,nodeSpacing:50,rankSpacing:50,curve:\`basis\`,padding:15,defaultRenderer:\`dagre-wrapper\`,wrappingWidth:200,inheritDir:!1` | 1 | `out/renderer/assets/chunk-ICPOFSXX-g6yFoWUH.js` |
| `50,width:150,height:65,boxMargin:10,boxTextMargin:5,noteMargin:10,messageMargin:35,messageAlign:\`center\`,mirrorActors:!0,forceMenus:!1,bottomMarginAdj:1,rightAngles:!1,showSequenceNumbers:!1,actorFontSize:14,actorFontFamily:\`"Open Sans", sans-serif\`,actorFontWeight:400,noteFontSize:14,noteFontFamily:\`"trebuchet ms", verdana, arial, sans-serif\`,noteFontWeight:400,noteAlign:\`center\`,messageFontSize:16,messageFontFamily:\`"trebuchet ms", verdana, arial, sans-serif\`,messageFontWeight:400,wrap:!1,wrapPadding:10,labelBoxWidth:50,labelBoxHeight:20` | 1 | `out/renderer/assets/chunk-ICPOFSXX-g6yFoWUH.js` |
| `25,barHeight:20,barGap:4,topPadding:50,rightPadding:75,leftPadding:75,gridLineStartPadding:35,fontSize:11,sectionFontSize:11,numberSectionStyles:4,axisFormat:\`%Y-%m-%d\`,topAxis:!1,displayMode:\`\`,weekday:\`sunday\`` | 1 | `out/renderer/assets/chunk-ICPOFSXX-g6yFoWUH.js` |
| `150,maxLabelWidth:360,width:150,height:50,boxMargin:10,boxTextMargin:5,noteMargin:10,messageMargin:35,messageAlign:\`center\`,bottomMarginAdj:1,rightAngles:!1,taskFontSize:14,taskFontFamily:\`"Open Sans", sans-serif\`,taskMargin:50,activationWidth:10,textPlacement:\`fo\`,actorColours:[\`#8FBC8F\`,\`#7CFC00\`,\`#00FFFF\`,\`#20B2AA\`,\`#B0E0E6\`,\`#FFFFE0\`],sectionFills:[\`#191970\`,\`#8B008B\`,\`#4B0082\`,\`#2F4F4F\`,\`#800000\`,\`#8B4513\`,\`#00008B\`],sectionColours:[\`#fff\`],titleColor:\`\`,titleFontFamily:\`"trebuchet ms", verdana, arial, sans-serif\`,titleFontSize:\`4ex\`` | 1 | `out/renderer/assets/chunk-ICPOFSXX-g6yFoWUH.js` |
| `25,arrowMarkerAbsolute:!1,dividerMargin:10,padding:5,textHeight:10,defaultRenderer:\`dagre-wrapper\`,htmlLabels:!1,hideEmptyMembersBox:!1` | 1 | `out/renderer/assets/chunk-ICPOFSXX-g6yFoWUH.js` |
| `25,dividerMargin:10,sizeUnit:5,padding:8,textHeight:10,titleShift:-15,noteMargin:10,forkWidth:70,forkHeight:7,miniPadding:2,fontSizeFactor:5.02,fontSize:24,labelHeight:16,edgeLengthFactor:\`20\`,compositTitleSize:35,radius:5,defaultRenderer:\`dagre-wrapper\`` | 1 | `out/renderer/assets/chunk-ICPOFSXX-g6yFoWUH.js` |
| `25,diagramPadding:20,layoutDirection:\`TB\`,minEntityWidth:100,minEntityHeight:75,entityPadding:15,nodeSpacing:140,rankSpacing:80,stroke:\`gray\`,fill:\`honeydew\`,fontSize:12` | 1 | `out/renderer/assets/chunk-ICPOFSXX-g6yFoWUH.js` |
| `10,quadrantPadding:5,xAxisLabelPadding:5,yAxisLabelPadding:5,xAxisLabelFontSize:16,yAxisLabelFontSize:16,quadrantLabelFontSize:16,quadrantTextTopPadding:5,pointTextPadding:5,pointLabelFontSize:12,pointRadius:5,xAxisPosition:\`top\`,yAxisPosition:\`left\`,quadrantInternalBorderStrokeWidth:1,quadrantExternalBorderStrokeWidth:2` | 1 | `out/renderer/assets/chunk-ICPOFSXX-g6yFoWUH.js` |
| `10,showDataLabel:!1,showDataLabelOutsideBar:!1,showTitle:!0,xAxis:{$ref:\`#/$defs/XYChartAxisConfig\`,showLabel:!0,labelFontSize:14,labelPadding:5,showTitle:!0,titleFontSize:16,titlePadding:5,showTick:!0,tickLength:5,tickWidth:2,showAxisLine:!0,axisLineWidth:2` | 1 | `out/renderer/assets/chunk-ICPOFSXX-g6yFoWUH.js` |
| `5,showTitle:!0,titleFontSize:16,titlePadding:5,showTick:!0,tickLength:5,tickWidth:2,showAxisLine:!0,axisLineWidth:2` | 1 | `out/renderer/assets/chunk-ICPOFSXX-g6yFoWUH.js` |
| `10,line_height:20` | 1 | `out/renderer/assets/chunk-ICPOFSXX-g6yFoWUH.js` |
| `10,maxNodeWidth:200,layoutAlgorithm:\`cose-bilkent\`` | 1 | `out/renderer/assets/chunk-ICPOFSXX-g6yFoWUH.js` |
| `20` | 1 | `out/renderer/assets/chunk-ICPOFSXX-g6yFoWUH.js` |
| `8,sectionWidth:200,ticketBaseUrl:\`\`` | 1 | `out/renderer/assets/chunk-ICPOFSXX-g6yFoWUH.js` |
| `150,width:150,height:50,boxMargin:10,boxTextMargin:5,noteMargin:10,messageMargin:35,messageAlign:\`center\`,bottomMarginAdj:1,rightAngles:!1,taskFontSize:14,taskFontFamily:\`"Open Sans", sans-serif\`,taskMargin:50,activationWidth:10,textPlacement:\`fo\`,actorColours:[\`#8FBC8F\`,\`#7CFC00\`,\`#00FFFF\`,\`#20B2AA\`,\`#B0E0E6\`,\`#FFFFE0\`],sectionFills:[\`#191970\`,\`#8B008B\`,\`#4B0082\`,\`#2F4F4F\`,\`#800000\`,\`#8B4513\`,\`#00008B\`],sectionColours:[\`#fff\`],disableMulticolor:!1` | 1 | `out/renderer/assets/chunk-ICPOFSXX-g6yFoWUH.js` |
| `25,diagramPadding:8,nodeLabel:{width:75,height:100,x:-25,y:0` | 1 | `out/renderer/assets/chunk-ICPOFSXX-g6yFoWUH.js` |
| `50,c4ShapePadding:20,width:216,height:60,boxMargin:10,c4ShapeInRow:4,nextLinePaddingX:0,c4BoundaryInRow:2,personFontSize:14,personFontFamily:\`"Open Sans", sans-serif\`,personFontWeight:\`normal\`,external_personFontSize:14,external_personFontFamily:\`"Open Sans", sans-serif\`,external_personFontWeight:\`normal\`,systemFontSize:14,systemFontFamily:\`"Open Sans", sans-serif\`,systemFontWeight:\`normal\`,external_systemFontSize:14,external_systemFontFamily:\`"Open Sans", sans-serif\`,external_systemFontWeight:\`normal\`,system_dbFontSize:14,system_dbFontFamily:\`"Open Sans", sans-serif\`,system_dbFontWeight:\`normal\`,external_system_dbFontSize:14,external_system_dbFontFamily:\`"Open Sans", sans-serif\`,external_system_dbFontWeight:\`normal\`,system_queueFontSize:14,system_queueFontFamily:\`"Open Sans", sans-serif\`,system_queueFontWeight:\`normal\`,external_system_queueFontSize:14,external_system_queueFontFamily:\`"Open Sans", sans-serif\`,external_system_queueFontWeight:\`normal\`,boundaryFontSize:14,boundaryFontFamily:\`"Open Sans", sans-serif\`,boundaryFontWeight:\`normal\`,messageFontSize:12,messageFontFamily:\`"Open Sans", sans-serif\`,messageFontWeight:\`normal\`,containerFontSize:14,containerFontFamily:\`"Open Sans", sans-serif\`,containerFontWeight:\`normal\`,external_containerFontSize:14,external_containerFontFamily:\`"Open Sans", sans-serif\`,external_containerFontWeight:\`normal\`,container_dbFontSize:14,container_dbFontFamily:\`"Open Sans", sans-serif\`,container_dbFontWeight:\`normal\`,external_container_dbFontSize:14,external_container_dbFontFamily:\`"Open Sans", sans-serif\`,external_container_dbFontWeight:\`normal\`,container_queueFontSize:14,container_queueFontFamily:\`"Open Sans", sans-serif\`,container_queueFontWeight:\`normal\`,external_container_queueFontSize:14,external_container_queueFontFamily:\`"Open Sans", sans-serif\`,external_container_queueFontWeight:\`normal\`,componentFontSize:14,componentFontFamily:\`"Open Sans", sans-serif\`,componentFontWeight:\`normal\`,external_componentFontSize:14,external_componentFontFamily:\`"Open Sans", sans-serif\`,external_componentFontWeight:\`normal\`,component_dbFontSize:14,component_dbFontFamily:\`"Open Sans", sans-serif\`,component_dbFontWeight:\`normal\`,external_component_dbFontSize:14,external_component_dbFontFamily:\`"Open Sans", sans-serif\`,external_component_dbFontWeight:\`normal\`,component_queueFontSize:14,component_queueFontFamily:\`"Open Sans", sans-serif\`,component_queueFontWeight:\`normal\`,external_component_queueFontSize:14,external_component_queueFontFamily:\`"Open Sans", sans-serif\`,external_component_queueFontWeight:\`normal\`,wrap:!0,wrapPadding:10,person_bg_color:\`#08427B\`,person_border_color:\`#073B6F\`,external_person_bg_color:\`#686868\`,external_person_border_color:\`#8A8A8A\`,system_bg_color:\`#1168BD\`,system_border_color:\`#3C7FC0\`,system_db_bg_color:\`#1168BD\`,system_db_border_color:\`#3C7FC0\`,system_queue_bg_color:\`#1168BD\`,system_queue_border_color:\`#3C7FC0\`,external_system_bg_color:\`#999999\`,external_system_border_color:\`#8A8A8A\`,external_system_db_bg_color:\`#999999\`,external_system_db_border_color:\`#8A8A8A\`,external_system_queue_bg_color:\`#999999\`,external_system_queue_border_color:\`#8A8A8A\`,container_bg_color:\`#438DD5\`,container_border_color:\`#3C7FC0\`,container_db_bg_color:\`#438DD5\`,container_db_border_color:\`#3C7FC0\`,container_queue_bg_color:\`#438DD5\`,container_queue_border_color:\`#3C7FC0\`,external_container_bg_color:\`#B3B3B3\`,external_container_border_color:\`#A6A6A6\`,external_container_db_bg_color:\`#B3B3B3\`,external_container_db_border_color:\`#A6A6A6\`,external_container_queue_bg_color:\`#B3B3B3\`,external_container_queue_border_color:\`#A6A6A6\`,component_bg_color:\`#85BBF0\`,component_border_color:\`#78A8D8\`,component_db_bg_color:\`#85BBF0\`,component_db_border_color:\`#78A8D8\`,component_queue_bg_color:\`#85BBF0\`,component_queue_border_color:\`#78A8D8\`,external_component_bg_color:\`#CCCCCC\`,external_component_border_color:\`#BFBFBF\`,external_component_db_bg_color:\`#CCCCCC\`,external_component_db_border_color:\`#BFBFBF\`,external_component_queue_bg_color:\`#CCCCCC\`,external_component_queue_border_color:\`#BFBFBF\`` | 1 | `out/renderer/assets/chunk-ICPOFSXX-g6yFoWUH.js` |
| `40,iconSize:80,fontSize:16,randomize:!1` | 1 | `out/renderer/assets/chunk-ICPOFSXX-g6yFoWUH.js` |
| `8,useDebugLayout:!1` | 1 | `out/renderer/assets/chunk-ICPOFSXX-g6yFoWUH.js` |
| `10,diagramPadding:8,showValues:!0,nodeWidth:100,nodeHeight:40,borderWidth:1,valueFontSize:12,labelFontSize:14,valueFormat:\`,\`` | 1 | `out/renderer/assets/chunk-ICPOFSXX-g6yFoWUH.js` |
| `8,rx:10,ry:10,look:s,labelType:\`markdown\`` | 1 | `out/renderer/assets/chunk-OYMX7WX6-CYmspLUD.js` |
| `h.flowchart?.padding,look:s,position:n.note.position` | 1 | `out/renderer/assets/chunk-OYMX7WX6-CYmspLUD.js` |
| `16,look:s,position:n.note.position` | 1 | `out/renderer/assets/chunk-OYMX7WX6-CYmspLUD.js` |
| `4,fillWeight:2,roughness:.7,stroke:e,seed:n` | 1 | `out/renderer/assets/chunk-X2U36JSP-D-MClKfh.js` |
| `5.2,stroke:l.get(\`stroke\`)||o,seed:a,strokeWidth:l.get(\`stroke-width\`)?.replace(\`px\`,\`\`)||1.3,fillLineDash:[0,0],strokeLineDash:c(l.get(\`stroke-dasharray\`))` | 1 | `out/renderer/assets/chunk-X2U36JSP-D-MClKfh.js` |
| `0,rx:0,ry:0,tspan:!0` | 1 | `out/renderer/assets/chunk-YZCP3GAM-DQPSG9he.js` |
| `t,subGraphTitleBottomMargin:n,subGraphTitleTotalMargin:t+n` | 1 | `out/renderer/assets/chunk-ZZ45TVLE-BX0hFlX3.js` |
| `c.TILING_PADDING_VERTICAL,horizontalPadding:c.TILING_PADDING_HORIZONTAL` | 1 | `out/renderer/assets/cose-bilkent-S5V4N54A-8xUWcAPK.js` |
| `10,randomize:!0,nodeRepulsion:4500,idealEdgeLength:50,edgeElasticity:.45,nestingFactor:.1,gravity:.25,numIter:2500,tile:!0,animate:\`end\`,animationDuration:500,tilingPaddingVertical:10,tilingPaddingHorizontal:10,gravityRangeCompound:1.5,gravityCompound:1,gravityRange:3.8,initialEnergyOnIncremental:.5` | 1 | `out/renderer/assets/cose-bilkent-S5V4N54A-8xUWcAPK.js` |
| `e.padding??0` | 1 | `out/renderer/assets/cose-bilkent-S5V4N54A-8xUWcAPK.js` |
| `void 0,compoundBoundsClean:!1,listeners:[],group:r,style:{` | 1 | `out/renderer/assets/cytoscape.esm-BkOOBMON.js` |
| `t.padding` | 1 | `out/renderer/assets/cytoscape.esm-BkOOBMON.js` |
| `0,"padding-relative-to":\`width\`,position:\`origin\`,"compound-sizing-wrt-labels":\`include\`,"min-width":0,"min-width-bias-left":0,"min-width-bias-right":0,"min-height":0,"min-height-bias-top":0,"min-height-bias-bottom":0` | 1 | `out/renderer/assets/cytoscape.esm-BkOOBMON.js` |
| `10,"background-color":\`#eee\`,"border-color":\`#ccc\`,"border-width":1` | 1 | `out/renderer/assets/cytoscape.esm-BkOOBMON.js` |
| `30,circle:!1,grid:!1,spacingFactor:1.75,boundingBox:void 0,avoidOverlap:!0,nodeDimensionsIncludeLabels:!1,roots:void 0,depthSort:void 0,animate:!1,animationDuration:500,animationEasing:void 0,animateFilter:function(e,t){return!0` | 1 | `out/renderer/assets/cytoscape.esm-BkOOBMON.js` |
| `30,boundingBox:void 0,avoidOverlap:!0,nodeDimensionsIncludeLabels:!1,spacingFactor:void 0,radius:void 0,startAngle:3/2*Math.PI,sweep:void 0,clockwise:!0,sort:void 0,animate:!1,animationDuration:500,animationEasing:void 0,animateFilter:function(e,t){return!0` | 1 | `out/renderer/assets/cytoscape.esm-BkOOBMON.js` |
| `30,startAngle:3/2*Math.PI,sweep:void 0,clockwise:!0,equidistant:!1,minNodeSpacing:10,boundingBox:void 0,avoidOverlap:!0,nodeDimensionsIncludeLabels:!1,height:void 0,width:void 0,spacingFactor:void 0,concentric:function(e){return e.degree()` | 1 | `out/renderer/assets/cytoscape.esm-BkOOBMON.js` |
| `30,boundingBox:void 0,nodeDimensionsIncludeLabels:!1,randomize:!1,componentSpacing:40,nodeRepulsion:function(e){return 2048` | 1 | `out/renderer/assets/cytoscape.esm-BkOOBMON.js` |
| `30,boundingBox:void 0,avoidOverlap:!0,avoidOverlapPadding:10,nodeDimensionsIncludeLabels:!1,spacingFactor:void 0,condense:!1,rows:void 0,cols:void 0,position:function(e){` | 1 | `out/renderer/assets/cytoscape.esm-BkOOBMON.js` |
| `30,spacingFactor:void 0,animate:!1,animationDuration:500,animationEasing:void 0,animateFilter:function(e,t){return!0` | 1 | `out/renderer/assets/cytoscape.esm-BkOOBMON.js` |
| `30,boundingBox:void 0,animate:!1,animationDuration:500,animationEasing:void 0,animateFilter:function(e,t){return!0` | 1 | `out/renderer/assets/cytoscape.esm-BkOOBMON.js` |
| `Ft` | 1 | `out/renderer/assets/cytoscape.esm-BkOOBMON.js` |
| `function(e){return o(e)*.8` | 1 | `out/renderer/assets/cytoscape.esm-BkOOBMON.js` |
| `function(e){return o(e)*.525` | 1 | `out/renderer/assets/cytoscape.esm-BkOOBMON.js` |
| `function(e){return 1` | 1 | `out/renderer/assets/cytoscape.esm-BkOOBMON.js` |
| `function(e){return e.pstyle(\`width\`).pfValue*e.pstyle(\`arrow-scale\`).value` | 1 | `out/renderer/assets/cytoscape.esm-BkOOBMON.js` |
| `function(e){return .95*e.pstyle(\`width\`).pfValue*e.pstyle(\`arrow-scale\`).value` | 1 | `out/renderer/assets/cytoscape.esm-BkOOBMON.js` |
| `\`overlay-padding\`,radius:\`overlay-corner-radius\`` | 1 | `out/renderer/assets/cytoscape.esm-BkOOBMON.js` |
| `\`underlay-padding\`,radius:\`underlay-corner-radius\`` | 1 | `out/renderer/assets/cytoscape.esm-BkOOBMON.js` |
| `D` | 1 | `out/renderer/assets/dagre-KV5264BT-CZtH888e.js` |
| `0,shape:\`labelRect\`,style:\`\`,width:10,height:10` | 1 | `out/renderer/assets/dagre-KV5264BT-CZtH888e.js` |
| `0,shape:\`labelRect\`,label:\`\`,style:\`\`,width:10,height:10` | 1 | `out/renderer/assets/dagre-KV5264BT-CZtH888e.js` |
| `C,cellPadding:null,cellSpacing:null,char:null,charOff:null,classId:null,clear:null,code:null,codeBase:null,codeType:null,color:null,compact:x,declare:x,event:null,face:null,frame:null,frameBorder:null,hSpace:C,leftMargin:C,link:null,longDesc:null,lowSrc:null,marginHeight:C,marginWidth:C,noResize:x,noHref:x,noShade:x,noWrap:x,object:null,profile:null,prompt:null,rev:null,rightMargin:C,rules:null,scheme:null,scrolling:S,standby:null,summary:null,text:null,topMargin:C,valueType:null,version:null,vAlign:null,vLink:null,vSpace:C,allowTransparency:null,autoCorrect:null,autoSave:null,disablePictureInPicture:x,disableRemotePlayback:x,prefix:null,property:null,results:C,security:null,unselectable:null` | 1 | `out/renderer/assets/diffs.worker-CAavpt0L.js` |
| `0,gap:0,indexAttribute:\`data-index\`,initialMeasurementsCache:[],lanes:1,isScrollingResetDelay:150,enabled:!0,isRtl:!1,useScrollendEvent:!1,useAnimationFrameWithResizeObserver:!1,...e` | 1 | `out/renderer/assets/esm-kDyo5ZDJ.js` |
| `t+n` | 1 | `out/renderer/assets/esm-kDyo5ZDJ.js` |
| `t+n,s=e?e.lane:i%this.options.lanes,this.options.lanes>1&&this.laneAssignments.set(i,s)` | 1 | `out/renderer/assets/esm-kDyo5ZDJ.js` |
| `i.flowchart?.padding||8,cssStyles:e.styles,cssCompiledStyles:this.getCompiledStyles([\`default\`,\`node\`,...e.classes]),cssClasses:\`default \`+e.classes.join(\` \`),dir:e.dir,domId:e.domId,look:a,link:e.link,linkTarget:e.linkTarget,tooltip:this.getTooltip(e.id),icon:e.icon,pos:e.pos,img:e.img,assetWidth:e.assetWidth,assetHeight:e.assetHeight,constraint:e.constraint` | 1 | `out/renderer/assets/flowDiagram-DWJPFMVM-C9VHdESC.js` |
| `8,cssCompiledStyles:this.getCompiledStyles(a.classes),cssClasses:a.classes.join(\` \`),shape:\`rect\`,dir:a.dir,isGroup:!0,look:e.look` | 1 | `out/renderer/assets/flowDiagram-DWJPFMVM-C9VHdESC.js` |
| `t*n+r` | 1 | `out/renderer/assets/ganttDiagram-T4ZO3ILL-De6RsQ74.js` |
| `5,stroke:a.lineColor,strokeWidth:2` | 1 | `out/renderer/assets/ishikawaDiagram-UXIWVN3A-CywP6nji.js` |
| `5,stroke:o.lineColor,strokeWidth:2` | 1 | `out/renderer/assets/ishikawaDiagram-UXIWVN3A-CywP6nji.js` |
| `t.boxTextMargin??5` | 1 | `out/renderer/assets/journeyDiagram-VCZTEJTY-BHDOCSvS.js` |
| `l,isGroup:!1` | 1 | `out/renderer/assets/kanban-definition-6JOO6SKY-D2lSIE-r.js` |
| `\`+k(this.italic)+\`` | 1 | `out/renderer/assets/katex-Ba_XwKQ9.js` |
| `.25,postgap:.25` | 1 | `out/renderer/assets/katex-Ba_XwKQ9.js` |
| `g,postgap:0` | 1 | `out/renderer/assets/katex-Ba_XwKQ9.js` |
| `0,postgap:1` | 1 | `out/renderer/assets/katex-Ba_XwKQ9.js` |
| `0,postgap:0` | 1 | `out/renderer/assets/katex-Ba_XwKQ9.js` |
| `w()` | 1 | `out/renderer/assets/media-preview-GPGA9dEi.js` |
| `w(),messageCount:C().int().min(0).max(201),resourceMessages:E(D({messageId:x().min(1).max(256),count:C().int().min(1).max(1e3)` | 1 | `out/renderer/assets/media-preview-GPGA9dEi.js` |
| `u,isRoot:c` | 1 | `out/renderer/assets/mindmap-definition-QFDTVHPH-Cfhzvmbm.js` |
| `e.padding,cssClasses:a,cssStyles:[],look:r.look,icon:e.icon,x:e.x,y:e.y,level:e.level,nodeId:e.nodeId,type:e.type,section:e.section` | 1 | `out/renderer/assets/mindmap-definition-QFDTVHPH-Cfhzvmbm.js` |
| `s,mustSmooth:!0,areContours:!0` | 1 | `out/renderer/assets/pdf-viewer-DkErNiY0.js` |
| `i,mustSmooth:!0,areContours:!0` | 1 | `out/renderer/assets/pdf-viewer-DkErNiY0.js` |
| `i,mustSmooth:a,areContours:o` | 1 | `out/renderer/assets/pdf-viewer-DkErNiY0.js` |
| `e._INNER_MARGIN,mustSmooth:n,areContours:r` | 1 | `out/renderer/assets/pdf-viewer-DkErNiY0.js` |
| `0,mustSmooth:!1,areContours:t` | 1 | `out/renderer/assets/pdf-viewer-DkErNiY0.js` |
| `e._INNER_MARGIN,mustSmooth:!1,areContours:!1` | 1 | `out/renderer/assets/pdf-viewer-DkErNiY0.js` |
| `8,sticky:\`partial\`,hideWhenDetached:!0,updatePositionStrategy:\`always\`,className:d?\`w-80 max-w-[calc(100vw-1rem)] gap-0 border-popover-border p-1\`:\`w-auto max-w-[calc(100vw-1rem)] gap-0 border-popover-border p-1\`,onEscapeKeyDown:e=>{if(e.preventDefault(),d){if(s({compositionActive:y.current,isComposing:e.isComposing` | 1 | `out/renderer/assets/pptx-preview-viewer-bQuHTBQ3.js` |
| `f=0` | 1 | `out/renderer/assets/pptxElementReference-BpYv9E0_.js` |
| `u=0` | 1 | `out/renderer/assets/pptxElementReference-BpYv9E0_.js` |
| `-m+\`px \`+-h+\`px \`+-g+\`px \`+-_+\`px\`,threshold:C(0,S(1,c))||1` | 1 | `out/renderer/assets/pptxElementReference-BpYv9E0_.js` |
| `Math.max(0,r-n+t[2]-t[0])` | 1 | `out/renderer/assets/pptxElementReference-BpYv9E0_.js` |
| `${i` | 1 | `out/renderer/assets/pptxElementReference-BpYv9E0_.js` |
| `${a` | 1 | `out/renderer/assets/pptxElementReference-BpYv9E0_.js` |
| `${o` | 1 | `out/renderer/assets/pptxElementReference-BpYv9E0_.js` |
| `0 ${r` | 1 | `out/renderer/assets/pptxElementReference-BpYv9E0_.js` |
| `s=0,avoidCollisions:c=!0,collisionBoundary:l=[],collisionPadding:u=0,sticky:f=\`partial\`,hideWhenDetached:p=!1,updatePositionStrategy:g=\`optimized\`,onPlaced:_,...v` | 1 | `out/renderer/assets/pptxElementReference-BpYv9E0_.js` |
| `te,boundary:O.filter(Ri),altBoundary:ne` | 1 | `out/renderer/assets/pptxElementReference-BpYv9E0_.js` |
| `s` | 1 | `out/renderer/assets/pptxElementReference-BpYv9E0_.js` |
| `0\`,\`margin: 0\`,\`border-width: 0\`,\`user-select: none\`,\`width:0\`,\`height:0\`,r[c]+\`:0\`,i[l]+\`:0\`,r[1-c]+\`:auto\`,i[1-l]+\`:auto\`,\`\`].join(\`!important` | 1 | `out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js` |
| `!0,borderColor:!0,borderWidth:!0,borderRadius:!0` | 1 | `out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js` |
| `1,textMargin:2` | 1 | `out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js` |
| `\`+n+\`px 0 0\`,a=bD(e)` | 1 | `out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js` |
| `2px\`:\`\`` | 1 | `out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js` |
| `\`+(n?\`10px\`:\`20px\`):\`\`` | 1 | `out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js` |
| `[0,0,0,o],align:\`right\`` | 1 | `out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js` |
| `m,barCategoryGap:h,defaultBarGap:g,axisKey:sN(r),stackId:oN(e)` | 1 | `out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js` |
| `null,gap:e.defaultBarGap||0,stacks:{` | 1 | `out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js` |
| `\`10%\`` | 1 | `out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js` |
| `o+i-d-m.bleedMargin:p.x<t?p.x-o-m.bleedMargin:o+i-p.x-m.bleedMargin,m.targetTextWidth=g,mL(m,g,!1)` | 1 | `out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js` |
| `C,rect:ae,unconstrainedWidth:ae.width,labelStyleWidth:h.style.width` | 1 | `out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js` |
| `15,silent:!1,triggerEvent:!1,tooltip:{show:!1` | 1 | `out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js` |
| `8,fontSize:12,color:Q.color.axisLabel,textMargin:[0,3]` | 1 | `out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js` |
| `!0,deduplication:null,jitter:0,jitterOverlap:!0,jitterMargin:2,splitLine:{show:!1` | 1 | `out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js` |
| `[0,0],axisLine:{show:\`auto\`` | 1 | `out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js` |
| `e,splitNumber:t,scale:n,axisLine:r,axisTick:i,axisLabel:a,name:d.text,showName:s,nameLocation:\`end\`,nameGap:l,nameTextStyle:f,triggerEvent:u` | 1 | `out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js` |
| `[0,0],splitNumber:5,axisNameGap:15,scale:!1,shape:\`polygon\`,axisLine:vl({lineStyle:{color:Q.color.neutral20` | 1 | `out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js` |
| `s,backgroundColor:h` | 1 | `out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js` |
| `3,color:Q.color.neutral00,padding:[5,7,5,7],backgroundColor:Q.color.accent60,borderColor:null,borderWidth:0,borderRadius:3` | 1 | `out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js` |
| `50,color:Q.color.accent40,throttle:40` | 1 | `out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js` |
| `null,extraCssText:\`\`,axisPointer:{type:\`line\`,axis:\`auto\`,animation:\`auto\`,animationDurationUpdate:200,animationEasingUpdate:\`exponentialOut\`,crossStyle:{color:Q.color.borderShade,width:1,type:\`dashed\`,textStyle:{` | 1 | `out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js` |
| `\`+tw(f).join(\`px \`)+\`px\`),i.join(\`` | 1 | `out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js` |
| `RD(n,\`richText\`),verticalAlign:\`top\`,align:\`left\`` | 1 | `out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js` |
| `5,itemGap:10,textStyle:{fontSize:18,fontWeight:\`bold\`,color:Q.color.primary` | 1 | `out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js` |
| `5,itemGap:8,itemWidth:25,itemHeight:14,symbolRotate:\`inherit\`,symbolKeepAspect:!0,inactiveColor:Q.color.disabled,inactiveBorderColor:Q.color.disabled,inactiveBorderWidth:\`auto\`,itemStyle:{color:\`inherit\`,opacity:\`inherit\`,borderColor:\`inherit\`,borderWidth:\`auto\`,borderCap:\`inherit\`,borderJoin:\`inherit\`,borderDashOffset:\`inherit\`,borderMiterLimit:\`inherit\`` | 1 | `out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js` |
| `[3,5,3,5],fontSize:12,fontFamily:\`sans-serif\`,color:Q.color.tertiary,borderWidth:1,borderColor:Q.color.border` | 1 | `out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js` |
| `7,selectorButtonGap:10,tooltip:{show:!1` | 1 | `out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js` |
| `5,pageButtonGap:null,pageButtonPosition:\`end\`,pageFormatter:\`{current` | 1 | `out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js` |
| `0\`,\`margin:0\`,\`border-width:0\`].join(\`` | 1 | `out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js` |
| `e?.padding,...t` | 1 | `out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js` |
| `o?.padding,...r` | 1 | `out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js` |
| `c===void 0?\`0%\`:\`${-c` | 1 | `out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js` |
| `s===void 0?void 0:\`${Math.round(s*100/(100*(m?1:n.length)+s))` | 1 | `out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js` |
| `Math.max(Number(e.margin)||0,10)` | 1 | `out/renderer/assets/pptxRendererPreviewEngine-CsTkJVsh.js` |
| `0pt` | 1 | `out/renderer/assets/previewPaneOfficeDocxContent-BdrP7BMq.js` |
| `0.5rem` | 1 | `out/renderer/assets/previewPaneOfficeDocxContent-BdrP7BMq.js` |
| `28,alignItems:\`start\`,width:\`100%\`,maxWidth:\`100%\`,boxSizing:\`border-box\`` | 1 | `out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js` |
| `\`0 auto\`,width:Fr,minHeight:Ir,display:\`block\`,gap:0,transition:\`box-shadow 0.2s ease\`` | 1 | `out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js` |
| `0,padding:0,overflow:\`visible\`,verticalAlign:\`baseline\`,position:\`relative\`` | 1 | `out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js` |
| `0,margin:0,resize:\`none\`,overflow:\`clip\`,outline:\`none\`,zIndex:5` | 1 | `out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js` |
| `0,verticalAlign:\`baseline\`,minWidth:i?\`${n` | 1 | `out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js` |
| `0,borderRadius:0,display:\`grid\`,gap:0,whiteSpace:\`pre-wrap\`,wordWrap:\`break-word\`,overflowWrap:\`break-word\`,wordBreak:\`break-word\`` | 1 | `out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js` |
| `0,transform:\`translateY(-${D` | 1 | `out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js` |
| `0,...ne!==void 0&&!l?{maxHeight:\`${ne` | 1 | `out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js` |
| `tc,minHeight:pr&&_r>0?_r:void 0,backgroundColor:i??\`transparent\`,...n` | 1 | `out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js` |
| `\`8px 12px\`,borderRadius:999,backgroundColor:e.documentTheme===\`dark\`?\`rgba(2, 6, 23, 0.9)\`:\`rgba(255, 255, 255, 0.94)\`,border:\`1px solid ${e.documentTheme===\`dark\`?\`rgba(148, 163, 184, 0.28)\`:\`rgba(15, 23, 42, 0.12)\`` | 1 | `out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js` |
| `6,padding:\`12px 14px\`,borderRadius:8,border:\`1px solid ${e.documentTheme===\`dark\`?\`rgba(248, 113, 113, 0.42)\`:\`rgba(185, 28, 28, 0.26)\`` | 1 | `out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js` |
| `\`0 auto\`,contain:\`layout style\`,visibility:pr?\`hidden\`:void 0` | 1 | `out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js` |
| `0,width:v?a.pageWidthPx:\`100%\`,maxWidth:v?a.pageWidthPx:\`100%\`,boxSizing:\`border-box\`,marginTop:N,marginBottom:F,...v?{position:\`relative\`,left:-a.marginsPx.left` | 1 | `out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js` |
| `o.gapPx,alignItems:\`start\`,...c?{minHeight:G` | 1 | `out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js` |
| `o.gapPx,alignItems:\`stretch\`,position:\`relative\`,zIndex:1` | 1 | `out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js` |
| `o.gapPx,columnFill:\`balance\`,position:\`relative\`,zIndex:1` | 1 | `out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js` |
| `8,position:\`absolute\`,left:0,right:0,...b?{top:0,bottom:0,alignContent:\`end\`` | 1 | `out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js` |
| `0,fontSize:11,lineHeight:1.35,color:\`#94a3b8\`` | 1 | `out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js` |
| `\`4px 6px\`,boxSizing:\`border-box\`,borderLeft:\`1.5px solid ${a` | 1 | `out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js` |
| `0,fontSize:10,fontWeight:700,lineHeight:1.2` | 1 | `out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js` |
| `0,fontSize:9,lineHeight:1.15,color:e.documentTheme===\`dark\`?\`#94a3b8\`:\`#6b7280\`,whiteSpace:\`nowrap\`` | 1 | `out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js` |
| `\`2px 0 0\`,fontSize:9,lineHeight:1.25,fontStyle:\`italic\`,color:e.documentTheme===\`dark\`?\`#94a3b8\`:\`#6b7280\`` | 1 | `out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js` |
| `\`2px 0 0\`,fontSize:10,lineHeight:1.25` | 1 | `out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js` |
| `4,marginTop:4` | 1 | `out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js` |
| `2` | 1 | `out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js` |
| `\`4px 2px\`,backgroundColor:e.documentTheme===\`dark\`?\`rgba(148, 163, 184, 0.24)\`:\`rgba(15, 23, 42, 0.08)\`` | 1 | `out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js` |
| `\`7px 10px\`,borderRadius:6,cursor:t.disabled||a?\`default\`:\`pointer\`,display:\`flex\`,alignItems:\`center\`,justifyContent:\`space-between\`,gap:8` | 1 | `out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js` |
| `2,paddingLeft:8,borderLeft:\`1px solid ${e.documentTheme===\`dark\`?\`rgba(148, 163, 184, 0.24)\`:\`rgba(15, 23, 42, 0.12)\`` | 1 | `out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js` |
| `\`7px 10px\`,borderRadius:6,cursor:t.disabled?\`default\`:\`pointer\`,display:\`flex\`,alignItems:\`center\`,justifyContent:\`space-between\`,gap:8` | 1 | `out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js` |
| `\`7px 10px\`,borderRadius:6,cursor:\`pointer\`` | 1 | `out/renderer/assets/previewPaneOfficeLegacyDocContent-DWyLVp4D.js` |
| `0,padding:0,top:0,left:0,width:\`100%\`,height:\`100%\`` | 1 | `out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js` |
| `0,padding:0` | 1 | `out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js` |
| `2px 4px\`,\`white-space:pre-wrap\`,\`vertical-align:top\`],f=u?.fill` | 1 | `out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js` |
| `kh(e.padding),rightBorder:Nh(e.borderRight),textAlign:e.textAlign===\`right\`||e.textAlign===\`center\`?e.textAlign:\`left\`,textColor:typeof e.color==\`string\`?e.color:\`#000000\`,textDecoration:typeof e.textDecoration==\`string\`?e.textDecoration:void 0,textOverflowEllipsis:e.textOverflow===\`ellipsis\`,topBorder:Nh(e.borderTop),usesWrappedText:e.whiteSpace===\`pre-wrap\`` | 1 | `out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js` |
| `0,textAlign:e.align??n,whiteSpace:\`pre-wrap\`` | 1 | `out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js` |
| `oh,textOverflow:\`clip\`,verticalAlign:\`bottom\`,whiteSpace:\`nowrap\`` | 1 | `out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js` |
| `4,minWidth:160,padding:6` | 1 | `out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js` |
| `0,position:\`absolute\`,right:4*t,top:3*t,width:16*t,zIndex:6` | 1 | `out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js` |
| `2,minHeight:36,padding:2` | 1 | `out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js` |
| `\`7px 12px\`,transition:\`background-color 120ms ease, color 120ms ease, box-shadow 120ms ease\`,whiteSpace:\`nowrap\`` | 1 | `out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js` |
| `12,justifyContent:\`space-between\`,minHeight:48,padding:\`0 16px\`` | 1 | `out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js` |
| `0,width:32` | 1 | `out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js` |
| `8,height:\`100%\`,justifyContent:\`center\`,padding:24,textAlign:\`center\`` | 1 | `out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js` |
| `12,width:\`100%\`` | 1 | `out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js` |
| `8,justifyContent:\`center\`` | 1 | `out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js` |
| `24` | 1 | `out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js` |
| `20,width:\`100%\`` | 1 | `out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js` |
| `10,marginTop:16` | 1 | `out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js` |
| `Eh(\`2px 4px\`,O),position:\`sticky\`,top:T,textAlign:\`center\`,userSelect:\`none\`,width:C,zIndex:T===void 0?S:r` | 1 | `out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js` |
| `0,width:o` | 1 | `out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js` |
| `0,outline:\`none\`,padding:Eh(oh,O),width:\`100%\`` | 1 | `out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js` |
| `0,width:E` | 1 | `out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js` |
| `oh,verticalAlign:\`bottom\`,whiteSpace:\`nowrap\`` | 1 | `out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js` |
| `16` | 1 | `out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js` |
| `16,gridTemplateColumns:N.length>1?\`repeat(auto-fit, minmax(320px, 1fr))\`:\`minmax(320px, 1fr)\`,padding:16,width:\`100%\`` | 1 | `out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js` |
| `\`2px 4px\`,position:\`sticky\`,textAlign:\`center\`,top:0,userSelect:\`none\`,whiteSpace:\`nowrap\`,zIndex:Ss` | 1 | `out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js` |
| `2*J,height:d,justifyContent:e.textBox?.verticalAlign===\`middle\`?\`center\`:e.textBox?.verticalAlign===\`bottom\`?\`flex-end\`:\`flex-start\`,paddingBottom:(a?.bottom??4)*J,paddingLeft:(a?.left??6)*J,paddingRight:(a?.right??6)*J,paddingTop:(a?.top??4)*J,pointerEvents:\`none\`,position:\`relative\`,transform:o!==1||s!==1?\`scale(${o` | 1 | `out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js` |
| `4*J,height:t.height,justifyContent:e.textAlign===\`center\`?\`center\`:e.textAlign===\`right\`?\`flex-end\`:\`flex-start\`,left:t.left,lineHeight:1.2,overflow:\`hidden\`,pointerEvents:h?\`auto\`:\`none\`,position:\`absolute\`,top:t.top,width:t.width,zIndex:i?e.zIndex+20:e.zIndex` | 1 | `out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js` |
| `\`${t?Math.max(7,o*.5):0` | 1 | `out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js` |
| `\`0 ${6*J` | 1 | `out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js` |
| `0,writingMode:e.horizontal===!1?\`vertical-lr\`:void 0` | 1 | `out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js` |
| `0,minHeight:0,outline:\`none\`,overflow:\`hidden\`,padding:Eh(oh,J),width:\`100%\`` | 1 | `out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js` |
| `0,width:Sa` | 1 | `out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js` |
| `0,width:Ca` | 1 | `out/renderer/assets/previewPaneOfficeXlsxContent-DVV7f3jt.js` |
| `p.quadrantChart?.titlePadding||10,titleFontSize:p.quadrantChart?.titleFontSize||20,quadrantPadding:p.quadrantChart?.quadrantPadding||5,xAxisLabelPadding:p.quadrantChart?.xAxisLabelPadding||5,yAxisLabelPadding:p.quadrantChart?.yAxisLabelPadding||5,xAxisLabelFontSize:p.quadrantChart?.xAxisLabelFontSize||16,yAxisLabelFontSize:p.quadrantChart?.yAxisLabelFontSize||16,quadrantLabelFontSize:p.quadrantChart?.quadrantLabelFontSize||16,quadrantTextTopPadding:p.quadrantChart?.quadrantTextTopPadding||5,pointTextPadding:p.quadrantChart?.pointTextPadding||5,pointLabelFontSize:p.quadrantChart?.pointLabelFontSize||12,pointRadius:p.quadrantChart?.pointRadius||5,xAxisPosition:p.quadrantChart?.xAxisPosition||\`top\`,yAxisPosition:p.quadrantChart?.yAxisPosition||\`left\`,quadrantInternalBorderStrokeWidth:p.quadrantChart?.quadrantInternalBorderStrokeWidth||1,quadrantExternalBorderStrokeWidth:p.quadrantChart?.quadrantExternalBorderStrokeWidth||2` | 1 | `out/renderer/assets/quadrantDiagram-34T5L4WZ-DoA5MvJM.js` |
| `this.config.yAxisLabelPadding+c+d+this.config.quadrantPadding,y:u+s-(p?o/2:0),fontSize:this.config.yAxisLabelFontSize,verticalPos:p?\`center\`:\`left\`,horizontalPos:\`top\`,rotation:-90` | 1 | `out/renderer/assets/quadrantDiagram-34T5L4WZ-DoA5MvJM.js` |
| `this.config.yAxisLabelPadding+c+d+this.config.quadrantPadding,y:u+o-(p?o/2:0),fontSize:this.config.yAxisLabelFontSize,verticalPos:p?\`center\`:\`left\`,horizontalPos:\`top\`,rotation:-90` | 1 | `out/renderer/assets/quadrantDiagram-34T5L4WZ-DoA5MvJM.js` |
| `t.dashOffset,r=t.dashGap<0?t.hachureGap<0?4*t.strokeWidth:t.hachureGap:t.dashGap,i=[]` | 1 | `out/renderer/assets/rough.esm-DAnD2UBO.js` |
| `n+i` | 1 | `out/renderer/assets/rough.esm-DAnD2UBO.js` |
| `-1,dashOffset:-1,dashGap:-1,zigzagOffset:-1,seed:0,disableMultiStroke:!1,disableMultiStrokeFill:!1,preserveVertices:!1,fillShapeRoughnessGain:.8` | 1 | `out/renderer/assets/rough.esm-DAnD2UBO.js` |
| `o,boxTextMargin:s,labelBoxHeight:c,labelBoxWidth:l,messageFontFamily:u,messageFontSize:d,messageFontWeight:f` | 1 | `out/renderer/assets/sequenceDiagram-FGHM5R23-D0k37j_S.js` |
| `0,rx:0,ry:0,tspan:!0,valign:void 0` | 1 | `out/renderer/assets/sequenceDiagram-FGHM5R23-D0k37j_S.js` |
| `inline))) or ((-moz-orient:inline) and (not (color:rgb(from red r g b)))){*,:before,:after,::backdrop{--tw-border-spacing-x:0` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `.6em` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `1.5em` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `1.55556em` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `.444444em` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `1.42857em` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `calc(var(--spacing) * -10)` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `134px` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `calc(var(--spacing) * -7)` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `calc(var(--v4-floating-composer-dock-height,0px) + 12px)` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `calc(var(--spacing) * 13)` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `26px` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `calc(var(--spacing) * 3000)` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `calc(var(--spacing) * 3001)` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `clamp(64px,4vw,72px)` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `var(--v4-message-inline-padding,8px)` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `var(--v4-message-inline-padding,16px)` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `calc(var(--spacing) * .75)` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `18px` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `clamp(32px,4vw,72px)` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `calc(var(--spacing) * 4.5)!important` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `calc(var(--spacing) * 28)` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `38px` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `calc(env(safe-area-inset-bottom) + 12px)` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `calc(var(--spacing) * 38)` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `calc(var(--spacing) * 44)` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `calc(var(--spacing) * 48)` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `calc(var(--spacing) * 58)` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `calc(var(--spacing) * 66)` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `39px` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `46px` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `calc(var(--workspace-file-tree-depth) * .75rem + .5rem)` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `calc(calc(var(--spacing) * 1.25))` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `calc(var(--spacing) * 18)` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `has(>[data-slot=button-group]){gap:calc(var(--spacing) * 2)` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `calc(var(--spacing) * 7.5)` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `calc(var(--spacing) * 6.5)` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `var(--v4-message-inline-padding,24px)` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `where(:root:not(.platform-mac-desktop,.platform-windows-desktop,.platform-linux-desktop) *){gap:calc(var(--spacing) * 1)` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `where(:root:not(.platform-mac-desktop,.platform-windows-desktop,.platform-linux-desktop) *){gap:calc(var(--spacing) * 2)` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `.277778em` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `-.555556em` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `-6px -6px 0 0` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `0 6px 0 12px` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `-1.5px 0 0 -1.5px` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `22px 26px` | 1 | `out/renderer/assets/styles-BBAJDbtu.css` |
| `0,margin:-1,overflow:\`hidden\`,clip:\`rect(0, 0, 0, 0)\`,whiteSpace:\`nowrap\`,wordWrap:\`normal\`` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `0,transform:\`translateX(-100%)\`` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `d,collisionBoundary:f,collisionPadding:p,sticky:m,hideWhenDetached:h,avoidCollisions:g,..._` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `d,collisionBoundary:f,collisionPadding:p,sticky:m,hideWhenDetached:h,avoidCollisions:g` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `i=p_,...a` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `i,style:{boxSizing:\`border-box\`,...a.style,"--radix-select-content-transform-origin":\`var(--radix-popper-transform-origin)\`,"--radix-select-content-available-width":\`var(--radix-popper-available-width)\`,"--radix-select-content-available-height":\`var(--radix-popper-available-height)\`,"--radix-select-trigger-width":\`var(--radix-popper-anchor-width)\`,"--radix-select-trigger-height":\`var(--radix-popper-anchor-height)\`` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `max(0px, calc(var(--diffs-gap-block,var(--diffs-gap-fallback)) - var(--diffs-scrollbar-gutter)))` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `0 1ch` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `2ch` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `.25rem` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `.5rem` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `calc(1ch - 1lh)` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `var(--diffs-gap-block,var(--diffs-gap-fallback)) var(--diffs-gap-inline,var(--diffs-gap-fallback))` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `a,lineHeight:o` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `s,hunkLineCount:c,lineHeight:l` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `s,hunkSeparatorHeight:c` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `l,hunkLineCount:u,hunkSeparatorHeight:d,lineHeight:f` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `u,className:d,triggerClassName:f,triggerRef:p` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `u,className:Z(n?\`max-w-72 flex-col items-start gap-1.5 px-3 py-2 text-left\`:\`max-w-[min(28rem,calc(100vw-1rem))] items-center gap-2 px-2.5 py-1 text-left has-data-[slot=kbd]:pr-1\`,d),children:[n?(0,$.jsxs)(\`div\`,{className:\`flex w-full items-start justify-between gap-3\`,children:[(0,$.jsx)(\`span\`,{className:\`text-ui-sm font-medium leading-4 text-tooltip-foreground\`,children:t` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `0\`,HLe=\`allow-top-navigation-by-user-activation allow-popups\`,ULe=\`The "iframe" tag is not supported by your browser.\`,WLe=[\`foreignobject\`],GLe=[\`dominant-baseline\`]` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `i=32,viewportHeight:a,viewportWidth:o` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `aw,paddingTop:aw,paddingRight:aw,paddingBottom:aw,paddingLeft:aw,paddingBlock:aw,paddingBlockStart:aw,paddingBlockEnd:aw,paddingInline:aw,paddingInlineStart:aw,paddingInlineEnd:aw,margin:aw,marginTop:aw,marginRight:aw,marginBottom:aw,marginLeft:aw,marginBlock:aw,marginBlockStart:aw,marginBlockEnd:aw,marginInline:aw,marginInlineStart:aw,marginInlineEnd:aw,fontSize:aw,backgroundPositionX:aw,backgroundPositionY:aw,rotate:rw,rotateX:rw,rotateY:rw,rotateZ:rw,scale:$C,scaleX:$C,scaleY:$C,scaleZ:$C,skew:rw,skewX:rw,skewY:rw,distance:aw,translateX:aw,translateY:aw,translateZ:aw,x:aw,y:aw,z:aw,perspective:aw,transformPerspective:aw,opacity:QC,originX:gqe,originY:gqe,originZ:aw,zIndex:pXe,fillOpacity:QC,strokeOpacity:QC,numOctaves:pXe` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `n,amount:r=\`some\`,once:i` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `n,threshold:typeof r==\`number\`?r:S0e[r]` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `\`0\`,margin:\`-1px\`,overflow:\`hidden\`,clip:\`rect(0, 0, 0, 0)\`,whiteSpace:\`nowrap\`,borderWidth:\`0\`` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `-1,border:0,padding:0,overflow:\`hidden\`,clip:\`rect(0 0 0 0)\`,clipPath:\`inset(100%)\`,whiteSpace:\`nowrap\`` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `!1,state:{workspaceId:e.workspaceId,logEpoch:e.logEpoch,seq:t.toSeq,sessions:n` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `!0` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `!1,state:{...e,seq:t.toSeq,sessions:n` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `i,laneGap:r,topPadding:a,rowHeight:n` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `r` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `S,scrollToFn:bFt,initialOffset:A` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `o,scrollToFn:bFt,initialOffset:h` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `n,color:{dark:t(e.color.dark||\`#000000ff\`),light:t(e.color.light||\`#ffffffff\`)` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `1,width:320` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `\`codeTextPadding\`,codeTextSequence:\`codeTextSequence\`,content:\`content\`,definition:\`definition\`,definitionDestination:\`definitionDestination\`,definitionDestinationLiteral:\`definitionDestinationLiteral\`,definitionDestinationLiteralMarker:\`definitionDestinationLiteralMarker\`,definitionDestinationRaw:\`definitionDestinationRaw\`,definitionDestinationString:\`definitionDestinationString\`,definitionLabel:\`definitionLabel\`,definitionLabelMarker:\`definitionLabelMarker\`,definitionLabelString:\`definitionLabelString\`,definitionMarker:\`definitionMarker\`,definitionTitle:\`definitionTitle\`,definitionTitleMarker:\`definitionTitleMarker\`,definitionTitleString:\`definitionTitleString\`,emphasis:\`emphasis\`,emphasisSequence:\`emphasisSequence\`,emphasisText:\`emphasisText\`,escapeMarker:\`escapeMarker\`,hardBreakEscape:\`hardBreakEscape\`,hardBreakTrailing:\`hardBreakTrailing\`,htmlFlow:\`htmlFlow\`,htmlFlowData:\`htmlFlowData\`,htmlText:\`htmlText\`,htmlTextData:\`htmlTextData\`,image:\`image\`,label:\`label\`,labelText:\`labelText\`,labelLink:\`labelLink\`,labelImage:\`labelImage\`,labelMarker:\`labelMarker\`,labelImageMarker:\`labelImageMarker\`,labelEnd:\`labelEnd\`,link:\`link\`,paragraph:\`paragraph\`,reference:\`reference\`,referenceMarker:\`referenceMarker\`,referenceString:\`referenceString\`,resource:\`resource\`,resourceDestination:\`resourceDestination\`,resourceDestinationLiteral:\`resourceDestinationLiteral\`,resourceDestinationLiteralMarker:\`resourceDestinationLiteralMarker\`,resourceDestinationRaw:\`resourceDestinationRaw\`,resourceDestinationString:\`resourceDestinationString\`,resourceMarker:\`resourceMarker\`,resourceTitle:\`resourceTitle\`,resourceTitleMarker:\`resourceTitleMarker\`,resourceTitleString:\`resourceTitleString\`,setextHeading:\`setextHeading\`,setextHeadingText:\`setextHeadingText\`,setextHeadingLine:\`setextHeadingLine\`,setextHeadingLineSequence:\`setextHeadingLineSequence\`,strong:\`strong\`,strongSequence:\`strongSequence\`,strongText:\`strongText\`,thematicBreak:\`thematicBreak\`,thematicBreakSequence:\`thematicBreakSequence\`,blockQuote:\`blockQuote\`,blockQuotePrefix:\`blockQuotePrefix\`,blockQuoteMarker:\`blockQuoteMarker\`,blockQuotePrefixWhitespace:\`blockQuotePrefixWhitespace\`,listOrdered:\`listOrdered\`,listUnordered:\`listUnordered\`,listItemIndent:\`listItemIndent\`,listItemMarker:\`listItemMarker\`,listItemPrefix:\`listItemPrefix\`,listItemPrefixWhitespace:\`listItemPrefixWhitespace\`,listItemValue:\`listItemValue\`,chunkDocument:\`chunkDocument\`,chunkContent:\`chunkContent\`,chunkFlow:\`chunkFlow\`,chunkText:\`chunkText\`,chunkString:\`chunkString\`` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `void 0,arrival:-1/0,pendingSchedules:new Map,incremental:!1` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `12,triggerClassName:\`shrink\`,children:_` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `12,"data-status-capsule-content":e,className:Z(\`composer-status-popover w-80 max-w-[calc(100vw-1.5rem)] max-h-[min(60dvh,var(--radix-popover-content-available-height))] overflow-y-auto rounded-xl p-2\`,(e===\`git\`||e===\`activity\`)&&\`gap-0\`),children:i` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `12,className:\`data-open:animate-none data-closed:animate-none w-72 max-w-[calc(100vw-1.5rem)] max-h-[min(60dvh,var(--radix-popover-content-available-height))] overflow-y-auto gap-0 rounded-lg p-2\`,children:n` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `12,"data-testid":jUe,"aria-label":a.formatMessage({id:\`chat.workspaceHookPending.label\`` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `12,"data-testid":IUe,"aria-label":i.formatMessage({id:\`chat.workspaceMcpPending.label\`` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `0px !important` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `8,className:e.category===\`mode\`?\`w-64\`:void 0` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `12,className:\`z-[61] w-max min-w-0 max-w-(--radix-popover-content-available-width) max-h-(--radix-popover-content-available-height) gap-0 rounded-lg bg-menu p-1 text-foreground [app-region:no-drag]\`,children:x` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `ge?8:void 0,className:ge?\`max-w-[min(28rem,var(--radix-tooltip-content-available-width))] bg-background py-0.5 pr-0.5 pl-2\`:void 0,children:ke` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `e?12:void 0,align:L,side:I,onCloseAutoFocus:e=>{F&&(e.preventDefault(),$z({isCoarseTouchDevice:Qz()` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `8,onCloseAutoFocus:e=>{u&&(e.preventDefault(),$z({isCoarseTouchDevice:Qz()` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `16,onOpenAutoFocus:e=>e.preventDefault(),onCloseAutoFocus:e=>e.preventDefault(),onEscapeKeyDown:e=>e.preventDefault(),onFocusOutside:e=>e.preventDefault(),onPointerDownOutside:n=>{let r=n.detail.originalEvent.button===0` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `6,left:uG(t,E),top:D,width:168` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `8,"data-testid":\`workflow-save-popover\`,onClick:e=>e.stopPropagation(),onKeyDown:e=>{(e.key===\`Enter\`||e.key===\` \`)&&e.stopPropagation()` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `-5` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `16,sticky:\`always\`,onOpenAutoFocus:e=>e.preventDefault(),style:{maxHeight:\`min(20rem, var(--radix-popover-content-available-height))\`` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `te` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `0px] platform-windows-desktop:[--v4-message-inline-padding:0px] platform-linux-desktop:[--v4-message-inline-padding:0px]\`,w&&\`mb-[calc(var(--v4-floating-composer-dock-height,0px)+12px)] pb-4\`,ve.size>=2&&\`@min-[800px]/conversation:[--markdown-table-layout-left-inset:48px]\`),children:(0,$.jsxs)(\`div\`,{className:Z(xe?\`flex min-h-full flex-col items-center px-2 before:block before:min-h-[52px] before:w-full before:shrink before:basis-[29dvh] before:content-[''] after:block after:min-h-4 after:w-full after:flex-1 after:content-['']\`:be?\`flex min-h-full flex-col items-center justify-center gap-4 px-2\`:\`flex min-h-full flex-col\`,!be&&!w&&\`v4-conversation-inset\`,!L&&ve.size>=2&&\`@min-[800px]/conversation:mx-6 @min-[800px]/conversation:[--conversation-inset:48px]\`),style:{overflowAnchor:\`none\`` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `16,"data-testid":\`conversation-share-request-id-content\`,className:\`w-80 max-w-[calc(100vw-1rem)] gap-2 p-3\`,children:[(0,$.jsx)(Ls,{className:\`text-ui-base font-medium\`,children:k` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `12,"data-testid":\`conversation-share-success-warning-popover\`,className:\`w-96 max-w-[calc(100vw-1.5rem)] gap-2 p-3\`,children:[(0,$.jsx)(Ls,{className:\`text-ui-base font-medium\`,children:f.formatMessage({id:\`conversationShare.warning.popoverTitle\`` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `12,"data-testid":\`conversation-share-selection-preflight-popover\`,className:\`w-96 max-w-[calc(100vw-1.5rem)] gap-2 p-3\`,children:[(0,$.jsx)(Ls,{className:\`text-ui-base font-medium\`,children:u` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `8,"data-testid":\`conversation-share-popover\`,"data-conversation-share-keep-open":\`settings\`,"aria-label":s.formatMessage({id:\`conversationShare.trigger\`` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `8,className:\`flex w-[160px] min-w-[160px] flex-col gap-0.5 border-0 px-1 py-1.5\`,children:[e.sessionId&&t?(0,$.jsxs)(RS,{className:\`min-h-9 gap-1 rounded-md p-2 text-ui-base leading-5 tracking-[-0.18px]\`,onSelect:()=>t(e),children:[(0,$.jsx)(\`span\`,{className:\`flex size-5 shrink-0 items-center justify-center\`,children:(0,$.jsx)(JTn,{className:\`size-4\`,"aria-hidden":\`true\`` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `8,className:FRn,children:[(0,$.jsx)(z_,{value:\`minute\`,className:J6,"data-testid":EC(TC,\`minute\`),children:n.formatMessage({id:\`automations.customRepeat.unit.minute\`` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `8,className:FRn,children:[(0,$.jsx)(z_,{value:\`date\`,className:J6,children:n.formatMessage({id:\`automations.customRepeat.byDate\`` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `[t.paddingTop,t.paddingRight,t.paddingBottom,t.paddingLeft].join(\` \`),opacity:t.opacity` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `r(\`padding\`),opacity:r(\`opacity\`)` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `\`12px 18px 14px\`,pointerEvents:\`none\`,position:\`fixed\`,top:\`0\`,width:\`min(320px, calc(100vw - 16px))\`,zIndex:\`2147483647\`` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `\`16px\`,display:\`grid\`,gridTemplateColumns:\`auto minmax(0, 1fr)\`,minWidth:\`0\`` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `\`16px\`,display:\`grid\`,gridTemplateColumns:\`minmax(0, 1fr) auto\`,minWidth:\`0\`` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `12,className:\`w-80 max-w-[calc(100vw-24px)] gap-4 p-4\`,"data-testid":\`browser-permission-popover\`,children:[(0,$.jsx)(\`div\`,{className:\`min-w-0 flex-1 text-ui-lg font-medium break-words\`,"data-testid":\`browser-permission-origin\`,children:e` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `\`padding\`,opacity:\`opacity\`` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `12,onOpenAutoFocus:e=>e.preventDefault(),onCloseAutoFocus:e=>e.preventDefault(),className:\`w-80 max-w-[calc(100vw-1.5rem)] max-h-[min(28rem,calc(100vh-2rem))] overflow-y-auto p-3 text-ui-sm leading-relaxed\`,children:(0,$.jsx)(\`div\`,{className:\`space-y-2\`,children:a.split(\`

\`).map((e,t)=>e.startsWith(\`- \`)?(0,$.jsx)(\`ul\`,{className:\`list-disc space-y-1 pl-4\`,children:e.split(\`
\`).map((e,t)=>(0,$.jsx)(\`li\`,{children:Q9n(e.slice(2))` | 1 | `out/renderer/assets/styles-CcuRr74i.js` |
| `0,rx:0,ry:0` | 1 | `out/renderer/assets/timeline-definition-GMOUNBTQ-CA9rhmVR.js` |
| `20,maxHeight:C` | 1 | `out/renderer/assets/timeline-definition-GMOUNBTQ-CA9rhmVR.js` |
| `20,maxHeight:o` | 1 | `out/renderer/assets/timeline-definition-GMOUNBTQ-CA9rhmVR.js` |
| `K,maxHeight:g` | 1 | `out/renderer/assets/timeline-definition-GMOUNBTQ-CA9rhmVR.js` |
| `K,maxHeight:50` | 1 | `out/renderer/assets/timeline-definition-GMOUNBTQ-CA9rhmVR.js` |
| `K,maxHeight:o` | 1 | `out/renderer/assets/timeline-definition-GMOUNBTQ-CA9rhmVR.js` |
| `K,maxHeight:0` | 1 | `out/renderer/assets/timeline-definition-GMOUNBTQ-CA9rhmVR.js` |
| `l=15,scaleToFit:u=!1,symmetricalTextCentre:d=!1,distinct:f,round:p=2` | 1 | `out/renderer/assets/vennDiagram-DHZGUBPP-CPLMQ9rG.js` |
| `c?.padding??15` | 1 | `out/renderer/assets/vennDiagram-DHZGUBPP-CPLMQ9rG.js` |
| `8,hachureAngle:-41+r*60,stroke:d,strokeWidth:parseFloat(String(p))` | 1 | `out/renderer/assets/vennDiagram-DHZGUBPP-CPLMQ9rG.js` |
| `6,hachureAngle:60,stroke:\`none\`` | 1 | `out/renderer/assets/vennDiagram-DHZGUBPP-CPLMQ9rG.js` |
| `e?.padding??48,nodeRadius:e?.nodeRadius??6,nodeLabelOffset:e?.nodeLabelOffset??8,axisFontSize:e?.axisFontSize??12,labelFontSize:e?.labelFontSize??10,showGrid:e?.showGrid??!1,useMaxWidth:e?.useMaxWidth??!0` | 1 | `out/renderer/assets/wardleyDiagram-NUSXRM2D-BTnYi2y6.js` |
| `0)-(this.showTick?this.axisConfig.tickLength:0)-(this.showAxisLine?this.axisConfig.axisLineWidth:0),y:this.getScaleValue(e),fill:this.axisThemeConfig.labelColor,fontSize:this.axisConfig.labelFontSize,rotation:0,verticalPos:\`middle\`,horizontalPos:\`right\`` | 1 | `out/renderer/assets/xychartDiagram-5P7HB3ND-DjTqsQ9n.js` |

## 附录 D — 主样式表核心几何声明逐条（920 条）

`styles-BBAJDbtu.css` 为单行压缩文件，`列` 为字符列；选择器过长时截断至 160 字符。

| 族 | 属性 | 值 | 选择器 | @条件 | 列 |
|---|---|---|---|---|---:|
| 圆角 | border-radius | inherit | .composer-thought-slider-fill:before |  | 805 |
| 圆角 | border-radius | 50% | .composer-thought-range::-webkit-slider-thumb |  | 2188 |
| 圆角 | border-radius | 50% | .composer-thought-range::-moz-range-thumb |  | 2379 |
| 圆角 | border-radius | inherit | .onboarding-logo-sweep |  | 2503 |
| 圆角 | border-radius | 0 | button,input,select,optgroup,textarea | @layer base | 26899 |
| 圆角 | border-radius | 0 | ::file-selector-button | @layer base | 27083 |
| 圆角 | border-radius | .3125rem | .prose :where(kbd):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 42166 |
| 圆角 | border-radius | .375rem | .prose :where(pre):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 43426 |
| 圆角 | border-radius | 0 | .prose :where(pre code):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 43800 |
| 圆角 | border-radius | .3125rem | .prose-sm :where(kbd):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 51421 |
| 圆角 | border-radius | .25rem | .prose-sm :where(pre):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 51929 |
| 圆角 | border-radius | var(--radius-lg) | .\!rounded-lg | @layer utilities | 97625 |
| 圆角 | border-radius | 0 | .\!rounded-none | @layer utilities | 97682 |
| 圆角 | border-radius | var(--radius-xl) | .\!rounded-xl | @layer utilities | 97722 |
| 圆角 | border-radius | .25rem | .rounded | @layer utilities | 97772 |
| 圆角 | border-radius | var(--radius-2xl) | .rounded-2xl | @layer utilities | 97806 |
| 圆角 | border-radius | var(--radius-2xl) | .rounded-2xl\! | @layer utilities | 97853 |
| 圆角 | border-radius | var(--radius-3xl) | .rounded-3xl | @layer utilities | 97908 |
| 圆角 | border-radius | 2px | .rounded-\[2px\] | @layer utilities | 97957 |
| 圆角 | border-radius | 3px | .rounded-\[3px\] | @layer utilities | 97992 |
| 圆角 | border-radius | 4px | .rounded-\[4px\] | @layer utilities | 98027 |
| 圆角 | border-radius | 5px | .rounded-\[5px\] | @layer utilities | 98062 |
| 圆角 | border-radius | 6px | .rounded-\[6px\] | @layer utilities | 98097 |
| 圆角 | border-radius | 7px | .rounded-\[7px\] | @layer utilities | 98132 |
| 圆角 | border-radius | 8px | .rounded-\[8px\] | @layer utilities | 98167 |
| 圆角 | border-radius | 9px | .rounded-\[9px\] | @layer utilities | 98202 |
| 圆角 | border-radius | 10px | .rounded-\[10px\] | @layer utilities | 98238 |
| 圆角 | border-radius | 16px | .rounded-\[16px\] | @layer utilities | 98275 |
| 圆角 | border-radius | calc(var(--radius-sm) - 2px) | .rounded-\[calc\(var\(--radius-sm\)-2px\)\] | @layer utilities | 98338 |
| 圆角 | border-radius | inherit | .rounded-\[inherit\] | @layer utilities | 98402 |
| 圆角 | border-radius | var(--workspace-panel-radius) | .rounded-\[var\(--workspace-panel-radius\)\] | @layer utilities | 98469 |
| 圆角 | border-radius | 3.40282e38px | .rounded-full | @layer utilities | 98527 |
| 圆角 | border-radius | var(--radius-lg) | .rounded-lg | @layer utilities | 98566 |
| 圆角 | border-radius | var(--radius-md) | .rounded-md | @layer utilities | 98609 |
| 圆角 | border-radius | 0 | .rounded-none | @layer utilities | 98654 |
| 圆角 | border-radius | var(--radius-sm) | .rounded-sm | @layer utilities | 98682 |
| 圆角 | border-radius | var(--radius-xl) | .rounded-xl | @layer utilities | 98725 |
| 圆角 | border-radius | var(--radius-xs) | .rounded-xs | @layer utilities | 98768 |
| 圆角 | border-top-left-radius | var(--radius-2xl) | .rounded-t-2xl | @layer utilities | 98814 |
| 圆角 | border-top-right-radius | var(--radius-2xl) | .rounded-t-2xl | @layer utilities | 98855 |
| 圆角 | border-top-left-radius | var(--workspace-panel-radius) | .rounded-t-\[var\(--workspace-panel-radius\)\] | @layer utilities | 98944 |
| 圆角 | border-top-right-radius | var(--workspace-panel-radius) | .rounded-t-\[var\(--workspace-panel-radius\)\] | @layer utilities | 98997 |
| 圆角 | border-top-left-radius | var(--radius-md) | .rounded-t-md | @layer utilities | 99065 |
| 圆角 | border-top-right-radius | var(--radius-md) | .rounded-t-md | @layer utilities | 99105 |
| 圆角 | border-top-left-radius | var(--radius-xl) | .rounded-t-xl | @layer utilities | 99160 |
| 圆角 | border-top-right-radius | var(--radius-xl) | .rounded-t-xl | @layer utilities | 99200 |
| 圆角 | border-top-left-radius | var(--radius-md) | .rounded-l-md | @layer utilities | 99255 |
| 圆角 | border-bottom-left-radius | var(--radius-md) | .rounded-l-md | @layer utilities | 99295 |
| 圆角 | border-top-left-radius | 0 | .rounded-l-none | @layer utilities | 99354 |
| 圆角 | border-bottom-left-radius | 0 | .rounded-l-none | @layer utilities | 99379 |
| 圆角 | border-top-left-radius | var(--radius-xl) | .rounded-l-xl | @layer utilities | 99421 |
| 圆角 | border-bottom-left-radius | var(--radius-xl) | .rounded-l-xl | @layer utilities | 99461 |
| 圆角 | border-top-left-radius | var(--radius-2xl) | .rounded-tl-2xl | @layer utilities | 99520 |
| 圆角 | border-top-right-radius | 7px | .rounded-r-\[7px\] | @layer utilities | 99580 |
| 圆角 | border-bottom-right-radius | 7px | .rounded-r-\[7px\] | @layer utilities | 99608 |
| 圆角 | border-top-right-radius | 3.40282e38px | .rounded-r-full | @layer utilities | 99655 |
| 圆角 | border-bottom-right-radius | 3.40282e38px | .rounded-r-full | @layer utilities | 99692 |
| 圆角 | border-top-right-radius | 0 | .rounded-r-none | @layer utilities | 99748 |
| 圆角 | border-bottom-right-radius | 0 | .rounded-r-none | @layer utilities | 99774 |
| 圆角 | border-top-right-radius | var(--radius-xl) | .rounded-r-xl | @layer utilities | 99817 |
| 圆角 | border-bottom-right-radius | var(--radius-xl) | .rounded-r-xl | @layer utilities | 99858 |
| 圆角 | border-top-right-radius | var(--radius-xs) | .rounded-tr-xs | @layer utilities | 99917 |
| 圆角 | border-bottom-right-radius | var(--radius-2xl) | .rounded-b-2xl | @layer utilities | 99973 |
| 圆角 | border-bottom-left-radius | var(--radius-2xl) | .rounded-b-2xl | @layer utilities | 100018 |
| 圆角 | border-bottom-right-radius | var(--workspace-panel-radius) | .rounded-b-\[var\(--workspace-panel-radius\)\] | @layer utilities | 100109 |
| 圆角 | border-bottom-left-radius | var(--workspace-panel-radius) | .rounded-b-\[var\(--workspace-panel-radius\)\] | @layer utilities | 100166 |
| 圆角 | border-bottom-right-radius | var(--radius-md) | .rounded-b-md | @layer utilities | 100236 |
| 圆角 | border-bottom-left-radius | var(--radius-md) | .rounded-b-md | @layer utilities | 100280 |
| 圆角 | border-bottom-right-radius | var(--radius-xl) | .rounded-b-xl | @layer utilities | 100337 |
| 圆角 | border-bottom-left-radius | var(--radius-xl) | .rounded-b-xl | @layer utilities | 100381 |
| 圆角 | border-bottom-left-radius | var(--radius-2xl) | .rounded-bl-2xl | @layer utilities | 100440 |
| 圆角 | border-bottom-left-radius | var(--radius-sm) | .rounded-bl-sm | @layer utilities | 100499 |
| 圆角 | border-radius | var(--radius-lg) | .group-\[\.is-user\]\:rounded-lg:is(:where(.group).is-user *) | @layer utilities | 220752 |
| 圆角 | border-radius | var(--radius-2xl) | .before\:rounded-2xl:before | @layer utilities | 225378 |
| 圆角 | border-radius | inherit | .before\:rounded-\[inherit\]:before | @layer utilities | 225472 |
| 圆角 | border-radius | 3.40282e38px | .after\:rounded-full:after | @layer utilities | 232076 |
| 圆角 | border-radius | var(--radius-lg) | .after\:rounded-lg:after | @layer utilities | 232154 |
| 圆角 | border-radius | 0 | .after\:rounded-none:after | @layer utilities | 232238 |
| 圆角 | border-radius | var(--radius-xl) | .after\:rounded-xl:after | @layer utilities | 232305 |
| 圆角 | border-radius | var(--radius-md) | :is(.has-data-\[align\=block-end\]\:rounded-md:has([data-align=block-end]),.has-data-\[align\=block-start\]\:rounded-md:has([data-align=block-start])) | @layer utilities | 261923 |
| 圆角 | border-radius | var(--radius-md) | .has-\[textarea\]\:rounded-md:has(:is(textarea)) | @layer utilities | 264717 |
| 圆角 | border-radius | calc(var(--radius-sm) - 2px) | :is(.\*\*\:data-\[slot\=kbd\]\:rounded-\[calc\(var\(--radius-sm\)-2px\)\] *)[data-slot=kbd] | @layer utilities | 279708 |
| 圆角 | border-radius | var(--radius-sm) | :is(.\*\*\:data-\[slot\=kbd\]\:rounded-sm *)[data-slot=kbd] | @layer utilities | 279811 |
| 圆角 | border-radius | 0 | .data-\[variant\=line\]\:rounded-none[data-variant=line] | @layer utilities | 286608 |
| 圆角 | border-radius | 3.40282e38px | .max-md\:rounded-full | @layer utilities | 295291 |
| 圆角 | border-radius | 0 | .max-md\:rounded-none | @layer utilities | 295340 |
| 圆角 | border-radius | var(--radius-xl) | .md\:rounded-xl | @layer utilities | 304045 |
| 圆角 | border-radius | 0 | .platform-linux-window-maximized\:rounded-none:where(.platform-linux-desktop.window-maximized,.platform-linux-desktop.window-maximized *) | @layer utilities | 341741 |
| 圆角 | border-radius | 3.40282e38px | .\[\&_\[data-slot\=dialog-close\]\]\:rounded-full [data-slot=dialog-close] | @layer utilities | 352349 |
| 圆角 | border-top-left-radius | var(--radius-xl) | :is(.\*\:\[img\:first-child\]\:rounded-t-xl>*):is(img:first-child) | @layer utilities | 361811 |
| 圆角 | border-top-right-radius | var(--radius-xl) | :is(.\*\:\[img\:first-child\]\:rounded-t-xl>*):is(img:first-child) | @layer utilities | 361851 |
| 圆角 | border-bottom-right-radius | var(--radius-xl) | :is(.\*\:\[img\:last-child\]\:rounded-b-xl>*):is(img:last-child) | @layer utilities | 361957 |
| 圆角 | border-bottom-left-radius | var(--radius-xl) | :is(.\*\:\[img\:last-child\]\:rounded-b-xl>*):is(img:last-child) | @layer utilities | 362001 |
| 圆角 | border-top-left-radius | 0 | .\[\&\>\*\:not\(\:first-child\)\]\:rounded-t-none>:not(:first-child) | @layer utilities | 364247 |
| 圆角 | border-top-right-radius | 0 | .\[\&\>\*\:not\(\:first-child\)\]\:rounded-t-none>:not(:first-child) | @layer utilities | 364272 |
| 圆角 | border-top-left-radius | var(--radius-md) | .\[\&\>\*\:not\(\:first-child\)\]\:rounded-l-md>:not(:first-child) | @layer utilities | 364365 |
| 圆角 | border-bottom-left-radius | var(--radius-md) | .\[\&\>\*\:not\(\:first-child\)\]\:rounded-l-md>:not(:first-child) | @layer utilities | 364405 |
| 圆角 | border-top-left-radius | 0 | .\[\&\>\*\:not\(\:first-child\)\]\:rounded-l-none>:not(:first-child) | @layer utilities | 364517 |
| 圆角 | border-bottom-left-radius | 0 | .\[\&\>\*\:not\(\:first-child\)\]\:rounded-l-none>:not(:first-child) | @layer utilities | 364542 |
| 圆角 | border-top-right-radius | var(--radius-md) | .\[\&\>\*\:not\(\:last-child\)\]\:rounded-r-md>:not(:last-child) | @layer utilities | 364885 |
| 圆角 | border-bottom-right-radius | var(--radius-md) | .\[\&\>\*\:not\(\:last-child\)\]\:rounded-r-md>:not(:last-child) | @layer utilities | 364926 |
| 圆角 | border-top-right-radius | 0 | .\[\&\>\*\:not\(\:last-child\)\]\:rounded-r-none>:not(:last-child) | @layer utilities | 365037 |
| 圆角 | border-bottom-right-radius | 0 | .\[\&\>\*\:not\(\:last-child\)\]\:rounded-r-none>:not(:last-child) | @layer utilities | 365063 |
| 圆角 | border-bottom-right-radius | 0 | .\[\&\>\*\:not\(\:last-child\)\]\:rounded-b-none>:not(:last-child) | @layer utilities | 365159 |
| 圆角 | border-bottom-left-radius | 0 | .\[\&\>\*\:not\(\:last-child\)\]\:rounded-b-none>:not(:last-child) | @layer utilities | 365188 |
| 圆角 | border-top-right-radius | var(--radius-md) | .has-\[select\[aria-hidden\=true\]\:last-child\]\:\[\&\>\[data-slot\=select-trigger\]\:last-of-type\]\:rounded-r-md:has(:is(select[aria-hidden=true]:last-chi... | @layer utilities | 366948 |
| 圆角 | border-bottom-right-radius | var(--radius-md) | .has-\[select\[aria-hidden\=true\]\:last-child\]\:\[\&\>\[data-slot\=select-trigger\]\:last-of-type\]\:rounded-r-md:has(:is(select[aria-hidden=true]:last-chi... | @layer utilities | 366989 |
| 圆角 | border-top-right-radius | var(--radius-md) | .\[\&\>\[data-slot\]\:not\(\:has\(\~\[data-slot\]\)\)\]\:rounded-r-md\!>[data-slot]:not(:has(~[data-slot])) | @layer utilities | 367277 |
| 圆角 | border-bottom-right-radius | var(--radius-md) | .\[\&\>\[data-slot\]\:not\(\:has\(\~\[data-slot\]\)\)\]\:rounded-r-md\!>[data-slot]:not(:has(~[data-slot])) | @layer utilities | 367328 |
| 圆角 | border-bottom-right-radius | var(--radius-md) | .\[\&\>\[data-slot\]\:not\(\:has\(\~\[data-slot\]\)\)\]\:rounded-b-md\!>[data-slot]:not(:has(~[data-slot])) | @layer utilities | 367490 |
| 圆角 | border-bottom-left-radius | var(--radius-md) | .\[\&\>\[data-slot\]\:not\(\:has\(\~\[data-slot\]\)\)\]\:rounded-b-md\!>[data-slot]:not(:has(~[data-slot])) | @layer utilities | 367544 |
| 圆角 | border-radius | var(--radius-md) | .\[\&\>button\]\:rounded-md>button | @layer utilities | 367944 |
| 圆角 | border-radius | 3.40282e38px | .\[\&\>img\]\:rounded-full>img | @layer utilities | 369381 |
| 圆角 | border-radius | 16px | .highspeed-composer-surface |  | 410723 |
| 圆角 | border-radius | 12px | .highspeed-sidebar-share-card |  | 418654 |
| 圆角 | border-radius | inherit | .highspeed-sidebar-share-card__background |  | 418773 |
| 圆角 | border-radius | 999px | .highspeed-sidebar-share-card__view |  | 420819 |
| 圆角 | border-radius | 20px | .highspeed-share-dialog__card |  | 421777 |
| 圆角 | border-radius | 3.2px | .highspeed-share-dialog__logo |  | 422774 |
| 圆角 | border-radius | 99px | .highspeed-share-dialog__pill |  | 423360 |
| 圆角 | border-radius | 1px | .highspeed-share-dialog__chart |  | 425231 |
| 圆角 | border-radius | 1px | .highspeed-share-dialog__chart-bars |  | 425348 |
| 圆角 | border-radius | 1px | .highspeed-share-dialog__chart-marker |  | 426073 |
| 圆角 | border-radius | 8px | .highspeed-share-dialog__url,.highspeed-share-dialog__download |  | 426625 |
| 圆角 | border-radius | 50% | .zcode-reaction-burst:after |  | 465910 |
| 圆角 | border-radius | .5rem | [data-fork-highlight=true] |  | 470113 |
| 圆角 | border-radius | 9999px | .wf-rail-march:after |  | 470422 |
| 圆角 | border-radius | 9999px | .wf-rail-stream:before |  | 470818 |
| 圆角 | border-radius | 35% | .wf-more-face |  | 474191 |
| 圆角 | border-radius | .5rem | .wf-tile-hit:after |  | 474481 |
| 圆角 | border-radius | .5rem | .wf-tile:has(.wf-tile-hit:focus-visible) |  | 474826 |
| 圆角 | border-radius | var(--radius-sm) | .prompt-mention[data-mention-category=plugins]:before |  | 486447 |
| 圆角 | border-radius | 24px | [data-v4-user-input-bubble] | @supports (corner-shape:squircle) | 486694 |
| 圆角 | border-radius | 32px | [data-composer-layout] | @supports (corner-shape:squircle) | 486758 |
| 圆角 | border-top-right-radius | 12px | [data-v4-user-input-bubble] |  | 486871 |
| 圆角 | border-top-right-radius | 24px | [data-v4-user-input-bubble] | @supports (corner-shape:squircle) | 486962 |
| 阴影 | box-shadow | none | :-moz-ui-invalid | @layer base | 28317 |
| 阴影 | box-shadow | 0 0 0 1px var(--tw-prose-kbd-shadows), 0 3px 0 var(--tw-prose-kbd-shadows) | .prose :where(kbd):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 42011 |
| 阴影 | box-shadow | var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow) | .shadow-lg\/20 | @layer utilities | 173539 |
| 阴影 | box-shadow | var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow) | .shadow-sm\/20 | @layer utilities | 173830 |
| 阴影 | box-shadow | var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow) | .shadow-xl\/5 | @layer utilities | 174127 |
| 阴影 | box-shadow | var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow) | .shadow-xl\/20 | @layer utilities | 174424 |
| 阴影 | box-shadow | var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow) | .\!shadow-md | @layer utilities | 174690 |
| 阴影 | box-shadow | var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow) | .shadow | @layer utilities | 174948 |
| 阴影 | box-shadow | var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow) | .shadow-\(--shadow-composer-soft\) | @layer utilities | 175157 |
| 阴影 | box-shadow | var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow) | .shadow-2xl | @layer utilities | 175366 |
| 阴影 | box-shadow | var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow) | .shadow-\[0_1px_0_var\(--color-workflow-rule\)\] | @layer utilities | 175619 |
| 阴影 | box-shadow | var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow) | .shadow-\[0_20px_25px_-5px_rgba\(0\,0\,0\,0\.1\)\,0_8px_10px_-6px_rgba\(0\,0\,0\,0\.1\)\] | @layer utilities | 175955 |
| 阴影 | box-shadow | var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow) | .shadow-\[inset_-12px_0_12px_-12px_color-mix\(in_srgb\,black_15\%\,transparent\)\] | @layer utilities | 176242 |
| 阴影 | box-shadow | var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow) | .shadow-\[inset_12px_0_12px_-12px_color-mix\(in_srgb\,black_15\%\,transparent\)\] | @layer utilities | 176527 |
| 阴影 | box-shadow | var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow) | .shadow-lg | @layer utilities | 176783 |
| 阴影 | box-shadow | var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow) | .shadow-md | @layer utilities | 177037 |
| 阴影 | box-shadow | var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow) | .shadow-none | @layer utilities | 177206 |
| 阴影 | box-shadow | var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow) | .shadow-none\! | @layer utilities | 177387 |
| 阴影 | box-shadow | var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow) | .shadow-sm | @layer utilities | 177648 |
| 阴影 | box-shadow | var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow) | .shadow-xl | @layer utilities | 177905 |
| 阴影 | box-shadow | var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow) | .shadow-xs | @layer utilities | 178107 |
| 阴影 | box-shadow | var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow) | .\!ring-2 | @layer utilities | 178380 |
| 阴影 | box-shadow | var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow) | .ring | @layer utilities | 178649 |
| 阴影 | box-shadow | var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow) | .ring-0 | @layer utilities | 178910 |
| 阴影 | box-shadow | var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow) | .ring-1 | @layer utilities | 179171 |
| 阴影 | box-shadow | var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow) | .ring-2 | @layer utilities | 179432 |
| 阴影 | box-shadow | var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow) | .ring-4 | @layer utilities | 179693 |
| 阴影 | box-shadow | var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow) | .focus-within\:ring-2:focus-within | @layer utilities | 237761 |
| 阴影 | box-shadow | var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow) | .hover\:ring-2:hover | @layer utilities | 249014 |
| 阴影 | box-shadow | var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow) | .focus\:\!shadow-md:focus | @layer utilities | 250597 |
| 阴影 | box-shadow | var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow) | .focus-visible\:\!shadow-md:focus-visible | @layer utilities | 253798 |
| 阴影 | box-shadow | var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow) | .focus-visible\:ring-0:focus-visible | @layer utilities | 254098 |
| 阴影 | box-shadow | var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow) | .focus-visible\:ring-1:focus-visible | @layer utilities | 254388 |
| 阴影 | box-shadow | var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow) | .focus-visible\:ring-2:focus-visible | @layer utilities | 254678 |
| 阴影 | box-shadow | var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow) | .focus-visible\:ring-\[3px\]:focus-visible | @layer utilities | 254974 |
| 阴影 | box-shadow | var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow) | :where([data-slot=combobox-content]) .in-data-\[slot\=combobox-content\]\:focus-within\:ring-0:focus-within | @layer utilities | 261638 |
| 阴影 | box-shadow | var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow) | .has-\[\[data-slot\=input-group-control\]\:focus-visible\]\:ring-2:has([data-slot=input-group-control]:focus-visible) | @layer utilities | 263619 |
| 阴影 | box-shadow | var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow) | .has-\[\[data-slot\]\[aria-invalid\=true\]\]\:ring-2:has([data-slot][aria-invalid=true]) | @layer utilities | 264100 |
| 阴影 | box-shadow | var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow) | .aria-invalid\:ring-0[aria-invalid=true] | @layer utilities | 268289 |
| 阴影 | box-shadow | var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow) | .aria-invalid\:ring-2[aria-invalid=true] | @layer utilities | 268583 |
| 阴影 | box-shadow | var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow) | :is(.\*\:data-\[slot\=avatar\]\:ring-2>*)[data-slot=avatar] | @layer utilities | 279053 |
| 阴影 | box-shadow | var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow) | .data-\[state\=active\]\:shadow-none[data-state=active] | @layer utilities | 281108 |
| 阴影 | box-shadow | var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow) | .max-md\:ring-2 | @layer utilities | 296511 |
| 阴影 | box-shadow | var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow) | .data-active\:shadow-\[0_1px_2px_-1px_rgb\(0_0_0\/0\.08\)\]:where([data-state=active]),.data-active\:shadow-\[0_1px_2px_-1px_rgb\(0_0_0\/0\.08\)\]:where([dat... | @layer utilities | 335342 |
| 阴影 | box-shadow | var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow) | .data-active\:shadow-none:where([data-state=active]),.data-active\:shadow-none:where([data-active]:not([data-active=false])) | @layer utilities | 335623 |
| 阴影 | box-shadow | var(--tw-inset-shadow), var(--tw-inset-ring-shadow), var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow) | .\[\&\>img\]\:ring-1>img | @layer utilities | 369660 |
| 阴影 | box-shadow | 0 0 3px var(--color-highspeed-glow-01), 0 0 4px var(--color-highspeed-glow-04), 0 0 6.8px var(--color-highspeed-glow-15), 0 0 12px var(--color-highspeed-glow-26) | .highspeed-composer-surface:has([data-phase=stable]) |  | 411468 |
| 阴影 | box-shadow | inset 0 0 0 1px var(--highspeed-sidebar-card-outline) | .highspeed-sidebar-share-card |  | 418580 |
| 阴影 | box-shadow | none | .highspeed-share-dialog__content |  | 421211 |
| 阴影 | box-shadow | var(--highspeed-share-dialog-box-shadow) | .highspeed-share-dialog__card |  | 421670 |
| 阴影 | box-shadow | 0 0 12px var(--color-highspeed-share-dialog-marker-glow) | .highspeed-share-dialog__chart-marker |  | 425986 |
| 阴影 | box-shadow | var(--shadow-status-panel) | .composer-status-popover |  | 430266 |
| 阴影 | box-shadow | none | :focus:not(.composer-status-popover),:focus-visible:not(.composer-status-popover) |  | 430386 |
| 阴影 | box-shadow | none | :focus:not(.composer-status-popover),:focus-visible:not(.composer-status-popover) | @media (forced-colors:active) | 430603 |
| 阴影 | box-shadow | 7.7px 2.1px,2.1px 7.7px,-5.7px 5.7px,-7.7px -2.1px,-2.1px -7.7px,5.7px -5.7px | 0% | @keyframes zcode-reaction-particles | 466428 |
| 阴影 | box-shadow | 15.5px 4.1px 0 -1px,4.1px 15.5px 0 -1px,-11.3px 11.3px 0 -1px,-15.5px -4.1px 0 -1px,-4.1px -15.5px 0 -1px,11.3px -11.3px 0 -1px | to | @keyframes zcode-reaction-particles | 466545 |
| 阴影 | box-shadow | inset 0 0 0 1px color-mix(in oklab, var(--color-brand) 10%, transparent) | 0%,to | @keyframes workspace-remote-connecting-breathe | 466921 |
| 阴影 | box-shadow | inset 0 0 0 1px color-mix(in oklab, var(--color-brand) 18%, transparent) | 50% | @keyframes workspace-remote-connecting-breathe | 467083 |
| 阴影 | box-shadow | inset 0 0 0 1px color-mix(in oklab, var(--color-brand) 28%, transparent) | 0% | @keyframes task-search-result-highlight | 469379 |
| 阴影 | box-shadow | inset 0 0 0 1px color-mix(in oklab, var(--color-brand) 20%, transparent) | 45% | @keyframes task-search-result-highlight | 469541 |
| 阴影 | box-shadow | inset 0 0 0 1px #0000 | to | @keyframes task-search-result-highlight | 469651 |
| 阴影 | box-shadow | inset 0 0 0 1px #0000 | 0% | @keyframes fork-highlight-pulse | 469831 |
| 阴影 | box-shadow | inset 0 0 0 1px color-mix(in oklab, var(--color-brand) 32%, transparent) | 20% | @keyframes fork-highlight-pulse | 469942 |
| 阴影 | box-shadow | inset 0 0 0 1px #0000 | to | @keyframes fork-highlight-pulse | 470052 |
| 阴影 | box-shadow | inset 0 0 0 1px #0000 | .wf-pill |  | 472188 |
| 阴影 | box-shadow | inset 0 0 0 1px var(--wf-avatar,color-mix(in oklab, var(--color-neutral-950) 20%, transparent)) | .wf-pill-open:hover,.wf-pill-open:focus-visible |  | 472670 |
| 阴影 | box-shadow | inset 0 0 0 1px color-mix(in oklab, var(--wf-avatar,var(--color-border-hover)) 35%, transparent) | .wf-pill-open:hover,.wf-pill-open:focus-visible | @supports (color:color-mix(in lab, red, red)) | 472871 |
| 阴影 | box-shadow | none | .wf-agent-pill:hover |  | 473001 |
| 阴影 | box-shadow | 0 0 0 1.5px var(--color-background) | .wf-more-face |  | 474089 |
| 阴影 | box-shadow | 0 0 0 3px #cd890033,0 0 0 3px #0000 | .wf-lamp-running |  | 476554 |
| 阴影 | box-shadow | 0 0 0 3px color-mix(in oklab, var(--color-warning) 20%, transparent), 0 0 0 3px transparent | .wf-lamp-running | @supports (color:color-mix(in lab, red, red)) | 476664 |
| 阴影 | box-shadow | 0 0 0 3px #cd890033 | .wf-lamp-hole-waiting |  | 476790 |
| 阴影 | box-shadow | 0 0 0 3px color-mix(in oklab, var(--color-warning) 20%, transparent) | .wf-lamp-hole-waiting | @supports (color:color-mix(in lab, red, red)) | 476889 |
| 阴影 | box-shadow | 0 0 0 3px #4040401a | .wf-station-open:hover .wf-lamp[data-lamp=pending] |  | 477826 |
| 阴影 | box-shadow | 0 0 0 3px color-mix(in oklab, var(--color-foreground) 10%, transparent) | .wf-station-open:hover .wf-lamp[data-lamp=pending] | @supports (color:color-mix(in lab, red, red)) | 477954 |
| 阴影 | box-shadow | 0 0 0 3px #00a5442e | .wf-station-open:hover .wf-lamp[data-lamp=done] |  | 478086 |
| 阴影 | box-shadow | 0 0 0 3px color-mix(in oklab, var(--color-success) 18%, transparent) | .wf-station-open:hover .wf-lamp[data-lamp=done] | @supports (color:color-mix(in lab, red, red)) | 478211 |
| 阴影 | box-shadow | 0 0 0 3px #e400142e | .wf-station-open:hover .wf-lamp[data-lamp=failed] |  | 478342 |
| 阴影 | box-shadow | 0 0 0 3px color-mix(in oklab, var(--color-destructive) 18%, transparent) | .wf-station-open:hover .wf-lamp[data-lamp=failed] | @supports (color:color-mix(in lab, red, red)) | 478469 |
| 阴影 | box-shadow | 0 0 0 3px color-mix(in oklab, var(--color-warning) 20%, transparent), 0 0 0 3px color-mix(in oklab, var(--color-warning) 35%, transparent) | 0% | @keyframes wf-beat | 484921 |
| 阴影 | box-shadow | 0 0 0 3px color-mix(in oklab, var(--color-warning) 20%, transparent), 0 0 0 8px color-mix(in oklab, var(--color-warning) 0%, transparent) | 70%,to | @keyframes wf-beat | 485146 |
| 间距 | margin-top | 2px | .composer-thought-range::-webkit-slider-thumb |  | 2229 |
| 间距 | padding | 1px | .onboarding-logo-sweep |  | 2545 |
| 间距 | margin | 0 | *,:after,:before,::backdrop | @layer base | 25075 |
| 间距 | padding | 0 | *,:after,:before,::backdrop | @layer base | 25084 |
| 间距 | margin | 0 | ::file-selector-button | @layer base | 25154 |
| 间距 | padding | 0 | ::file-selector-button | @layer base | 25163 |
| 间距 | padding | 0 | ::-webkit-datetime-edit-fields-wrapper | @layer base | 27777 |
| 间距 | padding-block | 0 | ::-webkit-datetime-edit | @layer base | 27811 |
| 间距 | padding-block | 0 | ::-webkit-datetime-edit-year-field | @layer base | 27862 |
| 间距 | padding-block | 0 | ::-webkit-datetime-edit-month-field | @layer base | 27914 |
| 间距 | padding-block | 0 | ::-webkit-datetime-edit-day-field | @layer base | 27964 |
| 间距 | padding-block | 0 | ::-webkit-datetime-edit-hour-field | @layer base | 28015 |
| 间距 | padding-block | 0 | ::-webkit-datetime-edit-minute-field | @layer base | 28068 |
| 间距 | padding-block | 0 | ::-webkit-datetime-edit-second-field | @layer base | 28121 |
| 间距 | padding-block | 0 | ::-webkit-datetime-edit-millisecond-field | @layer base | 28179 |
| 间距 | padding-block | 0 | ::-webkit-datetime-edit-meridiem-field | @layer base | 28234 |
| 间距 | margin | -1px | .sr-only | @layer utilities | 30477 |
| 间距 | padding | 0 | .sr-only | @layer utilities | 30489 |
| 间距 | margin | calc(var(--spacing) * -1) | .-m-1 | @layer utilities | 35862 |
| 间距 | margin | calc(var(--spacing) * 0) | .m-0 | @layer utilities | 35900 |
| 间距 | margin | calc(var(--spacing) * 1) | .m-1 | @layer utilities | 35937 |
| 间距 | margin | calc(var(--spacing) * 2) | .m-2 | @layer utilities | 35974 |
| 间距 | margin | calc(var(--spacing) * 3) | .m-3 | @layer utilities | 36011 |
| 间距 | margin | calc(var(--spacing) * 4) | .m-4 | @layer utilities | 36048 |
| 间距 | margin | auto | .m-auto | @layer utilities | 36088 |
| 间距 | margin-inline | calc(var(--spacing) * -1) | .-mx-1 | @layer utilities | 36107 |
| 间距 | margin-inline | calc(var(--spacing) * -1.5) | .-mx-1\.5 | @layer utilities | 36157 |
| 间距 | margin-inline | calc(var(--spacing) * -2) | .-mx-2 | @layer utilities | 36206 |
| 间距 | margin-inline | calc(var(--spacing) * -3) | .-mx-3 | @layer utilities | 36253 |
| 间距 | margin-inline | calc(var(--spacing) * -4) | .-mx-4 | @layer utilities | 36300 |
| 间距 | margin-inline | -1px | .-mx-px | @layer utilities | 36348 |
| 间距 | margin-inline | calc(var(--spacing) * 0) | .mx-0 | @layer utilities | 36373 |
| 间距 | margin-inline | calc(var(--spacing) * .5) | .mx-0\.5 | @layer utilities | 36421 |
| 间距 | margin-inline | calc(var(--spacing) * 1) | .mx-1 | @layer utilities | 36467 |
| 间距 | margin-inline | calc(var(--spacing) * 2) | .mx-2 | @layer utilities | 36512 |
| 间距 | margin-inline | calc(var(--spacing) * 3) | .mx-3 | @layer utilities | 36557 |
| 间距 | margin-inline | calc(var(--spacing) * 4) | .mx-4 | @layer utilities | 36602 |
| 间距 | margin-inline | auto | .mx-auto | @layer utilities | 36650 |
| 间距 | margin-block | calc(var(--spacing) * -.5) | .-my-0\.5 | @layer utilities | 36679 |
| 间距 | margin-block | calc(var(--spacing) * -1) | .-my-1 | @layer utilities | 36726 |
| 间距 | margin-block | calc(var(--spacing) * -2) | .-my-2 | @layer utilities | 36772 |
| 间距 | margin-block | calc(var(--spacing) * 0) | .my-0 | @layer utilities | 36817 |
| 间距 | margin-block | calc(var(--spacing) * .5) | .my-0\.5 | @layer utilities | 36864 |
| 间距 | margin-block | calc(var(--spacing) * 1) | .my-1 | @layer utilities | 36909 |
| 间距 | margin-block | calc(var(--spacing) * 2) | .my-2 | @layer utilities | 36953 |
| 间距 | margin-block | calc(var(--spacing) * 3) | .my-3 | @layer utilities | 36997 |
| 间距 | margin-block | calc(var(--spacing) * 4) | .my-4 | @layer utilities | 37041 |
| 间距 | margin-block | calc(var(--spacing) * 6) | .my-6 | @layer utilities | 37085 |
| 间距 | margin-block | auto | .my-auto | @layer utilities | 37132 |
| 间距 | margin-block | 1px | .my-px | @layer utilities | 37157 |
| 间距 | margin-top | 1.25em | .prose :where(p):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 37293 |
| 间距 | margin-bottom | 1.25em | .prose :where(p):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 37311 |
| 间距 | margin-top | 1.2em | .prose :where([class~=lead]):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 37441 |
| 间距 | margin-bottom | 1.2em | .prose :where([class~=lead]):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 37458 |
| 间距 | margin-top | 1.25em | .prose :where(ol):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 38101 |
| 间距 | margin-bottom | 1.25em | .prose :where(ol):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 38119 |
| 间距 | margin-top | 1.25em | .prose :where(ul):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 39233 |
| 间距 | margin-bottom | 1.25em | .prose :where(ul):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 39251 |
| 间距 | margin-top | 1.25em | .prose :where(dt):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 39665 |
| 间距 | margin-top | 3em | .prose :where(hr):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 39823 |
| 间距 | margin-bottom | 3em | .prose :where(hr):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 39838 |
| 间距 | margin-top | 1.6em | .prose :where(blockquote):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 40073 |
| 间距 | margin-bottom | 1.6em | .prose :where(blockquote):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 40090 |
| 间距 | margin-top | 0 | .prose :where(h1):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 40512 |
| 间距 | margin-bottom | .888889em | .prose :where(h1):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 40525 |
| 间距 | margin-top | 2em | .prose :where(h2):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 40812 |
| 间距 | margin-bottom | 1em | .prose :where(h2):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 40827 |
| 间距 | margin-top | 1.6em | .prose :where(h3):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 41107 |
| 间距 | margin-bottom | .6em | .prose :where(h3):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 41124 |
| 间距 | margin-top | 1.5em | .prose :where(h4):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 41402 |
| 间距 | margin-bottom | .5em | .prose :where(h4):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 41419 |
| 间距 | margin-top | 2em | .prose :where(img):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 41650 |
| 间距 | margin-bottom | 2em | .prose :where(img):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 41665 |
| 间距 | margin-top | 2em | .prose :where(picture):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 41759 |
| 间距 | margin-bottom | 2em | .prose :where(picture):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 41774 |
| 间距 | margin-top | 2em | .prose :where(video):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 41880 |
| 间距 | margin-bottom | 2em | .prose :where(video):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 41895 |
| 间距 | padding-top | .1875em | .prose :where(kbd):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 42097 |
| 间距 | padding-bottom | .1875em | .prose :where(kbd):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 42143 |
| 间距 | padding-top | .857143em | .prose :where(pre):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 43350 |
| 间距 | padding-bottom | .857143em | .prose :where(pre):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 43401 |
| 间距 | margin-top | 1.71429em | .prose :where(pre):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 43448 |
| 间距 | margin-bottom | 1.71429em | .prose :where(pre):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 43469 |
| 间距 | padding | 0 | .prose :where(pre code):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 43816 |
| 间距 | margin-top | 2em | .prose :where(table):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 44109 |
| 间距 | margin-bottom | 2em | .prose :where(table):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 44124 |
| 间距 | padding-bottom | .571429em | .prose :where(thead th):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 44483 |
| 间距 | margin-top | 0 | .prose :where(figure>*):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 45317 |
| 间距 | margin-bottom | 0 | .prose :where(figure>*):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 45330 |
| 间距 | margin-top | .857143em | .prose :where(figcaption):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 45456 |
| 间距 | margin-top | 0 | .prose :where(picture>img):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 47222 |
| 间距 | margin-bottom | 0 | .prose :where(picture>img):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 47235 |
| 间距 | margin-top | .5em | .prose :where(li):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 47322 |
| 间距 | margin-bottom | .5em | .prose :where(li):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 47338 |
| 间距 | margin-top | .75em | .prose :where(.prose>ul>li p):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 47616 |
| 间距 | margin-bottom | .75em | .prose :where(.prose>ul>li p):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 47633 |
| 间距 | margin-top | 1.25em | .prose :where(.prose>ul>li>p:first-child):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 47748 |
| 间距 | margin-bottom | 1.25em | .prose :where(.prose>ul>li>p:last-child):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 47860 |
| 间距 | margin-top | 1.25em | .prose :where(.prose>ol>li>p:first-child):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 47976 |
| 间距 | margin-bottom | 1.25em | .prose :where(.prose>ol>li>p:last-child):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 48088 |
| 间距 | margin-top | .75em | .prose :where(ul ul,ul ol,ol ul,ol ol):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 48201 |
| 间距 | margin-bottom | .75em | .prose :where(ul ul,ul ol,ol ul,ol ol):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 48218 |
| 间距 | margin-top | 1.25em | .prose :where(dl):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 48309 |
| 间距 | margin-bottom | 1.25em | .prose :where(dl):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 48327 |
| 间距 | margin-top | .5em | .prose :where(dd):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 48419 |
| 间距 | margin-top | 0 | .prose :where(hr+*):not(:where([class~=not-prose],[class~=not-prose] *)),.prose :where(h2+*):not(:where([class~=not-prose],[class~=not-prose] *)),.prose :whe... | @layer utilities | 48756 |
| 间距 | padding-top | .571429em | .prose :where(tbody td,tfoot td):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 49076 |
| 间距 | padding-bottom | .571429em | .prose :where(tbody td,tfoot td):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 49127 |
| 间距 | margin-top | 2em | .prose :where(figure):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 49520 |
| 间距 | margin-bottom | 2em | .prose :where(figure):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 49535 |
| 间距 | margin-top | 0 | .prose :where(.prose>:first-child):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 49641 |
| 间距 | margin-bottom | 0 | .prose :where(.prose>:last-child):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 49741 |
| 间距 | margin-top | 1.14286em | .prose-sm :where(p):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 49878 |
| 间距 | margin-bottom | 1.14286em | .prose-sm :where(p):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 49899 |
| 间距 | margin-top | .888889em | .prose-sm :where([class~=lead]):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 50008 |
| 间距 | margin-bottom | .888889em | .prose-sm :where([class~=lead]):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 50029 |
| 间距 | margin-top | 1.33333em | .prose-sm :where(blockquote):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 50175 |
| 间距 | margin-bottom | 1.33333em | .prose-sm :where(blockquote):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 50196 |
| 间距 | margin-top | 0 | .prose-sm :where(h1):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 50325 |
| 间距 | margin-bottom | .8em | .prose-sm :where(h1):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 50338 |
| 间距 | margin-top | 1.6em | .prose-sm :where(h2):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 50467 |
| 间距 | margin-bottom | .8em | .prose-sm :where(h2):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 50484 |
| 间距 | margin-top | 1.55556em | .prose-sm :where(h3):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 50613 |
| 间距 | margin-bottom | .444444em | .prose-sm :where(h3):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 50634 |
| 间距 | margin-top | 1.42857em | .prose-sm :where(h4):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 50772 |
| 间距 | margin-bottom | .571429em | .prose-sm :where(h4):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 50793 |
| 间距 | margin-top | 1.71429em | .prose-sm :where(img):not(:where([class~=not-prose],[class~=not-prose] *)),.prose-sm :where(picture):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 50991 |
| 间距 | margin-bottom | 1.71429em | .prose-sm :where(img):not(:where([class~=not-prose],[class~=not-prose] *)),.prose-sm :where(picture):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 51012 |
| 间距 | margin-top | 0 | .prose-sm :where(picture>img):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 51119 |
| 间距 | margin-bottom | 0 | .prose-sm :where(picture>img):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 51132 |
| 间距 | margin-top | 1.71429em | .prose-sm :where(video):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 51225 |
| 间距 | margin-bottom | 1.71429em | .prose-sm :where(video):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 51246 |
| 间距 | padding-top | .142857em | .prose-sm :where(kbd):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 51345 |
| 间距 | padding-bottom | .142857em | .prose-sm :where(kbd):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 51396 |
| 间距 | padding-top | .666667em | .prose-sm :where(pre):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 51859 |
| 间距 | padding-bottom | .666667em | .prose-sm :where(pre):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 51904 |
| 间距 | margin-top | 1.66667em | .prose-sm :where(pre):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 51950 |
| 间距 | margin-bottom | 1.66667em | .prose-sm :where(pre):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 51971 |
| 间距 | margin-top | 1.14286em | .prose-sm :where(ol):not(:where([class~=not-prose],[class~=not-prose] *)),.prose-sm :where(ul):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 52208 |
| 间距 | margin-bottom | 1.14286em | .prose-sm :where(ol):not(:where([class~=not-prose],[class~=not-prose] *)),.prose-sm :where(ul):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 52229 |
| 间距 | margin-top | .285714em | .prose-sm :where(li):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 52358 |
| 间距 | margin-bottom | .285714em | .prose-sm :where(li):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 52379 |
| 间距 | margin-top | .571429em | .prose-sm :where(.prose-sm>ul>li p):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 52677 |
| 间距 | margin-bottom | .571429em | .prose-sm :where(.prose-sm>ul>li p):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 52698 |
| 间距 | margin-top | 1.14286em | .prose-sm :where(.prose-sm>ul>li>p:first-child):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 52823 |
| 间距 | margin-bottom | 1.14286em | .prose-sm :where(.prose-sm>ul>li>p:last-child):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 52944 |
| 间距 | margin-top | 1.14286em | .prose-sm :where(.prose-sm>ol>li>p:first-child):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 53069 |
| 间距 | margin-bottom | 1.14286em | .prose-sm :where(.prose-sm>ol>li>p:last-child):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 53190 |
| 间距 | margin-top | .571429em | .prose-sm :where(ul ul,ul ol,ol ul,ol ol):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 53309 |
| 间距 | margin-bottom | .571429em | .prose-sm :where(ul ul,ul ol,ol ul,ol ol):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 53330 |
| 间距 | margin-top | 1.14286em | .prose-sm :where(dl):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 53428 |
| 间距 | margin-bottom | 1.14286em | .prose-sm :where(dl):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 53449 |
| 间距 | margin-top | 1.14286em | .prose-sm :where(dt):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 53547 |
| 间距 | margin-top | .285714em | .prose-sm :where(dd):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 53642 |
| 间距 | margin-top | 2.85714em | .prose-sm :where(hr):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 53768 |
| 间距 | margin-bottom | 2.85714em | .prose-sm :where(hr):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 53789 |
| 间距 | margin-top | 0 | .prose-sm :where(hr+*):not(:where([class~=not-prose],[class~=not-prose] *)),.prose-sm :where(h2+*):not(:where([class~=not-prose],[class~=not-prose] *)),.pros... | @layer utilities | 54117 |
| 间距 | padding-bottom | .666667em | .prose-sm :where(thead th):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 54346 |
| 间距 | padding-top | .666667em | .prose-sm :where(tbody td,tfoot td):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 54712 |
| 间距 | padding-bottom | .666667em | .prose-sm :where(tbody td,tfoot td):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 54757 |
| 间距 | margin-top | 1.71429em | .prose-sm :where(figure):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 55153 |
| 间距 | margin-bottom | 1.71429em | .prose-sm :where(figure):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 55174 |
| 间距 | margin-top | 0 | .prose-sm :where(figure>*):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 55278 |
| 间距 | margin-bottom | 0 | .prose-sm :where(figure>*):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 55291 |
| 间距 | margin-top | .666667em | .prose-sm :where(figcaption):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 55389 |
| 间距 | margin-top | 0 | .prose-sm :where(.prose-sm>:first-child):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 55544 |
| 间距 | margin-bottom | 0 | .prose-sm :where(.prose-sm>:last-child):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 55650 |
| 间距 | margin-top | calc(var(--spacing) * -1) | .-mt-1 | @layer utilities | 55673 |
| 间距 | margin-top | calc(var(--spacing) * -2) | .-mt-2 | @layer utilities | 55717 |
| 间距 | margin-top | calc(var(--spacing) * -3) | .-mt-3 | @layer utilities | 55761 |
| 间距 | margin-top | calc(var(--spacing) * -4) | .-mt-4 | @layer utilities | 55805 |
| 间距 | margin-top | calc(var(--spacing) * -10) | .-mt-10 | @layer utilities | 55850 |
| 间距 | margin-top | calc(var(--spacing) * 0) | .mt-0 | @layer utilities | 55894 |
| 间距 | margin-top | calc(var(--spacing) * .5) | .mt-0\.5 | @layer utilities | 55939 |
| 间距 | margin-top | calc(var(--spacing) * 1) | .mt-1 | @layer utilities | 55982 |
| 间距 | margin-top | calc(var(--spacing) * 1.5) | .mt-1\.5 | @layer utilities | 56027 |
| 间距 | margin-top | calc(var(--spacing) * 2) | .mt-2 | @layer utilities | 56071 |
| 间距 | margin-top | calc(var(--spacing) * 2.5) | .mt-2\.5 | @layer utilities | 56116 |
| 间距 | margin-top | calc(var(--spacing) * 3) | .mt-3 | @layer utilities | 56160 |
| 间距 | margin-top | calc(var(--spacing) * 4) | .mt-4 | @layer utilities | 56202 |
| 间距 | margin-top | calc(var(--spacing) * 5) | .mt-5 | @layer utilities | 56244 |
| 间距 | margin-top | calc(var(--spacing) * 6) | .mt-6 | @layer utilities | 56286 |
| 间距 | margin-top | calc(var(--spacing) * 8) | .mt-8 | @layer utilities | 56328 |
| 间距 | margin-top | 22px | .mt-\[22px\] | @layer utilities | 56377 |
| 间距 | margin-top | auto | .mt-auto | @layer utilities | 56402 |
| 间距 | margin-top | 1px | .mt-px | @layer utilities | 56425 |
| 间距 | margin-right | calc(var(--spacing) * -1) | .-mr-1 | @layer utilities | 56447 |
| 间距 | margin-right | calc(var(--spacing) * -2) | .-mr-2 | @layer utilities | 56493 |
| 间距 | margin-right | calc(var(--spacing) * -3) | .-mr-3 | @layer utilities | 56539 |
| 间距 | margin-right | calc(var(--spacing) * .5) | .mr-0\.5 | @layer utilities | 56587 |
| 间距 | margin-right | calc(var(--spacing) * 1) | .mr-1 | @layer utilities | 56632 |
| 间距 | margin-right | calc(var(--spacing) * 1.5) | .mr-1\.5 | @layer utilities | 56679 |
| 间距 | margin-right | calc(var(--spacing) * 2) | .mr-2 | @layer utilities | 56725 |
| 间距 | margin-right | calc(var(--spacing) * 3) | .mr-3 | @layer utilities | 56769 |
| 间距 | margin-right | calc(var(--spacing) * 7) | .mr-7 | @layer utilities | 56813 |
| 间距 | margin-right | calc(var(--spacing) * 8) | .mr-8 | @layer utilities | 56857 |
| 间距 | margin-right | calc(var(--spacing) * 12) | .mr-12 | @layer utilities | 56902 |
| 间距 | margin-right | 134px | .mr-\[134px\] | @layer utilities | 56955 |
| 间距 | margin-right | auto | .mr-auto | @layer utilities | 56983 |
| 间距 | margin-right | 1px | .mr-px | @layer utilities | 57008 |
| 间距 | margin-bottom | calc(var(--spacing) * -1) | .-mb-1 | @layer utilities | 57032 |
| 间距 | margin-bottom | calc(var(--spacing) * -7) | .-mb-7 | @layer utilities | 57079 |
| 间距 | margin-bottom | calc(var(--spacing) * .5) | .mb-0\.5 | @layer utilities | 57128 |
| 间距 | margin-bottom | calc(var(--spacing) * 1) | .mb-1 | @layer utilities | 57174 |
| 间距 | margin-bottom | calc(var(--spacing) * 1.5) | .mb-1\.5 | @layer utilities | 57222 |
| 间距 | margin-bottom | calc(var(--spacing) * 2) | .mb-2 | @layer utilities | 57269 |
| 间距 | margin-bottom | calc(var(--spacing) * 2.5) | .mb-2\.5 | @layer utilities | 57317 |
| 间距 | margin-bottom | calc(var(--spacing) * 3) | .mb-3 | @layer utilities | 57364 |
| 间距 | margin-bottom | calc(var(--spacing) * 4) | .mb-4 | @layer utilities | 57409 |
| 间距 | margin-bottom | calc(var(--spacing) * 6) | .mb-6 | @layer utilities | 57454 |
| 间距 | margin-bottom | calc(var(--spacing) * 10) | .mb-10 | @layer utilities | 57500 |
| 间距 | margin-bottom | calc(var(--v4-floating-composer-dock-height,0px) + 12px) | .mb-\[calc\(var\(--v4-floating-composer-dock-height\,0px\)\+12px\)\] | @layer utilities | 57609 |
| 间距 | margin-left | calc(var(--spacing) * -.5) | .-ml-0\.5 | @layer utilities | 57690 |
| 间距 | margin-left | calc(var(--spacing) * -1) | .-ml-1 | @layer utilities | 57736 |
| 间距 | margin-left | calc(var(--spacing) * -1.5) | .-ml-1\.5 | @layer utilities | 57784 |
| 间距 | margin-left | calc(var(--spacing) * -2) | .-ml-2 | @layer utilities | 57831 |
| 间距 | margin-left | calc(var(--spacing) * -4) | .-ml-4 | @layer utilities | 57876 |
| 间距 | margin-left | -5px | .-ml-\[5px\] | @layer utilities | 57927 |
| 间距 | margin-left | calc(var(--spacing) * .5) | .ml-0\.5 | @layer utilities | 57953 |
| 间距 | margin-left | calc(var(--spacing) * 1) | .ml-1 | @layer utilities | 57997 |
| 间距 | margin-left | calc(var(--spacing) * 1.5) | .ml-1\.5 | @layer utilities | 58043 |
| 间距 | margin-left | calc(var(--spacing) * 2) | .ml-2 | @layer utilities | 58088 |
| 间距 | margin-left | calc(var(--spacing) * 2.5) | .ml-2\.5 | @layer utilities | 58134 |
| 间距 | margin-left | calc(var(--spacing) * 3) | .ml-3 | @layer utilities | 58179 |
| 间距 | margin-left | calc(var(--spacing) * 4) | .ml-4 | @layer utilities | 58222 |
| 间距 | margin-left | calc(var(--spacing) * 5) | .ml-5 | @layer utilities | 58265 |
| 间距 | margin-left | calc(var(--spacing) * 6) | .ml-6 | @layer utilities | 58308 |
| 间距 | margin-left | calc(var(--spacing) * 8.5) | .ml-8\.5 | @layer utilities | 58354 |
| 间距 | margin-left | calc(var(--spacing) * 9) | .ml-9 | @layer utilities | 58399 |
| 间距 | margin-left | calc(var(--spacing) * 13) | .ml-13 | @layer utilities | 58443 |
| 间距 | margin-left | 3px | .ml-\[3px\] | @layer utilities | 58493 |
| 间距 | margin-left | 26px | .ml-\[26px\] | @layer utilities | 58522 |
| 间距 | margin-left | auto | .ml-auto | @layer utilities | 58548 |
| 间距 | margin-left | 1px | .ml-px | @layer utilities | 58572 |
| 间距 | gap | calc(var(--spacing) * 0) | .gap-0 | @layer utilities | 91146 |
| 间距 | gap | calc(var(--spacing) * .5) | .gap-0\.5 | @layer utilities | 91185 |
| 间距 | gap | calc(var(--spacing) * 1) | .gap-1 | @layer utilities | 91222 |
| 间距 | gap | calc(var(--spacing) * 1.5) | .gap-1\.5 | @layer utilities | 91261 |
| 间距 | gap | calc(var(--spacing) * 2) | .gap-2 | @layer utilities | 91299 |
| 间距 | gap | calc(var(--spacing) * 2.5) | .gap-2\.5 | @layer utilities | 91338 |
| 间距 | gap | calc(var(--spacing) * 3) | .gap-3 | @layer utilities | 91376 |
| 间距 | gap | calc(var(--spacing) * 4) | .gap-4 | @layer utilities | 91412 |
| 间距 | gap | calc(var(--spacing) * 5) | .gap-5 | @layer utilities | 91448 |
| 间距 | gap | calc(var(--spacing) * 6) | .gap-6 | @layer utilities | 91484 |
| 间距 | gap | calc(var(--spacing) * 7) | .gap-7 | @layer utilities | 91520 |
| 间距 | gap | calc(var(--spacing) * 8) | .gap-8 | @layer utilities | 91556 |
| 间距 | gap | calc(var(--spacing) * 3000) | .gap-3000 | @layer utilities | 91595 |
| 间距 | gap | calc(var(--spacing) * 3001) | .gap-3001 | @layer utilities | 91637 |
| 间距 | gap | 3px | .gap-\[3px\] | @layer utilities | 91682 |
| 间距 | gap | 5px | .gap-\[5px\] | @layer utilities | 91703 |
| 间距 | gap | 10px | .gap-\[10px\] | @layer utilities | 91725 |
| 间距 | gap | 1px | .gap-px | @layer utilities | 91742 |
| 间距 | column-gap | calc(var(--spacing) * .5) | .gap-x-0\.5 | @layer utilities | 94501 |
| 间距 | column-gap | calc(var(--spacing) * 1) | .gap-x-1 | @layer utilities | 94547 |
| 间距 | column-gap | calc(var(--spacing) * 1.5) | .gap-x-1\.5 | @layer utilities | 94595 |
| 间距 | column-gap | calc(var(--spacing) * 2) | .gap-x-2 | @layer utilities | 94642 |
| 间距 | column-gap | calc(var(--spacing) * 3) | .gap-x-3 | @layer utilities | 94687 |
| 间距 | column-gap | calc(var(--spacing) * 3.5) | .gap-x-3\.5 | @layer utilities | 94735 |
| 间距 | column-gap | calc(var(--spacing) * 4) | .gap-x-4 | @layer utilities | 94782 |
| 间距 | column-gap | calc(var(--spacing) * 5) | .gap-x-5 | @layer utilities | 94827 |
| 间距 | column-gap | calc(var(--spacing) * 6) | .gap-x-6 | @layer utilities | 94872 |
| 间距 | column-gap | calc(var(--spacing) * 8) | .gap-x-8 | @layer utilities | 94917 |
| 间距 | row-gap | calc(var(--spacing) * .5) | .gap-y-0\.5 | @layer utilities | 95885 |
| 间距 | row-gap | calc(var(--spacing) * 1) | .gap-y-1 | @layer utilities | 95928 |
| 间距 | row-gap | calc(var(--spacing) * 1.5) | .gap-y-1\.5 | @layer utilities | 95973 |
| 间距 | row-gap | calc(var(--spacing) * 2) | .gap-y-2 | @layer utilities | 96017 |
| 间距 | row-gap | calc(var(--spacing) * 3) | .gap-y-3 | @layer utilities | 96059 |
| 间距 | row-gap | calc(var(--spacing) * 4) | .gap-y-4 | @layer utilities | 96101 |
| 间距 | padding | calc(var(--spacing) * 0) | .p-0 | @layer utilities | 148742 |
| 间距 | padding | calc(var(--spacing) * .5) | .p-0\.5 | @layer utilities | 148783 |
| 间距 | padding | calc(var(--spacing) * 1) | .p-1 | @layer utilities | 148822 |
| 间距 | padding | calc(var(--spacing) * 1.5) | .p-1\.5 | @layer utilities | 148863 |
| 间距 | padding | calc(var(--spacing) * 2) | .p-2 | @layer utilities | 148903 |
| 间距 | padding | calc(var(--spacing) * 2.5) | .p-2\.5 | @layer utilities | 148944 |
| 间距 | padding | calc(var(--spacing) * 3) | .p-3 | @layer utilities | 148984 |
| 间距 | padding | calc(var(--spacing) * 3) | .p-3\! | @layer utilities | 149024 |
| 间距 | padding | calc(var(--spacing) * 4) | .p-4 | @layer utilities | 149072 |
| 间距 | padding | calc(var(--spacing) * 5) | .p-5 | @layer utilities | 149110 |
| 间距 | padding | calc(var(--spacing) * 6) | .p-6 | @layer utilities | 149148 |
| 间距 | padding | calc(var(--spacing) * 8) | .p-8 | @layer utilities | 149186 |
| 间距 | padding | calc(var(--spacing) * 10) | .p-10 | @layer utilities | 149225 |
| 间距 | padding | 3px | .p-\[3px\] | @layer utilities | 149270 |
| 间距 | padding | 1px | .p-px | @layer utilities | 149288 |
| 间距 | padding-inline | calc(var(--spacing) * 0) | .\!px-0 | @layer utilities | 149308 |
| 间距 | padding-inline | calc(var(--spacing) * 0) | .px-0 | @layer utilities | 149364 |
| 间距 | padding-inline | calc(var(--spacing) * .5) | .px-0\.5 | @layer utilities | 149413 |
| 间距 | padding-inline | calc(var(--spacing) * 1) | .px-1 | @layer utilities | 149460 |
| 间距 | padding-inline | calc(var(--spacing) * 1.5) | .px-1\.5 | @layer utilities | 149509 |
| 间距 | padding-inline | calc(var(--spacing) * 2) | .px-2 | @layer utilities | 149557 |
| 间距 | padding-inline | calc(var(--spacing) * 2.5) | .px-2\.5 | @layer utilities | 149606 |
| 间距 | padding-inline | calc(var(--spacing) * 3) | .px-3 | @layer utilities | 149654 |
| 间距 | padding-inline | calc(var(--spacing) * 3.5) | .px-3\.5 | @layer utilities | 149703 |
| 间距 | padding-inline | calc(var(--spacing) * 4) | .px-4 | @layer utilities | 149751 |
| 间距 | padding-inline | calc(var(--spacing) * 5) | .px-5 | @layer utilities | 149797 |
| 间距 | padding-inline | calc(var(--spacing) * 6) | .px-6 | @layer utilities | 149843 |
| 间距 | padding-inline | calc(var(--spacing) * 7) | .px-7 | @layer utilities | 149889 |
| 间距 | padding-inline | calc(var(--spacing) * 8) | .px-8 | @layer utilities | 149935 |
| 间距 | padding-inline | calc(var(--spacing) * 8.5) | .px-8\.5 | @layer utilities | 149984 |
| 间距 | padding-inline | calc(var(--spacing) * 14) | .px-14 | @layer utilities | 150033 |
| 间距 | padding-inline | clamp(64px,4vw,72px) | .px-\[clamp\(64px\,4vw\,72px\)\] | @layer utilities | 150107 |
| 间距 | padding-inline | var(--v4-message-inline-padding,8px) | .px-\[var\(--v4-message-inline-padding\,8px\)\] | @layer utilities | 150191 |
| 间距 | padding-inline | var(--v4-message-inline-padding,16px) | .px-\[var\(--v4-message-inline-padding\,16px\)\] | @layer utilities | 150292 |
| 间距 | padding-block | calc(var(--spacing) * 0) | .\!py-0 | @layer utilities | 150353 |
| 间距 | padding-block | calc(var(--spacing) * 3) | .\!py-3 | @layer utilities | 150410 |
| 间距 | padding-block | calc(var(--spacing) * 0) | .py-0 | @layer utilities | 150465 |
| 间距 | padding-block | calc(var(--spacing) * .5) | .py-0\.5 | @layer utilities | 150513 |
| 间距 | padding-block | calc(var(--spacing) * .75) | .py-0\.75 | @layer utilities | 150563 |
| 间距 | padding-block | calc(var(--spacing) * 1) | .py-1 | @layer utilities | 150610 |
| 间距 | padding-block | calc(var(--spacing) * 1.5) | .py-1\.5 | @layer utilities | 150658 |
| 间距 | padding-block | calc(var(--spacing) * 2) | .py-2 | @layer utilities | 150705 |
| 间距 | padding-block | calc(var(--spacing) * 2.5) | .py-2\.5 | @layer utilities | 150753 |
| 间距 | padding-block | calc(var(--spacing) * 3) | .py-3 | @layer utilities | 150800 |
| 间距 | padding-block | calc(var(--spacing) * 3.5) | .py-3\.5 | @layer utilities | 150848 |
| 间距 | padding-block | calc(var(--spacing) * 4) | .py-4 | @layer utilities | 150895 |
| 间距 | padding-block | calc(var(--spacing) * 5) | .py-5 | @layer utilities | 150940 |
| 间距 | padding-block | calc(var(--spacing) * 6) | .py-6 | @layer utilities | 150985 |
| 间距 | padding-block | calc(var(--spacing) * 7) | .py-7 | @layer utilities | 151030 |
| 间距 | padding-block | calc(var(--spacing) * 8) | .py-8 | @layer utilities | 151075 |
| 间距 | padding-block | calc(var(--spacing) * 10) | .py-10 | @layer utilities | 151121 |
| 间距 | padding-block | calc(var(--spacing) * 12) | .py-12 | @layer utilities | 151168 |
| 间距 | padding-block | calc(var(--spacing) * 16) | .py-16 | @layer utilities | 151215 |
| 间距 | padding-block | 7px | .py-\[7px\] | @layer utilities | 151267 |
| 间距 | padding-block | 18px | .py-\[18px\] | @layer utilities | 151298 |
| 间距 | padding-block | clamp(32px,4vw,72px) | .py-\[clamp\(32px\,4vw\,72px\)\] | @layer utilities | 151350 |
| 间距 | padding-block | 1px | .py-px | @layer utilities | 151392 |
| 间距 | padding-top | calc(var(--spacing) * 0) | .pt-0 | @layer utilities | 151416 |
| 间距 | padding-top | calc(var(--spacing) * .5) | .pt-0\.5 | @layer utilities | 151462 |
| 间距 | padding-top | calc(var(--spacing) * 1) | .pt-1 | @layer utilities | 151506 |
| 间距 | padding-top | calc(var(--spacing) * 1.5) | .pt-1\.5 | @layer utilities | 151552 |
| 间距 | padding-top | calc(var(--spacing) * 2) | .pt-2 | @layer utilities | 151597 |
| 间距 | padding-top | calc(var(--spacing) * 2.5) | .pt-2\.5 | @layer utilities | 151643 |
| 间距 | padding-top | calc(var(--spacing) * 3) | .pt-3 | @layer utilities | 151688 |
| 间距 | padding-top | calc(var(--spacing) * 4) | .pt-4 | @layer utilities | 151731 |
| 间距 | padding-top | calc(var(--spacing) * 5) | .pt-5 | @layer utilities | 151774 |
| 间距 | padding-top | calc(var(--spacing) * 8) | .pt-8 | @layer utilities | 151817 |
| 间距 | padding-top | calc(var(--spacing) * 10) | .pt-10 | @layer utilities | 151861 |
| 间距 | padding-top | calc(var(--spacing) * 12) | .pt-12 | @layer utilities | 151906 |
| 间距 | padding-top | calc(var(--spacing) * 14) | .pt-14 | @layer utilities | 151951 |
| 间距 | padding-top | 9px | .pt-\[9px\] | @layer utilities | 152001 |
| 间距 | padding-top | 1px | .pt-px | @layer utilities | 152024 |
| 间距 | padding-right | calc(var(--spacing) * 4.5) | .\!pr-4\.5 | @layer utilities | 152051 |
| 间距 | padding-right | calc(var(--spacing) * .5) | .pr-0\.5 | @layer utilities | 152111 |
| 间距 | padding-right | calc(var(--spacing) * 1) | .pr-1 | @layer utilities | 152157 |
| 间距 | padding-right | calc(var(--spacing) * 1.5) | .pr-1\.5 | @layer utilities | 152205 |
| 间距 | padding-right | calc(var(--spacing) * 2) | .pr-2 | @layer utilities | 152252 |
| 间距 | padding-right | calc(var(--spacing) * 2.5) | .pr-2\.5 | @layer utilities | 152300 |
| 间距 | padding-right | calc(var(--spacing) * 3) | .pr-3 | @layer utilities | 152347 |
| 间距 | padding-right | calc(var(--spacing) * 3.5) | .pr-3\.5 | @layer utilities | 152395 |
| 间距 | padding-right | calc(var(--spacing) * 4) | .pr-4 | @layer utilities | 152442 |
| 间距 | padding-right | calc(var(--spacing) * 6) | .pr-6 | @layer utilities | 152487 |
| 间距 | padding-right | calc(var(--spacing) * 7) | .pr-7 | @layer utilities | 152532 |
| 间距 | padding-right | calc(var(--spacing) * 8) | .pr-8 | @layer utilities | 152577 |
| 间距 | padding-right | calc(var(--spacing) * 9) | .pr-9 | @layer utilities | 152622 |
| 间距 | padding-right | calc(var(--spacing) * 10) | .pr-10 | @layer utilities | 152668 |
| 间距 | padding-right | calc(var(--spacing) * 11) | .pr-11 | @layer utilities | 152715 |
| 间距 | padding-right | calc(var(--spacing) * 12) | .pr-12 | @layer utilities | 152762 |
| 间距 | padding-right | calc(var(--spacing) * 14) | .pr-14 | @layer utilities | 152809 |
| 间距 | padding-right | calc(var(--spacing) * 16) | .pr-16 | @layer utilities | 152856 |
| 间距 | padding-right | calc(var(--spacing) * 28) | .pr-28 | @layer utilities | 152903 |
| 间距 | padding-right | 5px | .pr-\[5px\] | @layer utilities | 152955 |
| 间距 | padding-right | 1px | .pr-px | @layer utilities | 152980 |
| 间距 | padding-bottom | calc(var(--spacing) * 1) | .\!pb-1 | @layer utilities | 153006 |
| 间距 | padding-bottom | calc(var(--spacing) * 0) | .pb-0 | @layer utilities | 153062 |
| 间距 | padding-bottom | calc(var(--spacing) * .5) | .pb-0\.5 | @layer utilities | 153111 |
| 间距 | padding-bottom | calc(var(--spacing) * 1) | .pb-1 | @layer utilities | 153158 |
| 间距 | padding-bottom | calc(var(--spacing) * 1.5) | .pb-1\.5 | @layer utilities | 153207 |
| 间距 | padding-bottom | calc(var(--spacing) * 2) | .pb-2 | @layer utilities | 153255 |
| 间距 | padding-bottom | calc(var(--spacing) * 2.5) | .pb-2\.5 | @layer utilities | 153304 |
| 间距 | padding-bottom | calc(var(--spacing) * 3) | .pb-3 | @layer utilities | 153352 |
| 间距 | padding-bottom | calc(var(--spacing) * 3.5) | .pb-3\.5 | @layer utilities | 153401 |
| 间距 | padding-bottom | calc(var(--spacing) * 4) | .pb-4 | @layer utilities | 153449 |
| 间距 | padding-bottom | calc(var(--spacing) * 5) | .pb-5 | @layer utilities | 153495 |
| 间距 | padding-bottom | calc(var(--spacing) * 6) | .pb-6 | @layer utilities | 153541 |
| 间距 | padding-bottom | calc(var(--spacing) * 7) | .pb-7 | @layer utilities | 153587 |
| 间距 | padding-bottom | calc(var(--spacing) * 8) | .pb-8 | @layer utilities | 153633 |
| 间距 | padding-bottom | calc(var(--spacing) * 10) | .pb-10 | @layer utilities | 153680 |
| 间距 | padding-bottom | calc(var(--spacing) * 12) | .pb-12 | @layer utilities | 153728 |
| 间距 | padding-bottom | calc(var(--spacing) * 14) | .pb-14 | @layer utilities | 153776 |
| 间距 | padding-bottom | calc(var(--spacing) * 20) | .pb-20 | @layer utilities | 153824 |
| 间距 | padding-bottom | 38px | .pb-\[38px\] | @layer utilities | 153878 |
| 间距 | padding-bottom | calc(env(safe-area-inset-bottom) + 12px) | .pb-\[calc\(env\(safe-area-inset-bottom\)\+12px\)\] | @layer utilities | 153950 |
| 间距 | padding-left | calc(var(--spacing) * 0) | .pl-0 | @layer utilities | 154012 |
| 间距 | padding-left | calc(var(--spacing) * .5) | .pl-0\.5 | @layer utilities | 154059 |
| 间距 | padding-left | calc(var(--spacing) * 1) | .pl-1 | @layer utilities | 154104 |
| 间距 | padding-left | calc(var(--spacing) * 1.5) | .pl-1\.5 | @layer utilities | 154151 |
| 间距 | padding-left | calc(var(--spacing) * 2) | .pl-2 | @layer utilities | 154197 |
| 间距 | padding-left | calc(var(--spacing) * 2.5) | .pl-2\.5 | @layer utilities | 154244 |
| 间距 | padding-left | calc(var(--spacing) * 3) | .pl-3 | @layer utilities | 154290 |
| 间距 | padding-left | calc(var(--spacing) * 3.5) | .pl-3\.5 | @layer utilities | 154337 |
| 间距 | padding-left | calc(var(--spacing) * 4) | .pl-4 | @layer utilities | 154383 |
| 间距 | padding-left | calc(var(--spacing) * 5) | .pl-5 | @layer utilities | 154427 |
| 间距 | padding-left | calc(var(--spacing) * 6) | .pl-6 | @layer utilities | 154471 |
| 间距 | padding-left | calc(var(--spacing) * 7) | .pl-7 | @layer utilities | 154515 |
| 间距 | padding-left | calc(var(--spacing) * 8) | .pl-8 | @layer utilities | 154559 |
| 间距 | padding-left | calc(var(--spacing) * 8.5) | .pl-8\.5 | @layer utilities | 154606 |
| 间距 | padding-left | calc(var(--spacing) * 9) | .pl-9 | @layer utilities | 154652 |
| 间距 | padding-left | calc(var(--spacing) * 10) | .pl-10 | @layer utilities | 154697 |
| 间距 | padding-left | calc(var(--spacing) * 11) | .pl-11 | @layer utilities | 154743 |
| 间距 | padding-left | calc(var(--spacing) * 24) | .pl-24 | @layer utilities | 154789 |
| 间距 | padding-left | calc(var(--spacing) * 38) | .pl-38 | @layer utilities | 154835 |
| 间距 | padding-left | calc(var(--spacing) * 44) | .pl-44 | @layer utilities | 154881 |
| 间距 | padding-left | calc(var(--spacing) * 48) | .pl-48 | @layer utilities | 154927 |
| 间距 | padding-left | calc(var(--spacing) * 58) | .pl-58 | @layer utilities | 154973 |
| 间距 | padding-left | calc(var(--spacing) * 66) | .pl-66 | @layer utilities | 155019 |
| 间距 | padding-left | 7px | .pl-\[7px\] | @layer utilities | 155070 |
| 间距 | padding-left | 39px | .pl-\[39px\] | @layer utilities | 155100 |
| 间距 | padding-left | 46px | .pl-\[46px\] | @layer utilities | 155131 |
| 间距 | padding-left | calc(var(--workspace-file-tree-depth) * .75rem + .5rem) | .pl-\[calc\(var\(--workspace-file-tree-depth\)\*0\.75rem\+0\.5rem\)\] | @layer utilities | 155219 |
| 间距 | padding-top | calc(var(--spacing) * 2) | .group-has-\[\>input\]\/input-group\:pt-2:is(:where(.group\/input-group):has(>input) *) | @layer utilities | 212859 |
| 间距 | padding-bottom | calc(var(--spacing) * 2) | .group-has-\[\>input\]\/input-group\:pb-2:is(:where(.group\/input-group):has(>input) *) | @layer utilities | 212984 |
| 间距 | padding-inline | calc(var(--spacing) * 1.5) | .group-data-\[composer-model-icon\=true\]\/toolbar\:px-1\.5:is(:where(.group\/toolbar)[data-composer-model-icon=true] *) | @layer utilities | 215572 |
| 间距 | padding-inline | calc(var(--spacing) * 3) | .group-data-\[size\=sm\]\/card\:px-3:is(:where(.group\/card)[data-size=sm] *) | @layer utilities | 218036 |
| 间距 | padding-block | calc(calc(var(--spacing) * 1.25)) | .group-data-vertical\/tabs\:py-\[calc\(--spacing\(1\.25\)\)\]:is(:where(.group\/tabs):where([data-orientation=vertical]) *) | @layer utilities | 220406 |
| 间距 | margin-left | auto | .group-\[\.is-user\]\:ml-auto:is(:where(.group).is-user *) | @layer utilities | 220673 |
| 间距 | padding-inline | calc(var(--spacing) * 4) | .group-\[\.is-user\]\:px-4:is(:where(.group).is-user *) | @layer utilities | 220943 |
| 间距 | padding-block | calc(var(--spacing) * 3) | .group-\[\.is-user\]\:py-3:is(:where(.group).is-user *) | @layer utilities | 221039 |
| 间距 | margin-right | calc(var(--spacing) * 4) | .before\:mr-4:before | @layer utilities | 224505 |
| 间距 | padding | 1px | .after\:p-px:after | @layer utilities | 234471 |
| 间距 | margin-top | calc(var(--spacing) * 0) | .first\:mt-0:first-child | @layer utilities | 236347 |
| 间距 | margin-top | calc(var(--spacing) * 2.5) | .first\:mt-2\.5:first-child | @layer utilities | 236411 |
| 间距 | padding-top | calc(var(--spacing) * 0) | .first\:pt-0:first-child | @layer utilities | 236564 |
| 间距 | margin-bottom | calc(var(--spacing) * 0) | .last\:mb-0:last-child | @layer utilities | 236624 |
| 间距 | padding-bottom | calc(var(--spacing) * 0) | .last\:pb-0:last-child | @layer utilities | 236858 |
| 间距 | padding-right | calc(var(--spacing) * 1.5) | .has-data-\[icon\=inline-end\]\:pr-1\.5:has([data-icon=inline-end]) | @layer utilities | 262022 |
| 间距 | padding-right | calc(var(--spacing) * 2) | .has-data-\[icon\=inline-end\]\:pr-2:has([data-icon=inline-end]) | @layer utilities | 262128 |
| 间距 | padding-left | calc(var(--spacing) * 1.5) | .has-data-\[icon\=inline-start\]\:pl-1\.5:has([data-icon=inline-start]) | @layer utilities | 262239 |
| 间距 | padding-left | calc(var(--spacing) * 2) | .has-data-\[icon\=inline-start\]\:pl-2:has([data-icon=inline-start]) | @layer utilities | 262348 |
| 间距 | padding-right | calc(var(--spacing) * 18) | .has-data-\[slot\=alert-action\]\:pr-18:has([data-slot=alert-action]) | @layer utilities | 262547 |
| 间距 | padding-right | calc(var(--spacing) * 1) | .has-data-\[slot\=kbd\]\:pr-1:has([data-slot=kbd]) | @layer utilities | 262879 |
| 间距 | padding-right | calc(var(--spacing) * 1.5) | .has-data-\[slot\=kbd\]\:pr-1\.5:has([data-slot=kbd]) | @layer utilities | 262972 |
| 间距 | gap | calc(var(--spacing) * 2) | .has-\[\>\[data-slot\=button-group\]\]\:gap-2:has(>[data-slot=button-group]) | @layer utilities | 265201 |
| 间距 | margin-right | -.275rem | .has-\[\>button\]\:mr-\[-0\.275rem\]:has(>button) | @layer utilities | 265280 |
| 间距 | margin-left | -.275rem | .has-\[\>button\]\:ml-\[-0\.275rem\]:has(>button) | @layer utilities | 265352 |
| 间距 | padding-top | calc(var(--spacing) * 0) | .has-\[\>img\:first-child\]\:pt-0:has(>img:first-child) | @layer utilities | 265429 |
| 间距 | margin-right | -.275rem | .has-\[\>kbd\]\:mr-\[-0\.275rem\]:has(>kbd) | @layer utilities | 265510 |
| 间距 | margin-left | -.275rem | .has-\[\>kbd\]\:ml-\[-0\.275rem\]:has(>kbd) | @layer utilities | 265576 |
| 间距 | column-gap | calc(var(--spacing) * 1.5) | .has-\[\>svg\]\:gap-x-1\.5:has(>svg) | @layer utilities | 265714 |
| 间距 | padding | calc(var(--spacing) * 0) | .has-\[\>svg\]\:p-0:has(>svg) | @layer utilities | 265782 |
| 间距 | margin-inline | calc(var(--spacing) * 0) | .aria-\[orientation\=horizontal\]\:mx-0[aria-orientation=horizontal] | @layer utilities | 269294 |
| 间距 | margin-inline | calc(var(--spacing) * 6) | .aria-\[orientation\=horizontal\]\:mx-6[aria-orientation=horizontal] | @layer utilities | 269402 |
| 间距 | margin-block | calc(var(--spacing) * 0) | .aria-\[orientation\=vertical\]\:my-0[aria-orientation=vertical] | @layer utilities | 271012 |
| 间距 | margin-block | calc(var(--spacing) * 6) | .aria-\[orientation\=vertical\]\:my-6[aria-orientation=vertical] | @layer utilities | 271115 |
| 间距 | padding-left | calc(var(--spacing) * 7.5) | .data-inset\:pl-7\.5[data-inset] | @layer utilities | 272636 |
| 间距 | gap | calc(var(--spacing) * 0) | .data-\[composer-compact\=icon\]\:gap-0[data-composer-compact=icon] | @layer utilities | 273266 |
| 间距 | padding | calc(var(--spacing) * 0) | .data-\[composer-compact\=icon\]\:p-0[data-composer-compact=icon] | @layer utilities | 273361 |
| 间距 | gap | calc(var(--spacing) * 0) | .data-\[composer-compact\=true\]\:gap-0[data-composer-compact=true] | @layer utilities | 273691 |
| 间距 | padding | calc(var(--spacing) * 0) | .data-\[composer-compact\=true\]\:p-0[data-composer-compact=true] | @layer utilities | 273786 |
| 间距 | padding-inline | calc(var(--spacing) * 0) | .data-\[composer-compact\=true\]\:px-0[data-composer-compact=true] | @layer utilities | 273886 |
| 间距 | gap | calc(var(--spacing) * 3) | .data-\[size\=sm\]\:gap-3[data-size=sm] | @layer utilities | 277778 |
| 间距 | padding-block | calc(var(--spacing) * 3) | .data-\[size\=sm\]\:py-3[data-size=sm] | @layer utilities | 277846 |
| 间距 | margin-left | auto | :is(.\*\*\:data-\[slot\=accordion-trigger-icon\]\:ml-auto *)[data-slot=accordion-trigger-icon] | @layer utilities | 277980 |
| 间距 | padding-inline | calc(var(--spacing) * 1) | :is(.\*\*\:data-\[slot\=kbd\]\:px-1 *)[data-slot=kbd] | @layer utilities | 279896 |
| 间距 | gap | calc(var(--spacing) * 1.5) | :is(.\*\:data-\[slot\=select-value\]\:gap-1\.5>*)[data-slot=select-value] | @layer utilities | 280734 |
| 间距 | padding-top | calc(var(--spacing) * 3) | .data-\[state\=open\]\:pt-3[data-state=open] | @layer utilities | 285470 |
| 间距 | margin | -1px | .max-lg\:sr-only | @layer utilities | 292589 |
| 间距 | padding | 0 | .max-lg\:sr-only | @layer utilities | 292601 |
| 间距 | margin | calc(var(--spacing) * 1) | .max-lg\:m-1 | @layer utilities | 292658 |
| 间距 | margin-inline | auto | .max-lg\:mx-auto | @layer utilities | 292707 |
| 间距 | padding-inline | calc(var(--spacing) * 0) | .max-lg\:px-0 | @layer utilities | 293107 |
| 间距 | padding-inline | calc(var(--spacing) * 4) | .max-lg\:px-4 | @layer utilities | 293161 |
| 间距 | padding-top | calc(var(--spacing) * 3) | .max-lg\:pt-3 | @layer utilities | 293215 |
| 间距 | margin | -1px | .max-md\:sr-only | @layer utilities | 293380 |
| 间距 | padding | 0 | .max-md\:sr-only | @layer utilities | 293392 |
| 间距 | gap | calc(var(--spacing) * 0) | .max-md\:gap-0 | @layer utilities | 295196 |
| 间距 | gap | calc(var(--spacing) * 1) | .max-md\:gap-1 | @layer utilities | 295240 |
| 间距 | padding-inline | calc(var(--spacing) * 0) | .max-md\:px-0 | @layer utilities | 296156 |
| 间距 | padding-top | calc(var(--spacing) * 11) | .max-md\:pt-11 | @layer utilities | 296211 |
| 间距 | padding-right | calc(var(--spacing) * 20) | .max-md\:pr-20 | @layer utilities | 296264 |
| 间距 | padding | calc(var(--spacing) * 2) | .max-sm\:p-2 | @layer utilities | 297325 |
| 间距 | padding-inline | calc(var(--spacing) * 4) | .max-sm\:px-4 | @layer utilities | 297372 |
| 间距 | padding-top | calc(var(--spacing) * 2) | .max-sm\:pt-2 | @layer utilities | 297426 |
| 间距 | padding-bottom | calc(var(--spacing) * 5) | .max-sm\:pb-5 | @layer utilities | 297477 |
| 间距 | margin-top | calc(var(--spacing) * -1) | .sm\:-mt-1 | @layer utilities | 298018 |
| 间距 | margin-bottom | calc(var(--spacing) * 8) | .sm\:mb-8 | @layer utilities | 298065 |
| 间距 | margin-left | calc(var(--spacing) * 1) | .sm\:ml-1 | @layer utilities | 298114 |
| 间距 | margin-left | auto | .sm\:ml-auto | @layer utilities | 298164 |
| 间距 | gap | calc(var(--spacing) * 2) | .sm\:gap-2 | @layer utilities | 300782 |
| 间距 | gap | calc(var(--spacing) * 3) | .sm\:gap-3 | @layer utilities | 300822 |
| 间距 | gap | calc(var(--spacing) * 4) | .sm\:gap-4 | @layer utilities | 300862 |
| 间距 | column-gap | calc(var(--spacing) * 0) | .sm\:gap-x-0 | @layer utilities | 300904 |
| 间距 | padding | calc(var(--spacing) * 5) | .sm\:p-5 | @layer utilities | 301161 |
| 间距 | padding | calc(var(--spacing) * 6) | .sm\:p-6 | @layer utilities | 301203 |
| 间距 | padding | calc(var(--spacing) * 8) | .sm\:p-8 | @layer utilities | 301245 |
| 间距 | padding | calc(var(--spacing) * 10) | .sm\:p-10 | @layer utilities | 301288 |
| 间距 | padding-inline | calc(var(--spacing) * 6) | .sm\:px-6 | @layer utilities | 301332 |
| 间距 | padding-inline | calc(var(--spacing) * 10) | .sm\:px-10 | @layer utilities | 301383 |
| 间距 | padding-block | calc(var(--spacing) * 0) | .sm\:py-0 | @layer utilities | 301434 |
| 间距 | padding-bottom | calc(var(--spacing) * 24) | .sm\:pb-24 | @layer utilities | 301484 |
| 间距 | margin-top | calc(var(--spacing) * 0) | .md\:mt-0 | @layer utilities | 302243 |
| 间距 | gap | calc(var(--spacing) * 3) | .md\:gap-3 | @layer utilities | 303888 |
| 间距 | gap | calc(var(--spacing) * 4) | .md\:gap-4 | @layer utilities | 303928 |
| 间距 | padding | calc(var(--spacing) * 4) | .md\:p-4 | @layer utilities | 304150 |
| 间距 | padding | calc(var(--spacing) * 6) | .md\:p-6 | @layer utilities | 304192 |
| 间距 | padding-inline | calc(var(--spacing) * 2) | .md\:px-2 | @layer utilities | 304235 |
| 间距 | padding-inline | calc(var(--spacing) * 6) | .md\:px-6 | @layer utilities | 304285 |
| 间距 | padding-block | calc(var(--spacing) * 2) | .md\:py-2 | @layer utilities | 304335 |
| 间距 | padding-block | calc(var(--spacing) * 6) | .md\:py-6 | @layer utilities | 304384 |
| 间距 | padding-left | calc(var(--spacing) * 6.5) | .md\:pl-6\.5 | @layer utilities | 304436 |
| 间距 | gap | calc(var(--spacing) * 1) | .lg\:gap-1 | @layer utilities | 305832 |
| 间距 | padding | calc(var(--spacing) * 1) | .lg\:p-1 | @layer utilities | 305870 |
| 间距 | padding-inline | calc(var(--spacing) * 8) | .lg\:px-8 | @layer utilities | 305913 |
| 间距 | padding-bottom | calc(var(--spacing) * 10) | .lg\:pb-10 | @layer utilities | 305964 |
| 间距 | padding-inline | calc(var(--spacing) * 2) | .\@max-\[720px\]\/browser-canvas\:px-2 | @layer utilities | 306397 |
| 间距 | padding-left | calc(var(--spacing) * 2) | .\@max-\[720px\]\/browser-canvas\:pl-2 | @layer utilities | 306476 |
| 间距 | gap | calc(var(--spacing) * 1) | .\@max-\[640px\]\:gap-1 | @layer utilities | 306569 |
| 间距 | padding-inline | calc(var(--spacing) * 0) | .\@max-\[560px\]\/workspace-header\:px-0 | @layer utilities | 307083 |
| 间距 | gap | calc(var(--spacing) * 0) | .\@max-xl\/composer\:gap-0 | @layer utilities | 308046 |
| 间距 | padding | calc(var(--spacing) * 0) | .\@max-xl\/composer\:p-0 | @layer utilities | 308100 |
| 间距 | gap | calc(var(--spacing) * 0) | .\@max-sm\/composer\:gap-0 | @layer utilities | 308350 |
| 间距 | padding | calc(var(--spacing) * 0) | .\@max-sm\/composer\:p-0 | @layer utilities | 308404 |
| 间距 | margin-inline | calc(var(--spacing) * 6) | .\@min-\[800px\]\/conversation\:mx-6 | @layer utilities | 309840 |
| 间距 | padding-inline | calc(var(--spacing) * 3) | .\@min-\[9rem\]\/browser-address\:px-3 | @layer utilities | 310362 |
| 间距 | padding-inline | calc(var(--spacing) * 14) | .\@min-\[9rem\]\/browser-address\:not-focus\:px-14:not(:focus) | @layer utilities | 310465 |
| 间距 | padding-inline | calc(var(--spacing) * 6) | .\@md\/conversation\:px-6 | @layer utilities | 311227 |
| 间距 | padding-inline | var(--v4-message-inline-padding,24px) | .\@md\/conversation\:px-\[var\(--v4-message-inline-padding\,24px\)\] | @layer utilities | 311336 |
| 间距 | gap | calc(var(--spacing) * 1) | .\@xl\/composer\:gap-1 | @layer utilities | 312538 |
| 间距 | gap | calc(var(--spacing) * 2.5) | .\@xl\/source-server-devices\:gap-2\.5 | @layer utilities | 312655 |
| 间距 | padding-right | calc(var(--spacing) * 1.5) | .\@xl\/composer\:pr-1\.5 | @layer utilities | 312747 |
| 间距 | padding-left | calc(var(--spacing) * 2) | .\@xl\/composer\:pl-2 | @layer utilities | 312810 |
| 间距 | margin-inline | 1px | .data-horizontal\:mx-px:where([data-orientation=horizontal]) | @layer utilities | 338845 |
| 间距 | padding | 2px | .data-horizontal\:p-\[2px\]:where([data-orientation=horizontal]) | @layer utilities | 339322 |
| 间距 | margin-block | 1px | .data-vertical\:my-px:where([data-orientation=vertical]) | @layer utilities | 339391 |
| 间距 | padding | 2px | .data-vertical\:p-\[2px\]:where([data-orientation=vertical]) | @layer utilities | 339947 |
| 间距 | padding-right | calc(var(--spacing) * 1) | .data-vertical\:\!pr-1:where([data-orientation=vertical]) | @layer utilities | 340017 |
| 间距 | padding-left | calc(var(--spacing) * 0) | .data-vertical\:\!pl-0:where([data-orientation=vertical]) | @layer utilities | 340124 |
| 间距 | padding-inline | calc(var(--spacing) * 0) | .platform-linux-desktop\:px-0:where(.platform-linux-desktop,.platform-linux-desktop *) | @layer utilities | 341084 |
| 间距 | padding-inline | calc(var(--spacing) * 0) | .platform-mac-desktop\:px-0:where(.platform-mac-desktop,.platform-mac-desktop *) | @layer utilities | 342121 |
| 间距 | padding-inline | calc(var(--spacing) * 0) | .platform-windows-desktop\:px-0:where(.platform-windows-desktop,.platform-windows-desktop *) | @layer utilities | 343251 |
| 间距 | margin | 0 | .compact-web\:not-sr-only:where(:root:not(.platform-mac-desktop,.platform-windows-desktop,.platform-linux-desktop) *) | @layer utilities | 343845 |
| 间距 | padding | 0 | .compact-web\:not-sr-only:where(:root:not(.platform-mac-desktop,.platform-windows-desktop,.platform-linux-desktop) *) | @layer utilities | 343854 |
| 间距 | margin-inline | calc(var(--spacing) * 0) | .compact-web\:mx-0:where(:root:not(.platform-mac-desktop,.platform-windows-desktop,.platform-linux-desktop) *) | @layer utilities | 344008 |
| 间距 | gap | calc(var(--spacing) * 1) | .compact-web\:gap-1:where(:root:not(.platform-mac-desktop,.platform-windows-desktop,.platform-linux-desktop) *) | @layer utilities | 346235 |
| 间距 | gap | calc(var(--spacing) * 2) | .compact-web\:gap-2:where(:root:not(.platform-mac-desktop,.platform-windows-desktop,.platform-linux-desktop) *) | @layer utilities | 346376 |
| 间距 | column-gap | calc(var(--spacing) * 4) | .compact-web\:gap-x-4:where(:root:not(.platform-mac-desktop,.platform-windows-desktop,.platform-linux-desktop) *) | @layer utilities | 346848 |
| 间距 | row-gap | calc(var(--spacing) * 3) | .compact-web\:gap-y-3:where(:root:not(.platform-mac-desktop,.platform-windows-desktop,.platform-linux-desktop) *) | @layer utilities | 346998 |
| 间距 | padding-inline | calc(var(--spacing) * 1) | .compact-web\:px-1:where(:root:not(.platform-mac-desktop,.platform-windows-desktop,.platform-linux-desktop) *) | @layer utilities | 347776 |
| 间距 | padding-inline | calc(var(--spacing) * 2.5) | .compact-web\:px-2\.5:where(:root:not(.platform-mac-desktop,.platform-windows-desktop,.platform-linux-desktop) *) | @layer utilities | 347930 |
| 间距 | padding-block | calc(var(--spacing) * 1.5) | .compact-web\:py-1\.5:where(:root:not(.platform-mac-desktop,.platform-windows-desktop,.platform-linux-desktop) *) | @layer utilities | 348086 |
| 间距 | padding-top | calc(var(--spacing) * 0) | .compact-web\:pt-0:where(:root:not(.platform-mac-desktop,.platform-windows-desktop,.platform-linux-desktop) *) | @layer utilities | 348238 |
| 间距 | padding-right | calc(var(--spacing) * 0) | .compact-web\:pr-0:where(:root:not(.platform-mac-desktop,.platform-windows-desktop,.platform-linux-desktop) *) | @layer utilities | 348386 |
| 间距 | padding-bottom | calc(var(--spacing) * 0) | .compact-web\:pb-0:where(:root:not(.platform-mac-desktop,.platform-windows-desktop,.platform-linux-desktop) *) | @layer utilities | 348536 |
| 间距 | padding-left | calc(var(--spacing) * 2) | .compact-web\:pl-2:where(:root:not(.platform-mac-desktop,.platform-windows-desktop,.platform-linux-desktop) *) | @layer utilities | 348687 |
| 间距 | padding-inline | calc(var(--spacing) * 1) | .\[\&_\[data-position\=popper\]\]\:px-1 [data-position=popper] | @layer utilities | 351136 |
| 间距 | padding-top | calc(var(--spacing) * 1) | .\[\&_\[data-reasoning-content\]\>div\>div\]\:pt-1 [data-reasoning-content]>div>div | @layer utilities | 351498 |
| 间距 | margin-left | calc(var(--spacing) * 0) | .\[\&_\[data-reasoning-scroll-mask\]\]\:ml-0 [data-reasoning-scroll-mask] | @layer utilities | 351609 |
| 间距 | padding-left | calc(var(--spacing) * 0) | .\[\&_\[data-reasoning-scroll-mask\]\]\:pl-0 [data-reasoning-scroll-mask] | @layer utilities | 351861 |
| 间距 | padding | calc(var(--spacing) * 0) | .\[\&_\[data-slot\=command-input-wrapper\]\]\:p-0 [data-slot=command-input-wrapper] | @layer utilities | 352241 |
| 间距 | padding-right | calc(var(--spacing) * 6) | .\[\&_\[data-slot\=dropdown-menu-item\]\]\:pr-6 [data-slot=dropdown-menu-item] | @layer utilities | 352455 |
| 间距 | margin-block | calc(var(--spacing) * 1.5) | .\[\&_ol\]\:my-1\.5 ol | @layer utilities | 355283 |
| 间距 | margin-block | calc(var(--spacing) * 0) | .\[\&_p\]\:my-0 p | @layer utilities | 355341 |
| 间距 | margin-top | calc(var(--spacing) * 2) | .\[\&_p\+p\]\:mt-2 p+p | @layer utilities | 355808 |
| 间距 | margin-bottom | calc(var(--spacing) * 4) | .\[\&_p\:not\(\:last-child\)\]\:mb-4 p:not(:last-child) | @layer utilities | 355900 |
| 间距 | margin-block | calc(var(--spacing) * 1.5) | .\[\&_ul\]\:my-1\.5 ul | @layer utilities | 358373 |
| 间距 | margin-top | calc(var(--spacing) * 3) | .\[\&\+section\]\:mt-3+section | @layer utilities | 358444 |
| 间距 | padding-top | calc(var(--spacing) * 3) | .\[\&\+section\]\:pt-3+section | @layer utilities | 358680 |
| 间距 | padding-bottom | calc(var(--spacing) * 2) | .\[\.border-b\]\:pb-2.border-b | @layer utilities | 359197 |
| 间距 | padding-bottom | calc(var(--spacing) * 4) | .\[\.border-b\]\:pb-4.border-b | @layer utilities | 359268 |
| 间距 | padding-bottom | calc(var(--spacing) * 3) | .group-data-\[size\=sm\]\/card\:\[\.border-b\]\:pb-3:is(:where(.group\/card)[data-size=sm] *).border-b | @layer utilities | 359411 |
| 间距 | padding-top | calc(var(--spacing) * 2) | .\[\.border-t\]\:pt-2.border-t | @layer utilities | 359482 |
| 间距 | padding-top | calc(var(--spacing) * 4) | .\[\.border-t\]\:pt-4.border-t | @layer utilities | 359550 |
| 间距 | padding-top | calc(var(--spacing) * 3) | .group-data-\[size\=sm\]\/card\:\[\.border-t\]\:pt-3:is(:where(.group\/card)[data-size=sm] *).border-t | @layer utilities | 359690 |
| 间距 | padding-inline | calc(var(--spacing) * 2) | :is(.\*\*\:\[\[cmdk-group-heading\]\]\:px-2 *)[cmdk-group-heading] | @layer utilities | 359794 |
| 间距 | padding-inline | calc(var(--spacing) * 2.5) | :is(.\*\*\:\[\[cmdk-group-heading\]\]\:px-2\.5 *)[cmdk-group-heading] | @layer utilities | 359904 |
| 间距 | padding-inline | calc(var(--spacing) * 3) | :is(.\*\*\:\[\[cmdk-group-heading\]\]\:px-3 *)[cmdk-group-heading] | @layer utilities | 360013 |
| 间距 | padding-block | calc(var(--spacing) * 1.5) | :is(.\*\*\:\[\[cmdk-group-heading\]\]\:py-1\.5 *)[cmdk-group-heading] | @layer utilities | 360123 |
| 间距 | padding-block | calc(var(--spacing) * 2) | :is(.\*\*\:\[\[cmdk-group-heading\]\]\:py-2 *)[cmdk-group-heading] | @layer utilities | 360231 |
| 间距 | gap | calc(var(--spacing) * 2) | :is(.\*\:\[span\]\:last\:gap-2>*):is(span):last-child | @layer utilities | 362397 |
| 间距 | margin-top | calc(var(--spacing) * 5) | .\[\&\>\*\+\*\:not\(\[data-slot\=\'collapsible-content\'\]\)\]\:mt-5>*+:not([data-slot=collapsible-content]) | @layer utilities | 363617 |
| 间距 | margin-top | calc(var(--spacing) * 0) | .\[\&\>\*\:first-child\]\:mt-0>:first-child | @layer utilities | 363697 |
| 间距 | margin-bottom | calc(var(--spacing) * 0) | .\[\&\>\*\:last-child\]\:mb-0>:last-child | @layer utilities | 363775 |
| 间距 | margin-block | calc(var(--spacing) * 0) | .\[\&\>\[data-image-thumbnail-trigger\]\]\:my-0>[data-image-thumbnail-trigger] | @layer utilities | 365476 |
| 间距 | margin-top | calc(var(--spacing) * -2) | .\[\&\>\[data-zcode-chat-loading-slot\]\:not\(\:first-child\)\]\:-mt-2>[data-zcode-chat-loading-slot]:not(:first-child) | @layer utilities | 367717 |
| 间距 | margin-top | calc(var(--spacing) * 3) | .\[\&\>\[data-zcode-chat-loading-slot\]\:not\(\:first-child\)\]\:mt-3>[data-zcode-chat-loading-slot]:not(:first-child) | @layer utilities | 367873 |
| 间距 | padding-bottom | calc(var(--spacing) * 0) | .\[\&\>div\]\:pb-0>div,.last\:\[\&\>div\]\:pb-0:last-child>div | @layer utilities | 368420 |
| 间距 | padding | 1px | .\[\&\>img\]\:p-px>img | @layer utilities | 369504 |
| 间距 | padding-top | calc(var(--spacing) * 3) | .has-\[\>\[data-align\=block-end\]\]\:\[\&\>input\]\:pt-3:has(>[data-align=block-end])>input | @layer utilities | 370038 |
| 间距 | padding-bottom | calc(var(--spacing) * 3) | .has-\[\>\[data-align\=block-start\]\]\:\[\&\>input\]\:pb-3:has(>[data-align=block-start])>input | @layer utilities | 370172 |
| 间距 | padding-right | calc(var(--spacing) * 1.5) | .has-\[\>\[data-align\=inline-end\]\]\:\[\&\>input\]\:pr-1\.5:has(>[data-align=inline-end])>input | @layer utilities | 370310 |
| 间距 | padding-left | calc(var(--spacing) * 1.5) | .has-\[\>\[data-align\=inline-start\]\]\:\[\&\>input\]\:pl-1\.5:has(>[data-align=inline-start])>input | @layer utilities | 370453 |
| 间距 | margin-block | calc(var(--spacing) * 0) | .\[\&\>p\]\:my-0>p | @layer utilities | 370512 |
| 间距 | margin-top | calc(var(--spacing) * 4) | .\[\@media\(max-height\:740px\)\]\:mt-4 | @layer utilities | 373935 |
| 间距 | margin-top | calc(var(--spacing) * 5) | .\[\@media\(max-height\:740px\)\]\:mt-5 | @layer utilities | 374011 |
| 间距 | gap | calc(var(--spacing) * 1) | .\[\@media\(max-height\:740px\)\]\:gap-1 | @layer utilities | 374242 |
| 间距 | gap | calc(var(--spacing) * 2) | .\[\@media\(max-height\:740px\)\]\:gap-2 | @layer utilities | 374312 |
| 间距 | padding-block | calc(var(--spacing) * 2) | .\[\@media\(max-height\:740px\)\]\:py-2 | @layer utilities | 374381 |
| 间距 | padding-top | calc(var(--spacing) * 10) | .\[\@media\(max-height\:740px\)\]\:pt-10 | @layer utilities | 374461 |
| 间距 | padding-left | calc(var(--spacing) * 6) | li .\[li_\&\]\:pl-6 | @layer utilities | 375230 |
| 间距 | margin | 0 | .xterm .xterm-helper-textarea |  | 378118 |
| 间距 | padding | 0 | .xterm .xterm-helper-textarea |  | 378127 |
| 间距 | padding | 0 | .katex .katex-mathml |  | 391527 |
| 间距 | margin-right | -2px | .katex .vlist-t2 |  | 393208 |
| 间距 | margin-left | -50% | .katex .clap>.inner>span |  | 394230 |
| 间距 | margin-right | 50% | .katex .clap>.inner>span |  | 394247 |
| 间距 | margin-left | .277778em | .katex .sqrt>.root |  | 394565 |
| 间距 | margin-right | -.555556em | .katex .sqrt>.root |  | 394587 |
| 间距 | padding | 0 .5em | .katex .x-arrow-pad |  | 408151 |
| 间距 | padding | 0 .55556em 0 .27778em | .katex .cd-arrow-pad |  | 408187 |
| 间距 | padding | 0 .3em | .katex .boxpad |  | 408295 |
| 间距 | padding | 0 .2em | .katex .cancel-pad |  | 408401 |
| 间距 | margin-left | -.2em | .katex .cancel-lap |  | 408435 |
| 间距 | margin-right | -.2em | .katex .cancel-lap |  | 408453 |
| 间距 | margin-right | .03889em | .katex .angl |  | 408622 |
| 间距 | padding | 0 .03889em | .katex .anglpad |  | 408660 |
| 间距 | margin | 1em 0 | .katex-display |  | 409177 |
| 间距 | padding-left | 2em | .katex-display.fleqn>.katex |  | 409515 |
| 间距 | gap | 4px | .highspeed-sidebar-share-card__model |  | 419673 |
| 间距 | gap | 4px | .highspeed-sidebar-share-card__view |  | 420858 |
| 间距 | padding | 1px 6px | .highspeed-sidebar-share-card__view |  | 420866 |
| 间距 | padding | 0 | .highspeed-share-dialog__content |  | 421281 |
| 间距 | padding | 24px | .highspeed-share-dialog__card |  | 421796 |
| 间距 | gap | 12px | .highspeed-share-dialog__header |  | 422391 |
| 间距 | gap | 8px | .highspeed-share-dialog__brand |  | 422481 |
| 间距 | padding | 4px 0 | .highspeed-share-dialog__brand |  | 422501 |
| 间距 | padding | 1px 6px | .highspeed-share-dialog__pill |  | 423408 |
| 间距 | margin | -6px -6px 0 0 | .highspeed-share-dialog__close |  | 423507 |
| 间距 | gap | 10px | .highspeed-share-dialog__metric |  | 423878 |
| 间距 | margin-top | 12px | .highspeed-share-dialog__metric |  | 423887 |
| 间距 | margin-top | 16px | .highspeed-share-dialog__stats |  | 424551 |
| 间距 | padding-top | 24px | .highspeed-share-dialog__stats |  | 424567 |
| 间距 | gap | 12px | .highspeed-share-dialog__stats-header |  | 424818 |
| 间距 | gap | 6px | .highspeed-share-dialog__stats-label,.highspeed-share-dialog__saved |  | 424927 |
| 间距 | margin-top | 6px | .highspeed-share-dialog__chart |  | 425260 |
| 间距 | gap | 12px | .highspeed-share-dialog__actions |  | 426324 |
| 间距 | margin-top | 32px | .highspeed-share-dialog__actions |  | 426333 |
| 间距 | gap | 6px | .highspeed-share-dialog__url |  | 426810 |
| 间距 | padding | 0 6px 0 12px | .highspeed-share-dialog__url |  | 426818 |
| 间距 | gap | 6px | .highspeed-share-dialog__download |  | 427624 |
| 间距 | padding | 0 12px | .highspeed-share-dialog__download |  | 427632 |
| 间距 | padding | 16px | .highspeed-share-dialog__card | @media (width<=480px) | 428801 |
| 间距 | gap | 8px | .highspeed-share-dialog__metric | @media (width<=480px) | 428846 |
| 间距 | margin-top | 22px | .highspeed-share-dialog__stats | @media (width<=480px) | 428885 |
| 间距 | padding-top | 12px | .highspeed-share-dialog__stats | @media (width<=480px) | 428901 |
| 间距 | margin | 0 | body |  | 429877 |
| 间距 | margin-inline | auto | :is(.platform-mac-desktop,.platform-windows-desktop,.platform-linux-desktop) .v4-conversation-inset |  | 462049 |
| 间距 | margin | -1.5px 0 0 -1.5px | .zcode-reaction-burst:after |  | 465949 |
| 间距 | margin-left | -5px | .wf-more-deck>*+* |  | 474227 |
| 间距 | margin-left | -2px | .wf-more-row:hover .wf-more-deck>*+*,.wf-more-row:focus-visible .wf-more-deck>*+* |  | 474326 |
| 间距 | padding | 22px 26px | .wf-preview-doc |  | 476234 |
| 间距 | padding-top | 12px | [data-conversation-work-items]>*+* |  | 487216 |
| 间距 | padding-top | 0 | [data-conversation-work-items=group]>:is(.summary-hover-text,:has(.summary-hover-text)):not([data-consecutive-summary-group])+:is(.summary-hover-text,:has(.s... |  | 487448 |
| 边框宽度 | border-top-width | 1px | hr | @layer base | 25597 |
| 边框宽度 | border-width | 0 | .sr-only | @layer utilities | 30441 |
| 边框宽度 | border-top-width | 1px | .prose :where(hr):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 39802 |
| 边框宽度 | border-width | 0 | .prose :where(pre code):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 43785 |
| 边框宽度 | border-bottom-width | 1px | .prose :where(thead):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 44253 |
| 边框宽度 | border-bottom-width | 1px | .prose :where(tbody tr):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 44632 |
| 边框宽度 | border-bottom-width | 0 | .prose :where(tbody tr:last-child):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 44791 |
| 边框宽度 | border-top-width | 1px | .prose :where(tfoot):not(:where([class~=not-prose],[class~=not-prose] *)) | @layer utilities | 44988 |
| 边框宽度 | border-top-width | calc(1px * var(--tw-divide-y-reverse)) | :where(.divide-y>:not(:last-child)) | @layer utilities | 96277 |
| 边框宽度 | border-bottom-width | calc(1px * calc(1 - var(--tw-divide-y-reverse))) | :where(.divide-y>:not(:last-child)) | @layer utilities | 96333 |
| 边框宽度 | border-width | 0 | .\!border-0 | @layer utilities | 100600 |
| 边框宽度 | border-width | 1px | .border | @layer utilities | 100669 |
| 边框宽度 | border-width | 0 | .border-0 | @layer utilities | 100732 |
| 边框宽度 | border-width | 2px | .border-2 | @layer utilities | 100793 |
| 边框宽度 | border-width | .5px | .border-\[0\.5px\] | @layer utilities | 100865 |
| 边框宽度 | border-width | 1.5px | .border-\[1\.5px\] | @layer utilities | 100938 |
| 边框宽度 | border-width | 1.33px | .border-\[1\.33px\] | @layer utilities | 101013 |
| 边框宽度 | border-block-width | 1px | .border-y | @layer utilities | 101085 |
| 边框宽度 | border-top-width | 1px | .border-t | @layer utilities | 101158 |
| 边框宽度 | border-top-width | .5px | .border-t-\[0\.5px\] | @layer utilities | 101240 |
| 边框宽度 | border-right-width | 1px | .border-r | @layer utilities | 101314 |
| 边框宽度 | border-right-width | 0 | .border-r-0 | @layer utilities | 101391 |
| 边框宽度 | border-bottom-width | 1px | .border-b | @layer utilities | 101465 |
| 边框宽度 | border-bottom-width | 0 | .border-b-0 | @layer utilities | 101544 |
| 边框宽度 | border-bottom-width | 2px | .border-b-2 | @layer utilities | 101621 |
| 边框宽度 | border-bottom-width | 1.5px | .border-b-\[1\.5px\] | @layer utilities | 101709 |
| 边框宽度 | border-left-width | 1px | .border-l | @layer utilities | 101786 |
| 边框宽度 | border-left-width | 0 | .border-l-0 | @layer utilities | 101861 |
| 边框宽度 | border-left-width | 2px | .border-l-2 | @layer utilities | 101934 |
| 边框宽度 | border-left-width | 4px | .border-l-4 | @layer utilities | 102009 |
| 边框宽度 | border-bottom-width | 1px | .not-last\:border-b:not(:last-child) | @layer utilities | 204133 |
| 边框宽度 | border-width | 0 | .file\:border-0::file-selector-button | @layer utilities | 222751 |
| 边框宽度 | border-width | 1px | .before\:border:before | @layer utilities | 225579 |
| 边框宽度 | border-left-width | 1px | .before\:border-l:before | @layer utilities | 225688 |
| 边框宽度 | border-width | 1px | .after\:border:after | @layer utilities | 232419 |
| 边框宽度 | border-right-width | 1px | .after\:border-r:after | @layer utilities | 232527 |
| 边框宽度 | border-bottom-width | 1px | .after\:border-b:after | @layer utilities | 232642 |
| 边框宽度 | border-top-width | 0 | .first\:border-t-0:first-child | @layer utilities | 236520 |
| 边框宽度 | border-width | 0 | .last\:border-0:last-child | @layer utilities | 236726 |
| 边框宽度 | border-bottom-width | 0 | .last\:border-b-0:last-child | @layer utilities | 236813 |
| 边框宽度 | border-width | 0 | .max-lg\:sr-only | @layer utilities | 292553 |
| 边框宽度 | border-top-width | 1px | .max-lg\:border-t | @layer utilities | 293016 |
| 边框宽度 | border-width | 0 | .max-md\:sr-only | @layer utilities | 293344 |
| 边框宽度 | border-width | 0 | .max-md\:border-0 | @layer utilities | 295410 |
| 边框宽度 | border-inline-width | 0 | .max-md\:border-x-0 | @layer utilities | 295488 |
| 边框宽度 | border-top-width | 1px | .max-md\:border-t | @layer utilities | 295568 |
| 边框宽度 | border-bottom-width | 0 | .max-md\:\!border-b-0 | @layer utilities | 295664 |
| 边框宽度 | border-bottom-width | 1px | .max-md\:border-b | @layer utilities | 295757 |
| 边框宽度 | border-bottom-width | 0 | .max-md\:border-b-0 | @layer utilities | 295844 |
| 边框宽度 | border-left-width | 1px | .max-md\:border-l | @layer utilities | 295925 |
| 边框宽度 | border-left-width | 0 | .max-md\:border-l-0 | @layer utilities | 296008 |
| 边框宽度 | border-width | 1px | .sm\:border | @layer utilities | 301067 |
| 边框宽度 | border-width | 1px | .md\:border | @layer utilities | 304124 |
| 边框宽度 | border-top-width | 0 | .compact-web\:border-t-0:where(:root:not(.platform-mac-desktop,.platform-windows-desktop,.platform-linux-desktop) *) | @layer utilities | 347468 |
| 边框宽度 | border-left-width | 1px | .compact-web\:border-l:where(:root:not(.platform-mac-desktop,.platform-windows-desktop,.platform-linux-desktop) *) | @layer utilities | 347643 |
| 边框宽度 | border-left-width | 0 | .\[\&_\[data-reasoning-scroll-mask\]\]\:border-l-0 [data-reasoning-scroll-mask] | @layer utilities | 351767 |
| 边框宽度 | border-bottom-width | 0 | .\[\&_\[data-slot\=command-input-wrapper\]\]\:border-b-0 [data-slot=command-input-wrapper] | @layer utilities | 352135 |
| 边框宽度 | border-top-width | 1px | .\[\&\+section\]\:border-t+section | @layer utilities | 358555 |
| 边框宽度 | border-top-width | 0 | .\[\&\>\*\:not\(\:first-child\)\]\:border-t-0>:not(:first-child) | @layer utilities | 364675 |
| 边框宽度 | border-left-width | 0 | .\[\&\>\*\:not\(\:first-child\)\]\:border-l-0>:not(:first-child) | @layer utilities | 364800 |
| 边框宽度 | border-bottom-width | 0 | .last\:\[\&\>td\]\:border-b-0:last-child>td | @layer utilities | 373456 |
| 边框宽度 | border-bottom-width | .08em | .katex .sout |  | 408511 |
| 边框宽度 | border-width | 0 | [data-v4-user-input-bubble] |  | 486856 |

## 附录 E — 插件 src/client 几何实现逐条

### E1 属性声明（616 条）

| 文件 | 行 | 属性 | 值 |
|---|---:|---|---|
| src/client/ConnectorsSection.tsx | 25 | margin | 0 |
| src/client/ConnectorsSection.tsx | 25 | margin | 6px 0 var(--dcu-space-4) |
| src/client/ConnectorsSection.tsx | 25 | border-radius | var(--dsw-radius-xl) |
| src/client/ConnectorsSection.tsx | 25 | border-radius | var(--dsw-radius-xl) |
| src/client/ConnectorsSection.tsx | 25 | padding | 12px |
| src/client/ConnectorsSection.tsx | 25 | gap | 8px |
| src/client/ConnectorsSection.tsx | 25 | margin | var(--dcu-space-1) 0 var(--dcu-space-2) |
| src/client/ConnectorsSection.tsx | 25 | padding | var(--dcu-space-1) 0 0 24px |
| src/client/ConnectorsSection.tsx | 25 | margin-top | 1px |
| src/client/ConnectorsSection.tsx | 25 | padding | 20px 8px |
| src/client/ConnectorsSection.tsx | 27 | gap | 12px |
| src/client/ConnectorsSection.tsx | 27 | padding | 0 12px |
| src/client/ConnectorsSection.tsx | 28 | border-radius | var(--dsw-radius-md) |
| src/client/ConnectorsSection.tsx | 29 | border-radius | var(--dsw-radius-sm) |
| src/client/CodexSidebar.tsx | 113 | inset | 0 |
| src/client/CodexSidebar.tsx | 113 | box-shadow | inset 0 1px 0 rgba(255,255,255,calc(var(--we-sidebar-sheen,1)*.32)),inset 0 -1px 0 rgba(255,255,255,calc(var(--we-sidebar-sheen,1)*.08)),inset 0 0 0 .5px rgba(255,255,255,calc(var(--we-sidebar-sheen,1)*.06)) |
| src/client/CodexSidebar.tsx | 118 | column-gap | 8px |
| src/client/CodexSidebar.tsx | 118 | padding | calc((var(--dcu-header-height,48px) - 32px)/2) 8px calc((var(--dcu-header-height,48px) - 32px)/2) 12px |
| src/client/CodexSidebar.tsx | 118 | padding | 0 |
| src/client/CodexSidebar.tsx | 118 | column-gap | 4px |
| src/client/CodexSidebar.tsx | 119 | border-radius | var(--dsw-radius-lg) |
| src/client/CodexSidebar.tsx | 119 | margin | 0 |
| src/client/CodexSidebar.tsx | 119 | padding | 0 |
| src/client/CodexSidebar.tsx | 119 | border-radius | var(--dsw-radius-lg) |
| src/client/CodexSidebar.tsx | 123 | padding | 0 8px 8px |
| src/client/CodexSidebar.tsx | 123 | gap | 4px |
| src/client/CodexSidebar.tsx | 123 | column-gap | 8px |
| src/client/CodexSidebar.tsx | 123 | padding | 0 10px |
| src/client/CodexSidebar.tsx | 123 | border-radius | var(--dsw-radius-lg) |
| src/client/CodexSidebar.tsx | 124 | gap | 1px |
| src/client/CodexSidebar.tsx | 124 | padding | 0 6px |
| src/client/CodexSidebar.tsx | 124 | border-radius | var(--dsw-radius-md) |
| src/client/CodexSidebar.tsx | 125 | inset | 0 |
| src/client/CodexSidebar.tsx | 125 | gap | 1px |
| src/client/CodexSidebar.tsx | 125 | margin | 1px 0 4px 24px |
| src/client/CodexSidebar.tsx | 125 | left | -12px |
| src/client/CodexSidebar.tsx | 125 | top | 0 |
| src/client/CodexSidebar.tsx | 125 | bottom | 4px |
| src/client/CodexSidebar.tsx | 125 | padding | 0 10px |
| src/client/CodexSidebar.tsx | 125 | border-radius | var(--dsw-radius-lg) |
| src/client/CodexSidebar.tsx | 126 | margin-top | 8px |
| src/client/CodexSidebar.tsx | 126 | padding-top | 4px |
| src/client/CodexSidebar.tsx | 126 | padding-top | 0 |
| src/client/CodexSidebar.tsx | 126 | gap | 2px |
| src/client/CodexSidebar.tsx | 126 | margin | 0 8px 8px |
| src/client/CodexSidebar.tsx | 126 | padding | 3px |
| src/client/CodexSidebar.tsx | 126 | border-radius | var(--dsw-radius-lg) |
| src/client/CodexSidebar.tsx | 126 | border-radius | 0 |
| src/client/CodexSidebar.tsx | 126 | padding | 0 6px |
| src/client/CodexSidebar.tsx | 126 | box-shadow | none |
| src/client/CodexSidebar.tsx | 126 | margin | 0 8px 8px |
| src/client/CodexSidebar.tsx | 126 | padding | 2px |
| src/client/CodexSidebar.tsx | 126 | border-radius | var(--dsw-radius-lg) |
| src/client/CodexSidebar.tsx | 126 | border-radius | 0 |
| src/client/CodexSidebar.tsx | 126 | padding | 0 10px |
| src/client/CodexSidebar.tsx | 126 | box-shadow | none |
| src/client/CodexSidebar.tsx | 126 | padding-right | 8px |
| src/client/CodexSidebar.tsx | 126 | padding-right | 8px |
| src/client/CodexSidebar.tsx | 129 | gap | 4px |
| src/client/CodexSidebar.tsx | 129 | padding | 12px 8px |
| src/client/CodexSidebar.tsx | 129 | box-shadow | 0 -8px 12px -8px rgba(0,0,0,.10) |
| src/client/CodexSidebar.tsx | 132 | box-shadow | 0 -8px 12px -8px rgba(0,0,0,.18) |
| src/client/CodexSidebar.tsx | 134 | gap | 4px |
| src/client/CodexSidebar.tsx | 135 | margin-top | 2px |
| src/client/CodexSidebar.tsx | 137 | gap | 2px |
| src/client/CodexSidebar.tsx | 137 | padding | 6px 8px 2px |
| src/client/CodexSidebar.tsx | 137 | border-radius | 0 |
| src/client/CodexSidebar.tsx | 137 | box-shadow | none |
| src/client/CodexSidebar.tsx | 138 | gap | 8px |
| src/client/CodexSidebar.tsx | 145 | padding-left | 0 |
| src/client/CodexSidebar.tsx | 145 | padding-right | 0 |
| src/client/CodexSidebar.tsx | 145 | margin-left | -8px |
| src/client/CodexSidebar.tsx | 147 | margin-left | auto |
| src/client/CodexSidebar.tsx | 147 | margin-right | auto |
| src/client/CodexSidebar.tsx | 153 | gap | 6px |
| src/client/CodexSidebar.tsx | 153 | margin-top | 4px |
| src/client/CodexSidebar.tsx | 163 | left | 0 |
| src/client/CodexSidebar.tsx | 163 | top | calc(var(--dcu-sidebar-top-clearance,0px) + (var(--dcu-header-height,40px) - 32px)/2) |
| src/client/CodexSidebar.tsx | 163 | bottom | 8px |
| src/client/CodexSidebar.tsx | 164 | margin | 0 |
| src/client/CodexSidebar.tsx | 164 | padding | 0 |
| src/client/CodexSidebar.tsx | 164 | border-radius | var(--dsw-radius-lg) |
| src/client/CodexSidebar.tsx | 170 | padding-top | var(--dcu-sidebar-top-clearance) |
| src/client/CodexSidebar.tsx | 171 | padding-top | calc(var(--dcu-sidebar-top-clearance,0px) + (var(--dcu-header-height,40px) - 32px)/2) |
| src/client/CodexSidebar.tsx | 191 | margin | 0 8px 8px |
| src/client/CodexSidebar.tsx | 191 | border-radius | var(--dsw-radius-lg) |
| src/client/CodexSidebar.tsx | 191 | padding | 8px |
| src/client/CodexSidebar.tsx | 193 | inset | 0 |
| src/client/CodexSidebar.tsx | 193 | padding | 72px 20px |
| src/client/CodexSidebar.tsx | 193 | gap | 16px |
| src/client/CodexSidebar.tsx | 193 | border-radius | var(--dsw-radius-2xl) |
| src/client/CodexSidebar.tsx | 193 | padding | 2px |
| src/client/CodexSidebar.tsx | 193 | box-shadow | var(--dcu-tip-shadow) |
| src/client/CodexSidebar.tsx | 194 | margin-bottom | 0 |
| src/client/CodexSidebar.tsx | 194 | border-radius | 9999px |
| src/client/CodexSidebar.tsx | 194 | padding | 0 10px |
| src/client/CodexSidebar.tsx | 194 | padding | 0 |
| src/client/CodexSidebar.tsx | 194 | padding | 6px 0 |
| src/client/CodexSidebar.tsx | 194 | padding | 0 10px 6px |
| src/client/CodexSidebar.tsx | 194 | gap | 12px |
| src/client/CodexSidebar.tsx | 194 | border-radius | var(--dsw-radius-lg) |
| src/client/CodexSidebar.tsx | 194 | padding | 4px 10px |
| src/client/CodexSidebar.tsx | 198 | gap | 12px |
| src/client/CodexSidebar.tsx | 198 | margin-top | 8px |
| src/client/CodexSidebar.tsx | 198 | padding | 8px 8px 2px |
| src/client/CodexSidebar.tsx | 199 | gap | 2px |
| src/client/CodexSidebar.tsx | 200 | padding | 0 6px |
| src/client/CodexSidebar.tsx | 200 | border-radius | var(--dsw-radius-md) |
| src/client/CodexSidebar.tsx | 202 | padding | 20px 16px |
| src/client/CodexSidebar.tsx | 209 | padding | 12px |
| src/client/CodexSidebar.tsx | 209 | gap | 12px |
| src/client/CodexSidebar.tsx | 209 | border-radius | var(--dsw-radius-2xl) |
| src/client/CodexSidebar.tsx | 209 | box-shadow | var(--dcu-composer-shadow) |
| src/client/CodexSidebar.tsx | 211 | border-width | 1px |
| src/client/CodexSidebar.tsx | 213 | margin-bottom | -6px |
| src/client/CodexSidebar.tsx | 215 | margin-right | 0 |
| src/client/CodexSidebar.tsx | 217 | padding | 0 |
| src/client/CodexSidebar.tsx | 218 | inset | 0 0 auto |
| src/client/CodexSidebar.tsx | 220 | padding | 0 |
| src/client/CodexSidebar.tsx | 220 | gap | var(--dcu-space-1) |
| src/client/CodexSidebar.tsx | 221 | gap | 4px |
| src/client/CodexSidebar.tsx | 222 | gap | 4px |
| src/client/CodexSidebar.tsx | 227 | border-radius | var(--dsw-radius-lg) |
| src/client/CodexSidebar.tsx | 250 | border-radius | var(--dsw-radius-lg) |
| src/client/CodexSidebar.tsx | 254 | border-radius | var(--dsw-radius-lg)!important |
| src/client/CodexSidebar.tsx | 275 | right | auto!important |
| src/client/CodexSidebar.tsx | 275 | left | max(2px,calc(2px - (var(--dsh-composer-side-clearance) + 16px)))!important |
| src/client/CodexSidebar.tsx | 275 | margin-left | 10px |
| src/client/CodexSidebar.tsx | 280 | top | var(--dcu-rail-top-anchor) |
| src/client/CodexSidebar.tsx | 308 | left | 0 |
| src/client/CodexSidebar.tsx | 309 | right | auto |
| src/client/CodexSidebar.tsx | 312 | border-radius | var(--dsw-radius-full,999px) |
| src/client/CodexSidebar.tsx | 330 | top | var(--dcu-preview-top,0px)!important |
| src/client/CodexSidebar.tsx | 332 | left | 44px!important |
| src/client/CodexSidebar.tsx | 361 | margin-top | var(--dcu-preview-gap) |
| src/client/AboutSection.tsx | 37 | margin | 0 |
| src/client/AboutSection.tsx | 37 | margin | 6px 0 var(--dcu-space-6) |
| src/client/AboutSection.tsx | 37 | margin | 24px 0 8px |
| src/client/AboutSection.tsx | 37 | margin | 0 |
| src/client/AboutSection.tsx | 37 | padding-left | 20px |
| src/client/AboutSection.tsx | 37 | gap | 12px |
| src/client/AboutSection.tsx | 37 | margin-top | 24px |
| src/client/AboutSection.tsx | 37 | margin | 0 |
| src/client/AboutSection.tsx | 37 | margin-bottom | var(--dcu-space-3) |
| src/client/AboutSection.tsx | 37 | border-radius | var(--dsw-radius-xl) |
| src/client/AboutSection.tsx | 37 | gap | 12px |
| src/client/AboutSection.tsx | 37 | padding | 12px |
| src/client/AboutSection.tsx | 37 | margin-top | 2px |
| src/client/AboutSection.tsx | 37 | gap | var(--dcu-space-1) |
| src/client/AboutSection.tsx | 37 | gap | var(--dcu-space-1) |
| src/client/AboutSection.tsx | 37 | border-radius | var(--dsw-radius-lg) |
| src/client/AboutSection.tsx | 37 | padding | 6px var(--dcu-space-2) |
| src/client/AboutSection.tsx | 37 | margin | var(--dcu-space-2) 0 0 |
| src/client/AboutSection.tsx | 37 | border-radius | var(--dsw-radius-lg) |
| src/client/AboutSection.tsx | 37 | padding | var(--dcu-space-2) |
| src/client/AboutSection.tsx | 37 | gap | var(--dcu-space-2) |
| src/client/AboutSection.tsx | 37 | margin-top | var(--dcu-space-2) |
| src/client/AboutSection.tsx | 37 | border-radius | var(--dsw-radius-lg) |
| src/client/AboutSection.tsx | 37 | padding | var(--dcu-space-2) |
| src/client/AboutSection.tsx | 37 | border-radius | var(--dsw-radius-full) |
| src/client/AboutSection.tsx | 38 | gap | 8px |
| src/client/AboutSection.tsx | 38 | gap | 4px |
| src/client/AboutSection.tsx | 38 | gap | var(--dcu-space-1) |
| src/client/AboutSection.tsx | 38 | padding | 0 8px |
| src/client/AboutSection.tsx | 38 | border-radius | var(--dsw-radius-lg) |
| src/client/AboutSection.tsx | 39 | margin-left | 8px |
| src/client/AboutSection.tsx | 40 | border-radius | var(--dsw-radius-xs) |
| src/client/AboutSection.tsx | 41 | gap | var(--dcu-space-2) |
| src/client/AboutSection.tsx | 42 | gap | 12px |
| src/client/AboutSection.tsx | 42 | padding | 12px |
| src/client/AboutSection.tsx | 44 | border-radius | var(--dsw-radius-md) |
| src/client/AboutSection.tsx | 45 | border-radius | var(--dsw-radius-sm) |
| src/client/AboutSection.tsx | 48 | gap | 4px |
| src/client/AboutSection.tsx | 48 | border-radius | var(--dsw-radius-xs) |
| src/client/AboutSection.tsx | 48 | gap | 8px |
| src/client/new-conversation-style.ts | 9 | margin-inline | auto |
| src/client/new-conversation-style.ts | 9 | gap | 0 |
| src/client/new-conversation-style.ts | 9 | padding-bottom | 32px |
| src/client/new-conversation-style.ts | 10 | padding | 32px 28px |
| src/client/new-conversation-style.ts | 11 | gap | 32px |
| src/client/new-conversation-style.ts | 15 | gap | 8px |
| src/client/new-conversation-style.ts | 15 | margin | 0 28px -10px |
| src/client/new-conversation-style.ts | 15 | padding | 6px 12px 16px |
| src/client/new-conversation-style.ts | 15 | border-radius | var(--dsw-radius-xl) 12px 0 0 |
| src/client/new-conversation-style.ts | 18 | gap | var(--dcu-space-2) |
| src/client/new-conversation-style.ts | 20 | gap | 8px |
| src/client/new-conversation-style.ts | 20 | padding | 10px 8px |
| src/client/new-conversation-style.ts | 20 | border-radius | var(--dsw-radius-xl) |
| src/client/new-conversation-style.ts | 28 | gap | 8px |
| src/client/new-conversation-style.ts | 28 | margin-top | 16px |
| src/client/new-conversation-style.ts | 30 | border-radius | var(--dsw-radius-lg) |
| src/client/new-conversation-style.ts | 30 | padding | 8px 12px |
| src/client/new-conversation-style.ts | 32 | margin | 12px 0 0 |
| src/client/new-conversation-style.ts | 35 | padding | 32px 24px |
| src/client/hover-tip.ts | 2 | left | number, top: number, width: number, height: number, viewportWidth: number, viewportHeight: number): { left: number |
| src/client/hover-tip.ts | 2 | top | number |
| src/client/hover-tip.ts | 6 | left | nextLeft, top: nextTop |
| src/client/hover-tip.ts | 10 | right | number |
| src/client/hover-tip.ts | 10 | top | number |
| src/client/hover-tip.ts | 10 | left | number |
| src/client/hover-tip.ts | 10 | top | number |
| src/client/hover-tip.ts | 11 | left | rect.right + 8, top: rect.top |
| src/client/conversation-header.ts | 20 | gap | var(--dcu-space-2) |
| src/client/conversation-header.ts | 20 | padding-top | calc((var(--dcu-header-height,48px) - 28px - 1px)/2) |
| src/client/conversation-header.ts | 20 | padding-bottom | calc((var(--dcu-header-height,48px) - 28px - 1px)/2) |
| src/client/conversation-header.ts | 20 | padding-left | 24px |
| src/client/conversation-header.ts | 20 | padding-right | 24px |
| src/client/conversation-header.ts | 22 | gap | var(--dcu-space-2) |
| src/client/conversation-header.ts | 22 | padding-top | calc((var(--dcu-header-height,48px) - 28px - 1px)/2) |
| src/client/conversation-header.ts | 22 | padding-bottom | calc((var(--dcu-header-height,48px) - 28px - 1px)/2) |
| src/client/conversation-header.ts | 22 | padding-left | 24px |
| src/client/conversation-header.ts | 22 | padding-right | 24px |
| src/client/conversation-header.ts | 34 | margin-right | auto |
| src/client/conversation-header.ts | 35 | gap | 0 |
| src/client/conversation-header.ts | 35 | margin | 0 0 0 auto |
| src/client/conversation-header.ts | 35 | padding | 0 |
| src/client/conversation-header.ts | 35 | border-radius | var(--dsw-radius-lg) |
| src/client/conversation-header.ts | 39 | margin-left | 0 |
| src/client/conversation-header.ts | 39 | margin-right | 0 |
| src/client/conversation-header.ts | 40 | left | 0 |
| src/client/conversation-header.ts | 40 | top | 0 |
| src/client/conversation-header.ts | 40 | border-radius | var(--dsw-radius-md) |
| src/client/conversation-header.ts | 42 | top | calc(3px + env(safe-area-inset-top)) |
| src/client/conversation-header.ts | 43 | top | calc(var(--dsh-title-bar-strip, 40px) + 3px) |
| src/client/conversation-header.ts | 44 | padding | 3px var(--dcu-space-2) |
| src/client/conversation-header.ts | 44 | margin | 0 |
| src/client/conversation-header.ts | 44 | box-shadow | none |
| src/client/conversation-header.ts | 49 | padding | 0 |
| src/client/conversation-header.ts | 49 | border-radius | var(--dsw-radius-lg) |
| src/client/conversation-header.ts | 70 | padding | 0 |
| src/client/conversation-header.ts | 71 | border-radius | var(--dsw-radius-lg) |
| src/client/conversation-header.ts | 73 | border-radius | var(--dsw-radius-lg) |
| src/client/conversation-header.ts | 96 | left | number |
| src/client/conversation-header.ts | 97 | top | number |
| src/client/conversation-header.ts | 107 | left | box.right + 8, |
| src/client/conversation-header.ts | 108 | top | box.top, |
| src/client/composer-visuals.ts | 21 | padding-right | 0 |
| src/client/zcode-theme.ts | 63 | padding | 8px 10px |
| src/client/zcode-theme.ts | 63 | border-radius | var(--dsw-radius-lg) |
| src/client/zcode-theme.ts | 67 | gap | 8px |
| src/client/zcode-theme.ts | 68 | margin-top | 2px |
| src/client/zcode-theme.ts | 152 | gap | 2px |
| src/client/zcode-theme.ts | 153 | margin | 4px -4px |
| src/client/zcode-theme.ts | 154 | gap | 8px |
| src/client/zcode-theme.ts | 154 | padding | 4px 8px |
| src/client/zcode-theme.ts | 154 | border-radius | var(--dsw-radius-md) |
| src/client/zcode-theme.ts | 179 | gap | 6px |
| src/client/zcode-theme.ts | 179 | border-radius | var(--dsw-radius-lg) |
| src/client/zcode-theme.ts | 179 | padding | 8px |
| src/client/TurnNavigator.tsx | 19 | top | 50% |
| src/client/TurnNavigator.tsx | 19 | left | var(--dcu-turn-left,288px) |
| src/client/TurnNavigator.tsx | 25 | gap | 0 |
| src/client/TurnNavigator.tsx | 25 | margin | 0 |
| src/client/TurnNavigator.tsx | 25 | padding | 4px 0 |
| src/client/TurnNavigator.tsx | 26 | padding | 0 |
| src/client/TurnNavigator.tsx | 26 | border-radius | var(--dsw-radius-sm) |
| src/client/TurnNavigator.tsx | 27 | border-radius | var(--dsw-radius-full,999px) |
| src/client/TurnNavigator.tsx | 28 | left | 16px |
| src/client/TurnNavigator.tsx | 28 | top | var(--dcu-summary-top,50%) |
| src/client/TurnNavigator.tsx | 28 | padding | 0 12px |
| src/client/TurnNavigator.tsx | 28 | border-radius | var(--dsw-radius-2xl) |
| src/client/TurnNavigator.tsx | 28 | box-shadow | 0 8px 24px rgba(0,0,0,.28) |
| src/client/TurnNavigator.tsx | 34 | box-shadow | 0 0 0 2px var(--dsw-focus-ring-color,var(--dcu-focus)) |
| src/client/TurnNavigator.tsx | 94 | left | readonly TurnLink[], right: readonly TurnLink[]): boolean { |
| src/client/conversation-layout.ts | 34 | margin-top | 0 |
| src/client/conversation-layout.ts | 50 | gap | 4px |
| src/client/conversation-layout.ts | 51 | margin-top | 4px |
| src/client/conversation-layout.ts | 68 | border-radius | var(--dsw-radius-md) |
| src/client/conversation-layout.ts | 69 | padding | 0 4px |
| src/client/conversation-layout.ts | 87 | gap | 4px |
| src/client/conversation-layout.ts | 92 | border-radius | var(--dsw-radius-xl) var(--dsw-radius-xs) var(--dsw-radius-xl) var(--dsw-radius-xl) |
| src/client/conversation-layout.ts | 93 | padding | 12px 16px |
| src/client/conversation-layout.ts | 113 | padding | 0 |
| src/client/conversation-layout.ts | 115 | border-radius | var(--dsw-radius-full,999px) |
| src/client/conversation-layout.ts | 118 | box-shadow | var(--dsw-shadow-lv1,0 1px 2px 0 rgba(0,0,0,.05)) |
| src/client/conversation-layout.ts | 126 | margin | 8px auto 0 |
| src/client/conversation-layout.ts | 127 | left | 50% |
| src/client/conversation-layout.ts | 127 | bottom | 8px |
| src/client/conversation-layout.ts | 134 | border-radius | var(--dsw-radius-xl) |
| src/client/conversation-layout.ts | 139 | border-radius | 0 |
| src/client/conversation-layout.ts | 140 | padding | 8px 8px 8px 12px |
| src/client/conversation-layout.ts | 155 | border-radius | var(--dsw-radius-lg,8px) |
| src/client/conversation-layout.ts | 164 | border-radius | var(--dsw-radius-md) |
| src/client/conversation-layout.ts | 166 | padding | 0 8px 12px |
| src/client/conversation-layout.ts | 171 | border-radius | var(--dsw-radius-sm) |
| src/client/conversation-layout.ts | 172 | padding | 2px 6px |
| src/client/conversation-layout.ts | 174 | margin-inline | 2px |
| src/client/conversation-layout.ts | 187 | box-shadow | 0 0 0 1px var(--dcu-kbd-shadow),0 3px 0 var(--dcu-kbd-shadow) |
| src/client/conversation-layout.ts | 187 | border-radius | var(--dsw-radius-md) |
| src/client/conversation-layout.ts | 187 | padding | .1875em .375em |
| src/client/conversation-layout.ts | 190 | margin | 24px 0 16px |
| src/client/conversation-layout.ts | 191 | margin | 24px 0 16px |
| src/client/conversation-layout.ts | 193 | margin | 24px 0 16px |
| src/client/conversation-layout.ts | 194 | margin | 24px 0 16px |
| src/client/conversation-layout.ts | 195 | margin | 24px 0 16px |
| src/client/conversation-layout.ts | 199 | margin | 12px 0 |
| src/client/conversation-layout.ts | 199 | padding-left | 20px |
| src/client/conversation-layout.ts | 200 | padding-left | 4px |
| src/client/conversation-layout.ts | 201 | margin-top | 6px |
| src/client/conversation-layout.ts | 206 | margin | 6px 0 |
| src/client/conversation-layout.ts | 209 | margin | 0 |
| src/client/conversation-layout.ts | 236 | border-radius | var(--dsw-radius-xl) |
| src/client/conversation-layout.ts | 243 | padding | 8px 12px |
| src/client/conversation-layout.ts | 270 | margin | 1.6em 0 |
| src/client/conversation-layout.ts | 271 | padding | 0 0 0 14px |
| src/client/conversation-layout.ts | 279 | border-radius | var(--dsw-radius-xl) |
| src/client/conversation-layout.ts | 283 | margin-bottom | 16px |
| src/client/conversation-layout.ts | 285 | margin | 0 |
| src/client/conversation-layout.ts | 286 | margin-top | 8px |
| src/client/conversation-layout.ts | 287 | padding-left | 0 |
| src/client/conversation-layout.ts | 289 | margin-top | 24px |
| src/client/conversation-layout.ts | 289 | margin-bottom | 24px |
| src/client/conversation-layout.ts | 299 | border-radius | var(--dsw-radius-xl) |
| src/client/conversation-layout.ts | 300 | border-width | 1px |
| src/client/conversation-layout.ts | 304 | padding | 12px |
| src/client/conversation-layout.ts | 310 | padding-left | calc(21px + var(--dsh-content-font-delta,0px)) |
| src/client/conversation-layout.ts | 316 | border-radius | var(--dsw-radius-2xl) |
| src/client/conversation-layout.ts | 316 | box-shadow | var(--dsw-shadow-lv1) |
| src/client/conversation-layout.ts | 316 | padding | 12px |
| src/client/composer-width.ts | 20 | top | 0 |
| src/client/composer-width.ts | 20 | bottom | 0 |
| src/client/composer-width.ts | 20 | padding | 0 |
| src/client/composer-width.ts | 20 | right | calc(50% + var(--dsh-chat-user-width,640px) / 2 + 16px) |
| src/client/composer-width.ts | 20 | left | auto |
| src/client/composer-width.ts | 20 | left | calc(50% + var(--dsh-chat-user-width,640px) / 2 + 16px) |
| src/client/composer-width.ts | 20 | right | auto |
| src/client/CodexWorkspaceBrowser.tsx | 169 | left | WorkspaceDropTarget \| undefined, right: WorkspaceDropTarget \| undefined): boolean { |
| src/client/CodexWorkspaceBrowser.tsx | 177 | left | readonly WorkspaceGroup[], right: readonly WorkspaceGroup[]): boolean { |
| src/client/CodexWorkspaceBrowser.tsx | 191 | padding | 4px var(--dcu-wb-inset) 8px |
| src/client/CodexWorkspaceBrowser.tsx | 194 | padding-bottom | 24px |
| src/client/CodexWorkspaceBrowser.tsx | 196 | margin-top | 12px |
| src/client/CodexWorkspaceBrowser.tsx | 197 | padding | 0 |
| src/client/CodexWorkspaceBrowser.tsx | 197 | border-radius | var(--dsw-radius-lg) |
| src/client/CodexWorkspaceBrowser.tsx | 197 | gap | 4px |
| src/client/CodexWorkspaceBrowser.tsx | 197 | padding | 2px 4px 2px 12px |
| src/client/CodexWorkspaceBrowser.tsx | 197 | left | 0 |
| src/client/CodexWorkspaceBrowser.tsx | 197 | top | 6px |
| src/client/CodexWorkspaceBrowser.tsx | 204 | gap | 4px |
| src/client/CodexWorkspaceBrowser.tsx | 204 | padding | 0 4px |
| src/client/CodexWorkspaceBrowser.tsx | 204 | border-radius | var(--dsw-radius-lg) |
| src/client/CodexWorkspaceBrowser.tsx | 204 | gap | var(--dcu-space-1) |
| src/client/CodexWorkspaceBrowser.tsx | 204 | padding | 4px |
| src/client/CodexWorkspaceBrowser.tsx | 204 | margin-left | auto |
| src/client/CodexWorkspaceBrowser.tsx | 204 | border-radius | var(--dsw-radius-full) |
| src/client/CodexWorkspaceBrowser.tsx | 204 | padding | 2px 6px |
| src/client/CodexWorkspaceBrowser.tsx | 204 | padding-left | 12px |
| src/client/CodexWorkspaceBrowser.tsx | 204 | left | 31px |
| src/client/CodexWorkspaceBrowser.tsx | 204 | top | 0 |
| src/client/CodexWorkspaceBrowser.tsx | 204 | bottom | 8px |
| src/client/CodexWorkspaceBrowser.tsx | 204 | left | 7px |
| src/client/CodexWorkspaceBrowser.tsx | 204 | right | 8px |
| src/client/CodexWorkspaceBrowser.tsx | 204 | top | -8px |
| src/client/CodexWorkspaceBrowser.tsx | 204 | top | auto |
| src/client/CodexWorkspaceBrowser.tsx | 204 | bottom | -8px |
| src/client/CodexWorkspaceBrowser.tsx | 204 | padding-left | 12px |
| src/client/CodexWorkspaceBrowser.tsx | 205 | border-radius | var(--dsw-radius-lg) |
| src/client/CodexWorkspaceBrowser.tsx | 206 | gap | 6px |
| src/client/CodexWorkspaceBrowser.tsx | 206 | border-radius | var(--dsw-radius-lg) |
| src/client/CodexWorkspaceBrowser.tsx | 206 | padding | 0 8px |
| src/client/CodexWorkspaceBrowser.tsx | 207 | left | calc(4px + 4px + 6px) |
| src/client/CodexWorkspaceBrowser.tsx | 209 | border-radius | var(--dsw-radius-lg) |
| src/client/CodexWorkspaceBrowser.tsx | 209 | border-radius | var(--dsw-radius-lg) |
| src/client/CodexWorkspaceBrowser.tsx | 209 | margin-top | 4px |
| src/client/CodexWorkspaceBrowser.tsx | 209 | margin-top | 0 |
| src/client/CodexWorkspaceBrowser.tsx | 212 | left | 0 |
| src/client/CodexWorkspaceBrowser.tsx | 212 | right | 0 |
| src/client/CodexWorkspaceBrowser.tsx | 212 | top | 0 |
| src/client/CodexWorkspaceBrowser.tsx | 212 | bottom | -8px |
| src/client/CodexWorkspaceBrowser.tsx | 212 | left | 7px |
| src/client/CodexWorkspaceBrowser.tsx | 212 | right | 8px |
| src/client/CodexWorkspaceBrowser.tsx | 212 | top | -8px |
| src/client/CodexWorkspaceBrowser.tsx | 212 | top | 0 |
| src/client/CodexWorkspaceBrowser.tsx | 212 | top | -4px |
| src/client/CodexWorkspaceBrowser.tsx | 212 | top | auto |
| src/client/CodexWorkspaceBrowser.tsx | 212 | bottom | -8px |
| src/client/CodexWorkspaceBrowser.tsx | 212 | top | 8px |
| src/client/CodexWorkspaceBrowser.tsx | 212 | left | -9999px |
| src/client/CodexWorkspaceBrowser.tsx | 212 | gap | 8px |
| src/client/CodexWorkspaceBrowser.tsx | 212 | padding | 0 var(--dcu-space-2) |
| src/client/CodexWorkspaceBrowser.tsx | 212 | border-radius | var(--dsw-radius-lg) |
| src/client/CodexWorkspaceBrowser.tsx | 212 | box-shadow | 0 4px 12px rgba(0,0,0,.24) |
| src/client/CodexWorkspaceBrowser.tsx | 217 | gap | 0 |
| src/client/CodexWorkspaceBrowser.tsx | 217 | padding-left | 40px |
| src/client/CodexWorkspaceBrowser.tsx | 217 | padding-right | 28px |
| src/client/CodexWorkspaceBrowser.tsx | 218 | margin-left | 0 |
| src/client/CodexWorkspaceBrowser.tsx | 218 | right | 8px |
| src/client/CodexWorkspaceBrowser.tsx | 218 | top | 50% |
| src/client/CodexWorkspaceBrowser.tsx | 218 | padding-right | 64px |
| src/client/CodexWorkspaceBrowser.tsx | 219 | padding-left | 8px |
| src/client/CodexWorkspaceBrowser.tsx | 219 | padding-left | 40px |
| src/client/CodexWorkspaceBrowser.tsx | 220 | gap | 8px |
| src/client/CodexWorkspaceBrowser.tsx | 221 | right | 8px |
| src/client/CodexWorkspaceBrowser.tsx | 221 | top | 50% |
| src/client/CodexWorkspaceBrowser.tsx | 221 | gap | 2px |
| src/client/CodexWorkspaceBrowser.tsx | 221 | border-radius | var(--dsw-radius-md) |
| src/client/CodexWorkspaceBrowser.tsx | 225 | left | var(--dcu-wb-slot-left) |
| src/client/CodexWorkspaceBrowser.tsx | 225 | top | 50% |
| src/client/CodexWorkspaceBrowser.tsx | 225 | margin-top | -10px |
| src/client/CodexWorkspaceBrowser.tsx | 225 | padding | 0 |
| src/client/CodexWorkspaceBrowser.tsx | 235 | border-radius | var(--dsw-radius-lg) |
| src/client/CodexWorkspaceBrowser.tsx | 239 | right | 8px |
| src/client/CodexWorkspaceBrowser.tsx | 239 | top | 50% |
| src/client/CodexWorkspaceBrowser.tsx | 241 | right | 56px |
| src/client/CodexWorkspaceBrowser.tsx | 242 | padding-right | 56px |
| src/client/CodexWorkspaceBrowser.tsx | 243 | padding-right | 120px |
| src/client/CodexWorkspaceBrowser.tsx | 246 | border-radius | var(--dsw-radius-lg) |
| src/client/CodexWorkspaceBrowser.tsx | 248 | border-radius | var(--dsw-radius-md) |
| src/client/CodexWorkspaceBrowser.tsx | 248 | padding | 0 |
| src/client/CodexWorkspaceBrowser.tsx | 251 | padding | var(--dcu-space-2) var(--dcu-space-3) |
| src/client/CodexWorkspaceBrowser.tsx | 251 | border-radius | var(--dsw-radius-xl) |
| src/client/CodexWorkspaceBrowser.tsx | 251 | box-shadow | var(--dcu-tip-shadow) |
| src/client/CodexWorkspaceBrowser.tsx | 251 | padding | var(--dcu-space-2) |
| src/client/CodexWorkspaceBrowser.tsx | 251 | gap | 6px |
| src/client/CodexWorkspaceBrowser.tsx | 251 | border-radius | var(--dsw-radius-sm) |
| src/client/CodexWorkspaceBrowser.tsx | 251 | padding | 0 |
| src/client/CodexWorkspaceBrowser.tsx | 251 | gap | 6px |
| src/client/CodexWorkspaceBrowser.tsx | 251 | margin-top | 4px |
| src/client/CodexWorkspaceBrowser.tsx | 251 | margin-top | 8px |
| src/client/CodexWorkspaceBrowser.tsx | 251 | margin | 8px 0 4px |
| src/client/CodexWorkspaceBrowser.tsx | 251 | gap | 6px |
| src/client/CodexWorkspaceBrowser.tsx | 251 | padding | 2px 0 |
| src/client/CodexWorkspaceBrowser.tsx | 252 | padding-right | 112px |
| src/client/CodexWorkspaceBrowser.tsx | 252 | left | var(--dcu-wb-dot-left) |
| src/client/CodexWorkspaceBrowser.tsx | 252 | top | 50% |
| src/client/CodexWorkspaceBrowser.tsx | 252 | margin | -3px 0 0 |
| src/client/CodexWorkspaceBrowser.tsx | 252 | border-radius | 50% |
| src/client/CodexWorkspaceBrowser.tsx | 253 | right | 10px |
| src/client/CodexWorkspaceBrowser.tsx | 253 | top | 50% |
| src/client/CodexWorkspaceBrowser.tsx | 253 | margin | 0 |
| src/client/CodexWorkspaceBrowser.tsx | 253 | padding | 0 8px |
| src/client/CodexWorkspaceBrowser.tsx | 253 | border-radius | var(--dsw-radius-full) |
| src/client/CodexWorkspaceBrowser.tsx | 253 | border-radius | 50% |
| src/client/CodexWorkspaceBrowser.tsx | 254 | padding | 8px 12px |
| src/client/CodexWorkspaceBrowser.tsx | 256 | margin | 4px 0 |
| src/client/CodexWorkspaceBrowser.tsx | 258 | gap | 8px |
| src/client/CodexWorkspaceBrowser.tsx | 260 | margin | 0 |
| src/client/CodexWorkspaceBrowser.tsx | 261 | gap | 8px |
| src/client/CodexWorkspaceBrowser.tsx | 261 | margin-top | 4px |
| src/client/CodexWorkspaceBrowser.tsx | 262 | border-radius | var(--dsw-radius-lg) |
| src/client/CodexWorkspaceBrowser.tsx | 262 | padding | var(--dcu-space-2) |
| src/client/CodexWorkspaceBrowser.tsx | 264 | box-shadow | 0 0 0 1px var(--dsw-focus-ring-color,var(--dcu-focus)) |
| src/client/CodexWorkspaceBrowser.tsx | 268 | left | var(--dcu-wb-slot-left) |
| src/client/CodexWorkspaceBrowser.tsx | 268 | top | 50% |
| src/client/CodexWorkspaceBrowser.tsx | 268 | margin-top | -10px |
| src/client/CodexWorkspaceBrowser.tsx | 270 | padding-left | 0 |
| src/client/CodexWorkspaceBrowser.tsx | 270 | left | auto |
| src/client/CodexWorkspaceBrowser.tsx | 270 | top | auto |
| src/client/CodexWorkspaceBrowser.tsx | 278 | left | 6px |
| src/client/CodexWorkspaceBrowser.tsx | 278 | right | 0 |
| src/client/CodexWorkspaceBrowser.tsx | 278 | top | 3px |
| src/client/CodexWorkspaceBrowser.tsx | 278 | border-radius | var(--dsw-radius-full) |
| src/client/CodexWorkspaceBrowser.tsx | 279 | left | 0 |
| src/client/CodexWorkspaceBrowser.tsx | 279 | top | 0 |
| src/client/CodexWorkspaceBrowser.tsx | 279 | border-radius | 50% |
| src/client/CodexWorkspaceBrowser.tsx | 283 | padding-left | 0 |
| src/client/CodexWorkspaceBrowser.tsx | 284 | padding-top | 4px |
| src/client/CodexWorkspaceBrowser.tsx | 285 | padding-left | 8px |
| src/client/CodexWorkspaceBrowser.tsx | 286 | padding | 8px 34px 8px 34px |
| src/client/CodexWorkspaceBrowser.tsx | 288 | padding | 1px 8px 5px 40px |
| src/client/CodexWorkspaceBrowser.tsx | 290 | gap | 4px |
| src/client/CodexWorkspaceBrowser.tsx | 290 | padding | 2px 8px 2px 40px |
| src/client/CodexWorkspaceBrowser.tsx | 291 | border-radius | var(--dsw-radius-lg) |
| src/client/CodexWorkspaceBrowser.tsx | 291 | padding | 0 8px |
| src/client/CodexWorkspaceBrowser.tsx | 293 | padding-top | 14px |
| src/client/CodexWorkspaceBrowser.tsx | 293 | padding-bottom | 2px |
| src/client/CodexWorkspaceBrowser.tsx | 295 | gap | 12px |
| src/client/CodexWorkspaceBrowser.tsx | 296 | gap | 0 |
| src/client/CodexWorkspaceBrowser.tsx | 301 | gap | 4px |
| src/client/CodexWorkspaceBrowser.tsx | 309 | border-radius | var(--dsw-radius-md) |
| src/client/CodexWorkspaceBrowser.tsx | 318 | left | readonly string[], right: readonly string[]): boolean { |
| src/client/CodexWorkspaceBrowser.tsx | 579 | left | detail.left, top: detail.top |
| src/client/CodexWorkspaceBrowser.tsx | 897 | left | box.left, top: box.top |
| src/client/CodexWorkspaceBrowser.tsx | 898 | left | box.left, top: box.top |
| src/client/CodexWorkspaceBrowser.tsx | 912 | left | box.left, top: box.top |
| src/client/CodexWorkspaceBrowser.tsx | 1046 | left | box.left, top: box.top |
| src/client/DesktopNavigationControls.tsx | 6 | left | 12px |
| src/client/DesktopNavigationControls.tsx | 6 | top | calc((var(--dsh-windows-titlebar-height,40px) - 28px)/2) |
| src/client/DesktopNavigationControls.tsx | 6 | gap | 4px |
| src/client/DesktopNavigationControls.tsx | 7 | padding | 0 |
| src/client/DesktopNavigationControls.tsx | 7 | border-radius | var(--dsw-radius-lg) |
| src/client/workspace-hover-card.tsx | 30 | left | hoverTip.left, top: hoverTip.top |
| src/client/hover-shell.tsx | 9 | left | number |
| src/client/hover-shell.tsx | 10 | top | number |
| src/client/workspace-drop-indicator.ts | 5 | top | number |
| src/client/workspace-drop-indicator.ts | 5 | left | number |
| src/client/workspace-drop-indicator.ts | 34 | bottom | rows[index - 1]?.rect.bottom |
| src/client/workspace-drop-indicator.ts | 35 | top | edge.rect.top |
| src/client/workspace-drop-indicator.ts | 60 | top | center - box.top - root.clientTop + root.scrollTop - 4, |
| src/client/workspace-drop-indicator.ts | 61 | left | anchor.left - box.left - root.clientLeft + root.scrollLeft + 4, |
| src/client/composer-tool-menus.ts | 6 | border-radius | var(--dsw-radius-full) |
| src/client/composer-tool-menus.ts | 9 | padding | 4px!important |
| src/client/composer-tool-menus.ts | 9 | border-radius | var(--dsw-radius-lg)!important |
| src/client/composer-tool-menus.ts | 9 | box-shadow | var(--dcu-tip-shadow)!important |
| src/client/composer-tool-menus.ts | 9 | gap | 2px |
| src/client/composer-tool-menus.ts | 14 | left | var(--dcu-tool-menu-x)!important |
| src/client/composer-tool-menus.ts | 14 | top | var(--dcu-tool-menu-y)!important |
| src/client/composer-tool-menus.ts | 14 | bottom | auto!important |
| src/client/composer-tool-menus.ts | 14 | right | auto!important |
| src/client/composer-tool-menus.ts | 16 | top | auto!important |
| src/client/composer-tool-menus.ts | 16 | bottom | calc(100% + 4px)!important |
| src/client/composer-tool-menus.ts | 19 | padding | 0 8px |
| src/client/composer-tool-menus.ts | 19 | gap | 8px |
| src/client/composer-tool-menus.ts | 19 | border-radius | var(--dsw-radius-md) |
| src/client/composer-tool-menus.ts | 22 | margin-top | var(--dcu-space-1) |
| src/client/composer-tool-menus.ts | 22 | padding-top | var(--dcu-space-1) |
| src/client/composer-tool-menus.ts | 23 | padding | 4px var(--dcu-space-2) |
| src/client/composer-tool-menus.ts | 23 | margin | 0 0 1px |
| src/client/composer-tool-menus.ts | 23 | border-radius | var(--dsw-radius-lg) |
| src/client/composer-tool-menus.ts | 26 | padding | var(--dcu-space-2) |
| src/client/composer-tool-menus.ts | 29 | left | 0 |
| src/client/composer-tool-menus.ts | 29 | right | 0 |
| src/client/composer-tool-menus.ts | 29 | padding | 4px |
| src/client/composer-tool-menus.ts | 29 | border-radius | var(--dsw-radius-lg) |
| src/client/composer-tool-menus.ts | 29 | box-shadow | var(--dcu-tip-shadow) |
| src/client/composer-tool-menus.ts | 32 | padding | 0 8px |
| src/client/composer-tool-menus.ts | 32 | gap | 8px |
| src/client/composer-tool-menus.ts | 32 | border-radius | var(--dsw-radius-md) |
| src/client/archive-confirm.ts | 12 | inset | 0 |
| src/client/archive-confirm.ts | 12 | padding | 24px |
| src/client/archive-confirm.ts | 15 | padding | 20px |
| src/client/archive-confirm.ts | 15 | border-radius | var(--dsw-radius-2xl) |
| src/client/archive-confirm.ts | 15 | box-shadow | 0 25px 50px -12px rgba(0,0,0,.25) |
| src/client/archive-confirm.ts | 17 | margin | 0 |
| src/client/archive-confirm.ts | 18 | margin | 8px 0 0 |
| src/client/archive-confirm.ts | 19 | gap | 8px |
| src/client/archive-confirm.ts | 19 | margin-top | 20px |
| src/client/archive-confirm.ts | 20 | padding | 0 16px |
| src/client/archive-confirm.ts | 20 | border-radius | var(--dsw-radius-lg) |
| src/client/ScheduleBrowser.tsx | 163 | left | box.left, top: box.top |
| src/client/footer-actions.ts | 26 | left | readonly FooterAction[], right: readonly FooterAction[]): boolean { |
| src/client/settings-page-styles.ts | 7 | inset | 0 |
| src/client/settings-page-styles.ts | 16 | padding | 18px 8px |
| src/client/settings-page-styles.ts | 16 | box-shadow | inset -1px 0 var(--sp-border) |
| src/client/settings-page-styles.ts | 18 | padding-top | calc(var(--dsh-frame-top-clearance,48px) + 8px) |
| src/client/settings-page-styles.ts | 21 | gap | 8px |
| src/client/settings-page-styles.ts | 21 | padding | 0 8px |
| src/client/settings-page-styles.ts | 21 | border-radius | var(--dsw-radius-xl) |
| src/client/settings-page-styles.ts | 23 | gap | 8px |
| src/client/settings-page-styles.ts | 23 | padding | var(--dcu-space-2) |
| src/client/settings-page-styles.ts | 23 | margin | var(--dcu-space-3) 0 var(--dcu-space-4) |
| src/client/settings-page-styles.ts | 23 | border-radius | var(--dsw-radius-lg) |
| src/client/settings-page-styles.ts | 26 | padding | 0 |
| src/client/settings-page-styles.ts | 26 | border-radius | 0 |
| src/client/settings-page-styles.ts | 26 | box-shadow | none |
| src/client/settings-page-styles.ts | 27 | box-shadow | none |
| src/client/settings-page-styles.ts | 29 | margin | 0 0 16px |
| src/client/settings-page-styles.ts | 30 | margin | 0 10px 4px |
| src/client/settings-page-styles.ts | 31 | gap | 8px |
| src/client/settings-page-styles.ts | 31 | padding | 0 10px |
| src/client/settings-page-styles.ts | 31 | border-radius | var(--dsw-radius-xl) |
| src/client/settings-page-styles.ts | 33 | margin-top | var(--dcu-space-1) |
| src/client/settings-page-styles.ts | 39 | padding | 8px |
| src/client/settings-page-styles.ts | 43 | margin | 0 auto |
| src/client/settings-page-styles.ts | 43 | padding | 0 32px 40px |
| src/client/settings-page-styles.ts | 46 | gap | 24px |
| src/client/settings-page-styles.ts | 46 | margin-bottom | 32px |
| src/client/settings-page-styles.ts | 47 | margin | 0 |
| src/client/settings-page-styles.ts | 48 | margin | 0 |
| src/client/settings-page-styles.ts | 49 | margin-bottom | 32px |
| src/client/settings-page-styles.ts | 51 | gap | 8px |
| src/client/settings-page-styles.ts | 53 | margin-bottom | 44px |
| src/client/settings-page-styles.ts | 55 | margin | 0 0 16px |
| src/client/settings-page-styles.ts | 56 | border-radius | var(--dsw-radius-xl) |
| src/client/settings-page-styles.ts | 56 | padding | 0 16px |
| src/client/settings-page-styles.ts | 67 | padding | 12px 0!important |
| src/client/settings-page-styles.ts | 67 | margin | 0!important |
| src/client/settings-page-styles.ts | 68 | border-radius | var(--dsw-radius-lg) |
| src/client/settings-page-styles.ts | 70 | gap | 16px |
| src/client/settings-page-styles.ts | 70 | padding | 16px 0 |
| src/client/settings-page-styles.ts | 71 | gap | 24px |
| src/client/settings-page-styles.ts | 71 | padding | 12px 0 |
| src/client/settings-page-styles.ts | 74 | margin-top | 4px |
| src/client/settings-page-styles.ts | 76 | margin-top | 4px |
| src/client/settings-page-styles.ts | 78 | padding | 1px |
| src/client/settings-page-styles.ts | 78 | border-radius | 999px |
| src/client/settings-page-styles.ts | 81 | inset | -8px -12px |
| src/client/settings-page-styles.ts | 85 | border-radius | 50% |
| src/client/settings-page-styles.ts | 88 | margin | 4px 0 0 |
| src/client/settings-page-styles.ts | 89 | padding | 6px var(--dcu-space-3) |
| src/client/settings-page-styles.ts | 89 | border-radius | var(--dsw-radius-lg) |
| src/client/settings-page-styles.ts | 93 | border-radius | var(--dsw-radius-lg) |
| src/client/settings-page-styles.ts | 93 | padding | 0 4px |
| src/client/settings-page-styles.ts | 94 | column-gap | 8px |
| src/client/settings-page-styles.ts | 100 | padding | 0!important |
| src/client/settings-page-styles.ts | 123 | padding | 0 |
| src/client/settings-page-styles.ts | 123 | gap | 16px |
| src/client/settings-page-styles.ts | 125 | padding-top | 0 |
| src/client/settings-page-styles.ts | 127 | margin-bottom | 8px |
| src/client/settings-page-styles.ts | 135 | padding | 32px 28px |
| src/client/settings-page-styles.ts | 135 | gap | 12px |
| src/client/settings-page-styles.ts | 136 | padding | 8px 12px |
| src/client/settings-page-styles.ts | 136 | margin | 6px 0 |
| src/client/settings-page-styles.ts | 136 | gap | 8px |
| src/client/settings-page-styles.ts | 136 | gap | 4px |
| src/client/settings-page-styles.ts | 136 | margin | 0 |
| src/client/settings-page-styles.ts | 136 | margin-top | 0 |
| src/client/settings-page-styles.ts | 136 | padding | 32px 16px |
| src/client/settings-page-styles.ts | 136 | margin-bottom | 28px |
| src/client/settings-page-styles.ts | 136 | padding | 0 12px |
| src/client/settings-page-styles.ts | 136 | gap | 12px!important |
| src/client/settings-page-styles.ts | 136 | margin-bottom | 32px |
| src/client/InputHistoryDock.tsx | 16 | gap | 12px |
| src/client/InputHistoryDock.tsx | 20 | margin-right | 8px |
| src/client/session-tree.tsx | 43 | left | number |
| src/client/session-tree.tsx | 44 | top | number |
| src/client/session-tree.tsx | 52 | left | tip.left, top: tip.top |
| src/client/ChannelBrowser.tsx | 138 | left | box.left, top: box.top |
| src/client/startup-splash.ts | 13 | inset | 0 |
| src/client/startup-splash.ts | 16 | border-radius | 24px |
| src/client/startup-splash.ts | 16 | box-shadow | 0 20px 25px -5px rgb(0 0 0 / 0.2),0 8px 10px -6px rgb(0 0 0 / 0.2) |
| src/client/startup-splash.ts | 18 | inset | 0 |
| src/client/startup-splash.ts | 18 | border-radius | inherit |
| src/client/startup-splash.ts | 20 | border-radius | inherit |
| src/client/classic-scrollbar.ts | 15 | top | -9999px |
| src/client/classic-scrollbar.ts | 16 | left | 0 |
| src/client/companion-slots.ts | 49 | left | CompanionTabAvailability, right: CompanionTabAvailability): boolean { |

### E2 几何自定义属性声明（22 条）

| 文件 | 行 | 令牌 | 值 |
|---|---:|---|---|
| src/client/ConnectorsSection.tsx | 35 | --shadow | 0 1px 3px rgba(13,13,13,.08),0 1px 2px rgba(13,13,13,.06) |
| src/client/ConnectorsSection.tsx | 35 | --shadow-lg | 0 10px 25px rgba(13,13,13,.1) |
| src/client/ConnectorsSection.tsx | 36 | --shadow | 0 1px 3px rgba(0,0,0,.35) |
| src/client/ConnectorsSection.tsx | 36 | --shadow-lg | 0 16px 35px rgba(0,0,0,.45) |
| src/client/CodexSidebar.tsx | 206 | --dcu-composer-shadow | none |
| src/client/CodexSidebar.tsx | 207 | --dcu-composer-shadow | none |
| src/client/CodexSidebar.tsx | 265 | --dcu-composer-shadow | none |
| src/client/CodexSidebar.tsx | 336 | --dcu-preview-gap | 8px |
| src/client/zcode-theme.ts | 19 | --dcu-tip-shadow | 0 4px 6px -1px rgba(0,0,0,.1),0 2px 4px -2px rgba(0,0,0,.1) |
| src/client/zcode-theme.ts | 23 | --dcu-kbd-shadow | rgba(0,0,0,.1) |
| src/client/zcode-theme.ts | 31 | --dcu-tip-shadow | 0 4px 6px -1px rgba(0,0,0,.1),0 2px 4px -2px rgba(0,0,0,.1) |
| src/client/zcode-theme.ts | 35 | --dcu-kbd-shadow | rgba(255,255,255,.1) |
| src/client/zcode-theme.ts | 53 | --dcu-space-1 | 4px |
| src/client/zcode-theme.ts | 54 | --dcu-space-2 | 8px |
| src/client/zcode-theme.ts | 55 | --dcu-space-3 | 12px |
| src/client/zcode-theme.ts | 56 | --dcu-space-4 | 16px |
| src/client/zcode-theme.ts | 57 | --dcu-space-6 | 24px |
| src/client/zcode-theme.ts | 98 | --dcu-settings-nav-radius | 12px |
| src/client/zcode-theme.ts | 147 | --dsw-elevation-stroke | 0 0 0 1px var(--dcu-tip-border) |
| src/client/zcode-theme.ts | 148 | --dsw-elevation-prominent | var(--dsw-elevation-stroke),var(--dcu-tip-shadow) |
| src/client/conversation-layout.ts | 33 | --dsh-chat-flow-gap | ${ZCODE_TURN_GAP |
| src/client/CodexWorkspaceBrowser.tsx | 191 | --dcu-wb-inset | 4px |

### E3 几何 `var()` 引用（144 次）

| 文件 | 行 | 令牌 |
|---|---:|---|
| src/client/ConnectorsSection.tsx | 25 | --dcu-space-4 |
| src/client/ConnectorsSection.tsx | 25 | --dsw-radius-xl |
| src/client/ConnectorsSection.tsx | 25 | --dsw-radius-xl |
| src/client/ConnectorsSection.tsx | 25 | --dcu-space-1 |
| src/client/ConnectorsSection.tsx | 25 | --dcu-space-2 |
| src/client/ConnectorsSection.tsx | 25 | --dcu-space-1 |
| src/client/ConnectorsSection.tsx | 28 | --dsw-radius-md |
| src/client/ConnectorsSection.tsx | 29 | --dsw-radius-sm |
| src/client/CodexSidebar.tsx | 119 | --dsw-radius-lg |
| src/client/CodexSidebar.tsx | 119 | --dsw-radius-lg |
| src/client/CodexSidebar.tsx | 123 | --dsw-radius-lg |
| src/client/CodexSidebar.tsx | 124 | --dsw-radius-md |
| src/client/CodexSidebar.tsx | 125 | --dsw-radius-lg |
| src/client/CodexSidebar.tsx | 126 | --dsw-radius-lg |
| src/client/CodexSidebar.tsx | 126 | --dsw-radius-lg |
| src/client/CodexSidebar.tsx | 164 | --dsw-radius-lg |
| src/client/CodexSidebar.tsx | 191 | --dsw-radius-lg |
| src/client/CodexSidebar.tsx | 193 | --dsw-radius-2xl |
| src/client/CodexSidebar.tsx | 193 | --dcu-tip-shadow |
| src/client/CodexSidebar.tsx | 194 | --dsw-radius-lg |
| src/client/CodexSidebar.tsx | 200 | --dsw-radius-md |
| src/client/CodexSidebar.tsx | 209 | --dsw-radius-2xl |
| src/client/CodexSidebar.tsx | 209 | --dcu-composer-shadow |
| src/client/CodexSidebar.tsx | 220 | --dcu-space-1 |
| src/client/CodexSidebar.tsx | 227 | --dsw-radius-lg |
| src/client/CodexSidebar.tsx | 250 | --dsw-radius-lg |
| src/client/CodexSidebar.tsx | 254 | --dsw-radius-lg |
| src/client/CodexSidebar.tsx | 312 | --dsw-radius-full |
| src/client/CodexSidebar.tsx | 361 | --dcu-preview-gap |
| src/client/AboutSection.tsx | 37 | --dcu-space-6 |
| src/client/AboutSection.tsx | 37 | --dcu-space-3 |
| src/client/AboutSection.tsx | 37 | --dsw-radius-xl |
| src/client/AboutSection.tsx | 37 | --dcu-space-1 |
| src/client/AboutSection.tsx | 37 | --dcu-space-1 |
| src/client/AboutSection.tsx | 37 | --dsw-radius-lg |
| src/client/AboutSection.tsx | 37 | --dcu-space-2 |
| src/client/AboutSection.tsx | 37 | --dcu-space-2 |
| src/client/AboutSection.tsx | 37 | --dsw-radius-lg |
| src/client/AboutSection.tsx | 37 | --dcu-space-2 |
| src/client/AboutSection.tsx | 37 | --dcu-space-2 |
| src/client/AboutSection.tsx | 37 | --dcu-space-2 |
| src/client/AboutSection.tsx | 37 | --dsw-radius-lg |
| src/client/AboutSection.tsx | 37 | --dcu-space-2 |
| src/client/AboutSection.tsx | 37 | --dsw-radius-full |
| src/client/AboutSection.tsx | 38 | --dcu-space-1 |
| src/client/AboutSection.tsx | 38 | --dsw-radius-lg |
| src/client/AboutSection.tsx | 40 | --dsw-radius-xs |
| src/client/AboutSection.tsx | 41 | --dcu-space-2 |
| src/client/AboutSection.tsx | 44 | --dsw-radius-md |
| src/client/AboutSection.tsx | 45 | --dsw-radius-sm |
| src/client/AboutSection.tsx | 48 | --dsw-radius-xs |
| src/client/new-conversation-style.ts | 15 | --dsw-radius-xl |
| src/client/new-conversation-style.ts | 18 | --dcu-space-2 |
| src/client/new-conversation-style.ts | 20 | --dsw-radius-xl |
| src/client/new-conversation-style.ts | 30 | --dsw-radius-lg |
| src/client/conversation-header.ts | 20 | --dcu-space-2 |
| src/client/conversation-header.ts | 22 | --dcu-space-2 |
| src/client/conversation-header.ts | 35 | --dsw-radius-lg |
| src/client/conversation-header.ts | 40 | --dsw-radius-md |
| src/client/conversation-header.ts | 44 | --dcu-space-2 |
| src/client/conversation-header.ts | 49 | --dsw-radius-lg |
| src/client/conversation-header.ts | 71 | --dsw-radius-lg |
| src/client/conversation-header.ts | 73 | --dsw-radius-lg |
| src/client/zcode-theme.ts | 63 | --dsw-radius-lg |
| src/client/zcode-theme.ts | 148 | --dsw-elevation-stroke |
| src/client/zcode-theme.ts | 148 | --dcu-tip-shadow |
| src/client/zcode-theme.ts | 154 | --dsw-radius-md |
| src/client/zcode-theme.ts | 179 | --dsw-radius-lg |
| src/client/TurnNavigator.tsx | 26 | --dsw-radius-sm |
| src/client/TurnNavigator.tsx | 27 | --dsw-radius-full |
| src/client/TurnNavigator.tsx | 28 | --dsw-radius-2xl |
| src/client/conversation-layout.ts | 68 | --dsw-radius-md |
| src/client/conversation-layout.ts | 92 | --dsw-radius-xl |
| src/client/conversation-layout.ts | 92 | --dsw-radius-xs |
| src/client/conversation-layout.ts | 92 | --dsw-radius-xl |
| src/client/conversation-layout.ts | 92 | --dsw-radius-xl |
| src/client/conversation-layout.ts | 115 | --dsw-radius-full |
| src/client/conversation-layout.ts | 118 | --dsw-shadow-lv1 |
| src/client/conversation-layout.ts | 134 | --dsw-radius-xl |
| src/client/conversation-layout.ts | 155 | --dsw-radius-lg |
| src/client/conversation-layout.ts | 164 | --dsw-radius-md |
| src/client/conversation-layout.ts | 171 | --dsw-radius-sm |
| src/client/conversation-layout.ts | 187 | --dcu-kbd-shadow |
| src/client/conversation-layout.ts | 187 | --dcu-kbd-shadow |
| src/client/conversation-layout.ts | 187 | --dsw-radius-md |
| src/client/conversation-layout.ts | 236 | --dsw-radius-xl |
| src/client/conversation-layout.ts | 279 | --dsw-radius-xl |
| src/client/conversation-layout.ts | 299 | --dsw-radius-xl |
| src/client/conversation-layout.ts | 316 | --dsw-radius-2xl |
| src/client/conversation-layout.ts | 316 | --dsw-shadow-lv1 |
| src/client/CodexWorkspaceBrowser.tsx | 191 | --dcu-wb-inset |
| src/client/CodexWorkspaceBrowser.tsx | 197 | --dsw-radius-lg |
| src/client/CodexWorkspaceBrowser.tsx | 204 | --dsw-radius-lg |
| src/client/CodexWorkspaceBrowser.tsx | 204 | --dcu-space-1 |
| src/client/CodexWorkspaceBrowser.tsx | 204 | --dsw-radius-full |
| src/client/CodexWorkspaceBrowser.tsx | 205 | --dsw-radius-lg |
| src/client/CodexWorkspaceBrowser.tsx | 206 | --dsw-radius-lg |
| src/client/CodexWorkspaceBrowser.tsx | 209 | --dsw-radius-lg |
| src/client/CodexWorkspaceBrowser.tsx | 209 | --dsw-radius-lg |
| src/client/CodexWorkspaceBrowser.tsx | 212 | --dcu-space-2 |
| src/client/CodexWorkspaceBrowser.tsx | 212 | --dsw-radius-lg |
| src/client/CodexWorkspaceBrowser.tsx | 221 | --dsw-radius-md |
| src/client/CodexWorkspaceBrowser.tsx | 235 | --dsw-radius-lg |
| src/client/CodexWorkspaceBrowser.tsx | 246 | --dsw-radius-lg |
| src/client/CodexWorkspaceBrowser.tsx | 248 | --dsw-radius-md |
| src/client/CodexWorkspaceBrowser.tsx | 251 | --dcu-space-2 |
| src/client/CodexWorkspaceBrowser.tsx | 251 | --dcu-space-3 |
| src/client/CodexWorkspaceBrowser.tsx | 251 | --dsw-radius-xl |
| src/client/CodexWorkspaceBrowser.tsx | 251 | --dcu-tip-shadow |
| src/client/CodexWorkspaceBrowser.tsx | 251 | --dcu-space-2 |
| src/client/CodexWorkspaceBrowser.tsx | 251 | --dsw-radius-sm |
| src/client/CodexWorkspaceBrowser.tsx | 253 | --dsw-radius-full |
| src/client/CodexWorkspaceBrowser.tsx | 262 | --dsw-radius-lg |
| src/client/CodexWorkspaceBrowser.tsx | 262 | --dcu-space-2 |
| src/client/CodexWorkspaceBrowser.tsx | 278 | --dsw-radius-full |
| src/client/CodexWorkspaceBrowser.tsx | 291 | --dsw-radius-lg |
| src/client/CodexWorkspaceBrowser.tsx | 309 | --dsw-radius-md |
| src/client/DesktopNavigationControls.tsx | 7 | --dsw-radius-lg |
| src/client/composer-tool-menus.ts | 6 | --dsw-radius-full |
| src/client/composer-tool-menus.ts | 9 | --dsw-radius-lg |
| src/client/composer-tool-menus.ts | 9 | --dcu-tip-shadow |
| src/client/composer-tool-menus.ts | 19 | --dsw-radius-md |
| src/client/composer-tool-menus.ts | 22 | --dcu-space-1 |
| src/client/composer-tool-menus.ts | 22 | --dcu-space-1 |
| src/client/composer-tool-menus.ts | 23 | --dcu-space-2 |
| src/client/composer-tool-menus.ts | 23 | --dsw-radius-lg |
| src/client/composer-tool-menus.ts | 26 | --dcu-space-2 |
| src/client/composer-tool-menus.ts | 29 | --dsw-radius-lg |
| src/client/composer-tool-menus.ts | 29 | --dcu-tip-shadow |
| src/client/composer-tool-menus.ts | 32 | --dsw-radius-md |
| src/client/archive-confirm.ts | 15 | --dsw-radius-2xl |
| src/client/archive-confirm.ts | 20 | --dsw-radius-lg |
| src/client/settings-page-styles.ts | 21 | --dsw-radius-xl |
| src/client/settings-page-styles.ts | 23 | --dcu-space-2 |
| src/client/settings-page-styles.ts | 23 | --dcu-space-3 |
| src/client/settings-page-styles.ts | 23 | --dcu-space-4 |
| src/client/settings-page-styles.ts | 23 | --dsw-radius-lg |
| src/client/settings-page-styles.ts | 31 | --dsw-radius-xl |
| src/client/settings-page-styles.ts | 33 | --dcu-space-1 |
| src/client/settings-page-styles.ts | 56 | --dsw-radius-xl |
| src/client/settings-page-styles.ts | 68 | --dsw-radius-lg |
| src/client/settings-page-styles.ts | 89 | --dcu-space-3 |
| src/client/settings-page-styles.ts | 89 | --dsw-radius-lg |
| src/client/settings-page-styles.ts | 93 | --dsw-radius-lg |

